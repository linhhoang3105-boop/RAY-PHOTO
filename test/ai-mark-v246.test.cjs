/* v246: app ghi rõ vận hành bằng AI — ảnh lưu ra mang dấu máy đọc được, màn lưu và trang AI nói rõ AI đã làm gì. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8'),Mark=require('../dist/ai-mark.js');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
function photo(){const c=createCanvas(40,30),x=c.getContext('2d');x.fillStyle='#b86';x.fillRect(0,0,40,30);x.fillStyle='#246';x.fillRect(5,5,12,9);return c;}
const pixels=async b=>{const im=await loadImage(b),c=createCanvas(im.width,im.height),x=c.getContext('2d');x.drawImage(im,0,0);return[...x.getImageData(0,0,im.width,im.height).data];};

test('the mark names only the AI that really took part',()=>{
 assert.deepEqual(Mark.used(null),[]);
 assert.deepEqual(Mark.used({p:{temp:.2,sat:.1,rescueLight:1,rescueDeep:1,rayMatch:1,grain:.2},layers:[],compose:{people:[]},removal:{patches:[]}}),[],'film colours, sliders and grain are not AI');
 const snap={p:{rosySkin:.4},layers:[{enabled:true,p:{rayRecovery:{v:1},rayRecoveryAmount:1}},{enabled:false,p:{rayFaceAI:{a:1}}}],removal:{patches:[{engine:'lama'}]},compose:{background:{enabled:true},people:[{hidden:true}]},beauty:{values:{hairCurl:.5}}};
 assert.deepEqual(Mark.used(snap),['remove','background','rescue','hair','skin'],'a switched-off layer and a hidden person do not count');
 assert.deepEqual(Mark.used({p:{},removal:{patches:[{engine:'erase'}]}}),[]);
 assert.deepEqual(Mark.used({p:{rayBlur:.5,rayBlurStyle:1}}),[],'a round blur needs no AI');assert.deepEqual(Mark.used({p:{rayBlur:.5,rayBlurStyle:0}}),['blur']);
});
test('the kind of content follows the strongest AI step, and a mark already in the opened photo stays',()=>{
 assert.equal(Mark.info([]),null);assert.equal(Mark.info(['rescue']).source,'algorithmicallyEnhanced');assert.equal(Mark.info(['rescue','people']).source,'composite');assert.equal(Mark.info(['skin','remove']).source,'compositeWithTrainedAlgorithmicMedia');
 const kept={source:'trainedAlgorithmicMedia',tools:[]};assert.deepEqual(Mark.info([],kept),kept);assert.deepEqual(Mark.info(['rescue'],{source:'compositeWithTrainedAlgorithmicMedia',tools:['remove']}),{source:'compositeWithTrainedAlgorithmicMedia',tools:['remove','rescue']});
 assert.equal(Mark.notable(Mark.info(['rescue'])),false);assert.equal(Mark.notable(Mark.info(['background'])),true);
});
for(const type of ['image/jpeg','image/png'])test('a saved '+type+' carries a mark that machines can read, pixel for pixel the same picture',async()=>{
 const raw=photo().toBuffer(type),blob=new Blob([raw],{type}),mark=Mark.info(['remove','rescue']),out=await Mark.write(blob,mark),bytes=Buffer.from(await out.arrayBuffer());
 assert.equal(out.type,type);assert.ok(out.size>blob.size&&out.size<blob.size+1500);assert.deepEqual(await Mark.read(out),mark);
 assert.match(bytes.toString('latin1'),/Iptc4xmpExt:DigitalSourceType="http:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\/compositeWithTrainedAlgorithmicMedia"/);
 assert.deepEqual(await pixels(bytes),await pixels(raw));
 assert.equal(await Mark.write(blob,null),blob,'no AI, no change');assert.equal(await Mark.read(blob),null);
 assert.doesNotMatch(Mark.packet(mark),/github|@|linh/i,'nothing about the person in the file');
});
test('a file that is not a photo is left alone',async()=>{const b=new Blob(['không phải ảnh'],{type:'image/webp'});assert.equal(await Mark.write(b,Mark.info(['remove'])),b);assert.equal(await Mark.read(new Blob([new Uint8Array(9)],{type:'video/mp4'})),null);});
test('saving, opening, the result window and the Photobooth all use the mark',()=>{
 assert.match(read('dist/darkroom/quality-editor.js'),/Mark\?\.info\(Mark\.used\(window\.RaySession\?\.snapshot\?\.\(\)\),await Mark\.kept\(\)\)/);assert.match(read('dist/darkroom/quality-editor.js'),/Mark\.write\(/);
 assert.match(read('dist/darkroom/app-bridge.js'),/RayAiMark\?\.open\(file\)/);assert.match(read('dist/app.js'),/aiMark/);assert.match(read('dist/studio.js'),/Mark\?\.read\(file/);
 for(const f of ['dist/index.html','dist/darkroom/index.html','dist/photobooth/index.html'])assert.match(read(f),/ai-mark\.js/,f);
});
test('the app says it is run by AI where people look: home, menu, about and one page of its own',()=>{
 const home=read('dist/index.html'),page=read('dist/ai.html');
 assert.match(home,/class="hm-ai"[^>]*data-ai-info[\s\S]{0,160}Vận hành bằng AI/);assert.ok((home.match(/data-ai-info/g)||[]).length>=3);assert.match(home,/id="aiDialog"/);assert.match(read('dist/editor-mobile.js'),/aiInfo[^;]*;?[^;]*AI trong RAY|AI trong RAY[\s\S]{0,120}aiInfo|data-ai-info/);
 for(const text of ['vận hành bằng trí tuệ nhân tạo (AI)','AI làm gì trên ảnh','Nhận ra ảnh có AI','AI có thể sai','data-ai-report','data-ai-label','134/2025/QH15','142/2026/NĐ-CP'])assert.ok(page.includes(text),text);
 for(const f of ['dist/privacy.html','dist/support.html'])assert.match(read(f),/href="ai\.html"/,f);
 for(const id of ['remove','people','background','hair','blur','beauty'])assert.match(home,new RegExp('data-open-tool="'+id+'"[^>]*data-ai|data-ai[^>]*data-open-tool="'+id+'"'),id);
});
test('the store app drops the two lines that are true only on the web',()=>{const rows=read('dist/ai.html').match(/<(li|span) data-web-only[^>]*>.*?<\/\1>/g);assert.equal(rows.length,2);assert.match(rows.join(),/Làm nét mặt/);assert.match(rows.join(),/GFPGAN/);});

test('v247: hộp thư của app có ở đủ nơi Google Play yêu cầu, và mẫu báo cáo mở thư tới đó',()=>{
 const mail=read('dist/ai-notice.js').match(/const CONTACT='([^']+@[^']+)'/)?.[1];assert.ok(mail,'mẫu báo cáo cần hộp thư');
 for(const f of ['dist/ai.html','dist/privacy.html','dist/support.html'])assert.ok(read(f).includes('<a href="mailto:'+mail+'" translate="no">'+mail+'</a>'),f);
 // Google Play: trang phải ghi rõ là chính sách quyền riêng tư và nêu tên app.
 assert.match(read('dist/privacy.html'),/<title>Chính sách quyền riêng tư · RAY PHOTO<\/title>/);
 assert.match(read('dist/privacy.html'),/<strong>Chính sách quyền riêng tư của RAY PHOTO<\/strong>/);
 assert.match(read('dist/ai-notice.js'),/location\.href='mailto:'\+CONTACT/);
});
