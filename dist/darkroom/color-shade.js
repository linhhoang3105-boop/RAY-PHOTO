/* RAY "Sắc độ" (khóa raySacDo 0…1, mặc định 0): đưa đúng màu phim đang chọn từ hiện đại về phim cổ, dùng chung cho bản 25 và 90 màu.
   v250 có thanh này; v251 làm rõ hơn khoảng 1,6–2 lần vì người dùng thấy thay đổi chưa rõ. Công thức của từng màu phim không đổi; bước này
   chạy sau màu phim. Mọi màu trong ảnh cùng ngả theo, nhích một chút là thấy:
   - đỏ tươi trầm xuống thành đỏ đô, hồng gắt thành hồng khô, cam thành màu gạch, vàng chói thành vàng rơm;
   - lá ngả rêu bạc, lục lam thành lơ xám, xanh lam thành xanh lơ, tím thành tím khói;
   - trắng ngả ngà và dịu xuống như giấy ảnh cũ, xám ấm lại, bóng tối ngả lơ rất nhẹ; vùng đen vẫn đen.
   Da giữ độ sáng và sắc hồng, để mặt không bệch, không xỉn vàng. Tính trong OKLab, dựng thành bảng tra 33³ của RayFilmLooks nên xem trước
   và ảnh lưu giống nhau. Vẽ theo dải ngang để lúc lưu không phải giữ thêm một bản đủ cỡ trong bộ nhớ. Mức 0: không đọc điểm ảnh nào.
   v252, khóa raySacDoPhim = 1 (thanh kéo tự đặt): màu nào cũ đi theo sắc của màu đó. Lớp ngà chung của v251 làm 25 màu trông giống nhau ở
   mức 100. Nay đo sắc riêng của màu phim trên dải xám, tách nó khỏi màu của cảnh: màu cảnh cũ đi như trên, sắc riêng đậm lên theo tuổi
   (Cinestill ngả lam, Fuji ngả lục, Portra ngả hổ phách). Không có khóa này (công thức, bản nháp cũ): đúng từng điểm ảnh như v251.
   v255, raySacDoPhim = 2 (thanh kéo tự đặt): tường, trời gần trắng không loang nữa. Hai bước "giữ da" và "bớt ngà cho màu lạnh" trước đây
   dựa vào góc hue, mà màu gần trắng thì góc hue nhảy loạn: hai điểm tường lệch 0,002 sau mức 100 lệch gấp 5–7 lần. Nay cả hai tính theo
   khoảng cách trong mặt phẳng a/b và vào từ từ (face, chill), còn dưới 2,2 lần ở mọi màu. Giá trị 1 vẫn ra đúng như v252.
   Vùng riêng cho Sắc độ (adjustRegionShade, xem adjust-scope-core.js): chỉ phần được chọn đổi, phần còn lại giữ màu phim. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports,api=factory(node?require('./ray-film-looks.js'):root.RayFilmLooks);
 if(node)module.exports=api;else{root.RayColorShade=api;if(typeof P==='object'&&P&&!Number.isFinite(Number(P.raySacDo)))P.raySacDo=0;api.init(root);}
})(typeof globalThis!=='undefined'?globalThis:this,looks=>{
 'use strict';
 const ID='sac-do',EVEN='sac-do-deu',BAND=256,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 const amountOf=p=>clamp(Number(p?.raySacDo)||0,0,1),active=p=>amountOf(p)>.001;
 // Mốc hue OKLab: 0 hồng sen, 28 đỏ, 58 cam, 85–110 vàng, 142 lá, 195 lục lam, 264 lam, 325 tím hồng. Các số là ở mức 100.
 const HUE= [0,   16,  28,  42,  58,  85,  110, 130, 150, 180, 210, 240, 265, 290, 325],
       TURN=[10,  2,   -8,  -10, -12, -18, -14, 8,   28,  22,  4,   -28, -48, -20, 10],     // quay sắc: đỏ → đô, vàng → mù tạt, lá → rêu lơ, lam → lơ
       RICH=[.46, .52, .56, .52, .50, .50, .38, .32, .34, .42, .50, .50, .44, .36, .38],    // còn lại bao nhiêu độ rực (lớp bạc)
       DEEP=[-.13,-.17,-.21,-.19,-.17,-.17,-.13,-.08,-.04,-.02,.01,.04, .09, .03, -.08];    // màu rực trầm xuống; lam đậm được nâng cho ra lơ
 function at(list,h){const n=HUE.length;let i=n-1;for(let k=0;k<n;k++)if(HUE[k]<=h)i=k;const h1=i+1<n?HUE[i+1]:360,t=(h-HUE[i])/(h1-HUE[i]),b=list[(i+1)%n];return list[i]+(b-list[i])*t;}
 const LAB=new Float64Array(3);
 // Da thật có độ rực .05–.09 quanh hue 47; tường be, trần nhà chỉ .02–.045 và vàng hơn (đo trên ảnh thật).
 function face(C,h,L){const t=(h-47)*Math.PI/180,u=C*Math.cos(t),v=C*Math.sin(t);if(u<=0)return 0;const w=Math.max(.016,.33*u);return Math.exp(-.5*(v/w)*(v/w))*smooth(.018,.062,u)*(1-smooth(.115,.17,C))*smooth(.28,.46,L);}
 const chill=(C,h)=>smooth(-.002,.05,C*Math.cos((h-215)*Math.PI/180));
 function paint(look,r,g,b,amount,out=[0,0,0]){
  // Đầu thanh ăn mạnh hơn cuối thanh: nhích một chút là đã thấy khác.
  const s=1-Math.pow(1-amount,1.8),o=looks.toOklab(r,g,b,LAB),L=o[0],a=o[1],q=o[2],C=Math.hypot(a,q),h=(Math.atan2(q,a)*180/Math.PI+360)%360;
  const dh=((h-50+540)%360)-180,skin=look.even?face(C,h,L):Math.exp(-.5*(dh/17)*(dh/17))*(1-smooth(.115,.17,C))*smooth(.28,.46,L)*smooth(.008,.026,C),rise=at(DEEP,h);
  // Đỏ đô sẵn thì gần như giữ nguyên, không bí thành nâu đen. Da nhận khoảng một phần tư.
  const dark=rise<0?.45+.55*smooth(.34,.52,L):1,rich=1-(1-at(RICH,h))*dark*(1-.74*skin),turn=at(TURN,h)*smooth(.004,.03,C)*(1-.7*skin);
  const deep=rise*(1-skin)*smooth(.05,.19,C)*(rise<0?smooth(.16,.5,L):1-smooth(.7,.95,L));
  // Không khí ảnh cũ phủ lên cả tấm: chỗ sáng ngả ngà vàng và dịu xuống như giấy ảnh, chỗ tối ngả lơ; điểm đen giữ. Da nhận một phần năm.
  // Ngà vàng dành cho trắng và xám; màu có sắc sẵn (hồng, trời nhạt) nhận ít để hồng vẫn ra hồng khô, trời vẫn ra lơ.
  const air=1-.8*skin,own=1-.72*smooth(.03,.09,C),cool=look.even?1-.62*chill(C,h):1-.62*smooth(.010,.035,C)*smooth(112,160,h)*(1-smooth(275,315,h)),paper=smooth(.24,.88,L)*air*own*cool,shade=smooth(.06,.24,L)*(1-smooth(.34,.58,L))*air;
  const w=(h+turn*s)*Math.PI/180,C2=C*(1+(rich-1)*s);
  return looks.settle(L+(deep-.08*paper*smooth(.62,1,L))*s,C2*Math.cos(w)+(.010*paper-.009*shade+.006*skin)*s,C2*Math.sin(w)+(.066*paper-.008*shade)*s,out);
 }
 looks.LOOKS[ID]={name:'Sắc độ hoài cổ',paint};looks.LOOKS[EVEN]={name:'Sắc độ hoài cổ',paint,even:true};
 // v252: không khí cũ mang sắc của đúng màu phim đang chọn. Phim ám gì lên màu xám (cast: các mốc độ sáng [L, a, b], đo bằng chính màu đó)
 // thì phần đó được giữ và đậm lên theo tuổi; phần màu của cảnh mới ngả cũ và bạc đi. Phim lạnh cũ thì ra lam bạc, phim lục ra lục úa,
 // phim ấm ra hổ phách; phim trung tính mới ra giấy ngà. Trước đó mọi màu cùng dồn về một lớp ngà vàng.
 const KNOTS=4;
 function castAt(cast,L,out){
  if(L<=cast[0][0]){const t=smooth(.04,cast[0][0],L);out[0]=cast[0][1]*t;out[1]=cast[0][2]*t;return out;}
  for(let i=1;i<cast.length;i++)if(L<=cast[i][0]){const p=cast[i-1],q=cast[i],t=(L-p[0])/Math.max(1e-6,q[0]-p[0]);out[0]=p[1]+(q[1]-p[1])*t;out[1]=p[2]+(q[2]-p[2])*t;return out;}
  const e=cast[cast.length-1];out[0]=e[1];out[1]=e[2];return out;
 }
 // Phim càng có sắc riêng thì lớp ngà chung càng ít: phim lạnh gần như không ngà, phim lục/hồng một nửa, phim đã rất ấm thì ấm thêm vừa phải.
 function ageing(cast){
  const n=cast.length,hi=cast[n-1],mid=cast[Math.max(0,n-3)],a=(hi[1]+mid[1])/2,b=(hi[2]+mid[2])/2,m=Math.hypot(a,b);
  const cream=(1-.94*smooth(.001,.012,-b))*(1-.5*smooth(.005,.026,Math.abs(a)))*(1-.5*smooth(.012,.05,b));
  return{cream,gain:2.1-.85*smooth(.008,.04,m),cap:Math.max(.076,1.1*Math.max(...cast.map(k=>Math.hypot(k[1],k[2]))))};
 }
 const K=[0,0];
 function paintFilm(look,r,g,b,amount,out=[0,0,0]){
  const s=1-Math.pow(1-amount,1.8),o=looks.toOklab(r,g,b,LAB),L=o[0],k=castAt(look.cast,L,K),ka=k[0],kb=k[1],a=o[1]-ka,q=o[2]-kb,C=Math.hypot(a,q),h=(Math.atan2(q,a)*180/Math.PI+360)%360,age=look.age;
  const dh=((h-50+540)%360)-180,skin=look.even?face(C,h,L):Math.exp(-.5*(dh/17)*(dh/17))*(1-smooth(.115,.17,C))*smooth(.28,.46,L)*smooth(.008,.026,C),rise=at(DEEP,h);
  // Đỏ (son môi, áo đỏ) giữ nhiều sắc hơn và trầm ít hơn: ra đỏ đô, không ra nâu. Phim lục không kéo da ngả xanh.
  const red=Math.max(0,1-Math.abs(((h-24+540)%360)-180)/30),dark=rise<0?.45+.55*smooth(.34,.52,L):1,rich=1-(1-at(RICH,h))*dark*(1-.78*skin)*(1-.34*red),turn=at(TURN,h)*smooth(.004,.03,C)*(1-.7*skin);
  const deep=rise*(1-.42*red)*(1-skin)*smooth(.05,.19,C)*(rise<0?smooth(.16,.5,L):1-smooth(.7,.95,L));
  const air=1-.8*skin,own=1-.72*smooth(.03,.09,C),cool=look.even?1-.62*chill(C,h):1-.62*smooth(.010,.035,C)*smooth(112,160,h)*(1-smooth(275,315,h)),paper=smooth(.24,.88,L)*air*own*cool,shade=smooth(.06,.24,L)*(1-smooth(.34,.58,L))*air*(1-.7*smooth(.004,.02,kb));
  const w=(h+turn*s)*Math.PI/180,C2=C*(1+(rich-1)*s),more=1+(age.gain-1)*air*own*s;
  let ta=ka*(ka<0?more*(1-.55*skin*s):more)+(.010*paper*age.cream-.009*shade+.006*skin)*s,tb=kb*(kb>0?more*(1-.55*red*smooth(.09,.17,C)*s):more)+(.066*paper*age.cream-.008*shade)*s;const t=Math.hypot(ta,tb);if(t>age.cap){const f=age.cap/t;ta*=f;tb*=f;}
  return looks.settle(L+(deep-.08*paper*smooth(.62,1,L)*(.4+.6*age.cream))*s,C2*Math.cos(w)+ta,C2*Math.sin(w)+tb,out);
 }
 // cast hợp lệ → mã công thức riêng; không có màu phim (cast bằng 0) thì trùng công thức v251.
 const made=[];
 function lookFor(cast,even=false){
  const base=even?EVEN:ID;
  if(!Array.isArray(cast)||cast.length!==KNOTS||!cast.every((k,i)=>Array.isArray(k)&&k.length===3&&k.every(Number.isFinite)&&(!i||k[0]>=cast[i-1][0])))return base;
  const kept=cast.map(k=>[Math.round(k[0]*50)/50,Math.round(k[1]*1000)/1000,Math.round(k[2]*1000)/1000]);if(kept.every(k=>!k[1]&&!k[2]))return base;
  const id=base+':'+kept.map(k=>k.join(',')).join(';');if(!looks.LOOKS[id]){looks.LOOKS[id]={name:'Sắc độ hoài cổ',cast:kept,age:ageing(kept),paint:paintFilm,...(even?{even:true}:{})};made.push(id);if(made.length>64)delete looks.LOOKS[made.shift()];}
  return id;
 }
 const optionsOf=(v,look=ID)=>({look,strength:Math.round(v*100)/100});
 function apply(image,{amount=0,cast=null,even=false}={}){const v=clamp(Number(amount)||0,0,1);if(!(v>.001)||!image?.data)return false;looks.apply(image,optionsOf(v,lookFor(cast,even)));return true;}
 const filmed=p=>active(p)&&Number(p?.raySacDoPhim)>.001,evened=p=>Number(p?.raySacDoPhim)>1.5;
 function applyToContext(ctx,W,H,p){
  const v=amountOf(p);if(!(v>.001)||!(W>0&&H>0))return false;
  const options=optionsOf(v,filmed(p)?lookFor(api.cast?.(p),evened(p)):ID);
  // Trong vùng / Ngoài vùng dành riêng cho Sắc độ: chỉ phần được chọn đổi không khí, phần còn lại giữ đúng màu phim đang có.
  const scope=globalThis.RayAdjustScope,at=scope?.shadeWeight?.(p,W,H)||null,weights=at?new Float64Array(W*BAND):null;
  for(let y=0;y<H;y+=BAND){
   const h=Math.min(BAND,H-y),n=W*h;if(at){at.rows(y,h,weights);let reached=false;for(let i=0;i<n&&!reached;i++)reached=weights[i]>0;if(!reached)continue;}
   const image=ctx.getImageData(0,y,W,h),before=at?new Uint8ClampedArray(image.data):null;looks.apply(image,options);if(at)scope.mix(before,image.data,weights,W,0,W,h);ctx.putImageData(image,0,y);
  }
  return true;
 }
 // Đo sắc của màu phim: vẽ một dải xám nhỏ qua đúng các bước màu của lớp đang dựng và các lớp màu nằm dưới nó (màu đã Áp dụng, "Màu của tôi").
 // Chỉ đọc khóa màu, không đọc ảnh, nên xem trước và ảnh lưu ra cùng một số. Nhớ lại theo thông số: kéo Sắc độ không phải đo lại.
 const TINT=['rayThuNhat','rayNangPho','rayMatch','rayMatchLook','temp','tint','split','contrast','sat','lift','filmExp','film','paper','toneExposure','toneBrightness','toneHighlights','toneShadows','toneWhites','toneBlacks'],GREYS=[.2,.42,.68,.92],RAMP=66;
 const tinted=p=>TINT.some(k=>k!=='rayMatchLook'&&Math.abs(Number(p?.[k])||0)>.001);
 function init(root){
  if(typeof render!=='function'||typeof document==='undefined')return;
  const previous=render,known=new Map();let current=null;
  const pick=p=>Object.fromEntries(TINT.map(k=>[k,p[k]??(k==='rayMatchLook'?null:0)]));
  function measure(steps){
   const saved={...P},faces=BEAUTY.peek,body=BODY.peek,canvases=[],make=()=>{const c=document.createElement('canvas');canvases.push(c);return c;};let now=make();
   try{
    now.width=RAMP;now.height=2;const g=now.getContext('2d',{willReadFrequently:true}),im=g.createImageData(RAMP,2);for(let i=0;i<im.data.length;i+=4){im.data[i]=im.data[i+1]=im.data[i+2]=Math.round((i/4%RAMP)/(RAMP-1)*255);im.data[i+3]=255;}g.putImageData(im,0,0);
    BEAUTY.peek=BODY.peek=true;const plain={...(root.RayAdjustScope?.neutral?.(saved)||saved),frame:'none',stamp:false,rgAtmos:'off',raySacDo:0};
    for(const step of steps){Object.assign(P,plain,step);const next=make();previous(next,now);now=next;}
    const d=now.getContext('2d',{willReadFrequently:true}).getImageData(0,0,RAMP,1).data;
    return GREYS.map(v=>{const x=Math.round(v*(RAMP-1)),sum=[0,0,0];for(let j=-2;j<=2;j++){const i=(x+j)*4,o=looks.toOklab(d[i]/255,d[i+1]/255,d[i+2]/255,LAB);for(let c=0;c<3;c++)sum[c]+=o[c]/5;}return sum;}).sort((a,b)=>a[0]-b[0]);
   }catch{return null;}finally{for(const key of Object.keys(P))if(!Object.hasOwn(saved,key))delete P[key];Object.assign(P,saved);BEAUTY.peek=faces;BODY.peek=body;for(const c of canvases)c.width=c.height=0;}
  }
  function read(){
   const under=(root.RayLayers?.under||[]).filter(l=>l&&l.enabled!==false&&tinted(l.p)&&!root.RayAdjustScope?.scoped?.(l.p)).map(l=>pick(l.p)),steps=[...under,...(tinted(P)?[pick(P)]:[])];if(!steps.length)return null;
   const key=JSON.stringify(steps);if(known.has(key)){const v=known.get(key);known.delete(key);known.set(key,v);return v;}
   const value=measure(steps);if(known.size>=40)known.delete(known.keys().next().value);known.set(key,value);return value;
  }
  api.cast=()=>current;
  render=function(target,src){if(!filmed(P))return previous(target,src);const outer=current;current=read();try{return previous(target,src);}finally{current=outer;}};
 }
 const api={VERSION:4,defaults:{raySacDo:0,raySacDoPhim:0},amountOf,active,filmed,evened,paint,lookFor,apply,applyToContext,cast:null,init};
 return api;
});
