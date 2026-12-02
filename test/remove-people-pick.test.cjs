const {test}=require('node:test'),assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const S=require('../dist/darkroom/remove-selection-core.js'),AI=require('../dist/darkroom/remove-ai.js');
function person(id,W,H,fill){const data=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(fill(x,y))data[y*W+x]=255;return{id,width:W,height:H,data};}
const box=(l,t,r,b)=>(x,y)=>x>=l&&x<r&&y>=t&&y<b;

test('AI-found people are numbered left to right, tiny fragments are dropped, and each gets a badge on the head and an anchor inside the body',()=>{
 const W=200,H=160;
 // Người ngồi hình chữ C: trọng tâm rơi ra ngoài người, điểm neo vẫn phải nằm trong người.
 const sitting=person('sitting',W,H,(x,y)=>box(120,20,180,40)(x,y)||box(120,40,135,120)(x,y)||box(120,120,180,140)(x,y));
 const standing=person('standing',W,H,box(20,30,50,150)),speck=person('speck',W,H,box(0,0,3,3));
 const list=S.listPeople([sitting,standing,speck]);
 assert.deepEqual(list.map(p=>[p.id,p.index]),[['standing',0],['sitting',1]]);
 for(const p of list){assert.ok(S.at(p.mask,p.anchor.x,p.anchor.y)>=.5,'anchor inside '+p.id);assert.ok(Math.abs(p.badge.y-p.box.y)<1e-9,'badge sits on top of '+p.id);assert.ok(p.badge.x>=p.box.x&&p.badge.x<=p.box.x+p.box.width);}
 assert.ok(Math.abs(list[0].box.height-120/H)<1e-9);assert.deepEqual(S.listPeople([]),[]);assert.deepEqual(S.listPeople(null),[]);
});

test('a tap picks the person under the finger, the smaller one where people overlap, and nobody on empty background',()=>{
 const W=200,H=160,big=person('big',W,H,box(40,20,160,150)),child=person('child',W,H,box(90,90,120,150)),list=S.listPeople([big,child]);
 assert.equal(S.personAt(list,.5,.75).id,'child');assert.equal(S.personAt(list,.3,.3).id,'big');
 assert.equal(S.personAt(list,.195,.5)?.id,'big','a near miss at the outline still picks the person');assert.equal(S.personAt(list,.02,.02),null);
});

test('chosen people become one deletion selection whose anchors identify them, and unchosen people stay protected',()=>{
 const W=200,H=160,a=person('a',W,H,box(10,20,60,150)),b=person('b',W,H,box(80,20,120,150)),c=person('c',W,H,box(140,20,190,150)),list=S.listPeople([a,b,c]);
 assert.equal(S.choosePeople(list,[],'none'),null);
 const sel=S.choosePeople(list,['a','c'],'s');assert.deepEqual(sel.people,['a','c']);assert.equal(sel.points.length,2);
 assert.equal(S.at(sel,.15,.5),1);assert.equal(S.at(sel,.85,.5),1);assert.equal(S.at(sel,.5,.5),0);
 assert.deepEqual(S.chosenPeople(list,sel).sort(),['a','c']);assert.deepEqual(S.chosenPeople(list,null),[]);
 // Viền nới (tóc, vải) không làm người bên cạnh bị coi là đã chọn; người không chọn được giữ (xanh).
 const rim=S.fringe(sel,'rim');assert.deepEqual(S.chosenPeople(list,rim).sort(),['a','c']);
 const r=S.raster({aiSelection:rim,strokes:[],protectedMasks:[],autoMasks:[],protectStrokes:[]},W,H,{stamp(){},hasPaint:()=>false}),guards=S.otherPeople(list.map(p=>p.mask),r.mask,W,H,rim.points);
 assert.deepEqual(guards.map(m=>m.id),['b']);
 const protectedRaster=S.raster({aiSelection:rim,strokes:[],protectedMasks:[],autoMasks:guards,protectStrokes:[]},W,H,{stamp(){},hasPaint:()=>false});
 assert.equal(protectedRaster.mask[80*W+100],0,'the kept person is never deleted');assert.equal(protectedRaster.mask[80*W+30],1);
 // Mặt nạ khác cỡ (người tìm thấy qua khuôn mặt) được lấy mẫu lại.
 const small=person('small',50,40,box(35,5,48,38)),mixed=S.listPeople([a,small]),both=S.choosePeople(mixed,['a','small'],'m');
 assert.equal(both.width,W);assert.equal(S.at(both,.83,.5),1);
});

test('a small far-away person missed by the whole-photo segmenter is separated on a crop around its pose, without taking a neighbour',async()=>{
 const image=createCanvas(100,80),closed=[],segmented=[];
 const poses=[[{x:.3,y:.3},{x:.45,y:.7}],[{x:.5,y:.3},{x:.65,y:.7}]];
 const vision={FilesetResolver:{forVisionTasks:async()=>({})},
  PoseLandmarker:{async createFromOptions(){return{detect:()=>({landmarks:poses,close(){}}),close(){closed.push('pose');}};}},
  ImageSegmenter:{async createFromOptions(){return{segment(input){segmented.push([input.width,input.height]);const full=input===image,W=input.width,H=input.height;return{categoryMask:{width:W,height:H,getAsUint8Array:()=>new Uint8Array(W*H).fill(full?0:4)},close(){}};},close(){closed.push('segment');}};}},
  FaceLandmarker:{async createFromOptions(){return{detect:()=>({faceLandmarks:[]}),close(){closed.push('face');}};}}};
 const hadOffscreen=Object.hasOwn(globalThis,'OffscreenCanvas'),old=globalThis.OffscreenCanvas;globalThis.OffscreenCanvas=function(w,h){return createCanvas(w,h);};
 try{
  const infer=(0,eval)('('+AI.infer.toString()+')'),people=await infer(image,'people',null,{root:'local',pose:'pose',face:'face',segment:'segment',object:'object'},()=>{},async()=>vision,async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}));
  assert.equal(segmented.length,3,'one whole-photo pass plus one crop per pose');assert.equal(people.length,2);
  assert.equal(S.at(people[0],.3,.5),1);assert.equal(S.at(people[1],.6,.5),1);
  assert.equal(S.at(people[0],.6,.5),0,'overlapping crops give each pixel to the nearest pose');assert.equal(S.at(people[1],.3,.5),0);
  assert.equal(S.at(people[0],.9,.5),0);assert.equal(S.at(people[0],.3,.98),0,'nothing outside the crop');
  assert.ok(closed.includes('segment'));
 }finally{if(hadOffscreen)globalThis.OffscreenCanvas=old;else delete globalThis.OffscreenCanvas;}
});
