const {test}=require('node:test'),assert=require('node:assert/strict');
const Runtime=require('../dist/darkroom/ai-composer-runtime.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js');
const copy=value=>JSON.parse(JSON.stringify(value)),ids=Recipes.recoveryStyles,deferred=()=>{let resolve;const promise=new Promise(fn=>resolve=fn);return{promise,resolve};},wait=async check=>{for(let i=0;i<40&&!check();i++)await Promise.resolve();assert.ok(check(),'async stage reached');};
const focus={cx:.5,cy:.4,rx:.2,ry:.3},sun={x:.3,y:.1},leak={x:.1,y:.1};
function component(id,ev){const p={toneExposure:ev};return{id,title:id,role:'light',enabled:true,reason:'',p,focus:copy(focus),sun:copy(sun),leak:copy(leak),targetIntent:{role:'light',adaptive:true,regionSource:'all',baseline:{p:copy(p),focus:copy(focus),sun:copy(sun),leak:copy(leak)}}};}
function fixture(options={}){
 let image={id:1,width:10,height:10},revision=0,color={p:{temp:.13},layers:[{id:'manual',p:{contrast:.2},enabled:false}]},reads=0,workingReads=0,scans=0,paints=0;
 const calls={analyze:[],generate:[],scale:[],bases:[]},initial=copy(color);
 const core={STYLES:[{id:'natural'}],isRecoveryStyle:id=>ids.includes(id),
  analyze(data,width,height,opts){calls.analyze.push({data:[...data],opts});return{version:1,mean:data[0]/255,recognition:opts.maps?'ai':'estimated',fingerprint:String(data[0])};},
  generate(analysis,{style,seed,count}){calls.generate.push({style,count});return Array.from({length:count},(_,index)=>({version:1,id:'plan-'+style+'-'+seed,style,seed,title:style,basePreset:{id:'goc',name:'Gốc'},analysis:{mean:analysis.mean,recognition:analysis.recognition,fingerprint:analysis.fingerprint},components:[component('fill',.6+index*.02),component('detail',.1)]}));},
  scale(plan,intensity,brightness=0){calls.scale.push({intensity,brightness});const out=copy(plan);for(const c of out.components){c.enabled=c.enabled!==false&&intensity>0;c.p.toneExposure=(c.p.toneExposure+brightness*.002)*intensity/100;}return out;},
  adapt(saved,analysis){const out=copy(saved);out.analysis={mean:analysis.mean,recognition:analysis.recognition,fingerprint:analysis.fingerprint};return out;}
 };
 const host={defaultStyle:options.defaultStyle,getSource:()=>image,getGeometryRevision:()=>revision,capture:()=>copy(color),restore:value=>{color=copy(value);},
  readImage(){reads++;return{data:new Uint8ClampedArray([32,20,10,255]),width:1,height:1};},
  async readWorkingImage(photo,base){workingReads++;calls.bases.push(copy(base));if(options.working)return options.working(photo,base);return{data:new Uint8ClampedArray([88,70,60,255]),width:1,height:1};},
  recognize(){scans++;return{maps:{width:1,height:1,foreground:new Uint8Array([255])},faces:[]};},
  recoveryBase(snapshot,{replaceGroup}){return{...snapshot,layers:snapshot.layers.filter(layer=>!replaceGroup||layer.aiComposer?.group!==replaceGroup)};},
  paint(base,components,plan){paints++;if(options.paintFailure)throw Error('paint failure');color={...copy(base),layers:[...(ids.includes(plan.style)?copy(base.layers):copy(base.layers.filter(layer=>!layer.aiComposer))),...components.map(c=>({...copy(c),aiComposer:{group:plan.id,style:plan.style}}))]};},
  ...(options.qc?{checkRecovery:options.qc}:{})};
 const controller=Runtime.create(host,{core,recipes:Recipes});
 return{controller,host,core,calls,initial,get color(){return copy(color);},get reads(){return reads;},get workingReads(){return workingReads;},get scans(){return scans;},get paints(){return paints;},mutate(fn){fn(color);},geometry(){revision++;},replace(){image={id:2,width:12,height:10};color=copy(initial);}};
}

