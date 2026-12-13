/* Transactional orchestration only. All pixels are rendered by the existing RAY engines. */
(function(root,factory){
 const api=factory(()=>typeof module==='object'&&module.exports?require('./ai-composer-core.js'):root.RayAIComposerCore,()=>typeof module==='object'&&module.exports?require('./ai-composer-recipes.js'):root.RayAIComposerRecipes);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.RayAIComposerRuntime=api;
})(typeof globalThis!=='undefined'?globalThis:this,(getCore,getRecipes)=>{
 'use strict';
 const clone=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
 function stable(value){
  const sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;
  return JSON.stringify(sort(value));
 }
 function uniqueEffects(plans){
  const seen=new Set();
  return plans.filter(plan=>{
   // Metadata does not affect rendering; retain every component's ordered values.
   const key=stable(plan.components.map(component=>{
    const p={...component.p},seeded=['grain','film','dust','spark','ptex','kinh','gloss','glow'].some(key=>Number(p[key])>.001)||Number(p.leak)>.001&&!p.leakManual||p.frame==='scan';
    if(!seeded)delete p.seed;
    return{enabled:component.enabled!==false,p,focus:component.focus,sun:component.sun,leak:component.leak};
   }));
   if(seen.has(key))return false;seen.add(key);return true;
  });
 }
 function create(host,dependencies={}){
  for(const key of ['getSource','readImage','capture','restore','paint'])if(typeof host?.[key]!=='function')throw Error('Thiếu kết nối AI Composer: '+key);
  const core=dependencies.core||getCore(),recipes=dependencies.recipes||getRecipes();
  const isRecovery=style=>typeof core?.isRecoveryStyle==='function'&&core.isRecoveryStyle(style)===true;
  // Comparisons only read: an optional host.peek() serializes like capture() without copying.
  const view=()=>typeof host.peek==='function'?host.peek():host.capture();
  if(!core||!recipes)throw Error('AI Composer chưa tải đủ mô-đun.');
  let photo=null,geometry=null,base=null,baseKind=null,lastPaint=null,checkpoint=null,checkpointState=null,ticket=0,analysisPromise=null,analysisCache=null,pixelsCache=null,recognitionCache=null,recoveryPromise=null,recoveryCache=null,recoveryKey=null,faceScanAttempted=false,personScanAttempted=false,writing=false,recorded=false;
  const state={style:host.defaultStyle||core.STYLES?.[0]?.id||'auto-beauty',seed:(Number(host.seed)>>>0)||1234,variants:[],selected:0,intensity:100,brightness:0,busy:false,status:'Mở ảnh rồi chọn phong cách để AI phối.',active:false,applied:false,analysis:null,error:null,comparing:false};
  const snapshot=()=>clone(state),emit=()=>{try{host.onChange?.(snapshot());}catch(error){host.onError?.(error);}};
  const currentPlan=()=>state.variants[state.selected]||null;
  const canonicalState=()=>clone(Object.fromEntries(['style','seed','variants','selected','intensity','brightness','analysis','active','applied','comparing'].map(key=>[key,state[key]])));
  const sourceGeometry=image=>image?stable([image.naturalWidth||image.width||0,image.naturalHeight||image.height||0,host.getGeometryRevision?.(image)??null]):null;
  const sessionState=()=>({base:clone(base),baseKind,lastPaint,checkpoint:clone(checkpoint),checkpointState:clone(checkpointState),recorded,comparison:state.comparing?clone(host.capture()):null});
  const restoreSession=s=>{if(s.comparison){writing=true;try{host.restore(clone(s.comparison));}finally{writing=false;}}base=s.base;baseKind=s.baseKind;lastPaint=s.lastPaint;checkpoint=s.checkpoint;checkpointState=s.checkpointState;recorded=s.recorded;};
  function resetForPhoto(next){
   ticket++;photo=next;geometry=sourceGeometry(next);base=baseKind=lastPaint=checkpoint=checkpointState=null;analysisPromise=analysisCache=pixelsCache=recognitionCache=recoveryPromise=recoveryCache=recoveryKey=null;faceScanAttempted=false;personScanAttempted=false;recorded=false;
   Object.assign(state,{variants:[],selected:0,intensity:100,brightness:0,busy:false,active:false,applied:false,analysis:null,error:null,comparing:false,status:next?'Chọn phong cách để AI phân tích ảnh gốc.':'Mở ảnh rồi chọn phong cách để AI phối.'});
  }
  function observeSource(){const next=host.getSource();if(next!==photo||geometry!==sourceGeometry(next)){resetForPhoto(next);return false;}return true;}
  function releaseExternal(note){
   ticket++;base=baseKind=lastPaint=checkpoint=checkpointState=null;recoveryPromise=recoveryCache=recoveryKey=null;recorded=false;
   Object.assign(state,{variants:[],selected:0,busy:false,active:false,applied:false,comparing:false,error:null,status:typeof note==='string'&&note?note:'Đã giữ chỉnh sửa bên ngoài Composer. Bấm phối lại để bắt đầu từ trạng thái hiện tại.'});emit();
  }
  function ownership(){
   if(writing||!base||lastPaint===null)return true;
   if(stable(view())===lastPaint)return true;
   releaseExternal();return false;
  }
  function available({begin=false}={}){
   observeSource();
   if(host.transient?.())return false;
   if(!photo){state.error='Mở một ảnh trước khi dùng AI Composer.';state.status=state.error;emit();return false;}
   if(!ownership())return false;
   if(host.busy?.()){state.status='Đợi bước chỉnh ảnh đang xử lý xong rồi dùng AI Composer.';emit();return false;}
   if(begin&&!base){base=clone(host.capture());baseKind='legacy';lastPaint=stable(base);checkpoint=clone(base);checkpointState=null;recorded=false;}
   return true;
  }
  function still(job,image){return job===ticket&&image===photo&&image===host.getSource()&&geometry===sourceGeometry(image);}
  function guard(job,image){
   if(!still(job,image)){if(image!==host.getSource()||geometry!==sourceGeometry(image)){observeSource();emit();}return false;}
   return ownership();
  }
  function write(action){
   const before=clone(host.capture());writing=true;
   try{action();lastPaint=stable(view());}
   catch(error){if(photo===host.getSource()){host.restore(before);lastPaint=stable(view());}throw error;}
   finally{writing=false;}
  }
  function noteBefore(){if(!recorded){host.record?.('Trước AI Composer');recorded=true;}}
  function paint({keepApplied=false}={}){
   const plan=currentPlan();if(!plan||!base)return false;
   noteBefore();const scaled=isRecovery(plan.style)?core.scale(plan,state.intensity,state.brightness):core.scale(plan,state.intensity),components=scaled.components||[];
   write(()=>{if(state.intensity===0||!components.some(c=>c.enabled!==false))host.restore(clone(base));else host.paint(clone(base),clone(components),clone(scaled));});
   state.active=true;state.comparing=false;if(!keepApplied)state.applied=false;return true;
  }
  function readyStatus(prefix='Đã phối ảnh'){
   if(isRecovery(currentPlan()?.style)&&!currentPlan().components.some(c=>c.enabled!==false))return 'Ảnh chưa cần hoặc chưa đủ dữ liệu để áp dụng cứu sáng tự động. Có thể chỉnh độ sáng hoặc khoanh vùng.';
   return prefix+(state.analysis?.recognition==='estimated'?' · vùng xử lý đang được ước lượng từ ảnh.':' · có thể chỉnh từng thành phần.');
  }
  const needsPersonRefinement=a=>typeof core.needsPersonRefinement==='function'?!!core.needsPersonRefinement(a):(a.recovery?.faces||[]).some(f=>f.confidence>.7&&f.mean<.22&&f.p90<.4&&Number(a.backgroundBrightness)-f.mean>.10);
  async function analyzePhoto(image,job,needFaces=false){
   const requestFaces=needFaces&&!faceScanAttempted;
   if(analysisCache&&!requestFaces)return analysisCache;
   if(analysisPromise&&requestFaces){const pending=analysisPromise,result=await pending;if(!still(job,image)||faceScanAttempted)return result;if(analysisPromise!==pending)return analyzePhoto(image,job,needFaces);analysisPromise=analysisCache=null;}
   if(analysisCache)return analysisCache;
   if(!analysisPromise)analysisPromise=(async()=>{
    const pixels=await host.readImage(image);if(!pixels?.data||!pixels.width||!pixels.height)throw Error('Chưa đọc được ảnh gốc để phân tích.');
    if(image===photo&&image===host.getSource())pixelsCache=pixels;
    let recognition=null,estimated=false;
    try{recognition=await host.getExistingRecognition?.(image);if(recognition?.source&&recognition.source!==image)recognition=null;}catch{}
    if(recognition?.faces?.length&&image===photo&&image===host.getSource())faceScanAttempted=true;
    if(!recognition?.maps&&!recognition?.faces?.length||needFaces&&!recognition?.faces?.length&&!faceScanAttempted){
     if(image===photo&&image===host.getSource())faceScanAttempted=true;
     try{const fresh=await host.recognize?.(image,message=>{if(still(job,image)){state.status=String(message||'Đang nhận diện vùng ảnh…');emit();}});if(fresh)recognition={...recognition,...fresh,maps:fresh.maps||recognition?.maps,faces:fresh.faces?.length?fresh.faces:recognition?.faces||[]};}catch{estimated=!recognition?.maps&&!recognition?.faces?.length;}
    }
    if(!recognition?.maps&&!recognition?.faces?.length)estimated=true;
    let result=core.analyze(pixels.data,pixels.width,pixels.height,{...(recognition||{}),...(pixels.detail?{detail:pixels.detail}:{}),lightRecovery:true});
    // A deeply underlit person may share a fuzzy semantic mask with a railing.
    // Refine once on the same original pixels; a failure keeps useful recognition.
    if(typeof host.refineRecognition==='function'&&!personScanAttempted&&needsPersonRefinement(result)&&image===photo&&image===host.getSource()&&state.busy){
     personScanAttempted=true;
     try{
      const fresh=await host.refineRecognition(image,recognition,result,message=>{if(image===photo&&image===host.getSource()&&state.busy){state.status=String(message||'Đang khoanh rõ người trong bóng…');emit();}});
      if(fresh&&fresh!==recognition&&(!fresh.source||fresh.source===image)&&image===photo&&image===host.getSource()&&state.busy){recognition=fresh;result=core.analyze(pixels.data,pixels.width,pixels.height,{...recognition,...(pixels.detail?{detail:pixels.detail}:{}),lightRecovery:true});}
     }catch{/* Optional person refinement must not discard the original skin/face result. */}
    }
    if(estimated&&result.recognition!=='face'&&result.recognition!=='ai')result.recognition='estimated';
    if(image===photo&&image===host.getSource()){analysisCache=result;recognitionCache=recognition;}
    return result;
   })().catch(error=>{if(image===photo)analysisPromise=null;throw error;});
   return analysisPromise;
  }
  async function analyzeRecovery(image,job){
   const key=stable([geometry,base,2]);if(recoveryKey===key&&recoveryCache)return recoveryCache;
   if(recoveryKey===key&&recoveryPromise)return recoveryPromise;
   recoveryKey=key;recoveryCache=null;const inputBase=clone(base),sameInput=()=>image===photo&&image===host.getSource()&&geometry===sourceGeometry(image)&&recoveryKey===key;
   const pending=(async()=>{
    await analyzePhoto(image,job,true);if(!sameInput())return null;
    const pixels=typeof host.readWorkingImage==='function'?await host.readWorkingImage(image,inputBase,recognitionCache):pixelsCache;if(!sameInput())return null;
    if(!pixels?.data||!pixels.width||!pixels.height)throw Error('Chưa đọc được ảnh đang chỉnh để cứu sáng.');
    const recognition=Object.hasOwn(pixels,'recognition')?pixels.recognition:recognitionCache;
    // v179: the working image is small; the focus measure keeps the source photo's probe (blur is the source's own).
    const probe=pixels.detail?.probe||pixelsCache?.detail?.probe,detail=pixels.detail?{...pixels.detail,...(probe?{probe}:{})}:null;
    const result=core.analyze(pixels.data,pixels.width,pixels.height,{...(recognition||{}),...(detail?{detail}:{}),lightRecovery:true});
    if(sameInput())recoveryCache=result;return result;
   })();recoveryPromise=pending;
   try{return await pending;}finally{if(recoveryPromise===pending)recoveryPromise=null;}
  }
  function beginKind(style,{recipe,replaceGroup}={}){
   const kind=isRecovery(style)?'recovery-v2':'legacy';if(base&&baseKind===kind&&!replaceGroup)return;
   if(state.comparing&&base&&currentPlan())paint({keepApplied:true});
   const before=clone(host.capture()),prepared=kind==='recovery-v2'&&typeof host.recoveryBase==='function'?host.recoveryBase(clone(before),{replaceGroup,recipe:clone(recipe),entering:baseKind!==kind}):before;
   if(!prepared||typeof prepared!=='object')throw Error('Chưa tạo được trạng thái trước cứu sáng.');
   base=clone(prepared);baseKind=kind;lastPaint=stable(before);checkpoint=clone(before);checkpointState=null;recorded=false;
   state.intensity=100;state.brightness=0;
  }
  async function checkRecovery(plan,analysis,image,job){
   if(typeof host.checkRecovery!=='function')return{plan,status:''};let current=plan,status='';
   for(let iteration=0;iteration<2;iteration++){
    const result=await host.checkRecovery(clone(current),clone(base),clone(analysis),{iteration,isCurrent:()=>still(job,image)});if(!guard(job,image))return null;
    if(result?.status){state.status=status=String(result.status);emit();}
    if(!result?.plan)break;
    const next=checked(result.plan);if(stable(next)===stable(current))break;current=next;
   }
   return{plan:current,status};
  }
  function fail(error,job,image){
   if(!still(job,image)){if(image!==host.getSource()||geometry!==sourceGeometry(image)){observeSource();emit();}return false;}
   state.busy=false;state.error=String(error?.message||error||'Chưa phối được ảnh.');state.status=state.error;emit();return false;
  }
  async function compose(style=state.style){
   if(!available())return false;
   const image=photo,job=++ticket,prior=canonicalState(),session=sessionState(),recovery=isRecovery(style);Object.assign(state,{busy:true,error:null,status:'Đang phân tích ảnh gốc và phối phương án…'});emit();
   try{
    beginKind(style);
    // Every AI style can fill an underlit person; missing faces are scanned once per photo.
    const analysis=recovery?await analyzeRecovery(image,job):await analyzePhoto(image,job,true);if(!guard(job,image))return false;
    const seed=(state.seed+1)>>>0,count=recovery?1:Math.max(3,Math.min(5,Math.round(Number(host.variantCount)||4))),generated=core.generate(analysis,{style,seed,count,presets:host.presets?.()||[]});
    if(!Array.isArray(generated)||(recovery?generated.length!==1:generated.length<3||generated.length>5))throw Error('AI chưa tạo đủ phương án phối ảnh.');
    let reviewStatus='';if(recovery){const reviewed=await checkRecovery(generated[0],analysis,image,job);if(!guard(job,image)||!reviewed?.plan)return false;generated[0]=reviewed.plan;reviewStatus=reviewed.status;}
    const variants=uniqueEffects(generated);
    Object.assign(state,{style,seed,variants:clone(variants),selected:0,analysis:clone(analysis)});
    paint();state.busy=false;state.status=recovery&&currentPlan().components.some(c=>c.enabled!==false)?reviewStatus||readyStatus():readyStatus();emit();return true;
   }catch(error){if(still(job,image)){Object.assign(state,prior);restoreSession(session);}return fail(error,job,image);}
  }
  function edit(action){
   if(!available()||state.busy||!currentPlan())return false;
   const before={variants:clone(state.variants),selected:state.selected,intensity:state.intensity,brightness:state.brightness};
   try{action();paint();state.error=null;state.status=readyStatus('Đã cập nhật phối ảnh');emit();return true;}
   catch(error){Object.assign(state,before);state.error=String(error.message||error);state.status=state.error;emit();return false;}
  }
  function select(index){
   index=Number(index);if(!Number.isInteger(index)||index<0||index>=state.variants.length)return false;
   return edit(()=>{state.selected=index;});
  }
  function setIntensity(value){
   value=Number(value);if(!Number.isFinite(value))return false;value=Math.max(0,Math.min(100,value));
   return edit(()=>{state.intensity=value;});
  }
  function setBrightness(value){
   value=Number(value);if(!Number.isFinite(value)||!isRecovery(currentPlan()?.style))return false;
   value=Math.max(-100,Math.min(100,value));return edit(()=>{state.brightness=value;});
  }
  function setControls(patch){
   if(!patch||typeof patch!=='object'||Array.isArray(patch)||!Object.keys(patch).length||Object.keys(patch).some(key=>!['intensity','brightness'].includes(key)))return false;
   const next={};for(const [key,value]of Object.entries(patch)){if(typeof value!=='number'||!Number.isFinite(value)||key==='brightness'&&!isRecovery(currentPlan()?.style))return false;next[key]=Math.max(key==='brightness'?-100:0,Math.min(100,value));}
   return edit(()=>Object.assign(state,next));
  }
  function checked(plan){
   if(!plan.components.length)return plan;
   const recipe=recipes.create(plan,{name:plan.title||'AI Composer',intensity:state.intensity,brightness:state.brightness});
   return {...plan,components:clone(recipe.components)};
  }
  function setComponent(id,patch){
   if(!patch||typeof patch!=='object'||Array.isArray(patch))return false;
   const allowed=['p','focus','sun','leak','enabled','title','reason','targetIntent','mix'];if(Object.keys(patch).some(k=>!allowed.includes(k)))return false;
   if(!currentPlan()?.components.some(c=>c.id===id))return false;
   return edit(()=>{
    const plan=clone(currentPlan());plan.components=plan.components.map(component=>{
     if(component.id!==id)return component;const out={...component,...clone(patch)};
     for(const key of ['p','focus','sun','leak'])if(patch[key])out[key]={...component[key],...clone(patch[key])};
     return out;
    });state.variants[state.selected]=checked(plan);
   });
  }
  function setMix(id,patch){
   if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(key=>!['strength','sourceIndex','weight'].includes(key))||!Object.keys(patch).length)return false;
   const current=currentPlan()?.components.find(c=>c.id===id);if(!current?.mix||typeof core.mixParameters!=='function')return false;
   if(Object.hasOwn(patch,'strength')&&(typeof patch.strength!=='number'||!Number.isFinite(patch.strength)||patch.strength<0||patch.strength>1))return false;
   const hasSource=Object.hasOwn(patch,'sourceIndex'),hasWeight=Object.hasOwn(patch,'weight');
   if(hasSource!==hasWeight||hasSource&&(!Number.isInteger(patch.sourceIndex)||patch.sourceIndex<0||patch.sourceIndex>=current.mix.sources.length||typeof patch.weight!=='number'||!Number.isFinite(patch.weight)||patch.weight<0||patch.weight>1))return false;
   const mix=clone(current.mix);if(Object.hasOwn(patch,'strength'))mix.strength=patch.strength;if(hasSource)mix.sources[patch.sourceIndex].weight=patch.weight;
   const before=core.mixParameters(current.mix),after=core.mixParameters(mix),p={};
   for(const key of ['temp','tint','split','contrast','sat','lift']){const [min,max]=recipes.limits[key];p[key]=+Math.max(min,Math.min(max,(Number(current.p[key])||0)+(after[key]||0)-(before[key]||0))).toFixed(6);}
   return setComponent(id,{mix,p});
  }
  function toggle(id){const component=currentPlan()?.components.find(c=>c.id===id);return component?setComponent(id,{enabled:component.enabled===false}):false;}
  function remove(id){if(!currentPlan()?.components.some(c=>c.id===id))return false;return edit(()=>{const plan=clone(currentPlan());plan.components=plan.components.filter(c=>c.id!==id);state.variants[state.selected]=checked(plan);});}
  function compare(on){
   if(!available()||state.busy||!base||!currentPlan())return false;
   try{if(on)write(()=>host.restore(clone(base)));else paint({keepApplied:true});state.comparing=!!on;emit();return true;}
   catch(error){state.error=String(error.message||error);state.status=state.error;emit();return false;}
  }
  function apply(){
   if(!available()||state.busy||!currentPlan())return false;
   try{
    if(state.comparing)paint({keepApplied:true});host.record?.('Áp dụng AI Composer');
    checkpoint=clone(host.capture());checkpointState={style:state.style,seed:state.seed,variants:clone(state.variants),selected:state.selected,intensity:state.intensity,brightness:state.brightness,analysis:clone(state.analysis)};
    lastPaint=stable(checkpoint);state.applied=true;state.active=true;state.status='Đã áp dụng AI Composer. Vẫn có thể chỉnh hoặc phối lại.';emit();return true;
   }catch(error){state.error=String(error.message||error);state.status=state.error;emit();return false;}
  }
  function cancel(){
   if(!observeSource()){emit();return false;}if(!ownership())return false;
   ticket++;state.busy=false;recoveryPromise=recoveryKey=null;
   if(!base){emit();return false;}
   try{
    write(()=>host.restore(clone(checkpoint||base)));
    if(checkpointState){Object.assign(state,clone(checkpointState),{active:true,applied:true,comparing:false,error:null,status:'Đã trở lại công thức AI đã áp dụng.'});}
    else{Object.assign(state,{variants:[],selected:0,active:false,applied:false,comparing:false,error:null,status:'Đã trở lại trước khi phối AI.'});base=baseKind=lastPaint=checkpoint=checkpointState=null;recorded=false;}
    emit();return true;
   }catch(error){state.error=String(error.message||error);state.status=state.error;emit();return false;}
  }
  function recipe(name){
   if(!available()||!currentPlan()?.components.length)throw Error('Chưa có công thức AI để lưu.');
   return recipes.create(clone(currentPlan()),{name:name||currentPlan().title||'AI Composer',intensity:state.intensity,brightness:state.brightness});
  }
  async function loadRecipe(input,{adapt=true,recoveryGroup}={}){
   const saved=recipes.validate(input);if(!available())return false;
   const image=photo,job=++ticket,prior=canonicalState(),session=sessionState(),recovery=isRecovery(saved.style);Object.assign(state,{busy:true,error:null,status:adapt?'Đang thích ứng công thức với ảnh gốc…':'Đang mở công thức AI…'});emit();
   try{
    beginKind(saved.style,{recipe:saved,replaceGroup:recoveryGroup});
    const analysis=adapt?(recovery?await analyzeRecovery(image,job):await analyzePhoto(image,job,true)):state.analysis;if(!guard(job,image))return false;
    const plan=adapt?{...core.adapt(saved,analysis,{presets:host.presets?.()||[],seed:saved.seed}),title:saved.name}:{version:1,id:recovery&&recoveryGroup?recoveryGroup:'saved-'+saved.seed,style:saved.style,seed:saved.seed,title:saved.name,basePreset:clone(saved.basePreset),analysis:clone(saved.analysis||{}),components:clone(saved.components)};
    const amount=Number(saved.intensity);
    Object.assign(state,{style:saved.style,seed:saved.seed,variants:[clone(plan)],selected:0,intensity:Number.isFinite(amount)?Math.max(0,Math.min(100,amount)):100,brightness:recovery?saved.brightness||0:0,analysis:clone(analysis||saved.analysis||{})});
    paint();state.busy=false;state.status=readyStatus(adapt?'Đã thích ứng công thức':'Đã mở công thức');emit();return true;
   }catch(error){if(still(job,image)){Object.assign(state,prior);restoreSession(session);}return fail(error,job,image);}
  }
  // v176: a tool that adds its own layer on top (Làm nét mặt AI) calls sync with a note, so the next style tap composes
  // at once from the new state instead of only releasing the old recipe.
  function sync(note){const same=observeSource();if(!same){emit();return false;}if(note===undefined)return ownership();if(writing||!base||lastPaint===null||stable(view())===lastPaint)return true;releaseExternal(note);return false;}
  return{get state(){return snapshot();},snapshot,compose,reroll:()=>compose(state.style),select,setIntensity,setBrightness,setControls,setComponent,setMix,toggle,remove,compare,apply,cancel,recipe,loadRecipe,sync};
 }
 return{create};
});
