'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const Core=require('../dist/darkroom/frame-ai-core.js'),Layers=require('../dist/darkroom/effect-layers.js'),Scope=require('../dist/darkroom/adjust-scope-core.js');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const image=(w,h,f)=>{const data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=f(x,y),i=(y*w+x)*4;data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=255;}return{width:w,height:h,data};};
const layer=(w,h,f,extra={})=>{const v=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)v[y*w+x]=f(x,y);return{version:Core.VERSION,model:Core.MODEL,id:'t'+Math.random(),source:{width:w,height:h},geometry:null,map:{width:w,height:h,data:Core.pack(v,w,h)},...extra};};

test('only a photo that is blurred all over asks for the whole-photo rescue',()=>{
 const blurred={need:1,confidence:.8,sigma:2.4,scope:'frame'};assert.equal(Core.wanted(blurred),true);
 assert.equal(Core.wanted({...blurred,scope:'people'}),false,'a sharp backdrop with a soft person is another job');
 assert.equal(Core.wanted({...blurred,need:.4}),false);assert.equal(Core.wanted({...blurred,confidence:.3}),false);assert.equal(Core.wanted({...blurred,sigma:1}),false,'slightly soft: left to the light refocus');
 assert.equal(Core.wanted(null),false);assert.equal(Core.wanted({}),false);
});
test('the plan keeps the picture\'s shape, stays small enough for a phone, and shrinks more the blurrier it is',()=>{
 for(const [w,h] of [[1206,811],[4032,3024],[3024,4032],[900,2400]]){const a=Core.plan(w,h,{sigma:1.5}),b=Core.plan(w,h,{sigma:6});
  assert.ok(Math.max(a.map.width,a.map.height)<=Core.MAP_SIDE);assert.ok(a.work.width*a.work.height<=Core.WORK_PIXELS*1.02);assert.ok(Math.abs(a.work.width/a.work.height-w/h)<.03*w/h);
  assert.ok(b.work.width<=a.work.width);}
 assert.equal(Core.plan(1000,800,{sigma:2}).motion,null);const shake=Core.plan(1000,800,{sigma:2,motion:.9,radius:5,angle:1,confidence:.8,need:1}).motion;assert.equal(shake.motion,.9);assert.equal(shake.radius,0,'v237: only the trail is undone; trail and defocus together left a second line along arms and fingers');
});
test('tiles cover every pixel once and blend back to the picture itself, with no seam',()=>{
 const w=500,h=300,n=w*h,chw=new Float32Array(3*n);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=.5+.35*Math.sin(x/23)*Math.cos(y/31);chw[y*w+x]=chw[n+y*w+x]=chw[2*n+y*w+x]=v;}
 const list=Core.tiles(chw,w,h),seen=new Uint8Array(n);for(const t of list)for(let y=t.y0;y<t.y1;y++)for(let x=t.x0;x<t.x1;x++)seen[y*w+x]++;assert.ok(seen.every(v=>v===1));
 const c=Core.canvasFor(chw,w,h);for(const t of list)Core.addTile(c,t,null);const back=Core.sharpened(c,w,h);let worst=0;for(let i=0;i<n;i++)worst=Math.max(worst,Math.abs(back[i]-c.plain[i]));assert.ok(worst<.02,'worst '+worst);
 const flat=Core.tiles(new Float32Array(3*n).fill(.6),w,h);assert.ok(flat.every(t=>!t.busy),'a plain wall costs no AI time');
});
test('the blur keeps brightness, at every strength',()=>{
 const w=70,h=50,p=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)p[y*w+x]=x<35?.9:.1;
 for(const s of [1,2.1,2.4,5,9]){const b=Core.blur(new Float32Array(w*h).fill(.6),w,h,s);assert.ok(b.every(v=>Math.abs(v-.6)<1e-4),'flat, σ '+s);const e=Core.blur(p,w,h,s);let sum=0;for(let x=0;x<w;x++)sum+=e[20*w+x];assert.ok(Math.abs(sum/w-.5)<.004,'mean, σ '+s+': '+sum/w);assert.ok(Math.max(...e)<=.9001&&Math.min(...e)>=.0999);}
});
test('a sharp edge laid on a blurred one: steeper, without a bright or dark line beside it',()=>{
 const w=160,h=60,n=w*h,sharp=new Float32Array(n);for(let y=0;y<h;y++)for(let x=0;x<w;x++)sharp[y*w+x]=x<80?.2:.8;
 const soft=Core.blur(sharp,w,h,4),r=Core.ratio(soft,sharp,w,h,4),linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,encode=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
 const line=[];for(let x=0;x<w;x++)line.push(encode(linear(soft[30*w+x])*2**r[30*w+x]));
 const steep=a=>Math.max(...a.slice(1).map((v,i)=>v-a[i])),before=Array.from(soft.subarray(30*w,31*w));assert.ok(steep(line)>2.2*steep(before),steep(line)+' / '+steep(before));
 assert.ok(Math.max(...line)<.83&&Math.min(...line)>.17,'halo '+Math.min(...line)+'…'+Math.max(...line));
 // Same picture twice: nothing to add.
 assert.ok(Core.ratio(soft,soft,w,h,4).every(v=>Math.abs(v)<.02));
 // Inside a face the drawing AI counts half: the face model does that part.
 const face=Core.ratio(soft,sharp,w,h,4,[{x:80,y:30,rx:20,ry:24}]),at=30*w+77;assert.ok(Math.abs(face[at]-.5*r[at])<.02*Math.abs(r[at])+1e-6);assert.equal(face[3*w+77],r[3*w+77]);
});
test('people keep all of the detail, the scene behind them half; without people the scene is the subject',()=>{
 const w=120,h=80,all=()=>new Float32Array(w*h).fill(1),mask={width:60,height:40,data:new Uint8Array(2400)};for(let y=10;y<40;y++)for(let x=20;x<40;x++)mask.data[y*60+x]=255;
 const r=Core.depth(all(),w,h,mask),at=(x,y)=>r[y*w+x];assert.equal(at(60,50),1);assert.ok(at(41,50)>.97,'the very edge of the figure is sharp');assert.equal(at(5,5),.5);assert.equal(at(100,50),.5);let last=1;for(let x=60;x<100;x++){assert.ok(at(x,50)<=last+1e-6&&last-at(x,50)<.35,'no hard step at '+x);last=at(x,50);}
 for(const none of [null,undefined,{width:3,height:3,data:[1]}])assert.ok(Core.depth(all(),w,h,none).every(v=>v===.75));
 assert.match(read('dist/darkroom/lens-blur.js'),/root\.RayLensBlur=\{apply,ready,frame,figure,/);
});
test('the map survives packing; a damaged one is refused',()=>{
 for(const [w,h] of [[37,21],[64,64],[9,8]]){const v=new Float32Array(w*h);for(let i=0;i<v.length;i++)v[i]=i%7?0:2*Math.sin(i*1.7);const back=Core.unpack(Core.pack(v,w,h),w,h);for(let i=0;i<v.length;i++)assert.ok(Math.abs(back[i]*Core.STEP-v[i])<=Core.STEP/2+1e-6);}
 const flat=Core.pack(new Float32Array(1600*1200),1600,1200);assert.ok(flat.length<21000,'a flat photo costs almost nothing');
 const good=Core.pack(new Float32Array(400).fill(.7),20,20);assert.throws(()=>Core.unpack(good.slice(0,-8),20,20));assert.throws(()=>Core.unpack(good+'AAAA',20,20));assert.throws(()=>Core.unpack('@@@@'+good.slice(4),20,20));
 const d=layer(20,20,()=>.5);assert.equal(Core.validate(d),d);
 for(const bad of [null,{...d,version:9},{...d,model:'x'},{...d,id:''},{...d,map:{...d.map,width:5000}},{...d,map:{...d.map,data:5}},{...d,geometry:{width:20,height:20,matrix:[1,0,0,1]}}])assert.throws(()=>Core.validate(bad));
});
test('painting: light changes, hue does not; amount 0 changes nothing; strips equal the whole',()=>{
 const w=64,h=48,colour=()=>[120,80,60],d=layer(w,h,x=>x<32?.5:0),a=image(w,h,colour);assert.ok(Core.render(a,d)>0);
 const at=x=>[...a.data.slice((20*w+x)*4,(20*w+x)*4+3)];assert.deepEqual(at(50),[120,80,60],'where the map is flat the photo stays byte for byte');
 const lin=v=>v/255<=.04045?v/255/12.92:((v/255+.055)/1.055)**2.4,p=at(10);for(let q=0;q<3;q++)assert.ok(Math.abs(lin(p[q])/lin([120,80,60][q])-2**.5)<.03);
 const off=image(w,h,colour);assert.equal(Core.render(off,d,{amount:0}),0);assert.deepEqual(off,image(w,h,colour));
 const strips=image(w,h,colour);for(let y=0;y<h;y+=17){const part={width:w,height:Math.min(17,h-y),data:strips.data.subarray(y*w*4,Math.min(h,y+17)*w*4)};Core.render(part,d,{frameWidth:w,frameHeight:h,y0:y});}assert.deepEqual(strips.data,a.data);
});
test('after a crop, a turn or a flip the sharpness stays on the same thing in the photo',()=>{
 const w=80,h=60,d=layer(w,h,(x,y)=>x>=50&&x<60&&y>=10&&y<20?1:0,{geometry:{width:w,height:h,matrix:[1,0,0,1,0,0]}}),lit=(now)=>{const a=image(now.width,now.height,()=>[90,90,90]);Core.render(a,d,{now});let x0=1e9,x1=-1,y0=1e9,y1=-1;for(let y=0;y<now.height;y++)for(let x=0;x<now.width;x++)if(a.data[(y*now.width+x)*4]>110){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}return[x0,y0,x1,y1];};
 assert.deepEqual(lit({width:80,height:60,matrix:[1,0,0,1,0,0]}),[50,10,59,19]);
 assert.deepEqual(lit({width:40,height:40,matrix:[1,0,0,1,-30,-5]}),[20,5,29,14],'cropped');
 assert.deepEqual(lit({width:80,height:60,matrix:[-1,0,0,1,80,0]}),[20,10,29,19],'mirrored');
 assert.deepEqual(lit({width:60,height:80,matrix:[0,1,-1,0,60,0]}),[40,50,49,59],'a quarter turn');
});
test('the layer goes on the photo itself: no pass of its own, never tied to a region, cleared with the rest',()=>{
 const d=layer(8,8,()=>.5),p={rayFrameAI:d,rayFrameAIAmount:1,exposure:0};assert.equal(Core.active(p),true);assert.equal(Core.active({...p,rayFrameAIAmount:0}),false);
 const passes=[],frame={id:'f',enabled:true,p,focus:{},sun:{},leak:{}},other={id:'c',enabled:true,p:{exposure:.2},focus:{},sun:{},leak:{}};
 const canvas=()=>({width:1,height:1,getContext:()=>({drawImage(){}})}),out=Layers.renderApplied({width:1,height:1},[frame,other],(t,s,st)=>{passes.push(st.p||st);return t;},canvas);assert.ok(out);
 const cleared=Layers.cleared({...p});assert.equal(cleared.rayFrameAI,null);assert.equal(cleared.rayFrameAIAmount,1);
 const neutral=Scope.neutral?Scope.neutral({...p}):null;if(neutral)assert.equal(neutral.rayFrameAI,null);
 const s=read('dist/darkroom/effect-layers.js');assert.match(s,/const layers=painted\(all\(\)\)/);
});
test('a step of the edit history names the maps instead of carrying megabytes of them',()=>{
 const s=read('dist/darkroom/session.js');assert.match(s,/layers:snap\.layers\?\.map\(lightLayer\)/);
 const light=Function('return '+s.match(/const lightLayer=(.*);\n/)[1])(),map='x'.repeat(5e5),big={id:'a',title:'t',p:{exposure:1,rayFrameAI:{id:'one',map:{data:map}},rayFrameAIAmount:.5}};
 assert.ok(JSON.stringify(light(big)).length<200);assert.notEqual(JSON.stringify(light(big)),JSON.stringify(light({...big,p:{...big.p,rayFrameAIAmount:.6}})),'a change of strength is still a step');
 assert.notEqual(JSON.stringify(light(big)),JSON.stringify(light({...big,p:{...big.p,rayFrameAI:{id:'two'}}})));assert.equal(big.p.rayFrameAI.map.data,map,'the layer itself is untouched');
 const plain={id:'b',p:{exposure:1,rayFaceAI:{version:2,id:'q',faces:[1]}}};assert.equal(light(plain),plain,'older layers keep the key they had');
});
test('files: the model ships with its licence, matches its checksum, stays out of the offline cache; scripts load in order',()=>{
 const dir=path.join(root,'dist/vendor/frame-ai'),model=fs.readFileSync(path.join(dir,'realesr-general-x4v3.onnx')),worker=read('dist/darkroom/frame-ai-worker.js'),sha=crypto.createHash('sha256').update(model).digest('hex');
 assert.ok(worker.includes(sha),'the worker checks this very file: '+sha);assert.ok(model.length<5.5e6);assert.match(fs.readFileSync(path.join(dir,'REALESRGAN-LICENSE.txt'),'utf8'),/BSD 3-Clause/i);
 assert.doesNotMatch(worker,/https?:\/\//,'nothing is fetched from another site');
 const sw=read('dist/sw.js');for(const f of ['frame-ai-core.js','frame-ai.js','frame-ai-worker.js','person-cutout-core.js'])assert.ok(sw.includes("'darkroom/"+f+"'"),f);assert.doesNotMatch(sw,/'vendor\/frame-ai\/realesr/);assert.ok(sw.includes('frame-ai\\/realesr-general-x4v3\\.onnx'));
 for(const file of ['dist/darkroom/index.html','source/editor/index.template.html']){const html=read(file),at=n=>html.indexOf('<script src="'+n+'"></script>');assert.ok(at('ai-composer-ui.js')<at('frame-ai-core.js')&&at('frame-ai-core.js')<at('frame-ai.js')&&at('frame-ai.js')<at('face-ai-core.js'));assert.ok(at('person-cutout-core.js')>0&&at('person-cutout-core.js')<at('compose-editor.js')&&at('cutout-core.js')>0);}
 const map=JSON.parse(read('source/module-map.json'));assert.ok(map.modules.some(m=>m.id==='frame-ai'&&m.sourceFiles.includes('dist/vendor/frame-ai/')));
});
