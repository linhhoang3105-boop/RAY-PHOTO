/*
 * Lấy mọi câu chữ tiếng Việt trong mã giao diện (dist) để kiểm tra bản dịch.
 * Chuỗi ghép ('Đã lưu '+n+' ảnh' hoặc `Đã lưu ${n} ảnh`) thành mẫu "Đã lưu {0} ảnh".
 */
import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';import {parse} from 'acorn';import {fullAncestor} from 'acorn-walk';
const VI=/[à-ỹăâđêôơư]/i,ATTR=/\s(?:title|aria-label|placeholder|alt)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,ENTITY={amp:'&',lt:'<',gt:'>',quot:'"',nbsp:' ',middot:'·',times:'×',hellip:'…',mdash:'—',ndash:'–',rarr:'→'};
const SKIP_DIR=/^(vendor|fonts|icons|assets)$/,SKIP_FILE=/^(i18n(-en)?\.js|beauty\.html|buongtoi-lab\.js)$/;
export const tidy=text=>text.normalize('NFC').replace(/\s+/g,' ').trim();
const decode=s=>s.replace(/&(\w+);|&#(\d+);/g,(all,name,code)=>code?String.fromCodePoint(+code):ENTITY[name]??all);
export function key(text){
 let n=0;return tidy(text.replace(/\u0001(\s?\u0001)+/g,'\u0001').replace(/\u0001/g,()=>'{'+(n++)+'}').replace(/\{(\d)\}1(?!\d)/g,'{$1}'));
}
function flat(node){
 if(node.type==='BinaryExpression'&&node.operator==='+')return flat(node.left)+flat(node.right);
 if(node.type==='Literal')return typeof node.value==='string'?node.value:'\u0001';
 if(node.type==='TemplateLiteral')return node.quasis.map((q,i)=>q.value.cooked+(i<node.expressions.length?flat(node.expressions[i]):'')).join('');
 return'\u0001';
}
function markup(html,add){
 const clean=html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
 for(const m of clean.matchAll(ATTR))add(decode(m[1]??m[2]));
 for(const part of clean.split(/<\/?[a-zA-Z!][^>]*>/))add(decode(part));
}
function script(code,add,every){
 let ast;for(const sourceType of ['script','module'])try{ast=parse(code,{ecmaVersion:'latest',sourceType});break;}catch{}if(!ast)throw Error('Không đọc được mã');
 fullAncestor(ast,(node,trail)=>{
  if(!(node.type==='BinaryExpression'&&node.operator==='+'||node.type==='TemplateLiteral'||node.type==='Literal'&&typeof node.value==='string'))return;
  const parent=trail[trail.length-2];
  if(parent&&(parent.type==='BinaryExpression'&&parent.operator==='+'||parent.type==='TemplateLiteral'||parent.type==='TaggedTemplateExpression'))return;
  if(parent&&every&&/^(Conditional|Logical)Expression$/.test(parent.type)&&trail.some(n=>n!==node&&(n.type==='TemplateLiteral'||n.type==='BinaryExpression'&&n.operator==='+')))return;
  for(const text of every?forms(node):[flat(node)])if(/<\/?[a-z][^>]*>/i.test(text))markup(text,add);else add(text);
 });
}
/* Mọi cách ghép có thể hiện ra của một chuỗi: (a?'Bật ':'Tắt ')+tên → "Bật {0}", "Tắt {0}". */
function forms(node,limit=48){
 if(node.type==='BinaryExpression'&&node.operator==='+'){const right=forms(node.right,limit);return forms(node.left,limit).flatMap(a=>right.map(b=>a+b)).slice(0,limit);}
 if(node.type==='ConditionalExpression')return[...forms(node.consequent,limit),...forms(node.alternate,limit)].slice(0,limit);
 if(node.type==='LogicalExpression')return[...forms(node.left,limit),...forms(node.right,limit)].slice(0,limit);
 if(node.type==='TemplateLiteral')return node.quasis.reduce((out,q,i)=>{const next=i<node.expressions.length?forms(node.expressions[i],limit):[''];return out.flatMap(a=>next.map(b=>a+q.value.cooked+b)).slice(0,limit);},['']);
 return[flat(node)];
}
export function texts(root,{every=false}={}){
 const found=new Map(),dist=path.join(root,'dist');
 // Tên cũ của màu (was) chỉ để nhận ra công thức cũ, không bao giờ hiện ra, nên không cần tiếng Anh.
 const old=new Set(createRequire(import.meta.url)(path.join(dist,'darkroom/preset-curated.js')).items.flatMap(r=>r.was?[key(r.was)]:[]));
 (function walk(dir){for(const name of fs.readdirSync(dir).sort()){const file=path.join(dir,name);
  if(fs.statSync(file).isDirectory()){if(!SKIP_DIR.test(name))walk(file);continue;}
  if(SKIP_FILE.test(name))continue;const where=path.relative(root,file),add=text=>{const k=key(text);if(VI.test(k)&&!found.has(k)&&!old.has(k))found.set(k,where);};
  if(/\.m?js$/.test(name))script(fs.readFileSync(file,'utf8'),add,every);
  else if(/\.html$/.test(name)){const html=fs.readFileSync(file,'utf8');markup(html,add);for(const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g))if(m[1].trim())script(m[1],add,every);}
 }})(dist);
 for(const name of ['presets.json','presets-gon-mau.json'])for(const row of JSON.parse(fs.readFileSync(path.join(dist,name),'utf8')))for(const field of ['name','group'])if(row[field])found.set(key(row[field]),'dist/'+name);
 return found;
}
