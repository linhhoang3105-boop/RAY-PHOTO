/* RAY "Bóng loáng cả ảnh" (v239, khóa photoGloss 0…1, mặc định 0).
   Phần Bóng loáng trong Makeup đặt chấm sáng theo điểm mốc của từng gương mặt. Ở đây cùng ý đó cho mọi thứ trong khung hình:
   tóc, vải, da, lá, xe, sàn nhà, mặt nước.
   1) Tìm chỗ ảnh ĐANG bắt sáng: vật sáng NHỎ nổi trên nền tối hơn (phép mở hình thái, "top-hat"). Mảng rộng như tường, trời, áo
      trắng tự là nền của chính nó, nên mép người trước tường sáng không có viền trắng. Nơi phẳng chỉ có hạt nhiễu thì bỏ qua
      (đo độ lồi lõm thật trên bản đã gộp điểm). Chỗ bắt sáng được đẩy lên gần trắng, giữ một phần màu của vật.
   2) Ngay cạnh chấm sáng thì trầm xuống một chút và màu dày hơn: mắt thấy bề mặt ướt, căng, bóng.
   3) Ánh sáng tỏa mềm quanh chấm sáng; mảng sáng lớn như trời, tường trắng gần như không tỏa nên ảnh không phủ sương.
   Da được làm dịu: chỉ nâng khối sáng mềm, không nhặt lỗ chân lông; môi và màu đỏ không bị trầm đi. Vùng đen gần như giữ nguyên (không nhặt hạt nhiễu).
   Bản đồ tính trên lưới cạnh dài 288 rồi nội suy, nên xem trước và ảnh lưu đủ cỡ giống nhau. CODE ĐỘC LẬP: trình duyệt và Node. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.RayPhotoGloss=api;if(typeof P==='object'&&P&&!Number.isFinite(Number(P.photoGloss)))P.photoGloss=0;}})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const GRID=288,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const amountOf=p=>clamp(Number(p?.photoGloss)||0),active=p=>amountOf(p)>.001;
 function box(src,dst,tmp,W,H,r){
  for(let y=0;y<H;y++){const o=y*W;let s=0,n=0;for(let x=0;x<=Math.min(r,W-1);x++){s+=src[o+x];n++;}for(let x=0;x<W;x++){tmp[o+x]=s/n;const a=x+r+1,b=x-r;if(a<W){s+=src[o+a];n++;}if(b>=0){s-=src[o+b];n--;}}}
  for(let x=0;x<W;x++){let s=0,n=0;for(let y=0;y<=Math.min(r,H-1);y++){s+=tmp[y*W+x];n++;}for(let y=0;y<H;y++){dst[y*W+x]=s/n;const a=y+r+1,b=y-r;if(a<H){s+=tmp[a*W+x];n++;}if(b>=0){s-=tmp[b*W+x];n--;}}}
 }
 // Nhỏ nhất / lớn nhất trong cửa sổ vuông bán kính r (hai lượt ngang, dọc).
 function extreme(src,W,H,r,max){
  const pass=(a,out,n,m,step,line)=>{for(let k=0;k<m;k++){const o=k*line;for(let i=0;i<n;i++){let v=a[o+i*step];const lo=Math.max(0,i-r),hi=Math.min(n-1,i+r);for(let t=lo;t<=hi;t++){const q=a[o+t*step];if(max?q>v:q<v)v=q;}out[o+i*step]=v;}}};
  const a=new Float32Array(W*H),b=new Float32Array(W*H);pass(src,a,W,H,1,W);pass(a,b,H,W,W,1);return b;
 }
 // Da theo màu (YCbCr): mềm hai bên, đủ để làm dịu chứ không cắt mép.
 const skinOf=(r,g,b)=>{const cb=128-.1687*r-.3313*g+.5*b,cr=128+.5*r-.4187*g-.0813*b,y=.299*r+.587*g+.114*b;return smooth(132,143,cr)*(1-smooth(172,184,cr))*smooth(76,92,cb)*(1-smooth(124,133,cb))*smooth(50,95,y);};
 function measure(image){
  const {data:d,width:W,height:H}=image,k=Math.min(1,GRID/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),N=w*h;
  const I=new Float32Array(N),R=new Float32Array(N),G=new Float32Array(N),B=new Float32Array(N),S=new Float32Array(N),n=new Float32Array(N),cx=new Int32Array(W);
  for(let x=0;x<W;x++)cx[x]=Math.min(w-1,Math.floor(x*w/W));
  for(let y=0;y<H;y++){const row=Math.min(h-1,Math.floor(y*h/H))*w;for(let x=0,i=y*W*4;x<W;x++,i+=4){if(!d[i+3])continue;const c=row+cx[x];R[c]+=d[i];G[c]+=d[i+1];B[c]+=d[i+2];n[c]++;}}
  for(let c=0;c<N;c++){const m=n[c]||1;R[c]/=m;G[c]/=m;B[c]/=m;I[c]=(R[c]*.2126+G[c]*.7152+B[c]*.0722)/255;S[c]=skinOf(R[c],G[c],B[c]);}
  const tmp=new Float32Array(N),long=Math.max(w,h),guided=(r,eps)=>{
   const mI=new Float32Array(N),mII=new Float32Array(N),sq=new Float32Array(N),A=new Float32Array(N),C=new Float32Array(N),fa=new Float32Array(N),fc=new Float32Array(N);
   for(let c=0;c<N;c++)sq[c]=I[c]*I[c];box(I,mI,tmp,w,h,r);box(sq,mII,tmp,w,h,r);
   for(let c=0;c<N;c++){const v=Math.max(0,mII[c]-mI[c]*mI[c]),a=v/(v+eps);A[c]=a;C[c]=mI[c]*(1-a);}box(A,fa,tmp,w,h,r);box(C,fc,tmp,w,h,r);return[fa,fc];};
  const [fa,fc]=guided(Math.max(2,Math.round(long*.022)),.028),skin=new Float32Array(N);box(S,skin,tmp,w,h,Math.max(1,Math.round(long*.006)));
  // Nền của chấm sáng: mở hình thái bỏ vật sáng hẹp; nới 1 ô để điểm ảnh sát mép mảng sáng vẫn lấy đúng nền sáng của mảng.
  const soft=new Float32Array(N);box(I,soft,tmp,w,h,1);const r0=Math.max(2,Math.round(long*.014)),open=extreme(extreme(soft,w,h,r0,false),w,h,r0,true),close=extreme(extreme(soft,w,h,r0,true),w,h,r0,false),seed=open.slice();
  // Trả lại các góc hẹp của mảng sáng lớn (góc trời giữa cành cây, mép áo): lan nền từ mảng ra, không vượt độ sáng thật.
  for(let k=0;k<r0*3;k++){const grown=extreme(seed,w,h,1,true);for(let c=0;c<N;c++)seed[c]=Math.max(seed[c],Math.min(grown[c],soft[c]));}
  const floor=extreme(seed,w,h,1,true);
  const shape=new Float32Array(N),rough=new Float32Array(N);for(let c=0;c<N;c++)shape[c]=close[c]-open[c];box(shape,rough,tmp,w,h,2);for(let c=0;c<N;c++)rough[c]=smooth(.022,.075,rough[c]);
  // Trời xanh lọt qua kẽ lá không phải mặt bóng.
  const seen=new Float32Array(N);for(let c=0;c<N;c++)seen[c]=.85*smooth(6,24,B[c]-R[c])*smooth(.28,.44,I[c]);const sky=extreme(seen,w,h,1,true);box(sky,sky,tmp,w,h,1);
  // Ánh sáng tỏa: phần sáng nổi hơn xung quanh, mờ hai cỡ. Mảng sáng lớn tự trừ đi chính nó.
  const M=new Float32Array(N),wide=new Float32Array(N);box(I,wide,tmp,w,h,Math.max(3,Math.round(long*.07)));
  for(let c=0;c<N;c++)M[c]=smooth(.5,.95,I[c])*smooth(.05,.3,I[c]-wide[c]*.92);
  const glow=[R,G,B].map(ch=>{const near=new Float32Array(N),far=new Float32Array(N),src=new Float32Array(N);for(let c=0;c<N;c++)src[c]=M[c]*ch[c]/255;const r1=Math.max(1,Math.round(long*.012)),r2=Math.max(2,Math.round(long*.038));box(src,near,tmp,w,h,r1);box(near,near,tmp,w,h,r1);box(src,far,tmp,w,h,r2);box(far,far,tmp,w,h,r2);for(let c=0;c<N;c++)near[c]=near[c]*.55+far[c]*.8;return near;});
  return{w,h,fa,fc,skin,floor,rough,sky,glow};
 }
 function apply(image,{amount=0}={}){
  const a=clamp(Number(amount)||0),{data:d,width:W,height:H}=image||{};if(!(a>.001)||!d||W<4||H<4)return false;
  const {w,h,fa,fc,skin,floor,rough,sky,glow:[gr,gg,gb]}=measure(image),X=new Int32Array(W),FX=new Float32Array(W);
  for(let x=0;x<W;x++){const u=clamp((x+.5)*w/W-.5,0,w-1),x0=Math.min(w-2,Math.floor(u));X[x]=x0;FX[x]=u-x0;}
  const lanes=[fa,fc,skin,gr,gg,gb,floor,rough,sky],rows=lanes.map(()=>new Float32Array(w));
  const lift=1.05*a,deep=.34*a,rich=.16*a,halo=.62*a;
  for(let y=0;y<H;y++){
   const v=clamp((y+.5)*h/H-.5,0,h-1),y0=Math.min(h-2,Math.floor(v)),fy=v-y0,o=y0*w;for(let k=0;k<9;k++){const s=lanes[k],t=rows[k];for(let x=0;x<w;x++)t[x]=s[o+x]+(s[o+x+w]-s[o+x])*fy;}
   const [ra,rc,rs,r0,r1,r2,rf,rg,rk]=rows;
   for(let x=0,i=y*W*4;x<W;x++,i+=4){
    if(!d[i+3])continue;let r=d[i],g=d[i+1],b=d[i+2];const q=X[x],f=FX[x],L=(r*.2126+g*.7152+b*.0722)/255;
    const base=(ra[q]+(ra[q+1]-ra[q])*f)*L+rc[q]+(rc[q+1]-rc[q])*f,ground=rf[q]+(rf[q+1]-rf[q])*f,form=rg[q]+(rg[q+1]-rg[q])*f,sk=rs[q]+(rs[q+1]-rs[q])*f,df=L-base;
    // Độ dày màu và khối: trầm phía tối của chi tiết, vùng đen giữ nguyên.
    const live=smooth(.05,.2,L);const lips=smooth(28,80,r-(g>b?g:b));let k=1;if(df<0)k-=deep*smooth(.004,.10,-df)*form*live*(1-.72*sk)*(1-.85*lips);k-=.05*a*live*(1-smooth(.35,.7,L))*(1-sk);
    const Y=L*255*k,sat=1+rich*live*(1-.55*sk)*(1-smooth(.75,.97,L));r=Y+(r*k-Y)*sat;g=Y+(g*k-Y)*sat;b=Y+(b*k-Y)*sat;
    // Chấm sáng.
    // Phải nổi hơn CẢ nền mở (không phải mép mảng lớn) LẪN nền giữ cạnh (không phải cả khuôn mặt sáng trên tóc tối).
    const up=Math.min(L-ground,df),shine=up>0?smooth(.012+.012*sk,.15+.02*sk,up)*form*smooth(.13,.62,L)*(1-.42*sk)*(1-(rk[q]+(rk[q+1]-rk[q])*f)):0;
    if(shine>.002){const al=Math.min(.84,shine*lift),hue=.32*(1-L),mx=Math.max(r,g,b,1),tr=255*(1-hue)+hue*255*r/mx,tg=252*(1-hue)+hue*255*g/mx,tb=247*(1-hue)+hue*255*b/mx;r+=(tr-r)*al;g+=(tg-g)*al;b+=(tb-b)*al;}
    // Tỏa sáng (screen).
    const hr=(r0[q]+(r0[q+1]-r0[q])*f)*halo,hg=(r1[q]+(r1[q+1]-r1[q])*f)*halo,hb=(r2[q]+(r2[q+1]-r2[q])*f)*halo;if(hr+hg+hb>.004){r+=(255-r)*Math.min(.6,hr);g+=(255-g)*Math.min(.6,hg);b+=(255-b)*Math.min(.6,hb);}
    d[i]=r;d[i+1]=g;d[i+2]=b;
   }
  }
  return true;
 }
 function applyToContext(ctx,W,H,p){const amount=amountOf(p);if(!(amount>.001)||!(W>3&&H>3))return false;const image=ctx.getImageData(0,0,W,H);if(!apply(image,{amount}))return false;ctx.putImageData(image,0,0);return true;}
 return{VERSION:1,defaults:{photoGloss:0},GRID,DEFAULT:.5,amountOf,active,measure,apply,applyToContext};
});
