/* v265: lượt dò chung của RAY (Nhuộm tóc, Chân mày, AI Cứu sáng…) nhận đủ người.
   – Mô hình tìm mặt nhẹ chỉ chỗ có mặt; chỗ chưa có mốc thì cắt gần, phóng to rồi đặt mốc, thử ba cỡ khung.
   – "Mặt" trong viền không có da bị bỏ. Không thiếu ai, không tải được mô hình nhẹ: y như cũ.
   – Mỗi người có lượt quét kỹ tóc riêng; từng mô hình vẫn mở và đóng lần lượt. */
const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const{engine}=require('../dist/darkroom/beauty-runtime.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const W=1200,H=800,N=60,M=40;
// một mặt tròn bán kính r (điểm ảnh) quanh tâm cx, cy
function mesh({cx,cy,r}){const m=Array.from({length:478},()=>({x:cx/W,y:cy/H,z:.1}));OVAL.forEach((id,i)=>{const a=-Math.PI/2+2*Math.PI*i/OVAL.length;m[id]={x:(cx+.85*r*Math.cos(a))/W,y:(cy+r*Math.sin(a))/H,z:.1};});return m;}
/* people: [{cx,cy,r, skin: bản đồ cả ảnh thấy da, near: lượt tách gần thấy da}]; fast = mặt thấy khi nhìn cả ảnh, seen = mặt mô hình nhẹ thấy,
   fits = bề rộng khung cắt nào thì đặt được mốc (theo số lần bán kính) */
async function scan({people,fast,seen,close=[],fits=()=>true,locator=true,assets={},kinds=['segment','hair','face'],serialized=false,prior=null}){
 const before=global.OffscreenCanvas,canvases=[],open=new Set(),log={events:[],crops:0,heads:0,near:0};
 class Canvas{constructor(w,h){this.width=w;this.height=h;canvases.push(this);}getContext(){return{imageSmoothingQuality:'',drawImage:(image,x,y,w,h)=>{this.crop={x,y,w,h};}};}}
 global.OffscreenCanvas=Canvas;
 try{
  const meshes=people.map(mesh),where=image=>image.crop||{x:0,y:0,w:W,h:H};
  const masks=(image,classes)=>{const b=where(image),n=N*M,out=Array.from({length:classes},()=>new Float32Array(n));
   for(let j=0;j<M;j++)for(let i=0;i<N;i++){const X=b.x+(i+.5)/N*b.w,Y=b.y+(j+.5)/M*b.h,k=j*N+i;let c=0;
    for(const p of people){const d=((X-p.cx)/(p.r*.85))**2+((Y-p.cy)/p.r)**2;if(d<1)c=(image.crop?p.near??p.skin:p.skin)?3:4;else if(d<2&&Y<p.cy&&c===0)c=1;}
    if(classes===2)out[c===1?1:0][k]=1;else out[c][k]=1;}
   return{confidenceMasks:out.map(a=>({width:N,height:M,getAsFloat32Array:()=>a})),close(){}};};
  const make=kind=>{assert.equal(open.size,0,'một lúc chỉ mở một mô hình');open.add(kind);log.events.push(kind);return{
   getLabels:()=>kind==='hair'?['background','hair']:[],close(){assert.equal(open.delete(kind),true);},
   segment:image=>{if(image.crop)log[kind==='hair'?'heads':'near']++;return masks(image,kind==='hair'?2:6);},
   detect:image=>{
    if(kind==='look'){
     // v266: ngoài lượt nhìn cả ảnh còn năm ô phóng gần; close = mặt chỉ thấy khi nhìn gần.
     const b=where(image),k=image.width/b.w;log.looks=(log.looks||0)+1;
     return{detections:(image.crop?[...new Set([...seen,...close])]:seen).map(i=>people[i]).filter(p=>p.cx>b.x&&p.cx<b.x+b.w&&p.cy>b.y&&p.cy<b.y+b.h).map(p=>({categories:[{score:image.crop?.8:.4}],boundingBox:{originX:(p.cx-p.r*.8-b.x)*k,originY:(p.cy-p.r*.8-b.y)*k,width:p.r*1.6*k,height:p.r*1.6*k}}))};}
    if(!image.crop)return{faceLandmarks:fast.map(i=>meshes[i])};
    log.crops++;const b=image.crop;return{faceLandmarks:people.map((p,i)=>p.cx>b.x&&p.cx<b.x+b.w&&p.cy>b.y&&p.cy<b.y+b.h&&fits(b.w/p.r)?meshes[i].map(q=>({x:(q.x*W-b.x)/b.w,y:(q.y*H-b.y)/b.h,z:q.z})):null).filter(Boolean)};}};};
  const api={FilesetResolver:{forVisionTasks:async()=>({})},ImageSegmenter:{createFromOptions:async(f,o)=>make(new TextDecoder().decode(o.baseOptions.modelAssetBuffer))},FaceLandmarker:{createFromOptions:async()=>make('face')}};
  if(locator)api.FaceDetector={createFromOptions:async(f,o)=>{assert.equal(o.minDetectionConfidence,assets.deep?.2:.35);return make('look');}};
  const start=serialized?Function('return ('+engine.toString()+')')():engine;
  const run=await start({roots:['mock'],segment:'data:,segment',hair:'data:,hair',face:'data:,face',look:'data:,look',zoom:true,kinds,prior,...assets},async()=>api),out=await run.detect({width:W,height:H},()=>{});await run.close();
  assert.equal(open.size,0);assert.ok(canvases.every(c=>c.width===0&&c.height===0),'khung cắt nào cũng được trả bộ nhớ');
  return{out,log,who:out.faces.map(f=>people.findIndex((p,i)=>Math.hypot(f[10].x-meshes[i][10].x,f[10].y-meshes[i][10].y)<1e-6&&Math.hypot(f[152].x-meshes[i][152].x,f[152].y-meshes[i][152].y)<1e-6))};
 }finally{if(before===undefined)delete global.OffscreenCanvas;else global.OffscreenCanvas=before;}
}
const two=[{cx:850,cy:380,r:110,skin:true},{cx:400,cy:360,r:90,skin:true}];

module.exports={scan,two,mesh};
if(require.main!==module&&global.RAY_TEST_HELPERS)return;
test('người bị sót khi nhìn cả ảnh được tìm thấy, và tóc người đó cũng được quét kỹ',async()=>{
 for(const serialized of[false,true]){
  const{out,log,who}=await scan({people:two,fast:[0],seen:[0,1],serialized});
  assert.deepEqual(who,[0,1]);assert.equal(log.crops,1,'chỉ soi chỗ thiếu');assert.equal(log.heads,2,'mỗi đầu một lượt quét tóc kỹ');assert.deepEqual(out.errors,[]);
  assert.deepEqual(log.events,['segment','hair','look','face','segment','hair'],'da đã rõ ở bản đồ cả ảnh thì khỏi mở thêm mô hình');
 }
});
test('không thiếu ai thì kết quả như cũ, chỉ thêm lượt của mô hình nhẹ',async()=>{
 const a=await scan({people:two,fast:[0,1],seen:[0,1]}),b=await scan({people:two,fast:[0,1],seen:[0,1],locator:false});
 assert.equal(a.log.crops,0);assert.deepEqual(a.who,[0,1]);assert.deepEqual(a.out,b.out);
});
test('mặt bị mép ảnh cắt: khung đầu không đặt được mốc thì thử cỡ khác, tối đa ba lần',async()=>{
 const edge=[two[0],{cx:20,cy:360,r:90,skin:true}],found=await scan({people:edge,fast:[0],seen:[0,1],fits:k=>k<1.55});
 assert.deepEqual(found.who,[0,1]);assert.equal(found.log.crops,2);
 const none=await scan({people:edge,fast:[0],seen:[0,1],fits:()=>false});assert.deepEqual(none.who,[0]);assert.equal(none.log.crops,3);assert.deepEqual(none.out.errors,[]);
});
test('hoa văn áo hay tán cây giống mặt không thành người; mặt tối mà soi gần thấy da thì giữ',async()=>{
 const cloth=await scan({people:[two[0],{...two[1],skin:false}],fast:[0],seen:[0,1]});assert.deepEqual(cloth.who,[0]);assert.ok(cloth.log.near>0);
 const dark=await scan({people:[two[0],{...two[1],skin:false,near:true}],fast:[0],seen:[0,1]});assert.deepEqual(dark.who,[0,1]);
});
test('chỉ dò mặt (Chân mày) cũng nhận đủ người, không cần bản đồ da có sẵn',async()=>{
 const{who,log}=await scan({people:two,fast:[0],seen:[0,1],kinds:['face']});assert.deepEqual(who,[0,1]);assert.deepEqual(log.events,['look','face','segment']);
});
test('không bật nhìn gần thì chạy như trước; máy không chạy được mô hình nhẹ thì mô hình đặt mốc tự nhìn các ô gần (v266)',async()=>{
 const old=await scan({people:two,fast:[0],seen:[],locator:false});assert.deepEqual(old.who,[0,1]);assert.deepEqual(old.out.errors,[]);assert.deepEqual(old.out.warnings,[]);
 for(const assets of[{look:''},{zoom:false}]){const q=await scan({people:two,fast:[0],seen:[0,1],assets});assert.ok(!q.log.events.includes('look'));assert.deepEqual(q.who,[0]);}
});
test('trung tâm nhận diện nhận đúng tệp mô hình nhẹ, tệp có sẵn trong gói và chạy được khi mất mạng',()=>{
 const src=read('dist/darkroom/beauty-runtime.js'),name='vendor/mediapipe/blaze_face_short_range.tflite';
 assert.match(src,/BEAUTY_ASSETS\.look=.*blaze_face_short_range\.tflite/);assert.match(read('dist/darkroom/vision-hub.js'),/look:a\.look/);
 assert.ok(fs.existsSync(path.join(__dirname,'../dist',name)));assert.ok(read('dist/sw.js').includes(name));
});
test('Nhuộm tóc không còn nói nhầm là tóc bị giới hạn quanh mặt; công cụ da vẫn báo',async()=>{
 const html=read('dist/darkroom/index.html'),tool=html.match(/const beautyHairTool=.*;/)[0].replace('const ','var '),handler=html.match(/beautyScan\.onclick=async\(\)=>\{[\s\S]*?\n\};/)[0];
 for(const[category,said]of[['hair',false],['skin',true]]){
  const plane=v=>new Uint8Array(120).fill(v),image={width:12,height:10},status={textContent:''},BEAUTY={source:null,maps:null,job:0,busy:false,faces:[],people:[],instances:[],ready:{}};
  const h={source:image,BEAUTY,beautyScan:{},beautyStatus:status,document:{querySelector:()=>({dataset:{category}}),createElement:()=>({getContext:()=>({drawImage(){}})})},beautyUI(){},beautyMessage(t){status.textContent=t;},beautyHasHair:()=>true,beautyKeepHair(){},
   beautyDetect:async()=>({maps:{width:12,height:10,hair:plane(255),skin:plane(255),foreground:plane(255)},errors:[],faces:[1,2]}),beautyBuildPeople(){BEAUTY.faces=[1,2];BEAUTY.people=[{},{}];},beautyProtectSkin:x=>x,beautyAssignPeople(){},beautyRenderPeople(){},queue(){}};
  vm.createContext(h);vm.runInContext(tool,h);vm.runInContext(handler,h);await h.beautyScan.onclick();
  assert.match(status.textContent,/2 khuôn mặt/);assert.equal(/giới hạn quanh từng khuôn mặt/.test(status.textContent),said,category);
 }
});
