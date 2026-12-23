const test=require('node:test'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),path=require('node:path');
const D='../dist/darkroom/',Pixels=require(D+'pixel-kernels.js'),Texture=require(D+'film-texture.js'),Clarity=require(D+'clarity-core.js'),Looks=require(D+'ray-film-looks.js'),Restore=require(D+'light-recovery-restoration.js'),Hold=require(D+'pixel-hold.js');
// A photo with sky, dark clothes, clipped lamps, texture and sensor noise.
function photo(W,H,clear=false){let s=7;const rnd=()=>(s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0,(s>>>0)/4294967296),d=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,n=(rnd()-.5)*22,lamp=Math.hypot(x-W*.7,y-H*.3)<W*.05,coat=x>W*.3&&x<W*.5&&y>H*.4,wave=26*Math.sin(x*.35)*Math.cos(y*.21),v=lamp?255:coat?18:90+90*(1-y/H)+wave;d[i]=v+n;d[i+1]=v*.95+n*.8;d[i+2]=v*(coat?1.1:.85)+n;d[i+3]=clear&&(x+y)%37===0?0:255;}return{data:d,width:W,height:H};}
const twin=(im,run)=>{const one=on=>{const c={data:im.data.slice(),width:im.width,height:im.height};Pixels.enabled=on;try{run(c);}finally{Pixels.enabled=true;}return c.data;};return[one(true),one(false)];};
const SIZES=[[331,217],[64,300],[517,40]],LARGE=[1640,1230];

test('WebAssembly and JavaScript give the same bytes: film grain, detail, colour table and noise',t=>{
 assert.equal(Pixels.ready,true,'this Node runs the kernels');
 for(const [W,H]of SIZES){const im=photo(W,H);
  for(const [name,run]of Object.entries({
   detail:c=>Clarity.apply(c,{detail:.6,unit:Math.max(W,H)/1200}),
   'soft detail':c=>Clarity.apply(c,{detail:-.4,unit:1}),
   'colour table':c=>Looks.apply(c,{look:'nangpho',strength:.8}),
   noise:c=>Restore.apply(c,{version:2,stage:'noise',strength:1,lumaNoise:.03,chromaNoise:.02,confidence:1,preserveGrain:false,blur:0,clippingRisk:0,scope:'scene'})})){
   const [fast,plain]=twin(im,run);assert.ok(Buffer.from(fast.buffer).equals(Buffer.from(plain.buffer)),name+' '+W+'×'+H);}}
 // Small pictures keep a drawn grain plane instead; the kernel is for the large ones that are saved.
 const large=photo(...LARGE);for(const o of [{amount:.7,seed:5},{amount:1,unit:3,seed:9}]){const [fast,plain]=twin(large,c=>Texture.apply(c,o));assert.ok(Buffer.from(fast.buffer).equals(Buffer.from(plain.buffer)),'film grain '+JSON.stringify(o));}
});

test('the kernels really do the work, and step aside for transparent pixels',()=>{
 const im=photo(...LARGE);for(const [kernel,run]of [['grain',c=>Texture.apply(c,{amount:.7,seed:5})],['detail',c=>Clarity.apply(c,{detail:.6,unit:1})],['look',c=>Looks.apply(c,{look:'nangpho',strength:1})]]){
  const own=Pixels[kernel],answers=[];Pixels[kernel]=(...a)=>{const out=own(...a);answers.push(out);return out;};try{run({data:im.data.slice(),width:im.width,height:im.height});}finally{Pixels[kernel]=own;}assert.ok(answers.includes(true),kernel+' ran');}
 const holes=photo(...LARGE,true),[a,b]=twin(holes,c=>Texture.apply(c,{amount:.7,seed:5}));assert.ok(Buffer.from(a.buffer).equals(Buffer.from(b.buffer)));for(let i=3;i<a.length;i+=4)assert.equal(a[i],holes.data[i]);
});

test('the shipped kernel file is the one built from source/pixel-kernels',()=>{
 execFileSync(process.execPath,[path.join(__dirname,'../scripts/build-pixel-kernels.mjs'),'--check'],{stdio:'pipe'});
});

test('while saving, a step gets the picture the step before it wrote; anything drawn in between reads the canvas again',()=>{
 let reads=0;
 class Canvas{set width(v){this.w=v;}get width(){return this.w;}set height(v){this.h=v;}get height(){return this.h;}}
 class Context{constructor(c){this.canvas=c;this.globalAlpha=1;this.globalCompositeOperation='source-over';}getImageData(x,y,w,h){reads++;return{data:new Uint8ClampedArray(w*h*4).fill(255),width:w,height:h};}putImageData(){}drawImage(){}fillRect(){}clip(){}}
 for(const name of ['clearRect','strokeRect','fill','stroke','fillText','strokeText','reset','setTransform','transform','translate','scale','rotate'])Context.prototype[name]=()=>{};
 const make=()=>{const c=new Canvas();c.width=1200;c.height=1000;return new Context(c);},plain=Context.prototype.getImageData;
 Hold.during(()=>{
  const ctx=make(),first=ctx.getImageData(0,0,1200,1000);assert.equal(reads,1);ctx.putImageData(first,0,0);assert.equal(ctx.getImageData(0,0,1200,1000),first,'handed on');assert.equal(reads,1);
  ctx.getImageData(0,0,1200,1000);assert.equal(reads,2,'only once');
  ctx.putImageData(first,0,0);ctx.fillRect(0,0,1,1);ctx.getImageData(0,0,1200,1000);assert.equal(reads,3,'a drawing in between');
  ctx.putImageData(first,0,0);ctx.getImageData(0,0,10,10);assert.equal(reads,4,'a part of the picture');
  const clear={data:first.data.slice(),width:1200,height:1000};clear.data[7]=0;const other=make();other.putImageData(clear,0,0);other.getImageData(0,0,1200,1000);assert.equal(reads,5,'transparent pixels go through the canvas');
 },{Context,Canvas});
 assert.equal(Context.prototype.getImageData,plain,'the canvas is as it was afterwards');assert.throws(()=>Hold.during(()=>{throw Error('x');},{Context,Canvas}));assert.equal(Context.prototype.getImageData,plain);
});
