/* RAY "Viền nắng" (v162): gắn lõi RayRimLightCore vào trình chỉnh ảnh.
   - Thanh "Viền nắng" ở Chất phim (ngay dưới "Nắng") và nhóm "Viền nắng quanh người" trong công cụ Nắng:
     độ sáng viền, hướng nắng, độ rộng viền, màu nắng, quầng sáng, nắng trên người, nắng phủ ảnh.
   - Bật lần đầu cho một ảnh: RAY tìm người và tóc trên máy (dùng chung nhận diện của RAY, không tải thêm gì),
     xong thì tự vẽ lại. Cắt/xoay ảnh tạo ảnh nguồn mới nên vùng người được tìm lại theo khung mới.
   - Chạy trong bodyWarp, sau Cứu sáng và Nét mặt AI: xem trước và bản lưu đủ cỡ dùng cùng một cách tính.
   - Độ sáng viền 0: không đọc, không đổi điểm ảnh nào (ảnh và công thức cũ giữ nguyên). */
(function(root){
 'use strict';
 const Core=root.RayRimLightCore;
 if(!Core||typeof document==='undefined'||typeof bodyWarp!=='function'||typeof P!=='object'||!P)return;
 for(const [key,value]of Object.entries(Core.defaults))if(!Number.isFinite(Number(P[key])))P[key]=value;
 const currentSource=()=>{try{return typeof source!=='undefined'?source:null;}catch{return null;}};
 let message='',waiting=null,job=null;const found=new WeakMap(),bases=[],fields=[];
 function say(text){message=text||'';for(const el of document.querySelectorAll('[data-rim-status]')){el.textContent=message;el.hidden=!message;}}
 // Person + hair maps for this photo: the shared recognition (cached per photo); undefined while it runs.
 function photoMaps(photo){
  if(found.has(photo))return found.get(photo);
  const hub=root.RayVision;if(!hub?.ensure){found.set(photo,null);say('Máy này chưa chạy được nhận diện người nên chưa thêm được viền nắng.');return null;}
  if(waiting!==photo){
   waiting=photo;say('Đang tìm người và tóc trong ảnh… (lần đầu khoảng 10–20 giây)');
   job=Promise.resolve().then(()=>hub.ensure(photo,['segment','hair'],{light:document.body.dataset.lightPreview==='true',notify:text=>{if(waiting===photo&&text)say(String(text));}}))
    .then(out=>{const maps=out?.maps;const ok=!!maps?.foreground?.length;found.set(photo,ok?maps:null);say(ok?'':'Chưa tìm được người trong ảnh nên chưa thêm viền nắng.');})
    .catch(()=>{found.set(photo,null);say('Chưa tìm được người trong ảnh nên chưa thêm viền nắng.');})
    .finally(()=>{if(waiting===photo)waiting=null;if(photo===currentSource()&&Core.active(P)&&typeof queue==='function')queue();});
  }
  return undefined;
 }
 // 32-bit FNV over the small guide picture: the same pixels at this stage → the same snapped mask.
 function hash(data){let a=0x811c9dc5|0;for(let i=0;i<data.length;i+=1)a=Math.imul(a^data[i],16777619);return a>>>0;}
 function guideOf(ctx,W,H){
  const k=Math.min(1,Core.GRID/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));
  if(k===1)return ctx.getImageData(0,0,W,H);
  const c=document.createElement('canvas');c.width=w;c.height=h;
  try{const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(ctx.canvas,0,0,W,H,0,0,w,h);return x.getImageData(0,0,w,h);}
  finally{c.width=c.height=0;}
 }
 function baseFor(maps,ctx,W,H){
  const guide=guideOf(ctx,W,H),key=hash(guide.data)+':'+guide.width+'x'+guide.height,hit=bases.find(e=>e.maps===maps&&e.key===key);
  if(hit)return hit.base;
  const base=Core.base(maps,guide);bases.unshift({maps,key,base});bases.length=Math.min(bases.length,2);fields.length=0;return base;
 }
 function fieldFor(base,p){
  const s=Core.settings(p),key=[s.angle,s.width,s.warm,s.glow].join(','),hit=fields.find(e=>e.base===base&&e.key===key);
  if(hit)return hit.field;
  const field=Core.field(base,p);fields.unshift({base,key,field});fields.length=Math.min(fields.length,2);return field;
 }
 function apply(ctx,W,H,p){
  if(!Core.active(p))return;
  const photo=currentSource();if(!photo)return;
  const pw=photo.naturalWidth||photo.width,ph=photo.naturalHeight||photo.height;
  // Only frames of this photo (preview, thumbnails, full-size save); anything else would not line up with its maps.
  if(!(pw>0&&ph>0)||Math.abs(W/H-pw/ph)>.01*(pw/ph))return;
  const maps=photoMaps(photo);if(!maps)return;
  try{
   const base=baseFor(maps,ctx,W,H);if(!base)return;
   const settings=Core.settings(p),field=fieldFor(base,p),box=field&&Core.bounds(field,W,H,{settings});if(!box)return;
   const [x0,y0,x1,y1]=box,image=ctx.getImageData(x0,y0,x1-x0,y1-y0);
   if(Core.render(image,field,{amount:p.rayRim,settings,frameWidth:W,frameHeight:H,x0,y0}))ctx.putImageData(image,x0,y0);
  }catch{/* A failure leaves the photo as it was instead of breaking the render. */}
 }
 const previous=bodyWarp;bodyWarp=function(c,W,H){const result=previous(c,W,H);apply(c,W,H,P);return result;};
 async function ready(limit=60000){if(waiting&&job)await Promise.race([job,new Promise(done=>setTimeout(done,limit))]);}
 root.RayRimLight={apply,ready,get busy(){return Core.active(P)&&!!waiting&&waiting===currentSource();},clearCache(){bases.length=0;fields.length=0;},get message(){return message;}};

 // ---- Controls ----
 const ARROWS=['↑','↗','→','↘','↓','↙','←','↖'];
 const show=(key,v)=>key==='rayRimAngle'?ARROWS[((Math.round(v/45)%8)+8)%8]+' '+Math.round(v)+'°':key==='rayRim'?(v>0?'+':'')+Math.round(v*100):String(Math.round(v*100));
 function syncRim(){
  for(const key of Object.keys(Core.defaults)){
   const v=Number.isFinite(Number(P[key]))?Number(P[key]):Core.defaults[key];
   for(const el of document.querySelectorAll('em[data-v="'+key+'"]'))el.textContent=show(key,v);
   for(const el of document.querySelectorAll('input[data-k="'+key+'"]'))if(document.activeElement!==el)el.value=v;
  }
  const on=Core.active(P);for(const el of document.querySelectorAll('[data-rim-more]'))el.hidden=!on;
  if(!on&&!waiting)say('');else say(message);
 }
 function row(key,label,lo,hi,step){
  const r=document.createElement('div');r.className='row';
  r.innerHTML='<div class="t"><span></span><em></em></div><input type="range">';
  r.querySelector('span').textContent=label;r.querySelector('em').dataset.v=key;
  const input=r.querySelector('input');Object.assign(input,{min:lo,max:hi,step});input.dataset.k=key;input.setAttribute('aria-label',label);
  input.addEventListener('input',()=>{P[key]=parseFloat(input.value);document.querySelectorAll('.roll').forEach(x=>x.classList.remove('on'));syncRim();if(typeof queue==='function')queue();});
  return r;
 }
 const status=()=>{const p=document.createElement('p');p.className='hint';p.dataset.rimStatus='';p.hidden=true;return p;};
 function build(){
  const film=document.getElementById('grpFilm');
  if(film){
   const main=row('rayRim','Viền nắng',0,1,.01),after=film.querySelector('input[data-k="nang"]')?.closest('.row');
   if(after)after.after(main);else film.append(main);main.after(status());
  }
  // The "Viền nắng" group of the Nắng tool (markup in the page, so the Nắng tool lists it next to Nắng tỏa / Vệt nắng).
  let g=document.getElementById('rimGroup');
  if(!g){
   const anchor=document.getElementById('leakModeSeg')?.closest('.grp')||document.getElementById('nangModeSeg')?.closest('.grp');
   if(anchor){g=document.createElement('div');g.className='grp';g.id='rimGroup';g.dataset.toolOnly='sun';const title=document.createElement('p');title.className='lbl';title.textContent='Viền nắng';g.append(title);anchor.after(g);g.hidden=document.body.dataset.editorTool!=='sun';}
  }
  if(g){
   const strength=row('rayRim','Cường độ viền nắng',0,1,.01);strength.classList.add('effect-strength');
   const more=document.createElement('div');more.dataset.rimMore='';
   more.append(row('rayRimFill','Nắng trên mặt và người',0,1,.01),row('rayRimHaze','Nắng phủ cả ảnh',0,1,.01),row('rayRimAngle','Hướng nắng',-180,180,1),row('rayRimWidth','Độ rộng viền',0,1,.01),row('rayRimWarm','Màu nắng (trắng → vàng cam)',0,1,.01),row('rayRimGlow','Quầng sáng quanh viền',0,1,.01));
   const hint=document.createElement('p');hint.className='hint';
   hint.textContent='AI tìm người và tóc ngay trên máy, rồi thêm nắng như thật: viền vàng nhạt ôm đúng mép người và từng sợi tóc, tóc ánh hổ phách như nắng xuyên qua, nắng ấm phủ lên mặt và người, và cả ảnh ấm lên với màn nắng mỏng từ phía mặt trời. Hướng nắng 0° là nắng từ trên/sau đầu; kéo sang trái/phải để nắng lệch về bên đó. Kéo "Nắng phủ cả ảnh" về 0 nếu chỉ muốn nắng trên người.';
   g.append(strength,status(),more,hint);
  }
  if(typeof syncControls==='function'){const original=syncControls;syncControls=function(...args){const result=original.apply(this,args);syncRim();return result;};}
  syncRim();
 }
 build();
})(typeof globalThis!=='undefined'?globalThis:this);
