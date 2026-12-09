const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/darkroom/ai-composer-core.js'),Recovery=require('../dist/darkroom/ai-light-recovery.js');
function group({count=6,faceRGB=[45,36,31],bodyRGB=[25,27,30],backgroundRGB=[125,145,160],withFaces=true}={}){
 const W=240,H=160,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=foreground.slice(),hair=foreground.slice(),faces=[],cell=W/count;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=y*W+x,local=x%cell,body=local>cell*.2&&local<cell*.8&&y>35&&y<145,face=local>cell*.3&&local<cell*.7&&y>40&&y<68;data.set(face?[...faceRGB,255]:body?[...bodyRGB,255]:[...backgroundRGB,255],j*4);foreground[j]=body?255:0;skin[j]=face?255:0;}
 if(withFaces)for(let n=0;n<count;n++)faces.push([{x:(n*cell+cell*.3)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:68/H},{x:(n*cell+cell*.3)/W,y:68/H}]);
 return{data,W,H,options:{maps:{width:W,height:H,foreground,skin,hair},faces}};
}
test('new rescue IDs are explicit while ordinary style IDs and legacy analysis remain unchanged',()=>{
 const f=group(),legacy=Core.analyze(f.data,f.W,f.H,f.options),analysis=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});
 assert.equal(Object.hasOwn(legacy,'lightRecovery'),false);assert.equal(legacy.recovery.faces.length,3);assert.equal(analysis.lightRecovery.descriptor.people.length,6);
 assert.deepEqual(Core.styles.map(s=>s.id),['signature','subject-pro','auto-beauty','backlight','restore-detail','film-recovery','natural','cinematic','golden-hour','vintage-film','editorial','soft-dream','moody','creative']);
 assert.equal(Core.getRecoveryStyles().length,7);assert.equal(Core.isRecoveryStyle('recovery-filmflash-v2'),true);assert.equal(Core.isRecoveryStyle('recovery-auto-v2'),true);assert.equal(Core.isRecoveryStyle('restore-detail'),false);
});
test('six equal faces receive measurements and one shared lamp rather than independent overlapping face lights',()=>{
 const f=group(),a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});
 assert.equal(a.lightRecovery.measurements.length,6);const ev=a.lightRecovery.descriptor.people.map(p=>p.ev);assert.ok(Math.max(...ev)-Math.min(...ev)<1e-10);
 for(const style of Core.getRecoveryStyles()){
  const plans=Core.generate(a,{style:style.id,count:5,seed:11,presets:[{id:'unrelated',p:{grain:1,sat:1}}]});assert.equal(plans.length,1);
  const p=plans[0],lights=p.components.filter(c=>c.id==='recovery-light'),film=style.id==='recovery-filmflash-v2';assert.ok(lights.length<=1);assert.equal(p.basePreset.id,'goc');
  // Only the film-flash choice adds one separate colour layer, last in the stack (restoration first).
  assert.ok(p.components.every(c=>['recovery-noise','recovery-veil','recovery-light','recovery-detail',...(film?['recovery-film']:[])].includes(c.id)));
  if(film){assert.equal(p.components.at(-1).id,'recovery-film');assert.equal(p.components.at(-1).role,'grade');assert.equal(p.components.at(-1).p.rayRecovery,undefined);}
  for(const c of lights){assert.equal(c.p.rayRecovery.people.length,6);assert.equal(c.p.rayRecovery.sceneEV,0);}
  for(const c of p.components)for(const key of ['grain','filmExp','flash','nang','glow',...(c.id==='recovery-film'?[]:['sat'])])assert.equal(c.p[key],undefined);
 }
});
test('unconfirmed skin and absent landmarks do not become invented face lights',()=>{
 const f=group({withFaces:false}),a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});assert.equal(a.lightRecovery.measurements.length,0);assert.ok(a.lightRecovery.warnings.includes('weak-mask'));
 for(const p of a.lightRecovery.descriptor.people){assert.equal(p.id,'subject-group');assert.ok(p.ev<=.85);assert.ok(p.confidence<=.55);}
 const p=Core.generate(a,{style:'recovery-flash-v2'})[0];assert.ok(p.components.every(c=>c.p.rayRecovery.people.every(p=>p.id==='subject-group')));
});
test('a sufficiently exposed scene needs no neutral recovery layer and noise zero is not proof of clean data',()=>{
 const f=group({faceRGB:[155,145,138]}),a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true}),p=Core.generate(a,{style:'recovery-auto-v2'})[0];assert.equal(p.components.length,0);assert.equal(a.lightRecovery.metrics.noiseConfidence,0);
 for(const value of Object.values(a.lightRecovery.metrics))assert.ok(Number.isFinite(value)&&value>=0&&value<=1);
});
test('ambient low light receives a restrained scene lift even when faces are brighter than the dark background',()=>{
 const f=group({faceRGB:[85,78,65],bodyRGB:[95,100,93],backgroundRGB:[64,60,55]});f.options.faces=f.options.faces.slice(0,4);
 const a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true}),d=a.lightRecovery.descriptor;
 assert.ok(a.backgroundBrightness>.23);assert.ok(a.lightRecovery.measurements.every(m=>m.p50>.30));assert.equal(d.people.length,4,'missing faces are not fabricated');assert.ok(d.sceneEV>.45&&d.sceneEV<=.7);
 const image={width:f.W,height:f.H,data:f.data.slice()},debug={};require('../dist/darkroom/light-recovery-core.js').apply(image,d,{debug});
 assert.equal(f.options.maps.foreground[0],0);assert.ok(Math.abs(debug.effectiveEV[0]-d.sceneEV)<.0001,'the ambient lift is independent of silhouette coverage');
 const oldField=JSON.stringify(d.field);Core.scale(Core.generate(a,{style:'recovery-auto-v2'})[0],50);assert.equal(JSON.stringify(d.field),oldField);
});
test('ambient recovery attenuates measured noise and excludes bright backgrounds',()=>{
 const options={faceRGB:[85,78,65],bodyRGB:[95,100,93],backgroundRGB:[64,60,55]},f=group(options),clean=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});let state=13;
 for(let i=0;i<f.data.length;i+=4){state=(Math.imul(state,1664525)+1013904223)>>>0;const n=(state>>>16)%17-8;for(let k=0;k<3;k++)f.data[i+k]+=n;}
 const noisy=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});assert.ok(noisy.lightRecovery.descriptor.sceneEV>0);assert.ok(noisy.lightRecovery.descriptor.sceneEV<clean.lightRecovery.descriptor.sceneEV);
 const b=group(options);for(let y=0;y<32;y++)for(let x=0;x<b.W;x++)b.data.set([225,225,225,255],(y*b.W+x)*4);
 const bright=Core.analyze(b.data,b.W,b.H,{...b.options,lightRecovery:true});assert.ok(bright.lightRecovery.metrics.p90>.6);assert.equal(bright.lightRecovery.descriptor.sceneEV,0,'a bright background keeps the person-only recovery');
 const sunset=group({faceRGB:[45,36,31]});assert.equal(Core.analyze(sunset.data,sunset.W,sunset.H,{...sunset.options,lightRecovery:true}).lightRecovery.descriptor.sceneEV,0);
});
test('v2 scaling changes energy from the canonical plan, never source geometry, modes or vector permissions',()=>{
 const f=group(),a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true}),p=Core.generate(a,{style:'recovery-auto-v2'})[0],initial=JSON.stringify(p);
 for(const intensity of [0,25,50,75,100,50,0,100])for(const brightness of [-100,0,100]){
  const q=Core.scale(p,intensity,brightness);assert.equal(JSON.stringify(p),initial);
  for(let j=0;j<q.components.length;j++){assert.deepEqual(q.components[j].p.rayRecovery,p.components[j].p.rayRecovery);assert.equal(q.components[j].p.rayRecoveryAmount,intensity/100);assert.equal(q.components[j].p.rayRecoveryBrightness,p.components[j].p.rayRecovery.stage==='light'?brightness/100:0);assert.equal(q.components[j].enabled,intensity>0);}
 }
 const saved={...p,components:[]};assert.equal(Recovery.adapt(saved,a).components.length,0,'adapt never recreates deleted recovery components');
});
test('measured noise is treated before illumination, with one fixed guidance reference and no invented grain',()=>{
 const f=group();let state=51;for(let i=0;i<f.data.length;i+=4){state=(Math.imul(state,1664525)+1013904223)>>>0;const n=((state>>>16)%19)-9;for(let k=0;k<3;k++)f.data[i+k]=Math.max(0,Math.min(255,f.data[i+k]+n));}
 const original=Buffer.from(f.data),a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true}),p=Core.generate(a,{style:'recovery-auto-v2',seed:8})[0],order={noise:0,veil:1,light:2,detail:3},stages=p.components.map(c=>c.p.rayRecovery.stage);
 assert.ok(stages.includes('noise'),'the measured grain has an actual denoise pass');assert.deepEqual(stages.map(s=>order[s]),stages.map(s=>order[s]).sort((a,b)=>a-b));assert.equal(new Set(p.components.map(c=>c.p.rayRecovery.guidanceKey)).size,1);
 assert.deepEqual(Buffer.from(f.data),original,'analysis does not preprocess the export source');for(const c of p.components)assert.equal(c.p.grain,undefined);
 a.lightRecovery.scores.trueBlur=1;const blurred=Core.generate(a,{style:'recovery-detail-v2'})[0];assert.equal(blurred.components.some(c=>c.id==='recovery-detail'),false,'missing detail is not replaced by stronger sharpening');
});
test('a tiny uncertain foreground fragment cannot become a fabricated group lamp',()=>{
 const f=group({withFaces:false});f.options.maps.foreground.fill(0);f.options.maps.skin.fill(0);for(let y=50;y<64;y++)for(let x=100;x<114;x++)f.options.maps.foreground[y*f.W+x]=255;
 const a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});assert.equal(a.lightRecovery.descriptor.people.length,0);assert.equal(a.lightRecovery.measurements.length,0);assert.ok(a.lightRecovery.warnings.includes('weak-mask'));
});
test('bright wave ridges outside the measured face are not evidence of flare over that face',()=>{
 const W=160,H=160,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=foreground.slice(),hair=foreground.slice();
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,face=x>80&&x<110&&y>70&&y<110,sun=x>12&&x<34&&y>12&&y<34,wave=y>128&&y%6<2;data.set(sun?[255,255,255,255]:face?[30,25,20,255]:wave?[220,220,220,255]:y>40?[20,20,20,255]:[100,110,120,255],i*4);foreground[i]=x>10&&x<150&&y>40?255:0;skin[i]=face?255:0;}
 const a=Core.analyze(data,W,H,{maps:{width:W,height:H,foreground,skin,hair},faces:[[{x:80/W,y:70/H},{x:110/W,y:70/H},{x:110/W,y:110/H},{x:80/W,y:110/H}]],lightRecovery:true});assert.equal(a.lightRecovery.measurements.length,1);assert.equal(a.lightRecovery.scores.flareStreak,0);assert.equal(Core.generate(a,{style:'recovery-auto-v2'})[0].components.some(c=>c.id==='recovery-veil'),false);
});
test('adapt keeps manual light controls and same-photo person exclusions without reviving removed passes',()=>{
 const f=group(),a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true}),p=Core.generate(a,{style:'recovery-auto-v2',seed:8})[0],old=JSON.parse(JSON.stringify(p)),light=old.components.find(c=>c.id==='recovery-light');light.p.rayRecovery.warmth=.3;light.p.rayRecovery.field.softness=.4;light.p.rayRecovery.people[0].confidence=0;light.p.rayRecovery.people[0].balance={color:'#ff5588',amount:.12};light.enabled=false;
 const out=Core.adapt(old,a),next=out.components.find(c=>c.id==='recovery-light');assert.equal(next.enabled,false);assert.ok(Math.abs(next.p.rayRecovery.warmth-.3)<1e-10);assert.ok(Math.abs(next.p.rayRecovery.field.softness-.4)<1e-10);assert.equal(next.p.rayRecovery.people[0].confidence,0);assert.deepEqual(next.p.rayRecovery.people[0].balance,{color:'#ff5588',amount:.12});
 const deleted={...old,components:old.components.filter(c=>c.id!=='recovery-light')};assert.equal(Core.adapt(deleted,a).components.some(c=>c.id==='recovery-light'),false);
});
test('adapting a clean recipe adds newly needed denoise, but an explicitly removed denoise stays removed',()=>{
 const f=group(),clean=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true}),p=Core.generate(clean,{style:'recovery-auto-v2',seed:3})[0];assert.equal(p.components.some(c=>c.id==='recovery-noise'),false);
 let n=23;for(let i=0;i<f.data.length;i+=4){n=(Math.imul(n,1664525)+1013904223)>>>0;const v=(n>>>16)%21-10;for(let k=0;k<3;k++)f.data[i+k]=Math.max(0,Math.min(255,f.data[i+k]+v));}const noisy=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true}),adapted=Core.adapt(p,noisy);assert.ok(adapted.components.some(c=>c.id==='recovery-noise'));
 const removed={...adapted,components:adapted.components.filter(c=>c.id!=='recovery-noise')};assert.equal(Core.adapt(removed,noisy).components.some(c=>c.id==='recovery-noise'),false);
});

