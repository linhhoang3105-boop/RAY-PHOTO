/* v129: RayVision — mỗi ảnh chỉ nhận diện một lần cho mọi công cụ (tách người/da/tóc, tóc chi tiết, mặt, tư thế). */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Vision=require('../dist/darkroom/vision-hub.js'),{engine}=require('../dist/darkroom/beauty-runtime.js');
const tick=()=>new Promise(r=>setTimeout(r,0));
function fakeRun(){
 const calls=[];let fail=new Set();
 async function run(image,{kinds,prior}){calls.push({kinds:kinds.slice(),prior:prior?{maps:!!prior.maps,semantic:!!prior.semantic,faces:!!prior.faces}:null,size:[image.width,image.height]});await tick();
  const out={maps:null,semantic:null,faces:prior?.faces||[],poses:undefined,instances:[],errors:[],reasons:[],warnings:[]},n=image.width*image.height;
  if(prior?.maps)out.maps=prior.maps;
  for(const k of kinds){if(fail.has(k)){out.errors.push(k);out.reasons.push(k+': failed');continue;}
   if(k==='segment'){out.maps={width:image.width,height:image.height,skin:new Uint8Array(n).fill(10),hair:new Uint8Array(n).fill(20),foreground:new Uint8Array(n).fill(255)};out.semantic={skin:new Uint8Array(n),hair:new Uint8Array(n),other:new Uint8Array(n)};}
   if(k==='hair'&&out.maps){out.maps={...out.maps,hair:new Uint8Array(n).fill(99)};out.warnings.push('hair note');}
   if(k==='face')out.faces=[[{x:.5,y:.3}]];
   if(k==='pose'){out.poses=[[{x:.5,y:.6}]];out.instances=[{landmarks:[{x:.5,y:.6}],width:2,height:2,data:new Uint8Array(4).fill(255)}];}
  }
  return out;}
 return{run,calls,fail:k=>fail.add(k),heal:()=>fail.clear()};
}
function hub(f,extra={}){return Vision.createHub({run:f.run,analysisImage:async(photo,size)=>size?{...size}:{width:4,height:3},setTimer:fn=>Promise.resolve().then(fn),...extra});}

test('one photo is recognized once: requested kinds first, the rest in the background, later tools reuse everything',async()=>{
 const f=fakeRun(),h=hub(f),photo={id:1};
 const body=await h.ensure(photo,['segment','face','pose']);assert.deepEqual(f.calls[0].kinds,['segment','face','pose']);assert.equal(body.cached,true);assert.equal(body.poses.length,1);
 for(let i=0;i<5&&f.calls.length<2;i++)await tick();await h.ensure(photo,['segment','face']);
 assert.equal(f.calls.length,2,'one background pass for the remaining hair');assert.deepEqual(f.calls[1].kinds,['hair']);assert.deepEqual(f.calls[1].prior,{maps:true,semantic:true,faces:true},'hair reuses maps, semantics and faces');
 const makeup=await h.ensure(photo,['segment','hair','face','pose']),composer=await h.ensure(photo,['segment','face']);
 assert.equal(f.calls.length,2,'Makeup and AI Composer start no new recognition');assert.equal(makeup.maps.hair[0],99);assert.deepEqual(makeup.warnings,['hair note']);assert.deepEqual(composer.warnings,[],'hair notes only for hair requests');
 assert.deepEqual(h.stats.kinds,{segment:1,hair:1,face:1,pose:1});
 makeup.maps.skin[0]=200;assert.equal((await h.ensure(photo,['segment'])).maps.skin[0],10,'callers receive copies');
 await h.ensure({id:2},['face']);assert.equal(f.calls.at(-1).kinds[0],'face','another photo has its own recognition');
});

