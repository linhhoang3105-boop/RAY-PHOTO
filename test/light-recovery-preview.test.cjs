const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Light=require('../dist/darkroom/light-recovery-core.js'),Restoration=require('../dist/darkroom/light-recovery-restoration.js'),Scope=require('../dist/darkroom/adjust-scope-core.js');
function descriptor(stage,key){return{version:2,stage,field:{cx:.5,cy:.4,rx:.7,ry:.8,angle:0,softness:.8},people:[],sceneEV:stage==='light'?.25:0,flashEV:0,maxEV:2,mode:'natural',warmth:0,brightnessEV:.7,guidanceKey:key,...(stage==='light'?{}:{restoration:{version:2,stage,strength:.8,lumaNoise:.03,chromaNoise:.025,confidence:.9,preserveGrain:false,blur:.1,clippingRisk:0,scope:'scene'}})};}
function photo(W=64,H=80,base=[105,82,68]){const data=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const n=((x*37^y*53)%17)-8;data.set([base[0]+n,base[1]+n,base[2]+n,255],(y*W+x)*4);}return{width:W,height:H,data};}
const copy=image=>({...image,data:image.data.slice()});
function adapter(image){let draft=true;const state=copy(image),context={P:{},source:{width:image.width,height:image.height},bodyWarp(){},RayLightRecovery:Light,RayAdjustScope:Scope,RayPreview:{isDraft:()=>draft}};
 vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../dist/darkroom/light-recovery-adapter.js'),'utf8'),context);
 const ctx={getImageData(){return copy(state);},putImageData(next){state.data.set(next.data);}};
 return{state,P:context.P,setDraft:value=>{draft=value;},setImage:next=>state.data.set(next.data),render:()=>context.bodyWarp(ctx,image.width,image.height)};
}

test('native draft previews skip only new noise/detail and release renders the exact full helper output',()=>{
 const original=photo(),ui=adapter(original),previous=Restoration.apply,calls=[];
 Restoration.apply=function(image,options,context){calls.push(options.stage);return previous(image,options,context);};
 try{
  for(const stage of ['noise','detail']){
   const p=descriptor(stage,'preview-'+stage);Object.assign(ui.P,{rayRecovery:p,rayRecoveryAmount:1,rayRecoveryBrightness:0});ui.setImage(original);ui.setDraft(true);const before=calls.length;ui.render();assert.deepEqual(ui.state.data,original.data);assert.equal(calls.length,before,'draft must bypass expensive '+stage+' work');
   ui.setImage(original);ui.setDraft(false);ui.render();assert.equal(calls.at(-1),stage);const expected=copy(original);Light.apply(expected,p);assert.deepEqual(ui.state.data,expected.data,'release/export path is the unchanged complete algorithm');if(stage==='noise')assert.notDeepEqual(ui.state.data,original.data,'full noise pass is active on the fixture');
  }
  ui.setDraft(true);ui.setImage(original);ui.P.rayRecovery=descriptor('light','preview-light');ui.render();assert.notDeepEqual(ui.state.data,original.data,'direct light remains interactive');
  ui.setImage(original);ui.P.rayRecovery=descriptor('veil','preview-veil');const before=calls.length;ui.render();assert.equal(calls.length,before+1);assert.equal(calls.at(-1),'veil','veil remains active in draft previews');
 }finally{Restoration.apply=previous;Light.clearCache();}
});

test('a skipped first noise pass primes immutable group guidance before later active passes',()=>{
 const original=photo(),changed=photo(64,80,[180,190,200]),ui=adapter(original),previous=Restoration.apply,references=[];
 Restoration.apply=function(image,options,context){references.push(context.reference);return previous(image,options,context);};
 try{
  const key='preview-guidance-before-noise';Object.assign(ui.P,{rayRecovery:descriptor('noise',key),rayRecoveryAmount:1,rayRecoveryBrightness:0});ui.setDraft(true);ui.render();assert.equal(references.length,0);
  ui.setImage(changed);ui.P.rayRecovery=descriptor('veil',key);ui.render();assert.deepEqual(references.at(-1).data,original.data,'later veil receives the input before the skipped noise pass, not its own changed input');
  ui.setDraft(false);ui.setImage(original);ui.P.rayRecovery=descriptor('noise',key);ui.render();assert.deepEqual(references.at(-1).data,original.data,'the complete pass after release reuses the same guidance');
 }finally{Restoration.apply=previous;Light.clearCache();}
});

test('draft mode is an explicit preview option and zero strength never creates or changes a guide',()=>{
 const original=photo(),p=descriptor('noise','preview-explicit'),normal=copy(original),truthy=copy(original),zero=copy(original);Light.clearCache();Light.apply(normal,p);Light.clearCache();Light.apply(truthy,p,{draft:1});assert.deepEqual(truthy.data,normal.data,'only an explicit true preview flag skips residual processing');Light.apply(zero,p,{amount:0,draft:true});assert.deepEqual(zero.data,original.data);Light.clearCache();
});