test('new recovery IDs get exactly one variant while legacy generator validation stays strict',async()=>{
 for(const id of ids){const f=fixture({defaultStyle:id});assert.equal(f.controller.state.style,id);assert.equal(await f.controller.compose(),true);assert.equal(f.calls.generate[0].count,1);assert.equal(f.controller.state.variants.length,1);}
 for(const [style,length]of [['natural',1],[ids[0],2],[ids[0],0]]){const f=fixture(),generate=f.core.generate;f.core.generate=(a,o)=>generate(a,{...o,count:length});assert.equal(await f.controller.compose(style),false);assert.deepEqual(f.color,f.initial);}
 assert.equal(fixture().controller.state.style,'natural');assert.equal(Recipes.styles.includes(ids[0]),false,'historical style list remains independent');
});

test('entering recovery snapshots the visible artistic stack and all six choices replace one owned group',async()=>{
 const f=fixture();await f.controller.compose('natural');f.controller.setIntensity(73);f.controller.apply();const artistic=f.color;
 for(const id of ids){assert.equal(await f.controller.compose(id),true);assert.equal(f.color.layers.length,artistic.layers.length+2);assert.deepEqual(f.color.layers.slice(0,artistic.layers.length),artistic.layers);f.controller.setIntensity(0);assert.deepEqual(f.color,artistic);f.controller.setIntensity(100);}
 assert.deepEqual(f.calls.bases,[artistic]);assert.equal(f.workingReads,1);assert.equal(f.reads,1);assert.equal(f.scans,1);
});

test('brightness and strength always use the same canonical snapshot and never scan or regenerate geometry',async()=>{
 const f=fixture();await f.controller.compose(ids[0]);f.controller.setComponent('fill',{p:{toneExposure:.83},focus:{cx:.62}});f.controller.toggle('detail');const canonical=copy(f.controller.state.variants[0]);
 const samples=new Map();for(const amount of [100,25,50,75,0,75,25,100])for(const brightness of [-100,0,100,0]){f.controller.setIntensity(amount);f.controller.setBrightness(brightness);const key=amount+':'+brightness;if(samples.has(key))assert.deepEqual(f.color,samples.get(key));else samples.set(key,f.color);if(amount===0)assert.deepEqual(f.color,f.initial);assert.deepEqual(f.controller.state.variants[0],canonical);}
 assert.equal(f.workingReads,1);assert.equal(f.reads,1);assert.equal(f.scans,1);assert.equal(f.calls.generate.length,1);assert.equal(f.calls.analyze.length,2);assert.equal(f.calls.analyze[1].opts.lightRecovery,true);
 f.controller.remove('detail');f.controller.setBrightness(-25);assert.equal(f.controller.state.variants[0].components.some(c=>c.id==='detail'),false);assert.equal(f.controller.recipe().brightness,-25);
});

test('apply and cancel restore brightness checkpoints while zero still restores the pre-recovery image',async()=>{
 const f=fixture();await f.controller.compose(ids[0]);f.controller.setIntensity(75);f.controller.setBrightness(-33);f.controller.apply();const committed=f.color;f.controller.setBrightness(90);f.controller.setIntensity(0);assert.deepEqual(f.color,f.initial);f.controller.cancel();assert.deepEqual(f.color,committed);assert.equal(f.controller.state.brightness,-33);assert.equal(f.controller.state.intensity,75);
});

test('failed transition to recovery restores the preceding legacy session and its private baseline',async()=>{
 const f=fixture();await f.controller.compose('natural');f.controller.apply();const committed=f.color,generate=f.core.generate;f.core.generate=(a,o)=>{if(ids.includes(o.style))throw Error('recovery failed');return generate(a,o);};assert.equal(await f.controller.compose(ids[0]),false);assert.deepEqual(f.color,committed);assert.equal(f.controller.state.style,'natural');f.controller.setIntensity(0);assert.deepEqual(f.color,f.initial);f.controller.cancel();assert.deepEqual(f.color,committed);
});

