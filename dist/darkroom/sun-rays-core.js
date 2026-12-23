/* RAY "Tia nắng" (v220): những tia nắng tỏa ra từ mặt trời, như nắng sớm lọt qua tán cây.
   - Nguồn nắng đặt ở đâu cũng được (trong ảnh hay ngoài mép); tia xòe về phía cảnh, dài ngắn, dày mỏng không đều.
   - Tia đọc chính tấm ảnh: chỗ trời sáng giữa tán lá thả tia mạnh, chỗ bị thân cây, mái nhà che thì tia yếu đi.
   - Nằm sau người (có vùng người của RAY thì tia chỉ phủ nhẹ lên người), sáng thêm theo ánh sáng tuyến tính nên không
     bệt trắng; nền trời mịn không bị sọc màu. Cường độ 0 thì không đổi một điểm ảnh nào.
   Không dùng DOM; chạy được trong trang, worker và Node. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RaySunRaysCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const VERSION=1,GRID=560,OPEN=288;
 const defaults={rayTia:0,rayTiaX:.85,rayTiaY:-.04,rayTiaAngle:0,rayTiaSpread:.5,rayTiaLength:.6,rayTiaCount:.45,rayTiaSoft:.4,rayTiaWarm:.6,rayTiaFront:.3,rayTiaSeed:1};
 const limits={rayTia:[0,1],rayTiaX:[-.3,1.3],rayTiaY:[-.3,1.3],rayTiaAngle:[-90,90],rayTiaSpread:[0,1],rayTiaLength:[0,1],rayTiaCount:[0,1],rayTiaSoft:[0,1],rayTiaWarm:[0,1],rayTiaFront:[0,1],rayTiaSeed:[0,99]};
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t;
 const num=(v,key)=>{const n=Number(v),[a,b]=limits[key];return v!=null&&Number.isFinite(n)?clamp(n,a,b):defaults[key];};
 const LINEAR=new Float32Array(256);for(let i=0;i<256;i++){const s=i/255;LINEAR[i]=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}
 const STEPS=8192,GAMMA=new Float32Array(STEPS+2);for(let i=0;i<=STEPS+1;i++){const v=Math.min(1,i/STEPS);GAMMA[i]=255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055);}
 function settings(p){const s={};for(const k of Object.keys(defaults))s[k.replace(/^rayTia/,'').toLowerCase()||'amount']=num(p?.[k],k);return s;}
 const active=p=>num(p?.rayTia,'rayTia')>.001;
 const hash=(i,j)=>{let h=Math.imul(i|0,374761393)+Math.imul(j|0,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296;};
 function wave(x,row){const i=Math.floor(x),f=x-i,t=f*f*(3-2*f);return mix(hash(i,row),hash(i+1,row),t);}
 function wave2(x,y,row){const j=Math.floor(y),f=y-j,t=f*f*(3-2*f);return mix(wave(x,row+j*131),wave(x,row+(j+1)*131),t);}
 function sampler(plane,w,h,W,H){const sx=w/W,sy=h/H;return(x,y)=>{const u=clamp((x+.5)*sx-.5,0,w-1),v=clamp((y+.5)*sy-.5,0,h-1),x0=u|0,y0=v|0,x1=x0<w-1?x0+1:x0,y1=y0<h-1?y0+1:y0,fx=u-x0,fy=v-y0,a=plane[y0*w+x0],b=plane[y0*w+x1],c=plane[y1*w+x0],d=plane[y1*w+x1];return(a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;};}
 // Luminance (gamma 0–1) of a picture of any size, averaged onto a small grid.
 function luma(image,long){
  const W=image.width,H=image.height,d=image.data,k=Math.min(1,long/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),out=new Float32Array(w*h);
  for(let y=0;y<h;y++){const y0=Math.floor(y*H/h),y1=Math.max(y0+1,Math.floor((y+1)*H/h));for(let x=0;x<w;x++){const x0=Math.floor(x*W/w),x1=Math.max(x0+1,Math.floor((x+1)*W/w));let s=0,n=0;for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){const i=(yy*W+xx)*4;s+=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];n++;}out[y*w+x]=s/n/255;}}
  return{plane:out,width:w,height:h};
 }
 // Where the sun probably is: the whitest, most compact glow in the upper part (a blue sky is bright but not white); a
 // picture without one gets the brighter top corner. A glow that runs out of the frame puts the sun just outside it.
 function guess(image){
  const W=image.width,H=image.height,d=image.data,k=Math.min(1,72/Math.max(W,H)),w=Math.max(4,Math.round(W*k)),h=Math.max(4,Math.round(H*k)),white=new Float32Array(w*h);
  for(let y=0;y<h;y++){const y0=Math.floor(y*H/h),y1=Math.max(y0+1,Math.floor((y+1)*H/h));for(let x=0;x<w;x++){const x0=Math.floor(x*W/w),x1=Math.max(x0+1,Math.floor((x+1)*W/w));let s=0,n=0;for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){const i=(yy*W+xx)*4;s+=.5*Math.min(d[i],d[i+1])+.5*Math.min(d[i],d[i+1],d[i+2]);n++;}white[y*w+x]=(s/n/255)**2;}}
  const mean=(cx,cy,r)=>{let s=0,n=0;for(let y=Math.max(0,cy-r);y<=Math.min(h-1,cy+r);y++)for(let x=Math.max(0,cx-r);x<=Math.min(w-1,cx+r);x++){s+=white[y*w+x];n++;}return s/n;};
  const rows=Math.max(2,Math.round(h*.38)),wide=Math.max(4,Math.round(.16*Math.max(w,h)));let best=-1,bx=0,by=0,left=0,right=0;
  for(let y=0;y<rows;y++)for(let x=0;x<w;x++){const a=mean(x,y,1),score=a+.8*(a-mean(x,y,wide))-.35*y/h;if(x<w/2)left+=a;else right+=a;if(score>best){best=score;bx=x;by=y;}}
  const core=mean(bx,by,1),around=mean(bx,by,wide);
  if(core<.35||core-around<.1)return{x:left>right?.1:.9,y:-.05};
  const x=(bx+.5)/w,y=(by+.5)/h;let edge=0,n=0;for(let u=Math.max(0,bx-1);u<=Math.min(w-1,bx+1);u++){edge+=white[u];n++;}
  // Only a clipped glow is the sun itself in the picture; a merely light patch means the sun is above it, out of frame.
  return{x:bx<=1?-.03:bx>=w-2?1.03:x,y:core<.78||y<.14&&edge/n>.93*core?-.04:y};
 }
 // How much light gets through from the sun to each point: the bright gaps (sky between leaves, a window) met on the way,
 // inside the picture only. A picture without gaps gives no reading (weight 0) and the rays stay even.
 function openness(l,s,mask){
  const {plane,width:w,height:h}=l,n=w*h,bright=new Float32Array(n);let mean=0;
  for(let i=0;i<n;i++)mean+=plane[i];mean/=n;
  // What counts as a gap depends on the picture: clearly brighter than its average.
  const lo=clamp(mean+.05,.25,.7),hi=clamp(lo+.28,.5,.97);
  for(let i=0;i<n;i++)bright[i]=smooth(lo,hi,plane[i])*(mask?1-mask[i]:1);
  const sx=s.x*w,sy=s.y*h,D=Math.max(w,h),reach=.55*D,N=40,out=new Float32Array(n);let sum=0,sq=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=x+.5-sx,dy=y+.5-sy,r=Math.hypot(dx,dy)||1,R=Math.min(r,reach);let a=0,c=0;
   for(let k=0;k<N;k++){const t=(k+.5)/N*R/r,u=sx+dx*t,v=sy+dy*t,g=1-.6*k/N;if(u<0||v<0||u>=w||v>=h)continue;a+=g*bright[(v|0)*w+(u|0)];c+=g;}
   const v=c?a/c:0;out[y*w+x]=v;sum+=v;sq+=v*v;}
  mean=sum/n;const sd=Math.sqrt(Math.max(0,sq/n-mean*mean)),scale=1/Math.max(.08,mean+1.2*sd);for(let i=0;i<n;i++)out[i]=clamp(out[i]*scale,0,1.25);
  return{plane:out,width:w,height:h,weight:smooth(.02,.12,sd)};
 }
 // The light of the rays on a grid for one frame shape. image: a small copy of the photo; mask: {data (0–1), width, height}.
 // opts.grid: a coarser grid while the user is dragging; opts.open: the openness of the same sun and mask, computed before.
 function field(image,p,mask,opts={}){
  const s=settings(p),W=image.width,H=image.height,k=(opts.grid||GRID)/Math.max(W,H),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),D=Math.max(w,h);
  const maskAt=mask?sampler(mask.data,mask.width,mask.height,w,h):null;let open=opts.open;
  if(!open){const l=luma(image,OPEN);let small=null;if(mask){const at=sampler(mask.data,mask.width,mask.height,l.width,l.height);small=new Float32Array(l.width*l.height);for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++)small[y*l.width+x]=at(x,y);}open=openness(l,s,small);}
  const openAt=sampler(open.plane,open.width,open.height,w,h);
  const sx=s.x*w,sy=s.y*h,cx=w*.5,cy=h*.55,away=Math.hypot(cx-sx,cy-sy)/D,axis=Math.atan2(cy-sy,cx-sx)+s.angle*Math.PI/180,half=(12+70*s.spread)*Math.PI/180;
  // A sun in the middle of the picture shines all round.
  const round=1-smooth(.12,.34,away),freq=mix(3.2,17,s.count),reach=.28+1.05*s.length,row=(s.seed|0)*977;
  const rays=new Float32Array(w*h),veil=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const dx=x+.5-sx,dy=y+.5-sy,r=Math.hypot(dx,dy)/D,at=Math.atan2(dy,dx);let da=at-axis;da-=2*Math.PI*Math.round(da/(2*Math.PI));
   const cone=mix(1-smooth(half*.45,half*1.12,Math.abs(da)),1,round),fall=Math.exp(-((r/reach)**1.7));if(cone*fall<.002&&r>.6)continue;
   // Broad beams, finer ones inside them, and a slow change along the way: no two rays alike. The noise runs along the
   // direction as a point on a circle would jump at ±180°, so the angle is taken from the axis (the seam lies behind).
   const u=(da+Math.PI)*freq,n=.52*wave2(u,r*1.3,row+11)+.31*wave2(u*2.27+7,r*1.9,row+401)+.17*wave2(u*4.9+3,r*2.6,row+809)*(1-.75*s.soft)+.17*.5*.75*s.soft;
   // Edges open up with distance: crisp near the sun, washed out far away.
   const edge=mix(.05,.2,s.soft)+.07*r,beam=smooth(.5-edge,.6+edge*1.15,n);
   // Close to the sun the rays melt into its glow.
   const melt=smooth(.02,.2,r),lit=mix(1,.5+.68*openAt(x,y),open.weight*melt);
   const body=mix(.5,beam,melt)*lit;
   rays[y*w+x]=cone*fall*body;
   veil[y*w+x]=.16*cone*fall*lit+.5*Math.exp(-((r/.17)**1.15));
  }
  let m=null;if(maskAt){m=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)m[y*w+x]=maskAt(x,y);}
  return{version:VERSION,width:w,height:h,rays,veil,mask:m,open,settings:s};
 }
 function sunColor(warm){const c=[1,.93-.3*warm,.82-.74*warm],y=.2126*c[0]+.7152*c[1]+.0722*c[2];return c.map(v=>v/y);}
 // image: {data,width,height}, the region at (x0,y0) of a W×H frame, changed in place.
 function render(image,f,opts={}){
  const s={...f?.settings,...(opts.settings?{amount:opts.settings.amount,warm:opts.settings.warm,front:opts.settings.front}:{})},amount=clamp(Number(opts.amount??s.amount)||0);if(!f?.rays||!(amount>.001))return 0;
  const {x0=0,y0=0}=opts,W=opts.frameWidth??image.width,H=opts.frameHeight??image.height,iw=image.width,ih=image.height,d=image.data,color=sunColor(s.warm),power=.5*amount,lift=1.7*amount,shade=.22*amount;
  const w=f.width,h=f.height,sx=w/W,sy=h/H,rays=f.rays,veil=f.veil,mask=f.mask,cover=1-s.front;let changed=0;
  const X0=new Int32Array(iw),X1=new Int32Array(iw),FX=new Float32Array(iw);for(let x=0;x<iw;x++){const u=clamp((x0+x+.5)*sx-.5,0,w-1);X0[x]=u|0;X1[x]=Math.min(w-1,X0[x]+1);FX[x]=u-X0[x];}
  for(let y=0;y<ih;y++){const v=clamp((y0+y+.5)*sy-.5,0,h-1),r0=(v|0)*w,r1=Math.min(h-1,(v|0)+1)*w,fy=v-(v|0);
   for(let x=0;x<iw;x++){const i=(y*iw+x)*4;if(!d[i+3])continue;const a=X0[x],b=X1[x],fx=FX[x],w0=(1-fx)*(1-fy),w1=fx*(1-fy),w2=(1-fx)*fy,w3=fx*fy;
    let ray=rays[r0+a]*w0+rays[r0+b]*w1+rays[r1+a]*w2+rays[r1+b]*w3,air=veil[r0+a]*w0+veil[r0+b]*w1+veil[r1+a]*w2+veil[r1+b]*w3;if(ray+air<.0008)continue;
    if(mask){const m=smooth(.25,.75,mask[r0+a]*w0+mask[r0+b]*w1+mask[r1+a]*w2+mask[r1+b]*w3);if(m>0){const keep=1-cover*m;ray*=keep;air*=keep;}}
    // Sunlight does two things: it lights what it falls on (a gain, colours stay rich) and it glows in the air (a little
    // light added on top). The air between the rays is a touch darker, so the rays stand out without washing the picture.
    const L=ray+air,glow=power*L*(.35+.65*clamp(L*1.4)),gain=lift*L,dim=1-shade*clamp(air*3)*(1-clamp(ray*1.8)),noise=(hash(x0+x,y0+y)+hash(y0+y+7919,x0+x))-1;
    for(let c=0;c<3;c++){const v=LINEAR[d[i+c]]*dim,lit=v*(1+gain*color[c]*(1-v)*(1-v)),out=1-(1-lit)*(1-Math.min(.96,glow*color[c])),q=out*STEPS,k=q|0;d[i+c]=GAMMA[k]+(GAMMA[k+1]-GAMMA[k])*(q-k)+noise*.5;}
    changed++;}}
  return changed;
 }
 return{VERSION,GRID,defaults,limits,settings,active,guess,openness,luma,field,render,sunColor};
});
