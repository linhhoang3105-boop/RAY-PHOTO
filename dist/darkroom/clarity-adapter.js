/* Khử mờ, Chi tiết và Đèn bù sáng (RayClarity) gắn vào RAY như Thu Nhật: chỉ đổi điểm ảnh ảnh chụp, trước bảng màu,
   ánh sáng, hạt, khung và dấu ngày; engine nhúng gốc giữ nguyên từng byte.
   Tốc độ (v127): kết quả được nhớ theo dấu vân điểm ảnh đầu vào + thông số, nên đổi màu, đổi preset hay dựng lại
   cùng ảnh không phải tính lại; bản nháp lúc đang kéo và ảnh nhỏ preset bỏ qua Chi tiết (khó thấy ở cỡ đó). */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./clarity-core.js'):root.RayClarity,root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else{
  root.RayClarityAdapter=api;P.dehaze=0;P.detail=0;P.fill=0;
  const previous=bodyWarp;bodyWarp=function(c,W,H){const result=previous(c,W,H);api.apply(c,W,H,P);return result;};
  // Đang kéo chính thanh Chi tiết/Khử mờ/Đèn bù sáng thì vẫn xem trực tiếp, không dùng bản nháp.
  if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('pointerdown',e=>{api.liveDrag=!!e.target?.closest?.('input[data-k="detail"],input[data-k="dehaze"],input[data-k="fill"]');},{capture:true,passive:true});
  if(typeof addSliders==='function'&&typeof document!=='undefined'&&document.getElementById?.('grpFilm')){
   const host=document.getElementById('grpFilm');addSliders(host,api.SLIDERS);
   const sharp=host.querySelector('input[data-k="sharp"]')?.closest('.row');
   if(sharp)for(const [key]of api.SLIDERS.slice().reverse()){const row=host.querySelector('input[data-k="'+key+'"]')?.closest('.row');if(row)sharp.after(row);}
  }
 }
})(typeof globalThis!=='undefined'?globalThis:this,(clarity,root)=>{
 const SLIDERS=[['detail','Chi tiết',0,1],['dehaze','Khử mờ',0,1],['fill','Đèn bù sáng',0,1]];
 // Bộ nhớ đệm nhỏ: tối đa 3 kết quả, tổng ≤ 4 triệu điểm ảnh (~16 MB); ảnh xuất lớn không lưu.
 const MAX_ENTRIES=3,MAX_PIXELS=4e6,ENTRY_PIXELS=2.6e6,cache=[];
 // Hai hàm băm 32 bit độc lập trên từng điểm ảnh RGBA (≈ 2–4 ms cho 1,6 MP), ghép thành khóa 64 bit.
 function fingerprint(data,n){
  const words=new Uint32Array(data.buffer,data.byteOffset,n);let a=0x811c9dc5|0,b=0x9e3779b9|0;
  for(let i=0;i<n;i++){const v=words[i];a=Math.imul(a^v,16777619);b=Math.imul(((b<<5)|(b>>>27))^v,0x85ebca6b);}
  return(a>>>0).toString(36)+'.'+(b>>>0).toString(36);
 }
 function remember(key,data){
  cache.unshift({key,data:new Uint8ClampedArray(data)});
  let pixels=0;for(let i=0;i<cache.length;i++){pixels+=cache[i].data.length/4;if(i>=MAX_ENTRIES||pixels>MAX_PIXELS){cache.length=i;break;}}
 }
 const api={SLIDERS,liveDrag:false,apply,clearCache(){cache.length=0;}};
 function apply(ctx,width,height,p){
  const dehaze=Number(p?.dehaze)||0,fill=Number(p?.fill)||0;let detail=Number(p?.detail)||0;
  if(detail>.001&&!api.liveDrag&&root?.RayPreview?.isDraft?.())detail=0;
  if(!(dehaze>.001||detail>.001||fill>.001))return;
  // v138: khử mờ chỉ trong một vùng (ví dụ hậu cảnh, chừa người) thì ước lượng sương chỉ từ vùng đó, không thành viền quanh người.
  const scope=root?.RayAdjustScope,regional=dehaze>.001&&typeof scope?.scoped==='function'&&scope.scoped(p),area=regional?scope.weight(p,width,height):null;
  const options={dehaze,detail,fill,unit:width/1200,area},image=ctx.getImageData(0,0,width,height),n=width*height;
  const key=n<=ENTRY_PIXELS&&image.data.byteOffset%4===0?[width,height,dehaze,detail,fill].join(',')+(regional?':'+JSON.stringify([p.adjustRegion,scope.settings(p),p.adjustRegionStack||[]]):'')+':'+fingerprint(image.data,n):'';
  if(key){const index=cache.findIndex(entry=>entry.key===key);if(index>=0){const [hit]=cache.splice(index,1);cache.unshift(hit);image.data.set(hit.data);ctx.putImageData(image,0,0);return;}}
  clarity.apply(image,options);ctx.putImageData(image,0,0);
  if(key)remember(key,image.data);
 }
 return api;
});
