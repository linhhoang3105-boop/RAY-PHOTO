/* RAY "Cứu nét cả ảnh" (v225): ảnh mờ cả khung thì AI trên máy làm nét lại tóc, áo, tay, đồ vật và cảnh, không riêng mặt.
   Kết quả là một lớp (ẩn, bỏ, giảm được). Lớp này được áp lên chính tấm ảnh trước mọi bước khác (vá chỗ xóa người, thay
   nền, trang điểm, uốn dáng, ánh sáng, màu phim), nên các bước sau đều làm việc trên ảnh đã nét. */
(function(root){
 'use strict';
 const Core=root.RayFrameAICore;if(!Core||typeof document==='undefined'||typeof render!=='function')return;
 const TITLE='AI · Cứu nét cả ảnh',FIGURE='AI · Làm nét người',local=path=>new URL(path,location.href).href,photo=()=>typeof source!=='undefined'?source:null;let busy=false;
 const isFrameLayer=layer=>!!layer?.p?.rayFrameAI,stack=()=>root.RayLayers?.capture?.()||[];
 const current=()=>stack().find(isFrameLayer)||(typeof P!=='undefined'&&P.rayFrameAI?{id:null,p:P,enabled:true}:null);
 const shown=()=>{const layer=current();return layer&&layer.enabled!==false&&Core.active(layer.p)?layer:null;};
 function view(){try{const g=root.RayPhotoEdit?.capture?.();return g&&Array.isArray(g.matrix)?{width:g.width,height:g.height,matrix:g.matrix.map(Number)}:null;}catch{return null;}}

 // ---- Áp lên ảnh: mỗi cỡ ảnh vào (xem trước, bản nét, bản lưu) giữ một bản đã nét; cùng ảnh vào thì cùng một canvas.
 let kept=[];
 function drop(test){kept=kept.filter(e=>{if(!test(e))return true;e.canvas.width=e.canvas.height=0;return false;});}
 function sharp(src){
  const layer=shown();if(!layer){if(kept.length)drop(()=>true);return src;}
  const now=view(),W=src.width,H=src.height,d=layer.p.rayFrameAI,amount=Number(layer.p.rayFrameAIAmount??1),frame=now||photo();
  if(!frame||document.body.classList.contains('ray-video-mode')||Math.abs(W/frame.width-H/frame.height)>.02*Math.max(W/frame.width,H/frame.height)+1/Math.min(frame.width,frame.height))return src;
  const face=d.figure?root.RayFaceAI?.redrawn?.():null,key=[d.id,amount,now?now.matrix.join():'',face?face.desc.id+'*'+face.amount:''].join('|'),hit=kept.find(e=>e.src===src);if(hit&&hit.key===key)return hit.canvas;
  drop(e=>e.src===src||e.canvas.width*e.canvas.height>4e6);let canvas=null;
  try{
   canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(src,0,0);
   for(let y=0;y<H;y+=512){const image=c.getImageData(0,y,W,Math.min(512,H-y)),was=face?new Uint8ClampedArray(image.data):null;if(Core.render(image,d,{amount,frameWidth:W,frameHeight:H,y0:y,now})){if(face)root.RayFaceAICore.giveBack(image,was,face.desc,{amount:face.amount,frameWidth:W,frameHeight:H,y0:y});c.putImageData(image,0,y);}}
  }catch(error){if(canvas)canvas.width=canvas.height=0;console.warn('Chưa áp được lớp cứu nét cả ảnh',error);return src;}
  while(kept.length>=3){const old=kept.shift();old.canvas.width=old.canvas.height=0;}kept.push({src,key,canvas});return canvas;
 }
 const previous=render;render=function(target,src){return previous(target,target.classList?.contains('roll-thumb')?src:sharp(src));};

 // ---- Có cần không: chỉ ảnh mờ thật cả khung. Dùng số đo của AI Cứu sáng, chưa có thì đo như bộ màu phim.
 function focusFor(image){
  const s=root.RayAIComposer?.controller?.state,f=s?.active?s.analysis?.lightRecovery?.focus:null;if(f)return f;
  try{const R=root.RayFilmRescue,plain=R?.sourceFocus?.(image)||null;return R?.shakeOf?.(image)||plain;}catch{return null;}
 }
 // v237: người cử động lúc chụp (đêm, tốc độ chậm) thì chỉ người nhòe, nền vẫn nét căng và số đo cả khung báo "đủ nét". Khi đó
 // chỉ làm nét người. Số đo riêng của người: từ AI Cứu sáng, hoặc phần làm nét mặt đã đo sẵn (face-ai.js).
 function figureFor(image){const s=root.RayAIComposer?.controller?.state,f=s?.active?s.analysis?.lightRecovery?.focus:null;return Core.figure(f)||Core.figure({figure:root.RayFaceAI?.blurOf?.(image)});}
 const need=image=>{const f=focusFor(image);return Core.wanted(f)?f:figureFor(image);};
 // v245: người dùng tự bấm (nút Chữa rung): luôn có cách làm, kể cả ảnh đo ra nét hoặc quá nhỏ để đo.
 const choose=(image,scope)=>{const person=figureFor(image);return Core.choose({frame:focusFor(image),figure:person&&{soft:1,sigma:person.sigma}},scope);};
 // Bản một tệp mở trực tiếp (file:) không chạy được worker: giữ cách lấy nét cũ.
 const wanted=image=>!!image&&location.protocol!=='file:'&&!document.body.classList.contains('ray-video-mode')&&!current()&&!!need(image);
 const kind=image=>{const layer=current();return layer?layer.p.rayFrameAI?.figure?'figure':'frame':wanted(image)?need(image).scope==='figure'?'figure':'frame':'';};
 function insert(layer){
  for(const [key,value]of Object.entries(layer.p))if(!Object.hasOwn(P,key)&&key!=='rayFrameAI'&&key!=='rayFrameAIAmount')P[key]=value;
  // Lớp "Lấy nét" (giải chập) làm cùng việc này trên ảnh mờ: để cả hai thì viền bị làm sắc hai lần.
  const next=[layer,...stack().filter(l=>!isFrameLayer(l)&&!(l.aiComposer?.componentId==='recovery-focus'||/-recovery-focus$/.test(String(l.id))))];
  root.RaySession?.record?.();RayLayers.restore(next);root.RaySession?.showResult?.(false);if(typeof queue==='function')queue();root.RaySession?.record?.(layer.title.replace('AI · ',''));
  try{root.RayAIComposer?.controller?.sync?.(layer.p.rayFrameAI.figure?'Đã làm nét người. Chọn kiểu khác để phối lại, lớp Làm nét người vẫn giữ.':'Đã cứu nét cả ảnh. Chọn kiểu khác để phối lại, lớp Cứu nét cả ảnh vẫn giữ.');}catch{}
 }
 function runWorker(data,say){
  return new Promise((resolve,reject)=>{
   const worker=new Worker('frame-ai-worker.js');let done=false;const finish=fn=>value=>{if(done)return;done=true;worker.terminate();fn(value);};
   worker.onmessage=({data})=>{if(data.status)return say(data.status);if(data.error)return finish(reject)(Error(data.error));finish(resolve)(data);};
   worker.onerror=event=>{event.preventDefault?.();finish(reject)(Error('Chưa chạy được AI cứu nét cả ảnh. Tải lại RAY rồi thử lại.'));};
   worker.postMessage({...data,assets:{root:local('../vendor/frame-ai/'),ortRoot:local('../vendor/inpaint/')}},[data.rgba.buffer]);
  });
 }
 // Trả về true khi đã thêm lớp. Người gọi (face-ai.js) đã lo việc đợi các AI khác và hiện chữ báo.
 // ask (v245): 'auto' | 'scene' | 'figure' khi người dùng tự bấm; bỏ trống thì chỉ chạy với ảnh đo ra mờ.
 async function run(image,say=()=>{},ask=''){
  if(busy||!image||!ask&&!wanted(image))return false;if(ask&&location.protocol==='file:')throw Error('Mở RAY bằng đường link trên mạng để chữa rung.');busy=true;let resume=null;
  try{
   let focus=ask?choose(image,ask):need(image),alone=focus.scope==='figure';const W=image.naturalWidth||image.width,H=image.naturalHeight||image.height,shape=view();
   // Người và đồ cầm tay, cùng bản nhận diện với Blur. Không tìm được thì coi cả cảnh là chủ thể.
   let figure=null;if(alone)say('Đang tìm viền người…');try{const m=(await root.RayLensBlur?.figure?.(image))?.maps;if(m?.foreground?.length===m?.width*m?.height)figure={width:m.width,height:m.height,data:m.foreground};}catch{}
   let plan=Core.plan(W,H,focus,figure);
   if(!plan&&ask==='figure')throw Error('Chưa tìm thấy người trong ảnh. Chọn Cả ảnh rồi bấm lại.');
   if(!plan&&ask==='auto'){focus=choose(image,'scene');alone=false;plan=Core.plan(W,H,focus,figure);}if(!plan)return false;const {width,height}=plan.map;
   const faces=[];try{const out=await root.RayVision?.ensure?.(image,['face'],{light:document.body.dataset.lightPreview==='true',notify:()=>{}});for(const f of out?.faces||[]){const xs=f.map(p=>p.x*width),ys=f.map(p=>p.y*height),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);if(x1>x0&&y1>y0)faces.push({x:(x0+x1)/2,y:(y0+y1)/2,rx:(x1-x0)/2,ry:(y1-y0)/2});}}catch{}
   const c=document.createElement('canvas');let rgba;try{c.width=width;c.height=height;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(image,0,0,width,height);rgba=Uint8ClampedArray.from(x.getImageData(0,0,width,height).data);}finally{c.width=c.height=0;}
   resume=root.RayPreview?.pause?.();const out=await runWorker({rgba,plan,faces,figure},say);if(!(out.share>(alone?.0004:.002)))return false;
   const later=view();if(photo()!==image||JSON.stringify(later)!==JSON.stringify(shape))throw Error('Ảnh đã đổi (mở ảnh khác, xoay hoặc cắt) trong lúc AI chạy. Bấm lại để cứu nét ảnh hiện tại.');
   const d={version:Core.VERSION,model:Core.MODEL,id:root.crypto?.randomUUID?.()||'frame-'+Date.now().toString(36)+Math.random().toString(36).slice(2),source:{width:W,height:H},geometry:shape,...(alone?{figure:true}:{}),map:{width,height,data:out.map}};Core.validate(d);
   const p={...RayLayers.cleared({...P}),rayRecovery:null,rayRecoveryAmount:1,rayRecoveryBrightness:0,rgAtmos:'off',frame:'none',stamp:false,adjustRegionShow:false,toneLocalShow:false,rayFrameAI:d,rayFrameAIAmount:1};
   insert({id:'frame-ai-'+d.id,title:alone?FIGURE:TITLE,enabled:true,p,focus:{...F},sun:{...NK},leak:{...LK}});return true;
  }finally{busy=false;try{resume?.();}catch{}}
 }
 Object.assign(P,Core.defaults);
 root.RayFrameAI={run,wanted,choose,kind,current,covers:()=>!!shown(),photo:sharp,setAmount:v=>{const layer=current();if(layer?.id)RayLayers.setValues(layer.id,{rayFrameAIAmount:Math.max(0,Math.min(1,Number(v)||0))});},get busy(){return busy;}};
})(typeof globalThis!=='undefined'?globalThis:this);
