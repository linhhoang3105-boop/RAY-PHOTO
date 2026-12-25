/* RAY "Cứu nét cả ảnh" (v225): phần tính toán, dùng chung cho trang, worker và test. Không dùng DOM.
   Ảnh mờ cả khung (lệch nét, rung tay) thì tóc, áo, tay, đồ cầm tay cũng phải nét lại, không riêng khuôn mặt.
   - Ảnh được thu nhỏ cho vết mờ còn khoảng 1 điểm ảnh, mô hình Real-ESRGAN nhỏ vẽ lại bản nét gấp 4 (chạy theo ô).
   - Chỉ giữ TỈ LỆ SÁNG giữa bản nét và ảnh gốc (log2): sáng tối chung và màu vẫn của ảnh, hạt phim vẫn còn.
     Tỉ lệ này không được vượt khoảng sáng tối quanh mỗi điểm nên không có quầng sáng ở mép người.
   - Chỗ ảnh gốc đã nét bằng hoặc hơn bản AI thì giữ nguyên ảnh gốc.
   - Người và đồ cầm tay nét trọn, cảnh sau lưng nét một nửa như ống kính thật.
   - v237: chỉ NGƯỜI bị nhòe (cử động lúc chụp đêm) còn cảnh sau lưng nét căng: chỉ cắt vùng có người đưa cho mô hình, và chỉ
     người được làm nét; ngoài viền người bản đồ bằng 0 nên nền giữ nguyên từng điểm ảnh.
   - Lưu bằng khối 8 × 8, mỗi khối đúng số bit nó cần; mảng phẳng (trời, tường) gần như không tốn chỗ. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayFrameAICore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const VERSION=1,MODEL='realesr-general-x4v3-v1',SCALE=4,PROBE=1280,MAP_SIDE=1600,WORK_PIXELS=120000,FIGURE_PIXELS=160000,FIGURE_SOFT=.5,CORE=224,PAD=10,STEP=1/48,LIMIT=2,EPS=1/1024,NEED=.5,SIGMA_MIN=1.3,SHAKE=3.5;
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);},finite=v=>typeof v==='number'&&Number.isFinite(v);
 const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,encode=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
 const TO_LINEAR=new Float32Array(256);for(let i=0;i<256;i++)TO_LINEAR[i]=linear(i/255);
 const STEPS=4096,TO_SRGB=new Uint8ClampedArray(STEPS+1),TO_DISPLAY=new Float32Array(STEPS+1);for(let i=0;i<=STEPS;i++){TO_DISPLAY[i]=encode(i/STEPS);TO_SRGB[i]=Math.round(255*TO_DISPLAY[i]);}
 const defaults={rayFrameAI:null,rayFrameAIAmount:1};

 // Only a frame that is truly out of focus or shaken; mild softness is left to the "Lấy nét" pass.
 function wanted(focus){return !!focus&&focus.scope!=='people'&&(Number(focus.need)||0)*(Number(focus.confidence)||0)>=NEED&&((Number(focus.sigma)||0)>=SIGMA_MIN||(Number(focus.motion)||0)*PROBE>=SHAKE);}
 // v237: the person alone is blurred (RayAILightRecovery.figureFocus) while the frame as a whole reads sharp.
 function figure(focus){const f=focus?.figure;return f&&(Number(f.soft)||0)>=FIGURE_SOFT&&(Number(f.sigma)||0)>0?{scope:'figure',need:1,confidence:1,sigma:Number(f.sigma)}:null;}
 // v245: asked for by hand ("Chữa rung"), so there is always an answer, also for a photo that measures sharp or is too small to
 // measure: scope 'auto' follows the measure, 'scene' takes the whole photo, 'figure' only the people. A trail is undone only when
 // one was measured; the engine itself leaves alone whatever is already as sharp as its own drawing.
 // measured: {frame: the whole photo's focus or null, figure: {soft, sigma} of the people or null}.
 function choose(measured,scope='auto'){
  const person=figure(measured),frame=measured?.frame||null,near=(v,least,most)=>Number(v)>0?clamp(Number(v),least,most):1.8,only=sigma=>({scope:'figure',need:1,confidence:1,sigma});
  if(scope==='figure')return person||only(near(frame?.scope==='people'?frame.subject:frame?.sigma,SIGMA_MIN,2.6));
  if(wanted(frame))return frame;
  if(scope==='auto'&&person)return person;
  if(scope==='auto'&&frame?.scope==='people'&&Number(frame.subject)>=SIGMA_MIN)return only(near(frame.subject,SIGMA_MIN,2.6));
  return{scope:'scene',need:NEED,confidence:1,sigma:near(frame?.sigma,SIGMA_MIN,3)};
 }
 // The matte's box in map pixels, with room for the blur; null when nobody is there.
 function boxOf(matte,mw,mh,room){
  if(!(matte?.width>1&&matte.height>1&&matte.data?.length===matte.width*matte.height))return null;const {width:w,height:h,data}=matte;let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[y*w+x]>40){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  if(x1<0)return null;const a=Math.max(0,Math.floor(x0*mw/w-room)),b=Math.max(0,Math.floor(y0*mh/h-room)),c=Math.min(mw,Math.ceil((x1+1)*mw/w+room)),d=Math.min(mh,Math.ceil((y1+1)*mh/h+room));return c-a>=32&&d-b>=32?{x:a,y:b,width:c-a,height:d-b}:null;
 }
 // Sizes: map = where the ratio is measured and kept (≤ 1600 px); work = what the model sees (blur σ ≈ 1 px, ≤ 0,12 MP).
 function plan(width,height,focus,matte=null){
  const long=Math.max(width,height),k=Math.min(1,MAP_SIDE/long),mw=Math.max(2,Math.round(width*k)),mh=Math.max(2,Math.round(height*k)),sigma=Math.max(.8,Number(focus.sigma)*Math.max(mw,mh)/Math.min(PROBE,long));
  if(focus.scope==='figure'){const box=boxOf(matte,mw,mh,Math.ceil(6*sigma)+8);if(!box)return null;const f=Math.min(1,1/sigma,Math.sqrt(FIGURE_PIXELS/(box.width*box.height)));return{map:{width:mw,height:mh},box,work:{width:Math.max(16,Math.round(box.width*f)),height:Math.max(16,Math.round(box.height*f))},sigma,motion:null};}
  // v237: only the shake's trail is undone, not the defocus beside it: both at once take away more blur than there is and leave
  // a second line along every arm and finger. The model sharpens what is left.
  const f=Math.min(1,1/sigma,Math.sqrt(WORK_PIXELS/(mw*mh))),w=Math.max(16,Math.round(mw*f)),h=Math.max(16,Math.round(mh*f));
  return{map:{width:mw,height:mh},work:{width:w,height:h},sigma,motion:focus.motion>0?{radius:0,motion:focus.motion,angle:Number(focus.angle)||0,confidence:clamp(Number(focus.confidence)||0),need:clamp(Number(focus.need)||0)}:null};
 }
 // Luminance as shown on screen (0..1).
 function luma(rgba,n){const out=new Float32Array(n);for(let i=0,j=0;i<n;i++,j+=4)out[i]=TO_DISPLAY[(STEPS*(.2126*TO_LINEAR[rgba[j]]+.7152*TO_LINEAR[rgba[j+1]]+.0722*TO_LINEAR[rgba[j+2]])+.5)|0];return out;}
 // Area average down, RGBA in → CHW float 0..1 out.
 function shrink(rgba,W,H,w,h){
  const out=new Float32Array(3*w*h),kx=W/w,ky=H/h,n=w*h;
  for(let y=0;y<h;y++){const y0=y*ky,y1=Math.min(H,(y+1)*ky);for(let x=0;x<w;x++){const x0=x*kx,x1=Math.min(W,(x+1)*kx);let r=0,g=0,b=0,s=0;
   for(let v=Math.floor(y0);v<y1;v++){const wy=Math.min(v+1,y1)-Math.max(v,y0);for(let u=Math.floor(x0);u<x1;u++){const q=wy*(Math.min(u+1,x1)-Math.max(u,x0)),i=(v*W+u)*4;r+=q*rgba[i];g+=q*rgba[i+1];b+=q*rgba[i+2];s+=q;}}
   const j=y*w+x;s*=255;out[j]=r/s;out[n+j]=g/s;out[2*n+j]=b/s;}}
  return out;
 }
 // Model tiles: a core of up to 224 px with 10 px around it. Tiles without an edge (sky, wall) are left out: nothing to sharpen.
 function tiles(chw,w,h){
  const n=w*h,Y=new Float32Array(n),out=[];for(let i=0;i<n;i++)Y[i]=.2126*chw[i]+.7152*chw[n+i]+.0722*chw[2*n+i];
  const cols=Math.max(1,Math.ceil(w/CORE)),rows=Math.max(1,Math.ceil(h/CORE));
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   const x0=Math.round(c*w/cols),x1=Math.round((c+1)*w/cols),y0=Math.round(r*h/rows),y1=Math.round((r+1)*h/rows),ax=Math.max(0,x0-PAD),ay=Math.max(0,y0-PAD),bx=Math.min(w,x1+PAD),by=Math.min(h,y1+PAD);let busy=0;
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=y*w+x,gx=Math.abs(Y[y*w+Math.min(w-1,x+1)]-Y[i]),gy=Math.abs(Y[Math.min(h-1,y+1)*w+x]-Y[i]);if(gx+gy>.035)busy++;}
   out.push({x:ax,y:ay,width:bx-ax,height:by-ay,x0,y0,x1,y1,busy:busy>Math.max(6,(x1-x0)*(y1-y0)*.0015)});
  }
  return out;
 }
 function tileInput(chw,w,h,t){const n=w*h,m=t.width*t.height,out=new Float32Array(3*m);for(let c=0;c<3;c++)for(let y=0;y<t.height;y++)out.set(chw.subarray(c*n+(t.y+y)*w+t.x,c*n+(t.y+y)*w+t.x+t.width),c*m+y*t.width);return out;}
 // Sharp luminance at 4 × work size: tiles blend across 6 px (work) seams; skipped tiles are the plain enlargement.
 function canvasFor(chw,w,h){
  const W=w*SCALE,H=h*SCALE,n=w*h,plain=new Float32Array(n);for(let i=0;i<n;i++)plain[i]=TO_DISPLAY[(STEPS*(.2126*linear(clamp(chw[i]))+.7152*linear(clamp(chw[n+i]))+.0722*linear(clamp(chw[2*n+i])))+.5)|0];
  return{w,h,W,H,plain,sum:new Float32Array(W*H),weight:new Float32Array(W*H)};
 }
 function addTile(c,t,out){
  const S=SCALE,tw=t.width*S,th=t.height*S,m=tw*th,ramp=6*S,edge=(p,lo,hi,open0,open1)=>Math.min(open0?1:clamp((p-lo+ramp/2)/ramp),open1?1:clamp((hi-p+ramp/2)/ramp));
  for(let y=0;y<th;y++){const Y=t.y*S+y,wy=edge(Y+.5,t.y0*S,t.y1*S,t.y0===0,t.y1===c.h);if(wy<=0)continue;for(let x=0;x<tw;x++){const X=t.x*S+x,wx=edge(X+.5,t.x0*S,t.x1*S,t.x0===0,t.x1===c.w),q=wx*wy;if(q<=0)continue;
   const j=y*tw+x,v=out?TO_DISPLAY[(STEPS*(.2126*linear(clamp(out[j]))+.7152*linear(clamp(out[m+j]))+.0722*linear(clamp(out[2*m+j])))+.5)|0]:sample(c.plain,c.w,c.h,(X+.5)/S-.5,(Y+.5)/S-.5),i=Y*c.W+X;c.sum[i]+=q*v;c.weight[i]+=q;}}
 }
 function sharpened(c,width,height){
  const n=c.W*c.H,plane=new Float32Array(n);for(let i=0;i<n;i++)plane[i]=c.sum[i]/Math.max(1e-6,c.weight[i]);
  const k=c.W/width,src=k>1.4?blur(plane,c.W,c.H,.42*k):plane;return resize(src,c.W,c.H,width,height);
 }
 function sample(p,w,h,x,y){x=clamp(x,0,w-1);y=clamp(y,0,h-1);const x0=x|0,y0=y|0,x1=x0+1<w?x0+1:x0,y1=y0+1<h?y0+1:y0,fx=x-x0,fy=y-y0,a=p[y0*w+x0],b=p[y0*w+x1],c=p[y1*w+x0],d=p[y1*w+x1];return a+(b-a)*fx+(c-a+(a-b-c+d)*fx)*fy;}
 function resize(p,w,h,W,H){if(w===W&&h===H)return Float32Array.from(p);const out=new Float32Array(W*H),kx=w/W,ky=h/H;for(let y=0;y<H;y++)for(let x=0;x<W;x++)out[y*W+x]=sample(p,w,h,(x+.5)*kx-.5,(y+.5)*ky-.5);return out;}
 // Gaussian: exact kernel for a small σ, three running box means for a large one. Edges repeat.
 function blur(p,w,h,sigma){
  if(!(sigma>.05))return Float32Array.from(p);
  if(sigma>2.2){let out=p;const ideal=Math.sqrt(4*sigma*sigma+1);let lo=Math.floor(ideal);if(lo%2===0)lo--;const m=Math.round((12*sigma*sigma-3*lo*lo-12*lo-9)/(-4*lo-4));for(let i=0;i<3;i++)out=box(out,w,h,((i<m?lo:lo+2)-1)/2);return out;}
  const r=Math.max(1,Math.ceil(3*sigma)),k=[];let s=0;for(let i=-r;i<=r;i++){k.push(Math.exp(-i*i/(2*sigma*sigma)));s+=k[i+r];}for(let i=0;i<k.length;i++)k[i]/=s;
  const t=new Float32Array(w*h),out=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0,o=y*w;x<w;x++){let a=0;if(x>=r&&x<w-r)for(let i=-r;i<=r;i++)a+=k[i+r]*p[o+x+i];else for(let i=-r;i<=r;i++)a+=k[i+r]*p[o+clamp(x+i,0,w-1)];t[o+x]=a;}
  for(let y=0;y<h;y++){for(let i=-r;i<=r;i++){const o=clamp(y+i,0,h-1)*w,q=k[i+r],d=y*w;for(let x=0;x<w;x++)out[d+x]+=q*t[o+x];}}
  return out;
 }
 function box(p,w,h,r){
  const t=new Float32Array(w*h),out=new Float32Array(w*h),n=2*r+1;
  for(let y=0;y<h;y++){const o=y*w;let s=p[o]*r;for(let i=0;i<r;i++)s+=p[o+Math.min(w-1,i)];for(let x=0;x<w;x++){s+=p[o+Math.min(w-1,x+r)];t[o+x]=s/n;s-=p[o+Math.max(0,x-r)];}}
  const sum=new Float64Array(w);for(let x=0;x<w;x++)sum[x]=t[x]*r;for(let i=0;i<r;i++){const o=Math.min(h-1,i)*w;for(let x=0;x<w;x++)sum[x]+=t[o+x];}
  for(let y=0;y<h;y++){const a=Math.min(h-1,y+r)*w,b=Math.max(0,y-r)*w,o=y*w;for(let x=0;x<w;x++){sum[x]+=t[a+x];out[o+x]=sum[x]/n;sum[x]-=t[b+x];}}
  return out;
 }
 function extreme(p,w,h,r,sign){
  const t=new Float32Array(w*h),out=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0,o=y*w;x<w;x++){let m=-Infinity;for(let i=Math.max(0,x-r),e=Math.min(w-1,x+r);i<=e;i++){const v=sign*p[o+i];if(v>m)m=v;}t[o+x]=m;}
  for(let y=0;y<h;y++){const o=y*w;out.fill(-Infinity,o,o+w);for(let i=Math.max(0,y-r),e=Math.min(h-1,y+r);i<=e;i++){const q=i*w;for(let x=0;x<w;x++)if(t[q+x]>out[o+x])out[o+x]=t[q+x];}for(let x=0;x<w;x++)out[o+x]*=sign;}
  return out;
 }
 // Photo luminance y and sharp luminance a (same size) → log2 ratio, −2..2. faces: [{x,y,rx,ry}] in map pixels.
 function ratio(y,a,w,h,sigma,faces=[],inFace=.5){
  const n=w*h,diff=new Float32Array(n);for(let i=0;i<n;i++)diff[i]=a[i]-y[i];const drift=blur(diff,w,h,4*sigma),calm=blur(y,w,h,.35*sigma),r=Math.max(1,Math.round(2.2*sigma)),lo=blur(extreme(calm,w,h,r,-1),w,h,.6*sigma),hi=blur(extreme(calm,w,h,r,1),w,h,.6*sigma);
  const s=new Float32Array(n);for(let i=0;i<n;i++){const pad=.008+.015*(hi[i]-lo[i]);s[i]=clamp(clamp(a[i]-drift[i],lo[i]-pad,hi[i]+pad));}
  // Fine detail of both; where the photo already holds as much, it stays as it is.
  const energy=p=>{const b=blur(p,w,h,Math.max(1,.8*sigma)),e=new Float32Array(n);for(let i=0;i<n;i++)e[i]=(p[i]-b[i])**2;return blur(e,w,h,3*sigma);},ey=energy(calm),es=energy(s),out=new Float32Array(n);
  for(let i=0;i<n;i++){const keep=smooth(1.02,1.3,Math.sqrt((es[i]+1e-7)/(ey[i]+1e-7)));if(!keep)continue;const v=Math.log2((linear(s[i])+EPS)/(linear(calm[i])+EPS));out[i]=clamp(keep*Math.sign(v)*Math.max(0,Math.abs(v)-.015),-LIMIT,LIMIT);}
  // The small model draws mouths and eyes poorly: inside a face it only helps; "Nét mặt AI" does the face itself.
  for(const f of faces){const x0=Math.max(0,Math.floor(f.x-1.2*f.rx)),x1=Math.min(w,Math.ceil(f.x+1.2*f.rx)),y0=Math.max(0,Math.floor(f.y-1.2*f.ry)),y1=Math.min(h,Math.ceil(f.y+1.2*f.ry));for(let v=y0;v<y1;v++)for(let u=x0;u<x1;u++){const d=Math.hypot((u+.5-f.x)/f.rx,(v+.5-f.y)/f.ry);if(d<1.05)out[v*w+u]*=1-(1-inFace)*(1-smooth(.75,1.05,d));}}
  return out;
 }
 // As a lens would have it: the people and what they hold get all of the detail, the scene behind them half of it. Redrawn at full
 // strength, far leaves and lanterns look painted. figure: {width,height,data 0–255} or null (nobody: the scene is the subject).
 const BEHIND=.5,SCENE=.75;
 function depth(r,w,h,figure){
  if(!(figure?.width>1&&figure.height>1&&figure.data?.length===figure.width*figure.height)){for(let i=0;i<r.length;i++)r[i]*=SCENE;return r;}
  const near=new Float32Array(w*h);for(let y=0;y<h;y++){const o=Math.min(figure.height-1,Math.floor((y+.5)/h*figure.height))*figure.width;for(let x=0;x<w;x++)near[y*w+x]=figure.data[o+Math.min(figure.width-1,Math.floor((x+.5)/w*figure.width))]/255;}
  const soft=blur(near,w,h,Math.max(1.5,Math.max(w,h)/300));for(let i=0;i<r.length;i++)r[i]*=BEHIND+(1-BEHIND)*smooth(.03,.45,soft[i]);return r;
 }
 // v237: the box's ratio on the whole map, the person only: full inside the matte, gone just outside it.
 function place(r,box,mw,mh,matte){
  const out=new Float32Array(mw*mh),{x:bx,y:by,width:w,height:h}=box,near=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)near[y*w+x]=sample255(matte,(bx+x+.5)/mw*matte.width-.5,(by+y+.5)/mh*matte.height-.5);
  const soft=blur(near,w,h,Math.max(1,Math.max(mw,mh)/800));for(let y=0;y<h;y++)for(let x=0;x<w;x++)out[(by+y)*mw+bx+x]=r[y*w+x]*smooth(.12,.5,soft[y*w+x]);return out;
 }
 function sample255(m,x,y){return sample(m.data,m.width,m.height,x,y)/255;}
 const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 function toBase64(u){const parts=[];let out='';for(let i=0;i<u.length;i+=3){const a=u[i],b=u[i+1],c=u[i+2],n=a<<16|(b||0)<<8|(c||0);out+=B64[n>>18&63]+B64[n>>12&63]+(i+1<u.length?B64[n>>6&63]:'=')+(i+2<u.length?B64[n&63]:'=');if(out.length>65536){parts.push(out);out='';}}return parts.join('')+out;}
 const LOOKUP=new Int16Array(128).fill(-1);for(let i=0;i<64;i++)LOOKUP[B64.charCodeAt(i)]=i;
 function fromBase64(text){
  const bad=()=>Error('Bản đồ nét cả ảnh bị hỏng.');if(typeof text!=='string'||text.length%4)throw bad();const end=text.endsWith('==')?2:text.endsWith('=')?1:0,out=new Uint8Array(text.length/4*3-end);
  for(let i=0,o=0;i<text.length;i+=4){let n=0;for(let k=0;k<4;k++){const c=text.charCodeAt(i+k),v=c===61&&i+4===text.length&&k>=4-end?0:c<128?LOOKUP[c]:-1;if(v<0)throw bad();n=n<<6|v;}for(const s of [16,8,0])if(o<out.length)out[o++]=n>>s&255;}
  return out;
 }
 // 8 × 8 blocks: 4 bits say how many bits each value of the block takes (0 = flat), then the values.
 function pack(values,w,h){
  const bytes=[];let bits=0,count=0;const put=(v,n)=>{for(let i=n-1;i>=0;i--){bits=bits<<1|v>>i&1;if(++count===8){bytes.push(bits);bits=0;count=0;}}},q=new Int16Array(64);
  for(let by=0;by<h;by+=8)for(let bx=0;bx<w;bx+=8){let m=0,k=0;for(let y=by;y<Math.min(h,by+8);y++)for(let x=bx;x<Math.min(w,bx+8);x++){const v=Math.round(clamp(values[y*w+x],-LIMIT,LIMIT)/STEP);q[k++]=v;m=Math.max(m,Math.abs(v));}let b=0;while(m>0&&(1<<b-1)-1<m)b++;put(b,4);if(b)for(let i=0;i<k;i++)put(q[i]+(1<<b-1)-1,b);}
  if(count)put(0,8-count);return toBase64(Uint8Array.from(bytes));
 }
 function unpack(text,w,h){
  const bytes=fromBase64(text),out=new Int8Array(w*h);let at=0;const total=bytes.length*8,take=n=>{if(at+n>total)throw Error('Bản đồ nét cả ảnh bị hỏng.');let v=0;for(let i=0;i<n;i++,at++)v=v<<1|bytes[at>>3]>>7-(at&7)&1;return v;};
  for(let by=0;by<h;by+=8)for(let bx=0;bx<w;bx+=8){const b=take(4);if(!b)continue;if(b>8)throw Error('Bản đồ nét cả ảnh bị hỏng.');const zero=(1<<b-1)-1;for(let y=by;y<Math.min(h,by+8);y++)for(let x=bx;x<Math.min(w,bx+8);x++)out[y*w+x]=take(b)-zero;}
  if(total-at>=8)throw Error('Bản đồ nét cả ảnh bị hỏng.');return out;
 }
 const matrixOk=m=>Array.isArray(m)&&m.length===6&&m.every(finite);
 function validate(d){
  if(!d||typeof d!=='object'||d.version!==VERSION||d.model!==MODEL||typeof d.id!=='string'||!d.id||d.id.length>80)throw Error('Lớp cứu nét cả ảnh chưa đúng phiên bản.');
  const size=(s,max)=>s&&Number.isInteger(s.width)&&Number.isInteger(s.height)&&s.width>=2&&s.height>=2&&s.width<=max&&s.height<=max;
  if(!size(d.source,20000)||!size(d.map,MAP_SIDE)||typeof d.map.data!=='string'||d.map.data.length>6e6)throw Error('Lớp cứu nét cả ảnh thiếu kích thước.');
  if(d.geometry!==null&&d.geometry!==undefined&&!(size(d.geometry,20000)&&matrixOk(d.geometry.matrix)))throw Error('Lớp cứu nét cả ảnh chưa đúng khung ảnh.');
  return d;
 }
 const decoded=new Map();
 function values(d){let v=decoded.get(d.id);if(!v||v.text!==d.map.data){validate(d);v={text:d.map.data,data:unpack(d.map.data,d.map.width,d.map.height)};decoded.set(d.id,v);while(decoded.size>2)decoded.delete(decoded.keys().next().value);}return v.data;}
 const multiply=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
 function invert(m){const d=m[0]*m[3]-m[1]*m[2];return[m[3]/d,-m[1]/d,-m[2]/d,m[0]/d,(m[2]*m[5]-m[3]*m[4])/d,(m[1]*m[4]-m[0]*m[5])/d];}
 // Photo as shown now (cropped, turned, flipped since) → photo as it was when the layer was made. Pixels to pixels.
 function carry(made,now){return made&&now&&matrixOk(made.matrix)&&matrixOk(now.matrix)?multiply(made.matrix,invert(now.matrix)):null;}
 const active=p=>!!p?.rayFrameAI&&Number(p.rayFrameAIAmount??1)>0;
 // image: a strip of the frame starting at row y0. now: {width,height,matrix} of the photo as shown.
 function render(image,d,{amount=1,frameWidth=image.width,frameHeight=image.height,y0=0,now=null}={}){
  amount=clamp(Number(amount));if(!(amount>0))return 0;const map=values(d),mw=d.map.width,mh=d.map.height,view=now||d.source,m=carry(d.geometry,now)||[1,0,0,1,0,0];
  if(!now&&Math.abs(frameWidth/d.source.width-frameHeight/d.source.height)>.02*Math.max(frameWidth/d.source.width,frameHeight/d.source.height))return 0;
  const sx=view.width/frameWidth,sy=view.height/frameHeight,kx=mw/d.source.width,ky=mh/d.source.height,ax=m[0]*sx*kx,bx=m[2]*sy*kx,cx=m[4]*kx,ay=m[1]*sx*ky,by=m[3]*sy*ky,cy=m[5]*ky,data=image.data,W=image.width,H=image.height;
  // Preview smaller than the map: average the ratio over one screen pixel, or it would shimmer.
  const per=Math.max(Math.hypot(ax,ay),Math.hypot(bx,by)),plane=per>1.35?softer(d,map,.45*per):map,k=amount*STEP;let changed=0;
  for(let y=0;y<H;y++){const v=y0+y+.5;let u0=ax*.5+bx*v+cx-.5,v0=ay*.5+by*v+cy-.5;for(let x=0,i=y*W*4;x<W;x++,i+=4,u0+=ax,v0+=ay){
   if(u0<-.5||v0<-.5||u0>mw-.5||v0>mh-.5)continue;const px=u0<0?0:u0,py=v0<0?0:v0,ix=px|0,iy=py|0,jx=ix+1<mw?ix+1:ix,jy=iy+1<mh?iy+1:iy,a=plane[iy*mw+ix],b=plane[iy*mw+jx],c=plane[jy*mw+ix],e=plane[jy*mw+jx];if(!a&&!b&&!c&&!e)continue;
   const fx=px-ix,fy=py-iy,r=k*(a+(b-a)*fx+(c-a+(a-b-c+e)*fx)*fy);if(r<.002&&r>-.002)continue;const g=STEPS*2**r;
   for(let q=0;q<3;q++){const t=TO_LINEAR[data[i+q]]*g;data[i+q]=t>=STEPS?255:TO_SRGB[t+.5|0];}changed++;}}
  return changed;
 }
 let soft=null;
 function softer(d,map,sigma){const key=d.id+'|'+sigma.toFixed(2);if(soft?.key!==key||soft.map!==map)soft={key,map,data:blur(Float32Array.from(map),d.map.width,d.map.height,sigma)};return soft.data;}
 return{VERSION,MODEL,SCALE,PROBE,MAP_SIDE,WORK_PIXELS,CORE,PAD,STEP,defaults,wanted,figure,choose,plan,luma,shrink,tiles,tileInput,canvasFor,addTile,sharpened,ratio,depth,place,blur,pack,unpack,validate,carry,active,render};
});
