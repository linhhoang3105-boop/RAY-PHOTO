/* Existing RAY colour tools reused by optional v2 lighting, never by legacy recipes. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Light=require('../dist/darkroom/light-recovery-core.js'),Scope=require('../dist/darkroom/adjust-scope-core.js'),Tone=require('../dist/darkroom/tone-core.js'),Core=require('../dist/darkroom/ai-composer-core.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js');
const copy=v=>JSON.parse(JSON.stringify(v)),lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},Y=(d,i)=>.2126*lin(d[i])+.7152*lin(d[i+1])+.0722*lin(d[i+2]),quantile=(a,q=.5)=>{a.sort((x,y)=>x-y);return a[Math.floor(a.length*q)]||0;};
function fixture(W=128,H=160){
 const permission={adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:.5,adjustRegionY:.52,adjustRegionRX:.22,adjustRegionRY:.43,adjustRegionFeather:.15},skinRegion={...permission,adjustRegionY:.32,adjustRegionRY:.16,adjustRegionFeather:0},data=new Uint8ClampedArray(W*H*4),at=Scope.weight(permission,W,H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=at(x,y),rgb=y/H<.55?[35,52,33]:[8,10,9],bg=[160,145,130];data.set([...bg.map((v,c)=>Math.round(v*(1-a)+rgb[c]*a)),255],(y*W+x)*4);}
 const descriptor={version:2,stage:'light',field:{cx:.5,cy:.35,rx:.8,ry:.9,angle:0,softness:.8},people:[{id:'p',permission,skinRegion,ev:1.7,confidence:.95,noise:0}],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:.7};return{image:{width:W,height:H,data},descriptor};
}
function render(f,descriptor=f.descriptor,options={}){Light.setSource({fixture:true});const image={...f.image,data:f.image.data.slice()};Light.apply(image,descriptor,options);return image;}
function balanced(f){const d=copy(f.descriptor);d.people[0].balance={color:'#ff00ff',amount:.28};return d;}
test('native skinBalance is exposed without replacing its existing bounded tone-colour output',()=>{
 assert.equal(typeof Core.skinBalance,'function');const p=Core.skinBalance({mean:.2,warmCast:-.03,tintCast:-.10},1.7,.35,{minHue:8,maxHue:38,minSat:.1,maxSat:.5});assert.ok(p?.toneLocalColorAmount>0);assert.match(p.toneLocalColor,/^#[0-9a-f]{6}$/);assert.equal(p.toneLocalEV,0);assert.equal(p.toneLocalMode,'all');
});
test('balance imports reject pixels, foreign keys, nonfinite amounts and invalid colour syntax while old descriptors remain unchanged',()=>{
 const f=fixture(),d=balanced(f);assert.deepEqual(Light.validate(f.descriptor),f.descriptor);assert.deepEqual(Light.validate(d),d);
 for(const value of [{color:'#ff00ff',amount:.301},{color:'#ff00ff',amount:NaN},{color:'#ff00ff',amount:Infinity},{color:'magenta',amount:.2},{color:'#f0f',amount:.2},{color:'#ff00ff',amount:.2,pixels:[1]}]){const bad=copy(d);bad.people[0].balance=value;assert.throws(()=>Light.validate(bad));}
 const bad=copy(d);Object.defineProperty(bad.people[0].balance,'amount',{enumerable:true,get(){throw Error('must not invoke getter');}});assert.throws(()=>Light.validate(bad),/không hợp lệ/);
});
test('absent/zero colour balance and zero group energy keep exact preexisting pixels and alpha',()=>{
 const f=fixture(),plain=render(f),zero=balanced(f);zero.people[0].balance.amount=0;assert.deepEqual(render(f,zero).data,plain.data);assert.deepEqual(render(f,balanced(f),{amount:0}).data,f.image.data);
 const noEnergy=balanced(f);noEnergy.people[0].ev=0;assert.deepEqual(render(f,noEnergy).data,f.image.data,'balance does not silently act when no light was requested');
});
test('optional balance reuses native Tone curves, corrects measured green skin, and preserves linear luminance',()=>{
 const f=fixture(),d=balanced(f),plain=render(f),original=Tone.exposureLUT;let calls=0;Tone.exposureLUT=function(...args){calls++;return original(...args);};let output;try{output=render(f,d);}finally{Tone.exposureLUT=original;}
 assert.equal(calls,3,'exactly one existing RAY exposure table per channel/person');const changes=[],lumaError=[];
 for(let y=35;y<75;y++)for(let x=50;x<78;x++){const i=(y*f.image.width+x)*4,s=plain.data[i]+plain.data[i+1]+plain.data[i+2],t=output.data[i]+output.data[i+1]+output.data[i+2];changes.push(plain.data[i+1]/s-output.data[i+1]/t);lumaError.push(Math.abs(Math.log2((Y(output.data,i)+1e-8)/(Y(plain.data,i)+1e-8))));}
 assert.ok(quantile(changes)>.02,'the measured green cast receives a real blue/pink correction');assert.ok(quantile(lumaError)<.025,'colour correction is not a second brightness boost');assert.ok(quantile(lumaError,.99)<.06);
});
test('colour uses the same permission, observed skin material and alpha while preserving background, coat and bright whites',()=>{
 const f=fixture();f.image.data[3]=0;const W=f.image.width,H=f.image.height;for(let y=28;y<33;y++)for(let x=58;x<67;x++)f.image.data.set([255,255,255,255],(y*W+x)*4);
 const d=balanced(f),plain=render(f),output=render(f,d),at=Scope.weight(d.people[0].permission,W,H);let coat=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;assert.equal(output.data[i+3],f.image.data[i+3]);if(at(x,y)===0)assert.deepEqual(output.data.slice(i,i+4),f.image.data.slice(i,i+4));if(y>115&&f.image.data[i]===8&&f.image.data[i+1]===10&&f.image.data[i+2]===9&&at(x,y)>.99){coat++;assert.deepEqual(output.data.slice(i,i+4),plain.data.slice(i,i+4),'black cloth is not painted pink');}if(f.image.data[i]===255&&f.image.data[i+1]===255&&f.image.data[i+2]===255)assert.deepEqual(output.data.slice(i,i+4),plain.data.slice(i,i+4));assert.ok(Math.max(...output.data.slice(i,i+3))<255||Math.max(...f.image.data.slice(i,i+3))===255);}
 assert.ok(coat>100);
});
test('a missing semantic neck mask does not introduce a colour seam in the same observed skin material',()=>{
 const f=fixture(),d=balanced(f);d.people[0].skinRegion.adjustRegionY=.25;d.people[0].skinRegion.adjustRegionRY=.2;const output=render(f,d),W=f.image.width,x=64,a=(71*W+x)*4,b=(72*W+x)*4;
 assert.deepEqual(f.image.data.slice(a,a+4),f.image.data.slice(b,b+4));for(let c=0;c<3;c++)assert.ok(Math.abs(output.data[a+c]-output.data[b+c])<=1,'material remains continuous beyond the semantic skin edge');
});
test('overlapping people normalize colour ownership instead of adding the same correction twice',()=>{
 const f=fixture(),one=balanced(f);one.people[0].permission={adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:.5,adjustRegionY:.5,adjustRegionRX:2,adjustRegionRY:2,adjustRegionFeather:0};const two=copy(one);two.people.push({...copy(two.people[0]),id:'p2'});assert.deepEqual(render(f,one).data,render(f,two).data);
});
test('portable balance and optional cast measurements round trip while old recipes keep absent fields absent',()=>{
 const f=fixture(),d=balanced(f),metricKeys=['p05','p10','p50','p90','p95','p99','robustMean','shadowCoverage','highlightCoverage','clipR','clipG','clipB','lumaNoise','chromaNoise','noiseConfidence','edgeStrength','edgeConfidence','blackPoint','localContrast'],scoreKeys=['backlight','severeShadow','veil','flareStreak','lowLightNoise','mixedLight','trueBlur','clippingRisk','recognitionConfidence'],m={id:'p',focus:{cx:.5,cy:.3,rx:.1,ry:.1},mean:.2,p10:.1,p50:.2,p90:.3,p95:.4,channelP95:.4,noise:0,chromaNoise:0,confidence:.95,warmCast:-.05,tintCast:-.1};
 const plan={style:'recovery-auto-v2',seed:1,title:'Balance',basePreset:{id:'goc',name:'Gốc'},analysis:{lightRecovery:{version:2,metrics:Object.fromEntries(metricKeys.map(k=>[k,.2])),scores:Object.fromEntries(scoreKeys.map(k=>[k,.2])),descriptor:d,measurements:[m],warnings:[]}},components:[{id:'light',title:'Light',role:'light',enabled:true,p:{rayRecovery:d,rayRecoveryAmount:1,rayRecoveryBrightness:0},focus:{cx:.5,cy:.3,rx:.4,ry:.4},sun:{x:.5,y:0},leak:{x:0,y:0}}]};
 const saved=Recipes.create(plan);assert.deepEqual(Recipes.decode(Recipes.encode(saved)),saved);const old=copy(saved);delete old.analysis.lightRecovery.measurements[0].warmCast;delete old.analysis.lightRecovery.measurements[0].tintCast;assert.deepEqual(Recipes.decode(Recipes.encode(old)),old);
 for(const key of ['warmCast','tintCast']){const bad=copy(saved);bad.analysis.lightRecovery.measurements[0][key]=Infinity;assert.throws(()=>Recipes.validate(bad));}
});
