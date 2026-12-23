'use strict';
// v224: Thay nền — kéo người / kéo phông mượt (background-live.js), phông cũ không còn hiện mờ, Blur theo người đã dời.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas');
const Live=require('../dist/darkroom/background-live.js'),Tone=require('../dist/darkroom/people-live.js'),Scene=require('../dist/darkroom/background-core.js'),Core=require('../dist/darkroom/compose-core.js');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),make=()=>createCanvas(1,1);
const at=(m,x,y)=>{const z=m[6]*x+m[7]*y+m[8];return[(m[0]*x+m[1]*y+m[2])/z,(m[3]*x+m[4]*y+m[5])/z];},near=(a,b,e,text)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=e,text+' '+a+' / '+b));
function random(seed=5){let s=seed;return()=>(s=(Math.imul(s,1103515245)+12345)&0x7fffffff)/0x7fffffff;}

test('hình đang kéo nằm đúng chỗ compose() sẽ vẽ: dời, xoay, lật, nghiêng; phép CSS cho cùng điểm',()=>{
 const W=533,H=800,base=Scene.defaults().subject,list=[base,{...base,x:.8,y:.3,scale:1.7,angle:33},{...base,flipX:true,angle:-70,scale:.4},Scene.tilt({...base,x:.4,scale:.8,angle:12,anchor:{u:.5,v:.9}},{yaw:35,pitch:-20},W,H)];
 for(const s of list){
  const m=Scene.pose(s,W,H),numbers=Live.css(Live.times(m,[1/200,0,0,0,1/300,0,0,0,1])).match(/-?[\d.e-]+(?=[,)])/g).map(Number);assert.equal(numbers.length,16);
  for(const [u,v]of [[0,0],[1,0],[.3,.8],[1,1]]){near(at(m,u,v),Scene.project(s,W,H,u,v),1e-6,'chỗ đặt');
   const x=u*200,y=v*300,c=numbers,z=c[3]*x+c[7]*y+c[15];near([(c[0]*x+c[4]*y+c[12])/z,(c[1]*x+c[5]*y+c[13])/z],Scene.project(s,W,H,u,v),.02,'matrix3d');}
 }
});

test('bóng đang kéo trùng bóng compose() vẽ, kể cả khi người nghiêng',()=>{
 const W=240,H=300,src=createCanvas(W,H),c=src.getContext('2d');c.fillStyle='#c08060';c.fillRect(0,0,W,H);const mask=createCanvas(W,H),mc=mask.getContext('2d');mc.fillStyle='#fff';mc.fillRect(90,60,60,180);
 for(const subject of [{x:.6,y:.45,scale:.8,angle:10},{x:.4,yaw:25,pitch:10,scale:.7}]){
  const scene=Scene.settings({dehalo:0,subject,shadow:{enabled:true,opacity:.7,length:.5,angle:40,softness:.4,contact:.6}}),b={mode:'color',color:'#ffffff',strokes:[],softness:.08,scene};
  const full=Scene.compose(src,b,mask,null,make),none=Scene.compose(src,{...b,scene:{...scene,shadow:{...scene.shadow,enabled:false}}},mask,null,make),p=Scene.parts(src,b,()=>mask,null,make),s=Scene.shadowPose(scene,p.bounds,W,H);assert.ok(p.shadow&&s);
  const F=full.getContext('2d').getImageData(0,0,W,H).data,N=none.getContext('2d').getImageData(0,0,W,H).data,sh=p.shadow.getContext('2d').getImageData(0,0,p.shadow.width,p.shadow.height).data,inv=Scene.inverse3(s.cast),foot=Scene.inverse3(s.foot);let seen=0,worst=0;
  for(let y=4;y<H-4;y+=3)for(let x=4;x<W-4;x+=3){const i=(y*W+x)*4;if(N[i]<250||N[i+1]<250)continue;const [u,v]=at(inv,x+.5,y+.5),[fu,fv]=at(foot,x+.5,y+.5),a=u>0&&u<1&&v>0&&v<1?sh[(Math.min(p.shadow.height-1,Math.floor(v*p.shadow.height))*p.shadow.width+Math.min(p.shadow.width-1,Math.floor(u*p.shadow.width)))*4+3]/255*s.opacity:0,r=Math.hypot(fu-.5,fv-.5)*2,f=r<1?(1-r)*s.contact*s.opacity:0,want=(255*(1-a)+21*a)*(1-f)+10*f;
   if(F[i]<235)seen++;worst=Math.max(worst,Math.abs(want-F[i]));}
  assert.ok(seen>60,'có bóng để so: '+seen);assert.ok(worst<=26,'bóng lệch '+worst);
 }
 assert.equal(Scene.shadowPose(Scene.settings({}),{footX:.5,bottom:.9,footWidth:.2},W,H),null);
});

