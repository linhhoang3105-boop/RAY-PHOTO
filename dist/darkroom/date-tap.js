/* RAY "Chạm vào ngày" (v220): chạm vào dấu ngày trên ảnh thì ngày ẩn đi, chạm vào ảnh thì ngày hiện lại.
   - Chỉ nhận một chạm ngắn, một ngón, không kéo. Chạm vào ngày để ẩn dùng được ở mọi công cụ mà ảnh không phải là mặt vẽ.
   - Hiện lại chỉ khi chạm vào chính tấm ảnh (không phải khung chỉnh, vòng nét, mặt trời, nét vẽ, người ghép): ở các công cụ đó
     chạm vào ảnh đã có việc riêng.
   - Bấm qua nút dấu ngày có sẵn nên nút, lịch sử và ảnh lưu luôn khớp nhau. Máy nhớ lựa chọn cho lần mở sau. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.RayDateTap=api;if(typeof document!=='undefined')api.attach(root);}})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const KEY='ray-date-stamp',MOVE=10,HOLD=550,REACH=44;
 // Where the date is printed, in photo pixels (the renderer's own rule: lower right corner, 4.2 % of the short side).
 function box(text,W,H,scale,measure){
  if(!String(text||'').trim())return null;
  const short=Math.min(W,H),h=Math.max(9,short*.042)*Math.min(2.4,Math.max(.4,Number(scale)||1)),margin=short*.045,w=measure(String(text).trim(),h);
  return{x:W-margin-w,y:H-margin-h,w,h};
 }
 // The date on screen, at least a finger wide and never past the photo's own edge.
 function target(b,g){
  if(!b)return null;const k=g.k,cx=g.ox+(b.x+b.w/2)*k,cy=g.oy+(b.y+b.h/2)*k,w=Math.max(REACH,b.w*k+16),h=Math.max(REACH,b.h*k+16);
  return{left:Math.max(g.ox,cx-w/2),right:Math.min(g.ox+g.W*k,cx+w/2),top:Math.max(g.oy,cy-h/2),bottom:Math.min(g.oy+g.H*k,cy+h/2)};
 }
 const inside=(r,x,y)=>!!r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
 // What a tap at this spot means: 'hide', 'show' or null. where: 'photo' (the picture itself), 'light' (a surface that only
 // places a light or the sharp spot) or anything else.
 function meaning({x,y,geometry,text,shown,scale,measure,where,tool}){
  if(!geometry||!String(text||'').trim())return null;
  const {ox,oy,k,W,H}=geometry;if(x<ox||y<oy||x>ox+W*k||y>oy+H*k)return null;
  if(shown)return(where==='photo'||where==='light')&&inside(target(box(text,W,H,scale,measure),geometry),x,y)?'hide':null;
  return where==='photo'&&!['remove','people','background'].includes(tool)?'show':null;
 }
 function attach(env){
  const doc=env.document,stage=doc.getElementById('stage'),wrap=doc.getElementById('canvasWrap'),view=doc.getElementById('view'),button=doc.getElementById('stampBtn');
  if(!stage||!view||!button||typeof P!=='object')return;
  // On the first the light jumps to the finger at once, so a tap on the date is kept from it. The other two move with a
  // drag and ask over() before acting on a tap: a drag may then start on the date as well.
  const LIGHT=['lightMoveSurface','sunRaysSurface','blurGuide'],JUMPS='#lightMoveSurface';
  const whereOf=node=>node===view||node===wrap||node===stage?'photo':LIGHT.some(id=>node?.closest?.('#'+id))?'light':'other';
  const asked=(x,y,where)=>meaning({x,y,geometry:typeof bodyGeo==='function'?bodyGeo():null,text:P.dateText,shown:!!P.stamp,scale:P.stampScale,measure:stampWidth,where,tool:doc.body.dataset.editorTool});
  api.over=(x,y)=>free()&&!!P.stamp&&asked(x,y,'light')==='hide';api.say=text=>say(text);
  api.show=()=>{if(!free()||P.stamp||!String(P.dateText??'').trim())return false;flip();return true;};
  const remember=()=>{try{localStorage.setItem(KEY,P.stamp?'on':'off');}catch{}};
  // Every way of switching the date remembers the choice; the next photo opened on this device starts with it.
  button.addEventListener('click',remember);
  try{if(localStorage.getItem(KEY)==='off'&&P.stamp){P.stamp=false;button.classList.remove('on');button.setAttribute('aria-pressed','false');}}catch{}
  let tip=null,timer=0;
  function say(text){
   if(!tip){tip=doc.createElement('div');tip.className='date-tap-tip';tip.setAttribute('role','status');stage.append(tip);}
   tip.textContent=text;tip.classList.add('on');clearTimeout(timer);timer=setTimeout(()=>tip.classList.remove('on'),1800);
  }
  const free=()=>{try{return typeof source!=='undefined'&&!!source&&!stage.classList.contains('session-peeking')&&!P.adjustRegionDrawing&&!env.RaySession?.transient;}catch{return false;}};
  const flip=()=>{button.click();env.RaySession?.record?.('Bật / tắt dấu ngày');say(P.stamp?'Đã hiện ngày':'Đã ẩn ngày · chạm vào ảnh để hiện lại');};
  let tap=null;const fingers=new Set();
  const drop=()=>{tap=null;};
  const swallow=e=>{if(e.cancelable!==false)e.preventDefault();e.stopImmediatePropagation();};
  stage.addEventListener('pointerdown',e=>{
   fingers.add(e.pointerId);if(fingers.size>1){drop();return;}
   if(e.button||!free())return;
   const act=asked(e.clientX,e.clientY,whereOf(e.target));
   if(!act)return;
   tap={act,id:e.pointerId,x:e.clientX,y:e.clientY,at:Date.now(),held:act==='hide'&&!!e.target.closest?.(JUMPS)};
   // On a light surface the tap belongs to the date, not to the light underneath.
   if(tap.held)swallow(e);
  },{capture:true});
  for(const type of ['touchstart','touchmove','touchend'])stage.addEventListener(type,e=>{if(tap?.held)swallow(e);},{capture:true,passive:false});
  doc.addEventListener('pointermove',e=>{if(tap&&e.pointerId===tap.id&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>MOVE)tap.far=true;},{capture:true,passive:true});
  doc.addEventListener('pointerup',e=>{
   fingers.delete(e.pointerId);const t=tap;if(!t||e.pointerId!==t.id)return;
   // The touchend that follows still has to be swallowed on a light surface.
   if(t.held)setTimeout(()=>{if(tap===t)drop();},0);else drop();
   if(t.far||Date.now()-t.at>HOLD||!free()||(t.act==='hide')!==!!P.stamp)return;
   flip();
  },{capture:true});
  doc.addEventListener('pointercancel',e=>{fingers.delete(e.pointerId);drop();},{capture:true});
  env.addEventListener?.('blur',()=>{fingers.clear();drop();});
 }
 const api={KEY,box,target,inside,meaning,attach};return api;
});
