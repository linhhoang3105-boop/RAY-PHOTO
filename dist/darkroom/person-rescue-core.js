/* RAY "Cứu người tối" (v208): mở sáng cả người đứng trong bóng (ngược sáng, hoàng hôn, trời sáng sau lưng) như có đèn bù
   thật, cho bộ màu phim. Chạy trên ảnh chụp, trước bước nâng tông cả khung của film-rescue.js.
   - Đo da mặt (mốc khuôn mặt ∩ vùng da), không có mặt thì đo da/người. Đủ sáng rồi: không đổi điểm ảnh nào.
   - Đèn bù cộng ánh sáng theo chất liệu trong không gian tuyến tính: L' = L + (g−1)·c·L/(c+L). Da, tóc, áo cùng nhận một
     nguồn sáng nên cả người sáng cùng nhau (không còn cảnh chỉ khuôn mặt sáng như rọi đèn pin); tóc và áo đen vẫn tối hơn
     da đúng tỉ lệ; chỗ đã sáng (áo trắng dưới nắng) chỉ nhận thêm chút ít.
   - Đất, đá, lan can tối quanh người được mở một phần, nhạt dần khi ra xa, để người không như dán vào ảnh; trời và nền
     sáng giữ nguyên.
   - Điểm ảnh ở mép (tóc bay trước trời sáng) chỉ sáng theo phần ánh sáng thật sự đến từ người, nên không thành viền sáng.
   - Vùng tối của ảnh 8 bit chỉ còn vài mức xám: trước khi nâng, hạt nhiễu và ô vuông JPEG được lọc theo cạnh, màu lọc
     mượt hơn độ sáng; da được kéo một phần về sắc da tự nhiên (bóng râm làm da xanh xám hoặc đỏ gắt).
   Không dùng DOM; chạy được trong trang, worker và Node. */
