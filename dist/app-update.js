/* RAY PHOTO tự cập nhật (bản web/PWA).
   - Mỗi lần app hiện lại từ nền (tối đa 1 lần/phút) và mỗi 30 phút, trình duyệt được nhắc tải lại sw.js.
     Có bản mới thì service worker mới tự cài (skipWaiting) và nắm trang (clients.claim).
   - Trang hỏi service worker đang nắm trang phiên bản của nó. Khác phiên bản của trang thì có bản mới:
     · đang ở Khám phá/Kho ảnh, không mở hộp thoại, không đang chọn tệp, không chạm vài giây: tự tải lại;
     · đang chỉnh ảnh/Photobooth: hiện thanh "Có bản mới · Cập nhật". Bấm thì giữ nháp, tải lại, mở lại ảnh đang chỉnh.
   - Mỗi phiên bản chỉ tự tải lại một lần trong một phiên (tránh vòng lặp nếu mạng còn trả bản cũ). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayAppUpdate=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const RELOADED='ray-updated-to',RESUME='ray-resume-after-update';
 const versionOf=name=>String(name||'').replace(/^ray-(?:photo|gon-mau)-/,'');
 function label(build){const m=/^(\d{4})(\d{2})(\d{2})-(?:.*-)?(v\d+)(?:-[a-z-]+)?$/.exec(build||'');return m?`${m[4]} · ${m[3]}/${m[2]}/${m[1]}`:'';}
 // Hỏi phiên bản qua MessageChannel; service worker cũ không trả lời thì coi như chưa rõ ('').
 function ask(worker,{wait=4000,timers=globalThis}={}){
  return new Promise(resolve=>{
   if(!worker||typeof MessageChannel!=='function')return resolve('');
   const channel=new MessageChannel(),stop=timers.setTimeout(()=>{channel.port1.close?.();resolve('');},wait);
   channel.port1.onmessage=e=>{timers.clearTimeout(stop);channel.port1.close?.();resolve(versionOf(e.data?.version));};
   try{worker.postMessage({type:'ray-version'},[channel.port2]);}catch{timers.clearTimeout(stop);resolve('');}
  });
 }
 function start({sw,build,view,doc=document,win=window,storage=win.sessionStorage,beforeReload=async()=>{},reload=()=>win.location.reload(),askVersion=ask,now=()=>Date.now(),idle=4000,poll=1500,recheck=60000,every=30*60000}){
  if(!sw||!build)return null;
  let seen=sw.controller,pending='',bar=null,dismissed=false,applying=false,lastInput=-Infinity,picking=-Infinity,checked=now(),timer=0;
  const read=key=>{try{return storage?.getItem(key)||'';}catch{return '';}},write=(key,value)=>{try{storage?.setItem(key,value);}catch{}};
  const editing=()=>view()==='darkroom'||view()==='booth';
  const safe=()=>!editing()&&!doc.hidden&&!doc.querySelector('dialog[open]')&&now()-lastInput>=idle&&now()-picking>=120000;
  for(const type of ['pointerdown','keydown','touchstart'])doc.addEventListener(type,()=>{lastInput=now();},{capture:true,passive:true});
  doc.addEventListener('click',e=>{if(e.target?.matches?.('input[type=file]'))picking=now();},true);
  for(const type of ['change','cancel'])doc.addEventListener(type,e=>{if(e.target?.matches?.('input[type=file]'))picking=-Infinity;},true);
  function showBar(){
   if(!bar){
    bar=doc.createElement('div');bar.className='update-bar';bar.setAttribute('role','status');
    const text=doc.createElement('span'),go=doc.createElement('button'),later=doc.createElement('button');go.type=later.type='button';go.textContent='Cập nhật';go.onclick=()=>apply();
    // Để sau: ẩn thanh (không che nút Lưu ảnh); bản mới vẫn tự áp khi về Khám phá/Kho ảnh.
    later.className='update-later';later.textContent='×';later.setAttribute('aria-label','Để sau');later.onclick=()=>{bar.hidden=true;dismissed=true;};
    bar.append(text,go,later);doc.body.append(bar);
   }
   bar.firstChild.textContent=view()==='darkroom'?'Có bản mới. Ảnh đang chỉnh vẫn được giữ.':'Có bản RAY PHOTO mới.';
   bar.hidden=dismissed;
  }
  async function apply(){
   if(applying||!pending)return false;applying=true;
   try{if(view()==='darkroom'&&await beforeReload()===false){applying=false;return false;}if(view()==='darkroom')write(RESUME,'1');}catch{}
   write(RELOADED,pending);reload();return true;
  }
  function tick(){if(pending&&!applying&&safe())apply();}
  async function inspect(){
   const worker=sw.controller;if(!worker||worker===seen)return;seen=worker;
   const version=await askVersion(worker);
   if(!version||version===build||read(RELOADED)===version)return;
   pending=version;showBar();tick();if(!timer)timer=win.setInterval(tick,poll);
  }
  const check=()=>{checked=now();return sw.getRegistration?.().then(r=>r?.update()).catch(()=>{});};
  sw.addEventListener('controllerchange',inspect);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)return;inspect();if(now()-checked>=recheck)check();});
  win.setInterval(()=>{if(!doc.hidden)check();},every);
  return {inspect,check,apply,tick,get pending(){return pending;},get bar(){return bar;}};
 }
 // Sau khi tải lại vì cập nhật lúc đang chỉnh ảnh: mở lại ảnh đang chỉnh một lần, không cần bấm Khôi phục.
 function resumeAfterUpdate(storage){try{if(storage?.getItem(RESUME)!=='1')return false;storage.removeItem(RESUME);return true;}catch{return false;}}
 return {versionOf,label,ask,start,resumeAfterUpdate,RELOADED,RESUME};
});
