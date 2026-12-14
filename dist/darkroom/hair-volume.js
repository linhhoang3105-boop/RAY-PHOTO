/* Makeup → Tóc: "Tóc phồng" slider. Lifts each recognised person's hair at the roots with RayHairVolume,
   after the hair dye and before lips/blush/brows. The value lives in each person's beauty values (sessions and
   the Makeup Lab carry it with the other beauty values). */
(()=>{
 'use strict';
 if(!window.RayHairVolume||typeof beautySkinHair!=='function'||typeof beautyApply!=='function')return;
 const KEY='hairVolume',NAME='Tóc phồng';
 BEAUTY_DEFAULT[KEY]=0;
 const fill=()=>{for(const v of [BEAUTY.values,...BEAUTY.people.map(p=>p.values)])if(v&&!(Number(v[KEY])>=0))v[KEY]=0;};
 fill();
 BEAUTY_SLIDERS.push([KEY,NAME,'hair']);
 function lift(c,W,H){
  // the hair map with Nối tóc's new lengths when it ran (hair-extend.js)
  const m=typeof rayHairMaps==='function'?rayHairMaps():BEAUTY.maps;if(!m?.hair||!BEAUTY.people.length||!BEAUTY.people.some(p=>p.values?.[KEY]>.001))return;
  const people=BEAUTY.people.map((p,i)=>({g:p.g,owner:m.hairOwners?i+1:0,amount:Number(p.values?.[KEY])||0}));
  const image=c.getImageData(0,0,W,H);if(RayHairVolume.apply(image.data,W,H,m,people))c.putImageData(image,0,0);
 }
 // the dye runs inside beautySkinHair; lift right after it. When no other beauty value is set, beautyApply
 // returns before beautySkinHair, so the lift runs on its own.
 let lifted=false;
 const skinHair=beautySkinHair;beautySkinHair=function(c,W,H){skinHair(c,W,H);lifted=true;lift(c,W,H);};
 const apply=beautyApply;beautyApply=function(c,W,H){lifted=false;apply(c,W,H);if(!lifted&&!BEAUTY.peek&&BEAUTY.source===source)lift(c,W,H);};
 const host=document.getElementById('beautyHair'),row=document.createElement('div');row.className='row ray-hair-volume';
 row.innerHTML='<div class="t"><span>'+NAME+'</span><em>0</em></div><input type="range" min="0" max="1" step="0.01" aria-label="'+NAME+'" data-beauty="'+KEY+'" disabled>';
 const hint=document.createElement('p');hint.className='hint';hint.textContent='Tóc phồng nâng chân tóc bằng chính sợi tóc trong ảnh; mặt, tay đặt trên tóc và nền giữ nguyên. Cần AI nhận diện được khuôn mặt.';
 host.insertBefore(row,host.querySelector(':scope > .hint'));row.after(hint);
 const input=row.querySelector('input'),value=row.querySelector('em');
 beautyControls.push({key:KEY,input,value,ready:'hair'});
 input.addEventListener('input',()=>beautySetValue(KEY,clamp(Number(input.value)||0,0,1)));
 input.addEventListener('dblclick',()=>beautySetValue(KEY,0));
 const ui=beautyUI;beautyUI=function(){fill();ui();if(!BEAUTY.people.length)input.disabled=true;};
 beautyUI();
})();
