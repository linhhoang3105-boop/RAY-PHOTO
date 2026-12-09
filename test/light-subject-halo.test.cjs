/* v175 subject halo. Many phone photos already carry a light ring round a person (HDR tone mapping): on the user's
   mountain photo the valley is about 1.5 stops brighter right next to the hair than 100 px out. The lamp's subject pop
   burnt the background down by a box round the person, so that ring stayed bright against a darker scene: a glow round
   the hair. With the light-stage field `halo` (0…1) the background close to the subject is brought down to the level of
   the background further out along the outline's normal.
   The ring is removed only where the nearest part of the subject is the head (hair mask, or the face widened to the head):
   beside the body a brighter neighbour is the scene (a rock the person sits on, sea glitter) and is left alone.
   Absent (or 0) = the v174 engine pixel for pixel (plans without `edge`, whose criterion v175 corrects). */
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
const encode=v=>Math.round(255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055));
const rect=(x,y,rx,ry,feather=0)=>({adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:feather});
// A dark-haired person in a dim valley: the hair covers the top 40 % of the figure. R is the engine's ring width for
// this frame (1.2 % of the long side).
const W=480,H=600,PX=.5,PY=.6,PRX=.18,PRY=.3,FX=.5,FY=.42,FRX=.06,FRY=.05,HY=.42,HRY=.12,R=.012*Math.max(W,H);
const x0=Math.round((PX-PRX)*W),x1=Math.round((PX+PRX)*W),y0=Math.round((PY-PRY)*H),y1=Math.round((PY+PRY)*H);
const inside=(x,y)=>x>=x0&&x<x1&&y>=y0&&y<y1,depth=(x,y)=>Math.min(x-x0,x1-1-x,y-y0,y1-1-y),hairEnd=Math.round((HY+HRY)*H);
const gap=(x,y)=>{const dx=Math.max(x0-x,0,x-x1+1),dy=Math.max(y0-y,0,y-y1+1);return Math.hypot(dx,dy);};
// Backgrounds as a linear gain over a flat valley, by distance from the person's outline.
const GROUNDS={
 flat:()=>1,
 // The camera's halo: 1.5 stops right at the outline, a quarter stop at 2R, gone by 5R.
 halo:g=>2**(1.5*Math.exp(-g/(1.2*R))),
 // A scene that already brightens toward the person at a steady rate all the way out (a sky toward a horizon).
 ramp:g=>2**(.9*(1-g/(10*R))),
};
function image(ground){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const t=((x*13+y*7)%5)-2,i=(y*W+x)*4;let rgb;
  if(inside(x,y)){const u=(x+.5)/W,v=(y+.5)/H;rgb=Math.hypot((u-FX)/FRX,(v-FY)/FRY)<1?[70+t,52+t,44+t]:[30+t,24+t,22+t];}
  else{const k=GROUNDS[ground](gap(x,y)),base=[.030,.040,.026];rgb=base.map(c=>encode(Math.min(1,c*k))+t);}
  data.set([...rgb,255],i);}
 return{width:W,height:H,data};
}
const person={id:'p',permission:rect(PX,PY,PRX,PRY,0),ev:2,confidence:.95,noise:.01,skinRegion:rect(FX,FY,FRX,FRY,.15),hairRegion:rect(PX,HY,PRX,HRY,0),face:{cx:FX,cy:FY,rx:FRX,ry:FRY}};
const plan={version:2,stage:'light',field:{cx:.5,cy:.5,rx:.6,ry:.8,angle:0,softness:.7},people:[person],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:.4,material:'region',faceLight:1,skinTone:1,faceKey:1,keyWarmth:.3};
function render(engine,p,ground='halo'){const out=image(ground);engine.setSource({fixture:JSON.stringify(p)+ground+Math.random()});engine.apply(out,copy(p),{amount:1});return out;}
const Y=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]);
const median=v=>{v.sort((a,b)=>a-b);return v[v.length>>1];};
// Median log luminance of the background at a distance band from the outline, beside the person (not above or below
// it): beside the hair (default) or beside the body further down.
const HAIR=[y0+10,hairEnd-10],BODY=[hairEnd+6*R,y1-20];
function band(d,lo,hi,rows=HAIR){const v=[];for(let y=rows[0];y<rows[1];y++)for(let x=0;x<W;x++){if(inside(x,y))continue;const g=gap(x,y);if(g<lo||g>=hi)continue;v.push(Math.log2(Y(d,(y*W+x)*4)+1e-5));}return median(v);}
const ring=(d,rows)=>band(d,1,R,rows)-band(d,6*R,9*R,rows);

