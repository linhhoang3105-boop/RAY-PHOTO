/* RAY "Blur" (v215): gắn lõi RayLensBlurCore vào trình chỉnh ảnh.
   - Nút "Blur" riêng trên thanh công cụ (v216): năm kiểu (Xóa phông, Vòng tròn, Dải ngang, Chuyển động, Mờ ảo), chạm một
     kiểu là bật ngay; Độ mờ, cỡ vùng nét, mềm viền, hướng và đốm sáng chỉnh bằng thanh.
   - Chuyển động giữ nét theo người hoặc theo vòng (v216, thay "Mờ chuyển động" và "Độ mờ nền" của mục Vùng nét cũ; hai
     thanh cũ chỉ còn hiện khi mở bài đã dùng chúng).
   - Vòng tròn / Dải ngang như Tilt Shift của Instagram: chạm hoặc kéo trên ảnh để dời chỗ nét, hai ngón để đổi cỡ
     (và nghiêng dải). Lần đầu bật, chỗ nét tự đặt vào khuôn mặt nếu ảnh có mặt.
   - Xóa phông / Chuyển động theo người cần biết ai là người chính: dùng chung nhận diện của RAY (người, tóc, dáng) rồi khoanh kỹ bằng
     bộ khoanh vật có sẵn (tay giơ, túi, bó hoa cầm tay). Tất cả chạy trên máy, nhớ theo từng ảnh. Trong lúc tìm kỹ,
     bản tách người nhanh (person-quick.js) cho xem blur trước; tìm xong thì viền tự rõ lại. Lưu luôn chờ bản kỹ.
   - Chạy trong bodyWarp, sau các đèn (nắng, viền nắng…) và trước màu phim: hạt phim phủ đều lên cả nền mờ như ảnh
     chụp thật. Xem trước và bản lưu đủ cỡ dùng cùng một cách tính.
   - Video: cùng năm kiểu, vẽ bằng lens-blur-gl.js; người được theo trong từng khung (frame(), video-editor.js gọi).
   - Độ mờ 0: không đọc, không đổi điểm ảnh nào. */
