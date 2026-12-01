/* Màu phim đo từ ảnh mẫu (RayFilmLooks): chỉ đổi điểm ảnh ảnh chụp, trước bảng màu RAY, khung và dấu ngày.
   v141: "Màu ảnh mẫu" — công thức người dùng tự bắt từ ảnh mẫu (RayColorMatchCore), lưu dạng số trong P.rayMatchLook,
   chạy cùng bộ máy bảng tra 3D với Nắng Phố. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports,api=factory(node?require('./ray-film-looks.js'):root.RayFilmLooks,node?require('./color-match-core.js'):root.RayColorMatchCore);
 if(node)module.exports=api;
 else{root.RayFilmLook=api;P.rayNangPho=0;P.rayMatch=0;P.rayMatchLook=null;const previous=bodyWarp;bodyWarp=function(c,W,H){const result=previous(c,W,H);api.apply(c,W,H,P);return result;};}
})(typeof globalThis!=='undefined'?globalThis:this,(looks,match)=>{
 const KEYS={rayNangPho:'nangpho'};
 // Mỗi công thức ảnh mẫu được đăng ký một lần theo mã băm của các con số; công thức hỏng thì bỏ qua (ảnh giữ nguyên).
 function matchLook(p){const value=p?.rayMatchLook;if(!match||!match.valid(value))return null;const id=match.id(value);if(!looks.LOOKS[id])looks.LOOKS[id]=match.decode(value);return id;}
 function apply(ctx,width,height,p){
  for(const [key,look]of Object.entries(KEYS)){const strength=Math.min(1.5,Number(p?.[key])||0);if(strength>0)looks.applyToContext(ctx,width,height,{look,strength});}
  const strength=Math.min(1.5,Number(p?.rayMatch)||0),look=strength>0?matchLook(p):null;if(look)looks.applyToContext(ctx,width,height,{look,strength});
 }
 return{KEYS,apply,matchLook};
});
