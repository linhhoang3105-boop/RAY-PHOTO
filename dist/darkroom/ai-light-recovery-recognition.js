/* Composer-only face completion. Reuse local Face Mesh; analysis proxies never become source pixels. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.RayRecoveryRecognition=api;})(typeof globalThis!=='undefined'?globalThis:this,root=>{
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a)),valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y),luma=(r,g,b)=>(.2126*r+.7152*g+.0722*b)/255;
 const gamma=new Uint8Array(256);for(let i=0;i<256;i++)gamma[i]=Math.round(255*(i/255)**.55);
 function dimensions(image){return{width:Number(image?.naturalWidth||image?.width)||0,height:Number(image?.naturalHeight||image?.height)||0};}
 function box(points){
  if(!Array.isArray(points)||points.length<4||points.some(p=>!valid(p)))return null;
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  return x1>x0&&y1>y0?{x:x0,y:y0,width:x1-x0,height:y1-y0,cx:(x0+x1)/2,cy:(y0+y1)/2}:null;
 }
 function sameFace(a,b){
  const x=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)),y=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)),intersection=x*y,union=a.width*a.height+b.width*b.height-intersection;
  return intersection/Math.max(1e-9,union)>.28||Math.hypot((a.cx-b.cx)/Math.max(a.width,b.width),(a.cy-b.cy)/Math.max(a.height,b.height))<.38;
 }
 function plane(maps,name){
  const d=maps?.[name],W=maps?.width,H=maps?.height;if(!Number.isInteger(W)||!Number.isInteger(H)||W<1||H<1||!d||d.length!==W*H)return null;
  let divisor=ArrayBuffer.isView(d)&&d.BYTES_PER_ELEMENT===1?255:1;
  if(divisor===1)for(let k=0;k<d.length;k+=Math.max(1,Math.floor(d.length/128)))if(d[k]>1){divisor=255;break;}
  return(u,v)=>clamp(d[Math.min(H-1,Math.max(0,Math.floor(v*H)))*W+Math.min(W-1,Math.max(0,Math.floor(u*W)))]/divisor);
 }
 function components(mask,W,H){
  const seen=new Uint8Array(mask.length),queue=new Int32Array(mask.length),out=[];
  for(let start=0;start<mask.length;start++)if(mask[start]&&!seen[start]){let head=0,tail=1,x0=W,y0=H,x1=0,y1=0;queue[0]=start;seen[start]=1;
   while(head<tail){const j=queue[head++],x=j%W,y=(j-x)/W;x0=Math.min(x0,x);x1=Math.max(x1,x+1);y0=Math.min(y0,y);y1=Math.max(y1,y+1);for(const n of [x>0?j-1:-1,x<W-1?j+1:-1,y>0?j-W:-1,y<H-1?j+W:-1])if(n>=0&&mask[n]&&!seen[n]){seen[n]=1;queue[tail++]=n;}}
   if(tail>=3)out.push({x:x0/W,y:y0/H,width:(x1-x0)/W,height:(y1-y0)/H,count:tail});
  }return out;
 }
 function cropAround(b,sourceW,sourceH,kind){
  const bw=b.width*sourceW,bh=b.height*sourceH,cx=(b.x+b.width/2)*sourceW;
  // A semantic component proposes a crop, never a face or a permission mask.
  const cy=kind==='hair'?(b.y*sourceH+Math.min(bh*.38,bw*.8)):(b.y+b.height/2)*sourceH;
  let width=Math.max(32,bw*(kind==='hair'?1.65:2.0)),height=Math.max(32,kind==='hair'?Math.min(bh*1.25,bw*2.35):bh*2.0);
  width=Math.max(width,height*.8);height=Math.max(height,width*.85);width=Math.min(sourceW,width);height=Math.min(sourceH,height);
  return{x:clamp(cx-width/2,0,sourceW-width),y:clamp(cy-height/2,0,sourceH-height),width,height,kind};
 }
 function foregroundHeads(fg,W,H,sourceW,sourceH){
  const top=new Float32Array(W).fill(-1),smoothed=top.slice(),span=Math.max(3,Math.round(W*.027)),peaks=[];
  for(let x=0;x<W;x++){let count=0,first=-1,run=0;for(let y=0;y<H;y++){const on=fg((x+.5)/W,(y+.5)/H)>.43;count+=on?1:0;run=on?run+1:0;if(first<0&&run===3)first=y-2;}if(count>=Math.max(6,H*.045)&&first>=0&&first<H*.80)top[x]=first;}
  for(let x=0;x<W;x++){const values=[];for(let j=Math.max(0,x-2);j<=Math.min(W-1,x+2);j++)if(top[j]>=0)values.push(top[j]);values.sort((a,b)=>a-b);smoothed[x]=values.length>=3?values[Math.floor(values.length/2)]:-1;}
  for(let x=span;x<W-span;x++){const y=smoothed[x];if(y<0)continue;let minimum=y,left=y,right=y;for(let j=x-span;j<=x+span;j++)if(smoothed[j]>=0){minimum=Math.min(minimum,smoothed[j]);if(j<x)left=Math.max(left,smoothed[j]);else if(j>x)right=Math.max(right,smoothed[j]);}const prominence=Math.min(left,right)-y;if(y>minimum+.3||prominence<Math.max(2,H*.016))continue;peaks.push({x,y,prominence});}
  peaks.sort((a,b)=>b.prominence-a.prominence);const chosen=[];
  for(const p of peaks){if(chosen.some(q=>Math.abs(q.x-p.x)<span*1.5))continue;chosen.push(p);if(chosen.length===12)break;}
  return chosen.map(p=>{let left=p.x,right=p.x;const cut=p.y+Math.max(H*.035,p.prominence*.45);while(left>0&&smoothed[left-1]>=0&&smoothed[left-1]<cut&&p.x-left<span*2)left--;while(right<W-1&&smoothed[right+1]>=0&&smoothed[right+1]<cut&&right-p.x<span*2)right++;
   const headWidth=Math.max(18,(right-left+1)/W*sourceW),width=Math.min(sourceW,Math.max(48,headWidth*2)),height=Math.min(sourceH,width*1.25),cx=(p.x+.5)/W*sourceW,cy=p.y/H*sourceH+headWidth*.65;
   return{x:clamp(cx-width/2,0,sourceW-width),y:clamp(cy-height/2,0,sourceH-height),width,height,kind:'foreground',score:.90+p.prominence/H,semantic:{x:left/W,y:p.y/H,width:(right-left+1)/W,height:headWidth/sourceH}};
  });
 }
 function candidates(maps,sourceW,sourceH){
  const fg=plane(maps,'foreground'),skin=plane(maps,'skin'),hair=plane(maps,'hair');if(!fg)return[];
  const k=Math.min(1,256/Math.max(maps.width,maps.height)),W=Math.max(2,Math.round(maps.width*k)),H=Math.max(2,Math.round(maps.height*k)),s=new Uint8Array(W*H),h=s.slice();
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const u=(x+.5)/W,v=(y+.5)/H,j=y*W+x;if(fg(u,v)<.25)continue;s[j]=skin&&skin(u,v)>.25?1:0;h[j]=hair&&hair(u,v)>.22?1:0;}
  const raw=foregroundHeads(fg,W,H,sourceW,sourceH);for(const [kind,mask]of [['skin',s],['hair',h]])for(const b of components(mask,W,H)){
   const area=b.width*b.height,aspect=b.width*sourceW/Math.max(1,b.height*sourceH);if(area<.00008||area*sourceW*sourceH<160||b.width*sourceW<10||b.height*sourceH<12||area>.30||aspect<.12||aspect>3.5)continue;
   const nearHair=hair?hair(b.x+b.width*.5,Math.max(0,b.y-b.height*.2)):0,score=(kind==='hair'?.65:.35)+nearHair*.35+Math.min(.20,Math.sqrt(area))-.12*(b.y+b.height/2),crop=cropAround(b,sourceW,sourceH,kind);
   if(crop.width*crop.height<sourceW*sourceH*.65)raw.push({...crop,score,semantic:b});
  }
  raw.sort((a,b)=>b.score-a.score);const out=[];
  for(const c of raw){if(!out.some(q=>Math.abs(q.x-c.x)<sourceW*.015&&Math.abs(q.y-c.y)<sourceH*.015&&Math.abs(q.width-c.width)<sourceW*.03&&Math.abs(q.height-c.height)<sourceH*.03))out.push(c);if(out.length===24)break;}
  return out;
 }
 function originalEvidence(points,pixels,fg,sourceW,sourceH){
  const b=box(points);if(!b||points.length<20||b.width*sourceW<6||b.height*sourceH<6||b.width*b.height>.35||b.width*sourceW/(b.height*sourceH)<.30||b.width*sourceW/(b.height*sourceH)>2.5)return false;
  if(points.filter(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1).length<points.length*.95)return false;
  const values=[];let coverage=0,covered=0,visible=0,count=0;
  for(let y=0;y<7;y++)for(let x=0;x<7;x++){const u=b.x+b.width*(.15+.7*(x+.5)/7),v=b.y+b.height*(.15+.7*(y+.5)/7),i=(Math.min(pixels.height-1,Math.max(0,Math.floor(v*pixels.height)))*pixels.width+Math.min(pixels.width-1,Math.max(0,Math.floor(u*pixels.width))))*4,a=fg(u,v);coverage+=a;covered+=a>.20?1:0;visible+=pixels.data[i+3]>=200?1:0;count++;values.push(luma(pixels.data[i],pixels.data[i+1],pixels.data[i+2]));}
  values.sort((a,b)=>a-b);const p10=values[Math.floor(values.length*.10)],p50=values[Math.floor(values.length*.50)],p90=values[Math.floor(values.length*.90)];
  return coverage/count>=.25&&covered/count>=.5&&visible/count>=.8&&p50>=.012&&p90>=.020&&p90-p10>=.004;
 }
 async function complete(image,recognition={},options={}){
  recognition=recognition&&typeof recognition==='object'?recognition:{};
  const {width:sourceW,height:sourceH}=dimensions(image),initial=Array.isArray(recognition.faces)?recognition.faces:[],fg=plane(recognition.maps,'foreground'),maxCrops=Math.round(clamp(Number(options.maxCrops??12),0,16)),maxFaces=Math.round(clamp(Number(options.maxFaces??10),1,10));
  const diagnostics={version:2,initialFaces:initial.length,attempted:0,gammaRetries:0,candidateHeads:0,accepted:0,rejected:0,failures:0,stale:false,reason:'complete'},result=faces=>({...recognition,faces,recoveryDiagnostics:{...diagnostics}}),current=()=>{try{return typeof options.isCurrent!=='function'||options.isCurrent(image)!==false;}catch{return false;}};
  if(!current()){diagnostics.stale=true;diagnostics.reason='stale';return result(initial);}
  if(!(sourceW>=2&&sourceH>=2)||!fg||typeof options.createEngine!=='function'||!maxCrops){diagnostics.reason=!fg?'missing-foreground':'unavailable';return result(initial);}
  if(initial.length>=maxFaces){diagnostics.reason='already-complete';return result(initial);}
  const proposal=candidates(recognition.maps,sourceW,sourceH),known=initial.map(box).filter(Boolean),uncovered=proposal.filter(c=>{const q=c.semantic,center={x:q.x,y:q.y,width:q.width,height:q.height,cx:q.x+q.width/2,cy:q.y+q.height/2};return!known.some(f=>sameFace(f,center));});diagnostics.candidateHeads=uncovered.length;
  if(initial.length&&!uncovered.length){diagnostics.reason='already-complete';return result(initial);}
  const maker=options.makeCanvas||(()=>root.document.createElement('canvas'));let engine=null,reference=null;const faces=initial.slice(),boxes=known.slice();
  const tiles=[[0,0],[.4,0],[0,.4],[.4,.4]].map(([x,y])=>({x:x*sourceW,y:y*sourceH,width:sourceW*.6,height:sourceH*.6,kind:'tile'})),reserve=Math.min(4,maxCrops-(initial.length?0:1)),jobs=[];
  if(!initial.length)jobs.push({x:0,y:0,width:sourceW,height:sourceH,kind:'gamma'});
  jobs.push(...uncovered.slice(0,Math.max(0,maxCrops-jobs.length-reserve)),...tiles.slice(0,reserve));
  try{
   reference=maker();const factor=Math.min(1,512/Math.max(sourceW,sourceH));reference.width=Math.max(2,Math.round(sourceW*factor));reference.height=Math.max(2,Math.round(sourceH*factor));const rc=reference.getContext('2d');rc.drawImage(image,0,0,reference.width,reference.height);const pixels=rc.getImageData(0,0,reference.width,reference.height);
   engine=await options.createEngine({kinds:['face'],refineHeads:false,zoom:false,numFaces:maxFaces});if(!engine||typeof engine.detect!=='function')throw Error('Face engine unavailable');
   for(const crop of jobs){if(!current()){diagnostics.stale=true;diagnostics.reason='stale';break;}if(faces.length>=maxFaces||diagnostics.attempted>=maxCrops)break;
    let canvas=null;
    try{
     canvas=maker();const scale=Math.min(3,512/Math.max(crop.width,crop.height));canvas.width=Math.max(2,Math.round(crop.width*scale));canvas.height=Math.max(2,Math.round(crop.height*scale));const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,crop.x,crop.y,crop.width,crop.height,0,0,canvas.width,canvas.height);
     if(crop.kind==='gamma'){const im=ctx.getImageData(0,0,canvas.width,canvas.height);for(let j=0;j<im.data.length;j+=4)for(let c=0;c<3;c++)im.data[j+c]=gamma[im.data[j+c]];ctx.putImageData(im,0,0);diagnostics.gammaRetries++;}
     diagnostics.attempted++;try{options.notify?.('Đang kiểm tra khuôn mặt nhỏ từ ảnh gốc…');}catch{}
     const detected=await engine.detect(canvas,()=>{});if(!current()){diagnostics.stale=true;diagnostics.reason='stale';break;}if(detected?.errors?.includes('face'))throw Error('Face model unavailable');
     for(const points of Array.isArray(detected?.faces)?detected.faces:[]){
      if(!Array.isArray(points)||points.some(p=>!valid(p)||p.z!==undefined&&!Number.isFinite(p.z))||points.filter(p=>p.x>=-.05&&p.x<=1.05&&p.y>=-.05&&p.y<=1.05).length<points.length*.95){diagnostics.rejected++;continue;}
      const converted=points.map(p=>({...p,x:(crop.x+p.x*crop.width)/sourceW,y:(crop.y+p.y*crop.height)/sourceH,...(p.z!==undefined?{z:p.z*crop.width/sourceW}:{})})),b=box(converted);
      if(!b||!originalEvidence(converted,pixels,fg,sourceW,sourceH)){diagnostics.rejected++;continue;}if(boxes.some(q=>sameFace(b,q)))continue;
      faces.push(converted.map(p=>({...p,x:clamp(p.x),y:clamp(p.y)})));boxes.push(b);diagnostics.accepted++;if(faces.length>=maxFaces)break;
     }
    }catch{diagnostics.failures++;if(diagnostics.failures>=2)break;}finally{if(canvas){canvas.width=0;canvas.height=0;}}
   }
  }catch{diagnostics.failures++;diagnostics.reason='engine-unavailable';}
  finally{try{await engine?.close?.();}catch{}if(reference){reference.width=0;reference.height=0;}}
  if(!current()||diagnostics.stale){diagnostics.stale=true;diagnostics.reason='stale';return result(initial);}
  if(!diagnostics.accepted&&diagnostics.reason==='complete')diagnostics.reason='no-confirmed-face';return result(faces);
 }
 return{VERSION:2,complete};
});
