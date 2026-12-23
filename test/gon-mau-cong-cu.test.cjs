/* v190 · bản Gọn màu (25 màu): Nhuộm tóc là tab riêng, Makeup chỉ giữ chi tiết gương mặt, Chỉnh dáng bỏ khỏi app
   (module riêng modules/chinh-dang). Bản 90 màu giữ nguyên công cụ cũ. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8');

function filterSet(search,session={}){
 const store={...session},html={dataset:{}},win={location:{search,href:'https://x.test/RAY-PHOTO/dist/'+search},sessionStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},history:{state:null,replaceState(){}},
  document:{title:'RAY PHOTO',readyState:'complete',documentElement:html,querySelector:()=>null,addEventListener(){}},URL,URLSearchParams};
 win.globalThis=win;vm.createContext(win);vm.runInContext(read('dist/darkroom/filter-set.js'),win);return{set:win.RAY_FILTER_SET,mark:html.dataset.rayFilterSet};
}

test('filter-set marks <html> with the active set so CSS can switch the Gọn màu tools',()=>{
 assert.deepEqual(filterSet('?bo-loc=gon'),{set:'curated',mark:'curated'});
 assert.deepEqual(filterSet(''),{set:'full',mark:'full'});
 assert.deepEqual(filterSet('',{'ray-filter-set':'curated'}),{set:'curated',mark:'curated'});
});

test('Gọn màu tabs: Nhuộm tóc right after Makeup, no Chỉnh dáng; the 90-colour app keeps Chỉnh dáng; Blur right after the film tab in both',()=>{
 const s=read('dist/darkroom/app-bridge.js');
 assert.ok(s.includes("curatedTools?['film','blur','adjust','sun','beauty','hair','background','remove','people','text']:['film','blur','adjust','sun','beauty','body','background','remove','people','text']"));
 assert.match(s,/if\(curatedTools\)\{toolLabels\.hair='Nhuộm tóc';delete toolLabels\.body;\}/,'showTools("body") falls back to Bộ lọc');
 assert.match(s,/curatedTools&&g\.id==='grpBody'\?true:/,'the Chỉnh dáng group never shows in Gọn màu');
 assert.match(s,/tool==='beauty'\|\|tool==='hair'\?g\.id!=='grpBeauty'/,'Nhuộm tóc reuses the recognition and people of the beauty group');
 assert.match(read('dist/darkroom/session.js'),/hair:'Nhuộm tóc'/);
});

test('Chỉnh dáng never warps the photo in Gọn màu: BODY.peek stays on there and works as before in the 90-colour set',()=>{
 const src=read('source/editor/body/10-warp.js'),line=src.split('\n').find(l=>l.includes('Object.defineProperty(BODY,"peek"'));
 assert.ok(line,'peek accessor');assert.ok(read('dist/darkroom/index.html').includes(line.trim()),'assembled into the editor');
 // Không có window (test Node chạy lõi dáng) vẫn đọc được: dùng globalThis.
 for(const [set,expect]of [['curated',[true,true]],['full',[false,true]],[undefined,[false,true]]]){
  const ctx=set?{RAY_FILTER_SET:set}:{};vm.createContext(ctx);
  const [a,b]=vm.runInContext('const BODY={parts:[],peek:false};'+line+'const a=BODY.peek;BODY.peek=true;const b=BODY.peek;BODY.peek=false;[a,b,BODY.peek]',ctx);
  assert.deepEqual([a,b],expect,String(set));
 }
 // Mọi lượt biến dạng dáng đều dừng khi peek đúng.
 assert.match(src,/function bodyWarp\(c, W, H\)\{\n  if\(BODY\.peek\) return;/);
 for(const f of ['contour-editor','line-editor'])assert.match(read('dist/darkroom/body-ai/'+f+'.js'),/!BODY\.peek&&source/,f);
});

test('Makeup in Gọn màu keeps only face details: no hair entry, direct chips to each face tool of the Lab',()=>{
 const s=read('dist/darkroom/makeup-lab-editor.js'),lab=read('source/makeup-lab/lab.js');
 assert.match(s,/if\(!\(curated&&key==='hair'\)\)navigation\.append\(button\)/);
 const chips=[...s.matchAll(/\['(\w+)','([^']+)'\]/g)].filter(m=>['finish','foundation','concealer','skintexture','brow','shadow','liner','lashes','lens','blush','contour','lip'].includes(m[1]));
 assert.equal(new Set(chips.map(m=>m[1])).size,12,'12 face tools: da · nền, mắt · mày, má · môi');
 for(const [,tab]of chips)assert.match(lab,new RegExp('(?:\\n |TABS\\.)'+tab+'(?::|=)\\{title:'),tab+' is a Lab tool');
 for(const [,tab]of chips)assert.doesNotMatch(lab,new RegExp("HIDDEN_TOOLS=new Set\\(\\[[^\\]]*'"+tab+"'"),tab+' is not a hidden Lab tool');
 assert.match(s,/chip\.onclick=\(\)=>\{chooseSection\(false\);return open\(tab,'makeup'\);\}/);
 assert.match(s,/hair=curated\?document\.body\.dataset\.editorTool==='hair':/,'the visible part follows the tab');
 assert.match(s,/\[data-tool="hair"\]'\)\?\.addEventListener\('click',\(\)=>\{openHair\(\);\}\)/,'Nhuộm tóc tab opens the hair tools, not the Lab');
 // Xóa ở tab Nhuộm tóc chỉ xóa các giá trị tóc.
 assert.match(s,/for\(const k of Object\.keys\(BEAUTY_DEFAULT\)\)if\(k\.startsWith\('hair'\)\)v\[k\]=BEAUTY_DEFAULT\[k\]/);
 const css=read('dist/darkroom/makeup-lab-editor.css');
 assert.match(css,/html\[data-ray-filter-set="curated"\] body\[data-editor-tool="hair"\] \.ray-makeup-navigation\{display:none!important\}/);
 assert.match(css,/html\[data-ray-filter-set="curated"\] #grpBody,html\[data-ray-filter-set="curated"\] \.editor-tabs \[data-tool="body"\]\{display:none!important\}/);
});

test('Makeup Lab in Gọn màu drops its hair entries and puts face groups right after AI / Look / Chỉnh tay',()=>{
 const s=read('source/makeup-lab/integration.js'),built=read('dist/darkroom/makeup-lab/app.mjs');
 assert.match(s,/window\.parent\.RAY_FILTER_SET==='curated'/);assert.match(s,/if\(rayCurated&&key==='hair'\)continue;/);assert.match(s,/if\(!rayCurated\)\{const nativeHair=/);
 assert.ok(built.includes("if(rayCurated&&key==='hair')continue;"),'built Lab is up to date');
 const css=read('dist/darkroom/makeup-lab/lab.css');
 assert.match(css,/\.ray-gon \.ray-makeup-access\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}/);
 assert.match(css,/\.ray-lab-fixed-shell\.ray-gon \.ray-lab-command-strip>\.tool-groups\{order:2\}/);
});

test('home page: Gọn màu shows a Nhuộm tóc card instead of Chỉnh dáng; 90 colours keep Chỉnh dáng',()=>{
 const html=read('dist/index.html'),css=read('dist/studio.css'),js=read('dist/studio.js');
 assert.match(html,/<button class="tool-card makeup-tool hair-tool" data-open-tool="hair" data-ray-set="curated">/);assert.match(html,/<symbol id="s-hair"/);
 assert.match(html,/data-open-tool="body"/,'the Chỉnh dáng card stays for the 90-colour app');
 assert.ok(css.includes('html:not([data-ray-filter-set="curated"]) [data-ray-set="curated"]{display:none!important}html[data-ray-filter-set="curated"] .body-tool{display:none!important}'));
 assert.match(js,/if\(window\.RAY_FILTER_SET==='curated'\)\{toolCopy\.beauty=.*toolCopy\.hair=\['Nhuộm tóc\.'/);
});

test('modules/chinh-dang documents the module and every file it names exists',()=>{
 const readme=read('modules/chinh-dang/README.md');assert.match(readme,/chưa hoàn thiện/i);
 const files=[...readme.matchAll(/`((?:source|dist)\/[^`]+\.(?:js|css|html|json))`/g)].map(m=>m[1]);
 assert.ok(files.length>=8,'lists the files');for(const f of files)assert.ok(fs.existsSync(path.join(root,f)),f);
 const map=JSON.parse(read('source/module-map.json')),body=map.modules.find(m=>m.id==='body');
 for(const f of body.sourceFiles){const name=path.basename(f,path.extname(f));assert.ok(readme.includes(name),'README covers '+f);}
});
