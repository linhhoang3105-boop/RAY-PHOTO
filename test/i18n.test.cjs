const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),table=JSON.parse(read('source/i18n/en.json')),keep=new Set(JSON.parse(read('source/i18n/giu-nguyen.json'))),code=read('dist/i18n.js');
const VI=/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i,NAMES=/Hải Phòng|Phố Cảng|Đà Lạt|Áo dài|ombré|Bạch Đằng/gi;
function pure(language='en'){const w={RAY_I18N_EN:table,localStorage:{getItem:()=>language}};w.window=w;w.parent=w;vm.runInNewContext(code,w);return w.RayI18n;}

test('dist/i18n-en.js is built from source/i18n/en.json, and every slot of a sentence survives translation',()=>{
 execFileSync(process.execPath,[path.join(root,'scripts/build-i18n.mjs'),'--check'],{stdio:'pipe'});
 for(const [vi,en]of Object.entries(table)){assert.ok(en.trim(),vi);assert.doesNotMatch(en.replace(NAMES,''),VI,'English without leftovers: '+en);}
});

test('every Vietnamese text in the app, in every form its code can put together, reads fully in English',async()=>{
 const {texts}=await import('../scripts/i18n-texts.mjs'),I=pure(),missing=[];const found=texts(root,{every:true});assert.ok(found.size>5000);
 for(const [text,file]of found){if(keep.has(text))continue;const shown=I.t(text.replace(/\{\d+\}/g,'7'));if(VI.test(shown.replace(NAMES,'')))missing.push(file+': '+text+' → '+shown);}
 assert.deepEqual(missing,[],'add these to source/i18n/en.json, then npm run i18n:build');
});

test('sentences put together at run time: numbers, names, several sentences, letter case, one of a thing',()=>{
 const I=pure(),t=I.t;
 assert.equal(t('Bộ lọc'),'Filters');assert.equal(t('  Lưu ảnh\n'),'  Save photo\n','spaces round a label stay');
 assert.equal(t('Đã thêm 3 ảnh. Bấm Xem chuyển động để phát cả khung.'),'Added 3 photos. Tap Play motion to play the whole frame.');
 assert.equal(t('Đã thêm 1 ảnh.'),'Added 1 photo.');assert.equal(t('Người 2'),'Person 2');assert.equal(t('Tắt vệt nắng'),'Turn off sunbeam');assert.equal(t('Tự động (Thu)'),'Automatic (Autumn)','a word without marks inside brackets');assert.equal(t('(IMG 12)'),'(IMG 12)');
 assert.equal(t('Đã cập nhật công thức “Da Đà Lạt”.'),'Recipe “Da Đà Lạt” updated.','a name the person typed stays as typed');
 assert.equal(t('Bữa cơm nhà Bà Ngoại'),'Bữa cơm nhà Bà Ngoại');assert.equal(t('IMG_7199.HEIC'),'IMG_7199.HEIC');assert.equal(t(''),'');assert.equal(t(null),null);
 const vi=pure('vi');assert.equal(vi.language,'vi');assert.equal(vi.t('Bộ lọc'),'Bộ lọc');
});

// Just enough of a page: text, attributes, a mutation observer that reports when told to.
function page(language){
 const queue=[];let observer=null;const report=r=>{if(observer)queue.push(r);};
 class Node{constructor(type){this.nodeType=type;this.parentNode=null;this.childNodes=[];}get parentElement(){return this.parentNode?.nodeType===1?this.parentNode:null;}get firstChild(){return this.childNodes[0]||null;}get nextSibling(){const all=this.parentNode?.childNodes||[];return all[all.indexOf(this)+1]||null;}get isConnected(){for(let n=this;n;n=n.parentNode)if(n===doc)return true;return false;}
  append(...nodes){for(const n of nodes){n.parentNode=this;this.childNodes.push(n);report({type:'childList',target:this,addedNodes:[n]});}}get textContent(){return this.nodeType===3?this._data:this.childNodes.map(c=>c.textContent).join('');}set textContent(v){this.childNodes=[];if(v)this.append(new Text(v));}}
 class Text extends Node{constructor(v){super(3);this._data=v;}get data(){return this._data;}set data(v){this._data=v;report({type:'characterData',target:this});}}
 class Element extends Node{constructor(tag){super(1);this.nodeName=tag.toUpperCase();this.map=new Map();this.dataset={};}hasAttribute(k){return this.map.has(k);}getAttribute(k){return this.map.get(k)??null;}setAttribute(k,v){this.map.set(k,String(v));report({type:'attributes',target:this,attributeName:k});}get isContentEditable(){return false;}closest(q){for(let n=this;n?.nodeType===1;n=n.parentNode)if(q.includes('[data-no-i18n]')&&n.map.has('data-no-i18n')||/script/.test(q)&&/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.nodeName))return n;return null;}}
 class HTMLElement extends Element{get title(){return this.getAttribute('title')||'';}set title(v){this.setAttribute('title',v);}}
 class Document extends Node{constructor(){super(9);this.readyState='complete';this.listeners={};}get title(){return'';}querySelector(){return null;}querySelectorAll(){return[];}addEventListener(k,f){(this.listeners[k]??=[]).push(f);}dispatchEvent(e){for(const f of this.listeners[e.type]||[])f(e);}}
 const doc=new Document(),html=new HTMLElement('html');doc.append(html);doc.documentElement=html;const store={'ray-language':language};
 const w={document:doc,Node,Element,HTMLElement,Document,RAY_I18N_EN:table,frames:[],CustomEvent:class{constructor(type,o){this.type=type;this.detail=o.detail;}},MutationObserver:class{constructor(f){this.f=f;}observe(){observer=this;}takeRecords(){return queue.splice(0);}},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},alert:m=>{w.said=m;}};w.window=w;w.parent=w;w.top=w;
 vm.runInNewContext(code,w);const flush=()=>{const r=queue.splice(0);if(r.length&&observer)observer.f(r);};
 const make=(tag,text,attrs={})=>{const e=new HTMLElement(tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text)e.append(new Text(text));return e;};
 return{w,doc,html,store,flush,make,shown:e=>e.childNodes.map(c=>c._data??'').join('')};
}

