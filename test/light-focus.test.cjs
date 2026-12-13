const {test}=require('node:test'),assert=require('node:assert/strict');
const Restoration=require('../dist/darkroom/light-recovery-restoration.js'),Recovery=require('../dist/darkroom/light-recovery-core.js'),LR=require('../dist/darkroom/ai-light-recovery.js');
const Core=require('../dist/darkroom/ai-composer-core.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js');
// v179 Lấy nét: a photo whose focus missed (or whose camera shook) is measured and deconvolved.
const options=(patch={})=>({version:2,stage:'focus',strength:1,lumaNoise:.01,chromaNoise:.005,confidence:1,preserveGrain:false,blur:0,clippingRisk:0,scope:'scene',radius:.005,...patch});
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
// A scene of soft-cornered discs and bars of many tones and orientations over a gentle gradient (edges in every
// direction). `soft` widens each edge into a ramp (an analytic stand-in for a blur, for the large-frame test).
function scene(W,H,seed=7,soft=.5){
 const r=rng(seed),shapes=[];for(let k=0;k<36;k++)shapes.push({kind:'disc',cx:r()*W,cy:r()*H,rad:(.03+r()*.09)*Math.min(W,H),v:[r(),r(),r()].map(v=>30+v*200)});
 for(let k=0;k<20;k++){const a=r()*Math.PI;shapes.push({kind:'bar',cx:r()*W,cy:r()*H,ca:Math.cos(a),sa:Math.sin(a),hl:(.05+r()*.2)*Math.min(W,H),hw:(.01+r()*.03)*Math.min(W,H),v:[r(),r(),r()].map(v=>30+v*200)});}
 for(const s of shapes)s.ext=(s.kind==='disc'?s.rad:Math.hypot(s.hl,s.hw))+2*soft+1;
 const data=new Uint8ClampedArray(W*H*4),cov=d=>Math.max(0,Math.min(1,.5-d/(2*soft)));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let c=[90+60*x/W,100+40*y/H,120];for(const s of shapes){if(Math.abs(x+.5-s.cx)>s.ext||Math.abs(y+.5-s.cy)>s.ext)continue;let d;if(s.kind==='disc')d=Math.hypot(x+.5-s.cx,y+.5-s.cy)-s.rad;else{const u=(x+.5-s.cx)*s.ca+(y+.5-s.cy)*s.sa,v=-(x+.5-s.cx)*s.sa+(y+.5-s.cy)*s.ca;d=Math.max(Math.abs(u)-s.hl,Math.abs(v)-s.hw);}
  const a=cov(d);if(a>0)c=c.map((v,i)=>v+(s.v[i]-v)*a);}data.set([...c.map(Math.round),255],(y*W+x)*4);}
 return{data,width:W,height:H};
}
function convolve(im,taps){
 const {width:W,height:H,data:d}=im,out=new Uint8ClampedArray(d.length);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let a=0,b=0,c=0;for(const [dx,dy,w]of taps){const xx=Math.min(W-1,Math.max(0,x+dx)),yy=Math.min(H-1,Math.max(0,y+dy)),i=(yy*W+xx)*4;a+=d[i]*w;b+=d[i+1]*w;c+=d[i+2]*w;}const i=(y*W+x)*4;out[i]=a;out[i+1]=b;out[i+2]=c;out[i+3]=d[i+3];}
 return{data:out,width:W,height:H};
}
function disc(r){const taps=[];let s=0;const R=Math.ceil(r);for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){let c=0;for(let v=0;v<4;v++)for(let u=0;u<4;u++)if((x+(u+.5)/4-.5)**2+(y+(v+.5)/4-.5)**2<=r*r)c++;if(c){taps.push([x,y,c]);s+=c;}}return taps.map(([x,y,c])=>[x,y,c/s]);}
function line(len,deg){const m=new Map(),M=Math.ceil(len*4)+1,ca=Math.cos(deg*Math.PI/180),sa=Math.sin(deg*Math.PI/180);for(let k=0;k<M;k++){const t=(k/(M-1)-.5)*len,x=Math.round(t*ca),y=Math.round(t*sa),key=x+','+y;m.set(key,(m.get(key)||0)+1/M);}return[...m].map(([k,w])=>[...k.split(',').map(Number),w]);}
function addNoise(im,sigma,seed=3){const r=rng(seed),out={...im,data:im.data.slice()};for(let i=0;i<out.data.length;i+=4){const n=(r()+r()+r()-1.5)*2*sigma;for(let c=0;c<3;c++)out.data[i+c]=out.data[i+c]+n;}return out;}
const clone=im=>({...im,data:im.data.slice()}),Yl=(d,i)=>(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255;
function psnr(a,b,m=12){let s=0,n=0;for(let y=m;y<a.height-m;y++)for(let x=m;x<a.width-m;x++){const i=(y*a.width+x)*4,e=Yl(a.data,i)-Yl(b.data,i);s+=e*e;n++;}return 10*Math.log10(1/(s/n));}
let fixtures=null;
function sharp(){if(!fixtures)fixtures={truth:scene(480,360)};return fixtures.truth;}
function blurred(r){const key='d'+r;sharp();if(!fixtures[key])fixtures[key]=addNoise(convolve(sharp(),disc(r)),1);return fixtures[key];}
function shaken(len,deg){const key='m'+len+'_'+deg;sharp();if(!fixtures[key])fixtures[key]=addNoise(convolve(fixtures.truth,line(len,deg)),1);return fixtures[key];}

test('v179 focus parameters: a disc radius and an optional camera motion, both relative, only on the focus stage',()=>{
 assert.deepEqual(Restoration.validate(options()),options());
 const shake=options({radius:0,motion:.02,angle:30});assert.deepEqual(Restoration.validate(shake),shake);
 assert.equal(Restoration.validate(options({motion:.01})).angle,0,'a motion without a direction is horizontal');
 for(const patch of [{radius:undefined},{radius:-.001},{radius:.031},{radius:0},{radius:NaN},{motion:.07},{angle:180},{angle:-1},{radius:.002,angle:20},{radius:0,motion:0}])assert.throws(()=>Restoration.validate(options(patch)),/Thông số/);
 for(const stage of ['noise','veil','detail'])for(const patch of [{radius:.002},{motion:.01},{angle:10}])assert.throws(()=>Restoration.validate({...options(),stage,radius:undefined,...patch}),/Thông số/);
 // The Cứu sáng v2 descriptor carries it like any other restoration stage.
 const d={version:2,stage:'focus',field:{cx:.5,cy:.5,rx:.5,ry:.5,angle:0,softness:.7},people:[],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0,restoration:options()};
 assert.equal(Recovery.validate(d).restoration.radius,.005);assert.throws(()=>Recovery.validate({...d,restoration:{...options(),stage:'detail',radius:undefined}}));
});

test('v179 deconvolution brings back the detail a defocus disc took, without ringing on flat tones',()=>{
 for(const r of [2,3.5]){
  const blur=blurred(r),out=clone(blur),debug={};Restoration.apply(out,options({radius:r/480,strength:.85}),{debug});
  const before=psnr(sharp(),blur),after=psnr(sharp(),out);
  assert.ok(after>before+2.5,`r ${r}: PSNR ${before.toFixed(2)} → ${after.toFixed(2)}`);assert.equal(debug.stage,'focus');assert.equal(debug.focusScale,1);assert.ok(debug.focusTau>0);
 }
 // A frame of one colour is an exact fixed point (no tile seams, no mesh on flat skin or sky).
 const flat={width:300,height:200,data:new Uint8ClampedArray(300*200*4)};for(let i=0;i<flat.data.length;i+=4)flat.data.set([182,151,133,255],i);
 const copy=clone(flat);Restoration.apply(copy,options({radius:.01}));assert.deepEqual(copy.data,flat.data);
 // A smooth gradient stays a gradient: nothing above a level appears.
 const ramp={width:300,height:200,data:new Uint8ClampedArray(300*200*4)};for(let y=0;y<200;y++)for(let x=0;x<300;x++)ramp.data.set([60+x/2,80+y/3,100,255],(y*300+x)*4);
 const lifted=clone(ramp);Restoration.apply(lifted,options({radius:.01}));let worst=0;for(let i=0;i<ramp.data.length;i++)worst=Math.max(worst,Math.abs(lifted.data[i]-ramp.data[i]));assert.ok(worst<=1,'gradient changed by '+worst);
});

test('v179 a shaken camera is deconvolved along its motion; transparent and uncovered pixels keep every byte',()=>{
 const blur=shaken(12,30),out=clone(blur);Restoration.apply(out,options({radius:0,motion:12/480,angle:30,strength:.85}));
 assert.ok(psnr(sharp(),out)>psnr(sharp(),blur)+2.5,'motion deblur gains');
 const src=clone(blurred(3));src.data.set([10,20,30,0],(100*480+100)*4);const done=clone(src);Restoration.apply(done,options({radius:3/480}),{area:(x)=>x<240?1:0});
 for(let y=0;y<360;y++)for(let x=0;x<480;x++){const i=(y*480+x)*4;if(x>=240||!src.data[i+3])for(let c=0;c<4;c++)assert.equal(done.data[i+c],src.data[i+c]);}
 assert.notDeepEqual(done.data,src.data,'the covered half changed');
 // Amount, strength and confidence scale it; zero leaves the frame untouched.
 for(const [patch,amount]of[[{},0],[{strength:0},1],[{confidence:0},1]]){const c=clone(src);Restoration.apply(c,options({radius:3/480,...patch}),{amount});assert.deepEqual(c.data,src.data);}
});

test('v179 preview re-renders reuse the last result for the same input and settings',()=>{
 Restoration.clearCache();const a=clone(blurred(3)),b=clone(blurred(3));let t=Date.now();Restoration.apply(a,options({radius:3/480}));const first=Date.now()-t;
 t=Date.now();Restoration.apply(b,options({radius:3/480}));const second=Date.now()-t;assert.deepEqual(b.data,a.data);assert.ok(second<=first,'cached '+second+' ms vs '+first+' ms');
 const c=clone(blurred(3));Restoration.apply(c,options({radius:3/480,strength:.5}));assert.notDeepEqual(c.data,a.data,'other settings are not served from the cache');
 Restoration.clearCache();
});

test('v179 a large export runs the deconvolution at a working scale bounded to about 5 MP',()=>{
 // A 5,3 MP frame whose edges are ramps 13 px wide (a defocus of about 6 px).
 const W=2650,H=2000,truth=scene(W,H,11,.5),soft=scene(W,H,11,6.5),out=clone(soft),debug={};
 const t=Date.now();Restoration.apply(out,options({radius:6/W,strength:.85}),{debug});const ms=Date.now()-t;
 assert.ok(debug.focusScale<1&&debug.focusScale>=Math.sqrt(5e6/(W*H))-1e-9,'scale '+debug.focusScale);assert.ok(psnr(truth,out,24)>psnr(truth,soft,24)+.5,'sharper at full size');
 assert.ok(ms<60000);assert.ok(debug.workingBytes<W*H*2+40e6,'no full-size float scratch');
});

test('v179 the focus measure reads the blur radius and the shake, and leaves a sharp photo alone',()=>{
 const sharpPlan=LR.focusPlan(LR.focusMeasure(addNoise(sharp(),1)),false);assert.equal(sharpPlan.need,0,'sharp: no focus pass');
 for(const r of [2,3.5]){const p=LR.focusPlan(LR.focusMeasure(blurred(r)),false),est=p.radius*480;assert.ok(p.need>(r<3?.15:.6),'r '+r+' need '+p.need);assert.ok(est>r*.6&&est<r*1.4,'r '+r+' read '+est.toFixed(2));assert.equal(p.motion,undefined);assert.equal(p.scope,'scene');}
 const m=LR.focusPlan(LR.focusMeasure(shaken(14,30)),false);assert.ok(m.need>.5);assert.ok(m.motion*480>9&&m.motion*480<19,'motion '+m.motion*480);assert.ok(Math.abs(((m.angle-30+90)%180+180)%180-90)<15,'angle '+m.angle);
 // A sharp subject over a soft background is bokeh, not a missed focus; a soft subject over a sharp background is.
 const W=480,H=360,inside=(u,v)=>u>.3&&u<.7&&v>.2&&v<.8,mix=(a,b)=>{const out=clone(a);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(!inside((x+.5)/W,(y+.5)/H)){const i=(y*W+x)*4;for(let c=0;c<4;c++)out.data[i+c]=b.data[i+c];}return out;},weight=(u,v)=>inside(u,v)?1:0;
 const bokeh=LR.focusPlan(LR.focusMeasure(mix(addNoise(sharp(),1),blurred(3.5)),weight),true);assert.equal(bokeh.need,0,'bokeh portrait');
 const missed=LR.focusPlan(LR.focusMeasure(mix(blurred(3.5),addNoise(sharp(),1)),weight),true);assert.ok(missed.need>.3);assert.equal(missed.scope,'people','focus landed behind the subject');
});

function analysis(im){
 const px=(src,edge)=>{const k=Math.min(1,edge/Math.max(src.width,src.height)),w=Math.max(1,Math.round(src.width*k)),h=Math.max(1,Math.round(src.height*k)),data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const sx=Math.min(src.width-1,Math.floor((x+.5)/k)),sy=Math.min(src.height-1,Math.floor((y+.5)/k));data.set(src.data.subarray((sy*src.width+sx)*4,(sy*src.width+sx)*4+4),(y*w+x)*4);}return{data,width:w,height:h};};
 const small=px(im,256);return Core.analyze(small.data,small.width,small.height,{detail:{...px(im,512),sourceWidth:im.width,sourceHeight:im.height,probe:im},lightRecovery:true});
}

