const{test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const{harness}=require('./fixtures/makeup-lab-dom.cjs');
const clean=value=>JSON.parse(JSON.stringify(value));
function clock(){
 let next=1,now=0;const frames=new Map(),timers=new Map();
 return{requestAnimationFrame(fn){const id=next++;frames.set(id,fn);return id;},cancelAnimationFrame(id){frames.delete(id);},setTimeout(fn,delay=0){const id=next++;timers.set(id,{fn,at:now+delay});return id;},clearTimeout(id){timers.delete(id);},
  frame(){const pending=[...frames.values()];frames.clear();for(const fn of pending)fn(now);},advance(ms){now+=ms;const due=[...timers].filter(([,v])=>v.at<=now);for(const[id,v]of due){timers.delete(id);v.fn();}},clear(){frames.clear();timers.clear();},get frames(){return frames.size;},get timers(){return timers.size;}};
}
function source(h,W=96,H=128){const c=h.canvas(W,H),ctx=c.getContext('2d');ctx.fillStyle='#a57b68';ctx.fillRect(0,0,W,H);ctx.fillStyle='#337b8f';ctx.fillRect(0,0,12,18);return c;}
function previewFixture({W=750,H=1050,spy=true}={}){
 const time=clock(),h=harness({context:{...time,innerWidth:390}});time.clear();
 const img=source(h,W,H),s=h.lab.state;s.img=img;s.width=W;s.height=H;s.previewW=W;s.previewH=H;s.faces=[];s.master=100;s.sliderDrag=false;s.compare=false;s.zoom=1;s.renderPending=false;
 h.lab.photo.width=h.lab.guide.width=W;h.lab.photo.height=h.lab.guide.height=H;h.api.resetPreviewCache();h.context.document.getElementById('renderFault').hidden=true;
 const calls=[],guides=[];let hair='black',hairCalls=0;
 h.context.__guideSpy=()=>guides.push(s.tab);vm.runInContext('renderGuides=window.__guideSpy;',h.context);
 if(spy){h.context.__makeupSpy=(ctx,w,ht)=>{calls.push({w,h:ht,master:s.master});ctx.fillStyle=`rgb(${s.master},40,80)`;ctx.fillRect(15,20,30,40);};vm.runInContext('renderMakeup=window.__makeupSpy;',h.context);}
 h.api.afterPreview=()=>{hairCalls++;};h.api.afterPreviewKey=()=>hair;
 return{h,time,img,calls,guides,setHair:v=>{hair=v;},get hairCalls(){return hairCalls;}};
}
const pixels=c=>Buffer.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data);

test('preview policy bounds every phone photo, including below the old 1.6 Mpx threshold, without upscaling',()=>{
 const{h}=previewFixture(),policy=h.api.previewPolicy;
 assert.deepEqual(clean(policy({width:750,height:1050,interactive:true})),{width:300,height:420,cap:420,interactive:true});
 assert.equal(policy({width:750,height:1050}).height,960);
 assert.equal(policy({width:1440,height:2048,zoom:2}).height,2048,'zoomed (Cận mặt) settles at the full zoom canvas like V5.90');
 assert.equal(policy({width:1440,height:2048,zoom:2,interactive:true}).height,840,'a slider drag while zoomed scales the light frame with the zoom');
 assert.equal(policy({width:1440,height:2048,zoom:8,interactive:true}).height,1680);
 assert.equal(policy({width:1440,height:2048,mobile:false,interactive:true}).height,640);
 assert.equal(policy({width:1440,height:2048,mobile:false}).height,1440);
 assert.equal(policy({width:1440,height:3072,mobile:false,zoom:2}).height,3072);
 assert.equal(policy({width:96,height:128,interactive:true}).height,128);
});

