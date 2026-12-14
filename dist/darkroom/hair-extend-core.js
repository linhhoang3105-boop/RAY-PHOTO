/* Hair extension ("Nối tóc"): the hair hanging below the chin is made longer with the person's own hair.
   - Below the chin each column of hair is stretched down: a smooth ramp just under the chin, an even stretch
     through the lengths, and the last part of the hair (the ends) moved down whole, so tips and curls keep their
     shape. The hair's end is measured per column and smoothed across columns, so the stretch has no seams.
   - At the hair's edges the coverage is refined from the colours (the local hair colour against the local
     background colour), so strands over a light sweater stay strands instead of a dark smear, and the hair's own
     colour is taken without the old background behind it.
   - Only hair joined to the head is used (hair-coloured spots in the clothes are left alone). Skin inside the
     hair outline or with hair above and below it (a hand on the hair) and another person's hair stay in front.
     The face is above the stretch.
   - Curled ends the AI hair map left out are found by colour (the hair's colour, not the clothes', joined to the
     hair) so they move down with the rest instead of being cut off.
   - The old ends are covered by the new hair; old hair the new hair does not cover stays (like shorter layers).
   apply(data,W,H,maps,people) edits RGBA data in place; people: [{g:{cx,cy,w,h,top,bottom} (0-1), face (landmarks
   0-1, optional), owner, amount 0-1}]. extendMaps(maps) then gives maps whose hair has the new lengths, for the hair
   effects that run after this one. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayHairExtend=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const CELLS=24,MAXD=3,TOP=.15;
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const linear=new Float32Array(256);for(let i=0;i<256;i++){const x=i/255;linear[i]=x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}
 const toByte=new Uint8ClampedArray(4097);for(let i=0;i<=4096;i++){const x=i/4096;toByte[i]=Math.round(255*(x<=.0031308?x*12.92:1.055*x**(1/2.4)-.055));}
 const enc=x=>toByte[(x<=0?0:x>=1?4096:x*4096+.5)|0];
 function bilinear(m,w,h,u,v){u=u<0?0:u>w-1?w-1:u;v=v<0?0:v>h-1?h-1:v;const x0=u|0,y0=v|0,x1=x0<w-1?x0+1:x0,y1=y0<h-1?y0+1:y0,fx=u-x0,fy=v-y0;
  return(m[y0*w+x0]*(1-fx)+m[y0*w+x1]*fx)*(1-fy)+(m[y1*w+x0]*(1-fx)+m[y1*w+x1]*fx)*fy;}
 function boxBlur(a,w,h,r){const t=new Float32Array(w*h),o=new Float32Array(w*h);if(r<1){o.set(a);return o;}const n=2*r+1;
  for(let y=0;y<h;y++){const row=y*w;let s=0;for(let x=-r;x<=r;x++)s+=a[row+clamp(x,0,w-1)];for(let x=0;x<w;x++){t[row+x]=s/n;s+=a[row+Math.min(w-1,x+r+1)]-a[row+Math.max(0,x-r)];}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[clamp(y,0,h-1)*w+x];for(let y=0;y<h;y++){o[y*w+x]=s/n;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x];}}
  return o;}
 const blur2=(a,w,h,r)=>boxBlur(boxBlur(a,w,h,r),w,h,r);
 function morph(a,w,h,r,grow){const t=new Float32Array(w*h),o=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=grow?0:1;const e=Math.min(w-1,x+r);for(let k=Math.max(0,x-r);k<=e;k++){const q=a[y*w+k];if(grow?q>m:q<m)m=q;}t[y*w+x]=m;}
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){let m=grow?0:1;const e=Math.min(h-1,y+r);for(let k=Math.max(0,y-r);k<=e;k++){const q=t[k*w+x];if(grow?q>m:q<m)m=q;}o[y*w+x]=m;}return o;}
 // weighted blur: the average of a over the cells with weight wt, falling back to a wider one where few are near
 function nblur(a,wt,w,h,r,r2){const n=w*h,aw=new Float32Array(n);for(let k=0;k<n;k++)aw[k]=a[k]*wt[k];
  const s=blur2(aw,w,h,r),q=blur2(wt,w,h,r),s2=blur2(aw,w,h,r2),q2=blur2(wt,w,h,r2),o=new Float32Array(n);
  for(let k=0;k<n;k++){const near=q[k]>1e-4?s[k]/q[k]:0,far=q2[k]>1e-4?s2[k]/q2[k]:near,t=smooth(.02,.12,q[k]);o[k]=far+(near-far)*t;}return o;}
 // drop connected areas (value >= .5) smaller than min cells
 function keepLarge(p,w,h,min){const seen=new Uint8Array(w*h),stack=[],part=[];
  for(let k=0;k<w*h;k++){if(seen[k]||p[k]<.5)continue;stack.length=part.length=0;stack.push(k);seen[k]=1;
   while(stack.length){const j=stack.pop();part.push(j);const x=j%w,y=(j-x)/w;for(const n of[x>0?j-1:-1,x<w-1?j+1:-1,y>0?j-w:-1,y<h-1?j+w:-1])if(n>=0&&!seen[n]&&p[n]>=.5){seen[n]=1;stack.push(n);}}
   if(part.length<min)for(const j of part)p[j]=0;}}
 // gaussian colour model in (log Y, r/Y, b/Y); returns a Mahalanobis distance function
 function colourModel(samples){const n=samples.length;if(n<30)return null;const mu=[0,1,2].map(j=>samples.reduce((s,a)=>s+a[j],0)/n),C=[[0,0,0],[0,0,0],[0,0,0]];
  for(const a of samples)for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[i][j]+=(a[i]-mu[i])*(a[j]-mu[j])/n;C[0][0]+=.02;C[1][1]+=.002;C[2][2]+=.002;
  const[a,b,c]=C[0],[,e,f]=C[1],[,,i]=C[2],det=a*(e*i-f*f)-b*(b*i-f*c)+c*(b*f-e*c);if(!(det>0))return null;
  const inv=[[e*i-f*f,c*f-b*i,b*f-c*e],[c*f-b*i,a*i-c*c,b*c-a*f],[b*f-c*e,b*c-a*f,a*e-b*b]].map(r=>r.map(v=>v/det));
  return x=>{const v=[x[0]-mu[0],x[1]-mu[1],x[2]-mu[2]];let q=0;for(let r=0;r<3;r++)for(let s=0;s<3;s++)q+=v[r]*inv[r][s]*v[s];return Math.sqrt(Math.max(0,q));};}
 // the eye distance D, the chin and the top of the face in image pixels
 function frame(p,W,H){
  const g=p?.g||{},f=p?.face,pt=i=>{const q=f?.[i];if(!q)return null;const x=Array.isArray(q)?q[0]:q.x,y=Array.isArray(q)?q[1]:q.y;return Number.isFinite(x)&&Number.isFinite(y)?[x*W,y*H]:null;};
  const a=pt(33),b=pt(133),c=pt(263),d=pt(362),ch=pt(152),h=Number(g.h)||0;
  let D=a&&b&&c&&d?Math.hypot((a[0]+b[0]-c[0]-d[0])/2,(a[1]+b[1]-c[1]-d[1])/2):0;if(!(D>0))D=.44*(Number(g.w)||0)*W;
  const cx=ch?ch[0]:(Number(g.cx)||.5)*W,chin=ch?ch[1]:(Number.isFinite(g.bottom)?g.bottom:(Number(g.cy)||.5)+.5*h)*H,top=(Number.isFinite(g.top)?g.top:(Number(g.cy)||.5)-.5*h)*H;
  return{D,cx,chin,top};}
 const cache=[],mapIds=new WeakMap();let mapSeq=0;
 function mapId(m){let id=mapIds.get(m);if(!id){id=++mapSeq;mapIds.set(m,id);}return id;}
 function hash(a,stride,every,from=0,to=a.length){let h=2166136261;const n=Math.floor((to-from)/stride),step=Math.max(1,Math.floor(n/every));for(let k=0;k<n;k+=step){const i=from+k*stride;h=Math.imul(h^(a[i]|a[i+1]<<8|a[i+2]<<16),16777619);}return h>>>0;}
 // what does not depend on the added length: the person's hair, its colours, its end per column
 function analyse(d,W,H,m,p){
  const F=frame(p,W,H),D=F.D;if(!(D>3))return null;const y0=Math.round(F.chin+TOP*D);if(y0>=H-3)return null;
  const MW=m.width,MH=m.height,sx=MW/W,sy=MH/H,owner=p.owner||0,own=new Float32Array(MW*MH),other=new Float32Array(MW*MH),skinM=new Float32Array(MW*MH);
  for(let k=0;k<MW*MH;k++){const o=m.hairOwners?m.hairOwners[k]:0,h=m.hair[k]/255;if(!owner||!o||o===owner)own[k]=h;else other[k]=h;if(m.skin)skinM[k]=m.skin[k]/255;}
  for(let k=0;k<MW*MH;k++)own[k]*=1-smooth(.5,.8,skinM[k])*(1-smooth(.6,.95,own[k]));
  // hair joined to the head: flood from the hair beside and above the face
  const conn=new Uint8Array(MW*MH),stack=[],ya=Math.max(0,Math.floor((F.top-.8*D)*sy)),yb=Math.min(MH-1,Math.ceil((F.chin+.3*D)*sy)),xa=Math.max(0,Math.floor((F.cx-2.8*D)*sx)),xb=Math.min(MW-1,Math.ceil((F.cx+2.8*D)*sx));
  for(let y=ya;y<=yb;y++)for(let x=xa;x<=xb;x++){const k=y*MW+x;if(own[k]>.4){conn[k]=1;stack.push(k);}}
  if(!stack.length)return null;
  while(stack.length){const k=stack.pop(),x=k%MW;for(const n of[x>0?k-1:-1,x<MW-1?k+1:-1,k-MW,k+MW])if(n>=0&&n<MW*MH&&!conn[n]&&own[n]>.4){conn[n]=1;stack.push(n);}}
  {const c=new Float32Array(MW*MH);for(let k=0;k<MW*MH;k++)c[k]=conn[k];const near=morph(c,MW,MH,2,true);for(let k=0;k<MW*MH;k++)own[k]*=near[k];}
  // the hanging hair's columns
  let x0=W,x1=-1;for(let my=Math.floor(y0*sy);my<MH;my++)for(let mx=0;mx<MW;mx++)if(own[my*MW+mx]>.5){const x=(mx+.5)/sx;if(x<x0)x0=x;if(x>x1)x1=x;}
  if(x1<0)return null;x0=Math.max(0,Math.floor(x0-1.2*D));x1=Math.min(W-1,Math.ceil(x1+1.2*D));
  const yA=Math.max(0,Math.floor(y0-1.2*D)),f=Math.min(1,CELLS/D),RW=x1-x0+1,RH=H-yA,GW=Math.max(2,Math.ceil(RW*f)),GH=Math.max(2,Math.ceil(RH*f)),N=GW*GH;
  const U=x=>(x-x0+.5)*f-.5,V=y=>(y-yA+.5)*f-.5,X=u=>x0+(u+.5)/f-.5,Y=v=>yA+(v+.5)/f-.5;
  // cells: mean linear colour, hair, skin, another person's hair
  const col=[new Float32Array(N),new Float32Array(N),new Float32Array(N)],cnt=new Float32Array(N),A=new Float32Array(N),skin=new Float32Array(N),oth=new Float32Array(N);
  const cu=new Int32Array(RW);for(let x=0;x<RW;x++)cu[x]=Math.min(GW-1,Math.floor(x*f));
  for(let y=yA;y<H;y++){const row=Math.min(GH-1,Math.floor((y-yA)*f))*GW;for(let x=0;x<RW;x++){const k=row+cu[x],i=(y*W+x+x0)*4;cnt[k]++;col[0][k]+=linear[d[i]];col[1][k]+=linear[d[i+1]];col[2][k]+=linear[d[i+2]];}}
  for(let v=0;v<GH;v++){const my=(Y(v)+.5)*sy-.5;for(let u=0;u<GW;u++){const k=v*GW+u,mx=(X(u)+.5)*sx-.5,n=cnt[k]||1;for(let c=0;c<3;c++)col[c][k]/=n;
   A[k]=bilinear(own,MW,MH,mx,my);skin[k]=bilinear(skinM,MW,MH,mx,my);oth[k]=bilinear(other,MW,MH,mx,my);}}
  // hair the map missed (curled ends over the clothes are often left out): cells of the hair's colour, not the
  // clothes' colour, joined to the mapped hair below the chin and not far from it
  const ext=new Float32Array(N);let extZone=null,extCore=null,pixHair=null;
  {const feat=k=>{const Yl=.2126*col[0][k]+.7152*col[1][k]+.0722*col[2][k]+1e-4;return[Math.log(Yl),col[0][k]/Yl,col[2][k]/Yl];};
   const vc=Math.max(0,Math.floor(V(F.chin))),reach=Math.round(2.5*CELLS),hm=new Float32Array(N);for(let k=0;k<N;k++)hm[k]=A[k]>.5&&k>=vc*GW?1:0;
   const near=morph(hm,GW,GH,reach,true),every=Math.max(1,Math.floor(N/8000)),hs=[],bs=[];
   for(let k=vc*GW;k<N;k+=every){if(A[k]>.9&&skin[k]<.3)hs.push(feat(k));else if(A[k]<.04&&skin[k]<.3&&near[k]>.5)bs.push(feat(k));}
   const dH=colourModel(hs),dB=colourModel(bs);
   if(dH&&dB){const p=new Float32Array(N);for(let k=vc*GW;k<N;k++)if(near[k]>.5&&A[k]<.6&&skin[k]<.5&&oth[k]<.3){const ft=feat(k),h=dH(ft);p[k]=smooth(-.3,1.2,dB(ft)-h)*(1-smooth(2.2,3.5,h));}
    const dist=new Int32Array(N).fill(-1),queue=[];for(let k=vc*GW;k<N;k++)if(A[k]>.5){dist[k]=0;queue.push(k);}
    for(let qi=0;qi<queue.length;qi++){const k=queue[qi],u=k%GW;if(dist[k]>=reach)continue;for(const n of[u>0?k-1:-1,u<GW-1?k+1:-1,k-GW,k+GW])if(n>=vc*GW&&n<N&&dist[n]<0&&p[n]>.5){dist[n]=dist[k]+1;queue.push(n);}}
    for(let k=0;k<N;k++)if(dist[k]>0)ext[k]=p[k];
    const soft=blur2(ext,GW,GH,1);for(let k=0;k<N;k++){ext[k]=Math.max(ext[k]*.6,soft[k])*(dist[k]>0||soft[k]>.2?1:0);A[k]=Math.max(A[k],ext[k]);}
    // per pixel inside that zone the same colour test draws the strands' outline (cells alone are blocky)
    // whole locks, dark shadows inside the curls included, so they move as locks instead of fragments
    const cr2=Math.max(1,Math.round(.08*CELLS)),closedE=morph(morph(ext,GW,GH,cr2,true),GW,GH,cr2,false);keepLarge(closedE,GW,GH,.02*CELLS*CELLS);
    extCore=blur2(closedE,GW,GH,1);extZone=blur2(morph(closedE,GW,GH,2,true),GW,GH,1);for(let k=0;k<N;k++)A[k]=Math.max(A[k]*(ext[k]>0?0:1),Math.max(A[k],extCore[k]));
    pixHair=(r,g,b)=>{const Yl=.2126*r+.7152*g+.0722*b+1e-4,ft=[Math.log(Yl),r/Yl,b/Yl],h=dH(ft);return smooth(-.3,1.2,dB(ft)-h)*(1-smooth(2.2,3.5,h));};}}
  // local hair colour and local background colour, how far apart they are, and where the edge is
  const r1=Math.max(1,Math.round(.15*CELLS)),r2=Math.max(2,Math.round(.5*CELLS)),wF=new Float32Array(N),wB=new Float32Array(N);
  for(let k=0;k<N;k++){wF[k]=smooth(.7,.95,A[k])*(1-smooth(.3,.6,skin[k]));wB[k]=1-smooth(.05,.3,A[k]);}
  const Fh=col.map(c=>nblur(c,wF,GW,GH,r1,r2)),Bh=col.map(c=>nblur(c,wB,GW,GH,r1,r2));
  const conf=new Float32Array(N),edge=new Float32Array(N),out=morph(A,GW,GH,1,true),inn=morph(A,GW,GH,1,false);
  for(let k=0;k<N;k++){let q=0;for(let c=0;c<3;c++){const e=Fh[c][k]**.45-Bh[c][k]**.45;q+=e*e;}conf[k]=smooth(.07,.2,Math.sqrt(q));edge[k]=smooth(.02,.2,out[k])*(1-smooth(.75,.95,inn[k]))*(1-smooth(.4,.7,skin[k]))*conf[k];}
  // in front of the hair: skin inside its outline or with the hair above and below it in its column (a hand on
  // the hair, the hair passing behind it) and another person's hair
  const cr=Math.max(1,Math.round(.25*CELLS)),closed=morph(morph(A,GW,GH,cr,true),GW,GH,cr,false),front0=new Float32Array(N);
  {const R=Math.round(1.5*CELLS),up=new Int32Array(GH);
   for(let u=0;u<GW;u++){let last=-1e6;for(let v=0;v<GH;v++){if(A[v*GW+u]>.5)last=v;up[v]=v-last;}
    let next=1e6;for(let v=GH-1;v>=0;v--){const k=v*GW+u;if(A[k]>.5)next=v;closed[k]=Math.max(closed[k],up[v]<=R&&next-v<=R?1:0);}}}
  for(let k=0;k<N;k++)front0[k]=Math.max(smooth(.4,.7,skin[k])*smooth(.5,.8,closed[k]),smooth(.3,.6,oth[k]));
  const front=blur2(morph(front0,GW,GH,1,true),GW,GH,1),frontZone=blur2(morph(front0,GW,GH,2,true),GW,GH,1);
  // where the hair ends in each column, smoothed across columns (weighted by how much hair hangs there)
  const v0=Math.max(0,Math.ceil(V(y0))),end=new Float32Array(GW),w=new Float32Array(GW);
  for(let u=0;u<GW;u++){let last=-1,n=0;for(let v=v0;v<GH;v++)if(A[v*GW+u]>.5){last=v;n++;}if(last>=0){end[u]=Y(last+.5);w[u]=Math.min(1,n/(.25*CELLS));}}
  const sig=.35*CELLS,R=Math.ceil(2.5*sig),endS=new Float32Array(GW),wS=new Float32Array(GW);
  for(let u=0;u<GW;u++){let s=0,q=0;for(let j=Math.max(0,u-R);j<=Math.min(GW-1,u+R);j++){const g=Math.exp(-((j-u)**2)/(2*sig*sig))*w[j];s+=g*end[j];q+=g;}endS[u]=q>1e-4?s/q:y0;wS[u]=q;}
  return{F,D,H,y0,yA,x0,x1,f,GW,GH,U,V,own,skinM,ext,extZone,extCore,pixHair,MW,MH,sx,sy,Fh,Bh,edge,front,frontZone,endS,wS};
 }
 // per analysis column, a table from the offset below y0 in the result to the offset in the photo: the lengths are
 // stretched evenly (easing in just under the chin), the ends (the last 45% of the hanging hair, up to three eye
 // distances) move down whole, so that the hair's end moves down by the added length
 function columns(an,add){
  const{y0,D,f,GW,endS,wS}=an,J=Math.max(2,Math.ceil((an.H-y0)*f)+2),inv=new Float32Array(GW*J),adds=new Float32Array(GW),w=new Float32Array(J),Fw=new Float32Array(J);
  for(let u=0;u<GW;u++){const len=Math.max(0,endS[u]-y0);let ad=add*smooth(.3*D,.9*D,len)*smooth(.05,.4,wS[u]),tot=0,mx=1e-6;
   const T=Math.min(3*D,Math.max(.5*D,.45*len));
   for(let j=0;j<J;j++){const sp=j/f;w[j]=sp<len?smooth(0,.8*D,sp)*(1-smooth(len-T-.4*D,len-T,sp)):0;if(w[j]>mx)mx=w[j];}
   for(let j=0;j<J-1;j++)tot+=.5*(w[j]+w[j+1])/f;
   let kx=tot>1e-3?ad/tot:0;if(kx*mx>1.6){kx=1.6/mx;ad=kx*tot;}adds[u]=ad;
   Fw[0]=0;for(let j=1;j<J;j++)Fw[j]=Fw[j-1]+(1+kx*.5*(w[j-1]+w[j]))/f;
   // invert: dest offset j/f -> photo offset
   let i=0;for(let j=0;j<J;j++){const dp=j/f;while(i<J-2&&Fw[i+1]<dp)i++;const a=Fw[i],b=Fw[i+1];inv[u*J+j]=dp>=b&&i>=J-2?dp-ad:(i+clamp((dp-a)/Math.max(1e-6,b-a)))/f;}}
  return{inv,J,adds};}
 function srcOf(an,P,x,dp){if(dp<=0)return dp;const u=clamp((x-an.x0+.5)*an.f-.5,0,an.GW-1),a=u|0,b=Math.min(an.GW-1,a+1),t=u-a,j=dp*an.f,J=P.J;
  if(j>=J-1)return dp-(P.adds[a]*(1-t)+P.adds[b]*t);const j0=j|0,tj=j-j0,I=P.inv;
  return(I[a*J+j0]*(1-tj)+I[a*J+j0+1]*tj)*(1-t)+(I[b*J+j0]*(1-tj)+I[b*J+j0+1]*tj)*t;}
 function render(d,W,H,an,add){
  const{y0,yA,x0,x1,f,GW,GH,own,skinM,extZone,extCore,pixHair,MW,MH,sx,sy,Fh,Bh,edge,front,frontZone}=an,P=columns(an,add);let changed=false;
  const px={a:0,r:0,g:0,b:0},I=[0,0,0];
  // the hair at a pixel: its coverage (map, refined from colours at the edge) and its colour without the background
  const hairAt=(x,y)=>{const i=(y*W+x)*4,u=(x-x0+.5)*f-.5,v=(y-yA+.5)*f-.5,r=linear[d[i]],g=linear[d[i+1]],b=linear[d[i+2]];
   let a=bilinear(own,MW,MH,(x+.5)*sx-.5,(y+.5)*sy-.5);if(pixHair){const z=bilinear(extZone,GW,GH,u,v);if(z>.02)a=Math.max(a,pixHair(r,g,b)*smooth(.05,.4,z),smooth(.2,.7,bilinear(extCore,GW,GH,u,v)));}const fr=bilinear(Fh[0],GW,GH,u,v),fg=bilinear(Fh[1],GW,GH,u,v),fb=bilinear(Fh[2],GW,GH,u,v);
   const br=bilinear(Bh[0],GW,GH,u,v),bg=bilinear(Bh[1],GW,GH,u,v),bb=bilinear(Bh[2],GW,GH,u,v),e=bilinear(edge,GW,GH,u,v);
   if(e>.01){const dr=fr-br,dg=fg-bg,db=fb-bb,q=dr*dr+dg*dg+db*db;if(q>1e-7){const am=clamp(((r-br)*dr+(g-bg)*dg+(b-bb)*db)/q);a+=(am-a)*e;}}
   const t=smooth(.3,.85,a);px.r=fr+(r-fr)*t;px.g=fg+(g-fg)*t;px.b=fb+(b-fb)*t;px.a=a;return px;};
  const S=[0,0,0];
  for(let y=H-1;y>=y0;y--){const dp=y-y0,v=(y-yA+.5)*f-.5;for(let x=x0;x<=x1;x++){
   const s=Math.min(y,y0+srcOf(an,P,x,dp));if(y-s<.01)continue;
   // the stretched hair: source rows above, linearly between two rows
   const r0=Math.floor(s),t=s-r0;let aw=0;S[0]=S[1]=S[2]=0;
   {const h=hairAt(x,r0),w0=1-t;aw+=h.a*w0;S[0]+=h.r*h.a*w0;S[1]+=h.g*h.a*w0;S[2]+=h.b*h.a*w0;}
   if(t>.001&&r0+1<=y){const h=hairAt(x,r0+1);aw+=h.a*t;S[0]+=h.r*h.a*t;S[1]+=h.g*h.a*t;S[2]+=h.b*h.a*t;}
   // in front (the cells, sharpened to the skin map's outline near them)
   const u=(x-x0+.5)*f-.5,fz=bilinear(frontZone,GW,GH,u,v),fr=fz>.01?Math.max(bilinear(front,GW,GH,u,v),fz*smooth(.3,.6,bilinear(skinM,MW,MH,(x+.5)*sx-.5,(y+.5)*sy-.5))):0;
   const o=hairAt(x,y),ao=o.a,fo0=o.r,fo1=o.g,fo2=o.b,at=Math.max(aw,ao);if(at<.003)continue;
   const i=(y*W+x)*4;I[0]=linear[d[i]];I[1]=linear[d[i+1]];I[2]=linear[d[i+2]];
   const kb=smooth(.55,.95,ao),gap=at-aw;
   for(let c=0;c<3;c++){const fo=c===0?fo0:c===1?fo1:fo2,bh=bilinear(Bh[c],GW,GH,u,v);
    let B=ao<.97?clamp((I[c]-fo*ao)/(1-ao)):bh;B+=(bh-B)*kb;
    const hc=(S[c]+fo*gap)/at,val=hc*at+B*(1-at);d[i+c]=enc(val+(I[c]-val)*fr);}
   changed=true;}}
  return changed;
 }
 function keyOf(d,W,H,m,p,F){const y=Math.max(0,Math.round(F.chin-1.2*F.D));return[mapId(m),hash(m.hair,1,4096),W,H,p.g?.cx,p.g?.cy,p.g?.w,p.g?.h,p.owner||0,hash(d,4,4096,Math.min(d.length-4,y*W*4))].join();}
 function prepare(d,W,H,m,p){const F=frame(p,W,H);if(!(F.D>3))return null;const key=keyOf(d,W,H,m,p,F);let found=cache.find(e=>e.key===key);
  if(!found){found={key,value:analyse(d,W,H,m,p)};cache.unshift(found);cache.length=Math.min(cache.length,4);}return found.value;}
 let last=null;
 function apply(data,W,H,maps,people){
  last=null;if(!maps?.hair||!maps.width||!maps.height||!Array.isArray(people))return false;let changed=false;const done=[];
  for(const p of people){const amount=clamp(Number(p?.amount)||0);if(amount<.001||!p.g)continue;const an=prepare(data,W,H,maps,p);if(!an)continue;const add=amount*MAXD*an.D;
   if(render(data,W,H,an,add)){changed=true;done.push({owner:p.owner||0,an,add});}}
  last={maps,W,H,done};return changed;
 }
 // the hair map with the new lengths from the last apply on these maps (each person's hair stretched the way the
 // photo was), for the hair effects that run after this one; the maps unchanged when nothing was stretched
 function extendMaps(maps){
  if(!last||last.maps!==maps||!last.done.length)return maps;const MW=maps.width,MH=maps.height,hair=Uint8Array.from(maps.hair),owners=maps.hairOwners?Uint8Array.from(maps.hairOwners):null;
  for(const{owner,an,add}of last.done){const P=columns(an,add);
   for(let my=0;my<MH;my++){const y=(my+.5)/an.sy-.5;if(y<an.y0)continue;for(let mx=0;mx<MW;mx++){const x=Math.round((mx+.5)/an.sx-.5);if(x<an.x0||x>an.x1)continue;
    const s=an.y0+srcOf(an,P,x,y-an.y0);if(y-s<.01)continue;const fr=bilinear(an.front,an.GW,an.GH,(x-an.x0+.5)*an.f-.5,(y-an.yA+.5)*an.f-.5);
    const a=Math.max(bilinear(an.own,MW,MH,mx,(s+.5)*an.sy-.5),bilinear(an.ext,an.GW,an.GH,(x-an.x0+.5)*an.f-.5,(s-an.yA+.5)*an.f-.5))*(1-fr),k=my*MW+mx,v=Math.round(255*a);if(v>hair[k]){hair[k]=v;if(owners&&a>.5&&owner)owners[k]=owner;}}}}
  return{...maps,hair,hairOwners:owners||maps.hairOwners};
 }
 return{apply,extendMaps,MAXD,_frame:frame,_analyse:analyse};
});
