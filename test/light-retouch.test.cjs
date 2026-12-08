/* v169 "Đèn kiểu hậu kỳ, da sạch": a lifted arm in shade came out mottled with dark specks. Two causes, two fixes,
   both behind the light-stage field `retouch` (absent = v168 pixel for pixel):
   - pinholes in the AI person mask were spots the lamp skipped → filled (a real background gap stays unlit);
   - dark specks on lifted body skin were kept (and kept dark by the toe) → a dust & scratches clean on body skin only,
     never on the measured face, hair or clothes. */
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
const W=200,H=240;
// A person in shade on grass: small face (dark eyes), an arm of the same skin with real dark specks, a background gap
// between arm and body, a grey shirt with a printed dot pattern. The AI mask has pinholes on the arm (half owned, as a
// segmentation gives where shaded skin is close to the background) and owns nothing of the gap.
const pinholes=[[48,104],[70,114],[84,104]].map(([x,y])=>({x0:x,y0:y,x1:x+4,y1:y+4})),gap={x0:98,y0:100,x1:104,y1:125};
const inBox=(x,y,b)=>x>=b.x0&&x<b.x1&&y>=b.y0&&y<b.y1;
const permission={...rect(.5,.55,.35,.42,0),adjustRegionFeather:.0123};
function part(x,y){
 const u=x/W,v=y/H;if(!(Math.abs(u-.5)<=.35&&Math.abs(v-.55)<=.42))return 'grass';
 if(Math.hypot((x-100)/12,(y-48)/12)<1)return Math.abs(y-46)<2&&(Math.abs(x-95)<2||Math.abs(x-105)<2)?'eye':'face';
 if(inBox(x,y,gap))return 'gap';
 if(x>=36&&x<98&&y>=100&&y<125)return(x-36)%12<2&&(y-100)%12<2&&x>=40&&y>=104&&y<121?'speck':'arm';
 if(y>=130)return(x%10<2&&y%10<2)?'print':'shirt';
 return 'edge';
}
function image(){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const kind=part(x,y),rgb=kind==='grass'||kind==='gap'?[50+(x*7%9),80+(y*5%7),40]:kind==='face'?[70,50,44]:kind==='eye'?[12,10,9]:kind==='arm'?[56,40,35]:kind==='speck'?[18,13,11]:kind==='shirt'?[70,72,80]:kind==='print'?[150,150,160]:[30,30,30];
  data.set([...rgb,255],(y*W+x)*4);
 }
 return{width:W,height:H,data};
}
// The person mask as the AI gives it: the permission, with half-owned pinholes and an unowned gap.
const plainWeight=Scope.weight;
Scope.weight=function(params,w,h){
 const base=plainWeight.call(this,params,w,h);if(params?.adjustRegionFeather!==.0123)return base;
 const at=(x,y)=>{const X=(x+.5)*W/w,Y=(y+.5)*H/h;if(inBox(X,Y,gap))return 0;if(pinholes.some(b=>inBox(X,Y,b)))return .4*base(x,y);return base(x,y);};at.bounds=base.bounds;return at;
};
const face={cx:.5,cy:.2,rx:.06,ry:.05};
// Confidence below .6 keeps the AI mask as given (no guide refinement), so the pinholes reach the lamp.
const person={id:'p',permission,ev:3,confidence:.55,noise:.01,skinRegion:rect(.5,.2,.06,.05,.2),face};
const plan={version:2,stage:'light',field:{cx:.5,cy:.45,rx:.6,ry:.8,angle:0,softness:.7},people:[person],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0,material:'region',faceLight:1,skinTone:1,restoreFirst:1,faceKey:1,hairLight:1,pop:.85};
function render(engine,p){const out=image();engine.setSource({fixture:JSON.stringify(p)+Math.random()});engine.apply(out,p);return out;}
const source=image(),ev=(out,x,y)=>Math.log2((lum(out.data,(y*W+x)*4)+1e-5)/(lum(source.data,(y*W+x)*4)+1e-5));
function mean(out,kinds,fn){let s=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(kinds.includes(part(x,y))){s+=fn(x,y,out);n++;}return s/n;}
const log=(x,y,out)=>Math.log2(lum(out.data,(y*W+x)*4)+1e-5);

test('without retouch the lamp renders pixel-identical to the v168 engine',()=>{
 const Old=frozen('light-recovery-core-v168.js');
 for(const p of [plan,{...plan,faceKey:undefined,hairLight:undefined,pop:undefined},{...plan,people:[{...person,face:undefined}]}]){
  const clean=JSON.parse(JSON.stringify(p));assert.deepEqual(Buffer.from(render(Light,clean).data),Buffer.from(render(Old,clean).data));
 }
 assert.deepEqual(Buffer.from(render(Light,{...plan,retouch:0}).data),Buffer.from(render(Light,plan).data));
});

