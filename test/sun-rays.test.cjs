/* "Tia nắng" (v220): rays fanning out from the sun. Synthetic scenes only (no user photos). */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Core=require('../dist/darkroom/sun-rays-core.js'),Rim=require('../dist/darkroom/rim-light-core.js'),Photo=require('../dist/darkroom/photo-edit-core.js');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const lum=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
// A dark forest under a pale sky; optional: a glowing sun, a person (mask 1 inside a box).
function scene({W=320,H=240,sun=null,sky=[150,165,190],ground=[52,60,40]}={}){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let c=y<H*.3?sky:ground;if(sun){const r=Math.hypot(x-sun[0]*W,y-sun[1]*H)/W;if(r<.12){const t=Math.max(0,1-r/.12);c=c.map(v=>v+(255-v)*Math.min(1,t*1.8));}}data.set([...c,255],(y*W+x)*4);}
 return{data,width:W,height:H};
}
const copy=im=>({...im,data:im.data.slice()});
function lit(im,p={},mask=null){const f=Core.field(im,{...Core.defaults,rayTia:.8,...p},mask),out=copy(im);const changed=Core.render(out,f);return{f,out,changed};}
const mean=(im,x0,y0,x1,y1)=>{let s=0,n=0;for(let y=Math.round(y0*im.height);y<y1*im.height;y++)for(let x=Math.round(x0*im.width);x<x1*im.width;x++){s+=lum(im.data,(y*im.width+x)*4);n++;}return s/n;};
// Brightness along an arc around the sun: how it varies tells the rays apart.
function arc(im,sun,r,from,to,n=160){const v=[];for(let k=0;k<n;k++){const a=(from+(to-from)*k/(n-1))*Math.PI/180,x=Math.round(sun[0]*im.width+Math.cos(a)*r*im.width),y=Math.round(sun[1]*im.height+Math.sin(a)*r*im.width);if(x>=0&&y>=0&&x<im.width&&y<im.height)v.push(lum(im.data,(y*im.width+x)*4));}return v;}
const peaks=(v,by)=>{let n=0,up=v[0],down=v[0],rising=true;for(const x of v){if(rising){up=Math.max(up,x);if(x<up-by){n++;rising=false;down=x;}}else{down=Math.min(down,x);if(x>down+by){rising=true;up=x;}}}return n+(rising&&up>down+by?1:0);};

test('off (strength 0) changes nothing; settings are clamped',()=>{
 const im=scene(),f=Core.field(im,{...Core.defaults},null),out=copy(im);assert.equal(Core.render(out,f),0);assert.ok(Buffer.from(out.data).equals(Buffer.from(im.data)));assert.equal(Core.active({rayTia:0}),false);assert.equal(Core.defaults.rayTia,0);
 const s=Core.settings({rayTia:4,rayTiaX:-9,rayTiaY:'x',rayTiaAngle:500});assert.deepEqual([s.amount,s.x,s.y,s.angle,s.spread],[1,-.3,Core.defaults.rayTiaY,180,Core.defaults.rayTiaSpread]);
});

test('separate warm rays spread from the sun, fade with distance and never lie like stripes over the whole photo',()=>{
 const im=scene(),sun=[.85,-.04],{out}=lit(im),v=arc(out,sun,.5,95,140);
 assert.ok(peaks(v,5)>=3,'several rays: '+peaks(v,5));assert.ok(Math.max(...v)-Math.min(...v)>18,'clear light and shade between them');
 // The arc stays on the dark ground, so its light and shade come from the rays alone.
 const near=mean(out,.55,.35,.85,.5)-mean(im,.55,.35,.85,.5),far=mean(out,0,.85,.15,1)-mean(im,0,.85,.15,1);assert.ok(near>12&&near>4*Math.max(.5,far),'fades: '+near.toFixed(1)+' / '+far.toFixed(1));
 let r=0,b=0;for(let i=0;i<im.data.length;i+=4){r+=out.data[i]-im.data[i];b+=out.data[i+2]-im.data[i+2];}assert.ok(r>1.3*b,'warm');
});

