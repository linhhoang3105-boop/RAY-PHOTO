'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Core=require('../dist/darkroom/lens-blur-core.js'),Rim=require('../dist/darkroom/rim-light-core.js'),Shaft=require('../dist/darkroom/sun-shaft-core.js');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const same=(a,b)=>Buffer.from(a.data.buffer,a.data.byteOffset,a.data.length).equals(Buffer.from(b.data.buffer,b.data.byteOffset,b.data.length));
const copy=im=>({width:im.width,height:im.height,data:im.data.slice()});
// A standing figure in red with a face, in front of a fine black/white-green pattern; optional small lamps and white border.
function scene({W=320,H=480,feet=true,lamps=[],border=0,plain=false}={}){
 const data=new Uint8ClampedArray(W*H*4),fg=new Uint8Array(W*H),hair=new Uint8Array(W*H),skin=new Uint8Array(W*H),line=feet?.88*H:H+40,part=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,on=(x>>2)+(y>>2)&1;let c=plain?[60,70,80]:on?[30,60,30]:[170,200,170];
  const dx=x-W/2,head=Math.hypot(dx,(y-.24*H)*.85)<.075*H,body=y>.32*H&&y<line&&Math.abs(dx)<.09*H+.02*(y-.32*H);
  if(head){c=[224,176,150];skin[i]=255;}else if(body)c=[190,30,40];
  if(head||body){fg[i]=255;part[i]=head?1:2;}
  for(const [lx,ly,r]of lamps)if(!part[i]&&Math.hypot(x-lx,y-ly)<=r)c=[255,250,235];
  if(border&&(x<border||y<border||x>=W-border||y>=H-border)){c=[252,251,248];fg[i]=part[i]=0;}
  data.set([...c,255],i*4);}
 const joint=(x,y)=>({x,y,visibility:.99}),pose=Array.from({length:33},()=>joint(.5,.5));pose[0]=joint(.5,.24);pose[11]=joint(.58,.34);pose[12]=joint(.42,.34);pose[23]=joint(.55,.6);pose[24]=joint(.45,.6);pose[25]=joint(.55,.75);pose[26]=joint(.45,.75);pose[27]=joint(.55,feet?.87:1.2);pose[28]=joint(.45,feet?.87:1.2);pose[31]=joint(.55,feet?.88:1.22);pose[32]=joint(.45,feet?.88:1.22);
 return{W,H,part,image:{width:W,height:H,data},maps:{width:W,height:H,foreground:fg,hair,skin},poses:[pose]};
}
function made(s){const person=Shaft.base(s.maps,{poses:s.poses});return{person,base:Core.base(s.image,person,Rim.base(s.maps,s.image))};}
function run(s,p,base=made(s).base,old){const f=Core.field(base,p,old),out=copy(s.image),changed=Core.render(out,f);return{f,out,changed};}
// Local contrast (how much of the fine pattern is left) in a window.
function detail(im,x0,y0,x1,y1){let s=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1-4;x++){const i=(y*im.width+x)*4;s+=Math.abs(im.data[i+1]-im.data[i+17]);n++;}return s/n;}
const px=(im,x,y)=>[0,1,2].map(c=>im.data[(y*im.width+x)*4+c]);

test('settings: defaults, limits, styles; Độ mờ 0 changes no pixel in any style',()=>{
 assert.equal(Core.active({}),false);assert.equal(Core.active({rayBlur:0}),false);assert.equal(Core.active({rayBlur:.4}),true);
 assert.deepEqual(Core.settings({rayBlur:4,rayBlurStyle:9,rayBlurX:-2,rayBlurAngle:900,rayBlurSize:'x',rayBlurSoft:null}),{amount:1,style:'sweep',x:0,y:Core.defaults.rayBlurY,size:Core.defaults.rayBlurSize,soft:Core.defaults.rayBlurSoft,angle:180,lights:Core.defaults.rayBlurLights});
 assert.deepEqual(Core.STYLES.map((_,i)=>Core.needsPerson({rayBlurStyle:i})),[true,false,false,true,false,false]);
 const s=scene(),{base}=made(s);
 for(let i=0;i<Core.STYLES.length;i++){const {out,changed}=run(s,{...Core.defaults,rayBlurStyle:i},base);assert.equal(changed,0);assert.ok(same(out,s.image),Core.STYLES[i]);}
});