test('concurrent tools share one pass, failures are not retried until an explicit rescan, and Lab faces are reused',async()=>{
 const f=fakeRun(),h=hub(f,{setTimer:()=>{}}),photo={};
 const [a,b]=await Promise.all([h.ensure(photo,['segment','face']),h.ensure(photo,['segment','face'])]);assert.equal(f.calls.length,1);assert.deepEqual(a.faces,b.faces);
 f.fail('pose');const first=await h.ensure(photo,['pose']);assert.deepEqual(first.errors,['pose']);assert.equal(f.calls.length,2);
 await h.ensure(photo,['pose']);assert.equal(f.calls.length,2,'a failed kind is not silently retried by every tool');
 f.heal();const again=await h.ensure(photo,['pose'],{retry:true});assert.deepEqual(again.errors,[]);assert.deepEqual(f.calls.at(-1).kinds,['pose']);
 const lab={};assert.equal(h.offerFaces(lab,[[{x:.4,y:.4,z:0}]]),true);await h.ensure(lab,['segment','face']);assert.deepEqual(f.calls.at(-1).kinds,['segment'],'faces offered by Makeup Lab are not detected again');assert.equal(h.offerFaces(lab,[[{x:.1,y:.1}]]),false);
 assert.equal(h.peek({}),null);assert.ok(h.has(lab,'face'));
});

test('body results split the shared person map by pose, and Composer maps are resampled to its size',()=>{
 const W=8,H=4,foreground=new Uint8Array(W*H).fill(200);const out={maps:{width:W,height:H,skin:new Uint8Array(W*H),hair:new Uint8Array(W*H),foreground},poses:[[{x:.1,y:.5}],[{x:.9,y:.5}]],faces:[[{x:.5,y:.2}]],errors:[],reasons:[]};
 const body=Vision.bodyResult(out);assert.equal(body.masks.length,2);assert.equal(body.masks[0].foreground[0],255);assert.equal(body.masks[0].foreground[W-1],0);assert.equal(body.masks[1].foreground[W-1],255);assert.equal(body.faces.length,1);
 const small=Vision.resampleMaps({width:1024,height:512,skin:new Uint8Array(1024*512).fill(7),hair:new Uint8Array(1024*512),foreground:new Uint8Array(1024*512)},512);assert.deepEqual([small.width,small.height],[512,256]);assert.equal(small.skin[100],7);
 const failed=Vision.bodyResult({maps:null,poses:[],faces:[],errors:['pose'],reasons:['pose: x']});assert.deepEqual(failed.errors,['pose']);assert.equal(failed.errorDetails.pose,'pose: x');
});

test('the real recognition engine skips models whose results are supplied and still refines hair from them',async()=>{
 const active=new Set(),events=[];
 const make=kind=>{assert.equal(active.size,0,'one model at a time');active.add(kind);events.push('open:'+kind);return{close(){active.delete(kind);events.push('close:'+kind);},
  detect(){return kind==='face'?{faceLandmarks:[[{x:.2,y:.3}]]}:{landmarks:[[{x:.4,y:.5}]],close(){}};},
  segment(){const values=kind==='hair'?[[1,0],[0,1]]:[[0,0],[0,1],[1,0],[0,0],[0,0],[0,0]];return{confidenceMasks:values.map(a=>({width:2,height:1,getAsFloat32Array:()=>Float32Array.from(a)})),close(){}};},getLabels(){return kind==='hair'?['background','hair']:[];}};};
 const api={FilesetResolver:{forVisionTasks:async()=>({})},ImageSegmenter:{createFromOptions:async(files,o)=>make(new TextDecoder().decode(o.baseOptions.modelAssetBuffer)==='hair'?'hair':'segment')},FaceLandmarker:{createFromOptions:async()=>make('face')},PoseLandmarker:{createFromOptions:async()=>make('pose')}};
 const assets={roots:['x'],segment:'data:application/octet-stream,segment',face:'data:application/octet-stream,face',pose:'data:application/octet-stream,pose',hair:'data:application/octet-stream,hair'};
 const first=await (await engine({...assets,kinds:['segment','face','pose'],poseAlways:true},async()=>api)).detect({},()=>{});
 assert.deepEqual(events.splice(0),['open:segment','close:segment','open:face','close:face','open:pose','close:pose']);assert.equal(first.poses.length,1,'pose runs for a single person when asked');assert.ok(first.semantic,'semantics are returned for reuse');
 const rest=await (await engine({...assets,kinds:['hair'],prior:{maps:first.maps,semantic:first.semantic,faces:first.faces}},async()=>api)).detect({},()=>{});
 assert.deepEqual(events,['open:hair','close:hair'],'only the missing hair model opens');assert.equal(rest.faces.length,1);assert.deepEqual(Array.from(rest.maps.skin),Array.from(first.maps.skin));
 const onlyPose=await (await engine({...assets,kinds:['pose'],poseAlways:true},async()=>api)).detect({},()=>{});assert.equal(onlyPose.poses.length,1,'poses survive without a person map');
});
