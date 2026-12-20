/* "Viền nắng" (v162): rim light around the person. Synthetic scenes only (no user photos). */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Core=require('../dist/darkroom/rim-light-core.js');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
const lum=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]);

// A dark person against a brighter wall: an oval body and a round head whose upper half is hair (with strands).
// The person maps come at half resolution and blurred, like the 256 px model's.
function scene({W=240,H=300,hair=true,falseEdge=false}={}){
 const data=new Uint8ClampedArray(W*H*4),inside=new Uint8Array(W*H),hairAt=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const body=((x-120)/52)**2+((y-205)/90)**2<=1,head=(x-120)**2+(y-92)**2<=34*34,isHair=hair&&head&&y<92,i=y*W+x;
  let rgb=[176,168,150];
  if(body||head){inside[i]=1;rgb=isHair?(x%3===0?[92,58,40]:[58,36,26]):[42,36,32];if(isHair)hairAt[i]=1;}
  data.set([...rgb,255],i*4);
 }
 const w=W/2,h=H/2,fg=new Uint8Array(w*h),hm=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let a=0,b=0,n=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=Math.min(W-1,Math.max(0,2*x+dx)),Y=Math.min(H-1,Math.max(0,2*y+dy));a+=inside[Y*W+X];b+=hairAt[Y*W+X];n++;}
  fg[y*w+x]=Math.round(21+234*a/n);hm[y*w+x]=Math.round(255*b/n);
 }
 // The model missing the right third of the body: its mask edge then runs through one dark material.
 if(falseEdge)for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(2*y>130&&2*x>135)fg[y*w+x]=21;
 return{W,H,image:{width:W,height:H,data},maps:{width:w,height:h,foreground:fg,hair:hm,skin:new Uint8Array(w*h)},inside,hairAt};
}
function lit(s,p){const f=Core.field(s.maps,{...Core.defaults,rayRimFill:0,rayRimHaze:0,...p},s.image),out={width:s.W,height:s.H,data:s.image.data.slice()};const changed=Core.render(out,f,{});return{f,out,changed};}
const gain=(s,out,i)=>lum(out.data,i*4)-lum(s.image.data,i*4);
// Mean added light (linear) over the person's pixels within 3 px of the outline, selected by a predicate.
function edgeLight(s,out,pick){
 let sum=0,n=0;for(let y=3;y<s.H-3;y++)for(let x=3;x<s.W-3;x++){const i=y*s.W+x;if(!s.inside[i]||!pick(x,y))continue;let near=false;for(let d=1;d<=3&&!near;d++)near=!s.inside[i-d]||!s.inside[i+d]||!s.inside[i-d*s.W]||!s.inside[i+d*s.W];if(!near)continue;sum+=gain(s,out,i);n++;}
 return n?sum/n:0;
}

test('off (strength 0) and unknown values change nothing; settings are clamped',()=>{
 const s=scene();assert.equal(Core.active({}),false);assert.equal(Core.active({rayRim:0}),false);assert.equal(Core.active({rayRim:.3}),true);
 const {out,changed}=lit(s,{rayRim:0});assert.equal(changed,0);assert.ok(Buffer.from(out.data).equals(Buffer.from(s.image.data)));
 assert.deepEqual(Core.settings({rayRim:4,rayRimAngle:400,rayRimWidth:-1,rayRimWarm:'x'}),{amount:1,angle:180,width:0,warm:Core.defaults.rayRimWarm,glow:Core.defaults.rayRimGlow,fill:Core.defaults.rayRimFill,haze:Core.defaults.rayRimHaze});
 assert.equal(Core.field({width:10,height:10,foreground:new Uint8Array(100)},{rayRim:1}),null,'no person: no field');
});

test('light lands on the outline of the person; the far background and the body inside stay untouched',()=>{
 const s=scene(),{out,changed}=lit(s,{rayRim:.8});assert.ok(changed>200,'some pixels lit: '+changed);
 assert.ok(edgeLight(s,out,()=>true)>.02,'the outline is clearly brighter');
 for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){
  const i=y*s.W+x,far=((x-120)/80)**2+((y-205)/118)**2>1&&(x-120)**2+(y-92)**2>62*62,deep=((x-120)/36)**2+((y-215)/62)**2<=1;
  if(far||deep)assert.deepEqual(out.data.slice(i*4,i*4+4),s.image.data.slice(i*4,i*4+4),'unchanged at '+x+','+y);
 }
});

