/* Makeup → Nhuộm tóc → "Tạo mái": bangs drawn from each person's own hair with RayHairBangs. Five chips
   (Không, Ngang, Thưa, Chéo, Rèm), a Ngắn ⟷ Dài slider and "Đổi bên" for the swept style. Runs last in the
   hair chain (after the dye, Kiểu tóc and Tóc phồng) so the bangs lie on top. The values live in each person's
   beauty values, so sessions, undo and the Makeup Lab carry them like the others. */
(()=>{
 'use strict';
 if(!window.RayHairBangs||typeof beautySkinHair!=='function'||typeof beautyApply!=='function')return;
 const DEF={hairBang:0,hairBangLen:.5,hairBangSide:0};
 Object.assign(BEAUTY_DEFAULT,DEF);
 const fill=()=>{for(const v of [BEAUTY.values,...BEAUTY.people.map(p=>p.values)])if(v)for(const k in DEF)if(!(Number(v[k])>=0))v[k]=DEF[k];};
 fill();
 BEAUTY_SLIDERS.push(['hairBang','Tạo mái','hair']);
 const style=v=>Math.round(clamp(Number(v?.hairBang)||0,0,4));
 function draw(c,W,H){
  const m=BEAUTY.maps;if(!m?.hair||!BEAUTY.people.length||!BEAUTY.people.some(p=>style(p.values)>0))return;
  const people=BEAUTY.people.map((p,i)=>({face:p.face,owner:m.hairOwners?i+1:0,style:style(p.values),length:p.values?.hairBangLen,side:p.values?.hairBangSide}));
  const image=c.getImageData(0,0,W,H);if(RayHairBangs.apply(image.data,W,H,m,people))c.putImageData(image,0,0);
 }
 // last in the hair chain (Kiểu tóc and Tóc phồng are wrapped before this). When no other beauty value is set,
 // beautyApply returns before beautySkinHair, so the bangs are drawn on their own.
 let drawn=false;
 const skinHair=beautySkinHair;beautySkinHair=function(c,W,H){skinHair(c,W,H);drawn=true;draw(c,W,H);};
 const apply=beautyApply;beautyApply=function(c,W,H){drawn=false;apply(c,W,H);if(!drawn&&!BEAUTY.peek&&BEAUTY.source===source)draw(c,W,H);};
 const host=document.getElementById('beautyHair'),box=document.createElement('div');box.className='ray-hair-bangs';
 const KINDS=['Không','Ngang','Thưa','Chéo','Rèm'];
 box.innerHTML='<p class="lbl">Tạo mái</p>'+
  '<div class="seg ray-bang-kinds" style="grid-template-columns:repeat(5,1fr);margin:2px 0 12px">'+KINDS.map(n=>'<button type="button" style="flex:1 1 0;min-width:0;padding-left:2px;padding-right:2px" disabled>'+n+'</button>').join('')+'</div>'+
  '<div class="row ray-bang-len"><div class="t"><span>Mái ngắn ⟷ dài</span><em>50</em></div><input type="range" min="0" max="1" step="0.01" aria-label="Độ dài mái: trái ngắn, phải dài" data-beauty="hairBangLen" disabled></div>'+
  '<div class="seg ray-bang-side" style="grid-template-columns:1fr;margin:2px 0 12px"><button type="button" style="flex:1 1 0;min-width:0;max-width:none" disabled>Đổi bên mái</button></div>'+
  '<p class="hint">Mái được tạo từ chính sợi tóc của người trong ảnh (màu, vân, độ bóng), không che mắt và không đè lên tay. Mái thưa để lộ trán qua các lọn; mái chéo đổi được bên. Cần AI nhận diện được khuôn mặt.</p>';
 const after=host.querySelector(':scope > .ray-hair-style');
 if(after)after.after(box);else host.insertBefore(box,host.querySelector(':scope > .hint'));
 const len=box.querySelector('.ray-bang-len input'),lenText=box.querySelector('.ray-bang-len em');
 beautyControls.push({key:'hairBangLen',input:len,value:lenText,ready:'hair'});
 len.addEventListener('input',()=>beautySetValue('hairBangLen',clamp(Number(len.value)||0,0,1)));
 len.addEventListener('dblclick',()=>beautySetValue('hairBangLen',DEF.hairBangLen));
 const kinds=[...box.querySelectorAll('.ray-bang-kinds button')],side=box.querySelector('.ray-bang-side button');
 kinds.forEach((b,i)=>b.onclick=()=>{BEAUTY.values.hairBang=i;beautyUI();queue();});
 side.onclick=()=>{BEAUTY.values.hairBangSide=BEAUTY.values.hairBangSide>.5?0:1;beautyUI();queue();};
 const ui=beautyUI;beautyUI=function(){
  fill();ui();const v=BEAUTY.values,s=style(v),off=!beautySelectedReady().hair||BEAUTY.busy||!BEAUTY.people.length;
  kinds.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',s===i);b.setAttribute('aria-pressed',s===i?'true':'false');});
  len.disabled=off||!s;side.disabled=off||s!==3;side.classList.toggle('on',s===3&&v.hairBangSide>.5);
 };
 beautyUI();
})();
