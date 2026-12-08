/* v135: ảnh ngược sáng giữa trời nắng, người đứng xa (ảnh cối xay gió của người dùng).
   Nhìn gần để tìm người nhỏ trong khung; Độc bản mở bóng tiền cảnh, giữ trời lam, không làm đồ tối thành mảng lam chói. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/darkroom/ai-composer-core.js'),{engine}=require('../dist/darkroom/beauty-runtime.js');
// v166: generate() compacts colour styles by default (see ai-composer-compact.test.cjs). These tests check every stage of
// the full builder that the compact plan is cut from, so they ask for the full layout.
{const full=Core.generate;Core.generate=(analysis,options={})=>full(analysis,{compact:false,...options});}
const component=(p,id)=>p.components.find(c=>c.id===id);
// Trời lam rực có mặt trời và quầng sáng phía trên; tiền cảnh trong bóng (hoặc có nắng); một người nhỏ mặc đồ tối ám lam.
function scene({backlit=true}={}){
 const W=160,H=200,data=new Uint8ClampedArray(W*H*4),fw=40,fh=50,foreground=new Uint8Array(fw*fh),skin=new Uint8Array(fw*fh);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=x/W,v=y/H,t=(x*7+y*3)%5-2,d=Math.hypot(u-.62,(v-.12)*1.25),person=Math.abs(u-.45)<.04&&v>.58&&v<.82,face=Math.abs(u-.45)<.018&&v>.58&&v<.62;
  let c;if(v<.42)c=d<.07?[255,255,255]:d<.14?[205,225,248]:[96+v*60,160+v*40,225];else c=backlit?(u>.7&&v>.7?[8,42,26]:[60+((x>>3)&1)*20,70+((y>>3)&1)*15,58]):[150,150,90];
  if(person)c=[4,8,26];if(face)c=[78,60,62];
  data.set([...c.map(n=>Math.max(0,Math.min(255,Math.round(n+t)))),255],(y*W+x)*4);
 }
 for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){const u=(x+.5)/fw,v=(y+.5)/fh;foreground[y*fw+x]=Math.abs(u-.45)<.04&&v>.58&&v<.82?255:0;skin[y*fw+x]=Math.abs(u-.45)<.018&&v>.58&&v<.62?255:0;}
 return Core.analyze(data,W,H,{maps:{width:fw,height:fh,foreground,skin},faces:[[{x:.432,y:.58},{x:.468,y:.58},{x:.468,y:.62},{x:.432,y:.62}]]});
}
const look=p=>p.title.split(' · ')[1];
const hue=hex=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;return(mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4)*60;};

test('a backlit sunny scene opens its shadowed foreground with RAY Fill, outside the sky, the sun glow and the person',()=>{
 const back=Core.generate(scene(),{style:'signature',seed:7}),front=Core.generate(scene({backlit:false}),{style:'signature',seed:7});
 for(const p of front)assert.equal(component(p,'backlight-fill'),undefined,'no fill when the foreground is in sun');
 for(const p of back){
  const fill=component(p,'backlight-fill');assert.ok(fill,'fill layer in '+p.title);
  assert.ok(fill.p.fill>.15&&fill.p.fill<=.58,'RAY Fill does the lifting');assert.ok(!(fill.p.toneShadows>.12)&&!(fill.p.toneBlacks>0)&&!(fill.p.sat>0),'no strong luminance-only lift, no lifted blacks, no extra saturation');
  assert.equal(fill.p.adjustRegion,'out','everything except the sky');assert.equal(fill.p.adjustRegionShape,'freehand');
  assert.equal(fill.p.adjustRegionStack.length,2,'the sun glow and the person are left out');assert.ok(fill.p.adjustRegionStack.every(s=>s.adjustRegion==='out'));
  const ids=p.components.map(c=>c.id);assert.ok(ids.indexOf('backlight-fill')<ids.indexOf('sculpt-burn'),'before dodge and burn');
  assert.ok(component(p,'subject').p.temp>=-.01,'a person in blue shade is not cooled further when lifted');
 }
 const burns=l=>Object.fromEntries(l.map(p=>[look(p),component(p,'sculpt-burn').p.toneLocalEV]));const b=burns(back),f=burns(front);let compared=0;
 for(const name of Object.keys(b))if(name in f){compared++;assert.ok(Math.abs(b[name])<Math.abs(f[name]),'edge burn is softened in a backlit photo: '+name);}
 assert.ok(compared>0);
});

test('a vivid clear blue sky keeps its blue: looks only lean it, they do not repaint it peach or violet',()=>{
 const a=scene(),plans=Core.generate(a,{style:'signature',seed:7});
 for(const p of plans){const sky=component(p,'palette-sky');if(!sky)continue;const h=hue(sky.p.toneLocalColor);assert.ok(h>165&&h<262,p.title+' sky light hue '+h.toFixed(0));}
 // Trời ít màu (u ám) giữ cách phối cũ: phần này chỉ áp cho trời trong xanh rực.
 for(const style of ['golden-hour','creative'])for(const p of Core.generate(a,{style,seed:3})){const sky=component(p,'palette-sky');if(sky){const h=hue(sky.p.toneLocalColor);assert.ok(h>165&&h<262,style+' '+h.toFixed(0));}}
});

// Engine thật với mô hình giả: ảnh cả khung không thấy ai; người đứng xa chỉ hiện ra khi nhìn gần.
class Surface{constructor(w,h){this.width=w;this.height=h;}getContext(){const s=this;return{drawImage(img,sx,sy,sw,sh){s.src={x:sx/img.width,y:sy/img.height,w:sw/img.width,h:sh/img.height};}};}}
const PERSON={x0:.43,x1:.47,y0:.55,y1:.80};
function fakeApi(events,{fullFace=false}={}){
 const active=new Set(),inside=(src,b)=>b.x0>=src.x&&b.x1<=src.x+src.w&&b.y0>=src.y&&b.y1<=src.y+src.h;
 const make=kind=>{assert.equal(active.size,0,'one model at a time');active.add(kind);events.push('open:'+kind);return{close(){active.delete(kind);events.push('close:'+kind);},
  detect(c){
   if(kind==='face'){if(!c.src)return{faceLandmarks:fullFace?[[{x:.45,y:.57},{x:.45,y:.58}]]:[]};events.push('face-crop');return{faceLandmarks:[[{x:.5,y:.12},{x:.5,y:.14}]]};}
   events.push('pose-tile');if(!c.src||!inside(c.src,PERSON))return{landmarks:[],close(){}};
   const s=c.src,pts=Array.from({length:33},(_,i)=>({x:(PERSON.x0+(PERSON.x1-PERSON.x0)*(i%3)/2-s.x)/s.w,y:(PERSON.y0+(PERSON.y1-PERSON.y0)*Math.floor(i/3)/10-s.y)/s.h,visibility:.9}));
   return{landmarks:[pts],close(){}};
  },
  segment(c){
   const w=c.src?20:10,h=c.src?20:14,n=w*h,v=Array.from({length:6},()=>new Float32Array(n));
   for(let i=0;i<n;i++){const u=(i%w+.5)/w,t=(Math.floor(i/w)+.5)/h,person=c.src&&Math.abs(u-.5)<.2&&t>.1&&t<.9;if(person){v[t<.2?3:4][i]=1;}else v[0][i]=1;}
   if(c.src)events.push('segment-crop');return{confidenceMasks:v.map(a=>({width:w,height:h,getAsFloat32Array:()=>a})),close(){}};
  },getLabels(){return[];}};};
 return{FilesetResolver:{forVisionTasks:async()=>({})},ImageSegmenter:{createFromOptions:async()=>make('segment')},FaceLandmarker:{createFromOptions:async()=>make('face')},PoseLandmarker:{createFromOptions:async()=>make('pose')}};
}
const assets={roots:['x'],segment:'data:application/octet-stream,segment',face:'data:application/octet-stream,face',pose:'data:application/octet-stream,pose',kinds:['segment','face']};

test('recognition looks closer at a distant person: pose on zoomed tiles, then person map and face on a crop, placed back in the photo',async()=>{
 const previous=globalThis.OffscreenCanvas;globalThis.OffscreenCanvas=Surface;
 try{
  const events=[],photo={width:1000,height:1400},out=await (await engine({...assets,zoom:true},async()=>fakeApi(events))).detect(photo,()=>{});
  assert.equal(out.faces.length,1,'the distant face is found');const nose=out.faces[0][1];
  assert.ok(Math.abs(nose.x-.45)<.03&&nose.y>PERSON.y0-.08&&nose.y<PERSON.y0+.08,'face placed back at the person: '+nose.x.toFixed(3)+','+nose.y.toFixed(3));
  const m=out.maps,at=(u,v)=>m.foreground[Math.floor(v*m.height)*m.width+Math.floor(u*m.width)];
  assert.ok(at(.45,.7)>127,'person map pasted at the person');assert.equal(at(.1,.2),0);assert.equal(at(.8,.9),0);
  assert.equal(events.filter(e=>e==='pose-tile').length,4,'four zoomed tiles');assert.equal(events.filter(e=>e==='segment-crop').length,1,'two tiles saw the same person: one crop');assert.equal(events.filter(e=>e==='face-crop').length,1);
  assert.deepEqual(events.filter(e=>e.startsWith('open:')),['open:segment','open:face','open:pose','open:segment','open:face'],'models still open one at a time');
  const off=[],plain=await (await engine({...assets},async()=>fakeApi(off))).detect(photo,()=>{});assert.equal(plain.faces.length,0,'without the option nothing changes');assert.ok(!off.includes('pose-tile'));
  const seen=[],found=await (await engine({...assets,zoom:true},async()=>fakeApi(seen,{fullFace:true}))).detect(photo,()=>{});assert.equal(found.faces.length,1);assert.ok(!seen.includes('pose-tile'),'no zoom when the whole photo already shows a face');
 }finally{if(previous===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=previous;}
});
