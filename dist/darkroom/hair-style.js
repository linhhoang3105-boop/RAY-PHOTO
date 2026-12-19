/* Makeup → Nhuộm tóc → "Kiểu tóc": one slider Thẳng ⟷ Xoăn (left straightens wavy hair, right adds waves), the
   kind of curl (Sóng: the hair waves together; Lọn to: locks that follow the hair's own flow curl each in their own
   phase, softly at the roots and more towards the ends, and the hair's own waves are drawn out with them; Xoăn hippy:
   a loose hippie perm made like Sóng from the photo's own hair, but waving right from the top of the head down, each
   side from the parting, the parting and the face kept clear, and the locks not in step: one swings out where the
   next swings in; for it Kiểu chia lọn picks one of four ways of parting the hair into locks and Ra vào sets how far
   the locks swing apart, from Đều, all in step, to Mạnh), the wave size (four presets and a slider from -50 to 100:
   below 0 the waves get smaller still, Siêu nhỏ, a tight hippie perm) and where
   along the hair it applies (from the crown, the lower half, the ends only, or Từ % – Đến %).
   Runs with RayHairStyle after the dye and before Tóc phồng. The values
   live in each person's beauty values, so sessions, undo and the Makeup Lab carry them like the others. */
(()=>{
 'use strict';
 if(!window.RayHairStyle||typeof beautySkinHair!=='function'||typeof beautyApply!=='function')return;
 const DEF={hairCurl:0,hairStraight:0,hairWave:.5,hairFrom:0,hairTo:1,hairCurlKind:0,hairLockSeed:0,hairLockStep:.5};
 Object.assign(BEAUTY_DEFAULT,DEF);
 // Cỡ lọn reaches below 0 (down to -.5: tiny waves, a hippie perm); every other value is 0-1
 const LO={hairWave:-.5},lo=k=>LO[k]??0;
 const fill=()=>{for(const v of [BEAUTY.values,...BEAUTY.people.map(p=>p.values)])if(v)for(const k in DEF)if(!(Number(v[k])>=lo(k)))v[k]=DEF[k];};
 fill();
 // curl and straighten are two plain 0-1 values (one is always 0), so "edited" counts work as for the others
 BEAUTY_SLIDERS.push(['hairCurl','Xoăn sóng','hair'],['hairStraight','Duỗi tóc','hair']);
 const kindOf=v=>{const k=Number(v?.hairCurlKind)||0;return k>=1.5?2:k>=.5?1:0;};
 const amount=v=>clamp((Number(v?.hairCurl)||0)-(Number(v?.hairStraight)||0),-1,1);
 function shape(c,W,H){
  // the hair map with Nối tóc's new lengths when it ran (hair-extend.js)
  const m=typeof rayHairMaps==='function'?rayHairMaps():BEAUTY.maps;if(!m?.hair||!BEAUTY.people.length||!BEAUTY.people.some(p=>Math.abs(amount(p.values))>.001))return;
  const people=BEAUTY.people.map((p,i)=>({g:p.g,owner:m.hairOwners?i+1:0,curl:amount(p.values),kind:['','lon','hippy'][kindOf(p.values)],size:p.values?.hairWave,from:p.values?.hairFrom,to:p.values?.hairTo,lockSeed:p.values?.hairLockSeed,lockStep:p.values?.hairLockStep}));
  const image=c.getImageData(0,0,W,H);if(RayHairStyle.apply(image.data,W,H,m,people))c.putImageData(image,0,0);
 }
 // the dye runs inside beautySkinHair; style right after it (Tóc phồng wraps this and lifts last). When no other
 // beauty value is set, beautyApply returns before beautySkinHair, so the style runs on its own.
 let styled=false;
 const skinHair=beautySkinHair;beautySkinHair=function(c,W,H){skinHair(c,W,H);styled=true;shape(c,W,H);};
 const apply=beautyApply;beautyApply=function(c,W,H){styled=false;apply(c,W,H);if(!styled&&!BEAUTY.peek&&BEAUTY.source===source)shape(c,W,H);};
 const host=document.getElementById('beautyHair'),box=document.createElement('div');box.className='ray-hair-style';
 const KINDS=[['Sóng',0],['Lọn to',1],['Xoăn hippy',2]],LOCKS=[['Kiểu 1',0],['Kiểu 2',1],['Kiểu 3',2],['Kiểu 4',3]],STEPS=[['Đều',0],['Nhẹ',.25],['Vừa',.5],['Mạnh',1]],WAVES=[['Siêu nhỏ',-.4],['Sóng nhỏ',.15],['Sóng lơi',.5],['Sóng to',.85]],ZONES=[['Từ đỉnh',0,1],['Nửa dưới',.45,1],['Chỉ đuôi',.7,1]];
 const slider=(key,name)=>'<div class="row"><div class="t"><span>'+name+'</span><em>0</em></div><input type="range" min="'+lo(key)+'" max="1" step="0.01" aria-label="'+name+'" data-beauty="'+key+'" disabled></div>';
 const chips=(cls,list)=>'<div class="seg '+cls+'" style="grid-template-columns:repeat('+list.length+',1fr);margin:2px 0 12px">'+list.map(([n])=>'<button type="button" style="flex:1 1 0;min-width:0" disabled>'+n+'</button>').join('')+'</div>';
 box.innerHTML='<p class="lbl">Kiểu tóc</p>'+
  '<div class="row ray-hair-curl"><div class="t"><span>Thẳng ⟷ Xoăn</span><em>0</em></div><input type="range" min="-1" max="1" step="0.01" aria-label="Thẳng hoặc xoăn: kéo trái để duỗi, kéo phải để làm xoăn sóng" disabled></div>'+
  chips('ray-hair-kinds',KINDS)+
  chips('ray-hair-waves',WAVES)+
  slider('hairWave','Cỡ lọn')+
  // Xoăn hippy only: how the hair parts into locks and how far they swing apart (Ra vào)
  '<div class="ray-hair-hippy" hidden><p class="lbl">Kiểu chia lọn</p>'+chips('ray-hair-locks',LOCKS)+'<p class="lbl">Ra vào</p>'+chips('ray-hair-steps',STEPS)+slider('hairLockStep','Ra vào')+'</div>'+
  '<p class="lbl">Vùng xoăn / duỗi</p>'+
  chips('ray-hair-zones',ZONES)+
  slider('hairFrom','Từ % chiều dài')+slider('hairTo','Đến % chiều dài')+
  '<p class="hint">Kéo sang phải để làm xoăn, sang trái để duỗi tóc gợn sóng, bằng chính sợi tóc trong ảnh. Sóng: cả mái tóc gợn cùng nhịp; Lọn to: từng lọn uốn theo đúng chiều rủ của tóc, chân tóc mềm, càng xuống đuôi lọn càng rõ, tóc đã gợn thì lọn theo nếp có sẵn; Xoăn hippy: uốn sóng lơi như Sóng, bằng chính sợi tóc trong ảnh, nhưng sóng chạy ngay từ đỉnh đầu xuống, mỗi bên từ đường ngôi xuống, các lọn so le không đều nhau (lọn ra lọn vào), ngôi giữ gọn, không có tóc trôi lên mặt; Kiểu chia lọn đổi cách chia tóc thành lọn, Ra vào chỉnh các lọn lệch nhau ít hay nhiều (Đều: cả mái cùng nhịp, Mạnh: lọn ra vào rõ, lọn sâu lọn nông); Cỡ lọn chỉnh sóng nhỏ hay to (từ -50 đến 100: số âm là sóng siêu nhỏ, kiểu uốn hippie, càng âm càng nhỏ), kéo Xoăn mạnh hơn thì sóng sâu hơn. 0% là chân tóc, 100% là đuôi tóc. Mặt, tay đặt trên tóc và nền giữ nguyên; tóc xoăn tít chỉ duỗi mềm bớt. Cần AI nhận diện được khuôn mặt.</p>';
 host.insertBefore(box,host.querySelector(':scope > .hint'));
 for(const input of box.querySelectorAll('input[data-beauty]')){
  const key=input.dataset.beauty,value=input.closest('.row').querySelector('em');
  beautyControls.push({key,input,value,ready:'hair'});
  input.addEventListener('input',()=>beautySetValue(key,clamp(Number(input.value)||0,lo(key),1)));
  input.addEventListener('dblclick',()=>beautySetValue(key,DEF[key]));
 }
 const curl=box.querySelector('.ray-hair-curl input'),curlText=box.querySelector('.ray-hair-curl em');
 const setCurl=v=>{v=clamp(Number(v)||0,-1,1);if(Math.abs(v)<.005)v=0;BEAUTY.values.hairCurl=Math.max(0,v);BEAUTY.values.hairStraight=Math.max(0,-v);beautyUI();queue();};
 curl.addEventListener('input',()=>setCurl(curl.value));curl.addEventListener('dblclick',()=>setCurl(0));
 const kinds=[...box.querySelectorAll('.ray-hair-kinds button')],waves=[...box.querySelectorAll('.ray-hair-waves button')],zones=[...box.querySelectorAll('.ray-hair-zones button')],
  hippy=box.querySelector('.ray-hair-hippy'),locks=[...box.querySelectorAll('.ray-hair-locks button')],steps=[...box.querySelectorAll('.ray-hair-steps button')];
 kinds.forEach((b,i)=>b.onclick=()=>{const k=KINDS[i][1];BEAUTY.values.hairCurlKind=k;if(amount(BEAUTY.values)<=.001){BEAUTY.values.hairCurl=.6;BEAUTY.values.hairStraight=0;}
  // hippy waves start at the top of the head: the whole length
  if(k===2){BEAUTY.values.hairFrom=0;BEAUTY.values.hairTo=1;}beautyUI();queue();});
 waves.forEach((b,i)=>b.onclick=()=>{BEAUTY.values.hairWave=WAVES[i][1];if(amount(BEAUTY.values)<=.001){BEAUTY.values.hairCurl=.6;BEAUTY.values.hairStraight=0;}beautyUI();queue();});
 zones.forEach((b,i)=>b.onclick=()=>{BEAUTY.values.hairFrom=ZONES[i][1];BEAUTY.values.hairTo=ZONES[i][2];beautyUI();queue();});
 locks.forEach((b,i)=>b.onclick=()=>{BEAUTY.values.hairLockSeed=LOCKS[i][1];beautyUI();queue();});
 steps.forEach((b,i)=>b.onclick=()=>{BEAUTY.values.hairLockStep=STEPS[i][1];beautyUI();queue();});
 const ui=beautyUI;beautyUI=function(){
  fill();ui();const v=BEAUTY.values,a=amount(v),off=!beautySelectedReady().hair||BEAUTY.busy||!BEAUTY.people.length;
  curl.value=a;curlText.textContent=a>.001?'Xoăn '+Math.round(a*100):a<-.001?'Duỗi '+Math.round(-a*100):'0';curl.disabled=off;
  kinds.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',a>.001&&kindOf(v)===KINDS[i][1]);});
  waves.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',a>.001&&Math.abs(v.hairWave-WAVES[i][1])<.02);});
  zones.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',Math.abs(v.hairFrom-ZONES[i][1])<.02&&Math.abs(v.hairTo-ZONES[i][2])<.02);});
  hippy.hidden=!(a>.001&&kindOf(v)===2);if(hippy.style)hippy.style.display=hippy.hidden?'none':'';
  locks.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',Math.round(Number(v.hairLockSeed)||0)===LOCKS[i][1]);});
  steps.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',Math.abs(v.hairLockStep-STEPS[i][1])<.02);});
  if(!BEAUTY.people.length)for(const input of box.querySelectorAll('input[data-beauty]'))input.disabled=true;
 };
 beautyUI();
})();
