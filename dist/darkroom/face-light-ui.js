/* RAY "Mặt & da" (v236): hai thanh cho người trong ảnh, đặt ngay cạnh dãy màu phim và trong Điều chỉnh.
   v250: hai thanh đứng chung hàng với Cường độ và Sắc độ (film-amounts.js), không còn phải bấm nút Mặt & da để đổi qua đổi lại.
   - Sáng mặt & người (khóa rescueFace): 0 = mức RAY tự đặt; sang phải thêm flash vào mặt và người, sang trái bớt đèn.
   - Da hồng hào (khóa rosySkin): nút bật/tắt nhanh ở mức thường dùng, kéo thanh để chỉnh đậm nhạt.
   Chỉ là giao diện: cách tính nằm ở film-rescue.js, person-rescue-core.js và rosy-skin.js. */
(()=>{
 'use strict';
 const Rosy=window.RayRosySkin;if(!Rosy||typeof P!=='object'||!P)return;
 if(!Number.isFinite(Number(P.rescueFace)))P.rescueFace=0;
 const make=(tag,css,text)=>{const n=document.createElement(tag);if(css)n.className=css;if(text!==undefined)n.textContent=text;return n;};
 const FIELDS=[['rescueFace','Sáng mặt & người',-1,1],['rosySkin','Da hồng hào',0,1]],show=v=>(v>0?'+':'')+Math.round(v*100);
 // Điều chỉnh › Chất phim: right under the automatic light where the film set has it, before "Độ nét" elsewhere.
 const film=document.getElementById('grpFilm');
 if(film&&typeof addSliders==='function'&&!film.querySelector('input[data-k="rosySkin"]')){
  addSliders(film,FIELDS);const row=key=>film.querySelector('input[data-k="'+key+'"]')?.closest('.row'),status=film.querySelector('[data-person-status]'),after=status||row('rescueLight'),face=row('rescueFace'),rosy=row('rosySkin');
  if(after)after.after(face,rosy);else row('sharp')?.before(face,rosy);
  const p=make('p','hint');p.dataset.rosyStatus='';p.setAttribute('role','status');p.hidden=true;rosy.after(p);
 }
 // Beside the colours: the two sliders and, under them, the line that says what is being looked for.
 const tools=document.querySelector('.ray-preset-tools'),inputs={},outputs={};let row=null,rosyButton=null;
 function set(key,value){if(key==='rosySkin')Rosy.set(value);else{P[key]=value;syncControls();queue();}}
 function sync(){
  if(!row)return;for(const [key]of FIELDS){const v=Number(P[key])||0;if(document.activeElement!==inputs[key])inputs[key].value=v;outputs[key].textContent=show(v);inputs[key].disabled=typeof source==='undefined'||!source;}
  rosyButton.disabled=inputs.rosySkin.disabled;rosyButton.setAttribute('aria-pressed',String(Rosy.amount>0));
 }
 if(tools){
  row=make('div','ray-face-row');row.id='rayFaceRow';
  for(const [key,label,min,max]of FIELDS){
   const cell=make('div','ray-face-cell'),head=make('div','ray-face-head'),input=make('input'),out=make('output','',show(0));input.type='range';input.min=min;input.max=max;input.step=.01;input.value=0;input.setAttribute('aria-label',label);input.dataset.faceLight=key;cell.dataset.face=key;
   if(key==='rosySkin'){rosyButton=make('button','ray-rosy','✦ '+label);rosyButton.type='button';rosyButton.setAttribute('aria-pressed','false');rosyButton.onclick=()=>{window.RaySession?.record();Rosy.toggle();window.RaySession?.record('Da hồng hào');sync();};head.append(rosyButton,out);}
   else head.append(make('span','',label),out);
   let moving=false;const begin=()=>{if(!moving&&!input.disabled){moving=true;window.RaySession?.record();}},end=()=>{if(moving){moving=false;window.RaySession?.record(label);}};
   input.addEventListener('pointerdown',begin);input.oninput=()=>{begin();set(key,Number(input.value));sync();};input.onchange=end;for(const e of ['pointercancel','blur'])input.addEventListener(e,end);
   cell.append(head,input);inputs[key]=input;outputs[key]=out;row.append(cell);
  }
  for(const name of ['personStatus','rosyStatus']){const p=make('p','ray-face-note');p.dataset[name]='';p.setAttribute('role','status');p.hidden=true;row.append(p);}
  tools.after(row);
 }
 const original=syncControls;syncControls=function(...args){const result=original.apply(this,args);sync();window.RayAIComposer?.syncLights?.();return result;};
 const originalDraw=draw;draw=function(...args){const result=originalDraw.apply(this,args);sync();return result;};
 window.RayFaceLight={sync,open:()=>window.RayFilmAmounts?.show('face')};sync();
})();
