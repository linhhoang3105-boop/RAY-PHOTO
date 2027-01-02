/* Integration boundary only. Cosmetic algorithms in lab.js remain the supplied
 * V5.90 implementation. RAY keeps its source, native dye and other tools. */
// RAY v143: trên điện thoại khung Makeup dựng đúng số điểm ảnh màn hình (iPhone: ~1170–1280), không phóng ảnh 960 px
// lên màn 3x làm ảnh nhòe/vỡ. Trần 1280 để giữ tốc độ và bộ nhớ canvas.
// Lúc Lab nhận ảnh, hộp Makeup có thể chưa mở: khung Lab chưa có kích thước thật (300×150). Đọc bề rộng của trang RAY
// (cùng nguồn) và kích thước màn hình thật thay vì của khung.
function rayViewWidth(){let w=window.innerWidth||0;try{if(window.parent&&window.parent!==window)w=Math.max(w,window.parent.innerWidth||0);}catch{}return w||globalThis.screen?.width||0;}
function rayIsMobile(){return rayViewWidth()<720;}
// Ảnh ngang hiện theo bề rộng màn hình; ảnh dọc theo khoảng 62% chiều cao màn hình. Trần 1280 điểm ảnh.
function rayMobileCap(min,width=1,height=1){const dpr=Math.min(3,window.devicePixelRatio||1),across=Math.max(globalThis.screen?.width||0,rayViewWidth()),edge=(width>=height?across:Math.max(across,(globalThis.screen?.height||0)*.62))*dpr;return Math.round(Math.max(min,Math.min(1280,edge)));}
const rayDocumentMode=window.RAY_LAB_DOCUMENT_MODE===true||new URLSearchParams(location.search).get('ray')==='1';
// RAY v190 · bản Gọn màu (RAY_FILTER_SET='curated' ở trang RAY cùng nguồn): Nhuộm tóc là công cụ riêng của RAY nên Makeup
// chỉ giữ chi tiết gương mặt. Bỏ lối Nhuộm tóc trong Lab; hàng chọn còn AI tự make / Các look / Chỉnh tay. Bản 90 màu giữ nguyên.
const rayCurated=rayDocumentMode&&(()=>{try{return new URLSearchParams(location.search).get('gon')==='1'||window.parent!==window&&window.parent.RAY_FILTER_SET==='curated';}catch{return false;}})();
if(rayCurated)document.body.classList.add('ray-gon');
const rayLabCodec=createRayLabDocumentCodec({validateFace:rayValidateFace,makeCanvas:(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;}});
// Quarter turns/crops can place the unused part of a visible face beyond the
// interactive Lab's original -4..5 bounds. Validate a bounded projection, then
// retain the exact geometric coordinates; never pin off-image points to edges.
function rayValidateFace(input){
 const face=deepCopy(input),coordinates=[],vectors=[];
 const bounded=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1000000;
 for(const key of ['raw','landmarks'])for(const p of face[key]||[]){if(!bounded(p.x)||!bounded(p.y))throw new Error('Makeup Lab: điểm mốc vượt giới hạn.');coordinates.push([key,p.x,p.y]);p.x=clamp(p.x,-4,5);p.y=clamp(p.y,-4,5);}
 const rememberBorder=(border,path)=>{for(const [k,p]of Object.entries(border?.regionEdits||{})){if(!bounded(p.x)||!bounded(p.y))throw new Error('Makeup Lab: viền mặt vượt giới hạn.');vectors.push([path,k,p.x,p.y]);p.x=clamp(p.x,-.8,.8);p.y=clamp(p.y,-.8,.8);}};
 rememberBorder(face,null);for(const [key,point]of Object.entries(face.stepSaves||{}))if(point.kind==='faceBorder')rememberBorder(point,key);
 const checked=workSessionFace(face);let offset=0;
 for(const key of ['raw','landmarks'])for(const p of checked[key]){const value=coordinates[offset++];p.x=value[1];p.y=value[2];}
 for(const [path,key,x,y]of vectors){const border=path===null?checked:checked.stepSaves[path];border.regionEdits[key]={x,y};}return checked;
}
let rayRenderDocs=new WeakMap(),rayPreparedMasks=[];let rayOpenSource=null,rayEditingImage=null,rayOpenEpoch=0,raySourceName='ray-photo.png',rayProjectFilePromise=null;
if(rayDocumentMode){
 document.body.classList.add('ray-integrated');
 // Photo ownership stays with the parent. A standalone resume/upload could
 // otherwise return landmarks for a different image with the same dimensions.
 for(const id of ['upload','btnResumeSession','btnContinueRay','rayProjectFile','btnDiscardSession'])if($(id))$(id).hidden=true;
 for(const n of document.querySelectorAll('label[for="upload"],label[for="rayProjectFile"]'))n.hidden=true;
 if($('btnDownloadProject'))$('btnDownloadProject').textContent='Tải dự án Makeup riêng (.ray)';
}
// These routes stay visible while the original controls scroll or collapse.
let rayAccessSection='ai';
const rayAccessButtons=new Map();
if(rayDocumentMode){
 const originalAdvice=renderFaceAdvice;
 renderFaceAdvice=function(){const result=originalAdvice();if(!selectedFace()){
  const area=$('faceAdvice');area.hidden=false;area.replaceChildren();const note=document.createElement('p');note.className='mini-note';note.textContent=state.busy||state.loading?'Đang nhận diện mặt để AI tự make…':'AI tự make cần một khuôn mặt đã nhận diện. Mở Nhận diện để kiểm tra hoặc quét lại.';
  const scan=document.createElement('button');scan.id='rayAIRecognition';scan.type='button';scan.className='outline small';scan.textContent='Mở nhận diện';scan.addEventListener('click',()=>showPanel('scan',{reset:true}));area.append(note,scan);
 }return result;};
}
// RAY v239: "Bóng loáng cả ảnh" là thông số của RAY (P.photoGloss), không thuộc tài liệu makeup. Lab chỉ có thanh kéo cạnh Bóng
// loáng và báo cho trang RAY; trang RAY phủ hiệu ứng lên khung xem (afterPreview). Mở riêng Lab thì thanh này không hiện.
let rayGlossHost=null;
function raySyncPhotoGloss(){const box=$('photoGlossBox');if(!box)return;box.hidden=!rayGlossHost;if(!rayGlossHost)return;const v=Math.round(clamp(Number(rayGlossHost.get())||0,0,1)*100);$('photoGloss').value=v;$('photoGlossValue').textContent=v>0?v+'%':'Tắt';}
if(rayDocumentMode)$('photoGloss')?.addEventListener('input',e=>{if(!rayGlossHost)return;state.compare=false;rayGlossHost.set(clamp(Number(e.target.value)||0,0,100)/100);raySyncPhotoGloss();scheduleRender();});
function raySyncAccess(){
 for(const [key,button]of rayAccessButtons){const active=key===rayAccessSection;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));}
}
function rayShowSection(section){
 if(!['hair','ai','looks','makeup'].includes(section))return false;
 if(section==='hair')return raySendDocument(undefined,'hair');
 rayAccessSection=section;
 if(section==='makeup')selectTool(TABS[lastMakeupTool]?lastMakeupTool:state.tab);
 else{
  showPanel('layout',{reset:true});renderFaceAdvice();
  requestAnimationFrame(()=>{if(rayAccessSection!==section)return;const box=$('panelScroll'),anchor=$(section==='ai'?'faceAdvice':'lookList');if(!anchor)return;const offset=anchor.getBoundingClientRect().top-box.getBoundingClientRect().top;box.scrollTop=Math.max(0,box.scrollTop+offset-8);});
 }
 raySyncAccess();return true;
}
if(rayDocumentMode){
 const navigation=document.createElement('nav');navigation.id='rayMakeupAccess';navigation.className='ray-makeup-access';navigation.setAttribute('aria-label',rayCurated?'AI, look và chỉnh tay trang điểm':'Nhuộm tóc, AI và look trang điểm');
 for(const [key,id,label]of [['hair','rayAccessHair','Nhuộm tóc'],['ai','rayAccessAI','AI tự make'],['looks','rayAccessLooks','Các look'],['makeup','rayAccessManual','Chỉnh tay']]){
  if(rayCurated&&key==='hair')continue;
  const button=document.createElement('button');button.type='button';button.id=id;button.textContent=label;button.addEventListener('click',()=>{void rayShowSection(key);});rayAccessButtons.set(key,button);navigation.append(button);
 }
 document.querySelector('.topbar').after(navigation);
 const originalShowPanel=showPanel;
 showPanel=function(name,options){const result=originalShowPanel(name,options);if(name==='makeup')rayAccessSection='makeup';else if(name==='layout'){if(!['ai','looks'].includes(rayAccessSection))rayAccessSection='looks';}else rayAccessSection='';raySyncAccess();return result;};
}
// v147: cỡ ảnh dùng để nhận diện mặt và tách da: như V5.90 (điện thoại 1050 px, máy tính 1440 px) và không quá giới hạn mặt nạ của tài liệu.
function rayAnalysisSize(w,h){const W=Math.max(1,Number(w)||1),H=Math.max(1,Number(h)||1),cap=(typeof rayIsMobile==='function'?rayIsMobile():(globalThis.innerWidth||1024)<720)?1050:1440,k=Math.min(1,cap/Math.max(W,H),Math.sqrt(rayLabCodec.MAX_PIXELS/(W*H)));return[Math.max(1,Math.floor(W*k)),Math.max(1,Math.floor(H*k))];}
function rayCapture(){
 if(!state.img)return null;
 if(rayDocumentMode&&rayEditingImage&&state.img!==rayEditingImage)throw new Error('Ảnh trong RAY đã đổi. Đóng Makeup rồi mở lại từ ảnh đang chỉnh.');
 return rayLabCodec.validate({kind:rayLabCodec.KIND,version:1,engine:'5.90',scope:'full',width:state.width,height:state.height,faces:state.faces.map(rayValidateFace),selectedId:state.selectedId,nextFaceId:state.nextFaceId,master:state.master??100,tab:state.tab,side:state.side,finishRegion:state.finishRegion,segmentation:rayLabCodec.encodeMasks(state.skinSeg)});
}
function rayPrepared(input){
 if(!input)return null;let v=rayRenderDocs.get(input);if(!v){const d=rayLabCodec.validate(input);v={document:d,faces:d.faces,skinSeg:rayLabCodec.decodeMasks(d.segmentation)};rayRenderDocs.set(input,v);if(v.skinSeg)rayPreparedMasks.push(v.skinSeg);}return v;
}
function rayRestore(input,image,refresh=true){
 if(!input){state.faces=[];state.skinSeg=null;state.selectedId=null;state.nextFaceId=1;state.master=100;state.undo=[];state.redo=[];if(image){state.img=image;state.width=image.naturalWidth||image.width;state.height=image.naturalHeight||image.height;}}
 else{const prepared=rayPrepared(input),d=prepared.document;if(image&&(image.naturalWidth||image.width)!==d.width)throw new Error('Ảnh và công thức makeup không khớp.');if(image&&(image.naturalHeight||image.height)!==d.height)throw new Error('Ảnh và công thức makeup không khớp.');
  Object.assign(state,{img:image||state.img,width:d.width,height:d.height,faces:deepCopy(prepared.faces),skinSeg:prepared.skinSeg,selectedId:d.selectedId,nextFaceId:d.nextFaceId,master:d.master,tab:HIDDEN_TOOLS.has(d.tab)||!TABS[d.tab]?'finish':d.tab,side:d.side,finishRegion:UI_FINISH_REGIONS[d.finishRegion]?d.finishRegion:'face',undo:[],redo:[],compare:false});}
 if(refresh){hideRecognitionOverlays();$('masterStrength').value=state.master;$('masterStrengthValue').textContent=state.master+'%';renderFaces();renderControls();renderLooks();updateActions();scheduleRender();}return true;
}
function rayRenderInto(ctx,W,H,image,input){
 if(!input||!image)return false;const prepared=rayPrepared(input),d=prepared.document;if(!d.faces.length||d.master===0)return false;
 const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;if(iw!==d.width||ih!==d.height)throw new Error('Ảnh và vùng makeup không khớp kích thước.');
 // Restoration/blending passes must see the pixels already in the parent's
 // canvas, including existing removal patches, rather than resurrect raw pixels.
 const before=document.createElement('canvas');before.width=W;before.height=H;before.getContext('2d').drawImage(ctx.canvas,0,0);
 const keys=['img','width','height','faces','skinSeg','master','selectedId'],saved=Object.fromEntries(keys.map(k=>[k,state[k]]));
 // Native caches keyed by face/image must distinguish this prepared source from
 // the UI image and from a prior removal/compose revision at the same size.
 const faces=deepCopy(prepared.faces);finishImageIds.set(before,finishImageNext++);
 try{Object.assign(state,{img:before,width:W,height:H,faces,skinSeg:prepared.skinSeg,master:d.master,selectedId:d.selectedId});renderMakeup(ctx,W,H);return true;}
 finally{for(const k of keys)state[k]=saved[k];before.width=before.height=0;}
}
async function rayOpenForRay(image,input=null,options={}){
 // RAY v131: mỗi lần mở ảnh, ảnh bắt đầu ở khung lớn (bỏ trạng thái bảng nâng còn từ lần cuộn trước).
 document.body.classList.remove('sheet-auto');
 const epoch=++rayOpenEpoch;
 if(rayOpenSource!==image||!state.img){
  window.RayMakeup?.resetPreviewCache?.();
  const width=image?.naturalWidth||image?.width,height=image?.naturalHeight||image?.height;
  if(typeof image==='object'&&Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0){
   if(width>100000||height>100000||width*height>268435456)throw new Error('Kích thước ảnh vượt giới hạn Makeup.');
   ++imageLoadGeneration;++detectScanToken;++workSessionOperation;workSessionBusy=false;stepSavePending=false;const oldURL=state.url;
   // Same-origin canvases/decoded images are already in the orientation RAY uses.
   // Sharing them avoids a full-size PNG encode and a second image decode.
   Object.assign(state,{img:image,url:null,file:null,width,height,faces:[],nextFaceId:1,selectedId:null,undo:[],redo:[],skinSeg:null,skinSegMessage:'Chưa có phân vùng da',zoom:1,compare:false,loading:false,busy:false,sliderDrag:false,segPromise:null});
   raySourceName=options.name||image.name||'ray-photo.png';rayProjectFilePromise=null;toolViewMemory.clear();hideRecognitionOverlays();
   const cap=rayIsMobile()?rayMobileCap(1050,width,height):1440,scale=Math.min(1,cap/Math.max(width,height));state.previewW=Math.max(1,Math.round(width*scale));state.previewH=Math.max(1,Math.round(height*scale));photo.width=guide.width=state.previewW;photo.height=guide.height=state.previewH;holder.hidden=false;$('empty').hidden=true;
   if(oldURL)URL.revokeObjectURL(oldURL);$('imageInfo').textContent=width+' × '+height+' px';
  }else{
   let blob=image;
   if(typeof image==='string'){const response=await fetch(image);if(epoch!==rayOpenEpoch)return false;blob=await response.blob();if(epoch!==rayOpenEpoch)return false;}
   if(!blob||!['[object Blob]','[object File]'].includes(Object.prototype.toString.call(blob)))throw new Error('Không đọc được ảnh từ RAY.');
   const type=blob.type?.startsWith('image/')?blob.type:'image/png',file=new File([blob],options.name||blob.name||'ray-photo.png',{type});
   const loaded=await loadImage(file);if(epoch!==rayOpenEpoch)return false;if(!loaded)throw new Error('Không mở được ảnh trong Makeup.');raySourceName=file.name;rayProjectFilePromise=null;
  }
  if(epoch!==rayOpenEpoch)return false;rayOpenSource=image;
 }
 const loaded=state.img;rayEditingImage=loaded;rayRestore(input,loaded,false);
 if(options.tab&&TABS[options.tab]&&!HIDDEN_TOOLS.has(options.tab))state.tab=options.tab;
 hideRecognitionOverlays();renderFaces();renderControls();renderLooks();updateActions();selectTool(state.tab);scheduleRender();
 if(rayDocumentMode)rayShowSection(['ai','looks','makeup'].includes(options.section)?options.section:'ai');
 if(epoch!==rayOpenEpoch||!state.img)return false;
 options.onReady?.();updateFit();scheduleRender();
 if(!input&&options.autoDetect!==false&&!rayRestoreRecognition(loaded))await detectFaces();
 // v264: makeup đã giữ trước khi tách xong da, tóc: mở lại thì tách nốt để lớp nền chừa đúng tóc, kính.
 else if(input&&options.autoDetect!==false&&state.faces.length&&!state.skinSeg)await rayFinishSkin(loaded);
 return epoch===rayOpenEpoch;
}
// v249: đóng Makeup rồi mà ba bộ AI nhận diện (WASM), da đã chuẩn bị và mặt nạ vẫn nằm lại là vài trăm MB. iPhone cho mỗi
// trang ít bộ nhớ: thêm nhuộm tóc và chỉnh màu nữa thì lúc lưu Safari tắt trang. Dọn khi Makeup đang đóng và không có lượt
// nhận diện nào chạy dở; lần mở sau tự nạp lại. Mọi thứ dọn ở đây đều dựng lại được, nên điểm ảnh lưu ra không đổi.
let rayScans=0;
const RAY_KEEP_WAIT=10000;let rayKeeping=null;
{const scan=detectFaces;detectFaces=async function(...args){rayScans++;try{return await scan(...args);}finally{rayScans--;}};}
function rayReleaseMemory({models=true}={}){
 if(state.img||state.busy||state.loading||rayScans)return false;
 window.RayMakeup?.resetPreviewCache?.();
 for(const entry of PREP_CACHE.values())if(entry.c){entry.c.width=0;entry.c.height=0;}
 PREP_CACHE.clear();RENDER_BASE=null;
 // Safari còn tính bộ nhớ của canvas bỏ đi cho tới lần dọn rác sau, nên thu về 0×0 ngay.
 rayRenderDocs=new WeakMap();for(const masks of rayPreparedMasks.splice(0))for(const canvas of Object.values(masks))if(canvas?.getContext)canvas.width=canvas.height=0;
 if(models)for(const model of [detector,faceProposalDetector,skinSegmenter])try{model?.close?.();}catch{}
 if(models){if(detector)detector=modelPromise=null;if(faceProposalDetector)faceProposalDetector=faceProposalPromise=null;if(skinSegmenter)skinSegmenter=skinSegPromise=null;}
 return true;
}
function rayCancelEditing(){
 if(rayKeeping){rayKeeping.now();rayKeeping=null;rayShowKeeping(false);}
 window.RayMakeup?.resetPreviewCache?.();
 ++rayOpenEpoch;++imageLoadGeneration;++detectScanToken;++workSessionOperation;workSessionBusy=false;stepSavePending=false;rayOpenSource=null;rayEditingImage=null;rayProjectFilePromise=null;
 if(state.url)URL.revokeObjectURL(state.url);
 Object.assign(state,{img:null,url:null,file:null,faces:[],selectedId:null,skinSeg:null,busy:false,loading:false,segPromise:null,compare:false,sliderDrag:false});
 photo.width=photo.height=guide.width=guide.height=0;holder.hidden=true;$('empty').hidden=false;updateActions();return true;
}
// Explicit Makeup project/checkpoint storage needs a source File. RAY Done,
// image save and draft save exchange the editable document without PNG work.
async function rayEnsureProjectSource(){
 if(state.file instanceof Blob)return state.file;if(!state.img)throw new Error('Chưa có ảnh để tạo dự án Makeup.');
 if(rayProjectFilePromise)return rayProjectFilePromise;
 const image=state.img,epoch=rayOpenEpoch,width=state.width,height=state.height,canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 rayProjectFilePromise=(async()=>{try{
  canvas.getContext('2d').drawImage(image,0,0,width,height);const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Không mã hóa được ảnh gốc cho dự án Makeup.')),'image/png'));
  if(epoch!==rayOpenEpoch||state.img!==image)throw new Error('Ảnh đã đổi khi đang tạo dự án Makeup.');
  state.file=new File([blob],raySourceName,{type:'image/png'});return state.file;
 }finally{canvas.width=canvas.height=0;}})();
 try{return await rayProjectFilePromise;}catch(error){if(epoch===rayOpenEpoch)rayProjectFilePromise=null;throw error;}
}
if(rayDocumentMode){const originalBuildProject=buildRayProject;buildRayProject=async function(){const image=state.img,epoch=rayOpenEpoch;await rayEnsureProjectSource();if(epoch!==rayOpenEpoch||state.img!==image)throw new Error('Ảnh đã đổi khi đang tạo dự án Makeup.');const project=await originalBuildProject();if(epoch!==rayOpenEpoch||state.img!==image)throw new Error('Ảnh đã đổi khi đang tạo dự án Makeup.');return project;};}
if(rayDocumentMode){
 const originalSaveWorkSession=saveWorkSession;
 saveWorkSession=async function(){
  if(workSessionBusy||state.busy||state.loading||!state.img)return false;
  const image=state.img,epoch=rayOpenEpoch,current=()=>epoch===rayOpenEpoch&&state.img===image;
  workSessionBusy=true;state.busy=true;updateActions();
  try{await rayEnsureProjectSource();if(!current())return false;workSessionBusy=false;state.busy=false;return await originalSaveWorkSession();}
  catch(error){if(current())setStatus('Không lưu được tiến trình: '+error.message,true);return false;}
  finally{if(current()){workSessionBusy=false;state.busy=false;updateActions();}}
 };
}
Object.assign(window.RayMakeup,{documentVersion:1,capture:rayCapture,validate:rayLabCodec.validate,validateDocument:rayLabCodec.validate,cloneDocument:rayLabCodec.clone,restore:rayRestore,renderInto:rayRenderInto,openForRay:rayOpenForRay,showSection:rayShowSection,remapDocument:rayLabCodec.remap,connectPhotoGloss(host){rayGlossHost=host&&typeof host.get==='function'&&typeof host.set==='function'?host:null;raySyncPhotoGloss();},syncPhotoGloss:raySyncPhotoGloss,selectTab(tab){if(!TABS[tab]||HIDDEN_TOOLS.has(tab))return false;selectTool(tab);return true;},afterPreview:null,cancelEditing:rayCancelEditing,releaseMemory:rayReleaseMemory,reset(){this.cancelEditing();rayRestore(null,null);}});
window.addEventListener('message',event=>{if(event.source!==window.parent||event.data?.type!=='ray-makeup:open-document')return;rayOpenForRay(event.data.image,event.data.document,event.data.options).catch(error=>setStatus(error.message,true));});
if(rayDocumentMode){selectTool('finish');rayPost({type:'ray-makeup:document-ready',version:'5.90',documentVersion:1});}

