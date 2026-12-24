const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Recipes=require('../dist/darkroom/ai-composer-recipes.js'),Engine=require('../dist/darkroom/light-recovery-core.js');
const copy=value=>JSON.parse(JSON.stringify(value));
function descriptor(count=6){return{version:2,stage:'light',field:{cx:.5,cy:.3,rx:.8,ry:.7,angle:0,softness:.8},people:Array.from({length:count},(_,index)=>({id:'person-'+index,permission:{adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionX:.1+index*.1,adjustRegionY:.45,adjustRegionRX:.05,adjustRegionRY:.3,adjustRegionFeather:.3},ev:.7,confidence:.9,noise:.02})),sceneEV:.1,flashEV:.2,maxEV:1.5,mode:'soft',warmth:.1,brightnessEV:.5};}
function summary(){const metricKeys=['p05','p10','p50','p90','p95','p99','robustMean','shadowCoverage','highlightCoverage','clipR','clipG','clipB','lumaNoise','chromaNoise','noiseConfidence','edgeStrength','edgeConfidence','blackPoint','localContrast'],scoreKeys=['backlight','severeShadow','veil','flareStreak','lowLightNoise','mixedLight','trueBlur','clippingRisk','recognitionConfidence'];return{version:2,metrics:Object.fromEntries(metricKeys.map(key=>[key,.2])),scores:Object.fromEntries(scoreKeys.map(key=>[key,.2])),descriptor:descriptor(),measurements:Array.from({length:6},(_,index)=>({id:'person-'+index,focus:{cx:.1+index*.1,cy:.35,rx:.05,ry:.08},mean:.3,p10:.1,p50:.3,p90:.5,p95:.6,channelP95:.7,noise:.02,chromaNoise:.01,confidence:.9})),warnings:['lost-shadows']};}
function plan(){const p={rayRecovery:descriptor(),rayRecoveryAmount:1,rayRecoveryBrightness:0},focus={cx:.5,cy:.4,rx:.3,ry:.4},sun={x:.3,y:.1},leak={x:.1,y:.1};return{version:1,style:'recovery-auto-v2',seed:123,title:'Cứu sáng',basePreset:{id:'goc',name:'Gốc'},analysis:{mean:.3,recovery:{version:1,faces:[],personLightVersion:1},lightRecovery:summary()},components:[{id:'recovery-light',title:'Đèn',role:'light',enabled:false,p,focus,sun,leak,reason:'Theo ảnh',targetIntent:{role:'light',adaptive:true,baseline:{p:copy(p),focus:copy(focus),sun:copy(sun),leak:copy(leak)}}}]};}

test('all six recovery IDs round trip bounded descriptors, six people, brightness and edit baselines without changing legacy fields',()=>{
 for(const style of Recipes.recoveryStyles){const input=plan();input.style=style;const before=copy(input),saved=Recipes.create(input,{intensity:73,brightness:-42}),decoded=Recipes.decode(Recipes.encode(saved));assert.deepEqual(decoded,saved);assert.deepEqual(input,before);assert.equal(decoded.brightness,-42);assert.equal(decoded.intensity,73);assert.equal(decoded.components[0].enabled,false);assert.equal(decoded.analysis.lightRecovery.measurements.length,6);assert.deepEqual(decoded.analysis.recovery,{version:1,faces:[],personLightVersion:1});assert.deepEqual(decoded.components[0].p.rayRecovery,Engine.validate(input.components[0].p.rayRecovery));assert.deepEqual(decoded.components[0].targetIntent.baseline.p.rayRecovery,Engine.validate(input.components[0].p.rayRecovery));}
});

test('legacy recipes retain absent brightness and unknown brightness cannot silently alter legacy behavior',()=>{
 const input=plan();input.style='natural';delete input.analysis.lightRecovery;input.components[0].p={toneExposure:.2};input.components[0].targetIntent.baseline.p={toneExposure:.2};const saved=Recipes.create(input);assert.equal(Object.hasOwn(saved,'brightness'),false);assert.deepEqual(Recipes.decode(Recipes.encode(saved)),saved);assert.throws(()=>Recipes.validate({...saved,brightness:0}));
 const v2=Recipes.create(plan());delete v2.brightness;assert.equal(Recipes.validate(v2).brightness,0);for(const brightness of [-101,101,NaN,Infinity,'0'])assert.throws(()=>Recipes.validate({...v2,brightness}));
});

test('recovery imports reject unbounded people, pixels, raster masks, invalid enums, nonfinite values and nested foreign tools',()=>{
 const valid=Recipes.create(plan()),cases=[
  value=>value.analysis.lightRecovery.pixels=[1,2,3],value=>value.analysis.lightRecovery.metrics.lumaNoise=Infinity,value=>value.analysis.lightRecovery.scores.veil=-.1,
  value=>value.analysis.lightRecovery.measurements.push(...copy(value.analysis.lightRecovery.measurements)),value=>value.analysis.lightRecovery.measurements[1].id=value.analysis.lightRecovery.measurements[0].id,
  value=>value.analysis.lightRecovery.warnings=['unknown'],value=>value.analysis.lightRecovery.warnings=['weak-mask','weak-mask'],value=>value.analysis.lightRecovery.measurements[0].p50=.9,
  value=>value.components[0].p.rayRecovery.people.push(...copy(value.components[0].p.rayRecovery.people)),value=>value.components[0].p.rayRecovery.people[0].mask=new Uint8Array(4),
  value=>value.components[0].p.rayRecovery.people[0].permission.hair=1,value=>value.components[0].p.rayRecoveryAmount=1.1,value=>value.components[0].p.rayRecoveryBrightness=-1.1,
  value=>value.analysis.lightRecovery.descriptor.field.cx=NaN,value=>value.analysis.lightRecovery.version=3
 ];for(const mutate of cases){const value=copy(valid);mutate(value);assert.throws(()=>Recipes.validate(value));}
 const old=copy(valid);old.analysis.recovery.faces=Array.from({length:4},()=>({}));assert.throws(()=>Recipes.validate(old),'legacy three-face schema was not weakened');
});