test('strength, number, length, spread, direction, softness and colour each do what they say',()=>{
 const im=scene(),sun=[.85,-.04],base=lit(im).out,gain=o=>mean(o,0,0,1,1)-mean(im,0,0,1,1);
 assert.ok(gain(lit(im,{rayTia:.4}).out)<.75*gain(base));
 assert.ok(peaks(arc(lit(im,{rayTiaCount:1,rayTiaSoft:.1}).out,sun,.5,95,140),3)>peaks(arc(lit(im,{rayTiaCount:0,rayTiaSoft:.1}).out,sun,.5,95,140),3));
 const corner=o=>mean(o,0,.6,.3,1);assert.ok(corner(lit(im,{rayTiaLength:1}).out)>corner(base)+3);assert.ok(corner(lit(im,{rayTiaLength:0}).out)<corner(base));
 const side=o=>mean(o,.9,.5,1,1);assert.ok(side(lit(im,{rayTiaSpread:1}).out)>side(lit(im,{rayTiaSpread:.1}).out)+2);
 assert.ok(side(lit(im,{rayTiaAngle:-45}).out)>side(lit(im,{rayTiaAngle:30}).out)+2,'the fan turns');
 const step=o=>{const v=arc(o,sun,.5,95,140,400);let m=0;for(let i=1;i<v.length;i++)m=Math.max(m,Math.abs(v[i]-v[i-1]));return m;};assert.ok(step(lit(im,{rayTiaSoft:0}).out)>step(lit(im,{rayTiaSoft:1}).out));
 const blue=o=>{let s=0;for(let i=2;i<o.data.length;i+=4)s+=o.data[i]-im.data[i];return s;};assert.ok(blue(lit(im,{rayTiaWarm:1}).out)<.6*blue(lit(im,{rayTiaWarm:0}).out));
 assert.ok(!Buffer.from(lit(im,{rayTiaSeed:9}).out.data).equals(Buffer.from(base.data)),'another pattern');assert.ok(Buffer.from(lit(im).out.data).equals(Buffer.from(base.data)),'the same one every time');
});

test('the rays pass behind the person',()=>{
 const im=scene(),w=160,h=120,data=new Float32Array(w*h);for(let y=50;y<120;y++)for(let x=70;x<100;x++)data[y*w+x]=1;const mask={data,width:w,height:h},box=[72/160,55/120,98/160,1];
 const plain=lit(im).out,behind=lit(im,{rayTiaFront:0},mask).out,some=lit(im,{},mask).out,full=lit(im,{rayTiaFront:1},mask).out,at=o=>mean(o,...box)-mean(im,...box);
 assert.ok(at(plain)>6);assert.ok(Math.abs(at(behind))<.8,'not over the person');assert.ok(at(some)>.15*at(plain)&&at(some)<.55*at(plain),'a little by default');assert.ok(at(full)>.85*at(plain)*.8);
 assert.ok(mean(behind,.2,.5,.4,.8)>mean(im,.2,.5,.4,.8)+4,'the scene beside them is lit');
});

test('the photo itself decides: open sky lets strong rays through, a wall in front of the sun weakens them',()=>{
 const W=320,H=240,im=scene({W,H,sky:[52,60,40]});for(let y=0;y<60;y++)for(let x=150;x<230;x++)im.data.set([225,235,245,255],(y*W+x)*4);
 const sun={rayTiaX:.6,rayTiaY:-.04,rayTiaSpread:1},{f}=lit(im,sun),dark=lit(scene({W,H,sky:[52,60,40]}),sun).f,cell=(g,x,y)=>g.open.plane[Math.round(y*(g.open.height-1))*g.open.width+Math.round(x*(g.open.width-1))];
 assert.ok(cell(f,.6,.6)>cell(f,.05,.3)+.3,'under the gap / behind the wall');assert.ok(f.open.weight>.5);assert.ok(dark.open.weight<.2,'nothing to read: even rays');
});

test('finding the sun: a glow in the picture, a pale sky above it, or the brighter corner',()=>{
 const a=Core.guess(scene({sun:[.3,.2]}));assert.ok(Math.abs(a.x-.3)<.06&&Math.abs(a.y-.2)<.07,JSON.stringify(a));
 const top=Core.guess(scene({sun:[.7,.02]}));assert.ok(Math.abs(top.x-.7)<.06&&top.y<0,'cut by the frame: just outside it '+JSON.stringify(top));
 const flat=scene();for(let y=0;y<240;y++)for(let x=0;x<320;x++)flat.data.set([90+x/8,90+x/8,90+x/8,255],(y*320+x)*4);const c=Core.guess(flat);assert.ok(c.x>.8&&c.y<0);
});

