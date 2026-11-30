/* Bản Gọn màu: một bản web riêng trong build/web/gon-mau dùng bộ màu đã gom (dist/darkroom/preset-curated.js).
   Bản 90 màu ở build/web giữ nguyên; hai bản cùng mã nguồn, chỉ khác tệp chọn bộ màu, danh sách màu trang chủ,
   tên bộ nhớ đệm (để hai service worker không xóa cache của nhau) và tên ứng dụng. Chạy sau npm run build:web. */
import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
import {copyPublicAssets,projectRoot} from './build-web.mjs';

export const CURATED_DIRECTORY='gon-mau';
function replaceOnce(text,from,to,label){const count=text.split(from).length-1;if(count!==1)throw Error('Bản Gọn màu: không tìm thấy đúng một chỗ '+label+' ('+count+').');return text.replace(from,to);}

export async function buildCurated({root=projectRoot,web=join(root,'build','web'),directory=CURATED_DIRECTORY}={}){
 const output=join(web,directory),result=await copyPublicAssets(join(root,'dist'),output),require=createRequire(join(root,'package.json'));
 await writeFile(join(output,'darkroom/filter-set.js'),"/* Bản Gọn màu: Bộ lọc dùng bộ màu đã gom (preset-curated.js). */\n(function(root){root.RAY_FILTER_SET='curated';})(typeof globalThis!=='undefined'?globalThis:this);\n");
 // Trang chủ đọc presets.json: chỉ liệt kê các màu của bản Gọn màu.
 const catalog=require('./dist/darkroom/preset-catalog.js'),runtime=require('./dist/darkroom/runtime-profile.js'),html=await readFile(join(root,'dist/darkroom/index.html'),'utf8');
 const rolls=runtime.rename(vm.runInNewContext('('+html.match(/const ROLLS = (\[[\s\S]*?\n\]);/)[1]+')')),list=catalog.curated(rolls);
 await writeFile(join(output,'presets.json'),JSON.stringify(list.map(r=>({id:r.id,name:r.name,group:catalog.groupOf(r),dot:r.dot,...(r.description?{description:r.description}:{})})),null,2)+'\n');
 let sw=await readFile(join(output,'sw.js'),'utf8');const cache=sw.match(/const CACHE='ray-photo-([^']+)';/);if(!cache)throw Error('Bản Gọn màu: không đọc được tên cache.');
 sw=replaceOnce(sw,cache[0],"const CACHE='ray-gon-mau-"+cache[1]+"';",'tên cache');sw=replaceOnce(sw,"k.startsWith('ray-photo-')","k.startsWith('ray-gon-mau-')",'bộ lọc xóa cache cũ');
 await writeFile(join(output,'sw.js'),sw);
 const manifest=JSON.parse(await readFile(join(output,'manifest.webmanifest'),'utf8'));Object.assign(manifest,{id:'./gon-mau-app',name:'RAY PHOTO · Gọn màu',short_name:'RAY Gọn màu'});
 await writeFile(join(output,'manifest.webmanifest'),JSON.stringify(manifest));
 const home=await readFile(join(output,'index.html'),'utf8');await writeFile(join(output,'index.html'),home.replace(/<title>([^<]*)<\/title>/,(m,t)=>'<title>'+t+' · Gọn màu</title>'));
 return{directory:output,files:result.files,presets:list.length};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const result=await buildCurated();
 console.log('Gọn màu ready: '+relative(projectRoot,result.directory)+' ('+result.files+' files, '+(result.presets-1)+' màu + Gốc).');
}
