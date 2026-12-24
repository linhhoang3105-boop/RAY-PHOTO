/* "Nắng chiếu người" (v207): an active sun shaft aimed at the person. Synthetic scenes only (no user photos). */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Core=require('../dist/darkroom/sun-shaft-core.js'),Rim=require('../dist/darkroom/rim-light-core.js');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
const lum=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]);

// A standing person against a bright backdrop (backlit: a dark face, black top, jeans), feet on the ground well above
// the bottom edge. crop: the frame ends at the waist (a half-body portrait: no legs, no ground). The person maps come
// at half resolution and blurred, like the models'; the pose has head, shoulders, hips, knees.
function scene({W=300,H=300,crop=false}={}){
 const data=new Uint8ClampedArray(W*H*4),inside=new Uint8Array(W*H),part=new Uint8Array(W*H),cover=new Float32Array(W*H);
 // Edges are anti-aliased (4×4 samples per pixel), as in a photo: outline pixels mix the person and the backdrop.
 const at=(x,y)=>{const head=(x-150)**2+(y-70)**2<=22*22,body=((x-150)/34)**2+((y-150)/62)**2<=1,leg=y>=190&&y<=259&&(x>=132&&x<=147||x>=154&&x<=169);
  return head?[1,[96,70,58]]:body?[2,[20,18,16]]:leg?[3,[60,72,104]]:[0,y<200?[200,205,210]:[150,160,120]];};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,sum=[0,0,0],count=[0,0,0,0];
  for(let v=0;v<4;v++)for(let u=0;u<4;u++){const [k,rgb]=at(x+(u+.5)/4,y+(v+.5)/4);count[k]++;for(let c=0;c<3;c++)sum[c]+=rgb[c]**2.2;}
  cover[i]=1-count[0]/16;inside[i]=count[0]<8?1:0;if(inside[i])part[i]=count.indexOf(Math.max(count[1],count[2],count[3]),1);
  data.set([...sum.map(v=>Math.round((v/16)**(1/2.2))),255],i*4);
 }
 const w=W/2,h=H/2,fg=new Uint8Array(w*h),skin=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let a=0,b=0,n=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=Math.min(W-1,Math.max(0,2*x+dx)),Y=Math.min(H-1,Math.max(0,2*y+dy));a+=inside[Y*W+X];b+=part[Y*W+X]===1?1:0;n++;}
  fg[y*w+x]=Math.round(255*a/n);skin[y*w+x]=Math.round(255*b/n);
 }
 const pt=(x,y,v=.95)=>({x:x/W,y:y/H,z:0,visibility:v}),pose=Array.from({length:33},()=>pt(150,150,.2));
 Object.assign(pose,{0:pt(150,72),11:pt(128,100),12:pt(172,100),23:pt(140,190),24:pt(160,190),25:pt(140,225),26:pt(160,225),27:pt(140,255),28:pt(160,255)});
 let s={W,H,image:{width:W,height:H,data},maps:{width:w,height:h,foreground:fg,skin},inside,part,cover,poses:[pose]};
 if(crop){
  // Keep the top 200 rows only (cut through the hips): the person touches the bottom edge; the pose sees no knees.
  const Hc=200,hc=100,d2=data.slice(0,W*Hc*4),fg2=fg.slice(0,w*hc),sk2=skin.slice(0,w*hc),p2=pose.map(q=>({...q,y:q.y*H/Hc}));
  for(const k of [25,26,27,28])p2[k]={...p2[k],y:1.3,visibility:.05};
  s={W,H:Hc,image:{width:W,height:Hc,data:d2},maps:{width:w,height:hc,foreground:fg2,skin:sk2},inside:inside.slice(0,W*Hc),part:part.slice(0,W*Hc),cover:cover.slice(0,W*Hc),poses:[p2]};
 }
 return s;
}
function lit(s,p={},{matte=true,poses=true}={}){
 const b=Core.base(s.maps,{poses:poses?s.poses:null}),m=matte?Rim.base(s.maps,s.image):null;
 const f=Core.field(b,{...Core.defaults,rayShaft:.8,...p},m,s.image),out={width:s.W,height:s.H,data:s.image.data.slice()};
 const changed=Core.render(out,f,{});return{b,f,out,changed};
}
// Mean brightness ratio (linear, after / before) over the pixels a predicate picks.
function ratio(s,out,pick){let a=0,b=0;for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){if(!pick(x,y,y*s.W+x))continue;const i=(y*s.W+x)*4;a+=lum(out.data,i);b+=lum(s.image.data,i);}return b>0?a/b:1;}
const deep=(s,i,d=3)=>s.inside[i]&&s.inside[i-d]&&s.inside[i+d]&&s.inside[i-d*s.W]&&s.inside[i+d*s.W];

