/* Verified, lazy model download and real ONNX inference; never uploads photos. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayInpaintRuntime=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const model={id:'lama-512-int8-v1',bytes:62074990,sha256:'cab19978adc306622fe37ef60d4a52103b99c98141d499c2a2366a7ed1255dbe'};
 async function hash(data,subtle){return Array.from(new Uint8Array(await subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');}
 async function loadModel(root,report=()=>{},{read=url=>fetch(url),storage=globalThis.caches,subtle=globalThis.crypto?.subtle}={}){
  if(!subtle)throw Error('Trình duyệt chưa hỗ trợ tải AI an toàn. Dùng Vá nền nhanh hoặc mở RAY qua HTTPS.');
  const response=await read(root+'model.json');if(!response.ok)throw Error('Chưa tải được thông tin AI. Kiểm tra mạng rồi thử lại.');const manifest=await response.json();
  if(manifest.id!==model.id||manifest.bytes!==model.bytes||manifest.sha256!==model.sha256||!Array.isArray(manifest.chunks)||manifest.chunks.length!==4)throw Error('Tệp AI chưa đúng phiên bản. Tải lại RAY rồi thử lại.');
  let cache=null;try{cache=await storage?.open('ray-inpaint-'+model.id);}catch{}
  const bytes=new Uint8Array(model.bytes);let offset=0,last=-1,fresh=false; // fresh: something is coming over the network, not from this device or out of the app itself
  const shipped=/^(?:capacitor|https):\/\/localhost\//.test(root);
  const progress=loaded=>{const percent=Math.min(100,Math.floor(loaded/model.bytes*100));if(percent!==last){last=percent;report(fresh?'Đang tải AI tái tạo nền · '+Math.round(loaded/1e6)+' / 62 MB · '+percent+'%':'Đang mở AI tái tạo nền · '+percent+'%');}};
  for(const chunk of manifest.chunks){
   if(!/^lama-512-int8-\d{2}\.bin$/.test(chunk.file)||!Number.isInteger(chunk.bytes)||chunk.bytes<1||chunk.bytes>20*1024*1024||offset+chunk.bytes>bytes.length||!/^[a-f0-9]{64}$/.test(chunk.sha256))throw Error('Tệp AI chưa hợp lệ. Tải lại RAY rồi thử lại.');
   const url=root+chunk.file;let data=null;
   try{const saved=await cache?.match(url);if(saved){const candidate=new Uint8Array(await saved.arrayBuffer());if(candidate.length===chunk.bytes&&await hash(candidate,subtle)===chunk.sha256)data=candidate;else await cache.delete(url);}}catch{}
   if(!data){
    fresh=!shipped;const response=await read(url);if(!response.ok)throw Error('Chưa tải xong AI. Kiểm tra mạng rồi thử lại; vùng tô vẫn được giữ.');data=new Uint8Array(chunk.bytes);let length=0;
    if(response.body?.getReader){const reader=response.body.getReader();try{for(;;){const {done,value}=await reader.read();if(done)break;if(length+value.length>data.length)throw Error('Tệp AI tải chưa đúng. Thử lại khi mạng ổn định.');data.set(value,length);length+=value.length;progress(offset+length);}}finally{reader.releaseLock();}}
    else{const incoming=new Uint8Array(await response.arrayBuffer());length=incoming.length;if(length===data.length)data.set(incoming);}
    if(length!==chunk.bytes||await hash(data,subtle)!==chunk.sha256)throw Error('Tệp AI tải chưa đủ hoặc bị lỗi. Thử lại; vùng tô vẫn được giữ.');
    try{await cache?.put(url,new Response(data,{headers:{'Content-Type':'application/octet-stream'}}));}catch{}
   }
   bytes.set(data,offset);offset+=data.length;progress(offset);
  }
  if(offset!==bytes.length||await hash(bytes,subtle)!==model.sha256)throw Error('Tệp AI chưa toàn vẹn. Thử tải lại AI.');
  return bytes;
 }
 // v238: the exported graph is fixed at 512 × 512, yet only its Fourier tables, two reshape constants and the input and output
 // shapes depend on that size. Writing them again for 256 gives the same network, weights included, without another download.
 function resize(bytes,size){
  const N=size/8,half=N/2+1,te=new TextEncoder(),td=new TextDecoder();if(![256,384].includes(size))throw Error('Cỡ AI chưa hợp lệ.');
  const read=(b,p)=>{let v=0,m=1,x;do{x=b[p++];v+=(x&127)*m;m*=128;}while(x&128);return[v,p];};
  const varint=v=>{const o=[];while(v>127){o.push(v%128|128);v=Math.floor(v/128);}o.push(v);return Uint8Array.from(o);};
  const join=list=>{const o=new Uint8Array(list.reduce((n,x)=>n+x.length,0));let p=0;for(const x of list){o.set(x,p);p+=x.length;}return o;};
  const field=(n,payload)=>join([varint(n*8+2),varint(payload.length),payload]),num=(n,v)=>join([varint(n*8),varint(v)]);
  const each=(b,fn)=>{let p=0;while(p<b.length){const s=p;let tag,body=null;[tag,p]=read(b,p);const w=tag&7;if(w===0){[body,p]=read(b,p);}else if(w===2){let l;[l,p]=read(b,p);body=b.subarray(p,p+l);p+=l;}else if(w===1)p+=8;else if(w===5)p+=4;else throw Error('Mô hình AI chưa đúng định dạng.');fn(Math.floor(tag/8),body,b.subarray(s,p));}};
  const turn=2*Math.PI/N,unit=1/Math.sqrt(N),twice=k=>k===0||k===N/2?1:2,table=(r,c,f)=>{const o=new Float32Array(r*c);for(let i=0;i<r;i++)for(let j=0;j<c;j++)o[i*c+j]=f(turn*(i*j%N))*unit;return{dims:[r,c],data:o};},scaled=t=>{for(let k=0;k<half;k++)for(let n=0;n<N;n++)t.data[k*N+n]*=twice(k);return t;};
  const tables={Cw:table(N,half,Math.cos),Sw:table(N,half,Math.sin),Fh_c:table(N,N,Math.cos),Fh_s:table(N,N,Math.sin),Ainv:scaled(table(half,N,Math.cos)),Binv:scaled(table(half,N,Math.sin))};
  const port=(name,channels)=>join([field(1,te.encode(name)),field(2,field(1,join([num(1,1),field(2,join([1,channels,size,size].map(v=>field(1,num(1,v)))))])))]),constant=(name,dims,type,data)=>field(5,join([...dims.map(v=>num(1,v)),num(2,type),field(8,te.encode(name)),field(9,new Uint8Array(data.buffer))]));
  const head=[],tail=[],parts=[];let graph=null,changed=0;each(bytes,(f,b,raw)=>{if(f===7)graph=b;else(graph?tail:head).push(raw);});if(!graph)throw Error('Mô hình AI chưa đúng định dạng.');
  each(graph,(f,b,raw)=>{
   if(f===13)return; // the 512 px shapes of the inner steps, recorded by the exporter
   if(f===11){parts.push(field(11,port('input',4)));return;}if(f===12){parts.push(field(12,port('output',3)));return;}if(f!==5){parts.push(raw);return;}
   let name='',data=null;const dims=[];each(b,(g,c)=>{if(g===8)name=td.decode(c);else if(g===9)data=c;else if(g===1){if(typeof c==='number')dims.push(c);else{let p=0,v;while(p<c.length){[v,p]=read(c,p);dims.push(v);}}}});
   const t=tables[/\.fu\.(\w+)$/.exec(name)?.[1]];if(t){changed++;parts.push(constant(name,t.dims,1,t.data));return;}
   if(dims.length===1&&(dims[0]===4||dims[0]===5)&&data?.length===dims[0]*8){const v=new BigInt64Array(data.slice().buffer),e=dims[0];if(v[e-1]===33n&&v[e-2]===64n){v[e-1]=BigInt(half);v[e-2]=BigInt(N);changed++;parts.push(constant(name,dims,7,v));return;}}
   parts.push(raw);
  });
  if(changed!==218)throw Error('Mô hình AI chưa đúng định dạng.');
  return join([...head,varint(58),varint(parts.reduce((n,x)=>n+x.length,0)),...parts,...tail]);
 }
 async function open(ort,bytes,size=512,report=()=>{}){
  // v149: nhận mô hình trực tiếp hoặc trong hộp {bytes}; với hộp, bản JS được nhả ngay sau khi phiên đã nạp.
  // Tắt vùng nhớ đệm và kế hoạch bộ nhớ của ORT: đỉnh bộ nhớ thấp hơn một chút, kết quả không đổi.
  const box=bytes&&!ArrayBuffer.isView(bytes)&&bytes.bytes?bytes:null;let data=box?box.bytes:bytes;bytes=null;
  if(size!==512){data=resize(data,size);if(box)box.bytes=null;}
  report('Đang chuẩn bị AI tái tạo nền…');const session=await ort.InferenceSession.create(data,{executionProviders:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:false,enableMemPattern:false});if(box)box.bytes=null;data=null;
  if(session.inputNames.length!==1||session.inputNames[0]!=='input'||!session.outputNames.includes('output')){await session.release?.();throw Error('Mô hình AI chưa đúng định dạng.');}
  return session;
 }
 async function paint(session,prepared,ort,core,report=()=>{}){
  const size=prepared.size||core.size;let input=null,outputs=null;
  try{
   input=new ort.Tensor('float32',prepared.tensor,[1,4,size,size]);report(size===512?'AI đang tái tạo nền và nối chi tiết… Có thể mất vài chục giây.':'AI đang vẽ lại nền…');
   outputs=await session.run({input});const output=outputs.output;
   if(!output||output.dims.join(',')!==[1,3,size,size].join(','))throw Error('AI chưa trả được nền hợp lệ.');
   report('Đang hòa màu viền nền và giữ vùng xanh…');const result=core.result(prepared,output.data);return core.finish?core.finish(prepared,result):result;
  }finally{input?.dispose?.();if(outputs)for(const output of Object.values(outputs))output.dispose?.();}
 }
 async function infer(prepared,ort,bytes,core,report=()=>{}){
  let session=null;try{session=await open(ort,bytes,prepared.size||core.size,report);return await paint(session,prepared,ort,core,report);}finally{await session?.release();}
 }
 return{model,hash,loadModel,resize,open,paint,infer};
});
