/* RAY "Màu da dưới ánh sáng" (v163): da được chiếu sáng phải hiện màu da, không phải một lớp sáng đắp lên mặt.
   - Mặt trong bóng tối (ngược nắng) mất gần hết màu: máy ảnh, nhiễu và nén JPEG để lại sắc xám hồng tím với độ bão hòa
     rất thấp. Nâng sáng (Flash, Cứu sáng, Ánh sáng khuôn mặt) giữ đúng tỉ lệ màu đó nên mặt sáng lên thành mảng xám
     hồng nhạt "đắp" lên mặt (đo trên ảnh người dùng: OKLab C ≈ 0,01–0,02, sắc −30…40°).
   - Da thật dưới ánh sáng là màu cơ thể da nhân với màu ánh sáng. Đo trên da đủ sáng trong ảnh người dùng: sắc đào hồng
     OKLab ≈ 21–53° (giữa ≈ 45°), độ đậm C/L ≈ 0,073–0,11 (giữa ≈ 0,085); đậm hơn chút ở vùng chuyển sang bóng, nhạt
     dần ở chỗ bóng loáng.
   - Bước này giữ nguyên độ sáng OKLab L của từng điểm ảnh (khối mặt, bóng mắt, mũi, nếp da vẫn y nguyên) và chỉ đưa
     sắc + độ đậm màu về màu da ở những chỗ màu gốc không đáng tin (độ đậm thấp hơn màu da). Môi đỏ, má hồng có màu
     thật đủ đậm thì giữ màu của chúng; tóc tối, mắt, áo trắng, cỏ xanh, áo xanh không bị đổi (chặn theo độ sáng và sắc).
   Không dùng DOM; chạy được trong trang, worker và Node. Mức 0: không đổi điểm ảnh nào. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RaySkinToneCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const VERSION=1,DEG=Math.PI/180;
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const TO_LINEAR=new Float32Array(256);for(let i=0;i<256;i++){const s=i/255;TO_LINEAR[i]=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}
 const STEPS=4096,TO_SRGB=new Uint8ClampedArray(STEPS+1);for(let i=0;i<=STEPS;i++){const v=i/STEPS;TO_SRGB[i]=Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));}
 function toLab(r,g,b){
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return[.2104542553*l+.7936177850*m-.0040720468*s,1.9779984951*l-2.4285922050*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s];
 }
 function fromLab(L,a,b){
  const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.2914855480*b)**3;
  return[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.7076147010*s];
 }
 // The skin colour light reveals, at OKLab lightness L: hue ≈ 45° peach (warmer light → a little more orange and richer),
 // chroma ∝ L, a touch richer where skin turns into shadow, paler towards a sheen.
 function target(L,warm=0){const ratio=(.085+.015*warm)*(1+.15*(1-smooth(.25,.6,L)))*(1-.4*smooth(.75,.95,L)),h=(45+6*warm)*DEG;return[L*ratio*Math.cos(h),L*ratio*Math.sin(h)];}
 // How far this colour should move to skin (0–1), before lighting/region weight. d: hue/chroma decision, tone: lightness guard.
 // v256: judge() leaves its answer (d, tone, ta, tb) in J. decide() and shade() used to hand small new arrays from step to
 // step for every pixel, several hundred MB of garbage on a full-size photo; the arithmetic is the same.
 const J=new Float64Array(4),SHADED=new Float64Array(3),turn=(h,x)=>Math.abs(((h-x)%360+540)%360-180);
 function judge(L,a,bb,warm){
  const ratio=(.085+.015*warm)*(1+.15*(1-smooth(.25,.6,L)))*(1-.4*smooth(.75,.95,L)),lean=(45+6*warm)*DEG,ta=L*ratio*Math.cos(lean),tb=L*ratio*Math.sin(lean),C=Math.hypot(a,bb),Ct=Math.hypot(ta,tb);
  // Reliable own colour (as rich as skin) stays: lips, blush, a tan. Only washed-out colour is replaced.
  const own=smooth(.55,.95,C/Math.max(1e-6,Ct));
  // A clearly coloured pixel must look like skin to be treated as skin (grass, a red bag are not). A weak blue or
  // purple cast on lit skin is the grade's or the shadow's, never the skin's own: it is replaced too. Green never is.
  const h=Math.atan2(bb,a)/DEG,hueOK=1-smooth(30,60,turn(h,40)),cast=(1-smooth(.08,.12,C))*smooth(40,70,turn(h,140)),gate=1+(Math.max(hueOK,cast)-1)*smooth(.025,.06,C);
  // Deep shadow (eyes, nostrils, dark hair) and near-white (shirt, sheen) keep their colour; a cast is followed a little deeper.
  const lo=.22-.08*Math.max(0,cast-hueOK),tone=smooth(lo,lo+.14,L)*(1-smooth(.86,.97,L));
  J[0]=gate*(1-own);J[1]=tone;J[2]=ta;J[3]=tb;
 }
 function decide(L,a,bb,warm=0){judge(L,a,bb,warm);return{d:J[0],tone:J[1],ta:J[2],tb:J[3]};}
 // Linear RGB in, linear RGB out. k: how much this pixel was lit / is skin (0–1). shadeTo() writes into out[0..2].
 function shadeTo(out,r,g,b,k,warm=0,d=null){
  out[0]=r;out[1]=g;out[2]=b;if(!(k>1e-4))return out;
  const R=Math.max(0,r),G=Math.max(0,g),B=Math.max(0,b),l=Math.cbrt(.4122214708*R+.5363325363*G+.0514459929*B),m=Math.cbrt(.2119034982*R+.6806995451*G+.1073969566*B),s=Math.cbrt(.0883024619*R+.2817188376*G+.6299787005*B);
  const L=.2104542553*l+.7936177850*m-.0040720468*s,a=1.9779984951*l-2.4285922050*m+.4505937099*s,bb=.0259040371*l+.7827717662*m-.8086757660*s;judge(L,a,bb,warm);
  const move=clamp(k)*J[1]*(d??J[0]);if(move<1e-4)return out;
  const A=a+(J[2]-a)*move,Bb=bb+(J[3]-bb)*move,l3=(L+.3963377774*A+.2158037573*Bb)**3,m3=(L-.1055613458*A-.0638541728*Bb)**3,s3=(L-.0894841775*A-1.2914855480*Bb)**3;
  out[0]=Math.max(0,4.0767416621*l3-3.3077115913*m3+.2309699292*s3);out[1]=Math.max(0,-1.2684380046*l3+2.6097574011*m3-.3413193965*s3);out[2]=Math.max(0,-.0041960863*l3-.7034186147*m3+1.7076147010*s3);return out;
 }
 const shade=(r,g,b,k,warm=0,d=null)=>Array.from(shadeTo(SHADED,r,g,b,k,warm,d));
 // Box blur in place (separable, two passes ≈ Gaussian): the skin decision follows areas, not single pixels, so a few
 // speckles of a grade's colour inside lit skin cannot stay behind as blue dots.
 function blur(v,w,h,R){
  const t=new Float32Array(v.length);
  for(let pass=0;pass<2;pass++){
   for(let y=0;y<h;y++){let acc=0;const o=y*w;for(let x=-R;x<=R;x++)acc+=v[o+Math.min(w-1,Math.max(0,x))];for(let x=0;x<w;x++){t[o+x]=acc/(2*R+1);acc+=v[o+Math.min(w-1,x+R+1)]-v[o+Math.max(0,x-R)];}}
   for(let x=0;x<w;x++){let acc=0;for(let y=-R;y<=R;y++)acc+=t[Math.min(h-1,Math.max(0,y))*w+x];for(let y=0;y<h;y++){v[y*w+x]=acc/(2*R+1);acc+=t[Math.min(h-1,y+R+1)*w+x]-t[Math.max(0,y-R)*w+x];}}
  }
 }
 // RGBA image (sRGB bytes) in place. weight(x,y) → 0–1 (optional), amount 0–1. Returns changed pixel count.
 function apply(image,{amount=1,warm=0,weight=null,x0=0,y0=0,x1=null,y1=null}={}){
  amount=clamp(Number(amount)||0);if(!(amount>.001))return 0;
  const W=image.width,H=image.height,d=image.data,X0=Math.max(0,x0),Y0=Math.max(0,y0),X1=Math.min(W,x1??W),Y1=Math.min(H,y1??H),w=X1-X0,h=Y1-Y0;if(w<=0||h<=0)return 0;
  const decision=new Float32Array(w*h),R=Math.round(Math.min(w,h)*.02);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((y+Y0)*W+x+X0)*4,r=TO_LINEAR[d[i]],g=TO_LINEAR[d[i+1]],b=TO_LINEAR[d[i+2]],l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);judge(.2104542553*l+.7936177850*m-.0040720468*s,1.9779984951*l-2.4285922050*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s,warm);decision[y*w+x]=J[0];}
  if(R>=1)blur(decision,w,h,R);
  let changed=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=((y+Y0)*W+x+X0)*4;if(!d[i+3])continue;const k=amount*(weight?clamp(weight(x+X0,y+Y0)):1);if(k<.002)continue;
   const r=TO_LINEAR[d[i]],g=TO_LINEAR[d[i+1]],b=TO_LINEAR[d[i+2]],o=shadeTo(SHADED,r,g,b,k,warm,decision[y*w+x]);
   const Rr=o[0]>=1?255:TO_SRGB[Math.round(o[0]*STEPS)],G=o[1]>=1?255:TO_SRGB[Math.round(o[1]*STEPS)],B=o[2]>=1?255:TO_SRGB[Math.round(o[2]*STEPS)];
   if(Rr!==d[i]||G!==d[i+1]||B!==d[i+2]){d[i]=Rr;d[i+1]=G;d[i+2]=B;changed++;}
  }
  return changed;
 }
 return{VERSION,toLab,fromLab,target,decide,shade,shadeTo,apply};
});
