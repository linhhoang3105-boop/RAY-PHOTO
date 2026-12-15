/* v190: bản Gọn màu — 25 màu được nâng cấp màu phim (cuộn phim OKLab chạy trên bảng tra 3D của RayFilmLooks).
   Chỉ bản 25 màu đổi; bộ 90 màu giữ nguyên từng con số. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,DOMMatrix}=require('@napi-rs/canvas');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,'dist/darkroom',n),'utf8');
const Catalog=require('../dist/darkroom/preset-catalog.js'),Curated=require('../dist/darkroom/preset-curated.js'),Match=require('../dist/darkroom/color-match-core.js'),Looks=require('../dist/darkroom/ray-film-looks.js');
const rolls=()=>vm.runInNewContext('('+read('index.html').match(/const ROLLS = (\[[\s\S]*?\n\]);/)[1]+')');
const OWN_ENGINE=new Set(['gon-thunhat','gon-nangpho']),MONO=new Set(['gon-denrang','gon-sepia']);
const lookOf=r=>{const id=Match.id(r.p.rayMatchLook);Looks.LOOKS[id]=Match.decode(r.p.rayMatchLook);return Looks.LOOKS[id];};
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
function oklab(r,g,b){const R=lin(r),G=lin(g),B=lin(b),l=Math.cbrt(.4122214708*R+.5363325363*G+.0514459929*B),m=Math.cbrt(.2119034982*R+.6806995451*G+.1073969566*B),s=Math.cbrt(.0883024619*R+.2817188376*G+.6299787005*B);return[.2104542553*l+.7936177850*m-.0040720468*s,1.9779984951*l-2.4285922050*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s];}
const hue=([,a,b])=>(Math.atan2(b,a)*180/Math.PI+360)%360,chroma=([,a,b])=>Math.hypot(a,b);

test('23 of the 25 Gọn màu colours carry their own film stock; Thu Nhật and Nắng Phố keep their engines; the 90 colours carry none',()=>{
 const withFilm=Curated.items.filter(r=>r.p.rayMatchLook);
 assert.equal(withFilm.length,23);assert.deepEqual(Object.keys(Curated.FILM).sort(),withFilm.map(r=>r.id).sort());
 for(const r of Curated.items)if(OWN_ENGINE.has(r.id))assert.ok(!r.p.rayMatch&&!r.p.rayMatchLook,r.id);
 for(const r of withFilm){assert.equal(r.p.rayMatch,1,r.id);assert.ok(Match.valid(r.p.rayMatchLook),r.id+' valid look');assert.ok(Object.isFrozen(r.p.rayMatchLook),r.id+' shared look is read-only');assert.match(r.description,/ Màu phim: .+\.$/,r.id);}
 assert.equal(new Set(withFilm.map(r=>Match.id(r.p.rayMatchLook))).size,23,'every stock is its own');
 assert.deepEqual(Curated.film(Curated.FILM['gon-portra']),[...Curated.items.find(r=>r.id==='gon-portra').p.rayMatchLook],'the stored look is the one built from the readable recipe');
 for(const r of Catalog.extend(rolls()))assert.ok(!('rayMatch' in r.p)&&!('rayMatchLook' in r.p),r.id+' (90 colours) unchanged');
 // Trang chủ bản Gọn màu và danh sách nền (công thức, mã chia sẻ) lấy đúng bản mới.
 const home=JSON.parse(fs.readFileSync(path.join(root,'dist/presets-gon-mau.json'),'utf8'));
 for(const r of withFilm)assert.equal(home.find(h=>h.id===r.id).description,r.description,r.id+' home description');
 const bases=fs.readFileSync(path.join(root,'dist/darkroom/preset-bases.mjs'),'utf8');for(const r of withFilm)assert.ok(bases.includes(JSON.stringify(r.p.rayMatchLook)),r.id+' in preset-bases');
});

test('film character: highlights roll off instead of clipping, shadows keep detail, neon pinks calm down and skin keeps its hue',()=>{
 for(const r of Curated.items.filter(r=>r.p.rayMatchLook)){
  const look=lookOf(r),g=(c,s=1)=>Looks.grade(look,c[0],c[1],c[2],s),L=c=>oklab(...c)[0];
  const white=g([1,1,1]),deep=[.1,.1,.1],deepOut=g(deep);
  assert.ok(L(white)<.995,r.id+' white rolls off ('+L(white).toFixed(3)+')');
  assert.ok(L(g([.92,.92,.92]))>L(g([.85,.85,.85]))+.02,r.id+' highlight steps stay separate');
  assert.ok(L(deepOut)>=L(deep)-.03,r.id+' deep shadows are not crushed');
  if(MONO.has(r.id))continue;
  const pink=[1,.08,.58];assert.ok(chroma(oklab(...g(pink)))<chroma(oklab(...pink)),r.id+' neon pink calmer');
  const skin=[224/255,172/255,150/255],before=hue(oklab(...skin)),after=hue(oklab(...g(skin)));
  assert.ok(Math.abs(((after-before+540)%360)-180)<8,r.id+' skin hue kept ('+before.toFixed(1)+'° → '+after.toFixed(1)+'°)');
  assert.ok(Math.abs(L(g(skin))-L(skin))<.05,r.id+' skin brightness kept');
 }
});

test('the film stock is what the editor renders: the adapter picks the look from P and the strength slider fades it',()=>{
 const script=read('index.html').match(/<script>([\s\S]*?)<\/script>/)[1].split('/* ============ nối dây giao diện ============ */')[0],make=()=>createCanvas(1,1);
 const h={DOMMatrix,document:{createElement:make,body:{classList:{contains:()=>false}}},view:{},beautyApply(){},BEAUTY:{peek:false,values:{},people:[],ready:{},maps:null,faces:[]}};h.window=h;vm.createContext(h);vm.runInContext(script,h);
 for(const n of ['tone-core.js','ray-preset-thu-nhat.js','thu-nhat-adapter.js','clarity-core.js','clarity-adapter.js','ray-film-looks.js','color-match-core.js','film-looks-adapter.js'])vm.runInContext(read(n),h);vm.runInContext('this.e={P,render};',h);
 const defaults={...h.e.P,stamp:false,frame:'none'},src=createCanvas(48,8),ctx=src.getContext('2d');
 for(let i=0;i<48;i++){ctx.fillStyle=`hsl(${i*7.5},70%,${20+i}%)`;ctx.fillRect(i,0,1,8);}
 const draw=p=>{Object.assign(h.e.P,defaults,p,{frame:'none',grain:0,dust:0,vignette:0,leak:0,ca:0});const out=make();h.e.render(out,src);return out.getContext('2d').getImageData(0,0,48,8).data;};
 const diff=(a,b)=>{let s=0;for(let i=0;i<a.length;i+=4)s+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);return s/(a.length/4)/3;};
 for(const id of ['gon-portra','gon-fujiluc','gon-hk']){
  const r=Curated.items.find(x=>x.id===id),full=draw(r.p),none=draw({...r.p,rayMatch:0}),half=draw({...r.p,rayMatch:.5});
  assert.ok(diff(full,none)>1.5,id+' film visibly applied ('+diff(full,none).toFixed(2)+')');
  assert.ok(diff(half,none)>.2&&diff(half,none)<diff(full,none),id+' half strength sits between');
 }
});
