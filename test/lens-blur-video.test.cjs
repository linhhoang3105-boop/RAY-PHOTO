'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const Core=require('../dist/darkroom/lens-blur-core.js'),GL=require('../dist/darkroom/lens-blur-gl.js'),Quick=require('../dist/darkroom/person-quick.js'),Shaft=require('../dist/darkroom/sun-shaft-core.js');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),wait=()=>new Promise(r=>setTimeout(r,0));
const rect=(d,w,x0,y0,x1,y1,v=255)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)d[y*w+x]=v;return d;};
// A small figure far away in a 600×400 frame, its right hand reaching out past the body map; flowers in that hand.
function far(){
 const W=600,H=400,fg=rect(new Uint8Array(W*H),W,270,150,310,290),joint=(x,y,v=.9)=>({x:x/W,y:y/H,visibility:v}),pose=Array.from({length:33},()=>joint(290,200));
 pose[0]=joint(290,160);pose[11]=joint(300,180);pose[12]=joint(280,180);pose[13]=joint(306,200);pose[14]=joint(276,200);pose[23]=joint(300,225);pose[24]=joint(280,225);pose[25]=joint(300,255);pose[26]=joint(280,255);pose[15]=joint(318,212);pose[19]=joint(324,208);pose[16]=joint(290,220);pose[20]=joint(291,224);
 const maps={width:W,height:H,foreground:fg},person=Shaft.base(maps,{poses:[pose]});return{W,H,maps,person,poses:[pose]};
}
// What the object segmenter would give for the box: a 200×200 piece in which `paint(x,y)` (frame pixels) is the object.
function piece(s,box,point,paint){const n=200,data=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++)data[y*n+x]=paint((box.x+(x+.5)/n*box.width)*s.W,(box.y+(y+.5)/n*box.height)*s.H)?1:0;return{width:n,height:n,data,box,point};}
const body=(x,y)=>x>=270&&x<310&&y>=150&&y<290,arm=(x,y)=>x>=308&&x<322&&y>=196&&y<214,flowers=(x,y)=>Math.hypot(x-332,y-200)<11;

test('a figure small in the frame gets a close look; one that fills it does not',()=>{
 const s=far(),box=Core.closeup(s.person,s.W/s.H);assert.ok(box.x>0&&box.x<270/600&&box.x+box.width>345/600&&box.y<150/400&&box.y+box.height>290/400,JSON.stringify(box));assert.ok(box.width*box.height<.4);
 const W=300,H=400,maps={width:W,height:H,foreground:rect(new Uint8Array(W*H),W,40,30,260,400)};assert.equal(Core.closeup(Shaft.base(maps,{}),W/H),null);assert.equal(Core.closeup(null,1),null);
});

test('a piece from the close look lands where it belongs in the frame',()=>{
 const s=far(),box=Core.closeup(s.person,1.5),point={x:290/600,y:200/400},out=Core.outline(s.maps,[piece(s,box,point,(x,y)=>body(x,y)||arm(x,y))],s.person),at=(x,y)=>out.foreground[y*s.W+x];
 assert.equal(out.outlined,1);assert.ok(at(316,205)>200,'the arm joins');assert.ok(at(290,200)===255);assert.equal(at(316,190),0);assert.equal(at(330,205),0);assert.equal(at(250,205),0);
});

