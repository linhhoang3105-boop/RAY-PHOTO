'use strict';
// v217: kéo lớp ghép mượt (people-live.js), ảnh cuối không đổi, Blur giữ nét người ghép.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {createCanvas}=require('@napi-rs/canvas');
const Live=require('../dist/darkroom/people-live.js'),Harmony=require('../dist/darkroom/people-harmony.js'),Brush=require('../dist/darkroom/brush-core.js'),Core=require('../dist/darkroom/compose-core.js');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
function random(seed=5){let s=seed;return()=>(s=(Math.imul(s,1103515245)+12345)&0x7fffffff)/0x7fffffff;}
// Lớp ghép giả nhiều màu, mép mềm hai bên.
function layer(W=90,H=120){
 const r=random(),d=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const e=Math.min(x,W-1-x);d.set([40+170*x/W+20*r(),60+140*y/H+20*r(),50+90*(x+y)/(W+H)+30*r(),e<3?0:e<6?120:255],(y*W+x)*4);}
 return d;
}
const film=(r,g,b)=>[255*(.05+.8*r+.12*r*r+.03*g),255*(.03+.88*g-.05*g*b+.04*r),255*(.1+.7*b+.06*g)];
function filmed(d,extra=()=>0){const o=d.slice();for(let i=0;i<d.length;i+=4){const c=film(d[i]/255,d[i+1]/255,d[i+2]/255),e=extra(i/4);o[i]=c[0]+e;o[i+1]=c[1]+e;o[i+2]=c[2]+e;o[i+3]=255;}return o;}

test('màu của hình đang kéo: học đúng màu phim, phần hạt/tối góc giữ y như lúc vừa chạm, chữ che lên không làm lệch',()=>{
 const W=90,H=120,d=layer(W,H),seen=filmed(d,p=>6*Math.sin(p*1.7)),coef=Live.fit(d,seen),rest=Live.remainder(d,seen,coef),out=Live.recolor(d,coef,rest),plain=Live.recolor(d,coef),clean=filmed(d);let worst=0,far=0;
 for(let i=0;i<d.length;i+=4){assert.equal(out[i+3],d[i+3],'độ trong không đổi');if(d[i+3]<255)continue;for(let c=0;c<3;c++){worst=Math.max(worst,Math.abs(out[i+c]-seen[i+c]));far=Math.max(far,Math.abs(plain[i+c]-clean[i+c]));}}
 assert.ok(worst<=2,'vừa chạm phải giống ảnh, lệch '+worst);assert.ok(far<=3,'màu phim lệch '+far);
 // Dòng chữ trắng đè ngang lớp: hai cách báo (bỏ trống chỗ bị che, hoặc màu lạ) đều không kéo màu cả người sang trắng.
 for(const alpha of [0,255]){const text=filmed(d);for(let y=50;y<62;y++)for(let x=0;x<W;x++)text.set([255,255,255,alpha],(y*W+x)*4);const k=Live.fit(d,text),again=Live.recolor(d,k),left=Live.remainder(d,text,k);let m=0;for(let y=0;y<H;y++)if(y<50||y>=62)for(let x=8;x<W-8;x++){const i=(y*W+x)*4;for(let c=0;c<3;c++)m=Math.max(m,Math.abs(again[i+c]-clean[i+c]));}assert.ok(m<=6,'chữ làm lệch màu '+m);const mid=(56*W+45)*3;assert.ok(Math.max(...[0,1,2].map(c=>Math.abs(left[mid+c])))<12,'chữ không dính theo lớp');}
 assert.equal(Live.fit(new Uint8ClampedArray(400),new Uint8ClampedArray(400)),null,'không đủ điểm thì không đoán');assert.deepEqual(Live.recolor(d,null).slice(4000,4004),d.slice(4000,4004));
});

