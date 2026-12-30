/* Bounded, device-local checks on real rendered proxies. No recognition or image synthesis. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./ai-light-recovery.js'):root.RayAILightRecovery,typeof module==='object'&&module.exports?require('./adjust-scope-core.js'):root.RayAdjustScope,typeof module==='object'&&module.exports?require('./light-recovery-core.js'):root.RayLightRecovery);if(typeof module==='object'&&module.exports)module.exports=api;else root.RayRecoveryReview=api;})(typeof globalThis!=='undefined'?globalThis:this,(Recovery,Scope,Light)=>{
 'use strict';
 const copy=v=>JSON.parse(JSON.stringify(v)),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,lum=(d,i)=>(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255;
 const Y=(d,i)=>.2126*linear(d[i]/255)+.7152*linear(d[i+1]/255)+.0722*linear(d[i+2]/255),quantile=(a,q)=>{if(!a.length)return 0;a.sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.floor(a.length*q))];};
 function valid(image){return image&&Number.isInteger(image.width)&&Number.isInteger(image.height)&&image.width>0&&image.height>0&&image.data?.length===image.width*image.height*4;}
 function metrics(image){if(!valid(image))throw Error('Ảnh proxy kiểm tra chưa hợp lệ.');return Recovery.metrics(image.data,image.width,image.height);}
 function recordMetric(image,record,permission){
  const W=image.width,H=image.height,f=record.focus,at=permission?Scope.weight(permission,W,H):()=>1;
  return Recovery.metrics(image.data,W,H,(u,v)=>((u-f.cx)/Math.max(.004,f.rx*.75))**2+((v-f.cy)/Math.max(.004,f.ry*.75))**2<=1?at(u*W-.5,v*H-.5):0);
 }
 function baseline(component){if(component.targetIntent?.baseline)component.targetIntent.baseline={p:copy(component.p),focus:copy(component.focus),sun:copy(component.sun),leak:copy(component.leak)};}
 function retarget(plan,preLight,analysis=plan?.analysis){
  if(!valid(preLight)||!analysis?.lightRecovery||!plan?.components?.some(c=>c.p?.rayRecovery?.stage==='light'))return plan;
  const before=analysis.lightRecovery,records=new Map((before.measurements||[]).map(r=>[r.id,r])),out=copy(plan);let changed=false;
  for(const component of out.components){const d=component.p?.rayRecovery;if(d?.stage!=='light'||component.enabled===false)continue;
   for(const p of d.people){const old=records.get(p.id);if(!old||!(old.p50>.015))continue;const fresh=recordMetric(preLight,old,p.permission);if(!(fresh.p50>.015))continue;
    // Re-meter the same face after denoise/veil. Keep the original target and SNR
    // ceiling; this is not a new face estimate, skin-white target or second scan.
    const correction=clamp(Math.log2(Math.max(.0005,linear(old.p50))/Math.max(.0005,linear(fresh.p50))),-.25,.25),ev=clamp(p.ev+correction,0,Math.min(d.maxEV,p.ev+.25));if(Math.abs(ev-p.ev)>.015){p.ev=+ev.toFixed(6);changed=true;}
   }
   if(d.sceneEV>0&&before.metrics.p50>.015){const fresh=metrics(preLight),correction=clamp(Math.log2(Math.max(.0005,linear(before.metrics.p50))/Math.max(.0005,linear(fresh.p50))),-.1,.1),ev=clamp(d.sceneEV+correction,0,.7);if(Math.abs(ev-d.sceneEV)>.015){d.sceneEV=+ev.toFixed(6);changed=true;}}
   baseline(component);
  }
  return changed?out:plan;
 }
 function sceneLuma(data,i,descriptor,amount){const rgb=[linear(data[i]/255),linear(data[i+1]/255),linear(data[i+2]/255)],shown=Light.expose(rgb,descriptor.sceneEV*amount,(descriptor.ambientEV||0)*amount);return .2126*shown[0]+.7152*shown[1]+.0722*shown[2];}
 function boundary(before,after,component){
  const desc=component?.p?.rayRecovery;if(!desc?.people?.length||!valid(before)||!valid(after)||before.width!==after.width||before.height!==after.height)return null;
  const W=before.width,H=before.height;if(W<3||H<3)return null;const k=Math.min(1,128/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),N=w*h,inside=new Uint8Array(N),coverage=new Float32Array(N),distance=new Float32Array(N).fill(w+h),pixel=(i,size,count)=>Math.min(size-2,Math.max(1,Math.floor((i+.5)*size/count))),weights=desc.people.map(p=>{const at=Scope.weight(p.permission,W,H);return(x,y)=>at(pixel(x,W,w),pixel(y,H,h));});
  // The compact grid only measures distance. Coverage must come from the same
  // raster and source pixels as the rendered proxy: rebuilding a feathered
  // freehand mask at 128 px can label valid lit pixels as certain background.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=y*w+x,a=weights.reduce((n,at)=>n+at(x,y),0);coverage[j]=a;if(a>.5){inside[j]=1;distance[j]=0;}}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=y*w+x;if(x)distance[j]=Math.min(distance[j],distance[j-1]+1);if(y)distance[j]=Math.min(distance[j],distance[j-w]+1);}
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const j=y*w+x;if(x+1<w)distance[j]=Math.min(distance[j],distance[j+1]+1);if(y+1<h)distance[j]=Math.min(distance[j],distance[j+w]+1);}
  const near=[],far=[],a=before.data,b=after.data,amount=Number(component.p.rayRecoveryAmount??1);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=y*w+x;if(inside[j]||coverage[j]>.02)continue;const d=distance[j]/w;if(d<.003||d>.08||d>.025&&d<.04)continue;const xx=pixel(x,W,w),yy=pixel(y,H,h),i=(yy*W+xx)*4,L=lum(a,i);if(L<.035||L>.94||a[i+3]<250)continue;
   // Original object edges/highlights are not halo evidence. The test is for a
   // new band in otherwise flat, reliable background, relative to grading-only.
   const gradient=Math.max(Math.abs(lum(a,i-4)-lum(a,i+4)),Math.abs(lum(a,i-W*4)-lum(a,i+W*4)));if(gradient>.055)continue;
   // A held-down ambient (v159) re-quantizes the whole background: one 8-bit
   // step near black is a large ratio. A floor of a few dark levels keeps that
   // rounding out of the test; a real lit band is still several levels high.
   const floor=desc.ambientEV?.002:0,expected=sceneLuma(a,i,desc,amount),ev=Math.log2((Y(b,i)+floor+1/65535)/(expected+floor+1/65535));
   // v175 halo darkens the background next to the subject on purpose (the camera's own light ring, and the burn along
   // the outline); light spilling onto it is still a brightening, so with halo only a brightening counts.
   (d<=.025?near:far).push(desc.halo?Math.max(0,ev):ev);
  }
  return{nearCount:near.length,farCount:far.length,nearMedian:quantile(near.slice(),.5),farMedian:quantile(far.slice(),.5),nearP95:quantile(near.map(Math.abs),.95),farP95:quantile(far.map(Math.abs),.95)};
 }
 // v174: a lamp that gives lit skin the key light's colour (keyWarmth, film flash) moves a face out of its blue shade
 // on purpose, so a large colour change alone is no fault there. It is still one when the lit face does not end as skin:
 // the mean colour must sit in the skin hues (OKLab 15°–85°) at a skin-like chroma. Older recipes keep the plain test.
 function intendedSkin(light,lit){
  const d=light?.p?.rayRecovery;if(!d||d.skinTone!==1||!(d.keyWarmth||d.flash||d.deep)||lit[3]<20)return false;
  const r=lit[0]/lit[3],g=lit[1]/lit[3],b=lit[2]/lit[3],l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),q=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  const A=1.9779984951*l-2.428592205*m+.4505937099*q,B=.0259040371*l+.7827717662*m-.808675766*q,C=Math.hypot(A,B),hue=Math.atan2(B,A)*180/Math.PI;
  return C>.012&&C<.13&&hue>=15&&hue<=85;
 }
 // v213: the whole-body lamp lets dark things round the person join in a little on purpose, falling off with distance.
 // v259: the lamp of a group reaches the floor and the wall beside the people on purpose: up to .75 EV there is no fault.
 // There a fault is a band that stands out from the background further out, not the soft lift itself.
 function check(plan,before,after,{analysis=plan?.analysis,iteration=0,preLight=null,lightOnly=null,focused=null}={}){
  if(!valid(before)||!valid(after)||before.width!==after.width||before.height!==after.height)throw Error('Proxy trước/sau phải cùng kích thước.');
  const a=metrics(before),b=metrics(after),N=before.width*before.height;// v223: 'focused' is the photo after the cleaning and refocus layers, before any light. A glint that the refocus brings
  // back to white is not the lamp's doing: before this, a dozen such pixels first halved the flash and then dropped it.
  const sharp=valid(focused)&&focused.width===before.width&&focused.height===before.height?focused.data:null;let newlyClipped=0,focusClipped=0,crushed=0,absoluteChange=0,maxAbsRGBBytes=0,changedPixels=0,measuredPixels=0;
  for(let i=0;i<before.data.length;i+=4){if(before.data[i+3]<250)continue;const old=Math.max(before.data[i],before.data[i+1],before.data[i+2]),next=Math.max(after.data[i],after.data[i+1],after.data[i+2]);if(old<248&&next>=254){if(sharp&&Math.max(sharp[i],sharp[i+1],sharp[i+2])>=254)focusClipped++;else newlyClipped++;}if(lum(before.data,i)>.06&&lum(after.data,i)<.012)crushed++;
   let change=0;for(let c=0;c<3;c++){const delta=Math.abs(after.data[i+c]-before.data[i+c]);change+=delta;maxAbsRGBBytes=Math.max(maxAbsRGBBytes,delta);}absoluteChange+=change;measuredPixels++;if(change)changedPixels++;
  }
  const relativeNoise=m=>(m.lumaNoise+m.chromaNoise*.5)/Math.max(.035,m.robustMean),noiseBefore=relativeNoise(a),noiseAfter=relativeNoise(b),light=plan.components.find(c=>c.enabled!==false&&c.p?.rayRecovery?.stage==='light'),halo=light?boundary(preLight||before,lightOnly||after,light):null,faceEV=[],colors=[],lit=[0,0,0,0];
  for(const face of analysis?.lightRecovery?.measurements||[]){const p=light?.p.rayRecovery.people.find(p=>p.id===face.id);if(!p)continue;const old=recordMetric(before,face,p.permission),next=recordMetric(after,face,p.permission);if(old.p50>.02)faceEV.push(Math.log2((linear(next.p50)+1/65535)/(linear(old.p50)+1/65535)));
   const f=face.focus,W=before.width,H=before.height;for(let y=Math.max(0,Math.floor((f.cy-f.ry*.5)*H));y<Math.min(H,Math.ceil((f.cy+f.ry*.5)*H));y++)for(let x=Math.max(0,Math.floor((f.cx-f.rx*.5)*W));x<Math.min(W,Math.ceil((f.cx+f.rx*.5)*W));x++){const i=(y*W+x)*4,s=before.data[i]+before.data[i+1]+before.data[i+2],t=after.data[i]+after.data[i+1]+after.data[i+2];if(s<40||t<40)continue;lit[0]+=linear(after.data[i]/255);lit[1]+=linear(after.data[i+1]/255);lit[2]+=linear(after.data[i+2]/255);lit[3]++;colors.push(Math.hypot(before.data[i]/s-after.data[i]/t,before.data[i+1]/s-after.data[i+1]/t,before.data[i+2]/s-after.data[i+2]/t));}
  }
  const flags=[],clipRisk=newlyClipped>Math.max(2,N*.00005),focusRisk=focusClipped>Math.max(4,N*.001),noiseRisk=noiseAfter>noiseBefore*1.3&&b.lumaNoise>a.lumaNoise+.004,deep=light?.p.rayRecovery.deep>0,group=light?.p.rayRecovery.group===1,haloRisk=halo&&halo.nearCount>=12&&halo.farCount>=12&&(deep?halo.farMedian>1||halo.nearMedian-halo.farMedian>(group?.75:.3):halo.farP95>.1||halo.nearP95-halo.farP95>.20),colorRisk=quantile(colors.slice(),.5)>.08&&!intendedSkin(light,lit),blackRisk=crushed>Math.max(3,N*.001);
  if(clipRisk||focusRisk)flags.push('clipping');if(noiseRisk)flags.push('noise');if(haloRisk)flags.push('boundary');if(colorRisk)flags.push('color');if(blackRisk)flags.push('black-point');
  const requested=Math.max(0,...(light?.p.rayRecovery.people||[]).map(p=>p.ev)),medianFaceEV=quantile(faceEV.slice(),.5),underfilled=faceEV.length>0&&requested>1&&medianFaceEV<.15,meanAbsRGBBytes=absoluteChange/Math.max(1,measuredPixels*3),sceneResponseEV=Math.log2((linear(b.p50)+1/65535)/(linear(a.p50)+1/65535));
  // Report ineffective automatic proposals from rendered pixels, rather than
  // treating a nonzero descriptor or a large count of one-byte changes as proof
  // of recovery. This is diagnostic only: it never raises gain or bypasses QC.
  const lr=analysis?.lightRecovery,records=(lr?.measurements||[]).filter(m=>Number.isFinite(m.p50)),source=lr?.metrics||a,deficit=value=>clamp(Math.log2((linear(.34)+.0005)/(linear(value)+.0005)),0,4),expectedExposureEV=records.length?Math.max(0,...records.map(m=>deficit(m.p50))):source.p50<.32&&(source.robustMean??a.robustMean)<.36?deficit(source.p50):0,needsRecovery=expectedExposureEV>.25||Math.max(lr?.scores?.veil||0,(lr?.scores?.flareStreak||0)*.75)>.28||(lr?.scores?.lowLightNoise||0)>.3||(lr?.scores?.trueBlur||0)>.35||(lr?.focus?.need||0)*(lr?.focus?.confidence||0)>.3,nearIdentity=meanAbsRGBBytes<1.5&&Math.max(Math.abs(medianFaceEV),Math.abs(sceneResponseEV))<.1,hasSteps=plan.components.some(c=>c.enabled!==false&&Number(c.p?.rayRecoveryAmount??1)>0);
  const report={newClippedPixels:newlyClipped,...(sharp?{focusClippedPixels:focusClipped}:{}),crushedPixels:crushed,noiseBefore,noiseAfter,halo,medianFaceEV,skinChromaShift:quantile(colors,.5),underfilled,meanAbsRGBBytes,maxAbsRGBBytes,changedPixels,measuredPixels,sceneResponseEV,expectedExposureEV,nearIdentity,needsRecovery,flags};
  const status=!hasSteps?'Ảnh chưa cần hoặc chưa đủ dữ liệu để áp dụng cứu sáng tự động. Có thể chỉnh độ sáng hoặc khoanh vùng.':underfilled?'Vùng tối chưa đủ tín hiệu để bù mạnh. Có thể chọn lại vùng và chỉnh sáng thận trọng.':nearIdentity&&needsRecovery?'Tác động hiện rất nhẹ; chưa tạo được thay đổi rõ ở vùng cần cứu. Có thể tăng độ sáng hoặc chọn lại vùng.':nearIdentity?'Ảnh hiện chưa cần bù sáng hoặc phục hồi thêm; thay đổi tự động ở mức nhẹ.':'Đã kiểm tra vùng sáng, nhiễu và biên trên bản xem trước.';
  if(!flags.length)return{plan:null,metrics:report,status};
  const out=copy(plan),offending=new Set();
  if(haloRisk)offending.add('light');if(noiseRisk)offending.add(plan.components.some(c=>c.enabled!==false&&c.p?.rayRecovery?.stage==='detail')?'detail':'light');if(noiseRisk&&plan.components.some(c=>c.enabled!==false&&c.p?.rayRecovery?.stage==='focus'))offending.add('focus');if(colorRisk||blackRisk)offending.add(plan.components.some(c=>c.enabled!==false&&c.p?.rayRecovery?.stage==='veil')?'veil':plan.components.some(c=>c.enabled!==false&&c.p?.rayRecovery?.stage==='noise')?'noise':'light');if(clipRisk){offending.add('light');offending.add('detail');}if(focusRisk)offending.add('focus');
  let changed=false;for(const c of out.components){const d=c.p?.rayRecovery;if(c.enabled===false||!offending.has(d?.stage))continue;changed=true;
   if(iteration>=1)c.enabled=false;
   else if(d.stage==='light'){d.flashEV*=.5;d.sceneEV*=.75;for(const p of d.people)p.ev*=.75;
    // v174: subject pop (clarity on clothes and hair) and the film flash are the parts that push a bright subject's
    // highlights to white; they are halved first, so the second check does not have to drop the whole lamp.
    if(d.pop)d.pop=+(d.pop*.5).toFixed(4);if(d.flash)d.flash=+(d.flash*.7).toFixed(4);if(d.deep)d.deep=+(d.deep*.85).toFixed(4);}
   else c.p.rayRecoveryAmount=Number(c.p.rayRecoveryAmount??1)*.55;
   baseline(c);
  }
  return{plan:changed?out:null,metrics:report,status:iteration>=1?'Đã bỏ bước chưa an toàn; giữ phương án thận trọng để bạn kiểm tra.':'Đang giảm đúng bước có nguy cơ và kiểm tra lại.'};
 }
 return{VERSION:2,retarget,check};
});