(function(root){
 'use strict';
 const Core=root.RayLensBlurCore,Rim=root.RayRimLightCore,Person=root.RaySunShaftCore;
 if(!Core||typeof document==='undefined'||typeof bodyWarp!=='function'||typeof P!=='object'||!P)return;
 for(const [key,value]of Object.entries(Core.defaults))if(!Number.isFinite(Number(P[key])))P[key]=value;
 const currentSource=()=>{try{return typeof source!=='undefined'?source:null;}catch{return null;}};
 const GUIDE=Rim?.GRID||Core.GRID,STRIP=768,KEEP=2,NOBODY='Chưa thấy người trong ảnh. Chọn Vòng tròn, hoặc Chuyển động · Giữ nét trong vòng, rồi chạm vào chỗ muốn nét.';
 const NOBODY_VIDEO='Chưa thấy người trong khung hình này. Tua tới chỗ có người, hoặc chọn Vòng tròn, Chuyển động · Giữ nét trong vòng.',EMPTY_VIDEO='Khung này không có người, nên cả khung là phông nền mờ.',NO_GL='Trình duyệt này chưa vẽ được blur cho video. Blur vẫn dùng được cho ảnh.';
 let message='',waiting=null,idle=0;const found=new WeakMap(),drafts=new WeakMap(),looks=[];
 const filming=()=>!!document.body.classList?.contains('ray-video-mode');
 function say(text){message=text||'';for(const el of document.querySelectorAll('[data-blur-status]')){el.textContent=message;el.hidden=!message;}}
 const light=()=>document.body.dataset.lightPreview==='true';
 function small(photo,most,box){const W=photo.naturalWidth||photo.width,H=photo.naturalHeight||photo.height,x0=box?box.x*W:0,y0=box?box.y*H:0,w=box?box.width*W:W,h=box?box.height*H:H,k=Math.min(1,most/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(2,Math.round(w*k));c.height=Math.max(2,Math.round(h*k));const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(photo,x0,y0,w,h,0,0,c.width,c.height);return c;}
 // The main figure of this photo: RAY's shared body map, completed by the finer object segmenter (a raised arm, a bag,
 // flowers in the hands). Cached per photo; undefined while it runs, null when nobody was found.
 async function look(photo,tell){
  const out=await root.RayVision.ensure(photo,['segment','hair','pose'],{light:light(),notify:tell}),maps=out?.maps,poses=Array.isArray(out?.poses)?out.poses:[];
  if(!maps?.foreground?.length||!Person?.base)throw new Error('no body map');
  const rough=Person.base(maps,{poses});if(!rough)return null;
  let full=maps;const ask=root.RayRemoveAI?.outlines,points=ask?Core.points(rough,poses):[];
  if(points.length){
   // A figure small in the frame is outlined from a cut-out round it; fingers reaching past the figure are asked about too.
   const w=photo.naturalWidth||photo.width,h=photo.naturalHeight||photo.height,box=Core.closeup(rough,w/h),hands=Core.hands(rough,poses),inside=q=>box?{x:(q.x-box.x)/box.width,y:(q.y-box.y)/box.height}:q,all=[...points,...hands.flat()].filter(q=>{const p=inside(q);return p.x>0&&p.x<1&&p.y>0&&p.y<1;});let c=null;
   try{tell('Đang khoanh rõ người và đồ cầm tay…');c=small(photo,1024,box);const got=(await ask(c,all.map(inside),()=>{})).map((piece,i)=>({...piece,box,point:all[i]})),of=q=>got[all.indexOf(q)];full=Core.outline(maps,points.map(of).filter(Boolean),rough,hands.map(pair=>pair.map(of)).filter(pair=>pair.every(Boolean)));}
   catch{/* the body map alone still works */}finally{if(c)c.width=c.height=0;}
  }
  const person=full===maps?rough:Person.base(full,{poses})||rough;
  return{maps:full,person};
 }
 // A first look within about a second: only where the person is. The full search replaces it.
 async function draft(photo){
  const quick=root.RayPersonQuick,GL=root.RayLensBlurGL;if(!quick||!GL||!Person?.base)return null;
  const w=photo.naturalWidth||photo.width,h=photo.naturalHeight||photo.height,seen=await GL.follow((image,box)=>quick.mask(image,box)).step(photo,w/h);if(!seen)return null;
  const maps={width:seen.width,height:seen.height,foreground:seen.data},person=Person.base(maps,{});return person?{maps,person,draft:true}:null;
 }
 function photoFind(photo,quiet=false){
  if(found.has(photo))return found.get(photo);
  if(!root.RayVision?.ensure){found.set(photo,null);return null;}
  if(waiting?.photo===photo){if(!quiet&&waiting.quiet){waiting.quiet=false;say(waiting.text);}return undefined;}
  const job=waiting={photo,quiet,text:'Đang tìm người trong ảnh… (lần đầu khoảng 10–20 giây)'};if(!quiet)say(job.text);
  const tell=text=>{if(waiting!==job||!text||job.early)return;job.text=String(text);if(!job.quiet)say(job.text);};
  const redraw=()=>{if(photo===currentSource()&&Core.active(P)&&Core.needsPerson(P)){syncBlur();if(typeof queue==='function')queue();}};
  const early=draft(photo).catch(()=>null);
  early.then(hit=>{if(!hit||found.has(photo)||waiting!==job)return;drafts.set(photo,hit);job.early=true;job.text='Đang làm nét viền người và đồ cầm tay…';if(!job.quiet)say(job.text);redraw();});
  job.done=Promise.resolve().then(()=>look(photo,tell)).then(hit=>{found.set(photo,hit);if(waiting===job)say('');}).catch(async()=>{
    // The full search could not run (a model that will not load here): the quick outline is still better than no blur.
    found.set(photo,await early);if(waiting===job)say('');})
   .finally(()=>{drafts.delete(photo);if(waiting===job)waiting=null;redraw();});
  return undefined;
 }
 function hash(data){let a=0x811c9dc5|0;for(let i=0;i<data.length;i++)a=Math.imul(a^data[i],16777619);return a>>>0;}
 function guideOf(ctx,W,H){
  const k=Math.min(1,GUIDE/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));
  if(k===1)return ctx.getImageData(0,0,W,H);
  const c=document.createElement('canvas');c.width=w;c.height=h;
  try{const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(ctx.canvas,0,0,W,H,0,0,w,h);return x.getImageData(0,0,w,h);}
  finally{c.width=c.height=0;}
 }
 // People added to the photo (RayCompose) belong to the sharp side too; the recognition only ever saw the original photo.
 function withPasted(hit,W,H){
  const alpha=root.RayCompose?.pastedAlpha;if(!alpha)return hit;
  if(!hit){const k=512/Math.max(W,H),maps={width:Math.max(2,Math.round(W*k)),height:Math.max(2,Math.round(H*k))};const here=alpha(maps.width,maps.height);maps.foreground=here||alpha(maps.width,maps.height,true);const person=maps.foreground&&Person?.base?Person.base(maps,{}):null;
   // The only person is being dragged right now: the whole backdrop stays blurred while they are lifted off the photo.
   if(person&&!here){person.mask.fill(0);maps.foreground.fill(0);}return person?{maps,person}:null;}
  const {maps,person}=hit,wide=alpha(maps.width,maps.height),own=wide&&person?.mask?alpha(person.width,person.height):null;if(!own)return hit;
  const mask=Float32Array.from(person.mask,(v,i)=>Math.max(v,own[i]/255));let top=person.top,bottom=person.bottom;for(let i=0;i<own.length;i++)if(own[i]>128){const y=Math.floor(i/person.width);if(y<top)top=y;if(y>bottom)bottom=y;}
  return{maps:{...maps,foreground:Uint8Array.from(maps.foreground,(v,i)=>Math.max(v,wide[i]))},person:{...person,mask,top,bottom}};
 }
 // v224: in Thay nền the cut-out person can be moved, resized or hidden; the recognition only knows where they stood in the
 // original photo. Their own cut-out, at its new place, is the sharp side then, and no search has to run.
 let moved=null;
 function movedPerson(W,H){
  const at=root.RayCompose?.movedSubject?.(W,H);if(!at)return undefined;if(moved?.key===at.key)return moved.hit;
  const k=512/Math.max(W,H),maps={width:Math.max(2,Math.round(W*k)),height:Math.max(2,Math.round(H*k))};maps.foreground=at.alpha(maps.width,maps.height);const person=Person?.base?Person.base(maps,{}):null;
  if(person&&at.gone){person.mask.fill(0);maps.foreground.fill(0);}moved={key:at.key,hit:person?{maps,person}:null};return moved.hit;
 }
 // The same pixels at this stage → the same colours, outline and blurred copies; only the last KEEP pictures are held.
 function lookOf(hit,ctx,W,H,who=''){
  const guide=guideOf(ctx,W,H),key=hash(guide.data)+':'+guide.width+'x'+guide.height+who,at=looks.findIndex(e=>e.hit===hit&&e.key===key);
  if(at>=0){const [e]=looks.splice(at,1);looks.unshift(e);return e;}
  const all=who?withPasted(hit,W,H):hit;let matte=null;if(all)try{matte=Rim?.base?Rim.base(all.maps,guide):null;}catch{matte=null;}
  const e={hit,key,base:Core.base(guide,all?.person||null,matte),field:null};looks.unshift(e);looks.length=Math.min(looks.length,KEEP);return e;
 }
 function pastedNow(alone){const alpha=root.RayCompose?.pastedAlpha;return alpha?.(64,64)?':pasted':alone&&alpha?.(64,64,true)?':lifted':'';}
 function rest(){if(typeof setTimeout!=='function')return;clearTimeout(idle);idle=setTimeout(()=>{looks.length=0;},60000);}
 function apply(ctx,W,H,p){
  if(!Core.active(p))return;
  const photo=currentSource();if(!photo)return;
  const pw=photo.naturalWidth||photo.width,ph=photo.naturalHeight||photo.height;
  // Only frames of this photo (preview, thumbnails, full-size save); anything else would not line up with its maps.
  if(!(pw>0&&ph>0)||Math.abs(W/H-pw/ph)>.01*(pw/ph))return;
  if(filming()){applyVideo(ctx,W,H,p,photo);return;}
  let hit=null,who='';if(Core.needsPerson(p)){const here=movedPerson(W,H);hit=here!==undefined?here:photoFind(photo)||drafts.get(photo)||null;who=pastedNow(!hit);if(!hit&&!(who&&(here!==undefined||found.has(photo))))return;}
  try{
   const e=lookOf(hit,ctx,W,H,who);if(!e.base)return;
   const field=e.field=Core.field(e.base,p,e.field);if(!field)return;
   // Strips keep a full-size save from holding a second copy of the whole picture.
   for(let y0=0;y0<H;y0+=STRIP){const image=ctx.getImageData(0,y0,W,Math.min(STRIP,H-y0));if(Core.render(image,field,{frameWidth:W,frameHeight:H,x0:0,y0}))ctx.putImageData(image,0,y0);}
   rest();
  }catch{/* A failure leaves the photo as it was instead of breaking the render. */}
 }
 // ---- Video ----
 // The person is looked for in every frame that is drawn. Time comes from the video editor, so a frame is laid over its
 // own outline: frame() is awaited before a frame of the playback or of the saved file is drawn.
 let stage,tracker=null,shown=null,asking=null,wanted=false,behind=false;
 function gpu(){
  if(stage&&!stage.lost)return stage;if(stage===null)return null;
  try{stage=root.RayLensBlurGL?.create(document.createElement('canvas'))||null;}catch{stage=null;}return stage;
 }
 const timeNow=()=>Number(root.RayVideoEditor?.time)||0;
 function frame(image,time=timeNow()){
  if(!wanted||!root.RayLensBlurGL||!root.RayPersonQuick)return Promise.resolve(null);
  if(asking)return asking.then(()=>shown?.time===time&&shown.image===currentSource()?shown.person:frame(image,time));
  const photo=currentSource(),w=image.width,h=image.height;wanted=false;
  tracker=tracker||root.RayLensBlurGL.follow((picture,box)=>root.RayPersonQuick.mask(picture,box));
  if(!shown||shown.image!==photo||time<shown.time-.001||time>shown.time+.6){tracker.reset();if(shown?.image!==photo)shown=null;}
  const before=shown;if(!before)say('Đang tìm người trong video…');
  return asking=tracker.step(image,w/h).then(person=>{
   // Somebody who turns away or is hidden for a moment keeps the last outline; once really gone, all of the scene is backdrop.
   const last=person?time:before?.last,held=!person&&before?.held&&Math.abs(time-last)<.4?before.held:null;
   shown={image:photo,time,last,held:person||held||(before?.held&&Number.isFinite(last)?{...before.held,data:new Uint8Array(before.held.data.length),feet:0}:null)};shown.person=shown.held;say(!shown.person?NOBODY_VIDEO:!person&&!held&&!root.RayVideoEditor?.playing?EMPTY_VIDEO:'');return shown.person;
  }).catch(()=>{shown={image:photo,time,last:before?.last,held:before?.held||null,person:before?.person||null};say(shown.person?'':'Chưa tách được người trong video. Thử lại sau ít giây.');return shown.person;}).finally(()=>{asking=null;});
 }
 function applyVideo(ctx,W,H,p,photo){
  const gl=gpu();if(!gl){say(NO_GL);return;}
  let person=null;
  if(Core.needsPerson(p)){
   const time=timeNow(),mine=shown?.image===photo?shown:null;wanted=true;behind=!mine||mine.time!==time;
   if(behind&&!root.RayVideoEditor?.exporting&&!root.RayVideoEditor?.playing&&!asking)frame(photo,time).then(()=>{if(photo===currentSource()&&filming()&&typeof queue==='function')queue();});
   // An outline from another moment would sit beside the person: better sharp for an instant than blurred in the wrong place.
   person=mine&&(!behind||Math.abs(mine.time-time)<.25)?mine.person:null;if(!person)return;
  }
  let out=null;try{out=gl.draw(ctx.canvas,W,H,p,person);}catch(error){root.console?.warn?.('RAY blur video',error);stage=null;}
  if(!out)return;ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='copy';ctx.drawImage(out,0,0,W,H);ctx.restore();
 }
 const previous=bodyWarp;bodyWarp=function(c,W,H){const result=previous(c,W,H);apply(c,W,H,P);return result;};
 // Saving waits for a search a blur on this photo is asking for, so the file is never written without its blur.
 async function ready(limit=60000){const job=waiting;if(!job||job.quiet)return false;await Promise.race([job.done,new Promise(done=>setTimeout(done,limit))]);return true;}
 // The figure with what they hold, for other tools: a promise of {maps,person}, or null when nobody is in the photo.
 const figure=photo=>{const hit=photoFind(photo,true);return hit!==undefined?Promise.resolve(hit):waiting.done.then(()=>found.get(photo)||null);};
 root.RayLensBlur={apply,ready,frame,figure,follows:()=>wanted,get behind(){return wanted&&behind;},get looking(){return!!asking;},clearCache(){looks.length=0;},get busy(){return!!waiting&&!waiting.quiet&&waiting.photo===currentSource();},get message(){return message;}};

 // ---- Where the sharp spot starts: on the face ----
 const auto=new WeakMap(),mark=()=>[P.rayBlurX,P.rayBlurY,P.rayBlurSize,P.rayBlurAngle].join('/'),START=['rayBlurX','rayBlurY','rayBlurSize','rayBlurAngle'].map(k=>Core.defaults[k]).join('/');
 const free=photo=>mark()===START||mark()===auto.get(photo);
 function placeOn(photo,faces,style){
  const boxes=(Array.isArray(faces)?faces:[]).map(f=>{const q=(Array.isArray(f)?f:[]).filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y));if(q.length<4)return null;const xs=q.map(p=>p.x),ys=q.map(p=>p.y),b={l:Math.min(...xs),r:Math.max(...xs),t:Math.min(...ys),b:Math.max(...ys)};b.area=(b.r-b.l)*(b.b-b.t);return b;}).filter(Boolean).sort((a,b)=>b.area-a.area);
  if(!boxes.length)return false;
  // Friends standing together share the sharp spot; a small face far behind does not pull it away.
  const near=boxes.filter(b=>b.area>=.45*boxes[0].area),l=Math.min(...near.map(b=>b.l)),r=Math.max(...near.map(b=>b.r)),t=Math.min(...near.map(b=>b.t)),b=Math.max(...near.map(q=>q.b));
  const w=photo.naturalWidth||photo.width,h=photo.naturalHeight||photo.height,D=Math.max(w,h),across=(r-l)*w/D/2,down=(b-t)*h/D/2,clamp=(v,a,c)=>Math.max(a,Math.min(c,v)),round=v=>Math.round(v*1000)/1000;
  // The round spot of "Chuyển động" takes in head and shoulders: a streak through the chest would tear the person apart.
  const far=style==='sweep'?4.6:2.5,lower=style==='sweep'?1.1*(b-t):0;
  P.rayBlurX=round(clamp((l+r)/2,0,1));P.rayBlurY=round(clamp((t+b)/2+lower,0,1));
  P.rayBlurSize=round(style!=='band'?clamp((far*Math.max(across,down)-.04)/.42,.2,.85):clamp((2.4*down-.02)/.3,.2,.85));auto.set(photo,mark());return true;
 }
 function faceFirst(style){
  const photo=currentSource();if(!photo||!free(photo))return;
  if(filming()){
   // In a video the figure of this frame tells where the face is: near the top of it.
   wanted=true;frame(photo).then(person=>{wanted=false;const b=person?.box;if(!b||photo!==currentSource()||!free(photo)||Core.settings(P).style!==style||!Core.active(P))return;
    const round=v=>Math.round(v*1000)/1000;P.rayBlurX=round(b.x+b.width/2);P.rayBlurY=round(b.y+Math.min(.5,b.height>.7?.3:.2)*b.height);auto.set(photo,mark());syncAll();if(typeof queue==='function')queue();});return;
  }
  const hub=root.RayVision,known=hub?.peek?.(photo)?.faces;if(placeOn(photo,known,style)||!hub?.ensure||hub.has?.(photo,'face'))return;
  hub.ensure(photo,['face'],{light:light()}).then(out=>{if(photo!==currentSource()||!free(photo)||Core.settings(P).style!==style||!Core.active(P))return;if(placeOn(photo,out?.faces,style)){syncAll();if(typeof queue==='function')queue();}}).catch(()=>{});
 }

 // ---- Controls ----
 const STYLE=[['subject','Xóa phông','<circle cx="28" cy="13" r="6"/><path d="M16 33c1-9 6-12 12-12s11 3 12 12"/><g class="soft"><circle cx="9" cy="10" r="4"/><circle cx="48" cy="8" r="3"/><circle cx="49" cy="24" r="4"/></g>'],
  ['circle','Vòng tròn','<circle cx="28" cy="18" r="9"/><circle class="soft" cx="28" cy="18" r="15" stroke-dasharray="3 3"/>'],
  ['band','Dải ngang','<path d="M5 13H51M5 23H51"/><path class="soft" d="M5 6H51M5 30H51" stroke-dasharray="3 3"/>'],
  ['motion','Chuyển động','<circle cx="33" cy="11" r="5"/><path d="M24 32c0-8 4-13 9-13s9 5 9 13"/><path class="soft" d="M4 9H20M8 17H22M4 25H18"/>'],
  ['dream','Mờ ảo','<circle cx="28" cy="18" r="6"/><g class="soft"><circle cx="28" cy="18" r="11"/><circle cx="28" cy="18" r="16"/></g>']];
 const START_AT={subject:.6,circle:.6,band:.6,motion:.5,sweep:.5,dream:.5};
 const HINT={subject:'Người đứng nét, nền mờ như chụp bằng ống kính chân dung. Đèn và nắng lọt phía sau nở thành đốm tròn. Khi ảnh thấy chân, mặt đất chỗ đứng còn nét rồi mờ dần ra xa.',
  circle:'Như Tilt Shift tròn của Instagram: nét trong vòng, mờ dần ra ngoài. Chạm hoặc kéo trên ảnh để dời vòng, dùng hai ngón để phóng to thu nhỏ.',
  band:'Như Tilt Shift dải của Instagram: nét trong dải, mờ hai bên. Chạm hoặc kéo trên ảnh để dời dải, dùng hai ngón để đổi cỡ và nghiêng dải.',
  motion:'Nền kéo thành vệt như lia máy theo người đang đi, người vẫn đứng nét. Đổi "Hướng vệt" để vệt chạy ngang, chéo hoặc dọc.',
  sweep:'Nền kéo thành vệt quanh một vòng nét, như xe hay cảnh đang lướt qua. Chạm hoặc kéo trên ảnh để dời vòng, dùng hai ngón để đổi cỡ, đổi "Hướng vệt" để vệt chạy chéo.',
  dream:'Cả ảnh mềm lại, vùng sáng tỏa nhẹ như gắn kính mờ trước ống kính. Mắt và nét mặt vẫn còn thấy rõ.'};
 const FOR={rayBlurSize:['circle','band','sweep'],rayBlurSoft:['circle','band','sweep'],rayBlurAngle:['band','motion','sweep'],rayBlurLights:['subject','circle','band','motion','sweep']};
 // One button for the camera movement; what stays sharp is chosen under it.
 const MOVING=['motion','sweep'],KEEP_SHARP=[['motion','Giữ nét người'],['sweep','Giữ nét trong vòng']];let moving='motion';
 const show=(key,v)=>key==='rayBlurAngle'?(v>0?'+':'')+Math.round(v)+'°':String(Math.round(v*100));
 const drop=()=>document.querySelectorAll('.roll').forEach(x=>x.classList.remove('on'));
 function row(key,label,lo,hi,step){
  const r=document.createElement('div');r.className='row';r.dataset.blurRow=key;
  r.innerHTML='<div class="t"><span></span><em></em></div><input type="range">';
  r.querySelector('span').textContent=label;r.querySelector('em').dataset.v=key;
  const input=r.querySelector('input');Object.assign(input,{min:lo,max:hi,step});input.dataset.k=key;input.setAttribute('aria-label',label);
  input.addEventListener('input',()=>{P[key]=parseFloat(input.value);drop();syncBlur();if(typeof queue==='function')queue();});
  return r;
 }
 function syncAll(){if(typeof syncControls==='function')syncControls();else syncBlur();}
 function choose(style){
  if(!currentSource())return;
  if(!style){P.rayBlur=0;say('');}
  else{
   const on=Core.active(P),before=Core.settings(P).style;
   if(on&&before===style)return;
   const turns=s=>s==='band'?1:MOVING.includes(s)?2:0;
   P.rayBlurStyle=Core.STYLES.indexOf(style);if(!on)P.rayBlur=START_AT[style];
   if(turns(before)!==turns(style))P.rayBlurAngle=0;
   if(Core.radii({style,size:0,soft:0}))faceFirst(style);
  }
  drop();syncAll();if(typeof queue==='function')queue();
 }
 function syncBlur(){
  for(const key of Object.keys(Core.defaults)){
   const v=Number.isFinite(Number(P[key]))?Number(P[key]):Core.defaults[key];
   for(const el of document.querySelectorAll('em[data-v="'+key+'"]'))el.textContent=show(key,v);
   for(const el of document.querySelectorAll('input[data-k="'+key+'"]'))if(document.activeElement!==el)el.value=v;
  }
  const on=Core.active(P),style=Core.settings(P).style;if(on&&MOVING.includes(style))moving=style;
  for(const b of document.querySelectorAll('[data-blur-style]')){const own=b.dataset.blurStyle,chosen=own===(!on?'':MOVING.includes(style)?'motion':style);b.classList.toggle('on',chosen);b.setAttribute('aria-pressed',String(chosen));}
  for(const b of document.querySelectorAll('[data-blur-keep]')){const chosen=on&&b.dataset.blurKeep===style;b.classList.toggle('on',chosen);b.setAttribute('aria-pressed',String(chosen));}
  for(const el of document.querySelectorAll('[data-blur-moving]'))el.hidden=!on||!MOVING.includes(style);
  for(const el of document.querySelectorAll('[data-blur-more]'))el.hidden=!on;
  // "Độ mờ nền" and the older motion blur only show for a work saved with them, so they can still be turned down.
  for(const el of document.querySelectorAll('[data-old-blur]'))el.hidden=!(Number(P[el.dataset.oldBlur])>.001);
  for(const el of document.querySelectorAll('[data-blur-row]')){const list=FOR[el.dataset.blurRow];if(list)el.hidden=!list.includes(style);}
  for(const el of document.querySelectorAll('[data-blur-amount]'))el.textContent=MOVING.includes(style)?'Mờ chuyển động':'Độ mờ';
  for(const el of document.querySelectorAll('[data-blur-angle]'))el.textContent=style==='band'?'Nghiêng dải':'Hướng vệt';
  for(const el of document.querySelectorAll('[data-blur-hint]'))el.textContent=on?HINT[style]:'Chọn một kiểu để làm mờ. RAY tính ngay trên máy, ảnh không gửi đi đâu.';
  const photo=currentSource();
  if(on&&filming()){if(stage===null)say(NO_GL);else if(!Core.needsPerson(P)&&!asking)say('');}else if(!on||!Core.needsPerson(P))say('');else if(waiting&&waiting.photo===photo)say(waiting.text);else say(photo&&found.get(photo)===null&&!root.RayCompose?.capture?.().people.some(p=>!p.hidden)?NOBODY:'');
  syncGuide();
 }

 // ---- The guide on the photo (circle / band) ----
 let guide=null,svg=null,pressing=false;
 const guiding=()=>{const s=Core.settings(P);return!!currentSource()&&Core.active(P)&&(Core.round(s)||s.style==='band')&&document.body.dataset.editorTool==='blur'?s:null;};
 function syncGuide(){
  if(!guide)return;const s=guiding(),g=s&&typeof bodyGeo==='function'?bodyGeo():null;guide.hidden=!g;if(!g)return;
  const wrap=guide.parentElement.getBoundingClientRect(),w=g.W*g.k,h=g.H*g.k,D=Math.max(w,h),r=Core.radii(s),x=s.x*w,y=s.y*h;
  Object.assign(guide.style,{left:g.ox-wrap.left+'px',top:g.oy-wrap.top+'px',width:w+'px',height:h+'px'});svg.setAttribute('viewBox','0 0 '+w+' '+h);guide.classList.toggle('moving',pressing);
  const line=(d,edge)=>'<path class="'+edge+'" d="M'+(-2*D)+' '+d+'H'+2*D+'"/>',ring=(q,edge)=>'<circle class="'+edge+'" r="'+q+'"/>',a=r.r0*D,b=r.r1*D;
  svg.innerHTML='<g transform="translate('+x+' '+y+') rotate('+(s.style==='band'?s.angle:0)+')">'+(Core.round(s)?ring(a,'sharp')+ring(b,'fade'):line(-a,'sharp')+line(a,'sharp')+line(-b,'fade')+line(b,'fade'))+'<circle class="dot" r="4"/></g>';
 }
 function bindGuide(){
  const wrap=document.getElementById('canvasWrap');if(!wrap||!root.RayControls?.bindTransform)return;
  guide=document.createElement('div');guide.id='blurGuide';guide.hidden=true;guide.setAttribute('role','application');guide.setAttribute('aria-label','Kéo để dời chỗ nét, hai ngón để đổi cỡ');
  svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('aria-hidden','true');guide.append(svg);wrap.append(guide);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),turn=a=>((a+90)%180+180)%180-90;
  const redraw=()=>{syncBlur();if(typeof queue==='function')queue();},done=(photo,label)=>{pressing=false;syncBlur();if(photo===currentSource())root.RaySession?.record?.(label);};
  // Size follows the drawn radius, so the pinch and the ring keep the same pace.
  const base=()=>Core.round(Core.settings(P))?[.04,.42]:[.02,.3];
  root.RayControls.bindTransform(guide,{
   start(p){const g=guiding()&&bodyGeo();if(!g)return null;pressing=true;return{g,date:!!root.RayDateTap?.over?.(p.clientX,p.clientY),photo:currentSource(),x:P.rayBlurX,y:P.rayBlurY,at:{x:(p.clientX-g.ox)/(g.W*g.k),y:(p.clientY-g.oy)/(g.H*g.k)},far:false};},
   move(c,m){if(c.photo!==currentSource())return;if(!c.far&&Math.hypot(m.dx,m.dy)<4)return;c.far=true;P.rayBlurX=clamp(c.x+m.dx/(c.g.W*c.g.k),0,1);P.rayBlurY=clamp(c.y+m.dy/(c.g.H*c.g.k),0,1);redraw();},
   end(c){if(c.cancelled){pressing=false;syncGuide();return;}if(!c.far&&c.date){pressing=false;syncGuide();return;}if(!c.far&&c.photo===currentSource()){P.rayBlurX=clamp(c.at.x,0,1);P.rayBlurY=clamp(c.at.y,0,1);redraw();}done(c.photo,'Dời chỗ nét');},
   gesture:{
    start(q){const g=guiding()&&bodyGeo();if(!g)return null;pressing=true;const [k,span]=base();return{g,photo:currentSource(),r:k+span*P.rayBlurSize,x:P.rayBlurX,y:P.rayBlurY,angle:P.rayBlurAngle||0,d:Math.max(20,Math.hypot(q[1].clientX-q[0].clientX,q[1].clientY-q[0].clientY)),a:Math.atan2(q[1].clientY-q[0].clientY,q[1].clientX-q[0].clientX),mx:(q[0].clientX+q[1].clientX)/2,my:(q[0].clientY+q[1].clientY)/2};},
    move(c,q){if(c.photo!==currentSource())return;const [k,span]=base(),d=Math.hypot(q[1].clientX-q[0].clientX,q[1].clientY-q[0].clientY),a=Math.atan2(q[1].clientY-q[0].clientY,q[1].clientX-q[0].clientX);P.rayBlurSize=clamp((c.r*d/c.d-k)/span,0,1);if(Core.settings(P).style==='band')P.rayBlurAngle=Math.round(turn(c.angle+(a-c.a)*180/Math.PI));P.rayBlurX=clamp(c.x+((q[0].clientX+q[1].clientX)/2-c.mx)/(c.g.W*c.g.k),0,1);P.rayBlurY=clamp(c.y+((q[0].clientY+q[1].clientY)/2-c.my)/(c.g.H*c.g.k),0,1);redraw();},
    end(c){done(c.photo,'Đổi cỡ vùng nét');}
   }
  });
  if(typeof syncOval==='function'){const original=syncOval;syncOval=function(...args){const result=original.apply(this,args);syncGuide();return result;};}
  root.addEventListener?.('resize',()=>syncGuide());
 }
 function build(){
  const g=document.getElementById('blurGroup');if(!g)return;
  const styles=document.createElement('div');styles.className='seg blur-styles';styles.setAttribute('role','group');styles.setAttribute('aria-label','Kiểu blur');
  for(const [key,label,icon]of [['','Tắt','<circle cx="28" cy="18" r="11"/><path d="M20 26 36 10"/>'],...STYLE]){const b=document.createElement('button');b.type='button';b.dataset.blurStyle=key;b.innerHTML='<svg viewBox="0 0 56 36" aria-hidden="true">'+icon+'</svg><span></span>';b.querySelector('span').textContent=label;b.addEventListener('click',()=>choose(key==='motion'?moving:key));styles.append(b);}
  const status=document.createElement('p');status.className='hint blur-status';status.dataset.blurStatus='';status.setAttribute('role','status');status.hidden=true;
  const keep=document.createElement('div');keep.className='seg blur-keep';keep.dataset.blurMoving='';keep.setAttribute('role','group');keep.setAttribute('aria-label','Giữ nét');
  for(const [key,label]of KEEP_SHARP){const b=document.createElement('button');b.type='button';b.dataset.blurKeep=key;b.textContent=label;b.addEventListener('click',()=>choose(key));keep.append(b);}
  const more=document.createElement('div');more.dataset.blurMore='';const strength=row('rayBlur','Độ mờ',0,1,.01);strength.classList.add('effect-strength');strength.querySelector('span').dataset.blurAmount='';
  const angle=row('rayBlurAngle','Hướng vệt',-90,90,1);angle.querySelector('span').dataset.blurAngle='';
  more.append(strength,row('rayBlurSize','Cỡ vùng nét',0,1,.01),row('rayBlurSoft','Mềm viền',0,1,.01),angle,row('rayBlurLights','Đốm sáng',0,1,.01));
  const hint=document.createElement('p');hint.className='hint';hint.dataset.blurHint='';
  g.append(styles,keep,status,more,hint);bindGuide();
  if(typeof syncControls==='function'){const original=syncControls;syncControls=function(...args){const result=original.apply(this,args);syncBlur();return result;};}
  // Opening the section starts looking for the person quietly, so the first tap on "Xóa phông" answers sooner.
  const opened=()=>{const photo=currentSource();if(photo&&document.body.dataset.editorTool==='blur'&&!filming())photoFind(photo,true);syncBlur();};
  if(typeof MutationObserver==='function')new MutationObserver(opened).observe(document.body,{attributes:true,attributeFilter:['data-editor-tool']});
  syncBlur();
 }
 build();
})(typeof globalThis!=='undefined'?globalThis:this);
