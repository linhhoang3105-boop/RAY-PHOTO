const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Recovery=require('../dist/darkroom/light-recovery-core.js'),Restoration=require('../dist/darkroom/light-recovery-restoration.js'),Scope=require('../dist/darkroom/adjust-scope-core.js');
const clone=value=>JSON.parse(JSON.stringify(value)),source=fs.readFileSync(require.resolve('../dist/darkroom/light-recovery-core.js'),'utf8');
function descriptor(stage='noise',scope='scene',guidanceKey){return{version:2,stage,field:{cx:.46,cy:.38,rx:.6,ry:.7,angle:8,softness:.8},people:[],sceneEV:0,flashEV:0,maxEV:2,mode:'natural',warmth:0,brightnessEV:.7,...(guidanceKey?{guidanceKey}:{}),...(stage==='light'?{}:{restoration:{version:2,stage,strength:.8,lumaNoise:.03,chromaNoise:.025,confidence:.9,preserveGrain:false,blur:.1,clippingRisk:.02,scope}})};}
function photo(W=64,H=80,base=[105,82,68],noisy=false){const data=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const n=noisy?((Math.imul(x+3,37)^Math.imul(y+11,53))%17)-8:0,i=(y*W+x)*4;data.set([base[0]+n,base[1]+n,base[2]+n,255],i);}return{width:W,height:H,data};}
const copied=image=>({...image,data:image.data.slice()});
function browser(helper){const context={RayAdjustScope:Scope,RayLightRecoveryRestoration:helper};vm.createContext(context);vm.runInContext(source,context);return context.RayLightRecovery;}
function permission(){return{adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionX:.5,adjustRegionY:.5,adjustRegionRX:.35,adjustRegionRY:.42,adjustRegionFeather:.5};}

test('restoration descriptors validate their bounded options and matching stage without changing light descriptors',()=>{
 for(const stage of ['noise','veil','detail']){const p=descriptor(stage),valid=Recovery.validate(p);assert.deepEqual(valid,p);assert.notEqual(valid.restoration,p.restoration);}
 assert.deepEqual(Recovery.validate(descriptor('light')),descriptor('light'));
 for(const mutation of [p=>p.restoration.stage='detail',p=>p.restoration.scope='mask-upload',p=>p.restoration.raster=[1,2],p=>p.restoration.strength=NaN,p=>p.guidanceKey='private pixels and spaces',p=>p.guidanceKey='x'.repeat(129)]){const p=descriptor();mutation(p);assert.throws(()=>Recovery.validate(p));}
 assert.throws(()=>Recovery.validate({...descriptor('light'),restoration:descriptor().restoration}));
 const missing=browser(undefined);assert.throws(()=>missing.validate(descriptor()),/Chưa tải/);assert.doesNotThrow(()=>missing.validate(descriptor('light')));
});

test('scene restoration matches the real helper with exactly one user coverage composite',()=>{
 const original=photo(64,80,[105,82,68],true),p=descriptor(),area=(x,y)=>x<24?0:y<40?.35:1,expected=copied(original),actual=copied(original);
 Restoration.apply(expected,p.restoration,{amount:.65,area});Recovery.apply(actual,p,{amount:.65,brightness:1,area});assert.deepEqual(actual.data,expected.data);
 let changed=0;for(let i=0;i<actual.data.length;i++)if(actual.data[i]!==original.data[i])changed++;assert.ok(changed>0,'the fixture exercises denoising rather than a neutral helper');
 for(let y=0;y<80;y++)for(let x=0;x<24;x++){const i=(y*64+x)*4;assert.deepEqual(actual.data.slice(i,i+4),original.data.slice(i,i+4));}
});

test('people and field restoration dispatch one normalized effective coverage and preserve helper output',()=>{
 const calls=[],engine=browser({validate:Restoration.validate,apply(image,options,context){calls.push({options,context});image.data.fill(99);return image;}}),original=photo(),area=()=>.4,p=descriptor('veil','people'),region=permission();
 p.people=[{id:'a',permission:region,ev:1,confidence:1,noise:0},{id:'b',permission:clone(region),ev:1,confidence:1,noise:0}];const out=copied(original);engine.apply(out,p,{amount:.7,area});
 assert.equal(calls.length,1);assert.equal(calls[0].context.amount,.7);assert.ok(out.data.every(v=>v===99),'the engine must not blend helper output a second time');
 const at=Scope.weight(region,64,80);for(const [x,y]of [[0,0],[20,20],[32,40],[52,68]])assert.ok(Math.abs(calls[0].context.area(x,y)-.4*Math.min(1,2*at(x,y)))<1e-7);
 const field=descriptor('detail','field');engine.apply(copied(original),field,{area});const f=calls[1].context.area;for(const [x,y]of [[0,0],[32,40],[63,79]])assert.ok(Math.abs(f(x,y)-.4*Recovery.field(field.field,(x+.5)/64,(y+.5)/80,64/80))<1e-12);
 const empty=descriptor('veil','people');engine.apply(copied(original),empty,{area});assert.equal(calls[2].context.area(32,40),0,'missing people do not become a guessed whole-image mask');
});