test('flowers held in a hand stay with the person; the bushes behind the hand do not',()=>{
 const s=far(),box=Core.closeup(s.person,1.5),hands=Core.hands(s.person,s.poses);assert.equal(hands.length,1,'only the hand that reaches past the body');const [near,past]=hands[0];assert.ok(past.x>near.x);
 const main=[piece(s,box,{x:290/600,y:200/400},(x,y)=>body(x,y)||arm(x,y))],bush=(x,y)=>x>324&&x<350&&y>170&&y<190;
 // Nearer the hand the model answers with the person and the flowers, further out with the flowers and a patch of bushes.
 const pair=[piece(s,box,near,(x,y)=>body(x,y)||arm(x,y)||flowers(x,y)),piece(s,box,past,(x,y)=>flowers(x,y)||bush(x,y))],out=Core.outline(s.maps,main,s.person,[pair]),at=(x,y)=>out.foreground[y*s.W+x];
 assert.equal(out.held,1);assert.ok(at(332,200)>200,'the flowers');assert.ok(at(340,200)>200);assert.equal(at(340,178),0,'not the bush');assert.equal(at(400,200),0);
 // The whole wall behind the hand, or something that is not at the hand at all, is no bouquet.
 for(const paint of [(x,y)=>!body(x,y)&&!arm(x,y),(x,y)=>Math.hypot(x-360,y-260)<10]){const none=Core.outline(s.maps,main,s.person,[[piece(s,box,near,paint),piece(s,box,past,paint)]]);assert.equal(none.held,0);assert.equal(none.foreground[200*s.W+332],0);}
 assert.equal(Core.hands(s.person,[]).length,0);const stranger=s.poses[0].map(q=>({...q,x:q.x+.3}));assert.equal(Core.hands(s.person,[stranger]).length,0,'the hand of a passer-by is not asked about');
});

test('figures: stray islands go, pinholes in dark cloth close, the gap under an arm stays',()=>{
 const w=200,h=300,d=rect(new Uint8Array(w*h),w,60,60,140,300);rect(d,w,80,120,84,126,0);rect(d,w,70,180,100,230,0);rect(d,w,5,5,14,14);
 const f=GL.figures(d,w,h),at=(x,y)=>f.data[y*w+x];assert.equal(at(8,8),0);assert.equal(at(82,122),255);assert.equal(at(85,200),0);assert.equal(at(65,100),255);
 assert.deepEqual([f.box.x*w,f.box.y*h,f.box.width*w,f.box.height*h].map(Math.round),[60,60,80,240]);assert.equal(GL.figures(new Uint8Array(w*h),w,h).box,null);
});

test('figures: with somebody known, a bright path or passers-by in the close look are not taken for them',()=>{
 const w=300,h=200,one=rect(new Uint8Array(w*h),w,150,60,190,180),known=GL.figures(one,w,h),now=rect(rect(rect(new Uint8Array(w*h),w,153,60,193,180),w,60,40,130,100),w,193,90,290,100),f=GL.figures(now,w,h,.25,known),at=(x,y)=>f.data[y*w+x];
 assert.equal(at(170,100),255);assert.equal(at(100,70),0,'the path');assert.equal(at(205,95),255,'an arm held out');assert.equal(at(280,95),0,'beyond reach');
});

test('the part of a frame the model sees keeps people in natural proportions and holds all of the figure',()=>{
 for(const [box,ratio]of [[{x:.1,y:.4,width:.6,height:.6},.5625],[{x:.45,y:.4,width:.3,height:.35},.5625],[{x:.4,y:.05,width:.2,height:.95},16/9],[{x:.05,y:.3,width:.2,height:.3},16/9],[{x:.2,y:.1,width:.5,height:.9},.75]]){
  const r=GL.room(box,ratio),shape=r.width*ratio/r.height;assert.ok(shape>.78&&shape<1.27,'proportions '+shape);assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=1+1e-9&&r.y+r.height<=1+1e-9);
  assert.ok(r.x<=box.x&&r.y<=box.y&&r.x+r.width>=box.x+box.width-1e-9&&r.y+r.height>=box.y+box.height-1e-9,JSON.stringify(r));}
 assert.equal(GL.room({x:.05,y:0,width:.9,height:1},.5625),null,'a figure over the whole frame');assert.equal(GL.room(null,1),null);
});