test('Xóa phông: the person stays untouched, the backdrop loses its pattern, no red spills beside the coat',()=>{
 const s=scene({feet:false}),{out,f}=run(s,{...Core.defaults,rayBlur:.8});
 assert.ok(f.person,'a person was used');
 let moved=0,inside=0;for(let y=130;y<460;y++)for(let x=135;x<185;x++){const i=(y*s.W+x)*4;if(!s.part[y*s.W+x])continue;inside++;if([0,1,2].some(c=>Math.abs(out.data[i+c]-s.image.data[i+c])>2))moved++;}
 assert.ok(moved<inside*.002,'person pixels kept: '+moved+'/'+inside);
 assert.ok(detail(out,10,60,80,200)<.06*detail(s.image,10,60,80,200),'the pattern is gone');
 // Just outside the coat a plain blur would show a red glow: green must stay the strongest colour there.
 let red=0,n=0;for(let y=200;y<420;y++)for(const x of [96,100,104,216,220,224]){if(s.part[y*s.W+x])continue;const [r,g]=px(out,x,y);n++;if(r>g+4)red++;}
 assert.ok(n>200&&red<n*.02,'no red halo: '+red+'/'+n);
});

test('Xóa phông with visible feet: the ground they stand on stays sharp and softens with distance',()=>{
 const s=scene({feet:true}),{out}=run(s,{...Core.defaults,rayBlur:.8}),y=Math.round(.88*s.H),keep=(a,b)=>detail(out,8,a,70,b)/detail(s.image,8,a,70,b);
 assert.ok(keep(y-3,y+3)>.75,'at the feet: '+keep(y-3,y+3));assert.ok(keep(60,160)<.08,'far behind: '+keep(60,160));
 assert.ok(keep(y-3,y+3)>keep(y-60,y-54)&&keep(y-60,y-54)>=keep(60,160)-.01,'one way, no jump back');
 // A small, far or seated figure: no line across the grass where sharp ground meets blurred ground.
 for(const [top,hips]of [[.36,.71],[.2,.72],[.6,0]]){const at=Core.spread(Core.settings({rayBlur:1}),{subject:{feet:1,top,bottom:.73,hips}},1.5);let step=0;for(let v=.01;v<1;v+=.01)step=Math.max(step,Math.abs(at(.5,v)-at(.5,v-.01)));assert.ok(step<.08,'per 1 % of the height: '+step);assert.ok(at(.5,.73)<.01&&at(.5,.3)>.99&&at(.5,.99)>.5);}
});

test('Vòng tròn and Dải ngang: sharp inside, blurred outside, the guide radii match, the band turns with its angle',()=>{
 const s=scene(),base=Core.base(s.image,null,null),D=s.H;assert.equal(base.empty,null,'no person needed');
 const c={...Core.defaults,rayBlur:.8,rayBlurStyle:1,rayBlurX:.5,rayBlurY:.5,rayBlurSize:.3,rayBlurSoft:.2},{out,f}=run(s,c,base),r=Core.radii(f.settings);
 const spot=(x,y)=>f.spread(x/s.W,y/s.H);
 assert.equal(spot(160,240),0);assert.equal(spot(160+r.r0*D-2,240),0);assert.equal(spot(160,240+r.r1*D+2),1);assert.ok(spot(160,240+(r.r0+r.r1)/2*D)>.3);
 for(const [x,y]of [[160,240],[150,300]])assert.deepEqual(px(out,x,y),px(s.image,x,y),'inside the circle');
 assert.ok(detail(out,4,4,60,60)<.06*detail(s.image,4,4,60,60));
 const b={...c,rayBlurStyle:2,rayBlurSize:.1,rayBlurSoft:.1},flat=run(s,b,base,f),up=run(s,{...b,rayBlurAngle:90},base);
 assert.deepEqual(px(flat.out,6,240),px(s.image,6,240),'level band: sharp to the left edge');assert.ok(detail(flat.out,120,4,200,40)<.1*detail(s.image,120,4,200,40));
 assert.deepEqual(px(up.out,160,6),px(s.image,160,6),'upright band: sharp to the top edge');assert.ok(detail(up.out,4,220,40,260)<.1*detail(s.image,4,220,40,260));
 assert.ok(Core.radii(Core.settings({}))===null,'other styles have no guide');
});

