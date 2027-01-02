/* v266: iPhone thật vẫn sót người đeo kính nghiêng đầu, và thẻ Riêng tư của Safari không cho cất tệp ảnh.
   – Mô hình tìm mặt cho mặt đó .49 điểm trên Chrome, .36–.38 trên lõi Safari, ngưỡng .35. Nhìn gần năm ô: .66–.83 ở cả hai.
   – Bấm quét lại là tìm kỹ thật, chỉ thêm người chứ không làm mất ai, màu đã chỉnh giữ nguyên.
   – Kho từ chối tệp thì cất bằng byte; đọc ra lại là tệp như cũ. */
const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
global.RAY_TEST_HELPERS=true;const{scan,two}=require('./toc-hai-nguoi-v265.test.cjs');delete global.RAY_TEST_HELPERS;
const Vision=require('../dist/darkroom/vision-hub.js'),Album=require('../dist/album-store.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('mặt mà cả ảnh không thấy, nhìn gần mới thấy, vẫn thành một người có tóc riêng',async()=>{
 for(const serialized of[false,true]){
  const{out,log,who}=await scan({people:two,fast:[0],seen:[0],close:[1],serialized});
  assert.deepEqual(who,[0,1]);assert.equal(log.looks,6,'cả ảnh và năm ô');assert.equal(log.crops,1,'các ô cùng thấy một mặt thì chỉ đặt mốc một lần');assert.equal(log.heads,2);assert.deepEqual(out.errors,[]);
 }
});
test('mép ô cắt ngang mặt thì bỏ, để ô bên cạnh thấy trọn: không tốn lượt đặt mốc cho người đã có',async()=>{
 const edge=[{cx:.6*1200,cy:.6*800,r:110,skin:true}],q=await scan({people:edge,fast:[0],seen:[0]});assert.deepEqual(q.who,[0]);assert.equal(q.log.crops,0);
});
test('lượt tìm kỹ nhìn thêm chín ô nhỏ và soi gần từng mặt mới, kể cả mặt nằm trên vùng giống da',async()=>{
 const real=await scan({people:two,fast:[0],seen:[0],close:[1],assets:{deep:true}});assert.deepEqual(real.who,[0,1]);assert.equal(real.log.looks,15);assert.ok(real.log.near>0);
 const coat=await scan({people:[two[0],{...two[1],skin:true,near:false}],fast:[0],seen:[0],close:[1],assets:{deep:true}});assert.deepEqual(coat.who,[0],'vai áo nâu không thành người');
});

