const {test}=require('node:test'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas');
const Recognition=require('../dist/darkroom/ai-light-recovery-recognition.js');
function fixture({black=false,backgroundFace=false}={}){
 const W=200,H=160,image=createCanvas(W,H),ctx=image.getContext('2d'),im=ctx.createImageData(W,H),foreground=new Uint8Array(W*H),skin=foreground.slice(),hair=foreground.slice(),face={cx:.44,cy:.35,rx:.065,ry:.09};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=y*W+x,body=x>40&&x<145&&y>35&&y<150,head=((x/W-face.cx)/face.rx)**2+((y/H-face.cy)/face.ry)**2<1,hand=x>145&&x<165&&y>95&&y<122,t=x%7<3?-5:5;im.data.set(black?[0,0,0,255]:head?[70+t,50+t,40+t,255]:[120+t,125+t,130+t,255],k*4);foreground[k]=body||hand?255:0;skin[k]=head||hand?255:0;hair[k]=head&&y<50?255:0;}
 ctx.putImageData(im,0,0);const sourceBytes=Buffer.from(im.data),canvases=[];let closed=0,created=0,detected=0;
 const makeCanvas=()=>{const c=createCanvas(1,1),cc=c.getContext('2d'),draw=cc.drawImage.bind(cc);cc.drawImage=(...args)=>{c.crop=args.length===9?{x:args[1],y:args[2],width:args[3],height:args[4]}:{x:0,y:0,width:W,height:H};return draw(...args);};c.getContext=()=>cc;c.released={};for(const key of ['width','height']){const property=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(c),key);Object.defineProperty(c,key,{get(){return property.get.call(this);},set(value){if(value===0)this.released[key]=true;property.set.call(this,value);}});}canvases.push(c);return c;};
 const mesh=(crop,{target=face,z=.2}={})=>Array.from({length:40},(_,j)=>{const a=j/40*Math.PI*2;return{x:((target.cx+Math.cos(a)*target.rx)*W-crop.x)/crop.width,y:((target.cy+Math.sin(a)*target.ry)*H-crop.y)/crop.height,z};});
 const recognition={maps:{width:W,height:H,foreground,skin,hair},faces:[],extra:'preserved'};
 function engine(callback){return async options=>{created++;assert.deepEqual(options.kinds,['face']);return{async detect(c){detected++;return callback?callback(c,detected):{faces:[]};},async close(){closed++;}};};}
 return{W,H,image,face,recognition,makeCanvas,mesh,engine,canvases,sourceBytes,get closed(){return closed;},get created(){return created;},get detected(){return detected;},unchanged(){assert.deepEqual(Buffer.from(ctx.getImageData(0,0,W,H).data),sourceBytes);},freed(){assert.ok(canvases.length>0);assert.ok(canvases.every(c=>c.released.width&&c.released.height));}};
}
test('a real-model crop result is reprojected including depth, deduplicated and checked against original data',async()=>{
 const f=fixture(),out=await Recognition.complete(f.image,f.recognition,{makeCanvas:f.makeCanvas,createEngine:f.engine(c=>({faces:[f.mesh(c.crop)]})),maxCrops:10});
 assert.equal(out.maps,f.recognition.maps);assert.equal(out.extra,'preserved');assert.equal(out.faces.length,1);assert.equal(f.recognition.faces.length,0);assert.equal(out.recoveryDiagnostics.gammaRetries,1);assert.ok(out.recoveryDiagnostics.attempted<=10);assert.equal(f.created,1);assert.equal(f.closed,1);
 const xs=out.faces[0].map(p=>p.x),ys=out.faces[0].map(p=>p.y);assert.ok(Math.abs((Math.min(...xs)+Math.max(...xs))/2-f.face.cx)<1e-10);assert.ok(Math.abs((Math.min(...ys)+Math.max(...ys))/2-f.face.cy)<1e-10);assert.equal(out.faces[0][0].z,.2);f.unchanged();f.freed();
});
test('bounded original-resolution tiles find a confirmed small face without replacing source or masks',async()=>{
 const f=fixture(),out=await Recognition.complete(f.image,f.recognition,{makeCanvas:f.makeCanvas,createEngine:f.engine(c=>({faces:c.crop.x===0&&c.crop.y===0&&Math.abs(c.crop.width-f.W*.6)<1e-9?[f.mesh(c.crop)]:[]}))});
 assert.equal(out.faces.length,1);assert.ok(Math.abs(out.faces[0][0].z-.12)<1e-12);assert.equal(out.maps,f.recognition.maps);assert.ok(out.recoveryDiagnostics.candidateHeads>0);assert.ok(out.recoveryDiagnostics.attempted<=12);assert.equal(out.recoveryDiagnostics.gammaRetries,1);f.unchanged();f.freed();
});
test('skin or hair components only propose crops and never become invented face landmarks',async()=>{
 const f=fixture(),out=await Recognition.complete(f.image,f.recognition,{makeCanvas:f.makeCanvas,createEngine:f.engine()});assert.ok(out.recoveryDiagnostics.candidateHeads>0);assert.equal(out.faces.length,0);assert.equal(out.recoveryDiagnostics.reason,'no-confirmed-face');assert.equal(f.closed,1);f.unchanged();f.freed();
});
test('even model output is rejected on certain background or source pixels with no signal',async()=>{
 for(const black of [false,true]){const f=fixture({black}),out=await Recognition.complete(f.image,f.recognition,{makeCanvas:f.makeCanvas,createEngine:f.engine(c=>({faces:[f.mesh(c.crop,{target:black?f.face:{cx:.88,cy:.22,rx:.05,ry:.07}})]}))});assert.equal(out.faces.length,0);assert.ok(out.recoveryDiagnostics.rejected>0);f.unchanged();f.freed();}
});
test('stale jobs discard every new result and still close the one engine and release all proxies',async()=>{
 const f=fixture();let current=true;const out=await Recognition.complete(f.image,f.recognition,{makeCanvas:f.makeCanvas,isCurrent:()=>current,createEngine:f.engine(c=>{current=false;return{faces:[f.mesh(c.crop)]};})});assert.equal(out.faces,f.recognition.faces);assert.equal(out.recoveryDiagnostics.stale,true);assert.equal(f.detected,1);assert.equal(f.closed,1);f.unchanged();f.freed();
});
test('missing foreground, complete cached faces and unavailable engines use the original recognition safely',async()=>{
 const f=fixture(),known=f.mesh({x:0,y:0,width:f.W,height:f.H}),missing=await Recognition.complete(f.image,{faces:[],maps:null},{createEngine:f.engine(),makeCanvas:f.makeCanvas});assert.equal(missing.recoveryDiagnostics.reason,'missing-foreground');assert.equal(f.created,0);
 const complete=await Recognition.complete(f.image,{...f.recognition,faces:[known]},{createEngine:f.engine(),makeCanvas:f.makeCanvas,maxFaces:1});assert.equal(complete.recoveryDiagnostics.reason,'already-complete');assert.equal(complete.faces[0],known);assert.equal(f.created,0);
 const failure=await Recognition.complete(f.image,f.recognition,{createEngine:async()=>{throw Error('not installed');},makeCanvas:f.makeCanvas});assert.equal(failure.faces.length,0);assert.equal(failure.recoveryDiagnostics.reason,'engine-unavailable');f.unchanged();f.freed();
});
test('a broken local face model stops after two failures, without repeated asset retries',async()=>{
 const f=fixture(),out=await Recognition.complete(f.image,f.recognition,{makeCanvas:f.makeCanvas,createEngine:f.engine(()=>({faces:[],errors:['face']}))});assert.equal(out.faces.length,0);assert.equal(f.detected,2);assert.equal(out.recoveryDiagnostics.failures,2);assert.equal(f.closed,1);f.unchanged();f.freed();
});