test('sun direction: 0° lights the top, +90° the right side, −90° the left side',()=>{
 const s=scene({hair:false}),top=(x,y)=>y<70,bottom=(x,y)=>y>150&&y<260&&Math.abs(x-120)<30,left=(x,y)=>x<85&&y>150&&y<250,right=(x,y)=>x>155&&y>150&&y<250;
 const up=lit(s,{rayRim:.8,rayRimAngle:0}).out,r=lit(s,{rayRim:.8,rayRimAngle:90}).out,l=lit(s,{rayRim:.8,rayRimAngle:-90}).out;
 assert.ok(edgeLight(s,up,top)>2*edgeLight(s,up,bottom),'top over bottom');
 assert.ok(edgeLight(s,r,right)>1.5*edgeLight(s,r,left),'right over left at +90°');
 assert.ok(edgeLight(s,l,left)>1.5*edgeLight(s,l,right),'left over right at −90°');
});

test('hair glows wider and warmer than opaque cloth (light through the hair)',()=>{
 const s=scene(),{out}=lit(s,{rayRim:.8,rayRimAngle:0});
 // Count lit pixels 4–9 px inside the outline: hair (top of head) versus the shoulders' cloth.
 const deepLit=pick=>{let n=0,t=0;for(let y=10;y<s.H-10;y++)for(let x=10;x<s.W-10;x++){const i=y*s.W+x;if(!s.inside[i]||!pick(x,y))continue;let d=0;while(d<10&&s.inside[i-(d+1)*s.W]&&s.inside[i-(d+1)]&&s.inside[i+(d+1)])d++;if(d<4||d>9)continue;t++;if(gain(s,out,i)>.004)n++;}return t?n/t:0;};
 const hairShare=deepLit((x,y)=>y<80&&s.hairAt[y*s.W+x]),clothShare=deepLit((x,y)=>y>118&&y<140);
 assert.ok(hairShare>clothShare+.25,'hair band is wider: '+hairShare+' vs '+clothShare);
 // Colour of the added light on hair: amber (red well above blue).
 let r=0,b=0;for(let y=58;y<80;y++)for(let x=100;x<140;x++){const i=(y*s.W+x)*4;if(!s.hairAt[y*s.W+x])continue;r+=linear(out.data[i])-linear(s.image.data[i]);b+=linear(out.data[i+2])-linear(s.image.data[i+2]);}
 assert.ok(r>0&&r>2*b,'warm transmitted light: '+r+' / '+b);
});

test('a mask edge with no edge in the photo (a sleeve the model half-missed) gets no sun',()=>{
 const s=scene({hair:false,falseEdge:true}),{out}=lit(s,{rayRim:.9,rayRimAngle:90});
 // The false edge: a vertical line near x = 135 below y = 130, inside one uniform dark material.
 let falseLight=0,n=0;for(let y=170;y<260;y++)for(let x=128;x<=142;x++){falseLight+=Math.max(0,gain(s,out,y*s.W+x));n++;}falseLight/=n;
 const real=edgeLight(s,out,(x,y)=>x<85&&y>150&&y<250);
 assert.ok(real>.01,'the real left outline is still lit: '+real);
 assert.ok(falseLight<real*.2,'little or no light on the false edge: '+falseLight+' vs '+real);
});

test('halation spills only outside the person, never as a haze over a dark subject',()=>{
 const s=scene({hair:false}),a=lit(s,{rayRim:.8,rayRimGlow:0}).out,b=lit(s,{rayRim:.8,rayRimGlow:1}).out;
 let outside=0,insideMore=0;for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=y*s.W+x,d=lum(b.data,i*4)-lum(a.data,i*4);const deep=s.inside[i]&&s.inside[i-2]&&s.inside[i+2]&&s.inside[i-2*s.W]&&s.inside[i+2*s.W];if(deep)insideMore=Math.max(insideMore,d);else if(!s.inside[i])outside=Math.max(outside,d);}
 assert.ok(outside>.002,'some glow on the wall next to the outline: '+outside);
 assert.ok(insideMore<.002,'no glow over the subject: '+insideMore);
});

test('the base (photo-dependent part) is reusable across settings and bounds cover every lit pixel',()=>{
 const s=scene(),base=Core.base(s.maps,s.image);assert.ok(base&&base.coef&&base.trust);
 const f1=Core.field(base,{rayRim:.7,rayRimAngle:30}),f2=Core.field(s.maps,{rayRim:.7,rayRimAngle:30},s.image);
 const o1={width:s.W,height:s.H,data:s.image.data.slice()},o2={width:s.W,height:s.H,data:s.image.data.slice()};Core.render(o1,f1,{});Core.render(o2,f2,{});
 assert.ok(Buffer.from(o1.data).equals(Buffer.from(o2.data)),'same result from a cached base');
 const [x0,y0,x1,y1]=Core.bounds(f1,s.W,s.H);
 for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=(y*s.W+x)*4;if(x>=x0&&x<x1&&y>=y0&&y<y1)continue;assert.deepEqual(o1.data.slice(i,i+4),s.image.data.slice(i,i+4));}
 // Rendering only the bounded region (what the app reads at full size) gives the same pixels.
 const region={width:x1-x0,height:y1-y0,data:new Uint8ClampedArray((x1-x0)*(y1-y0)*4)};
 for(let y=y0;y<y1;y++)region.data.set(s.image.data.subarray((y*s.W+x0)*4,(y*s.W+x1)*4),(y-y0)*(x1-x0)*4);
 Core.render(region,f1,{frameWidth:s.W,frameHeight:s.H,x0,y0});
 for(let y=y0;y<y1;y++)assert.ok(Buffer.from(region.data.subarray((y-y0)*(x1-x0)*4,(y-y0+1)*(x1-x0)*4)).equals(Buffer.from(o1.data.subarray((y*s.W+x0)*4,(y*s.W+x1)*4))),'row '+y);
});

