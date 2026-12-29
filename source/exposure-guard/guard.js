/* RAY "Cảnh báo cháy sáng" (v227) — phần nối vào app: đo khi thả tay, thanh nhắc phía dưới, "Tự chỉnh", lớp "Chống cháy sáng".
   Lớp này chỉ là một dấu {rayGuard:1} nằm cùng các lớp khác (ẩn, bỏ, hoàn tác được); công thức và bộ lọc của người dùng không bị sửa.
   Phần làm mềm được tính lại từ ảnh gốc cho từng ảnh và từng lần chỉnh, áp lên ảnh TRƯỚC trang điểm, các lớp và màu phim. */
(function(root){
 'use strict';
 const Core=root.RayExposureCore,Layers=root.RayLayers;if(!Core||!Layers?.renderSnapshot||typeof document==='undefined'||typeof render!=='function')return;
 const TITLE='Chống cháy sáng',SETTING='ray-exposure-warning',KEPT='ray-exposure-kept',STRIP=512;
 // Bản gốc của hàm này: ảnh đưa vào bên dưới đã qua "Cứu cháy sáng" rồi, không được cứu thêm lần nữa.
 const snapshotRender=Layers.renderSnapshot,below=render,make=()=>document.createElement('canvas'),free=c=>{if(c)c.width=c.height=0;},rest=()=>new Promise(r=>setTimeout(r,0));
 const photo=()=>typeof source!=='undefined'?source:null,small=()=>typeof preview!=='undefined'?preview:null,filming=()=>document.body.classList.contains('ray-video-mode');
 const isGuard=l=>!!l?.p?.rayGuard,guard=()=>Layers.capture().find(isGuard)||null,armed=()=>{const l=guard();return !!l&&l.enabled!==false;};
 // Lớp lưu từ trước v237 (rayGuard:1) giữ đúng cách tính cũ để nháp mở lại giống hệt; bấm "Tự chỉnh" lần nữa thì sang cách mới.
 const RULE=2,rule=()=>{const l=guard();return l&&l.enabled!==false?Number(l.p.rayGuard)||1:RULE;},spot=(key,by=rule())=>key+'#'+by;
 const composing=()=>document.body.classList.contains('ray-composer-open');
 const read=(canvas,w=canvas.width,h=canvas.height)=>canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h);
 let probing=null,easing=0,dimming=0,peeking=false,fit=null,serial=0,kept=[],fits=new Map(),scene=null,watched=null;

 // ==== Công tắc ====
 const enabled=()=>{try{return root.localStorage.getItem(SETTING)!=='off';}catch{return true;}};
 function setEnabled(on){try{on?root.localStorage.removeItem(SETTING):root.localStorage.setItem(SETTING,'off');}catch{}if(!on&&bar.kind!=='done')hide();else later(60);syncSwitch();}

 // ==== Áp phần làm mềm lên ảnh ====
 function drop(test){kept=kept.filter(e=>{if(!test(e))return true;free(e.canvas);return false;});}
 function soften(src,f){
  const hit=kept.find(e=>e.src===src&&e.id===f.id&&e.canvas.width);if(hit)return hit.canvas;
  const W=src.width,H=src.height,m=f.map;if(!W||!(f.top<1)||Math.abs(W/m.width-H/m.height)>.02*Math.max(W/m.width,H/m.height)+1/Math.min(m.width,m.height))return src;
  drop(e=>e.src===src||e.canvas.width*e.canvas.height>4e6);const canvas=make();
  try{
   canvas.width=W;canvas.height=H;const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(src,0,0);
   for(let y=0;y<H;y+=STRIP){const image=c.getImageData(0,y,W,Math.min(STRIP,H-y));if(Core.soften(image,m,{top:f.top,frameWidth:W,frameHeight:H,y0:y}))c.putImageData(image,0,y);}
  }catch(error){free(canvas);console.warn('Chưa áp được lớp chống cháy sáng',error);return src;}
  while(kept.length>=4)free(kept.shift().canvas);kept.push({src,id:f.id,canvas});return canvas;
 }
 render=function(target,src){
  if(target.classList?.contains('roll-thumb'))return below(target,src);
  // Chỉ hỏi "ảnh đã ghép, đã cứu sáng trông thế nào", không dựng màu.
  if(probing){Object.assign(probing,{src,beauty:BEAUTY.peek,body:BODY.peek});target.width=src.width;target.height=src.height;return target;}
  if(!fit||peeking||filming()||!armed())return below(target,src);
  const use=soften(src,fit),outer=easing,dim=dimming;easing=fit.trim;dimming=fit.dim||0;try{return below(target,use);}finally{easing=outer;dimming=dim;}
 };
 function probe(input){
  const target=make(),geometry=typeof LASTG!=='undefined'?{...LASTG}:null,mine=probing={};
  try{render(target,input);}finally{probing=null;if(geometry)LASTG=geometry;free(target);}return mine.src?.width?mine:null;
 }

 // ==== Khóa: những gì làm đổi màu và ánh sáng. "Áp dụng" chỉ chuyển bước đang chỉnh thành lớp nên khóa không đổi. ====
 const light=p=>{const {frame,stamp,dateText,stampScale,rayFilterStrength,adjustRegionShow,adjustRegionTargets,adjustRegionPlaced,adjustRegionDrawing,toneLocalShow,brushShowMask,lightGuide,...use}=p;for(const k of ['rayRecovery','rayFaceAI','rayFrameAI'])if(use[k]?.id)use[k]=use[k].id;return use;};
 function steps(){const list=Layers.capture().filter(l=>!isGuard(l)&&l.enabled!==false&&!l.p.rayFrameAI);if(Layers.active(P))list.push({p:{...P},focus:{...F},sun:{...NK},leak:{...LK}});return list;}
 // v256: tài liệu makeup, vùng xóa và cảnh ghép vào khóa bằng mã ngắn (như khóa hoàn tác). Viết cả mặt nạ ra chữ là 64 MB
 // cho một ảnh có makeup, mỗi lần vẽ lại viết một lần, và khóa đã đo được giữ tới 24 bản: iPhone hết bộ nhớ khi lưu.
 function keyNow(list=steps()){const s=root.RaySession?.snapshot?.()||{},{p,layers,focus,sun,leak,key,preset,presetTitle,exportLong,beautySelected,bodySelected,beauty,...others}=s;for(const [k,api]of [['makeupLab',root.RayMakeupLab],['removal',root.RayRemove],['compose',root.RayCompose]])if(others[k]&&api?.signature)others[k]=api.signature(others[k]);return JSON.stringify([list.map(l=>[light(l.p),l.focus,l.sun,l.leak]),others,beauty?.people?.map(b=>b.values)||null,beauty?.ready||null,(Layers.capture().find(l=>l.p.rayFrameAI&&l.enabled!==false)||{}).id||0]);}

 // ==== Đo ====
 // Cảnh đang xem ở cỡ nhỏ, kèm mức cháy khi chưa chỉnh màu, bản đồ da và mặt.
 function look(side=Core.SIDE){
  const input=small();if(!input)return null;const at=probe(input);if(!at)return null;
  const signature=JSON.stringify([root.RayMakeupLab?.signature?.()||0,BEAUTY.people?.map(p=>p.values),BEAUTY.ready,BODY.parts,root.RayBodyPeople?.capture?.(),root.RayBodyContour?.capture?.(),root.RayBodyLines?.capture?.(),root.RayBrows?.capture?.(),at.beauty,at.body]);
  if(side===Core.SIDE&&scene?.src===at.src&&scene.signature===signature&&scene.photo===photo())return scene;
  const {width,height}=Core.size(at.src.width,at.src.height,side),canvas=make();root.RayQuality.resample(at.src,canvas,width,height,make);
  const s={...at,signature,photo:photo(),width,height,canvas,work:make(),before:null,faces:null,maps:null,lamps:undefined,map:null};
  if(side===Core.SIDE){if(scene){free(scene.canvas);free(scene.work);if(scene.photo===s.photo&&scene.known)s.known=scene.known;}scene=s;}return s;
 }
 function run(s,input,state,share=0,dim=0){
  const beauty=BEAUTY.peek,body=BODY.peek,geometry=typeof LASTG!=='undefined'?{...LASTG}:null,outer=easing,lamp=dimming;
  BEAUTY.peek=s.beauty;BODY.peek=s.body;easing=share;dimming=dim;
  try{snapshotRender(s.work,input,state,{retouch:true,decorate:false});return read(s.work,s.width,s.height).data;}
  finally{easing=outer;dimming=lamp;BEAUTY.peek=beauty;BODY.peek=body;if(geometry)LASTG=geometry;}
 }
 const nothing=()=>({p:{...Core.plain(Layers.cleared({...P})),rgAtmos:'off'},focus:{...F},sun:{...NK},leak:{...LK},layers:[]});
 // Các bước đang có, biến đổi từng bước bằng `change` rồi gói lại thành một trạng thái để dựng thử.
 function staged(list,change=p=>p){const all=list.map(l=>({id:l.id||'now',enabled:true,p:change(Core.plain(l.p)),focus:{...l.focus},sun:{...l.sun},leak:{...l.leak}}));return{...nothing(),layers:all};}
 const presetOf=p=>{const id=p?.rayBasePreset;return id&&id!=='goc'&&typeof ROLLS!=='undefined'?ROLLS.find(r=>r.id===id)||null:null;};
 async function recognise(s){
  if(s.faces)return;let known=s.known;
  if(!known){try{const out=await root.RayVision?.ensure?.(s.photo,['segment','hair','face'],{light:document.body.dataset.lightPreview==='true',notify:()=>{}});known={maps:out?.maps?.skin?out.maps:null,faces:out?.faces||[]};}catch{known={maps:null,faces:[]};}s.known=known;}
  let gone=null;
  // Người đã xóa thì mặt ở đó không còn.
  if(root.RayRemove?.count&&s.photo===photo()){const c=make();try{root.RayQuality.resample(small(),c,s.width,s.height,make);const was=read(c).data.slice(),out=root.RayRemove.prepare(c);if(out!==c){const now=read(out).data;gone=new Uint8Array(s.width*s.height);for(let i=0;i<gone.length;i++)gone[i]=Math.abs(was[i*4]-now[i*4])+Math.abs(was[i*4+1]-now[i*4+1])+Math.abs(was[i*4+2]-now[i*4+2])>24?1:0;}}catch{}finally{free(c);}}
  s.maps=known.maps?{width:known.maps.width,height:known.maps.height,skin:known.maps.skin,hair:known.maps.hair,foreground:known.maps.foreground}:null;
  s.faces=Core.faceMasks({faces:known.faces,maps:s.maps,width:s.width,height:s.height,gone});s.lamps=undefined;s.map=null;
 }
 const lampsOf=(s,data)=>root.RayHighlightCore?.lamps?.({data,width:s.width,height:s.height,maps:s.maps})||null;
 const either=(a,b)=>{if(!a||!b)return a||b;const out=a.slice();for(let i=0;i<out.length;i++)out[i]|=b[i];return out;};
 function untouched(s){if(!s.before){const data=run(s,s.canvas,nothing());s.before=Core.levels(data);s.pale=Core.pale(data);}return s.before;}
 /* Một lần đo đầy đủ. stop() trả về true khi người dùng đã đổi tiếp: bỏ dở, không báo gì. */
 async function measure(s,list,{f=null,stop=()=>false,by=rule()}={}){
  const before=untouched(s);await rest();if(stop())return null;let input=s.canvas,own=null,bright=false;
  try{
   if(f?.top<1){input=make();input.width=s.width;input.height=s.height;const c=input.getContext('2d',{willReadFrequently:true});c.drawImage(s.canvas,0,0);const image=c.getImageData(0,0,s.width,s.height);Core.soften(image,f.map,{top:f.top});c.putImageData(image,0,0);}
   const share=f?.trim||0,dim=f?.dim||0,data=run(s,input,staged(list),share,dim),after=Core.levels(data);let marks=Core.fresh(before,after),count=0;const presets=list.map(l=>presetOf(l.p));
   // Có màu phim phủ lên thì xem thêm bên dưới lớp màu: phần sáng do tay kéo đã cháy trước đó chưa. Lớp AI tự phối không tính.
   let under=null;if(by>=2&&list.some(l=>Core.tinted(l.p,Layers.keys))){const hand=list.map((l,i)=>({...l,p:l.aiComposer?{...Layers.cleared({...l.p}),rgAtmos:'off'}:Core.handOnly(l.p,presets[i]?.p,Layers.cleared({...l.p}))}));if(hand.some(l=>Layers.active(l.p))){under=Core.levels(run(s,input,staged(hand,Core.sunless),share,dim));await rest();if(stop())return null;}}
   const burnt=m=>under?Core.buried(m,under,s.pale,data):m;burnt(marks);for(const m of marks)if(m)count++;
   if(count<=.0006*marks.length)return{report:Core.report({marks,faces:s.faces||[]}),marks,quiet:true};
   if(!s.faces){await recognise(s);if(stop()||s.photo!==photo())return null;}
   await rest();if(stop())return null;
   if(presets.some(Boolean)){bright=presets.some(r=>r&&Core.BRIGHT.includes(r.id));own=Core.levels(run(s,input,staged(list.map((l,i)=>({...l,p:Core.filterOnly(l.p,presets[i]?.p)}))),share,dim));marks=burnt(Core.fresh(before,after,own));await rest();if(stop())return null;}
   let frame=marks,skip=lampsOf(s,data);
   if(list.some(l=>Core.sunny(l.p))){const calm=run(s,input,staged(list,Core.sunless),share,dim);frame=burnt(Core.fresh(before,Core.levels(calm),own));skip=either(skip,lampsOf(s,calm));await rest();if(stop())return null;}
   if(s.lamps===undefined)s.lamps=lampsOf(s,read(s.canvas).data);skip=either(skip,s.lamps);
   return{report:Core.report({marks,frame,faces:s.faces,skip,baseline:bright?own:null}),marks,frame,skip};
  }finally{if(input!==s.canvas)free(input);}
 }
 // Ảnh gốc đã cháy sẵn từ trước khi chỉnh: không phải lỗi của người dùng.
 function burntBefore(s){const before=untouched(s);if(s.lamps===undefined)s.lamps=lampsOf(s,read(s.canvas).data);const marks=before.map(v=>v===3?2:v?1:0);return Core.verdict(Core.report({marks,faces:s.faces||[],skip:s.lamps}));}

 // ==== Tìm mức nhẹ nhất đủ hết cảnh báo, tính lại từ ảnh gốc ====
 function mapFor(s){
  if(s.map)return s.map;const {width,height}=Core.size(s.src.width||s.width,s.src.height||s.height,Core.MAP),from=s.src.width?s.src:s.canvas,c=make();
  try{root.RayQuality.resample(from,c,width,height,make);const data=read(c).data,lamps=root.RayHighlightCore?.lamps?.({data,width,height,maps:s.maps})||null;return s.map=Core.map({data,width,height,maps:s.maps,lamps});}finally{free(c);}
 }
 async function solve(s,list,stop,by=RULE){
  const first=await measure(s,list,{stop,by});if(!first)return undefined;if(first.quiet||!Core.verdict(first.report,Core.AIM))return{none:true,from:first.report,report:first.report};
  const map=mapFor(s),low=Core.LOWEST,test=async(top,trim)=>(await measure(s,list,{f:{map,top,trim,dim},stop,by}))?.report,ok=r=>!Core.verdict(r,Core.AIM),done=(top,trim,report)=>({id:++serial,map,top,trim,dim,by,from:first.report,report,left:Core.verdict(report)});let dim=0,trim=0,report;
  // v237: mặt cháy vì đèn chiếu riêng vào mặt thì bớt đúng đèn đó, ít nhất có thể; nền không bị kéo tối theo.
  if(by>=2&&!Core.faceOk(first.report)&&list.some(l=>Core.lit(l.p))){
   dim=Core.DIM;let r=await test(1,0);if(!r)return undefined;
   if(Core.faceOk(r)){let bad=0,good=dim;report=r;for(let i=0;i<5;i++){dim=(bad+good)/2;r=await test(1,0);if(!r)return undefined;if(Core.faceOk(r)){good=dim;report=r;}else bad=dim;}dim=good;if(ok(report))return done(1,0,report);}
   else dim=Core.faceLoad(r)<=(1-Core.SHARE)*Core.faceLoad(first.report)?.5:0;
  }
  // Trước hết xem ép mềm hết mức đã đủ chưa; chưa đủ mới bớt dần các thông số, mỗi nấc 5%.
  for(const share of [0,...Core.TRIMS]){trim=share;report=await test(low,share);if(!report)return undefined;if(ok(report))break;}
  // Rồi tìm trần cao nhất (tức là đụng vào ảnh ít nhất) mà vẫn hết cảnh báo.
  let top=low;if(ok(report)){let high=1;for(let i=0;i<6;i++){const m=(top+high)/2,r=await test(m,trim);if(!r)return undefined;if(ok(r)){top=m;report=r;}else high=m;}}
  return done(top,trim,report);
 }

 // ==== Khi nào đo ====
 let timer=0,turn=0,pressed=false,working=null,suggested=new Set();
 const quiet=()=>!pressed&&!document.hidden&&!root.RaySession?.transient&&!root.RayAIComposer?.busy&&(root.RayPreview?.isQuiet?.()??true);
 function later(ms=380){clearTimeout(timer);timer=0;if(!photo()||filming()||!enabled()&&!armed())return;timer=setTimeout(()=>{timer=0;if(!quiet())return later(220);void check();},ms);}
 function forget(){fit=null;fits.clear();drop(()=>true);watched=null;if(scene){free(scene.canvas);free(scene.work);scene=null;}hide();}
 let seenPhoto=null;
 function follow(){ // gọi trước mỗi lần vẽ: hoàn tác, làm lại thì lấy ngay mức đã tính của trạng thái đó
  if(photo()!==seenPhoto){seenPhoto=photo();forget();}
  if(!armed()){fit=null;return;}const known=fits.get(spot(keyNow()));if(known)fit=known.none?null:known;
 }
 async function check({force=false}={}){
  while(fixing)await fixing; // đang tự chỉnh thì chờ xong, không chen ngang
  if(working)return working;if(!photo()||filming())return;const list=steps(),key=keyNow(list),on=armed(),by=rule(),inside=composing(),mark=key+(on?'+':'-')+(inside?'ai':'');if(watched===mark&&!force)return;
  const mine=++turn,stop=()=>mine!==turn||!force&&pressed;
  working=(async()=>{
   try{
    if(!list.length){watched=mark;if(on&&fit){fit=null;refresh();}hide();return;}
    const s=look();if(!s)return;
    if(on){
     let f=fits.get(spot(key,by));if(!f){f=await solve(s,list,stop,by);if(!f)return;remember(spot(key,by),f);if(keyNow()===key&&armed()){fit=f.none?null:f;refresh();}}
     watched=mark;if(f.left&&enabled()&&!inside)offer('left',f.report);else if(bar.kind!=='done'||bar.key!==key)hide();return;
    }
    if(!enabled())return;const out=await measure(s,list,{stop});if(!out||keyNow()!==key)return;watched=mark;
    const kind=Core.verdict(out.report);
    // Trong bảng AI Cứu sáng chỉ nhắc khi đèn mặt ở đó làm cháy mặt; việc khác chờ tới khi đóng bảng.
    if(inside&&!(kind==='face'&&root.RayAIComposer.flash>0)){if(bar.kind!=='done'||bar.key!==key)hide();return;}
    if(kind&&Core.worse(out.report,pardon()))return offer(kind,out.report,key);
    if(!kind&&root.RayHighlight?.rescue&&!root.RayHighlight.active&&!suggested.has(docKey())&&burntBefore(s)){suggested.add(docKey());return offer('before',out.report,key);}
    hide();
   }catch(error){console.warn('Chưa đo được vùng cháy sáng',error);watched=mark;}
  })();
  try{await working;}finally{working=null;if(keyNow()!==key)later();}
 }
 function remember(key,f){fits.set(key,f);while(fits.size>24)fits.delete(fits.keys().next().value);}
 function refresh(){if(typeof queue==='function')queue();}

 // ==== "Giữ nguyên": nhớ theo từng ảnh ====
 const docKey=()=>String(root.RaySession?.documentKey||'');
 function book(){try{const v=JSON.parse(root.localStorage.getItem(KEPT)||'[]');return Array.isArray(v)?v:[];}catch{return[];}}
 const pardon=()=>book().find(e=>e.id===docKey())||null;
 function pardonNow(r){if(!r)return;const old=pardon(),max=k=>Math.max(r[k]||0,old?.[k]||0),row={id:docKey(),faceFull:max('faceFull'),facePart:max('facePart'),frameFull:max('frameFull')};try{root.localStorage.setItem(KEPT,JSON.stringify([row,...book().filter(e=>e.id!==row.id)].slice(0,40)));}catch{}}

 // ==== Tự chỉnh ====
 const layer=()=>{const p={...Layers.cleared({...P}),frame:'none',stamp:false,rgAtmos:'off',adjustRegionShow:false,toneLocalShow:false,rayGuard:RULE};return{id:'guard-'+(root.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)),title:TITLE,enabled:true,p,focus:{...F},sun:{...NK},leak:{...LK}};};
 let fixing=null;
 function fix(){if(!photo()||fixing)return Promise.resolve(false);bar.busy=true;sync();turn++;return fixing=runFix().finally(()=>{fixing=null;});}
 async function runFix(){
  while(working)await working;const mine=++turn;
  try{
   const s=look(),list=steps(),key=keyNow(list),f=fits.get(spot(key,RULE))||await solve(s,list,()=>mine!==turn);if(!f||keyNow()!==key)return false;remember(spot(key,RULE),f);
   if(composing())return dimInside(f,key);
   const old=guard();root.RaySession?.record?.();Layers.restore([...Layers.capture().filter(l=>!isGuard(l)),old?{...old,enabled:true,p:{...old.p,rayGuard:RULE}}:layer()]);
   fit=f.none?null:f;watched=key+'+';root.RaySession?.showResult?.(false);refresh();root.RaySession?.record?.(TITLE);bar.busy=false;offer(f.left?'left':'done',f.report,key,f);return true;
  }catch(error){console.warn('Chưa tự chỉnh được vùng sáng',error);return false;}
  finally{bar.busy=false;sync();if(mine===turn&&bar.kind!=='done'&&bar.kind!=='left')later();}
 }
 // Bảng AI Cứu sáng có sẵn thanh "Flash mặt": kéo hộ đúng thanh đó, con số mới hiện ngay trên nút. Không thêm lớp nào.
 function dimInside(f,key){
  const ai=root.RayAIComposer,was=ai.flash;if(!(f.dim>0&&was>0)||f.top<1){bar.busy=false;offer('left',f.report,key);return true;}
  ai.flash=was*(1-f.dim);const now=keyNow();watched=now+'-ai';bar.busy=false;offer('done',f.report,now,{...f,back:()=>{ai.flash=was;}});return true;
 }
 function takeBack(){const f=bar.fit;if(f?.back){pardonNow(f.from);hide();return f.back();}hold(false);if(f)pardonNow(f.from);const now=keyNow();if(root.RaySession?.undo&&bar.key===now&&armed()){const before=Layers.capture().length;root.RaySession.undo();if(armed()&&Layers.capture().length===before)Layers.remove(guard().id);}else if(guard())Layers.remove(guard().id);hide();}
 function hold(on){if(peeking===on||on&&!fit)return;peeking=on;if(typeof draw==='function')draw();}

 /* ==== Thanh nhắc. Dưới ảnh nếu ở đó còn chỗ trống; không thì đầu khung công cụ, tạm thay hai hàng phụ (cường độ tổng, nhóm)
    cao đúng bằng nó: ảnh không đổi cỡ, thanh trượt và dải bộ lọc không nhúc nhích, vẫn kéo và chọn tiếp được. ==== */
 function seat(){
  const node=bar.node;if(!node||node.hidden)return;const stage=document.getElementById('stage')||document.querySelector('.stage'),dock=document.querySelector('.ray-dock-content')||document.querySelector('.film-workspace')||document.body,view=document.getElementById('view');
  if(!node.parentElement)dock.append(node);const s=stage?.getBoundingClientRect(),v=view?.getBoundingClientRect(),room=s&&v?.height?s.bottom-v.bottom:0,want=room>=80?stage:dock,taken=want===dock&&dock.classList.contains('has-guard');
  if(node.parentElement!==want)want.append(node);node.classList.toggle('on-stage',want===stage);
  // Trong bảng AI: tạm thay các hàng nằm trên hàng nút đèn, cao đúng bằng chúng, nên thanh đang kéo không nhúc nhích.
  if(!taken){const lights=want===dock&&composing()&&document.querySelector('.aic-panel>.aic-lights'),panel=lights&&lights.parentElement;node.style.minHeight=lights?Math.max(78,Math.round(lights.getBoundingClientRect().top-panel.getBoundingClientRect().top+panel.scrollTop))+'px':'';}dock.classList.toggle('has-guard',want===dock);
 }
 const WORDS={face:'Vùng mặt đang hơi quá sáng, dễ mất chi tiết. Để Ray chỉnh nhẹ giúp bạn nhé? Màu vẫn giữ nguyên.',frame:'Một phần ảnh đang hơi quá sáng, dễ mất chi tiết. Để Ray chỉnh nhẹ giúp bạn nhé? Màu vẫn giữ nguyên.',done:'Đã chỉnh nhẹ vùng sáng',lamp:'Đã bớt đèn chiếu mặt, nền giữ nguyên',left:'Ray đã chỉnh nhẹ nhưng vẫn còn chỗ hơi cháy. Bạn giảm bớt độ sáng hoặc nắng thêm một chút nhé.',before:'Ảnh gốc đã có chỗ cháy sáng từ trước, không phải do bạn chỉnh. Ray cứu lại giúp bạn nhé?'};
 const bar={kind:null,busy:false,report:null,key:'',fit:null,node:null};
 const press=(text,cls,action)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;if(action)b.onclick=action;return b;};
 function mount(){
  if(bar.node)return bar.node;const node=document.createElement('section');node.className='ray-guard';node.id='rayGuard';node.hidden=true;node.setAttribute('role','status');node.setAttribute('aria-live','polite');
  bar.text=document.createElement('p');bar.row=document.createElement('div');bar.row.className='ray-guard-actions';node.append(bar.text,bar.row);return bar.node=node;
 }
 function offer(kind,report,key='',f=null){
  mount();if(bar.kind!==kind)showMap(false);Object.assign(bar,{kind,report,key,fit:f});bar.text.textContent=WORDS[kind==='done'&&f?.dim>0&&f.top>=1?'lamp':kind];const list=[];
  if(kind==='face'||kind==='frame')list.push(bar.fix=press('✦ Tự chỉnh','ray-guard-main',()=>void fix()),press('Giữ nguyên','',()=>{pardonNow(bar.report);hide();}),mapButton());
  else if(kind==='done'&&f?.back)list.push(press('Hoàn tác','',takeBack),closeButton());
  else if(kind==='done'){const peek=press('Giữ xem trước','ray-guard-peek');peek.addEventListener('pointerdown',e=>{try{peek.setPointerCapture(e.pointerId);}catch{}hold(true);e.preventDefault();});for(const t of ['pointerup','pointercancel','lostpointercapture'])peek.addEventListener(t,()=>hold(false));peek.addEventListener('contextmenu',e=>e.preventDefault());list.push(press('Hoàn tác','',takeBack),peek,press('Lưu thành công thức của tôi','ray-guard-main',()=>void root.BuongToiApp?.saveCreative?.()),closeButton());}
  else if(kind==='left')list.push(mapButton(),press('Đã hiểu','ray-guard-main',()=>{pardonNow(bar.report);hide();}));
  else list.push(press('Cứu cháy sáng','ray-guard-main',()=>void rescue()),press('Để sau','',hide));
  bar.row.replaceChildren(...list);bar.node.dataset.kind=kind;const shown=!bar.node.hidden;bar.node.hidden=false;seat();sync();
  // Thanh vừa hiện ngay dưới ngón tay đang bấm bộ lọc: nửa giây đầu chưa nhận chạm để khỏi bấm nhầm.
  if(!shown){bar.node.classList.add('is-new');setTimeout(()=>bar.node.classList.remove('is-new'),500);}
 }
 const closeButton=()=>{const b=press('×','ray-guard-close',hide);b.setAttribute('aria-label','Đóng thông báo');return b;};
 function mapButton(){const b=press('Xem chỗ cháy','',()=>void toggleMap());b.title='Đỏ: cháy hẳn. Cam: cháy một phần.';b.setAttribute('aria-pressed','false');return bar.map=b;}
 function hide(){if(peeking)hold(false);showMap(false);bar.kind=null;bar.fit=null;if(bar.node){bar.node.hidden=true;bar.node.parentElement?.classList.remove('has-guard');}}
 function sync(){if(!bar.node||!bar.fix)return;bar.fix.disabled=bar.busy;bar.fix.textContent=bar.busy?'Đang chỉnh…':'✦ Tự chỉnh';}
 async function rescue(){hide();await root.RayHighlight.rescue();const text=root.RayHighlight.message;if(text)(root.parent!==root?root.parent.BuongToiHost:null)?.toast?.(text);}

 // ==== "Xem chỗ cháy" ====
 const sheet=make();sheet.id='rayGuardMap';sheet.hidden=true;sheet.setAttribute('aria-hidden','true');document.getElementById('canvasWrap')?.append(sheet);
 function place(){
  seat();if(sheet.hidden)return;const view=document.getElementById('view'),wrap=sheet.parentElement.getBoundingClientRect(),v=view?.getBoundingClientRect(),g=typeof LASTG!=='undefined'?LASTG:null;if(!v?.width||!g?.W)return;const k=v.width/view.width;
  Object.assign(sheet.style,{left:v.left-wrap.left+g.bw*k+'px',top:v.top-wrap.top+g.bw*k+'px',width:g.W*k+'px',height:g.H*k+'px'});
 }
 function showMap(on){if(!on&&sheet.hidden)return;sheet.hidden=!on;if(!on)free(sheet);bar.map?.setAttribute('aria-pressed',String(on));if(bar.map)bar.map.textContent=on?'Ẩn chỗ cháy':'Xem chỗ cháy';if(on)place();}
 async function toggleMap(){
  if(!sheet.hidden)return showMap(false);const base=look(),s=look(720);if(!s)return;
  try{
   Object.assign(s,{known:base?.known||null});await recognise(s);const out=await measure(s,steps(),{f:armed()?fit:null});if(!out||!bar.kind)return;
   // Đúng những điểm đã tính: mặt thì tính cả nắng, ngoài mặt thì bỏ đèn, mặt trời và vùng nắng.
   const marks=(out.frame||out.marks).slice(),face=new Uint8Array(marks.length);for(const f of s.faces)for(let i=0;i<face.length;i++)if(f.mask[i])face[i]=1;for(let i=0;i<marks.length;i++)marks[i]=face[i]?out.marks[i]:out.skip?.[i]?0:marks[i];
   sheet.width=s.width;sheet.height=s.height;sheet.getContext('2d').putImageData(new ImageData(Core.paint(marks),s.width,s.height),0,0);showMap(true);
  }finally{free(s.canvas);free(s.work);}
 }

 // ==== Nối vào app ====
 const paint=draw;draw=function(...args){follow();const out=paint.apply(this,args);place();if(bar.kind==='done'&&!bar.busy&&!peeking&&bar.key!==keyNow())hide();if(!peeking&&photo()){if(!sheet.hidden&&keyNow()+(armed()?'+':'-')+(composing()?'ai':'')!==watched)showMap(false);later();}return out;};
 document.addEventListener('pointerdown',()=>{pressed=true;},true);for(const type of ['pointerup','pointercancel'])document.addEventListener(type,()=>{pressed=false;later();},true);
 root.addEventListener('blur',()=>{pressed=false;hold(false);});document.addEventListener('visibilitychange',()=>{if(!document.hidden)later();});
 // Trước khi lưu ảnh: đo xong (và tính lại lớp chống cháy cho đúng lần chỉnh cuối) rồi mới dựng. Không chặn việc lưu.
 if(root.RayQuality?.output){
  const before=root.RayQuality.output;root.RayQuality.output=async function(options){
   if(options.source===photo()&&!filming()&&(armed()||enabled())){clearTimeout(timer);timer=0;try{while(working)await working;const job=check({force:true});await(armed()?job:Promise.race([job,new Promise(r=>setTimeout(r,1500))]));follow();}catch{}}
   try{return await before.call(this,options);}finally{drop(e=>e.canvas.width*e.canvas.height>4e6);}
  };
 }
 let box=null;const syncSwitch=()=>{if(box)box.checked=enabled();};
 root.addEventListener('storage',e=>{if(e.key===SETTING){syncSwitch();if(!enabled()&&bar.kind!=='done')hide();}});
 root.addEventListener('load',()=>{
  const canvas=document.getElementById('view');if(canvas&&typeof ResizeObserver!=='undefined')new ResizeObserver(place).observe(canvas);
  // Công tắc thứ hai, cạnh "Cứu cháy sáng", cho màn hình lớn không có nút ⋯.
  const group=document.querySelector('.aic-highlight');if(group){const label=document.createElement('label');label.className='ray-guard-switch';box=document.createElement('input');box.type='checkbox';box.id='rayGuardSwitch';box.onchange=()=>setEnabled(box.checked);const text=document.createElement('span');text.textContent='Nhắc khi chỉnh ảnh quá sáng';label.append(box,text);group.append(label);syncSwitch();}
 });

 root.RayGuard={
  TITLE,isGuard,layer,get enabled(){return enabled();},setEnabled,get armed(){return armed();},get fit(){return fit;},get kind(){return bar.kind;},get report(){return bar.report;},get busy(){return !!working||bar.busy||!!timer;},
  // Bước giảm thông số: chỉ đổi con số lúc dựng, giá trị người dùng đã chọn vẫn nguyên.
  ease(p){if(easing>0)for(const k of Core.TRIMMED)if(Number(p[k])>0)p[k]*=1-easing;if(dimming>0&&Core.lit(p))Object.assign(p,Core.dimmed(p,dimming));},
  get easing(){return easing||dimming?easing+'/'+dimming:'';},
  check:()=>check({force:true}),fix,hold,showMap:toggleMap,keep:()=>{pardonNow(bar.report);hide();},takeBack,
  // Đo cho kiểm thử và bảng số liệu.
  async measure(){const s=look();await recognise(s);const list=steps(),raw=await measure(s,list),now=armed()?await measure(s,list,{f:fit}):raw;return{raw:raw.report,now:now.report,faces:s.faces.length,before:burntBefore(s)};}
 };
})(typeof globalThis!=='undefined'?globalThis:this);