test('bút: khúc vừa kéo ra đúng nét của bút thật; xóa làm mờ, khôi phục trả lại ảnh gốc',()=>{
 const W=768,H=576,points=[[.2,.3],[.45,.35],[.6,.7],[.61,.7]];
 for(const [size,softness]of [[.12,.5],[.3,1],[.05,0]]){
  const mask=new Float32Array(W*H);points.forEach((p,i)=>{const box=Live.stamp(mask,W,H,points[i-1]||p,p,size,softness);assert.ok(box.x>=0&&box.y>=0&&box.x+box.w<=W&&box.y+box.h<=H);});
  const full=Brush.raster([{points,size,strength:1,softness,opacity:1,mode:'paint'}],W,H);assert.deepEqual([full.width,full.height],[W,H]);let worst=0;for(let i=0;i<mask.length;i++)worst=Math.max(worst,Math.abs(mask[i]-full.data[i]));assert.ok(worst<1e-6,'nét bút lệch '+worst);
 }
 assert.equal(Live.stamp(new Float32Array(100),10,10,[3,3],[3,3],.1,0),null,'ngoài ảnh thì không đổi gì');
 const before=new Uint8ClampedArray([10,20,30,200, 10,20,30,200, 10,20,30,0]),full=new Uint8ClampedArray([90,80,70,255, 90,80,70,255, 90,80,70,255]),mask=Float32Array.from([1,0,1]),box={x:0,y:0,w:3,h:1};
 const erased=before.slice();Live.brush(before,erased,3,mask,box);assert.deepEqual([...erased],[10,20,30,0,10,20,30,200,10,20,30,0]);
 const back=before.slice();Live.brush(before,back,3,mask,box,full);assert.deepEqual([...back],[90,80,70,255,10,20,30,200,90,80,70,255]);
});

test('đo màu và làm mép nhanh hơn nhưng ra đúng từng bit như bản cũ',()=>{
 const r=random(7),W=211,H=307,d=new Uint8ClampedArray(W*H*4),al=new Uint8ClampedArray(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,dist=Math.max(Math.abs(x-W/2)*1.6,Math.abs(y-H*.7)),q=Math.max(0,Math.min(1,(90-dist)/8+.5+(r()-.5)*.4));d[i*4]=r()*255;d[i*4+1]=120*q+r()*60;d[i*4+2]=x*255/W;d[i*4+3]=255;al[i]=q*255;}
 const h=crypto.createHash('sha256'),m=Harmony.matte(d,W,H,al);h.update(m);for(let i=0;i<al.length;i++)d[i*4+3]=al[i];h.update(JSON.stringify(Harmony.cleanEdges(d,W,H)));h.update(d);
 const rounded=(k,v)=>typeof v==='number'?Number(v.toPrecision(10)):v;h.update(JSON.stringify([Harmony.measure(d,W,H,{alpha:true}),Harmony.measure(d,W,H,{noise:false})],rounded));
 assert.equal(h.digest('hex').slice(0,24),'d3d50ebe88c63aa986ac98c8');
});

const make=()=>createCanvas(1,1),block=(color,W,H)=>{const c=createCanvas(W,H),x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,W,H);return c;},at=(c,x,y)=>[...c.getContext('2d').getImageData(x,y,1,1).data].slice(0,3);
function harness(){
 const source=block('#404040',120,80),assets=new Map([['a',{canvas:block('#ff0000',20,20)}],['b',{canvas:block('#0000ff',20,20)}]]),person=(id,x)=>({id,asset:{id},kind:'sticker',x,y:.5,size:.25,angle:0,opacity:1,strokes:[],shadow:0});let films=0;
 const h={source,documentSource:source,preview:source,core:Core,state:{...Core.defaults(),people:[person('a',.25),person('b',.75)],texts:[]},assets,peopleCache:new Map(),sourceCache:null,maskCache:null,assetRevision:1,makeCanvas:make,P:{stamp:false,frame:'none',dateText:''},BEAUTY:{peek:false,maps:null,faces:[],ready:{}},BODY:{parts:[],peek:false},LASTG:{W:120,H:80,bw:0,bb:0},busy:false,view:make(),beautySettings:()=>[],beautyApply(){},console,changed(){h.draw();}};h.window=h;h.view.id='view';
 h.render=(target,src)=>{films++;target.width=src.width;target.height=src.height;h.LASTG={W:src.width,H:src.height,bw:0,bb:0};target.getContext('2d').drawImage(src,0,0);return target;};
 h.maskFor=()=>null;h.personImage=p=>h.assets.get(p.asset.id)?.canvas;h.subjectMaskFor=()=>null;h.transparencyMask=m=>m;h.effectiveBackground=()=>h.state.background;h.draw=()=>h.render(h.view,h.preview);h.RayPreview={paint(canvas,src){h.render(canvas,src);},isDraft:()=>false};
 const text=read('dist/darkroom/compose-editor.js'),start=text.indexOf(' const previousRender=render;'),end=text.indexOf('\n async function setPersonDepth',start);assert.ok(start>0&&end>start);vm.createContext(h);vm.runInContext(text.slice(start,end)+';globalThis.live=live;',h);
 return{h,api:h.live.api,films:()=>films};
}
const RED=[255,0,0],BLUE=[0,0,255],BACK=[64,64,64];

