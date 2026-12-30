/* "Làm nét mặt AI" (v160, v161 layer version 2): alignment, detail map, layer wiring, verified model download. Synthetic data only. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{webcrypto}=crypto,{pathToFileURL}=require('node:url');
const Core=require('../dist/darkroom/face-ai-core.js'),Runtime=require('../dist/darkroom/face-ai-runtime.js'),Layers=require('../dist/darkroom/effect-layers.js'),Scope=require('../dist/darkroom/adjust-scope-core.js');
const root=path.join(__dirname,'..'),vendor=path.join(root,'dist/vendor/face-ai'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const S=Core.SIZE,N=S*S;
// The v160 core, frozen: layers saved as version 1 must keep rendering exactly as they did.
const Old=require('./fixtures/legacy/face-ai-core-v160.js');

// Face Mesh-like landmarks (478 points, normalized) for a face whose aligned frame maps to the source by t.
function landmarks(t,W,H,{iris=true}={}){
 const at=(u,v)=>{const [x,y]=Core.inverse(t,u,v);return{x:x/W,y:y/H};},pts=Array.from({length:iris?478:468},()=>at(256,300));
 const [le,re,nose,lm,rm]=Core.TEMPLATE;if(iris){pts[468]=at(...le);pts[473]=at(...re);}
 for(const i of [33,133,160,159,158,144,145,153])pts[i]=at(...le);for(const i of [362,263,387,386,385,373,374,380])pts[i]=at(...re);
 pts[1]=at(...nose);pts[61]=at(...lm);pts[291]=at(...rm);
 Core.OVAL.forEach((index,k)=>{const a=2*Math.PI*k/Core.OVAL.length-Math.PI/2;pts[index]=at(256+150*Math.cos(a),290+190*Math.sin(a));});
 return pts;
}
const transform=(scale,angle,tx,ty)=>({a:scale*Math.cos(angle),b:scale*Math.sin(angle),tx,ty});
// "AI output": the input plus crisp eye/mouth strokes; input: the same face without them.
function synthetic(){
 const input=new Float32Array(3*N),output=new Float32Array(3*N);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const j=y*S+x,r=Math.hypot((x-256)/150,(y-290)/190),skin=r<1?.15:-.5;let ink=0;
  for(const [cx,cy]of [Core.TEMPLATE[0],Core.TEMPLATE[1]])if(Math.hypot((x-cx)/22,(y-cy)/9)<1)ink=.55;if(Math.abs(y-372)<4&&Math.abs(x-256)<54)ink=.45;
  for(let c=0;c<3;c++){input[c*N+j]=skin;output[c*N+j]=skin-ink;}}
 return{input,output};
}
let made=0; // Ids are unique in the app, and the decoded maps are kept by id.
function descriptor(W,H,t,version=Core.VERSION,boost=1.5){
 const plan=Core.plan(landmarks(t,W,H),W,H),{input,output}=synthetic(),d=Core.detail(output,input,plan,Core.SIGMAS[version]);
 return{plan,d,desc:{version,model:Core.MODEL,id:'test-'+W+'x'+H+'-'+(++made),source:{width:W,height:H},faces:[{t:[plan.t.a,plan.t.b,plan.t.tx,plan.t.ty],n:d.n,q:d.q,weight:plan.weight,...(version===3?{boost}:{}),oval:plan.oval,map:Core.toBase64(d.map)}]}};
}
const flat=(W,H,v=96)=>({width:W,height:H,data:new Uint8ClampedArray(W*H*4).fill(v)});

test('alignment recovers the five-point similarity from iris or eye contours, without mirroring',()=>{
 const W=1206,H=1608,t=transform(2.1,.21,-1100,-1240);
 for(const iris of [true,false]){
  const plan=Core.plan(landmarks(t,W,H,{iris}),W,H);
  assert.ok(Math.abs(plan.t.a-t.a)<1e-6&&Math.abs(plan.t.b-t.b)<1e-6&&Math.abs(plan.t.tx-t.tx)<1e-3&&Math.abs(plan.t.ty-t.ty)<1e-3,JSON.stringify(plan.t));
  assert.ok(plan.fit<1e-3);assert.ok(Math.abs(plan.square-S/2.1)<1e-6);assert.equal(plan.n,244);assert.equal(plan.weight,1);
 }
 const [x,y]=Core.inverse(t,...Core.forward(t,321.5,77.25));assert.ok(Math.abs(x-321.5)<1e-9&&Math.abs(y-77.25)<1e-9);
 // A large, already-sharp face fades out; a huge one is skipped.
 assert.ok(Core.plan(landmarks(transform(.5,0,0,0),4000,4000),4000,4000).weight<.5);assert.equal(Core.plan(landmarks(transform(.4,0,0,0),4000,4000),4000,4000).weight,0);
 assert.throws(()=>Core.plan(landmarks(t,W,H).slice(0,400),W,H));
 const broken=landmarks(t,W,H);broken[1]={x:NaN,y:.5};assert.throws(()=>Core.plan(broken,W,H));
});
test('exposure gain brightens dark faces toward mid-grey and leaves bright faces nearly alone',()=>{
 const plan=Core.plan(landmarks(transform(2,0,-900,-1000),1206,1608),1206,1608),dark=new Uint8ClampedArray(N*4).fill(30),mid=new Uint8ClampedArray(N*4).fill(128),bright=new Uint8ClampedArray(N*4).fill(235);
 const g=Core.gain(dark,plan.oval);assert.ok(g>15&&g<=24,String(g));assert.ok(Math.abs(Core.gain(mid,plan.oval)-1)<.05);assert.equal(Core.gain(bright,plan.oval),.7,'bright faces are only toned down a little');
 const tensor=Core.tensor(dark,g);assert.equal(tensor.length,3*N);assert.ok(tensor.every(v=>v>=-1&&v<=1));assert.ok(Math.abs(tensor[N*1+N/2])<.08,'dark face lifted to about mid-grey');
});
test('detail map keeps only fine luminance structure and reports coarse agreement',()=>{
 const {input,output}=synthetic(),plan=Core.plan(landmarks(transform(2.1,0,-1100,-1240),1206,1608),1206,1608),d=Core.detail(output,input,plan);
 assert.equal(d.n,244);assert.equal(d.map.length,244*244);assert.ok(d.corr>.9,String(d.corr));assert.ok(d.q>0&&d.q<=.1);
 const eye=Core.TEMPLATE[0],k=d.n/S,at=(u,v)=>d.map[Math.round(v*k)*d.n+Math.round(u*k)]*d.q;
 assert.ok(at(...eye)<-.2,'eye stroke is a dark detail');assert.ok(Math.abs(at(256,200))<.1,'flat forehead carries no detail');
 // A face crop that does not match the input (misaligned) scores low.
 const shifted=new Float32Array(3*N);for(let c=0;c<3;c++)for(let y=0;y<S;y++)for(let x=0;x<S;x++)shifted[c*N+y*S+x]=output[c*N+y*S+Math.min(S-1,x+170)];
 assert.ok(Core.detail(shifted,input,plan).corr<.5);
 assert.throws(()=>Core.detail(new Float32Array(10),input,plan));
});
test('base64 maps round-trip at every padding length and reject damage',()=>{
 for(const length of [1,2,3,4,95,96*96,244*244]){const bytes=Int8Array.from({length},(_,i)=>((i*37)%255)-127),text=Core.toBase64(bytes);assert.deepEqual(Core.fromBase64(text,length),bytes);}
 assert.throws(()=>Core.fromBase64('AAA',3));assert.throws(()=>Core.fromBase64('A*AA',3));assert.throws(()=>Core.fromBase64(null,3));
});
test('descriptor validation rejects wrong versions, sizes and corrupted faces',()=>{
 const {desc}=descriptor(1206,1608,transform(2.1,.1,-1100,-1240)),face=desc.faces[0];assert.equal(Core.validate(desc).faces.length,1);
 const bad=[{...desc,version:5},{...desc,version:3,faces:[{...face,cover:Core.toBase64(new Uint8Array(Core.COVER**2))}]},{...desc,version:0},{...desc,version:4,faces:[{...face,boost:undefined}]},{...desc,faces:[{...face,boost:undefined}]},{...desc,faces:[{...face,boost:3}]},{...desc,model:'other'},{...desc,id:''},{...desc,faces:[]},{...desc,faces:Array(5).fill(face)},{...desc,source:{width:0,height:5}},
  {...desc,faces:[{...face,t:[NaN,0,0,0]}]},{...desc,faces:[{...face,n:95}]},{...desc,faces:[{...face,q:1}]},{...desc,faces:[{...face,weight:2}]},{...desc,faces:[{...face,map:face.map.slice(4)}]},{...desc,faces:[{...face,oval:face.oval.slice(1)}]},{...desc,geometry:42},{...desc,geometry:'x'.repeat(401)}];
 assert.equal(Core.validate({...desc,geometry:'1206,1608,1,0,0,1,0,0'}).faces.length,1);
 for(const value of bad)assert.throws(()=>Core.validate(value),JSON.stringify(Object.keys(value)));
 assert.equal(Core.active({rayFaceAI:desc,rayFaceAIAmount:1}),true);assert.equal(Core.active({rayFaceAI:desc,rayFaceAIAmount:0}),false);assert.equal(Core.active(Core.defaults),false);
});
const warmFrame=(W,H)=>{const f=flat(W,H);for(let i=0;i<f.data.length;i+=4){f.data[i]=150;f.data[i+1]=96;f.data[i+2]=60;}return f;};
test('version 1 and 2 layers render byte-identical; new runs make version 3',()=>{
 assert.equal(Core.VERSION,3);assert.deepEqual(Core.SIGMAS,{1:24,2:48,3:48,4:48});
 const W=1206,H=1608,t=transform(2.1,.1,-1100,-1240),{desc,d,plan}=descriptor(W,H,t,1),{input,output}=synthetic();
 assert.ok(Buffer.from(Old.detail(output,input,plan).map.buffer).equals(Buffer.from(d.map.buffer)),'v1 map unchanged');
 for(const amount of [1,.5]){const a=warmFrame(W,H),b=warmFrame(W,H);Core.render(a,desc,{amount});Old.render(b,desc,{amount});assert.ok(Buffer.from(a.data).equals(Buffer.from(b.data)),'v1 render unchanged at '+amount);}
 const v2=descriptor(W,H,t,2).desc,v3=descriptor(W,H,t).desc;assert.equal(v2.version,2);assert.equal(v3.version,3);assert.throws(()=>Old.validate(v2),'v160 never reads a v2 layer as v1');
 // Fingerprint of a version 2 layer painted by the code of v224.
 const c=warmFrame(W,H);Core.render(c,v2,{amount:1});assert.equal(require('node:crypto').createHash('sha256').update(c.data).digest('hex').slice(0,16),'99a26fb8ef527532','v2 render unchanged');
 assert.throws(()=>Core.detail(output,input,plan,30));
});
test('version 2 adds clearer eyes and mouth but keeps a lit face as bright as RAY made it',()=>{
 const W=1206,H=1608,t=transform(2.1,.1,-1100,-1240),v1=descriptor(W,H,t,1),v2=descriptor(W,H,t,2),plan=v2.plan;
 // RAY's light: the face lit well above its dark cap and hair.
 const lit=()=>{const f=flat(W,H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const [u,v]=Core.forward(plan.t,x+.5,y+.5),inside=Math.hypot((u-256)/150,(v-290)/190)<1,i=(y*W+x)*4;f.data.set(inside?[170,120,92]:[30,28,26],i);}return f;};
 const base=lit(),a=lit(),b=lit();Core.render(a,v1.desc,{amount:1});Core.render(b,v2.desc,{amount:1});
 const Yl=(d,i)=>.2126*(d[i]/255)**2.2+.7152*(d[i+1]/255)**2.2+.0722*(d[i+2]/255)**2.2;
 const cheeks=(out)=>{let sum=0,n=0;for(const [u0,v0]of [[190,330],[322,330],[256,250]])for(let dv=-14;dv<=14;dv+=2)for(let du=-14;du<=14;du+=2){const [x,y]=Core.inverse(plan.t,u0+du,v0+dv),i=(Math.round(y)*W+Math.round(x))*4;sum+=Math.log2(Yl(out.data,i)/Yl(base.data,i));n++;}return sum/n;};
 assert.ok(Math.abs(cheeks(b))<.08,'cheeks and forehead keep their light in v2: '+cheeks(b));
 const [ex,ey]=Core.inverse(plan.t,...Core.TEMPLATE[0]),eye=(Math.round(ey)*W+Math.round(ex))*4;
 assert.ok(b.data[eye+1]<a.data[eye+1]-8,'the eye reads darker (clearer) in v2: '+b.data[eye+1]+' vs '+a.data[eye+1]);
 const [mx,my]=Core.inverse(plan.t,256,372),mouth=(Math.round(my)*W+Math.round(mx))*4;assert.ok(b.data[mouth+1]<base.data[mouth+1]-20,'mouth line appears');
});
test('render changes only the face, keeps colour ratios, and matches between preview and full size',()=>{
 const W=1206,H=1608,{desc,plan}=descriptor(W,H,transform(2.1,.1,-1100,-1240));
 const none=flat(W,H,90);assert.equal(Core.render(none,desc,{amount:0}),0);assert.ok(none.data.every(v=>v===90));
 const warm=flat(W,H);for(let i=0;i<warm.data.length;i+=4){warm.data[i]=150;warm.data[i+1]=96;warm.data[i+2]=60;warm.data[i+3]=255;}
 const before=warm.data.slice(),changed=Core.render(warm,desc,{amount:1});assert.ok(changed>1000,String(changed));
 const [box]=Core.regions(desc,W,H);let outside=0,ratio=0,count=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(warm.data[i]===before[i]&&warm.data[i+1]===before[i+1]&&warm.data[i+2]===before[i+2])continue;if(x<box.x||y<box.y||x>=box.x+box.width||y>=box.y+box.height)outside++;else{ratio+=Math.abs(warm.data[i]/Math.max(1,warm.data[i+2])-150/60);count++;}}
 assert.equal(outside,0,'nothing outside the face box changes');assert.ok(ratio/count<.25,'luminance-only change keeps the warm colour');
 const [ex,ey]=Core.inverse(plan.t,...Core.TEMPLATE[0]),eye=(Math.round(ey)*W+Math.round(ex))*4;assert.ok(warm.data[eye+1]<before[eye+1]-20,'eye detail appears');
 // Region render (as the adapter does with getImageData of the face box) equals the whole-frame render there.
 const piece={width:box.width,height:box.height,data:new Uint8ClampedArray(box.width*box.height*4)};for(let y=0;y<box.height;y++)piece.data.set(before.subarray(((box.y+y)*W+box.x)*4,((box.y+y)*W+box.x+box.width)*4),y*box.width*4);
 Core.render(piece,desc,{amount:1,frameWidth:W,frameHeight:H,x0:box.x,y0:box.y});let diff=0;for(let y=0;y<box.height;y++)for(let x=0;x<box.width;x++)for(let c=0;c<3;c++)diff=Math.max(diff,Math.abs(piece.data[(y*box.width+x)*4+c]-warm.data[((box.y+y)*W+box.x+x)*4+c]));
 assert.equal(diff,0);
 // Half-size preview: same picture, scaled.
 const half=flat(W/2,H/2);for(let i=0;i<half.data.length;i+=4){half.data[i]=150;half.data[i+1]=96;half.data[i+2]=60;}Core.render(half,desc,{amount:1});
 let sum=0,n=0;for(let y=Math.round(ey/2)-12;y<Math.round(ey/2)+12;y++)for(let x=Math.round(ex/2)-30;x<Math.round(ex/2)+30;x++){let full=0;for(const [dx,dy]of [[0,0],[1,0],[0,1],[1,1]])full+=warm.data[((2*y+dy)*W+2*x+dx)*4+1]/4;sum+=Math.abs(full-half.data[(y*(W/2)+x)*4+1]);n++;}
 assert.ok(sum/n<6,'preview/full mean difference '+(sum/n).toFixed(2));
 // Different aspect (e.g. a crop): the layer stays inert instead of drawing in the wrong place.
 const cropped=flat(W,W,90);assert.equal(Core.regions(desc,W,W),null);assert.equal(Core.render(cropped,desc,{amount:1}),0);
 // Half strength sits between.
 const mid=flat(W,H);for(let i=0;i<mid.data.length;i+=4){mid.data[i]=150;mid.data[i+1]=96;mid.data[i+2]=60;}Core.render(mid,desc,{amount:.5});assert.ok(mid.data[eye+1]<before[eye+1]&&mid.data[eye+1]>warm.data[eye+1]);
});
test('face AI is a separate, removable layer: active, cleared, bounded and scoped like other layers',()=>{
 const {desc}=descriptor(800,800,transform(3,0,-600,-500));
 assert.equal(Layers.active({rayFaceAI:desc,rayFaceAIAmount:1}),true);assert.equal(Layers.active({rayFaceAI:desc,rayFaceAIAmount:0}),false);assert.equal(Layers.active({rayFaceAI:null}),false);
 const cleared=Layers.cleared({rayFaceAI:desc,rayFaceAIAmount:.4,temp:.2});assert.equal(cleared.rayFaceAI,null);assert.equal(cleared.rayFaceAIAmount,1);assert.equal(cleared.temp,0);
 assert.deepEqual(Layers.cleared({temp:.2}).rayFaceAI,undefined,'legacy states gain no new keys');
 assert.deepEqual(Layers.valueLimits.rayFaceAIAmount,[0,1]);
 const layers=[{id:'f',p:{rayFaceAI:desc,rayFaceAIAmount:1}}];assert.equal(Layers.withValues(layers,'f',{rayFaceAIAmount:.5})[0].p.rayFaceAIAmount,.5);assert.throws(()=>Layers.withValues(layers,'f',{rayFaceAIAmount:1.5}));
 assert.equal(Scope.neutral({rayFaceAI:desc,rayFaceAIAmount:.5}).rayFaceAI,null);assert.equal(Scope.pointwise({...Scope.defaults,rayFaceAI:desc}),false);assert.equal(Scope.pointwise({...Scope.defaults}),true);
});
test('shipped model chunks match the manifest, the runtime constants and the licence notice',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(vendor,'model.json'),'utf8'));
 assert.equal(manifest.id,Runtime.model.id);assert.equal(manifest.bytes,Runtime.model.bytes);assert.equal(manifest.sha256,Runtime.model.sha256);assert.equal(manifest.chunks.length,Runtime.model.chunks);assert.equal(Core.MODEL,Runtime.model.id);
 const whole=crypto.createHash('sha256');let total=0;
 for(const chunk of manifest.chunks){const data=fs.readFileSync(path.join(vendor,chunk.file));assert.equal(data.length,chunk.bytes,chunk.file);assert.equal(crypto.createHash('sha256').update(data).digest('hex'),chunk.sha256,chunk.file);assert.ok(data.length<=20*1024*1024);whole.update(data);total+=data.length;}
 assert.equal(total,Runtime.model.bytes);assert.equal(whole.digest('hex'),Runtime.model.sha256);assert.equal(Math.round(total/1e6),Runtime.model.megabytes);
 const notice=fs.readFileSync(path.join(vendor,'NOTICE.md'),'utf8');assert.match(notice,/GFPGAN/);assert.match(notice,/BY-NC-SA/);assert.match(notice,/NVIDIA/);assert.ok(fs.statSync(path.join(vendor,'GFPGAN-LICENSE.txt')).size>1000);
});
const shared=()=>{const store=new Map(),cache={match:async url=>store.has(url)?new Response(store.get(url)):undefined,put:async(url,response)=>{store.set(url,new Uint8Array(await response.arrayBuffer()));},delete:async url=>store.delete(url)};return{store,storage:{open:async()=>cache}};};
test('model download verifies every chunk, reuses the device cache and rejects tampering',async()=>{
 const base=pathToFileURL(vendor).href+'/',files=new Map(),statuses=[],names=()=>[...files.keys()].map(u=>path.basename(u));const reader=url=>{files.set(url,(files.get(url)||0)+1);return Promise.resolve(new Response(fs.readFileSync(new URL(url))));};
 const {store,storage}=shared(),whole=[[0,0,Runtime.model.bytes]],full=Buffer.concat(JSON.parse(fs.readFileSync(path.join(vendor,'model.json'),'utf8')).chunks.map(c=>fs.readFileSync(path.join(vendor,c.file))));
 assert.equal(await Runtime.cached(base,{storage,read:reader}),false);
 const box=await Runtime.openModel(base,s=>statuses.push(s),{read:reader,storage,subtle:webcrypto.subtle});assert.ok(statuses.at(-1).includes("100%"));assert.equal(store.size,Runtime.model.chunks);
 assert.equal(Buffer.compare(Buffer.from((await box.read(whole,Runtime.model.bytes)).buffer),full),0,'every weight is where the stage list expects it');
 // A piece that crosses a chunk border is put together, at its own place in the stage buffer.
 const edge=16777216,piece=await box.read([[edge-3,4,7],[10,0,2]],12);assert.deepEqual([...piece],[full[10],full[11],0,0,...full.subarray(edge-3,edge+4),0]);
 assert.equal(await Runtime.cached(base,{storage,read:reader}),true);
 files.clear();const again=[],second=await Runtime.openModel(base,v=>again.push(v),{read:reader,storage,subtle:webcrypto.subtle});await second.read([[5,0,10]],10);assert.deepEqual(again,['Đang đọc AI làm nét mặt đã lưu trên máy…']);assert.deepEqual(names(),['model.json','stages.json'],'second run reads weights from the device cache');
 // A damaged cached chunk is dropped and fetched again on first use; a damaged download is refused.
 const third=[...store.keys()][2];store.get(third)[100]^=1;files.clear();const healed=await Runtime.openModel(base,()=>{},{read:reader,storage,subtle:webcrypto.subtle});assert.equal(files.get(third),undefined);
 assert.deepEqual([...await healed.read([[2*edge+98,0,5]],5)],[...full.subarray(2*edge+98,2*edge+103)]);assert.equal(files.get(third),1);
 const evil=url=>/-03\.bin$/.test(url)?Promise.resolve(new Response(new Uint8Array(16777216))):reader(url);
 await assert.rejects(Runtime.openModel(base,()=>{},{read:evil,storage:null,subtle:webcrypto.subtle}),/lỗi|đủ/);
 for(const bad of [/model\.json$/,/stages\.json$/]){const wrong=url=>bad.test(url)?Promise.resolve(new Response(JSON.stringify({id:'x'}))):reader(url);await assert.rejects(Runtime.openModel(base,()=>{},{read:wrong,storage:null,subtle:webcrypto.subtle}),/phiên bản/);}
 // No device cache (private tab): the ranges stay in memory and nothing is downloaded twice.
 files.clear();const loose=await Runtime.openModel(base,()=>{},{read:reader,storage:null,subtle:webcrypto.subtle});await loose.read([[0,0,4]],4);loose.rest();await loose.read([[3*edge,0,4],[0,4,4]],8);assert.ok([...files.values()].every(n=>n===1));
});
test('the page loads face AI after AI Composer, the worker stays offline-ready and model chunks bypass the app cache',()=>{
 const html=read('dist/darkroom/index.html'),template=read('source/editor/index.template.html'),sw=read('dist/sw.js'),map=JSON.parse(read('source/module-map.json'));
 for(const text of [html,template]){const at=name=>text.indexOf('<script src="'+name+'"></script>');assert.ok(at('ai-composer-ui.js')>0&&at('ai-composer-ui.js')<at('face-ai-core.js')&&at('face-ai-core.js')<at('face-ai-runtime.js')&&at('face-ai-runtime.js')<at('face-ai.js'));}
 for(const file of ['darkroom/face-ai-core.js','darkroom/face-ai-runtime.js','darkroom/face-ai-worker.js','darkroom/face-ai.js','darkroom/ort-memory.js','vendor/face-ai/model.json','vendor/face-ai/stages.json'])assert.ok(sw.includes("'"+file+"'"),file);
 assert.ok(!/gfpgan-1\.4-int8w-0\d\.bin'/.test(sw),'chunks are not precached');assert.ok(sw.includes('/\\/vendor\\/face-ai\\/gfpgan-1\\.4-int8w-\\d{2}\\.bin$/'));
 assert.match(sw,/const CACHE='ray-photo-\d+-v(1(6[1-9]|[7-9]\d)|[2-9]\d\d)-[a-z-]+'/);assert.match(read('dist/index.html'),/name="ray-build" content="\d+-v(1(6[1-9]|[7-9]\d)|[2-9]\d\d)-[a-z-]+"/);
 const worker=read('dist/darkroom/face-ai-worker.js');assert.match(worker,/numThreads=1/);assert.match(worker,/self\.close\(\)/);assert.ok(!/fetch\(\s*['"]https?:/.test(worker+read('dist/darkroom/face-ai.js')),'no remote endpoints');
 assert.ok(map.modules.some(m=>m.id==='face-ai'&&m.sourceFiles.includes('dist/darkroom/face-ai.js')));
});
test('the shipped GFPGAN model restores a synthetic face on WASM',{skip:process.env.RAY_FACE_AI_MODEL_TEST!=='1',timeout:300000},async()=>{
 const ortRoot=path.join(root,'dist/vendor/inpaint/'),ort=require(path.join(ortRoot,'ort.wasm.min.js'));ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths=pathToFileURL(ortRoot).href;
 const box=await Runtime.openModel(pathToFileURL(vendor).href+'/',()=>{},{read:async url=>new Response(fs.readFileSync(new URL(url))),storage:shared().storage,subtle:webcrypto.subtle}),{input}=synthetic(),statuses=[],start=performance.now();
 const [output]=await Runtime.infer([input],ort,box,s=>statuses.push(s));assert.equal(output.length,3*N);assert.ok(output.every(Number.isFinite));
 const plan=Core.plan(landmarks(transform(2,0,-900,-1000),1206,1608),1206,1608),d=Core.detail(output,input,plan);assert.ok(d.corr>.3,String(d.corr));
 console.log(JSON.stringify({ms:Math.round(performance.now()-start),corr:+d.corr.toFixed(3),q:d.q,statuses}));
});

test('v164: before the model runs the page frees shared recognition and caches, and retries once on low memory',()=>{
 const js=read('dist/darkroom/face-ai.js');
 // One MediaPipe face engine serves both the small/dark-face completion and the zoomed refine, closed before the model runs.
 assert.match(js,/createEngine:borrowed/);assert.match(js,/refine\(image,faces,borrowed\)/);assert.match(js,/finally\{await engine\.close\(\);\}/);
 assert.equal((js.match(/createFaceEngine\(\{numFaces:/g)||[]).length,1,'only one engine is created per run');
 // The shared recognition worker keeps MediaPipe models warm for 30 s: it is stopped, rebuildable caches are dropped.
 assert.match(js,/async function freeMemory\(wait\)\{\s*try\{root\.RayVision\?\.stop\?\.\(\);\}catch\{\}\s*try\{root\.RayLayers\?\.invalidate\?\.\(\);\}catch\{\}/);
 assert.match(js,/runWithRetry\(image,chosen\)/);assert.match(js,/if\(!lowMemory\(error\)\|\|source!==image\)throw error;/);
 assert.match(js,/tải lại trang RAY \(ảnh và lớp tự mở lại\)/);
 // Each attempt crops fresh pixels: the previous attempt's buffers were transferred to its worker.
 assert.match(js,/const prepare=async\(\)=>\{const lit=await litCopy\(image\);try\{for\(const face of chosen\)\{face\.rgba=crop\(image,face,lit\)/);
 assert.match(js,/const faces=await prepare\(\);await freeMemory\(250\);/);assert.match(js,/return await runWorker\(await prepare\(\)\);/);
 // v208: the brightened copy (at most 2.6 MP) is released before the model starts.
 assert.match(js,/finally\{if\(lit\)lit\.canvas\.width=lit\.canvas\.height=0;\}/);
});
test('v176 one tap: a rescue style on a measured soft face runs face AI once per photo, still behind the download consent, and can be switched off',()=>{
 const js=read('dist/darkroom/face-ai.js');
 // Only after a Cứu sáng style composed, only with a measured face whose blur score is at least .4.
 assert.match(js,/const AUTO='ray-face-ai-auto-v1',SOFT=\.4;/);assert.match(js,/lr\.measurements\.length>0&&\(\(Number\(lr\.scores\?\.trueBlur\)\|\|0\)>=SOFT\|\|focusSoft\(lr\)\|\|movedFace\(lr\)\)/);
 // v179: a face the focus measure reads out of focus (need × confidence ≥ .4) also triggers it, with any Composer style.
 assert.match(js,/function focusSoft\(lr\)\{const f=lr\?\.focus;return !!f&&\(Number\(f\.need\)\|\|0\)\*\(Number\(f\.confidence\)\|\|0\)>=SOFT;\}/);
 assert.match(js,/!\(\/\^recovery-\/\.test\(String\(s\.style\|\|''\)\)\|\|focusSoft\(s\.analysis\?\.lightRecovery\)\|\|movedFace\(s\.analysis\?\.lightRecovery\)\)\|\|autoDone===image\)return;/);
 // v225: the face part needs a soft face, no face layer yet and no refusal; a photo blurred all over is sharpened even without a face.
 assert.match(js,/const face=FACE&&!autoDeclined&&softFace\(s\)&&!current\(\);if\(!face&&!root\.RayFrameAI\?\.wanted\?\.\(image\)\)return;\s*autoDone=image;await run\(\{auto:true,face\}\);/);
 // Hooked after a successful compose; the consent dialog is not skipped, and a refusal is remembered for the session.
 assert.match(js,/const done=await compose\.apply\(this,args\);if\(done\)setTimeout/);assert.match(js,/if\(face&&!await consent\(\)\)\{face=false;if\(auto\)\{autoDeclined=true;/);
 // The user can switch it off (stored on the device); the inserted layer hands Composer back at once.
 assert.match(js,/autoBox\.id='rayFaceAIAuto'/);assert.match(js,/localStorage\.setItem\(AUTO,autoBox\.checked\?'1':'0'\)/);assert.match(js,/function autoOn\(\)\{try\{return localStorage\.getItem\(AUTO\)!=='0';\}catch\{return true;\}\}/);
 assert.match(js,/controller\?\.sync\?\.\('Đã áp dụng và làm nét mặt AI\./);
});
test('v213: bấm khi AI Composer còn chạy thì tự đợi rồi làm tiếp, không để lại dòng nhắn cũ',async()=>{
 const js=read('dist/darkroom/face-ai.js');assert.doesNotMatch(js,/rồi bấm lại\.'\);return;/);
 assert.match(js,/if\(busy\|\|waiting\)return;/);assert.match(js,/if\(!await turn\(image\)\|\|busy\)return;/);
 const body=js.slice(js.indexOf(' const others=()=>'),js.indexOf(" // scope (v245, nút Chữa rung)")),said=[],photo={},root={RayAIComposer:{busy:true}},box={hint:{asked:true}};
 const make=(getSource)=>Function('root','say','sync','hint','photoNow','let waiting=false;'+body.replaceAll("typeof source!=='undefined'?source:null",'photoNow()')+'return{turn,get waiting(){return waiting;}};')(root,t=>said.push(t),()=>{},box.hint,getSource);
 const a=make(()=>photo),job=a.turn(photo);assert.equal(a.waiting,true);assert.match(said.at(-1),/tự làm tiếp/);setTimeout(()=>{root.RayAIComposer.busy=false;},60);assert.equal(await job,true);assert.equal(a.waiting,false);
 root.RayAIComposer.busy=true;const b=make(()=>({}));assert.equal(await b.turn(photo),false);assert.equal(said.at(-1),'');assert.equal(box.hint.asked,false);
 const c=make(()=>photo);assert.equal(await c.turn(photo,1),false);assert.equal(said.at(-1),'');
});
test('v225: a lit face is not pushed into hard white patches, a face in the dark still gets the full detail',()=>{
 assert.ok(Core.boostFor(1)>=1.15&&Core.boostFor(1)<1.25&&Core.boostFor(4)===1.5&&Core.boostFor(NaN)===Core.boostFor(1));
 for(let L=-6;L<=0;L+=.25){let last=-99;for(let to=L;to<=1.5;to+=.125){const v=Core.shoulder?Core.shoulder(L,to):to;assert.ok(v>=last-1e-9);last=v;}}
 const W=1206,H=1608,t=transform(2.1,.1,-1100,-1240),bright=()=>{const f=flat(W,H);for(let i=0;i<f.data.length;i+=4){f.data[i]=232;f.data[i+1]=205;f.data[i+2]=188;f.data[i+3]=255;}return f;},made=v=>{const d=descriptor(W,H,t,v,1.2).desc,map=Core.fromBase64(d.faces[0].map,d.faces[0].n**2);for(let i=0;i<map.length;i++)map[i]=Math.abs(map[i]);d.faces[0].map=Core.toBase64(map);return d;};
 const hot=f=>{let n=0;for(let i=0;i<f.data.length;i+=4)if(f.data[i+1]>=250)n++;return n;},a=bright(),b=bright();Core.render(a,made(2),{amount:1});Core.render(b,made(3),{amount:1});assert.ok(hot(a)>100,'v2 burns '+hot(a));assert.equal(hot(b),0,'v3 keeps tone');
});
test('v225: a new face layer follows the photo when it is cropped, mirrored or turned; older ones do not',()=>{
 const W=1206,H=1608,t=transform(2.1,.1,-1100,-1240),{desc}=descriptor(W,H,t),made={width:W,height:H,matrix:[1,0,0,1,0,0]},[box]=Core.regions(desc,W,H);
 const crop=Core.regions(Core.moved(desc,made,{width:800,height:900,matrix:[1,0,0,1,-300,-400]}),800,900)[0];assert.ok(Math.abs(crop.x-(box.x-300))<=2&&Math.abs(crop.y-(box.y-400))<=2&&Math.abs(crop.width-box.width)<=2);
 const flip=Core.regions(Core.moved(desc,made,{width:W,height:H,matrix:[-1,0,0,1,W,0]}),W,H)[0];assert.ok(Math.abs(flip.x-(W-box.x-box.width))<=2&&Math.abs(flip.y-box.y)<=2);
 const turn=Core.regions(Core.moved(desc,made,{width:H,height:W,matrix:[0,1,-1,0,H,0]}),H,W)[0];assert.ok(Math.abs(turn.x-(H-box.y-box.height))<=2&&Math.abs(turn.y-box.x)<=2);
 assert.equal(Core.moved(descriptor(W,H,t,2).desc,made,made),null);
 const a=warmFrame(W,H),b=warmFrame(W,H);Core.render(a,desc,{amount:1});Core.render(b,Core.moved(desc,made,{width:W,height:H,matrix:[-1,0,0,1,W,0]}),{amount:1});let worst=0;for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3)worst=Math.max(worst,Math.abs(a.data[(y*W+x)*4+1]-b.data[(y*W+W-1-x)*4+1]));assert.ok(worst<=6,'mirror image '+worst);
});