test('Lướt smears the backdrop along its direction only and leaves the person still',()=>{
 const s=scene({feet:false,plain:true,lamps:[[60,120,3]]}),{out}=run(s,{...Core.defaults,rayBlur:.7,rayBlurStyle:3,rayBlurLights:1});
 const bright=(x,y)=>px(out,x,y)[0]-60;
 assert.ok(bright(76,120)>6&&bright(44,120)>6,'streak to both sides: '+bright(76,120));assert.ok(bright(60,136)<3,'nothing above or below');
 assert.deepEqual(px(out,160,300),px(s.image,160,300));
 const down=run(s,{...Core.defaults,rayBlur:.7,rayBlurStyle:3,rayBlurAngle:90,rayBlurLights:1}).out;assert.ok(px(down,60,136)[0]-60>6&&px(down,76,120)[0]-60<3,'Hướng 90° smears up and down');
});

test('Đốm sáng: a small lamp opens into a bright round disc; a large white wall gets no extra light',()=>{
 const s=scene({plain:true,lamps:[[60,120,2]]}),base=Core.base(s.image,null,null),p={...Core.defaults,rayBlur:1,rayBlurStyle:1,rayBlurX:.5,rayBlurY:.95,rayBlurSize:0,rayBlurSoft:0};
 const off=run(s,{...p,rayBlurLights:0},base).out,on=run(s,{...p,rayBlurLights:1},base).out;
 assert.ok(px(on,60,120)[0]>px(off,60,120)[0]+20,'brighter disc: '+px(on,60,120)[0]+' vs '+px(off,60,120)[0]);
 const R=.032*s.H,ring=[0,45,90,135,180,225,270,315].map(a=>px(on,Math.round(60+.6*R*Math.cos(a*Math.PI/180)),Math.round(120+.6*R*Math.sin(a*Math.PI/180)))[0]);
 assert.ok(Math.max(...ring)-Math.min(...ring)<24&&Math.min(...ring)>75,'round and even: '+ring);assert.ok(px(on,60+Math.round(1.7*R),120)[0]<70,'with an end, not a fog');
 // A lamp counts by its size, not by being white.
 const w=[0,1,2].map(()=>new Float32Array(200*200).fill(.05));for(const c of w)for(let y=60;y<140;y++)for(let x=60;x<140;x++)c[y*200+x]=1;for(const c of w)for(let y=20;y<23;y++)for(let x=20;x<23;x++)c[y*200+x]=1;
 const lit=Core.lamps(w,200,200,1);assert.ok(lit[0][21*200+21]>4);assert.equal(lit[0][100*200+100],1);
});

test('Mờ ảo: softer and glowing around lights, yet the drawing is still there',()=>{
 const s=scene({lamps:[[60,120,6]]}),{out}=run(s,{...Core.defaults,rayBlur:.7,rayBlurStyle:4},Core.base(s.image,null,null)),k=detail(out,200,300,300,460)/detail(s.image,200,300,300,460);
 assert.ok(k>.25&&k<.85,'detail kept: '+k);
});

test('a white scan border stays white, straight and out of the blur',()=>{
 const s=scene({border:9,feet:false}),{base}=made(s);assert.ok(base.photo,'border found');
 for(const style of [0,1,3,4]){const {out}=run(s,{...Core.defaults,rayBlur:.8,rayBlurStyle:style},base);for(const [x,y]of [[3,100],[316,300],[60,4],[250,476]])assert.deepEqual(px(out,x,y),px(s.image,x,y),Core.STYLES[style]+' '+x+','+y);const [r,g,b]=px(out,18,200);assert.ok(Math.max(r,g,b)<192&&g>r+15&&g>b+15,Core.STYLES[style]+': no white fog inside the frame '+[r,g,b]);}
 assert.equal(Core.base(scene().image,null,null).photo,null,'no border here');
 // A yellow fringe between border and scene (a scan) does not come back as a stripe inside the blurred backdrop.
 const film=scene({border:9,feet:false,plain:true});for(let y=9;y<film.H-9;y++)for(let x=9;x<11;x++)film.image.data.set([235,205,60,255],(y*film.W+x)*4);
 {const {base}=made(film);for(const style of [0,1,3]){const {out}=run(film,{...Core.defaults,rayBlur:.8,rayBlurStyle:style},base);assert.deepEqual(px(out,4,200),px(film.image,4,200));for(const x of [14,18,24]){const [r,g,b]=px(out,x,200);assert.ok(Math.abs(r-60)<9&&Math.abs(g-70)<9&&Math.abs(b-80)<9,Core.STYLES[style]+' '+x+': '+[r,g,b]);}}}
 const sky=scene({plain:true});for(let y=0;y<160;y++)for(let x=0;x<sky.W;x++)if(!sky.part[y*sky.W+x])sky.image.data.set([250,250,250,255],(y*sky.W+x)*4);assert.equal(Core.base(sky.image,null,null).photo,null,'a white sky is no border');
});

