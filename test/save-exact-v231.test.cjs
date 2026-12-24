/* v231 "Lưu nhanh": the lamp for people, the AI light rescue and its detail step were rewritten to save faster.
   Nothing about the picture may change: every case here is compared byte for byte with the frozen v230 code. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const dist=path.join(__dirname,'../dist/darkroom'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function frozen(name){const module={exports:{}};new Function('module','exports','require',fs.readFileSync(path.join(__dirname,'fixtures/legacy',name),'utf8'))(module,module.exports,id=>require(id.startsWith('./')?path.join(dist,id):id));return module.exports;}
const Pixels=require(dist+'/pixel-kernels.js'),Lamp=require(dist+'/person-rescue-core.js'),OldLamp=frozen('person-rescue-core-v230.js');
const Light=require(dist+'/light-recovery-core.js'),OldLight=frozen('light-recovery-core-v230.js'),Restore=require(dist+'/light-recovery-restoration.js'),OldRestore=frozen('light-recovery-restoration-v230.js');
const Scope=require(dist+'/adjust-scope-core.js');
const same=(a,b,name)=>assert.ok(Buffer.from(a.buffer).equals(Buffer.from(b.buffer)),name),copy=im=>({data:im.data.slice(),width:im.width,height:im.height});
const random=seed=>{let s=seed;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};};

// Someone in the dark in front of a bright sky, with grain, JPEG-like blocks, a lamp and a red coat.
function backlit(W,H,{noise=5,holes=false}={}){
 const d=new Uint8ClampedArray(W*H*4),n=W*H,m={width:W,height:H,foreground:new Uint8Array(n),hair:new Uint8Array(n),skin:new Uint8Array(n)},rnd=random(7),u=Math.min(W/240,H/320),cx=W*.5,cy=H*.38;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,face=((x-cx)/(30*u))**2+((y-cy)/(40*u))**2<1,cap=!face&&((x-cx)/(42*u))**2+((y-cy+12*u)/(52*u))**2<1&&y<cy+30*u,body=!face&&!cap&&y>cy+38*u&&Math.abs(x-cx)<36*u+(y-cy-38*u)*.35;
  const c=face?[34,24,20]:cap?[9,8,9]:body?(x<cx?[22,20,24]:[70,12,14]):Math.hypot(x-W*.8,y-H*.15)<9*u?[255,255,255]:[205-y/H*90,196-y/H*60,176-y/H*30],g=noise*(rnd()-.5)+((x>>3)+(y>>3)&1);
  d[i*4]=c[0]+g;d[i*4+1]=c[1]+g*.8;d[i*4+2]=c[2]+g*1.1;d[i*4+3]=holes&&(x+y*3)%97===0?0:255;
  if(face||cap||body)m.foreground[i]=255;if(cap)m.hair[i]=255;if(face)m.skin[i]=255;}
 const pts=[];for(let k=0;k<478;k++){const a=k/478*Math.PI*2,r=k%3===0?1:.55;pts.push({x:(cx+30*u*r*Math.cos(a))/W,y:(cy+40*u*r*Math.sin(a))/H,z:0});}
 return{image:{data:d,width:W,height:H},maps:m,faces:[pts]};
}
const guide=backlit(240,320),field=Lamp.measure(guide.image,guide.maps,guide.faces,null,{});
const matte={width:60,height:80,coef:[0,1,2,3].map(c=>Float32Array.from({length:4800},(_,j)=>c<3?.12*Math.sin(j*.7+c):.35+.4*Math.cos(j*.03)))};

test('the lamp for people: WebAssembly, plain JavaScript and v230 give the same bytes at every size',()=>{
 assert.ok(field,'the scene needs the lamp');assert.equal(Pixels.ready,true);
 for(const [W,H]of [[240,320],[331,217],[97,403],[1201,1603]])for(const o of [{amount:1},{amount:.6,cloth:.5},{amount:1,cloth:0,matte:true}]){
  if(W>1000&&!o.matte)continue;const {image}=backlit(W,H),f=o.matte?{...field,matte}:field,run=(C,on)=>{const im=copy(image);Pixels.enabled=on;try{im.changed=C.render(im,f,o);}finally{Pixels.enabled=true;}return im;};
  const old=run(OldLamp,true),fast=run(Lamp,true),name=W+'×'+H+' '+JSON.stringify(o);assert.ok(old.changed>W*H*.02,'the lamp does something '+name);
  same(fast.data,old.data,'fast '+name);assert.equal(fast.changed,old.changed);if(W<1000){const plain=run(Lamp,false);same(plain.data,old.data,'plain '+name);assert.equal(plain.changed,old.changed);}
 }
});

test('v234 even lamp: the rows of WebAssembly and plain JavaScript give the same photo',()=>{
 for(const [W,H]of [[240,320],[331,217]])for(const m of [null,matte]){const {image}=backlit(W,H),f=m?{...field,matte:m}:field,run=on=>{const im=copy(image);Pixels.enabled=on;try{im.changed=Lamp.render(im,f,{amount:1,even:1,warm:.3});}finally{Pixels.enabled=true;}return im;},a=run(true),b=run(false);
  assert.ok(a.changed>W*H*.02);let worst=0;for(let i=0;i<a.data.length;i++)worst=Math.max(worst,Math.abs(a.data[i]-b.data[i]));assert.ok(worst<=1,W+'×'+H+' '+worst);assert.notDeepEqual(a.data,image.data);}
});
test('the fast lamp is really used, and transparent pixels keep to the old path',()=>{
 const own=Pixels.lamp,answers=[];Pixels.lamp=(...a)=>{const out=own(...a);answers.push(!!out);return out;};
 try{Lamp.render(copy(backlit(240,320).image),field,{amount:1});assert.deepEqual(answers,[true]);const holes=backlit(240,320,{holes:true}).image,a=copy(holes),b=copy(holes);Lamp.render(a,field,{amount:1});OldLamp.render(b,field,{amount:1});same(a.data,b.data,'transparent');}
 finally{Pixels.lamp=own;}
});

// A frame with every byte level, near-black, clipped light and saturated colour, so each branch of the light step is met.
function levels(W=256,H=300){const d=new Uint8ClampedArray(W*H*4),rnd=random(3);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,z=y/H;if(z<.3){d[i]=x;d[i+1]=(x*y)&255;d[i+2]=(x+y*7)&255;}else if(z<.5){d[i]=rnd()*24;d[i+1]=rnd()*20;d[i+2]=rnd()*22;}else if(z<.8){d[i]=70+rnd()*30;d[i+1]=52+rnd()*22;d[i+2]=44+rnd()*20;}else{d[i]=235+rnd()*21;d[i+1]=232+rnd()*24;d[i+2]=225+rnd()*31;}d[i+3]=(x*y)%211===5?0:255;}return{data:d,width:W,height:H};}
const rect=(x,y,rx,ry,feather=0)=>({adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:feather});
const person={id:'p',permission:rect(.5,.55,.3,.4,.2),ev:2.4,confidence:.55,noise:.01,skinRegion:rect(.5,.6,.12,.1,.2),face:{cx:.5,cy:.6,rx:.1,ry:.08}};
const plan={version:2,stage:'light',field:{cx:.5,cy:.45,rx:.6,ry:.8,angle:0,softness:.7},people:[person],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0};
const PLANS={
 'scene only':{...plan,people:[],sceneEV:.7},'scene darker':{...plan,people:[],sceneEV:-.6},warm:{...plan,sceneEV:.7,warmth:.6},'warm scene':{...plan,people:[],sceneEV:.7,warmth:.6},
 'region light':{...plan,sceneEV:.5,material:'region',faceLight:1,skinTone:1,restoreFirst:1},smooth:{...plan,sceneEV:.4,material:'smooth'},
 full:{...plan,sceneEV:.69,brightnessEV:.7,material:'region',faceLight:1,skinTone:1,restoreFirst:1,hairLight:.6,faceKey:1,retouch:1,keyWarmth:.066,edge:1,halo:1,hairTone:1,skinEdge:1,pop:.85},
 flash:{...plan,flashEV:.8,mode:'hard',ambientEV:-.5,sceneEV:0}
};
test('AI light rescue: every kind of plan gives the v230 bytes',()=>{
 let done=0;for(const [name,p]of Object.entries(PLANS)){assert.doesNotThrow(()=>Light.validate(p),name);
  for(const extra of [{amount:1},{amount:.45,brightness:.3}]){const run=C=>{const im=copy(levels());C.setSource({fixture:name});C.apply(im,p,extra);return im;},a=run(Light),b=run(OldLight);same(a.data,b.data,name+' '+JSON.stringify(extra));const before=levels().data;done+=a.data.some((v,i)=>v!==before[i]);}}
 assert.equal(done,Object.keys(PLANS).length*2);
});

test('AI light rescue inside a drawn region gives the v230 bytes',()=>{
 for(const adjust of [{adjustRegion:'in'},{adjustRegion:'out'}]){const area=Scope.weight({...rect(.4,.4,.25,.3,.5),...adjust},256,300);for(const C of [PLANS.full,PLANS['scene only']]){const run=E=>{const im=copy(levels());E.setSource({fixture:'area'});E.apply(im,C,{amount:1,area});return im;};same(run(Light).data,run(OldLight).data,JSON.stringify(adjust));}}
});

test('the detail step keeps its bytes: whole frame, narrow frames, a region and transparent pixels',()=>{
 const o={version:2,stage:'detail',strength:1,lumaNoise:.004,chromaNoise:.002,confidence:1,preserveGrain:false,blur:0,clippingRisk:0,scope:'scene'};let moved=0;
 for(const [W,H]of [[256,300],[1,40],[40,1],[2,2],[173,91]])for(const area of [undefined,(x,y)=>x>W*.4?.7:0]){
  const src=levels(W,H),a=copy(src),b=copy(src);Restore.apply(a,o,{area});OldRestore.apply(b,o,{area});same(a.data,b.data,W+'×'+H);for(let i=0;i<a.data.length;i++)moved+=a.data[i]!==src.data[i];}
 assert.ok(moved>2000,'the detail step does something '+moved);
});

test('in the app a file reaches the phone in pieces, in order, and gives the same bytes',async()=>{
 const {writePieces,PIECE}=await import(pathToFileURL(path.join(__dirname,'../native/write-pieces.mjs')));assert.equal(PIECE%3,0,'every piece is whole base64');
 globalThis.FileReader=class{readAsDataURL(blob){blob.arrayBuffer().then(b=>{this.result='data:;base64,'+Buffer.from(b).toString('base64');this.onload();});}};
 try{for(const size of [0,1,PIECE-1,PIECE,PIECE+1,PIECE*2+77]){
  const bytes=Buffer.alloc(size);for(let i=0;i<size;i++)bytes[i]=(i*31+(i>>9))&255;let out=null,calls=0;
  const files={async writeFile(o){calls++;assert.equal(o.recursive,true);out=Buffer.from(o.data,'base64');return{uri:'file:///'+o.path};},async appendFile(o){calls++;out=Buffer.concat([out,Buffer.from(o.data,'base64')]);}};
  assert.equal(await writePieces(files,new Blob([bytes]),'a/b.jpg','CACHE'),'file:///a/b.jpg');assert.ok(out.equals(bytes),'size '+size);assert.equal(calls,Math.max(1,Math.ceil(size/PIECE)));}
 }finally{delete globalThis.FileReader;}
 assert.match(read('native/native-bridge.js'),/writePieces\(Filesystem,blob,path,Directory\.Cache\)/);
});