test('off (strength 0) changes nothing; settings are clamped; no person, no field',()=>{
 const s=scene();assert.equal(Core.active({}),false);assert.equal(Core.active({rayShaft:0}),false);assert.equal(Core.active({rayShaft:.4}),true);
 const {out,changed}=lit(s,{rayShaft:0});assert.equal(changed,0);assert.ok(Buffer.from(out.data).equals(Buffer.from(s.image.data)));
 assert.deepEqual(Core.settings({rayShaft:3,rayShaftAngle:500,rayShaftShift:-4,rayShaftWidth:'x'}),{amount:1,angle:180,width:Core.defaults.rayShaftWidth,shift:-1,soft:Core.defaults.rayShaftSoft,dark:Core.defaults.rayShaftDark,warm:Core.defaults.rayShaftWarm,shadow:Core.defaults.rayShaftShadow});
 assert.equal(Core.field({width:10,height:10,foreground:new Uint8Array(100)},{rayShaft:1}),null);
 assert.deepEqual(Object.keys(Core.defaults),Object.keys(Core.limits));
});

test('the person stands in a warm sunlit beam; the scene around sinks into cool shade',()=>{
 const s=scene(),{out}=lit(s);
 const face=ratio(s,out,(x,y,i)=>s.part[i]===1&&deep(s,i)),corner=ratio(s,out,(x,y)=>x<25&&y<40||x>275&&y<40);
 assert.ok(face>2,'the backlit face is lifted to sunlight: '+face);
 assert.ok(corner<.5,'the far backdrop is in shade: '+corner);
 // Warm light on the face, cool shade on the backdrop.
 let r=0,b=0;for(let y=60;y<80;y++)for(let x=140;x<160;x++){const i=(y*s.W+x)*4;r+=linear(out.data[i])-linear(s.image.data[i]);b+=linear(out.data[i+2])-linear(s.image.data[i+2]);}
 assert.ok(r>1.3*b&&r>0,'warm sun: '+r+' / '+b);
 const i=(20*s.W+10)*4,bt=linear(out.data[i+2])/linear(s.image.data[i+2]),rt=linear(out.data[i])/linear(s.image.data[i]);assert.ok(bt>rt,'cool shade: '+bt+' / '+rt);
});

test('no lit slab behind the person: the backdrop beside the head stays in shade',()=>{
 const s=scene(),{out,f}=lit(s);
 // Inside the beam's width, beside the head and shoulders, well clear of the outline.
 assert.ok(f.geo.half*300>40,'the beam is wider than the person');
 const beside=ratio(s,out,(x,y)=>y>40&&y<120&&(x>205&&x<225||x>75&&x<95)),face=ratio(s,out,(x,y,i)=>s.part[i]===1&&deep(s,i));
 assert.ok(beside<.6,'backdrop beside the head stays dark: '+beside);assert.ok(face>3*beside);
});

