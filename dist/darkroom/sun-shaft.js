/* RAY "Nắng chiếu người" (v207): gắn lõi RaySunShaftCore vào trình chỉnh ảnh.
   - Thanh "Nắng chiếu người" ở Chất phim (ngay dưới "Viền nắng") và nhóm "Nắng chiếu người" trong công cụ Nắng:
     cường độ, hướng nắng, độ rộng vệt, dời vệt, mềm mép, độ tối ngoài vệt, màu nắng, bóng đổ.
   - Bật lần đầu cho một ảnh: RAY tìm người, tóc/da và dáng người trên máy (dùng chung nhận diện của RAY, không tải
     thêm gì ngoài các mô hình RAY vẫn dùng), xong thì tự vẽ lại. Mép người bám sát từng sợi tóc nhờ cùng cách tách
     mép của Viền nắng. Cắt/xoay ảnh tạo ảnh nguồn mới nên người được tìm lại theo khung mới.
   - Chạy trong bodyWarp, sau Viền nắng và Màu da dưới ánh sáng (ánh nắng chiếu lên màu da đã chỉnh): xem trước và bản lưu đủ cỡ dùng cùng một cách tính.
   - Cường độ 0: không đọc, không đổi điểm ảnh nào (ảnh và công thức cũ giữ nguyên). */
