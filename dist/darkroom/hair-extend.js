/* Makeup → Nhuộm tóc → "Nối tóc": one slider that makes the hair hanging below the chin longer with the person's
   own hair (RayHairExtend), shown in centimetres (the distance between the eyes is about 6.3 cm). Runs right after
   the dye and before Kiểu tóc and Tóc phồng, which then see the longer hair: rayHairMaps() gives them the hair map
   with the new lengths. The value lives in each person's beauty values, so sessions, undo and the Makeup Lab carry
   it like the others. */
(()=>{
 'use strict';
 if(!window.RayHairExtend||typeof beautySkinHair!=='function'||typeof beautyApply!=='function')return;
 const KEY='hairExtend',NAME='Nối tóc',CM=6.3*RayHairExtend.MAXD;
 BEAUTY_DEFAULT[KEY]=0;
 const fill=()=>{for(const v of [BEAUTY.values,...BEAUTY.people.map(p=>p.values)])if(v&&!(Number(v[KEY])>=0))v[KEY]=0;};
 fill();
 BEAUTY_SLIDERS.push([KEY,NAME,'hair']);
 // the hair map with the new lengths, kept as the same object while it does not change (the effects after this
 // one keep their analysis for a map they have seen)
 let longer=null;
 const same=(a,b)=>{if(a===b)return true;if(!a||!b||a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;};
 window.rayHairMaps=()=>longer&&longer.base===BEAUTY.maps?longer.maps:BEAUTY.maps;
 function extend(c,W,H){
  const m=BEAUTY.maps;if(!m?.hair||!BEAUTY.people.length||!BEAUTY.people.some(p=>p.values?.[KEY]>.001)){longer=null;return;}
  const people=BEAUTY.people.map((p,i)=>({g:p.g,face:p.face,owner:m.hairOwners?i+1:0,amount:Number(p.values?.[KEY])||0}));
  const image=c.getImageData(0,0,W,H);if(!RayHairExtend.apply(image.data,W,H,m,people)){longer=null;return;}
  c.putImageData(image,0,0);const next=RayHairExtend.extendMaps(m);
  if(!(longer&&longer.base===m&&same(longer.maps.hair,next.hair)&&same(longer.maps.hairOwners,next.hairOwners)))longer={base:m,maps:next};
 }
 // the dye runs inside beautySkinHair; extend right after it (Kiểu tóc and Tóc phồng wrap this and run after).
 // When no other beauty value is set, beautyApply returns before beautySkinHair, so it runs on its own.
 let done=false;
 const skinHair=beautySkinHair;beautySkinHair=function(c,W,H){skinHair(c,W,H);done=true;extend(c,W,H);};
 const apply=beautyApply;beautyApply=function(c,W,H){done=false;apply(c,W,H);if(!done){if(!BEAUTY.peek&&BEAUTY.source===source)extend(c,W,H);else longer=null;}};
 // the row and its hint in one box, so the panels added after this one keep them together
 const host=document.getElementById('beautyHair'),box=document.createElement('div');box.className='ray-hair-extend';
 box.innerHTML='<div class="row"><div class="t"><span>'+NAME+'</span><em>0</em></div><input type="range" min="0" max="1" step="0.01" aria-label="'+NAME+': kéo dài phần tóc dưới cằm" data-beauty="'+KEY+'" disabled></div>'+
  '<p class="hint">Nối tóc kéo dài phần tóc buông dưới cằm bằng chính tóc trong ảnh: đuôi tóc và lọn xoăn giữ nguyên dáng, tay đặt trên tóc và người bên cạnh giữ nguyên. Kiểu tóc và Tóc phồng làm tiếp trên tóc đã nối. Cần AI nhận diện được khuôn mặt.</p>';
 host.insertBefore(box,host.querySelector(':scope > .hint'));
 const input=box.querySelector('input'),value=box.querySelector('em');
 beautyControls.push({key:KEY,input,value,ready:'hair'});
 input.addEventListener('input',()=>beautySetValue(KEY,clamp(Number(input.value)||0,0,1)));
 input.addEventListener('dblclick',()=>beautySetValue(KEY,0));
 const ui=beautyUI;beautyUI=function(){fill();ui();const v=Number(BEAUTY.values?.[KEY])||0;value.textContent=v>.001?'+'+Math.round(v*CM)+' cm':'0';if(!BEAUTY.people.length)input.disabled=true;};
 beautyUI();
})();