test('latest slider requests coalesce into one light frame, and releasing the slider renders full detail at once',()=>{
 const{h,time,calls}=previewFixture(),s=h.lab.state;s.sliderDrag=true;
 for(const master of[30,50,80]){s.master=master;h.lab.scheduleRender();}
 assert.equal(time.frames,1);time.frame();assert.deepEqual(calls,[{w:300,h:420,master:80}]);assert.equal(time.timers,0);
 s.sliderDrag=false;h.lab.scheduleRender();time.frame();assert.deepEqual(calls[1],{w:686,h:960,master:80},'release renders the sharp frame in the next frame');assert.equal(time.timers,0);
 assert.equal(h.api.previewStats().cosmeticPasses,2);assert.equal(h.api.previewStats().coalesced,2);assert.equal(s.renderPending,false);assert.equal(h.api.previewStats().lastMode,'settled');
});

test('touching the photo (brush, point drag, face tap), zoom and tool changes never show a low-resolution frame',()=>{
 const{h,time,calls}=previewFixture(),s=h.lab.state;
 for(const master of[20,40,60]){s.master=master;h.lab.scheduleRender();time.frame();}
 assert.deepEqual(calls.map(c=>c.h),[960,960,960],'every touch update is drawn at full detail, as in V5.90');assert.equal(time.timers,0);
 s.zoom=3;h.lab.photo.width=h.lab.guide.width=1440;h.lab.photo.height=h.lab.guide.height=2016;s.master=70;h.lab.scheduleRender();time.frame();
 assert.deepEqual(calls.at(-1),{w:1440,h:2016,master:70},'Cận mặt draws the enlarged canvas at its own resolution');
});

test('new input replaces a queued settled frame and cannot lose the newest settings',()=>{
 const{h,time,calls}=previewFixture(),s=h.lab.state;s.sliderDrag=true;h.lab.scheduleRender();time.frame();
 s.master=25;h.lab.scheduleRender();assert.equal(time.frames,1);time.frame();assert.deepEqual(calls.map(c=>[c.h,c.master]),[[420,100],[420,25]]);assert.equal(time.timers,0);assert.equal(s.renderPending,false);
 s.sliderDrag=false;s.master=35;h.lab.scheduleRender();time.frame();assert.deepEqual(calls.at(-1),{w:686,h:960,master:35});
});

test('tab, side, scroll and guide changes reuse sharp native pixels while guides still redraw',()=>{
 const{h,time,calls,guides}=previewFixture(),s=h.lab.state;h.lab.renderPreview();const before=pixels(h.lab.photo);assert.equal(calls.length,1);
 s.tab='lip';s.side='left';s.showGuides=!s.showGuides;h.nodes.get('panelScroll').scrollTop=430;
 h.lab.scheduleRender();time.frame();assert.equal(calls.length,1);assert.equal(h.api.previewStats().lastHeight,960,'a tab change must keep an already sharp result');assert.equal(time.timers,0);assert.equal(guides.length,2);assert.deepEqual(pixels(h.lab.photo),before);
});

test('logical cosmetic, master, mask, source and parent hair changes invalidate preview pixels',()=>{
 const f=previewFixture({W:96,H:128}),{h,calls}=f,s=h.lab.state;h.lab.renderPreview();
 const change=fn=>{const n=calls.length;fn();h.lab.renderPreview();assert.equal(calls.length,n+1);};
 change(()=>s.master=60);change(()=>s.faces=[{id:'one',raw:[],landmarks:[],settings:{lip:{intensity:10}},skinEdits:[],regionEdits:{}}]);
 change(()=>s.faces[0].settings.lip.intensity=20);change(()=>s.faces[0].regionEdits[1]={x:.02,y:0});change(()=>s.skinSeg={face:h.canvas(1,1)});change(()=>f.setHair('copper'));
 change(()=>s.img=source(h,96,128));assert.equal(h.api.previewStats().cacheEntries,1,'replacing source releases earlier previews');
});

test('comparison uses the source directly, skips makeup/hair, and returns to cached edits',()=>{
 const f=previewFixture({W:96,H:128}),{h,img,calls}=f,s=h.lab.state;h.lab.renderPreview();const edited=pixels(h.lab.photo),hair=f.hairCalls;s.compare=true;h.lab.renderPreview();
 assert.deepEqual(pixels(h.lab.photo),pixels(img));assert.equal(calls.length,1);assert.equal(f.hairCalls,hair);s.compare=false;h.lab.renderPreview();assert.equal(calls.length,1);assert.deepEqual(pixels(h.lab.photo),edited);
});

