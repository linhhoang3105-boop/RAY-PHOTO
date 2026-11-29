/* Small adapter primitives; the supplied V5.90 renderer remains in its own module. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayMakeupLabCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const channels=['skin','smooth','lip','blush'];
 function signature(value){
  if(!value)return '';if(typeof value!=='object')throw Error('Trạng thái Makeup không hợp lệ.');
  let hash=2166136261,count=0;const byte=b=>{hash=Math.imul(hash^(b&255),16777619)>>>0;count++;};
  const text=s=>{for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);byte(c);byte(c>>>8);}};
  const visit=(v,depth)=>{if(depth>80)throw Error('Trạng thái Makeup quá sâu.');if(v===null||typeof v!=='object'){text(typeof v+':'+(JSON.stringify(v)??'null')+';');return;}if(ArrayBuffer.isView(v)){text(v.constructor.name+':'+v.byteLength+':');for(const b of new Uint8Array(v.buffer,v.byteOffset,v.byteLength))byte(b);text(';');return;}if(Array.isArray(v)){text('[');for(const item of v){visit(item,depth+1);text(',');}text(']');return;}text('{');for(const key of Object.keys(v).sort()){text(JSON.stringify(key)+':');visit(v[key],depth+1);text(',');}text('}');};
  visit(value,0);return 'v590:'+count+':'+hash.toString(16).padStart(8,'0');
 }
 function withoutLegacy(settings,action,full=true){
  const keys=full?[...channels,'brow']:channels,unique=[...new Set(settings)],saved=unique.map(v=>keys.map(k=>v[k]));
  try{for(const value of unique)for(const key of keys)value[key]=0;return action();}
  finally{unique.forEach((value,i)=>keys.forEach((key,j)=>{if(saved[i][j]===undefined)delete value[key];else value[key]=saved[i][j];}));}
 }
 function render({engine,context,width,height,image,document,settings,legacy}){
  if(!document)return legacy();if(typeof engine?.renderInto!=='function')throw Error('Makeup V5.90 chưa sẵn sàng. Chờ tải xong rồi thử lại.');
  // Full V5.90 makeup is evaluated once, before the retained native hair dye.
  // Older partial documents keep their previously independent native brow.
  return withoutLegacy(settings,()=>{engine.renderInto(context,width,height,image,document);return legacy();},document.scope==='full');
 }
 return {signature,withoutLegacy,render};
});
