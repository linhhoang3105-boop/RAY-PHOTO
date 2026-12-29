/* Keep applied photo effects as recipes on the original photo, without a JPEG round trip. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.RayLayers=api;api.init();}})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const keys=['rayThuNhat','rayNangPho','rayMatch','temp','tint','split','contrast','sat','lift','halation','grain','vignette','leak','dust','ca','flash','glow','nang','filmExp','sharp','kinh','bgBlur','motion','spark','paper','gloss','soft','ptex','film','printClear','dehaze','detail','raySkinTone','rosySkin','fill','rayRim','rayShaft','rayTia','rayBlur','rescueLight','rescueFace','rescueDeep','rescueFold','rescueSharp','filmTex','photoGloss','raySacDo','toneExposure','toneBrightness','toneHighlights','toneShadows','toneWhites','toneBlacks','toneLocalEV','toneLocalBrightness','toneLocalWarmth','toneLocalColorAmount'];
 const valueLimits=Object.fromEntries(keys.map(k=>[k,[-1,1]]));
 for(const k of keys)if(!['rescueFace','temp','tint','split','contrast','sat','toneBrightness','toneHighlights','toneShadows','toneWhites','toneBlacks','toneLocalBrightness','toneLocalWarmth'].includes(k))valueLimits[k]=[0,1];
 Object.assign(valueLimits,{raySacDoPhim:[0,2],rayTiaX:[-.3,1.3],rayTiaY:[-.3,1.3],rayTiaAngle:[-180,180],rayTiaSpread:[0,1],rayTiaLength:[0,1],rayTiaCount:[0,1],rayTiaSoft:[0,1],rayTiaWarm:[0,1],rayTiaFront:[0,1],rayTiaSeed:[0,99],rayShaftAngle:[-180,180],rayShaftWidth:[0,1],rayShaftShift:[-1,1],rayShaftSoft:[0,1],rayShaftDark:[0,1],rayShaftWarm:[0,1],rayShaftShadow:[0,1],rayBlurStyle:[0,5],rayBlurX:[0,1],rayBlurY:[0,1],rayBlurSize:[0,1],rayBlurSoft:[0,1],rayBlurAngle:[-180,180],rayBlurLights:[0,1],rayRimAngle:[-180,180],rayRimWidth:[0,1],rayRimWarm:[0,1],rayRimGlow:[0,1],rayRimFill:[0,1],rayRimHaze:[0,1],rayThuNhat:[0,1.5],rayNangPho:[0,1.5],rayMatch:[0,1.5],toneExposure:[-2,2],toneLocalEV:[-2,2],haltint:[0,1],leakAngle:[-180,180],leakBandWidth:[.04,1],leakHue:[-45,75],leakSat:[0,2],nangSat:[0,2],nangSize:[.15,1.4],nangAspect:[.25,4],nangAngle:[-180,180],leakAspect:[.25,4],motionAngle:[-180,180],toneLocalOpacity:[0,1],toneLocalFeather:[0,1],toneLocalThickness:[.002,.3],toneLocalCurve:[-1,1],toneLocalAngle:[-180,180],brushEV:[-2,2],brushSize:[.015,.5],brushSoftness:[0,1],rayFaceAIAmount:[0,1],rayFrameAIAmount:[0,1]});
 function withValues(all,id,values){
  if(!values||typeof values!=='object'||Array.isArray(values))throw Error('Thông số lớp không hợp lệ.');
  for(const [key,v]of Object.entries(values)){const range=valueLimits[key];if(!range||typeof v!=='number'||!Number.isFinite(v)||v<range[0]||v>range[1])throw Error('Thông số lớp nằm ngoài phạm vi hỗ trợ.');}
  const i=all.findIndex(s=>s.id===id);if(i<0||!Object.keys(values).some(k=>values[k]!==all[i].p[k]))return all;
  return all.map((s,k)=>k===i?{...s,p:{...s.p,...values}}:s);
 }
 function cleared(p){const result={...p};if(Object.hasOwn(result,'rayFilterStrength'))result.rayFilterStrength=null;if(Object.hasOwn(result,'rayRecovery'))Object.assign(result,{rayRecovery:null,rayRecoveryAmount:1,rayRecoveryBrightness:0});if(Object.hasOwn(result,'rayFaceAI'))Object.assign(result,{rayFaceAI:null,rayFaceAIAmount:1});if(Object.hasOwn(result,'rayFrameAI'))Object.assign(result,{rayFrameAI:null,rayFrameAIAmount:1});for(const key of keys)result[key]=0;result.brushStrokes=[];result.toneLocalEnabled=true;result.toneLocalOpacity=1;result.rayBasePreset='goc';result.adjustRegion='all';if(Object.hasOwn(result,'adjustRegionShade'))result.adjustRegionShade=0;result.adjustRegionShow=false;result.adjustRegionStack=[];result.adjustRegionTargets=[];result.adjustRegionDrawing=false;return result;}
 // The selected saved recipe remains the current step until Apply. Its own masks stay
 // intact; the editable parent coverage intersects them without changing color values.
 function scopeTargets(layers,ids,scope){
  const targets=new Set(ids||[]);if(!targets.size)return layers;let changed=false;
  const out=layers.map(layer=>{if(!targets.has(layer.id))return layer;const stack=layer.p.adjustRegionStack||[],last=stack.at(-1);if(last&&JSON.stringify(last)===JSON.stringify(scope))return layer;changed=true;return{...layer,p:{...layer.p,adjustRegionStack:[...stack.slice(0,-1),{...scope}]}};});
  return changed?out:layers;
 }
 const active=p=>!!p.rayRecovery&&p.rayRecovery.version===2&&Number(p.rayRecoveryAmount??1)>0||!!p.rayFaceAI&&Number(p.rayFaceAIAmount??1)>0||!!p.rayFrameAI&&Number(p.rayFrameAIAmount??1)>0||keys.some(key=>!((p.toneLocalEnabled===false||Number(p.toneLocalOpacity??1)<=.00001)&&key.startsWith('toneLocal'))&&Math.abs(Number(p[key])||0)>.001)||Math.abs(Number(p.brushEV)||0)>.001&&Array.isArray(p.brushStrokes)&&p.brushStrokes.some(s=>s&&s.mode!=='erase'&&s.points?.length);
 // v225: "Cứu nét cả ảnh" is put on the photo itself before any layer (frame-ai.js), so its layer has no pass of its own.
 // v227: the same for "Chống cháy sáng" (exposure-guard.js), which softens the photo's highlights before any layer.
 const early=s=>!!(s.p?.rayFrameAI||s.p?.rayGuard),painted=layers=>layers.some(early)?layers.filter(s=>!early(s)):layers;
 function renderApplied(src,layers,pass,makeCanvas){
  layers=painted(layers);
  let current=src,owned=null;
  try{let active=0;for(let i=0;i<layers.length;i++){if(layers[i].enabled===false)continue;const next=makeCanvas();try{pass(next,current,layers[i],active++===0,false);}catch(e){next.width=next.height=0;throw e;}if(owned)owned.width=owned.height=0;current=owned=next;}return owned;}
  catch(e){if(owned)owned.width=owned.height=0;throw e;}
 }
 // Small preview inputs share their already-rendered layers. Export never uses this cache.
 function previewCache(maxPixels=3e6){
  const entries=[];const remove=i=>{const [entry]=entries.splice(i,1);entry.canvas.width=entry.canvas.height=0;};
  return{
   get(src,key,dependencies=[]){const i=entries.findIndex(e=>e.src===src&&e.width===src.width&&e.height===src.height&&e.key===key&&e.dependencies.length===dependencies.length&&dependencies.every((v,j)=>v===e.dependencies[j]));if(i<0)return null;const [entry]=entries.splice(i,1);entries.push(entry);return entry.canvas;},
   put(src,key,canvas,dependencies=[]){if(canvas.width*canvas.height>maxPixels)return false;for(let i=entries.length-1;i>=0;i--)if(entries[i].src===src)remove(i);while(entries.length>=3||entries.reduce((n,e)=>n+e.canvas.width*e.canvas.height,0)+canvas.width*canvas.height>maxPixels)remove(0);entries.push({src,width:src.width,height:src.height,key,canvas,dependencies:dependencies.slice()});return true;},
   clear(){while(entries.length)remove(0);}
  };
 }
 const api={keys,valueLimits,withValues,cleared,active,scopeTargets,renderApplied,previewCache};
 api.init=()=>{
  let layers=[],previewing=0;const all=()=>layers;const cache=previewCache();
  const originalRender=render,makeCanvas=()=>document.createElement('canvas');
  const strip=document.createElement('div');strip.className='effect-layers';strip.setAttribute('aria-label','Các lớp hiệu ứng đã giữ');strip.hidden=true;document.querySelector('.editor-tabs').before(strip);
  const capture=()=>({p:{...P},focus:{...F},sun:{...NK},leak:{...LK}});
  function setState(state){Object.assign(P,{rayNangPho:0,rayMatch:0,rayMatchLook:null,dehaze:0,detail:0,fill:0,rescueLight:0,rescueSharp:0,filmTex:0},window.RayTone?.defaults,window.RayAdjustScope?.defaults,window.RayLightRecovery?.defaults,window.RayFaceAICore?.defaults,window.RayFrameAICore?.defaults,window.RayRimLightCore?.defaults,window.RaySunShaftCore?.defaults,window.RaySunRaysCore?.defaults,window.RayLensBlurCore?.defaults,window.RaySkinTone?.defaults,window.RayRosySkinCore?.defaults,window.RayFilmRescue?.defaults,window.RayPhotoGloss?.defaults,window.RayColorShade?.defaults,state.p);Object.assign(F,state.focus);Object.assign(NK,state.sun);Object.assign(LK,state.leak);}
  // v252: các lớp nằm dưới lớp đang dựng, để Sắc độ (color-shade.js) biết màu phim nào đang ở dưới nó.
  let stacked=[];api.under=[];
  function pass(target,src,state,retouch,decorate){
   const saved=capture(),beautyPeek=BEAUTY.peek,bodyPeek=BODY.peek,index=stacked.indexOf(state),under=api.under;
   try{api.under=index<0?stacked:stacked.slice(0,index);setState(state);window.RayGuard?.ease?.(P);if(!decorate){P.frame='none';P.stamp=false;}if(!retouch)BEAUTY.peek=BODY.peek=true;return originalRender(target,src);}
   finally{api.under=under;setState(saved);BEAUTY.peek=beautyPeek;BODY.peek=bodyPeek;}
  }
  // Read-only insertion-point render: deliberately bypass later composition/UI wrappers.
  api.renderSnapshot=(target,src,snapshot,{retouch=true,decorate=false}={})=>{
   if(!snapshot?.p||!snapshot.focus||!snapshot.sun||!snapshot.leak)throw Error('Thiếu trạng thái ảnh để kiểm tra cứu sáng.');
   const saved=capture(),beautyPeek=BEAUTY.peek,bodyPeek=BODY.peek,stack=Array.isArray(snapshot.layers)?snapshot.layers:[];let base=null;
   const exact=(to,from)=>{for(const key of Object.keys(to))if(!Object.hasOwn(from,key))delete to[key];Object.assign(to,from);};
   const kept=stacked;try{stacked=stack;base=renderApplied(src,stack,(out,input,state,first)=>pass(out,input,state,retouch&&first,false),makeCanvas);pass(target,base||src,snapshot,retouch&&!base,decorate);return target;}
   finally{stacked=kept;if(base)base.width=base.height=0;exact(P,saved.p);exact(F,saved.focus);exact(NK,saved.sun);exact(LK,saved.leak);BEAUTY.peek=beautyPeek;BODY.peek=bodyPeek;}
  };
  function discardCache(){cache.clear();window.RayAdjustScope?.invalidate();}
  api.invalidate=discardCache;
  api.updateScope=()=>{const next=scopeTargets(layers,P.adjustRegionTargets,window.RayAdjustScope.settings(P));if(next===layers)return false;layers=next;discardCache();return true;};
  api.releaseScope=()=>{const pending=(P.adjustRegionTargets||[]).some(id=>layers.some(s=>s.id===id));P.adjustRegionTargets=[];return pending;};
  api.preview=paint=>{previewing++;try{return paint();}finally{previewing--;}};
  function sync(){strip.replaceChildren();strip.hidden=!layers.length;for(let i=0;i<layers.length;i++){const layer=layers[i],raw=window.RayRuntime?.displayName(layer.title)||layer.title||'Điều chỉnh',title=raw==='Tất cả'?'Điều chỉnh':raw,chip=document.createElement('div');chip.className='effect-layer-chip';chip.classList.toggle('muted',layer.enabled===false);const inspect=document.createElement('button');inspect.type='button';inspect.className='effect-layer-inspect';const name=document.createElement('strong'),summary=document.createElement('small');name.textContent=(i+1)+' · '+title;summary.textContent=window.RayLayerInspector?.summary?.(layer)||'Xem thông số';inspect.append(name,summary);inspect.setAttribute('aria-label','Xem thông số lớp '+(i+1)+' · '+title);inspect.title='Xem và sửa các thông số đã lưu trong lớp';inspect.onclick=()=>api.inspect(layer.id);const toggle=document.createElement('button');toggle.type='button';toggle.className='effect-layer-toggle';toggle.textContent=layer.enabled===false?'○':'◉';toggle.setAttribute('aria-label',(layer.enabled===false?'Hiện lớp ':'Ẩn lớp ')+title);toggle.setAttribute('aria-pressed',String(layer.enabled!==false));toggle.onclick=()=>api.toggle(layer.id);const remove=document.createElement('button');remove.type='button';remove.className='effect-layer-remove';remove.textContent='×';remove.setAttribute('aria-label','Xóa lớp '+title);remove.onclick=()=>api.remove(layer.id);chip.append(inspect,toggle,remove);strip.append(chip);}strip.title='Bấm tên để xem và sửa thông số, ◉ để ẩn/hiện, × để bỏ lớp. Hoàn tác để khôi phục.';}
  function edit(id,action,label){if(!source||BEAUTY.busy||BODY_AI.busy||window.RayCompose?.busy||window.RayRemove?.busy)return false;const index=layers.findIndex(s=>s.id===id);if(index<0)return false;window.RaySession?.record();layers=action(layers,index);discardCache();sync();window.RaySession?.showResult(false);queue();window.RaySession?.record(label);return true;}
  api.toggle=id=>edit(id,(all,i)=>all.map((s,k)=>k===i?{...s,enabled:s.enabled===false}:s),'Ẩn / hiện một lớp màu');
  api.inspect=id=>{if(window.RayLayerInspector)return window.RayLayerInspector.open(id);const message='Bảng thông số chưa tải được. Lưu nháp rồi tải lại trang để mở.',host=window.parent!==window?window.parent.BuongToiHost:null;if(host?.toast)host.toast(message,true);else{const notice=document.createElement('div');notice.className='my-creative-notice error';notice.setAttribute('role','status');notice.textContent=message;document.body.append(notice);setTimeout(()=>notice.remove(),7000);}};
  api.remove=id=>edit(id,(all,i)=>all.filter((_,k)=>k!==i),'Bỏ một lớp màu');
  api.setValues=(id,values)=>{const layer=layers.find(s=>s.id===id);if(values?.raySacDo>0&&!(layer?.p.raySacDo>0))values={...values,raySacDoPhim:2};const next=withValues(layers,id,values);return next===layers?false:edit(id,()=>next,'Sửa thông số lớp màu');};
  function retouchKey(){return JSON.stringify({body:BODY.parts,bodyProfiles:window.RayBodyPeople?.capture(),bodyContour:window.RayBodyContour?.capture(),bodyLines:window.RayBodyLines?.capture(),bodyPeek:BODY.peek,beautyPeek:BEAUTY.peek,values:BEAUTY.values,people:BEAUTY.people.map(p=>({id:p.id,values:p.values})),ready:BEAUTY.ready,brows:window.RayBrows?.capture(),makeupLab:window.RayMakeupLab?.signature?.()});}
  render=function(target,src){
   const layers=painted(all()),eased=window.RayGuard?.easing||'';stacked=layers;if(!layers.some(s=>s.enabled!==false))return eased?pass(target,src,capture(),true,true):originalRender(target,src);
   const state=capture();let base,temporary=false;
   if(target===view||previewing){
    // Only what a pass reads: titles and AI Composer recipe metadata never change pixels.
    const key=JSON.stringify(layers.map(s=>s.enabled===false?0:[s.p.rayFaceAI?.version>=3?{...s.p,rayFaceAI:s.p.rayFaceAI.id}:s.p,s.focus,s.sun,s.leak]))+retouchKey()+(window.RayPreviewTexture?.referenceKey||'')+eased;
    const dependencies=[BEAUTY.maps,BEAUTY.faces];base=cache.get(src,key,dependencies);
    if(!base){base=renderApplied(src,layers,pass,makeCanvas);temporary=!cache.put(src,key,base,dependencies);}
   }else{base=renderApplied(src,layers,pass,makeCanvas);temporary=true;}
   try{return pass(target,base,state,false,true);}finally{if(temporary)base.width=base.height=0;}
  };
  api.capture=()=>layers.slice();
  api.restore=value=>{layers=Array.isArray(value)?value.filter(x=>x&&x.p&&x.focus&&x.sun&&x.leak).map((x,i)=>({...x,id:x.id||'legacy-'+i,enabled:x.enabled!==false,p:{...x.p},focus:{...x.focus},sun:{...x.sun},leak:{...x.leak}})):[];discardCache();sync();};
  api.commit=title=>{
   const pending=api.releaseScope();
   if(!active(P)){if(!pending)return false;Object.assign(P,cleared(P));sync();syncControls();queue();return true;}
   const state=capture();state.id=globalThis.crypto?.randomUUID?.()||'layer-'+Date.now().toString(36)+Math.random().toString(36).slice(2);state.enabled=true;state.p.frame='none';state.p.stamp=false;state.title=title||'Hiệu ứng';layers=[...layers,state];Object.assign(P,cleared(P));
   document.querySelectorAll('.roll').forEach(b=>b.classList.toggle('on',b.dataset.preset==='goc'));document.getElementById('activePreset').textContent='Gốc · thêm lớp mới';discardCache();sync();syncControls();queue();return true;
  };
  Object.defineProperty(api,'count',{get:()=>layers.length});
  sync();
 };
 return api;
});