function renderRecoveryFixture(f,plan){
 const Light=require('../dist/darkroom/light-recovery-core.js'),image={width:f.W,height:f.H,data:f.data.slice()};Light.setSource({fixture:plan.style});
 for(const c of plan.components)if(c.enabled!==false)Light.apply(image,c.p.rayRecovery,{amount:c.p.rayRecoveryAmount,brightness:c.p.rayRecoveryBrightness});
 return image;
}
function faceResponse(f,a,image){
 const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},Y=(d,i)=>.2126*lin(d[i])+.7152*lin(d[i+1])+.0722*lin(d[i+2]);
 return a.lightRecovery.measurements.map(m=>{const q=m.focus;let old=0,next=0;for(let y=0;y<f.H;y++)for(let x=0;x<f.W;x++)if(((x/f.W-q.cx)/(q.rx*.7))**2+((y/f.H-q.cy)/(q.ry*.7))**2<=1){const i=(y*f.W+x)*4;old+=Y(f.data,i);next+=Y(image.data,i);}return Math.log2((next+1e-8)/(old+1e-8));});
}
test('all seven recovery choices make a visible bounded change to a faded underexposed group, with distinct priorities',()=>{
 const f=group({count:3,faceRGB:[75,67,61],bodyRGB:[64,70,67],backgroundRGB:[82,78,74]});
 // A real scan frame is bright, while faces and the photographed scene remain dim.
 for(let y=0;y<f.H;y++)for(let x=0;x<f.W;x++)if(x<2||y<2||x>=f.W-2||y>=f.H-2)f.data.set([250,250,250,255],(y*f.W+x)*4);
 const a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true}),hashes=new Set();assert.ok(a.lightRecovery.metrics.p99>.9);
 for(const {id:style}of Core.getRecoveryStyles()){
  const plan=Core.generate(a,{style,seed:19})[0],image=renderRecoveryFixture(f,plan),response=faceResponse(f,a,image);let absolute=0,clips=0;
  for(let i=0;i<f.data.length;i+=4){for(let c=0;c<3;c++)absolute+=Math.abs(image.data[i+c]-f.data[i+c]);if(Math.max(...f.data.slice(i,i+3))<255&&Math.max(...image.data.slice(i,i+3))>=255)clips++;}
  // v174: the flash styles light each measured face to the film-flash level (about .68 sRGB): up to ~3 stops here.
  const top=plan.components.some(c=>c.p?.rayRecovery?.flash)?3.2:2.2;
  assert.ok(response.every(ev=>ev>.60&&ev<top),style+' must visibly lift the measured faces instead of following their dim P90');assert.ok(absolute/(f.W*f.H*3)>12,style+' must do more than a sub-byte pass');assert.equal(clips,0);
  hashes.add(require('node:crypto').createHash('sha256').update(image.data).digest('hex'));assert.deepEqual(renderRecoveryFixture(f,Core.scale(plan,0)).data,f.data,'zero intensity retains the exact original');
 }
 assert.equal(hashes.size,7,'no two recovery choices may be duplicate render plans');
});
test('failed face recognition still meters a dark scene with usable headroom instead of reducing recovery to near zero',()=>{
 const f=group({count:3,faceRGB:[75,67,61],bodyRGB:[64,70,67],backgroundRGB:[82,78,74],withFaces:false}),a=Core.analyze(f.data,f.W,f.H,{lightRecovery:true});
 assert.equal(a.lightRecovery.measurements.length,0);assert.equal(a.lightRecovery.descriptor.people.length,0);assert.ok(a.lightRecovery.descriptor.sceneEV>.45&&a.lightRecovery.descriptor.sceneEV<=.7);
 const p=Core.generate(a,{style:'recovery-auto-v2'})[0],image=renderRecoveryFixture(f,p);let absolute=0;for(let i=0;i<f.data.length;i+=4)for(let c=0;c<3;c++)absolute+=Math.abs(image.data[i+c]-f.data[i+c]);assert.ok(absolute/(f.W*f.H*3)>12);
});
test('shared metering preserves relative face values instead of assigning each dim face the same output target',()=>{
 const f=group({count:3,faceRGB:[75,67,61],bodyRGB:[64,70,67],backgroundRGB:[82,78,74]});
 for(let y=41;y<68;y++)for(let x=0;x<f.W;x++)if(f.options.maps.skin[y*f.W+x]){const person=Math.floor(x/(f.W/3)),shift=[-6,0,6][person],i=(y*f.W+x)*4;for(let c=0;c<3;c++)f.data[i+c]+=shift;}
 const a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true}),ev=a.lightRecovery.descriptor.people.map(p=>p.ev);assert.ok(Math.max(...ev)-Math.min(...ev)<1e-8,'common illumination preserves observed complexion differences');
});
