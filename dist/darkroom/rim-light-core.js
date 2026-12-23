/* RAY "Viền nắng" (v162): nắng ngược viền quanh người, như nắng chiều sau lưng chủ thể.
   - Vùng người/tóc dùng chung của RAY (RayVision, mô hình 256 px nên mép thô) được "bám" vào mép thật của ảnh bằng
     bộ lọc dẫn hướng màu (guided filter). Mép nào ảnh không có cạnh thật (ví dụ tay áo AI nhận thiếu một nửa) thì
     không có nắng: không còn viền giả giữa áo.
   - Mặt nạ sắc ở độ phân giải thật: mô hình tuyến tính của bộ lọc dẫn hướng áp lên chính điểm ảnh (fast guided
     upsampling), nên viền nằm đúng mép người và đúng từng sợi tóc, không thành dải mờ lơ lửng ngoài người.
   - Hai loại sáng như ảnh ngược nắng thật: một nét mảnh vàng nhạt ở mép (da, áo, tóc) và với tóc thêm một dải ấm
     màu hổ phách của nắng xuyên qua tóc, nhuốm màu tóc. Sáng bám theo sợi tóc (độ tương phản nhỏ của ảnh).
   - Hướng nắng: 0° = nắng từ trên/sau đầu; mép hướng về mặt trời sáng nhất, các mép khác chỉ có viền mỏng; phần
     dưới người ít nắng hơn. Khe hẹp (giữa tay và đầu) bị thân che nên tối.
   - Quầng sáng phim (halation) chỉ lan nhẹ ra nền ngay sát viền, không phủ lên người.
   - Nắng trên người (rayRimFill): nắng ấm phủ lên người, nhiều nhất ở mặt và nửa trên (da sáng hơn áo), theo mép thật.
   - Nắng phủ ảnh (rayRimHaze): cả ảnh ấm lên và có màn nắng mỏng lan từ phía mặt trời, nhẹ hơn trên người.
   - Ánh sáng cộng tuyến tính rồi cuộn vai mềm (không cháy bệt). Độ đậm 0 thì ảnh không đổi một điểm ảnh nào.
   Không dùng DOM; chạy được trong trang, worker và Node. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayRimLightCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const VERSION=1,GRID=640;
 const defaults={rayRim:0,rayRimAngle:0,rayRimWidth:.5,rayRimWarm:.6,rayRimGlow:.5,rayRimFill:.5,rayRimHaze:.4};
 const limits={rayRim:[0,1],rayRimAngle:[-180,180],rayRimWidth:[0,1],rayRimWarm:[0,1],rayRimGlow:[0,1],rayRimFill:[0,1],rayRimHaze:[0,1]};
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const num=(v,key)=>{const n=Number(v),[a,b]=limits[key];return Number.isFinite(n)?clamp(n,a,b):defaults[key];};
 const TO_LINEAR=new Float32Array(256);for(let i=0;i<256;i++){const s=i/255;TO_LINEAR[i]=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}
 const STEPS=4096,TO_SRGB=new Uint8ClampedArray(STEPS+1);for(let i=0;i<=STEPS;i++){const v=i/STEPS;TO_SRGB[i]=Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));}
 function settings(p){return{amount:num(p?.rayRim,'rayRim'),angle:num(p?.rayRimAngle,'rayRimAngle'),width:num(p?.rayRimWidth,'rayRimWidth'),warm:num(p?.rayRimWarm,'rayRimWarm'),glow:num(p?.rayRimGlow,'rayRimGlow'),fill:num(p?.rayRimFill,'rayRimFill'),haze:num(p?.rayRimHaze,'rayRimHaze')};}
 const active=p=>settings(p).amount>.001;

 // Three box passes ≈ a Gaussian of the given sigma; O(n) whatever the radius (phone-friendly).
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
 // Nearest-area downscale of a 0–255 plane to the working grid, as 0–1 floats.
 function plane(data,W,H,w,h){
  const out=new Float32Array(w*h);if(!data)return out;
  for(let y=0;y<h;y++){const y0=Math.floor(y*H/h),y1=Math.max(y0+1,Math.floor((y+1)*H/h));for(let x=0;x<w;x++){const x0=Math.floor(x*W/w),x1=Math.max(x0+1,Math.floor((x+1)*W/w));let s=0,n=0;for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){s+=data[yy*W+xx];n++;}out[y*w+x]=s/n/255;}}
  return out;
 }
 // RGBA image of any size → three 0–1 sRGB planes on the grid (area average).
 function guidePlanes(image,w,h){
  const W=image?.width,H=image?.height,d=image?.data;if(!Number.isInteger(W)||!Number.isInteger(H)||!d||d.length<W*H*4)return null;
  const R=new Float32Array(w*h),G=new Float32Array(w*h),B=new Float32Array(w*h),N=new Float32Array(w*h);
  for(let y=0;y<H;y++){const row=Math.min(h-1,Math.floor(y*h/H))*w;for(let x=0;x<W;x++){const j=row+Math.min(w-1,Math.floor(x*w/W)),i=(y*W+x)*4;R[j]+=d[i];G[j]+=d[i+1];B[j]+=d[i+2];N[j]++;}}
  for(let j=0;j<w*h;j++){const k=N[j]?1/(255*N[j]):0;R[j]*=k;G[j]*=k;B[j]*=k;}
  return[R,G,B];
 }
 // Colour guided filter (He et al.): snaps the coarse person mask (made from a 256 px model) to the photo's real outline,
 // and measures how much of the mask's edge the photo explains (fit 0–1). A mask edge that runs through one material
 // (a sleeve the model half-missed) has no edge in the photo: fit ≈ 0 there, so it gets no sun.
 function guided(I,p,w,h,r,eps){
  const n=w*h,box=a=>{const t=new Float32Array(n);boxPass(a,t,w,h,r,true);boxPass(t,a,w,h,r,false);return a;},prod=(a,b)=>{const o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=a[i]*b[i];return o;};
  const [R,G,B]=I,mR=box(Float32Array.from(R)),mG=box(Float32Array.from(G)),mB=box(Float32Array.from(B)),mp=box(Float32Array.from(p));
  const pR=box(prod(R,p)),pG=box(prod(G,p)),pB=box(prod(B,p)),pp=box(prod(p,p)),rr=box(prod(R,R)),rg=box(prod(R,G)),rb=box(prod(R,B)),gg=box(prod(G,G)),gb=box(prod(G,B)),bb=box(prod(B,B));
  const fit=new Float32Array(n);
  for(let i=0;i<n;i++){
   const cR=pR[i]-mR[i]*mp[i],cG=pG[i]-mG[i]*mp[i],cB=pB[i]-mB[i]*mp[i];
   const s11=rr[i]-mR[i]*mR[i]+eps,s12=rg[i]-mR[i]*mG[i],s13=rb[i]-mR[i]*mB[i],s22=gg[i]-mG[i]*mG[i]+eps,s23=gb[i]-mG[i]*mB[i],s33=bb[i]-mB[i]*mB[i]+eps;
   const c11=s22*s33-s23*s23,c12=s13*s23-s12*s33,c13=s12*s23-s13*s22,c22=s11*s33-s13*s13,c23=s13*s12-s11*s23,c33=s11*s22-s12*s12,det=s11*c11+s12*c12+s13*c13;
   const a1=(c11*cR+c12*cG+c13*cB)/det,a2=(c12*cR+c22*cG+c23*cB)/det,a3=(c13*cR+c23*cG+c33*cB)/det,vp=pp[i]-mp[i]*mp[i];
   fit[i]=vp>2e-3?clamp((a1*cR+a2*cG+a3*cB)/vp):-1;
   // Reuse the product planes for the coefficients.
   rr[i]=a1;rg[i]=a2;rb[i]=a3;gg[i]=mp[i]-a1*mR[i]-a2*mG[i]-a3*mB[i];
  }
  box(rr);box(rg);box(rb);box(gg);
  const q=new Float32Array(n);for(let i=0;i<n;i++)q[i]=clamp(rr[i]*R[i]+rg[i]*G[i]+rb[i]*B[i]+gg[i]);
  return{q,fit,coef:[rr,rg,rb,gg]};
 }
 // The photo-dependent part (cached per photo): mask snapped to the real outline, edge trust, hair, and the guided
 // filter's linear model (coef) that rebuilds a sharp matte at any resolution from the pixels themselves.
 function base(maps,image){
  const W=maps?.width,H=maps?.height;if(!Number.isInteger(W)||!Number.isInteger(H)||W<2||H<2||maps.foreground?.length!==W*H)return null;
  const k=Math.min(1,GRID/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),n=w*h,D=Math.max(w,h);
  const mask=plane(maps.foreground,W,H,w,h),hairRaw=plane(maps.hair?.length===W*H?maps.hair:null,W,H,w,h),skin=plane(maps.skin?.length===W*H?maps.skin:null,W,H,w,h);let any=0;
  for(let i=0;i<n;i++){mask[i]=smooth(.38,.62,mask[i]);hairRaw[i]=Math.min(hairRaw[i],Math.max(mask[i],hairRaw[i]*.6));mask[i]=Math.max(mask[i],smooth(.35,.65,hairRaw[i]));any+=mask[i];}
  if(any<n*.002)return null;
  // Edge trust: the photo's own outline (guided filter fit) or the detailed hair map; without a photo, trust the mask.
  const I=guidePlanes(image,w,h);let trust=null,coef=null;
  if(I){
   // A wide window snaps the outline; a narrow one then checks that the photo has an edge right there (not 20 px away).
   const snap=guided(I,mask,w,h,Math.max(2,Math.round(.012*D)),2e-3),g=guided(I,snap.q,w,h,Math.max(2,Math.round(.005*D)),2e-3),valid=new Float32Array(n);
   for(let i=0;i<n;i++){mask[i]=g.q[i];valid[i]=g.fit[i]>=0?1:0;if(g.fit[i]<0)g.fit[i]=0;}
   const fb=blur(g.fit,w,h,.006*D),vb=blur(valid,w,h,.006*D);trust=new Float32Array(n);for(let i=0;i<n;i++)trust[i]=vb[i]>.05?smooth(.1,.38,fb[i]/vb[i]):1;
   coef=g.coef;
  }
  let top=h,bottom=-1,sx=0,sn=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]>.5){if(y<top)top=y;bottom=y;sx+=x;sn++;}
  return{version:VERSION,width:w,height:h,mask,hairRaw,skin,trust,coef,top,bottom:Math.max(top,bottom),cx:sn?(sx/sn+.5)/w:.5};
 }
 // Light field on the grid for given settings. src: a base() result, or maps (then image is the guide photo).
 //  gain: sun direction × open background × edge trust × height; hb: hair (translucent) weight; band: the wide hair band;
 //  rim: estimate on the grid (glow, and the matte when there is no photo); fly: stray strands just outside hair.
 function field(src,p,image){
  const b=src&&src.mask&&src.hairRaw?src:base(src,image);if(!b)return null;
  const s=settings(p),w=b.width,h=b.height,n=w*h,D=Math.max(w,h),mask=b.mask,trust=b.trust;
  const wk=.45+1.3*s.width,s0=.0018*D*wk,s1=.0042*D*wk,s2=.011*D*wk,b0=blur(mask,w,h,s0),b1=blur(mask,w,h,s1),b2=blur(mask,w,h,s2),b3=blur(mask,w,h,.035*D),hairNear=blur(b.hairRaw,w,h,s1*2),hairBand=blur(b.hairRaw,w,h,s2);
  // Sun direction seen from the subject: 0° = above (behind the head), +90° = right, −90° = left.
  const a=s.angle*Math.PI/180,lx=Math.sin(a),ly=-Math.cos(a),gain=new Float32Array(n),hbw=new Float32Array(n),band=new Float32Array(n),rim=new Float32Array(n),fly=new Float32Array(n),hair=new Float32Array(n),depth=new Float32Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x,m=mask[i];
   // Outward normal from the wide blur; backlight wraps round the figure, strongest on the sun side and up top.
   const gx=b2[y*w+Math.min(w-1,x+1)]-b2[y*w+Math.max(0,x-1)],gy=b2[Math.min(h-1,y+1)*w+x]-b2[Math.max(0,y-1)*w+x],g=Math.hypot(gx,gy);
   const facing=g>1e-5?(-gx*lx-gy*ly)/g:0,dir=.16+.84*Math.max(0,facing)**1.25,low=1-.55*smooth(.45,1,(y-b.top)/Math.max(1,b.bottom-b.top));
   const hb=smooth(.12,.55,hairBand[i]);hair[i]=Math.max(hb,smooth(.2,.7,hairNear[i]));hbw[i]=hb;const sure=trust?Math.max(trust[i],smooth(.3,.6,hairNear[i])):1;
   // Only an outline that faces open background is backlit: a small gap (between an arm and the head) is shadowed by the body.
   const open=1-smooth(.62,.9,b3[i]);gain[i]=dir*open*sure*low;
   // Hair lets light through: a wide band, plus a little wrap; opaque skin and cloth only get the thin edge (b0).
   band[i]=hb*(clamp(2*(1-b1[i]))+.45*clamp(2*(1-b2[i]))**2)*smooth(.05,.35,b1[i]);
   rim[i]=Math.min(1.25,(m*clamp(2*(1-b0[i]))*(1-hb)+m*band[i])*gain[i]);depth[i]=m*clamp((b1[i]-.5)*2.2);
   fly[i]=(1-m)*smooth(.04,.45,b1[i])*smooth(.15,.6,hairNear[i])*dir*open;
  }
  const glow=blur(rim,w,h,.0035*D*(.6+.8*s.width));
  // Sun on the person: most on the face and upper body (skin catches it more than cloth), a little more on the sun side.
  const skin=b.skin?blur(b.skin,w,h,.006*D):null,fill=new Float32Array(n),span=Math.max(1,b.bottom-b.top);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(mask[i]<.02)continue;const rel=(y-b.top)/span,upper=1-.6*smooth(.2,.95,rel),side=1+.25*clamp(((x+.5)/w-b.cx)*lx*4,-1,1);fill[i]=clamp(mask[i]*upper*side*(.75+.5*(skin?smooth(.15,.6,skin[i]):0)),0,1.4);}
  const fillSoft=blur(fill,w,h,.004*D);
  // The sun itself, seen from the subject: far out along the sun direction from the top of the person (frame units).
  const sun={x:b.cx+lx*.85,y:b.top/h+ly*.85};
  return{version:VERSION,width:w,height:h,mask,coef:b.coef,trust,gain,hb:hbw,band,rim,fly,glow,hair,depth,fill:fillSoft,sun,settings:s};
 }
 function sampler(planeData,w,h,W,H){
  const sx=w/W,sy=h/H;
  return(x,y)=>{const u=clamp((x+.5)*sx-.5,0,w-1),v=clamp((y+.5)*sy-.5,0,h-1),x0=Math.floor(u),y0=Math.floor(v),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),fx=u-x0,fy=v-y0,a=planeData[y0*w+x0],b=planeData[y0*w+x1],c=planeData[y1*w+x0],d=planeData[y1*w+x1];return(a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;};
 }
 // Linear RGB. The outermost edge (few strands, direct sun) is pale gold; light that has passed through hair is
 // scattered many times and comes out saturated amber, coloured again by the hair itself. Halation leans red like film.
 function sunColor(warm){return[1,.94-.28*warm,.80-.52*warm];}
 function throughColor(warm){return[1,.74-.26*warm,.42-.24*warm];}
 const shoulder=v=>v<=.82?v:.82+.18*(1-Math.exp(-(v-.82)/.18));
 // image: {data,width,height}, region at (x0,y0) of a frame W×H (preview or full size). Pixels change in place.
 // Frame-pixel box [x0,y0,x1,y1) that can receive light (null: none). Read only this region at full size.
 function rimBox(f,W,H,fill){
  if(!f?.rim)return null;const w=f.width,h=f.height;let gx0=w,gy0=h,gx1=-1,gy1=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(f.rim[i]>.004||f.fly[i]>.004||f.glow[i]>.004||(fill&&f.fill?.[i]>.004)){if(x<gx0)gx0=x;if(x>gx1)gx1=x;if(y<gy0)gy0=y;if(y>gy1)gy1=y;}}
  if(gx1<0)return null;
  // A margin: the sharp matte can sit a little outside the grid mask.
  return[Math.max(0,Math.floor((gx0-3)*W/w)),Math.max(0,Math.floor((gy0-3)*H/h)),Math.min(W,Math.ceil((gx1+4)*W/w)),Math.min(H,Math.ceil((gy1+4)*H/h))];
 }
 // opts.settings: the current slider values (fill and haze only change how pixels are lit, not the field).
 const use=(f,o)=>o?.settings?{...f.settings,fill:o.settings.fill,haze:o.settings.haze}:f.settings;
 function bounds(f,W,H,opts){const s=f?.settings?use(f,opts):null;if(!s)return null;return s.haze>.001?[0,0,W,H]:rimBox(f,W,H,s.fill>.001);}
 // The sunlit air: the whole frame warms (white balance towards the sun) and a thin veil brightens from the sun's side,
 // less over the person (they stand in front of it). Screen-like, so it never clips.
 function hazePass(data,iw,ih,x0,y0,W,H,f,s,amount){
  const k=amount*s.haze;if(!(k>.001))return 0;
  const sun=sunColor(s.warm),sy=sun[0]*.2126+sun[1]*.7152+sun[2]*.0722,big=Math.max(W,H),maskAt=sampler(f.mask,f.width,f.height,W,H);
  const wr=1+.10*k,wg=1+.025*k,wb=1-.16*k*(.5+.5*s.warm),veil=[.085*k*sun[0]/sy,.085*k*sun[1]/sy,.085*k*sun[2]/sy],sx=f.sun.x*W,syy=f.sun.y*H,sig=2*(.75*big)**2;
  for(let y=0;y<ih;y++){const Y=y0+y;for(let x=0;x<iw;x++){const X=x0+x,i=(y*iw+x)*4,d=(X-sx)**2+(Y-syy)**2,v=(.3+.7*Math.exp(-d/sig))*(1-.6*maskAt(X,Y));
   const R=TO_LINEAR[data[i]]*wr,G=TO_LINEAR[data[i+1]]*wg,B=TO_LINEAR[data[i+2]]*wb,o=[R+veil[0]*v*(1-Math.min(1,R)),G+veil[1]*v*(1-Math.min(1,G)),B+veil[2]*v*(1-Math.min(1,B))];
   for(let c=0;c<3;c++){const q=shoulder(o[c]);data[i+c]=q>=1?255:TO_SRGB[Math.round(q*STEPS)];}}}
  return iw*ih;
 }
 function render(image,f,opts={}){
  const {frameWidth,frameHeight,x0=0,y0=0}=opts;let {amount}=opts;
  if(!f?.settings)return 0;const s=use(f,opts);amount=clamp(Number(amount??s.amount)||0);if(!(amount>.001))return 0;
  const W=frameWidth??image.width,H=frameHeight??image.height,w=f.width,h=f.height,iw=image.width,ih=image.height,data=image.data;
  const hazed=hazePass(data,iw,ih,x0,y0,W,H,f,s,amount);
  const box=rimBox(f,W,H,s.fill>.001);if(!box)return hazed;
  const bx0=Math.max(x0,box[0]),by0=Math.max(y0,box[1]),bx1=Math.min(x0+iw,box[2]),by1=Math.min(y0+ih,box[3]),bw=bx1-bx0,bh=by1-by0;if(bw<1||bh<1)return hazed;
  const at=plane=>sampler(plane,w,h,W,H),fillAt=at(f.fill||new Float32Array(w*h)),gainAt=at(f.gain),hbAt=at(f.hb),bandAt=at(f.band),flyAt=at(f.fly),glowAt=at(f.glow),hairAt=at(f.hair),depthAt=at(f.depth),maskAt=at(f.mask);
  const coef=f.coef?f.coef.map(at):null,n=bw*bh,Y=new Float32Array(n),alpha=new Float32Array(n);
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
   const X=bx0+x,Yp=by0+y,i=((Yp-y0)*iw+(X-x0))*4,j=y*bw+x;
   // Strand texture at the frame's real resolution: local contrast in stops.
   Y[j]=Math.log2(.2126*TO_LINEAR[data[i]]+.7152*TO_LINEAR[data[i+1]]+.0722*TO_LINEAR[data[i+2]]+.002);
   // Sharp matte: the guided filter's linear model applied to these very pixels (fast guided upsampling).
   alpha[j]=coef?clamp((coef[0](X,Yp)*data[i]+coef[1](X,Yp)*data[i+1]+coef[2](X,Yp)*data[i+2])/255+coef[3](X,Yp)):maskAt(X,Yp);
  }
  const big=Math.max(W,H),local=blur(Y,bw,bh,Math.max(.6,.0022*big)),edge=blur(alpha,bw,bh,Math.max(1.2,.0014*big*(.45+1.3*s.width)));
  const sun=sunColor(s.warm),through=throughColor(s.warm),hal=[1,.42-.2*s.warm,.18-.12*s.warm],energy=2.4*amount,glowEnergy=.22*amount*s.glow,color=[0,0,0];let changed=0;
  const ty=through[0]*.2126+through[1]*.7152+through[2]*.0722,sy=sun[0]*.2126+sun[1]*.7152+sun[2]*.0722,fillEV=2.2*amount*s.fill;
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
   const X=bx0+x,Yp=by0+y,j=y*bw+x,gn=gainAt(X,Yp),fl=flyAt(X,Yp),gl=glowAt(X,Yp),fw=fillEV>0?fillAt(X,Yp)*smooth(.1,.5,alpha[j]):0;if(gn<.002&&fl<.002&&gl<.002&&fw<.002)continue;
   // Two lights, as in a real backlit photo: a thin pale-gold line where the matte drops off (the outline, hair strands
   // included), and for hair a wider amber glow of light that passed through it.
   const m=alpha[j],line=gn*m*clamp(2.2*(m-edge[j])),through_=gn*m*bandAt(X,Yp)*.6;if(line<.002&&through_<.002&&fl<.002&&gl<.002&&fw<.002)continue;
   const tex=Y[j]-local[j],hr=hairAt(X,Yp),dp=depthAt(X,Yp);
   // Hair: light rides the strands (bright strands catch it, gaps stay darker). Skin and cloth: fibres sparkle a little.
   const strand=hr*clamp(1+1.35*tex,.3,2.4)+(1-hr)*clamp(1+.6*tex,.6,1.5),stray=fl*(1-m)*smooth(.12,.65,Math.abs(tex));
   const i=((Yp-y0)*iw+(X-x0))*4,R=TO_LINEAR[data[i]],G=TO_LINEAR[data[i+1]],B=TO_LINEAR[data[i+2]],lum=.2126*R+.7152*G+.0722*B,out=[R,G,B];
   const lineLight=energy*(Math.min(1.25,line)*strand+stray),glowLight=energy*Math.min(1.25,through_)*strand,spill=glowEnergy*gl*(1-m)*(1-m),sat=.35+.65*dp;
   // Transmitted light takes the material's own colour, at the through colour's luminance.
   let cy=0;for(let c=0;c<3;c++){color[c]=through[c]*clamp((out[c]+.004)/(lum+.004),.5,2);cy+=color[c]*(c===0?.2126:c===1?.7152:.0722);}
   const k=cy>1e-6?ty/cy:1;
   // Sun on the person: a warm exposure lift (multiplies the person's own light, keeps texture) on the sharp matte.
   const lift=fw>.002?2**(fillEV*fw)-1:0;
   for(let c=0;c<3;c++)out[c]=shoulder(out[c]*(1+lift*sun[c]/sy)+lineLight*sun[c]+glowLight*(through[c]+(color[c]*k-through[c])*sat)+spill*hal[c]);
   for(let c=0;c<3;c++)data[i+c]=out[c]>=1?255:TO_SRGB[Math.round(out[c]*STEPS)];
   changed++;
  }
  return changed;
 }
 return{VERSION,GRID,defaults,limits,settings,active,blur,guided,base,field,bounds,render,sunColor,throughColor};
});