test('preview and full size agree; bands equal the whole; highlights stay below pure white; a coarse grid while dragging looks the same',()=>{
 const small=scene(),big=scene({W:960,H:720}),f=Core.field(small,{...Core.defaults,rayTia:.8},null),a=copy(small),b=copy(big);Core.render(a,f);Core.render(b,f);
 for(const [x,y]of [[.3,.5],[.6,.4],[.7,.7],[.2,.2]])assert.ok(Math.abs(mean(a,x,y,x+.05,y+.05)-mean(b,x,y,x+.05,y+.05))<1.5);
 const bands=copy(big);for(let y=0;y<720;y+=100){const h=Math.min(100,720-y),part={width:960,height:h,data:bands.data.slice(y*3840,(y+h)*3840)};Core.render(part,f,{frameWidth:960,frameHeight:720,y0:y});bands.data.set(part.data,y*3840);}assert.ok(Buffer.from(bands.data).equals(Buffer.from(b.data)));
 const bright=scene({sky:[240,242,245],ground:[200,200,195]}),o=lit(bright,{rayTia:1}).out;let clipped=0;for(let i=0;i<o.data.length;i+=4)if(o.data[i]>=255&&o.data[i+1]>=255&&o.data[i+2]>=255)clipped++;assert.ok(clipped<.08*320*240,'clipped '+clipped);
 const coarse=copy(small);Core.render(coarse,Core.field(small,{...Core.defaults,rayTia:.8},null,{grid:200,open:f.open}));assert.ok(Math.abs(mean(coarse,.4,.3,.8,.7)-mean(a,.4,.3,.8,.7))<1.5);
});

test('v221: while a finger moves them the rays are looked up, not worked out again, and look the same',()=>{
 const im=scene({sun:[.3,.2]}),mask={data:new Float32Array(80*60).map((_,i)=>i%80>30&&i%80<45&&i>80*25?1:0),width:80,height:60},base=Core.base(im,mask);
 for(const p of [{},{rayTiaX:.3,rayTiaY:.2,rayTiaAngle:150},{rayTiaX:1.3,rayTiaY:1.3},{rayTiaX:-.3,rayTiaY:-.3,rayTiaLength:1,rayTiaCount:1,rayTiaSoft:0}]){
  const q={...Core.defaults,rayTia:.8,...p},rest=Core.field(im,q,mask,{grid:300}),again=Core.field(im,q,mask,{grid:300,base}),quick=Core.field(im,q,mask,{grid:300,base,quick:true});assert.deepEqual(again.rays,rest.rays,'the prepared reading changes nothing');
  let off=0;for(let i=0;i<rest.rays.length;i++)off+=Math.abs(rest.rays[i]-quick.rays[i]);assert.ok(off/rest.rays.length<.02,JSON.stringify(p)+' '+off/rest.rays.length);assert.equal(quick.open.quick,true);assert.equal(rest.open.quick,false);}
});

test('v221: handles – the rays keep their direction when moved, and the knob is always in reach',()=>{
 const W=382,H=286,near=(a,b,m)=>assert.ok(Math.abs(((a-b+540)%360)-180)<1e-6,m+': '+a+' ≠ '+b);
 for(const [x,y]of [[.2,.1],[.9,.9],[.5,.55],[-.3,.4],[1.3,-.3]])for(const way of [-150,-20,0,64,179]){const s=Core.settings({rayTia:1,rayTiaX:x,rayTiaY:y,rayTiaAngle:Core.aim(x,y,W,H,way)});near(Core.direction(s,W,H),way,x+' '+y);assert.ok(s.angle>=-180&&s.angle<=180);}
 for(let x=-.3;x<=1.31;x+=.1)for(let y=-.3;y<=1.31;y+=.1)for(let angle=-180;angle<180;angle+=30)for(const length of [0,.6,1]){
  const s=Core.settings({rayTia:1,rayTiaX:x,rayTiaY:y,rayTiaAngle:angle,rayTiaLength:length}),h=Core.handles(s,W,H),at=[x,y,angle,length].join(' ');
  assert.ok(h.knob.x>=19.9&&h.knob.y>=19.9&&h.knob.x<=W-19.9&&h.knob.y<=H-19.9,'inside '+at);assert.ok(Math.hypot(h.knob.x-h.seen.x,h.knob.y-h.seen.y)>=51.9,'apart from the sun '+at);assert.ok(h.seen.x>=14&&h.seen.x<=W-14);}
 const s=Core.settings({rayTia:1,rayTiaX:.4,rayTiaY:.15,rayTiaAngle:Core.aim(.4,.15,W,H,-28)}),h=Core.handles(s,W,H);assert.ok(Math.abs(Math.atan2(h.knob.y-h.seen.y,h.knob.x-h.seen.x)*180/Math.PI+28)<40,'beside the sun, about where the rays go');
});

