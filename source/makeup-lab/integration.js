/* Integration boundary only. Cosmetic algorithms in lab.js remain the supplied
 * V5.90 implementation. RAY keeps its source, native dye and other tools. */
const rayDocumentMode=window.RAY_LAB_DOCUMENT_MODE===true||new URLSearchParams(location.search).get('ray')==='1';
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
const rayRenderDocs=new WeakMap();let rayOpenSource=null,rayEditingImage=null,rayOpenEpoch=0;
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
 const navigation=document.createElement('nav');navigation.id='rayMakeupAccess';navigation.className='ray-makeup-access';navigation.setAttribute('aria-label','Nhuộm tóc, AI và look trang điểm');
 for(const [key,id,label]of [['hair','rayAccessHair','Nhuộm tóc'],['ai','rayAccessAI','AI tự make'],['looks','rayAccessLooks','Các look'],['makeup','rayAccessManual','Chỉnh tay']]){
  const button=document.createElement('button');button.type='button';button.id=id;button.textContent=label;button.addEventListener('click',()=>{void rayShowSection(key);});rayAccessButtons.set(key,button);navigation.append(button);
 }
 document.querySelector('.topbar').after(navigation);
 const originalShowPanel=showPanel;
 showPanel=function(name,options){const result=originalShowPanel(name,options);if(name==='makeup')rayAccessSection='makeup';else if(name==='layout'){if(!['ai','looks'].includes(rayAccessSection))rayAccessSection='looks';}else rayAccessSection='';raySyncAccess();return result;};
}
function rayCapture(){
 if(!state.img)return null;
 if(rayDocumentMode&&rayEditingImage&&state.img!==rayEditingImage)throw new Error('Ảnh trong RAY đã đổi. Đóng Makeup rồi mở lại từ ảnh đang chỉnh.');
 return rayLabCodec.validate({kind:rayLabCodec.KIND,version:1,engine:'5.90',scope:'full',width:state.width,height:state.height,faces:state.faces.map(rayValidateFace),selectedId:state.selectedId,nextFaceId:state.nextFaceId,master:state.master??100,tab:state.tab,side:state.side,finishRegion:state.finishRegion,segmentation:rayLabCodec.encodeMasks(state.skinSeg)});
}
function rayPrepared(input){
 if(!input)return null;let v=rayRenderDocs.get(input);if(!v){const d=rayLabCodec.validate(input);v={document:d,faces:d.faces,skinSeg:rayLabCodec.decodeMasks(d.segmentation)};rayRenderDocs.set(input,v);}return v;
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
 const epoch=++rayOpenEpoch;
 if(rayOpenSource!==image||!state.img){await rayOpenImage(image,options.name);if(epoch!==rayOpenEpoch)return false;rayOpenSource=image;}
 const loaded=state.img;rayEditingImage=loaded;rayRestore(input,loaded,false);
 if(options.tab&&TABS[options.tab]&&!HIDDEN_TOOLS.has(options.tab))state.tab=options.tab;
 hideRecognitionOverlays();renderFaces();renderControls();renderLooks();updateActions();selectTool(state.tab);scheduleRender();
 if(rayDocumentMode)rayShowSection(['ai','looks','makeup'].includes(options.section)?options.section:'ai');
 if(!input&&options.autoDetect!==false)await detectFaces();return epoch===rayOpenEpoch;
}
Object.assign(window.RayMakeup,{documentVersion:1,capture:rayCapture,validate:rayLabCodec.validate,validateDocument:rayLabCodec.validate,cloneDocument:rayLabCodec.clone,restore:rayRestore,renderInto:rayRenderInto,openForRay:rayOpenForRay,showSection:rayShowSection,remapDocument:rayLabCodec.remap,selectTab(tab){if(!TABS[tab]||HIDDEN_TOOLS.has(tab))return false;selectTool(tab);return true;},afterPreview:null,cancelEditing(){++rayOpenEpoch;++imageLoadGeneration;++detectScanToken;rayOpenSource=null;rayEditingImage=null;state.img=null;state.busy=false;state.loading=false;state.segPromise=null;updateActions();return true;},reset(){this.cancelEditing();rayRestore(null,null);}});
window.addEventListener('message',event=>{if(event.source!==window.parent||event.data?.type!=='ray-makeup:open-document')return;rayOpenForRay(event.data.image,event.data.document,event.data.options).catch(error=>setStatus(error.message,true));});
if(rayDocumentMode){selectTool('finish');rayPost({type:'ray-makeup:document-ready',version:'5.90',documentVersion:1});}

async function raySendDocument(save,action){
 if(!state.img||state.loading||state.busy)return false;const image=state.img,epoch=rayOpenEpoch;state.busy=true;updateActions();
 try{if(state.segPromise){try{await state.segPromise;}catch{}}if(state.img!==image||epoch!==rayOpenEpoch)return false;const document=rayCapture();rayPost({type:'ray-makeup:document',document,save,...(action?{action}:{})});return true;}
 catch(error){if(state.img===image)setStatus(error.message,true);return false;}
 finally{if(epoch===rayOpenEpoch){state.busy=false;updateActions();}}
}
if(rayDocumentMode){
 const nativeHair=document.createElement('button');nativeHair.id='rayNativeHair';nativeHair.type='button';nativeHair.textContent='Nhuộm tóc RAY';
 nativeHair.addEventListener('click',()=>{closeMoreMenu();void raySendDocument(undefined,'hair');});$('moreMenu').append(nativeHair);
 for(const [id,save]of [['btnExport','image'],['btnDownloadNow','image'],['btnConfirmSaveImage','image'],['btnKeepInRay','draft'],['btnSaveSession','draft']]){
  $(id)?.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();void raySendDocument(save);},true);
 }
}
