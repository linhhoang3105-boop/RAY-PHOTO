const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {loadImage}=require('@napi-rs/canvas');
const {harness}=require('./fixtures/makeup-lab-dom.cjs');
function image(t,W=1280,H=720){const c=t.canvas(W,H),ctx=c.getContext('2d');ctx.fillStyle='#bd947c';ctx.fillRect(0,0,W,H);ctx.fillStyle='#4d5667';ctx.fillRect(0,H/2,W,H/2);return c;}
function pixels(c){return c.getContext('2d').getImageData(0,0,c.width,c.height).data;}
function canvasEncoder(t,{defer=false}={}){
 const create=t.context.document.createElement.bind(t.context.document),calls=[];
 t.context.document.createElement=tag=>{const node=create(tag);if(tag==='canvas')node.toBlob=(resolve,type)=>{const entry={resolve,type,width:node.width,height:node.height,blob:new Blob([node.toBuffer('image/png')],{type:'image/png'})};calls.push(entry);if(!defer)resolve(entry.blob);};return node;};return calls;
}

test('same-origin photo is immediately editable at readiness without PNG encode or another image decode',async()=>{
 const t=harness(),source=image(t),before=pixels(source).slice();let readiness=0,encoded=0;
 source.toBlob=source.toDataURL=()=>{encoded++;throw Error('source must not encode on open');};
 assert.equal(await t.api.openForRay(source,null,{autoDetect:false,onReady(){readiness++;assert.equal(t.api.hasImage(),true);assert.equal(t.lab.state.img,source);assert.equal(t.lab.state.file,null);assert.equal(t.lab.state.width,1280);assert.equal(t.lab.state.height,720);assert.equal(t.nodes.get('empty').hidden,true);}}),true);
 assert.equal(readiness,1);assert.equal(encoded,0);assert.equal(t.lab.state.img,source);assert.equal(t.lab.state.previewW,1280);assert.equal(t.lab.state.previewH,720);assert.deepEqual(pixels(source),before);
 assert.equal(await t.lab.raySendDocument('image'),true);const saved=t.messages.filter(x=>x.type==='ray-makeup:document');assert.equal(saved.length,1);assert.equal(saved[0].save,'image');assert.equal(saved[0].document.width,1280);assert.equal(saved[0].document.height,720);assert.equal(encoded,0);assert.equal(t.lab.state.file,null);assert.deepEqual(t.errors,[]);
});

test('cancel clears stale visible pixels, then opening a new photo restores a sendable source and resets the previous edit state',async()=>{
 const t=harness(),first=image(t,800,600),next=image(t,1920,1080);let resets=0;t.api.resetPreviewCache=()=>resets++;
 await t.api.openForRay(first,null,{autoDetect:false});Object.assign(t.lab.state,{zoom:3,compare:true,undo:[{}],redo:[{}],skinSeg:{old:true}});t.api.cancelEditing();assert.equal(t.api.hasImage(),false);assert.equal(t.lab.state.file,null);assert.equal(t.nodes.get('canvasHolder').hidden,true);assert.equal(pixels(t.nodes.get('photoCanvas'))[3],0,'stale preview pixels are cleared');assert.equal(first.width,800,'closing does not dispose the RAY-owned source');
 let ready=0;await t.api.openForRay(next,null,{autoDetect:false,onReady(){ready++;assert.equal(t.api.hasImage(),true);assert.equal(t.lab.state.img,next);}});assert.equal(ready,1);assert.equal(t.lab.state.zoom,1);assert.equal(t.lab.state.compare,false);assert.equal(t.lab.state.undo.length,0);assert.equal(t.lab.state.redo.length,0);assert.equal(t.lab.state.skinSeg,null);assert.equal(t.lab.state.faces.length,0);assert.equal(t.lab.state.file,null);assert.equal(t.lab.state.previewW,1440);assert.equal(t.lab.state.previewH,810);assert.equal(resets,3);
 assert.equal(await t.lab.raySendDocument('draft'),true);assert.equal(t.messages.at(-1).document.width,1920);assert.equal(t.messages.at(-1).save,'draft');assert.deepEqual(t.errors,[]);
});

test('a canceled old URL fetch cannot install its image or clear the new direct photo',async()=>{
 const t=harness();let response,ready=0;t.context.fetch=()=>new Promise(resolve=>response=resolve);
 const old=t.api.openForRay('http://localhost/old.png',null,{autoDetect:false,onReady(){ready++;}});t.api.cancelEditing();const current=image(t,640,480);await t.api.openForRay(current,null,{autoDetect:false,onReady(){ready++;}});
 response({blob:()=>Promise.resolve(new Blob(['old'],{type:'image/png'}))});assert.equal(await old,false);assert.equal(ready,1);assert.equal(t.lab.state.img,current);assert.equal(t.lab.state.file,null);assert.equal(t.api.hasImage(),true);assert.equal(await t.lab.raySendDocument(),true);assert.equal(t.messages.at(-1).document.width,640);assert.deepEqual(t.errors,[]);
});

