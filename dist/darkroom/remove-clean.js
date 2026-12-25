/* v238 — Chạm là xóa: người phía sau tự sáng lên; chạm, khoanh hoặc tô là mất luôn, không cần bấm ✓.
   Nhận diện, giữ chủ thể và vẽ nền vẫn là của remove-editor.js; tệp này chỉ lo phần chạm, hàng đợi và hiển thị. */
(() => {
 'use strict';
 const remove=window.RayRemove,port=remove?.clean;if(!port||port.fileOnly)return;
 const core=RayRemoveCore,select=RayRemoveSelection,{hooks,group}=port,app=document.querySelector('.film-workspace'),wrap=document.getElementById('canvasWrap');
 const BRUSH=30,make=()=>document.createElement('canvas'),quick=()=>window.RayInpaint?.quick,light=()=>document.body.dataset.lightPreview==='true';
 let cast=null,scanning=null,scanToken=0,scanTimer=0,jobs=[],pumping=false,armed=null,talk='',note='',noteTimer=0,shown=false,warmTimer=0,fine=false,glowKey='',workKey='';
 try{fine=localStorage.getItem('ray-remove-fine')==='1';}catch{}

 const panel=document.createElement('section');panel.id='cleanPanel';panel.className='clean-panel';
 panel.innerHTML='<div class="seg" id="removeWays" role="group" aria-label="Cách xóa người và vật"><button type="button" data-way="tap">Chạm là xóa</button><button type="button" data-way="manual">Tự chọn vùng</button></div><div id="cleanBody"><p class="clean-status" id="cleanStatus" role="status"></p><div class="compose-actions"><button type="button" class="bbtn btn-amber" id="cleanAll" hidden></button><button type="button" class="bbtn" id="cleanAgain" hidden>Vẽ lại chỗ vừa xóa</button><button type="button" class="bbtn" id="cleanReset" hidden>Đặt lại</button></div><div class="clean-speed"><span id="cleanSpeedName">Vẽ nền</span><div class="seg" id="cleanSpeed" role="group" aria-labelledby="cleanSpeedName"><button type="button" data-speed="fast">Nhanh</button><button type="button" data-speed="fine">Kỹ, lâu hơn</button></div></div><p class="hint">'+(window.RAY_STORE_APP===true?'Chạm vào người hoặc vật, khoanh một vòng quanh nó, hoặc tô lên nó. Người chính được giữ nguyên. Ảnh xử lý trên máy, không gửi đi.':'Chạm vào người hoặc vật, khoanh một vòng quanh nó, hoặc tô lên nó. Người chính được giữ nguyên. Lần xóa đầu tiên cần tải phần vẽ nền khoảng 75 MB; ảnh xử lý trên máy, không gửi đi.')+'</p></div>';
 group.prepend(panel);const $=id=>document.getElementById(id);
 const layer=()=>{const box=document.createElement('div'),still=make(),sweep=make();sweep.className='clean-sweep';box.className='clean-glow';box.hidden=true;box.append(still,sweep);return{box,still,sweep};};
 const surface=document.createElement('div');surface.id='cleanSurface';surface.className='remove-surface clean-surface';surface.hidden=true;
 const glow=layer(),working=layer(),trail=make(),pill=document.createElement('div');working.box.classList.add('is-working');trail.className='clean-trail';pill.className='clean-pill';pill.hidden=true;pill.setAttribute('aria-hidden','true');
 surface.append(glow.box,working.box,trail,pill);wrap.append(surface);
 hooks.on=true;

 const inTool=()=>!!source&&document.body.dataset.editorTool==='remove'&&!app.classList.contains('is-result-preview'),active=()=>hooks.on&&inTool();
 const whole=()=>port.contextFor('auto')||port.contextFor('source');
 const live=()=>{const c=cast;if(!c||c.source!==source)return null;const context=port.contextFor(c.key);return context?.signature===c.signature?c:null;};
 function gone(c){const patches=port.patchesOf(c.key),key=patches.map(p=>p.id).join(',');if(c.goneKey!==key){c.goneKey=key;c.gone=new Set();const plane=patches.length?core.footprint(patches,c.width,c.height,make):null;if(plane)for(const p of c.list){let all=0,off=0;for(let i=0;i<plane.length;i++)if(p.mask.data[i]>=128){all++;if(plane[i])off++;}if(off>=all*.6)c.gone.add(p.id);}}return c.gone;}
 const here=c=>{const off=gone(c);return c.list.filter(p=>!off.has(p.id));};
 const taken=()=>new Set(jobs.flatMap(j=>j.ids||[]));
 const groupsLeft=c=>{const off=gone(c),busy=taken();return c.groups.map(g=>g.filter(id=>!off.has(id)&&!busy.has(id))).filter(g=>g.length);};

 // Finding who is in the picture. It runs beside everything else and is dropped when the tool is left.
 function scan(){
  const context=whole();if(!context)return null;const raw=source,token=++scanToken,options=window.RayCompose?.removalOptions?.();
  if(options&&!options.some(o=>o.key===context.key)){cast={source:raw,key:context.key,signature:context.signature,list:[],main:new Set(),groups:[],width:2,height:2};return null;}
  const shot=port.snapshot(context),run=(async()=>{
   try{
    const found=await RayRemoveAI.people(shot,()=>{},{wide:true});if(token!==scanToken||source!==raw)return;
    const list=select.listPeople(found.map(m=>({...m,id:port.uid()})),{minArea:.0006}),split=select.splitCast(list);
    cast={source:raw,key:context.key,signature:context.signature,list,main:new Set(split.main),alone:split.alone,groups:split.alone?split.back.map(id=>[id]):select.clusters(list,split.back,.004),width:shot.width,height:shot.height};
   }catch(error){if(token===scanToken&&source===raw){cast={source:raw,key:context.key,signature:context.signature,list:[],main:new Set(),groups:[],width:shot.width,height:shot.height,failed:true};console.warn('People search failed',error);}}
   finally{shot.width=shot.height=0;if(token===scanToken){scanning=null;refresh();warmSoon();}}
  })();
  scanning=run;refresh();return run;
 }
 function dropScan(){clearTimeout(scanTimer);scanTimer=0;if(scanning){scanToken++;scanning=null;window.RayRemoveAI?.cancel();}}
 const canScan=()=>typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined';
 // The drawing model is made ready ahead only when it is on the device already, and never on phones short of memory.
 function warmSoon(){clearTimeout(warmTimer);const c=live();if(!active()||fine||light()||!c||!groupsLeft(c).length)return;warmTimer=setTimeout(async()=>{const model=quick();if(!model||model.loaded||model.busy||!(window.RAY_STORE_APP===true||await model.stored()))return;if(active()&&!document.hidden&&!pumping&&!remove.busy)model.warm().catch(()=>{});},300);}
 function rest(){clearTimeout(warmTimer);if(!pumping)quick()?.release();}

 function say(text){talk=text;refresh();}
 function flash(text){note=text;clearTimeout(noteTimer);noteTimer=setTimeout(()=>{note='';refresh();},3200);say(text);}
 const KEEP='Đây là người chính nên đang được giữ. Chạm lần nữa để xóa.';
 function add(job){if(jobs.length>=12)return;talk='';note='';armed=null;jobs.push(job);refresh();pump();}
 function stop(){for(const job of jobs)job.dot?.remove();jobs=[];armed=null;talk='';note='';clearTrail();}
 async function pump(){
  if(pumping)return;pumping=true;clearTimeout(warmTimer);
  try{while(jobs.length&&source){
   if(scanning){await scanning;continue;}
   const job=jobs[0];if(job.world&&!job.ready){const next=resolve(job);if(!next){finish(job);continue;}job.ready=true;}
   refresh();let ok=false;try{ok=await perform(job);}catch(error){console.warn('Removal failed',error);port.say('Chưa xóa được chỗ này. Thử lại nhé.');}
   if(!jobs.includes(job)){if(!jobs.length)talk=remove.message;continue;}finish(job);talk=remove.message;if(!ok&&jobs.length)for(const rest of [...jobs])finish(rest);
   if(light())quick()?.release();
  }}finally{pumping=false;if(!inTool())rest();refresh();warmSoon();}
 }
 function finish(job){job.dot?.remove();jobs=jobs.filter(j=>j!==job);}
 // What stands under the finger: someone behind (goes at once), a main person (asks once more), or a thing the AI outlines.
 function resolve(job){
  const world=job.world,context=port.contextFor('auto',world)||port.contextFor('source'),q=context?.map(world);if(!context||q.some(v=>!Number.isFinite(v)||v<0||v>1)){flash('Chạm vào phần ảnh cần xóa.');return false;}
  const c=live();if(c&&c.key===context.key){
   const people=here(c),person=select.personAt(people,q[0],q[1],.012)||people.find(p=>p.mask.gear&&select.at({...p.mask,data:p.mask.gear},q[0],q[1])>=.5);
   if(person){if(taken().has(person.id))return false;
    if(c.main.has(person.id)){if(armed?.id!==person.id||performance.now()-armed.at>8000){armed={id:person.id,at:performance.now()};flash(KEEP);return false;}armed=null;Object.assign(job,{type:'people',ids:[person.id]});}
    else Object.assign(job,{type:'people',ids:(c.groups.find(g=>g.includes(person.id))||[person.id]).filter(id=>people.some(p=>p.id===id))});
    return true;}
  }
  if(context.erase&&(armed?.id!==context.key||performance.now()-armed.at>8000)){armed={id:context.key,at:performance.now()};flash(KEEP);return false;}
  armed=null;Object.assign(job,{type:'touch',key:context.key,point:q});return true;
 }
 function tap(world){
  const job={world};if(scanning||pumping&&!live()){mark(job,world);add(job);return;}
  if(!resolve(job))return;job.ready=true;if(job.type==='touch')mark(job,world);add(job);
 }
 function mark(job,world){const dot=document.createElement('i');dot.className='clean-dot';Object.assign(dot.style,{left:world[0]*100+'%',top:world[1]*100+'%'});surface.append(dot);job.dot=dot;}
 const plane=(stroke,W,H)=>{const out=new Float32Array(W*H);RayRegionPaint.stamp(stroke,out,W,H);return out;};
 function drawn(s){
  const g=s.g,context=port.contextFor('auto',s.points[0])||port.contextFor('source');if(!context)return;
  const px=s.points.map(p=>[p[0]*g.W*g.k,p[1]*g.H*g.k]),xs=px.map(p=>p[0]),ys=px.map(p=>p[1]),box=(Math.max(...xs)-Math.min(...xs))*(Math.max(...ys)-Math.min(...ys));let area=0,length=0;
  for(let i=0;i<px.length;i++){const a=px[i],b=px[(i+1)%px.length];area+=a[0]*b[1]-b[0]*a[1];if(i<px.length-1)length+=Math.hypot(b[0]-a[0],b[1]-a[1]);}area=Math.abs(area/2);
  const closed=Math.hypot(px[0][0]-px.at(-1)[0],px[0][1]-px.at(-1)[1])<Math.max(BRUSH,length*.2)&&area>BRUSH*BRUSH*1.2&&area>box*.4;
  const points=s.points.map(p=>context.map(p).map(v=>Math.min(1,Math.max(0,v)))),size=port.localBrushSize(context,s.points[0],BRUSH/(Math.min(g.W,g.H)*g.k));
  add({type:'stroke',key:context.key,closed,stroke:closed?{mode:'lasso',size,softness:0,points,open:false}:{mode:'paint',size,softness:0,points}});
 }
 async function perform(job){
  if(job.type==='again')return port.eraseNow({key:port.target,people:guard(live(),port.target,live()?here(live()).map(p=>p.mask):[]),fine,again:true});
  const c=live(),people=c&&(!job.key||job.key===c.key)?here(c):[],masks=guard(c,job.key,people.map(p=>p.mask));
  if(job.type==='people'){
   const ids=job.ids.filter(id=>people.some(p=>p.id===id));if(!ids.length)return true;
   return port.eraseNow({key:c.key,pick:select.chooseRimmed(people,ids,port.uid()),strokes:job.strokes||[],people:masks,fine});
  }
  if(job.type==='touch')return port.eraseNow({key:job.key,point:job.point,people:masks,fine});
  // A stroke or a loop: people it covers go whole; otherwise the thing it was drawn over is outlined, and failing that the stroke itself counts.
  const context=port.contextFor(job.key);if(!context)return false;const k=480/Math.max(context.image.width,context.image.height),W=c&&c.key===job.key&&c.width>2?c.width:Math.max(2,Math.round(context.image.width*k)),H=c&&c.key===job.key&&c.width>2?c.height:Math.max(2,Math.round(context.image.height*k)),R=plane(job.stroke,W,H);let total=0;for(const v of R)if(v>.5)total++;if(!total)return false;
  const share=p=>{let all=0,hit=0;for(let i=0;i<R.length;i++)if(p.mask.data[i]>=128){all++;if(R[i]>.5)hit++;}return{own:hit/Math.max(1,all),of:hit/total};};
  const back=people.filter(p=>!c.main.has(p.id)),held=people.filter(p=>c.main.has(p.id)),chosen=back.filter(p=>share(p).own>=(job.closed?.6:.45));
  if(chosen.length){job.ids=chosen.map(p=>p.id);if(!job.closed)job.strokes=[job.stroke];refresh();return port.eraseNow({key:c.key,pick:select.chooseRimmed(people,job.ids,port.uid()),strokes:job.strokes||[],people:masks,fine});}
  if(held.some(p=>{const s=share(p);return s.of>.6||s.own>.6;})){flash('Chỗ này là người chính nên đang được giữ. Muốn xóa thì chạm vào người đó hai lần.');port.say(note);return true;}
  const p=job.stroke.points;let point=p[Math.floor(p.length/2)];if(job.closed){let x=0,y=0;for(const q of p){x+=q[0];y+=q[1];}point=[x/p.length,y/p.length];}
  if(held.some(q=>select.at(q.mask,point[0],point[1])>=.4))return port.eraseNow({key:job.key,strokes:[job.stroke],people:masks,fine});
  const decide=found=>{const own={aiSelection:null,strokes:[job.stroke]};if(!found)return own;const S=plane(job.stroke,found.width,found.height);let all=0,hit=0,sum=0;for(let i=0;i<S.length;i++){const m=found.data[i]>=102,r=S[i]>.5;if(m)all++;if(r)sum++;if(m&&r)hit++;}
   return job.closed?hit>=all*.72&&hit>=sum*.2?{aiSelection:found,strokes:[]}:own:hit>=all*.4&&all<=sum*5?{aiSelection:found,strokes:[job.stroke]}:own;};
  return port.eraseNow({key:job.key,point,strokes:[job.stroke],decide,people:masks,fine});
 }
 // Without a finished search nobody is known: null lets the pipeline look for the people to keep by itself, as it does for ✓.
 const guard=(c,key,masks)=>c&&!c.failed&&(!key||c.key===key)&&!scanning?masks:null;
 // Everyone behind, near ones together: two people a step apart would otherwise be drawn into each other's background.
 function removeAll(){
  const c=live();if(!c||c.alone)return;const box=ids=>{const b=c.list.filter(p=>ids.includes(p.id)).map(p=>p.box),x=Math.min(...b.map(q=>q.x))*c.width,y=Math.min(...b.map(q=>q.y))*c.height;return{x,y,r:Math.max(...b.map(q=>q.x+q.width))*c.width,b:Math.max(...b.map(q=>q.y+q.height))*c.height};};
  let sets=groupsLeft(c),near=.35;const room=Math.max(1,16-remove.totalCount-jobs.length),join=()=>{for(let i=0;i<sets.length;i++)for(let j=i+1;j<sets.length;j++){const a=box(sets[i]),b=box(sets[j]),gap=Math.max(a.x-b.r,b.x-a.r,a.y-b.b,b.y-a.b,0);if(gap<=near*Math.max(a.r-a.x,a.b-a.y,b.r-b.x,b.b-b.y)){sets[i]=[...sets[i],...sets[j]];sets.splice(j,1);return true;}}return false;};
  while(join());while(sets.length>Math.min(room,12)){near*=1.6;while(join());}
  for(const ids of sets)add({type:'people',ids});
 }

 // Light on the people: a soft rim and fill, with a slow sweep of light over it (CSS), so nothing is redrawn while it moves.
 function light2(view,masks,context,width,height){
  const {still,sweep,box}=view;box.hidden=!masks.length;if(!masks.length){still.width=sweep.width=1;return;}
  const mw=masks[0].width,mh=masks[0].height,local=make(),flat=make();local.width=mw;local.height=mh;const lc=local.getContext('2d'),im=lc.createImageData(mw,mh);
  const on=new Uint8Array(mw*mh),row=new Uint8Array(mw*mh);for(const m of masks)for(let i=0;i<on.length;i++)if(m.data[i]>=128||m.gear?.[i]>=128)on[i]=1;
  // Only for the eye: the outline is rounded over five points, so it does not show the steps of the small mask.
  for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){let n=0;for(let d=-2;d<=2;d++)n+=on[y*mw+Math.max(0,Math.min(mw-1,x+d))];row[y*mw+x]=n;}
  for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){let n=0;for(let d=-2;d<=2;d++)n+=row[Math.max(0,Math.min(mh-1,y+d))*mw+x];const i=(y*mw+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=255;im.data[i+3]=Math.max(0,Math.min(255,(n-7)*24));}lc.putImageData(im,0,0);
  flat.width=still.width=sweep.width=width;flat.height=still.height=sweep.height=height;context.drawMask(flat.getContext('2d'),local,width,height);
  const c=still.getContext('2d'),r=Math.max(width,height)/100;for(const [blur,color,times]of [[r*3.2,'#ffc95e',3],[r*1.1,'#ffffff',3]]){c.shadowBlur=blur;c.shadowColor=color;for(let i=0;i<times;i++)c.drawImage(flat,0,0);}
  c.shadowBlur=0;c.shadowColor='transparent';c.globalCompositeOperation='destination-out';c.drawImage(flat,0,0);c.globalCompositeOperation='source-over';c.globalAlpha=.16;c.drawImage(flat,0,0);c.globalAlpha=1;
  const s=sweep.getContext('2d');s.drawImage(flat,0,0);local.width=flat.width=0;
 }
 function clearTrail(){trail.width=trail.width;}
 function drawTrail(s){const c=trail.getContext('2d');clearTrail();c.lineCap=c.lineJoin='round';c.beginPath();s.points.forEach((p,i)=>c[i?'lineTo':'moveTo'](p[0]*trail.width,p[1]*trail.height));for(const [w,color]of [[1.3,'#ffd98a66'],[1,'#ffffffb0']]){c.lineWidth=BRUSH*w*trail.width/(s.g.W*s.g.k);c.strokeStyle=color;c.stroke();}}
 function layout(){
  const on=active();surface.hidden=!on;if(!on)return null;const g=port.geometry();if(!g){surface.hidden=true;return null;}const wr=wrap.getBoundingClientRect();
  Object.assign(surface.style,{left:g.ox-wr.left+'px',top:g.oy-wr.top+'px',width:g.W*g.k+'px',height:g.H*g.k+'px'});
  const scale=Math.min(2,900/Math.max(g.W*g.k,g.H*g.k)),width=Math.max(2,Math.round(g.W*g.k*scale)),height=Math.max(2,Math.round(g.H*g.k*scale));if(trail.width!==width||trail.height!==height){trail.width=width;trail.height=height;}return{width,height};
 }
 function refresh(){
  const on=active(),busy=remove.busy;
  if(on!==shown){shown=on;if(on){if(remove.pending&&!busy){choose('manual');return;}talk='';}else{dropScan();if(!busy)stop();if(!pumping)rest();}}
  if(!inTool()&&!pumping)talk='';
  if(on&&!live()&&!scanning&&!scanTimer&&!busy&&!pumping&&!port.otherBusy()&&canScan())scanTimer=setTimeout(()=>{scanTimer=0;if(active()&&!live()&&!scanning&&!remove.busy)scan();},250);
  for(const b of $('removeWays').children){const own=(b.dataset.way==='tap')===hooks.on;b.classList.toggle('on',own);b.setAttribute('aria-pressed',String(own));b.disabled=busy;}
  group.classList.toggle('clean-on',hooks.on);if(!hooks.on||!source){surface.hidden=!on;if(!source)$('cleanStatus').textContent='Mở ảnh để bắt đầu.';return;}
  const size=layout(),c=live(),left=c?groupsLeft(c):[],count=left.reduce((n,g)=>n+g.length,0),working=busy||pumping,context=c&&size?port.contextFor(c.key):null;
  if(size){
   const lit=context?here(c).filter(p=>left.some(g=>g.includes(p.id))):[],key=[size.width,size.height,c?.signature,...lit.map(p=>p.id)].join('|');if(key!==glowKey){glowKey=key;light2(glow,lit.map(p=>p.mask),context,size.width,size.height);}
   drawWork(size,c,context);
   const text=busy||pumping&&!scanning?'Đang dọn…':scanning?'Đang tìm người…':note;pill.hidden=!text;pill.classList.toggle('is-busy',!!(busy||scanning||pumping));if(pill.textContent!==text)pill.textContent=text;
  }
  const status=busy?remove.message:scanning?'Đang tìm người trong ảnh… Chạm, khoanh hoặc tô được ngay.':talk||(!c?canScan()?'Đang mở…':'Chạm vào người hoặc vật cần xóa.':count?c.alone?'Chạm vào người muốn xóa.':'Chạm vào người đang sáng để xóa.':(remove.totalCount?'Không còn ai phía sau. Muốn xóa vật nào thì chạm, khoanh hoặc tô lên nó.':'Không thấy ai phía sau. Muốn xóa vật nào thì chạm, khoanh hoặc tô lên nó.'));
  if($('cleanStatus').textContent!==status)$('cleanStatus').textContent=status;
  const all=$('cleanAll');all.hidden=!c||c.alone||!count;all.disabled=!!scanning;const label='Xóa hết người phía sau ('+count+')';if(all.textContent!==label)all.textContent=label;
  $('cleanAgain').hidden=!port.last;$('cleanAgain').disabled=working;$('cleanReset').hidden=!remove.totalCount;$('cleanReset').disabled=working;
  for(const b of $('cleanSpeed').children){const own=(b.dataset.speed==='fine')===fine;b.classList.toggle('on',own);b.setAttribute('aria-pressed',String(own));b.disabled=false;}
 }
 // The place being worked on, and the ones waiting, shine stronger.
 function drawWork(size,c,context){
  const ids=taken(),people=c?c.list.filter(p=>ids.has(p.id)):[],own=remove.busy&&jobs[0]&&!jobs[0].ids?port.job:null,mask=own?.aiSelection||null,strokes=jobs.filter(j=>j.type==='stroke'&&!j.ids);
  const key=[size.width,size.height,mask?.id,strokes.length,jobs.length&&strokes.map(j=>j.stroke.points.length),...people.map(p=>p.id)].join('|');if(key===workKey)return;workKey=key;
  const at=people.length?context:mask||strokes.length?port.contextFor(jobs[0].key):null,masks=people.map(p=>p.mask);
  if(at&&!masks.length){if(mask)masks.push(mask);else{const k=480/Math.max(at.image.width,at.image.height),W=Math.max(2,Math.round(at.image.width*k)),H=Math.max(2,Math.round(at.image.height*k));for(const j of strokes)if(j.key===at.key)masks.push({width:W,height:H,data:plane(j.stroke,W,H).map(v=>v>.5?255:0)});}}
  light2(working,at?masks:[],at,size.width,size.height);if(jobs[0]?.dot)jobs[0].dot.hidden=!!mask;
 }

 RayControls.bindDrag(surface,{
  start(e){if(!active()||port.otherBusy())return;if(remove.busy&&!pumping){flash('Đợi một chút cho xong nhé.');return;}const g=port.geometry();if(!g)return;const p=port.point(g,e.clientX,e.clientY);return{g,source,points:[p],x:e.clientX,y:e.clientY,moved:false};},
  move(s,e){if(s.source!==source)return;const p=port.point(s.g,e.clientX,e.clientY),last=s.points.at(-1);if(!s.moved&&Math.hypot(e.clientX-s.x,e.clientY-s.y)<9)return;s.moved=true;if(s.points.length>=1024||Math.hypot((p[0]-last[0])*s.g.W*s.g.k,(p[1]-last[1])*s.g.H*s.g.k)<3)return;s.points.push(p);drawTrail(s);},
  end(s){clearTrail();if(s.source!==source||!active())return;s.moved&&s.points.length>1?drawn(s):tap(s.points[0]);}
 });
 function choose(way){const tap=way==='tap';if(tap===hooks.on&&shown)return;if(remove.busy)return;if(tap)port.dropSelection();else{dropScan();rest();}hooks.on=tap;shown=tap&&inTool();talk='';note='';glowKey=workKey='';remove.syncGeometry();surface.hidden=!active();refresh();}
 $('removeWays').onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled)choose(b.dataset.way);};
 $('cleanAll').onclick=removeAll;$('cleanAgain').onclick=()=>add({type:'again'});$('cleanReset').onclick=()=>{stop();if(port.undoAll())talk=remove.message;refresh();};
 $('cleanSpeed').onclick=e=>{const b=e.target.closest('button');if(!b)return;fine=b.dataset.speed==='fine';try{localStorage.setItem('ray-remove-fine',fine?'1':'0');}catch{}if(fine)rest();else warmSoon();refresh();};
 hooks.sync=refresh;hooks.stop=stop;hooks.progress=text=>{if(hooks.on)$('cleanStatus').textContent=text;};
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!pumping&&!remove.busy)rest();});
 new ResizeObserver(()=>{if(active())refresh();}).observe(wrap);
 window.RayClean={get cast(){return live();},get left(){const c=live();return c?groupsLeft(c):[];},get scanning(){return!!scanning;},get waiting(){return jobs.length;},get idle(){return!pumping&&!scanning;},tap,choose,removeAll};
 refresh();
})();
