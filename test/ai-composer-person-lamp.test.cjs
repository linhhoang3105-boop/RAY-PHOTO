/* v165 "Đèn chiếu người": colour styles light dark people with one Cứu sáng lamp instead of stacked face/subject layers.
   v166: the lamp is a separate slider, off by default (see ai-composer-compact.test.cjs). */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Light=require('../dist/darkroom/light-recovery-core.js'),Scope=require('../dist/darkroom/adjust-scope-core.js');
const Core=require('../dist/darkroom/ai-composer-core.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function frozen(name){
 const file=path.join(__dirname,'fixtures/legacy',name),dist=path.join(__dirname,'../dist/darkroom'),module={exports:{}};
 new Function('module','exports','require',fs.readFileSync(file,'utf8'))(module,module.exports,id=>require(id.startsWith('./')?path.join(dist,id):id));
 return module.exports;
}
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},Y=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]);
const rect=(x,y,rx,ry,feather=0)=>({adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:feather});
// A backlit face washed out to the grey of the cap above it: colour alone cannot tell them apart.
const HAT=[33,31,26],FACE=[[30,26,21],[29,27,20],[31,25,21],[30,26,22]],COAT=[3,4,2];
function scene(extra={}){
 const W=128,H=160,data=new Uint8ClampedArray(W*H*4),permission=rect(.5,.5,.27,.45),at=Scope.weight(permission,W,H);
 const part=(x,y)=>!at(x,y)?'sky':y>=18&&y<42&&x>=38&&x<90?'hat':y>=42&&y<88&&x>=46&&x<82?'face':'coat';
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const kind=part(x,y),rgb=kind==='sky'?[180,190,200]:kind==='hat'?HAT:kind==='face'?FACE[((x>>3)+(y>>3))%4]:COAT;data.set([...rgb,255],(y*W+x)*4);}
 const plan={version:2,stage:'light',field:{cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1},people:[{id:'p',permission,ev:2.5,confidence:.95,noise:.01,skinRegion:rect(.5,.39,.13,.15,.2)}],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0,material:'region',...extra};
 return{W,H,image:{width:W,height:H,data},plan,part};
}
function render(engine,f,plan=f.plan){const out={...f.image,data:f.image.data.slice()};engine.setSource({fixture:JSON.stringify(plan)+Math.random()});engine.apply(out,plan);return out;}
function meanEV(f,out,kind,inset=6){
 let sum=0,n=0;for(let y=0;y<f.H;y++)for(let x=0;x<f.W;x++){if(f.part(x,y)!==kind)continue;let edge=false;for(let k=-inset;k<=inset&&!edge;k++)if(f.part(x+k,y)!==kind||f.part(x,y+k)!==kind)edge=true;if(edge)continue;const i=(y*f.W+x)*4;sum+=Math.log2((Y(out.data,i)+1e-8)/(Y(f.image.data,i)+1e-8));n++;}
 return sum/n;
}

test('Cứu sáng without faceLight renders pixel-identical to the v164 engine',()=>{
 const Old=frozen('light-recovery-core-v164.js'),f=scene();
 for(const plan of [f.plan,{...f.plan,skinTone:1},{...f.plan,material:undefined}]){
  const clean=JSON.parse(JSON.stringify(plan));assert.deepEqual(Buffer.from(render(Light,f,clean).data),Buffer.from(render(Old,f,clean).data));
 }
});

test('faceLight is a bounded light/region field and lights the washed-out face, not the cap of the same colour',()=>{
 const f=scene();assert.equal(Object.hasOwn(Light.validate(f.plan),'faceLight'),false);
 assert.equal(Light.validate({...f.plan,faceLight:1}).faceLight,1);
 for(const bad of [{faceLight:1.2},{faceLight:-.1},{faceLight:'1'},{faceLight:1,material:undefined},{faceLight:1,stage:'noise'}])assert.throws(()=>Light.validate({...f.plan,...bad}),JSON.stringify(bad));
 const before=render(Light,f),after=render(Light,f,{...f.plan,faceLight:1});
 const face0=meanEV(f,before,'face'),face1=meanEV(f,after,'face'),hat0=meanEV(f,before,'hat'),hat1=meanEV(f,after,'hat');
 assert.ok(face1>face0+.3,`face lit more: ${face0} → ${face1}`);
 assert.ok(hat1-hat0<(face1-face0)*.5,`cap keeps far less of it: ${hat0} → ${hat1}`);
});

