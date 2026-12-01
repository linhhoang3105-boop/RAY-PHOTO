/* v134: dựng 16 lớp AI Composer nhanh hơn mà điểm ảnh không đổi.
   Mặt nạ vùng nhớ theo nội dung, làm mềm nhanh hơn, đọc vùng theo hàng, trộn bỏ qua dải không cần. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Paint=require('../dist/darkroom/region-paint-core.js'),Scope=require('../dist/darkroom/adjust-scope-core.js'),Runtime=require('../dist/darkroom/ai-composer-runtime.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js');
let seed=5;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const same=(a,b)=>Object.is(a,b)||a===0&&b===0;
// Bản làm mềm trước v134, giữ nguyên để so từng bit.
function referenceBlur(input,W,H,radius){
 if(radius<1)return input;let data=input;const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 for(let pass=0;pass<3;pass++)for(let axis=0;axis<2;axis++){
  const out=new Float32Array(data.length),outer=axis?W:H,inner=axis?H:W,span=radius*2+1,at=(a,b)=>axis?b*W+a:a*W+b;
  for(let a=0;a<outer;a++){let sum=0;for(let b=-radius;b<=radius;b++)sum+=data[at(a,clamp(b,0,inner-1))];for(let b=0;b<inner;b++){out[at(a,b)]=sum/span;sum+=data[at(a,clamp(b+radius+1,0,inner-1))]-data[at(a,clamp(b-radius,0,inner-1))];}}
  data=out;
 }return data;
}
function strokes(){const list=[];for(let k=0;k<1+Math.floor(rnd()*3);k++){const mode=['paint','lasso','erase'][Math.floor(rnd()*3)],n=mode==='lasso'?3+Math.floor(rnd()*30):1+Math.floor(rnd()*6);list.push({mode,size:.02+rnd()*.4,points:Array.from({length:n},()=>[rnd()*1.2-.1,rnd()*1.2-.1])});}return list;}

test('region masks are bit-identical to the previous blur, including copied strokes served from memory',()=>{
 for(let t=0;t<40;t++){
  const W=2+Math.floor(rnd()*260),H=2+Math.floor(rnd()*260),list=strokes(),feather=t%7===0?0:rnd();Paint.invalidate();
  const mask=Paint.raster(list,W,H,{feather}),radius=Math.round(feather*Math.min(mask.width,mask.height)*.012);
  const raw=new Float32Array(mask.width*mask.height);for(const s of list)Paint.stamp(s,raw,mask.width,mask.height);
  const expected=referenceBlur(raw,mask.width,mask.height,radius);for(let i=0;i<expected.length;i++)assert.ok(same(expected[i],mask.data[i]),'pixel '+i+' of case '+t);
  const copy=Paint.raster(JSON.parse(JSON.stringify(list)),W,H,{feather});assert.deepEqual(Array.from(copy.data),Array.from(mask.data),'a copied selection gives the same mask');
 }
});

test('the same selection copied by every render is stamped once and memory stays bounded',()=>{
 Paint.invalidate();const lasso=[{mode:'lasso',points:Array.from({length:120},(_,i)=>[.5+.3*Math.cos(i/19.1),.5+.35*Math.sin(i/19.1)])}];
 const first=Paint.raster(JSON.parse(JSON.stringify(lasso)),533,800,{feather:.45});
 for(let i=0;i<8;i++){const again=Paint.raster(JSON.parse(JSON.stringify(lasso)),533,800,{feather:.45});assert.equal(again.data,first.data,'served from memory, not re-stamped');}
 assert.ok(Paint.storedPixels<533*800*.6,'only the non-empty box of the mask is kept');
 assert.notEqual(Paint.raster(lasso,533,800,{feather:.5}).data,first.data,'another softness is its own mask');
 for(let i=0;i<60;i++)Paint.raster([{mode:'paint',size:.9,points:[[i/60,.5]]}],659,988,{feather:.3});
 assert.ok(Paint.storedPixels<=4e6,'stored masks stay within their pixel budget');
 const evicted=Paint.raster(JSON.parse(JSON.stringify(lasso)),533,800,{feather:.45});assert.deepEqual(Array.from(evicted.data),Array.from(first.data),'an evicted mask is rebuilt identically');
 Paint.invalidate();assert.equal(Paint.storedPixels,0);
});

test('row sampling and multi-region weights equal the per-pixel coverage exactly',()=>{
 Paint.invalidate();const lasso={mode:'lasso',points:[[.2,.1],[.8,.2],[.7,.9],[.15,.7]]},dot={mode:'paint',size:.3,points:[[.5,.5],[.6,.4]]},base={...Scope.defaults};
 const mask=Paint.raster([lasso],300,200,{feather:.4}),at=Paint.sampler(mask,450,330),row=new Float64Array(450*3);at.rows(10,3,row);
 for(let r=0;r<3;r++)for(let x=0;x<450;x++)assert.equal(row[r*450+x],mask.at((x+.5)/450,(10+r+.5)/330));
 for(const [x,y] of [[12.5,4],[3,7.25],[-2,5],[450,3]])assert.equal(at(x,y),mask.at((x+.5)/450,(y+.5)/330),'fractional or outside points fall back to the original sampler');
 for(const p of [
  {...base,adjustRegion:'out',adjustRegionShape:'freehand',adjustRegionStrokes:[lasso,{...dot,mode:'erase'}],adjustRegionFeather:.8},
  {...base,adjustRegion:'in',adjustRegionShape:'freehand',adjustRegionStrokes:[dot],adjustRegionStack:[{...base,adjustRegion:'out',adjustRegionShape:'freehand',adjustRegionStrokes:[lasso],adjustRegionFeather:.6},{...base,adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionX:.4,adjustRegionY:.6}]},
  {...base,adjustRegion:'in',adjustRegionShape:'freehand',adjustRegionStrokes:[]}]){
  const W=211,H=97,w=Scope.weight(p,W,H),out=new Float64Array(W*H);w.rows(0,H,out);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const masks=[p,...p.adjustRegionStack].filter(Scope.regional);let v=1;
   for(const s of masks){if(s.adjustRegionShape!=='freehand'){v*=Scope.weight({...s,adjustRegionStack:[]},W,H)(x,y);continue;}const m=Paint.hasPaint(s.adjustRegionStrokes)?Paint.raster(s.adjustRegionStrokes,W,H,{feather:s.adjustRegionFeather??.4}).at((x+.5)/W,(y+.5)/H):0;v*=Paint.hasPaint(s.adjustRegionStrokes)&&s.adjustRegion==='out'?1-m:m;}
   assert.ok(same(out[y*W+x],masks.length===1?w(x,y):v),'weight '+x+','+y);assert.ok(same(w(x,y),out[y*W+x]));}
 }
});

function canvas(W,H,fill){const data=new Uint8ClampedArray(W*H*4);fill(data);const reads=[];return{width:W,height:H,data,reads,getContext(){const c=this;return{getImageData(x,y,w,h){reads.push(y);const d=new Uint8ClampedArray(w*h*4);for(let r=0;r<h;r++)d.set(c.data.subarray(((y+r)*W+x)*4,((y+r)*W+x+w)*4),r*w*4);return{data:d,width:w,height:h};},putImageData(im,x,y){for(let r=0;r<im.height;r++)c.data.set(im.data.subarray(r*im.width*4,(r+1)*im.width*4),((y+r)*W+x)*4);},
 clearRect(x,y,w,h){for(let r=0;r<h;r++)c.data.fill(0,((y+r)*W+x)*4,((y+r)*W+x+w)*4);},
 drawImage(from,sx,sy,sw,sh,dx,dy,dw,dh){assert.ok(sw===dw&&sh===dh,'block copies are 1:1');c.copies=(c.copies||0)+1;for(let r=0;r<sh;r++)c.data.set(from.data.subarray(((sy+r)*from.width+sx)*4,((sy+r)*from.width+sx+sw)*4),((dy+r)*W+dx)*4);}};}};}
test('blending matches the per-pixel formula and skips strips that are fully inside the region',()=>{
 const W=90,H=320,p={...Scope.defaults,adjustRegion:'in',adjustRegionShape:'freehand',adjustRegionFeather:.3,adjustRegionStrokes:[{mode:'lasso',points:[[-.2,-.2],[1.2,-.2],[1.2,.45],[-.2,.45]]}]};
 for(const alpha of [false,true]){
  const fill=d=>{seed=17;for(let i=0;i<d.length;i++)d[i]=i%4===3?(alpha?(rnd()<.1?0:Math.floor(rnd()*256)):255):Math.floor(rnd()*256);};
  const before=canvas(W,H,fill),target=canvas(W,H,d=>{fill(d);for(let i=0;i<d.length;i+=4)d[i]=255-d[i];}),expected=canvas(W,H,d=>d.set(target.data));
  Scope.blendPixels(before.data,expected.data,W,H,Scope.weight(p,W,H));Scope.blendCanvas(target,before,{width:W,height:H},p);
  assert.deepEqual(Array.from(target.data),Array.from(expected.data),alpha?'transparent pixels':'opaque pixels');
  assert.ok(!target.reads.includes(0)&&!before.reads.includes(0),'the strip fully inside the region is not read or rewritten');
  assert.ok(!target.reads.includes(256)&&!before.reads.includes(256),'a strip fully outside is copied from the base as a block, not read pixel by pixel');assert.ok(target.copies>0);
 }
});

test('Composer compares its state through a read-only view instead of copying 16 layers each time',async()=>{
 const copy=x=>JSON.parse(JSON.stringify(x)),view={cx:.4,cy:.45,rx:.2,ry:.3},light={x:.2,y:.1};
 const component=(id,p)=>({id,title:id,role:'global',enabled:true,p,focus:{...view},sun:{...light},leak:{...light},reason:'r',targetIntent:{role:'global',adaptive:true,regionSource:'all',baseline:{p:copy(p),focus:{...view},sun:{...light},leak:{...light}}}});
 const core={STYLES:[{id:'auto-beauty'}],analyze:(data)=>({median:data[0]/255,recognition:'estimated',fingerprint:'x'}),
  generate:(analysis,{style,seed,count})=>Array.from({length:count},(_,i)=>({version:1,id:'plan-'+i,title:'P'+i,style,seed,basePreset:{id:'goc',name:'Gốc'},analysis:copy(analysis),components:[component('balance',{toneExposure:.1+i*.05})]})),
  scale(plan,intensity){const p=copy(plan);p.components=p.components.map(c=>({...c,enabled:intensity>0,p:{...c.p,toneExposure:c.p.toneExposure*intensity/100}}));return p;}};
 const run=async withPeek=>{
  let color={p:{temp:.1},focus:{...view},sun:{...light},leak:{...light},layers:[]},captures=0,peeks=0;const image={data:new Uint8ClampedArray([90,80,70,255])};
  const host={getSource:()=>image,readImage:()=>({data:image.data,width:1,height:1}),recognize:async()=>({maps:null,faces:[]}),presets:()=>[],capture:()=>{captures++;return copy(color);},restore:v=>{color=copy(v);},paint:(base,components)=>{color={...copy(base),layers:components.map(c=>({...copy(c),aiComposer:true}))};},record(){},busy:()=>false};
  if(withPeek)host.peek=()=>{peeks++;return color;};
  const c=Runtime.create(host,{core,recipes:Recipes});assert.equal(await c.compose('auto-beauty'),true);const start=captures;
  for(const v of [70,40,90])c.setIntensity(v);const used=captures-start,painted=copy(color);
  color.p.temp=.5;assert.equal(c.setIntensity(60),false,'an edit outside Composer is still noticed');
  return{used,peeks,painted};
 };
 const plain=await run(false),fast=await run(true);
 assert.deepEqual(fast.painted,plain.painted,'same result with or without the read-only view');
 assert.ok(fast.peeks>0&&fast.used<plain.used,'fewer full copies: '+fast.used+' < '+plain.used);
});
