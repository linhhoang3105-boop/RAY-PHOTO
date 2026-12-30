/* RAY "Làm nét mặt AI" (v160): nút trong AI Composer, một lớp riêng tắt/bỏ được, AI chạy trên máy.
   Lớp chỉ đổi phần nét (tần số cao của độ sáng) trong viền mặt; ánh sáng và màu vẫn là của các lớp RAY bên dưới. */
(function(root){
 'use strict';
 const Core=root.RayFaceAICore,Runtime=root.RayFaceAIRuntime;if(!Core||typeof document==='undefined')return;
 const CONSENT='ray-face-ai-consent-v1',TITLE='AI · Nét mặt AI';let busy=false,waiting=false,ui=null,hint=null;
 // v231: bản app cửa hàng (RAY_STORE_APP) không kèm mô hình GFPGAN: một phần của nó chỉ cho dùng phi thương mại. Ở bản đó chỉ còn
 // "Cứu nét cả ảnh" (Real-ESRGAN, BSD-3), nút và lời nhắc ở đây nói đúng việc ấy.
 const FACE=root.RAY_STORE_APP!==true;
 // v176 một chạm: ảnh có mặt mờ thật (bộ cứu sáng đo độ mờ ≥ 0,4 — mờ nét, rung tay, lóa phủ) thì chọn một kiểu Cứu sáng
 // là tự gọi luôn AI làm nét mặt, như các app "AI enhance" một chạm. Mỗi ảnh một lần; lớp "Nét mặt AI" lấy chi tiết từ
 // ảnh gốc nên đổi kiểu Cứu sáng sau đó vẫn giữ lớp, không chạy lại. Lần đầu vẫn hỏi trước khi tải mô hình; từ chối thì
 // phiên này không hỏi lại. Tắt được bằng ô "Tự làm nét mặt mờ" (lưu trên máy).
 const AUTO='ray-face-ai-auto-v1',SOFT=.4;let autoDone=null,autoDeclined=false;
 function autoOn(){try{return localStorage.getItem(AUTO)!=='0';}catch{return true;}}
 // v179: also a face the focus measure reads out of focus (need × confidence ≥ 0,4), and then with every Composer style
 // (the style's own "Lấy nét" layer sharpens the frame; the face AI rebuilds the face detail the blur took).
 function focusSoft(lr){const f=lr?.focus;return !!f&&(Number(f.need)||0)*(Number(f.confidence)||0)>=SOFT;}
 // v237: người cử động nên mặt nhòe, còn nền nét căng: đo cả khung thì tưởng ảnh nét nên trước đây không tự chạy. Nay đo ngay
 // trên khuôn mặt (figure). blurs: số đo theo ảnh, dùng chung với "Làm nét người" (frame-ai.js).
 const blurs=new WeakMap(),blurOf=image=>image&&blurs.get(image)||null,movedFace=lr=>(Number(lr?.focus?.figure?.soft)||0)>=.5;
 async function measureBlur(image){
  if(!image||blurs.has(image))return blurOf(image);const s=root.RayAIComposer?.controller?.state,known=s?.active?s.analysis?.lightRecovery:null;let out=known?.focus?.figure||null,faces=out?1:0;
  if(!out){
   let c=null;try{
    // Tìm người trước rồi mới tìm mặt: mặt nhỏ chỉ thấy khi phóng vào chỗ có người, và kết quả dò được dùng chung cả app.
    const found=await root.RayVision?.ensure?.(image,['segment','face'],{light:document.body.dataset.lightPreview==='true',notify:()=>{}}),W=image.naturalWidth||image.width,H=image.naturalHeight||image.height,k=Math.min(1,1280/Math.max(W,H));faces=found?.faces?.length||0;
    if(found?.faces?.length&&root.RayAILightRecovery?.figureFocus){c=document.createElement('canvas');c.width=Math.round(W*k);c.height=Math.round(H*k);const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(image,0,0,c.width,c.height);out=root.RayAILightRecovery.figureFocus(x.getImageData(0,0,c.width,c.height),found.faces);}
   }catch{return null;}finally{if(c)c.width=c.height=0;}
  }
  blurs.set(image,{...(out||{soft:0,sigma:0}),faces});return blurOf(image);
 }
 function softFace(state){const lr=state?.analysis?.lightRecovery;return !!lr&&Array.isArray(lr.measurements)&&lr.measurements.length>0&&((Number(lr.scores?.trueBlur)||0)>=SOFT||focusSoft(lr)||movedFace(lr));}
 async function autoSharpen(){
  const c=root.RayAIComposer?.controller,s=c?.state,image=typeof source!=='undefined'?source:null;
  if(!autoOn()||busy||waiting||!image||!s?.active||s.busy||!(/^recovery-/.test(String(s.style||''))||focusSoft(s.analysis?.lightRecovery)||movedFace(s.analysis?.lightRecovery))||autoDone===image)return;
  // v225: a photo blurred all over also gets "Cứu nét cả ảnh", with or without a face in it.
  const face=FACE&&!autoDeclined&&softFace(s)&&!current();if(!face&&!root.RayFrameAI?.wanted?.(image))return;
  autoDone=image;await run({auto:true,face});
 }
 function hook(){
  const c=root.RayAIComposer?.controller;if(!c||c.rayFaceAuto)return;const compose=c.compose;if(typeof compose!=='function')return;
  c.compose=async function(...args){const done=await compose.apply(this,args);if(done)setTimeout(()=>{autoSharpen().catch(()=>{});},0);return done;};c.rayFaceAuto=true;
 }
 // v245: mục Chữa rung (shake-fix.js) nghe cùng một dòng báo.
 const watchers=new Set(),tell=text=>{for(const fn of watchers)try{fn({text,busy,waiting});}catch{}};
 const say=text=>{tell(text);if(ui){ui.status.textContent=text;ui.status.hidden=!text;}if(hint&&(busy||waiting||hint.asked)){hint.text.textContent=text||hint.idle;}};
 const isFaceLayer=layer=>!!layer?.p?.rayFaceAI;
 // Pixel pass: runs inside every render (preview and full-size export) after the layer's own body warp.
 // Crop / rotate / flip after the run moves the face: the layer then stays inert until it is made again.
 function geometry(){try{const g=root.RayPhotoEdit?.capture?.();return g&&Array.isArray(g.matrix)?[g.width,g.height,...g.matrix].map(v=>Math.round(Number(v)*1e5)/1e5).join(','):'';}catch{return'';}}
 // v225: a layer made now follows the face through later turns, mirrors and crops; older layers keep the rule above.
 let moved={};
 function placed(desc){
  const now=geometry();if(desc.geometry===undefined||desc.geometry===now)return desc;if(!(desc.version>=3))return null;if(moved.of===desc&&moved.now===now)return moved.desc;
  const read=text=>{const v=String(text).split(',').map(Number);return v.length===8?{width:v[0],height:v[1],matrix:v.slice(2)}:null;};moved={of:desc,now,desc:now?Core.moved(desc,read(desc.geometry),read(now)):null};return moved.desc;
 }
 function apply(ctx,W,H,p){
  if(!Core.active(p))return;const desc=placed(p.rayFaceAI);if(!desc)return;
  try{
   const boxes=Core.regions(desc,W,H);if(!boxes)return;let x0=W,y0=H,x1=0,y1=0;
   for(const b of boxes)if(b){x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.width);y1=Math.max(y1,b.y+b.height);}
   if(x1-x0<2||y1-y0<2)return;const image=ctx.getImageData(x0,y0,x1-x0,y1-y0);
   if(Core.render(image,desc,{amount:p.rayFaceAIAmount??1,frameWidth:W,frameHeight:H,x0,y0}))ctx.putImageData(image,x0,y0);
  }catch{/* A damaged descriptor leaves the layer inert instead of breaking the photo. */}
 }
 // Lớp mặt đang hiện, kiểu vẽ lại (phiên bản 4): "Làm nét người" chừa chỗ này ra để cùng một nét không bị làm sắc hai lần.
 function redrawn(){const layer=current();if(!layer||layer.enabled===false||!Core.active(layer.p)||layer.p.rayFaceAI.version!==Core.REDRAW)return null;const desc=placed(layer.p.rayFaceAI);return desc?{desc,amount:Number(layer.p.rayFaceAIAmount??1)}:null;}
 function local(path){return new URL(path,location.href).href;}
 async function createFaceEngine(config){
  const assets=typeof BEAUTY_ASSETS!=='undefined'?BEAUTY_ASSETS:null,base=String(assets?.roots?.[0]||'').replace(/\/$/,'');if(!base||!assets.face)throw Error('Chưa có mô hình khuôn mặt.');
  const library=await import(base+'/vision_bundle.mjs'),files=await library.FilesetResolver.forVisionTasks(base+'/wasm'),response=await fetch(assets.face,{credentials:'omit'});if(!response.ok)throw Error('Chưa đọc được mô hình khuôn mặt.');
  const bytes=new Uint8Array(await response.arrayBuffer());let canvas=document.createElement('canvas'),model=await library.FaceLandmarker.createFromOptions(files,{canvas,baseOptions:{modelAssetBuffer:bytes,delegate:'CPU'},runningMode:'IMAGE',numFaces:Math.max(1,Math.min(10,Number(config?.numFaces)||10)),minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,outputFaceBlendshapes:false,outputFacialTransformationMatrixes:false});
  return{detect(image){return{faces:model.detect(image).faceLandmarks||[]};},async close(){try{await model?.close?.();}finally{model=null;canvas.width=canvas.height=0;canvas=null;}}};
 }
 // Reuse the shared recognition, then RAY's small/dark-face completion (zoomed head crops, gamma retry).
 async function findFaces(image){
  const hub=root.RayVision;let recognition={maps:null,faces:[]};
  if(hub?.ensure)try{const out=await hub.ensure(image,['segment','face'],{light:document.body.dataset.lightPreview==='true',notify:say});recognition={...out,maps:hub.resampleMaps?hub.resampleMaps(out.maps,512):out.maps};}catch{}
  // v164: một bộ nhận diện mặt dùng chung cho cả bước tìm mặt nhỏ/tối và bước phóng to từng mặt (trước đây mở hai
  // bộ riêng trên trang, mỗi bộ giữ vùng nhớ WASM riêng ngay trước lúc AI làm nét cần ~550 MB).
  let shared=null;const engine={get:async()=>shared??=createFaceEngine({numFaces:6}),close:async()=>{const e=shared;shared=null;try{await (await e)?.close?.();}catch{}}};
  const borrowed=async()=>{const e=await engine.get();return{detect:image=>e.detect(image),close:async()=>{}};};
  try{
   const helper=root.RayRecoveryRecognition;
   if(helper?.complete)try{recognition=await helper.complete(image,recognition,{createEngine:borrowed,makeCanvas:()=>document.createElement('canvas'),notify:say,maxFaces:6});}catch{}
   const faces=Array.isArray(recognition?.faces)?recognition.faces.filter(f=>Array.isArray(f)&&f.length>=468).slice(0,8):[];
   return faces.length?await refine(image,faces,borrowed):faces;
  }finally{await engine.close();}
 }
 // Small faces: landmarks found on a ≤512 px overview are a few pixels off. Detect again on a zoomed crop
 // around each face so the 512 × 512 alignment is accurate; keep the first answer when the zoom finds nothing close.
 async function refine(image,faces,createEngine=createFaceEngine){
  const W=image.naturalWidth||image.width,H=image.naturalHeight||image.height;let engine=null;
  try{engine=await createEngine({numFaces:3});}catch{return faces;}
  const out=[];
  try{
   for(const face of faces){
    let best=face,canvas=null;
    try{
     const xs=face.map(p=>p.x*W),ys=face.map(p=>p.y*H),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),size=Math.max(x1-x0,y1-y0),side=size*2.2,cx=(x0+x1)/2,cy=(y0+y1)/2,left=cx-side/2,top=cy-side/2;
     if(!(size>4))throw 0;canvas=document.createElement('canvas');canvas.width=canvas.height=Math.max(64,Math.min(512,Math.round(side*4)));const c=canvas.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,canvas.width,canvas.height);c.imageSmoothingQuality='high';c.drawImage(image,left,top,side,side,0,0,canvas.width,canvas.height);
     let close=Infinity;for(const points of engine.detect(canvas).faces){
      if(!Array.isArray(points)||points.length<468)continue;const px=points.map(p=>left+p.x*side),py=points.map(p=>top+p.y*side),s2=Math.max(Math.max(...px)-Math.min(...px),Math.max(...py)-Math.min(...py)),d=Math.hypot((Math.max(...px)+Math.min(...px))/2-cx,(Math.max(...py)+Math.min(...py))/2-cy);
      if(d<.25*size&&s2>.6*size&&s2<1.6*size&&d<close){close=d;best=points.map(p=>({x:(left+p.x*side)/W,y:(top+p.y*side)/H}));}
     }
    }catch{}finally{if(canvas)canvas.width=canvas.height=0;}
    out.push(best);
   }
  }finally{try{await engine.close();}catch{}}
  return out;
 }
 // v208: ảnh có người đứng trong bóng thì AI nhìn bản đã mở sáng và khử nhiễu của Cứu sáng (đèn người), không nhìn mảng
 // đen nhiễu của ảnh gốc nhân sáng lên: nét vẽ lại rõ và đúng khối mặt hơn nhiều. Bản này chỉ dùng cho AI, tối đa 2,6 MP.
 async function litCopy(image){
  const R=root.RayPersonRescue;if(!R?.planFor||!R.render)return null;
  const W=image.naturalWidth||image.width,H=image.naturalHeight||image.height;let plan=R.planFor(W,H,null,true);
  if(plan===undefined){await R.ready?.(30000,true);plan=R.planFor(W,H,null,true);}
  if(!plan?.field||!(plan.field.need>.8))return null;
  const k=Math.min(1,Math.sqrt(2.6e6/(W*H))),c=document.createElement('canvas');c.width=Math.round(W*k);c.height=Math.round(H*k);
  try{const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(image,0,0,c.width,c.height);const im=x.getImageData(0,0,c.width,c.height);R.render(im,plan.field,{amount:1});x.putImageData(im,0,0);return{canvas:c,W,H};}
  catch{c.width=c.height=0;return null;}
 }
 function crop(image,face,lit){
  const c=document.createElement('canvas');c.width=c.height=Core.SIZE;const x=c.getContext('2d',{willReadFrequently:true});
  try{x.fillStyle='#000';x.fillRect(0,0,Core.SIZE,Core.SIZE);x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.setTransform(face.t.a,face.t.b,-face.t.b,face.t.a,face.t.tx,face.t.ty);if(lit)x.drawImage(lit.canvas,0,0,lit.W,lit.H);else x.drawImage(image,0,0);x.setTransform(1,0,0,1,0,0);return Uint8ClampedArray.from(x.getImageData(0,0,Core.SIZE,Core.SIZE).data);}
  finally{c.width=c.height=0;}
 }
 // v164: iPhone báo "chưa đủ bộ nhớ" khi ảnh đang có nhiều lớp: AI làm nét chạy cùng tiến trình với trang (v260: mô hình
 // chạy từng khúc nhỏ, đỉnh WASM còn ~81 MB thay vì ~550 MB; nhận diện chạy nền thì đợi, xem `hold` trong run()).
 // Trước khi chạy: tắt worker nhận diện dùng chung (giữ mô hình MediaPipe thêm 30 giây sau mỗi lần dùng) và nhả các bộ
 // đệm dựng lại được, cho trình duyệt một nhịp để dọn. Mọi thứ nhả ra đều tự dựng lại khi cần (nhận diện đã lưu kết quả).
 async function freeMemory(wait){
  try{root.RayVision?.stop?.();}catch{}
  try{root.RayLayers?.invalidate?.();}catch{}
  try{root.RayAdjustScope?.invalidate?.();}catch{}
  await new Promise(resolve=>setTimeout(resolve,wait));
 }
 // v237: viền người (cùng bản nhận diện với Blur) trong khung 512 của từng mặt: khuôn để dán nét mặt, tóc, cổ. Mặt quá tối thì
 // không dùng (AI nhìn bản đã mở sáng, đèn người chưa chắc chiếu tới tóc như vậy): giữ cách cũ.
 async function outlines(image,chosen,W,H){
  let m=null;try{m=(await root.RayLensBlur?.figure?.(image))?.maps;}catch{}if(!(m?.foreground?.length===m?.width*m?.height&&m.width>1))return;const S=128,at=(x,y)=>{x=Math.max(0,Math.min(m.width-1,x));y=Math.max(0,Math.min(m.height-1,y));const a=Math.floor(x),b=Math.floor(y),c=Math.min(m.width-1,a+1),d=Math.min(m.height-1,b+1),f=x-a,g=y-b,F=m.foreground;return(F[b*m.width+a]*(1-f)+F[b*m.width+c]*f)*(1-g)+(F[d*m.width+a]*(1-f)+F[d*m.width+c]*f)*g;};
  for(const face of chosen){if(Core.gain(crop(image,face,null),face.oval)>=3)continue;const matte=new Uint8Array(S*S);for(let v=0;v<S;v++)for(let u=0;u<S;u++){const [x,y]=Core.inverse(face.t,(u+.5)*Core.SIZE/S,(v+.5)*Core.SIZE/S);matte[v*S+u]=x<0||y<0||x>W||y>H?0:Math.round(at(x/W*m.width-.5,y/H*m.height-.5));}face.matte=matte;}
 }
 const lowMemory=error=>/bộ nhớ|memory/i.test(String(error?.message||error));
 async function runWithRetry(image,chosen){
  const prepare=async()=>{const lit=await litCopy(image);try{for(const face of chosen){face.rgba=crop(image,face,lit);face.gain=Core.gain(face.rgba,face.oval);face.dark=lit?Core.gain(crop(image,face,null),face.oval):face.gain;}}finally{if(lit)lit.canvas.width=lit.canvas.height=0;}return chosen;};
  const faces=await prepare();await freeMemory(250);
  try{return await runWorker(faces);}
  catch(error){
   if(!lowMemory(error)||source!==image)throw error;
   say('Thiết bị đang thiếu bộ nhớ: đang dọn bộ đệm rồi thử lại…');await freeMemory(1200);if(source!==image)throw error;
   try{return await runWorker(await prepare());}
   catch(again){if(lowMemory(again))throw Error('Thiết bị vẫn thiếu bộ nhớ cho AI làm nét mặt. Các lớp đã được lưu: tải lại trang RAY (ảnh và lớp tự mở lại) rồi bấm Làm nét mặt AI ngay, trước khi mở công cụ khác.');throw again;}
  }
 }
 function runWorker(faces){
  return new Promise((resolve,reject)=>{
   const worker=new Worker('face-ai-worker.js');let done=false;const finish=fn=>value=>{if(done)return;done=true;worker.terminate();fn(value);};
   worker.onmessage=({data})=>{if(data.status)return say(data.status);if(data.error)return finish(reject)(Error(data.error));finish(resolve)(data.results);};
   worker.onerror=event=>{event.preventDefault?.();finish(reject)(Error('Chưa chạy được AI làm nét mặt. Tải lại RAY rồi thử lại.'));};
   worker.postMessage({faces:faces.map(f=>({rgba:f.rgba,gain:f.gain,oval:f.oval,eyes:f.eyes,n:f.n,matte:f.matte||null})),assets:{root:local('../vendor/face-ai/'),ortRoot:local('../vendor/inpaint/')}},faces.map(f=>f.rgba.buffer));
  });
 }
 async function consent(){
  let agreed=false;try{agreed=localStorage.getItem(CONSENT)==='1';}catch{}
  const stored=agreed&&await Runtime?.cached?.(local('../vendor/face-ai/'));if(stored)return true;
  const text='Làm nét mặt AI\n\n• AI (GFPGAN) vẽ lại chi tiết cho khuôn mặt nhỏ hoặc tối; RAY giữ nguyên ánh sáng và màu của ảnh. Chi tiết là AI đoán nên có thể hơi khác người thật.\n• '+(agreed?'Mô hình chưa có trên máy này: ':'Lần đầu ')+'tải '+(Runtime?.model?.megabytes||86)+' MB (nên dùng Wi‑Fi), sau đó dùng được khi không có mạng.\n• Chạy ngay trên máy, không gửi ảnh đi. Mỗi khuôn mặt mất khoảng 10–40 giây.\n\nTiếp tục?';
  if(!root.confirm(text))return false;try{localStorage.setItem(CONSENT,'1');}catch{}return true;
 }
 function insert(layer){
  // Rendering a layer leaves keys P lacked (neutral defaults such as rayBasePreset) on P; add them first so the
  // recorded step equals the state after the next paint and one Undo removes the layer.
  for(const [key,value]of Object.entries(layer.p))if(!Object.hasOwn(P,key)&&key!=='rayFaceAI'&&key!=='rayFaceAIAmount')P[key]=value;
  const layers=RayLayers.capture(),existing=layers.findIndex(isFaceLayer);let next;
  if(existing>=0)next=layers.map((l,i)=>i===existing?layer:l);
  else{const grade=layers.findIndex(l=>l.aiComposer?.componentId==='recovery-film'||/-recovery-film$/.test(String(l.id)));next=grade>=0?[...layers.slice(0,grade),layer,...layers.slice(grade)]:[...layers,layer];}
  root.RaySession?.record?.();RayLayers.restore(next);root.RaySession?.showResult?.(false);if(typeof queue==='function')queue();root.RaySession?.record?.('Làm nét mặt AI');
  // v176: the composer takes this state as its new start, so the next style tap composes at once (the face layer stays).
  try{root.RayAIComposer?.controller?.sync?.('Đã áp dụng và làm nét mặt AI. Chọn kiểu khác để phối lại, lớp Nét mặt AI vẫn giữ.');}catch{}
 }
 // v213: pressed while another AI tool is still at work: wait for it and go on by itself. (It used to ask to press again,
 // and that line stayed there after the other tool had finished.) false = the photo changed or the other tool never ended.
 const others=()=>root.RayAIComposer?.busy?'AI Cứu sáng':typeof BEAUTY!=='undefined'&&BEAUTY.busy||typeof BODY_AI!=='undefined'&&BODY_AI.busy||root.RayCompose?.busy||root.RayRemove?.busy?'công cụ AI khác chạy':'';
 async function turn(image,limit=180000){
  let what=others();if(!what)return true;waiting=true;sync();say('Đang đợi '+what+' xong, RAY sẽ tự làm tiếp…');
  try{for(const start=Date.now();what&&Date.now()-start<limit;what=others()){await new Promise(done=>setTimeout(done,250));if((typeof source!=='undefined'?source:null)!==image)break;}}
  finally{waiting=false;}
  const free=!what&&(typeof source!=='undefined'?source:null)===image;if(!free){if(hint)hint.asked=false;say('');}sync();return free;
 }
 // scope (v245, nút Chữa rung): 'auto' theo số đo, 'scene' cả ảnh, 'figure' chỉ người, 'face' chỉ khuôn mặt. Luôn chạy khi được bấm;
 // chỉ hỏi tải AI khuôn mặt khi ảnh có mặt bị mờ. Bỏ trống: như trước, chỉ làm phần đo ra mờ.
 async function run({auto=false,face=true,scope=''}={}){
  if(busy||waiting)return;const image=typeof source!=='undefined'?source:null,F=root.RayFrameAI,ask=['auto','scene','figure'].includes(scope)?scope:'';if(!image){say(scope?'Mở một ảnh rồi bấm lại.':'Mở ảnh trước khi làm nét mặt.');return;}
  if(ask){const layer=F?.current?.();if(!F?.choose){say('Trình duyệt này chưa chạy được AI cứu nét.');return;}if(layer?.id&&(ask==='auto'||(ask==='figure')===!!layer.p.rayFrameAI?.figure)){say('Ảnh này đã được chữa rung. Kéo thanh Độ nét để tăng giảm.');return;}}
  if(ask!=='scene'&&scope!=='face'&&!blurs.has(image)){waiting=true;sync();say('Đang xem ảnh nhòe chỗ nào…');try{await measureBlur(image);}finally{waiting=false;sync();}}if(busy||image!==(typeof source!=='undefined'?source:null))return;
  const alone=ask?F.choose(image,ask).scope==='figure':scope!=='face'&&F?.kind?.(image)==='figure';
  const frame=!!ask||scope!=='face'&&!!F?.wanted?.(image);if(ask)face=ask==='auto'&&FACE&&!current()&&blurOf(image)?.faces>0&&((Number(blurOf(image).soft)||0)>=SOFT||!!F.wanted(image));
  if(!FACE){face=false;if(!frame){say(root.RayFrameAI?.current?.()?.id?'Ảnh này đã được cứu nét. Kéo "'+(root.RayFrameAI.current().p?.rayFrameAI?.figure?'Độ nét người':'Độ nét cả ảnh')+'" để tăng giảm.':'Ảnh này đã đủ nét nên RAY giữ nguyên.');return;}}
  if(face&&!await consent()){face=false;if(auto){autoDeclined=true;say('Bỏ qua làm nét mặt AI. Bấm nút bên dưới khi cần.');}else say('');if(!frame)return;}
  if(!await turn(image)||busy)return;const composer=root.RayAIComposer;
  if(auto)say(frame?(alone?'Người trong ảnh bị nhòe: AI đang làm nét người, nền giữ nguyên…':'Ảnh đang mờ: AI đang cứu nét cả ảnh…'):'Mặt trong ảnh đang mờ: AI đang làm nét mặt (10–40 giây)…');
  busy=true;sync();let resume=null,framed=false;const release=root.RayVision?.hold?.();
  try{
   const c=composer?.controller,s=c?.state;if(s?.active&&!s.applied&&s.variants?.length)c.apply();
   // The whole photo first (hair, clothes, hands, scene), then the face on top: the face never looks pasted onto a blur.
   if(frame){try{framed=await F.run(image,say,ask);}catch(error){if(!face||source!==image)throw error;console.warn('Chưa cứu nét được cả ảnh',error);}sync();}
   if(!face){say(framed?(alone?'Đã làm nét người, nền giữ nguyên. Kéo "Độ nét người" để giảm, hoặc ẩn lớp để so.':'Đã cứu nét cả ảnh. Kéo "Độ nét cả ảnh" để giảm, hoặc ẩn lớp để so.'):ask?'Ảnh này đã nét, AI không thêm được gì nên RAY giữ nguyên.':'');return;}
   const shape=geometry();say('Đang tìm khuôn mặt…');const W=image.naturalWidth||image.width,H=image.naturalHeight||image.height,points=await findFaces(image);
   const plans=[];for(const face of points){try{const plan=Core.plan(face,W,H);if(plan.weight>0&&plan.eye>=10&&plan.fit<120)plans.push(plan);}catch{}}
   plans.sort((a,b)=>b.eye-a.eye);const chosen=[];for(const plan of plans){const c=plan.t,center=Core.inverse(c,256,240);if(chosen.some(q=>{const o=Core.inverse(q.t,256,240);return Math.hypot(o[0]-center[0],o[1]-center[1])<.5*Math.max(q.eye,plan.eye);}))continue;chosen.push(plan);if(chosen.length>=Core.MAX_FACES)break;}
   if(!chosen.length)throw Error(points.length?'Khuôn mặt đã đủ lớn và rõ, hoặc quá nhỏ để AI làm nét.':'Chưa tìm thấy khuôn mặt trong ảnh.');
   if(alone)await outlines(image,chosen,W,H);
   resume=root.RayPreview?.pause?.();const results=await runWithRetry(image,chosen);
   const faces=[];results.forEach((r,i)=>{if(r&&r.corr>=.5){const f=chosen[i];faces.push({t:[f.t.a,f.t.b,f.t.tx,f.t.ty],n:r.n,q:r.q,weight:+f.weight.toFixed(4),...(r.cover?{cover:Core.toBase64(r.cover)}:{boost:Core.boostFor(f.dark)}),oval:f.oval,map:Core.toBase64(new Int8Array(r.map.buffer||r.map)),eyes:(r.eyes||[]).map(e=>({...e,map:Core.toBase64(e.map)}))});}});
   if(!faces.length)throw Error('AI chưa nhận ra khuôn mặt rõ ràng nên không đổi ảnh.');
   if(source!==image||geometry()!==shape)throw Error('Ảnh đã đổi (mở ảnh khác, xoay hoặc cắt) trong lúc AI chạy. Bấm lại để làm nét mặt cho ảnh hiện tại.');
   const desc={version:faces.some(f=>f.cover)?Core.REDRAW:Core.VERSION,model:Core.MODEL,id:root.crypto?.randomUUID?.()||'face-'+Date.now().toString(36)+Math.random().toString(36).slice(2),source:{width:W,height:H},geometry:shape,faces};Core.validate(desc);
   const p={...RayLayers.cleared({...P}),rayRecovery:null,rayRecoveryAmount:1,rayRecoveryBrightness:0,rgAtmos:'off',frame:'none',stamp:false,adjustRegionShow:false,toneLocalShow:false,rayFaceAI:desc,rayFaceAIAmount:1};
   insert({id:'face-ai-'+desc.id,title:TITLE,enabled:true,p,focus:{...F},sun:{...NK},leak:{...LK}});
   say((framed?alone?'Đã làm nét người, nền giữ nguyên. ':'Đã cứu nét cả ảnh. ':'')+'Đã thêm lớp "Nét mặt AI" cho '+faces.length+' khuôn mặt'+(results.length>faces.length?' (bỏ qua '+(results.length-faces.length)+' mặt AI không chắc)':'')+'. Kéo "Độ nét mặt AI" để giảm, hoặc ẩn lớp để so.');
  }catch(error){say((framed?alone?'Đã làm nét người, nền giữ nguyên. ':'Đã cứu nét cả ảnh. ':'')+String(error?.message||error));}
  finally{busy=false;try{release?.();}catch{}try{resume?.();}catch{}sync();}
 }
 /* v208 bản 25 màu: ảnh có mặt mất nét (người đứng trong bóng rất tối, hoặc ảnh mờ/lệch nét) thì hiện một dòng mời ở
    mép dưới khung ảnh, khi đang ở trang Bộ lọc. Không tự chạy, không tự tải mô hình: người dùng bấm mới hỏi tải và mới vẽ lại nét mặt. */
 const lost=new WeakMap(),BLURRED=['Ảnh bị mờ, rung','Người bị nhòe'];let again=0,tries=0;
 // Đo ngay trên khuôn mặt (thu về 256 px): tỉ lệ chi tiết mịn/vừa/thô. 10 mặt nét của ảnh thử đạt ≥ 0,40 và ≥ 0,48; hai mặt
 // rung tay 0,26–0,29 và 0,40–0,41. Đo cả khung thì ảnh chụp màn hình bị nét của chữ, nút bấm đánh lừa.
 function blurredFace(photo,face){
  const W=photo.naturalWidth||photo.width,H=photo.naturalHeight||photo.height,xs=face.map(p=>p.x*W),ys=face.map(p=>p.y*H),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),s=Math.max(x1-x0,y1-y0);if(!(s>=60))return false;
  const S=256,c=document.createElement('canvas');c.width=c.height=S;
  try{
   const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(photo,(x0+x1-s)/2,(y0+y1-s)/2,s,s,0,0,S,S);
   return Core.softness(x.getImageData(0,0,S,S))>0;
  }finally{c.width=c.height=0;}
 }
 const peeked=new WeakSet();
 async function peek(photo,left=20){
  const open=()=>photo===(typeof source!=='undefined'?source:null);if(!open()||lost.get(photo))return;
  if(busy||waiting||root.RayPersonRescue?.busy||root.RayVision?.busy){if(left>0)setTimeout(()=>peek(photo,left-1),900);return;}
  const blur=await measureBlur(photo);if(blur?.soft>=.5&&open()&&!lost.get(photo)&&root.RayFrameAI?.wanted?.(photo)){lost.set(photo,'Người bị nhòe');syncHint();}
 }
 async function lookForLostFace(photo){
  // v225: ảnh mờ cả khung thì mời ngay khi mở ảnh, không đợi chọn màu.
  if(lost.has(photo))return;if(root.RayFrameAI?.wanted?.(photo)){lost.set(photo,root.RayFrameAI.kind(photo)==='figure'?'Người bị nhòe':'Ảnh bị mờ, rung');syncHint();return;}
  // v237: người bị nhòe thì mời ngay khi mở ảnh, chưa cần chọn màu. Đợi ảnh hiện xong đã, và mỗi ảnh chỉ xem một lần.
  if(root.RAY_FILTER_SET==='curated'&&!peeked.has(photo)&&document.body.dataset.editorTool==='film'&&!document.body.classList.contains('ray-video-mode')){peeked.add(photo);setTimeout(()=>peek(photo),1200);}
  // Bản cửa hàng không có AI vẽ lại mặt: chỉ mời khi làm nét được cả người.
  // v245: bản 90 màu chỉ mời khi cả ảnh bị rung, mờ: số đo này không cần tải AI nào.
  if(root.RAY_FILTER_SET!=='curated'){lost.set(photo,'');return;}
  if(!FACE)return;const R=root.RayPersonRescue,plan=R?.peek?.(photo),soft=root.RayFilmRescue?.focusOf?.(photo);if(plan===undefined&&soft===undefined||R?.busy){clearTimeout(again);if(tries++<60)again=setTimeout(()=>{if(photo===(typeof source!=='undefined'?source:null))lookForLostFace(photo).catch(()=>{});},900);return;}tries=0;
  let why='';if(plan?.field?.people?.some(q=>q.ev>1.5))why='Nét mặt chìm trong tối';
  else if(soft||plan!==undefined){lost.set(photo,'');try{const out=await root.RayVision?.ensure?.(photo,['face'],{light:document.body.dataset.lightPreview==='true',notify:()=>{}});const blur=await measureBlur(photo);if(blur?.soft>=.5)why='Người bị nhòe';else if(out?.faces?.some(face=>blurredFace(photo,face)))why='Nét mặt đang mờ';}catch{}}
  lost.set(photo,why);if(photo===(typeof source!=='undefined'?source:null))syncHint();
 }
 function syncHint(){
  if(!hint)return;const photo=typeof source!=='undefined'?source:null,face=current(),frame=root.RayFrameAI?.current?.(),layer=face||(frame?.id?frame:null),why=photo?lost.get(photo)||'':'';
  if(hint.photo!==photo){hint.photo=photo;hint.asked=false;}
  hint.row.hidden=!photo||!(why||layer||busy||waiting)||document.body.dataset.editorTool!=='film'||document.body.classList.contains('ray-video-mode');if(hint.row.hidden)return;
  hint.idle=face?'Độ nét mặt AI':layer?(layer.p.rayFrameAI?.figure?'Độ nét người':'Độ nét cả ảnh'):why;if(!busy&&!waiting&&(!hint.asked||layer))hint.text.textContent=hint.idle;
  hint.row.classList.toggle('is-shake',!layer&&(!why||BLURRED.includes(why)));hint.button.hidden=!!layer;hint.button.disabled=busy||waiting;hint.button.textContent=busy?(BLURRED.includes(why)?'Đang chữa…':'Đang vẽ…'):waiting?'Đang đợi…':BLURRED.includes(why)?'✦ Chữa rung, làm nét':'✦ Tái tạo nét mặt';hint.input.hidden=!layer;
  if(layer&&document.activeElement!==hint.input)hint.input.value=String(Math.round(100*Number((face?layer.p.rayFaceAIAmount:layer.p.rayFrameAIAmount)??1)));
 }
 function mountHint(){
  const stage=document.getElementById('stage');if(!stage||hint)return;
  const make=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n;},row=make('div','face-hint'),text=make('span'),button=make('button','face-hint-go'),input=make('input');row.id='rayFaceHint';row.hidden=true;text.setAttribute('role','status');
  button.type='button';button.onclick=()=>{if(busy||waiting)return;hint.asked=true;run(BLURRED.includes(lost.get(hint.photo))?{scope:'auto'}:{});};input.type='range';input.min='0';input.max='100';input.step='1';input.setAttribute('aria-label','Độ nét mặt AI');input.onchange=()=>{const layer=current();if(layer)RayLayers.setValues(layer.id,{rayFaceAIAmount:Number(input.value)/100});else root.RayFrameAI?.setAmount?.(Number(input.value)/100);sync();};
  row.append(text,button,input);stage.append(row);hint={row,text,button,input,idle:'',photo:null,asked:false};
  if(typeof draw==='function'){const paint=draw;let timer=0;draw=function(...args){const out=paint.apply(this,args);clearTimeout(timer);timer=setTimeout(()=>{const photo=typeof source!=='undefined'?source:null;tries=0;if(photo)lookForLostFace(photo).catch(()=>{});syncHint();},350);return out;};}
 }
 function current(){return(root.RayLayers?.capture?.()||[]).find(isFaceLayer)||null;}
 function sync(){
  tell();syncHint();if(!ui)return;const layer=current();ui.button.disabled=busy||waiting;ui.button.textContent=waiting?'Đang đợi AI khác xong…':busy?'Đang làm nét…':layer?'Làm nét mặt AI lại':'✦ Làm nét mặt AI';ui.range.hidden=!layer;
  if(layer&&document.activeElement!==ui.input){const v=Math.round(100*Number(layer.p.rayFaceAIAmount??1));ui.input.value=String(v);ui.value.textContent=v+'%';}
  const frame=root.RayFrameAI?.current?.();ui.frameRange.hidden=!frame?.id;ui.frameName.textContent=frame?.p?.rayFrameAI?.figure?'Độ nét người':'Độ nét cả ảnh';if(frame?.id&&document.activeElement!==ui.frameInput){const v=Math.round(100*Number(frame.p.rayFrameAIAmount??1));ui.frameInput.value=String(v);ui.frameValue.textContent=v+'%';}
 }
 function mount(){
  const panel=document.getElementById('rayAIComposerPanel');if(!panel||ui)return;
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  const group=make('div',undefined,'aic-face-ai'),label=make('p','Chữa rung, làm nét','aic-group-label'),row=make('div',undefined,'aic-actions'),button=make('button','✦ Làm nét mặt AI','aic-button');button.type='button';button.id='rayFaceAIButton';button.title=FACE?'AI vẽ lại chi tiết khuôn mặt nhỏ hoặc tối; giữ ánh sáng và màu của RAY. Thêm một lớp riêng.':'AI làm nét lại ảnh bị mờ cả khung. Thêm một lớp riêng.';button.onclick=()=>run();row.append(button);row.hidden=!FACE;// v245: chữa rung có nút riêng ở đầu bảng (shake-fix.js)
  const range=make('label',undefined,'aic-range'),value=make('output','100%'),input=make('input');input.type='range';input.min='0';input.max='100';input.step='1';input.value='100';input.setAttribute('aria-label','Độ nét mặt AI');range.append(make('span','Độ nét mặt AI'),value,input);range.hidden=true;
  input.oninput=()=>{value.textContent=input.value+'%';};input.onchange=()=>{const layer=current();if(layer)RayLayers.setValues(layer.id,{rayFaceAIAmount:Number(input.value)/100});sync();};
  const frameRange=make('label',undefined,'aic-range'),frameValue=make('output','100%'),frameInput=make('input');frameInput.type='range';frameInput.id='rayFrameAIAmount';frameInput.min='0';frameInput.max='100';frameInput.step='1';frameInput.value='100';frameInput.setAttribute('aria-label','Độ nét cả ảnh');const frameName=make('span','Độ nét cả ảnh');frameRange.append(frameName,frameValue,frameInput);frameRange.hidden=true;
  frameInput.oninput=()=>{frameValue.textContent=frameInput.value+'%';};frameInput.onchange=()=>{root.RayFrameAI?.setAmount?.(Number(frameInput.value)/100);sync();};
  const status=make('p','','aic-reason');status.id='rayFaceAIStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.hidden=true;
  const note=make('p',FACE?'Tải mô hình '+(Runtime?.model?.megabytes||86)+' MB một lần · chạy trên máy, không gửi ảnh · chi tiết do AI đoán.':'Chạy trên máy, không gửi ảnh. Chi tiết do AI đoán.','aic-reason');
  const autoLabel=make('label',undefined,'aic-check'),autoBox=make('input');autoBox.type='checkbox';autoBox.id='rayFaceAIAuto';autoBox.checked=autoOn();autoBox.onchange=()=>{try{localStorage.setItem(AUTO,autoBox.checked?'1':'0');}catch{}if(autoBox.checked)autoDeclined=false;};
  autoLabel.append(autoBox,make('span',FACE?' Tự chữa rung, làm nét mặt mờ khi chọn kiểu Cứu sáng':' Tự chữa rung, cứu nét ảnh mờ khi chọn kiểu Cứu sáng'));
  group.append(label,row,autoLabel,frameRange,range,status,note);const anchor=panel.querySelector('.aic-lights')||panel.querySelector('.aic-recovery-styles');if(anchor)(anchor.closest?.('.aic-line')||anchor).after(group);else panel.append(group);
  ui={button,range,input,value,status,frameRange,frameInput,frameValue,frameName};sync();
  const strip=document.querySelector('.effect-layers');if(strip&&typeof MutationObserver!=='undefined')new MutationObserver(sync).observe(strip,{childList:true});
 }
 function init(){
  if(typeof bodyWarp==='function'&&typeof P!=='undefined'){Object.assign(P,Core.defaults);const previous=bodyWarp;bodyWarp=function(ctx,W,H){const result=previous(ctx,W,H);apply(ctx,W,H,P);return result;};}
  mount();mountHint();hook();if(typeof document!=='undefined'&&document.readyState==='loading')document.addEventListener('DOMContentLoaded',hook,{once:true});
 }
 root.RayFaceAI={apply,run,watch:fn=>{watchers.add(fn);return()=>watchers.delete(fn);},hasFace:FACE,get waiting(){return waiting;},findFaces,geometry,autoSharpen,blurOf,measureBlur,redrawn,get busy(){return busy;}};
 init();
})(typeof globalThis!=='undefined'?globalThis:this);
