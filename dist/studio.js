/* RAY PHOTO app shell. Photo processing remains in the supplied editor. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id),modulePromises=new Map(),viewIds={home:'homeView',darkroom:'darkroomView',booth:'boothView',album:'albumView'};
 let activeTool='film',albumFilter='all';
 let current='home',rolls=[],pendingPreset=null,returnSlot=null,toastTimer,selectedResult=null,resultURL=null,albumURLs=[];
 let savedFavorites=[];try{savedFavorites=JSON.parse(localStorage.getItem('bt-favorites')||'[]');}catch{}
 const favorites=new Set(Array.isArray(savedFavorites)?savedFavorites:[]);
 // Hộp thoại nằm trên mọi thứ của trang, nên khi có hộp đang mở thì dòng báo phải nằm trong hộp mới thấy được.
 function placeToast(){const room=[...document.querySelectorAll('dialog[open]')].pop()||document.body;if($('toast').parentNode!==room)room.append($('toast'));}
 document.addEventListener('close',e=>{if(e.target.contains?.($('toast')))placeToast();},true);
 function toast(message,error=false){clearTimeout(toastTimer);placeToast();if(!message){$('toast').hidden=true;return;}$('toast').textContent=message;$('toast').hidden=false;$('toast').classList.toggle('error',error);toastTimer=setTimeout(()=>$('toast').hidden=true,error?7000:3500);}
 function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(svg.namespaceURI,'use');use.setAttribute('href','#s-'+name);svg.append(use);return svg;}
 function moduleReady(kind){
  if(modulePromises.has(kind))return modulePromises.get(kind);
  const frame=$(kind==='darkroom'?'darkroomFrame':'boothFrame'),key=kind==='darkroom'?'BuongToiApp':'PhoCangBridge';
  const promise=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{modulePromises.delete(kind);reject(new Error('Chưa mở được khu chỉnh ảnh. Kiểm tra mạng rồi thử lại.'));},25000);frame.addEventListener('load',()=>{try{const api=frame.contentWindow[key];if(!api)throw new Error('Chưa khởi tạo được công cụ.');clearTimeout(timeout);$(kind==='darkroom'?'darkroomLoading':'boothLoading').hidden=true;resolve(api);}catch(e){clearTimeout(timeout);modulePromises.delete(kind);reject(e);}},{once:true});frame.src=frame.dataset.src;});modulePromises.set(kind,promise);return promise;
 }
 async function showView(name,{history=true}={}){
  if(current==='darkroom'&&name!=='darkroom'&&$('darkroomFrame').contentWindow?.RayVideoEditor?.exporting){toast('Video đang được xuất. Chờ hoàn tất hoặc bấm Dừng xuất trong trình chỉnh video.');return;}
  if(!viewIds[name])name='home';if(current==='booth'&&name!=='booth')$('boothFrame').contentWindow?.PhoCangBridge?.deactivate();if(current==='darkroom'&&name!=='darkroom'){$('darkroomFrame').contentWindow?.RayVideoEditor?.pause();await $('darkroomFrame').contentWindow?.BuongToiApp?.flushDraft?.();}
  current=name;document.body.dataset.view=name;for(const [key,id]of Object.entries(viewIds))$(id).hidden=key!==name;
  document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===name);if(b.dataset.view===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  if(history&&location.hash!=='#'+name)window.history.replaceState(null,'','#'+name);window.scrollTo({top:0});
  try{if(name==='darkroom'||name==='booth')await moduleReady(name);if(name==='album')await renderAlbum();}catch(e){toast(e.message,true);}
  window.BuongToiNative?.tap?.();
 }
 async function loadFile(file,slot=null,{rememberSource=true,resetColor=false}={}){
  if(!file)return;returnSlot=slot;await showView('darkroom');try{const api=await moduleReady('darkroom');await api.loadFile(file,{resetColor});if(rememberSource&&slot===null)await remember({blob:file,name:file.name},'upload');if(pendingPreset){api.selectPreset(pendingPreset);pendingPreset=null;}$('toBooth').disabled=$('saveCreative').disabled=$('saveDarkroom').disabled=false;syncBoothAction(slot);const wanted=activeTool;api.showTools(wanted);const video=$('darkroomFrame').contentWindow?.RayVideoEditor?.active;toast(video?'Video đã mở. Chọn màu phim, kéo thời gian hoặc chọn đoạn để xuất.':'');}catch(e){toast(e.message,true);}
 }
 const toolCopy={hair:['Nhuộm tóc.','AI nhận diện tóc rồi đổi màu, nối dài, uốn xoăn hoặc duỗi và làm phồng.'],rescue:['AI Cứu sáng · Cứu cháy.','Ảnh tối thì AI làm sáng người và cảnh; chỗ cháy sáng thì kéo lại chi tiết.'],region:['Chỉnh trong / ngoài vùng.','Kéo vòng trên ảnh, rồi chỉnh riêng bên trong hoặc bên ngoài.'],remove:['Xóa người, giữ khoảnh khắc.','Tô chọn vùng cần xóa, vá nền rồi ghép người mới vào ảnh.'],people:['Thêm một người vào kỷ niệm.','Ghép ảnh người, kéo vị trí, chỉnh kích thước và sửa mép nền.'],background:['Đổi phông, giữ khoảnh khắc.','Xóa nền ảnh người, sửa bằng bút rồi thay màu hoặc ảnh nền mới.'],text:['Viết lên bức ảnh.','Thêm chữ tiếng Việt, đổi kiểu và kéo đến vị trí bạn thích.'],film:['Chỉnh màu phim.','Chọn bộ lọc, chỉnh ánh sáng và thêm chất phim.'],blur:['Blur.','Xóa phông theo người, vòng nét, dải nét, mờ chuyển động hoặc mờ ảo.'],shake:['Chữa rung, làm nét.','Ảnh run tay, mờ nét hoặc người bị nhòe thì AI làm nét lại, chạy ngay trên máy.'],adjust:['Điều chỉnh ảnh.','Ánh sáng, hạt phim, khung và dấu ngày.'],sun:['Nắng.','Đặt nguồn sáng, chỉnh góc, độ lan và vùng nhận nắng.'],beauty:['Trang điểm · Makeup.','Chỉnh da, son môi, má hồng, chân mày và màu tóc.'],body:['Chỉnh dáng theo vùng.','Chọn vùng cần chỉnh, điều chỉnh mức độ rồi xem kết quả.'],all:['Công cụ chỉnh ảnh.','Màu phim, trang điểm và chỉnh dáng trong cùng một nơi.']};
 // v190 · bản Gọn màu: Makeup chỉ giữ chi tiết gương mặt, Nhuộm tóc là công cụ riêng, không có Chỉnh dáng.
 if(window.RAY_FILTER_SET==='curated'){toolCopy.beauty=['Trang điểm · Makeup.','AI tự make, look và từng chi tiết gương mặt: da, nền, mắt, mày, má hồng, môi.'];toolCopy.hair=['Nhuộm tóc.','AI nhận diện tóc rồi đổi màu, nối dài, uốn xoăn hoặc duỗi và làm phồng.'];toolCopy.all=['Công cụ chỉnh ảnh.','Màu phim, trang điểm và nhuộm tóc trong cùng một nơi.'];delete toolCopy.body;};
 function syncBoothAction(slot=null){const b=$('toBooth'),label=document.createElement('span');label.textContent=slot===null?'Photobooth':`Trả ô ${slot+1}`;b.replaceChildren(icon('camera'),label);b.title=slot===null?'Đưa vào photobooth':`Trả về ô ${slot+1}`;b.setAttribute('aria-label',b.title);}
 function syncToolTitle(tool){activeTool=toolCopy[tool]?tool:'film';$('editorTitle').textContent=toolCopy[activeTool][0];$('editorDescription').textContent=toolCopy[activeTool][1];}
 async function openTool(tool){try{if(tool!=='film')pendingPreset=null;syncToolTitle(tool);await showView('darkroom');const api=await moduleReady('darkroom');api.showTools(tool);activeTool=tool in toolCopy?tool:'film';if(!api.hasImage()){if(tool==='rescue')toast('Mở một ảnh để AI cứu sáng, cứu cháy.');if(tool==='region')toast('Mở một ảnh rồi khoanh vùng cần chỉnh.');}}catch(e){toast(e.message,true);}}
 function pick(){const input=$('studioFile');input.value='';input.click();}
 function renderFilmCards(){
  // Bản Gọn màu (v177): các màu mang mã 'gon-…', nên tìm cả mã đó rồi lấp đủ 6 thẻ bằng các màu đầu danh sách;
  // trước đây mục Kho màu của bản Gọn màu để trống.
  const ids=['trongveo','ngocdiep','trongxanh','tanhoc','portra400','gold200'],chosen=ids.map(id=>rolls.find(r=>r.id===id)||rolls.find(r=>r.id==='gon-'+id)).filter(Boolean);
  for(const r of rolls){if(chosen.length>=ids.length)break;if(r.id!=='goc'&&!chosen.includes(r))chosen.push(r);}$('filmCards').replaceChildren();
  chosen.forEach(r=>{const card=document.createElement('article');card.className='film-card';const pick=document.createElement('button');pick.className='film-pick';pick.title=r.description||r.name;const art=document.createElement('span');art.className='film-art';art.style.setProperty('--swatch',r.dot);const sample=new Image();sample.src='assets/looks/'+r.id+'.webp';sample.alt='';sample.loading='lazy';sample.decoding='async';sample.onerror=()=>sample.remove();art.append(sample);const name=document.createElement('span');name.className='film-name';name.textContent=r.name;pick.append(art,name);pick.onclick=async()=>{pendingPreset=r.id;await showView('darkroom');const api=await moduleReady('darkroom');syncToolTitle('film');api.selectPreset(r.id);toast(api.hasImage()?'Đã chọn màu '+r.name:'Đã chọn màu '+r.name+'. Mở ảnh để bắt đầu.');};
   const favorite=document.createElement('button');favorite.className='favorite';favorite.classList.toggle('active',favorites.has(r.id));favorite.setAttribute('aria-label','Yêu thích '+r.name);favorite.setAttribute('aria-pressed',String(favorites.has(r.id)));favorite.append(icon('star'));favorite.onclick=()=>{favorites.has(r.id)?favorites.delete(r.id):favorites.add(r.id);favorite.classList.toggle('active',favorites.has(r.id));favorite.setAttribute('aria-pressed',String(favorites.has(r.id)));try{localStorage.setItem('bt-favorites',JSON.stringify([...favorites]));}catch{};};card.append(pick,favorite);$('filmCards').append(card);});
 }
 const album=RayAlbumStore.create(indexedDB);
 const transaction=(mode,action,storeName='exports')=>album.request(mode,action,storeName);
 let albumPage=1,albumRenderVersion=0;const albumMore=document.createElement('button');albumMore.type='button';albumMore.className='button outline';albumMore.textContent='Xem thêm ảnh và nháp';albumMore.hidden=true;albumMore.onclick=()=>{albumPage++;void renderAlbum();};$('albumGrid').after(albumMore);
 async function saveDraft(record){await transaction('readwrite',store=>store.put(record),'drafts');if(current==='album')await renderAlbum();}
 async function openDraft(record){try{pendingPreset=null;returnSlot=null;syncToolTitle(record.state.tool||'film');await showView('darkroom');const api=await moduleReady('darkroom');await api.loadFile(record.sourceFile,{draftId:record.id,draftCreated:record.created,restoring:true});await api.restoreDraft(record.state,record.id);$('toBooth').disabled=$('saveCreative').disabled=$('saveDarkroom').disabled=false;syncBoothAction();toast('Đã mở bản nháp cùng lịch sử chỉnh ảnh.');}catch(e){toast(e.message||'Chưa mở được bản nháp.',true);}}
 async function makePoster(blob){
  const video=blob.type.startsWith('video/'),url=URL.createObjectURL(blob);let media;
  try{
   media=video?document.createElement('video'):new Image();
   const ready=await new Promise(resolve=>{let done=false;const finish=value=>{if(done)return;done=true;clearTimeout(timer);resolve(value);};const timer=setTimeout(()=>finish(false),video?8000:6000);media.onerror=()=>finish(false);if(video){media.muted=true;media.playsInline=true;media.preload='auto';media.onloadeddata=()=>finish(true);}else media.onload=()=>finish(true);media.src=url;if(video)media.load();});
   if(!ready)return null;
   const w=video?media.videoWidth:media.naturalWidth,h=video?media.videoHeight:media.naturalHeight;if(!w||!h)return null;
   const c=document.createElement('canvas'),scale=Math.min(1,600/Math.max(w,h));c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));c.getContext('2d').drawImage(media,0,0,c.width,c.height);const poster=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.78));c.width=c.height=1;return poster;
  }catch{return null;}finally{if(video&&media){media.pause();media.removeAttribute('src');media.load();}URL.revokeObjectURL(url);}
 }
 const recorded=new WeakSet();
 async function remember(file,origin='darkroom',poster=null){
  if(!file?.blob||recorded.has(file.blob))return;recorded.add(file.blob);
  try{const rec={id:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2),name:file.name||'ray-photo-'+Date.now()+'.jpg',blob:file.blob,mime:file.blob.type,created:Date.now(),updated:Date.now(),origin,draftId:file.draftId||null,width:file.width,height:file.height,...(file.editKey?{editKey:await RayAlbumStore.fingerprint(file.editKey)}:{}),poster:poster||await makePoster(file.blob)};const saved=await album.saveExport(rec);if(current==='album')await renderAlbum();return saved;}
  catch(e){recorded.delete(file.blob);toast(e.message||'Chưa lưu được vào kho ảnh. Hãy tải tệp về máy.',true);return false;}
 }
 function originLabel(rec){return rec.origin==='draft'?((rec.advancedDraft||rec.premiumDraft)?'Nháp nâng cao · ':rec.variant==='basic'?'Nháp cơ bản · ':'Bản nháp · ')+(rec.steps||0)+' bước':rec.origin==='upload'?(rec.mime.startsWith('video/')?'Video tải lên':'Ảnh tải lên'):rec.origin==='photobooth'?'Photobooth':'Đã chỉnh';}
 async function renderAlbum(){
  const version=++albumRenderVersion;try{
   const lists=await Promise.all([album.list('exports'),album.list('drafts')]);if(version!==albumRenderVersion)return;const all=lists.flat().sort((a,b)=>(b.updated||b.created)-(a.updated||a.created)),query=$('albumSearch').value.trim().toLocaleLowerCase('vi');
   const items=all.filter(rec=>(albumFilter==='all'||albumFilter==='upload'&&rec.origin==='upload'||albumFilter==='edited'&&!['upload','draft'].includes(rec.origin)||albumFilter==='draft'&&rec.origin==='draft'||albumFilter==='video'&&rec.mime.startsWith('video/'))&&(!query||rec.name.toLocaleLowerCase('vi').includes(query)));
   albumURLs.forEach(URL.revokeObjectURL);albumURLs=[];$('albumCount').textContent=all.length+' tệp';$('albumEmpty').hidden=all.length>0;$('albumNoMatches').hidden=all.length===0||items.length>0;$('albumGrid').replaceChildren();
   for(const rec of items.slice(0,albumPage*24)){
    const card=document.createElement('article');card.className='album-card'+(rec.origin==='draft'?' draft-card':'');const open=document.createElement('button');open.className='album-open';const poster=rec.poster;let picture;
    if(poster){picture=document.createElement('img');picture.src=URL.createObjectURL(poster);albumURLs.push(picture.src);picture.alt=rec.name;picture.className='album-thumb';}else{picture=document.createElement('div');picture.className='album-thumb album-video-placeholder';picture.textContent=rec.mime.startsWith('video/')?'▶':'▧';}
    const title=document.createElement('h3');title.textContent=rec.name;const date=document.createElement('small');date.textContent=new Date(rec.updated||rec.created).toLocaleDateString('vi-VN')+' · '+(rec.origin==='draft'?'CHỈNH TIẾP ↗':rec.mime.startsWith('video/')?'VIDEO':'ẢNH');const badge=document.createElement('span');badge.className='album-origin';badge.textContent=originLabel(rec);open.append(picture,badge,title,date);open.onclick=async()=>{open.disabled=true;try{const full=await album.get(rec.origin==='draft'?'drafts':'exports',rec.id);if(!full)throw new Error('Tệp này không còn trong kho.');if(rec.origin==='draft')await openDraft(full);else openResult(full);}catch(error){toast(error.message,true);}finally{open.disabled=false;}};
    const del=document.createElement('button');del.className='delete-item';del.textContent='×';del.setAttribute('aria-label','Xóa '+rec.name+' khỏi kho ảnh');del.onclick=async()=>{if(confirm('Xóa tệp này khỏi kho ảnh trên thiết bị?')){await transaction('readwrite',store=>store.delete(rec.id),rec.origin==='draft'?'drafts':'exports');await renderAlbum();}};card.append(open,del);$('albumGrid').append(card);
   }albumMore.hidden=items.length<=albumPage*24;
  }catch(e){toast(e.message||'Chưa mở được kho ảnh.',true);}
 }
 // v219: bấm Lưu là thấy ngay ảnh đang xem cùng thanh tiến trình; dựng xong thì ảnh thật thay vào. Cất vào kho ảnh chạy sau.
 async function openSaving(){
  const w=$('darkroomFrame').contentWindow,shown=w?.document.getElementById('view'),video=w?.RayVideoEditor?.active;if(video||!shown?.width)return;
  const c=document.createElement('canvas'),k=Math.min(1,900/Math.max(shown.width,shown.height));c.width=Math.round(shown.width*k);c.height=Math.round(shown.height*k);c.getContext('2d').drawImage(shown,0,0,c.width,c.height);
  selectedResult=null;$('resultMedia').replaceChildren(c);$('resultTitle').textContent='Đang lưu ảnh';resultSay('Đang dựng ảnh đủ cỡ từ ảnh gốc…');$('resultDialog').classList.add('saving');for(const id of ['saveResult','shareResult','editResult','boothResult','recipeResult','resultAiLabel'])$(id).disabled=true;
  if(!$('resultDialog').open)$('resultDialog').showModal();await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
 }
 const IPHONE=/iP(hone|ad|od)/.test(navigator.userAgent)||navigator.userAgent.includes('Mac')&&'ontouchend'in document;
 function resultSay(text,error=false){$('resultStatus').textContent=text;$('resultStatus').classList.toggle('error',error);}
 function closeSaving(){const d=$('resultDialog');if(!d.classList.contains('saving'))return;settle();d.close();}
 function settle(){$('resultDialog').classList.remove('saving');$('resultSkip').hidden=true;for(const id of ['saveResult','shareResult','editResult','boothResult','recipeResult','resultAiLabel'])$(id).disabled=false;}
 // `edited`: ảnh vừa dựng từ trình chỉnh ảnh, nên công thức đang mở đúng là của ảnh này.
 function openResult(file,{edited=false}={}){
  settle();$('saveResult').textContent='Lưu vào máy';$('recipeResult').hidden=!edited||file.blob.type.startsWith('video/');selectedResult=file;if(resultURL)URL.revokeObjectURL(resultURL);resultURL=URL.createObjectURL(file.blob);const video=file.blob.type.startsWith('video/'),media=document.createElement(video?'video':'img');media.src=resultURL;
  if(video){media.controls=true;media.playsInline=true;}else media.alt=file.origin==='upload'?'Ảnh của bạn':'Ảnh đã chỉnh';
  $('resultMedia').replaceChildren(media);$('resultTitle').textContent=file.origin==='upload'?(video?'Video của bạn':'Ảnh của bạn'):video?'Video đã sẵn sàng':'Ảnh đã sẵn sàng';$('editResult').hidden=false;$('editResult').textContent=file.origin==='upload'?(video?'Chỉnh video này':'Chỉnh ảnh này'):'Chỉnh tiếp';resultSay((video?(/mp4/i.test(file.blob.type)?'MP4 · ':'WebM · '):'')+(file.width&&file.height?file.width+' × '+file.height+' px · ':'')+(file.late?.length?'AI chưa tìm xong nên ảnh này chưa có: '+file.late.join(', ')+'. ':'')+(file.fallback||file.limited?'Đã giảm kích thước để phù hợp bộ nhớ. ':'')+(file.basicCopy?'Bản cơ bản riêng · nháp nâng cao gốc vẫn được giữ. ':'')+(file.origin==='upload'?'Đang ở trong Kho ảnh.':IPHONE&&!video&&!window.BuongToiNative?.isNative?'Bấm Lưu vào máy rồi chọn “Lưu hình ảnh”. Không thấy thì nhấn giữ vào ảnh, chọn “Lưu vào Ảnh”.':'Đã cất trong Kho ảnh. Bấm Lưu vào máy để đưa vào thư viện Ảnh.'));if(!$('resultDialog').open)$('resultDialog').showModal();void showAi(file,edited&&!video);
 }
 // v246: khâu nào có AI thì ghi rõ ngay dưới ảnh, đọc từ chính tệp vừa lưu. Bật nhãn: dựng lại ảnh từ bản gốc, không nén chồng.
 async function showAi(file,canLabel){
  const box=$('resultAi'),Mark=window.RayAiMark;box.hidden=true;const mark=await Mark?.read(file.blob);if(!mark||selectedResult!==file)return;
  const list=$('resultAiTools');list.replaceChildren(...(mark.tools.length?Mark.names(mark.tools):['ảnh mở vào']).map(name=>{const i=document.createElement('i');i.textContent=name;return i;}));
  $('resultAiSwitch').hidden=!canLabel;$('resultAiLabel').checked=Mark.labelled();box.hidden=false;
 }
 async function importToAlbum(files){
  const valid=[...files].filter(file=>file.type.startsWith('image/')||file.type.startsWith('video/'));if(!valid.length){toast('Hãy chọn ảnh hoặc video từ máy.',true);return;}
  const button=$('albumImport'),label=button.innerHTML;button.disabled=true;albumFilter='all';$('albumSearch').value='';document.querySelectorAll('[data-album-filter]').forEach(b=>{b.classList.toggle('active',b.dataset.albumFilter==='all');b.setAttribute('aria-pressed',String(b.dataset.albumFilter==='all'));});let saved=0;
  try{for(const file of valid){button.textContent='Đang lưu '+(saved+1)+' / '+valid.length+'…';if(await remember({blob:file,name:file.name},'upload'))saved++;}await renderAlbum();toast('Đã thêm '+saved+' tệp vào kho ảnh của bạn.');}catch(e){toast(e.message||'Chưa thêm được ảnh.',true);}finally{button.innerHTML=label;button.disabled=false;}
 }
 function download(file){const a=document.createElement('a');a.href=URL.createObjectURL(file.blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);}
 // Bản app: ảnh vào thẳng thư viện Ảnh. Hộp kết quả che mất chữ báo của trang, nên trạng thái ghi ngay trong hộp và nút khóa lại để không lưu trùng.
 async function saveToPhone(file){
  const inBox=()=>selectedResult===file&&$('resultDialog').open,button=$('saveResult');if(inBox()){button.disabled=true;button.textContent='Đang lưu vào máy…';}
  try{await window.BuongToiNative.saveFile(file);}catch(error){if(inBox()){button.disabled=false;button.textContent='Lưu vào máy';$('resultStatus').textContent=error.message||'Chưa lưu được. Thử Chia sẻ hoặc tải lại.';}throw error;}
  if(inBox()){button.textContent='Đã lưu vào máy ✓';$('resultStatus').textContent=(file.width&&file.height?file.width+' × '+file.height+' px · ':'')+'Đã lưu vào thư viện Ảnh của máy.';}else toast('Đã lưu vào thư viện Ảnh của máy.');
 }
 async function saveFile(file){if(window.BuongToiNative?.isNative)return saveToPhone(file);return handOver(file);}
 // v249: bảng chia sẻ bị từ chối, hoặc trình duyệt trong Zalo/Facebook không có bảng này, thì phải nói cách lưu khác, không được im lặng.
 async function handOver(file){
  const f=new File([file.blob],file.name,{type:file.blob.type});let sheet=false;try{sheet=!!navigator.canShare?.({files:[f]});}catch{}
  if(sheet)try{return await navigator.share({files:[f],title:'RAY PHOTO'});}catch(error){if(error?.name==='AbortError')throw error;}
  if(!IPHONE)return download(file);
  if(file.blob.type.startsWith('video/')){download(file);throw new Error('iPhone chưa cho lưu thẳng video ở đây. Mở RAY bằng Safari rồi lưu lại nhé; video vẫn còn trong Kho ảnh.');}
  throw new Error('iPhone chưa cho lưu thẳng ở đây. Nhấn giữ vào ảnh rồi chọn “Lưu vào Ảnh”, hoặc mở RAY bằng Safari.');
 }
 async function shareFile(file){const f=new File([file.blob],file.name,{type:file.blob.type});if(window.BuongToiNative?.isNative)return window.BuongToiNative.shareFiles([f]);return handOver(file);}
 window.BuongToiHost={
  toast,loadFile,showView,openResult,saveFile,saveDraft,onToolChanged:syncToolTitle,
  onMediaChanged(kind){const video=kind==='video';$('saveDarkroom').querySelector('span').textContent=video?'Lưu video':'Lưu ảnh';const label=video?'Thay ảnh / video':'Thay ảnh';$('editorPick').querySelector('span').textContent=label;$('editorPick').setAttribute('aria-label',label);$('editorFile').setAttribute('aria-label',label);if(video)syncToolTitle('film');},
  onImageLoaded(){ $('toBooth').disabled=$('saveCreative').disabled=$('saveDarkroom').disabled=false;const control=$('editorPick');control.querySelector('span').textContent='Thay ảnh';control.title='Thay ảnh';control.setAttribute('aria-label','Thay ảnh');$('editorFile').setAttribute('aria-label','Thay ảnh'); },
  onExport(file){void remember(file,file.origin||'darkroom');},
  onExportStep(text,waiting){if(!$('resultDialog').classList.contains('saving'))return;resultSay(text);$('resultSkip').hidden=!waiting;},
  async onBoothOutputs(files){const posterFile=files.find(f=>f.blob.type.startsWith('image/')),poster=posterFile?await makePoster(posterFile.blob):null;for(const file of files)await remember(file,'photobooth',file.blob.type.startsWith('video/')?poster:null);},
  async openBoothPhoto(file,slot){await loadFile(file,slot);},
 };
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>showView(b.dataset.view));document.querySelectorAll('[data-open-tool]').forEach(b=>b.onclick=()=>openTool(b.dataset.openTool));document.querySelectorAll('[data-open-booth]').forEach(b=>b.onclick=()=>showView('booth'));document.querySelectorAll('[data-return-home]').forEach(b=>b.onclick=()=>showView('home'));
 $('pickPhoto').onclick=$('startEditing').onclick=pick;
 const pickImage=input=>async()=>{const file=input.files[0];try{if(file)await loadFile(file);}finally{input.value='';}};
 $('studioFile').onchange=pickImage($('studioFile'));$('editorFile').onchange=pickImage($('editorFile'));
 $('homeRecipes').onclick=async()=>{await openTool('film');(await moduleReady('darkroom')).showMyPresets();};
 $('saveCreative').onclick=async()=>{const b=$('saveCreative');b.disabled=true;try{const api=await moduleReady('darkroom');if(!api.saveCreative)throw new Error('Công cụ lưu công thức đang cập nhật. Tải lại trang rồi thử nhé.');await api.saveCreative();}catch(e){toast(e.message,true);}finally{b.disabled=false;}};
 $('recipeResult').onclick=()=>{$('resultDialog').close();$('saveCreative').click();};
 $('allPresets').onclick=async()=>{await openTool('film');(await moduleReady('darkroom')).focusPresets();};$('boothHelp').onclick=()=>$('boothFrame').contentWindow?.document.getElementById('importPhotos')?.click();
 async function makeFile(){const api=await moduleReady('darkroom'),preview=$('darkroomFrame').contentWindow?.RayPreview,rested=preview?.pause?.({refineOnResume:false}),make=async()=>{await openSaving();return api.exportFile();};let file;try{file=await(preview?.still?preview.still(make):make());}finally{rested?.();preview?.catchUp?.();}openResult(file,{edited:true});void remember(file).then(kept=>{if(kept===false&&selectedResult===file)resultSay('Chưa cất được vào Kho ảnh, nhưng vẫn lưu vào máy được.',true);});return file;}
 $('resultSkip').onclick=()=>{$('resultSkip').hidden=true;$('darkroomFrame').contentWindow?.RayQualityExport?.skipWait?.();};
 $('resultAiLabel').onchange=async()=>{window.RayAiMark.setLabelled($('resultAiLabel').checked);try{await makeFile();}catch(e){closeSaving();toast(e.message,true);}};
 $('saveDarkroom').onclick=async()=>{const b=$('saveDarkroom');b.disabled=true;try{const file=await makeFile();if(window.BuongToiNative?.isNative)await saveFile(file);}catch(e){closeSaving();toast(e.message,true);}finally{b.disabled=false;}};
 $('toBooth').onclick=async()=>{const b=$('toBooth');b.disabled=true;try{const file=await(await moduleReady('darkroom')).exportFile();await remember(file);await showView('booth');const booth=await moduleReady('booth'),edited=new File([file.blob],file.name,{type:file.blob.type}),video=file.blob.type.startsWith('video/');if(video)await booth.importFiles([edited]);else await booth.importEditedPhoto(edited,returnSlot);returnSlot=null;syncBoothAction();toast((video?'Video':'Ảnh')+' từ RAY PHOTO đã vào khung photobooth.');}catch(e){toast(e.message,true);}finally{b.disabled=false;}};
 $('albumImport').onclick=$('albumImportEmpty').onclick=()=>{const input=$('albumFile');input.value='';input.click();};
 $('albumFile').onchange=()=>importToAlbum($('albumFile').files);
 document.querySelectorAll('[data-album-filter]').forEach(button=>button.onclick=()=>{albumFilter=button.dataset.albumFilter;albumPage=1;document.querySelectorAll('[data-album-filter]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});void renderAlbum();});
 $('albumSearch').oninput=()=>{albumPage=1;void renderAlbum();};
 $('editResult').onclick=async()=>{const rec=selectedResult;if(!rec)return;$('resultMedia').querySelector('video')?.pause();$('resultDialog').close();if(rec.draftId){const draft=await transaction('readonly',store=>store.get(rec.draftId),'drafts');if(draft){await openDraft(draft);return;}}await loadFile(new File([rec.blob],rec.name,{type:rec.blob.type}),null,{rememberSource:false,resetColor:true});};
 $('boothResult').onclick=async()=>{const rec=selectedResult;if(!rec)return;const button=$('boothResult');button.disabled=true;try{$('resultMedia').querySelector('video')?.pause();$('resultDialog').close();await showView('booth');await(await moduleReady('booth')).importFiles([new File([rec.blob],rec.name,{type:rec.blob.type})]);toast('Đã đưa tệp từ kho ảnh vào photobooth.');}catch(e){toast(e.message||'Chưa đưa được tệp vào khung.',true);}finally{button.disabled=false;}};
 $('aboutButton').onclick=()=>$('aboutDialog').showModal();document.querySelectorAll('[data-about]').forEach(b=>b.onclick=()=>$('aboutDialog').showModal());document.querySelectorAll('[data-close-dialog]').forEach(b=>b.onclick=()=>{const d=$(b.dataset.closeDialog);d.querySelector('video')?.pause();d.close();});$('resultDialog').addEventListener('cancel',e=>{if(e.target.classList.contains('saving'))e.preventDefault();});$('resultDialog').addEventListener('close',()=>$('resultMedia').querySelector('video')?.pause());
 $('saveResult').onclick=async()=>{try{if(selectedResult)await saveFile(selectedResult);}catch(e){if(e.name!=='AbortError')resultSay(e.message||'Chưa lưu được. Thử Chia sẻ hoặc tải lại.',true);}};$('shareResult').onclick=async()=>{try{if(selectedResult)await shareFile(selectedResult);}catch(e){if(e.name!=='AbortError')resultSay(e.message||'Chưa chia sẻ được. Thử lại nhé.',true);}};
 let installPrompt;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('installButton').hidden=false;});$('installButton').onclick=async()=>{await installPrompt?.prompt();installPrompt=null;$('installButton').hidden=true;};
 fetch(window.RAY_FILTER_SET==='curated'?'presets-gon-mau.json':'presets.json').then(r=>r.json()).then(data=>{rolls=data;$('presetCount').textContent=data.filter(r=>r.id!=='goc').length+' màu';renderFilmCards();}).catch(()=>toast('Chưa mở được danh sách cuộn phim.',true));
 document.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault();});
 document.addEventListener('drop',async e=>{const files=[...(e.dataTransfer?.files||[])].filter(f=>/^(image|video)\//.test(f.type)||/\.(mp4|mov|m4v|webm)$/i.test(f.name));if(!files.length)return;e.preventDefault();if(current==='booth'){await(await moduleReady('booth')).importFiles(files);}else await loadFile(files[0]);});
 const build=document.querySelector('meta[name="ray-build"]')?.content||'',buildLabel=window.RayAppUpdate?.label(build);if(buildLabel)for(const id of ['appVersion','homeVersion'])if($(id))$(id).textContent='RAY PHOTO · '+buildLabel;
 if('serviceWorker'in navigator&&!window.BuongToiNative?.isNative){
  navigator.serviceWorker.register('sw.js').catch(()=>{});
  // Tự cập nhật: có bản mới thì tự tải lại khi an toàn, đang chỉnh ảnh thì hỏi bằng nút Cập nhật (giữ nháp).
  window.RayAppUpdate?.start({sw:navigator.serviceWorker,build,view:()=>current,beforeReload:async()=>{const w=$('darkroomFrame').contentWindow;if(w?.RayVideoEditor?.exporting){toast('Video đang được xuất. Cập nhật sau khi xuất xong nhé.');return false;}await w?.BuongToiApp?.flushDraft?.();}});
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)$('boothFrame').contentWindow?.PhoCangBridge?.deactivate();});window.addEventListener('hashchange',()=>showView(location.hash.slice(1),{history:false}));showView(location.hash.slice(1)||'home',{history:false});
})();
