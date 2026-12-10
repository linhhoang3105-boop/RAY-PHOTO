/* Opt-in v2 restoration. Native Clarity supplies veil/detail estimates; only working RGBA is modified.
   Noise is reduced from an immutable seven-row RGB window, not from already filtered neighbours. */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./clarity-core.js'):root.RayClarity);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.RayLightRecoveryRestoration=api;
})(typeof globalThis!=='undefined'?globalThis:this,Clarity=>{
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const fail=()=>{throw new Error('Thông số phục hồi chi tiết v2 không hợp lệ.');};
 const plain=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return false;const p=Object.getPrototypeOf(v);return p===null||Object.getPrototypeOf(p)===null&&typeof p.constructor==='function'&&p.constructor.name==='Object';};
 function validate(value){
  const allowed=['version','stage','strength','lumaNoise','chromaNoise','confidence','preserveGrain','blur','clippingRisk','scope','floor'];
  if(!plain(value))fail();for(const [key,d]of Object.entries(Object.getOwnPropertyDescriptors(value)))if(!allowed.includes(key)||d.get||d.set)fail();
  if(value.version!==2||!['noise','veil','detail'].includes(value.stage))fail();
  const out={version:2,stage:value.stage};
  for(const [key,fallback]of [['strength',0],['lumaNoise',0],['chromaNoise',0],['confidence',0],['blur',0],['clippingRisk',0]]){const n=value[key]??fallback;if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>1)fail();out[key]=n;}
  if(value.preserveGrain!==undefined&&typeof value.preserveGrain!=='boolean')fail();out.preserveGrain=value.preserveGrain??false;
  out.scope=value.scope??'scene';if(!['scene','people','field'].includes(out.scope))fail();
  // v176 veil floor (0…1): how much of a veil laid over the whole frame (sun flare, thick haze) is taken off; its level
  // is measured from the source pixels. Absent = as before.
  if(value.floor!==undefined){if(value.stage!=='veil'||typeof value.floor!=='number'||!Number.isFinite(value.floor)||value.floor<0||value.floor>1)fail();out.floor=value.floor;}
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
  function load(y){const slot=y%7,off=slot*W;ring.set(d.subarray(y*stride,(y+1)*stride),slot*stride);for(let x=0;x<W;x++){const i=slot*stride+x*4,r=ring[i],g=ring[i+1],b=ring[i+2];ringY[off+x]=Y(r,g,b);ringRG[off+x]=(r-g)/255;ringBG[off+x]=(b-g)/255;}}
  for(let y=0;y<Math.min(3,H);y++)load(y);
  if(debug){debug.workingBytes=ring.byteLength+ringY.byteLength+ringRG.byteLength+ringBG.byteLength+columns.byteLength+rows.byteLength+rangeY.byteLength+rangeC.byteLength+shadow.byteLength;debug.ringRows=7;debug.kernelRadius=3;}
  for(let y=0;y<H;y++){
   const future=Math.min(H-1,y+3);load(future);for(let q=0;q<8;q++)rows[q]=(Math.max(0,Math.min(H-1,y+dy[q]))%7)*W;
   const row=(y%7)*stride,rowSample=(y%7)*W;
   for(let x=0;x<W;x++){
    const i=(y*W+x)*4,k=row+x*4;if(!ring[k+3])continue;const allowed=coverage(area,x,y);if(!allowed)continue;
    const r=ring[k],g=ring[k+1],b=ring[k+2],y0=ringY[rowSample+x],rg0=ringRG[rowSample+x],bg0=ringBG[rowSample+x];let sumY=y0*2,sumY2=y0*y0*2,wy=2,sumRG=rg0*2,sumBG=bg0*2,wc=2,maxGradient=0;
    let nearL=y0,nearR=y0,nearU=y0,nearD=y0;
    for(let q=0;q<8;q++){const j=rows[q]+columns[q*W+x];
     if(!ring[j*4+3])continue;const yn=ringY[j],rg=ringRG[j],bg=ringBG[j],w=(q<4?1:.45)*rangeY[Math.min(255,Math.round(Math.abs(yn-y0)*255))],c=w*rangeC[Math.min(511,Math.round(Math.max(Math.abs(rg-rg0),Math.abs(bg-bg0))*255))];
     sumY+=yn*w;sumY2+=yn*yn*w;wy+=w;sumRG+=rg*c;sumBG+=bg*c;wc+=c;if(q===0)nearL=yn;else if(q===1)nearR=yn;else if(q===2)nearU=yn;else if(q===3)nearD=yn;
    }
    maxGradient=Math.max(Math.abs(nearL-nearR),Math.abs(nearU-nearD));const meanY=sumY/wy,variance=Math.max(0,sumY2/wy-meanY*meanY),residual=Math.abs(y0-meanY),sigma=Math.max(.001,luma),flat=1-smooth(Math.max(.03,sigma*3),Math.max(.07,sigma*6),maxGradient),shrink=luma?clamp(sigma*sigma/Math.max(sigma*sigma*.65,variance)):0,realDetail=1-smooth(sigma*2.5,sigma*5,residual),basePower=power*shadow[Math.round(y0*255)];
    const newY=y0+(meanY-y0)*basePower*.80*flat*shrink*realDetail,newRG=rg0+(sumRG/wc-rg0)*basePower*(chroma?1:0),newBG=bg0+(sumBG/wc-bg0)*basePower*(chroma?1:0),G=newY-.2126*newRG-.0722*newBG;
    put(d,i,r,g,b,clamp(G+newRG),clamp(G),clamp(G+newBG),allowed,debug);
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
 function detail(image,o,amount,area,debug){
  if(!Clarity?.apply)throw new Error('Chưa tải bộ chi tiết RAY.');const noiseScore=smooth(.006,.04,o.lumaNoise+o.chromaNoise);
  if(o.blur>=.85||noiseScore>=.995){if(debug)debug.skippedReason=o.blur>=.85?'blur-data-not-reliable':'noise-data-not-reliable';return;}
  const strength=o.strength*o.confidence*amount*(1-noiseScore*.9)*(1-o.blur*.85)*(1-o.clippingRisk*.5)*.18;if(strength<.001)return;
  const {data:d,width:W,height:H}=image,original=new Uint8ClampedArray(d);if(debug)debug.workingBytes=original.byteLength;
  try{Clarity.apply(image,{detail:strength,unit:W/1200});}catch(error){d.set(original);throw error;}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,r=original[i],g=original[i+1],b=original[i+2],allowed=coverage(area,x,y);if(!original[i+3]||!allowed){d[i]=r;d[i+1]=g;d[i+2]=b;continue;}
   let loR=r,hiR=r,loG=g,hiG=g,loB=b,hiB=b,loY=Y(r,g,b),hiY=loY;
   for(let yy=Math.max(0,y-1);yy<=Math.min(H-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(W-1,x+1);xx++){const j=(yy*W+xx)*4,R=original[j],G=original[j+1],B=original[j+2],l=Y(R,G,B);loR=Math.min(loR,R);hiR=Math.max(hiR,R);loG=Math.min(loG,G);hiG=Math.max(hiG,G);loB=Math.min(loB,B);hiB=Math.max(hiB,B);loY=Math.min(loY,l);hiY=Math.max(hiY,l);}
   const lower=Math.max(loR-r,loG-g,loB-b),upper=Math.min(hiR-r,hiG-g,hiB-b),n=Math.max(.001,o.lumaNoise+o.chromaNoise*.25),structure=smooth(n*2.5,n*6,hiY-loY),raw=((d[i]-r)+(d[i+1]-g)+(d[i+2]-b))/3,delta=clamp(raw,lower,upper)*structure;
   d[i]=r;d[i+1]=g;d[i+2]=b;put(d,i,r,g,b,clamp((r+delta)/255),clamp((g+delta)/255),clamp((b+delta)/255),allowed,debug);
  }
 }
 function apply(image,options,{amount=1,area=null,debug=null,reference=null}={}){
  amount=Number(amount);if(!options||!Number.isFinite(amount)||amount<=0)return image;const o=validate(options),W=image?.width,H=image?.height,d=image?.data;
  if(!Number.isInteger(W)||!Number.isInteger(H)||W<1||H<1||!d||d.length!==W*H*4)fail();if(!(o.strength>0&&o.confidence>0)||W<4||H<4)return image;
  amount=clamp(amount);const stats=startDebug(debug,W,H,o.stage);if(o.stage==='noise')noise(image,o,amount,area,stats);else if(o.stage==='veil'){const level=o.floor>0?veilLevel(image,reference):0;veil(image,o,amount,area,stats,reference);if(level>0)floor(image,o.floor*level,amount,area,stats);}else detail(image,o,amount,area,stats);return image;
 }
 return{VERSION:2,validate,apply,clearCache(){veilCache=null;}};
});
