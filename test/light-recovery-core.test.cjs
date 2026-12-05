const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Recovery=require('../dist/darkroom/light-recovery-core.js'),Scope=require('../dist/darkroom/adjust-scope-core.js'),Layers=require('../dist/darkroom/effect-layers.js');
const clone=value=>JSON.parse(JSON.stringify(value));
function plan(){return{version:2,stage:'light',field:{cx:.5,cy:.4,rx:.6,ry:.7,angle:0,softness:.8},people:[{id:'person-0',permission:{adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionX:.5,adjustRegionY:.5,adjustRegionRX:.45,adjustRegionRY:.48,adjustRegionFeather:.3},ev:.7,confidence:1,noise:0}],sceneEV:0,flashEV:0,maxEV:2,mode:'natural',brightnessEV:.7,warmth:0};}
function photo(W=20,H=20,level=140){const data=new Uint8ClampedArray(W*H*4);for(let i=0;i<data.length;i+=4)data.set([level,level,level,255],i);return{width:W,height:H,data};}

test('v2 descriptors strictly bound portable geometry and people without accepting pixels, accessors or foreign keys',()=>{
 const input=plan(),result=Recovery.validate(input);assert.deepEqual(result,input);assert.notEqual(result.people[0].permission,input.people[0].permission);
 for(const change of [p=>p.raster=[1,2],p=>p.field.rx=0,p=>p.people[0].noise=NaN,p=>p.people.push(clone(p.people[0])),p=>p.people=Array.from({length:11},(_,i)=>({...clone(p.people[0]),id:'person-'+i})),p=>p.people[0].permission.adjustRegion='out',p=>p.people[0].permission.adjustRegionStack=[{adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionStack:[]}],p=>p.brightnessEV=1]){const bad=plan();change(bad);assert.throws(()=>Recovery.validate(bad),/không hợp lệ/);}
 const access=plan();Object.defineProperty(access.field,'cx',{enumerable:true,get(){throw Error('getter must never run');}});assert.throws(()=>Recovery.validate(access),/không hợp lệ/);
 const crossRealm=vm.runInNewContext('('+JSON.stringify(input)+')');assert.deepEqual(Recovery.validate(crossRealm),input);
});

test('null, zero strength and a zero-energy light preserve every byte including alpha and clipped pixels',()=>{
 const original=photo();original.data.set([255,254,0,87],0);
 for(const [descriptor,options]of [[null,{}],[plan(),{amount:0}],[{...plan(),people:[{...plan().people[0],ev:0}]},{}]]){const image={...original,data:original.data.slice()};Recovery.apply(image,descriptor,options);assert.deepEqual(image.data,original.data);}
 assert.deepEqual(Recovery.expose([.97,.04,.18],0),[.97,.04,.18]);
 for(const ev of [.1,1,4]){const source=[.80,.50,.25],shown=Recovery.expose(source,ev);assert.ok(Math.max(...shown)<1);assert.ok(shown[0]>=source[0]);assert.ok(Math.abs(shown[0]/shown[1]-source[0]/source[1])<1e-12);}
});

test('brightness and strength always use the same geometry and snapshot with a scene-only fallback',()=>{
 const original=photo(),descriptor=plan(),results=[];
 for(const brightness of [-1,0,1,0,-1]){const image={...original,data:original.data.slice()},debug={};Recovery.apply(image,descriptor,{amount:.75,brightness,debug});results.push({data:image.data,field:debug.field});}
 assert.deepEqual(results[0].data,results[4].data);assert.deepEqual(results[1].data,results[3].data);for(const result of results)assert.deepEqual(result.field,results[0].field);
 const center=(10*20+10)*4;assert.ok(results[0].data[center]<=results[1].data[center]);assert.ok(results[1].data[center]<=results[2].data[center]);
 const scene={...plan(),people:[],sceneEV:.15},dark=photo(),bright=photo();Recovery.apply(dark,scene,{brightness:-1});Recovery.apply(bright,scene,{brightness:1});assert.ok(dark.data[0]<140);assert.ok(bright.data[0]>140);
});

test('the native adapter consumes user coverage once and Scope never performs a second sRGB blend',()=>{
 let calls=0,weights=0;const P={},original=photo(12,12),image={...original,data:original.data.slice()},area=(x)=>x<6?0:.5;
 const context={P,RayLightRecovery:Recovery,RayAdjustScope:{scoped:Scope.scoped,weight(){weights++;return area;}},bodyWarp(){calls++;}};vm.createContext(context);
 vm.runInContext(fs.readFileSync(require.resolve('../dist/darkroom/light-recovery-adapter.js'),'utf8'),context);
 Object.assign(P,{rayRecovery:plan(),rayRecoveryAmount:1,rayRecoveryBrightness:0,adjustRegion:'in'});
 const ctx={getImageData(){return{...image,data:image.data.slice()};},putImageData(next){image.data.set(next.data);}};context.bodyWarp(ctx,12,12);
 const expected={...original,data:original.data.slice()};Recovery.apply(expected,P.rayRecovery,{area});assert.deepEqual(image.data,expected.data);assert.equal(calls,1);assert.equal(weights,1);assert.equal(Scope.scoped(P),true);assert.equal(Scope.pointwise(P),false);
 let renders=0;const target={},src={width:12,height:12};assert.equal(Scope.renderScoped(target,src,P,()=>{renders++;return target;},()=>{throw Error('No second baseline/coverage pass');}),target);assert.equal(renders,1);
 assert.equal(Scope.neutral(P).rayRecovery,null);assert.equal(Layers.cleared(P).rayRecovery,null);assert.equal(Layers.active(P),true);assert.equal(Layers.active({...P,rayRecoveryAmount:0}),false);
});
