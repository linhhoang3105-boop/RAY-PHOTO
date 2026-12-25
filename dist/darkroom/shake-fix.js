/* v245 · Mục "Chữa rung" trên thanh công cụ, và nút cùng tên ở đầu bảng AI Cứu sáng.
   Người dùng chủ động bấm lúc nào cũng chạy, kể cả khi RAY đo ra ảnh nét. Phần AI nằm ở frame-ai.js (cả ảnh, người) và
   face-ai.js (khuôn mặt); tệp này chỉ là nút, chỗ chọn, dòng báo và thanh kéo. Không thêm thông số mới vào bản lưu. */
(function(root){
 'use strict';
 const Face=root.RayFaceAI,Frame=root.RayFrameAI,group=document.getElementById('shakeGroup');if(!Face?.watch||!Frame?.choose||!group)return;
 const NAME='✦ Chữa rung, làm nét',photo=()=>typeof source!=='undefined'?source:null,opened=()=>document.body.dataset.editorTool==='shake';
 const WHERE=[['auto','Tự động'],['scene','Cả ảnh'],['figure','Chỉ người'],...(Face.hasFace?[['face','Khuôn mặt']]:[])];
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;};
 let where='auto',looking=null,talk='',said=null,fromPanel=false,had=false;

 const chips=make('div','seg ray-shake-where');chips.setAttribute('role','group');chips.setAttribute('aria-label','Chữa ở đâu');
 for(const [id,label]of WHERE){const b=make('button','',label);b.type='button';b.dataset.shakeWhere=id;b.onclick=()=>{where=id;talk='';sync();};chips.append(b);}
 const go=make('button','ray-shake-go',NAME);go.type='button';go.id='rayShakeGo';go.onclick=()=>start(where);
 const status=make('p','ray-shake-status');status.id='rayShakeStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 function slider(label,change){
  const row=make('label','ray-shake-range'),name=make('span','',label),value=make('em'),input=make('input');
  Object.assign(input,{type:'range',min:'0',max:'100',step:'1'});input.setAttribute('aria-label',label);input.oninput=()=>{value.textContent=input.value+'%';};input.onchange=()=>{change(Number(input.value)/100);sync();};
  row.append(name,input,value);row.hidden=true;return{row,name,value,input,show(amount){row.hidden=amount===null;if(amount===null||document.activeElement===input)return;const v=Math.round(100*amount);input.value=String(v);value.textContent=v+'%';}};
 }
 const faceLayer=()=>(root.RayLayers?.capture?.()||[]).find(l=>l?.p?.rayFaceAI)||null;
 const whole=slider('Độ nét cả ảnh',v=>Frame.setAmount(v)),face=slider('Độ nét mặt AI',v=>{const layer=faceLayer();if(layer)RayLayers.setValues(layer.id,{rayFaceAIAmount:v});});
 group.append(chips,go,whole.row,face.row,status);

 // Nút đứng đầu hàng kiểu của bảng AI Cứu sáng: chạy ngay tại đó, dòng chữ của bảng báo tiến độ.
 const styles=document.querySelector('#rayAIComposerPanel .aic-recovery-styles'),quick=styles?make('button','aic-button aic-shake',NAME):null;
 if(quick){quick.type='button';quick.id='rayShakeQuick';quick.onclick=()=>{fromPanel=true;start('auto');};styles.parentNode.insertBefore(quick,styles);}

 function start(scope){if(Face.busy||Face.waiting)return;talk='';said=photo();Promise.resolve(Face.run({scope})).catch(()=>{}).finally(()=>{fromPanel=false;sync();});}
 // Mở mục này thì xem ảnh nhòe chỗ nào: đo cả khung trước (không cần AI), khung nét thì mới tìm người và mặt.
 async function look(){
  const image=photo();if(!image||looking===image||Frame.current()||Frame.wanted(image)||Face.blurOf(image)||Face.busy||Face.waiting)return;
  looking=image;sync();try{await Face.measureBlur(image);}catch{}finally{if(looking===image)looking=null;sync();}
 }
 function idle(){
  const image=photo();if(!image)return'Mở một ảnh để chữa rung.';if(Frame.current()?.id)return'Đã chữa rung. Kéo thanh để tăng giảm, bấm So sánh để xem ảnh trước.';
  const kind=Frame.kind(image);if(kind==='figure')return'Người bị nhòe, cảnh phía sau vẫn nét. Bấm nút để chữa.';if(kind==='frame')return'Ảnh bị mờ, rung. Bấm nút để chữa.';
  return looking===image?'Đang xem ảnh nhòe chỗ nào…':'Ảnh này khá nét. Muốn nét hơn thì vẫn bấm được.';
 }
 function sync(){
  const image=photo(),working=Face.busy||Face.waiting,layer=Frame.current(),skin=faceLayer(),text=Face.waiting?'Đang đợi…':Face.busy?'Đang chữa…':NAME;if(said!==image){said=image;talk='';}
  // Hoàn tác hoặc xóa lớp rồi thì dòng "Đã cứu nét" không còn đúng.
  const has=!!(layer?.id||skin);if(!working){if(had&&!has)talk='';had=has;}
  for(const b of quick?[go,quick]:[go]){b.disabled=working||!image;b.textContent=text;}
  if(!opened())return;
  for(const b of chips.children){const on=b.dataset.shakeWhere===where;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.disabled=working;}
  status.textContent=talk||idle();whole.name.textContent=layer?.p?.rayFrameAI?.figure?'Độ nét người':'Độ nét cả ảnh';whole.input.setAttribute('aria-label',whole.name.textContent);
  whole.show(layer?.id?Number(layer.p.rayFrameAIAmount??1):null);face.show(skin?Number(skin.p.rayFaceAIAmount??1):null);
 }
 Face.watch(({text})=>{if(text!==undefined){talk=text;if(fromPanel&&text){const line=document.getElementById('rayAIComposerStatus');if(line)line.textContent=text;}}sync();});
 if(typeof draw==='function'){const paint=draw;let timer=0;draw=function(...args){const out=paint.apply(this,args);if(!timer)timer=setTimeout(()=>{timer=0;sync();if(opened())look();},250);return out;};}
 if(typeof MutationObserver==='function')new MutationObserver(()=>{if(!opened())return;talk='';sync();setTimeout(look,80);}).observe(document.body,{attributes:true,attributeFilter:['data-editor-tool']});
 root.RayShakeFix={start,sync,get where(){return where;}};sync();
})(typeof globalThis!=='undefined'?globalThis:this);
