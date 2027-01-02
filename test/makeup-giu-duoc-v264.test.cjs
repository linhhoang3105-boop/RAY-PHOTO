/* v264: làm makeup xong là giữ được.
   – Bấm "Xong" lúc AI còn tách da, tóc: có báo; bấm lần nữa hoặc quá hạn thì giữ ngay makeup đang thấy, không đứng chờ mãi.
   – Bấm "‹" khi có chỉnh: nhắc trước, bấm lần nữa mới bỏ.
   – Tệp AI nhận diện nằm kho riêng, lấy từ máy trước: lên bản mới không tải lại, mạng đứng vẫn chạy. */
const{test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const{harness}=require('./fixtures/makeup-lab-dom.cjs');const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const settle=async(n=12)=>{for(let i=0;i<n;i++)await new Promise(r=>setImmediate(r));};
// giờ giả: timers giữ mọi hẹn giờ, run(ms) chạy các hẹn đúng ms đó
async function open({face=true}={}){
 const timers=new Map();let id=0;
 const t=harness({context:{setTimeout:(f,ms=0)=>{timers.set(++id,{f,ms});return id;},clearTimeout:x=>timers.delete(x),requestAnimationFrame:f=>{setImmediate(f);return 1;}}}),run=ms=>{for(const[k,v]of[...timers])if(v.ms===ms){timers.delete(k);v.f();}};
 const photo=t.canvas(320,240),x=photo.getContext('2d');x.fillStyle='#b98770';x.fillRect(0,0,320,240);await t.api.openForRay(photo,null,{autoDetect:false});
 if(face){const raw=Array.from({length:478},(_,i)=>({x:.5+.23*Math.cos(i/478*Math.PI*2),y:.5+.3*Math.sin(i/478*Math.PI*2),z:0})),d=t.api.capture();d.faces=[{id:'person-1',raw,landmarks:raw,settings:JSON.parse(JSON.stringify(t.lab.makeDefaults())),layerList:['lip'],skinEdits:[],regionEdits:{},geometry:{forehead:100,temples:100,aiAssist:true}}];d.selectedId='person-1';d.nextFaceId=2;d.tab='lip';t.api.restore(t.api.validateDocument(d),photo,false);}
 const sent=()=>t.messages.filter(m=>m.type==='ray-makeup:document'),status=()=>t.nodes.get('statusText').textContent,label=()=>t.nodes.get('btnEmbedDone').textContent;
 return{t,photo,timers,run,sent,status,label,state:t.lab.state};
}

test('Done says it is waiting, and a second tap keeps the makeup at once',async()=>{
 const h=await open();h.state.segPromise=new Promise(()=>{});void h.t.click('btnEmbedDone');await settle();
 assert.equal(h.sent().length,0);assert.equal(h.label(),'Đang giữ…');assert.match(h.status(),/Bấm lần nữa để giữ ngay/);
 void h.t.click('btnEmbedDone');await settle();
 assert.equal(h.sent().length,1);assert.equal(h.sent()[0].document.faces.length,1);assert.equal(h.sent()[0].document.segmentation,null);
 assert.equal(h.label(),'✓ Xong');assert.equal(h.state.busy,false);assert.deepEqual(h.t.errors,[]);
});
test('a skin model that never arrives cannot hold the makeup back: it is kept after the time limit',async()=>{
 const h=await open();h.state.segPromise=new Promise(()=>{});void h.t.click('btnEmbedDone');await settle();assert.equal(h.sent().length,0);
 h.run(10000);await settle();assert.equal(h.sent().length,1);assert.equal(h.state.busy,false);assert.equal([...h.timers.values()].some(v=>v.ms===10000),false);
});
test('when the skin is ready in time the makeup is kept once, and nothing is left running',async()=>{
 const h=await open();let ready;h.state.segPromise=new Promise(r=>ready=r);void h.t.click('btnEmbedDone');await settle();ready();await settle();
 assert.equal(h.sent().length,1);assert.equal(h.label(),'✓ Xong');assert.equal([...h.timers.values()].some(v=>v.ms===10000),false);
});
test('without anything to wait for, Done keeps the makeup straight away',async()=>{
 const h=await open();await h.t.click('btnEmbedDone');assert.equal(h.sent().length,1);
});
test('Done during a new face search waits for it instead of being ignored; with no face yet it says so',async()=>{
 const h=await open();h.state.busy=true;void h.t.click('btnEmbedDone');await settle();assert.equal(h.sent().length,0);assert.equal(h.label(),'Đang giữ…');
 h.state.busy=false;h.run(80);await settle();assert.equal(h.sent().length,1);
 const none=await open({face:false});none.state.busy=true;await none.t.click('btnEmbedDone');assert.equal(none.sent().length,0);assert.match(none.status(),/Đang nhận diện khuôn mặt/);assert.equal(none.state.busy,true);
});
test('leaving Makeup releases a pending Done without sending it',async()=>{
 const h=await open();h.state.segPromise=new Promise(()=>{});void h.t.click('btnEmbedDone');await settle();h.t.api.cancelEditing();await settle();
 assert.equal(h.sent().length,0);assert.equal(h.label(),'✓ Xong');
 const next=h.t.canvas(64,48);await h.t.api.openForRay(next,null,{autoDetect:false});await h.t.click('btnEmbedDone');assert.equal(h.sent().length,1);assert.equal(h.sent()[0].document.width,64);
});
test('the back arrow reminds once before dropping makeup, and leaves at once when nothing changed',async()=>{
 const h=await open(),left=()=>h.t.messages.filter(m=>m.type==='ray-makeup:cancel').length;h.state.undo=[{}];
 await h.t.click('btnBack');assert.equal(left(),0);assert.match(h.status(),/Chưa giữ makeup/);await h.t.click('btnBack');assert.equal(left(),1);
 const clean=await open();await clean.t.click('btnBack');assert.equal(clean.t.messages.filter(m=>m.type==='ray-makeup:cancel').length,1);
});
test('makeup kept before the skin was ready gets it when Makeup opens again, without a new face search',async()=>{
 const h=await open();h.state.segPromise=new Promise(()=>{});void h.t.click('btnEmbedDone');await settle();void h.t.click('btnEmbedDone');await settle();const kept=h.sent()[0].document;h.t.api.cancelEditing();
 vm.runInContext('window.__runs=[];detectFaces=async()=>{__runs.push("faces");};refreshSkinSegmentation=async()=>{__runs.push("skin");};',h.t.context);
 const opening=h.t.api.openForRay(h.photo,kept,{});for(let i=0;i<6;i++){await settle(4);h.run(0);h.run(60);}await opening;assert.deepEqual([...h.t.context.__runs],['skin']);assert.equal(h.state.faces.length,1);
});

// --- kho tệp AI ---
const MODEL='https://ray.test/dist/vendor/mediapipe/selfie_multiclass_256x256.tflite',WASM='https://ray.test/dist/vendor/mediapipe/wasm/vision_wasm_internal.wasm';
function worker(initial={},network=async()=>{throw Error('offline');}){
 const stores=new Map(Object.entries(initial).map(([k,v])=>[k,new Map(Object.entries(v))])),key=r=>String(r.url||r).split('?')[0],asked=[],listeners={},R=body=>({status:200,ok:true,body,clone(){return R(body);}});
 const store=m=>({keys:async()=>[...m.keys()].map(url=>({url})),match:async r=>m.has(key(r))?R(m.get(key(r))):undefined,put:async(r,v)=>{m.set(key(r),v.body);},addAll:async()=>{}});
 const caches={open:async n=>{if(!stores.has(n))stores.set(n,new Map());return store(stores.get(n));},keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n),match:async r=>{for(const m of stores.values())if(m.has(key(r)))return R(m.get(key(r)));}};
 const context={URL,caches,importScripts(){},Request:class{constructor(r,o){this.url=r.url||r;Object.assign(this,o);}},Response:{error:()=>({status:0,type:'error'})},fetch:async r=>{asked.push(key(r));return R(await network(key(r)));},self:{location:{origin:'https://ray.test'},addEventListener:(n,f)=>listeners[n]=f,clients:{claim:async()=>{}},skipWaiting(){}}};
 vm.runInNewContext(read('dist/sw.js'),context);const wait=async(name,event)=>{const jobs=[];listeners[name]({...event,waitUntil:p=>jobs.push(p),respondWith:p=>jobs.push(p)});const out=await jobs[0];await Promise.all(jobs);return out;};
 return{stores,asked,activate:()=>wait('activate',{}),get:url=>wait('fetch',{request:{url,method:'GET',mode:'cors',headers:{has:()=>false}}})};
}
const NAME=/const MODELS='(ray-ai-mediapipe-([0-9a-f]{8}))'/.exec(read('dist/sw.js'));
test('an upgrade moves the AI files the phone already has, so a stalled network cannot block them',async()=>{
 const w=worker({'ray-photo-old':{[MODEL]:'model','https://ray.test/dist/index.html':'old page'},'ray-ai-mediapipe-00000000':{[MODEL]:'stale'},'ray-inpaint-lama-512-int8-v1':{}},()=>new Promise(()=>{}));
 await w.activate();assert.deepEqual([...w.stores.keys()].sort(),[NAME[1],'ray-inpaint-lama-512-int8-v1'].sort());assert.deepEqual([...w.stores.get(NAME[1]).keys()],[MODEL],'pages are not carried over');
 assert.equal((await w.get(MODEL+'?v=1')).body,'model');assert.deepEqual(w.asked,[]);
});
test('an AI file is fetched once, then read from the phone; pages still ask the network first',async()=>{
 const w=worker({},async url=>'net '+url.split('/').pop());
 assert.equal((await w.get(WASM)).body,'net vision_wasm_internal.wasm');await w.get(WASM);await w.get(WASM);assert.deepEqual(w.asked,[WASM]);
 const page='https://ray.test/dist/darkroom/session.js';await w.get(page);await w.get(page);assert.equal(w.asked.filter(x=>x===page).length,2);
 assert.equal((await worker().get(MODEL)).type,'error','offline and never downloaded: an error, not a hang');
});
test('the AI store is named after the files: change a model and the name (and the move from old stores) must change',()=>{
 const list=read('dist/vendor/mediapipe/assets.json');assert.equal(NAME[2],crypto.createHash('sha256').update(list).digest('hex').slice(0,8),'đổi tệp AI: đặt lại MODELS trong sw.js và bỏ moveModels');
 for(const[name,a]of Object.entries(JSON.parse(list))){const file=path.join(root,'dist/vendor/mediapipe',name);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),a.sha256,name);}
});
