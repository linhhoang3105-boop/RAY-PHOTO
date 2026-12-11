/* v177 Flash máy ảnh against the light. A Threads before/after pair ("chụp chỗ này bị ngược sáng rồi … Và kết quả")
   measured what a real flash does to a backlit portrait: face +1.85 EV, the bright background behind it −0.8 EV, the
   sun-rimmed hair down with it, skin pinker (hue 30° against 36° for a warm key). The generator now:
   1. holds the ambient down for Flash máy ảnh with metered faces, as far as the backlight score asks (at most 0.9 EV),
      less what the scene itself needs lifted (sceneEV), and never more than the face lamp can give back (maxEV);
   2. gives every metered face back exactly that hold-down (and the scene's lift it no longer gets), so the face keeps
      its level;
   3. cools the key with the backlight score (at most to −0.3), less the darker the face is metered.
   A photo that is not backlit, or only barely, gets the v176 plan unchanged. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/darkroom/ai-composer-core.js'),Light=require('../dist/darkroom/light-recovery-core.js');
function group({count=3,faceRGB=[75,67,61],bodyRGB=[64,70,67],backgroundRGB=[82,78,74]}={}){
 const W=240,H=160,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=foreground.slice(),hair=foreground.slice(),faces=[],cell=W/count;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=y*W+x,local=x%cell,body=local>cell*.2&&local<cell*.8&&y>35&&y<145,face=local>cell*.3&&local<cell*.7&&y>40&&y<68;data.set(face?[...faceRGB,255]:body?[...bodyRGB,255]:[...backgroundRGB,255],j*4);if(body||face)foreground[j]=255;if(face)skin[j]=255;if(body&&y<42)hair[j]=255;}
 for(let n=0;n<count;n++)faces.push([{x:(n*cell+cell*.3)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:68/H},{x:(n*cell+cell*.3)/W,y:68/H}]);
 return{data,W,H,options:{maps:{width:W,height:H,foreground,skin,hair},faces}};
}
const analyze=o=>{const f=group(o);return Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});};
const lamp=(a,style='recovery-flash-v2')=>Core.generate(a,{style,seed:7})[0].components.find(c=>c.id==='recovery-light')?.p.rayRecovery;
// The same analysis with the backlight score set by hand: the plan the generator makes for that photo without
// (or with a different) backlight reading, everything else equal.
const withBacklight=(a,v)=>{const b=JSON.parse(JSON.stringify(a));b.lightRecovery.scores.backlight=v;return b;};
const BACKLIT={count:1,faceRGB:[70,58,50],bodyRGB:[40,42,41],backgroundRGB:[225,228,232]};
const DEEP_SHADE={count:1,faceRGB:[28,24,22],bodyRGB:[20,21,20],backgroundRGB:[225,228,232]};

test('v177: a backlit flash portrait holds the scene down and gives each face exactly that much back',()=>{
 const a=analyze(BACKLIT),d=lamp(a),off=lamp(withBacklight(a,0));
 assert.ok(a.lightRecovery.scores.backlight>.8,'the fixture reads as backlit');
 assert.doesNotThrow(()=>Light.validate(d));
 assert.ok(d.ambientEV<=-.5&&d.ambientEV>=-.9,'the bright background is held down like a real flash photo: '+d.ambientEV);
 assert.equal(off.ambientEV,undefined,'without the backlight reading there is no hold-down');
 assert.equal(d.sceneEV,0);
 for(let i=0;i<d.people.length;i++){
  assert.ok(Math.abs(d.people[i].ev+d.ambientEV-off.people[i].ev)<1e-3,`face ${i} keeps its level: ${d.people[i].ev} ${d.ambientEV} vs ${off.people[i].ev}`);
  assert.ok(d.people[i].ev<=d.maxEV);
 }
 // The flash's own character is unchanged: same strength, same punch.
 assert.equal(d.flash,off.flash);assert.equal(d.flashEV,off.flashEV);assert.equal(d.pop,off.pop);
 // Flash phim stays the stronger hold-down.
 assert.ok(lamp(a,'recovery-filmflash-v2').ambientEV<d.ambientEV);
});

test('v177: the flash key turns cool against the light, but not on a face metered deep in shade',()=>{
 const a=analyze(BACKLIT),d=lamp(a),off=lamp(withBacklight(a,0));
 assert.ok((off.keyWarmth||0)>=0,'without backlight the key is the scene\'s own, held back');
 assert.ok(d.keyWarmth<0&&d.keyWarmth>=-.3,'a white flash reads slightly cool on backlit skin: '+d.keyWarmth);
 const s=analyze(DEEP_SHADE),ds=lamp(s),offs=lamp(withBacklight(s,0));
 assert.ok(s.lightRecovery.scores.backlight>.8);
 assert.ok(Math.abs((ds.keyWarmth||0)-(offs.keyWarmth||0))<.02,`a face with little colour left keeps its key, no pale pink mask: ${ds.keyWarmth} vs ${offs.keyWarmth}`);
 // Only Flash máy ảnh cools: the other looks keep their key.
 for(const style of ['recovery-auto-v2','recovery-sunset-v2','recovery-filmflash-v2'])assert.equal(lamp(a,style).keyWarmth,lamp(withBacklight(a,0),style).keyWarmth,style);
});

test('v177: the hold-down never takes from a face more than the lamp can give back',()=>{
 const a=analyze(DEEP_SHADE),d=lamp(a),off=lamp(withBacklight(a,0));
 const need=Math.max(...off.people.map(p=>p.ev));
 assert.ok(need>d.maxEV-.9,'the fixture needs nearly the whole lamp: '+need);
 assert.doesNotThrow(()=>Light.validate(d));
 assert.ok(Math.abs(d.ambientEV-(need-d.maxEV))<1e-3,`the hold-down is limited to the lamp's headroom: ${d.ambientEV} vs ${need-d.maxEV}`);
 for(let i=0;i<d.people.length;i++)assert.ok(Math.abs(d.people[i].ev+d.ambientEV-off.people[i].ev)<1e-3,'the face keeps its level');
});

test('v177: a photo that is not backlit, or barely, keeps the v176 flash plan; a scene that needs a lift holds down less',()=>{
 const a=analyze({}),plain=lamp(a);
 assert.equal(a.lightRecovery.scores.backlight,0);
 assert.equal(plain.ambientEV,undefined);assert.ok(plain.keyWarmth>=0);assert.ok(plain.sceneEV>.2,'the fixture scene needs a lift: '+plain.sceneEV);
 // A trace of backlight (the hazy mountain photo read .007) changes nothing: the scene's own lift outweighs it.
 assert.deepEqual(lamp(withBacklight(a,.02)).people,plain.people);
 assert.equal(lamp(withBacklight(a,.02)).ambientEV,undefined);assert.equal(lamp(withBacklight(a,.02)).sceneEV,plain.sceneEV);
 // A clear backlight on the same scene: the lift the scene needed is taken off the hold-down first.
 const half=lamp(withBacklight(a,.5)),full=lamp(withBacklight(a,1));
 for(const d of [half,full]){
  assert.doesNotThrow(()=>Light.validate(d));
  assert.ok(d.ambientEV<-.1&&d.ambientEV>=-.9+plain.sceneEV-1e-3,`hold-down less the scene's lift: ${d.ambientEV} (lift ${plain.sceneEV})`);
  assert.equal(d.sceneEV,0);
  for(let i=0;i<d.people.length;i++)assert.ok(Math.abs(d.people[i].ev+d.ambientEV-(plain.people[i].ev+plain.sceneEV))<1e-3,`each face keeps its level, the scene's lift included: ${d.people[i].ev} ${d.ambientEV} vs ${plain.people[i].ev}+${plain.sceneEV}`);
 }
 assert.ok(full.ambientEV<half.ambientEV,'more backlight, more hold-down');
});
