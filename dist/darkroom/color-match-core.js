/* =====================================================================
   RAY COLOR MATCH — bắt màu từ một ảnh mẫu bất kỳ, chạy ngay trên máy (không gửi ảnh đi đâu).
   1. Tìm phần ảnh trong ảnh chụp màn hình (bỏ thanh trạng thái, chữ, nút của app mạng xã hội).
   2. Đo ảnh mẫu và ảnh đang sửa trong OKLab: phân bố độ sáng, ám màu trên vùng gần trung tính theo
      từng dải sáng, độ rực theo dải sáng, sắc/độ rực/độ sáng theo từng dải màu.
   3. Dựng một "công thức" cùng dạng với các màu phim RAY (ray-film-looks.js): đường tông, độ rực theo
      độ sáng, quay sắc / độ rực / độ sáng theo dải màu, ám màu theo độ sáng. Chép theo vùng sáng tối và
      theo dải màu, không lấy trung bình cả ảnh: ảnh rừng không làm ảnh quán cà phê xanh lè; da được giữ.
   Công thức là 105 con số (v2; bản v1 cũ 82 số vẫn đọc được), lưu được vào nháp, lớp màu và "Màu của tôi".
   v148: "khoanh theo màu" — màu mà ảnh mẫu không có (trời xanh khi ảnh mẫu toàn cây lá) và da người chỉ nhận một phần
   ám màu theo vùng sáng; màu trung bình theo vùng sáng chỉ chép khi hai ảnh có cùng loại màu ở vùng đó.
   v239: bản v3 thêm một số cuối, "màu đặc" (dense): màu càng rực càng trầm như lớp thuốc màu của phim. Bắt màu vẫn ghi v2.
   CODE ĐỘC LẬP — chạy trên trình duyệt và Node.
   ===================================================================== */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayColorMatchCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const VERSION=2,BINS=11,BANDS=12,ZONES=10,LENGTH_V1=1+BINS+BINS+BANDS*3+BINS+BINS+1,LENGTH=LENGTH_V1+BANDS+BINS;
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
 // Cột: lề giao diện hai bên gần như trơn cả cột; áo vest đen, tóc tối trong ảnh thật thì không, nên ngưỡng chặt hơn hàng.
 const isUIColumn=s=>s.flat>=.97||s.flat>=.9&&s.spread<=12&&(s.mid<=60||s.mid>=225);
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
  const cols=[];for(let x=0;x<W;x++)cols.push(isUIColumn(lineStats(k=>px(x,y0+k),y1-y0,sy)));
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
  const LL=[],AA=[],BB=[],bins=Array.from({length:BINS},()=>({w:0,nw:0,a:0,b:0,c:0,ma:0,mb:0,v:0})),bands=Array.from({length:BANDS},()=>({w:0,s:0,co:0,c:0,l:0}));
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
   for(const [j,w] of [[k,1-t],[k+1,t]]){const s=bins[j],wn=w*Math.exp(-(C/sigma[j])*(C/sigma[j]));s.w+=w;s.nw+=wn;s.a+=wn*a;s.b+=wn*b;s.ma+=w*a;s.mb+=w*b;}
  }
  // Màu trung bình của mọi điểm trong dải sáng và độ tản màu quanh nó: "tông" của ảnh (vùng sáng kem vàng, bóng đổ xanh rêu…).
  for(const s of bins)if(s.w){s.ma/=s.w;s.mb/=s.w;}
  for(let i=0;i<n;i++){const [k,t]=split(LL[i]);for(const [j,w] of [[k,1-t],[k+1,t]]){const s=bins[j];s.v+=w*((AA[i]-s.ma)**2+(BB[i]-s.mb)**2);}}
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
  // Vùng sáng tối theo thứ hạng (10 phần bằng nhau, tối nhất → sáng nhất): so vùng sáng nhất của ảnh này với vùng sáng nhất
  // của ảnh mẫu dù hai ảnh sáng tối khác nhau (ảnh film tối hơn: váy kem nằm ở độ sáng thấp hơn cỏ nắng của ảnh kia).
  const order=Array.from({length:n},(_,i)=>i).sort((p,q)=>LL[p]-LL[q]),zones=[];
  for(let z=0;z<ZONES;z++){
   const from=Math.floor(z*n/ZONES),to=Math.max(from+1,Math.floor((z+1)*n/ZONES));let L=0,a=0,b=0,m=0;
   for(let k=from;k<to&&k<n;k++){const i=order[k];L+=LL[i];a+=AA[i];b+=BB[i];m++;}
   L/=m;a/=m;b/=m;let v=0,nw=0,na=0,nb=0;const cs=[];for(let k=from;k<to&&k<n;k++){const i=order[k];v+=(AA[i]-a)**2+(BB[i]-b)**2;cs.push(Math.hypot(AA[i],BB[i]));}
   // Ám của vùng: trên các điểm ít màu nhất của vùng (váy trắng, áo, mây, tường) — tông "pha" của ảnh, không phải màu vật.
   cs.sort((p,q)=>p-q);const sg=clamp((cs[Math.floor(cs.length*.2)]||0)*1.3,.035,.07);
   // v148: các loại màu của vùng (trời, lá, da…): chỉ chép màu trung bình của vùng khi hai ảnh có cùng loại màu ở vùng đó.
   const hist=new Array(BANDS).fill(0);let hw=0;for(let k=from;k<to&&k<n;k++){const i=order[k],C=Math.hypot(AA[i],BB[i]),wc=smooth(.02,.06,C);if(wc<=0)continue;const h=hueOf(AA[i],BB[i]);for(let j=0;j<BANDS;j++){const d=angle(h-j*30);if(Math.abs(d)>54)continue;const w=wc*Math.exp(-.5*(d/18)*(d/18));hist[j]+=w;hw+=w;}}
   for(let k=from;k<to&&k<n;k++){const i=order[k],w=Math.exp(-((AA[i]**2+BB[i]**2)/(sg*sg)));nw+=w;na+=w*AA[i];nb+=w*BB[i];}
   // Tỉ lệ điểm thật sự gần xám (mây, áo trắng, tường): vùng toàn trời xanh không có điểm xám, "ám" đo được lúc đó chỉ là màu trời.
   let grey=0,soft=0;for(let k=from;k<to&&k<n;k++){const i=order[k],c2=AA[i]*AA[i]+BB[i]*BB[i];if(c2<.03*.03)grey++;if(c2<.06*.06)soft++;}
   zones.push({L,a,b,spread:Math.sqrt(v/m),na:nw>.5?na/nw:a,nb:nw>.5?nb/nw:b,colorful:hw/m,hist:hw>0?hist.map(v=>v/hw):null,grey:grey/m,soft:soft/m});
  }
  return{
   n,zones,L:QS.map(p=>q(sortedL,p)),chroma75:q(sortedC,.75),meanC,chromatic:chromatic/n,skin:chromatic?skin/chromatic:0,
   bins:bins.map((s,i)=>({weight:s.w/n,neutral:s.nw/n,a:castA[i],b:castB[i],chroma:s.w?s.c/s.w:0,meanA:s.ma,meanB:s.mb,spread:s.w?Math.sqrt(s.v/s.w):0})),
   bands:bands.map(s=>({mass:chromatic?s.w/chromatic:0,hue:s.w?hueOf(s.co,s.s):0,chroma:s.w?s.c/s.w:0,light:s.w?s.l/s.w:0}))
  };
 }

 /* ---------- 3. Dựng công thức ---------- */
 const X=Array.from({length:BINS},(_,i)=>i/(BINS-1));
 function interp(xs,ys,v){if(v<=xs[0])return ys[0];if(v>=xs[xs.length-1])return ys[ys.length-1];let i=0;while(v>xs[i+1])i++;return ys[i]+(ys[i+1]-ys[i])*(v-xs[i])/(xs[i+1]-xs[i]||1);}
 function toneCurve(ref,target,T=TUNE){
  // Khớp phân vị độ sáng: điểm đen/trắng (bạc màu kiểu film, vùng sáng cuộn) chép gần đủ; tông giữa chép ít
  // vì độ sáng chung là ánh sáng lúc chụp, không phải màu: ảnh quán tối không bị kéo sáng như ảnh nắng.
  const pts=[];
  QS.forEach((p,i)=>{const x=target.L[i],darker=ref.L[i]<x,mid=darker?T.darken:T.mid,k=p<=.01||p>=.99?.75:p<=.03||p>=.97?.6:p<=.08||p>=.92?Math.max(.45,mid):p<=.15||p>=.85?Math.max(.35,mid):mid,y=x+k*(ref.L[i]-x);if(!pts.length||x-pts.at(-1)[0]>.008)pts.push([x,y]);});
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
 const TUNE={am:.9,as:.85,cap:.08,band:.05,mid:.3,darken:.35,mix:.5,skinGate:.35,gateFloor:.15};
 // Mức giống ảnh mẫu (v142). "Tông pha": chép tông của ảnh (ám vùng trung tính, đen/trắng, độ dịu), giữ màu đồ vật.
 // "Cân bằng" (mặc định). "Sát ảnh mẫu": chép cả màu trung bình từng vùng sáng tối và độ đậm, giống ảnh mẫu nhất theo số đo
 // nhưng cảnh khác hẳn ảnh mẫu sẽ bị đổi màu nhiều hơn.
 const MODES={tone:{mix:.2,am:.85,as:.8,darken:.3,skinGate:.3},balanced:{},close:{mix:1,am:1,as:1,cap:.1,band:0,darken:.7,mid:.4,skinGate:.55,gateFloor:.5}};
 function fit(ref,target,{skin=.5,tune={}}={}){
  const T={...TUNE,...tune},toneY=toneCurve(ref,target,T),tone=L=>interp(X,toneY,L);
  // Màu theo dải sáng (kiểu Reinhard cho từng vùng sáng tối, trên mọi điểm ảnh): màu trung bình của dải chép 75%,
  // độ tản màu quanh nó (độ rực) chép 70%. Đây là tông của ảnh mẫu: vùng sáng kem vàng, bóng đổ xanh rêu, màu dịu hay rực.
  // Trần mỗi dải 0,06 (OKLab) để ảnh khác hẳn cảnh không bị nhuộm một màu. Bộ máy co/giãn (a,b) quanh trục xám rồi cộng
  // phần dời, nên phần dời = đích − độ co × trung bình cũ.
  // Ảnh mẫu đen trắng (gần như không có màu): ảnh ra đen trắng theo, kể cả da.
  const mono=ref.chroma75<.012&&ref.meanC<.01,AM=mono?1:T.am,AS=T.as;
  // Mỗi mốc độ sáng của bộ máy (0, 0,1 … 1) ứng với một thứ hạng trong ảnh đang sửa; lấy vùng cùng thứ hạng ở ảnh mẫu.
  const zone=(zs,f)=>{const i=Math.min(ZONES-2,Math.floor(f)),t=f-i,p=zs[i],q=zs[i+1],at=k=>(p[k]??1)+((q[k]??1)-(p[k]??1))*t;return{a:at('a'),b:at('b'),na:at('na'),nb:at('nb'),spread:at('spread'),grey:at('grey'),soft:at('soft'),colorful:at('colorful')};};
  const tzL=target.zones.map(z=>z.L),rank=L=>clamp(interp(tzL,tzL.map((_,i)=>i),L),0,ZONES-1);
  // Hai vùng cùng thứ hạng có cùng loại màu không (trời với trời, lá với lá). Vùng gần như không màu thì coi như giống.
  const overlap=target.zones.map((t,z)=>{const r=ref.zones[z];if(!t.hist||!r?.hist||t.colorful<.08||r.colorful<.08)return 1;let o=0;for(let j=0;j<BANDS;j++)o+=Math.min(t.hist[j],r.hist[j]);return clamp(o,0,1);}),overlapAt=f=>{const i=Math.min(ZONES-2,Math.floor(f)),t=f-i;return overlap[i]+(overlap[i+1]-overlap[i])*t;};
  const chromaL=[],na=[],nb=[];
  // v148 khoanh theo màu: ám màu và độ rực theo vùng sáng chỉ áp đủ cho loại màu mà ảnh mẫu có (lá với lá).
  // Màu ảnh mẫu không có (trời xanh khi ảnh mẫu toàn cây lá) chỉ nhận 15%; da / áo da cam giữ phần lớn màu thật.
  // Lượng từng loại màu trong ảnh mẫu, đo trên màu gốc theo từng vùng sáng (không trừ ám: trời ngả kem của ảnh phim vẫn là trời).
  const presence=Array.from({length:BANDS},(_,j)=>ref.zones.reduce((sum,z)=>sum+(z.hist?z.hist[j]*Math.min(1,z.colorful):0),0)/ZONES);
  let gateH=Array.from({length:BANDS},(_,j)=>mono?1:T.gateFloor+(1-T.gateFloor)*smooth(.01,.06,presence[j]));
  if(!mono)gateH=gateH.map((g,j)=>Math.min(g,j===1||j===2?T.skinGate:j===3?Math.min(1,T.skinGate+.25):1));
  gateH=soften(gateH,true).map(g=>clamp(g,0,1));
  // Vùng sáng tối mà ảnh mẫu bạc màu (vùng sáng kem của ảnh phim, kể cả trời): mọi màu ở vùng đó theo ảnh mẫu.
  const fadeOf=z=>mono?1:1-smooth(.15,.45,z.colorful??1),fadeZ=ref.zones.map(fadeOf),fadeAt=f=>{const i=Math.min(ZONES-2,Math.floor(f)),t=f-i;return fadeZ[i]+(fadeZ[i+1]-fadeZ[i])*t;},gateL=X.map(x=>clamp(fadeAt(rank(x)),0,1));
  // Phần màu của vùng thật sự đổi theo công thức (trời được giữ thì không cần bù độ rực cho trời).
  const zoneGate=target.zones.map((z,i)=>fadeZ[i]+(1-fadeZ[i])*(z.hist?z.hist.reduce((sum,v,j)=>sum+v*gateH[j],0):1)),gateAt=f=>{const i=Math.min(ZONES-2,Math.floor(f)),t=f-i;return zoneGate[i]+(zoneGate[i+1]-zoneGate[i])*t;};
  for(let k=0;k<BINS;k++){
   const f=rank(X[k]),t=zone(target.zones,f),r=zone(ref.zones,f),g=mono?.04:clamp(1+AS*(clamp(r.spread/Math.max(.004,t.spread),.5,1.6)-1),.45,1.6);
   // Dời màu = AM × (phần mix theo màu trung bình mọi điểm + phần còn lại theo ám vùng gần trung tính).
   // Ám của ảnh đang sửa chỉ tin khi vùng có điểm gần xám thật (mây, tường, áo trắng); vùng toàn trời xanh thì coi như không ám.
   // Màu trung bình của vùng chép khi hai vùng có cùng loại màu, hoặc khi vùng đó của ảnh mẫu bạc màu.
   const sure=smooth(.03,.15,t.soft),mix=Math.max(T.mix*overlapAt(f),fadeAt(f)),da=mix*(r.a-t.a)+(1-mix)*(r.na-sure*t.na),db=mix*(r.b-t.b)+(1-mix)*(r.nb-sure*t.nb);
   // Bộ máy co/giãn (a,b) quanh trục xám rồi cộng phần dời: bù phần co của màu trung bình, theo phần màu thật sự bị co.
   const ge=gateAt(f);chromaL.push(g);na.push(AM*da+(1-g)*ge*t.a);nb.push(AM*db+(1-g)*ge*t.b);
  }
  for(let i=0;i<BINS;i++){const edge=i===0||i===BINS-1?.75:1,m=Math.hypot(na[i],nb[i]),cap=T.cap;const s=m>cap?cap/m:1;na[i]*=s*edge;nb[i]*=s*edge;}
  // Làm mượt nhẹ: ảnh dồn phần lớn điểm vào vài mốc sáng, làm mượt mạnh sẽ pha loãng màu của từng vùng.
  const light=arr=>arr.map((v,i)=>.12*arr[Math.max(0,i-1)]+.76*v+.12*arr[Math.min(BINS-1,i+1)]);
  if(!mono)chromaL.splice(0,BINS,...light(chromaL));na.splice(0,BINS,...light(na));nb.splice(0,BINS,...light(nb));
  // Độ rực chung sau bước trên (để dải màu chỉ chỉnh phần riêng của từng dải).
  let wsum=0,ratio=0;target.bins.forEach((t,i)=>{wsum+=t.weight;ratio+=t.weight*chromaL[i];});ratio=wsum?ratio/wsum:1;
  // Dải màu: sắc, độ rực, độ sáng của cùng dải màu trong hai ảnh (lá với lá, trời với trời).
  let rot=[],chromaH=[],lightH=[];
  for(let j=0;j<BANDS;j++){
   const r=ref.bands[j],t=target.bands[j],skinBand=j>=1&&j<=3,conf=r.mass>=.02&&t.mass>=.02?Math.min(1,Math.min(r.mass,t.mass)/.06):0;
   if(!conf){rot.push(0);chromaH.push(1);lightH.push(0);continue;}
   const lim=skinBand?6:22,d=clamp(.7*angle(r.hue-t.hue),-lim,lim);
   const c=clamp(Math.pow((r.chroma/Math.max(.004,t.chroma))/ratio,.6),1-(skinBand?Math.min(.12,T.band):T.band),1+(skinBand?Math.min(.12,T.band):T.band));
   const l=clamp(.5*(r.light-tone(t.light)),skinBand?-.02:-.05,skinBand?.02:.05);
   rot.push(d*conf);chromaH.push(1+(c-1)*conf);lightH.push(l*conf);
  }
  rot=soften(rot,true);chromaH=soften(chromaH,true);lightH=soften(lightH,true);
  return{name:'Màu ảnh mẫu',toneX:X.slice(),toneY,chromaL,hueK:Array.from({length:BANDS},(_,j)=>j*30),rot,chromaH,lightH,neutralA:na,neutralB:nb,skin:mono?0:clamp(skin,0,1),gateH,gateL};
 }

 /* ---------- 4. Lưu gọn: 94 con số (v2), đọc được bản v1 82 số ---------- */
 const round=(v,d)=>Math.round(v*d)/d;
 function encode(look){
  const gate=look.gateH||Array(BANDS).fill(1),gateL=look.gateL||Array(BINS).fill(1);
  return[VERSION,...look.toneY.map(v=>round(v,1000)),...look.chromaL.map(v=>round(v,1000)),...look.rot.map(v=>round(v,10)),...look.chromaH.map(v=>round(v,1000)),...look.lightH.map(v=>round(v,1000)),...look.neutralA.map(v=>round(v,10000)),...look.neutralB.map(v=>round(v,10000)),round(look.skin,100),...gate.map(v=>round(v,100)),...gateL.map(v=>round(v,100))];
 }
 const BODY=[...Array(BINS).fill([0,1]),...Array(BINS).fill([0,2]),...Array(BANDS).fill([-30,30]),...Array(BANDS).fill([0,2]),...Array(BANDS).fill([-.1,.1]),...Array(BINS*2).fill([-.1,.1]),[0,1]],GATES=[...Array(BANDS).fill([0,1]),...Array(BINS).fill([0,1])],LIMITS={1:[[1,1],...BODY],2:[[2,2],...BODY,...GATES],3:[[3,3],...BODY,...GATES,[0,1]]},LENGTHS={1:LENGTH_V1,2:LENGTH,3:LENGTH+1};
 function valid(value){const lim=Array.isArray(value)&&LIMITS[value[0]];return!!lim&&value.length===LENGTHS[value[0]]&&value.every((v,i)=>typeof v==='number'&&Number.isFinite(v)&&v>=lim[i][0]&&v<=lim[i][1])&&value.slice(1,1+BINS).every((v,i,a)=>!i||v>=a[i-1]);}
 function validate(value){if(!valid(value))throw Error('Công thức màu ảnh mẫu không hợp lệ.');return value.slice();}
 function decode(value){
  const v=validate(value);let k=1;const take=n=>v.slice(k,k+=n);
  const toneY=take(BINS),chromaL=take(BINS),rot=take(BANDS),chromaH=take(BANDS),lightH=take(BANDS),neutralA=take(BINS),neutralB=take(BINS),skin=v[k++],gateH=v[0]>=2?take(BANDS):null,gateL=v[0]>=2?take(BINS):null,dense=v[0]>=3?v[k++]:0;
  return{name:'Màu ảnh mẫu',toneX:X.slice(),toneY,chromaL,hueK:Array.from({length:BANDS},(_,j)=>j*30),rot,chromaH,lightH,neutralA,neutralB,skin,...(gateH?{gateH,gateL}:{}),...(dense>0?{dense}:{})};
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

 /* ---------- 6. Ánh sáng của ảnh mẫu (v150) ----------
    Tìm nguồn sáng của ảnh mẫu (nắng xiên, ngược sáng, hoàng hôn): trên trường độ sáng làm mờ mạnh, đỉnh sáng có tỏa tròn
    và nổi hơn hẳn phần còn lại của cùng mép ảnh (trời sáng đều khắp mép trên không phải nguồn sáng). Trả về vị trí (0–1,
    có thể ở sát mép), độ tỏa, cường độ và màu ánh sáng; app dựng thành lớp Nắng để người dùng kéo đổi hướng. */
 function measureLight(data,W,H,crop={x:0,y:0,w:1,h:1}){
  const x0=Math.max(0,Math.floor(crop.x*W)),y0=Math.max(0,Math.floor(crop.y*H)),x1=Math.min(W,Math.ceil((crop.x+crop.w)*W)),y1=Math.min(H,Math.ceil((crop.y+crop.h)*H)),cw=x1-x0,ch=y1-y0;
  if(cw<8||ch<8)return null;
  const G=40,gw=cw>=ch?G:Math.max(8,Math.round(G*cw/ch)),gh=ch>=cw?G:Math.max(8,Math.round(G*ch/cw)),N=gw*gh,L=new Float32Array(N),A=new Float32Array(N),B=new Float32Array(N),cnt=new Float32Array(N);
  const step=Math.max(1,Math.round(Math.sqrt(cw*ch/60000)));
  for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){const i=(y*W+x)*4;if(data[i+3]<128)continue;const o=oklab(data[i],data[i+1],data[i+2]),g=Math.min(gh-1,Math.floor((y-y0)/ch*gh))*gw+Math.min(gw-1,Math.floor((x-x0)/cw*gw));L[g]+=o[0];A[g]+=o[1];B[g]+=o[2];cnt[g]++;}
  for(let i=0;i<N;i++)if(cnt[i]){L[i]/=cnt[i];A[i]/=cnt[i];B[i]/=cnt[i];}
  // Trường sáng tỏa: làm mờ hộp hai lần (bán kính ~1/8 cạnh dài).
  const blur=(src,r)=>{const tmp=new Float32Array(N),out=new Float32Array(N);for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let s=0,n=0;for(let k=Math.max(0,x-r);k<=Math.min(gw-1,x+r);k++){s+=src[y*gw+k];n++;}tmp[y*gw+x]=s/n;}for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let s=0,n=0;for(let k=Math.max(0,y-r);k<=Math.min(gh-1,y+r);k++){s+=tmp[k*gw+x];n++;}out[y*gw+x]=s/n;}return out;};
  const r=Math.max(2,Math.round(Math.max(gw,gh)/8)),S=blur(blur(L,r),r),sorted=Float32Array.from(S).sort(),q=p=>sorted[Math.min(N-1,Math.floor(p*N))];
  let peak=0;for(let i=1;i<N;i++)if(S[i]>S[peak])peak=i;
  const px=peak%gw,py=(peak-px)/gw,D=Math.max(gw,gh),dist=(x,y)=>Math.hypot(x-px,y-py)/D;
  // Mặt cắt theo khoảng cách tới đỉnh sáng.
  const ring=(a,b)=>{let s=0,n=0;for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const d=dist(x,y);if(d>=a&&d<b){s+=S[y*gw+x];n++;}}return n?s/n:null;};
  const near=ring(0,.1)??S[peak],far=ring(.5,.9)??q(.3),amp=near-far;
  // Nguồn sáng thật thì nổi hơn hẳn phần mép ảnh cùng phía ở xa nó (trời sáng đều khắp mép trên không phải nguồn sáng).
  const edgeSide=[];const edge=px<=1||px>=gw-2||py<=1||py>=gh-2;
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const onSame=(py<=1&&y<=1)||(py>=gh-2&&y>=gh-2)||(px<=1&&x<=1)||(px>=gw-2&&x>=gw-2)||(!edge&&dist(x,y)>=.3&&dist(x,y)<.5);if(onSame&&dist(x,y)>=.35)edgeSide.push(S[y*gw+x]);}
  edgeSide.sort((p,q)=>p-q);const side=edgeSide.length?edgeSide[Math.floor(edgeSide.length*.5)]:far,point=S[peak]-side;
  // Độ tỏa: trên trường sáng ít mờ (bán kính ~1/20 cạnh dài), nơi độ nổi quanh nguồn sáng còn một nửa.
  const S2=blur(blur(L,Math.max(1,Math.round(D/20))),1),ring2=(a,b)=>{let s=0,n=0;for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const d=dist(x,y);if(d>=a&&d<b){s+=S2[y*gw+x];n++;}}return n?s/n:null;},core=ring2(0,.04)??S2[peak];
  let half=.6;for(let d=.03;d<=.6;d+=.03){const v=ring2(d,d+.03);if(v!=null&&v<=side+(core-side)*.5){half=d;break;}}
  // Màu ánh sáng (v151): trên các ô sáng nhất quanh đỉnh (mặt trời, mây được rọi), không lẫn màu trời xanh quanh đó.
  const around=[];for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const i=y*gw+x;if(cnt[i]&&dist(x,y)<Math.max(.1,half*.7))around.push(i);}
  around.sort((p,q)=>L[q]-L[p]);const bright=around.slice(0,Math.max(1,Math.ceil(around.length*.3)));let da=0,db=0;for(const i of bright){da+=A[i];db+=B[i];}if(bright.length){da/=bright.length;db/=bright.length;}
  // Nguồn sáng hiếm khi ở dưới (thường là mặt đường, cỏ được nắng chiếu): cần nổi rõ hơn mới tính.
  const low=py>=gh*.7?.35:1,confidence=smooth(.03,.12,amp)*smooth(.12,.28,point)*low;
  // Đỉnh sát mép: nguồn sáng thường ở ngoài khung; đặt đúng mép để nắng tỏa vào từ phía đó.
  const nx=px<=1?0:px>=gw-2?1:(px+.5)/gw,ny=py<=1?0:py>=gh-2?1:(py+.5)/gh;
  return{found:confidence>=.4,confidence,x:nx,y:ny,amplitude:amp,point,spread:half,warm:{a:da,b:db},side:edge?(py<=1?'top':py>=gh-2?'bottom':px<=1?'left':'right'):'inside'};
 }
 // Ánh sáng đo được → thông số lớp Nắng của RAY (cường độ, kích cỡ, độ rực màu nắng, vị trí tự kéo).
 function lightParams(light,{strength=1}={}){
  if(!light?.found)return null;
  const k=clamp(strength,0,1.5),warm=light.warm.b+.3*light.warm.a;
  return{nang:clamp((.08+light.point*.8)*light.confidence*k,.05,.45),nangSize:clamp(light.spread*2.2+.12,.22,1.1),nangSat:clamp(.3+warm*22,.1,1.7),nangAspect:1,nangAngle:0,nangManual:true,x:clamp(light.x,0,1),y:clamp(light.y,0,1)};
 }
 // v151: ánh sáng đo được → công cụ Tia sáng của RAY (Sáng/tối vùng, hình tia): đầu hẹp ở nguồn sáng, đuôi loe chiếu vào
 // giữa cảnh, viền rất mềm; xoay bằng nút ↻. Trả về thông số P và khung F (tâm, nửa dài, nửa rộng đuôi) theo cỡ ảnh đích.
 function beamParams(light,{width=1,height=1,strength=1}={}){
  if(!light?.found)return null;
  const W=Math.max(1,width),H=Math.max(1,height),k=clamp(strength,0,1.5),warm=light.warm.b+.3*light.warm.a,unit=Math.min(W,H);
  const sx=clamp(light.x,0,1)*W,sy=clamp(light.y,0,1)*H;let dx=.5*W-sx,dy=.58*H-sy,d=Math.hypot(dx,dy);
  if(d<unit*.15){dx=0;dy=1;d=unit*.15;}else{dx/=d;dy/=d;}
  const length=clamp(d*1.5+unit*.25,unit*.7,Math.hypot(W,H)*1.4),rx=length/2,half=length*.17;
  return{p:{toneLocalEnabled:true,toneLocalShape:'beam',toneLocalMode:'in',toneLocalShow:false,toneLocalAngle:Math.round(Math.atan2(dy,dx)*180/Math.PI),toneLocalFeather:.85,toneLocalEV:+clamp((.3+light.point*1.8)*light.confidence*k,.15,1.3).toFixed(3),toneLocalBrightness:.04,toneLocalWarmth:+clamp(.1+warm*9,0,.6).toFixed(3),toneLocalOpacity:1,toneLocalFill:'solid',toneLocalColorAmount:0},
   f:{cx:(sx+rx*dx)/W,cy:(sy+rx*dy)/H,rx:rx/W,ry:half/H}};
 }
 const sideName={top:'phía trên',bottom:'phía dưới',left:'bên trái',right:'bên phải',inside:'trong khung'};
 function describeLight(light){if(!light?.found)return'';const h=light.x<.34?'trái':light.x>.66?'phải':'giữa',v=light.y<.34?'trên':light.y>.66?'dưới':'giữa',warm=light.warm.b+.3*light.warm.a;return(warm>.02?'Nắng ấm':warm<-.005?'Ánh sáng lạnh':'Ánh sáng trắng')+' từ '+(h==='giữa'&&v==='giữa'?'giữa ảnh':v==='giữa'?'bên '+h:h==='giữa'?'phía '+v:v+' '+h);}

 /* Bắt màu trọn gói: ảnh mẫu + ảnh đang sửa → công thức (dạng số) và mô tả. */
 function match(ref,target,{crop,tune,mode='balanced'}={}){
  tune={...(MODES[mode]||{}),...tune};
  const box=crop||detectPhoto(ref.data,ref.width,ref.height),refStats=measure(ref.data,ref.width,ref.height,box),targetStats=measure(target.data,target.width,target.height);
  // Ảnh mẫu có người: giữ da nhiều hơn khi ảnh đang sửa cũng có da.
  const look=fit(refStats,targetStats,{skin:targetStats.skin>.08?.6:.45,tune}),value=encode(look);
  const light=measureLight(ref.data,ref.width,ref.height,box);
  return{value,look:decode(value),crop:box,description:describe(value),light,lightText:describeLight(light),stats:{ref:refStats,target:targetStats}};
 }
 return{measureLight,lightParams,beamParams,describeLight,TUNE,MODES,VERSION,LENGTH,LENGTH_V1,QS,oklab,detectPhoto,measure,fit,encode,decode,validate,valid,id,describe,match,hueName};
});
