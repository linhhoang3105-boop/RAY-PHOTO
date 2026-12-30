/* RAY "Blur" (v214): làm mờ kiểu Instagram, chạy hẳn trên máy.
   - Năm kiểu: Xóa phông (người nét, nền mờ), Vòng tròn và Dải (Tilt Shift: nét trong vòng / trong dải), Chuyển động (nền
     kéo vệt; giữ nét người = 'motion', hoặc một vòng tròn = 'sweep', v216), Mờ ảo (cả ảnh mềm và tỏa sáng).
   - Mờ như ống kính: tính trong ánh sáng tuyến tính, nhân hình tròn, đốm đèn sáng nở thành đốm tròn chứ không thành
     vệt xám như làm mờ thường.
   - Xóa phông: trước khi làm mờ, chỗ người đứng được thay bằng màu nền xung quanh, nên màu áo và tóc không loang ra
     nền thành quầng. Mép người lấy từ chính điểm ảnh của khung đang vẽ (mô hình của bộ lọc dẫn hướng), bám từng sợi tóc.
   - Ảnh thấy chân: nền đất ngay chỗ đứng còn nét rồi mờ dần ra xa, như ảnh chụp thật; không thành người dán lên nền mờ.
   - Độ mờ 0: không đổi một điểm ảnh nào. Không dùng DOM; chạy được trong trang, worker và Node. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayLensBlurCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const VERSION=1,GRID=640,STYLES=Object.freeze(['subject','circle','band','motion','dream','sweep']);
 const defaults={rayBlur:0,rayBlurStyle:0,rayBlurX:.5,rayBlurY:.45,rayBlurSize:.35,rayBlurSoft:.5,rayBlurAngle:0,rayBlurLights:.5};
 const limits={rayBlur:[0,1],rayBlurStyle:[0,5],rayBlurX:[0,1],rayBlurY:[0,1],rayBlurSize:[0,1],rayBlurSoft:[0,1],rayBlurAngle:[-180,180],rayBlurLights:[0,1]};
 // Blurred copies are made once at these shares of the largest radius (RADIUS / STREAK, as a share of the long side); every
 // strength in between is a mix of two neighbours, so dragging "Độ mờ" or the circle needs no new copies.
 const STEPS=[.05,.14,.3,.54,.78,1],RADIUS=.032,STREAK=.13;
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
 const num=(v,key)=>{const n=Number(v),[a,b]=limits[key];return v!==null&&v!==''&&Number.isFinite(n)?clamp(n,a,b):defaults[key];};
 const TO_LINEAR=new Float32Array(256);for(let i=0;i<256;i++){const s=i/255;TO_LINEAR[i]=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}
 // Linear → sRGB as 0–255 floats (a fine table, so a smooth sky can be dithered instead of stepping).
 const FINE=4096,TO_SRGB=new Float32Array(FINE+2);for(let i=0;i<=FINE+1;i++){const v=Math.min(1,i/FINE);TO_SRGB[i]=255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055);}
 const encode=v=>{if(v>=1)return 255;if(v<=0)return 0;const u=v*FINE,k=u|0;return TO_SRGB[k]+(TO_SRGB[k+1]-TO_SRGB[k])*(u-k);};
 function settings(p){
  return{amount:num(p?.rayBlur,'rayBlur'),style:STYLES[Math.round(num(p?.rayBlurStyle,'rayBlurStyle'))],x:num(p?.rayBlurX,'rayBlurX'),y:num(p?.rayBlurY,'rayBlurY'),size:num(p?.rayBlurSize,'rayBlurSize'),soft:num(p?.rayBlurSoft,'rayBlurSoft'),angle:num(p?.rayBlurAngle,'rayBlurAngle'),lights:num(p?.rayBlurLights,'rayBlurLights')};
 }
 const active=p=>num(p?.rayBlur,'rayBlur')>.001;
 // Styles that keep the person sharp need RAY's recognition; the others only need the photo.
 // 'motion' and 'sweep' are one effect (a camera moving past): the first keeps the person sharp, the second a round spot.
 const round=s=>s.style==='circle'||s.style==='sweep',streaks=s=>s.style==='motion'||s.style==='sweep';
 const needsPerson=p=>{const s=settings(p).style;return s==='subject'||s==='motion';};

 // ---- Blurs on the grid ----
 function boxPass(src,dst,w,h,r,horizontal){
  const span=2*r+1;
  if(horizontal)for(let y=0;y<h;y++){const o=y*w;let s=0;for(let k=-r;k<=r;k++)s+=src[o+clamp(k,0,w-1)];const m0=Math.min(w,r),m1=Math.max(m0,w-r-1);let x=0;for(;x<m0;x++){dst[o+x]=s/span;s+=src[o+Math.min(w-1,x+r+1)]-src[o];}for(;x<m1;x++){dst[o+x]=s/span;s+=src[o+x+r+1]-src[o+x-r];}for(;x<w;x++){dst[o+x]=s/span;s+=src[o+w-1]-src[o+Math.max(0,x-r)];}}
  else{
   // Down the columns, a whole row at a time (v219): the same running sums, read in memory order.
   const sums=new Float64Array(w);for(let k=-r;k<=r;k++){const o=clamp(k,0,h-1)*w;for(let x=0;x<w;x++)sums[x]+=src[o+x];}
   for(let y=0;y<h;y++){const o=y*w,a=Math.min(h-1,y+r+1)*w,b=Math.max(0,y-r)*w;for(let x=0;x<w;x++){const s=sums[x];dst[o+x]=s/span;sums[x]=s+(src[a+x]-src[b+x]);}}
  }
 }
 function blur(plane,w,h,sigma){
  const r=Math.max(0,Math.round(Math.sqrt(sigma*sigma+.25)-.5));if(!r)return Float32Array.from(plane);
  let a=Float32Array.from(plane),b=new Float32Array(plane.length);
  for(let pass=0;pass<3;pass++){boxPass(a,b,w,h,r,true);boxPass(b,a,w,h,r,false);}
  return a;
 }
 // A round lens opening: the mean over a disc of radius r, row by row from running sums (cost grows with r, not r²).
 function disc(src,w,h,r){
  if(r<2)return blur(src,w,h,Math.max(.6,r*.6));
  const R=Math.ceil(r),pw=w+2*R,sums=new Float64Array(h*(pw+1)),half=new Int32Array(2*R+1);let area=0;
  for(let y=0;y<h;y++){const o=y*w,q=y*(pw+1);let s=0;for(let x=0;x<pw;x++){s+=src[o+clamp(x-R,0,w-1)];sums[q+x+1]=s;}}
  for(let d=-R;d<=R;d++){const c=r*r-d*d;half[d+R]=c>=0?Math.round(Math.sqrt(c)):-1;if(c>=0)area+=2*half[d+R]+1;}
  const out=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let d=-R;d<=R;d++){const k=half[d+R];if(k<0)continue;const q=clamp(y+d,0,h-1)*(pw+1)+R,o=y*w;for(let x=0;x<w;x++)out[o+x]+=sums[q+x+k+1]-sums[q+x-k];}
  for(let i=0;i<out.length;i++)out[i]/=area;
  return out;
 }
 // A straight streak of the given length (grid pixels) along (dx,dy), fading at both ends like a camera that pans.
 function streak(src,w,h,length,dx,dy){
  const n=Math.max(3,Math.min(49,2*Math.ceil(length/2)+1)),out=new Float32Array(w*h);let total=0;
  for(let k=0;k<n;k++){
   const t=(k/(n-1)-.5)*length,weight=1-.45*Math.abs(2*k/(n-1)-1),ox=t*dx,oy=t*dy,ix=Math.floor(ox),iy=Math.floor(oy),fx=ox-ix,fy=oy-iy;total+=weight;
   for(let y=0;y<h;y++){const a=clamp(y+iy,0,h-1)*w,b=clamp(y+iy+1,0,h-1)*w,o=y*w;
    for(let x=0;x<w;x++){const u=clamp(x+ix,0,w-1),v=clamp(x+ix+1,0,w-1);out[o+x]+=weight*((src[a+u]*(1-fx)+src[a+v]*fx)*(1-fy)+(src[b+u]*(1-fx)+src[b+v]*fx)*fy);}}
  }
  for(let i=0;i<out.length;i++)out[i]/=total;
  return out;
 }
 // Bilinear read of a grid plane at a pixel of the W×H frame.
 function sampler(plane,w,h,W,H){
  const sx=w/W,sy=h/H;
  return(x,y)=>{const u=clamp((x+.5)*sx-.5,0,w-1),v=clamp((y+.5)*sy-.5,0,h-1),x0=u|0,y0=v|0,x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),fx=u-x0,fy=v-y0,a=plane[y0*w+x0],b=plane[y0*w+x1],c=plane[y1*w+x0],d=plane[y1*w+x1];return(a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;};
 }
 function resample(plane,w,h,W,H){if(w===W&&h===H)return Float32Array.from(plane);const at=sampler(plane,w,h,W,H),out=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)out[y*W+x]=at(x,y);return out;}

 // ---- The person ----
 // Where to point RAY's object segmenter (512 px, much finer than the 256 px body map: a raised arm, a bag, flowers held in
 // the hands): well inside each figure and on each face. person: RaySunShaftCore.base(); at most `most` points, 0–1 units.
 function points(person,poses,most=3){
  if(!person?.mask)return[];const w=person.width,h=person.height,m=person.mask,D=Math.max(w,h),out=[],inside=q=>q&&q.x>0&&q.x<1&&q.y>0&&q.y<1&&m[Math.floor(q.y*h)*w+Math.floor(q.x*w)]>.6;
  let deep=blur(m,w,h,.035*D),best=-1,at=0;for(let i=0;i<m.length;i++){const v=deep[i]*(m[i]>.6?1:0);if(v>best){best=v;at=i;}}
  if(best>.2)out.push({x:(at%w+.5)/w,y:(Math.floor(at/w)+.5)/h});
  for(const pose of Array.isArray(poses)?poses:[]){const q=pose?.[0];if(out.length<most&&inside(q)&&out.every(p=>Math.hypot(p.x-q.x,p.y-q.y)>.03))out.push({x:q.x,y:q.y});}
  return out;
 }
 // A close look at a figure that is small in the frame: the segmenter always sees 512 px, so a couple far away is outlined
 // from a cut-out round them. In 0–1 frame units; null when the figure already fills most of the frame. ratio = width/height.
 function closeup(person,ratio){
  if(!person?.mask)return null;const w=person.width,h=person.height,m=person.mask;let l=w,r=-1;for(let y=person.top;y<=person.bottom;y++)for(let x=0;x<w;x++)if(m[y*w+x]>.5){if(x<l)l=x;if(x>r)r=x;}
  if(r<0)return null;const tall=(person.bottom+1-person.top)/h,side=Math.max(.35*tall/ratio,.12*(r+1-l)/w),up=.16*tall,x=clamp(l/w-side),y=clamp(person.top/h-up),x1=clamp((r+1)/w+side),y1=clamp((person.bottom+1)/h+up),box={x,y,width:x1-x,height:y1-y};
  return box.width*box.height>.62?null:box;
 }
 // Something held in a hand (flowers, a cup, a phone) shows where the fingers of the body pose reach past the figure. Two
 // points per hand: at the fingertips and a little beyond; hands resting on the body itself are left out. The body map often
 // stops at the elbow, so a hand counts when the shoulders of its pose lie in the figure.
 function hands(person,poses,most=2){
  if(!person?.mask)return[];const w=person.width,h=person.height,m=person.mask,out=[],at=q=>m[clamp(Math.floor(q.y*h),0,h-1)*w+clamp(Math.floor(q.x*w),0,w-1)],inside=q=>q.x>.005&&q.x<.995&&q.y>.005&&q.y<.995;
  for(const pose of Array.isArray(poses)?poses:[]){if(![11,12,13,14].some(k=>pose?.[k]&&at(pose[k])>.3))continue;for(const [a,b]of [[15,19],[16,20]]){
   const wrist=pose?.[a],tip=pose?.[b];if(out.length>=most||!wrist||!tip||!((wrist.visibility??1)>.5))continue;const go=k=>({x:tip.x+(tip.x-wrist.x)*k,y:tip.y+(tip.y-wrist.y)*k}),near={x:tip.x,y:tip.y},past=go(1.2);
   if(!inside(near)||!inside(past)||at(near)>.6&&at(past)>.6)continue;out.push([near,past]);}}
  return out;
 }
 // The body map completed by what the segmenter outlined at those points. A piece is only believed when it holds its own
 // point, is not nearly the whole picture, and covers most of the figure the body map is sure about.
 // held: pairs of pieces, one pair per hand (see hands()). Only what both of them saw, right at the figure and small next to
 // it, is taken for something in the hand; a wall or a bush behind the fingers is not.
 const sound=p=>p?.width>1&&p.height>1&&p.data?.length===p.width*p.height&&!!p.point;
 // A piece on the W×H map; piece.box (0–1 frame units) says which part of the frame it shows, the whole one without it.
 function place(piece,W,H){
  const {width:w,height:h,data,box}=piece;if(!box)return resample(Float32Array.from(data),w,h,W,H);
  const out=new Float32Array(W*H),x0=Math.max(0,Math.floor(box.x*W)),x1=Math.min(W,Math.ceil((box.x+box.width)*W)),y0=Math.max(0,Math.floor(box.y*H)),y1=Math.min(H,Math.ceil((box.y+box.height)*H)),at=sampler(data,w,h,1,1);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const u=((x+.5)/W-box.x)/box.width,v=((y+.5)/H-box.y)/box.height;if(u>=0&&v>=0&&u<1&&v<1)out[y*W+x]=at(u-.5,v-.5);}
  return out;
 }
 function inHand(foreground,held,W,H){
  let figure=0;for(let i=0;i<foreground.length;i++)figure+=foreground[i]>127?1:0;if(!figure)return 0;let found=0;
  for(const pair of Array.isArray(held)?held:[]){
   if(!Array.isArray(pair)||pair.length<2||!pair.every(sound))continue;const [a,b]=pair.map(p=>place(p,W,H)),both=new Float32Array(W*H);for(let i=0;i<both.length;i++)both[i]=Math.min(a[i],b[i]);
   // Grow from the hand through what is new; the figure itself only stops the growth.
   const box=pair[0].box||{x:0,y:0,width:1,height:1},seen=new Uint8Array(W*H),stack=[],list=[],R=Math.max(3,Math.round(.06*Math.sqrt(figure)));
   for(const p of pair){const cx=Math.floor(p.point.x*W),cy=Math.floor(p.point.y*H);for(let y=Math.max(0,cy-R);y<=Math.min(H-1,cy+R);y++)for(let x=Math.max(0,cx-R);x<=Math.min(W-1,cx+R);x++){const i=y*W+x;if(!seen[i]&&both[i]>.5&&foreground[i]<128){seen[i]=1;stack.push(i);}}}
   let edge=false,joined=false;while(stack.length){const i=stack.pop(),x=i%W,y=(i-x)/W;list.push(i);if(x<=box.x*W||y<=box.y*H||x>=(box.x+box.width)*W-1||y>=(box.y+box.height)*H-1)edge=true;for(const j of [x?i-1:-1,x<W-1?i+1:-1,y?i-W:-1,y<H-1?i+W:-1])if(j>=0){if(foreground[j]>127)joined=true;else if(!seen[j]&&both[j]>.5){seen[j]=1;stack.push(j);}}}
   if(list.length<6||edge||!joined||list.length>.3*figure)continue;found++;
   for(const i of list)foreground[i]=Math.max(foreground[i],Math.round(255*smooth(.3,.7,both[i])));
   for(let i=0;i<both.length;i++)if(!seen[i]&&both[i]>.3&&both[i]<=.5){const x=i%W;if(x&&seen[i-1]||x<W-1&&seen[i+1]||seen[i-W]||seen[i+W])foreground[i]=Math.max(foreground[i],Math.round(255*smooth(.3,.7,both[i])));}
  }
  return found;
 }
 function outline(maps,pieces,person,held){
  const W=maps?.width,H=maps?.height;if(!(W>1&&H>1)||maps.foreground?.length!==W*H||!person?.mask)return maps;
  const sure=resample(person.mask,person.width,person.height,W,H),add=new Float32Array(W*H);let known=0,used=0;for(let i=0;i<sure.length;i++)known+=sure[i]>.8?1:0;
  const good=[];
  for(const piece of Array.isArray(pieces)?pieces:[]){
   const w=piece?.width,h=piece?.height,q=piece?.point;if(!sound(piece))continue;
   const b=piece.box,u=b?(q.x-b.x)/b.width:q.x,t=b?(q.y-b.y)/b.height:q.y,own=piece.data[clamp(Math.floor(t*h),0,h-1)*w+clamp(Math.floor(u*w),0,w-1)];if(!(own>.5))continue;
   const v=place(piece,W,H);let area=0,hit=0;for(let i=0;i<v.length;i++)if(v[i]>.5){area++;if(sure[i]>.8)hit++;}
   if(area>.85*W*H*(b?b.width*b.height:1)||hit<.6*area*Math.min(1,known/Math.max(1,area))||area>3.2*Math.max(known,.004*W*H))continue;good.push({v,hit});}
  // Together the pieces must explain the figure; one that only caught a hat or a sleeve adds nothing wrong either.
  for(const {v}of good){used++;for(let i=0;i<v.length;i++){const a=smooth(.3,.7,v[i]);if(a>add[i])add[i]=a;}}
  if(!used&&!held?.length)return maps;
  const foreground=new Uint8Array(W*H);for(let i=0;i<foreground.length;i++)foreground[i]=Math.max(maps.foreground[i],Math.round(255*add[i]));
  const items=inHand(foreground,held,W,H);return used||items?{...maps,foreground,outlined:used,held:items}:maps;
 }
 // person: a RaySunShaftCore.base() result (main subject, ground line, feet); matte: a RayRimLightCore.base() result
 // (outline snapped to the photo, with the linear model that rebuilds it from pixels). Both on their own grids.
 function subject(person,matte,w,h){
  if(!person?.mask)return null;
  const D=Math.max(w,h),own=resample(person.mask,person.width,person.height,w,h),near=blur(own,w,h,.006*D),tight=blur(own,w,h,.0028*D),keep=new Float32Array(w*h),mask=new Float32Array(w*h),snapped=matte?.mask?resample(matte.mask,matte.width,matte.height,w,h):null;
  // Loose hair reaches well past the outline of the map; a sleeve or a shoe does not, and there a blade of grass or a wave
  // of the same colour beside it must not stay sharp.
  const hair=matte?.hairRaw?blur(resample(matte.hairRaw,matte.width,matte.height,w,h),w,h,.009*D):null;
  for(let i=0;i<own.length;i++){const cloth=smooth(.18,.5,tight[i]),loose=smooth(.06,.3,near[i]),t=hair?smooth(.08,.3,hair[i]):1;keep[i]=cloth+(loose-cloth)*t;mask[i]=snapped?snapped[i]*keep[i]:own[i];}
  // Well inside the figure everything stays sharp, whatever the outline model says about a pattern on a shirt.
  const deep=blur(mask,w,h,.004*D),core=new Float32Array(w*h);for(let i=0;i<core.length;i++)core[i]=smooth(.9,.985,deep[i]);
  return{mask,keep,core,coef:matte?.coef?matte.coef.map(c=>resample(c,matte.width,matte.height,w,h)):null,top:person.top/person.height,bottom:(person.bottom+1)/person.height,feet:clamp(person.feet||0)};
 }
 // The backdrop with the person taken out: their place is filled with the colours around it, coarse to fine.
 function backdrop(planes,mask,w,h,photo){
  const D=Math.max(w,h),n=w*h,wide=mask?blur(mask,w,h,.0022*D):null,weight=new Float32Array(n);let open=0;
  for(let i=0;i<n;i++){weight[i]=(mask?1-smooth(.02,.22,Math.max(wide[i],mask[i])):1)*(photo?photo[i]:1);open+=weight[i];}
  if(open<n*.004)return planes.map(p=>Float32Array.from(p));
  const scales=[.09,.03,.01,.004].map(s=>s*D),sums=scales.map(s=>blur(weight,w,h,s));
  return planes.map(plane=>{
   const held=new Float32Array(n);let mean=0;for(let i=0;i<n;i++){held[i]=plane[i]*weight[i];mean+=held[i];}
   const fill=new Float32Array(n).fill(mean/open);
   scales.forEach((s,k)=>{const part=blur(held,w,h,s),sum=sums[k];for(let i=0;i<n;i++)if(sum[i]>1e-4){const t=smooth(0,.25,sum[i]);fill[i]+=(part[i]/sum[i]-fill[i])*t;}});
   for(let i=0;i<n;i++)fill[i]=plane[i]*weight[i]+fill[i]*(1-weight[i]);
   return fill;
  });
 }
 // A plain white border round the photo (a scan, an instant print) is not part of the scene: it stays sharp and does not
 // smear into it. Plane 1 = photo, 0 = border; null when there is none. A white sky or wall reaches much further in.
 // v262: a border is one strip of nearly even width. Where something white in the scene (a sky, a house) touches it, the white
 // run goes on into the scene; there the strip keeps the width it has along the rest of that side.
 function strip(run,most,D){
  const n=run.length,from=most,to=n-most,blocks=16,spots=[];if(to-from<blocks)return null;
  for(let b=0;b<blocks;b++){const a=from+Math.floor((to-from)*b/blocks),z=from+Math.floor((to-from)*(b+1)/blocks),list=Array.from(run.subarray(a,z)).filter(d=>d<=most).sort((p,q)=>p-q);if(list.length>=.3*(z-a))for(const q of [.25,.6])spots.push([(a+z-1)/2,list[Math.floor(q*(list.length-1))]]);}
  // The straight edge most lines agree with; a scan may lie a little askew.
  let best=null;for(let i=0;i<spots.length;i++)for(let j=i;j<spots.length;j++){
   const [x0,d0]=spots[i],[x1,d1]=spots[j],slope=x1>x0?(d1-d0)/(x1-x0):0;if(j>i&&x1<=x0||Math.abs(slope)*n>.016*D)continue;let hit=0,wide=0;for(let k=from;k<to;k++){const at=d0+slope*(k-x0);if(run[k]&&Math.abs(run[k]-at)<=1.5){hit++;wide+=run[k];}}
   if(!best||hit>best.hit||hit===best.hit&&d0<best.d0)best={hit,d0,x0,slope,wide:wide/Math.max(1,hit)};}
  if(!best)return null;const at=k=>Math.max(0,best.d0+best.slope*(k-best.x0));let gone=0;for(let k=from;k<to;k++)if(run[k]<at(k)-1.5)gone++;
  return{share:best.hit/(to-from),gone:gone/(to-from),wide:best.wide,at};
 }
 function border(planes,w,h){
  const D=Math.max(w,h),most=Math.round(.08*D),slack=Math.max(2,.005*D),turn=.016*D,tone=(i,low,part)=>{const r=planes[0][i],g=planes[1][i],b=planes[2][i],hi=Math.max(r,g,b),lo=Math.min(r,g,b);return hi>.6&&lo>low&&hi-lo<part*hi;};
  const sides=[[h,w,(k,d)=>k*w+d],[h,w,(k,d)=>k*w+w-1-d],[w,h,(k,d)=>d*w+k],[w,h,(k,d)=>(h-1-d)*w+k]].map(([lines,depth,at])=>{
   const run=new Int32Array(lines);let ok=0,total=0;
   for(let k=0;k<lines;k++){let d=0;while(d<=most&&d<depth&&tone(at(k,d),.6,.28))d++;run[k]=d;if(k>=most&&k<lines-most){total++;if(d>=1&&d<=most)ok++;}}
   // plain: white all along and never deep. likely: a good part of the side shows one even strip and little speaks against it
   // (a white sky hides where it ends, a light leak stains it) — believed when the photo has a border elsewhere.
   const edge=strip(run,most,D);return{lines,depth,at,run,edge,plain:total>0&&ok>=.9*total,likely:!!edge&&edge.wide>=1.5&&edge.share>=.25&&edge.gone<=.4};
  });
  // Three sides have one: the last side is read again with stained paper counted as well.
  const last=sides.filter(s=>!s.plain&&!s.likely);if(last.length===1){const s=last[0],run=Int32Array.from(s.run,(v,k)=>{let d=v;while(d<=most&&d<s.depth&&tone(s.at(k,d),.05,.95))d++;return d;}),edge=strip(run,most,D);if(edge&&edge.wide>=1&&edge.share>=.2&&edge.gone<=.4)Object.assign(s,{run,edge,likely:true});}
  if(!sides.some(s=>s.plain)&&sides.filter(s=>s.likely&&s.edge.share>=.4).length<3)return null;
  // stained: paper that is not white. Its own whiteness cannot tell the exact edge, the grid does.
  const photo=new Float32Array(w*h).fill(1),stained=new Float32Array(w*h);
  for(const {lines,depth,at,run,edge,plain,likely}of sides){
   if(!plain&&!likely)continue;
   for(let k=0;k<lines;k++){
    const wide=edge?edge.at(k):most,corner=Math.max(0,turn-Math.min(k,lines-1-k));let deep=run[k]>wide+slack+corner?Math.round(wide):Math.min(run[k],most); // Rounded corners are a little deeper.
    if(edge&&deep<wide-1.5)while(deep<wide&&tone(at(k,deep),.15,.8))deep++;
    if(plain||deep)for(let d=0;d<Math.min(depth,deep+1);d++)photo[at(k,d)]=0;
    if(deep&&!tone(at(k,0),.6,.28))for(let d=0;d<Math.min(depth,deep+1);d++)stained[at(k,d)]=1;
   }
  }
  return{photo,stained};
 }
 // The strip where the border meets the scene. inner: the scene without the yellow or red fringe a scan leaves there, so
 // that fringe is not smeared into the blur; edge: where each pixel tells by its own whiteness on which side it lies.
 function seam({photo,stained},w,h){
  const inner=extreme(photo,w,h,Math.max(2,Math.round(.009*Math.max(w,h))),false),near=extreme(photo,w,h,2,false),scene=extreme(photo,w,h,2,true),tinted=extreme(stained,w,h,2,true);
  return{inner,edge:near.map((v,i)=>(1-v)*scene[i]*(1-tinted[i]))};
 }
 // Brightest / darkest value within r grid pixels (a square window, two passes).
 function extreme(src,w,h,r,top){
  // A queue of candidates per line (v219): each value enters and leaves once, whatever the radius. Same result.
  const mid=new Float32Array(src.length),out=new Float32Array(src.length),queue=new Int32Array(Math.max(w,h)),sign=top?1:-1;
  const line=(from,to,o,step,n)=>{let head=0,tail=0,next=0;for(let k=0;k<n;k++){const last=Math.min(n-1,k+r);while(next<=last){const v=sign*from[o+next*step];while(tail>head&&sign*from[o+queue[tail-1]*step]<=v)tail--;queue[tail++]=next++;}while(queue[head]<k-r)head++;to[o+k*step]=from[o+queue[head]*step];}};
  for(let y=0;y<h;y++)line(src,mid,y*w,1,w);for(let x=0;x<w;x++)line(mid,out,x,w,h);
  return out;
 }
 // Light sources clip in a photo (a lamp and white paper are both 255). Small bright spots get their energy back, so
 // they open into bright discs; a big bright sky is left as it is.
 function lamps(planes,w,h,strength){
  if(!(strength>.001))return planes;
  const n=w*h,D=Math.max(w,h),peak=new Float32Array(n);for(let i=0;i<n;i++)peak[i]=Math.max(planes[0][i],planes[1][i],planes[2][i]);
  // Opening (darkest, then brightest within a small window) wipes out small spots and keeps everything larger: the rest
  // of a white shirt or of sunlit grass beside a dark coat is no lamp, and light leaves or blades are not bright enough.
  const r=Math.max(2,Math.round(.013*D)),large=extreme(extreme(peak,w,h,r,false),w,h,r,true),gain=new Float32Array(n);
  for(let i=0;i<n;i++)gain[i]=1+7*strength*smooth(.5,.95,peak[i])*smooth(.15,.5,peak[i]-large[i]);
  return planes.map(p=>{const o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=p[i]*gain[i];return o;});
 }
 // Linear colour planes of a small copy of the frame, at most GRID on the long side.
 function guide(image){
  const W=image?.width,H=image?.height,d=image?.data;if(!Number.isInteger(W)||!Number.isInteger(H)||W<2||H<2||!d||d.length<W*H*4)return null;
  const k=Math.min(1,GRID/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),n=w*h,out=[0,1,2].map(()=>new Float32Array(n)),count=new Float32Array(n);
  for(let y=0;y<H;y++){const row=Math.min(h-1,Math.floor(y*h/H))*w;for(let x=0;x<W;x++){const j=row+Math.min(w-1,Math.floor(x*w/W)),i=(y*W+x)*4;out[0][j]+=TO_LINEAR[d[i]];out[1][j]+=TO_LINEAR[d[i+1]];out[2][j]+=TO_LINEAR[d[i+2]];count[j]++;}}
  for(let j=0;j<n;j++){const c=count[j]||1;out[0][j]/=c;out[1][j]/=c;out[2][j]/=c;}
  return{width:w,height:h,planes:out};
 }
 // What does not depend on the sliders (cached by the caller per picture): colours, the person, the emptied backdrop.
 function base(image,person,matte){
  const g=guide(image);if(!g)return null;const s=person?subject(person,matte,g.width,g.height):null;
  const w=g.width,h=g.height,found=border(g.planes,w,h),photo=found?.photo||null,rim=found?seam(found,w,h):null,clean=rim?backdrop(g.planes,null,w,h,rim.inner):g.planes;
  const empty=s?backdrop(g.planes,s.mask,w,h,rim?.inner||null):null;
  // local: the backdrop's own colour near each point, to take it back out of the half-covered pixels of the outline.
  return{version:VERSION,...g,photo,edge:rim?.edge||null,clean,subject:s,empty,local:empty?empty.map(c=>blur(c,w,h,1.2)):null};
 }
 // Tilt shift: sharp up to r0, fully blurred from r1 (circle: distance from the centre; band: from the middle line), as a
 // share of the long side. Also used by the page to draw the guide.
 function radii(s){
  if(round(s)){const r0=.04+.42*s.size;return{r0,r1:r0*(1.12+1.9*s.soft)+.02};}
  if(s.style==='band'){const r0=.02+.3*s.size;return{r0,r1:r0+.03+.42*s.soft};}
  return null;
 }
 // How strongly the frame is blurred at (x,y) in 0–1 frame units (1 = the chosen strength). ratio = width/height.
 function spread(s,b,ratio){
  const kx=ratio>=1?1:ratio,ky=ratio>=1?1/ratio:1,r=radii(s);
  if(round(s))return(x,y)=>smooth(r.r0,r.r1,Math.hypot((x-s.x)*kx,(y-s.y)*ky));
  if(s.style==='band'){const a=s.angle*Math.PI/180,nx=-Math.sin(a),ny=Math.cos(a);return(x,y)=>smooth(r.r0,r.r1,Math.abs((x-s.x)*kx*nx+(y-s.y)*ky*ny));}
  const p=b.subject;
  if(s.style==='subject'&&p&&p.feet>.01){
   // Ground at the person's own distance is in focus; it softens little by little towards the camera and into the distance.
   // Never a short ramp, not even for a small, far figure or a seated one: that would draw a line across the grass.
   const line=Math.min(1,p.bottom),tall=Math.max(.08,line-p.top),far=clamp(.45*tall,.2,.34);
   return(x,y)=>{const d=y-line,g=d>=0?smooth(0,.3,d):smooth(.004,far,-d);return 1-p.feet*(1-g);};
  }
  return()=>1;
 }
 // What the blurred copies depend on: the same key → the same copies.
 function bankKey(s){const lights=Math.round(s.lights*100);return s.style==='dream'?'dream'+s.amount:streaks(s)?s.style+s.angle+'/'+lights:(s.style==='subject'?'subject':'whole')+lights;}
 // The blurred pictures for the current settings, on the grid. old: an earlier field of the same base; its copies are
 // used again when only the strength, place, size or softness changed.
 function field(b,p,old){
  if(!b?.planes)return null;const s=settings(p),w=b.width,h=b.height,D=Math.max(w,h),still=s.style==='subject'||s.style==='motion',person=still?b.subject:null;
  if(still&&!person)return null;
  const key=bankKey(s),from=person?b.empty:b.clean;let steps=old?.base===b&&old.key===key?old.steps:null;
  if(!steps){
   // A light only shows its extra energy once it is spread out: the boost grows with the radius, so the zone between sharp
   // and blurred does not turn whiter than both sides.
   const share=(lit,k)=>lit===from?from:lit.map((c,q)=>{const p=from[q],o=new Float32Array(c.length);for(let i=0;i<o.length;i++)o[i]=p[i]+(c[i]-p[i])*k;return o;});
   if(s.style==='dream')steps=[.0035,.022].map(k=>from.map(c=>blur(c,w,h,Math.max(.7,k*D*(.35+.9*s.amount)))));
   else if(streaks(s)){const a=s.angle*Math.PI/180,lit=lamps(from,w,h,.35*s.lights);steps=STEPS.map(k=>share(lit,k).map(c=>streak(c,w,h,Math.max(1.5,k*STREAK*D),Math.cos(a),Math.sin(a))));}
   else{const lit=lamps(from,w,h,s.lights);steps=STEPS.map(k=>share(lit,k).map(c=>disc(c,w,h,Math.max(.8,k*RADIUS*D))));}
  }
  return{version:VERSION,base:b,key,width:w,height:h,steps,person,local:person?b.local:null,photo:b.photo,edge:b.edge,settings:s,reach:streaks(s)?.1+.9*s.amount:.08+.92*s.amount,spread:spread(s,b,w/h)};
 }
 // image: {data,width,height}, region at (x0,y0) of a frame W×H (preview or full size). Pixels change in place.
 function render(image,f,opts={}){
  if(!f?.steps)return 0;const s=f.settings;if(!(s.amount>.001))return 0;
  const {frameWidth,frameHeight,x0=0,y0=0}=opts,W=frameWidth??image.width,H=frameHeight??image.height,iw=image.width,ih=image.height,data=image.data,w=f.width,h=f.height;
  const noise=(x,y)=>{let v=Math.imul(x,374761393)+Math.imul(y,668265263)|0;v=Math.imul(v^v>>>13,1274126177);return((v^v>>>16)>>>0)/4294967296-.5;};
  // Every plane shares one grid, so the bilinear corner and weights are worked out once per pixel.
  const left=new Int32Array(iw),right=new Int32Array(iw),mix=new Float32Array(iw);for(let x=0;x<iw;x++){const u=clamp((x0+x+.5)*w/W-.5,0,w-1),k=u|0;left[x]=k;right[x]=Math.min(w-1,k+1);mix[x]=u-k;}
  let ia=0,ib=0,ic=0,id=0,wa=0,wb=0,wc=0,wd=0;const at=p=>p[ia]*wa+p[ib]*wb+p[ic]*wc+p[id]*wd;
  const steps=f.steps,person=f.person,photo=f.photo,edge=f.edge,coef=person?.coef||null,local=f.local,last=steps.length-1,dream=s.style==='dream';let changed=0;
  const depth=smooth(0,1,s.amount)*.5+.5*s.amount,soft=.8*depth,glow=.5*depth,gain=1/(1+.22*glow);
  for(let y=0;y<ih;y++){
   const Y=y0+y,v=(Y+.5)/H,t0=clamp((Y+.5)*h/H-.5,0,h-1),ya=(t0|0)*w,yb=Math.min(h-1,(t0|0)+1)*w,fy=t0-(t0|0);
   for(let x=0;x<iw;x++){
    const X=x0+x,i=(y*iw+x)*4;let e=dream?1:f.spread((X+.5)/W,v);if(!(e>.004))continue;
    const fx=mix[x];ia=ya+left[x];ib=ya+right[x];ic=yb+left[x];id=yb+right[x];wa=(1-fx)*(1-fy);wb=fx*(1-fy);wc=(1-fx)*fy;wd=fx*fy;
    if(photo){let inside=at(photo);const q=at(edge);if(q>.004)inside+=(1-smooth(.35,.65,TO_LINEAR[Math.min(data[i],data[i+1],data[i+2])])-inside)*q;e*=inside;if(!(e>.004))continue;}
    if(dream){
     const z=1.4*noise(X,Y)*e;for(let c=0;c<3;c++){const o=TO_LINEAR[data[i+c]],m=o+(at(steps[0][c])-o)*soft,g=at(steps[1][c])*glow,q=(m+g*(1-Math.min(1,m)))*gain;data[i+c]=Math.round(encode(o+(q-o)*e)+z);}
     changed++;continue;
    }
    let a=0;
    if(person){const kp=at(person.keep);if(kp>.004){a=coef?(at(coef[0])*data[i]+at(coef[1])*data[i+1]+at(coef[2])*data[i+2])/255+at(coef[3]):at(person.mask);a=Math.max(smooth(.08,.9,a)*kp,at(person.core));}if(a>.996)continue;}
    // Between which two copies this radius lies; below the first one the sharp photo itself is the lower one.
    const level=e*f.reach;let k=0;while(k<last&&level>STEPS[k])k++;const lo=k?STEPS[k-1]:0,t=clamp((level-lo)/(STEPS[k]-lo)),z=1.4*noise(X,Y)*Math.min(1,level/STEPS[0]);
    for(let c=0;c<3;c++){
     const o=TO_LINEAR[data[i+c]],high=at(steps[k][c]);let out;
     if(a>.004){
      // A half-covered pixel holds some of the old, sharp backdrop: take that share out, then lay the person over the blur.
      const own=clamp((o-(1-a)*at(local[c]))/Math.max(a,.2),0,1.2),low=k?at(steps[k-1][c]):high,back=k?low+(high-low)*t:high,over=a*own+(1-a)*back;out=k?over:o+(over-o)*t;
     }else{const low=k?at(steps[k-1][c]):o;out=low+(high-low)*t;}
     data[i+c]=Math.round(encode(out)+z);
    }
    changed++;
   }
  }
  return changed;
 }
 return{VERSION,GRID,STYLES,STEPS,defaults,limits,settings,active,needsPerson,round,streaks,blur,disc,streak,guide,points,closeup,hands,outline,subject,backdrop,border,seam,lamps,base,radii,spread,bankKey,field,render};
});
