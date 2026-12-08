/* v168 "Đèn kiểu hậu kỳ": a key light on each detected face (faceKey), a hair light (hairLight) and subject pop (pop:
   a soft burn of the surroundings by distance from the subject, clarity on clothes and hair, never on skin). */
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
// A backlit person on mid-tone grass under a bright sky: small dark face (darker eyes), dark hair in strands (some catch
// a little light, the gaps are black), a grey shirt with folds.
function scene(W=240,H=300){
 const data=new Uint8ClampedArray(W*H*4),permission=rect(.5,.55,.2,.4,0),inside=Scope.weight(permission,W,H);
 const face=(u,v)=>Math.hypot((u-.5)/.07,(v-.3)/.07*H/W)<1,eye=(u,v)=>Math.abs(v-.29)<.008&&(Math.abs(u-.475)<.012||Math.abs(u-.525)<.012),hair=(u,v)=>Math.hypot((u-.5)/.13,(v-.29)/.13*H/W)<1&&!face(u,v);
 const part=(x,y)=>{const u=x/W,v=y/H;if(!inside(x,y))return v<.18?'sky':'grass';return eye(u,v)?'eye':face(u,v)?'face':hair(u,v)?'hair':v>.4?'shirt':'edge';};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const kind=part(x,y);let rgb;
  if(kind==='sky')rgb=[235,228,210];else if(kind==='grass')rgb=[58+(x*7%11),84+(y*5%9),44];else if(kind==='eye')rgb=[10,9,9];else if(kind==='face')rgb=[40,31,28];
  else if(kind==='hair')rgb=x%4===0?[44,30,24]:x%4===2?[22,15,12]:[6,5,5];else if(kind==='shirt')rgb=(y>>3)%2?[120,122,130]:[100,102,110];else rgb=[30,30,30];
  data.set([...rgb,255],(y*W+x)*4);
 }
 const person={id:'p',permission,ev:3,confidence:.95,noise:.01,skinRegion:rect(.5,.3,.07,.07*W/H,.2),hairRegion:rect(.5,.25,.13,.08,.1)};
 const plan={version:2,stage:'light',field:{cx:.5,cy:.45,rx:.6,ry:.8,angle:0,softness:.7},people:[person],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0,material:'region',faceLight:1,skinTone:1,restoreFirst:1};
 return{W,H,image:{width:W,height:H,data},plan,part,face:{cx:.5,cy:.3,rx:.07,ry:.07*W/H}};
}
function render(engine,f,plan){const out={...f.image,data:f.image.data.slice()};engine.setSource({fixture:JSON.stringify(plan)+Math.random()});engine.apply(out,plan);return out;}
const withFace=(f,extra={})=>({...f.plan,...extra,people:[{...f.plan.people[0],face:f.face}]});
function mean(f,out,kind,fn=Math.log2){let s=0,n=0;for(let y=0;y<f.H;y++)for(let x=0;x<f.W;x++)if(f.part(x,y)===kind){s+=fn(lum(out.data,(y*f.W+x)*4)+1e-5);n++;}return s/n;}

test('without the v168 fields the lamp renders pixel-identical to the v167 engine',()=>{
 const Old=frozen('light-recovery-core-v167.js'),f=scene();
 for(const plan of [f.plan,{...f.plan,restoreFirst:undefined},{...f.plan,material:undefined,faceLight:undefined,skinTone:undefined}]){
  const clean=JSON.parse(JSON.stringify(plan));assert.deepEqual(Buffer.from(render(Light,f,clean).data),Buffer.from(render(Old,f,clean).data));
 }
 // A face box without faceKey changes nothing either; zero equals absent.
 assert.deepEqual(Buffer.from(render(Light,f,withFace(f)).data),Buffer.from(render(Light,f,f.plan).data));
 assert.deepEqual(Buffer.from(render(Light,f,{...withFace(f),faceKey:0,hairLight:0,pop:0}).data),Buffer.from(render(Light,f,f.plan).data));
});

test('faceKey, hairLight, pop and a person face are bounded light-stage fields',()=>{
 const f=scene(),ok=Light.validate(withFace(f,{faceKey:1,hairLight:.5,pop:.85}));assert.deepEqual([ok.faceKey,ok.hairLight,ok.pop],[1,.5,.85]);assert.deepEqual(ok.people[0].face,f.face);
 for(const bad of [{faceKey:1.2},{hairLight:-.1},{pop:'1'},{pop:1,stage:'noise',restoration:{version:2,stage:'noise'}}])assert.throws(()=>Light.validate({...f.plan,...bad}),JSON.stringify(bad));
 for(const face of [{cx:.5,cy:.5,rx:0,ry:.1},{cx:1.5,cy:.5,rx:.1,ry:.1},{cx:.5,cy:.5,rx:.1},{cx:.5,cy:.5,rx:.1,ry:.1,angle:3}])assert.throws(()=>Light.validate({...f.plan,people:[{...f.plan.people[0],face}]}),JSON.stringify(face));
});

