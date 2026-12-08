/* v171 "Da tiệp cảnh": the person lamp lifted shade with the shade's own blue skylight, so a white shirt in shade came
   out blue-white and the lit face a pale pink patch on a golden scene. The light-stage field `keyWarmth` (-1 cool … 1
   warm) gives the added light the colour of the scene's key light, at the same luminance, and lit skin shows skin under
   that light. Absent = v170 pixel for pixel. The Composer lamp is on at 80 % for every style and carries the estimate. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Light=require('../dist/darkroom/light-recovery-core.js'),Core=require('../dist/darkroom/ai-composer-core.js');
function frozen(name){
 const file=path.join(__dirname,'fixtures/legacy',name),dist=path.join(__dirname,'../dist/darkroom'),module={exports:{}};
 new Function('module','exports','require',fs.readFileSync(file,'utf8'))(module,module.exports,id=>require(id.startsWith('./')?path.join(dist,id):id));
 return module.exports;
}
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
function oklab(d,i){
 const r=linear(d[i]),g=linear(d[i+1]),b=linear(d[i+2]),l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 return[.2104542553*l+.7936177850*m-.0040720468*s,1.9779984951*l-2.4285922050*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s];
}
const rect=(x,y,rx,ry,feather=0)=>({adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:feather});
// A person sitting in shade on sunlit grass: a small face with the shade's grey-mauve, dark hair, a white shirt that the
// blue skylight turns blue-grey.
const W=200,H=240;
function part(x,y){
 const u=x/W,v=y/H;if(!(Math.abs(u-.5)<=.2&&Math.abs(v-.55)<=.4))return 'grass';
 if(Math.hypot((u-.5)/.06,(v-.3)/.05)<1)return 'face';if(Math.hypot((u-.5)/.1,(v-.27)/.08)<1)return 'hair';return v>.38?'shirt':'edge';
}
function image(){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=part(x,y),rgb=k==='grass'?[120+(x*7%9),150+(y*5%7),60]:k==='face'?[44,34,34]:k==='hair'?(x%3?[14,10,9]:[34,24,18]):k==='shirt'?[70,78,98]:[30,30,32];data.set([...rgb,255],(y*W+x)*4);}
 return{width:W,height:H,data};
}
const person={id:'p',permission:rect(.5,.55,.2,.4,0),ev:2.5,confidence:.95,noise:.01,skinRegion:rect(.5,.3,.06,.05,.2),hairRegion:rect(.5,.25,.1,.06,.1),face:{cx:.5,cy:.3,rx:.06,ry:.05}};
const plan={version:2,stage:'light',field:{cx:.5,cy:.45,rx:.6,ry:.8,angle:0,softness:.7},people:[person],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0,material:'region',faceLight:1,skinTone:1,restoreFirst:1,faceKey:1,hairLight:1,pop:.85,retouch:1};
function render(engine,p){const out=image();engine.setSource({fixture:JSON.stringify(p)+Math.random()});engine.apply(out,p);return out;}
function mean(out,kind,fn){let s=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(part(x,y)===kind){s+=fn((y*W+x)*4,out.data);n++;}return s/n;}
const lum=(i,d)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]),warmth=(i,d)=>(linear(d[i])-linear(d[i+2]))/(lum(i,d)+1e-6);
const hue=(i,d)=>{const[,a,b]=oklab(d,i);return Math.atan2(b,a)*180/Math.PI;},chroma=(i,d)=>{const[L,a,b]=oklab(d,i);return Math.hypot(a,b)/Math.max(L,1e-3);};

test('without keyWarmth the lamp renders pixel-identical to the v170 engine; keyWarmth 0 is the same as absent',()=>{
 const Old=frozen('light-recovery-core-v170.js');
 for(const p of [plan,{...plan,retouch:undefined,pop:undefined},{...plan,warmth:.6},{...plan,skinTone:undefined}]){const clean=JSON.parse(JSON.stringify(p));assert.deepEqual(Buffer.from(render(Light,clean).data),Buffer.from(render(Old,clean).data));}
 assert.deepEqual(Buffer.from(render(Light,{...plan,keyWarmth:0}).data),Buffer.from(render(Light,plan).data));
});

test('keyWarmth is a bounded light-stage number',()=>{
 assert.equal(Light.validate({...plan,keyWarmth:-.4}).keyWarmth,-.4);assert.equal(Light.validate(plan).keyWarmth,undefined);
 for(const bad of [{keyWarmth:1.2},{keyWarmth:-1.5},{keyWarmth:'.5'},{keyWarmth:.5,stage:'noise',restoration:{version:2,stage:'noise'}}])assert.throws(()=>Light.validate({...plan,...bad}),JSON.stringify(bad));
});

test('a warm key light: the lifted shirt loses its skylight blue at the same brightness, the lit face turns from mauve to warm skin; the background is untouched',()=>{
 const before=render(Light,plan),after=render(Light,{...plan,keyWarmth:.6});
 assert.ok(mean(after,'shirt',warmth)>mean(before,'shirt',warmth)+.12,`shirt R−B/Y ${mean(before,'shirt',warmth)} → ${mean(after,'shirt',warmth)}`);
 const y0=mean(before,'shirt',lum),y1=mean(after,'shirt',lum);assert.ok(Math.abs(y1/y0-1)<.04,`shirt luminance ${y0} → ${y1}`);
 const h0=mean(before,'face',hue),h1=mean(after,'face',hue);assert.ok(h1>h0+3&&h1<70,`face hue ${h0} → ${h1}`);
 assert.ok(mean(after,'face',chroma)>=mean(before,'face',chroma)-.005,'skin keeps its colour strength');
 const f0=mean(before,'face',lum),f1=mean(after,'face',lum);assert.ok(Math.abs(f1/f0-1)<.05,`face brightness kept ${f0} → ${f1}`);
 let moved=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(part(x,y)==='grass'&&Math.hypot(x-W/2,y-H*.55)>110){const i=(y*W+x)*4;for(let k=0;k<3;k++)moved=Math.max(moved,Math.abs(after.data[i+k]-before.data[i+k]));}
 assert.equal(moved,0,'grass away from the person is unchanged');
});

test('a cool key light cools the added light; skin is never pushed toward blue',()=>{
 const before=render(Light,plan),cool=render(Light,{...plan,keyWarmth:-.5});
 assert.ok(mean(cool,'shirt',warmth)<mean(before,'shirt',warmth)-.08);
 assert.ok(mean(cool,'face',hue)>15,'face stays a skin hue '+mean(cool,'face',hue));
});

// Composer: a portrait on a warm wall and the same on a cool wall.
function portrait(wall){
 const w=192,h=160,data=new Uint8ClampedArray(w*h*4),foreground=new Uint8Array(w*h),skin=new Uint8Array(w*h),hair=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,u=x/w,v=y/h,head=Math.hypot((u-.5)/.09,(v-.32)/.15)<1,body=Math.abs(u-.5)<.2&&v>.45,f=Math.hypot((u-.5)/.06,(v-.35)/.1)<1;
  foreground[i]=head||body?255:0;skin[i]=f?255:0;hair[i]=head&&!f?255:0;data.set(f?[46,40,42,255]:head?[24,20,19,255]:body?[150,150,160,255]:[...wall,255],i*4);}
 return Core.analyze(data,w,h,{maps:{width:w,height:h,foreground,skin,hair},faces:[[{x:.47,y:.29},{x:.53,y:.29},{x:.53,y:.41},{x:.47,y:.41}]],lightRecovery:true});
}
test('the Composer person lamp is on at 80 % in every colour style and carries the scene key light colour',()=>{
 const warm=portrait([215,190,150]),cool=portrait([150,175,215]);
 for(const style of ['signature','auto-beauty','natural','cinematic','golden-hour','vintage-film','editorial','soft-dream','moody','creative','subject-pro']){
  const lamp=Core.generate(warm,{style,seed:3,count:4})[0].components.find(c=>c.id==='person-light');
  assert.ok(lamp,style);assert.equal(lamp.enabled,true,style);assert.equal(lamp.p.rayRecoveryAmount,.8,style);assert.doesNotThrow(()=>Light.validate(lamp.p.rayRecovery));
 }
 const key=a=>Core.generate(a,{style:'natural',seed:3,count:4})[0].components.find(c=>c.id==='person-light').p.rayRecovery.keyWarmth;
 assert.ok(key(warm)>key(cool)+.2,`warm ${key(warm)} cool ${key(cool)}`);assert.ok(key(warm)<=.9&&key(cool)>=-.5);
 // v173: with a detected face the lamp is a film flash, a white light: the estimate is scaled to at most .3 (Sắc đèn can
 // still take it warm).
 assert.ok(Math.abs(key(warm)-Math.min(.3,Math.max(0,+Math.min(.9,Math.max(-.5,.25+warm.warmCast*6)).toFixed(3)*.4)))<1e-3);
});

test('Tách chủ thể: the face takes most of the Bước 4 colour so it sits with the body',()=>{
 const plan=Core.generate(portrait([215,190,150]),{style:'subject-pro',seed:1,count:4})[0],face=plan.components.find(c=>c.id==='subject-face-0').p,h=plan.components.find(c=>c.id==='subject-harmony').p;
 assert.ok(Math.abs(face.temp-h.temp*.8)<1e-4&&Math.abs(face.tint-h.tint*.8)<1e-4&&Math.abs(face.temp)>.02);
});

test('a saved recipe keeps its lamp switched off; only new plans start with it on',()=>{
 const a=portrait([215,190,150]),saved=Core.generate(a,{style:'natural',seed:3,count:4})[0],lamp=saved.components.find(c=>c.id==='person-light');lamp.enabled=false;lamp.p.rayRecoveryAmount=1;
 const again=Core.adapt(saved,a,{}).components.find(c=>c.id==='person-light');assert.equal(again.enabled,false);
 const old=JSON.parse(JSON.stringify(saved));old.components=old.components.filter(c=>c.id!=='person-light');assert.equal(Core.adapt(old,a,{}).components.some(c=>c.id==='person-light'),false);
});
