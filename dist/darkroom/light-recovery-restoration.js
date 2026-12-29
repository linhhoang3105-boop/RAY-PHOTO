/* Opt-in v2 restoration. Native Clarity supplies veil/detail estimates; only working RGBA is modified.
   Noise is reduced from an immutable seven-row RGB window, not from already filtered neighbours. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports,api=factory(node?require('./clarity-core.js'):root.RayClarity,()=>node?require('./pixel-kernels.js'):root.RayPixels);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.RayLightRecoveryRestoration=api;
})(typeof globalThis!=='undefined'?globalThis:this,(Clarity,getPixels)=>{
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const fail=()=>{throw new Error('Thông số phục hồi chi tiết v2 không hợp lệ.');};
 const plain=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return false;const p=Object.getPrototypeOf(v);return p===null||Object.getPrototypeOf(p)===null&&typeof p.constructor==='function'&&p.constructor.name==='Object';};
 function validate(value){
  const allowed=['version','stage','strength','lumaNoise','chromaNoise','confidence','preserveGrain','blur','clippingRisk','scope','floor','radius','motion','angle'];
  if(!plain(value))fail();for(const [key,d]of Object.entries(Object.getOwnPropertyDescriptors(value)))if(!allowed.includes(key)||d.get||d.set)fail();
  if(value.version!==2||!['noise','veil','detail','focus'].includes(value.stage))fail();
  // v179 focus: the measured defocus disc radius and, for a shaken camera, the motion's length (both fractions of the
  // image's long side) and direction (degrees from +x toward +y, 0…180). Required for, and only on, the focus stage;
  // relative sizes let the same recipe sharpen the preview and the full-size export alike.
  const size=(v,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
  if(value.stage==='focus'){if(!size(value.radius,.03)||value.motion!==undefined&&!size(value.motion,.06)||value.angle!==undefined&&(value.motion===undefined||!size(value.angle,180)||value.angle===180)||!(value.radius>0||value.motion>0))fail();}
  else if(value.radius!==undefined||value.motion!==undefined||value.angle!==undefined)fail();
  const out={version:2,stage:value.stage};
  for(const [key,fallback]of [['strength',0],['lumaNoise',0],['chromaNoise',0],['confidence',0],['blur',0],['clippingRisk',0]]){const n=value[key]??fallback;if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>1)fail();out[key]=n;}
  if(value.preserveGrain!==undefined&&typeof value.preserveGrain!=='boolean')fail();out.preserveGrain=value.preserveGrain??false;
  out.scope=value.scope??'scene';if(!['scene','people','field'].includes(out.scope))fail();
  // v176 veil floor (0…1): how much of a veil laid over the whole frame (sun flare, thick haze) is taken off; its level
  // is measured from the source pixels. Absent = as before.
  if(value.floor!==undefined){if(value.stage!=='veil'||typeof value.floor!=='number'||!Number.isFinite(value.floor)||value.floor<0||value.floor>1)fail();out.floor=value.floor;}
  if(value.stage==='focus'){out.radius=value.radius;if(value.motion!==undefined){out.motion=value.motion;out.angle=value.angle??0;}}
  return out;
 }
 const LIN=new Float64Array(256),SRGB=new Uint8Array(65536);for(let i=0;i<256;i++){const v=i/255;LIN[i]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}
 for(let i=0;i<SRGB.length;i++){const v=i/65535;SRGB[i]=Math.round((v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)*255);}
 const linear=v=>{const x=clamp(v)*255,i=Math.min(254,Math.floor(x));return LIN[i]+(LIN[i+1]-LIN[i])*(x-i);};
 const toByte=v=>SRGB[Math.round(clamp(v)*65535)],Y=(r,g,b)=>(.2126*r+.7152*g+.0722*b)/255;
 let veilCache=null;
 function startDebug(debug,W,H,stage){if(!debug)return null;debug.stage=stage;debug.processedPixels=0;debug.changedPixels=0;debug.workingBytes=0;debug.coverage=new Float32Array(W*H);debug.deltaEV=new Float32Array(W*H);return debug;}
 function putLinear(data,i,r,g,b,R,G,B,coverage,debug){
  if(!(coverage>0))return;const a=LIN[r],c=LIN[g],e=LIN[b];let u=a+(R-a)*coverage,v=c+(G-c)*coverage,w=e+(B-e)*coverage;
  if(Math.abs(u-a)+Math.abs(v-c)+Math.abs(w-e)<1e-12)return;
  // A common scale preserves the proposed hue while preventing newly clipped channels.
  let knee=1;if(r<255&&u>LIN[254])knee=Math.min(knee,LIN[254]/u);if(g<255&&v>LIN[254])knee=Math.min(knee,LIN[254]/v);if(b<255&&w>LIN[254])knee=Math.min(knee,LIN[254]/w);u*=knee;v*=knee;w*=knee;
  data[i]=toByte(u);data[i+1]=toByte(v);data[i+2]=toByte(w);
  if(debug){const n=i/4;debug.processedPixels++;debug.coverage[n]=coverage;debug.deltaEV[n]=Math.log2((u*.2126+v*.7152+w*.0722+1e-8)/(a*.2126+c*.7152+e*.0722+1e-8));if(data[i]!==r||data[i+1]!==g||data[i+2]!==b)debug.changedPixels++;}
 }
 function put(data,i,r,g,b,R,G,B,coverage,debug){putLinear(data,i,r,g,b,linear(R),linear(G),linear(B),coverage,debug);}
 function coverage(area,x,y){if(!area)return 1;const v=Number(area(x,y));return Number.isFinite(v)?clamp(v):0;}
 function noise(image,o,amount,area,debug){
  const {data:d,width:W,height:H}=image,stride=W*4,ring=new Uint8ClampedArray(stride*7),ringY=new Float64Array(W*7),ringRG=new Float64Array(W*7),ringBG=new Float64Array(W*7),luma=o.lumaNoise,chroma=o.chromaNoise;
  if(luma<1e-5&&chroma<1e-5){if(debug)debug.skippedReason='noise-not-measured';return;}
  const sigmaY=Math.max(.006,luma*2.5),sigmaC=Math.max(.025,chroma*4),rangeY=new Float64Array(256),rangeC=new Float64Array(512),shadow=new Float64Array(256);
  for(let i=0;i<256;i++){rangeY[i]=Math.exp(-.5*(i/255/sigmaY)**2);shadow[i]=1-.80*smooth(.35,.85,i/255);}for(let i=0;i<512;i++)rangeC[i]=Math.exp(-.5*(i/255/sigmaC)**2);
  const power=o.strength*o.confidence*amount*(o.preserveGrain?.45:1),dx=[-1,1,0,0,-3,3,0,0],dy=[0,0,-1,1,0,0,-3,3],columns=new Int32Array(W*8),rows=new Int32Array(8);for(let q=0;q<8;q++)for(let x=0;x<W;x++)columns[q*W+x]=Math.max(0,Math.min(W-1,x+dx[q]));
  // v219: same sums in the same order, written out: no index clamping inside the frame, no alpha test on opaque rows, and
  // the output step in place. Every byte is as before.
  const ringSolid=new Uint8Array(7),near45=new Float64Array(256);for(let i=0;i<256;i++)near45[i]=.45*rangeY[i];
  function load(y){const slot=y%7,off=slot*W;ring.set(d.subarray(y*stride,(y+1)*stride),slot*stride);let solid=1;for(let x=0,i=slot*stride;x<W;x++,i+=4){const r=ring[i],g=ring[i+1],b=ring[i+2];if(!ring[i+3])solid=0;ringY[off+x]=Y(r,g,b);ringRG[off+x]=(r-g)/255;ringBG[off+x]=(b-g)/255;}ringSolid[slot]=solid;}
  for(let y=0;y<Math.min(3,H);y++)load(y);
  if(debug){debug.workingBytes=ring.byteLength+ringY.byteLength+ringRG.byteLength+ringBG.byteLength+columns.byteLength+rows.byteLength+rangeY.byteLength+rangeC.byteLength+shadow.byteLength;debug.ringRows=7;debug.kernelRadius=3;}
  const sigma=Math.max(.001,luma),flatA=Math.max(.03,sigma*3),flatW=Math.max(.07,sigma*6)-flatA,sigma2=sigma*sigma,floorV=sigma2*.65,detailA=sigma*2.5,detailW=sigma*5-detailA,colour=chroma?1:0,WHITE=LIN[254];
  if(!debug&&getPixels?.()?.noise(d,W,H,{power,flatA,flatW,sigma2,floorV,detailA,detailW,colour,luma},{rangeY,near45,rangeC,shadow,LIN,SRGB},area?(x,y)=>coverage(area,x,y):null))return;
  for(let y=0;y<H;y++){
   const future=Math.min(H-1,y+3);load(future);for(let q=0;q<8;q++)rows[q]=(Math.max(0,Math.min(H-1,y+dy[q]))%7)*W;
   const row=(y%7)*stride,rowSample=(y%7)*W,solid=ringSolid[y%7]&&ringSolid[rows[2]/W]&&ringSolid[rows[3]/W]&&ringSolid[rows[6]/W]&&ringSolid[rows[7]/W];
   for(let x=0;x<W;x++){
    const i=(y*W+x)*4,k=row+x*4;if(!solid&&!ring[k+3])continue;const allowed=area?coverage(area,x,y):1;if(!allowed)continue;
    const r=ring[k],g=ring[k+1],b=ring[k+2],here=rowSample+x,y0=ringY[here],rg0=ringRG[here],bg0=ringBG[here];let sumY=y0*2,sumY2=y0*y0*2,wy=2,sumRG=rg0*2,sumBG=bg0*2,wc=2;
    let nearL=y0,nearR=y0,nearU=y0,nearD=y0;const inner=x>=3&&x<W-3;
    for(let q=0;q<8;q++){const j=rows[q]+(inner?x+dx[q]:columns[q*W+x]);
     if(!solid&&!ring[j*4+3])continue;const yn=ringY[j],rg=ringRG[j],bg=ringBG[j];let e=(yn-y0)*255;if(e<0)e=-e;let u=rg-rg0,v=bg-bg0;if(u<0)u=-u;if(v<0)v=-v;if(v>u)u=v;u*=255;
     const w=(q<4?rangeY:near45)[e<.5?0:(e+.5)|0],c=w*rangeC[u<.5?0:(u+.5)|0];
     sumY+=yn*w;sumY2+=yn*yn*w;wy+=w;sumRG+=rg*c;sumBG+=bg*c;wc+=c;if(q===0)nearL=yn;else if(q===1)nearR=yn;else if(q===2)nearU=yn;else if(q===3)nearD=yn;
    }
    let ga=nearL-nearR,gb=nearU-nearD;if(ga<0)ga=-ga;if(gb<0)gb=-gb;if(gb>ga)ga=gb;
    const meanY=sumY/wy;let variance=sumY2/wy-meanY*meanY,residual=y0-meanY;if(!(variance>0))variance=0;if(residual<0)residual=-residual;
    let t=(ga-flatA)/flatW;t=t<0?0:t>1?1:t;const flat=1-t*t*(3-2*t);let shrink=0;if(luma){shrink=sigma2/(floorV>variance?floorV:variance);if(shrink>1)shrink=1;}
    t=(residual-detailA)/detailW;t=t<0?0:t>1?1:t;const realDetail=1-t*t*(3-2*t),basePower=power*shadow[(y0*255+.5)|0];
    const newY=y0+(meanY-y0)*basePower*.80*flat*shrink*realDetail,newRG=rg0+(sumRG/wc-rg0)*basePower*colour,newBG=bg0+(sumBG/wc-bg0)*basePower*colour,G=newY-.2126*newRG-.0722*newBG;
    // put(): the linear delta, one shared scale against new clipping, then bytes.
    let R1=G+newRG,G1=G,B1=G+newBG;R1=(R1<0?0:R1>1?1:R1)*255;G1=(G1<0?0:G1>1?1:G1)*255;B1=(B1<0?0:B1>1?1:B1)*255;
    let m=R1|0;if(m>254)m=254;R1=LIN[m]+(LIN[m+1]-LIN[m])*(R1-m);m=G1|0;if(m>254)m=254;G1=LIN[m]+(LIN[m+1]-LIN[m])*(G1-m);m=B1|0;if(m>254)m=254;B1=LIN[m]+(LIN[m+1]-LIN[m])*(B1-m);
    if(debug){putLinear(d,i,r,g,b,R1,G1,B1,allowed,debug);continue;}
    const a0=LIN[r],c0=LIN[g],e0=LIN[b];let u=a0+(R1-a0)*allowed,v=c0+(G1-c0)*allowed,w=e0+(B1-e0)*allowed;
    if(Math.abs(u-a0)+Math.abs(v-c0)+Math.abs(w-e0)<1e-12)continue;
    if(u>WHITE||v>WHITE||w>WHITE){let knee=1;if(r<255&&u>WHITE)knee=Math.min(knee,WHITE/u);if(g<255&&v>WHITE)knee=Math.min(knee,WHITE/v);if(b<255&&w>WHITE)knee=Math.min(knee,WHITE/w);u*=knee;v*=knee;w*=knee;}
    d[i]=SRGB[Math.round((u<0?0:u>1?1:u)*65535)];d[i+1]=SRGB[Math.round((v<0?0:v>1?1:v)*65535)];d[i+2]=SRGB[Math.round((w<0?0:w>1?1:w)*65535)];
   }
  }
 }
 function fingerprint(data){let a=0x811c9dc5|0,b=0x9e3779b9|0;const view=data.byteOffset%4===0?new Uint32Array(data.buffer,data.byteOffset,data.length/4):data;for(let i=0;i<view.length;i++){const v=view[i];a=Math.imul(a^v,16777619);b=Math.imul(((b<<5)|(b>>>27))^v,0x85ebca6b);}return(a>>>0).toString(36)+'.'+(b>>>0).toString(36);}
 function veil(image,o,amount,area,debug,reference=null){
  if(!Clarity?.dehazeField)throw new Error('Chưa tải bộ khử mờ RAY.');
  const {data:d,width:W,height:H}=image,validReference=reference?.data&&Number.isInteger(reference.width)&&Number.isInteger(reference.height)&&reference.width>=4&&reference.height>=4&&reference.width<=512&&reference.height<=512&&reference.data.length===reference.width*reference.height*4,source=validReference?reference:image,EW=source.width,EH=source.height,sourceData=source.data,long=Math.min(256,Math.max(EW,EH)),GW=Math.max(2,Math.min(EW,Math.round(long*EW/Math.max(EW,EH)))),GH=Math.max(2,Math.min(EH,Math.round(long*EH/Math.max(EW,EH)))),eligible=new Uint8Array(GW*GH);let count=0,hash=0;
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const xx=Math.min(EW-1,Math.floor((x+.5)*EW/GW)),yy=Math.min(EH-1,Math.floor((y+.5)*EH/GH)),i=(yy*EW+xx)*4,v=coverage(area,(xx+.5)*W/EW-.5,(yy+.5)*H/EH-.5)>=.5&&Math.max(sourceData[i],sourceData[i+1],sourceData[i+2])<246&&sourceData[i+3]>0?1:0;eligible[y*GW+x]=v;count+=v;hash=Math.imul(hash^v,16777619);}
  if(count<Math.max(8,GW*GH*.025)){if(debug)debug.skippedReason='insufficient-veil-evidence';return;}
  // Native dehaze falls back to the whole scene if its protected interior is too small.
  // Verify that interior first, so a tiny face/brush never silently estimates across its boundary.
  if(count<eligible.length){const stride=GW+1,integral=new Uint32Array(stride*(GH+1)),band=Math.max(1,Math.round(Math.max(GW,GH)*.012))+1;let kept=0;
   for(let y=0;y<GH;y++){let sum=0;for(let x=0;x<GW;x++){sum+=eligible[y*GW+x];integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+sum;}}
   for(let y=0;y<GH;y++)for(let x=0;x<GW;x++)if(eligible[y*GW+x]){const x0=Math.max(0,x-band),x1=Math.min(GW-1,x+band)+1,y0=Math.max(0,y-band),y1=Math.min(GH-1,y+band)+1,n=integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0];if(n===(x1-x0)*(y1-y0))kept++;}
   if(kept<GW*GH*.02){if(debug)debug.skippedReason='insufficient-veil-core';return;}
  }
  const canonical=Math.min(.35,o.confidence*.35)*(1-smooth(.015,.06,o.lumaNoise+o.chromaNoise)*.75);if(canonical<.001)return;
  const key=[EW,EH,canonical,hash,o.lumaNoise,o.chromaNoise,o.preserveGrain,fingerprint(sourceData)].join(':'),estimate=(x,y)=>eligible[Math.min(GH-1,Math.floor(y*GH/EH))*GW+Math.min(GW-1,Math.floor(x*GW/EW))];
  let f,preparedBytes=0;if(veilCache?.key===key){f=veilCache.field;if(debug)debug.cacheHit=true;}else{
   let prepared=sourceData;
   if(validReference&&o.lumaNoise+o.chromaNoise>.008){prepared=sourceData.slice();preparedBytes=prepared.byteLength;noise({data:prepared,width:EW,height:EH},{...o,stage:'noise',strength:smooth(.005,.035,o.lumaNoise+o.chromaNoise)*.70},1,null,null);}
   f=Clarity.dehazeField(prepared,EW,EH,canonical,estimate);f.recoveryGuide=new Float32Array(EW*EH);for(let i=0;i<EW*EH;i++)f.recoveryGuide[i]=Y(prepared[i*4],prepared[i*4+1],prepared[i*4+2]);veilCache={key,field:f};
  }
  if(debug){debug.workingBytes=eligible.byteLength+f.fa.byteLength+f.fb.byteLength+f.castLUT.byteLength+f.recoveryGuide.byteLength+preparedBytes;debug.estimateCoverage=count/(GW*GH);debug.referenceWidth=EW;debug.referenceHeight=EH;}
  const Ar=linear(f.A[0]),Ag=linear(f.A[1]),Ab=linear(f.A[2]),cols=new Int32Array(W),fractions=new Float64Array(W),refCols=new Int32Array(W),refFractions=new Float64Array(W);for(let x=0;x<W;x++){const u=clamp((x+.5)*f.GW/W-.5,0,f.GW-1),r=clamp((x+.5)*EW/W-.5,0,EW-1);cols[x]=Math.min(f.GW-2,Math.floor(u));fractions[x]=u-cols[x];refCols[x]=Math.min(EW-2,Math.floor(r));refFractions[x]=r-refCols[x];}
  for(let y=0;y<H;y++){const v=clamp((y+.5)*f.GH/H-.5,0,f.GH-1),y0=Math.min(f.GH-2,Math.floor(v)),fy=v-y0,refV=clamp((y+.5)*EH/H-.5,0,EH-1),refY=Math.min(EH-2,Math.floor(refV)),refFY=refV-refY;
   for(let x=0;x<W;x++){const i=(y*W+x)*4;if(!d[i+3])continue;const allowed=coverage(area,x,y);if(!allowed)continue;const r=d[i],g=d[i+1],b=d[i+2],l=Y(r,g,b),peak=Math.max(r,g,b)/255,protect=(1-smooth(.75,.97,peak))*smooth(.018,.10,l);if(protect<=0)continue;
    const x0=cols[x],fx=fractions[x],k=y0*f.GW+x0,ka=k+f.GW,a0=f.fa[k]+(f.fa[k+1]-f.fa[k])*fx,a1=f.fa[ka]+(f.fa[ka+1]-f.fa[ka])*fx,b0=f.fb[k]+(f.fb[k+1]-f.fb[k])*fx,b1=f.fb[ka]+(f.fb[ka+1]-f.fb[ka])*fx,refK=refY*EW+refCols[x],refFX=refFractions[x],g0=f.recoveryGuide[refK]+(f.recoveryGuide[refK+1]-f.recoveryGuide[refK])*refFX,g1=f.recoveryGuide[refK+EW]+(f.recoveryGuide[refK+EW+1]-f.recoveryGuide[refK+EW])*refFX,guideL=g0+(g1-g0)*refFY,t=clamp((a0+(a1-a0)*fy)*guideL+b0+(b1-b0)*fy,.72,1),depth=1-t;
    if(depth<1e-6)continue;const R=LIN[r],G=LIN[g],B=LIN[b],Vr=Ar*depth*.45,Vg=Ag*depth*.45,Vb=Ab*depth*.45,cap=Math.min(1,R*.35/Math.max(1e-9,Vr),G*.35/Math.max(1e-9,Vg),B*.35/Math.max(1e-9,Vb)),transmission=1-depth*.20,snr=1/(1+((o.lumaNoise+o.chromaNoise)/Math.max(.025,l)*3)**2),q=protect*snr*o.strength*amount;
    const outR=(R-Vr*cap)/transmission,outG=(G-Vg*cap)/transmission,outB=(B-Vb*cap)/transmission;
    // One linear output delta; native estimate's global white-balance/midtone pass is deliberately not applied.
    const nr=R+(outR-R)*q,ng=G+(outG-G)*q,nb=B+(outB-B)*q;
    putLinear(d,i,r,g,b,nr,ng,nb,allowed,debug);
   }
  }
 }
 // v176 veil floor. A veil is light added on top of the scene (L = scene + V), so it is taken off by subtraction in linear
 // light, then the frame is rescaled so white stays white. A soft knee, out = c − V(1 − e^(−c/V)), keeps every tone in
 // order and never below zero: tones well above the veil lose V, the darkest keep a little of themselves. Applied per
 // channel with one V (the floor is measured on the darkest channel), so the veil's milky grey goes and colour returns.
 // The level: the darkest channel's 1st percentile (linear) over the source, read from the group's frozen guide when there
 // is one, so the preview and the full-size save take off the same veil.
 function veilLevel(image,reference){
  const valid=reference?.data&&Number.isInteger(reference.width)&&Number.isInteger(reference.height)&&reference.data.length===reference.width*reference.height*4,src=valid?reference:image,d=src.data,n=src.width*src.height,step=Math.max(1,Math.floor(n/250000)),bins=new Float64Array(256);let count=0;
  for(let k=0;k<n;k+=step){const i=k*4;if(d[i+3]<128)continue;bins[Math.min(d[i],d[i+1],d[i+2])]++;count++;}
  if(count<64)return 0;let seen=0;for(let j=0;j<256;j++){seen+=bins[j];if(seen>=count*.01)return Math.min(.25,LIN[j]);}return 0;
 }
 function floor(image,level,amount,area,debug){
  const V=level*amount;if(!(V>1e-4))return;const {data:d,width:W,height:H}=image,scale=1/(1-V),knee=new Float64Array(256);
  for(let i=0;i<256;i++){const c=LIN[i];knee[i]=Math.max(0,(c-V*(1-Math.exp(-c/V)))*scale);}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(!d[i+3])continue;const allowed=coverage(area,x,y);if(!allowed)continue;
   putLinear(d,i,d[i],d[i+1],d[i+2],knee[d[i]],knee[d[i+1]],knee[d[i+2]],allowed,debug);}
 }
 // smallest and largest of three neighbours in a row. v256: written once here; made anew for every pixel they left some 250 MB
 // of garbage on a full-size photo in Safari, on top of the picture itself.
 const least=(a,p,x,q)=>{const u=a[p],v=a[x],w=a[q];return u<v?(u<w?u:w):(v<w?v:w);},most=(a,p,x,q)=>{const u=a[p],v=a[x],w=a[q];return u>v?(u>w?u:w):(v>w?v:w);};
 function detail(image,o,amount,area,debug){
  if(!Clarity?.apply)throw new Error('Chưa tải bộ chi tiết RAY.');const noiseScore=smooth(.006,.04,o.lumaNoise+o.chromaNoise);
  if(o.blur>=.85||noiseScore>=.995){if(debug)debug.skippedReason=o.blur>=.85?'blur-data-not-reliable':'noise-data-not-reliable';return;}
  const strength=o.strength*o.confidence*amount*(1-noiseScore*.9)*(1-o.blur*.85)*(1-o.clippingRisk*.5)*.18;if(strength<.001)return;
  const {data:d,width:W,height:H}=image,original=new Uint8ClampedArray(d);if(debug)debug.workingBytes=original.byteLength;
  try{Clarity.apply(image,{detail:strength,unit:W/1200});}catch(error){d.set(original);throw error;}
  // v231: a pixel the detail step left alone needs no bounds. For the others the smallest and largest neighbours are gathered
  // per column first (three rows), then across three columns; the bytes are as before.
  const n=Math.max(.001,o.lumaNoise+o.chromaNoise*.25),lo=[0,1,2].map(()=>new Uint8Array(W)),hi=[0,1,2].map(()=>new Uint8Array(W)),[lR,lG,lB]=lo,[hR,hG,hB]=hi,lY=new Float64Array(W),hY=new Float64Array(W),stride=W*4;
  const light=Array.from({length:3},()=>new Float64Array(W)),ready=[-1,-1,-1],lightOf=y=>{const s=y%3,out=light[s];if(ready[s]!==y){ready[s]=y;for(let x=0,j=y*stride;x<W;x++,j+=4)out[x]=Y(original[j],original[j+1],original[j+2]);}return out;};
  for(let y=0;y<H;y++){
   let gathered=false;const gather=()=>{
    gathered=true;const a=Math.max(0,y-1),c=Math.min(H-1,y+1),A=lightOf(a),B=lightOf(y),C=lightOf(c);
    for(let x=0,j=a*stride,k=y*stride,m=c*stride;x<W;x++,j+=4,k+=4,m+=4){
     let u=original[j],v=original[k],w=original[m];lR[x]=u<v?(u<w?u:w):(v<w?v:w);hR[x]=u>v?(u>w?u:w):(v>w?v:w);
     u=original[j+1];v=original[k+1];w=original[m+1];lG[x]=u<v?(u<w?u:w):(v<w?v:w);hG[x]=u>v?(u>w?u:w):(v>w?v:w);
     u=original[j+2];v=original[k+2];w=original[m+2];lB[x]=u<v?(u<w?u:w):(v<w?v:w);hB[x]=u>v?(u>w?u:w):(v>w?v:w);
     u=A[x];v=B[x];w=C[x];lY[x]=u<v?(u<w?u:w):(v<w?v:w);hY[x]=u>v?(u>w?u:w):(v>w?v:w);
    }};
   for(let x=0,i=y*stride;x<W;x++,i+=4){
    const r=original[i],g=original[i+1],b=original[i+2],e=(d[i]-r)+(d[i+1]-g)+(d[i+2]-b);d[i]=r;d[i+1]=g;d[i+2]=b;if(e===0||!original[i+3])continue;const allowed=coverage(area,x,y);if(!allowed)continue;
    if(!gathered)gather();const p=x?x-1:0,q=x<W-1?x+1:x;
    const lower=Math.max(least(lR,p,x,q)-r,least(lG,p,x,q)-g,least(lB,p,x,q)-b),upper=Math.min(most(hR,p,x,q)-r,most(hG,p,x,q)-g,most(hB,p,x,q)-b),structure=smooth(n*2.5,n*6,most(hY,p,x,q)-least(lY,p,x,q)),delta=clamp(e/3,lower,upper)*structure;
    if(delta===0)continue;put(d,i,r,g,b,clamp((r+delta)/255),clamp((g+delta)/255),clamp((b+delta)/255),allowed,debug);
   }
  }
 }
 // ---- v179 Lấy nét: a photo whose focus missed ----------------------------------------------------------------------
 // Out of focus, every point of the scene is spread over the lens's defocus disc. The plan carries the disc radius that
 // was measured on the photo (a fraction of the long side); here it becomes this image's pixels and the luma is
 // deconvolved with a regularised Wiener filter: PSF = disc ⊛ a small Gaussian (the soft rim of a real lens), prior =
 // image gradients, weight λ from the noise measured on this image. The filter runs on FFT tiles (two real tiles share
 // one complex transform), so the full-size export never holds more than a luma copy and two tile buffers.
 // The proposal is then bounded twice: it may not leave the local range of the source by more than a small overshoot
 // (no halo or ringing round edges), and in flat areas it is held to a quarter (no mesh on skin, sky or JPEG blocks).
 // Only luma changes; colour follows in linear light through put(). Lost detail is not invented: what the blur left
 // above the noise is brought back.
 const FFT_PLANS=new Map();
 function fftPlan(n){let p=FFT_PLANS.get(n);if(p)return p;const bits=Math.round(Math.log2(n)),rev=new Uint32Array(n),cos=new Float64Array(n>>1),sin=new Float64Array(n>>1);
  for(let i=0;i<n;i++){let r=0;for(let b=0;b<bits;b++)r|=((i>>b)&1)<<(bits-1-b);rev[i]=r;}for(let i=0;i<n>>1;i++){cos[i]=Math.cos(2*Math.PI*i/n);sin[i]=Math.sin(2*Math.PI*i/n);}
  p={n,rev,cos,sin,tr:new Float64Array(n),ti:new Float64Array(n)};FFT_PLANS.set(n,p);return p;}
 function fftRows(re,im,n,sign,p){
  // Radix-2 on every row: each row (contiguous) is read once into double-precision scratch, in bit-reversed order.
  const {rev,cos,sin,tr,ti}=p;
  for(let row=0;row<n*n;row+=n){
   for(let i=0;i<n;i++){const j=row+rev[i];tr[i]=re[j];ti[i]=im[j];}
   for(let size=2;size<=n;size<<=1){const half=size>>1,step=n/size;for(let s=0;s<n;s+=size)for(let k=0,t=0;k<half;k++,t+=step){const c=cos[t],q=sign*sin[t],a=s+k,b=a+half,br=tr[b],bi=ti[b],xr=br*c-bi*q,xi=br*q+bi*c,ar=tr[a],ai=ti[a];tr[b]=ar-xr;ti[b]=ai-xi;tr[a]=ar+xr;ti[a]=ai+xi;}}
   for(let i=0;i<n;i++){re[row+i]=tr[i];im[row+i]=ti[i];}
  }
 }
 function transpose(a,n){const B=32;for(let by=0;by<n;by+=B)for(let bx=by;bx<n;bx+=B){const ye=Math.min(by+B,n),xe=Math.min(bx+B,n);for(let y=by;y<ye;y++)for(let x=bx===by?y+1:bx;x<xe;x++){const i=y*n+x,j=x*n+y,t=a[i];a[i]=a[j];a[j]=t;}}}
 // sign −1: forward; +1: inverse (unscaled; the 1/n² is folded into the transfer function). Rows, a blocked transpose,
 // rows again: the spectrum is left transposed, and the inverse (the same three steps) brings the tile back upright.
 // Every multiplier is built with this same transform, so it is transposed alike.
 function fft2(re,im,n,sign){const p=fftPlan(n);fftRows(re,im,n,sign,p);transpose(re,n);transpose(im,n);fftRows(re,im,n,sign,p);}
 function focusKernel(r,len=0,angle=0){
  // Disc of radius r (4×4 supersampled coverage), swept along the camera's motion (a segment of length len at angle,
  // finely sampled and centred, so the kernel stays point-symmetric and its spectrum real), then blurred by a Gaussian
  // of max(0,35; 0,2 r): the soft rim of a lens.
  const gs=Math.max(.35,.2*r),R=Math.ceil(r+len/2+3*gs)+1,S=2*R+1,disc=new Float64Array(S*S),swept=new Float64Array(S*S),tmp=new Float64Array(S*S),out=new Float64Array(S*S),gk=[];
  if(r<.3)disc[R*S+R]=1;else{const rr=Math.ceil(r)+1;for(let y=R-rr;y<=R+rr;y++)for(let x=R-rr;x<=R+rr;x++){let c=0;for(let v=0;v<4;v++)for(let u=0;u<4;u++){const dx=x-R+(u+.5)/4-.5,dy=y-R+(v+.5)/4-.5;if(dx*dx+dy*dy<=r*r)c++;}disc[y*S+x]=c/16;}}
  if(len>.5){
   const M=2*Math.ceil(len*2)+1,ca=Math.cos(angle*Math.PI/180),sa=Math.sin(angle*Math.PI/180),taps=[];
   for(let m=0;m<M;m++){const t=(m/(M-1)-.5)*len,fx=t*ca,fy=t*sa,x0=Math.floor(fx),y0=Math.floor(fy),ax=fx-x0,ay=fy-y0;taps.push([x0,y0,(1-ax)*(1-ay)/M],[x0+1,y0,ax*(1-ay)/M],[x0,y0+1,(1-ax)*ay/M],[x0+1,y0+1,ax*ay/M]);}
   for(let y=0;y<S;y++)for(let x=0;x<S;x++){const v=disc[y*S+x];if(!v)continue;for(const [dx,dy,w]of taps){const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<S&&yy<S)swept[yy*S+xx]+=v*w;}}
  }else swept.set(disc);
  const G=Math.ceil(3*gs);let gsum=0;for(let i=-G;i<=G;i++){const w=Math.exp(-.5*(i/gs)**2);gk.push(w);gsum+=w;}for(let i=0;i<gk.length;i++)gk[i]/=gsum;
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){let s=0;for(let i=-G;i<=G;i++){const xx=x+i;if(xx>=0&&xx<S)s+=swept[y*S+xx]*gk[i+G];}tmp[y*S+x]=s;}
  let total=0;for(let y=0;y<S;y++)for(let x=0;x<S;x++){let s=0;for(let i=-G;i<=G;i++){const yy=y+i;if(yy>=0&&yy<S)s+=tmp[yy*S+x]*gk[i+G];}out[y*S+x]=s;total+=s;}
  for(let i=0;i<out.length;i++)out[i]/=total;return{R,S,k:out};
 }
 function focusTransfer(n,kernel,lambda){
  // H: the kernel's spectrum (centred and point-symmetric, so real). G = H / (H² + λ|D|²) / n²: the Wiener start.
  // D2 = |Dx|² + |Dy|² of forward differences.
  const re=new Float64Array(n*n),im=new Float64Array(n*n),{R,S,k}=kernel;
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const yy=(y-R+n)%n,xx=(x-R+n)%n;re[yy*n+xx]+=k[y*S+x];}
  fft2(re,im,n,-1);const G=new Float64Array(n*n),D2=new Float64Array(n*n),scale=1/(n*n),cs=new Float64Array(n);for(let i=0;i<n;i++)cs[i]=2-2*Math.cos(2*Math.PI*i/n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,H=re[i];D2[i]=cs[x]+cs[y];G[i]=H/(H*H+lambda*D2[i])*scale;}
  return{G,H:re,D2};
 }
 function shrunkDivergence(src,out,n,t,wx,wy){
  // w = soft-threshold(∇x, t); out = Dᵀw (periodic: the tile is tapered to its mean at the wrap).
  for(let y=0;y<n;y++){const row=y*n,down=((y+1)%n)*n;for(let x=0;x<n;x++){const i=row+x,v=src[i],dx=src[row+(x+1)%n]-v,dy=src[down+x]-v;wx[i]=dx>t?dx-t:dx<-t?dx+t:0;wy[i]=dy>t?dy-t:dy<-t?dy+t:0;}}
  for(let y=0;y<n;y++){const row=y*n,up=((y+n-1)%n)*n;for(let x=0;x<n;x++){const i=row+x;out[i]=wx[row+(x+n-1)%n]-wx[i]+wy[up+x]-wy[i];}}
 }
 function slide(src,off,stride,len,rad,lo,hi,dq){
  // Running min and max over [i−rad, i+rad] (clipped) along one line, with monotonic deques: O(len) per line.
  let lh=0,lt=0,hh=len,ht=len;
  for(let i=0,j=0;i<len;i++){
   for(;j<len&&j<=i+rad;j++){const v=src[off+j*stride];while(lt>lh&&src[off+dq[lt-1]*stride]>=v)lt--;dq[lt++]=j;while(ht>hh&&src[off+dq[ht-1]*stride]<=v)ht--;dq[ht++]=j;}
   while(dq[lh]<i-rad)lh++;while(dq[hh]<i-rad)hh++;lo[off+i*stride]=src[off+dq[lh]*stride];hi[off+i*stride]=src[off+dq[hh]*stride];
  }
 }
 function rangeFilter(src,n,rad,lo,hi,tmpLo,tmpHi){
  // Separable running min/max over (2·rad+1)² inside an n×n tile (window clipped at the tile edge).
  const dqLo=new Int32Array(2*n),scratch=new Float32Array(n*n);
  for(let y=0;y<n;y++)slide(src,y*n,1,n,rad,tmpLo,tmpHi,dqLo);
  for(let x=0;x<n;x++){slide(tmpLo,x,n,n,rad,lo,scratch,dqLo);slide(tmpHi,x,n,n,rad,scratch,hi,dqLo);}
 }
 function focusNoise(Y,W,H){
  // Robust luma noise: the median absolute horizontal step on a sparse grid (flat and edge pixels alike; the median
  // lands in the flat majority), as a standard deviation.
  const bins=new Uint32Array(1024);let count=0;const sy=Math.max(1,Math.floor(H/256)),sx=Math.max(1,Math.floor(W/256));
  for(let y=0;y<H;y+=sy)for(let x=0;x+1<W;x+=sx){const d=Math.abs(Y[y*W+x+1]-Y[y*W+x])/65535;bins[Math.min(1023,Math.round(d*4096))]++;count++;}
  let half=count/2,acc=0,m=0;for(;m<1024;m++){acc+=bins[m];if(acc>=half)break;}return 1.4826*(m/4096)/Math.SQRT2;
 }
 // The preview re-renders the whole stack whenever any layer changes; the focus pass usually sees the same input each
 // time. Its last two results on preview-sized frames are kept, keyed by the exact input (a hash of every pixel), the
 // pass's settings and its coverage, so only a real change to what it sharpens runs the deconvolution again.
 const FOCUS_CACHE=[];
 function focusKey(d,W,H,o,amount,area){
  const words=new Uint32Array(d.buffer,d.byteOffset,d.length>>2);let h=2166136261;for(let i=0;i<words.length;i++)h=Math.imul(h^words[i],16777619);
  let c=2166136261;if(area){const step=Math.max(4,Math.ceil(Math.sqrt(W*H/40000)));for(let y=step>>1;y<H;y+=step)for(let x=step>>1;x<W;x+=step)c=Math.imul(c^Math.round(coverage(area,x,y)*1023),16777619);}
  return[W,H,o.radius,o.motion||0,o.angle||0,o.strength,o.confidence,o.clippingRisk,amount,h>>>0,area?c>>>0:'all'].join('|');
 }
 function focus(image,o,amount,area,debug){
  const {data:d,width:W,height:H}=image,L=Math.max(W,H),r=o.radius*L,len=(o.motion||0)*L,reach=r+len/2,power=o.strength*o.confidence*amount*(1-o.clippingRisk*.35);
  if(reach<.6||power<.005){if(debug)debug.skippedReason=reach<.6?'focus-below-a-pixel':'focus-no-strength';return;}
  const key=!debug&&W*H<=2600000&&d.byteOffset%4===0?focusKey(d,W,H,o,amount,area):null,hit=key&&FOCUS_CACHE.find(e=>e.key===key);
  if(hit){d.set(hit.out);return;}
  focusPass(d,W,H,r,len,reach,o,power,area,debug);
  if(key){FOCUS_CACHE.unshift({key,out:new Uint8ClampedArray(d)});FOCUS_CACHE.length=Math.min(FOCUS_CACHE.length,2);}
 }
 function focusPass(d,W,H,r0,len0,reach0,o,power,area,debug){
  // Working scale, for large frames only (a full-size export; the preview always runs at its own size): a blur wider
  // than 4 px has already taken most detail finer than a quarter of its width, so the deconvolution may run on the
  // luma averaged down, to about 5 MP but never so far that the blur spans less than 4 px, and its correction is
  // brought back up smoothly. The noise (which sets λ and τ) is then measured on the full-size luma, as tuned.
  const k=W*H>5e6&&reach0>4?Math.min(1,Math.max(Math.sqrt(5e6/(W*H)),4/reach0)):1,w=k<1?Math.max(1,Math.round(W*k)):W,h=k<1?Math.max(1,Math.round(H*k)):H,r=r0*k,len=len0*k,reach=reach0*k;
  // The source luma (16-bit), kept whole because neighbouring tiles read it after a tile has written its pixels.
  const Y=new Uint16Array(w*h);let noiseLevel=0;
  if(k<1){
   // Noise on the full-size luma (sparse grid), as at full scale.
   const bins=new Uint32Array(1024),sy=Math.max(1,Math.floor(H/256)),sx=Math.max(1,Math.floor(W/256)),L=i=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];let count=0;
   for(let y=0;y<H;y+=sy)for(let x=0;x+1<W;x+=sx){const i=(y*W+x)*4;bins[Math.min(1023,Math.round(Math.abs(L(i+4)-L(i))/255*4096))]++;count++;}
   let acc=0,m=0;for(;m<1024;m++){acc+=bins[m];if(acc>=count/2)break;}noiseLevel=1.4826*(m/4096)/Math.SQRT2;
   // Box average, one destination row at a time (no full-size scratch: memory matters on a phone).
   const fx=w/W,fy=h/H,col=new Int32Array(W),sum=new Float64Array(w),cnt=new Uint32Array(w);for(let x=0;x<W;x++)col[x]=Math.min(w-1,Math.floor(x*fx));
   for(let y=0,row=-1;y<=H;y++){const by=y<H?Math.min(h-1,Math.floor(y*fy)):h;
    if(by!==row){if(row>=0)for(let j=0;j<w;j++)Y[row*w+j]=cnt[j]?Math.round(sum[j]/cnt[j]*257):0;sum.fill(0);cnt.fill(0);row=by;}if(y===H)break;
    for(let x=0,i=y*W*4;x<W;x++,i+=4){const j=col[x];sum[j]+=L(i);cnt[j]++;}}
  }
  else for(let n=0,i=0;n<W*H;n++,i+=4)Y[n]=Math.round((.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])*257);
  const DL=k<1?new Int16Array(w*h):null;// the correction at working scale, ×32767
  if(k===1)noiseLevel=focusNoise(Y,w,h);const lambda=clamp(.006+noiseLevel,.006,.05),kernel=focusKernel(r,len,o.angle||0),margin=Math.ceil(4*reach+3*Math.max(.35,.2*r))+12;
  // 512 px tiles (256 when the whole frame fits one): the margin re-read by neighbouring tiles costs less than with
  // smaller tiles; 1024 only for a very wide blur.
  let n=Math.max(w,h)+2*margin<=256?256:512;while(n-2*margin<.6*n&&n<1024)n<<=1;const step=n-2*margin,{G,H:OTF,D2}=focusTransfer(n,kernel,lambda),rad=Math.max(2,Math.ceil(reach)+1),tol=.12;
  if(debug){debug.workingBytes=Y.byteLength+(DL?DL.byteLength:0)+n*n*4*15+n*n*16;debug.focusRadius=r0;debug.focusMotion=len0;debug.focusScale=k;debug.focusTile=n;debug.focusLambda=lambda;debug.focusNoise=noiseLevel;}
  const re=new Float32Array(n*n),im=new Float32Array(n*n),srcA=new Float32Array(n*n),srcB=new Float32Array(n*n),lo=new Float32Array(n*n),hi=new Float32Array(n*n),tl=new Float32Array(n*n),th=new Float32Array(n*n),box=new Float32Array(n*n);
  const reflect=(v,N)=>{if(N===1)return 0;const period=2*N;v%=period;if(v<0)v+=period;return v<N?v:period-1-v;};
  const tiles=[];for(let ty=0;ty<h;ty+=step)for(let tx=0;tx<w;tx+=step)tiles.push([tx,ty]);
  // Edge taper: the outer band of each tile fades to the tile mean, so the FFT's wrap-around has no step to ring on
  // (a hard wrap leaves visible seams between tiles). The band lies in the discarded margin, outside the reach that
  // the kept pixels read.
  const taper=new Float64Array(n);{const tw=Math.ceil(1.5*reach)+8;for(let i=0;i<n;i++){const e=Math.min(i,n-1-i);taper[i]=e>=tw?1:.5-.5*Math.cos(Math.PI*e/tw);}}
  const fill=(dst,t)=>{const ox=t[0]-margin,oy=t[1]-margin;let mean=0;for(let y=0;y<n;y++){const yy=reflect(oy+y,h)*w;for(let x=0;x<n;x++){const v=Y[yy+reflect(ox+x,w)]/65535;dst[y*n+x]=v;mean+=v;}}mean/=n*n;
   for(let y=0;y<n;y++){const wy=taper[y];for(let x=0;x<n;x++){const v=wy*taper[x];if(v<1){const i=y*n+x;dst[i]=mean+(dst[i]-mean)*v;}}}};
  const write=(out,src,t)=>{
   // Box-smoothed source for the structure test (noise-robust), then its local range and the source's local range.
   for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){const i=y*n+x;box[i]=(src[i-n-1]+src[i-n]+src[i-n+1]+src[i-1]+src[i]+src[i+1]+src[i+n-1]+src[i+n]+src[i+n+1])/9;}
   const x1=Math.min(w,t[0]+step),y1=Math.min(h,t[1]+step),floorN=Math.max(noiseLevel,.002);
   rangeFilter(src,n,rad,lo,hi,tl,th);
   for(let y=t[1];y<y1;y++)for(let x=t[0];x<x1;x++){
    const q=(y-t[1]+margin)*n+(x-t[0]+margin),y0=src[q],range=hi[q]-lo[q],proposal=clamp(out[q],lo[q]-tol*range,hi[q]+tol*range);
    let bl=Infinity,bh=-Infinity;for(let v=-rad;v<=rad;v+=rad)for(let u=-rad;u<=rad;u+=rad){const b=box[q+v*n+u];if(b<bl)bl=b;if(b>bh)bh=b;}
    const delta=(proposal-y0)*Math.max(.25,smooth(2.5*floorN,8.5*floorN,bh-bl))*power;
    if(DL){DL[y*w+x]=Math.round(clamp(delta,-1,1)*32767);continue;}
    if(Math.abs(delta)<.5/255)continue;const i=(y*W+x)*4;if(!d[i+3])continue;const allowed=coverage(area,x,y);if(!allowed)continue;
    const r0=d[i],g0=d[i+1],b0=d[i+2];put(d,i,r0,g0,b0,clamp(r0/255+delta),clamp(g0/255+delta),clamp(b0/255+delta),allowed,debug);
   }
  };
  // Wiener alone leaves ripples round every edge (the disc's spectrum has zeros): concentric waves on skin, streaks
  // after a shake. From the Wiener start, three half-quadratic steps of a total-variation prior (gradients soft-
  // thresholded, then an exact FFT solve, β rising) keep edges and texture and flatten the ripples. τ: the TV weight,
  // higher after a shake (its kernel is the less certain) and with noise.
  const BETAS=[.03,.15,.6],tau=(len>.5?.003:.0015)+.15*noiseLevel,scale=1/(n*n),yr=new Float32Array(n*n),yi=new Float32Array(n*n),gr=new Float32Array(n*n),gi=new Float32Array(n*n),wx=new Float32Array(n*n),wy=new Float32Array(n*n);
  if(debug)debug.focusTau=tau;
  for(let q=0;q<tiles.length;q+=2){
   const a=tiles[q],b=tiles[q+1];fill(srcA,a);if(b)fill(srcB,b);else srcB.fill(0);re.set(srcA);im.set(srcB);
   fft2(re,im,n,-1);yr.set(re);yi.set(im);for(let i=0;i<n*n;i++){re[i]*=G[i];im[i]*=G[i];}fft2(re,im,n,1);
   for(const beta of BETAS){
    const t=tau/(2*beta);shrunkDivergence(re,gr,n,t,wx,wy);shrunkDivergence(im,gi,n,t,wx,wy);fft2(gr,gi,n,-1);
    for(let i=0;i<n*n;i++){const v=OTF[i],den=(v*v+beta*D2[i])/scale;re[i]=(v*yr[i]+beta*gr[i])/den;im[i]=(v*yi[i]+beta*gi[i])/den;}
    fft2(re,im,n,1);
   }
   write(re,srcA,a);if(b)write(im,srcB,b);
  }
  if(!DL)return;
  // The correction, brought back to full size (bilinear), added to every channel in linear light as at full scale.
  const fx=w/W,fy=h/H;
  for(let y=0;y<H;y++){const sy=Math.min(h-1,Math.max(0,(y+.5)*fy-.5)),y0=Math.floor(sy),y1=Math.min(h-1,y0+1),ay=sy-y0;
   for(let x=0;x<W;x++){const i=(y*W+x)*4;if(!d[i+3])continue;const sx=Math.min(w-1,Math.max(0,(x+.5)*fx-.5)),x0=Math.floor(sx),x1=Math.min(w-1,x0+1),ax=sx-x0;
    const delta=((DL[y0*w+x0]*(1-ax)+DL[y0*w+x1]*ax)*(1-ay)+(DL[y1*w+x0]*(1-ax)+DL[y1*w+x1]*ax)*ay)/32767;if(Math.abs(delta)<.5/255)continue;
    const allowed=coverage(area,x,y);if(!allowed)continue;const r1=d[i],g1=d[i+1],b1=d[i+2];put(d,i,r1,g1,b1,clamp(r1/255+delta),clamp(g1/255+delta),clamp(b1/255+delta),allowed,debug);}}
 }
 function apply(image,options,{amount=1,area=null,debug=null,reference=null}={}){
  amount=Number(amount);if(!options||!Number.isFinite(amount)||amount<=0)return image;const o=validate(options),W=image?.width,H=image?.height,d=image?.data;
  if(!Number.isInteger(W)||!Number.isInteger(H)||W<1||H<1||!d||d.length!==W*H*4)fail();if(!(o.strength>0&&o.confidence>0)||W<4||H<4)return image;
  amount=clamp(amount);const stats=startDebug(debug,W,H,o.stage);if(o.stage==='noise')noise(image,o,amount,area,stats);else if(o.stage==='veil'){const level=o.floor>0?veilLevel(image,reference):0;veil(image,o,amount,area,stats,reference);if(level>0)floor(image,o.floor*level,amount,area,stats);}else if(o.stage==='focus')focus(image,o,amount,area,stats);else detail(image,o,amount,area,stats);return image;
 }
 return{VERSION:2,validate,apply,clearCache(){veilCache=null;FOCUS_CACHE.length=0;}};
});
