/* v252: Sắc độ giữ sắc riêng của màu phim đang chọn (màu nào cũ đi theo màu đó), và Trong vùng / Ngoài vùng có thể chỉ dành cho Sắc độ. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),load=f=>import(pathToFileURL(path.join(__dirname,'..',f)).href);
const Shade=require('../dist/darkroom/color-shade.js'),Looks=require('../dist/darkroom/ray-film-looks.js'),Scope=require('../dist/darkroom/adjust-scope-core.js');
const lab=c=>[...Looks.toOklab(c[0],c[1],c[2],[0,0,0])],lch=c=>{const o=lab(c);return{L:o[0],C:Math.hypot(o[1],o[2]),h:(Math.atan2(o[2],o[1])*180/Math.PI+360)%360,a:o[1],b:o[2]};};
const cast=(a,b)=>[.3,.5,.7,.92].map(L=>[L,a,b]),FILMS={lam:cast(0,-.02),lục:cast(-.017,.012),'hổ phách':cast(.006,.05),hồng:cast(.03,.008)};
const paint=(film,rgb,s)=>{const id=Shade.lookFor(FILMS[film]);return Looks.LOOKS[id].paint(Looks.LOOKS[id],rgb[0]/255,rgb[1]/255,rgb[2]/255,s,[0,0,0]);};

test('công thức, bản nháp cũ (không có khóa mới) và ảnh không màu phim đi đúng đường v251',()=>{
 assert.equal(Shade.filmed({raySacDo:.8}),false);assert.equal(Shade.filmed({raySacDo:.8,raySacDoPhim:1}),true);assert.equal(Shade.filmed({raySacDo:0,raySacDoPhim:1}),false);
 for(const bad of [null,undefined,[],[[0,0,0]],cast(NaN,0),cast(0,0),cast(.0004,-.0004)])assert.equal(Shade.lookFor(bad),'sac-do');
 const make=()=>({data:new Uint8ClampedArray([200,40,40,255,30,90,200,255,240,240,240,255]),width:3,height:1}),old=make(),same=make();Shade.apply(old,{amount:.7});Shade.apply(same,{amount:.7,cast:cast(0,0)});assert.deepEqual(same.data,old.data);
});

test('mỗi phim già đi theo sắc của nó: nền xám và trắng vẫn ra đúng hướng màu, không cùng ngả ngà',()=>{
 const grey=Object.fromEntries(Object.keys(FILMS).map(k=>{const [L,a,b]=FILMS[k][2],out=[0,0,0];Looks.settle(L,a,b,out);return[k,lch(paint(k,out.map(v=>v*255),1))];}));
 assert.ok(grey.lam.b<0,'lam vẫn lạnh: '+grey.lam.b);assert.ok(grey['lục'].a<-.01,'lục vẫn lục');assert.ok(grey['hổ phách'].b>.05,'hổ phách đậm lên');assert.ok(grey['hồng'].a>.03,'hồng đậm lên');
 const names=Object.keys(grey);for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){const p=grey[names[i]],q=grey[names[j]];assert.ok(Math.hypot(p.a-q.a,p.b-q.b)>.03,names[i]+' và '+names[j]+' còn tách nhau');}
});

test('đỏ thành đỏ đô chứ không ra nâu, da vẫn hồng và giữ độ sáng ở mọi phim',()=>{
 for(const film of Object.keys(FILMS)){
  const before=lch([224/255,32/255,36/255]),red=lch(paint(film,[224,32,36],1));assert.ok(red.L<before.L-.05,film+' đỏ trầm xuống');assert.ok(red.C>.1,film+' còn ra đỏ: '+red.C);assert.ok(red.h<34||red.h>350,film+' không ngả nâu: '+red.h);
  // Da trên ảnh đã qua phim: màu da thật cộng với sắc của phim, đúng như điểm ảnh mà Sắc độ nhận được.
  for(const rgb of [[236,196,172],[205,150,120]]){const o=lab(rgb.map(v=>v/255)),k=FILMS[film][2],seen=[0,0,0];Looks.settle(o[0],o[1]+k[1],o[2]+k[2],seen);const a=lch(seen),b=lch(paint(film,seen.map(v=>v*255),1));assert.ok(Math.abs(a.L-b.L)<.02,film+' da giữ độ sáng');assert.ok(b.a>.012,film+' da còn hồng: '+b.a);}
 }
 for(const v of [0,6,12])for(const film of Object.keys(FILMS))for(const x of paint(film,[v,v,v],1))assert.ok(x*255<v+9,film+' đen vẫn đen');
});

test('vùng chỉ cho Sắc độ: màu phim và mọi thanh khác của lớp vẫn ở cả ảnh',()=>{
 const p={...Scope.defaults,adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionX:.5,adjustRegionY:.5,adjustRegionRX:.2,adjustRegionRY:.2,adjustRegionFeather:.2},only={...p,adjustRegionShade:1};
 assert.equal(Scope.defaults.adjustRegionShade,0);assert.equal(Scope.scoped(p),true);assert.equal(Scope.shadeWeight(p,40,40),null,'vùng thường không đụng tới Sắc độ riêng');
 assert.equal(Scope.scoped(only),false);assert.equal(Scope.only(only),true);assert.equal(Scope.only({...only,adjustRegion:'all'}),false);assert.equal(Scope.settings(only).adjustRegion,'all','các công cụ khác coi như Toàn ảnh');assert.equal(Scope.settings(p).adjustRegion,'in');
 assert.equal(Scope.scoped({...only,adjustRegionStack:[p]}),true,'vùng cũ trong ngăn xếp vẫn tính');
 const inside=Scope.shadeWeight(only,40,40),outside=Scope.shadeWeight({...only,adjustRegion:'out'},40,40);assert.equal(inside(20,20),1);assert.equal(inside(1,1),0);assert.equal(outside(20,20),0);assert.equal(outside(1,1),1);
});

test('vẽ Sắc độ theo vùng: phần ngoài giữ nguyên từng điểm ảnh, phần trong đúng như Sắc độ cả ảnh',()=>{
 const W=60,H=300,make=()=>{const d=new Uint8ClampedArray(W*H*4);for(let i=0;i<d.length;i+=4){d[i]=(i*7)%256;d[i+1]=(i*3+40)%256;d[i+2]=(i*11+90)%256;d[i+3]=255;}return d;};
 const region={...Scope.defaults,adjustRegion:'in',adjustRegionShade:1,adjustRegionShape:'ellipse',adjustRegionX:.5,adjustRegionY:.3,adjustRegionRX:.3,adjustRegionRY:.12,adjustRegionFeather:.2,raySacDo:.8},draw=p=>{const store=make();let writes=0;
  Shade.applyToContext({getImageData:(x,y,w,h)=>({data:store.slice(y*W*4,(y+h)*W*4),width:w,height:h}),putImageData(im,x,y){writes++;store.set(im.data,y*W*4);}},W,H,p);return{store,writes};};
 const had=globalThis.RayAdjustScope;globalThis.RayAdjustScope=Scope;
 try{const plain=make(),whole=draw({raySacDo:.8}).store,part=draw(region),at=Scope.shadeWeight(region,W,H);let full=0,none=0;assert.equal(part.writes,1,'dải không có vùng thì không đọc, không ghi');
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const w=at(x,y),i=(y*W+x)*4;if(w>=1){full++;for(let c=0;c<4;c++)assert.equal(part.store[i+c],whole[i+c]);}else if(w<=0){none++;for(let c=0;c<4;c++)assert.equal(part.store[i+c],plain[i+c]);}}
  assert.ok(full>100&&none>1000);
 }finally{if(had===undefined)delete globalThis.RayAdjustScope;else globalThis.RayAdjustScope=had;}
});

test('hai khóa mới đi đủ mọi nơi: công thức, AI, tên lớp, nút và tiếng Anh',async()=>{
 const rules=await load('dist/darkroom/preset-rules.mjs'),layers=await load('dist/darkroom/layer-parameters.mjs');
 const saved=rules.validate(JSON.parse(JSON.stringify(rules.capture({p:{...rules.defaults,raySacDo:.6,raySacDoPhim:1,temp:.2,adjustRegion:'out',adjustRegionShape:'ellipse',adjustRegionShade:1},layers:[],preset:'x'},'Thử'))));
 assert.equal(saved.layers[0].raySacDo,.6);assert.equal(saved.layers[0].raySacDoPhim,1);assert.equal(saved.layers[0].adjustRegionShade,1);assert.equal(saved.layers[0].adjustRegion,'out');
 assert.match(layers.regionDescription({adjustRegion:'in',adjustRegionShape:'ellipse',adjustRegionShade:1}),/^Sắc độ trong vùng/);assert.match(layers.regionDescription({adjustRegion:'in',adjustRegionShape:'ellipse'}),/^Trong vùng/);
 for(const f of ['ai-composer-recipes.js','ai-composer-ui.js','preset-rules.mjs','recipe-description.mjs','effect-layers.js','color-shade-ui.js'])assert.match(read('dist/darkroom/'+f),/raySacDoPhim/,f);
 assert.match(read('dist/darkroom/doodle-ui.js'),/adjustRegion:side,adjustRegionShade:0/,'hình vẽ minh họa dùng vùng ôm cả lớp');
 const ui=read('dist/darkroom/adjust-scope-ui.js');assert.match(ui,/onlyButton\.hidden=mode==='all'\|\|!inFilm\(\)/,'nút chỉ hiện ở Bộ lọc khi đang chọn vùng');assert.match(read('dist/darkroom/film-amounts.js'),/RayAdjustScopeUI\?\.sync\(\)/);
 const en=JSON.parse(read('source/i18n/en.json'));for(const k of ['Chỉ Sắc độ','Sắc độ trong vùng','Sắc độ ngoài vùng','Vùng chỉ cho Sắc độ','Sắc độ theo màu phim'])assert.ok(en[k],k);
});