test('v179 AI Composer puts the focus pass first in every style, only on a photo that needs it',()=>{
 const soft=analysis(blurred(3.5)),clear=analysis(addNoise(sharp(),1));
 assert.ok(soft.lightRecovery.focus.need>.3);assert.equal(clear.lightRecovery.focus.need,0);
 for(const style of ['recovery-auto-v2','recovery-flash-v2','recovery-filmflash-v2']){
  const ids=Core.generate(soft,{style})[0].components.map(c=>c.id),plain=Core.generate(clear,{style})[0].components.map(c=>c.id);
  assert.ok(ids.includes('recovery-focus'),style);assert.ok(!plain.includes('recovery-focus'),style+' sharp');
  for(const later of ['recovery-veil','recovery-light','recovery-detail','recovery-film'])if(ids.includes(later))assert.ok(ids.indexOf('recovery-focus')<ids.indexOf(later),style+': focus before '+later);
  if(ids.includes('recovery-noise'))assert.ok(ids.indexOf('recovery-noise')<ids.indexOf('recovery-focus'),'noise first');
 }
 for(const style of ['auto-beauty','natural','signature','subject-pro','film-recovery','backlight','creative']){
  const plan=Core.generate(soft,{style,seed:5})[0];assert.equal(plan.components[0].id,'recovery-focus',style);assert.equal(plan.components.filter(c=>c.id==='recovery-focus').length,1);
  assert.ok(!Core.generate(clear,{style,seed:5})[0].components.some(c=>c.id==='recovery-focus'),style+' sharp');
 }
 const c=Core.generate(soft,{style:'natural',seed:5})[0].components[0],d=c.p.rayRecovery;
 assert.equal(d.stage,'focus');assert.equal(d.restoration.radius,soft.lightRecovery.focus.radius);assert.ok(d.restoration.strength>0&&d.restoration.strength<=.8);assert.match(c.title,/^Lấy nét/);assert.equal(Recovery.validate(d).stage,'focus');
});

