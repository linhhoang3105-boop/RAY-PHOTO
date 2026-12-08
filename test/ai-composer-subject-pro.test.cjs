/* v170 "Tách chủ thể AI": a retoucher's four steps as native RAY layers on the person the AI found.
   Bước 1 background and person coloured independently · Bước 2 the person sharpened · Bước 3 each face defined, skin shown
   as skin · Bước 4 the person tinted toward the new background. The person lamp leads, on at 80 %. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/darkroom/ai-composer-core.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js');
const NUM={temp:[-1,1],tint:[-1,1],split:[-1,1],contrast:[-1,1],sat:[-1,1],lift:[0,1],sharp:[0,1],printClear:[0,1],detail:[0,1],dehaze:[0,1],raySkinTone:[0,1],toneBrightness:[-1,1],toneHighlights:[-1,1],toneShadows:[-1,1]};
// A seated person on a warm, near-neutral wall: grey shirt, dark hair, a measured face (face: false, seen from behind).
function photo({W=192,H=160,wall=[186,178,164],maps=true,face=true}={}){
 const data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=new Uint8Array(W*H),hair=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,u=x/W,v=y/H,head=Math.hypot((u-.5)/.09,(v-.32)/.15)<1,body=Math.abs(u-.5)<.2&&v>.45,skinny=face&&Math.hypot((u-.5)/.06,(v-.35)/.1)<1;
  foreground[i]=head||body?255:0;skin[i]=skinny?255:0;hair[i]=head&&!skinny?255:0;
  const rgb=skinny?[178,138,118]:head?[34,26,22]:body?[148,150,158]:wall.map((c,k)=>c+((x*3+y*5+k)%7)-3);data.set([...rgb,255],i*4);}
 const faces=face?[[{x:.47,y:.29},{x:.53,y:.29},{x:.53,y:.41},{x:.47,y:.41}]]:[];
 return Core.analyze(data,W,H,maps?{maps:{width:W,height:H,foreground,skin,hair},faces,lightRecovery:true}:{faces});
}
const presets=[{id:'fujicam',name:'Fuji',p:{temp:.02,tint:0,split:.05,contrast:.06,sat:.04,lift:.01}},{id:'fujicam2',name:'Fuji ấm',p:{temp:.08,tint:.01,split:.03,contrast:.04,sat:.05,lift:.02}},{id:'fujicam3',name:'Fuji xanh',p:{temp:-.06,tint:-.02,split:.12,contrast:.08,sat:-.02,lift:.02}}];
const byId=(plan,id)=>plan.components.find(c=>c.id===id);
const looks=a=>Core.generate(a,{style:'subject-pro',seed:0,count:4,presets});

test('the style is listed and each variant is the four steps as separate native layers, the lamp first',()=>{
 assert.ok(Core.getVisibleStyles().some(s=>s.id==='subject-pro'&&/Tách chủ thể/.test(s.name)));assert.ok(Recipes.styles.includes('subject-pro'));
 const a=photo(),plans=looks(a);assert.equal(plans.length,4);
 for(const plan of plans){
  assert.equal(plan.style,'subject-pro');
  assert.deepEqual(plan.components.map(c=>c.id),['person-light','subject-background','subject-color','subject-sharp','subject-face-0','subject-harmony']);
  const lamp=byId(plan,'person-light');assert.equal(lamp.enabled,true);assert.equal(lamp.p.rayRecoveryAmount,.8);assert.equal(lamp.p.rayRecovery.retouch,1);
  const bg=byId(plan,'subject-background'),color=byId(plan,'subject-color'),sharp=byId(plan,'subject-sharp'),face=byId(plan,'subject-face-0'),harmony=byId(plan,'subject-harmony');
  // Bước 1: background outside the AI outline, person inside it with the face kept out.
  assert.equal(bg.p.adjustRegion,'out');assert.equal(bg.p.adjustRegionShape,'freehand');assert.ok(bg.p.toneBrightness<0,'the background is held down');
  for(const c of [color,harmony]){assert.equal(c.p.adjustRegion,'in');assert.equal(c.p.adjustRegionShape,'freehand');assert.equal(c.p.adjustRegionStack.length,1);assert.equal(c.p.adjustRegionStack[0].adjustRegion,'out');}
  // Bước 2: sharpening only on the person.
  assert.equal(sharp.p.adjustRegion,'in');assert.ok(sharp.p.sharp>0&&sharp.p.printClear>0&&sharp.p.detail>0);
  // Bước 3: the measured face, detail and skin colour.
  assert.equal(face.p.adjustRegionShape,'ellipse');assert.ok(Math.abs(face.p.adjustRegionX-.5)<.03&&Math.abs(face.p.adjustRegionY-.35)<.04);assert.ok(face.p.detail>0&&face.p.raySkinTone>0);
  for(const c of plan.components)for(const [k,[lo,hi]]of Object.entries(NUM))if(c.p[k]!==undefined)assert.ok(c.p[k]>=lo&&c.p[k]<=hi,`${c.id}.${k}=${c.p[k]}`);
  // Saved and reopened as a recipe.
  const recipe=Recipes.create(plan);assert.deepEqual(Recipes.decode(Recipes.encode(recipe)).components.map(c=>c.id),plan.components.map(c=>c.id));
 }
});

test('four distinct background looks; the person is tinted part of the way toward each (Bước 4)',()=>{
 const plans=looks(photo()),name=p=>p.title.split(' · ').at(-1);
 assert.equal(new Set(plans.map(name)).size,4);
 const warm=plans.find(p=>name(p)==='Nền ấm'),cool=plans.find(p=>name(p)==='Nền xanh mát'),moody=plans.find(p=>name(p)==='Nền trầm');
 const bg=p=>byId(p,'subject-background').p,h=p=>byId(p,'subject-harmony').p;
 assert.ok(bg(warm).temp>.15&&bg(cool).temp<-.15,`warm ${bg(warm).temp} cool ${bg(cool).temp}`);
 assert.ok(h(warm).temp>h(cool).temp+.05,`harmony warm ${h(warm).temp} vs cool ${h(cool).temp}`);
 // The person takes only part of the background look: its film character at most 60 %, its light at most half.
 for(const p of plans)for(const k of ['split','sat','contrast','lift'])assert.ok(Math.abs(h(p)[k]||0)<=.6*Math.abs(bg(p)[k]||0)+1e-9,`${name(p)} ${k}`);
 assert.ok(h(warm).temp-h(cool).temp<.5*(bg(warm).temp-bg(cool).temp));
 assert.ok(bg(moody).sat<-.15&&bg(moody).toneBrightness<bg(warm).toneBrightness,'the moody look is darker and quieter');
 // The light the background already had counts: on a neutral grey wall the person follows the sign of the new grade.
 const grey=looks(photo({wall:[176,176,176]})),gw=grey.find(p=>name(p)==='Nền ấm'),gc=grey.find(p=>name(p)==='Nền xanh mát');
 assert.ok(h(gw).temp>.05&&h(gc).temp<-.03,`grey wall: warm ${h(gw).temp} cool ${h(gc).temp}`);
 assert.ok(h(warm).temp>h(gw).temp,'a warm wall warms the person more than a grey one');
 // The face carries a hint of the background light, less than the body.
 const face=byId(warm,'subject-face-0').p;assert.ok(face.temp>0&&face.temp<h(warm).temp);
});

test('the same seed gives the same plan; Phối lại (seed + 1) rotates the looks',()=>{
 const a=photo(),one=Core.generate(a,{style:'subject-pro',seed:7,count:4,presets}),again=Core.generate(a,{style:'subject-pro',seed:7,count:4,presets}),next=Core.generate(a,{style:'subject-pro',seed:8,count:4,presets});
 assert.deepEqual(one,again);assert.deepEqual(next[0].components,one[1].components);assert.notEqual(next[0].title,one[0].title);
});

test('sharpening follows the measured noise and the certainty of the outline',()=>{
 const a=photo(),base=byId(looks(a)[0],'subject-sharp').p.sharp;
 const noisy=JSON.parse(JSON.stringify(a));noisy.recovery.zones.subject.noise=.05;assert.ok(byId(looks(noisy)[0],'subject-sharp').p.sharp<base*.5);
 const estimated=JSON.parse(JSON.stringify(a));estimated.region.source='estimated';assert.ok(Math.abs(byId(looks(estimated)[0],'subject-sharp').p.sharp-base*.5)<1e-6);
});

test('a recipe applied to another photo keeps the style and takes that photo’s outline; no face, no face layer',()=>{
 const recipe=looks(photo())[2],other=photo({W:160,H:192,wall:[120,140,170]}),moved=Core.adapt(recipe,other,{presets});
 assert.equal(moved.style,'subject-pro');const color=byId(moved,'subject-color').p;assert.equal(color.adjustRegionX,other.region.p.adjustRegionX);
 const faceless=photo({face:false}),plan=Core.generate(faceless,{style:'subject-pro',seed:0,count:4,presets})[0];
 assert.deepEqual(plan.components.map(c=>c.id).filter(id=>id.startsWith('subject-')),['subject-background','subject-color','subject-sharp','subject-harmony']);
 assert.ok(!byId(Core.adapt(recipe,faceless,{presets}),'subject-face-0'),'the face layer is not carried to a photo without a face');
});