test('feet on the ground: the beam lands on the ground around the feet and the body casts a shadow towards the camera',()=>{
 const s=scene(),{out,b,f}=lit(s,{rayShaftAngle:0,rayShaftWidth:1});
 assert.ok(b.feet>.9,'feet seen: '+b.feet);assert.ok(f.shadow,'a cast shadow');
 // In the beam beside the feet (clear of the body's shadow), and far outside the beam.
 const ground=ratio(s,out,(x,y)=>y>262&&y<275&&(x>85&&x<110||x>190&&x<215)),far=ratio(s,out,(x,y)=>y>262&&y<275&&(x<15||x>285));
 assert.ok(ground>2*far,'sunlit ground by the feet: '+ground+' vs '+far);
 // Sun from above, behind the person: the shadow falls below the feet in the picture.
 const under=ratio(s,out,(x,y)=>y>268&&y<290&&x>140&&x<160);assert.ok(under<.8*ground,'shadow under the feet: '+under+' vs '+ground);
 const off=lit(s,{rayShaftAngle:0,rayShaftWidth:1,rayShaftShadow:0});assert.equal(off.f.shadow,null,'Bóng đổ 0: no shadow');
 assert.ok(ratio(s,off.out,(x,y)=>y>268&&y<290&&x>140&&x<160)>under*1.15,'shadow strength follows the slider');
});

test('a half-body portrait (cut at the hips, no knees): no ground light and no cast shadow',()=>{
 const s=scene({crop:true}),{out,b,f}=lit(s,{rayShaftAngle:0});
 assert.ok(b.feet<.1,'no feet: '+b.feet);assert.equal(f.shadow,null);
 const low=ratio(s,out,(x,y,i)=>y>180&&!s.inside[i]&&Math.abs(x-150)<90&&Math.abs(x-150)>45);
 assert.ok(low<.6,'the backdrop beside the waist stays in shade: '+low);
});

test('sun direction: + angles bring the sun from the right, − from the left; the beam crosses the frame that way',()=>{
 const s=scene(),b=Core.base(s.maps,{poses:s.poses});
 const r=Core.aim(b,Core.settings({rayShaftAngle:60})),l=Core.aim(b,Core.settings({rayShaftAngle:-60})),top=Core.aim(b,Core.settings({rayShaftAngle:0}));
 assert.ok(r.dx<-.8&&l.dx>.8&&Math.abs(top.dx)<1e-9&&top.dy>.99,'light travels away from the sun');
 // Sun from the left: past the person the slanted beam lands on the ground at the right edge (and the other way round).
 const edge=(o,a,b)=>ratio(s,o,(x,y)=>y>215&&y<250&&x>=a&&x<b);
 const fromLeft=lit(s,{rayShaftAngle:-60}).out,fromRight=lit(s,{rayShaftAngle:60}).out;
 assert.ok(edge(fromLeft,275,295)>2*edge(fromLeft,5,25),'−60°: lit ground on the right');
 assert.ok(edge(fromRight,5,25)>2*edge(fromRight,275,295),'+60°: lit ground on the left');
});

test('black clothes stay black (contrast-keeping lift); edges against bright sky do not glow',()=>{
 const s=scene(),{out}=lit(s);
 const face=ratio(s,out,(x,y,i)=>s.part[i]===1&&deep(s,i)),cloth=ratio(s,out,(x,y,i)=>s.part[i]===2&&deep(s,i,4));
 assert.ok(cloth<.6*face,'the black top is lifted much less than the face: '+cloth+' vs '+face);
 // Outline pixels mostly covered by the dark figure still take most of their light from the bright backdrop: they
 // follow the backdrop's shade instead of lighting up as a glowing line around the figure.
 const ring=ratio(s,out,(x,y,i)=>y>30&&y<185&&s.cover[i]>.5&&s.cover[i]<.9),backdrop=ratio(s,out,(x,y,i)=>y>30&&y<185&&!s.cover[i]&&(s.cover[i-4]>0||s.cover[i+4]>0));
 assert.ok(ring<1.25*backdrop,'no bright outline around the dark figure: '+ring+' vs backdrop '+backdrop);
});