test('retouch is a bounded light-stage field',()=>{
 assert.equal(Light.validate({...plan,retouch:.5}).retouch,.5);
 for(const bad of [{retouch:1.2},{retouch:-.1},{retouch:'1'},{retouch:1,stage:'noise',restoration:{version:2,stage:'noise'}}])assert.throws(()=>Light.validate({...plan,...bad}),JSON.stringify(bad));
});

test('pinholes in the person mask are lit like the skin around them; a real background gap stays unlit',()=>{
 const before=render(Light,plan),after=render(Light,{...plan,retouch:1});
 const hole=(out)=>{let s=0,n=0;for(const b of pinholes)for(let y=b.y0+1;y<b.y1-1;y++)for(let x=b.x0+1;x<b.x1-1;x++){s+=ev(out,x,y);n++;}return s/n;};
 const arm=out=>mean(out,['arm'],(x,y)=>ev(out,x,y));
 assert.ok(arm(after)-hole(before)>.5,`before: the lamp skips the pinholes (${hole(before)} EV vs arm ${arm(before)})`);
 assert.ok(arm(after)-hole(after)<.25,`after: pinholes ${hole(after)} EV vs arm ${arm(after)}`);
 const gapLift=Math.max(...[...Array(25)].map((_,k)=>ev(after,100,100+k)),...[...Array(25)].map((_,k)=>ev(after,101,100+k)));
 assert.ok(gapLift<.05,'the background gap is not lit '+gapLift);
});

test('dark specks on lifted arm skin are cleaned; the eyes, the shirt print and the face keep their detail',()=>{
 const before=render(Light,plan),after=render(Light,{...plan,retouch:1});
 const speck=out=>mean(out,['speck'],(x,y)=>log(x,y,out))-mean(out,['arm'],(x,y)=>log(x,y,out));
 assert.ok(speck(before)<-1,'the specks are there before '+speck(before));
 assert.ok(Math.abs(speck(after))<.35*Math.abs(speck(before)),`specks ${speck(before)} → ${speck(after)} EV`);
 const eyes=out=>mean(out,['face'],(x,y)=>log(x,y,out))-mean(out,['eye'],(x,y)=>log(x,y,out));
 assert.ok(eyes(after)>=eyes(before)-.05,`eyes keep their depth ${eyes(before)} → ${eyes(after)}`);
 const print=out=>mean(out,['print'],(x,y)=>log(x,y,out))-mean(out,['shirt'],(x,y)=>log(x,y,out));
 assert.ok(print(after)>=print(before)*.95,`shirt print kept ${print(before)} → ${print(after)}`);
 // The face is not part of the body clean: it renders as without retouch.
 let face=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(part(x,y)==='face'||part(x,y)==='eye')face=Math.max(face,Math.abs(after.data[(y*W+x)*4]-before.data[(y*W+x)*4]));
 assert.ok(face<=2,'face unchanged '+face);
});

test('without a measured face nothing is treated as body skin (pinholes are still filled)',()=>{
 const noFace={...plan,people:[{...person,face:undefined}]},before=render(Light,noFace),after=render(Light,{...noFace,retouch:1});
 const speck=out=>mean(out,['speck'],(x,y)=>log(x,y,out))-mean(out,['arm'],(x,y)=>log(x,y,out));
 assert.ok(speck(after)<-1&&Math.abs(speck(after)-speck(before))<.25,`specks kept without a face ${speck(before)} → ${speck(after)}`);
 let face=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(part(x,y)==='face'||part(x,y)==='eye')face=Math.max(face,Math.abs(after.data[(y*W+x)*4]-before.data[(y*W+x)*4]));
 assert.ok(face<=2,'face unchanged '+face);
});

test('the composer lamp asks for the retouch',()=>{
 const w=192,h=160,data=new Uint8ClampedArray(w*h*4),foreground=new Uint8Array(w*h),skin=new Uint8Array(w*h),hair=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,u=x/w,v=y/h,head=Math.hypot((u-.5)/.09,(v-.32)/.15)<1,body=Math.abs(u-.5)<.2&&v>.45,f=Math.hypot((u-.5)/.06,(v-.35)/.1)<1;
  foreground[i]=head||body?255:0;skin[i]=f?255:0;hair[i]=head&&!f?255:0;data.set(f?[46,40,42,255]:head?[24,20,19,255]:body?[150,150,160,255]:[205,200,180,255],i*4);}
 const a=Core.analyze(data,w,h,{maps:{width:w,height:h,foreground,skin,hair},faces:[[{x:.47,y:.29},{x:.53,y:.29},{x:.53,y:.41},{x:.47,y:.41}]],lightRecovery:true});
 const lamp=Core.generate(a,{style:'natural',seed:1,count:1})[0].components.find(c=>c.id==='person-light'),d=lamp.p.rayRecovery;
 assert.equal(d.retouch,1);assert.doesNotThrow(()=>Light.validate(d));assert.match(lamp.reason,/lốm đốm/);
});
