/* A single full-quality export path for the app, portable HTML, JPEG and PNG. */
(()=>{
 'use strict';
 const core=RayQuality,qualityNote=document.createElement('p');qualityNote.className='hint export-quality-note';qualityNote.setAttribute('role','status');document.getElementById('sizeSeg').after(qualityNote);let saving=false,last=null;
 function sync(){if(!source){qualityNote.textContent='Ảnh lưu được dựng từ ảnh gốc, độc lập với chế độ xem trước Nhẹ.';return;}const p=core.plan(source.width,source.height,exportLong,maxPixels());qualityNote.textContent='Ảnh gốc '+source.width+' × '+source.height+' · Lưu phần ảnh '+p.width+' × '+p.height+' px.'+(p.limited?(cap?' Đã giảm cỡ cho vừa bộ nhớ máy; khung viền được cộng thêm.':' Đã giới hạn 16 MP để phù hợp bộ nhớ; khung viền được cộng thêm.'):' Khung viền được cộng thêm.');}
 const oldSync=syncControls;syncControls=function(){oldSync();sync();};const oldDraw=draw;draw=function(){oldDraw();sync();};document.getElementById('sizeSeg').addEventListener('click',sync);
 // v249: hộp lưu của trang chính nói rõ đang chờ gì; lúc chờ AI thì có nút bỏ chờ.
 let skipWait=null;
 // Bộ AI nhận diện đã xong việc thì trả chỗ trước khi dựng ảnh đủ cỡ: makeup + tóc + màu cùng lúc từng vượt mức iPhone cho phép.
 function lighten(){for(const rest of [()=>window.RayMakeupLab?.release?.(),()=>window.RayVision?.rest?.(),()=>window.RayPersonQuick?.rest?.()])try{rest();}catch{}}
 // Safari tắt cả trang khi hết bộ nhớ, không kịp báo lỗi. Dấu "đang dựng" còn sót lại ở lần mở sau nghĩa là vừa bị như vậy:
 // trong một ngày, ảnh lưu nhỏ đi một nửa số điểm ảnh (mỗi lần bị lại giảm tiếp), rồi trở về đủ cỡ.
 const GUARD='ray-export-guard',DAY=864e5,FLOOR=2.5e6,saved=()=>{try{return JSON.parse(localStorage.getItem(GUARD))||{};}catch{return{};}},store=value=>{try{if(value)localStorage.setItem(GUARD,JSON.stringify(value));else localStorage.removeItem(GUARD);}catch{}};
 let cap=null,capAt=0,guardTimer=0;
 {const left=saved();if(left.run>0){cap=Math.max(FLOOR,Math.round(Math.min(left.run,left.cap||Infinity)/2));capAt=Date.now();store({cap,at:capAt});}else if(left.cap>0&&Date.now()-left.at<DAY){cap=left.cap;capAt=left.at;}
  if(left.run>0)try{window.parent.BuongToiHost?.toast?.('Lần lưu trước trang bị tắt giữa chừng, có thể do máy hết bộ nhớ. Lần này RAY sẽ lưu cỡ gọn hơn.',true);}catch{}}
 const maxPixels=()=>cap?Math.min(core.MAX_PIXELS,cap):core.MAX_PIXELS,kept=()=>cap?{cap,at:capAt}:null;
 function building(pixels){clearTimeout(guardTimer);store({...kept(),run:pixels});}
 function built(wait=0){clearTimeout(guardTimer);if(wait)guardTimer=setTimeout(built,wait);else store(kept());}
 window.addEventListener?.('pagehide',()=>built());
 const DRAFT_LIMIT=6000;
 function tell(text,waiting=false){busy.textContent=text;try{if(window.parent!==window)window.parent.BuongToiHost?.onExportStep?.(text,waiting);}catch{}}
 // Giữ bước đang chỉnh xảy ra ngay; phần chờ là cất nháp vào kho trên máy. Kho đứng im (Safari hay gặp) thì ảnh vẫn ra, nháp cất tiếp phía sau.
 async function settled(job){
  let done=false;const kept=Promise.resolve(job).then(()=>{done=true;});
  for(;;){let timer;try{await Promise.race([kept,new Promise(wake=>{timer=setTimeout(wake,DRAFT_LIMIT);})]);}finally{clearTimeout(timer);}if(done)return;if(!window.RayRemove?.busy){kept.catch(()=>{});return;}}
 }
 async function exportFile(){
  if(!source)throw new Error('Mở một ảnh trước nhé.');if(saving||BEAUTY.busy||BODY_AI.busy||window.RayCompose?.busy||window.RayRemove?.busy)throw new Error('Đợi xử lý xong hoặc bấm Dừng trước khi lưu.');
  window.RayInpaint?.quick?.release?.();const expectedSource=source;saving=true;saveBtn.disabled=true;let access,editKey;
  // Phần AI nào chưa tìm xong người/da thì không có trong ảnh, cũng như trên màn hình lúc đó: ghi tên lại để báo.
  const late=[];let skipped=false;const passed=new Promise(done=>{skipWait=()=>{skipped=true;done();};});
  async function waitFor(item,text,name){
   if(!item?.busy)return;let needed;if(!skipped){tell(text,true);needed=await Promise.race([item.ready(),passed]);tell('Đang dựng bản đầy đủ…');}
   if(item.busy&&needed!==false&&!late.includes(name))late.push(name);
  }
  // Nothing else is drawn from here on: thumbnails and the sharper preview wait until the file is made.
  const resumePreview=window.RayPreview?.pause?.({refineOnResume:false});
  try{access=await window.RayAccess?.prepareExport()||{kind:'full',draftId:window.RaySession?.documentKey};if(source!==expectedSource)throw new Error('Bạn đã đổi ảnh. Nháp ảnh trước vẫn được giữ; hãy lưu lại ảnh đang mở.');}catch(error){saving=false;saveBtn.disabled=!source;resumePreview?.();throw error;}
  window.RayLayers?.invalidate?.();busy.classList.add('on');
  try{await waitFor(window.RayPersonRescue,'Đang tìm người để mở sáng…','Cứu sáng');await waitFor(window.RayLensBlur,'Đang tìm người để xóa phông…','Xóa phông');await waitFor(window.RayRosySkin,'Đang tìm vùng da…','Da hồng hào');for(const light of [window.RayRimLight,window.RaySunShaft,window.RaySunRays])await waitFor(light,'Đang tìm người để đặt nắng…','Nắng');
   await window.RayCompose?.ensureAssets();await (window.RayPreview?.still?RayPreview.still(()=>settled(window.RaySession?.apply())):settled(window.RaySession?.apply()));editKey=window.RaySession?.documentKey+'|'+window.RaySession?.snapshot?.()?.key;const type=window.RayCompose?.outputType()||'image/jpeg',
    // v246: khâu nào có AI thì ghi vào tệp; nhãn chữ trên ảnh là lựa chọn của người dùng.
    Mark=window.RayAiMark,ai=Mark?.info(Mark.used(window.RaySession?.snapshot?.()),await Mark.kept())||null,label=!!ai&&Mark.labelled(),same=JSON.stringify([editKey,exportLong,type,...(ai?[ai,label&&(window.RayI18n?.language||'vi')]:[])]);
   // v219: nothing changed since the last save: the file made then is the answer.
   if(window.RaySession?.documentKey&&last?.source===source&&last.same===same)return{...last.file,draftId:access.draftId||window.RaySession.documentKey};
   lighten();await nextFrame();const result=await core.output({source,longEdge:exportLong,type,maxPixels:maxPixels(),render:(target,input)=>{const out=window.RayPixelHold?RayPixelHold.during(()=>render(target,input)):render(target,input);try{window.RayPreview?.showExport(target,input.width,input.height);}catch{}if(label)Mark.draw(target);return out;},make:()=>document.createElement('canvas'),notify:p=>{building(p.width*p.height);tell(p.attempt?'Máy thiếu bộ nhớ — đang thử bản gọn hơn…':'Đang dựng ảnh '+p.width+' × '+p.height+'…');}});if(ai)result.blob=await Mark.write(result.blob,ai);const file={...result,editKey,name:stamp().replace(/\.jpg$/i,type==='image/png'?'.png':'.jpg'),origin:'darkroom',draftId:access.draftId||window.RaySession?.documentKey,basicCopy:false,...(late.length?{late}:{})};last=late.length?null:{source,same,file};return file;}
  finally{built(3000);try{window.RayMakeupLab?.release?.({models:false});}catch{}saving=false;skipWait=null;busy.classList.remove('on');busy.textContent='Đang dựng bản đầy đủ…';saveBtn.disabled=!source;resumePreview?.();window.RayPreview?.catchUp?.();}
 }
 saveBtn.onclick=async()=>{try{const file=await exportFile();if(window.parent!==window)window.parent.BuongToiHost?.onExport(file);if(IOS){const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Chưa mở được ảnh để lưu vào Ảnh.'));reader.readAsDataURL(file.blob);});openSheet({blob:file.blob,dataUrl},file.name,file.width,file.height);}else{const a=document.createElement('a'),url=URL.createObjectURL(file.blob);a.download=file.name;a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),8000);}if(file.fallback||file.limited)note('Đã lưu '+file.width+' × '+file.height+' px để phù hợp bộ nhớ.');}catch(error){note(error.message||'Chưa lưu được ảnh.');}};
 window.RayQualityExport={exportFile,skipWait(){skipWait?.();}};sync();
})();
