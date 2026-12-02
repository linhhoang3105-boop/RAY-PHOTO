const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/darkroom/remove-core.js');
function maskBox(sw,sh,l,t,r,b){const m=new Float32Array(sw*sh);for(let y=t;y<b;y++)for(let x=l;x<r;x++)m[y*sw+x]=1;return m;}
test('AI crop gives the model wide context around the deletion from the native photo, not the shrunken analysis image',()=>{
 // Ảnh gốc 4000×3000, phân tích ở 960×720, người 60×120 ở giữa.
 const sw=960,sh=720,W=4000,Hh=3000,mask=maskBox(sw,sh,450,300,510,420),c=Core.aiCrop(mask,sw,sh,W,Hh);
 assert.ok(c.hole.height>490&&c.hole.height<510);
 assert.ok(c.source.height>=c.hole.height*2.5,'context '+c.source.height/c.hole.height);
 assert.ok(c.width<=1024&&c.height<=1024);assert.ok(c.scale<1);
 assert.ok(c.source.x<=480*W/sw-c.hole.width/2&&c.source.x+c.source.width>=480*W/sw+c.hole.width/2,'crop contains the hole horizontally');
 assert.ok(c.x>=0&&c.y>=0&&c.x+c.width<=c.virtualWidth&&c.y+c.height<=c.virtualHeight);
 // Vật nhỏ: khung ít nhất 512 px gốc, không phóng — AI làm việc ở đúng độ nét gốc.
 const small=Core.aiCrop(maskBox(sw,sh,470,350,476,362),sw,sh,W,Hh);assert.equal(small.scale,1);assert.equal(small.width,512);assert.equal(small.height,512);
 // Sát mép ảnh: khung bị đẩy vào trong, không tràn.
 const corner=Core.aiCrop(maskBox(sw,sh,0,0,40,40),sw,sh,W,Hh);assert.equal(corner.x,0);assert.equal(corner.y,0);
 assert.equal(Core.aiCrop(new Float32Array(sw*sh),sw,sh,W,Hh),null);assert.equal(Core.aiCrop(mask,10,10,W,Hh),null);
});
test('crop masks resample the selection, protected area and other people at crop resolution',()=>{
 const sw=100,sh=80,mask=maskBox(sw,sh,40,30,60,50),protect=new Float32Array(sw*sh).fill(.25),exclude=new Uint8Array(sw*sh);exclude[35*sw+45]=1;
 const crop={x:60,y:40,width:200,height:160,virtualWidth:400,virtualHeight:320},m=Core.cropMasks(crop,{mask,protect,exclude},sw,sh);
 assert.equal(m.mask.length,200*160);let on=0;for(const v of m.mask){assert.ok(v===0||v===1);on+=v;}
 assert.ok(Math.abs(on-80*80)<400,'selected area scales with crop '+on);
 assert.equal(m.mask[(160-40)*200+(200-60)],1);assert.equal(m.mask[0],0);
 assert.ok(Math.abs(m.protect[500]-.25)<1e-6);assert.ok(m.exclude.some(Boolean));
 assert.equal(Core.cropMasks(crop,{mask},sw,sh).protect,null);
});
test('lifted results are placed in the virtual image at the crop offset and record the true upscale factor',()=>{
 const crop={x:300,y:200,width:900,height:600,virtualWidth:2000,virtualHeight:1500,scale:.5};
 const lifted=Core.liftResult({width:100,height:80,data:new Uint8ClampedArray(100*80*4),sampling:{width:900,height:600,x:40,y:30},protection:{x:1}},crop);
 assert.deepEqual(lifted.sampling,{width:2000,height:1500,x:340,y:230});assert.equal(lifted.protection,null);assert.equal(lifted.softEdge,true);
 assert.ok(Math.abs(lifted.crop.factor-900/512/.5)<1e-9);assert.equal(Core.liftResult(null,crop),null);
});
function textured(W,Hh,seed=5){let s=seed;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};const d=new Uint8ClampedArray(W*Hh*4);for(let y=0;y<Hh;y++)for(let x=0;x<W;x++){const g=40*(r()-.5)+12*Math.sin(x*1.7)*Math.cos(y*1.3);d.set([70+g,120+g+y*.1,50+g*.6,255],(y*W+x)*4);}return d;}
test('detail restoration adds real background texture only inside the deleted area',()=>{
 const RW=240,RH=200,region={width:RW,height:RH,data:textured(RW,RH)},w=60,h=80,offX=90,offY=60,data=new Uint8ClampedArray(w*h*4);
 // Bản vá AI phóng to: mịn như sáp, phần ngoài vùng xóa trong suốt.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y*w+x)*4,inside=x>=8&&x<w-8&&y>=8&&y<h-8;data.set([70,126,50,inside?255:0],k);}
 const patch={width:w,height:h,data},out=Core.restoreDetail(patch,region,offX,offY,4,{seed:3});
 assert.ok(out.detailRestored&&out.detailRestored.pixels>0);assert.notEqual(out.data,data);
 const grad=d=>{let s=0,n=0;for(let y=10;y<h-10;y++)for(let x=10;x<w-11;x++){const k=(y*w+x)*4;s+=Math.abs(d[k+1]-d[k+5]);n++;}return s/n;};
 assert.ok(grad(out.data)>grad(data)+3,'texture restored '+grad(out.data));
 let mean=0,n=0;for(let y=8;y<h-8;y++)for(let x=8;x<w-8;x++){mean+=out.data[(y*w+x)*4+1];n++;}assert.ok(Math.abs(mean/n-126)<8,'brightness of the AI fill is kept '+mean/n);
 for(let i=0;i<w*h;i++)if(data[i*4+3]<128)assert.deepEqual([...out.data.slice(i*4,i*4+4)],[...data.slice(i*4,i*4+4)]);
 assert.deepEqual(region.data,textured(RW,RH),'source region is never modified');
 // Không phóng (AI đã ở độ nét gốc) hoặc vùng nền quá nhỏ: giữ nguyên bản vá.
 assert.equal(Core.restoreDetail(patch,region,offX,offY,1),patch);
 assert.equal(Core.restoreDetail(patch,{width:2,height:2,data:new Uint8ClampedArray(16)},0,0,4),patch);
 // Cùng hạt giống cho cùng kết quả (Tái tạo lại đổi hạt giống).
 assert.deepEqual(Core.restoreDetail(patch,region,offX,offY,4,{seed:3}).data,out.data);
});
test('materialize softens only the generated patch boundary when the AI crop is lifted',()=>{
 const {createCanvas}=require('@napi-rs/canvas'),src=createCanvas(160,160),w=20,h=20,data=new Uint8ClampedArray(w*h*4);
 src.getContext('2d').fillStyle='#808080';src.getContext('2d').fillRect(0,0,160,160);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set([40,160,60,x>=5&&x<15&&y>=5&&y<15?255:0],(y*w+x)*4);
 const plan={width:w,height:h,data,sampling:{width:40,height:40,x:10,y:10},generated:true,engine:'lama'},make=()=>createCanvas(1,1);
 const alphas=p=>{const out=Core.materialize(src,p,make),v=new Set();for(let i=3;i<out.data.length;i+=4)if(out.data[i])v.add(out.data[i]);return v;};
 const hard=alphas(plan),soft=alphas({...plan,softEdge:true});
 assert.deepEqual([...hard],[255]);assert.ok(soft.has(255));assert.ok([...soft].some(a=>a<255),'lifted AI crop gets a feathered boundary');
});
test('detail is taken from varied source cells instead of tiling one best-matching cell into stripes',()=>{
 // Chỉ một dải nền ở mép ảnh trùng màu vùng xóa (như mép đá dưới ảnh vách núi): chọn tham lam lặp một ô nhiều lần thành sọc.
 let s=9;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};const RW=240,RH=220,d=new Uint8ClampedArray(RW*RH*4);
 for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){const g=30*(r()-.5),strip=y>=RH-30&&x<60?0:10;d.set([90+g+strip,90+g+strip,85+g+strip,255],(y*RW+x)*4);}
 const region={width:RW,height:RH,data:d},w=70,h=90,data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set([90,90,85,x>=8&&x<w-8&&y>=8&&y<h-8?255:0],(y*w+x)*4);
 const st=Core.restoreDetail({width:w,height:h,data},region,85,60,4,{seed:3}).detailRestored,greedy=Core.restoreDetail({width:w,height:h,data},region,85,60,4,{seed:3,choices:1,reuse:0}).detailRestored;
 assert.equal(st.picks,greedy.picks);assert.ok(st.cells>greedy.cells,'distinct cells '+st.cells+' vs '+greedy.cells);assert.ok(st.maxReuse<greedy.maxReuse,'max reuse '+st.maxReuse+' vs '+greedy.maxReuse);
});
