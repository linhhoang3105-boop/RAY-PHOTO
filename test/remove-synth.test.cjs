const {test}=require('node:test'),assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const Y=require('../dist/darkroom/remove-synth.js'),S=require('../dist/darkroom/remove-selection-core.js'),AI=require('../dist/darkroom/remove-ai.js');
// v246: the layout step stops after layoutMs so a slow phone never waits; the tests compare pictures, so they let it finish.
const redraw=(input,...rest)=>Y.redraw({layoutMs:Infinity,...input},...rest);
const luma=(d,i)=>.299*d[i]+.587*d[i+1]+.114*d[i+2];
// Grass (rough green) under a plain sky; the hole crosses both and holds a smooth drawing like the on-device model gives.
function scene(W=260,H=200,{speck=false}={}){
 let r=5;const rnd=()=>{r=(r*16807)%2147483647;return r/2147483647;};const data=new Uint8ClampedArray(W*H*4),hole=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,n=y<90?(rnd()-.5)*4:(rnd()-.5)*90,c=y<90?[120,170,220]:[70,120,50];for(let k=0;k<3;k++)data[i+k]=c[k]+n;data[i+3]=255;}
 if(speck)for(let y=38;y<42;y++)for(let x=30;x<34;x++)for(let k=0;k<3;k++)data[(y*W+x)*4+k]=8;
 for(let y=50;y<150;y++)for(let x=100;x<160;x++){const i=y*W+x;hole[i]=1;const c=y<90?[122,170,216]:[72,118,54];for(let k=0;k<3;k++)data[i*4+k]=c[k];}
 return{W,H,data,hole};
}
const spread=(r,x0,y0,x1,y1)=>{let s=0,q=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const v=luma(r.data,((y-r.y)*r.width+x-r.x)*3);s+=v;q+=v*v;n++;}return{mean:s/n,sd:Math.sqrt(q/n-s*s/n/n)};};
test('the redraw puts real grass and real sky back where the model drew smooth colour, and leaves known pixels alone',async()=>{
 const {W,H,data,hole}=scene(),before=data.slice(),r=await redraw({width:W,height:H,data,hole,seed:3});
 const sky=spread(r,105,56,155,82),grass=spread(r,105,98,155,144);
 assert.ok(grass.sd>14,'grass has the grain of the photo: '+grass.sd);assert.ok(sky.sd<5,'sky stays plain: '+sky.sd);assert.ok(sky.mean-grass.mean>40);
 for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++)if(!hole[y*W+x])for(let k=0;k<3;k++)assert.ok(Math.abs(r.data[((y-r.y)*r.width+x-r.x)*3+k]-before[(y*W+x)*4+k])<=1);
 const again=await redraw({width:W,height:H,data:before.slice(),hole,seed:3});assert.deepEqual(again.data,r.data,'same photo, same answer');
});
test('a kept person and a lone speck are never copied into the hole',async()=>{
 const {W,H,data,hole}=scene(260,200,{speck:true}),avoid=new Uint8Array(W*H);for(let y=95;y<200;y++)for(let x=170;x<200;x++){avoid[y*W+x]=1;const i=(y*W+x)*4;data[i]=250;data[i+1]=20;data[i+2]=30;}
 const r=await redraw({width:W,height:H,data,hole,avoid,seed:9});let red=0,dark=0;
 for(let y=50;y<150;y++)for(let x=100;x<160;x++){const j=((y-r.y)*r.width+x-r.x)*3;if(r.data[j]>170&&r.data[j+1]<80)red++;if(y<86&&luma(r.data,j)<90)dark++;const q=r.map[(y-r.y)*r.width+x-r.x];assert.ok(!avoid[q]&&!hole[q]);}
 assert.equal(red,0);assert.equal(dark,0);
});
test('stopping ends the redraw, a photo with nothing to copy returns null',async()=>{
 const s=scene();await assert.rejects(redraw({width:s.W,height:s.H,data:s.data,hole:s.hole},()=>{},()=>true),/dừng/);
 const all=new Uint8Array(s.W*s.H).fill(1);assert.equal(await redraw({width:s.W,height:s.H,data:s.data,hole:all}),null);
});
test('a large photo is redrawn from a smaller copy and gets its finest detail from the full-size photo',async()=>{
 const s=scene(520,400),W=520,H=400,image=createCanvas(W,H),g=image.getContext('2d'),im=g.createImageData(W,H);im.data.set(s.data);g.putImageData(im,0,0);
 const w=60,h=100,data=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++){const y=50+Math.floor(i/w);data.set(y<90?[122,170,216,255]:[72,118,54,255],i*4);}for(let i=0;i<w;i++)data[i*4+3]=0;
 const patch={width:w,height:h,data,placement:[w/W,0,0,h/H,100/W,50/H]},make=()=>createCanvas(1,1),drawPatch=(x,p,held)=>x.drawImage(held,100,50);
 const run=limits=>Y.renew({patch,image,make,drawPatch,seed:4,limits,runner:(input,n)=>Y.redraw(input,n)});
 const full=await run(),small=await run({region:6e4,inside:7e5});assert.equal(full.redrawn.scale,1);assert.ok(small.redrawn.scale<.8);
 const sd=p=>{let a=0,q=0,n=0;for(let y=55;y<95;y++)for(let x=5;x<55;x++){const v=luma(p.data,(y*w+x)*4);a+=v;q+=v*v;n++;}return Math.sqrt(q/n-a*a/n/n);};
 assert.ok(sd(full)>14);assert.ok(sd(small)>14,'detail survives the smaller working size: '+sd(small));
 for(let i=0;i<w;i++)assert.equal(small.data[i*4+3],0,'transparent points stay transparent');assert.equal(data[4*w],122,'the given patch is not changed');
});
// ---- selection -------------------------------------------------------------------------------------------------------
const box=(id,x0,y0,x1,y1,W=100,H=80)=>{const data=new Uint8Array(W*H);for(let y=y0;y<y1;y++)data.fill(255,y*W+x0,y*W+x1);return{id,width:W,height:H,data};};
test('small gaps inside a chosen person are filled, a gap the user erased and an open arm gap stay',()=>{
 const m=box('a',20,10,60,70);for(let y=30;y<36;y++)for(let x=36;x<42;x++)m.data[y*100+x]=0;
 assert.equal(S.at(S.fringe(m,'f'),.385,.41),1);
 const erased={...m,exclusions:new Uint8Array(8000)};for(let y=30;y<36;y++)for(let x=36;x<42;x++)erased.exclusions[y*100+x]=255;assert.equal(S.at(S.fringe(erased,'g'),.385,.41),0);
 const arm=box('b',20,10,60,70);for(let y=20;y<50;y++)for(let x=30;x<50;x++)arm.data[y*100+x]=0;assert.equal(S.at(S.fringe(arm,'h'),.4,.45),0);
});
test('a chosen person takes the bicycle along, the narrow gap between two chosen people goes too, a third person stays',()=>{
 const a=box('a',10,10,30,70),b=box('b',36,10,56,70),c=box('c',70,10,90,70);a.gear=box('x',5,60,35,78).data;const list=S.listPeople([a,b,c]);
 const one=S.choosePeople(list,['a'],'s1');assert.equal(S.at(one,.07,.9),1);assert.equal(S.at(one,.33,.4),0);assert.deepEqual(S.chosenPeople(list,one),['a']);
 const two=S.choosePeople(list,['a','b'],'s2');assert.equal(S.at(two,.33,.4),1);assert.equal(S.at(two,.65,.4),0);assert.deepEqual(S.chosenPeople(list,two),['a','b']);
});
test('tapping a person that the object model covers for the most part takes the whole detected person',()=>{
 const person={...box('p',30,10,60,75),detected:.8},seen=box('t',30,10,60,55),sel={...seen,candidate:seen.data.slice(),point:{x:.45,y:.4},points:[{x:.45,y:.4}]};
 assert.equal(S.at(S.completePerson(sel,[person],'q'),.45,.85),1);
 const hat=box('h',38,10,52,18),only={...hat,candidate:hat.data.slice(),point:{x:.45,y:.17},points:[{x:.45,y:.17}]};assert.equal(S.at(S.completePerson(only,[person],'r'),.45,.6),0,'a tapped hat stays a hat');
});
test('the detector separates two people side by side and gives the bicycle to its rider',async()=>{
 const image=createCanvas(200,160),opened=[],closed=[],det=(name,x,y,w,h,score)=>({categories:[{categoryName:name,score}],boundingBox:{originX:x,originY:y,width:w,height:h}});
 const boxes=[det('person',20,20,50,120,.9),det('person',60,24,50,116,.8),det('bicycle',2,90,84,60,.7),det('person',170,150,4,4,.5)];
 const task=(name,make)=>({async createFromOptions(){opened.push(name);return{...make(),close(){closed.push(name);}};}});
 const vision={FilesetResolver:{forVisionTasks:async()=>({})},
  ObjectDetector:task('detect',()=>({detect:c=>({detections:c===image?boxes:[]})})),
  ImageSegmenter:task('segment',()=>({segment:c=>({categoryMask:{width:c.width,height:c.height,getAsUint8Array:()=>Uint8Array.from({length:c.width*c.height},(_,i)=>{const u=(i%c.width)/c.width;return u>.1&&u<.9?1:0;})},close(){}})})),
  // everything near the touch belongs to the touched thing
  InteractiveSegmenter:task('touch',()=>({segment(c,{keypoint},done){const w=c.width,h=c.height,m=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)m[y*w+x]=Math.abs(x/w-keypoint.x)<.2&&Math.abs(y/h-keypoint.y)<.2?.95:.09;done({confidenceMasks:[{width:w,height:h,getAsFloat32Array:()=>m}]});}})),
  FaceLandmarker:task('face',()=>({detect:()=>({faceLandmarks:[]})}))};
 const had=Object.hasOwn(globalThis,'OffscreenCanvas'),old=globalThis.OffscreenCanvas;globalThis.OffscreenCanvas=function(w,h){return createCanvas(w,h);};
 try{
  const infer=(0,eval)('('+AI.infer.toString()+')'),people=await infer(image,'people',null,{root:'local',detector:'d',pose:'pose',face:'face',segment:'segment',object:'object'},()=>{},async()=>vision,async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}));
  assert.equal(people.length,2);assert.ok(!opened.includes('pose'),'no pose model needed');assert.deepEqual([...closed].sort(),[...opened].sort(),'every model is closed');
  for(let i=0;i<200*160;i++)assert.ok(!(people[0].data[i]&&people[1].data[i]),'no point belongs to both');
  assert.equal(S.at(people[0],.15,.4),1);assert.equal(S.at(people[1],.5,.4),1);assert.ok(people[0].gear?.some(Boolean));assert.ok(!people[1].gear);
  vision.ObjectDetector.createFromOptions=async()=>{throw Error('no model');};vision.PoseLandmarker=task('pose',()=>({detect:()=>({landmarks:[],close(){}})}));
  assert.deepEqual(await infer(image,'people',null,{root:'local',detector:'d',pose:'pose',face:'face',segment:'segment',object:'object'},()=>{},async()=>vision,async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)})),[],'falls back to the pose route');
 }finally{if(had)globalThis.OffscreenCanvas=old;else delete globalThis.OffscreenCanvas;}
});