const face=(x,y=.4)=>[{x:x-.05,y:y-.05},{x,y},{x:x+.05,y:y+.05}];
function hub(answer){
 const calls=[],n=12;
 const run=async(image,{kinds,prior,deep})=>{calls.push({kinds:kinds.slice(),deep:!!deep,faces:prior?.faces?.length});const a=answer({kinds,deep,calls});if(a==='hỏng')throw Error('mất mạng');
  const maps=prior?.maps||{width:4,height:3,skin:new Uint8Array(n),hair:new Uint8Array(n).fill(calls.length),foreground:new Uint8Array(n)};
  return{maps,semantic:{skin:new Uint8Array(n),hair:new Uint8Array(n),other:new Uint8Array(n)},faces:kinds.includes('face')?a:prior?.faces||[],poses:[],instances:[],errors:[],reasons:[],warnings:[]};};
 return{calls,hub:Vision.createHub({run,analysisImage:async()=>({width:4,height:3}),setTimer:()=>{}})};
}
const KINDS=['segment','hair','face'];
test('quét lại tìm mặt kỹ hơn; thấy thêm người thì tách tóc lại với đủ người',async()=>{
 const{hub:h,calls}=hub(({deep})=>deep?[face(.7),face(.4)]:[face(.7)]),photo={};
 assert.equal((await h.ensure(photo,KINDS)).faces.length,1);
 const again=await h.ensure(photo,KINDS,{again:true,retry:true});assert.equal(again.faces.length,2);assert.deepEqual(again.errors,[]);
 assert.deepEqual(calls.map(c=>[c.kinds.join(),c.deep,c.faces]),[['segment,hair,face',false,undefined],['face',true,undefined],['segment,hair',false,2]]);
 await h.ensure(photo,KINDS,{again:true});assert.equal(calls.length,3,'đã tìm kỹ rồi thì không chạy lại mãi');
});
test('lượt tìm kỹ không thấy thêm ai thì thôi, thấy ít hơn cũng không làm mất người cũ',async()=>{
 const{hub:h,calls}=hub(({deep})=>deep?[face(.401)]:[face(.4),face(.7)]),photo={};await h.ensure(photo,KINDS);
 const out=await h.ensure(photo,KINDS,{again:true});assert.deepEqual(out.faces.map(f=>f[1].x),[.401,.7]);assert.equal(calls.length,2,'không phải tách tóc lại');
});
test('lượt tìm kỹ bị hỏng giữa chừng: kết quả đang có giữ nguyên, không báo lỗi',async()=>{
 const{hub:h}=hub(({deep})=>deep?'hỏng':[face(.4)]),photo={},first=await h.ensure(photo,KINDS),out=await h.ensure(photo,KINDS,{again:true});
 assert.equal(out.faces.length,1);assert.deepEqual(out.errors,[]);assert.deepEqual(out.maps,first.maps);
});
test('ảnh chưa dò mặt lần nào, hay công cụ khác xin lại, thì không đi đường tìm kỹ',async()=>{
 const{hub:h,calls}=hub(()=>[face(.4)]),photo={};await h.ensure(photo,KINDS,{again:true});await h.ensure(photo,KINDS);assert.deepEqual(calls.map(c=>c.deep),[false]);
});
test('bộ nhận diện của trang: bấm quét lại khi đã có người thì xin tìm kỹ, lần đầu thì không; nút nằm cạnh danh sách người',()=>{
 const src=read('dist/darkroom/beauty-runtime.js');assert.match(src,/again:BEAUTY\.people\.length>0/);assert.match(src,/querySelector\?\.\('\.beauty-people-title'\)/);assert.match(src,/findMore\.onclick=\(\)=>scan\.click\(\)/);
 const en=JSON.parse(read('source/i18n/en.json'));for(const text of['Thiếu người? Tìm lại','Đang tìm…','Tìm thêm được {0} người.','Đã tìm kỹ lại, vẫn thấy {0} người.','Trình duyệt chưa cho cất ảnh vào Kho. Ảnh đang chỉnh vẫn còn; bấm Lưu ảnh để giữ kết quả về máy.'])assert.ok(en[text],text);
});
test('Makeup nhìn gần cùng năm ô, và đổi khung về đúng chỗ trong ảnh',()=>{
 const src=read('source/makeup-lab/lab.js'),pick=name=>src.match(new RegExp('\\nfunction '+name+'\\([\\s\\S]*?\\n}'))[0];assert.match(src,/proposals=locateFaces\(locator,analysis\)/);
 const h={console,newCanvas:(w,x)=>({width:w,height:x,getContext:()=>({drawImage(image,sx,sy,sw,sh){this.c.crop=[sx,sy,sw,sh];}})})};
 h.newCanvas=(w,x)=>{const c={width:w,height:x};c.getContext=()=>({drawImage(image,sx,sy,sw,sh){c.crop=[sx,sy,sw,sh];}});return c;};
 vm.createContext(h);vm.runInContext(pick('boxOverlap')+pick('locateFaces')+';this.go=locateFaces;',h);
 const W=1000,H=800,at={x:500,y:330,s:120};let looks=0;
 const model={detect(c){looks++;const[x,y,w]=c.crop||[0,0,W];if(!c.crop)return{detections:[]};const k=c.width/w,l=(at.x-at.s/2-x)*k,t=(at.y-at.s/2-y)*k;return l>0&&t>0&&l+at.s*k<c.width&&t+at.s*k<c.height?{detections:[{boundingBox:{originX:l,originY:t,width:at.s*k,height:at.s*k}}]}:{detections:[]};}};
 const out=h.go(model,{width:W,height:H});assert.equal(looks,6);assert.equal(out.length,1);const b=out[0].boundingBox;
 for(const[got,want]of[[b.originX,440],[b.originY,270],[b.width,120],[b.height,120]])assert.ok(Math.abs(got-want)<2,got+' '+want);
});

