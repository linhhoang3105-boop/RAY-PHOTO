/* v256 "AI lưu nhẹ": every step that uses AI (light rescue, hair, rosy skin, makeup, added people) asked for hundreds of MB
   while the photo was being saved, and an iPhone closes such a page without a word. The steps were rewritten to reuse
   their planes; nothing about the picture may change, so each one is compared byte for byte with the frozen v255 code. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),dist=path.join(root,'dist/darkroom'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
function frozen(name){const module={exports:{}};new Function('module','exports','require',read('test/fixtures/legacy/'+name+'-v255.js'))(module,module.exports,id=>{const old=path.join(__dirname,'fixtures/legacy',id.replace(/^\.\/(.*)\.js$/,'$1-v255.js'));return fs.existsSync(old)?frozen(id.slice(2,-3)):require(path.join(dist,id));});return module.exports;}
const same=(a,b,name)=>assert.ok(Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength)),name);
const random=seed=>{let s=seed;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};};

// One or two heads with long strands, a face, and grain, on a patterned background.
function heads(W,H,faces){
 const d=new Uint8ClampedArray(W*H*4),w=W>>1,h=H>>1,m={width:w,height:h,hair:new Uint8Array(w*h),skin:new Uint8Array(w*h),foreground:new Uint8Array(w*h),hairOwners:faces.length>1?new Uint8Array(w*h):undefined},rnd=random(5);
 const at=(x,y)=>{for(let f=0;f<faces.length;f++){const g=faces[f],ex=(x/W-g.cx)/(.5*g.w),ey=(y/H-g.cy)/(.5*g.h),r=Math.hypot(ex,ey);if(r<1)return[1,f];if(r<1.7&&ey<.2||Math.abs(ex)<1.6&&ey>-.3&&ey<5)return[2,f];}return[0,0];};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,[kind]=at(x+.5,y+.5),g=5*(rnd()-.5),s=.6+.4*Math.cos((x+4*Math.sin(y/23))*1.3),c=kind===1?[222,180,160]:kind===2?[104*s,68*s,44*s]:[150+30*Math.sin(x/9),160,140+20*Math.sin(y/13)];d[i]=c[0]+g;d[i+1]=c[1]+g;d[i+2]=c[2]+g;d[i+3]=255;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,[kind,f]=at(x*2+1,y*2+1);if(kind===2){m.hair[k]=255;if(m.hairOwners)m.hairOwners[k]=f+1;}if(kind===1)m.skin[k]=255;if(kind)m.foreground[k]=255;}
 return{d,W,H,m,faces};
}
const ONE=[{cx:.5,cy:.22,w:.3,h:.2}],TWO=[{cx:.28,cy:.25,w:.2,h:.2},{cx:.72,cy:.3,w:.2,h:.2}];

test('waves, curls, hippy curls and straightening keep the v255 pixels',()=>{
 const New=require(dist+'/hair-style-core.js'),Old=frozen('hair-style-core');
 for(const [W,H,faces]of [[260,380,ONE],[341,263,TWO]])for(const o of [{curl:.6,kind:'song'},{curl:.9,kind:'lon',size:.8},{curl:.6,kind:'hippy',size:.3},{curl:-.7},{curl:.5,kind:'song',from:.3,to:.8,size:.1}]){
  const s=heads(W,H,faces),people=()=>s.faces.map((g,i)=>({g,owner:s.m.hairOwners?i+1:0,size:.5,from:0,to:1,...o})),a=s.d.slice(),b=s.d.slice(),name=W+'×'+H+' '+JSON.stringify(o);
  New.apply(a,W,H,s.m,people());Old.apply(b,W,H,s.m,people());same(a,b,name);assert.notDeepEqual(a,s.d,'something was done: '+name);
 }
});
test('lifted hair keeps the v255 pixels',()=>{
 const New=require(dist+'/hair-volume-core.js'),Old=frozen('hair-volume-core');
 for(const [W,H,faces]of [[260,380,ONE],[341,263,TWO]])for(const amount of [.3,1]){const s=heads(W,H,faces),people=()=>s.faces.map((g,i)=>({g,owner:s.m.hairOwners?i+1:0,amount})),a=s.d.slice(),b=s.d.slice();
  New.apply(a,W,H,s.m,people());Old.apply(b,W,H,s.m,people());same(a,b,W+'×'+H+' '+amount);assert.notDeepEqual(a,s.d);}
});
test('rosy skin and the skin tone step keep the v255 pixels',()=>{
 const New=require(dist+'/rosy-skin-core.js'),Old=frozen('rosy-skin-core'),s=heads(260,380,ONE),g=ONE[0],pts=Array.from({length:478},(_,k)=>({x:g.cx+.5*g.w*Math.cos(k),y:g.cy+.5*g.h*Math.sin(k)})),im=d=>({data:d,width:s.W,height:s.H});
 const plan=New.measure(im(s.d),s.m,[pts]);assert.ok(plan);for(const amount of [.35,1]){const a=im(s.d.slice()),b=im(s.d.slice()),n=New.render(a,plan,{amount});assert.ok(n>500);assert.equal(Old.render(b,plan,{amount}),n);same(a.data,b.data,'rosy '+amount);}
 const Skin=require(dist+'/skin-tone-core.js'),Before=frozen('skin-tone-core'),rnd=random(11);
 for(let k=0;k<4000;k++){const c=[rnd(),rnd(),rnd()],L=rnd(),q=rnd()*2-1,w=rnd();assert.deepEqual(Skin.decide(L,c[0]*.2-.05,c[1]*.2-.05,q),Before.decide(L,c[0]*.2-.05,c[1]*.2-.05,q));assert.deepEqual(Skin.shade(...c,w,q),Before.shade(...c,w,q));const out=[0,0,0];Skin.shadeTo(out,...c,w,q);assert.deepEqual(out,[...Before.shade(...c,w,q)]);}
});
test('people added to a photo keep the v255 pixels',()=>{
 const New=require(dist+'/people-harmony.js'),Old=frozen('people-harmony'),p={pivot:.45,contrast:1.12,shift:.03,fill:.05,lift:.02,sat:.92,da:.004,db:-.006,grain:2.2},s=heads(200,260,ONE),a=s.d.slice(),b=s.d.slice();
 New.apply(a,200,260,p,{seed:9});Old.apply(b,200,260,p,{seed:9});same(a,b,'people');assert.notDeepEqual(a,s.d);
});

/* ---- Makeup lab ---- */
const lab=read('source/makeup-lab/lab.js');
const cut=(from,to)=>{const i=lab.indexOf(from),j=lab.indexOf(to,i);assert.ok(i>=0&&j>i,from);return lab.slice(i,j);};
test('the makeup blurs share their planes and give the plain answer',()=>{
 const h={Math,Float32Array,Float64Array,Uint8ClampedArray};vm.createContext(h);
 vm.runInContext(cut('function boxBlurRGBA(','// Returns a new canvas')+cut('let BOX_TEMP=null;','function v41AgePaintPaths(')+cut('function skinFinishBlur(','function skinFinishLight(')+';this.api={boxBlurRGBA,v41AgeBoxBlur,skinFinishBlur,boxOver,temp:()=>BOX_TEMP};',h);
 // the same moving sums, each pass into planes of its own (the v255 way)
 const plain=(a,w,h,radius)=>{const r=Math.max(1,Math.round(radius)),t=new Float32Array(a.length),o=new Float32Array(a.length);
  for(let y=0;y<h;y++){let sum=0,n=0;for(let x=0;x<w;x++){if(!x)for(let k=0;k<=Math.min(w-1,r);k++){sum+=a[y*w+k];n++;}else{if(x-r-1>=0){sum-=a[y*w+x-r-1];n--;}if(x+r<w){sum+=a[y*w+x+r];n++;}}t[y*w+x]=sum/n;}}
  for(let x=0;x<w;x++){let sum=0,n=0;for(let y=0;y<h;y++){if(!y)for(let k=0;k<=Math.min(h-1,r);k++){sum+=t[k*w+x];n++;}else{if(y-r-1>=0){sum-=t[(y-r-1)*w+x];n--;}if(y+r<h){sum+=t[(y+r)*w+x];n++;}}o[y*w+x]=sum/n;}}return o;};
 const rnd=random(3);for(const [w,hh,r]of [[90,60,4],[33,71,40],[120,40,1]]){const a=Float32Array.from({length:w*hh},()=>rnd()*255),keep=a.slice(),want=plain(a,w,hh,r);
  same(h.api.v41AgeBoxBlur(a,w,hh,r),want,'age '+w);same(h.api.skinFinishBlur(a,w,hh,r),want,'finish '+w);same(a,keep,'the plane that was read is left alone');same(h.api.boxOver(h.api.skinFinishBlur(a,w,hh,r),w,hh,r),plain(want,w,hh,r),'twice '+w);
  const px=Uint8ClampedArray.from({length:w*hh*4},()=>rnd()*256),sigma=r*.8+.3,q=Math.max(1,Math.round(Math.sqrt(sigma*sigma+.25)-.5)),three=v=>plain(plain(plain(v,w,hh,q),w,hh,q),w,hh,q),A=new Float32Array(w*hh),C=[0,1,2].map(()=>new Float32Array(w*hh));
  for(let i=0;i<w*hh;i++){const al=px[i*4+3]/255;A[i]=al;for(let c=0;c<3;c++)C[c][i]=px[i*4+c]*al;}const Ab=three(A),Cb=C.map(three),out=new Uint8ClampedArray(px.length);for(let i=0;i<w*hh;i++){out[i*4+3]=Math.round(Ab[i]*255);for(let c=0;c<3;c++)out[i*4+c]=Ab[i]>.002?Math.round(Cb[c][i]/Ab[i]):px[i*4+c];}
  same(h.api.boxBlurRGBA(px,w,hh,sigma),out,'picture '+w);}
 const held=h.api.temp();h.api.skinFinishBlur(new Float32Array(100),10,10,2);assert.equal(h.api.temp(),held,'one plane is used again');
});
test('the canvases of a makeup layer go as soon as it is drawn; kept ones and the prepared skin stay',()=>{
 const h={document:{createElement:()=>({width:0,height:0})},RENDER_BASE:null};vm.createContext(h);vm.runInContext(cut('const RENDER_TEMP=','// V5.91 THE PHOTO')+';this.api={newCanvas,releaseRenderCanvases,keepCanvas,RENDER_TEMP};',h);
 const {newCanvas,releaseRenderCanvases,keepCanvas,RENDER_TEMP}=h.api;RENDER_TEMP.depth=1;const before=newCanvas(10,10),mark=RENDER_TEMP.list.length,tile=newCanvas(20,20),kept=keepCanvas(newCanvas(30,30)),base=newCanvas(40,40);h.RENDER_BASE={c:base};
 releaseRenderCanvases(mark);assert.deepEqual([before.width,tile.width,kept.width,base.width],[10,0,30,40]);h.RENDER_BASE=null;releaseRenderCanvases();assert.deepEqual([before.width,kept.width,base.width],[0,30,0]);assert.equal(RENDER_TEMP.list.length,0);
 assert.match(lab,/const run=\(tab,fn\)=>\{const held=RENDER_TEMP\.list\.length;.*releaseRenderCanvases\(held\)/);
});

/* ---- Khóa của cảnh báo cháy sáng, tệp có dấu AI ---- */
test('the over-bright watch names the makeup document instead of writing its masks out',()=>{
 for(const file of ['source/exposure-guard/guard.js','dist/darkroom/exposure-guard.js']){
  const src=read(file),i=src.indexOf(' function keyNow('),line=src.slice(i,src.indexOf('\n',i)),mask=new Uint8Array(300000).fill(7),snap={p:{},beauty:{people:[],ready:{}},makeupLab:{segmentation:{face:mask},id:1},removal:{autoMasks:[{data:mask}]},compose:{subjectMask:{data:mask}},burn:{amount:.4}};
  const name=api=>({signature:v=>api+JSON.stringify(v.id??0)}),root={RaySession:{snapshot:()=>({...snap})},RayMakeupLab:name('m'),RayRemove:name('r'),RayCompose:name('c')},h={root,steps:()=>[],light:p=>p,Layers:{capture:()=>[]}};vm.createContext(h);vm.runInContext(line+';this.key=keyNow;',h);
  const key=h.key();assert.ok(key.length<400,file+' '+key.length);snap.makeupLab={...snap.makeupLab,id:2};const next=h.key();assert.notEqual(next,key,'another makeup is another key');snap.burn={amount:.5};assert.notEqual(h.key(),next);
 }
});
test('a photo marked as edited with AI is one solid file with the same bytes',async()=>{
 const Mark=require('../dist/ai-mark.js'),mark={tools:['rescue','makeup'],source:'algorithmicallyEnhanced'},rnd=random(8),fill=n=>Uint8Array.from({length:n},()=>rnd()*256),body=new TextEncoder().encode(Mark.packet(mark)),name=new TextEncoder().encode('http://ns.adobe.com/xap/1.0/\0');
 const jpeg=new Uint8Array([0xFF,0xD8,0xFF,0xE0,0,16,...fill(14),...fill(5000)]),length=2+name.length+body.length,Own=Blob,made=[];global.Blob=class extends Own{constructor(parts,o){super(parts,o);made.push(parts);}};
 let out;try{out=await Mark.write(new Own([jpeg],{type:'image/jpeg'}),mark);}finally{global.Blob=Own;}
 assert.equal(made.length,1);assert.equal(made[0].length,1,'one piece');assert.ok(made[0][0]instanceof Uint8Array);assert.equal(out.type,'image/jpeg');
 assert.deepEqual(Buffer.from(await out.arrayBuffer()),Buffer.concat([jpeg.slice(0,20),Buffer.from([0xFF,0xE1,length>>8,length&255]),name,body,jpeg.slice(20)]));assert.deepEqual(await Mark.read(out),{tools:mark.tools,source:mark.source});
 const png=new Uint8Array([0x89,0x50,0x4E,0x47,...fill(400)]),p=new Uint8Array(await(await Mark.write(new Own([png],{type:'image/png'}),mark)).arrayBuffer());assert.deepEqual(p.slice(0,33),png.slice(0,33));assert.deepEqual(p.slice(p.length-(png.length-33)),png.slice(33));
});
