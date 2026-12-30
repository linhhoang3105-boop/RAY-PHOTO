/* v260: ONNX Runtime xin đặt trước 4 GB địa chỉ cho vùng nhớ của mỗi worker, dù mô hình chỉ dùng một phần nhỏ; Safari trên
   iPhone có thể từ chối ngay từ lúc mở. Gọi trước khi nạp ort.wasm.min.js: chỉ xin tới mức mô hình cần. Kết quả không đổi. */
(function(root){
 'use strict';
 const Memory=root.WebAssembly?.Memory;
 function limit(megabytes){
  if(typeof Memory!=='function')return;const most=megabytes*16;// một trang WASM = 64 KB
  function Limited(plan){return new Memory(plan&&plan.maximum>most?{...plan,maximum:Math.max(most,Number(plan.initial)||0)}:plan);}
  Limited.prototype=Memory.prototype;root.WebAssembly.Memory=Limited;
 }
 const api={limit};if(typeof module==='object'&&module.exports)module.exports=api;else root.RayOrtMemory=api;
})(typeof globalThis!=='undefined'?globalThis:this);
