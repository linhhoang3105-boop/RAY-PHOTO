/* RAY "Nắng chiếu người" (v207): một vệt nắng chủ động chiếu thẳng vào chủ thể, như nắng chiều lọt qua khe nhà.
   - AI tìm người (vùng người dùng chung của RAY). Vệt nắng nhắm vào nửa trên của người (đầu, vai), rộng vừa ôm người;
     người dùng xoay hướng nắng, đổi độ rộng, dời vệt sang hai bên, làm mềm mép.
   - Trong vệt: nắng ấm vàng cam, sáng hơn, nhạt dần về phía xa nguồn sáng. Ngoài vệt: cảnh chìm vào bóng râm tối,
     lạnh xanh két (ánh trời), bớt màu, vẫn giữ chi tiết (nhân tuyến tính, không bệt đen).
   - Bóng đổ: dáng người in xuống đất theo hướng nắng, dài gấp rưỡi người, mép bóng nhòe dần khi xa chân. Chỉ khi thấy
     chân/chỗ ngồi (người không chạm mép dưới ảnh) và nắng chiếu từ phía sau/trên xuống. Bóng chỉ lấy đi nắng trong vệt.
   - Ánh sáng tính tuyến tính rồi cuộn vai mềm (không cháy bệt). Cường độ 0 thì không đổi một điểm ảnh nào.
   Không dùng DOM; chạy được trong trang, worker và Node. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RaySunShaftCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const VERSION=1,GRID=384,SPILL=.09;
 const defaults={rayShaft:0,rayShaftAngle:-15,rayShaftWidth:.5,rayShaftShift:0,rayShaftSoft:.35,rayShaftDark:.7,rayShaftWarm:.65,rayShaftShadow:.7};
 const limits={rayShaft:[0,1],rayShaftAngle:[-180,180],rayShaftWidth:[0,1],rayShaftShift:[-1,1],rayShaftSoft:[0,1],rayShaftDark:[0,1],rayShaftWarm:[0,1],rayShaftShadow:[0,1]};
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const num=(v,key)=>{const n=Number(v),[a,b]=limits[key];return Number.isFinite(n)?clamp(n,a,b):defaults[key];};
 const TO_LINEAR=new Float32Array(256);for(let i=0;i<256;i++){const s=i/255;TO_LINEAR[i]=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;}
 const STEPS=4096,TO_SRGB=new Uint8ClampedArray(STEPS+1);for(let i=0;i<=STEPS;i++){const v=i/STEPS;TO_SRGB[i]=Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));}
 function settings(p){const s={};for(const k of Object.keys(defaults))s[k.replace(/^rayShaft/,'').toLowerCase()||'amount']=num(p?.[k],k);return s;}
 const active=p=>num(p?.rayShaft,'rayShaft')>.001;

 // Three box passes ≈ a Gaussian of the given sigma; O(n) whatever the radius.
 function boxPass(src,dst,w,h,r,horizontal){
  const span=2*r+1;
  if(horizontal)for(let y=0;y<h;y++){const o=y*w;let s=0;for(let k=-r;k<=r;k++)s+=src[o+clamp(k,0,w-1)];for(let x=0;x<w;x++){dst[o+x]=s/span;s+=src[o+Math.min(w-1,x+r+1)]-src[o+Math.max(0,x-r)];}}
  else for(let x=0;x<w;x++){let s=0;for(let k=-r;k<=r;k++)s+=src[clamp(k,0,h-1)*w+x];for(let y=0;y<h;y++){dst[y*w+x]=s/span;s+=src[Math.min(h-1,y+r+1)*w+x]-src[Math.max(0,y-r)*w+x];}}
 }
 function blur(plane,w,h,sigma){
  const r=Math.max(0,Math.round(Math.sqrt(sigma*sigma+.25)-.5));if(!r)return Float32Array.from(plane);
  let a=Float32Array.from(plane),b=new Float32Array(plane.length);
  for(let pass=0;pass<3;pass++){boxPass(a,b,w,h,r,true);boxPass(b,a,w,h,r,false);}
  return a;
 }
 // Area downscale of a 0–255 plane to the grid, as 0–1 floats.
 function plane(data,W,H,w,h){
  const out=new Float32Array(w*h);
  for(let y=0;y<h;y++){const y0=Math.floor(y*H/h),y1=Math.max(y0+1,Math.floor((y+1)*H/h));for(let x=0;x<w;x++){const x0=Math.floor(x*W/w),x1=Math.max(x0+1,Math.floor((x+1)*W/w));let s=0,n=0;for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){s+=data[yy*W+xx];n++;}out[y*w+x]=s/n/255;}}
  return out;
 }
 // The person, measured once per photo (cached by the caller): grid mask of the main subject, and where the feet/seat
 // touch the ground. The main subject is the largest, most central person; people standing with them (a couple, a
 // group) join in; passers-by in the background stay in the shade.
 function base(maps,extra){
  const W=maps?.width,H=maps?.height;if(!Number.isInteger(W)||!Number.isInteger(H)||W<2||H<2||maps.foreground?.length!==W*H)return null;
  const k=Math.min(1,GRID/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),n=w*h;
  const all=plane(maps.foreground,W,H,w,h);let any=0;
  for(let i=0;i<n;i++){all[i]=smooth(.38,.62,all[i]);any+=all[i];}
  if(any<n*.002)return null;
  // Connected people (4-neighbour) on the grid.
  const label=new Int32Array(n).fill(-1),parts=[],stack=new Int32Array(n);
  for(let i=0;i<n;i++){if(all[i]<=.5||label[i]>=0)continue;const id=parts.length,c={id,area:0,x0:w,y0:h,x1:-1,y1:-1,sx:0,sy:0};let sp=0;stack[sp++]=i;label[i]=id;
   while(sp){const j=stack[--sp],x=j%w,y=(j-x)/w;c.area++;c.sx+=x;c.sy+=y;if(x<c.x0)c.x0=x;if(x>c.x1)c.x1=x;if(y<c.y0)c.y0=y;if(y>c.y1)c.y1=y;
    for(const m of [x>0?j-1:-1,x<w-1?j+1:-1,y>0?j-w:-1,y<h-1?j+w:-1])if(m>=0&&label[m]<0&&all[m]>.5){label[m]=id;stack[sp++]=m;}}
   parts.push(c);}
  if(!parts.length)return null;
  const score=c=>c.area*(1-.7*Math.min(1,Math.hypot(c.sx/c.area/w-.5,c.sy/c.area/h-.5)/.6));
  const main=parts.reduce((a,c)=>score(c)>score(a)?c:a),mh=Math.max(1,main.y1-main.y0);
  const keep=new Uint8Array(parts.length);
  for(const c of parts){const gap=Math.max(0,Math.max(c.x0-main.x1,main.x0-c.x1)),overlap=Math.min(c.y1,main.y1)-Math.max(c.y0,main.y0);
   keep[c.id]=c===main||(c.area>=.3*main.area&&gap<.5*mh&&overlap>=.3*Math.min(mh,c.y1-c.y0))?1:0;}
  // Soft edges of kept people (pixels between 0 and 0.5) follow the nearest kept body.
  const hard=new Float32Array(n);for(let i=0;i<n;i++)hard[i]=label[i]>=0&&keep[label[i]]?1:0;
  const near=blur(hard,w,h,1.5),mask=new Float32Array(n);for(let i=0;i<n;i++)mask[i]=all[i]*clamp(hard[i]?1:near[i]*3);
  let top=h,bottom=-1;
  // Lowest person pixel of each column, then a ground line: the lowest over a neighbourhood, so an arm held out
  // casts its shadow from the feet, not from the arm itself. People side by side each stand on their own feet.
  const low=new Int32Array(w).fill(-1);
  for(let x=0;x<w;x++)for(let y=h-1;y>=0;y--)if(mask[y*w+x]>.5){low[x]=y;break;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]>.5){if(y<top)top=y;if(y>bottom)bottom=y;}
  if(bottom<0)return null;
  const R=Math.max(2,Math.round(.08*w)),ground=new Float32Array(w).fill(-1);
  for(let x=0;x<w;x++){if(low[x]<0)continue;let g=low[x];for(let u=Math.max(0,x-R);u<=Math.min(w-1,x+R);u++)if(low[u]>g)g=low[u];ground[x]=g;}
  // Feet visible: the person stops clearly above the bottom edge, and the lowest part is narrow (legs, shoes, a seat)
  // rather than a whole torso cut by the frame or a white border (a half-body portrait has no ground in the frame).
  const rowWidth=y=>{let n=0;for(let x=0;x<w;x++)if(mask[y*w+x]>.5)n++;return n;};let widest=0;for(let y=top;y<=bottom;y++)widest=Math.max(widest,rowWidth(y));
  let foot=0;const tail=Math.max(1,Math.round(.06*(bottom-top)));for(let y=bottom-tail+1;y<=bottom;y++)foot=Math.max(foot,rowWidth(y));
  // With the body pose (RAY's shared recognition): knees in the frame mean a full or three-quarter figure standing or
  // sitting on ground the photo shows (feet cut by the frame included); a half-body portrait shows no knees.
  let legs=0,head=0,hips=0;
  for(const pose of Array.isArray(extra?.poses)?extra.poses:[]){
   if(!Array.isArray(pose)||pose.length<29)continue;
   const inside=[0,11,12].filter(k=>{const q=pose[k];if(!q)return false;const gx=Math.floor(q.x*w),gy=Math.floor(q.y*h);return gx>=0&&gy>=0&&gx<w&&gy<h&&mask[gy*w+gx]>.3;}).length;if(inside<2)continue;
   for(const k of [25,26]){const q=pose[k];if(q&&q.y<.99&&q.x>0&&q.x<1)legs=Math.max(legs,smooth(.4,.7,Number(q.visibility)||0));}
   const l=pose[11],r=pose[12];if(l&&r)head=Math.max(head,Math.hypot((l.x-r.x)*w,(l.y-r.y)*h)/2.2);
   const hl=pose[23],hr=pose[24];if(hl&&hr&&Math.min(Number(hl.visibility)||0,Number(hr.visibility)||0)>.5&&hl.y<1&&hr.y<1)hips=Math.max(hips,(hl.y+hr.y)/2*h);
  }
  const feet=Math.max(smooth(.012,.04,(h-1-bottom)/h)*(1-smooth(.6,.85,widest?foot/widest:1)),legs);
  if(!head){for(let y=top;y<=bottom;y++){const rw=rowWidth(y);if(y-top>1.25*Math.max(head,3))break;if(rw>head)head=rw;}}
  const skin=maps.skin?.length===W*H?plane(maps.skin,W,H,w,h):null;
  return{version:VERSION,width:w,height:h,mask,top,bottom,ground,feet,head,hips,skin,people:parts.length};
 }
 // Light geometry for the current settings, in frame units (0–1 of width/height scaled to a square of the long side).
 function aim(b,s){
  const w=b.width,h=b.height,D=Math.max(w,h),a=s.angle*Math.PI/180,dx=-Math.sin(a),dy=Math.cos(a),nx=-dy,ny=dx;
  // Aim point: the upper part of the person (head and shoulders), where the eye goes first.
  const span=Math.max(1,b.bottom-b.top),cut=b.top+.42*span;let sx=0,sy=0,sw=0;
  for(let y=b.top;y<=Math.min(h-1,cut);y++)for(let x=0;x<w;x++){const m=b.mask[y*w+x];if(m>.3){sx+=m*(x+.5);sy+=m*(y+.5);sw+=m;}}
  if(!sw)return null;
  const ax=sx/sw,ay=sy/sw;
  // Width: how wide the upper body is across the beam (5th–95th percentile), so the light just holds the person.
  // The whole body is used when it is not much wider than head and shoulders (standing, walking); otherwise (a close
  // portrait, knees drawn up) the light holds the head and shoulders.
  const upper=[],full=[];for(let y=b.top;y<=b.bottom;y++)for(let x=0;x<w;x++)if(b.mask[y*w+x]>.5){const r=(x+.5-ax)*nx+(y+.5-ay)*ny;full.push(r);if(y<=cut)upper.push(r);}
  const q=(list,t)=>{list.sort((p,q)=>p-q);return list.length?list[Math.min(list.length-1,Math.floor(t*(list.length-1)))]:0;};
  const u0=q(upper,.05),u1=q(upper,.95),f0=q(full,.04),f1=q(full,.96),wide=(f1-f0)>1.5*(u1-u0);
  const lo=wide?u0:f0,hi=wide?u1:f1,mid=(lo+hi)/2,ext=Math.max((hi-lo)/2,.04*D),half=clamp(ext*(.85+1.3*s.width),.045*D,.48*D);
  const cx=ax+nx*(mid+s.shift*half),cy=ay+ny*(mid+s.shift*half);
  // Where the light enters: just before the person on the sun's side. The beam lights the person and the ground beyond,
  // not a stripe through the sky behind (sunlight shows only where it falls on something).
  const along=[];for(let y=b.top;y<=b.bottom;y++)for(let x=0;x<w;x++)if(b.mask[y*w+x]>.5)along.push(((x+.5-ax)*dx+(y+.5-ay)*dy)/D);
  along.sort((p,q)=>p-q);const t0=along.length?along[Math.floor(.03*(along.length-1))]:0,t1=along.length?along[Math.floor(.97*(along.length-1))]:0,len=Math.max(.05,t1-t0);
  return{dx,dy,nx,ny,cx:cx/w,cy:cy/h,half:half/D,soft:(.006+.07*s.soft)*(.6+.8*half/D/.2),start:t0-.12*len-.015,ramp:.1*len+.03};
 }
 // Cast shadow on the grid: each person pixel is laid down on the ground along the light, as long as 1.5× its height.
 // Shear model: a point h above the ground line lands at foot + h·k·(dx, dy'); horizontal offsets stay put.
 function castShadow(b,s){
  const w=b.width,h=b.height,D=Math.max(w,h),a=s.angle*Math.PI/180;let dx=-Math.sin(a),dy=Math.cos(a);
  const behind=smooth(-.25,.25,dy)*b.feet;if(!(behind>.01)||!(s.shadow>.001))return null;
  // Seen from the camera the ground recedes: a sideways sun still throws the shadow a little towards the camera.
  if(dy<.35){dy=.35;const l=Math.hypot(dx,dy);dx/=l;dy/=l;}
  const k=1.5,S=new Float32Array(w*h),far=new Float32Array(w*h),steps=Math.max(1,Math.ceil(k*1.4));
  for(let x=0;x<w;x++){const g=b.ground[x];if(g<0)continue;
   for(let y=b.top;y<=g;y++){const m=b.mask[y*w+x];if(m<.05)continue;
    for(let t=0;t<steps;t++){const hh=(g-y+t/steps)*k,px=x+.5+hh*dx,py=g+.5+hh*dy;if(px<0||py<0||px>=w||py>=h)continue;
     const xi=Math.floor(px),yi=Math.floor(py),j=yi*w+xi;if(m>S[j]){S[j]=m;far[j]=hh/D;}}}}
  // Penumbra: sharp at the feet, softer far away (blend of a sharp and a soft blur by distance).
  const a1=blur(S,w,h,.0035*D),a2=blur(S,w,h,.014*D),fb=blur(far,w,h,.01*D),out=new Float32Array(w*h);
  for(let i=0;i<w*h;i++){const t=smooth(0,.35,fb[i]);out[i]=clamp((a1[i]*(1-t)+a2[i]*t)*(1-.35*t))*(1-b.mask[i])*behind;}
  return out;
 }
 // matte (optional): a RayRimLightCore.base() result for this photo — the person outline snapped to the real edges, with
 // the guided filter's linear model (coef) that rebuilds a sharp matte from the frame's own pixels at any size.
 function field(src,p,matte,image){
  const b=src?.mask&&src.ground?src:base(src);if(!b)return null;
  const s=settings(p),g=aim(b,s);if(!g)return null;
  // How much sun the subject needs: a person standing in shade or against the light is lifted to a sunlit level
  // (direct sun does not care how dark the shade was); a person already in light gets the usual +0,7 stop.
  // The lift keeps the subject's own blacks (black cloth stays black, not muddy brown): only the tones above its darkest
  // part are raised.
  const t=tones(b,image);g.key=t.key;g.floor=t.floor;const f0=.85*t.floor;g.lift=clamp(Math.log2((.3-f0)/Math.max(.004,t.key-f0)),.7,2.2);
  // The subject, slightly feathered, at grid scale; below the horizon (about shoulder height of a standing person seen at
  // eye level) is ground the beam lands on; above it the backdrop is far away and catches only a little of the light.
  // The lit ground: from about the hips down (the ground at the subject's own depth, where the beam lands); higher up the
  // ground lies far behind and would not be in the beam.
  const span=Math.max(1,b.bottom-b.top),hz=b.hips>0?b.hips:b.top+.5*span;g.horizon=hz/b.height;g.band=Math.max(.02,.3*Math.max(4,b.bottom-hz)/b.height);
  g.feet=b.feet;
  // Which people the light is for (the main subject and those with them), widened a little so the sharp matte decides.
  const near=blur(b.mask,b.width,b.height,1.6),keep=new Float32Array(near.length);for(let i=0;i<near.length;i++)keep[i]=smooth(.08,.3,near[i]);
  const m=matte?.coef&&matte.width>1?{width:matte.width,height:matte.height,coef:matte.coef,mask:matte.mask}:null;
  // A little light scatters off the subject into the air right around it (soft, fades within ~3 % of the frame), so the
  // lit figure does not look cut out; further away the backdrop gets none (no lit column up the sky).
  const D=Math.max(b.width,b.height),halo=blur(keep,b.width,b.height,.07*D);
  return{version:VERSION,width:b.width,height:b.height,mask:b.mask,keep,halo,fg:t.fg,bg:t.bg,matte:m,subject:blur(b.mask,b.width,b.height,.9),shadow:castShadow(b,s),geo:g,settings:s};
 }
 // Tones of the subject and its surroundings, read from a small copy of the photo (any size):
 //  key   — median linear luminance of the skin when the photo shows it (a black gown or coat must not make the face
 //          glare), else of the brighter part of the body (0,2 when unknown);
 //  floor — the subject's darkest tones (5th percentile);
 //  fg/bg — grid planes of the subject's and the backdrop's local luminance next to every point of the outline, so a
 //          half-covered edge pixel can tell how much of its light comes from the person (a dark figure against bright
 //          sky: almost none, so it is not lit into a glowing line).
 function tones(b,image){
  const w=b.width,h=b.height,n=w*h,W=image?.width,H=image?.height,d=image?.data;
  if(!Number.isInteger(W)||!Number.isInteger(H)||W<1||H<1||!d||d.length<W*H*4)return{key:.2,floor:0,fg:null,bg:null};
  const lum=new Float32Array(n);
  for(let y=0;y<h;y++){const y0=Math.min(H-1,Math.floor(y*H/h)),y1=Math.max(y0+1,Math.min(H,Math.floor((y+1)*H/h)));
   for(let x=0;x<w;x++){const x0=Math.min(W-1,Math.floor(x*W/w)),x1=Math.max(x0+1,Math.min(W,Math.floor((x+1)*W/w)));let s=0,c=0;
    for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){const i=(yy*W+xx)*4;s+=.2126*TO_LINEAR[d[i]]+.7152*TO_LINEAR[d[i+1]]+.0722*TO_LINEAR[d[i+2]];c++;}
    lum[y*w+x]=s/c;}}
  const v=[],sk=[],core=[];
  for(let j=0;j<n;j++){if(b.mask[j]<.6)continue;v.push(lum[j]);if(b.skin&&b.skin[j]>.5)sk.push(lum[j]);if(b.mask[j]>.85)core.push(lum[j]);}
  const at=(list,t)=>{list.sort((p,q)=>p-q);return list[Math.min(list.length-1,Math.floor(t*list.length))];};
  const key=sk.length>=24?at(sk,.5):v.length>=16?at(v,.65):.2,floor=core.length>=16?Math.min(at(core,.05),.5*key):0;
  // Local means by normalised convolution: the person's inside, and the backdrop outside it.
  const D=Math.max(w,h),wf=new Float32Array(n),wb=new Float32Array(n),lf=new Float32Array(n),lb=new Float32Array(n);
  let sf=0,cf=0,sb=0,cb=0;
  for(let j=0;j<n;j++){wf[j]=smooth(.8,.97,b.mask[j]);wb[j]=1-smooth(.03,.2,b.mask[j]);lf[j]=lum[j]*wf[j];lb[j]=lum[j]*wb[j];sf+=lf[j];cf+=wf[j];sb+=lb[j];cb+=wb[j];}
  const mf=cf>0?sf/cf:key,mb=cb>0?sb/cb:key,r=.02*D,af=blur(lf,w,h,r),bf=blur(wf,w,h,r),ab=blur(lb,w,h,r),bb=blur(wb,w,h,r),fg=new Float32Array(n),bg=new Float32Array(n);
  for(let j=0;j<n;j++){const u=smooth(0,.05,bf[j]),q=smooth(0,.05,bb[j]);fg[j]=(bf[j]>1e-4?af[j]/bf[j]:mf)*u+mf*(1-u);bg[j]=(bb[j]>1e-4?ab[j]/bb[j]:mb)*q+mb*(1-q);}
  return{key,floor,fg,bg};
 }
 function sampler(planeData,w,h,W,H){
  const sx=w/W,sy=h/H;
  return(x,y)=>{const u=clamp((x+.5)*sx-.5,0,w-1),v=clamp((y+.5)*sy-.5,0,h-1),x0=Math.floor(u),y0=Math.floor(v),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),fx=u-x0,fy=v-y0,a=planeData[y0*w+x0],b=planeData[y0*w+x1],c=planeData[y1*w+x0],d=planeData[y1*w+x1];return(a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;};
 }
 const shoulder=v=>v<=.8?v:.8+.2*(1-Math.exp(-(v-.8)/.2));
 // Linear light colours, normalised to luminance 1: warm sun in the beam, cool sky light in the shade.
 function sunColor(warm){const c=[1,.95-.24*warm,.82-.42*warm],y=.2126*c[0]+.7152*c[1]+.0722*c[2];return c.map(v=>v/y);}
 function shadeColor(dark){const c=[1-.32*dark,1,1+.22*dark],y=.2126*c[0]+.7152*c[1]+.0722*c[2];return c.map(v=>v/y);}
 // How much sun reaches frame pixel (X,Y) of a W×H frame: inside the beam, minus the cast shadow.
 function beamAt(g,X,Y,W,H){
  const D=Math.max(W,H),px=(X+.5-g.cx*W)/D,py=(Y+.5-g.cy*H)/D,t=px*g.dx+py*g.dy,r=Math.abs(px*g.nx+py*g.ny);
  // The beam opens a little away from the gap it comes through, and fades past the subject.
  const half=g.half*(1+.22*t),soft=g.soft*(1+.5*Math.max(0,t));
  return(1-smooth(half-soft,half+soft,r))*(1-.45*smooth(-.1,.9,t))*smooth(g.start-g.ramp,g.start,t);
 }
 function bounds(f,W,H){return f?.geo?[0,0,W,H]:null;}
 // image: {data,width,height}, region at (x0,y0) of a frame W×H (preview or full size). Pixels change in place.
 function render(image,f,opts={}){
  const {frameWidth,frameHeight,x0=0,y0=0}=opts;if(!f?.geo)return 0;
  const s=opts.settings?{...f.settings,amount:opts.settings.amount,dark:opts.settings.dark,warm:opts.settings.warm,shadow:opts.settings.shadow}:f.settings,amount=clamp(Number(opts.amount??s.amount)||0);if(!(amount>.001))return 0;
  const W=frameWidth??image.width,H=frameHeight??image.height,iw=image.width,ih=image.height,data=image.data,g=f.geo;
  const shadowAt=f.shadow?sampler(f.shadow,f.width,f.height,W,H):null,subjectAt=f.subject?sampler(f.subject,f.width,f.height,W,H):()=>0,keepAt=f.keep?sampler(f.keep,f.width,f.height,W,H):null,haloAt=f.halo?sampler(f.halo,f.width,f.height,W,H):()=>0,fgAt=f.fg?sampler(f.fg,f.width,f.height,W,H):null,bgAt=f.bg?sampler(f.bg,f.width,f.height,W,H):null,
   coef=f.matte?f.matte.coef.map(c=>sampler(c,f.matte.width,f.matte.height,W,H)):null,sun=sunColor(s.warm),shade=shadeColor(s.dark*amount);
  // Shade: down to about −3 stops at full darkness, a little less saturated, cool. Sun: warm, +0,7 stop on the ground,
  // and on the subject up to a sunlit level (g.lift).
  const ambient=2**(-3.1*s.dark*amount),desat=.3*s.dark*amount,shadowK=s.shadow,tint=Math.min(1,amount*1.25);
  const amb=[0,1,2].map(c=>ambient*shade[c]),evG=.7*amount,evS=Math.max(.7,g.lift??.7)*amount,hiKey=Math.min(.3,1.6*(g.key??.2)),f0=.85*(g.floor||0);
  let changed=0;
  for(let y=0;y<ih;y++){const Y=y0+y;for(let x=0;x<iw;x++){const X=x0+x,i=(y*iw+x)*4;
   let L=beamAt(g,X,Y,W,H),sb=0;
   if(L>.002){
    // The subject takes the full beam: the sharp matte rebuilt from these very pixels when there is one. A half-covered
    // edge pixel is lit by the share of its light that comes from the person (against bright sky that share is small,
    // so the outline does not glow; against a dark backdrop the hair edge lights up with the person).
    // Around it only ground near the subject catches the light (when the photo shows the legs); the far backdrop (sky,
    // distant hills, the wall behind a close portrait) stays in the shade but for a faint spill: no slab behind the person.
    if(coef){const kp=keepAt(X,Y);if(kp>.01){const a=smooth(.2,.95,(coef[0](X,Y)*data[i]+coef[1](X,Y)*data[i+1]+coef[2](X,Y)*data[i+2])/255+coef[3](X,Y));
      if(fgAt){const fy=a*fgAt(X,Y)+1e-5,by=(1-a)*bgAt(X,Y);sb=kp*fy/(fy+by);}else sb=kp*a;}}else sb=smooth(.3,.8,subjectAt(X,Y));
    const ground=g.feet*smooth(g.horizon-g.band,g.horizon+g.band,(Y+.5)/H);const spill=SPILL*Math.min(1,1.6*haloAt(X,Y));L*=sb+(1-sb)*(spill+(1-spill)*ground);if(shadowAt)L*=1-shadowK*shadowAt(X,Y);}
   const R=TO_LINEAR[data[i]],G=TO_LINEAR[data[i+1]],B=TO_LINEAR[data[i+2]],Yl=.2126*R+.7152*G+.0722*B,ds=desat*(1-L);
   const r0=R+(Yl-R)*ds,g0=G+(Yl-G)*ds,b0=B+(Yl-B)*ds;
   let m0=amb[0],m1=amb[1],m2=amb[2];
   if(L>.002){
    // The extra lift goes to the subject's darker parts (a backlit face, shaded clothes); what is already bright (white
    // cloth, flowers, paper, hair catching the light) keeps most of its tone, so the sun never burns it to white.
    // Tones near the subject's own black point are raised less (k → 1 at the floor): contrast-keeping lift.
    const ws=sb*(1-.85*smooth(hiKey,.55,Yl)),ev=(evG+(evS-evG)*ws)*(1-.6*smooth(.3,.85,Yl)),fl=ws*f0,k=1+(2**ev-1)*(fl>0?Math.max(0,1-fl/Math.max(Yl,1e-6)):1);
    m0+=(1+(k*sun[0]-1)*tint-m0)*L;m1+=(1+(k*sun[1]-1)*tint-m1)*L;m2+=(1+(k*sun[2]-1)*tint-m2)*L;}
   const o=[r0*m0,g0*m1,b0*m2];
   for(let c=0;c<3;c++){const q=shoulder(o[c]);data[i+c]=q>=1?255:TO_SRGB[Math.max(0,Math.round(q*STEPS))];}
   changed++;}}
  return changed;
 }
 return{VERSION,GRID,defaults,limits,settings,active,blur,base,aim,castShadow,field,beamAt,bounds,render,sunColor,shadeColor};
});
