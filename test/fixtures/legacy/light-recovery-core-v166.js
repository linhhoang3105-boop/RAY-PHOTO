/* Versioned photographic light recovery. Masks grant coverage; they never define the lamp. */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./adjust-scope-core.js'):root.RayAdjustScope,()=>typeof module==='object'&&module.exports?require('./light-recovery-restoration.js'):root.RayLightRecoveryRestoration,()=>typeof module==='object'&&module.exports?require('./tone-core.js'):root.RayTone,()=>typeof module==='object'&&module.exports?require('./skin-tone-core.js'):root.RaySkinToneCore);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.RayLightRecovery=api;
})(typeof globalThis!=='undefined'?globalThis:this,(Scope,getRestoration,getTone,getSkin)=>{
 'use strict';
 const defaults={rayRecovery:null,rayRecoveryAmount:1,rayRecoveryBrightness:0};
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const fail=()=>{throw new Error('Thông số cứu sáng v2 không hợp lệ.');};
 const plain=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return false;const p=Object.getPrototypeOf(v);return p===null||Object.getPrototypeOf(p)===null&&typeof p.constructor==='function'&&p.constructor.name==='Object';};
 function keys(v,list){if(!plain(v))fail();for(const [k,d]of Object.entries(Object.getOwnPropertyDescriptors(v)))if(!list.includes(k)||d.get||d.set)fail();}
 function number(v,a,b){if(typeof v!=='number'||!Number.isFinite(v)||v<a||v>b)fail();return v;}
 const coordinate=['adjustRegionX','adjustRegionY'],radius=['adjustRegionRX','adjustRegionRY'];
 const scopeKeys=['adjustRegion','adjustRegionShape',...coordinate,...radius,'adjustRegionAngle','adjustRegionFeather','adjustRegionThickness','adjustRegionCurve','adjustRegionStrokes','adjustRegionStack'];
 function scope(value,budget,stack=false){
  keys(value,scopeKeys);if(!['in',...(stack?['out']:[])].includes(value.adjustRegion))fail();
  const shape=value.adjustRegionShape||'ellipse';if(!['ellipse','rect','beam','curve','line','freehand'].includes(shape))fail();
  const out={adjustRegion:value.adjustRegion,adjustRegionShape:shape};
  for(const key of coordinate)if(value[key]!==undefined)out[key]=number(value[key],-4,5);
  for(const key of radius)if(value[key]!==undefined)out[key]=number(value[key],.001,16);
  for(const [key,a,b]of [['adjustRegionAngle',-180,180],['adjustRegionFeather',0,1],['adjustRegionThickness',.000001,8],['adjustRegionCurve',-1,1]])if(value[key]!==undefined)out[key]=number(value[key],a,b);
  if(value.adjustRegionStrokes!==undefined){
   if(!Array.isArray(value.adjustRegionStrokes)||value.adjustRegionStrokes.length>256)fail();
   out.adjustRegionStrokes=Array.from(value.adjustRegionStrokes,stroke=>{
    keys(stroke,['mode','size','points','open']);if(!['paint','erase','lasso'].includes(stroke.mode)||!Array.isArray(stroke.points)||!stroke.points.length||stroke.points.length>2048)fail();
    budget.points+=stroke.points.length;if(budget.points>20000)fail();
    const result={mode:stroke.mode,size:number(stroke.size,.000001,4),points:Array.from(stroke.points,p=>{if(!Array.isArray(p)||p.length!==2)fail();return[number(p[0],-16,17),number(p[1],-16,17)];})};
    if(stroke.open!==undefined){if(typeof stroke.open!=='boolean'||stroke.mode!=='lasso')fail();result.open=stroke.open;}return result;
   });
  }
  if(shape==='freehand'&&!out.adjustRegionStrokes?.length)fail();
  if(value.adjustRegionStack!==undefined){if(stack||!Array.isArray(value.adjustRegionStack)||value.adjustRegionStack.length>16)fail();out.adjustRegionStack=Array.from(value.adjustRegionStack,s=>scope(s,budget,true));}
  return out;
 }
 function validate(value){
  keys(value,['version','stage','field','people','sceneEV','flashEV','maxEV','mode','warmth','brightnessEV','restoration','guidanceKey','material','ambientEV','skinTone','faceLight']);
  if(value.version!==2||!['light','noise','veil','detail'].includes(value.stage)||!Array.isArray(value.people)||value.people.length>10)fail();
  keys(value.field,['cx','cy','rx','ry','angle','softness']);
  const f=value.field,field={cx:number(f.cx,0,1),cy:number(f.cy,0,1),rx:number(f.rx,.01,2),ry:number(f.ry,.01,2),angle:number(f.angle??0,-180,180),softness:number(f.softness??.75,0,1)},ids=new Set(),budget={points:0};
  const people=Array.from(value.people,p=>{
   keys(p,['id','permission','skinRegion','hairRegion','ev','confidence','noise','balance']);
   if(typeof p.id!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$/.test(p.id)||ids.has(p.id))fail();ids.add(p.id);
   const person={id:p.id,permission:scope(p.permission,budget),ev:number(p.ev,0,4),confidence:number(p.confidence,0,1),noise:number(p.noise,0,1)};
   for(const key of ['skinRegion','hairRegion'])if(p[key]!==undefined)person[key]=scope(p[key],budget);
   if(p.balance!==undefined){keys(p.balance,['color','amount']);if(typeof p.balance.color!=='string'||!/^#[0-9a-f]{6}$/i.test(p.balance.color))fail();person.balance={color:p.balance.color.toLowerCase(),amount:number(p.balance.amount,0,.3)};}
   return person;
  });
  const mode=value.mode??'natural';if(!['natural','hard','soft'].includes(mode))fail();
  const out={version:2,stage:value.stage,field,people,sceneEV:number(value.sceneEV??0,-.7,.7),flashEV:number(value.flashEV??0,0,3),maxEV:number(value.maxEV??2,0,4),mode,warmth:number(value.warmth??0,-1,1),brightnessEV:number(value.brightnessEV??.7,0,.7)};
  if(value.guidanceKey!==undefined){if(typeof value.guidanceKey!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(value.guidanceKey))fail();out.guidanceKey=value.guidanceKey;}
  // 'smooth': material evidence is read from region chroma (v159). Absent = the
  // original per-pixel evidence, so a saved recipe renders exactly as before.
  // 'region' (v161): as 'smooth', but the lamp's spread respects the measured skin
  // region, so a dark hat, hair or coat next to the face keeps its own dark response.
  if(value.material!==undefined){if(value.material!=='smooth'&&value.material!=='region')fail();out.material=value.material;}
  // Flash exposure compensation (v159): the ambient exposure is lowered for the
  // whole frame, independent of any silhouette; the lamp then lights the subject.
  if(value.ambientEV!==undefined){out.ambientEV=number(value.ambientEV,-2,0);if(value.stage!=='light'&&out.ambientEV)fail();}
  // Skin tone under light (v163): lit skin shows skin colour instead of the shadow's washed-out grey-mauve.
  // Absent = as before, so a saved recipe renders exactly as it did.
  if(value.skinTone!==undefined){if(value.skinTone!==1||value.stage!=='light')fail();out.skinTone=1;}
  // Face light (v165): inside the skin the AI segmented, the lamp trusts it is skin even when deep shadow has washed its
  // colour out to the grey of hair (colour alone gave a dark backlit face ~28% of the light). Hair, caps and dark coats
  // outside that skin keep the colour test, so they stay black. Absent = as before.
  if(value.faceLight!==undefined){out.faceLight=number(value.faceLight,0,1);if(value.stage!=='light'||value.material!=='region')fail();}
  if(value.stage==='light'){if(value.restoration!==undefined)fail();}
  else{const helper=getRestoration();if(typeof helper?.validate!=='function')throw new Error('Chưa tải công cụ phục hồi ảnh.');out.restoration=helper.validate(value.restoration);if(out.restoration.stage!==value.stage)fail();}
  return out;
 }
 function field(f,u,v,aspect=1){
  const ratio=Number.isFinite(aspect)&&aspect>0?aspect:1,a=(f.angle||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),dx=(u-f.cx)*ratio,dy=v-f.cy;
  const x=(dx*c+dy*s)/(f.rx*ratio),y=(-dx*s+dy*c)/f.ry,sigma=.35+.55*clamp(f.softness??.75);
  return Math.exp(-.5*(x*x+y*y)/(sigma*sigma));
 }
 const LINEAR=new Float64Array(256);for(let i=0;i<256;i++){const s=i/255;LINEAR[i]=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}
 const gamma=v=>v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055;
 // A source-dependent shoulder has exact identity at EV=0 and preserves RGB ratios.
 function exposureScale(peak,ev){
  if(Math.abs(ev)<1e-12)return 1;
  const gain=2**ev,cap=peak>=.999999?1:.985,knee=Math.max(.72,peak),raw=peak*gain;
  let scale=gain;
  if(ev>0&&raw>knee){const room=Math.max(0,cap-knee),shown=room>0?knee+room*(-Math.expm1(-(raw-knee)/room)):peak;scale=peak>0?Math.max(peak,shown)/peak:1;}
  return scale;
 }
 // Lower ambient exposure, fading out over the brightest tones so a sun or
 // specular highlight keeps its white core instead of turning grey.
 function ambientScale(peak,ev){return ev?2**(ev*(1-smooth(.45,1,peak))):1;}
 function expose(rgb,ev,ambient=0){const peak=Math.max(...rgb),scale=exposureScale(peak,ev)*ambientScale(peak,ambient);return rgb.map(v=>clamp(v*scale));}
 const active=p=>!!p?.rayRecovery&&p.rayRecovery.version===2&&Number(p.rayRecoveryAmount??1)>0;
 let prepared=null,sourceToken=null,geometryToken='';const references=[];
 function fingerprint(data){const input=data.byteOffset%4===0?new Uint32Array(data.buffer,data.byteOffset,data.length/4):data;let a=0x811c9dc5|0,b=0x9e3779b9|0;for(let i=0;i<input.length;i++){const v=input[i];a=Math.imul(a^v,16777619);b=Math.imul(((b<<5)|(b>>>27))^v,0x85ebca6b);}return(a>>>0).toString(36)+'.'+(b>>>0).toString(36);}
 function sampling(params,W,H){
  const scale=Math.min(1,512/Math.max(W,H)),w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale)),raw=Scope.weight(params,w,h);
  const at=(x,y)=>raw((x+.5)*w/W-.5,(y+.5)*h/H-.5);
  if(raw.bounds){const b=raw.bounds;at.bounds={x0:Math.floor(b.x0*W/w)-1,y0:Math.floor(b.y0*H/h)-1,x1:Math.ceil((b.x1+1)*W/w),y1:Math.ceil((b.y1+1)*H/h)};}
  return at;
 }
 // Semantic regions supply a measured material prototype, not a per-pixel EV stencil.
 // The same observed color therefore has the same response across a missing skin/neck mask.
 function prototype(data,W,H,person,mask){
  if(!mask)return null;const step=Math.max(1,Math.ceil(Math.sqrt(W*H/4096))),histogram=new Float64Array(256),samples=[];let n=0,total=0;
  for(let y=step>>1;y<H;y+=step)for(let x=step>>1;x<W;x+=step){
   const i=(y*W+x)*4,a=person(x,y)*mask(x,y)*data[i+3]/255;if(a<.6)continue;
   const luma=data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722,bin=Math.round(luma);samples.push({i,a,luma,bin});histogram[bin]+=a;n+=a;total+=(data[i]+data[i+1]+data[i+2])*a;
  }
  if(n<3||total/n<8)return null;
  const percentile=q=>{let sum=0;for(let i=0;i<256;i++){sum+=histogram[i];if(sum>=n*q)return i;}return 255;},lo=percentile(.1),hi=percentile(.9);
  let r=0,g=0,b=0,weight=0,luma=0,linearLuma=0,chroma=0;
  for(const sample of samples){if(sample.bin<lo||sample.bin>hi)continue;const {i,a}=sample,R=data[i],G=data[i+1],B=data[i+2],sum=R+G+B;if(sum<8)continue;
   // Average chromaticity rather than brightness-weighted RGB: exposure does
   // not erase the material evidence. Trim the darkest/brightest deciles.
   r+=R/sum*a;g+=G/sum*a;b+=B/sum*a;weight+=a;luma+=sample.luma/255*a;linearLuma+=(LINEAR[R]*.2126+LINEAR[G]*.7152+LINEAR[B]*.0722)*a;chroma+=(Math.max(R,G,B)-Math.min(R,G,B))/255*a;
  }
  if(weight<2)return null;r/=weight;g/=weight;b/=weight;
  return{r,g,b,chroma:chroma/weight,relativeChroma:(Math.max(r,g,b)-Math.min(r,g,b))/Math.max(.001,r,g,b),luma:luma/weight,linearLuma:linearLuma/weight,lumaSpread:(hi-lo)/255};
 }
 function imageGuide(data,W,H){
  const scale=Math.min(1,512/Math.max(W,H)),width=Math.max(1,Math.round(W*scale)),height=Math.max(1,Math.round(H*scale)),rgb=new Float32Array(width*height*3),count=new Uint32Array(width*height),X=new Int32Array(W);
  for(let x=0;x<W;x++)X[x]=Math.min(width-1,Math.floor(x*width/W));
  for(let y=0;y<H;y++){const row=Math.min(height-1,Math.floor(y*height/H))*width;for(let x=0;x<W;x++){const i=(y*W+x)*4;if(!data[i+3])continue;const k=row+X[x],q=k*3;rgb[q]+=data[i]/255;rgb[q+1]+=data[i+1]/255;rgb[q+2]+=data[i+2]/255;count[k]++;}}
  for(let k=0;k<count.length;k++)if(count[k])for(let c=0;c<3;c++)rgb[k*3+c]/=count[k];
  return{width,height,rgb,count};
 }
 // JPEG keeps dark chroma as flat 16 px blocks and dark luminance as one- or
 // two-level steps. A narrow per-pixel skin/hair/black-fabric test would light
 // each block differently, so material evidence is regional: chroma and
 // luminance averaged over a block-sized window that does not cross real
 // luminance edges. The rendered pixel still comes from the source.
 const RANGE=new Float32Array(1024);for(let i=0;i<1024;i++)RANGE[i]=Math.exp(-i/64/.15);
 const regional=material=>material==='smooth'||material==='region';
 function materialGuide(data,w,h){
  const n=w*h,r=Math.max(2,Math.min(8,Math.round(Math.max(w,h)*.012))),logY=new Float32Array(n),cr=new Float32Array(n),cg=new Float32Array(n),weight=new Float32Array(n),out=new Uint8ClampedArray(n*4);
  for(let k=0;k<n;k++){const i=k*4,R=data[i],G=data[i+1],B=data[i+2],sum=R+G+B;logY[k]=Math.log2((R*.2126+G*.7152+B*.0722)/255+.01);weight[k]=data[i+3]?Math.min(1,sum/60)+.02:0;if(sum){cr[k]=R/sum;cg[k]=G/sum;}else{cr[k]=cg[k]=1/3;}}
  const spatial=new Float32Array((2*r+1)*(2*r+1));for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)spatial[(y+r)*(2*r+1)+x+r]=Math.exp(-(x*x+y*y)/(2*(r*.6)**2));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=y*w+x,i=k*4;out[i+3]=data[i+3];if(!data[i+3])continue;const centre=logY[k];let sr=0,sg=0,sy=0,sw=0;
   for(let yy=Math.max(0,y-r);yy<=Math.min(h-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(w-1,x+r);xx++){const q=yy*w+xx,d=logY[q]-centre,wt=weight[q]*spatial[(yy-y+r)*(2*r+1)+xx-x+r]*RANGE[Math.min(1023,Math.round(d*d*64))];sr+=cr[q]*wt;sg+=cg[q]*wt;sy+=logY[q]*wt;sw+=wt;}
   const R=data[i],G=data[i+1],B=data[i+2];if(sw<1e-9){out[i]=R;out[i+1]=G;out[i+2]=B;continue;}
   const r0=sr/sw,g0=sg/sw,b0=Math.max(0,1-r0-g0),y0=Math.max(0,(2**(sy/sw)-.01)*255),unit=r0*.2126+g0*.7152+b0*.0722,k2=unit>1e-9?y0/unit:0;
   out[i]=Math.round(r0*k2);out[i+1]=Math.round(g0*k2);out[i+2]=Math.round(b0*k2);
  }
  return out;
 }
 function referenceFor(plan,image){
  if(!plan.guidanceKey)return null;
  const key=plan.guidanceKey+(plan.material?':'+plan.material:''),index=references.findIndex(r=>r.key===key);
  if(index>=0){const [entry]=references.splice(index,1);references.push(entry);return entry;}
  const entry=buildReference(plan,image,key);references.push(entry);while(references.length>3)references.shift();return entry;
 }
 function buildReference(plan,image,key){
  let width=image.width,height=image.height,data;
  if(Math.max(width,height)<=512)data=new Uint8ClampedArray(image.data);
  else{const guide=imageGuide(image.data,width,height);width=guide.width;height=guide.height;data=new Uint8ClampedArray(width*height*4);for(let i=0;i<width*height;i++){for(let c=0;c<3;c++)data[i*4+c]=Math.round(guide.rgb[i*3+c]*255);data[i*4+3]=guide.count[i]?255:0;}}
  return{key,width,height,data,material:regional(plan.material)?materialGuide(data,width,height):null};
 }
 function referenceSampler(reference,W,H){
  const w=reference.width,h=reference.height,data=reference.data,A=new Int32Array(W),B=new Int32Array(W),F=new Float64Array(W);
  for(let x=0;x<W;x++){const u=clamp((x+.5)*w/W-.5,0,w-1);A[x]=Math.floor(u);B[x]=Math.min(w-1,A[x]+1);F[x]=u-A[x];}
  let previous=-1,top=0,bottom=0,fy=0;
  return(x,y,out)=>{if(y!==previous){const v=clamp((y+.5)*h/H-.5,0,h-1);top=Math.floor(v)*w;bottom=Math.min(h-1,Math.floor(v)+1)*w;fy=v-Math.floor(v);previous=y;}const a=(top+A[x])*4,b=(top+B[x])*4,c=(bottom+A[x])*4,d=(bottom+B[x])*4,fx=F[x];for(let k=0;k<3;k++)out[k]=(data[a+k]*(1-fx)+data[b+k]*fx)*(1-fy)+(data[c+k]*(1-fx)+data[d+k]*fx)*fy;return out;};
 }
 function guideColor(guide,x,y,average=false){
  const {width:W,height:H,rgb}=guide,ix=clamp(Math.round(x),0,W-1),iy=clamp(Math.round(y),0,H-1),i=(iy*W+ix)*3;
  if(!average)return[rgb[i],rgb[i+1],rgb[i+2]];
  let r=rgb[i]*2,g=rgb[i+1]*2,b=rgb[i+2]*2,n=2;
  for(const [xx,yy]of [[ix-1,iy],[ix+1,iy],[ix,iy-1],[ix,iy+1]])if(xx>=0&&xx<W&&yy>=0&&yy<H){const k=(yy*W+xx)*3;r+=rgb[k];g+=rgb[k+1];b+=rgb[k+2];n++;}
  return[r/n,g/n,b/n];
 }
 function gridSampler(data,w,h,W,H,bounds){
  const at=(x,y)=>{const u=clamp((x+.5)*w/W-.5,0,w-1),v=clamp((y+.5)*h/H-.5,0,h-1),x0=Math.floor(u),y0=Math.floor(v),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),fx=u-x0,fy=v-y0;return(data[y0*w+x0]*(1-fx)+data[y0*w+x1]*fx)*(1-fy)+(data[y1*w+x0]*(1-fx)+data[y1*w+x1]*fx)*fy;};
  at.bounds=bounds;return at;
 }
 // Only the uncertain transition is guided. Foreground/background color evidence may
 // move that transition inside its bounded band; it never changes the lamp or blurs RGB.
 function refinePermission(at,guide,W,H,confidence){
  if(confidence<.6)return at;
  const w=guide.width,h=guide.height,raw=new Float32Array(w*h),sample=(x,y)=>raw[clamp(Math.round(y),0,h-1)*w+clamp(Math.round(x),0,w-1)],box=at.bounds||{x0:0,y0:0,x1:W-1,y1:H-1};
  const left=Math.max(0,Math.floor(box.x0*w/W)-1),right=Math.min(w-1,Math.ceil((box.x1+1)*w/W)),top=Math.max(0,Math.floor(box.y0*h/H)-1),bottom=Math.min(h-1,Math.ceil((box.y1+1)*h/H));
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)raw[y*w+x]=clamp(at((x+.5)*W/w-.5,(y+.5)*H/h-.5));
  const radius=clamp(Math.round(Math.min((box.x1-box.x0+1)*w/W,(box.y1-box.y0+1)*h/H)*.06),3,8),out=raw.slice();let changed=false;
  for(let y=Math.max(0,top-radius);y<=Math.min(h-1,bottom+radius);y++)for(let x=Math.max(0,left-radius);x<=Math.min(w-1,right+radius);x++){
   const gx=sample(x+radius,y)-sample(x-radius,y),gy=sample(x,y+radius)-sample(x,y-radius),length=Math.hypot(gx,gy);if(length<.04)continue;
   const nx=gx/length,ny=gy/length;let reach=radius+2;
   // Corners can require a longer normal ray to reach an uncontaminated core.
   // Extend the evidence lookup, never the refinement band or the lamp.
   while(reach<radius*3+3&&(sample(x+nx*reach,y+ny*reach)<.85||sample(x-nx*reach,y-ny*reach)>.15))reach++;
   let fx=x+nx*reach,fy=y+ny*reach,bx=x-nx*reach,by=y-ny*reach;
   if(sample(bx,by)>.15)continue;
   let foreground=sample(fx,fy)>=.85?guideColor(guide,fx,fy,true):null,background=guideColor(guide,bx,by,true);
   const distance=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
   if(!foreground||distance(foreground,background)<.025){
    // At a contour corner its normal may reach a mask core that is still mixed
    // with the photographed background. Look within a bounded inward cone.
    const q=Math.SQRT1_2,directions=[[nx,ny],[(nx-ny)*q,(ny+nx)*q],[(nx+ny)*q,(ny-nx)*q]],fg=[],bg=[{color:background,x:bx,y:by}];
    for(const [vx,vy]of directions)for(const r of [reach,reach*1.5]){
     const ax=x+vx*r,ay=y+vy*r,ox=x-vx*r,oy=y-vy*r;
     if(sample(ax,ay)>=.85)fg.push({color:guideColor(guide,ax,ay,true),x:ax,y:ay});
     if(sample(ox,oy)<=.15)bg.push({color:guideColor(guide,ox,oy,true),x:ox,y:oy});
    }
    let best=foreground?distance(foreground,background):0;for(const f of fg)for(const b of bg){const separation=distance(f.color,b.color);if(separation>best){best=separation;foreground=f.color;background=b.color;fx=f.x;fy=f.y;bx=b.x;by=b.y;}}
   }
   if(!foreground)continue;
   const pixel=guideColor(guide,x,y),dr=foreground[0]-background[0],dg=foreground[1]-background[1],db=foreground[2]-background[2],separation=dr*dr+dg*dg+db*db;
   if(separation<.0012)continue;
   const estimate=clamp(((pixel[0]-background[0])*dr+(pixel[1]-background[1])*dg+(pixel[2]-background[2])*db)/separation),residual=(pixel[0]-background[0]-estimate*dr)**2+(pixel[1]-background[1]-estimate*dg)**2+(pixel[2]-background[2]-estimate*db)**2;
   let totalGradient=0,maxGradient=0,previous=guideColor(guide,bx,by);const steps=Math.max(1,Math.ceil(Math.hypot(fx-bx,fy-by)));
   for(let k=1;k<=steps;k++){const t=k/steps,next=guideColor(guide,bx+(fx-bx)*t,by+(fy-by)*t),gradient=Math.hypot(next[0]-previous[0],next[1]-previous[1],next[2]-previous[2]);totalGradient+=gradient;maxGradient=Math.max(maxGradient,gradient);previous=next;}
   // A clear match to an independently observed endpoint remains useful on a
   // genuinely soft optical edge; a sharp-edge score alone would leave a rim.
   const endpoint=(1-smooth(.01,.05,Math.min(estimate,1-estimate)))*smooth(.02,.08,separation),edge=Math.max(endpoint,smooth(.12,.32,maxGradient/Math.max(.0001,totalGradient)));
   const trust=smooth(.0012,.025,separation)*(1-smooth(.003,.025,residual))*edge*smooth(.55,.85,confidence);
   // Image evidence may remove contaminated background from a permission, but
   // cannot grant new permission. Warm textured sea/flare beside dark hair can
   // resemble a mixed foreground sample and otherwise gain a false flash rim.
   if(trust<.05)continue;const index=y*w+x,next=Math.min(raw[index],raw[index]+(estimate-raw[index])*trust);if(Math.abs(next-raw[index])>.0001){out[index]=next;changed=true;}
  }
  if(!changed)return at;
  const refined=gridSampler(out,w,h,W,H,box),limited=(x,y)=>Math.min(at(x,y),refined(x,y));limited.bounds=at.bounds;return limited;
 }
 // v159 ('smooth'): a flash lights the whole person, not single JPEG blocks.
 // The material response (skin, hair, black fabric, noise) is measured on the
 // regional guide and averaged inside the person with a Gaussian about half a
 // face wide; background (zero permission) never dilutes it. The map is then
 // rescaled so that on the measured skin it equals skin's own response, keeping
 // the planned EV for the face. Eyes and brows get the same gain as the
 // skin around them, so features keep their contrast, quantization steps never
 // become terraces, and no glow spreads from the face onto a dark hat.
 // v161 ('region'): skin and the person's other materials are averaged separately.
 // The skin average fills the measured skin region (closed over eyes and brows,
 // softly widened); elsewhere the lamp follows the other materials' own response,
 // with skin colour trusted less, over a narrower window. Half of the 'smooth'
 // map is kept so light still falls off naturally from face to hair. A black cap
 // the sun rims to skin luminance therefore stays dark instead of turning to grey
 // fog with a dark ring at its outline. Without a skin region it equals 'smooth'.
 const OTHER_SKIN=.35,MIX=.5;
 function lightMap(person,at,skin,material,w,h,split=false,faceLight=0){
  const n=w*h,value=new Float32Array(n),weight=new Float32Array(n),sigma=Math.max(1.5,Math.max(w,h)*.03),r=Math.ceil(sigma*3),kernel=new Float32Array(2*r+1),inside=[],prior=split&&skin?new Float32Array(n):null,other=prior?new Float32Array(n):null;
  for(let k=-r;k<=r;k++)kernel[k+r]=Math.exp(-k*k/(2*sigma*sigma));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,a=clamp(at(x,y));if(!a)continue;const i=k*4,R=material[i],G=material[i+1],B=material[i+2],luma=(R*.2126+G*.7152+B*.0722)/255;
   const dark=.08+.92*smooth(.025,.30,luma),snr=1+(person.noise/Math.max(.025,luma)*3)**2,colour=materialResponse(person,R,G,B,luma,dark),response=(faceLight&&skin?Math.max(colour,faceLight*clamp(skin(x,y))):colour)/snr;value[k]=a*response;weight[k]=a;
   // Outside the measured skin, deep shadow makes black fabric and skin share a colour: trust that colour less.
   if(prior){prior[k]=clamp(skin(x,y));other[k]=a*materialResponse(person,R,G,B,luma,dark,OTHER_SKIN)/snr;}if(skin&&a>.5&&clamp(skin(x,y))>.5)inside.push(k);}
  const blur=(src,kernel=KERNEL,r=R)=>{const tmp=new Float32Array(n),out=new Float32Array(n);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let k=Math.max(-r,-x);k<=Math.min(r,w-1-x);k++)s+=src[y*w+x+k]*kernel[k+r];tmp[y*w+x]=s;}
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let k=Math.max(-r,-y);k<=Math.min(r,h-1-y);k++)s+=tmp[(y+k)*w+x]*kernel[k+r];out[y*w+x]=s;}return out;},KERNEL=kernel,R=r;
  const out=new Float32Array(n);
  if(prior){
   const vs=new Float32Array(n),ws=new Float32Array(n),vo=new Float32Array(n),wo=new Float32Array(n);for(let k=0;k<n;k++){const s=prior[k];vs[k]=value[k]*s;ws[k]=weight[k]*s;vo[k]=other[k]*(1-s);wo[k]=weight[k]*(1-s);}
   const narrow=Math.max(1,sigma*.35),nr=Math.ceil(narrow*3),small=new Float32Array(2*nr+1);for(let k=-nr;k<=nr;k++)small[k+nr]=Math.exp(-k*k/(2*narrow*narrow));
   const sn=blur(vs),sd=blur(ws),on=blur(vo,small,nr),od=blur(wo,small,nr);
   // The measured skin edge is coarse and has holes at eyes and brows: a closed, soft
   // band keeps the whole face lit and lets light fall off so a face never reads as a pasted mask.
   const soft=blur(prior,small,nr),norm=blur(new Float32Array(n).fill(1),small,nr);
   const num=blur(value),den=blur(weight);
   for(let k=0;k<n;k++){const s=Math.max(prior[k],clamp(2*soft[k]/norm[k])),skinLight=sd[k]>1e-4?sn[k]/sd[k]:0,otherLight=od[k]>1e-4?on[k]/od[k]:skinLight,broad=den[k]>1e-4?num[k]/den[k]:0;out[k]=MIX*(s*skinLight+(1-s)*otherLight)+(1-MIX)*broad;}
  }else{const num=blur(value),den=blur(weight);for(let k=0;k<n;k++)out[k]=den[k]>1e-4?num[k]/den[k]:0;}
  let own=0,spread=0;for(const k of inside){own+=value[k]/weight[k];spread+=out[k];}
  const scale=spread>1e-6?clamp(own/spread,1,2):1;if(scale>1)for(let k=0;k<n;k++)out[k]=Math.min(1,out[k]*scale);return out;
 }
 function prepareRaw(plan,data,W,H,material=null){
  const geometry=JSON.stringify(plan.people.map(p=>[p.permission,p.skinRegion,p.hairRegion,p.confidence,material?p.noise:0])),key=W+':'+H+':'+geometry+':'+fingerprint(data)+(material?':material'+(plan.material==='region'?':region':''):'')+(plan.faceLight?':face'+plan.faceLight:''),evidence=material||data;
  if(prepared?.key===key)return prepared.people.map((saved,i)=>({...plan.people[i],...saved}));
  const guide=plan.people.length?imageGuide(data,W,H):null,people=plan.people.map(p=>{
   const at=refinePermission(sampling(p.permission,W,H),guide,W,H,p.confidence),skin=p.skinRegion?sampling(p.skinRegion,W,H):null,hair=p.hairRegion?sampling(p.hairRegion,W,H):null,skinColor=prototype(evidence,W,H,at,skin),hairColor=prototype(evidence,W,H,at,hair);
   return{at,skinColor,hairColor,light:material?lightMap({...p,skinColor,hairColor},at,skin,material,W,H,plan.material==='region',plan.material==='region'?plan.faceLight||0:0):null};
  });prepared={key,people};return people.map((saved,i)=>({...plan.people[i],...saved}));
 }
 function prepare(plan,data,W,H,reference=null){
  if(!reference){const people=prepareRaw(plan,data,W,H);if(Math.max(W,H)<=512)return people;return people.map(p=>{const raw=p.at,permission=Scope.weight(p.permission,W,H),at=(x,y)=>Math.min(permission(x,y),raw(x,y));at.bounds=permission.bounds;return{...p,at};});}
  const w=reference.width,h=reference.height,people=prepareRaw(plan,reference.data,w,h,reference.material).map(p=>p.light?{...p,light:gridSampler(p.light,w,h,W,H,null)}:p);
  if(W===w&&H===h)return people;
  return people.map(p=>{const raw=p.at,permission=Scope.weight(p.permission,W,H),at=(x,y)=>Math.min(permission(x,y),raw((x+.5)*w/W-.5,(y+.5)*h/H-.5));at.bounds=permission.bounds;return{...p,at};});
 }
 function similarity(r,g,b,color){return color?Math.exp(-((r-color.r)**2+(g-color.g)**2+(b-color.b)**2)/.004):0;}
 function linearSample(v){const x=clamp(v,0,255),i=Math.min(254,Math.floor(x));return LINEAR[i]+(LINEAR[i+1]-LINEAR[i])*(x-i);}
 function materialLuminance(r,g,b){return linearSample(r)*.2126+linearSample(g)*.7152+linearSample(b)*.0722;}
 function intensityLikelihood(luma,color){if(!color)return 0;const delta=Math.log2((luma+.00008)/(color.linearLuma+.00008)),spread=1.2+.6*smooth(.03,.20,color.lumaSpread);return Math.exp(-.5*(delta/spread)**2);}
 // A lamp lights the subject's own materials. Inside a soft permission edge, a
 // pixel far brighter than the person's measured skin/hair is background or a
 // rim the sun already lights (sea glint, lit hair): it receives no flash.
 // v159: in the uncertain edge band a pixel mixes the person with background.
 // Only the person's share of its light may be lit: where the pixel is far
 // brighter than the person's own materials (mist, sky, sea behind hair), that
 // share is small, so a held-down ambient cannot leave a bright outline.
 function lightShare(person,a,r,g,b){
  if(a>=1||!a)return a;const ref=Math.max(person.skinColor?.linearLuma||0,person.hairColor?.linearLuma||0);if(!(ref>0))return a;
  return Math.min(a,a*2*ref/Math.max(1e-6,materialLuminance(r,g,b)));
 }
 function brightGate(person,r,g,b){
  const ref=Math.max(person.skinColor?.linearLuma||0,person.hairColor?.linearLuma||0);if(!(ref>0))return 1;
  return 1-smooth(1.5,3,Math.log2((materialLuminance(r,g,b)+.0005)/(ref+.0005)));
 }
 function materialResponse(person,r,g,b,luma,dark,skinTrust=1){
  const sum=r+g+b,cr=sum?r/sum:1/3,cg=sum?g/sum:1/3,cb=sum?b/sum:1/3;
  const observed=person.skinColor||person.hairColor?materialLuminance(r,g,b):0,skinColor=person.skinColor,hairColor=person.hairColor;
  // A reliable low-exposure skin sample must not be treated as neutral fabric
  // merely because its absolute RGB channel difference is small. Its observed
  // relative color and luminance also stop a much darker coat matching skin.
  const skin=skinColor?skinTrust*similarity(cr,cg,cb,skinColor)*intensityLikelihood(observed,skinColor)*(.35+.65*smooth(.03,.20,skinColor.relativeChroma))*smooth(.008,.035,skinColor.luma):0;
  const different=!skinColor||!hairColor||Math.hypot(skinColor.r-hairColor.r,skinColor.g-hairColor.g,skinColor.b-hairColor.b)>.04||Math.abs(Math.log2((skinColor.linearLuma+.00008)/(hairColor.linearLuma+.00008)))>1.2;
  const hair=different?similarity(cr,cg,cb,hairColor)*intensityLikelihood(observed,hairColor)*(1-smooth(.12,.32,luma))*(1-skin):0,chroma=(Math.max(r,g,b)-Math.min(r,g,b))/255;
  const blackNeutral=(1-smooth(.12,.28,luma))*(1-smooth(.025,.10,chroma));
  return clamp(dark+skin*(1-dark)*.80)*(1-hair*.70)*(1-.94*blackNeutral*(1-.98*skin));
 }
 // Reuse RAY's native per-channel exposure curves. Tables are 3 KiB/person,
 // and are only built for an explicitly versioned, bounded colour balance.
 function balanceTables(person){
  if(!(person.balance?.amount>0)||!person.skinColor)return null;
  const tone=getTone();if(typeof tone?.exposureLUT!=='function')throw new Error('Chưa tải công cụ màu ánh sáng RAY.');
  return[1,3,5].map(offset=>tone.exposureLUT((parseInt(person.balance.color.slice(offset,offset+2),16)/255-.5)*2*person.balance.amount));
 }
 function debugMaps(debug,W,H){if(!debug)return null;for(const key of ['field','coverage','effectiveEV','budgetEV','material','protection'])debug[key]=new Float32Array(W*H);return debug;}
 function restore(image,plan,{amount,area,debug,reference}){
  const helper=getRestoration();if(typeof helper?.apply!=='function')throw new Error('Chưa tải công cụ phục hồi ảnh.');
  const W=image.width,H=image.height,kind=plan.restoration.scope,people=kind==='people'?prepare(plan,image.data,W,H,reference):null;
  const f=plan.field,angle=f.angle*Math.PI/180,cs=Math.cos(angle),sn=Math.sin(angle),aspect=W/H,sigma=.35+.55*f.softness,power=-.5/(sigma*sigma);
  const coverage=(x,y)=>{
   const user=area?clamp(Number(area(x,y))||0):1;if(!user)return 0;
   if(kind==='scene')return user;
   if(kind==='people'){let sum=0;for(const p of people){const b=p.at.bounds;if(!b||x>=b.x0&&x<=b.x1&&y>=b.y0&&y<=b.y1)sum+=clamp(p.at(x,y));}return user*Math.min(1,sum);}
   const dx=((x+.5)/W-f.cx)*aspect,dy=(y+.5)/H-f.cy,u=(dx*cs+dy*sn)/(f.rx*aspect),v=(-dx*sn+dy*cs)/f.ry;return user*Math.exp((u*u+v*v)*power);
  };
  // Restoration owns the linear delta composite, just as the light pass does.
  // Passing one effective permission avoids a second alpha blend by this engine.
  return helper.apply(image,plan.restoration,{amount,area:coverage,debug,reference});
 }
 function apply(image,descriptor,{amount=1,brightness=0,area=null,debug=null,draft=false}={}){
  amount=clamp(Number(amount)||0);brightness=clamp(Number(brightness)||0,-1,1);
  if(!descriptor||!amount)return image;
  const plan=validate(descriptor),W=image?.width,H=image?.height,d=image?.data;
  if(!Number.isInteger(W)||!Number.isInteger(H)||W<1||H<1||!d||d.length!==W*H*4)fail();
  if(!Scope?.weight)throw new Error('Chưa tải công cụ vùng cứu sáng.');
  // The first active pass freezes a small pre-processing guide for the whole group.
  // Smoothed material evidence always needs a guide, even without a group key.
  const reference=referenceFor(plan,image)||(regional(plan.material)&&plan.stage==='light'?buildReference(plan,image,null):null);
  // Interactive previews omit expensive residual work; the retained guide is still
  // captured before any later pass. Release/export render the complete recipe.
  if(draft===true&&(plan.stage==='noise'||plan.stage==='detail'))return image;
  if(plan.stage!=='light')return restore(image,plan,{amount,area,debug,reference});
  const smoothMaterial=regional(plan.material)&&!!reference?.material;
  const maps=debugMaps(debug,W,H),people=prepare(plan,d,W,H,reference),readReference=reference?referenceSampler(reference.material?{width:reference.width,height:reference.height,data:reference.material}:reference,W,H):null,referenceRGB=new Float64Array(3);
  const brightnessShift=brightness*plan.brightnessEV,sceneEV=clamp((plan.sceneEV+(people.length?0:brightnessShift))*amount,-plan.maxEV,plan.maxEV);
  const ambientEV=(plan.ambientEV||0)*amount;
  if(!people.length&&!sceneEV&&!ambientEV&&!maps)return image;
  const alpha=new Float64Array(people.length),exposure=new Float64Array(people.length),aspect=W/H,balances=people.map(balanceTables),hasBalance=balances.some(Boolean);
  const Skin=plan.skinTone===1?getSkin?.():null,skinAt=Skin?plan.people.map(p=>({skin:p.skinRegion?sampling(p.skinRegion,W,H):null,hair:p.hairRegion?sampling(p.hairRegion,W,H):null})):null;
  const theta=plan.field.angle*Math.PI/180,cs=Math.cos(theta),sn=Math.sin(theta),sigma=.35+.55*plan.field.softness,fieldPower=-.5/(sigma*sigma),X=new Float64Array(W);
  for(let x=0;x<W;x++)X[x]=(x+.5)/W-plan.field.cx;
  // Only lit people change a pixel when the scene keeps its exposure: skip everything outside their boxes (same output,
  // a backlit portrait renders in a fraction of the time).
  let X0=0,X1=W-1,Y0=0,Y1=H-1;
  if(!sceneEV&&!ambientEV&&!maps&&people.length&&people.every(p=>p.at.bounds)){X0=W;X1=-1;Y0=H;Y1=-1;for(const p of people){const b=p.at.bounds;X0=Math.min(X0,Math.max(0,Math.floor(b.x0)));X1=Math.max(X1,Math.min(W-1,Math.ceil(b.x1)));Y0=Math.min(Y0,Math.max(0,Math.floor(b.y0)));Y1=Math.max(Y1,Math.min(H-1,Math.ceil(b.y1)));}}
  for(let y=Y0;y<=Y1;y++){for(let x=X0;x<=X1;x++){
   const n=y*W+x,i=n*4;if(!d[i+3])continue;
   const allowed=area?clamp(Number(area(x,y))||0):1;if(allowed===0&&!maps)continue;
   const R=LINEAR[d[i]],G=LINEAR[d[i+1]],B=LINEAR[d[i+2]],peak=Math.max(R,G,B);
   const materialRGB=readReference?readReference(x,y,referenceRGB):null,mr=materialRGB?materialRGB[0]:d[i],mg=materialRGB?materialRGB[1]:d[i+1],mb=materialRGB?materialRGB[2]:d[i+2],luma=(mr*.2126+mg*.7152+mb*.0722)/255;
   const dx=X[x]*aspect,dy=(y+.5)/H-plan.field.cy,fx=(dx*cs+dy*sn)/(plan.field.rx*aspect),fy=(-dx*sn+dy*cs)/plan.field.ry;
   const lamp=Math.exp((fx*fx+fy*fy)*fieldPower),signal=smooth(.004,.04,luma),darkMaterial=.08+.92*smooth(.025,.30,luma),sceneScale=(sceneEV?exposureScale(peak,sceneEV):1)*ambientScale(peak,ambientEV),basePeak=peak*sceneScale;
   if(maps)maps.field[n]=lamp;if(allowed===0)continue;
   let total=0,matSum=0;
   for(let j=0;j<people.length;j++){
    // v159 ('smooth'): inside the uncertain band the EV fades with coverage as
    // well (spec 5.3.4: lower gain where the edge is uncertain), so a strong lamp
    // never paints a bright rim onto a background pixel the mask only half owns.
    const p=people[j],box=p.at.bounds,owned=box&&(x<box.x0||x>box.x1||y<box.y0||y>box.y1)?0:clamp(p.at(x,y)),a=smoothMaterial?lightShare(p,owned,d[i],d[i+1],d[i+2]):owned;alpha[j]=a;if(!a){exposure[j]=0;continue;}
    // Smooth: the regional map holds material and noise. Per pixel, only the
    // pixel's own value acts, as a tone curve that cannot draw blocks: a toe keeps
    // crushed black (no data, only JPEG noise) black, and a pixel far brighter
    // than the person's materials (sun rim, glint) receives no flash.
    const regional=smoothMaterial&&!!p.light,response=regional?p.light(x,y)*brightGate(p,d[i],d[i+1],d[i+2])*smooth(.008,.06,(d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722)/255):materialResponse(p,mr,mg,mb,luma,darkMaterial),snr=regional?1:1/(1+(p.noise/Math.max(.025,luma)*3)**2);
    const energy=(p.ev+plan.flashEV+brightnessShift)*amount,ev=energy*lamp*response*(regional?1:signal)*snr*p.confidence*(smoothMaterial?a:1);
    exposure[j]=clamp(ev,-plan.maxEV,Math.max(0,plan.maxEV-Math.max(0,sceneEV)-ambientEV));total+=a;matSum+=a*response;
   }
   const divisor=Math.max(1,total),coverage=total/divisor;let evSum=0,personScale=1;
   for(let j=0;j<people.length;j++)if(alpha[j]){
    const a=alpha[j]/divisor;evSum+=a*exposure[j];personScale+=a*(exposureScale(basePeak,exposure[j])-1);
   }
   const totalScale=sceneScale*personScale;let rr=R*totalScale,gg=G*totalScale,bb=B*totalScale;
   if(plan.warmth&&coverage&&evSum>0){
    // Restrain a requested lamp tint to the added light, keeping source luminance.
    const ar=rr-R*sceneScale,ag=gg-G*sceneScale,ab=bb-B*sceneScale,t=plan.warmth*.055,cr=ar*(1+t),cg=ag,cb=ab*(1-t),before=ar*.2126+ag*.7152+ab*.0722,after=cr*.2126+cg*.7152+cb*.0722,k=after>0?before/after:1;
    rr=R*sceneScale+cr*k;gg=G*sceneScale+cg*k;bb=B*sceneScale+cb*k;
   }
   if(hasBalance&&coverage&&signal>0){
    // Colour is computed on each unmasked lit contribution before ownership is
    // mixed. Permission is consumed once, never reapplied to a lit pixel.
    const sum=mr+mg+mb,cr=sum?mr/sum:1/3,cg=sum?mg/sum:1/3,cb=sum?mb/sum:1/3,observed=materialLuminance(mr,mg,mb);let dr=0,dg=0,db=0;
    for(let j=0;j<people.length;j++)if(alpha[j]&&balances[j]&&exposure[j]>1e-8){
     const p=people[j],skin=similarity(cr,cg,cb,p.skinColor)*intensityLikelihood(observed,p.skinColor),weight=alpha[j]/divisor*skin*lamp*amount*p.confidence*(1-smooth(.72,.95,luma));if(weight<1e-7)continue;
     const gain=sceneScale*exposureScale(basePeak,exposure[j]),pr=R*gain,pg=G*gain,pb=B*gain,tables=balances[j];
     let qr=linearSample(tables[0][Math.round(clamp(gamma(pr))*255)]),qg=linearSample(tables[1][Math.round(clamp(gamma(pg))*255)]),qb=linearSample(tables[2][Math.round(clamp(gamma(pb))*255)]);
     const oldY=pr*.2126+pg*.7152+pb*.0722,newY=qr*.2126+qg*.7152+qb*.0722,k=newY>1e-12?oldY/newY:1;qr*=k;qg*=k;qb*=k;
     dr+=(qr-pr)*weight;dg+=(qg-pg)*weight;db+=(qb-pb)*weight;
    }
    // A colour correction cannot create a newly clipped channel. One common
    // delta scale preserves luminance and the shape of the measured correction.
    const cap=peak>=.999999?1:.985;let guard=1;if(dr>0)guard=Math.min(guard,Math.max(0,cap-rr)/dr);if(dg>0)guard=Math.min(guard,Math.max(0,cap-gg)/dg);if(db>0)guard=Math.min(guard,Math.max(0,cap-bb)/db);if(dr<0)guard=Math.min(guard,rr/-dr);if(dg<0)guard=Math.min(guard,gg/-dg);if(db<0)guard=Math.min(guard,bb/-db);rr+=dr*guard;gg+=dg*guard;bb+=db*guard;
   }
   if(Skin&&coverage){
    // v163: light reveals skin colour. Where this pass lifted skin, its washed-out shadow chroma becomes the colour skin
    // shows under light, at the same lightness (shading and features stay); hair, cloth and real colour are kept.
    const before=R*.2126+G*.7152+B*.0722,after=rr*.2126+gg*.7152+bb*.0722,lift=Math.log2((after+1e-5)/(before+1e-5));
    if(lift>.15){const sum=mr+mg+mb,cr=sum?mr/sum:1/3,cg=sum?mg/sum:1/3,cb=sum?mb/sum:1/3,observed=materialLuminance(mr,mg,mb);let w=0;
     for(let j=0;j<people.length;j++)if(alpha[j]){const p=people[j],at=skinAt[j],region=at.skin?clamp(at.skin(x,y)*1.6):0,colour=p.skinColor?similarity(cr,cg,cb,p.skinColor)*intensityLikelihood(observed,p.skinColor):0,hair=at.hair?clamp(at.hair(x,y)):0;w=Math.max(w,alpha[j]/divisor*Math.max(region,colour)*(1-.8*hair));}
     const k=w*smooth(.15,1.1,lift)*(1-smooth(.72,.95,luma));if(k>.002){const o=Skin.shade(rr,gg,bb,k,Math.max(0,plan.warmth||0));rr=o[0];gg=o[1];bb=o[2];}}
   }
   if(plan.warmth&&Math.max(rr,gg,bb)>.985&&peak<.999999){let guard=1;if(rr>R)guard=Math.min(guard,Math.max(0,.985-R)/(rr-R));if(gg>G)guard=Math.min(guard,Math.max(0,.985-G)/(gg-G));if(bb>B)guard=Math.min(guard,Math.max(0,.985-B)/(bb-B));rr=R+(rr-R)*guard;gg=G+(gg-G)*guard;bb=B+(bb-B)*guard;}
   rr=R+(rr-R)*allowed;gg=G+(gg-G)*allowed;bb=B+(bb-B)*allowed;
   if(maps){const before=R*.2126+G*.7152+B*.0722,after=rr*.2126+gg*.7152+bb*.0722;maps.field[n]=lamp;maps.coverage[n]=coverage*allowed;maps.budgetEV[n]=(sceneEV+evSum)*allowed;maps.effectiveEV[n]=Math.log2((after+1e-8)/(before+1e-8));maps.material[n]=total?matSum/total:0;maps.protection[n]=signal;}
   if(Math.abs(rr-R)>1e-12)d[i]=Math.round(clamp(gamma(clamp(rr)))*255);if(Math.abs(gg-G)>1e-12)d[i+1]=Math.round(clamp(gamma(clamp(gg)))*255);if(Math.abs(bb-B)>1e-12)d[i+2]=Math.round(clamp(gamma(clamp(bb)))*255);
  }}
  return image;
 }
 function clearCache(){prepared=null;references.length=0;try{getRestoration()?.clearCache?.();}catch{}}
 function setSource(source,geometry=''){if(source===sourceToken&&geometry===geometryToken)return;sourceToken=source;geometryToken=geometry;clearCache();}
 return{VERSION:2,defaults,validate,field,expose,active,apply,clearCache,setSource};
});