(function(root,factory){const node=typeof module==='object'&&module.exports,api=factory(()=>node?require('./pixel-kernels.js'):root.RayPixels);if(node)module.exports=api;else root.RayPersonRescueCore=api;})(typeof globalThis!=='undefined'?globalThis:this,getPixels=>{
 'use strict';
 const VERSION=1,GRID=384,MAX_EV=4.4,CURVE=.66,FOOT=.02,CHROMA=.86,LEAN=.72,CRISP=.4,SPREAD=1.7,SKIN=[1.62,.86,.52];
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const LIN=new Float32Array(256);for(let i=0;i<256;i++){const s=i/255;LIN[i]=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}
 const lin=s=>s<=.04045?s/12.92:((s+.055)/1.055)**2.4,srgb=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
 const STEPS=8192,SRGB=new Float32Array(STEPS+2);for(let i=0;i<=STEPS+1;i++)SRGB[i]=255*srgb(Math.min(1,i/STEPS));
 const FAST=new Float32Array(4098);for(let i=0;i<4098;i++)FAST[i]=lin(i/4096);const fast=s=>{const u=s*4096,k=u|0;return FAST[k]+(FAST[k+1]-FAST[k])*(u-k);};// sRGB 0–1 to linear, by table
 // Gamma tables are too coarse near black: interpolate, and dither with a fixed pattern so lifted shadows do not band.
 const encode=v=>{if(v<=0)return 0;if(v>=1)return 255;const u=v*STEPS,k=u|0;return SRGB[k]+(SRGB[k+1]-SRGB[k])*(u-k);};
 function boxPass(src,dst,w,h,r,horizontal){
  const span=2*r+1;
  if(horizontal)for(let y=0;y<h;y++){const o=y*w;let s=0;for(let k=-r;k<=r;k++)s+=src[o+clamp(k,0,w-1)];for(let x=0;x<w;x++){dst[o+x]=s/span;s+=src[o+Math.min(w-1,x+r+1)]-src[o+Math.max(0,x-r)];}}
  else{ // column sums row by row: cache-friendly on full-size frames
   const s=new Float32Array(w);for(let k=-r;k<=r;k++){const o=clamp(k,0,h-1)*w;for(let x=0;x<w;x++)s[x]+=src[o+x];}
   for(let y=0;y<h;y++){const o=y*w,a=Math.min(h-1,y+r+1)*w,b=Math.max(0,y-r)*w;for(let x=0;x<w;x++){dst[o+x]=s[x]/span;s[x]+=src[a+x]-src[b+x];}}
  }
 }
 function blur(plane,w,h,sigma){
  const r=Math.max(0,Math.round(Math.sqrt(sigma*sigma+.25)-.5));if(!r)return Float32Array.from(plane);
  const a=Float32Array.from(plane),b=new Float32Array(plane.length);for(let pass=0;pass<3;pass++){boxPass(a,b,w,h,r,true);boxPass(b,a,w,h,r,false);}return a;
 }
 function plane(data,W,H,w,h){
  const out=new Float32Array(w*h);
  for(let y=0;y<h;y++){const y0=Math.floor(y*H/h),y1=Math.max(y0+1,Math.floor((y+1)*H/h));for(let x=0;x<w;x++){const x0=Math.floor(x*W/w),x1=Math.max(x0+1,Math.floor((x+1)*W/w));let s=0,n=0;for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){s+=data[yy*W+xx];n++;}out[y*w+x]=s/n/255;}}
  return out;
 }
 const quantile=(list,t)=>{if(!list.length)return 0;list.sort((a,b)=>a-b);return list[Math.min(list.length-1,Math.floor(t*list.length))];};
 // Face oval of a 478-point mesh (or any point list): centre, radii in frame units.
 function ovals(faces){
  const out=[];for(const f of Array.isArray(faces)?faces:[]){const pts=(Array.isArray(f)?f:[]).filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y));if(pts.length<4)continue;
   let x0=9,y0=9,x1=-9,y1=-9;for(const p of pts){if(p.x<x0)x0=p.x;if(p.x>x1)x1=p.x;if(p.y<y0)y0=p.y;if(p.y>y1)y1=p.y;}
   if(x1<=0||y1<=0||x0>=1||y0>=1||x1-x0<.006||y1-y0<.006)continue;out.push({cx:(x0+x1)/2,cy:(y0+y1)/2,rx:(x1-x0)/2,ry:(y1-y0)/2});}
  return out;
 }
 // Median display level of the darkest detected face, 0 when no face is found (nothing to go by: look closer).
 const DEEP=.17,DIM=.27;
 function faceLevel(image,faces){
  const {data:d,width:W,height:H}=image||{};let low=9;
  for(const f of ovals(faces)){const v=[];for(let y=Math.max(0,Math.floor((f.cy-f.ry)*H));y<Math.min(H,Math.ceil((f.cy+f.ry)*H));y++)for(let x=Math.max(0,Math.floor((f.cx-f.rx)*W));x<Math.min(W,Math.ceil((f.cx+f.rx)*W));x++){const u=((x+.5)/W-f.cx)/(f.rx*.8),t=((y+.5)/H-f.cy)/(f.ry*.8);if(u*u+t*t>1)continue;const i=(y*W+x)*4;v.push((.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255);}
   if(v.length)low=Math.min(low,quantile(v,.5));}
  return low===9?0:low;
 }
 // Is the whole person as dark as the face? A face shaded by a hand or a hat while arms, legs or shirt are in better light is
 // not a job for one lamp on the whole body: it would wash out what is already lit.
 // 'even' = the whole person is dark; 'grazed' (v234) = most of the person is as dark as the face, but a light grazes part of
 // the skin (a stage or street lamp on a shoulder or a raised hand); 'dressed' = the same with only clothes catching light;
 // 'shaded' = only the face is dark; '' = no face to go by.
 function lighting(maps,faces,image){
  const {width:W,height:H}=maps,{data:d,width:w,height:h}=image,oval=ovals(faces),face=[],arm=[],body=[];if(!oval.length)return'';
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=(x+.5)/w,t=(y+.5)/h,j=Math.min(H-1,Math.floor(t*H))*W+Math.min(W-1,Math.floor(u*W));if(maps.foreground[j]<170)continue;const i=(y*w+x)*4,l=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255,q=Math.min(...oval.map(f=>Math.hypot((u-f.cx)/f.rx,(t-f.cy)/f.ry)));if(q<.85)face.push(l);else if(q>1.2){body.push(l);if(maps.skin?.[j]>150)arm.push(l);}}
  if(!face.length)return'';const top=quantile(face,.9),bare=arm.length>Math.max(8,.12*face.length),dressed=body.length>face.length,skin=1.5*top+.04,cloth=2.2*top+.05;
  if(bare&&quantile(arm,.6)>skin||dressed&&quantile(body,.6)>cloth)return'shaded';
  // Measured on real photos: arms of an evenly dark person reach .7–1.0 of the face's own highlights, grazed ones 1.8–2.0.
  // In between the lamp for all of the body stays: it keeps more contrast.
  return bare&&quantile(arm,.9)>1.5*top+.04?'grazed':dressed&&quantile(body,.9)>cloth?'dressed':'even';
 }
 const evenly=(maps,faces,image)=>lighting(maps,faces,image)==='even';
 // Two looks at one photo, as it is and brightened. A body part either of them sees counts; hair and skin come from the
 // brightened look first, because in near black the plain look mixes them up. Faces and poses of the brightened look win.
 function join(plain,bright){
  const a=plain?.maps,b=bright?.maps;if(!b?.foreground?.length)return plain;
  const W=b.width,H=b.height,n=W*H,same=a?.width===W&&a?.height===H,at=(m,name)=>{const p=m?.[name];if(p?.length!==m?.width*m?.height)return null;if(m===b||same)return p;const o=new Uint8Array(n);for(let y=0;y<H;y++)for(let x=0;x<W;x++)o[y*W+x]=p[Math.min(m.height-1,Math.floor((y+.5)*m.height/H))*m.width+Math.min(m.width-1,Math.floor((x+.5)*m.width/W))];return o;};
  const fa=a?at(a,'foreground'):null,sa=a?at(a,'skin'):null,ha=a?at(a,'hair'):null,sb=at(b,'skin'),hb=at(b,'hair'),foreground=new Uint8Array(n),skin=new Uint8Array(n),hair=new Uint8Array(n);
  for(let i=0;i<n;i++){const f=Math.max(b.foreground[i],fa?fa[i]:0),h=hb?hb[i]:ha?ha[i]:0,s=Math.max(sb?sb[i]:0,sa?sa[i]*(1-h/255):0);foreground[i]=f;hair[i]=h;skin[i]=Math.min(255,s);}
  const box=f=>ovals([f])[0],faces=(bright.faces||[]).slice(),known=faces.map(box).filter(Boolean);
  for(const f of plain?.faces||[]){const q=box(f);if(q&&!known.some(k=>Math.hypot((k.cx-q.cx)/Math.max(k.rx,q.rx),(k.cy-q.cy)/Math.max(k.ry,q.ry))<1))faces.push(f);}
  return{...plain,maps:{...a,...b,width:W,height:H,foreground,skin,hair},faces,poses:bright.poses?.length?bright.poses:plain?.poses||[]};
 }
 // In deep shadow the skin map has holes: half a cheek, the back of a hand. Skin is one even tone, so it is completed from
 // what the photo shows (guide, any size): inside a face from the eyes down, and round the hands of the pose starting from
 // the skin already found, everything about as bright as that skin belongs to it. Cloth and hair are far darker or not
 // connected. Returns new maps; the plain maps when there is nothing to go by.
 function flesh(maps,faces,poses,guide){
  const {width:W,height:H}=maps,gw=guide?.width,gh=guide?.height,d=guide?.data,oval=ovals(faces);if(!(gw>1&&gh>1)||!d||!oval.length||maps.skin?.length!==W*H)return maps;
  const n=W*H,Y=new Float32Array(n);let warm=new Float32Array(n),cool=new Float32Array(n);
  for(let y=0;y<H;y++){const y0=Math.min(gh-1,Math.floor(y*gh/H)),y1=Math.max(y0+1,Math.min(gh,Math.floor((y+1)*gh/H)));for(let x=0;x<W;x++){const x0=Math.min(gw-1,Math.floor(x*gw/W)),x1=Math.max(x0+1,Math.min(gw,Math.floor((x+1)*gw/W)));let r=0,g=0,b=0,c=0;for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){const i=(yy*gw+xx)*4;r+=LIN[d[i]];g+=LIN[d[i+1]];b+=LIN[d[i+2]];c++;}const j=y*W+x;Y[j]=(.2126*r+.7152*g+.0722*b)/c;warm[j]=r/c;cool[j]=b/c;}}
  // Red against blue, averaged over a few pixels: a sleeve of the same brightness is hardly ever as warm as the hand.
  warm=blur(warm,W,H,2);cool=blur(cool,W,H,2);for(let i=0;i<n;i++)warm[i]=(warm[i]+2e-4)/(cool[i]+2e-4);
  const skin=Uint8Array.from(maps.skin),hair=maps.hair?.length===n?Uint8Array.from(maps.hair):null,fg=maps.foreground,like=(v,l)=>smooth(.3,.55,v/l)*(1-smooth(2.2,3.6,v/l)),set=(i,v)=>{const q=Math.round(255*v*smooth(.25,.6,fg[i]/255));if(q>skin[i]){skin[i]=q;if(hair)hair[i]=Math.min(hair[i],255-q);}};
  for(const f of oval){
   const v=[],all=(run)=>{for(let y=Math.max(0,Math.floor((f.cy-f.ry)*H));y<Math.min(H,Math.ceil((f.cy+f.ry)*H));y++)for(let x=Math.max(0,Math.floor((f.cx-f.rx)*W));x<Math.min(W,Math.ceil((f.cx+f.rx)*W));x++){const u=((x+.5)/W-f.cx)/f.rx,t=((y+.5)/H-f.cy)/f.ry,q=Math.hypot(u,t);if(q<1)run(y*W+x,q,t);}};
   all((i,q,t)=>{if(q<.8&&t>-.1&&skin[i]>128)v.push(Y[i]);});if(v.length<6)continue;const l=Math.max(.0004,quantile(v,.5));
   all((i,q,t)=>set(i,like(Y[i],l)*(1-smooth(.82,1,q))*smooth(-.3,-.05,t)));
  }
  const head=Math.max(...oval.map(f=>Math.max(f.rx*W,f.ry*H))),R=1.7*head,stack=new Int32Array(n);
  for(const p of Array.isArray(poses)?poses:[])for(const hand of [[15,17,19,21],[16,18,20,22]]){
   const pts=hand.map(j=>p?.[j]).filter(q=>q&&(Number(q.visibility)||0)>=.24);if(!pts.length)continue;
   const cx=pts.reduce((v,q)=>v+q.x*W,0)/pts.length,cy=pts.reduce((v,q)=>v+q.y*H,0)/pts.length,x0=Math.max(0,Math.floor(cx-R)),x1=Math.min(W,Math.ceil(cx+R)),y0=Math.max(0,Math.floor(cy-R)),y1=Math.min(H,Math.ceil(cy+R)),v=[],seen=new Uint8Array(n);let sp=0;
   const far=i=>{const x=i%W;return Math.hypot(x+.5-cx,(i-x)/W+.5-cy)/R;},seed=i=>maps.skin[i]>90&&(!hair||hair[i]<110)&&far(i)<1;
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(seed(y*W+x))v.push(Y[y*W+x]);if(v.length<4)continue;const l=Math.max(.0004,quantile(v,.6)),hue=[];for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(seed(y*W+x))hue.push(warm[y*W+x]);const tone=quantile(hue,.5),near=i=>like(Y[i],l)*smooth(.5,.72,warm[i]/tone);
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=y*W+x;if(seed(i)&&near(i)>.3){seen[i]=1;stack[sp++]=i;}}
   while(sp){const i=stack[--sp],x=i%W,y=(i-x)/W;set(i,near(i)*(1-smooth(.75,1,far(i))));for(const m of [x>0?i-1:-1,x<W-1?i+1:-1,y>0?i-W:-1,y<H-1?i+W:-1])if(m>=0&&!seen[m]&&far(m)<1&&fg[m]>64&&(!hair||hair[m]<110)&&near(m)>.3){seen[m]=1;stack[sp++]=m;}}
  }
  return{...maps,skin,...(hair?{hair}:{})};
 }
 // Darkest value within r (separable, van Herk is not needed at this grid size).
 function lowest(p,w,h,r){
  const a=new Float32Array(p.length),b=new Float32Array(p.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=9;for(let k=Math.max(0,x-r);k<=Math.min(w-1,x+r);k++){const v=p[y*w+k];if(v<m)m=v;}a[y*w+x]=m;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=9;for(let k=Math.max(0,y-r);k<=Math.min(h-1,y+r);k++){const v=a[k*w+x];if(v<m)m=v;}b[y*w+x]=m;}
  return b;
 }
 // Arm bones in grid units [ax, ay, bx, by, reach]: upper arm, forearm, hand.
 function armsOf(faces,poses,w,h){
  const head=Math.max(...faces.map(f=>Math.max(f.rx*w,f.ry*h))),out=[];
  for(const p of Array.isArray(poses)?poses:[])for(const [a,b,k]of [[11,13,.55],[13,15,.55],[15,19,1.15],[12,14,.55],[14,16,.55],[16,20,1.15]]){const A=p?.[a],B=p?.[b];if(!A||!B||Math.min(Number(A.visibility)||0,Number(B.visibility)||0)<.24)continue;out.push([A.x*w,A.y*h,B.x*w,B.y*h,Math.max(3,k*head)]);}
  return out;
 }
 // The recognition is unsure in near-black areas and leaks onto dark hills and railings: keep the bodies that carry a face,
 // the biggest body and those of comparable size; drop loose patches.
 function people0(mask,w,h,faces,poses,raw=null){
  const n=w*h,label=new Int32Array(n).fill(-1),parts=[],stack=new Int32Array(n),arms=raw&&faces.length?armsOf(faces,poses,w,h):[];
  // An arm held away from the body is where the recognition is least sure in the dark: along the bones the pose model sees,
  // a weaker sign of a person is enough, and a hand whose forearm is lost in the dark still counts.
  const armed=arms.length?new Uint8Array(n):null;
  for(const [ax,ay,bx,by,reach]of arms){const vx=bx-ax,vy=by-ay,len=Math.max(1e-6,vx*vx+vy*vy);
   for(let y=Math.max(0,Math.floor(Math.min(ay,by)-reach));y<Math.min(h,Math.ceil(Math.max(ay,by)+reach));y++)for(let x=Math.max(0,Math.floor(Math.min(ax,bx)-reach));x<Math.min(w,Math.ceil(Math.max(ax,bx)+reach));x++){
    const t=clamp(((x-ax)*vx+(y-ay)*vy)/len),q=Math.hypot(x-ax-t*vx,y-ay-t*vy)/reach;if(q>=1)continue;const i=y*w+x,v=smooth(.22,.58,raw[i])*(1-smooth(.7,1,q));if(v>mask[i])mask[i]=v;if(q<.7)armed[i]=1;}}
  for(let i=0;i<n;i++){if(mask[i]<=.5||label[i]>=0)continue;const id=parts.length;let sp=0,area=0,limb=0;stack[sp++]=i;label[i]=id;
   while(sp){const j=stack[--sp],x=j%w,y=(j-x)/w;area++;if(armed&&armed[j])limb++;for(const m of [x>0?j-1:-1,x<w-1?j+1:-1,y>0?j-w:-1,y<h-1?j+w:-1])if(m>=0&&label[m]<0&&mask[m]>.5){label[m]=id;stack[sp++]=m;}}
   parts.push({area,face:false,limb:limb>Math.max(3,area*.3)});}
  if(!parts.length){mask.fill(0);return;}
  for(const f of faces){const x=clamp(Math.floor(f.cx*w),0,w-1),y=clamp(Math.floor(f.cy*h),0,h-1),id=label[y*w+x];if(id>=0)parts[id].face=true;}
  const top=Math.max(...parts.map(p=>p.area)),any=parts.some(p=>p.face),hard=new Float32Array(n);
  for(let i=0;i<n;i++){const p=label[i]>=0?parts[label[i]]:null;hard[i]=p&&(p.face||p.limb||p.area>=(any?.35:.6)*top)?1:0;}
  const near=blur(hard,w,h,1.5);for(let i=0;i<n;i++)mask[i]*=hard[i]?1:clamp(near[i]*3);
  // A body does not reach sideways beyond a few heads: what sticks to it further out (a ridge, a railing) fades away.
  // Limbs seen by the pose model extend the reach.
  if(faces.length){
   const bones=[[11,13],[13,15],[12,14],[14,16],[11,12],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[15,19],[16,20],[27,31],[28,32]],seg=arms.map(a=>[a[0],a[1],a[2],a[3],.62]);let head=0;
   for(const f of faces){const r=Math.max(f.rx*w,f.ry*h);head=Math.max(head,r);seg.push([f.cx*w,(f.cy-.4*f.ry)*h,f.cx*w,f.cy*h+9*r,1]);}
   for(const p of Array.isArray(poses)?poses:[])for(const [a,b]of bones){const A=p?.[a],B=p?.[b];if(!A||!B||Math.min(Number(A.visibility)||0,Number(B.visibility)||0)<.35)continue;seg.push([A.x*w,A.y*h,B.x*w,B.y*h,.62]);}
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!(mask[i]>0))continue;let best=9;for(const [ax,ay,bx,by,wd]of seg){const vx=bx-ax,vy=by-ay,t=clamp(((x-ax)*vx+(y-ay)*vy)/Math.max(1e-6,vx*vx+vy*vy)),reach=head*(wd===1?1.35+3.6*t:.85),q=Math.hypot(x-ax-t*vx,y-ay-t*vy)/reach;if(q<best)best=q;}mask[i]*=1-smooth(.8,1.5,best);}
  }
 }
 // The recognition maps with the foreground cleaned the same way (for a caller that carries regions on, AI Composer).
 function tidy(maps,faces,poses){
  const {width:W,height:H}=maps,k=Math.min(1,GRID/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),raw=plane(maps.foreground,W,H,w,h),mask=raw.map(v=>smooth(.55,.86,v));people0(mask,w,h,ovals(faces),poses,raw);
  const foreground=new Uint8Array(W*H);for(let y=0;y<H;y++){const v=clamp((y+.5)*h/H-.5,0,h-1.001),b=v|0,f=v-b;for(let x=0;x<W;x++){const u=clamp((x+.5)*w/W-.5,0,w-1.001),a=u|0,g=u-a,j=b*w+a;foreground[y*W+x]=Math.round(255*((mask[j]*(1-g)+mask[j+1]*g)*(1-f)+(mask[j+w]*(1-g)+mask[j+w+1]*g)*f));}}
  return{...maps,foreground};
 }
 // Everything the light needs to know, from a small copy of the photo (guide, any size), the shared recognition maps, the
 // faces and the outline matte (RayRimLightCore.base). null when nobody needs help.
 function measure(guide,maps,faces,matte,opts={}){
  const W=maps?.width,H=maps?.height,gw=guide?.width,gh=guide?.height,d=guide?.data;
  if(!(W>1&&H>1&&gw>1&&gh>1)||maps.foreground?.length!==W*H||!d||d.length<gw*gh*4)return null;
  const k=Math.min(1,GRID/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),n=w*h;
  const raw=plane(maps.foreground,W,H,w,h),hair=maps.hair?.length===W*H?plane(maps.hair,W,H,w,h):null,skin=maps.skin?.length===W*H?plane(maps.skin,W,H,w,h):null,mask=new Float32Array(n);let area=0;
  for(let i=0;i<n;i++)mask[i]=smooth(.55,.86,raw[i]);
  if(!opts.trusted)people0(mask,w,h,ovals(faces),opts.poses,raw);for(let i=0;i<n;i++)area+=mask[i];
  if(area<n*.0015||area>n*.985)return null;
  // Linear colour and luminance on the grid (area average).
  const R=new Float32Array(n),G=new Float32Array(n),B=new Float32Array(n),Y=new Float32Array(n),I=new Float32Array(n);
  for(let y=0;y<h;y++){const y0=Math.min(gh-1,Math.floor(y*gh/h)),y1=Math.max(y0+1,Math.min(gh,Math.floor((y+1)*gh/h)));
   for(let x=0;x<w;x++){const x0=Math.min(gw-1,Math.floor(x*gw/w)),x1=Math.max(x0+1,Math.min(gw,Math.floor((x+1)*gw/w)));let r=0,g=0,b=0,c=0;
    for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){const i=(yy*gw+xx)*4;r+=LIN[d[i]];g+=LIN[d[i+1]];b+=LIN[d[i+2]];c++;}
    const j=y*w+x;R[j]=r/c;G[j]=g/c;B[j]=b/c;Y[j]=.2126*R[j]+.7152*G[j]+.0722*B[j];I[j]=srgb(Y[j]);}}
  // Skin level of each face; without a face, of the visible skin, else of the brighter part of the body.
  const people=[];
  for(const f of ovals(faces)){
   const v=[],c=[0,0,0];let hits=0,all=0;
   for(let y=Math.max(0,Math.floor((f.cy-f.ry)*h));y<Math.min(h,Math.ceil((f.cy+f.ry)*h));y++)for(let x=Math.max(0,Math.floor((f.cx-f.rx)*w));x<Math.min(w,Math.ceil((f.cx+f.rx)*w));x++){
    const u=((x+.5)/w-f.cx)/(f.rx*.82),t=((y+.5)/h-f.cy)/(f.ry*.82);if(u*u+t*t>1)continue;const j=y*w+x;all++;if(mask[j]<.5)continue;hits++;if(skin&&skin[j]<.35)continue;v.push(Y[j]);c[0]+=R[j];c[1]+=G[j];c[2]+=B[j];}
   if(!all||hits<all*.4)continue;if(v.length<4){for(let y=Math.max(0,Math.floor((f.cy-f.ry*.6)*h));y<Math.min(h,Math.ceil((f.cy+f.ry*.6)*h));y++)for(let x=Math.max(0,Math.floor((f.cx-f.rx*.6)*w));x<Math.min(w,Math.ceil((f.cx+f.rx*.6)*w));x++){const j=y*w+x;if(mask[j]>.5){v.push(Y[j]);c[0]+=R[j];c[1]+=G[j];c[2]+=B[j];}}}
   if(!v.length)continue;people.push({cx:f.cx,cy:f.cy,r:Math.max(f.rx*w,f.ry*h),level:quantile(v,.5),high:quantile(v,.9),weight:f.rx*f.ry,color:c,face:true});
  }
  if(!people.length){
   const sk=[],body=[],c=[0,0,0];let sx=0,sy=0,sn=0;
   for(let j=0;j<n;j++){if(mask[j]<.6)continue;body.push(Y[j]);const x=j%w;sx+=x;sy+=(j-x)/w;sn++;if(skin&&skin[j]>.5){sk.push(Y[j]);c[0]+=R[j];c[1]+=G[j];c[2]+=B[j];}}
   if(body.length<12)return null;const some=sk.length>=Math.max(6,body.length*.015);
   people.push({cx:sx/sn/w,cy:sy/sn/h,r:Math.sqrt(sn)/3,level:some?quantile(sk,.55):quantile(body,.75)*1.15,high:some?quantile(sk,.92):quantile(body,.95),weight:1,color:some?c:null,face:false});
  }
  // The photo's own black (lens veil, film scan, crushed shadows): light is added only to what stands above it, so black
  // hair and cloth stay black and flat empty shadow does not turn into a grey sheet.
  // Measured around every point (darkest tone within about a head), because flare raises it most near the sun.
  const D=Math.max(w,h),head=Math.max(...people.map(p=>p.r)),fr=Math.round(clamp(.7*head,.02*D,.1*D)),order=Array.from(Y.keys()).sort((a,b)=>Y[a]-Y[b]).slice(0,Math.max(8,Math.round(n*.02))),veil=[R,G,B].map(v=>{let t=0;for(const j of order)t+=v[j];return t/order.length;}),
   // One hue for all black (the veil is one colour); a black point per channel would tint grey cloth the opposite way.
   vy=Math.max(1e-6,.2126*veil[0]+.7152*veil[1]+.0722*veil[2]),hue=veil.map(v=>clamp(v/vy,.55,1.6)),by=quantile(Array.from(Y),.02),low=blur(lowest(Y,w,h,fr),w,h,fr*.6),floor=hue.map(q=>{const o=new Float32Array(n);for(let j=0;j<n;j++)o[j]=q*Math.max(by,.92*low[j]);return o;});
  // How bright the skin should end up. Under a dim sky the person stays a little below daylight level, so dusk stays dusk.
  const bgv=[];for(let j=0;j<n;j++)if(mask[j]<.05)bgv.push(Y[j]);
  const sky=srgb(quantile(bgv,.8)),mood=smooth(.18,.6,sky),goal=lin((opts.goal||.40)+.07*mood-(people[0].face?0:.05));
  let need=0;
  for(const p of people){
   // Skin that is only a little under the goal is a choice of the photographer, not a lost face.
   const ev=Math.log2(goal/Math.max(.0004,p.level));p.need=ev;
   // Very few grey levels left (all but black): lift less, there is nothing there to show but noise.
   const signal=smooth(.0006,.0035,p.level);
   p.ev=clamp(ev*smooth(.3,.95,ev),0,MAX_EV)*(.55+.45*signal);if(p.high>.75)p.ev*=.4;need=Math.max(need,p.ev);
  }
  if(need<.12)return null;
  // One light for the group: the brightest-lit big faces are not pushed further; a face in deeper shade gets more.
  const field=new Float32Array(n),level=new Float32Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0,e=0,l=0;for(const p of people){const q=Math.hypot(x+.5-p.cx*w,y+.5-p.cy*h)/Math.max(2,p.r),t=1/(1+q*q*q);s+=t;e+=t*p.ev;l+=t*Math.log(Math.max(.0004,p.level));}const j=y*w+x;field[j]=e/s;level[j]=Math.exp(l/s);
   const fy=.2126*floor[0][j]+.7152*floor[1][j]+.0722*floor[2][j],fk=Math.min(1,.6*level[j]/Math.max(1e-6,fy));for(let c=0;c<3;c++)floor[c][j]*=fk;}
  // Edge-aware base of the picture in display brightness: the light follows large shapes, texture rides on top.
  const r=Math.max(2,Math.round(D*.02)),eps=.006,box=a=>{const t=new Float32Array(n);boxPass(a,t,w,h,r,true);boxPass(t,a,w,h,r,false);return a;},II=new Float32Array(n);for(let j=0;j<n;j++)II[j]=I[j]*I[j];
  const mI=box(Float32Array.from(I)),mII=box(II),A=new Float32Array(n),O=new Float32Array(n);for(let j=0;j<n;j++){const v=Math.max(0,mII[j]-mI[j]*mI[j]),a=v/(v+eps);A[j]=a;O[j]=mI[j]*(1-a);}box(A);box(O);
  // Dark on dark (a coat against a black hillside) there is no outline to follow: there the light just falls off softly.
  const sr=Math.max(3,Math.round(.026*D)),soft=((g,p)=>{const box2=a=>{const t=new Float32Array(n);for(let k=0;k<2;k++){boxPass(a,t,w,h,sr,true);boxPass(t,a,w,h,sr,false);}return a;},mg=box2(Float32Array.from(g)),mp=box2(Float32Array.from(p)),gg=new Float32Array(n),gp=new Float32Array(n);for(let j=0;j<n;j++){gg[j]=g[j]*g[j];gp[j]=g[j]*p[j];}box2(gg);box2(gp);
   const a=new Float32Array(n),b=new Float32Array(n);for(let j=0;j<n;j++){const v=Math.max(0,gg[j]-mg[j]*mg[j]);a[j]=(gp[j]-mg[j]*mp[j])/(v+.002);b[j]=mp[j]-a[j]*mg[j];}box2(a);box2(b);const o=new Float32Array(n);for(let j=0;j<n;j++)o[j]=smooth(.18,.78,a[j]*g[j]+b[j]);
   // Face, neck, hands and hair the recognition is sure about are never dimmed by the falloff.
   if(skin||hair){const sure=new Float32Array(n);for(let j=0;j<n;j++)sure[j]=mask[j]*smooth(.45,.8,Math.max(skin?skin[j]:0,hair?hair[j]:0));const e=blur(sure,w,h,1);for(let j=0;j<n;j++)if(e[j]>o[j])o[j]=e[j];}
   return o;})(I,mask);
  // Which people the light is for, a little wide (the sharp matte decides), and how far their surroundings join in.
  const wide=blur(mask,w,h,1.6),keep=new Float32Array(n),rim=new Float32Array(n);for(let j=0;j<n;j++){keep[j]=smooth(.08,.3,wide[j]);rim[j]=smooth(.08,.3,wide[j])*(1-smooth(.8,.97,wide[j]));}
  const a1=blur(mask,w,h,.09*D),a2=blur(mask,w,h,.22*D),spill=new Float32Array(n);for(let j=0;j<n;j++)spill[j]=(.16+.34*clamp(.55*smooth(0,.45,a1[j])+.45*smooth(0,.3,a2[j])))*(opts.group?SPREAD:1);// v259: the light of a group reaches the wall and the floor beside it
  // Local luminance of the person's inside and of the backdrop beside every outline point.
  const wf=new Float32Array(n),wb=new Float32Array(n),lf=new Float32Array(n),lb=new Float32Array(n);let sf=0,cf=0,sb=0,cb=0;
  for(let j=0;j<n;j++){wf[j]=smooth(.8,.97,mask[j]);wb[j]=1-smooth(.03,.2,mask[j]);lf[j]=Y[j]*wf[j];lb[j]=Y[j]*wb[j];sf+=lf[j];cf+=wf[j];sb+=lb[j];cb+=wb[j];}
  // Close by first, then further and further out, so far from the outline the value drifts instead of jumping.
  const spread=(l,m,mean)=>{const out=new Float32Array(n).fill(mean);for(const q of [.22*D,.07*D,.018*D]){const a=blur(l,w,h,q),b=blur(m,w,h,q);for(let j=0;j<n;j++){const u=smooth(.002,.12,b[j]);out[j]+=(a[j]/Math.max(1e-5,b[j])-out[j])*u;}}return out;};
  const fg=spread(lf,wf,cf?sf/cf:.02),bg=spread(lb,wb,cb?sb/cb:.2);
  // What the body looks like right beside the outline, as a geometric mean: a lit cheek next to a strip of black hair must
  // not make the strip count as half lit (it came out as a grey band along the outline).
  const lg=new Float32Array(n);let sg=0;for(let j=0;j<n;j++){lg[j]=Math.log(Math.max(1e-4,Y[j]))*wf[j];sg+=lg[j];}const beside=spread(lg,wf,cf?sg/cf:-4).map((v,j)=>Math.min(fg[j],Math.exp(v)));
  // Skin colour: how far the lifted skin is from natural skin (linear R/G and B/G), pulled part of the way.
  const skinSum=[0,0,0];for(const p of people)if(p.color)for(let c=0;c<3;c++)skinSum[c]+=p.color[c]*p.weight/Math.max(1e-6,p.color[1]);
  let tint=[1,1,1];
  if(skinSum[1]>0){const rg=skinSum[0]/skinSum[1],bgr=skinSum[2]/skinSum[1],pull=.6*smooth(.4,2,need),fr=clamp((1.72/rg)**pull,.72,1.35),fb=clamp((.62/bgr)**pull,.72,1.5),yy=.2126*rg+.7152+.0722*bgr,ny=.2126*rg*fr+.7152+.0722*bgr*fb,s=yy/ny;tint=[fr*s,s,fb*s];}
  const m=matte?.coef&&matte.width>1?{width:matte.width,height:matte.height,coef:matte.coef}:null;
  return{version:VERSION,...(opts.group?{group:1,black:by}:{}),width:w,height:h,mask,keep,rim,spill,field,level,A,O,fg,bg,beside,fr:floor[0],fg0:floor[1],fb:floor[2],soft,hair:hair?blur(hair,w,h,.016*D):new Float32Array(n),skin:skin||new Float32Array(n),near:skin?blur(skin,w,h,.012*D).map(v=>smooth(.05,.6,v)):new Float32Array(n).fill(1),tint,matte:m,need:+need.toFixed(3),goal,people:people.map(p=>({face:p.face,cx:+p.cx.toFixed(4),cy:+p.cy.toFixed(4),r:+(p.r/D).toFixed(4),level:+p.level.toFixed(5),ev:+p.ev.toFixed(3)}))};
 }
 function rowSampler(p,w,h,W,H){ // bilinear, one output row at a time
  const row=new Float32Array(w),X=new Int32Array(W),F=new Float32Array(W);for(let x=0;x<W;x++){const u=clamp((x+.5)*w/W-.5,0,w-1.001),a=u|0;X[x]=a;F[x]=u-a;}
  return(y,out)=>{const v=clamp((y+.5)*h/H-.5,0,h-1.001),a=v|0,f=v-a,o=a*w;for(let x=0;x<w;x++)row[x]=p[o+x]+(p[o+w+x]-p[o+x])*f;for(let x=0;x<W;x++){const i=X[x];out[x]=row[i]+(row[i+1]-row[i])*F[x];}};
 }
 // Self-guided smoothing of the dark signal (display units 0–1): flattens steps of about two grey levels and JPEG blocks,
 // keeps real edges. guide = the plane itself (luma) or luma for the colour planes.
 function calm(p,guide,w,h,r,eps){
  const n=w*h,t=new Float32Array(n),box=a=>{boxPass(a,t,w,h,r,true);boxPass(t,a,w,h,r,false);return a;},same=p===guide;
  const mg=box(Float32Array.from(guide)),mp=same?mg:box(Float32Array.from(p)),gg=new Float32Array(n),gp=same?gg:new Float32Array(n);for(let i=0;i<n;i++){gg[i]=guide[i]*guide[i];if(!same)gp[i]=guide[i]*p[i];}
  box(gg);if(!same)box(gp);const a=new Float32Array(n),b=new Float32Array(n);for(let i=0;i<n;i++){const v=Math.max(0,gg[i]-mg[i]*mg[i]),c=same?v:gp[i]-mg[i]*mp[i];a[i]=c/(v+eps);b[i]=mp[i]-a[i]*mg[i];}
  box(a);box(b);for(let i=0;i<n;i++)a[i]=a[i]*guide[i]+b[i];return a;
 }
 // The same, fitted on the dark pixels only (weight). Next to a red or blue backdrop a plain fit carries the backdrop's
 // colour past zero and draws a band of the opposite hue inside the outline of dark hair; next to a bright sky it lets
 // the JPEG ringing through, which the lamp turns into light specks along the hair.
 function calmColour(p,guide,weight,w,h,r,eps){
  const n=w*h,t=new Float32Array(n),box=a=>{boxPass(a,t,w,h,r,true);boxPass(t,a,w,h,r,false);return a;},mw=box(Float32Array.from(weight)),mg=new Float32Array(n),mp=new Float32Array(n),gg=new Float32Array(n),gp=new Float32Array(n);
  for(let i=0;i<n;i++){const v=weight[i],g=guide[i],q=p[i];mg[i]=v*g;mp[i]=v*q;gg[i]=v*g*g;gp[i]=v*g*q;}box(mg);box(mp);box(gg);box(gp);const a=mg,b=mp,ww=Float32Array.from(mw);
  for(let i=0;i<n;i++){const k=1/mw[i],g=mg[i]*k,q=mp[i]*k,s=(gp[i]*k-g*q)/(Math.max(0,gg[i]*k-g*g)+eps);a[i]=s*mw[i];b[i]=(q-s*g)*mw[i];}
  box(a);box(b);box(ww);for(let i=0;i<n;i++)a[i]=(a[i]*guide[i]+b[i])/ww[i];return a;
 }
 // The planes the lamp reads beside the photo itself: luma and colour differences, their smoothed copies, and "ring".
 function planes(d,W,H,{top,r1,r2,r3,re,e1,e2,e3,ee}){
  const n=W*H,I=new Float32Array(n),cr=new Float32Array(n),cb=new Float32Array(n);
  for(let j=0,i=0;j<n;j++,i+=4){const y=(.299*d[i]+.587*d[i+1]+.114*d[i+2])/255;I[j]=y;cr[j]=d[i]/255-y;cb[j]=d[i+2]/255-y;}
  const cW=I.map(v=>1-.998*smooth(top,2*top,v)),cI=calmColour(I,I,cW,W,H,r1,e1),cR=calmColour(cr,I,cW,W,H,r2,e2),cB=calmColour(cb,I,cW,W,H,r2,e2),cD=calm(cI,cI,W,H,r3,e3);
  // JPEG ringing: within about a block of a bright edge the dark side carries grains ten levels up and down, which the lamp
  // would blow up into specks. There (share of bright pixels round about, dark pixels only) the luma is evened out more.
  const ring=new Float32Array(n);{const t=new Float32Array(n);for(let j=0;j<n;j++)ring[j]=1-cW[j];boxPass(ring,t,W,H,re,true);boxPass(t,ring,W,H,re,false);for(let j=0;j<n;j++)ring[j]=smooth(.004,.05,ring[j])*smooth(.5,.95,cW[j]);}
  const all={I,cr,cb,cI,cR,cB,cD,cE:calmColour(I,I,cW,W,H,re,ee),ring},out={};
  return{row(y){for(const k in all)out[k]=all[k].subarray(y*W,(y+1)*W);return out;}};
 }
 // v236 "Sáng mặt & người" pulled up by hand: a plain exposure of the people, not the fill lamp above. Every tone of the face
 // is multiplied by the same number and only rolls off near white, so eyes, brows, lips and the shape of the face keep
 // their strength (the fill lamp opens the dark tones more and would flatten a face that is already lit).
 const FLASH_EV=1.25;
 // guide: small copy of the picture as it is now; maps, faces, poses: the shared recognition; matte: RayRimLightCore.base.
 function flashPlan(guide,maps,faces,matte,poses){
  const W=maps?.width,H=maps?.height,gw=guide?.width,gh=guide?.height,d=guide?.data;if(!(W>1&&H>1&&gw>1&&gh>1)||maps.foreground?.length!==W*H||!d)return null;
  const k=Math.min(1,GRID/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),n=w*h,D=Math.max(w,h),raw=plane(maps.foreground,W,H,w,h),mask=raw.map(v=>smooth(.55,.86,v)),oval=ovals(faces);people0(mask,w,h,oval,poses,raw);
  let area=0;for(let i=0;i<n;i++)area+=mask[i];if(area<n*.0015)return null;
  const skin=maps.skin?.length===W*H?plane(maps.skin,W,H,w,h):new Float32Array(n),hair=maps.hair?.length===W*H?plane(maps.hair,W,H,w,h):new Float32Array(n),v=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=y*w+x;if(mask[j]<.6||skin[j]<.5)continue;const i=(Math.min(gh-1,Math.floor((y+.5)*gh/h))*gw+Math.min(gw-1,Math.floor((x+.5)*gw/w)))*4;v.push(.2126*LIN[d[i]]+.7152*LIN[d[i+1]]+.0722*LIN[d[i+2]]);}
  const level=v.length>5?quantile(v,.6):.2,keep=blur(mask,w,h,1.6).map(q=>smooth(.08,.3,q)),near=blur(skin,w,h,.012*D).map(q=>smooth(.05,.6,q)),dark=blur(hair,w,h,.01*D);
  // How much of the light each part takes: skin all of it, clothes less, hair least (it stays black and keeps its shine).
  const take=new Float32Array(n);for(let j=0;j<n;j++)take[j]=near[j]+(1-near[j])*(.55-.3*smooth(.3,.8,dark[j]));
  return{version:VERSION,width:w,height:h,mask,keep,take:blur(take,w,h,1.2),level:+level.toFixed(5),matte:matte?.coef&&matte.width>1?{width:matte.width,height:matte.height,coef:matte.coef}:null};
 }
 function flash(image,f,{amount=1}={}){
  amount=clamp(Number(amount)||0);const W=image?.width,H=image?.height,d=image?.data;if(!f||!(amount>.001)||!(W>1&&H>1)||!d)return 0;
  // A face that is bright already takes less, so skin never burns out.
  const ev=FLASH_EV*amount*(1-.6*smooth(.4,.8,f.level)),m=f.matte,q={},reads=[];let changed=0;
  for(const [key,p]of [['mask',f.mask],['keep',f.keep],['take',f.take]]){q[key]=new Float32Array(W);reads.push([q[key],rowSampler(p,f.width,f.height,W,H)]);}
  if(m)for(let c=0;c<4;c++){q['m'+c]=new Float32Array(W);reads.push([q['m'+c],rowSampler(m.coef[c],m.width,m.height,W,H)]);}
  for(let y=0;y<H;y++){
   for(const [out,read]of reads)read(y,out);
   for(let x=0;x<W;x++){
    const i=(y*W+x)*4;if(q.keep[x]<.01||!d[i+3])continue;let a=q.mask[x];if(m)a=smooth(.08,.92,(q.m0[x]*d[i]+q.m1[x]*d[i+1]+q.m2[x]*d[i+2])/255+q.m3[x])*q.keep[x];
    const g=2**(ev*a*q.take[x]);if(g<1.004)continue;let R=LIN[d[i]],G=LIN[d[i+1]],B=LIN[d[i+2]];const y0=.2126*R+.7152*G+.0722*B,z=g/(1+(g-1)*y0);R*=z;G*=z;B*=z;
    const top=Math.max(R,G,B);if(top>1){const y1=y0*z,t=(1-y1)/(top-y1);R=y1+(R-y1)*t;G=y1+(G-y1)*t;B=y1+(B-y1)*t;}
    const dn=((52.9829189*((.06711056*x+.00583715*y)%1))%1);d[i]=encode(R)+dn|0;d[i+1]=encode(G)+dn|0;d[i+2]=encode(B)+dn|0;changed++;
   }
  }
  return changed;
 }
 // image: whole frame {data,width,height}; changes in place. amount 0–1.
 function render(image,f,{amount=1,cloth=1,even=f?.even||0,warm=f?.warm||0}={}){
  amount=clamp(Number(amount)||0);const W=image?.width,H=image?.height,d=image?.data;if(!f||!(amount>.001)||!(W>1&&H>1)||!d)return 0;
  const w=f.width,h=f.height,unit=Math.max(W,H)/1200,top=1.5*srgb(Math.min(.2,Math.max(...f.people.map(p=>p.level))))+.05,o={top,r1:Math.max(2,Math.round(2*unit)),r2:Math.max(6,Math.round(9*unit)),r3:Math.max(4,Math.round(7*unit)),re:Math.max(8,Math.round(5*unit)),e1:(1.8/255)**2,e2:(4/255)**2,e3:(2.4/255)**2,ee:(13/255)**2};
  const m=f.matte,grids={A:f.A,O:f.O,keep:f.keep,rim:f.rim,mask:f.mask,spill:f.spill,field:f.field,level:f.level,fg:f.fg,bg:f.bg,beside:f.beside||f.fg,skin:f.skin,soft:f.soft,hair:f.hair,near:f.near||f.skin,fr:f.fr,fg0:f.fg0,fb:f.fb};
  let y=0,changed=0;
  // One pixel of row y: s = the smoothed rows, q = the plan's grids read at every column (m0–m3: the matte). Returns 1 when changed.
  function light(x,{I,cr,cb,cI,cR,cB,cD,cE,ring},q){
    const i=(y*W+x)*4,ev=q.field[x]*amount;if(ev<.02||!d[i+3])return 0;
    const even=(cE[x]-I[x])*ring[x],s0=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255+even,shown=clamp(q.A[x]*s0+q.O[x],.002,1);
    // Sharp outline from the photo's own colours, only where the recognition says a person is near.
    let a=q.mask[x];if(m){const t=(q.m0[x]*d[i]+q.m1[x]*d[i+1]+q.m2[x]*d[i+2])/255+q.m3[x];a=smooth(.08,.92,t)*q.keep[x];}
    const yl=ring[x]>.02?lin(clamp(s0)):.2126*LIN[d[i]]+.7152*LIN[d[i+1]]+.0722*LIN[d[i+2]],F=q.fg[x],Bk=q.bg[x],ratio=Bk/Math.max(1e-5,F);
    // Against a bright backdrop the pixel's own darkness says how much of it is the person: no dark rim is left behind.
    if(q.keep[x]>.02&&ratio>2){const u=clamp((Bk-yl)/(Bk-F))*smooth(2,5,ratio)*q.keep[x]*smooth(.04,.35,q.mask[x]);if(u>a)a=u;}
    {const dd=(1-smooth(.006,.02,F))*(1-smooth(2,5,yl/Math.max(1e-5,F)));if(dd>0)a+=(q.soft[x]-a)*dd;}
    // Bright ground nobody stands on gets no light at all (v231: passed over before the costly part; .3815 is above .12 in linear light).
    if(a===0&&shown>.3815)return 0;const base=lin(shown);
    const lv=q.level[x],c=clamp(lv*2.2,.006,.12),fR=q.fr[x],fG=q.fg0[x],fB=q.fb[x],fy=.2126*fR+.7152*fG+.0722*fB;
    // A fill lamp adds light in proportion to the material: k times (y − black) while dark, levelling off at k·c on what is
    // already bright; k is solved so that skin of level lv gains exactly ev stops.
    let fgY=a>.97?base:base*a+F*(1-a);if(ratio>3&&a>.02)fgY=Math.min(fgY,1.6*Math.max(yl,F));const bgY=a<.03?base:base*(1-a)+Bk*a;
    const k0=a===0?0:(2**ev-1)*lv/Math.max(lv*.35,lv-fy)*(c+lv),k1=bgY>=.12?0:(2**(ev*q.spill[x])-1)*lv/Math.max(lv*.35,lv-fy)*(c+lv);
    const hr=smooth(.25,.8,q.hair[x])*(1-smooth(.9,2,yl/lv));// dark hair drinks light: it opens less than skin and stays black
    // Cloth that sits on the photo's own black carries no detail any more: it sinks into the dark instead of turning to grey mist.
    const steady=ratio>3?q.rim[x]:0,seen=fgY+(Math.min(q.beside[x],lv)-fgY)*steady;// along a bright outline single pixels jump: judge by the body beside them
    const body=Math.max(q.near[x],q.hair[x]),known=Math.max(smooth(.1,1.1,(seen-fy)/Math.max(1e-5,fy)),smooth(.3,.7,q.skin[x])),kf=k0/(c+fgY)*(1-(.5+.3*(1-cloth))*hr)*(.12+.88*known)*(cloth<1?cloth+(1-cloth)*body:1),kb=k1/(c+bgY)*(1-smooth(.02,.12,bgY));
    const lf=a*fgY,lb=(1-a)*bgY,sum=lf+lb+1e-6,more=(lf*kf+lb*kb)/sum,gain=1+more;if(gain<1.004)return 0;
    // How much of the pixel's light was lifted: denoise and colour care follow it.
    const t=smooth(1.15,3.2,gain),own=lf/sum;
    const low=t*(1-smooth(.05,.13,cI[x])),yn=cI[x]+(cE[x]-cI[x])*ring[x],yc=yn+(cD[x]-yn)*low*(1-ring[x]),yy=I[x]+(yc-I[x])*t,rr=cr[x]+(cR[x]-cr[x])*t,bbx=cb[x]+(cB[x]-cb[x])*t;
    const r0=clamp(yy+rr),b0=clamp(yy+bbx),g0=clamp(yy-(.299*rr+.114*bbx)/.587);
    let R=lin(r0),G=lin(g0),Bl=lin(b0);
    // Sharpening and JPEG leave a black line along a figure against the sky; it takes the light of the body beside it.
    const mx0=Math.max(R,G,Bl),sat0=mx0>0?(mx0-Math.min(R,G,Bl))/mx0:0;
    const under=ratio>4&&q.rim[x]>.01?q.rim[x]*smooth(4,12,ratio)*smooth(.6,.98,a)*.7*Math.max(0,Math.min(q.beside[x],lv*.4)-fy)*(1-.5*hr):0;{const e=.35*fy+1e-5,up=(v,k)=>{const u=v-k,l=u>e?u:u<-e?0:(u+e)*(u+e)/(4*e);return v+more*(l>under?l:under);};R=up(R,fR);G=up(G,fG);Bl=up(Bl,fB);}
    // Taking the black away must not invent colour: near-black cloth keeps about the saturation it had.
    {const mx=Math.max(R,G,Bl),mn=Math.min(R,G,Bl),sat=mx>0?(mx-mn)/mx:0,cap=1.08*sat0+.03;if(sat>cap){const y1=.2126*R+.7152*G+.0722*Bl,q1=(mx*(1-cap)-mn)/Math.max(1e-6,y1-mn+(1-cap)*(mx-y1)),z=clamp(q1);R+=(y1-R)*z;G+=(y1-G)*z;Bl+=(y1-Bl)*z;}}
    const L=.2126*R+.7152*G+.0722*Bl,ds=t*Math.max(.2+.42*(1-smooth(.1,.5,(yl-fy)/Math.max(1e-5,lv-fy))),.88*hr,.85*steady*(1-smooth(.5,1.2,yl/lv)),cloth<1?.75*(1-body)*(1-smooth(.25,.9,(yl-fy)/Math.max(1e-5,lv-fy))):0);R+=(L-R)*ds;G+=(L-G)*ds;Bl+=(L-Bl)*ds;
    const tw=t*own*(.12+.88*smooth(.1,.5,q.skin[x]));R*=1+(f.tint[0]-1)*tw;G*=1+(f.tint[1]-1)*tw;Bl*=1+(f.tint[2]-1)*tw;
    // Deep in the dark the colour of skin is mostly noise (green eyelids, orange cheeks): lean it halfway onto one natural skin hue.
    {const sw=.55*smooth(1.6,3.4,ev)*tw*smooth(.35,.75,q.skin[x])*(1-smooth(1.6,3,yl/lv));if(sw>.01){const y1=.2126*R+.7152*G+.0722*Bl;R+=(1.5*y1-R)*sw;G+=(.893*y1-G)*sw;Bl+=(.587*y1-Bl)*sw;}}
    const pk=Math.max(R,G,Bl),was=Math.max(LIN[d[i]],LIN[d[i+1]],LIN[d[i+2]]);if(pk>.6&&pk>was){const kn=Math.max(.6,was*.98),room=Math.max(.02,.97-kn),o=pk-kn;if(o>0){const v=(kn+room*o/(room+o))/pk;R*=v;G*=v;Bl*=v;}}
    // Ordered dither (interleaved gradient noise), half a grey level: no banding in smooth lifted shadows.
    const dn=((52.9829189*((.06711056*x+.00583715*y)%1))%1)-.5;
    d[i]=encode(R)+dn+.5|0;d[i+1]=encode(G)+dn+.5|0;d[i+2]=encode(Bl)+dn+.5|0;return 1;
  }
  // v234 even light, for a person who is partly lit (a stage or street lamp grazes the forehead, shoulder and arm, the rest is
  // in the dark). The lamp above multiplies all of it by the same number: the lit parts burnt out into orange patches and the
  // capped saturation left the rest grey. Here every tone above the photo's black goes through ONE smooth curve, as when the
  // shadows are opened in the darkroom: the darker, the more it opens (exponent CURVE), lit skin only a little. The features,
  // the shape of the face and its falloff into the hair stay those of the photo: no outline from the recognition, no
  // painted-on skin.
  const above=(v,e)=>v>e?v:v<-e?0:(v+e)*(v+e)/(4*e);
  function open(x,{I,cr,cb,cI,cR,cB,cD,cE,ring},q){
   const i=(y*W+x)*4,ev=q.field[x]*amount;if(ev<.02||!d[i+3])return 0;
   // v259: a light wall right behind a group takes the lamp with them; left out, it glows only in a thin line along each cheek.
   const wall=f.group?.32:.12;
   const s0=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255+(cE[x]-I[x])*ring[x],shown=clamp(q.A[x]*s0+q.O[x],.002,1);
   let a=q.mask[x];if(m){const t=(q.m0[x]*d[i]+q.m1[x]*d[i+1]+q.m2[x]*d[i+2])/255+q.m3[x];a=smooth(.08,.92,t)*q.keep[x];}
   const yl=ring[x]>.02?fast(clamp(s0)):.2126*LIN[d[i]]+.7152*LIN[d[i+1]]+.0722*LIN[d[i+2]],F=q.fg[x],Bk=q.bg[x],ratio=Bk/Math.max(1e-5,F);
   if(q.keep[x]>.02&&ratio>2){const u=clamp((Bk-yl)/(Bk-F))*smooth(2,5,ratio)*q.keep[x]*smooth(.04,.35,q.mask[x]);if(u>a)a=u;}
   {const dd=(1-smooth(.006,.02,F))*(1-smooth(2,5,yl/Math.max(1e-5,F)));if(dd>0)a+=(q.soft[x]-a)*dd;}
   if(a===0&&shown>(f.group?.602:.3815))return 0;const base=fast(shown),lv=q.level[x],near=q.near[x],body=Math.max(near,q.hair[x]),z=1-near*(.1+.28*smooth(.3,.9,q.skin[x])),fR=q.fr[x]*z,fG=q.fg0[x]*z,fB=q.fb[x]*z,fy=.2126*fR+.7152*fG+.0722*fB,e=.1*fy+1e-5,gap=Math.max(lv*.35,lv-fy);
   let fgY=a>.97?base:base*a+F*(1-a);if(ratio>3&&a>.02)fgY=Math.min(fgY,1.6*Math.max(yl,F));const bgY=a<.03?base:base*(1-a)+Bk*a,sf=above(fgY-fy,e),sb=above(bgY-fy,e);
   // On skin the black point sits lower (z): eyes, brows and lips are close to it and must not drown.
   // Cloth on the photo's own black holds nothing to show: it stays black. Skin and hair follow the curve; black hair opens half as far.
   const known=body+(1-body)*(.12+.88*smooth(.1,1.1,(fgY-fy)/Math.max(1e-5,fy))),hr=smooth(.25,.8,q.hair[x])*(1-smooth(.9,2,yl/lv)),kf=gain(sf,ev,gap)*(1-.5*hr)*(cloth<1?cloth+(1-cloth)*body:1)*known,kb=bgY<wall?gain(sb,ev*q.spill[x],gap)*(1-smooth(f.group?.05:.02,wall,bgY))*(f.group?.08+.92*smooth(.2,1.5,bgY/Math.max(.0008,f.black)-1):1):0;// v259: empty black behind a group stays black
   const lf=a*sf,lb=(1-a)*sb,k=(lf*kf+lb*kb)/(lf+lb+1e-6)*(f.group?smooth(.02,.4,ev):1);if(k<.004)return 0;// v259: no visible edge where the lamp of a group ends in the night
   const t=smooth(.15,2.2,k),own=lf/(lf+lb+1e-6),low=.3*t*(1-smooth(.05,.13,cI[x]))-CRISP*near*t,yn=cI[x]+(cE[x]-cI[x])*ring[x],yc=yn+(cD[x]-yn)*low*(1-ring[x]),yy=I[x]+(yc-I[x])*t*Math.max(.7,ring[x]),rr=cr[x]+(cR[x]-cr[x])*t,bb=cb[x]+(cB[x]-cb[x])*t;
   let r=fast(clamp(yy+rr)),b=fast(clamp(yy+bb)),g=fast(clamp(yy-(.299*rr+.114*bb)/.587));const r1=above(r-fR,e),g1=above(g-fG,e),b1=above(b-fB,e),y1=.2126*r1+.7152*g1+.0722*b1;
   // The light that comes back has the surface's own colour, less of it where hardly any is left. Skin in the dark holds
   // the colour of the seats and lamps around it, or none: it leans well towards skin, fuller in its darker parts.
   // Only the colour leans; light and dark stay the photo's, so no outline of the recognition shows.
   const hue=v=>clamp(v/Math.max(1e-6,y1),.1,3)-1,base1=.35+.65*smooth(.1,.7,y1/gap),sat=f.group?CHROMA*base1*own+(1-own)*smooth(.04,.4,y1/gap):CHROMA*base1,lean=LEAN*clamp(1.8*near)*own,full=1+.28*(1-smooth(.15,1,y1/gap)),add=k*y1,tone=(v,n)=>{const o=1+hue(v)*sat;return o+(1+(n-1)*full-o)*lean;};
   r+=add*tone(r1,skinHue[0]);g+=add*tone(g1,skinHue[1]);b+=add*tone(b1,skinHue[2]);
   const pk=Math.max(r,g,b),was=Math.max(LIN[d[i]],LIN[d[i+1]],LIN[d[i+2]]);if(pk>.6&&pk>was){const kn=Math.max(.6,was*.98),room=Math.max(.02,.97-kn),o=pk-kn;if(o>0){const v=(kn+room*o/(room+o))/pk;r*=v;g*=v;b*=v;}}
   const dn=((52.9829189*((.06711056*x+.00583715*y)%1))%1)-.5;d[i]=encode(r)+dn+.5|0;d[i+1]=encode(g)+dn+.5|0;d[i+2]=encode(b)+dn+.5|0;return 1;
  }
  // How much light is added to a tone s above black, in multiples of s: 2^ev−1 at the level of the face.
  const gain=(s,ev,gap)=>{const v=2**ev*((s+FOOT*gap)/(gap*(1+FOOT)))**(CURVE-1);return v>1?(v-1)*(1-smooth(.12,.7,s)):0;};
  const paint=even>0?open:light,skinHue=(h=>{const y=.2126*h[0]+.7152*h[1]+.0722*h[2];return h.map(v=>v/y);})([SKIN[0]*(1+.35*warm),SKIN[1],SKIN[2]*(1-.35*warm)]);
  // v231: WebAssembly works row by row and keeps only the rows the filters reach across; without it the planes are made
  // whole (about twenty of them, 48 MB each on a 12 MP photo). The pixels are the same.
  const row=getPixels?.()?.lamp?.(d,W,H,{...o,w,h,grids,matte:m,LIN,SRGB,set:[amount,cloth,...f.tint,0],whole:even>0});
  if(row){for(;y<H;y++)changed+=row(y,paint);return changed;}
  const smoothed=planes(d,W,H,o),taps=Object.entries(grids).map(([k,p])=>[k,rowSampler(p,w,h,W,H)]),q={};if(m)m.coef.forEach((c,k)=>taps.push(['m'+k,rowSampler(c,m.width,m.height,W,H)]));for(const [k]of taps)q[k]=new Float32Array(W);
  for(;y<H;y++){for(const [k,tap]of taps)tap(y,q[k]);const s=smoothed.row(y);for(let x=0;x<W;x++)changed+=paint(x,s,q);}
  return changed;
 }
 return{VERSION,GRID,DEEP,DIM,MAX_EV,faceLevel,lighting,evenly,join,flesh,tidy,measure,render,flashPlan,flash,FLASH_EV,blur};
});
