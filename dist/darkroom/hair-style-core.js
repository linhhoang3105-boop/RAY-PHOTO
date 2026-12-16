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
   - Hippy curls (curl > 0, kind 'hippy'): a loose hippie perm from the crown down, drawn as new hair in the hair's
     own colour. First the parting is found: the straight line down the top of the head that best parts the strands
     running down to the left from those running down to the right (by the clear strands only: dark hair at the
     crown often shows none, and a flow made from it there sends sections across the parting). Each side is then
     done on its own, as a stylist does: a length from the top of that side down (a geodesic from the side's own
     top that may not cross to the other side above the chin, so its sections fall from the crown beside the
     parting and the top keeps its volume), a flow from root to tip from there, and its own sections, which never
     cross the parting; at the end the two sides are evened out (below). Without a clear parting (hair combed to
     one side, a fringe, a hand on the head) or with one so far to the side that a side has no top, the whole head
     is done at once from the crown. Then broad sections of hair evenly
     spaced along that flow in three layers (deeper ones in shade), each
     a bundle of fine strands wound round a long, shallow helix of its own width, pitch and phase and split into a
     few smaller strands (sub-locks) out of step in phase and pitch, so the waves hang down, the sections read apart
     and a broad section breaks into ringlets (not one silk ribbon).
     Like a real perm the top lies flat and the volume sits round the face: down to the temples the waves stay low
     and a layer of narrow, near straight strands lies under them, combed down from the parting, so the top of the
     head lies smooth (no dark lump where the sections have not yet begun); there the new strands stay inside the
     head's own outline and the old hair stays under them (no gap where a section leaves the outline). The
     parting is kept, the strands thin out over it nearly up to the top of the head. From the brows down each
     side is stretched out from the face to a width set by the curl and by the other side, so the hair stands out
     in balance with the face (the thin side the most); a section's place is stretched, its turns only by the
     root of it (they stay round, no flat loops flung sideways), and above the brows nothing is stretched (no
     straight panel sticking out by the temple). A depth buffer keeps the
     front of every turn over its back half and over the sections behind, so the turns read as slanted arcs with
     shade between them (not zigzags poking out of the outline); on a tight bend the strands far out on it are left
     out (no fan of dashes). So that the curls look like hair in a photo and not drawn: every strand wanders a little
     off its sub-lock and its light comes and goes along it (no strand one flat colour from root to tip), it takes
     the grain of the old hair under its lock (the old strands' light and dark against their own neighbourhood, only
     where that hair is of the hair's colour), its sheen is mostly the hair's own colour and breaks up along it (not
     the same gloss on every turn), a few fine frizzy strands stray off the locks, each strand is drawn as one
     unbroken line (no dotted strands on a fast swing of the helix) and at the end the new strands are softened to
     the photo's own sharpness (a camera draws no one-pixel line; the rest of the photo is not touched). The old hair's
     thin edge goes back to the background and the rest goes into shade under the new strands (its own grain,
     darkened), so the sections make the new outline; at the crown and beside the face the old hair stays in
     shade (no wall or skin pulled in there), and only where a section lies over it (old hair no section reaches
     stays as it was: no dark patch with nothing on it). Hair hanging over the face (over the forehead, down a
     cheek) is hair as well: its length runs on from the hair it hangs from, it gets its own sections and the new
     strands lie on it, never on the skin, so the curls do not stop in an arc at the face's outline with the old
     straight hair showing inside it. Their colour is the hair's own: where a light veils the hair (a window or the
     sun behind the head lifts even its darkest strands, so brown hair reads grey) the veil is taken off first (by
     how far the darkest strands, still washed out, stand above those of the clearest hair, towards the light's
     brightness), the curls are drawn in the colour under it and most of the veil is laid back over them; where a
     light of another colour falls on the hair (a blue window turns brown hair lilac) they take the colour of the
     clearest hair at that length (roots, lengths and ends each their own, so an ombre stays) at that spot's own
     lightness, and so does the old hair in shade under them (no silver or lilac curls on brown hair). Each section
     takes its numbers from its own seed, so the preview and the saved photo show the same curls.
   - Waves and lock curls first comb the hair along its own flow where its strands run one way (a soft phone photo:
     light and dark blotches would otherwise swirl into marble-like veins; hair with crimps of its own keeps
     them), draw fine strands in along the locks, then bend it; the combing only smooths the blotches: the photo's
     own fine strands are put back after it, so the bent hair is as sharp as the photo (no smear). Each bend gets a
     broad shade where it turns away and a narrow sheen in the hair's own colour where it turns to the light.
   - Straightening (curl < 0): the drift of each strand away from a smooth flow is measured along the hair and
     taken out, then the hair is smoothed along the straightened flow (two passes, only from hair) and its own
     fine grain is drawn back out along the flow, only as much as the smoothing took away, so it reads as sleek
     strands instead of a smear and hair that is already straight keeps its look.
   - Things in front of the hair (a hand on it, another person's hair) keep their place and the effect eases
     off around them; when straightening, so do the clothes the hair falls on. The face is never moved.
   apply(data,W,H,maps,people) edits RGBA data in place;
   people: [{g:{cx,cy,w,h} (0-1), owner, curl -1..1, kind ('' waves | 'lon' lock curls | 'hippy' ringlets), size 0-1, from 0-1, to 0-1}]. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayHairStyle=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const CELLS=56,TAPS1=5,TAPS2=4,GRAIN=3.5,SHARP=.8;
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const linear=new Float32Array(256);for(let i=0;i<256;i++){const x=i/255;linear[i]=x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}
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
 // this person's hair (image pixels), padded: from the map, down to the tips
 function hairBox(W,H,m,g,owner,wide=false){
  const MW=m.width,MH=m.height,cx=g.cx*W,cy=g.cy*H,ax=.5*g.w*W,ay=.5*g.h*H;let x0=W,x1=-1,y0=H,y1=-1;
  for(let my=0;my<MH;my++){const y=(my+.5)*H/MH,ey=(y-cy)/ay;if(ey<-3.6||ey>16)continue;for(let mx=0;mx<MW;mx++){const k=my*MW+mx;if(m.hair[k]<90)continue;const o=m.hairOwners?m.hairOwners[k]:0;if(owner&&o&&o!==owner)continue;
   const x=(mx+.5)*W/MW;if(Math.abs(x-cx)>4.5*ax)continue;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}
  if(x1<0)return null;const pad=.35*ax;let pl=pad,pr=pad;
  // a perm that evens the sides out (Xoăn hippy) needs room beside the thinner side, out to where the fuller one reaches
  if(wide){const L=(cx-x0)/ax,R=(x1-cx)/ax,T=Math.min(2.6,Math.max(1.6,.85*Math.max(L,R)))+.35;pl=Math.max(pad,(T-L)*ax);pr=Math.max(pad,(T-R)*ax);}
  return{x0:Math.max(0,Math.floor(x0-pl)),x1:Math.min(W-1,Math.ceil(x1+pr)),y0:Math.max(0,Math.floor(y0-pad)),y1:Math.min(H-1,Math.ceil(y1+pad))};}
 // distances through the cost map from the cells where D is 0 (sweeps over 8 neighbours until nothing changes)
 function geodesic(cost,D,AW,AH){
  const S2=Math.SQRT2/2;let ch=0;const relax=(k,n,l)=>{const c=D[n]+(cost[k]+cost[n])*l;if(c<D[k]){D[k]=c;ch++;}};
  for(let it=0;it<12;it++){ch=0;
   for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u;if(cost[k]===Infinity)continue;if(u>0)relax(k,k-1,.5);if(v>0){relax(k,k-AW,.5);if(u>0)relax(k,k-AW-1,S2);if(u<AW-1)relax(k,k-AW+1,S2);}}
   for(let v=AH-1;v>=0;v--)for(let u=AW-1;u>=0;u--){const k=v*AW+u;if(cost[k]===Infinity)continue;if(u<AW-1)relax(k,k+1,.5);if(v<AH-1){relax(k,k+AW,.5);if(u<AW-1)relax(k,k+AW+1,S2);if(u>0)relax(k,k+AW-1,S2);}}
   if(!ch)break;}}
 function analyse(src,BW,BH,x0,y0,W,H,m,g,owner){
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
  for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u;ex[k]=(X(u)+.5-cx)/ax;ey[k]=(Y(v)+.5-cy)/ay;rho[k]=Math.hypot(ex[k],ey[k]);
   cost[k]=rho[k]<1.05?Infinity:own[k]>.3?1:skin[k]>.5||fg[k]>.6?1.6:4;if(cost[k]===1&&ey[k]<-.85&&Math.abs(ex[k])<1.1){D[k]=0;seeds++;}}
  if(!seeds){let best=-1,bd=1e9;for(let k=0;k<N;k++)if(cost[k]===1){const q=Math.hypot(ex[k],ey[k]+1.2);if(q<bd){bd=q;best=k;}}if(best<0)return null;D[best]=0;}
  geodesic(cost,D,AW,AH);
  // hair joined to the crown through hair or skin (stray hair-coloured background is left alone)
  const conn=new Uint8Array(N),stack=[];for(let k=0;k<N;k++)if(D[k]===0){conn[k]=1;stack.push(k);}
  while(stack.length){const k=stack.pop(),u=k%AW;for(const n of[u>0?k-1:-1,u<AW-1?k+1:-1,k-AW,k+AW])if(n>=0&&n<N&&!conn[n]&&(cost[n]===1||cost[n]===1.6)){conn[n]=1;stack.push(n);}}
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
  if(solid)for(let k=0;k<N;k++)solid[k]=Math.max(solid[k],fr[k]);
  const easeS=solid?blur2(morph(solid,AW,AH,4,true),AW,AH,4):ease;if(solid)for(let k=0;k<N;k++)easeS[k]=Math.max(easeS[k],ease[k]);
  return{f,AW,AH,N,fh,D:Dl,Dend,dx,dy,qx,qy,ox,oy,coh,mine,own,skin,rho,ex,ey,front:fr,solid:solid||fr,ease,easeS,carry,mvx,mvy,col,mean,cost};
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
 // RGB, the source elsewhere
 function combed(src,BW,BH,an,wgt,curl){
  const{f,AW,AH,N,fh,D,qx,qy,coh,carry}=an,keep=an.front,{across}=acrossOf(an),BN=BW*BH,out=new Uint8ClampedArray(BN*3),Al=new Uint8Array(BN),Wl=new Float32Array(BN);
  // only where the strands run one way (soft, streaky hair): hair with crimps or curls of its own keeps them
  if(!an.combW){const c=new Float32Array(N);for(let k=0;k<N;k++)c[k]=smooth(.35,.75,coh[k]);an.combW=blur2(c,AW,AH,Math.max(1,Math.round(.04*fh)));}
  const amt=smooth(0,.35,curl),cw=an.combW;let any=false;
  for(let by=0;by<BH;by++){const v=(by+.5)*f-.5;for(let bx=0;bx<BW;bx++){const bi=by*BW+bx,u=(bx+.5)*f-.5;for(let c=0;c<3;c++)out[bi*3+c]=src[bi*4+c];
   const w=bilinear(wgt,AW,AH,u,v)*bilinear(cw,AW,AH,u,v);if(w<.01)continue;Al[bi]=Math.round(255*bilinear(carry,AW,AH,u,v)*(1-bilinear(keep,AW,AH,u,v)));Wl[bi]=w*amt;any=true;}}
  if(!any)return out;
  // the photo's own fine strands (what a blur of a pixel or two takes away): put back after the combing, so it only
  // smooths the blotches and the hair stays as sharp as the photo instead of smeared
  const L0=new Float32Array(BN);for(let bi=0;bi<BN;bi++)L0[bi]=.299*src[bi*4]+.587*src[bi*4+1]+.114*src[bi*4+2];const lb=boxBlur(L0,BW,BH,Math.max(1,Math.round(.0025*fh/f))),KD=1.2;
  const tmp=new Float32Array(BN*3),step=Math.max(.7,.0042*fh/f);
  const pass=(from,st,taps)=>{for(let by=0;by<BH;by++){const v=(by+.5)*f-.5;for(let bx=0;bx<BW;bx++){const bi=by*BW+bx;tmp[bi*3]=from[bi*3];tmp[bi*3+1]=from[bi*3+1];tmp[bi*3+2]=from[bi*3+2];if(Wl[bi]<.01||Al[bi]<3)continue;
    const u=(bx+.5)*f-.5,Sx=bilinear(qx,AW,AH,u,v),Sy=bilinear(qy,AW,AH,u,v);let sw=0,r=0,g=0,b=0;
    for(let j=-taps;j<=taps;j++){let x=bx+Sx*st*j,y=by+Sy*st*j;x=x<0?0:x>BW-1?BW-1:x;y=y<0?0:y>BH-1?BH-1:y;const xa=x|0,ya=y|0,xb=xa<BW-1?xa+1:xa,yb=ya<BH-1?ya+1:ya,fx=x-xa,fy=y-ya,tw=1-Math.abs(j)/(taps+1);
     for(const[q,w]of[[ya*BW+xa,(1-fx)*(1-fy)],[ya*BW+xb,fx*(1-fy)],[yb*BW+xa,(1-fx)*fy],[yb*BW+xb,fx*fy]]){const ww=w*tw*Al[q];if(ww<=0)continue;sw+=ww;r+=from[q*3]*ww;g+=from[q*3+1]*ww;b+=from[q*3+2]*ww;}}
    if(sw>1e-3){tmp[bi*3]=r/sw;tmp[bi*3+1]=g/sw;tmp[bi*3+2]=b/sw;}}}
   return Float32Array.from(tmp);};
  // strands fade where the across coordinate folds or tears (where carried locks meet)
  const c2=pass(pass(out,step,5),step*3,4),w0=Math.max(.5,.0035*fh/f),Dz=new Float32Array(D.length),sg=new Float32Array(D.length);for(let k=0;k<D.length;k++)Dz[k]=isFinite(D[k])?D[k]:0;
  for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u,gx=(across[v*AW+Math.min(AW-1,u+1)]-across[v*AW+Math.max(0,u-1)])/2,gy=(across[Math.min(AH-1,v+1)*AW+u]-across[Math.max(0,v-1)*AW+u])/2,g=Math.hypot(gx,gy);sg[k]=smooth(.25,.6,g)*(1-smooth(1.8,3.5,g));}
  const sgb=blur2(sg,AW,AH,1);
  for(let by=0;by<BH;by++){const v=(by+.5)*f-.5;for(let bx=0;bx<BW;bx++){const bi=by*BW+bx;if(Wl[bi]<.01||Al[bi]<3)continue;const u=(bx+.5)*f-.5,m=Math.min(1,Wl[bi])*.8*Al[bi]/255;
   const t=1+.32*Math.min(1,Wl[bi])*bilinear(sgb,AW,AH,u,v)*strands(bilinear(across,AW,AH,u,v)/f,bilinear(Dz,AW,AH,u,v)/f,w0);
   const hd=KD*m*(L0[bi]-lb[bi]);for(let c=0;c<3;c++){const o=out[bi*3+c];out[bi*3+c]=(o+(c2[bi*3+c]-o)*m)*t+hd;}}}
  return out;}
 // the length from the crown: a geodesic from the top of the hair around the middle (the parting), so the
 // ringlets start at the roots (the length axis above treats the whole top of the head as roots)
 function crownOf(an){
  if(an.crown)return an.crown;const{AW,AH,N,ex,ey,mine,cost,ox,oy,coh}=an,Dc=new Float32Array(N).fill(Infinity);let seeds=0;
  for(let u=0;u<AW;u++){for(let v=0;v<AH;v++){const k=v*AW+u;if(Math.abs(ex[k])>.5||ey[k]>-.7)break;if(cost[k]===1&&mine[k]>.5){Dc[k]=0;seeds++;break;}}}
  if(!seeds)for(let k=0;k<N;k++)if(an.D[k]<1)Dc[k]=0;
  geodesic(cost,Dc,AW,AH);
  // flow root -> tip: the strands where they are clear, else down the crown distance; smoothed
  const fx=new Float32Array(N),fy=new Float32Array(N),fw=new Float32Array(N),Dv=new Float32Array(N),Dw=new Float32Array(N);
  for(let k=0;k<N;k++)if(isFinite(Dc[k])){Dv[k]=Dc[k];Dw[k]=1;}
  const Ds=nblur(Dv,Dw,AW,AH,2).v;
  for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u;let gx=Ds[v*AW+Math.min(AW-1,u+1)]-Ds[v*AW+Math.max(0,u-1)],gy=Ds[Math.min(AH-1,v+1)*AW+u]-Ds[Math.max(0,v-1)*AW+u];const l=Math.hypot(gx,gy)||1;gx/=l;gy/=l;
   let x=ox[k],y=oy[k];if(x*gx+y*gy<0){x=-x;y=-y;}const wc=smooth(.2,.55,coh[k])*.8;fx[k]=wc*x+(1-wc)*gx;fy[k]=wc*y+(1-wc)*gy;fw[k]=Math.max(.02,mine[k]);}
  const r=Math.max(1,Math.round(.05*CELLS)),a=nblur(fx,fw,AW,AH,r).v,b=nblur(fy,fw,AW,AH,r).v;for(let k=0;k<N;k++){const l=Math.hypot(a[k],b[k])||1;a[k]/=l;b[k]/=l;}
  an.crown={Dc,fx:a,fy:b};return an.crown;}
 // the locks: evenly spaced lines along the flow (a new line starts where the hair fans out, a line stops where it
 // runs into another), seeded from the roots down
 function locksOf(an,sep,seed,slot,dmax=Infinity){
  const key=sep.toFixed(2)+':'+seed+':'+dmax.toFixed(1),c=an['locks'+slot];if(c&&c.key===key)return c.lines;
  const{AW,AH,N,mine,rho}=an,{Dc,fx,fy}=crownOf(an),G=sep,gw=Math.ceil(AW/G)+1,gh=Math.ceil(AH/G)+1,grid=Array.from({length:gw*gh},()=>[]);
  let s=(seed>>>0)||1;const rnd=()=>{s=Math.imul(s^s>>>15,2246822519)+374761393>>>0;s^=s<<13;s>>>=0;return(s%100000)/100000;};
  const fc=an.faceHair,ok=(u,v)=>u>=0&&v>=0&&u<=AW-1&&v<=AH-1&&(bilinear(mine,AW,AH,u,v)>.3&&bilinear(rho,AW,AH,u,v)>1.02||fc&&bilinear(fc,AW,AH,u,v)>.5&&bilinear(rho,AW,AH,u,v)<1);
  const near=(u,v,d,id)=>{const gi=Math.floor(u/G),gj=Math.floor(v/G);for(let j=gj-1;j<=gj+1;j++)for(let i=gi-1;i<=gi+1;i++){if(i<0||j<0||i>=gw||j>=gh)continue;for(const q of grid[j*gw+i])if(q[2]!==id&&(q[0]-u)**2+(q[1]-v)**2<d*d)return true;}return false;};
  const dir=(u,v)=>{const a=bilinear(fx,AW,AH,u,v),b=bilinear(fy,AW,AH,u,v),l=Math.hypot(a,b)||1;return[a/l,b/l];};
  const h=.5,lines=[];
  // a line runs one way, root to tip: it stops where it turns back or circles (a whorl at the crown) and where the
  // crown distance runs the wrong way
  const T=Math.max(2,1.2*sep);
  const trace=(u,v,sg,id)=>{const out=[];let pa=0,pb=0,best=bilinear(Dc,AW,AH,u,v);for(let n=0;n<4000;n++){const[a,b]=dir(u,v),[c,e]=dir(u+sg*a*h*.5,v+sg*b*h*.5),nu=u+sg*c*h,nv=v+sg*e*h;
    if(n&&c*pa+e*pb<.5)break;pa=c;pb=e;if(!ok(nu,nv)||near(nu,nv,.42*sep,id))break;const dn=bilinear(Dc,AW,AH,nu,nv);if(sg<0&&dn<.5||dn>dmax)break;
    if(sg>0?dn<best-T:dn>best+T)break;best=sg>0?Math.max(best,dn):Math.min(best,dn);u=nu;v=nv;out.push([u,v]);}return out;};
  const cand=[];const st=Math.max(1,sep*.45);
  for(let v=st*.5;v<AH;v+=st)for(let u=st*.5;u<AW;u+=st){const cu=u+(rnd()-.5)*st,cv=v+(rnd()-.5)*st;if(!ok(cu,cv))continue;const d=bilinear(Dc,AW,AH,cu,cv);if(isFinite(d)&&d<dmax)cand.push([cu,cv,d]);}
  cand.sort((a,b)=>a[2]-b[2]);
  for(const[cu,cv]of cand){if(near(cu,cv,.85*sep,-1))continue;const id=lines.length,up=trace(cu,cv,-1,id).reverse(),dn=trace(cu,cv,1,id),pts=[...up,[cu,cv],...dn];
   if(pts.length*h<.7*sep)continue;lines.push(pts);for(const p of pts){const gi=Math.floor(p[0]/G),gj=Math.floor(p[1]/G);grid[gj*gw+gi].push([p[0],p[1],id]);}}
  an['locks'+slot]={key,lines};return lines;}
 // hippy curls: how much each turn's width varies, light from lock to lock, strand density, how much of a ringlet
 // shows through one in front of it, sub-locks per section and how far out of step they turn (phase, pitch), share of
 // fine frizzy strands, how far a strand wanders off its sub-lock (phase, radius, place), how soft the strands are
 // drawn (over a strand's width: a camera never draws a one-pixel line)
 const TURN=.32,CLUMP=.2,DENS=1.6,HIDE=.12,UNDER=.52,GAIN=1.62,SPK=.45,SPP=12,SUB=4,SPH=1.2,SKD=.04,FRZ=.04,WPH=.6,WRA=.12,WOF=.15,SOFT=.65;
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
 // the flow root -> tip along a given length axis: the strands where they are clear, else down the axis; smoothed
 function flowAlong(an,Dc){
  const{AW,AH,N,ox,oy,coh,mine}=an,fx=new Float32Array(N),fy=new Float32Array(N),fw=new Float32Array(N),Dv=new Float32Array(N),Dw=new Float32Array(N);
  for(let k=0;k<N;k++)if(isFinite(Dc[k])){Dv[k]=Dc[k];Dw[k]=1;}
  const Ds=nblur(Dv,Dw,AW,AH,2).v;
  for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u;if(!Dw[k])continue;let gx=Ds[v*AW+Math.min(AW-1,u+1)]-Ds[v*AW+Math.max(0,u-1)],gy=Ds[Math.min(AH-1,v+1)*AW+u]-Ds[Math.max(0,v-1)*AW+u];const l=Math.hypot(gx,gy)||1;gx/=l;gy/=l;
   let x=ox[k],y=oy[k];if(x*gx+y*gy<0){x=-x;y=-y;}const wc=smooth(.2,.55,coh[k])*.8;fx[k]=wc*x+(1-wc)*gx;fy[k]=wc*y+(1-wc)*gy;fw[k]=Math.max(.02,mine[k]);}
  const r=Math.max(1,Math.round(.05*CELLS)),a=nblur(fx,fw,AW,AH,r).v,b=nblur(fy,fw,AW,AH,r).v;for(let k=0;k<N;k++){const l=Math.hypot(a[k],b[k])||1;a[k]/=l;b[k]/=l;}
  return{Dc,fx:a,fy:b};}
 function hippy(d,W,H,src,x0,y0,BW,BH,an,p,curl,size,from,to){
  const{f,AW,AH,N,fh,mine,rho,carry,mean}=an,keep=an.front,ease=an.ease,px=1/f,face=fh*px;
  // each side of the parting on its own: its length runs from the parting, its flow from there, its sections never
  // cross the parting (one pass over the whole head tangles the top). Without a clear parting, the whole head at once
  // the hair hanging over the face (over the forehead, down a cheek: solid hair inside the face's outline, away from
  // its middle) is hair as well: its length runs on from the hair it hangs from, it gets its own sections and the new
  // strands lie on it (never on the skin). Else the curls stop at the face's outline and the old straight hair shows
  // in an arc inside it
  const FH=new Float32Array(N);if(1){for(let k=0;k<N;k++)if(an.own[k]>.5&&an.skin[k]<.5&&rho[k]>=.4&&rho[k]<1.05&&keep[k]<.3)FH[k]=1;}
  const onFace=D=>{let n=0;for(let k=0;k<N;k++)if(FH[k]&&!isFinite(D[k]))n++;if(!n)return D;const cF=new Float32Array(N),DF=Float32Array.from(D);
   for(let k=0;k<N;k++)cF[k]=FH[k]&&!isFinite(D[k])||isFinite(D[k])?1:Infinity;geodesic(cF,DF,AW,AH);const o=Float32Array.from(D);for(let k=0;k<N;k++)if(FH[k]&&!isFinite(D[k]))o[k]=DF[k];return o;};
  const PT=partingOf(an),SD=new Uint8Array(N),sides=[];let Dc=onFace(crownOf(an).Dc);
  if(PT){const{pu,v0,ve}=PT,{ex,ey,cost}=an,Ds=[];for(let k=0;k<N;k++){const u=k%AW;SD[k]=u<pu[(k-u)/AW]?0:1;}
   for(let s=0;s<2;s++){const cs=new Float32Array(N),D=new Float32Array(N).fill(Infinity);let n=0;for(let k=0;k<N;k++)cs[k]=SD[k]!==s&&an.ey[k]<1?Infinity:cost[k];
    // roots: the top of this side's hair (each column's first hair cell above the forehead, as for the whole head), so
    // its sections fall from the crown down beside the parting and keep the top's volume. A side with no top there
    // (a parting far to one side): the whole head at once
    for(let u=0;u<AW;u++){if((u<pu[v0])!==!s)continue;for(let v=0;v<AH;v++){const k=v*AW+u;if(Math.abs(ex[k])>.5||ey[k]>-.7)break;if(cs[k]===1&&mine[k]>.5){D[k]=0;n++;break;}}}
    if(!n)break;geodesic(cs,D,AW,AH);Ds.push(D);}
   if(Ds.length===2){Dc=new Float32Array(N);for(let k=0;k<N;k++){if(an.ey[k]>=1)SD[k]=Ds[0][k]<=Ds[1][k]?0:1;Dc[k]=Ds[SD[k]][k];}Dc=onFace(Dc);
    for(let s=0;s<2;s++){const ms=new Float32Array(N),D=new Float32Array(N).fill(Infinity);for(let k=0;k<N;k++)if(SD[k]===s){ms[k]=mine[k];D[k]=Dc[k];}
     sides.push(Object.assign({},an,{mine:ms,faceHair:FH,crown:flowAlong(Object.assign({},an,{mine:ms}),D),locksd:null,locksb:null,locksf:null,locksr:null}));}}}
  for(let k=0;k<N;k++)if(FH[k]&&!isFinite(Dc[k]))FH[k]=0;
  let Dend=1;{const v=[];for(let k=0;k<N;k++)if(mine[k]>.5&&isFinite(Dc[k]))v.push(Dc[k]);v.sort((a,b)=>a-b);if(v.length)Dend=Math.max(1,v[Math.floor(v.length*.97)]);}
  // sizes from the face: the spacing of the sections, a section's width and its helix radius, a strand's width
  const LW=(.1+.12*size)*face,DK=1.2*LW,A=DK*(.15+.24*curl),sw=Math.max(.7,.0016*face),alpha=.65;
  const wgt=new Float32Array(N),crw=new Float32Array(N),tcm=new Float32Array(N),base=[0,1,2].map(()=>new Float32Array(N));
  for(let k=0;k<N;k++){const t=isFinite(Dc[k])?Dc[k]/Dend:1.2;crw[k]=1-smooth(.06,.16,t);tcm[k]=t;wgt[k]=(from<=.001?1:smooth(from-.01,from+.05,t))*(1-smooth(to-.08,to+.06,t))*(1-clamp(ease[k]*1.3));}
  {const r=Math.max(1,Math.round(.8*LW*f)),wt=new Float32Array(N);for(let k=0;k<N;k++)wt[k]=mine[k]**4*(1-keep[k])+1e-5;for(let c=0;c<3;c++)base[c].set(nblur(mean[c],wt,AW,AH,r).v);}
  // the light veiling the hair (a window or the sun behind the head, a haze over the lens): it lifts even the darkest
  // strands, so the hair reads grey or lilac through it although it is brown. Per cell: how far its darkest strands
  // (a tenth of its hair pixels are darker) stand above those of the clearest hair, towards the light's colour (the
  // brightest of the background). The new strands are drawn in the hair's own colour and the veil laid back over them
  const VL=new Float32Array(N),LA=[0,0,0];
  if(1){const HB=32,G=Math.max(2,Math.round(.35*LW*f)),GW=Math.ceil(AW/G),GH=Math.ceil(AH/G),GN=GW*GH,hist=new Uint32Array(GN*HB),hs=new Float32Array(GN*HB*3),hn=new Uint32Array(GN),lh=new Uint32Array(256);
   for(let by=0;by<BH;by++){const v=Math.min(AH-1,Math.max(0,Math.round((by+.5)*f-.5)));for(let bx=0;bx<BW;bx++){const u=Math.min(AW-1,Math.max(0,Math.round((bx+.5)*f-.5))),k=v*AW+u,o=(by*BW+bx)*4;
    if(mine[k]>=.5){const kb=((v/G)|0)*GW+((u/G)|0);const hb=kb*HB+(Math.min(src[o],src[o+1],src[o+2])>>3);hist[hb]++;hs[3*hb]+=src[o];hs[3*hb+1]+=src[o+1];hs[3*hb+2]+=src[o+2];hn[kb]++;}else if(carry[k]<.1&&keep[k]<.1)lh[Math.round(.299*src[o]+.587*src[o+1]+.114*src[o+2])]++;}}
   let nb=0;for(let i=0;i<256;i++)nb+=lh[i];let lt=255;for(let s=0;lt>0;lt--){s+=lh[lt];if(s>=.03*nb)break;}
   let na=0;for(let by=0;by<BH;by++){const v=Math.min(AH-1,Math.max(0,Math.round((by+.5)*f-.5)));for(let bx=0;bx<BW;bx++){const u=Math.min(AW-1,Math.max(0,Math.round((bx+.5)*f-.5))),k=v*AW+u,o=(by*BW+bx)*4;
    if(mine[k]<.5&&carry[k]<.1&&keep[k]<.1&&Math.round(.299*src[o]+.587*src[o+1]+.114*src[o+2])>=lt){LA[0]+=src[o];LA[1]+=src[o+1];LA[2]+=src[o+2];na++;}}}
   // (a veil also washes the colour out: dark strands that are still clearly coloured, as light auburn or dyed hair is,
   // are the hair's own colour, not a veil)
   const dk=new Float32Array(GN).fill(-1),ds=new Float32Array(GN),lv=[];
   for(let kb=0;kb<GN;kb++){if(hn[kb]<12)continue;const t=hn[kb]*.1;let s=0,b=0;const c=[0,0,0];for(;b<HB-1;b++){const hb=kb*HB+b;s+=hist[hb];c[0]+=hs[3*hb];c[1]+=hs[3*hb+1];c[2]+=hs[3*hb+2];if(s>=t)break;}
    dk[kb]=b*8+4;const mx=Math.max(c[0],c[1],c[2]);ds[kb]=mx>0?1-smooth(.16,.32,(mx-Math.min(c[0],c[1],c[2]))/mx):0;lv.push(dk[kb]);}
   lv.sort((a,b)=>a-b);const d0=lv.length?lv[Math.floor(lv.length*.1)]:0;
   if(na){const la=(.299*LA[0]+.587*LA[1]+.114*LA[2])/na;for(let c=0;c<3;c++)LA[c]=la;const am=la;
    // no veil without a light clearly brighter than the hair
    if(am>d0+60&&am>150){const raw=new Float32Array(N),dw=new Float32Array(N);for(let k=0;k<N;k++){const kb=(((k/AW)|0)/G|0)*GW+((k%AW)/G|0);if(dk[kb]<0||mine[k]<.3)continue;raw[k]=clamp((dk[kb]-d0)/(am-d0))*ds[kb];dw[k]=mine[k]**2;}
     const vs=nblur(raw,dw,AW,AH,Math.max(G,Math.round(.5*LW*f))).v;
     // never more than the hair's colour holds (it stays a colour, not black), at most 0.8
     for(let k=0;k<N;k++)VL[k]=Math.min(vs[k],.8,.9*Math.min(base[0][k]/LA[0],base[1][k]/LA[1],base[2][k]/LA[2]));}}}
  // the hair's own colour for the new strands: out from under the veil, and where light of another colour falls on it
  // (a blue window light turns brown hair lilac on that side) the colour of the clearest hair at that length (roots,
  // lengths and ends each their own: an ombre stays), at that spot's own lightness. HK: how much of it
  const HC=[0,1,2].map(()=>new Float32Array(N)),HK=new Float32Array(N);
  {const TB=8,tw=new Float32Array(TB),tc=[0,1,2].map(()=>new Float32Array(TB)),uw=new Float32Array(TB),uc=[0,1,2].map(()=>new Float32Array(TB)),q=[0,0,0],dv=k=>{const iv=1/(1-VL[k]);for(let c=0;c<3;c++)q[c]=Math.max(0,(base[c][k]-VL[k]*LA[c])*iv);return .299*q[0]+.587*q[1]+.114*q[2];};
   let wa=0,ww=0;const tH=nblur(tcm.map(t=>Math.min(t,.999)),mine.map(m=>m*m+1e-6),AW,AH,Math.max(1,Math.round(.5*LW*f))).v;
   for(let k=0;k<N;k++){if(mine[k]<.5)continue;const Y=dv(k);if(Y<10)continue;const mx=Math.max(q[0],q[1],q[2]),sa=mx>0?(mx-Math.min(q[0],q[1],q[2]))/mx:0,t=Math.min(TB-1,Math.floor(tH[k]*TB)),w=mine[k]**2*(1-VL[k])**3*(1-keep[k])*(.03+sa*sa);tw[t]+=w;wa+=w;const wu=w*smooth(0,.12,(q[1]-q[2])/Y);uw[t]+=wu;ww+=wu;for(let c=0;c<3;c++){tc[c][t]+=w*q[c]/Y;uc[c][t]+=wu*q[c]/Y;}}
   let W=0;const g=[0,0,0];if(ww>.25*wa)for(let t=0;t<TB;t++){tw[t]=uw[t];for(let c=0;c<3;c++)tc[c][t]=uc[c][t];}for(let t=0;t<TB;t++){W+=tw[t];for(let c=0;c<3;c++)g[c]+=tc[c][t];}
   if(W>0&&1){for(let c=0;c<3;c++)g[c]/=W;const cr=[0,1,2].map(()=>new Float32Array(TB));
    // a length with little clear hair leans on the whole head
    for(let t=0;t<TB;t++){const a=tw[t]/(tw[t]+.05*W/TB);for(let c=0;c<3;c++)cr[c][t]=a*(tw[t]?tc[c][t]/tw[t]:g[c])+(1-a)*g[c];}
    for(let k=0;k<N;k++){const Y=dv(k),x=tH[k]*TB-.5,t0=Math.max(0,Math.min(TB-1,Math.floor(x))),t1=Math.min(TB-1,t0+1),ft=clamp(x-t0);let d2=0;const r=[0,0,0],e3=[0,0,0];
     for(let c=0;c<3;c++){r[c]=cr[c][t0]*(1-ft)+cr[c][t1]*ft;e3[c]=(Y>1?q[c]/Y:r[c])-r[c];}
     const h=.85*smooth(.08,.25,Math.max(0,e3[2]-Math.min(e3[0],e3[1]))+.7*Math.max(0,e3[1]-e3[0]));HK[k]=h;for(let c=0;c<3;c++)HC[c][k]=q[c]*(1-h)+Y*r[c]*h;}}
   else for(let k=0;k<N;k++){dv(k);for(let c=0;c<3;c++)HC[c][k]=q[c];}}
  const{ex,ey}=an,FX=crownOf(an).fx;
  // room for the top: the old outline a little grown. Above the temples the new strands stay inside it, so the top of
  // the head keeps the size of the head under it (a perm sits flat there and only stands out round the face)
  const room=blur2(morph(carry,AW,AH,Math.max(1,Math.round(.15*LW*f)),true),AW,AH,Math.max(1,Math.round(.15*LW*f)));
  // the parting: the line found above (fading in just below the top of the head, where the hair closes over it); without
  // one, the cells above the forehead where the hair on the left runs left and the hair on the right runs right (the
  // longest such run of cells, so a stray whorl does not count). There the old hair and its parting show through and
  // the new strands thin out
  let part=null;if(sides.length){const{pu,v0,ve}=PT,pm=new Float32Array(N);for(let v=v0;v<ve;v++){const k=v*AW+pu[v];if(mine[k]>.5&&rho[k]>1.02)pm[k]=smooth(v0,v0+.12*(ve-v0),v);}
   part=blur2(pm,AW,AH,1);for(let k=0;k<N;k++)part[k]=clamp(part[k]*3);}else{const pm=new Float32Array(N);for(let v=0;v<AH;v++)for(let u=2;u<AW-2;u++){const k=v*AW+u;
    if(ey[k]<-.55&&rho[k]>1.02&&mine[k]>.5&&tcm[k]<.5&&tcm[k]>0&&FX[k-1]<0&&FX[k+1]>0&&FX[k-2]<-.25&&FX[k+2]>.25)pm[k]=1;}
   const lab=new Int32Array(N),st=[];let best=0,bl=0,nl=0;
   for(let k=0;k<N;k++){if(!pm[k]||lab[k])continue;nl++;let n=0;st.push(k);lab[k]=nl;
    while(st.length){const q=st.pop();n++;const qu=q%AW,qv=(q-qu)/AW;for(let dv=-2;dv<=2;dv++)for(let du=-2;du<=2;du++){const a=qu+du,b=qv+dv;if(a<0||b<0||a>=AW||b>=AH)continue;const r=b*AW+a;if(pm[r]&&!lab[r]){lab[r]=nl;st.push(r);}}}
    if(n>best){best=n;bl=nl;}}
   if(best>=4){for(let k=0;k<N;k++)pm[k]=lab[k]===bl?1:0;part=blur2(pm,AW,AH,1);for(let k=0;k<N;k++)part[k]=clamp(part[k]*3);}}
  // the rows the parting crosses (most rows need no look at it)
  const prow=new Uint8Array(AH+1);if(part)for(let v=0;v<AH;v++)for(let u=0;u<AW;u++)if(part[v*AW+u]>0){prow[v]=1;if(v>0)prow[v-1]=1;prow[v+1]=1;break;}
  // volume: per row and side, the hair's inner edge and how far out it reaches (in half face widths). From the brows
  // down (above them the top keeps its own width: a panel stretched out there sticks out by the temple) each side is stretched out from its inner edge towards a width set by the curl and by the other side, so
  // the hair stands out round the face in balance as a perm does: the thin side the most, the full side hardly at all
  const e0=ex[0],de=ex[1]-ex[0],VA=[new Float32Array(AH),new Float32Array(AH)],VK=[new Float32Array(AH).fill(1),new Float32Array(AH).fill(1)];
  {const EI=[new Float32Array(AH).fill(-1),new Float32Array(AH).fill(-1)],EO=[new Float32Array(AH).fill(-1),new Float32Array(AH).fill(-1)],WR=[new Float32Array(AH),new Float32Array(AH)];
   for(let v=0;v<AH;v++)for(let u=0;u<AW;u++){const k=v*AW+u;if(mine[k]<.5||rho[k]<1)continue;const sd=ex[k]<0?0:1,a=Math.abs(ex[k]);
    if(EI[sd][v]<0||a<EI[sd][v])EI[sd][v]=a;if(a>EO[sd][v])EO[sd][v]=a;if(wgt[k]>WR[sd][v])WR[sd][v]=wgt[k];}
   const sm=(arr,ok,r)=>{const o=new Float32Array(AH);for(let v=0;v<AH;v++){let s=0,n=0;for(let j=Math.max(0,v-r);j<=Math.min(AH-1,v+r);j++)if(ok(j)){s+=arr[j];n++;}o[v]=n?s/n:arr[v];}return o;};
   // the stretch stays inside the box (a margin for the curls' swing) and fades out where that side's hair ends
   const rr=Math.max(1,Math.round(.15*CELLS)),LIM=[-e0-.3,e0+(AW-1)*de-.3];
   for(let sd=0;sd<2;sd++){const has=j=>EO[sd][j]>=0;let vL=0;for(let j=0;j<AH;j++)if(has(j))vL=j;const eyL=ey[vL*AW],EOs=sm(EO[sd],has,rr),EIs=sm(EI[sd],has,rr),EOo=sm(EO[1-sd],j=>EO[1-sd][j]>=0,rr);
    for(let v=0;v<AH;v++){if(!has(v))continue;const eyr=ey[v*AW],E=EOs[v],ai=EIs[v],other=EO[1-sd][v]>=0?EOo[v]:0;
     const T=Math.min(Math.max(E,Math.min(2.3,Math.max(1.1+.8*curl,.85*other))),Math.max(E,LIM[sd]));
     const kr=clamp((T-ai)/Math.max(.08,E-ai),1,2.5);VK[sd][v]=1+(kr-1)*smooth(-1,-.3,eyr)*smooth(0,1,eyL-eyr)*WR[sd][v]*smooth(0,.3,curl);VA[sd][v]=ai;}
    {let last=-1;for(let v=0;v<AH;v++)if(has(v))last=VA[sd][v];else if(last>=0)VA[sd][v]=last;last=-1;for(let v=AH-1;v>=0;v--)if(has(v))last=VA[sd][v];else if(last>=0&&!(VA[sd][v]>0))VA[sd][v]=last;}
    const K1=new Float32Array(AH);for(let v=0;v<AH;v++)K1[v]=VK[sd][v]-1;const Ks=sm(K1,()=>true,rr);for(let v=0;v<AH;v++)VK[sd][v]=1+Ks[v];}}
  const rowAt=(arr,v)=>{v=v<0?0:v>AH-1?AH-1:v;const a=v|0,b=a<AH-1?a+1:a,t=v-a;return arr[a]*(1-t)+arr[b]*t;};
  // per box row: each side's inner edge and stretch; the new place of an old point (box pixels, only x moves)
  const RA=[new Float32Array(BH),new Float32Array(BH)],RK=[new Float32Array(BH),new Float32Array(BH)];
  for(let by=0;by<BH;by++){const v=(by+.5)*f-.5;for(let sd=0;sd<2;sd++){RA[sd][by]=rowAt(VA[sd],v);RK[sd][by]=rowAt(VK[sd],v);}}
  const fwdX=(x,y)=>{let r=Math.round(y);r=r<0?0:r>BH-1?BH-1:r;const es=e0+((x+.5)*f-.5)*de,sd=es<0?0:1,k=RK[sd][r];if(k<=1.0001)return x;const a=Math.abs(es),ai=RA[sd][r];if(a<=ai)return x;
   const a2=ai+(a-ai)*k,u2=((sd?a2:-a2)-e0)/de;return(u2+.5)/f-.5;};
  const eyc=new Float32Array(AH);for(let v=0;v<AH;v++)eyc[v]=ey[v*AW];
  // three layers of sections, placed apart: deep in shade, behind, in front; under them a fourth of narrow, near
  // straight strands combed down from the crown (only near the roots), so the top of the head lies smooth
  const anF=sides.length?an:Object.assign({},an,{faceHair:FH,crown:flowAlong(an,Dc),locksd:null,locksb:null,locksf:null,locksr:null}),
   RS=.35,LO=(sep,sd,slot,dm)=>sides.length?[...locksOf(sides[0],sep,sd,slot,dm),...locksOf(sides[1],sep,sd+104729,slot,dm)]:locksOf(anF,sep,sd,slot,dm),
   layers=[LO(LW*f,(p.owner||0)*7919+5003,'d'),LO(LW*f,(p.owner||0)*7919+13,'b'),LO(LW*f,(p.owner||0)*7919+977,'f'),LO(RS*LW*f,(p.owner||0)*7919+31,'r',.3*Dend*1.05)],LG=[.6,.72,1,.85],ZL=[-1.8,-.9,0,-2.4],NS=[.8,1,1,1];
  // the new hair is drawn straight into the photo (src keeps the old one); allow: where it may go (not on the face
  // or a hand in front), 0-255
  const FHb=blur2(FH,AW,AH,1),BN=BW*BH,allow=new Uint8Array(BN),amt=smooth(0,.3,curl),at=(bx,by)=>((by+y0)*W+bx+x0)*4;
  // the old hair goes: where it was only a thin edge the background shows again (mirrored in from just outside
  // the old outline, else its local colour), deeper in the hair stays in shade under the new strands, so the new
  // strands make the new outline
  const inner=blur2(morph(carry,AW,AH,Math.max(1,Math.round((.6*A+.5*LW)*f)),false),AW,AH,Math.max(1,Math.round(.35*A*f))),{mvx,mvy,col}=an;
  const sample=(x,y,c)=>{x=x<0?0:x>BW-1?BW-1:x;y=y<0?0:y>BH-1?BH-1:y;const xa=x|0,ya=y|0,xb=xa<BW-1?xa+1:xa,yb=ya<BH-1?ya+1:ya,fx=x-xa,fy=y-ya;
   return(src[(ya*BW+xa)*4+c]*(1-fx)+src[(ya*BW+xb)*4+c]*fx)*(1-fy)+(src[(yb*BW+xa)*4+c]*(1-fx)+src[(yb*BW+xb)*4+c]*fx)*fy;};
  // where the new strands will lie: every section's line with its width (where the sides are stretched, at its new
  // place), softened. Only there does the old hair go into shade under them; where no section reaches (hair hanging
  // over the face beside them) the old hair stays as it is, no dark patch with nothing on it
  let cover=null;if(1){const CV=new Float32Array(N);
   for(let layer=0;layer<4;layer++){const rc=Math.max(.7,(layer===3?.5*RS:.6)*DK*f),ri=Math.ceil(rc);
    for(const pts of layers[layer])for(const pt of pts){const pv=pt[1],un=(fwdX((pt[0]+.5)*px-.5,(pv+.5)*px-.5)+.5)*f-.5,uc=Math.round(un),vc=Math.round(pv);
     for(let dv=-ri;dv<=ri;dv++){const vv=vc+dv;if(vv<0||vv>=AH)continue;for(let du=-ri;du<=ri;du++){const uu=uc+du;if(uu<0||uu>=AW||(uu-un)**2+(vv-pv)**2>rc*rc)continue;CV[vv*AW+uu]=1;}}}}
   cover=blur2(CV,AW,AH,Math.max(1,Math.round(.25*LW*f)));}
  for(let by=0;by<BH;by++){const v=(by+.5)*f-.5,va0=RA[0][by],vk0=RK[0][by],va1=RA[1][by],vk1=RK[1][by],tp=1-smooth(-.6,-.2,rowAt(eyc,v)),pr=part&&prow[Math.max(0,Math.floor(v))];
   const back=u=>{const es=e0+u*de,sd=es<0?0:1,a=Math.abs(es),ai=sd?va1:va0;if(a<=ai)return u;const k=sd?vk1:vk0;if(k<=1.0001)return u;const a2=ai+(a-ai)/k;return((sd?a2:-a2)-e0)/de;};
   for(let bx=0;bx<BW;bx++){const u=(bx+.5)*f-.5,i=by*BW+bx;const ai=(1-bilinear(keep,AW,AH,u,v))*Math.max(smooth(1.0,1.06,bilinear(rho,AW,AH,u,v)),smooth(.3,.7,bilinear(FHb,AW,AH,u,v)))*amt*(pr?1-bilinear(part,AW,AH,u,v):1);allow[i]=Math.round(255*ai);
   // u2: where this pixel was before the sides were stretched (the old hair there decides what lies under the new)
   const u2=back(u),w=bilinear(wgt,AW,AH,u,v)*ai,w2=u2===u?w:bilinear(wgt,AW,AH,u2,v)*ai;if(w<.004&&w2<.004)continue;const h0=bilinear(carry,AW,AH,u,v),h2=u2===u?h0:bilinear(carry,AW,AH,u2,v);if(h0<.004&&h2<.004)continue;
   const mx=bilinear(mvx,AW,AH,u,v),my=bilinear(mvy,AW,AH,u,v),mx2=u2===u?mx:bilinear(mvx,AW,AH,u2,v),my2=u2===u?my:bilinear(mvy,AW,AH,u2,v),inn=Math.max(bilinear(inner,AW,AH,u2,v),h2*(1-smooth(1,1.3,bilinear(rho,AW,AH,u2,v))),
    h2*(1-smooth(1.1,1.45,bilinear(rho,AW,AH,u2+mx2*1.6,v+my2*1.6))),h2*bilinear(crw,AW,AH,u2,v)),
    // above the forehead the old hair stays as it is (the new strands lie on it, inside its outline): no gap opens
    // under a lock that leaves the outline
    top=h2*tp,gone=clamp(h0-Math.max(inn,top))*w;
   if(gone>.004){let ok=0,sx=0,sy=0;for(const k of[1,1.6,2.4]){ok=1-smooth(.15,.4,bilinear(carry,AW,AH,u+mx*k,v+my*k));if(ok>.5||k>2){sx=mx*k*px;sy=my*k*px;break;}}
    const o=at(bx,by);for(let c=0;c<3;c++){const bgc=ok*sample(bx+sx,by+sy,c)+(1-ok)*bilinear(col[c],AW,AH,u,v);d[o+c]+=(bgc-d[o+c])*gone;}}
   // in shade under the new strands: the old hair's own grain, darkened (no flat patch where the locks part)
   const al=inn*w2*(cover?smooth(.05,.45,bilinear(cover,AW,AH,u,v)):1);if(al<.004)continue;const o=at(bx,by),bx2=u2===u?bx:(u2+.5)/f-.5,vl=bilinear(VL,AW,AH,u2,v);
   const hk=bilinear(HK,AW,AH,u2,v),s0=sample(bx2,by,0)-vl*LA[0],s1=sample(bx2,by,1)-vl*LA[1],s2=sample(bx2,by,2)-vl*LA[2];
   if(hk>.01){const h0=bilinear(HC[0],AW,AH,u2,v),h1=bilinear(HC[1],AW,AH,u2,v),h2=bilinear(HC[2],AW,AH,u2,v),r=(.299*s0+.587*s1+.114*s2)/Math.max(1,.299*h0+.587*h1+.114*h2)*(1-vl);
    d[o]+=(vl*LA[0]+(s0+(h0*r-s0)*hk)*UNDER-d[o])*al;d[o+1]+=(vl*LA[1]+(s1+(h1*r-s1)*hk)*UNDER-d[o+1])*al;d[o+2]+=(vl*LA[2]+(s2+(h2*r-s2)*hk)*UNDER-d[o+2])*al;}
   else{d[o]+=(vl*LA[0]+s0*UNDER-d[o])*al;d[o+1]+=(vl*LA[1]+s1*UNDER-d[o+1])*al;d[o+2]+=(vl*LA[2]+s2*UNDER-d[o+2])*al;}}}
  // each lock is a ringlet: a bundle of fine strands wound round a helix along the lock's line (seen from the side:
  // the swing across and the depth), each lock with its own pitch and phase. A depth buffer keeps the front of every
  // turn over its back half (and over the locks behind), so each turn reads as a slanted arc and the locks part
  // with shade between them; light on every turn where it faces the light
  const Lx=-.38,Ly=-.55,Lz=.74,Hl=Math.hypot(Lx,Ly,Lz+1),Hx=Lx/Hl,Hy=Ly/Hl,Hz=(Lz+1)/Hl,TAU=2*Math.PI;
  // every lock draws its numbers from its own seed (the preview and the full photo get the same curls)
  let sd=1;const rnd=()=>{sd=Math.imul(sd^sd>>>15,2246822519)+374761393>>>0;sd^=sd<<13;sd>>>=0;return(sd%100000)/100000;};
  const zb=new Int16Array(BN).fill(-32768),ZQ=4,ztol=.12*DK*ZQ;
  const dq=.5,splat=(x,y,z,c0,c1,c2,a)=>{const xa=Math.floor(x),ya=Math.floor(y);if(xa<0||ya<0||xa>=BW-1||ya>=BH-1)return;const fx=x-xa,fy=y-ya,zi=Math.round(z*ZQ);
   for(let j=0;j<4;j++){const xx=xa+(j&1),yy=ya+(j>>1),pi=yy*BW+xx,wk=(j&1?fx:1-fx)*(j>>1?fy:1-fy);let aa=a*wk*allow[pi]/255;if(aa<=0)continue;
    // behind what is already drawn: only a little shows through
    const zp=zb[pi];if(zi<zp-ztol)aa*=HIDE;else if(aa>.12&&zi>zp)zb[pi]=zi;
    const o=at(xx,yy);d[o]+=(c0-d[o])*aa;d[o+1]+=(c1-d[o+1])*aa;d[o+2]+=(c2-d[o+2])*aa;}};
  // the old hair's grain under a lock, read once per pixel: its brightness against its cell's mean (so the old hair's
  // broad light and shade, a sheen band across the head, is not wound into the curls), only where the old hair is there
  // and of the hair's colour (not a shirt or skin showing through); kept in a byte (0: not read yet)
  const GR=new Uint8Array(BN),grainPx=(bx,by)=>{const i=by*BW+bx;let gq=GR[i];if(gq)return(gq-128)/80;
   const u=(bx+.5)*f-.5,v=(by+.5)*f-.5;let hs=smooth(.45,.85,bilinear(carry,AW,AH,u,v))*(1-clamp(bilinear(keep,AW,AH,u,v)*2))*smooth(1.0,1.08,bilinear(rho,AW,AH,u,v)),G=0;
   if(hs>.01){const o=i*4,r0=src[o],r1=src[o+1],r2=src[o+2],Ls=.299*r0+.587*r1+.114*r2,b0=bilinear(base[0],AW,AH,u,v),b1=bilinear(base[1],AW,AH,u,v),b2=bilinear(base[2],AW,AH,u,v),
     tl=Ls/Math.max(.299*b0+.587*b1+.114*b2,8),dc=Math.hypot(r0-b0*tl,r1-b1*tl,r2-b2*tl)/(Ls+12);hs*=(1-smooth(2,3.2,tl))*(1-smooth(.15,.3,dc));
    if(hs>.01){const mc=.299*bilinear(mean[0],AW,AH,u,v)+.587*bilinear(mean[1],AW,AH,u,v)+.114*bilinear(mean[2],AW,AH,u,v);G=(clamp(Ls/Math.max(mc,6),.3,2.6)-1)*hs;}}
   gq=Math.max(1,Math.min(255,Math.round(128+80*G)));GR[i]=gq;return(gq-128)/80;},
   grainAt=(x,y)=>{x=x<0?0:x>BW-1?BW-1:x;y=y<0?0:y>BH-1?BH-1:y;const xa=x|0,ya=y|0,xb=xa<BW-1?xa+1:xa,yb=ya<BH-1?ya+1:ya,fx=x-xa,fy=y-ya;
    return(grainPx(xa,ya)*(1-fx)+grainPx(xb,ya)*fx)*(1-fy)+(grainPx(xa,yb)*(1-fx)+grainPx(xb,yb)*fx)*fy;};
  // what the strands change is softened to the photo's own sharpness afterwards: the box as it is before them
  let drawn=0;const PRE=new Uint8ClampedArray(BN*3);for(let by=0;by<BH;by++)for(let bx=0;bx<BW;bx++){const o=at(bx,by),pi=(by*BW+bx)*3;PRE[pi]=d[o];PRE[pi+1]=d[o+1];PRE[pi+2]=d[o+2];}
  for(let layer=0;layer<4;layer++)for(let li=0;li<layers[layer].length;li++){const pts=layers[layer][li],lg=LG[layer],zl=ZL[layer]*DK;
   sd=(Math.imul((p.owner||0)+1,2654435761)^Math.imul(li*3+layer+1,374761393))>>>0||1;
   const n=pts.length,X=new Float32Array(n),Y=new Float32Array(n),S=new Float32Array(n);
   for(let i=0;i<n;i++){X[i]=(pts[i][0]+.5)*px-.5;Y[i]=(pts[i][1]+.5)*px-.5;S[i]=i?S[i-1]+Math.hypot(X[i]-X[i-1],Y[i]-Y[i-1]):0;}
   const len=S[n-1];if(len<LW*.6)continue;
   // this section: its width, the helix radius (shallow: the waves hang down) and the tube of strands round it, its
   // pitch, phase and drift, and its sub-locks (place in the tube, phase and pitch out of step: ringlets, not one ribbon)
   const RT=layer===3,Dl=(RT?1.2*RS*LW:DK)*(.65+.7*rnd()),Rl=Dl*(.12+.2*curl)*(RT?.08:1),tube=Math.max(.06*Dl,.5*Dl-1.1*Rl),P=Dl*(2.6-.8*curl)*(.82+.36*rnd()),SC=[];
   for(let c=0;c<SUB;c++){const r=tube*Math.sqrt(rnd()),a=rnd()*TAU,hc=((Math.imul(c+3,2246822519)^Math.imul(li+11,3266489917)^layer*7177)>>>0)%10007/10007;SC.push([r*Math.cos(a),r*Math.sin(a),(rnd()-.5)*SPH,(hc-.5)*2*SKD]);}
   const ph0=rnd()*TAU,drift=(rnd()-.5)*.7,df=2+2*rnd(),dp=rnd()*TAU,lseed=Math.floor(rnd()*997)+.5,am1=1.3+1.5*rnd(),ap=rnd()*TAU;
   // the line sampled every half pixel: centre, normal, weight, colour, helix radius and phase
   const M=Math.floor(len/dq)+1,CX=new Float32Array(M),CY=new Float32Array(M),NX=new Float32Array(M),NY=new Float32Array(M),WG=new Float32Array(M),B0=new Float32Array(M),B1=new Float32Array(M),B2=new Float32Array(M),PH=new Float32Array(M),AM=new Float32Array(M),KK=new Float32Array(M),CL=new Float32Array(M),TC=new Float32Array(M),EY=new Float32Array(M),RO=new Float32Array(M),KC=new Float32Array(M),VV=new Float32Array(M);
   {let seg=0,ph=ph0;for(let m=0;m<M;m++){const q=m*dq;while(seg<n-2&&S[seg+1]<q)seg++;const t=S[seg+1]>S[seg]?(q-S[seg])/(S[seg+1]-S[seg]):0,j0=Math.max(0,seg-3),j1=Math.min(n-1,seg+4);
    let tx=X[j1]-X[j0],ty=Y[j1]-Y[j0];const tl=Math.hypot(tx,ty)||1;tx/=tl;ty/=tl;NX[m]=-ty;NY[m]=tx;CX[m]=X[seg]+(X[seg+1]-X[seg])*t;CY[m]=Y[seg]+(Y[seg+1]-Y[seg])*t;
    const u=(CX[m]+.5)*f-.5,v=(CY[m]+.5)*f-.5;WG[m]=bilinear(wgt,AW,AH,u,v);VV[m]=bilinear(VL,AW,AH,u,v);B0[m]=bilinear(HC[0],AW,AH,u,v);B1[m]=bilinear(HC[1],AW,AH,u,v);B2[m]=bilinear(HC[2],AW,AH,u,v);TC[m]=bilinear(tcm,AW,AH,u,v);EY[m]=bilinear(ey,AW,AH,u,v);if(RT)WG[m]*=1-smooth(.16,.3,TC[m]);if(part)WG[m]*=1-.9*bilinear(part,AW,AH,u,v);
    const k=TAU/P*(1+drift*Math.sin(q/(df*P)+dp));ph+=k*dq;PH[m]=ph;KK[m]=k;
    // small at the roots, full a turn down and lying flat on the top of the head; each turn a little wider or narrower
    AM[m]=Rl*(.2+.8*smooth(0,P,q))*Math.min(.3+.7*smooth(.04,.3,TC[m]),.4+(1-.4)*smooth(-1,-.2,EY[m]))*(1+.2*Math.sin(q/(am1*P)+ap))*(1+TURN*vnoise(ph/TAU*1.3+ap*7,lseed));
    CL[m]=1+CLUMP*vnoise(CX[m]/(2.6*LW)+3.7,CY[m]/(2.6*LW)+1.3);RO[m]=smooth(-.9,-.35,EY[m]);}}
   // how fast the lock bends (over half a tube): on a tight bend the strands far out on it would scatter into dashes
   // where the side is stretched out: the lock's line moves out with it, its turns widen only by the root of the
   // stretch (they stay round instead of flat loops flung sideways)
   const F0=new Float32Array(M),KX=new Float32Array(M);for(let m=0;m<M;m++){F0[m]=fwdX(CX[m],CY[m]);KX[m]=Math.sqrt(Math.max(1,fwdX(CX[m]+1,CY[m])-F0[m]));}
   const kwn=Math.max(2,Math.round(.5*tube/dq));for(let m=0;m<M;m++){const a=Math.max(0,m-kwn),b=Math.min(M-1,m+kwn);KC[m]=b>a?(NX[a]*NY[b]-NY[a]*NX[b])/((b-a)*dq):0;}
   // more strands where the lock is stretched wider
   const mid=Math.floor(M/2),kl=Math.max(1,(fwdX(CX[mid]+1,CY[mid])-fwdX(CX[mid],CY[mid]))),ns=Math.max(5,Math.round(2*tube/(sw*.55)*DENS*NS[layer]*Math.min(2,kl)));
   // a strand is worked out every qs along the lock and filled in between
   const qs=Math.max(.7,1.5*sw);
   for(let j=0;j<ns;j++){
    // a strand's place in its sub-lock (across and in depth), its phase, radius and light, where it starts and ends;
    // its own seed (for its wander and its sheen), how strongly it catches the light, a few fine frizzy ones
    const sc=SC[Math.floor(rnd()*SUB)],rr=.35*tube*Math.sqrt(rnd()),pf=rnd()*TAU,o=rr*Math.cos(pf)+sc[0],zr=rr*Math.sin(pf)+sc[1],dph=(rnd()-.5)*.3+sc[2],ra=.92+.16*rnd(),
     g=(.92+.16*rnd())*lg,q0=rnd()*P*.4,q1=len-rnd()*P*.7,jw=rnd()*TAU,jf=.3+.4*rnd(),hj=((Math.imul(j+1,2654435761)^Math.imul(li+7,40503)^layer*977)>>>0)%100003,ws=hj%9973+.5,
     sj=.4+((hj*7919%1000)/1000)**2,fz=(hj*104729%1000)/1000<FRZ;
    let pq=-9,qx=0,qy=0,qz=0,q0c=0,q1c=0,q2c=0;
    for(let q=q0;q<q1;q+=qs){const m=Math.min(M-1,Math.round(q/dq)),w=WG[m];if(w<.01)continue;
     // the strand wanders slowly off its sub-lock (phase, radius, place; a frizzy one quickly), its light and its sheen
     // come and go along it (no strand one flat colour from root to tip, no sheen the same on every turn)
     const n1=vnoise(q/(1.2*P)+ws,ws*.37),n2=vnoise(q/(.72*P)+ws*1.3,ws*.71),n3=fz?vnoise(q/(4.3*sw)+ws*.11,ws*1.9):0,nb=vnoise(q/(.5*P)+ws*.23,ws*1.13),ns2=vnoise(q/(.35*P)+ws*.53,ws*2.1);
     const ph=PH[m]*(1+sc[3])+dph+WPH*n1,sn=Math.sin(ph),cs=Math.cos(ph),am=AM[m]*ra*(1+WRA*n2),k=KK[m],off=o+WOF*tube*n2+am*sn+.5*sw*Math.sin(q*jf/sw*.1+jw)+.35*tube*n3;
     const y=CY[m]+NY[m]*off,xo=CX[m]+NX[m]*off,x=F0[m]+(xo-CX[m])*KX[m],zz=am*cs+zr,rw=RO[m]>.999?1:RO[m]+(1-RO[m])*smooth(.25,.6,bilinear(room,AW,AH,(xo+.5)*f-.5,(y+.5)*f-.5));if(rw<.01)continue;
     const sk=1-off*KC[m];if(sk<.6||sk>1.5)continue;
     // 3D direction along the helix: down the lock, swinging across, in and out
     const tx=NY[m],ty=-NX[m],ax=am*k*cs,azz=-am*k*sn,t3x=tx+NX[m]*ax,t3y=ty+NY[m]*ax,l3=Math.hypot(t3x,t3y,azz);
     const tH=(t3x*Hx+t3y*Hy+azz*Hz)/l3,tL=(t3x*Lx+t3y*Ly+azz*Lz)/l3,dif=Math.sqrt(Math.max(0,1-tL*tL)),spec=Math.pow(Math.max(0,1-tH*tH),SPP);
     const dep=clamp(.5+.5*zz/(am+tube+.01)),sh=g*(1+.15*nb)*(.35+.65*dep)*(.55+.45*dif)*GAIN*CL[m],b0=B0[m],b1=B1[m],b2=B2[m],Lm=.299*b0+.587*b1+.114*b2,
      add=Math.max(0,sj*(1+.5*ns2))*spec*dep*SPK*(10+.5*Lm)*(1-clamp(Lm/255)*.6),iL=1/Math.max(Lm,8);
     let c0=b0*sh,c1=b1*sh,c2=b2*sh,ad=add;
     // the lock's own hair: the old hair's strands under the lock's line give each strand its grain
     {const G=grainAt(CX[m]+NX[m]*o,CY[m]+NY[m]*o);c0*=1+G;c1*=1+G;c2*=1+G;ad=add*Math.max(0,1+1.5*G);}
     // the sheen mostly the hair's own colour, a little white
     const vl=VV[m]*.65,tv=1-vl,C0=(c0+ad*(.6*b0*iL+.4))*tv+vl*LA[0],C1=(c1+ad*(.6*b1*iL+.4))*tv+vl*LA[1],C2=(c2+ad*(.6*b2*iL+.4))*tv+vl*LA[2],A=alpha*w*rw*(fz?.5:1),Z=zz+zl;
     // drawn as one unbroken line, filled in between its points (no dotted strands where the helix swings fast)
     if(q-pq<1.5*qs){const dl=Math.hypot(x-qx,y-qy),nn=Math.max(1,Math.ceil(dl/.75)),as=nn===1?A:1-Math.pow(1-Math.min(A,.999),dl/nn/.7);
      for(let t=1;t<=nn;t++){const r=t/nn,ir=1-r;splat(qx*ir+x*r,qy*ir+y*r,qz*ir+Z*r,q0c*ir+C0*r,q1c*ir+C1*r,q2c*ir+C2*r,as);}}
     else splat(x,y,Z,C0,C1,C2,A);
     pq=q;qx=x;qy=y;qz=Z;q0c=C0;q1c=C1;q2c=C2;drawn++;}}}
  // the new strands softened to the photo's own sharpness: only what the strands changed is blurred (across into a
  // ring of rows, then down; a row is written once no later row reads it), the rest of the photo stays as it is
  {const sg=SOFT*sw,r=Math.max(1,Math.ceil(2*sg)),kw=new Float32Array(2*r+1);let ks=0;for(let i=-r;i<=r;i++){kw[i+r]=Math.exp(-i*i/(2*sg*sg));ks+=kw[i+r];}for(let i=0;i<=2*r;i++)kw[i]/=ks;
   const R=2*r+1,ring=new Float32Array(R*BW*3),out=new Float32Array(BW*3),hold=new Float32Array((r+1)*BW*3);
   const rowH=y=>{const b=(y%R)*BW*3;for(let x=0;x<BW;x++){let a0=0,a1=0,a2=0;for(let i=-r;i<=r;i++){const xx=x+i<0?0:x+i>BW-1?BW-1:x+i,o=at(xx,y),pi=(y*BW+xx)*3,k=kw[i+r];a0+=k*(d[o]-PRE[pi]);a1+=k*(d[o+1]-PRE[pi+1]);a2+=k*(d[o+2]-PRE[pi+2]);}ring[b+x*3]=a0;ring[b+x*3+1]=a1;ring[b+x*3+2]=a2;}};
   const put=yw=>{const hb=(yw%(r+1))*BW*3;for(let x=0;x<BW;x++){const o=at(x,yw),pi=(yw*BW+x)*3;d[o]=PRE[pi]+hold[hb+x*3];d[o+1]=PRE[pi+1]+hold[hb+x*3+1];d[o+2]=PRE[pi+2]+hold[hb+x*3+2];}};
   for(let y=0;y<Math.min(BH,r);y++)rowH(y);
   for(let y=0;y<BH;y++){if(y+r<BH)rowH(y+r);
    for(let x=0;x<BW;x++){let a0=0,a1=0,a2=0;for(let i=-r;i<=r;i++){const yy=y+i<0?0:y+i>BH-1?BH-1:y+i,b=(yy%R)*BW*3+x*3,k=kw[i+r];a0+=k*ring[b];a1+=k*ring[b+1];a2+=k*ring[b+2];}out[x*3]=a0;out[x*3+1]=a1;out[x*3+2]=a2;}
    hold.set(out,(y%(r+1))*BW*3);if(y-r>=0)put(y-r);}
   for(let yw=Math.max(0,BH-r);yw<BH;yw++)put(yw);}
  return drawn>0;}
 function render(d,W,H,src,x0,y0,BW,BH,an,p){
  const{f,AW,AH,N,fh,D,Dend,dx,dy,qx,qy,ox,oy,coh,mine,rho,ease,carry,mvx,mvy,col}=an;
  const curl=clamp(Number(p.curl)||0,-1,1),size=clamp(Number(p.size??.5)||0),from=clamp(Number(p.from)||0,0,.95),to=Math.max(from+.05,clamp(Number(p.to??1)));
  if(curl>0&&p.kind==='hippy')return hippy(d,W,H,src,x0,y0,BW,BH,an,p,curl,size,from,to);
  const lam=(.45+.9*size)*fh,wgt=new Float32Array(N),tt=new Float32Array(N),ddx=new Float32Array(N),ddy=new Float32Array(N),gain=new Float32Array(N),shine=new Float32Array(N);
  // light on a bend: a narrow sheen where the lock turns to the light, a broader shade where it turns away
  const lightOf=(k,phase,amt)=>{const c=Math.cos(phase+.6);gain[k]=amt*(.08*c-.2*(c<0?(-c)**1.5:0)-.07);shine[k]=amt*(c>0?c*c*c:0);};
  for(let k=0;k<N;k++){const t=clamp(D[k]/Dend,0,1.2);tt[k]=t;
   wgt[k]=smooth(from-.06,from+.1,t)*(1-smooth(to-.08,to+.06,t))*(curl<0?smooth(.98,1.15,rho[k]):smooth(1.05,1.45,rho[k]))*(1-clamp((curl<0?an.easeS:ease)[k]*1.3));}
  let sleek=0;
  if(curl>0&&p.kind==='lon'){
   // lock curls ("Xoăn lọn"): the hair is parted into locks that follow its own flow (a coordinate across the flow
   // set around the crown and carried down each lock along the flow), each lock bends in S-curls of its own phase
   // so neighbouring locks part and overlap like set curls, with a shadow where they part; the curls start soft
   // and grow and tighten towards the ends, and the hair's own waves are drawn out with them (the curls go the
   // way the hair already bends)
   const{order}=drift(an),wav=drift(an).w,{across,has}=acrossOf(an),lamL=(.42+.8*size)*fh,LW=(.32+.25*size)*fh;
   // each lock's phase: a random walk from lock to lock (neighbours differ by a half to a whole turn)
   let lo=Infinity,hi=-Infinity;for(const k of order){if(across[k]<lo)lo=across[k];if(across[k]>hi)hi=across[k];}
   const n0=Math.floor(lo/LW)-2,nn=Math.max(1,Math.ceil(hi/LW)-n0+3),psi=new Float32Array(nn);let seed=(2654435761*((p.owner||0)+7))>>>0;const rnd=()=>{seed=Math.imul(seed^seed>>>15,2246822519)+374761393>>>0;seed^=seed<<13;seed>>>=0;return(seed%10000)/10000;};
   for(let i=1;i<nn;i++)psi[i]=psi[i-1]+(rnd()<.5?-1:1)*Math.PI*(.12+.18*rnd());
   const A=.13*lamL*curl,cap=.04*fh;
   for(let k=0;k<N;k++){if(wgt[k]<1e-3||!has[k])continue;const x=across[k]/LW-.5-n0,i=clamp(Math.floor(x),0,nn-2),fr=x-i,sl=smooth(.15,.85,fr),ps=psi[i]+(psi[i+1]-psi[i])*sl,edge=4*sl*(1-sl);
    const t=tt[k],grow=smooth(from+.05,from+.55,t),base=2*Math.PI*D[k]/lamL*(1+.2*t),phase=base+ps,sn=Math.sin(phase);
    const a=A*wgt[k]*(.15+.85*grow),own=clamp(wav[k],-cap,cap)*.6*curl*wgt[k],ox2=-dy[k]*a*sn-qy[k]*own,oy2=dx[k]*a*sn+qx[k]*own;
    ddx[k]=ox2;ddy[k]=oy2;const part=Math.abs(Math.sin(base+psi[i])-Math.sin(base+psi[i+1]))*.5;
    lightOf(k,phase,curl*wgt[k]*(.3+.7*grow));gain[k]-=.18*curl*wgt[k]*edge*part*grow;}
   {const r=Math.max(1,Math.round(.03*fh)),wt=new Float32Array(N);for(let k=0;k<N;k++)wt[k]=Math.max(wgt[k],1e-3);const a=nblur(ddx,wt,AW,AH,r).v,b=nblur(ddy,wt,AW,AH,r).v,g=nblur(gain,wt,AW,AH,r).v,h=nblur(shine,wt,AW,AH,Math.max(1,r>>1)).v;
    for(let k=0;k<N;k++)if(wgt[k]>=1e-3){ddx[k]=a[k];ddy[k]=b[k];gain[k]=g[k];shine[k]=h[k];}}
  }else if(curl>0){
   // waves: locks bend together across the flow, a little more towards the tips, with a slow phase drift
   const A=.14*lam*curl,ph=noise(AW,AH,Math.max(2,.55*lam),1234+(p.owner||0)*77);
   for(let k=0;k<N;k++){if(wgt[k]<1e-3)continue;const phase=2*Math.PI*D[k]/lam+1.3*ph[k],a=A*wgt[k]*(.55+.45*clamp(tt[k])),s=Math.sin(phase);
    ddx[k]=-dy[k]*a*s;ddy[k]=dx[k]*a*s;lightOf(k,phase,curl*wgt[k]*(.55+.45*clamp(tt[k])));}
  }else{
   // straightening: the slope of the strands across a smooth flow, integrated from the roots down, is each
   // strand's drift; its waviness (the drift minus its slow trend) is taken out
   const s=-curl,wav=drift(an).w,cap=.06*fh;
   for(let k=0;k<N;k++){if(wgt[k]<1e-3)continue;const a=-clamp(wav[k],-cap,cap)*s*wgt[k];ddx[k]=-qy[k]*a;ddy[k]=qx[k]*a;}
   sleek=s;
  }
  // carry the shift just outside the hair so the outline follows it
  {const r=Math.max(1,Math.round(.16*lam*Math.abs(curl)+1)),wt=new Float32Array(N);for(let k=0;k<N;k++)wt[k]=Math.max(carry[k],1e-3);
   const a=nblur(ddx,wt,AW,AH,r),b=nblur(ddy,wt,AW,AH,r);for(let k=0;k<N;k++){const c=carry[k],o=(1-c)*clamp(a.w[k]*3);ddx[k]=ddx[k]*c+a.v[k]*o;ddy[k]=ddy[k]*c+b.v[k]*o;}}
  const sample=(x,y,c)=>{x=x<0?0:x>BW-1?BW-1:x;y=y<0?0:y>BH-1?BH-1:y;const xa=x|0,ya=y|0,xb=xa<BW-1?xa+1:xa,yb=ya<BH-1?ya+1:ya,fx=x-xa,fy=y-ya;
   return(src[(ya*BW+xa)*4+c]*(1-fx)+src[(ya*BW+xb)*4+c]*fx)*(1-fy)+(src[(yb*BW+xa)*4+c]*(1-fx)+src[(yb*BW+xb)*4+c]*fx)*fy;};
  const keep=sleek>0?an.solid:an.front;
  // per pixel: the shifted hair (layer), its coverage, and what shows behind it
  const px={a:0,r:0,g:1,wl:0,sx:0,sy:0,mx:0,my:0,ok:0};
  const at=(bx,by)=>{const u=(bx+.5)*f-.5,v=(by+.5)*f-.5,sx=bilinear(ddx,AW,AH,u,v)/f,sy=bilinear(ddy,AW,AH,u,v)/f,wl=sleek>0?bilinear(wgt,AW,AH,u,v)*sleek:0;
   if(Math.abs(sx)+Math.abs(sy)<.05&&wl<.01)return false;
   const fp=bilinear(keep,AW,AH,u,v),h0=bilinear(carry,AW,AH,u,v)*(1-fp),a=bilinear(carry,AW,AH,u-sx*f,v-sy*f)*(1-fp);if(a<.002&&h0<.002)return false;
   px.a=a;px.wl=wl;px.sx=sx;px.sy=sy;px.r=clamp((h0-a)/Math.max(h0,.05));px.g=sleek>0?1:1+bilinear(gain,AW,AH,u-sx*f,v-sy*f);
   // the mirrored spot, a little further out when it still falls in hair (where two edges meet)
   if(px.r>.002){const mx=bilinear(mvx,AW,AH,u,v),my=bilinear(mvy,AW,AH,u,v);for(const s of[1,1.6,2.4]){const ok=1-smooth(.15,.4,bilinear(carry,AW,AH,u+mx*s,v+my*s));if(ok>.5||s>2){px.mx=mx*s/f;px.my=my*s/f;px.ok=ok;break;}}}return true;};
  const behind=(bx,by,c,i)=>{let B=src[i+c];if(px.r>.002){const u=(bx+.5)*f-.5,v=(by+.5)*f-.5,fill=px.ok*sample(bx+px.mx,by+px.my,c)+(1-px.ok)*bilinear(col[c],AW,AH,u,v);B+=(fill-B)*px.r;}return B;};
  let changed=false;
  if(!sleek){
   // curls: the hair is first combed along its own flow (blotches in a soft photo would otherwise swirl into
   // marble-like veins) and fine strands are drawn in along the locks, then the combed hair is bent, shaded and lit
   const hb=combed(src,BW,BH,an,wgt,curl),hs=(x,y,c)=>{x=x<0?0:x>BW-1?BW-1:x;y=y<0?0:y>BH-1?BH-1:y;const xa=x|0,ya=y|0,xb=xa<BW-1?xa+1:xa,yb=ya<BH-1?ya+1:ya,fx=x-xa,fy=y-ya;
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
  const dr=Math.max(1,Math.round(.0025*fh/f)),L1=new Float32Array(BN);for(let bi=0;bi<BN;bi++)L1[bi]=.299*Lw[bi*3]+.587*Lw[bi*3+1]+.114*Lw[bi*3+2];
  const low=boxBlur(L1,BW,BH,dr),hp=new Int16Array(BN);for(let bi=0;bi<BN;bi++)hp[bi]=Math.round((L1[bi]-low[bi])*8);
  const base=Math.max(.7,.0042*fh/f),hs=Math.max(1,.004*fh/f),acc=[0,0,0,0];
  const gather=(cb,gb,x,y,tw)=>{x=x<0?0:x>BW-1?BW-1:x;y=y<0?0:y>BH-1?BH-1:y;const xa=x|0,ya=y|0,xb=xa<BW-1?xa+1:xa,yb=ya<BH-1?ya+1:ya,fx=x-xa,fy=y-ya;
   const i00=ya*BW+xa,i10=ya*BW+xb,i01=yb*BW+xa,i11=yb*BW+xb,w00=(1-fx)*(1-fy)*Al[i00],w10=fx*(1-fy)*Al[i10],w01=(1-fx)*fy*Al[i01],w11=fx*fy*Al[i11],sw=w00+w10+w01+w11;
   if(sw<=0)return 0;const k=tw/255;for(let c=0;c<3;c++)acc[c]+=k*(cb[i00*3+c]*w00+cb[i10*3+c]*w10+cb[i01*3+c]*w01+cb[i11*3+c]*w11);acc[3]+=k*(gb[i00]*w00+gb[i10]*w10+gb[i01]*w01+gb[i11]*w11);return sw*k;};
  const pass=(cb,gb,step,taps)=>{const co=new Uint8ClampedArray(cb),go=new Int16Array(gb);
   for(let by=0;by<BH;by++){const v=(by+.5)*f-.5;for(let bx=0;bx<BW;bx++){const bi=by*BW+bx;if(Wl[bi]<3||Al[bi]<3)continue;
    const u=(bx+.5)*f-.5,Sx=bilinear(qx,AW,AH,u,v),Sy=bilinear(qy,AW,AH,u,v),st=step*Wl[bi]/255;let sw=0;acc[0]=acc[1]=acc[2]=acc[3]=0;
    for(let j=-taps;j<=taps;j++)sw+=gather(cb,gb,bx+Sx*st*j,by+Sy*st*j,1-Math.abs(j)/(taps+1));
    if(sw>1e-4){for(let c=0;c<3;c++)co[bi*3+c]=acc[c]/sw;go[bi]=Math.round(acc[3]/sw);}}}
   return[co,go];};
  const[c1,g1]=pass(Lw,hp,base,TAPS1),[c2,g2]=pass(c1,g1,base*6,TAPS2),ta=[0,0,0],tb=[0,0,0];
  // put back only the fine texture the smoothing took away: per analysis cell, the grain gain k that brings the
  // smoothed hair's fine-detail energy back to the source's, and a sharpening that fades where nothing was lost
  // (hair that is already straight keeps its look instead of getting the grain twice)
  const kc=new Float32Array(N),sc=new Float32Array(N);
  {for(let bi=0;bi<BN;bi++)L1[bi]=.299*c2[bi*3]+.587*c2[bi*3+1]+.114*c2[bi*3+2];const lc=boxBlur(L1,BW,BH,dr),E=[0,1,2,3].map(()=>new Float32Array(N));
   for(let by=0;by<BH;by++){const ay=Math.min(AH-1,((by+.5)*f)|0);for(let bx=0;bx<BW;bx++){const bi=by*BW+bx;if(Wl[bi]<3||Al[bi]<3)continue;const k=ay*AW+Math.min(AW-1,((bx+.5)*f)|0),h=hp[bi]/8,h2=L1[bi]-lc[bi],g=g2[bi]/8;
    E[0][k]+=h*h;E[1][k]+=h2*h2;E[2][k]+=g*g;E[3][k]+=h2*g;}}
   const[e0,ec,eg,ecg]=E.map(e=>blur2(e,AW,AH,1));
   for(let k=0;k<N;k++){const lost=e0[k]-ec[k];if(!(lost>0)||!(eg[k]>1e-6))continue;sc[k]=SHARP*clamp(lost/e0[k]);kc[k]=clamp((Math.sqrt(ecg[k]*ecg[k]+eg[k]*lost)-ecg[k])/eg[k],0,GRAIN);}}
  let kg=0;
  const smp=(x,y,out)=>{acc[0]=acc[1]=acc[2]=acc[3]=0;const w=gather(c2,g2,x,y,1);if(w>0)for(let c=0;c<3;c++)out[c]=(acc[c]+kg*acc[3]/8)/w;return w;};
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
  const curl=clamp(Number(person.curl)||0,-1,1),g=person.g;if(Math.abs(curl)<.001||!g||!(g.w>0)||!(g.h>0))return false;
  const owner=person.owner||0,ax=.5*g.w*W,ay=.5*g.h*H;if(ax<4||ay<4)return false;
  const box=hairBox(W,H,m,g,owner,person.kind==='hippy'&&curl>0);if(!box)return false;const{x0,y0,x1,y1}=box,BW=x1-x0+1,BH=y1-y0+1;if(BW<4||BH<4)return false;
  const src=new Uint8ClampedArray(BW*BH*4);for(let y=0;y<BH;y++)src.set(d.subarray(((y+y0)*W+x0)*4,((y+y0)*W+x1+1)*4),y*BW*4);
  const key=[mapId(m),hash(m.hair,1,4096),W,H,x0,y0,x1,y1,g.cx,g.cy,g.w,g.h,owner,hash(src,4,4096)].join();
  let found=cache.find(e=>e.key===key);
  if(!found){found={key,value:analyse(src,BW,BH,x0,y0,W,H,m,g,owner)};cache.unshift(found);cache.length=Math.min(cache.length,4);}
  if(!found.value)return false;
  return render(d,W,H,src,x0,y0,BW,BH,found.value,{...person,curl});
 }
 function apply(data,W,H,maps,people){
  if(!maps?.hair||!maps.width||!maps.height||!Array.isArray(people))return false;let changed=false;
  for(const person of people)if(style(data,W,H,maps,person))changed=true;
  return changed;
 }
 return{apply,_analyse:analyse,_hairBox:hairBox};
});
