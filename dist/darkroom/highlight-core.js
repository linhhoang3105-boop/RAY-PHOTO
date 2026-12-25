/* RAY "Cứu cháy sáng" (v226, kéo mạnh hơn từ v242): phần tính toán, dùng chung cho trang, worker và test. Không dùng DOM.
   Bản đồ có hai đời: version 1 (v226) và 2 (v242). Nháp cũ không ghi đời nên vẫn dựng bằng đời 1, ra đúng tấm ảnh cũ từng điểm.
   Bước này chạy trên ảnh gốc, trước mọi hiệu ứng khác.
   - Đo (analyse): cháy hẳn = cả 3 kênh ≥ 250; cháy một phần = 1–2 kênh ≥ 250; sắp cháy = độ sáng ≥ 235. Đèn, mặt trời, đốm phản
     chiếu, mắt và khung trắng của ảnh quét được chừa ra. Kết quả là vài bản đồ nhỏ, mượt.
   - Áp (render): từng điểm ảnh tính bằng số thực tuyến tính theo các bản đồ đó, nên bản xem trước và bản lưu là một ảnh.
     · Độ sáng: tách nền và chi tiết bằng bộ lọc giữ biên (guided filter), chỉ nén nền bằng một đường cong đơn điệu. Chỗ sáng hơn
       trước thì sau vẫn sáng hơn, nên vùng cháy không thể tối hơn xung quanh, và mép người không có quầng.
     · Màu: kênh đã cháy được dựng lại theo tỉ lệ màu của điểm chưa cháy gần nhất cùng loại (da, tóc, áo, cảnh).
     · Cháy hẳn: không bịa chi tiết, chỉ ngả nhẹ theo màu viền, sáng dần vào giữa, thêm hạt bằng hạt của vùng quanh nó.
   - Điểm ảnh không sáng tới ngưỡng thì không bị đụng tới, giữ đúng từng bit. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayHighlightCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const VERSION=2,SIDE=960,MAP_SIDE=480,CLIP=250,NEAR=235,SOFT=236,PLANES=10,DEEP=11,RADIUS=.03,EPS=.005;
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t;
 const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,encode=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
 const LIN=new Float32Array(256);for(let i=0;i<256;i++)LIN[i]=linear(i/255);
 const STEPS=8192,DISPLAY=new Float32Array(STEPS+2),LINEAR=new Float32Array(STEPS+2);for(let i=0;i<=STEPS+1;i++){DISPLAY[i]=encode(i/STEPS);LINEAR[i]=linear(i/STEPS);}
 const table=(t,v)=>{const x=(v<=0?0:v>=1?1:v)*STEPS,i=x|0;return t[i]+(t[i+1]-t[i])*(x-i);},display=v=>table(DISPLAY,v),toLinear=v=>table(LINEAR,v);
 // How far a channel can no longer be trusted: 0 at 236, 1 at 250. A soft step, so a recovered patch has no rim.
 const LOST=new Float32Array(256);for(let i=0;i<256;i++)LOST[i]=smooth(SOFT,CLIP,i);
 // Inside a burnt patch of skin the step starts earlier (down to 206): lashes, brows and hair strands there have lost their red as well
 // and would turn green next to skin that got its colour back.
 const KEEP=new Float32Array(256);for(let i=0;i<256;i++)KEEP[i]=1-smooth(242,254,i);
 const EARLY=30,LOSTS=[];for(let k=0;k<=8;k++){const t=new Float32Array(256);for(let i=0;i<256;i++)t[i]=smooth(SOFT-EARLY*k/8,CLIP,i);LOSTS.push(t);}
 const lostTable=hot=>LOSTS[hot>=1?8:hot>0?hot*8+.5|0:0];
 const size=(W,H,side=SIDE)=>{const k=Math.min(1,side/Math.max(W,H));return{width:Math.max(2,Math.round(W*k)),height:Math.max(2,Math.round(H*k))};};

 // ---- Khối dựng chung
 function box(p,w,h,r){
  r=Math.max(1,Math.round(r));const t=new Float32Array(w*h),out=new Float32Array(w*h),n=2*r+1;
  for(let y=0;y<h;y++){const o=y*w;let s=p[o]*r;for(let i=0;i<r;i++)s+=p[o+Math.min(w-1,i)];for(let x=0;x<w;x++){s+=p[o+Math.min(w-1,x+r)];t[o+x]=s/n;s-=p[o+Math.max(0,x-r)];}}
  const sum=new Float64Array(w);for(let x=0;x<w;x++)sum[x]=t[x]*r;for(let i=0;i<r;i++){const o=Math.min(h-1,i)*w;for(let x=0;x<w;x++)sum[x]+=t[o+x];}
  for(let y=0;y<h;y++){const a=Math.min(h-1,y+r)*w,b=Math.max(0,y-r)*w,o=y*w;for(let x=0;x<w;x++){sum[x]+=t[a+x];out[o+x]=sum[x]/n;sum[x]-=t[b+x];}}
  return out;
 }
 const blur=(p,w,h,r)=>box(box(p,w,h,r),w,h,r);
 // Area average to a smaller plane; also used up to the same size.
 function shrink(p,W,H,w,h){
  if(W===w&&H===h)return Float32Array.from(p);const out=new Float32Array(w*h),kx=W/w,ky=H/h;
  for(let y=0;y<h;y++){const y0=y*ky,y1=Math.min(H,(y+1)*ky);for(let x=0;x<w;x++){const x0=x*kx,x1=Math.min(W,(x+1)*kx);let a=0,s=0;for(let v=Math.floor(y0);v<y1;v++){const q=Math.min(v+1,y1)-Math.max(v,y0);for(let u=Math.floor(x0);u<x1;u++){const m=q*(Math.min(u+1,x1)-Math.max(u,x0));a+=m*p[v*W+u];s+=m;}}out[y*w+x]=a/s;}}
  return out;
 }
 function sample(p,w,h,x,y){x=clamp(x,0,w-1);y=clamp(y,0,h-1);const x0=x|0,y0=y|0,x1=x0+1<w?x0+1:x0,y1=y0+1<h?y0+1:y0,fx=x-x0,fy=y-y0,a=p[y0*w+x0],b=p[y0*w+x1],c=p[y1*w+x0],d=p[y1*w+x1];return a+(b-a)*fx+(c-a+(a-b-c+d)*fx)*fy;}
 const resize=(p,w,h,W,H)=>{if(w===W&&h===H)return Float32Array.from(p);if(W<w)return shrink(p,w,h,W,H);const out=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)out[y*W+x]=sample(p,w,h,(x+.5)*w/W-.5,(y+.5)*h/H-.5);return out;};
 // Push–pull: every hole takes the weighted average of the nearest cells that do have a value. values: list of planes already multiplied by weight.
 function fill(values,weight,w,h){
  if(w<=1&&h<=1||w*h<=4){let s=0;for(const v of weight)s+=v;return values.map(p=>{let a=0;for(const v of p)a+=v;return new Float32Array(w*h).fill(s>1e-9?a/s:NaN);});}
  const W=Math.max(1,Math.ceil(w/2)),H=Math.max(1,Math.ceil(h/2)),cw=new Float32Array(W*H),cv=values.map(()=>new Float32Array(W*H));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,j=(y>>1)*W+(x>>1);cw[j]+=weight[i];for(let k=0;k<values.length;k++)cv[k][j]+=values[k][i];}
  // A cell that is full counts as one; an almost empty one keeps leaning on its parents.
  for(let j=0;j<cw.length;j++)if(cw[j]>1){const s=1/cw[j];cw[j]=1;for(const p of cv)p[j]*=s;}
  const up=fill(cv,cw,W,H);return values.map((p,k)=>{const out=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,q=Math.min(1,weight[i]),c=sample(up[k],W,H,(x+.5)/2-.5,(y+.5)/2-.5);out[i]=weight[i]>1e-9?p[i]/weight[i]*q+(q<1?c*(1-q):0):c;}return out;});
 }

 // ---- Đo
 // White rim of a scanned film frame or a story border: whole rows/columns of pure white at the edge are paper, not light.
 // Paper ends in one straight cut; a burnt sky that touches the edge fades out row by row and is not paper.
 function rim(clip,w,h){
  const top=[],left=[],row=y=>{let n=0;for(let x=0;x<w;x++)if(clip[y*w+x]===3)n++;return n/w;},col=x=>{let n=0;for(let y=0;y<h;y++)if(clip[y*w+x]===3)n++;return n/h;},far=f=>{let n=0,gap=0;const max=Math.round(.14*Math.max(w,h));for(let i=0;i<max&&gap<3;i++)if(f(i)>.8){n=i+1;gap=0;}else gap++;return n&&f(n+3)<.35?n+3:0;};
  top.push(far(row),far(i=>row(h-1-i)));left.push(far(col),far(i=>col(w-1-i)));return{top:top[0],bottom:top[1],left:left[0],right:left[1]};
 }
 // Lamps, the sun and glints: small, far brighter than what surrounds them. Returns discs/marks to leave alone.
 function lights(core,v,full,skin,person,w,h){
  const n=w*h,seen=new Uint8Array(n),mark=new Uint8Array(n),found=[],stack=new Int32Array(n),hist=new Uint32Array(256);
  const ring=(cells,x0,y0,x1,y1,inner,outer,id)=>{hist.fill(0);let c=0;const step=Math.max(1,Math.round(Math.sqrt((x1-x0+2*outer)*(y1-y0+2*outer)/9e3)));for(let y=Math.max(0,y0-outer);y<=Math.min(h-1,y1+outer);y+=step)for(let x=Math.max(0,x0-outer);x<=Math.min(w-1,x1+outer);x+=step){if(seen[y*w+x]===id)continue;if(inner&&x>=x0-inner&&x<=x1+inner&&y>=y0-inner&&y<=y1+inner)continue;hist[Math.min(255,Math.round(255*v[y*w+x]))]++;c++;}if(!c)return 255;let s=0;for(let i=0;i<256;i++){s+=hist[i];if(s>=c/2)return i;}return 255;};
  for(let i=0;i<n;i++)if(core[i]&&!seen[i]){
   let top=0,area=0,x0=w,y0=h,x1=0,y1=0,f=0,g=0,s=0,b=0,sx=0,sy=0;stack[top++]=i;seen[i]=1;const cells=[];
   while(top){const p=stack[--top],y=p/w|0,x=p-y*w;cells.push(p);area++;f+=full[p];g+=v[p]>.985?1:0;s+=skin?skin[p]:0;b+=person?person[p]:0;sx+=x;sy+=y;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,t=y+dy;if(u<0||t<0||u>=w||t>=h)continue;const q=t*w+u;if(core[q]&&!seen[q]){seen[q]=1;stack[top++]=q;}}}
   for(const p of cells)seen[p]=2;const share=area/n,bw=x1-x0+1,bh=y1-y0+1,solid=area/(bw*bh),isSkin=s/area>.45,isPerson=b/area>.5;let kind=null;
   if(!isSkin){
    const near=ring(cells,x0,y0,x1,y1,0,3+Math.round(.25*Math.sqrt(area)),2);
    if(share<=.00035&&near<172)kind='glint';
    else if(!isPerson&&share<.012&&solid<.4&&near<150)kind='glint';
    else if(!isPerson&&share<=.03&&(f/area>.2||g/area>.2&&solid>.55)){
     const r=Math.sqrt(area/Math.PI),far=ring(cells,x0,y0,x1,y1,Math.round(.5*r),Math.round(1.8*r)+6,2),aspect=Math.max(bw,bh)/Math.min(bw,bh);
     if(far<138)kind='lamp';
     else if(solid>.55&&aspect<1.8){
      // The sun in a bright sky: light falls off evenly all around it. A cloud does not.
      const cx=sx/area,cy=sy/area,at=k=>{const a=[];for(let j=0;j<24;j++){const x=Math.round(cx+Math.cos(j*Math.PI/12)*r*k),y=Math.round(cy+Math.sin(j*Math.PI/12)*r*k);if(x>=0&&y>=0&&x<w&&y<h)a.push(v[y*w+x]);}const m=a.reduce((q,z)=>q+z,0)/Math.max(1,a.length);return{m,sd:Math.sqrt(a.reduce((q,z)=>q+(z-m)**2,0)/Math.max(1,a.length)),n:a.length};},a=at(1.5),c=at(2.6);
      if(a.n>15&&a.m-c.m>.02&&1-a.m>.03&&a.sd<.45*(1-c.m)+.01)kind='sun';
     }
    }
   }
   for(const p of cells)seen[p]=3;if(!kind)continue;for(const p of cells)mark[p]=1;if(kind!=='glint')found.push({kind,x:sx/area,y:sy/area,r:1.5*Math.sqrt(area/Math.PI)+.35*Math.max(bw,bh)});else found.push({kind});
  }
  return{mark,found};
 }
 // Đèn, mặt trời, đốm phản chiếu của một ảnh bất kỳ (Cảnh báo cháy sáng dùng để không báo nhầm). → Uint8Array 0/1, hoặc null khi không có.
 function lamps({data,width:w,height:h,maps=null}){
  const n=w*h,v=new Float32Array(n),core=new Uint8Array(n),full=new Uint8Array(n);let any=false;
  for(let i=0,j=0;i<n;i++,j+=4){const r=data[j],g=data[j+1],b=data[j+2],c=(r>=CLIP)+(g>=CLIP)+(b>=CLIP);v[i]=display(.2126*LIN[r]+.7152*LIN[g]+.0722*LIN[b]);full[i]=c===3?1:0;core[i]=c>1||v[i]>.955?1:0;if(core[i])any=true;}
  if(!any)return null;const at=p=>{if(!maps||p?.length!==maps.width*maps.height)return null;const f=resize(p,maps.width,maps.height,w,h);for(let i=0;i<n;i++)f[i]/=255;return f;};
  const out=lights(core,v,full,at(maps?.skin),at(maps?.foreground),w,h);return out.found.length?out.mark:null;
 }
 const EYES=[[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]];
 /* input: {data (RGBA), width, height} at most 960 px, maps {width,height,skin,hair,foreground} 0–255 or null, faces [[{x,y}…]] 0..1.
    → plan: bản đồ nhỏ + số đo + mức tự tính. */
 function analyse({data,width:w,height:h,maps=null,faces=[],version=VERSION}){
  const deep=version>=2,planes_=deep?DEEP:PLANES;
  const n=w*h,Y=new Float32Array(n),v=new Float32Array(n),clip=new Uint8Array(n),near=new Uint8Array(n),lost=new Float32Array(n);
  for(let i=0,j=0;i<n;i++,j+=4){const r=data[j],g=data[j+1],b=data[j+2];Y[i]=.2126*LIN[r]+.7152*LIN[g]+.0722*LIN[b];v[i]=display(Y[i]);clip[i]=(r>=CLIP)+(g>=CLIP)+(b>=CLIP);near[i]=clip[i]===0&&.2126*r+.7152*g+.0722*b>=NEAR?1:0;lost[i]=Math.min(LOST[r],LOST[g],LOST[b]);}
  const at=p=>{if(!maps||p?.length!==maps.width*maps.height)return null;const f=resize(p,maps.width,maps.height,w,h);for(let i=0;i<n;i++)f[i]/=255;return f;},skin=at(maps?.skin),hair=at(maps?.hair),person=at(maps?.foreground);
  // Left alone: paper rim, light sources, glints, the eyes.
  const edge=rim(clip,w,h),off=new Float32Array(n),core=new Uint8Array(n),full=new Uint8Array(n);let paper=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(y<edge.top||y>=h-edge.bottom||x<edge.left||x>=w-edge.right){off[i]=1;if(clip[i])paper++;clip[i]=0;near[i]=0;continue;}full[i]=clip[i]===3?1:0;core[i]=clip[i]>1||v[i]>.955?1:0;}
  const lamp=lights(core,v,full,skin,person,w,h);
  // v242 – đèn thật thì quanh nó tối hẳn. Ô cửa sổ, khe rèm giữa bức tường sáng, khoảng trời cháy giữa mây thì không phải đèn: chừa ra sẽ thành đốm tròn sáng.
  if(deep){const ring=l=>{const s=[];for(let k=0;k<32;k++){const t=k*Math.PI/16,x=Math.round(l.x+Math.cos(t)*(1.8*l.r+6)),y=Math.round(l.y+Math.sin(t)*(1.8*l.r+6));if(x>=0&&y>=0&&x<w&&y<h)s.push(v[y*w+x]);}return s.sort((a,b)=>a-b)[s.length*3>>2]||0;};
   lamp.found=lamp.found.filter(l=>{if(l.kind==='glint'||l.r<=.014*Math.max(w,h))return true;const q=ring(l);if(q<.72)return true;const R=l.r+4;for(let y=Math.max(0,Math.floor(l.y-R));y<=Math.min(h-1,l.y+R);y++)for(let x=Math.max(0,Math.floor(l.x-R));x<=Math.min(w-1,l.x+R);x++)if(Math.hypot(x-l.x,y-l.y)<=R)lamp.mark[y*w+x]=0;return false;});}
  let lit=0;for(let i=0;i<n;i++)if(lamp.mark[i]){off[i]=1;if(clip[i])lit++;}
  const disc=(cx,cy,r)=>{for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(h-1,cy+r);y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(w-1,cx+r);x++){const q=1-smooth(.55,1,Math.hypot(x-cx,y-cy)/r),i=y*w+x;if(q>off[i])off[i]=q;}};
  for(const l of lamp.found)if(l.kind!=='glint')disc(l.x,l.y,l.r+4);
  const eyes=new Float32Array(n);for(const face of faces)for(const ids of EYES){const pts=ids.map(k=>face?.[k]).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)).map(p=>[p.x*w,p.y*h]);if(pts.length<8)continue;const y0=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[1])))),y1=Math.min(h-1,Math.ceil(Math.max(...pts.map(p=>p[1]))));for(let y=y0;y<=y1;y++){const xs=[];for(let k=0;k<pts.length;k++){const a=pts[k],b=pts[(k+1)%pts.length];if((a[1]>y+.5)!==(b[1]>y+.5))xs.push(a[0]+(y+.5-a[1])*(b[0]-a[0])/(b[1]-a[1]));}xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.max(0,Math.round(xs[k]-.5));x<=Math.min(w-1,Math.round(xs[k+1]-.5));x++)eyes[y*w+x]=1;}}
  // Glint marks reach one pixel further, with a soft rim, so the light around them is not cut.
  // Face points can sit a little low on a small face: an eye is only an eye where its surround is dark, or a blown patch of cheek would be kept.
  const spread=box(off,w,h,1),around=box(v,w,h,Math.max(2,.004*Math.max(w,h))),allow=new Float32Array(n);for(let i=0;i<n;i++)allow[i]=1-Math.max(smooth(.05,.55,spread[i]),eyes[i]*(1-smooth(.5,.68,around[i])));

  // Số đo trên phần được xử lý.
  let cf=0,cp=0,cn=0,sf=0,sp=0,sn=0,sa=0,bright=0,used=0;for(let i=0;i<n;i++){if(skin&&skin[i]>.5)sa++;if(off[i]>=1&&!lamp.mark[i])continue;used++;if(v[i]>.76)bright++;if(allow[i]<.5)continue;const s=skin&&skin[i]>.5;if(clip[i]===3){cf++;if(s)sf++;}else if(clip[i]){cp++;if(s)sp++;}else if(near[i]){cn++;if(s)sn++;}}
  const pct=x=>100*x/n,treat=(cf+cp)/n,skinShare=sa>.0006*n?(sf+sp)/sa:0,skinNear=sa>.0006*n?(sf+sp+sn)/sa:0,highKey=bright/Math.max(1,used)>.5;
  const burnt=treat>=.0006||skinShare>=.006&&sf+sp>=12||skinNear>=.08&&sf+sp+sn>=40||
   // v242: cả một mảng sát trắng mà chưa mất hẳn thì vẫn cứu, nhưng nhẹ tay (gentle); tường, áo trắng phơi đúng sáng thì để yên.
   deep&&cn/n>=.02;
  const gentle=deep?1-Math.max(smooth(0,.0006,treat),smooth(.02,.08,skinNear)):0;
  // Mức tự tính: đời 1 là 50–85, đời 2 là 60–95 (30–40 khi chỉ sát trắng mà chưa mất gì). Ảnh chủ ý sáng trắng thì nhẹ tay với cảnh.
  const area=smooth(-3.3,-1.1,Math.log10(Math.max(1e-6,treat+.35*cn/n))),harsh=clamp((cf+.35*cp)/Math.max(1,cf+cp+cn)),face=smooth(.02,.55,skinNear),scene=(.75*area+.25*harsh)*(highKey?.35:1),auto=burnt?Math.round((deep?mix(60,30,gentle):50)+35*mix(1,.3,gentle)*clamp(Math.max(scene,.9*face))):0;
  const stats={full:pct(cf),part:pct(cp),near:pct(cn),lights:pct(lit),paper:pct(paper),skin:100*skinShare,skinNear:100*skinNear,highKey,lamps:lamp.found.filter(l=>l.kind!=='glint').length,glints:lamp.found.filter(l=>l.kind==='glint').length};
  const plan={version,burnt,auto,stats,width:w,height:h,map:null};if(!burnt)return plan;

  // Màu mẫu cho kênh đã cháy: từng loại vật (da, tóc, áo, cảnh) lấy từ điểm chưa cháy gần nhất của chính nó, chỗ sáng được tin hơn.
  const m=size(w,h,MAP_SIDE),mw=m.width,mh=m.height,mn=mw*mh,ref=[new Float32Array(mn),new Float32Array(mn),new Float32Array(mn)],share=new Float32Array(mn);
  const kinds=[skin&&(i=>skin[i]),hair&&(i=>hair[i]*(1-(skin?skin[i]:0))),person&&(i=>Math.max(0,person[i]-(skin?skin[i]:0)-(hair?hair[i]:0))),i=>1-(person?Math.max(person[i],skin?skin[i]:0):0)];
  kinds.forEach((of,kind)=>{
   if(!of)return;const isSkin=kind===0,w1=new Float32Array(n),w2=new Float32Array(n),pr=new Float32Array(n),pg=new Float32Array(n),pb=new Float32Array(n),pq=new Float32Array(n),kw=new Float32Array(n);let any=0,anyB=0;
   // Đỏ/lục và lam/lục được đo riêng: chỗ nắng gắt kênh đỏ đã cháy nhưng lục và lam vẫn còn đúng sắc của nắng.
   for(let i=0,j=0;i<n;i++,j+=4){const q=of(i);kw[i]=q;if(q<.6||off[i]>.5)continue;const R=LIN[data[j]],G=LIN[data[j+1]],Bl=LIN[data[j+2]],a=R/Math.max(.004,G),c=Bl/Math.max(.004,G);
    let t=q**6*(isSkin?smooth(.4,deep?.66:.78,v[i])*(deep?1-.985*smooth(.76,.88,v[i]):1)*smooth(1,1.12,a)*(1-smooth(2.1,2.9,a))*smooth(.2,.42,c)*(1-smooth(1.1,1.4,c)):deep&&kind===3?.001+smooth(.35,.65,v[i])*(1-.985*smooth(.79,.91,v[i])):.02+.98*smooth(.3,.8,v[i])**2);if(t<1e-4)continue;
    const x=t*(1-smooth(230,247,Math.max(data[j],data[j+1]))),z=t*(1-smooth(230,247,Math.max(data[j+1],data[j+2])));if(x>1e-4){w1[i]=x;pr[i]=x*R;pg[i]=x*G;any+=x;}if(z>1e-4){w2[i]=z;pb[i]=z*Bl;pq[i]=z*G;anyB+=z;}}
   const down=p=>shrink(p,w,h,mw,mh),share0=down(kw),rg=any>6?fill([down(pr),down(pg)],down(w1),mw,mh).map(p=>blur(p,mw,mh,2)):null,bg=anyB>6?fill([down(pb),down(pq)],down(w2),mw,mh).map(p=>blur(p,mw,mh,2)):null;
   // Da của một người gần như một màu: dựa phần lớn vào màu da chung của ảnh (lấy ở chỗ da sáng mà chưa cháy), để trán không ngả vàng vì sợi tóc mái, da trắng không thành cam.
   let skinA=NaN,skinC=NaN;if(deep&&isSkin){let u=0,t=0,x=0,z=0;for(let i=0;i<n;i++){const q=.04+smooth(.66,.78,v[i]);u+=q*pr[i];t+=q*pg[i];x+=q*pb[i];z+=q*pq[i];}if(any>6)skinA=u/t;if(anyB>6)skinC=x/z;}
   for(let i=0;i<mn;i++){const q=share0[i]+1e-4;let a=rg?rg[0][i]/rg[1][i]:NaN,c=bg?bg[0][i]/bg[1][i]:NaN;if(!Number.isFinite(a))a=isSkin?1.36:1;if(!Number.isFinite(c))c=isSkin?.8:1;
    // Da dưới nắng nhạt hơn da trong bóng: giữ sắc trong khoảng của da sáng thật. Vật khác nhạt đi một chút.
    if(isSkin){if(deep){if(Number.isFinite(skinA))a=mix(a,skinA,.7);if(Number.isFinite(skinC))c=mix(c,skinC,.7);a=clamp(1+(a-1)*.92,1.3,1.6);c=clamp(1+(c-1)*.92,.62,.84);}else{a=clamp(1+(a-1)*.8,1.16,1.42);c=clamp(c,.6,.82);}}else{a=1+(clamp(a,.12,4)-1)*.75;c=1+(clamp(c,.05,4)-1)*.75;}
    const y=.2126*a+.7152+.0722*c;ref[0][i]+=q*a/y;ref[1][i]+=q/y;ref[2][i]+=q*c/y;share[i]+=q;}
  });
  for(let i=0;i<mn;i++)for(let j=0;j<3;j++)ref[j][i]/=share[i];

  // Độ sâu trong vùng cháy hẳn (sáng dần vào giữa) và cỡ hạt quanh đó.
  const heart=new Float32Array(n);for(let i=0;i<n;i++)heart[i]=lost[i]*(1-Math.min(1,off[i]));const d1=blur(heart,w,h,.004*Math.max(w,h)),d2=blur(heart,w,h,.018*Math.max(w,h)),dome=new Float32Array(n);for(let i=0;i<n;i++)dome[i]=smooth(.25,1,.5*(d1[i]+d2[i]));
  const fine=box(v,w,h,1),broad=box(v,w,h,4),gw=new Float32Array(n),gv=new Float32Array(n);for(let i=0,j=0;i<n;i++,j+=4){if(off[i]>.5)continue;const top=Math.max(data[j],data[j+1],data[j+2]),e=(fine[i]-broad[i])/.02,q=(1-smooth(232,246,top))*smooth(.35,.6,v[i])*Math.exp(-e*e);if(q>.01){gw[i]=q;gv[i]=q*(v[i]-fine[i])**2;}}
  const [grain]=fill([shrink(gv,w,h,mw,mh)],shrink(gw,w,h,mw,mh),mw,mh);for(let i=0;i<mn;i++)grain[i]=Math.min(.009,Math.sqrt(Math.max(0,Number.isFinite(grain[i])?grain[i]:0)*1.27));

  // Nền sáng (guided filter tự dẫn) đo trên độ sáng đã dựng lại: base = a·v + b, áp được cho mọi cỡ ảnh mà mép vẫn khít.
  const flesh=skin?blur(skin,w,h,2):new Float32Array(n),hot=new Float32Array(n);if(skin){const a=new Float32Array(n),b=new Float32Array(n);for(let i=0,j=0;i<n;i++,j+=4){const q=skin[i]>.5?1:0;b[i]=q;a[i]=q*Math.max(LOST[data[j]],LOST[data[j+1]],LOST[data[j+2]]);}const k=.012*Math.max(w,h),x=blur(a,w,h,k),z=blur(b,w,h,k);for(let i=0;i<n;i++)hot[i]=smooth(.12,.5,x[i]/Math.max(.05,z[i]))*smooth(.2,.7,flesh[i]);}
  const lifted=new Float32Array(n);{const c=new Float64Array(4),fx=mw/w,fy=mh/h;for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){const j=i*4;if(Math.max(data[j],data[j+1],data[j+2])<=SOFT-EARLY*hot[i]){lifted[i]=v[i];continue;}const px=(x+.5)*fx-.5,py=(y+.5)*fy-.5;recover(data[j],data[j+1],data[j+2],Y[i],sample(ref[0],mw,mh,px,py),sample(ref[1],mw,mh,px,py),sample(ref[2],mw,mh,px,py),flesh[i],dome[i],hot[i],c);lifted[i]=c[3];}}
  const r=Math.max(3,Math.round(RADIUS*Math.max(w,h))),mean=box(lifted,w,h,r),sq=new Float32Array(n);for(let i=0;i<n;i++)sq[i]=lifted[i]*lifted[i];const mm=box(sq,w,h,r),ga=new Float32Array(n),gb=new Float32Array(n);
  for(let i=0;i<n;i++){const s=Math.max(0,mm[i]-mean[i]*mean[i]);ga[i]=s/(s+EPS);gb[i]=(1-ga[i])*mean[i];}const A=box(ga,w,h,r),B=box(gb,w,h,r);

  // v242 – chỗ nào cần kéo mạnh: đo riêng từng loại vật (da, người, cảnh), để trời cháy không làm tối khuôn mặt đang đẹp và ngược lại.
  let need=null,around2=null;const big=new Float32Array(n);if(deep){
const real=lamp.found.filter(l=>l.kind!=='glint'&&l.r>.014*Math.max(w,h));if(real.length){const keep=Float32Array.from(off);off.fill(0);for(const l of real)disc(l.x,l.y,l.r+4);big.set(off);off.set(keep);}
   need=new Float32Array(n);const far=.05*Math.max(w,h),wide=.012*Math.max(w,h),total=new Float32Array(n).fill(1e-4),burn=new Float32Array(n);for(let i=0;i<n;i++){const k=skin?clamp(flesh[i]):0;burn[i]=smooth(mix(.88,.84,k),mix(.965,.95,k),lifted[i])*(1-Math.min(1,off[i]));}
   /* Một mặt trơn (tường, rèm, trời) sáng dần tới chỗ cháy phải kéo cùng một sức trên cả mặt, nếu không chỗ sáng nhất lại tối hơn chỗ bên cạnh thành mảng xám.
      Đi từ chỗ cháy ra xung quanh: chuyển sáng êm thì đi tiếp không mất gì, gặp mép vật khác thì dừng. */
   const flat=box(lifted,w,h,1),step=(i,j)=>3*smooth(.012,.045,Math.abs(flat[i]-flat[j])),rough=new Float32Array(n);for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++)rough[i]=Math.max(x?step(i,i-1):0,y?step(i,i-w):0)>.6?1:0;
   const busy=box(rough,w,h,Math.max(2,Math.round(.012*Math.max(w,h))));for(let i=0;i<n;i++)busy[i]=smooth(.12,.35,busy[i]);
   const surface=(q,a,x1,z1)=>{const d=new Float32Array(n);for(let i=0;i<n;i++)d[i]=q[i]<.3?9:1-smooth(.3,.8,a[i])*smooth(.1,.4,x1[i]/Math.max(.02,z1[i]));
    const go=(i,j)=>{const c=d[j]+step(i,j);if(c<d[i])d[i]=c;};for(let pass=0;pass<3;pass++){for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++)if(q[i]>=.3){if(x)go(i,i-1);if(y)go(i,i-w);}for(let y=h-1,i=n-1;y>=0;y--)for(let x=w-1;x>=0;x--,i--)if(q[i]>=.3){if(x<w-1)go(i,i+1);if(y<h-1)go(i,i+w);}}
    for(let i=0;i<n;i++)d[i]=1-smooth(.2,1,d[i]);return d;};
   for(const [kind,of]of kinds.entries()){if(!of)continue;const strength=kind===2?.5:1,a=new Float32Array(n),b=new Float32Array(n),q=new Float32Array(n);for(let i=0;i<n;i++){q[i]=clamp(of(i));a[i]=q[i]*burn[i];b[i]=q[i];}const reach=kind?far:2*far,x=blur(a,w,h,reach),z=blur(b,w,h,reach),x1=blur(a,w,h,wide),z1=blur(b,w,h,wide);
    // Da và tóc: kéo cả mảng quanh chỗ cháy. Áo và cảnh: trên mặt trơn thì đi theo mặt phẳng ấy, chỗ nhiều chi tiết (lá, cỏ) thì theo vùng quanh.
    const same=kind>1?surface(q,a,x1,z1):null;
    for(let i=0;i<n;i++)if(q[i]>.004){const near_=Math.max(smooth(kind?.02:.005,kind?.25:.1,x[i]/Math.max(.02,z[i])),smooth(.15,.6,x1[i]/Math.max(.02,z1[i])));need[i]+=strength*q[i]*(same?Math.max(same[i],near_*busy[i]):near_);total[i]+=q[i];}}
   around2=blur(burn,w,h,far);for(let i=0;i<n;i++)need[i]/=total[i];need=box(need,w,h,Math.max(1,.004*Math.max(w,h)));
  }

  // Đốm sáng nhỏ nằm giữa một mảng cháy (cỏ, lá, đá dưới nắng gắt) không phải đèn: kéo cùng mảng đó, nếu không sẽ còn chấm trắng lỗ chỗ.
  if(deep)for(let i=0;i<n;i++)if(allow[i]<1&&around2[i]>.05){const eye=eyes[i]*(1-smooth(.5,.68,around[i])),free=smooth(.05,.2,around2[i]);allow[i]=1-Math.max(smooth(.05,.55,spread[i])*(1-free*(1-big[i])),eye);}

  // flesh: đỉnh sáng của da thấp hơn vật trắng.
  const planes=[A,B,flesh,allow,dome,hot,...need?[need]:[]].map(p=>shrink(p,w,h,mw,mh));
  // Chỗ nào có việc: nền tới ngưỡng nén hoặc có kênh sắp cháy, nới một ô. Ô ngoài phần này không bao giờ bị đụng tới.
  const work=new Uint8Array(mn);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,j=i*4;if(allow[i]<.01||v[i]<(need&&need[i]>.02?.5:.7)&&Math.max(data[j],data[j+1],data[j+2])<SOFT-EARLY*hot[i])continue;const u=Math.min(mw-1,x*mw/w|0),t=Math.min(mh-1,y*mh/h|0);for(let q=Math.max(0,t-1);q<=Math.min(mh-1,t+1);q++)for(let k=Math.max(0,u-1);k<=Math.min(mw-1,u+1);k++)work[q*mw+k]=1;}
  const data9=new Float32Array(mn*planes_);for(let i=0;i<mn;i++){const o=i*planes_;data9[o]=planes[0][i];data9[o+1]=planes[1][i];data9[o+2]=clamp(planes[2][i]);data9[o+3]=clamp(planes[3][i]);data9[o+4]=planes[4][i];data9[o+5]=ref[0][i];data9[o+6]=ref[1][i];data9[o+7]=ref[2][i];data9[o+8]=grain[i];data9[o+9]=clamp(planes[5][i]);if(need)data9[o+10]=clamp(planes[6][i]);}
  plan.map={width:mw,height:mh,data:data9,work,...deep?{planes:planes_}:{}};return plan;
 }

 // ---- Áp
 // Dựng lại ánh sáng thật của một điểm: kênh còn tin được giữ nguyên, kênh cháy lấy theo màu mẫu (fr, fg, fb có độ sáng 1).
 // out = màu có độ sáng 1 (3 số) và độ sáng hiển thị đã dựng lại (có thể > 1).
 function recover(r,g,b,Y,fr,fg,fb,skin,dome,hot,out,deep=false){
  const gone=Math.min(LOST[r],LOST[g],LOST[b]);let R=LIN[r],G=LIN[g],B=LIN[b],y=Y;const er=fr,eg=fg,eb=fb;
  // Màu mẫu phải khớp với các kênh còn sống của chính điểm này; không khớp, hoặc cả ba kênh đều sát trắng (tường trắng cạnh tóc nâu),
  // thì coi như vật trắng.
  if(skin<1&&LOST[r]+LOST[g]+LOST[b]>0){const u=KEEP[g]*KEEP[b]*Math.log((B+.01)*fg/((G+.01)*fb)),w=KEEP[g]*KEEP[r]*Math.log((R+.01)*fg/((G+.01)*fr)),white=smooth(226,248,Math.min(r,g,b)),t=skin+(1-skin)*Math.exp(-(u*u+w*w)*5)*(1-.9*white);fr=1+(fr-1)*t;fg=1+(fg-1)*t;fb=1+(fb-1)*t;}
  if(LOST[r]+LOST[g]+LOST[b]>0)y=restore(LOST,r,g,b,Y,fr,fg,fb,out);
  out[3]=(y<=1?display(y):encode(y))+(deep?.09*dome*smooth(.8,.96,y<=1?display(y):1):.05*dome*gone);
  // Trong mảng da cháy, màu được dựng lại sớm hơn; độ sáng thì vẫn theo số đo ở trên để khuôn mặt không bị bẹt.
  if(hot>0){const T=lostTable(hot);y=T[r]+T[g]+T[b]>0?restore(T,r,g,b,Y,fr,fg,fb,out):y;if(T[r]+T[g]+T[b]>0){R=out[0];G=out[1];B=out[2];}}
  else if(y!==Y||LOST[r]+LOST[g]+LOST[b]>0){R=out[0];G=out[1];B=out[2];}
  R/=y;G/=y;B/=y;
  // Cháy hẳn: chỉ ngả nhẹ theo màu viền, càng vào giữa càng về trắng; da thì vẫn là da.
  if(gone>0){const tint=mix(.6*(1-.55*dome),.85,skin),far=tint*Math.max(Math.abs(er-1),Math.abs(eb-1));let k=tint*mix(1/(1+far/.035),1,skin);
   // v242: trời (lam nhiều nhất) và nắng chiều (đỏ > lục > lam) được giữ màu rõ hơn; màu lá thì không, để trời không ngả xanh lá.
   if(deep&&skin<1){const sky=smooth(.01,.08,eb-Math.max(er,eg)),sun=smooth(.06,.2,er-eg)*smooth(.02,.1,eg-eb);k=mix(k,.9*(1-.3*dome)/(1+far/.35),(1-skin)*Math.max(sky,.8*sun));}
   R=mix(R,1+(er-1)*k,gone);G=mix(G,1+(eg-1)*k,gone);B=mix(B,1+(eb-1)*k,gone);}
  // Da càng ăn sáng càng nhạt màu, như da thật dưới nắng.
  if(skin>0&&!deep){const k=1-.34*skin*smooth(.94,1.1,out[3]);R=1+(R-1)*k;G=1+(G-1)*k;B=1+(B-1)*(.5+.5*k);}
  y=.2126*R+.7152*G+.0722*B;out[0]=R/y;out[1]=G/y;out[2]=B/y;return gone;
 }
 // Mỗi kênh cháy được dựng lại từ kênh kề nó: lục theo lam (và đỏ), rồi đỏ và lam theo lục. Kênh còn cách trắng nhiều nhất được tin nhất.
 function restore(T,r,g,b,Y,fr,fg,fb,out){
  const lr=T[r],lg=T[g],lb=T[b],wr=KEEP[r],wb=KEEP[b];let R=LIN[r],G=LIN[g],B=LIN[b],sure=KEEP[g];
  if(lg>0){const sum=.6*wr*fr+wb*fb,t=smooth(.02,.35,sum),k=(sum>1e-4?(.6*wr*R+wb*B)/sum:0)*t+Y*(1-t);G+=lg*(clamp(k*fg,G,2.4)-G);if(t>sure)sure=t;}
  if(lr>0){const sum=sure*fg+.12*wb*fb,t=smooth(.02,.35,sum),k=(sum>1e-4?(sure*G+.12*wb*B)/sum:0)*t+Y*(1-t);R+=lr*(clamp(k*fr,R,2.4)-R);}
  if(lb>0){const sum=sure*fg+.12*wr*fr,t=smooth(.02,.35,sum),k=(sum>1e-4?(sure*G+.12*wr*LIN[r])/sum:0)*t+Y*(1-t);B+=lb*(clamp(k*fb,B,2.4)-B);}
  out[0]=R;out[1]=G;out[2]=B;return .2126*R+.7152*G+.0722*B;
 }
 // Mức 0–100 → ngưỡng và đỉnh. 0–50: hòa dần vào; 50–100: hạ đỉnh sáng thêm. Ảnh nền trắng chủ ý (high-key): nền gần như giữ trắng, chỉ da được hạ.
 function curveFor(amount,highKey=false){const a=clamp(amount/100),deep=clamp(2*a-1),pale=highKey?.2*deep:deep;return{mix:smooth(0,1,clamp(2*a))*.5+.5*clamp(2*a),skin:{knee:.765-.055*deep,peak:(234-9*deep)/255,top:1.17},white:{knee:.875-.045*pale,peak:(247.5-7.5*pale)/255,top:1.08}};}
 // v242: chỗ cần kéo mạnh thì bắt đầu nén sớm hơn và đỉnh sáng thấp hơn hẳn; chi tiết và màu trong vùng nén được nâng lên theo.
 function deepCurve(amount,highKey=false){const a=clamp(amount/100),k=highKey?.45:1;return{skin:{knee:mix(.76,.56,a),peak:mix(.92,.825,a)},white:{knee:mix(.8,mix(.8,.54,a),k),peak:mix(.965,mix(.965,.85,a),k)},detail:.95*a*k,colour:.7*a,tone:smooth(0,.6,a)};}
 // Slope 1 at the knee, then ever flatter up to the peak: monotone, never crosses.
 function roll(v,knee,peak,top){if(v<=knee)return v;const s=(top-knee)/(peak-knee),t=(v-knee)/(top-knee);return knee+(peak-knee)*t*s/(1+(s-1)*t);}
 const hash=(x,y,s)=>{let q=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s,2246822519)|0;q=Math.imul(q^q>>>13,1274126177);q^=q>>>16;return(q>>>0)/4294967296;};
 const bell=(x,y)=>hash(x,y,1)+hash(x,y,2)+hash(x,y,3)-1.5;
 /* image: ImageData-like strip that starts at row y0 of a frame frameWidth × frameHeight.
    matrix: photo as shown now → photo as measured (both in pixels, sizes view and origin), or null when the frame has not changed. */
 function render(image,plan,{amount=plan.auto,frameWidth=image.width,frameHeight=image.height,y0=0,matrix=null,view=null,origin=null}={}){
  const map=plan?.map;amount=clamp(Number(amount)||0,0,100);if(!map||!(amount>0))return 0;
  const {width:mw,height:mh,data:M,work}=map,data=image.data,W=image.width,H=image.height,C=curveFor(amount,plan.stats?.highKey),N=map.planes||PLANES,D=N>PLANES?deepCurve(amount,plan.stats?.highKey):null,m=matrix||[1,0,0,1,0,0],vw=matrix?view.width:1,vh=matrix?view.height:1,ow=matrix?origin.width:1,oh=matrix?origin.height:1;
  const ux=m[0]*vw/frameWidth/ow,uy=m[2]*vh/frameHeight/ow,uc=m[4]/ow,wx=m[1]*vw/frameWidth/oh,wy=m[3]*vh/frameHeight/oh,wc=m[5]/oh,gw=plan.width,gh=plan.height,L=new Float32Array(N),c4=new Float64Array(4),CAP=linear(248/255);let changed=0;
  for(let y=0;y<H;y++)for(let x=0,j=y*W*4;x<W;x++,j+=4){
   const r=data[j],g=data[j+1],b=data[j+2],top=r>g?r>b?r:b:g>b?g:b;if(top<100)continue;
   const u=ux*(x+.5)+uy*(y0+y+.5)+uc,t=wx*(x+.5)+wy*(y0+y+.5)+wc,cu=u*mw|0,ct=t*mh|0;if(u<0||t<0||cu>=mw||ct>=mh||!work[ct*mw+cu])continue;
   const Ry=.2126*LIN[r]+.7152*LIN[g]+.0722*LIN[b],v=display(Ry);if(v<.4&&top<SOFT-EARLY)continue;
   let px=u*mw-.5,py=t*mh-.5;if(px<0)px=0;if(py<0)py=0;const ix=px|0,iy=py|0,jx=ix+1<mw?1:0,jy=iy+1<mh?mw:0,fx=px-ix,fy=py-iy,o=(iy*mw+ix)*N,o1=o+jx*N,o2=o+jy*N,o3=o2+jx*N,q0=(1-fx)*(1-fy),q1=fx*(1-fy),q2=(1-fx)*fy,q3=fx*fy;
   const allow=q0*M[o+3]+q1*M[o1+3]+q2*M[o2+3]+q3*M[o3+3];if(allow<.004)continue;for(let k=0;k<N;k++)L[k]=q0*M[o+k]+q1*M[o1+k]+q2*M[o2+k]+q3*M[o3+k];
   const skin=clamp(L[2]),hot=L[9],start=SOFT-EARLY*hot,need=D?L[10]:0,knee=mix(mix(C.white.knee,C.skin.knee,skin),D?mix(D.white.knee,D.skin.knee,skin):0,need),peak=mix(mix(C.white.peak,C.skin.peak,skin),D?mix(D.white.peak,D.skin.peak,skin):0,need),gone=recover(r,g,b,Ry,L[5],L[6],L[7],skin,L[4],hot,c4,!!D),real=c4[3],base=clamp(L[0]*real+L[1],real-.25,real+.25);
   if(base<=knee&&real<=knee&&top<=start)continue;
   // Sáng: nén nền, giữ nguyên chi tiết (real − base); chi tiết tối nằm trong vùng sáng không bị kéo tối theo. Không bao giờ sáng hơn ảnh gốc.
   const lost_=D?smooth(.86,.96,v):0;let out=real,pull=0;if(base>knee){const top=mix(C.white.top,C.skin.top,skin);let to=roll(base,knee,peak,top);if(D)to=mix(to,Math.min(peak,knee+(base-knee)*(peak-knee)/(top-knee)),(.9-.9*skin)*need*smooth(0,.12,base-knee));pull=(base-to)*smooth(knee-.34,knee,v);out-=pull;if(D){const rise=D.detail*need*smooth(0,.1,pull)*(1-skin*mix(.55,.87,lost_));out+=(real-base)*rise;}}
   if(out>peak){const room=D?mix(.012,.05,need*(1-skin)):.012;out=peak+room*(1-Math.exp((peak-out)/room));}if(out>v)out=v;
   if(gone>.02&&L[8]>0){const gx=u*gw,gy=t*gh,hx=Math.floor(gx),hy=Math.floor(gy),ax=gx-hx,ay=gy-hy;out+=1.3*(1-.4*skin)*L[8]*gone*gone*((bell(hx,hy)*(1-ax)+bell(hx+1,hy)*ax)*(1-ay)+(bell(hx,hy+1)*(1-ax)+bell(hx+1,hy+1)*ax)*ay);}
   // Máy ảnh làm nhạt màu ở chỗ quá sáng: kéo sáng xuống bao nhiêu thì trả màu lại bấy nhiêu. Da về màu da chưa cháy của chính người đó,
   // trời về màu trời quanh đó; vật khác chỉ đậm thêm khi chút màu còn sót lại của nó đúng là màu của vùng quanh (lá vẫn là lá, tường trắng vẫn trắng).
   if(D&&(pull>0||need*skin>.02)){
    const w0=need*Math.max(smooth(0,.13,pull),skin*smooth(.4,.62,v)),sky=smooth(.01,.08,L[7]-Math.max(L[5],L[6])),d0=c4[0]-1,d1=c4[1]-1,d2=c4[2]-1,e0=L[5]-1,e1=L[6]-1,e2=L[7]-1,own=Math.hypot(d0,d1,d2),same=own>.004?smooth(.55,.95,(d0*e0+d1*e1+d2*e2)/(own*Math.hypot(e0,e1,e2)+1e-6))*smooth(.012,.05,own):0,pale=smooth(.72,.92,Math.min(c4[0],c4[1],c4[2])/Math.max(c4[0],c4[1],c4[2])),dull=1-smooth(1.55,2,c4[0]/Math.max(.02,c4[1])),to=w0*D.tone*(.88*skin*dull*mix(.5,1,lost_)+(1-skin)*pale*Math.max(.8*sky,.55*same)),k=1+D.colour*w0*pale*(1-skin);let q=0;
    for(let i=0;i<3;i++){c4[i]=Math.max(.02,1+(c4[i]-1)*k);c4[i]+=(L[5+i]-c4[i])*to;}q=.2126*c4[0]+.7152*c4[1]+.0722*c4[2];c4[0]/=q;c4[1]/=q;c4[2]/=q;
   }
   let Yo=toLinear(out),R=c4[0]*Yo,G=c4[1]*Yo,Bl=c4[2]*Yo;
   // Không kênh nào chạm trắng nữa. Vật trắng: hạ đều cả ba kênh để giữ đúng tỉ lệ màu; phần còn dư (và da) nhường về phía xám.
   let max=R>G?R>Bl?R:Bl:G>Bl?G:Bl;if(max>CAP&&top>start){const q=Math.max(CAP/max,1-.1*(1-skin));R*=q;G*=q;Bl*=q;Yo*=q;max*=q;if(max>CAP){
     // Như phim: kênh lớn nhất dừng ở trần, hai kênh kia cùng nhích lên theo đúng tỉ lệ của chúng (da ngả kem ấm, không ngả hồng xám).
     const wm=R===max?.2126:G===max?.7152:.0722,z=(Yo-wm*CAP)/Math.max(1e-6,Yo-wm*max);if(R===max){R=CAP;G*=z;Bl*=z;}else if(G===max){G=CAP;R*=z;Bl*=z;}else{Bl=CAP;R*=z;G*=z;}
     if(R>CAP)R=CAP;if(G>CAP)G=CAP;if(Bl>CAP)Bl=CAP;}}
   const e=allow*C.mix,h0=hash(x,y0+y,5);let touched=0;for(let k=0;k<3;k++){const was=data[j+k],z=255*display(k===0?R:k===1?G:Bl),now=Math.floor(was+(z-was)*e+(k===0?h0:k===1?hash(x,y0+y,6):hash(x,y0+y,7)));const c=now<0?0:now>255?255:now;if(c!==was){data[j+k]=c;touched=1;}}changed+=touched;
  }
  return changed;
 }
 // "Xem vùng cháy": image là ảnh gốc, trả về lớp phủ trong suốt: đỏ = cháy hẳn, cam = cháy một phần; đèn, đốm phản chiếu, mắt không tô.
 function paint(image,plan,{matrix=null,view=null,origin=null}={}){
  const {data,width:W,height:H}=image,map=plan?.map,m=matrix||[1,0,0,1,0,0],vw=matrix?view.width/W:1,vh=matrix?view.height/H:1,ow=matrix?origin.width:W,oh=matrix?origin.height:H;let painted=0;
  for(let y=0;y<H;y++)for(let x=0,j=y*W*4;x<W;x++,j+=4){
   const c=(data[j]>=CLIP)+(data[j+1]>=CLIP)+(data[j+2]>=CLIP);let on=c>0&&!!map;
   if(on){const px=(x+.5)*vw,py=(y+.5)*vh,u=(m[0]*px+m[2]*py+m[4])/ow*map.width|0,t=(m[1]*px+m[3]*py+m[5])/oh*map.height|0;on=u>=0&&t>=0&&u<map.width&&t<map.height&&map.data[(t*map.width+u)*(map.planes||PLANES)+3]>=.5;}
   if(!on){data[j]=data[j+1]=data[j+2]=data[j+3]=0;continue;}painted++;
   if(c===3){data[j]=236;data[j+1]=34;data[j+2]=46;}else{data[j]=255;data[j+1]=150;data[j+2]=20;}data[j+3]=222;
  }
  return painted;
 }
 // % điểm ảnh cháy (mọi thứ trong ảnh, kể cả đèn): dùng cho báo trước/sau.
 function count(data){let full=0,part=0;const n=data.length/4;for(let i=0;i<data.length;i+=4){const c=(data[i]>=CLIP)+(data[i+1]>=CLIP)+(data[i+2]>=CLIP);if(c===3)full++;else if(c)part++;}return{full:100*full/n,part:100*part/n};}
 /* Bộ máy cho worker (hoặc cho trang khi không có worker). Ảnh xem trước gửi một lần, kéo thanh chỉ gửi mức mới.
    measure → plan; render → điểm ảnh đã sửa của ảnh `photo` hoặc của dải `data`, kèm % cháy trước/sau. */
 function engine(){
  const plans=new Map(),photos=new Map(),keep=(map,key,value,max)=>{map.delete(key);map.set(key,value);while(map.size>max)map.delete(map.keys().next().value);return value;};
  return message=>{
   if(message.type==='measure')return{plan:keep(plans,message.plan,analyse(message),4)};
   const plan=message.data9?keep(plans,message.plan,message.data9,4):plans.get(message.plan);if(!plan)throw Error('no plan');
   let raw=message.pixels;if(message.photo!==undefined){if(raw)keep(photos,message.photo,raw,2);else raw=photos.get(message.photo);if(!raw)throw Error('no photo');raw=raw.slice();}
   const {width,height,options}=message,before=message.count?count(raw):null;render({data:raw,width,height},plan,options);return{pixels:raw,before,after:before?count(raw):null};
  };
 }
 return{engine,VERSION,SIDE,MAP_SIDE,CLIP,NEAR,size,shrink,analyse,lamps,render,paint,count,roll,curveFor};
});
