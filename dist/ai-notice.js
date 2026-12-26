/* v246 · Trang "AI trong RAY": mở thành bảng ngay trong app (không rời ảnh đang chỉnh), công tắc ghi nhãn và mẫu báo cáo.
   Nội dung chỉ viết một nơi, trong ai.html. */
(()=>{
 'use strict';
 const doc=document,Mark=window.RayAiMark;
 // Địa chỉ nhận báo cáo. Để trống: báo cáo được chia sẻ hoặc chép lại để người dùng dán vào trang liên hệ trên cửa hàng.
 const CONTACT='';
 const say=text=>window.RayI18n?.t?.(text)??text;
 async function send(form){
  const status=form.querySelector('.ai-report-status'),value=name=>form.elements[name]?.value?.trim()||'',version=doc.querySelector('meta[name=ray-build]')?.content||doc.getElementById('homeVersion')?.textContent?.trim()||'';
  const text=[say('Báo cáo AI')+' · RAY PHOTO'+(version?' · '+version:''),say('Công cụ')+': '+say(value('tool')),say('Chuyện gì xảy ra')+': '+say(value('why')),value('note'),navigator.userAgent].filter(Boolean).join('\n');
  if(CONTACT){location.href='mailto:'+CONTACT+'?subject='+encodeURIComponent('RAY PHOTO · AI')+'&body='+encodeURIComponent(text);status.textContent='Đã mở thư. Bấm Gửi trong ứng dụng thư để hoàn tất.';return;}
  try{if(navigator.share){await navigator.share({title:'RAY PHOTO · AI',text});status.textContent='Đã chuyển báo cáo sang ứng dụng bạn chọn.';return;}}catch(error){if(error?.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(text);status.textContent='Đã chép báo cáo. Dán vào mục liên hệ của nhà phát triển trên trang RAY PHOTO ở Google Play hoặc App Store.';}
  catch{const box=form.elements.note;box.value=text;box.focus();box.select();status.textContent='Chép đoạn chữ trên rồi gửi tới mục liên hệ của nhà phát triển trên trang RAY PHOTO ở Google Play hoặc App Store.';}
 }
 function wire(root){
  for(const box of root.querySelectorAll('[data-ai-label]')){box.checked=!!Mark?.labelled();box.addEventListener('change',()=>Mark?.setLabelled(box.checked));}
  for(const form of root.querySelectorAll('[data-ai-report]'))form.addEventListener('submit',e=>{e.preventDefault();void send(form);});
 }
 let loading=null;
 async function open(){
  const dialog=doc.getElementById('aiDialog');if(!dialog)return;const room=dialog.querySelector('.ai-room');
  loading||=(async()=>{const r=await fetch('ai.html');if(!r.ok)throw Error();const body=new DOMParser().parseFromString(await r.text(),'text/html').getElementById('aiBody');body.removeAttribute('id');for(const a of body.querySelectorAll('.ai-out'))a.remove();room.replaceChildren(doc.importNode(body,true));wire(room);})();
  try{await loading;}catch{loading=null;location.href='ai.html';return;}
  for(const box of room.querySelectorAll('[data-ai-label]'))box.checked=!!Mark?.labelled();
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;room.scrollTop=0;
 }
 window.RayAiNotice={open,wire};
 if(doc.getElementById('aiDialog'))doc.addEventListener('click',e=>{const button=e.target.closest?.('[data-ai-info]');if(button){e.preventDefault();void open();}});
 else wire(doc);
})();