test('segmenter outlines: a missing arm is added, a wrong or picture-filling piece is not',()=>{
 const s=scene(),{person}=made(s),pts=Core.points(person,s.poses);
 assert.ok(pts.length>=1&&pts.length<=3);for(const q of pts)assert.ok(s.part[Math.floor(q.y*s.H)*s.W+Math.floor(q.x*s.W)],'each point lies on the figure');
 const w=160,h=240,arm=(x,y)=>x>94&&x<130&&y>80&&y<96,figure=new Float32Array(w*h),wall=new Float32Array(w*h).fill(1),off=new Float32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){figure[y*w+x]=s.part[y*2*s.W+x*2]||arm(x,y)?1:0;off[y*w+x]=x<30&&y<30?1:0;}
 const good=Core.outline(s.maps,[{width:w,height:h,data:figure,point:pts[0]}],person),at=(m,x,y)=>m.foreground[y*2*s.W+x*2];
 assert.equal(good.outlined,1);assert.ok(at(good,120,88)>200,'the arm is part of the figure');assert.equal(at(good,10,10),0);assert.equal(s.maps.foreground[88*2*s.W+240],0,'the shared maps are not touched');
 assert.equal(Core.outline(s.maps,[{width:w,height:h,data:wall,point:pts[0]},{width:w,height:h,data:off,point:pts[0]},{err:'x'}],person),s.maps);
 assert.equal(Core.outline(s.maps,[],person),s.maps);
});

test('sliders reuse the blurred copies; a strip of a full-size frame equals the whole frame',()=>{
 const s=scene(),{base}=made(s),p={...Core.defaults,rayBlur:.6},f=Core.field(base,p);
 assert.equal(Core.field(base,{...p,rayBlur:.9},f).steps,f.steps,'Độ mờ');assert.notEqual(Core.field(base,{...p,rayBlurLights:.9},f).steps,f.steps,'Đốm sáng needs new ones');assert.notEqual(Core.field(base,{...p,rayBlurStyle:1},f).steps,f.steps);
 const whole=copy(s.image);Core.render(whole,f);
 for(const [y0,y1]of [[0,200],[200,480]]){const part={width:s.W,height:y1-y0,data:s.image.data.slice(y0*s.W*4,y1*s.W*4)};Core.render(part,f,{frameWidth:s.W,frameHeight:s.H,x0:0,y0});assert.ok(Buffer.from(part.data.buffer).equals(Buffer.from(whole.data.slice(y0*s.W*4,y1*s.W*4).buffer)),'strip '+y0);}
 let last=1e9;for(const a of [.1,.3,.5,.7,1]){const d=detail(run(s,{...Core.defaults,rayBlur:a},base).out,200,20,300,120);assert.ok(d<=last+.2,'stronger is never sharper: '+a);last=d;}
});