test('adapter: off reads nothing; on asks RayVision once, redraws when the person is found, then lights the frame',async()=>{
 const s=scene();let reads=0,queued=0,asked=0,resolveMaps;
 const ctx={canvas:{},getImageData(x,y,w,h){reads++;const d=new Uint8ClampedArray(w*h*4);for(let r=0;r<h;r++)d.set(frame.subarray(((y+r)*s.W+x)*4,((y+r)*s.W+x+w)*4),r*w*4);return{width:w,height:h,data:d};},putImageData(img,x,y){for(let r=0;r<img.height;r++)frame.set(img.data.subarray(r*img.width*4,(r+1)*img.width*4),((y+r)*s.W+x)*4);}};
 let frame=s.image.data.slice();
 const photo={width:s.W,height:s.H};
 const context={P:{},source:photo,bodyWarp:()=>'base',queue:()=>{queued++;},document:{body:{dataset:{}},getElementById:()=>null,querySelectorAll:()=>[],activeElement:null},
  RayRimLightCore:Core,RayVision:{ensure(img,kinds){asked++;assert.equal(img,photo);assert.equal(JSON.stringify(kinds),JSON.stringify(['segment','hair']));return new Promise(r=>{resolveMaps=()=>r({maps:s.maps});});}},Promise,Math,Number,Object,Array,JSON,String,Uint8Array,Uint8ClampedArray,Float32Array};
 context.globalThis=context;vm.createContext(context);
 vm.runInContext(read('dist/darkroom/rim-light.js'),context);
 assert.equal(context.bodyWarp(ctx,s.W,s.H),'base','the previous body warp still runs');assert.equal(reads,0,'strength 0: no pixel read');assert.equal(asked,0);
 assert.deepEqual(Object.keys(Core.defaults).map(k=>context.P[k]),Object.values(Core.defaults),'defaults added to P');
 context.P.rayRim=.8;context.bodyWarp(ctx,s.W,s.H);context.bodyWarp(ctx,s.W,s.H);
 await new Promise(r=>setTimeout(r,0));assert.equal(asked,1,'one recognition for this photo');assert.match(context.RayRimLight.message,/Đang tìm người/);
 assert.ok(Buffer.from(frame).equals(Buffer.from(s.image.data)),'nothing drawn before the person is found');
 resolveMaps();await new Promise(r=>setTimeout(r,0));await new Promise(r=>setTimeout(r,0));
 assert.equal(queued,1,'redraw once found');assert.equal(context.RayRimLight.message,'');
 context.bodyWarp(ctx,s.W,s.H);assert.ok(!Buffer.from(frame).equals(Buffer.from(s.image.data)),'lit after the person is found');
 // A frame of another shape (not this photo) is left alone.
 const before=reads;context.bodyWarp(ctx,s.W,s.W);assert.equal(reads,before);
});

