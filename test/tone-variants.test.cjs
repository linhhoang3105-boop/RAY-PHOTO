/* v140: "Màu AI Composer thật sự tính toán từng ảnh; bấm thay đổi phải có tông khác nhau rõ rệt", "đánh sáng mặt nên mềm hơn",
   "vào Makeup ảnh bị vỡ". Họ tông theo cách nhìn, tính từ ám màu đo được; Phối lại đổi họ; đèn mặt có lớp chuyển sáng mềm;
   độ dốc xem trước của Makeup được làm mượt. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/darkroom/ai-composer-core.js'),Look=require('../dist/darkroom/makeup-lab-core.js');
// v166: generate() compacts colour styles by default (see ai-composer-compact.test.cjs). These tests check every stage of
// the full builder that the compact plan is cut from, so they ask for the full layout.
{const full=Core.generate;Core.generate=(analysis,options={})=>full(analysis,{compact:false,...options});}
const presets=[{id:'goc',name:'Gốc',p:{}},{id:'warm',name:'Nắng',p:{temp:.30,contrast:.1,sat:.06,lift:.08}},{id:'cool',name:'Mát',p:{temp:-.20,contrast:.2,sat:-.1}}];
const component=(p,id)=>p.components.find(c=>c.id===id);
// Người giữa khung trong quán đèn vàng (ám ấm mạnh) hoặc ngoài trời trung tính.
function portrait({cast=[1,1,1],key=1}={}){
 const W=160,H=120,data=new Uint8ClampedArray(W*H*4),fw=40,fh=30,foreground=new Uint8Array(fw*fh),skin=new Uint8Array(fw*fh);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=x/W,v=y/H,person=Math.abs(u-.5)<.14&&v>.28,face=Math.abs(u-.5)<.06&&v>.34&&v<.52,t=(x*3+y*5)%7-3;
  let c=v<.3?[150,150,150]:[110+(x%9),100,90];if(person)c=[60,62,66];if(face)c=[150,110,92];
  data.set([...c.map((n,k)=>Math.max(0,Math.min(255,Math.round(n*cast[k]*key+t)))),255],(y*W+x)*4);
 }
 for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){const u=(x+.5)/fw,v=(y+.5)/fh;foreground[y*fw+x]=Math.abs(u-.5)<.14&&v>.28?255:0;skin[y*fw+x]=Math.abs(u-.5)<.06&&v>.34&&v<.52?255:0;}
 return Core.analyze(data,W,H,{maps:{width:fw,height:fh,foreground,skin},faces:[[{x:.44,y:.34},{x:.56,y:.34},{x:.56,y:.52},{x:.44,y:.52}]]});
}
const wash=plan=>{const p=component(plan,'tone').p,amount=p.toneLocalColorAmount||0;return p.toneLocalColor?[1,3,5].map(i=>(parseInt(p.toneLocalColor.slice(i,i+2),16)/255-.5)*2*amount):[0,0,0];};
const family=plan=>plan.title.split(' · ').slice(1).join(' · ');

test('every Độc bản variant carries its own tone layers, and the four tones of one set are far apart',()=>{
 const a=portrait({cast:[1.25,1,.7]}),plans=Core.generate(a,{style:'signature',seed:9,presets});
 assert.equal(new Set(plans.map(family)).size,4);
 for(const plan of plans){const tone=component(plan,'tone'),scene=component(plan,'tone-scene');assert.ok(tone&&scene,plan.title);assert.equal(tone.p.toneLocalMode,'all');assert.ok(!tone.p.adjustRegion,'the light colour reaches the whole photo');assert.equal(scene.p.adjustRegion,'out','the face keeps its natural skin in the scene tint');
  const i=plan.components.indexOf(tone);assert.ok(i<plan.components.indexOf(component(plan,'sculpt-burn'))&&i<plan.components.findIndex(c=>c.id.startsWith('face-')),'tone sits under the sculpting and face light');}
 const vectors=plans.map(p=>{const w=wash(p),t=component(p,'tone').p,s=component(p,'tone-scene').p;return[w[0]-w[2],w[1]-(w[0]+w[2])/2,(t.toneExposure||0)*2,(s.split||0)*.5,(s.sat||0)*2];});
 for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)assert.ok(Math.hypot(...vectors[i].map((v,k)=>v-vectors[j][k]))>.12,`${family(plans[i])} vs ${family(plans[j])}`);
});

test('Phối lại moves every look to its next tone family, and a saved seed reopens the same tone',()=>{
 const a=portrait(),sets=[5,6,7].map(seed=>Core.generate(a,{style:'signature',seed,presets})),byLook=new Map();
 for(const set of sets)for(const plan of set){const look=plan.title.split(' · ')[1];if(!byLook.has(look))byLook.set(look,[]);byLook.get(look).push(component(plan,'tone').title);}
 for(const [look,tones] of byLook)if(tones.length===3)assert.equal(new Set(tones).size,3,look+' shows three different tones over three rerolls');
 for(const plan of sets[1]){const again=Core.generate(a,{style:'signature',seed:plan.seed,presets})[0];assert.equal(again.title,plan.title);assert.deepEqual(again.components,plan.components);}
});

test('the tone is computed from the photo: a warm tungsten photo is neutralised far more than a neutral one, and skin is not turned cold or green',()=>{
 const warm=portrait({cast:[1.35,1,.62]}),neutral=portrait(),pick=(a,name)=>{for(let seed=1;seed<12;seed++){const p=Core.generate(a,{style:'signature',seed,presets}).find(p=>p.title.includes(name));if(p)return p;}};
 const w=wash(pick(warm,'Teal – cam')),n=wash(pick(neutral,'Teal – cam'));assert.ok(w[2]-w[0]>n[2]-n[0]+.2,'cooling grows with the measured warm cast: '+(w[2]-w[0]).toFixed(2)+' vs '+(n[2]-n[0]).toFixed(2));
 // Ám màu đo được (EV theo kênh), cùng cách dựng lại như ai-composer-core castEV.
 const L=neutral.mean,cw=neutral.warmCast,ct=neutral.tintCast,b0=L-.5702*cw+.7152*ct,warmEV=Math.log2((b0+cw)/(b0+cw/2-ct))-Math.log2(b0/(b0+cw/2-ct));
 for(const name of ['Lam thép','Xanh đêm','Lục điện ảnh']){const v=wash(pick(neutral,name));assert.ok(v[2]-v[0]<=Math.max(0,warmEV)*.9+.15+1e-3,name+' cools skin no further than its measured warm cast plus a touch: '+(v[2]-v[0]).toFixed(3));assert.ok(v[1]-(v[0]+v[2])/2<=.12+.9*Math.max(0,-(Math.log2((b0+cw)/(b0+cw/2-ct))+Math.log2(b0/(b0+cw/2-ct)))/2)+1e-3,name+' does not turn skin green');}
 assert.ok(wash(pick(neutral,'Lam thép'))[2]-wash(pick(neutral,'Lam thép'))[0]<w[2]-w[0],'a neutral portrait is cooled less than a tungsten one');
 const dark=portrait({key:.45}),bright=portrait({key:1.6}),airy=a=>{for(let seed=1;seed<30;seed++){const p=Core.generate(a,{style:'signature',seed,presets,count:5}).find(p=>/Trong trẻo/.test(p.title));if(p)return component(p,'tone').p.toneExposure;}return null;};
 const lift=[airy(dark),airy(bright)];if(lift[0]!=null&&lift[1]!=null)assert.ok(lift[0]>lift[1],'a dark photo is brightened more than a bright one');
});

test('face light keeps its brightness but fades softly over hair and neck instead of stopping at the skin outline',()=>{
 const a=portrait({key:.55}),plan=Core.generate(a,{style:'signature',seed:3,presets})[0],face=component(plan,'face-0'),glow=component(plan,'face-glow-0'),key=component(plan,'face-key-0');
 assert.ok(face&&glow,'a soft glow layer accompanies the face light');assert.equal(glow.p.adjustRegionShape,'ellipse');assert.ok(glow.p.adjustRegionFeather>=.55);
 assert.ok(glow.p.adjustRegionRX>=a.recovery.faces[0].focus.rx*1.6,'reaches past the face');assert.equal(glow.p.adjustRegionStack[0].adjustRegionShape,a.region.p.adjustRegionShape,'but stays inside the person');
 const share=glow.p.toneExposure/((face.p.toneExposure||0)+glow.p.toneExposure);assert.ok(share>.5&&share<.7,'most of the exposure moved to the soft layer: '+share.toFixed(2));
 assert.equal(key.p.adjustRegionShape,'ellipse');assert.ok(key.p.adjustRegionFeather>=.55);assert.ok(key.p.toneLocalEV<=.13);
});

test('the Makeup preview slope is smooth and keeps channels together, so makeup is not blown into yellow or patchy spots',()=>{
 const W=60,H=40,slope=new Uint8ClampedArray(W*H*4);let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
 for(let i=0;i<W*H;i++){slope[i*4]=rnd()*255;slope[i*4+1]=rnd()*255;slope[i*4+2]=rnd()*255;slope[i*4+3]=255;}
 const out=Look.lookSmooth(slope,W,H),unit=(Look.LOOK.max-Look.LOOK.min)/255,val=(d,i)=>Look.LOOK.min+d[i]*unit;
 let jump=0,before=0;for(let y=1;y<H;y++)for(let x=1;x<W;x++){const i=(y*W+x)*4;jump=Math.max(jump,Math.abs(out[i]-out[i-4]));before=Math.max(before,Math.abs(slope[i]-slope[i-4]));}
 assert.ok(jump<before*.25,'neighbouring slopes no longer jump: '+jump+' vs '+before);
 for(let i=0;i<W*H*4;i+=4){const v=[0,1,2].map(c=>val(out,i+c)),m=.2126*v[0]+.7152*v[1]+.0722*v[2];for(const c of v)assert.ok(c>=m*.7-unit*2&&c<=m*1.4+unit*2);assert.equal(out[i+3],255);}
 const flat=new Uint8ClampedArray(W*H*4).fill(120);for(let i=3;i<flat.length;i+=4)flat[i]=255;assert.deepEqual(Array.from(Look.lookSmooth(flat,W,H)),Array.from(flat),'an even slope stays as it is');
});
