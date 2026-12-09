/* v174: the four recovery styles the user uses most carry the AI Composer's post-production lamp (clean before light,
   key light on each face, mask retouch, hair light, subject edge, key colour, film flash), each with its own character:
   AI tự cứu sáng natural in the scene's light; Flash máy ảnh a white direct flash; Flash mềm hoàng hôn a broad warm low
   sun; Flash phim tối ấm the compact film camera's flash on a held-down scene. A face metered deep in shade gets a
   gentler flash, so it does not turn into a bright pink mask. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/darkroom/ai-composer-core.js'),Light=require('../dist/darkroom/light-recovery-core.js');
function group({count=3,faceRGB=[75,67,61],bodyRGB=[64,70,67],backgroundRGB=[82,78,74]}={}){
 const W=240,H=160,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=foreground.slice(),hair=foreground.slice(),faces=[],cell=W/count;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=y*W+x,local=x%cell,body=local>cell*.2&&local<cell*.8&&y>35&&y<145,face=local>cell*.3&&local<cell*.7&&y>40&&y<68;data.set(face?[...faceRGB,255]:body?[...bodyRGB,255]:[...backgroundRGB,255],j*4);if(body||face)foreground[j]=255;if(face)skin[j]=255;if(body&&y<42)hair[j]=255;}
 for(let n=0;n<count;n++)faces.push([{x:(n*cell+cell*.3)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:68/H},{x:(n*cell+cell*.3)/W,y:68/H}]);
 return{data,W,H,options:{maps:{width:W,height:H,foreground,skin,hair},faces}};
}
const LIGHT=['faceLight','restoreFirst','edge','halo','faceKey','retouch','hairLight','pop','flash','keyWarmth'];
const lamp=(a,style)=>Core.generate(a,{style,seed:7})[0].components.find(c=>c.id==='recovery-light')?.p.rayRecovery;

test('v174: with measured faces the four styles carry the post-production lamp, each with its own character',()=>{
 const f=group(),a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});
 const auto=lamp(a,'recovery-auto-v2'),flash=lamp(a,'recovery-flash-v2'),sunset=lamp(a,'recovery-sunset-v2'),film=lamp(a,'recovery-filmflash-v2');
 for(const d of [auto,flash,sunset,film]){
  assert.equal(d.faceLight,1);assert.equal(d.restoreFirst,1);assert.equal(d.edge,1);assert.equal(d.halo,1);assert.equal(d.faceKey,1);assert.equal(d.retouch,1);
  assert.ok(d.people.every(p=>p.face&&p.face.rx>0),'each measured face is aimed at');assert.doesNotThrow(()=>Light.validate(d));
 }
 // Natural: no flash and no burned surround; the key light is the scene's, held back.
 assert.equal(auto.flash,undefined);assert.equal(auto.pop,undefined);assert.equal(auto.flashEV,0);assert.ok(Math.abs(auto.keyWarmth||0)<=.35);
 // Camera flash: a white flash with a punch; sunset: a broad warm key; film flash: the strongest flash on a held-down scene.
 assert.ok(flash.flash>0&&flash.pop>0&&flash.flashEV>0&&(flash.keyWarmth||0)<=.3);
 assert.ok(sunset.keyWarmth>=.5&&sunset.keyWarmth<=.65&&sunset.flash<flash.flash&&sunset.field.softness>flash.field.softness);
 assert.ok(film.flash>flash.flash&&film.pop>flash.pop&&film.ambientEV<0);
});

test('v174: restoration passes carry none of the light-only fields, so every component validates',()=>{
 const f=group({faceRGB:[40,35,32],bodyRGB:[30,32,31],backgroundRGB:[46,44,42]});let n=11;for(let i=0;i<f.data.length;i+=4){n=(Math.imul(n,1664525)+1013904223)>>>0;const v=(n>>>16)%17-8;for(let k=0;k<3;k++)f.data[i+k]=Math.max(0,Math.min(255,f.data[i+k]+v));}
 const a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});
 for(const style of ['recovery-auto-v2','recovery-flash-v2','recovery-sunset-v2','recovery-filmflash-v2']){
  const plan=Core.generate(a,{style,seed:5})[0];
  for(const c of plan.components){const d=c.p?.rayRecovery;if(!d)continue;assert.doesNotThrow(()=>Light.validate(d));if(d.stage!=='light')for(const k of LIGHT)assert.equal(d[k],undefined,style+' '+d.stage+' '+k);}
 }
});

test('v174: a face metered deep in shade gets a gentler flash and pop than a face that is only dim',()=>{
 const dim=group(),dark=group({faceRGB:[30,26,24],bodyRGB:[26,28,27],backgroundRGB:[34,33,32]});
 const aDim=Core.analyze(dim.data,dim.W,dim.H,{...dim.options,lightRecovery:true}),aDark=Core.analyze(dark.data,dark.W,dark.H,{...dark.options,lightRecovery:true});
 for(const style of ['recovery-flash-v2','recovery-filmflash-v2']){
  const a=lamp(aDim,style),b=lamp(aDark,style);
  assert.ok(b.flash<a.flash*.75,style+` flash ${a.flash} → ${b.flash}`);assert.ok(b.pop<a.pop,style+` pop ${a.pop} → ${b.pop}`);
 }
});