test('failed mode transition also restores an active comparison image and its controller state',async()=>{
 const f=fixture();await f.controller.compose('natural');const artistic=f.color;f.controller.compare(true);const before=f.color,generate=f.core.generate;f.core.generate=(a,o)=>{if(ids.includes(o.style))throw Error('failed');return generate(a,o);};assert.equal(await f.controller.compose(ids[0]),false);assert.deepEqual(f.color,before);assert.equal(f.controller.state.comparing,true);f.controller.compare(false);assert.deepEqual(f.color,artistic);
});

test('same-input recovery requests share analysis and only the newest style can paint',async()=>{
 const pending=deferred(),f=fixture({working:()=>pending.promise}),first=f.controller.compose(ids[0]);await wait(()=>f.workingReads===1);const second=f.controller.compose(ids[3]);pending.resolve({data:new Uint8ClampedArray([88,70,60,255]),width:1,height:1});assert.equal(await first,false);assert.equal(await second,true);assert.equal(f.workingReads,1);assert.equal(f.controller.state.style,ids[3]);assert.equal(f.paints,1);
});

test('late QC cannot overwrite a cancelled, replaced or externally edited recovery session',async()=>{
 for(const change of [f=>f.controller.cancel(),f=>f.replace(),f=>f.mutate(color=>color.p.temp=.81),f=>f.geometry()]){
  const pending=deferred();let checks=0;const f=fixture({qc:async plan=>{checks++;await pending.promise;return{plan};}}),job=f.controller.compose(ids[0]);await wait(()=>checks===1);change(f);const before=f.color;pending.resolve();assert.equal(await job,false);assert.deepEqual(f.color,before);assert.equal(f.paints,0);
 }
});

test('QC is bounded to two corrective calls and sliders do not run QC again',async()=>{
 let checks=0;const f=fixture({qc:async plan=>{checks++;plan.components[0].p.toneExposure-=.01;return{plan};}});assert.equal(await f.controller.compose(ids[0]),true);assert.equal(checks,2);f.controller.setIntensity(45);f.controller.setBrightness(-25);assert.equal(checks,2);assert.equal(f.controller.state.variants[0].components[0].p.toneExposure,.58);
});
test('the final recovery status retains rendered QC feedback rather than replacing it with a generic success',async()=>{
 let checks=0;const status='Tác động hiện rất nhẹ; chưa tạo được thay đổi rõ ở vùng cần cứu.',f=fixture({qc:async()=>{checks++;return{plan:null,status};}});assert.equal(await f.controller.compose(ids[0]),true);assert.equal(f.controller.state.status,status);assert.equal(f.controller.state.error,null);f.controller.setIntensity(70);assert.match(f.controller.state.status,/Đã cập nhật/);assert.equal(checks,1);assert.equal(f.scans,1);
});
test('an empty or wholly disabled recovery proposal restores the base and does not claim it changed the image',async()=>{
 for(const disabled of [false,true]){const f=fixture({qc:async()=>({plan:null,status:'Đã kiểm tra vùng sáng.'})}),generate=f.core.generate;f.core.generate=(a,o)=>{const plans=generate(a,o);for(const plan of plans)plan.components=disabled?plan.components.map(c=>({...c,enabled:false})):[];return plans;};assert.equal(await f.controller.compose(ids[0]),true);assert.deepEqual(f.color,f.initial);assert.equal(f.paints,0);assert.match(f.controller.state.status,/chưa cần hoặc chưa đủ dữ liệu/);assert.doesNotMatch(f.controller.state.status,/Đã phối ảnh/);}
});

test('reopening the rendered recovery group removes only that group from its base without rescanning',async()=>{
 const f=fixture();await f.controller.compose('natural');f.controller.apply();const artistic=f.color;await f.controller.compose(ids[0]);f.controller.setIntensity(73);f.controller.setBrightness(-20);const saved=f.controller.recipe('Lưu'),preview=f.color,group=preview.layers.at(-1).aiComposer.group;
 for(let i=0;i<3;i++){assert.equal(await f.controller.loadRecipe(saved,{adapt:false,recoveryGroup:group}),true);assert.deepEqual(f.color,preview);f.controller.setIntensity(0);assert.deepEqual(f.color,artistic);f.controller.setIntensity(73);assert.deepEqual(f.color,preview);}
 assert.equal(f.reads,1);assert.equal(f.workingReads,1);assert.equal(f.scans,1);assert.equal(f.controller.state.brightness,-20);
});

