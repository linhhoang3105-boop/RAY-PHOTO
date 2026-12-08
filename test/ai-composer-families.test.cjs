/* v172 "Gộp màu": measured on six photos, the nine colour styles were 0.3–2 ΔE (OKLab ×100) apart and the four variants of
   a style 0.4–0.8 apart — the same picture under different names. The picker now shows four families (Tự nhiên, Nắng ấm,
   Điện ảnh, Creative AI); each family's variants are distinct looks built from an old style id (so recipes keep opening and
   adapting) plus identity parameters on the global "Phối màu" layer. Also: the "Sắc đèn" Trắng ↔ Ấm slider, the Nâng cao
   panel for every style, and sliders that render at most once per frame while dragging. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Core=require('../dist/darkroom/ai-composer-core.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js'),Light=require('../dist/darkroom/light-recovery-core.js');
const {harness}=require('./fixtures/composer-dom.cjs');
const copy=v=>JSON.parse(JSON.stringify(v));
const FAMILIES={'auto-beauty':['Trong sáng','Màu thật','Mơ nhẹ','Tạp chí'],'golden-hour':['Nắng vàng','Phim cổ','Hổ phách','Nắng đào'],cinematic:['Teal & cam','Trầm lạnh','Thép','Lục điện ảnh'],creative:['Rực rỡ','Tương phản màu','Pastel','Đậm sâu']};
const BASES={'auto-beauty':['auto-beauty','natural','soft-dream','editorial'],'golden-hour':['golden-hour','vintage-film','golden-hour','soft-dream'],cinematic:['cinematic','moody','editorial','moody'],creative:['creative','creative','creative','creative']};
const presets=[{id:'p1',name:'Fuji',p:{temp:.04,tint:0,split:.05,contrast:.06,sat:.04,lift:.01}},{id:'p2',name:'Kodak',p:{temp:.10,tint:.02,split:.03,contrast:.04,sat:.06,lift:.02}},{id:'p3',name:'Cine',p:{temp:-.08,tint:-.02,split:.14,contrast:.10,sat:-.04,lift:.02}},{id:'p4',name:'Mono',p:{temp:0,tint:0,split:0,contrast:.12,sat:-.2,lift:.03}}];
function portrait(wall=[176,170,160]){
 const w=192,h=160,data=new Uint8ClampedArray(w*h*4),foreground=new Uint8Array(w*h),skin=new Uint8Array(w*h),hair=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,u=x/w,v=y/h,head=Math.hypot((u-.5)/.09,(v-.32)/.15)<1,body=Math.abs(u-.5)<.2&&v>.45,f=Math.hypot((u-.5)/.06,(v-.35)/.1)<1;
  foreground[i]=head||body?255:0;skin[i]=f?255:0;hair[i]=head&&!f?255:0;data.set(f?[46,40,42,255]:head?[24,20,19,255]:body?[150,150,160,255]:[...wall.map((c,k)=>c+((x*3+y*5+k)%7)-3),255],i*4);}
 return Core.analyze(data,w,h,{maps:{width:w,height:h,foreground,skin,hair},faces:[[{x:.47,y:.29},{x:.53,y:.29},{x:.53,y:.41},{x:.47,y:.41}]],lightRecovery:true});
}
const film=plan=>plan.components.find(c=>c.id==='film').p;
const KEYS=['temp','tint','split','contrast','sat','lift','toneExposure'];
const gap=(l,r)=>KEYS.reduce((n,k)=>n+Math.abs((l[k]||0)-(r[k]||0)),0);

test('the picker shows four colour families; merged ids stay published, callable and saveable',()=>{
 const visible=Core.getVisibleStyles(),names=Object.fromEntries(visible.map(s=>[s.id,s.name]));
 assert.deepEqual(visible.map(s=>s.id),['signature','subject-pro','auto-beauty','restore-detail','film-recovery','cinematic','golden-hour','creative']);
 assert.equal(names['auto-beauty'],'Tự nhiên');assert.equal(names['golden-hour'],'Nắng ấm');assert.equal(names.cinematic,'Điện ảnh');
 const a=portrait();
 for(const id of ['natural','soft-dream','vintage-film','moody','editorial']){
  assert.equal(Core.styleCuration[id].visible,false,id);assert.ok(Recipes.styles.includes(id),id);
  const plan=Core.generate(a,{style:id,seed:5,count:4,presets})[0];assert.equal(plan.style,id);assert.doesNotThrow(()=>Recipes.decode(Recipes.encode(Recipes.create(plan))));
 }
});

test('each family gives four looks, each from its own base style, with clearly different colour parameters',()=>{
 const a=portrait();
 for(const [style,names]of Object.entries(FAMILIES)){
  const plans=Core.generate(a,{style,seed:3,count:4,presets});assert.equal(plans.length,4);
  assert.deepEqual(plans.map(p=>p.title.split(' · ')[0]),names,style);assert.deepEqual(plans.map(p=>p.style),BASES[style],style);
  assert.equal(new Set(plans.map(p=>p.id)).size,4);
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)assert.ok(gap(film(plans[i]),film(plans[j]))>.3,`${style}: ${names[i]} vs ${names[j]} ${gap(film(plans[i]),film(plans[j]))}`);
  for(const plan of plans){
   const f=plan.components.find(c=>c.id==='film');assert.equal(f.title,'Phối màu · '+plan.title.split(' · ')[0]);assert.deepEqual(f.targetIntent.baseline.p,f.p);
   const saved=Recipes.decode(Recipes.encode(Recipes.create(plan)));assert.deepEqual(saved.components.find(c=>c.id==='film').p,f.p);
   assert.equal(plan.components[0].id,'person-light',`${style}: the lamp still leads`);
  }
 }
 // Identity on top of the plain base build: e.g. Hổ phách is much warmer and darker than its golden-hour base.
 const amber=Core.generate(a,{style:'golden-hour',seed:3,count:4,presets})[2],base=Core.generate(a,{style:'golden-hour',seed:3,count:4,presets,looks:false})[2];
 assert.ok(film(amber).temp>film(base).temp+.35&&film(amber).toneExposure<(film(base).toneExposure||0)-.15);
 const cold=Core.generate(a,{style:'cinematic',seed:3,count:4,presets})[1];assert.ok(film(cold).temp<-.3&&film(cold).sat<-.3,'Trầm lạnh is cold and quiet');
});

test('looks respect the photo: an already warm photo gets less extra warmth; an already colourful photo less extra saturation',()=>{
 const neutral=portrait([176,176,176]),warm=portrait([215,180,130]);
 const extra=(a,v)=>film(Core.generate(a,{style:'golden-hour',seed:3,count:4,presets})[v]).temp-film(Core.generate(a,{style:'golden-hour',seed:3,count:4,presets,looks:false})[v]).temp;
 assert.ok(warm.warmCast>neutral.warmCast);assert.ok(extra(warm,0)<extra(neutral,0)-.05,`${extra(warm,0)} vs ${extra(neutral,0)}`);
});

test('the full builder, signature, recovery and adapt paths do not take looks; same seed same plans, Phối lại changes them',()=>{
 const a=portrait();
 for(const style of Object.keys(FAMILIES)){
  assert.deepEqual(Core.generate(a,{style,seed:4,count:4,presets,compact:false}),Core.generate(a,{style,seed:4,count:4,presets,compact:false,looks:false}),style);
  assert.deepEqual(Core.generate(a,{style,seed:4,count:4,presets}),Core.generate(a,{style,seed:4,count:4,presets}),style);
  assert.notDeepEqual(Core.generate(a,{style,seed:5,count:4,presets}).map(p=>p.id),Core.generate(a,{style,seed:4,count:4,presets}).map(p=>p.id));
 }
 assert.ok(Core.generate(a,{style:'signature',seed:4,count:4,presets}).every(p=>!/^(Trong sáng|Nắng vàng|Teal & cam|Rực rỡ)/.test(p.title)));
 // A saved look (style moody) adapts to another photo and keeps its identity edits on the film layer.
 const recipe=Recipes.create(Core.generate(a,{style:'cinematic',seed:4,count:4,presets})[1]),moved=Core.adapt(recipe,portrait([120,140,170]),{presets});
 assert.equal(moved.style,'moody');assert.ok(film(moved).temp<-.3&&film(moved).sat<-.3);
});

// ---- UI ----
function lampComponent(){return copy(Core.generate(portrait(),{style:'natural',seed:3,count:4,presets,looks:false})[0].components.find(c=>c.id==='person-light'));}
async function composeWithLamp(style='Tự nhiên'){
 const h=harness({configure:w=>{w.RayLightRecovery=Light;}});await h.body.querySelector('#rayAIComposerButton').click();await h.textButton(style).click();await h.flush();
 const c=h.h.RayAIComposer.controller,plan=copy(c.state.variants[0]);plan.components=[lampComponent(),...plan.components.filter(x=>x.id!=='person-light')];
 await c.loadRecipe(h.h.RayAIComposerRecipes.create(plan,{intensity:100,brightness:0}),{adapt:false});await h.flush();return{h,c};
}
const lampOf=c=>c.state.variants[c.state.selected].components.find(x=>x.id==='person-light');

test('Sắc đèn: the user picks white or warm lamp light; 0 removes the field (white = v170 pixels)',async()=>{
 const {h,c}=await composeWithLamp(),tone=h.input('Sắc đèn: trắng hay ấm');assert.ok(tone,'the slider exists');
 assert.equal(Number(tone.value),Math.round(Math.max(0,Math.min(1,lampOf(c).p.rayRecovery.keyWarmth||0))*100),'starts at the AI estimate');
 tone.value='100';tone.oninput();tone.onchange();await h.flush();assert.equal(lampOf(c).p.rayRecovery.keyWarmth,1);assert.doesNotThrow(()=>Light.validate(lampOf(c).p.rayRecovery));
 tone.value='35';tone.oninput();tone.onchange();await h.flush();assert.equal(lampOf(c).p.rayRecovery.keyWarmth,.35);
 tone.value='0';tone.oninput();tone.onchange();await h.flush();assert.equal('keyWarmth' in lampOf(c).p.rayRecovery,false);
 const ui=fs.readFileSync(path.join(__dirname,'../dist/darkroom/ai-composer-ui.js'),'utf8');assert.match(ui,/toneLabel=v=>v<=0\?'Trắng':v>=100\?'Ấm'/);
});

test('Nâng cao is shown for colour styles and edits the person lamp (flash, softness, colour, people)',async()=>{
 const {h,c}=await composeWithLamp('Điện ảnh'),advanced=h.body.querySelector('.aic-recovery-advanced');
 assert.equal(advanced.hidden,false);for(const label of ['Mức flash','Độ mềm đèn','Ấm / lạnh đèn','Giữ hậu cảnh'])assert.ok(h.input(label),label);
 const soft=h.input('Độ mềm đèn');soft.value='0.2';soft.oninput();soft.onchange();await h.flush();assert.equal(lampOf(c).p.rayRecovery.field.softness,.2);
 // A colour plan without a person: the panel says so instead of offering a lamp to edit.
 const plain=harness();await plain.body.querySelector('#rayAIComposerButton').click();await plain.textButton('Nắng ấm').click();await plain.flush();
 assert.equal(plain.body.querySelector('.aic-recovery-advanced').hidden,false);assert.equal(plain.input('Mức flash'),undefined);
});

test('kéo mượt: the first drag step renders at once, further steps in the same frame coalesce to the latest value',async()=>{
 const {h,c}=await composeWithLamp();let calls=0;const set=c.setComponent;c.setComponent=(...args)=>{calls++;return set(...args);};
 const lamp=h.input('Đèn chiếu người và mặt');for(const v of ['70','60','50','40'])(lamp.value=v,lamp.oninput());
 assert.equal(calls,1,'one render for four input events inside one frame');assert.equal(lampOf(c).p.rayRecoveryAmount,.7);
 lamp.onchange();assert.equal(calls,2);assert.equal(lampOf(c).p.rayRecoveryAmount,.4,'release renders the last value');
 await h.flush();assert.equal(calls,2,'nothing left queued');
});