test('khi kéo chỉ ảnh trên màn bỏ lớp đang kéo; ảnh lưu vẫn đủ người; thả tay thì về đủ',()=>{
 const {h,api,films}=harness();h.draw();assert.deepEqual([at(h.view,30,40),at(h.view,90,40)],[RED,BLUE]);
 api.show('a');assert.deepEqual([at(h.view,30,40),at(h.view,90,40)],[BACK,BLUE],'nền không có lớp đang kéo, lớp kia còn nguyên');assert.equal(api.ready('a'),true);assert.equal(api.ready('b'),false);
 const file=make();h.render(file,h.source);assert.deepEqual([at(file,30,40),at(file,90,40)],[RED,BLUE],'ảnh lưu lúc đang kéo');
 api.set(s=>({...s,people:s.people.map(p=>p.id==='a'?{...p,x:.5}:p)}));const before=films();api.show('a');assert.equal(films(),before,'kéo tiếp không dựng lại phim');assert.deepEqual(at(h.view,30,40),BACK);
 api.hide();assert.deepEqual([at(h.view,30,40),at(h.view,60,40),at(h.view,90,40)],[BACK,RED,BLUE]);assert.equal(api.id,null);
 api.show('b');assert.deepEqual([at(h.view,60,40),at(h.view,90,40)],[RED,BACK]);api.cancel();h.draw();assert.deepEqual(at(h.view,90,40),BLUE);
});

test('dựng sẵn lúc rảnh không đụng vào ảnh đang hiện, và hỏng khi có gì khác đổi',()=>{
 const {h,api,films}=harness();h.draw();assert.equal(api.warm('a'),true);assert.deepEqual(at(h.view,30,40),RED);assert.equal(api.ready('a'),true);
 const n=films();api.show('a');assert.equal(films(),n,'chạm lần đầu không phải chờ');assert.deepEqual(at(h.view,30,40),BACK);api.hide();
 api.set(s=>({...s,people:s.people.map(p=>p.id==='b'?{...p,x:.6}:p)}));h.draw();h.draw();api.show('a');assert.deepEqual([at(h.view,72,40),at(h.view,100,40)],[BLUE,BACK],'lớp kia đã dời thì nền phải theo');
});

test('phần che lên lớp đang kéo: lớp phía trước có, lớp phía sau không',()=>{
 const {h,api}=harness();h.state={...h.state,people:h.state.people.map((p,i)=>({...p,x:.5+i*.05}))};h.draw();
 assert.equal(api.cover(h.state.people[1]),null);const over=api.cover(h.state.people[0]);assert.ok(over);const d=over.getContext('2d').getImageData(0,0,120,80).data;assert.equal(d[(40*120+70)*4+3],255);assert.equal(d[(40*120+20)*4+3],0);
});