test('the key light gives a small face the light its meter asked for, and the eyes stay dark',()=>{
 const f=scene(),before=render(Light,f,withFace(f)),after=render(Light,f,withFace(f,{faceKey:1})),source=f.image;
 const gain=out=>mean(f,out,'face')-mean(f,source,'face');
 const planned=3*.95;assert.ok(gain(after)>gain(before)+.15&&gain(after)>planned*.9,`face ${gain(before)} → ${gain(after)} EV of ${planned}`);assert.ok(gain(after)<=planned+.05,'never more than the planned EV');
 assert.ok(mean(f,after,'face')-mean(f,after,'eye')>=mean(f,before,'face')-mean(f,before,'eye'),'eyes keep their depth');
 // The shirt and the background are not part of the key.
 assert.ok(Math.abs(mean(f,after,'shirt')-mean(f,before,'shirt'))<.05);assert.ok(Math.abs(mean(f,after,'grass')-mean(f,before,'grass'))<.01);
});

test('the hair light makes strands shine and keeps the gaps between them black',()=>{
 const f=scene(),before=render(Light,f,f.plan),after=render(Light,f,{...f.plan,hairLight:1});
 const at=(out,x,y)=>lum(out.data,(y*f.W+x)*4),y=Math.round(f.H*.2);let lit=0,gap=0,litN=0,gapN=0,black=0;
 for(let x=Math.round(f.W*.4);x<Math.round(f.W*.6);x++){if(f.part(x,y)!=='hair')continue;const k=x%4;const g=Math.log2((at(after,x,y)+1e-5)/(at(before,x,y)+1e-5));if(k===0){lit+=g;litN++;}else if(k===2){gap+=g;gapN++;}else black=Math.max(black,Math.abs(after.data[(y*f.W+x)*4]-before.data[(y*f.W+x)*4]));}
 assert.ok(litN&&gapN);lit/=litN;gap/=gapN;assert.ok(lit>.3,'strands catch light '+lit);assert.ok(lit>gap+.15,`strands ${lit} vs gaps ${gap}`);assert.ok(black<=2,'black stays black '+black);
});

test('pop burns the surroundings by distance from the subject, with no halo, and keeps highlights',()=>{
 const f=scene(),before=render(Light,f,f.plan),after=render(Light,f,{...f.plan,pop:1});
 const ev=(x,y)=>Math.log2((lum(after.data,(y*f.W+x)*4)+1e-5)/(lum(before.data,(y*f.W+x)*4)+1e-5));
 // Along the grass from the subject outward, the burn only grows; close to the subject nothing changes.
 const y=Math.round(f.H*.7);let last=1,first=null;for(let x=Math.round(f.W*.72);x<f.W;x+=2){if(f.part(x,y)!=='grass')continue;const e=ev(x,y);if(first===null)first=e;assert.ok(e<=last+.02,`monotonic at ${x}: ${e} after ${last}`);last=e;}
 assert.ok(Math.abs(first)<.02,'no change next to the subject '+first);assert.ok(last<-.3,'far grass is darker '+last);
 // The bright sky in the far corner keeps more of its level than the grass in the other far corner.
 assert.ok(ev(2,2)>ev(2,f.H-3)+.1,`sky ${ev(2,2)} vs grass ${ev(2,f.H-3)}`);
 // The subject itself is not burnt: its mean only rises (clarity is symmetric, the light unchanged).
 assert.ok(Math.abs(mean(f,after,'face')-mean(f,before,'face'))<.05);
});

test('pop clarity adds local contrast to clothes but never to skin',()=>{
 const f=scene(),before=render(Light,f,f.plan),after=render(Light,f,{...f.plan,pop:1});
 const contrast=(out,kind)=>{let s=0,n=0;for(let y=1;y<f.H;y++)for(let x=0;x<f.W;x++){if(f.part(x,y)!==kind||f.part(x,y-1)!==kind)continue;s+=Math.abs(Math.log2((lum(out.data,(y*f.W+x)*4)+1e-5)/(lum(out.data,((y-1)*f.W+x)*4)+1e-5)));n++;}return s/n;};
 assert.ok(contrast(after,'shirt')>contrast(before,'shirt')*1.1,`shirt folds ${contrast(before,'shirt')} → ${contrast(after,'shirt')}`);
 assert.ok(contrast(after,'face')<=contrast(before,'face')*1.05+1e-4,`skin ${contrast(before,'face')} → ${contrast(after,'face')}`);
});

test('the composer lamp is a retoucher lamp: key light on the measured face, hair light and pop',()=>{
 const W=192,H=160,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=new Uint8Array(W*H),hair=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,u=x/W,v=y/H,head=Math.hypot((u-.5)/.09,(v-.32)/.15)<1,body=Math.abs(u-.5)<.2&&v>.45,face=Math.hypot((u-.5)/.06,(v-.35)/.1)<1;
  foreground[i]=head||body?255:0;skin[i]=face?255:0;hair[i]=head&&!face?255:0;data.set(face?[46,40,42,255]:head?[24,20,19,255]:body?[150,150,160,255]:[205,200,180,255],i*4);}
 const a=Core.analyze(data,W,H,{maps:{width:W,height:H,foreground,skin,hair},faces:[[{x:.47,y:.29},{x:.53,y:.29},{x:.53,y:.41},{x:.47,y:.41}]],lightRecovery:true});
 const lamp=Core.generate(a,{style:'natural',seed:1,count:1})[0].components.find(c=>c.id==='person-light'),d=lamp.p.rayRecovery;
 assert.deepEqual([d.faceKey,d.hairLight,d.pop,d.restoreFirst],[1,1,.85,1]);assert.doesNotThrow(()=>Light.validate(d));
 const face=d.people[0].face;assert.ok(face&&Math.abs(face.cx-.5)<.02&&Math.abs(face.cy-.35)<.03,JSON.stringify(face));
 assert.match(lamp.reason,/tóc/);
});
