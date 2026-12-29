/* RAY "Sắc độ" (v250): thanh tô sắc hoài cổ (khóa raySacDo), cùng một giá trị ở hai chỗ: cạnh dãy màu phim (film-amounts.js đặt vào
   chỗ) và trong Điều chỉnh, ngay sau "Độ rực". Đổi màu phim thì mức này giữ nguyên. Chỉ là giao diện; cách tính ở color-shade.js. */
(()=>{
 'use strict';
 const Shade=window.RayColorShade;if(!Shade||typeof P!=='object'||!P||typeof syncControls!=='function')return;
 const LABEL='Sắc độ',FULL='Sắc độ hoài cổ',make=(tag,css,text)=>{const n=document.createElement(tag);if(css)n.className=css;if(text!==undefined)n.textContent=text;return n;};
 const show=v=>v>.001?Math.round(v*100)+'%':'Tắt';
 const sat=document.querySelector('.grp input[data-k="sat"]')?.closest('.row');let own=null;
 if(sat&&typeof addSliders==='function'&&!document.querySelector('input[data-k="raySacDo"]')){addSliders(sat.parentNode,[['raySacDo',FULL,0,1]]);own=document.querySelector('input[data-k="raySacDo"]')?.closest('.row')||null;if(own)sat.after(own);}
 const box=make('div','ray-shade'),head=make('label','',LABEL),out=make('output','','Tắt'),input=make('input');input.type='range';input.id='raySacDoFilm';input.min=0;input.max=100;input.step=1;input.value=0;input.setAttribute('aria-label',FULL);head.htmlFor=input.id;box.append(head,input,out);
 function sync(){const v=Shade.amountOf(P);if(document.activeElement!==input)input.value=Math.round(v*100);out.textContent=show(v);input.disabled=!(typeof source!=='undefined'&&source);const em=own?.querySelector('em');if(em)em.textContent=show(v);}
 // Từ v252, kéo Sắc độ thì không khí cũ mang sắc của đúng màu phim đang chọn (raySacDoPhim); bản nháp và công thức lưu trước đó không có khóa này nên giữ đúng màu cũ. Từ v255 giá trị là 2 (tường, trời gần trắng không loang); đã lưu với 1 thì vẫn ra như lúc lưu.
 const mark=()=>{P.raySacDoPhim=Shade.active(P)?2:0;};
 function set(value){P.raySacDo=Math.max(0,Math.min(1,Number(value)||0));mark();syncControls();queue();}
 own?.querySelector('input')?.addEventListener('input',()=>{const v=Number(own.querySelector('input').value);P.raySacDo=Math.max(0,Math.min(1,v||0));mark();},true);
 let moving=false;const begin=()=>{if(!moving&&!input.disabled){moving=true;window.RaySession?.record();}},end=()=>{if(moving){moving=false;window.RaySession?.record(LABEL);}};
 input.addEventListener('pointerdown',begin);
 input.oninput=()=>{begin();set(Number(input.value)/100);};input.onchange=end;for(const e of ['pointercancel','blur'])input.addEventListener(e,end);
 document.querySelector('.preset-dock')?.append(box);
 const original=syncControls;syncControls=function(...args){const result=original.apply(this,args);sync();return result;};
 const originalDraw=draw;draw=function(...args){const result=originalDraw.apply(this,args);sync();return result;};
 window.RayColorShadeUI={sync,set,show};sync();
})();