test('tối góc của phim đứng yên khi phông đi; chỗ người che không để lại vết',()=>{
 const W=120,H=160,r=random(),base=new Uint8ClampedArray(W*H*4),seen=new Uint8ClampedArray(W*H*4),coef=new Float64Array(30);for(let c=0;c<3;c++)coef[(c+1)*3+c]=1;const dim=(x,y)=>1-.45*Math.min(1,((x/W-.5)**2+(y/H-.5)**2)*2);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,k=dim(x,y),hidden=x>40&&x<80&&y>50;for(let c=0;c<3;c++){base[i+c]=70+110*r();seen[i+c]=hidden?255:base[i+c]*k;}base[i+3]=255;seen[i+3]=hidden?0:255;}
 const v=Live.haze(base,seen,W,H,coef);assert.ok(v&&v.width<40&&v.height<=26);const alpha=(x,y)=>v.data[(Math.min(v.height-1,Math.floor(y/H*v.height))*v.width+Math.min(v.width-1,Math.floor(x/W*v.width)))*4+3]/255;
 for(const [x,y]of [[5,5],[60,20],[60,110],[115,155]])assert.ok(Math.abs(1-alpha(x,y)-dim(x,y))<.07,'chỗ '+x+','+y+': '+(1-alpha(x,y)).toFixed(2)+' / '+dim(x,y).toFixed(2));
 assert.equal(Live.haze(base,base,W,H,coef),null,'phim không làm gì theo chỗ thì không phủ gì');
});

test('tách người: bỏ mức sàn của AI (phông cũ hết hiện mờ), mép và tóc tơ giữ nguyên từng điểm',()=>{
 const W=64,H=64,r=random(3),data=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const d=20-Math.hypot(x-32,y-36);data[y*W+x]=d>4?250:d>-4?Math.round(17+(d+4)/8*233):17+Math.floor(r()*4);}
 const mask={id:'m',width:W,height:H,data},out=Scene.clearFloor(mask);assert.notEqual(out,mask);assert.equal(out.id,'m');let old=0;for(let i=0;i<data.length;i++){if(data[i]<=22){old++;assert.equal(out.data[i],0);}if(data[i]>=64)assert.equal(out.data[i],data[i]);assert.ok(out.data[i]<=data[i]);}assert.ok(old>1500);
 const clean={...mask,data:data.map(v=>v<30?0:v)};assert.equal(Scene.clearFloor(clean),clean,'mặt nạ đã sạch thì trả lại đúng nó');
 assert.match(read('dist/darkroom/compose-editor.js'),/wholeFigure\(base,image,RayBackgroundCore\.clearFloor\(mask\),notify\)/);
});

test('ẩn người trong cảnh không phải tách lại; parts() trả đúng người đang nằm trong ảnh',()=>{
 const W=60,H=80,src=createCanvas(W,H),c=src.getContext('2d');c.fillStyle='#ff0000';c.fillRect(0,0,W,H);const mask=createCanvas(W,H),m=mask.getContext('2d');m.fillStyle='#fff';m.fillRect(20,20,20,50);let asked=0;const b={mode:'color',color:'#0000ff',strokes:[],softness:.08,scene:Scene.settings({dehalo:0,subject:{hidden:true}})};
 const cv=Scene.compose(src,b,()=>{asked++;return mask;},null,make);assert.equal(asked,0);assert.deepEqual([...cv.getContext('2d').getImageData(30,40,1,1).data],[0,0,255,255]);
 const p=Scene.parts(src,{...b,scene:Scene.settings({dehalo:0})},()=>{asked++;return mask;},null,make);assert.equal(asked,1);assert.equal(p.shadow,null);assert.ok(Math.abs(p.bounds.left-1/3)<.03&&Math.abs(p.bounds.bottom-70/80)<.03);assert.deepEqual([...p.image.getContext('2d').getImageData(30,40,1,1).data],[255,0,0,255]);
});

