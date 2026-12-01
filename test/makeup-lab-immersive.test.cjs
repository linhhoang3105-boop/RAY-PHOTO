/* v133: Makeup Lab trong RAY giữ ảnh lớn: ẩn thanh tiêu đề trang chủ khi Lab mở, không tự nâng bảng khi cuộn, hàng chọn/bảng gọn hơn trên điện thoại. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('the studio hides its own title bar only while Makeup Lab is open and keeps the notch area clear',()=>{
 const editor=read('dist/darkroom/makeup-lab-editor.js'),css=read('dist/studio.css');
 assert.match(editor,/window\.parent\.document\.body\.classList\.toggle\('ray-lab-immersive',!!on\)/);
 assert.match(editor,/new MutationObserver\(\(\)=>immersive\(dialog\.open\)\)\.observe\(dialog,\{attributes:true,attributeFilter:\['open'\]\}\)/,'follows the dialog open state, so closing restores the bar');
 assert.match(css,/body\.ray-lab-immersive\[data-view="darkroom"\] #darkroomView>\.editor-bar\{display:none\}/);
 assert.match(css,/body\.ray-lab-immersive\[data-view="darkroom"\] #darkroomView\{height:100dvh;box-sizing:border-box;padding-top:env\(safe-area-inset-top,0px\)\}/,'Lab controls stay below the status bar');
});
test('inside RAY the Lab never lifts its sheet on scroll and uses a compact chooser and sheet on phones',()=>{
 const lab=read('source/makeup-lab/lab.js'),css=read('source/makeup-lab/lab.css'),built=read('dist/darkroom/makeup-lab/app.mjs'),builtCss=read('dist/darkroom/makeup-lab/lab.css');
 assert.match(lab,/document\.body\.classList\.contains\('ray-embed'\)\|\|document\.body\.classList\.contains\('sheet-expanded'\)/);
 assert.match(css,/body\.ray-embed\{--sheet-h:clamp\(232px,33dvh,318px\)\}/);assert.match(css,/\.ray-embed \.ray-makeup-access button\{min-height:38px/);
 assert.ok(built.includes("document.body.classList.contains('ray-embed')||"),'built Lab script');assert.ok(builtCss.includes('body.ray-embed{--sheet-h:clamp(232px,33dvh,318px)}'),'built Lab styles');
});
