/* v231: the build for Google Play and the App Store: the Gọn màu colours, everything on the device, nothing that may not be sold. */
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm'),{pathToFileURL}=require('node:url');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),load=f=>import(pathToFileURL(path.join(root,f)));
let out,built;const app=f=>fs.readFileSync(path.join(out,f),'utf8');
before(async()=>{const {buildStore}=await load('scripts/build-store-web.mjs');out=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'ray-store-')),'store');built=await buildStore({output:out,prepare:false});});
after(()=>fs.rmSync(path.dirname(out),{recursive:true,force:true}));

test('the store build is the 25-colour app, always, and never shows the website name of that set',()=>{
 const run=search=>{const html={dataset:{}},kept={},ctx={URLSearchParams,location:{search,href:'https://localhost/'+search},document:{title:'RAY PHOTO',readyState:'complete',documentElement:html,querySelector:()=>null},sessionStorage:{getItem:k=>kept[k]??null,setItem:(k,v)=>{kept[k]=v;}}};ctx.globalThis=ctx;vm.runInNewContext(app('darkroom/filter-set.js'),ctx);return{set:ctx.RAY_FILTER_SET,store:ctx.RAY_STORE_APP,mark:html.dataset.rayFilterSet,title:ctx.document.title};};
 for(const search of ['','?bo-loc=day-du','?bo-loc=gon'])assert.deepEqual(run(search),{set:'curated',store:true,mark:'curated',title:'RAY PHOTO'},search);
 const list=JSON.parse(app('presets.json'));assert.equal(list.length,28);assert.deepEqual(list,JSON.parse(app('presets-gon-mau.json')));
 const ids=JSON.parse(read('dist/presets-gon-mau.json')).map(r=>r.id);assert.deepEqual(list.map(r=>r.id),ids,'renaming a colour leaves its id, so its recipe');
});

test('colours and texts carry no other company\'s name; the website uses the same colour names since v253',async()=>{
 const {RENAMES,BRANDS}=await load('scripts/build-store-web.mjs'),names=JSON.parse(app('presets.json')).map(r=>r.name);
 for(const name of names)assert.doesNotMatch(name,BRANDS);assert.equal(new Set(names).size,names.length);for(const name of ['Tan Học','Phố lên đèn','Lá non','Phố lặng'])assert.ok(names.includes(name),name);
 const w={};vm.runInNewContext(app('i18n-en.js'),{window:w});for(const [vi,en]of Object.entries(w.RAY_I18N_EN))assert.doesNotMatch(vi+' '+en,BRANDS);
 for(const [from,to,en]of RENAMES){assert.equal(w.RAY_I18N_EN[from],undefined);assert.equal(w.RAY_I18N_EN[to],en);assert.match(read('source/i18n/en.json'),new RegExp(JSON.stringify(from).slice(1,-1).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));}
 const m={exports:{}};vm.runInNewContext(app('darkroom/preset-curated.js'),{module:m,globalThis:{}});assert.deepEqual([...m.exports.items].map(r=>r.name),names.slice(1));
 assert.deepEqual(JSON.parse(read('dist/presets-gon-mau.json')).map(r=>r.name),names);
});