test('v179 the focus layer scales with the strength slider, survives a saved recipe and is re-measured on a new photo',()=>{
 const soft=analysis(blurred(3.5)),clear=analysis(addNoise(sharp(),1)),plan=Core.generate(soft,{style:'natural',seed:5})[0];
 const half=Core.scale(plan,50);assert.equal(half.components[0].p.rayRecoveryAmount,.5);assert.equal(Core.scale(plan,0).components[0].enabled,false);
 const tuned={...plan,components:plan.components.map(c=>c.id==='recovery-focus'?{...c,p:{...c.p,rayRecoveryAmount:.6}}:c)};
 const recipe=Recipes.decode(Recipes.encode(Recipes.create(tuned)));assert.equal(recipe.components[0].id,'recovery-focus');assert.equal(recipe.components[0].p.rayRecovery.restoration.radius,plan.components[0].p.rayRecovery.restoration.radius);
 const again=Core.adapt(recipe,soft,{seed:5});assert.equal(again.components[0].id,'recovery-focus');assert.ok(Math.abs(again.components[0].p.rayRecoveryAmount-.6)<1e-9,'the user level is kept');
 assert.ok(!Core.adapt(recipe,clear,{seed:5}).components.some(c=>c.id==='recovery-focus'),'a sharp photo drops it');
 const fromSharp=Recipes.decode(Recipes.encode(Recipes.create(Core.generate(clear,{style:'natural',seed:5})[0])));assert.equal(Core.adapt(fromSharp,soft,{seed:5}).components[0].id,'recovery-focus','a soft photo gains it');
 // A recovery plan keeps the focus measure in its analysis and validates it.
 const rescue=Core.generate(soft,{style:'recovery-auto-v2'})[0],saved=Recipes.decode(Recipes.encode(Recipes.create(rescue)));
 assert.deepEqual(saved.analysis.lightRecovery.focus,rescue.analysis.lightRecovery.focus);
 const bad=JSON.parse(Recipes.encode(Recipes.create(rescue)));bad.analysis.lightRecovery.focus.radius=.5;assert.throws(()=>Recipes.decode(JSON.stringify(bad)));
});
