/* Trang riêng của bản 25 màu: dist/gon.html, dựng từ dist/index.html.
   iPhone đọc manifest và tên app trong HTML tĩnh lúc "Thêm vào Màn hình chính"; đổi thẻ bằng JavaScript (v132) không chắc được nhận,
   nên biểu tượng ngoài màn hình chính có thể mở trang gốc 90 màu. Trang này có sẵn manifest, tên và tiêu đề của bản 25 màu.
   Sửa giao diện ở dist/index.html rồi chạy: node scripts/build-gon-page.mjs (thêm --check để chỉ kiểm tra). */
import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
function once(text,from,to){const count=text.split(from).length-1;if(count!==1)throw Error('Trang 25 màu: không tìm thấy đúng một chỗ '+from+' ('+count+').');return text.replace(from,()=>to);}
export function gonPage(html){
 html=once(html,'<html lang="vi" data-ray-page="home">','<html lang="vi" data-ray-page="gon">');
 html=once(html,'<meta name="apple-mobile-web-app-title" content="RAY PHOTO">','<meta name="apple-mobile-web-app-title" content="RAY Gọn màu">');
 html=once(html,'<title>RAY PHOTO · xưởng ảnh phim</title>','<title>RAY PHOTO · xưởng ảnh phim · Gọn màu</title>');
 return once(html,'<link rel="manifest" href="manifest.webmanifest">','<link rel="manifest" href="manifest-gon-mau.webmanifest">');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const next=gonPage(await readFile(join(root,'dist/index.html'),'utf8')),target=join(root,'dist/gon.html');
 if(process.argv.includes('--check')){if(await readFile(target,'utf8').catch(()=>'')!==next){console.error('dist/gon.html is out of date. Run: node scripts/build-gon-page.mjs');process.exit(1);}console.log('dist/gon.html is up to date.');}
 else{await writeFile(target,next);console.log('dist/gon.html ready.');}
}