test('the face model that may not be sold is left out, and nothing in the app asks for it',()=>{
 assert.equal(fs.existsSync(path.join(out,'vendor/face-ai')),false);for(const kept of ['vendor/frame-ai/realesr-general-x4v3.onnx','vendor/inpaint/lama-512-int8-01.bin','vendor/mediapipe/face_landmarker.task','vendor/mediapipe/wasm/vision_wasm_internal.wasm'])assert.ok(fs.existsSync(path.join(out,kept)),kept);
 const face=app('darkroom/face-ai.js');assert.match(face,/const FACE=root\.RAY_STORE_APP!==true;/);assert.match(face,/const face=FACE&&!autoDeclined/);assert.match(face,/if\(!FACE\)\{face=false;if\(!frame\)/);
 // Hai chỗ duy nhất chạm tới mô hình ấy đều nằm sau chốt FACE trong run().
 assert.equal(face.split('vendor/face-ai/').length-1,2);assert.ok(face.indexOf('if(!FACE){face=false;')<face.indexOf('if(face&&!await consent())'));assert.doesNotMatch(app('darkroom/frame-ai.js'),/vendor\/face-ai/);
 assert.doesNotMatch(app('index.html'),/Làm nét mặt/);
});

test('the licences page names every bundled part, each with its text; the app leaves out the part it does not carry',()=>{
 for(const [html,base]of [[read('dist/licenses.html'),path.join(root,'dist')],[app('licenses.html'),out]]){
  const files=[...html.matchAll(/<pre data-src="([^"]+)"/g)].map(m=>m[1]);assert.ok(files.length>=17);
  for(const f of files)assert.ok(fs.statSync(path.join(base,f)).size>500,f);
  for(const dir of fs.readdirSync(path.join(base,'vendor')))assert.ok(files.some(f=>f.startsWith('vendor/'+dir+'/')),dir);
  assert.deepEqual(files.filter(f=>f.startsWith('fonts/')).map(f=>f.slice(6)).sort(),fs.readdirSync(path.join(base,'fonts')).filter(f=>/OFL\.txt$/.test(f)).sort());
 }
 assert.doesNotMatch(app('licenses.html'),/GFPGAN|face-ai/);assert.match(app('support.html'),/href="licenses\.html"/);
});
test('no share codes, no body tool, no website-only files',()=>{
 const presets=app('darkroom/my-presets.mjs');assert.match(presets,/codes=window\.RAY_STORE_APP!==true/);assert.match(presets,/if\(!codes\)throw/);assert.match(presets,/if\(codes\)void refreshSession\(\)/);assert.match(presets,/\.\.\.\(codes\?\[button\('Chia sẻ mã'/);
 const home=app('index.html');assert.doesNotMatch(home,/body-tool|[Cc]hỉnh dáng|rel="manifest"/);assert.match(home,/data-open-tool="hair"/);
 for(const gone of ['sw.js','manifest.webmanifest','manifest-gon-mau.webmanifest'])assert.equal(fs.existsSync(path.join(out,gone)),false,gone);
 assert.match(app('khong-mo-duoc.html'),/Android System WebView/);assert.ok(built.bytes<150*1048576,'fits Google Play\'s 200 MB with room: '+built.bytes);
});

test('on Android the system bars are kept clear by the app itself; iPhone keeps the notch layout',()=>{
 const code=app('index.html').match(/<meta name="viewport"[^>]*><script>([\s\S]*?)<\/script>/)[1];
 for(const [agent,cover]of [['Mozilla/5.0 (Linux; Android 15; Pixel 7) Chrome/140 Mobile',false],['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',true]]){const meta={content:'width=device-width,initial-scale=1,viewport-fit=cover'};vm.runInNewContext(code,{navigator:{userAgent:agent},document:{querySelector:()=>meta}});assert.equal(meta.content.includes('viewport-fit=cover'),cover,agent);}
});

test('losing the web page\'s process reopens the app once instead of closing it; a second loss right after is left to Android',()=>{
 const code=read('android/app/src/main/java/com/linhlinh/rayphoto/MainActivity.java');
 assert.match(code,/onRenderProcessGone\(WebView view, RenderProcessGoneDetail detail\)[\s\S]*?if \(now - reopenedAt < AGAIN_MS\) return false;[\s\S]*?recreate\(\);\s*return true;/);
 // Đổi hình nền, đổi SIM hay cỡ chữ không được dựng lại màn hình: ảnh đang chỉnh nằm trong trang web.
 const kept=read('android/app/src/main/AndroidManifest.xml').match(/configChanges="([^"]+)"/)[1].split('|');for(const c of ['assetsPaths','mcc','mnc','fontScale','fontWeightAdjustment','uiMode','density','locale','screenSize','orientation'])assert.ok(kept.includes(c),c);
 for(const f of ['values','values-en'])assert.match(read('android/app/src/main/res/'+f+'/strings.xml'),/<string name="reopened">[^<]+<\/string>/);
});

test('Android project: one package name, dark start, photos stay out of cloud backup, signing keys stay out of the repository',()=>{
 const config=JSON.parse(read('capacitor.config.json')),gradle=read('android/app/build.gradle'),manifest=read('android/app/src/main/AndroidManifest.xml'),styles=read('android/app/src/main/res/values/styles.xml');
 assert.equal(config.webDir,'build/store');assert.equal(config.server.errorPath,'khong-mo-duoc.html');
 for(const text of [gradle.match(/namespace = "([^"]+)"/)[1],gradle.match(/applicationId "([^"]+)"/)[1],read('android/app/src/main/res/values/strings.xml').match(/package_name">([^<]+)/)[1],read('android/app/src/main/java/com/linhlinh/rayphoto/MainActivity.java').match(/^package ([^;]+);/)[1],read('android/app/src/main/java/com/linhlinh/rayphoto/BuongToiMediaPlugin.java').match(/^package ([^;]+);/)[1]])assert.equal(text,config.appId);
 assert.match(manifest,/allowBackup="false"/);assert.deepEqual([...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map(m=>m[1]).sort(),['android.permission.CAMERA','android.permission.INTERNET']);
 assert.match(styles,/windowBackground">@color\/ray_background/);assert.match(styles,/postSplashScreenTheme">@style\/AppTheme\.NoActionBar/);
 assert.match(read('.gitignore'),/^android\/keystore\.properties$/m);assert.match(read('.gitignore'),/^\*\.jks$/m);assert.doesNotMatch(gradle,/storePassword ['"]/);
});

test('Back on Android closes the dialog on top, also inside the editor frame, and leaves one that is saving alone',async()=>{
 const {closeTopDialog}=await load('native/back-button.mjs');class E{constructor(type,o){this.type=type;this.cancelable=o.cancelable;}}
 const dialog=(name,{busy=false,size=10}={})=>({name,open:true,getBoundingClientRect:()=>({width:size,height:size}),contains:()=>false,dispatchEvent:()=>!busy,close(){this.open=false;}});
 const page=(dialogs,frames=[])=>{const w={Event:E,document:{activeElement:null,querySelectorAll:q=>q==='iframe'?frames.map(f=>({contentWindow:f.win,getBoundingClientRect:()=>({width:f.size,height:f.size})})):dialogs.filter(d=>d.open)}};return w;};
 const inner=dialog('colour'),hidden=dialog('booth'),editor=page([inner]),booth=page([hidden]),result=dialog('result'),top=page([result],[{win:booth,size:0},{win:editor,size:300}]);
 assert.equal(closeTopDialog(top),true);assert.equal(result.open,false);assert.equal(inner.open,true);assert.equal(closeTopDialog(top),true);assert.equal(inner.open,false);assert.equal(hidden.open,true,'a frame that is not shown is left alone');assert.equal(closeTopDialog(top),false,'nothing open: the app goes to the home view or steps aside');
 const saving=dialog('saving',{busy:true});assert.equal(closeTopDialog(page([saving])),true);assert.equal(saving.open,true);
});

test('saving in the app reports inside the result box and cannot store the same photo twice',()=>{
 const studio=read('dist/studio.js');assert.match(studio,/if\(window\.BuongToiNative\?\.isNative\)return saveToPhone\(file\);/);assert.match(studio,/button\.textContent='Đã lưu vào máy ✓'/);assert.match(studio,/settle\(\);\$\('saveResult'\)\.textContent='Lưu vào máy';/);
 const bridge=read('dist/native-bridge.js');assert.match(bridge,/appendFile/);assert.match(bridge,/SystemBars/);assert.doesNotMatch(bridge,/StatusBar\b.*setBackgroundColor/);
});
