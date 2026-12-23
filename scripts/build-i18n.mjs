/* Dựng dist/i18n-en.js từ source/i18n/en.json. --check: báo lỗi nếu tệp đã dựng bị cũ. */
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),input=path.join(root,'source/i18n/en.json'),output=path.join(root,'dist/i18n-en.js');
const table=JSON.parse(fs.readFileSync(input,'utf8')),slots=s=>(s.match(/\{\d\}/g)||[]).sort().join(),bad=[];
for(const [vi,en]of Object.entries(table)){if(!en.trim())bad.push('trống: '+vi);if(slots(vi)!==slots(en))bad.push('lệch chỗ trống: '+vi+' | '+en);}
if(bad.length){console.error(bad.join('\n'));process.exit(1);}
const text='/* Dựng tự động từ source/i18n/en.json bằng scripts/build-i18n.mjs. Không sửa tay. */\nwindow.RAY_I18N_EN='+JSON.stringify(table)+';\n';
if(process.argv.includes('--check')){if(!fs.existsSync(output)||fs.readFileSync(output,'utf8')!==text){console.error('dist/i18n-en.js đã cũ. Chạy: npm run i18n:build');process.exit(1);}console.log('i18n: '+Object.keys(table).length+' câu, khớp.');}
else{fs.writeFileSync(output,text);console.log('dist/i18n-en.js · '+Object.keys(table).length+' câu · '+Math.round(text.length/1024)+' KB');}
