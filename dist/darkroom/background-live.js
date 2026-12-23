/* v224: Thay nền — kéo, phóng, xoay, nghiêng người và kéo phông cho mượt. Lúc tay còn chạm, ảnh đứng yên; chỉ có một hình của
   người (hoặc của phông), đã lên đúng màu phim, đi theo tay. Thả tay thì cả ảnh được dựng lại như cũ; ảnh lưu không qua đường này. */
(function(root,factory){const api=factory(root,typeof module==='object'&&module.exports?require('./people-live.js'):root.RayPeopleLive);if(typeof module==='object'&&module.exports)module.exports=api;else{root.RayBackgroundLive=api;api.init();}})(typeof globalThis!=='undefined'?globalThis:this,(root,Tone)=>{
 'use strict';
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,MOST=520000,GROUND=1000000,LOOK=130000,CELLS=26;
 const times=(a,b)=>{const out=new Array(9).fill(0);for(let r=0;r<3;r++)for(let c=0;c<3;c++)for(let k=0;k<3;k++)out[r*3+c]+=a[r*3+k]*b[k*3+c];return out;};
 const place=(x,y,w,h)=>[w,0,x,0,h,y,0,0,1];
 // Phép chiếu 3×3 (theo hàng) → matrix3d của CSS (theo cột).
 function css(m){const k=1/m[8],n=v=>{const t=(v*k).toFixed(9);return t==='-0.000000000'?'0':String(Number(t));};return'matrix3d('+[n(m[0]),n(m[3]),0,n(m[6]),n(m[1]),n(m[4]),0,n(m[7]),0,0,1,0,n(m[2]),n(m[5]),0,1].join(',')+')';}
 function tint(rgb,coef){if(!coef)return rgb;const out=Tone.recolor(Uint8ClampedArray.of(...rgb,255),coef);return[out[0],out[1],out[2]].map(v=>Math.min(v,90));}

 // Phần phim làm theo chỗ trên khung (tối góc, lóa sáng) đứng yên khi phông di chuyển: đo trên lưới thưa rồi phủ lên bằng một lớp mờ.
 // base: phông trong khung, seen: ảnh đang hiện (chỗ bị người, chữ che thì trong suốt), cùng cỡ W×H.
 function haze(base,seen,W,H,coef){
  const gw=W>=H?CELLS:Math.max(4,Math.round(CELLS*W/H)),gh=W>=H?Math.max(4,Math.round(CELLS*H/W)):CELLS,N=gw*gh,S=new Float64Array(N*3),B=new Float64Array(N*3),n=new Float64Array(N),toned=Tone.recolor(base,coef);
  for(let y=0;y<H;y++){const cy=Math.min(gh-1,Math.floor(y*gh/H));for(let x=0;x<W;x++){
   const i=(y*W+x)*4;if(base[i+3]<250||seen[i+3]<250)continue;const far=Math.max(Math.abs(seen[i]-toned[i]),Math.abs(seen[i+1]-toned[i+1]),Math.abs(seen[i+2]-toned[i+2]));if(far>90)continue;
   const c=cy*gw+Math.min(gw-1,Math.floor(x*gw/W));n[c]++;for(let q=0;q<3;q++){S[c*3+q]+=seen[i+q];B[c*3+q]+=toned[i+q];}
  }}
  // Ô bị che hết lấy theo các ô bên cạnh; làm mềm để không giữ lại hình của chính tấm phông.
  const spread=()=>{const s=S.slice(),b=B.slice(),m=n.slice();for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const c=y*gw+x;let sum=0;const acc=[0,0,0,0,0,0];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=gw||yy>=gh)continue;const j=yy*gw+xx,w=(dx?1:2)*(dy?1:2);if(!m[j])continue;sum+=w*m[j];for(let q=0;q<3;q++){acc[q]+=w*s[j*3+q];acc[q+3]+=w*b[j*3+q];}}if(sum){const k=1/sum;n[c]=1;for(let q=0;q<3;q++){S[c*3+q]=acc[q]*k;B[c*3+q]=acc[q+3]*k;}}}};
  if(!n.some(v=>v>0))return null;for(let i=0;i<gw+gh;i++){spread();if(i>=3&&n.every(v=>v>0))break;}
  const data=new Uint8ClampedArray(N*4);let any=0;
  for(let c=0;c<N;c++){let a=0;for(let q=0;q<3;q++){const s=S[c*3+q],b=B[c*3+q];a=Math.max(a,s>b?(s-b)/Math.max(1,255-b):(b-s)/Math.max(1,b));}a=clamp(a,0,.9);if(a>.012)any++;for(let q=0;q<3;q++){const s=S[c*3+q],b=B[c*3+q];data[c*4+q]=a?b+(s-b)/a:0;}data[c*4+3]=a*255;}
  return any?{width:gw,height:gh,data}:null;
 }

 const api={css,times,haze,begin:()=>false,update(){},end(){},flush(){},cancel(){},relayout(){},warmSoon(){},get active(){return false;},get holding(){return false;}};
 api.init=()=>{
  const compose=root.RayCompose,Scene=root.RayBackgroundCore,wrap=document.getElementById('canvasWrap');if(!compose?.live?.SCENE||!wrap||!Tone)return;
  const live=compose.live,SCENE=live.SCENE,make=()=>document.createElement('canvas'),frame=document.createElement('div');frame.id='backgroundLive';frame.className='person-live';frame.hidden=true;frame.setAttribute('aria-hidden','true');
  // Từ dưới lên: phông, màn tối góc, người ghép phía sau, bóng, chân, người, vật che người (đi cùng phông), phần đứng trước.
  const part={};for(const name of ['ground','haze','behind','shade','foot','body','wall','front']){const box=document.createElement('div'),canvas=make();box.className='person-live-layer';box.style.transformOrigin='0 0';box.hidden=true;box.append(canvas);frame.append(box);part[name]={box,canvas};}
  wrap.append(frame);
  let now=null,showing=false,broken=false,endTimer=0,restTimer=0,toneFrame=0,warmTimer=0;
  const scene=()=>Scene.settings(compose.capture().background.scene);
  function pixels(w,h,paint){const cv=make();cv.width=w;cv.height=h;const c=cv.getContext('2d',{willReadFrequently:true});c.imageSmoothingQuality='high';paint(c);const d=c.getImageData(0,0,w,h).data;cv.width=cv.height=0;return d;}
  function put(name,w,h,data){const {canvas}=part[name];canvas.width=w;canvas.height=h;canvas.getContext('2d').putImageData(new ImageData(data,w,h),0,0);}
  function clear(name){const p=part[name];p.canvas.width=p.canvas.height=0;p.box.hidden=true;p.box.style.opacity='';}
  // Đặt một hình có khung w×h (điểm CSS) theo phép chiếu m, m nhận tọa độ 0..1 của hình đó.
  function lay(name,m,w,h){const {box}=part[name];box.style.width=w+'px';box.style.height=h+'px';box.style.transform=css(times(m,[1/w,0,0,0,1/h,0,0,0,1]));box.hidden=false;}
  // Ảnh đang hiện, đúng phần khung ảnh; chỗ bị thứ khác che thì bỏ trống.
  function screen(w,h,g,cover){const cv=make();cv.width=w;cv.height=h;const c=cv.getContext('2d',{willReadFrequently:true}),bw=LASTG.bw;c.imageSmoothingQuality='high';c.drawImage(view,bw,bw,g.W,g.H,0,0,w,h);if(cover){c.globalCompositeOperation='destination-out';c.drawImage(cover,0,0,w,h);}return cv;}
  // Những điểm của ảnh đang hiện nằm dưới hình người, xếp theo chính hình đó. rect: phần của người (0..1) mà hình giữ.
  function under(cv,m,rect,w,h){
   const W=cv.width,H=cv.height,t=times(m,place(rect.x,rect.y,rect.w/w,rect.h/h));
   if(Math.abs(t[6])+Math.abs(t[7])<1e-9){const i=Scene.inverse([t[0],t[3],t[1],t[4],t[2],t[5]]);return pixels(w,h,c=>{c.setTransform(...i);c.drawImage(cv,0,0);});}
   const from=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data,out=new Uint8ClampedArray(w*h*4);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x+.5,v=y+.5,z=t[6]*u+t[7]*v+t[8],px=(t[0]*u+t[1]*v+t[2])/z-.5,py=(t[3]*u+t[4]*v+t[5])/z-.5;if(!(px>=0&&py>=0&&px<W-1&&py<H-1))continue;const x0=px|0,y0=py|0,fx=px-x0,fy=py-y0,a=(y0*W+x0)*4,b=a+4,c=a+W*4,d=c+4,o=(y*w+x)*4;for(let q=0;q<4;q++)out[o+q]=(from[a+q]*(1-fx)+from[b+q]*fx)*(1-fy)+(from[c+q]*(1-fx)+from[d+q]*fx)*fy;}
   return out;
  }
  // Nháp cũ còn sót chút phông quanh người (trước clearFloor): bỏ đi để hình đang kéo không lộ khung chữ nhật.
  function cut(image,rect,w,h){const d=pixels(w,h,c=>c.drawImage(image,rect.x*image.width,rect.y*image.height,rect.w*image.width,rect.h*image.height,0,0,w,h));for(let i=3;i<d.length;i+=4)if(d[i]<28)d[i]=0;return d;}
  // Hình người: lớp đã tách, học màu phim từ chính ảnh đang hiện.
  function person(g){
   const s=scene();if(s.subject.hidden)return null;const p=live.subject(),{image,bounds}=p;if(!bounds)return null;
   const pad=.02,rect={x:clamp(bounds.left-pad),y:clamp(bounds.top-pad)};rect.w=clamp(bounds.right+pad)-rect.x;rect.h=clamp(bounds.bottom+pad)-rect.y;
   const PW=g.W*g.k,PH=g.H*g.k,m=Scene.pose(s.subject,PW,PH),span=(...p)=>{const a=Scene.point3(m,p[0],p[1]),b=Scene.point3(m,p[2],p[3]);return Math.hypot(a[0]-b[0],a[1]-b[1]);};
   const dpr=clamp(root.devicePixelRatio||1,1,3),sw=rect.w*image.width,sh=rect.h*image.height,shown=Math.max(span(rect.x,rect.y+rect.h/2,rect.x+rect.w,rect.y+rect.h/2)/sw,span(rect.x+rect.w/2,rect.y,rect.x+rect.w/2,rect.y+rect.h)/sh)*dpr*1.15,k=Math.min(1,shown,Math.sqrt(MOST/(sw*sh))),w=Math.max(8,Math.round(sw*k)),h=Math.max(8,Math.round(sh*k));
   const cover=live.veil({object:true,front:true}),q=Math.min(1,LASTG.W/g.W,Math.sqrt(MOST*1.6/(g.W*g.H))),cv=screen(Math.max(2,Math.round(g.W*q)),Math.max(2,Math.round(g.H*q)),g,cover);if(cover)cover.width=cover.height=0;
   const layer=cut(image,rect,w,h),seen=under(cv,Scene.pose(s.subject,cv.width,cv.height),rect,w,h);cv.width=cv.height=0;
   // Đang chỉnh dáng thì người trên ảnh bị kéo lệch khỏi lớp đã tách: chỉ lấy màu chung, không lấy phần dư từng điểm.
   const bent=typeof BODY!=='undefined'&&!BODY.peek&&BODY.parts.some(q=>bodyActive(q)),coef=Tone.fit(layer,seen),rest=bent?null:Tone.remainder(layer,seen,coef);
   return{src:p.src,rect,w,h,coef,rest,bounds,cssW:Math.max(1,rect.w*PW),cssH:Math.max(1,rect.h*PH),pixels:Tone.recolor(layer,coef,rest),shadow:p.shadow,softness:s.shadow.softness};
  }
  function shade(p){
   const {canvas}=part.shade;p.shaded=!!p.shadow;if(!p.shadow)return;const k=Math.min(1,480/Math.max(p.shadow.width,p.shadow.height));canvas.width=Math.max(2,Math.round(p.shadow.width*k));canvas.height=Math.max(2,Math.round(p.shadow.height*k));const c=canvas.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(p.shadow,0,0,canvas.width,canvas.height);c.globalCompositeOperation='source-in';c.fillStyle='rgb('+tint([21,21,26],p.coef).map(Math.round).join()+')';c.fillRect(0,0,canvas.width,canvas.height);
   const f=part.foot.canvas;f.width=f.height=64;const x=f.getContext('2d'),ink=tint([10,9,13],p.coef).map(Math.round).join(),grad=x.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'rgba('+ink+',1)');grad.addColorStop(1,'rgba('+ink+',0)');x.fillStyle=grad;x.fillRect(0,0,64,64);
  }
  // Phông: cả tấm ảnh đã lên màu phim, đi và phóng theo tay; vật che người (nếu có) là chính phông cắt ra, nằm trên người.
  function ground(g){
   const {b,image}=live.ground();if(b.mode!=='image'||!image?.width)return null;const PW=g.W*g.k,PH=g.H*g.k,r=Scene.cover(PW,PH,image.width,image.height,b.zoom,b.x,b.y),dpr=clamp(root.devicePixelRatio||1,1,3),k=Math.min(1,r.width*dpr*1.15/image.width,Math.sqrt(GROUND/(image.width*image.height))),w=Math.max(8,Math.round(image.width*k)),h=Math.max(8,Math.round(image.height*k));
   const q=Math.sqrt(LOOK/(g.W*g.H)),fw=Math.max(8,Math.round(g.W*Math.min(1,q))),fh=Math.max(8,Math.round(g.H*Math.min(1,q))),cover=live.veil({front:true,behind:true,subject:true}),cv=screen(fw,fh,g,null),seen=cv.getContext('2d').getImageData(0,0,fw,fh).data;cv.width=cv.height=0;
   // Vùng tách người luôn còn một chút độ phủ ở khắp phông, nên phải lấy ngưỡng chứ không trừ thẳng.
   if(cover){const hide=pixels(fw,fh,c=>c.drawImage(cover,0,0,fw,fh));cover.width=cover.height=0;for(let i=3;i<seen.length;i+=4)if(hide[i]>40)seen[i]=0;}
   const f=Scene.cover(fw,fh,image.width,image.height,b.zoom,b.x,b.y),base=pixels(fw,fh,c=>c.drawImage(image,f.x,f.y,f.width,f.height)),coef=Tone.fit(base,seen);if(!coef)return null;
   put('ground',w,h,Tone.recolor(pixels(w,h,c=>c.drawImage(image,0,0,w,h)),coef));const veil=haze(base,seen,fw,fh,coef);
   if(veil){put('haze',veil.width,veil.height,veil.data);lay('haze',place(0,0,PW,PH),PW,PH);}
   for(const behind of [true,false]){const cv=live.crowd(behind),name=behind?'behind':'front';if(cv){const w=cv.width,h=cv.height,layer=cv.getContext('2d').getImageData(0,0,w,h).data,full=screen(w,h,g,null),seen=full.getContext('2d').getImageData(0,0,w,h).data;full.width=full.height=0;const c=Tone.fit(layer,seen)||coef;put(name,w,h,Tone.recolor(layer,c,Tone.remainder(layer,seen,c)));cv.width=cv.height=0;lay(name,place(0,0,PW,PH),PW,PH);}}
   const words=live.veil();if(words){const {canvas}=part.front;if(part.front.box.hidden){canvas.width=words.width;canvas.height=words.height;}canvas.getContext('2d').drawImage(live.front(words),0,0);words.width=words.height=0;lay('front',place(0,0,PW,PH),PW,PH);}
   const s=scene(),wall=!s.subject.hidden&&s.depth==='behind'?Scene.occlusionCanvas({...b,x:0,y:0,zoom:1},image,w,h,make):null;if(wall){const c=wall.getContext('2d');c.globalCompositeOperation='source-in';c.drawImage(part.ground.canvas,0,0);const {canvas}=part.wall;canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(wall,0,0);wall.width=wall.height=0;}
   return{image,wall:!!wall,cssW:r.width,cssH:r.height};
  }
  function setPlace(){
   if(!now)return;const {PW,PH}=now,b=compose.capture().background,s=Scene.settings(b.scene),p=now.person;
   if(p){
    lay('body',times(Scene.pose(s.subject,PW,PH),place(p.rect.x,p.rect.y,p.rect.w,p.rect.h)),p.cssW,p.cssH);
    const cast=p.shaded?Scene.shadowPose(s,p.bounds,PW,PH):null;if(cast){lay('shade',cast.cast,PW,PH);lay('foot',cast.foot,64,64);part.shade.box.style.opacity=String(cast.opacity);part.foot.box.style.opacity=String(cast.opacity*cast.contact);}else part.shade.box.hidden=part.foot.box.hidden=true;
   }
   if(now.ground){const i=now.ground.image,r=Scene.cover(PW,PH,i.width,i.height,b.zoom,b.x,b.y),m=place(r.x,r.y,r.width,r.height);lay('ground',m,now.ground.cssW,now.ground.cssH);if(now.ground.wall)lay('wall',m,now.ground.cssW,now.ground.cssH);}
  }
  function layout(){
   if(!now)return;const g=bodyGeo();if(!g)return;const wr=wrap.getBoundingClientRect(),PW=g.W*g.k,PH=g.H*g.k;Object.assign(frame.style,{left:g.ox-wr.left+'px',top:g.oy-wr.top+'px',width:PW+'px',height:PH+'px'});
   if(now.PW&&(Math.abs(PW-now.PW)>.01||Math.abs(PH-now.PH)>.01)){const k=PW/now.PW;if(now.person){now.person.cssW*=k;now.person.cssH*=k;}if(now.ground){now.ground.cssW*=k;now.ground.cssH*=k;}for(const n of ['haze','behind','front'])if(!part[n].box.hidden)lay(n,place(0,0,PW,PH),PW,PH);}
   now.PW=PW;now.PH=PH;setPlace();
  }
  function takeAway(){frame.hidden=true;for(const name in part)clear(name);clearTimeout(endTimer);clearTimeout(restTimer);if(toneFrame)cancelAnimationFrame(toneFrame);toneFrame=0;const was=now;now=null;was?.resume?.();}
  const stands=kind=>now?.kind===kind&&(kind!=='subject'||live.id===SCENE);
  // kind: 'subject' kéo người, 'ground' kéo phông. Trả về false thì nơi gọi dựng lại cả ảnh như cũ.
  api.begin=kind=>{
   if(stands(kind)){clearTimeout(endTimer);now.ending=false;return true;}
   const state=compose.capture(),b=state.background,g=bodyGeo();if(broken||compose.busy||!b.enabled||!b.scene||!g||!(g.k>0)||typeof preview==='undefined'||!preview||typeof source==='undefined'||!source)return false;
   if(kind==='subject'?Scene.settings(b.scene).subject.hidden:b.mode!=='image')return false;
   try{
    // Hình cũ còn trên màn (vừa thả tay việc khác): dựng ảnh cho đủ rồi mới lấy màu.
    if(now){live.release(false);const was=now.resume;now.resume=null;draw();if(now)takeAway();now=null;was?.();}
    const geo=bodyGeo(),resume=root.RayPreview?.pause?.({keepInput:true}),made=person(geo);if(kind==='subject'&&!made){resume?.();return false;}
    now={kind,person:made,ground:null,resume,ending:false,PW:geo.W*geo.k,PH:geo.H*geo.k};
    if(made){put('body',made.w,made.h,made.pixels);shade(made);}
    if(kind==='ground'){now.ground=ground(geo);if(!now.ground)throw Error('Chưa đọc được màu phông');}
    else{const over=live.veil({object:true,front:true});showing=true;try{live.show(SCENE);}finally{showing=false;}if(over){live.front(over);const {canvas}=part.front;canvas.width=over.width;canvas.height=over.height;canvas.getContext('2d').drawImage(over,0,0);over.width=over.height=0;const g=bodyGeo();lay('front',place(0,0,g.W*g.k,g.H*g.k),g.W*g.k,g.H*g.k);}}
    layout();frame.hidden=false;return true;
   }catch(error){console.warn('Chưa kéo mượt được cảnh ghép, dùng cách cũ',error);broken=true;setTimeout(()=>{broken=false;},4000);live.cancel();if(now)takeAway();return false;}
  };
  // Ánh sáng của người đổi theo chỗ đứng (Hòa sáng) hoặc theo thanh kéo; bóng mềm hơn / cứng hơn cũng tính lại ở đây.
  function retone(){
   const p=now?.person;if(!p||compose.busy)return;const s=scene(),next=live.subject(p.src);if(!next.bounds)return;const {rect,w,h}=p,{image}=next;p.bounds=next.bounds;
   p.pixels=Tone.recolor(cut(image,rect,w,h),p.coef,p.rest);put('body',w,h,p.pixels);if(!!next.shadow!==!!p.shaded||s.shadow.softness!==p.softness){p.shadow=next.shadow;p.softness=s.shadow.softness;shade(p);}setPlace();
  }
  api.update=(fn,{tone=false}={})=>{if(!now)return false;live.set(fn);setPlace();clearTimeout(restTimer);if(tone){if(!toneFrame)toneFrame=requestAnimationFrame(()=>{toneFrame=0;retone();});}else if(now.person&&scene().match>0)restTimer=setTimeout(retone,180);return true;};
  // Dựng lại cả ảnh mà nặng (AI cứu sáng: khoảng 1 giây) thì chờ lâu hơn, để thả ra nắm lại chỉnh tiếp không bị khựng giữa chừng.
  let heavy=0;
  api.end=(wait=heavy>350?900:240)=>{if(!now)return;now.ending=true;clearTimeout(endTimer);endTimer=setTimeout(api.flush,wait);};
  api.flush=()=>{if(!now)return;clearTimeout(endTimer);clearTimeout(restTimer);now.ending=true;if(now.kind==='subject')live.hide();else live.redraw();};
  api.cancel=()=>{if(!now)return;if(live.id===SCENE)live.cancel();takeAway();};
  api.relayout=()=>{if(now&&!showing)layout();};
  // Lúc rảnh, dựng sẵn cảnh không có người để lần chạm đầu tiên không phải chờ.
  api.warmSoon=()=>{
   clearTimeout(warmTimer);if(document.body.dataset.editorTool!=='background'||typeof source==='undefined'||!source)return;
   warmTimer=setTimeout(()=>{if(now||live.ready(SCENE)||document.body.dataset.editorTool!=='background'||document.hidden||!root.RayBackgroundEditor?.movable?.())return;if(!root.RayPreview?.isQuiet?.()){api.warmSoon();return;}live.warm(SCENE);},700);
  };
  const oldDraw=draw;draw=function(){
   // Có việc khác cần vẽ lại ảnh khi vừa thả tay: trả người về ảnh ngay trong lượt vẽ đó.
   if(now?.ending&&!showing&&live.id===SCENE)live.release(false);const began=performance.now();oldDraw();heavy=Math.max(performance.now()-began,heavy*.8);
   if(now&&!showing){if(now.kind==='subject'?live.id!==SCENE:now.ending)takeAway();else layout();}if(!showing)api.warmSoon();
  };
  const toolChange=root.RayControls.onToolChange;root.RayControls.onToolChange=function(tool){toolChange(tool);if(now)api.flush();api.warmSoon();};
  Object.defineProperty(api,'active',{get:()=>!!now,configurable:true});Object.defineProperty(api,'holding',{get:()=>!!now&&!now.ending,configurable:true});
 };
 return api;
});