(function(root){
 'use strict';
 const Core=root.RaySunShaftCore,Rim=root.RayRimLightCore;
 if(!Core||typeof document==='undefined'||typeof bodyWarp!=='function'||typeof P!=='object'||!P)return;
 for(const [key,value]of Object.entries(Core.defaults))if(!Number.isFinite(Number(P[key])))P[key]=value;
 const currentSource=()=>{try{return typeof source!=='undefined'?source:null;}catch{return null;}};
 const GUIDE=Rim?.GRID||640;
 let message='',waiting=null,job=null;const found=new WeakMap(),people=new WeakMap(),mattes=[],fields=[];
 function say(text){message=text||'';for(const el of document.querySelectorAll('[data-shaft-status]')){el.textContent=message;el.hidden=!message;}}
 // Person, hair/skin and pose for this photo: the shared recognition (cached per photo); undefined while it runs.
 function photoFind(photo){
  if(found.has(photo))return found.get(photo);
  const hub=root.RayVision;if(!hub?.ensure){found.set(photo,null);say('Máy này chưa chạy được nhận diện người nên chưa chiếu được nắng vào người.');return null;}
  if(waiting!==photo){
   waiting=photo;say('Đang tìm người trong ảnh… (lần đầu khoảng 10–20 giây)');
   job=Promise.resolve().then(()=>hub.ensure(photo,['segment','hair','pose'],{light:document.body.dataset.lightPreview==='true',notify:text=>{if(waiting===photo&&text)say(String(text));}}))
    .then(out=>{const maps=out?.maps,ok=!!maps?.foreground?.length;found.set(photo,ok?{maps,poses:Array.isArray(out.poses)?out.poses:[]}:null);say(ok?'':'Chưa tìm được người trong ảnh nên chưa chiếu được nắng.');})
    .catch(()=>{found.set(photo,null);say('Chưa tìm được người trong ảnh nên chưa chiếu được nắng.');})
    .finally(()=>{if(waiting===photo)waiting=null;if(photo===currentSource()&&Core.active(P)&&typeof queue==='function')queue();});
  }
  return undefined;
 }
 // The subject on the grid (who the light is for, where the feet are): depends on the maps only.
 function personFor(hit){if(people.has(hit))return people.get(hit);const b=Core.base(hit.maps,{poses:hit.poses});people.set(hit,b);return b;}
 // 32-bit FNV over the small guide picture: the same pixels at this stage → the same matte and tones.
 function hash(data){let a=0x811c9dc5|0;for(let i=0;i<data.length;i+=1)a=Math.imul(a^data[i],16777619);return a>>>0;}
 function guideOf(ctx,W,H){
  const k=Math.min(1,GUIDE/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));
  if(k===1)return ctx.getImageData(0,0,W,H);
  const c=document.createElement('canvas');c.width=w;c.height=h;
  try{const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(ctx.canvas,0,0,W,H,0,0,w,h);return x.getImageData(0,0,w,h);}
  finally{c.width=c.height=0;}
 }
 function matteFor(hit,ctx,W,H){
  const guide=guideOf(ctx,W,H),key=hash(guide.data)+':'+guide.width+'x'+guide.height,old=mattes.find(e=>e.hit===hit&&e.key===key);
  if(old)return old;
  let matte=null;try{matte=Rim?.base?Rim.base(hit.maps,guide):null;}catch{matte=null;}
  const entry={hit,key,guide,matte};mattes.unshift(entry);mattes.length=Math.min(mattes.length,2);fields.length=0;return entry;
 }
 function fieldFor(base,look,p){
  const s=Core.settings(p),key=[look.key,s.angle,s.width,s.shift,s.soft,s.shadow>.001].join(','),old=fields.find(e=>e.base===base&&e.key===key);
  if(old)return old.field;
  const field=Core.field(base,p,look.matte,look.guide);fields.unshift({base,key,field});fields.length=Math.min(fields.length,2);return field;
 }
 function apply(ctx,W,H,p){
  if(!Core.active(p))return;
  const photo=currentSource();if(!photo)return;
  const pw=photo.naturalWidth||photo.width,ph=photo.naturalHeight||photo.height;
  // Only frames of this photo (preview, thumbnails, full-size save); anything else would not line up with its maps.
  if(!(pw>0&&ph>0)||Math.abs(W/H-pw/ph)>.01*(pw/ph))return;
  const hit=photoFind(photo);if(!hit)return;
  try{
   const base=personFor(hit);if(!base)return;
   const look=matteFor(hit,ctx,W,H),settings=Core.settings(p),field=fieldFor(base,look,p),box=field&&Core.bounds(field,W,H);if(!box)return;
   const [x0,y0,x1,y1]=box,image=ctx.getImageData(x0,y0,x1-x0,y1-y0);
   if(Core.render(image,field,{amount:p.rayShaft,settings,frameWidth:W,frameHeight:H,x0,y0}))ctx.putImageData(image,x0,y0);
  }catch{/* A failure leaves the photo as it was instead of breaking the render. */}
 }
 const previous=bodyWarp;bodyWarp=function(c,W,H){const result=previous(c,W,H);apply(c,W,H,P);return result;};
 // Saving waits for this, so a quick save never loses the light.
 async function ready(limit=60000){if(waiting&&job)await Promise.race([job,new Promise(done=>setTimeout(done,limit))]);}
 root.RaySunShaft={apply,ready,get busy(){return Core.active(P)&&!!waiting&&waiting===currentSource();},clearCache(){mattes.length=0;fields.length=0;},get message(){return message;}};

 // ---- Controls ----
 const ARROWS=['↑','↗','→','↘','↓','↙','←','↖'];
 const show=(key,v)=>key==='rayShaftAngle'?ARROWS[((Math.round(v/45)%8)+8)%8]+' '+Math.round(v)+'°':key==='rayShaftShift'?(v>0?'+':'')+Math.round(v*100):key==='rayShaft'?(v>0?'+':'')+Math.round(v*100):String(Math.round(v*100));
 function syncShaft(){
  for(const key of Object.keys(Core.defaults)){
   const v=Number.isFinite(Number(P[key]))?Number(P[key]):Core.defaults[key];
   for(const el of document.querySelectorAll('em[data-v="'+key+'"]'))el.textContent=show(key,v);
   for(const el of document.querySelectorAll('input[data-k="'+key+'"]'))if(document.activeElement!==el)el.value=v;
  }
  const on=Core.active(P);for(const el of document.querySelectorAll('[data-shaft-more]'))el.hidden=!on;
  if(!on&&!waiting)say('');else say(message);
 }
 function row(key,label,lo,hi,step){
  const r=document.createElement('div');r.className='row';
  r.innerHTML='<div class="t"><span></span><em></em></div><input type="range">';
  r.querySelector('span').textContent=label;r.querySelector('em').dataset.v=key;
  const input=r.querySelector('input');Object.assign(input,{min:lo,max:hi,step});input.dataset.k=key;input.setAttribute('aria-label',label);
  input.addEventListener('input',()=>{P[key]=parseFloat(input.value);document.querySelectorAll('.roll').forEach(x=>x.classList.remove('on'));syncShaft();if(typeof queue==='function')queue();});
  return r;
 }
 const status=()=>{const p=document.createElement('p');p.className='hint';p.dataset.shaftStatus='';p.hidden=true;return p;};
 function build(){
  const film=document.getElementById('grpFilm');
  if(film){
   const main=row('rayShaft','Nắng chiếu người',0,1,.01),after=film.querySelector('input[data-k="rayRim"]')?.closest('.row')||film.querySelector('input[data-k="nang"]')?.closest('.row');
   if(after){const note=after.nextElementSibling?.dataset&&'rimStatus' in after.nextElementSibling.dataset?after.nextElementSibling:after;note.after(main);}else film.append(main);main.after(status());
  }
  // The "Nắng chiếu người" group of the Nắng tool (markup in the page, so the Nắng tool lists it with the other lights).
  let g=document.getElementById('shaftGroup');
  if(!g){
   const anchor=document.getElementById('rimGroup')||document.getElementById('leakModeSeg')?.closest('.grp');
   if(anchor){g=document.createElement('div');g.className='grp';g.id='shaftGroup';g.dataset.toolOnly='sun';const title=document.createElement('p');title.className='lbl';title.textContent='Nắng chiếu người';g.append(title);anchor.after(g);g.hidden=document.body.dataset.editorTool!=='sun';}
  }
  if(g){
   const strength=row('rayShaft','Cường độ nắng chiếu người',0,1,.01);strength.classList.add('effect-strength');
   const more=document.createElement('div');more.dataset.shaftMore='';
   more.append(row('rayShaftAngle','Hướng nắng',-180,180,1),row('rayShaftWidth','Độ rộng vệt nắng',0,1,.01),row('rayShaftShift','Dời vệt sang trái / phải',-1,1,.01),row('rayShaftSoft','Mềm mép vệt',0,1,.01),row('rayShaftDark','Độ tối ngoài vệt',0,1,.01),row('rayShaftWarm','Màu nắng (trắng → vàng cam)',0,1,.01),row('rayShaftShadow','Bóng đổ',0,1,.01));
   const hint=document.createElement('p');hint.className='hint';
   hint.textContent='AI tìm người ngay trên máy rồi chiếu một vệt nắng thẳng vào người, như nắng chiều lọt qua khe nhà: trong vệt nắng ấm vàng, người sáng rõ; ngoài vệt cảnh chìm vào bóng râm xanh lạnh. Khi ảnh thấy chân, nắng rọi xuống đất quanh chân và in bóng người theo hướng nắng. Hướng nắng 0° là nắng từ trên xuống; kéo sang trái/phải để nắng xiên từ bên đó. "Dời vệt" đẩy vệt nắng lệch khỏi người; "Độ tối ngoài vệt" về 0 nếu chỉ muốn thêm nắng mà không tối nền.';
   g.append(strength,status(),more,hint);
  }
  if(typeof syncControls==='function'){const original=syncControls;syncControls=function(...args){const result=original.apply(this,args);syncShaft();return result;};}
  syncShaft();
 }
 build();
})(typeof globalThis!=='undefined'?globalThis:this);
