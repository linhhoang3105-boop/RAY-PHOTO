/* Per-layer adjustment coverage. Original color/optical formulas run unchanged. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./tone-core.js'):root.RayTone,typeof module==='object'&&module.exports?require('./region-paint-core.js'):root.RayRegionPaint);if(typeof module==='object'&&module.exports)module.exports=api;else{root.RayAdjustScope=api;api.init();}})(typeof globalThis!=='undefined'?globalThis:this,(Tone,Paint)=>{
 'use strict';
 const controls={adjustRegion:'all',adjustRegionShape:'ellipse',adjustRegionX:.5,adjustRegionY:.5,adjustRegionRX:.32,adjustRegionRY:.32,adjustRegionAngle:0,adjustRegionFeather:.4,adjustRegionThickness:.06,adjustRegionCurve:.7};
 const defaults={...controls,adjustRegionShow:false,adjustRegionPlaced:false,adjustRegionStack:[],adjustRegionTargets:[],adjustRegionStrokes:[],adjustRegionDrawing:false,adjustRegionPaintMode:'paint',adjustRegionBrushSize:.12,adjustRegionShade:0};
 const effects=['rayThuNhat','rayNangPho','rayMatch','temp','tint','split','contrast','sat','lift','halation','grain','vignette','leak','dust','ca','flash','glow','nang','filmExp','sharp','kinh','bgBlur','motion','spark','paper','gloss','soft','ptex','film','printClear','dehaze','detail','raySkinTone','rosySkin','fill','rayRim','rayShaft','rayTia','rayBlur','rescueLight','rescueFace','rescueDeep','rescueFold','rescueSharp','filmTex','photoGloss','raySacDo',...Tone.keys];
 const regional=p=>p?.adjustRegion==='in'||p?.adjustRegion==='out';
 // v252: adjustRegionShade = 1 thì vùng chỉ dành cho thanh Sắc độ: màu phim và mọi thanh khác của lớp vẫn ở cả ảnh, chỉ không khí cũ nằm trong
 // (hoặc ngoài) vùng. Bước vẽ Sắc độ (color-shade.js) tự đọc shadeWeight(). Không có khóa này (mặc định 0): vùng ôm cả lớp như trước.
 const only=p=>regional(p)&&Number(p.adjustRegionShade)>.5;
 const scoped=p=>regional(p)&&!only(p)||(p.adjustRegionStack||[]).some(regional);
 const settings=p=>({...Object.fromEntries(Object.entries(controls).map(([key,value])=>[key,p[key]??value])),...(only(p)?{adjustRegion:'all'}:{}),...(p.adjustRegionShape==='freehand'?{adjustRegionStrokes:p.adjustRegionStrokes||[]}:{} )});
 const geometry=p=>({cx:Number(p.adjustRegionX??.5),cy:Number(p.adjustRegionY??.5),rx:Number(p.adjustRegionRX??.32),ry:Number(p.adjustRegionRY??.32)});
 function neutral(p){const out={...p,adjustRegion:'all',adjustRegionStack:[],brushStrokes:[]};if(Object.hasOwn(out,'rayRecovery'))Object.assign(out,{rayRecovery:null,rayRecoveryAmount:1,rayRecoveryBrightness:0});if(Object.hasOwn(out,'rayFaceAI'))Object.assign(out,{rayFaceAI:null,rayFaceAIAmount:1});if(Object.hasOwn(out,'rayFrameAI'))Object.assign(out,{rayFrameAI:null,rayFrameAIAmount:1});for(const key of effects)out[key]=0;return out;}
 function restore(p,saved){for(const key of Object.keys(p))if(!Object.hasOwn(saved,key))delete p[key];Object.assign(p,saved);}
 function weight(p,W,H){
  // Each coverage reads per pixel; rows(y,count,out) fills whole rows with the same values.
  const perPixel=f=>{f.rows=(y0,count,out)=>{for(let r=0;r<count;r++)for(let x=0;x<W;x++)out[r*W+x]=f(x,y0+r);return out;};return f;},empty={x0:0,y0:0,x1:-1,y1:-1};
  const masks=[...(only(p)?[]:[p]),...(p.adjustRegionStack||[])].filter(regional).map(s=>{
   if(s.adjustRegionShape==='freehand'){
    if(!Paint?.hasPaint(s.adjustRegionStrokes)){const none=perPixel(()=>0);none.bounds=empty;return none;}
    const mask=Paint.raster(s.adjustRegionStrokes,W,H,{cap:Paint.interactive?512:1536,feather:s.adjustRegionFeather??.4}),invert=s.adjustRegion==='out';
    if(!Paint.sampler)return perPixel((x,y)=>{const value=mask.at((x+.5)/W,(y+.5)/H);return invert?1-value:value;});
    const at=Paint.sampler(mask,W,H),f=(x,y)=>{const value=at(x,y);return invert?1-value:value;};f.rows=(y0,count,out)=>at.rows(y0,count,out,invert);f.bounds=invert?null:at.bounds||null;return f;
   }
   const shape=perPixel(Tone.regionMask(W,H,geometry(s),s.adjustRegionFeather??.4,s.adjustRegion,s.adjustRegionShape||'ellipse',s.adjustRegionAngle||0,{thickness:s.adjustRegionThickness??.06,curve:s.adjustRegionCurve??.7,...(s.toneLocalMode==='all'&&Tone.keys.slice(6).some(k=>Math.abs(Number(s[k])||0)>.00001)?{fill:s.toneLocalFill}:{} )}));
   if(!shape.bounds)shape.bounds=null;return shape;
  });
  if(masks.length===1)return masks[0];
  const all=(x,y)=>masks.reduce((value,mask)=>value*mask(x,y),1);let spare=null;
  all.rows=(y0,count,out)=>{const n=count*W;if(!spare||spare.length<n)spare=new Float64Array(n);out.fill(1,0,n);for(const mask of masks){mask.rows(y0,count,spare);for(let i=0;i<n;i++)out[i]=out[i]*spare[i];}return out;};
  // Tích các vùng: độ phủ > 0 chỉ trong giao các khung đã biết (vùng 'out' không giới hạn).
  const known=masks.map(m=>m.bounds).filter(Boolean);
  all.bounds=known.length?known.reduce((a,b)=>({x0:Math.max(a.x0,b.x0),y0:Math.max(a.y0,b.y0),x1:Math.min(a.x1,b.x1),y1:Math.min(a.y1,b.y1)})):null;
  return all;
 }
 const shadeWeight=(p,W,H)=>only(p)?weight({...p,adjustRegionShade:0,adjustRegionStack:[]},W,H):null;
 function blendPixels(before,after,W,H,at,yOffset=0){
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=(y*W+x)*4,w=at(x,y+yOffset);if(w>=1)continue;if(w<=0){after.set(before.subarray(i,i+4),i);continue;}
   const a=before[i+3]*(1-w),b=after[i+3]*w,total=a+b;
   for(let c=0;c<3;c++)after[i+c]=total?(before[i+c]*a+after[i+c]*b)/total:before[i+c];after[i+3]=total;
  }return after;
 }
 // blendPixels over a precomputed weight block (stride W, columns lo..lo+width-1): same arithmetic, no per-pixel calls or views.
 function mix(before,after,weights,W,lo,width,rows){
  for(let r=0,i=0;r<rows;r++)for(let x=0,k=r*W+lo;x<width;x++,k++,i+=4){
   const w=weights[k];if(w>=1)continue;
   if(w<=0){after[i]=before[i];after[i+1]=before[i+1];after[i+2]=before[i+2];after[i+3]=before[i+3];continue;}
   const a=before[i+3]*(1-w),b=after[i+3]*w,total=a+b;
   if(total){after[i]=(before[i]*a+after[i]*b)/total;after[i+1]=(before[i+1]*a+after[i+1]*b)/total;after[i+2]=(before[i+2]*a+after[i+2]*b)/total;}
   else{after[i]=before[i];after[i+1]=before[i+1];after[i+2]=before[i+2];}
   after[i+3]=total;
  }return after;
 }
 // Chép nguyên khối điểm ảnh nền (xóa rồi vẽ 1:1 = thay hẳn, cả kênh alpha) thay cho đọc rồi ghi lại từng điểm.
 function copyBlock(ctx,base,from,to,x,y,w,h){if(w<=0||h<=0)return;ctx.clearRect(to+x,to+y,w,h);ctx.drawImage(base,from+x,from+y,w,h,to+x,to+y,w,h);}
 function blendCanvas(target,base,src,p,baseBorder=null,coverage=null){
  const W=src.width,H=src.height,bw=Math.max(0,Math.round((target.width-W)/2)),from=baseBorder??bw,at=coverage||weight(p,W,H),a=base.getContext('2d',{willReadFrequently:true}),b=target.getContext('2d',{willReadFrequently:true});
  // Bound temporary pixel buffers even for a full-resolution export. Coverage is read first:
  // strips fully inside keep the adjusted pixels; pixels the adjustment never reaches (w ≤ 0)
  // take the base as whole blocks; only the columns the region touches are read and mixed.
  const weights=new Float64Array(W*64),touched=new Uint8Array(W);let pending=-1;
  const flush=end=>{if(pending>=0){copyBlock(b,base,from,bw,0,pending,W,end-pending);pending=-1;}};
  for(let y=0;y<H;y+=64){
   const rows=Math.min(64,H-y),n=rows*W;let inside=true,lo=W,hi=-1;
   if(at.rows)at.rows(y,rows,weights);else for(let r=0;r<rows;r++)for(let x=0;x<W;x++)weights[r*W+x]=at(x,y+r);
   touched.fill(0);for(let i=0,x=0;i<n;i++,x++){if(x===W)x=0;const w=weights[i];if(!(w>=1))inside=false;if(!(w<=0))touched[x]=1;}
   for(let x=0;x<W;x++)if(touched[x]){if(x<lo)lo=x;hi=x;}
   if(inside){flush(y);continue;}
   if(hi<0){if(pending<0)pending=y;continue;}
   flush(y);copyBlock(b,base,from,bw,0,y,lo,rows);copyBlock(b,base,from,bw,hi+1,y,W-hi-1,rows);
   const width=hi-lo+1,before=a.getImageData(from+lo,from+y,width,rows),after=b.getImageData(bw+lo,bw+y,width,rows);mix(before.data,after.data,weights,W,lo,width,rows);b.putImageData(after,bw+lo,bw+y);
  }
  flush(H);
  return target;
 }
 // Hiệu ứng chỉ đổi từng điểm theo màu của chính nó (bảng tra màu, Tone toàn ảnh, ánh sáng cục bộ 'toàn vùng'):
 // dựng riêng khung chứa vùng cho đúng từng điểm như dựng cả ảnh. 'film' (quang học, hạt theo vị trí) và 'gloss'
 // (bề mặt bóng) không thuộc nhóm này; mọi hiệu ứng không gian hay theo vị trí khác phải bằng 0.
 const POINTWISE=new Set(['temp','tint','split','contrast','sat','lift','filmExp','toneExposure','toneBrightness','toneHighlights','toneShadows','toneWhites','toneBlacks']);
 function pointwise(p){
  if(p.rayRecovery?.version===2||p.rayFaceAI||p.rayFrameAI)return false;
  for(const key of effects){if(!(Math.abs(Number(p[key])||0)>1e-9)||POINTWISE.has(key))continue;if(key.startsWith('toneLocal')&&p.toneLocalMode==='all')continue;return false;}
  if(Array.isArray(p.brushStrokes)&&p.brushStrokes.length&&Math.abs(Number(p.brushEV)||0)>1e-9)return false;
  return !p.rgAtmos||p.rgAtmos==='off';
 }
 // Nền = ảnh vào (đã kiểm), nên ngoài khung giữ nguyên ảnh vào; trong khung trộn bản dựng của khung theo độ phủ.
 function renderCropped(target,src,render,make,at,box){
  const W=src.width,H=src.height,cw=box.x1-box.x0+1,ch=box.y1-box.y0+1,piece=make(),out=make();
  try{
   if(cw>0&&ch>0){piece.width=cw;piece.height=ch;piece.getContext('2d',{willReadFrequently:true}).drawImage(src,box.x0,box.y0,cw,ch,0,0,cw,ch);render(out,piece);if(out.width!==cw||out.height!==ch)return null;}
   target.width=W;target.height=H;const t=target.getContext('2d',{willReadFrequently:true});t.clearRect(0,0,W,H);t.drawImage(src,0,0);
   if(!(cw>0&&ch>0))return target;
   const a=piece.getContext('2d',{willReadFrequently:true}),b=out.getContext('2d',{willReadFrequently:true}),weights=new Float64Array(W*64);
   for(let y=0;y<ch;y+=64){const rows=Math.min(64,ch-y);if(at.rows)at.rows(box.y0+y,rows,weights);else for(let r=0;r<rows;r++)for(let x=0;x<W;x++)weights[r*W+x]=at(x,box.y0+y+r);
    const before=a.getImageData(0,y,cw,rows),after=b.getImageData(0,y,cw,rows);mix(before.data,after.data,weights,W,box.x0,cw,rows);t.putImageData(after,box.x0,box.y0+y);}
   return target;
  }finally{piece.width=piece.height=out.width=out.height=0;}
 }
 // identity(src): true only when the neutral render provably returns src unchanged (checked by the caller).
 function renderScoped(target,src,p,render,make,cache,identity=null,crop=false){
  // The v2 pass consumes permission and user coverage once, in linear RGB.
  // Keep scoped()/weight() semantics for its adapter; do not blend its alpha again in sRGB.
  if(p.rayRecovery?.version===2)return render(target,src);
  if(!scoped(p)||target.classList?.contains('roll-thumb'))return render(target,src);
  const saved={...p};let base=cache?.get?.(src),owned=false,border=null;
  try{
   if(!base){
    let same=false;try{Object.assign(p,neutral(saved));same=!!identity?.(src);if(!same){base=make();owned=true;render(base,src);}}finally{restore(p,saved);}
    // Bản nền trung tính trùng ảnh vào: dùng thẳng ảnh vào (không đưa vào bộ nhớ đệm, vì bộ nhớ đệm giải phóng canvas của nó).
    if(same){base=src;border=0;}else if(cache?.put?.(src,base))owned=false;
   }
   let coverage=null;
   if(crop&&base===src&&pointwise(saved)){
    coverage=weight(saved,src.width,src.height);const box=coverage.bounds;
    if(box&&Math.max(0,box.x1-box.x0+1)*Math.max(0,box.y1-box.y0+1)<=src.width*src.height*.6){const done=renderCropped(target,src,render,make,coverage,box);if(done)return done;}
   }
   render(target,src);return blendCanvas(target,base,src,saved,border,coverage);
  }finally{restore(p,saved);if(owned&&base)base.width=base.height=0;}
 }
 const api={controls,defaults,effects,regional,only,scoped,settings,geometry,neutral,weight,shadeWeight,mix,blendPixels,blendCanvas,renderScoped,pointwise};
 api.init=()=>{
  Object.assign(P,defaults);const previous=render;let cached=null;
  function invalidate(){if(cached)cached.canvas.width=cached.canvas.height=0;cached=null;}
  api.invalidate=invalidate;
  // Lượt nền trung tính (mọi hiệu ứng = 0, không làm đẹp/chỉnh dáng, không khung) thường trả lại đúng ảnh vào. Kiểm trên bản
  // thu nhỏ của chính ảnh đó: chỉ khi từng điểm khớp tuyệt đối mới bỏ lượt dựng toàn ảnh này.
  function identity(src){
   if(typeof src?.getContext!=='function'||!(src.width>0&&src.height>0)||!BEAUTY.peek||!BODY.peek)return false;
   const k=Math.min(1,160/Math.max(src.width,src.height)),w=Math.max(1,Math.round(src.width*k)),h=Math.max(1,Math.round(src.height*k)),small=document.createElement('canvas'),out=document.createElement('canvas');
   try{
    small.width=w;small.height=h;const g=small.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0,w,h);previous(out,small);
    if(out.width!==w||out.height!==h)return false;
    const x=g.getImageData(0,0,w,h).data,y=out.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
    for(let i=0;i<x.length;i++)if(x[i]!==y[i])return false;
    return true;
   }catch{return false;}finally{small.width=small.height=out.width=out.height=0;}
  }
  api.identity=identity;
  render=function(target,src){
   if(!scoped(P))return previous(target,src);
   const canCache=(target===view||!!window.RayPreviewTexture?.referenceKey)&&src.width*src.height<=2e6&&!document.body.classList.contains('ray-video-mode');
   const key=canCache?JSON.stringify({frame:P.frame,stamp:P.stamp,date:P.dateText,stampScale:P.stampScale,seed:P.seed,body:BODY.parts,profiles:window.RayBodyPeople?.capture(),bodyPeek:BODY.peek,beautyPeek:BEAUTY.peek,beauty:BEAUTY.values,people:BEAUTY.people.map(p=>({id:p.id,values:p.values})),ready:BEAUTY.ready,brows:window.RayBrows?.capture(),reference:window.RayPreviewTexture?.referenceKey}):null;
   const cache=canCache?{get(input){return cached?.src===input&&cached.W===input.width&&cached.H===input.height&&cached.key===key&&cached.maps===BEAUTY.maps&&cached.faces===BEAUTY.faces?cached.canvas:null;},put(input,canvas){invalidate();cached={src:input,W:input.width,H:input.height,key,maps:BEAUTY.maps,faces:BEAUTY.faces,canvas};return true;}}:null;
   if(!canCache)invalidate();return renderScoped(target,src,P,previous,()=>document.createElement('canvas'),cache,identity,target!==view);
  };
 };
 return api;
});
