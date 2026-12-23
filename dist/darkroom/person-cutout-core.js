/* v225: a cut-out person keeps the whole sleeve, the raised arm and the top of the hair.
 * The body map (256 px) that "Thay nền" starts from tears holes in dark cloth and drops an arm lifted beside the head. RAY's
 * object segmenter outlines the same figure from a tap, far more completely but a few pixels too wide all round. So only the
 * places where a real piece is missing are taken from it, and there the edge is found again from the photo's own colours.
 * The outline of everything else (loose hair, fingers) stays as it was. Pure arithmetic, no page access. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayPersonCutoutCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
 // Mean over a (2r+1)² square, edges repeated; two running sums, whatever the radius.
 function box(src,w,h,r){
  const mid=new Float32Array(src.length),out=new Float32Array(src.length),n=2*r+1;
  for(let y=0;y<h;y++){const o=y*w;let s=0;for(let k=-r;k<=r;k++)s+=src[o+clamp(k,0,w-1)];for(let x=0;x<w;x++){mid[o+x]=s/n;s+=src[o+Math.min(w-1,x+r+1)]-src[o+Math.max(0,x-r)];}}
  const sums=new Float64Array(w);for(let k=-r;k<=r;k++){const o=clamp(k,0,h-1)*w;for(let x=0;x<w;x++)sums[x]+=mid[o+x];}
  for(let y=0;y<h;y++){const o=y*w,a=Math.min(h-1,y+r+1)*w,b=Math.max(0,y-r)*w;for(let x=0;x<w;x++){out[o+x]=sums[x]/n;sums[x]+=mid[a+x]-mid[b+x];}}
  return out;
 }
 const blur=(src,w,h,r)=>box(box(src,w,h,r),w,h,r);
 // Distance in pixels (3-4 chamfer) to the nearest pixel where `on` is set, up to about `most`.
 function distance(on,w,h){
  const d=new Float32Array(on.length);for(let i=0;i<d.length;i++)d[i]=on[i]?0:1e6;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;let v=d[i];if(!v)continue;if(x&&d[i-1]+1<v)v=d[i-1]+1;if(y){if(d[i-w]+1<v)v=d[i-w]+1;if(x&&d[i-w-1]+1.36<v)v=d[i-w-1]+1.36;if(x<w-1&&d[i-w+1]+1.36<v)v=d[i-w+1]+1.36;}d[i]=v;}
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;let v=d[i];if(!v)continue;if(x<w-1&&d[i+1]+1<v)v=d[i+1]+1;if(y<h-1){if(d[i+w]+1<v)v=d[i+w]+1;if(x<w-1&&d[i+w+1]+1.36<v)v=d[i+w+1]+1.36;if(x&&d[i+w-1]+1.36<v)v=d[i+w-1]+1.36;}d[i]=v;}
  return d;
 }
 // A segmenter piece (0–1 plane; piece.box says which part of the frame it shows) on the w×h grid.
 function place(piece,w,h){
  const {width:pw,height:ph,data}=piece,b=piece.box||{x:0,y:0,width:1,height:1},out=new Float32Array(w*h);
  for(let y=0;y<h;y++){const v=((y+.5)/h-b.y)/b.height;if(v<0||v>=1)continue;const Y=clamp(v*ph-.5,0,ph-1),y0=Y|0,y1=Math.min(ph-1,y0+1),fy=Y-y0;
   for(let x=0;x<w;x++){const u=((x+.5)/w-b.x)/b.width;if(u<0||u>=1)continue;const X=clamp(u*pw-.5,0,pw-1),x0=X|0,x1=Math.min(pw-1,x0+1),fx=X-x0;out[y*w+x]=(data[y0*pw+x0]*(1-fx)+data[y0*pw+x1]*fx)*(1-fy)+(data[y1*pw+x0]*(1-fx)+data[y1*pw+x1]*fx)*fy;}}
  return out;
 }
 const sound=p=>p?.width>1&&p.height>1&&p.data?.length===p.width*p.height&&Number.isFinite(p.point?.x)&&Number.isFinite(p.point?.y);
 // What the pieces say together. One is believed when it holds its own point, covers most of the figure already found and is
 // not much bigger than it (a wall, a car, the whole picture).
 function figure(mask,pieces){
  const {width:w,height:h,data}=mask,out=new Float32Array(w*h);let known=0,used=0;for(const v of data)known+=v>200?1:0;if(known<w*h*.002)return null;
  for(const piece of Array.isArray(pieces)?pieces:[]){
   if(!sound(piece))continue;const v=place(piece,w,h),at=clamp(Math.floor(piece.point.y*h),0,h-1)*w+clamp(Math.floor(piece.point.x*w),0,w-1);if(!(v[at]>.5))continue;
   let area=0,hit=0;for(let i=0;i<v.length;i++)if(v[i]>.5){area++;if(data[i]>200)hit++;}
   if(hit<.55*area||area>.92*w*h)continue;used++;for(let i=0;i<v.length;i++)if(v[i]>out[i])out[i]=v[i];
  }
  return used?out:null;
 }
 // Colours as a histogram (16³ bins, spread to their neighbours so a little grain does not matter), summing to 1.
 const BINS=16,FLOOR=2e-4,bin=(rgba,i)=>((rgba[i*4]>>4)*BINS+(rgba[i*4+1]>>4))*BINS+(rgba[i*4+2]>>4);
 function colours(rgba,each){
  let a=new Float32Array(BINS**3),total=0;each(i=>{a[bin(rgba,i)]++;total++;});if(total<40)return null;
  for(const step of [1,BINS,BINS*BINS]){const b=new Float32Array(a.length);for(let k=0;k<a.length;k++){const c=Math.floor(k/step)%BINS;b[k]=.5*a[k]+.25*(c?a[k-step]:a[k])+.25*(c<BINS-1?a[k+step]:a[k]);}a=b;}
  for(let k=0;k<a.length;k++)a[k]/=total;return a;
 }
 const within=(on,w,b)=>use=>{for(let y=b.t;y<=b.b;y++)for(let x=b.l;x<=b.r;x++)if(on[y*w+x])use(y*w+x);};
 const shared=(a,b)=>{if(!a||!b)return 0;let s=0;for(let k=0;k<a.length;k++)s+=Math.min(a[k],b[k]);return s;};
 // −2…2: how much more this colour is the person's than the backdrop's; 0 = cannot tell.
 const likelier=(rgba,own,other)=>!own||!other?()=>0:i=>{const k=bin(rgba,i);return clamp(Math.log((own[k]+FLOOR)/(other[k]+FLOOR)),-2,2);};
 // Pixels the arms and shoulders of the body pose run through: points along shoulder–elbow, elbow–wrist and shoulder–shoulder.
 function limbs(poses,w,h){
  const on=[];for(const pose of Array.isArray(poses)?poses:[])for(const [a,b]of [[11,13],[13,15],[12,14],[14,16],[11,12]]){const p=pose?.[a],q=pose?.[b];if(!p||!q||!((p.visibility??1)>.5)||!((q.visibility??1)>.5)&&!(a===11&&b===13||a===12&&b===14))continue;
   for(let k=0;k<=12;k++){const t=k/12,x=p.x+(q.x-p.x)*t,y=p.y+(q.y-p.y)*t;if(x>=0&&x<1&&y>=0&&y<1)on.push(Math.floor(y*h)*w+Math.floor(x*w));}}
  return on;
 }
 // mask: {width,height,data 0–255}; pieces: RayRemoveAI.outlines() with .point (and .box); rgba: the photo on the mask's grid;
 // poses: the body poses RAY already has for this photo (optional).
 // Returns the same mask object when the segmenter has nothing to say about this person.
 function complete(mask,pieces,rgba,poses){
  const w=mask?.width,h=mask?.height;if(!(w>1&&h>1)||mask.data?.length!==w*h||rgba?.length!==w*h*4)return mask;
  const P=figure(mask,pieces);if(!P)return mask;
  const n=w*h,D=Math.max(w,h),M=mask.data,r=Math.max(3,Math.round(.0095*D)),want=new Uint8Array(n),person=new Uint8Array(n),behind=new Uint8Array(n);let known=0;
  for(let i=0;i<n;i++){want[i]=P[i]>.5&&M[i]<230?1:0;person[i]=M[i]>240&&P[i]>.6?1:0;behind[i]=P[i]<.12&&M[i]<26?1:0;known+=M[i]>=128?1:0;}
  // Only patches thicker than the outliner's own slack are missing pieces; the thin rim all round (and loose hair) is not.
  const deep=distance(want.map(v=>1-v),w,h),core=new Uint8Array(n);for(let i=0;i<n;i++)core[i]=deep[i]>r?1:0;
  const near=distance(core,w,h),inner=distance(P.map(v=>v>.5?0:1),w,h),patch=new Uint8Array(n),state=new Uint16Array(n),stack=[],parts=[],bones=limbs(poses,w,h);
  for(let i=0;i<n;i++)patch[i]=want[i]&&(near[i]<=1.7*r||near[i]<=6*r&&inner[i]>.9*r)?1:0;
  for(let s=0;s<n;s++){
   if(!core[s]||state[s])continue;const mark=parts.length+2,list=[],b={l:w,r:0,t:h,b:0};let touch=0,rim=0,sum=0;state[s]=mark;stack.push(s);
   while(stack.length){const i=stack.pop(),x=i%w,y=(i-x)/w;list.push(i);sum+=M[i];if(x<b.l)b.l=x;if(x>b.r)b.r=x;if(y<b.t)b.t=y;if(y>b.b)b.b=y;let edge=false,body=false;for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w]){if(j<0||j>=n)continue;if(patch[j]){if(!state[j]){state[j]=mark;stack.push(j);}}else{edge=true;if(M[j]>=230)body=true;}}if(edge)rim++;if(body)touch++;}
   const pad=Math.round(.08*D),box={l:Math.max(0,b.l-pad),r:Math.min(w-1,b.r+pad),t:Math.max(0,b.t-pad),b:Math.min(h-1,b.b+pad)};
   const own=colours(rgba,use=>list.forEach(use)),seen=sum/list.length/255,part={size:list.length,touch:touch/Math.max(1,rim),cover:seen,person:shared(own,colours(rgba,within(person,w,box))),behind:shared(own,colours(rgba,within(behind,w,box))),bone:bones.reduce((c,i)=>c+(state[i]===mark?1:0),0),sure:list.reduce((c,i)=>c+P[i],0)/list.length,box,list};
   // Part of the person: it hangs on them and is smaller than they are. A gap that shows the backdrop (an arm on the hip)
   // is made of the backdrop's colours, not of theirs, the body map saw little
   // there, no arm runs through it and the segmenter is less than certain of it.
   part.ok=part.touch>=.12&&part.size<=.6*known&&(seen>=.62||part.bone>=3||part.sure>=.985&&part.size>=.01*n||(part.behind<.3?part.person+.4*seen>.32:part.person+.6*seen>part.behind));
   parts.push(part);if(!part.ok)for(const i of list){patch[i]=0;state[i]=1;}
  }
  const kept=parts.filter(p=>p.ok),alpha=new Float32Array(n);
  for(let i=0;i<n;i++)if(state[i]<2)patch[i]=0;
  // Well inside the outline a patch is solid; along its outer edge the photo's colours say where the person ends.
  if(kept.length){
   const told=new Float32Array(n);for(const p of kept){const inside=new Uint8Array(n);for(const i of p.list)inside[i]=inner[i]>1.4*r?1:0;const like=likelier(rgba,colours(rgba,use=>{within(person,w,p.box)(use);within(inside,w,p.box)(use);}),colours(rgba,within(behind,w,p.box)));for(const i of p.list)told[i]=like(i);}
   const calm=box(told,w,h,1);for(let i=0;i<n;i++)if(patch[i])alpha[i]=Math.max(smooth(.7*r,1.5*r,inner[i]),smooth(-1.3,1.3,calm[i]+2.6*(smooth(.5,.97,P[i])-.5)));
  }
  // Cloth the body map saw half through, well inside the outline, is solid as well, so that no seam shows beside a patch.
  for(let i=0;i<n;i++){const a=M[i]/255;alpha[i]=Math.max(alpha[i],a,state[i]!==1&&P[i]>.5?smooth(.45,.88,a)*smooth(.7*r,1.5*r,inner[i]):0);}
  // What belongs to the figure: the outline, solid parts that hang on it, and other people. Smudges of the old backdrop
  // farther out go, nearer ones when their colours are the backdrop's; loose hair is near and has the person's colours.
  const anchor=new Uint8Array(n),flood=s=>{let size=0;const list=[];anchor[s]=1;stack.push(s);while(stack.length){const i=stack.pop(),x=i%w;size++;list.push(i);for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<n&&!anchor[j]&&(M[j]>204||P[j]>.5)){anchor[j]=1;stack.push(j);}}return list;};
  for(let i=0;i<n;i++)if(P[i]>.5&&!anchor[i])flood(i);const small=[];for(let i=0;i<n;i++)if(M[i]>204&&!anchor[i]){const list=flood(i);if(list.length<.08*known)small.push(list);}for(const list of small)for(const i of list)anchor[i]=0;
  const far=distance(anchor,w,h),beside=distance(patch,w,h),soft=box(alpha,w,h,1),all={l:0,r:w-1,t:0,b:h-1},whole=likelier(rgba,colours(rgba,within(person,w,all)),colours(rgba,within(behind,w,all))),data=new Uint8Array(n);
  for(let i=0;i<n;i++){
   let a=alpha[i];if(kept.length&&beside[i]<=1&&(patch[i]||a<.5))a=Math.max(M[i]/255,.5*a+.5*soft[i]);
   if(a>0&&far[i]>1.5*r){a*=1-smooth(.025*D,.055*D,far[i]);if(a<.65)a*=smooth(-1.1,.1,whole(i));}
   data[i]=Math.round(255*a);
  }
  return{...mask,data,completed:kept.length,parts:parts.map(({list,box,...p})=>p)};
 }
 return{complete,figure,place};
});
