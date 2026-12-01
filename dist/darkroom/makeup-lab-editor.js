/* RAY shell and state bridge for the supplied Makeup Lab. Original pixels are never replaced. */
(()=>{
 'use strict';
 const core=window.RayMakeupLabCore,make=tag=>document.createElement(tag);
 let current=null,currentSource=null,engine=null,preparing=null,openedSource=null,opening=false,openEpoch=0,pendingCloseEvents=0,resumePreview=null,fallbackSection='makeup',lastAccess='ai';
 const signatures=new WeakMap(),previewIds=new WeakMap();let nextPreviewId=0;
 const previewId=value=>{if(!value||typeof value!=='object')return 0;if(!previewIds.has(value))previewIds.set(value,++nextPreviewId);return previewIds.get(value);};
 const keyOf=value=>{if(!value)return '';if(!signatures.has(value))signatures.set(value,core.signature(value));return signatures.get(value);};
 const dialog=make('dialog');dialog.className='ray-makeup-lab-dialog';dialog.setAttribute('aria-label','Makeup Lab V5.90');
 const frame=make('iframe');frame.title='RAY PHOTO Makeup Lab V5.90';frame.setAttribute('allow','clipboard-write');dialog.append(frame);document.body.append(dialog);
 const status=make('p');status.className='hint ray-makeup-lab-status';status.setAttribute('role','status');
 const entries=[],navigation=make('nav');navigation.id='rayMakeupNavigation';navigation.className='ray-makeup-navigation';navigation.setAttribute('aria-label','Makeup và nhuộm tóc');
 const fullButton=make('button'),hairButton=make('button'),aiButton=make('button'),looksButton=make('button');
 for(const [button,id,key,label]of [[hairButton,'rayKeepHair','hair','Nhuộm tóc'],[aiButton,'rayAccessAIParent','ai','AI tự make'],[looksButton,'rayAccessLooksParent','looks','Các look'],[fullButton,'rayFullMakeup','makeup','Chỉnh tay']]){button.type='button';button.id=id;button.dataset.makeupCategory=key;button.textContent=label;navigation.append(button);}
 // Hàng chọn Nhuộm tóc / AI tự make / Các look / Chỉnh tay luôn đứng đầu bảng; nút nhận diện tóc nằm ngay dưới.
 {const box=document.getElementById('beautyBox');if(box?.prepend)box.prepend(navigation);else document.getElementById('beautySkin').before(navigation);}
 const message=(text,error=false)=>{status.textContent=text;status.classList.toggle('error',error);};
 const notifyError=e=>message(e?.message||'Chưa mở được Makeup. Bấm lại để thử.',true);
 const assets={get roots(){return BEAUTY_ASSETS.roots;},get face(){return BEAUTY_ASSETS.face;},get segment(){return BEAUTY_ASSETS.segment;},get detector(){return window.RAY_MAKEUP_LAB_DETECTOR||(location.protocol==='file:'?'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite':new URL('../vendor/mediapipe/blaze_face_short_range.tflite',document.baseURI).href);}};
 function prepare(){
  if(engine)return Promise.resolve(engine);if(preparing)return preparing;
  preparing=new Promise((resolve,reject)=>{
   let timer;const finish=error=>{clearTimeout(timer);frame.removeEventListener('load',loaded);frame.removeEventListener('error',failed);if(error){preparing=null;reject(error);}else resolve(engine);};
   const loaded=()=>{try{const api=frame.contentWindow?.RayMakeup;if(typeof api?.renderInto!=='function'||typeof api?.capture!=='function')throw Error('Module Makeup chưa tải đủ. Thử tải lại trang.');engine=api;engine.afterPreview=(c,W,H)=>{if(openedSource!==source||BEAUTY.source!==source)return;core.withoutLegacy([...beautySettings(),BEAUTY.values],()=>beautySkinHair(c,W,H));};engine.afterPreviewKey=()=>{if(openedSource!==source||BEAUTY.source!==source)return '';const settings=beautySettings();if(!settings.some(v=>v.hair>.001))return '';return JSON.stringify([settings,BEAUTY.values,previewId(BEAUTY.maps),previewId(BEAUTY.faces),previewId(source)]);};finish();}catch(e){finish(e);}};
   const failed=()=>finish(Error('Chưa tải được Makeup V5.90. Kiểm tra kết nối rồi thử lại.'));
   frame.addEventListener('load',loaded);frame.addEventListener('error',failed);timer=setTimeout(failed,25000);
   if(window.RAY_MAKEUP_LAB_HTML)frame.srcdoc=window.RAY_MAKEUP_LAB_HTML;
   else frame.src=new URL('makeup-lab/index.html?embed=1&ray=1',document.baseURI).href;
  });return preparing;
 }
 function update(){
  const active=!!current&&currentSource===source,category=window.RayBrows?.capture?.()?.category,hair=category?category==='hair':fallbackSection==='hair';
  document.body.dataset.rayMakeupSection=hair?'hair':'makeup';
  document.getElementById('beautySkin').hidden=hair;document.getElementById('beautyHair').hidden=!hair;
  for(const id of ['beautyLip','beautyBlush','beautyBrow','beautySmooth'])document.getElementById(id).hidden=true;
  for(const button of [fullButton,hairButton,aiButton,looksButton]){const active=hair?button===hairButton:button.dataset.makeupCategory===lastAccess;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));button.disabled=opening||BEAUTY.busy||BODY_AI.busy;}
  // Lối vào nhận diện AI luôn hiện rõ ở mục Makeup: Lab tự nhận diện khuôn mặt khi mở ảnh mới.
  for(const {button,remove}of entries){button.disabled=!source||opening||BEAUTY.busy||BODY_AI.busy;button.textContent=active?'Chỉnh tiếp · '+current.faces.length+' khuôn mặt đã nhận diện':'AI · Nhận diện khuôn mặt & trang điểm';remove.hidden=!active;remove.disabled=opening;}
  if(!status.classList.contains('error'))message(active?'Makeup V5.90 đang áp; mở lại để sửa từng lớp và vùng.':'AI nhận diện khuôn mặt rồi trang điểm: da, nền, mắt, mi, mày, môi, má hồng, finish skin. Tóc dùng Nhuộm tóc.');
 }
 function chooseSection(hair){fallbackSection=hair?'hair':'makeup';const old=window.RayBrows?.capture?.();if(old&&window.RayBrows?.restore)window.RayBrows.restore({...old,category:hair?'hair':'skin'});update();}
 function openHair(){chooseSection(true);if(!window.RayBrows?.restore)window.RayBeautyRuntime?.onCategory?.('hair');return true;}
 function openAI(){chooseSection(false);return open(null,'ai');}
 function openLooks(){chooseSection(false);return open(null,'looks');}
 fullButton.onclick=()=>{chooseSection(false);return open(null,'makeup');};hairButton.onclick=openHair;aiButton.onclick=openAI;looksButton.onclick=openLooks;
 function changed(){window.RayLayers?.invalidate();window.RayCompose?.invalidate?.();beautyUI();queue();window.RaySession?.refresh();}
 function holdPreview(){if(!resumePreview){const release=window.RayPreview?.pause?.({refineOnResume:false});if(typeof release==='function')resumePreview=release;}}
 function releasePreview(){const release=resumePreview;resumePreview=null;release?.();}
 function close(){++openEpoch;engine?.cancelEditing?.();if(dialog.open){pendingCloseEvents++;dialog.close();}openedSource=null;opening=false;releasePreview();update();}
 async function open(tab=null,section='ai'){
  if(!source||opening||BEAUTY.busy||BODY_AI.busy||window.RayCompose?.busy||window.RayRemove?.busy)return false;
  const image=source,job=++openEpoch;lastAccess=['ai','looks','makeup'].includes(section)?section:'ai';opening=true;openedSource=image;holdPreview();update();message('Đang mở Makeup V5.90…');
  try{const api=await prepare();if(job!==openEpoch)return false;if(source!==image){close();return false;}window.RaySession?.record();
   // A cancelled editor still has the last canvas pixels. Reveal it only once
   // its next source is actually installed, not while image decoding is pending.
   const reveal=()=>{if(job!==openEpoch||source!==image||openedSource!==image||typeof api.hasImage==='function'&&!api.hasImage())return false;if(!dialog.open)dialog.showModal();return true;};
   const result=await api.openForRay(image,currentSource===image?current:null,{tab,section:lastAccess,onReady:reveal});if(job!==openEpoch)return false;if(source!==image){close();return false;}if(result===false||!reveal())throw Error('Chưa mở được ảnh trong Makeup. Thử mở lại từ ảnh đang chỉnh.');return true;
  }catch(e){if(job===openEpoch){close();notifyError(e);}return false;}finally{if(job===openEpoch){opening=false;update();}}
 }
 function restore(value){
  close();
  current=value||null;currentSource=current?source:null;
  if(current)keyOf(current);update();
 }
 function reset(){close();current=null;currentSource=null;update();}
 function remove(){if(!current)return;window.RaySession?.record();restore(null);changed();window.RaySession?.record('Bỏ Makeup V5.90');}
 for(const [id,tab]of [['beautySkin','finish']]){
  const host=document.getElementById(id),entry=make('div');entry.className='ray-makeup-lab-entry';
  const button=make('button');button.type='button';button.className='btn btn-amber';button.onclick=()=>open();
  const removeButton=make('button');removeButton.type='button';removeButton.className='btn';removeButton.textContent='Bỏ Makeup V5.90';removeButton.onclick=remove;entry.append(button,removeButton);host.prepend(entry);entries.push({button,remove:removeButton});
 }
 document.getElementById('beautySkin').append(status);document.body.classList.add('ray-makeup-v590');
 const oldUI=beautyUI;beautyUI=function(){oldUI();update();};
 const oldReset=document.getElementById('beautyReset').onclick;document.getElementById('beautyReset').onclick=function(e){reset();return oldReset?.call(this,e);};
 const legacy=beautyApply;beautyApply=function(c,W,H){
  if(!current||currentSource!==source||BEAUTY.peek)return legacy(c,W,H);
  return core.render({engine,context:c,width:W,height:H,image:source,document:current,settings:[...beautySettings(),BEAUTY.values],legacy:()=>legacy(c,W,H)});
 };
 window.addEventListener('message',e=>{
  if(e.source!==frame.contentWindow||!dialog.open||openedSource!==source||e.origin!==location.origin)return;
  const d=e.data;if(!d||typeof d!=='object')return;
  if(d.type==='ray-makeup:cancel'){close();return;}
  if(d.type!=='ray-makeup:document'||!d.document)return;
  try{const next=engine.validateDocument(d.document);keyOf(next);window.RaySession?.record();current=next;currentSource=source;close();changed();window.RaySession?.record('Makeup V5.90 · toàn bộ công cụ');if(d.action==='hair')openHair();if(d.save==='image')saveBtn.click();else if(d.save==='draft')window.RaySession?.saveDraft(true);}
  catch(error){notifyError(error);}
 });
 // RAY v133: khi Makeup mở trong trang chủ RAY, ẩn thanh tiêu đề của trang chủ (Makeup có Quay lại và Xong riêng) để ảnh có thêm chỗ.
 {const immersive=on=>{try{if(window.parent!==window)window.parent.document.body.classList.toggle('ray-lab-immersive',!!on);}catch{/* Trang chủ khác nguồn: bỏ qua. */}};
  if(typeof MutationObserver==='function')new MutationObserver(()=>immersive(dialog.open)).observe(dialog,{attributes:true,attributeFilter:['open']});window.addEventListener?.('pagehide',()=>immersive(false));}
 dialog.addEventListener('cancel',()=>close());dialog.addEventListener('close',()=>{if(pendingCloseEvents){pendingCloseEvents--;return;}if(dialog.open)return;++openEpoch;engine?.cancelEditing?.();openedSource=null;opening=false;releasePreview();update();});
 window.RayMakeupLab={assets,prepare,open,openAI,openLooks,openHair,capture:()=>currentSource===source?current:null,restore,reset,signature(value){return keyOf(arguments.length?value:currentSource===source?current:null);},remap(value,W,H,op){if(!value)return null;if(!engine?.remapDocument)throw Error('Chưa sẵn sàng cắt/xoay Makeup. Chờ tải xong rồi thử lại.');return engine.remapDocument(value,W,H,op);}};
 document.querySelector('.editor-tabs [data-tool="beauty"]')?.addEventListener('click',()=>{if(window.RayBrows?.capture?.()?.category!=='hair')void open();});
 update();prepare().catch(()=>{});
})();
