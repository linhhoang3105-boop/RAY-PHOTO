/* RAY: năm mức chỉnh đi kèm màu phim đứng cùng một chỗ, ngay trên dãy màu, giống nhau ở bản 25 và 90 màu (v250):
   Cường độ, Sắc độ, Sáng mặt & người, Da hồng hào, Bóng loáng cả ảnh.
   - Màn rộng: năm thanh hiện cùng lúc trên một hàng.
   - Điện thoại: năm tên hiện cùng lúc, chạm tên nào thì thanh kéo rộng của tên đó hiện ngay dưới; tên đang có mức chỉnh mang một chấm.
   Trước đây mở Mặt & da thì Cường độ bị giấu, và máy nhớ trạng thái đó riêng cho từng bản nên mỗi bản như thiếu một nút.
   Chỉ sắp chỗ: từng thanh vẫn do tệp của nó dựng và điều khiển. */
(()=>{
 'use strict';
 const dock=document.querySelector('.preset-dock'),tools=dock?.querySelector(':scope>.ray-preset-tools');if(!dock||!tools||typeof P!=='object'||!P)return;
 const near=v=>Math.abs(Number(v)||0)>.001;
 const ITEMS=[
  ['strength','Cường độ','.filter-strength',()=>window.RayFilterStrength&&window.RayFilterStrength.amount!==100],
  ['shade','Sắc độ','.ray-shade',()=>near(P.raySacDo)],
  ['face','Sáng mặt','.ray-face-cell[data-face=rescueFace]',()=>near(P.rescueFace)],
  ['rosy','Da hồng','.ray-face-cell[data-face=rosySkin]',()=>near(P.rosySkin)],
  ['gloss','Bóng loáng','.ray-photo-gloss.is-film',()=>near(P.photoGloss)]
 ];
 const row=document.createElement('div');row.className='ray-amounts';row.setAttribute('role','group');row.setAttribute('aria-label','Mức chỉnh của màu phim');
 const tabs=document.createElement('div');tabs.className='ray-amount-tabs';row.append(tabs);
 const parts=[];let current='';
 for(const [id,name,selector,used]of ITEMS){
  const el=dock.querySelector(selector);if(!el)continue;el.classList.add('ray-amount');el.dataset.amount=id;row.append(el);
  const button=document.createElement('button');button.type='button';button.textContent=name;button.dataset.amountTab=id;button.onclick=()=>show(id);el.addEventListener('pointerdown',()=>show(id),true);tabs.append(button);parts.push({id,el,button,used});
 }
 if(!parts.length)return;
 // Dòng báo "đang tìm vùng da…" của Sáng mặt và Da hồng: nằm đè lên hàng nhóm màu nên chỉ hiện khi đang dùng hai thanh đó, và tan đi vài giây sau khi tìm xong.
 const notes=dock.querySelector(':scope>.ray-face-row');
 if(notes){
  row.append(notes);
  if(typeof MutationObserver==='function')for(const line of notes.querySelectorAll('.ray-face-note')){
   let timer=0;new MutationObserver(()=>{clearTimeout(timer);line.classList.remove('is-old');if(line.textContent&&!line.textContent.includes('…'))timer=setTimeout(()=>line.classList.add('is-old'),6000);}).observe(line,{childList:true,characterData:true,subtree:true});
  }
 }
 function show(id){if(!parts.some(p=>p.id===id))return false;current=id;row.dataset.on=id;for(const p of parts){p.el.classList.toggle('is-on',p.id===id);p.button.setAttribute('aria-pressed',String(p.id===id));}window.RayAdjustScopeUI?.sync();return true;}
 function sync(){for(const p of parts)p.button.classList.toggle('is-used',!!p.used());}
 tools.after(row);dock.classList.add('has-amounts');show(parts[0].id);
 const original=syncControls;syncControls=function(...args){const result=original.apply(this,args);sync();return result;};
 const originalDraw=draw;draw=function(...args){const result=originalDraw.apply(this,args);sync();return result;};
 window.RayFilmAmounts={show,sync,get current(){return current;}};sync();
})();
