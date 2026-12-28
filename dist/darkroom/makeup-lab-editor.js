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
 // v190 · bản Gọn màu: Nhuộm tóc có tab riêng của RAY; Makeup chỉ giữ chi tiết gương mặt (AI tự make / Các look / Chỉnh tay).
 const curated=window.RAY_FILTER_SET==='curated',detailChips=[];let resetButton=null;
 for(const [button,id,key,label]of [[hairButton,'rayKeepHair','hair','Nhuộm tóc'],[aiButton,'rayAccessAIParent','ai','AI tự make'],[looksButton,'rayAccessLooksParent','looks','Các look'],[fullButton,'rayFullMakeup','makeup','Chỉnh tay']]){button.type='button';button.id=id;button.dataset.makeupCategory=key;button.textContent=label;if(!(curated&&key==='hair'))navigation.append(button);}
 // Hàng chọn Nhuộm tóc / AI tự make / Các look / Chỉnh tay luôn đứng đầu bảng; nút nhận diện tóc nằm ngay dưới.
 {const box=document.getElementById('beautyBox');if(box?.prepend)box.prepend(navigation);else document.getElementById('beautySkin').before(navigation);}
 const message=(text,error=false)=>{status.textContent=text;status.classList.toggle('error',error);};
 const notifyError=e=>message(e?.message||'Chưa mở được Makeup. Bấm lại để thử.',true);
 const assets={get roots(){return BEAUTY_ASSETS.roots;},get face(){return BEAUTY_ASSETS.face;},get segment(){return BEAUTY_ASSETS.segment;},get detector(){return window.RAY_MAKEUP_LAB_DETECTOR||(location.protocol==='file:'?'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite':new URL('../vendor/mediapipe/blaze_face_short_range.tflite',document.baseURI).href);}};
 // RAY v137: Makeup hiện ảnh như đang thấy trong RAY (màu, bộ lọc, lớp hiệu ứng, nhuộm tóc), không phải ảnh gốc.
 // Ảnh cuối vẫn dựng như cũ: makeup vẽ trên ảnh gốc rồi mới phủ màu. Khung xem của Lab = ảnh đã chỉnh + phần makeup
 // đổi so với ảnh gốc × độ dốc của chuỗi hiệu ứng tại từng điểm (đo bằng một lượt dựng thứ hai từ ảnh gốc dịch ±40 mức).
 // Chỗ không có makeup hiện đúng ảnh đã chỉnh.
 // v239: Bóng loáng cả ảnh (P.photoGloss) phủ sau cùng, trên cả makeup lẫn màu, nên khung Lab cũng phủ sau cùng và kéo là thấy ngay.
 const gloss=window.RayPhotoGloss||null;let glossBefore=null;
 const look={ref:null,slope:null,key:'',ready:false,version:0,job:0,sizes:new Map()};
 function lookKey(){try{return JSON.stringify([previewId(source),{...P,photoGloss:0},F,NK,LK,(window.RayLayers?.capture?.()||[]).map(l=>[l.enabled!==false,l.p,l.focus,l.sun,l.leak]),BEAUTY.values,beautySettings(),BEAUTY.people?.map(p=>[p.id,p.values]),BEAUTY.source===source,previewId(BEAUTY.maps)]);}catch{return 'x'+Math.random();}}
 function dropLook(){look.ready=false;look.key='';for(const c of [look.ref,look.slope])if(c)c.width=c.height=0;look.ref=look.slope=null;look.sizes.clear();}
 function plainPixels(W,H,beauty){
  // Giống hệt cách Lab dựng khung: vẽ ảnh gốc (mặc định của canvas), rồi phần da/tóc RAY nếu có.
  const c=make('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});
  try{g.drawImage(source,0,0,W,H);if(beauty)core.withoutLegacy([...beautySettings(),BEAUTY.values],()=>beautySkinHair(g,W,H));return g.getImageData(0,0,W,H).data;}finally{c.width=c.height=0;}
 }
 function scaled(canvas,W,H){const c=make('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});try{g.imageSmoothingQuality='high';g.drawImage(canvas,0,0,W,H);return g.getImageData(0,0,W,H).data;}finally{c.width=c.height=0;}}
 function lookPixels(W,H,beauty){
  const key=W+'x'+H+':'+(beauty?1:0);let entry=look.sizes.get(key);if(entry)return entry;
  entry={edited:scaled(look.ref,W,H),slope:look.slope?scaled(look.slope,W,H):null,plain:plainPixels(W,H,beauty)};
  while(look.sizes.size>=3)look.sizes.delete(look.sizes.keys().next().value);look.sizes.set(key,entry);return entry;
 }
 function applyLook(c,W,H,beauty){
  if(!look.ready||!look.ref||!(W>0&&H>0))return;
  const {edited,slope,plain}=lookPixels(W,H,beauty),image=c.getImageData(0,0,W,H);
  core.applyLook(image.data,edited,plain,slope);c.putImageData(image,0,0);
 }
 // Ảnh như trong RAY, chưa có makeup Lab và không chỉnh dáng (chỉnh dáng đổi hình mặt, makeup sẽ lệch); không khung/ngày.
 function renderEdited(input){
  const out=make('canvas'),frameKind=P.frame,stamp=P.stamp,keep=current,peek=BODY.peek,shine=P.photoGloss;
  try{P.frame='none';P.stamp=false;P.photoGloss=0;current=null;BODY.peek=true;render(out,input);}
  finally{P.frame=frameKind;P.stamp=stamp;P.photoGloss=shine;current=keep;BODY.peek=peek;}
  if(out.width!==input.width||out.height!==input.height){out.width=out.height=0;return null;}
  return out;
 }
 function applyGloss(c,W,H){
  if(!gloss?.active(P)||!(W>3&&H>3))return;const scope=window.RayAdjustScope,before=scope?.scoped?.(P)?c.getImageData(0,0,W,H):null;
  if(!gloss.applyToContext(c,W,H,P)||!before)return;
  // Đang chỉnh Trong vùng / Ngoài vùng: bóng loáng cũng chỉ hiện ở phần đó, như khi dựng ảnh trong RAY.
  const after=c.getImageData(0,0,W,H);scope.blendPixels(before.data,after.data,W,H,scope.weight(P,W,H));c.putImageData(after,0,0);
 }
 const pause=()=>new Promise(resolve=>setTimeout(resolve,60));
 const sized=(edge)=>{const W0=source.naturalWidth||source.width,H0=source.naturalHeight||source.height,k=Math.min(1,edge/Math.max(W0,H0));return{W:Math.max(1,Math.round(W0*k)),H:Math.max(1,Math.round(H0*k))};};
 function drawn(W,H){const c=make('canvas');c.width=W;c.height=H;c.getContext('2d',{willReadFrequently:true}).drawImage(source,0,0,W,H);return c;}
 // Bước 1 (ngay khi mở): ảnh đã chỉnh ở cỡ khung xem; makeup cộng thẳng (độ dốc 1) cho tới khi đo xong độ dốc.
 async function prepareLook(job){
  const key=lookKey();if(look.ref&&look.key===key){look.ready=true;engine?.refreshPreview?.();return;}
  dropLook();const id=++look.job,alive=()=>id===look.job&&job===openEpoch&&openedSource===source;
  await pause();if(!alive())return;
  const {W,H}=sized(1280),base=drawn(W,H);let edited=null; // v143: khung Lab trên điện thoại tới 1280 px
  try{
   edited=renderEdited(base);if(!edited||!alive())return;
   const plain=base.getContext('2d').getImageData(0,0,W,H).data,e=edited.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data;let changed=false;for(let i=0;i<plain.length;i++)if(Math.abs(plain[i]-e[i])>2){changed=true;break;}
   if(!changed){look.key=key;return;} // Chưa chỉnh gì: khung Lab như cũ.
   look.ref=edited;edited=null;look.key=key;look.ready=true;look.version++;look.sizes.clear();engine?.refreshPreview?.();
  }catch(error){console.warn('Makeup: chưa dựng được ảnh đã chỉnh để xem',error);}
  finally{base.width=base.height=0;if(edited)edited.width=edited.height=0;}
 }
 // Bước 2 (sau khi Lab nhận diện xong): độ dốc của chuỗi hiệu ứng, đo ở 480 px từ ảnh gốc và ảnh gốc dịch ±40 mức.
 async function refineLook(job){
  for(let k=0;k<100&&!look.ready&&job===openEpoch;k++)await pause();
  if(!look.ready||look.slope||job!==openEpoch||openedSource!==source)return;
  const id=look.job,key=look.key,alive=()=>id===look.job&&key===look.key&&job===openEpoch&&openedSource===source;
  const {W,H}=sized(480),base=drawn(W,H),g=base.getContext('2d',{willReadFrequently:true});let flat=null,moved=null;
  try{
   await pause();if(!alive())return;flat=renderEdited(base);if(!flat||!alive())return;
   const plain=g.getImageData(0,0,W,H).data;g.putImageData(new ImageData(core.lookShift(plain),W,H),0,0);await pause();if(!alive())return;moved=renderEdited(base);if(!moved||!alive())return;
   const e=flat.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data,m=moved.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data;
   const S=make('canvas');S.width=W;S.height=H;S.getContext('2d').putImageData(new ImageData(core.lookSmooth(core.lookSlope(plain,e,m),W,H),W,H),0,0);look.slope=S;look.version++;look.sizes.clear();engine?.refreshPreview?.();
  }catch(error){console.warn('Makeup: chưa đo được độ dốc màu',error);}
  finally{base.width=base.height=0;for(const c of [flat,moved])if(c)c.width=c.height=0;}
 }
 function prepare(){
  if(engine)return Promise.resolve(engine);if(preparing)return preparing;
  preparing=new Promise((resolve,reject)=>{
   let timer;const finish=error=>{clearTimeout(timer);frame.removeEventListener('load',loaded);frame.removeEventListener('error',failed);if(error){preparing=null;reject(error);}else resolve(engine);};
   const loaded=()=>{try{const api=frame.contentWindow?.RayMakeup;if(typeof api?.renderInto!=='function'||typeof api?.capture!=='function')throw Error('Module Makeup chưa tải đủ. Thử tải lại trang.');engine=api;engine.afterPreview=(c,W,H)=>{if(openedSource!==source)return;const beauty=BEAUTY.source===source;if(beauty)core.withoutLegacy([...beautySettings(),BEAUTY.values],()=>beautySkinHair(c,W,H));applyLook(c,W,H,beauty);applyGloss(c,W,H);};if(gloss)engine.connectPhotoGloss?.({get:()=>gloss.amountOf(P),set:v=>{P.photoGloss=Math.max(0,Math.min(1,Number(v)||0));}});engine.afterPreviewKey=()=>{if(openedSource!==source)return '';const parts=[];if(BEAUTY.source===source){const settings=beautySettings();if(settings.some(v=>v.hair>.001||v.hairVolume>.001||v.hairCurl>.001||v.hairStraight>.001||v.hairExtend>.001))parts.push(settings,BEAUTY.values,previewId(BEAUTY.maps),previewId(BEAUTY.faces),previewId(source));}if(look.ready)parts.push('look',look.version);if(gloss?.active(P))parts.push('bong',gloss.amountOf(P),P.adjustRegion);return parts.length?JSON.stringify(parts):'';};engine.comparePreview=()=>openedSource===source&&look.ready?look.ref:null;finish();}catch(e){finish(e);}};
   const failed=()=>finish(Error('Chưa tải được Makeup V5.90. Kiểm tra kết nối rồi thử lại.'));
   frame.addEventListener('load',loaded);frame.addEventListener('error',failed);timer=setTimeout(failed,25000);
   if(window.RAY_MAKEUP_LAB_HTML)frame.srcdoc=window.RAY_MAKEUP_LAB_HTML;
   else frame.src=new URL('makeup-lab/index.html?embed=1&ray=1',document.baseURI).href;
  });return preparing;
 }
 function update(){
  const active=!!current&&currentSource===source,category=window.RayBrows?.capture?.()?.category,hair=curated?document.body.dataset.editorTool==='hair':category?category==='hair':fallbackSection==='hair';
  document.body.dataset.rayMakeupSection=hair?'hair':'makeup';
  document.getElementById('beautySkin').hidden=hair;document.getElementById('beautyHair').hidden=!hair;
  for(const id of ['beautyLip','beautyBlush','beautyBrow','beautySmooth'])document.getElementById(id).hidden=true;
  for(const button of [fullButton,hairButton,aiButton,looksButton]){const active=hair?button===hairButton:button.dataset.makeupCategory===lastAccess;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));button.disabled=opening||BEAUTY.busy||BODY_AI.busy;}
  // Lối vào nhận diện AI luôn hiện rõ ở mục Makeup: Lab tự nhận diện khuôn mặt khi mở ảnh mới.
  for(const {button,remove}of entries){button.disabled=!source||opening||BEAUTY.busy||BODY_AI.busy;button.textContent=active?'Chỉnh tiếp · '+current.faces.length+' khuôn mặt đã nhận diện':'AI · Nhận diện khuôn mặt & trang điểm';remove.hidden=!active;remove.disabled=opening;}
  for(const chip of detailChips)chip.disabled=!source||opening||BEAUTY.busy||BODY_AI.busy;
  if(resetButton)resetButton.textContent=curated&&hair?'Xóa nhuộm tóc':'Xóa làm đẹp';
  if(!status.classList.contains('error'))message(active?'Makeup V5.90 đang áp; mở lại để sửa từng lớp và vùng.':curated?'AI nhận diện khuôn mặt rồi trang điểm. Chạm một ô bên dưới để vào thẳng từng chi tiết gương mặt.':'AI nhận diện khuôn mặt rồi trang điểm: da, nền, mắt, mi, mày, môi, má hồng, finish skin. Tóc dùng Nhuộm tóc.');
 }
 function chooseSection(hair){fallbackSection=hair?'hair':'makeup';const old=window.RayBrows?.capture?.();if(old&&window.RayBrows?.restore)window.RayBrows.restore({...old,category:hair?'hair':'skin'});update();}
 function openHair(){chooseSection(true);if(!window.RayBrows?.restore)window.RayBeautyRuntime?.onCategory?.('hair');return true;}
 function openAI(){chooseSection(false);return open(null,'ai');}
 function openLooks(){chooseSection(false);return open(null,'looks');}
 fullButton.onclick=()=>{chooseSection(false);return open(null,'makeup');};hairButton.onclick=openHair;aiButton.onclick=openAI;looksButton.onclick=openLooks;
 function changed(){window.RayLayers?.invalidate();window.RayCompose?.invalidate?.();beautyUI();queue();window.RaySession?.refresh();}
 function holdPreview(){if(!resumePreview){const release=window.RayPreview?.pause?.({refineOnResume:false});if(typeof release==='function')resumePreview=release;}}
 function releasePreview(){const release=resumePreview;resumePreview=null;release?.();}
 // Quay lại (không bấm Xong) trả mức bóng loáng cả ảnh như lúc mở, giống makeup.
 function dropGloss(){if(glossBefore===null)return;const before=glossBefore;glossBefore=null;if(openedSource!==source||gloss.amountOf(P)===before)return;P.photoGloss=before;syncControls();changed();}
 // v249: trả bộ nhớ của Makeup khi khung đã đóng (ngay trước khi lưu ảnh, hoặc 12 giây sau khi đóng nếu không mở lại).
 let restTimer=0;
 function release(options){if(dialog.open||opening)return false;clearTimeout(restTimer);restTimer=0;try{return engine?.releaseMemory?.(options)===true;}catch{return false;}}
 function restLater(){clearTimeout(restTimer);if(engine)restTimer=setTimeout(release,12000);}
 function close(){dropGloss();++openEpoch;engine?.cancelEditing?.();if(dialog.open){pendingCloseEvents++;dialog.close();}openedSource=null;opening=false;releasePreview();update();restLater();}
 async function open(tab=null,section='ai'){
  if(!source||opening||BEAUTY.busy||BODY_AI.busy||window.RayCompose?.busy||window.RayRemove?.busy)return false;
  clearTimeout(restTimer);const image=source,job=++openEpoch;lastAccess=['ai','looks','makeup'].includes(section)?section:'ai';opening=true;openedSource=image;holdPreview();update();message('Đang mở Makeup V5.90…');
  try{const api=await prepare();if(job!==openEpoch)return false;if(source!==image){close();return false;}window.RaySession?.record();if(gloss){glossBefore=gloss.amountOf(P);api.syncPhotoGloss?.();}
   // A cancelled editor still has the last canvas pixels. Reveal it only once
   // its next source is actually installed, not while image decoding is pending.
   let lookStarted=false;const reveal=()=>{if(job!==openEpoch||source!==image||openedSource!==image||typeof api.hasImage==='function'&&!api.hasImage())return false;if(!dialog.open)dialog.showModal();if(!lookStarted){lookStarted=true;void prepareLook(job);}return true;};
   const result=await api.openForRay(image,currentSource===image?current:null,{tab,section:lastAccess,onReady:reveal});if(job!==openEpoch)return false;if(result!==false)void refineLook(job);if(source!==image){close();return false;}if(result===false||!reveal())throw Error('Chưa mở được ảnh trong Makeup. Thử mở lại từ ảnh đang chỉnh.');return true;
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
 // v190 · bản Gọn màu: chi tiết gương mặt xếp từ trên xuống (da · nền → mắt · mày → má · môi); mỗi ô mở thẳng công cụ đó trong Lab.
 if(curated){
  const details=make('div');details.className='ray-face-details';details.setAttribute('role','group');details.setAttribute('aria-label','Chi tiết gương mặt');
  const title=make('p');title.className='ray-face-details-title';title.textContent='Chi tiết gương mặt';details.append(title);
  for(const [name,tools]of [['Da · nền',[['finish','Finish Skin'],['foundation','Kem nền'],['concealer','Che khuyết điểm'],['skintexture','Kết cấu da']]],['Mắt · mày',[['brow','Chân mày'],['shadow','Phấn mắt'],['liner','Eyeliner'],['lashes','Mi mắt'],['lens','Lens']]],['Má · môi',[['blush','Má hồng'],['contour','Tạo khối'],['lip','Môi']]]]){
   const row=make('div');row.className='ray-face-details-row';const label=make('span');label.textContent=name;const chips=make('div');chips.className='ray-face-details-chips';
   for(const [tab,text]of tools){const chip=make('button');chip.type='button';chip.dataset.makeupTool=tab;chip.textContent=text;chip.onclick=()=>{chooseSection(false);return open(tab,'makeup');};chips.append(chip);detailChips.push(chip);}
   row.append(label,chips);details.append(row);
  }
  entries[0]?.button.parentElement.after(details);
 }
 document.getElementById('beautySkin').append(status);document.body.classList.add('ray-makeup-v590');
 const oldUI=beautyUI;beautyUI=function(){oldUI();update();};
 resetButton=document.getElementById('beautyReset');const oldReset=resetButton.onclick;
 resetButton.onclick=function(e){
  // Bản Gọn màu: nút này chỉ hiện ở tab Nhuộm tóc nên chỉ xóa tóc (màu, nối, kiểu, phồng), giữ makeup gương mặt.
  if(curated&&document.body.dataset.editorTool==='hair'){for(const v of [BEAUTY.values,...BEAUTY.people.map(p=>p.values)])if(v)for(const k of Object.keys(BEAUTY_DEFAULT))if(k.startsWith('hair'))v[k]=BEAUTY_DEFAULT[k];changed();return;}
  reset();return oldReset?.call(this,e);
 };
 const legacy=beautyApply;beautyApply=function(c,W,H){
  if(!current||currentSource!==source||BEAUTY.peek)return legacy(c,W,H);
  return core.render({engine,context:c,width:W,height:H,image:source,document:current,settings:[...beautySettings(),BEAUTY.values],legacy:()=>legacy(c,W,H)});
 };
 window.addEventListener('message',e=>{
  if(e.source!==frame.contentWindow||!dialog.open||openedSource!==source||e.origin!==location.origin)return;
  const d=e.data;if(!d||typeof d!=='object')return;
  if(d.type==='ray-makeup:cancel'){close();return;}
  if(d.type!=='ray-makeup:document'||!d.document)return;
  try{const next=engine.validateDocument(d.document);keyOf(next);const shine=glossBefore===null?null:gloss.amountOf(P);if(shine!==null)P.photoGloss=glossBefore;window.RaySession?.record();if(shine!==null){P.photoGloss=shine;glossBefore=null;syncControls();}current=next;currentSource=source;close();changed();window.RaySession?.record('Makeup V5.90 · toàn bộ công cụ');if(d.action==='hair'){if(curated)document.querySelector('.editor-tabs [data-tool="hair"]')?.click();else openHair();}if(d.save==='image')saveBtn.click();else if(d.save==='draft')window.RaySession?.saveDraft(true);}
  catch(error){notifyError(error);}
 });
 // RAY v133: khi Makeup mở trong trang chủ RAY, ẩn thanh tiêu đề của trang chủ (Makeup có Quay lại và Xong riêng) để ảnh có thêm chỗ.
 {const immersive=on=>{try{if(window.parent!==window)window.parent.document.body.classList.toggle('ray-lab-immersive',!!on);}catch{/* Trang chủ khác nguồn: bỏ qua. */}};
  if(typeof MutationObserver==='function')new MutationObserver(()=>immersive(dialog.open)).observe(dialog,{attributes:true,attributeFilter:['open']});window.addEventListener?.('pagehide',()=>immersive(false));}
 dialog.addEventListener('cancel',()=>close());dialog.addEventListener('close',()=>{if(pendingCloseEvents){pendingCloseEvents--;return;}if(dialog.open)return;++openEpoch;engine?.cancelEditing?.();openedSource=null;opening=false;releasePreview();update();restLater();});
 window.RayMakeupLab={assets,prepare,release,open,openAI,openLooks,openHair,openFace:()=>chooseSection(false),previewLook:()=>({ready:look.ready,version:look.version,width:look.ref?.width||0,height:look.ref?.height||0}),capture:()=>currentSource===source?current:null,restore,reset,signature(value){return keyOf(arguments.length?value:currentSource===source?current:null);},remap(value,W,H,op){if(!value)return null;if(!engine?.remapDocument)throw Error('Chưa sẵn sàng cắt/xoay Makeup. Chờ tải xong rồi thử lại.');return engine.remapDocument(value,W,H,op);}};
 document.querySelector('.editor-tabs [data-tool="beauty"]')?.addEventListener('click',()=>{if(curated){chooseSection(false);void open();}else if(window.RayBrows?.capture?.()?.category!=='hair')void open();});
 if(curated){
  // Tab Nhuộm tóc: mở thẳng phần tóc (nhận diện tóc, màu, nối, kiểu, phồng), không mở Lab.
  document.querySelector('.editor-tabs [data-tool="hair"]')?.addEventListener('click',()=>{openHair();});
  // Phần đang hiện luôn theo tab (kể cả khi khôi phục phiên đã lưu ở mục tóc).
  if(typeof MutationObserver==='function')new MutationObserver(()=>{const tool=document.body.dataset.editorTool,hair=(window.RayBrows?.capture?.()?.category??fallbackSection)==='hair';if(tool==='hair'&&!hair)openHair();else if(tool==='beauty'&&hair)chooseSection(false);else update();}).observe(document.body,{attributes:true,attributeFilter:['data-editor-tool']});
 }
 update();prepare().catch(()=>{});
})();
