/* Physics/geometry contracts for opt-in v2 lighting. No photographs or raster masks in recipes. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Light=require('../dist/darkroom/light-recovery-core.js'),Scope=require('../dist/darkroom/adjust-scope-core.js');
const clone=v=>JSON.parse(JSON.stringify(v)),linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},gamma=v=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));
const all={adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionX:.5,adjustRegionY:.5,adjustRegionRX:2,adjustRegionRY:2,adjustRegionFeather:0};
function descriptor(people=[{id:'person-0',permission:all,ev:.25,confidence:1,noise:0}]){return{version:2,stage:'light',field:{cx:.5,cy:.38,rx:.72,ry:.9,angle:7,softness:.8},people:clone(people),sceneEV:0,flashEV:0,maxEV:2,mode:'natural',warmth:0,brightnessEV:.7};}
function image(W=96,H=128,rgb=[170,170,170]){const data=new Uint8ClampedArray(W*H*4);for(let i=0;i<W*H;i++)data.set([...rgb,255],i*4);return{width:W,height:H,data};}
function copied(im){return{width:im.width,height:im.height,data:new Uint8ClampedArray(im.data)};}
function run(im,desc,options={}){const out=copied(im);Light.apply(out,desc,options);return out;}
function luma(d,i){return(.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]));}
function logEV(before,after,i){return Math.log2((luma(after,i)+1e-8)/(luma(before,i)+1e-8));}
function smooth(a,b,x){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
function subjectAlpha(x,y,W,H,shift=0){const u=(x+.5-shift)/W,v=(y+.5)/H,side=1-smooth(.19,.22,Math.abs(u-.5)),top=smooth(.10,.13,v),bottom=1-smooth(.86,.89,v);return side*top*bottom;}
function expectedGray(value,ev,alpha){const y=linear(value);return gamma(y+(y*2**ev-y)*alpha);}
function assertSame(a,b,label){assert.deepEqual(a.data,b.data,label);}

test('v2 applies a soft subject delta once in linear light, with independent Gaussian illumination and exact outside identity',()=>{
 for(const [W,H,shift]of[[96,128,0],[192,256,1],[192,256,3]]){
  const im=image(W,H),desc=descriptor(),debug={},alpha=(x,y)=>subjectAlpha(x,y,W,H,shift),out=run(im,desc,{area:alpha,debug});
  let fractional=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=(y*W+x)*4,a=alpha(x,y),lamp=Light.field(desc.field,(x+.5)/W,(y+.5)/H,W/H),wanted=expectedGray(170,.25*lamp,a);
   for(let c=0;c<3;c++)assert.ok(Math.abs(out.data[i+c]-wanted)<=1,'linear single-alpha ground truth at '+[W,H,x,y,a]);
   if(a===0)for(let c=0;c<4;c++)assert.equal(out.data[i+c],im.data[i+c],'certain background remains exact');
   if(a>.15&&a<.85){fractional++;assert.ok(Math.abs(debug.coverage[y*W+x]-a)<1e-6,'coverage is alpha, not alpha squared');}
  }
  assert.ok(fractional>0,'the fixture exercises a real transition band');assertSame(im,image(W,H),'source remains immutable');
 }
});

test('native vector permission is a single coverage factor, not a second light shape',()=>{
 const im=image(),desc=descriptor([{id:'p',permission:{adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionX:.5,adjustRegionY:.48,adjustRegionRX:.25,adjustRegionRY:.35,adjustRegionFeather:.55},ev:.25,confidence:1,noise:0}]),at=Scope.weight(desc.people[0].permission,im.width,im.height),debug={},out=run(im,desc,{debug});
 for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){
  const n=y*im.width+x,i=n*4,a=at(x,y),lamp=Light.field(desc.field,(x+.5)/im.width,(y+.5)/im.height,im.width/im.height),wanted=expectedGray(170,.25*lamp,a);
  assert.ok(Math.abs(out.data[i]-wanted)<=1,'native permission is linear delta coverage');assert.ok(Math.abs(debug.coverage[n]-a)<1e-6);
 }
});

test('changing or shifting masks does not change the source light field or its geometry',()=>{
 const im=image(),first=descriptor(),second=clone(first);second.people[0].permission={adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:.72,adjustRegionY:.55,adjustRegionRX:.12,adjustRegionRY:.3,adjustRegionFeather:.15};
 const a={},b={},c={};run(im,first,{debug:a});run(im,second,{debug:b});run(im,first,{debug:c,area:(x,y)=>subjectAlpha(x,y,im.width,im.height,3)});assert.deepEqual(a.field,b.field);assert.deepEqual(a.field,c.field,'unmasked debug illumination must remain independent of the user scope too');assert.deepEqual(first.field,second.field);
 assert.ok(Light.field(first.field,.5,.38)>Light.field(first.field,.9,.9),'lamp has a focus and independent falloff');
 const outside={...first.field,rx:first.field.rx*.5};assert.notEqual(Light.field(outside,.8,.5),Light.field(first.field,.8,.5),'changing lamp size changes the lamp, not the mask');
});

test('overlapping people have normalized ownership and cannot add the same flash twice',()=>{
 const im=image(),one=descriptor(),two=descriptor([{id:'a',permission:all,ev:.25,confidence:1,noise:0},{id:'b',permission:all,ev:.25,confidence:1,noise:0}]),debug={};
 assertSame(run(im,one),run(im,two,{debug}),'identical overlapping ownership is one physical contribution');
 for(const value of debug.coverage)assert.ok(value<=1&&value>=0);
 const mixed=clone(two);mixed.people[1].ev=.1;const out=run(im,mixed);
 for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){const i=(y*im.width+x)*4,lamp=Light.field(mixed.field,(x+.5)/im.width,(y+.5)/im.height,im.width/im.height),wanted=gamma(linear(170)*(2**(.25*lamp)+2**(.1*lamp))/2);assert.ok(Math.abs(out.data[i]-wanted)<=1,'ownership combines linear contributions, not EV or alpha twice');}
});

test('strength endpoints and repeated positive/negative brightness are deterministic from the same snapshot',()=>{
 const im=image(96,128,[105,90,80]),desc=descriptor([{id:'p',permission:all,ev:.6,confidence:1,noise:0}]),frozen=clone(desc),levels=[0,.25,.5,.75,1];
 assertSame(run(im,desc,{amount:0,brightness:1}),im,'zero group is exact before-state despite brightness');assertSame(run(im,desc,{amount:1}),run(im,desc),'one hundred is the exact auto plan');
 const controls=[-1,-.5,0,.5,1],outputs=controls.map(brightness=>run(im,desc,{brightness}));
 for(let p=0;p<outputs[0].data.length;p+=4)for(let j=1;j<outputs.length;j++)assert.ok(luma(outputs[j].data,p)+1e-8>=luma(outputs[j-1].data,p),'brightness is monotone within safe range');
 for(const amount of levels)for(const brightness of[1,-1,0]){const a=run(im,desc,{amount,brightness});run(im,desc,{amount:1-amount,brightness:-brightness});assertSame(a,run(im,desc,{amount,brightness}),'no accumulation after reversing controls');}
 assert.deepEqual(desc,frozen,'sliders never mutate fields, masks or analysis decisions');
});

test('missing skin coverage does not create a brightness step between the same face and neck material',()=>{
 const im=image(128,128,[60,60,60]),skin={adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:.5,adjustRegionY:.25,adjustRegionRX:2,adjustRegionRY:.25,adjustRegionFeather:0},desc=descriptor([{id:'p',permission:all,skinRegion:skin,ev:1.5,confidence:1,noise:0}]);desc.field={cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1};
 const debug={},out=run(im,desc,{debug}),x=64,y=64,above=((y-1)*im.width+x)*4,below=(y*im.width+x)*4;
 assert.ok(Math.abs(debug.field[above/4]-debug.field[below/4])<.001,'the light is continuous at the semantic boundary');
 assert.ok(Math.abs(logEV(im.data,out.data,above)-logEV(im.data,out.data,below))<.035,'skin permission uncertainty must not become a visible light seam across identical material');
});

test('clipped whites, black data and noisy low-confidence regions receive conservative light without new channel clipping',()=>{
 const im=image(96,128),desc=descriptor([{id:'p',permission:all,ev:2.5,confidence:1,noise:0}]);desc.flashEV=1;desc.maxEV=3;
 for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)im.data.set(x<32?[0,0,0,255]:x<64?[245,239,230,255]:[26,30,38,255],(y*im.width+x)*4);
 const out=run(im,desc);for(let p=0;p<out.data.length;p+=4){for(let c=0;c<3;c++)assert.ok(out.data[p+c]<255,'highlight shoulder avoids a new clipped channel');if(im.data[p]===0)assert.equal(out.data[p],0,'black without signal remains black');}
 const noisy=clone(desc);noisy.people[0].noise=.12;noisy.people[0].confidence=.35;const guarded=run(im,noisy);
 let lifted=0,attenuated=0;for(let y=0;y<im.height;y++)for(let x=64;x<im.width;x++){const p=(y*im.width+x)*4;lifted+=luma(out.data,p)-luma(im.data,p);attenuated+=luma(guarded.data,p)-luma(im.data,p);}assert.ok(attenuated<lifted*.5,'gain is gated by noise and recognition confidence rather than lifted to a fixed face target');
});

test('flash-only output retains alpha and exact protected background at preview and export sizes',()=>{
 const desc=descriptor([{id:'p',permission:{adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionX:.5,adjustRegionY:.45,adjustRegionRX:.2,adjustRegionRY:.32,adjustRegionFeather:.25},ev:.4,confidence:1,noise:0}]);desc.flashEV=.4;
 for(const [W,H]of[[96,128],[384,512]]){const im=image(W,H,[130,105,90]),at=Scope.weight(desc.people[0].permission,W,H);im.data[3]=0;const out=run(im,desc);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;assert.equal(out.data[i+3],im.data[i+3]);if(at(x,y)===0)for(let c=0;c<3;c++)assert.equal(out.data[i+c],im.data[i+c],'export does not create a rim outside the allowed subject');}}
});

test('a slightly shifted subject permission is checked against the real image edge rather than illuminating a new background ring',()=>{
 for(const [W,H,shift]of[[96,128,1],[128,160,3],[256,320,3]]){
  const truthPermission={adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:.5,adjustRegionY:.5,adjustRegionRX:.20,adjustRegionRY:.35,adjustRegionFeather:.08},truth=Scope.weight(truthPermission,W,H),im=image(W,H),desc=descriptor([{id:'p',permission:{...truthPermission,adjustRegionX:.5+shift/W},ev:1.5,confidence:1,noise:0}]);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=truth(x,y),value=gamma(linear(60)*a+linear(180)*(1-a));im.data.set([value,value,value,255],(y*W+x)*4);}
  const out=run(im,desc),outside=[],inside=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=truth(x,y),i=(y*W+x)*4,ev=logEV(im.data,out.data,i);if(a===0)outside.push(Math.abs(ev));if(a>.98)inside.push(ev);}
  outside.sort((a,b)=>a-b);inside.sort((a,b)=>a-b);
  assert.ok(inside[Math.floor(inside.length*.5)]>.5,'edge protection retains useful subject light');
  assert.ok(outside[Math.floor(outside.length*.95)]<.035,'P95 outside gain must not hide a thin ring behind a zero median');
  assert.ok(outside.at(-1)<.10,'a certain background edge must not receive a visible flash band after a '+shift+'px mask offset');
 }
});

test('image-guided refinement cannot grant flash permission to textured warm background beside dark hair',()=>{
 for(const [W,H]of[[128,160],[384,512],[768,1024]]){
  const permission={adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:.5,adjustRegionY:.55,adjustRegionRX:.24,adjustRegionRY:.4,adjustRegionFeather:.08},skinRegion={...permission,adjustRegionY:.3,adjustRegionRY:.14},desc=descriptor([{id:'p',permission,skinRegion,ev:2.16,confidence:.95,noise:0}]),im=image(W,H),k=Math.min(1,512/Math.max(W,H)),w=Math.round(W*k),h=Math.round(H*k),raw=Scope.weight(permission,w,h),at=(x,y)=>raw((x+.5)*w/W-.5,(y+.5)*h/H-.5);
  desc.field={cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1};
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=at(x,y),wave=Math.round(30*Math.sin(y/H*48)+25*Math.sin(x/W*64)),background=[145+wave,125+wave,100+wave],subject=y/H<.48?[30,25,20]:[8,10,9];im.data.set([...background.map((v,c)=>Math.round(v*(1-a)+subject[c]*a)),255],(y*W+x)*4);}
  const debug={},out=run(im,desc,{debug});let protectedPixels=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const n=y*W+x,a=at(x,y);assert.ok(debug.coverage[n]<=a+1e-6,'material/edge evidence cannot enlarge the supplied permission');if(a===0){protectedPixels++;assert.deepEqual(out.data.slice(n*4,n*4+4),im.data.slice(n*4,n*4+4),'warm water beyond a hair/body permission must keep its original pixels');}}
  assert.ok(protectedPixels>W*H*.4);assert.ok(logEV(im.data,out.data,(Math.floor(H*.3)*W+Math.floor(W*.5))*4)>.5,'useful dark skin fill remains');
 }
});

test('a frozen 512px guide cannot spill beyond the native vector permission on full-resolution export',()=>{
 const permission={adjustRegion:'in',adjustRegionShape:'freehand',adjustRegionFeather:0,adjustRegionStrokes:[{mode:'lasso',size:.004,points:[[.251,.2],[.747,.2],[.747,.801],[.251,.801],[.251,.2]]}]},desc=descriptor([{id:'p',permission,ev:1.5,confidence:.95,noise:0}]);desc.guidanceKey='fixed-guide-native-permission';desc.field={cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1};
 Light.setSource({id:'new source'});run(image(384,512,[80,65,50]),desc);
 const im=image(960,1280,[80,65,50]),at=Scope.weight(permission,960,1280),debug={},out=run(im,desc,{debug});let inside=0;
 for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){const n=y*im.width+x,a=at(x,y);assert.ok(debug.coverage[n]<=a+1e-6,'export sampling cannot enlarge the native vector permission');if(a===0)assert.deepEqual(out.data.slice(n*4,n*4+4),im.data.slice(n*4,n*4+4),'frozen preview alpha must not leak into the protected full-resolution background');else if(a>.99&&logEV(im.data,out.data,n*4)>.2)inside++;}
 assert.ok(inside>im.width*im.height*.15,'full-resolution fill is retained inside the permission');Light.setSource(null);
});
