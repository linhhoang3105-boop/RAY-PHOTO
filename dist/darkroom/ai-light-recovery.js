/* Opt-in Composer v2 decisions. Histograms use normalized sRGB; exposure uses linear RGB.
   Only bounded measurements, native vector permissions and lamp geometry leave analysis. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./region-paint-core.js'):root.RayRegionPaint,()=>typeof module==='object'&&module.exports?require('./light-recovery-core.js'):root.RayLightRecovery,()=>typeof module==='object'&&module.exports?require('./ai-composer-core.js'):root.RayAIComposerCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.RayAILightRecovery=api;})(typeof globalThis!=='undefined'?globalThis:this,(Paint,getEngine,getNativeCore)=>{
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a)),copy=v=>JSON.parse(JSON.stringify(v)),linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,lum=(r,g,b)=>(.2126*r+.7152*g+.0722*b)/255;
 const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const styles=[
  {id:'recovery-auto-v2',name:'AI tự cứu sáng',description:'Tự đo ngược sáng, màn sáng mù, nhiễu và chi tiết của ảnh rồi chọn mức cứu cho từng phần; giữ màu gốc.'},
  {id:'recovery-backlight-v2',name:'Ngược sáng mạnh',description:'Mở vùng tối có tín hiệu, giữ vùng sáng và trang phục đen.'},
  {id:'recovery-veil-v2',name:'Khử mờ ánh sáng',description:'Giảm màn sáng mù có bằng chứng trước khi bù sáng nhẹ.'},
  {id:'recovery-flash-v2',name:'Flash máy ảnh',description:'Đèn gần trục máy, tập trung theo trường sáng riêng, giữ hậu cảnh.'},
  {id:'recovery-sunset-v2',name:'Flash mềm hoàng hôn',description:'Đèn rộng và mềm, giữ ánh sáng ấm hiện có của cảnh.'},
  {id:'recovery-detail-v2',name:'Cứu chi tiết',description:'Ưu tiên giảm nhiễu và kết cấu thật; không dựng lại chi tiết đã mất.'},
  {id:'recovery-filmflash-v2',name:'Flash phim tối ấm',description:'Như chụp flash máy compact: nền tối xuống, đèn rọi người; thêm một lớp tông phim ấm riêng, tắt được.'}
 ];
 // The opt-in film tone is an ordinary RAY colour layer, never part of the light
 // pass: turning it off leaves the flash recovery in the photo's own colour.
 // v161: deeper blacks (less lift, a little more contrast) so a lit face is not veiled in grey.
 const FILM_TONE={temp:.28,tint:.16,contrast:.17,sat:-.03,lift:.05,split:.15,toneHighlights:-.05,toneBlacks:-.10};
 // v174: Ngược sáng mạnh, Khử mờ ánh sáng và Cứu chi tiết chỉ khác AI tự cứu sáng vài hệ số nên trông gần như y hệt.
 // Bộ chọn chỉ hiện bốn lựa chọn khác nhau thật; AI tự cứu sáng tự đo và áp đúng phần việc của ba kiểu kia.
 // Mã cũ vẫn mở, lưu, áp và dựng đúng như trước.
 const VISIBLE={'recovery-auto-v2':['recovery-backlight-v2','recovery-veil-v2','recovery-detail-v2'],'recovery-flash-v2':[],'recovery-sunset-v2':[],'recovery-filmflash-v2':[]};
 const visibleStyles=()=>styles.filter(s=>Object.hasOwn(VISIBLE,s.id)).map(s=>({...s,...(VISIBLE[s.id].length?{aliases:VISIBLE[s.id].slice()}:{})}));
 const isStyle=id=>styles.some(s=>s.id===id),median=a=>{if(!a.length)return 0;a.sort((x,y)=>x-y);return a[Math.floor(a.length/2)];};
 function plane(m,name){
  const data=m?.[name],W=m?.width,H=m?.height;if(!data||!Number.isInteger(W)||!Number.isInteger(H)||W<1||H<1||data.length!==W*H)return null;
  let divisor=data instanceof Uint8Array||data instanceof Uint8ClampedArray?255:1;if(divisor===1)for(let j=0;j<data.length;j+=Math.max(1,Math.floor(data.length/256)))if(data[j]>1){divisor=255;break;}
  return{at(u,v){return clamp(data[Math.min(H-1,Math.max(0,Math.floor(v*H)))*W+Math.min(W-1,Math.max(0,Math.floor(u*W)))]/divisor);}};
 }
 function metrics(data,W,H,weight=()=>1){
  const bins=new Float64Array(256),maxBins=new Float64Array(256),residual=[],chroma=[],gradients=[],edgeRatios=[];let count=0,total=0,shadow=0,high=0,rclip=0,gclip=0,bclip=0,flat=0,edge=0,structured=0,contrast=0,warm=0,tint=0;
  const at=(x,y)=>{const i=(Math.max(0,Math.min(H-1,y))*W+Math.max(0,Math.min(W-1,x)))*4;return lum(data[i],data[i+1],data[i+2]);},step=Math.max(1,Math.ceil(Math.sqrt(W*H/180000)));
  for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){const i=(y*W+x)*4,w=clamp(weight((x+.5)/W,(y+.5)/H))*data[i+3]/255;if(w<.02)continue;
   const r=data[i],g=data[i+1],b=data[i+2],l=lum(r,g,b),L=at(x-1,y),R=at(x+1,y),U=at(x,y-1),D=at(x,y+1),gx=(R-L)/2,gy=(D-U)/2,grad=Math.hypot(gx,gy),base=(L+R+U+D)/4;
   count+=w;total+=l*w;warm+=(r-b)/255*w;tint+=((r+b)/2-g)/255*w;bins[Math.round(l*255)]+=w;maxBins[Math.max(r,g,b)]+=w;shadow+=(l<.15?w:0);high+=(l>.85?w:0);rclip+=(r>=250?w:0);gclip+=(g>=250?w:0);bclip+=(b>=250?w:0);contrast+=Math.max(Math.abs(l-base),grad)*w;
   if(w>.6){if(grad>.015)gradients.push(grad);if(x>0&&y>0&&x<W-1&&y<H-1&&grad<.035&&Math.abs(R-L)<.07&&Math.abs(D-U)<.07){flat++;residual.push(Math.abs(l-base));const rg=(r-g)/255,bg=(b-g)/255,rg0=[i-4,i+4,i-W*4,i+W*4].reduce((n,k)=>n+(data[k]-data[k+1])/255,0)/4,bg0=[i-4,i+4,i-W*4,i+W*4].reduce((n,k)=>n+(data[k+2]-data[k+1])/255,0)/4;chroma.push((Math.abs(rg-rg0)+Math.abs(bg-bg0))/2);}
    if(x>3&&y>3&&x<W-4&&y<H-4&&grad>.025){edge++;const g3x=(at(x+3,y)-at(x-3,y))/6,g3y=(at(x,y+3)-at(x,y-3))/6,dot=gx*g3x+gy*g3y;if(dot>0&&dot>Math.hypot(g3x,g3y)*grad*.65){structured++;edgeRatios.push(grad/Math.max(.001,Math.hypot(g3x,g3y)));}}
   }
  }
  const percentile=(q,h=bins)=>{let n=0;for(let j=0;j<256;j++){n+=h[j];if(n>=count*q)return j/255;}return 0;};
  const p05=percentile(.05),p10=percentile(.1),p50=percentile(.5),p90=percentile(.9),p95=percentile(.95),p99=percentile(.99);let trimmed=0,trimWeight=0;for(let j=Math.ceil(p10*255);j<=Math.floor(p90*255);j++){trimmed+=j/255*bins[j];trimWeight+=bins[j];}
  const lumaNoise=clamp(median(residual)*1.25),chromaNoise=clamp(median(chroma)*1.25),edgeStrength=clamp(median(gradients)*8),edgeConfidence=clamp(structured/Math.max(8,edge))*smooth(.0005,.02,edge/Math.max(1,count));
  return{p05,p10,p50,p90,p95,p99,robustMean:trimWeight?trimmed/trimWeight:0,shadowCoverage:count?shadow/count:0,highlightCoverage:count?high/count:0,clipR:count?rclip/count:0,clipG:count?gclip/count:0,clipB:count?bclip/count:0,lumaNoise,chromaNoise,noiseConfidence:clamp(flat/Math.max(32,count*.2))*smooth(.001,.02,lumaNoise+chromaNoise),edgeStrength,edgeConfidence,sharpness:smooth(1.08,2.5,median(edgeRatios)),blackPoint:p05,localContrast:count?clamp(contrast/count*6):0,mean:count?total/count:0,warmCast:count?clamp(warm/count,-1,1):0,tintCast:count?clamp(tint/count,-1,1):0,channelP95:percentile(.95,maxBins)};
 }
 function vector(values,W,H,feather=.18){
  if(!Paint?.contours)return null;const paths=Paint.contours({width:W,height:H,data:values},.5).filter(p=>p.length>=4&&Math.abs(p.reduce((n,a,i)=>{const b=p[(i+1)%p.length];return n+a[0]*b[1]-b[0]*a[1];},0))>.0001).slice(0,8),points=[];let x0=1,y0=1,x1=0,y1=0;
  for(const path of paths){const budget=Math.max(12,Math.floor(900/paths.length)),loop=path.filter((_,i)=>i%Math.max(1,Math.ceil(path.length/budget))===0).map(p=>p.map(v=>+clamp(v).toFixed(6)));if(loop.length<3)continue;for(const p of loop){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}loop.push(loop[0].slice());if(points.length)points.push(loop[0].slice(),...loop.slice(1),points[0].slice());else points.push(...loop);}
  if(points.length<4)return null;return{adjustRegion:'in',adjustRegionShape:'freehand',adjustRegionX:(x0+x1)/2,adjustRegionY:(y0+y1)/2,adjustRegionRX:Math.max(.001,(x1-x0)/2),adjustRegionRY:Math.max(.001,(y1-y0)/2),adjustRegionAngle:0,adjustRegionFeather:feather,adjustRegionStrokes:[{mode:'lasso',size:.004,points}]};
 }
 function faceBoxes(faces){
  const out=[];for(const face of faces||[]){const pts=(Array.isArray(face)?face:[]).filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);if(pts.length<4)continue;const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);if(w<.006||h<.006)continue;const f={cx:(Math.max(...xs)+Math.min(...xs))/2,cy:(Math.max(...ys)+Math.min(...ys))/2,rx:w*.52,ry:h*.52};if(!out.some(q=>Math.hypot((q.cx-f.cx)/Math.max(q.rx,f.rx),(q.cy-f.cy)/Math.max(q.ry,f.ry))<.8))out.push(f);if(out.length===10)break;}return out;
 }
 // A narrow ridge needs support along its axis and a real bright source. A white
 // object/edge or an isolated bright face pixel is insufficient evidence of flare.
 function flareEvidence(data,W,H,scene,foreground,faces){
  if(!foreground||!faces.length||scene.p99<.88)return 0;const k=Math.min(1,256/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));if(w<30||h<30)return 0;
  const at=(x,y)=>{const i=(Math.min(H-1,Math.max(0,Math.floor((y+.5)*H/h)))*W+Math.min(W-1,Math.max(0,Math.floor((x+.5)*W/w))))*4;return lum(data[i],data[i+1],data[i+2]);};let hits=0,eligible=0,energy=0;
  for(let y=13;y<h-13;y+=2)for(let x=13;x<w-13;x+=2){const u=(x+.5)/w,v=(y+.5)/h;if(foreground.at(u,v)<.4||!faces.some(r=>((u-r.focus.cx)/(r.focus.rx*1.5))**2+((v-r.focus.cy)/(r.focus.ry*1.5))**2<=1))continue;const L=at(x,y);if(L<.18||L>.91)continue;eligible++;let best=0;
   for(const [dx,dy]of [[1,0],[0,1],[1,1],[1,-1]]){const a=at(x-dy*4,y+dx*4),b=at(x+dy*4,y-dx*4),excess=L-(a+b)/2,along=Math.min(at(x+dx*10,y+dy*10),at(x-dx*10,y-dy*10));if(excess>.045&&along>L-.075)best=Math.max(best,smooth(.045,.18,excess)*(1-smooth(.075,.16,Math.abs(L-along))));}
   if(best>.1){hits++;energy+=best;}
  }
  return eligible>12?smooth(.008,.08,hits/eligible)*clamp(energy/Math.max(1,hits)):0;
 }
 function analyze(data,W,H,{maps=null,faces=[],base={}}={}){
  const scene=metrics(data,W,H),fg=plane(maps,'foreground'),skin=plane(maps,'skin'),hair=plane(maps,'hair'),boxes=faceBoxes(faces),scale=Math.min(1,384/Math.max(W,H)),w=Math.max(2,Math.round(W*scale)),h=Math.max(2,Math.round(H*scale)),people=[],measurements=[];
  let foregroundCount=0,semanticSupport=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=(x+.5)/w,v=(y+.5)/h,p=fg?.at(u,v)||0;foregroundCount+=p;semanticSupport+=p*Math.max(skin?.at(u,v)||0,hair?.at(u,v)||0);}
  const hasPerson=!!fg&&foregroundCount>w*h*.002&&foregroundCount<w*h*.97,credibleFaces=hasPerson?boxes.filter(f=>(fg.at(f.cx,f.cy)+fg.at(f.cx,f.cy+f.ry*.4))/2>.45):[];
  for(const [index,f]of credibleFaces.entries()){
   const permission=new Float32Array(w*h),skinValues=new Float32Array(w*h),hairValues=new Float32Array(w*h);
   const ownership=(u,v)=>{let best=Infinity,winner=-1;for(let j=0;j<credibleFaces.length;j++){const q=credibleFaces[j],d=((u-q.cx)/Math.max(.04,q.rx*2.2))**2+((v-q.cy)/Math.max(.12,q.ry*6))**2;if(d<best){best=d;winner=j;}}return winner===index?1:0;};
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=(x+.5)/w,v=(y+.5)/h,j=y*w+x,p=fg.at(u,v)*ownership(u,v);permission[j]=p;skinValues[j]=p*(skin?.at(u,v)||0);hairValues[j]=p*(hair?.at(u,v)||0);}
   const region=vector(permission,w,h);if(!region)continue;const m=metrics(data,W,H,(u,v)=>{const radius=((u-f.cx)/Math.max(.004,f.rx*.78))**2+((v-f.cy)/Math.max(.004,f.ry*.78))**2;return radius<1?fg.at(u,v)*Math.max(.7,skin?.at(u,v)||0):0;});
   const confidence=clamp(.78+.17*fg.at(f.cx,f.cy)),signal=smooth(.008,.055,m.p10),noiseScore=smooth(.008,.045,m.lumaNoise+m.chromaNoise),target=clamp(m.p90*.72+scene.robustMean*.15,.26,scene.robustMean<.14?.32:.43),maxEV=(.35+2.05*confidence)*signal*(1-.65*noiseScore),ev=clamp(Math.log2(Math.max(.0005,linear(target))/Math.max(.0005,linear(m.p50))),0,maxEV),id='person-'+index;
   const record={id,permission:region,ev,confidence,noise:clamp(m.lumaNoise+m.chromaNoise)},skinRegion=vector(skinValues,w,h,.32),hairRegion=vector(hairValues,w,h,.25);if(skinRegion)record.skinRegion=skinRegion;if(hairRegion)record.hairRegion=hairRegion;people.push(record);
   measurements.push({id,focus:copy(f),mean:m.mean,p10:m.p10,p50:m.p50,p90:m.p90,p95:m.p95,channelP95:m.channelP95,noise:m.lumaNoise,chromaNoise:m.chromaNoise,confidence,warmCast:m.warmCast,tintCast:m.tintCast});
  }
  let groupBounds=null;
  if(!people.length&&hasPerson&&foregroundCount>w*h*.04&&semanticSupport>w*h*.001){
   const permission=new Float32Array(w*h),skinValues=new Float32Array(w*h),hairValues=new Float32Array(w*h);let x0=w,y0=h,x1=0,y1=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=(x+.5)/w,v=(y+.5)/h,j=y*w+x,p=fg.at(u,v);permission[j]=p;skinValues[j]=p*(skin?.at(u,v)||0);hairValues[j]=p*(hair?.at(u,v)||0);if(p>.6){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);}}
   const region=vector(permission,w,h),m=metrics(data,W,H,(u,v)=>fg.at(u,v));
   if(region&&x1>x0&&y1>y0){
    // A measured foreground group is not a detected face. Give it one restrained
    // broad fill, never individual face ellipses or skin-derived face identities.
    const target=Math.min(.34,Math.max(m.p50,m.p90*.65)),ev=clamp(Math.log2(Math.max(.0005,linear(target))/Math.max(.0005,linear(m.p50))),0,.85)*smooth(.006,.04,m.p50)*(1-smooth(.01,.05,m.lumaNoise+m.chromaNoise)*.65),p={id:'subject-group',permission:region,ev,confidence:.55,noise:clamp(m.lumaNoise+m.chromaNoise)},skinRegion=vector(skinValues,w,h,.32),hairRegion=vector(hairValues,w,h,.25);if(skinRegion)p.skinRegion=skinRegion;if(hairRegion)p.hairRegion=hairRegion;people.push(p);groupBounds={x0:x0/w,y0:y0/h,x1:x1/w,y1:y1/h};
   }
  }
  const faceMean=measurements.length?measurements.reduce((n,m)=>n+m.mean,0)/measurements.length:Number(base.subjectBrightness)||scene.mean,faceSpan=measurements.length?Math.max(...measurements.map(m=>m.p90-m.p10)):scene.p90-scene.p10,background=Number(base.backgroundBrightness)||scene.robustMean,sourceConfidence=measurements.length?measurements.reduce((n,m)=>n+m.confidence,0)/measurements.length:people[0]?.confidence||0;
  // v176: a black point a quarter of the way to white with flat local contrast is a veil (sun flare over the lens, haze)
  // whether or not the brightest source reaches the frame's top 1 % (a backlit portrait read p99 .859 against .86 and
  // got no dehaze at all). Below a black point of .2 the bright-source rule is unchanged. The raised floor only counts
  // when it sits well below the subject (dimmest measured face, else the scene median): a dim faded group whose faces
  // are hardly brighter than its 5 % shadows is underexposed, and dehaze would only darken those faces.
  const floorRatio=linear(scene.blackPoint)/Math.max(.0005,measurements.length?Math.min(...measurements.map(m=>linear(m.p50))):linear(scene.p50)),brightSource=scene.p99>.86&&scene.p95-scene.p50>.12,veil=smooth(.08,.24,scene.blackPoint)*(1-smooth(.10,.25,scene.localContrast))*(brightSource?.8:.25+.55*smooth(.2,.3,scene.blackPoint)*(1-smooth(.5,.75,floorRatio))),noise=smooth(.008,.04,scene.lumaNoise+scene.chromaNoise),scores={backlight:smooth(.10,.34,background-faceMean)*sourceConfidence,severeShadow:(1-smooth(.06,.22,measurements.length?Math.min(...measurements.map(m=>m.p50)):scene.p50))*smooth(.3,.7,scene.p90),veil,flareStreak:flareEvidence(data,W,H,scene,fg,measurements),lowLightNoise:(1-smooth(.15,.4,scene.p50))*noise,mixedLight:smooth(.2,.5,faceSpan)*sourceConfidence,trueBlur:(1-scene.sharpness)*(1-noise)*scene.edgeConfidence,clippingRisk:clamp(Math.max(scene.clipR,scene.clipG,scene.clipB)*12),recognitionConfidence:sourceConfidence};
  const focus=measurements.map(m=>m.focus),cx=focus.length?focus.reduce((n,f)=>n+f.cx,0)/focus.length:groupBounds?(groupBounds.x0+groupBounds.x1)/2:.5,cy=focus.length?focus.reduce((n,f)=>n+f.cy+f.ry*.8,0)/focus.length:groupBounds?groupBounds.y0+(groupBounds.y1-groupBounds.y0)*.32:.4,rx=focus.length?clamp(Math.max(...focus.map(f=>Math.abs(f.cx-cx)+f.rx*3)),.28,.95):groupBounds?clamp((groupBounds.x1-groupBounds.x0)*.7,.10,.95):.65,ry=focus.length?clamp(Math.max(...focus.map(f=>Math.abs(f.cy-cy)+f.ry*4.5)),.48,.95):groupBounds?clamp((groupBounds.y1-groupBounds.y0)*.72,.12,.95):.75;
  // Scene recovery is independent of the silhouette. A low-key bright-source scene stays restrained.
  const sceneNeed=clamp(Math.log2(Math.max(.0005,linear(.27)) / Math.max(.0005,linear(scene.p50)))*.24,0,brightSource?.22:.65)*(1-noise*.7);
  // Ambient underexposure can leave faces a little brighter than the background.
  // A restrained scene lift then reaches missing detections without inventing a
  // person mask. Bright backgrounds and backlight keep their existing treatment.
  const ambientGate=(1-smooth(.58,.76,scene.p90))*(1-smooth(.32,.44,scene.p50))*(1-smooth(.35,.45,scene.robustMean))*(1-smooth(.10,.35,scores.backlight));
  // Meter the scene's actual exposure deficit, including when recognition fails.
  // P90 rejects broad bright backgrounds; an isolated white scan border does
  // not suppress recovery. A common EV preserves relative material/skin values.
  const ambientEV=clamp(Math.log2(Math.max(.0005,linear(.38))/Math.max(.0005,linear(scene.p50)))*.85,0,.7)*ambientGate*(1-noise*.30);
  const sceneEV=Math.max((!people.length||background<.23&&faceMean<.23)?sceneNeed:0,ambientEV);
  const groupMiddle=median(measurements.map(m=>m.p50)),subjectEvidence=Math.max(ambientGate,scores.backlight,(1-smooth(.16,.28,groupMiddle))*sourceConfidence);
  const commonNeed=measurements.length?clamp(Math.log2(Math.max(.0005,linear(.43))/Math.max(.0005,linear(groupMiddle))),0,4)*subjectEvidence:0;
  for(const p of people){const m=measurements.find(m=>m.id===p.id);if(!m)continue;
   const signal=smooth(.008,.055,m.p10),noiseScore=smooth(.008,.045,m.noise+m.chromaNoise),ceiling=(.35+3.65*p.confidence)*signal*(1-.65*noiseScore);
   // The old per-face P90 target alone follows an underexposed face downward.
   // Add the same bounded illumination deficit to the group, after scene lift;
   // never normalize different complexions to one per-face output value.
   p.ev=Math.max(p.ev,clamp(Math.max(0,commonNeed-sceneEV),0,ceiling));
  }
  const descriptor={version:2,stage:'light',material:'region',skinTone:1,field:{cx,cy:clamp(cy),rx,ry,angle:0,softness:.7},people,sceneEV,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:.7*(1-noise*.65)*(1-scores.clippingRisk*.75)};
  const warnings=[];if(!measurements.length)warnings.push('no-people');if(boxes.length&&!measurements.length||hasPerson&&!boxes.length||faces.length>10)warnings.push('weak-mask');if(scene.p10<=8/255)warnings.push('lost-shadows');if(Math.max(scene.clipR,scene.clipG,scene.clipB)>.005)warnings.push('clipped-source');if(scores.trueBlur>.35)warnings.push('uncertain-blur');
  const metricNames=['p05','p10','p50','p90','p95','p99','robustMean','shadowCoverage','highlightCoverage','clipR','clipG','clipB','lumaNoise','chromaNoise','noiseConfidence','edgeStrength','edgeConfidence','blackPoint','localContrast'];
  return{version:2,metrics:Object.fromEntries(metricNames.map(k=>[k,scene[k]])),scores,descriptor:getEngine().validate(descriptor),measurements,warnings};
 }
 function component(id,title,role,descriptor,reason){
  const d=getEngine().validate(descriptor),focus={cx:d.field.cx,cy:d.field.cy,rx:d.field.rx,ry:d.field.ry},p={rayRecovery:d,rayRecoveryAmount:1,rayRecoveryBrightness:0},sun={x:.5,y:.1},leak={x:.08,y:.08},targetIntent={role,adaptive:true,regionSource:d.people.length?'ai':'all'};
  targetIntent.baseline={p:copy(p),focus:copy(focus),sun:copy(sun),leak:copy(leak)};return{id,title,role,enabled:true,p,focus,sun,leak,reason,targetIntent};
 }
 function generate(a,{style='recovery-auto-v2',seed=1}={}){
  if(!isStyle(style)||a?.lightRecovery?.version!==2)throw Error('Cần phân tích cứu sáng v2 cho ảnh hiện tại.');const lr=a.lightRecovery,d=copy(lr.descriptor),film=style==='recovery-filmflash-v2',mode=style==='recovery-flash-v2'||film?'hard':style==='recovery-sunset-v2'?'soft':'natural';d.mode=mode;
  d.guidanceKey='recovery-'+a.fingerprint+'-'+style+'-'+(seed>>>0);
  if(mode==='hard'){d.field.rx*=.88;d.field.ry*=.92;d.field.softness=.42;}
  // A compact camera's flash is at the lens: the whole figure is about equally far from it.
  if(film){d.field.rx=Math.min(1.5,d.field.rx*1.3);d.field.ry=Math.min(1.5,d.field.ry*1.6);d.field.softness=.9;}if(mode==='soft'){d.field.rx=Math.min(1.5,d.field.rx*1.20);d.field.ry=Math.min(1.5,d.field.ry*1.12);d.field.softness=.88;d.warmth=clamp(Number(a.warmCast)||0,0,.15)*.4;}
  if(style==='recovery-backlight-v2'){for(const p of d.people)if(p.ev>.00001)p.ev=Math.min(d.maxEV,p.ev*1.25+.08);d.sceneEV*=.85;}
  if(style==='recovery-veil-v2'){for(const p of d.people)p.ev*=.90;d.sceneEV*=.95;}if(style==='recovery-detail-v2'){for(const p of d.people)p.ev*=.85;d.sceneEV*=.95;}
  // v174 AI tự cứu sáng thích ứng: mỗi phần việc chỉ mạnh lên khi ảnh có bằng chứng cho nó.
  //  ngược sáng (nền sáng hơn mặt) → mở người thêm tới 25 % + 0,08 EV, giữ cảnh;
  //  màn sáng mù/vệt flare → khử mờ mạnh hơn, bớt bù sáng; ảnh không cần sáng thêm nhưng còn kết cấu → ưu tiên chi tiết.
  const m0=lr.metrics,s0=lr.scores,adaptive=style==='recovery-auto-v2',veil0=Math.max(s0.veil,s0.flareStreak*.75),need0=Math.max(0,...d.people.map(p=>p.ev),d.sceneEV);
  const backK=adaptive?clamp(s0.backlight)*(1-s0.lowLightNoise*.5):0,veilK=adaptive?smooth(.32,.72,veil0)*(s0.lowLightNoise<.7?1:0):0,detailK=adaptive?(1-smooth(.25,1.1,need0))*clamp(m0.edgeConfidence)*(1-clamp(s0.trueBlur)):0;
  if(backK>.02){for(const p of d.people)if(p.ev>.00001)p.ev=Math.min(d.maxEV,p.ev*(1+.25*backK)+.08*backK);d.sceneEV*=1-.15*backK;}
  if(veilK>.02){for(const p of d.people)p.ev*=1-.10*veilK;d.sceneEV*=1-.05*veilK;}
  // v174 "hậu kỳ đèn" cho bốn kiểu người dùng hay dùng: đèn của AI Composer (v167–v173) — làm sạch trước khi chiếu, đèn
  // chính vào từng mặt, vá mặt nạ, đèn tóc, tách nền, sắc đèn theo cảnh, Flash phim — mỗi kiểu một tính cách:
  //  · AI tự cứu sáng: tự nhiên, ánh đèn mang màu ánh sáng chính của cảnh, không tách nền, không flash;
  //  · Flash máy ảnh: đèn trắng rọi thẳng, mặt sáng đều (flash 75 %), nền lùi vừa; luôn bắn kể cả khi mặt đã đủ sáng;
  //  · Flash mềm hoàng hôn: đèn rộng, ấm màu nắng chiều (sắc đèn 0,5–0,65), flash nhẹ 35 %, nền lùi nhẹ;
  //  · Flash phim tối ấm: flash máy phim compact — nền giữ tối, mặt sáng trong (flash 100 %), nền lùi mạnh; lớp tông phim
  //    ấm vẫn là lớp riêng.
  // Chỉ khi AI đo được mặt (có tâm, cỡ mặt): mức của mặt theo độ tối thật của nó (đích tự nhiên 0,36, flash 0,40; mặt rất
  // tối/ngược sáng thấp hơn 0,06 vì nâng quá nhiều sẽ lộ khối nén JPEG), thay cho
  // giới hạn cũ theo độ tối P10 vốn giữ một mặt rất tối ở 0,6 EV — bước làm sạch trước khi chiếu đã lo phần nhiễu.
  const LOOK={'recovery-auto-v2':{target:.36,punch:0,hair:.6,pop:0,flash:0,key:'scene'},'recovery-flash-v2':{target:.40,punch:.35,hair:1,pop:.7,flash:.75,key:'white'},'recovery-sunset-v2':{target:.38,punch:.2,hair:1,pop:.45,flash:.35,key:'sunset'},'recovery-filmflash-v2':{target:.40,punch:.35,hair:1,pop:1,flash:1,key:'white'}}[style],faced=[];
  if(LOOK&&d.material==='region'){
   for(const p of d.people){const m=lr.measurements.find(r=>r.id===p.id),f=m?.focus;if(!m||!f||![f.cx,f.cy,f.rx,f.ry].every(Number.isFinite)||!(f.rx>0&&f.ry>0))continue;
    p.face={cx:+clamp(f.cx,0,1).toFixed(5),cy:+clamp(f.cy,0,1).toFixed(5),rx:+clamp(f.rx,.002,.5).toFixed(5),ry:+clamp(f.ry,.002,.5).toFixed(5)};faced.push(p);
    if(m.confidence>.6&&Number.isFinite(m.p50))p.ev=+Math.min(d.maxEV,Math.max(p.ev,clamp(Math.log2(linear(LOOK.target-.06*(1-smooth(.10,.34,m.p50)))/Math.max(.0008,linear(m.p50))),0,4)*(1-.25*lr.scores.lowLightNoise))).toFixed(4);}
   if(faced.length){
    // A face metered deep in shade or against the light has little real data: a full film flash lifts it into a bright,
    // smooth pink mask with the hair round it still dark. The darker the darkest metered face, the gentler the flash.
    const dark=Math.max(...faced.map(p=>{const m=lr.measurements.find(r=>r.id===p.id);return Number.isFinite(m?.p50)?1-smooth(.10,.34,m.p50):0;}));
    d.faceLight=1;d.restoreFirst=1;d.edge=1;d.halo=1;d.faceKey=1;d.retouch=1;d.hairLight=LOOK.hair;d.hairTone=1;if(LOOK.pop)d.pop=+(LOOK.pop*(1-.35*dark)).toFixed(3);if(LOOK.flash)d.flash=+(LOOK.flash*(1-.6*dark)).toFixed(3);
    // Key colour: the scene's own key, held back so a grey shadowed face turns warm skin, not olive (auto ≤ 0,35; sunset 0,5–0,65).
    // v177 Flash máy ảnh: a camera flash is white whatever the scene. Against the light most of the face's level comes
    // from the flash, and with the white balance set by the warm backlit scene a white flash reads slightly cool on skin
    // (the rosy skin of a real flash photo: measured hue 30° against 36° for a warm key). The key cools with the backlight
    // score, at most to -0.3; a photo that is not backlit keeps its key. A face metered deep in shadow has little real
    // colour left: turned cool it reads as a pale pink mask on a dark silhouette, so the darker it is the less it cools
    // (the same 'dark' measure as the flash strength above). Flash phim keeps its warm film look.
    const est=clamp(.25+(Number(a.warmCast)||0)*6,-.5,.9),bl=clamp(lr.scores.backlight);let key=LOOK.key==='scene'?clamp(est*.45,-.3,.35):LOOK.key==='sunset'?clamp(est*.8,.5,.65):clamp(est*.4,0,.3);
    if(style==='recovery-flash-v2'){const cool=bl*(1-dark);key=clamp(key*(1-cool)-.7*cool,-.3,.3);}if(Math.abs(key)>.001)d.keyWarmth=+key.toFixed(3);
   }
  }
  const need=Math.max(0,...d.people.map(p=>p.ev)),lampNeeded=need>.00001;d.flashEV=(lampNeeded?(mode==='hard'?.50+.45*clamp(need,0,4):mode==='soft'?.28+.28*clamp(need,0,4):.80*Math.max(0,need-1.2)):0)*(1-lr.scores.lowLightNoise*.55);d.sceneEV=Math.max(0,d.sceneEV);
  if(film&&(lampNeeded||faced.length)){
   // Flash exposure compensation: the brighter the ambient scene, the more it is
   // held down. The lit subject receives the same amount back from the lamp.
   const ambient=-clamp((.50+1.20*clamp(lr.scores.backlight))*smooth(.14,.34,lr.metrics.robustMean),0,1.7);
   // The person's measured need stays the measure of the face: the lamp returns
   // the held-down ambient, adds a small flash punch, and only what maxEV cuts
   // from a very dark subject moves into the lamp. The total gain over the
   // source stays within maxEV (core: person cap = maxEV - ambientEV).
   if(ambient<-.01){d.ambientEV=+ambient.toFixed(4);d.sceneEV=0;let overflow=0;
    for(const p of d.people)if(p.ev>.00001){const want=p.ev-ambient;overflow=Math.max(overflow,want-d.maxEV);p.ev=Math.min(d.maxEV,want);}
    d.flashEV=Math.min(3,(faced.length?LOOK.punch:.80*Math.max(0,need-1.2)+.35)*(1-lr.scores.lowLightNoise*.55)+Math.max(0,overflow));}
  }
  // v177 Flash máy ảnh against the light: a real flash photo (a Threads before/after pair measured face +1.85 EV, the
  // backlit background behind −0.8 EV, the sun-rimmed hair down with it) is taken with the ambient exposure held down so
  // the bright background keeps its colour, and the flash lights the subject. The more the background outshines the face,
  // the more the scene is held down (at most 0.9 EV, less than Flash phim); the lamp gives the person the same amount
  // back, so every metered face keeps its level. A photo that is not backlit (backlight score 0) is unchanged.
  if(style==='recovery-flash-v2'&&faced.length){
   // A scene that itself needs a lift (sceneEV) cannot also be held down: its need is taken off the hold-down first,
   // and a lit face keeps that lift too (its level is sceneEV + its own EV). The hold-down never takes from a face more
   // than its lamp can give back (person EV at most maxEV).
   const lift=Math.max(0,d.sceneEV),giveBack=Math.max(0,...d.people.map(p=>p.ev))+lift-d.maxEV,ambient=Math.max(Math.min(0,giveBack),Math.min(0,lift-clamp(1.6*clamp(lr.scores.backlight)*smooth(.14,.34,lr.metrics.robustMean),0,.9)));
   if(ambient<-.1){d.ambientEV=+ambient.toFixed(4);d.sceneEV=0;for(const p of d.people)if(p.ev>.00001)p.ev=+Math.min(d.maxEV,p.ev+lift-ambient).toFixed(4);}
  }
  // Each metered face already carries its own need: the flash adds only its punch (the face pass sets the face's level).
  if(faced.length&&!(film&&d.ambientEV))d.flashEV=+(LOOK.punch*(1-lr.scores.lowLightNoise*.55)).toFixed(4);
  const components=[],m=lr.metrics,s=lr.scores,noiseEvidence=smooth(.004,.024,m.lumaNoise+m.chromaNoise)*m.noiseConfidence,veilEvidence=Math.max(s.veil,s.flareStreak*.75),detailWanted=style==='recovery-detail-v2'||style==='recovery-auto-v2'||style==='recovery-backlight-v2'||film;
  const native=getNativeCore?.();
  for(const p of d.people){const face=lr.measurements.find(m=>m.id===p.id),energy=p.ev+d.sceneEV+d.flashEV;
   if(!p.skinRegion||!face||face.confidence<.75||!Number.isFinite(face.warmCast)||!Number.isFinite(face.tintCast)||typeof native?.skinBalance!=='function')continue;
   const correction=native.skinBalance(face,energy,.45);
   if(correction?.toneLocalColorAmount>.03)p.balance={color:correction.toneLocalColor,amount:Math.min(.3,correction.toneLocalColorAmount)};
  }
  function filmTone(){
   // Last in the stack: restoration first, artistic colour after (spec 5).
   const p={...FILM_TONE},focus={cx:d.field.cx,cy:d.field.cy,rx:d.field.rx,ry:d.field.ry},sun={x:.5,y:.1},leak={x:.08,y:.08};
   return{id:'recovery-film',title:'Tông phim tối ấm',role:'grade',enabled:true,p,focus,sun,leak,reason:'Lớp màu riêng: ấm, tương phản nhẹ như phim máy compact. Tắt lớp này thì ảnh giữ màu gốc.',targetIntent:{role:'grade',adaptive:true,regionSource:'all',baseline:{p:copy(p),focus:copy(focus),sun:copy(sun),leak:copy(leak)}}};
  }
  function restoration(stage,strength,scope='scene',extra=null){
   const desc={...copy(d),stage,skinTone:undefined,faceLight:undefined,restoreFirst:undefined,hairLight:undefined,pop:undefined,faceKey:undefined,retouch:undefined,keyWarmth:undefined,flash:undefined,edge:undefined,halo:undefined,hairTone:undefined,ambientEV:0,sceneEV:0,flashEV:0,warmth:0,brightnessEV:0,people:scope==='people'?copy(d.people).map(p=>({...p,ev:0})):[],restoration:{version:2,stage,strength:clamp(strength),lumaNoise:m.lumaNoise,chromaNoise:m.chromaNoise,confidence:stage==='noise'?m.noiseConfidence:stage==='veil'?veilEvidence:m.edgeConfidence,preserveGrain:false,blur:s.trueBlur,clippingRisk:s.clippingRisk,scope,...(extra||{})}};
   return component('recovery-'+stage,stage==='noise'?'Giảm nhiễu vùng tối':stage==='veil'?'Giảm màn sáng mù':'Chi tiết còn có',stage==='veil'?'light':'texture',desc,stage==='noise'?'Giảm nhiễu màu và nhiễu sáng theo vùng phẳng, giữ biên và màu nguồn.':stage==='veil'?'Ước lượng bằng bộ khử mờ RAY; correction tuyến tính có giới hạn, không cân trắng hoặc tối nền ngoài vùng.':'Dùng Chi tiết RAY ở mức theo tín hiệu, bảo vệ cực trị cục bộ; không dựng lại dữ liệu đã mất.');
  }
  if(!a.empty&&noiseEvidence>.08)components.push(restoration('noise',clamp((.25+noiseEvidence*.65)*(style==='recovery-detail-v2'?1.15:1+.15*detailK),0,.85)));
  // v176 veil floor: when the whole frame sits under a veil (black point above .2: sun flare over the lens, thick haze),
  // the darkest 1 % of the frame still reads mid-grey and the bounded dehaze above removes only a few levels of it. The
  // floor stage takes most of that common floor off the whole frame (a soft knee, so nothing is crushed and the order
  // of tones is kept); the light stage is re-metered after it, so a face keeps its level and gains contrast.
  // A floor is only a veil when it sits well below the subject (the dimmest measured face, or the scene median when
  // no face is measured). A dim faded group whose faces are hardly brighter than the 5 % shadows is underexposed, not
  // veiled: removing that floor would mostly darken the faces, by more than the re-metering can restore.
  const subjectLevel=lr.measurements.length?Math.min(...lr.measurements.map(r=>linear(r.p50))):linear(m.p50),floorRatio=linear(m.blackPoint)/Math.max(.0005,subjectLevel);
  const floorK=smooth(.2,.3,m.blackPoint)*(1-smooth(.10,.25,m.localContrast))*(1-s.lowLightNoise)*(1-smooth(.5,.75,floorRatio)),floor=floorK>.05?+(.85*floorK).toFixed(4):0;
  if(!a.empty&&veilEvidence>.28&&s.lowLightNoise<.7)components.push(restoration('veil',clamp(veilEvidence*(style==='recovery-veil-v2'?.8:.55+.25*veilK),0,.65),floor?'scene':d.people.length?'people':'field',floor?{floor}:null));
  if(!a.empty&&(d.sceneEV>.00001||d.people.some(p=>p.ev>.00001)||d.flashEV>.00001))components.push(component('recovery-light',mode==='natural'?'Ánh sáng tự nhiên':mode==='hard'?'Flash máy ảnh':'Flash mềm','light',d,'Một trường sáng liên tục, quyền tác động từng người và ngân sách EV chung; giữ màu và vùng đen.'));
  const qualityNeed=Math.max(need,d.sceneEV,noiseEvidence,veilEvidence),detailStrength=(style==='recovery-detail-v2'?.72:.38+.34*detailK)*m.edgeConfidence*(1-noiseEvidence*.75)*(1-s.trueBlur*.85)*(1-s.clippingRisk*.5);
  if(!a.empty&&detailWanted&&(qualityNeed>.05||style==='recovery-detail-v2')&&detailStrength>.07&&s.trueBlur<.85)components.push(restoration('detail',detailStrength));
  if(film&&!a.empty)components.push(filmTone());
  const keys=['mean','median','p10','p50','p95','p99','shadows','highlights','clippedHighlights','clippedShadows','skinCoverage','skinLuma','skinWarmth','subjectCoverage','subjectBrightness','backgroundBrightness','texture','colorfulness','warmCast','tintCast','dynamicRange','dominantHue','recognition','fingerprint'],analysis=Object.fromEntries(keys.filter(k=>a[k]!==undefined).map(k=>[k,a[k]]));analysis.lightRecovery=copy(lr);
  return[{version:1,id:'ray-recovery-v2-'+a.fingerprint+'-'+style,style,seed:seed>>>0,title:styles.find(s=>s.id===style).name,basePreset:{id:'goc',name:'Giữ màu gốc'},analysis,components}];
 }
 const FILM_KEYS=Object.keys(FILM_TONE);
 function scale(plan,intensity=100,brightness=0){const out=copy(plan),amount=clamp(Number(intensity)/100),offset=clamp(Number(brightness)/100,-1,1);out.components=out.components.map(c=>!c.p?.rayRecovery?{...c,enabled:c.enabled!==false&&amount>0,p:Object.fromEntries(Object.entries(c.p).map(([k,v])=>[k,FILM_KEYS.includes(k)&&typeof v==='number'?v*amount:v]))}:({...c,enabled:c.enabled!==false&&amount>0,p:{...c.p,rayRecoveryAmount:clamp(Number(c.p.rayRecoveryAmount??1))*amount,rayRecoveryBrightness:clamp((Number(c.p.rayRecoveryBrightness)||0)+(c.p.rayRecovery?.stage==='light'?offset:0),-1,1)}}));return out;}
 function adapt(recipe,a,{seed=recipe.seed}={}){
  const next=generate(a,{style:recipe.style,seed})[0],fresh=new Map(next.components.map(c=>[c.id,c])),saved=new Map(recipe.components.map(c=>[c.id,c])),known=['recovery-noise','recovery-veil','recovery-light','recovery-detail','recovery-film'],samePhoto=recipe.analysis?.fingerprint===a.fingerprint;
  let oldProposal=null;try{oldProposal=new Set(generate({...recipe.analysis,version:1,empty:false},{style:recipe.style,seed:recipe.seed})[0].components.map(c=>c.id));}catch{/* Missing old analysis cannot prove a component was never removed. */}
  function transfer(old,current){
   if(old.targetIntent?.adaptive===false)return copy(old);const out=copy(current),base=old.targetIntent?.baseline?.p;out.title=old.title;out.enabled=old.enabled!==false;
   for(const key of ['rayRecoveryAmount','rayRecoveryBrightness'])if(Number.isFinite(old.p?.[key])&&Number.isFinite(base?.[key]))out.p[key]=clamp(out.p[key]+old.p[key]-base[key],key==='rayRecoveryBrightness'?-1:0,1);
   // A film tone keeps the user's own colour edits as offsets from the proposal.
   if(!out.p.rayRecovery&&base)for(const key of Object.keys(old.p||{}))if(!key.startsWith('adjustRegion')&&typeof old.p[key]==='number'&&typeof base[key]==='number'){const range=key.startsWith('tone')||key==='temp'||key==='tint'||key==='contrast'||key==='sat'?[-1,1]:[0,1];out.p[key]=clamp((typeof out.p[key]==='number'?out.p[key]:0)+old.p[key]-base[key],range[0],range[1]);}
   const d=out.p.rayRecovery,was=old.p?.rayRecovery,reference=base?.rayRecovery;
   if(d&&was&&reference){
    for(const [key,min,max]of [['sceneEV',-.7,.7],['flashEV',0,3],['maxEV',0,4],['warmth',-1,1],['brightnessEV',0,.7],['ambientEV',-2,0]])if(Number.isFinite(d[key])&&Number.isFinite(was[key])&&Number.isFinite(reference[key]))d[key]=clamp(d[key]+was[key]-reference[key],min,max);
    for(const [key,min,max]of [['cx',0,1],['cy',0,1],['rx',.01,2],['ry',.01,2],['angle',-180,180],['softness',0,1]])if(Number.isFinite(was.field?.[key])&&Number.isFinite(reference.field?.[key]))d.field[key]=clamp(d.field[key]+was.field[key]-reference.field[key],min,max);
    if(d.restoration&&was.restoration&&reference.restoration){for(const key of ['strength'])d.restoration[key]=clamp(d.restoration[key]+was.restoration[key]-reference.restoration[key]);for(const key of ['preserveGrain','scope'])if(was.restoration[key]!==reference.restoration[key])d.restoration[key]=was.restoration[key];}
    // Per-person choices are photo-specific, not an identity inferred across images.
    if(samePhoto)for(const p of d.people){const f=a.lightRecovery.measurements.find(r=>r.id===p.id)?.focus,record=f?(recipe.analysis.lightRecovery?.measurements||[]).map(r=>({r,d:Math.hypot((r.focus.cx-f.cx)/Math.max(.008,f.rx),(r.focus.cy-f.cy)/Math.max(.008,f.ry))})).filter(x=>x.d<1).sort((x,y)=>x.d-y.d)[0]?.r:null,id=record?.id||p.id,oldPerson=was.people.find(r=>r.id===id),oldBase=reference.people.find(r=>r.id===id);if(!oldPerson||!oldBase)continue;p.ev=clamp(p.ev+oldPerson.ev-oldBase.ev,0,4);p.confidence=clamp(p.confidence+oldPerson.confidence-oldBase.confidence);for(const key of ['permission','skinRegion','hairRegion'])if(JSON.stringify(oldPerson[key])!==JSON.stringify(oldBase[key])&&oldPerson[key])p[key]=copy(oldPerson[key]);if(JSON.stringify(oldPerson.balance)!==JSON.stringify(oldBase.balance)){if(oldPerson.balance)p.balance=copy(oldPerson.balance);else delete p.balance;}}
    if(samePhoto)for(const p of was.people)if(p.id.startsWith('manual-')&&!d.people.some(q=>q.id===p.id)&&d.people.length<10)d.people.push(copy(p));out.p.rayRecovery=getEngine().validate(d);
   }
   for(const [k,v]of Object.entries(old.p||{}))if(k.startsWith('adjustRegion'))out.p[k]=copy(v);return out;
  }
  // Preserve a deliberate custom ordering. Otherwise insert newly-needed passes
  // into their physical order, while never reviving a pass removed from a proposal.
  const ranks=recipe.components.filter(c=>known.includes(c.id)).map(c=>known.indexOf(c.id)),ordered=recipe.components.every(c=>known.includes(c.id))&&ranks.every((n,i)=>!i||n>=ranks[i-1]);
  const list=ordered?next.components.map(c=>saved.has(c.id)?transfer(saved.get(c.id),c):oldProposal&&!oldProposal.has(c.id)?copy(c):null).filter(Boolean):recipe.components.flatMap(old=>fresh.has(old.id)?[transfer(old,fresh.get(old.id))]:old.targetIntent?.adaptive===false||!known.includes(old.id)?[copy(old)]:[]);
  if(ordered)for(const old of recipe.components)if(!fresh.has(old.id)&&(old.targetIntent?.adaptive===false||!known.includes(old.id)))list.push(copy(old));next.components=list;return next;
 }
 return{VERSION:2,styles:styles.map(s=>({...s})),visibleStyles,isStyle,metrics,analyze,generate,scale,adapt};
});