test('deleted components and null native recovery defaults remain portable without resurrecting a pass',()=>{
 const input=plan();input.components=[];const saved=Recipes.create(input,{intensity:0,brightness:70});assert.deepEqual(Recipes.decode(Recipes.encode(saved)).components,[]);assert.equal(saved.intensity,0);assert.equal(saved.brightness,70);
 assert.deepEqual(Recipes.pickParameters({rayRecovery:null,rayRecoveryAmount:0,rayRecoveryBrightness:-.3,foreign:'ignored'}),{rayRecovery:null,rayRecoveryAmount:0,rayRecoveryBrightness:-.3});
});

test('the browser codec lazily reuses the versioned renderer validator and rejects descriptors when it is unavailable',()=>{
 const context={TextEncoder,RayLightRecovery:Engine};vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../dist/darkroom/ai-composer-recipes.js'),'utf8'),context);assert.equal(context.RayAIComposerRecipes.create(plan(),{brightness:23}).brightness,23);delete context.RayLightRecovery;assert.throws(()=>context.RayAIComposerRecipes.create(plan()),/chưa sẵn sàng/);
});

test('real analysis and planning keep all six group members portable while the legacy face schema stays at three',()=>{
 const Core=require('../dist/darkroom/ai-composer-core.js'),W=192,H=128,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=new Uint8Array(W*H),hair=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,u=x/W,v=y/H,k=Math.floor(u*6),center=(k+.5)/6,person=Math.abs(u-center)<.05&&v>.13&&v<.93;foreground[i]=person?255:0;skin[i]=person&&v<.35?255:0;data.set(person?[50,37,29,255]:[180,180,180,255],i*4);}
 const faces=Array.from({length:6},(_,k)=>{const x=(k+.5)/6;return[{x:x-.025,y:.18},{x:x+.025,y:.18},{x:x+.025,y:.33},{x:x-.025,y:.33}];}),analysis=Core.analyze(data,W,H,{maps:{width:W,height:H,foreground,skin,hair},faces,lightRecovery:true});
 assert.equal(analysis.recovery.faces.length,3);assert.equal(analysis.lightRecovery.measurements.length,6);assert.equal(analysis.lightRecovery.descriptor.people.length,6);
 const generated=Core.generate(analysis,{style:'recovery-auto-v2',seed:77}),saved=Recipes.create(generated[0],{intensity:75,brightness:-20}),decoded=Recipes.decode(Recipes.encode(saved));assert.equal(generated.length,1);assert.equal(decoded.analysis.lightRecovery.measurements.length,6);assert.equal(decoded.analysis.lightRecovery.descriptor.people.length,6);assert.equal(decoded.brightness,-20);
});

test("v234: dấu 'grazed' của phép đo và khóa 'even' của lớp đèn đi qua công thức lưu nguyên vẹn; giá trị lạ bị từ chối",()=>{
 const input=plan();input.analysis.lightRecovery.measurements[0].deep=input.analysis.lightRecovery.measurements[0].grazed=1;for(const d of [input.components[0].p.rayRecovery,input.components[0].targetIntent.baseline.p.rayRecovery])if(d)d.deep=d.even=1;
 const saved=Recipes.create(input),out=Recipes.decode(Recipes.encode(saved));assert.equal(out.analysis.lightRecovery.measurements[0].grazed,1);assert.equal(out.components[0].p.rayRecovery.even,1);assert.ok(!('grazed'in out.analysis.lightRecovery.measurements[1]));
 const bad=copy(saved);bad.analysis.lightRecovery.measurements[0].grazed=2;assert.throws(()=>Recipes.validate(bad));const odd=copy(saved);odd.components[0].p.rayRecovery.even='1';assert.throws(()=>Recipes.validate(odd));
});
test("v213: dấu 'deep' của phép đo và của lớp đèn đi qua công thức lưu nguyên vẹn; giá trị lạ bị từ chối",()=>{
 const input=plan();input.analysis.lightRecovery.measurements[0].deep=1;for(const d of [input.components[0].p.rayRecovery,input.components[0].targetIntent.baseline.p.rayRecovery])if(d)d.deep=1;
 const saved=Recipes.create(input),out=Recipes.decode(Recipes.encode(saved));assert.equal(out.analysis.lightRecovery.measurements[0].deep,1);assert.equal(out.components[0].p.rayRecovery.deep,1);assert.ok(!('deep'in out.analysis.lightRecovery.measurements[1]));
 const bad=copy(saved);bad.analysis.lightRecovery.measurements[0].deep=2;assert.throws(()=>Recipes.validate(bad));const odd=copy(saved);odd.components[0].p.rayRecovery.deep='1';assert.throws(()=>Recipes.validate(odd));
});
