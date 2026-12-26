/* v204: bản Gọn màu — màu phim rõ nét: tự cứu sáng, tự cứu nét (chỉ ảnh mờ thật), chất phim mới (hạt mịn hai cỡ,
   quầng đỏ sát mép vùng sáng). Bản 90 màu không đổi. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8');
const Rescue=require('../dist/darkroom/film-rescue.js'),Texture=require('../dist/darkroom/film-texture.js');
const Catalog=require('../dist/darkroom/preset-catalog.js'),Curated=require('../dist/darkroom/preset-curated.js');

// Ảnh thử: các khối màu có cạnh sắc (như vật thể thật), độ sáng tùy chỉnh.
function scene(W,H,{gain=1,seed=7}={}){
 let s=seed>>>0;const rnd=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};
 const d=new Uint8ClampedArray(W*H*4);for(let i=0;i<d.length;i+=4){d[i]=d[i+1]=d[i+2]=110;d[i+3]=255;}
 for(let k=0;k<220;k++){const w=8+rnd()*W*.12,h=8+rnd()*H*.12,x0=rnd()*(W-w),y0=rnd()*(H-h),c=[30+rnd()*200,30+rnd()*200,30+rnd()*200];
  for(let y=y0|0;y<(y0+h|0);y++)for(let x=x0|0;x<(x0+w|0);x++){const i=(y*W+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];}}
 if(gain!==1)for(let i=0;i<d.length;i+=4){d[i]*=gain;d[i+1]*=gain;d[i+2]*=gain;}
 return{data:d,width:W,height:H};
}
function gaussian(img,sigma){
 const {data:d,width:W,height:H}=img,r=Math.ceil(sigma*3),k=[];let sum=0;for(let i=-r;i<=r;i++){const v=Math.exp(-i*i/(2*sigma*sigma));k.push(v);sum+=v;}
 const K=k.map(v=>v/sum),tmp=new Float32Array(W*H*3),out=new Uint8ClampedArray(d.length);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let c=0;c<3;c++){let a=0;for(let i=-r;i<=r;i++){const xx=Math.min(W-1,Math.max(0,x+i));a+=d[(y*W+xx)*4+c]*K[i+r];}tmp[(y*W+x)*3+c]=a;}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){for(let c=0;c<3;c++){let a=0;for(let i=-r;i<=r;i++){const yy=Math.min(H-1,Math.max(0,y+i));a+=tmp[(yy*W+x)*3+c]*K[i+r];}out[(y*W+x)*4+c]=a+.5;}out[(y*W+x)*4+3]=255;}
 return{data:out,width:W,height:H};
}
const copy=img=>({data:new Uint8ClampedArray(img.data),width:img.width,height:img.height});
const luma=(d,i)=>(d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722)/255;
function median(img){const v=[];for(let i=0;i<img.data.length;i+=4)v.push(luma(img.data,i));v.sort((a,b)=>a-b);return v[v.length>>1];}
function edgeEnergy(img){const {data:d,width:W,height:H}=img;let e=0;for(let y=1;y<H-1;y+=2)for(let x=1;x<W-1;x+=2){const i=(y*W+x)*4,gx=luma(d,i+4)-luma(d,i-4),gy=luma(d,i+W*4)-luma(d,i-W*4);e+=gx*gx+gy*gy;}return e;}

test('the light curve keeps black and white, and lifts mid-tones when g is below 1',()=>{
 for(const g of [.4,.6,.85]){assert.ok(Math.abs(Rescue.curve(0,g))<1e-9);assert.ok(Math.abs(Rescue.curve(1,g)-1)<1e-9);
  let prev=-1;for(let x=0;x<=1.0001;x+=.05){const y=Rescue.curve(x,g);assert.ok(y>prev,'monotonic');prev=y;}
  assert.ok(Rescue.curve(.2,g)>.2,'mid-tones lifted');assert.ok(Rescue.curve(.01,g)<.12,'blacks stay dark (toe), g='+g);}
});

test('Cứu sáng lifts a dark photo toward a normal exposure and keeps blacks deep',()=>{
 const dark=scene(640,480,{gain:.32}),before=median(dark),img=copy(dark);
 const out=Rescue.apply(img,{light:1});assert.ok(out.changed);
 const after=median(img);assert.ok(before<.2,'test photo is dark ('+before.toFixed(3)+')');
 assert.ok(after>before+.12&&after<.55,'median '+before.toFixed(3)+' → '+after.toFixed(3));
 // mảng đen thật (áo, tóc đen) vẫn đen, không bạc như gamma thuần
 const blackPatch=()=>{const b=copy(dark);for(let y=200;y<260;y++)for(let x=280;x<360;x++){const i=(y*640+x)*4;b.data[i]=b.data[i+1]=b.data[i+2]=2;}return b;};
 const withBlack=blackPatch();Rescue.apply(withBlack,{light:1});const i0=(230*640+320)*4;
 assert.ok(luma(withBlack.data,i0)<.04,'black stays black ('+luma(withBlack.data,i0).toFixed(3)+')');
 // nửa cường độ nâng ít hơn
 const half=copy(dark);Rescue.apply(half,{light:.5});const m=median(half);assert.ok(m>before&&m<after,'amount scales the lift');
});

test('Cứu sáng leaves a well-exposed photo and a bright night-flash portrait untouched',()=>{
 const ok=scene(640,480,{gain:1.05}),img=copy(ok);assert.ok(median(ok)>.4);
 const out=Rescue.apply(img,{light:1});assert.equal(out.changed,false);assert.deepEqual(img.data,ok.data);
 // chân dung flash đêm: nền đen, mặt sáng giữa khung ≥ 0,93 → giữ không khí đêm (không nâng đường cong)
 const W=600,H=800,d=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,u=x/W-.5,v=y/H-.5,face=u*u/.03+v*v/.06<1;d[i]=d[i+1]=d[i+2]=face?246:8;d[i+3]=255;}
 const plan=Rescue.lightPlan(Rescue.meter({data:d,width:W,height:H}));assert.equal(plan.g,1,'night flash keeps its mood');
});

test('Cứu sáng opens a backlit silhouette (face against a bright sky) without touching the sky',()=>{
 // kiểu ảnh ngược sáng trên biển: trời rất sáng phía trên, biển, mặt người tối ít màu giữa khung, áo tối, đá tối dưới cùng
 const W=800,H=1000,d=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,u=x/W-.5,t=y/H,face=u*u/.012+((t-.45)**2)/.01<1,body=t>.52&&Math.abs(u)<.36,rock=t>.86,sky=t<.25,sea=t<.42;
  const v=face?[30,24,22]:body?[14,14,16]:rock?[22,20,20]:sky?[252,240,220]:sea?[112,122,130]:[150,140,124];d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];d[i+3]=255;}
 const img={data:d,width:W,height:H},src=copy(img),plan=Rescue.lightPlan(Rescue.meter(img));
 assert.ok(plan.sil>.6,'recognised as backlit '+JSON.stringify(plan));
 Rescue.apply(img,{light:1});const at=(im,x,y)=>luma(im.data,(y*W+x)*4);
 assert.ok(at(img,400,450)>at(src,400,450)+.08,'face opened: '+at(src,400,450).toFixed(3)+' → '+at(img,400,450).toFixed(3));
 assert.ok(Math.abs(at(img,100,100)-at(src,100,100))<.02,'sky kept');
 // chân dung flash đêm (giữa khung sáng) và ảnh quán tối (không có nền rất sáng) không bị coi là ngược sáng
 const night={data:new Uint8ClampedArray(W*H*4),width:W,height:H};for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,u=x/W-.5,v=y/H-.5,f=u*u/.03+v*v/.06<1;night.data[i]=night.data[i+1]=night.data[i+2]=f?246:8;night.data[i+3]=255;}
 assert.equal(Rescue.lightPlan(Rescue.meter(night)).sil,0);
 assert.equal(Rescue.lightPlan(Rescue.meter(scene(640,480,{gain:.32}))).sil,0);
});

test('Cứu nét only deconvolves photos that are really blurred, measured at full size',()=>{
 const sharp=scene(1280,960),blurred=gaussian(sharp,2.4);
 assert.equal(Rescue.focusPlan(sharp),null,'a sharp photo is not touched');
 const p=Rescue.focusPlan(blurred);assert.ok(p&&p.radius>0&&p.radius<=.03,'a blurred photo gets a focus plan '+JSON.stringify(p));
 // ảnh nhỏ (ảnh preset, bản nháp): không đo, không giải chập
 assert.equal(Rescue.focusPlan(gaussian(scene(900,675),2.4)),null,'no measuring below 1100 px');
 const img=copy(blurred),before=edgeEnergy(blurred),out=Rescue.apply(img,{sharp:1},{meter:Rescue.meter(img),light:null,focus:p});
 assert.ok(out.changed);const after=edgeEnergy(img),target=edgeEnergy(sharp);
 assert.ok(after>before*1.15,'edges crisper: '+before.toFixed(1)+' → '+after.toFixed(1)+' (sharp '+target.toFixed(1)+')');
 // bản nháp (skipSharp) không giải chập
 const draft=copy(blurred);Rescue.apply(draft,{sharp:1,skipSharp:true},{meter:Rescue.meter(draft),light:null,focus:p});assert.deepEqual(draft.data,blurred.data);
});

test('Cứu nét after a camera shake sharpens edges but does not turn a moving object\'s streaks into stripes',()=>{
 // Cả ảnh rung ngang 12 px; một vật chuyển động riêng (bàn tay vẫy: vân mịn ngẫu nhiên, chỉ nhòe 4 px theo hướng rung)
 // được chèn sau. Gỡ rung đúng vệt cho cả ảnh thì mép thật nét lại, còn vân của vật ấy không bị đẩy thành sọc mảnh.
 // (v205 làm mượt bằng hộp nửa vệt: vân ×1,10; v204: ×1,66; v206 chuông Gauss 0,25 vệt: ≈ ×1,02.)
 const W=1280,H=960,len=12;let s=5;const rnd=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};
 const shake=(img,L)=>{const {data:d}=img,out=new Uint8ClampedArray(d.length);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let a=0,b=0,c=0;for(let t=-L/2;t<L/2;t++){const j=(y*W+Math.min(W-1,Math.max(0,x+t)))*4;a+=d[j];b+=d[j+1];c+=d[j+2];}const i=(y*W+x)*4;out[i]=a/L;out[i+1]=b/L;out[i+2]=c/L;out[i+3]=255;}return{data:out,width:W,height:H};};
 const X0=640,X1=940,Y0=300,Y1=480,N=new Float32Array(W*H);for(let k=0;k<N.length;k++)N[k]=rnd()-.5;
 const obj={data:new Uint8ClampedArray(W*H*4),width:W,height:H};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let a=0;if(y>=Y0-6&&y<Y1+6&&x>=X0-6&&x<X1+6)for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++)a+=N[(y+v)*W+x+u]*Math.exp(-(u*u+v*v)/4.5);
  const i=(y*W+x)*4;obj.data[i]=obj.data[i+1]=obj.data[i+2]=140+a*28;obj.data[i+3]=255;}
 const moving=shake(obj,4),blurred=shake(scene(W,H,{seed:25}),len);
 for(let y=Y0;y<Y1;y++)for(let x=X0;x<X1;x++){const i=(y*W+x)*4;for(let c=0;c<3;c++)blurred.data[i+c]=moving.data[i+c];}
 const p={radius:.0005,need:1,confidence:.9,motion:len/W,angle:0},img=copy(blurred);
 Rescue.apply(img,{sharp:1},{meter:Rescue.meter(img),light:null,focus:p});
 const edges=im=>{let e=0;for(let y=1;y<H-1;y+=2)for(let x=1;x<W-1;x+=2){if(y>=Y0-10&&y<Y1+10&&x>=X0-10&&x<X1+10)continue;const i=(y*W+x)*4,g=im.data[i+5]-im.data[i-3];e+=g*g;}return e;};
 assert.ok(edges(img)>edges(blurred)*1.12,'edges crisper after the shake is removed: ×'+(edges(img)/edges(blurred)).toFixed(2));
 const ripple=im=>{let t=0,n=0;for(let y=Y0+30;y<Y1-30;y++)for(let x=X0+40;x<X1-40;x++){const i=(y*W+x)*4;t+=Math.abs(im.data[i+1]-im.data[i-3]);n++;}return t/n;};
 assert.ok(ripple(img)<ripple(blurred)*1.07,'moving object stays calm: '+ripple(blurred).toFixed(2)+' → '+ripple(img).toFixed(2));
});

test('applyToContext reads P.rescueLight/rescueSharp, is a no-op at 0 and repeats the same pixels from its cache',()=>{
 Rescue.clearCache();const dark=scene(400,300,{gain:.3});let image=copy(dark),puts=0;
 const ctx={getImageData:()=>({data:new Uint8ClampedArray(image.data),width:image.width,height:image.height}),putImageData(im){image={data:new Uint8ClampedArray(im.data),width:im.width,height:im.height};puts++;}};
 Rescue.applyToContext(ctx,400,300,{rescueLight:0,rescueSharp:0});assert.equal(puts,0);
 Rescue.applyToContext(ctx,400,300,{rescueLight:1,rescueSharp:1});assert.equal(puts,1);const first=image.data;assert.ok(median(image)>median(dark)+.1);
 image=copy(dark);Rescue.applyToContext(ctx,400,300,{rescueLight:1,rescueSharp:1});assert.deepEqual(image.data,first,'cached result is identical');
 Rescue.clearCache();
});

test('Chất phim: 0 is a no-op; grain is fine, even and repeatable; halation is red and hugs bright edges',()=>{
 const W=600,H=400,base=()=>{const d=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,lamp=(x-150)**2+(y-200)**2<40*40;d[i]=d[i+1]=d[i+2]=lamp?252:70;d[i+3]=255;}return{data:d,width:W,height:H};};
 const orig=base(),zero=base();Texture.apply(zero,{amount:0});assert.deepEqual(zero.data,orig.data);
 const a=base(),b=base();Texture.apply(a,{amount:.6,seed:3});Texture.apply(b,{amount:.6,seed:3});assert.deepEqual(a.data,b.data,'same seed, same grain');
 // hạt: trung bình gần như không đổi ở vùng xa đèn, nhưng có độ lệch nhìn thấy
 let sum=0,sq=0,n=0;for(let y=40;y<H-40;y++)for(let x=400;x<560;x++){const i=(y*W+x)*4,dv=a.data[i+1]-orig.data[i+1];sum+=dv;sq+=dv*dv;n++;}
 const mean=sum/n,sd=Math.sqrt(sq/n-mean*mean);assert.ok(Math.abs(mean)<1,'grain keeps brightness (mean '+mean.toFixed(2)+')');assert.ok(sd>1.2&&sd<9,'grain visible but fine (sd '+sd.toFixed(2)+')');
 // quầng: ngay ngoài mép đèn đỏ lên nhiều hơn xanh; xa đèn không có quầng
 const ring=(x0,x1)=>{let dr=0,dg=0,k=0;for(let y=190;y<210;y++)for(let x=x0;x<x1;x++){const i=(y*W+x)*4;dr+=a.data[i]-orig.data[i];dg+=a.data[i+1]-orig.data[i+1];k++;}return{dr:dr/k,dg:dg/k};};
 const near=ring(189,194),far=ring(420,440);assert.ok(near.dr>4&&near.dr>near.dg+3,'red halo at the edge '+JSON.stringify(near));
 assert.ok(Math.abs(far.dr-far.dg)<1.5,'no halo far away '+JSON.stringify(far));
});

test('the 25 curated film colours carry the rescue and texture keys; the 90-colour catalog does not',()=>{
 for(const r of Curated.items){const p=r.p;assert.equal(p.rescueLight,1,r.id);assert.equal(p.rescueSharp,1,r.id);assert.ok(p.filmTex>=.35&&p.filmTex<=.85,r.id+' filmTex '+p.filmTex);
  assert.ok(!p.grain,r.id+' old white-noise grain replaced');assert.ok(!(p.vignette>.45),r.id+' vignette');}
 const rolls=vm.runInNewContext('('+read('dist/darkroom/index.html').match(/const ROLLS = (\[[\s\S]*?\n\]);/)[1]+')');
 for(const r of Catalog.extend(rolls))for(const k of ['rescueLight','rescueSharp','filmTex'])assert.ok(!(k in r.p),r.id+' '+k);
});

test('wiring: script order, render step, cache list, curated-only sliders and saved sessions',()=>{
 const html=read('dist/darkroom/index.html'),at=n=>html.indexOf('<script src="'+n+'"></script>');
 assert.ok(at('clarity-core.js')>=0&&at('clarity-core.js')<at('film-rescue.js')&&at('film-rescue.js')<at('clarity-adapter.js')&&at('clarity-adapter.js')<at('film-texture.js'));
 assert.match(html,/if\(P\.filmTex > 0\.001 && typeof RayFilmTexture !== "undefined"\) RayFilmTexture\.applyToContext\(c, W, H, P, unit\);/);
 const sw=read('dist/sw.js');assert.match(sw,/FILES\.push\('darkroom\/film-rescue\.js','darkroom\/film-texture\.js'\)/);
 for(const f of ['film-rescue.js','film-texture.js'])assert.match(read('dist/darkroom/'+f),/RAY_FILTER_SET!=='curated'/,f+' sliders only in the curated edition');
 for(const f of ['session.js','effect-layers.js'])assert.match(read('dist/darkroom/'+f),/rescueLight:0,rescueSharp:0,filmTex:0/,f);
 assert.match(read('dist/darkroom/app-bridge.js'),/P\.rescueLight=0;P\.rescueSharp=0;P\.filmTex=0;/);
 const map=JSON.parse(read('source/module-map.json'));for(const f of ['dist/darkroom/film-rescue.js','dist/darkroom/film-texture.js'])assert.ok(map.browserDeclarationOrder.some(m=>m.path===f),f);
});

test('v218: hạt phim giữ lại giữa các lần vẽ, ra đúng từng bit như bản tính lại từ đầu (v216)',()=>{
 const crypto=require('node:crypto');
 let s=3;const rnd=()=>(s=(Math.imul(s,1103515245)+12345)&0x7fffffff)/0x7fffffff,h=crypto.createHash('sha256');
 const photo=(W,H,holes)=>{const d=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=60+260*Math.max(0,1-(Math.abs(x-W*.6)+Math.abs(y-H*.4))/(W*.4))+rnd()*40;d.set([v,v-10*rnd(),v*.9,holes&&x<W*.1?0:255],(y*W+x)*4);}return d;};
 for(const [W,H,o,holes]of [[300,220,{amount:.4,seed:7}],[300,220,{amount:.9,seed:7,unit:1.8}],[180,240,{amount:.6,seed:21},true],[1250,900,{amount:.5,seed:4}]]){
  const d=photo(W,H,holes),first=Texture.apply({data:d.slice(),width:W,height:H},o).data,again=Texture.apply({data:d.slice(),width:W,height:H},o).data;assert.ok(Buffer.from(first.buffer).equals(Buffer.from(again.buffer)),'lần sau phải y như lần đầu');h.update(first);
 }
 assert.equal(h.digest('hex').slice(0,24),'d32a95b65502ce0413074023');
});

/* ---------- v246: Giữ nếp (rescueFold) ---------- */
// Cảnh đêm: trời gần đen, một dải người tối vừa, một ngọn đèn sáng.
function nightScene(){const W=320,H=240,d=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,lamp=(x-250)**2+(y-40)**2<900,man=x>110&&x<190&&y>90,c=lamp?[250,240,205]:man?[92,74,62]:[30+(x%7),31+(y%5),36];d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;}return{data:d,width:W,height:H};}
const mean=(img,x0,y0,x1,y1)=>{let s=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){s+=luma(img.data,(y*img.width+x)*4);n++;}return s/n;};
test('v246: without rescueFold the rescue is exactly what it was, and every curated colour has it on',()=>{
 for(const o of [{light:1},{light:1,deep:.55},{light:.6,deep:1,sharp:.4}]){const a=scene(320,240,{gain:.4}),b=copy(a);Rescue.apply(a,o);Rescue.apply(b,{...o,fold:0});assert.deepEqual(b.data,a.data);}
 assert.equal(Rescue.defaults.rescueFold,0);assert.ok(Curated.items.length>=23);for(const r of Curated.items)assert.equal(r.p.rescueFold,1,r.id);
 for(const r of Catalog.additions)assert.ok(!r.p?.rescueFold,r.id);assert.doesNotMatch(read('dist/darkroom/preset-catalog.js'),/rescueFold/);
});
test('v246: at night the sky stays night',()=>{
 const src=nightScene(),old=copy(src),now=copy(src);assert.ok(Rescue.nightOf(Rescue.meter(src))>.5);Rescue.apply(old,{light:1,deep:.55});Rescue.apply(now,{light:1,deep:.55,fold:1});
 const sky=i=>mean(i,10,10,90,80);assert.ok(sky(now)<sky(old)-.08,[sky(src),sky(old),sky(now)].map(v=>v.toFixed(3)).join(' → '));assert.ok(mean(now,120,110,180,230)>=mean(src,120,110,180,230)-.005,'the person is not darker');
});
test('v246: folds on a bright cloth keep their depth while the photo is lifted',()=>{
 const W=360,H=270,d=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,cloth=x>200&&y>60,v=cloth?168+14*Math.sin(x/4):52+8*Math.sin(x/9+y/7);d[i]=v;d[i+1]=v*.98;d[i+2]=v*.95;d[i+3]=255;}
 const src={data:d,width:W,height:H},old=copy(src),now=copy(src),depth=img=>{let lo=1,hi=0;for(let x=250;x<330;x++){const l=mean(img,x,120,x+1,200);lo=Math.min(lo,l);hi=Math.max(hi,l);}return hi-lo;};
 Rescue.apply(old,{light:1});Rescue.apply(now,{light:1,fold:1});assert.ok(depth(now)>depth(old),'fold depth '+depth(src).toFixed(3)+' → '+depth(old).toFixed(3)+' → '+depth(now).toFixed(3));assert.ok(mean(now,20,20,180,250)>mean(src,20,20,180,250)+.03,'the dark part is still lifted');
});
