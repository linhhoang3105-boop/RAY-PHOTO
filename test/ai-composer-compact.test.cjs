/* v166 lean colour styles: AI tạo màu only colours (few layers, a random stack of the photo's own colour zones); the
   person/face lamp is a separate slider, switched off until the user raises it; rescue stays in Cứu sáng. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Core=require('../dist/darkroom/ai-composer-core.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js'),Light=require('../dist/darkroom/light-recovery-core.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
// v170 subject-pro is a subject post-production style (person lamp + four regional steps), not a colour stack.
const COLOUR=Core.STYLES.map(s=>s.id).filter(id=>!['backlight','restore-detail','film-recovery','subject-pro'].includes(id));
const RESCUE=['backlight','restore-detail','film-recovery'];
const LIGHTING=c=>['subject','depth','sculpt-burn','sculpt-light','accent-light','backlight-fill'].includes(c.id)||/^face-/.test(c.id)&&!/^face-skin-/.test(c.id);
const ids=plan=>plan.components.map(c=>c.id);

// Sky, cloud, grass and a grey-blue wall behind a dark standing person.
function scene(){
 const W=120,H=80,data=new Uint8ClampedArray(W*H*4),hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),foreground=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let c=y<34?'#74bce9':'#408a4c';if(x>=90&&y>=44)c='#647891';if(x>=88&&x<116&&y>=5&&y<23)c='#e8ebef';const person=x>=30&&x<80&&y>=8&&y<73;if(person){c='#30251e';foreground[y*W+x]=255;}data.set([...hex(c),255],(y*W+x)*4);}
 return Core.analyze(data,W,H,{maps:{width:W,height:H,foreground,skin:new Uint8Array(W*H),hair:new Uint8Array(W*H)},faces:[],lightRecovery:true});
}
// One person, back to a bright sky: a dark face over a light shirt.
function portrait(face=[46,40,42]){
 const W=192,H=160,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=new Uint8Array(W*H),hair=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,u=x/W,v=y/H,head=Math.hypot((u-.5)/.09,(v-.32)/.15)<1,body=Math.abs(u-.5)<.2&&v>.45,f=Math.hypot((u-.5)/.06,(v-.35)/.1)<1;
  foreground[i]=head||body?255:0;skin[i]=f?255:0;hair[i]=head&&!f?255:0;data.set(f?[...face,255]:head?[24,20,19,255]:body?[150,150,160,255]:[205,200,180,255],i*4);}
 return Core.analyze(data,W,H,{maps:{width:W,height:H,foreground,skin,hair},faces:[[{x:.47,y:.29},{x:.53,y:.29},{x:.53,y:.41},{x:.47,y:.41}]],lightRecovery:true});
}

test('colour styles are lean colour stacks: no light-sculpting layers, texture folded into balance, at most two picked colour layers',()=>{
 const a=scene();
 for(const style of COLOUR)for(const seed of [1,2,3]){
  const plans=Core.generate(a,{style,seed,count:4}),full=Core.generate(a,{style,seed,count:4,compact:false});
  plans.forEach((plan,i)=>{
   const colour=plan.components.filter(c=>c.id!=='person-light');
   assert.ok(colour.length<=7,`${style}: ${ids(plan)}`);assert.ok(colour.length<full[i].components.length,`${style}: fewer layers than the full build`);
   assert.equal(plan.components.some(LIGHTING),false,`${style}: ${ids(plan)}`);
   assert.equal(plan.components.some(c=>c.id==='texture'||c.id==='clarity'),false);assert.ok(plan.components.some(c=>c.id==='balance'));
   const palettes=plan.components.filter(c=>c.id.startsWith('palette-'));assert.ok(palettes.length<=2,`${style}: ${ids(plan)}`);
   const picks=palettes.length+(plan.components.some(c=>c.id==='light')?1:0);assert.ok(picks>=1&&picks<=2,`${style}: ${ids(plan)}`);
   for(const c of colour){assert.deepEqual(c.targetIntent.baseline.p,c.p,'baseline matches the compact layer');assert.doesNotThrow(()=>JSON.stringify(c));}
  });
  // The same photo and seed always pick the same stack.
  assert.deepEqual(Core.generate(a,{style,seed,count:4}).map(ids),plans.map(ids));
 }
});

test('the texture pass of the full build ends up in the compact balance layer',()=>{
 const a=scene(),full=Core.generate(a,{style:'natural',seed:4,count:1,compact:false})[0],lean=Core.generate(a,{style:'natural',seed:4,count:1})[0];
 const texture=full.components.find(c=>c.id==='texture');assert.ok(texture,'fixture needs a texture pass');
 const before=full.components.find(c=>c.id==='balance').p,after=lean.components.find(c=>c.id==='balance').p;
 const moved=['sharp','printClear','detail','clarity'].filter(k=>Math.abs(Number(texture.p[k])||0)>1e-4);assert.ok(moved.length,'texture has detail to move');
 for(const k of moved)assert.ok(Math.abs((after[k]||0)-(before[k]||0))>1e-6,k);
 assert.equal(lean.components.find(c=>c.id==='balance').title,'Cân bằng & chất ảnh');
});

test('the stacked colours are drawn at random from the zones the analysis found and differ between rerolls and styles',()=>{
 const a=scene(),stacks=new Set(),zones=new Set();
 for(const style of ['natural','cinematic','moody','signature'])for(let seed=1;seed<=6;seed++)for(const plan of Core.generate(a,{style,seed,count:4})){
  const stack=plan.components.filter(c=>c.id.startsWith('palette-')||c.id==='light').map(c=>c.id).sort().join('+');stacks.add(stack);for(const id of stack.split('+'))zones.add(id);
 }
 assert.ok(stacks.size>=4,[...stacks].join(' | '));for(const id of ['palette-sky','palette-vegetation','palette-land'])assert.ok(zones.has(id),id);
 const style=s=>Core.generate(a,{style:s,seed:1,count:4}).map(p=>p.components.filter(c=>c.id.startsWith('palette-')).map(c=>c.id).join('+')).join('|');
 assert.notEqual(style('natural'),style('cinematic'),'styles pick their own stacks');
});

test('Golden Hour and Soft Dream always keep their coloured sunlight layer',()=>{
 // v172: the Nắng ấm family also carries other looks (Phim cổ); every Golden Hour / Soft Dream based plan keeps the light.
 for(const a of [scene(),portrait()])for(const style of ['golden-hour','soft-dream'])for(const seed of [1,2,5])for(const plan of [...Core.generate(a,{style,seed,count:4}),...Core.generate(a,{style,seed,count:4,looks:false})].filter(p=>['golden-hour','soft-dream'].includes(p.style)))assert.ok(plan.components.some(c=>c.id==='light'),`${style} ${seed}: ${ids(plan)}`);
});

test('rescue styles are untouched by the compact layout',()=>{
 for(const a of [scene(),portrait()])for(const style of RESCUE)assert.deepEqual(Core.generate(a,{style,seed:7,count:1}),Core.generate(a,{style,seed:7,count:1,compact:false}),style);
});

// v171: the user asked for the lamp on every filter, so it ships on at 80 %; it is still its own layer and slider.
test('the person lamp is a separate layer, on at 80 %, that the overall intensity does not scale',()=>{
 const a=portrait();
 for(const style of ['golden-hour','natural','signature','moody']){
  const plan=Core.generate(a,{style,seed:9,count:1})[0],lamp=plan.components[0];
  assert.equal(lamp.id,'person-light');assert.equal(lamp.enabled,true,'on from the start');assert.equal(lamp.p.rayRecoveryAmount,.8);assert.equal(lamp.title,'Đèn chiếu người & mặt');
  const d=lamp.p.rayRecovery;assert.doesNotThrow(()=>Light.validate(d));assert.equal(d.faceLight,1);assert.equal(d.sceneEV,0);assert.equal(d.flashEV,0);assert.ok(d.people.every(p=>p.ev>0&&p.ev<=d.maxEV));
  const on={...plan,components:plan.components.map(c=>c.id==='person-light'?{...c,enabled:true,p:{...c.p,rayRecoveryAmount:.6}}:c)};
  for(const level of [100,40]){const scaled=Core.scale(on,level).components[0];assert.equal(scaled.enabled,true);assert.deepEqual(scaled.p,on.components[0].p,'lamp level is its own slider');}
  assert.equal(Core.scale(on,0).components[0].enabled,false);assert.equal(Core.scale(plan,100).components[0].enabled,true);
  const off={...plan,components:plan.components.map(c=>c.id==='person-light'?{...c,enabled:false}:c)};assert.equal(Core.scale(off,100).components[0].enabled,false,'switched off stays off');
  const decoded=Recipes.decode(Recipes.encode(Recipes.create(on)));const saved=decoded.components.find(c=>c.id==='person-light');assert.equal(saved.enabled,true);assert.equal(saved.p.rayRecoveryAmount,.6);
 }
 // Faces that are already lit still get a gentle lamp to switch on.
 assert.ok(Core.generate(portrait([168,128,110]),{style:'natural',seed:1,count:1})[0].components.some(c=>c.id==='person-light'));
});

test('applying a saved look to another photo keeps the lamp switch and level but measures the new people, and stays lean',()=>{
 const plan=Core.generate(portrait(),{style:'golden-hour',seed:3,count:1})[0];
 const on={...plan,components:plan.components.map(c=>c.id==='person-light'?{...c,enabled:true,p:{...c.p,rayRecoveryAmount:.45}}:c)};
 const recipe=Recipes.decode(Recipes.encode(Recipes.create(on))),other=portrait([20,18,19]),next=Core.adapt(recipe,other,{seed:recipe.seed});
 const lamp=next.components.find(c=>c.id==='person-light');assert.equal(lamp.enabled,true);assert.equal(lamp.p.rayRecoveryAmount,.45);
 const fresh=Core.generate(other,{style:'golden-hour',seed:3,count:1})[0].components[0];assert.deepEqual(lamp.p.rayRecovery.people.map(p=>p.ev),fresh.p.rayRecovery.people.map(p=>p.ev));
 assert.notDeepEqual(lamp.p.rayRecovery.people.map(p=>p.ev),on.components[0].p.rayRecovery.people.map(p=>p.ev),'darker face, stronger lamp');
 assert.deepEqual(ids(next),ids(recipe),'no full-build layers creep back in');
 const switched={...plan,components:plan.components.map(c=>c.id==='person-light'?{...c,enabled:false}:c)},off=Core.adapt(Recipes.decode(Recipes.encode(Recipes.create(switched))),other,{seed:plan.seed});assert.equal(off.components.find(c=>c.id==='person-light').enabled,false);
 // Applying to the same photo is an identity for the colour layers.
 const same=Core.adapt(recipe,portrait(),{seed:recipe.seed});for(const c of recipe.components.filter(c=>c.id!=='person-light'))assert.deepEqual(same.components.find(n=>n.id===c.id).p,c.p,c.id);
});

test('the panel has its own "Sáng cả người" slider and does not render the lamp while it is off',()=>{
 const ui=read('dist/darkroom/ai-composer-ui.js');
 assert.match(ui,/chip\('lamp','Sáng cả người'\)/);assert.match(ui,/aic-lamp/);assert.match(ui,/setComponent\('person-light',\{enabled:v>0/);
 assert.match(ui,/c\.id==='person-light'&&c\.enabled===false/);
});
