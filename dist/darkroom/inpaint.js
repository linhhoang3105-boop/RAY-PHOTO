/* Cancellable on-device background reconstruction. Patch fill is an explicit option. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayInpaint=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const script=typeof document==='undefined'?'':document.currentScript?.src;
 function createClient(options={}){
  let active=null,sequence=0;
  function cancel(){sequence++;if(active){active.worker.terminate();active.reject(Error('Đã dừng AI. Vùng tô vẫn được giữ.'));active=null;}}
  async function repair(input,report=()=>{}){
   cancel();const token=sequence;
   let worker,timer;
   try{
    const base=options.base||new URL('./',script||(typeof location==='undefined'?'https://ray.invalid/darkroom/':location.href)).href,root=new URL('../vendor/inpaint/',base).href;
    worker=options.makeWorker?options.makeWorker(new URL('inpaint-worker.js',base).href):new Worker(new URL('inpaint-worker.js',base).href);
    return await new Promise((resolve,reject)=>{
     active={worker,reject};timer=setTimeout(()=>reject(Error('AI mất quá lâu trên thiết bị này. Vùng tô vẫn giữ; thử vùng nhỏ hơn hoặc chọn Vá nền nhanh.')),options.timeout||180000);
     worker.onmessage=({data})=>{if(token!==sequence)return;if(data.status){report(data.status);return;}data.error?reject(Error(data.error)):data.result?resolve(data.result):reject(Error('AI chưa trả được nền hợp lệ.'));};
     worker.onerror=()=>reject(Error('Trình duyệt chưa chạy được AI tái tạo nền. Vùng tô vẫn giữ; thử lại hoặc chọn Vá nền nhanh.'));
     worker.postMessage({input,assets:{root}},[input.data.buffer,input.mask.buffer,...(input.protect?[input.protect.buffer]:[]),...(input.exclude?[input.exclude.buffer]:[])]);
    });
   }catch(error){if(/Worker is not defined|SecurityError/i.test(String(error)))throw Error('Trình duyệt chưa mở được AI tái tạo nền. Chọn Vá nền nhanh hoặc mở bản web RAY.');throw error;}
   finally{clearTimeout(timer);worker?.terminate();if(token===sequence)active=null;}
  }
  return{repair,cancel};
 }
 // v238: chạm là xóa. One worker keeps the 256 px model ready between taps; it goes when the tool is left, on a stop or on any error.
 function createQuick(options={}){
  const size=options.size||256;let worker=null,job=null,ready=null,idle=0;
  const root=()=>{const base=options.base||new URL('./',script||(typeof location==='undefined'?'https://ray.invalid/darkroom/':location.href)).href;return{base,assets:{root:new URL('../vendor/inpaint/',base).href}};};
  function release(reason='Đã dừng AI. Vùng tô vẫn được giữ.'){clearTimeout(idle);const old=job;job=null;ready=null;worker?.terminate();worker=null;if(old){clearTimeout(old.timer);old.reject(Error(reason));}}
  function ask(message,transfer,report){
   if(job)return Promise.reject(Error('AI đang bận.'));clearTimeout(idle);
   return new Promise((resolve,reject)=>{
    const {base,assets}=root();
    try{worker=worker||(options.makeWorker?options.makeWorker(new URL('inpaint-worker.js',base).href):new Worker(new URL('inpaint-worker.js',base).href));}catch(error){reject(Error('Trình duyệt chưa mở được AI tái tạo nền. Chọn Vá nền nhanh hoặc mở bản web RAY.'));return;}
    const mine=job={reject,timer:setTimeout(()=>{if(job===mine)release('AI mất quá lâu trên thiết bị này. Vùng tô vẫn giữ; thử vùng nhỏ hơn hoặc chọn Vá nền nhanh.');},options.timeout||120000)},end=()=>{clearTimeout(mine.timer);job=null;idle=setTimeout(()=>{if(!job)release();},options.idle||150000);idle.unref?.();};
    worker.onmessage=({data})=>{if(job!==mine)return;if(data.status){report(data.status);return;}if(data.error){end();release();reject(Error(data.error));return;}end();resolve(data.result||true);};
    worker.onerror=()=>{if(job!==mine)return;end();release();reject(Error('Trình duyệt chưa chạy được AI tái tạo nền. Vùng tô vẫn giữ; thử lại hoặc chọn Vá nền nhanh.'));};
    worker.postMessage({...message,assets,keep:true,size},transfer);
   });
  }
  async function warm(report=()=>{}){if(ready)return ready;const mine=ready=ask({},[],report);try{return await mine;}catch(error){if(ready===mine)ready=null;throw error;}}
  async function repair(input,report=()=>{}){
   await warm(report);
   return ask({input:{...input,modelSize:size}},[input.data.buffer,input.mask.buffer,...(input.protect?[input.protect.buffer]:[]),...(input.exclude?[input.exclude.buffer]:[])],report);
  }
  // True when the model is on the device already: only then is it loaded before the first tap.
  async function stored(){try{if(root().assets.root.startsWith('file:'))return false;const id='ray-inpaint-lama-512-int8-v1';if(!await caches.has(id))return false;return(await(await caches.open(id)).keys()).length>=4;}catch{return false;}}
  return{warm,repair,stored,release,get loaded(){return!!ready&&!job;},get busy(){return!!job;}};
 }
 return{...createClient(),createClient,quick:createQuick(),createQuick};
});
