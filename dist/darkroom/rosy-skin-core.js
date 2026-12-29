/* RAY "Da hồng hào" (v236): trả sắc hồng tự nhiên cho da sau khi cứu sáng hoặc lên màu.
   - Da được kéo lên từ vùng tối thường bệch: xám, nâu hoặc cam loang vì vùng tối gần như không còn màu thật. Ở đây chỉ
     MÀU của da đổi theo mảng lớn. Độ sáng đi theo một đường cong trơn duy nhất: đen, tối và sáng đứng yên, phần da xỉn ở
     giữa trong lên một chút, nên mắt, mũi, môi, nếp da và khối mặt giữ nguyên và hiện rõ hơn.
   - Màu da đo theo mảng lớn rồi dời về sắc hồng đào khỏe; phần khác nhau giữa các điểm gần nhau (môi đỏ hơn, tròng mắt
     trắng hơn, nốt ruồi) được giữ nguyên, nên da hết loang màu mà không bệt. Má, chóp mũi, cằm hồng hơn một chút.
   - Vùng da lấy từ nhận diện dùng chung của RAY, bám vào mép thật của ảnh; áo, tóc, ghế, nền không đổi.
   - Ảnh đen trắng, sepia: không thêm màu. Mức 0: không đọc, không đổi điểm ảnh nào.
   Không dùng DOM; chạy được trong trang và Node. */
