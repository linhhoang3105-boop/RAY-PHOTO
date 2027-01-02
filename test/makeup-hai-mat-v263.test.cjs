/* v263: Makeup nhận đủ người.
   – RAY đã dò nhanh và sót một người: bộ định vị soi lại cả ảnh, chỗ nào có mặt chưa có mốc thì soi gần rồi thêm vào.
   – Bấm nhận diện lại thì quét đủ, không lấy lại kết quả cũ.
   – "Mặt" nhận nhầm trên áo, cây, nhà (trong viền không có da) bị bỏ khi còn mặt thật; mặt thật không bị bỏ. */
const{test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const{harness}=require('./fixtures/makeup-lab-dom.cjs');
const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const EYE_L=[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],EYE_R=[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466];
const W=1200,H=800;
// một mặt tròn bán kính r (điểm ảnh) quanh tâm cx, cy
function face(cx,cy,r){
 const m=Array.from({length:478},()=>({x:cx/W,y:cy/H,z:0})),set=(id,x,y)=>m[id]={x:(cx+x*r)/W,y:(cy+y*r)/H,z:0};
 OVAL.forEach((id,i)=>{const a=-Math.PI/2+2*Math.PI*i/OVAL.length;set(id,.85*Math.cos(a),Math.sin(a));});
 const ring=(ids,x,y,rx,ry,from,dir)=>ids.forEach((id,i)=>{const a=from+dir*2*Math.PI*i/ids.length;set(id,x+rx*Math.cos(a),y+ry*Math.sin(a));});
 ring(EYE_L,-.35,-.25,.2,.07,Math.PI,-1);ring(EYE_R,.35,-.25,.2,.07,0,1);
 for(const[id,x,y]of[[1,0,.1],[4,0,.15],[61,-.3,.5],[291,.3,.5],[13,0,.48],[14,0,.52],[50,-.5,.15],[280,.5,.15],[101,-.4,.1],[330,.4,.1],[205,-.4,.3],[425,.4,.3]])set(id,x,y);
 return m;
}
// faces: [{cx,cy,r,skin}] đều nằm trong ảnh; fast = mặt bộ dò cả ảnh thấy; seen = mặt bộ định vị thấy
function setup({faces,fast,seen,prior,segment=true}){
 const h=harness(),src=h.canvas(W,H),x=src.getContext('2d');x.fillStyle='rgb(90,110,90)';x.fillRect(0,0,W,H);
 const meshes=faces.map(f=>face(f.cx,f.cy,f.r));
 faces.forEach((f,i)=>{x.fillStyle='rgb(214,166,146)';x.beginPath();x.ellipse(f.cx,f.cy,f.r*.85,f.r,0,0,7);x.fill();x.fillStyle='rgb(40,30,28)';for(const ids of[EYE_L,EYE_R]){x.beginPath();ids.forEach((id,k)=>x[k?'lineTo':'moveTo'](meshes[i][id].x*W,meshes[i][id].y*H));x.closePath();x.fill();}});
 const log={full:0,crops:0,segments:0};let box=null,tile=0;
 const inside=f=>!!box&&f.cx>box.x&&f.cx<box.x+box.w&&f.cy>box.y&&f.cy<box.y+box.h;
 Object.assign(h.context,{requestAnimationFrame:f=>setImmediate(f),__src:src,__log:log,__meshes:meshes,
  __setBox:b=>{box=b;},
  // bộ dò điểm mốc: cả ảnh thì chỉ thấy "fast", cắt gần thì thấy mọi mặt nằm trọn trong khung
  __landmarks:canvas=>{const crop=canvas.__crop;if(!crop){log.full++;return{faceLandmarks:fast.map(i=>meshes[i])};}log.crops++;box=crop;
   return{faceLandmarks:faces.map((f,i)=>inside(f)?meshes[i].map(p=>({x:(p.x*W-crop.x)/crop.w,y:(p.y*H-crop.y)/crop.h,z:0})):null).filter(Boolean)};},
  // v266: bộ định vị nhìn cả ảnh rồi năm ô 60% theo thứ tự này; mặt nằm ngoài ô thì không thấy, mặt bị mép ô cắt thì thấy phần còn lại
  __locate:canvas=>{if(canvas.__crop)return{detections:[]};const whole=canvas.width===W;tile=whole?0:tile+1;const[x0,y0]=whole?[0,0]:[[0,0],[.4,0],[0,.4],[.4,.4],[.2,.2]][tile-1],size=whole?1:.6;log.looks=(log.looks||0)+1;
   return{detections:seen.map(i=>faces[i]).map(f=>{const l=Math.max(x0*W,f.cx-f.r*.8),t=Math.max(y0*H,f.cy-f.r*.8),r=Math.min((x0+size)*W,f.cx+f.r*.8),b=Math.min((y0+size)*H,f.cy+f.r*.8);return r-l>f.r*.8&&b-t>f.r*.8?{boundingBox:{originX:l-x0*W,originY:t-y0*H,width:r-l,height:b-t},categories:[{score:.5}]}:null;}).filter(Boolean)};},
  __segment:(canvas,done)=>{log.segments++;const crop=canvas.__crop||{x:0,y:0,w:W,h:H},n=64,data=new Uint8Array(n*n);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){const X=crop.x+(i+.5)/n*crop.w,Y=crop.y+(j+.5)/n*crop.h;for(const f of faces)if(((X-f.cx)/(f.r*.85))**2+((Y-f.cy)/f.r)**2<1)data[j*n+i]=f.skin?3:4;}
   done({categoryMask:{width:n,height:n,getAsUint8Array:()=>data}});},
  __prior:prior?{faces:prior.map(i=>meshes[i])}:null});
 vm.runInContext(`state.img=__src;ensureDetector=async()=>({detect:__landmarks});ensureFaceProposalDetector=async()=>({detect:__locate});
  ensureSkinSegmenter=async()=>{${segment?'return{segment:__segment}':'throw Error("offline")'}};rayParentVision=()=>({peek:()=>__prior});
  const cropBefore=sourceFaceCrop;sourceFaceCrop=(...a)=>{const c=cropBefore(...a);c.canvas.__crop=c;return c;};`,h.context);
 const scan=async(again=false)=>JSON.parse(await vm.runInContext(`(async()=>{const a=newCanvas(${W},${H});a.getContext('2d').drawImage(__src,0,0);const v=await collectFaceLandmarks(__src,a,null,imageLoadGeneration,detectScanToken,${again});
  return JSON.stringify(v.map(q=>[Math.round(q.lm[1].x*${W}),Math.round(q.lm[1].y*${H})]));})()`,h.context));
 return{scan,log,nose:i=>[Math.round(meshes[i][1].x*W),Math.round(meshes[i][1].y*H)]};
}
const two=[{cx:850,cy:380,r:150,skin:true},{cx:450,cy:360,r:120,skin:true}];

