/* v245 · Chữa rung là một nút riêng, bấm lúc nào cũng chạy (người dùng: "thêm nút độc lập, để chủ động"). */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8'),Core=require('../dist/darkroom/frame-ai-core.js');
const NAME='✦ Chữa rung, làm nét';

test('bấm tay thì luôn có cách làm; ảnh đo ra mờ thì theo đúng số đo',()=>{
 const shaken={scope:'scene',need:.9,confidence:.9,sigma:2.4,motion:.01,angle:20,radius:3},moved={soft:.8,sigma:2.1};
 assert.equal(Core.choose({frame:shaken,figure:null}),shaken,'cả ảnh rung: dùng nguyên số đo, gồm hướng rung');
 assert.equal(Core.choose({frame:null,figure:moved}).scope,'figure','người bị nhòe, cảnh nét: chỉ làm người');
 for(const measured of [{},null,{frame:null,figure:null},{frame:{scope:'scene',need:0,confidence:0,sigma:0},figure:{soft:0,sigma:0}}]){
  const auto=Core.choose(measured);assert.equal(auto.scope,'scene');assert.ok(auto.sigma>=1.3&&auto.sigma<=3&&!auto.motion,'không bịa ra vệt rung');
  assert.ok(Core.plan(3000,4000,auto,null)?.work.width>0,'ảnh nét vẫn chạy được');
 }
 const only=Core.choose({frame:shaken,figure:null},'figure'),whole=Core.choose({frame:null,figure:moved},'scene');
 assert.equal(only.scope,'figure');assert.equal(whole.scope,'scene');assert.equal(Core.plan(3000,4000,only,null),null,'không có người thì nói ra, không làm bừa');
 const person={width:30,height:40,data:new Uint8Array(1200).map((_,i)=>i%30>10&&i%30<20&&i>400?255:0)};assert.ok(Core.plan(3000,4000,only,person)?.box,'chỉ khung có người');
});

test('không bấm tay thì như trước: ảnh nét không bị đụng tới',()=>{
 const frame=read('dist/darkroom/frame-ai.js'),face=read('dist/darkroom/face-ai.js');
 assert.match(frame,/if\(busy\|\|!image\|\|!ask&&!wanted\(image\)\)return false;/);
 assert.match(face,/autoDone=image;await run\(\{auto:true,face\}\);/,'tự chạy không dùng cách bấm tay');
 assert.match(face,/ask=\['auto','scene','figure'\]\.includes\(scope\)\?scope:''/);
});

test('mục Chữa rung: có ở cả hai bản, sau Blur, ẩn khi mở video, có thẻ ở trang chủ và chạy ngoại tuyến',()=>{
 const bridge=read('dist/darkroom/app-bridge.js'),html=read('dist/darkroom/index.html'),home=read('dist/index.html'),studio=read('dist/studio.js'),sw=read('dist/sw.js');
 const orders=[...bridge.matchAll(/\['film','blur','shake','adjust','sun','beauty','(hair|body)','background','remove','people','text'\]/g)].map(m=>m[1]);assert.deepEqual(orders,['hair','body']);
 assert.match(bridge,/icons\.shake=/);assert.match(html,/id="shakeGroup" data-tool-only="shake"/);assert.match(read('source/editor/index.template.html'),/<script src="shake-fix\.js"><\/script>/);
 assert.ok(html.indexOf('src="shake-fix.js"')>html.indexOf('src="face-ai.js"')&&html.indexOf('src="shake-fix.js"')>html.indexOf('src="workspace-dock.js"'));
 assert.doesNotMatch(read('dist/darkroom/video-editor.js').match(/TOOLS=\[[^\]]*\]/)[0],/shake/);
 const card=home.match(/<button class="tool-card[^"]*" data-open-tool="shake"[^>]*>/)[0];assert.doesNotMatch(card,/data-ray-set/);assert.match(home,/<symbol id="s-shake"/);assert.match(studio,/shake:\['Chữa rung, làm nét\.'/);
 assert.ok(sw.includes("'darkroom/shake-fix.js'"));assert.ok(read('source/module-map.json').includes('dist/darkroom/shake-fix.js'));
});

test('nút trong bảng AI Cứu sáng đứng đầu hàng kiểu, tên không đổi theo ảnh; nút trên ảnh có ở cả bản 90 màu',()=>{
 const fix=read('dist/darkroom/shake-fix.js'),face=read('dist/darkroom/face-ai.js');
 assert.ok(fix.includes("NAME='"+NAME+"'"));assert.match(fix,/styles\.parentNode\.insertBefore\(quick,styles\)/);assert.match(fix,/Face\.busy\?'Đang chữa…':NAME/);
 assert.match(face,/if\(!stage\|\|hint\)return;/);assert.match(face,/run\(BLURRED\.includes\(lost\.get\(hint\.photo\)\)\?\{scope:'auto'\}:\{\}\)/);
 assert.doesNotMatch(face,/cứu nét cả ảnh'|làm nét người'/,'không còn tên nút đổi theo ảnh');
});

