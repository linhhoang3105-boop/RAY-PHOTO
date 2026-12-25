/* RAY "Cứu cháy sáng" (v226): một nút, một thanh 0–100. Bước này là bước đầu tiên của mọi lần dựng ảnh: nó sửa tấm ảnh gốc rồi
   mới đưa vào các bước đang có (cứu nét, xóa người, thay nền, trang điểm, ánh sáng, màu phim, nắng). Các bước đó không đổi.
   Đo và tính chạy trong worker; bản xem trước và bản lưu dùng chung một bộ bản đồ và một công thức (highlight-core.js).
   Phiên chỉ giữ {amount, v}; bản đồ được đo lại từ ảnh khi mở nháp. v = đời của phép tính (v242: 2); nháp không có v là đời 1 và giữ ảnh như cũ. */
(function(root){
 'use strict';
 const Core=root.RayHighlightCore;if(!Core||typeof document==='undefined'||typeof render!=='function')return;
 const LABEL='Cứu cháy sáng',LATEST=2,FINE='Ảnh không bị cháy sáng',STRIP=512,make=()=>document.createElement('canvas');
 const photo=()=>typeof source!=='undefined'?source:null,small=()=>typeof preview!=='undefined'?preview:null,master=()=>root.RayPhotoEdit?.original?.()||photo();
 const filming=()=>document.body.classList.contains('ray-video-mode'),free=c=>{if(c)c.width=c.height=0;};
 let state=null,plans=[],kept=[],trash=[],serial=0,bypass=false,within=false,pending=null,again=false,measuring=null,busy=false,mapOn=false,asked=false,report=null,ui=null;

 // ---- Worker: mở khi cần, đóng sau 30 giây rảnh để trả bộ nhớ. Không có worker (tệp mở trực tiếp) thì tính ngay trên trang.
 let worker=null,sent=new Set(),engine=null,broken=location.protocol==='file:'||typeof Worker==='undefined',idle=0;const jobs=new Map();
 function close(){clearTimeout(idle);idle=0;worker?.terminate();worker=null;sent.clear();const list=[...jobs.values()];jobs.clear();for(const j of list)j.reject(Error('stopped'));}
 function open(){
  if(worker||broken)return worker;
  try{
   worker=new Worker('highlight-worker.js');
   worker.onmessage=({data})=>{const job=jobs.get(data.id);if(!job)return;jobs.delete(data.id);if(!jobs.size){clearTimeout(idle);idle=setTimeout(close,30000);}data.error?job.reject(Error(data.error)):job.resolve(data);};
   worker.onerror=event=>{event.preventDefault?.();broken=true;close();};
  }catch{broken=true;worker=null;}
  return worker;
 }
 // build(known) trả về [tin nhắn, danh sách chuyển]; known(key) cho biết worker đã giữ bản đồ hoặc ảnh đó chưa.
 async function ask(build){
  for(let turn=0;turn<2&&open();turn++)try{clearTimeout(idle);const [message,list=[]]=build(key=>sent.has(key)||(sent.add(key),false));return await new Promise((resolve,reject)=>{const id=++serial;jobs.set(id,{resolve,reject});worker.postMessage({...message,id},list);});}catch{sent.clear();}
  await new Promise(resolve=>setTimeout(resolve,0));engine??=Core.engine();return engine(build(()=>false)[0]);
 }

 // ---- Hình học: bản đồ đo trên ảnh lúc đo; cắt, xoay, lật sau đó thì đi theo.
 const screen=()=>document.getElementById('view');
 function shape(){try{const g=root.RayPhotoEdit?.capture?.();return g&&Array.isArray(g.matrix)?{width:g.width,height:g.height,matrix:g.matrix.map(Number)}:null;}catch{return null;}}
 function place(entry){
  const now=shape(),G=root.RayPhotoCore;if(!now||!entry.made||!G)return{};const matrix=G.multiply(entry.made.matrix,G.inverse(now.matrix));
  return matrix.every((v,i)=>Math.abs(v-[1,0,0,1,0,0][i])<1e-9)&&now.width===entry.made.width&&now.height===entry.made.height?{}:{matrix,view:{width:now.width,height:now.height},origin:{width:entry.made.width,height:entry.made.height}};
 }
 const patches=()=>{try{return root.RayRemove?.count?String(root.RayRemove.layerSignature('source')):'';}catch{return'';}};
 function planNow(){const m=master(),sig=patches(),v=age(),mine=plans.filter(e=>e.master===m&&e.v===v);return mine.find(e=>e.sig===sig)||mine[0]||null;}
 const age=()=>state?.v||LATEST;
 const live=()=>!!state&&state.amount>0&&!bypass&&!filming()&&!!photo();
 const keyFor=entry=>[entry.id,state.amount,(shape()?.matrix||[]).join()].join('|');
 function fits(src){const f=shape()||photo();return !!f&&Math.abs(src.width/f.width-src.height/f.height)<=.02*Math.max(src.width/f.width,src.height/f.height)+1/Math.min(f.width,f.height);}

 // ---- Áp: mỗi ảnh vào có một canvas đã sửa; cùng ảnh vào và cùng mức thì cùng một canvas, để bộ đệm của các bước sau còn đúng.
 function bin(canvas){trash.push(canvas);while(trash.length>2)free(trash.shift());}
 function drop(test){kept=kept.filter(e=>{if(!test(e))return true;bin(e.canvas);return false;});}
 function keep(src,key,canvas){drop(e=>e.src===src||e.canvas.width*e.canvas.height>4e6&&e.src!==photo());while(kept.length>=4)bin(kept.shift().canvas);kept.push({src,key,canvas});return canvas;}
 function strips(canvas,work){const c=canvas.getContext('2d',{willReadFrequently:true}),W=canvas.width,H=canvas.height;for(let y=0;y<H;y+=STRIP){const image=c.getImageData(0,y,W,Math.min(STRIP,H-y));if(work(image,y))c.putImageData(image,0,y);}}
 function copyOf(src){const canvas=make();canvas.width=src.width;canvas.height=src.height;canvas.getContext('2d',{willReadFrequently:true}).drawImage(src,0,0);return canvas;}
 function burn(src,entry){
  const canvas=copyOf(src),at=place(entry);strips(canvas,(image,y0)=>Core.render(image,entry.plan,{amount:state.amount,frameWidth:canvas.width,frameHeight:canvas.height,y0,...at}));return canvas;
 }
 const ready=(src,entry)=>{const e=kept.find(k=>k.src===src);return e&&e.key===keyFor(entry)?e:null;};
 function corrected(src){
  if(!src?.width||!live()){if(kept.length&&!bypass)drop(()=>true);return src;}
  const entry=planNow();if(!entry){remeasure();return src;}if(entry.sig!==patches())remeasure();if(!entry.plan.burnt||!fits(src))return src;
  const hit=ready(src,entry);if(hit)return hit.canvas;
  // Đang kéo thanh hoặc vừa bấm nút: worker đang làm mức mới, giữ khung đang có cho tới khi xong.
  if(pending&&src===small())return kept.find(e=>e.src===src)?.canvas||src;
  try{return keep(src,keyFor(entry),burn(src,entry));}catch(error){console.warn('Chưa áp được Cứu cháy sáng',error);return src;}
 }
 // Cùng việc đó, trong worker. Ảnh lớn đi từng dải để không giữ hai bản đầy đủ trong bộ nhớ.
 async function prepare(src,entry,{count=false}={}){
  const amount=state.amount,key=keyFor(entry),at=place(entry),W=src.width,H=src.height,whole=W*H<=4e6,frame={frameWidth:W,frameHeight:H,amount,...at};let canvas=copyOf(src);
  try{
   const c=canvas.getContext('2d',{willReadFrequently:true});let before=null,after=null;
   for(let y=0;y<H;y+=whole?H:STRIP){
    const h=whole?H:Math.min(STRIP,H-y),id=whole?photoId(src):undefined,out=await ask(known=>{const plan='p'+entry.id,message={type:'render',plan,width:W,height:h,count,options:{...frame,y0:y}},list=[];if(!known(plan))message.data9=entry.plan;if(whole){message.photo=id;if(!known('i'+id))message.pixels=c.getImageData(0,0,W,H).data;}else{message.pixels=c.getImageData(0,y,W,h).data;list.push(message.pixels.buffer);}return[message,list];});
    c.putImageData(new ImageData(out.pixels,W,h),0,y);before=out.before;after=out.after;
   }
   const done=canvas;canvas=null;return{key,canvas:done,before,after,amount};
  }finally{free(canvas);}
 }
 const ids=new WeakMap();const photoId=src=>{if(!ids.has(src))ids.set(src,++serial);return ids.get(src);};
 // Bản xem trước: chỉ một việc một lúc, kéo nhanh thì bỏ qua các mức ở giữa.
 function refresh(){
  if(pending){again=true;return pending;}const src=small(),entry=planNow();if(!live()||!entry?.plan.burnt||!src){if(typeof queue==='function')queue();return Promise.resolve();}
  pending=(async()=>{
   await null; // việc xong ngay (đã có sẵn mức này) cũng phải kết thúc sau khi `pending` được gán
   try{do{again=false;const at=small(),e=planNow();if(!live()||!e||!at)break;if(ready(at,e))break;const out=await prepare(at,e,{count:true});if(!live()||at!==small()){free(out.canvas);continue;}keep(at,out.key,out.canvas);report={src:at,before:out.before,after:out.after};if(typeof queue==='function')queue();sync();}while(again);}
   catch(error){console.warn('Chưa tính được Cứu cháy sáng',error);}
   finally{pending=null;again=false;if(typeof queue==='function')queue();sync();}
  })();
  return pending;
 }

 // ---- Đo. Lượt đầu chỉ nhìn điểm ảnh: ảnh không có gì cháy thì trả lời ngay, không cần tải AI nhận diện.
 async function measure(say=()=>{},v=age()){
  const image=photo(),m=master(),sig=patches(),form=shape(),made=form||{width:image.width,height:image.height,matrix:[1,0,0,1,0,0]},same=()=>photo()===image&&patches()===sig&&JSON.stringify(shape())===JSON.stringify(form);
  const known=plans.find(e=>e.master===m&&e.sig===sig&&e.v===v);if(known)return known;
  const size=Core.size(image.width,image.height),canvas=make();let pixels,patched=null;
  try{
   root.RayQuality.resample(image,canvas,size.width,size.height,make);const read=c=>c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,size.width,size.height).data;pixels=read(canvas);
   if(sig){const out=root.RayRemove.prepare(canvas);if(out!==canvas){const now=read(out);patched=new Uint8Array(size.width*size.height);for(let i=0;i<patched.length;i++)patched[i]=pixels[i*4]!==now[i*4]||pixels[i*4+1]!==now[i*4+1]||pixels[i*4+2]!==now[i*4+2]?1:0;pixels=now;}}
  }finally{free(canvas);}
  const id=++serial,run=extra=>ask(seen=>{seen('p'+id);return[{type:'measure',plan:'p'+id,data:pixels,...size,version:v,...extra}];}).then(out=>out.plan);
  say('Đang tìm vùng cháy…');let plan=await run({});const s=plan.stats,dots=(s.full+s.part)*size.width*size.height/100,close=s.near*size.width*size.height/100;
  if(plan.burnt||dots>=12||close>=40){
   let maps=null,faces=[];try{const out=await root.RayVision?.ensure?.(image,['segment','hair','face'],{light:document.body.dataset.lightPreview==='true',notify:say});if(out?.maps?.skin)maps={width:out.maps.width,height:out.maps.height,skin:Uint8Array.from(out.maps.skin),hair:out.maps.hair&&Uint8Array.from(out.maps.hair),foreground:out.maps.foreground&&Uint8Array.from(out.maps.foreground)};faces=(out?.faces||[]).map(f=>f.map(p=>({x:p.x,y:p.y})));}catch{}
   // Chỗ đã xóa người giờ là nền: bản nhận diện của ảnh gốc không còn đúng ở đó.
   if(maps&&patched)for(let y=0;y<maps.height;y++)for(let x=0;x<maps.width;x++)if(patched[Math.min(size.height-1,(y+.5)*size.height/maps.height|0)*size.width+Math.min(size.width-1,(x+.5)*size.width/maps.width|0)]){const i=y*maps.width+x;maps.skin[i]=0;if(maps.hair)maps.hair[i]=0;if(maps.foreground)maps.foreground[i]=0;}
   if(maps||faces.length){say('Đang đo vùng cháy…');plan=await run({maps,faces});}
  }
  if(!same())throw Error('Ảnh đã đổi trong lúc đo. Bấm Cứu cháy sáng lại nhé.');
  const entry={id,master:m,sig,made,plan,v};plans=[entry,...plans.filter(e=>e.master===m)].slice(0,4);return entry;
 }
 // Mở nháp, hoàn tác qua một lần xóa người…: đo lại ở nền rồi vẽ lại. Mỗi trạng thái ảnh chỉ thử một lần.
 let tried='';
 function remeasure(){
  const key=[photoId(master()),patches(),(shape()?.matrix||[]).join(),age()].join('|');if(measuring||tried===key)return;tried=key;
  measuring=measure().then(()=>refresh()).catch(()=>{}).finally(()=>{measuring=null;sync();});
 }

 // ---- Nút và thanh
 const blocked=()=>!photo()||filming()||BEAUTY.busy||BODY_AI.busy||root.RayRemove?.busy||root.RayCompose?.busy||root.RaySession?.transient;
 const number=v=>(v>0&&v<.01?'<0,01':(Math.round(v*100)/100).toFixed(v>=10?1:2).replace('.',','));
 let note='';const say=text=>{note=text;sync();};
 function calm(plan){const s=plan.stats;return s.lights+s.paper>.01?FINE+'. Chỗ trắng trong ảnh là đèn, mặt trời, đốm phản chiếu hoặc khung giấy nên RAY giữ nguyên.':FINE+'.';}
 async function look(v){busy=true;note='';sync();try{return await(measuring?measuring.then(()=>measure(say,v)):measure(say,v));}finally{busy=false;asked=true;}}
 async function rescue(){
  if(busy||blocked())return false;const image=photo();
  try{
   const entry=await look(LATEST);if(photo()!==image)return false;
   if(!entry.plan.burnt){if(state){state=null;refresh();root.RaySession?.record?.(LABEL);}showMap(false);say(calm(entry.plan));return false;}
   root.RaySession?.record?.();state={amount:entry.plan.auto,v:LATEST};note='';root.RaySession?.showResult?.(false);await refresh();root.RaySession?.record?.(LABEL);return true;
  }catch(error){say(String(error?.message||error));return false;}finally{sync();}
 }
 function setAmount(value){if(!photo())return;const entry=planNow();if(!entry?.plan.burnt)return;state={amount:Math.max(0,Math.min(100,Math.round(Number(value)||0))),v:age()};refresh();sync();}
 function hold(on){if(bypass===on||on&&!state)return;bypass=on;if(typeof draw==='function')draw();sync();}

 // ---- "Xem vùng cháy": lớp phủ trên khung ảnh, vẽ từ ảnh gốc nên vẫn chỉ đúng chỗ sau khi đã cứu.
 const sheet=make();sheet.id='rayBurnMap';sheet.hidden=true;sheet.setAttribute('aria-hidden','true');document.getElementById('canvasWrap')?.append(sheet);let drawn=null;
 function fit(){
  if(sheet.hidden)return;const wrap=sheet.parentElement.getBoundingClientRect(),v=screen()?.getBoundingClientRect(),g=typeof LASTG!=='undefined'?LASTG:null;if(!v?.width||!g?.W)return;const k=v.width/screen().width;
  Object.assign(sheet.style,{left:v.left-wrap.left+g.bw*k+'px',top:v.top-wrap.top+g.bw*k+'px',width:g.W*k+'px',height:g.H*k+'px'});
 }
  function paintMap(){
  const src=small(),entry=planNow();if(!mapOn||!src||!entry?.plan.map){sheet.hidden=true;return;}
  const key=[entry.id,photoId(src),(shape()?.matrix||[]).join()].join('|');if(drawn!==key){sheet.width=src.width;sheet.height=src.height;const c=sheet.getContext('2d',{willReadFrequently:true});c.drawImage(src,0,0);const image=c.getImageData(0,0,src.width,src.height);Core.paint(image,entry.plan,place(entry));c.putImageData(image,0,0);drawn=key;}
  sheet.hidden=bypass;fit();
 }
 function showMap(on){mapOn=!!on;if(!mapOn){sheet.hidden=true;free(sheet);drawn=null;}paintMap();sync();}
 async function toggleMap(){
  if(mapOn)return showMap(false);if(busy||blocked())return;const image=photo();
  try{const entry=await look();if(photo()!==image)return;if(!entry.plan.burnt)return say(calm(entry.plan));note='';showMap(true);}catch(error){say(String(error?.message||error));}finally{sync();}
 }

 // ---- Chữ báo: % của cả tấm ảnh, kể cả đèn, đo trên bản xem trước.
 function message(){
  if(note||busy)return note;const entry=planNow();if(!photo()||!entry)return'';if(!entry.plan.burnt)return state?calm(entry.plan):'';const s=entry.plan.stats,r=report?.src===small()&&state?report:null;
  if(state&&state.amount>0&&r&&r.before.full+r.before.part<.05)return'Đã kéo lại vùng quá sáng.';
  if(state&&state.amount>0&&r)return'Cháy hẳn '+number(r.before.full)+'% → '+number(r.after.full)+'% · cháy một phần '+number(r.before.part)+'% → '+number(r.after.part)+'%.'+(s.lights+s.paper>.05?' Đèn, mặt trời và đốm phản chiếu được giữ nguyên.':'');
  return mapOn?'Đỏ: cháy hẳn '+number(s.full)+'% · Cam: cháy một phần '+number(s.part)+'%.':'';
 }
 function sync(){
  if(!ui)return;const on=!!state,off=blocked()||busy;ui.button.disabled=off;ui.button.textContent=busy?'Đang tìm vùng cháy…':on?'✦ Cứu lại':'✦ Cứu cháy sáng';ui.map.disabled=off&&!mapOn;ui.map.setAttribute('aria-pressed',String(mapOn));ui.map.textContent=mapOn?'Ẩn vùng cháy':'Xem vùng cháy';
  ui.hold.hidden=ui.range.hidden=!on;if(on&&document.activeElement!==ui.input)ui.input.value=String(state.amount);ui.value.textContent=on?String(state.amount):'0';const text=message();if(ui.status.textContent===text&&ui.status.hidden===!text)return;ui.status.textContent=text;ui.status.hidden=!text;
  // Khung công cụ trên điện thoại thấp: câu trả lời vừa hiện thì cuộn tới cho thấy.
  if(text&&asked){asked=false;ui.status.scrollIntoView?.({block:'nearest'});}
 }
 function mount(){
  const panel=document.getElementById('rayAIComposerPanel');if(!panel||ui)return;const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;},press=(text,id)=>{const b=node('button',text,'aic-button');b.type='button';b.id=id;return b;};
  const group=node('div',undefined,'aic-highlight'),row=node('div',undefined,'aic-actions'),button=press('✦ Cứu cháy sáng','rayHighlightButton'),map=press('Xem vùng cháy','rayHighlightMap'),holdButton=press('Giữ xem trước/sau','rayHighlightHold');
  button.title='Kéo lại chỗ da, áo trắng, trời bị cháy sáng. Tự đo và tự chọn mức; chạy trên máy.';button.onclick=rescue;map.title='Đỏ: cháy hẳn. Cam: cháy một phần.';map.onclick=toggleMap;holdButton.title='Nhấn giữ để xem ảnh khi chưa cứu cháy sáng.';
  holdButton.addEventListener('pointerdown',e=>{if(!state)return;try{holdButton.setPointerCapture(e.pointerId);}catch{}hold(true);e.preventDefault();});for(const type of ['pointerup','pointercancel','lostpointercapture'])holdButton.addEventListener(type,()=>hold(false));holdButton.addEventListener('contextmenu',e=>e.preventDefault());root.addEventListener('blur',()=>hold(false));
  row.append(button,map,holdButton);const range=node('label',undefined,'aic-range'),value=node('output','0'),input=node('input');input.type='range';input.id='rayHighlightAmount';input.min='0';input.max='100';input.step='1';input.value='0';input.setAttribute('aria-label','Cường độ cứu cháy sáng');range.append(node('span','Cường độ cứu cháy sáng'),value,input);
  input.oninput=()=>setAmount(input.value);input.onchange=()=>setAmount(input.value);
  const status=node('p','','aic-reason');status.id='rayHighlightStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const line=node('div',undefined,'aic-line');line.append(node('p','Cứu cháy','aic-group-label'),row);group.append(line,range,status);const anchor=panel.querySelector('.aic-lights')||panel.querySelector('.aic-recovery-styles');if(anchor)(anchor.closest?.('.aic-line')||anchor).after(group);else panel.append(group);
  ui={button,map,hold:holdButton,range,value,input,status};if(typeof MutationObserver!=='undefined')new MutationObserver(()=>{if(panel.hidden){hold(false);showMap(false);}else sync();}).observe(panel,{attributes:true,attributeFilter:['hidden']});sync();
 }

 // ---- Nối vào đường dựng ảnh
 const previous=render;render=function(target,src){
  if(target.classList?.contains('roll-thumb'))return previous(target,src);const use=corrected(src),outer=within;within=use!==src;try{return previous(target,use);}finally{within=outer;}
 };
 // Miếng vá của Xóa người lấy từ ảnh gốc chưa sửa: sửa riêng phần vá để nó cùng độ sáng với xung quanh.
 let mended=null;const mine=new WeakSet();
 if(root.RayRemove?.prepare){
  const before=root.RayRemove.prepare;root.RayRemove.prepare=function(src,...rest){
   const out=before.call(this,src,...rest);if(out===src||!(within||mine.has(src))||!live())return out;const entry=planNow();if(!entry?.plan.burnt)return out;const key=keyFor(entry);if(mended?.src===src&&mended.out===out&&mended.key===key)return mended.canvas;
   try{
    const canvas=copyOf(out),at=place(entry),base=src.getContext('2d',{willReadFrequently:true});
    strips(canvas,(image,y0)=>{const was=new Uint32Array(base.getImageData(0,y0,image.width,image.height).data.buffer),now=new Uint32Array(image.data.buffer);let any=false;for(let i=0;i<now.length;i++)if(now[i]!==was[i]){any=true;break;}if(!any)return false;const fixed=new ImageData(image.data.slice(),image.width,image.height);if(!Core.render(fixed,entry.plan,{amount:state.amount,frameWidth:canvas.width,frameHeight:canvas.height,y0,...at}))return false;const done=new Uint32Array(fixed.data.buffer);for(let i=0;i<now.length;i++)if(now[i]!==was[i])now[i]=done[i];return true;});
    if(mended)bin(mended.canvas);mended={src,out,key,canvas};return canvas;
   }catch(error){console.warn('Chưa chỉnh được miếng vá theo Cứu cháy sáng',error);return out;}
  };
 }
 // Hai chỗ đọc thẳng ảnh nền, không đi qua render: kéo chủ thể khi thay nền, và bản dựng để đo của AI Cứu sáng.
 if(root.RayFrameAI?.photo){const before=root.RayFrameAI.photo;root.RayFrameAI.photo=function(src){const use=corrected(src),out=before(use);if(use!==src)mine.add(out);return out;};}
 if(root.RayLayers?.renderSnapshot){const before=root.RayLayers.renderSnapshot;root.RayLayers.renderSnapshot=(target,src,...rest)=>before(target,corrected(src),...rest);}
 // Bản xem nét dựng khi máy rảnh: để worker sửa ảnh trước rồi mới vẽ, trang không khựng.
 if(root.RayPreview?.paint){
  const before=root.RayPreview.paint;let waiting=null;root.RayPreview.paint=function(target,input){
   if(!broken&&live()&&input!==small()&&input.width*input.height>9e5&&!root.RayPreview.isDraft?.()){
    const entry=planNow();if(entry?.plan.burnt&&fits(input)&&!ready(input,entry)){if(waiting!==input){waiting=input;prepare(input,entry).then(out=>{if(input.width&&live())keep(input,out.key,out.canvas);else free(out.canvas);}).catch(()=>{}).finally(()=>{waiting=null;root.RayPreview.layoutChanged?.();});}throw Error('waiting');}
   }
   return before(target,input);
  };
 }
 // Lưu ảnh: đợi đo xong, rồi worker sửa ảnh cỡ thật theo từng dải trước khi các bước khác chạy.
 async function settled(){while(measuring||pending)await(measuring||pending);}
 if(root.RayQuality?.output){
  const before=root.RayQuality.output;root.RayQuality.output=async function(options){
   if(!live()||options.source!==photo())return before.call(this,options);if(!planNow())remeasure();await settled();let first=null;
   const entry=planNow();if(entry?.plan.burnt&&live()&&fits(options.source)){const size=root.RayQuality.plan(options.source.width,options.source.height,options.longEdge,options.maxPixels),input=root.RayQuality.resize(options.source,size,make);try{first={...await prepare(input,entry),...size};}catch{first=null;}finally{if(input!==options.source)free(input);}}
   try{return await before.call(this,{...options,render:(target,input)=>{if(first&&live()&&input.width===first.width&&input.height===first.height&&first.key===keyFor(entry)){keep(input,first.key,first.canvas);first=null;}return options.render(target,input);}});}
   finally{if(first)free(first.canvas);drop(e=>e.canvas.width*e.canvas.height>4e6);while(trash.length)free(trash.shift());}
  };
 }
 if(typeof draw==='function'){const paint=draw;draw=function(...args){const out=paint.apply(this,args);if(mapOn)paintMap();sync();return out;};}
 const canvas=screen();if(canvas&&typeof ResizeObserver!=='undefined')new ResizeObserver(fit).observe(canvas);

 root.RayHighlight={
  get active(){return !!state;},get amount(){return state?.amount??0;},get plan(){return planNow()?.plan||null;},get report(){return report;},get message(){return message();},get busy(){return busy||!!measuring||!!pending;},
  rescue,setAmount,showMap:on=>on===mapOn?undefined:toggleMap(),ready:settled,
  capture:()=>state?{amount:state.amount,...state.v>1?{v:state.v}:{}}:null,
  restore(value){const next=value&&Number.isFinite(Number(value.amount))?{amount:Math.max(0,Math.min(100,Number(value.amount))),v:Number(value.v)===LATEST?LATEST:1}:null;if(JSON.stringify(next)===JSON.stringify(state)&&(!next||planNow())){sync();return;}state=next;note='';if(next){if(planNow())refresh();else remeasure();}sync();},
  reset(){state=null;note='';report=null;tried='';bypass=false;plans=plans.filter(e=>e.master===master());drop(()=>true);if(mended){bin(mended.canvas);mended=null;}showMap(false);}
 };
 mount();
})(typeof globalThis!=='undefined'?globalThis:this);
