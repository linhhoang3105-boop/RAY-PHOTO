/* RAY "Cảnh báo cháy sáng" (v227) — phần tính, không đụng giao diện, chạy được cả trong Node để thử.
   Hai việc: (1) đếm chỗ MỚI cháy sau khi chỉnh, riêng từng khuôn mặt; (2) làm mềm vùng sáng của ảnh TRƯỚC khi các bước màu
   đẩy nó chạm trần 255. Cách nối vào app nằm ở guard.js. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayExposureCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';

 // ==== Con số dễ sửa ====
 // Một kênh màu từ 250 trở lên là "chạm trần". Cả 3 kênh: cháy hẳn. 1–2 kênh: cháy một phần.
 const CLIP=250;
 // Cảnh báo khi vượt một trong ba mức này (đơn vị %): da mặt mới cháy hẳn, da mặt mới cháy một phần, toàn ảnh mới cháy hẳn.
 const LIMITS={faceFull:1,facePart:15,frameFull:3};
 // "Tự chỉnh" làm tới dưới các mức này, để vừa hết cảnh báo vừa còn chừa một khoảng an toàn (đơn vị %).
 const AIM={faceFull:.25,facePart:5,frameFull:.75};
 // Đã chọn "Giữ nguyên" thì chỉ hỏi lại khi nặng hơn từng này lần.
 const WORSE=1.6;
 // Khi làm mềm vẫn chưa đủ: giảm thông số gây cháy theo từng nấc, không bao giờ quá 20%.
 const TRIMS=[.05,.1,.15,.2];
 // Các thông số được phép giảm: phơi sáng, vùng sáng, tương phản, glow.
 const TRIMMED=['toneExposure','toneBrightness','filmExp','toneHighlights','toneWhites','contrast','glow','halation'];
 // Màu phim nhuộm vùng trắng ngả vàng, ngả xanh nên trắng lóa của phim không chạm 250. Chỗ đã cháy trước khi lên màu và ra ảnh vẫn sáng từ mức này là cháy.
 const FILM_WHITE=225;
 // … và chỗ vốn gần trắng sẵn trong ảnh gốc (kênh thấp nhất từ mức này) thì phim che êm, không nhắc.
 const PALE=230;
 // Đèn mặt gây cháy thì bớt chính đèn đó, nhiều nhất từng này (0–1). Bớt hết cỡ mà đỡ dưới SHARE thì đèn không phải thủ phạm.
 const DIM=.9,SHARE=.25;
 // Bộ lọc cố ý sáng, trong trẻo: chỉ nhắc khi cháy da mặt. Lấy từ phép đo thang xám của cả hai bộ (docs/qa/canh-bao-chay-sang-v227.md).
 const BRIGHT=['fujicam3','ngotngao','moao','tanhoc','anhrua2','trongveo','gon-trongveo','gon-fujiluc','gon-trungtinh','gon-thunhat'];
 // Ảnh thu nhỏ để đo, bản đồ để làm mềm, và trần thấp nhất được phép ép xuống (0–1 theo độ sáng màn hình).
 const SIDE=420,MAP=512,LOWEST=.4;
 // ========================

 // Những thông số người dùng kéo làm ảnh sáng lên; dùng để tách "do bộ lọc" và "do tay kéo".
 const LIFTS=['toneExposure','toneBrightness','toneHighlights','toneWhites','toneShadows','filmExp','contrast','glow','halation','flash','lift','fill','gloss','toneLocalEV','toneLocalBrightness','brushEV','rescueLight','rescueFace'];
 // Vùng sáng do hiệu ứng nắng: không tính, trừ khi đè lên mặt.
 const SUN=['nang','rayTia','rayShaft','rayRim','leak','spark'];
 // Hạt, bụi, độ nét, xóa phông, chấm sáng của Bóng loáng cả ảnh (cố ý sáng trắng): không đổi độ sáng chung, bỏ đi để đo cho nhanh và ổn định.
 const TEXTURE=['grain','dust','spark','ca','sharp','detail','rescueSharp','rayBlur','bgBlur','motion','ptex','photoGloss'];

 const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);}; // a > b thì đi xuống
 const size=(w,h,side=SIDE)=>{const k=Math.min(1,side/Math.max(w,h));return{width:Math.max(1,Math.round(w*k)),height:Math.max(1,Math.round(h*k))};};

 // ---- Đếm
 function levels(data){const n=data.length>>2,out=new Uint8Array(n);for(let i=0,j=0;i<n;i++,j+=4)out[i]=(data[j]>=CLIP)+(data[j+1]>=CLIP)+(data[j+2]>=CLIP);return out;}
 /* Chỗ mới cháy: 2 = cháy hẳn sau khi chỉnh mà trước đó chưa cháy hẳn; 1 = cháy một phần mà trước đó chưa chạm trần kênh nào.
    own = mức cháy khi chỉ có bộ lọc, chưa kéo tay. Phim tông ấm luôn đẩy riêng kênh đỏ của da lên cao, đó là màu phim chứ không
    phải mất chi tiết: điểm mà bộ lọc tự làm chạm trần đúng một kênh thì không tính là cháy một phần. */
 function fresh(before,after,own=null){
  const out=new Uint8Array(after.length);
  for(let i=0;i<out.length;i++){const a=after[i],b=before[i];if(a===3){if(b<3)out[i]=2;}else if(a&&!b&&!(own&&a===1&&own[i]>=1))out[i]=1;}
  return out;
 }
 const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
 const HOLES=[[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466],[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185]];
 function fill(mask,w,h,points,value){
  const ys=points.map(p=>p.y*h),y0=Math.max(0,Math.floor(Math.min(...ys))),y1=Math.min(h-1,Math.ceil(Math.max(...ys)));
  for(let y=y0;y<=y1;y++){const at=y+.5,hits=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],ay=a.y*h,by=b.y*h;if(ay<=at===by<=at)continue;hits.push((a.x+(b.x-a.x)*(at-ay)/(by-ay))*w);}
   hits.sort((a,b)=>a-b);for(let k=0;k+1<hits.length;k+=2)for(let x=Math.max(0,Math.ceil(hits[k]-.5));x<=Math.min(w-1,Math.floor(hits[k+1]-.5));x++)mask[y*w+x]=value;}
 }
 // Da của từng khuôn mặt: trong viền mặt, là da theo bản nhận diện, bỏ mắt, môi, tóc. Mặt quá nhỏ thì không đủ điểm để đo.
 function faceMasks({faces=[],maps=null,width:w,height:h,gone=null}){
  const out=[];
  for(const points of faces){
   if(!(points?.length>=468))continue;const mask=new Uint8Array(w*h);fill(mask,w,h,OVAL.map(i=>points[i]),1);for(const hole of HOLES)fill(mask,w,h,hole.map(i=>points[i]),0);
   let area=0,whole=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!mask[i])continue;whole++;if(gone?.[i]){mask[i]=0;continue;}
    if(maps?.skin){const m=Math.min(maps.height-1,(y+.5)*maps.height/h|0)*maps.width+Math.min(maps.width-1,(x+.5)*maps.width/w|0);if(maps.skin[m]<110||maps.hair&&maps.hair[m]>140){mask[i]=0;continue;}}area++;}
   if(area>=40&&area>.25*whole)out.push({mask,area});
  }
  return out;
 }
 /* full: dấu tính cho mặt (cả hiệu ứng nắng). frame: dấu tính cho toàn ảnh (đã bỏ hiệu ứng nắng). skip: đèn, mặt trời, đốm.
    baseline: bộ lọc cố ý sáng thì chỗ chính bộ lọc làm trắng không tính cho toàn ảnh. */
 function report({marks,frame=marks,faces=[],skip=null,baseline=null}){
  const n=marks.length,out={faces:faces.map(({mask,area})=>{let full=0,part=0;for(let i=0;i<n;i++)if(mask[i]){if(marks[i]===2)full++;else if(marks[i]===1)part++;}return{full:full>=3?100*full/area:0,part:100*part/area,area};}),frameFull:0,framePart:0};
  let full=0,part=0;for(let i=0;i<n;i++){if(skip?.[i]||baseline?.[i]===3)continue;if(frame[i]===2)full++;else if(frame[i]===1)part++;}
  out.frameFull=100*full/n;out.framePart=100*part/n;out.faceFull=Math.max(0,...out.faces.map(f=>f.full));out.facePart=Math.max(0,...out.faces.map(f=>f.part));return out;
 }
 // 'face' | 'frame' | null
 const verdict=(r,limits=LIMITS)=>r.faceFull>limits.faceFull||r.facePart>limits.facePart?'face':r.frameFull>limits.frameFull?'frame':null;
 // Đã chọn "Giữ nguyên" ở mức `kept`: chỉ nói lại khi một số vừa vượt mức cảnh báo vừa nặng hơn hẳn.
 const worse=(r,kept)=>!kept||['faceFull','facePart','frameFull'].some(k=>r[k]>LIMITS[k]&&r[k]>WORSE*Math.max(LIMITS[k],kept[k]||0));

 // ---- Trạng thái chỉnh dùng khi đo
 const less=(p,keys)=>{const out={...p};for(const k of keys)if(k in out)out[k]=0;return out;};
 const plain=p=>({...less(p,TEXTURE),frame:'none',stamp:false,adjustRegionShow:false,toneLocalShow:false,brushShowMask:false});
 const sunny=p=>SUN.some(k=>Math.abs(Number(p?.[k])||0)>.001),sunless=p=>less(p,SUN);
 // Chỉ còn bộ lọc: thông số nào người dùng kéo sáng hơn bộ lọc thì trả về mức của bộ lọc.
 function filterOnly(p,preset={}){const out={...p};for(const k of LIFTS){const v=Number(out[k])||0,own=Number(preset?.[k])||0;if(v>own)out[k]=own;}if(Array.isArray(out.brushStrokes)&&!out.brushEV)out.brushStrokes=[];return out;}
 function eased(p,share){if(!(share>0))return p;const out={...p};for(const k of TRIMMED)if(Number(out[k])>0)out[k]=out[k]*(1-share);return out;}


 /* v237: đo dưới lớp màu phim. Phơi sáng cháy trắng TRƯỚC khi phim nhuộm màu, nên đo ảnh chỉ còn phần tay kéo: bỏ màu, giữ
    phần sáng người dùng thêm so với bộ lọc. Bộ lọc tự nó không bao giờ bị tính ở đây. */
 const HAND=['toneExposure','toneBrightness','toneHighlights','toneShadows','toneWhites','toneBlacks','filmExp','contrast','glow','halation','flash','fill','gloss','rescueLight','rescueFace'];
 const SIGNED=['toneExposure','toneBrightness','toneHighlights','toneShadows','toneWhites','toneBlacks','contrast','rescueFace'];
 const local=k=>k.startsWith('toneLocal')||k.startsWith('brush')||k.startsWith('adjustRegion');
 const on=v=>Math.abs(Number(v)||0)>.001;
 const tinted=(p,keys)=>keys.some(k=>on(p?.[k])&&!HAND.includes(k)&&!SUN.includes(k)&&!TEXTURE.includes(k)&&!local(k));
 // `bare`: cùng trạng thái đã xóa mọi hiệu ứng.
 function handOnly(p,preset,bare){
  const out={...bare,rayBasePreset:'goc',rgAtmos:'off'};for(const k of Object.keys(p))if(local(k))out[k]=p[k];
  for(const k of HAND){if(!(k in p))continue;const net=(Number(p[k])||0)-(Number(preset?.[k])||0);out[k]=SIGNED.includes(k)?net:Math.max(0,net);}
  return out;
 }
 function pale(data){const out=new Uint8Array(data.length>>2);for(let i=0,j=0;i<out.length;i++,j+=4)out[i]=data[j]>=PALE&&data[j+1]>=PALE&&data[j+2]>=PALE?1:0;return out;}
 function buried(marks,under,white,data){for(let i=0,j=0;i<marks.length;i++,j+=4)if(under[i]===3&&!white[i]&&Math.max(data[j],data[j+1],data[j+2])>=FILM_WHITE)marks[i]=2;return marks;}

 // ---- Đèn chiếu riêng vào mặt và người ("Sáng mặt & người", "Flash mặt" của AI Cứu sáng)
 const lit=p=>Number(p?.rescueFace)>.001||Number(p?.rayRecovery?.flash)>.001&&Number(p.rayRecoveryAmount??1)>.001;
 function dimmed(p,share){if(!(share>0)||!lit(p))return p;const out={...p};if(out.rescueFace>0)out.rescueFace*=1-share;if(out.rayRecovery?.flash>0)out.rayRecovery={...out.rayRecovery,flash:out.rayRecovery.flash*(1-share)};return out;}
 const faceOk=(r,limits=AIM)=>r.faceFull<=limits.faceFull&&r.facePart<=limits.facePart,faceLoad=r=>r.faceFull/LIMITS.faceFull+r.facePart/LIMITS.facePart;

 // ---- Làm mềm vùng sáng
 function box(p,w,h,r){
  const a=new Float32Array(p.length),out=new Float32Array(p.length);
  for(let y=0;y<h;y++){let s=0;const o=y*w;for(let x=-r;x<=r;x++)s+=p[o+clamp(x,0,w-1)];for(let x=0;x<w;x++){a[o+x]=s/(2*r+1);s+=p[o+Math.min(w-1,x+r+1)]-p[o+Math.max(0,x-r)];}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=a[clamp(y,0,h-1)*w+x];for(let y=0;y<h;y++){out[y*w+x]=s/(2*r+1);s+=a[Math.min(h-1,y+r+1)*w+x]-a[Math.max(0,y-r)*w+x];}}
  return out;
 }
 function resize(p,w,h,W,H){
  const out=new Float32Array(W*H);
  for(let y=0;y<H;y++){const fy=clamp((y+.5)*h/H-.5,0,h-1),y0=fy|0,y1=Math.min(h-1,y0+1),ty=fy-y0;for(let x=0;x<W;x++){const fx=clamp((x+.5)*w/W-.5,0,w-1),x0=fx|0,x1=Math.min(w-1,x0+1),tx=fx-x0;out[y*W+x]=(p[y0*w+x0]*(1-tx)+p[y0*w+x1]*tx)*(1-ty)+(p[y1*w+x0]*(1-tx)+p[y1*w+x1]*tx)*ty;}}
  return out;
 }
 // SPREAD: khối sáng nhỏ hơn cỡ này (gò má, nếp áo, gợn mây) là chi tiết và được giữ. EDGE: chênh sáng từ cỡ này trở lên là viền.
 const SPREAD=.045,EDGE=.008;
 /* Bản đồ nhỏ đi cùng một tấm ảnh: tách "nền sáng" khỏi "chi tiết" (lọc giữ viền), chỗ nào là da, chỗ nào là đèn/mặt trời.
    Bốn số mỗi điểm: a, b (nền sáng = a·v + b với v là kênh cao nhất), da 0–1, giữ nguyên 0–1. */
 function map({data,width:w,height:h,maps=null,lamps=null}){
  const n=w*h,v=new Float32Array(n),vv=new Float32Array(n);for(let i=0,j=0;i<n;i++,j+=4){const m=Math.max(data[j],data[j+1],data[j+2])/255;v[i]=m;vv[i]=m*m;}
  const r=Math.max(2,Math.round(SPREAD*Math.max(w,h))),mean=box(v,w,h,r),square=box(vv,w,h,r),a=new Float32Array(n),b=new Float32Array(n);
  for(let i=0;i<n;i++){const spread=Math.max(0,square[i]-mean[i]*mean[i]);a[i]=spread/(spread+EDGE);b[i]=mean[i]*(1-a[i]);}
  const A=box(a,w,h,r),B=box(b,w,h,r),skin=maps?.skin?box(resize(maps.skin,maps.width,maps.height,w,h),w,h,1):null,hold=lamps?box(box(Float32Array.from(lamps),w,h,2),w,h,2):null,cells=new Float32Array(4*n);
  for(let i=0,j=0;i<n;i++,j+=4){cells[j]=A[i];cells[j+1]=B[i];cells[j+2]=skin?smooth(.12,.5,skin[i]/255):0;cells[j+3]=hold?smooth(.15,.6,hold[i]):0;}
  return{width:w,height:h,cells,skin:!!skin};
 }
 /* Đường cong: dưới điểm gối giữ y nguyên, trên đó cong dần và dừng ở trần `top`. Độ dốc còn lại ở đỉnh là 1/BEND²; DETAIL là phần chi tiết nhỏ được giữ. */
 const BEND=2.6,DETAIL=.85,ROOM=.05,kneeOf=top=>Math.max(0,top-(1-top)/(BEND-1));
 function curve(value,top){const knee=kneeOf(top);if(value<=knee)return value;const t=Math.min(1,(value-knee)/(1-knee));return knee+(top-knee)*BEND*t/(1+(BEND-1)*t);}
 /* image: {data,width,height} là một dải của ảnh, bắt đầu ở hàng y0 của khung frameWidth × frameHeight.
    top: trần mới của vùng sáng (1 là không đụng tới), chung cho cả ảnh nên không có mảng hay viền giữa da, áo và nền.
    Chỉ có thể tối đi, không bao giờ sáng lên; tỉ lệ ba kênh giữ nguyên nên da không xám và không đổi màu. */
 function soften(image,m,{top=1,frameWidth=image.width,frameHeight=image.height,y0=0}={}){
  if(!(top<1))return false;const data=image.data,W=image.width,H=image.height,w=m.width,h=m.height,cells=m.cells,row=new Float32Array(4*w),deep=top-ROOM,knee=kneeOf(deep),floor=(Math.max(0,knee-.25)*255)|0;let changed=false;
  const x0=new Int32Array(W),tx=new Float32Array(W);for(let x=0;x<W;x++){const f=clamp((x+.5)*w/frameWidth-.5,0,w-1);x0[x]=Math.min(w-1,f|0);tx[x]=f-x0[x];}
  for(let y=0;y<H;y++){
   const f=clamp((y+y0+.5)*h/frameHeight-.5,0,h-1),r0=(f|0)*4*w,r1=Math.min(h-1,(f|0)+1)*4*w,ty=f-(f|0);for(let k=0;k<row.length;k++)row[k]=cells[r0+k]+(cells[r1+k]-cells[r0+k])*ty;
   for(let x=0,j=y*W*4;x<W;x++,j+=4){
    const R=data[j],G=data[j+1],B=data[j+2],most=R>G?(R>B?R:B):(G>B?G:B);if(most<=floor)continue;
    const c=x0[x]*4,d=c+4<row.length?c+4:c,t=tx[x],keep=row[c+3]+(row[d+3]-row[c+3])*t;if(keep>.995)continue;
    const v=most/255,near=smooth(knee-.25,knee,v);if(near<=0)continue;const base=clamp((row[c]+(row[d]-row[c])*t)*v+row[c+1]+(row[d+1]-row[c+1])*t,0,1);
    // Nền sáng đi theo đường cong và dừng dưới trần một khoảng ROOM; khoảng đó dành cho nếp áo, gợn mây cộng lại gần như nguyên vẹn.
    const slope=base<=knee?1:1/(1+(BEND-1)*Math.min(1,(base-knee)/(1-knee)))**2;let out=curve(base,deep)+(v-base)*(slope+DETAIL*(1-slope));if(out>deep){const u=(out-deep)/ROOM;out=deep+ROOM*u/(1+u);}
    out=v+(Math.min(v,out)-v)*near*(1-keep);const gain=out/v;if(gain>.9995)continue;
    // Như phim: áo trắng, mây, nước lóa (gần như không màu) càng sát trần càng về trắng, để ám nhẹ của ảnh gốc không lộ ra. Da thì không.
    let white=0;const tint=(most-(R<G?(R<B?R:B):(G<B?G:B)))/most;if(tint<.16&&base>knee)white=.7*(1-row[c+2]-(row[d+2]-row[c+2])*t)*smooth(.16,.05,tint)*smooth(0,.6,(base-knee)/(1-knee))*near*(1-keep);
    // Nhiễu nửa mức để trời và tường không hiện bậc khi bước sau kéo sáng lên.
    let s=Math.imul(x+1,374761393)^Math.imul(y+y0+1,668265263);s=Math.imul(s^s>>>13,1274126177);const dither=((s^s>>>16)>>>0)/4294967296,peak=most*gain;
    data[j]=R*gain+(peak-R*gain)*white+dither;data[j+1]=G*gain+(peak-G*gain)*white+dither;data[j+2]=B*gain+(peak-B*gain)*white+dither;changed=true;
   }
  }
  return changed;
 }

 // Lớp phủ "Xem chỗ cháy": đỏ là cháy hẳn, cam là cháy một phần.
 function paint(marks){const out=new Uint8ClampedArray(marks.length*4);for(let i=0,j=0;i<marks.length;i++,j+=4)if(marks[i]===2){out[j]=236;out[j+1]=34;out[j+2]=46;out[j+3]=222;}else if(marks[i]===1){out[j]=255;out[j+1]=150;out[j+2]=20;out[j+3]=222;}return out;}

 return{CLIP,LIMITS,AIM,WORSE,TRIMS,TRIMMED,FILM_WHITE,PALE,DIM,SHARE,HAND,BRIGHT,SIDE,MAP,LOWEST,LIFTS,SUN,TEXTURE,size,levels,fresh,faceMasks,report,verdict,worse,plain,sunny,sunless,filterOnly,eased,tinted,handOnly,pale,buried,lit,dimmed,faceOk,faceLoad,map,curve,kneeOf,soften,paint};
});