test('sunlight turns and flips with the photo (rim light and sun shaft too)',()=>{
 const p={rayTia:.5,rayTiaX:.2,rayTiaY:-.04,rayTiaAngle:25,rayShaft:.7,rayShaftAngle:-50,rayShaftShift:.3,rayRim:.6,rayRimAngle:30,brushStrokes:[]},snap=q=>({p:q,focus:{cx:.5,cy:.5,rx:.3,ry:.3},sun:{x:.5,y:.1},leak:{x:.9,y:.1},layers:[]});
 const go=(kind,q=p)=>Photo.remap(snap(q),1600,1200,Photo.operation(1600,1200,kind,{x:.1,y:.1,width:.8,height:.8})).p,near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
 const x=go('flipX');near(x.rayTiaX,.8);near(x.rayTiaY,-.04);near(x.rayTiaAngle,-25);near(x.rayShaftAngle,50);near(x.rayShaftShift,-.3);near(x.rayRimAngle,-30);
 const r=go('right');near(r.rayTiaX,1.04);near(r.rayTiaY,.2);near(r.rayTiaAngle,25);near(r.rayShaftAngle,40);near(r.rayRimAngle,120);near(r.rayShaftShift,.3);
 const y=go('flipY');near(((y.rayShaftAngle%360)+360)%360,230);near(((y.rayRimAngle%360)+360)%360,150);
 const c=go('crop');near(c.rayTiaX,.125);near(c.rayShaftAngle,-50);near(c.rayRimAngle,30);
 const off=go('flipX',{...p,rayTia:0,rayShaft:0,rayRim:0});near(off.rayTiaX,.2);near(off.rayShaftAngle,-50);near(off.rayRimAngle,30);
});