test('follow: a close look each frame, flicker is averaged, a move is followed at once, a lost figure is searched again',async()=>{
 // The scene is a body with narrower legs at x (0–1) in a 9:16 frame; the fake model draws what falls into the asked box.
 let x=.3,present=true,noise=0;const asked=[],look=async(_,box)=>{asked.push(box);const b=box||{x:0,y:0,width:1,height:1},n=64,data=new Uint8Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=b.x+(i+.5)/n*b.width,v=b.y+(j+.5)/n*b.height;if(present&&Math.abs(u-x)<(v>.75?.05:.12)&&v>.3&&v<.9)data[j*n+i]=255-noise;}return{width:n,height:n,data};};
 const f=GL.follow(look),a=await f.step({},.5625);assert.equal(asked[0],null,'first the whole frame');assert.ok(asked[1].height<1,'then the figure');assert.equal(a.width,216);assert.equal(a.height,384);assert.ok(Math.abs(a.box.x-.18)<.03&&Math.abs(a.box.width-.24)<.05);assert.ok(a.feet>.9&&Math.abs(a.bottom-.9)<.03,'feet in the frame');
 const at=(m,u,v)=>m.data[Math.floor(v*m.height)*m.width+Math.floor(u*m.width)];
 noise=40;const b=await f.step({},.5625);assert.equal(asked.length,3,'one look per frame');assert.ok(at(b,.3,.6)>225&&at(b,.3,.6)<255,'a small change is averaged: '+at(b,.3,.6));noise=0;
 x=.36;const c=await f.step({},.5625);assert.equal(at(c,.46,.6),255,'the new side at once');assert.equal(at(c,.2,.6),0,'the old side is gone');
 present=false;const n=asked.length;assert.equal(await f.step({},.5625),null);assert.equal(asked[n+1],null,'the whole frame is searched when the close look finds nobody');
 present=true;x=.8;const d=await f.step({},.5625);assert.ok(at(d,.8,.6)===255,'found again elsewhere');assert.ok(GL.follow(look).last===null);
});

test('quick model: confidences become a mask, a failed worker falls back to the page with a canvas of its own',async()=>{
 const calls=[],vision={FilesetResolver:{forVisionTasks:async p=>p},ImageSegmenter:{createFromOptions:async(files,o)=>{calls.push([files,o]);return{segment:()=>({confidenceMasks:[{width:2,height:1,getAsFloat32Array:()=>Float32Array.of(-.1,.5)}],close(){}}),close(){}};}}};
 const e=await Quick.open({root:'r',model:'m'},async u=>{assert.equal(u,'r/vision_bundle.mjs');return vision;},async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(3)}),'page canvas'),m=e.mask({});
 assert.deepEqual([...m.data],[0,128]);assert.equal(calls[0][1].canvas,'page canvas');assert.equal(calls[0][1].baseOptions.modelAssetBuffer.length,3);assert.equal(calls[0][1].runningMode,'IMAGE');
 await assert.rejects(Quick.open({root:'r',model:'m'},async()=>vision,async()=>({ok:false})),/Chưa tải được/);
 assert.match(read('dist/darkroom/person-quick.js'),/broken=true;stop\(\);put\(\);/);
});

// The adapter in a small stand-in page.
function page(extra={}){
 const s=far(),drawn=[],log=[];let queued=0;const ctx={canvas:{width:600,height:400},getImageData:(x,y,w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(120)}),putImageData(){log.push('put');},save(){},restore(){},setTransform(){},drawImage(){log.push('draw');}};
 const context={P:{},source:{width:600,height:400},bodyWarp(){},queue(){queued++;},console,setTimeout:(f,ms)=>setTimeout(f,ms).unref(),clearTimeout,Promise,Math,Number,Object,Array,JSON,String,Uint8Array,Uint8ClampedArray,Float32Array,Int32Array,WeakMap,Error,Map,Set,isNaN,
  document:{body:{dataset:{},classList:{contains:()=>false}},createElement:()=>({width:0,height:0,getContext:()=>ctx}),getElementById:()=>null,querySelectorAll:()=>[],activeElement:null},RayLensBlurCore:Core,RaySunShaftCore:Shaft,RayRimLightCore:require('../dist/darkroom/rim-light-core.js'),RayLensBlurGL:GL,...extra(s,drawn)};
 context.globalThis=context;vm.createContext(context);vm.runInContext(read('dist/darkroom/lens-blur.js'),context);return{context,ctx,log,drawn,s,queued:()=>queued};
}
const settle=async(n=12)=>{for(let i=0;i<n;i++)await wait();};

