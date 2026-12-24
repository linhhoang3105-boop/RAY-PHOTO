/* RAY "Cứu người tối" (v208): tìm người trong ảnh thiếu sáng rồi đưa kế hoạch đèn bù (RayPersonRescueCore) cho bước
   Cứu sáng tự động (film-rescue.js) của bộ màu phim.
   - Chỉ chạy khi Cứu sáng đang bật và ảnh có mảng tối đáng kể; ảnh đủ sáng không gọi nhận diện.
   - Nhận diện dùng chung RayVision (trên máy, không gửi ảnh đi). Ảnh quá tối không thấy mặt thì thử lại một lần trên
     bản đã nâng sáng. Trong lúc chờ, ảnh vẫn có cứu sáng cả khung như trước; xong thì tự vẽ lại.
   - Kế hoạch đo một lần trên ảnh nguồn nên ảnh nhỏ, xem trước và bản lưu đủ cỡ cùng một kết quả. Cắt/xoay tạo ảnh nguồn
     mới nên người được tìm lại. Khi lưu ảnh lúc đang tìm người, RAY đợi xong mới dựng bản đầy đủ (ready). */
(function(root){
 'use strict';
 const Core=root.RayPersonRescueCore;if(!Core||typeof document==='undefined')return;
 const plans=new WeakMap(),jobs=new WeakMap();let seq=0,message='';
 const currentSource=()=>{try{return typeof source!=='undefined'?source:null;}catch{return null;}};
 const wantsLight=()=>{try{return Number(P.rescueLight)>.001;}catch{return false;}};
 const size=photo=>[photo?.naturalWidth||photo?.width||0,photo?.naturalHeight||photo?.height||0];
 function say(text){message=text||'';for(const el of document.querySelectorAll('[data-person-status]')){el.textContent=message;el.hidden=!message;}}
 // Copy of the photo at most `max` px long; curve < 1 brightens it (only for the recognition).
 function copy(photo,max,curve=1){
  const [W,H]=size(photo),k=Math.min(1,max/Math.max(W,H)),c=document.createElement('canvas');c.width=Math.max(2,Math.round(W*k));c.height=Math.max(2,Math.round(H*k));
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(photo,0,0,c.width,c.height);
  if(curve<1){const im=x.getImageData(0,0,c.width,c.height),d=im.data,T=new Uint8ClampedArray(256);for(let i=0;i<256;i++)T[i]=Math.round(255*(i/255)**curve);for(let i=0;i<d.length;i+=4){d[i]=T[d[i]];d[i+1]=T[d[i+1]];d[i+2]=T[d[i+2]];}x.putImageData(im,0,0);}
  return c;
 }
 // The recognition of a person in deep shadow is patchy (an arm in pieces, no chin): when the faces found are that dark, or
 // no face is found, look a second time at a brightened copy and join the two (v213). One look per photo, shared with AI
 // Composer; the result keeps {maps, faces, poses} at the recognition's own size and says whether the second look ran.
 const looks=new WeakMap();
 function look(photo,notify=()=>{}){
  if(!photo||!root.RayVision?.ensure)return Promise.resolve(null);
  if(!looks.has(photo)){const job=recognise(photo,notify);looks.set(photo,job);job.then(out=>{if(!out)looks.delete(photo);},()=>looks.delete(photo));}
  return looks.get(photo);
 }
 async function recognise(photo,notify){
  const hub=root.RayVision,kinds=['segment','hair','face','pose'],light=document.body?.dataset?.lightPreview==='true';
  let out=await hub.ensure(photo,kinds,{light,notify}),second=false;const c=copy(photo,512),small=c.getContext('2d').getImageData(0,0,c.width,c.height),dark=Core.faceLevel(small,out?.faces);c.width=c.height=0;
  if(dark<Core.DEEP){
   const bright=copy(photo,light?768:1280,.45);
   try{const again=await hub.ensure(bright,kinds,{light,notify});if(again?.maps){out=Core.join(out,again);out.maps=Core.flesh(out.maps,out.faces,out.poses,small);second=true;}}catch{}
   finally{hub.forget?.(bright);bright.width=bright.height=0;hub.ensure(photo,['segment'],{light}).catch(()=>{});}
  }
  return out?.maps?.foreground?.length?{maps:out.maps,faces:out.faces||[],poses:out.poses||[],deep:second}:null;
 }
 async function find(photo){
  let plan=null;
  try{
   const out=await look(photo);
   if(out){
    const Rim=root.RayRimLightCore,c=copy(photo,Rim?.GRID||640),guide=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height);c.width=c.height=0;
    let matte=null;try{matte=Rim?.base?.(out.maps,guide)||null;}catch{matte=null;}
    // v234: a dark person part of whose skin a stage or street lamp grazes gets the even lamp (person-rescue-core 'open').
    const grazed=['grazed','dressed'].includes(out.faces?.length&&Core.faceLevel(guide,out.faces)<Core.DIM?Core.lighting(Core.tidy(out.maps,out.faces,out.poses),out.faces,guide):'');
    const field=Core.measure(guide,out.maps,out.faces||[],matte,{poses:out.poses,...(grazed?{goal:.43}:{})});if(field)plan={id:'n'+(++seq),field:grazed?{...field,even:1,warm:.2}:field};
   }
  }catch{plan=null;}
  plans.set(photo,plan);return plan;
 }
 // Plan for this frame: {id, field}; null = nobody to light; undefined = still looking (the photo repaints itself after).
 function planFor(W,H,meter,quiet=false){
  const photo=currentSource();if(!photo)return null;const [pw,ph]=size(photo);
  if(!(pw>1&&ph>1)||Math.abs(W/H-pw/ph)>.012*(pw/ph))return null;
  if(plans.has(photo))return plans.get(photo);if(!needs(meter)||!root.RayVision?.ensure)return null;
  if(!jobs.has(photo)){
   if(!quiet)say('Ảnh thiếu sáng: đang tìm người để mở sáng… (lần đầu khoảng 10–20 giây)');
   const job=Promise.resolve().then(()=>find(photo)).finally(()=>{jobs.delete(photo);if(photo!==currentSource())return;say(plans.get(photo)&&wantsLight()?'Đã mở sáng người trong bóng. Kéo "Cứu sáng tự động" để giảm.':'');if(plans.get(photo)&&wantsLight()&&typeof queue==='function')queue();});
   job.catch(()=>{});jobs.set(photo,job);
  }
  return undefined;
 }
 // A frame with next to no shadow has nobody standing in the dark.
 function needs(m){return!m||m.dark>.11||m.key<.36;}
 async function ready(limit=30000,force=false){const photo=currentSource(),job=photo&&jobs.get(photo);if(!job||!force&&!wantsLight())return false;await Promise.race([job.catch(()=>{}),new Promise(done=>setTimeout(done,limit))]);return true;}
 root.RayPersonRescue={planFor,look,peek:photo=>plans.get(photo),needs,ready,render:Core.render,get message(){return message;},get busy(){const p=currentSource();return!!p&&jobs.has(p);}};
 // One line under the "Cứu sáng tự động" slider (only the film set has it).
 function mount(){
  const row=document.querySelector?.('#grpFilm input[data-k="rescueLight"]')?.closest('.row');if(!row||document.querySelector('[data-person-status]'))return;
  const p=document.createElement('p');p.className='hint';p.dataset.personStatus='';p.setAttribute('role','status');p.hidden=true;row.after(p);say(message);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(mount,0));else mount();
})(typeof globalThis!=='undefined'?globalThis:this);