test('preview cache holds at most two canvases, releases evictions and cancels pending work on reset',()=>{
 const{h,time,calls}=previewFixture(),created=[],create=h.context.document.createElement;h.context.document.createElement=tag=>{const c=create(tag);if(tag==='canvas'){c.releaseWrites=[];for(const key of['width','height']){const d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(c),key);Object.defineProperty(c,key,{get(){return d.get.call(c);},set(value){if(value===0)c.releaseWrites.push(key);d.set.call(c,value);},configurable:true});}created.push(c);}return c;};
 for(const master of[40,60,80]){h.lab.state.master=master;h.lab.renderPreview();}
 assert.equal(h.api.previewStats().cacheEntries,2);assert.equal(created.length,3);assert.deepEqual(created[0].releaseWrites.sort(),['height','width']);
 h.lab.state.sliderDrag=true;h.lab.state.master=90;h.lab.scheduleRender();time.frame();h.lab.state.sliderDrag=false;h.api.resetPreviewCache();assert.equal(h.api.previewStats().cacheEntries,0);assert.ok(created.every(c=>c.releaseWrites.includes('width')&&c.releaseWrites.includes('height')),'each canvas receives both zero-size release writes (native Canvas substitutes its own defaults)');
 const count=calls.length;time.advance(1000);time.frame();assert.equal(calls.length,count);assert.equal(h.lab.state.renderPending,false);
 h.lab.scheduleRender();assert.equal(time.frames,1);h.api.resetPreviewCache();assert.equal(time.frames,0);
});

