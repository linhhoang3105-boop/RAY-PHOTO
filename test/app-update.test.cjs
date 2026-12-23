/* v139: RAY PHOTO tự cập nhật. "Update lên GitHub ... tự update": không cần tải lại trang hay đóng hẳn app mới có bản mới.
   Service worker luôn hỏi lại máy chủ (304 nếu không đổi), trả lời phiên bản; trang tự tải lại khi an toàn,
   đang chỉnh ảnh thì hiện thanh Cập nhật và mở lại ảnh đang chỉnh sau khi tải lại. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Update=require('../dist/app-update.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('the page build and the service worker cache name are the same version, and the updater loads before the shell',()=>{
 const sw=read('dist/sw.js'),html=read('dist/index.html'),cache=sw.match(/const CACHE='([^']+)'/)[1],build=html.match(/<meta name="ray-build" content="([^"]+)">/)?.[1];
 assert.ok(build,'index.html carries its build');assert.equal(Update.versionOf(cache),build,'bump the CACHE name in sw.js and ray-build in index.html together');
 assert.ok(html.indexOf('src="app-update.js"')>0&&html.indexOf('src="app-update.js"')<html.indexOf('src="studio.js"'));
 assert.match(sw,/FILES\.push\('app-update\.js'\)/);assert.match(html,/<small id="appVersion">/);
 assert.equal(Update.versionOf('ray-gon-mau-'+build),build,'the Gọn màu build keeps the same version');
 assert.match(Update.label('20261201-auto-update-v139'),/^v139 · 01\/12\/2026$/);
 assert.equal(Update.label('20261229-v216-blur-tab'),'v216 · 29/12/2026');assert.match(Update.label(build),/^v\d+ · \d\d\/\d\d\/\d{4}$/,'the home page and the about box can show the running version');
 assert.match(html,/<span id="homeVersion"/);
});

test('the service worker revalidates every file with the server and answers its version',async()=>{
 const listeners={},added=[],fetched=[];
 class Request{constructor(input,init={}){this.url=typeof input==='string'?input:input.url;this.method=input.method||'GET';this.headers=input.headers||{has:()=>false};this.mode=input.mode;this.cache=init.cache??input.cache??'default';}}
 const context={URL,Request,self:{location:{origin:'https://ray.test'},addEventListener:(n,fn)=>listeners[n]=fn,skipWaiting:()=>{},clients:{claim:async()=>{}}},importScripts(){},
  caches:{open:async()=>({addAll:async list=>added.push(...list),put:async()=>{}}),keys:async()=>[],match:async()=>null},fetch:async request=>{fetched.push(request);return{ok:true,clone(){return this;}};}};
 vm.createContext(context);vm.runInContext(read('dist/sw.js'),context);
 let pending;listeners.install({waitUntil:p=>pending=p});await pending;
 assert.ok(added.length>100&&added.every(r=>r.cache==='no-cache'),'a new version never copies a stale file out of the HTTP cache');
 assert.ok(added.some(r=>r.url==='app-update.js'));
 let response;listeners.fetch({request:{url:'https://ray.test/studio.js',method:'GET',mode:'no-cors',headers:{has:()=>false}},respondWith:p=>response=p});await response;
 assert.equal(fetched.at(-1).cache,'no-cache');assert.equal(fetched.at(-1).url,'https://ray.test/studio.js');
 const replies=[];listeners.message({data:{type:'ray-version'},ports:[{postMessage:m=>replies.push(m)}]});
 assert.deepEqual(JSON.parse(JSON.stringify(replies)),[{version:read('dist/sw.js').match(/const CACHE='([^']+)'/)[1]}]);
 listeners.message({data:{type:'other'},ports:[{postMessage:m=>replies.push(m)}]});assert.equal(replies.length,1);
});

function harness({view='home',version='20261202-next-v140',build='20261201-auto-update-v139',reply=v=>v}={}){
 const handlers={},docHandlers={},store=new Map(),log=[];let time=100000,dialog=null,intervals=[];
 const el=()=>({children:[],hidden:false,append(...c){this.children.push(...c);},setAttribute(){},get firstChild(){return this.children[0];}});
 const doc={hidden:false,body:el(),createElement:el,querySelector:q=>q==='dialog[open]'?dialog:null,addEventListener:(t,fn)=>(docHandlers[t]??=[]).push(fn)};
 const worker={id:version};const sw={controller:{id:build},addEventListener:(t,fn)=>handlers[t]=fn,getRegistration:async()=>({update:async()=>log.push('update')})};
 const state={view};
 const api=Update.start({sw,build,view:()=>state.view,doc,win:{setInterval:fn=>intervals.push(fn)},storage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},
  beforeReload:async()=>{log.push('flush');},reload:()=>log.push('reload'),askVersion:async w=>reply(w.id),now:()=>time,idle:4000});
 const fire=(t,e={})=>(docHandlers[t]||[]).forEach(fn=>fn(e));
 return {api,log,store,state,doc,fire,advance:ms=>{time+=ms;},setDialog:v=>dialog=v,swap:async()=>{sw.controller=worker;await handlers.controllerchange();},tick:()=>intervals.forEach(fn=>fn())};
}

test('a new version reloads by itself on the home screen once the user is idle and nothing is open',async()=>{
 const h=harness();h.fire('pointerdown');await h.swap();
 assert.ok(h.api.bar&&!h.api.bar.hidden,'the bar tells about the new version');assert.deepEqual(h.log,[],'not right after a touch');
 h.setDialog({});h.advance(5000);h.api.tick();assert.deepEqual(h.log,[],'not while a dialog (intro, kết quả) is open');
 h.setDialog(null);h.doc.hidden=true;h.api.tick();assert.deepEqual(h.log,[],'not while the app is in the background');
 h.doc.hidden=false;h.fire('click',{target:{matches:q=>q==='input[type=file]'}});h.api.tick();assert.deepEqual(h.log,[],'not while choosing a photo');
 h.fire('change',{target:{matches:q=>q==='input[type=file]'}});h.api.tick();assert.deepEqual(h.log,['reload']);
 assert.equal(h.store.get(Update.RELOADED),'20261202-next-v140');assert.equal(h.store.has(Update.RESUME),false);
});

test('while editing a photo it only offers the update; tapping it saves the draft and reopens the photo after reloading',async()=>{
 const h=harness({view:'darkroom'});await h.swap();h.advance(60000);h.api.tick();h.api.tick();
 assert.deepEqual(h.log,[],'never reloads by itself in the editor');assert.match(h.api.bar.firstChild.textContent,/Ảnh đang chỉnh vẫn được giữ/);
 h.api.bar.children[2].onclick();assert.equal(h.api.bar.hidden,true,'Để sau hides the bar');h.state.view='home';h.api.tick();assert.deepEqual(h.log,['reload'],'and the update applies back on the home screen');
 const e=harness({view:'darkroom'});await e.swap();await e.api.bar.children[1].onclick();
 assert.deepEqual(e.log,['flush','reload']);assert.equal(e.store.get(Update.RESUME),'1');
 const storage={v:'1',getItem(){return this.v;},removeItem(){this.v=null;}};assert.equal(Update.resumeAfterUpdate(storage),true);assert.equal(Update.resumeAfterUpdate(storage),false,'only once');
 const booth=harness({view:'booth'});await booth.swap();booth.advance(60000);booth.api.tick();assert.deepEqual(booth.log,[]);
});

test('no reload for the same version, an old worker that does not answer, or a version already reloaded once',async()=>{
 const same=harness({version:'20261201-auto-update-v139'});await same.swap();same.advance(9000);same.api.tick();assert.deepEqual(same.log,[]);assert.equal(same.api.bar,null);
 const silent=harness({reply:()=>''});await silent.swap();silent.advance(9000);silent.api.tick();assert.deepEqual(silent.log,[]);
 const loop=harness();loop.store.set(Update.RELOADED,'20261202-next-v140');await loop.swap();loop.advance(9000);loop.api.tick();assert.deepEqual(loop.log,[],'a stale server answer cannot cause a reload loop');
});

test('coming back to the app checks for a new version, at most once a minute',async()=>{
 const h=harness();h.advance(61000);h.fire('visibilitychange');await new Promise(r=>setImmediate(r));assert.deepEqual(h.log,['update']);
 h.advance(10000);h.fire('visibilitychange');await new Promise(r=>setImmediate(r));assert.deepEqual(h.log,['update']);
 const shell=read('dist/studio.js'),session=read('dist/darkroom/session.js');
 assert.match(shell,/RayAppUpdate\?\.start\(\{sw:navigator\.serviceWorker,build,view:\(\)=>current/);assert.match(shell,/flushDraft/);
 assert.match(session,/RayAppUpdate\?\.resumeAfterUpdate\?\.\(sessionStorage\)\)resume\.click\(\)/);
});
