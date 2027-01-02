'use strict';
// v244: mở trang không kéo theo mô hình AI nặng; mô hình tải khi dùng tới rồi nằm lại trong bộ nhớ đệm.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'../dist');
function worker({online=true}={}){
 const on={},stored=new Map(),added=[],asked=[];
 const cache={addAll:async list=>{added.push(...list.map(r=>r.url));},match:async r=>stored.get(new URL(r.url).pathname),keys:async()=>[],put:async(r,v)=>{stored.set(new URL(r.url).pathname,v);}};
 const h={URL,Promise,Set,Map,console,importScripts(){},Request:class{constructor(r,o){this.url=typeof r==='string'?r:r.url;this.method='GET';this.mode='cors';this.headers=new Map();Object.assign(this,o);}},Response:{error:()=>'lỗi mạng'},
  caches:{open:async()=>cache,match:async r=>stored.get(typeof r==='string'?r:new URL(r.url).pathname),keys:async()=>[],delete:async()=>true},
  fetch:async r=>{asked.push(new URL(r.url).pathname);if(!h.online)throw Error('mất mạng');return{ok:true,status:200,clone(){return'bản đệm';}};},online};
 h.self={location:{origin:'https://ray.test'},addEventListener:(k,f)=>{on[k]=f;},skipWaiting(){},clients:{claim(){}}};
 vm.createContext(h);vm.runInContext(fs.readFileSync(path.join(dist,'sw.js'),'utf8'),h);
 return{h,added,asked,stored,install:async()=>{let wait;on.install({waitUntil:p=>{wait=p;}});await wait;},get:async p=>{let answer;on.fetch({request:new h.Request('https://ray.test'+p),respondWith:a=>{answer=a;},waitUntil(){}});const r=await answer;await new Promise(setImmediate);return r;}};
}
const MODEL='/RAY-PHOTO/dist/vendor/mediapipe/magic_touch.tflite';

test('mở trang lần đầu không tải tệp AI nào trên 1 MB',async()=>{
 const w=worker();await w.install();assert.ok(w.added.length>200);assert.ok(!w.added.some(f=>/magic_touch/.test(f)));
 const heavy=w.added.filter(f=>/^vendor\//.test(f)&&fs.existsSync(path.join(dist,f))&&fs.statSync(path.join(dist,f)).size>1e6);assert.deepEqual(heavy,[]);
 assert.ok(fs.existsSync(path.join(dist,'vendor/mediapipe/magic_touch.tflite')),'tệp vẫn còn trên trang');
});
test('dùng tới thì tải một lần, mất mạng lần sau vẫn có bản đệm',async()=>{
 const w=worker();await w.get(MODEL);assert.deepEqual(w.asked,[MODEL]);assert.ok(w.stored.has(MODEL));w.h.online=false;assert.equal(await w.get(MODEL),'bản đệm');assert.deepEqual(w.asked,[MODEL],'v264: đã có trong máy thì không hỏi mạng');
 const cold=worker({online:false});assert.equal(await cold.get(MODEL),'lỗi mạng');
});
