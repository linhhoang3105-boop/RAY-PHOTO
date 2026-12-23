/*
 * Hai ngôn ngữ cho giao diện: tiếng Việt (gốc) và tiếng Anh.
 * Mã nguồn chỉ viết tiếng Việt. Khi chọn English, tệp này dịch chữ đang hiện trên trang theo từ điển
 * i18n-en.js (dựng từ source/i18n/en.json). Mọi đoạn mã đọc lại chữ trên trang (textContent, title,
 * aria-label…) vẫn nhận được tiếng Việt gốc, nên logic và dữ liệu đã lưu không phụ thuộc ngôn ngữ.
 * Tiếng Việt: không tải từ điển, không theo dõi trang.
 */
(function(root){
 'use strict';
 if(root.RayI18n)return;
 const KEY='ray-language',LANGS=['vi','en'],doc=root.document,ATTRS=['title','aria-label','placeholder','alt'];
 const SKIP=/^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT|TEMPLATE|CANVAS)$/,VI=/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i,LETTER=/\p{L}/u;
 const own=doc?.currentScript?.src||'';

 /* ---------- Từ điển ---------- */
 let exact=null,byWord=null,loose=null,cache=new Map(),back=new Map();
 const EDGE=/^([^\p{L}\p{N}“"({]*)([\s\S]*?)([\s:.,…!?✓→›▾▸]*)$/u;
 const tidy=text=>text.normalize('NFC').replace(/\s+/g,' ').trim();
 function build(source){
  exact=new Map();byWord=new Map();loose=[];cache.clear();const bare=[];
  for(const vi of Object.keys(source)){const en=source[vi];
   if(!/\{\d\}/.test(vi)){exact.set(vi,en);const a=EDGE.exec(vi),b=EDGE.exec(en);if((a[1]||a[3])&&a[2]&&b[2])bare.push([a[2],b[2]]);continue;}
   const parts=vi.split(/\{\d\}/),letters=parts.join('').replace(/[^\p{L}]/gu,'').length;if(!letters||vi===en)continue;
   const order=[...vi.matchAll(/\{(\d)\}/g)].map(m=>m[1]),entry={parts,en,order,letters,size:parts.join('').length,re:null};
   const word=/^(\S+)\s/.exec(parts[0])?.[1];
   if(word){if(!byWord.has(word))byWord.set(word,[]);byWord.get(word).push(entry);}else loose.push(entry);
  }
  for(const [vi,en]of bare)if(!exact.has(vi))exact.set(vi,en);
  const longest=(a,b)=>b.size-a.size;loose.sort(longest);for(const list of byWord.values())list.sort(longest);
 }
 const regex=entry=>entry.re||(entry.re=new RegExp('^'+entry.parts.map(p=>p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('([\\s\\S]*?)')+'$'));
 const upper=s=>s.charAt(0).toUpperCase()+s.slice(1),lower=s=>s.charAt(0).toLowerCase()+s.slice(1);
 function word(text){
  const hit=exact.get(text);if(hit!==undefined)return hit;
  const first=text.charAt(0);
  if(first!==first.toUpperCase()){const h=exact.get(upper(text));if(h!==undefined)return /^[A-Z]{2}|^RAY|^AI\b/.test(h)?h:lower(h);}
  else if(first!==first.toLowerCase()){const h=exact.get(lower(text));if(h!==undefined)return upper(h);}
  return undefined;
 }
 const plural=text=>text.replace(/(^|[^\d.,–-])1 (photo|people|face|layer|step|area|item|stroke|point|slot|frame|clip|look|recipe|color|sticker|line|layout|result|draft|edit)s?\b(?! of)/g,(all,pre,noun)=>pre+'1 '+(noun==='people'?'person':noun));
 const SENTENCE=/((?<=[.!?…”»)])\s+)/,CUTS=[/( · )/,/( — | – | → )/,/(: |; )/,/( \+ | \/ |\/)/,/(, )/,/(\s*[()]\s*)/];
 /* Mỗi cách dịch trả về {out,left}: left là số chữ tiếng Việt còn lại, 0 là dịch trọn. */
 const better=(a,b)=>!a||b&&b.left<a.left?b:a;
 function pattern(text,depth){
  let best=null;
  for(const list of [byWord.get(/^\S+/.exec(text)[0])||[],loose])for(const entry of list){
   const head=entry.parts[0],tail=entry.parts[entry.parts.length-1];
   if(text.length<entry.size||head&&!text.startsWith(head)||tail&&!text.endsWith(tail))continue;
   const m=regex(entry).exec(text);if(!m)continue;
   let left=0;const got={};
   entry.order.forEach((slot,i)=>{const part=work(m[i+1]||'',depth+1);left+=part.left;got[slot]=part.out;});
   const found={out:plural(entry.en.replace(/\{(\d)\}/g,(all,slot)=>got[slot]??'')),left};
   if(!left)return found;
   // Mẫu quá ngắn so với phần chưa dịch thì bỏ, tránh câu nửa Anh nửa Việt.
   if(entry.letters>=8)best=better(best,found);
  }
  return best;
 }
 /* Tách thành từng câu, gộp nhiều câu liền nhau nếu từ điển có sẵn cả đoạn. */
 function sentences(text,depth){
  const parts=text.split(SENTENCE);if(parts.length<3)return null;
  let out='',left=0,i=0;
  while(i<parts.length){let hit=null,end=i;
   for(let j=parts.length-1;j>i+1;j-=2){const joined=parts.slice(i,j+1).join('');if(i===0&&j===parts.length-1)continue;const known=word(tidy(joined));if(known!==undefined){hit={out:known,left:0};end=j;break;}const p=pattern(joined,depth+1);if(p&&!p.left){hit=p;end=j;break;}}
   if(!hit)hit=work(parts[i],depth+1);
   out+=hit.out+(parts[end+1]||'');left+=hit.left;i=end+2;}
  return{out,left};
 }
 function pieces(text,depth){
  let best=null;
  for(const cut of CUTS){const parts=text.split(cut);if(parts.length<3)continue;
   const done=parts.map((part,i)=>i%2?{out:part,left:0}:work(part,depth+1)),found={out:done.map(d=>d.out).join(''),left:done.reduce((n,d)=>n+d.left,0)};
   if(!found.left)return found;best=better(best,found);}
  return best;
 }
 function work(raw,depth=0){
  if(!LETTER.test(raw))return{out:raw,left:0};
  const known=cache.get(raw);if(known)return known;
  const text=tidy(raw),full=text.replace(/[^\p{L}]/gu,'').length,none={out:raw,left:VI.test(raw)?full:0};
  if(depth>6)return none;
  const hit=word(text);let best=hit===undefined?null:{out:hit,left:0};
  if(!best&&/\n/.test(raw.trim())){const lines=raw.trim().split(/(\s*\n\s*)/).map((part,i)=>i%2?{out:part,left:0}:work(part,depth+1));best={out:lines.map(d=>d.out).join(''),left:lines.reduce((n,d)=>n+d.left,0)};}
  const ways=[()=>pattern(text,depth),()=>{const m=EDGE.exec(text);if(!m||!m[1]&&!m[3]||m[2]===text)return null;const inner=work(m[2],depth+1);return{out:m[1]+inner.out+m[3],left:inner.left};},()=>sentences(text,depth),()=>pieces(text,depth)];
  // A part of a sentence with no marked letters, "(Thu)" in "Tự động (Thu)": the word inside the brackets is looked up.
  if(!none.left&&!best&&depth){const m=/^(\()([^()]+)(\))$/.exec(text),inside=m?word(m[2]):undefined;if(inside!==undefined)best={out:m[1]+inside+m[3],left:0};}
  if(none.left||best)for(const way of ways){if(best&&!best.left)break;best=better(best,way());}
  if(!best||best.left>=none.left&&none.left)best=none;
  else if(best!==none)best={out:/^\s*/.exec(raw)[0]+best.out.trim()+/\s*$/.exec(raw)[0],left:best.left};
  if(cache.size>6000)cache.clear();cache.set(raw,best);return best;
 }
 /* Trả về bản tiếng Anh, hoặc null khi không có gì để dịch. */
 function translate(raw){const done=work(raw);return done.out===raw?null:done.out;}

 /* ---------- Trang ---------- */
 let lang='vi',ready=false,observer=null,hooked=false;
 const texts=new WeakMap(),attrs=new WeakMap();
 try{if(root.localStorage.getItem(KEY)==='en')lang='en';}catch{}
 const active=()=>lang==='en'&&ready;
 const note=(vi,en)=>{if(back.size>8000)back.clear();back.set(en,vi);};
 function visitText(node){
  const now=node.data,kept=texts.get(node);
  if(active()){if(kept&&kept.en===now)return;const en=translate(now);if(en===null||en===now){texts.delete(node);return;}texts.set(node,{vi:now,en});note(now,en);node.data=en;}
  else if(kept){if(kept.en===now)node.data=kept.vi;texts.delete(node);}
  else{const vi=back.get(now);if(vi!==undefined)node.data=vi;}
 }
 function visitAttr(el,name){
  const now=native.getAttribute.call(el,name);if(now===null)return;let kept=attrs.get(el);
  if(active()){if(kept?.[name]?.en===now)return;const en=translate(now);if(en===null||en===now){if(kept)delete kept[name];return;}if(!kept)attrs.set(el,kept={});kept[name]={vi:now,en};note(now,en);el.setAttribute(name,en);}
  else if(kept?.[name]){if(kept[name].en===now)el.setAttribute(name,kept[name].vi);delete kept[name];}
  else{const vi=back.get(now);if(vi!==undefined)el.setAttribute(name,vi);}
 }
 const skipped=el=>SKIP.test(el.nodeName)||el.hasAttribute('data-no-i18n')||el.isContentEditable;
 function visit(node){
  if(node.nodeType===3){visitText(node);return;}
  if(node.nodeType!==1&&node.nodeType!==9&&node.nodeType!==11)return;
  if(node.nodeType===1){if(SKIP.test(node.nodeName)&&!/^(TEXTAREA|CANVAS)$/.test(node.nodeName))return;if(!node.hasAttribute('data-no-i18n'))for(const name of ATTRS)if(node.hasAttribute(name))visitAttr(node,name);if(skipped(node))return;}
  for(let child=node.firstChild;child;child=child.nextSibling)visit(child);
 }
 const inside=node=>{const el=node.nodeType===1?node:node.parentElement;return !el||!el.closest('script,style,textarea,noscript,[data-no-i18n],[contenteditable=""],[contenteditable=true]');};
 function changed(records){
  for(const r of records){
   if(r.type==='attributes'){if(!r.target.closest('[data-no-i18n]'))visitAttr(r.target,r.attributeName);}
   else if(r.type==='characterData'){if(r.target.nodeType===3&&inside(r.target))visitText(r.target);}
   else for(const node of r.addedNodes)if(node.isConnected&&inside(node.nodeType===3?node:node.parentElement||node))visit(node);
  }
  observer.takeRecords();
 }
 function watch(){if(observer)return;observer=new root.MutationObserver(changed);observer.observe(doc,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});}

 /* Mã của app đọc lại chữ trên trang: luôn trả về tiếng Việt gốc. */
 const native={getAttribute:root.Element?.prototype.getAttribute};
 const original=(el,name,now)=>{const kept=attrs.get(el)?.[name];return kept&&kept.en===now?kept.vi:now;};
 function source(node){
  if(node.nodeType===3){const kept=texts.get(node);return kept&&kept.en===node.data?kept.vi:node.data;}
  let out='';for(let child=node.firstChild;child;child=child.nextSibling)if(child.nodeType===3||child.nodeType===1)out+=source(child);return out;
 }
 function hook(){
  if(hooked)return;hooked=true;
  const wrap=(proto,name,get)=>{const old=proto&&Object.getOwnPropertyDescriptor(proto,name);if(old?.get&&old.configurable)Object.defineProperty(proto,name,{...old,get(){return get(this,old.get.call(this));}});};
  wrap(root.Node.prototype,'textContent',(node,now)=>(node.nodeType===1||node.nodeType===3||node.nodeType===11)&&now?source(node):now);
  wrap(root.HTMLElement.prototype,'title',(el,now)=>original(el,'title',now));
  wrap(root.Document.prototype,'title',(d,now)=>{const el=d.querySelector('title');return el?source(el).replace(/\s+/g,' ').trim():now;});
  for(const type of ['HTMLInputElement','HTMLTextAreaElement'])wrap(root[type]?.prototype,'placeholder',(el,now)=>original(el,'placeholder',now));
  wrap(root.HTMLImageElement?.prototype,'alt',(el,now)=>original(el,'alt',now));
  root.Element.prototype.getAttribute=function(name){const now=native.getAttribute.call(this,name);return now&&ATTRS.includes(name)?original(this,name,now):now;};
  for(const name of ['alert','confirm','prompt']){const old=root[name];if(old)root[name]=function(message,...rest){return old.call(root,typeof message==='string'?t(message):message,...rest);};}
 }
 function shared(){
  for(let w=root;;w=w.parent){try{if(w.RAY_I18N_EN)return w.RAY_I18N_EN;}catch{return null;}if(w===w.parent)return null;}
 }
 function loaded(){
  if(ready)return true;const data=shared();if(!data)return false;
  build(data);ready=true;return true;
 }
 function start(){hook();watch();visit(doc);observer.takeRecords();}
 function load(){
  if(loaded())return Promise.resolve();
  return new Promise((resolve,reject)=>{const script=doc.createElement('script');script.src=new URL('i18n-en.js',own||doc.baseURI).href;script.onload=()=>loaded()?resolve():reject(Error('Từ điển trống'));script.onerror=()=>{script.remove();reject(Error('Chưa tải được tiếng Anh'));};doc.head.append(script);});
 }
 async function apply(next){
  if(!LANGS.includes(next))next='vi';
  if(next==='en')await load();
  if(next===lang&&(next==='vi'||observer))return;
  lang=next;doc.documentElement.lang=lang;
  if(lang==='en')start();else if(observer){visit(doc);observer.takeRecords();}
  doc.dispatchEvent(new root.CustomEvent('ray-language',{detail:lang}));
 }
 function everyFrame(win,run){try{run(win);}catch{}for(let i=0;i<win.frames.length;i++)everyFrame(win.frames[i],run);}
 /* Đổi ngôn ngữ cho trang này và mọi khung bên trong / bên ngoài. */
 async function set(next){
  await apply(next);try{root.localStorage.setItem(KEY,lang);}catch{}
  const jobs=[];everyFrame(root.top,win=>{if(win!==root&&win.RayI18n)jobs.push(win.RayI18n.apply(lang));});await Promise.allSettled(jobs);return lang;
 }
 function t(text){if(!active()||typeof text!=='string')return text;return translate(text)??text;}

 root.RayI18n=Object.freeze({get language(){return lang;},t,set,apply,source:node=>source(node)});
 if(!doc){if(lang==='en')loaded();return;}
 if(lang==='en'){
  doc.documentElement.lang='en';
  if(loaded())start();
  else if(doc.readyState==='loading'&&own){
   // Tải từ điển ngay lúc đọc trang để không nháy tiếng Việt.
   root.RAY_I18N_START=()=>{if(!observer&&loaded())start();};
   const tag='scr'+'ipt';doc.write('<'+tag+' src="'+new URL('i18n-en.js',own).href+'"></'+tag+'><'+tag+'>RAY_I18N_START()</'+tag+'>');
  }else load().then(start,()=>{lang='vi';doc.documentElement.lang='vi';});
 }
 const mark=()=>{for(const b of doc.querySelectorAll('[data-ui-lang]'))b.setAttribute('aria-pressed',String(b.dataset.uiLang===lang));};
 doc.addEventListener('ray-language',mark);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',mark);else mark();
 doc.addEventListener('click',event=>{
  const button=event.target.closest?.('[data-ui-lang]');if(!button||button.dataset.uiLang===lang)return;
  set(button.dataset.uiLang).catch(()=>{const say=root.toast||root.parent?.toast;say?.('Chưa tải được tiếng Anh. Kiểm tra mạng rồi thử lại.');});
 });
})(typeof window!=='undefined'?window:globalThis);
