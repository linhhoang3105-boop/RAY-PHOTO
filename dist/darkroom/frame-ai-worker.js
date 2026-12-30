/* "Cứu nét cả ảnh": một worker cho mỗi lần chạy; đóng worker là trả hết bộ nhớ (iPhone). Không gửi ảnh đi đâu. */
'use strict';
importScripts('ort-memory.js','frame-ai-core.js');
const MODEL={file:'realesr-general-x4v3.onnx',bytes:4866396,sha256:'3439a9e4cd26c4cdfff28f82f00411a7a4f06e7f72a1efdc664479f1e2bf0690'};
async function load(root){
 if(!self.crypto?.subtle)throw Error('Trình duyệt chưa hỗ trợ tải AI an toàn. Mở RAY qua HTTPS rồi thử lại.');
 const good=async data=>data.length===MODEL.bytes&&Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('')===MODEL.sha256,url=root+MODEL.file;let cache=null;
 try{cache=await self.caches?.open('ray-frame-ai-'+RayFrameAICore.MODEL);const saved=await cache?.match(url);if(saved){const data=new Uint8Array(await saved.arrayBuffer());if(await good(data))return data;await cache.delete(url);}}catch{}
 const response=await fetch(url);if(!response.ok)throw Error('Chưa tải được AI cứu nét. Kiểm tra mạng rồi thử lại.');const data=new Uint8Array(await response.arrayBuffer());if(!await good(data))throw Error('Tệp AI cứu nét tải chưa đủ hoặc bị lỗi. Thử lại.');
 try{await cache?.put(url,new Response(data,{headers:{'Content-Type':'application/octet-stream'}}));}catch{}
 return data;
}
self.onmessage=async({data:{rgba,plan,faces,figure,assets}})=>{
 // v237: only the person is blurred: everything below works on the person's box of the photo.
 const box=plan.box||null;if(box){const part=new Uint8ClampedArray(box.width*box.height*4);for(let y=0;y<box.height;y++)part.set(rgba.subarray(4*((box.y+y)*plan.map.width+box.x),4*((box.y+y)*plan.map.width+box.x+box.width)),4*y*box.width);rgba=part;faces=faces.map(f=>({...f,x:f.x-box.x,y:f.y-box.y}));}
 const C=RayFrameAICore,say=status=>postMessage({status}),{width:W,height:H}=box||plan.map,{width:w,height:h}=plan.work;let session=null;
 try{
  say('Đang chuẩn bị AI cứu nét…');const model=await load(assets.root),light=C.luma(rgba,W*H);
  // A shaken photo first has its blur trail undone; the model alone would redraw the trail as a real edge.
  if(plan.motion){importScripts('pixel-kernels.js','clarity-core.js','light-recovery-restoration.js');const m=plan.motion;RayLightRecoveryRestoration.apply({data:rgba,width:W,height:H},{version:2,stage:'focus',strength:+(.8*m.need).toFixed(4),confidence:m.confidence,preserveGrain:false,blur:0,clippingRisk:0,lumaNoise:0,chromaNoise:0,scope:'scene',radius:m.radius,motion:m.motion,angle:m.angle},{amount:1});}
  const small=C.shrink(rgba,W,H,w,h),list=C.tiles(small,w,h),busy=list.filter(t=>t.busy).length,sheet=C.canvasFor(small,w,h);let done=0;
  if(!busy)throw Error('Ảnh quá phẳng, không có gì để cứu nét.');
  self.RayOrtMemory?.limit(512);importScripts(assets.ortRoot+'ort.wasm.min.js');ort.env.wasm.wasmPaths=assets.ortRoot;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
  session=await ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  if(session.inputNames.length!==1||session.outputNames.length!==1)throw Error('Mô hình AI cứu nét chưa đúng định dạng.');
  for(const t of list){
   if(!t.busy){C.addTile(sheet,t,null);continue;}
   say((box?'AI đang làm nét người… ':'AI đang cứu nét cả ảnh… ')+Math.round(100*done/busy)+'%');const input=new ort.Tensor('float32',C.tileInput(small,w,h,t),[1,3,t.height,t.width]),result=await session.run({[session.inputNames[0]]:input}),out=result[session.outputNames[0]];
   if(out.dims.join()!==[1,3,t.height*C.SCALE,t.width*C.SCALE].join())throw Error('AI cứu nét trả kết quả chưa đúng cỡ.');for(let i=0;i<out.data.length;i+=97)if(!Number.isFinite(out.data[i]))throw Error('AI cứu nét trả kết quả lỗi số.');
   C.addTile(sheet,t,out.data);input.dispose?.();out.dispose?.();done++;
  }
  await session.release();session=null;say('Đang ghép nét vào ảnh…');
  const sharp=C.ratio(light,C.sharpened(sheet,W,H),W,H,plan.sigma,faces,box?.9:.5),r=box?C.place(sharp,box,plan.map.width,plan.map.height,figure):C.depth(sharp,W,H,figure);let strong=0;for(let i=0;i<r.length;i++)if(Math.abs(r[i])>.1)strong++;
  postMessage({map:C.pack(r,plan.map.width,plan.map.height),share:strong/r.length});
 }catch(error){const message=String(error?.message||error);postMessage({error:/[À-ỹ]/.test(message)?message:/memory|alloc|out of bounds/i.test(message)?'Thiết bị chưa đủ bộ nhớ để cứu nét cả ảnh. Đóng bớt ứng dụng rồi thử lại.':'Chưa chạy được AI cứu nét cả ảnh. Kiểm tra mạng, tải lại RAY rồi thử lại.'});}
 finally{try{await session?.release();}catch{}self.close();}
};
