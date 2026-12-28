/* v248 "Đèn dịu": a face can sink without being dark by itself, when the drapes, the wall or the sky round it are
   brighter. AI tự cứu sáng used to leave such a portrait as it was ("Tác động hiện rất nhẹ"). It now puts a soft lamp on
   the whole person, and a face that also lost its pink gets "Da hồng hào" on the user's own slider. Made-up pictures only. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/darkroom/ai-composer-core.js'),Plans=require('../dist/darkroom/ai-light-recovery.js'),Light=require('../dist/darkroom/light-recovery-core.js');
const {harness}=require('./fixtures/composer-dom.cjs');
const W=200,H=240,FX=100,FY=86,FRX=30,FRY=38;
const DULL=[150,136,112],ROSY=[178,126,110],BRIGHT=[214,176,156];
function portrait(skinTone,wall){
 const data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=foreground.slice(),hair=foreground.slice();
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const j=y*W+x,grain=((x*13+y*7)%5)-2,u=(x+.5-FX)/FRX,v=(y+.5-FY)/FRY;let rgb=wall,kind='wall';
  if(u*u+v*v<1){rgb=skinTone;kind='skin';}
  else if(Math.hypot((x+.5-FX)/(FRX+12),(y+.5-FY+8)/(FRY+14))<1){rgb=x%3?[34,24,20]:[52,36,28];kind='hair';}
  else if(Math.abs(x+.5-FX)<56&&y>FY+FRY-4){rgb=[176,150,148];kind='body';}
  data.set([...rgb.map(c=>c+grain),255],j*4);if(kind!=='wall')foreground[j]=255;if(kind==='skin')skin[j]=255;if(kind==='hair')hair[j]=255;
 }
 const faces=[[{x:(FX-FRX)/W,y:(FY-FRY)/H},{x:(FX+FRX)/W,y:(FY-FRY)/H},{x:(FX+FRX)/W,y:(FY+FRY)/H},{x:(FX-FRX)/W,y:(FY+FRY)/H}]];
 return{image:{width:W,height:H,data},options:{maps:{width:W,height:H,foreground,skin,hair},faces}};
}
const DRAPES=[222,200,166],DIM=[92,84,74];
const plan=(tone,wall,style='recovery-auto-v2')=>{const f=portrait(tone,wall),a=Core.analyze(f.image.data,W,H,{...f.options,lightRecovery:true});return{f,a,plan:Core.generate(a,{style,seed:7})[0]};};
const lamp=p=>p.components.find(c=>c.id==='recovery-light')?.p.rayRecovery;
const face=(img)=>{let s=0,n=0;for(let y=FY-15;y<FY+15;y++)for(let x=FX-12;x<FX+12;x++){const i=(y*W+x)*4;s+=.2126*img.data[i]+.7152*img.data[i+1]+.0722*img.data[i+2];n++;}return s/n;};

test('a face that sinks in brighter surroundings gets a soft lamp on the whole person, white and without hair shine',()=>{
 const {f,a,plan:p}=plan(DULL,DRAPES),m=a.lightRecovery.measurements[0];assert.ok(m.p50>.45,'not a dark face by itself: '+m.p50);
 const d=lamp(p);assert.ok(d,'a light layer is proposed');assert.ok(d.people[0].ev>.3&&d.people[0].ev<=.9,'ev '+d.people[0].ev);
 assert.equal(d.hairLight,undefined);assert.ok(!(Math.abs(d.keyWarmth||0)>.05),'no warm key on dull skin: '+d.keyWarmth);assert.equal(d.flash,undefined);assert.doesNotThrow(()=>Light.validate(d));
 const out={...f.image,data:f.image.data.slice()};Light.apply(out,d);const before=face(f.image),after=face(out);assert.ok(after>before+15,'clearly brighter: '+before+' → '+after);assert.ok(after<225,'not washed out: '+after);
 for(let y=2;y<30;y+=7)for(let x=4;x<W;x+=31){const i=(y*W+x)*4;assert.ok(Math.abs(out.data[i]-f.image.data[i])<=3,'the wall far from the person stays');}
});

test('a face as bright as its surroundings, or bright in a dim room, keeps its light',()=>{
 for(const [tone,wall]of [[BRIGHT,DRAPES],[BRIGHT,DIM],[DULL,DIM]]){const {plan:p}=plan(tone,wall),d=lamp(p);assert.ok(!d||d.people.every(q=>!(q.ev>.05)),tone+' on '+wall+': '+JSON.stringify(d?.people));assert.equal(Plans.rosyFor(p),0);}
});

test('the pink comes back only for skin that lost it, only with AI tự cứu sáng and only while its light layer is on',()=>{
 const dull=plan(DULL,DRAPES).plan,v=Plans.rosyFor(dull);assert.ok(v>.2&&v<=.5,'dull: '+v);
 const rosy=plan(ROSY,DRAPES).plan;assert.ok(lamp(rosy).people[0].ev>.2,'rosy skin still gets the lamp');assert.equal(Plans.rosyFor(rosy),0,'healthy skin is left alone');
 for(const style of ['recovery-flash-v2','recovery-sunset-v2','recovery-filmflash-v2'])assert.equal(Plans.rosyFor(plan(DULL,DRAPES,style).plan),0,style);
 const off=JSON.parse(JSON.stringify(dull));off.components.find(c=>c.id==='recovery-light').enabled=false;assert.equal(Plans.rosyFor(off),0);assert.equal(Plans.rosyFor(null),0);
});

function panel(want){
 const rosy={amount:0,set(v){this.amount=v;rosy.log.push(v);},toggle(){},log:[]};
 const h=harness({configure(c){c.requestAnimationFrame=fn=>{fn();return 1;};c.cancelAnimationFrame=()=>{};c.RayLightRecovery=Light;c.addEventListener=()=>{};c.document.addEventListener=()=>{};c.RayRosySkin=rosy;
  c.RayRecoveryWorkspace={create:()=>({readWorkingImage:(image,base,recognition)=>({data:image.getContext('2d').getImageData(0,0,image.width,image.height).data,width:image.width,height:image.height,recognition}),checkRecovery:()=>({plan:null}),getGeometryRevision:()=>0,dispose(){}})};
  c.RayAILightRecovery={rosyFor:p=>p?.style==='recovery-auto-v2'?want:0};}});
 const tap=async name=>{await h.textButton(name).click();await h.flush();assert.equal(h.h.RayAIComposer.controller.state.error,null);};
 return{h,rosy,tap,open:()=>h.body.querySelector('#rayAIComposerButton').click(),note:()=>[...h.body.querySelectorAll('.aic-reason')].map(e=>e.textContent).join(' ')};
}

test('panel: the AI sets the rosy slider, takes only its own value back, and never argues with the user',async()=>{
 const {h,rosy,tap,open,note}=panel(.4);await open();await tap('AI tự cứu sáng');assert.equal(rosy.amount,.4);assert.match(note(),/AI bật thêm Da hồng hào/);
 await tap('Flash máy ảnh');assert.equal(rosy.amount,0,'another style takes it back');await tap('AI tự cứu sáng');assert.equal(rosy.amount,.4);
 rosy.amount=0;await tap('AI tự cứu sáng');assert.equal(rosy.amount,0,'switched off by hand stays off');
 rosy.amount=.7;await tap('Flash máy ảnh');assert.equal(rosy.amount,.7,'a strength chosen by hand stays');
 await h.textButton('Hủy thay đổi').click();await h.flush();assert.equal(rosy.amount,0,'cancel gives back what was there on opening');
});

test('panel: a strength the user already had is kept, and skin that needs nothing is not touched',async()=>{
 const own=panel(.4);own.rosy.amount=.25;await own.open();await own.tap('AI tự cứu sáng');assert.equal(own.rosy.amount,.25);assert.deepEqual(own.rosy.log,[]);
 const none=panel(0);await none.open();await none.tap('AI tự cứu sáng');assert.deepEqual(none.rosy.log,[]);assert.doesNotMatch(none.note(),/AI bật thêm/);
});
