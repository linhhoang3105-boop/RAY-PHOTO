/* v217: kéo, đổi cỡ, xoay, tô lớp ghép cho mượt. Trong lúc tay còn chạm, ảnh đứng yên (đã bỏ lớp đang chỉnh) và một hình
   của lớp đó, đã lên đúng màu phim, đi theo tay. Thả tay thì cả ảnh được dựng lại như cũ; ảnh lưu không qua đường này. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else{root.RayPeopleLive=api;api.init();}})(typeof globalThis!=='undefined'?globalThis:this,root=>{
 'use strict';
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);},T=10,MOST=360000;

 /* ---------- Màu: lớp đã hòa cảnh → đúng màu đang thấy trên ảnh ---------- */
 function solve(A,B){
  for(let c=0;c<T;c++){
   let p=c;for(let r=c+1;r<T;r++)if(Math.abs(A[r*T+c])>Math.abs(A[p*T+c]))p=r;if(!(Math.abs(A[p*T+c])>1e-12))return null;
   if(p!==c){for(let k=0;k<T;k++){const v=A[c*T+k];A[c*T+k]=A[p*T+k];A[p*T+k]=v;}for(let k=0;k<3;k++){const v=B[c*3+k];B[c*3+k]=B[p*3+k];B[p*3+k]=v;}}
   for(let r=0;r<T;r++)if(r!==c){const f=A[r*T+c]/A[c*T+c];if(!f)continue;for(let k=c;k<T;k++)A[r*T+k]-=f*A[c*T+k];for(let k=0;k<3;k++)B[r*3+k]-=f*B[c*3+k];}
  }
  for(let r=0;r<T;r++)for(let k=0;k<3;k++)B[r*3+k]/=A[r*T+r];return B;
 }
 const terms=(v,r,g,b)=>{v[0]=1;v[1]=r;v[2]=g;v[3]=b;v[4]=r*r;v[5]=g*g;v[6]=b*b;v[7]=r*g;v[8]=g*b;v[9]=r*b;};
 // Học phép đổi màu từ những điểm nhìn thấy cả hai bên. Lượt hai bỏ điểm lạ (chữ, người khác che lên lớp này).
 function fit(layer,seen){
  const N=layer.length/4,step=Math.max(1,Math.floor(N/30000))|1,v=new Float64Array(T);let coef=null;
  for(let pass=0;pass<2;pass++){
   const A=new Float64Array(T*T),B=new Float64Array(T*3);let n=0;
   for(let p=0;p<N;p+=step){
    const i=p*4;if(layer[i+3]<250||seen[i+3]<250)continue;terms(v,layer[i]/255,layer[i+1]/255,layer[i+2]/255);const y=[seen[i]/255,seen[i+1]/255,seen[i+2]/255];
    if(coef){let far=0;for(let c=0;c<3;c++){let s=0;for(let k=0;k<T;k++)s+=coef[k*3+c]*v[k];far=Math.max(far,Math.abs(s-y[c]));}if(far>.14)continue;}
    for(let r=0;r<T;r++){for(let k=r;k<T;k++)A[r*T+k]+=v[r]*v[k];for(let c=0;c<3;c++)B[r*3+c]+=v[r]*y[c];}n++;
   }
   if(n<150)return coef;
   const keep=n*2e-4;for(let r=0;r<T;r++){for(let k=0;k<r;k++)A[r*T+k]=A[k*T+r];A[r*T+r]+=r?keep:0;}for(let c=0;c<3;c++)B[(c+1)*3+c]+=keep;
   coef=solve(A,B)||coef;if(!coef)return null;
  }
  return coef;
 }
 // rest: phần phim làm theo từng chỗ (hạt, quầng, tối góc) mà phép đổi màu chung không có; giữ nguyên lúc vừa chạm.
 function recolor(layer,coef,rest=null,out=new Uint8ClampedArray(layer.length)){
  const c=coef;for(let i=0,j=0;i<layer.length;i+=4,j+=3){
   const a=layer[i+3];out[i+3]=a;if(!a){out[i]=out[i+1]=out[i+2]=0;continue;}
   let R=layer[i],G=layer[i+1],B=layer[i+2];
   if(c){const r=R/255,g=G/255,b=B/255,rr=r*r,gg=g*g,bb=b*b,rg=r*g,gb=g*b,rb=r*b;
    R=255*(c[0]+c[3]*r+c[6]*g+c[9]*b+c[12]*rr+c[15]*gg+c[18]*bb+c[21]*rg+c[24]*gb+c[27]*rb);
    G=255*(c[1]+c[4]*r+c[7]*g+c[10]*b+c[13]*rr+c[16]*gg+c[19]*bb+c[22]*rg+c[25]*gb+c[28]*rb);
    B=255*(c[2]+c[5]*r+c[8]*g+c[11]*b+c[14]*rr+c[17]*gg+c[20]*bb+c[23]*rg+c[26]*gb+c[29]*rb);}
   if(rest){R+=rest[j];G+=rest[j+1];B+=rest[j+2];}
   out[i]=R;out[i+1]=G;out[i+2]=B;
  }
  return out;
 }
 function remainder(layer,seen,coef){
  const base=recolor(layer,coef),rest=new Int16Array(layer.length/4*3);
  for(let i=0,j=0;i<layer.length;i+=4,j+=3){
   const a=layer[i+3];if(a<200||seen[i+3]<250)continue;const r=seen[i]-base[i],g=seen[i+1]-base[i+1],b=seen[i+2]-base[i+2],w=smooth(200,252,a)*(1-smooth(30,64,Math.max(Math.abs(r),Math.abs(g),Math.abs(b))));
   rest[j]=r*w;rest[j+1]=g*w;rest[j+2]=b*w;
  }
  return rest;
 }

 /* ---------- Bút: chỉ tính khúc vừa kéo ---------- */
 // Cùng công thức đầu bút với RayBrush.raster. Trả về khung vừa đổi để chỉ vẽ lại chỗ đó.
 function stamp(mask,W,H,a,b,size,softness){
  const radius=Math.max(.5,clamp(Number(size)||.12,.015,.5)*Math.min(W,H)/2),soft=clamp(Number(softness)||0),inner=radius*(1-soft*.98),span=Math.max(.0001,radius-inner),ax=a[0]*W,ay=a[1]*H,dx=b[0]*W-ax,dy=b[1]*H-ay,len=dx*dx+dy*dy;
  const x0=Math.max(0,Math.floor(Math.min(ax,ax+dx)-radius)),x1=Math.min(W-1,Math.ceil(Math.max(ax,ax+dx)+radius)),y0=Math.max(0,Math.floor(Math.min(ay,ay+dy)-radius)),y1=Math.min(H-1,Math.ceil(Math.max(ay,ay+dy)+radius));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5,t=len?clamp(((px-ax)*dx+(py-ay)*dy)/len):0,d=Math.hypot(px-ax-t*dx,py-ay-t*dy);if(d>=radius)continue;const f=soft<=.00001||d<=inner?1:1-smooth(0,1,(d-inner)/span),k=y*W+x;if(f>mask[k])mask[k]=f;}
  return x1<x0||y1<y0?null:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
 }
 // full: ảnh gốc của lớp (chưa cắt) đã lên màu, dùng khi khôi phục. Xóa thì không cần.
 function brush(before,out,W,mask,box,full=null){
  for(let y=box.y;y<box.y+box.h;y++)for(let x=box.x;x<box.x+box.w;x++){
   const k=y*W+x,i=k*4,t=mask[k];if(!(t>0))continue;const a=before[i+3];
   if(!full){out[i+3]=a*(1-t);continue;}
   const under=a*(1-t),sum=255*t+under;for(let c=0;c<3;c++)out[i+c]=(full[i+c]*255*t+before[i+c]*under)/sum;out[i+3]=sum;
  }
 }

 const api={fit,recolor,remainder,stamp,brush,begin:()=>false,update:()=>null,end(){},flush(){},cancel(){},painted(){},beforeDraw(){},relayout(){},paint:()=>false,warmSoon(){},get active(){return false;}};
 api.init=()=>{
  const compose=root.RayCompose,core=root.RayComposeCore,wrap=document.getElementById('canvasWrap');if(!compose?.live||!wrap)return;
  const live=compose.live,make=()=>document.createElement('canvas'),frame=document.createElement('div'),box=document.createElement('div'),shade=make(),body=make(),front=make();
  frame.id='personLive';frame.className='person-live';frame.hidden=true;frame.setAttribute('aria-hidden','true');box.className='person-live-layer';box.append(shade,body);frame.append(box,front);wrap.append(frame);
  let now=null,showing=false,restTimer=0,endTimer=0,warmTimer=0,matchFrame=0;
  const find=id=>compose.capture().people.find(p=>p.id===id)||null;
  function read(canvas,w,h,paint){canvas.width=w;canvas.height=h;const c=canvas.getContext('2d',{willReadFrequently:true});c.imageSmoothingQuality='high';paint(c);return c.getImageData(0,0,w,h);}
  // Lấy đúng phần ảnh đang hiện nằm dưới khung của lớp, xoay về hướng của lớp; chỗ bị thứ khác che thì bỏ trống.
  function seenUnder(p,image,g,w,h,cover){
   const r=core.personSize(p,image,g.W,g.H),bw=LASTG.bw,cv=make(),data=read(cv,w,h,c=>{c.translate(w/2,h/2);c.scale((p.flipX?-1:1)*w/r.width,(p.flipY?-1:1)*h/r.height);c.rotate(-(p.angle||0)*Math.PI/180);c.translate(-p.x*g.W,-p.y*g.H);c.drawImage(view,bw,bw,g.W,g.H,0,0,g.W,g.H);if(cover){c.globalCompositeOperation='destination-out';c.drawImage(cover,0,0,g.W,g.H);}}).data;cv.width=cv.height=0;return data;
  }
  function layerPixels(canvas,w,h){const cv=make(),im=read(cv,w,h,c=>c.drawImage(canvas,0,0,w,h));cv.width=cv.height=0;return im;}
  function layout(){
   if(!now)return;const g=bodyGeo(),p=find(now.id);if(!g||!p)return;const wr=wrap.getBoundingClientRect(),PW=g.W*g.k,PH=g.H*g.k,r=core.personSize(p,now.image,PW,PH);
   Object.assign(frame.style,{left:g.ox-wr.left+'px',top:g.oy-wr.top+'px',width:PW+'px',height:PH+'px'});Object.assign(box.style,{width:r.width+'px',height:r.height+'px'});now.PW=PW;now.PH=PH;now.bw=r.width;now.bh=r.height;
   if(now.shade)Object.assign(shade.style,{left:now.shade.x*r.width+'px',top:now.shade.y*r.height+'px',width:now.shade.w*r.width+'px',height:now.shade.h*r.height+'px'});place(p);
  }
  function place(p){
   const r=core.personSize(p,now.image,now.PW,now.PH),x=p.x*now.PW-now.bw/2,y=p.y*now.PH-now.bh/2,k=r.width/now.bw;
   box.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) rotate('+(p.angle||0)+'deg) scale('+(p.flipX?-k:k)+','+(p.flipY?-k:k)+')';
   body.style.opacity=String(clamp(p.opacity??1));shade.style.opacity=String(clamp(p.opacity??1)*clamp(Number(p.shadow)||0));
  }
  function takeAway(){frame.hidden=true;for(const c of [shade,body,front])c.width=c.height=0;clearTimeout(restTimer);clearTimeout(endTimer);if(matchFrame)cancelAnimationFrame(matchFrame);matchFrame=0;const was=now;now=null;was?.resume?.();}
  function show(){body.getContext('2d').putImageData(new ImageData(now.pixels,now.w,now.h),0,0);}
  const redraw=()=>draw();
  api.begin=id=>{
   if(now&&!live.id)redraw();if(now?.id===id&&live.id===id){clearTimeout(endTimer);now.ending=false;return true;}
   const p=find(id),image=p&&!p.hidden?live.image(p):null,g=bodyGeo();if(!image||!g||!(g.k>0)||typeof preview==='undefined'||!preview||compose.busy)return false;
   try{
    const r=core.personSize(p,image,g.W*g.k,g.H*g.k),dpr=clamp(window.devicePixelRatio||1,1,3),k=Math.min(1,r.width*dpr/image.width,Math.sqrt(MOST/(image.width*image.height))),w=Math.max(8,Math.round(image.width*k)),h=Math.max(8,Math.round(image.height*k));
    const tone=live.toned(p),layer=layerPixels(tone.canvas,w,h).data,over=live.cover(p),seen=seenUnder(p,image,g,w,h,over),coef=fit(layer,seen),rest=remainder(layer,seen,coef),resume=now?.resume||root.RayPreview?.pause?.({keepInput:true});
    if(now){now.resume=null;takeAway();}
    now={id,image,w,h,coef,rest,params:tone.params,pixels:recolor(layer,coef,rest),resume,shade:null,ending:false,full:null};
    showing=true;try{live.show(id);}finally{showing=false;}
    body.width=w;body.height=h;show();const s=live.shade(p);if(s){now.shade={x:s.x,y:s.y,w:s.w,h:s.h};shade.width=s.image.width;shade.height=s.image.height;shade.getContext('2d').drawImage(s.image,0,0);}
    if(over){live.front(over);front.width=over.width;front.height=over.height;front.getContext('2d').drawImage(over,0,0);over.width=over.height=0;}front.hidden=!over;
    layout();frame.hidden=false;return true;
   }catch(error){console.warn('Chưa kéo mượt được lớp ghép, dùng cách cũ',error);live.cancel();takeAway();return false;}
  };
  // Tay dừng một nhịp thì hòa lại theo chỗ mới, để lúc thả tay màu không nhảy.
  function match(){
   if(!now||now.painting||compose.busy)return;const p=find(now.id),c=p&&live.match(p);if(!c)return;now.pixels=recolor(layerPixels(c,now.w,now.h).data,now.coef,now.rest);now.full=null;now.params=live.toned(p).params;show();
  }
  api.update=(values,{tone=false}={})=>{
   if(!now)return null;const id=now.id;live.set(s=>({...s,people:s.people.map(p=>p.id===id?{...p,...values}:p)}));const p=find(id);if(!p)return null;place(p);clearTimeout(restTimer);
   if(tone){if(!matchFrame)matchFrame=requestAnimationFrame(()=>{matchFrame=0;match();});}else if('x'in values||'size'in values)restTimer=setTimeout(match,180);
   return p;
  };
  // Vẽ lớp này bằng bút: chỉ hình đang hiện đổi, viền và màu tính lại khi thả tay.
  api.paint=(stroke,fresh)=>{
   if(!now)return false;const {w,h}=now,points=stroke.points,last=points.at(-1);
   if(fresh){now.painting=true;now.before=now.pixels.slice();now.mask=new Float32Array(w*h);clearTimeout(restTimer);
    if(stroke.mode!=='erase'&&!now.full){const im=layerPixels(live.original(find(now.id)),w,h);if(now.params)root.RayPeopleHarmony?.apply(im.data,w,h,{...now.params,grain:0});now.full=recolor(im.data,now.coef);}}
   const area=stamp(now.mask,w,h,points.at(-2)||last,last,stroke.size,stroke.softness);if(!area)return true;
   brush(now.before,now.pixels,w,now.mask,area,stroke.mode==='erase'?null:now.full);body.getContext('2d').putImageData(new ImageData(now.pixels,w,h),0,0,area.x,area.y,area.w,area.h);return true;
  };
  // v224: dựng lại cả ảnh mà nặng (AI cứu sáng) thì chờ lâu hơn, để thả ra nắm lại chỉnh tiếp không bị khựng.
  let heavy=0,began=0;
  api.end=(wait=heavy>350?900:240)=>{if(!now)return;now.painting=false;now.ending=true;clearTimeout(endTimer);endTimer=setTimeout(api.flush,wait);};
  api.flush=()=>{if(!now)return;clearTimeout(endTimer);clearTimeout(restTimer);now.ending=true;live.hide();};
  // Có việc khác cần vẽ lại ảnh khi vừa thả tay: trả lớp về ảnh ngay trong lượt vẽ đó.
  api.beforeDraw=()=>{if(now?.ending&&!showing&&live.id)live.release(false);began=Date.now();};
  api.painted=()=>{if(began){heavy=Math.max(Date.now()-began,heavy*.8);began=0;}if(now&&!showing&&!live.id)takeAway();else if(now&&!showing)layout();api.warmSoon();};
  api.cancel=()=>{live.cancel();if(now)takeAway();};
  api.relayout=()=>{if(now&&!showing)layout();};
  // Lúc rảnh, dựng sẵn ảnh không có lớp đang chọn để lần chạm đầu tiên không phải chờ.
  api.warmSoon=()=>{
   clearTimeout(warmTimer);if(document.body.dataset.editorTool!=='people'||typeof source==='undefined'||!source)return;
   warmTimer=setTimeout(()=>{const s=compose.capture(),p=s.people.find(x=>x.id===s.selectedPerson)||s.people.at(-1);if(now||!p||p.hidden||live.ready(p.id)||document.body.dataset.editorTool!=='people'||document.hidden)return;if(!root.RayPreview?.isQuiet?.()){api.warmSoon();return;}live.warm(p.id);},900);
  };
  Object.defineProperty(api,'active',{get:()=>!!now,configurable:true});
  Object.defineProperty(api,'holding',{get:()=>!!now&&!now.ending,configurable:true});
 };
 return api;
});