test('Blur giữ nét cả người ghép: ảnh có người, ảnh không có ai, và lúc người đó đang được nhấc lên',async()=>{
 const LB=require('../dist/darkroom/lens-blur-core.js'),Rim=require('../dist/darkroom/rim-light-core.js'),Shaft=require('../dist/darkroom/sun-shaft-core.js'),W=240,H=300,scene=new Uint8ClampedArray(W*H*4);
 const inside=(x,y,cx)=>Math.abs(x-cx)<22&&y>90&&y<280;for(let y=0;y<H;y++)for(let x=0;x<W;x++)scene.set([...((x>>2)+(y>>2)&1?[30,60,30]:[170,200,170]),255],(y*W+x)*4);
 async function run({own,pasted,lifted=false}){
  const maps={width:W,height:H,foreground:new Uint8Array(W*H)};if(own)for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(inside(x,y,60))maps.foreground[y*W+x]=255;
  const plane=(w,h)=>{const a=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(inside((x+.5)*W/w,(y+.5)*H/h,170))a[y*w+x]=255;return a;};
  let frame=scene.slice();const photo={width:W,height:H},canvas=()=>({width:0,height:0,getContext:()=>({drawImage(){}})}),context={P:{},source:photo,bodyWarp(){},queue(){},document:{body:{dataset:{}},createElement:canvas,getElementById:()=>null,querySelectorAll:()=>[],activeElement:null},RayLensBlurCore:LB,RaySunShaftCore:Shaft,RayRimLightCore:Rim,RayVision:{ensure:()=>Promise.resolve({maps,poses:[]})},RayCompose:{capture:()=>({people:pasted||lifted?[{id:'p'}]:[]}),pastedAlpha:(w,h,away=false)=>(away?lifted:pasted)?plane(w,h):null},Promise,Math,Number,Object,Array,JSON,String,Uint8Array,Uint8ClampedArray,Float32Array,Int32Array,WeakMap,Error};
  context.globalThis=context;vm.createContext(context);vm.runInContext(read('dist/darkroom/lens-blur.js'),context);Object.assign(context.P,{rayBlur:.7,rayBlurStyle:0});
  const ctx={canvas:{},getImageData(x,y,w,h){const d=new Uint8ClampedArray(w*h*4);for(let r=0;r<h;r++)d.set(frame.subarray(((y+r)*W+x)*4,((y+r)*W+x+w)*4),r*w*4);return{width:w,height:h,data:d};},putImageData(img,x,y){for(let r=0;r<img.height;r++)frame.set(img.data.subarray(r*img.width*4,(r+1)*img.width*4),((y+r)*W+x)*4);}};
  context.bodyWarp(ctx,W,H);for(let i=0;i<8;i++)await new Promise(r=>setTimeout(r,0));frame=scene.slice();context.bodyWarp(ctx,W,H);
  const left=(x0,y0)=>{let s=0,o=0;for(let y=y0;y<y0+60;y++)for(let x=x0;x<x0+20;x++){const i=(y*W+x)*4;s+=Math.abs(frame[i+1]-frame[i+17]);o+=Math.abs(scene[i+1]-scene[i+17]);}return s/o;};
  return{own:left(50,130),pasted:left(160,130),back:left(105,20),say:context.RayLensBlur.message};
 }
 const [both,alone,held,none,plain]=await Promise.all([run({own:true,pasted:true}),run({own:false,pasted:true}),run({own:false,pasted:false,lifted:true}),run({own:false,pasted:false}),run({own:true,pasted:false})]);
 assert.ok(both.own>.95&&both.pasted>.95&&both.back<.3,JSON.stringify(both));assert.ok(alone.pasted>.95&&alone.back<.3,JSON.stringify(alone));assert.equal(alone.say,'');
 assert.ok(held.pasted<.3&&held.back<.3,'nền dưới chỗ vừa nhấc cũng phải mờ '+JSON.stringify(held));assert.equal(none.back,1,'không có ai thì để nguyên');assert.ok(plain.own>.95&&plain.pasted<.3,JSON.stringify(plain));
});

test('nối dây: thứ tự tệp, bộ nhớ ngoại tuyến, bản đồ module, tự lưu chờ thả tay, chữ v217',()=>{
 for(const f of ['dist/darkroom/index.html','source/editor/index.template.html']){const s=read(f),i=n=>s.indexOf('src="'+n+'"');assert.ok(i('people-live.js')>i('compose-editor.js')&&i('people-live.js')<i('people-editor.js'),f);}
 assert.match(read('dist/sw.js'),/people-live\.js/);assert.match(read('scripts/build-standalone.mjs'),/people-live\.js/);const map=JSON.parse(read('source/module-map.json'));assert.equal(JSON.stringify(map).split('people-live.js').length-1>=2,true);
 assert.match(read('dist/darkroom/session.js'),/RayPeopleLive\??\.active/);assert.match(read('dist/darkroom/app.css'),/\.person-live/);
});
