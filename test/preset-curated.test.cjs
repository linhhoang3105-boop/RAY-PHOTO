/* v125: bản Gọn màu — 90 màu gom thành 25 màu sắc nét, đậm đà + Gốc (v254, v257: thêm 3 màu dựng theo ảnh mẫu); bản 90 màu không đổi. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,DOMMatrix}=require('@napi-rs/canvas');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,'dist/darkroom',n),'utf8');
const Catalog=require('../dist/darkroom/preset-catalog.js'),Curated=require('../dist/darkroom/preset-curated.js');
const rolls=()=>vm.runInNewContext('('+read('index.html').match(/const ROLLS = (\[[\s\S]*?\n\]);/)[1]+')');
test('every one of the 89 colors (plus Gốc) belongs to exactly one curated color and the full catalog is unchanged',()=>{
 const full=Catalog.extend(rolls()),list=Catalog.curated(rolls());assert.equal(full.length,90);assert.equal(Catalog.mode(),'full');
 assert.equal(list.length,29);assert.equal(list[0].id,'goc');assert.equal(new Set(list.map(r=>r.id)).size,29);
 const seen=new Map();for(const r of Curated.items){assert.match(r.id,/^gon-/);assert.ok(Catalog.groupNames.includes(r.g),r.id);if(r.sample)assert.equal(r.from.length,0,r.id+' is made after a sample photo');else assert.ok(r.from.includes(r.base),r.id+' base is one of its members');assert.ok(r.name&&r.description.length>20);for(const id of r.from){assert.ok(!seen.has(id),id+' only in one curated color');seen.set(id,r.id);}}
 assert.deepEqual([...seen.keys()].sort(),full.filter(r=>r.id!=='goc').map(r=>r.id).sort(),'all 89 colors are covered');
 assert.deepEqual(list.map(r=>Catalog.groupOf(r)),[...list.map(r=>Catalog.groupOf(r))].sort((a,b)=>Catalog.groupNames.indexOf(a)-Catalog.groupNames.indexOf(b)),'grouped in catalog order');
});
test('each curated color is the crisper, richer version of its representative color',()=>{
 const byId=new Map(Catalog.extend(rolls()).map(r=>[r.id,r])),n=(p,k)=>Number(p[k]||0);
 for(const r of Curated.items.filter(r=>!r.sample)){const base=byId.get(r.base).p,p=r.p;if(base.rayThuNhat){assert.equal(p.rayThuNhat,1);assert.ok(p.detail>=.2);continue;}
  if(n(base,'contrast')>=0)assert.ok(n(p,'contrast')>n(base,'contrast'),r.id+' contrast');else assert.ok(n(p,'contrast')>n(base,'contrast'),r.id+' less flat');
  // v239: màu đặc nằm trong cuộn phim (rayMatchLook), không còn kéo thanh Độ bão hòa và Nhiệt độ cho cả khung: vùng trắng sạch hơn,
  // giống ảnh phim mẫu. Thanh màu chỉ còn giữ đúng chiều ấm/lạnh của màu gốc, không mạnh hơn.
  if(n(base,'sat')>-.5)assert.ok(n(p,'sat')>Math.min(0,n(base,'sat')),r.id+' not washed out');if(!p.rayNangPho)assert.ok(p.rayMatchLook?.length>=105,r.id+' colour comes from the film stock');
  for(const k of ['lift','halation','glow','grain','dust','leak','ca'])assert.ok(n(p,k)<=n(base,k)+1e-9,r.id+' '+k);
  assert.ok(!p.soft,r.id+' no softening');assert.ok(p.detail>=.22,r.id+' detail');// v246: Nắng Phố có máy màu riêng, chỉ thêm một chút ấm (0,03) để không lẫn với Tương phản GR.
  if(p.rayNangPho)assert.ok(n(p,'temp')>=0&&n(p,'temp')<=.03+1e-9,r.id+' only a hint of warmth');else assert.ok(n(p,'temp')*n(base,'temp')>=0&&Math.abs(n(p,'temp'))<=Math.abs(n(base,'temp'))+1e-9,r.id+' keeps its warm or cool side');
  if(r.id!=='gon-polaroid')assert.equal(p.frame,'none');}
});
function harness(){
 const script=read('index.html').match(/<script>([\s\S]*?)<\/script>/)[1].split('/* ============ nối dây giao diện ============ */')[0],make=()=>createCanvas(1,1);
 const h={DOMMatrix,document:{createElement:make,body:{classList:{contains:()=>false}}},view:{},beautyApply(){},BEAUTY:{peek:false,values:{},people:[],ready:{},maps:null,faces:[]}};h.window=h;vm.createContext(h);vm.runInContext(script,h);
 for(const n of ['tone-core.js','ray-preset-thu-nhat.js','thu-nhat-adapter.js','clarity-core.js','clarity-adapter.js','ray-film-looks.js','color-match-core.js','film-looks-adapter.js'])vm.runInContext(read(n),h);vm.runInContext('this.e={P,render};',h);const defaults={...h.e.P,stamp:false,frame:'none'};
 return(src,p={})=>{Object.assign(h.e.P,defaults,p,{frame:'none'});const out=make();h.e.render(out,src);return out.getContext('2d').getImageData(0,0,out.width,out.height).data;};
}
test('curated colors stay visibly distinct from each other and from Gốc through the native renderer',()=>{
 const draw=harness(),lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,lab=(r,g,b)=>{const R=lin(r/255),G=lin(g/255),B=lin(b/255),l=Math.cbrt(.4122214708*R+.5363325363*G+.0514459929*B),m=Math.cbrt(.2119034982*R+.6806995451*G+.1073969566*B),s=Math.cbrt(.0883024619*R+.2817188376*G+.6299787005*B);return[.2104542553*l+.7936177850*m-.0040720468*s,1.9779984951*l-2.4285922050*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s];};
 const colors=[];for(let h=0;h<360;h+=45)for(const [s,l] of [[.6,.35],[.5,.55],[.4,.75]]){const a=s*Math.min(l,1-l),f=k=>{const t=(k+h/30)%12;return Math.round((l-a*Math.max(-1,Math.min(t-3,9-t,1)))*255);};colors.push([f(0),f(8),f(4)]);}colors.push([224,172,150],[140,96,76]);for(let i=0;i<6;i++){const v=20+i*44;colors.push([v,v,v]);}
 const P=10,W=colors.length*P,src=createCanvas(W,P),ctx=src.getContext('2d');colors.forEach((c,i)=>{ctx.fillStyle=`rgb(${c})`;ctx.fillRect(i*P,0,P,P);});
 const sig=p=>{const d=draw(src,{...p,grain:0,vignette:0,leak:0,dust:0,ca:0});return colors.map((_,i)=>{const k=((P>>1)*W+i*P+(P>>1))*4;return lab(d[k],d[k+1],d[k+2]);});};
 const list=[{id:'goc',p:{}},...Curated.items].map(r=>({id:r.id,s:sig(r.p)}));let nearest=Infinity,pair='';
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const d=list[i].s.reduce((n,a,k)=>n+Math.hypot(a[0]-list[j].s[k][0],a[1]-list[j].s[k][1],a[2]-list[j].s[k][2]),0)/colors.length;if(d<nearest){nearest=d;pair=list[i].id+' ~ '+list[j].id;}}
 assert.ok(nearest>.012,'nearest curated pair '+pair+' = '+nearest.toFixed(4));
});
test('curated colors validate in recipes and shared codes like the original colors',async()=>{
 const Rules=await import('../dist/darkroom/preset-rules.mjs'),{bases}=await import('../dist/darkroom/preset-bases.mjs');
 for(const r of Curated.items){assert.ok(bases.some(b=>b.id===r.id),r.id+' in bases');const recipe=Rules.capture({p:{...Rules.defaults,...r.p,rayBasePreset:r.id},layers:[],preset:r.name},'Thử '+r.name);assert.equal(recipe.layerMeta[0].basePreset,r.id);assert.doesNotThrow(()=>Rules.validateShared(JSON.parse(JSON.stringify(recipe))));}
});
test('the Gọn màu build is a separate site: curated filter set, curated home list, its own cache and app name',async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ray-gon-')),src=path.join(tmp,'src'),web=path.join(tmp,'web');
 const files=['index.html','sw.js','manifest.webmanifest','presets.json','presets-gon-mau.json','darkroom/index.html','darkroom/filter-set.js','darkroom/preset-catalog.js','darkroom/preset-curated.js','darkroom/runtime-profile.js','darkroom/quality-core.js'];
 for(const f of files){fs.mkdirSync(path.dirname(path.join(src,'dist',f)),{recursive:true});fs.copyFileSync(path.join(root,'dist',f),path.join(src,'dist',f));}fs.copyFileSync(path.join(root,'package.json'),path.join(src,'package.json'));
 const {buildCurated}=await import('../scripts/build-curated-web.mjs'),result=await buildCurated({root:src,web});assert.equal(result.presets,29);
 const out=path.join(web,'gon-mau'),txt=f=>fs.readFileSync(path.join(out,f),'utf8');
 const ctx={};vm.runInNewContext(txt('darkroom/filter-set.js'),ctx);assert.equal(ctx.RAY_FILTER_SET,'curated');
 const fullCtx={};vm.runInNewContext(read('filter-set.js'),fullCtx);assert.equal(fullCtx.RAY_FILTER_SET,'full');
 const home=JSON.parse(txt('presets.json'));assert.equal(home.length,29);assert.ok(home.every(r=>r.id==='goc'||r.id.startsWith('gon-')));
 assert.match(txt('sw.js'),/const CACHE='ray-gon-mau-/);assert.match(txt('sw.js'),/k\.startsWith\('ray-gon-mau-'\)/);assert.doesNotMatch(txt('sw.js'),/startsWith\('ray-photo-'\)/);
 const manifest=JSON.parse(txt('manifest.webmanifest'));assert.equal(manifest.short_name,'RAY Gọn màu');assert.notEqual(manifest.id,'/');assert.match(txt('index.html'),/<title>[^<]*Gọn màu<\/title>/);
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'dist/presets.json'),'utf8')).length,90,'the 90-color site keeps its list');
 fs.rmSync(tmp,{recursive:true,force:true});
});

