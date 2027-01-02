/* Makeup → Nhuộm tóc → "Kiểu tóc": one slider Thẳng ⟷ Xoăn (left straightens wavy hair, right adds waves), the
   kind of curl (Sóng: the hair waves together; Lọn to: locks that follow the hair's own flow curl each in their own
   phase, softly at the roots and more towards the ends, and the hair's own waves are drawn out with them; Xoăn hippy:
   a loose hippie perm made like Sóng from the photo's own hair, but waving right from the top of the head down, each
   side from the parting, the parting and the face kept clear, and the locks not in step: one swings out where the
   next swings in; for it Kiểu chia lọn picks one of four ways of parting the hair into locks and Ra vào sets how far
   the locks swing apart, from Đều, all in step, to Mạnh), the wave size (four presets and a slider from -50 to 100:
   below 0 the waves get smaller still, Siêu nhỏ, a tight hippie perm) and where
   along the hair it applies (from the crown, the lower half, the ends only, or Từ % – Đến %).
   Sóng and Lọn to set from v258 on (hairCurl2) are real curled hair: straight at the roots, waving from the chin down,
   every lock with its own depth, wave length and start, some nearly straight; a curl saved before keeps its old look.
   A style set from v267 on (hairHead) is laid along the head as it is held (a selfie with the head on a friend's shoulder)
   and goes on behind a hand or an arm across the hair; from v268 on (hairHead 2) Xoăn hippy waves as plainly over the
   head as in the lengths; from v269 on (hairHead 3) Sóng and Lọn to are plain at the first press, on a small face in a
   group too, and a hand held in front of the hair stays as it is. One saved before keeps its look.
   Runs with RayHairStyle before the dye (hair-tone.js, which gets the maps with the hair where it lies then from
   rayHairShaped()) and before Tóc phồng. The values
   live in each person's beauty values, so sessions, undo and the Makeup Lab carry them like the others. */
