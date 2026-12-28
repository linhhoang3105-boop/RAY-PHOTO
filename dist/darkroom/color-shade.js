/* RAY "Sắc độ" (khóa raySacDo 0…1, mặc định 0): đưa đúng màu phim đang chọn từ hiện đại về phim cổ, dùng chung cho bản 25 và 90 màu.
   v250 có thanh này; v251 làm rõ hơn khoảng 1,6–2 lần vì người dùng thấy thay đổi chưa rõ. Công thức của từng màu phim không đổi; bước này
   chạy sau màu phim. Mọi màu trong ảnh cùng ngả theo, nhích một chút là thấy:
   - đỏ tươi trầm xuống thành đỏ đô, hồng gắt thành hồng khô, cam thành màu gạch, vàng chói thành vàng rơm;
   - lá ngả rêu bạc, lục lam thành lơ xám, xanh lam thành xanh lơ, tím thành tím khói;
   - trắng ngả ngà và dịu xuống như giấy ảnh cũ, xám ấm lại, bóng tối ngả lơ rất nhẹ; vùng đen vẫn đen.
   Da giữ độ sáng và sắc hồng, để mặt không bệch, không xỉn vàng. Tính trong OKLab, dựng thành bảng tra 33³ của RayFilmLooks nên xem trước
   và ảnh lưu giống nhau. Vẽ theo dải ngang để lúc lưu không phải giữ thêm một bản đủ cỡ trong bộ nhớ. Mức 0: không đọc điểm ảnh nào. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports,api=factory(node?require('./ray-film-looks.js'):root.RayFilmLooks);
 if(node)module.exports=api;else{root.RayColorShade=api;if(typeof P==='object'&&P&&!Number.isFinite(Number(P.raySacDo)))P.raySacDo=0;}
})(typeof globalThis!=='undefined'?globalThis:this,looks=>{
 'use strict';
 const ID='sac-do',BAND=256,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 const amountOf=p=>clamp(Number(p?.raySacDo)||0,0,1),active=p=>amountOf(p)>.001;
 // Mốc hue OKLab: 0 hồng sen, 28 đỏ, 58 cam, 85–110 vàng, 142 lá, 195 lục lam, 264 lam, 325 tím hồng. Các số là ở mức 100.
 const HUE= [0,   16,  28,  42,  58,  85,  110, 130, 150, 180, 210, 240, 265, 290, 325],
       TURN=[10,  2,   -8,  -10, -12, -18, -14, 8,   28,  22,  4,   -28, -48, -20, 10],     // quay sắc: đỏ → đô, vàng → mù tạt, lá → rêu lơ, lam → lơ
       RICH=[.46, .52, .56, .52, .50, .50, .38, .32, .34, .42, .50, .50, .44, .36, .38],    // còn lại bao nhiêu độ rực (lớp bạc)
       DEEP=[-.13,-.17,-.21,-.19,-.17,-.17,-.13,-.08,-.04,-.02,.01,.04, .09, .03, -.08];    // màu rực trầm xuống; lam đậm được nâng cho ra lơ
 function at(list,h){const n=HUE.length;let i=n-1;for(let k=0;k<n;k++)if(HUE[k]<=h)i=k;const h1=i+1<n?HUE[i+1]:360,t=(h-HUE[i])/(h1-HUE[i]),b=list[(i+1)%n];return list[i]+(b-list[i])*t;}
 const LAB=new Float64Array(3);
 function paint(look,r,g,b,amount,out=[0,0,0]){
  // Đầu thanh ăn mạnh hơn cuối thanh: nhích một chút là đã thấy khác.
  const s=1-Math.pow(1-amount,1.8),o=looks.toOklab(r,g,b,LAB),L=o[0],a=o[1],q=o[2],C=Math.hypot(a,q),h=(Math.atan2(q,a)*180/Math.PI+360)%360;
  const dh=((h-50+540)%360)-180,skin=Math.exp(-.5*(dh/17)*(dh/17))*(1-smooth(.115,.17,C))*smooth(.28,.46,L)*smooth(.008,.026,C),rise=at(DEEP,h);
  // Đỏ đô sẵn thì gần như giữ nguyên, không bí thành nâu đen. Da nhận khoảng một phần tư.
  const dark=rise<0?.45+.55*smooth(.34,.52,L):1,rich=1-(1-at(RICH,h))*dark*(1-.74*skin),turn=at(TURN,h)*smooth(.004,.03,C)*(1-.7*skin);
  const deep=rise*(1-skin)*smooth(.05,.19,C)*(rise<0?smooth(.16,.5,L):1-smooth(.7,.95,L));
  // Không khí ảnh cũ phủ lên cả tấm: chỗ sáng ngả ngà vàng và dịu xuống như giấy ảnh, chỗ tối ngả lơ; điểm đen giữ. Da nhận một phần năm.
  // Ngà vàng dành cho trắng và xám; màu có sắc sẵn (hồng, trời nhạt) nhận ít để hồng vẫn ra hồng khô, trời vẫn ra lơ.
  const air=1-.8*skin,own=1-.72*smooth(.03,.09,C),cool=1-.62*smooth(.010,.035,C)*smooth(112,160,h)*(1-smooth(275,315,h)),paper=smooth(.24,.88,L)*air*own*cool,shade=smooth(.06,.24,L)*(1-smooth(.34,.58,L))*air;
  const w=(h+turn*s)*Math.PI/180,C2=C*(1+(rich-1)*s);
  return looks.settle(L+(deep-.08*paper*smooth(.62,1,L))*s,C2*Math.cos(w)+(.010*paper-.009*shade+.006*skin)*s,C2*Math.sin(w)+(.066*paper-.008*shade)*s,out);
 }
 looks.LOOKS[ID]={name:'Sắc độ hoài cổ',paint};
 const optionsOf=v=>({look:ID,strength:Math.round(v*100)/100});
 function apply(image,{amount=0}={}){const v=clamp(Number(amount)||0,0,1);if(!(v>.001)||!image?.data)return false;looks.apply(image,optionsOf(v));return true;}
 function applyToContext(ctx,W,H,p){
  const v=amountOf(p);if(!(v>.001)||!(W>0&&H>0))return false;
  for(let y=0;y<H;y+=BAND){const h=Math.min(BAND,H-y),image=ctx.getImageData(0,y,W,h);looks.apply(image,optionsOf(v));ctx.putImageData(image,0,y);}
  return true;
 }
 return{VERSION:2,defaults:{raySacDo:0},amountOf,active,paint,apply,applyToContext};
});