// Chạy shake-fix.js với một trang giả: bấm nút là gọi đúng chỗ đã chọn, lớp mất thì dòng báo cũng đổi.
class El{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attrs={};this.hidden=false;this.disabled=false;this.textContent='';const set=new Set();this.classList={toggle:(c,on)=>on?set.add(c):set.delete(c),contains:c=>set.has(c)};}
 append(...list){for(const el of list){el.parentNode=this;this.children.push(el);}}
 insertBefore(el,ref){el.parentNode=this;this.children.splice(this.children.indexOf(ref),0,el);}
 setAttribute(k,v){this.attrs[k]=v;}
}
function page({store=false,wanted=false}={}){
 const group=new El('div'),line=new El('div'),label=new El('p'),styles=new El('div'),body=new El('body'),runs=[],state={layer:null,busy:false,watch:null,wanted};line.append(label,styles);body.dataset.editorTool='shake';
 const photo={},document={body,getElementById:id=>id==='shakeGroup'?group:null,createElement:t=>new El(t),querySelector:q=>/aic-recovery-styles/.test(q)?styles:null,activeElement:null};
 const face={hasFace:!store,watch:fn=>{state.watch=fn;},get busy(){return state.busy;},waiting:false,blurOf:()=>({soft:0}),measureBlur:async()=>{},run:async o=>{runs.push(o.scope);state.layer={id:'x',p:{rayFrameAI:{figure:o.scope==='figure'},rayFrameAIAmount:1}};state.watch({text:'Đã cứu nét cả ảnh.'});}};
 const frame={choose(){},current:()=>state.layer,wanted:()=>state.wanted,kind:()=>state.wanted?'frame':'',setAmount:v=>{state.amount=v;}};
 const context={document,source:photo,RayFaceAI:face,RayFrameAI:frame,RayLayers:{capture:()=>[]},setTimeout,clearTimeout,Promise};context.globalThis=context;vm.runInNewContext(read('dist/darkroom/shake-fix.js'),context);
 const [chips,go,whole,skin,status]=group.children;return{chips,go,whole,skin,status,line,runs,state,sync:context.RayShakeFix.sync,context};
}
test('ảnh nét vẫn bấm được, bấm là chạy đúng chỗ đã chọn, xong thì có thanh kéo',async()=>{
 const p=page();assert.equal(p.go.textContent,NAME);assert.equal(p.go.disabled,false);assert.equal(p.status.textContent,'Ảnh này khá nét. Muốn nét hơn thì vẫn bấm được.');assert.equal(p.whole.hidden,true);
 assert.deepEqual(p.chips.children.map(b=>b.textContent),['Tự động','Cả ảnh','Chỉ người','Khuôn mặt']);
 p.go.onclick();await new Promise(r=>setTimeout(r,5));assert.equal(p.runs.at(-1),'auto');assert.equal(p.whole.hidden,false);assert.equal(p.status.textContent,'Đã cứu nét cả ảnh.');
 p.chips.children[2].onclick();p.go.onclick();await new Promise(r=>setTimeout(r,5));assert.equal(p.runs.at(-1),'figure');assert.equal(p.whole.children[0].textContent,'Độ nét người');
 p.whole.children[1].value='40';p.whole.children[1].onchange();assert.equal(p.state.amount,.4);
 p.state.layer=null;p.sync();assert.equal(p.whole.hidden,true);assert.equal(p.status.textContent,'Ảnh này khá nét. Muốn nét hơn thì vẫn bấm được.','hoàn tác thì hết dòng "Đã cứu nét"');
});
test('nút trong bảng AI chạy tự động; đang chạy thì khóa nút; bản app không có Khuôn mặt',async()=>{
 const p=page({store:true,wanted:true});assert.equal(p.chips.children.length,3);assert.equal(p.status.textContent,'Ảnh bị mờ, rung. Bấm nút để chữa.');
 const quick=p.line.children[1];assert.equal(quick.id,'rayShakeQuick');assert.equal(quick.textContent,NAME);p.chips.children[2].onclick();quick.onclick();await new Promise(r=>setTimeout(r,5));assert.equal(p.runs.at(-1),'auto');
 p.state.busy=true;p.sync();assert.equal(p.go.disabled&&quick.disabled,true);assert.equal(quick.textContent,'Đang chữa…');
});

test('chữ mới có tiếng Anh',()=>{
 const en=JSON.parse(read('source/i18n/en.json')),text=read('dist/darkroom/shake-fix.js').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'');
 for(const [,s]of text.matchAll(/'([^'\n]*[à-ỹÀ-Ỹđ][^'\n]*)'/g))assert.ok(en[s],s);
 for(const s of ['Ảnh này đã nét, AI không thêm được gì nên RAY giữ nguyên.','Ảnh này đã được chữa rung. Kéo thanh Độ nét để tăng giảm.','Chưa tìm thấy người trong ảnh. Chọn Cả ảnh rồi bấm lại.','Mở một ảnh rồi bấm lại.','Chữa rung','Chữa rung, làm nét.'])assert.ok(en[s],s);
});
