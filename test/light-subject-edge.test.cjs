/* v174 subject edge: the clean pass before the lamp (restoreFirst) gates its light by the brightest clean value close by,
   so the soft edge between a white shirt and a dark arm is lit like the shirt (no X-ray rim). A backlit person against a
   bright sea or sky has the background as that bright neighbour: the dark rim of a cap or coat was gated off and stayed
   black round the lifted subject — a dark outline on the user's sea photo. With the light-stage field `edge` (0…1) only
   the subject's own pixels count. Absent (or 0) = the v173 engine pixel for pixel. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Light=require('../dist/darkroom/light-recovery-core.js');
function frozen(name){
 const file=path.join(__dirname,'fixtures/legacy',name),dist=path.join(__dirname,'../dist/darkroom'),module={exports:{}};
 new Function('module','exports','require',fs.readFileSync(file,'utf8'))(module,module.exports,id=>require(id.startsWith('./')?path.join(dist,id):id));
 return module.exports;
}
const copy=v=>JSON.parse(JSON.stringify(v));
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
const rect=(x,y,rx,ry,feather=0)=>({adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:feather});
// A backlit person on a bright sea: a near-black cap and coat (the silhouette), a dark face, bright glittering water.
const W=240,H=300,PX=.5,PY=.56,PRX=.2,PRY=.36,FX=.5,FY=.36,FRX=.07,FRY=.06;
const x0=Math.round((PX-PRX)*W),x1=Math.round((PX+PRX)*W),y0=Math.round((PY-PRY)*H),y1=Math.round((PY+PRY)*H);
const inside=(x,y)=>x>=x0&&x<x1&&y>=y0&&y<y1,depth=(x,y)=>Math.min(x-x0,x1-1-x,y-y0,y1-1-y),gap=(x,y)=>Math.max(x0-x,x-x1+1,y0-y,y-y1+1);
function part(x,y){
 if(!inside(x,y))return 'sea';const u=(x+.5)/W,v=(y+.5)/H;
 if(Math.hypot((u-FX)/FRX,(v-FY)/FRY)<1)return 'face';return v<FY-FRY*.6?'cap':'coat';
}
function image(){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=part(x,y),t=((x*13+y*7)%5)-2;let rgb;
  if(k==='sea')rgb=(x+y*3)%7?[196+t,186+t,168+t]:[236,226,206];else if(k==='face')rgb=[40+t,31+t,27+t];else if(k==='cap')rgb=[31+t,24+t,21+t];else rgb=[34+t,26+t,23+t];
  data.set([...rgb,255],(y*W+x)*4);}
 return{width:W,height:H,data};
}
const person={id:'p',permission:rect(PX,PY,PRX,PRY,0),ev:3,confidence:.95,noise:.01,skinRegion:rect(FX,FY,FRX,FRY,.15),face:{cx:FX,cy:FY,rx:FRX,ry:FRY}};
const plan={version:2,stage:'light',field:{cx:.5,cy:.5,rx:.6,ry:.8,angle:0,softness:.7},people:[person],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:.6,material:'region',faceLight:1,skinTone:1,restoreFirst:1,faceKey:1,hairLight:.6,retouch:1,keyWarmth:.3};
function render(engine,p){const out=image();engine.setSource({fixture:JSON.stringify(p)+Math.random()});engine.apply(out,copy(p),{amount:1});return out;}
const src=image(),Y=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]);
// Lift in stops of the dark cap and coat: on their rim (the outer 2 px of the outline) and well inside (12 px or more).
function lift(out,near){const v=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=part(x,y);if(k!=='cap'&&k!=='coat')continue;const e=depth(x,y);if(near?e>1:e<12)continue;const i=(y*W+x)*4;v.push(Math.log2((Y(out.data,i)+1e-4)/(Y(src.data,i)+1e-4)));}v.sort((a,b)=>a-b);return v[v.length>>1];}
function seaShift(out){let m=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(inside(x,y)||gap(x,y)>6)continue;const i=(y*W+x)*4;m=Math.max(m,Math.abs(Math.log2((Y(out.data,i)+1e-4)/(Y(src.data,i)+1e-4))));}return m;}

test('without edge (or edge 0) the lamp renders pixel-identical to the v173 engine; edge is a bounded light-stage number',()=>{
 const Old=frozen('light-recovery-core-v173.js');
 for(const p of [plan,{...plan,pop:.85,flash:.75},{...plan,retouch:undefined,faceKey:undefined}]){const clean=JSON.parse(JSON.stringify(p));assert.deepEqual(Buffer.from(render(Light,clean).data),Buffer.from(render(Old,clean).data));}
 assert.deepEqual(Buffer.from(render(Light,{...plan,edge:0}).data),Buffer.from(render(Light,plan).data));
 assert.equal(Light.validate({...plan,edge:1}).edge,1);
 for(const bad of [-.1,1.2,'1',NaN])assert.throws(()=>Light.validate({...plan,edge:bad}));
 assert.throws(()=>Light.validate({...plan,stage:'detail',edge:1,restoration:{}}));
});

test('a backlit silhouette: without edge its dark rim stays black round the lifted subject; with edge the rim is lifted with it',()=>{
 const before=render(Light,plan),after=render(Light,{...plan,edge:1});
 const rimOld=lift(before,true),rimNew=lift(after,true),coreOld=lift(before,false),coreNew=lift(after,false);
 // The interior is lifted the same; the rim no longer lags far behind it (the outline).
 assert.ok(Math.abs(coreNew-coreOld)<.15,`interior ${coreOld.toFixed(2)} → ${coreNew.toFixed(2)}`);
 assert.ok(coreOld-rimOld>.8,`the v173 rim lags ${(coreOld-rimOld).toFixed(2)} stops`);
 assert.ok(rimNew>rimOld+.4&&coreNew-rimNew<.65*(coreOld-rimOld),`rim ${rimOld.toFixed(2)} → ${rimNew.toFixed(2)} (interior ${coreNew.toFixed(2)})`);
 // No light spills onto the sea next to the subject.
 assert.ok(seaShift(after)<=seaShift(before)+.02,`sea ${seaShift(before).toFixed(3)} → ${seaShift(after).toFixed(3)}`);
});