test('a group freezes its pre-processing guide, permission and material across upstream amount and brightness edits',()=>{
 const references=[],engine=browser({validate:Restoration.validate,apply(image,options,context){references.push(context.reference);for(let i=0;i<image.data.length;i+=4)for(let c=0;c<3;c++)image.data[i+c]=Math.min(250,image.data[i+c]+Math.round(context.amount*65));return image;}}),token={},original=photo(64,80),key='recovery-picture-natural-12',noise=descriptor('noise','scene',key),light=descriptor('light','scene',key),region=permission();
 light.people=[{id:'p',permission:region,skinRegion:{...region,adjustRegionY:.3,adjustRegionRY:.18},ev:1,confidence:.95,noise:.02}];engine.setSource(token,'64x80');
 const a=copied(original),b=copied(original),first={},second={};engine.apply(a,noise,{amount:.2});const frozen=references[0].data.slice();engine.apply(a,light,{brightness:-.5,debug:first});engine.apply(b,noise,{amount:.9});engine.apply(b,light,{brightness:.8,debug:second});
 assert.equal(references[0],references[1]);assert.deepEqual(references[0].data,frozen);assert.deepEqual(new Uint8ClampedArray(references[0].data),original.data,'the first restoration input was captured before it changed pixels');
 for(const field of ['field','coverage','material','protection'])assert.deepEqual(first[field],second[field],field+' uses immutable group guidance rather than the slider-dependent processed input');
 assert.notDeepEqual(a.data,b.data,'freezing guidance does not freeze the actual output');
 const moved=clone(light);moved.people[0].permission.adjustRegionX=.7;const third={};engine.apply(copied(original),moved,{debug:third});assert.notDeepEqual(first.coverage,third.coverage,'manual permission geometry can change without replacing the RGB reference');assert.deepEqual(references[0].data,frozen);
 engine.setSource({},'64x80');const different=photo(64,80,[10,10,10]),fourth={};engine.apply(different,noise);engine.apply(different,light,{debug:fourth});assert.notEqual(references[0],references.at(-1));assert.notDeepEqual(first.material,fourth.material,'a new source cannot inherit material samples from the previous picture');
});

test('guidance references are bounded, use LRU eviction, and clear on source geometry changes',()=>{
 const seen=[],engine=browser({validate:Restoration.validate,apply(image,options,context){seen.push(context.reference);return image;}}),token={},original=photo(900,600);engine.setSource(token,'900x600');
 const run=key=>engine.apply(copied(original),descriptor('noise','scene',key));engine.apply(copied(original),descriptor('noise','scene','zero'),{amount:0});assert.equal(seen.length,0);
 for(const key of ['a','b','c','a','d','b'])run(key);assert.equal(seen[0],seen[3]);assert.notEqual(seen[1],seen[5],'the least recently used fourth reference replaces b');for(const ref of seen){assert.ok(Math.max(ref.width,ref.height)<=512);assert.equal(ref.data.length,ref.width*ref.height*4);assert.ok(ref.data.byteLength<original.data.byteLength);}
 engine.setSource(token,'600x900');run('a');assert.notEqual(seen[0],seen.at(-1),'a crop/rotate geometry token invalidates the old reference');
 const none=descriptor();engine.apply(copied(original),none);assert.equal(seen.at(-1),null,'descriptors without guidanceKey retain their original uncached-input semantics');
});

test('the native pixel adapter identifies the retained source independently of preview and export buffer size',()=>{
 const sources=[],first={width:1200,height:1600},next={width:1200,height:1600},context={P:{},source:first,bodyWarp(){},RayAdjustScope:{scoped:()=>false},RayLightRecovery:{defaults:{rayRecovery:null,rayRecoveryAmount:1,rayRecoveryBrightness:0},active:p=>!!p.rayRecovery,setSource:(source,geometry)=>sources.push({source,geometry}),apply:image=>image}};
 vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../dist/darkroom/light-recovery-adapter.js'),'utf8'),context);context.P.rayRecovery=descriptor('light');
 const ctx={getImageData(x,y,W,H){return photo(W,H);},putImageData(){}};context.bodyWarp(ctx,24,32);context.bodyWarp(ctx,48,64);assert.equal(sources[0].source,first);assert.equal(sources[1].source,first);assert.equal(sources[0].geometry,'1200x1600');assert.equal(sources[1].geometry,'1200x1600','changing render resolution cannot reset source guidance');
 context.source=next;context.bodyWarp(ctx,24,32);assert.equal(sources[2].source,next,'a new photo with identical dimensions remains a new source');next.width=1600;next.height=1200;context.bodyWarp(ctx,24,32);assert.equal(sources[3].geometry,'1600x1200','in-place geometry changes invalidate through a separate token');
 context.P.rayRecovery=null;context.source={width:80,height:90};context.bodyWarp(ctx,24,32);assert.equal(sources.at(-1).source,context.source,'a neutral render still releases the previous photo reference and guide');
});
