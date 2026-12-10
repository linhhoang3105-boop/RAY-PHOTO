/* v176 on the user's backlit photo with sun flare (girl with mushrooms): "why is the face not sharp?".
   1. hairTone (light stage, 0…1): the hair light lifted every hair pixel above near-black when the face was already
      bright enough (no clean pass to read strands against), so soft shaded hair inside the hair mask became a flat grey
      patch with the mask's outline; and the film flash gave the dark hair round a face most of the face's gain. With
      hairTone only strands brighter than their clean local mean are lifted, and dark owned pixels that are not skin get
      less of the film flash. Absent = the v175 engine pixel for pixel.
   2. Restoration `floor` (veil stage, 0…1): a veil laid over the whole frame (black point a quarter of the way to white)
      is subtracted in linear light with a soft knee. Absent = the v175 restoration pixel for pixel.
   3. The generator counts a very high black point with flat local contrast as a veil even when the brightest pixels
      miss the bright-source rule (the photo read p99 .859 against .86) and adds the floor to the veil layer. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Light=require('../dist/darkroom/light-recovery-core.js'),Restoration=require('../dist/darkroom/light-recovery-restoration.js');
const Core=require('../dist/darkroom/ai-composer-core.js');
function frozen(name){
 const file=path.join(__dirname,'fixtures/legacy',name),dist=path.join(__dirname,'../dist/darkroom'),module={exports:{}};
 new Function('module','exports','require',fs.readFileSync(file,'utf8'))(module,module.exports,id=>require(id.startsWith('./')?path.join(dist,id):id));
 return module.exports;
}
const copy=v=>JSON.parse(JSON.stringify(v));
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
const rect=(x,y,rx,ry,feather=0)=>({adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:feather});
const Y=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]);
const median=v=>{v.sort((a,b)=>a-b);return v[v.length>>1];};

// A person whose face is already bright enough (the lamp has almost nothing to add) and whose hair above the face is
// soft and shaded: flat (no strands) on the left half, striped strands on the right half.
const W=360,H=480,PX=.5,PY=.55,PRX=.3,PRY=.43,FX=.5,FY=.42,FRX=.12,FRY=.09,HX=.5,HY=.24,HRX=.28,HRY=.1;
const px=(u,v)=>[Math.round(u*W),Math.round(v*H)];
const [hx0,hy0]=px(HX-HRX+.02,HY-HRY+.02),[hx1,hy1]=px(HX+HRX-.02,HY+HRY-.02),hxm=Math.round(HX*W);
function portrait({side=null,face:skin=[176,150,138]}={}){side=side??null;
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=(x+.5)/W,v=(y+.5)/H,t=((x*13+y*7)%5)-2,i=(y*W+x)*4,inPerson=Math.abs(u-PX)<PRX&&Math.abs(v-PY)<PRY,face=Math.hypot((u-FX)/FRX,(v-FY)/FRY)<1;
  let rgb=[150+t,160+t,170+t];
  if(inPerson){
   if(face)rgb=skin.map(c=>c+t);
   else if(Math.abs(u-HX)<HRX&&Math.abs(v-HY)<HRY)rgb=x<hxm?[82+t,78+t,76+t]:(x%6<2?[118+t,104+t,96+t]:[62+t,58+t,56+t]);
   else if(side&&Math.abs(u-side)<.035&&Math.abs(v-FY)<FRY*1.2)rgb=[44+t,38+t,36+t];
   else rgb=[96+t,98+t,110+t];
  }
  data.set([...rgb,255],i);
 }
 return{width:W,height:H,data};
}
const person={id:'p',permission:rect(PX,PY,PRX,PRY,0),ev:.001,confidence:.95,noise:.01,skinRegion:rect(FX,FY,FRX,FRY,.15),hairRegion:rect(HX,HY,HRX,HRY,0),face:{cx:FX,cy:FY,rx:FRX,ry:FRY}};
const plan={version:2,stage:'light',field:{cx:.5,cy:.5,rx:.6,ry:.8,angle:0,softness:.7},people:[person],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:.4,material:'region',faceLight:1,skinTone:1,faceKey:1,restoreFirst:1,retouch:1,hairLight:.6,edge:1,halo:1};
function render(engine,p,options){const out=portrait(options||{});engine.setSource({fixture:JSON.stringify(p)+JSON.stringify(options||{})+Math.random()});engine.apply(out,copy(p),{amount:1});return out;}
// Median lift (stops) over a box, against the unedited fixture.
function lift(after,options,x0,y0,x1,y1,pick=()=>true){const src=portrait(options||{}),v=[];for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){if(!pick(x,y))continue;const i=(y*W+x)*4;v.push(Math.log2((Y(after.data,i)+1e-5)/(Y(src.data,i)+1e-5)));}return median(v);}

test('without hairTone (or hairTone 0) the lamp renders pixel-identical to the v175 engine; hairTone is a bounded light-stage number',()=>{
 const Old=frozen('light-recovery-core-v175.js');
 for(const p of [plan,{...plan,people:[{...person,ev:.8}]},{...plan,flash:.75,pop:.7,flashEV:.35,hairLight:1}]){const clean=copy(p);assert.deepEqual(Buffer.from(render(Light,clean).data),Buffer.from(render(Old,clean).data));}
 assert.deepEqual(Buffer.from(render(Light,{...plan,hairTone:0}).data),Buffer.from(render(Light,plan).data));
 assert.equal(Light.validate({...plan,hairTone:1}).hairTone,1);
 for(const bad of [-.1,1.2,'1',NaN])assert.throws(()=>Light.validate({...plan,hairTone:bad}));
 assert.throws(()=>Light.validate({...plan,stage:'detail',hairTone:1,restoration:{}}));
});

test('soft shaded hair with no strands is no longer lifted into a flat grey patch; bright strands still get the hair light',()=>{
 const Old=frozen('light-recovery-core-v175.js'),before=render(Old,plan),after=render(Light,{...plan,hairTone:1});
 const flat=[hx0,hy0,hxm-4,hy1],strands=[hxm+4,hy0,hx1,hy1];
 const oldFlat=lift(before,null,...flat),newFlat=lift(after,null,...flat);
 assert.ok(oldFlat>.3,`v175 lifts flat hair by ${oldFlat.toFixed(2)} stops (the grey patch)`);
 assert.ok(Math.abs(newFlat)<.05,`flat hair ${oldFlat.toFixed(2)} → ${newFlat.toFixed(2)} stops`);
 const bright=(x)=>x%6<2,strand=lift(after,null,...strands,x=>bright(x)&&x%6===0),gap=lift(after,null,...strands,x=>x%6===4);
 assert.ok(strand>.15,`strands keep the sheen: ${strand.toFixed(2)} stops`);
 assert.ok(strand>gap+.1,`strands ${strand.toFixed(2)} vs gaps ${gap.toFixed(2)} stops`);
});

test('the film flash gives dark hair beside the face much less of the face gain; the face itself is lit as before',()=>{
 const side=FX-FRX-.035,options={side,face:[100,84,78]},lamp={...plan,people:[{...person,ev:.3}],flashEV:.35,mode:'hard'},flash={...lamp,flash:.75};
 delete lamp.hairLight;delete flash.hairLight;
 const Old=frozen('light-recovery-core-v175.js'),[sx0,sy0]=px(side-.03,FY-FRY),[sx1,sy1]=px(side+.03,FY+FRY),[fx0,fy0]=px(FX-FRX*.4,FY-FRY*.4),[fx1,fy1]=px(FX+FRX*.4,FY+FRY*.4);
 // The film flash's own part: the same lamp with and without it.
 const part=(engine,extra,box)=>lift(render(engine,{...flash,...extra},options),options,...box)-lift(render(engine,{...lamp,...extra},options),options,...box);
 const sideBox=[sx0,sy0,sx1,sy1],faceBox=[fx0,fy0,fx1,fy1],oldSide=part(Old,{},sideBox),newSide=part(Light,{hairTone:1},sideBox),oldFace=part(Old,{},faceBox),newFace=part(Light,{hairTone:1},faceBox);
 assert.ok(oldSide>.2,`v175's film flash lifts the dark hair beside the face by ${oldSide.toFixed(2)} stops`);
 assert.ok(newSide<.5*oldSide,`film flash on dark hair ${oldSide.toFixed(2)} → ${newSide.toFixed(2)} stops`);
 assert.ok(oldFace>.3&&Math.abs(newFace-oldFace)<.05,`film flash on the face ${oldFace.toFixed(2)} → ${newFace.toFixed(2)} stops`);
});

// A frame under a flare veil: every tone sits on a floor of about sRGB 70.
function veiled(){
 const w=256,h=64,data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const s=x/(w-1),i=(y*w+x)*4,scene=[s*.85,s*.8,s*.75],veil=.06;data.set([...scene.map(c=>Math.round(255*((c+veil)<=.0031308?(c+veil)*12.92:1.055*Math.pow(c+veil,1/2.4)-.055))),255],i);if(x===w-1)data.set([255,255,255,255],i);}
 return{width:w,height:h,data};
}
const veilDesc={version:2,stage:'veil',strength:.57,lumaNoise:.002,chromaNoise:.002,confidence:.71,blur:.5,clippingRisk:0,scope:'scene'};

test('the veil floor is opt-in: without it the restoration is the v175 one pixel for pixel; floor is a bounded veil-only number',()=>{
 const Old=frozen('light-recovery-restoration-v175.js'),a=veiled(),b=veiled();
 Restoration.clearCache();Restoration.apply(a,Restoration.validate(copy(veilDesc)),{amount:1});Old.clearCache();Old.apply(b,Old.validate(copy(veilDesc)),{amount:1});
 assert.deepEqual(Buffer.from(a.data),Buffer.from(b.data));
 assert.equal(Restoration.validate({...veilDesc,floor:.85}).floor,.85);
 for(const bad of [-.1,1.2,'1',NaN])assert.throws(()=>Restoration.validate({...veilDesc,floor:bad}));
 assert.throws(()=>Restoration.validate({...veilDesc,stage:'detail',floor:.5}));
 assert.throws(()=>Old.validate({...veilDesc,floor:.5}),'a v175 build rejects the new field instead of ignoring it');
});

test('the veil floor takes the common floor off in linear light: blacks return, tone order is kept, white stays white',()=>{
 // A token strength: the bounded dehaze moves nothing visible, so the floor is what acts.
 const src=veiled(),out=veiled();Restoration.clearCache();Restoration.apply(out,Restoration.validate({...veilDesc,strength:.001,floor:.85}),{amount:1});
 const row=y=>Array.from({length:src.width},(_,x)=>Y(out.data,(y*src.width+x)*4));
 const before=Y(src.data,0),after=row(0);
 assert.ok(before>.05,'the fixture starts on a veil');
 assert.ok(after[0]<.5*before,`darkest tone ${before.toFixed(3)} → ${after[0].toFixed(3)} (linear)`);
 for(let x=1;x<after.length;x++)assert.ok(after[x]>=after[x-1]-1e-3,`tone order kept at ${x}`);
 const i=(src.width-1)*4;for(let c=0;c<3;c++)assert.ok(out.data[i+c]>=250,'white stays white');
 // Mid tones lose about the veil, not more: a mid grey keeps most of its level.
 const mid=src.width>>1;assert.ok(after[mid]>.7*Y(src.data,mid*4),`mid ${Y(src.data,mid*4).toFixed(3)} → ${after[mid].toFixed(3)}`);
});

function group({bodyRGB,faceRGB=[150,128,118],backgroundRGB=[150,160,168],withFaces=true}){
 const W=240,H=160,count=3,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=foreground.slice(),hair=foreground.slice(),faces=[],cell=W/count;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=y*W+x,local=x%cell,body=local>cell*.2&&local<cell*.8&&y>35&&y<145,face=local>cell*.3&&local<cell*.7&&y>40&&y<68;data.set(face?[...faceRGB,255]:body?[...bodyRGB,255]:[...backgroundRGB,255],j*4);foreground[j]=body?255:0;skin[j]=face?255:0;}
 if(withFaces)for(let n=0;n<count;n++)faces.push([{x:(n*cell+cell*.3)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:68/H},{x:(n*cell+cell*.3)/W,y:68/H}]);
 return{data,W,H,options:{maps:{width:W,height:H,foreground,skin,hair},faces}};
}

test('a frame whose black point sits a quarter of the way to white, well below the faces, gets a scene-wide veil layer with the floor, without a bright source',()=>{
 const veil=group({bodyRGB:[88,86,92]}),a=Core.analyze(veil.data,veil.W,veil.H,{...veil.options,lightRecovery:true});
 assert.ok(a.lightRecovery.metrics.p99<.86&&a.lightRecovery.metrics.blackPoint>.3,'no bright source, very high black point');
 for(const style of ['recovery-auto-v2','recovery-flash-v2','recovery-filmflash-v2']){
  const p=Core.generate(a,{style})[0],layer=p.components.find(c=>c.id==='recovery-veil');
  assert.ok(layer,`${style}: veil layer`);const r=layer.p.rayRecovery.restoration;assert.equal(r.scope,'scene');assert.ok(r.floor>.5&&r.floor<=1,`${style}: floor ${r.floor}`);
  const light=p.components.find(c=>c.id==='recovery-light');if(light)assert.equal(light.p.rayRecovery.hairTone,1);
 }
 // A normal frame with real blacks keeps the old behaviour: no veil layer, no floor.
 const clear=group({bodyRGB:[20,22,26]}),b=Core.analyze(clear.data,clear.W,clear.H,{...clear.options,lightRecovery:true});
 for(const style of ['recovery-auto-v2','recovery-flash-v2'])assert.equal(Core.generate(b,{style})[0].components.some(c=>c.p.rayRecovery?.restoration?.floor!==undefined),false);
 // The same high black point with faces hardly brighter than it is a dim faded photo, not a veil: no dehaze, no floor
 // (removing the floor would mostly darken those faces). Also without faces, against the scene median.
 for(const withFaces of [true,false]){
  const dim=group({faceRGB:[75,67,61],bodyRGB:[64,70,67],backgroundRGB:[82,78,74],withFaces}),c=Core.analyze(dim.data,dim.W,dim.H,{...(withFaces?dim.options:{}),lightRecovery:true});
  assert.ok(c.lightRecovery.metrics.blackPoint>.25&&c.lightRecovery.metrics.localContrast<.1,'raised, flat floor');assert.ok(c.lightRecovery.scores.veil<.28,'subject at the floor is not veil evidence');
  for(const style of ['recovery-auto-v2','recovery-flash-v2'])assert.equal(Core.generate(c,{style})[0].components.some(x=>x.id==='recovery-veil'),false);
 }
});
