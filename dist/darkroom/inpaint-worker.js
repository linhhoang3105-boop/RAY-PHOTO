/* One worker per repair: cancellation also releases the model and WASM memory.
   v238: with `keep` (chạm là xóa) the worker stays with its smaller, faster model loaded, so the next tap starts drawing at once. */
'use strict';
importScripts('ort-memory.js','inpaint-core.js','inpaint-runtime.js');
let session=null;
async function runtime(assets,report){
 // v149: bản mô hình 62 MB trong JS chỉ giữ tới khi phiên AI đã nạp xong (hộp chứa được nhả), để dành bộ nhớ cho lúc chạy.
 const model={bytes:await RayInpaintRuntime.loadModel(assets.root,report)};
 self.RayOrtMemory?.limit(1024);importScripts(assets.root+'ort.wasm.min.js');
 ort.env.wasm.wasmPaths=assets.root;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;return model;
}
self.onmessage=async({data:{input,assets,keep,size}})=>{
 const report=status=>postMessage({status});let stay=!!keep;
 try{
  const prepared=input?RayInpaintCore.prepare(input):null;let result;
  if(!keep){report('Đang chuẩn bị AI tái tạo nền…');const model=await runtime(assets,report);result=await RayInpaintRuntime.infer(prepared,ort,model,RayInpaintCore,report);}
  else{
   if(!session){const model=await runtime(assets,report);session=await RayInpaintRuntime.open(ort,model,size,report);}
   if(!prepared){postMessage({ready:true});return;}
   result=await RayInpaintRuntime.paint(session,prepared,ort,RayInpaintCore,report);
  }
  postMessage({result},[result.data.buffer,...(result.protection?[result.protection.buffer]:[])]);
 }catch(error){stay=false;const message=String(error.message||error);postMessage({error:/[À-ỹ]/.test(message)?message:/memory|alloc|out of bounds/i.test(message)?'Thiết bị chưa đủ bộ nhớ để AI tái tạo vùng này. Vùng tô vẫn giữ; thử vùng nhỏ hơn hoặc chọn Vá nền nhanh.':'Chưa chạy được AI tái tạo nền. Kiểm tra mạng, tải lại RAY rồi thử lại, hoặc chọn Vá nền nhanh. Vùng tô vẫn được giữ.'});}
 finally{if(!stay){session=null;self.close();}}
};