test('photo: the first tap shows a quick blur, the finished outline replaces it, saving still waits for that one',async()=>{
 let finish;const p=page(s=>({RayPersonQuick:{mask:async()=>({width:600,height:400,data:s.maps.foreground})},RayVision:{ensure:()=>new Promise(r=>{finish=()=>r({maps:s.maps,poses:s.poses});})}})),{context,ctx,log}=p,B=context.RayLensBlur;
 context.P.rayBlur=.6;context.bodyWarp(ctx,600,400);assert.equal(log.length,0);await settle();
 assert.equal(p.queued(),1,'redrawn with the quick look');assert.match(B.message,/làm nét viền/);assert.equal(B.busy,true,'a save would wait');context.bodyWarp(ctx,600,400);assert.equal(log.length,1,'the quick blur is on the photo');
 finish();await settle();assert.equal(p.queued(),2);assert.equal(B.busy,false);assert.equal(B.message,'');context.bodyWarp(ctx,600,400);assert.equal(log.length,2);
});

test('photo: a quick look that fails or comes late changes nothing',async()=>{
 let quick;const p=page(s=>({RayPersonQuick:{mask:()=>new Promise((_,no)=>{quick=()=>no(Error('offline'));})},RayVision:{ensure:async()=>({maps:s.maps,poses:s.poses})}}));
 p.context.P.rayBlur=.6;p.context.bodyWarp(p.ctx,600,400);await settle();assert.equal(p.queued(),1);quick();await settle();assert.equal(p.queued(),1);assert.equal(p.context.RayLensBlur.message,'');p.context.bodyWarp(p.ctx,600,400);assert.equal(p.log.length,1);
});

test('photo: when the full search cannot run the quick outline stays; when it finds nobody it goes',async()=>{
 for(const [ensure,left]of [[async()=>{throw Error('no WebGL');},1],[async()=>({maps:null,poses:[]}),1],[async()=>({maps:{width:60,height:40,foreground:new Uint8Array(2400)},poses:[]}),0]]){
  const p=page(s=>({RayPersonQuick:{mask:async()=>({width:600,height:400,data:s.maps.foreground})},RayVision:{ensure}}));p.context.P.rayBlur=.6;p.context.bodyWarp(p.ctx,600,400);await settle(20);assert.equal(p.context.RayLensBlur.busy,false);p.log.length=0;p.context.bodyWarp(p.ctx,600,400);assert.equal(p.log.length,left);}
});

test('video: every frame is drawn with its own outline; no person, no leftovers',async()=>{
 let someone=true,asked=0;const editor={time:1,exporting:false,playing:false},p=page((s,drawn)=>({RayVideoEditor:editor,RayPersonQuick:{mask:async()=>{asked++;return{width:600,height:400,data:someone?s.maps.foreground:new Uint8Array(600*400)};}},
  RayLensBlurGL:{...GL,create:()=>({lost:false,draw(image,W,H,q,person){drawn.push(person?.area||0);return{};}})},RayVision:{ensure(){throw Error('the photo search is not for video');}}})),{context,ctx,drawn}=p,B=context.RayLensBlur;
 context.document.body.classList={contains:c=>c==='ray-video-mode'};context.bodyWarp(ctx,600,400);assert.equal(B.follows(),false,'Độ mờ 0 asks for nothing');assert.equal(asked,0);
 context.P.rayBlur=.6;context.P.rayBlurStyle=1;context.bodyWarp(ctx,600,400);assert.equal(drawn.length,1,'a circle needs nobody');assert.equal(B.follows(),false);
 context.P.rayBlurStyle=0;context.bodyWarp(ctx,600,400);assert.equal(drawn.length,1,'nothing before the person is known');await settle();assert.equal(p.queued(),1);context.bodyWarp(ctx,600,400);assert.equal(drawn.length,2);assert.ok(drawn[1]>0);assert.equal(B.behind,false);assert.equal(B.message,'');
 // Playback and export: frame() first, then the draw. A picture of another moment never borrows this outline.
 editor.exporting=true;editor.time=1.07;assert.equal(B.follows(),true);await B.frame(context.source,1.07);context.bodyWarp(ctx,600,400);assert.equal(drawn.length,3);assert.equal(B.behind,false);
 editor.time=5;context.bodyWarp(ctx,600,400);assert.equal(drawn.length,3);assert.equal(B.behind,true);const before=p.queued();await settle();assert.equal(p.queued(),before,'an export asks for its own frames');
 // A place of the video without anybody is backdrop, and the page says so.
 someone=false;await B.frame(context.source,5);context.bodyWarp(ctx,600,400);assert.equal(drawn.length,4);assert.match(B.message,/không có người/);
});