// Synthetic geometry exercises the supplied Finish engine and normal lip path.
function portrait(){
 const p=Array.from({length:478},()=>({x:.5,y:.5,z:0})),set=(id,x,y)=>p[id]={x,y,z:0};
 const oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
 oval.forEach((id,i)=>{const a=-Math.PI/2+Math.PI*2*i/oval.length;set(id,.5+.25*Math.cos(a),.5+.32*Math.sin(a));});
 const ring=(ids,cx,cy,rx,ry,start,dir)=>ids.forEach((id,i)=>{const a=start+dir*Math.PI*2*i/ids.length;set(id,cx+rx*Math.cos(a),cy+ry*Math.sin(a));});
 ring([61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185],.5,.65,.1,.035,Math.PI,-1);ring([78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191],.5,.65,.077,.011,Math.PI,-1);
 ring([33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],.4,.42,.067,.024,Math.PI,-1);ring([263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466],.6,.42,.067,.024,0,1);
 for(const[id,x,y]of[[1,.5,.52],[4,.5,.56],[5,.5,.54],[6,.5,.48],[9,.5,.35],[151,.5,.28],[50,.35,.56],[280,.65,.56],[117,.34,.51],[118,.36,.53],[346,.66,.51],[347,.64,.53],[168,.5,.43],[2,.5,.60],[94,.5,.57],[129,.47,.55],[358,.53,.55],[468,.4,.42],[473,.6,.42]])set(id,x,y);
 return p;
}
function nativeDocument(h){
 const settings=clean(h.lab.makeDefaults()),raw=portrait();Object.assign(settings.lip,{enabled:true,intensity:80,shapeOnly:false,color:'#ac2849'});Object.assign(settings.finish,{enabled:true,intensity:65,style:'glass'});
 return h.api.validateDocument({kind:'ray-makeup-lab',version:1,engine:'5.90',width:96,height:128,faces:[{id:'one',raw,landmarks:raw,settings,layerList:['finish','lip'],skinEdits:[],regionEdits:{},geometry:{forehead:100,temples:100,aiAssist:true}}],selectedId:'one',nextFaceId:2,master:100,tab:'finish',side:'both',finishRegion:'face'});
}
test('completed native Finish/lip preview caches byte exact pixels and intensity remains editable',()=>{
 const{h}=previewFixture({W:96,H:128,spy:false}),doc=nativeDocument(h),img=h.lab.state.img;h.api.restore(doc,img,false);h.lab.renderPreview();assert.deepEqual(h.errors,[]);const first=pixels(h.lab.photo),passes=h.api.previewStats().cosmeticPasses;
 h.lab.state.tab='lip';h.lab.state.side='right';h.lab.renderPreview();assert.deepEqual(pixels(h.lab.photo),first);assert.equal(h.api.previewStats().cosmeticPasses,passes);
 h.lab.state.master=30;h.lab.renderPreview();assert.notDeepEqual(pixels(h.lab.photo),first);assert.equal(h.api.previewStats().cosmeticPasses,passes+1);
});
test('full-resolution native export stays byte identical with and without the preview adapter',()=>{
 const old=harness({preview:false}),next=harness(),doc=nativeDocument(old),saved=clean(doc),a=source(old),b=source(next),before=pixels(a);
 const sourceA=source(old),sourceB=source(next);old.api.renderInto(a.getContext('2d'),96,128,sourceA,doc);next.api.renderInto(b.getContext('2d'),96,128,sourceB,doc);
 assert.notDeepEqual(pixels(a),before,'the original cosmetic engine actually renders');assert.deepEqual(pixels(b),pixels(a));assert.equal(a.width,96);assert.equal(a.height,128);assert.deepEqual(clean(doc),saved);assert.deepEqual(old.errors,[]);assert.deepEqual(next.errors,[]);
});
test('two-person native rendering retains the original unchanged-person cache and identical edited pixels',()=>{
 const old=harness({preview:false}),next=harness(),doc=nativeDocument(old),other=clean(doc.faces[0]);other.id='two';
 for(const[key,shift]of[['one',-.18],['two',.18]]){const face=key==='one'?doc.faces[0]:other;for(const k of['raw','landmarks'])face[k]=face[k].map(p=>({...p,x:.5+(p.x-.5)*.6+shift}));}
 doc.faces.push(other);doc.nextFaceId=3;
 for(const h of[old,next]){const img=source(h);h.api.restore(doc,img,false);h.lab.state.previewW=96;h.lab.state.previewH=128;h.lab.photo.width=h.lab.guide.width=96;h.lab.photo.height=h.lab.guide.height=128;h.context.__finishCalls=0;vm.runInContext('const originalFinishForTest=renderSkinFinish;renderSkinFinish=function(...args){window.__finishCalls++;return originalFinishForTest(...args);};renderGuides=function(){};',h.context);h.lab.renderPreview();}
 assert.deepEqual(pixels(next.lab.photo),pixels(old.lab.photo));assert.equal(next.context.__finishCalls,2);
 for(const h of[old,next]){h.lab.state.faces[1].settings.lip.intensity=30;h.lab.renderPreview();}
 assert.equal(old.context.__finishCalls,3);assert.equal(next.context.__finishCalls,3,'only the edited person rerenders Finish');assert.deepEqual(pixels(next.lab.photo),pixels(old.lab.photo));assert.equal(next.api.previewContext,undefined,'preview-only context flag must be restored');assert.deepEqual(old.errors,[]);assert.deepEqual(next.errors,[]);
});
test('standalone Makeup Lab keeps its original preview implementation',()=>{
 const h=harness({context:{location:{href:'http://localhost/lab/',search:'',hostname:'localhost',origin:'http://localhost'}}});assert.equal(h.api.previewPolicy,undefined);assert.equal(h.api.resetPreviewCache,undefined);
});
test('embedded Lab never starts idle model warm-up or fetches recognition assets',()=>{
 let fetched=0,idle=0;const h=harness({context:{fetch(){fetched++;throw new Error('Unexpected warm-up fetch');},requestIdleCallback(){idle++;return 1;}}});
 const start=()=>vm.runInContext('state.aiEnabled=true;warmUpModels();modelWarmupStarted;',h.context);
 assert.equal(start(),false,'an iframe must defer recognition until requested');
 h.context.parent=h.context;assert.equal(start(),false,'the explicit ray query also prevents idle recognition');
 h.context.location.search='';h.context.RAY_LAB_DOCUMENT_MODE=true;assert.equal(start(),false,'the explicit document-mode flag also prevents idle recognition');
 assert.equal(fetched,0);assert.equal(idle,0);assert.deepEqual(h.errors,[]);
});

