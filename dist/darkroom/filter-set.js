/* Bộ màu hiển thị trong Bộ lọc: 'full' (90 màu, mặc định) hoặc 'curated' (bản Gọn màu, xem preset-curated.js).
   Mở bản Gọn màu bằng ?bo-loc=gon (link riêng /gon-mau/ chuyển tới đây); lựa chọn được giữ trong phiên của tab
   nên trang chủ và khung chỉnh ảnh cùng dùng; ?bo-loc=day-du trở lại 90 màu. Bản build tĩnh Gọn màu
   (scripts/build-curated-web.mjs) đặt sẵn RAY_FILTER_SET = 'curated'. */
(function(root){
 const built=root.RAY_FILTER_SET==='curated';let set=built?'curated':null;
 if(!built)try{
  const ask=new URLSearchParams(root.location?.search||'').get('bo-loc');
  if(ask==='gon'||ask==='day-du'){set=ask==='gon'?'curated':'full';root.sessionStorage?.setItem('ray-filter-set',set);}
  else if(!set&&root.sessionStorage?.getItem('ray-filter-set')==='curated')set='curated';
 }catch{}
 root.RAY_FILTER_SET=set==='curated'?'curated':'full';
 // v190: đánh dấu bộ màu lên thẻ <html> để CSS ẩn/hiện công cụ riêng của bản Gọn màu (Nhuộm tóc tách khỏi Makeup, không có Chỉnh dáng).
 try{if(root.document?.documentElement)root.document.documentElement.dataset.rayFilterSet=root.RAY_FILTER_SET;}catch{}
 if(root.RAY_FILTER_SET==='curated'&&root.document&&!root.RAY_STORE_APP){
  const d=root.document,mark=()=>{if(!/Gọn màu/.test(d.title))d.title+=' · Gọn màu';};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',mark);else mark();
  // Thêm vào Màn hình chính (iPhone/Android): app dùng manifest của trang. Manifest gốc mở ./#home (90 màu) và app ngoài
  // màn hình chính không mang theo lựa chọn từ trình duyệt, nên trang Gọn màu trỏ sang manifest riêng mở ./?bo-loc=gon (v132).
  // Bản build tĩnh Gọn màu đã có manifest riêng nên giữ nguyên.
  if(!built){const link=d.querySelector?.('link[rel="manifest"]');if(link&&/(^|\/)manifest\.webmanifest$/.test(link.getAttribute('href')||''))link.setAttribute('href',(link.getAttribute('href')||'').replace(/manifest\.webmanifest$/,'manifest-gon-mau.webmanifest'));
   const title=d.querySelector?.('meta[name="apple-mobile-web-app-title"]');if(title)title.setAttribute('content','RAY Gọn màu');
   // Địa chỉ trang luôn mang ?bo-loc=gon để đánh dấu trang, chia sẻ hay thêm vào màn hình chính từ trang nào cũng mở đúng bản Gọn màu.
   try{const url=new URL(root.location.href);if(url.searchParams.get('bo-loc')!=='gon'&&root.history?.replaceState){url.searchParams.set('bo-loc','gon');root.history.replaceState(root.history.state,'',url.href);}}catch{}}
 }
})(typeof globalThis!=='undefined'?globalThis:this);
