/* RAY tách người nhanh (v215): mô hình Selfie Segmenter 250 KB của Google, chạy trong một worker riêng trên máy.
   Mỗi hình khoảng vài chục mili giây, đủ để (1) hiện bản xem đầu của "Xóa phông" trong lúc nhận diện kỹ còn chạy và
   (2) theo người trong từng khung video. Chỉ cho biết chỗ nào là người; tóc, tay giơ, đồ cầm tay do nhận diện kỹ lo.
   Ảnh không rời máy. Worker tự tắt sau một lúc không dùng. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayPersonQuick=api.browser(root);})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const SIZE=256,REST=45000,LIMIT=30000,MODEL='selfie_segmenter.tflite';
 // Self-contained: the same code runs in the worker, on the page (no Worker) and in tests.
 async function open(assets,loadModule=url=>import(url),read=url=>fetch(url),canvas){
  const vision=await loadModule(assets.root+'/vision_bundle.mjs'),files=await vision.FilesetResolver.forVisionTasks(assets.root+'/wasm'),response=await read(assets.model);
  if(!response.ok)throw Error('Chưa tải được mô hình tách người.');
  const task=await vision.ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetBuffer:new Uint8Array(await response.arrayBuffer()),delegate:'CPU'},runningMode:'IMAGE',outputCategoryMask:false,outputConfidenceMasks:true,...(canvas?{canvas}:{})});
  return{
   mask(image){const result=task.segment(image);try{const masks=result.confidenceMasks,m=masks?.[masks.length-1];if(!m)throw Error('Chưa tách được người.');const v=m.getAsFloat32Array(),data=new Uint8Array(v.length);for(let i=0;i<v.length;i++)data[i]=Math.round(255*Math.max(0,Math.min(1,v[i])));return{width:m.width,height:m.height,data};}finally{result.close?.();}},
   close(){task.close?.();}
  };
 }
 function browser(root){
  const assets=()=>{const list=typeof BODY_AI_ASSETS!=='undefined'?BODY_AI_ASSETS.roots:null,base=list?.[0]||new URL('../vendor/mediapipe/',location.href).href.replace(/\/$/,'');return{root:base,model:/cdn.jsdelivr.net|unpkg.com/.test(base)?'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/'+MODEL:base+'/'+MODEL};};
  let worker=null,local=null,small=null,seq=0,rest=0,broken=false;const waiting=new Map();
  function stop(error){clearTimeout(rest);rest=0;worker?.terminate();worker=null;local?.then(e=>e.close()).catch(()=>{});local=null;for(const w of waiting.values()){clearTimeout(w.timer);w.reject(error||Error('Đã dừng tách người.'));}waiting.clear();}
  function idle(){clearTimeout(rest);rest=setTimeout(()=>{if(!waiting.size)stop();},REST);}
  function start(){
   const code='"use strict";const open='+open.toString()+`;let engine;self.onmessage=async({data})=>{const {id,image,assets}=data;try{engine=engine||open(assets);const out=(await engine).mask(image);self.postMessage({id,result:out},[out.data.buffer]);}catch(e){engine=null;self.postMessage({id,error:String(e&&e.message||e)});}finally{image.close?.();}};`,url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
   try{worker=new Worker(url);}finally{URL.revokeObjectURL(url);}
   worker.onmessage=({data})=>{const w=waiting.get(data.id);if(!w)return;waiting.delete(data.id);clearTimeout(w.timer);data.error?w.reject(Error(data.error)):w.resolve(data.result);idle();};
   worker.onerror=e=>{e.preventDefault?.();stop(Error('Trình duyệt chưa chạy được AI tách người.'));};
  }
  // image: anything drawImage takes; box: the part to look at, in 0–1 units (none = all of it). Resolves to
  // {width,height,data 0–255}: that part squeezed into a square.
  async function mask(image,box){
   if(!small){small=root.document.createElement('canvas');small.width=small.height=SIZE;}
   const W=image.naturalWidth||image.videoWidth||image.width,H=image.naturalHeight||image.videoHeight||image.height,b=box||{x:0,y:0,width:1,height:1},put=()=>c.drawImage(image,b.x*W,b.y*H,b.width*W,b.height*H,0,0,SIZE,SIZE);
   const c=small.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';put();
   if(!broken&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap==='function'){
    const bitmap=await createImageBitmap(small);
    try{if(!worker)start();const id=++seq;return await new Promise((resolve,reject)=>{waiting.set(id,{resolve,reject,timer:setTimeout(()=>stop(Error('Tách người mất quá lâu.')),LIMIT)});worker.postMessage({id,image:bitmap,assets:assets()},[bitmap]);});}
    catch(error){if(/quá lâu|Đã dừng/.test(error.message))throw error;broken=true;stop();put();}
   }
   // Older Safari has no WebGL off the page; there the model gets a canvas of the page itself.
   local=local||open(assets(),undefined,undefined,root.document.createElement('canvas'));try{const out=(await local).mask(small);idle();return out;}catch(error){local=null;throw error;}
  }
  root.addEventListener?.('pagehide',()=>stop());
  return{SIZE,mask,stop:()=>stop(),rest(){if(waiting.size||!worker&&!local)return false;stop();return true;},get alive(){return!!worker||!!local;}};
 }
 return{SIZE,MODEL,open,browser};
});