(function(root,factory){const node=typeof module==='object'&&module.exports,api=factory(node?require('./skin-tone-core.js'):root.RaySkinToneCore);if(node)module.exports=api;else root.RayRosySkinCore=api;})(typeof globalThis!=='undefined'?globalThis:this,Skin=>{
 'use strict';
 const VERSION=1,GRID=320,GUIDE=640,DEG=Math.PI/180,DEFAULT=.7,defaults={rosySkin:0};
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 // Healthy skin in soft daylight: a warm rosy hue, richer than the washed-out shadow it came from; cheeks redder and fuller.
 // The brighter the skin, the paler its pink (measured on healthy skin from deep to fair): the same richness at every
 // lightness would turn fair skin orange. richness(L) = share of RATIO at that lightness.
 // GLOW: how much lightness a dull mid tone of the skin gains at most; dark features and bright skin stay, so features stand out more.
 const HUE=42,FAIR_HUE=35,RATIO=.14,BLUSH=[.032,0],GLOW=.05;
 const TONES=new Float32Array(1026);{for(let i=0;i<=512;i++){const L=i/512,k=Math.max(.25,1-1.6*Math.max(0,L-.58)),h=(HUE+(FAIR_HUE-HUE)*smooth(.6,.85,L))*DEG;TONES[i*2]=RATIO*k*Math.cos(h);TONES[i*2+1]=RATIO*k*Math.sin(h);}}
 const toneAt=L=>Math.min(512,Math.max(0,Math.round(L*512)))*2;
 const LIN=new Float32Array(256);for(let i=0;i<256;i++){const s=i/255;LIN[i]=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}
 const STEPS=4096,SRGB=new Float32Array(STEPS+2);for(let i=0;i<=STEPS+1;i++){const v=Math.min(1,i/STEPS);SRGB[i]=255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055);}
 const encode=v=>{const x=clamp(v)*STEPS,i=x|0;return SRGB[i]+(SRGB[i+1]-SRGB[i])*(x-i);};
 const amountOf=p=>clamp(Number(p?.rosySkin)||0),active=p=>amountOf(p)>.001;

 function boxPass(src,dst,w,h,r,horizontal){
  const span=2*r+1;
  if(horizontal)for(let y=0;y<h;y++){const o=y*w;let s=0;for(let k=-r;k<=r;k++)s+=src[o+clamp(k,0,w-1)];for(let x=0;x<w;x++){dst[o+x]=s/span;s+=src[o+Math.min(w-1,x+r+1)]-src[o+Math.max(0,x-r)];}}
  else for(let x=0;x<w;x++){let s=0;for(let k=-r;k<=r;k++)s+=src[clamp(k,0,h-1)*w+x];for(let y=0;y<h;y++){dst[y*w+x]=s/span;s+=src[Math.min(h-1,y+r+1)*w+x]-src[Math.max(0,y-r)*w+x];}}
 }
 const box=(p,w,h,r)=>{const t=new Float32Array(p.length),o=new Float32Array(p.length);boxPass(p,t,w,h,r,true);boxPass(t,o,w,h,r,false);return o;};
 function blur(p,w,h,sigma){const r=Math.max(1,Math.round(Math.sqrt(sigma*sigma+.25)-.5));let a=p;for(let k=0;k<3;k++)a=box(a,w,h,r);return a;}
 function plane(data,W,H,w,h){
  const out=new Float32Array(w*h);if(data?.length!==W*H)return out;
  for(let y=0;y<h;y++){const y0=Math.min(H-1,Math.floor(y*H/h)),y1=Math.max(y0+1,Math.floor((y+1)*H/h));for(let x=0;x<w;x++){const x0=Math.min(W-1,Math.floor(x*W/w)),x1=Math.max(x0+1,Math.floor((x+1)*W/w));let s=0,n=0;for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){s+=data[yy*W+xx];n++;}out[y*w+x]=s/n/255;}}
  return out;
 }
 function colours(image,w,h){
  const {width:W,height:H,data:d}=image,o=[0,1,2].map(()=>new Float32Array(w*h));
  for(let y=0;y<h;y++){const y0=Math.min(H-1,Math.floor(y*H/h)),y1=Math.max(y0+1,Math.min(H,Math.floor((y+1)*H/h)));for(let x=0;x<w;x++){const x0=Math.min(W-1,Math.floor(x*W/w)),x1=Math.max(x0+1,Math.min(W,Math.floor((x+1)*W/w)));let r=0,g=0,b=0,n=0;for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){const i=(yy*W+xx)*4;r+=LIN[d[i]];g+=LIN[d[i+1]];b+=LIN[d[i+2]];n++;}const j=y*w+x;o[0][j]=r/n;o[1][j]=g/n;o[2][j]=b/n;}}
  return o;
 }
 // Colour guided filter: a(3)+b per grid point, so that a·rgb+b follows the photo's own edge of the skin.
 function follow(rgb,p,w,h,r,eps){
  const n=w*h,[R,G,B]=rgb,mul=(a,b)=>{const o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=a[i]*b[i];return box(o,w,h,r);},mR=box(R,w,h,r),mG=box(G,w,h,r),mB=box(B,w,h,r),mp=box(p,w,h,r),rr=mul(R,R),rg=mul(R,G),rb=mul(R,B),gg=mul(G,G),gb=mul(G,B),bb=mul(B,B),rp=mul(R,p),gp=mul(G,p),bp=mul(B,p),o=[0,1,2,3].map(()=>new Float32Array(n));
  for(let i=0;i<n;i++){
   const a=rr[i]-mR[i]*mR[i]+eps,b=rg[i]-mR[i]*mG[i],c=rb[i]-mR[i]*mB[i],e=gg[i]-mG[i]*mG[i]+eps,f=gb[i]-mG[i]*mB[i],k=bb[i]-mB[i]*mB[i]+eps,x=rp[i]-mR[i]*mp[i],y=gp[i]-mG[i]*mp[i],z=bp[i]-mB[i]*mp[i];
   const A=e*k-f*f,C=c*f-b*k,D=b*f-c*e,det=a*A+b*C+c*D||1e-12,E=a*k-c*c,F=b*c-a*f,Q=a*e-b*b;
   o[0][i]=(A*x+C*y+D*z)/det;o[1][i]=(C*x+E*y+F*z)/det;o[2][i]=(D*x+F*y+Q*z)/det;o[3][i]=mp[i]-o[0][i]*mR[i]-o[1][i]*mG[i]-o[2][i]*mB[i];
  }
  return o.map(v=>box(v,w,h,r));
 }
 // Cheeks, tip of the nose and chin of a face, as soft discs {x,y,r,k} in frame units (r in parts of the frame's width).
 function blushOf(points,aspect){
  const list=Array.isArray(points)?points.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)):[];if(list.length<4)return[];
  const xs=list.map(p=>p.x),ys=list.map(p=>p.y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),wide=Math.max(x1-x0,(y1-y0)/aspect*.7);
  if(points.length>=455){const at=(i,r,k)=>({x:points[i].x,y:points[i].y,r:r*wide,k});return[at(50,.2,1),at(280,.2,1),at(4,.11,.6),at(152,.13,.35)].filter(q=>Number.isFinite(q.x)&&Number.isFinite(q.y));}
  const cx=(x0+x1)/2,cy=(y0+y1)/2;return[{x:cx-.25*(x1-x0),y:cy+.1*(y1-y0),r:.2*wide,k:1},{x:cx+.25*(x1-x0),y:cy+.1*(y1-y0),r:.2*wide,k:1}];
 }
 // Inside a face, away from lips and eyes, a red or orange patch is light thrown on the skin (red seats, a neon sign).
 const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109],LIPS=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185],EYES=[[33,133,159,145],[263,362,386,374]];
 function faceMask(faces,w,h){
  const out=new Float32Array(w*h);let any=false;
  for(const f of faces||[]){
   if(!(f?.length>=455))continue;const at=i=>[f[i]?.x*w,f[i]?.y*h],oval=OVAL.map(at),lips=LIPS.map(at);if(![...oval,...lips].every(q=>Number.isFinite(q[0])&&Number.isFinite(q[1])))continue;any=true;
   const fill=(poly,v)=>{const ys=poly.map(q=>q[1]);for(let y=Math.max(0,Math.floor(Math.min(...ys)));y<=Math.min(h-1,Math.ceil(Math.max(...ys)));y++){const c=y+.5,xs=[];for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>c)!==(b[1]>c))xs.push(a[0]+(c-a[1])/(b[1]-a[1])*(b[0]-a[0]));}xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.max(0,Math.round(xs[k]));x<Math.min(w,Math.round(xs[k+1]));x++)out[y*w+x]=v;}};
   const grow=(poly,k)=>{const cx=poly.reduce((s,q)=>s+q[0],0)/poly.length,cy=poly.reduce((s,q)=>s+q[1],0)/poly.length;return poly.map(q=>[cx+(q[0]-cx)*k,cy+(q[1]-cy)*k]);};
   fill(oval,1);fill(grow(lips,1.25),0);
   for(const e of EYES){const [a,b,c,d]=e.map(at),cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2,rx=Math.hypot(a[0]-b[0],a[1]-b[1])*.8,ry=Math.max(rx*.75,Math.hypot(c[0]-d[0],c[1]-d[1]));fill(Array.from({length:16},(_,k)=>[cx+rx*Math.cos(k*Math.PI/8),cy+ry*Math.sin(k*Math.PI/8)]),0);}
  }
  return any?blur(out,w,h,.8):null;
 }
 // What is known about the skin of this frame. frame: RGBA of the picture as it is now (a small copy is enough);
 // maps: {width,height,skin,foreground,hair} 0–255. null when there is no skin, or no colour in the picture at all.
 function measure(frame,maps,faces=[]){
  const W=maps?.width,H=maps?.height;if(!(W>1&&H>1)||maps.skin?.length!==W*H||!(frame?.width>1&&frame?.height>1))return null;
  const k=Math.min(1,GRID/Math.max(frame.width,frame.height)),w=Math.max(2,Math.round(frame.width*k)),h=Math.max(2,Math.round(frame.height*k)),n=w*h,D=Math.max(w,h);
  const S=plane(maps.skin,W,H,w,h),fg=maps.foreground?.length===W*H?plane(maps.foreground,W,H,w,h):null,hair=maps.hair?.length===W*H?plane(maps.hair,W,H,w,h):null,rgb=colours(frame,w,h);
  let area=0,colour=0;const L=new Float32Array(n),ra=new Float32Array(n),rb=new Float32Array(n),sure=new Float32Array(n);
  for(let i=0;i<n;i++){
   S[i]=smooth(.2,.7,S[i])*(fg?smooth(.1,.5,fg[i]):1)*(hair?1-.8*smooth(.45,.9,hair[i]):1);area+=S[i];
   const q=Skin.toLab(rgb[0][i],rgb[1][i],rgb[2][i]);L[i]=q[0];const l=Math.max(.06,q[0]);ra[i]=q[1]/l;rb[i]=q[2]/l;colour+=Math.hypot(q[1],q[2]);
   // Judge the skin's colour where it can be seen: not in black, not in a burnt highlight.
   sure[i]=S[i]*S[i]*smooth(.12,.3,q[0])*(1-.8*smooth(.9,.98,q[0]))+1e-6*S[i];
  }
  if(area<n*.0004)return null;
  // A black-and-white or one-tone (sepia) picture has one hue everywhere, or none: there is no skin colour to give back.
  let ma=0,mb=0;for(let i=0;i<n;i++){ma+=ra[i];mb+=rb[i];}ma/=n;mb/=n;let spread=0;for(let i=0;i<n;i++)spread+=Math.hypot(ra[i]-ma,rb[i]-mb);spread/=n;
  const alive=smooth(.006,.014,spread);if(alive<.02)return null;
  const size=(faces||[]).map(f=>{const p=(Array.isArray(f)?f:[]).filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y));if(p.length<4)return 0;const xs=p.map(q=>q.x*w),ys=p.map(q=>q.y*h);return Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));}).filter(Boolean),face=size.length?Math.max(...size):Math.sqrt(area);
  // Colour of the skin area by area: patches of orange, grey or mauve larger than a feature are the light's, not the skin's.
  const sigma=clamp(.09*face,1.2,.03*D),mean=(v,s)=>{const t=new Float32Array(n);for(let i=0;i<n;i++)t[i]=v[i]*sure[i];const a=blur(t,w,h,s),b=blur(sure,w,h,s);return[a,b];};
  const layer=v=>{const out=new Float32Array(n);let s=0,c=0;for(let i=0;i<n;i++){s+=v[i]*sure[i];c+=sure[i];}out.fill(s/Math.max(1e-9,c));for(const q of [8*sigma,3*sigma,sigma]){const [a,b]=mean(v,q);for(let i=0;i<n;i++){const u=smooth(.01,.2,b[i]);out[i]+=(a[i]/Math.max(1e-7,b[i])-out[i])*u;}}return out;};
  const lowA=layer(ra),lowB=layer(rb),blush=new Float32Array(n),aspect=w/h;
  for(const f of faces||[])for(const q of blushOf(f,aspect)){const rx=q.r*w*1.6,X0=Math.max(0,Math.floor(q.x*w-2*rx)),X1=Math.min(w-1,Math.ceil(q.x*w+2*rx)),Y0=Math.max(0,Math.floor(q.y*h-2*rx)),Y1=Math.min(h-1,Math.ceil(q.y*h+2*rx));for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++){const u=(x+.5-q.x*w)/rx,v=(y+.5-q.y*h)/rx,g=q.k*Math.exp(-1.6*(u*u+v*v)),i=y*w+x;if(g>blush[i])blush[i]=g;}}
  let sl=0,sc=0;for(let i=0;i<n;i++){sl+=L[i]*sure[i];sc+=sure[i];}const level=sl/Math.max(1e-9,sc);
  const display=rgb.map(p=>{const o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=encode(p[i])/255;return o;}),wide=blur(S,w,h,Math.max(1,.006*D)),keep=wide.map(v=>smooth(.03,.3,v));
  return{version:VERSION,width:w,height:h,skin:S,keep,coef:follow(display,S,w,h,Math.max(2,Math.round(.01*D)),.0012),lowA,lowB,blush,inner:faceMask(faces,w,h),alive,level:+level.toFixed(4)};
 }
 // Reads a grid along one row of an image that is the box [x0,y0] of a W×H frame.
 function tap(p,w,h,FW,FH,x1,y1,W){
  const X=new Int32Array(W),F=new Float32Array(W);for(let x=0;x<W;x++){const u=clamp((x+x1+.5)*w/FW-.5,0,w-1),x0=Math.min(w-2,Math.floor(u));X[x]=x0;F[x]=u-x0;}
  const row=new Float32Array(w);return(y,out)=>{const v=clamp((y+y1+.5)*h/FH-.5,0,h-1),y0=Math.min(h-2,Math.floor(v)),f=v-y0,o=y0*w;for(let x=0;x<w;x++)row[x]=p[o+x]+(p[o+x+w]-p[o+x])*f;for(let x=0;x<W;x++){const i=X[x];out[x]=row[i]+(row[i+1]-row[i])*F[x];}};
 }
 // The box of a W×H frame that holds all the skin of the plan: [x0,y0,x1,y1].
 function bounds(plan,W,H){
  const {width:w,height:h,keep}=plan;let a=w,b=h,c=-1,d=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(keep[y*w+x]>=.01){if(x<a)a=x;if(x>c)c=x;if(y<b)b=y;if(y>d)d=y;}
  return c<0?null:[Math.max(0,Math.floor((a-1)*W/w)),Math.max(0,Math.floor((b-1)*H/h)),Math.min(W,Math.ceil((c+2)*W/w)),Math.min(H,Math.ceil((d+2)*H/h))];
 }
 // Paints the plan on RGBA bytes in place; amount 0–1. The image may be a box [x0,y0] of the frame. Returns how many pixels changed.
 function render(image,plan,{amount=DEFAULT,x0:X0=0,y0:Y0=0,frameWidth,frameHeight}={}){
  amount=clamp(Number(amount)||0);const W=image?.width,H=image?.height,d=image?.data;if(!plan||!(amount>.001)||!(W>1&&H>1)||!d)return 0;
  const {width:w,height:h}=plan,grids={keep:plan.keep,skin:plan.skin,a:plan.lowA,b:plan.lowB,blush:plan.blush,c0:plan.coef[0],c1:plan.coef[1],c2:plan.coef[2],c3:plan.coef[3],...(plan.inner?{inner:plan.inner}:null)},q={},taps=Object.entries(grids).map(([k,p])=>{q[k]=new Float32Array(W);return[k,tap(p,w,h,frameWidth||W,frameHeight||H,X0,Y0,W)];});
  const s=amount*plan.alive,glow=GLOW*(1-smooth(.62,.8,plan.level));let changed=0;
  const keepRow=taps.find(([k])=>k==='keep')[1];
  for(let y=0;y<H;y++){
   keepRow(y,q.keep);let x0=0,x1=W-1;while(x0<W&&q.keep[x0]<.01)x0++;if(x0>=W)continue;while(q.keep[x1]<.01)x1--;
   for(const [k,t]of taps)if(k!=='keep')t(y,q[k]);
   for(let x=x0;x<=x1;x++){
    const i=(y*W+x)*4;if(q.keep[x]<.01||!d[i+3])continue;
    // The recognition says where; the photo's own edge says where exactly.
    const edge=smooth(.12,.7,(q.c0[x]*d[i]+q.c1[x]*d[i+1]+q.c2[x]*d[i+2])/255+q.c3[x]),own=Math.max(edge*q.keep[x],smooth(.8,1,q.skin[x]));if(own<.01)continue;
    // OKLab written out (v256): skin-tone-core's toLab/fromLab return a new array each, hundreds of MB of them on a full-size photo.
    const lr=LIN[d[i]],lg=LIN[d[i+1]],lb=LIN[d[i+2]],cl=Math.cbrt(.4122214708*lr+.5363325363*lg+.0514459929*lb),cm=Math.cbrt(.2119034982*lr+.6806995451*lg+.1073969566*lb),cs=Math.cbrt(.0883024619*lr+.2817188376*lg+.6299787005*lb);
    const L=.2104542553*cl+.7936177850*cm-.0040720468*cs,a=1.9779984951*cl-2.4285922050*cm+.4505937099*cs,b=.0259040371*cl+.7827717662*cm-.8086757660*cs;
    // Something of a very different colour lying on the skin (a strap, a ring, green leaves) is not skin; red lips stay red.
    const l=Math.max(.06,L),da=a/l-q.a[x],db=b/l-q.b[x],far=Math.hypot(da,db),patch=q.inner?q.inner[x]*smooth(.01,.04,da)*(1-smooth(.22,.32,far)):0,like=Math.max(1-smooth(.07,.16,far),patch),even=patch&&far>.03?patch*(1-(.03+(far-.03)*.2)/far):0,tone=smooth(.1,.3,L)*(1-.75*smooth(.88,.985,L)),m=s*own*like*tone;if(m<.004)continue;
    // One smooth curve for all skin: black and white stay where they are, the dull middle clears up.
    const t=q.blush[x],N=L+glow*m*smooth(.28,.58,L)*(1-smooth(.72,.95,L)),o=toneAt(N),tA=TONES[o],tB=TONES[o+1],pink=t*(tA*tA+tB*tB)/(RATIO*RATIO),nA=a*N/L+N*(tA+BLUSH[0]*pink-q.a[x]-even*da)*m,nB=b*N/L+N*(tB+BLUSH[1]*pink-q.b[x]-even*db)*m,l3=(N+.3963377774*nA+.2158037573*nB)**3,m3=(N-.1055613458*nA-.0638541728*nB)**3,s3=(N-.0894841775*nA-1.2914855480*nB)**3;
    let R=4.0767416621*l3-3.3077115913*m3+.2309699292*s3,G=-1.2684380046*l3+2.6097574011*m3-.3413193965*s3,B=-.0041960863*l3-.7034186147*m3+1.7076147010*s3;const top=Math.max(R,G,B);if(top>1||Math.min(R,G,B)<0){// out of range: towards grey at the same lightness, never a clipped channel
     const g=N*N*N,lo=Math.min(R,G,B),z=clamp(Math.min(top>1?(1-g)/Math.max(1e-6,top-g):1,lo<0?g/Math.max(1e-6,g-lo):1));R=g+(R-g)*z;G=g+(G-g)*z;B=g+(B-g)*z;}
    const dn=((52.9829189*((.06711056*(x+X0)+.00583715*(y+Y0))%1))%1);const r1=encode(R)+dn|0,g1=encode(G)+dn|0,b1=encode(B)+dn|0;
    if(r1!==d[i]||g1!==d[i+1]||b1!==d[i+2]){d[i]=r1;d[i+1]=g1;d[i+2]=b1;changed++;}
   }
  }
  return changed;
 }
 return{VERSION,GRID,GUIDE,DEFAULT,defaults,amountOf,active,measure,bounds,render};
});
