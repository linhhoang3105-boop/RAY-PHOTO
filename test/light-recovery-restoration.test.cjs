const {test}=require('node:test'),assert=require('node:assert/strict');
const Restoration=require('../dist/darkroom/light-recovery-restoration.js');
const options=(stage,patch={})=>({version:2,stage,strength:1,lumaNoise:.024,chromaNoise:.018,confidence:1,preserveGrain:false,blur:0,clippingRisk:0,scope:'scene',...patch});
function image(W=128,H=96,color=[55,68,77]){const data=new Uint8ClampedArray(W*H*4);for(let i=0;i<W*H;i++)data.set([...color,255],i*4);return{data,width:W,height:H};}
const clone=im=>({data:im.data.slice(),width:im.width,height:im.height}),Y=(d,i)=>(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]);
function noisy(){const clean=image(),im=clone(clean),W=im.width,H=im.height;let s=17;const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s/4294967296-.5)*2;};for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,letter=(x>86&&x<91&&y>16&&y<77)||(y>40&&y<46&&x>80&&x<108),rgb=letter?[235,238,242]:x>112?[25,27,30]:[55,68,77];clean.data.set([...rgb,255],i);const l=rnd()*9;im.data.set([rgb[0]+l+rnd()*7,rgb[1]+l+rnd()*7,rgb[2]+l+rnd()*7,255],i);}return{clean,im};}
function mse(im,clean,box=[8,8,70,85]){let sum=0,n=0;for(let y=box[1];y<box[3];y++)for(let x=box[0];x<box[2];x++)for(let c=0;c<3;c++){const i=(y*im.width+x)*4+c;sum+=(im.data[i]-clean.data[i])**2;n++;}return sum/n;}
function mean(im,box=[8,8,70,85]){let sum=0,n=0;for(let y=box[1];y<box[3];y++)for(let x=box[0];x<box[2];x++){sum+=Y(im.data,(y*im.width+x)*4);n++;}return sum/n;}
test('restoration parameters reject pixels, accessors, unbounded values and unknown stage names',()=>{
 assert.deepEqual(Restoration.validate(options('noise')),options('noise'));
 for(const patch of [{stage:'beauty'},{strength:NaN},{confidence:2},{lumaNoise:-.1},{scope:'face'},{preserveGrain:1},{pixels:[1,2,3]},{model:'cloud'}])assert.throws(()=>Restoration.validate({...options('noise'),...patch}));
 const accessor={...options('noise')};Object.defineProperty(accessor,'confidence',{get(){throw Error('must not read');},enumerable:true});assert.throws(()=>Restoration.validate(accessor),/Thông số/);
});
test('zero amount, zero confidence and zero strength preserve every byte and alpha',()=>{
 const {im}=noisy();im.data.set([7,31,71,0],4);for(const stage of ['noise','veil','detail'])for(const [patch,amount]of[[{},0],[{strength:0},1],[{confidence:0},1]]){const copy=clone(im);Restoration.apply(copy,options(stage,patch),{amount});assert.deepEqual(copy.data,im.data);}
});
test('noise reduction improves real colour residuals while preserving flat colour, lettering and black material',()=>{
 const {clean,im}=noisy(),original=clone(im),debug={};Restoration.apply(im,options('noise'),{debug});
 assert.ok(mse(im,clean)<mse(original,clean)*.8,'flat noisy RGB error decreases');assert.ok(Math.abs(mean(im)-mean(clean))<1,'denoising does not turn into exposure');
 for(const [x,y]of[[88,32],[88,50],[100,43]]){const i=(y*im.width+x)*4;assert.ok(Y(im.data,i)>205,'narrow A4-like strokes remain bright');}
 assert.ok(mean(im,[115,10,124,86])<35,'black fabric is not lifted');assert.equal(debug.ringRows,7);assert.ok(debug.workingBytes<im.width*256+12000,'working allocation is bounded by width, not full image height');
 const uniform=image();Restoration.apply(uniform,options('noise'));assert.deepEqual(uniform.data,image().data,'uniform observed colour is an exact fixed point');
});
test('all stages composite effect coverage once and retain outside/transparent pixels exactly',()=>{
 for(const stage of ['noise','veil','detail']){const {im}=noisy(),before=clone(im);im.data.set([11,29,91,0],(31*im.width+31)*4);before.data.set([11,29,91,0],(31*im.width+31)*4);Restoration.apply(im,options(stage,{lumaNoise:stage==='noise'?.024:.002,chromaNoise:stage==='noise'?.018:.001}),{area:(x,y)=>x<64?1:0});
  for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){const i=(y*im.width+x)*4;assert.equal(im.data[i+3],before.data[i+3]);if(x>=64||!before.data[i+3])for(let c=0;c<4;c++)assert.equal(im.data[i+c],before.data[i+c],stage+' outside/alpha');}
 }
 const {im}=noisy(),full=clone(im),half=clone(im);Restoration.apply(full,options('noise'));Restoration.apply(half,options('noise'),{area:()=>.5});
 const lin=v=>(v/255<=.04045?v/255/12.92:((v/255+.055)/1.055)**2.4);let measured=0;for(let i=0;i<im.data.length;i+=4)if(Math.abs(full.data[i]-im.data[i])>=4){const a=lin(im.data[i]),b=lin(full.data[i]),h=lin(half.data[i]);assert.ok(Math.abs(h-(a+(b-a)*.5))<.002,'one linear coverage application');measured++;}assert.ok(measured>20);
});
test('seven-row filtering is deterministic from snapshot and has no 128-row tile seam',()=>{
 const base=image(64,300);for(let y=0;y<300;y++)for(let x=0;x<64;x++){const i=(y*64+x)*4,t=((x*31+y*17)%19)-9;base.data.set([60+t,70-t,80+t,255],i);}const a=clone(base),b=clone(base);Restoration.apply(a,options('noise'));Restoration.apply(b,options('noise'));assert.deepEqual(a.data,b.data);
 const start=100,end=160,pad=3,crop={width:64,height:end-start+pad*2,data:base.data.slice((start-pad)*64*4,(end+pad)*64*4)};Restoration.apply(crop,options('noise'));assert.deepEqual(a.data.slice(start*64*4,end*64*4),crop.data.slice(pad*64*4,(pad+end-start)*64*4),'same kernel with sufficient overlap');
});
test('native veil evidence is applied conservatively without changing the protected sun or certain background',()=>{
 const W=144,H=192,clean=image(W,H),im=clone(clean),lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,gamma=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055,area=(x,y)=>((x-72)/40)**2+((y-86)/64)**2<1?1:0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,rgb=area(x,y)?[72+(x%5),56+(y%5),44+(x%5)]:[145,158,172];if(x>120&&y<18)rgb.fill(255);clean.data.set([...rgb,255],i);for(let c=0;c<3;c++)im.data[i+c]=gamma(Math.min(1,.94*lin(rgb[c]/255)+.03))*255;}
 const before=clone(im),debug={};Restoration.apply(im,options('veil',{lumaNoise:.002,chromaNoise:.001}),{area,debug});
 let oldError=0,newError=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;for(let c=0;c<3;c++){if(area(x,y)){oldError+=Math.abs(before.data[i+c]-clean.data[i+c]);newError+=Math.abs(im.data[i+c]-clean.data[i+c]);n++;}else assert.equal(im.data[i+c],before.data[i+c]);}}
 assert.ok(newError<oldError,'known additive veil moves toward the latent source');assert.ok(newError/n>0,'does not claim perfect inverse optics');assert.ok(debug.estimateCoverage>.025);assert.ok(debug.changedPixels>20);
});
test('detail uses native response but introduces no local extrema, clipping or invented severe-blur repair',()=>{
 const im=image(128,96);for(let y=0;y<96;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4,l=x<40?30:x<80?125:240,t=x%7<3?-4:4;im.data.set([l+t,l+t,l+t,255],i);}const original=clone(im);Restoration.apply(im,options('detail',{lumaNoise:.001,chromaNoise:0}));
 for(let y=0;y<96;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4;let lo=255,hi=0;for(let yy=Math.max(0,y-1);yy<=Math.min(95,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(127,x+1);xx++){const v=original.data[(yy*128+xx)*4];lo=Math.min(lo,v);hi=Math.max(hi,v);}assert.ok(im.data[i]>=lo&&im.data[i]<=hi);assert.ok(im.data[i]<255);}
 for(const patch of[{blur:1},{lumaNoise:.09,chromaNoise:.02}]){const copy=clone(original);Restoration.apply(copy,options('detail',patch));assert.deepEqual(copy.data,original.data);}
});
test('veil analysis uses one immutable proxy and changing slider energy does not rebuild its field',()=>{
 const reference=image(96,72,[125,132,141]),saved=reference.data.slice();for(let y=0;y<72;y++)for(let x=0;x<96;x++){const i=(y*96+x)*4,t=(x*11+y*7)%9;reference.data.set([100+x*.3+t,111+y*.3+t,124+x*.2+t,255],i);}saved.set(reference.data);
 Restoration.clearCache();const first=clone(reference),a={};Restoration.apply(first,options('veil',{lumaNoise:.016,chromaNoise:.004}),{amount:1,reference,debug:a});
 const next=clone(reference);next.data[100]+=7;const b={};Restoration.apply(next,options('veil',{lumaNoise:.016,chromaNoise:.004,strength:.4}),{amount:.25,reference,debug:b});
 assert.equal(b.cacheHit,true,'source/geometry, not strength/amount/working pixels, keys the field');assert.deepEqual(reference.data,saved,'canonical proxy denoise cannot mutate retained reference');
 assert.equal(b.referenceWidth,96);assert.equal(b.referenceHeight,72);reference.data[10]+=3;const c={};Restoration.apply(clone(reference),options('veil',{lumaNoise:.016,chromaNoise:.004}),{reference,debug:c});assert.notEqual(c.cacheHit,true,'changed source invalidates estimate');
});
test('restoration cannot add clipped channels around white or saturated clothing',()=>{
 const original=image(96,72);for(let y=0;y<72;y++)for(let x=0;x<96;x++){const i=(y*96+x)*4,t=(x*13+y*7)%13;original.data.set(x<32?[254-t,240+t,248-t,255]:x<64?[254-t,55+t,44+t,255]:[45+t,65+t,254-t,255],i);}
 for(const stage of['noise','veil','detail']){const out=clone(original);Restoration.apply(out,options(stage,{lumaNoise:.004,chromaNoise:.004}));for(let i=0;i<out.data.length;i++)if(i%4!==3&&original.data[i]<255)assert.ok(out.data[i]<255,stage+' cannot add a new clipping channel');}
});
test('a small uncertain veil domain cannot silently fall back to a whole-scene estimate',()=>{
 const original=image(64,64,[142,151,163]),out=clone(original),debug={};Restoration.apply(out,options('veil',{lumaNoise:.001,chromaNoise:0}),{area:(x,y)=>x>=20&&x<32&&y>=20&&y<32?1:0,debug});assert.equal(debug.skippedReason,'insufficient-veil-core');assert.deepEqual(out.data,original.data);
});
