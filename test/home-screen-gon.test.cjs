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
 assert.match(gon.start_url,/[?&]bo-loc=gon/);assert.notEqual(gon.id,main.id,'a separate home-screen app');assert.equal(gon.short_name,'RAY Gọn màu');assert.equal(gon.scope,main.scope);assert.deepEqual(gon.icons,main.icons);
 for(const s of gon.shortcuts)assert.match(s.url,/bo-loc=gon/);assert.equal(main.start_url,'./#home','the original 90-colour app is unchanged');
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
