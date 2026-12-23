/* RAY "Tia nắng" (v220): gắn lõi RaySunRaysCore vào trình chỉnh ảnh.
   - Nhóm "Tia nắng" trong công cụ Nắng: cường độ (mở ra ở 0), hướng, độ xòe, độ dài, số tia, độ mềm, màu nắng, nắng phủ lên người.
   - Kéo cường độ lần đầu cho một ảnh: RAY tự tìm chỗ sáng nhất phía trên làm mặt trời. Chạm hoặc kéo trên ảnh để đặt lại.
   - Vẽ được ngay; vùng người (nhận diện dùng chung của RAY, chạy trên máy) tới sau thì tia tự lùi ra sau người.
   - Độ hở của tán lá đọc từ ảnh gốc, tính một lần cho mỗi ảnh: đổi màu phim không làm tia nhảy chỗ; video dùng khung đầu nên tia đứng yên.
   - Chạy trong bodyWarp, sau Nắng chiếu người: xem trước và bản lưu đủ cỡ dùng cùng một cách tính. Cường độ 0 không đổi điểm ảnh nào. */
(function(root){
 'use strict';
 const Core=root.RaySunRaysCore,Rim=root.RayRimLightCore,NAME='Tia nắng';
 if(!Core||typeof document==='undefined'||typeof bodyWarp!=='function'||typeof P!=='object'||!P)return;
 for(const [key,value]of Object.entries(Core.defaults))if(!Number.isFinite(Number(P[key])))P[key]=value;
 const currentSource=()=>{try{return typeof source!=='undefined'?source:null;}catch{return null;}};
 const filming=()=>!!document.body.classList?.contains('ray-video-mode');
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),GUIDE=640,LIVE=300;
 let message='',waiting=null;const guides=new WeakMap(),mattes=new WeakMap(),placed=new WeakSet(),fields=[];let live=0;
 function say(text){message=text||'';for(const el of document.querySelectorAll('[data-tia-status]')){el.textContent=message;el.hidden=!message;}}
 // A small copy of the original photo: where its light and its gaps are.
 function guideFor(photo){
  if(guides.has(photo))return guides.get(photo);
  const W=photo.naturalWidth||photo.width,H=photo.naturalHeight||photo.height,k=Math.min(1,GUIDE/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),c=document.createElement('canvas');c.width=w;c.height=h;
  try{const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(photo,0,0,w,h);const g=x.getImageData(0,0,w,h);guides.set(photo,g);return g;}
  finally{c.width=c.height=0;}
 }
 // The people in this photo as {data,width,height}; null without any (or in a video); undefined while RAY is looking.
 function matteFor(photo){
  if(filming())return null;
  if(mattes.has(photo))return mattes.get(photo);
  const hub=root.RayVision;if(!hub?.ensure){mattes.set(photo,null);return null;}
  if(waiting?.photo!==photo){
   say('Đang tìm người để tia nắng nằm sau người…');
   const job={photo};waiting=job;
   job.done=Promise.resolve().then(()=>hub.ensure(photo,['segment','hair'],{light:document.body.dataset.lightPreview==='true',notify:()=>{}}))
    .then(out=>{const maps=out?.maps;let matte=null;if(maps?.foreground?.length&&Rim?.base){const b=Rim.base(maps,guideFor(photo));if(b?.mask)matte={data:b.mask,width:b.width,height:b.height};}mattes.set(photo,matte);})
    .catch(()=>{mattes.set(photo,null);})
    .finally(()=>{if(waiting===job){waiting=null;say('');}fields.length=0;if(photo===currentSource()&&Core.active(P)&&typeof queue==='function')queue();});
  }
  return undefined;
 }
 async function ready(limit=60000){const job=waiting;if(!job)return false;await Promise.race([job.done,new Promise(done=>setTimeout(done,limit))]);return true;}
 function fieldFor(photo,matte,p){
  // While a finger is dragging, a coarser grid keeps up with it; the full one follows as soon as the finger rests.
  const s=Core.settings(p),grid=live?LIVE:Core.GRID,key=[s.x,s.y,s.angle,s.spread,s.length,s.count,s.soft,s.seed].join(','),same=fields.filter(e=>e.photo===photo&&e.matte===matte),old=same.find(e=>e.key===key&&e.grid>=grid);
  if(old)return old.field;
  const open=same.find(e=>e.field.settings.x===s.x&&e.field.settings.y===s.y)?.field.open,field=Core.field(guideFor(photo),p,matte,{grid,open});fields.unshift({photo,matte,key,grid,field});fields.length=Math.min(fields.length,3);return field;
 }
 function apply(ctx,W,H,p){
  if(!Core.active(p))return;
  const photo=currentSource();if(!photo)return;
  const pw=photo.naturalWidth||photo.width,ph=photo.naturalHeight||photo.height;
  if(!(pw>0&&ph>0)||Math.abs(W/H-pw/ph)>.01*(pw/ph))return;
  try{
   const field=fieldFor(photo,matteFor(photo)||null,p),settings=Core.settings(p),band=Math.max(64,Math.floor(4e6/W));
   // In bands: a full-size photo never needs its pixels twice in memory.
   for(let y=0;y<H;y+=band){const h=Math.min(band,H-y),image=ctx.getImageData(0,y,W,h);if(Core.render(image,field,{settings,frameWidth:W,frameHeight:H,y0:y}))ctx.putImageData(image,0,y);}
  }catch{/* A failure leaves the photo as it was instead of breaking the render. */}
 }
 const previous=bodyWarp;bodyWarp=function(c,W,H){const result=previous(c,W,H);apply(c,W,H,P);return result;};
 // Put the sun where the photo's own light comes from.
 function findSun(){const photo=currentSource();if(!photo)return false;const at=Core.guess(guideFor(photo));P.rayTiaX=Math.round(at.x*1000)/1000;P.rayTiaY=Math.round(at.y*1000)/1000;placed.add(photo);return true;}
 root.RaySunRays={apply,ready,findSun,clearCache(){fields.length=0;},get busy(){return Core.active(P)&&!!waiting&&waiting.photo===currentSource();},get message(){return message;}};

 // ---- Controls ----
 const signed=v=>(v>0?'+':'')+Math.round(v)+'°',show=(key,v)=>key==='rayTiaAngle'?signed(v):String(Math.round(v*100));
 function syncTia(){
  for(const key of Object.keys(Core.defaults)){
   const v=Number.isFinite(Number(P[key]))?Number(P[key]):Core.defaults[key];
   for(const el of document.querySelectorAll('em[data-v="'+key+'"]'))el.textContent=show(key,v);
   for(const el of document.querySelectorAll('input[data-k="'+key+'"]'))if(document.activeElement!==el)el.value=v;
  }
  const on=Core.active(P);for(const el of document.querySelectorAll('[data-tia-more]'))el.hidden=!on;
  if(!on&&!waiting)say('');syncGuide();
 }
 const dragging=()=>{clearTimeout(live);live=setTimeout(()=>{live=0;if(Core.active(P)&&typeof queue==='function')queue();},160);};
 const changed=label=>{syncTia();if(typeof queue==='function')queue();if(label)root.RaySession?.record?.(label);};
 function row(key,label,lo,hi,step){
  const r=document.createElement('div');r.className='row';
  r.innerHTML='<div class="t"><span></span><em></em></div><input type="range">';
  r.querySelector('span').textContent=label;r.querySelector('em').dataset.v=key;
  const input=r.querySelector('input');Object.assign(input,{min:lo,max:hi,step});input.dataset.k=key;input.setAttribute('aria-label',label);
  input.addEventListener('input',()=>{
   const was=Core.active(P),photo=currentSource();P[key]=parseFloat(input.value);
   if(key==='rayTia'&&!was&&Core.active(P)&&photo&&!placed.has(photo)&&P.rayTiaX===Core.defaults.rayTiaX&&P.rayTiaY===Core.defaults.rayTiaY)findSun();
   document.querySelectorAll('.roll').forEach(x=>x.classList.remove('on'));dragging();changed();
  });
  return r;
 }
 function build(){
  const g=document.getElementById('raysGroup');if(!g)return;
  const strength=row('rayTia','Cường độ tia nắng',0,1,.01);strength.classList.add('effect-strength');
  const status=document.createElement('p');status.className='hint';status.dataset.tiaStatus='';status.hidden=true;
  const more=document.createElement('div');more.dataset.tiaMore='';
  const tools=document.createElement('div');tools.className='light-view-actions';
  const button=(id,text,run)=>{const b=document.createElement('button');b.type='button';b.dataset.tia=id;b.textContent=text;b.onclick=run;tools.append(b);};
  button('find','☀ Tìm nắng trong ảnh',()=>{if(findSun())changed('Tìm nắng trong ảnh');});
  button('shuffle','↻ Đổi dáng tia',()=>{if(!currentSource())return;P.rayTiaSeed=P.rayTiaSeed%99+1;changed('Đổi dáng tia');});
  const tip=document.createElement('p');tip.className='hint light-move-hint';tip.textContent='Chạm hoặc kéo trên ảnh để đặt mặt trời. Kéo ra sát mép để nắng chiếu từ ngoài khung.';
  more.append(tools,tip,row('rayTiaAngle','Hướng tia',-90,90,1),row('rayTiaSpread','Độ xòe',0,1,.01),row('rayTiaLength','Độ dài tia',0,1,.01),row('rayTiaCount','Số tia (thưa → dày)',0,1,.01),row('rayTiaSoft','Mềm tia',0,1,.01),row('rayTiaWarm','Màu nắng (trắng → vàng cam)',0,1,.01),row('rayTiaFront','Nắng phủ lên người',0,1,.01));
  const hint=document.createElement('p');hint.className='hint';hint.textContent='Kéo Cường độ để bật. RAY tìm chỗ sáng nhất phía trên ảnh làm mặt trời rồi tỏa tia ra cảnh, dài ngắn không đều như nắng sớm lọt qua tán lá; tia nằm sau người. Tất cả tính trên máy.';
  g.append(strength,status,more,hint);
  if(typeof syncControls==='function'){const original=syncControls;syncControls=function(...args){const result=original.apply(this,args);syncTia();return result;};}
 }

 // ---- The sun on the photo: tap or drag anywhere to move it ----
 let surface=null,dot=null;
 const placing=()=>!!currentSource()&&Core.active(P)&&document.body.dataset.editorTool==='sun'&&root.RayControls?.captureSelection?.().lightName===NAME&&!document.querySelector('.film-workspace')?.classList.contains('is-result-preview');
 function syncGuide(){
  if(!surface)return;const g=placing()&&typeof bodyGeo==='function'?bodyGeo():null;surface.hidden=!g;if(!g)return;
  const wrap=surface.parentElement.getBoundingClientRect(),w=g.W*g.k,h=g.H*g.k;
  Object.assign(surface.style,{left:g.ox-wrap.left+'px',top:g.oy-wrap.top+'px',width:w+'px',height:h+'px'});
  // A sun outside the frame shows as a dot on the nearest edge.
  Object.assign(dot.style,{left:clamp(P.rayTiaX*w,14,w-14)+'px',top:clamp(P.rayTiaY*h,14,h-14)+'px'});dot.classList.toggle('outside',P.rayTiaX<0||P.rayTiaX>1||P.rayTiaY<0||P.rayTiaY>1);
 }
 // The last few points before the edge put the sun just outside the frame, where a hidden sun would be.
 const edge=v=>v<.02?-.04-(.02-v)*4:v>.98?1.04+(v-.98)*4:v;
 function bindGuide(){
  const wrap=document.getElementById('canvasWrap');if(!wrap||!root.RayControls?.bindDrag)return;
  surface=document.createElement('div');surface.id='sunRaysSurface';surface.className='light-move-surface';surface.hidden=true;surface.setAttribute('aria-label','Chạm hoặc kéo để đặt mặt trời');
  dot=document.createElement('i');dot.className='sun-rays-dot';dot.setAttribute('aria-hidden','true');surface.append(dot);wrap.append(surface);
  const put=(c,x,y)=>{P.rayTiaX=clamp(edge((x-c.g.ox)/(c.g.W*c.g.k)),-.3,1.3);P.rayTiaY=clamp(edge((y-c.g.oy)/(c.g.H*c.g.k)),-.3,1.3);dragging();changed();};
  root.RayControls.bindDrag(surface,{
   start(e){const g=placing()&&bodyGeo();if(!g)return null;const photo=currentSource(),c={g,photo};placed.add(photo);put(c,e.clientX,e.clientY);return c;},
   move(c,p){if(c.photo===currentSource())put(c,p.clientX,p.clientY);},
   end(c){if(c.photo===currentSource())root.RaySession?.record?.('Đặt mặt trời');}
  });
  if(typeof syncOval==='function'){const original=syncOval;syncOval=function(...args){const result=original.apply(this,args);syncGuide();return result;};}
 }
 build();bindGuide();syncTia();
})(typeof globalThis!=='undefined'?globalThis:this);
