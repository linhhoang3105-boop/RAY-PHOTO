/* Bản app cửa hàng (Google Play, App Store): bộ 25 màu, chạy trọn trên máy → build/store. Xem STORE-RELEASE.md.
   Khác bản web 25 màu ở bốn chỗ, còn lại cùng một mã nguồn:
   1. RAY_STORE_APP = true (darkroom/filter-set.js): luôn 25 màu; không mã chia sẻ (không có máy chủ); không Làm nét mặt AI.
   2. Không kèm vendor/face-ai: mô hình GFPGAN dùng phần mã StyleGAN2 (NVIDIA) và DFDNet chỉ cho phép phi thương mại.
   3. Tên màu trùng nhãn hiệu của hãng khác được đổi (RENAMES); mã màu và id giữ nguyên.
   4. Android tự chừa thanh trạng thái và thanh điều hướng, vì vùng an toàn CSS không vào tới khung chỉnh ảnh (iframe). */
import {readFile,readdir,rm,stat,writeFile} from 'node:fs/promises';
import {extname,join,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {copyPublicAssets,prepareSources,projectRoot} from './build-web.mjs';

export const STORE_DIRECTORY='build/store';
// [chữ trong mã nguồn, chữ trong bản app, tiếng Anh trong bản app]
export const RENAMES=[
 ['Portra ấm','Da ấm','Warm Skin'],['Cinestill lạnh','Đêm lam','Blue Night'],['Fuji lục','Xanh lục','Film Green'],['Tương phản GR','Tương phản phố','Street Contrast'],
 ['Fuji trong','Phim trong','Clear film'],['Fuji xanh','Phim xanh','Green film'],['Fuji ấm','Phim ấm','Warm film'],['Fuji điện ảnh','Phim điện ảnh','Cinema film'],['Fuji dịu','Phim dịu','Soft film'],
 ['Cứu sáng chủ thể, phối màu phim cảm hứng Fuji riêng cho cảnh và giữ da tự nhiên.','Cứu sáng chủ thể, phối màu phim riêng cho cảnh và giữ da tự nhiên.','Relights the subject, mixes a film color for the scene and keeps skin natural.'],
 ['Cảm hứng từ preset Fuji của RAY. Cứu sáng và màu phim là các lớp riêng; mở từng lớp để chỉnh màu và vùng tác động.','Cứu sáng và màu phim là các lớp riêng; mở từng lớp để chỉnh màu và vùng tác động.','Relight and film color are separate layers; open each one to adjust its color and area.'],
 ['Như Tilt Shift tròn của Instagram: nét trong vòng, mờ dần ra ngoài. Chạm hoặc kéo trên ảnh để dời vòng, dùng hai ngón để phóng to thu nhỏ.','Nét trong vòng, mờ dần ra ngoài. Chạm hoặc kéo trên ảnh để dời vòng, dùng hai ngón để phóng to thu nhỏ.','Sharp inside the circle, blurring outward. Tap or drag on the photo to move the circle, pinch to resize it.'],
 ['Như Tilt Shift dải của Instagram: nét trong dải, mờ hai bên. Chạm hoặc kéo trên ảnh để dời dải, dùng hai ngón để đổi cỡ và nghiêng dải.','Nét trong dải, mờ hai bên. Chạm hoặc kéo trên ảnh để dời dải, dùng hai ngón để đổi cỡ và nghiêng dải.','Sharp inside the band, blurred on both sides. Tap or drag on the photo to move the band, use two fingers to resize and tilt it.'],
 // Trong app không có "trang" hay "trình duyệt" để mở lại.
 ['Chưa được phép dùng camera. Hãy cho phép camera trong cài đặt trang; nếu mở trong ứng dụng, thử mở bằng Safari/Chrome. Bạn vẫn có thể chọn ảnh có sẵn.','Chưa được phép dùng camera. Mở Cài đặt của máy → RAY PHOTO → cho phép Camera rồi thử lại. Bạn vẫn có thể chọn ảnh có sẵn.','Camera access is not allowed. Open your device Settings → RAY PHOTO → allow Camera, then try again. You can still choose existing photos.'],
 ['Chưa mở được camera. Hãy thử lại bằng Safari/Chrome hoặc chọn ảnh có sẵn.','Chưa mở được camera. Đóng app khác đang dùng camera rồi thử lại, hoặc chọn ảnh có sẵn.','The camera could not open. Close other apps that are using it and try again, or choose existing photos.'],
 ['Camera cần trang HTTPS và trình duyệt hỗ trợ. Mở đường dẫn bằng Safari/Chrome, hoặc chọn ảnh có sẵn.','Máy này chưa mở được camera trong app. Hãy chọn ảnh có sẵn.','This device cannot open the camera in the app. Please choose existing photos.'],
 ['Nếu mở trong ứng dụng và không bật được camera, hãy mở đường dẫn bằng Safari hoặc Chrome rồi thử lại. Chọn ảnh có sẵn vẫn dùng được.','Nếu không bật được camera, mở Cài đặt của máy → RAY PHOTO → cho phép Camera. Chọn ảnh có sẵn vẫn dùng được.','If the camera does not open, go to your device Settings → RAY PHOTO → allow Camera. Choosing existing photos still works.'],
 ['Chưa chạy được AI. Kiểm tra mạng hoặc mở trang bằng Safari/Chrome rồi thử lại. Vẫn chỉnh tay bình thường.','Chưa chạy được AI. Đóng bớt app khác rồi thử lại. Vẫn chỉnh tay bình thường.','AI could not run. Close some other apps and try again. Manual editing still works.'],
 ['Trình duyệt này chưa hỗ trợ xuất video. Ảnh PNG vẫn lưu được; thử mở bằng Safari/Chrome mới hơn.','Máy này chưa hỗ trợ xuất video. Ảnh PNG vẫn lưu được.','This device cannot export video yet. PNG photos can still be saved.'],
 ['Máy này chưa hỗ trợ xuất video. Mở trang bằng Safari/Chrome mới nhất; ảnh PNG vẫn lưu được.','Máy này chưa hỗ trợ xuất video. Ảnh PNG vẫn lưu được.','This device cannot export video yet. PNG photos can still be saved.'],
 ['Trình duyệt chưa đọc được video này. Thử MP4/H.264 hoặc mở bằng Safari.','App chưa đọc được video này. Hãy thử video MP4 (H.264).','The app could not read this video. Try an MP4 (H.264) video.'],
];
export const BRANDS=/\b(?:Fuji(?:film)?|Kodak|Portra|Cinestill|Ektar|Ektachrome|Velvia|Provia|Leica|Ricoh|GR|Agfa|Ilford|Polaroid|Instax|Instagram|Contax|Mamiya|Hasselblad|TikTok|VSCO)\b/;
const TEXT=new Set(['.js','.mjs','.html','.json','.webmanifest']);
const escaped=text=>text.replace(/[\u0080-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,'0'));
const shortEscaped=text=>text.replace(/[\u0080-\uffff]/g,c=>{const n=c.charCodeAt(0);return n<256?'\\x'+n.toString(16).toUpperCase():'\\u'+n.toString(16).toUpperCase().padStart(4,'0');});
function once(text,from,to,label){const count=text.split(from).length-1;if(count!==1)throw Error('Bản app: không tìm thấy đúng một chỗ '+label+' ('+count+').');return text.replace(from,()=>to);}
async function textFiles(directory){
 const out=[];for(const entry of (await readdir(directory,{withFileTypes:true})).sort((a,b)=>a.name<b.name?-1:1)){const path=join(directory,entry.name);if(entry.isDirectory()){if(entry.name!=='vendor'&&entry.name!=='fonts')out.push(...await textFiles(path));}else if(TEXT.has(extname(entry.name)))out.push(path);}
 return out;
}

export async function buildStore({root=projectRoot,output=join(root,STORE_DIRECTORY),prepare=true}={}){
 if(prepare)prepareSources(root);
 const {files}=await copyPublicAssets(join(root,'dist'),output),at=file=>join(output,file),edit=async(file,change)=>writeFile(at(file),change(await readFile(at(file),'utf8')));
 // Phần chỉ dành cho bản web, và bản AI dự phòng cho WebView quá cũ (app đòi WebView 105 trở lên, xem capacitor.config.json).
 for(const path of ['vendor/face-ai','sw.js','manifest.webmanifest','manifest-gon-mau.webmanifest','gon.html','vendor/mediapipe/wasm/vision_wasm_nosimd_internal.js','vendor/mediapipe/wasm/vision_wasm_nosimd_internal.wasm'])await rm(at(path),{recursive:true,force:true});
 await edit('darkroom/filter-set.js',text=>"/* Bản app cửa hàng: bộ 25 màu, dựng bởi scripts/build-store-web.mjs. */\n(function(root){root.RAY_STORE_APP=true;root.RAY_FILTER_SET='curated';})(typeof globalThis!=='undefined'?globalThis:this);\n"+text);
 await writeFile(at('presets.json'),await readFile(at('presets-gon-mau.json'),'utf8'));
 await edit('index.html',text=>{
  text=once(text,'<link rel="manifest" href="manifest.webmanifest">','','thẻ manifest');
  text=once(text,'đổi màu tóc, chỉnh dáng và Photobooth','đổi kiểu tóc và Photobooth','mô tả trang');
  text=once(text,'title="RAY PHOTO — màu phim, trang điểm và chỉnh dáng"','title="RAY PHOTO — màu phim, trang điểm và kiểu tóc"','tên khung chỉnh ảnh');
  text=once(text,'<i>Làm nét mặt</i>','','nhãn Làm nét mặt');
  const body=text.match(/\s*<button class="tool-card body-tool"[\s\S]*?<\/button>/g)||[];if(body.length!==1)throw Error('Bản app: không tìm thấy đúng một thẻ Chỉnh dáng ('+body.length+').');text=text.replace(body[0],()=>'');
  // Chạy trước khi trang dựng khung: có viewport-fit=cover thì Android giao vùng an toàn cho CSS của trang ngoài, còn trang trong iframe nằm lọt dưới thanh điều hướng.
  return once(text,'viewport-fit=cover">','viewport-fit=cover"><script>if(/Android/.test(navigator.userAgent)){const v=document.querySelector(\'meta[name=viewport]\');v.content=v.content.replace(\',viewport-fit=cover\',\'\');}</script>','thẻ viewport');
 });
 // Trang giấy phép: bỏ dòng của mô hình không kèm.
 // Trang AI trong RAY: bỏ những dòng chỉ đúng với bản web (Làm nét mặt, GFPGAN).
 await edit('ai.html',text=>{const rows=text.match(/<(li|span) data-web-only[^>]*>.*?<\/\1>\n?/g)||[];if(rows.length!==2)throw Error('Bản app: trang AI phải có đúng hai chỗ chỉ dành cho bản web ('+rows.length+').');return rows.reduce((t,r)=>t.replace(r,''),text);});
 await edit('licenses.html',text=>{const row=text.match(/<details class="license">[^\n]*vendor\/face-ai\/[^\n]*\n/g)||[];if(row.length!==1)throw Error('Bản app: không tìm thấy đúng một dòng giấy phép GFPGAN ('+row.length+').');return text.replace(row[0],()=>'');});
 // Trang Capacitor mở khi WebView của máy quá cũ (server.errorPath, android.minWebViewVersion).
 await writeFile(at('khong-mo-duoc.html'),`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RAY PHOTO</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:14px;padding:28px;box-sizing:border-box;background:#111214;color:#f6eedc;font:17px/1.6 system-ui,sans-serif;text-align:center}h1{margin:0;font-size:24px;color:#e7c778}p{margin:0;max-width:34ch}</style></head><body><h1>RAY PHOTO chưa mở được</h1><p>Mở Google Play, cập nhật <b>Android System WebView</b> và <b>Chrome</b>, rồi mở lại RAY PHOTO.</p><p lang="en">Open Google Play, update <b>Android System WebView</b> and <b>Chrome</b>, then open RAY PHOTO again.</p></body></html>\n`);
 // Đổi tên ở mọi dạng: chữ thường, và chữ đã mã hóa \u.... trong tệp do esbuild gộp.
 const missing=new Set(RENAMES.map(r=>r[0]));
 for(const path of await textFiles(output)){
  if(relative(output,path)==='i18n-en.js')continue;const before=await readFile(path,'utf8');let text=before;
  for(const [from,to]of RENAMES)for(const form of [t=>t,escaped,shortEscaped,t=>t.replaceAll('&','&amp;')])if(text.includes(form(from))){text=text.split(form(from)).join(form(to));missing.delete(from);}
  if(text!==before)await writeFile(path,text);
 }
 if(missing.size)throw Error('Bản app: chữ cần đổi không còn trong mã nguồn: '+[...missing].join(' | '));
 // Bảng tiếng Anh: đổi cả câu tiếng Việt làm khóa lẫn câu tiếng Anh.
 await edit('i18n-en.js',text=>{
  const start=text.indexOf('{'),end=text.lastIndexOf('}')+1,table=JSON.parse(text.slice(start,end));
  for(const [from,to,en]of RENAMES){if(!(from in table))throw Error('Bản app: bảng tiếng Anh thiếu câu: '+from);delete table[from];table[to]=en;}
  const left=Object.entries(table).filter(row=>row.some(t=>BRANDS.test(t)));if(left.length)throw Error('Bản app: còn tên hãng trong chữ hiển thị: '+left.map(r=>r[0]).join(' | '));
  return text.slice(0,start)+JSON.stringify(table)+text.slice(end);
 });
 let bytes=0,count=0;for(const entry of await readdir(output,{withFileTypes:true,recursive:true}))if(entry.isFile()){count++;bytes+=(await stat(join(entry.parentPath,entry.name))).size;}
 return{directory:output,files:count,copied:files,bytes};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const result=await buildStore();
 console.log('Bản app cửa hàng: '+relative(projectRoot,result.directory)+' ('+result.files+' tệp, '+(result.bytes/1048576).toFixed(0)+' MB, 25 màu).');
}
