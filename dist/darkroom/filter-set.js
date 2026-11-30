/* Bộ màu hiển thị trong Bộ lọc: 'full' (90 màu, mặc định) hoặc 'curated' (bản Gọn màu, xem preset-curated.js).
   Mở bản Gọn màu bằng ?bo-loc=gon (link riêng /gon-mau/ chuyển tới đây); lựa chọn được giữ trong phiên của tab
   nên trang chủ và khung chỉnh ảnh cùng dùng; ?bo-loc=day-du trở lại 90 màu. Bản build tĩnh Gọn màu
   (scripts/build-curated-web.mjs) đặt sẵn RAY_FILTER_SET = 'curated'. */
(function(root){
 let set=root.RAY_FILTER_SET==='curated'?'curated':null;
 try{
  const ask=new URLSearchParams(root.location?.search||'').get('bo-loc');
  if(ask==='gon'||ask==='day-du'){set=ask==='gon'?'curated':'full';root.sessionStorage?.setItem('ray-filter-set',set);}
  else if(!set&&root.sessionStorage?.getItem('ray-filter-set')==='curated')set='curated';
 }catch{}
 root.RAY_FILTER_SET=set==='curated'?'curated':'full';
 if(root.RAY_FILTER_SET==='curated'&&root.document){const mark=()=>{if(!/Gọn màu/.test(root.document.title))root.document.title+=' · Gọn màu';};if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',mark);else mark();}
})(typeof globalThis!=='undefined'?globalThis:this);
