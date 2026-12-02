const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas'),Core=require('../dist/darkroom/remove-core.js'),S=require('../dist/darkroom/remove-selection-core.js'),Paint=require('../dist/darkroom/region-paint-core.js'),AI=require('../dist/darkroom/inpaint-core.js'),Photo=require('../dist/darkroom/photo-edit-core.js'),{Timeline}=require('../dist/darkroom/edit-history.js');
const make=()=>createCanvas(1,1),pixel=(cv,x,y)=>[...cv.getContext('2d').getImageData(x,y,1,1).data],code=fs.readFileSync(require.resolve('../dist/darkroom/remove-editor.js'),'utf8');
function rectangle(id,x0,y0,x1,y1,W=96,H=72){const data=new Uint8Array(W*H);for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)data[y*W+x]=255;return{id,width:W,height:H,data};}
function generated(input,value=.7){const output=new Float32Array(AI.size**2*3).fill(value);return AI.result(AI.prepare(input),output);}
function setup(){
 const W=96,H=72,src=createCanvas(W,H),x=src.getContext('2d');x.fillStyle='#bbc8cc';x.fillRect(0,0,W,H);x.fillStyle='#234567';x.fillRect(15,20,25,45);x.fillStyle='#dd3344';x.fillRect(65,15,20,40);x.fillStyle='#4ba957';x.fillRect(45,55,20,15);
 const target=rectangle('old-target',62,12,87,57),mask=Float32Array.from(target.data,v=>v?1:0),input={width:W,height:H,data:x.getImageData(0,0,W,H).data,mask,padding:0},old={...Core.materialize(src,generated(input,.75),make),id:'old',engine:'lama'},oldStroke={mode:'lasso',open:false,size:.1,points:[[62/W,12/H],[87/W,12/H],[87/W,57/H],[62/W,57/H]]};
 const initial={...Core.defaults(),autoProtect:false,patches:[old],lastPatchId:'old',lastSelection:[oldStroke]},calls=[];let seq=0;
 const c={core:Core,selectionCore:S,RayRegionPaint:Paint,make,source:src,documentSource:src,state:initial,cache:null,tiles:new Map(),peek:false,busy:false,job:0,peopleCache:null,otherBusy:()=>false,selected:v=>S.hasSelection(v,Paint),hasGuard:()=>c.state.protectedMasks.length||Paint.hasPaint(c.state.protectStrokes),document:{body:{dataset:{}}},BEAUTY:{source:null},scaledSource:s=>s,window:{RayInpaint:{async repair(request){calls.push({mask:request.mask.slice(),protect:request.protect.slice(),data:request.data.slice()});return generated(request,.6);}},RaySession:{refresh(){}}},record(){},sync(){},queue(){},progress(t){c.message=t;},release(){},uid:()=> 'new-'+(++seq)};
 vm.createContext(c);vm.runInContext(code.slice(code.indexOf(' function discard('),code.indexOf(' function record(')),c);vm.runInContext(code.slice(code.indexOf(' async function run('),code.indexOf(' async function rebuildAI(')),c);return{c,src,old,target,calls};
}
const extra={mode:'paint',size:.08,points:[[.94,.35]]};
test('repairing only a remaining mark retains the entire old deletion, even when its editable mask was cleared',async()=>{
 const e=setup(),oldBytes=e.old.data.slice();e.c.state={...Core.beginCorrection(e.c.state),strokes:[extra],aiSelection:null};assert.equal(await e.c.run(),true);assert.equal(e.c.state.patches.length,1);const input=e.calls[0];for(let i=0;i<e.target.data.length;i++)if(e.target.data[i])assert.equal(input.mask[i],1,'all already removed pixels must enter the replacement mask');assert.equal(input.mask[25*96+90],1);const out=e.c.prepare(e.src);assert.deepEqual(pixel(out,75,30),[153,153,153,255]);assert.deepEqual(pixel(out,25,35),pixel(e.src,25,35));assert.deepEqual(pixel(out,50,65),pixel(e.src,50,65));assert.deepEqual(e.old.data,oldBytes);
 const history=new Timeline();history.reset({key:'old',removal:{...Core.defaults(),patches:[e.old]}});history.push({key:'new',removal:e.c.state});assert.equal(history.undo().removal.patches[0].id,'old');assert.equal(history.redo().removal.patches[0].id,'new-1');
});
test('clearing a correction starts a new selection and retry applies the new mark instead of ignoring it',async()=>{
 const e=setup(),cleared=Core.clearSelection(Core.beginCorrection(e.c.state));assert.equal(cleared.editingPatchId,null);assert.equal(cleared.showMask,false);assert.equal(cleared.patches[0],e.old);e.c.state={...cleared,strokes:[extra]};assert.equal(await e.c.run(true),true);assert.equal(e.c.state.patches.length,2);assert.equal(e.c.state.patches[0],e.old);assert.equal(e.calls[0].mask[25*96+90],1);assert.equal(e.calls[0].mask[30*96+75],0);assert.deepEqual(pixel(e.c.prepare(e.src),75,30),[191,191,191,255]);
});
test('retry after adding to a correction uses the edited controls and keeps the previous footprint',async()=>{
 const e=setup(),corrected=Core.beginCorrection(e.c.state);e.c.state={...corrected,strokes:[...corrected.strokes,extra]};assert.equal(await e.c.run(true),true);assert.equal(e.calls[0].mask[25*96+90],1);assert.equal(e.calls[0].mask[30*96+75],1);assert.equal(e.c.state.lastSelection.length,2);assert.equal(e.c.state.patches.length,1);
});
test('automatic protection sees the current result and cannot cut the prior footprint from a correction',async()=>{
 const e=setup(),neighbor=rectangle('neighbor',15,20,40,65),ghost=rectangle('false-positive-old-target',62,12,87,57),ai={...rectangle('new-mark',89,23,94,28),point:{x:.95,y:.35},points:[{x:.95,y:.35}]};e.c.state={...Core.beginCorrection(e.c.state),autoProtect:true,strokes:[],aiSelection:ai};let seen=0;e.c.peopleFor=async image=>{seen++;assert.deepEqual(pixel(image,75,30),[191,191,191,255],'guard detection must not receive the old original person');return[neighbor,ghost];};assert.equal(await e.c.run(),true);assert.equal(seen,1);assert.equal(e.calls[0].mask[30*96+75],1);assert.equal(e.calls[0].protect[30*96+75],0);assert.equal(e.calls[0].protect[35*96+25],1);assert.deepEqual(pixel(e.c.prepare(e.src),25,35),pixel(e.src,25,35));assert.deepEqual(pixel(e.c.prepare(e.src),75,30),[153,153,153,255]);
});
test('explicit user protection can still restore part of an old deletion while other deleted pixels remain removed',async()=>{
 const e=setup(),keep=rectangle('manual-keep',70,20,74,24);e.c.state={...Core.beginCorrection(e.c.state),strokes:[extra],protectedMasks:[keep]};assert.equal(await e.c.run(),true);assert.equal(e.calls[0].mask[22*96+72],0);assert.equal(e.calls[0].protect[22*96+72],1);assert.deepEqual(pixel(e.c.prepare(e.src),72,22),pixel(e.src,72,22));assert.deepEqual(pixel(e.c.prepare(e.src),80,40),[153,153,153,255]);
});
test('a new cleanup can edit a repair misclassified as kept clothing without selecting the rest of that repair',async()=>{
 const e=setup(),ghost=rectangle('repair-mistaken-for-clothing',62,12,87,57),neighbor=rectangle('kept',15,20,40,65);e.c.state={...e.c.state,autoProtect:true,strokes:[{mode:'paint',size:.1,points:[[.77,.4]]}]};e.c.peopleFor=async()=>[ghost,neighbor];assert.equal(await e.c.run(),true);assert.equal(e.calls[0].mask[29*96+74],1,'the selected old repair remains editable');assert.equal(e.calls[0].protect[29*96+74],0);assert.equal(e.calls[0].mask[50*96+84],0,'other pixels of the repair are not selected');assert.equal(e.calls[0].protect[35*96+25],1);assert.equal(e.c.state.patches.length,2);assert.deepEqual(pixel(e.c.prepare(e.src),84,50),[191,191,191,255]);assert.deepEqual(pixel(e.c.prepare(e.src),74,29),[153,153,153,255]);
});
test('prior alpha support follows rotated tiled patches and never changes their saved bytes',()=>{
 const e=setup(),old=e.old,op=Photo.operation(96,72,'right'),snapshot={p:{},focus:{cx:.5,cy:.5,rx:.2,ry:.2},sun:{x:.5,y:.1},leak:{x:0,y:0},layers:[],body:[],removal:{...Core.defaults(),patches:[old]}},mapped=Photo.remap(snapshot,96,72,op).removal.patches[0],r=Core.footprint(mapped,72,96,make);assert.equal(r[75*72+42],1);assert.equal(r[25*72+37],0);assert.equal(Core.footprint(old,96,72,make)[30*96+75],1);
 const tiled={...old,tiles:[{x:0,y:0,width:old.width,height:old.height,data:old.data}]};delete tiled.data;assert.deepEqual(Core.footprint(tiled,96,72,make),Core.footprint(old,96,72,make));
});
/* v149: iPhone báo "Thiết bị chưa đủ bộ nhớ để AI tái tạo vùng này" sau vài lần xóa. Lần thiếu bộ nhớ đầu tiên: nhả bộ đệm,
   chờ dọn rồi tự thử lại một lần với dữ liệu mới; lần thứ hai vẫn thiếu thì báo rõ cách gỡ (lưu, tải lại trang). */
