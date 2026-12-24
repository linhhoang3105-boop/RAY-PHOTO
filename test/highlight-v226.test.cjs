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
 const p=burntSkin(),plan=Core.analyse({...p,maps:maps(),faces:[]});assert.equal(plan.burnt,true);assert.ok(plan.auto>=50&&plan.auto<=85);
 const before=Core.count(p.data),out=run(p,plan),after=Core.count(out.data);assert.ok(before.full+before.part>5);assert.ok(after.full<.05&&after.part<.3,JSON.stringify(after));
 let skinMax=0,warm=0,n=0,outside=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,d=out.data;if(!skinAt(x,y)){if(Math.hypot(x-180,y-150)>100)outside=Math.max(outside,Math.abs(d[i]-p.data[i]),Math.abs(d[i+1]-p.data[i+1]),Math.abs(d[i+2]-p.data[i+2]));continue;}if(p.data[i]<250)continue;n++;skinMax=Math.max(skinMax,.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]);if(d[i]>d[i+1]&&d[i+1]>d[i+2])warm++;}
 assert.equal(outside,0);assert.ok(skinMax<=240,'skin luma '+skinMax);assert.ok(warm/n>.97,'skin stays skin, not grey: '+warm/n);
});
test('the rescued area is never darker than what surrounds it',()=>{
 const p=burntSkin(),out=run(p,Core.analyse({...p,maps:maps(),faces:[]}),{amount:100}),luma=(x,y)=>{let s=0;for(let b=-3;b<4;b++)for(let a=-3;a<4;a++){const i=((y+b)*W+x+a)*4;s+=.2126*out.data[i]+.7152*out.data[i+1]+.0722*out.data[i+2];}return s/49;};
 const core=luma(150,120);for(const [x,y]of [[190,175],[215,190],[230,150],[180,215]])assert.ok(core>=luma(x,y)-1,`${core} vs ${luma(x,y)}`);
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
