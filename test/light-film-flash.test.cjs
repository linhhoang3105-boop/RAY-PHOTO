/* v173 "Flash phim": the user's film photos share one light — an on-camera flash that lights the face very brightly and
   evenly, smooth skin, clear peach-pink, the surroundings falling away. Measured on the three references (OKLab, face
   inner ellipse): L .76–.79, low shading spread, C/L .05–.08 at hue 24–37°, face .32–.41 above its surroundings; the
   person lamp left faces at .40–.65 with C/L .09–.15 at 46°. The light-stage field `flash` (0…1) lights each detected
   face that way. Absent (or 0) = the v172 engine pixel for pixel. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Light=require('../dist/darkroom/light-recovery-core.js'),Core=require('../dist/darkroom/ai-composer-core.js');
const {harness}=require('./fixtures/composer-dom.cjs');
function frozen(name){
 const file=path.join(__dirname,'fixtures/legacy',name),dist=path.join(__dirname,'../dist/darkroom'),module={exports:{}};
 new Function('module','exports','require',fs.readFileSync(file,'utf8'))(module,module.exports,id=>require(id.startsWith('./')?path.join(dist,id):id));
 return module.exports;
}
const copy=v=>JSON.parse(JSON.stringify(v));
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
function oklab(d,i){
 const r=linear(d[i]),g=linear(d[i+1]),b=linear(d[i+2]),l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 return[.2104542553*l+.7936177850*m-.0040720468*s,1.9779984951*l-2.4285922050*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s];
}
const rect=(x,y,rx,ry,feather=0)=>({adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:feather});
// A portrait in a dim room: a face lit from the side (its left half a stop darker), skin with fine blotches, two dark
// eyes, red lips, a bright forehead patch, dark hair, a grey sweater, a dim wall.
const W=240,H=300,FX=.5,FY=.32,FRX=.11,FRY=.1;
function part(x,y){
 const u=(x+.5)/W,v=(y+.5)/H,f=Math.hypot((u-FX)/FRX,(v-FY)/FRY);
 if(f<1){const ex=Math.abs(Math.abs(u-FX)-.045)/.018,ey=(v-(FY-.015))/.008;if(Math.hypot(ex,ey)<1)return 'eye';if(Math.hypot((u-FX)/.035,(v-(FY+.055))/.012)<1)return 'lips';if(Math.hypot((u-FX)/.04,(v-(FY-.065))/.015)<1)return 'forehead';return u<FX?'shadow':'lit';}
 if(Math.hypot((u-FX)/.15,(v-(FY-.03))/.15)<1)return 'hair';if(Math.abs(u-FX)<.24&&v>.42&&v<.98)return 'sweater';return 'wall';
}
function image(){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=part(x,y),blotch=((x*13+y*7)%5)-2;let rgb;
  if(k==='shadow')rgb=[92+blotch,66+blotch,54+blotch];else if(k==='lit')rgb=[132+blotch,96+blotch,78+blotch];else if(k==='eye')rgb=[24,18,16];else if(k==='lips')rgb=[150,48,52];
  else if(k==='forehead')rgb=[214,170,140];else if(k==='hair')rgb=x%3?[20,15,13]:[38,28,22];else if(k==='sweater')rgb=[96,96,100];else rgb=[70,66,62];
  data.set([...rgb,255],(y*W+x)*4);}
 return{width:W,height:H,data};
}
const person={id:'p',permission:rect(.5,.6,.26,.4,0),ev:1,confidence:.95,noise:.01,skinRegion:rect(FX,FY,FRX,FRY,.15),hairRegion:rect(FX,.14,.15,.045,.1),face:{cx:FX,cy:FY,rx:FRX,ry:FRY}};
const plan={version:2,stage:'light',field:{cx:.5,cy:.5,rx:.6,ry:.8,angle:0,softness:.7},people:[person],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:.6,material:'region',faceLight:1,skinTone:1,restoreFirst:1,faceKey:1,hairLight:1,pop:.85,retouch:1,keyWarmth:.2};
function render(engine,p,options={}){const out=image();engine.setSource({fixture:JSON.stringify(p)+Math.random()});engine.apply(out,copy(p),{amount:.8,...options});return out;}
function stats(out,kind,fn){const v=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(part(x,y)===kind)v.push(fn((y*W+x)*4,out.data));v.sort((a,b)=>a-b);return{mean:v.reduce((s,x)=>s+x,0)/v.length,median:v[v.length>>1]};}
const L=(i,d)=>oklab(d,i)[0],Y=(i,d)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]),CL=(i,d)=>{const[l,a,b]=oklab(d,i);return Math.hypot(a,b)/Math.max(l,1e-3);},hue=(i,d)=>{const[,a,b]=oklab(d,i);return Math.atan2(b,a)*180/Math.PI;};

test('without flash (or flash 0) the lamp renders pixel-identical to the v172 engine; flash is a bounded light-stage number',()=>{
 const Old=frozen('light-recovery-core-v172.js');
 for(const p of [plan,{...plan,pop:undefined,keyWarmth:undefined},{...plan,retouch:undefined,faceKey:undefined}]){const clean=JSON.parse(JSON.stringify(p));assert.deepEqual(Buffer.from(render(Light,clean).data),Buffer.from(render(Old,clean).data));}
 assert.deepEqual(Buffer.from(render(Light,{...plan,flash:0}).data),Buffer.from(render(Light,plan).data));
 assert.equal(Light.validate({...plan,flash:.85}).flash,.85);assert.equal(Light.validate(plan).flash,undefined);
 for(const bad of [{flash:1.2},{flash:-.1},{flash:'.5'},{flash:.5,stage:'noise',restoration:{version:2,stage:'noise'}}])assert.throws(()=>Light.validate({...plan,...bad}),JSON.stringify(bad));
});

test('film flash: the face is lit bright and even (the shadow side gets more), the eyes keep their depth',()=>{
 const lamp=render(Light,plan),flash=render(Light,{...plan,flash:1});
 const face=o=>(stats(o,'shadow',L).mean+stats(o,'lit',L).mean)/2,spread=o=>Math.log2(stats(o,'lit',Y).mean/stats(o,'shadow',Y).mean);
 assert.ok(face(flash)>.72&&face(flash)<.84,`face L ${face(lamp).toFixed(3)} → ${face(flash).toFixed(3)} (references .76–.79)`);
 assert.ok(face(flash)>face(lamp)+.05);
 assert.ok(spread(flash)<spread(lamp)*.7,`shading (stops between the halves) ${spread(lamp).toFixed(3)} → ${spread(flash).toFixed(3)}`);
 const eye=o=>stats(o,'eye',L).mean;assert.ok(face(flash)-eye(flash)>.45,`eyes stay dark: face ${face(flash).toFixed(3)} eye ${eye(flash).toFixed(3)}`);
 // A bright forehead rolls off: no channel newly clipped anywhere on the face.
 let clipped=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(['forehead','lit','shadow'].includes(part(x,y))){const i=(y*W+x)*4;if(Math.max(flash.data[i],flash.data[i+1],flash.data[i+2])>=254)clipped++;}
 assert.equal(clipped,0,'no clipped skin');
 assert.ok(stats(flash,'forehead',L).mean>stats(flash,'lit',L).mean,'the forehead stays the brightest skin');
});

test('film flash: skin ripples are smoothed, skin turns a clear peach-pink, lips keep their red',()=>{
 const lamp=render(Light,plan),flash=render(Light,{...plan,flash:1});
 // Fine ripple: mean absolute difference between neighbouring lit-skin pixels, relative to their level.
 const ripple=o=>{let s=0,n=0;for(let y=0;y<H;y++)for(let x=1;x<W;x++)if(part(x,y)==='lit'&&part(x-1,y)==='lit'){const i=(y*W+x)*4,j=i-4;s+=Math.abs(L(i,o.data)-L(j,o.data))/L(i,o.data);n++;}return s/n;};
 assert.ok(ripple(flash)<ripple(lamp)*.8,`ripple ${ripple(lamp).toFixed(4)} → ${ripple(flash).toFixed(4)}`);
 const h=stats(flash,'lit',hue).median,c=stats(flash,'lit',CL).median;
 assert.ok(h>22&&h<44,`skin hue ${stats(lamp,'lit',hue).median.toFixed(1)} → ${h.toFixed(1)}`);
 assert.ok(c<stats(lamp,'lit',CL).median-.01&&c>.04&&c<.12,`skin C/L ${stats(lamp,'lit',CL).median.toFixed(3)} → ${c.toFixed(3)}`);
 assert.ok(stats(flash,'lips',CL).median>stats(lamp,'lips',CL).median*.85,'lips keep their colour');
 assert.ok(Math.abs(stats(flash,'lips',hue).median-stats(lamp,'lips',hue).median)<6,'lips keep their hue');
});

test('film flash: the surroundings fall away darker; Sắc đèn warms the skin; the lamp slider scales it; an area mask is respected',()=>{
 const lamp=render(Light,plan),flash=render(Light,{...plan,flash:1}),corner=o=>{let s=0,n=0;for(let y=0;y<20;y++)for(let x=0;x<20;x++){s+=L((y*W+x)*4,o.data);n++;}return s/n;};
 assert.ok(corner(flash)<corner(lamp)-.01,`wall ${corner(lamp).toFixed(3)} → ${corner(flash).toFixed(3)}`);
 const warm=render(Light,{...plan,flash:1,keyWarmth:1});assert.ok(stats(warm,'lit',hue).median>stats(flash,'lit',hue).median+4,'warmer with Sắc đèn');
 const weak=render(Light,{...plan,flash:1},{amount:.3}),face=o=>stats(o,'lit',L).mean;assert.ok(face(weak)<face(flash)-.03,'a lower lamp gives a weaker flash');
 const masked=render(Light,{...plan,flash:1},{area:(x,y)=>x<W/2?1:0}),plain=render(Light,plan,{area:(x,y)=>x<W/2?1:0});
 let moved=0;for(let y=0;y<H;y++)for(let x=Math.ceil(W/2);x<W;x++){const i=(y*W+x)*4;for(let k=0;k<3;k++)moved=Math.max(moved,Math.abs(masked.data[i+k]-plain.data[i+k]));}
 assert.equal(moved,0,'nothing changes outside the area');
 // A person without a detected face: flash changes nothing on the person (only the surround falloff).
 const noFace={...plan,flash:1,people:[{...person,face:undefined}]};delete noFace.people[0].face;
 const a=render(Light,noFace),b=render(Light,{...plan,people:noFace.people});
 let inside=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(['lit','shadow','eye','lips','forehead'].includes(part(x,y))){const i=(y*W+x)*4;for(let k=0;k<3;k++)inside=Math.max(inside,Math.abs(a.data[i+k]-b.data[i+k]));}
 assert.equal(inside,0);
});

// ---- Composer ----
function portrait(){
 const w=192,h=160,data=new Uint8ClampedArray(w*h*4),foreground=new Uint8Array(w*h),skin=new Uint8Array(w*h),hair=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,u=x/w,v=y/h,head=Math.hypot((u-.5)/.09,(v-.32)/.15)<1,body=Math.abs(u-.5)<.2&&v>.45,f=Math.hypot((u-.5)/.06,(v-.35)/.1)<1;
  foreground[i]=head||body?255:0;skin[i]=f?255:0;hair[i]=head&&!f?255:0;data.set(f?[46,40,42,255]:head?[24,20,19,255]:body?[150,150,160,255]:[205,185,150,255],i*4);}
 return Core.analyze(data,w,h,{maps:{width:w,height:h,foreground,skin,hair},faces:[[{x:.47,y:.29},{x:.53,y:.29},{x:.53,y:.41},{x:.47,y:.41}]],lightRecovery:true});
}
test('Composer: the lamp is a film flash (85 %) when a face is detected, in a near-white light',()=>{
 const a=portrait();
 for(const style of ['auto-beauty','golden-hour','cinematic','creative','signature','subject-pro']){
  const d=Core.generate(a,{style,seed:3,count:4})[0].components.find(c=>c.id==='person-light').p.rayRecovery;
  assert.equal(d.flash,.85,style);assert.ok(d.people.some(p=>p.face),style);assert.ok(d.keyWarmth>=0&&d.keyWarmth<=.3,style+' '+d.keyWarmth);assert.doesNotThrow(()=>Light.validate(d));
 }
});
test('Flash phim slider: 0 removes the field (the v172 lamp), 50 → .5; it follows the lamp switch',async()=>{
 const h=harness({configure:w=>{w.RayLightRecovery=Light;}});await h.body.querySelector('#rayAIComposerButton').click();await h.textButton('Tự nhiên').click();await h.flush();
 const c=h.h.RayAIComposer.controller,plan=copy(c.state.variants[0]),lampC=copy(Core.generate(portrait(),{style:'natural',seed:3,count:4,looks:false})[0].components.find(x=>x.id==='person-light'));
 plan.components=[lampC,...plan.components.filter(x=>x.id!=='person-light')];await c.loadRecipe(h.h.RayAIComposerRecipes.create(plan,{intensity:100,brightness:0}),{adapt:false});await h.flush();
 const lampOf=()=>c.state.variants[c.state.selected].components.find(x=>x.id==='person-light'),input=h.input('Flash phim: mặt sáng trong như ảnh phim');
 assert.ok(input,'the slider exists');assert.equal(Number(input.value),85);
 input.value='50';input.oninput();input.onchange();await h.flush();assert.equal(lampOf().p.rayRecovery.flash,.5);
 input.value='0';input.oninput();input.onchange();await h.flush();assert.equal('flash' in lampOf().p.rayRecovery,false);
 const lamp=h.input('Đèn chiếu người và mặt');lamp.value='0';lamp.oninput();lamp.onchange();await h.flush();assert.equal(input.disabled,true,'off with the lamp');
});