test('the field from the raw maps equals the cached-base path, and a region render matches the full frame',()=>{
 const s=scene(),b=Core.base(s.maps,{poses:null}),p={...Core.defaults,rayShaft:.7,rayShaftAngle:25};
 const f1=Core.field(b,p,null,s.image),f2=Core.field(s.maps,p,null,s.image);
 const o1={width:s.W,height:s.H,data:s.image.data.slice()},o2={width:s.W,height:s.H,data:s.image.data.slice()};Core.render(o1,f1,{});Core.render(o2,f2,{});
 assert.ok(Buffer.from(o1.data).equals(Buffer.from(o2.data)));
 const x0=40,y0=60,x1=230,y1=250,region={width:x1-x0,height:y1-y0,data:new Uint8ClampedArray((x1-x0)*(y1-y0)*4)};
 for(let y=y0;y<y1;y++)region.data.set(s.image.data.subarray((y*s.W+x0)*4,(y*s.W+x1)*4),(y-y0)*(x1-x0)*4);
 Core.render(region,f1,{frameWidth:s.W,frameHeight:s.H,x0,y0});
 for(let y=y0;y<y1;y++)assert.ok(Buffer.from(region.data.subarray((y-y0)*(x1-x0)*4,(y-y0+1)*(x1-x0)*4)).equals(Buffer.from(o1.data.subarray((y*s.W+x0)*4,(y*s.W+x1)*4))),'row '+y);
 assert.deepEqual(Core.bounds(f1,s.W,s.H),[0,0,s.W,s.H]);
 // Live sliders (amount, darkness, colour, shadow) need no new field.
 const o3={width:s.W,height:s.H,data:s.image.data.slice()};Core.render(o3,f1,{amount:.7,settings:{...f1.settings,dark:0}});
 assert.ok(ratio(s,o3,(x,y)=>x<25&&y<40)>ratio(s,o1,(x,y)=>x<25&&y<40)+.3,'Độ tối ngoài vệt 0 keeps the backdrop bright');
});

test('adapter: off reads nothing; on asks RayVision once for person, hair and pose, redraws when found, then lights',async()=>{
 const s=scene();let reads=0,queued=0,asked=0,resolveMaps;
 let frame=s.image.data.slice();
 const ctx={canvas:{},getImageData(x,y,w,h){reads++;const d=new Uint8ClampedArray(w*h*4);for(let r=0;r<h;r++)d.set(frame.subarray(((y+r)*s.W+x)*4,((y+r)*s.W+x+w)*4),r*w*4);return{width:w,height:h,data:d};},putImageData(img,x,y){for(let r=0;r<img.height;r++)frame.set(img.data.subarray(r*img.width*4,(r+1)*img.width*4),((y+r)*s.W+x)*4);}};
 const photo={width:s.W,height:s.H};
 const context={P:{},source:photo,bodyWarp:()=>'base',queue:()=>{queued++;},document:{body:{dataset:{}},getElementById:()=>null,querySelectorAll:()=>[],activeElement:null},
  RaySunShaftCore:Core,RayRimLightCore:Rim,RayVision:{ensure(img,kinds){asked++;assert.equal(img,photo);assert.equal(JSON.stringify(kinds),JSON.stringify(['segment','hair','pose']));return new Promise(r=>{resolveMaps=()=>r({maps:s.maps,poses:s.poses});});}},Promise,Math,Number,Object,Array,JSON,String,Uint8Array,Uint8ClampedArray,Float32Array,Int32Array,WeakMap};
 context.globalThis=context;vm.createContext(context);
 vm.runInContext(read('dist/darkroom/sun-shaft.js'),context);
 assert.equal(context.bodyWarp(ctx,s.W,s.H),'base','the previous body warp still runs');assert.equal(reads,0,'strength 0: no pixel read');assert.equal(asked,0);
 assert.deepEqual(Object.keys(Core.defaults).map(k=>context.P[k]),Object.values(Core.defaults),'defaults added to P');
 context.P.rayShaft=.8;context.bodyWarp(ctx,s.W,s.H);context.bodyWarp(ctx,s.W,s.H);
 await new Promise(r=>setTimeout(r,0));assert.equal(asked,1,'one recognition for this photo');assert.match(context.RaySunShaft.message,/Đang tìm người/);
 assert.ok(Buffer.from(frame).equals(Buffer.from(s.image.data)),'nothing drawn before the person is found');
 resolveMaps();await new Promise(r=>setTimeout(r,0));await new Promise(r=>setTimeout(r,0));
 assert.equal(queued,1,'redraw once found');assert.equal(context.RaySunShaft.message,'');
 context.bodyWarp(ctx,s.W,s.H);assert.ok(!Buffer.from(frame).equals(Buffer.from(s.image.data)),'lit after the person is found');
 const i=(20*s.W+10)*4;assert.ok(frame[i]<s.image.data[i],'the backdrop darkened');
 // A frame of another shape (not this photo) is left alone.
 const before=reads;context.bodyWarp(ctx,s.W,s.W+40);assert.equal(reads,before);
});

