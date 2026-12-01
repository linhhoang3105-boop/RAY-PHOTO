/* Reusable vector selections. Pixels and AI recognition never enter this data. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayRegionPaint=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const MAX_STROKES=256,MAX_POINTS=2048,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=t=>t*t*(3-2*t),point=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
 const hasPaint=strokes=>Array.isArray(strokes)&&strokes.some(s=>s&&s.mode!=='erase'&&!(s.mode==='lasso'&&s.open===true)&&s?.points?.filter(point).length>=(s.mode==='lasso'?3:1));
 const caches=[];
 function sample(data,W,H,u,v){const x=clamp(u*W-.5,0,W-1),y=clamp(v*H-.5,0,H-1),a=Math.floor(x),b=Math.floor(y),c=Math.min(W-1,a+1),d=Math.min(H-1,b+1),fx=x-a,fy=y-b;return(data[b*W+a]*(1-fx)+data[b*W+c]*fx)*(1-fy)+(data[d*W+a]*(1-fx)+data[d*W+c]*fx)*fy;}
 function stamp(stroke,data,W,H){
  const pts=(stroke?.points||[]).filter(point);if(!pts.length||stroke.mode==='lasso'&&(pts.length<3||stroke.open===true))return;
  const radius=Math.max(.5,clamp(Number(stroke.size)||.12,.001,4)*Math.min(W,H)/2),mask=new Float32Array(W*H);
  let x0=W,y0=H,x1=-1,y1=-1;
  if(stroke.mode==='lasso'&&pts.length>=3){
   const left=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[0]))*W)),right=Math.min(W-1,Math.ceil(Math.max(...pts.map(p=>p[0]))*W)),top=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[1]))*H)),bottom=Math.min(H-1,Math.ceil(Math.max(...pts.map(p=>p[1]))*H));
   x0=left;x1=right;y0=top;y1=bottom;
   for(let y=top;y<=bottom;y++){
    const v=(y+.5)/H,crossings=[];for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[j],b=pts[i];if((a[1]>v)!==(b[1]>v))crossings.push((a[0]+(v-a[1])*(b[0]-a[0])/(b[1]-a[1]))*W);}
    crossings.sort((a,b)=>a-b);for(let i=0;i+1<crossings.length;i+=2)for(let x=Math.max(left,Math.ceil(crossings[i]-.5));x<=Math.min(right,Math.floor(crossings[i+1]-.5));x++)mask[y*W+x]=1;
   }
  }else{
   for(let n=0;n<Math.max(1,pts.length-1);n++){
    const a=pts[n],b=pts[Math.min(n+1,pts.length-1)],ax=a[0]*W,ay=a[1]*H,bx=b[0]*W,by=b[1]*H,dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;
    const l=Math.max(0,Math.floor(Math.min(ax,bx)-radius-1)),r=Math.min(W-1,Math.ceil(Math.max(ax,bx)+radius+1)),t=Math.max(0,Math.floor(Math.min(ay,by)-radius-1)),bottom=Math.min(H-1,Math.ceil(Math.max(ay,by)+radius+1));x0=Math.min(x0,l);x1=Math.max(x1,r);y0=Math.min(y0,t);y1=Math.max(y1,bottom);
    for(let y=t;y<=bottom;y++)for(let x=l;x<=r;x++){const u=len?clamp(((x+.5-ax)*dx+(y+.5-ay)*dy)/len):0,coverage=clamp(radius+.5-Math.hypot(x+.5-ax-u*dx,y+.5-ay-u*dy)),i=y*W+x;if(coverage>mask[i])mask[i]=coverage;}
   }
  }
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*W+x;data[i]=stroke.mode==='erase'?data[i]*(1-mask[i]):Math.max(data[i],mask[i]);}
 }
 function blur(input,W,H,radius){
  if(radius<1)return input;
  // Three box passes approximate a Gaussian. Two reused buffers; the vertical pass walks rows
  // with one running sum per column, so every value follows the same arithmetic as before.
  const span=radius*2+1,last=W-1,bottom=H-1,a=new Float32Array(input.length),b=new Float32Array(input.length),sums=new Float64Array(W);let data=input;
  for(let pass=0;pass<3;pass++){
   for(let y=0;y<H;y++){const o=y*W;let sum=0;for(let k=-radius;k<=radius;k++)sum+=data[o+(k<0?0:k>last?last:k)];for(let x=0;x<W;x++){a[o+x]=sum/span;const n=x+radius+1,p=x-radius;sum+=data[o+(n>last?last:n)]-data[o+(p<0?0:p)];}}
   sums.fill(0);for(let k=-radius;k<=radius;k++){const o=(k<0?0:k>bottom?bottom:k)*W;for(let x=0;x<W;x++)sums[x]+=a[o+x];}
   for(let y=0;y<H;y++){const o=y*W,n=y+radius+1,p=y-radius,on=(n>bottom?bottom:n)*W,op=(p<0?0:p)*W;for(let x=0;x<W;x++){b[o+x]=sums[x]/span;sums[x]+=a[on+x]-a[op+x];}}
   data=b;
  }return b;
 }
 // Content-keyed store: recipes and AI Composer copy their strokes on every render, so the
 // same selection arrives as a new array. Only the non-zero box is kept to bound memory.
 const stored=new Map(),hot=[],STORE_PIXELS=4e6,HOT_PIXELS=3e6;let storedPixels=0;
 function pack(width,height,data){
  let x0=width,x1=-1,y0=height,y1=-1;
  for(let y=0;y<height;y++){const o=y*width;for(let x=0;x<width;x++)if(data[o+x]!==0){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;y1=y;}}
  if(x1<0)return{x0:0,y0:0,w:0,h:0,crop:new Float32Array(0)};
  const w=x1-x0+1,h=y1-y0+1,crop=new Float32Array(w*h);for(let y=0;y<h;y++){const o=(y0+y)*width+x0;crop.set(data.subarray(o,o+w),y*w);}return{x0,y0,w,h,crop};
 }
 function unpack(item){const {width,box}=item,data=new Float32Array(width*item.height);for(let y=0;y<box.h;y++)data.set(box.crop.subarray(y*box.w,(y+1)*box.w),(box.y0+y)*width+box.x0);return data;}
 function warm(item){const i=hot.indexOf(item);if(i>=0)hot.splice(i,1);hot.push(item);while(hot.length>1&&(hot.length>6||hot.reduce((n,x)=>n+x.width*x.height,0)>HOT_PIXELS))hot.shift().data=null;}
 function remember(key,entry){
  const box=pack(entry.width,entry.height,entry.data),size=box.w*box.h;if(size>STORE_PIXELS/3)return;
  const old=stored.get(key);if(old){stored.delete(key);storedPixels-=old.box.w*old.box.h;}
  while(stored.size&&(stored.size>=48||storedPixels+size>STORE_PIXELS)){const [k,v]=stored.entries().next().value;stored.delete(k);storedPixels-=v.box.w*v.box.h;const i=hot.indexOf(v);if(i>=0)hot.splice(i,1);}
  const item={width:entry.width,height:entry.height,box,data:entry.data};stored.set(key,item);storedPixels+=size;warm(item);
 }
 function recall(key,list,soft){
  const item=stored.get(key);if(!item)return null;stored.delete(key);stored.set(key,item);
  if(!item.data)item.data=unpack(item);warm(item);const {width,height,data}=item;
  return{strokes:list,width,height,soft,data,at:(u,v)=>sample(data,width,height,u,v)};
 }
 // Exact per-pixel reader of mask.at((x+.5)/W,(y+.5)/H): column taps are computed once.
 function sampler(mask,W,H){
  const {data,width:w,height:h}=mask,A=new Int32Array(W),C=new Int32Array(W),FX=new Float64Array(W),filled=new Uint8Array(h);
  // Hàng mặt nạ toàn 0: nội suy từ hai hàng như vậy luôn ra 0, khỏi lấy mẫu từng điểm.
  let mx0=w,mx1=-1,my0=h,my1=-1;
  for(let y=0;y<h;y++){const o=y*w;for(let x=0;x<w;x++)if(data[o+x]!==0){filled[y]=1;if(x<mx0)mx0=x;if(x>mx1)mx1=x;if(y<my0)my0=y;my1=y;}}
  for(let x=0;x<W;x++){const X=clamp((x+.5)/W*w-.5,0,w-1),a=Math.floor(X);A[x]=a;C[x]=Math.min(w-1,a+1);FX[x]=X-a;}
  let row=NaN,b=0,d=0,fy=0;
  const at=(x,y)=>{
   if(!(Number.isInteger(x)&&x>=0&&x<W&&Number.isInteger(y)))return sample(data,w,h,(x+.5)/W,(y+.5)/H);
   if(y!==row){const Y=clamp((y+.5)/H*h-.5,0,h-1);b=Math.floor(Y);d=Math.min(h-1,b+1);fy=Y-b;row=y;}
   const a=A[x],c=C[x],fx=FX[x],p=b*w,q=d*w;return(data[p+a]*(1-fx)+data[p+c]*fx)*(1-fy)+(data[q+a]*(1-fx)+data[q+c]*fx)*fy;
  };
  // Khung (điểm ảnh) chứa mọi điểm có giá trị khác 0, nới rộng để an toàn; khung rỗng khi mặt nạ toàn 0.
  at.bounds=mx1<0?{x0:0,y0:0,x1:-1,y1:-1}:{x0:Math.max(0,Math.floor((mx0-.5)*W/w-.5)-1),x1:Math.min(W-1,Math.ceil((mx1+1.5)*W/w-.5)+1),y0:Math.max(0,Math.floor((my0-.5)*H/h-.5)-1),y1:Math.min(H-1,Math.ceil((my1+1.5)*H/h-.5)+1)};
  // Whole rows into out[r*W+x] (1 - value when inverted), same arithmetic as at().
  at.rows=(y0,count,out,invert=false)=>{
   for(let r=0;r<count;r++){const Y=clamp((y0+r+.5)/H*h-.5,0,h-1),b=Math.floor(Y),d=Math.min(h-1,b+1),fy=Y-b,gy=1-fy,p=b*w,q=d*w,o=r*W;
    if(!filled[b]&&!filled[d]){out.fill(invert?1:0,o,o+W);continue;}
    for(let x=0;x<W;x++){const a=A[x],c=C[x],fx=FX[x],gx=1-fx,v=(data[p+a]*gx+data[p+c]*fx)*gy+(data[q+a]*gx+data[q+c]*fx)*fy;out[o+x]=invert?1-v:v;}}
   return out;
  };
  return at;
 }
 function raster(strokes,W,H,{cap=1536,feather=0}={}){
  const edge=Math.max(2,Math.min(1536,cap)),k=Math.min(1,edge/Math.max(W,H)),width=Math.max(2,Math.round(W*k)),height=Math.max(2,Math.round(H*k)),soft=clamp(Number(feather)||0),found=caches.find(c=>c.strokes===strokes&&c.width===width&&c.height===height&&c.soft===soft);
  if(found)return found;
  const list=Array.isArray(strokes)?strokes:[],key=width+'x'+height+':'+soft+':'+JSON.stringify(list),known=recall(key,list,soft);if(known)return known;
  const previous=caches.find(c=>c.width===width&&c.height===height&&c.strokes.length&&list.length>=c.strokes.length&&c.strokes.slice(0,-1).every((s,i)=>list[i]===s));
  let raw=new Float32Array(width*height),start=0,before=raw;
  if(previous){if(list.length>previous.strokes.length&&previous.strokes.every((s,i)=>list[i]===s)){raw=new Float32Array(previous.raw);start=previous.strokes.length;}else{raw=new Float32Array(previous.before);start=previous.strokes.length-1;}}
  for(let i=start;i<list.length;i++){if(i===list.length-1)before=new Float32Array(raw);stamp(list[i],raw,width,height);}
  const radius=Math.round(soft*Math.min(width,height)*.012),data=blur(raw,width,height,radius),entry={strokes:list,width,height,soft,raw,before,data,at:(u,v)=>sample(data,width,height,u,v)};
  while(caches.length&&(caches.length>=3||caches.reduce((n,c)=>n+c.width*c.height,0)+width*height>2.5e6))caches.shift();caches.push(entry);remember(key,entry);return entry;
 }
 function contours(mask,threshold=.5){
  const {width:W,height:H,data}=mask,segments=[],value=(x,y)=>x<0||y<0||x>=W||y>=H?0:data[y*W+x],table={1:[[3,0]],2:[[0,1]],3:[[3,1]],4:[[1,2]],5:[[3,0],[1,2]],6:[[0,2]],7:[[3,2]],8:[[2,3]],9:[[2,0]],10:[[0,1],[2,3]],11:[[2,1]],12:[[1,3]],13:[[1,0]],14:[[0,3]]};
  for(let y=-1;y<H;y++)for(let x=-1;x<W;x++){
   const v=[value(x,y),value(x+1,y),value(x+1,y+1),value(x,y+1)],code=v.reduce((n,a,i)=>n+(a>=threshold?1<<i:0),0),pairs=table[code];if(!pairs)continue;
   const points=[[x+.5,y+.5],[x+1.5,y+.5],[x+1.5,y+1.5],[x+.5,y+1.5]],edge=n=>{const a=n,b=(n+1)%4,t=(threshold-v[a])/(v[b]-v[a]||1);return[(points[a][0]+(points[b][0]-points[a][0])*t)/W,(points[a][1]+(points[b][1]-points[a][1])*t)/H];};
   for(const pair of pairs)segments.push(pair.map(edge));
  }
  const key=p=>Math.round(p[0]*1e7)+','+Math.round(p[1]*1e7),links=new Map(),used=new Set();segments.forEach((s,i)=>s.forEach(p=>{const k=key(p);if(!links.has(k))links.set(k,[]);links.get(k).push(i);}));const paths=[];
  for(let i=0;i<segments.length;i++){if(used.has(i))continue;const path=[segments[i][0],segments[i][1]];used.add(i);let tip=key(path.at(-1));while(tip!==key(path[0])){const next=links.get(tip)?.find(j=>!used.has(j));if(next===undefined)break;used.add(next);const s=segments[next],p=key(s[0])===tip?s[1]:s[0];path.push(p);tip=key(p);}if(path.length>2)paths.push(path);}
  return paths;
 }
 function append(points,next,minDistance=.0005){if(!point(next))return points;const last=points.at(-1);if(last&&Math.hypot(next[0]-last[0],next[1]-last[1])<minDistance)return points;if(points.length>=MAX_POINTS)return points;return[...points,[clamp(next[0]),clamp(next[1])]];}
 return{MAX_STROKES,MAX_POINTS,hasPaint,stamp,raster,sampler,contours,append,invalidate(){caches.length=0;stored.clear();hot.length=0;storedPixels=0;},get storedPixels(){return storedPixels;}};
});