/* v143: "vào makeup toàn bị vỡ ảnh, các thao tác vẫn chậm". Khung Makeup dựng đúng số điểm ảnh của màn hình (kể cả lúc
   hộp Makeup chưa mở và khung Lab chưa có kích thước), làm mờ da nhanh hơn mà kết quả trùng từng bit với V5.90. */
test('on a 3x phone the settled Makeup frame matches the screen: landscape ≈ screen width, portrait up to 1280 px',()=>{
 const screen={width:390,height:844},h=harness({context:{...clock(),innerWidth:390,devicePixelRatio:3,screen}}),policy=h.api.previewPolicy;
 assert.equal(policy({width:4032,height:3024}).width,1170,'landscape fills the 1170 device-pixel width');
 assert.equal(policy({width:3024,height:4032}).height,1280,'portrait is bounded at 1280');
 assert.equal(policy({width:3024,height:4032,interactive:true}).height,420,'dragging stays light');
 assert.equal(policy({width:800,height:600}).width,800,'never upscales a small photo');
 assert.equal(policy({width:4032,height:3024,mobile:false}).width,1440,'desktop unchanged');
 // Hộp Makeup chưa mở: khung Lab 300×150, nhưng trang RAY và màn hình vẫn cho đúng cỡ.
 const hidden=harness({context:{...clock(),innerWidth:300,innerHeight:150,devicePixelRatio:3,screen}});hidden.context.parent.innerWidth=390;
 assert.equal(hidden.api.previewPolicy({width:3024,height:4032}).height,1280);
});
test('skin blurs read memory row by row and stay bit-identical to the supplied V5.90 functions',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
 const pick=(src,name)=>{const i=src.indexOf('function '+name+'(');assert.ok(i>=0,name);return src.slice(i,src.indexOf('\n}\n',i)+3);};
 const ref=read('source/makeup-lab/reference-V5.90.html'),lab=read('source/makeup-lab/lab.js'),A={},B={};
 vm.runInNewContext(pick(ref,'v41AgeBoxBlur')+pick(ref,'skinFinishBlur')+'this.a=v41AgeBoxBlur;this.f=skinFinishBlur;',A);
 vm.runInNewContext(lab.slice(lab.indexOf('let BOX_TEMP=null;'),lab.indexOf('function v41AgeBoxBlur('))+pick(lab,'v41AgeBoxBlur')+pick(lab,'skinFinishBlur')+'this.a=v41AgeBoxBlur;this.f=skinFinishBlur;',B);
 let seed=5;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
 for(const [w,h,r] of [[1,1,1],[5,9,4],[64,48,3],[123,77,30],[300,200,150]]){const input=new Float32Array(w*h).map(()=>rnd()*255);
  for(const k of ['a','f'])assert.deepEqual(Buffer.from(B[k](input,w,h,r).buffer),Buffer.from(A[k](input,w,h,r).buffer),k+' '+w+'x'+h+' r'+r);}
});
test('Makeup sends RAY’s edited photo at the same 1280 px the phone frame can show',()=>{
 const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../dist/darkroom/makeup-lab-editor.js'),'utf8');
 assert.match(src,/const \{W,H\}=sized\(1280\),base=drawn\(W,H\);let edited=null;/);
 const startup=require('node:fs').readFileSync(require('node:path').join(__dirname,'../dist/darkroom/makeup-lab/startup.js'),'utf8');
 assert.match(startup,/willReadFrequently:true/,'scratch canvases keep pixels in memory for fast reads');
});
