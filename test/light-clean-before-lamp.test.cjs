/* v167 "Làm sạch & nét trước khi chiếu" (restoreFirst): the pixels a lamp lifts are de-blocked, de-speckled and given back
   their shading in float before they are lit; the lamp's gates read that clean luminance, so edges do not glow. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Light=require('../dist/darkroom/light-recovery-core.js'),Scope=require('../dist/darkroom/adjust-scope-core.js'),Core=require('../dist/darkroom/ai-composer-core.js');
function frozen(name){
 const file=path.join(__dirname,'fixtures/legacy',name),dist=path.join(__dirname,'../dist/darkroom'),module={exports:{}};
 new Function('module','exports','require',fs.readFileSync(file,'utf8'))(module,module.exports,id=>require(id.startsWith('./')?path.join(dist,id):id));
 return module.exports;
}
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},lum=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]);
const rect=(x,y,rx,ry,feather=0)=>({adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:feather});
// A backlit portrait the way a phone JPEG stores it: a dark face in 8×8 blocks of slightly different level and tint
// (with darker eyes), dark hair, and a white shirt below with a soft edge. Regions are fractions of the frame; the
// JPEG blocks stay 8 pixels whatever its size.
function portrait(W=160,H=200){
 const data=new Uint8ClampedArray(W*H*4),permission=rect(.5,.5,.3,.46,0),inside=Scope.weight(permission,W,H),soft=Math.max(3,Math.round(H*.015));
 const face=(u,v)=>u>=.325&&u<.675&&v>=.2&&v<.52,hair=(u,v)=>u>=.275&&u<.725&&v>=.12&&v<.56&&!face(u,v),eye=(u,v)=>v>=.31&&v<.34&&(u>=.4&&u<.45||u>=.55&&u<.6);
 const block=(x,y)=>{const h=Math.imul((x>>3)*73856093^(y>>3)*19349663,2654435761)>>>0;return[(h&3)-1.5,((h>>2)&3)-1.5,((h>>4)&3)-1.5];};
 const part=(x,y)=>{const u=x/W,v=y/H;return!inside(x,y)?'sky':eye(u,v)?'eye':face(u,v)?'face':hair(u,v)?'hair':v>=.56?'shirt':'hair';};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const kind=part(x,y),[a,b,c]=block(x,y);let rgb;
  if(kind==='sky')rgb=[190,198,206];else if(kind==='eye')rgb=[12,10,10];else if(kind==='face')rgb=[34+a,28+b*.6,26+c*1.4];else if(kind==='hair')rgb=[14,12,11];
  else{const t=Math.min(1,(y-Math.ceil(H*.56))/soft);rgb=[18+t*182,16+t*184,15+t*195];}
  data.set([...rgb.map(Math.round),255],(y*W+x)*4);
 }
 const plan={version:2,stage:'light',field:{cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1},people:[{id:'p',permission,ev:2.5,confidence:.95,noise:.01,skinRegion:rect(.5,.36,.18,.17,.2),hairRegion:rect(.5,.15,.23,.04,0)}],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0,material:'region',faceLight:1,skinTone:1};
 return{W,H,image:{width:W,height:H,data},plan,part};
}
// Dark skin (a neck) and hair running straight into a mid-grey shirt in shade through a few soft pixels, the way a sleeve
// or collar meets the body: lit by its own luminance, the in-between pixels come out brighter than the shirt.
function collar(W=160,H=200){
 const data=new Uint8ClampedArray(W*H*4),permission=rect(.5,.5,.3,.46,0),inside=Scope.weight(permission,W,H),edge=Math.round(H*.56),shirt=[110,110,118];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=x/W,v=y/H,top=Math.abs(u-.5)<.17&&v>.2?[34,28,26]:[14,12,11],t=Math.min(1,(y-edge+1)/6);
  const rgb=!inside(x,y)?[190,198,206]:y<edge?top:top.map((c,k)=>c+t*(shirt[k]-c));data.set([...rgb.map(Math.round),255],(y*W+x)*4);
 }
 const plan={version:2,stage:'light',field:{cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1},people:[{id:'p',permission,ev:2.5,confidence:.95,noise:.01,skinRegion:rect(.5,.45,.18,.17,.2),hairRegion:rect(.5,.15,.23,.04,0)}],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0,material:'region',faceLight:1,skinTone:1};
 return{W,H,edge,image:{width:W,height:H,data},plan};
}
function render(engine,f,plan){const out={...f.image,data:f.image.data.slice()};engine.setSource({fixture:JSON.stringify(plan)+Math.random()});engine.apply(out,plan);return out;}
const oklab=(d,i)=>{const r=linear(d[i]),g=linear(d[i+1]),b=linear(d[i+2]),l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return[.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];};
function stats(f,out,kind){
 // Mean EV gain; the 8×8 block steps (luminance jumps across block boundaries relative to within blocks); and the tint
 // speckle, the spread of OKLab chroma (relative to lightness) inside the region, away from its outline.
 let ev=0,n=0,across=0,a=0,within=0,w=0;const A=[],B=[],m=Math.round(f.W*.04),deep=(x,y)=>[[-m,0],[m,0],[0,-m],[0,m],[0,0]].every(([dx,dy])=>f.part(x+dx,y+dy)===kind);
 for(let y=1;y<f.H;y++)for(let x=1;x<f.W;x++){
  if(f.part(x,y)!==kind||f.part(x-1,y)!==kind)continue;const i=(y*f.W+x)*4,j=i-4,step=Math.abs(Math.log2((lum(out.data,i)+1e-5)/(lum(out.data,j)+1e-5)));
  if(x%8===0){across+=step;a++;}else{within+=step;w++;}
  ev+=Math.log2((lum(out.data,i)+1e-8)/(lum(f.image.data,i)+1e-8));n++;if(deep(x,y)){const [L,ca,cb]=oklab(out.data,i);A.push(ca/L);B.push(cb/L);}
 }
 const sd=v=>{const mu=v.reduce((p,q)=>p+q,0)/v.length;return Math.sqrt(v.reduce((p,q)=>p+(q-mu)**2,0)/v.length);};
 return{ev:ev/n,blocks:across/a-within/w,spread:Math.hypot(sd(A),sd(B))};
}

test('without restoreFirst the lamp renders pixel-identical to the v166 engine',()=>{
 const Old=frozen('light-recovery-core-v166.js'),f=portrait();
 for(const plan of [f.plan,{...f.plan,faceLight:undefined},{...f.plan,skinTone:undefined,material:'smooth',faceLight:undefined},{...f.plan,material:undefined,faceLight:undefined}]){
  const clean=JSON.parse(JSON.stringify(plan));assert.deepEqual(Buffer.from(render(Light,f,clean).data),Buffer.from(render(Old,f,clean).data));
 }
});

test('restoreFirst is a bounded light-stage field',()=>{
 const f=portrait();assert.equal(Object.hasOwn(Light.validate(f.plan),'restoreFirst'),false);assert.equal(Light.validate({...f.plan,restoreFirst:1}).restoreFirst,1);
 for(const bad of [{restoreFirst:1.5},{restoreFirst:-.1},{restoreFirst:'1'},{restoreFirst:1,stage:'noise',restoration:{version:2,stage:'noise'}}])assert.throws(()=>Light.validate({...f.plan,...bad}),JSON.stringify(bad));
 // Zero is the same as absent.
 assert.deepEqual(Buffer.from(render(Light,f,{...f.plan,restoreFirst:0}).data),Buffer.from(render(Light,f,f.plan).data));
});

test('the lifted face is lit as much but loses its JPEG blocks and tint speckle, and the eyes stay dark',()=>{
 const f=portrait(),before=render(Light,f,f.plan),after=render(Light,f,{...f.plan,restoreFirst:1});
 const old=stats(f,before,'face'),now=stats(f,after,'face');
 assert.ok(old.ev>1,'fixture: the lamp lifts the face '+old.ev);assert.ok(Math.abs(now.ev-old.ev)<.25,`same light: ${old.ev} → ${now.ev}`);
 assert.ok(now.blocks<old.blocks*.5,`block steps ${old.blocks} → ${now.blocks}`);
 assert.ok(now.spread<old.spread*.75,`tint speckle ${old.spread} → ${now.spread}`);
 // Eyes keep (at least) their contrast against the lit face.
 const mean=(out,kind)=>{let s=0,n=0;for(let y=0;y<f.H;y++)for(let x=0;x<f.W;x++)if(f.part(x,y)===kind){s+=Math.log2(lum(out.data,(y*f.W+x)*4)+1e-5);n++;}return s/n;};
 assert.ok(mean(after,'face')-mean(after,'eye')>=mean(before,'face')-mean(before,'eye')-.05,'eyes stay dark');
 // Outside the person nothing changes.
 for(let y=0;y<f.H;y++)for(let x=0;x<f.W;x++)if(f.part(x,y)==='sky'){const i=(y*f.W+x)*4;assert.deepEqual([...after.data.subarray(i,i+3)],[...f.image.data.subarray(i,i+3)]);}
});

test('the soft edge where dark skin meets a shirt is not lit into a glowing outline',()=>{
 const Old=frozen('light-recovery-core-v166.js'),f=collar();
 const overshoot=out=>{let worst=0;for(let x=Math.round(f.W*.4);x<Math.round(f.W*.6);x++){const shirt=lum(out.data,((f.edge+12)*f.W+x)*4);for(let y=f.edge-3;y<f.edge+8;y++)worst=Math.max(worst,Math.log2((lum(out.data,(y*f.W+x)*4)+1e-5)/(shirt+1e-5)));}return worst;};
 const before=render(Old,f,f.plan),after=render(Light,f,{...f.plan,restoreFirst:1});
 assert.ok(overshoot(before)>.25,'fixture: the edge glows in v166 '+overshoot(before));
 assert.ok(overshoot(after)<.05,'edge no brighter than the shirt: '+overshoot(after));
});

test('large people are cleaned on a coarser grid with the same effect and bounded memory',()=>{
 const f=portrait(1200,1500),after=render(Light,f,{...f.plan,restoreFirst:1}),before=render(Light,f,f.plan);
 const old=stats(f,before,'face'),now=stats(f,after,'face');assert.ok(now.blocks<old.blocks*.5,`${old.blocks} → ${now.blocks}`);assert.ok(now.spread<old.spread*.8,`${old.spread} → ${now.spread}`);assert.ok(Math.abs(now.ev-old.ev)<.3);
 // The person is too large for one float grid: a coarser grid, with the JPEG steps removed at full resolution first.
 const debug={},probe={...f.image,data:f.image.data.slice()};Light.setSource({probe:Math.random()});Light.apply(probe,{...f.plan,restoreFirst:1},{debug});
 assert.ok(debug.clean.step>1&&debug.clean.w*debug.clean.h<=900000,JSON.stringify([debug.clean.step,debug.clean.w,debug.clean.h]));assert.equal(debug.clean.native,true);
});

test('the composer person lamp cleans before it lights',()=>{
 const W=192,H=160,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=new Uint8Array(W*H),hair=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,u=x/W,v=y/H,head=Math.hypot((u-.5)/.09,(v-.32)/.15)<1,body=Math.abs(u-.5)<.2&&v>.45,face=Math.hypot((u-.5)/.06,(v-.35)/.1)<1;
  foreground[i]=head||body?255:0;skin[i]=face?255:0;hair[i]=head&&!face?255:0;data.set(face?[46,40,42,255]:head?[24,20,19,255]:body?[150,150,160,255]:[205,200,180,255],i*4);}
 const a=Core.analyze(data,W,H,{maps:{width:W,height:H,foreground,skin,hair},faces:[[{x:.47,y:.29},{x:.53,y:.29},{x:.53,y:.41},{x:.47,y:.41}]],lightRecovery:true});
 const lamp=Core.generate(a,{style:'natural',seed:1,count:1})[0].components.find(c=>c.id==='person-light');assert.equal(lamp.p.rayRecovery.restoreFirst,1);assert.doesNotThrow(()=>Light.validate(lamp.p.rayRecovery));
});
