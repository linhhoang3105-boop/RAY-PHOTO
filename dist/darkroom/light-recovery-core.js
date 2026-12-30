/* Versioned photographic light recovery. Masks grant coverage; they never define the lamp. */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./adjust-scope-core.js'):root.RayAdjustScope,()=>typeof module==='object'&&module.exports?require('./light-recovery-restoration.js'):root.RayLightRecoveryRestoration,()=>typeof module==='object'&&module.exports?require('./tone-core.js'):root.RayTone,()=>typeof module==='object'&&module.exports?require('./skin-tone-core.js'):root.RaySkinToneCore,()=>typeof module==='object'&&module.exports?require('./person-rescue-core.js'):root.RayPersonRescueCore,()=>typeof module==='object'&&module.exports?require('./rim-light-core.js'):root.RayRimLightCore);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.RayLightRecovery=api;
})(typeof globalThis!=='undefined'?globalThis:this,(Scope,getRestoration,getTone,getSkin,getPerson,getRim)=>{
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
  keys(value,['version','stage','field','people','sceneEV','flashEV','maxEV','mode','warmth','brightnessEV','restoration','guidanceKey','material','ambientEV','skinTone','faceLight','restoreFirst','hairLight','pop','faceKey','retouch','keyWarmth','flash','edge','halo','hairTone','skinEdge','fill','deep','even','group']);
  if(value.version!==2||!['light','noise','veil','detail','focus'].includes(value.stage)||!Array.isArray(value.people)||value.people.length>10)fail();
  keys(value.field,['cx','cy','rx','ry','angle','softness']);
  const f=value.field,field={cx:number(f.cx,0,1),cy:number(f.cy,0,1),rx:number(f.rx,.01,2),ry:number(f.ry,.01,2),angle:number(f.angle??0,-180,180),softness:number(f.softness??.75,0,1)},ids=new Set(),budget={points:0};
  const people=Array.from(value.people,p=>{
   keys(p,['id','permission','skinRegion','hairRegion','ev','confidence','noise','balance','face']);
   if(typeof p.id!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$/.test(p.id)||ids.has(p.id))fail();ids.add(p.id);
   const person={id:p.id,permission:scope(p.permission,budget),ev:number(p.ev,0,4),confidence:number(p.confidence,0,1),noise:number(p.noise,0,1)};
   for(const key of ['skinRegion','hairRegion'])if(p[key]!==undefined)person[key]=scope(p[key],budget);
   // v168: the detected face (centre and half size, frame fractions) where the key light aims.
   if(p.face!==undefined){keys(p.face,['cx','cy','rx','ry']);person.face={cx:number(p.face.cx,0,1),cy:number(p.face.cy,0,1),rx:number(p.face.rx,.002,.5),ry:number(p.face.ry,.002,.5)};}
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
  // Clean before light (v167): the dark pixels a lamp lifts are de-blocked, de-speckled and given back their shading
  // contrast in float before they are lit, so a lifted face never turns into a flat, blotchy X-ray. Absent = as before.
  if(value.restoreFirst!==undefined){out.restoreFirst=number(value.restoreFirst,0,1);if(value.stage!=='light')fail();}
  // v168: hair light (sheen on the strands, gaps stay black) and subject pop (soft surround burn, subject clarity).
  // Key light (faceKey): on a small face the smooth light map spreads the face's light over the hair and coat round it,
  // so the face got about half the EV its meter asked for. A soft key centred on each detected face restores that EV.
  for(const key of ['hairLight','pop','faceKey','retouch'])if(value[key]!==undefined){out[key]=number(value[key],0,1);if(value.stage!=='light')fail();}
  // v171 key light in the scene's colour (-1 cool … 1 warm low sun): the light a lamp adds to a lifted shadow takes the
  // colour of the scene's key light instead of the shadow's own blue skylight, and lit skin shows skin under that light.
  // Absent = as before, so a saved recipe renders exactly as it did.
  if(value.keyWarmth!==undefined){out.keyWarmth=number(value.keyWarmth,-1,1);if(value.stage!=='light')fail();}
  // v173 film flash (0…1): the on-camera flash of the film photos the user loves. Each detected face is lit brightly and
  // evenly from the lens (its shadows filled, features kept), skin is smoothed and turns a clear peach-pink, a bright
  // forehead rolls off like film instead of clipping, and the surroundings fall away darker. Absent = v172 pixel for pixel.
  if(value.flash!==undefined){out.flash=number(value.flash,0,1);if(value.stage!=='light')fail();}
  // v180 fill: a reflector on a face lit by hard sun (one side lit, the other in deep shade). The face's shading is taken
  // part of the way toward its mean from below only: shade gains, the sunlit side is never darkened, colour and skin
  // texture are kept (no film-flash pink, smoothing or surround burn).
  if(value.fill!==undefined){out.fill=number(value.fill,0,1);if(value.stage!=='light')fail();}
  // v174 subject edge (0…1): the clean pass's bright gate reads the brightest clean value close by, so the soft edge
  // between a white shirt and a dark arm is lit like the shirt (no X-ray rim). Against a bright background (a sea or sky
  // behind a backlit person) that same reach read the background, so the dark rim of a cap or sleeve was gated off and
  // stayed black round a lifted subject: a dark outline. With edge, only the subject's own pixels count. Absent = as before.
  if(value.edge!==undefined){out.edge=number(value.edge,0,1);if(value.stage!=='light')fail();}
  // v175 subject halo (0…1): many phone photos already carry a light ring round a person (HDR tone mapping), and the
  // subject pop burnt the background down by a box round the person, so the ring next to the hair stayed bright against a
  // darker scene. With halo, the background close to the subject is brought down to the level of the background further
  // out in the same direction, and the burn follows the subject's outline. Absent = v174 pixel for pixel.
  if(value.halo!==undefined){out.halo=number(value.halo,0,1);if(value.stage!=='light')fail();}
  // v176 hair tone (0…1): dark hair stays dark hair. (1) The hair light lifted every hair pixel brighter than near-black
  // whenever the clean pass had nothing to lift (a face already bright enough), and flat hair with no strands got a
  // third of it anyway, so soft shaded hair inside the hair mask turned into a flat grey patch with the mask's outline.
  // With hairTone the clean local mean is always measured for the hair light, and only strands brighter than it are
  // lifted. (2) The film flash gave the dark hair round a face most of the face's gain (the hair mask rarely covers all
  // of it), so it turned flat grey; with hairTone, owned pixels that are not skin and sit well below the face's level
  // get less of it. Absent = v175 pixel for pixel.
  if(value.hairTone!==undefined){out.hairTone=number(value.hairTone,0,1);if(value.stage!=='light')fail();}
  // v222 skinEdge: the flash's light, skin work and colour turn stop at the hairline and never turn skin past its target hue
  // (0…1, light stage; absent = the engine before it pixel for pixel).
  if(value.skinEdge!==undefined){out.skinEdge=number(value.skinEdge,0,1);if(value.stage!=='light')fail();}
  // v213 deep shadow (0…1): a face at the bottom of the tone scale leaves the per-pixel tests above nothing to hold on to
  // (skin and hair have the same few grey levels), so the lamp came out in patches with black specks. With deep, people
  // are lit by the "Cứu người tối" lamp of the film colours (RayPersonRescueCore): one light for the whole body, in
  // proportion to its materials, on a denoised signal. Scene exposure, film flash and surround stay as they are.
  // Absent = as before, so a saved recipe renders exactly as it did.
  if(value.deep!==undefined){out.deep=number(value.deep,0,1);if(value.stage!=='light')fail();}
  // v234 even (0/1, with deep): for a body half grazed by a stage light the lamp opens the photo's own light and dark along
  // one smooth curve and gives the dark skin its natural colour back. Absent = as before.
  if(value.even!==undefined){out.even=number(value.even,0,1);if(value.stage!=='light')fail();}
  // v259 group (1, with deep and even): a crowd in one flash. The lamp makes up for the distance, so the wall and the floor
  // beside the people it reaches come up with them. Absent = as before.
  if(value.group!==undefined){if(value.group!==1||value.stage!=='light')fail();out.group=1;}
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
 // v231: Math.round(clamp(gamma(v))*255) for v in 0–1 without the power: a fine table says the answer wherever a whole step of
 // it rounds to one value; on the few steps that straddle a rounding the formula itself is asked. Same byte, always.
 let STEPS=null;const roundOf=v=>Math.round(clamp(gamma(v))*255);
 function byteOf(v){
  if(!STEPS){STEPS=new Int16Array(65537);for(let k=0;k<65536;k++){const a=roundOf(k/65536*(1-1e-12)),b=roundOf((k+1)/65536*(1+1e-12));STEPS[k]=a===b?a:-1;}STEPS[65536]=-1;}
  const b=STEPS[(v*65536)|0];return b<0?roundOf(v):b;
 }
 // smooth(.008,.06,gamma(Y)): 1 from Y = .0055 on (gamma .0657).
 const footOf=Y=>Y>=.0055?1:smooth(.008,.06,gamma(Y));
 // A source-dependent shoulder has exact identity at EV=0 and preserves RGB ratios.
 function exposureScale(peak,ev,gain=2**ev){
  if(Math.abs(ev)<1e-12)return 1;
  const cap=peak>=.999999?1:.985,knee=Math.max(.72,peak),raw=peak*gain;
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
  const W=guide.width,H=guide.height,rgb=guide.rgb,ix=clamp(Math.round(x),0,W-1),iy=clamp(Math.round(y),0,H-1),i=(iy*W+ix)*3;
  if(!average)return[rgb[i],rgb[i+1],rgb[i+2]];
  let r=rgb[i]*2,g=rgb[i+1]*2,b=rgb[i+2]*2,n=2;
  if(ix>0){r+=rgb[i-3];g+=rgb[i-2];b+=rgb[i-1];n++;}if(ix+1<W){r+=rgb[i+3];g+=rgb[i+4];b+=rgb[i+5];n++;}
  if(iy>0){const k=i-W*3;r+=rgb[k];g+=rgb[k+1];b+=rgb[k+2];n++;}if(iy+1<H){const k=i+W*3;r+=rgb[k];g+=rgb[k+1];b+=rgb[k+2];n++;}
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
 // Weighted sum of src over a (2r+1)² window, kernel along rows then columns. v224: whole rows at a time, four taps per
 // step, and only where src has something — the terms are added in the same order as before, so every bit is the same.
 function blurMap(src,w,h,kernel,r){
  const out=new Float32Array(w*h),taps=2*r+1;let x0=w,x1=-1,y0=h,y1=-1;
  for(let y=0;y<h;y++){const o=y*w;let a=0;while(a<w&&!src[o+a])a++;if(a===w)continue;let b=w-1;while(!src[o+b])b--;if(y0===h)y0=y;y1=y;if(a<x0)x0=a;if(b>x1)x1=b;}
  if(y1<0)return out;
  const l=Math.max(0,x0-r),m=Math.min(w,x1+r+1)-l,tmp=new Float32Array(m*(y1-y0+1)),line=new Float32Array(m+2*r),sum=new Float64Array(m),from=Math.max(0,l-r),to=Math.min(w,l+m+r);
  for(let y=y0;y<=y1;y++){
   line.set(src.subarray(y*w+from,y*w+to),from-l+r);sum.fill(0);let j=0;
   for(;j+3<taps;j+=4){const a=kernel[j],b=kernel[j+1],c=kernel[j+2],d=kernel[j+3];for(let x=0;x<m;x++)sum[x]=sum[x]+line[x+j]*a+line[x+j+1]*b+line[x+j+2]*c+line[x+j+3]*d;}
   for(;j<taps;j++){const a=kernel[j];for(let x=0;x<m;x++)sum[x]+=line[x+j]*a;}
   tmp.set(sum,(y-y0)*m);
  }
  for(let y=Math.max(0,y0-r),last=Math.min(h-1,y1+r);y<=last;y++){
   sum.fill(0);let q=Math.max(y-r,y0);const end=Math.min(y+r,y1);
   for(;q+3<=end;q+=4){const o=(q-y0)*m,o1=o+m,o2=o1+m,o3=o2+m,j=q-y+r,a=kernel[j],b=kernel[j+1],c=kernel[j+2],d=kernel[j+3];for(let x=0;x<m;x++)sum[x]=sum[x]+tmp[o+x]*a+tmp[o1+x]*b+tmp[o2+x]*c+tmp[o3+x]*d;}
   for(;q<=end;q++){const o=(q-y0)*m,a=kernel[q-y+r];for(let x=0;x<m;x++)sum[x]+=tmp[o+x]*a;}
   out.set(sum,y*w+l);
  }
  return out;
 }
 function lightMap(person,at,skin,material,w,h,split=false,faceLight=0){
  const n=w*h,value=new Float32Array(n),weight=new Float32Array(n),sigma=Math.max(1.5,Math.max(w,h)*.03),r=Math.ceil(sigma*3),kernel=new Float32Array(2*r+1),inside=[],prior=split&&skin?new Float32Array(n):null,other=prior?new Float32Array(n):null;
  for(let k=-r;k<=r;k++)kernel[k+r]=Math.exp(-k*k/(2*sigma*sigma));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,a=clamp(at(x,y));if(!a)continue;const i=k*4,R=material[i],G=material[i+1],B=material[i+2],luma=(R*.2126+G*.7152+B*.0722)/255;
   const dark=.08+.92*smooth(.025,.30,luma),snr=1+(person.noise/Math.max(.025,luma)*3)**2,colour=materialResponse(person,R,G,B,luma,dark),response=(faceLight&&skin?Math.max(colour,faceLight*clamp(skin(x,y))):colour)/snr;value[k]=a*response;weight[k]=a;
   // Outside the measured skin, deep shadow makes black fabric and skin share a colour: trust that colour less.
   if(prior){prior[k]=clamp(skin(x,y));other[k]=a*materialResponse(person,R,G,B,luma,dark,OTHER_SKIN)/snr;}if(skin&&a>.5&&clamp(skin(x,y))>.5)inside.push(k);}
  const blur=(src,k=kernel,reach=r)=>blurMap(src,w,h,k,reach);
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
  // A whole-scene step without a chosen region covers every pixel fully (v219): no question per pixel.
  return helper.apply(image,plan.restoration,{amount,area:kind==='scene'&&!area?null:coverage,debug,reference});
 }
 // ---- v167: làm sạch & nét trước khi chiếu đèn ----------------------------------------------------------------------
 // A backlit face holds a handful of 8-bit levels, JPEG 8×8 blocks and violet/green colour speckle, and the camera's toe
 // has flattened its shading. Lifted 2–3 EV as it is, all of that is multiplied: flat grey-violet patches with soft
 // features (the "X-ray" look). Before the lamp acts, the pixels it will lift are rebuilt in float:
 //  1. luminance: an edge-preserving (guided) filter sized to the face and set by the measured noise removes blocks
 //     and speckle but keeps eyes, brows, lips and the face outline;
 //  2. shading: the face-scale detail (eye sockets, nose, mouth, cheek shading) over an edge-aware base is raised in
 //     proportion to the light about to be added, undoing the toe so the lit face keeps its form;
 //  3. colour: chroma is filtered with the luminance as guide, so speckle goes and colour stops at real edges.
 // Only pixels the lamp lifts change, weighted by that lift; hair keeps its strands. Large regions are processed on a
 // coarser grid and the correction is interpolated, bounding memory on a phone.
 const CLEAN_CAP=900000;
 function boxMean(src,w,h,r,out,tmp){
  for(let y=0;y<h;y++){const o=y*w;let s=0;for(let x=0;x<=Math.min(w-1,r);x++)s+=src[o+x];
   for(let x=0;x<w;x++){const lo=x-r,hi=x+r;tmp[o+x]=s/(Math.min(w-1,hi)-Math.max(0,lo)+1);if(hi+1<w)s+=src[o+hi+1];if(lo>=0)s-=src[o+lo];}}
  // Down the columns, a whole row at a time (v219): the same running sum per column, read in memory order.
  const sums=new Float64Array(w);for(let y=0;y<=Math.min(h-1,r);y++){const o=y*w;for(let x=0;x<w;x++)sums[x]+=tmp[o+x];}
  for(let y=0;y<h;y++){const o=y*w,lo=y-r,hi=y+r,n=Math.min(h-1,hi)-Math.max(0,lo)+1,add=hi+1<h?(hi+1)*w:-1,drop=lo>=0?lo*w:-1;
   for(let x=0;x<w;x++){let s=sums[x];out[o+x]=s/n;if(add>=0)s+=tmp[add+x];if(drop>=0)s-=tmp[drop+x];sums[x]=s;}}
  return out;
 }
 // Self-guided filter of v into out (He et al.): flat noise is averaged, structure above eps is kept.
 function guidedSelf(v,w,h,r,eps,out,b){
  const n=w*h,[M,S,T,U,tmp]=b;boxMean(v,w,h,r,M,tmp);for(let k=0;k<n;k++)T[k]=v[k]*v[k];boxMean(T,w,h,r,S,tmp);
  for(let k=0;k<n;k++){const m=M[k],variance=Math.max(0,S[k]-m*m),a=variance/(variance+eps);S[k]=a;M[k]=m*(1-a);}
  boxMean(S,w,h,r,T,tmp);boxMean(M,w,h,r,U,tmp);for(let k=0;k<n;k++)out[k]=T[k]*v[k]+U[k];return out;
 }
 // Guided filter of p with guide I (mean and variance of I given), into out.
 function guidedBy(I,meanI,varI,p,w,h,r,eps,out,b){
  const n=w*h,[T,U,X,tmp]=b;boxMean(p,w,h,r,T,tmp);for(let k=0;k<n;k++)X[k]=I[k]*p[k];boxMean(X,w,h,r,U,tmp);
  for(let k=0;k<n;k++){const a=(U[k]-meanI[k]*T[k])/(varI[k]+eps);U[k]=a;T[k]=T[k]-a*meanI[k];}
  boxMean(U,w,h,r,X,tmp);boxMean(T,w,h,r,U,tmp);for(let k=0;k<n;k++)out[k]=X[k]*I[k]+U[k];return out;
 }
 function fieldSampler(plan,W,H){
  const f=plan.field,theta=f.angle*Math.PI/180,cs=Math.cos(theta),sn=Math.sin(theta),sigma=.35+.55*f.softness,power=-.5/(sigma*sigma),aspect=W/H;
  return(x,y)=>{const dx=((x+.5)/W-f.cx)*aspect,dy=(y+.5)/H-f.cy,fx=(dx*cs+dy*sn)/(f.rx*aspect),fy=(-dx*sn+dy*cs)/f.ry;return Math.exp((fx*fx+fy*fy)*power);};
 }
 // Bright-gate and light-share evidence from a clean linear luminance (v167) instead of the JPEG pixel.
 function brightGateY(person,Y){const ref=Math.max(person.skinColor?.linearLuma||0,person.hairColor?.linearLuma||0);if(!(ref>0))return 1;return 1-smooth(1.5,3,Math.log2((Y+.0005)/(ref+.0005)));}
 // At a soft mask edge a bright pixel is mostly background seen through it, so its share of the light falls with its
 // brightness. v159 switched this off abruptly at full ownership (1 vs ~0.1 for a white shirt one cell further out), which
 // lit the edge of a bright shape in loose squares; here the reduction fades in continuously below full ownership.
 function lightShareY(person,a,Y){if(a>=1||!a)return a;const ref=Math.max(person.skinColor?.linearLuma||0,person.hairColor?.linearLuma||0);if(!(ref>0))return a;const ratio=Math.min(1,2*ref/Math.max(1e-6,Y));return a*ratio**Math.min(1,(1-a)*4);}
 // v168 key light per person: a soft Gaussian a little wider than the detected face, mostly on the skin the AI found
 // (hair next to the face gets a third of it, so it never turns grey), or null.
 // Running max (or min) over a window of 2r+1 along rows or columns, in O(n) whatever r (van Herk / Gil-Werman).
 function slide(src,dst,w,h,r,vertical,max){
  const len=vertical?h:w,lines=vertical?w:h,k=2*r+1,pad=len+2*r,total=Math.ceil(pad/k)*k,L=new Float32Array(total),g=new Float32Array(total),hb=new Float32Array(total),none=max?-Infinity:Infinity,op=max?Math.max:Math.min;
  for(let line=0;line<lines;line++){
   L.fill(none);for(let i=0;i<len;i++)L[i+r]=src[vertical?i*w+line:line*w+i];
   for(let i=0;i<total;i++)g[i]=i%k?op(g[i-1],L[i]):L[i];
   for(let i=total-1;i>=0;i--)hb[i]=(i+1)%k&&i+1<total?op(hb[i+1],L[i]):L[i];
   for(let i=0;i<len;i++)dst[vertical?i*w+line:line*w+i]=op(hb[i],g[i+2*r]);
  }
  return dst;
 }
 function keyLights(plan,W,H){
  if(!(plan.faceKey>0))return null;
  const keys=plan.people.map(p=>{const f=p.face;if(!f)return null;const skin=p.skinRegion?sampling(p.skinRegion,W,H):null,cx=f.cx*W,cy=f.cy*H,rx=f.rx*W*1.15,ry=f.ry*H*1.15;
   return(x,y)=>{const u=(x+.5-cx)/rx,v=(y+.5-cy)/ry,q=u*u+v*v;return q>9.2?0:Math.exp(-.5*q)*(skin?.35+.65*clamp(skin(x,y)*1.6):1);};});
  return keys.some(Boolean)?keys:null;
 }
 function clarify(d,W,H,plan,people,{amount,shift,smoothMaterial,debug=null}){
  const strength=(plan.restoreFirst||0)*amount,popAmount=(plan.pop||0)*amount;if(!(strength>.001)&&!(popAmount>.001))return null;
  // Region: the lit people (their skin areas if the people are too large to hold in float), never the whole frame.
  const union=list=>{let x0=W,y0=H,x1=0,y1=0;for(const b of list){if(!b)continue;x0=Math.min(x0,Math.max(0,Math.floor(b.x0)));y0=Math.min(y0,Math.max(0,Math.floor(b.y0)));x1=Math.max(x1,Math.min(W,Math.ceil(b.x1)+1));y1=Math.max(y1,Math.min(H,Math.ceil(b.y1)+1));}return x1>x0&&y1>y0?{x0,y0,x1,y1}:null;};
  const lit=people.filter(p=>p.ev+plan.flashEV+shift>0);if(!lit.length)return null;
  const skins=lit.map(p=>{const s=p.skinRegion;if(!s||!Number.isFinite(Number(s.adjustRegionRX)))return null;const cx=Number(s.adjustRegionX)*W,cy=Number(s.adjustRegionY)*H,rx=Number(s.adjustRegionRX)*W,ry=Number(s.adjustRegionRY)*H;return{x0:cx-1.4*rx,y0:cy-1.4*ry,x1:cx+1.4*rx,y1:cy+1.4*ry};}).filter(Boolean);
  let box=lit.every(p=>p.at.bounds)?union(lit.map(p=>p.at.bounds)):{x0:0,y0:0,x1:W,y1:H};if(!box)return null;
  if((box.x1-box.x0)*(box.y1-box.y0)>CLEAN_CAP*4&&skins.length)box=union(skins)||box;
  // Filter sizes follow the person's scale (a face is roughly a tenth of the person's extent), not a pixel count, so a
  // preview and the full-size save clean the same structures.
  const sizes=lit.map(p=>{const b=p.at.bounds;return .1*Math.sqrt(b?Math.max(1,(b.x1-b.x0)*(b.y1-b.y0)):W*H);}).sort((a,b)=>a-b),faceW=sizes[sizes.length>>1];
  const bw=box.x1-box.x0,bh=box.y1-box.y0,step=Math.max(1,Math.ceil(Math.sqrt(bw*bh/CLEAN_CAP))),w=Math.ceil(bw/step),h=Math.ceil(bh/step),n=w*h;
  // A frame at the camera's own resolution still shows the JPEG grid: luminance steps every 8 pixels (colour every 16).
  // Found from the mean small step of the dark pixels at each of the 8 column phases; then the filters reach across a
  // block whatever the person's size. A resized frame has no such grid.
  const vAt=i=>Math.cbrt(.2126*LINEAR[d[i]]+.7152*LINEAR[d[i+1]]+.0722*LINEAR[d[i+2]]),phase=new Float64Array(8),count=new Float64Array(8);
  for(let y=box.y0;y<box.y1;y+=3){const o=y*W;let prev=box.x0>0?vAt((o+box.x0-1)*4):-1;for(let x=box.x0;x<box.x1;x++){const v=vAt((o+x)*4);if(prev>=0&&v<.5&&prev<.5){const g=Math.abs(v-prev);if(g<.05){phase[x&7]+=g;count[x&7]++;}}prev=v;}}
  let grid=-1,top=0,rest=0,restN=0;for(let k=0;k<8;k++){const m=count[k]>40?phase[k]/count[k]:0;if(m>top){if(grid>=0){rest+=top;restN++;}top=m;grid=k;}else{rest+=m;restN++;}}
  const others=restN?rest/restN:0,native=grid>=0&&top>others*1.4+.0005,blockEps=native?(2*(top-others)+1/255)**2:0;
  const face=faceW/step,r1=Math.round(clamp(Math.max(face*.03,native?4/step:0),1,8)),rc=Math.round(clamp(Math.max(face*.07,native?8/step:0),2,16)),r2=Math.round(clamp(Math.max(face*.15,native?12/step:0),2,40));
  // On a coarse grid the 8-pixel steps are finer than a cell, so they are removed first at full resolution, strip by
  // strip (a self-guided filter reaching half a block), and kept as a log2 gain per pixel; the grid is built from them.
  let fine=null;
  if(native&&step>1){
   const R=4,halo=2*R+2,SH=128,rows=SH+2*halo,epsFine=Math.max((3.5/255)**2,blockEps),Vs=new Float32Array(bw*rows),Qs=new Float32Array(bw*rows),bs=Array.from({length:5},()=>new Float32Array(bw*rows));
   fine=new Int16Array(bw*bh);
   for(let s=box.y0;s<box.y1;s+=SH){
    const y0=Math.max(box.y0,s-halo),y1=Math.min(box.y1,s+SH+halo),hh=y1-y0,m=bw*hh;
    for(let y=y0;y<y1;y++){const o=(y-y0)*bw;for(let x=box.x0;x<box.x1;x++)Vs[o+x-box.x0]=vAt((y*W+x)*4);}
    guidedSelf(Vs.subarray(0,m),bw,hh,R,epsFine,Qs.subarray(0,m),bs.map(t=>t.subarray(0,m)));
    for(let y=s;y<Math.min(box.y1,s+SH);y++){const o=(y-y0)*bw,t=(y-box.y0)*bw;for(let x=0;x<bw;x++){const v=Vs[o+x];if(v>.02)fine[t+x]=Math.round(clamp(3*Math.log2(Math.max(1e-6,Qs[o+x])/v),-7.9,7.9)*4096);}}
   }
  }
  const Lr=new Float32Array(n),Lb=new Float32Array(n),V=new Float32Array(n),G=new Float32Array(n),Wt=new Float32Array(n),Wc=new Float32Array(n),Q=new Float32Array(n),buffers=Array.from({length:6},()=>new Float32Array(n));
  // v256: working grids that are done with are handed to the next step instead of making new ones each time.
  const spare=[],take=()=>{const a=spare.pop();return a?a.fill(0):new Float32Array(n);},give=(...list)=>{spare.push(...list);};
  // Grid samples: block means of linear RGB; v is the cube root of luminance (perceptual steps, as the eye sees blocks).
  for(let gy=0;gy<h;gy++)for(let gx=0;gx<w;gx++){
   let r=0,g=0,b=0,c=0;const ya=box.y0+gy*step,xa=box.x0+gx*step;
   for(let y=ya;y<Math.min(box.y1,ya+step);y++)for(let x=xa;x<Math.min(box.x1,xa+step);x++){const i=(y*W+x)*4,f=fine?2**(fine[(y-box.y0)*bw+x-box.x0]/4096):1;r+=LINEAR[d[i]]*f;g+=LINEAR[d[i+1]]*f;b+=LINEAR[d[i+2]]*f;c++;}
   const k=gy*w+gx;r/=c;g/=c;b/=c;Lr[k]=r;Lb[k]=b;V[k]=Math.cbrt(Math.max(0,.2126*r+.7152*g+.0722*b));
  }
  // Noise: robust spread of the Laplacian residual over the dark pixels, floored at one 8-bit step.
  const residual=[];for(let gy=1;gy<h-1;gy+=2)for(let gx=1;gx<w-1;gx+=2){const k=gy*w+gx;if(V[k]<.45)residual.push(Math.abs(V[k]-.25*(V[k-1]+V[k+1]+V[k-w]+V[k+w])));}
  residual.sort((a,b)=>a-b);const sigma=Math.max(1/255,residual.length?1.33*residual[residual.length>>1]:2/255),eps=(2.5*sigma+1/255)**2;
  // 1. De-block and de-speckle luminance. This clean luminance also decides where the lamp acts (bright gate, toe), so a
  //    rim of sunlit hair is lit smoothly instead of block by block.
  guidedSelf(V,w,h,r1,Math.max(eps,blockEps),Q,buffers);
  // Ownership: the person mask is refined on a coarse guide (≈ 1/512 of the frame per cell), and each cell decides on its
  // own, so a rim of hair against the sky was lit in loose squares. Smoothed over a cell and never widened (min with
  // itself), the mask keeps its outline and loses the squares; no light spreads onto the background.
  const cell=Math.max(1,Math.round(Math.max(W,H)/512/step)),own=people.map(p=>{
   if(!lit.includes(p))return null;const o=new Float32Array(n),b=p.at.bounds;
   for(let gy=0;gy<h;gy++)for(let gx=0;gx<w;gx++){const x=Math.min(box.x1-1,box.x0+Math.floor((gx+.5)*step)),y=Math.min(box.y1-1,box.y0+Math.floor((gy+.5)*step));o[gy*w+gx]=b&&(x<b.x0||x>b.x1||y<b.y0||y>b.y1)?0:clamp(p.at(x,y));}
   const [A,B,,,tmp]=buffers;boxMean(o,w,h,cell,A,tmp);boxMean(A,w,h,cell,B,tmp);
   // v174 edge: the shrink also took the outer cells of a dark subject against a bright background, a dark line round a
   // lifted silhouette. A shrunk cell keeps its full mask value only when its clean value is far closer to the subject
   // inside (fully owned cells close by) than to the background outside, and the two differ by a stop or more: the rim
   // of a dark cap against the sea. A cell that looks like the background (valley or sky showing through the outer
   // strands, which the mask half owns) is smoothed as before, so the lamp never lifts it into a bright rim.
   const keep=plan.edge>0?clamp(plan.edge):0;
   if(keep){
    const Ai=A,Ao=buffers[2],Bi=buffers[3],Bo=take(),M=take(),rr=Math.max(2,3*cell,2*r1);for(let k=0;k<n;k++)M[k]=Math.min(o[k],B[k]);
    const I=take(),O=take(),QI=take(),QO=take();for(let k=0;k<n;k++){I[k]=o[k]>=.98?1:0;O[k]=o[k]<=.02?1:0;QI[k]=Q[k]*I[k];QO[k]=Q[k]*O[k];}
    boxMean(I,w,h,rr,Ai,tmp);boxMean(QI,w,h,rr,Bi,tmp);boxMean(O,w,h,rr,Ao,tmp);boxMean(QO,w,h,rr,Bo,tmp);
    for(let k=0;k<n;k++){const m=M[k];if(!(o[k]>m)||Ai[k]<.02||Ao[k]<.02){o[k]=m;continue;}const mi=Bi[k]/Ai[k],mo=Bo[k]/Ao[k],di=Math.abs(Q[k]-mi),dq=Math.abs(Q[k]-mo),like=dq/(di+dq+1e-6),trust=smooth(.6,1.5,3*Math.abs(Math.log2((mo+1e-4)/(mi+1e-4))));o[k]=m+(o[k]-m)*keep*smooth(.55,.85,like)*trust;}
    give(Bo,M,I,O,QI,QO);return o;
   }
   for(let k=0;k<n;k++)o[k]=Math.min(o[k],B[k]);return o;
  });
  // The bright gate reads the brightest clean value close by (a small dilation, then softened). A pixel on the soft edge
  // between a white shirt and a dark arm is therefore treated as part of the shirt: without this, every such edge pixel
  // was darker than the gate and got the full lift, drawing a glowing outline round each bright shape (the X-ray rim).
  const T0=buffers[4],T1=buffers[5],rd=Math.max(1,r1);
  // v174 edge: a neighbour counts by how much the lit subject owns it (the pixel itself always counts), so a bright
  // background next to the subject no longer gates the subject's dark rim. The plain dilation is kept without edge.
  const edge=clamp(plan.edge||0);let Qn=Q,At=null;
  if(edge>.001){At=take();for(const o of own)if(o)for(let k=0;k<n;k++)At[k]=Math.max(At[k],o[k]);Qn=take();for(let k=0;k<n;k++)Qn[k]=Q[k]*(1-edge+edge*smooth(.25,.6,At[k]));}
  for(let y=0;y<h;y++){const o=y*w;for(let x=0;x<w;x++){let m=Q[o+x];for(let k=Math.max(0,x-rd);k<=Math.min(w-1,x+rd);k++)m=Math.max(m,Qn[o+k]);T0[o+x]=m;}}
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){let m=T0[y*w+x];for(let k=Math.max(0,y-rd);k<=Math.min(h-1,y+rd);k++)m=Math.max(m,At?T0[k*w+x]*(1-edge+edge*smooth(.25,.6,At[k*w+x])):T0[k*w+x]);T1[y*w+x]=m;}
  if(At){
   // The softening is weighted the same way, so it does not carry the background back in.
   const Wn=take(),P=take(),S=take();for(let k=0;k<n;k++){Wn[k]=1-edge+edge*smooth(.25,.6,At[k]);P[k]=T1[k]*Wn[k];}
   boxMean(P,w,h,rd,G,T0);boxMean(Wn,w,h,rd,S,T0);for(let k=0;k<n;k++){const q=Math.max(Q[k],S[k]>.02?G[k]/S[k]:T1[k]);G[k]=q*q*q;}give(Wn,P,S,At,Qn);
  }else{boxMean(T1,w,h,rd,G,T0);for(let k=0;k<n;k++){const q=Math.max(Q[k],G[k]);G[k]=q*q*q;}}
  // v169 retouch: the AI person mask has pinholes and torn patches where skin is dark and close to the background (an arm
  // in shade over grass). Each one was a spot the lamp skipped: a lifted arm came out mottled with dark specks. A closing
  // (fill, then shrink back) at face-detail scale finds them; a hole is filled in proportion to how much of it the mask
  // already half-owns, so a real gap of background (owned ≈ 0) between arm and body stays unlit. Outer edges are unchanged.
  const retouch=(plan.retouch||0)*amount,rf=Math.round(clamp(face*.15,2,24)),fills=retouch>.001?own.map(o=>{
   if(!o)return null;const [A,B]=buffers;slide(o,A,w,h,rf,false,true);slide(A,B,w,h,rf,true,true);slide(B,A,w,h,rf,false,false);slide(A,B,w,h,rf,true,false);
   const U=take();let some=false;for(let k=0;k<n;k++)if(B[k]>o[k]+1e-3){U[k]=retouch*(B[k]-o[k])*smooth(.08,.35,o[k]);if(U[k]>1e-3)some=true;}if(some)return U;give(U);return null;
  }):null;
  // Weight: the lift the lamp is about to give (smooth light map × field × permission), gated like the lamp, minus hair.
  const lamp=fieldSampler(plan,W,H),hair=people.map(p=>lit.includes(p)&&p.hairRegion?sampling(p.hairRegion,W,H):null),keys=keyLights(plan,W,H);let any=false;
  // v169: skin on arms and legs that is about to be lifted far (2–4 EV) shows every speck that much larger, and the lamp's
  // toe kept the darkest specks dark, so a lifted arm came out mottled. Like a retoucher's dust & scratches on lifted body
  // skin, those pixels get a speck clean; faces (eyes, brows, lips: within 1.5× the measured face) and hair keep the
  // gentle one. Only when every lit person's face is known, so an unmeasured face is never treated as body skin.
  const faces=lit.map(p=>p.face).filter(Boolean),Body=retouch>.001&&faces.length===lit.length?take():null;
  const near=(x,y)=>{let m=0;for(const f of faces){const u=((x+.5)/W-f.cx)/(f.rx*1.15),v=((y+.5)/H-f.cy)/(f.ry*1.15);m=Math.max(m,1-smooth(1,1.5,Math.hypot(u,v)));}return m;};
  // v168 pop: clothes and hair of the subject get local contrast (clarity); skin never does.
  const skinOf=popAmount>.001?people.map(p=>lit.includes(p)&&p.skinRegion?sampling(p.skinRegion,W,H):null):null,Wp=skinOf?take():null;
  for(let gy=0;gy<h;gy++)for(let gx=0;gx<w;gx++){
   const k=gy*w+gx,x=Math.min(box.x1-1,box.x0+Math.floor((gx+.5)*step)),y=Math.min(box.y1-1,box.y0+Math.floor((gy+.5)*step)),field=lamp(x,y),Y=G[k];let toe=smooth(.008,.06,gamma(Q[k]*Q[k]*Q[k])),est=0,hairy=0;
   let subject=0,skinny=0;
   for(let j=0;j<people.length;j++){if(!own[j])continue;const p=people[j],owned=fills&&fills[j]?Math.min(1,own[j][k]+fills[j][k]):own[j][k],a=smoothMaterial?lightShareY(p,owned,Y):owned;if(Wp){subject=Math.max(subject,owned);if(skinOf[j])skinny=Math.max(skinny,clamp(skinOf[j](x,y)*1.6));}if(!a)continue;
    const want=a*(p.ev+plan.flashEV+shift)*amount*field*brightGateY(p,Y)*p.confidence;let e=want*(p.light?p.light(x,y):1);
    if(keys&&keys[j]){const g=keys[j](x,y);if(g>.01)e+=plan.faceKey*g*Math.max(0,want-e);}
    est+=e;if(hair[j])hairy=Math.max(hairy,clamp(hair[j](x,y)));}
   // Hair keeps its strands (luminance mostly untouched) but loses the JPEG colour blocks the light would reveal.
   // On body skin a speck darker than its surroundings is not crushed black: the toe reads the clean surroundings there.
   if(Body){const place=(1-hairy)*(1-near(x,y));if(place>0){toe+=(smooth(.008,.06,gamma(G[k]))-toe)*place;Body[k]=retouch*smooth(.5,1.5,est*toe)*place;}}
   const lift=strength*smooth(.25,1.25,est*toe);Wc[k]=lift;Wt[k]=lift*(1-.7*hairy);if(lift>.01)any=true;
   if(Wp){Wp[k]=popAmount*subject*(1-skinny);if(Wp[k]>.01)any=true;}
  }
  if(debug)debug.clean={x0:box.x0,y0:box.y0,w,h,step,weight:Wt,sigma,radii:[r1,rc,r2],native,grid:native?grid:-1,pop:Wp,body:Body};
  // Up to eight maps are read at the same pixel: where to read is worked out once per pixel (v219).
  let sx=NaN,sy=NaN,ia=0,ib=0,ic=0,ie=0,fx=0,fy=0,gx=1,gy=1;
  const sample=(a,x,y)=>{
   if(step===1)return a[(y-box.y0)*w+x-box.x0];
   if(y!==sy){sy=y;sx=NaN;}
   if(x!==sx){sx=x;const u=clamp((x-box.x0+.5)/step-.5,0,w-1),v=clamp((y-box.y0+.5)/step-.5,0,h-1),x0=Math.floor(u),y0=Math.floor(v),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1)*w,o=y0*w;fx=u-x0;fy=v-y0;gx=1-fx;gy=1-fy;ia=o+x0;ib=o+x1;ic=y1+x0;ie=y1+x1;}
   return(a[ia]*gx+a[ib]*fx)*gy+(a[ic]*gx+a[ie]*fx)*fy;
  };
  const inside=(x,y)=>x>=box.x0&&x<box.x1&&y>=box.y0&&y<box.y1;
  if(!any){
   // v176 hairTone: nothing to clean, but the hair light still reads each strand against the clean local mean. Only that
   // mean is given; the lamp, its gates and the ownership stay exactly as without a clean pass.
   if(!(plan.hairTone>0&&plan.hairLight>0&&hair.some(Boolean)))return null;
   const local=guidedSelf(Q,w,h,r2,Math.max(eps*4,.045*.045),buffers[5],buffers);
   return{at(){return false;},gate(){return -1;},base(x,y){if(!inside(x,y))return -1;const v=sample(local,x,y);return v*v*v;},owned(){return 1;},fill(){return 0;}};
  }
  // 2. Shading: face-scale detail over an edge-aware base, raised with the coming light (undoes the camera's toe).
  if(Body){
   // Only skin: the person's measured skin colour (chromaticity of the 8-bit values, as the lamp's skin tone uses), read
   // from a softened copy so a speck's own colour does not decide. Clothes keep their weave, prints and seams.
   const [Ar,Ag,Ab,Tr,Tg,tmp]=buffers;for(let k=0;k<n;k++){Tr[k]=Lr[k];Tg[k]=Math.max(0,(V[k]*V[k]*V[k]-.2126*Lr[k]-.0722*Lb[k])/.7152);}
   boxMean(Tr,w,h,r1,Ar,tmp);boxMean(Tg,w,h,r1,Ag,tmp);boxMean(Lb,w,h,r1,Ab,tmp);const tones=lit.map(p=>p.skinColor).filter(Boolean);
   for(let k=0;k<n;k++){if(Body[k]<.01){Body[k]=0;continue;}const r=gamma(Ar[k])*255,g=gamma(Ag[k])*255,b=gamma(Ab[k])*255,sum=r+g+b;let like=0;if(sum>0)for(const t of tones)like=Math.max(like,similarity(r/sum,g/sum,b/sum,t));Body[k]*=smooth(.15,.6,like);}
  }
  if(Body&&Body.some(v=>v>.01)){
   // Dust & scratches on lifted body skin: a small median takes out the specks (an edge-aware filter keeps them, they
   // are high-contrast), then the usual de-block on top. Weighted by the coming lift; never on faces or hair.
   const rm=Math.round(clamp(Math.max(face*.045,native?2/step:0),1,3)),M=take(),win=new Float32Array((2*rm+1)**2);M.set(V);
   for(let gy=0;gy<h;gy++)for(let gx=0;gx<w;gx++){const k=gy*w+gx;if(Body[k]<.01)continue;let c=0;
    for(let y=Math.max(0,gy-rm);y<=Math.min(h-1,gy+rm);y++)for(let x=Math.max(0,gx-rm);x<=Math.min(w-1,gx+rm);x++){const v=V[y*w+x];let i=c++;while(i>0&&win[i-1]>v){win[i]=win[i-1];i--;}win[i]=v;}
    M[k]=c&1?win[c>>1]:.5*(win[(c>>1)-1]+win[c>>1]);}
   const strong=guidedSelf(M,w,h,r1,Math.max(eps,blockEps),take(),buffers);for(let k=0;k<n;k++)if(Body[k]>0)Q[k]+=(strong[k]-Q[k])*Body[k];give(M,strong);
  }
  const base=guidedSelf(Q,w,h,r2,Math.max(eps*4,.045*.045),buffers[5],buffers);
  // The edge-aware base is kept: the hair light reads each strand against it.
  const local=take();local.set(base);
  for(let k=0;k<n;k++){const boost=.55*Wt[k]+(Wp?.7*Wp[k]:0);Q[k]=Math.max(0,base[k]+(Q[k]-base[k])*(1+boost));}
  // 3. Chroma (cube-root differences) filtered with the luminance as guide: speckle goes, colour stops at real edges.
  const [M,S,T,U,X,tmp]=buffers;boxMean(V,w,h,rc,M,tmp);for(let k=0;k<n;k++)T[k]=V[k]*V[k];boxMean(T,w,h,rc,S,tmp);for(let k=0;k<n;k++)S[k]=Math.max(0,S[k]-M[k]*M[k]);
  const cR=take(),cB=take();for(let k=0;k<n;k++){cR[k]=Math.cbrt(Lr[k])-V[k];cB[k]=Math.cbrt(Lb[k])-V[k];}
  const fR=guidedBy(V,M,S,cR,w,h,rc,eps,take(),[T,U,X,tmp]),fB=guidedBy(V,M,S,cB,w,h,rc,eps,cR,[T,U,X,tmp]);
  // Rebuild linear RGB with the clean luminance; the correction is weighted by the coming lift.
  const dr=Lr,dg=V,db=Lb;
  for(let k=0;k<n;k++){
   const wl=Wp?Math.max(Wt[k],Wp[k]):Wt[k],wc=Wc[k];if(wc<1e-4&&wl<1e-4){dr[k]=0;dg[k]=0;db[k]=0;continue;}
   const v0=V[k],Y0=v0*v0*v0,r0=Lr[k],b0=Lb[k],g0=Math.max(0,(Y0-.2126*r0-.0722*b0)/.7152);
   const q=v0+(Q[k]-v0)*wl,cr0=Math.cbrt(r0)-v0,cb0=Math.cbrt(b0)-v0,Y1=q*q*q,r1=Math.max(0,q+cr0+(fR[k]-cr0)*wc)**3,b1=Math.max(0,q+cb0+(fB[k]-cb0)*wc)**3;
   const g1=Math.max(0,(Y1-.2126*r1-.0722*b1)/.7152);
   dr[k]=r1-r0;dg[k]=g1-g0;db[k]=b1-b0;
  }
  return{
   at(x,y,out){
    if(!inside(x,y))return false;out[0]=sample(dr,x,y);out[1]=sample(dg,x,y);out[2]=sample(db,x,y);
    const L=fine?fine[(y-box.y0)*bw+x-box.x0]:0;if(L){const f=2**(L/4096*sample(Wt,x,y))-1,i=(y*W+x)*4;out[0]+=LINEAR[d[i]]*f;out[1]+=LINEAR[d[i+1]]*f;out[2]+=LINEAR[d[i+2]]*f;}
    return true;
   },
   // Clean linear luminance for the lamp's gates, or -1 outside the cleaned region.
   gate(x,y){return inside(x,y)?sample(G,x,y):-1;},
   // Clean edge-aware local mean (linear luminance), or -1 outside.
   base(x,y){if(!inside(x,y))return -1;const v=sample(local,x,y);return v*v*v;},
   // Smoothed ownership of person j (1 = no limit outside the region or for an unlit person).
   owned(j,x,y){return own[j]&&inside(x,y)?sample(own[j],x,y):1;},
   // v169: how much of a pinhole in person j's mask is filled here (0 elsewhere and without retouch).
   fill(j,x,y){return fills&&fills[j]&&inside(x,y)?sample(fills[j],x,y):0;}
  };
 }
 // v213: plan of the whole-body lamp from what the descriptor carries (regions and face ovals), measured on the pixels this
 // pass receives. Kept for the last few frames: moving a slider does not measure again.
 const deepPlans=[],DEEP_GRID=384,DEEP_GUIDE=640,DEEP_SPILL=.5,DEEP_CLOTH=.5;
 function deepGuide(image){
  const {width:W,height:H,data:d}=image,k=Math.min(1,DEEP_GUIDE/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),out=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++){const y0=Math.floor(y*H/h),y1=Math.max(y0+1,Math.floor((y+1)*H/h));for(let x=0;x<w;x++){const x0=Math.floor(x*W/w),x1=Math.max(x0+1,Math.floor((x+1)*W/w));let r=0,g=0,b=0,n=0;for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){const i=(yy*W+xx)*4;r+=d[i];g+=d[i+1];b+=d[i+2];n++;}const j=(y*w+x)*4;out[j]=r/n+.5;out[j+1]=g/n+.5;out[j+2]=b/n+.5;out[j+3]=255;}}
  return{data:out,width:w,height:h};
 }
 function deepField(plan,image){
  const Person=getPerson?.();if(typeof Person?.measure!=='function'||!plan.people.length)return null;
  const guide=deepGuide(image);let hash=0x811c9dc5|0;for(let i=0;i<guide.data.length;i++)hash=Math.imul(hash^guide.data[i],16777619);
  const key=image.width+'x'+image.height+':'+hash+':'+!!plan.flash+!!plan.even+(plan.group?'g':'')+JSON.stringify(plan.people.map(p=>[p.permission,p.skinRegion,p.hairRegion,p.face])),known=deepPlans.findIndex(e=>e.key===key);
  if(known>=0){const [entry]=deepPlans.splice(known,1);deepPlans.unshift(entry);return entry.field;}
  const k=Math.min(1,DEEP_GRID/Math.max(image.width,image.height)),w=Math.max(2,Math.round(image.width*k)),h=Math.max(2,Math.round(image.height*k)),n=w*h,maps={width:w,height:h,foreground:new Uint8Array(n),skin:new Uint8Array(n),hair:new Uint8Array(n)};
  for(const p of plan.people)for(const [name,region]of [['foreground',p.permission],['skin',p.skinRegion],['hair',p.hairRegion]]){if(!region)continue;const at=sampling(region,w,h),o=maps[name];
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=Math.round(255*clamp(at(x,y)*1.25)),j=y*w+x;if(v>o[j])o[j]=v;}}
  const faces=plan.people.filter(p=>p.face).map(({face:f})=>Array.from({length:24},(_,i)=>({x:f.cx+f.rx*Math.cos(i*Math.PI/12),y:f.cy+f.ry*Math.sin(i*Math.PI/12)})));let matte=null;
  try{matte=getRim?.()?.base?.(maps,guide)||null;}catch{matte=null;}
  const field=Person.measure(guide,maps,faces,matte,{trusted:true,...(plan.group?{group:1}:{}),goal:plan.group?plan.flash?.49:.47:plan.even?plan.flash?.46:.43:plan.flash?.44:.40});deepPlans.unshift({key,field});deepPlans.length=Math.min(deepPlans.length,3);return field;
 }
 // Lights the people, then runs the rest of the plan (scene exposure, flash, surround) with every person lamp at zero.
 function applyDeep(image,plan,{amount,brightness,area,debug,draft}){
  const Person=getPerson?.(),field=deepField(plan,image),d=image.data,before=area||debug?new Uint8ClampedArray(d):null;
  if(field){
   // What the scene steps below add or take is settled here, so a face ends at its own level: a held-down scene (flash)
   // gives the person the same amount back, a scene lift is taken off the lamp.
   const shift=brightness*plan.brightnessEV-(plan.ambientEV||0)-Math.max(0,plan.sceneEV||0),t=plan.keyWarmth||0,tint=[field.tint[0]*(1+.3*t),field.tint[1]*(1+.05*t),field.tint[2]*(1-.3*t)],ev=field.field.map(v=>v>.02?clamp(v*plan.deep+shift,0,Person.MAX_EV+1):0);
   // A lamp for the person: the dark things round them join in half as much as with the film colours, and
   // cloth that is all but black opens half as far (at full strength its few grey levels turn to mist).
   Person.render(image,{...field,field:ev,tint,spill:plan.group?field.spill:field.spill.map(v=>v*DEEP_SPILL)},{amount,cloth:DEEP_CLOTH,even:plan.even||0,warm:t});
   if(area)for(let y=0,i=0;y<image.height;y++)for(let x=0;x<image.width;x++,i+=4){const a=clamp(Number(area(x,y))||0);if(a<1)for(let c=0;c<3;c++)d[i+c]=before[i+c]+(d[i+c]-before[i+c])*a;}
  }
  const rest={...plan,people:plan.people.map(p=>({...p,ev:0})),flashEV:0};for(const key of ['deep','even','group','skinTone','faceLight','restoreFirst','hairLight','faceKey','retouch','keyWarmth','hairTone','skinEdge','fill'])delete rest[key];
  if(rest.sceneEV||rest.ambientEV||rest.flash||rest.pop||rest.halo||debug)apply(image,rest,{amount,brightness:0,area,debug,draft});
  if(debug){const maps=debugMaps(debug,image.width,image.height),Y=(p,i)=>.2126*LINEAR[p[i]]+.7152*LINEAR[p[i+1]]+.0722*LINEAR[p[i+2]];if(maps)for(let n=0,i=0;i<d.length;n++,i+=4){maps.effectiveEV[n]=Math.log2((Y(d,i)+1e-8)/(Y(before,i)+1e-8));maps.budgetEV[n]=Math.max(maps.budgetEV[n],maps.effectiveEV[n]);}}
  return image;
 }
 function apply(image,descriptor,{amount=1,brightness=0,area=null,debug=null,draft=false}={}){
  amount=clamp(Number(amount)||0);brightness=clamp(Number(brightness)||0,-1,1);
  if(!descriptor||!amount)return image;
  const plan=validate(descriptor),W=image?.width,H=image?.height,d=image?.data;
  if(!Number.isInteger(W)||!Number.isInteger(H)||W<1||H<1||!d||d.length!==W*H*4)fail();
  if(!Scope?.weight)throw new Error('Chưa tải công cụ vùng cứu sáng.');
  if(plan.deep&&plan.people.length&&getPerson?.()?.render)return applyDeep(image,plan,{amount,brightness,area,debug,draft});
  // The first active pass freezes a small pre-processing guide for the whole group.
  // Smoothed material evidence always needs a guide, even without a group key.
  const reference=referenceFor(plan,image)||(regional(plan.material)&&plan.stage==='light'?buildReference(plan,image,null):null);
  // Interactive previews omit expensive residual work; the retained guide is still
  // captured before any later pass. Release/export render the complete recipe.
  // A drag preview skips the slow texture passes (v179 Lấy nét too); the settled frame and the export run them.
  if(draft===true&&(plan.stage==='noise'||plan.stage==='detail'||plan.stage==='focus'))return image;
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
  // v167: the pixels this lamp lifts are cleaned and re-contrasted in float first (restoreFirst); absent = as before.
  const clean=plan.restoreFirst||plan.pop?clarify(d,W,H,plan,people,{amount,shift:brightnessShift,smoothMaterial,debug}):null,cleanRGB=new Float64Array(3),shaded=new Float64Array(3);
  // v168 hair light: like a retoucher's hair light, the strands that already catch light (brighter than their clean local
  // mean) get most of it, the gaps between them little and pure black none, so hair shines instead of turning grey.
  const keys=keyLights(plan,W,H),hairLight=(plan.hairLight||0)*amount,hairAt=hairLight>.001?plan.people.map(p=>p.hairRegion?sampling(p.hairRegion,W,H):null):null,strands=clamp(plan.hairTone||0);
  // v231: a pixel nobody owns only takes the scene's exposure, which depends on its brightest channel and its own value: the
  // answers are listed once (scene[brightest*256+value]); usual[brightest] = 0 where the warm light's guard below would act.
  const sceneGain=2**sceneEV,ambientGain=2**ambientEV,sceneOf=peak=>(sceneEV?exposureScale(peak,sceneEV,sceneGain):1)*(ambientEV&&peak<=.45?ambientGain:ambientScale(peak,ambientEV));
  const scene=new Uint8Array(65536),usual=new Uint8Array(256),owned=new Float64Array(people.length);
  if(!maps&&!area)for(let m=0;m<256;m++){const peak=LINEAR[m],scale=sceneOf(peak);if((plan.warmth||plan.keyWarmth)&&peak*scale>.984&&peak<.999999)continue;usual[m]=1;for(let v=0;v<=m;v++){const a=LINEAR[v],b=a+(a*scale-a)*1;scene[m*256+v]=Math.abs(b-a)>1e-12?byteOf(clamp(b)):v;}}
  for(let y=Y0;y<=Y1;y++){for(let x=X0;x<=X1;x++){
   const n=y*W+x,i=n*4;if(!d[i+3])continue;
   const allowed=area?clamp(Number(area(x,y))||0):1;if(allowed===0&&!maps)continue;
   const R0=LINEAR[d[i]],G0=LINEAR[d[i+1]],B0=LINEAR[d[i+2]];let R=R0,G=G0,B=B0;
   const cleaned=clean&&clean.at(x,y,cleanRGB)&&(cleanRGB[0]!==0||cleanRGB[1]!==0||cleanRGB[2]!==0);let any=cleaned;
   for(let j=0;j<people.length;j++){const p=people[j],box=p.at.bounds,v=owned[j]=box&&(x<box.x0||x>box.x1||y<box.y0||y>box.y1)?0:clean?(plan.retouch?Math.min(1,Math.min(clamp(p.at(x,y)),clean.owned(j,x,y))+clean.fill(j,x,y)):Math.min(clamp(p.at(x,y)),clean.owned(j,x,y))):clamp(p.at(x,y));if(v)any=true;}
   if(!any){const r=d[i],g=d[i+1],b=d[i+2],m=r>g?(r>b?r:b):(g>b?g:b);if(usual[m]){d[i]=scene[m*256+r];d[i+1]=scene[m*256+g];d[i+2]=scene[m*256+b];continue;}}
   if(cleaned){R=Math.max(0,R0+cleanRGB[0]);G=Math.max(0,G0+cleanRGB[1]);B=Math.max(0,B0+cleanRGB[2]);}
   const peak=Math.max(R,G,B);
   const materialRGB=readReference?readReference(x,y,referenceRGB):null,mr=materialRGB?materialRGB[0]:d[i],mg=materialRGB?materialRGB[1]:d[i+1],mb=materialRGB?materialRGB[2]:d[i+2],luma=(mr*.2126+mg*.7152+mb*.0722)/255;
   const dx=X[x]*aspect,dy=(y+.5)/H-plan.field.cy,fx=(dx*cs+dy*sn)/(plan.field.rx*aspect),fy=(-dx*sn+dy*cs)/plan.field.ry;
   const lamp=Math.exp((fx*fx+fy*fy)*fieldPower),signal=smooth(.004,.04,luma),darkMaterial=.08+.92*smooth(.025,.30,luma),sceneScale=sceneOf(peak),basePeak=peak*sceneScale;
   if(maps)maps.field[n]=lamp;if(allowed===0)continue;
   let total=0,matSum=0;const gateY=clean?clean.gate(x,y):-1;
   for(let j=0;j<people.length;j++){
    // v159 ('smooth'): inside the uncertain band the EV fades with coverage as
    // well (spec 5.3.4: lower gain where the edge is uncertain), so a strong lamp
    // never paints a bright rim onto a background pixel the mask only half owns.
    const p=people[j],own=owned[j],a=smoothMaterial?(gateY>=0?lightShareY(p,own,gateY):lightShare(p,own,d[i],d[i+1],d[i+2])):own;alpha[j]=a;if(!a){exposure[j]=0;continue;}
    // Smooth: the regional map holds material and noise. Per pixel, only the
    // pixel's own value acts, as a tone curve that cannot draw blocks: a toe keeps
    // crushed black (no data, only JPEG noise) black, and a pixel far brighter
    // than the person's materials (sun rim, glint) receives no flash.
    const regional=smoothMaterial&&!!p.light,response=regional?p.light(x,y)*(gateY>=0?brightGateY(p,gateY)*footOf(.2126*R+.7152*G+.0722*B):brightGate(p,d[i],d[i+1],d[i+2])*smooth(.008,.06,(d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722)/255)):materialResponse(p,mr,mg,mb,luma,darkMaterial),snr=regional?1:1/(1+(p.noise/Math.max(.025,luma)*3)**2);
    const energy=(p.ev+plan.flashEV+brightnessShift)*amount;let ev=energy*lamp*response*(regional?1:signal)*snr*p.confidence*(smoothMaterial?a:1);
    if(keys&&keys[j]){const g=keys[j](x,y);if(g>.01){const gates=(gateY>=0?brightGateY(p,gateY):brightGate(p,d[i],d[i+1],d[i+2]))*footOf(.2126*R+.7152*G+.0722*B),want=energy*lamp*p.confidence*a*gates;ev+=plan.faceKey*g*Math.max(0,want-ev);}}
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
   if(plan.keyWarmth&&coverage&&evSum>0){
    // v171: the added light in the key light's colour (warm: more red, a little more green, less blue), same luminance.
    const t=plan.keyWarmth,ar=rr-R*sceneScale,ag=gg-G*sceneScale,ab=bb-B*sceneScale,cr=ar*(1+.45*t),cg=ag*(1+.08*t),cb=ab*(1-.45*t),before=ar*.2126+ag*.7152+ab*.0722,after=cr*.2126+cg*.7152+cb*.0722,k=after>0?before/after:1;
    if(before>0){rr=R*sceneScale+cr*k;gg=G*sceneScale+cg*k;bb=B*sceneScale+cb*k;}
   }
   if(hasBalance&&coverage&&signal>0){
    // Colour is computed on each unmasked lit contribution before ownership is
    // mixed. Permission is consumed once, never reapplied to a lit pixel.
    const sum=mr+mg+mb,cr=sum?mr/sum:1/3,cg=sum?mg/sum:1/3,cb=sum?mb/sum:1/3,observed=materialLuminance(mr,mg,mb);let dr=0,dg=0,db=0;
    for(let j=0;j<people.length;j++)if(alpha[j]&&balances[j]&&exposure[j]>1e-8){
     const p=people[j],skin=similarity(cr,cg,cb,p.skinColor)*intensityLikelihood(observed,p.skinColor),weight=alpha[j]/divisor*skin*lamp*amount*p.confidence*(1-smooth(.72,.95,luma));if(weight<1e-7)continue;
     const gain=sceneScale*exposureScale(basePeak,exposure[j]),pr=R*gain,pg=G*gain,pb=B*gain,tables=balances[j];
     let qr=linearSample(tables[0][byteOf(clamp(pr))]),qg=linearSample(tables[1][byteOf(clamp(pg))]),qb=linearSample(tables[2][byteOf(clamp(pb))]);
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
     const k=w*smooth(.15,1.1,lift)*(1-smooth(.72,.95,luma));if(k>.002){Skin.shadeTo(shaded,rr,gg,bb,k,Math.max(0,plan.warmth||0)+1.5*Math.max(0,plan.keyWarmth||0));rr=shaded[0];gg=shaded[1];bb=shaded[2];}}
   }
   if(hairAt&&coverage){
    let hw=0;for(let j=0;j<people.length;j++)if(alpha[j]&&hairAt[j])hw=Math.max(hw,alpha[j]/divisor*clamp(hairAt[j](x,y)*1.4));
    if(hw>.002){
     const Y=R*.2126+G*.7152+B*.0722,local=clean?clean.base(x,y):-1;let share;
     if(strands){
      // v176: strands brighter than the clean local mean get the light; a gap darker than it keeps a little only where
      // the hair has strand texture; flat hair (within a few percent of its mean) is left as it is.
      const t=local>0?Math.log2((Y+1e-5)/(local+1e-5)):0;share=strands*(smooth(.04,.6,t)+.3*smooth(.12,.35,-t))+(1-strands)*(.3+.7*(local>0?smooth(.85,1.6,Y/(local+1e-5)):smooth(.012,.06,Y)));
     }else share=.3+.7*(local>0?smooth(.85,1.6,Y/(local+1e-5)):smooth(.012,.06,Y));
     const ev=hairLight*1.8*hw*lamp*share*smooth(.001,.008,Y)*(1-smooth(.25,.6,Y));
     if(ev>.003){const g=exposureScale(Math.max(rr,gg,bb),ev)-1;rr+=rr*g*1.06;gg+=gg*g;bb+=bb*g*.86;}
    }
   }
   if((plan.warmth||plan.keyWarmth)&&Math.max(rr,gg,bb)>.985&&peak<.999999){let guard=1;if(rr>R)guard=Math.min(guard,Math.max(0,.985-R)/(rr-R));if(gg>G)guard=Math.min(guard,Math.max(0,.985-G)/(gg-G));if(bb>B)guard=Math.min(guard,Math.max(0,.985-B)/(bb-B));rr=R+(rr-R)*guard;gg=G+(gg-G)*guard;bb=B+(bb-B)*guard;}
   rr=R0+(rr-R0)*allowed;gg=G0+(gg-G0)*allowed;bb=B0+(bb-B0)*allowed;
   if(maps){const before=R0*.2126+G0*.7152+B0*.0722,after=rr*.2126+gg*.7152+bb*.0722;maps.field[n]=lamp;maps.coverage[n]=coverage*allowed;maps.budgetEV[n]=(sceneEV+evSum)*allowed;maps.effectiveEV[n]=Math.log2((after+1e-8)/(before+1e-8));maps.material[n]=total?matSum/total:0;maps.protection[n]=signal;}
   if(Math.abs(rr-R0)>1e-12)d[i]=byteOf(clamp(rr));if(Math.abs(gg-G0)>1e-12)d[i+1]=byteOf(clamp(gg));if(Math.abs(bb-B0)>1e-12)d[i+2]=byteOf(clamp(bb));
  }}
  if(plan.flash)filmFlash(d,W,H,plan,people,{amount,shift:brightnessShift,area});
  else if(plan.fill)filmFlash(d,W,H,{...plan,flash:plan.fill},people,{amount,shift:brightnessShift,area,fill:true});
  if(plan.pop||plan.flash||plan.halo)surround(d,W,H,plan,people,amount*((plan.pop||0)+.35*(plan.flash||0)),area,amount*(plan.halo||0));
  return image;
 }
 // v173 film flash. Measured on the user's three film references (OKLab, face inner ellipse): the face sits at L .76–.79
 // (this lamp left faces at .40–.65), its large-scale shading spread is small (std .02–.05), skin texture is fine
 // (.018–.022 at a common face size), chroma is low and pink (C/L .05–.08, hue 24–37°; the lamp gave .09–.15 at 46°),
 // and the face stands .32–.41 above its surroundings. Per face, on a grid over three face radii:
 //  1. exposure: the whole face is taken to the target level, and its shading toward the face's own mean (a flat
 //     frontal fill: shadows get more than highlights). The base is a skin-weighted mean of log luminance at a quarter of
 //     the face, so eyes, brows and lips get the same gain as the skin round them and keep their contrast;
 //  2. skin: small luminance ripples (pores, blotches, JPEG noise) on the skin are flattened, edges (eyes, lashes, lips,
 //     the face outline) kept;
 //  3. a film shoulder on the luminance: a bright forehead rolls into warm white instead of clipping a channel;
 //  4. colour: skin hue turns toward clear peach-pink (warmer with Sắc đèn), chroma toward the film's, the brightest
 //     skin a little paler still;
 //  5. (in apply) the surround burn gets stronger: the flash falls off behind the subject.
 function toLab(r,g,b,o){const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);o[0]=.2104542553*l+.793617785*m-.0040720468*s;o[1]=1.9779984951*l-2.428592205*m+.4505937099*s;o[2]=.0259040371*l+.7827717662*m-.808675766*s;return o;}
 function fromLab(L,a,b,o){const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;o[0]=4.0767416621*l-3.3077115913*m+.2309699292*s;o[1]=-1.2684380046*l+2.6097574011*m-.3413193965*s;o[2]=-.0041960863*l-.7034186147*m+1.707614701*s;return o;}
 const FLASH_CAP=160000,FLASH_TARGET=.42;
 function filmFlash(d,W,H,plan,people,{amount,shift,area,fill=false}){
  const strength=plan.flash*clamp(amount*1.25);if(!(strength>.001))return;
  const warm=clamp(plan.keyWarmth||0),hueT=(28+22*warm)*Math.PI/180,clT=.07+.035*warm,lab=new Float64Array(3),rgb=new Float64Array(3);
  const target=Math.log2(FLASH_TARGET)+shift+1.2*Math.max(0,amount-.8);
  for(let j=0;j<people.length;j++){
   const p=people[j],f=p.face;if(!f||!(p.confidence>0))continue;
   const cx=f.cx*W,cy=f.cy*H,rx=Math.max(2,f.rx*W*1.25),ry=Math.max(2,f.ry*H*1.25);
   const x0=Math.max(0,Math.floor(cx-2.3*rx)),x1=Math.min(W,Math.ceil(cx+2.3*rx)),y0=Math.max(0,Math.floor(cy-2.3*ry)),y1=Math.min(H,Math.ceil(cy+2.3*ry)),bw=x1-x0,bh=y1-y0;if(bw<4||bh<4)continue;
   const step=Math.max(1,Math.ceil(Math.sqrt(bw*bh/FLASH_CAP))),w=Math.ceil(bw/step),h=Math.ceil(bh/step),n=w*h;
   const skinAt=p.skinRegion?sampling(p.skinRegion,W,H):null,hairAt=p.hairRegion?sampling(p.hairRegion,W,H):null;
   const Lg=new Float32Array(n),Ws=new Float32Array(n),We=new Float32Array(n),Sk=new Float32Array(n),A=new Float32Array(n),B=new Float32Array(n),T=new Float32Array(n),Kn=plan.hairTone>0?new Float32Array(n):null;
   let sw=0,sl=0,sa=0,sb=0,sc=0;
   for(let gy=0;gy<h;gy++)for(let gx=0;gx<w;gx++){
    const k=gy*w+gx,xa=x0+gx*step,ya=y0+gy*step;let r=0,g=0,b=0,c=0;
    for(let y=ya;y<Math.min(y1,ya+step);y++)for(let x=xa;x<Math.min(x1,xa+step);x++){const i=(y*W+x)*4;r+=LINEAR[d[i]];g+=LINEAR[d[i+1]];b+=LINEAR[d[i+2]];c++;}
    r/=c;g/=c;b/=c;const Y=.2126*r+.7152*g+.0722*b;Lg[k]=Math.log2(Y+1e-4);
    const x=Math.min(x1-1,xa+(step>>1)),y=Math.min(y1-1,ya+(step>>1)),u=(x+.5-cx)/rx,v=(y+.5-cy)/ry,q=u*u+v*v,own=clamp(p.at(x,y)),hair=hairAt?clamp(hairAt(x,y)*1.4):0,skin=skinAt?clamp(skinAt(x,y)*1.6):(q<.8?1:0);
    We[k]=Math.exp(-.5*q*q)*own*(1-.35*hair);Sk[k]=skin*own*(1-hair);if(Kn)Kn[k]=Math.max(skin*(1-hair),q<.5?1:0);Ws[k]=Sk[k]*smooth(.0004,.004,Y)*(q<2.2?1:0);
    if(q<1&&Ws[k]>.05){toLab(r,g,b,lab);const wgt=Ws[k];sw+=wgt;sl+=wgt*Lg[k];sa+=wgt*lab[1];sb+=wgt*lab[2];sc+=wgt*Math.hypot(lab[1],lab[2])/Math.max(.05,lab[0]);}
   }
   if(sw<4)continue;
   const faceLog=sl/sw,faceHue=Math.atan2(sb,sa),faceCL=sc/sw,need=fill?clamp(target-faceLog,0,.5):clamp(target-faceLog,-.35,2);
   // v176 hairTone: an owned cell that is not skin and sits most of a stop below the face (dark hair, a dark coat beside
   // the face) gets up to 80 % less of the face's gain; skin and the face's centre keep all of it.
   if(Kn)for(let k=0;k<n;k++)We[k]*=1-.8*plan.hairTone*(1-Kn[k])*smooth(.3,1.2,faceLog-Lg[k]);
   // Skin-weighted base at a quarter of the face (three box passes ≈ a Gaussian).
   const rb=Math.max(1,Math.round(.25*Math.min(rx,ry)/step)),rs=Math.max(1,Math.round(.04*Math.min(rx,ry)/step));
   for(let k=0;k<n;k++){A[k]=Ws[k]*Lg[k];B[k]=Ws[k];}
   for(let pass=0;pass<3;pass++){boxMean(A,w,h,rb,A,T);boxMean(B,w,h,rb,B,T);}
   // Gain (log2) per cell: the face to the target, its shading 70 % of the way to the face mean; never past maxEV.
   const flat=.7,G=A;
   for(let k=0;k<n;k++){const base=B[k]>1e-3?A[k]/B[k]:faceLog,mix=smooth(1e-3,.05,B[k]),gain=fill?need+flat*mix*Math.max(0,faceLog-base):need-flat*mix*(base-faceLog);G[k]=We[k]*strength*clamp(gain,-.6,plan.maxEV);}
   for(let pass=0;pass<2;pass++)boxMean(G,w,h,Math.max(1,rb>>1),G,T);
   // v222 hairline: the soft light above also spread over the hair at the forehead (hazy photos show it as a pink veil with
   // the baby hairs smoothed away). Inside the blurred hair map the light and the skin work end at the hairline and fade
   // inwards, over the forehead only; the smoothing also stays off the strip where the fine hairs lie.
   const Hn=hairAt&&plan.skinEdge>0?new Float32Array(n):null,Hs=Hn?new Float32Array(n):null;
   if(Hn){
    for(let gy=0;gy<h;gy++)for(let gx=0;gx<w;gx++){const k=gy*w+gx;Hn[k]=clamp(hairAt(Math.min(x1-1,x0+gx*step+(step>>1)),Math.min(y1-1,y0+gy*step+(step>>1)))*1.4);}
    Hs.set(Hn);const near=Math.max(1,Math.round(.14*Math.min(rx,ry)/step)),strip=Math.max(1,Math.round(.16*Math.min(rx,ry)/step));
    for(let pass=0;pass<2;pass++){boxMean(Hn,w,h,near,Hn,T);boxMean(Hs,w,h,strip,Hs,T);}
    for(let k=0;k<n;k++){const e=plan.skinEdge,skin=1-e*smooth(.02,.5,Hn[k]);G[k]*=skin;Sk[k]*=skin;Hs[k]=1-e*smooth(.01,.3,Hs[k]);}
   }
   // Fine base for the skin ripples (log luminance at pore scale).
   const S=B;S.set(Lg);for(let pass=0;pass<2;pass++)boxMean(S,w,h,rs,S,T);
   const sample=(a,x,y)=>{
    if(step===1)return a[(y-y0)*w+x-x0];
    const uu=clamp((x-x0+.5)/step-.5,0,w-1),vv=clamp((y-y0+.5)/step-.5,0,h-1),gx0=Math.floor(uu),gy0=Math.floor(vv),gx1=Math.min(w-1,gx0+1),gy1=Math.min(h-1,gy0+1),fx=uu-gx0,fy=vv-gy0;
    return(a[gy0*w+gx0]*(1-fx)+a[gy0*w+gx1]*fx)*(1-fy)+(a[gy1*w+gx0]*(1-fx)+a[gy1*w+gx1]*fx)*fy;
   };
   let dh=hueT-faceHue;dh=Math.atan2(Math.sin(dh),Math.cos(dh));dh=clamp(dh,-.45,.45);
   const chromaRatio=clT/Math.max(.02,faceCL),knee=.42,room=.36,cap=.985;
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const g=sample(G,x,y),skin=sample(Sk,x,y);if(Math.abs(g)<.002&&skin<.01)continue;
    const i=(y*W+x)*4;if(!d[i+3])continue;const allowed=area?clamp(Number(area(x,y))||0):1;if(!allowed)continue;
    const R0=LINEAR[d[i]],G0=LINEAR[d[i+1]],B0=LINEAR[d[i+2]],Y0=.2126*R0+.7152*G0+.0722*B0,l0=Math.log2(Y0+1e-4);
    // Skin ripples: small departures from the pore-scale base are flattened; edges (> ~.3 stop) are kept.
    const detail=l0-sample(S,x,y),soften=fill?0:.65*strength*skin*sample(We,x,y)*(Hs?sample(Hs,x,y):1)*(1-smooth(.08,.32,Math.abs(detail)));
    // Film shoulder: bright skin rolls toward a soft ceiling (L ≈ .92) instead of clipping; never darker than the source.
    const delta=g-soften*detail,raw=Y0*2**delta;let Y1=raw>knee?knee+room*(-Math.expm1(-(raw-knee)/room)):raw;Y1=Math.max(Y1,Math.min(Y0,raw));
    const scale=Y0>1e-6?Y1/Y0:1;let r=R0*scale,gg=G0*scale,b=B0*scale;
    const wc=fill?0:strength*skin*clamp(sample(We,x,y)*1.4),top=Math.max(r,gg,b);
    // Lips, blush and make-up (far more colourful than the face's skin) keep their colour.
    const vivid=wc>.002||top>cap?smooth(1.5,2.3,(toLab(R0,G0,B0,lab),Math.hypot(lab[1],lab[2])/Math.max(.05,lab[0])/Math.max(.02,faceCL))):0;
    // A channel past white: skin turns toward warm white (less colour), a colourful pixel is dimmed instead.
    if(top>cap&&top>Y1){const t=(cap-Y1)/(top-Y1),f=cap/top;r=(Y1+(r-Y1)*t)*(1-vivid)+r*f*vivid;gg=(Y1+(gg-Y1)*t)*(1-vivid)+gg*f*vivid;b=(Y1+(b-Y1)*t)*(1-vivid)+b*f*vivid;}
    if(wc>.002){
     toLab(Math.max(0,r),Math.max(0,gg),Math.max(0,b),lab);const L=lab[0],wk=wc*(1-vivid);let turn=dh*.7*wk;
     // (v222) skin that is already pinker than the film's (round the lips, flushed cheeks) is not turned on past it to purple
     if(plan.skinEdge>0){let left=hueT-Math.atan2(lab[2],lab[1]);left=Math.atan2(Math.sin(left),Math.cos(left));const most=dh<0?Math.max(turn,Math.min(0,left)):Math.min(turn,Math.max(0,left));turn+=(most-turn)*plan.skinEdge;}
     const cs=Math.cos(turn),sn=Math.sin(turn);
     const k=clamp(chromaRatio,.55,1.3)**(.65*wk)*(1-.3*wk*smooth(.8,.95,L)),a2=(lab[1]*cs-lab[2]*sn)*k,b2=(lab[1]*sn+lab[2]*cs)*k;
     fromLab(L,a2,b2,rgb);r=rgb[0];gg=rgb[1];b=rgb[2];
    }
    r=R0+(clamp(r)-R0)*allowed;gg=G0+(clamp(gg)-G0)*allowed;b=B0+(clamp(b)-B0)*allowed;
    d[i]=Math.round(clamp(gamma(r))*255);d[i+1]=Math.round(clamp(gamma(gg))*255);d[i+2]=Math.round(clamp(gamma(b))*255);
   }
  }
 }
 // v168 subject pop: the surroundings are burnt down softly with distance from the subject, a retoucher's vignette
 // centred on the people. The falloff follows a rounded box (superellipse) round each person (never the mask outline), so there is
 // no halo; highlights (sun, sky glow) keep most of their level, and nothing inside the ellipse changes.
 let ENCODE=null;
 function surround(d,W,H,plan,people,pop,area,halo=0){
  const boxes=people.map(p=>p.at.bounds).filter(Boolean);if(!boxes.length||!(pop>.001)&&!(halo>.001))return;
  if(!ENCODE){ENCODE=new Uint8Array(65536);for(let k=0;k<65536;k++)ENCODE[k]=Math.round(clamp(gamma(k/65535))*255);}
  const pad=.02*Math.max(W,H),shapes=boxes.map(b=>({cx:(b.x0+b.x1)/2,cy:(b.y0+b.y1)/2,rx:(b.x1-b.x0)/2*1.1+pad,ry:(b.y1-b.y0)/2*1.1+pad})),most=.7*pop,row=new Float64Array(shapes.length);
  if(halo>.001)return outline(d,W,H,people,boxes,shapes,most,halo,area);
  for(let y=0;y<H;y++){
   for(let j=0;j<shapes.length;j++){const q=shapes[j],t=(y+.5-q.cy)/q.ry;row[j]=t*t*t*t;}
   for(let x=0;x<W;x++){
    let best=Infinity;for(let j=0;j<shapes.length;j++){const q=shapes[j],t=(x+.5-q.cx)/q.rx,v=t*t*t*t+row[j];if(v<best)best=v;}
    if(best<=1)continue;const reach=smooth(1,1.9,Math.sqrt(Math.sqrt(best)));if(reach<.004)continue;const i=(y*W+x)*4;if(!d[i+3])continue;
    const allowed=area?clamp(Number(area(x,y))||0):1;if(!allowed)continue;
    const r=LINEAR[d[i]],g=LINEAR[d[i+1]],b=LINEAR[d[i+2]],peak=Math.max(r,g,b),f=2**(-most*reach*allowed*(1-.6*smooth(.5,.97,peak)));
    d[i]=ENCODE[Math.round(clamp(r*f)*65535)];d[i+1]=ENCODE[Math.round(clamp(g*f)*65535)];d[i+2]=ENCODE[Math.round(clamp(b*f)*65535)];
   }
  }
 }
 // v175 halo. On a grid of about 1/720 of the frame, per cell: the subject's coverage, and the mean linear luminance of
 // the background seen in it (each pixel weighted by how little the subject owns it). From the subject outline:
 //  1. dehalo, round the head: a phone's HDR draws its light ring where dark hair meets the background, the glow round a
 //     head the user saw. Each background cell within four ring widths R of the subject whose nearest subject part is
 //     the head (the hair mask, or the face widened to the whole head) is compared with the background further out along
 //     the outline's normal, at 5R and 7R from the subject, past the halo's tail. The brighter of the two counts, so a
 //     dark tree beside the person never makes the near background look like a halo, and a scene that already brightens
 //     toward the subject (a sky toward the horizon) is extended at that rate. Brighter near than that is the halo: it
 //     is brought down by the difference, at most 1.5 stops, fading out from 3R to 4R. Beside a hand, the body or the
 //     legs a brighter neighbour is the scene (a rock the person sits on, sea glitter) and is left as it is;
 //  2. the subject pop's burn is the v168 box falloff, unchanged (an outline-following burn was tried: where it met the
 //     box falloff it drew a visible rectangle).
 // The dehalo fades out as the subject owns the pixel (from 40 %, gone at 98 %), so skin and the body of the hair never
 // darken.
 function outline(d,W,H,people,boxes,shapes,most,halo,area){
  const big=Math.max(W,H),G=Math.max(2,Math.round(big/720)),gw=Math.ceil(W/G),gh=Math.ceil(H/G),n=gw*gh;
  const size=Math.max(...boxes.map(b=>Math.max(b.x1-b.x0,b.y1-b.y0))),R=Math.max(2*G,Math.min(.012*big,.1*size)),margin=8*R;
  let X0=W,X1=0,Y0=H,Y1=0;for(const b of boxes){X0=Math.min(X0,b.x0-margin);X1=Math.max(X1,b.x1+margin);Y0=Math.min(Y0,b.y0-margin);Y1=Math.max(Y1,b.y1+margin);}
  X0=Math.max(0,Math.floor(X0));X1=Math.min(W-1,Math.ceil(X1));Y0=Math.max(0,Math.floor(Y0));Y1=Math.min(H-1,Math.ceil(Y1));
  const own=(x,y)=>{let o=0;for(const p of people){const b=p.at.bounds;if(b&&(x<b.x0||x>b.x1||y<b.y0||y>b.y1))continue;o=Math.max(o,clamp(p.at(x,y)));if(o>=1)break;}return o;};
  const heads=people.map(p=>({hair:p.hairRegion?sampling(p.hairRegion,W,H):null,face:p.face?{cx:p.face.cx*W,cy:p.face.cy*H,rx:Math.max(1,p.face.rx*W),ry:Math.max(1,p.face.ry*H)}:null})).filter(h=>h.hair||h.face);
  const head=(x,y)=>{let v=0;for(const h of heads){if(h.hair)v=Math.max(v,clamp(h.hair(x,y)*1.4));if(h.face){const e=Math.hypot((x+.5-h.face.cx)/h.face.rx,(y+.5-h.face.cy)/h.face.ry);v=Math.max(v,1-smooth(1.6,2.2,e));}}return v;};
  const S=new Float32Array(n),Yw=new Float32Array(n),Wb=new Float32Array(n),cnt=new Float32Array(n);
  const cell=new Int32Array(W);for(let x=0;x<W;x++)cell[x]=Math.floor(x/G);
  for(let y=Y0;y<=Y1;y++){const gy=Math.floor(y/G)*gw,row=people.some(p=>{const b=p.at.bounds;return !b||y>=b.y0&&y<=b.y1;});for(let x=X0;x<=X1;x++){const i=(y*W+x)*4;if(!d[i+3])continue;const o=row?own(x,y):0,k=gy+cell[x];S[k]+=o;Yw[k]+=(LINEAR[d[i]]*.2126+LINEAR[d[i+1]]*.7152+LINEAR[d[i+2]]*.0722)*(1-o);Wb[k]+=1-o;cnt[k]++;}}
  // Distance to the subject (chamfer), carrying the head weight of the nearest subject cell.
  const D=new Float32Array(n),Hn=new Float32Array(n),INF=1e9,r2=Math.SQRT2;
  for(let k=0;k<n;k++){if(cnt[k]&&S[k]/cnt[k]>=.5){D[k]=0;Hn[k]=heads.length?head((k%gw+.5)*G,(Math.floor(k/gw)+.5)*G):0;}else D[k]=INF;}
  const relax=(k,q,c)=>{if(D[q]+c<D[k]){D[k]=D[q]+c;Hn[k]=Hn[q];}};
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const k=y*gw+x;if(x)relax(k,k-1,1);if(y){relax(k,k-gw,1);if(x)relax(k,k-gw-1,r2);if(x<gw-1)relax(k,k-gw+1,r2);}}
  for(let y=gh-1;y>=0;y--)for(let x=gw-1;x>=0;x--){const k=y*gw+x;if(x<gw-1)relax(k,k+1,1);if(y<gh-1){relax(k,k+gw,1);if(x<gw-1)relax(k,k+gw+1,r2);if(x)relax(k,k+gw-1,r2);}}
  const Rg=R/G,tmp=new Float32Array(n),A=new Float32Array(n),B=new Float32Array(n),near=new Float32Array(n),far=new Float32Array(n),floor=.1*G*G,F=new Float32Array(n);
  if(heads.length&&halo>.001){
   boxMean(Yw,gw,gh,Math.max(1,Math.round(.25*Rg)),A,tmp);boxMean(Wb,gw,gh,Math.max(1,Math.round(.25*Rg)),B,tmp);for(let k=0;k<n;k++)near[k]=B[k]>floor?A[k]/B[k]:-1;
   boxMean(Yw,gw,gh,Math.max(1,Math.round(.6*Rg)),A,tmp);boxMean(Wb,gw,gh,Math.max(1,Math.round(.6*Rg)),B,tmp);for(let k=0;k<n;k++)far[k]=B[k]>floor?A[k]/B[k]:-1;
   // The head weight is softened along the outline, so the correction fades out round the neck and shoulders.
   const Hs=new Float32Array(n);boxMean(Hn,gw,gh,Math.max(1,Math.round(Rg)),Hs,tmp);
   for(let y=1;y<gh-1;y++)for(let x=1;x<gw-1;x++){const k=y*gw+x,dk=D[k]*G;if(!(dk>0)||dk>=4*R||near[k]<0||Hs[k]<.01)continue;
    let nx=D[k+1]-D[k-1],ny=D[k+gw]-D[k-gw];if(Math.abs(nx)>INF/2||Math.abs(ny)>INF/2)continue;const len=Math.hypot(nx,ny);if(len<.3)continue;nx/=len;ny/=len;
    const l=[5*R,7*R].map(t=>{const s=(t-dk)/G,tx=Math.round(x+nx*s),ty=Math.round(y+ny*s);if(tx<0||ty<0||tx>=gw||ty>=gh)return null;const q=ty*gw+tx;return D[q]*G<.7*t||far[q]<0?null:Math.log2(far[q]+.002);});
    if(l[0]===null&&l[1]===null)continue;const ref=l[0]===null||l[1]===null?(l[0]??l[1]):Math.max(l[0],l[1])+Math.max(0,(l[0]-l[1])/2)*(5*R-dk)/R;
    F[k]=Math.min(1.5,Math.max(0,Math.log2(near[k]+.002)-ref))*(1-smooth(3*R,4*R,dk))*Hs[k];
   }
   // Cells the subject covers take the ratio of the background next to them (their strands show that background).
   const Wf=new Float32Array(n);for(let k=0;k<n;k++){Wf[k]=D[k]>0?1:0;A[k]=F[k]*Wf[k];}boxMean(A,gw,gh,1,B,tmp);boxMean(Wf,gw,gh,1,A,tmp);for(let k=0;k<n;k++)if(!(D[k]>0))F[k]=A[k]>.05?B[k]/A[k]:0;
   {const r=Math.max(1,Math.round(.3*Rg));boxMean(F,gw,gh,r,A,tmp);boxMean(A,gw,gh,r,F,tmp);}
  }
  // v219: the parts that repeat (powers per column, the column taps and the two grid rows of F) are worked out once, and a
  // pixel neither the falloff nor the halo reaches is passed over at once. Same arithmetic, same pixels.
  const pow4=shapes.map(q=>{const o=new Float64Array(W);for(let x=0;x<W;x++){const t=(x+.5-q.cx)/q.rx;o[x]=t*t*t*t;}return o;}),row=new Float64Array(shapes.length),K0=new Int32Array(W),K1=new Int32Array(W),KF=new Float64Array(W);
  for(let x=0;x<W;x++){const u=Math.max(0,Math.min(gw-1,(x+.5)/G-.5)),x0=Math.floor(u);K0[x]=x0;K1[x]=Math.min(gw-1,x0+1);KF[x]=u-x0;}
  for(let y=0;y<H;y++){
   for(let j=0;j<shapes.length;j++){const q=shapes[j],t=(y+.5-q.cy)/q.ry;row[j]=t*t*t*t;}
   const inY=y>=Y0&&y<=Y1,v=Math.max(0,Math.min(gh-1,(y+.5)/G-.5)),y0=Math.floor(v),fy=v-y0,A0=y0*gw,A1=Math.min(gh-1,y0+1)*gw;
   for(let x=0;x<W;x++){
    let best=pow4[0][x]+row[0];for(let j=1;j<shapes.length;j++){const q=pow4[j][x]+row[j];if(q<best)best=q;}
    let ratio=0;if(inY&&x>=X0&&x<=X1){const a=F[A0+K0[x]],c=F[A0+K1[x]],e=F[A1+K0[x]],g=F[A1+K1[x]];if(a||c||e||g){const fx=KF[x];ratio=(a*(1-fx)+c*fx)*(1-fy)+(e*(1-fx)+g*fx)*fy;}}
    if(best<=1&&halo*ratio<.004)continue;
    const reach=best<=1?0:smooth(1,1.9,Math.sqrt(Math.sqrt(best)));
    if(reach<.004&&halo*ratio<.004)continue;const i=(y*W+x)*4;if(!d[i+3])continue;
    const allowed=area?clamp(Number(area(x,y))||0):1;if(!allowed)continue;const free=ratio>0?1-smooth(.4,.98,own(x,y)):1;
    const r=LINEAR[d[i]],g=LINEAR[d[i+1]],b=LINEAR[d[i+2]],peak=r>g?(r>b?r:b):(g>b?g:b),e=(most*reach*(1-.6*(peak>.5?smooth(.5,.97,peak):0))+halo*ratio*free*(1-.5*(peak>.7?smooth(.7,.97,peak):0)))*allowed,f=2**-e;if(!(e>0))continue;
    d[i]=ENCODE[Math.round(clamp(r*f)*65535)];d[i+1]=ENCODE[Math.round(clamp(g*f)*65535)];d[i+2]=ENCODE[Math.round(clamp(b*f)*65535)];
   }
  }
 }
 function clearCache(){prepared=null;references.length=0;try{getRestoration()?.clearCache?.();}catch{}}
 function setSource(source,geometry=''){if(source===sourceToken&&geometry===geometryToken)return;sourceToken=source;geometryToken=geometry;clearCache();}
 return{VERSION:2,defaults,validate,field,expose,active,apply,clearCache,setSource};
});
