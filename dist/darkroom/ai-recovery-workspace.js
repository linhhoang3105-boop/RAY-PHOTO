/* Read the actual layer insertion point without changing live editor state or using export buffers. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.RayRecoveryWorkspace=api;})(typeof globalThis!=='undefined'?globalThis:this,root=>{
 'use strict';
 const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v)),size=image=>({width:Number(image?.naturalWidth||image?.width)||0,height:Number(image?.naturalHeight||image?.height)||0});
 const release=canvas=>{if(canvas)canvas.width=canvas.height=0;};
 function create(options={}){
  for(const key of ['getSource','capture','makeCanvas'])if(typeof options[key]!=='function')throw Error('Thiếu kết nối vùng làm việc cứu sáng: '+key);
  const layers=options.layers;if(typeof layers?.renderSnapshot!=='function')throw Error('Chưa tải kết xuất lớp để kiểm tra cứu sáng.');
  const make=options.makeCanvas;let cache=null,revision=0,lastReview=null,faceQueue=Promise.resolve();
  const geometry=image=>typeof options.geometryRevision==='function'?options.geometryRevision(image):null;
  const signature=(image,base)=>JSON.stringify([size(image),geometry(image),base]);
  const current=entry=>!entry.obsolete&&entry.revision===revision&&options.getSource()===entry.image&&JSON.stringify(geometry(entry.image))===entry.geometry;
  function destroy(entry){if(entry&&entry.obsolete&&!entry.readers){release(entry.canvas);entry.canvas=null;entry.pixels=entry.preview=entry.recognition=null;}}
  function invalidate(){revision++;if(cache){cache.obsolete=true;destroy(cache);cache=null;}lastReview=null;}
  function acquire(image,base){
   if(options.getSource()!==image)return null;const key=signature(image,base);if(cache&&(cache.image!==image||cache.key!==key))invalidate();
   if(!cache){
    const {width:W,height:H}=size(image);if(!(W>=1&&H>=1))throw Error('Chưa đọc được kích thước ảnh để cứu sáng.');let input=null,target=null;
    try{input=make();const k=Math.min(1,512/Math.max(W,H));input.width=Math.max(1,Math.round(W*k));input.height=Math.max(1,Math.round(H*k));const ctx=input.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,input.width,input.height);
     target=make();layers.renderSnapshot(target,input,base,{retouch:true,decorate:false});if(target.width!==input.width||target.height!==input.height)throw Error('Khung ảnh cứu sáng không khớp nguồn.');
     const pixels=target.getContext('2d').getImageData(0,0,target.width,target.height);cache={image,key,geometry:JSON.stringify(geometry(image)),revision,readers:0,models:new Set(),obsolete:false,canvas:target,pixels,preview:null,recognition:null,recognitionPromise:null,recognitionReady:false};target=null;
    }finally{release(input);release(target);}
   }
   cache.readers++;return cache;
  }
  function relinquish(entry){if(entry){entry.readers--;destroy(entry);}}
  function pixelCopy(canvas,edge){
   if(Math.max(canvas.width,canvas.height)<=edge)return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
   const c=make(),k=edge/Math.max(canvas.width,canvas.height);try{c.width=Math.max(1,Math.round(canvas.width*k));c.height=Math.max(1,Math.round(canvas.height*k));const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(canvas,0,0,c.width,c.height);return ctx.getImageData(0,0,c.width,c.height);}finally{release(c);}
  }
  function limit(promise,ms){
   let expired=false,timer;return new Promise((resolve,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error('Tải mô hình cục bộ quá lâu.'));},ms);Promise.resolve(promise).then(value=>{clearTimeout(timer);if(expired){try{value?.close?.();}catch{}return;}resolve(value);},error=>{clearTimeout(timer);reject(error);});});
  }
  async function createFaceEngine(config){
   if(typeof options.createFaceEngine==='function')return options.createFaceEngine(config);
   const assets=typeof options.assets==='function'?options.assets():options.assets,href=options.baseURL||root.location?.href;if(!assets||!href)throw Error('Chưa có mô hình khuôn mặt cục bộ.');const page=new URL(href);
   const local=value=>{const url=new URL(value,href);if(url.protocol!==page.protocol||url.host!==page.host)throw Error('Chỉ dùng tài nguyên nhận diện đóng gói trên thiết bị.');return url.href.replace(/\/$/,'');};
   const roots=(assets.roots||[]).flatMap(value=>{try{return[local(value)];}catch{return[];}});if(!roots.length)throw Error('Chưa có thư viện nhận diện cục bộ.');
   const load=options.loadLibrary||(url=>import(url));let library,files;
   for(const path of roots)try{library=await limit(load(path+'/vision_bundle.mjs'),20000);files=await limit(library.FilesetResolver.forVisionTasks(path+'/wasm'),10000);break;}catch{library=files=null;}
   if(!library||!files)throw Error('Chưa mở được thư viện nhận diện cục bộ.');
   const modelURL=local(assets.face),fetcher=options.fetch||root.fetch?.bind(root);if(!fetcher)throw Error('Chưa đọc được mô hình khuôn mặt cục bộ.');
   const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),60000);let bytes;
   try{const response=await fetcher(modelURL,{credentials:'omit',signal:abort.signal});if(!response.ok)throw Error('Chưa đọc được mô hình khuôn mặt cục bộ.');bytes=new Uint8Array(await response.arrayBuffer());}finally{clearTimeout(timer);}
   let canvas=make(),model;
   try{model=await limit(library.FaceLandmarker.createFromOptions(files,{canvas,baseOptions:{modelAssetBuffer:bytes,delegate:'CPU'},runningMode:'IMAGE',numFaces:Math.max(1,Math.min(10,Number(config.numFaces)||10)),minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,outputFaceBlendshapes:false,outputFacialTransformationMatrixes:false}),45000);}
   catch(error){release(canvas);throw error;}
   return{detect(image){return{faces:model.detect(image).faceLandmarks||[]};},async close(){try{await model.close?.();}finally{model=null;release(canvas);canvas=null;}}};
  }
  async function leaseFaceEngine(config,entry){
   const prior=faceQueue;let unlock;faceQueue=new Promise(resolve=>{unlock=resolve;});await prior.catch(()=>{});
   if(!current(entry)){unlock();throw Error('Ảnh nhận diện đã thay đổi.');}
   try{const engine=await createFaceEngine(config);if(!engine||typeof engine.detect!=='function')throw Error('Chưa mở được mô hình khuôn mặt.');let closed=false;const leased={detect:(...args)=>engine.detect(...args),async close(){if(closed)return;closed=true;try{await engine.close?.();}finally{entry.models.delete(leased);unlock();}}};entry.models.add(leased);return leased;}catch(error){unlock();throw error;}
  }
  async function recognitionFor(entry,base,provided){
   if(entry.recognitionReady)return entry.recognition;if(entry.recognitionPromise)return entry.recognitionPromise;
   entry.recognitionPromise=(async()=>{
    const warped=!!options.bodyGeometryChanged?.(entry.image,base),image=warped?entry.canvas:entry.image,supplied=!warped&&provided!==undefined;let recognition=warped?null:provided;
    try{if(!recognition&&!warped)recognition=await options.getExistingRecognition?.(image);if(recognition?.source&&recognition.source!==image)recognition=null;
     if(!supplied&&!recognition?.maps&&!recognition?.faces?.length&&typeof options.recognize==='function'){
      const fresh=await options.recognize(image,message=>{if(current(entry))options.notify?.(message);});if(fresh&&(!fresh.source||fresh.source===image))recognition={...recognition,...fresh,maps:fresh.maps||recognition?.maps,faces:fresh.faces?.length?fresh.faces:recognition?.faces||[]};
     }
    }catch{/* Original coordinates are never a fallback after a body warp. */}
    if(!current(entry))return null;recognition=recognition?.maps||recognition?.faces?.length?recognition:{maps:null,faces:[]};
    const helper=options.recoveryRecognition||root.RayRecoveryRecognition;
    if(helper?.complete)try{recognition=await helper.complete(image,recognition,{createEngine:config=>leaseFaceEngine(config,entry),makeCanvas:make,isCurrent:()=>current(entry),notify:message=>{if(current(entry))options.notify?.(message);}});}catch{/* Keep useful recognition if optional completion is unavailable. */}finally{for(const model of [...entry.models])try{await model.close();}catch{}}
    if(!current(entry))return null;entry.recognition=recognition;entry.recognitionReady=true;return recognition;
   })();try{return await entry.recognitionPromise;}finally{entry.recognitionPromise=null;}
  }
  async function readWorkingImage(image,base,cachedRecognition){
   if(!base)base=options.capture();
   const entry=acquire(image,base);if(!entry)return null;
   try{const recognition=await recognitionFor(entry,base,cachedRecognition);if(!current(entry))return null;if(!entry.preview)entry.preview=pixelCopy(entry.canvas,256);
    return{data:entry.preview.data,width:entry.preview.width,height:entry.preview.height,detail:{data:entry.pixels.data,width:entry.pixels.width,height:entry.pixels.height,sourceWidth:size(image).width,sourceHeight:size(image).height},recognition:recognition||{maps:null,faces:[]}};
   }finally{relinquish(entry);}
  }
  function renderComponents(entry,base,components,input=entry.canvas){
   const p={...layers.cleared(base.p),rayRecovery:null,rayRecoveryAmount:1,rayRecoveryBrightness:0,rgAtmos:'off',frame:'none',stamp:false,adjustRegionShow:false,toneLocalShow:false},snapshot={p,focus:clone(base.focus),sun:clone(base.sun),leak:clone(base.leak),layers:components.map(c=>({...c,p:{...p,...clone(c.p),frame:'none',stamp:false},focus:clone(c.focus||base.focus),sun:clone(c.sun||base.sun),leak:clone(c.leak||base.leak)}))},target=make();
   try{layers.renderSnapshot(target,input,snapshot,{retouch:false,decorate:false});if(target.width!==entry.canvas.width||target.height!==entry.canvas.height)throw Error('Khung kiểm tra cứu sáng không khớp nguồn.');return target;}catch(error){release(target);throw error;}
  }
  async function checkRecovery(plan,base,analysis,{iteration=0,isCurrent=()=>true}={}){
   if(!base)base=options.capture();const image=options.getSource();if(!image)return{plan:null,metrics:{stale:true},status:''};const entry=acquire(image,base);if(!entry)return{plan:null,metrics:{stale:true},status:''};const canvases=[];let candidate=clone(plan);
   const valid=()=>current(entry)&&isCurrent()!==false,read=canvas=>canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
   try{
    if(!valid())return{plan:null,metrics:{stale:true},status:''};const review=options.review||root.RayRecoveryReview;if(typeof review?.retarget!=='function'||typeof review?.check!=='function')throw Error('Chưa tải bộ kiểm tra cứu sáng.');
    const prefix=(candidate.components||[]).filter(c=>['noise','veil'].includes(c.p?.rayRecovery?.stage)),prefixCanvas=prefix.length?renderComponents(entry,base,prefix):entry.canvas;if(prefixCanvas!==entry.canvas)canvases.push(prefixCanvas);const preLight=read(prefixCanvas);
    if(iteration===0){const next=await review.retarget(candidate,preLight,analysis);if(next?.components)candidate=next;if(!valid())return{plan:null,metrics:{stale:true},status:''};}
    const full=renderComponents(entry,base,(candidate.components||[]).filter(c=>c.p?.rayRecovery));canvases.push(full);
    const steps=(candidate.components||[]).filter(c=>['noise','focus','veil'].includes(c.p?.rayRecovery?.stage)),focusCanvas=steps.some(c=>c.enabled!==false&&c.p.rayRecovery.stage==='focus')?renderComponents(entry,base,steps):null;if(focusCanvas)canvases.push(focusCanvas);const light=(candidate.components||[]).filter(c=>c.p?.rayRecovery?.stage==='light'),lightCanvas=light.length?renderComponents(entry,base,light,prefixCanvas):prefixCanvas;if(lightCanvas!==prefixCanvas)canvases.push(lightCanvas);
    const result=await review.check(candidate,entry.pixels,read(full),{analysis,iteration,preLight,lightOnly:read(lightCanvas),...(focusCanvas?{focused:read(focusCanvas)}:{})});if(!valid())return{plan:null,metrics:{stale:true},status:''};
    const changed=result?.plan||candidate,metrics=clone(result?.metrics||{}),status=String(result?.status||'');lastReview={metrics,status};return{plan:JSON.stringify(changed)!==JSON.stringify(plan)?changed:null,metrics,status};
   }finally{for(const canvas of canvases)release(canvas);relinquish(entry);}
  }
  return{readWorkingImage,checkRecovery,getGeometryRevision:geometry,dispose:invalidate,get lastReview(){return clone(lastReview);}};
 }
 return{VERSION:2,create};
});
