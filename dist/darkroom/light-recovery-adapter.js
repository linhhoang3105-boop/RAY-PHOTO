/* Opt-in v2 pixel pass, shared by native previews and retained-source exports. */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else{root.RayLightRecoveryAdapter=api;api.init();}
})(typeof globalThis!=='undefined'?globalThis:this,root=>{
 'use strict';
 function apply(ctx,W,H,p){
  const engine=root.RayLightRecovery;if(!engine)return;
  const original=typeof source!=='undefined'?source:null;engine.setSource?.(original,original?String(original.width)+'x'+String(original.height):'');
  if(!engine.active(p))return;
  const image=ctx.getImageData(0,0,W,H),scope=root.RayAdjustScope,area=scope?.scoped(p)?scope.weight(p,W,H):null;
  engine.apply(image,p.rayRecovery,{amount:p.rayRecoveryAmount??1,brightness:p.rayRecoveryBrightness??0,area,draft:root.RayPreview?.isDraft?.()===true});ctx.putImageData(image,0,0);
 }
 function init(){
  if(typeof bodyWarp!=='function'||!root.RayLightRecovery)return;
  Object.assign(P,root.RayLightRecovery.defaults);const previous=bodyWarp;
  bodyWarp=function(ctx,W,H){const result=previous(ctx,W,H);apply(ctx,W,H,P);return result;};
 }
 return{apply,init};
});
