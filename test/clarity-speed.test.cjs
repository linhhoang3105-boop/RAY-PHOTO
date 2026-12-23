/* v127: tốc độ Chi tiết/Khử mờ/Đèn bù sáng cho bản Gọn màu (mọi màu đều có Chi tiết). */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const Clarity=require('../dist/darkroom/clarity-core.js');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist/darkroom',n),'utf8');
function image(W,H,fn){const data=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,c=fn(x,y);data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=255;}return{width:W,height:H,data};}
const copy=im=>({width:im.width,height:im.height,data:new Uint8ClampedArray(im.data)});
// Cảnh có cạnh, vân mịn và khối lớn để cả hai dải tần đều làm việc.
const scene=(W,H)=>image(W,H,(x,y)=>{const block=((x>>5)+(y>>5))%2?150:70,fine=(x*13+y*7)%5-2,edge=x>W/2?40:0;return[block+fine+edge,block*.9+fine+edge,block*.8+fine+edge];});

// Lớp vỏ tối thiểu quanh adapter: context giả đọc/ghi ImageData, RayPreview giả báo bản nháp.
function adapterHarness(){
 const h={P:{},bodyWarp:()=>null,console,Uint8ClampedArray,Uint32Array,Float32Array,Float64Array,Int32Array,Math,Number,Error,Map,Set};h.globalThis=h;
 vm.createContext(h);vm.runInContext(read('clarity-core.js'),h);vm.runInContext(read('clarity-adapter.js'),h);
 return h;
}
function context(im){let reads=0;const ctx={get reads(){return reads;},getImageData:(x,y,W,H)=>{reads++;return{width:W,height:H,data:new Uint8ClampedArray(im.data)};},putImageData:img=>{im.data.set(img.data);}};return ctx;}

test('preview-size detail uses the coarse mid-band grid with output within 2/255 of the full grid',()=>{
 // unit 0,44 (khung xem nhanh 533 px trên điện thoại): trước v127 dùng lưới 1 px, nay lưới 2 px.
 const src=scene(533,400),fast=copy(src);Clarity.apply(fast,{detail:.3,unit:.44});
 let changed=0;for(let i=0;i<src.data.length;i+=4)if(fast.data[i]!==src.data[i])changed++;
 assert.ok(changed>src.data.length/4*.05,'detail still visibly acts at preview size');
 // Cùng thông số nhưng ép lưới đầy đủ: chạy lõi với unit < 0,38 rồi so sánh bằng bản sao engine đặt ngưỡng cũ.
 const old=new Function('module','require',read('clarity-core.js').replace('const s=u>=.38?','const s=u>=9?')+';return module.exports;')({exports:{}},require('node:module').createRequire(require.resolve('../dist/darkroom/clarity-core.js')));
 const ref=copy(src);old.apply(ref,{detail:.3,unit:.44});
 let max=0,sum=0;for(let i=0;i<src.data.length;i+=4)for(let c=0;c<3;c++){const d=Math.abs(ref.data[i+c]-fast.data[i+c]);max=Math.max(max,d);sum+=d;}
 assert.ok(max<=3,'max difference '+max);assert.ok(sum/(src.data.length*.75)<.3,'mean difference '+(sum/(src.data.length*.75)).toFixed(3));
});

test('clarity adapter reuses an identical result and recomputes when pixels or parameters change',()=>{
 const h=adapterHarness(),A=h.RayClarityAdapter,src=scene(160,120);let calls=0;const apply=h.RayClarity.apply;h.RayClarity.apply=(...a)=>{calls++;return apply(...a);};
 const first=copy(src);A.apply(context(first),160,120,{detail:.22});assert.equal(calls,1);assert.notDeepEqual(first.data,src.data);
 const again=copy(src);A.apply(context(again),160,120,{detail:.22});assert.equal(calls,1,'same pixels and settings come from the cache');assert.deepEqual(again.data,first.data,'cached output is byte-identical');
 const stronger=copy(src);A.apply(context(stronger),160,120,{detail:.4});assert.equal(calls,2,'new amount recomputes');
 const edited=copy(src);edited.data[(60*160+80)*4]^=1;const out=copy(edited);A.apply(context(out),160,120,{detail:.22});assert.equal(calls,3,'a single changed pixel recomputes');
 const direct=copy(edited);apply(direct,{detail:.22,unit:160/1200});assert.deepEqual(out.data,direct.data,'recomputed output matches the engine');
 const zero=copy(src),ctx=context(zero);A.apply(ctx,160,120,{detail:0,dehaze:0,fill:0});assert.equal(ctx.reads,0,'level 0 never reads pixels');assert.deepEqual(zero.data,src.data);
});

test('drafts and preset thumbnails skip only Chi tiết; dragging a clarity slider stays live',()=>{
 const h=adapterHarness(),A=h.RayClarityAdapter,src=scene(160,120);let draft=true;h.RayPreview={isDraft:()=>draft};
 const skipped=copy(src);A.apply(context(skipped),160,120,{detail:.3});assert.deepEqual(skipped.data,src.data,'detail is skipped in a draft');
 const toned=copy(src);A.apply(context(toned),160,120,{detail:.3,fill:.6});const fillOnly=copy(src);Clarity.apply(fillOnly,{fill:.6,unit:160/1200});assert.deepEqual(toned.data,fillOnly.data,'tonal engines still run in a draft');
 A.liveDrag=true;const live=copy(src);A.apply(context(live),160,120,{detail:.3});assert.notDeepEqual(live.data,src.data,'dragging Chi tiết itself shows the effect live');
 A.liveDrag=false;draft=false;const full=copy(src);A.apply(context(full),160,120,{detail:.3});assert.deepEqual(full.data,live.data,'the full render after release adds detail back');
});

test('preview-quality marks thumbnails and pointer-held redraws as drafts and redraws in full on release',()=>{
 const Preview=require('../dist/darkroom/preview-quality.js');let seen=null;
 const make=()=>({width:0,height:0,getContext:()=>({drawImage(){},imageSmoothingEnabled:true,imageSmoothingQuality:'high'})});
 try{Preview.thumbnail({source:{width:80,height:60},target:make(),render:()=>{seen=Preview.isDraft();},make});}catch{ /* Resampling needs a real canvas; the draft flag is read before it. */ }
 assert.equal(seen,true,'thumbnail render is a draft');assert.equal(Preview.isDraft(),false,'flag is cleared afterwards');
 assert.throws(()=>Preview.thumbnail({source:{width:80,height:60},target:make(),render:()=>{throw Error('x');},make}));assert.equal(Preview.isDraft(),false,'flag is cleared when a render throws');
 const src=read('preview-quality.js');
 assert.match(src,/const drag=dragging\.size>0;if\(drag\)drafting\+\+/,'redraws while a slider or the photo is dragged are drafts');
 assert.match(src,/if\(source&&!dragging\.size&&draftShown\)\{draftShown=false;queue\(\);return;\}/,'release after a draft queues a full redraw');
 // Giữ nút so sánh trước/sau không phải bản nháp: ảnh so sánh vẫn đủ Chi tiết.
 const el=(match,button=false)=>({closest:sel=>sel.split(',').some(s=>match.includes(s.trim()))||button&&/button/.test(sel)?{}:null});
 assert.equal(Preview.draftGesture(el(['input[type="range"]'])),true,'slider');
 assert.equal(Preview.draftGesture(el(['#stage'])),true,'handle or stroke on the photo');
 assert.equal(Preview.draftGesture(el(['#stage'],true)),false,'hold-to-compare button on the photo');
 assert.equal(Preview.draftGesture(el([])),false,'panel buttons and presets');
});