test('explicit portable project creation encodes a real original PNG once at native dimensions while Done/image/draft stay direct',async()=>{
 const t=harness(),source=image(t,960,640),calls=canvasEncoder(t);Object.assign(t.context,{TextEncoder,TextDecoder});await t.api.openForRay(source,null,{name:'original.png',autoDetect:false});
 await t.lab.raySendDocument('image');await t.lab.raySendDocument('draft');assert.equal(calls.length,0);assert.equal(t.lab.state.file,null);
 const project=await vm.runInContext('buildRayProject()',t.context);assert.equal(calls.length,1);assert.equal(calls[0].type,'image/png');assert.deepEqual([calls[0].width,calls[0].height],[960,640]);assert.ok(t.lab.state.file instanceof Blob);assert.ok(t.lab.state.file.size>0);assert.equal(t.lab.state.file.name,'original.png');
 t.context.projectUnderTest=project;const record=await vm.runInContext('parseRayProject(projectUnderTest)',t.context);assert.equal(record.width,960);assert.equal(record.height,640);const decoded=await loadImage(Buffer.from(await record.source.arrayBuffer())),restored=t.canvas(decoded.width,decoded.height);restored.getContext('2d').drawImage(decoded,0,0);assert.deepEqual(pixels(restored),pixels(source));
 await vm.runInContext('buildRayProject()',t.context);assert.equal(calls.length,1);assert.deepEqual(t.errors,[]);
});

test('a canceled portable source encoding cannot attach its file to a newer open photo',async()=>{
 const t=harness(),calls=canvasEncoder(t,{defer:true});Object.assign(t.context,{TextEncoder,TextDecoder});await t.api.openForRay(image(t,320,240),null,{autoDetect:false});
 const old=vm.runInContext('buildRayProject()',t.context),rejected=assert.rejects(old,/Ảnh đã đổi/);assert.equal(calls.length,1);t.api.cancelEditing();const current=image(t,640,480);await t.api.openForRay(current,null,{autoDetect:false});calls[0].resolve(calls[0].blob);await rejected;assert.equal(t.lab.state.img,current);assert.equal(t.lab.state.file,null);assert.equal(await t.lab.raySendDocument(),true);assert.equal(t.messages.at(-1).document.width,640);assert.deepEqual(t.errors,[]);
});

test('readiness installs the source before asynchronous recognition, and canceled image decodes cannot clear a reopened photo',async()=>{
 const t=harness(),pending=[];let recognized,ready=0;
 t.context.recognitionUnderTest=new Promise(resolve=>recognized=resolve);vm.runInContext('detectFaces=()=>window.recognitionUnderTest',t.context);
 const first=image(t,800,600),opening=t.api.openForRay(first,null,{onReady(){ready++;assert.equal(t.lab.state.img,first);assert.equal(t.api.hasImage(),true);}});assert.equal(ready,1);assert.equal(t.api.hasImage(),true);recognized();assert.equal(await opening,true);
 t.api.cancelEditing();t.context.Image=class{set src(value){this.url=value;pending.push(this);}};
 const decoding=t.api.openForRay(new Blob(['png-source'],{type:'image/png'}),null,{autoDetect:false,onReady(){ready++;}});assert.equal(t.lab.state.loading,true);assert.equal(pending.length,1);
 t.api.cancelEditing();const current=image(t,640,480);await t.api.openForRay(current,null,{autoDetect:false,onReady(){ready++;}});pending[0].naturalWidth=800;pending[0].naturalHeight=600;pending[0].onload();assert.equal(await decoding,false);assert.equal(ready,2);assert.equal(t.lab.state.img,current);assert.equal(t.lab.state.loading,false);assert.equal(t.api.hasImage(),true);assert.equal(t.lab.state.file,null);assert.equal(await t.lab.raySendDocument(),true);assert.equal(t.messages.at(-1).document.width,640);assert.deepEqual(t.errors,[]);
});

