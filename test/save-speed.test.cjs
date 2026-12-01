/* v136: "Đang dựng bản đầy đủ…" và nhận diện nhanh hơn, điểm ảnh không đổi.
   Khung vùng chính xác, dựng riêng khung cho lớp chỉ đổi từng điểm, bỏ lượt nền trung tính khi nó trùng ảnh vào,
   ánh sáng cục bộ chỉ tính trong khung hình, công cụ đến sau vẫn nhận tiến độ nhận diện. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Tone=require('../dist/darkroom/tone-core.js'),Paint=require('../dist/darkroom/region-paint-core.js'),Scope=require('../dist/darkroom/adjust-scope-core.js'),Vision=require('../dist/darkroom/vision-hub.js');
let seed=11;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const shapes=['ellipse','rect','beam','line','curve'];
const randomShape=()=>({f:{cx:rnd()*1.4-.2,cy:rnd()*1.4-.2,rx:rnd()*.5+.01,ry:rnd()*.5+.01},feather:rnd()<.15?0:rnd(),shape:shapes[Math.floor(rnd()*5)],angle:(rnd()-.5)*360,options:{thickness:rnd()*.2,curve:(rnd()-.5)*2,fill:rnd()<.2?'outline':'solid'}});

test('shape and painted-mask boxes are exact: outside them coverage is exactly 0 (Inside) or 1 (Outside)',()=>{
 for(let t=0;t<120;t++){
  const W=20+Math.floor(rnd()*120),H=20+Math.floor(rnd()*120),s=randomShape();
  for(const mode of ['in','out']){const m=Tone.regionMask(W,H,s.f,s.feather,mode,s.shape,s.angle,s.options),b=m.inside;assert.equal(m.outside,mode==='out'?1:0);if(mode==='in')assert.deepEqual(m.bounds,b);else assert.equal(m.bounds,undefined);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(x<b.x0||x>b.x1||y<b.y0||y>b.y1)assert.equal(m(x,y),mode==='out'?1:0,s.shape+' '+mode+' '+x+','+y);}
  const strokes=[{mode:rnd()<.5?'lasso':'paint',size:.05+rnd()*.3,points:Array.from({length:4+Math.floor(rnd()*8)},()=>[rnd(),rnd()])}],mask=Paint.raster(strokes,W*2,H*2,{feather:rnd()}),at=Paint.sampler(mask,W,H),b=at.bounds;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(x<b.x0||x>b.x1||y<b.y0||y>b.y1)assert.ok(at(x,y)===0,'painted mask '+x+','+y);
 }
});

// Vòng Tone trước v136 (chỉ phơi sáng, phơi sáng cục bộ, màu và độ ấm cục bộ), để so từng giá trị.
function referenceTone(d,W,H,p,f){
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),exposure=Math.abs(p.toneExposure)>1e-5?Tone.exposureLUT(p.toneExposure):null,local=p.toneLocalEnabled!==false&&(Math.abs(p.toneLocalEV)>1e-5||Math.abs(p.toneLocalWarmth)>1e-5||Math.abs(p.toneLocalColorAmount)>1e-5);
 const weight=local?(p.toneLocalMode==='all'?()=>1:Tone.regionMask(W,H,f,p.toneLocalFeather,p.toneLocalMode,p.toneLocalShape,p.toneLocalAngle,{thickness:p.toneLocalThickness,curve:p.toneLocalCurve,fill:p.toneLocalFill})):null,warm=clamp(p.toneLocalWarmth,-1,1),opacity=clamp(p.toneLocalOpacity??1);
 const color=Tone.normalizeColor(p.toneLocalColor),amount=color?clamp(p.toneLocalColorAmount):0,lx=Tone.exposureLUT(p.toneLocalEV),channels=amount?[1,3,5].map(o=>Tone.exposureLUT(p.toneLocalEV+(parseInt(color.slice(o,o+2),16)/255-.5)*2*amount)):[lx,lx,lx];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(!d[i+3])continue;let r=d[i],g=d[i+1],b=d[i+2];
  if(exposure){r=exposure[r];g=exposure[g];b=exposure[b];}
  if(local){const a=weight(x,y)*opacity;if(a>0){let rr=channels[0][clamp(Math.round(r),0,255)],gg=channels[1][clamp(Math.round(g),0,255)],bb=channels[2][clamp(Math.round(b),0,255)];if(warm){rr=clamp(rr*(1+warm*.18),0,255);gg=clamp(gg*(1+warm*.025),0,255);bb=clamp(bb*(1-warm*.22),0,255);}r+=(rr-r)*a;g+=(gg-g)*a;b+=(bb-b)*a;}}
  d[i]=r;d[i+1]=g;d[i+2]=b;}
 return d;
}
test('local light computed only inside its shape box gives the same pixels as computing every pixel',()=>{
 for(let t=0;t<80;t++){
  const W=20+Math.floor(rnd()*90),H=20+Math.floor(rnd()*90),d=new Uint8ClampedArray(W*H*4),s=randomShape();for(let i=0;i<d.length;i++)d[i]=i%4===3?(rnd()<.05?0:255):Math.floor(rnd()*256);
  const p={toneExposure:rnd()<.5?0:(rnd()-.5)*2,toneLocalEnabled:true,toneLocalEV:(rnd()-.5)*2,toneLocalWarmth:rnd()<.5?0:rnd()-.5,toneLocalMode:['in','out','all'][t%3],toneLocalShape:s.shape,toneLocalFeather:s.feather,toneLocalAngle:s.angle,toneLocalThickness:s.options.thickness,toneLocalCurve:s.options.curve,toneLocalFill:s.options.fill,toneLocalOpacity:rnd()<.2?.5:1,toneLocalColor:'#ffcc88',toneLocalColorAmount:rnd()<.5?0:rnd()*.5};
  assert.deepEqual(Tone.applyPixels(new Uint8ClampedArray(d),W,H,p,s.f),referenceTone(new Uint8ClampedArray(d),W,H,p,s.f),'case '+t+' '+p.toneLocalMode+' '+s.shape);
 }
});

// Canvas giả: điểm ảnh RGBA, cắt/chép 1:1, đổi kích thước thì xóa.
class Canvas{
 constructor(w=0,h=0){this._w=w;this._h=h;this.data=new Uint8ClampedArray(w*h*4);this.calls=[];}
 get width(){return this._w;}set width(v){this._w=v;this.data=new Uint8ClampedArray(this._w*this._h*4);}
 get height(){return this._h;}set height(v){this._h=v;this.data=new Uint8ClampedArray(this._w*this._h*4);}
 getContext(){const c=this;return{
  getImageData(x,y,w,h){const d=new Uint8ClampedArray(w*h*4);for(let r=0;r<h;r++)d.set(c.data.subarray(((y+r)*c._w+x)*4,((y+r)*c._w+x+w)*4),r*w*4);return{data:d,width:w,height:h};},
  putImageData(im,x,y){for(let r=0;r<im.height;r++)c.data.set(im.data.subarray(r*im.width*4,(r+1)*im.width*4),((y+r)*c._w+x)*4);},
  clearRect(x,y,w,h){for(let r=0;r<h;r++)c.data.fill(0,((y+r)*c._w+x)*4,((y+r)*c._w+x+w)*4);},
  drawImage(s,sx=0,sy=0,sw=s.width,sh=s.height,dx=sx,dy=sy){if(arguments.length===3){dx=sx;dy=sy;sx=0;sy=0;}for(let r=0;r<sh;r++)c.data.set(s.data.subarray(((sy+r)*s.width+sx)*4,((sy+r)*s.width+sx+sw)*4),((dy+r)*c._w+dx)*4);}
 };}
}
test('a pointwise layer with a small region renders only its box, with exactly the full-frame result',()=>{
 const W=180,H=140,src=new Canvas(W,H);for(let i=0;i<src.data.length;i++)src.data[i]=i%4===3?255:(i*37+(i>>7))%256;
 const P={...Scope.defaults};const sizes=[];
 // Lượt dựng giả theo từng điểm: chỉ đọc màu của chính điểm đó và thông số P.
 const render=(target,input)=>{sizes.push(input.width+'x'+input.height);target.width=input.width;target.height=input.height;const k=1+(P.temp||0)+(P.toneExposure||0);for(let i=0;i<input.data.length;i++)target.data[i]=i%4===3?input.data[i]:input.data[i]*k+(P.tint||0)*40;};
 const region={adjustRegion:'in',adjustRegionShape:'freehand',adjustRegionFeather:.5,adjustRegionStrokes:[{mode:'lasso',points:[[.30,.30],[.45,.28],[.48,.50],[.32,.52]]}]};
 for(const values of [{temp:.4,tint:.2},{toneExposure:.6,toneLocalMode:'all',toneLocalEV:.3}]){
  Object.assign(P,Scope.defaults,region,values);assert.equal(Scope.pointwise(P),true);
  sizes.length=0;const full=new Canvas();Scope.renderScoped(full,src,P,render,()=>new Canvas(),null,null,false);assert.deepEqual(sizes,[W+'x'+H,W+'x'+H],'neutral base + effect over the whole photo');
  sizes.length=0;const quick=new Canvas();Scope.renderScoped(quick,src,P,render,()=>new Canvas(),null,()=>true,true);
  assert.equal(sizes.length,1);const [w,h]=sizes[0].split('x').map(Number);assert.ok(w*h<W*H*.2,'only the region box is rendered: '+sizes[0]);
  assert.deepEqual(Array.from(quick.data),Array.from(full.data),'identical pixels');assert.deepEqual([quick.width,quick.height],[W,H]);
 }
 for(const values of [{grain:.3},{film:.2},{gloss:.2},{sharp:.1},{toneLocalEV:.3,toneLocalMode:'in'},{vignette:.2}]){Object.assign(P,Scope.defaults,region,{temp:.2},values);assert.equal(Scope.pointwise(P),false,JSON.stringify(values));
  sizes.length=0;Scope.renderScoped(new Canvas(),src,P,render,()=>new Canvas(),null,()=>true,true);assert.deepEqual(sizes,[W+'x'+H],'spatial or position effects render the whole photo (no neutral pass when it equals the input)');}
 Object.assign(P,Scope.defaults,{...region,adjustRegion:'out'},{temp:.2});sizes.length=0;Scope.renderScoped(new Canvas(),src,P,render,()=>new Canvas(),null,()=>true,true);assert.deepEqual(sizes,[W+'x'+H],'an Outside region covers the frame');
});

test('a tool that joins a running recognition still receives its progress messages',async()=>{
 let release;const gate=new Promise(r=>release=r);
 const hub=Vision.createHub({run:async(image,{notify})=>{notify('Đang tách vùng da và tóc…');await gate;notify('Đang tìm các khuôn mặt…');return{maps:null,faces:[[{x:.5,y:.5}]],errors:[],reasons:[],warnings:[]};},analysisImage:async()=>({width:4,height:3}),setTimer:()=>{}});
 const photo={},early=[],late=[];const first=hub.ensure(photo,['face'],{notify:m=>early.push(m)});await new Promise(r=>setTimeout(r,0));
 const second=hub.ensure(photo,['face'],{notify:m=>late.push(m)});await new Promise(r=>setTimeout(r,0));release();await Promise.all([first,second]);
 assert.deepEqual(early,['Đang tách vùng da và tóc…','Đang tìm các khuôn mặt…']);assert.deepEqual(late,['Đang tìm các khuôn mặt…'],'the late tool hears what happens after it joined');
});
