/* Bounded interactive presentation for the embedded Lab. Cosmetic rendering and
 * full-resolution export still use the supplied V5.90 engines unchanged. */
(()=>{
 'use strict';
 if(!rayDocumentMode)return;
 const objectIds=new WeakMap();let nextObjectId=0;
 const id=value=>{if(!value||typeof value!=='object'&&typeof value!=='function')return 0;let n=objectIds.get(value);if(!n){n=++nextObjectId;objectIds.set(value,n);}return n;};
 const entries=[],stats={requests:0,coalesced:0,cosmeticPasses:0,cacheHits:0,presented:0,comparisons:0,released:0,lastWidth:0,lastHeight:0,lastMode:''};
 let frame=0,frameKind='',settleTimer=0,revision=0,lastSource=null;
 // v145: khung nhẹ (420/640 px) chỉ dùng khi ngón tay đang kéo thanh trượt, như V5.90. Khi phóng to (Cận mặt), khung ổn định
 // dựng đủ độ nét của ảnh phóng (2048 / 3072 px như ensurePreviewDetail của V5.90), khung nhẹ cũng tăng theo mức phóng.
 function policy({width,height,mobile=rayIsMobile(),interactive=false,zoom=state.zoom||1}={}){
  const W=Math.max(1,Number(width)||1),H=Math.max(1,Number(height)||1),light=mobile?420:640,zoomed=zoom>1.25,full=mobile?2048:3072;
  const cap=zoomed?(interactive?Math.min(full,Math.round(light*Math.min(zoom,4))):full):interactive?light:(mobile?rayMobileCap(960,W,H):1440),scale=Math.min(1,cap/Math.max(W,H));
  return{width:Math.max(1,Math.round(W*scale)),height:Math.max(1,Math.round(H*scale)),cap,interactive:!!interactive};
 }
 function release(entry){entry.canvas.width=entry.canvas.height=0;stats.released++;}
 function clearEntries(){while(entries.length)release(entries.pop());}
 function reset(){revision++;if(frame)cancelAnimationFrame(frame);if(settleTimer)clearTimeout(settleTimer);frame=settleTimer=0;frameKind='';state.renderPending=false;lastSource=null;clearEntries();}
 function pixelsKey(){
  const faces=state.faces.map(f=>[f.id,f.raw,f.landmarks,f.settings,f.geometry,f.regionEdits,f.skinEdits,f.layerOrder,f.layerList,f.aegyoFoldOn,f.aegyoGlitterOn,f.look,f.lookEdits,f.seasonChoice]);
  let hair='';try{hair=window.RayMakeup?.afterPreviewKey?.()??'';}catch{hair='unavailable:'+revision;}
  return JSON.stringify([id(state.img),state.width,state.height,id(state.skinSeg),state.previewW,state.previewH,state.master??100,faces,id(window.RayMakeup?.afterPreview),hair]);
 }
 function find(key,size){
  let hit=-1;for(let i=0;i<entries.length;i++){const e=entries[i];if(e.key===key&&e.width>=size.width&&e.height>=size.height&&(hit<0||e.width>entries[hit].width))hit=i;}
  if(hit<0)return null;const entry=entries.splice(hit,1)[0];entries.push(entry);return entry;
 }
 function remember(entry){
  for(let i=entries.length-1;i>=0;i--)if(entries[i].key===entry.key&&entries[i].width===entry.width&&entries[i].height===entry.height)release(entries.splice(i,1)[0]);
  entries.push(entry);while(entries.length>2)release(entries.shift());
 }
 function present(canvas){
  pctx.setTransform(1,0,0,1,0,0);pctx.globalAlpha=1;pctx.globalCompositeOperation='source-over';pctx.clearRect(0,0,photo.width,photo.height);pctx.imageSmoothingEnabled=canvas.width!==photo.width||canvas.height!==photo.height;pctx.imageSmoothingQuality='high';pctx.drawImage(canvas,0,0,photo.width,photo.height);renderGuides();stats.presented++;
 }
 function paint(interactive=false){
  if(!state.img||!photo.width||!photo.height)return false;
  if(lastSource!==state.img){clearEntries();lastSource=state.img;}
  // RAY v137: So sánh = ảnh như trong RAY (đã chỉnh màu/hiệu ứng), chưa có makeup.
  if(state.compare){let before=null;try{before=window.RayMakeup?.comparePreview?.()||null;}catch{}present(before||state.img);stats.comparisons++;stats.lastMode=before?'edited':'original';return true;}
  const key=pixelsKey(),size=policy({width:photo.width,height:photo.height,interactive}),cached=find(key,size);
  if(cached){stats.cacheHits++;stats.lastWidth=cached.width;stats.lastHeight=cached.height;stats.lastMode='cache';present(cached.canvas);return true;}
  const canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});
  try{
   ctx.drawImage(state.img,0,0,size.width,size.height);
   const makeup=window.RayMakeup,oldContext=makeup.previewContext;makeup.previewContext=ctx;
   try{renderMakeup(ctx,size.width,size.height);}finally{makeup.previewContext=oldContext;}
   makeup.afterPreview?.(ctx,size.width,size.height);stats.cosmeticPasses++;stats.lastWidth=size.width;stats.lastHeight=size.height;stats.lastMode=interactive?'interactive':'settled';present(canvas);
   // Normalization inside the supplied renderer may fill missing defaults. Keep
   // the resulting logical key, never a stale pre-normalization key.
   if(document.getElementById('renderFault')?.hidden!==false)remember({key:pixelsKey(),width:size.width,height:size.height,canvas});else release({canvas});
   return true;
  }catch(error){canvas.width=canvas.height=0;throw error;}
 }
 function report(error){console.error('Render error',error);setStatus('Lỗi render: '+error.message,true);try{reportRenderFaults([{tab:'preview',e:error}]);}catch{}}
 function needsSettle(){if(!state.img||state.compare)return false;const size=policy({width:photo.width,height:photo.height}),key=pixelsKey();return!entries.some(e=>e.key===key&&e.width>=size.width&&e.height>=size.height);}
 function queueSettle(expected){
  if(state.sliderDrag||!needsSettle())return;
  settleTimer=setTimeout(()=>{settleTimer=0;if(expected!==revision||state.sliderDrag||!state.img)return;frameKind='settled';frame=requestAnimationFrame(()=>{frame=0;frameKind='';state.renderPending=false;if(expected!==revision||state.sliderDrag||!state.img)return;try{paint(false);}catch(error){report(error);}});state.renderPending=true;},180);
 }
 renderPreview=function(){return paint(false);};
 // v145: chạm/vẽ bút/kéo điểm trên ảnh, Cận mặt, đổi công cụ… dựng ngay ở độ nét đầy đủ (V5.90 cũng vậy). Trước đây mọi lần
 // dựng lại đều hiện khung 420 px rồi 0,18 giây sau mới hiện khung nét: chạm vào ảnh là ảnh vỡ rồi nhảy.
 scheduleRender=function(){
  stats.requests++;revision++;if(settleTimer)clearTimeout(settleTimer);settleTimer=0;
  if(frame&&frameKind==='settled'){cancelAnimationFrame(frame);frame=0;frameKind='';}
  if(frame){stats.coalesced++;return;}
  state.renderPending=true;frameKind='request';frame=requestAnimationFrame(()=>{frame=0;frameKind='';state.renderPending=false;const expected=revision,interactive=!!state.sliderDrag;try{paint(interactive);if(interactive)queueSettle(expected);}catch(error){report(error);}});
 };
 Object.assign(window.RayMakeup,{previewPolicy:policy,previewStats:()=>({...stats,cacheEntries:entries.length,pendingFrame:!!frame,pendingSettle:!!settleTimer}),resetPreviewCache:reset,refreshPreview(){reset();if(state.img)scheduleRender();}});
})();
