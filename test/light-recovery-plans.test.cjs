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
  const p=plans[0];assert.ok(p.components.length<=1);assert.ok(p.components.every(c=>c.id==='recovery-light'));assert.equal(p.basePreset.id,'goc');
  for(const c of p.components){assert.equal(c.p.rayRecovery.people.length,6);assert.equal(c.p.rayRecovery.sceneEV,0);for(const key of ['grain','filmExp','sat','flash','nang','glow'])assert.equal(c.p[key],undefined);}
 }
});
test('unconfirmed skin and absent landmarks do not become invented face lights',()=>{
 const f=group({withFaces:false}),a=Core.analyze(f.data,f.W,f.H,{...f.options,lightRecovery:true});assert.equal(a.lightRecovery.descriptor.people.length,0);assert.ok(a.lightRecovery.warnings.includes('weak-mask'));
 const p=Core.generate(a,{style:'recovery-flash-v2'})[0];assert.ok(p.components.every(c=>c.p.rayRecovery.people.length===0));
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
