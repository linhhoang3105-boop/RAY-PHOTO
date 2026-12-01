/* v131: nhận diện mặt xong, ảnh trong Makeup Lab giữ khung lớn; chỉ người dùng tự cuộn bảng mới nâng bảng (sheet-auto). */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('programmatic panel scrolls (opening a photo, finishing face recognition) never shrink the photo',()=>{
 const lab=read('source/makeup-lab/lab.js'),integration=read('source/makeup-lab/integration.js'),built=read('dist/darkroom/makeup-lab/app.mjs');
 assert.match(lab,/for\(const type of \['touchstart','touchmove','wheel','pointerdown','keydown'\]\)box\.addEventListener\(type,\(\)=>\{userAt=performance\.now\(\);\}/,'user input on the panel is tracked');
 assert.match(lab,/if\(!on&&t>28&&t>lastTop&&now-userAt<1500\)\{document\.body\.classList\.add\('sheet-auto'\)/,'only a recent user scroll lifts the sheet');
 assert.match(integration,/async function rayOpenForRay\(image,input=null,options=\{\}\)\{\n[^\n]*\n document\.body\.classList\.remove\('sheet-auto'\);/,'every RAY open starts with the large photo');
 for(const needle of ["now-userAt<1500","document.body.classList.remove('sheet-auto');"])assert.ok(built.includes(needle),'built Lab contains '+needle);
});