test('wiring: keys, ranges, labels, defaults on restore, scripts, cache and the Nắng tool chip',()=>{
 const Layers=require('../dist/darkroom/effect-layers.js'),Strength=require('../dist/darkroom/filter-strength-core.js');
 assert.ok(Layers.keys.includes('rayRim')&&Strength.keys.includes('rayRim'));
 for(const key of ['rayRimAngle','rayRimWidth','rayRimWarm','rayRimGlow','rayRimFill','rayRimHaze'])assert.deepEqual(Layers.valueLimits[key],Core.limits[key]);
 assert.match(read('dist/darkroom/adjust-scope-core.js'),/'fill','rayRim',(?:'[a-zA-Z]+',)*\.\.\.Tone\.keys/);
 assert.match(read('dist/darkroom/ai-composer-core.js'),/rayRim:\[0,1\]/);assert.match(read('dist/darkroom/ai-composer-core.js'),/OPTIONAL=\{[^}]*rayRimAngle:\[-180,180\]/);
 for(const file of ['dist/darkroom/ai-composer-recipes.js','dist/darkroom/preset-rules.mjs'])assert.match(read(file),/rayRim:\[0,1\],rayRimAngle:\[-180,180\],rayRimWidth:\[0,1\],rayRimWarm:\[0,1\],rayRimGlow:\[0,1\],rayRimFill:\[0,1\],rayRimHaze:\[0,1\]/);
 for(const file of ['dist/darkroom/recipe-description.mjs','dist/darkroom/layer-parameters.mjs','dist/darkroom/ai-composer-ui.js'])assert.match(read(file),/rayRim/);
 for(const file of ['dist/darkroom/session.js','dist/darkroom/effect-layers.js'])assert.match(read(file),/window\.RayRimLightCore\?\.defaults/);
 const html=read('dist/darkroom/index.html');assert.match(html,/<script src="face-ai\.js"><\/script>\s*<script src="rim-light-core\.js"><\/script>\s*<script src="rim-light\.js"><\/script>/);
 assert.match(html,/<div class="grp" id="rimGroup" data-tool-only="sun">\s*<p class="lbl">Viền nắng<\/p>/);
 assert.match(read('dist/darkroom/photo-controls.js'),/\['Viền nắng','Viền nắng quanh người'\]/);
 assert.match(read('dist/sw.js'),/FILES\.push\('darkroom\/rim-light-core\.js','darkroom\/rim-light\.js'\)/);
 const map=JSON.parse(read('source/module-map.json'));for(const file of ['dist/darkroom/rim-light-core.js','dist/darkroom/rim-light.js'])assert.ok(map.browserDeclarationOrder.some(m=>m.path===file),file);
 assert.ok(map.modules.some(m=>m.id==='rim-light'));
});

test('sun on the person: the face and body get warmer and brighter, the background does not; 0 changes nothing',()=>{
 const s=scene({hair:false}),off=lit(s,{rayRim:.8}).out,on=lit(s,{rayRim:.8,rayRimFill:1}).out;
 let inside=0,n=0,r=0,b=0,outsideMax=0;for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=y*s.W+x,d=lum(on.data,i*4)-lum(off.data,i*4);
  const deep=s.inside[i]&&s.inside[i-3]&&s.inside[i+3]&&s.inside[i-3*s.W]&&s.inside[i+3*s.W];
  if(deep){inside+=d;n++;r+=linear(on.data[i*4])-linear(off.data[i*4]);b+=linear(on.data[i*4+2])-linear(off.data[i*4+2]);}
  else if(!s.inside[i]&&((x-120)/58)**2+((y-205)/96)**2>1&&(x-120)**2+(y-92)**2>40*40)outsideMax=Math.max(outsideMax,Math.abs(d));}
 assert.ok(inside/n>.004,'the person is lit: '+inside/n);assert.ok(r>b*1.3,'warm sunlight: '+r+' / '+b);
 assert.ok(outsideMax<1e-9,'the background is untouched by the person light: '+outsideMax);
 // The face and upper body get more than the legs.
 const band=(y0,y1)=>{let t=0,k=0;for(let y=y0;y<y1;y++)for(let x=105;x<135;x++){const i=y*s.W+x;if(!s.inside[i])continue;t+=lum(on.data,i*4)/Math.max(1e-4,lum(off.data,i*4));k++;}return t/k;};
 assert.ok(band(80,110)>band(255,285),'more on the face than the legs');
});

test('sunlit air: the whole frame warms and a veil rises towards the sun, softer over the person; 0 changes nothing',()=>{
 const s=scene({hair:false}),a=lit(s,{rayRim:.8,rayRimHaze:0}).out,up=lit(s,{rayRim:.8,rayRimHaze:1,rayRimAngle:0}).out,right=lit(s,{rayRim:.8,rayRimHaze:1,rayRimAngle:90}).out;
 const d=(o,x,y)=>{const i=(y*s.W+x)*4;return[linear(o.data[i])-linear(a.data[i]),linear(o.data[i+2])-linear(a.data[i+2]),lum(o.data,i)-lum(a.data,i)];};
 const corner=d(up,5,295);assert.ok(corner[0]>0&&corner[0]>corner[1],'far corners warm too: '+corner);
 assert.ok(d(up,120,4)[2]>d(up,120,296)[2],'veil brighter on the sun side (top at 0°)');
 assert.ok(d(right,236,150)[2]>d(right,4,150)[2],'veil brighter on the sun side (right at +90°)');
 assert.ok(d(up,120,205)[2]<d(up,30,205)[2],'less veil over the person than beside them');
 const f=Core.field(s.maps,{...Core.defaults,rayRim:.8,rayRimHaze:.5},s.image);assert.deepEqual(Core.bounds(f,s.W,s.H),[0,0,s.W,s.H],'haze needs the whole frame');
 assert.notDeepEqual(Core.bounds(f,s.W,s.H,{settings:{...f.settings,haze:0}}),[0,0,s.W,s.H],'without haze only the person');
});