(()=>{
 'use strict';
 if(!window.RayHairStyle||typeof beautySkinHair!=='function'||typeof beautyApply!=='function')return;
 const DEF={hairCurl:0,hairStraight:0,hairCurl2:0,hairHead:0,hairWave:.5,hairFrom:0,hairTo:1,hairCurlKind:0,hairLockSeed:0,hairLockStep:.5};
 Object.assign(BEAUTY_DEFAULT,DEF);
 // Cỡ lọn reaches below 0 (down to -.5: tiny waves, a hippie perm); every other value is 0-1
 const LO={hairWave:-.5},lo=k=>LO[k]??0;
 const fill=()=>{for(const v of [BEAUTY.values,...BEAUTY.people.map(p=>p.values)])if(v)for(const k in DEF)if(!(Number(v[k])>=lo(k)))v[k]=DEF[k];};
 fill();
 // curl and straighten are two plain 0-1 values (one is always 0), so "edited" counts work as for the others
 BEAUTY_SLIDERS.push(['hairCurl','Xoăn sóng','hair'],['hairStraight','Duỗi tóc','hair']);
 const kindOf=v=>{const k=Number(v?.hairCurlKind)||0;return k>=1.5?2:k>=.5?1:0;};
 const amount=v=>clamp((Number(v?.hairCurl)||0)-(Number(v?.hairStraight)||0),-1,1);
 // the maps after the style, for the dye; the last styled preview is kept while only what comes after it changes (the
 // dye, lips, blush): styling is the slow step
 let shaped=null,last=null;const KEEP=2.4e6;
 window.rayHairShaped=()=>shaped;
 const print=d=>{const q=new Int32Array(d.buffer,d.byteOffset,d.byteLength>>2);let h=2166136261;for(let i=0;i<q.length;i++)h=Math.imul(h^q[i],16777619);return h>>>0;};
 // a curl set by hand from v258 on (hippy, straightening and no curl need no mark), and any style set from v267 on
 const mark=()=>{const v=BEAUTY.values;v.hairCurl2=v.hairCurl>.001&&kindOf(v)!==2?1:0;v.hairHead=Math.abs(amount(v))>.001?3:0;};
 function shape(c,W,H){
  shaped=null;
  // the hair map with Nối tóc's new lengths when it ran (hair-extend.js)
  const m=typeof rayHairMaps==='function'?rayHairMaps():BEAUTY.maps;if(!m?.hair||!BEAUTY.people.length||!BEAUTY.people.some(p=>Math.abs(amount(p.values))>.001)){last=null;return;}
  const people=BEAUTY.people.map((p,i)=>({g:p.g,owner:m.hairOwners?i+1:0,curl:amount(p.values),kind:['','lon','hippy'][kindOf(p.values)],size:p.values?.hairWave,from:p.values?.hairFrom,to:p.values?.hairTo,lockSeed:p.values?.hairLockSeed,lockStep:p.values?.hairLockStep,loose:p.values?.hairCurl2>0,...(p.values?.hairHead>0?{head:RayHairStyle.headOf?.(p.face,W,H)||null,join:true}:{}),...(p.values?.hairHead>1?{top:true}:{}),...(p.values?.hairHead>2?{full:true}:{})}));
  const image=c.getImageData(0,0,W,H),key=W*H<=KEEP?[W,H,print(image.data),JSON.stringify(people)].join('|'):'';
  if(key&&last&&last.key===key&&last.m===m){c.putImageData(last.image,0,0);shaped=last.maps;return;}
  const out={};last=null;if(!RayHairStyle.apply(image.data,W,H,m,people,out))return;
  c.putImageData(image,0,0);shaped=out.maps||null;if(key)last={key,m,image,maps:shaped};
 }
 // an older dye runs inside beautySkinHair; style right after it (hair-tone.js then puts a newer one on, and Tóc phồng
 // lifts last). When no other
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
  '<p class="hint">Kéo sang phải để làm xoăn, sang trái để duỗi tóc gợn sóng, bằng chính sợi tóc trong ảnh. Sóng: chân tóc gần thẳng, từ ngang cằm sóng dần xuống ngọn, từng lọn to nhỏ lệch nhau, vài lọn gần thẳng; Lọn to: cũng vậy nhưng lọn to và mềm hơn, tóc đã gợn thì lọn theo nếp có sẵn; Xoăn hippy: uốn sóng lơi như Sóng, bằng chính sợi tóc trong ảnh, nhưng sóng chạy ngay từ đỉnh đầu xuống, mỗi bên từ đường ngôi xuống, các lọn so le không đều nhau (lọn ra lọn vào), ngôi giữ gọn, không có tóc trôi lên mặt; Kiểu chia lọn đổi cách chia tóc thành lọn, Ra vào chỉnh các lọn lệch nhau ít hay nhiều (Đều: cả mái cùng nhịp, Mạnh: lọn ra vào rõ, lọn sâu lọn nông); Cỡ lọn chỉnh sóng nhỏ hay to (từ -50 đến 100: số âm là sóng siêu nhỏ, kiểu uốn hippie, càng âm càng nhỏ), kéo Xoăn mạnh hơn thì sóng sâu hơn. 0% là chân tóc, 100% là đuôi tóc. Mặt, cổ, áo, trang sức, tay đặt trên tóc và nền giữ nguyên; tóc xoăn tít chỉ duỗi mềm bớt. Cần AI nhận diện được khuôn mặt.</p>';
 host.insertBefore(box,host.querySelector(':scope > .hint'));
 for(const input of box.querySelectorAll('input[data-beauty]')){
  const key=input.dataset.beauty,value=input.closest('.row').querySelector('em');
  beautyControls.push({key,input,value,ready:'hair'});
  const move=v=>{mark();beautySetValue(key,v);};
  input.addEventListener('input',()=>move(clamp(Number(input.value)||0,lo(key),1)));
  input.addEventListener('dblclick',()=>move(DEF[key]));
 }
 const curl=box.querySelector('.ray-hair-curl input'),curlText=box.querySelector('.ray-hair-curl em');
 const setCurl=v=>{v=clamp(Number(v)||0,-1,1);if(Math.abs(v)<.005)v=0;BEAUTY.values.hairCurl=Math.max(0,v);BEAUTY.values.hairStraight=Math.max(0,-v);mark();beautyUI();queue();};
 curl.addEventListener('input',()=>setCurl(curl.value));curl.addEventListener('dblclick',()=>setCurl(0));
 const kinds=[...box.querySelectorAll('.ray-hair-kinds button')],waves=[...box.querySelectorAll('.ray-hair-waves button')],zones=[...box.querySelectorAll('.ray-hair-zones button')],
  hippy=box.querySelector('.ray-hair-hippy'),locks=[...box.querySelectorAll('.ray-hair-locks button')],steps=[...box.querySelectorAll('.ray-hair-steps button')];
 kinds.forEach((b,i)=>b.onclick=()=>{const k=KINDS[i][1];BEAUTY.values.hairCurlKind=k;if(amount(BEAUTY.values)<=.001){BEAUTY.values.hairCurl=.6;BEAUTY.values.hairStraight=0;}
  // hippy waves start at the top of the head: the whole length
  if(k===2){BEAUTY.values.hairFrom=0;BEAUTY.values.hairTo=1;}mark();beautyUI();queue();});
 waves.forEach((b,i)=>b.onclick=()=>{BEAUTY.values.hairWave=WAVES[i][1];if(amount(BEAUTY.values)<=.001){BEAUTY.values.hairCurl=.6;BEAUTY.values.hairStraight=0;}mark();beautyUI();queue();});
 zones.forEach((b,i)=>b.onclick=()=>{BEAUTY.values.hairFrom=ZONES[i][1];BEAUTY.values.hairTo=ZONES[i][2];mark();beautyUI();queue();});
 locks.forEach((b,i)=>b.onclick=()=>{BEAUTY.values.hairLockSeed=LOCKS[i][1];mark();beautyUI();queue();});
 steps.forEach((b,i)=>b.onclick=()=>{BEAUTY.values.hairLockStep=STEPS[i][1];mark();beautyUI();queue();});
 let zone1='Từ đỉnh';
 const ui=beautyUI;beautyUI=function(){
  fill();ui();const v=BEAUTY.values,a=amount(v),off=!beautySelectedReady().hair||BEAUTY.busy||!BEAUTY.people.length;
  curl.value=a;curlText.textContent=a>.001?'Xoăn '+Math.round(a*100):a<-.001?'Duỗi '+Math.round(-a*100):'0';curl.disabled=off;
  kinds.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',a>.001&&kindOf(v)===KINDS[i][1]);});
  waves.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',a>.001&&Math.abs(v.hairWave-WAVES[i][1])<.02);});
  zones.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',Math.abs(v.hairFrom-ZONES[i][1])<.02&&Math.abs(v.hairTo-ZONES[i][2])<.02);});
  // Sóng and Lọn to start by themselves at the chin; the other kinds, and a curl saved before v258, at the crown
  const first=a>=-.001&&kindOf(v)!==2&&(v.hairCurl2>0||a<=.001)?'Tự nhiên':'Từ đỉnh';if(first!==zone1){zone1=first;zones[0].textContent=first;}
  hippy.hidden=!(a>.001&&kindOf(v)===2);if(hippy.style)hippy.style.display=hippy.hidden?'none':'';
  locks.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',Math.round(Number(v.hairLockSeed)||0)===LOCKS[i][1]);});
  steps.forEach((b,i)=>{b.disabled=off;b.classList.toggle('on',Math.abs(v.hairLockStep-STEPS[i][1])<.02);});
  if(!BEAUTY.people.length)for(const input of box.querySelectorAll('input[data-beauty]'))input.disabled=true;
 };
 beautyUI();
})();
