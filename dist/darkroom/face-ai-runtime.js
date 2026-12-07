/* Verified, lazy GFPGAN download and on-device ONNX inference for "Làm nét mặt AI"; never uploads photos. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayFaceAIRuntime=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const model={id:'gfpgan-1.4-int8w-v1',bytes:85541668,sha256:'a9325c9a3420252ca219b9dd733ac5b8f326e9c64f7f586b48094e314c691789',chunks:6,megabytes:86};
 async function hash(data,subtle){return Array.from(new Uint8Array(await subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');}
 async function cached(root,{storage=globalThis.caches,read=url=>fetch(url)}={}){
  // True only when every range is already stored on this device (no network use).
  try{const response=await read(root+'model.json');if(!response.ok)return false;const manifest=await response.json(),cache=await storage?.open('ray-face-ai-'+model.id);if(!cache||!Array.isArray(manifest.chunks))return false;for(const chunk of manifest.chunks)if(!await cache.match(root+chunk.file))return false;return true;}catch{return false;}
 }
 async function loadModel(root,report=()=>{},{read=url=>fetch(url),storage=globalThis.caches,subtle=globalThis.crypto?.subtle}={}){
  if(!subtle)throw Error('Trình duyệt chưa hỗ trợ tải AI an toàn. Mở RAY qua HTTPS rồi thử lại.');
  const response=await read(root+'model.json');if(!response.ok)throw Error('Chưa tải được thông tin AI làm nét mặt. Kiểm tra mạng rồi thử lại.');const manifest=await response.json();
  if(manifest.id!==model.id||manifest.bytes!==model.bytes||manifest.sha256!==model.sha256||!Array.isArray(manifest.chunks)||manifest.chunks.length!==model.chunks)throw Error('Tệp AI làm nét mặt chưa đúng phiên bản. Tải lại RAY rồi thử lại.');
  let cache=null;try{cache=await storage?.open('ray-face-ai-'+model.id);}catch{}
  const bytes=new Uint8Array(model.bytes);let offset=0,last=-1,announced=false;
  const progress=loaded=>{const percent=Math.min(100,Math.floor(loaded/model.bytes*100));if(percent!==last){last=percent;report('Đang tải AI làm nét mặt · '+Math.round(loaded/1e6)+' / '+model.megabytes+' MB · '+percent+'%');}};
  for(const chunk of manifest.chunks){
   if(!/^gfpgan-1\.4-int8w-\d{2}\.bin$/.test(chunk.file)||!Number.isInteger(chunk.bytes)||chunk.bytes<1||chunk.bytes>20*1024*1024||offset+chunk.bytes>bytes.length||!/^[a-f0-9]{64}$/.test(chunk.sha256))throw Error('Tệp AI làm nét mặt chưa hợp lệ. Tải lại RAY rồi thử lại.');
   const url=root+chunk.file;let data=null,fetched=false;
   try{const saved=await cache?.match(url);if(saved){const candidate=new Uint8Array(await saved.arrayBuffer());if(candidate.length===chunk.bytes&&await hash(candidate,subtle)===chunk.sha256)data=candidate;else await cache.delete(url);}}catch{}
   if(!data){
    fetched=true;const response=await read(url);if(!response.ok)throw Error('Chưa tải xong AI làm nét mặt. Kiểm tra mạng rồi thử lại.');data=new Uint8Array(chunk.bytes);let length=0;
    if(response.body?.getReader){const reader=response.body.getReader();try{for(;;){const {done,value}=await reader.read();if(done)break;if(length+value.length>data.length)throw Error('Tệp AI tải chưa đúng. Thử lại khi mạng ổn định.');data.set(value,length);length+=value.length;progress(offset+length);}}finally{reader.releaseLock();}}
    else{const incoming=new Uint8Array(await response.arrayBuffer());length=incoming.length;if(length===data.length)data.set(incoming);}
    if(length!==chunk.bytes||await hash(data,subtle)!==chunk.sha256)throw Error('Tệp AI làm nét mặt tải chưa đủ hoặc bị lỗi. Thử lại.');
    try{await cache?.put(url,new Response(data,{headers:{'Content-Type':'application/octet-stream'}}));}catch{}
   }
   bytes.set(data,offset);offset+=data.length;if(fetched)progress(offset);else if(!announced){announced=true;report('Đang đọc AI làm nét mặt đã lưu trên máy…');}
  }
  if(offset!==bytes.length||await hash(bytes,subtle)!==model.sha256)throw Error('Tệp AI làm nét mặt chưa toàn vẹn. Thử tải lại.');
  return bytes;
 }
 // tensors: Float32Array [1,3,512,512] each. Returns outputs in the same order; the session is always released.
 async function infer(tensors,ort,box,report=()=>{}){
  let session=null;const outputs=[];
  try{
   report('Đang mở AI làm nét mặt…');
   session=await ort.InferenceSession.create(box.bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:false,enableMemPattern:false});box.bytes=null;
   if(session.inputNames.length!==1||session.inputNames[0]!=='input'||!session.outputNames.includes('output'))throw Error('Mô hình AI làm nét mặt chưa đúng định dạng.');
   for(let i=0;i<tensors.length;i++){
    report(tensors.length>1?'AI đang vẽ lại chi tiết mặt '+(i+1)+'/'+tensors.length+'… Có thể mất 10–40 giây mỗi mặt.':'AI đang vẽ lại chi tiết mặt… Có thể mất 10–40 giây.');
    const input=new ort.Tensor('float32',tensors[i],[1,3,512,512]);let result=null;
    try{result=await session.run({input});const output=result.output;if(!output||output.dims.join(',')!=='1,3,512,512')throw Error('AI chưa trả được khuôn mặt hợp lệ.');const data=Float32Array.from(output.data);for(const v of data)if(!Number.isFinite(v))throw Error('AI trả kết quả lỗi số.');outputs.push(data);}
    finally{input.dispose?.();if(result)for(const value of Object.values(result))value.dispose?.();}
   }
   return outputs;
  }finally{await session?.release();}
 }
 return{model,hash,cached,loadModel,infer};
});
