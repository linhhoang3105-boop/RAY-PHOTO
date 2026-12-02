
  // V4.41: Safari quá cũ hoặc lỗi nạp mã sẽ hiện thông báo thay vì im lặng.
  (function(){function show(m){var b=document.getElementById('renderFault');if(b){b.hidden=false;b.textContent='⚠ '+m;}var e=document.getElementById('statusText');if(e){e.textContent=m;e.title=m;e.style.color='#e6a29c';}else document.addEventListener('DOMContentLoaded',function(){show(m)});}
   window.__rayShowError=show;
   if(!Array.prototype.at||!Object.hasOwn||!window.HTMLCanvasElement)show('Trình duyệt quá cũ: cần Safari/iOS 15.4 trở lên để trang điểm.');
   window.addEventListener('error',function(ev){show('Lỗi: '+(ev.message||'không rõ')+(ev.lineno?' (dòng '+ev.lineno+')':''));});
   window.addEventListener('unhandledrejection',function(ev){var r=ev.reason;show('Lỗi: '+(r&&r.message?r.message:String(r)));});})();
  
  // RAY v143: bộ máy V5.90 dựng makeup bằng nhiều canvas tạm và đọc điểm ảnh liên tục (getImageData). Mặc định
  // willReadFrequently cho canvas 2D tạm để trình duyệt giữ điểm ảnh trong bộ nhớ thường, không phải đọc ngược từ GPU
  // mỗi lần. Canvas hiển thị (photoCanvas, guideCanvas) giữ như cũ. Không đổi thuật toán trang điểm.
  (function(){var get=HTMLCanvasElement.prototype.getContext;if(!get)return;HTMLCanvasElement.prototype.getContext=function(type,options){if(type==='2d'&&this.id!=='photoCanvas'&&this.id!=='guideCanvas'){var o={willReadFrequently:true};if(options)for(var k in options)o[k]=options[k];return get.call(this,type,o);}return get.apply(this,arguments);};})();
