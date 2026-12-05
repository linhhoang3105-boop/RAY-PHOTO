const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/darkroom/ai-composer-core.js'),Recovery=require('../dist/darkroom/ai-light-recovery.js');
function group({count=6,faceRGB=[45,36,31],withFaces=true}={}){
 const W=240,H=160,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=foreground.slice(),hair=foreground.slice(),faces=[],cell=W/count;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=y*W+x,local=x%cell,body=local>cell*.2&&local<cell*.8&&y>35&&y<145,face=local>cell*.3&&local<cell*.7&&y>40&&y<68;data.set(face?[...faceRGB,255]:body?[25,27,30,255]:[125,145,160,255],j*4);foreground[j]=body?255:0;skin[j]=face?255:0;}
 if(withFaces)for(let n=0;n<count;n++)faces.push([{x:(n*cell+cell*.3)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:68/H},{x:(n*cell+cell*.3)/W,y:68/H}]);
 return{data,W,H,options:{maps:{width:W,height:H,foreground,skin,hair},faces}};
}
test('new rescue IDs are explicit while ordinary style IDs and legacy analysis remain unchanged',()=>{
 const f=group(),legacy=Core.analyze(f.data,f.W,f.H,f.options),analysis=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});
 assert.equal(Object.hasOwn(legacy,'lightRecovery'),false);assert.equal(legacy.recovery.faces.length,3);assert.equal(analysis.lightRecovery.descriptor.people.length,6);
 assert.deepEqual(Core.styles.map(s=>s.id),['signature','auto-beauty','backlight','restore-detail','film-recovery','natural','cinematic','golden-hour','vintage-film','editorial','soft-dream','moody','creative']);
 assert.equal(Core.getRecoveryStyles().length,6);assert.equal(Core.isRecoveryStyle('recovery-auto-v2'),true);assert.equal(Core.isRecoveryStyle('restore-detail'),false);
});
test('six equal faces receive measurements and one shared lamp rather than independent overlapping face lights',()=>{
 const f=group(),a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});
 assert.equal(a.lightRecovery.measurements.length,6);const ev=a.lightRecovery.descriptor.people.map(p=>p.ev);assert.ok(Math.max(...ev)-Math.min(...ev)<1e-10);
 for(const style of Core.getRecoveryStyles()){
  const plans=Core.generate(a,{style:style.id,count:5,seed:11,presets:[{id:'unrelated',p:{grain:1,sat:1}}]});assert.equal(plans.length,1);
  const p=plans[0],lights=p.components.filter(c=>c.id==='recovery-light');assert.ok(lights.length<=1);assert.ok(p.components.every(c=>['recovery-noise','recovery-veil','recovery-light','recovery-detail'].includes(c.id)));assert.equal(p.basePreset.id,'goc');
  for(const c of lights){assert.equal(c.p.rayRecovery.people.length,6);assert.equal(c.p.rayRecovery.sceneEV,0);}for(const c of p.components)for(const key of ['grain','filmExp','sat','flash','nang','glow'])assert.equal(c.p[key],undefined);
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
test('v2 scaling changes energy from the canonical plan, never source geometry, modes or vector permissions',()=>{
 const f=group(),a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true}),p=Core.generate(a,{style:'recovery-auto-v2'})[0],initial=JSON.stringify(p);
 for(const intensity of [0,25,50,75,100,50,0,100])for(const brightness of [-100,0,100]){
  const q=Core.scale(p,intensity,brightness);assert.equal(JSON.stringify(p),initial);
  for(let j=0;j<q.components.length;j++){assert.deepEqual(q.components[j].p.rayRecovery,p.components[j].p.rayRecovery);assert.equal(q.components[j].p.rayRecoveryAmount,intensity/100);assert.equal(q.components[j].p.rayRecoveryBrightness,brightness/100);assert.equal(q.components[j].enabled,intensity>0);}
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
