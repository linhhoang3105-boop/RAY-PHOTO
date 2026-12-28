/* Bộ màu hiển thị trong Bộ lọc: 'full' (90 màu, mặc định) hoặc 'curated' (bản Gọn màu, xem preset-curated.js).
   Mở bản Gọn màu bằng ?bo-loc=gon (link riêng /gon-mau/ chuyển tới đây); lựa chọn được giữ trong phiên của tab
   nên trang chủ và khung chỉnh ảnh cùng dùng; ?bo-loc=day-du trở lại 90 màu. Bản build tĩnh Gọn màu
   (scripts/build-curated-web.mjs) đặt sẵn RAY_FILTER_SET = 'curated'.
   v252: bản 25 màu có trang chủ riêng gon.html (scripts/build-gon-page.mjs) với manifest và tên app nằm sẵn trong HTML, vì iPhone đọc
   HTML tĩnh lúc thêm vào Màn hình chính. Trang gon.html luôn là 25 màu; index.html đang ở bộ 25 màu thì chuyển sang gon.html. */
(function(root){
 const built=root.RAY_FILTER_SET==='curated';let set=built?'curated':null;
 const home=root.document?.documentElement?.dataset?.rayPage||'';if(!built&&home==='gon')set='curated';
 if(!built)try{
  const ask=new URLSearchParams(root.location?.search||'').get('bo-loc');
  if(home==='gon'&&ask!=='day-du'){set='curated';root.sessionStorage?.setItem('ray-filter-set',set);}
  else if(ask==='gon'||ask==='day-du'){set=ask==='gon'?'curated':'full';root.sessionStorage?.setItem('ray-filter-set',set);}
  else if(!set&&root.sessionStorage?.getItem('ray-filter-set')==='curated')set='curated';
 }catch{}
 root.RAY_FILTER_SET=set==='curated'?'curated':'full';
 // Trang chủ và bộ màu phải khớp nhau: 25 màu ở gon.html, 90 màu ở index.html.
 const wrong=!built&&(home==='home'&&root.RAY_FILTER_SET==='curated'||home==='gon'&&root.RAY_FILTER_SET==='full');
 if(wrong)try{const url=new URL(root.location.href);url.searchParams.delete('bo-loc');url.pathname=url.pathname.replace(/[^/]*$/,home==='home'?'gon.html':'');root.location.replace(url.href);return;}catch{}
 // v190: đánh dấu bộ màu lên thẻ <html> để CSS ẩn/hiện công cụ riêng của bản Gọn màu (Nhuộm tóc tách khỏi Makeup, không có Chỉnh dáng).
 try{if(root.document?.documentElement)root.document.documentElement.dataset.rayFilterSet=root.RAY_FILTER_SET;}catch{}
 if(root.RAY_FILTER_SET==='curated'&&root.document&&!root.RAY_STORE_APP){
  const d=root.document,mark=()=>{if(!/Gọn màu/.test(d.title))d.title+=' · Gọn màu';};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',mark);else mark();
  // Thêm vào Màn hình chính (iPhone/Android): app dùng manifest của trang. Manifest gốc mở ./#home (90 màu) và app ngoài
  // màn hình chính không mang theo lựa chọn từ trình duyệt, nên trang Gọn màu trỏ sang manifest riêng mở ./?bo-loc=gon (v132).
  // Bản build tĩnh Gọn màu đã có manifest riêng nên giữ nguyên.
  if(!built&&home!=='gon'){const link=d.querySelector?.('link[rel="manifest"]');if(link&&/(^|\/)manifest\.webmanifest$/.test(link.getAttribute('href')||''))link.setAttribute('href',(link.getAttribute('href')||'').replace(/manifest\.webmanifest$/,'manifest-gon-mau.webmanifest'));
   const title=d.querySelector?.('meta[name="apple-mobile-web-app-title"]');if(title)title.setAttribute('content','RAY Gọn màu');
   // Địa chỉ trang luôn mang ?bo-loc=gon để đánh dấu trang, chia sẻ hay thêm vào màn hình chính từ trang nào cũng mở đúng bản Gọn màu.
   try{const url=new URL(root.location.href);if(url.searchParams.get('bo-loc')!=='gon'&&root.history?.replaceState){url.searchParams.set('bo-loc','gon');root.history.replaceState(root.history.state,'',url.href);}}catch{}}
 }
})(typeof globalThis!=='undefined'?globalThis:this);
