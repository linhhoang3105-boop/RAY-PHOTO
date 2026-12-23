/* RAY "Tia nắng" (v220): gắn lõi RaySunRaysCore vào trình chỉnh ảnh.
   - Nhóm "Tia nắng" trong công cụ Nắng: cường độ (mở ra ở 0), hướng, độ xòe, độ dài, số tia, độ mềm, màu nắng, nắng phủ lên người.
   - Kéo cường độ lần đầu cho một ảnh: RAY tự tìm chỗ sáng nhất phía trên làm mặt trời.
   - Dời ngay trên ảnh (v221): kéo ở đâu thì cả chùm tia đi theo tay; nắm mặt trời thì dời nguồn nắng, tia tự quay vào ảnh;
     nắm nút ở đầu tia để đổi hướng và độ dài; hai ngón để dời, xoay, phóng to; chạm một cái để đặt mặt trời vào đó.
     Tia đã bấm Áp dụng vẫn dời được: kéo là nó được lấy lại từ lớp đã giữ.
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
 let message='',waiting=null;const guides=new WeakMap(),mattes=new WeakMap(),bases=new WeakMap(),placed=new WeakSet(),fields=[];let live=0,moving=false;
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
  const s=Core.settings(p),grid=live?LIVE:Core.GRID,key=[s.x,s.y,s.angle,s.spread,s.length,s.count,s.soft,s.seed].join(','),same=fields.filter(e=>e.photo===photo&&e.matte===matte),old=same.find(e=>e.key===key&&e.grid>=grid&&(moving||!e.quick));
  if(old)return old.field;
  let base=bases.get(photo);if(base?.matte!==matte){base={matte,at:Core.base(guideFor(photo),matte)};bases.set(photo,base);}
  const quick=!!live&&moving,open=same.find(e=>(quick||!e.quick)&&e.field.settings.x===s.x&&e.field.settings.y===s.y)?.field.open,field=Core.field(guideFor(photo),p,matte,{grid,open,base:base.at,quick});fields.unshift({photo,matte,key,grid,quick,field});fields.length=Math.min(fields.length,3);return field;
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
 root.RaySunRays={apply,ready,findSun,takeBack,clearCache(){fields.length=0;},get busy(){return Core.active(P)&&!!waiting&&waiting.photo===currentSource();},get message(){return message;}};

 // ---- Controls ----
 const signed=v=>(v>0?'+':'')+Math.round(v)+'°',show=(key,v)=>key==='rayTiaAngle'?signed(v):String(Math.round(v*100));
 function syncTia(){
  for(const key of Object.keys(Core.defaults)){
   const v=Number.isFinite(Number(P[key]))?Number(P[key]):Core.defaults[key];
   for(const el of document.querySelectorAll('em[data-v="'+key+'"]'))el.textContent=show(key,v);
   for(const el of document.querySelectorAll('input[data-k="'+key+'"]'))if(document.activeElement!==el)el.value=v;
  }
  const on=Core.active(P);for(const el of document.querySelectorAll('[data-tia-more]'))el.hidden=!on;
  const kept=on?null:applied();for(const el of document.querySelectorAll('[data-tia-kept]'))el.hidden=!kept;
  if(!on&&!waiting)say('');syncGuide();
 }
 const dragging=()=>{clearTimeout(live);live=setTimeout(()=>{live=0;moving=false;if(Core.active(P)&&typeof queue==='function')queue();},160);};
 const changed=label=>{syncTia();if(typeof queue==='function')queue();if(label)root.RaySession?.record?.(label);};
 function row(key,label,lo,hi,step){
  const r=document.createElement('div');r.className='row';
  r.innerHTML='<div class="t"><span></span><em></em></div><input type="range">';
  r.querySelector('span').textContent=label;r.querySelector('em').dataset.v=key;
  const input=r.querySelector('input');Object.assign(input,{min:lo,max:hi,step});input.dataset.k=key;input.setAttribute('aria-label',label);
  input.addEventListener('input',()=>{
   const was=Core.active(P),photo=currentSource();P[key]=parseFloat(input.value);
   if(key==='rayTia'&&!was&&Core.active(P)&&photo&&!placed.has(photo)&&P.rayTiaX===Core.defaults.rayTiaX&&P.rayTiaY===Core.defaults.rayTiaY)findSun();
   if(key==='rayTia'&&!was&&Core.active(P)&&placing())root.RayDateTap?.say?.('Kéo trên ảnh để dời tia nắng');moving=false;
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
  const tip=document.createElement('p');tip.className='hint light-move-hint';tip.textContent='Kéo trên ảnh để dời cả chùm tia. Nắm mặt trời để dời nguồn nắng, nắm nút tròn ở đầu tia để đổi hướng và độ dài; hai ngón để xoay, phóng to. Chạm một cái là mặt trời tới đó.';
  more.append(tip,tools,row('rayTiaAngle','Hướng tia',-180,180,1),row('rayTiaSpread','Độ xòe',0,1,.01),row('rayTiaLength','Độ dài tia',0,1,.01),row('rayTiaCount','Số tia (thưa → dày)',0,1,.01),row('rayTiaSoft','Mềm tia',0,1,.01),row('rayTiaWarm','Màu nắng (trắng → vàng cam)',0,1,.01),row('rayTiaFront','Nắng phủ lên người',0,1,.01));
  const hint=document.createElement('p');hint.className='hint';hint.textContent='Kéo Cường độ để bật. RAY tìm chỗ sáng nhất phía trên ảnh làm mặt trời rồi tỏa tia ra cảnh, dài ngắn không đều như nắng sớm lọt qua tán lá; tia nằm sau người. Tất cả tính trên máy.';
  const kept=document.createElement('div');kept.dataset.tiaKept='';kept.hidden=true;
  const keptTip=document.createElement('p');keptTip.className='hint light-move-hint';keptTip.textContent='Tia nắng đã áp dụng vẫn dời được: kéo trên ảnh, hoặc lấy lại để chỉnh mọi thanh.';
  const keptTools=document.createElement('div');keptTools.className='light-view-actions';const again=document.createElement('button');again.type='button';again.dataset.tia='again';again.textContent='✎ Chỉnh lại tia đã áp dụng';again.onclick=()=>{if(takeBack())changed('Chỉnh lại tia nắng');};keptTools.append(again);kept.append(keptTip,keptTools);
  g.append(strength,status,kept,more,hint);
  if(typeof syncControls==='function'){const original=syncControls;syncControls=function(...args){const result=original.apply(this,args);syncTia();return result;};}
 }

 // ---- Rays already applied: the last kept layer that holds some ----
 const scope=()=>Object.keys(root.RayAdjustScope?.defaults||{}).filter(k=>k!=='adjustRegionTargets'),whole=p=>(!p.adjustRegion||p.adjustRegion==='all')&&!p.adjustRegionStack?.length;
 function applied(){
  const layers=root.RayLayers;if(!layers?.capture||!currentSource())return null;const all=layers.capture();
  for(let i=all.length-1;i>=0;i--){const l=all[i];if(l.enabled===false||!Core.active(l.p))continue;
   // Taking them back must not change where they show: rays kept to one region bring that region along, or stay put.
   const alone=!layers.active({...l.p,rayTia:0}),free=!layers.active(P);if(l.aiComposer||!(free?alone||whole(l.p):whole(l.p)&&whole(P)))return null;
   return{layer:l,index:i,all,alone,free};}
  return null;
 }
 // The rays leave their layer and become the step in hand again, with every slider; the rest of the layer stays.
 function takeBack(){
  const at=Core.active(P)?null:applied();if(!at)return false;root.RaySession?.record?.();
  for(const key of Object.keys(Core.defaults))P[key]=at.layer.p[key]??Core.defaults[key];
  if(at.free)for(const key of scope())if(key in at.layer.p)P[key]=JSON.parse(JSON.stringify(at.layer.p[key]));
  root.RayLayers.restore(at.alone?at.all.filter((_,i)=>i!==at.index):at.all.map((l,i)=>i===at.index?{...l,p:{...l.p,rayTia:0}}:l));
  placed.add(currentSource());if(typeof syncControls==='function')syncControls();return true;
 }

 // ---- Moving the rays on the photo ----
 let surface=null,dot=null,knob=null,line=null,pressing=false;
 const placing=()=>!!currentSource()&&document.body.dataset.editorTool==='sun'&&root.RayControls?.captureSelection?.().lightName===NAME&&!document.querySelector('.film-workspace')?.classList.contains('is-result-preview');
 const subject=()=>!placing()?null:Core.active(P)?P:applied()?.layer.p||null;
 const FINGER=30,spots=(p,w,h)=>Core.handles(Core.settings(p),w,h);
 function syncGuide(){
  if(!surface)return;const p=subject(),g=p&&typeof bodyGeo==='function'?bodyGeo():null;surface.hidden=!g;if(!g)return;
  const wrap=surface.parentElement.getBoundingClientRect(),w=g.W*g.k,h=g.H*g.k,at=spots(p,w,h),q=Core.settings(p);
  Object.assign(surface.style,{left:g.ox-wrap.left+'px',top:g.oy-wrap.top+'px',width:w+'px',height:h+'px'});surface.classList.toggle('moving',pressing);
  // A sun outside the frame shows as a dot on the nearest edge.
  Object.assign(dot.style,{left:at.seen.x+'px',top:at.seen.y+'px'});dot.classList.toggle('outside',q.x<0||q.x>1||q.y<0||q.y>1);
  Object.assign(knob.style,{left:at.knob.x+'px',top:at.knob.y+'px'});
  const dx=at.knob.x-at.seen.x,dy=at.knob.y-at.seen.y;Object.assign(line.style,{left:at.seen.x+'px',top:at.seen.y+'px',width:Math.max(0,Math.hypot(dx,dy)-13)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'});
 }
 // A tap in the last few points before the edge puts the sun just outside the frame, where a hidden sun would be.
 const edge=v=>v<.02?-.04-(.02-v)*4:v>.98?1.04+(v-.98)*4:v;
 const sunTo=(x,y)=>{P.rayTiaX=Math.round(clamp(x,...Core.limits.rayTiaX)*1e4)/1e4;P.rayTiaY=Math.round(clamp(y,...Core.limits.rayTiaY)*1e4)/1e4;};
 const pointTo=(degrees,w,h)=>{P.rayTiaAngle=Math.round(Core.aim(P.rayTiaX,P.rayTiaY,w,h,degrees)*10)/10;};
 const follow=()=>{moving=true;dragging();changed();};
 // What a drag starts from. Applied rays are taken back now, so a mere touch changes nothing. However slowly the finger
 // goes, the whole drag is one step to undo.
 function begin(c){if(!Core.active(P)&&!takeBack())return false;c.release=root.RaySession?.suspendTransient?.();const w=c.g.W*c.g.k,h=c.g.H*c.g.k,q=Core.settings(P);placed.add(c.photo);Object.assign(c,{w,h,x:q.x,y:q.y,length:q.length,way:Core.direction(q,w,h),at:spots(P,w,h)});return true;}
 function bindGuide(){
  const wrap=document.getElementById('canvasWrap');if(!wrap||!root.RayControls?.bindTransform)return;
  surface=document.createElement('div');surface.id='sunRaysSurface';surface.className='light-move-surface';surface.hidden=true;surface.setAttribute('role','application');surface.setAttribute('aria-label','Kéo để dời tia nắng');
  line=document.createElement('i');line.className='sun-rays-line';dot=document.createElement('i');dot.className='sun-rays-dot';knob=document.createElement('i');knob.className='sun-rays-knob';
  knob.innerHTML='<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.2-5.1M19 3.5v4.2h-4.2"/></svg>';for(const el of [line,dot,knob]){el.setAttribute('aria-hidden','true');surface.append(el);}wrap.append(surface);
  const here=c=>c.photo===currentSource(),close=(c,label)=>{pressing=false;c.release?.();syncTia();if(here(c)&&label)root.RaySession?.record?.(label);};
  const middle=q=>({x:(q[0].clientX+q[1].clientX)/2,y:(q[0].clientY+q[1].clientY)/2}),span=q=>Math.max(20,Math.hypot(q[1].clientX-q[0].clientX,q[1].clientY-q[0].clientY)),tilt=q=>Math.atan2(q[1].clientY-q[0].clientY,q[1].clientX-q[0].clientX);
  root.RayControls.bindTransform(surface,{
   start(p){
    const now=subject(),g=now&&bodyGeo();if(!g)return null;const at={x:p.clientX-g.ox,y:p.clientY-g.oy},s=spots(now,g.W*g.k,g.H*g.k),toKnob=Math.hypot(at.x-s.knob.x,at.y-s.knob.y),toSun=Math.hypot(at.x-s.seen.x,at.y-s.seen.y);
    pressing=true;return{g,photo:currentSource(),from:at,far:false,what:toKnob<FINGER&&toKnob<=toSun?'way':toSun<FINGER?'sun':'rays',date:!!root.RayDateTap?.over?.(p.clientX,p.clientY)};
   },
   move(c,m){
    if(!here(c)||!c.far&&Math.hypot(m.dx,m.dy)<5)return;if(!c.far){if(!begin(c))return;c.far=true;}
    if(c.what==='way'){
     const x=c.at.knob.x+m.dx-c.at.sun.x,y=c.at.knob.y+m.dy-c.at.sun.y,r=Math.hypot(x,y),r0=Math.hypot(c.at.knob.x-c.at.sun.x,c.at.knob.y-c.at.sun.y);if(r<6)return;
     const turned=Math.atan2(y,x)-Math.atan2(c.at.knob.y-c.at.sun.y,c.at.knob.x-c.at.sun.x);pointTo(c.way+turned*180/Math.PI,c.w,c.h);P.rayTiaLength=Math.round(clamp(c.length+(r-r0)/(.4*c.at.D),0,1)*100)/100;
    }else{sunTo(c.x+m.dx/c.w,c.y+m.dy/c.h);if(c.what==='rays')pointTo(c.way,c.w,c.h);}
    follow();
   },
   end(c){
    if(c.cancelled||!here(c)){close(c,c.far?'Dời tia nắng':'');return;}
    if(c.far){close(c,c.what==='way'?'Đổi hướng tia nắng':'Dời tia nắng');return;}
    // A tap puts the sun there; with rays already applied it only shows a hidden date, as anywhere else on the photo.
    if(!Core.active(P)){close(c);root.RayDateTap?.show?.();return;}
    if(!c.date&&c.what==='rays'&&begin(c)){sunTo(edge(c.from.x/c.w),edge(c.from.y/c.h));changed();close(c,'Đặt mặt trời');}else close(c);
   },
   gesture:{
    start(q){const g=subject()&&bodyGeo();if(!g)return null;pressing=true;return{g,photo:currentSource(),far:false,mid:middle(q),span:span(q),tilt:tilt(q)};},
    move(c,q){
     if(!here(c))return;const m=middle(q),k=clamp(span(q)/c.span,.2,5),t=tilt(q)-c.tilt;
     if(!c.far){if(Math.hypot(m.x-c.mid.x,m.y-c.mid.y)<4&&Math.abs(k-1)<.03&&Math.abs(t)<.04||!begin(c))return;c.far=true;}
     // Both fingers carry the sun; twisting turns the rays around it and opening the fingers makes them longer.
     sunTo(c.x+(m.x-c.mid.x)/c.w,c.y+(m.y-c.mid.y)/c.h);pointTo(c.way+t*180/Math.PI,c.w,c.h);
     P.rayTiaLength=Math.round(clamp(((Core.REACH[0]+Core.REACH[1]*c.length)*k-Core.REACH[0])/Core.REACH[1],0,1)*100)/100;follow();
    },
    end(c){close(c,c.far?'Xoay / phóng tia nắng':'');}
   }
  });
  if(typeof syncOval==='function'){const original=syncOval;syncOval=function(...args){const result=original.apply(this,args);syncGuide();return result;};}
  root.addEventListener?.('resize',()=>syncGuide());
 }
 build();bindGuide();syncTia();
})(typeof globalThis!=='undefined'?globalThis:this);