test('the Gọn màu link opens the same app with the curated set for the whole tab, and the full set stays the default',()=>{
 const code=read('filter-set.js'),run=(search,stored=null,preset)=>{const store=new Map(stored?[['ray-filter-set',stored]]:[]),ctx={URLSearchParams,location:{search},sessionStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},...(preset?{RAY_FILTER_SET:preset}:{})};vm.runInNewContext(code,ctx);return{set:ctx.RAY_FILTER_SET,stored:store.get('ray-filter-set')};};
 assert.equal(run('').set,'full');assert.deepEqual(run('?bo-loc=gon'),{set:'curated',stored:'curated'});assert.equal(run('?studio=1','curated').set,'curated','the editor frame in the same tab keeps the curated set');
 assert.deepEqual(run('?bo-loc=day-du','curated'),{set:'full',stored:'full'});assert.equal(run('',null,'curated').set,'curated','a static Gọn màu build stays curated');
 const redirect=fs.readFileSync(path.join(root,'gon-mau/index.html'),'utf8');assert.match(redirect,/url=\.\.\/dist\/gon\.html#home/);assert.match(redirect,/location\.replace\('\.\.\/dist\/gon\.html'/);
 const home=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');assert.ok(home.indexOf('darkroom/filter-set.js')>-1&&home.indexOf('darkroom/filter-set.js')<home.indexOf('studio.js'),'home reads the filter set before listing colors');
 assert.match(fs.readFileSync(path.join(root,'dist/studio.js'),'utf8'),/RAY_FILTER_SET==='curated'\?'presets-gon-mau\.json':'presets\.json'/);
 const list=JSON.parse(fs.readFileSync(path.join(root,'dist/presets-gon-mau.json'),'utf8'));assert.equal(list.length,29);assert.deepEqual(list.map(r=>r.id),Catalog.curated(rolls()).map(r=>r.id));
});