test('a person RAY missed in its quick look is found when Makeup opens',async()=>{
 const{scan,log,nose}=setup({faces:two,fast:[0],seen:[0,1],prior:[0]}),found=await scan();
 assert.deepEqual(found.sort(),[nose(0),nose(1)].sort());
 assert.equal(log.full,0,'the whole photo is not searched again');assert.ok(log.crops<=3,'only the missed place is looked at up close: '+log.crops);
});

test('when RAY already has everyone, its faces are reused as before',async()=>{
 const{scan,log,nose}=setup({faces:two,fast:[0,1],seen:[0,1],prior:[0,1]}),found=await scan();
 assert.deepEqual(found,[nose(0),nose(1)]);assert.deepEqual(log,{full:0,crops:0,segments:0,looks:6},'no model runs besides the locator');
});

test('tapping detect again searches the whole photo instead of reusing the earlier answer',async()=>{
 const{scan,log,nose}=setup({faces:two,fast:[0,1],seen:[0,1],prior:[0]}),found=await scan(true);
 assert.equal(log.full,1);assert.deepEqual(found.sort(),[nose(0),nose(1)].sort());
});

test('a "face" on a dress is not taken for a person, on either way in',async()=>{
 const faces=[{cx:850,cy:250,r:120,skin:true},{cx:700,cy:600,r:150,skin:false}];
 for(const prior of[[0],null]){const{scan,nose}=setup({faces,fast:[0],seen:[0,1],prior});assert.deepEqual(await scan(),[nose(0)],prior?'after the quick look':'on a full scan');}
});

test('no face is lost when it is the only one, when none is sure, or when the skin model is missing',async()=>{
 const alone=setup({faces:[{cx:600,cy:400,r:150,skin:false}],fast:[0],seen:[0],prior:null});assert.deepEqual(await alone.scan(),[alone.nose(0)]);assert.equal(alone.log.segments,0);
 const none=setup({faces:two.map(f=>({...f,skin:false})),fast:[0,1],seen:[0,1],prior:null});assert.equal((await none.scan()).length,2);
 const offline=setup({faces:[two[0],{...two[1],skin:false}],fast:[0,1],seen:[0,1],prior:null,segment:false});assert.equal((await offline.scan()).length,2);
});

test('the built Makeup Lab carries the change and opens with it',()=>{
 const built=fs.readFileSync(path.join(__dirname,'../dist/darkroom/makeup-lab/app.mjs'),'utf8');
 assert.ok(built.includes('async function dropSkinlessFaces('));
 assert.match(built,/collectFaceLandmarks\(original,analysis,mock,generation,scan,state\.faces\.length>0\)/);
});