// v264: bấm "Xong" lúc AI còn tách da, tóc (tệp 16 MB) thì trước đây nút im lặng chờ; mạng chậm là chờ mãi, makeup đang thấy trên ảnh
// không giữ được mà cũng không báo gì. Nay nút ghi "Đang giữ…", tách xong là tự giữ; bấm lần nữa hoặc quá 10 giây thì giữ ngay makeup đang thấy.
function rayShowKeeping(on){
 const button=$('btnEmbedDone');if(button){button.textContent=on?'Đang giữ…':'✓ Xong';button.classList.toggle('is-keeping',on);}
 if(on){setStatus('Đang tách da, tóc, xong là tự giữ. Bấm lần nữa để giữ ngay.');clearTimeout(statusToastTimer);}
}
async function raySendDocument(save,action){
 if(rayKeeping?.epoch===rayOpenEpoch){rayKeeping.now();return false;}
 if(!state.img||state.loading){if(state.loading)setStatus('Ảnh đang mở, chờ một chút rồi bấm lại.');return false;}
 if(state.busy&&!state.faces.length){setStatus('Đang nhận diện khuôn mặt, chờ một chút rồi bấm lại.');return false;}
 const image=state.img,epoch=rayOpenEpoch,current=()=>state.img===image&&epoch===rayOpenEpoch;
 let now,skipped=false,timer=0;const skip=new Promise(resolve=>{now=()=>{skipped=true;resolve();};}),keeping=rayKeeping={epoch,now},waits=state.busy||!!state.segPromise;
 try{
  if(waits){rayShowKeeping(true);timer=setTimeout(now,RAY_KEEP_WAIT);}
  // Đang quét lại khuôn mặt: chờ quét xong rồi mới giữ, makeup của từng người vẫn theo đúng người.
  while(state.busy&&!skipped&&current())await Promise.race([skip,new Promise(resolve=>setTimeout(resolve,80))]);
  if(!current())return false;state.busy=true;updateActions();
  if(state.segPromise&&!skipped){try{await Promise.race([skip,state.segPromise]);}catch{}}
  if(!current())return false;const document=rayCapture();rayPost({type:'ray-makeup:document',document,save,...(action?{action}:{})});return true;
 }catch(error){if(current())setStatus(error.message,true);return false;}
 finally{clearTimeout(timer);if(rayKeeping===keeping){rayKeeping=null;if(waits)rayShowKeeping(false);}if(epoch===rayOpenEpoch){state.busy=false;updateActions();}}
}
// v264: "‹" bỏ makeup vừa làm mà không hỏi. Có chỉnh gì thì lần đầu chỉ nhắc, bấm lần nữa mới bỏ.
let rayLeaveAsked=0;
function rayLeave(event){
 if(!state.img||!state.undo.length||rayLeaveAsked===rayOpenEpoch)return;
 rayLeaveAsked=rayOpenEpoch;event.preventDefault();event.stopImmediatePropagation();
 setStatus('Chưa giữ makeup. ✓ Xong để giữ, ‹ lần nữa để bỏ.');clearTimeout(statusToastTimer);statusToastTimer=setTimeout(()=>{document.querySelector('.stage-footer')?.classList.remove('toast-on');rayLeaveAsked=0;},6000);
}
if(rayDocumentMode)$('btnBack')?.addEventListener('click',rayLeave,true);
if(rayDocumentMode){
 if(!rayCurated){const nativeHair=document.createElement('button');nativeHair.id='rayNativeHair';nativeHair.type='button';nativeHair.textContent='Nhuộm tóc RAY';
 nativeHair.addEventListener('click',()=>{closeMoreMenu();void raySendDocument(undefined,'hair');});$('moreMenu').append(nativeHair);}
 for(const [id,save]of [['btnEmbedDone',undefined],['btnExport','image'],['btnDownloadNow','image'],['btnConfirmSaveImage','image'],['btnKeepInRay','draft'],['btnSaveSession','draft']]){
  $(id)?.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();void raySendDocument(save);},true);
 }
}