test('v178: the home colour cards are never empty: the Gọn màu list fills its six cards, the 90-colour list keeps its own six',()=>{
 // The card choice in dist/studio.js, run on both lists (the Gọn màu ids carry 'gon-', so the 90-colour ids found none).
 const shell=fs.readFileSync(path.join(root,'dist/studio.js'),'utf8'),body=shell.match(/function renderFilmCards\(\)\{([\s\S]*?)\$\('filmCards'\)\.replaceChildren\(\);/)[1];
 const choose=list=>[...vm.runInNewContext(body+';chosen.map(r=>r.id)',{rolls:list})];
 const full=JSON.parse(fs.readFileSync(path.join(root,'dist/presets.json'),'utf8')),gon=JSON.parse(fs.readFileSync(path.join(root,'dist/presets-gon-mau.json'),'utf8'));
 assert.deepEqual(choose(full),['trongveo','ngocdiep','trongxanh','tanhoc','portra400','gold200'],'the 90-colour home is unchanged');
 const cards=choose(gon);assert.equal(cards.length,6);assert.equal(new Set(cards).size,6);assert.equal(cards[0],'gon-trongveo','a featured colour that has a Gọn màu version keeps its place');
 for(const id of cards){assert.match(id,/^gon-/);assert.ok(gon.some(r=>r.id===id));}
});

test('v241: warm film colours are clearly warm again, the cool ones stay cool, and night colours keep the darkest blacks',()=>{
 const draw=harness(),W=[90,140,190],src=createCanvas(W.length*60,60),x=src.getContext('2d');W.forEach((v,i)=>{x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(i*60,0,60,60);});
 // Độ ấm của ba bậc xám (đỏ trừ lam) sau khi chạy đủ thanh trượt và cuộn phim. v239 làm Portra còn 27/32/30, v238 là 31/57/66.
 const warmth=id=>{const p=Curated.items.find(r=>r.id===id).p,d=draw(src,{...p,grain:0,vignette:0,rescueLight:0,rescueSharp:0,filmTex:0,flash:0});return W.map((v,i)=>{const k=(30*src.width+i*60+30)*4;return d[k]-d[k+2];});};
 const said=[];for(const [id,mid,high]of [['gon-portra',31,42],['gon-vang',50,68],['gon-caphe',38,48],['gon-hk',40,58],['gon-nguocnang',44,60],['gon-dienanh',26,40],['gon-pastel',24,34],['gon-polaroid',23,35],['gon-demflash',22,24]]){const w=warmth(id);said.push(id+' '+w);assert.ok(w[1]>=mid&&w[2]>=high,id+' warm '+w);}
 for(const id of ['gon-lamtroi','gon-cinestill','gon-suonglanh','gon-ccd']){const w=warmth(id);assert.ok(w[0]<-5&&w[1]<-8,id+' cool '+w);}
 const v=warmth('gon-vang'),p=warmth('gon-portra');assert.ok(v[2]>p[2]+15,'Vàng hoài cổ is much more golden than Portra ấm: '+v+' / '+p);
 for(const r of Curated.items){const night=['gon-demflash','gon-flash','gon-hkdem','gon-cuaso'].includes(r.id);/* v254: Bên cửa sổ là phòng tối, bóng tối phải giữ dày */assert.ok(night?r.p.rescueDeep===1:r.p.rescueDeep>.4&&r.p.rescueDeep<.7,r.id+' rescueDeep '+r.p.rescueDeep);}
});

test('v241: the layer panel carries the same colours, so it must be rebuilt whenever a colour changes (scripts/build-layer-inspector.mjs)',()=>{
 const built=fs.readFileSync(path.join(__dirname,'../dist/darkroom/layer-inspector.js'),'utf8');
 for(const r of Curated.items){const at=built.match(new RegExp('id:"'+r.id+'",names:\\[[^\\]]*\\](?:,renamed:!0)?,p:(\\{[^}]*\\})'));assert.ok(at,r.id+' in the layer panel');
  const p=vm.runInNewContext('('+at[1]+')');assert.equal(String(p.rayMatchLook||''),String(r.p.rayMatchLook||''),r.id+' film stock');for(const k of ['temp','tint','split','contrast','sat','lift'])assert.equal(Number(p[k]||0),Number(r.p[k]||0),r.id+' '+k);}
});
