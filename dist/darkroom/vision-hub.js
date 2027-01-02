/* RayVision — nhận diện AI một lần cho mỗi ảnh (v129).
   Trước đây Makeup, Nhuộm tóc, Chỉnh dáng và AI Composer mỗi nơi tự tạo worker, tải thư viện và mô hình rồi quét lại
   cùng một ảnh (một lượt dùng thường mở 16 mô hình). Trung tâm này chạy một lượt chung trong một worker: tách người/da/tóc,
   tóc chi tiết, khuôn mặt và tư thế. Phần công cụ đang cần chạy trước; phần còn lại chạy nền ngay sau đó. Kết quả được giữ
   theo ảnh để mọi công cụ dùng lại.
   Mỗi mô hình vẫn mở/đóng lần lượt như engine gốc (giới hạn bộ nhớ trên điện thoại); worker được giữ thêm một lúc giữa
   các công cụ rồi tự tắt. Lỗi ở trung tâm thì từng công cụ quay về đường nhận diện cũ của nó. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayVision=api.browser(root);})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const ALL=['segment','hair','face','pose'];
 const order=kinds=>ALL.filter(kind=>kinds.includes(kind));
 const copyMaps=m=>m?{width:m.width,height:m.height,skin:Uint8Array.from(m.skin),hair:Uint8Array.from(m.hair),foreground:Uint8Array.from(m.foreground),...(m.crowd?{crowd:true}:{})}:null;
 const copySemantic=s=>s?{skin:Uint8Array.from(s.skin),hair:Uint8Array.from(s.hair),other:Uint8Array.from(s.other)}:null;
 const copyPoints=list=>(Array.isArray(list)?list:[]).map(points=>(points||[]).map(p=>({...p})));
 const copyInstances=list=>(list||[]).map(i=>({landmarks:copyPoints([i.landmarks])[0],width:i.width,height:i.height,data:Uint8Array.from(i.data)}));
 // Lượt tìm kỹ chỉ được thêm người, không được làm mất người đã thấy.
 const middle=face=>{let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of face||[]){if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y))continue;x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y);}return{x:(x0+x1)/2,y:(y0+y1)/2,w:x1-x0,h:y1-y0};};
 function joinFaces(now,before){const boxes=now.map(middle);return now.concat(before.filter(face=>{const b=middle(face);return!boxes.some(o=>Math.abs(o.x-b.x)<.5*Math.max(o.w,b.w)&&Math.abs(o.y-b.y)<.5*Math.max(o.h,b.h));}));}
 // Lấy mẫu song tuyến một mặt nạ 8 bit sang kích thước khác (các bản đồ gốc vốn được nội suy từ 256 px của mô hình).
 function resample(plane,W,H,w,h){
  if(W===w&&H===h)return Uint8Array.from(plane);const out=new Uint8Array(w*h);
  for(let y=0;y<h;y++){const v=Math.max(0,Math.min(H-1,(y+.5)*H/h-.5)),y0=Math.floor(v),y1=Math.min(H-1,y0+1),fy=v-y0;
   for(let x=0;x<w;x++){const u=Math.max(0,Math.min(W-1,(x+.5)*W/w-.5)),x0=Math.floor(u),x1=Math.min(W-1,x0+1),fx=u-x0,top=plane[y0*W+x0]+(plane[y0*W+x1]-plane[y0*W+x0])*fx,bottom=plane[y1*W+x0]+(plane[y1*W+x1]-plane[y1*W+x0])*fx;out[y*w+x]=Math.round(top+(bottom-top)*fy);}}
  return out;
 }
 function resampleMaps(m,maxEdge){
  if(!m)return null;const k=Math.min(1,maxEdge/Math.max(m.width,m.height)),w=Math.max(1,Math.round(m.width*k)),h=Math.max(1,Math.round(m.height*k));
  return{width:w,height:h,skin:resample(m.skin,m.width,m.height,w,h),hair:resample(m.hair,m.width,m.height,w,h),foreground:resample(m.foreground,m.width,m.height,w,h),...(m.crowd?{crowd:true}:{})};
 }
 // Một mặt nạ người chung chia cho từng người theo mốc cơ thể gần nhất (cùng cách của Chỉnh dáng).
 function splitPeople(all,W,H,poses){
  if(poses.length<2)return poses.map(()=>all);const s=Math.min(1,256/Math.max(W,H)),GW=Math.max(1,Math.round(W*s)),GH=Math.max(1,Math.round(H*s)),owner=new Uint8Array(GW*GH),aspect=W/H;
  for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){const u=(gx+.5)/GW,v=(gy+.5)/GH;let best=0,bd=Infinity;for(let k=0;k<poses.length;k++)for(const q of poses[k]){if(!Number.isFinite(q?.x)||!Number.isFinite(q?.y))continue;const dx=(u-q.x)*aspect,dy=v-q.y,d=dx*dx+dy*dy;if(d<bd){bd=d;best=k;}}owner[gy*GW+gx]=best;}
  const masks=poses.map(()=>new Uint8Array(all.length));for(let y=0;y<H;y++){const row=Math.min(GH-1,Math.floor(y*GH/H))*GW;for(let x=0;x<W;x++){const i=y*W+x;if(all[i])masks[owner[row+Math.min(GW-1,Math.floor(x*GW/W))]][i]=all[i];}}return masks;
 }
 // Kết quả cho Chỉnh dáng: tư thế, mặt và mặt nạ từng người từ vùng người chung.
 function bodyResult(out){
  const errors=(out.errors||[]).filter(k=>['pose','face','segment'].includes(k)),result={poses:copyPoints(out.poses),faces:copyPoints(out.faces),masks:[],errors,errorDetails:{}};
  for(const kind of errors)result.errorDetails[kind]=(out.reasons||[]).find(r=>r.startsWith(kind+':'))||kind;
  const m=out.maps;if(m&&result.poses.length){const all=new Uint8Array(m.foreground.length);for(let i=0;i<all.length;i++)all[i]=m.foreground[i]>=128?255:0;result.masks=splitPeople(all,m.width,m.height,result.poses).map(foreground=>({width:m.width,height:m.height,foreground:result.poses.length<2?Uint8Array.from(foreground):foreground}));}
  return result;
 }
 function createHub({run,isCurrent=()=>true,analysisImage,idle=()=>{},backgroundDelay=250,setTimer=(fn,ms)=>setTimeout(fn,ms)}={}){
  if(typeof run!=='function'||typeof analysisImage!=='function')throw Error('RayVision cần hàm chạy nhận diện và ảnh phân tích.');
  const records=new WeakMap();let chain=Promise.resolve();const stats={passes:0,kinds:{segment:0,hair:0,face:0,pose:0}};
  function record(photo){let r=records.get(photo);if(!r){r={maps:null,semantic:null,faces:null,poses:null,instances:null,done:new Set(),tried:new Set(),warnings:[],reasons:[],size:null,running:null,light:false};records.set(photo,r);}return r;}
  function view(r,kinds){
   const errors=kinds.filter(k=>!r.done.has(k)&&r.tried.has(k));
   return{maps:copyMaps(r.maps),semantic:copySemantic(r.semantic),faces:copyPoints(r.faces),poses:copyPoints(r.poses),instances:copyInstances(r.instances),errors,reasons:r.reasons.filter(t=>errors.some(k=>t.startsWith(k+':'))),warnings:kinds.includes('hair')?r.warnings.slice():[],cached:kinds.every(k=>r.done.has(k))};
  }
  function merge(r,kinds,out,deep=false){
   const failed=new Set(out.errors||[]);
   if(out.maps&&!failed.has('segment')&&(kinds.includes('segment')||kinds.includes('hair')||!r.maps)){r.maps=copyMaps(out.maps);if(out.semantic)r.semantic=copySemantic(out.semantic);}
   if(kinds.includes('segment')&&out.maps&&!failed.has('segment'))r.done.add('segment');
   if(kinds.includes('hair')&&out.maps&&!failed.has('hair'))r.done.add('hair');
   if(kinds.includes('face')&&!failed.has('face')){r.faces=deep?joinFaces(copyPoints(out.faces),r.faces||[]):copyPoints(out.faces);r.done.add('face');}
   if(kinds.includes('pose')&&!failed.has('pose')&&Array.isArray(out.poses)){r.poses=copyPoints(out.poses);r.instances=copyInstances(out.instances);r.done.add('pose');}
   for(const k of kinds)r.tried.add(k);
   for(const w of out.warnings||[])if(!r.warnings.includes(w))r.warnings.push(w);
   r.reasons=(out.reasons||[]).slice();
  }
  // Một lượt = một worker job tuần tự (một mô hình mở tại một thời điểm); các lượt nối đuôi nhau.
  function pass(photo,r,kinds,notify,light,deep=false){
   const job=chain.then(async()=>{
    const need=order(kinds.filter(k=>!r.done.has(k)));if(!need.length)return;
    if(r.light===undefined||r.size===null)r.light=!!light;
    const image=await analysisImage(photo,r.size,r.light);if(!r.size)r.size={width:image.width,height:image.height};
    const prior=r.maps||r.faces?{maps:need.includes('segment')?null:r.maps,semantic:need.includes('segment')?null:r.semantic,faces:need.includes('face')?null:r.faces}:null;
    stats.passes++;for(const k of need)stats.kinds[k]++;
    // Công cụ đến sau, chờ lượt đang chạy, vẫn nhận được thông báo tiến độ của lượt đó.
    const tell=message=>{try{notify(message);}catch{}for(const listener of r.listeners||[])try{listener(message);}catch{}};
    let out;try{out=await run(image,{kinds:need,prior,notify:tell,...(deep?{deep}:{})});}
    catch(error){out={maps:null,faces:[],errors:need.slice(),reasons:need.map(k=>k+': '+String(error?.message||error).slice(0,90)),warnings:[]};}
    merge(r,need,out,deep);
   });
   chain=job.catch(()=>{});return job;
  }
  // v260: đang chạy một AI nặng (làm nét mặt) thì lượt chạy nền đợi tới khi xong: hai AI cùng mở là iPhone thiếu bộ nhớ.
  // Lượt nền bị cắt ngang lúc đó được chạy lại từ đầu, không tính là đã thử.
  let held=0;const later=[];
  function hold(){let on=true;held++;return()=>{if(!on)return;on=false;if(!--held)for(const go of later.splice(0))go();};}
  function scheduleRest(photo,r){
   if(r.restScheduled)return;r.restScheduled=true;
   setTimer(()=>{
    r.restScheduled=false;if(!isCurrent(photo))return;if(held){later.push(()=>scheduleRest(photo,r));return;}const rest=ALL.filter(k=>!r.done.has(k)&&!r.tried.has(k));if(!rest.length){idle();return;}
    const job=pass(photo,r,rest,()=>{},r.light);r.running=job;job.finally(()=>{if(r.running===job)r.running=null;if(held&&rest.some(k=>!r.done.has(k))){for(const k of rest)if(!r.done.has(k))r.tried.delete(k);later.push(()=>scheduleRest(photo,r));}idle();});
   },backgroundDelay);
  }
  // v266: người dùng bấm quét lại vì thiếu người. Tìm mặt kỹ hơn một lần; thấy thêm ai thì tách tóc, da lại cho đủ người.
  // Lượt này hỏng thì mọi thứ đã có vẫn giữ nguyên.
  async function lookAgain(photo,r,wanted,notify,light){
   const had=r.faces?.length||0,redo=async(kinds,deep)=>{
    for(const k of kinds){r.done.delete(k);r.tried.delete(k);}
    const job=pass(photo,r,kinds,notify,light,deep);r.running=job;
    try{await job;}finally{if(r.running===job)r.running=null;for(const k of kinds){r.done.add(k);r.tried.add(k);}}
   };
   r.deep=true;await redo(['face'],true);
   const more=['segment','hair'].filter(k=>wanted.includes(k)&&r.done.has(k));if(r.faces.length>had&&more.length)await redo(more,false);
  }
  async function ensure(photo,kinds,{notify=()=>{},light=false,retry=false,again=false}={}){
   if(!photo)throw Error('Chưa có ảnh để nhận diện.');const r=record(photo),wanted=order(kinds);
   if(retry)for(const k of wanted)if(!r.done.has(k))r.tried.delete(k);
   while(r.running&&wanted.some(k=>!r.done.has(k))){(r.listeners||=new Set()).add(notify);try{await r.running.catch(()=>{});}finally{r.listeners.delete(notify);}}
   if(again&&wanted.includes('face')&&r.done.has('face')&&!r.deep)await lookAgain(photo,r,wanted,notify,light);
   const need=wanted.filter(k=>!r.done.has(k)&&!r.tried.has(k));
   if(need.length){const job=pass(photo,r,need,notify,light);r.running=job;try{await job;}finally{if(r.running===job)r.running=null;}}
   scheduleRest(photo,r);
   return view(r,wanted);
  }
  return{
   ensure,hold,
   peek(photo){const r=records.get(photo);return r?view(r,[...r.done]):null;},
   has(photo,kind){return!!records.get(photo)?.done.has(kind);},
   // Nhận kết quả mặt từ nơi khác (Makeup Lab) cho đúng ảnh này khi trung tâm chưa có.
   offerFaces(photo,faces){if(!photo||!Array.isArray(faces))return false;const r=record(photo);if(r.done.has('face'))return false;r.faces=copyPoints(faces);r.done.add('face');r.tried.add('face');return true;},
   forget(photo){records.delete(photo);},
   stats
  };
 }
 // ===== Trình duyệt: một worker dùng chung, chạy engine nhận diện của beauty-runtime (đã gói đủ logic tóc chi tiết). =====
 function browser(root){
  // BEAUTY_ASSETS và source là biến toàn cục của lõi editor (const/let), không phải thuộc tính window.
  const assets=()=>{const a=typeof BEAUTY_ASSETS!=='undefined'?BEAUTY_ASSETS:root.BEAUTY_ASSETS||{};return{roots:a.roots,segment:a.segment,hair:a.hair,face:a.face,look:a.look,pose:a.pose};};
  const current=()=>typeof source!=='undefined'?source:root.source;
  let worker=null,idleTimer=0,seq=0;const waiting=new Map();
  function stopWorker(){clearTimeout(idleTimer);idleTimer=0;if(worker){worker.terminate();worker=null;}for(const [,w]of waiting)w.reject(Error('Đã dừng nhận diện.'));waiting.clear();}
  function makeWorker(){
   const engine=root.RayBeautyRuntime?.engine;if(typeof engine!=='function'||typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap!=='function')return null;
   const code='"use strict";const start='+engine.toString()+`;
    self.onmessage=async({data})=>{const {id,image,assets}=data;
     try{const engine=await start(assets);let out;try{out=await engine.detect(image,message=>self.postMessage({id,message}));}finally{try{await engine.close();}catch{}}
      const list=[];const add=a=>{if(a&&a.buffer&&!list.includes(a.buffer))list.push(a.buffer);};
      if(out.maps){add(out.maps.skin);add(out.maps.hair);add(out.maps.foreground);}if(out.semantic){add(out.semantic.skin);add(out.semantic.hair);add(out.semantic.other);}for(const i of out.instances||[])add(i.data);
      self.postMessage({id,result:out},list);
     }catch(e){self.postMessage({id,error:String(e&&e.message||e)});}
     finally{if(image&&image.close)image.close();}};`;
   const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));let w;try{w=new Worker(url);}finally{URL.revokeObjectURL(url);}
   w.onmessage=({data})=>{const job=waiting.get(data.id);if(!job)return;if(data.message){job.notify(data.message);return;}waiting.delete(data.id);if(data.error)job.reject(Error(data.error));else job.resolve(data.result);};
   w.onerror=e=>{e.preventDefault?.();stopWorker();};w.onmessageerror=()=>stopWorker();return w;
  }
  async function run(image,{kinds,prior,notify,deep=false}){
   clearTimeout(idleTimer);idleTimer=0;
   const jobAssets={...assets(),kinds,prior,poseAlways:true,refineHeads:true,zoom:true,...(deep?{deep}:{})};
   if(!worker)worker=makeWorker();
   if(worker){
    const bitmap=await createImageBitmap(image);const id=++seq;
    try{return await new Promise((resolve,reject)=>{waiting.set(id,{resolve,reject,notify});try{worker.postMessage({id,image:bitmap,assets:jobAssets},[bitmap]);}catch(e){waiting.delete(id);bitmap.close?.();reject(e);}});}
    catch(error){stopWorker();throw error;}
   }
   const engine=await root.RayBeautyRuntime.engine(jobAssets);try{return await engine.detect(image,notify);}finally{await engine.close?.();}
  }
  function analysisImage(photo,size,light){
   const W=photo.naturalWidth||photo.width,H=photo.naturalHeight||photo.height,k=size?size.width/W:Math.min(1,(light?768:1280)/Math.max(W,H)),c=root.document.createElement('canvas');
   c.width=size?size.width:Math.max(2,Math.round(W*k));c.height=size?size.height:Math.max(2,Math.round(H*k));const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(photo,0,0,c.width,c.height);return c;
  }
  const hub=createHub({run,analysisImage,isCurrent:photo=>current()===photo,idle:()=>{clearTimeout(idleTimer);idleTimer=setTimeout(()=>{if(!waiting.size)stopWorker();},30000);}});
  if(root.addEventListener)root.addEventListener('pagehide',stopWorker);
  return{...hub,bodyResult,resampleMaps,stop:stopWorker,rest(){if(!worker||waiting.size)return false;stopWorker();return true;},get workerAlive(){return!!worker;}};
 }
 return{ALL,createHub,bodyResult,resampleMaps,splitPeople,browser};
});
