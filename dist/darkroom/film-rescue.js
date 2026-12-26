/* v204 — Cứu sáng và Cứu nét tự động cho bộ màu phim (bản Gọn màu 25 màu). Chạy trên ảnh chụp, trước bảng màu,
   Chi tiết/Khử mờ/Đèn bù sáng, ánh sáng, hạt và khung, nên mỗi màu phim nhận một ảnh đủ sáng và rõ nét:
   - Cứu sáng: đo ảnh (trung vị có trọng số giữa khung, phần trăm vùng tối, vùng sáng giữa ảnh, điểm sáng nhất) rồi
     nâng tông bằng một đường cong giữ đen (không bạc đen như gamma thuần) để trung vị về ≈ 0,40, không đẩy vùng sáng
     giữa ảnh quá 0,93 (chân dung flash đêm giữ không khí đêm), rồi Đèn bù sáng cục bộ (RayClarity fill) cho mảng
     tối còn lại; ảnh ngược sáng nhận đèn bù mạnh hơn. Ảnh ngược sáng thật (trời/nền rất sáng, giữa khung tối) còn được mở
     bóng người (v206, openSilhouette): mặt đứng ngược trời thấy rõ, trời giữ nguyên. Ảnh đủ sáng: không đổi điểm ảnh nào.
   - Cứu nét: đo độ mờ của cạnh trên ảnh thử cỡ cố định 1280 px (RayAILightRecovery.focusMeasure/focusPlan, như AI
     Composer v179) nên ảnh xem trước và ảnh lưu cỡ đầy đủ cùng một kế hoạch; chỉ khi ảnh mờ thật (σ ≥ 0,95 px, đủ
     cạnh tin cậy) mới giải chập (RayLightRecoveryRestoration, tầng focus: Wiener + TV chống gợn). Ảnh nét: bỏ qua.
   Kết quả được nhớ theo dấu vân điểm ảnh đầu vào + thông số (đổi màu, đổi thanh trượt sau bước này không tính lại);
   ảnh nhỏ preset và khung nháp lúc kéo thanh chưa có sẵn kết quả thì chỉ cứu sáng (giải chập để lần dựng đầy đủ).
   - Sáng mặt & người (v236, khóa rescueFace −1…1): 0 = đúng mức RAY tự đặt như trước. Kéo sang trái: bớt phần đèn RAY tự
     chiếu vào người. Kéo sang phải: thêm flash vào mặt và người, ảnh đủ sáng cũng dùng được (RayPersonRescueCore.flash).
   - Giữ đen sâu (v239, khóa rescueDeep 0…1): cứu sáng xong thì chỗ vốn đã đen (trời đêm, tóc, áo đen, góc phòng) trở lại
     gần mức cũ, nên ảnh đêm vẫn là đêm và hạt nhiễu trong vùng đen không nổi lên. 0 = như trước. Người trong bóng vẫn có
     đèn riêng (RayPersonRescue) nên không bị giữ tối theo.
   - Giữ nếp (v246, khóa rescueFold 0…1): nâng sáng theo NỀN SÁNG quanh mỗi điểm chứ không theo từng điểm, nên nếp váy trắng,
     khối mặt, vân mây không bị ép phẳng khi ảnh sáng lên; ảnh đêm có đèn được nhận ra và chỉ sáng vừa đủ, trời vẫn đen.
     0 = như trước, nên ảnh và công thức đã lưu không đổi điểm ảnh nào. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(root,node?{clarity:()=>require('./clarity-core.js'),focus:()=>require('./ai-light-recovery.js'),restore:()=>require('./light-recovery-restoration.js'),person:()=>require('./person-rescue-core.js')}:{clarity:()=>root.RayClarity,focus:()=>root.RayAILightRecovery,restore:()=>root.RayLightRecoveryRestoration,person:()=>root.RayPersonRescueCore});
 if(node)module.exports=api;
 else{
  root.RayFilmRescue=api;P.rescueLight=0;P.rescueSharp=0;P.rescueFace=0;P.rescueDeep=0;P.rescueFold=0;
  const previous=bodyWarp;bodyWarp=function(c,W,H){const result=previous(c,W,H);api.applyToContext(c,W,H,P);return result;};
  // Thanh trượt chỉ trong bản Gọn màu (bản 90 màu giữ nguyên giao diện); đặt ngay trên "Độ nét".
  const mount=()=>{
   if(root.RAY_FILTER_SET!=='curated'||typeof addSliders!=='function'||typeof document==='undefined')return;
   const host=document.getElementById?.('grpFilm');if(!host||host.querySelector('input[data-k="rescueLight"]'))return;
   addSliders(host,api.SLIDERS);const sharp=host.querySelector('input[data-k="sharp"]')?.closest('.row');
   if(sharp)for(const [key]of api.SLIDERS){const row=host.querySelector('input[data-k="'+key+'"]')?.closest('.row');if(row)sharp.before(row);}
   if(typeof syncControls==='function')try{syncControls();}catch{}
  };
  if(typeof document!=='undefined'&&document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
 }
})(typeof globalThis!=='undefined'?globalThis:this,(root,engines)=>{
 'use strict';
 const SLIDERS=[['rescueLight','Cứu sáng tự động',0,1],['rescueDeep','Giữ đen sâu khi cứu sáng',0,1],['rescueSharp','Cứu nét tự động',0,1]];
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const PROBE=1280,MEASURE=1100,MIN_SHARP=600,TARGET=.40,HIGH=.93,TOE=.04;
 // Đường cong nâng tông giữ đen: f(0)=0, f(1)=1, dốc hữu hạn ở đen (toe), g < 1 nâng vùng tối/trung nhiều hơn vùng sáng.
 const curve=(x,g)=>(Math.pow(x+TOE,g)-Math.pow(TOE,g))/(Math.pow(1+TOE,g)-Math.pow(TOE,g));
 function solve(x,target,lo=.2){if(x>=target)return 1;let a=lo,b=1;for(let k=0;k<28;k++){const m=(a+b)/2;if(curve(x,m)>target)a=m;else b=m;}return(a+b)/2;}
 // Thu nhỏ theo trung bình vùng (giữ đúng độ mờ của cạnh ở cỡ thử), không cần canvas.
 function shrink(img,max){
  const {data:d,width:W,height:H}=img,s=Math.min(1,max/Math.max(W,H));if(s>=1)return img;
  const w=Math.max(1,Math.round(W*s)),h=Math.max(1,Math.round(H*s)),acc=new Float32Array(w*h*3),n=new Float32Array(w*h),cx=new Int32Array(W);
  for(let x=0;x<W;x++)cx[x]=Math.min(w-1,(x*w/W)|0);
  for(let y=0;y<H;y++){const row=Math.min(h-1,(y*h/H)|0)*w;for(let x=0,i=y*W*4;x<W;x++,i+=4){const k=row+cx[x];acc[k*3]+=d[i];acc[k*3+1]+=d[i+1];acc[k*3+2]+=d[i+2];n[k]++;}}
  const out=new Uint8ClampedArray(w*h*4);for(let k=0;k<w*h;k++){const m=n[k]||1;out[k*4]=acc[k*3]/m+.5;out[k*4+1]=acc[k*3+1]/m+.5;out[k*4+2]=acc[k*3+2]/m+.5;out[k*4+3]=255;}
  return{data:out,width:w,height:h};
 }
 // Đo sáng trên lưới ≤ 256 px: trung vị có trọng số giữa khung (người thường đứng giữa), phần vùng tối, vùng sáng
 // giữa ảnh (phân vị 90 trong khung giữa) và điểm sáng nhất (phân vị 99) để nhận ra ảnh ngược sáng.
 function meter(img){
  const g=shrink(img,256),{data:d,width:w,height:h}=g,N=w*h,Y=new Float32Array(N),Wt=new Float32Array(N),C=[];let tot=0,dark=0,clip=0,bright=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,i=k*4,l=(d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722)/255,u=(x+.5)/w-.5,v=(y+.5)/h-.52,wt=.25+Math.exp(-(u*u/.1568+v*v/.18));
   Y[k]=l;Wt[k]=wt;tot+=wt;if(l<.16)dark+=wt;if(l>.97)clip++;if(l>.5)bright++;if(Math.abs(u)<.22&&Math.abs(v)<.3)C.push(l);}
  const order=Array.from({length:N},(_,k)=>k).sort((a,b)=>Y[a]-Y[b]);
  let acc=0,key=1;for(const k of order){acc+=Wt[k];if(acc>=tot/2){key=Y[k];break;}}
  C.sort((a,b)=>a-b);const q=(list,p)=>list.length?list[Math.min(list.length-1,Math.floor(p*(list.length-1)))]:0;
  return{key,dark:dark/tot,clip:clip/N,bright:bright/N,p99:Y[order[Math.min(N-1,Math.floor(.99*(N-1)))]],center90:q(C,.9)};
 }
 // Kế hoạch cứu sáng (g của đường cong, mức đèn bù) — không phụ thuộc cỡ ảnh.
 // deep (v239): giữ đen sâu thì vùng sáng giữa ảnh (mặt được đánh flash) cũng chỉ lên tới ≈ 0,84, nên mặt còn khối và nét.
 // night (v246): ảnh đêm có đèn không cần sáng như ban ngày; mặt cũng dừng sớm hơn nên không bệt và không đỏ.
 function lightPlan(m,deep=0,night=0){
  const top=HIGH-.09*clamp(Number(deep)||0)-.08*night;let g=solve(Math.max(.02,m.key),TARGET-.2*night);
  if(m.center90>=top)g=1;else if(m.center90>.5){let a=g,b=1;for(let k=0;k<24;k++){const mid=(a+b)/2;if(curve(m.center90,mid)>top)a=mid;else b=mid;}g=Math.max(g,(a+b)/2);}
  g=Math.max(.3,g);
  const back=smooth(.82,.97,m.p99)*smooth(.12,.35,m.dark);// trời/nền rất sáng + mảng tối lớn: ngược sáng
  const fill=clamp(.55*smooth(.08,.4,m.dark)*Math.max(smooth(.98,.6,g),back)+.15*back,0,.6);
  // Ngược sáng thật: nền/trời rất sáng, mảng tối lớn, mà giữa khung không sáng (chân dung flash đêm thì giữa khung sáng).
  const sil=back*(1-smooth(.72,.9,m.center90));
  return{g:+g.toFixed(4),fill:+fill.toFixed(4),sil:+sil.toFixed(4)};
 }
 // Đêm có đèn (0…1): phần lớn khung đen, chỉ vài chỗ sáng nhỏ nhưng sáng thật. Ngược sáng ban ngày có mảng trời lớn nên không phải đêm;
 // ảnh thiếu sáng đều cả khung không có chỗ nào sáng thật nên vẫn được cứu đủ.
 const nightOf=m=>smooth(.42,.62,m?.dark||0)*(1-smooth(.16,.32,m?.bright??1))*smooth(.68,.84,m?.p99||0);
 // Kế hoạch cứu nét: đo trên ảnh thử cỡ cố định 1280 px (như AI Composer v179). Ảnh nhỏ hơn ~1100 px không đủ chi tiết
 // để phân biệt ảnh mờ với ảnh thu nhỏ (đo ở 800 px nhận nhầm ảnh nét là mờ), nên không đo và không giải chập.
 // seen (v237): thêm số đo có dò vệt rung, chỉ để MỜI chữa rung (frame-ai.js). Kế hoạch dựng ảnh vẫn như cũ nên ảnh đã lưu
 // không đổi điểm ảnh nào.
 function focusPlan(img,seen=null){
  const A=engines.focus();if(!A?.focusMeasure||!A?.focusPlan)return null;
  if(Math.max(img.width,img.height)<MEASURE)return null;
  const m=A.focusMeasure(shrink(img,PROBE),null),p=m&&A.focusPlan(m,false);if(seen&&m)seen.trail=A.focusPlan(m,false,true);if(!p||!(p.need>.08)||!(p.confidence>=.35))return null;
  // Rung máy chỉ tin khi đủ cạnh; nếu không, chỉ giải chập vùng tròn (an toàn hơn, không vệt sóng theo hướng).
  if(p.motion>0&&p.confidence<.5){delete p.motion;delete p.angle;}
  if(!(p.radius>0||p.motion>0))return null;
  return p;
 }
 // Trong app: đo trên ảnh gốc giữ lại (biến `source` của trình chỉnh ảnh), vẽ xuống 1280 px với nội suy chất lượng cao,
 // nên ảnh xem trước (≈ 1170 px trên iPhone), bản tinh (≈ 1460 px) và ảnh lưu cỡ đầy đủ dùng đúng một kế hoạch.
 const sourcePlans=typeof WeakMap==='function'?new WeakMap():null,shakes=typeof WeakMap==='function'?new WeakMap():null;
 function sourceFocus(image){
  let src=null;try{src=typeof source!=='undefined'?source:null;}catch{src=null;}
  const L=src&&Number(src.width)>0&&Number(src.height)>0?Math.max(src.width,src.height):0,doc=root?.document;
  if(L>=MEASURE&&sourcePlans&&typeof doc?.createElement==='function'){
   if(sourcePlans.has(src))return sourcePlans.get(src);
   let p=null;const c=doc.createElement('canvas'),k=Math.min(1,PROBE/L);
   try{c.width=Math.max(1,Math.round(src.width*k));c.height=Math.max(1,Math.round(src.height*k));const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(src,0,0,c.width,c.height);const im=x.getImageData(0,0,c.width,c.height);const seen={};p=focusPlan({data:im.data,width:c.width,height:c.height},seen);if(seen.trail)shakes.set(src,seen.trail);}
   catch{p=null;}finally{c.width=c.height=0;}
   sourcePlans.set(src,p);return p;
  }
  return focusPlan(image);
 }
 function plan(img,{light=true,sharp=true}={}){
  const m=meter(img);return{meter:m,light:light?lightPlan(m):null,focus:sharp?focusPlan(img):null};
 }
 const LIN=new Float32Array(256);for(let i=0;i<256;i++){const v=i/255;LIN[i]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}
 // Nâng tông theo độ sáng (giữ sắc màu): mọi kênh nhân cùng tỉ lệ f(Y)/Y; kênh vượt trắng thì kéo về xám cùng độ sáng;
 // vùng tối được nâng nhiều thì bớt bão hòa một chút (đỡ rực như ảnh tăng ISO).
 function lift(image,g,amount){
  const gg=1-(1-g)*amount;if(gg>.995)return;const d=image.data,T=new Float32Array(256);for(let k=0;k<256;k++)T[k]=curve(k/255,gg)*255;
  for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const r=d[i],gr=d[i+1],b=d[i+2],y=.2126*r+.7152*gr+.0722*b,yi=y|0,f=y-yi,out=yi>=255?T[255]:T[yi]+(T[yi+1]-T[yi])*f;
   if(y<.5){d[i]=d[i+1]=d[i+2]=out;continue;}
   const k=out/y;let R=r*k,G=gr*k,B=b*k;const mx=R>G?(R>B?R:B):(G>B?G:B);
   if(mx>255){const t=(mx-255)/(mx-out+1e-6);R+=(out-R)*t;G+=(out-G)*t;B+=(out-B)*t;}
   const ds=clamp((k-1.3)/2)*.5;if(ds>0){R+=(out-R)*ds;G+=(out-G)*ds;B+=(out-B)*ds;}
   d[i]=R;d[i+1]=G;d[i+2]=B;}
 }
 // Nâng tông giữ nếp (v246): nền sáng lấy bằng guided filter trên lưới ≤ 200 ô (theo cạnh nên không quầng), đường cong chỉ áp lên
 // nền; phần chênh của từng điểm so với nền (nếp vải, khối mặt, sợi tóc) giữ gần đủ ở vùng sáng, và ở vùng tối chỉ phóng vừa phải
 // nên hạt nhiễu không nổi. Chỗ vốn đã sáng (mặt có đèn, áo trắng) chỉ nhích nhẹ, ảnh đêm gần như đứng yên. fold trộn giữa cách cũ (0) và cách này (1).
 function liftFold(image,g,amount,fold,night=0){
  const gg=1-(1-g)*amount;if(gg>.995)return;
  const {data:d,width:W,height:H}=image,long=Math.min(200,Math.max(W,H)),GW=Math.max(2,Math.min(W,Math.round(long*W/Math.max(W,H)))),GH=Math.max(2,Math.min(H,Math.round(long*H/Math.max(W,H)))),N=GW*GH;
  const I=new Float32Array(N),II=new Float32Array(N),n=new Float32Array(N),cx=new Int32Array(W);for(let x=0;x<W;x++)cx[x]=Math.min(GW-1,Math.floor(x*GW/W));
  for(let y=0;y<H;y++){const row=Math.min(GH-1,Math.floor(y*GH/H))*GW;for(let x=0,i=y*W*4;x<W;x++,i+=4){if(!d[i+3])continue;const k=row+cx[x],l=(d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722)/255;I[k]+=l;II[k]+=l*l;n[k]++;}}
  for(let k=0;k<N;k++){const m=n[k]||1;I[k]/=m;II[k]/=m;}
  const r=Math.max(1,Math.round(Math.max(GW,GH)*.035)),eps=.012,mI=new Float32Array(N),mII=new Float32Array(N),tmp=new Float32Array(N),A=new Float32Array(N),B=new Float32Array(N),fa=new Float32Array(N),fb=new Float32Array(N);
  box(I,mI,tmp,GW,GH,r);box(II,mII,tmp,GW,GH,r);for(let k=0;k<N;k++){const v=Math.max(0,mII[k]-mI[k]*mI[k]),a=v/(v+eps);A[k]=a;B[k]=mI[k]*(1-a);}box(A,fa,tmp,GW,GH,r);box(B,fb,tmp,GW,GH,r);
  const M=1024,CV=new Float32Array(M+1),SL=new Float32Array(M+1);for(let k=0;k<=M;k++){const x=k/M,c=curve(x,gg);CV[k]=Math.max(k?CV[k-1]:0,x+(c-x)*(1-(.5+.4*night)*smooth(.38,.78,x)));}
  for(let k=0;k<=M;k++){const a=Math.max(0,k-4),b=Math.min(M,k+4),t=(CV[b]-CV[a])*M/(b-a);SL[k]=t<1?.92+.08*t:Math.min(1.45,1+(t-1)*.45);}
  const X=new Int32Array(W),FX=new Float32Array(W);for(let x=0;x<W;x++){const u=clamp((x+.5)*GW/W-.5,0,GW-1),x0=Math.min(GW-2,Math.floor(u));X[x]=x0;FX[x]=u-x0;}
  const ra=new Float32Array(GW),rb=new Float32Array(GW);
  for(let y=0;y<H;y++){
   const v=clamp((y+.5)*GH/H-.5,0,GH-1),y0=Math.min(GH-2,Math.floor(v)),fy=v-y0;for(let x=0;x<GW;x++){const k=y0*GW+x;ra[x]=fa[k]+(fa[k+GW]-fa[k])*fy;rb[x]=fb[k]+(fb[k+GW]-fb[k])*fy;}
   for(let x=0,i=y*W*4;x<W;x++,i+=4){
    if(!d[i+3])continue;const r0=d[i],g0=d[i+1],b0=d[i+2],l=(r0*.2126+g0*.7152+b0*.0722)/255;
    const plain=CV[(l*M+.5)|0];if(l<.002){d[i]=d[i+1]=d[i+2]=plain*255;continue;}
    const x0=X[x],fx=FX[x],base=clamp((ra[x0]+(ra[x0+1]-ra[x0])*fx)*l+rb[x0]+(rb[x0+1]-rb[x0])*fx,0,1),q=(base*M+.5)|0;
    let out=plain+(CV[q]+(l-base)*SL[q]-plain)*fold;if(out>.94)out=.94+(out-.94)/(1+(out-.94)*8);out=clamp(out,Math.min(l,plain)*.9,1);
    const k=out/l,o=out*255;let R=r0*k,G=g0*k,Bb=b0*k;const mx=R>G?(R>Bb?R:Bb):(G>Bb?G:Bb);
    if(mx>255){const t=(mx-255)/(mx-o+1e-6);R+=(o-R)*t;G+=(o-G)*t;Bb+=(o-Bb)*t;}
    const ds=clamp((k-1.3)/2)*.5;if(ds>0){R+=(o-R)*ds;G+=(o-G)*ds;Bb+=(o-Bb)*ds;}
    d[i]=R;d[i+1]=G;d[i+2]=Bb;
   }
  }
 }
 function sharpen(image,p,amount,clip){
  const R=engines.restore();if(!R?.apply)return false;
  const o={version:2,stage:'focus',strength:+clamp((p.motion>0?.62:.8)*p.need).toFixed(4),confidence:+clamp(p.confidence).toFixed(4),preserveGrain:false,blur:0,clippingRisk:+clamp(clip*4).toFixed(4),lumaNoise:0,chromaNoise:0,scope:'scene',radius:p.radius};
  if(p.motion>0){o.motion=p.motion;o.angle=p.angle>=180?0:p.angle;}
  const before=p.motion>0?new Uint8ClampedArray(image.data):null;
  R.apply(image,o,{amount});
  if(before)calmAlong(image,before,p.motion*Math.max(image.width,image.height)*.25,o.angle);
  return true;
 }
 // Gỡ rung dùng một vệt rung cho cả ảnh. Vật chuyển động riêng (bàn tay đang vẫy) có vệt nhòe theo hướng khác; gỡ rung
 // làm các vệt ấy sắc lại thành sọc mảnh, sát nhau. Làm mượt phần làm nét dọc hướng rung bằng chuông Gauss, độ rộng 0,25
 // vệt (v206; v205 dùng hộp nửa vệt còn vài đường mờ ở mép ngón tay — hộp có thùy phụ nên vẫn khuếch đại một vài tần số):
 // sọc mảnh mất đi, vân vật không bị đẩy lên; mép thật vẫn nét hơn gốc rõ (mắt, sợi tóc, bậc thang).
 function calmAlong(image,before,w,angle){
  const {data:d,width:W,height:H}=image,N=W*H,r=Math.max(1,Math.ceil(2.5*w)),ca=Math.cos(angle*Math.PI/180),sa=Math.sin(angle*Math.PI/180);
  const D=new Float32Array(N*3);for(let n=0,i=0;n<N;n++,i+=4){D[n*3]=d[i]-before[i];D[n*3+1]=d[i+1]-before[i+1];D[n*3+2]=d[i+2]-before[i+2];}
  const K=2*r+1,tu=new Float32Array(K),tv=new Float32Array(K),tw=new Float32Array(K);let ts=0;for(let k=0;k<K;k++){tu[k]=(k-r)*ca;tv[k]=(k-r)*sa;tw[k]=Math.exp(-.5*((k-r)/w)**2);ts+=tw[k];}for(let k=0;k<K;k++)tw[k]/=ts;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   let a=0,b=0,c=0;
   for(let k=0;k<K;k++){let xx=x+tu[k],yy=y+tv[k];xx=xx<0?0:xx>W-1.001?W-1.001:xx;yy=yy<0?0:yy>H-1.001?H-1.001:yy;
    const x0=xx|0,y0=yy|0,fx=xx-x0,fy=yy-y0,i=(y0*W+x0)*3,j=i+3,m=i+W*3,l=m+3,w00=(1-fx)*(1-fy),w10=fx*(1-fy),w01=(1-fx)*fy,w11=fx*fy;
    const t=tw[k];a+=(D[i]*w00+D[j]*w10+D[m]*w01+D[l]*w11)*t;b+=(D[i+1]*w00+D[j+1]*w10+D[m+1]*w01+D[l+1]*w11)*t;c+=(D[i+2]*w00+D[j+2]*w10+D[m+2]*w01+D[l+2]*w11)*t;}
   const q=(y*W+x)*4;if(!d[q+3])continue;d[q]=before[q]+a;d[q+1]=before[q+1]+b;d[q+2]=before[q+2]+c;
  }
 }
 // Mở bóng người ngược sáng. Đèn bù sáng (RayClarity fill) cố ý chừa mảng tối ít màu (áo khoác, tóc đen) nên mặt người
 // đứng ngược trời — tối và ít màu — cũng bị chừa. Ở ảnh ngược sáng thật (xem lightPlan.sil) mở các vùng có nền tối
 // về khoảng 0,30: nền sáng mượt theo cạnh (guided filter trên lưới ≤ 160 ô, nội suy theo độ sáng từng điểm) nên trời
 // sát mép người không bị kéo theo, không quầng; nhân trong không gian tuyến tính, hơi ấm (bóng nhận ánh trời lạnh),
 // vùng sáng trong bóng (viền tóc nắng) cuộn mềm, không cháy thêm.
 const LINR=new Float32Array(256);for(let i=0;i<256;i++){const v=i/255;LINR[i]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}
 const SRGB=new Uint8ClampedArray(4096);for(let i=0;i<4096;i++){const v=i/4095;SRGB[i]=Math.round((v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)*255);}
 function box(src,dst,tmp,W,H,r){
  for(let pass=0;pass<2;pass++){const a=pass?tmp:src,b=pass?dst:tmp;
   if(!pass)for(let y=0;y<H;y++){let s=0;const o=y*W;for(let x=-r;x<=r;x++)s+=a[o+Math.min(W-1,Math.max(0,x))];for(let x=0;x<W;x++){b[o+x]=s/(2*r+1);s+=a[o+Math.min(W-1,x+r+1)]-a[o+Math.max(0,x-r)];}}
   else for(let x=0;x<W;x++){let s=0;for(let y=-r;y<=r;y++)s+=a[Math.min(H-1,Math.max(0,y))*W+x];for(let y=0;y<H;y++){b[y*W+x]=s/(2*r+1);s+=a[Math.min(H-1,y+r+1)*W+x]-a[Math.max(0,y-r)*W+x];}}}
 }
 function openSilhouette(image,amount){
  const {data:d,width:W,height:H}=image,long=Math.min(160,Math.max(W,H)),GW=Math.max(2,Math.min(W,Math.round(long*W/Math.max(W,H)))),GH=Math.max(2,Math.min(H,Math.round(long*H/Math.max(W,H)))),N=GW*GH;
  const I=new Float32Array(N),n=new Float32Array(N),cx=new Int32Array(W);for(let x=0;x<W;x++)cx[x]=Math.min(GW-1,Math.floor(x*GW/W));
  for(let y=0;y<H;y++){const row=Math.min(GH-1,Math.floor(y*GH/H))*GW;for(let x=0,i=y*W*4;x<W;x++,i+=4){if(!d[i+3])continue;const k=row+cx[x];I[k]+=(d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722)/255;n[k]++;}}
  for(let k=0;k<N;k++)I[k]=n[k]?I[k]/n[k]:0;
  const r=Math.max(1,Math.round(Math.max(GW,GH)*.03)),eps=.02,mI=new Float32Array(N),mII=new Float32Array(N),sq=new Float32Array(N),tmp=new Float32Array(N),A=new Float32Array(N),B=new Float32Array(N),fa=new Float32Array(N),fb=new Float32Array(N);
  for(let k=0;k<N;k++)sq[k]=I[k]*I[k];box(I,mI,tmp,GW,GH,r);box(sq,mII,tmp,GW,GH,r);
  for(let k=0;k<N;k++){const v=Math.max(0,mII[k]-mI[k]*mI[k]),a=v/(v+eps);A[k]=a;B[k]=mI[k]*(1-a);}box(A,fa,tmp,GW,GH,r);box(B,fb,tmp,GW,GH,r);
  const target=LINR[Math.round(.30*255)],power=.8*amount,maxGain=1+4*amount,GN=2048,GAIN=new Float32Array(GN+1);
  for(let k=0;k<=GN;k++){const base=Math.max(.004,k/GN),bl=base<=.04045?base/12.92:((base+.055)/1.055)**2.4;GAIN[k]=bl>=target?1:1+(Math.min(maxGain,(target/bl)**power)-1)*smooth(.008,.05,base);}
  const X=new Int32Array(W),FX=new Float32Array(W);for(let x=0;x<W;x++){const u=clamp((x+.5)*GW/W-.5,0,GW-1),x0=Math.min(GW-2,Math.floor(u));X[x]=x0;FX[x]=u-x0;}
  const ra=new Float32Array(GW),rb=new Float32Array(GW);
  for(let y=0;y<H;y++){
   const v=clamp((y+.5)*GH/H-.5,0,GH-1),y0=Math.min(GH-2,Math.floor(v)),fy=v-y0;for(let x=0;x<GW;x++){const k=y0*GW+x;ra[x]=fa[k]+(fa[k+GW]-fa[k])*fy;rb[x]=fb[k]+(fb[k+GW]-fb[k])*fy;}
   for(let x=0,i=y*W*4;x<W;x++,i+=4){
    if(!d[i+3])continue;const r0=d[i],g0=d[i+1],b0=d[i+2],l=(r0*.2126+g0*.7152+b0*.0722)/255,x0=X[x],fx=FX[x];
    const base=clamp((ra[x0]+(ra[x0+1]-ra[x0])*fx)*l+rb[x0]+(rb[x0+1]-rb[x0])*fx,0,1),g=GAIN[(base*GN+.5)|0];if(g<1.004)continue;
    const w=Math.min(1,(g-1)/3)*amount;let R=LINR[r0]*g*(1+.05*w),G=LINR[g0]*g*(1+.01*w),Bb=LINR[b0]*g*(1-.08*w);
    {const Y=R*.2126+G*.7152+Bb*.0722,k=1-.25*w;R=Y+(R-Y)*k;G=Y+(G-Y)*k;Bb=Y+(Bb-Y)*k;}
    const peak=Math.max(R,G,Bb),knee=.55,cap=Math.max(r0,g0,b0)>=254?1:.97;if(peak>knee){const room=cap-knee,ex=peak-knee,sc=(knee+room*ex/(room+ex))/peak;R*=sc;G*=sc;Bb*=sc;}
    d[i]=SRGB[Math.min(4095,Math.round(R*4095))];d[i+1]=SRGB[Math.min(4095,Math.round(G*4095))];d[i+2]=SRGB[Math.min(4095,Math.round(Bb*4095))];
   }
  }
 }
 // Áp lên ImageData {data,width,height}. amounts: {light,sharp} 0…1. skipSharp: bỏ giải chập (bản nháp).
 // person (v208): kế hoạch đèn bù cho người đứng trong bóng (RayPersonRescueCore). Đèn người và đường cong cả khung chia
 // nhau việc: người chỉ được mở tới mức mà sau đường cong da mặt vừa đủ sáng (không cộng dồn thành sương xám); nền trời
 // sáng thì đường cong nhẹ đi (người đã có đèn riêng, hoàng hôn vẫn là hoàng hôn), đèn bù mảng tối chỉ còn một phần.
 // keep (v236): phần đèn người còn giữ khi kéo Sáng mặt & người sang trái (1 = như RAY tự đặt); nền vẫn sáng như cũ.
 // Giữ đen (v239): trả lại độ tối cũ theo độ sáng của chính điểm ảnh trước khi nâng. Trọng số tăng dần theo độ sáng nên thứ tự
 // sáng tối không đảo. Ảnh có đèn/nắng thật (điểm sáng nhất gần trắng) giữ mạnh; ảnh thiếu sáng đều cả khung chỉ giữ một phần,
 // vì ở đó chỗ tối là cảnh cần nhìn thấy chứ không phải bóng đêm.
 const holdOf=(deep,m)=>clamp(Number(deep)||0)*(.4+.6*smooth(.74,.9,m?.p99||0));
 function holdBlack(image,before,hold){
  const d=image.data,W=new Float32Array(256);for(let k=0;k<256;k++)W[k]=1-hold*.94*(1-smooth(.02,.25,k/255));
  for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const l=(before[i]*.2126+before[i+1]*.7152+before[i+2]*.0722+.5)|0,w=W[l];if(w>.996)continue;d[i]=before[i]+(d[i]-before[i])*w;d[i+1]=before[i+1]+(d[i+1]-before[i+1])*w;d[i+2]=before[i+2]+(d[i+2]-before[i+2])*w;}
 }
 function apply(image,{light=0,sharp=0,skipSharp=false,unit,person=null,keep=1,deep=0,fold=0}={},known=null){
  light=clamp(Number(light)||0);sharp=clamp(Number(sharp)||0);fold=clamp(Number(fold)||0);if(!(light>.001||sharp>.001))return{changed:false};
  let p=known||plan(image,{light:light>.001,sharp:sharp>.001&&!skipSharp}),lit=false;
  const night=fold>.001&&p.meter?nightOf(p.meter)*fold:0;if(night>0)deep=Math.max(clamp(Number(deep)||0),night);
  if(deep>.001&&light>.001&&p.meter)p={...p,light:lightPlan(p.meter,deep,night)};
  if(person&&light>.001&&p.light){const shared=share(p,person,image);lit=openPerson(image,person,light,shared.part*keep);if(lit||keep<1)p={...p,light:shared.light};}let changed=lit;
  if(sharp>.001&&!skipSharp&&p.focus)changed=sharpen(image,p.focus,sharp,p.meter.clip)||changed;
  if(light>.001&&p.light){
   const hold=holdOf(deep,p.meter),before=hold>.004&&(p.light.g<.995||p.light.fill*light>.01||p.light.sil>0)?new Uint8ClampedArray(image.data):null;
   if(p.light.g<.995){if(fold>.001)liftFold(image,p.light.g,light,fold,night);else lift(image,p.light.g,light);changed=true;}
   const fill=p.light.fill*light,C=engines.clarity();if(fill>.01&&C?.apply){C.apply(image,{fill,unit:unit??image.width/1200});changed=true;}
   const back=smooth(.2,.6,p.light.sil||0)*light;if(back>.01){openSilhouette(image,back);changed=true;}
   if(before)holdBlack(image,before,hold);
  }
  return{changed,plan:p};
 }
 const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,display=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
 // Phần của đèn người (part 0…1) và đường cong còn lại cho cả khung, theo mặt cần sáng nhất.
 // Lớp màu thứ hai chồng lên cũng có Cứu sáng: người đã được mở ở lớp dưới thì chỉ bù phần còn thiếu (đo lại mặt trên ảnh đang vẽ).
 function share(p,field,image){
  const m=p.meter,sky=smooth(.82,.95,m.p99),g=1-(1-p.light.g)*(1-.55*sky),want=clamp(display(field.goal),.05,.9);
  let a=0,b=want;for(let k=0;k<24;k++){const mid=(a+b)/2;if(curve(mid,g)<want)a=mid;else b=mid;}const goal=linear((a+b)/2);
  let part=0;for(const q of field.people)if(q.ev>.05){const all=Math.log2(field.goal/Math.max(4e-4,q.level)),now=image?levelAt(image,q):0,from=now>q.level*1.6?now:q.level;part=Math.max(part,all>.05?Math.log2(goal/Math.max(4e-4,from))/all:0);}
  return{part:clamp(part),light:{g,fill:p.light.fill*.25,sil:0}};
 }
 // Độ sáng tuyến tính (trung vị) quanh tâm mặt trên ảnh đang vẽ.
 function levelAt(image,q){
  if(!(q.r>0))return 0;const W=image.width,H=image.height,d=image.data,R=q.r*Math.max(W,H)*.6,v=[];
  for(let j=-6;j<7;j++)for(let i=-6;i<7;i++){if(i*i+j*j>40)continue;const x=Math.round(q.cx*W+i*R/6.5),y=Math.round(q.cy*H+j*R/6.5);if(x<0||y<0||x>=W||y>=H)continue;const k=(y*W+x)*4;v.push(.2126*LIN[d[k]]+.7152*LIN[d[k+1]]+.0722*LIN[d[k+2]]);}
  if(v.length<20)return 0;v.sort((a,b)=>a-b);return v[v.length>>1];
 }
 function openPerson(image,field,light,part=1){const R=root?.RayPersonRescue?.render||engines.person?.()?.render;return typeof R==='function'&&part>.02&&R(image,field,{amount:light*part})>0;}
 // ---- bộ nhớ: kế hoạch theo ảnh (nhỏ) và kết quả điểm ảnh (≤ 2,6 MP mỗi ảnh; ảnh nhỏ preset, bản nháp, bản xem trước
 // cùng được giữ, tổng ≤ 5,4 MP) ----
 const plans=[],results=[],ENTRY_PIXELS=2.6e6,TOTAL_PIXELS=5.4e6;
 function keepResult(entry){results.unshift(entry);let sum=0,n=0;while(n<results.length&&n<6&&(sum+=results[n].data.length/4)<=TOTAL_PIXELS)n++;results.length=Math.max(1,n);}
 function fingerprint(data,n){
  const words=new Uint32Array(data.buffer,data.byteOffset,n);let a=0x811c9dc5|0,b=0x9e3779b9|0;
  for(let i=0;i<n;i++){const v=words[i];a=Math.imul(a^v,16777619);b=Math.imul(((b<<5)|(b>>>27))^v,0x85ebca6b);}
  return(a>>>0).toString(36)+'.'+(b>>>0).toString(36);
 }
 function applyToContext(ctx,W,H,p){
  // v225: ảnh đã được "Cứu nét cả ảnh" (frame-ai.js) thì không giải chập thêm lần nữa.
  const light=clamp(Number(p?.rescueLight)||0),sharp=root?.RayFrameAI?.covers?.()?0:clamp(Number(p?.rescueSharp)||0),face=clamp(Number(p?.rescueFace)||0,-1,1),deep=clamp(Number(p?.rescueDeep)||0),fold=clamp(Number(p?.rescueFold)||0);
  if(!(light>.001||sharp>.001)){if(face>.001){const image=ctx.getImageData(0,0,W,H);const n=W*H;if(flash(image,face,n<=ENTRY_PIXELS&&image.data.byteOffset%4===0?W+'x'+H+':'+fingerprint(image.data,n):''))ctx.putImageData(image,0,0);}return;}
  const image=ctx.getImageData(0,0,W,H),n=W*H,draft=root?.RayPreview?.isDraft?.()===true||Math.max(W,H)<MIN_SHARP;
  const print=n<=ENTRY_PIXELS&&image.data.byteOffset%4===0?W+'x'+H+':'+fingerprint(image.data,n):'';
  let known=print?plans.find(e=>e.key===print)?.plan:null;
  if(!known){known=plan(image,{light:true,sharp:false});known.focus=undefined;if(print){plans.unshift({key:print,plan:known});plans.length=Math.min(plans.length,6);}}
  // Người trong bóng: kế hoạch có sẵn thì dùng ngay; đang tìm thì vẽ như trước, tìm xong ảnh tự vẽ lại.
  const person=light>.001&&root?.RayPersonRescue?.planFor?.(W,H,known.meter)||null;
  const keep=face<0?1+face:1,key=print?print+(person?'|'+person.id+(keep<1?'-'+keep.toFixed(2):''):'')+'|'+light.toFixed(3)+'|'+sharp.toFixed(3)+(deep>.001?'|den'+deep.toFixed(3):'')+(fold>.001?'|nep'+fold.toFixed(3):''):'';
  if(key){const hit=results.findIndex(e=>e.key===key);if(hit>=0){const [e]=results.splice(hit,1);results.unshift(e);image.data.set(e.data);if(face>.001)flash(image,face,key);ctx.putImageData(image,0,0);return;}}
  const wantSharp=sharp>.001&&!draft;
  if(wantSharp&&known.focus===undefined)known.focus=sourceFocus(image);
  const out=apply(image,{light,sharp,skipSharp:!wantSharp,unit:W/1200,person:person?.field||null,keep,deep,fold},known),lit=out.changed;
  // Bản nháp chưa giải chập thì không lưu (lần dựng đầy đủ sẽ tính bản có nét).
  if(lit&&key&&(wantSharp||!(sharp>.001)||known.focus===null))keepResult({key,data:new Uint8ClampedArray(image.data)});
  // Flash kéo tay phủ sau cùng, ngoài bộ nhớ: kéo thanh chỉ vẽ lại phần flash.
  if(face>.001&&flash(image,face,lit?key:print)||lit)ctx.putImageData(image,0,0);
 }
 function flash(image,amount,key){const R=root?.RayPersonRescue,f=R?.flashFor?.(image,key);return!!f&&engines.person?.()?.flash?.(image,f,{amount})>0;}
 return{VERSION:1,defaults:{rescueFace:0,rescueDeep:0,rescueFold:0},SLIDERS,curve,meter,nightOf,lightPlan,share,focusPlan,sourceFocus,focusOf:photo=>sourcePlans?.get(photo),shakeOf:photo=>shakes?.get(photo),plan,apply,applyToContext,clearCache(){plans.length=0;results.length=0;}};
});