test('video: with nobody in it at all the picture stays sharp and the page says why',async()=>{
 const p=page((s,drawn)=>({RayVideoEditor:{time:0},RayPersonQuick:{mask:async()=>({width:60,height:40,data:new Uint8Array(2400)})},RayLensBlurGL:{...GL,create:()=>({draw(){drawn.push(1);return{};}})}}));p.context.document.body.classList={contains:()=>true};
 p.context.P.rayBlur=.6;for(let i=0;i<3;i++){p.context.bodyWarp(p.ctx,600,400);await settle();}assert.equal(p.drawn.length,0);assert.match(p.context.RayLensBlur.message,/Chưa thấy người/);
});

test('video: someone hidden for a moment keeps the outline, then the scene becomes backdrop',async()=>{
 let someone=true;const editor={time:0,exporting:true},p=page((s,drawn)=>({RayVideoEditor:editor,RayPersonQuick:{mask:async()=>({width:600,height:400,data:someone?s.maps.foreground:new Uint8Array(600*400)})},RayLensBlurGL:{...GL,create:()=>({draw(i,W,H,q,person){drawn.push(person.data.some(v=>v>0));return{};}})}})),{context,ctx,drawn}=p,B=context.RayLensBlur;
 context.document.body.classList={contains:()=>true};context.P.rayBlur=.6;context.bodyWarp(ctx,600,400);const show=async t=>{editor.time=t;await B.frame(context.source,t);context.bodyWarp(ctx,600,400);};
 await show(.1);someone=false;await show(.2);await show(.3);await show(.6);await show(.7);assert.deepEqual(drawn,[true,true,true,false,false]);
});

test('with a video open the dock is taller, so the sliders keep the room they have for a photo',()=>{
 const css=read('dist/darkroom/workspace-dock.css'),low=(line,h)=>{const m=line.match(/clamp\((\d+)px,(?:calc\()?36dvh(?: \+ (\d+)px\))?,(\d+)px\)/);return Math.min(Math.max(+m[1],.36*h+(+m[2]||0)),+m[3]);};
 const lines=css.split('\n').filter(l=>l.includes('--ray-dock-height:')),photo=lines.find(l=>!l.includes('.ray-video-mode')),video=lines.find(l=>l.includes('.ray-video-mode'));
 for(const h of [600,664,750,844,1000])assert.ok(low(video,h)-low(photo,h)>=63,'the player has its own room at '+h);
});

test('wiring: video editor waits for the outline, model and files are shipped and pinned',()=>{
 const video=read('dist/darkroom/video-editor.js');assert.match(video,/await blur\?\.frame\?\.\(input\);render\(rendered,input\);if\(blur\?\.behind\)/,'export');assert.match(video,/m\.following=blur\.frame\(m\.canvas,api\.time\)/,'playback');assert.match(video,/!movie\.fixed\)paint\(\)/);
 const sw=read('dist/sw.js');for(const f of ['darkroom/lens-blur-gl.js','darkroom/person-quick.js','vendor/mediapipe/selfie_segmenter.tflite'])assert.ok(sw.includes("'"+f+"'"),f);
 const pin=JSON.parse(read('dist/vendor/mediapipe/assets.json'))['selfie_segmenter.tflite'],bytes=fs.readFileSync(path.join(root,'dist/vendor/mediapipe/selfie_segmenter.tflite'));assert.equal(bytes.length,pin.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),pin.sha256);assert.match(read('dist/vendor/mediapipe/NOTICE.md'),/Selfie Segmenter/);
 const map=JSON.parse(read('source/module-map.json'));assert.ok(['dist/darkroom/lens-blur-gl.js','dist/darkroom/person-quick.js'].every(f=>map.modules.find(m=>m.id==='lens-blur').sourceFiles.includes(f)));
});
