/* RAY "Màu da dưới ánh sáng" (v163): khóa raySkinTone (0–1) của một lớp, dùng lõi RaySkinToneCore.
   - AI Composer thêm lớp này ngay sau các lớp nâng sáng mặt, trong đúng vùng mặt của chúng: da được chiếu sáng hiện màu
     da (đào hồng, độ đậm theo độ sáng) thay vì màu xám hồng tím của vùng tối, độ sáng và khối mặt giữ nguyên.
   - Chạy trong bodyWarp của lớp đó (sau các lớp trước nó), nên xem trước và bản lưu đủ cỡ cùng một cách tính; vùng của
     lớp do RAY giới hạn như mọi hiệu ứng vùng khác.
   - Mức 0 (mọi công thức cũ): không đọc, không đổi điểm ảnh nào. */
(function(root){
 'use strict';
 const Core=root.RaySkinToneCore;
 if(!Core||typeof document==='undefined'||typeof bodyWarp!=='function'||typeof P!=='object'||!P)return;
 if(!Number.isFinite(Number(P.raySkinTone)))P.raySkinTone=0;
 // Only the layer's own region can change: read and write its box, not the whole frame.
 function box(p,W,H){
  if(p.adjustRegion!=='in'||!Number.isFinite(Number(p.adjustRegionRX))||!Number.isFinite(Number(p.adjustRegionRY)))return[0,0,W,H];
  const grow=1.35+Math.max(0,Number(p.adjustRegionFeather)||0),cx=Number(p.adjustRegionX)*W,cy=Number(p.adjustRegionY)*H,rx=Number(p.adjustRegionRX)*W*grow,ry=Number(p.adjustRegionRY)*H*grow,r=Math.hypot(rx,ry);
  // A rotated or freehand region still fits in the circle round its box.
  const x0=Math.max(0,Math.floor(cx-r)),y0=Math.max(0,Math.floor(cy-r)),x1=Math.min(W,Math.ceil(cx+r)),y1=Math.min(H,Math.ceil(cy+r));
  return x1>x0&&y1>y0?[x0,y0,x1,y1]:null;
 }
 function apply(ctx,W,H,p){
  const amount=Number(p.raySkinTone);if(!(amount>.001))return;
  try{const b=box(p,W,H);if(!b)return;const [x0,y0,x1,y1]=b,image=ctx.getImageData(x0,y0,x1-x0,y1-y0);if(Core.apply(image,{amount}))ctx.putImageData(image,x0,y0);}
  catch{/* A failure leaves the photo as it was instead of breaking the render. */}
 }
 const previous=bodyWarp;bodyWarp=function(c,W,H){const result=previous(c,W,H);apply(c,W,H,P);return result;};
 root.RaySkinTone={apply,box,defaults:{raySkinTone:0}};
})(typeof globalThis!=='undefined'?globalThis:this);