test('adapter: off reads nothing; Vòng tròn works at once; Xóa phông asks once, redraws when found, keeps a quiet message',async()=>{
 const s=scene({feet:false});let reads=0,queued=0,asked=0,outlined=0,resolveMaps;let frame=s.image.data.slice();
 const ctx={canvas:{},getImageData(x,y,w,h){reads++;const d=new Uint8ClampedArray(w*h*4);for(let r=0;r<h;r++)d.set(frame.subarray(((y+r)*s.W+x)*4,((y+r)*s.W+x+w)*4),r*w*4);return{width:w,height:h,data:d};},putImageData(img,x,y){for(let r=0;r<img.height;r++)frame.set(img.data.subarray(r*img.width*4,(r+1)*img.width*4),((y+r)*s.W+x)*4);}};
 const photo={width:s.W,height:s.H},canvas=()=>({width:0,height:0,getContext:()=>({drawImage(){}})});
 const context={P:{},source:photo,bodyWarp:()=>'base',queue:()=>{queued++;},document:{body:{dataset:{}},createElement:canvas,getElementById:()=>null,querySelectorAll:()=>[],activeElement:null},
  RayLensBlurCore:Core,RaySunShaftCore:Shaft,RayRimLightCore:Rim,RayRemoveAI:{outlines(img,points){outlined++;assert.ok(points.length);return Promise.reject(Error('offline'));}},RayVision:{ensure(img,kinds){asked++;assert.equal(img,photo);assert.equal(JSON.stringify(kinds),JSON.stringify(['segment','hair','pose']));return new Promise(r=>{resolveMaps=()=>r({maps:s.maps,poses:s.poses});});}},Promise,Math,Number,Object,Array,JSON,String,Uint8Array,Uint8ClampedArray,Float32Array,Int32Array,WeakMap,Error};
 context.globalThis=context;vm.createContext(context);vm.runInContext(read('dist/darkroom/lens-blur.js'),context);
 assert.equal(context.bodyWarp(ctx,s.W,s.H),'base');assert.equal(reads,0,'Độ mờ 0: no pixel read');assert.equal(asked,0);
 assert.deepEqual(Object.keys(Core.defaults).map(k=>context.P[k]),Object.values(Core.defaults));
 Object.assign(context.P,{rayBlur:.6,rayBlurStyle:1});context.bodyWarp(ctx,s.W,s.H);assert.equal(asked,0,'a circle needs no recognition');assert.ok(!Buffer.from(frame).equals(Buffer.from(s.image.data)));
 frame=s.image.data.slice();context.P.rayBlurStyle=0;context.bodyWarp(ctx,s.W,s.H);context.bodyWarp(ctx,s.W,s.H);await new Promise(r=>setTimeout(r,0));
 assert.equal(asked,1);assert.match(context.RayLensBlur.message,/Đang tìm người/);assert.equal(context.RayLensBlur.busy,true,'saving has to wait');assert.ok(Buffer.from(frame).equals(Buffer.from(s.image.data)),'nothing drawn before the person is found');
 resolveMaps();for(let i=0;i<6;i++)await new Promise(r=>setTimeout(r,0));
 assert.equal(outlined,1,'the finer outline is tried');assert.equal(queued,1,'redrawn once, also when the finer outline failed');assert.equal(context.RayLensBlur.message,'');
 context.bodyWarp(ctx,s.W,s.H);assert.ok(!Buffer.from(frame).equals(Buffer.from(s.image.data)));const i=(300*s.W+160)*4;assert.equal(frame[i],s.image.data[i],'the person is the same');
 assert.equal(context.RayLensBlur.busy,false);assert.equal(await context.RayLensBlur.ready(),false,'nothing to wait for');
 const before=reads;context.document.body.classList={contains:c=>c==='ray-video-mode'};context.bodyWarp(ctx,s.W,s.H);assert.equal(reads,before,'without WebGL2 a video frame is left alone');assert.match(context.RayLensBlur.message,/chưa vẽ được blur cho video/);context.document.body.classList=undefined;context.bodyWarp(ctx,s.W,s.W+40);assert.equal(reads,before,'a frame of another shape is left alone');
});

test('adapter: a photo without anybody is left as it is',async()=>{
 const photo={width:300,height:200},context={P:{},source:photo,bodyWarp(){},queue(){},document:{body:{dataset:{}},getElementById:()=>null,querySelectorAll:()=>[]},RayLensBlurCore:Core,RaySunShaftCore:Shaft,RayRimLightCore:Rim,RayVision:{ensure:()=>Promise.resolve({maps:null,poses:[]})},Promise,WeakMap,Math,Number,Object,Array,String,Error};
 context.globalThis=context;vm.createContext(context);vm.runInContext(read('dist/darkroom/lens-blur.js'),context);context.P.rayBlur=.5;
 const ctx={canvas:{},getImageData(){throw Error('must not read');}};context.bodyWarp(ctx,300,200);for(let i=0;i<4;i++)await new Promise(r=>setTimeout(r,0));context.bodyWarp(ctx,300,200);
});

test('crop, turn and flip carry the sharp spot along; an unused blur is not touched',()=>{
 const Photo=require('../dist/darkroom/photo-edit-core.js'),p={rayBlur:.6,rayBlurStyle:2,rayBlurX:.25,rayBlurY:.4,rayBlurSize:.3,rayBlurAngle:20},snap=q=>({p:q,focus:{cx:.5,cy:.5,rx:.2,ry:.2},sun:{x:.5,y:.5},leak:{x:.5,y:.5},layers:[]});
 const map=(kind,rect,q=p)=>Photo.remap(snap(q),400,300,Photo.operation(400,300,kind,rect)).p,near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
 const x=map('flipX');near(x.rayBlurX,.75);near(x.rayBlurY,.4);near(x.rayBlurAngle,-20);near(x.rayBlurSize,.3);
 const r=map('right');near(r.rayBlurX,.6);near(r.rayBlurY,.25);near(r.rayBlurAngle,-70);
 const c=map('crop',{x:0,y:0,width:.5,height:1});near(c.rayBlurX,.5);near(c.rayBlurAngle,20);near((.02+.3*c.rayBlurSize)*300,(.02+.3*.3)*400);
 const off=map('flipX',null,{...p,rayBlur:0});near(off.rayBlurX,.25);
});