/* ===== Kho ảnh ===== */
// kho giả giống Safari ở thẻ Riêng tư: dòng nào có tệp thì từ chối bằng đúng câu trên máy người dùng
function phone({refuse=true,name='UnknownError',sync=false}={}){
 const rows={exports:new Map(),drafts:new Map()},log=[];const files=v=>v instanceof Blob||v&&typeof v==='object'&&!(v instanceof ArrayBuffer)&&Object.values(v).some(files);
 const error=()=>new DOMException('Error preparing Blob/File data to be stored in object store',name);
 const db={close(){},transaction(store){const tx={};let waits=0,dead=false;const ask=work=>{const r={};waits++;setImmediate(()=>{if(dead)return;try{r.result=work();r.onsuccess?.();}catch(e){dead=true;tx.error=e;tx.onerror?.({target:tx});return;}waits--;setImmediate(()=>{if(!waits&&!dead)tx.oncomplete?.();});});return r;};
  const s={get:id=>ask(()=>structuredClone(rows[store].get(id))),put:row=>{const has=files(row);log.push(has?'tệp':'byte');if(has&&refuse&&sync)throw error();return ask(()=>{if(has&&refuse)throw error();rows[store].set(row.id,structuredClone(row));});},
   index:()=>({getAll:key=>ask(()=>[...rows[store].values()].filter(r=>r.editKey===key).map(r=>structuredClone(r)))}),
   openCursor(){const all=[...rows[store].values()].map(r=>structuredClone(r));let i=0;const r={};const step=()=>{waits++;setImmediate(()=>{r.result=i<all.length?{value:all[i++],continue:step}:null;r.onsuccess();waits--;setImmediate(()=>{if(!waits)tx.oncomplete?.();});});};step();return r;}};
  tx.objectStore=()=>s;tx.abort=()=>{};return tx;}};
 return{rows,log,db,factory:{open(){const r={result:db};setImmediate(()=>r.onsuccess());return r;}}};
}
// mỗi bài một bản kho mới: việc "máy này chỉ nhận byte" được nhớ trong phiên
const fresh=()=>{const key=require.resolve('../dist/album-store.js');delete require.cache[key];return require(key);};
const draft=()=>({id:'a',name:'Ảnh',mime:'image/jpeg',origin:'draft',sourceFile:new File(['ảnh gốc'],'IMG_1.jpg',{type:'image/jpeg',lastModified:1234}),poster:new Blob(['nhỏ'],{type:'image/jpeg'}),state:{history:[{pixels:new Uint8Array([1,2,3])}],media:{file:new Blob(['phim'],{type:'video/mp4'})},none:null}});
test('Safari không cho cất tệp: nháp vẫn lưu được, mở ra lại đúng tệp, đúng tên, đúng từng byte',async()=>{
 for(const how of[{},{name:'DataCloneError',sync:true}]){
  const p=phone(how),album=fresh().create(p.factory),row=draft();await album.put('drafts',row);assert.deepEqual(p.log,['tệp','byte']);assert.ok(row.sourceFile instanceof File,'dòng đang dùng không bị đổi');
  const back=await album.get('drafts','a');assert.ok(back.sourceFile instanceof File);assert.equal(back.sourceFile.name,'IMG_1.jpg');assert.equal(back.sourceFile.type,'image/jpeg');assert.equal(back.sourceFile.lastModified,1234);
  assert.equal(await back.sourceFile.text(),'ảnh gốc');assert.equal(await back.poster.text(),'nhỏ');assert.equal(await back.state.media.file.text(),'phim');assert.deepEqual([...back.state.history[0].pixels],[1,2,3]);assert.equal(back.state.none,null);assert.equal('fileBytes'in back,false);
  await album.put('drafts',row);assert.deepEqual(p.log,['tệp','byte','byte'],'biết máy này chỉ nhận byte thì không thử tệp nữa');
  const[listed]=await album.list('drafts');assert.ok(listed.poster instanceof Blob);assert.equal(listed.sourceFile,undefined);
 }
});
test('ảnh đã xuất cũng vào được Kho ảnh, lưu lại cùng bản chỉnh thì thay dòng cũ',async()=>{
 const p=phone(),album=fresh().create(p.factory),row=id=>({id,name:'x',mime:'image/jpeg',editKey:'k',blob:new Blob([id],{type:'image/jpeg'}),poster:null,created:5});
 const one=await album.saveExport(row('một'));assert.ok(one.blob instanceof Blob);const two=await album.saveExport(row('hai'));assert.equal(two.id,'một');assert.equal(p.rows.exports.size,1);assert.equal(await(await album.get('exports','một')).blob.text(),'hai');
});
test('máy cất được tệp thì mọi thứ như trước: cất đúng dòng đó, không đổi sang byte',async()=>{
 const p=phone({refuse:false}),album=fresh().create(p.factory);await album.put('drafts',draft());assert.deepEqual(p.log,['tệp']);assert.ok(p.rows.drafts.get('a').sourceFile instanceof Blob);assert.equal(p.rows.drafts.get('a').fileBytes,undefined);
});
test('kho đầy thì báo đầy, không thử lại; lỗi kỹ thuật tiếng Anh không hiện ra cho người dùng',async()=>{
 const full=phone({name:'QuotaExceededError'});await assert.rejects(fresh().create(full.factory).put('drafts',draft()),/đã đầy/);assert.deepEqual(full.log,['tệp']);
 const gone=draft();gone.sourceFile.arrayBuffer=async()=>{throw new DOMException('gone','NotReadableError');};
 await assert.rejects(fresh().create(phone().factory).put('drafts',gone),error=>/chưa cho cất ảnh vào Kho/.test(error.message)&&/preparing Blob/.test(error.cause.message));
 // video quá nặng ở máy chỉ nhận byte: không chép vào bộ nhớ, báo bằng tiếng Việt, cả lần đầu lẫn khi đã biết máy
 const p=phone(),album=fresh().create(p.factory),heavy=()=>{const row=draft();Object.defineProperty(row.sourceFile,'size',{value:2e8});return row;};
 await assert.rejects(album.put('drafts',heavy()),/chưa cho cất ảnh vào Kho/);await album.put('drafts',draft());await assert.rejects(album.put('drafts',heavy()),/chưa cho cất ảnh vào Kho/);assert.deepEqual(p.log,['tệp','tệp','byte']);
 const own=new Error('Câu của RAY');assert.equal(Album.storageError(own),own);
});
test('công thức có ảnh nhỏ và sticker dùng chung cách cất này',async()=>{
 const{presetStore}=await import('../dist/darkroom/my-presets-store.mjs');const calls=[];
 global.RayAlbumStore={keep:async(row,write)=>{calls.push('keep');return write({id:row.id,flat:true});},restoreRow:row=>row?.flat?{...row,thumbnail:'ảnh'}:row};
 try{
  const p=phone(),factory={open(){const r={result:{transaction:()=>p.db.transaction('drafts')}};setImmediate(()=>r.onsuccess());return r;}},s=presetStore(factory);
  await s.put({id:'c',thumbnail:new Blob(['n'])});assert.deepEqual(calls,['keep']);assert.equal((await s.get('c')).thumbnail,'ảnh');
 }finally{delete global.RayAlbumStore;}
 const src=read('dist/darkroom/sticker-store.js');assert.match(src,/files\(\)\.keep\(row,write\)/);assert.match(src,/getAll\(\)\)\)\.map\(back\)/);
});
test('nháp tự lưu bị từ chối thì chỉ nói một lần cho mỗi ảnh; bấm Lưu nháp thì luôn nói',()=>{
 const src=read('dist/darkroom/session.js');assert.match(src,/if\(showMessage\|\|warnedKey!==key\)notify\(/);assert.match(src,/warnedKey=key;return false;/);
 const studio=read('dist/studio.js');assert.match(studio,/await album\.put\('drafts',record\)/);assert.match(studio,/await album\.get\('drafts',rec\.draftId\)/);
});
