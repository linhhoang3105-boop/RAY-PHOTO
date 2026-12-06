const {test}=require('node:test'),assert=require('node:assert/strict');
const Review=require('../dist/darkroom/ai-light-recovery-review.js'),Scope=require('../dist/darkroom/adjust-scope-core.js'),Engine=require('../dist/darkroom/light-recovery-core.js');
const copy=v=>JSON.parse(JSON.stringify(v));
function image(rgb=[70,60,50]){const width=96,height=128,data=new Uint8ClampedArray(width*height*4);for(let i=0;i<data.length;i+=4)data.set([...rgb,255],i);return{width,height,data};}
function fixture(){
 const permission={adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionX:.5,adjustRegionY:.5,adjustRegionRX:.25,adjustRegionRY:.35,adjustRegionFeather:.1},descriptor={version:2,stage:'light',field:{cx:.5,cy:.5,rx:.5,ry:.6,angle:0,softness:.8},people:[{id:'person-0',permission,skinRegion:permission,ev:1.8,confidence:.95,noise:0}],sceneEV:0,flashEV:.1,maxEV:2.4,mode:'natural'},p={rayRecovery:descriptor,rayRecoveryAmount:1,rayRecoveryBrightness:0},component={id:'recovery-light',title:'Ánh sáng',role:'light',enabled:true,p,focus:{cx:.5,cy:.5,rx:.5,ry:.6},sun:{x:.5,y:.1},leak:{x:.1,y:.1}};component.targetIntent={role:'light',adaptive:true,baseline:{p:copy(p),focus:copy(component.focus),sun:copy(component.sun),leak:copy(component.leak)}};
 return{version:1,id:'review-test',style:'recovery-auto-v2',components:[component],analysis:{lightRecovery:{metrics:{p50:60/255},measurements:[{id:'person-0',focus:{cx:.5,cy:.5,rx:.15,ry:.2},p50:60/255}]}}};
}
test('a real bounded light render passes without another scan or changing its canonical proposal',()=>{
 const before=image(),after={...before,data:new Uint8ClampedArray(before.data)},plan=fixture(),saved=JSON.stringify(plan);Engine.apply(after,plan.components[0].p.rayRecovery);const result=Review.check(plan,before,after,{preLight:before,lightOnly:after});
 assert.equal(result.plan,null);assert.deepEqual(result.metrics.flags,[]);assert.equal(JSON.stringify(plan),saved);assert.ok(result.metrics.medianFaceEV>.15);assert.equal(result.metrics.newClippedPixels,0);
});
test('an unsafe new clipping result reduces only the responsible group, then disables it on the last bounded retry',()=>{
 const before=image(),after={...before,data:new Uint8ClampedArray(before.data)},plan=fixture();plan.components.push({id:'manual',enabled:true,p:{contrast:.2},title:'Manual'});for(let i=0;i<24*4;i+=4)after.data.set([255,255,255,255],i);
 const first=Review.check(plan,before,after);assert.ok(first.metrics.flags.includes('clipping'));assert.ok(first.plan.components[0].p.rayRecovery.people[0].ev<plan.components[0].p.rayRecovery.people[0].ev);assert.deepEqual(first.plan.components[1],plan.components[1]);
 const last=Review.check(first.plan,before,after,{iteration:1});assert.equal(last.plan.components[0].enabled,false);assert.deepEqual(last.plan.components[1],plan.components[1]);
});
test('thin bright background rings are checked at P95 rather than hidden by a zero median',()=>{
 const before=image([90,90,90]),after={...before,data:new Uint8ClampedArray(before.data)},plan=fixture(),at=Scope.weight(plan.components[0].p.rayRecovery.people[0].permission,96,128);
 for(let y=0;y<128;y++)for(let x=0;x<96;x++){const r=Math.sqrt(((x/96-.5)/.25)**2+((y/128-.5)/.35)**2);if(at(x,y)<.01&&r>1&&r<1.13)after.data.set([140,140,140,255],(y*96+x)*4);}
 const result=Review.check(plan,before,after,{preLight:before,lightOnly:after});assert.ok(result.metrics.halo.nearCount>=12);assert.ok(result.metrics.flags.includes('boundary'));assert.ok(result.plan);
});
test('boundary QC samples the rendered permission raster rather than rebuilding a coarse mask',()=>{
 const width=384,height=512,before={width,height,data:new Uint8ClampedArray(width*height*4)};for(let i=0;i<before.data.length;i+=4)before.data.set([90,90,90,255],i);
 const plan=fixture(),permission={adjustRegion:'in',adjustRegionShape:'freehand',adjustRegionFeather:.18,adjustRegionStrokes:[{mode:'lasso',size:.004,points:[[.25,.2],[.75,.2],[.75,.8],[.25,.8],[.25,.2]]}]};plan.components[0].p.rayRecovery.people[0].permission=permission;
 const at=Scope.weight(permission,width,height),after={...before,data:new Uint8ClampedArray(before.data)};for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4,value=90+Math.round(90*at(x,y));for(let c=0;c<3;c++)after.data[i+c]=value;}
 const result=Review.check(plan,before,after,{preLight:before,lightOnly:after});assert.deepEqual(result.metrics.flags,[],'a valid high-resolution feather must not be mistaken for a new background ring');assert.equal(result.metrics.halo.nearP95,0);assert.equal(result.plan,null);
});
test('post-veil metering preserves the same target and geometry within a bounded EV correction',()=>{
 const plan=fixture(),before=JSON.stringify(plan),proxy=image([65,55,45]),out=Review.retarget(plan,proxy,plan.analysis);assert.notEqual(out,plan);assert.equal(JSON.stringify(plan),before);
 const old=plan.components[0].p.rayRecovery,fresh=out.components[0].p.rayRecovery;assert.deepEqual(fresh.field,old.field);assert.deepEqual(fresh.people[0].permission,old.people[0].permission);assert.ok(fresh.people[0].ev>old.people[0].ev&&fresh.people[0].ev<=old.people[0].ev+.25);assert.deepEqual(out.components[0].targetIntent.baseline.p,out.components[0].p);
});
test('a brightening request with almost no actual face response is reported instead of silently increasing EV',()=>{
 const plan=fixture(),before=image(),after={...before,data:new Uint8ClampedArray(before.data)},result=Review.check(plan,before,after);assert.equal(result.metrics.underfilled,true);assert.equal(result.plan,null);assert.match(result.status,/chưa đủ tín hiệu/);
});
test('subvisual changes on a dark source are reported honestly without raising gain or disabling safe stages',()=>{
 const plan=fixture(),before=image(),after={...before,data:new Uint8ClampedArray(before.data)};plan.components[0].p.rayRecovery.people[0].ev=.03;for(let i=0;i<after.data.length;i+=4)for(let c=0;c<3;c++)after.data[i+c]++;
 const saved=JSON.stringify(plan),result=Review.check(plan,before,after);assert.equal(result.metrics.meanAbsRGBBytes,1);assert.equal(result.metrics.maxAbsRGBBytes,1);assert.equal(result.metrics.changedPixels,before.width*before.height);assert.equal(result.metrics.nearIdentity,true);assert.equal(result.metrics.needsRecovery,true);assert.ok(result.metrics.expectedExposureEV>.25);assert.match(result.status,/chưa tạo được thay đổi rõ/);assert.equal(result.plan,null);assert.deepEqual(result.metrics.flags,[]);assert.equal(JSON.stringify(plan),saved);
});
test('a valid tiny correction on an adequately exposed source is not reported as failed recovery',()=>{
 const plan=fixture(),before=image([140,130,120]),after={...before,data:new Uint8ClampedArray(before.data)};plan.components[0].p.rayRecovery.people[0].ev=.03;plan.analysis.lightRecovery.metrics={p50:130/255,robustMean:130/255};plan.analysis.lightRecovery.measurements[0].p50=130/255;for(let i=0;i<after.data.length;i+=4)for(let c=0;c<3;c++)after.data[i+c]++;
 const result=Review.check(plan,before,after);assert.equal(result.metrics.nearIdentity,true);assert.equal(result.metrics.needsRecovery,false);assert.equal(result.metrics.expectedExposureEV,0);assert.match(result.status,/chưa cần bù sáng/);assert.doesNotMatch(result.status,/chưa tạo được/);assert.equal(result.plan,null);assert.deepEqual(result.metrics.flags,[]);
});
test('a useful face fill is recognized even when its small area barely changes the whole-frame average',()=>{
 const plan=fixture(),d=plan.components[0].p.rayRecovery,before=image(),after={...before,data:new Uint8ClampedArray(before.data)};d.people[0].permission={...d.people[0].permission,adjustRegionRX:.08,adjustRegionRY:.10};d.people[0].skinRegion=d.people[0].permission;plan.analysis.lightRecovery.measurements[0].focus={cx:.5,cy:.5,rx:.05,ry:.07};Engine.apply(after,d);
 const result=Review.check(plan,before,after);assert.ok(result.metrics.meanAbsRGBBytes<1.5);assert.ok(result.metrics.medianFaceEV>.15);assert.equal(result.metrics.nearIdentity,false);assert.doesNotMatch(result.status,/chưa tạo được/);assert.equal(result.plan,null);assert.deepEqual(result.metrics.flags,[]);
});
test('an unchanged empty proposal and tiny proxies are safe, while mismatched sizes are rejected',()=>{
 const p={components:[]},before=image(),result=Review.check(p,before,before);assert.equal(result.plan,null);assert.deepEqual(result.metrics.flags,[]);assert.match(result.status,/chưa cần hoặc chưa đủ dữ liệu/);const one={width:1,height:1,data:new Uint8ClampedArray([40,40,40,255])};assert.doesNotThrow(()=>Review.check(fixture(),one,one));assert.throws(()=>Review.check(p,before,one));
});