function page({maps=null,video=false,guide=false}={}){
 const im=scene({sun:[.3,.2]}),frame=im.data.slice(),photo={width:im.width,height:im.height},listeners={};let reads=0,queued=0,asked=0,resolve;
 const ctx={canvas:{},getImageData(x,y,w,h){reads++;return{width:w,height:h,data:frame.slice(y*w*4,(y+h)*w*4)};},putImageData(i,x,y){frame.set(i.data,y*i.width*4);}};
 const make=()=>({width:0,height:0,getContext(){const self=this;return{drawImage(){},getImageData:()=>({width:self.width,height:self.height,data:im.data.slice()})};}});
 const node=()=>{const names=new Set();return{style:{},dataset:{},hidden:false,append(){},setAttribute(){},addEventListener(){},classList:{toggle:(k,v)=>v?names.add(k):names.delete(k),contains:k=>names.has(k)},getBoundingClientRect:()=>({left:0,top:0,width:400,height:300})};},wrap=node(),hold={};let kept=[],held=0;const steps=[];
 const extra=guide?{bodyGeo:()=>({ox:40,oy:60,W:320,H:240,k:1}),syncOval(){},syncControls(){},
  RayControls:{captureSelection:()=>({lightName:'Tia nắng'}),bindTransform(el,h){el.parentElement=wrap;Object.assign(hold,{surface:el,...h});}},
  RaySession:{record(label){if(held)return false;if(label)steps.push(label);return true;},suspendTransient(){held++;let done=false;return()=>{if(!done){done=true;held--;}};}},
  RayDateTap:{shows:0,on:false,over(){return this.on;},show(){this.shows++;return true;},say(){}},
  RayAdjustScope:{defaults:{adjustRegion:'all',adjustRegionStack:[],adjustRegionTargets:[]}},
  RayLayers:{capture:()=>kept.slice(),restore(v){kept=v.map(l=>({...l,p:{...l.p}}));},active:p=>Core.active(p)||Number(p.fade)>.001}}:{};
 const context={...extra,P:{},source:photo,bodyWarp:()=>'base',queue(){queued++;},setTimeout,clearTimeout,document:{body:{dataset:guide?{editorTool:'sun'}:{},classList:{contains:c=>video&&c==='ray-video-mode'}},getElementById:id=>guide&&id==='canvasWrap'?wrap:null,querySelectorAll:()=>[],querySelector:()=>null,createElement:kind=>kind==='canvas'?make():node(),activeElement:null},
  RaySunRaysCore:Core,RayRimLightCore:Rim,RayVision:{ensure(img,kinds){asked++;assert.equal(img,photo);assert.equal(JSON.stringify(kinds),JSON.stringify(['segment','hair']));return new Promise(r=>{resolve=()=>r({maps});});}},Promise,Math,Number,Object,Array,JSON,String,Uint8Array,Uint8ClampedArray,Float32Array,Int32Array,WeakMap,WeakSet};
 context.globalThis=context;vm.createContext(context);vm.runInContext(read('dist/darkroom/sun-rays.js'),context);
 const at=(x,y)=>({clientX:40+x*320,clientY:60+y*240}),drag=(a,b,{steps:n=3}={})=>{const c=hold.start(at(...a));if(!c)return null;for(let i=1;i<=n;i++)hold.move(c,{dx:(b[0]-a[0])*320*i/n,dy:(b[1]-a[1])*240*i/n});hold.end(c);return c;};
 return{hold,steps,at,drag,get held(){return held;},get kept(){return kept;},set kept(v){kept=v;},context,ctx,im,frame,photo,get reads(){return reads;},get queued(){return queued;},get asked(){return asked;},found:async()=>{resolve();for(let i=0;i<4;i++)await new Promise(r=>setTimeout(r,0));}};
}
test('adapter: off reads nothing; on draws at once, then again behind the person; saving can wait for that',async()=>{
 const s=page({maps:null}),{context:c,ctx,im}=s;assert.equal(c.bodyWarp(ctx,320,240),'base');assert.equal(s.reads,0);assert.equal(s.asked,0);assert.deepEqual(Object.keys(Core.defaults).map(k=>c.P[k]),Object.values(Core.defaults));
 c.RaySunRays.findSun();assert.ok(Math.abs(c.P.rayTiaX-.3)<.06,'the sun of this photo');c.P.rayTia=.6;assert.equal(c.RaySunRays.busy,false);
 c.bodyWarp(ctx,320,240);assert.ok(!Buffer.from(s.frame).equals(Buffer.from(im.data)),'rays at once');await new Promise(r=>setTimeout(r,0));assert.equal(s.asked,1);assert.equal(c.RaySunRays.busy,true);assert.match(c.RaySunRays.message,/nằm sau người/);
 let waited=false;const wait=c.RaySunRays.ready().then(()=>{waited=true;});await new Promise(r=>setTimeout(r,0));assert.equal(waited,false);await s.found();await wait;assert.equal(c.RaySunRays.busy,false);assert.equal(s.queued,1,'redraw once');assert.equal(c.RaySunRays.message,'');
 const reads=s.reads;c.bodyWarp(ctx,320,300);assert.equal(s.reads,reads,'another shape is not this photo');
});
test('adapter: a video asks for no person and keeps one steady set of rays',async()=>{
 const s=page({video:true}),c=s.context;c.P.rayTia=.6;c.bodyWarp(s.ctx,320,240);await new Promise(r=>setTimeout(r,0));assert.equal(s.asked,0);assert.equal(c.RaySunRays.busy,false);assert.ok(!Buffer.from(s.frame).equals(Buffer.from(s.im.data)));
});