test('wiring: keys, ranges, labels, defaults on restore, scripts, cache and the Nắng tool chip',()=>{
 const Layers=require('../dist/darkroom/effect-layers.js'),Strength=require('../dist/darkroom/filter-strength-core.js');
 assert.ok(Layers.keys.includes('rayShaft')&&Strength.keys.includes('rayShaft'));
 for(const key of Object.keys(Core.limits).filter(k=>k!=='rayShaft'))assert.deepEqual(Layers.valueLimits[key],Core.limits[key],key);
 assert.match(read('dist/darkroom/adjust-scope-core.js'),/'rayRim','rayShaft',/);
 const ranges=/rayShaft:\[0,1\],rayShaftAngle:\[-180,180\],rayShaftWidth:\[0,1\],rayShaftShift:\[-1,1\],rayShaftSoft:\[0,1\],rayShaftDark:\[0,1\],rayShaftWarm:\[0,1\],rayShaftShadow:\[0,1\]/;
 for(const file of ['dist/darkroom/ai-composer-recipes.js','dist/darkroom/preset-rules.mjs'])assert.match(read(file),ranges,file);
 assert.match(read('dist/darkroom/layer-inspector.js'),ranges,'layer inspector rebuilt');
 assert.match(read('dist/darkroom/ai-composer-core.js'),/rayShaft:\[0,1\]/);assert.match(read('dist/darkroom/ai-composer-core.js'),/OPTIONAL=\{[^}]*rayShaftAngle:\[-180,180\][^}]*rayShaftShift:\[-1,1\]/);
 for(const file of ['dist/darkroom/recipe-description.mjs','dist/darkroom/layer-parameters.mjs','dist/darkroom/ai-composer-ui.js'])for(const key of Object.keys(Core.defaults))assert.match(read(file),new RegExp("[\\[{,'\"]"+key+"['\"]?[:,]"),file+' '+key);
 for(const file of ['dist/darkroom/session.js','dist/darkroom/effect-layers.js'])assert.match(read(file),/window\.RaySunShaftCore\?\.defaults/);
 const html=read('dist/darkroom/index.html');assert.match(html,/<script src="skin-tone\.js"><\/script>[\s\S]*?<script src="sun-shaft-core\.js"><\/script>\s*<script src="sun-shaft\.js"><\/script>/);
 assert.match(html,/<div class="grp" id="shaftGroup" data-tool-only="sun">\s*<p class="lbl">Nắng chiếu người<\/p>/);
 assert.match(read('dist/darkroom/photo-controls.js'),/\['Nắng chiếu người','Nắng chiếu người'\]/);
 // v220: opening the tab or a kind of light changes nothing; a quick save waits for the person.
 assert.doesNotMatch(read('dist/darkroom/app-bridge.js'),/activateLight/);assert.match(read('dist/darkroom/photo-controls.js'),/b\.onclick=\(\)=>chooseLight\(name\);lightNav/);
 assert.match(read('dist/darkroom/quality-editor.js'),/for\(const light of \[window\.RayRimLight,window\.RaySunShaft,window\.RaySunRays\]\)if\(light\?\.busy\)\{[^}]*await light\.ready\(\)/);
 assert.match(read('dist/sw.js'),/FILES\.push\('darkroom\/sun-shaft-core\.js','darkroom\/sun-shaft\.js'\)/);
 const map=JSON.parse(read('source/module-map.json'));for(const file of ['dist/darkroom/sun-shaft-core.js','dist/darkroom/sun-shaft.js'])assert.ok(map.browserDeclarationOrder.some(m=>m.path===file),file);
 assert.ok(map.modules.some(m=>m.id==='sun-shaft'));
});
