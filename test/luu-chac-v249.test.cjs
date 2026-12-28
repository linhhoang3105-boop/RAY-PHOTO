/* v249 "Lưu chắc": saving must end with a photo or with words. A phone store that never answers, an AI search that never
   ends, a refused share sheet and a browser without one used to leave the person with a frozen or silent dialog. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const never=()=>new Promise(()=>{}),noOp=()=>{};
function exporter(extra={}){
 const steps=[],element={after:noOp,addEventListener:noOp},source={width:80,height:60};let made=0;
 const h={P:{},source,RaySession:{documentKey:'d',snapshot:()=>({key:'k'}),apply:async()=>true},RayQuality:{plan:()=>({width:80,height:60}),output:async o=>{made++;o.notify({width:80,height:60});return{blob:new Blob(['photo']),width:80,height:60};}},
  document:{createElement:()=>({setAttribute:noOp}),getElementById:()=>element},syncControls:noOp,draw:noOp,render:noOp,saveBtn:{disabled:false},BEAUTY:{},BODY_AI:{},busy:{classList:{add:noOp,remove:noOp}},exportLong:null,nextFrame:async()=>{},stamp:()=>'ray.jpg',
  setTimeout:(fn,ms)=>setTimeout(fn,Math.min(ms,15)),clearTimeout,parent:{BuongToiHost:{onExportStep:(text,waiting)=>steps.push([text,waiting])}},...extra};
 h.window=h;vm.createContext(h);vm.runInContext(read('dist/darkroom/quality-editor.js'),h);return{h,steps,get made(){return made;}};
}
test('a photo store that never answers does not hold the photo back',async()=>{
 const s=exporter();s.h.RaySession.apply=never;const file=await s.h.RayQualityExport.exportFile();assert.equal(file.width,80);assert.equal(s.h.saveBtn.disabled,false);assert.equal(file.late,undefined);
});
test('the step being applied may still need the fill-in to finish, so that is waited for',async()=>{
 let end;const s=exporter({RayRemove:{busy:false}});s.h.RaySession.apply=()=>{s.h.RayRemove.busy=true;return new Promise(done=>{end=()=>{s.h.RayRemove.busy=false;done(true);};});};
 const job=s.h.RayQualityExport.exportFile();await new Promise(r=>setTimeout(r,80));assert.equal(s.made,0,'still filling in');end();await job;assert.equal(s.made,1);
});
test('a failing step is still an error, not a silent save',async()=>{
 const s=exporter();s.h.RaySession.apply=async()=>{throw new Error('hỏng');};await assert.rejects(s.h.RayQualityExport.exportFile(),/hỏng/);assert.equal(s.h.saveBtn.disabled,false);
});
test('waiting for AI is told to the dialog and can be skipped; the photo says what it lacks and is not reused',async()=>{
 const rosy={busy:true,ready:never},s=exporter({RayRosySkin:rosy}),job=s.h.RayQualityExport.exportFile();await new Promise(r=>setTimeout(r,20));
 assert.deepEqual(s.steps[0],['Đang tìm vùng da…',true]);assert.equal(s.made,0);s.h.RayQualityExport.skipWait();const file=await job;
 assert.deepEqual([...file.late],['Da hồng hào']);rosy.busy=false;const full=await s.h.RayQualityExport.exportFile();assert.equal(s.made,2,'the complete photo is made afresh');assert.equal(full.late,undefined);
 await s.h.RayQualityExport.exportFile();assert.equal(s.made,2,'an unchanged complete photo is reused');
});
test('AI that finishes is waited for, and AI this photo does not need is not reported as missing',async()=>{
 const blur={busy:true,ready:async()=>{blur.busy=false;return true;}},person={busy:true,ready:async()=>false},s=exporter({RayLensBlur:blur,RayPersonRescue:person}),file=await s.h.RayQualityExport.exportFile();assert.equal(file.late,undefined);assert.equal(s.steps.at(-1)[1],false);
});
function handOver({canShare,share,iphone=true,type='image/jpeg'}){
 const studio=read('dist/studio.js'),start=studio.indexOf(' async function handOver(file){'),end=studio.indexOf(' async function shareFile(file)',start),calls=[];assert.ok(start>0&&end>start);
 const h={IPHONE:iphone,File,navigator:{canShare,share},download:file=>calls.push(file.name)};vm.createContext(h);vm.runInContext(studio.slice(start,end)+';this.go=handOver;',h);return{calls,go:()=>h.go({blob:new Blob(['x'],{type}),name:'ray.jpg'})};
}
test('a refused share sheet, or a browser without one, tells an iPhone how to save',async()=>{
 const refused=async()=>{throw Object.assign(new Error('The request is not allowed'),{name:'NotAllowedError'});};
 for(const s of [handOver({canShare:()=>true,share:refused}),handOver({})]){await assert.rejects(s.go(),/Nhấn giữ vào ảnh/);assert.deepEqual(s.calls,[]);}
 await assert.rejects(handOver({type:'video/mp4'}).go(),/Safari/);
 const other=handOver({canShare:()=>true,share:refused,iphone:false});await other.go();assert.deepEqual(other.calls,['ray.jpg'],'other devices download it');
});
test('closing the share sheet is a choice, not an error to explain',async()=>{
 const s=handOver({canShare:()=>true,share:async()=>{throw Object.assign(new Error('x'),{name:'AbortError'});}});await assert.rejects(s.go(),{name:'AbortError'});let shared=0;await handOver({canShare:()=>true,share:async()=>{shared++;}}).go();assert.equal(shared,1);
});
test('a store connection dropped by the browser is opened again',async()=>{
 const Store=require('../dist/album-store.js');let opened=0;
 const db=dead=>({transaction(){if(dead)throw Object.assign(new Error('closing'),{name:'InvalidStateError'});const tx={objectStore:()=>({get(){const r={};queueMicrotask(()=>{r.result={id:'a'};r.onsuccess();queueMicrotask(()=>tx.oncomplete());});return r;}})};return tx;}});
 const album=Store.create({open(){opened++;const r={result:db(opened===1)};queueMicrotask(()=>r.onsuccess());return r;}});assert.equal((await album.get('drafts','a')).id,'a');assert.equal(opened,2);
});
test('the dialog shows save problems itself, and messages are placed inside an open dialog',()=>{
 const studio=read('dist/studio.js'),html=read('dist/index.html'),en=JSON.parse(read('source/i18n/en.json'));
 assert.match(html,/<button id="resultSkip"[^>]* hidden>Lưu luôn, không chờ AI<\/button><\/dialog>/);assert.match(studio,/\$\('saveResult'\)\.onclick=.*?resultSay\(e\.message/);assert.match(studio,/clearTimeout\(toastTimer\);placeToast\(\)/);
 for(const text of ['Lưu luôn, không chờ AI','iPhone chưa cho lưu thẳng ở đây. Nhấn giữ vào ảnh rồi chọn “Lưu vào Ảnh”, hoặc mở RAY bằng Safari.','Chưa cất được vào Kho ảnh, nhưng vẫn lưu vào máy được.'])assert.ok(en[text],text);
});

function phone(store){return{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;},removeItem:k=>{delete store[k];}};}
function sized(store,says=[],stuck=false){
 const sizes=[],on={},s=exporter({localStorage:phone(store),setTimeout,clearTimeout,addEventListener:(type,fn)=>{on[type]=fn;},parent:{BuongToiHost:{onExportStep:noOp,toast:text=>says.push(text)}}});
 Object.assign(s.h.RayQuality,{MAX_PIXELS:16e6,output:async o=>{sizes.push(o.maxPixels);o.notify({width:4000,height:3000});if(stuck)await never();return{blob:new Blob(['photo']),width:4000,height:3000};}});
 return{...s,sizes,says,hide:()=>on.pagehide()};
}
test('makeup, recognition and cut-out models give their memory back before the photo is built, and only then',async()=>{
 const order=[],s=exporter({RayMakeupLab:{release:o=>order.push(o?.models===false?'nháp':'makeup')},RayVision:{rest:()=>order.push('nhận diện')},RayPersonQuick:{rest:()=>order.push('tách người')}}),rosy={busy:true,ready:async()=>{order.push('chờ da');rosy.busy=false;}};s.h.RayRosySkin=rosy;
 const make=s.h.RayQuality.output;s.h.RayQuality.output=async o=>{order.push('dựng');return make(o);};await s.h.RayQualityExport.exportFile();assert.deepEqual(order,['chờ da','makeup','nhận diện','tách người','dựng','nháp']);
 const broken=exporter({RayMakeupLab:{release(){throw new Error('x');}}});assert.equal((await broken.h.RayQualityExport.exportFile()).width,80,'cleaning up can never cost the photo');
});
test('a page killed while saving saves smaller next time, says so, and returns to full size after a day',async()=>{
 const store={},first=sized(store,[],true);assert.deepEqual(first.says,[]);void first.h.RayQualityExport.exportFile();await new Promise(r=>setTimeout(r,20));assert.equal(JSON.parse(store['ray-export-guard']).run,12e6);
 const second=sized(store);assert.equal(second.says.length,1);await second.h.RayQualityExport.exportFile();assert.deepEqual(second.sizes,[6e6]);second.hide();
 const third=sized(store);assert.equal(third.says.length,0);await third.h.RayQualityExport.exportFile();assert.deepEqual(third.sizes,[6e6]);third.hide();
 const old=JSON.parse(store['ray-export-guard']);store['ray-export-guard']=JSON.stringify({...old,at:Date.now()-9e7});const later=sized(store);await later.h.RayQualityExport.exportFile();assert.deepEqual(later.sizes,[16e6]);later.hide();
});
test('leaving the page normally is not taken for a crash',async()=>{
 const store={},s=sized(store,[],true);void s.h.RayQualityExport.exportFile();await new Promise(r=>setTimeout(r,20));s.hide();assert.equal(store['ray-export-guard'],undefined);const next=sized(store);await next.h.RayQualityExport.exportFile();assert.deepEqual(next.sizes,[16e6]);assert.deepEqual(next.says,[]);next.hide();
});
test('the shared recognition worker is only put to rest when nobody waits for it',()=>{
 const hub=read('dist/darkroom/vision-hub.js'),quick=read('dist/darkroom/person-quick.js'),lab=read('source/makeup-lab/integration.js');
 assert.match(hub,/rest\(\)\{if\(!worker\|\|waiting\.size\)return false;stopWorker\(\)/);assert.match(quick,/rest\(\)\{if\(waiting\.size\|\|/);assert.match(lab,/if\(state\.img\|\|state\.busy\|\|state\.loading\|\|rayScans\)return false;/);
});
