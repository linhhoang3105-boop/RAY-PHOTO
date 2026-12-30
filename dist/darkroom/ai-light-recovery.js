/* Opt-in Composer v2 decisions. Histograms use normalized sRGB; exposure uses linear RGB.
   Only bounded measurements, native vector permissions and lamp geometry leave analysis. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./region-paint-core.js'):root.RayRegionPaint,()=>typeof module==='object'&&module.exports?require('./light-recovery-core.js'):root.RayLightRecovery,()=>typeof module==='object'&&module.exports?require('./ai-composer-core.js'):root.RayAIComposerCore,()=>typeof module==='object'&&module.exports?require('./face-ai-core.js'):root.RayFaceAICore);if(typeof module==='object'&&module.exports)module.exports=api;else root.RayAILightRecovery=api;})(typeof globalThis!=='undefined'?globalThis:this,(Paint,getEngine,getNativeCore,getFace)=>{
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
 // ---- v179 Lấy nét: how far the focus missed ----------------------------------------------------------------------
 // Measured on a probe of the photo (about 1280 px on the long side): the strongest edges are found (non-maximum
 // suppression on the luma gradient) and each one's profile across the edge (33 samples) is fitted with a blurred step
 // a + b·erf(t/(σ√2)); clean fits (R² ≥ 0,985) give that edge's blur σ. A lens defocus disc of radius r reads
 // σ ≈ 0,63 r over the probe's own softness (≈ 0,5 px). A shaken camera blurs the edges across its motion and leaves
 // those along it sharp, so σ² over the edge's direction φ is fitted as a + b·cos 2φ + c·sin 2φ: the swing gives the
 // motion's length and direction, the low side the defocus. On the subject when one is found (a sharp subject over a
 // soft background is a portrait with bokeh, not a missed focus); otherwise on the sharper part of the frame.
 const FOCUS_SIGMAS=Array.from({length:40},(_,i)=>Math.exp(Math.log(.4)+Math.log(25)*i/39)),FOCUS_HALF=16,FOCUS_BASE=.5,FOCUS_DISC=.63,FOCUS_MOTION=.33,LINE_MIN=60,LINE_SHARP=2.2,LINE_DISC=1.35,LINE_MOTION=1.15;
 const erf=x=>{const t=1/(1+.3275911*Math.abs(x)),y=1-((((1.061405429*t-1.453152027)*t+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x);return x<0?-y:y;};
 let focusBases=null;
 function erfBases(){if(!focusBases)focusBases=FOCUS_SIGMAS.map(s=>{const e=new Float64Array(2*FOCUS_HALF+1);let ee=0;for(let j=0;j<e.length;j++){e[j]=erf((j-FOCUS_HALF)/(s*Math.SQRT2));ee+=e[j]*e[j];}return{s,e,ee};});return focusBases;}
 function focusMeasure(img,weight=null,only=false){
  const W=img?.width,H=img?.height,d=img?.data;if(!d||!Number.isInteger(W)||!Number.isInteger(H)||Math.min(W,H)<64||d.length!==W*H*4)return null;
  const N=W*H,Y=new Float32Array(N),gx=new Float32Array(N),gy=new Float32Array(N),g=new Float32Array(N),b=FOCUS_HALF+2;
  for(let n=0,i=0;n<N;n++,i+=4)Y[n]=lum(d[i],d[i+1],d[i+2]);
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x,u=(Y[i+1]-Y[i-1])/2,v=(Y[i+W]-Y[i-W])/2;gx[i]=u;gy[i]=v;g[i]=Math.hypot(u,v);}
  // Edge pixels (local maxima across the edge), then the strongest 12 000 by a histogram cut.
  const steps=[1,W+1,W,W-1],hist=new Uint32Array(1024),cand=[];
  for(let y=b;y<H-b;y++)for(let x=b;x<W-b;x++){const i=y*W+x,m=g[i];if(m<.003||only&&weight((x+.5)/W,(y+.5)/H)<.6)continue;const a=((Math.round(Math.atan2(gy[i],gx[i])/(Math.PI/4))%4)+4)%4,o=steps[a];if(m>=g[i-o]&&m>=g[i+o]){cand.push(i);hist[Math.min(1023,Math.floor(m*2048))]++;}}
  let cut=0;for(let k=1023,acc=0;k>=0;k--){acc+=hist[k];if(acc>=12000){cut=k/2048;break;}}
  const top=cand.filter(i=>g[i]>=cut).sort((p,q)=>g[q]-g[p]).slice(0,12000),B=erfBases(),prof=new Float64Array(2*FOCUS_HALF+1),sig=[],phi=[],wt=[];
  const at=(x,y)=>{const x0=Math.floor(x),y0=Math.floor(y),ax=x-x0,ay=y-y0,i=y0*W+x0;return(Y[i]*(1-ax)+Y[i+1]*ax)*(1-ay)+(Y[i+W]*(1-ax)+Y[i+W+1]*ax)*ay;};
  for(const i of top){
   const x=i%W,y=(i-x)/W,ux=gx[i]/g[i],uy=gy[i]/g[i];let mean=0;
   for(let j=0;j<prof.length;j++){const t=j-FOCUS_HALF;prof[j]=at(x+ux*t,y+uy*t);mean+=prof[j];}mean/=prof.length;let tot=0;for(let j=0;j<prof.length;j++)tot+=(prof[j]-mean)**2;if(tot<1e-8)continue;
   // The erf basis is odd and the window symmetric, so it is orthogonal to the constant: c = e·p, residual = tot − c²/ee.
   let best=-1,bs=0,bc=0;for(const basis of B){let c=0;const e=basis.e;for(let j=0;j<prof.length;j++)c+=e[j]*prof[j];const score=c*c/basis.ee;if(score>best){best=score;bs=basis.s;bc=c/basis.ee;}}
   if(best/tot>=.985&&bc>.02){sig.push(bs);let p=Math.atan2(uy,ux);if(p<0)p+=Math.PI;if(p>=Math.PI)p-=Math.PI;phi.push(p);wt.push(weight?clamp(weight((x+.5)/W,(y+.5)/H)):0);if(sig.length>=3000)break;}
  }
  // v223: thin lines (a glasses rim, a lash line, hair, the gap between two teeth): the full width at half height of
  // the bright or dark line beside each strong edge, with its direction. A step fit skips them, yet they are the surest
  // witness: a blurred photo holds no line narrower than its own blur.
  const lines=[];
  for(const i of top){const x=i%W,y=(i-x)/W,ux=gx[i]/g[i],uy=gy[i]/g[i],w=weight?clamp(weight((x+.5)/W,(y+.5)/H)):0;let p=Math.atan2(uy,ux);if(p<0)p+=Math.PI;if(p>=Math.PI)p-=Math.PI;
   for(let j=0;j<prof.length;j++){const t=j-FOCUS_HALF;prof[j]=at(x+ux*t,y+uy*t);}
   for(const s of [1,-1]){const v=j=>s*prof[FOCUS_HALF+s*j];let c=0,l=0,r=0;while(c<10&&v(c+1)>v(c))c++;if(c>=10)continue;
    while(l>-FOCUS_HALF&&v(l-1)<=v(l))l--;r=c;while(r<FOCUS_HALF&&v(r+1)<=v(r))r++;
    const peak=v(c),h=peak-Math.max(v(l),v(r));if(h<.08||h<.5*(peak-Math.min(v(l),v(r))))continue;const half=peak-h/2;let L0=c,R0=c;while(v(L0)>half)L0--;while(v(R0)>half)R0++;
    lines.push([R0-(half-v(R0))/(v(R0-1)-v(R0))-L0-(half-v(L0))/(v(L0+1)-v(L0)),p,w]);}
  }
  const quantile=(list,q)=>{if(!list.length)return 0;const v=list.map(k=>sig[k]).sort((p,r)=>p-r);return v[Math.min(v.length-1,Math.floor(q*(v.length-1)+.5))];};
  const all=sig.map((_,k)=>k),subject=all.filter(k=>wt[k]>=.5),rest=all.filter(k=>wt[k]<.15),useSubject=subject.length>=24,set=useSubject?subject:all,q=useSubject?.5:.3;
  if(set.length<12)return{sigma:0,sigmaMin:0,sigmaMax:0,angle:0,edges:set.length,total:all.length,subject:0,background:0,probe:Math.max(W,H)};
  // σ² over the edge direction, from a quantile per 22,5° bin (natural edges crowd at 0° and 90°: per-bin values keep
  // that from steering the fit).
  const rows=[];for(let k=0;k<8;k++){const inBin=set.filter(j=>Math.floor(phi[j]/(Math.PI/8))%8===k);if(inBin.length>=6)rows.push([(k+.5)*Math.PI/8,quantile(inBin,q)**2,Math.sqrt(inBin.length)]);}
  let a=quantile(set,q)**2,bb=0,cc=0;
  if(rows.length>=5){const M=[[0,0,0],[0,0,0],[0,0,0]],V=[0,0,0];for(const [p,v,w]of rows){const f=[1,Math.cos(2*p),Math.sin(2*p)];for(let r=0;r<3;r++){V[r]+=w*f[r]*v;for(let c=0;c<3;c++)M[r][c]+=w*f[r]*f[c];}}
   const det=m=>m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]),D=det(M);
   if(Math.abs(D)>1e-9){const sol=[0,1,2].map(c=>det(M.map((row,r)=>row.map((x,k)=>k===c?V[r]:x)))/D);[a,bb,cc]=sol;}}
  const A=Math.hypot(bb,cc),lo=Math.max(.0001,a-A),hi=Math.max(lo,a+A);let angle=Math.atan2(cc,bb)/2*180/Math.PI;if(angle<0)angle+=180;if(angle>=180)angle-=180;
  // The narrow quarter of the lines: of the subject's own (a soft subject is not judged by its sharp background), and of
  // those that run across the motion (there the rest of the photo may speak too: a shaken camera blurs all of it).
  const own=useSubject?lines.filter(q=>q[2]>=.5):lines,narrow=(list,least)=>{if(list.length<least)return 0;const v=list.map(q=>q[0]).sort((p,r)=>p-r);return v[Math.floor(.25*(v.length-1)+.5)];};
  const away=q=>{const d=Math.abs(q[1]*180/Math.PI-angle)%180;return Math.min(d,180-d)<=25;},line=narrow(own,LINE_MIN),lineAcross=narrow(own.filter(away),LINE_MIN/2)||narrow(lines.filter(away),LINE_MIN/2);
  // v237: a shaken camera widens every thin line that lies across its trail and spares those along it, in the whole photo. The
  // direction where the narrow quarter of the lines is widest against the one at right angles to it is the trail's. The step
  // fit above needs clean, lone edges and misses a quarter of the shaken photos.
  const facing=d=>q=>{const e=Math.abs(q[1]*180/Math.PI-d)%180;return Math.min(e,180-e)<=22.5;};let streak=null;const tries=[];
  for(let d=0;d<180;d+=7.5){const across=narrow(lines.filter(facing(d)),LINE_MIN/2),along=narrow(lines.filter(facing((d+90)%180)),LINE_MIN/2);if(across&&along)tries.push([d,across-along,across,along]);}
  if(tries.length){const best=tries.reduce((p,q)=>q[1]>p[1]?q:p);let turn=0,sum=0;for(const t of tries){const e=((t[0]-best[0])%180+270)%180-90;if(Math.abs(e)>30)continue;const w=Math.max(0,t[1]-.6*best[1]);turn+=w*e;sum+=w;}streak={angle:((best[0]+(sum>0?turn/sum:0))%180+180)%180,across:best[2],along:best[3]};}
  return{streak,line,lineAcross,sigma:Math.sqrt(Math.max(.0001,a)),sigmaMin:Math.sqrt(lo),sigmaMax:Math.sqrt(hi),angle,edges:set.length,total:all.length,subject:useSubject?quantile(subject,.5):0,background:rest.length>=24?quantile(rest,.5):0,probe:Math.max(W,H)};
 }
 // From the probe's measure to the focus pass: the disc radius and the motion length (fractions of the long side), how
 // much the photo needs it (σ 0,95 px on the probe reads in focus on a phone screen; 1,7 px is plainly soft), how sure
 // the measure is, and whether only the people need it (the focus landed behind them).
 function focusPlan(m,hasPeople,trail=false){
  if(!m||!(m.probe>0))return null;const L=m.probe,swing=Math.max(0,m.sigmaMax**2-m.sigmaMin**2);let shaken=m.sigmaMax>m.sigmaMin*1.5&&swing>.6,motion=shaken?Math.sqrt(swing)/FOCUS_MOTION:0,sigma=m.sigma;
  // v223: soft shading (folds of a scarf, a cheek, a reflection on steel) reads as wide edges, so a sharp photo could
  // pass for a shaken one and come out of the deconvolution with ripples and doubled lines. The thin lines set the
  // limit: the motion is no longer than the lines across it are wide (a sharp line reads ≈ 2,2 px on the probe).
  const spread=w=>Math.sqrt(Math.max(0,w*w-LINE_SHARP**2));
  if(shaken&&m.lineAcross>0){const most=spread(m.lineAcross)*LINE_MOTION;if(most<motion){motion=most<1.5?0:most;shaken=motion>0;sigma=Math.min(sigma,Math.sqrt(m.sigmaMin**2+(FOCUS_MOTION*motion)**2/2));}}
  // v237 (trail: only where nothing saved depends on it, see film-rescue.js): the thin lines name the shake by themselves. Stripes
  // of one width (a shirt, a bench) look the same to them, but their edges are sharp.
  const s=trail?m.streak:null;let angle=m.angle,seen=false;
  if(s&&s.across>=3.8&&s.across>=1.4*s.along&&m.sigmaMax>=1.2){const off=Math.abs(s.angle-m.angle)%180,length=spread(s.across)*LINE_MOTION;seen=true;if(!shaken||Math.min(off,180-off)>25){shaken=true;motion=length;angle=s.angle;}else motion=Math.max(motion,.8*length);}
  // Edges a little off the motion's normal still carry part of it (≈ 0,14 of the length): that part is not defocus.
  let disc=Math.sqrt(Math.max(0,m.sigmaMin**2-FOCUS_BASE**2-(.14*motion)**2))/FOCUS_DISC;
  if(!shaken&&m.line>0){const most=spread(m.line)/LINE_DISC;if(most<disc){disc=most;sigma=Math.min(sigma,Math.sqrt(FOCUS_BASE**2+(FOCUS_DISC*disc)**2));}}
  if(seen){disc=Math.min(disc,Math.sqrt(Math.max(0,s.along**2-LINE_SHARP**2-(.25*motion)**2))/LINE_DISC);sigma=Math.max(sigma,Math.sqrt(FOCUS_BASE**2+(FOCUS_DISC*disc)**2+(FOCUS_MOTION*motion)**2/2));}
  const need=Math.max(smooth(.95,1.7,sigma),seen?smooth(2.4,4.2,motion):0),confidence=smooth(24,240,m.edges)*(shaken?.85:1);
  const people=hasPeople&&m.subject>1.15&&m.background>0&&m.background<.95&&m.background<m.subject*.75;
  const out={radius:+clamp(disc/L,0,.03).toFixed(6),need:+need.toFixed(4),confidence:+confidence.toFixed(4),scope:people?'people':'scene',sigma:+clamp(sigma,0,12).toFixed(4),subject:+clamp(m.subject,0,12).toFixed(4),background:+clamp(m.background,0,12).toFixed(4),edges:Math.min(3000,m.edges)};
  if(motion>.5){out.motion=+clamp(motion/L,0,.06).toFixed(6);out.angle=+(angle%180).toFixed(2);}
  return out;
 }
 // v237: a person who moved (night, slow shutter) is blurred while the buildings behind stay sharp. The frame's own measure
 // then reads "in focus": the strongest edges are the background's. So each face is looked at by itself, on a 256 px crop:
 // the ratio of fine to middle and of middle to coarse detail (RayFaceAICore.softness; 0 = sharp, 1 = clearly blurred),
 // and the blur's width comes from the edges inside the face alone. boxes: {cx,cy,rx,ry} as fractions of the photo.
 const FIGURE_FACE=58,FIGURE_SIGMA=[1.6,2.6];
 function cropFace(img,b){
  const S=256,W=img.width,H=img.height,s=2*Math.max(b.rx*W,b.ry*H),x0=b.cx*W-s/2,y0=b.cy*H-s/2,k=s/S,n=Math.max(1,Math.ceil(k)),out=new Uint8ClampedArray(S*S*4),d=img.data;
  for(let y=0,o=0;y<S;y++)for(let x=0;x<S;x++,o+=4){const v=[0,0,0];
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=Math.max(0,Math.min(W-1,x0+(x+(i+.5)/n)*k-.5)),w=Math.max(0,Math.min(H-1,y0+(y+(j+.5)/n)*k-.5)),a=Math.floor(u),b=Math.floor(w),c=Math.min(W-1,a+1),e=Math.min(H-1,b+1),f=u-a,g=w-b;
    for(let q=0;q<3;q++){const t=d[(b*W+a)*4+q]*(1-f)+d[(b*W+c)*4+q]*f,m=d[(e*W+a)*4+q]*(1-f)+d[(e*W+c)*4+q]*f;v[q]+=t*(1-g)+m*g;}}
   for(let q=0;q<3;q++)out[o+q]=v[q]/(n*n);out[o+3]=255;}
  return{width:S,height:S,data:out};
 }
 function figureFocus(img,boxes){
  const F=getFace?.();if(!img?.data||!F?.softness||!Array.isArray(boxes))return null;if(Array.isArray(boxes[0]))boxes=faceBoxes(boxes);const W=img.width,H=img.height;let best=null;
  for(const b of boxes.slice().sort((p,q)=>q.rx*q.ry-p.rx*p.ry).slice(0,4)){if(2*Math.max(b.rx*W,b.ry*H)<FIGURE_FACE)continue;const soft=clamp(F.softness(cropFace(img,b)));if(!best||soft>best.soft)best={soft,b};}
  if(!best)return null;if(!(best.soft>0))return{soft:0,sigma:0};
  const b=best.b,m=focusMeasure(img,(u,v)=>((u-b.cx)/(b.rx*1.3))**2+((v-b.cy)/(b.ry*1.3))**2<=1?1:0,true);
  // Too few clean edges to size the blur: the middle of what such photos measure.
  const sigma=m&&m.edges>=60?1.15*(focusPlan(m,false)?.sigma||m.sigma):1.8;
  return{soft:+best.soft.toFixed(3),sigma:+clamp(sigma,...FIGURE_SIGMA).toFixed(3)};
 }
 // v180: how hard the light on a face is — the median skin level of its two halves (left/right and top/bottom), the
 // larger gap in stops. Hair, eyes and brows are left to the skin map, so an evenly lit face reads a fraction of a stop
 // and a face cut in two by hard sun one stop and more. null when a half holds too little skin to tell.
 function faceShade(data,W,H,f,fg,skin){
  const R=(u,v)=>[(u-f.cx)/Math.max(.004,f.rx*.78),(v-f.cy)/Math.max(.004,f.ry*.78)],halves=[0,1,2,3].map(()=>({h:new Float64Array(64),n:0}));
  const x0=Math.max(0,Math.floor((f.cx-f.rx*.78)*W)),x1=Math.min(W-1,Math.ceil((f.cx+f.rx*.78)*W)),y0=Math.max(0,Math.floor((f.cy-f.ry*.78)*H)),y1=Math.min(H-1,Math.ceil((f.cy+f.ry*.78)*H));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const u=(x+.5)/W,v=(y+.5)/H,[du,dv]=R(u,v);if(du*du+dv*dv>=1)continue;const w=(fg?fg.at(u,v):1)*(skin?skin.at(u,v):1);if(w<.3)continue;
   const i=(y*W+x)*4,b=Math.min(63,Math.floor(lum(data[i],data[i+1],data[i+2])*64));if(du<-.15){halves[0].h[b]+=w;halves[0].n+=w;}if(du>.15){halves[1].h[b]+=w;halves[1].n+=w;}if(dv<-.15){halves[2].h[b]+=w;halves[2].n+=w;}if(dv>.15){halves[3].h[b]+=w;halves[3].n+=w;}}
  if(halves.some(q=>q.n<12))return null;
  const med=q=>{let t=0;for(let b=0;b<64;b++){t+=q.h[b];if(t>=q.n/2)return(b+.5)/64;}return 1;},gap=(a,b)=>Math.abs(Math.log2((linear(med(a))+.002)/(linear(med(b))+.002)));
  return+Math.min(8,Math.max(gap(halves[0],halves[1]),gap(halves[2],halves[3]))).toFixed(3);
 }
 function analyze(data,W,H,{maps=null,faces=[],base={},probe=null}={}){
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
   const shade=faceShade(data,W,H,f,fg,skin);
   measurements.push({id,focus:copy(f),mean:m.mean,p10:m.p10,p50:m.p50,p90:m.p90,p95:m.p95,channelP95:m.channelP95,noise:m.lumaNoise,chromaNoise:m.chromaNoise,confidence,warmCast:m.warmCast,tintCast:m.tintCast,...(shade!==null?{shade}:{}),...(maps?.deep===true&&confidence>.6&&(m.p50<DEEP_FACE||maps.grazed===true&&m.p50<DIM_FACE)?{deep:1,...(maps.grazed===true?{grazed:1}:{})}:{}),...(maps?.crowd===true?{crowd:1}:{})});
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
  // v179: the focus measure, on the probe when the host gave one (else on these pixels), weighted to the subject: the
  // faces found and the person mask.
  const focusWeight=boxes.length||hasPerson?(u,v)=>{for(const f of boxes)if(((u-f.cx)/(f.rx*1.6))**2+((v-f.cy)/(f.ry*1.8))**2<=1)return 1;return hasPerson?fg.at(u,v):0;}:null;
  const sharpness=focusPlan(focusMeasure(probe?.data?probe:{data,width:W,height:H},focusWeight),people.length>0,true);
  const figure=sharpness&&credibleFaces.length?figureFocus(probe?.data?probe:{data,width:W,height:H},credibleFaces):null;
  const warnings=[];if(!measurements.length)warnings.push('no-people');if(boxes.length&&!measurements.length||hasPerson&&!boxes.length||faces.length>10)warnings.push('weak-mask');if(scene.p10<=8/255)warnings.push('lost-shadows');if(Math.max(scene.clipR,scene.clipG,scene.clipB)>.005)warnings.push('clipped-source');if(scores.trueBlur>.35)warnings.push('uncertain-blur');
  const metricNames=['p05','p10','p50','p90','p95','p99','robustMean','shadowCoverage','highlightCoverage','clipR','clipG','clipB','lumaNoise','chromaNoise','noiseConfidence','edgeStrength','edgeConfidence','blackPoint','localContrast'];
  return{version:2,metrics:Object.fromEntries(metricNames.map(k=>[k,scene[k]])),scores,descriptor:getEngine().validate(descriptor),measurements,warnings,...(sharpness?{focus:{...sharpness,...(figure?.soft>0?{figure}:{})}}:{})};
 }
 // v179 Lấy nét: the focus pass. It runs after noise (deconvolution would sharpen the noise too) and before every light
 // and colour pass, only when the photo needs it (need) and the measure is sure of it (confidence). Strength follows
 // the need; only the people when the focus landed behind them.
 const FILL_SHADE=[.8,1.6],FILL_MAX=.6,FILL_EV=.45;
 // v248: how much the skin of the metered faces lost its pink (0 = rosy, 1 = grey or yellow), from the red-green lean of
 // each face weighted by its size: .02-.04 on dull portraits, .05 and more on healthy skin, fair or deep.
 function dullSkin(lr){let s=0,n=0;for(const m of lr?.measurements||[]){if(!(m.confidence>.6)||!Number.isFinite(m.tintCast)||!m.focus)continue;const w=m.focus.rx*m.focus.ry;s+=w*(1-smooth(.035,.06,m.tintCast));n+=w;}return n?s/n:0;}
 // The soft lamp each sunk face asks for (person id -> EV); see 'đèn dịu' in generate().
 function sunkFaces(lr,a){
  const out=new Map(),around=Math.max(Number(lr.metrics?.p50)||0,Number(a?.backgroundBrightness)||0,.72*(Number(lr.metrics?.p90)||0));
  for(const r of lr.measurements||[]){if(!(r.confidence>.6)||!Number.isFinite(r.p50)||r.deep===1)continue;
   const sunk=smooth(SINK[0],SINK[1],around-r.p50)*smooth(.10,.34,r.p50)*(1-.5*(lr.scores?.lowLightNoise||0));if(!(sunk>.05))continue;
   out.set(r.id,+(clamp(Math.log2(linear(Math.min(SOFT_LEVEL,around*1.05))/linear(r.p50)),0,SOFT_EV)*sunk).toFixed(4));}
  return out;
 }
 // The rosy skin ("Da hồng hào", 0-1) that goes with the soft lamp of a fresh "AI tự cứu sáng" plan; 0 = leave the skin.
 function rosyFor(plan){
  const lr=plan?.analysis?.lightRecovery,lamp=plan?.style==='recovery-auto-v2'&&plan.components?.find(c=>c.id==='recovery-light'&&c.enabled!==false)?.p?.rayRecovery;if(!lr||!lamp)return 0;
  // v259: skin in a group's flash is lifted by the one lamp for all; the tone it lacks is the same for all of them.
  if(lamp.group===1){const v=ROSY*.8*dullSkin(lr);return v>.08?+v.toFixed(2):0;}
  const lit=Math.max(0,...sunkFaces(lr,plan.analysis).values());if(!(lit>.15)||!lamp.people.some(p=>p.ev>.1))return 0;const v=ROSY*dullSkin(lr)*clamp(lit/.45);return v>.08?+v.toFixed(2):0;
 }
 const SINK=[.04,.14],SOFT_LEVEL=.73,SOFT_EV=.9,ROSY=.5;
 // v213: a face metered this dark (display level) has next to no colour left to tell skin from hair by; the light stage
 // then uses the whole-body lamp (light-recovery-core 'deep').
 const DEEP_FACE=.17,DIM_FACE=.27;
 const LIGHT_ONLY=['skinTone','faceLight','restoreFirst','hairLight','pop','faceKey','retouch','keyWarmth','flash','edge','halo','hairTone','skinEdge','fill','guidanceKey','deep','even','group'];
 const figureSoft=lr=>clamp(Number(lr?.focus?.figure?.soft)||0);
 // v225: once "Cứu nét cả ảnh" has redrawn the photo (frame-ai.js) this pass would sharpen the same edges twice.
 const redrawn=()=>typeof globalThis!=='undefined'&&!!globalThis.RayFrameAI?.covers?.();
 function focusComponent(lr,people=[]){
  if(redrawn())return null;
  const f=lr?.focus;if(!f||!(f.need>.05)||!(f.confidence>.2)||!(f.radius>0||f.motion>0)||!lr.descriptor)return null;
  const m=lr.metrics||{},s=lr.scores||{},scope=f.scope==='people'&&people.length?'people':'scene',d=copy(lr.descriptor);for(const key of LIGHT_ONLY)delete d[key];
  Object.assign(d,{stage:'focus',ambientEV:0,sceneEV:0,flashEV:0,warmth:0,brightnessEV:0,people:scope==='people'?copy(people).map(p=>({...p,ev:0})):[],restoration:{version:2,stage:'focus',strength:+clamp(.8*f.need).toFixed(4),lumaNoise:clamp(m.lumaNoise),chromaNoise:clamp(m.chromaNoise),confidence:clamp(f.confidence),preserveGrain:false,blur:clamp(s.trueBlur),clippingRisk:clamp(s.clippingRisk),scope,radius:f.radius,...(f.motion>0?{motion:f.motion,angle:f.angle}:{})}});
  for(const p of d.people){delete p.face;delete p.balance;}
  const shaken=f.motion>0,title=scope==='people'?'Lấy nét chủ thể':shaken?'Lấy nét · chống rung':'Lấy nét';
  return component('recovery-focus',title,'texture',d,'Đo độ mờ trên chính ảnh (bề rộng các cạnh'+(shaken?', hướng rung máy':'')+') rồi giải chập theo đúng độ mờ đó trên kênh sáng: lấy lại chi tiết còn trong ảnh, chặn viền sáng và lưới trên da, trời; không bịa chi tiết đã mất.');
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
    d.faceLight=1;d.restoreFirst=1;d.edge=1;d.halo=1;d.faceKey=1;d.retouch=1;d.hairLight=LOOK.hair;d.hairTone=1;d.skinEdge=1;const dim=faced.map(p=>lr.measurements.find(r=>r.id===p.id)).filter(r=>r?.deep===1);if(dim.length)d.deep=1;if(dim.some(r=>r.grazed===1))d.even=1;
    // v259: in a group people overlap; the pass that takes the light ring off one outline has no free ground there and left
    // grey smudges on the wall between the heads.
    if(lr.measurements.some(r=>r.crowd===1)){delete d.halo;if(d.even)d.group=1;}
    // Half in a stage light the face has its own lit and dark side: a hard flash on top would only drive them apart.
    const calm=d.even?.15:1;if(LOOK.pop)d.pop=+(LOOK.pop*(1-.35*dark)*calm).toFixed(3);if(LOOK.flash)d.flash=+(LOOK.flash*(1-.6*dark)*calm).toFixed(3);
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
  // v248 đèn dịu (AI tự cứu sáng): a face that is not dark by itself still sinks when the drapes, the wall or the sky
  // round it are brighter ("Tác động hiện rất nhẹ" on a portrait anyone would call dull). The gap between the face's
  // middle and the light round it (SINK) says so; a soft lamp on the whole person takes the face most of the way there,
  // never past SOFT_LEVEL and never by more than SOFT_EV. A face already as bright as its surroundings, or bright in a
  // dark scene, keeps its light. It is one exposure for the person, not a skin tone: the same rule for every complexion.
  let softly=0;if(adaptive&&faced.length){const sunk=sunkFaces(lr,a);for(const p of faced){const ev=sunk.get(p.id)||0;if(ev>p.ev){p.ev=ev;softly=Math.max(softly,ev);}}}
  // Skin that lost its pink gets a white lamp: the scene's warm key on top of warm room light turns it yellow. No hair
  // shine: dark hair lifted this little shows its noise as bright specks.
  if(softly){d.hairLight=undefined;const key=+((d.keyWarmth||0)*.5*(1-dullSkin(lr))).toFixed(3);d.keyWarmth=Math.abs(key)>.001?key:undefined;}
  // v180 đèn bù nắng gắt (AI tự cứu sáng): a face in hard sun meters bright on average (no lamp needed) while one side
  // sits in deep shade, and the old auto plan left such a photo unchanged ("Tác động hiện rất nhẹ"). The gap between the
  // skin of the face's two halves (faceShade, in stops) measures it. A reflector's fill takes the shade part of the way
  // to the face's mean; the lit side, the colour and the skin texture stay (core 'fill'). Faces dark enough for the lamp
  // get their lamp as before, and the fill only adds to the shade.
  let fillOnly=false;if(adaptive&&faced.length){let fill=0;
   for(const p of faced){const r=lr.measurements.find(q=>q.id===p.id);if(!r||!(r.confidence>.6)||!Number.isFinite(r.shade)||!Number.isFinite(r.p50))continue;
    fill=Math.max(fill,smooth(FILL_SHADE[0],FILL_SHADE[1],r.shade)*smooth(.18,.32,r.p50));}
   if(fill>.05){const quiet=1-.5*lr.scores.lowLightNoise;fillOnly=!d.people.some(p=>p.ev>.00001)&&!(d.sceneEV>.00001);d.fill=+(FILL_MAX*fill*quiet).toFixed(3);
    // The reflector also reaches the rest of the figure in shade (hair, clothes): a small lamp, which the core's bright
    // gate keeps off what the sun already lights.
    for(const p of d.people)p.ev=+Math.max(p.ev,FILL_EV*fill*quiet).toFixed(4);}
  }
  const need=Math.max(0,...d.people.map(p=>p.ev)),lampNeeded=need>.00001;
  // A fill alone is a reflector, not a lamp: no light ring burnt into the background round the subject.
  if(fillOnly)delete d.halo;d.flashEV=(lampNeeded?(mode==='hard'?.50+.45*clamp(need,0,4):mode==='soft'?.28+.28*clamp(need,0,4):.80*Math.max(0,need-1.2)):0)*(1-lr.scores.lowLightNoise*.55);d.sceneEV=Math.max(0,d.sceneEV);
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
   const desc={...copy(d),stage,skinTone:undefined,faceLight:undefined,restoreFirst:undefined,hairLight:undefined,pop:undefined,faceKey:undefined,retouch:undefined,keyWarmth:undefined,flash:undefined,edge:undefined,halo:undefined,hairTone:undefined,skinEdge:undefined,fill:undefined,deep:undefined,even:undefined,group:undefined,ambientEV:0,sceneEV:0,flashEV:0,warmth:0,brightnessEV:0,people:scope==='people'?copy(d.people).map(p=>({...p,ev:0})):[],restoration:{version:2,stage,strength:clamp(strength),lumaNoise:m.lumaNoise,chromaNoise:m.chromaNoise,confidence:stage==='noise'?m.noiseConfidence:stage==='veil'?veilEvidence:m.edgeConfidence,preserveGrain:false,blur:s.trueBlur,clippingRisk:s.clippingRisk,scope,...(extra||{})}};
   return component('recovery-'+stage,stage==='noise'?'Giảm nhiễu vùng tối':stage==='veil'?'Giảm màn sáng mù':'Chi tiết còn có',stage==='veil'?'light':'texture',desc,stage==='noise'?'Giảm nhiễu màu và nhiễu sáng theo vùng phẳng, giữ biên và màu nguồn.':stage==='veil'?'Ước lượng bằng bộ khử mờ RAY; correction tuyến tính có giới hạn, không cân trắng hoặc tối nền ngoài vùng.':'Dùng Chi tiết RAY ở mức theo tín hiệu, bảo vệ cực trị cục bộ; không dựng lại dữ liệu đã mất.');
  }
  if(!a.empty&&noiseEvidence>.08)components.push(restoration('noise',clamp((.25+noiseEvidence*.65)*(style==='recovery-detail-v2'?1.15:1+.15*detailK),0,.85)));
  const focusLayer=a.empty?null:focusComponent(lr,d.people),focusPower=focusLayer||!a.empty&&lr.focus&&redrawn()?lr.focus.need*lr.focus.confidence:0;if(focusLayer)components.push(focusLayer);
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
  // v223: strands that were just refocused are already as crisp as they can be; the lamp's hair shine on top would draw
  // each of them as a bright line. The more a photo had to be refocused, the less of that shine it gets.
  // v237: the same for a person who alone is blurred: there are no strands to light, only streaks to draw.
  const strandless=Math.max(focusPower,figureSoft(lr));if(strandless>0&&d.hairLight){const shine=+(d.hairLight*(1-strandless)).toFixed(4);d.hairLight=shine>.02?shine:undefined;}
  if(!a.empty&&(d.sceneEV>.00001||d.people.some(p=>p.ev>.00001)||d.flashEV>.00001||d.fill>0))components.push(component('recovery-light',mode==='natural'?(fillOnly?'Đèn bù nắng gắt':'Ánh sáng tự nhiên'):mode==='hard'?'Flash máy ảnh':'Flash mềm','light',d,'Một trường sáng liên tục, quyền tác động từng người và ngân sách EV chung; giữ màu và vùng đen.'));
  const qualityNeed=Math.max(need,d.sceneEV,noiseEvidence,veilEvidence),detailStrength=(style==='recovery-detail-v2'?.72:.38+.34*detailK)*m.edgeConfidence*(1-noiseEvidence*.75)*(1-s.trueBlur*.85)*(1-s.clippingRisk*.5)*(1-.5*focusPower);
  if(!a.empty&&detailWanted&&(qualityNeed>.05||style==='recovery-detail-v2')&&detailStrength>.07&&s.trueBlur<.85)components.push(restoration('detail',detailStrength));
  if(film&&!a.empty)components.push(filmTone());
  const keys=['mean','median','p10','p50','p95','p99','shadows','highlights','clippedHighlights','clippedShadows','skinCoverage','skinLuma','skinWarmth','subjectCoverage','subjectBrightness','backgroundBrightness','texture','colorfulness','warmCast','tintCast','dynamicRange','dominantHue','recognition','fingerprint'],analysis=Object.fromEntries(keys.filter(k=>a[k]!==undefined).map(k=>[k,a[k]]));analysis.lightRecovery=copy(lr);
  return[{version:1,id:'ray-recovery-v2-'+a.fingerprint+'-'+style,style,seed:seed>>>0,title:styles.find(s=>s.id===style).name,basePreset:{id:'goc',name:'Giữ màu gốc'},analysis,components}];
 }
 const FILM_KEYS=Object.keys(FILM_TONE);
 function scale(plan,intensity=100,brightness=0){const out=copy(plan),amount=clamp(Number(intensity)/100),offset=clamp(Number(brightness)/100,-1,1);out.components=out.components.map(c=>!c.p?.rayRecovery?{...c,enabled:c.enabled!==false&&amount>0,p:Object.fromEntries(Object.entries(c.p).map(([k,v])=>[k,FILM_KEYS.includes(k)&&typeof v==='number'?v*amount:v]))}:({...c,enabled:c.enabled!==false&&amount>0,p:{...c.p,rayRecoveryAmount:clamp(Number(c.p.rayRecoveryAmount??1))*amount,rayRecoveryBrightness:clamp((Number(c.p.rayRecoveryBrightness)||0)+(c.p.rayRecovery?.stage==='light'?offset:0),-1,1)}}));return out;}
 function adapt(recipe,a,{seed=recipe.seed}={}){
  const next=generate(a,{style:recipe.style,seed})[0],fresh=new Map(next.components.map(c=>[c.id,c])),saved=new Map(recipe.components.map(c=>[c.id,c])),known=['recovery-noise','recovery-focus','recovery-veil','recovery-light','recovery-detail','recovery-film'],samePhoto=recipe.analysis?.fingerprint===a.fingerprint;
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
 return{VERSION:2,styles:styles.map(s=>({...s})),visibleStyles,isStyle,metrics,focusMeasure,focusPlan,figureFocus,focusComponent,analyze,generate,scale,adapt,rosyFor};
});
