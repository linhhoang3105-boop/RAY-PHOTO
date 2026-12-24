/* RAY "Da hồng hào" (v236): gắn lõi RayRosySkinCore vào trình chỉnh ảnh. Khóa rosySkin (0–1), mặc định 0.
   - Vùng da lấy từ nhận diện dùng chung của ảnh (RayPersonRescue.look: ảnh tối được nhìn thêm lần nữa trên bản sáng), chỉ
     tính người chính, không tô người lạ phía sau. Lần đầu cho một ảnh phải tìm người, xong thì tự vẽ lại.
   - Chạy trong bodyWarp sau Cứu sáng và đèn người, nên đo đúng màu da ĐANG hiện: da bệch, xám, cam loang được trả về hồng.
     Trong AI Cứu sáng khóa nằm ở lớp trên cùng, tính trên ảnh đã cứu xong.
   - Xem trước và bản lưu đủ cỡ dùng cùng một cách tính. Mức 0: không đọc, không đổi điểm ảnh nào. */
(function(root){
 'use strict';
 const Core=root.RayRosySkinCore;
 if(!Core||typeof document==='undefined'||typeof bodyWarp!=='function'||typeof P!=='object'||!P)return;
 if(!Number.isFinite(Number(P.rosySkin)))P.rosySkin=0;
 const currentSource=()=>{try{return typeof source!=='undefined'?source:null;}catch{return null;}},video=()=>document.body?.classList?.contains('ray-video-mode')===true;
 const found=new WeakMap(),plans=[];let message='',waiting=null,job=null;
 function say(text){message=text||'';for(const el of document.querySelectorAll('[data-rosy-status]')){el.textContent=message;el.hidden=!message;}}
 // Skin, hair and outline of the people this photo is about; undefined while the recognition runs, null when there is nobody.
 function peopleOf(photo){
  if(found.has(photo))return found.get(photo);
  const look=root.RayPersonRescue?.look;if(typeof look!=='function'||!root.RayVision?.ensure){found.set(photo,null);say('Máy này chưa chạy được nhận diện người nên chưa làm hồng da được.');return null;}
  if(waiting!==photo){
   waiting=photo;say('Đang tìm vùng da trong ảnh… (lần đầu khoảng 10–20 giây)');
   job=Promise.resolve().then(()=>look(photo))
    .then(out=>{const maps=out?.maps,tidy=root.RayPersonRescueCore?.tidy,ok=!!maps?.skin?.length;found.set(photo,ok?{maps:tidy?tidy(maps,out.faces,out.poses):maps,faces:out.faces||[]}:null);say(ok?'':'Chưa tìm thấy da trong ảnh nên chưa làm hồng được.');})
    .catch(()=>{say('Chưa tìm thấy da trong ảnh. Bấm lại Da hồng hào để thử lần nữa.');})
    .finally(()=>{if(waiting===photo)waiting=null;if(photo===currentSource()&&found.get(photo)&&wanted()&&typeof queue==='function'){root.RayLayers?.invalidate?.();queue();}});
  }
  return undefined;
 }
 // Used by the picture as it stands: on the working settings or on any layer.
 function wanted(){if(Core.active(P))return true;try{return(root.RayLayers?.capture?.()||[]).some(l=>l.enabled!==false&&Core.active(l.p));}catch{return false;}}
 function hash(data){let a=0x811c9dc5|0;for(let i=0;i<data.length;i++)a=Math.imul(a^data[i],16777619);return a>>>0;}
 function guideOf(ctx,W,H,edge){
  const k=Math.min(1,edge/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));if(k===1)return ctx.getImageData(0,0,W,H);
  const c=document.createElement('canvas');c.width=w;c.height=h;
  try{const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(ctx.canvas,0,0,W,H,0,0,w,h);return x.getImageData(0,0,w,h);}
  finally{c.width=c.height=0;}
 }
 function planFor(who,ctx,W,H){
  // While a slider upstream moves, a coarser reading keeps up with the finger; letting go measures in full.
  const guide=guideOf(ctx,W,H,root.RayPreview?.isDraft?.()===true?200:Core.GUIDE),key=hash(guide.data)+':'+guide.width+'x'+guide.height,at=plans.findIndex(e=>e.who===who&&e.key===key);
  if(at>=0){const [hit]=plans.splice(at,1);plans.unshift(hit);return hit.plan;}
  const plan=Core.measure(guide,who.maps,who.faces);plans.unshift({who,key,plan});plans.length=Math.min(plans.length,3);return plan;
 }
 function apply(ctx,W,H,p){
  if(!Core.active(p))return;const photo=currentSource();if(!photo||video())return;
  const pw=photo.naturalWidth||photo.width,ph=photo.naturalHeight||photo.height;
  // Only frames of this photo (preview, full-size save); anything else would not line up with its maps.
  if(!(pw>0&&ph>0)||Math.abs(W/H-pw/ph)>.012*(pw/ph))return;
  const who=peopleOf(photo);if(!who)return;
  try{
   const plan=planFor(who,ctx,W,H),box=plan&&Core.bounds(plan,W,H);if(!box)return;
   const [x0,y0,x1,y1]=box,image=ctx.getImageData(x0,y0,x1-x0,y1-y0);
   if(Core.render(image,plan,{amount:Core.amountOf(p),x0,y0,frameWidth:W,frameHeight:H}))ctx.putImageData(image,x0,y0);
  }catch{/* A failure leaves the photo as it was instead of breaking the render. */}
 }
 const previous=bodyWarp;bodyWarp=function(c,W,H){const result=previous(c,W,H);apply(c,W,H,P);return result;};
 async function ready(limit=60000){if(waiting&&job)await Promise.race([job,new Promise(done=>setTimeout(done,limit))]);}
 function set(value){const v=Math.max(0,Math.min(1,Number(value)||0));if(v===Core.amountOf(P))return;const photo=currentSource();P.rosySkin=v;if(v>0&&photo&&found.get(photo)===null)found.delete(photo);if(!v&&!waiting)say('');if(typeof syncControls==='function')syncControls();if(typeof queue==='function')queue();}
 root.RayRosySkin={apply,ready,set,wanted,defaults:Core.defaults,
  get amount(){return Core.amountOf(P);},
  // Tapping the button switches between off and the usual strength.
  toggle(){set(Core.amountOf(P)>0?0:Core.DEFAULT);return Core.amountOf(P);},
  get busy(){return!!waiting&&waiting===currentSource()&&wanted();},clearCache(){plans.length=0;},get message(){return message;}};
})(typeof globalThis!=='undefined'?globalThis:this);
