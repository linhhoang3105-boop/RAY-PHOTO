/* RAY "Sắc độ" (v250, khóa raySacDo 0…1, mặc định 0): tô dần sắc hoài cổ lên đúng màu phim đang chọn, dùng chung cho bản 25 và 90 màu.
   Công thức của từng màu phim không đổi; bước này chạy sau màu phim. Mọi màu trong ảnh cùng ngả theo, càng kéo càng rõ:
   - đỏ tươi trầm xuống thành đỏ đô, hồng gắt thành hồng khô, cam thành màu gạch, vàng chói thành vàng ngà, nâu thành nâu xám;
   - lá non và lá đậm ngả rêu bạc, lục lam thành lơ xám, xanh lam thành xanh lơ, tím thành tím khói;
   - màu nhạt cũng ngả như màu đậm; màu xám phủ một chút bạc, chỗ sáng trắng hơi ngà như giấy ảnh cũ; vùng đen vẫn đen.
   Da ngả theo nhẹ hơn và không bị tối đi, để mặt không bệch. Tính trong OKLab, dựng thành bảng tra 33³ của RayFilmLooks nên xem trước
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
       TURN=[6,   0,   -9,  -8,  -7,  -9,  -4,  8,   20,  14,  2,   -16, -34, -26, 8],      // quay sắc: đỏ → đô, vàng → ngà, lá → bạc, lam → lơ
       RICH=[.55, .58, .60, .58, .56, .54, .46, .42, .42, .46, .50, .52, .48, .44, .48],    // còn lại bao nhiêu độ rực (lớp bạc)
       DEEP=[-.05,-.10,-.15,-.12,-.09,-.07,-.04,-.02,0,   .01, .02, .05, .08, .03, -.03];   // màu rực sáng lên hay trầm xuống
 function at(list,h){const n=HUE.length;let i=n-1;for(let k=0;k<n;k++)if(HUE[k]<=h)i=k;const h1=i+1<n?HUE[i+1]:360,t=(h-HUE[i])/(h1-HUE[i]),b=list[(i+1)%n];return list[i]+(b-list[i])*t;}
 const LAB=new Float64Array(3);
 function paint(look,r,g,b,s,out=[0,0,0]){
  const o=looks.toOklab(r,g,b,LAB),L=o[0],a=o[1],q=o[2],C=Math.hypot(a,q),h=(Math.atan2(q,a)*180/Math.PI+360)%360;
  const dh=((h-50+540)%360)-180,skin=Math.exp(-.5*(dh/17)*(dh/17))*(1-smooth(.115,.17,C))*smooth(.28,.46,L)*smooth(.018,.04,C),rise=at(DEEP,h);
  // Đỏ đô sẵn thì gần như giữ nguyên, không bí thành nâu đen. Da nhận khoảng một phần ba.
  const dark=rise<0?.5+.5*smooth(.34,.52,L):1,rich=1-(1-at(RICH,h))*dark*(1-.68*skin),turn=at(TURN,h)*smooth(.004,.03,C)*(1-.5*skin);
  const deep=rise*(1-skin)*smooth(.03,.17,C)*(rise<0?smooth(.18,.5,L):1-smooth(.7,.95,L));
  // Bạc cho màu trung tính: chỗ sáng ngà, chỗ vừa hơi lạnh; điểm đen giữ.
  const plain=1-smooth(.03,.1,C),cream=smooth(.62,.95,L)*plain*(1-skin),silver=smooth(.12,.35,L)*(1-smooth(.5,.8,L))*plain*(1-skin);
  const w=(h+turn*s)*Math.PI/180,C2=C*(1+(rich-1)*s);
  return looks.settle(L+(deep-.012*cream)*s,C2*Math.cos(w)+(.001*cream-.005*silver)*s,C2*Math.sin(w)+(.016*cream-.005*silver)*s,out);
 }
 looks.LOOKS[ID]={name:'Sắc độ hoài cổ',paint};
 const optionsOf=v=>({look:ID,strength:Math.round(v*100)/100});
 function apply(image,{amount=0}={}){const v=clamp(Number(amount)||0,0,1);if(!(v>.001)||!image?.data)return false;looks.apply(image,optionsOf(v));return true;}
 function applyToContext(ctx,W,H,p){
  const v=amountOf(p);if(!(v>.001)||!(W>0&&H>0))return false;
  for(let y=0;y<H;y+=BAND){const h=Math.min(BAND,H-y),image=ctx.getImageData(0,y,W,h);looks.apply(image,optionsOf(v));ctx.putImageData(image,0,y);}
  return true;
 }
 return{VERSION:1,defaults:{raySacDo:0},amountOf,active,paint,apply,applyToContext};
});
