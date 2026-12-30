'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url');
const root=path.join(__dirname,'..'),vendor=path.join(root,'dist/vendor/face-ai'),ortRoot=path.join(root,'dist/vendor/inpaint'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const Runtime=require('../dist/darkroom/face-ai-runtime.js'),Limit=require('../dist/darkroom/ort-memory.js'),Hub=require('../dist/darkroom/vision-hub.js');
const plan=JSON.parse(fs.readFileSync(path.join(vendor,'stages.json'),'utf8')),manifest=JSON.parse(fs.readFileSync(path.join(vendor,'model.json'),'utf8'));
const tick=ms=>new Promise(done=>setTimeout(done,ms));

test('stage list belongs to the shipped model: same hash, every weight inside the file, no weight copied',()=>{
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(vendor,'stages.json'))).digest('hex'),Runtime.model.stages);assert.equal(plan.model,manifest.sha256);
 assert.deepEqual(Object.keys(plan.stages),['e0','e1','e2','e3','e4','g0','g1','g2','g3','g4','g5']);assert.ok(fs.statSync(path.join(vendor,'stages.json')).size<200000);
 for(const [name,s]of Object.entries(plan.stages)){let end=0;for(const [at,to,n]of s.pack){assert.ok(at>=0&&at+n<=manifest.bytes&&to>=end&&to-end<4,name);end=to+n;}assert.equal(end,s.bytes);assert.ok(s.bytes<20e6,name+' '+s.bytes);}
 for(const [at,n]of [...Object.values(plan.linear),...Object.values(plan.noise).flat()])assert.ok(at>0&&at+n<=manifest.bytes);assert.equal(plan.linear.weight[1],4096*8192);
});
test('strips cover every row once, and inner edges always have the spare rows their neighbours need',()=>{
 for(const [name,total]of [['e0',256],['e4',128],['g3',128],['g4',256],['g5',256]]){
  const h=plan.rows[name],list=Runtime.strips(total,h,plan.pad);let row=0;
  for(const {y,from,to}of list){assert.equal(from,row);assert.ok(to>from&&y>=0&&y+h<=total&&y%2===0,name);assert.ok(y===0||from-y>=plan.pad,name);assert.ok(y+h===total||y+h-to>=plan.pad,name);row=to;}assert.equal(row,total);
 }
 const map=[Float32Array.from({length:2*4*3},(_,i)=>i),[1,2,4,3]];assert.deepEqual([...Runtime.strip(map,1,2)[0]],[3,4,5,6,7,8,15,16,17,18,19,20]);assert.deepEqual(Runtime.strip(map,1,2)[1],[1,2,2,3]);
});
test('AI workers ask Safari for the memory their model needs, not 4 GB',()=>{
 const Native=WebAssembly.Memory;try{Limit.limit(512);const m=new WebAssembly.Memory({initial:1,maximum:65536,shared:true});assert.ok(m instanceof Native&&m instanceof WebAssembly.Memory);m.grow(8191);assert.throws(()=>m.grow(1));assert.equal(new WebAssembly.Memory({initial:1}).buffer.byteLength,65536);}finally{WebAssembly.Memory=Native;}
 for(const [file,mb]of [['face-ai',512],['frame-ai',512],['inpaint',1024]]){const js=read('dist/darkroom/'+file+'-worker.js');assert.match(js,/importScripts\('ort-memory\.js'/);assert.ok(js.indexOf('RayOrtMemory?.limit('+mb+')')>0&&js.indexOf('RayOrtMemory?.limit('+mb+')')<js.indexOf('ort.wasm.min.js'),file);}
 assert.ok(read('dist/sw.js').includes("'darkroom/ort-memory.js'"));
});
test('background recognition waits while a heavy AI runs, and a pass cut short then runs again in full',async()=>{
 const photo={},runs=[];let stop=null;const run=(image,{kinds})=>{runs.push(kinds.join());return kinds.includes('hair')&&stop===null?new Promise((_,no)=>{stop=()=>no(Error('Đã dừng nhận diện.'));}):Promise.resolve({maps:{width:1,height:1,skin:[0],hair:[0],foreground:[0]},faces:[],poses:[],errors:[]});};
 const hub=Hub.createHub({run,analysisImage:async()=>({width:1,height:1}),isCurrent:p=>p===photo,backgroundDelay:1});
 const first=hub.hold();await hub.ensure(photo,['face']);await tick(15);assert.deepEqual(runs,['face'],'nothing extra starts while held');
 first();first();await tick(15);assert.equal(runs.length,2);assert.match(runs[1],/hair/);
 const second=hub.hold();stop();await tick(15);assert.equal(runs.length,2);second();await tick(15);assert.equal(runs.length,3);assert.equal(runs[2],runs[1],'the interrupted kinds are tried again');
 const js=read('dist/darkroom/face-ai.js');assert.match(js,/const release=root\.RayVision\?\.hold\?\.\(\);/);assert.match(js,/finally\{busy=false;try\{release\?\.\(\);\}catch\{\}/);
});
// Real model: about 25 s for the chain. The whole graph is not run here; docs/qa/face-ai-memory-v260.md has that comparison.
test('one face through the shipped model stays far below the old 555 MB',{skip:process.env.RAY_FACE_AI_MODEL_TEST!=='1',timeout:300000},async()=>{
 const Native=WebAssembly.Memory,made=[];function Watch(o){const m=new Native(o);made.push(m);return m;}Watch.prototype=Native.prototype;WebAssembly.Memory=Watch;
 try{
  const ort=require(path.join(ortRoot,'ort.wasm.min.js'));ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=pathToFileURL(ortRoot).href+'/';
  const box=await Runtime.openModel(pathToFileURL(vendor).href+'/',()=>{},{read:async url=>new Response(fs.readFileSync(new URL(url))),storage:null,subtle:crypto.webcrypto.subtle}),x=Float32Array.from({length:3*512*512},(_,i)=>.6*Math.sin(i%512/80)*Math.cos((i/512|0)%512/90)),said=[];
  const [y]=await Runtime.infer([x],ort,box,s=>said.push(s));assert.ok(y.every(Number.isFinite));assert.match(said.at(-1),/99%/);
  const peak=Math.max(...made.map(m=>m.buffer.byteLength))/2**20;console.log('peak MB',peak);assert.ok(peak<=128,String(peak));
 }finally{WebAssembly.Memory=Native;}
});
