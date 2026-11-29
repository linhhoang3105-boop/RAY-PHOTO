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
 for(const tab of ['brow','shadow','liner','lashes','lens','eyelid','eyesize'])HIDDEN_TOOLS.add(tab);
 for(const b of document.querySelectorAll('[data-tab]'))if(HIDDEN_TOOLS.has(b.dataset.tab))b.hidden=true;
 for(const g of document.querySelectorAll('.tool-group'))if(!g.querySelector('[data-tab]:not([hidden])'))g.hidden=true;
 for(const n of document.querySelectorAll('[data-panel="layout"]'))n.textContent='Phối makeup';
 // Photo ownership stays with the parent. A standalone resume/upload could
 // otherwise return landmarks for a different image with the same dimensions.
 for(const id of ['upload','btnResumeSession','btnContinueRay','rayProjectFile','btnDiscardSession'])if($(id))$(id).hidden=true;
 for(const n of document.querySelectorAll('label[for="upload"],label[for="rayProjectFile"]'))n.hidden=true;
 if($('btnDownloadProject'))$('btnDownloadProject').textContent='Tải dự án Makeup riêng (.ray)';
}
// A look may contain eye gloss even when its eye tools are hidden. Limit this
// part of the supplied renderer for the embedded da/môi/má scope as well.
const rayOriginalRenderMakeup=renderMakeup;
renderMakeup=function(ctx,W,H){
 if(!rayDocumentMode)return rayOriginalRenderMakeup(ctx,W,H);
 const saved=state.faces.map(f=>f.settings?.gloss?.glossyEyes);
 try{state.faces.forEach(f=>{if(f.settings?.gloss)f.settings.gloss.glossyEyes=0;});return rayOriginalRenderMakeup(ctx,W,H);}
 finally{state.faces.forEach((f,i)=>{if(f.settings?.gloss)f.settings.gloss.glossyEyes=saved[i];});}
};
function rayScopeFace(face){
 if(!rayDocumentMode)return face;
 const f=face;for(const tab of ['brow','shadow','liner','lashes','lens','eyelid','eyesize'])if(f.settings[tab])f.settings[tab].enabled=false;
 if(f.settings.gloss)f.settings.gloss.glossyEyes=0;
 return f;
}
function rayCapture(){
 if(!state.img)return null;
 if(rayDocumentMode&&rayEditingImage&&state.img!==rayEditingImage)throw new Error('Ảnh trong RAY đã đổi. Đóng Makeup rồi mở lại từ ảnh đang chỉnh.');
 return rayLabCodec.validate({kind:rayLabCodec.KIND,version:1,engine:'5.90',width:state.width,height:state.height,faces:state.faces.map(f=>rayScopeFace(rayValidateFace(f))),selectedId:state.selectedId,nextFaceId:state.nextFaceId,master:state.master??100,tab:state.tab,side:state.side,finishRegion:state.finishRegion,segmentation:rayLabCodec.encodeMasks(state.skinSeg)});
}
function rayPrepared(input){
 if(!input)return null;let v=rayRenderDocs.get(input);if(!v){const d=rayLabCodec.validate(input);v={document:d,faces:d.faces.map(rayScopeFace),skinSeg:rayLabCodec.decodeMasks(d.segmentation)};rayRenderDocs.set(input,v);}return v;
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
 if(!input&&options.autoDetect!==false)await detectFaces();return epoch===rayOpenEpoch;
}
Object.assign(window.RayMakeup,{documentVersion:1,capture:rayCapture,validate:rayLabCodec.validate,validateDocument:rayLabCodec.validate,cloneDocument:rayLabCodec.clone,restore:rayRestore,renderInto:rayRenderInto,openForRay:rayOpenForRay,remapDocument:rayLabCodec.remap,selectTab(tab){if(!TABS[tab]||HIDDEN_TOOLS.has(tab))return false;selectTool(tab);return true;},afterPreview:null,cancelEditing(){++rayOpenEpoch;++imageLoadGeneration;++detectScanToken;rayOpenSource=null;rayEditingImage=null;state.img=null;state.busy=false;state.loading=false;state.segPromise=null;updateActions();return true;},reset(){this.cancelEditing();rayRestore(null,null);}});
window.addEventListener('message',event=>{if(event.source!==window.parent||event.data?.type!=='ray-makeup:open-document')return;rayOpenForRay(event.data.image,event.data.document,event.data.options).catch(error=>setStatus(error.message,true));});
if(rayDocumentMode){selectTool('finish');rayPost({type:'ray-makeup:document-ready',version:'5.90',documentVersion:1});}

async function raySendDocument(save){
 if(!state.img||state.loading||state.busy)return false;const image=state.img,epoch=rayOpenEpoch;state.busy=true;updateActions();
 try{if(state.segPromise){try{await state.segPromise;}catch{}}if(state.img!==image||epoch!==rayOpenEpoch)return false;const document=rayCapture();rayPost({type:'ray-makeup:document',document,save});return true;}
 catch(error){if(state.img===image)setStatus(error.message,true);return false;}
 finally{if(epoch===rayOpenEpoch){state.busy=false;updateActions();}}
}
if(rayDocumentMode){
 for(const [id,save]of [['btnExport','image'],['btnDownloadNow','image'],['btnConfirmSaveImage','image'],['btnKeepInRay','draft'],['btnSaveSession','draft']]){
  $(id)?.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();void raySendDocument(save);},true);
 }
}