test('Xong awaiting segmentation cannot submit or unlock a later reopened editing session',async()=>{
 const t=harness(),flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};let oldSegmentation,newSegmentation;
 await t.api.openForRay(image(t,320,240),null,{autoDetect:false});t.lab.state.segPromise=new Promise(resolve=>oldSegmentation=resolve);const oldDone=t.click('btnEmbedDone');await flush();assert.equal(t.lab.state.busy,true);
 t.api.cancelEditing();const current=image(t,640,480);await t.api.openForRay(current,null,{autoDetect:false});t.lab.state.segPromise=new Promise(resolve=>newSegmentation=resolve);const newDone=t.click('btnEmbedDone');await flush();assert.equal(t.lab.state.busy,true);
 oldSegmentation();await oldDone;await flush();assert.equal(t.lab.state.img,current);assert.equal(t.lab.state.busy,true,'old Done may not unlock the current pending Done');assert.equal(t.messages.filter(x=>x.type==='ray-makeup:document').length,0,'old Done may not submit the new photo');
 newSegmentation();await newDone;await flush();const submitted=t.messages.filter(x=>x.type==='ray-makeup:document');assert.equal(submitted.length,1);assert.equal(submitted[0].document.width,640);assert.equal(submitted[0].document.height,480);assert.equal(t.lab.state.busy,false);assert.deepEqual(t.errors,[]);
});

