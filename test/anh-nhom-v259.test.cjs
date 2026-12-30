'use strict';
/* v259: cứu sáng ảnh nhóm — mười mấy người ngồi kín khung, mỗi mặt rất nhỏ, đèn flash chỉ tới được một phần.
   Hình trong bài kiểm là hình vẽ; mô hình nhận diện là mô hình giả. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {engine}=require('../dist/darkroom/beauty-runtime.js'),Hub=require('../dist/darkroom/vision-hub.js'),Person=require('../dist/darkroom/person-rescue-core.js'),Lamp=require('../dist/darkroom/light-recovery-core.js'),Review=require('../dist/darkroom/ai-light-recovery-review.js'),Recovery=require('../dist/darkroom/ai-light-recovery.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

// ---- 1. Tìm từng người bằng các ô nhỏ -------------------------------------------------------------------------------
const PW=1200,PH=800,HW=.045,HH=.075;
// Bảy người; người cuối (dim) chìm trong tối, chỉ thấy khi ô được nâng sáng.
const GROUP=[[.20,.40],[.32,.32],[.44,.28],[.56,.30],[.68,.42],[.80,.36],[.88,.50,'dim']].map(([cx,cy,dim])=>({cx,cy,dim:!!dim}));
class Surface{
 constructor(w,h){this.width=w;this.height=h;}
 getContext(){const s=this;return{
  drawImage(img,sx,sy,sw,sh){s.src={x:sx/img.width,y:sy/img.height,w:sw/img.width,h:sh/img.height};s.bright=false;},
  getImageData(x,y,w,h){const d=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++){const u=s.src.x+(i%w+.5)/w*s.src.w,v=s.src.y+(Math.floor(i/w)+.5)/h*s.src.h,c=v>.9?4:60;d[4*i]=d[4*i+1]=d[4*i+2]=c;d[4*i+3]=255;}return{data:d,width:w,height:h};},
  putImageData(){s.bright=true;}};}
}
const headAt=(people,u,v)=>people.some(p=>Math.abs(u-p.cx)<HW/2&&Math.abs(v-p.cy)<HH/2),hairAt=(people,u,v)=>people.some(p=>Math.abs(u-p.cx)<HW*.8&&v<=p.cy-HH/2&&v>p.cy-HH*1.2),bodyAt=(people,u,v)=>people.some(p=>Math.abs(u-p.cx)<HW&&v>p.cy+HH/2&&v<p.cy+HH*4);
function models(events,{people=GROUP,whole=[],ghost=null,blob=false}={}){
 const active=new Set(),face=(p,s)=>Array.from({length:478},(_,i)=>({x:(p.cx+HW/2*Math.cos(i*Math.PI/239)-s.x)/s.w,y:(p.cy+HH/2*Math.sin(i*Math.PI/239)-s.y)/s.h,z:0}));
 const make=kind=>{assert.equal(active.size,0,'mỗi lúc chỉ mở một mô hình');active.add(kind);events.push('mo:'+kind);return{close(){active.delete(kind);},
  detect(c){
   if(kind!=='face')return{landmarks:[],close(){}};
   if(!c.src)return{faceLandmarks:whole.map(i=>face(people[i],{x:0,y:0,w:1,h:1}))};
   events.push('o');const s=c.src,inside=p=>p.cx-HW/2>=s.x&&p.cx+HW/2<=s.x+s.w&&p.cy-HH/2>=s.y&&p.cy+HH/2<=s.y+s.h;
   // Mặt chiếm dưới 8 % bề ngang khung thì mô hình không thấy: đúng chỗ yếu của mô hình thật.
   if(HW/s.w<.08)return{faceLandmarks:[]};
   return{faceLandmarks:people.filter(p=>inside(p)&&(!p.dim||c.bright)).concat(ghost&&inside(ghost)?[ghost]:[]).map(p=>face(p,s))};
  },
  segment(c){
   const s=c.src||{x:0,y:0,w:1,h:1},w=96,h=64,v=Array.from({length:6},()=>new Float32Array(w*h));if(c.src)events.push('tach');
   for(let i=0;i<w*h;i++){const u=s.x+(i%w+.5)/w*s.w,t=s.y+(Math.floor(i/w)+.5)/h*s.h;v[headAt(people,u,t)?3:hairAt(people,u,t)?1:blob&&t>.92&&u>.4&&u<.6?2:bodyAt(people,u,t)?4:0][i]=1;}
   return{confidenceMasks:v.map(a=>({width:w,height:h,getAsFloat32Array:()=>a})),close(){}};
  },getLabels(){return[];}};};
 return{FilesetResolver:{forVisionTasks:async()=>({})},ImageSegmenter:{createFromOptions:async()=>make('segment')},FaceLandmarker:{createFromOptions:async()=>make('face')},PoseLandmarker:{createFromOptions:async()=>make('pose')}};
}
const assets={roots:['x'],segment:'data:application/octet-stream,segment',face:'data:application/octet-stream,face',pose:'data:application/octet-stream,pose',kinds:['segment','face'],zoom:true};
async function look(options={},extra={}){
 const previous=globalThis.OffscreenCanvas,events=[],said=[];globalThis.OffscreenCanvas=Surface;
 try{const out=await (await engine({...assets,...extra},async()=>models(events,options))).detect({width:PW,height:PH},t=>said.push(t));return{out,events,said};}
 finally{if(previous===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=previous;}
}
const centre=f=>[f.reduce((n,p)=>n+p.x,0)/f.length,f.reduce((n,p)=>n+p.y,0)/f.length];

test('ảnh nhóm: cả ảnh không thấy mặt nào thì dò từng ô, đủ mặt, mỗi người một lần, đúng chỗ',async()=>{
 const {out,said}=await look();assert.equal(out.faces.length,GROUP.length,'đủ bảy mặt, kể cả người chìm trong tối');assert.equal(out.maps.crowd,true);
 for(const p of GROUP)assert.equal(out.faces.filter(f=>{const [x,y]=centre(f);return Math.hypot(x-p.cx,y-p.cy)<.01;}).length,1,'mỗi người đúng một mặt');
 assert.ok(said.includes('Đang tìm từng người trong ảnh nhóm…'));
});
test('ảnh nhóm: mới thấy một mặt mà còn tóc và da của người khác thì tìm tiếp, mặt đã thấy giữ nguyên chỗ',async()=>{
 const {out}=await look({whole:[1]});assert.equal(out.faces.length,GROUP.length);assert.equal(out.maps.crowd,true);
 const [x,y]=centre(out.faces[0]);assert.ok(Math.hypot(x-GROUP[1].cx,y-GROUP[1].cy)<.001,'mặt thấy trước vẫn đứng đầu');
});
test('ảnh một hai người giữ kết quả như trước: không có dấu ảnh nhóm, không thêm mặt',async()=>{
 const one=await look({people:[GROUP[1]],whole:[0]});assert.equal(one.out.faces.length,1);assert.ok(!one.out.maps.crowd);assert.ok(!one.events.includes('o'),'không dò thêm ô nào');
 const two=await look({people:GROUP.slice(0,2)});assert.ok(!two.out.maps.crowd);assert.ok(two.out.faces.length<=2);
 const off=await look({},{zoom:false});assert.equal(off.out.faces.length,0);assert.ok(!off.said.includes('Đang tìm từng người trong ảnh nhóm…'));
});
test('ảnh nhóm: mặt giả trên tường (ngoài vùng người) bị bỏ, da đoán bừa trên chỗ đen kịt không còn là da',async()=>{
 const {out}=await look({ghost:{cx:.12,cy:.78},blob:true});assert.equal(out.faces.length,GROUP.length);
 const m=out.maps,at=(plane,u,v)=>plane[Math.floor(v*m.height)*m.width+Math.floor(u*m.width)];
 assert.ok(at(m.skin,.5,.96)<40,'mảng da trên nền đen: '+at(m.skin,.5,.96));assert.ok(at(m.skin,GROUP[3].cx,GROUP[3].cy)>200,'da mặt còn nguyên');
});
test('dấu ảnh nhóm đi theo bản đồ qua trung tâm nhận diện; ảnh khác không có thêm khóa nào',async()=>{
 const maps=crowd=>({width:4,height:4,skin:new Uint8Array(16),hair:new Uint8Array(16),foreground:new Uint8Array(16).fill(255),...(crowd?{crowd:true}:{})});
 assert.equal(Hub.resampleMaps(maps(true),2).crowd,true);assert.ok(!('crowd'in Hub.resampleMaps(maps(false),2)));
 for(const crowd of [true,false]){const hub=Hub.createHub({analysisImage:async p=>p,setTimer(){},run:async()=>({maps:maps(crowd),faces:[],errors:[]})}),out=await hub.ensure({width:4,height:4},['segment','face']);assert.equal('crowd'in out.maps,crowd);}
});

// ---- 2. Đèn cho cả nhóm ---------------------------------------------------------------------------------------------
const W=360,H=240,FACES=[{cx:.2,cy:.42},{cx:.5,cy:.42},{cx:.8,cy:.42}],R=[.045,.09];
// Ba người trước bức tường vàng: flash tới người trái, người phải chìm hẳn; trời đêm phía trên.
function night(){
 const d=new Uint8ClampedArray(W*H*4),n=W*H,m={width:W,height:H,foreground:new Uint8Array(n),skin:new Uint8Array(n),hair:new Uint8Array(n)};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=(x+.5)/W,v=(y+.5)/H,i=y*W+x,k=u<.35?1:u<.65?.45:.2,g=(x*7+y*13)%3;let c=v<.18?[3,4,4]:[150*k,128*k,60*k];
  for(const f of FACES){const e=((u-f.cx)/R[0])**2+((v-f.cy)/R[1])**2;
   if(e<1){c=[176*k,134*k,110*k];m.skin[i]=m.foreground[i]=255;}else if(v<f.cy+.02&&((u-f.cx)/(R[0]*1.35))**2+((v-f.cy+.02)/(R[1]*1.3))**2<1){c=[14*k+3,12*k+3,11*k+3];m.hair[i]=m.foreground[i]=255;}
   else if(v>f.cy+R[1]*.8&&Math.abs(u-f.cx)<.085&&v<.95){c=[120*k,124*k,122*k];m.foreground[i]=255;}}
  d.set([c[0]+g,c[1]+g,c[2]+g,255],4*i);
 }
 const faces=FACES.map(f=>Array.from({length:120},(_,i)=>({x:f.cx+R[0]*Math.cos(i*Math.PI/60),y:f.cy+R[1]*Math.sin(i*Math.PI/60)})));
 return{image:{width:W,height:H,data:d},maps:m,faces};
}
const copy=i=>({width:i.width,height:i.height,data:new Uint8ClampedArray(i.data)}),luma=(im,u,v)=>{let s=0;for(let b=-2;b<3;b++)for(let a=-2;a<3;a++){const i=((Math.round(v*H)+b)*W+Math.round(u*W)+a)*4;s+=.2126*im.data[i]+.7152*im.data[i+1]+.0722*im.data[i+2];}return s/25;};
function lit(opts){const s=night(),f=Person.measure(s.image,s.maps,s.faces,null,{goal:.47,...opts}),o=copy(s.image);assert.ok(f);Person.render(o,f,{amount:1,even:1,warm:.2});return{s,f,o};}

test('đèn nhóm: người xa flash lên gần bằng bạn mình, người đã sáng gần như giữ nguyên, trời đêm vẫn đen',()=>{
 const {s,o}=lit({group:1}),was=FACES.map(f=>luma(s.image,f.cx,f.cy)),now=FACES.map(f=>luma(o,f.cx,f.cy));
 assert.ok(now[2]>was[2]*2.4,`người phải ${was[2].toFixed(0)} → ${now[2].toFixed(0)}`);assert.ok(Math.abs(now[0]-was[0])<14,`người trái ${was[0].toFixed(0)} → ${now[0].toFixed(0)}`);assert.ok(now[0]/now[2]<2&&was[0]/was[2]>3.5,'khoảng cách sáng tối giữa hai người thu lại');
 assert.ok(luma(o,.8,.06)<14,'trời đêm '+luma(o,.8,.06).toFixed(0));assert.ok(luma(o,.8,.305)<now[2]*.6,'tóc vẫn tối hơn mặt');
});
test('đèn nhóm: tường ngay sau lưng lên cùng người và giữ màu tường, không chỉ sáng một viền sát má',()=>{
 const {s,o,f}=lit({group:1}),old=lit({}),wall=[.8+R[0]*2.6,.45],i=(Math.round(wall[1]*H)*W+Math.round(wall[0]*W))*4,c=[...o.data.slice(i,i+3)];
 assert.equal(f.group,1);assert.ok(!('group'in old.f));assert.ok(luma(o,...wall)>luma(s.image,...wall)*1.35,'tường lên cùng người');assert.ok(luma(o,...wall)>luma(old.o,...wall),'nhiều hơn đèn một người');
 assert.ok(c[0]>c[2]*1.7,'tường vàng vẫn vàng: '+c.join());
});
test('đèn nhóm: nền đen kịt sát bên người vẫn đen (không thành mảng xám), và ánh sáng trên tường không có vệt gãy',()=>{
 const s=night(),veil=22;for(let i=0;i<s.image.data.length;i+=4)for(let j=0;j<3;j++)s.image.data[i+j]=veil+s.image.data[i+j]*(1-veil/255);
 // Góc tối bên phải người ngoài cùng: hơn điểm đen của phim hai mức, không có gì để thấy.
 for(let y=Math.round(.6*H);y<H;y++)for(let x=Math.round(.9*W);x<W;x++){const i=y*W+x;if(!s.maps.foreground[i])for(let j=0;j<3;j++)s.image.data[4*i+j]=veil+2+(x*7+y*13)%2;}
 const f=Person.measure(s.image,s.maps,s.faces,null,{goal:.47,group:1}),o=copy(s.image);Person.render(o,f,{amount:1,even:1,warm:.2});
 assert.ok(luma(o,.94,.75)-luma(s.image,.94,.75)<12,`góc tối ${luma(s.image,.94,.75).toFixed(0)} → ${luma(o,.94,.75).toFixed(0)}`);
 // Bức tường chuyển đều từ tối sang sáng, đi qua cả mức .12 lẫn .32: phần sáng thêm phải trôi êm.
 const g=night();for(let y=Math.round(.18*H);y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,v=40+190*x/W;if(!g.maps.foreground[i])for(let j=0;j<3;j++)g.image.data[4*i+j]=v*[1,.9,.6][j];}
 const q=Person.measure(g.image,g.maps,g.faces,null,{goal:.47,group:1}),r=copy(g.image);if(q)Person.render(r,q,{amount:1,even:1,warm:.2});
 const y=Math.round(.24*H);let worst=0;for(let x=6;x<W-6;x++){const add=k=>{let t=0;for(let a=-1;a<2;a++)t+=r.data[4*((y+a)*W+k)+1]-g.image.data[4*((y+a)*W+k)+1];return t/3;};worst=Math.max(worst,Math.abs(add(x+1)-add(x-1)));}
 assert.ok(worst<7,'bước nhảy lớn nhất '+worst.toFixed(1));
});
test("khóa 'group' chỉ hợp lệ bằng 1 ở lớp sáng; công thức không có khóa thì điểm ảnh như trước",()=>{
 const base={version:2,stage:'light',field:{cx:.5,cy:.5,rx:.4,ry:.4,angle:0,softness:.7},people:[],sceneEV:.2,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0};
 assert.ok(!('group'in Lamp.validate(base)));assert.equal(Lamp.validate({...base,group:1}).group,1);for(const bad of [0,2,'1',null,true])assert.throws(()=>Lamp.validate({...base,group:bad}));
 const s=night(),a=copy(s.image),b=copy(s.image);Lamp.apply(a,base);Lamp.apply(b,{...base,group:1});assert.deepEqual(a.data,b.data,'không có đèn người thì khóa không làm gì');
});

// ---- 3. AI tự cứu sáng ----------------------------------------------------------------------------------------------
function plan(crowd){
 const s=night(),maps={...s.maps,personGuided:true,deep:true,grazed:true,...(crowd?{crowd:true}:{})},Core=require('../dist/darkroom/ai-composer-core.js');
 const analysis=Core.analyze(s.image.data,W,H,{maps,faces:s.faces,lightRecovery:true});return{s,analysis,p:Core.generate(analysis,{style:'recovery-auto-v2',seed:1})[0]};
}
test('AI tự cứu sáng trên ảnh nhóm: một đèn chung (group), không chạy lượt quét viền, da hồng nhẹ đều cả nhóm',()=>{
 const {p,analysis}=plan(true),d=p.components.find(c=>c.id==='recovery-light').p.rayRecovery;assert.ok(analysis.lightRecovery.measurements.every(m=>m.crowd===1));
 assert.equal(d.group,1);assert.equal(d.even,1);assert.ok(d.deep>0);assert.ok(!('halo'in d));const rosy=Recovery.rosyFor(p);assert.ok(rosy>=0&&rosy<=.4,'da hồng '+rosy);
 for(const c of p.components)if(c.id!=='recovery-light'&&c.p.rayRecovery)assert.ok(c.p.rayRecovery.group===undefined,'chỉ lớp sáng có khóa');
 const Recipes=require('../dist/darkroom/ai-composer-recipes.js'),saved=Recipes.create(p),back=Recipes.decode(Recipes.encode(saved));assert.deepEqual(back,saved);assert.equal(JSON.stringify(back).split('"group":1').length>1,true,'công thức lưu lại giữ khóa');
 const alone=plan(false).p.components.find(c=>c.id==='recovery-light').p.rayRecovery;assert.ok(!('group'in alone));assert.ok('halo'in alone,'ảnh không phải nhóm giữ kế hoạch cũ');
});
test('bước tự kiểm không tắt đèn nhóm vì tường và sàn lên cùng người, nhưng vẫn bắt quầng sáng thật',()=>{
 const {s,p}=plan(true),only={...p,components:p.components.filter(c=>c.id==='recovery-light')},after=copy(s.image);Lamp.apply(after,only.components[0].p.rayRecovery);
 const ok=Review.check(only,s.image,after,{preLight:s.image,lightOnly:after});assert.ok(!ok.metrics.flags.includes('boundary'),JSON.stringify(ok.metrics.halo));
 const ring=copy(after);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const near=FACES.some(f=>Math.abs((x+.5)/W-f.cx)<.12&&(y+.5)/H>f.cy-.2),i=4*(y*W+x);if(near&&!s.maps.foreground[y*W+x])ring.data.set([250,250,250,255],i);}
 assert.ok(Review.check(only,s.image,ring,{preLight:s.image,lightOnly:ring}).metrics.flags.includes('boundary'));
});
test('màu phim có Cứu sáng cũng dùng đèn nhóm; chữ tiếng Anh có đủ',()=>{
 assert.match(read('dist/darkroom/person-rescue.js'),/out\.maps\.crowd\?\{goal:\.47,group:1\}/);assert.match(read('dist/darkroom/ai-composer-ui.js'),/maps\.crowd\?'grazed'/);
 const en=JSON.parse(read('source/i18n/en.json')),flat=JSON.stringify(en);assert.ok(flat.includes('Đang tìm từng người trong ảnh nhóm…'));
});
