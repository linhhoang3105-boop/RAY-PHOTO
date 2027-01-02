/* One local album connection; list metadata without retaining every source and history in memory. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayAlbumStore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const fields=['id','name','mime','origin','draftId','created','updated','poster','steps','advancedDraft','premiumDraft','variant','width','height','editKey'];
 function metadata(row){return Object.fromEntries(fields.filter(k=>row[k]!==undefined).map(k=>[k,row[k]]));}
 function storageError(error){if(error?.name==='QuotaExceededError')return Object.assign(new Error('Kho trên thiết bị đã đầy. Bạn vẫn có thể tải kết quả về máy; quản lý các tệp cũ trong Kho ảnh để dành chỗ cho nháp.'),{cause:error});
  // Lỗi của chính trình duyệt là tiếng Anh kỹ thuật: nói lại bằng lời dễ hiểu, giữ lỗi gốc ở cause.
  if(typeof DOMException!=='undefined'&&error instanceof DOMException||/^(?:UnknownError|DataCloneError|NotReadableError|AbortError|InvalidStateError|TransactionInactiveError|RangeError)$/.test(error?.name||''))return Object.assign(new Error('Trình duyệt chưa cho cất ảnh vào Kho. Ảnh đang chỉnh vẫn còn; bấm Lưu ảnh để giữ kết quả về máy.'),{cause:error});
  return error||new Error('Chưa lưu được kho ảnh. Kết quả đang chỉnh vẫn còn.');}
 // v266: Safari ở thẻ Riêng tư không cho cất tệp ảnh (Blob/File) vào kho, chỉ nhận byte thường ("Error preparing Blob/File
 // data to be stored in object store"); tệp vừa chọn mà máy đã dọn bản tạm cũng báo y vậy. Lúc đó đổi tệp sang byte rồi cất,
 // khi đọc thì dựng lại tệp như cũ. Máy cất được tệp thì mọi thứ giữ nguyên như trước.
 const MARK='ray-file-bytes',isFile=v=>typeof Blob!=='undefined'&&v instanceof Blob||/^\[object (?:Blob|File)\]$/.test(Object.prototype.toString.call(v));
 const plain=v=>Array.isArray(v)||v!==null&&typeof v==='object'&&/^\[object Object\]$/.test(Object.prototype.toString.call(v));
 function holdsFiles(value,seen=new Set()){if(isFile(value))return true;if(!plain(value)||seen.has(value))return false;seen.add(value);return Object.values(value).some(v=>holdsFiles(v,seen));}
 const read=new WeakMap();
 function bytesOf(file){let job=read.get(file);if(!job){job=file.arrayBuffer();read.set(file,job);job.catch(()=>read.delete(file));}return job;}
 async function pack(value,seen=new Map()){
  // Video rất nặng thì không chép vào bộ nhớ: thà báo chưa cất được còn hơn làm sập trang.
  if(isFile(value)){if(value.size>96e6)throw new RangeError('file too large to copy');const file={[MARK]:1,bytes:await bytesOf(value),type:value.type||''};if(typeof value.name==='string')Object.assign(file,{name:value.name,lastModified:value.lastModified||0});return file;}
  if(!plain(value))return value;if(seen.has(value))return seen.get(value);
  const out=Array.isArray(value)?[]:{};seen.set(value,out);for(const k of Object.keys(value))out[k]=await pack(value[k],seen);return out;
 }
 function unpack(value,seen=new Set()){
  if(!plain(value)||seen.has(value))return value;
  if(value[MARK]===1)return typeof value.name==='string'&&typeof File==='function'?new File([value.bytes],value.name,{type:value.type,lastModified:value.lastModified}):new Blob([value.bytes],{type:value.type});
  seen.add(value);for(const k of Object.keys(value))value[k]=unpack(value[k],seen);return value;
 }
 let bytesOnly=false;
 // write(dòng) cất một dòng; kho từ chối tệp thì cất lại một lần bằng byte. Kho đầy thì byte cũng không vào được: báo ngay.
 async function keep(row,write){
  if(!holdsFiles(row))return write(row);
  if(bytesOnly){let flat;try{flat={...await pack(row),fileBytes:true};}catch(error){throw storageError(error);}return write(flat);}
  try{return await write(row);}catch(error){
   if((error?.cause||error)?.name==='QuotaExceededError')throw error;
   let flat;try{flat={...await pack(row),fileBytes:true};}catch{throw error;}
   const saved=await write(flat);bytesOnly=true;return saved;
  }
 }
 const restoreRow=row=>{if(!row?.fileBytes)return row;const next=unpack(row);delete next.fileBytes;return next;};
 function create(factory){let pending;
  const open=()=>pending||=(new Promise((resolve,reject)=>{const r=factory.open('buong-toi-album',3);r.onupgradeneeded=()=>{for(const name of ['exports','drafts'])if(!r.result.objectStoreNames.contains(name))r.result.createObjectStore(name,{keyPath:'id'});const store=r.transaction.objectStore('exports');if(!store.indexNames.contains('editKey'))store.createIndex('editKey','editKey');};r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();pending=null;};r.result.onclose=()=>{pending=null;};resolve(r.result);};r.onerror=()=>{pending=null;reject(storageError(r.error));};r.onblocked=()=>{pending=null;reject(new Error('Đóng các tab RAY PHOTO cũ rồi thử mở Kho ảnh lại.'));};}));
  // Safari tự ngắt kho khi trang nằm nền lâu: kết nối cũ không dùng được nữa thì mở lại một lần.
  async function begin(mode,name){try{return(await open()).transaction(name,mode);}catch(error){if(error?.name!=='InvalidStateError')throw error;pending=null;return(await open()).transaction(name,mode);}}
  async function run(mode,action,name='exports'){const tx=await begin(mode,name);return new Promise((resolve,reject)=>{let result;tx.oncomplete=()=>resolve(result);tx.onabort=tx.onerror=event=>reject(storageError(tx.error||event?.target?.error));try{action(tx.objectStore(name),value=>{result=value;});}catch(error){try{tx.abort();}catch{}reject(storageError(error));}});}
  const request=(mode,fn,name)=>run(mode,(store,done)=>{const r=fn(store);r.onsuccess=()=>done(r.result);},name);
  return{open,request,get:async(name,id)=>restoreRow(await request('readonly',s=>s.get(id),name)),put:(name,row)=>keep(row,next=>request('readwrite',s=>s.put(next),name)),list:async name=>(await run('readonly',(store,done)=>{const rows=[],r=store.openCursor();r.onsuccess=()=>{const cursor=r.result;if(!cursor){done(rows);return;}rows.push(metadata(cursor.value));cursor.continue();};},name)).map(row=>unpack(row)),saveExport:async row=>restoreRow(await keep(row,next=>run('readwrite',(store,done)=>{const put=prior=>{const saved={...next,id:prior?.id||row.id,created:prior?.created||row.created};const r=store.put(saved);r.onsuccess=()=>done(saved);};if(!row.editKey){put(null);return;}const r=store.index('editKey').getAll(row.editKey);r.onsuccess=()=>put(r.result.find(prior=>prior.mime===row.mime));})))};
 }
 async function fingerprint(value,crypto=globalThis.crypto){if(!crypto?.subtle)return value;const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');}
 return{metadata,storageError,create,fingerprint,keep,restoreRow};
});