function portrait(lightRecovery=true){
 // One person, back to a bright sky: a dark, colour-poor face over a light shirt.
 const W=192,H=160,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=new Uint8Array(W*H),hair=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,u=x/W,v=y/H,head=Math.hypot((u-.5)/.09,(v-.32)/.15)<1,body=Math.abs(u-.5)<.2&&v>.45,face=Math.hypot((u-.5)/.06,(v-.35)/.1)<1;
  foreground[i]=head||body?255:0;skin[i]=face?255:0;hair[i]=head&&!face?255:0;data.set(face?[46,40,42,255]:head?[24,20,19,255]:body?[150,150,160,255]:[205,200,180,255],i*4);}
 const faces=[[{x:.47,y:.29},{x:.53,y:.29},{x:.53,y:.41},{x:.47,y:.41}]];
 return Core.analyze(data,W,H,{maps:{width:W,height:H,foreground,skin,hair},faces,lightRecovery});
}
const PERSON=c=>c.id==='subject'||/^face-\d/.test(c.id);

test('colour styles light dark people with one Cứu sáng lamp instead of stacked subject and face exposure layers',()=>{
 const a=portrait();assert.ok(a.lightRecovery?.descriptor?.people?.some(p=>p.ev>0),'fixture needs a dark person');
 for(const style of ['golden-hour','natural','signature']){
  const plan=Core.generate(a,{style,seed:11,count:1})[0],lamp=plan.components.find(c=>c.id==='person-light');
  assert.ok(lamp,style+': lamp');assert.equal(plan.components.filter(PERSON).length,0,style+': no stacked person layers');
  // v166: the lamp is its own slider ("Đèn chiếu người & mặt"); v171: it ships on at 80 %.
  assert.equal(lamp.enabled,true);
  const d=lamp.p.rayRecovery;assert.equal(d.stage,'light');assert.equal(d.material,'region');assert.equal(d.faceLight,1);assert.equal(d.flashEV,0);assert.equal(d.sceneEV,0);
  assert.ok(d.people.every(p=>p.ev<=d.maxEV));assert.doesNotThrow(()=>Light.validate(d));assert.equal(lamp.p.rayRecoveryAmount,.8);
  // Saving the look keeps the lamp.
  const decoded=Recipes.decode(Recipes.encode(Recipes.create(plan)));assert.equal(decoded.components.find(c=>c.id==='person-light').p.rayRecovery.faceLight,1);
 }
});

test('without a light measurement or people there is no lamp, and colour styles still add no person exposure layers',()=>{
 const plain=Core.generate(portrait(false),{style:'golden-hour',seed:11,count:1})[0];
 assert.equal(plain.components.some(c=>c.id==='person-light'),false);assert.equal(plain.components.some(PERSON),false);
 // The full builder (and older saved recipes) still carry them.
 assert.ok(Core.generate(portrait(false),{style:'golden-hour',seed:11,count:1,compact:false})[0].components.some(PERSON));
 const W=64,H=64,data=new Uint8ClampedArray(W*H*4).fill(170);const bright=Core.analyze(data,W,H,{lightRecovery:true});
 assert.equal(Core.generate(bright,{style:'golden-hour',seed:3,count:1})[0].components.some(c=>c.id==='person-light'),false);
});

test('the runtime measures light for colour styles too',()=>{
 const calls=read('dist/darkroom/ai-composer-runtime.js').split('core.analyze(pixels.data').slice(1).map(c=>c.slice(0,c.indexOf(';')));
 assert.ok(calls.length>=3);for(const call of calls)assert.match(call,/lightRecovery:true\}\)/);
});

test('v235 mặt chìm trong tối: đèn người & mặt của kiểu màu dùng đèn cả người như AI tự cứu sáng, flash nhẹ lại',()=>{
 const lampOf=mark=>{const a=JSON.parse(JSON.stringify(portrait()));for(const m of a.lightRecovery.measurements)Object.assign(m,mark);return Core.generate(a,{style:'signature',seed:1,count:1})[0].components.find(c=>c.id==='person-light').p.rayRecovery;};
 const plain=lampOf({}),deep=lampOf({deep:1}),grazed=lampOf({deep:1,grazed:1});
 assert.equal(plain.deep,undefined);assert.equal(plain.even,undefined);assert.equal(plain.flash,.85);assert.equal(plain.pop,.85);
 assert.equal(deep.deep,1);assert.equal(deep.even,undefined);assert.ok(deep.flash<.5&&deep.pop<.5);
 assert.equal(grazed.deep,1);assert.equal(grazed.even,1);assert.ok(grazed.flash<.2&&grazed.pop<.2,'mặt nửa sáng nửa tối: không đánh flash gắt');
 const plan=(()=>{const a=JSON.parse(JSON.stringify(portrait()));for(const m of a.lightRecovery.measurements)Object.assign(m,{deep:1,grazed:1});return Core.generate(a,{style:'subject-pro',seed:1,count:1})[0];})(),saved=Recipes.decode(Recipes.encode(Recipes.create(plan))).components.find(c=>c.id==='person-light').p.rayRecovery;
 assert.equal(saved.deep,1);assert.equal(saved.even,1,'công thức lưu giữ đúng đèn');
});