test('working-image changes and source geometry revisions invalidate recovery analysis without accepting stale fields',async()=>{
 const f=fixture();await f.controller.compose(ids[0]);f.mutate(color=>color.p.temp=.8);assert.equal(f.controller.sync(),false);await f.controller.compose(ids[1]);assert.equal(f.workingReads,2);assert.equal(f.scans,1);f.geometry();assert.equal(f.controller.sync(),false);await f.controller.compose(ids[0]);assert.equal(f.workingReads,3);assert.equal(f.scans,2);
});

test('working-image recognition overrides original coordinates only for the new recovery analysis',async()=>{
 const working={maps:null,faces:[]},f=fixture({working:()=>({data:new Uint8ClampedArray([88,70,60,255]),width:1,height:1,recognition:working})});assert.equal(await f.controller.compose(ids[0]),true);assert.ok(f.calls.analyze[0].opts.maps,'legacy source analysis keeps original recognition');assert.equal(f.calls.analyze[1].opts.maps,null);assert.deepEqual(f.calls.analyze[1].opts.faces,[]);assert.equal(f.calls.analyze[1].opts.lightRecovery,true);
});

test('atomic controls validate both axes before one paint and preserve legacy setter behavior',async()=>{
 const f=fixture();await f.controller.compose(ids[0]);const before=f.paints;assert.equal(f.controller.setControls({intensity:45,brightness:-30}),true);assert.equal(f.paints,before+1);assert.equal(f.controller.state.intensity,45);assert.equal(f.controller.state.brightness,-30);const saved=f.color;
 for(const patch of [{intensity:50,brightness:NaN},{intensity:'50'},{unknown:1},{},null])assert.equal(f.controller.setControls(patch),false);assert.deepEqual(f.color,saved);assert.equal(f.paints,before+1);
 const legacy=fixture();await legacy.controller.compose('natural');assert.equal(legacy.controller.setControls({brightness:2}),false);assert.equal(legacy.controller.setControls({intensity:33}),true);assert.equal(legacy.controller.setIntensity(50),true);assert.equal(legacy.controller.state.intensity,50);
});

test('temporary native mask parameters cannot release Composer ownership through a rejected slider update',async()=>{
 const f=fixture();await f.controller.compose(ids[0]);const before=f.color,canonical=f.controller.state.variants;let transient=true;f.host.transient=()=>transient;f.mutate(color=>color.p.temporaryMask=true);assert.equal(f.controller.setControls({intensity:45,brightness:20}),false);assert.deepEqual(f.controller.state.variants,canonical);f.mutate(color=>{delete color.p.temporaryMask;});transient=false;assert.equal(f.controller.setBrightness(-20),true);f.controller.setControls({intensity:100,brightness:0});assert.deepEqual(f.color,before);
});

test('v176: a layer added outside Composer (Nét mặt AI) is released at once with its own note, so the next style tap composes on top of it',async()=>{
 const face={id:'face-ai',p:{rayFaceAI:{version:2}},enabled:true};
 // Without the release the first tap after the outside edit is spent on noticing it.
 const old=fixture();await old.controller.compose(ids[0]);old.mutate(color=>color.layers.push(copy(face)));assert.equal(await old.controller.compose(ids[1]),false);
 const f=fixture();assert.equal(await f.controller.compose(ids[0]),true);assert.equal(f.controller.sync('ghi chú'),true,'nothing changed yet: still owned');
 f.mutate(color=>color.layers.push(copy(face)));assert.equal(f.controller.sync('Đã làm nét mặt AI.'),false);assert.equal(f.controller.state.status,'Đã làm nét mặt AI.');assert.equal(f.controller.state.active,false);
 assert.equal(await f.controller.compose(ids[1]),true,'one tap composes');assert.ok(f.color.layers.some(layer=>layer.id==='face-ai'),'the face layer stays in the new base');
 assert.equal(f.controller.sync(),true,'plain sync keeps the old ownership check');
});