function harness(){
 const block=(color,W,H)=>{const c=createCanvas(W,H),x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,W,H);return c;},source=block('#ff0000',120,80),mask=createCanvas(120,80);mask.getContext('2d').fillRect(40,20,30,40);let films=0;
 const h={source,documentSource:source,preview:source,core:Core,RayBackgroundCore:Scene,state:{...Core.defaults(),people:[],texts:[],background:{...Core.defaults().background,enabled:true,mode:'color',color:'#0000ff',strokes:[],mask:{id:'m'},scene:Scene.settings({dehalo:0})}},assets:new Map(),peopleCache:new Map(),sourceCache:null,maskCache:null,assetRevision:1,makeCanvas:make,P:{stamp:false,frame:'none',dateText:''},BEAUTY:{peek:false,maps:null,faces:[],ready:{}},BODY:{parts:[],peek:false},LASTG:{W:120,H:80,bw:0,bb:0},busy:false,view:make(),beautySettings:()=>[],beautyApply(){},console,changed(){h.draw();}};h.window=h;
 h.render=(target,src)=>{films++;target.width=src.width;target.height=src.height;h.LASTG={W:src.width,H:src.height,bw:0,bb:0};target.getContext('2d').drawImage(src,0,0);h.lifting=h.live?.lifting;return target;};
 h.maskFor=()=>mask;h.personImage=()=>null;h.subjectMaskFor=()=>mask;h.transparencyMask=m=>m;h.effectiveBackground=()=>h.state.background;h.draw=()=>h.render(h.view,h.preview);h.RayPreview={paint(canvas,src){h.render(canvas,src);},isDraft:()=>false};
 const text=read('dist/darkroom/compose-editor.js'),start=text.indexOf(' const previousRender=render;'),end=text.indexOf('\n async function setPersonDepth',start);assert.ok(start>0&&end>start);Scene.clear();vm.createContext(h);vm.runInContext(text.slice(start,end)+';globalThis.live=live;',h);
 return{h,api:h.live.api,films:()=>films};
}
const pixel=(c,x,y)=>[...c.getContext('2d').getImageData(x,y,1,1).data].slice(0,3),RED=[255,0,0],BLUE=[0,0,255];

test('khi kéo người chỉ ảnh trên màn bỏ người; ảnh lưu vẫn đủ; kéo tiếp không dựng lại phim; thả tay thì về đủ',()=>{
 const {h,api,films}=harness(),move=x=>api.set(s=>({...s,background:{...s.background,scene:{...s.background.scene,subject:{...s.background.scene.subject,x}}}}));h.draw();assert.deepEqual(pixel(h.view,55,40),RED);
 api.show(api.SCENE);assert.deepEqual(pixel(h.view,55,40),BLUE);assert.equal(h.lifting,true);assert.equal(h.live.lifting,false);const file=make();h.render(file,h.source);assert.deepEqual(pixel(file,55,40),RED);assert.equal(h.lifting,false);
 move(.75);const n=films();api.show(api.SCENE);assert.equal(films(),n);api.hide();assert.deepEqual([pixel(h.view,55,40),pixel(h.view,85,40)],[BLUE,RED]);
 const k=films();api.show(api.SCENE);assert.equal(films(),k,'thả tay rồi kéo tiếp: cảnh dựng sẵn còn dùng được');api.hide();
 // Thả tay xong mà có việc khác vẽ lại ảnh (đổi màu nền) thì cảnh dựng sẵn phải bỏ.
 api.show(api.SCENE);api.set(s=>({...s,background:{...s.background,color:'#00ff00'}}));api.release(false);h.draw();api.show(api.SCENE);assert.deepEqual(pixel(h.view,20,40),[0,255,0]);api.cancel();
 for(const f of ['people-live.js','background-live.js'])assert.match(read('dist/darkroom/'+f),/live\.release\(false\)/);
});

