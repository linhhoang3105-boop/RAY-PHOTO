/* v138: ảnh sửa bằng AI Composer bị viền sáng quanh người (ảnh vách núi của người dùng).
   Ba nguồn: khử sương chỉ ở hậu cảnh vẫn ước lượng sương cả từ người tối; vùng màu cảnh chừa một khe quanh người
   trên lưới 112 px; đường bao người dựng thô (lưới 128 px) phình ra nền, cộng lớp đánh tối ép mép mềm ≥ 0,6. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Clarity=require('../dist/darkroom/clarity-core.js'),Regions=require('../dist/darkroom/ai-composer-regions.js'),Core=require('../dist/darkroom/ai-composer-core.js'),Paint=require('../dist/darkroom/region-paint-core.js');
// v166: generate() compacts colour styles by default (see ai-composer-compact.test.cjs). These tests check every stage of
// the full builder that the compact plan is cut from, so they ask for the full layout.
{const full=Core.generate;Core.generate=(analysis,options={})=>full(analysis,{compact:false,...options});}
const PERSON={x0:.42,x1:.58,y0:.30,y1:.95};
const inPerson=(u,v)=>u>PERSON.x0&&u<PERSON.x1&&v>PERSON.y0&&v<PERSON.y1;
// Nền núi sương (sáng, ít tương phản, có vân) và một người mặc đồ tối ở giữa.
function hazy(W=240,H=200){const d=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const u=x/W,v=y/H,i=(y*W+x)*4,t=((x*7+y*13)%9)-4;const c=inPerson(u,v)?[38,30,28]:v<.18?[200,205,212]:[120+t*2,140+t*2,138+t*2];d.set([c[0],c[1],c[2],255],i);}return{d,W,H};}
const lum=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
function ring(d,W,H,from,to){let s=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const u=(x+.5)/W,v=(y+.5)/H;if(inPerson(u,v)||v<.3)continue;const dx=Math.max(PERSON.x0-u,0,u-PERSON.x1)*W,dy=Math.max(PERSON.y0-v,0,v-PERSON.y1)*H,dist=Math.hypot(dx,dy);if(dist>=from&&dist<to){s+=lum(d,(y*W+x)*4);n++;}}return s/n;}

test('dehaze limited to the background estimates haze from the background, so no hazy rim stays around a dark person',()=>{
 const {d,W,H}=hazy(),area=(x,y)=>inPerson((x+.5)/W,(y+.5)/H)?0:1;
 const run=opt=>{const image={width:W,height:H,data:new Uint8ClampedArray(d)};Clarity.apply(image,{dehaze:.6,...opt});return image.data;};
 const plain=run({}),scoped=run({area});
 const rim=x=>ring(x,W,H,1,8)-ring(x,W,H,18,40);
 assert.ok(rim(plain)>1.5,'the whole-image estimate leaves a lighter (less dehazed) band next to the dark person: '+rim(plain).toFixed(2));
 assert.ok(Math.abs(rim(scoped))<rim(plain)*.45,'background-only estimate: '+rim(scoped).toFixed(2)+' vs '+rim(plain).toFixed(2));
 assert.ok(ring(scoped,W,H,18,40)<ring(d,W,H,18,40)-3,'the background is still dehazed');
 const none=run({area:null});assert.deepEqual(Array.from(none),Array.from(plain),'without an area nothing changes');
});

test('scene colour regions reach the person edge; the person outline itself does not spill onto the background',()=>{
 const W=240,H=200,{d}=hazy(W,H),fgData=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)fgData[y*W+x]=inPerson((x+.5)/W,(y+.5)/H)?255:0;
 const a=Core.analyze(d,W,H,{maps:{width:W,height:H,foreground:fgData}}),person=a.region;assert.equal(person.source,'ai');assert.equal(person.p.adjustRegionFeather,.24);
 const mask=Paint.raster(person.p.adjustRegionStrokes,W,H,{feather:person.p.adjustRegionFeather}),at=(u,v)=>mask.at(u,v);
 for(const v of [.5,.7])for(const side of [-1,1]){const edge=side<0?PERSON.x0:PERSON.x1;assert.ok(at(edge+side*4/W,v)<.15,'4 px outside the person: '+at(edge+side*4/W,v).toFixed(2));assert.ok(at(edge-side*4/W,v)>.85,'4 px inside the person');}
 const land=a.palette?.land||a.palette?.terrain||a.palette?.vegetation;assert.ok(land,'a scene region exists');
 const shape=Paint.raster(land.p.adjustRegionStrokes,W,H,{feather:0});
 for(const v of [.5,.7])for(const side of [-1,1]){const edge=side<0?PERSON.x0:PERSON.x1;assert.ok(shape.at(edge+side*3/W,v)>.9,'the scene region covers the background right next to the person');}
 assert.ok(land.p.adjustRegionStack?.some(s=>s.adjustRegion==='out'),'the person is still taken out of the scene grade');
});

test('the edge burn of Độc bản follows the person edge instead of a forced wide feather',()=>{
 const W=240,H=200,{d}=hazy(W,H),fgData=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)fgData[y*W+x]=inPerson((x+.5)/W,(y+.5)/H)?255:0;
 const a=Core.analyze(d,W,H,{maps:{width:W,height:H,foreground:fgData}});
 for(const plan of Core.generate(a,{style:'signature',seed:5})){const burn=plan.components.find(c=>c.id==='sculpt-burn');assert.equal(burn.p.adjustRegion,'out');assert.equal(burn.p.adjustRegionFeather,a.region.p.adjustRegionFeather);}
});
