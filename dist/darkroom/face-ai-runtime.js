/* Verified, lazy GFPGAN download and on-device ONNX inference for "Làm nét mặt AI"; never uploads photos.
   v260: the model runs as a chain of small stages (vendor/face-ai/stages.json, made by scripts/models/split-gfpgan.py) that
   read their own part of the same 86 MB of weights. Peak WASM memory per face: about 81 MB instead of 555 MB; same face. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayFaceAIRuntime=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const model={id:'gfpgan-1.4-int8w-v1',bytes:85541668,sha256:'a9325c9a3420252ca219b9dd733ac5b8f326e9c64f7f586b48094e314c691789',chunks:6,megabytes:86,stages:'33fe283f7a2bae3577c97230ab8fc92e09367276d2d85add15208eaa4559c12d'},N=512;
 // Hands a big buffer back at once. Left to the garbage collector, a run piled up over 400 MB of finished buffers in WebKit.
 let bin=null;
 function drop(view){
  const buffer=view?.buffer;if(!buffer?.byteLength)return;
  try{if(typeof buffer.transfer==='function')buffer.transfer(0);else{if(!bin){bin=new MessageChannel();bin.port2.close();}bin.port1.postMessage(0,[buffer]);}}catch{}
 }
 const free=(...maps)=>{for(const map of maps)drop(map[0]);};
 async function hash(data,subtle){return Array.from(new Uint8Array(await subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');}
 async function cached(root,{storage=globalThis.caches,read=url=>fetch(url)}={}){
  // True only when every range is already stored on this device (no network use).
  try{const response=await read(root+'model.json');if(!response.ok)return false;const manifest=await response.json(),cache=await storage?.open('ray-face-ai-'+model.id);if(!cache||!Array.isArray(manifest.chunks))return false;for(const chunk of manifest.chunks)if(!await cache.match(root+chunk.file))return false;return true;}catch{return false;}
 }
 // Opens the model without holding it: {plan, read(pack,total), rest()}. Weights stay in the device cache and are read one
 // 16 MB range at a time; only when the browser has no cache are the ranges kept in memory. Every range is verified once.
 async function openModel(root,report=()=>{},{read=url=>fetch(url),storage=globalThis.caches,subtle=globalThis.crypto?.subtle}={}){
  if(!subtle)throw Error('Trình duyệt chưa hỗ trợ tải AI an toàn. Mở RAY qua HTTPS rồi thử lại.');
  const response=await read(root+'model.json');if(!response.ok)throw Error('Chưa tải được thông tin AI làm nét mặt. Kiểm tra mạng rồi thử lại.');const manifest=await response.json();
  if(manifest.id!==model.id||manifest.bytes!==model.bytes||manifest.sha256!==model.sha256||!Array.isArray(manifest.chunks)||manifest.chunks.length!==model.chunks)throw Error('Tệp AI làm nét mặt chưa đúng phiên bản. Tải lại RAY rồi thử lại.');
  const steps=await read(root+'stages.json');if(!steps.ok)throw Error('Chưa tải được thông tin AI làm nét mặt. Kiểm tra mạng rồi thử lại.');const text=new Uint8Array(await steps.arrayBuffer());
  if(await hash(text,subtle)!==model.stages)throw Error('Tệp AI làm nét mặt chưa đúng phiên bản. Tải lại RAY rồi thử lại.');const plan=JSON.parse(new TextDecoder().decode(text));
  let cache=null;try{cache=await storage?.open('ray-face-ai-'+model.id);}catch{}
  const chunks=[];let offset=0,last=-1;
  for(const chunk of manifest.chunks){
   if(!/^gfpgan-1\.4-int8w-\d{2}\.bin$/.test(chunk.file)||!Number.isInteger(chunk.bytes)||chunk.bytes<1||chunk.bytes>20*1024*1024||offset+chunk.bytes>model.bytes||!/^[a-f0-9]{64}$/.test(chunk.sha256))throw Error('Tệp AI làm nét mặt chưa hợp lệ. Tải lại RAY rồi thử lại.');
   chunks.push({url:root+chunk.file,bytes:chunk.bytes,sha256:chunk.sha256,start:offset,good:false,kept:null});offset+=chunk.bytes;
  }
  if(offset!==model.bytes)throw Error('Tệp AI làm nét mặt chưa toàn vẹn. Thử tải lại.');
  const progress=loaded=>{const percent=Math.min(100,Math.floor(loaded/model.bytes*100));if(percent!==last){last=percent;report('Đang tải AI làm nét mặt · '+Math.round(loaded/1e6)+' / '+model.megabytes+' MB · '+percent+'%');}};
  async function download(chunk){
   const response=await read(chunk.url);if(!response.ok)throw Error('Chưa tải xong AI làm nét mặt. Kiểm tra mạng rồi thử lại.');const data=new Uint8Array(chunk.bytes);let length=0;
   if(response.body?.getReader){const reader=response.body.getReader();try{for(;;){const {done,value}=await reader.read();if(done)break;if(length+value.length>data.length)throw Error('Tệp AI tải chưa đúng. Thử lại khi mạng ổn định.');data.set(value,length);length+=value.length;progress(chunk.start+length);}}finally{reader.releaseLock();}}
   else{const incoming=new Uint8Array(await response.arrayBuffer());length=incoming.length;if(length===data.length)data.set(incoming);}
   if(length!==chunk.bytes||await hash(data,subtle)!==chunk.sha256)throw Error('Tệp AI làm nét mặt tải chưa đủ hoặc bị lỗi. Thử lại.');
   chunk.good=true;let stored=false;try{if(cache){await cache.put(chunk.url,new Response(data,{headers:{'Content-Type':'application/octet-stream'}}));stored=!!await cache.match(chunk.url);}}catch{}
   if(!stored)chunk.kept=data;progress(chunk.start+chunk.bytes);return data;
  }
  async function load(chunk){
   if(chunk.kept)return chunk.kept;
   try{const saved=await cache?.match(chunk.url);if(saved){const data=new Uint8Array(await saved.arrayBuffer());if(data.length===chunk.bytes&&(chunk.good||await hash(data,subtle)===chunk.sha256)){chunk.good=true;return data;}drop(data);await cache.delete(chunk.url);}}catch{}
   return download(chunk);
  }
  let missing=0;for(const chunk of chunks){let saved=null;try{saved=await cache?.match(chunk.url);}catch{}if(!saved){missing++;const data=await download(chunk);if(!chunk.kept)drop(data);}}
  if(!missing)report('Đang đọc AI làm nét mặt đã lưu trên máy…');
  let held=null;const letGo=()=>{if(held&&!held.chunk.kept)drop(held.data);held=null;};
  return{plan,
   async read(pack,total){
    const out=new Uint8Array(total);
    for(const chunk of chunks){
     const end=chunk.start+chunk.bytes,hits=pack.filter(([at,,n])=>at<end&&at+n>chunk.start);if(!hits.length)continue;
     if(held?.chunk!==chunk){letGo();held={chunk,data:await load(chunk)};}
     for(const [at,to,n]of hits){const from=Math.max(at,chunk.start),stop=Math.min(at+n,end);out.set(held.data.subarray(from-chunk.start,stop-chunk.start),to+from-at);}
    }
    return out;
   },
   rest:letGo};
 }
 // Maps are [data,[1,channels,height,width]]. A strip takes `h` rows from `y`; `pad` rows on an inner edge only feed neighbours.
 const strip=([data,[,c,H,W]],y,h)=>{const out=new data.constructor(c*h*W);for(let k=0;k<c;k++)out.set(data.subarray((k*H+y)*W,(k*H+y+h)*W),k*h*W);return[out,[1,c,h,W]];};
 function strips(total,h,pad){const out=[];for(let from=0;from<total;){const y=Math.max(0,Math.min(total-h,from-pad)),to=y+h>=total?total:y+h-pad;out.push({y,from,to});from=to;}return out;}
 // Share of the time each stage takes, for the percentage shown while drawing.
 const TIME={e0:3,e1:5,linear:1,e2:2,e3:3,e4:4,g0:1,g1:3,g2:12,g3:17,g4:19,g5:30};
 async function face(x,ort,box,step){
  const {plan}=box,{rows,pad}=plan,tensor=([data,dims])=>new ort.Tensor(data instanceof Int8Array?'int8':'float32',data,dims);let done=0;
  async function open(name){
   const stage=plan.stages[name],weights=await box.read(stage.pack,stage.bytes);box.rest();
   try{return await ort.InferenceSession.create(Uint8Array.from(atob(stage.graph),c=>c.charCodeAt(0)),{executionProviders:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:false,enableMemPattern:false,externalData:[{path:'w',data:weights}]});}finally{drop(weights);}
  }
  async function once(session,maps,take){
   const feeds={};let result=null;
   try{for(const name in maps)feeds[name]=tensor(maps[name]);result=await session.run(feeds);for(const name in result)take(name,result[name].data,result[name].dims);}
   finally{for(const name in feeds)feeds[name].dispose?.();if(result)for(const value of Object.values(result))value.dispose?.();}
  }
  async function stage(name,maps){
   const session=await open(name),out={};try{await once(session,maps,(key,data,dims)=>{out[key]=[data,Array.from(dims)];});}finally{await session.release();}
   step(done+=TIME[name]);return out;
  }
  // total: rows of the map the strips are counted in; an output with twice as many rows keeps the same share of each strip.
  async function striped(name,total,maps,shapes){
   const session=await open(name),h=rows[name],out={},list=strips(total,h,pad);for(const key in shapes)out[key]=[new Float32Array(shapes[key].reduce((a,b)=>a*b)),shapes[key]];
   try{
    for(let i=0;i<list.length;i++){
     const {y,from,to}=list[i],feeds=maps(y,h);await once(session,feeds,(key,data)=>{
      const [whole,[,c,H,W]]=out[key],k=H/total;for(let n=0;n<c;n++)whole.set(data.subarray((n*h+from-y)*k*W,(n*h+to-y)*k*W),(n*H+from*k)*W);drop(data);
     });
     for(const key in feeds)if(key!=='w')free(feeds[key]);
     step(done+TIME[name]*(i+1)/list.length);
    }
   }finally{await session.release();}
   done+=TIME[name];return out;
  }
  // The 4096 → 8192 matrix, 4 MB at a time (as one Gemm node it alone needed 134 MB).
  async function linear(flat){
   const L=plan.linear,whole=async([at,n])=>(await box.read([[at,0,n]],n)).buffer,scale=new Float32Array(await whole(L.scale)),bias=new Int8Array(await whole(L.bias)),biasScale=new Float32Array(await whole(L.biasScale)),out=new Float32Array(8192),W=4096,part=1024;
   for(let j=0;j<out.length;j+=part){
    const q=new Int8Array((await box.read([[L.weight[0]+j*W,0,part*W]],part*W)).buffer);
    for(let r=0;r<part;r++){let sum=0;for(let i=0,b=r*W;i<W;i++)sum+=q[b+i]*flat[i];out[j+r]=sum*scale[j+r]+bias[j+r]*biasScale[j+r];}drop(q);
   }
   box.rest();step(done+=TIME.linear);return[out,[1,16,512]];
  }
  async function noise(name,n){const out=[];for(const [at,length]of plan.noise[name])out.push([new Int8Array((await box.read([[at,0,length]],length)).buffer),[1,1,n,n]]);return out;}
  // Every map is dropped right after the last stage that reads it.
  const picture=[x,[1,3,N,N]],{d0}=await striped('e0',256,(y,h)=>({x:strip(picture,2*y,2*h)}),{d0:[1,64,256,256]});
  const {d1,d2,d3,d4,d5,m,f}=await stage('e1',{d0}),w=await linear(f[0]);free(f);
  const {u0,u1,u2,u3}=await stage('e2',{m,d5,d4,d3,d2});free(m,d5,d4,d3);
  const {u4}=await stage('e3',{u3,d2});free(d2);const {u5}=await striped('e4',128,(y,h)=>({u4:strip(u4,y,h),d1:strip(d1,y,h)}),{u5:[1,64,256,256]});free(d1);
  const {a4,r4}=await stage('g0',{w,u0,u1});free(u0,u1);const {a6,r6}=await stage('g1',{w,u2,a4,r4});free(u2,a4,r4);const {a8,r8}=await stage('g2',{w,u3,a6,r6});free(u3,a6,r6);
  let [n0,n1]=await noise('g3',128);const {a10,r10}=await striped('g3',128,(y,h)=>({w,u4:strip(u4,y,h),a8:strip(a8,y/2,h/2),r8:strip(r8,y/2,h/2),n0:strip(n0,y,h),n1:strip(n1,y,h)}),{a10:[1,256,128,128],r10:[1,3,128,128]});free(u4,a8,r8,n0,n1);
  [n0,n1]=await noise('g4',256);const {a12,r12}=await striped('g4',256,(y,h)=>({w,u5:strip(u5,y,h),a10:strip(a10,y/2,h/2),r10:strip(r10,y/2,h/2),n0:strip(n0,y,h),n1:strip(n1,y,h)}),{a12:[1,128,256,256],r12:[1,3,256,256]});free(a10,r10,n0,n1);
  [n0,n1]=await noise('g5',512);const out=await striped('g5',256,(y,h)=>({w,u5:strip(u5,y,h),d0:strip(d0,y,h),a12:strip(a12,y,h),r12:strip(r12,y,h),n0:strip(n0,2*y,2*h),n1:strip(n1,2*y,2*h)}),{y:[1,3,N,N]});free(u5,d0,a12,r12,n0,n1);
  return out.y[0];
 }
 // tensors: Float32Array [1,3,512,512] each. Returns outputs in the same order; one face at a time, every session released.
 async function infer(tensors,ort,box,report=()=>{}){
  const outputs=[];report('Đang mở AI làm nét mặt…');
  for(let i=0;i<tensors.length;i++){
   let last=-1;const step=part=>{const percent=Math.min(99,Math.floor(part));if(percent===last)return;last=percent;report(tensors.length>1?'AI đang vẽ lại chi tiết mặt '+(i+1)+'/'+tensors.length+' · '+percent+'%… Có thể mất 10–40 giây mỗi mặt.':'AI đang vẽ lại chi tiết mặt · '+percent+'%… Có thể mất 10–40 giây.');};
   step(0);const data=await face(tensors[i],ort,box,step);if(data.length!==3*N*N)throw Error('AI chưa trả được khuôn mặt hợp lệ.');for(const v of data)if(!Number.isFinite(v))throw Error('AI trả kết quả lỗi số.');outputs.push(data);
  }
  return outputs;
 }
 return{model,hash,cached,openModel,strips,strip,infer};
});