test('without halo (or halo 0) the lamp renders pixel-identical to the v174 engine; halo is a bounded light-stage number',()=>{
 const Old=frozen('light-recovery-core-v174.js');
 for(const p of [plan,{...plan,pop:.85,flash:.75},{...plan,restoreFirst:1,retouch:1,hairLight:.6}]){const clean=copy(p);assert.deepEqual(Buffer.from(render(Light,clean).data),Buffer.from(render(Old,clean).data));}
 assert.deepEqual(Buffer.from(render(Light,{...plan,pop:.85,halo:0}).data),Buffer.from(render(Light,{...plan,pop:.85}).data));
 assert.equal(Light.validate({...plan,halo:1}).halo,1);
 for(const bad of [-.1,1.2,'1',NaN])assert.throws(()=>Light.validate({...plan,halo:bad}));
 assert.throws(()=>Light.validate({...plan,stage:'detail',halo:1,restoration:{}}));
});

test('a light ring round the hair in the source is brought down to the background further out; the person is untouched',()=>{
 const src=image('halo'),before=render(Light,plan),after=render(Light,{...plan,halo:1});
 const ringSrc=ring(src.data),ringOld=ring(before.data),ringNew=ring(after.data);
 assert.ok(ringSrc>.8,`the fixture carries a ${ringSrc.toFixed(2)}-stop halo`);
 assert.ok(Math.abs(ringOld-ringSrc)<.05,`v174 keeps it (${ringOld.toFixed(2)})`);
 assert.ok(ringNew<.35*ringSrc,`halo ${ringSrc.toFixed(2)} → ${ringNew.toFixed(2)} stops`);
 // Monotone: no band of the background comes out darker than the background far out (no dark ring instead).
 const far=band(after.data,6*R,9*R);for(let g=0;g<5*R;g+=R/2)assert.ok(band(after.data,g,g+R/2)>far-.12,`band ${g.toFixed(0)} px: ${(band(after.data,g,g+R/2)-far).toFixed(2)}`);
 // The far background and the person's own pixels are not changed by the halo pass.
 assert.ok(Math.abs(far-band(before.data,6*R,9*R))<.02,'far background');
 let moved=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(!inside(x,y)||depth(x,y)<3)continue;const i=(y*W+x)*4;for(let c=0;c<3;c++)moved=Math.max(moved,Math.abs(after.data[i+c]-before.data[i+c]));}
 assert.equal(moved,0,'the person is not darkened');
 // Beside the body (a hand, a leg) a brighter neighbour is taken as the scene and kept.
 assert.ok(Math.abs(ring(after.data,BODY)-ring(before.data,BODY))<.1,`body side ${ring(before.data,BODY).toFixed(2)} → ${ring(after.data,BODY).toFixed(2)}`);
});

test('a flat background or one that already brightens toward the person is kept: no dark ring round the subject',()=>{
 for(const ground of ['flat','ramp']){
  const before=render(Light,plan,ground),after=render(Light,{...plan,halo:1},ground);
  let worst=0;for(let g=1;g<5*R;g+=R/2)worst=Math.min(worst,band(after.data,g,g+R/2)-band(before.data,g,g+R/2));
  assert.ok(worst>-.15,`${ground}: the background next to the person darkens by ${(-worst).toFixed(2)} stops`);
 }
});

test('with the subject pop the burn is the v174 box falloff: on a background without a halo nothing else changes',()=>{
 const pop={...plan,pop:.85,flash:.75},before=render(Light,pop,'flat'),after=render(Light,{...pop,halo:1},'flat');
 let moved=0;for(let i=0;i<before.data.length;i+=4)for(let c=0;c<3;c++)if(Math.abs(after.data[i+c]-before.data[i+c])>2)moved++;
 assert.equal(moved,0,'pixels moved by more than two levels');
});
