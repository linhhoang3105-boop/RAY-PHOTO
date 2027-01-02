/* Hair style ("Kiểu tóc"): waves and straightening drawn from the person's own strands.
   - The strands' direction is read from the photo (structure tensor) and a length axis runs along the hair from
     the crown (0) to the tips (1): a geodesic distance through the hair, cheaper through skin (a hand in front,
     the neck) so it goes on behind them, never through the face.
   - Waves (curl > 0): the hair is shifted across its own flow by a sine of the length, so whole locks bend
     together, with a slow phase drift between locks and soft light/dark bands on the bends. The outline moves
     with it; where hair leaves a spot, the background is mirrored in from just outside the old edge.
   - Lock curls (curl > 0, kind 'lon'): the hair is parted into locks along its own flow (a coordinate across the
     flow is set around the crown and carried down each lock), each lock curls in S-bends of its own phase (a
     random walk from lock to lock) so locks part and overlap like set curls, with a soft shadow where they part;
     the curls start soft at the roots, grow and tighten towards the ends, and the hair's own waves are drawn
     out with them, so the curls go the way the hair already bends.
   - Hippy waves (curl > 0, kind 'hippy'): a loose hippie perm from the top of the head down, made like the waves
     from the photo's own hair (nothing drawn over it). The length runs from the top of the head: the parting is
     found (the straight line down the top of the head that best parts the strands running down to the left from
     those running down to the right, by the clear strands only) and each side's length runs from the parting and
     from that side's own top, the two sides never meeting above the chin; without a clear parting (hair combed to
     one side, a fringe, a hand on the head) from the top of the hair round the middle. The waves follow that length
     so they start right at the top of the head (the other kinds treat the whole top as roots and start lower down),
     grow in over the first few percent of the length (the parting stays clean), a little lower at the top and full
     from the temples down, and run across the flow from there with a slow phase drift, but not all in step: the
     hair parts into locks along its flow (smooth noise about a lock wide smeared far along the flow, cut into bands)
     and each lock has its own phase, depth and wave length, mostly the other way round from the next (one swings
     out where its neighbour swings in), with a soft shade where two locks part and the waves smoothed where they
     meet so nothing tears. Kiểu chia lọn (lockSeed) picks another way of parting the hair into locks; Ra vào
     (lockStep, .5 by default) goes from all locks in step (0) to the default turn, and up to 1 also deeper and
     shallower locks with a darker parting between them. Where two locks swinging opposite ways would fold the hair
     back over itself (a swirl like an eye on the photo), the shift is eased out over that spot. The face's skin is kept clear: no wave reaches it and no hair is pulled over it (thin hair at the hairline would lie
     over the forehead as a pale smear), and the combing starts only below the top of the head (the thin hair there,
     over a bright background, would be smeared pale). The sheen on the bends is lighter than for Sóng.
     From v268 on (top) the waves over the head are as plain as those in the lengths: shorter and deeper at the roots,
     the locks nearly in step there, combed right from the parting.
   - Waves, lock curls and hippy waves first comb the hair along its own flow where its strands run one way (a soft
     phone photo: light and dark blotches would otherwise swirl into marble-like veins; hair with crimps of its own
     keeps them), draw fine strands in along the locks, then bend it; the combing only smooths the blotches: the photo's
     own fine strands are put back after it, so the bent hair is as sharp as the photo (no smear). Each bend gets a
     broad shade where it turns away and a narrow sheen in the hair's own colour where it turns to the light.
   - Straightening (curl < 0): the drift of each strand away from a smooth flow is measured along the hair and
     taken out, then the hair is smoothed along the straightened flow (two passes, only from hair) and its own
     fine grain is drawn back out along the flow, only as much as the smoothing took away, so it reads as sleek
     strands instead of a smear and hair that is already straight keeps its look.
   - Things in front of the hair (a hand on it, another person's hair) keep their place and the effect eases
     off around them; when straightening, so do the clothes the hair falls on. The face is never moved.
   apply(data,W,H,maps,people) edits RGBA data in place;
   people: [{g:{cx,cy,w,h} (0-1), owner, curl -1..1, kind ('' waves | 'lon' lock curls | 'hippy' waves from the top of the head), size -.5..1 (Cỡ lọn; below 0 ever smaller waves), from 0-1, to 0-1, hippy only: lockSeed
   0,1,2… (the way the hair parts into locks), lockStep 0-1 (Ra vào: .5 by default)}]. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayHairStyle=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const OUT=[1,1.6,2.4],CELLS=56,TAPS1=5,TAPS2=4,GRAIN=3.5,SHARP=.8;
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const linear=new Float32Array(256);for(let i=0;i<256;i++){const x=i/255;linear[i]=x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}
 function bilinear(m,w,h,u,v){u=u<0?0:u>w-1?w-1:u;v=v<0?0:v>h-1?h-1:v;const x0=u|0,y0=v|0,x1=x0<w-1?x0+1:x0,y1=y0<h-1?y0+1:y0,fx=u-x0,fy=v-y0;
  return(m[y0*w+x0]*(1-fx)+m[y0*w+x1]*fx)*(1-fy)+(m[y1*w+x0]*(1-fx)+m[y1*w+x1]*fx)*fy;}
 function boxBlur(a,w,h,r){const t=new Float32Array(w*h),o=new Float32Array(w*h);if(r<1){o.set(a);return o;}const n=2*r+1;
  for(let y=0;y<h;y++){const row=y*w;let s=0;for(let x=-r;x<=r;x++)s+=a[row+clamp(x,0,w-1)];for(let x=0;x<w;x++){t[row+x]=s/n;s+=a[row+Math.min(w-1,x+r+1)]-a[row+Math.max(0,x-r)];}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[clamp(y,0,h-1)*w+x];for(let y=0;y<h;y++){o[y*w+x]=s/n;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x];}}
  return o;}
 const blur2=(a,w,h,r)=>boxBlur(boxBlur(a,w,h,r),w,h,r);
 // v256: the same box blur (r >= 1), handed out one row at a time from the top, for full-size pictures: only the rows it
 // reaches across are kept. load(y,to) writes row y of the picture into to. Same sums in the same order: same values.
 function rowBlur(w,h,r,load){
  const n=2*r+1,K=2*r+2,line=new Float32Array(w),T=Array.from({length:K},()=>new Float32Array(w)),sums=new Float64Array(w),o=new Float32Array(w);let got=0,at=0;
  const need=y=>{for(;got<=y;got++){load(got,line);const t=T[got%K];let s=0;for(let x=-r;x<=r;x++)s+=line[x<0?0:x>w-1?w-1:x];for(let x=0;x<w;x++){t[x]=s/n;s+=line[x+r+1>w-1?w-1:x+r+1]-line[x-r<0?0:x-r];}}return T[y%K];};
  return()=>{const y=at++;if(!y)for(let k=-r;k<=r;k++){const t=need(k<0?0:k>h-1?h-1:k);for(let x=0;x<w;x++)sums[x]+=t[x];}
   for(let x=0;x<w;x++)o[x]=sums[x]/n;const a=need(Math.min(h-1,y+r+1)),b=T[Math.max(0,y-r)%K];for(let x=0;x<w;x++)sums[x]+=a[x]-b[x];return o;};}
 function morph(a,w,h,r,grow){const t=new Float32Array(w*h),o=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=grow?0:1;const e=Math.min(w-1,x+r);for(let k=Math.max(0,x-r);k<=e;k++){const q=a[y*w+k];if(grow?q>m:q<m)m=q;}t[y*w+x]=m;}
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){let m=grow?0:1;const e=Math.min(h-1,y+r);for(let k=Math.max(0,y-r);k<=e;k++){const q=t[k*w+x];if(grow?q>m:q<m)m=q;}o[y*w+x]=m;}return o;}
 // weighted blur: the average of a over the cells with weight wt (v), and how much weight was near (w)
 function nblur(a,wt,w,h,r){const n=w*h,aw=new Float32Array(n);for(let k=0;k<n;k++)aw[k]=a[k]*wt[k];const s=blur2(aw,w,h,r),q=blur2(wt,w,h,r),o=new Float32Array(n);for(let k=0;k<n;k++)o[k]=q[k]>1e-4?s[k]/q[k]:0;return{v:o,w:q};}
 // smooth value noise on a lattice of the given cell size (deterministic for a seed)
 function noise(w,h,cell,seed){const gw=Math.ceil(w/cell)+2,gh=Math.ceil(h/cell)+2,g=new Float32Array(gw*gh);let s=seed>>>0||1;
  for(let k=0;k<g.length;k++){s=Math.imul(s^s>>>15,2246822519)+374761393>>>0;s^=s<<13;s>>>=0;g[k]=(s%10000)/5000-1;}
  const o=new Float32Array(w*h);for(let y=0;y<h;y++){let v=y/cell;const j=Math.floor(v);v-=j;v=v*v*(3-2*v);for(let x=0;x<w;x++){let u=x/cell;const i=Math.floor(u);u-=i;u=u*u*(3-2*u);
   o[y*w+x]=(g[j*gw+i]*(1-u)+g[j*gw+i+1]*u)*(1-v)+(g[(j+1)*gw+i]*(1-u)+g[(j+1)*gw+i+1]*u)*v;}}return o;}
 // drop connected areas (value >= .5) smaller than min cells
 function keepLarge(p,w,h,min){const seen=new Uint8Array(w*h),stack=[],part=[];
  for(let k=0;k<w*h;k++){if(seen[k]||p[k]<.5)continue;stack.length=part.length=0;stack.push(k);seen[k]=1;
   while(stack.length){const j=stack.pop();part.push(j);const x=j%w,y=(j-x)/w;for(const n of[x>0?j-1:-1,x<w-1?j+1:-1,y>0?j-w:-1,y<h-1?j+w:-1])if(n>=0&&!seen[n]&&p[n]>=.5){seen[n]=1;stack.push(n);}}
   if(part.length<min)for(const j of part)p[j]=0;}
  for(let k=0;k<w*h;k++)if(!seen[k]&&p[k]<.5)p[k]=0;}
 // gaussian colour model in (log Y, r/Y, b/Y); returns a Mahalanobis distance function
 function colourModel(samples){const n=samples.length;if(n<30)return null;const mu=[0,1,2].map(j=>samples.reduce((s,a)=>s+a[j],0)/n),C=[[0,0,0],[0,0,0],[0,0,0]];
  for(const a of samples)for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[i][j]+=(a[i]-mu[i])*(a[j]-mu[j])/n;C[0][0]+=.02;C[1][1]+=.002;C[2][2]+=.002;
  const[a,b,c]=C[0],[,e,f]=C[1],[,,i]=C[2],det=a*(e*i-f*f)-b*(b*i-f*c)+c*(b*f-e*c);if(!(det>0))return null;
  const inv=[[e*i-f*f,c*f-b*i,b*f-c*e],[c*f-b*i,a*i-c*c,b*c-a*f],[b*f-c*e,b*c-a*f,a*e-b*b]].map(r=>r.map(v=>v/det));
  return x=>{const v=[x[0]-mu[0],x[1]-mu[1],x[2]-mu[2]];let q=0;for(let r=0;r<3;r++)for(let s=0;s<3;s++)q+=v[r]*inv[r][s]*v[s];return Math.sqrt(Math.max(0,q));};}
 // index of the nearest cell with bg set (two raster sweeps over 8 neighbours)
 function nearest(bg,w,h){const nb=new Int32Array(w*h).fill(-1),dd=new Float32Array(w*h).fill(Infinity);for(let k=0;k<w*h;k++)if(bg[k]){nb[k]=k;dd[k]=0;}
  const take=(k,n,u,v)=>{const j=nb[n];if(j<0)return;const a=j%w,b=(j-a)/w,q=(u-a)*(u-a)+(v-b)*(v-b);if(q<dd[k]){dd[k]=q;nb[k]=j;}};
  for(let it=0;it<2;it++){
   for(let v=0;v<h;v++)for(let u=0;u<w;u++){const k=v*w+u;if(u>0)take(k,k-1,u,v);if(v>0){take(k,k-w,u,v);if(u>0)take(k,k-w-1,u,v);if(u<w-1)take(k,k-w+1,u,v);}}
   for(let v=h-1;v>=0;v--)for(let u=w-1;u>=0;u--){const k=v*w+u;if(u<w-1)take(k,k+1,u,v);if(v<h-1){take(k,k+w,u,v);if(u<w-1)take(k,k+w+1,u,v);if(u>0)take(k,k+w-1,u,v);}}}
  return nb;}
 // The analysis depends on the photo, the AI maps and the face, not on the slider values: it is kept for the
 // last few renders so dragging a slider only re-draws.
 const cache=[],mapIds=new WeakMap();let mapSeq=0;
 function mapId(m){let id=mapIds.get(m);if(!id){id=++mapSeq;mapIds.set(m,id);}return id;}
 function hash(a,stride,every){let h=2166136261;const n=Math.floor(a.length/stride),step=Math.max(1,Math.floor(n/every));for(let k=0;k<n;k+=step){const i=k*stride;h=Math.imul(h^(a[i]|a[i+1]<<8|a[i+2]<<16),16777619);}return h>>>0;}
 // (v267) the head as it is held: its middle, width and height along its own axes and how far it is turned (roll, from
 // the top of the forehead to the chin), from the face's landmarks. Everything below reads "up", "the top of the head",
 // "the parting" and "the chin" along these axes; a head held within about 12 degrees of upright is read as before
 const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109],TILT=.2;
 function headOf(face,W,H){
  const at=i=>({x:Number(face?.[i]?.x)*W,y:Number(face?.[i]?.y)*H}),a=at(10),b=at(152),roll=Math.atan2(a.x-b.x,b.y-a.y),c=Math.cos(roll),s=Math.sin(roll);if(!Number.isFinite(roll))return null;
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const i of OVAL){const q=at(i),u=q.x*c+q.y*s,v=q.y*c-q.x*s;if(!Number.isFinite(u+v))return null;x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);}
  const u=(x0+x1)/2,v=(y0+y1)/2;return{cx:(u*c-v*s)/W,cy:(u*s+v*c)/H,w:(x1-x0)/W,h:(y1-y0)/H,roll};}
 // this person's hair (image pixels), padded: from the map, down to the tips
 function hairBox(W,H,m,g,owner){
  const roll=g.roll||0,rc=Math.cos(roll),rs=Math.sin(roll);
  const MW=m.width,MH=m.height,cx=g.cx*W,cy=g.cy*H,ax=.5*g.w*W,ay=.5*g.h*H;let x0=W,x1=-1,y0=H,y1=-1;
  for(let my=0;my<MH;my++){const y=(my+.5)*H/MH,ey=(y-cy)/ay;if(!roll&&(ey<-3.6||ey>16))continue;for(let mx=0;mx<MW;mx++){const k=my*MW+mx;if(m.hair[k]<90)continue;const o=m.hairOwners?m.hairOwners[k]:0;if(owner&&o&&o!==owner)continue;
   const x=(mx+.5)*W/MW;
   // (a turned head: its hair still falls straight down the photo)
   if(roll){const a=x-cx,b=y-cy,u=(a*rc+b*rs)/ax,v=(b*rc-a*rs)/ay;if(v<-3.6||v>16||Math.abs(u)>4.5&&Math.abs(a)>4.5*ax)continue;}else if(Math.abs(x-cx)>4.5*ax)continue;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}
  if(x1<0)return null;const pad=.35*ax;
  return{x0:Math.max(0,Math.floor(x0-pad)),x1:Math.min(W-1,Math.ceil(x1+pad)),y0:Math.max(0,Math.floor(y0-pad)),y1:Math.min(H-1,Math.ceil(y1+pad))};}
 // distances through the cost map from the cells where D is 0 (sweeps over 8 neighbours until nothing changes)
 function geodesic(cost,D,AW,AH){
  const S2=Math.SQRT2/2;let ch=0;const relax=(k,n,l)=>{const c=D[n]+(cost[k]+cost[n])*l;if(c<D[k]){D[k]=c;ch++;}};
  for(let it=0;it<12;it++){ch=0;
   for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u;if(cost[k]===Infinity)continue;if(u>0)relax(k,k-1,.5);if(v>0){relax(k,k-AW,.5);if(u>0)relax(k,k-AW-1,S2);if(u<AW-1)relax(k,k-AW+1,S2);}}
   for(let v=AH-1;v>=0;v--)for(let u=AW-1;u>=0;u--){const k=v*AW+u;if(cost[k]===Infinity)continue;if(u<AW-1)relax(k,k+1,.5);if(v<AH-1){relax(k,k+AW,.5);if(u<AW-1)relax(k,k+AW+1,S2);if(u>0)relax(k,k+AW-1,S2);}}
   if(!ch)break;}}
 // (v269) fingers and hands held in front of the hair, also below the chin: skin in narrow pieces (a neck or a shoulder is
 // broad) and the hand they belong to. Hair never goes over them
 function fingersOf({AW,AH,N,fh,hax,skin,own,other,rho,ex,ey,like}){
  const S=new Float32Array(N);for(let k=0;k<N;k++)S[k]=rho[k]>1.08&&own[k]+other[k]<.5&&(skin[k]>.5||like&&like(k))?1:0;
  const r=Math.max(1,Math.round(.13*hax)),wide=morph(morph(S,AW,AH,r,false),AW,AH,r+1,true),thin=new Float32Array(N);
  for(let k=0;k<N;k++)thin[k]=S[k]&&!wide[k]?1:0;
  // (held over the hair: hair on both sides of it)
  const H=new Float32Array(N);for(let k=0;k<N;k++)H[k]=own[k]>.5?1:0;const R=Math.max(2,Math.round(.16*fh)),over=morph(morph(H,AW,AH,R,true),AW,AH,R,false);
  for(let k=0;k<N;k++)if(!over[k])thin[k]=0;keepLarge(thin,AW,AH,.012*2*hax*fh);
  // the rest of the hand: on through the skin a little way, but not up the neck
  const D=new Float32Array(N).fill(-1),q=[];for(let k=0;k<N;k++)if(thin[k]){D[k]=0;q.push(k);}const reach=.5*fh;
  for(let h=0;h<q.length;h++){const k=q[h],u=k%AW;if(D[k]>=reach)continue;for(const n of[u>0?k-1:-1,u<AW-1?k+1:-1,k-AW,k+AW])if(n>=0&&n<N&&D[n]<0&&S[n]&&!(Math.abs(ex[n])<.75&&ey[n]<1.35&&wide[n])){D[n]=D[k]+1;q.push(n);}}
  const o=new Float32Array(N);for(let k=0;k<N;k++)if(D[k]>=0)o[k]=1;return o;}
 function analyse(src,BW,BH,x0,y0,W,H,m,g,owner,join=false,full=false,others=[]){
  const roll=g.roll||0,rc=Math.cos(roll),rs=Math.sin(roll);
  const MW=m.width,MH=m.height,cx=g.cx*W,cy=g.cy*H,ax=.5*g.w*W,ay=.5*g.h*H;
  const f=Math.min(1,CELLS/ax),AW=Math.max(2,Math.ceil(BW*f)),AH=Math.max(2,Math.ceil(BH*f)),N=AW*AH,fh=2*ay*f;
  const X=u=>x0+(u+.5)/f-.5,Y=v=>y0+(v+.5)/f-.5;
  // 1) map layers on the analysis grid
  const own=new Float32Array(N),other=new Float32Array(N),skin=new Float32Array(N),fg=new Float32Array(N),mOwn=new Float32Array(MW*MH),mOther=new Float32Array(MW*MH);
  for(let k=0;k<MW*MH;k++){const o=m.hairOwners?m.hairOwners[k]:0,h=m.hair[k]/255;if(!owner||!o||o===owner)mOwn[k]=h;else mOther[k]=h;}
  for(let v=0;v<AH;v++){const my=(Y(v)+.5)*MH/H-.5;for(let u=0;u<AW;u++){const k=v*AW+u,mx=(X(u)+.5)*MW/W-.5;own[k]=bilinear(mOwn,MW,MH,mx,my);other[k]=bilinear(mOther,MW,MH,mx,my);
   if(m.skin)skin[k]=bilinear(m.skin,MW,MH,mx,my)/255;if(m.foreground)fg[k]=bilinear(m.foreground,MW,MH,mx,my)/255;}}
  // 2) structure tensor of the full resolution gradients, gathered per cell, and each cell's mean colour
  const lum=new Float32Array(BW*BH);for(let i=0;i<BW*BH;i++)lum[i]=.299*src[i*4]+.587*src[i*4+1]+.114*src[i*4+2];
  const Jxx=new Float32Array(N),Jxy=new Float32Array(N),Jyy=new Float32Array(N),cnt=new Float32Array(N),mean=[new Float32Array(N),new Float32Array(N),new Float32Array(N)];
  const cu=new Int32Array(BW);for(let bx=0;bx<BW;bx++)cu[bx]=Math.min(AW-1,Math.floor(bx*f));
  for(let by=0;by<BH;by++){const row=Math.min(AH-1,Math.floor(by*f))*AW,inner=by>0&&by<BH-1;for(let bx=0;bx<BW;bx++){const k=row+cu[bx],i=by*BW+bx;
   cnt[k]++;mean[0][k]+=src[i*4];mean[1][k]+=src[i*4+1];mean[2][k]+=src[i*4+2];
   if(!inner||bx===0||bx===BW-1)continue;const gx=lum[i+1]-lum[i-1],gy=lum[i+BW]-lum[i-BW];Jxx[k]+=gx*gx;Jxy[k]+=gx*gy;Jyy[k]+=gy*gy;}}
  for(let k=0;k<N;k++){const n=cnt[k]||1;Jxx[k]/=n;Jxy[k]/=n;Jyy[k]/=n;for(let c=0;c<3;c++)mean[c][k]/=n;}
  const tr=Math.max(1,Math.round(.05*CELLS)),sxx=blur2(Jxx,AW,AH,tr),sxy=blur2(Jxy,AW,AH,tr),syy=blur2(Jyy,AW,AH,tr);
  const ox=new Float32Array(N),oy=new Float32Array(N),coh=new Float32Array(N);
  for(let k=0;k<N;k++){const a=sxx[k],b=sxy[k],c=syy[k],th=.5*Math.atan2(2*b,a-c)+Math.PI/2;ox[k]=Math.cos(th);oy[k]=Math.sin(th);coh[k]=Math.sqrt((a-c)**2+4*b*b)/(a+c+1e-3);}
  // 3) length axis: distance from the crown, cheap through hair, dearer through skin or the person (a hand in
  //    front, the neck), dearest through the background, never through the face
  const cost=new Float32Array(N),D=new Float32Array(N).fill(Infinity),ex=new Float32Array(N),ey=new Float32Array(N),rho=new Float32Array(N);let seeds=0;
  for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u;if(roll){const a=X(u)+.5-cx,b=Y(v)+.5-cy;ex[k]=(a*rc+b*rs)/ax;ey[k]=(b*rc-a*rs)/ay;}else{ex[k]=(X(u)+.5-cx)/ax;ey[k]=(Y(v)+.5-cy)/ay;}rho[k]=Math.hypot(ex[k],ey[k]);
   cost[k]=rho[k]<1.05?Infinity:own[k]>.3?1:skin[k]>.5||fg[k]>.6?1.6:4;if(cost[k]===1&&ey[k]<-.85&&Math.abs(ex[k])<1.1){D[k]=0;seeds++;}}
  if(!seeds){let best=-1,bd=1e9;for(let k=0;k<N;k++)if(cost[k]===1){const q=Math.hypot(ex[k],ey[k]+1.2);if(q<bd){bd=q;best=k;}}if(best<0)return null;D[best]=0;}
  geodesic(cost,D,AW,AH);
  // hair joined to the crown through hair or skin (stray hair-coloured background is left alone)
  const conn=new Uint8Array(N),stack=[];for(let k=0;k<N;k++)if(D[k]===0){conn[k]=1;stack.push(k);}
  // (v267) through skin it never went: 1.6 is not 1.6 any more once it is stored in cost, so hair below a hand or a
  // shoulder was taken for background and stayed straight. With join it goes on behind them
  while(stack.length){const k=stack.pop(),u=k%AW;for(const n of[u>0?k-1:-1,u<AW-1?k+1:-1,k-AW,k+AW])if(n>=0&&n<N&&!conn[n]&&(join?cost[n]<4:cost[n]===1||cost[n]===1.6)){conn[n]=1;stack.push(n);}}
  const fin=[];for(let k=0;k<N;k++)if(conn[k]&&cost[k]===1&&isFinite(D[k]))fin.push(D[k]);if(fin.length<20)return null;fin.sort((a,b)=>a-b);const Dend=Math.max(1,fin[Math.floor(fin.length*.97)]);
  const mine=new Float32Array(N),Dv=new Float32Array(N),Dw=new Float32Array(N);for(let k=0;k<N;k++){if(conn[k])mine[k]=own[k];if(isFinite(D[k])){Dw[k]=1;Dv[k]=D[k];}}
  const Dl=nblur(Dv,Dw,AW,AH,1).v,Dsm=nblur(Dl,Dw,AW,AH,2).v;
  // 4) flow direction (root -> tip): the strands where they are clear, else down the length axis
  const fx=new Float32Array(N),fy=new Float32Array(N),fw=new Float32Array(N);
  for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u;let gx=Dsm[v*AW+Math.min(AW-1,u+1)]-Dsm[v*AW+Math.max(0,u-1)],gy=Dsm[Math.min(AH-1,v+1)*AW+u]-Dsm[Math.max(0,v-1)*AW+u];const l=Math.hypot(gx,gy)||1;gx/=l;gy/=l;
   let x=ox[k],y=oy[k];if(x*gx+y*gy<0){x=-x;y=-y;}const wc=smooth(.2,.55,coh[k])*.85;fx[k]=wc*x+(1-wc)*gx;fy[k]=wc*y+(1-wc)*gy;fw[k]=Math.max(.02,mine[k]);}
  const dirOf=r=>{const a=nblur(fx,fw,AW,AH,r).v,b=nblur(fy,fw,AW,AH,r).v;for(let k=0;k<N;k++){const l=Math.hypot(a[k],b[k])||1;a[k]/=l;b[k]/=l;}return[a,b];};
  const[dx,dy]=dirOf(Math.max(1,Math.round(.12*CELLS))),[qx,qy]=dirOf(Math.max(2,Math.round(.35*fh)));
  // 5) things in front of the hair: another person's hair, solid non-hair parts of the person, and skin-coloured,
  //    not hair-coloured areas inside the hair outline (a hand resting on it)
  const feat=k=>{const r=linear[Math.round(mean[0][k])],gg=linear[Math.round(mean[1][k])],b=linear[Math.round(mean[2][k])],Yl=.2126*r+.7152*gg+.0722*b+1e-4;return[Math.log(Yl),r/Yl,b/Yl];};
  const every=Math.max(1,Math.floor(N/6000)),skinS=[],hairS=[];
  for(let k=0;k<N;k+=every){if(rho[k]<.85&&skin[k]>.78&&own[k]+other[k]<.16)skinS.push(feat(k));if(mine[k]>.9&&rho[k]>1.1&&rho[k]<3)hairS.push(feat(k));}
  const dSkin=colourModel(skinS),dHair=colourModel(hairS),cr=Math.max(1,Math.round(.06*CELLS)),closed=morph(morph(mine,AW,AH,cr,true),AW,AH,cr,false);
  const hand=new Float32Array(N),front=new Float32Array(N);
  // (by colour only well inside the outline: the soft edge of a light lock over skin reads as skin too)
  const out0=new Float32Array(N);for(let k=0;k<N;k++)out0[k]=closed[k]<.5?1:0;const nearOut=morph(out0,AW,AH,Math.max(2,Math.round(.07*CELLS)),true);
  for(let k=0;k<N;k++){if(rho[k]<1.05||closed[k]<.5)continue;let p=skin[k];if(dSkin&&dHair){const ft=feat(k),ds=dSkin(ft);p=Math.max(p,(1-smooth(2,4,ds))*smooth(-.5,1.5,dHair(ft)-ds)*(1-nearOut[k]));}hand[k]=p;}
  keepLarge(hand,AW,AH,.008*(2*ax*f)*fh);
  // the body and clothes the hair falls on: in front near the head; lower down only kept from being covered when
  // straightening (waves may swing over a sweater, a sideways drift may not smear the ends onto it)
  let solid=null;
  if(m.foreground){const part=new Float32Array(N);for(let k=0;k<N;k++)if(rho[k]>1.05)part[k]=smooth(.4,.7,fg[k])*(1-smooth(.2,.5,closed[k]));
   const ow=Math.max(1,Math.round(.04*CELLS)),opened=morph(morph(part,AW,AH,ow,false),AW,AH,ow,true);for(let k=0;k<N;k++){part[k]=Math.min(part[k],opened[k]);if(ey[k]<.5)front[k]=part[k];}
   solid=part;}
  for(let k=0;k<N;k++)front[k]=Math.max(front[k],hand[k],smooth(.3,.6,other[k]));
  const fingers=full?fingersOf({AW,AH,N,fh,hax:ax*f,skin,own,other,rho,ex,ey,like:dSkin&&dHair?k=>{const ft=feat(k),s=dSkin(ft);return s<2.6&&dHair(ft)>s+.5;}:null}):null;if(fingers)for(let k=0;k<N;k++)front[k]=Math.max(front[k],fingers[k]);
  // (v269) the face of someone else in the photo: the hair of the one behind never swings over it, nor over the jaw and the
  // ears, which stand a little outside the oval
  for(const o of others){const c=Math.cos(o.roll||0),s=Math.sin(o.roll||0),rx=.5*o.w*W,ry=.5*o.h*H;for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u,a=X(u)+.5-o.cx*W,b=Y(v)+.5-o.cy*H,r=Math.hypot((a*c+b*s)/rx,(b*c-a*s)/ry);
   if(r<1.5)front[k]=Math.max(front[k],Math.max(1-smooth(1.08,1.2,r),(1-smooth(1.35,1.5,r))*smooth(.3,.6,skin[k]))*(1-smooth(.3,.6,own[k])));}}
  const fr=morph(front,AW,AH,1,true),ease=blur2(morph(front,AW,AH,4,true),AW,AH,4);
  // 6) what moves with the hair: own hair plus a thin fringe, never a thing in front that the AI took for hair
  //    (skin the hair lies on, like the neck, is only kept from being covered)
  const inHair=new Float32Array(N);for(let k=0;k<N;k++)inHair[k]=front[k]*smooth(.2,.5,own[k]);const cut=morph(inHair,AW,AH,1,true);
  const carry=blur2(morph(mine,AW,AH,1,true),AW,AH,1);for(let k=0;k<N;k++)carry[k]=clamp(Math.max(mine[k],carry[k]))*(1-cut[k]);
  // 7) background for spots the hair leaves: mirrored across the nearest edge, else the local background colour
  const bg=new Uint8Array(N);for(let k=0;k<N;k++)bg[k]=carry[k]<.15?1:0;const nb=nearest(bg,AW,AH),mvx=new Float32Array(N),mvy=new Float32Array(N);
  for(let k=0;k<N;k++){const j=nb[k];if(j<0)continue;const u=k%AW,a=j%AW;mvx[k]=2*(a-u);mvy[k]=2*((j-a)/AW-(k-u)/AW);}
  {const a=nblur(mvx,carry,AW,AH,4).v,b=nblur(mvy,carry,AW,AH,4).v;for(let k=0;k<N;k++)if(carry[k]>0){mvx[k]=a[k];mvy[k]=b[k];}}
  const bgw=new Float32Array(N);for(let k=0;k<N;k++)bgw[k]=(1-carry[k])*(1-fr[k]);const col=mean.map(c=>nblur(c,bgw,AW,AH,6).v);
  // 8) (v222) how thick the hair is: flying hair is a net of strands with the wall showing through, and all of it moved,
  //    combed and shaded as if it were solid hair bends the wall. Where the hair clearly differs from the background next
  //    to it, each cell's mean colour tells the share of hair in it; the thinner, the less is done there. Only near the
  //    outline (a highlight well inside the hair is not a gap)
  //    (and only where it looks like a net: dark strands and bright gaps side by side, a mean step of 10-20 levels over a
  //    quarter of a cell. A sheen or a dyed streak on solid hair is a smooth mix of the same two colours)
  const dens=new Float32Array(N).fill(1),net=new Float32Array(N);
  {const q=Math.max(1,Math.round(.25/f)),s=new Float32Array(N),c=new Float32Array(N);for(let by=q;by<BH-q;by++){const row=Math.min(AH-1,Math.floor(by*f))*AW;for(let bx=q;bx<BW-q;bx++){const i=by*BW+bx,k=row+cu[bx];s[k]+=Math.max(Math.abs(lum[i+q]-lum[i-q]),Math.abs(lum[i+q*BW]-lum[i-q*BW]));c[k]++;}}
   for(let k=0;k<N;k++)if(c[k])s[k]/=c[k];net.set(blur2(s,AW,AH,2));}
  {const deep=morph(own,AW,AH,Math.max(1,Math.round(.08*CELLS)),false),sure=new Float32Array(N);let n=0;
   // (the hair's own colour: from solid hair, and only where there is none of that from a net)
   for(const most of [20,1e9]){n=0;for(let k=0;k<N;k++){sure[k]=deep[k]>.9&&fr[k]<.1&&conn[k]&&net[k]<most?1:0;n+=sure[k];}if(n>20)break;}
   if(n>20){const wide=Math.max(4,Math.round(.3*fh)),reach=.45*fh,H0=mean.map(c=>{let a=0;for(let k=0;k<N;k++)a+=c[k]*sure[k];return a/n;}),Hc=mean.map(c=>nblur(c,sure,AW,AH,wide)),Bc=mean.map(c=>nblur(c,bgw,AW,AH,Math.max(2,Math.round(.05*fh))).v),Pf=blur2(fg,AW,AH,2);
    for(let k=0;k<N;k++){if(own[k]<.05&&carry[k]<.05)continue;const j=nb[k];if(j<0)continue;const u=k%AW,a=j%AW,dist=Math.hypot(a-u,(j-a-k+u)/AW);if(dist>reach)continue;
     // (the room behind, not the face, the neck or the clothes the hair lies on; and a mix of the two colours, not a third)
     const room=(1-smooth(.3,.6,Pf[j]))*(1-smooth(.2,.5,skin[j]));if(room<.01)continue;
     let hb=0,xb=0,mm=0;for(let c=0;c<3;c++){const w=smooth(0,.02,Hc[c].w[k]),h=Hc[c].v[k]*w+H0[c]*(1-w),b=Bc[c][j],q=mean[c][k]-b;hb+=(h-b)**2;xb+=q*(h-b);mm+=q*q;}
     const off=Math.sqrt(Math.max(0,mm-xb*xb/Math.max(1,hb))/Math.max(1,hb));
     // (against what the map says is there: a half covered cell on the edge of solid hair is not thin hair)
     const share=clamp(xb/Math.max(1,hb)/Math.max(.25,own[k])),sureOf=room*smooth(60,120,Math.sqrt(hb))*(1-smooth(.18,.32,off))*(1-smooth(.6,1,dist/reach))*smooth(10,20,net[k]);dens[k]=1-(1-share)*sureOf;}}}
  const dm=new Float32Array(N);for(let k=0;k<N;k++)dm[k]=Math.max(.01,own[k]*own[k]);const thick=nblur(dens,dm,AW,AH,Math.max(1,Math.round(.05*fh))).v;for(let k=0;k<N;k++)thick[k]=smooth(.4,.8,thick[k]);
  // 9) (v222) where the background beside the hair has a pattern (stripes on a wall, a window, flyaways), the mirrored
  //    fill of step 7 shows as broken stripes: how much pattern there is next to each cell, and the way out of the hair
  const rough=new Float32Array(N),outx=new Float32Array(N),outy=new Float32Array(N);
  {const l1=new Float32Array(N),l2=new Float32Array(N);for(let k=0;k<N;k++){const l=.299*mean[0][k]+.587*mean[1][k]+.114*mean[2][k];l1[k]=l;l2[k]=l*l;}
   const R=Math.max(2,Math.round(.1*fh)),a=nblur(l1,bgw,AW,AH,R).v,b=nblur(l2,bgw,AW,AH,R).v,S=blur2(own,AW,AH,Math.max(1,Math.round(.03*fh))),t=new Float32Array(N);
   for(let k=0;k<N;k++){const j=nb[k]<0?k:nb[k];t[k]=smooth(4,10,Math.sqrt(Math.max(0,b[j]-a[j]*a[j])));}rough.set(blur2(t,AW,AH,Math.max(1,Math.round(.03*fh))));
   for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u,gx=S[v*AW+Math.max(0,u-1)]-S[v*AW+Math.min(AW-1,u+1)],gy=S[Math.max(0,v-1)*AW+u]-S[Math.min(AH-1,v+1)*AW+u],l=Math.hypot(gx,gy);if(l>1e-3){outx[k]=gx/l;outy[k]=gy/l;}}}
  if(solid)for(let k=0;k<N;k++)solid[k]=Math.max(solid[k],fr[k]);
  // (v267) hair that goes on behind an arm or a shoulder: swinging away from it would uncover what nobody knows (the fill
  // showed the arm's or the shirt's colour inside the hair), swinging over it would paint hair on the hand. Hair rests
  // there: beside skin and clothes with hair on both sides (not the neck), and where the strands run into the body
  if(join){const occ=new Float32Array(N),R=Math.max(2,Math.round(.3*fh)),both=morph(morph(mine,AW,AH,R,true),AW,AH,R,false);
   for(let k=0;k<N;k++){if(rho[k]<1.08)continue;const body=Math.max(smooth(.4,.7,skin[k]),smooth(.5,.8,fg[k]));
    if(mine[k]<.3){if(!(Math.abs(ex[k])<.8&&ey[k]>.6&&ey[k]<1.6))occ[k]=body*(1-smooth(.1,.3,own[k]+other[k]))*smooth(.5,.8,both[k])*smooth(.4,.7,skin[k]);}
    else if(nb[k]>=0){const j=nb[k],u=k%AW,a=j%AW;if(Math.hypot(a-u,(j-a-k+u)/AW)<3)occ[k]=smooth(.2,.5,outx[k]*dx[k]+outy[k]*dy[k])*Math.max(smooth(.4,.7,skin[j]),smooth(.5,.8,fg[j]))*(1-smooth(.1,.3,own[j]));}}
   const e=blur2(morph(occ,AW,AH,4,true),AW,AH,4);for(let k=0;k<N;k++)ease[k]=Math.max(ease[k],e[k]);}
  const easeS=solid?blur2(morph(solid,AW,AH,4,true),AW,AH,4):ease;if(solid)for(let k=0;k<N;k++)easeS[k]=Math.max(easeS[k],ease[k]);
  return{roll,join,person:fg,hu:(cx-x0+.5)*f-.5,hv:(cy-y0+.5)*f-.5,hax:ax*f,hay:ay*f,f,AW,AH,N,fh,D:Dl,Dend,dx,dy,qx,qy,ox,oy,coh,mine,own,skin,rho,ex,ey,front:fr,solid:solid||fr,ease,easeS,carry,mvx,mvy,col,mean,cost,thick,dens,rough,outx,outy};
 }
 // the hair's own waviness: the slope of the strands across a smooth flow, integrated from the roots down, is each
 // strand's drift; the drift minus its slow trend (es - lo) is how far the strand waves off the smooth flow
 function drift(an){
  if(an.drift)return an.drift;const{AW,AH,N,fh,D,qx,qy,ox,oy,coh,mine}=an,tb0=new Float32Array(N),wb=new Float32Array(N),e=new Float32Array(N),order=[];
  for(let k=0;k<N;k++){const Sx=qx[k],Sy=qy[k];let o1=ox[k],o2=oy[k];if(o1*Sx+o2*Sy<0){o1=-o1;o2=-o2;}
   tb0[k]=clamp((-o1*Sy+o2*Sx)/Math.max(.35,o1*Sx+o2*Sy),-1.5,1.5);wb[k]=smooth(.12,.4,coh[k])*Math.max(mine[k],.01);if(isFinite(D[k]))order.push(k);}
  order.sort((a,b)=>D[a]-D[b]);const tb=nblur(tb0,wb,AW,AH,Math.max(1,Math.round(.035*fh))).v;
  for(const k of order){const u=k%AW,v=(k-u)/AW;e[k]=bilinear(e,AW,AH,u-qx[k],v-qy[k])+tb[k]*smooth(.2,.5,mine[k]);}
  const mw=new Float32Array(N);for(let k=0;k<N;k++)mw[k]=Math.max(mine[k],.01);
  const es=nblur(e,mw,AW,AH,Math.max(1,Math.round(.04*fh))).v,lo=nblur(es,mw,AW,AH,Math.max(2,Math.round(.15*fh))).v,w=new Float32Array(N);for(let k=0;k<N;k++)w[k]=es[k]-lo[k];
  an.drift={w,order};return an.drift;}
 // a coordinate across the hair's flow (cells): set by the angle around the crown and carried down each lock along
 // the flow, so equal values follow one lock from the roots to the tips
 function acrossOf(an){
  if(an.across)return an.across;const{AW,AH,N,fh,D,Dend,qx,qy,mine,ex,ey}=an,{order}=drift(an),across=new Float32Array(N),has=new Uint8Array(N);
  for(const k of order){const u=k%AW,v=(k-u)/AW;let val=NaN;
   if(D[k]/Dend>.06){const pu=u-qx[k]*1.5,pv=v-qy[k]*1.5,a=Math.floor(pu),b=Math.floor(pv),fu=pu-a,fv=pv-b;let sw=0,sv=0;
    for(const[i,j,w]of[[a,b,(1-fu)*(1-fv)],[a+1,b,fu*(1-fv)],[a,b+1,(1-fu)*fv],[a+1,b+1,fu*fv]]){if(i<0||j<0||i>=AW||j>=AH)continue;const q=j*AW+i;if(has[q]&&w>0){sw+=w;sv+=w*across[q];}}
    if(sw>.2)val=sv/sw;}
   if(!(val===val))val=Math.atan2(ex[k],-ey[k])*.65*fh;across[k]=val;has[k]=1;}
  {const wt=new Float32Array(N);for(let k=0;k<N;k++)wt[k]=has[k]?Math.max(mine[k],.02):0;const sm=nblur(across,wt,AW,AH,Math.max(1,Math.round(.05*fh)));
   for(let k=0;k<N;k++)across[k]=has[k]?sm.v[k]:sm.w[k]>1e-4?sm.v[k]:0;}
  an.across={across,has};return an.across;}
 // fine strands: value noise across the flow (a strand a few pixels wide), stretched far along it, in octaves that
 // are left out where they would be finer than a pixel (so the preview and the full photo look alike)
 const hsh=(i,j)=>{let h=(Math.imul(i,374761393)+Math.imul(j,668265263))|0;h=Math.imul(h^h>>>13,1274126177);h^=h>>>16;return(h&65535)/32768-1;};
 const vnoise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=hsh(i,j),b=hsh(i+1,j),c=hsh(i,j+1),e=hsh(i+1,j+1);return(a+(b-a)*u)*(1-v)+(c+(e-c)*u)*v;};
 function strands(a,s,w0){let o=0;for(let n=0,w=w0;n<3;n++,w*=2){const g=smooth(1.1,2.4,w);if(g>0)o+=g*(n===0?.5:n===1?.35:.25)*vnoise(a/w,s/(w*22)+n*31.7);}return o;}
 // the hair combed along its flow where it curls (only from hair), with fine strands drawn in across the flow;
 // RGB, the source elsewhere. KD: how much of the photo's own fine strands is put back (more where the bends are
 // tighter, as for the hippy waves: their resampling softens the strands more)
 function combed(src,BW,BH,an,wgt,curl,KD=1.2,ST=.32){
  const{f,AW,AH,N,fh,D,dx,dy,qx,qy,ox,oy,coh,carry}=an,keep=an.front,{across}=acrossOf(an),BN=BW*BH,out=new Uint8ClampedArray(BN*3);
  // only where the strands run one way (soft, streaky hair): hair with crimps or curls of its own keeps them
  // (v222) combed along the strands themselves where they are clear: the broad flow cuts across them where the hair turns
  // in, and the combing would smear them into stripes. Where the strands still lie across it, it is not combed
  if(!an.combW){const c=new Float32Array(N),r=Math.max(1,Math.round(.035*fh)),fw=new Float32Array(N);let hx=new Float32Array(N),hy=new Float32Array(N);
   for(let k=0;k<N;k++){const s=ox[k]*dx[k]+oy[k]*dy[k]<0?-1:1,t=smooth(.2,.5,coh[k]);hx[k]=qx[k]+(s*ox[k]-qx[k])*t;hy[k]=qy[k]+(s*oy[k]-qy[k])*t;fw[k]=Math.max(.02,an.mine[k]);}
   hx=nblur(hx,fw,AW,AH,r).v;hy=nblur(hy,fw,AW,AH,r).v;for(let k=0;k<N;k++){const l=Math.hypot(hx[k],hy[k])||1;hx[k]/=l;hy[k]/=l;c[k]=smooth(.35,.75,coh[k])*smooth(.85,.97,Math.abs(ox[k]*hx[k]+oy[k]*hy[k]));}
   an.combX=hx;an.combY=hy;an.combW=blur2(c,AW,AH,Math.max(1,Math.round(.04*fh)));}
  const amt=smooth(0,.35,curl),cw=an.combW,hx=an.combX,hy=an.combY;for(let k=0,q=0;k<BN;k++,q+=3){out[q]=src[k*4];out[q+1]=src[k*4+1];out[q+2]=src[k*4+2];}
  // v256: the combing goes down the photo a row at a time. Two smoothings along the flow (step, then three times as far)
  // and the finished row, from rings that hold only the rows the two reach across. It used to hold eight pictures of
  // the hair's box at once (some 700 MB on a 12 MP photo, more than a phone gives the page), and to make four small
  // arrays at every sample. The sums are the same ones in the same order, so every byte is as before.
  const step=Math.max(.7,.0042*fh/f),R1=Math.ceil(step*5)+2,R2=Math.ceil(step*12)+2,KW=2*R2+R1+3,K0=2*R1+2,K1=2*R2+2,row3=BW*3;
  const Al=new Uint8Array(BW*KW),Wl=new Float32Array(BW*KW),busy=new Uint8Array(KW),S0=new Float32Array(row3*K0),S1=new Float32Array(row3*K1),c2=new Float32Array(row3);let weighed=0,read=0,first=0;
  // how much of a pixel is combed (Wl) and how much hair it holds (Al)
  const weigh=y=>{const o=(y%KW)*BW,v=(y+.5)*f-.5;let any=0;Al.fill(0,o,o+BW);Wl.fill(0,o,o+BW);
   for(let bx=0;bx<BW;bx++){const u=(bx+.5)*f-.5,w=bilinear(wgt,AW,AH,u,v)*bilinear(cw,AW,AH,u,v);if(w<.01)continue;Al[o+bx]=Math.round(255*bilinear(carry,AW,AH,u,v)*(1-bilinear(keep,AW,AH,u,v)));Wl[o+bx]=w*amt;any=1;}
   busy[y%KW]=any;};
  // one smoothed row: from (a ring of K rows) into to at o
  const pass=(from,K,to,o,by,st,taps)=>{const wo=(by%KW)*BW,v=(by+.5)*f-.5;
   for(let bx=0;bx<BW;bx++){if(Wl[wo+bx]<.01||Al[wo+bx]<3)continue;
    const u=(bx+.5)*f-.5,Sx=bilinear(hx,AW,AH,u,v),Sy=bilinear(hy,AW,AH,u,v);let sw=0,r=0,g=0,b=0;
    for(let j=-taps;j<=taps;j++){let x=bx+Sx*st*j,y=by+Sy*st*j;x=x<0?0:x>BW-1?BW-1:x;y=y<0?0:y>BH-1?BH-1:y;const xa=x|0,ya=y|0,xb=xa<BW-1?xa+1:xa,yb=ya<BH-1?ya+1:ya,fx=x-xa,fy=y-ya,tw=1-Math.abs(j)/(taps+1),
      wa=(ya%KW)*BW,wb=(yb%KW)*BW,pa=(ya%K)*row3,pb=(yb%K)*row3;let ww=(1-fx)*(1-fy)*tw*Al[wa+xa],q=pa+xa*3;
     if(ww>0){sw+=ww;r+=from[q]*ww;g+=from[q+1]*ww;b+=from[q+2]*ww;}
     ww=fx*(1-fy)*tw*Al[wa+xb];if(ww>0){q=pa+xb*3;sw+=ww;r+=from[q]*ww;g+=from[q+1]*ww;b+=from[q+2]*ww;}
     ww=(1-fx)*fy*tw*Al[wb+xa];if(ww>0){q=pb+xa*3;sw+=ww;r+=from[q]*ww;g+=from[q+1]*ww;b+=from[q+2]*ww;}
     ww=fx*fy*tw*Al[wb+xb];if(ww>0){q=pb+xb*3;sw+=ww;r+=from[q]*ww;g+=from[q+1]*ww;b+=from[q+2]*ww;}}
    if(sw>1e-3){const q=o+bx*3;to[q]=r/sw;to[q+1]=g/sw;to[q+2]=b/sw;}}};
  // the first smoothing down to row y, and what it reads: the photo's own rows are taken before the finished ones replace them
  const down=y=>{for(;first<=y;first++){for(const end=Math.min(BH-1,first+R1);read<=end;read++){weigh(read);S0.set(out.subarray(read*row3,(read+1)*row3),(read%K0)*row3);}
   const a=(first%K0)*row3,o=(first%K1)*row3;S1.set(S0.subarray(a,a+row3),o);if(busy[first%KW])pass(S0,K0,S1,o,first,step,5);}};
  // the photo's own fine strands (what a blur of a pixel or two takes away): put back after the combing, so it only
  // smooths the blotches and the hair stays as sharp as the photo instead of smeared
  const light=(y,to)=>{for(let x=0,i=y*BW*4;x<BW;x++,i+=4)to[x]=.299*src[i]+.587*src[i+1]+.114*src[i+2];},soften=rowBlur(BW,BH,Math.max(1,Math.round(.0025*fh/f)),light),L0=new Float32Array(BW);
  // strands fade where the across coordinate folds or tears (where carried locks meet)
  const w0=Math.max(.5,.0035*fh/f),Dz=new Float32Array(D.length),sg=new Float32Array(D.length);for(let k=0;k<D.length;k++)Dz[k]=isFinite(D[k])?D[k]:0;
  for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u,gx=(across[v*AW+Math.min(AW-1,u+1)]-across[v*AW+Math.max(0,u-1)])/2,gy=(across[Math.min(AH-1,v+1)*AW+u]-across[Math.max(0,v-1)*AW+u])/2,g=Math.hypot(gx,gy);
   // v222: and where that coordinate does not follow the hair (round the crown it is set by the angle round the face): the
   // strands would be drawn as stripes across the real ones. It must run along the flow, and along the clear strands
   const al=Math.abs(gx*qy[k]-gy*qx[k])/Math.max(1e-4,g),ao=Math.abs(gx*oy[k]-gy*ox[k])/Math.max(1e-4,g);
   sg[k]=smooth(.25,.6,g)*(1-smooth(1.8,3.5,g))*smooth(.8,.96,al)*(1-smooth(.2,.5,coh[k])*(1-smooth(.95,.995,ao)));}
  const sgb=blur2(sg,AW,AH,1);
  for(let by=0;by<BH;by++){const v=(by+.5)*f-.5,wo=(by%KW)*BW,to=by*row3,lb=soften();down(Math.min(BH-1,by+R2));if(!busy[by%KW])continue;
   const a=(by%K1)*row3;c2.set(S1.subarray(a,a+row3));pass(S1,K1,c2,0,by,step*3,4);light(by,L0);
   for(let bx=0;bx<BW;bx++){const wl=Wl[wo+bx],al=Al[wo+bx];if(wl<.01||al<3)continue;const u=(bx+.5)*f-.5,m=Math.min(1,wl)*.8*al/255;
    const t=1+ST*Math.min(1,wl)*bilinear(sgb,AW,AH,u,v)*strands(bilinear(across,AW,AH,u,v)/f,bilinear(Dz,AW,AH,u,v)/f,w0);
    const hd=KD*m*(L0[bx]-lb[bx]);for(let c=0;c<3;c++){const q=to+bx*3+c,o=out[q];out[q]=(o+(c2[bx*3+c]-o)*m)*t+hd;}}}
  return out;}
 // the parting: the line down the top of the head that best parts the strands running down to the left from those
 // running down to the right (by the clear strands only: dark hair at the crown often shows none), kept smooth, from
 // the top of the hair to where it meets the forehead. null where the strands do not part so (hair combed to one
 // side, a fringe over the forehead, a hand on the head)
 function partingOf(an){
  const{AW,AH,N,mine,rho,ex,ey,ox,oy,coh}=an,wL=new Float32Array(N),wR=new Float32Array(N);
  for(let k=0;k<N;k++){if(mine[k]<.5||rho[k]<1.02||ey[k]>=-.55)continue;const t=oy[k]<0?-ox[k]:ox[k],w=smooth(.2,.45,coh[k]);wL[k]=w*clamp(-t/.4);wR[k]=w*clamp(t/.4);}
  let v0=-1,v1=-1;for(let v=0;v<AH;v++){if(ey[v*AW]>=-.6)break;for(let u=0;u<AW;u++){const k=v*AW+u;if(mine[k]>.5&&rho[k]>1.02&&Math.abs(ex[k])<1){if(v0<0)v0=v;v1=v;break;}}}
  if(v0<0||v1-v0<6)return null;
  // a straight line (a parting is one), leaning at most a little: the one with the fewest strands on the wrong side
  const nr=v1-v0+1,RC=new Float32Array(nr*AW);let ev=0;
  for(let v=v0;v<=v1;v++){const r=v*AW,o=(v-v0)*AW;let a=0;for(let u=0;u<AW;u++){RC[o+u]=a;a+=wR[r+u];ev+=wR[r+u]+wL[r+u];}a=0;for(let u=AW-1;u>=0;u--){a+=wL[r+u];RC[o+u]+=a;}}
  let cb=Infinity,ubest=-1,sbest=0;const SL=.6;
  for(let ub=0;ub<AW;ub++){if(Math.abs(ex[v1*AW+ub])>.8)continue;for(let i=0;i<=40;i++){const sl=-SL+SL*i/20;let c=0;
   for(let v=v0;v<=v1&&c<cb;v++){const u=Math.round(ub+(v-v1)*sl);if(u<0||u>=AW){c=Infinity;break;}c+=RC[(v-v0)*AW+u];}if(c<cb){cb=c;ubest=ub;sbest=sl;}}}
  if(ubest<0||!(cb<.06*ev))return null;
  const pu=new Int32Array(AH);for(let v=0;v<AH;v++)pu[v]=Math.round(ubest+(Math.max(v0,Math.min(v1,v))-v1)*sbest);
  let ve=v1;for(let v=v0;v<=v1;v++)if(rho[v*AW+pu[v]]<1.02){ve=v;break;}if(Math.abs(ex[ve*AW+pu[ve]])>.75)return null;
  for(let v=ve+1;v<AH;v++)pu[v]=pu[ve];return{pu,v0,ve};}
 // (v267) the top of a turned head, upright: the cells above the chin sampled along the head's own axes (the strands'
 // directions turned with them), so the parting and the tops of the hair are found as on an upright head
 function uprighted(an){
  const{AW,AH,roll,hu,hv,hax,hay}=an,c=Math.cos(roll),s=Math.sin(roll),w=2*Math.ceil(1.7*hax)+1,h=Math.ceil(4.7*hay),N=w*h,o={AW:w,AH:h,N};
  for(const k of ['mine','rho','ex','ey','ox','oy','coh'])o[k]=new Float32Array(N);const to=new Int32Array(N).fill(-1);
  const u0=(w-1)/2,v0=3.6*hay;
  for(let v=0;v<h;v++)for(let u=0;u<w;u++){const q=v*w+u,a=u-u0,b=v-v0,x=Math.round(hu+a*c-b*s),y=Math.round(hv+a*s+b*c);o.ex[q]=a/hax;o.ey[q]=b/hay;o.rho[q]=Math.hypot(o.ex[q],o.ey[q]);
   if(x<0||y<0||x>=AW||y>=AH)continue;const k=y*AW+x;to[q]=k;o.mine[q]=an.mine[k];o.coh[q]=an.coh[k];o.ox[q]=an.ox[k]*c+an.oy[k]*s;o.oy[q]=an.oy[k]*c-an.ox[k]*s;}
  // where a cell of the photo's grid lies on it
  const at=k=>{const x=k%AW-hu,y=(k-k%AW)/AW-hv;return[x*c+y*s+u0,y*c-x*s+v0];};
  return{o,to,at};}
 // the flow root -> tip along a given length axis: the strands where they are clear, else down the axis; smoothed
 function flowAlong(an,Dc){
  const{AW,AH,N,ox,oy,coh,mine}=an,fx=new Float32Array(N),fy=new Float32Array(N),fw=new Float32Array(N),Dv=new Float32Array(N),Dw=new Float32Array(N);
  for(let k=0;k<N;k++)if(isFinite(Dc[k])){Dv[k]=Dc[k];Dw[k]=1;}
  const Ds=nblur(Dv,Dw,AW,AH,2).v;
  for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u;if(!Dw[k])continue;let gx=Ds[v*AW+Math.min(AW-1,u+1)]-Ds[v*AW+Math.max(0,u-1)],gy=Ds[Math.min(AH-1,v+1)*AW+u]-Ds[Math.max(0,v-1)*AW+u];const l=Math.hypot(gx,gy)||1;gx/=l;gy/=l;
   let x=ox[k],y=oy[k];if(x*gx+y*gy<0){x=-x;y=-y;}const wc=smooth(.2,.55,coh[k])*.8;fx[k]=wc*x+(1-wc)*gx;fy[k]=wc*y+(1-wc)*gy;fw[k]=Math.max(.02,mine[k]);}
  const r=Math.max(1,Math.round(.05*CELLS)),a=nblur(fx,fw,AW,AH,r).v,b=nblur(fy,fw,AW,AH,r).v;for(let k=0;k<N;k++){const l=Math.hypot(a[k],b[k])||1;a[k]/=l;b[k]/=l;}
  return{Dc,fx:a,fy:b};}
 // the length for the hippy waves, from the top of the head: each side of the parting from its own top and from the
 // parting itself (its strands grow from there), the sides never meeting above the chin, so the waves start at the
 // parting and run down each side; without a clear parting the whole head from the top of the hair round the middle
 function crownLen(an){
  if(an.crownLen)return an.crownLen;const{AW,AH,N,mine,ex,ey,cost}=an,up=an.roll?uprighted(an):null,PT=partingOf(up?up.o:an),Dc=new Float32Array(N).fill(Infinity);
  // roots: the top of the hair (each column's first hair cell above the forehead, round the middle)
  const tops=up?(cs,D,use)=>{const{AW:w,AH:h,mine:m,ex:x,ey:y}=up.o;let n=0;for(let u=0;u<w;u++){if(!use(u))continue;for(let v=0;v<h;v++){const q=v*w+u,k=up.to[q];if(Math.abs(x[q])>.5||y[q]>-.7)break;if(k>=0&&cs[k]===1&&m[q]>.5){D[k]=0;n++;break;}}}return n;}:
   (cs,D,use)=>{let n=0;for(let u=0;u<AW;u++){if(!use(u))continue;for(let v=0;v<AH;v++){const k=v*AW+u;if(Math.abs(ex[k])>.5||ey[k]>-.7)break;if(cs[k]===1&&mine[k]>.5){D[k]=0;n++;break;}}}return n;};
  let done=false;
  if(PT){const{pu,v0,ve}=PT,Ds=[],off=new Float32Array(up?N:0),row=new Float32Array(up?N:0);
   // (a turned head: how far each cell is from the parting, across it, and how far down it)
   if(up)for(let k=0;k<N;k++){const[u,v]=up.at(k);row[k]=v;off[k]=u-pu[clamp(Math.round(v),0,up.o.AH-1)];}
   for(let s=0;s<2;s++){const cs=new Float32Array(N),D=new Float32Array(N).fill(Infinity);for(let k=0;k<N;k++){const u=k%AW;cs[k]=(up?off[k]<0?0:1:u<pu[(k-u)/AW]?0:1)!==s&&ey[k]<1?Infinity:cost[k];}
    if(!tops(cs,D,u=>(u<pu[v0])===!s))break;
    if(up){for(let k=0;k<N;k++)if(row[k]>v0-.5&&row[k]<ve+.5&&Math.abs(off[k])<1.1&&cs[k]===1&&mine[k]>.5)D[k]=0;}
    else for(let v=v0;v<=ve;v++){const u=s?pu[v]:pu[v]-1;if(u<0||u>=AW)continue;const k=v*AW+u;if(cs[k]===1&&mine[k]>.5)D[k]=0;}
    geodesic(cs,D,AW,AH);Ds.push(D);}
   if(Ds.length===2){for(let k=0;k<N;k++)Dc[k]=Math.min(Ds[0][k],Ds[1][k]);done=true;}}
  if(!done){if(!tops(cost,Dc,()=>true))for(let k=0;k<N;k++)if(an.D[k]<1)Dc[k]=0;geodesic(cost,Dc,AW,AH);}
  let Dend=1;{const v=[];for(let k=0;k<N;k++)if(mine[k]>.5&&isFinite(Dc[k]))v.push(Dc[k]);v.sort((a,b)=>a-b);if(v.length)Dend=Math.max(1,v[Math.floor(v.length*.97)]);}
  const fl=flowAlong(an,Dc);an.crownLen={Dc,Dend,fx:fl.fx,fy:fl.fy};return an.crownLen;}
 // hippy waves: wavelength over the face height (at Cỡ lọn 0, and its range), their height over the wavelength, how far
 // down the length they grow in from the parting, how much their phase drifts, how much of the waves' height there is
 // at the top of the head, where the combing starts and is full (down the length), how near the face they reach (over
 // the face's size), the sheen on their bends, how much of the photo's fine strands the combing puts back
 const NARROW=.34;
 const TA=1.3,TT=.35,TL=.55,TE=.6,HL0=.3,HL1=.7,HA=.18,HR=.06,HN=1,HTOP=.6,HC0=.15,HC1=.35,HG0=1.02,HG1=1.15,HSH=.4,HKD=1.5,
  HLW0=.3,HLW1=.2,HLL=3,HQ=1,HBW=.18,HPJ=.3,HAV=.35,HKV=.1,HED=.15,HSM=.03,HAV2=.25,HED2=.1,
  HFT=.2,HFG=.022,HFS=.03,HFI=8,
  SMIN=-.5,SN=1.2,SL0=.4,
  // (v269) Sóng and Lọn to one sees at the first press, also on a small face in a group: a shorter wave that swings further
  // (YA, at most YC of a lock's room), starts nearer the cheek when little hair hangs below the chin (Y0), and keeps its
  // swing beside clothes (YN) and in a narrow tail (YT); every fourth lock still runs calmer (YF)
  YA=1.15,YC=.66,YL=.78,YO=.85,YG=.16,YS=.2,Y0=.36,YP=.18,YF=.45,YU=[.35,1.8],YT=.85,YH=1.2,YN=.8;
 // the hippy locks: smooth noise about one lock wide, smeared far along the hair's flow (a line integral on a coarse
 // grid), so it keeps its value down a lock and the next lock has another; scaled to mean 0 and spread 1 over the hair
 function lockField(an,CL,cell,len,seed,div=8){
  const{AW,AH,mine}=an,{fx,fy}=CL,s=Math.max(1,Math.round(cell/div)),cw=Math.ceil(AW/s),ch=Math.ceil(AH/s),M=cw*ch,
   nz=noise(cw,ch,cell/s,seed),gx=new Float32Array(M),gy=new Float32Array(M),gm=new Float32Array(M),o=new Float32Array(M),wt=new Float32Array(M);
  for(let j=0;j<ch;j++)for(let i=0;i<cw;i++){const k=Math.min(AH-1,j*s)*AW+Math.min(AW-1,i*s),q=j*cw+i;gx[q]=fx[k];gy[q]=fy[k];gm[q]=mine[k];}
  const at=(a,u,v)=>{const i=Math.min(cw-2,Math.max(0,Math.floor(u))),j=Math.min(ch-2,Math.max(0,Math.floor(v))),fu=clamp(u-i),fv=clamp(v-j),q=j*cw+i;
   return(a[q]*(1-fu)+a[q+1]*fu)*(1-fv)+(a[q+cw]*(1-fu)+a[q+cw+1]*fu)*fv;};
  const L=Math.max(2,Math.round(len/s));
  for(let q=0;q<M;q++){if(gm[q]<.2)continue;wt[q]=1;let sw=0,sv=0;
   for(const dir of[1,-1]){let u=q%cw,v=(q-u)/cw,px=gx[q]*dir,py=gy[q]*dir;
    for(let t=dir>0?0:1;t<=L;t++){if(t){let ax=at(gx,u,v),ay=at(gy,u,v);const m=Math.hypot(ax,ay);if(m<.2)break;ax/=m;ay/=m;if(ax*px+ay*py<0){ax=-ax;ay=-ay;}
      px=ax;py=ay;u+=ax;v+=ay;if(u<0||v<0||u>cw-1||v>ch-1)break;}
     const w=.5+.5*Math.cos(Math.PI*t/(L+1));sw+=w;sv+=w*at(nz,u,v);}}
   o[q]=sv/sw;}
  const b=nblur(o,wt,cw,ch,Math.max(1,Math.round(.25*cell/s))).v;let n=0,m=0,m2=0;for(let q=0;q<M;q++)if(wt[q]){n++;m+=b[q];m2+=b[q]*b[q];}
  m/=n||1;const sd=Math.sqrt(Math.max(1e-8,m2/(n||1)-m*m)),z=new Float32Array(AW*AH);
  for(let v=0;v<AH;v++)for(let u=0;u<AW;u++)z[v*AW+u]=(at(b,u/s,v/s)-m)/sd;return z;}
 // the three fields of the loose curls (locks, how deep they go, fine strands on a coarser grid); they do not depend on
 // how strong the curl is or where it runs, so they are kept while those sliders move
 function looseFields(an,FL,cell,lm,sd){const key=cell+'|'+lm+'|'+sd,o=an.looseFields;if(o&&o.key===key)return o.v;
  const v=[lockField(an,FL,cell,2.6*lm,sd),lockField(an,FL,2.2*cell,2.6*lm,sd+11),lockField(an,FL,.05*an.fh,1.4*lm,sd+23,3.5)];an.looseFields={key,v};return v;}
 // a wave length (over the face height) for Cỡ lọn: from base at 0 by slope up to 1; below 0 (down to SMIN, the
 // smallest waves, a tight hippie perm) it shrinks on towards base*(1+SN*SMIN)
 const waveLen=(base,slope,size)=>size>=0?base+slope*size:base*(1+SN*size),
  // the light and shade on the bends of waves smaller than at Cỡ lọn 0 (len over the length there): less of it,
  // so many small waves do not stripe the hair
  smallLight=(len,len0)=>Math.min(1,SL0+(1-SL0)*len/len0);
 // the hippy lock field for a person and a way of parting the hair into locks (Kiểu chia lọn: 0 is the first)
 const lockSeedOf=v=>Math.max(0,Math.min(99,Math.round(Number(v)||0))),
  hippyLocks=(an,size,owner,seed=0)=>lockField(an,crownLen(an),waveLen(HLW0,HLW1,size)*an.fh,HLL*waveLen(HL0,HL1,size)*an.fh,1235+(owner||0)*77+lockSeedOf(seed)*1013);
 // hippy: where two locks swing opposite ways across a narrow parting, the shift folds the hair back over itself (on
 // the photo a swirl like an eye, mostly where the hair meets the clothes); there the shift is eased out (blurred over
 // the spot and a little around it) a few rounds, until the hair nowhere folds or squeezes below a fifth; the face's
 // skin (keep) gets none of it. Changes ddx and ddy in place and returns the spots still folded or squeezed.
 // (v222) Sóng and Lọn to go through it too, with a limit on the stretch as well (hair pulled out shows as stripes)
 function unfold(ddx,ddy,AW,AH,fh,keep,lo=HFT,hi=Infinity){
  const N=AW*AH,r1=Math.max(1,Math.round(HFG*fh)),r2=Math.max(1,Math.round(HFS*fh)),m=new Float32Array(N);let bad=0;
  for(let it=0;it<=HFI;it++){bad=0;m.fill(0);
   for(let y=1;y<AH-1;y++)for(let x=1,k=y*AW+1;x<AW-1;x++,k++){const a=(ddx[k+1]-ddx[k-1])/2,b=(ddx[k+AW]-ddx[k-AW])/2,c=(ddy[k+1]-ddy[k-1])/2,e=(ddy[k+AW]-ddy[k-AW])/2;
    const q=(1-a)*(1-e)-b*c;if(q<lo||q>hi){m[k]=1;bad++;}}
   if(!bad||it===HFI)break;
   const mm=blur2(morph(m,AW,AH,r1,true),AW,AH,r1),bx=blur2(ddx,AW,AH,r2),by=blur2(ddy,AW,AH,r2);
   for(let k=0;k<N;k++){const t=Math.min(1,2*mm[k])*(keep?1-keep[k]:1);if(t>0){ddx[k]+=(bx[k]-ddx[k])*t;ddy[k]+=(by[k]-ddy[k])*t;}}}
  return bad;}
 // (v258) Sóng and Lọn to as real curled hair (person.loose): each lock its own depth, wave length and start (LD, LK, LS:
 // how far they differ), a turn of LP between neighbours, one lock in LN almost straight (LF of the wave), single strands
 // that go a little their own way (LW2), the roots almost straight (LR) and the waves growing from the chin to the tips
 const LD=.28,LK=.13,LS=.09,LP=.27,LN=6,LF=.2,LW2=.2,LR=.05;
 // how far down the length the hair passes the chin
 function chinAt(an){if(an.chin!=null)return an.chin;const v=[];for(let k=0;k<an.N;k++)if(an.mine[k]>.5&&Math.abs(an.ey[k]-1)<.14&&isFinite(an.D[k]))v.push(an.D[k]/an.Dend);v.sort((a,b)=>a-b);
  an.chin=v.length>=8?clamp(v[v.length>>1],.2,.6):.4;return an.chin;}
 // what is not hair next to the locks or between them, by its colour (a bright stud or zip, a jacket, a scarf): it stays
 // where it is when the hair waves. 1: fixed
 function fixedOf(an){if(an.fixed)return an.fixed;const{AW,AH,N,fh,mean,mine,own,rho,ey,solid}=an,hr=new Float32Array(N),hb=new Float32Array(N),lg=new Float32Array(N),in0=new Float32Array(N),o=new Float32Array(N);let n=0,mr=0,mb=0,ml=0;
  for(let k=0;k<N;k++){const r=linear[Math.round(mean[0][k])],g=linear[Math.round(mean[1][k])],b=linear[Math.round(mean[2][k])],l=.2126*r+.7152*g+.0722*b;hr[k]=r/(l+.004);hb[k]=b/(l+.004);lg[k]=Math.log2(l+.0016);in0[k]=mine[k]>.9&&rho[k]>1.1?1:0;if(in0[k]){n++;mr+=hr[k];mb+=hb[k];ml+=lg[k];}}
  if(n<20){an.fixed=o;return o;}mr/=n;mb/=n;ml/=n;let vr=.004,vb=.004,vl=.05;for(let k=0;k<N;k++)if(in0[k]){vr+=(hr[k]-mr)**2/n;vb+=(hb[k]-mb)**2/n;vl+=(lg[k]-ml)**2/n;}
  const deep=morph(own,AW,AH,Math.max(1,Math.round(.1*fh)),false),near=blur2(morph(solid,AW,AH,Math.max(1,Math.round(.03*fh)),true),AW,AH,1);
  for(let k=0;k<N;k++){if(ey[k]<.25)continue;const q=Math.sqrt((hr[k]-mr)**2/vr+(hb[k]-mb)**2/vb),up=(lg[k]-ml)/Math.sqrt(vl);
   // by colour near the outline or beside clothes; and what the map itself calls clothes
   o[k]=Math.max(smooth(1.8,3,q)*smooth(.6,1.6,up)*(1-smooth(.2,.7,deep[k])),near[k]*(1-smooth(.3,.75,own[k])))*smooth(.25,.5,ey[k]);}
  an.fixed=blur2(morph(o,AW,AH,1,true),AW,AH,1);return an.fixed;}
 // where the hair lies after the style, for the dye that comes after it: the maps' hair, its owner and the skin under it,
 // each cell from where its hair came from
 function moved(t,W,H,x0,y0,BW,BH,at,px,owner){
  const{from,to}=t,MW=from.width,MH=from.height,kx=MW/W,ky=MH/H,own=from.hairOwners;
  for(let my=Math.max(0,Math.floor(y0*ky)-1);my<=Math.min(MH-1,Math.ceil((y0+BH)*ky));my++)for(let mx=Math.max(0,Math.floor(x0*kx)-1);mx<=Math.min(MW-1,Math.ceil((x0+BW)*kx));mx++){
   const bx=(mx+.5)/kx-.5-x0,by=(my+.5)/ky-.5-y0;if(bx<0||by<0||bx>BW-1||by>BH-1||!at(bx,by))continue;const k=my*MW+mx;if(owner&&own&&own[k]&&own[k]!==owner)continue;
   const u=mx-px.sx*kx,v=my-px.sy*ky;let h=bilinear(from.hair,MW,MH,u,v);if(owner&&own){const q=Math.max(0,Math.min(MH-1,Math.round(v)))*MW+Math.max(0,Math.min(MW-1,Math.round(u)));if(own[q]&&own[q]!==owner)h=0;}
   to.hair[k]=Math.round(h);if(own&&owner&&h>0)to.hairOwners[k]=owner;if(to.skin){const s=bilinear(from.skin,MW,MH,u,v)*Math.min(1,h/128);to.skin[k]=Math.round(Math.max(Math.min(from.skin[k],255-h),Math.min(s,255-h)));}}}
 function render(d,W,H,src,x0,y0,BW,BH,an0,p){
  const loose=!!p.loose&&p.curl>0&&p.kind!=='hippy';let an=an0;
  if(loose){const fix=fixedOf(an0),carry=an0.carry.map((c,k)=>c*(1-fix[k])),front=an0.front.map((c,k)=>Math.max(c,fix[k]*smooth(.05,.3,an0.own[k])));an={...an0,carry,front,fix,ease:an0.ease.map((c,k)=>Math.max(c,.6*fix[k]))};acrossOf(an0);an.across=an0.across;an.drift=an0.drift;an.combW=an0.combW;an.combX=an0.combX;an.combY=an0.combY;}
  const{f,AW,AH,N,fh,D,Dend,dx,dy,qx,qy,ox,oy,coh,mine,rho,ease,carry,mvx,mvy,col}=an;
  const curl=clamp(Number(p.curl)||0,-1,1),size=clamp(Number(p.size??.5)||0,SMIN,1),from=clamp(Number(p.from)||0,0,.95),to=Math.max(from+.05,clamp(Number(p.to??1)));
  const hip=curl>0&&p.kind==='hippy',CL=hip?crownLen(an):null,lam=(hip?waveLen(HL0,HL1,size):waveLen(.45,.9,size))*fh,wgt=new Float32Array(N),tt=new Float32Array(N),ddx=new Float32Array(N),ddy=new Float32Array(N),gain=new Float32Array(N),shine=new Float32Array(N);
  // light on a bend: a narrow sheen where the lock turns to the light, a broader shade where it turns away
  const lightOf=(k,phase,amt)=>{const c=Math.cos(phase+.6);gain[k]=amt*(.08*c-.2*(c<0?(-c)**1.5:0)-.07);shine[k]=amt*(c>0?c*c*c:0);};
  // hippy: the face's skin near the hair; no wave reaches it and no hair is pulled over it (thin hair at the hairline
  // would lie over the forehead as a pale smear)
  const fsk=new Float32Array(N);if(hip||loose){const s0=new Float32Array(N);for(let k=0;k<N;k++)if(rho[k]<1.4)s0[k]=smooth(.4,.7,an.skin[k])*(1-smooth(.3,.6,an.own[k]));
   const r=Math.max(1,Math.round(.03*fh));fsk.set(blur2(morph(s0,AW,AH,r,true),AW,AH,r));
   // (v267) what else is not hair right beside the face stays too, with a little of the hair round it: the hinge of a pair
   // of glasses, an ear, an earring
   if(an.join){const s1=new Float32Array(N);for(let k=0;k<N;k++)if(rho[k]>.9&&rho[k]<1.3&&an.ey[k]>-.65&&an.ey[k]<(p.top?.35:.65))s1[k]=(1-smooth(.25,.5,an.own[k]))*smooth(.5,.8,an.person[k]);
    const q=blur2(morph(s1,AW,AH,Math.max(1,Math.round(.09*fh)),true),AW,AH,r);for(let k=0;k<N;k++)fsk[k]=Math.max(fsk[k],q[k]);}}
  for(let k=0;k<N;k++){const t=hip?(isFinite(CL.Dc[k])?Math.min(1.2,CL.Dc[k]/CL.Dend):1.2):clamp(D[k]/Dend,0,1.2);tt[k]=t;
   wgt[k]=(hip?(from<=.001?1:smooth(from-.04,from+.06,t))*(1-fsk[k])*smooth(HG0,HG1,rho[k]):(loose?(1-fsk[k])*(from<=.001?1:smooth(from-.06,from+.1,t)):smooth(from-.06,from+.1,t))*(curl<0?smooth(.98,1.15,rho[k]):smooth(1.05,1.45,rho[k])))*(1-smooth(to-.08,to+.06,t))*(1-clamp((curl<0?an.easeS:ease)[k]*1.3))*an.thick[k];}
  let sleek=0,rise=null;
  if(loose){
   const lon=p.kind==='lon',lm=(lon?waveLen(.5,.95,size):waveLen(.45,.85,size))*fh*(p.full?lon?YO:YL:1),cell=(lon?waveLen(.3,.3,size):waveLen(.17,.16,size))*fh,dr=lon?.5:1.1,fi=lon?.4*LW2:LW2,A0=(lon?.165:.235)*lm*curl*(p.full?YA:1),A=A0/Math.sqrt(1+(A0/((p.full?YC:.6)*cell))**2),sml=smallLight(lm,(lon?.42:.45)*fh),
    sd=4321+(p.owner||0)*77,FL={fx:dx,fy:dy},[zl,zd,zf]=looseFields(an0,FL,cell,lm,sd),ph=noise(AW,AH,Math.max(2,.8*lm),sd+5),
    chin=chinAt(an0),s0=Math.max(p.full?Math.min(chin-YS,Y0):chin-.16,from),grow=p.full?YG:Math.max(.14,Math.min(.3,(to-s0)*.65)),wav=lon?drift(an0).w:null,cap=.04*fh,
    lk=i=>{let h=Math.imul(i+977*(sd&1023),2654435761)>>>0;h=Math.imul(h^h>>>15,2246822519)>>>0;h^=h>>>13;return[2*(h&1023)/1023-1,2*(h>>>10&1023)/1023-1,2*(h>>>20&1023)/1023-1];},
    // a lock: its start along the wave, its wave length, its depth, where down the length it begins
    lock=i=>{const q=lk(i),odd=i&1?1:-1;return{p:2*Math.PI*((p.full?YP:LP)*i+.05*q[0]),k:1+LK*odd+.07*q[1],a:((i%LN)+LN)%LN===3?(p.full?YF:LF):1+LD*(.55*(i&2?1:-1)+.45*q[2]),s:LS*q[0]};},locks=new Map(),of=i=>{let q=locks.get(i);if(!q)locks.set(i,q=lock(i));return q;};
   rise=new Float32Array(N);
   for(let k=0;k<N;k++){if(wgt[k]<1e-3)continue;const t=tt[k],z=zl[k]*1.5,i=Math.floor(z),q0=of(i),q1=of(i+1),fr=z-i,sl=smooth(.2,.8,fr),mix=(a,b)=>a+(b-a)*sl,far=zd[k];
    const st=s0+mix(q0.s,q1.s),g=LR+(1-LR)*smooth(st-.05,st+grow,t),Lk=lm*(1-.1*smooth(st,st+.5,t)),dd=D[k]-s0*Dend,am=mix(q0.a,q1.a)*(1+.12*clamp(far,-1.5,1.5));
    const b0=2*Math.PI*dd/(Lk*q0.k)+q0.p+dr*ph[k],b1=2*Math.PI*dd/(Lk*q1.k)+q1.p+dr*ph[k],b=mix(b0,b1),fine=Math.max(-2,Math.min(2,zf[k])),sn=Math.sin(b)+fi*fine*Math.sin(1.35*b+2*fine),a=A*g*am;
    const own1=wav?clamp(wav[k],-cap,cap)*.6*curl*g:0;ddx[k]=-dy[k]*a*sn-qy[k]*own1;ddy[k]=dx[k]*a*sn+qx[k]*own1;rise[k]=g;
    lightOf(k,b,curl*g*Math.min(1.1,am)*sml*(p.full?YH:1));shine[k]*=HSH;gain[k]-=(lon?.2:.14)*curl*g*4*sl*(1-sl)*.5*Math.abs(Math.sin(b0)-Math.sin(b1));}
   {const r=Math.max(1,Math.round(HSM*fh)),wt=new Float32Array(N);for(let k=0;k<N;k++)wt[k]=wgt[k]<1e-3?0:wgt[k];
    const a=nblur(ddx,wt,AW,AH,r).v,b=nblur(ddy,wt,AW,AH,r).v,gg=nblur(gain,wt,AW,AH,r).v,h=nblur(shine,wt,AW,AH,Math.max(1,r>>1)).v;
    for(let k=0;k<N;k++)if(wgt[k]>=1e-3){const w=wgt[k];ddx[k]=a[k]*w;ddy[k]=b[k]*w;gain[k]=gg[k]*w;shine[k]=h[k]*w;}}
  }else if(curl>0&&p.kind==='lon'){
   // lock curls ("Xoăn lọn"): the hair is parted into locks that follow its own flow (a coordinate across the flow
   // set around the crown and carried down each lock along the flow), each lock bends in S-curls of its own phase
   // so neighbouring locks part and overlap like set curls, with a shadow where they part; the curls start soft
   // and grow and tighten towards the ends, and the hair's own waves are drawn out with them (the curls go the
   // way the hair already bends)
   const{order}=drift(an),wav=drift(an).w,{across,has}=acrossOf(an),lamL=waveLen(.42,.8,size)*fh,LW=(.32+.25*size)*fh;
   // each lock's phase: a random walk from lock to lock (neighbours differ by a half to a whole turn)
   let lo=Infinity,hi=-Infinity;for(const k of order){if(across[k]<lo)lo=across[k];if(across[k]>hi)hi=across[k];}
   const n0=Math.floor(lo/LW)-2,nn=Math.max(1,Math.ceil(hi/LW)-n0+3),psi=new Float32Array(nn);let seed=(2654435761*((p.owner||0)+7))>>>0;const rnd=()=>{seed=Math.imul(seed^seed>>>15,2246822519)+374761393>>>0;seed^=seed<<13;seed>>>=0;return(seed%10000)/10000;};
   for(let i=1;i<nn;i++)psi[i]=psi[i-1]+(rnd()<.5?-1:1)*Math.PI*(.12+.18*rnd());
   const A=.13*lamL*curl,cap=.04*fh,sml=smallLight(lamL,.42*fh);
   for(let k=0;k<N;k++){if(wgt[k]<1e-3||!has[k])continue;const x=across[k]/LW-.5-n0,i=clamp(Math.floor(x),0,nn-2),fr=x-i,sl=smooth(.15,.85,fr),ps=psi[i]+(psi[i+1]-psi[i])*sl,edge=4*sl*(1-sl);
    const t=tt[k],grow=smooth(from+.05,from+.55,t),base=2*Math.PI*D[k]/lamL*(1+.2*t),phase=base+ps,sn=Math.sin(phase);
    const a=A*wgt[k]*(.15+.85*grow),own=clamp(wav[k],-cap,cap)*.6*curl*wgt[k],ox2=-dy[k]*a*sn-qy[k]*own,oy2=dx[k]*a*sn+qx[k]*own;
    ddx[k]=ox2;ddy[k]=oy2;const part=Math.abs(Math.sin(base+psi[i])-Math.sin(base+psi[i+1]))*.5;
    lightOf(k,phase,curl*wgt[k]*(.3+.7*grow)*sml);gain[k]-=.18*curl*wgt[k]*edge*part*grow;}
   {const r=Math.max(1,Math.round(.03*fh)),wt=new Float32Array(N);for(let k=0;k<N;k++)wt[k]=Math.max(wgt[k],1e-3);const a=nblur(ddx,wt,AW,AH,r).v,b=nblur(ddy,wt,AW,AH,r).v,g=nblur(gain,wt,AW,AH,r).v,h=nblur(shine,wt,AW,AH,Math.max(1,r>>1)).v;
    for(let k=0;k<N;k++)if(wgt[k]>=1e-3){ddx[k]=a[k];ddy[k]=b[k];gain[k]=g[k];shine[k]=h[k];}}
  }else if(hip){
   // hippy: the photo's own hair waves from the top of the head down, along the length from the parting and each
   // side's top (the parting itself stays still: the waves grow in over the first few percent of the length, a little
   // lower at the top of the head), with a slow phase drift like Sóng, but not all in step: the hair parts into locks
   // along its flow and each lock has its own phase, depth and wave length, mostly the other way round from the next
   // (one swings out where its neighbour swings in), with a soft shade where two locks part
   // Kiểu chia lọn (lockSeed) moves only where the hair parts into locks; the locks keep the same run of phases,
   // depths and wave lengths (other runs bent the hair over itself about three times as often)
   // Ra vào (lockStep): 0 the locks all in step, .5 (the default) each mostly the other way round from the next, up
   // to 1 also deeper and shallower locks with a darker parting between them and less jitter in the turn
   const seed=lockSeedOf(p.lockSeed),ra=p.lockStep==null||!Number.isFinite(+p.lockStep)?.5:clamp(+p.lockStep),fo=Math.min(1,ra/.5),mo=Math.max(0,ra-.5)/.5,
    av=HAV*fo+HAV2*mo,ed=HED*fo+HED2*mo,kq=HKV*fo,pj=HPJ*(1-.5*mo);
   const top=!!p.top,A=HA*lam*curl,sml=smallLight(lam,HL0*fh),sd=1234+(p.owner||0)*77,ph=noise(AW,AH,Math.max(2,.55*lam),sd),{Dc,fx:hx,fy:hy}=CL,
    zl=hippyLocks(an,size,p.owner,seed),
    lk=i=>{let h=Math.imul(i+977*(sd&1023),2654435761)>>>0;h=Math.imul(h^h>>>15,2246822519)>>>0;h^=h>>>13;return[(h&1023)/1023,(h>>>10&1023)/1023,(h>>>20&1023)/1023];};
   // v268 (top): the short hair over the head waves as plainly as the lengths. The waves are shorter at the roots (TL) and
   // open out to their full length further down (far: the length counted in those waves), deeper there (TA), and the
   // locks swing less against each other (TT), so their bends join into bands instead of cancelling out. On a head
   // where no strand can be seen (haze, deep shade) the bends get no light of their own (see).
   const rOf=t=>TL+(1-TL)*smooth(.1,TE,t),F=top?new Float32Array(1201):null;if(top)for(let i=1;i<=1200;i++)F[i]=F[i-1]+.001/rOf((i-.5)/1000);
   const far=t=>{const u=clamp(t/1.2)*1200,i=Math.min(1199,Math.floor(u));return F[i]+(F[i+1]-F[i])*(u-i);},odd=i=>((i%2)+2)%2,
    see=top?blur2(an.coh.map((c,k)=>mine[k]>.5?smooth(.25,.55,c):0),AW,AH,Math.max(1,Math.round(.08*fh))):null;
   for(let k=0;k<N;k++){if(wgt[k]<1e-3)continue;const t=tt[k],rr=top?rOf(t):1,g=top?smooth(0,HR,t)*rr*(TA+(1-TA)*smooth(.3,.6,t)):smooth(0,HR,t)*(HTOP+(1-HTOP)*smooth(.1,.35,t)),tu=top?TT+(1-TT)*smooth(.2,.5,t):1,
     Dk=top?far(t)*CL.Dend:Dc[k],lit=top?Math.min(1,g/rr)*(see[k]+(1-see[k])*smooth(.3,.6,t)):g,z=zl[k]*HQ,i=Math.floor(z),r0=lk(i),r1=lk(i+1),
     sl=smooth(.5-HBW,.5+HBW,z-i),p0=Math.PI*fo*tu*((top?odd(i):i)+pj*(2*r0[0]-1)),p1=Math.PI*fo*tu*((top?odd(i+1):i+1)+pj*(2*r1[0]-1)),am=1+av*(2*(r0[1]+(r1[1]-r0[1])*sl)-1),
     kv=1+kq*(2*(r0[2]+(r1[2]-r0[2])*sl)-1),base=2*Math.PI*Dk/(lam*kv)+HN*ph[k],phase=base+p0+(p1-p0)*sl,a=A*g*am,s=Math.sin(phase);
    ddx[k]=-hy[k]*a*s;ddy[k]=hx[k]*a*s;lightOf(k,phase,curl*lit*Math.min(1,am)*sml);shine[k]*=HSH;
    gain[k]-=ed*curl*g*2*sl*(1-sl)*Math.abs(Math.sin(base+p0)-Math.sin(base+p1));}
   // smooth where two locks meet (the full wave, weighted by where it applies), then fade it by the weight
   {const r=Math.max(1,Math.round(HSM*fh*Math.min(1,lam/(HL0*fh)))),wt=new Float32Array(N);for(let k=0;k<N;k++)wt[k]=wgt[k]<1e-3?0:wgt[k];
    const a=nblur(ddx,wt,AW,AH,r).v,b=nblur(ddy,wt,AW,AH,r).v,gg=nblur(gain,wt,AW,AH,r).v,h=nblur(shine,wt,AW,AH,Math.max(1,r>>1)).v;
    for(let k=0;k<N;k++)if(wgt[k]>=1e-3){const w=wgt[k];ddx[k]=a[k]*w;ddy[k]=b[k]*w;gain[k]=gg[k]*w;shine[k]=h[k]*w;}}
  }else if(curl>0){
   // waves: locks bend together across the flow, a little more towards the tips, with a slow phase drift
   const A=.14*lam*curl,sml=smallLight(lam,.45*fh),ph=noise(AW,AH,Math.max(2,.55*lam),1234+(p.owner||0)*77);
   for(let k=0;k<N;k++){if(wgt[k]<1e-3)continue;const phase=2*Math.PI*D[k]/lam+1.3*ph[k],a=A*wgt[k]*(.55+.45*clamp(tt[k])),s=Math.sin(phase);
    ddx[k]=-dy[k]*a*s;ddy[k]=dx[k]*a*s;lightOf(k,phase,curl*wgt[k]*(.55+.45*clamp(tt[k]))*sml);}
  }else{
   // straightening: the slope of the strands across a smooth flow, integrated from the roots down, is each
   // strand's drift; its waviness (the drift minus its slow trend) is taken out
   const s=-curl,wav=drift(an).w,cap=.06*fh;
   for(let k=0;k<N;k++){if(wgt[k]<1e-3)continue;const a=-clamp(wav[k],-cap,cap)*s*wgt[k];ddx[k]=-qy[k]*a;ddy[k]=qx[k]*a;}
   sleek=s;
  }
  // carry the shift just outside the hair so the outline follows it
  {const r=Math.max(1,Math.round(.16*lam*Math.abs(curl)+1)),wt=new Float32Array(N);for(let k=0;k<N;k++)wt[k]=Math.max(carry[k],1e-3);
   const a=nblur(ddx,wt,AW,AH,r),b=nblur(ddy,wt,AW,AH,r);for(let k=0;k<N;k++){const c=carry[k],o=(1-c)*clamp(a.w[k]*3)*(1-fsk[k]);ddx[k]=ddx[k]*c+a.v[k]*o;ddy[k]=ddy[k]*c+b.v[k]*o;}}
  // (v222) beside a patterned background the outline only swings out over it: swinging in would uncover it, and what was
  // behind the hair is not known. Deeper in the hair moves as before (eased over two and a half times the shift)
  if(curl>0)for(let k=0;k<N;k++){const rg=an.rough[k];if(rg<.01)continue;const ox1=an.outx[k],oy1=an.outy[k],s=ddx[k]*ox1+ddy[k]*oy1;if(s>=0)continue;
   const t=rg*(1-smooth(1,2.5,Math.hypot(mvx[k],mvy[k])/2/(1-s)));ddx[k]-=ox1*s*t;ddy[k]-=oy1*s*t;}
  // (for waves below Cỡ lọn 0 the easing is as much smaller as the waves)
  if(hip)unfold(ddx,ddy,AW,AH,fh*Math.min(1,lam/(HL0*fh)),fsk);else if(loose){unfold(ddx,ddy,AW,AH,fh,fsk,...(p.full?YU:[.5,1.5]));
   // nothing moves next to the face, a hand or the clothes on the hair (the smoothing above may have spread there)
   for(let k=0;k<N;k++){const q=(1-fsk[k])*(1-clamp((p.full?YN:1.7)*ease[k]));ddx[k]*=q;ddy[k]*=q;}}else if(curl>0)unfold(ddx,ddy,AW,AH,fh,null,.4,1.7);
  // (v267) a narrow tail of hair waves no further than its width allows: a wave deeper than that pulled the middle of it
  // off its own edge strands and the clothes showed through the hole
  if(an.join&&curl>0){const R=Math.max(2,Math.round(.25*fh)),b=Math.max(1,Math.round(.1*fh)),far=new Float32Array(N),amp=new Float32Array(N);
   for(let k=0;k<N;k++){far[k]=carry[k]>.15?Math.hypot(mvx[k],mvy[k])/2:0;amp[k]=Math.hypot(ddx[k],ddy[k]);}
   const wide=blur2(morph(far,AW,AH,R,true),AW,AH,b),most=blur2(morph(amp,AW,AH,R,true),AW,AH,b);
   for(let k=0;k<N;k++){const q=(p.full&&loose?YT:NARROW)*wide[k]/Math.max(1e-3,most[k]);if(q<1){ddx[k]*=q;ddy[k]*=q;}}}
  const sample=(x,y,c)=>{x=x<0?0:x>BW-1?BW-1:x;y=y<0?0:y>BH-1?BH-1:y;const xa=x|0,ya=y|0,xb=xa<BW-1?xa+1:xa,yb=ya<BH-1?ya+1:ya,fx=x-xa,fy=y-ya;
   return(src[(ya*BW+xa)*4+c]*(1-fx)+src[(ya*BW+xb)*4+c]*fx)*(1-fy)+(src[(yb*BW+xa)*4+c]*(1-fx)+src[(yb*BW+xb)*4+c]*fx)*fy;};
  const keep=sleek>0?an.solid:an.front;
  // per pixel: the shifted hair (layer), its coverage, and what shows behind it
  const px={a:0,r:0,g:1,wl:0,sx:0,sy:0,mx:0,my:0,ok:0};
  const at=(bx,by)=>{const u=(bx+.5)*f-.5,v=(by+.5)*f-.5,sx=bilinear(ddx,AW,AH,u,v)/f,sy=bilinear(ddy,AW,AH,u,v)/f,wl=sleek>0?bilinear(wgt,AW,AH,u,v)*sleek:0;
   if(Math.abs(sx)+Math.abs(sy)<.05&&wl<.01)return false;
   const fp=bilinear(keep,AW,AH,u,v),h0=bilinear(carry,AW,AH,u,v)*(1-fp),a=bilinear(carry,AW,AH,u-sx*f,v-sy*f)*(1-fp);if(a<.002&&h0<.002)return false;
   px.a=a;px.wl=wl;px.sx=sx;px.sy=sy;px.r=loose?clamp((h0-a)/Math.max(h0,.3))*(1-bilinear(an.fix,AW,AH,u,v)):clamp((h0-a)/Math.max(h0,.05));px.g=sleek>0?1:1+bilinear(gain,AW,AH,u-sx*f,v-sy*f);
   // the mirrored spot, a little further out when it still falls in hair (where two edges meet)
   if(px.r>.002){const mx=bilinear(mvx,AW,AH,u,v),my=bilinear(mvy,AW,AH,u,v);for(let q=0;q<3;q++){const s=OUT[q],ok=1-smooth(.15,.4,bilinear(carry,AW,AH,u+mx*s,v+my*s));if(ok>.5||s>2){px.mx=mx*s/f;px.my=my*s/f;px.ok=ok;break;}}}return true;};
  const behind=(bx,by,c,i)=>{let B=src[i+c];if(px.r>.002){const u=(bx+.5)*f-.5,v=(by+.5)*f-.5,fill=px.ok*sample(bx+px.mx,by+px.my,c)+(1-px.ok)*bilinear(col[c],AW,AH,u,v);B+=(fill-B)*px.r;}return B;};
  if(p.track)moved(p.track,W,H,x0,y0,BW,BH,at,px,p.owner||0);
  let changed=false;
  if(!sleek){
   // curls: the hair is first combed along its own flow (blotches in a soft photo would otherwise swirl into
   // marble-like veins) and fine strands are drawn in along the locks, then the combed hair is bent, shaded and lit
   const hb=combed(src,BW,BH,an,hip?wgt.map((w,k)=>w*(p.top?smooth(.03,.14,tt[k]):smooth(HC0,HC1,tt[k]))):rise?wgt.map((w,k)=>w*smooth(.1,.5,rise[k])):wgt,curl,hip||loose?HKD:1.2,loose?.16:.32),hs=(x,y,c)=>{x=x<0?0:x>BW-1?BW-1:x;y=y<0?0:y>BH-1?BH-1:y;const xa=x|0,ya=y|0,xb=xa<BW-1?xa+1:xa,yb=ya<BH-1?ya+1:ya,fx=x-xa,fy=y-ya;
    return(hb[(ya*BW+xa)*3+c]*(1-fx)+hb[(ya*BW+xb)*3+c]*fx)*(1-fy)+(hb[(yb*BW+xa)*3+c]*(1-fx)+hb[(yb*BW+xb)*3+c]*fx)*fy;};
   for(let by=0;by<BH;by++){const v=(by+.5)*f-.5;for(let bx=0;bx<BW;bx++){if(!at(bx,by))continue;const i=(by*BW+bx)*4,o=((by+y0)*W+bx+x0)*4,u=(bx+.5)*f-.5,sh=bilinear(shine,AW,AH,u-px.sx*f,v-px.sy*f);
    // the sheen takes the hair's own colour, paler (warm on red hair, not grey)
    const h0=hs(bx-px.sx,by-px.sy,0)*px.g,h1=hs(bx-px.sx,by-px.sy,1)*px.g,h2=hs(bx-px.sx,by-px.sy,2)*px.g,L=.299*h0+.587*h1+.114*h2,add=sh>0?sh*(10+.45*L)*(1-clamp(L/255)):0,iL=1/Math.max(L,8);
    for(let c=0;c<3;c++){const h=c===0?h0:c===1?h1:h2;d[o+c]=clamp(h+add*(.65*h*iL+.35),0,255)*px.a+behind(bx,by,c,i)*(1-px.a);}changed=true;}}
   return changed;
  }
  // straightening: shifted layer, then smoothing along the straightened flow (only from hair) with the hair's
  // own fine grain drawn out along it, then a light sharpening across the flow
  const BN=BW*BH,Lw=new Uint8ClampedArray(BN*3),Al=new Uint8Array(BN),Wl=new Uint8Array(BN);
  for(let by=0;by<BH;by++)for(let bx=0;bx<BW;bx++){const bi=by*BW+bx;if(at(bx,by)){Al[bi]=Math.round(px.a*255);Wl[bi]=Math.round(px.wl*255);for(let c=0;c<3;c++)Lw[bi*3+c]=sample(bx-px.sx,by-px.sy,c);}
   else for(let c=0;c<3;c++)Lw[bi*3+c]=src[bi*4+c];}
  // v256: the two smoothings go down the photo a row at a time too (the first is kept only as far as the second reaches),
  // and the fine texture is measured row by row: the same bytes with a third of the memory.
  const dr=Math.max(1,Math.round(.0025*fh/f)),L1=new Float32Array(BW),hp=new Int16Array(BN);
  {const light=(y,to)=>{for(let x=0,q=y*BW*3;x<BW;x++,q+=3)to[x]=.299*Lw[q]+.587*Lw[q+1]+.114*Lw[q+2];},soften=rowBlur(BW,BH,dr,light);for(let by=0,bi=0;by<BH;by++){const low=soften();light(by,L1);for(let x=0;x<BW;x++,bi++)hp[bi]=Math.round((L1[x]-low[x])*8);}}
  const base=Math.max(.7,.0042*fh/f),hs=Math.max(1,.004*fh/f),acc=[0,0,0,0],R2=Math.ceil(base*6*TAPS2)+2,K1=2*R2+2,row3=BW*3;
  // reads from a picture kept as a ring of K rows (K = BH: the whole of it)
  const gather=(cb,gb,K,x,y,tw)=>{x=x<0?0:x>BW-1?BW-1:x;y=y<0?0:y>BH-1?BH-1:y;const xa=x|0,ya=y|0,xb=xa<BW-1?xa+1:xa,yb=ya<BH-1?ya+1:ya,fx=x-xa,fy=y-ya,ra=(ya%K)*BW,rb=(yb%K)*BW;
   const i00=ra+xa,i10=ra+xb,i01=rb+xa,i11=rb+xb,w00=(1-fx)*(1-fy)*Al[ya*BW+xa],w10=fx*(1-fy)*Al[ya*BW+xb],w01=(1-fx)*fy*Al[yb*BW+xa],w11=fx*fy*Al[yb*BW+xb],sw=w00+w10+w01+w11;
   if(sw<=0)return 0;const k=tw/255;for(let c=0;c<3;c++)acc[c]+=k*(cb[i00*3+c]*w00+cb[i10*3+c]*w10+cb[i01*3+c]*w01+cb[i11*3+c]*w11);acc[3]+=k*(gb[i00]*w00+gb[i10]*w10+gb[i01]*w01+gb[i11]*w11);return sw*k;};
  // one smoothed row of cb and gb (rings of K rows) into co and go at row o
  const pass=(cb,gb,K,co,go,o,by,step,taps)=>{const v=(by+.5)*f-.5;for(let bx=0;bx<BW;bx++){const bi=by*BW+bx;if(Wl[bi]<3||Al[bi]<3)continue;
    const u=(bx+.5)*f-.5,Sx=bilinear(qx,AW,AH,u,v),Sy=bilinear(qy,AW,AH,u,v),st=step*Wl[bi]/255;let sw=0;acc[0]=acc[1]=acc[2]=acc[3]=0;
    for(let j=-taps;j<=taps;j++)sw+=gather(cb,gb,K,bx+Sx*st*j,by+Sy*st*j,1-Math.abs(j)/(taps+1));
    if(sw>1e-4){for(let c=0;c<3;c++)co[(o+bx)*3+c]=acc[c]/sw;go[o+bx]=Math.round(acc[3]/sw);}}};
  const c2=new Uint8ClampedArray(BN*3),g2=new Int16Array(BN),ta=[0,0,0],tb=[0,0,0];
  {const c1=new Uint8ClampedArray(row3*K1),g1=new Int16Array(BW*K1);let first=0;
   for(let by=0;by<BH;by++){for(const end=Math.min(BH-1,by+R2);first<=end;first++){const o=(first%K1)*BW,a=first*BW;c1.set(Lw.subarray(a*3,(a+BW)*3),o*3);g1.set(hp.subarray(a,a+BW),o);pass(Lw,hp,BH,c1,g1,o,first,base,TAPS1);}
    const o=(by%K1)*BW,a=by*BW;c2.set(c1.subarray(o*3,(o+BW)*3),a*3);g2.set(g1.subarray(o,o+BW),a);pass(c1,g1,K1,c2,g2,a,by,base*6,TAPS2);}}
  // put back only the fine texture the smoothing took away: per analysis cell, the grain gain k that brings the
  // smoothed hair's fine-detail energy back to the source's, and a sharpening that fades where nothing was lost
  // (hair that is already straight keeps its look instead of getting the grain twice)
  const kc=new Float32Array(N),sc=new Float32Array(N);
  {const light=(y,to)=>{for(let x=0,q=y*BW*3;x<BW;x++,q+=3)to[x]=.299*c2[q]+.587*c2[q+1]+.114*c2[q+2];},soften=rowBlur(BW,BH,dr,light),E=[0,1,2,3].map(()=>new Float32Array(N)),[E0,E1,E2,E3]=E;
   for(let by=0;by<BH;by++){const ay=Math.min(AH-1,((by+.5)*f)|0),lc=soften();light(by,L1);for(let bx=0;bx<BW;bx++){const bi=by*BW+bx;if(Wl[bi]<3||Al[bi]<3)continue;const k=ay*AW+Math.min(AW-1,((bx+.5)*f)|0),h=hp[bi]/8,h2=L1[bx]-lc[bx],g=g2[bi]/8;
    E0[k]+=h*h;E1[k]+=h2*h2;E2[k]+=g*g;E3[k]+=h2*g;}}
   const[e0,ec,eg,ecg]=E.map(e=>blur2(e,AW,AH,1));
   for(let k=0;k<N;k++){const lost=e0[k]-ec[k];if(!(lost>0)||!(eg[k]>1e-6))continue;sc[k]=SHARP*clamp(lost/e0[k]);kc[k]=clamp((Math.sqrt(ecg[k]*ecg[k]+eg[k]*lost)-ecg[k])/eg[k],0,GRAIN);}}
  let kg=0;
  const smp=(x,y,out)=>{acc[0]=acc[1]=acc[2]=acc[3]=0;const w=gather(c2,g2,BH,x,y,1);if(w>0)for(let c=0;c<3;c++)out[c]=(acc[c]+kg*acc[3]/8)/w;return w;};
  for(let by=0;by<BH;by++){const v=(by+.5)*f-.5;for(let bx=0;bx<BW;bx++){if(!at(bx,by))continue;const bi=by*BW+bx,i=bi*4,o=((by+y0)*W+bx+x0)*4,a=px.a;
   let m=0,wa=0,wb=0;
   let sh=0;if(Wl[bi]>=3&&Al[bi]>=3){const u=(bx+.5)*f-.5,Sx=bilinear(qx,AW,AH,u,v),Sy=bilinear(qy,AW,AH,u,v);m=Math.min(1,px.wl*3);kg=bilinear(kc,AW,AH,u,v);sh=bilinear(sc,AW,AH,u,v);wa=smp(bx-Sy*hs,by+Sx*hs,ta);wb=smp(bx+Sy*hs,by-Sx*hs,tb);}
   for(let c=0;c<3;c++){const L=Lw[bi*3+c];let lay=L;
    if(m>0){const here=c2[bi*3+c]+kg*g2[bi]/8,val=wa>.05&&wb>.05?here+sh*(here-(ta[c]+tb[c])/2):here;lay=L+(val-L)*m;}
    d[o+c]=clamp(lay,0,255)*a+behind(bx,by,c,i)*(1-a);}
   changed=true;}}
  return changed;
 }
 function style(d,W,H,m,person){
  const head=person.head,curl=clamp(Number(person.curl)||0,-1,1),g=head&&Math.abs(head.roll)>TILT&&head.w>0&&head.h>0?head:person.g;if(Math.abs(curl)<.001||!g||!(g.w>0)||!(g.h>0))return false;
  const owner=person.owner||0,ax=.5*g.w*W,ay=.5*g.h*H;if(ax<4||ay<4)return false;
  const box=hairBox(W,H,m,g,owner);if(!box)return false;const{x0,y0,x1,y1}=box,BW=x1-x0+1,BH=y1-y0+1;if(BW<4||BH<4)return false;
  const src=new Uint8ClampedArray(BW*BH*4);for(let y=0;y<BH;y++)src.set(d.subarray(((y+y0)*W+x0)*4,((y+y0)*W+x1+1)*4),y*BW*4);
  const key=[mapId(m),hash(m.hair,1,4096),W,H,x0,y0,x1,y1,g.cx,g.cy,g.w,g.h,g.roll||0,person.join?1:0,person.full?1:0,(person.others||[]).map(o=>[o.cx,o.cy,o.w,o.h,o.roll||0]).join(),owner,hash(src,4,4096)].join();
  let found=cache.find(e=>e.key===key);
  if(!found){found={key,value:analyse(src,BW,BH,x0,y0,W,H,m,g,owner,!!person.join,!!person.full,person.others)};cache.unshift(found);cache.length=Math.min(cache.length,4);}
  if(!found.value)return false;
  return render(d,W,H,src,x0,y0,BW,BH,found.value,{...person,curl});
 }
 // out, if given, gets out.maps: the maps with the hair where it lies after the style (the ones given when nothing moved)
 function apply(data,W,H,maps,people,out){
  if(!maps?.hair||!maps.width||!maps.height||!Array.isArray(people))return false;let changed=false;
  const to=out?{...maps,hair:maps.hair.slice(),skin:maps.skin&&maps.skin.slice(),hairOwners:maps.hairOwners&&maps.hairOwners.slice()}:null;
  for(const one of people){const person=one.full?{...one,others:people.filter(q=>q.g&&q.owner&&one.owner&&q.owner!==one.owner).map(q=>q.g)}:one;if(style(data,W,H,maps,to?{...person,track:{from:maps,to}}:person))changed=true;}
  if(out)out.maps=changed?to:maps;
  return changed;
 }
 return{apply,headOf,_analyse:analyse,_hairBox:hairBox,_hippyLocks:(an,size,owner,seed)=>hippyLocks(an,size,owner,seed).map(v=>v*HQ),_unfold:unfold,_fingersOf:fingersOf};
});
