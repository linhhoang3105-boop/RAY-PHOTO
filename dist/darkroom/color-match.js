/* Bắt màu ảnh mẫu (v141): người dùng chọn một ảnh bất kỳ (kể cả ảnh chụp màn hình mạng xã hội), RAY đo màu ngay
   trên máy và dựng "Màu ảnh mẫu" cho ảnh đang sửa. Không gửi ảnh đi đâu; chỉ các con số của công thức (105 số, bản cũ 82 số) được lưu
   (nháp, lớp màu, Màu của tôi). Ảnh mẫu chỉ nằm trong bộ nhớ trang để hiện khung cắt và hình nhỏ trên dải bộ lọc. */
(()=>{
 'use strict';
 const Core=window.RayColorMatchCore,rolls=document.getElementById('rolls');
 if(!Core||!rolls||!window.RayFilmLook)return;
 const host=window.parent!==window?window.parent.BuongToiHost:null,PRESET_ID='anh-mau',NAME='Màu ảnh mẫu';
 const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!=null)node.textContent=text;return node;};
 const toast=(message,error=false)=>{if(host?.toast)host.toast(message,error);else{document.querySelectorAll('.my-creative-notice[data-match]').forEach(n=>n.remove());const n=el('div','my-creative-notice'+(error?' error':''),message);n.dataset.match='1';n.setAttribute('role','status');document.body.append(n);setTimeout(()=>n.remove(),6000);}};
 const busy=()=>!source||!preview||BEAUTY.busy||BODY_AI.busy||window.RayRemove?.busy||window.RayCompose?.busy||window.RayAIComposer?.busy||document.body.classList.contains('ray-video-mode');

 /* ---------- Ô trên dải bộ lọc ---------- */
 const group=el('section','roll-group match-group');group.setAttribute('aria-label','Bắt màu từ ảnh mẫu');
 const items=el('div','roll-group-items'),add=el('button','my-colors-entry match-entry','＋\nBắt màu');add.type='button';
 add.setAttribute('aria-label','Bắt màu từ một ảnh mẫu bất kỳ');add.title='Chọn ảnh mẫu (ảnh chụp, ảnh lưu từ mạng xã hội, ảnh chụp màn hình). RAY đo màu ngay trên máy.';
 const current=el('button','my-colors-entry my-saved-effect match-current');current.type='button';current.hidden=true;
 const currentImage=el('img');currentImage.alt='';const currentName=el('span','my-effect-name',NAME);current.append(currentImage,currentName);
 // v150: ô đổi hướng ánh sáng chép từ ảnh mẫu (mở bộ chỉnh Nắng: kéo chấm sáng, đổi cỡ, xoay).
 const lightTile=el('button','my-colors-entry match-light-entry','☀\nĐổi ánh sáng');lightTile.type='button';lightTile.hidden=true;lightTile.setAttribute('aria-label','Đổi hướng và cỡ ánh sáng chép từ ảnh mẫu');lightTile.title='Mở bộ chỉnh Nắng: kéo chấm sáng trên ảnh để đổi hướng nắng chiếu tới.';
 items.append(add,current,lightTile);group.append(el('div','rollhead','Ảnh mẫu'),items);rolls.prepend(group);
 // Nhóm màu (Trầm & sâu, …) chỉ hiện bộ lọc của nhóm đó; ô ảnh mẫu thuộc "Tất cả".
 document.querySelector('.preset-groups')?.addEventListener('click',e=>{const b=e.target.closest('button');if(b)group.hidden=b.textContent.trim()!=='Tất cả';});

 const file=el('input');file.id='matchFile';file.type='file';file.accept='image/*';file.hidden=true;file.setAttribute('aria-label','Chọn ảnh mẫu để bắt màu');document.body.append(file);
 let last=null; // {value,description,thumb}
 const active=()=>Number(P.rayMatch)>0&&P.rayBasePreset===PRESET_ID&&Core.valid(P.rayMatchLook);
 function syncTile(){
  // Nhãn bộ lọc đang chọn: sau hoàn tác/mở nháp, dải bộ lọc chỉ biết "Tùy chỉnh"; đặt lại sau khi nó cập nhật.
  if(active())queueMicrotask(()=>{const tag=document.getElementById('activePreset');if(tag&&active()&&!document.querySelector('.roll.on'))tag.textContent=NAME;});
  lightTile.hidden=!(active()&&(Number(P.nang)>.001||(appliedBeam&&beamActive())));
  current.hidden=!last;if(!last)return;
  if(currentImage.src!==last.thumb)currentImage.src=last.thumb;current.title=NAME+(last.description.length?' · '+last.description.join(' · '):'');
  current.setAttribute('aria-pressed',String(active()&&Core.id(P.rayMatchLook)===Core.id(last.value)));
 }

 /* ---------- Hộp chọn phần ảnh ---------- */
 const dialog=el('dialog','my-colors-dialog match-dialog');dialog.setAttribute('aria-labelledby','matchTitle');
 const head=el('div','my-dialog-head'),titleBox=el('div'),close=el('button','my-close','×');close.type='button';close.setAttribute('aria-label','Đóng Bắt màu ảnh mẫu');
 const title=el('h2',null,'Lấy màu từ ảnh này');title.id='matchTitle';titleBox.append(el('p','my-eyebrow','BẮT MÀU ẢNH MẪU · AI TRÊN MÁY'),title);head.append(titleBox,close);
 const hint=el('p','my-hint','Kéo khung vàng để chỉ giữ phần ảnh. Ảnh mẫu không gửi đi đâu, không được lưu lại.');
 const frame=el('div','match-frame'),canvas=el('canvas','match-canvas'),box=el('div','match-box');canvas.setAttribute('aria-label','Ảnh mẫu');
 for(const corner of ['nw','ne','sw','se']){const h=el('span','match-handle match-'+corner);h.dataset.corner=corner;box.append(h);}
 frame.append(canvas,box);
 // Mức giống ảnh mẫu: nhớ lựa chọn trên máy này (chỉ là tiện ích; không có thì về Cân bằng).
 const MODES=[['tone','Tông pha','Chép tông của ảnh, giữ màu đồ vật'],['balanced','Cân bằng','Mặc định'],['close','Sát ảnh mẫu','Giống ảnh mẫu nhất, cảnh có thể đổi màu nhiều']];
 let mode='balanced';try{const saved=localStorage.getItem('ray-match-mode');if(MODES.some(m=>m[0]===saved))mode=saved;}catch{}
 const modes=el('div','match-modes');modes.setAttribute('role','radiogroup');modes.setAttribute('aria-label','Mức giống ảnh mẫu');
 const modeHint=el('p','match-mode-hint');
 function syncModes(){for(const b of modes.querySelectorAll('button'))b.setAttribute('aria-checked',String(b.dataset.mode===mode));modeHint.textContent=MODES.find(m=>m[0]===mode)[2];}
 for(const [id,label] of MODES){const b=el('button','match-mode',label);b.type='button';b.dataset.mode=id;b.setAttribute('role','radio');b.onclick=()=>{mode=id;try{localStorage.setItem('ray-match-mode',id);}catch{}syncModes();};modes.append(b);}
 syncModes();
 // v150: chép cả ánh sáng (nắng, ngược sáng) của ảnh mẫu thành lớp Nắng kéo được.
 const lightRow=el('label','match-light'),lightCheck=el('input'),lightText=el('span',null,'Chép cả ánh sáng của ảnh mẫu (thành lớp Nắng, kéo đổi hướng được)'),lightHint=el('p','match-mode-hint match-light-hint');
 lightCheck.type='checkbox';lightCheck.id='matchLight';lightCheck.checked=true;try{lightCheck.checked=localStorage.getItem('ray-match-light')!=='off';}catch{}
 lightCheck.onchange=()=>{try{localStorage.setItem('ray-match-light',lightCheck.checked?'on':'off');}catch{}syncLightStyle();};lightRow.append(lightCheck,lightText);
 // v151: kiểu ánh sáng chép từ ảnh mẫu: Tia nắng (công cụ Tia sáng, mềm, xoay được) hoặc Quầng nắng (lớp Nắng).
 const STYLES=[['beam','Tia nắng','Tia sáng mềm từ nguồn sáng chiếu vào cảnh; xoay bằng nút ↻'],['glow','Quầng nắng','Quầng sáng tỏa tròn từ nguồn sáng; kéo chấm sáng để dời']];
 let lightStyle='beam';try{const saved=localStorage.getItem('ray-match-light-style');if(STYLES.some(m=>m[0]===saved))lightStyle=saved;}catch{}
 const styles=el('div','match-modes match-light-styles');styles.setAttribute('role','radiogroup');styles.setAttribute('aria-label','Kiểu ánh sáng chép từ ảnh mẫu');
 function syncLightStyle(){styles.hidden=!lightCheck.checked;for(const b of styles.querySelectorAll('button'))b.setAttribute('aria-checked',String(b.dataset.style===lightStyle));}
 for(const [id,label,tip] of STYLES){const b=el('button','match-mode',label);b.type='button';b.dataset.style=id;b.title=tip;b.setAttribute('role','radio');b.onclick=()=>{lightStyle=id;try{localStorage.setItem('ray-match-light-style',id);}catch{}syncLightStyle();};styles.append(b);}
 syncLightStyle();
 const status=el('p','my-status'),actions=el('div','match-actions');
 const apply=el('button','my-action my-gold','Bắt màu'),other=el('button','my-action','Chọn ảnh khác'),whole=el('button','my-action my-quiet','Lấy cả ảnh');
 for(const b of [apply,other,whole])b.type='button';actions.append(apply,other,whole);
 dialog.append(head,hint,frame,el('p','match-mode-label','Mức giống'),modes,modeHint,lightRow,styles,lightHint,status,actions);document.body.append(dialog);
 let reference=null,crop={x:0,y:0,w:1,h:1};
 const show=()=>{Object.assign(box.style,{left:crop.x*100+'%',top:crop.y*100+'%',width:crop.w*100+'%',height:crop.h*100+'%'});};
 function syncLightHint(){if(!reference)return;let light=null;try{light=Core.measureLight(reference.data,reference.width,reference.height,crop);}catch{}lightHint.textContent=light?.found?'Thấy: '+Core.describeLight(light)+'.':'Ảnh mẫu không có nguồn sáng rõ (nắng, ngược sáng): chỉ chép màu.';}
 function setCrop(next){const min=.08,x=Math.max(0,Math.min(1-min,next.x)),y=Math.max(0,Math.min(1-min,next.y));crop={x,y,w:Math.max(min,Math.min(1-x,next.w)),h:Math.max(min,Math.min(1-y,next.h))};show();}
 // Kéo trong khung để dời, kéo góc để đổi cỡ.
 let drag=null;
 box.addEventListener('pointerdown',e=>{e.preventDefault();const r=frame.getBoundingClientRect();drag={id:e.pointerId,corner:e.target.dataset.corner||null,x:e.clientX,y:e.clientY,W:r.width,H:r.height,start:{...crop}};box.setPointerCapture(e.pointerId);});
 box.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=(e.clientX-drag.x)/drag.W,dy=(e.clientY-drag.y)/drag.H,s=drag.start;
  if(!drag.corner){setCrop({x:Math.max(0,Math.min(1-s.w,s.x+dx)),y:Math.max(0,Math.min(1-s.h,s.y+dy)),w:s.w,h:s.h});return;}
  let x0=s.x,y0=s.y,x1=s.x+s.w,y1=s.y+s.h;if(drag.corner.includes('w'))x0=Math.min(x1-.08,Math.max(0,s.x+dx));else x1=Math.max(x0+.08,Math.min(1,x1+dx));if(drag.corner.includes('n'))y0=Math.min(y1-.08,Math.max(0,s.y+dy));else y1=Math.max(y0+.08,Math.min(1,y1+dy));setCrop({x:x0,y:y0,w:x1-x0,h:y1-y0});});
 const end=e=>{if(drag&&e.pointerId===drag.id){drag=null;syncLightHint();}};box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);

 async function readImage(blob){
  // Ảnh mẫu thu về tối đa 1200 px: đủ để đo màu, nhẹ cho điện thoại.
  const bitmap=await createImageBitmap(blob).catch(()=>new Promise((resolve,reject)=>{const url=URL.createObjectURL(blob),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img);};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Chưa đọc được ảnh mẫu này. Hãy thử ảnh JPG hoặc PNG.'));};img.src=url;}));
  const W=bitmap.width,H=bitmap.height,s=Math.min(1,1200/Math.max(W,H)),c=el('canvas');c.width=Math.max(1,Math.round(W*s));c.height=Math.max(1,Math.round(H*s));
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(bitmap,0,0,c.width,c.height);bitmap.close?.();
  return{canvas:c,data:g.getImageData(0,0,c.width,c.height).data,width:c.width,height:c.height};
 }
 function open(ref){
  reference=ref;canvas.width=ref.width;canvas.height=ref.height;canvas.getContext('2d').drawImage(ref.canvas,0,0);
  // Ảnh chụp màn hình dọc rất cao: khung vừa chiều cao màn hình, giữ đúng tỉ lệ.
  frame.style.aspectRatio=ref.width+' / '+ref.height;frame.style.width='min(100%, calc(40dvh * '+(ref.width/ref.height).toFixed(4)+'))';
  const found=Core.detectPhoto(ref.data,ref.width,ref.height);setCrop(found);syncLightHint();
  status.textContent=found.found?'Đã tự bỏ chữ và nút của app.':'';status.classList.remove('error');
  apply.disabled=false;if(!dialog.open)dialog.showModal();
 }
 add.onclick=()=>{if(busy()){toast('Mở một ảnh để bắt màu từ ảnh mẫu.',true);return;}file.value='';file.click();};
 file.onchange=async()=>{const chosen=file.files?.[0];if(!chosen)return;try{open(await readImage(chosen));}catch(e){toast(e.message||'Chưa đọc được ảnh mẫu.',true);}};
 other.onclick=()=>{file.value='';file.click();};
 whole.onclick=()=>{setCrop({x:0,y:0,w:1,h:1});syncLightHint();};
 close.onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{reference=null;canvas.width=canvas.height=1;});

 /* ---------- Đo ảnh đang sửa đúng như lúc màu ảnh mẫu được áp ----------
    Giữ lớp màu đã áp và chỉnh sáng tối; bộ lọc hiện tại về Gốc (màu ảnh mẫu thay bộ lọc, như chọn một bộ lọc khác). */
 const PRESET_RESET={haltint:0,glow:0,nang:0,filmExp:0,sharp:0,kinh:0,spark:0,paper:0,gloss:0,soft:0,ptex:0,film:0,printClear:0,rayThuNhat:0,rayNangPho:0,rayMatch:0,dehaze:0,detail:0,fill:0,rescueLight:0,rescueDeep:0,rescueFold:0,rescueSharp:0,filmTex:0};
 const gocValues=()=>({...PRESET_RESET,...(ROLLS.find(r=>r.id==='goc')?.p||{})});
 function photoPixels(){
  const saved={...P},out=el('canvas');
  // Đo ảnh không kèm tia nắng do lần bắt màu trước đặt (tia người dùng tự vẽ thì giữ).
  try{Object.assign(P,gocValues(),{frame:'none',stamp:false},appliedBeam&&appliedBeam===beamSignature()?{toneLocalEV:0,toneLocalBrightness:0,toneLocalWarmth:0}:{});render(out,preview);}
  finally{for(const key of Object.keys(P))if(!Object.hasOwn(saved,key))delete P[key];Object.assign(P,saved);}
  const s=Math.min(1,640/Math.max(out.width,out.height)),c=el('canvas');c.width=Math.max(1,Math.round(out.width*s));c.height=Math.max(1,Math.round(out.height*s));
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(out,0,0,c.width,c.height);out.width=out.height=0;
  return{data:g.getImageData(0,0,c.width,c.height).data,width:c.width,height:c.height};
 }
 function thumbOf(ref,box){const c=el('canvas');c.width=156;c.height=114;const g=c.getContext('2d'),sx=box.x*ref.width,sy=box.y*ref.height,sw=box.w*ref.width,sh=box.h*ref.height,s=Math.max(c.width/sw,c.height/sh),w=c.width/s,h=c.height/s;g.drawImage(ref.canvas,sx+(sw-w)/2,sy+(sh-h)/2,w,h,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82);}

 // Tia sáng do bắt màu đặt (để bắt màu lại không kèm ánh sáng thì gỡ tia cũ, nhưng không đụng tia người dùng tự vẽ).
 let appliedBeam=null;const beamSignature=()=>JSON.stringify([P.toneLocalShape,P.toneLocalEV,P.toneLocalWarmth,P.toneLocalAngle,F.cx,F.cy,F.rx,F.ry]);
 const beamActive=()=>P.toneLocalEnabled!==false&&P.toneLocalShape==='beam'&&Number(P.toneLocalEV)>.001&&Number(P.toneLocalOpacity??1)>.001;
 function choose(value,light=null){
  // Như chọn một bộ lọc: đưa bộ lọc về Gốc rồi bật màu ảnh mẫu; giữ khung ảnh, chỉnh sáng tối và các lớp đã áp.
  const frameName=P.frame;Object.assign(P,gocValues(),{rayMatch:1,rayMatchLook:value.slice(),rayBasePreset:PRESET_ID,frame:frameName});
  // v150: ánh sáng của ảnh mẫu → lớp Nắng ở đúng hướng (chế độ tự kéo, nên kéo chấm sáng là đổi hướng ngay).
  // v151: hoặc công cụ Tia sáng (Sáng/tối vùng, hình tia) với khung F và góc xoay.
  if(light?.beam){Object.assign(P,light.beam.p);Object.assign(F,light.beam.f);appliedBeam=beamSignature();}
  else{if(appliedBeam&&appliedBeam===beamSignature())Object.assign(P,{toneLocalEV:0,toneLocalBrightness:0,toneLocalWarmth:0,toneLocalShow:false});appliedBeam=null;
   if(light?.sun){const {x,y,...p}=light.sun;Object.assign(P,p);NK.x=x;NK.y=y;}}
  document.querySelectorAll('.roll').forEach(b=>b.classList.remove('on'));
 }
 function applyValue(value,label,light=null){
  window.RaySession?.showResult?.(false);window.RaySession?.record('Trước khi bắt màu ảnh mẫu');
  const pick=()=>choose(value,light);
  // Cường độ tổng co/giãn cả màu và nắng chép từ ảnh mẫu.
  if(window.RayFilterStrength)window.RayFilterStrength.selectPreset({id:PRESET_ID,name:NAME,p:light?.beam?{rayMatch:1,toneLocalEV:light.beam.p.toneLocalEV}:light?.sun?{rayMatch:1,nang:light.sun.nang}:{rayMatch:1}},pick);else pick();
  syncControls();queue();window.RaySession?.record(label);
  queueMicrotask(()=>{const tag=document.getElementById('activePreset');if(tag)tag.textContent=NAME;syncTile();});
 }
 apply.onclick=()=>{
  if(!reference)return;if(busy()){status.textContent='Mở một ảnh để bắt màu.';status.classList.add('error');return;}
  apply.disabled=true;status.classList.remove('error');status.textContent='Đang đo màu ảnh mẫu…';
  setTimeout(()=>{try{
   const pixels=photoPixels(),result=Core.match(reference,pixels,{crop,mode}),shared=!!window.RayAdjustScopeUI?.localShared?.(),style=lightStyle==='beam'&&!shared?'beam':'glow',beam=lightCheck.checked&&style==='beam'?Core.beamParams(result.light,{width:source.width,height:source.height}):null,sun=lightCheck.checked&&style==='glow'?Core.lightParams(result.light):null,light=beam?{beam}:sun?{sun}:null;
   last={value:result.value,description:result.description,thumb:thumbOf(reference,crop),mode,light};
   applyValue(result.value,'Bắt màu ảnh mẫu',light);dialog.close();
   toast('Đã bắt màu ('+MODES.find(m=>m[0]===mode)[1]+')'+(result.description.length?': '+result.description.slice(0,3).join(' · '):'')+'.'+(light?' Đã chép cả ánh sáng ('+(beam?'tia nắng':'quầng nắng')+'): '+result.lightText+'. Bấm ☀ Đổi ánh sáng để '+(beam?'xoay, dời tia':'kéo đổi hướng')+'.':''));
  }catch(e){status.textContent=e.message||'Chưa bắt được màu từ ảnh này.';status.classList.add('error');apply.disabled=false;}},30);
 };
 current.onclick=()=>{if(!last||busy())return;applyValue(last.value,'Dùng lại màu ảnh mẫu',last.light);};
 // Mở bộ chỉnh Nắng với tay chỉnh hiện trên ảnh: chạm/kéo chấm sáng để đổi hướng, kéo viền để đổi cỡ, xoay.
 function editLight(){
  if(busy())return;
  if(appliedBeam&&beamActive()){
   // Tia nắng: mở Sáng/tối vùng, hiện khung tia với nút ↻ để xoay.
   P.toneLocalShow=true;window.RayControls?.openSection?.('Sáng/tối vùng');window.RayToneUI?.sync?.();syncControls();try{syncOval();}catch{}queue();
   toast('Kéo tia để dời, kéo nút ↻ để xoay hướng nắng chiếu. "Mềm viền" làm tia mềm hơn, "Phơi sáng vùng" chỉnh độ sáng tia, "Sắc ấm vùng" chỉnh màu nắng.');return;
  }
  if(!(Number(P.nang)>.001))return;
  P.nangManual=true;P.lightGuide=true;window.RayControls?.openSection?.('Nắng');
  syncControls();try{syncNangHandle?.();}catch{}queue();
  toast('Kéo chấm sáng trên ảnh để đổi hướng nắng chiếu tới; kéo tay chỉnh để đổi cỡ, độ dẹt hoặc xoay. Cường độ nắng ở thanh "Cường độ nắng".');
 }
 lightTile.onclick=editLight;
 // Hoàn tác, mở nháp, đổi bộ lọc: ô ảnh mẫu theo đúng trạng thái.
 const originalSync=syncControls;syncControls=function(...args){const result=originalSync.apply(this,args);syncTile();return result;};
 window.RayColorMatch={open:()=>add.click(),applyValue,editLight,get last(){return last;},active};
})();