/* Presentation boundary: reuse the existing controls in a bounded dock. */
(()=>{
 const body=document.body;if(body.dataset.rayLabFixedReady)return;body.dataset.rayLabFixedReady='true';
 const workspace=document.querySelector('.workspace'),photoPanel=document.querySelector('.photo-panel'),settings=document.querySelector('.settings-panel');
 if(!workspace||!photoPanel||!settings)return;
 const make=(tag,className,id)=>{const node=document.createElement(tag);node.className=className;if(id)node.id=id;return node;};
 const dock=make('section','ray-lab-fixed-dock','rayLabFixedDock'),navigation=make('div','ray-lab-fixed-nav'),commands=make('div','ray-lab-command-strip','rayLabCommandStrip'),content=make('div','ray-lab-fixed-controls');
 dock.setAttribute('aria-label','Công cụ trang điểm');commands.setAttribute('role','group');commands.setAttribute('aria-label','Các thanh công cụ, cuộn ngang');
 const topbar=document.querySelector('.topbar'),access=document.getElementById('rayMakeupAccess'),toolbar=document.querySelector('.toolbar'),sheet=document.querySelector('.sheet-head'),groups=document.getElementById('toolGroups'),nav=document.getElementById('panelNav');
 for(const node of [topbar,access,toolbar,sheet,groups])if(node)commands.append(node);
 if(nav)navigation.append(nav);content.append(settings);dock.append(navigation,commands,content);body.append(dock);body.classList.add('ray-lab-fixed-shell');
 // The menu must escape the horizontal strip's clipping boundary.
 const menu=document.getElementById('moreMenu'),more=document.getElementById('btnMore');if(menu){body.append(menu);menu.classList.add('ray-lab-fixed-menu');}
 function placeMenu(){
  if(!menu||menu.hidden||!more)return;const r=more.getBoundingClientRect(),W=window.innerWidth,H=window.innerHeight,w=Math.min(280,W-16);
  menu.style.width=w+'px';menu.style.left=Math.max(8,Math.min(W-w-8,r.right-w))+'px';menu.style.right='auto';
  if(r.top>H/2){menu.style.top='auto';menu.style.bottom=Math.max(8,H-r.top+6)+'px';menu.style.maxHeight=Math.max(80,r.top-14)+'px';}
  else{menu.style.top=Math.max(8,r.bottom+6)+'px';menu.style.bottom='auto';menu.style.maxHeight=Math.max(80,H-r.bottom-14)+'px';}
 }
 let signature='';
 function layout(){
  if(window.visualViewport&&Math.abs(window.visualViewport.scale-1)>.02){placeMenu();return;}
  const W=Math.max(1,window.innerWidth),H=Math.max(1,window.visualViewport?.height||window.innerHeight);let info=null;
  try{if(window.parent!==window&&typeof window.parent.RayFixedDock?.layoutInfo==='function')info=window.parent.RayFixedDock.layoutInfo();}catch{/* A standalone or cross-origin page keeps its own fixed layout. */}
  let side=!!info?.sideBySide,stageHeight,stageWidth,dockHeight;
  if(info&&Number.isFinite(info.stageHeight)&&Number.isFinite(info.dockHeight)&&Number.isFinite(info.stageWidth)){
   stageHeight=info.stageHeight;stageWidth=side?info.stageWidth:W;dockHeight=side?H:info.dockHeight;
  }else{
   side=W>=760&&H<=520;const size=side?Math.min(360,W*.4):Math.min(240,Math.max(100,H-120));
   stageHeight=side?H:H-size;stageWidth=side?W-size:W;dockHeight=side?H:size;
  }
  const next=[side,stageHeight,stageWidth,dockHeight,W,H].join(':');if(next!==signature){
   signature=next;body.classList.toggle('ray-lab-fixed-side',side);
   const style=document.documentElement.style;style.setProperty('--ray-lab-stage-height',Math.max(1,stageHeight)+'px');style.setProperty('--ray-lab-stage-width',Math.max(1,stageWidth)+'px');style.setProperty('--ray-lab-dock-height',Math.max(1,dockHeight)+'px');style.setProperty('--ray-lab-viewport-height',H+'px');
  }
  placeMenu();
 }
 const schedule=()=>requestAnimationFrame(layout);window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);commands.addEventListener('scroll',placeMenu,{passive:true});
 if(typeof MutationObserver==='function'&&menu)new MutationObserver(placeMenu).observe(menu,{attributes:true,attributeFilter:['hidden']});
 let parentObserver,parentResize;
 try{if(window.parent!==window){parentResize=schedule;window.parent.addEventListener('resize',parentResize);if(typeof ResizeObserver==='function'){parentObserver=new ResizeObserver(schedule);const native=window.parent.document.querySelector('.film-workspace');if(native)parentObserver.observe(native);const stage=window.parent.document.querySelector('.stage');if(stage)parentObserver.observe(stage);}}}catch{}
 window.addEventListener('pagehide',()=>{parentObserver?.disconnect?.();try{if(parentResize)window.parent.removeEventListener('resize',parentResize);}catch{}});
 layout();
})();