test('Blur: người còn ở chỗ cũ thì dùng nhận diện như trước; dời đi thì giữ nét ở chỗ mới; nhấc lên thì cả phông mờ',async()=>{
 const LB=require('../dist/darkroom/lens-blur-core.js'),Rim=require('../dist/darkroom/rim-light-core.js'),Shaft=require('../dist/darkroom/sun-shaft-core.js'),W=240,H=300,scene=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++)scene.set([...((x>>2)+(y>>2)&1?[30,60,30]:[170,200,170]),255],(y*W+x)*4);
 const inside=(x,y,cx)=>Math.abs(x-cx)<22&&y>90&&y<280,shape=(w,h,cx)=>Uint8Array.from({length:w*h},(_,i)=>inside((i%w+.5)/w*W,(Math.floor(i/w)+.5)/h*H,cx)?255:0);let searches=0;
 async function run(moved){
  const photo=createCanvas(W,H),doc={body:{dataset:{editorTool:'film'},classList:{contains:()=>false}},querySelectorAll:()=>[],getElementById:()=>null,querySelector:()=>null,createElement:t=>t==='canvas'?createCanvas(1,1):{style:{},classList:{add(){},toggle(){}},append(){},addEventListener(){},setAttribute(){},querySelector:()=>null,querySelectorAll:()=>[],dataset:{}},addEventListener(){}};
  const w={document:doc,window:null,console,setTimeout:()=>0,clearTimeout(){},source:photo,P:{rayBlur:.8,rayBlurStyle:0,rayBlurSize:.3,rayBlurSoft:.5,rayBlurX:.5,rayBlurY:.5,rayBlurAngle:0,rayBlurDots:0},queue(){},syncControls(){},bodyWarp(){},RayLensBlurCore:LB,RayRimLightCore:Rim,RaySunShaftCore:Shaft,RayVision:{ensure:async()=>{searches++;return{maps:{width:80,height:100,foreground:shape(80,100,60)},poses:[]};}},RayCompose:{pastedAlpha:()=>null,movedSubject:()=>moved&&{gone:!!moved.gone,key:JSON.stringify(moved),alpha:(aw,ah)=>shape(aw,ah,moved.x)}}};w.window=w;w.globalThis=w;vm.createContext(w);
  try{vm.runInContext(read('dist/darkroom/lens-blur.js'),w);}catch(e){assert.fail('lens-blur không chạy được trong thử nghiệm: '+e.message);}
  let out;for(let i=0;i<3;i++){out=createCanvas(W,H);const c=out.getContext('2d');c.putImageData(new (require('@napi-rs/canvas').ImageData)(new Uint8ClampedArray(scene),W,H),0,0);w.bodyWarp(c,W,H);await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));}
  const d=out.getContext('2d').getImageData(0,0,W,H).data,sharp=cx=>{let s=0,n=0;for(let y=150;y<240;y++)for(let x=cx-10;x<cx+10;x++){s+=Math.abs(d[(y*W+x)*4]-d[(y*W+x+4)*4]);n++;}return s/n;};return{here:sharp(60),there:sharp(180)};
 }
 const still=await run(null),searched=searches;assert.ok(searched>0);assert.ok(still.here>60&&still.there<25,JSON.stringify(still));searches=0;
 const away=await run({x:180});assert.equal(searches,0,'không phải nhận diện lại');assert.ok(away.there>60&&away.here<25,JSON.stringify(away));const gone=await run({x:180,gone:true});assert.ok(gone.here<25&&gone.there<25,JSON.stringify(gone));
});

test('AI cứu sáng: phép làm mờ viết lại cho nhanh ra đúng từng bit như công thức cũ',()=>{
 const text=read('dist/darkroom/light-recovery-core.js'),a=text.indexOf(' function blurMap('),b=text.indexOf(' function lightMap(',a);assert.ok(a>0&&b>a);const fast=new Function(text.slice(a,b)+';return blurMap;')();
 const plain=(src,w,h,kernel,r)=>{const tmp=new Float32Array(w*h),out=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let k=Math.max(-r,-x);k<=Math.min(r,w-1-x);k++)s+=src[y*w+x+k]*kernel[k+r];tmp[y*w+x]=s;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let k=Math.max(-r,-y);k<=Math.min(r,h-1-y);k++)s+=tmp[(y+k)*w+x]*kernel[k+r];out[y*w+x]=s;}return out;};
 const r01=random(9),bits=v=>Buffer.from(v.buffer);let compared=0;
 for(const [w,h,on]of [[133,90,(u,v)=>Math.hypot(u-.45,v-.6)<.3],[50,71,()=>true],[40,33,(u,v)=>u<.2&&v>.85],[90,40,(u,v)=>u<.1||u>.93],[7,5,()=>true],[1,30,()=>true],[30,1,()=>true],[20,20,()=>false]])for(const sigma of [1,Math.max(1.5,Math.max(w,h)*.03)]){
  const r=Math.ceil(sigma*3),kernel=new Float32Array(2*r+1),src=new Float32Array(w*h);for(let k=-r;k<=r;k++)kernel[k+r]=Math.exp(-k*k/(2*sigma*sigma));for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(on(x/w,y/h))src[y*w+x]=r01();
  assert.ok(bits(fast(src,w,h,kernel,r)).equals(bits(plain(src,w,h,kernel,r))),w+'×'+h+' r='+r);compared++;}
 assert.equal(compared,16);
});

test('tệp mới có trong trang, bộ nhớ ngoại tuyến, bản một tệp và bản đồ mô-đun; nháp chờ thả tay',()=>{
 for(const f of ['dist/darkroom/index.html','source/editor/index.template.html']){const s=read(f),i=n=>s.indexOf('src="'+n+'"');assert.ok(i('background-live.js')>i('people-live.js')&&i('background-live.js')>i('background-editor.js')&&i('background-live.js')<i('people-editor.js'));}
 assert.match(read('dist/sw.js'),/darkroom\/background-live\.js/);assert.match(read('scripts/build-standalone.mjs'),/'background-live\.js'/);assert.ok(read('source/module-map.json').split('dist/darkroom/background-live.js').length===3);assert.match(read('dist/darkroom/session.js'),/RayBackgroundLive\?\.active\?scheduleSave\(\)/);
 assert.equal((read('dist/darkroom/compose-editor.js').match(/RayBackgroundLive\?\.cancel\(\)/g)||[]).length,2,'mở ảnh khác hoặc hoàn tác thì bỏ hình đang kéo');
});