test('wiring: keys, ranges, labels, defaults on restore, scripts, cache, section and module map',()=>{
 const Layers=require('../dist/darkroom/effect-layers.js'),Strength=require('../dist/darkroom/filter-strength-core.js');
 assert.ok(Layers.keys.includes('rayBlur')&&Strength.keys.includes('rayBlur'));
 for(const key of Object.keys(Core.limits).filter(k=>k!=='rayBlur'))assert.deepEqual(Layers.valueLimits[key],Core.limits[key],key);
 assert.match(read('dist/darkroom/adjust-scope-core.js'),/'rayShaft','rayTia','rayBlur',/);
 const ranges=/rayBlur:\[0,1\],rayBlurStyle:\[0,5\],rayBlurX:\[0,1\],rayBlurY:\[0,1\],rayBlurSize:\[0,1\],rayBlurSoft:\[0,1\],rayBlurAngle:\[-180,180\],rayBlurLights:\[0,1\]/;
 for(const file of ['dist/darkroom/ai-composer-recipes.js','dist/darkroom/preset-rules.mjs','dist/darkroom/layer-inspector.js'])assert.match(read(file),ranges,file);
 assert.match(read('dist/darkroom/ai-composer-core.js'),/rayBlur:\[0,1\]/);assert.match(read('dist/darkroom/ai-composer-core.js'),/OPTIONAL=\{[^}]*rayBlurStyle:\[0,5\][^}]*rayBlurLights:\[0,1\]/);
 for(const file of ['dist/darkroom/recipe-description.mjs','dist/darkroom/layer-parameters.mjs','dist/darkroom/ai-composer-ui.js'])for(const key of Object.keys(Core.defaults))assert.match(read(file),new RegExp("[\\[{,'\"]"+key+"['\"]?[:,]"),file+' '+key);
 for(const file of ['dist/darkroom/session.js','dist/darkroom/effect-layers.js'])assert.match(read(file),/window\.RayLensBlurCore\?\.defaults/);
 const html=read('dist/darkroom/index.html');assert.match(html,/<script src="sun-rays\.js"><\/script>\s*<script src="lens-blur-core\.js"><\/script>\s*<script src="lens-blur\.js"><\/script>\s*<script src="lens-blur-gl\.js"><\/script>\s*<script src="person-quick\.js"><\/script>/,'after the lights, so lamps and sunbeams are blurred too');
 assert.match(html,/<div class="grp" id="blurGroup" data-tool-only="blur">\s*<p class="lbl">Blur<\/p>/);
 assert.match(read('dist/darkroom/quality-editor.js'),/RayLensBlur\?\.busy\)\{[^}]*await window\.RayLensBlur\.ready\(\)/,'saving waits for the person');assert.doesNotMatch(read('dist/darkroom/video-editor.js'),/blurGroup/,'Blur is offered for videos too');
 assert.match(read('dist/sw.js'),/FILES\.push\('darkroom\/lens-blur-core\.js','darkroom\/lens-blur\.js'\)/);
 const map=JSON.parse(read('source/module-map.json')),order=map.browserDeclarationOrder.map(m=>m.path);assert.equal(order.indexOf('dist/darkroom/lens-blur.js'),order.indexOf('dist/darkroom/sun-rays.js')+2);assert.ok(map.modules.some(m=>m.id==='lens-blur'));
 assert.match(read('dist/darkroom/remove-ai.js'),/if\(Array\.isArray\(point\)\)return point\.map/);assert.equal(typeof require('../dist/darkroom/remove-ai.js').outlines,'function');
});

test('recipe text names the style and gives angles in degrees',async()=>{
 const {describeRecipe}=await import('../dist/darkroom/recipe-description.mjs'),text=describeRecipe({layers:[{rayBlur:.6,rayBlurStyle:2,rayBlurAngle:-12}]})[0].values.join(' · ');
 assert.match(text,/Blur: 60/);assert.match(text,/Kiểu blur: Dải ngang/);assert.match(text,/Hướng blur \(°\): -12/);
});
