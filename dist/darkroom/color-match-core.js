/* =====================================================================
   RAY COLOR MATCH — bắt màu từ một ảnh mẫu bất kỳ, chạy ngay trên máy (không gửi ảnh đi đâu).
   1. Tìm phần ảnh trong ảnh chụp màn hình (bỏ thanh trạng thái, chữ, nút của app mạng xã hội).
   2. Đo ảnh mẫu và ảnh đang sửa trong OKLab: phân bố độ sáng, ám màu trên vùng gần trung tính theo
      từng dải sáng, độ rực theo dải sáng, sắc/độ rực/độ sáng theo từng dải màu.
   3. Dựng một "công thức" cùng dạng với các màu phim RAY (ray-film-looks.js): đường tông, độ rực theo
      độ sáng, quay sắc / độ rực / độ sáng theo dải màu, ám màu theo độ sáng. Chép theo vùng sáng tối và
      theo dải màu, không lấy trung bình cả ảnh: ảnh rừng không làm ảnh quán cà phê xanh lè; da được giữ.
   Công thức là 82 con số, lưu được vào nháp, lớp màu và "Màu của tôi".
   CODE ĐỘC LẬP — chạy trên trình duyệt và Node.
   ===================================================================== */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayColorMatchCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const VERSION=1,BINS=11,BANDS=12,LENGTH=1+BINS+BINS+BANDS*3+BINS+BINS+1;
 const clamp=(x,a,b)=>x<a?a:x>b?b:x,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 const LIN=new Float32Array(256);for(let i=0;i<256;i++){const v=i/255;LIN[i]=v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);}
 function oklab(r,g,b){
  const lr=LIN[r],lg=LIN[g],lb=LIN[b],l=Math.cbrt(.4122214708*lr+.5363325363*lg+.0514459929*lb),m=Math.cbrt(.2119034982*lr+.6806995451*lg+.1073969566*lb),s=Math.cbrt(.0883024619*lr+.2817188376*lg+.6299787005*lb);
  return[.2104542553*l+.7936177850*m-.0040720468*s,1.9779984951*l-2.4285922050*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s];
 }
 const hueOf=(a,b)=>(Math.atan2(b,a)*180/Math.PI+360)%360,angle=d=>((d%360)+540)%360-180;

 /* ---------- 1. Phần ảnh trong ảnh chụp màn hình ----------
    Hàng/cột giao diện: nền một màu trung tính đúng tuyệt đối (ảnh chụp màn hình không có nhiễu) với chữ, nút, ảnh đại diện nhỏ.
    Vùng tối của ảnh thật vẫn có nhiễu và chuyển sắc nên không bị nhầm.
    Giữ khối liền dài nhất không phải giao diện; khoảng hở nhỏ (dòng chữ chen giữa ảnh) được nối. */
 function lineStats(get,count,step){
  const seen=new Map(),px=[];
  for(let i=0;i<count;i+=step){const c=get(i);px.push(c);const key=(c[0]>>2)*4096+(c[1]>>2)*64+(c[2]>>2);seen.set(key,(seen.get(key)||0)+1);}
  let key=0,best=0;for(const [k,n] of seen)if(n>best){best=n;key=k;}
  const mode=[(key>>12)*4+2,((key>>6)&63)*4+2,(key&63)*4+2];let flat=0;
  for(const c of px)if(Math.abs(c[0]-mode[0])<=4&&Math.abs(c[1]-mode[1])<=4&&Math.abs(c[2]-mode[2])<=4)flat++;
  return{flat:flat/px.length,mid:.2126*mode[0]+.7152*mode[1]+.0722*mode[2],spread:Math.max(...mode)-Math.min(...mode)};
 }
 const isUI=s=>s.flat>=.97||s.flat>=.5&&s.spread<=12&&(s.mid<=60||s.mid>=225);
 function longestRun(flags,gap){
  let best=[0,flags.length],bestLen=-1,start=-1,last=-1;
  for(let i=0;i<=flags.length;i++){
   const photo=i<flags.length&&!flags[i];
   if(photo){if(start<0||i-last-1>gap)start=i;last=i;const len=last-start+1;if(len>bestLen){bestLen=len;best=[start,last+1];}}
  }
  return bestLen>0?best:[0,flags.length];
 }
 function detectPhoto(data,W,H){
  const px=(x,y)=>{const i=(y*W+x)*4;return[data[i],data[i+1],data[i+2]];};
  const sx=Math.max(1,Math.floor(W/240)),sy=Math.max(1,Math.floor(H/240));
  const rows=[];for(let y=0;y<H;y++)rows.push(isUI(lineStats(x=>px(x,y),W,sx)));
  const [y0,y1]=longestRun(rows,Math.round(H*.02));
  const cols=[];for(let x=0;x<W;x++)cols.push(isUI(lineStats(k=>px(x,y0+k),y1-y0,sy)));
  const [x0,x1]=longestRun(cols,Math.round(W*.02));
  const box={x:x0/W,y:y0/H,w:(x1-x0)/W,h:(y1-y0)/H};
  // Khối quá nhỏ nghĩa là không chắc: dùng cả ảnh, người dùng tự kéo khung.
  if(box.w*box.h<.12)return{x:0,y:0,w:1,h:1,found:false};
  return{...box,found:box.w*box.h<.985};
 }

 /* ---------- 2. Đo một ảnh ---------- */
 const QS=[.01,.03,.08,.15,.25,.35,.5,.65,.75,.85,.92,.97,.99];
 function measure(data,W,H,crop={x:0,y:0,w:1,h:1}){
  const x0=Math.max(0,Math.floor(crop.x*W)),y0=Math.max(0,Math.floor(crop.y*H)),x1=Math.min(W,Math.ceil((crop.x+crop.w)*W)),y1=Math.min(H,Math.ceil((crop.y+crop.h)*H));
  const area=Math.max(1,(x1-x0)*(y1-y0)),step=Math.max(1,Math.round(Math.sqrt(area/40000)));
  const LL=[],AA=[],BB=[],bins=Array.from({length:BINS},()=>({w:0,nw:0,a:0,b:0,c:0})),bands=Array.from({length:BANDS},()=>({w:0,s:0,co:0,c:0,l:0}));
  const split=L=>{const f=clamp(L,0,1)*(BINS-1),k=Math.min(BINS-2,Math.floor(f));return[k,f-k];};
  const chromaByBin=Array.from({length:BINS},()=>[]);
  for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){
   const i=(y*W+x)*4;if(data[i+3]<128)continue;
   const [L,a,b]=oklab(data[i],data[i+1],data[i+2]);LL.push(L);AA.push(a);BB.push(b);chromaByBin[Math.round(clamp(L,0,1)*(BINS-1))].push(Math.hypot(a,b));
  }
  const n=LL.length;if(!n)throw Error('Ảnh mẫu chưa có điểm ảnh để đo.');
  // Ám màu của dải sáng: đo trên các điểm ít màu nhất của dải đó (tường, đường, áo trắng, trời mù).
  // Ảnh nhuộm đèn vàng toàn bộ không có điểm xám thật: ngưỡng "gần trung tính" giãn theo 20% điểm ít màu nhất
  // của dải (tối đa 0,07, để ảnh toàn lá xanh không bị coi là ám xanh). Mỗi điểm góp vào hai dải kề nhau.
  const sigma=chromaByBin.map(list=>{if(list.length<8)return .035;list.sort((p,q)=>p-q);return clamp(list[Math.floor(list.length*.2)]*1.3,.035,.07);});
  for(let i=0;i<n;i++){
   const L=LL[i],a=AA[i],b=BB[i],C=Math.hypot(a,b),[k,t]=split(L);
   for(const [j,w] of [[k,1-t],[k+1,t]]){const s=bins[j],wn=w*Math.exp(-(C/sigma[j])*(C/sigma[j]));s.w+=w;s.nw+=wn;s.a+=wn*a;s.b+=wn*b;}
  }
  const castA=bins.map(s=>s.nw?s.a/s.nw:0),castB=bins.map(s=>s.nw?s.b/s.nw:0);
  // Độ rực và sắc đo so với điểm trắng của chính ảnh (bỏ ám đèn): ảnh đèn vàng không bị coi là "rực" chỉ vì ám cam.
  const Cs=new Float32Array(n);let chromatic=0,skin=0,meanC=0;
  for(let i=0;i<n;i++){
   const L=LL[i],[k,t]=split(L),a=AA[i]-(castA[k]*(1-t)+castA[k+1]*t),b=BB[i]-(castB[k]*(1-t)+castB[k+1]*t),C=Math.hypot(a,b),h=hueOf(a,b);
   Cs[i]=C;meanC+=C/n;bins[k].c+=(1-t)*C;bins[k+1].c+=t*C;
   const wc=smooth(.02,.06,C);if(wc<=0)continue;chromatic+=wc;
   if(Math.abs(angle(h-58))<22&&C<.15&&L>.3&&L<.9)skin+=wc;
   for(let j=0;j<BANDS;j++){const d=angle(h-j*30);if(Math.abs(d)>54)continue;const w=wc*Math.exp(-.5*(d/18)*(d/18)),r=h*Math.PI/180,s=bands[j];s.w+=w;s.s+=w*Math.sin(r);s.co+=w*Math.cos(r);s.c+=w*C;s.l+=w*L;}
  }
  const sortedL=Float32Array.from(LL).sort(),sortedC=Cs.slice().sort(),q=(arr,p)=>arr[Math.min(arr.length-1,Math.max(0,Math.round(p*(arr.length-1))))];
  return{
   n,L:QS.map(p=>q(sortedL,p)),chroma75:q(sortedC,.75),meanC,chromatic:chromatic/n,skin:chromatic?skin/chromatic:0,
   bins:bins.map((s,i)=>({weight:s.w/n,neutral:s.nw/n,a:castA[i],b:castB[i],chroma:s.w?s.c/s.w:0})),
   bands:bands.map(s=>({mass:chromatic?s.w/chromatic:0,hue:s.w?hueOf(s.co,s.s):0,chroma:s.w?s.c/s.w:0,light:s.w?s.l/s.w:0}))
  };
 }

 /* ---------- 3. Dựng công thức ---------- */
 const X=Array.from({length:BINS},(_,i)=>i/(BINS-1));
 function interp(xs,ys,v){if(v<=xs[0])return ys[0];if(v>=xs[xs.length-1])return ys[ys.length-1];let i=0;while(v>xs[i+1])i++;return ys[i]+(ys[i+1]-ys[i])*(v-xs[i])/(xs[i+1]-xs[i]||1);}
 function toneCurve(ref,target){
  // Khớp phân vị độ sáng: điểm đen/trắng (bạc màu kiểu film, vùng sáng cuộn) chép gần đủ; tông giữa chép ít
  // vì độ sáng chung là ánh sáng lúc chụp, không phải màu: ảnh quán tối không bị kéo sáng như ảnh nắng.
  const pts=[];
  QS.forEach((p,i)=>{const x=target.L[i],k=p<=.01||p>=.99?.75:p<=.03||p>=.97?.6:p<=.08||p>=.92?.45:p<=.15||p>=.85?.35:.28,y=x+k*(ref.L[i]-x);if(!pts.length||x-pts.at(-1)[0]>.008)pts.push([x,y]);});
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),slope=(i,j)=>clamp((ys[j]-ys[i])/Math.max(.02,xs[j]-xs[i]),.45,2.2);
  const n=pts.length;let lo=n>1?ys[0]-xs[0]*slope(0,Math.min(n-1,2)):0,hi=n>1?ys[n-1]+(1-xs[n-1])*slope(Math.max(0,n-3),n-1):1;
  lo=clamp(lo,0,.22);hi=clamp(hi,.78,1);
  const fx=[0,...xs,1],fy=[lo,...ys,hi];let curve=X.map(x=>clamp(interp(fx,fy,x),0,1));
  // Đơn điệu, độ dốc mỗi bậc 0,35–2,4 (không bẻ gãy tông), làm mượt nhẹ giữ hai đầu.
  for(let pass=0;pass<2;pass++){
   for(let i=1;i<BINS;i++)curve[i]=clamp(curve[i],curve[i-1]+.035,curve[i-1]+.24);
   for(let i=BINS-2;i>=0;i--)curve[i]=clamp(curve[i],curve[i+1]-.24,curve[i+1]-.035);
   curve=curve.map((v,i)=>i===0||i===BINS-1?v:.25*curve[i-1]+.5*v+.25*curve[i+1]);
  }
  return curve.map(v=>clamp(v,0,1));
 }
 function fill(values,known){
  // Dải thiếu dữ liệu lấy theo dải đo được gần nhất, rồi làm mượt.
  const idx=known.map((k,i)=>k?i:-1).filter(i=>i>=0);if(!idx.length)return values.map(()=>0);
  return values.map((v,i)=>{if(known[i])return v;let best=idx[0];for(const j of idx)if(Math.abs(j-i)<Math.abs(best-i))best=j;return values[best]*Math.max(0,1-.25*Math.abs(best-i));});
 }
 const soften=(arr,circular=false)=>arr.map((v,i)=>{const n=arr.length,p=circular?arr[(i+n-1)%n]:arr[Math.max(0,i-1)],q=circular?arr[(i+1)%n]:arr[Math.min(n-1,i+1)];return .22*p+.56*v+.22*q;});
 function fit(ref,target,{skin=.5}={}){
  const toneY=toneCurve(ref,target),tone=L=>interp(X,toneY,L);
  // Độ rực: tỉ lệ chung (phân vị 75) chép 75%, hình dạng theo độ sáng chép nhẹ.
  // Ảnh mẫu đen trắng (gần như không có màu): ảnh ra đen trắng theo, kể cả da.
  const mono=ref.chroma75<.012&&ref.meanC<.01,ratio=clamp(ref.chroma75/Math.max(.004,target.chroma75),.4,1.9),global=mono?.04:Math.pow(ratio,.75);
  const meanR=Math.max(.004,ref.meanC),meanT=Math.max(.004,target.meanC);
  let chromaL=ref.bins.map((r,i)=>{const t=target.bins[i];if(r.weight<.01||t.weight<.01||!r.chroma||!t.chroma)return global;return global*clamp(Math.pow((r.chroma/meanR)/(t.chroma/meanT),.4),.78,1.28);});
  chromaL=mono?chromaL.map(()=>global):soften(chromaL).map(v=>clamp(v,.4,1.7));
  // Ám màu trên vùng gần trung tính theo dải sáng = tách tông thật của ảnh mẫu. Đích: 55% ám của ảnh mẫu + 45% ám sẵn có
  // của ảnh đang sửa. Độ rực theo dải sáng cũng co/giãn ám cũ, nên phần cộng thêm trừ đi đúng phần đó.
  const known=ref.bins.map((r,i)=>r.neutral>.004&&target.bins[i].neutral>.004),keep=mono?0:.45;
  let na=ref.bins.map((r,i)=>(1-keep)*r.a+(keep-chromaL[i])*target.bins[i].a),nb=ref.bins.map((r,i)=>(1-keep)*r.b+(keep-chromaL[i])*target.bins[i].b);
  na=fill(na,known);nb=fill(nb,known);
  for(let i=0;i<BINS;i++){const edge=i===0||i===BINS-1?.7:1,m=Math.hypot(na[i],nb[i]),cap=.03;const s=m>cap?cap/m:1;na[i]*=s*edge;nb[i]*=s*edge;}
  na=soften(na);nb=soften(nb);
  // Dải màu: sắc, độ rực, độ sáng của cùng dải màu trong hai ảnh (lá với lá, trời với trời).
  let rot=[],chromaH=[],lightH=[];
  for(let j=0;j<BANDS;j++){
   const r=ref.bands[j],t=target.bands[j],skinBand=j>=1&&j<=3,conf=r.mass>=.02&&t.mass>=.02?Math.min(1,Math.min(r.mass,t.mass)/.06):0;
   if(!conf){rot.push(0);chromaH.push(1);lightH.push(0);continue;}
   const lim=skinBand?6:22,d=clamp(.7*angle(r.hue-t.hue),-lim,lim);
   const c=clamp(Math.pow((r.chroma/Math.max(.004,t.chroma))/ratio,.6),skinBand?.88:.65,skinBand?1.14:1.45);
   const l=clamp(.5*(r.light-tone(t.light)),skinBand?-.02:-.05,skinBand?.02:.05);
   rot.push(d*conf);chromaH.push(1+(c-1)*conf);lightH.push(l*conf);
  }
  rot=soften(rot,true);chromaH=soften(chromaH,true);lightH=soften(lightH,true);
  return{name:'Màu ảnh mẫu',toneX:X.slice(),toneY,chromaL,hueK:Array.from({length:BANDS},(_,j)=>j*30),rot,chromaH,lightH,neutralA:na,neutralB:nb,skin:mono?0:clamp(skin,0,1)};
 }

 /* ---------- 4. Lưu gọn: 82 con số ---------- */
 const round=(v,d)=>Math.round(v*d)/d;
 function encode(look){
  return[VERSION,...look.toneY.map(v=>round(v,1000)),...look.chromaL.map(v=>round(v,1000)),...look.rot.map(v=>round(v,10)),...look.chromaH.map(v=>round(v,1000)),...look.lightH.map(v=>round(v,1000)),...look.neutralA.map(v=>round(v,10000)),...look.neutralB.map(v=>round(v,10000)),round(look.skin,100)];
 }
 const LIMITS=[[VERSION,VERSION],...Array(BINS).fill([0,1]),...Array(BINS).fill([0,2]),...Array(BANDS).fill([-30,30]),...Array(BANDS).fill([0,2]),...Array(BANDS).fill([-.1,.1]),...Array(BINS*2).fill([-.06,.06]),[0,1]];
 function valid(value){return Array.isArray(value)&&value.length===LENGTH&&value.every((v,i)=>typeof v==='number'&&Number.isFinite(v)&&v>=LIMITS[i][0]&&v<=LIMITS[i][1])&&value.slice(1,1+BINS).every((v,i,a)=>!i||v>=a[i-1]);}
 function validate(value){if(!valid(value))throw Error('Công thức màu ảnh mẫu không hợp lệ.');return value.slice();}
 function decode(value){
  const v=validate(value);let k=1;const take=n=>v.slice(k,k+=n);
  const toneY=take(BINS),chromaL=take(BINS),rot=take(BANDS),chromaH=take(BANDS),lightH=take(BANDS),neutralA=take(BINS),neutralB=take(BINS),skin=v[k];
  return{name:'Màu ảnh mẫu',toneX:X.slice(),toneY,chromaL,hueK:Array.from({length:BANDS},(_,j)=>j*30),rot,chromaH,lightH,neutralA,neutralB,skin};
 }
 function id(value){let h=2166136261;for(const n of value){h^=Math.round(n*10000)|0;h=Math.imul(h,16777619)>>>0;}return'match-'+h.toString(36);}

 /* ---------- 5. Mô tả bằng lời ---------- */
 const HUES=[[20,'hồng'],[45,'đỏ'],[75,'cam'],[100,'vàng hổ phách'],[118,'vàng'],[138,'vàng lục'],[170,'lục'],[215,'lục lam'],[275,'lam'],[315,'tím'],[345,'hồng tím'],[360,'hồng']];
 const hueName=h=>HUES.find(([max])=>((h%360)+360)%360<max)[1];
 const BAND_NAMES=['hồng','đỏ','cam','vàng hổ phách','vàng','lá xanh','lá xanh','lục lam','trời xanh','lam','tím','hồng tím'];
 function describe(value){
  const look=Array.isArray(value)?decode(value):value,out=[],y=look.toneY;
  if(y[0]>.035)out.push('Đen nâng kiểu film');
  if(y[10]<.955)out.push('Vùng sáng cuộn mềm');
  const mid=y[5]-.5,contrast=(y[7]-y[3])/.4;
  if(mid>.03)out.push('Sáng hơn');else if(mid<-.03)out.push('Trầm hơn');
  if(contrast>1.08)out.push('Tương phản cao hơn');else if(contrast<.92)out.push('Tương phản dịu hơn');
  const zone=(from,to)=>{let a=0,b=0;for(let i=from;i<=to;i++){a+=look.neutralA[i];b+=look.neutralB[i];}return[a/(to-from+1),b/(to-from+1)];};
  for(const [label,from,to] of [['Bóng đổ',1,3],['Tông giữa',4,6],['Vùng sáng',7,9]]){const [a,b]=zone(from,to);if(Math.hypot(a,b)>.006)out.push(label+' ngả '+hueName(hueOf(a,b)));}
  const avg=look.chromaL.reduce((s,v)=>s+v,0)/look.chromaL.length;if(avg<.9)out.push('Màu dịu hơn');else if(avg>1.1)out.push('Màu rực hơn');
  const seen=new Set();
  look.rot.forEach((r,j)=>{if(Math.abs(r)<7)return;const from=BAND_NAMES[j],to=hueName(j*30+r);const text=from[0].toUpperCase()+from.slice(1)+' ngả '+to;if(!seen.has(from)&&to!==from){seen.add(from);out.push(text);}});
  return out.slice(0,6);
 }

 /* Bắt màu trọn gói: ảnh mẫu + ảnh đang sửa → công thức (dạng số) và mô tả. */
 function match(ref,target,{crop}={}){
  const box=crop||detectPhoto(ref.data,ref.width,ref.height),refStats=measure(ref.data,ref.width,ref.height,box),targetStats=measure(target.data,target.width,target.height);
  // Ảnh mẫu có người: giữ da nhiều hơn khi ảnh đang sửa cũng có da.
  const look=fit(refStats,targetStats,{skin:targetStats.skin>.08?.6:.45}),value=encode(look);
  return{value,look:decode(value),crop:box,description:describe(value),stats:{ref:refStats,target:targetStats}};
 }
 return{VERSION,LENGTH,QS,oklab,detectPhoto,measure,fit,encode,decode,validate,valid,id,describe,match,hueName};
});
