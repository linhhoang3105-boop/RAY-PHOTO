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
 // RAY v137: khung Makeup hiện ảnh đã chỉnh trong RAY. Ảnh cuối vẫn = hiệu ứng(makeup(ảnh gốc)); khung xem lấy
 // ảnh đã chỉnh E cộng phần makeup đổi so với ảnh gốc O, nhân độ dốc của chuỗi hiệu ứng đo bằng lượt dựng ảnh gốc dịch ±step.
 const LOOK=Object.freeze({step:40,min:.15,max:2.6});
 const lookUnit=(LOOK.max-LOOK.min)/255;
 function lookShift(plain){const out=new Uint8ClampedArray(plain);for(let i=0;i<out.length;i++)if(i%4!==3)out[i]=plain[i]+(plain[i]<128?LOOK.step:-LOOK.step);return out;}
 function lookSlope(plain,flat,moved){
  const out=new Uint8ClampedArray(plain.length);
  for(let i=0;i<plain.length;i+=4){for(let j=i;j<i+3;j++){const v=(moved[j]-flat[j])/(plain[j]<128?LOOK.step:-LOOK.step);out[j]=Math.round((Math.min(LOOK.max,Math.max(LOOK.min,v))-LOOK.min)/lookUnit);}out[i+3]=255;}
  return out;
 }
 // d: khung Lab (ảnh gốc + makeup), sửa tại chỗ. Điểm không có makeup (d = plain) nhận đúng ảnh đã chỉnh.
 function applyLook(d,edited,plain,slope=null){
  for(let i=0;i<d.length;i+=4)for(let j=i;j<i+3;j++){const o=plain[j],l=d[j];d[j]=l===o?edited[j]:edited[j]+(l-o)*(slope?LOOK.min+slope[j]*lookUnit:1);}
  return d;
 }
 return {signature,withoutLegacy,render,LOOK,lookShift,lookSlope,applyLook};
});