test('switching on a live page: labels change, code still reads the Vietnamese, and switching back restores every word',async()=>{
 const p=page('vi'),save=p.make('button','Lưu ảnh',{title:'Lưu ảnh','aria-label':'Lưu ảnh'}),own=p.make('p','Bộ lọc',{'data-no-i18n':''}),box=p.make('textarea','Bộ lọc',{placeholder:'Tên công thức'});p.html.append(save,own,box);
 assert.equal(await p.w.RayI18n.set('en'),'en');assert.equal(p.store['ray-language'],'en');assert.equal(p.html.lang,'en');
 assert.equal(p.shown(save),'Save photo');assert.equal(save.map.get('aria-label'),'Save photo','what a screen reader hears');assert.equal(p.shown(own),'Bộ lọc','marked parts stay');assert.equal(p.shown(box),'Bộ lọc','typed text stays');assert.equal(box.map.get('placeholder'),table['Tên công thức']);
 assert.equal(save.textContent,'Lưu ảnh');assert.equal(save.title,'Lưu ảnh');assert.equal(save.getAttribute('aria-label'),'Lưu ảnh','logic and saved layers do not depend on the language');
 const late=p.make('span','Người 3');p.html.append(late);p.flush();assert.equal(p.shown(late),'Person 3');late.textContent='Đang nhận diện…';p.flush();assert.equal(p.shown(late),table['Đang nhận diện…']);
 p.w.alert('Lưu ảnh');assert.equal(p.w.said,'Save photo');
 await p.w.RayI18n.set('vi');assert.equal(p.shown(save),'Lưu ảnh');assert.equal(save.map.get('title'),'Lưu ảnh');assert.equal(p.shown(late),'Đang nhận diện…');assert.equal(p.html.lang,'vi');p.w.alert('Lưu ảnh');assert.equal(p.w.said,'Lưu ảnh');
});

test('Vietnamese costs nothing: no dictionary, no observer; every page can switch; both switches are there',()=>{
 const p=page('vi');assert.equal(p.w.RayI18n.language,'vi');const e=p.make('b','Bộ lọc');p.html.append(e);p.flush();assert.equal(p.shown(e),'Bộ lọc');
 for(const [file,src]of [['dist/index.html','i18n.js'],['dist/support.html','i18n.js'],['dist/privacy.html','i18n.js'],['dist/photobooth/index.html','i18n.js'],['dist/darkroom/index.html','../i18n.js'],['dist/darkroom/makeup-lab/index.html','../../i18n.js']]){const html=read(file);assert.equal(html.match(/<script[^>]*src="([^"]+)"/)[1],src,file+' loads it first');assert.doesNotMatch(html,/i18n-en\.js/,file);}
 assert.match(read('dist/index.html'),/data-ui-lang="vi"[^>]*>VI<\/button><button[^>]*data-ui-lang="en"[^>]*>EN</);assert.match(read('dist/editor-mobile.js'),/\['vi','Tiếng Việt'\],\['en','English'\]/);
 for(const f of ['i18n.js','i18n-en.js','home.css'])assert.ok(read('dist/sw.js').includes("'"+f+"'"),f+' works offline');
});

test('no code looks a control up by its Vietnamese label: the label on the page may be English',()=>{
 (function walk(dir){for(const name of fs.readdirSync(dir)){const file=path.join(dir,name);if(fs.statSync(file).isDirectory()){if(!/^(vendor|fonts|icons|assets)$/.test(name))walk(file);continue;}
  if(!/\.(m?js|css)$/.test(name)||/^i18n/.test(name))continue;for(const m of fs.readFileSync(file,'utf8').matchAll(/\[(?:aria-label|title|placeholder|alt)[*^$~|]?=\\?["']([^"'\]]+)/g))if(VI.test(m[1]))assert.equal(m[1],'Xong vẽ vùng',name+' (that one has a second way in)');}})(path.join(root,'dist'));
});
