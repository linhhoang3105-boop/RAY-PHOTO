/* v180 "Đèn bù nắng gắt": a portrait in hard sun meters a bright face (no lamp needed) while one half of the face sits
   in deep shade. AI tự cứu sáng used to leave such a photo as it was ("Tác động hiện rất nhẹ"). The analysis now
   measures the gap between the skin of the face's two halves (`shade`, stops); AI tự cứu sáng answers a hard gap with
   a reflector: the light-stage field `fill` (0…1) lifts the face's shade part of the way to its mean (the lit side is
   never darkened, colour and skin texture are kept) and a small lamp reaches the rest of the figure in shade. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/darkroom/ai-composer-core.js'),Light=require('../dist/darkroom/light-recovery-core.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js');
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
function oklab(d,i){
 const r=linear(d[i]),g=linear(d[i+1]),b=linear(d[i+2]),l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 return[.2104542553*l+.7936177850*m-.0040720468*s,1.9779984951*l-2.4285922050*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s];
}
// A sunny portrait: a bright stone wall behind, dark hair round the face, a grey sweater with a shaded side. With hard
// sun the left third of the face is in shade (about 2.3 stops below the lit side); without, the face is evenly lit.
const W=200,H=240,FX=100,FY=86,FRX=30,FRY=38;
function part(x,y){
 const u=(x+.5-FX)/FRX,v=(y+.5-FY)/FRY;
 if(u*u+v*v<1)return u<-.3?'shade':'lit';
 if(Math.hypot((x+.5-FX)/(FRX+12),(y+.5-FY+8)/(FRY+14))<1)return 'hair';
 if(Math.abs(x+.5-FX)<56&&y>FY+FRY-4)return x<FX?'body-shade':'body';
 return 'wall';
}
function portrait({hard=true}={}){
 const data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=foreground.slice(),hair=foreground.slice();
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const j=y*W+x,k=part(x,y),grain=((x*13+y*7)%5)-2;let rgb;
  if(k==='shade')rgb=hard?[100,72,60]:[196,150,124];else if(k==='lit')rgb=hard?[218,172,142]:[196,150,124];else if(k==='hair')rgb=x%3?[34,24,20]:[52,36,28];
  else if(k==='body-shade')rgb=hard?[58,58,64]:[104,104,110];else if(k==='body')rgb=[112,112,118];else rgb=[188,182,170];
  data.set([...rgb.map(c=>c+grain),255],j*4);
  if(k!=='wall')foreground[j]=255;if(k==='shade'||k==='lit')skin[j]=255;if(k==='hair')hair[j]=255;
 }
 const faces=[[{x:(FX-FRX)/W,y:(FY-FRY)/H},{x:(FX+FRX)/W,y:(FY-FRY)/H},{x:(FX+FRX)/W,y:(FY+FRY)/H},{x:(FX-FRX)/W,y:(FY+FRY)/H}]];
 return{image:{width:W,height:H,data},options:{maps:{width:W,height:H,foreground,skin,hair},faces}};
}
const analysis=hard=>{const f=portrait({hard});return{f,a:Core.analyze(f.image.data,W,H,{...f.options,lightRecovery:true})};};
const light=(a,style)=>Core.generate(a,{style,seed:7})[0].components.find(c=>c.id==='recovery-light');
const mean=(img,pick)=>{let s=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(pick(x,y)){const i=(y*W+x)*4;s+=.2126*linear(img.data[i])+.7152*linear(img.data[i+1])+.0722*linear(img.data[i+2]);n++;}return s/n;};
const inner=(x,y,side)=>{const u=(x+.5-FX)/FRX,v=(y+.5-FY)/FRY;return u*u+v*v<.6&&(side<0?u<-.45:u>.2);};

test('v180: the analysis measures how hard the light on a face is, from the skin of its two halves',()=>{
 const hard=analysis(true).a.lightRecovery.measurements[0],even=analysis(false).a.lightRecovery.measurements[0];
 assert.ok(hard.shade>1.5,'hard sun: '+hard.shade);assert.ok(even.shade<.3,'even light: '+even.shade);
 assert.ok(hard.p50>.32&&even.p50>.32,'both faces meter bright: no lamp is needed for either');
});

test('v180: AI tự cứu sáng answers hard sun on a bright face with a reflector, and leaves an evenly lit face alone',()=>{
 const {a}=analysis(true),c=light(a,'recovery-auto-v2');
 assert.ok(c,'a light layer is proposed');assert.equal(c.title,'Đèn bù nắng gắt');const d=c.p.rayRecovery;
 assert.ok(d.fill>.3&&d.fill<=.6,'fill '+d.fill);assert.ok(d.people.every(p=>p.ev>0&&p.ev<=.45),'a small lamp on the figure');
 assert.equal(d.halo,undefined,'a reflector burns no ring into the background');assert.equal(d.flash,undefined);assert.equal(d.pop,undefined);assert.equal(d.flashEV,0);
 assert.doesNotThrow(()=>Light.validate(d));
 const even=light(analysis(false).a,'recovery-auto-v2');assert.ok(!even||!(even.p.rayRecovery.fill>0),'an evenly lit face gets no fill');
 // The flash styles keep their own light: the fill is AI tự cứu sáng's answer only.
 for(const style of ['recovery-flash-v2','recovery-sunset-v2','recovery-filmflash-v2'])assert.equal(light(a,style)?.p.rayRecovery.fill,undefined,style);
});

test('v180: the fill lifts the shaded half of the face, never darkens the lit half, keeps skin colour and the background',()=>{
 const {f,a}=analysis(true),d=light(a,'recovery-auto-v2').p.rayRecovery,src=f.image;
 const out={...src,data:src.data.slice()};Light.apply(out,d);
 const noFill={...src,data:src.data.slice()};Light.apply(noFill,{...d,fill:0});
 const shadeGain=Math.log2(mean(out,(x,y)=>inner(x,y,-1))/mean(src,(x,y)=>inner(x,y,-1))),litGain=Math.log2(mean(out,(x,y)=>inner(x,y,1))/mean(src,(x,y)=>inner(x,y,1)));
 const lampOnly=Math.log2(mean(noFill,(x,y)=>inner(x,y,-1))/mean(src,(x,y)=>inner(x,y,-1)));
 assert.ok(shadeGain>.45,'shade half +'+shadeGain.toFixed(2)+' stops');assert.ok(shadeGain>lampOnly+.25,'the fill adds to the lamp in the shade ('+lampOnly.toFixed(2)+')');
 assert.ok(litGain>-.02,'lit half '+litGain.toFixed(3));assert.ok(shadeGain-litGain>.3,'the face is flatter');
 // Skin keeps its hue in the shade (no film-flash pink), within a few degrees.
 let dh=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(inner(x,y,-1)){const i=(y*W+x)*4,p=oklab(src.data,i),q=oklab(out.data,i);dh+=Math.abs(Math.atan2(q[2],q[1])-Math.atan2(p[2],p[1]))*180/Math.PI;n++;}
 assert.ok(dh/n<6,'hue shift '+(dh/n).toFixed(2)+'°');
 // Background far from the figure keeps every byte (no surround burn).
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if((x<12||x>W-13)&&y<FY){const i=(y*W+x)*4;for(let c=0;c<4;c++)assert.equal(out.data[i+c],src.data[i+c]);}
 // No fill (absent or 0) is the engine without it, byte for byte.
 const absent={...src,data:src.data.slice()},plain={...d};delete plain.fill;Light.apply(absent,plain);assert.deepEqual(absent.data,noFill.data);
});

test('v180: fill is a bounded light-stage field and the face measure survives a saved recipe',()=>{
 const {a}=analysis(true),d=light(a,'recovery-auto-v2').p.rayRecovery;
 assert.equal(Light.validate({...d,fill:1}).fill,1);for(const bad of [-.1,1.1,NaN,'x'])assert.throws(()=>Light.validate({...d,fill:bad}));
 const restoration={version:2,stage:'detail',strength:.4,lumaNoise:.01,chromaNoise:.01,confidence:.8,preserveGrain:false,blur:0,clippingRisk:0,scope:'scene'};
 assert.throws(()=>Light.validate({...d,stage:'detail',fill:.4,restoration,faceLight:undefined,skinTone:undefined,restoreFirst:undefined,faceKey:undefined,retouch:undefined,hairLight:undefined,hairTone:undefined,edge:undefined,keyWarmth:undefined}),'fill is light-only');
 const plan=Core.generate(a,{style:'recovery-auto-v2',seed:7})[0],saved=Recipes.decode(Recipes.encode(Recipes.create(plan)));
 assert.equal(saved.analysis.lightRecovery.measurements[0].shade,a.lightRecovery.measurements[0].shade);
 assert.equal(saved.components.find(c=>c.id==='recovery-light').p.rayRecovery.fill,d.fill);
 const bad=JSON.parse(Recipes.encode(Recipes.create(plan)));bad.analysis.lightRecovery.measurements[0].shade=9;assert.throws(()=>Recipes.decode(JSON.stringify(bad)));
});