const seen=s=>{const q=Core.settings(s.context.P),h=Core.handles(q,320,240);return{q,dir:Core.direction(q,320,240),knob:[h.knob.x/320,h.knob.y/240],dot:[h.seen.x/320,h.seen.y/240]};},close=(a,b,m,e=.002)=>assert.ok(Math.abs(a-b)<=e,(m||'')+' '+a+' ≠ '+b);
test('v221: a drag anywhere on the photo carries the rays along; on the sun it moves the sun and they keep pointing into the photo',()=>{
 const s=page({guide:true}),P=s.context.P;assert.equal(s.hold.start(s.at(.5,.5)),null,'nothing to move at strength 0');
 Object.assign(P,{rayTia:.6,rayTiaX:.3,rayTiaY:.05,rayTiaAngle:10});const was=seen(s);
 s.drag([.6,.7],[.8,.8]);let now=seen(s);close(now.q.x,.5);close(now.q.y,.15);close(now.dir,was.dir,'same direction',.06);assert.equal(now.q.length,was.q.length);assert.deepEqual(s.steps,['Dời tia nắng'],'one step to undo');assert.equal(s.held,0);
 s.drag([.95,.9],[-.9,.9]);assert.equal(P.rayTiaX,-.3,'no further than its range');
 Object.assign(P,{rayTiaX:.3,rayTiaY:.2,rayTiaAngle:0});s.drag([.3,.2],[.8,.2]);now=seen(s);close(now.q.x,.8);assert.equal(now.q.angle,0,'still pointing at the middle');assert.ok(now.dir>90,'so they turned round');
});
test('v221: the knob turns the rays and makes them longer or shorter; the sun stays',()=>{
 const s=page({guide:true}),P=s.context.P;Object.assign(P,{rayTia:.6,rayTiaX:.5,rayTiaY:.1});const was=seen(s);close(was.dir,90,'',.01);
 s.drag(was.knob,[.85,.1]);let now=seen(s);close(now.dir,0,'to the right',.6);assert.equal(now.q.x,.5);assert.equal(now.q.y,.1);assert.deepEqual(s.steps,['Đổi hướng tia nắng']);
 Object.assign(P,{rayTiaAngle:0,rayTiaLength:.6});s.drag(was.knob,[was.knob[0],was.knob[1]-.2]);assert.ok(seen(s).q.length<.5);close(seen(s).dir,90,'',.1);
});
test('v221: two fingers move, twist and stretch; a tap puts the sun there, but a tap on the date is left to the date',()=>{
 const s=page({guide:true}),P=s.context.P,g=s.hold.gesture;Object.assign(P,{rayTia:.6,rayTiaX:.5,rayTiaY:.2,rayTiaAngle:-30});const was=seen(s);
 const c=g.start([s.at(.4,.5),s.at(.6,.5)]);g.move(c,[s.at(.4,.5),s.at(.6,.5)]);assert.equal(P.rayTiaX,.5,'resting fingers change nothing');assert.equal(s.held,0);
 g.move(c,[{clientX:232,clientY:140},{clientX:232,clientY:240}]);assert.equal(s.held,1,'no step is written half-way');g.end(c);assert.equal(s.held,0);const now=seen(s);close(now.q.x,.6);close(now.dir,((was.dir+90+540)%360)-180,'quarter turn',.2);assert.ok(now.q.length>was.q.length);assert.deepEqual(s.steps,['Xoay / phóng tia nắng']);
 s.drag([.2,.3],[.2,.3]);close(P.rayTiaX,.2);close(P.rayTiaY,.3);s.drag([.3,.005],[.3,.005]);assert.ok(P.rayTiaY<0,'at the very edge: just outside the frame');
 const kept=P.rayTiaX;s.context.RayDateTap.on=true;s.drag([.8,.9],[.8,.9]);assert.equal(P.rayTiaX,kept);s.drag([.8,.9],[.7,.9]);close(P.rayTiaX,kept-.1,'a drag from the date does move them');
});
test('v221: applied rays can still be moved: they come back from their layer, look the same, and nothing else is touched',()=>{
 const s=page({guide:true}),P=s.context.P,rays={rayTia:.7,rayTiaX:.4,rayTiaY:.1,rayTiaAngle:20,rayTiaLength:.8,rayTiaWarm:.2},layer=(id,p,more={})=>({id,enabled:true,title:id,p:{...Core.defaults,...p},...more});
 s.kept=[layer('film',{fade:.5}),layer('rays',rays)];s.drag([.5,.5],[.5,.5]);assert.equal(P.rayTia,0);assert.equal(s.kept.length,2,'a tap changes nothing');assert.equal(s.context.RayDateTap.shows,1,'and shows a hidden date');
 s.drag([.6,.6],[.7,.6]);assert.deepEqual(s.kept.map(l=>l.id),['film'],'a layer with only rays goes');close(P.rayTiaX,.5);for(const k of ['rayTia','rayTiaLength','rayTiaWarm'])assert.equal(P[k],rays[k]);
 P.rayTia=0;s.kept=[layer('both',{...rays,fade:.4})];assert.equal(s.context.RaySunRays.takeBack(),true);assert.equal(s.kept[0].p.fade,.4,'the colour in the same layer stays');assert.equal(s.kept[0].p.rayTia,0);assert.equal(P.rayTia,.7);
 P.rayTia=0;s.kept=[layer('part',{...rays,adjustRegion:'in'})];assert.equal(s.context.RaySunRays.takeBack(),true);assert.equal(P.adjustRegion,'in','rays kept to a region bring it along');
 Object.assign(P,{rayTia:0,fade:.3,adjustRegion:'all'});s.kept=[layer('part',{...rays,adjustRegion:'in'})];assert.equal(s.context.RaySunRays.takeBack(),false,'not when that would spread them');
 P.fade=0;for(const l of [layer('off',rays,{enabled:false}),layer('ai',rays,{aiComposer:{}})]){s.kept=[l];assert.equal(s.context.RaySunRays.takeBack(),false,l.id);assert.equal(s.hold.start(s.at(.5,.5)),null);}
});

