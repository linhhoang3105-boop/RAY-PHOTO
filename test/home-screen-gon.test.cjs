/* v132: "Thêm vào Màn hình chính" từ bản Gọn màu mở đúng 25 màu (app ngoài màn hình chính không mang lựa chọn từ trình duyệt). */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
function page({search='',session={},built=false,href='https://x.test/RAY-PHOTO/dist/'+search+'#home'}={}){
 const attrs={link:{href:'manifest.webmanifest'},meta:{content:'RAY PHOTO'}},replaced=[];
 const el=k=>({getAttribute:n=>attrs[k][n],setAttribute:(n,v)=>{attrs[k][n]=v;}});
 const store={...session},root={location:{search,href},sessionStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},history:{state:null,replaceState:(s,t,u)=>replaced.push(u)},
  document:{title:'RAY PHOTO',readyState:'complete',querySelector:s=>s.startsWith('link')?el('link'):s.startsWith('meta')?el('meta'):null,addEventListener(){}},URL,URLSearchParams};
 if(built)root.RAY_FILTER_SET='curated';root.globalThis=root;vm.createContext(root);vm.runInContext(read('dist/darkroom/filter-set.js'),root);
 return{set:root.RAY_FILTER_SET,manifest:attrs.link.href,title:attrs.meta.content,replaced,store};
}
test('the Gọn màu manifest starts the home-screen app in the 25-colour set, separate from the original app',()=>{
 const main=JSON.parse(read('dist/manifest.webmanifest')),gon=JSON.parse(read('dist/manifest-gon-mau.webmanifest'));
 assert.equal(gon.start_url,'./gon.html#home','v252: a page of its own');assert.notEqual(gon.id,main.id,'a separate home-screen app');assert.equal(gon.short_name,'RAY Gọn màu');assert.equal(gon.scope,main.scope);assert.deepEqual(gon.icons,main.icons);
 for(const s of gon.shortcuts)assert.match(s.url,/^\.\/gon\.html#/);assert.equal(main.start_url,'./#home','the original 90-colour app is unchanged');
 assert.ok(read('dist/sw.js').includes("'manifest-gon-mau.webmanifest'"),'cached for offline launches');
 assert.match(read('gon-mau/index.html'),/<link rel="manifest" href="\.\.\/dist\/manifest-gon-mau\.webmanifest">/);
});
test('pages in the Gọn màu set point to that manifest and keep ?bo-loc=gon in their address; other sets are untouched',()=>{
 const gon=page({search:'?bo-loc=gon'});assert.equal(gon.set,'curated');assert.equal(gon.manifest,'manifest-gon-mau.webmanifest');assert.equal(gon.title,'RAY Gọn màu');assert.deepEqual(gon.replaced,[],'address already marked');
 const session=page({session:{'ray-filter-set':'curated'},href:'https://x.test/RAY-PHOTO/dist/darkroom/index.html'});assert.equal(session.set,'curated');assert.equal(session.manifest,'manifest-gon-mau.webmanifest');assert.equal(session.replaced.length,1);assert.match(session.replaced[0],/darkroom\/index\.html\?bo-loc=gon$/,'editor address gains the marker');
 const full=page();assert.equal(full.set,'full');assert.equal(full.manifest,'manifest.webmanifest');assert.equal(full.title,'RAY PHOTO');assert.deepEqual(full.replaced,[]);
 const back=page({search:'?bo-loc=day-du',session:{'ray-filter-set':'curated'}});assert.equal(back.set,'full');assert.equal(back.manifest,'manifest.webmanifest');assert.equal(back.store['ray-filter-set'],'full');
 const built=page({built:true});assert.equal(built.set,'curated');assert.equal(built.manifest,'manifest.webmanifest','static Gọn màu build keeps its own curated manifest');assert.deepEqual(built.replaced,[]);
});

test('v252: gon.html is the home page with the 25-colour manifest and name already in its HTML',async()=>{
 const {gonPage}=await import(require('node:url').pathToFileURL(path.join(__dirname,'../scripts/build-gon-page.mjs')).href),home=read('dist/index.html'),gon=read('dist/gon.html');
 assert.equal(gon,gonPage(home),'run node scripts/build-gon-page.mjs');assert.match(gon,/<link rel="manifest" href="manifest-gon-mau\.webmanifest">/);assert.doesNotMatch(gon,/href="manifest\.webmanifest"/);
 assert.match(gon,/<meta name="apple-mobile-web-app-title" content="RAY Gọn màu">/);assert.match(home,/<link rel="manifest" href="manifest\.webmanifest">/,'the 90-colour page is unchanged');assert.match(home,/content="RAY PHOTO">/);
 assert.ok(read('dist/sw.js').includes("'gon.html'"),'opens offline');assert.match(read('gon-mau/index.html'),/location\.replace\('\.\.\/dist\/gon\.html'/);
});
test('v252: each home page keeps its own set: gon.html is always 25, index.html goes on to it when the tab is in the 25-colour set',()=>{
 function open({mark,url,session}){const store={...session},gone=[],root={location:{search:new URL(url).search,href:url,replace:u=>gone.push(u)},sessionStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},history:{state:null,replaceState(){}},
   document:{title:'RAY PHOTO',readyState:'complete',documentElement:{dataset:{rayPage:mark}},querySelector:()=>null,addEventListener(){}},URL,URLSearchParams};
  root.globalThis=root;vm.createContext(root);vm.runInContext(read('dist/darkroom/filter-set.js'),root);return{set:root.RAY_FILTER_SET,gone,store};}
 const base='https://x.test/RAY-PHOTO/dist/';
 assert.deepEqual(open({mark:'gon',url:base+'gon.html#home'}),{set:'curated',gone:[],store:{'ray-filter-set':'curated'}},'a home-screen app starts with an empty session');
 assert.deepEqual(open({mark:'gon',url:base+'gon.html#home',session:{'ray-filter-set':'full'}}).set,'curated');
 assert.deepEqual(open({mark:'home',url:base+'#home'}),{set:'full',gone:[],store:{}},'the 90-colour link stays');
 assert.deepEqual(open({mark:'home',url:base+'?bo-loc=gon#home'}).gone,[base+'gon.html#home']);assert.deepEqual(open({mark:'home',url:base+'index.html',session:{'ray-filter-set':'curated'}}).gone,[base+'gon.html']);
 assert.deepEqual(open({mark:'gon',url:base+'gon.html?bo-loc=day-du#home'}).gone,[base+'#home']);
});