test('a first out-of-memory failure frees caches and retries once with fresh input; a second one explains how to recover',async()=>{
 const memory='Thiết bị chưa đủ bộ nhớ để AI tái tạo vùng này. Vùng tô vẫn giữ; thử vùng nhỏ hơn hoặc chọn Vá nền nhanh.';
 for(const failures of [1,2]){
  const e=setup();let attempts=0,freed=0;const seen=[];
  e.c.setTimeout=fn=>{fn();return 1;};e.c.clearDocumentCaches=()=>{freed++;};
  e.c.window.RayInpaint.repair=async request=>{attempts++;seen.push(request);const copy=request.mask.slice();request.data=new Uint8ClampedArray(0);request.mask=new Float32Array(0);if(attempts<=failures)throw Error(memory);return generated({...request,data:new Uint8ClampedArray(96*72*4),mask:copy,width:96,height:72},.6);};
  e.c.state={...Core.beginCorrection(e.c.state),strokes:[extra],aiSelection:null};const ok=await e.c.run();
  assert.equal(freed,1,'caches are released before the retry');
  if(failures===1){assert.equal(ok,true,'the retry succeeds');assert.equal(attempts,2);assert.equal(seen[0]===seen[1],false);assert.equal(seen[1].width,96);assert.ok(e.c.state.patches.some(p=>p.id.startsWith('new-')));}
  else{assert.equal(ok,false);assert.equal(attempts,2,'only one retry');assert.match(e.c.message,/tải lại trang RAY/);assert.equal(e.c.state.patches[0],e.old,'the earlier repair and the selection are kept');}
 }
});
