'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Core=require('../dist/darkroom/highlight-core.js'),root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
let seed=7;const noise=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return(seed/0x7fffffff-.5)*2;};
const photo=(w,h,f)=>{const data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=f(x,y),i=(y*w+x)*4;data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=255;}return{width:w,height:h,data};};
const copy=p=>({...p,data:p.data.slice()}),run=(p,plan,o={})=>{const q=copy(p);Core.render(q,plan,o);return q;};
// a skin-coloured ball lit too hard, on a dark green backdrop
const W=360,H=300,skinAt=(x,y)=>Math.hypot(x-180,y-150)<90;
const burntSkin=()=>photo(W,H,(x,y)=>{const n=noise()*3;if(!skinAt(x,y))return[40+n,70+n,45+n];const k=1.75-1.2*Math.hypot(x-150,y-120)/150;return[225*k+n,180*k+n,155*k+n].map(v=>Math.min(255,v));});
const maps=()=>{const w=180,h=150,skin=new Uint8Array(w*h),foreground=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(skinAt(x*2+1,y*2+1))skin[y*w+x]=foreground[y*w+x]=255;return{width:w,height:h,skin,hair:new Uint8Array(w*h),foreground};};

test('a photo that is not blown is reported so and comes back byte for byte',()=>{
 const p=photo(W,H,(x,y)=>[60+x/3,80+y/3,120+noise()*8]),plan=Core.analyse(p);assert.equal(plan.burnt,false);
 for(const amount of [undefined,50,100])assert.deepEqual(run(p,plan,{amount}).data,p.data);assert.equal(plan.map,null);
});
test('blown skin: the lost channels return, the ceiling is right, nothing outside the mask moves',()=>{
 const p=burntSkin(),plan=Core.analyse({...p,maps:maps(),faces:[]});assert.equal(plan.burnt,true);assert.ok(plan.auto>=60&&plan.auto<=95);
 const before=Core.count(p.data),out=run(p,plan),after=Core.count(out.data);assert.ok(before.full+before.part>5);assert.ok(after.full<.05&&after.part<.3,JSON.stringify(after));
 let skinMax=0,warm=0,n=0,outside=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,d=out.data;if(!skinAt(x,y)){if(Math.hypot(x-180,y-150)>100)outside=Math.max(outside,Math.abs(d[i]-p.data[i]),Math.abs(d[i+1]-p.data[i+1]),Math.abs(d[i+2]-p.data[i+2]));continue;}if(p.data[i]<250)continue;n++;skinMax=Math.max(skinMax,.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]);if(d[i]>d[i+1]&&d[i+1]>d[i+2])warm++;}
 assert.equal(outside,0);assert.ok(skinMax<=240,'skin luma '+skinMax);assert.ok(warm/n>.97,'skin stays skin, not grey: '+warm/n);
});
test('the rescued area is never darker than what surrounds it',()=>{
 const p=burntSkin(),out=run(p,Core.analyse({...p,maps:maps(),faces:[]}),{amount:100}),luma=(x,y)=>{let s=0;for(let b=-3;b<4;b++)for(let a=-3;a<4;a++){const i=((y+b)*W+x+a)*4;s+=.2126*out.data[i]+.7152*out.data[i+1]+.0722*out.data[i+2];}return s/49;};
 const core=luma(150,120);for(const [x,y]of [[190,175],[215,190],[230,150],[180,215]])assert.ok(core>=luma(x,y)-1,`${core} vs ${luma(x,y)}`);
});
// v242 --------------------------------------------------------------------------------------------------------
const luma=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2],mean=(d,x0,y0,x1,y1)=>{const s=[0,0,0];let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*4;for(let k=0;k<3;k++)s[k]+=d[i+k];n++;}return s.map(v=>v/n);};
test('v242: blown skin comes down much further than before, and comes back rosy instead of pale',()=>{
 const p=burntSkin(),input={...p,maps:maps(),faces:[]},old=Core.analyse({...input,version:1}),now=Core.analyse(input);assert.equal(old.version,1);assert.equal(now.version,2);
 const a=mean(run(p,old).data,140,110,160,130),b=mean(run(p,now).data,140,110,160,130),y=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];
 assert.ok(y(b)<y(a)-7,`${y(a)} → ${y(b)}`);assert.ok(y(b)>190,'still bright skin, not a dark patch: '+y(b));assert.ok(b[0]-b[2]>1.3*(a[0]-a[2]),`colour ${a[0]-a[2]} → ${b[0]-b[2]}`);
});
test('v242: pale skin stays pale (no orange patch), and the modelling of a bright face is kept',()=>{
 // a fair face, bright all over, with a soft shadow beside the nose and a blown spot on it
 const face=(x,y)=>{const k=.93-.1*Math.exp(-(((x-205)/9)**2+((y-150)/30)**2))+.35*Math.exp(-(((x-165)/14)**2+((y-140)/14)**2));return[236*k,205*k,190*k];},p=photo(W,H,(x,y)=>{const n=noise();return skinAt(x,y)?face(x,y).map(v=>Math.min(255,v+n)):[70+n,80+n,75+n];}),plan=Core.analyse({...p,maps:maps(),faces:[]});assert.equal(plan.burnt,true);
 const out=run(p,plan).data,spot=mean(out,160,135,170,145),cheek=mean(out,120,190,140,205),own=236/205,near=Math.abs(spot[0]/spot[1]-own);assert.ok(near<.07,`spot ${spot} is ${spot[0]/spot[1]}, the face is ${own}`);assert.ok(spot[0]>spot[1]+12&&spot[1]>spot[2],'and still skin');
 const y=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],shade=d=>y(mean(d,225,145,235,155))-y(mean(d,201,145,209,155)),was=shade(p.data),is=shade(out);assert.ok(is>.6*was,`shadow by the nose ${was} → ${is}`);assert.ok(y(cheek)>165,'cheek '+y(cheek));
});
test('v242: a washed-out sky gets its clouds back; a well-lit face beside it is left alone',()=>{
 // clouds between 232 and 255 above, plain blue sky at the side, a normal face below
 const sky=()=>photo(W,H,(x,y)=>{if(Math.hypot(x-180,y-235)<45)return[196,152,130];if(y>190)return[60,80,55];if(x<70)return[120,160,215];const c=246+11*Math.sin(x/9)*Math.sin(y/8);return[c-2,c,c+5].map(v=>Math.min(255,v));}),p=sky();
 const w=180,h=150,skin=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(Math.hypot(x*2-180,y*2-235)<45)skin[y*w+x]=255;const m={width:w,height:h,skin,hair:new Uint8Array(w*h),foreground:skin.slice()},input={...p,maps:m,faces:[]};
 const spread=d=>{const v=[];for(let y=40;y<150;y++)for(let x=120;x<330;x++)v.push(luma(d,(y*W+x)*4));const a=v.reduce((q,z)=>q+z,0)/v.length;return{mean:a,sd:Math.sqrt(v.reduce((q,z)=>q+(z-a)**2,0)/v.length)};};
 const was=spread(p.data),old=spread(run(p,Core.analyse({...input,version:1})).data),out=run(p,Core.analyse(input)).data,now=spread(out);
 assert.ok(now.mean<old.mean-8,`${was.mean} → ${old.mean} → ${now.mean}`);assert.ok(now.sd>1.2*old.sd,`clouds ${was.sd} → ${old.sd} → ${now.sd}`);const c=mean(out,120,40,330,150),o=mean(p.data,120,40,330,150);assert.ok(c[2]-c[0]>o[2]-o[0]-1.5,'clouds keep their cool tone');
 const face=mean(out,165,220,195,250);assert.ok(Math.max(...face.map((v,k)=>Math.abs(v-[196,152,130][k])))<2,'face '+face);
});
test('v242: a sky that runs from blue to blown gets blue again where it was pale',()=>{
 const p=photo(W,H,(x,y)=>{if(y>220)return[70,90,60];const k=1-y/220,n=noise();return[135+130*k+n,175+90*k+n,225+40*k+n].map(v=>Math.min(255,v));}),out=run(p,Core.analyse(p)).data,a=mean(p.data,60,20,300,60),b=mean(out,60,20,300,60);
 assert.ok(b[2]-b[0]>1.5*(a[2]-a[0]),`blue ${a[2]-a[0]} → ${b[2]-b[0]}`);
});
test('v242: on a smooth wall that brightens into the burn, nothing bright ends up darker than what is beside it',()=>{
 for(const top of [262,275]){const w=720,h=480,p=photo(w,h,(x,y)=>{const b=y>330?70:170+(top-170)*x/w,n=noise()*1.5;return[b+n,.98*b+n,.94*b+n].map(v=>Math.max(0,Math.min(255,v)));}),out=run(p,Core.analyse(p)).data;
  let last=0;for(let x=10;x<w-20;x+=20){let s=0;for(let y=100;y<200;y++)for(let a=0;a<10;a++)s+=luma(out,(y*w+x+a)*4)/1000;assert.ok(s>last-1.2,`up to ${top}: at ${x} ${last} → ${s}`);last=Math.max(last,s);}}
});
test('v242: a window in a bright wall is not a lamp (no round spot is left around it), a lamp at night still is',()=>{
 const wall=(x,y)=>{const d=Math.max(Math.abs(x-150)-9,Math.abs(y-120)-14,0),b=212+34*Math.exp(-d*d/500);return d===0?[255,255,255]:[b,b*.985,b*.95];},p=photo(W,H,(x,y)=>y>230?[60,60,60]:wall(x,y)),now=Core.analyse(p);assert.equal(now.stats.lamps,0);
 const out=run(p,now).data,at=(x,y)=>luma(out,(y*W+x)*4);for(let a=0;a<8;a++){const u=Math.cos(a*Math.PI/4),t=Math.sin(a*Math.PI/4);let last=300;for(let k=26;k<70;k+=4){const v=at(Math.round(150+u*k),Math.round(120+t*k*1.1));assert.ok(v<last+2.5,'no ring');last=v;}}
 const night=photo(W,H,(x,y)=>{const d=Math.hypot(x-120,y-90),g=d<11?255:30+200*Math.exp(-d*d/300);return[g,d<11?255:g*.9,d<11?254:g*.7];});assert.equal(Core.analyse(night).stats.lamps,1);
});
test('v242: white that is well exposed is left alone; a large area just short of blown is helped, but gently',()=>{
 const wall=c=>photo(W,H,(x,y)=>y<140?c.map(v=>v+noise()):[80,90,70]),white=wall([231,232,234]),near=wall([240,241,243]);
 assert.equal(Core.analyse(white).burnt,false);assert.equal(Core.analyse({...near,version:1}).burnt,false);const plan=Core.analyse(near);assert.equal(plan.burnt,true);assert.ok(plan.auto<=45,'gentle '+plan.auto);assert.ok(mean(run(near,plan).data,60,30,300,110)[1]>205);
});
test('v242: a draft saved before keeps the old maths, pixel for pixel',()=>{
 const crypto=require('node:crypto');seed=7;const p=burntSkin(),plan=Core.analyse({...p,maps:maps(),faces:[],version:1}),sum=crypto.createHash('sha256').update(run(p,plan,{amount:79}).data).digest('hex').slice(0,16);assert.equal(sum,'3f48dda92357a2e7');assert.equal(plan.map.planes,undefined);
 const ui=read('dist/darkroom/highlight-rescue.js');assert.ok(ui.includes("v:Number(value.v)===LATEST?LATEST:1"),'a draft without v is version 1');assert.ok(ui.includes("...state.v>1?{v:state.v}:{}"),'and a new one says which it is');assert.ok(ui.includes('version:v,...extra'));
});
test('more strength never brightens; strength 0 is the photo itself',()=>{
 const p=burntSkin(),plan=Core.analyse({...p,maps:maps(),faces:[]});assert.deepEqual(run(p,plan,{amount:0}).data,p.data);
 const i=(120*W+150)*4;let last=256;for(const amount of [10,40,70,100]){const d=run(p,plan,{amount}).data,v=(d[i]+d[i+1]+d[i+2])/3;assert.ok(v<=last+.7);last=v;}
});
test('lamps in the dark are left alone',()=>{
 const p=photo(W,H,(x,y)=>{const d=Math.hypot(x-120,y-90),g=d<7?255:30+200*Math.exp(-d*d/120);return[Math.min(255,g*1.02+noise()*2),Math.min(255,d<7?255:g*.9),Math.min(255,d<7?254:g*.7)];}),plan=Core.analyse(p),out=run(p,plan);
 const i=(90*W+120)*4;assert.deepEqual([...out.data.slice(i,i+3)],[...p.data.slice(i,i+3)]);assert.equal(Core.paint(copy(p),plan),0,'not painted as blown either');
});
test('strips give the same pixels as the whole photo, and a cropped or turned photo follows its map',()=>{
 const p=burntSkin(),plan=Core.analyse({...p,maps:maps(),faces:[]}),whole=run(p,plan).data,out=new Uint8ClampedArray(p.data.length);
 for(let y=0;y<H;y+=64){const h=Math.min(64,H-y),s={width:W,height:h,data:p.data.slice(y*W*4,(y+h)*W*4)};Core.render(s,plan,{frameWidth:W,frameHeight:H,y0:y});out.set(s.data,y*W*4);}assert.deepEqual(out,whole);
 const cw=200,ch=160,ox=80,oy=60,cut=src=>{const d=new Uint8ClampedArray(cw*ch*4);for(let y=0;y<ch;y++)d.set(src.slice(((y+oy)*W+ox)*4,((y+oy)*W+ox+cw)*4),y*cw*4);return{width:cw,height:ch,data:d};};
 const got=cut(p.data);Core.render(got,plan,{matrix:[1,0,0,1,ox,oy],view:{width:cw,height:ch},origin:{width:W,height:H}});const want=cut(whole).data;let worst=0;for(let i=0;i<want.length;i++)worst=Math.max(worst,Math.abs(want[i]-got.data[i]));assert.ok(worst<=2,'worst '+worst);
});
test('the map of blown areas: red for all channels, orange for one or two, clear elsewhere',()=>{
 const p=burntSkin(),plan=Core.analyse({...p,maps:maps(),faces:[]}),q=copy(p);assert.ok(Core.paint(q,plan)>0);for(let i=0;i<q.data.length;i+=4){const c=(p.data[i]>=250)+(p.data[i+1]>=250)+(p.data[i+2]>=250),got=q.data.slice(i,i+4).join();assert.ok(got==='0,0,0,0'||got===(c===3?'236,34,46,222':'255,150,20,222')&&c>0,c+': '+got);}
});
test('the engine the worker runs gives the same pixels as the core, and keeps its photo and plan',()=>{
 const p=burntSkin(),engine=Core.engine(),{plan}=engine({type:'measure',plan:'a',data:p.data.slice(),width:W,height:H,maps:maps(),faces:[]}),want=run(p,plan).data,options={amount:plan.auto,frameWidth:W,frameHeight:H,y0:0};
 const one=engine({type:'render',plan:'a',photo:1,pixels:p.data.slice(),width:W,height:H,count:true,options});assert.deepEqual(one.pixels,want);assert.deepEqual(one.before,Core.count(p.data));
 assert.deepEqual(engine({type:'render',plan:'a',photo:1,width:W,height:H,options}).pixels,want,'dragging the slider sends no pixels');
 assert.throws(()=>engine({type:'render',plan:'b',photo:1,width:W,height:H,options}));assert.throws(()=>engine({type:'render',plan:'a',photo:9,width:W,height:H,options}));
});
test('it is wired in as the first step, saved with the session, and works offline',()=>{
 const page=read('source/editor/index.template.html'),order=['frame-ai.js','highlight-core.js','highlight-rescue.js'].map(f=>page.indexOf('src="'+f+'"'));assert.ok(order[0]>0&&order[0]<order[1]&&order[1]<order[2],'after every other wrapper of render');
 const later=page.slice(order[2]).match(/src="([^"]+)"/g).slice(1).map(s=>s.slice(5,-1));for(const f of later)assert.doesNotMatch(read('dist/darkroom/'+f),/[;{}\s]render=function/,f+' would run before it');
 const session=read('dist/darkroom/session.js');for(const s of ['burn:window.RayHighlight?.capture()||null','window.RayHighlight?.restore(snap.burn)','window.RayHighlight?.reset()','burn:snap.burn||undefined'])assert.ok(session.includes(s),s);
 for(const f of ['highlight-core.js','highlight-worker.js','highlight-rescue.js'])assert.ok(read('dist/sw.js').includes("'darkroom/"+f+"'"),f);
 for(const f of ['highlight-core.js','highlight-worker.js','highlight-rescue.js'])assert.doesNotMatch(read('dist/darkroom/'+f),/fetch\(|XMLHttpRequest|https?:\/\//,'nothing leaves the device');
});
