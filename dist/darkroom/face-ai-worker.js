/* One worker per run: closing it releases the model and all WASM memory (iPhone). */
'use strict';
importScripts('ort-memory.js','face-ai-core.js','face-ai-runtime.js');
self.onmessage=async({data:{faces,assets}})=>{
 const report=status=>postMessage({status});
 try{
  const box=await RayFaceAIRuntime.openModel(assets.root,report);
  self.RayOrtMemory?.limit(512);importScripts(assets.ortRoot+'ort.wasm.min.js');
  ort.env.wasm.wasmPaths=assets.ortRoot;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
  const inputs=faces.map(face=>RayFaceAICore.tensor(face.rgba,face.gain)),outputs=await RayFaceAIRuntime.infer(inputs,ort,box,report);
  report('Đang ghép chi tiết vào khuôn mặt…');
  const results=faces.map((face,i)=>({...(face.matte?RayFaceAICore.redraw(outputs[i],inputs[i],face):RayFaceAICore.detail(outputs[i],inputs[i],face)),eyes:RayFaceAICore.eyePatches(outputs[i],inputs[i],face)}));
  postMessage({results},results.map(r=>r.map.buffer));
 }catch(error){const message=String(error.message||error);postMessage({error:/[À-ỹ]/.test(message)?message:/memory|alloc|out of bounds/i.test(message)?'Thiết bị chưa đủ bộ nhớ để chạy AI làm nét mặt. Đóng bớt ứng dụng rồi thử lại.':'Chưa chạy được AI làm nét mặt. Kiểm tra mạng, tải lại RAY rồi thử lại.'});}
 finally{self.close();}
};