function addEditableFace(t){
 const raw=Array.from({length:478},(_,i)=>({x:.5+.23*Math.cos(i/478*Math.PI*2),y:.5+.30*Math.sin(i/478*Math.PI*2),z:0}));
 const doc=t.api.capture();doc.faces=[{id:'person-1',raw,landmarks:raw,settings:JSON.parse(JSON.stringify(t.lab.makeDefaults())),layerList:['lip'],skinEdits:[],regionEdits:{},geometry:{forehead:100,temples:100,aiAssist:true}}];doc.selectedId='person-1';doc.nextFaceId=2;doc.tab='lip';t.api.restore(t.api.validateDocument(doc),t.lab.state.img,false);return t.lab.state.faces[0];
}
function memoryWorkStorage(t){
 t.context.__workWrites=[];
 vm.runInContext(`workSessionTransaction=async function(mode,write,guard){if(guard&&!guard())throw Error('stale transaction');const requests=[],store={put(value,key){window.__workWrites.push({value,key});const r={};requests.push(r);return r;}};let result;write(store,v=>result=v,()=>{if(guard&&!guard())throw Error('stale transaction');});for(const r of requests)r.onsuccess?.();return result;};`,t.context);
 return t.context.__workWrites;
}
test('an old detector cannot replace faces, undo or busy state after the same source object is reopened',async()=>{
 const t=harness(),source=image(t,320,240);let release;t.context.__pendingScan=new Promise(resolve=>release=resolve);
 vm.runInContext('collectFaceLandmarks=()=>window.__pendingScan;',t.context);
 const old=t.api.openForRay(source);assert.equal(t.lab.state.busy,true);t.api.cancelEditing();await t.api.openForRay(source,null,{autoDetect:false});
 const current=addEditableFace(t);t.lab.state.undo=[{marker:'current'}];t.lab.state.busy=true;release([]);assert.equal(await old,false);
 assert.equal(t.lab.state.img,source);assert.equal(t.lab.state.faces[0],current);assert.equal(t.lab.state.undo[0].marker,'current');assert.equal(t.lab.state.busy,true);assert.deepEqual(t.errors,[]);
});
test('old semantic masks cannot overwrite a reopened same-source edit, while current segmentation still applies',async()=>{
 const t=harness(),source=image(t,320,240);await t.api.openForRay(source,null,{autoDetect:false});addEditableFace(t);
 t.context.location.search='?ray=1&test=1';let release;t.context.__RAY_MAKEUP_TEST__={segment:()=>new Promise(resolve=>release=resolve)};t.context.__segSource=source;
 const old=vm.runInContext('refreshSkinSegmentation(window.__segSource,window.__segSource)',t.context);
 t.api.cancelEditing();await t.api.openForRay(source,null,{autoDetect:false});addEditableFace(t);const currentMask={marker:'current'};t.lab.state.skinSeg=currentMask;
 release({width:2,height:2,data:new Uint8Array([3,3,3,3])});await old;assert.equal(t.lab.state.skinSeg,currentMask);
 t.context.__RAY_MAKEUP_TEST__.segment=async()=>({width:2,height:2,data:new Uint8Array([3,3,3,3])});await vm.runInContext('refreshSkinSegmentation(window.__segSource,window.__segSource)',t.context);
 assert.equal(t.lab.state.skinSeg.width,2);assert.equal(t.lab.state.skinSeg.height,2);assert.ok(t.lab.state.skinSeg.face);assert.deepEqual(t.errors,[]);
});
test('saving tool and face-border checkpoints lazily preserves the original source once and keeps editing open',async()=>{
 const t=harness(),source=image(t,320,240),calls=canvasEncoder(t),saved=memoryWorkStorage(t);await t.api.openForRay(source,null,{autoDetect:false});const face=addEditableFace(t);
 face.settings.lip.intensity=63;assert.equal(calls.length,0);assert.equal(await vm.runInContext("saveNamedStep('lip')",t.context),true);
 assert.equal(face.stepSaves.lip.config.intensity,63);assert.equal(calls.length,1);assert.equal(saved.find(r=>r.key==='last').value.faces[0].stepSaves.lip.config.intensity,63);
 assert.ok(saved.find(r=>r.key==='last').value.source instanceof Blob);assert.equal(t.lab.state.busy,false);assert.equal(t.lab.state.img,source);
 face.geometry.forehead=113;assert.equal(await vm.runInContext("saveNamedStep('faceBorder')",t.context),true);assert.equal(face.stepSaves.faceBorder.geometry.forehead,113);assert.equal(calls.length,1);
 assert.equal(t.messages.filter(x=>x.type==='ray-makeup:document').length,0);assert.deepEqual(t.errors,[]);
});
test('a canceled checkpoint PNG cannot save or unlock a new checkpoint on the same reopened source',async()=>{
 const t=harness(),source=image(t,320,240),calls=canvasEncoder(t,{defer:true}),saved=memoryWorkStorage(t);await t.api.openForRay(source,null,{autoDetect:false});addEditableFace(t);
 const old=vm.runInContext("saveNamedStep('lip')",t.context);assert.equal(calls.length,1);t.api.cancelEditing();await t.api.openForRay(source,null,{autoDetect:false});const face=addEditableFace(t);face.settings.lip.intensity=77;
 const current=vm.runInContext("saveNamedStep('lip')",t.context);assert.equal(calls.length,2);calls[0].resolve(calls[0].blob);assert.equal(await old,false);
 assert.equal(t.lab.state.busy,true);assert.equal(vm.runInContext('stepSavePending&&workSessionBusy',t.context),true);assert.equal(saved.length,0);assert.equal(t.lab.state.file,null);
 calls[1].resolve(calls[1].blob);assert.equal(await current,true);assert.equal(face.stepSaves.lip.config.intensity,77);assert.equal(t.lab.state.busy,false);assert.equal(vm.runInContext('stepSavePending||workSessionBusy',t.context),false);assert.equal(saved.filter(r=>r.key==='last').length,1);assert.deepEqual(t.errors,[]);
});
test('canceled native checkpoint storage cannot clear a new session during its storage phase',async()=>{
 const t=harness(),source=image(t,320,240);canvasEncoder(t);await t.api.openForRay(source,null,{autoDetect:false});addEditableFace(t);let release;
 t.context.__pendingStorage=new Promise(resolve=>release=resolve);vm.runInContext('workSessionTransaction=()=>window.__pendingStorage;',t.context);
 const old=vm.runInContext("saveNamedStep('lip')",t.context);for(let i=0;i<10;i++)await Promise.resolve();assert.equal(t.lab.state.busy,true);
 t.api.cancelEditing();await t.api.openForRay(source,null,{autoDetect:false});const face=addEditableFace(t);vm.runInContext('state.busy=true;workSessionBusy=true;stepSavePending=true;',t.context);
 release(true);assert.equal(await old,false);assert.equal(t.lab.state.faces[0],face);assert.equal(t.lab.state.file,null);assert.equal(t.lab.state.busy,true);assert.equal(vm.runInContext('workSessionBusy&&stepSavePending',t.context),true);assert.deepEqual(t.errors,[]);
});
test('canceled project download cannot unlock or report failure in a reopened session',async()=>{
 const t=harness(),source=image(t,320,240),calls=canvasEncoder(t,{defer:true});Object.assign(t.context,{TextEncoder,TextDecoder});await t.api.openForRay(source,null,{autoDetect:false});
 const old=vm.runInContext('downloadRayProject()',t.context);assert.equal(calls.length,1);t.api.cancelEditing();await t.api.openForRay(source,null,{autoDetect:false});vm.runInContext('workSessionBusy=true;',t.context);t.nodes.get('projectFileStatus').textContent='current';
 calls[0].resolve(calls[0].blob);assert.equal(await old,false);assert.equal(vm.runInContext('workSessionBusy',t.context),true);assert.equal(t.nodes.get('projectFileStatus').textContent,'current');assert.deepEqual(t.errors,[]);
});
