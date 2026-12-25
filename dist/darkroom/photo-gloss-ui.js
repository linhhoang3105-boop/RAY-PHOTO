/* RAY "Bóng loáng cả ảnh" (v239, v240): thanh kéo của khóa photoGloss ở ba chỗ, cùng một giá trị.
   - Bộ lọc: một hàng mảnh dưới Cường độ, để chỉnh ngay khi chọn màu phim (v240; workspace-dock.js đặt hàng này vào chỗ).
   - Tab Makeup: một hàng gọn ngay dưới AI tự make / Các look / Chỉnh tay, thấy liền không phải cuộn (trong khung Makeup còn một
     thanh nữa, cạnh Bóng loáng).
   - Điều chỉnh › Chất phim: sau "Độ bóng".
   Chỉ là giao diện; cách tính nằm ở photo-gloss.js, bước vẽ nằm trong render(). */
(()=>{
 'use strict';
 const Gloss=window.RayPhotoGloss;if(!Gloss||typeof P!=='object'||!P||typeof syncControls!=='function')return;
 const LABEL='Bóng loáng cả ảnh',make=(tag,css,text)=>{const n=document.createElement(tag);if(css)n.className=css;if(text!==undefined)n.textContent=text;return n;};
 const film=document.getElementById('grpFilm');
 if(film&&typeof addSliders==='function'&&!film.querySelector('input[data-k="photoGloss"]')){
  addSliders(film,[['photoGloss',LABEL,0,1]]);const row=key=>film.querySelector('input[data-k="'+key+'"]')?.closest('.row'),own=row('photoGloss');row('glow')?.after(own);
 }
 const rows=[],show=v=>v>.001?Math.round(v*100)+'%':'Tắt',ready=()=>typeof source!=='undefined'&&!!source;
 function sync(){const v=Gloss.amountOf(P);for(const {input,out}of rows){if(document.activeElement!==input)input.value=Math.round(v*100);out.textContent=show(v);input.disabled=!ready();}}
 function set(value){P.photoGloss=Math.max(0,Math.min(1,Number(value)||0));syncControls();queue();}
 function slider(id){
  const box=make('div','ray-photo-gloss'),head=make('label','',LABEL),out=make('output','','Tắt'),input=make('input');input.type='range';input.id=id;input.min=0;input.max=100;input.step=1;input.value=0;input.setAttribute('aria-label',LABEL);head.htmlFor=id;
  let moving=false;const begin=()=>{if(!moving&&!input.disabled){moving=true;window.RaySession?.record();}},end=()=>{if(moving){moving=false;window.RaySession?.record(LABEL);}};
  input.addEventListener('pointerdown',begin);input.oninput=()=>{begin();set(Number(input.value)/100);};input.onchange=end;for(const e of ['pointercancel','blur'])input.addEventListener(e,end);
  box.append(head,input,out);rows.push({input,out});return box;
 }
 document.getElementById('beautySkin')?.prepend(slider('rayPhotoGloss'));
 const colours=document.querySelector('.preset-dock');if(colours){const box=slider('rayPhotoGlossFilm');box.classList.add('is-film');colours.append(box);}
 const original=syncControls;syncControls=function(...args){const result=original.apply(this,args);sync();return result;};
 const originalDraw=draw;draw=function(...args){const result=originalDraw.apply(this,args);sync();return result;};
 window.RayPhotoGlossUI={sync,set};sync();
})();
