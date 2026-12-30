/* RAY "Làm nét mặt AI" (v160): pure math shared by the page, the worker and tests.
   - Căn mặt: 5 điểm (hai tâm mắt, chóp mũi, hai khóe miệng) từ Face Mesh → khung 512 × 512 chuẩn FFHQ (phép đồng dạng).
   - Chuẩn sáng: chỉ nhân sáng tuyến tính để mặt tối vào vùng mô hình quen; không đổi ảnh gốc.
   - Bản đồ nét: chỉ giữ tần số cao của độ sáng log2 từ kết quả AI (σ = 24 px khung chuẩn), lưu INT8 ở độ phân giải mặt thật.
   - Ghép: thay tần số cao của lớp bên dưới bằng tần số cao của AI, trong viền mặt mềm; ánh sáng và màu giữ nguyên của RAY.
   - v161 (phiên bản lớp 2): dải rộng hơn, σ = 48 px — thêm khối mắt, mũi, môi, gò má từ AI để mặt tối không còn mờ bệt.
     Nền mờ chỉ lấy trong viền mặt (làm mờ có trọng số theo viền), nên độ chênh mặt–mũ–tóc và ánh sáng toàn mặt vẫn của RAY.
     Lớp phiên bản 1 dựng y như cũ (σ = 24, làm mờ thường).
   - v225 (phiên bản lớp 3): mặt đủ sáng thì chi tiết không bị nhân 1,5 nữa (trán, má bị cháy thành mảng); chỗ sáng dồn lại
     mềm trước khi cháy trắng. Xoay, lật, cắt ảnh sau đó thì lớp đi theo khuôn mặt. Lớp phiên bản 1 và 2 dựng y như cũ.
   - v237 (phiên bản lớp 4): mặt nhòe vì cử động. Khuôn dán theo đường viền Face Mesh cắt ngang mắt khi mặt quay nghiêng (mốc
     mặt trên ảnh nhòe lệch vài điểm), nên mắt bị phai. Nay khuôn là chính viền NGƯỜI trong khung 512 (mặt, tóc, cổ), và lớp chỉ
     giữ tỉ lệ sáng giữa bản AI và ảnh nhòe: đèn, màu đặt lên sau đó không đổi. Mặt đủ nét vẫn dùng cách của phiên bản 3.
   - v261 (mục `eyes` của từng mặt): bản đồ nét chặn ở ±1,5 khẩu nên tròng mắt, vốn tối hơn da tới 5 khẩu, bị kéo thành xám đục và
     còn lem màu của vết mờ. Hai mắt nay có bản đồ riêng đủ dải sáng tối, kèm màu của AI so với da quanh mắt. Lớp cũ không có mục
     này nên dựng y như cũ.
   Không dùng DOM; chạy được trong trang, worker và Node. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayFaceAICore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const VERSION=3,SIZE=512,SIGMA=48,MAX_FACES=4,MODEL='gfpgan-1.4-int8w-v1',SIGMAS={1:24,2:48,3:48,4:48},REDRAW=4,COVER=64,BOOST={1:1,2:1.5},EYE={sigma:24,cell:4,dark:-6,light:2.5,tint:1.25,planes:4,finer:1.6,small:[105,165]};
 // v3: detail strength per face from its light (gain 1 = well lit, 3 and more = a face in the dark), and the highlight knee.
 const boostFor=g=>+(1.2+.3*smooth(1.2,3,Number(g)||1)).toFixed(3),KNEE=Math.log2(.5),ROOM=Math.log2(.8/.5);
 const shoulder=(L,to)=>to<=KNEE||to<=L?to:Math.max(L,KNEE+ROOM*(1-Math.exp(-(to-KNEE)/ROOM)));
 // FFHQ 512 template: image-left eye, image-right eye, nose tip, image-left and image-right mouth corners.
 const TEMPLATE=[[.37691676,.46864664],[.62285697,.46912813],[.50123859,.61331904],[.39308822,.72541100],[.61150205,.72490465]].map(([x,y])=>[x*SIZE,y*SIZE]);
 const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
 const EYES=[[33,133,160,159,158,144,145,153],[362,263,387,386,385,373,374,380]];
 const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,encode=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
 const TO_LINEAR=new Float32Array(256);for(let i=0;i<256;i++)TO_LINEAR[i]=linear(i/255);
 const ENCODE_STEPS=4096,TO_SRGB=new Uint8ClampedArray(ENCODE_STEPS+1);for(let i=0;i<=ENCODE_STEPS;i++)TO_SRGB[i]=Math.round(255*encode(i/ENCODE_STEPS));
 const EPS=1/1024,finite=v=>typeof v==='number'&&Number.isFinite(v);

 function point(points,i){const p=points[i];if(!p||!finite(p.x)||!finite(p.y))throw Error('Mốc khuôn mặt chưa hợp lệ.');return p;}
 function mean(points,list){let x=0,y=0;for(const i of list){const p=point(points,i);x+=p.x;y+=p.y;}return{x:x/list.length,y:y/list.length};}
 // Landmarks are normalized to the source image (0..1); output is in source pixels.
 function fivePoints(points,width,height){
  if(!Array.isArray(points)||points.length<468)throw Error('Cần đủ mốc Face Mesh để căn mặt.');
  const eyes=points.length>=478?[point(points,468),point(points,473)]:EYES.map(list=>mean(points,list));
  return[eyes[0],eyes[1],point(points,1),point(points,61),point(points,291)].map(p=>[p.x*width,p.y*height]);
 }
 // Least-squares similarity (rotation, uniform scale, translation; never a mirror): u=a·x−b·y+tx, v=b·x+a·y+ty.
 function similarity(src,dst){
  const n=src.length;let sx=0,sy=0,dx=0,dy=0;for(let i=0;i<n;i++){sx+=src[i][0];sy+=src[i][1];dx+=dst[i][0];dy+=dst[i][1];}sx/=n;sy/=n;dx/=n;dy/=n;
  let num=0,cross=0,den=0;for(let i=0;i<n;i++){const x=src[i][0]-sx,y=src[i][1]-sy,u=dst[i][0]-dx,v=dst[i][1]-dy;num+=x*u+y*v;cross+=x*v-y*u;den+=x*x+y*y;}
  if(!(den>1e-9))throw Error('Mốc khuôn mặt trùng nhau.');const a=num/den,b=cross/den;return{a,b,tx:dx-(a*sx-b*sy),ty:dy-(b*sx+a*sy)};
 }
 const forward=(t,x,y)=>[t.a*x-t.b*y+t.tx,t.b*x+t.a*y+t.ty];
 function inverse(t,u,v){const d=t.a*t.a+t.b*t.b,x=u-t.tx,y=v-t.ty;return[(t.a*x+t.b*y)/d,(-t.b*x+t.a*y)/d];}
 // One face, ready for the model. square: source pixels spanned by the 512 frame; weight fades out faces the model would blur.
 function plan(points,width,height){
  const five=fivePoints(points,width,height),t=similarity(five,TEMPLATE),scale=Math.hypot(t.a,t.b),square=SIZE/scale,eye=Math.hypot(five[1][0]-five[0][0],five[1][1]-five[0][1]);
  let fit=0;for(let i=0;i<5;i++){const [u,v]=forward(t,five[i][0],five[i][1]);fit=Math.max(fit,Math.hypot(u-TEMPLATE[i][0],v-TEMPLATE[i][1]));}
  const oval=OVAL.map(i=>{const p=point(points,i),[u,v]=forward(t,p.x*width,p.y*height);return[Math.round(u*10)/10,Math.round(v*10)/10];});
  return{t,scale,square,eye,fit,n:Math.round(clamp(square,96,SIZE)),weight:1-smooth(640,1100,square),eyes:five.slice(0,2).map(p=>forward(t,p[0],p[1]).map(v=>Math.round(v*10)/10)),oval:holdFeatures(oval,five.map(p=>forward(t,p[0],p[1])))};
 }
 // v237: on a face turned to the side the mesh outline can run across the far eye, which then fades at the mask's soft edge.
 // Where an eye (two fifths of the eye distance around it) or a mouth corner reaches past the outline, the outline moves out to hold it.
 function holdFeatures(oval,five){
  let cx=0,cy=0;for(const [u,v]of oval){cx+=u;cy+=v;}cx/=oval.length;cy/=oval.length;const span=Math.hypot(five[1][0]-five[0][0],five[1][1]-five[0][1]),need=[];
  for(const [k,r]of [[0,.38],[1,.38],[3,.2],[4,.2]])for(let a=0;a<16;a++)need.push([five[k][0]+r*span*Math.cos(a*Math.PI/8),five[k][1]+r*span*Math.sin(a*Math.PI/8)]);
  const out=need.filter(([x,y])=>!inside(oval,x,y));if(!out.length)return oval;
  return oval.map(([u,v])=>{const a=Math.atan2(v-cy,u-cx),R=Math.hypot(u-cx,v-cy);let far=R;for(const [x,y]of out){const d=Math.abs(((Math.atan2(y-cy,x-cx)-a+3*Math.PI)%(2*Math.PI))-Math.PI);if(d<.2)far=Math.max(far,Math.hypot(x-cx,y-cy)*Math.cos(d));}return far>R?[Math.round((cx+far*Math.cos(a))*10)/10,Math.round((cy+far*Math.sin(a))*10)/10]:[u,v];});
 }
 function inside(poly,x,y){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if(yi>y!==yj>y&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;}return hit;}
 // Median face brightness in the aligned crop → linear gain that puts it near mid-grey (only brightens dark faces strongly).
 function gain(rgba,oval){
  const values=[];for(let y=4;y<SIZE;y+=8)for(let x=4;x<SIZE;x+=8){if(!inside(oval,x,y))continue;const i=(y*SIZE+x)*4;values.push(.2126*TO_LINEAR[rgba[i]]+.7152*TO_LINEAR[rgba[i+1]]+.0722*TO_LINEAR[rgba[i+2]]);}
  if(values.length<12)return 1;values.sort((a,b)=>a-b);const median=Math.max(1e-4,values[values.length>>1]);return clamp(linear(.5)/median,.7,24);
 }
 function tensor(rgba,g=1){
  if(!rgba||rgba.length!==SIZE*SIZE*4)throw Error('Khung mặt phải là 512 × 512.');
  const N=SIZE*SIZE,out=new Float32Array(3*N);
  for(let j=0;j<N;j++)for(let c=0;c<3;c++){const v=encode(Math.min(1,TO_LINEAR[rgba[j*4+c]]*g));out[c*N+j]=v*2-1;}
  return out;
 }
 function logLuma(chw){
  const N=SIZE*SIZE,out=new Float32Array(N),lin=v=>linear(clamp((v+1)/2,0,1));
  for(let j=0;j<N;j++)out[j]=Math.log2(.2126*lin(chw[j])+.7152*lin(chw[N+j])+.0722*lin(chw[2*N+j])+EPS);
  return out;
 }
 function kernel(sigma){const r=Math.max(1,Math.ceil(sigma*3)),k=new Float32Array(2*r+1);let s=0;for(let i=-r;i<=r;i++){k[i+r]=Math.exp(-i*i/(2*sigma*sigma));s+=k[i+r];}for(let i=0;i<k.length;i++)k[i]/=s;return{k,r};}
 // Separable Gaussian, clamp-to-edge.
 function blur(plane,w,h,sigma){
  if(!(sigma>.05))return Float32Array.from(plane);const {k,r}=kernel(sigma),tmp=new Float32Array(w*h),out=new Float32Array(w*h);
  for(let y=0;y<h;y++){const row=y*w;for(let x=0;x<w;x++){let s=0;for(let i=-r;i<=r;i++)s+=k[i+r]*plane[row+clamp(x+i,0,w-1)];tmp[row+x]=s;}}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let i=-r;i<=r;i++)s+=k[i+r]*tmp[clamp(y+i,0,h-1)*w+x];out[y*w+x]=s;}
  return out;
 }
 // v2: a blur weighted by the face mask, so the band holds only structure inside the face
 // (eyes, nose, lips, cheeks), never the face-versus-hat/hair contrast at its outline.
 function maskedBase(plane,weights,w,h,sigma){
  const n=w*h,num=new Float32Array(n);for(let i=0;i<n;i++)num[i]=plane[i]*weights[i];
  const a=blur(num,w,h,sigma),b=blur(weights,w,h,sigma),plain=blur(plane,w,h,sigma),out=new Float32Array(n);
  for(let i=0;i<n;i++){const t=smooth(.02,.12,b[i]);out[i]=t>0?t*(a[i]/Math.max(b[i],1e-6))+(1-t)*plain[i]:plain[i];}
  return out;
 }
 function sample(plane,w,h,x,y){
  x=clamp(x,0,w-1);y=clamp(y,0,h-1);const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),fx=x-x0,fy=y-y0;
  const top=plane[y0*w+x0]+(plane[y0*w+x1]-plane[y0*w+x0])*fx,bottom=plane[y1*w+x0]+(plane[y1*w+x1]-plane[y1*w+x0])*fx;return top+(bottom-top)*fy;
 }
 function resize(plane,from,to){
  if(from===to)return Float32Array.from(plane);const out=new Float32Array(to*to),k=from/to;
  for(let y=0;y<to;y++)for(let x=0;x<to;x++)out[y*to+x]=sample(plane,from,from,(x+.5)*k-.5,(y+.5)*k-.5);return out;
 }
 // Soft face outline in an n × n map: oval grown 4 %, feathered, faded near the crop border.
 function mask(oval,n){
  const k=n/SIZE;let cx=0,cy=0;for(const [u,v]of oval){cx+=u;cy+=v;}cx/=oval.length;cy/=oval.length;
  const poly=oval.map(([u,v])=>[(cx+(u-cx)*1.04)*k,(cy+(v-cy)*1.04)*k]),out=new Float32Array(n*n);let x0=Infinity,x1=-Infinity;for(const [u]of poly){x0=Math.min(x0,u);x1=Math.max(x1,u);}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(inside(poly,x+.5,y+.5))out[y*n+x]=1;
  const soft=blur(out,n,n,Math.max(.6,(x1-x0)*.035)),edge=n*.04;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)soft[y*n+x]*=smooth(0,edge,Math.min(x+.5,y+.5,n-x-.5,n-y-.5));
  return soft;
 }
 function correlation(a,b,m){let wa=0,sa=0,sb=0;for(let i=0;i<a.length;i++){wa+=m[i];sa+=m[i]*a[i];sb+=m[i]*b[i];}if(wa<1)return 0;sa/=wa;sb/=wa;let ab=0,aa=0,bb=0;for(let i=0;i<a.length;i++){const x=a[i]-sa,y=b[i]-sb;ab+=m[i]*x*y;aa+=m[i]*x*x;bb+=m[i]*y*y;}return ab/Math.sqrt(aa*bb+1e-12);}
 // Model output (CHW, −1..1) → INT8 high-frequency log2 luminance at the face's real resolution.
 // corr checks that the model kept the input's coarse face shape (a misplaced crop does not).
 function detail(output,input,face,sigma=SIGMA){
  const N=SIZE*SIZE;if(!output||output.length!==3*N||!input||input.length!==3*N)throw Error('Kết quả AI chưa đúng kích thước.');
  if(!Object.values(SIGMAS).includes(sigma))throw Error('Dải nét mặt AI chưa hợp lệ.');
  const m=mask(face.oval,SIZE),lg=logLuma(output),hp=new Float32Array(N),base=sigma===SIGMAS[1]?blur(lg,SIZE,SIZE,sigma):maskedBase(lg,m,SIZE,SIZE,sigma);for(let i=0;i<N;i++)hp[i]=clamp(lg[i]-base[i],-1.5,1.5);
  const corr=correlation(blur(lg,SIZE,SIZE,12),blur(logLuma(input),SIZE,SIZE,12),m);
  const n=Math.round(clamp(face.n,96,SIZE)),small=resize(n<SIZE?blur(hp,SIZE,SIZE,.5*SIZE/n):hp,SIZE,n);let peak=0;for(const v of small)peak=Math.max(peak,Math.abs(v));
  const q=Math.max(peak,1/64)/127,map=new Int8Array(n*n);for(let i=0;i<map.length;i++)map[i]=Math.round(clamp(small[i]/q,-127,127));
  return{n,q,map,corr};
 }
 // v261 — the eyes by themselves. An iris is up to 5 stops darker than the skin beside it, a catch light 2 stops brighter: outside
 // what the face map holds, so the merged eye turned grey. Here each eye keeps the model's full range (log2 luminance against the
 // mean light around) and its colour (red, green, blue against that luminance), so the smear's tint goes too. Light and skin stay the photo's.
 function eyeWindow(centre,other){const d=Math.hypot(other[0]-centre[0],other[1]-centre[1]);return{cx:centre[0],cy:centre[1],rx:clamp(.41*d,34,54),ry:clamp(.27*d,24,36)};}
 const eyeWeight=(e,u,v)=>1-smooth(.65,1,Math.hypot((u-e.cx)/e.rx,(v-e.cy)/e.ry));
 const bend=(v,top)=>Math.sign(v)*Math.sqrt(Math.min(1,Math.abs(v)/top)),straighten=(v,top)=>v*Math.abs(v)*top;
 // Luminance, then red, green and blue against it, all log2. rgb linear.
 function split(r,g,b,out,at,step){const y=Math.log2(.2126*r+.7152*g+.0722*b+EPS);out[at]=y;out[at+step]=Math.log2(r+EPS)-y;out[at+2*step]=Math.log2(g+EPS)-y;out[at+3*step]=Math.log2(b+EPS)-y;}
 function eyePatches(output,input,face){
  if(!Array.isArray(face.eyes)||face.eyes.length!==2)return[];const wins=face.eyes.map((centre,i)=>eyeWindow(centre,face.eyes[1-i])),lin=v=>linear(clamp((v+1)/2,0,1)),pad=3*EYE.sigma,N=SIZE*SIZE;
  // Only the band around the eyes is worked on: a quarter of the frame.
  const X=Math.max(0,Math.floor(Math.min(...wins.map(e=>e.cx-e.rx))-pad)),Y=Math.max(0,Math.floor(Math.min(...wins.map(e=>e.cy-e.ry))-pad)),W=Math.min(SIZE,Math.ceil(Math.max(...wins.map(e=>e.cx+e.rx))+pad))-X,H=Math.min(SIZE,Math.ceil(Math.max(...wins.map(e=>e.cy+e.ry))+pad))-Y;if(!(W>40&&H>40))return[];
  const n=W*H,planes=new Float32Array(4*n),was=new Float32Array(4*n);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=(Y+y)*SIZE+X+x,o=y*W+x;split(lin(output[j]),lin(output[N+j]),lin(output[2*N+j]),planes,o,n);split(lin(input[j]),lin(input[N+j]),lin(input[2*N+j]),was,o,n);}
  const near=blur(planes.subarray(0,n),W,H,7),before=blur(was.subarray(0,n),W,H,7),scale=Math.min(1,EYE.finer*clamp(face.n,96,SIZE)/SIZE),out=[];
  // Compared with the mean light around it, not the mean of its logarithm: a lens smear spreads light but keeps its sum, so the drawing
  // and the photo agree on it. The colour is weighed the same way: dark lashes and irises, whose hue is mostly noise, hardly count.
  const light=new Float32Array(n);for(let j=0;j<n;j++)light[j]=2**planes[j];const lit=blur(light,W,H,EYE.sigma);
  const fine=[0,1,2,3].map(k=>{const p=planes.subarray(k*n,(k+1)*n),base=k?blur(p.map((v,j)=>v*light[j]),W,H,EYE.sigma):lit;for(let j=0;j<n;j++)p[j]-=k?base[j]/lit[j]:Math.log2(lit[j]);return scale<1?blur(p,W,H,.4/scale):p;});
  for(const e of wins){
   if(e.cx-e.rx<4||e.cy-e.ry<4||e.cx+e.rx>SIZE-4||e.cy+e.ry>SIZE-4)continue;
   // A face of a hundred pixels has eyes of five: too few to hold a pupil, they would only turn into specks.
   // The photo has to show an eye there: covered by a hand, hair or dark glasses, the model may draw one that is not in the photo.
   const m=new Float32Array(n);for(let y=0;y<H;y++)for(let x=0;x<W;x++)m[y*W+x]=eyeWeight(e,X+x+.5,Y+y+.5);
   const sure=smooth(.35,.65,correlation(near,before,m))*smooth(...EYE.small,face.n);if(sure<.02)continue;
   const w=Math.max(8,Math.round(2*e.rx*scale)),h=Math.max(8,Math.round(2*e.ry*scale)),map=new Int8Array(EYE.planes*w*h);
   for(let k=0;k<4;k++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=sample(fine[k],W,H,e.cx-e.rx-X+(x+.5)*2*e.rx/w-.5,e.cy-e.ry-Y+(y+.5)*2*e.ry/h-.5);map[(k*h+y)*w+x]=Math.round(127*(k?clamp(v/EYE.tint,-1,1):bend(clamp(v,EYE.dark,EYE.light),-EYE.dark)));}
   out.push({at:[e.cx,e.cy,e.rx,e.ry].map(v=>+v.toFixed(2)),size:[w,h],sure:+sure.toFixed(3),map});
  }
  return out;
 }
 // Puts the eyes into the picture after everything else of the layer. The photo's own light and skin colour around the eye are read
 // from the pixels as they are now, on a grid tied to the face, so a preview and the full-size export agree.
 function drawEyes(image,d,face,box,amount,x0,y0){
  const data=image.data,W=image.width,H=image.height,at=(x,y)=>{const X=d.flip?d.source.width-(x0+x+.5)/box.sx:(x0+x+.5)/box.sx;return forward(face.t,X,(y0+y+.5)/box.sy);};let changed=0;
  for(const e of face.eyes){
   const pad=3*EYE.sigma,cells=[Math.ceil(2*(e.rx+pad)/EYE.cell),Math.ceil(2*(e.ry+pad)/EYE.cell)],[cw,ch]=cells,left=e.cx-cw*EYE.cell/2,top=e.cy-ch*EYE.cell/2;
   const span=(rx,ry)=>{const c=[[-rx,-ry],[rx,-ry],[-rx,ry],[rx,ry]].map(([a,b])=>{const p=inverse(face.t,e.cx+a,e.cy+b);return[(d.flip?d.source.width-p[0]:p[0])*box.sx-x0,p[1]*box.sy-y0];});return[Math.max(0,Math.floor(Math.min(...c.map(p=>p[0])))),Math.max(0,Math.floor(Math.min(...c.map(p=>p[1])))),Math.min(W,Math.ceil(Math.max(...c.map(p=>p[0])))),Math.min(H,Math.ceil(Math.max(...c.map(p=>p[1]))))];};
   const [ax,ay,bx,by]=span(e.rx+pad,e.ry+pad);if(bx-ax<2||by-ay<2)continue;
   const n=cw*ch,sum=new Float32Array(3*n),count=new Float32Array(n),glow=new Float32Array(n),px=new Float32Array(4),skip=Math.max(1,Math.floor(EYE.cell/2*box.sx/face.scale));
   for(let y=ay;y<by;y+=skip)for(let x=ax;x<bx;x+=skip){const [u,v]=at(x,y),i=Math.floor((u-left)/EYE.cell),j=Math.floor((v-top)/EYE.cell);if(i<0||j<0||i>=cw||j>=ch)continue;const o=(y*W+x)*4;split(TO_LINEAR[data[o]],TO_LINEAR[data[o+1]],TO_LINEAR[data[o+2]],px,0,1);const c=j*cw+i,q=2**px[0];count[c]++;glow[c]+=q;for(let k=0;k<3;k++)sum[k*n+c]+=q*px[k+1];}
   const soft=blur(count,cw,ch,EYE.sigma/EYE.cell),lit=blur(glow,cw,ch,EYE.sigma/EYE.cell),base=[Float32Array.from(lit,(v,c)=>Math.log2(Math.max(v,1e-9)/Math.max(soft[c],1e-6))),...[0,1,2].map(k=>{const p=blur(sum.subarray(k*n,(k+1)*n),cw,ch,EYE.sigma/EYE.cell);for(let c=0;c<n;c++)p[c]/=Math.max(lit[c],1e-9);return p;})],[w,h]=e.size,per=w/(2*e.rx)*face.scale/box.sx,planes=[0,1,2,3].map(k=>{const p=e.planes.subarray(k*w*h,(k+1)*w*h);return per>1.7?blur(p,w,h,.4*per):p;});
   const [cx,cy,dx,dy]=span(e.rx,e.ry);
   for(let y=cy;y<dy;y++)for(let x=cx;x<dx;x++){
    const [u,v]=at(x,y),q=amount*face.weight*e.sure*eyeWeight(e,u,v);if(q<.004)continue;const o=(y*W+x)*4,gu=(u-left)/EYE.cell-.5,gv=(v-top)/EYE.cell-.5,mu=(u-e.cx+e.rx)*w/(2*e.rx)-.5,mv=(v-e.cy+e.ry)*h/(2*e.ry)-.5;
    split(TO_LINEAR[data[o]],TO_LINEAR[data[o+1]],TO_LINEAR[data[o+2]],px,0,1);const want=k=>sample(base[k],cw,ch,gu,gv)+sample(planes[k],w,h,mu,mv),light=q*(want(0)-px[0]);
    for(let c=0;c<3;c++){const value=(TO_LINEAR[data[o+c]]+EPS)*2**(light+q*(want(c+1)-px[c+1]))-EPS;data[o+c]=value>=1?255:value<=0?0:TO_SRGB[Math.round(value*ENCODE_STEPS)];}changed++;
   }
  }
  return changed;
 }
 // v237 — a face blurred by its own movement: how the model's picture differs from the blurred one, inside the person's
 // outline (matte: m × m bytes over the 512 frame). The slow part of the difference is light, not detail, and is left out; the
 // rest stays within the tones found around each point (plus a little), so nothing is drawn that the photo has no hint of.
 function outline(matte,n){
  const m=Math.round(Math.sqrt(matte.length)),out=new Float32Array(n*n),edge=n*.14;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)out[y*n+x]=smooth(.12,.5,sample(matte,m,m,(x+.5)*m/n-.5,(y+.5)*m/n-.5)/255)*smooth(0,edge,Math.min(x+.5,y+.5,n-x-.5,n-y-.5));
  return out;
 }
 function extreme(p,w,h,r,sign){
  const t=new Float32Array(w*h),out=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=-Infinity;for(let i=Math.max(0,x-r);i<=Math.min(w-1,x+r);i++){const v=sign*p[y*w+i];if(v>m)m=v;}t[y*w+x]=m;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=-Infinity;for(let i=Math.max(0,y-r);i<=Math.min(h-1,y+r);i++){const v=t[i*w+x];if(v>m)m=v;}out[y*w+x]=sign*m;}
  return out;
 }
 function redraw(output,input,face){
  const N=SIZE*SIZE;if(!output||output.length!==3*N||!input||input.length!==3*N)throw Error('Kết quả AI chưa đúng kích thước.');
  const M=outline(face.matte,SIZE),lg=logLuma(output),was=logLuma(input),d=new Float32Array(N);for(let i=0;i<N;i++)d[i]=lg[i]-was[i];
  const drift=maskedBase(d,M,SIZE,SIZE,26),calm=blur(was,SIZE,SIZE,2),r=14,lo=blur(extreme(calm,SIZE,SIZE,r,-1),SIZE,SIZE,4),hi=blur(extreme(calm,SIZE,SIZE,r,1),SIZE,SIZE,4),hp=new Float32Array(N);
  for(let i=0;i<N;i++)hp[i]=clamp(clamp(lg[i]-drift[i],lo[i]-.5,hi[i]+.35)-was[i],-1.5,1.5)*M[i];
  const corr=correlation(blur(lg,SIZE,SIZE,12),blur(was,SIZE,SIZE,12),mask(face.oval,SIZE)),n=Math.round(clamp(face.n,96,SIZE)),small=resize(n<SIZE?blur(hp,SIZE,SIZE,.5*SIZE/n):hp,SIZE,n);let peak=0;for(const v of small)peak=Math.max(peak,Math.abs(v));
  const q=Math.max(peak,1/64)/127,map=new Int8Array(n*n);for(let i=0;i<map.length;i++)map[i]=Math.round(clamp(small[i]/q,-127,127));
  return{n,q,map,corr,cover:Uint8Array.from(resize(blur(M,SIZE,SIZE,3),SIZE,COVER),v=>Math.round(255*clamp(v,0,1)))};
 }
 const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 function toBase64(bytes){
  const u=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);let out='';
  for(let i=0;i<u.length;i+=3){const a=u[i],b=u[i+1],c=u[i+2],n=(a<<16)|((b||0)<<8)|(c||0);out+=B64[n>>18&63]+B64[n>>12&63]+(i+1<u.length?B64[n>>6&63]:'=')+(i+2<u.length?B64[n&63]:'=');}
  return out;
 }
 const LOOKUP=new Int16Array(128).fill(-1);for(let i=0;i<64;i++)LOOKUP[B64.charCodeAt(i)]=i;
 function fromBase64(text,length){
  if(typeof text!=='string'||text.length!==Math.ceil(length/3)*4)throw Error('Bản đồ nét mặt bị hỏng.');const out=new Uint8Array(length);
  for(let i=0,o=0;i<text.length;i+=4){const v=[0,1,2,3].map(k=>{const c=text.charCodeAt(i+k);return c===61?0:c<128?LOOKUP[c]:-1;});if(v.some(x=>x<0))throw Error('Bản đồ nét mặt bị hỏng.');const n=v[0]<<18|v[1]<<12|v[2]<<6|v[3];for(const s of [16,8,0])if(o<length)out[o++]=n>>s&255;}
  return new Int8Array(out.buffer);
 }
 const defaults={rayFaceAI:null,rayFaceAIAmount:1};
 const eyesOk=list=>Array.isArray(list)&&list.length<=2&&list.every(e=>Array.isArray(e?.at)&&e.at.length===4&&e.at.every(v=>finite(v)&&v>0&&v<SIZE)&&e.at[2]>=20&&e.at[2]<=60&&e.at[3]>=16&&e.at[3]<=40&&Array.isArray(e.size)&&e.size.length===2&&e.size.every(v=>Number.isInteger(v)&&v>=8&&v<=120)&&finite(e.sure)&&e.sure>=0&&e.sure<=1&&typeof e.map==='string');
 function eyeData(e){const [w,h]=e.size,n=w*h,raw=fromBase64(e.map,EYE.planes*n);return{cx:e.at[0],cy:e.at[1],rx:e.at[2],ry:e.at[3],size:[w,h],sure:e.sure,planes:Float32Array.from(raw,(v,i)=>i<n?straighten(v/127,-EYE.dark):v/127*EYE.tint)};}
 function validate(desc){
  if(!desc||typeof desc!=='object'||!Object.hasOwn(SIGMAS,desc.version)||desc.model!==MODEL)throw Error('Lớp nét mặt AI chưa đúng phiên bản.');
  const src=desc.source;if(!src||!Number.isInteger(src.width)||!Number.isInteger(src.height)||src.width<2||src.height<2||src.width>20000||src.height>20000)throw Error('Lớp nét mặt AI thiếu kích thước ảnh.');
  if(desc.geometry!==undefined&&(typeof desc.geometry!=='string'||desc.geometry.length>400))throw Error('Lớp nét mặt AI chưa đúng khung ảnh.');
  if(typeof desc.id!=='string'||!desc.id||desc.id.length>240||!Array.isArray(desc.faces)||!desc.faces.length||desc.faces.length>MAX_FACES)throw Error('Lớp nét mặt AI chưa có khuôn mặt hợp lệ.');
  const faces=desc.faces.map(f=>{
   const t=Array.isArray(f?.t)&&f.t.length===4&&f.t.every(finite)?{a:f.t[0],b:f.t[1],tx:f.t[2],ty:f.t[3]}:null,scale=t?Math.hypot(t.a,t.b):0;
   if(!t||!(scale>.02&&scale<64)||!Number.isInteger(f.n)||f.n<96||f.n>SIZE||!finite(f.q)||f.q<=0||f.q>.1||!finite(f.weight)||f.weight<0||f.weight>1||!Array.isArray(f.oval)||f.eyes!==undefined&&!eyesOk(f.eyes)||f.oval.length!==OVAL.length||f.oval.some(p=>!Array.isArray(p)||p.length!==2||!p.every(v=>finite(v)&&v>-SIZE&&v<2*SIZE))||desc.version>=3&&f.cover===undefined&&!(finite(f.boost)&&f.boost>=.5&&f.boost<=1.5)||f.cover!==undefined&&desc.version!==REDRAW)throw Error('Khuôn mặt trong lớp nét AI chưa hợp lệ.');
   return{t,scale,n:f.n,q:f.q,weight:f.weight,boost:desc.version>=3?f.boost??1:BOOST[desc.version],...(f.cover!==undefined?{cover:Uint8Array.from(fromBase64(f.cover,COVER*COVER),v=>v&255)}:{}),oval:f.oval.map(p=>[p[0],p[1]]),map:fromBase64(f.map,f.n*f.n),floor:f.eyes!==undefined,...(f.eyes?.length?{eyes:f.eyes.map(eyeData)}:{})};
  });
  return{id:desc.id,version:desc.version,sigma:SIGMAS[desc.version],flip:desc.flip===true,source:{width:src.width,height:src.height},faces};
 }
 // v3: the photo was turned, mirrored or cropped after the run → the same faces on the photo as it is now.
 // made, now: {width,height,matrix} (original photo → photo then / now). null when the two do not fit.
 function moved(desc,made,now){
  const ok=s=>s&&s.width>1&&s.height>1&&Array.isArray(s.matrix)&&s.matrix.length===6&&s.matrix.every(finite);if(!(desc?.version>=3)||!ok(made)||!ok(now))return null;
  const m=made.matrix,q=now.matrix,det=q[0]*q[3]-q[1]*q[2];if(!(Math.abs(det)>1e-9))return null;
  const i=[q[3]/det,-q[1]/det,-q[2]/det,q[0]/det,(q[2]*q[5]-q[3]*q[4])/det,(q[1]*q[4]-q[0]*q[5])/det],mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
  let k=mul(m,i);const flip=k[0]*k[3]-k[1]*k[2]<0;if(flip)k=mul(k,[-1,0,0,1,now.width,0]);const size=Math.hypot(k[0],k[1]);if(!(size>.01)||Math.hypot(k[0]-k[3],k[1]+k[2])>.02*size)return null;
  return{...desc,id:desc.id+'~'+now.matrix.map(v=>+v.toFixed(4)).join()+'~'+now.width+'x'+now.height,flip,source:{width:now.width,height:now.height},faces:desc.faces.map(f=>{const [a,b,x,y]=f.t;return{...f,t:[a*k[0]-b*k[1],b*k[0]+a*k[1],a*k[4]-b*k[5]+x,b*k[4]+a*k[5]+y]};})};
 }
 // Cache decoded faces; descriptors are immutable once made (a new run makes a new id).
 const decoded=new Map(),planes=new Map();
 function prepared(desc){
  const key=desc?.id+'|'+(desc?.faces?.length||0);let value=decoded.get(key);
  if(!value||value.desc!==desc){value={desc,data:validate(desc)};decoded.set(key,value);while(decoded.size>6)decoded.delete(decoded.keys().next().value);}
  return value.data;
 }
 function planesFor(id,index,face,sigma){
  const key=id+'|'+index+'|'+Math.round(sigma*20);let value=planes.get(key);
  if(!value){const raw=new Float32Array(face.n*face.n);for(let i=0;i<raw.length;i++)raw[i]=face.map[i]*face.q;value={detail:sigma>.05?blur(raw,face.n,face.n,sigma):raw,mask:face.cover?null:mask(face.oval,face.n)};planes.set(key,value);while(planes.size>12)planes.delete(planes.keys().next().value);}
  return value;
 }
 function active(p){return!!p?.rayFaceAI&&Number(p.rayFaceAIAmount??1)>0;}
 // Render-space boxes of every face (with blur padding); null when the descriptor does not fit this frame.
 function regions(desc,width,height){
  const d=prepared(desc),sx=width/d.source.width,sy=height/d.source.height;if(Math.abs(sx-sy)>Math.max(sx,sy)*.02)return null;
  return d.faces.map(face=>{
   const corners=[[0,0],[SIZE,0],[0,SIZE],[SIZE,SIZE]].map(([u,v])=>{const p=inverse(face.t,u,v);return d.flip?[d.source.width-p[0],p[1]]:p;}),sigma=d.sigma*sx/face.scale,pad=Math.ceil(sigma*3)+2;
   const x0=Math.max(0,Math.floor(Math.min(...corners.map(c=>c[0]))*sx)-pad),y0=Math.max(0,Math.floor(Math.min(...corners.map(c=>c[1]))*sy)-pad),x1=Math.min(width,Math.ceil(Math.max(...corners.map(c=>c[0]))*sx)+pad),y1=Math.min(height,Math.ceil(Math.max(...corners.map(c=>c[1]))*sy)+pad);
   return x1>x0&&y1>y0?{x:x0,y:y0,width:x1-x0,height:y1-y0,sigma,sx,sy}:null;
  });
 }
 // image: {data,width,height} of the region at (x0,y0) in a frame of frameW × frameH; pixels change in place.
 function render(image,desc,{amount=1,frameWidth,frameHeight,x0=0,y0=0}={}){
  amount=clamp(Number(amount),0,1);if(!(amount>0))return 0;
  const d=prepared(desc),W=frameWidth??image.width,H=frameHeight??image.height,boxes=regions(desc,W,H);if(!boxes)return 0;let changed=0;
  for(let f=0;f<d.faces.length;f++){
   const face=d.faces[f],box=boxes[f];if(!box||!(face.weight>0)||box.sigma<.45)continue;
   const rx0=Math.max(box.x,x0),ry0=Math.max(box.y,y0),rx1=Math.min(box.x+box.width,x0+image.width),ry1=Math.min(box.y+box.height,y0+image.height),w=rx1-rx0,h=ry1-ry0;if(w<2||h<2)continue;
   if(face.cover){
    const data=image.data,stride=image.width,per=face.n/SIZE*face.scale/box.sx,g=planesFor(d.id,f,face,per>1?.5*per:0).detail,k=face.n/SIZE,strength=amount*face.weight;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const X=d.flip?d.source.width-(rx0+x+.5)/box.sx:(rx0+x+.5)/box.sx,Y=(ry0+y+.5)/box.sy,[u,v]=forward(face.t,X,Y);if(u<0||v<0||u>SIZE||v>SIZE)continue;
     let delta=strength*sample(g,face.n,face.n,u*k-.5,v*k-.5);if(Math.abs(delta)<2e-3)continue;const i=((ry0-y0+y)*stride+(rx0-x0+x))*4;
     if(delta>0){const L=Math.log2(.2126*TO_LINEAR[data[i]]+.7152*TO_LINEAR[data[i+1]]+.0722*TO_LINEAR[data[i+2]]+EPS);delta=shoulder(L,L+delta)-L;}
     const gainValue=2**delta;for(let c=0;c<3;c++){const value=TO_LINEAR[data[i+c]]*gainValue;data[i+c]=value>=1?255:TO_SRGB[Math.round(value*ENCODE_STEPS)];}changed++;
    }
    if(face.eyes)changed+=drawEyes(image,d,face,box,amount,x0,y0);
    continue;
   }
   const L=new Float32Array(w*h),data=image.data,stride=image.width;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((ry0-y0+y)*stride+(rx0-x0+x))*4;L[y*w+x]=Math.log2(.2126*TO_LINEAR[data[i]]+.7152*TO_LINEAR[data[i+1]]+.0722*TO_LINEAR[data[i+2]]+EPS);}
   const mapPerPixel=face.n/SIZE*face.scale/box.sx,{detail:g,mask:m}=planesFor(d.id,f,face,mapPerPixel>1?.5*mapPerPixel:0),k=face.n/SIZE,strength=amount*face.weight;
   const MU=new Float64Array(w*h),MV=new Float64Array(w*h),M=new Float64Array(w*h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=y*w+x,X=d.flip?d.source.width-(rx0+x+.5)/box.sx:(rx0+x+.5)/box.sx,Y=(ry0+y+.5)/box.sy,[u,v]=forward(face.t,X,Y);if(u<0||v<0||u>SIZE||v>SIZE)continue;MU[j]=u*k-.5;MV[j]=v*k-.5;M[j]=sample(m,face.n,face.n,MU[j],MV[j]);}
   const base=d.version===1?blur(L,w,h,box.sigma):maskedBase(L,M,w,h,box.sigma),boost=face.boost,soft=d.version===3;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=y*w+x,weight=M[j];if(weight<.002)continue;const mu=MU[j],mv=MV[j];
    let delta=clamp(strength*weight*(boost*sample(g,face.n,face.n,mu,mv)-(L[j]-base[j])),-2.5,2.5);if(soft&&delta>0)delta=shoulder(L[j],L[j]+delta)-L[j];
    // v261: at −1,5 stops the map is at its floor and only says "at least this dark": a strand of hair over the brow stays as dark as it is.
    if(face.floor&&delta>0)delta*=1-smooth(1.2,1.48,-sample(g,face.n,face.n,mu,mv));if(Math.abs(delta)<1e-4)continue;
    const gainValue=2**delta,i=((ry0-y0+y)*stride+(rx0-x0+x))*4;
    for(let c=0;c<3;c++){const value=TO_LINEAR[data[i+c]]*gainValue;data[i+c]=value>=1?255:TO_SRGB[Math.round(value*ENCODE_STEPS)];}
    changed++;
   }
   if(face.eyes)changed+=drawEyes(image,d,face,box,amount,x0,y0);
  }
  return changed;
 }
 // v237: "Làm nét người" sharpens the same face on the photo itself; where this layer redraws it, the photo's own pixels go
 // back (before = the strip as it was), or the same edge would be sharpened twice. Hide this layer and that work shows again.
 function giveBack(image,before,desc,{amount=1,frameWidth=image.width,frameHeight=image.height,x0=0,y0=0}={}){
  amount=clamp(Number(amount),0,1);if(!(amount>0))return 0;const d=prepared(desc),boxes=regions(desc,frameWidth,frameHeight);if(!boxes)return 0;let changed=0;const data=image.data;
  d.faces.forEach((face,f)=>{const box=boxes[f];if(!face.cover||!box)return;const ax=Math.max(box.x,x0),ay=Math.max(box.y,y0),bx=Math.min(box.x+box.width,x0+image.width),by=Math.min(box.y+box.height,y0+image.height);
   for(let y=ay;y<by;y++)for(let x=ax;x<bx;x++){const X=(x+.5)/box.sx,[u,v]=forward(face.t,d.flip?d.source.width-X:X,(y+.5)/box.sy);if(u<0||v<0||u>SIZE||v>SIZE)continue;
    const m=amount*face.weight*sample(face.cover,COVER,COVER,u*COVER/SIZE-.5,v*COVER/SIZE-.5)/255;if(m<.004)continue;const i=((y-y0)*image.width+x-x0)*4;for(let c=0;c<3;c++)data[i+c]=Math.round(data[i+c]+(before[i+c]-data[i+c])*m);changed++;}});
  return changed;
 }
 // v208: is this face (square crop, any size ≥ 64, normally 256) out of focus or shaken? 0 = sharp enough … 1 = clearly blurred.
 // Ratio of fine to middle and middle to coarse luminance detail inside the oval; exposure and contrast cancel out.
 function softness(image){
  const w=image.width,h=image.height,n=w*h,d=image.data,Y=new Float32Array(n),u=w/256;for(let i=0;i<n;i++)Y[i]=.2126*d[i*4]+.7152*d[i*4+1]+.0722*d[i*4+2];
  const a=blur(Y,w,h,1.2*u),b=blur(Y,w,h,4*u),c=blur(Y,w,h,12*u);let e1=0,e2=0,e3=0;
  for(let y=Math.round(20*u);y<h-20*u;y++)for(let x=Math.round(40*u);x<w-40*u;x++){const i=y*w+x;e1+=(Y[i]-a[i])**2;e2+=(a[i]-b[i])**2;e3+=(b[i]-c[i])**2;}
  if(!(e3/n>.05))return 0;const fine=Math.sqrt(e1/Math.max(1e-6,e2)),mid=Math.sqrt(e2/e3),t=v=>Math.max(0,Math.min(1,v));
  return Math.min(t((.36-fine)/.06),t((.47-mid)/.05));
 }
 return{VERSION,REDRAW,COVER,EYE,eyePatches,redraw,giveBack,SIZE,boostFor,moved,softness,SIGMA,SIGMAS,MAX_FACES,MODEL,TEMPLATE,OVAL,defaults,fivePoints,similarity,forward,inverse,plan,gain,tensor,logLuma,blur,mask,detail,toBase64,fromBase64,validate,active,regions,render};
});