test('wiring: keys, ranges, labels, defaults on restore, scripts, cache, the Nắng chip and module map',()=>{
 const Layers=require('../dist/darkroom/effect-layers.js'),Strength=require('../dist/darkroom/filter-strength-core.js');assert.ok(Layers.keys.includes('rayTia')&&Strength.keys.includes('rayTia'));
 for(const key of Object.keys(Core.limits).filter(k=>k!=='rayTia'))assert.deepEqual(Layers.valueLimits[key],Core.limits[key],key);
 const ranges=Object.entries(Core.limits).map(([k,v])=>k+':['+v.map(n=>String(n).replace('0.','.')).join(',')+']').join(',');
 for(const file of ['dist/darkroom/ai-composer-recipes.js','dist/darkroom/preset-rules.mjs','dist/darkroom/layer-inspector.js'])assert.ok(read(file).includes(ranges),file+' '+ranges);
 assert.match(read('dist/darkroom/ai-composer-core.js'),/rayTia:\[0,1\]/);assert.match(read('dist/darkroom/ai-composer-core.js'),/OPTIONAL=\{[^}]*rayTiaX:\[-\.3,1\.3\][^}]*rayTiaSeed:\[0,99\]/);
 for(const file of ['dist/darkroom/recipe-description.mjs','dist/darkroom/layer-parameters.mjs','dist/darkroom/ai-composer-ui.js'])for(const key of Object.keys(Core.defaults))assert.match(read(file),new RegExp("[\\[{,'\"]"+key+"['\"]?[:,]"),file+' '+key);
 for(const file of ['dist/darkroom/session.js','dist/darkroom/effect-layers.js'])assert.match(read(file),/window\.RaySunRaysCore\?\.defaults/);
 const html=read('dist/darkroom/index.html');assert.match(html,/<script src="sun-shaft\.js"><\/script>\s*<script src="sun-rays-core\.js"><\/script>\s*<script src="sun-rays\.js"><\/script>/);assert.match(html,/<div class="grp" id="raysGroup" data-tool-only="sun">\s*<p class="lbl">Tia nắng<\/p>/);
 const controls=read('dist/darkroom/photo-controls.js');assert.match(controls,/\['Tia nắng','Tia nắng'\]/);assert.match(controls,/LIGHTS=\['Nắng','Tia nắng','Vệt nắng','Viền nắng','Nắng chiếu người'\]/);
 assert.match(read('dist/sw.js'),/FILES\.push\('darkroom\/sun-rays-core\.js','darkroom\/sun-rays\.js'\)/);assert.ok(JSON.parse(read('source/module-map.json')).modules.some(m=>m.id==='sun-rays'));
});
