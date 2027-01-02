/* v258: the hair dye that keeps the photo's own light. It replaces RayHair for every dye chosen from this version on
   (a photo dyed earlier keeps RayHair, so it opens looking as it was saved).
   - It runs after Kiểu tóc (maps with the hair where it lies then), so the colour follows the light on the new locks.
   - The scalp stays skin: the bare line of the parting is followed from the forehead up to the crown, and between the
     thin hair at the hairline the skin showing through is told from the strands by its brightness. Both keep only a trace
     of the dye (KEEP), fading in softly.
   - Hair the AI left out gets a light coat: the glow of backlit hair and single strands flying over the background (found
     against a local mean of the background), and dark gaps closed in by hair on every side.
   - Things the AI took for hair low down (a bright stud, a grey jacket between the strands) are told by their colour.
   - Light and dark: hair is dyed around its own local brightness. The colour is reached at the hair's middle tone, half of
     the large differences are evened out (a hazy crown does not turn into a pale cap), folds stay deep but tinted, the
     sheen goes paler, and dark hair is not lifted all the way to a pastel.
   - Roots and lengths: the hue is replaced more fully than the brightness, so grey roots and orange ends meet.
   apply(data,W,H,maps,settings,people) edits RGBA in place. settings: one {hair 0-1, hairColor, shade} per person (one for the
   whole photo without maps.hairOwners); people: [{g:{cx,cy,w,h}}] in the same order, or [] when no face is known.
   quick: a draft at half the maps' size, for the picture under a moving slider. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayHairTone=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const UP=.4,DOWN=.12,FINE=1.08,KEEP=.14,HOLD=.3,BAND=.6,GAP=.85,E0=.0016,NL=2048;
 const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const linear=new Float64Array(256),srgb=new Uint8ClampedArray(16385);
 for(let i=0;i<256;i++){const x=i/255;linear[i]=x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}
 for(let i=0;i<srgb.length;i++){const x=i/(srgb.length-1);srgb[i]=(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)*255;}
 const lumOf=(r,g,b)=>r*.2126+g*.7152+b*.0722;
 // log2 of a linear brightness (with a small floor, so the grain of near-black hair does not count as light and shade)
 const LOG=new Float32Array(4097);for(let i=0;i<=4096;i++)LOG[i]=Math.log2(i/4096+E0);
 const logOf=l=>{const p=l*4096,i=p>=4095?4095:p|0;return LOG[i]+(LOG[i+1]-LOG[i])*(p-i);};
 function colour(hex){const m=/^#([0-9a-f]{6})$/i.exec(hex||'');const c=m?[0,2,4].map(i=>linear[parseInt(m[1].slice(i,i+2),16)]):[linear[121],linear[68],linear[55]];let l=lumOf(...c);if(l<.0001){c.fill(.0001);l=.0001;}return{l,tint:c.map(v=>v/l)};}
 // (the downward pass goes row by row, a running sum for every column: many times faster than column by column)
 function boxBlur(a,w,h,r){const o=new Float32Array(w*h);if(r<1){o.set(a);return o;}const n=1/(2*r+1),t=new Float32Array(w*h),S=new Float64Array(w);
  for(let y=0;y<h;y++){const row=y*w;let s=0;for(let x=-r;x<=r;x++)s+=a[row+(x<0?0:x>w-1?w-1:x)];for(let x=0;x<w;x++){t[row+x]=s*n;const p=x+r+1,q=x-r;s+=a[row+(p>w-1?w-1:p)]-a[row+(q<0?0:q)];}}
  for(let y=-r;y<=r;y++){const row=(y<0?0:y>h-1?h-1:y)*w;for(let x=0;x<w;x++)S[x]+=t[row+x];}
  for(let y=0;y<h;y++){const row=y*w,p=(y+r+1>h-1?h-1:y+r+1)*w,q=(y-r<0?0:y-r)*w;for(let x=0;x<w;x++){o[row+x]=S[x]*n;S[x]+=t[p+x]-t[q+x];}}return o;}
 const blur2=(a,w,h,r)=>boxBlur(boxBlur(a,w,h,r),w,h,r);
 function mean(a,wt,w,h,r){const n=w*h,q=new Float32Array(n);for(let k=0;k<n;k++)q[k]=a[k]*wt[k];const s=blur2(q,w,h,r),c=blur2(wt,w,h,r),o=new Float32Array(n);for(let k=0;k<n;k++)o[k]=c[k]>1e-5?s[k]/c[k]:0;return{v:o,w:c};}
 // distance in cells to the cells where on is set (two sweeps, 8 neighbours)
 function distance(on,w,h){const d=new Float32Array(w*h).fill(1e6),S=Math.SQRT2;for(let k=0;k<w*h;k++)if(on[k])d[k]=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x;let q=d[k];if(x>0)q=Math.min(q,d[k-1]+1);if(y>0){q=Math.min(q,d[k-w]+1);if(x>0)q=Math.min(q,d[k-w-1]+S);if(x<w-1)q=Math.min(q,d[k-w+1]+S);}d[k]=q;}
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const k=y*w+x;let q=d[k];if(x<w-1)q=Math.min(q,d[k+1]+1);if(y<h-1){q=Math.min(q,d[k+w]+1);if(x<w-1)q=Math.min(q,d[k+w+1]+S);if(x>0)q=Math.min(q,d[k+w-1]+S);}d[k]=q;}return d;}
 // the photo's mean colour (linear) in each cell of the AI map
 function cells(d,W,H,MW,MH){const N=MW*MH,c=[new Float32Array(N),new Float32Array(N),new Float32Array(N)];
  if(W>=MW&&H>=MH){const n=new Uint32Array(N),X=new Int32Array(W);for(let x=0;x<W;x++)X[x]=Math.min(MW-1,Math.floor((x+.5)*MW/W));
   for(let y=0,i=0;y<H;y++){const o=Math.min(MH-1,Math.floor((y+.5)*MH/H))*MW;for(let x=0;x<W;x++,i+=4){const k=o+X[x];n[k]++;c[0][k]+=linear[d[i]];c[1][k]+=linear[d[i+1]];c[2][k]+=linear[d[i+2]];}}
   for(let k=0;k<N;k++)for(let j=0;j<3;j++)c[j][k]/=n[k]||1;
  }else for(let v=0;v<MH;v++)for(let u=0;u<MW;u++){const i=(Math.min(H-1,Math.floor((v+.5)*H/MH))*W+Math.min(W-1,Math.floor((u+.5)*W/MW)))*4,k=v*MW+u;for(let j=0;j<3;j++)c[j][k]=linear[d[i+j]];}
  return c;}
 // the bare line of the parting: from the edge of the forehead up to the crown, the path that stays brighter than the hair
 // on both sides of it. Returns its cells with how much brighter they are, or null when there is none
 function parting(l,hair,skin,W,H,g){
  const fw=g.w*W,fh=g.h*H,cx=g.cx*W,cy=g.cy*H,top=new Int32Array(W).fill(-1),need=Math.max(3,Math.round(.06*fh)),deep=Math.round(.08*fh);let peak=1e9;
  for(let u=Math.max(0,Math.round(cx-.4*fw));u<=Math.min(W-1,cx+.4*fw);u++){let run=0;for(let v=Math.max(0,Math.round(cy-1.3*fh));v<cy;v++){if(skin[v*W+u]<.5){run=0;continue;}if(++run<need)continue;const t=v-run+1;if(t<cy-.12*fh&&hair[Math.max(0,t-deep)*W+u]>=.5){top[u]=t;if(t<peak)peak=t;}break;}}
  if(peak>1e8)return null;let low=0;for(let u=0;u<W;u++){if(top[u]>peak+.22*fh)top[u]=-1;if(top[u]>low)low=top[u];}
  const v0=Math.max(1,Math.round(cy-1.35*fh)),S=new Float32Array(W*H).fill(-1e9),P=new Int32Array(W*H).fill(-1),R=new Float32Array(W*H);
  const row=(v,a,b)=>{let s=0,n=0;a=Math.max(0,Math.round(a));b=Math.min(W-1,Math.round(b));for(let u=a;u<=b;u++)if(hair[v*W+u]>.4){s+=l[v*W+u];n++;}return n?s/n:-1;};
  let best=-1,bs=0;const uA=Math.max(2,Math.round(cx-.8*fw)),uB=Math.min(W-3,Math.round(cx+.8*fw));
  for(let v=low;v>=v0;v--)for(let u=uA;u<=uB;u++){const i=v*W+u;if(hair[i]<.4&&skin[i]<.4)continue;
   let s=top[u]>=0&&Math.abs(v-top[u])<=1?0:-1e9,p=-1;if(v<low)for(let q=-1;q<=1;q++){const z=S[i+W+q]-(q?.06:0);if(z>s){s=z;p=i+W+q;}}if(s<-1e8)continue;
   const m=row(v,u-.006*fw,u+.006*fw),a=row(v,u-.07*fw,u-.028*fw),b=row(v,u+.028*fw,u+.07*fw);if(m<0||a<0||b<0)continue;R[i]=clamp(Math.log2((m+E0)/(Math.max(a,b)+E0)),-.7,1.7);
   S[i]=s+R[i]-.045;P[i]=p;if(S[i]>bs){bs=S[i];best=i;}}
  const raw=[];for(let i=best;i>=0;i=P[i])raw.push([i,R[i]]);
  // long enough to be a parting, and clearly brighter nearly all along (a stray light strand is so only here and there)
  const n=raw.length;if(n<.12*fh||raw.filter(q=>q[1]>.28).length<.72*n)return null;
  return raw.map(([i],j)=>{let s=0,c=0;for(let q=Math.max(0,j-5);q<=Math.min(n-1,j+5);q++){s+=raw[q][1];c++;}return[i,s/c];});}
 // v268 (shade): the dark places without the hair's colour, one connected place at a time. Cloth is a place the AI was of
 // two minds about (a coat showing between the ends); where it was sure of hair all over, it is the hair's own shade
 // (under the chin, inside a bend, the far side of a lock), and that is dyed with the rest.
 function shaded(a,own,W,H){const seen=new Uint8Array(W*H),st=[],part=[];
  for(let s=0;s<a.length;s++){if(!(a[s]>.05)||seen[s])continue;st.length=part.length=0;st.push(s);seen[s]=1;let q=0,n=0;
   while(st.length){const k=st.pop(),u=k%W;part.push(k);q+=own[k]*a[k];n+=a[k];if(u>0&&!seen[k-1]&&a[k-1]>.05){seen[k-1]=1;st.push(k-1);}if(u<W-1&&!seen[k+1]&&a[k+1]>.05){seen[k+1]=1;st.push(k+1);}
    if(k>=W&&!seen[k-W]&&a[k-W]>.05){seen[k-W]=1;st.push(k-W);}if(k+W<a.length&&!seen[k+W]&&a[k+W]>.05){seen[k+W]=1;st.push(k+W);}}
   const keep=1-smooth(.74,.84,q/n);if(keep<1)for(const k of part)a[k]*=keep;}}
 // everything about one person's hair that does not depend on the colour chosen: maps on the AI grid
 function analyse(c,l,W,H,m,own,skin,g,shade){
  const N=W*H,fg=m.foreground;let n=0;for(let k=0;k<N;k++)n+=own[k];
  const fh=g?g.h*H:Math.sqrt(n)*.62,R=x=>Math.max(1,Math.round(x*fh)),base=new Float32Array(N),wt=new Float32Array(N);
  for(let k=0;k<N;k++){base[k]=own[k]*(1-skin[k]);wt[k]=base[k]*base[k];}
  const lg=new Float32Array(N);for(let k=0;k<N;k++)lg[k]=Math.log2(l[k]+E0);
  let q0=0;const all=new Float32Array(N);for(let k=0;k<N;k++)if(wt[k]>.3)all[q0++]=lg[k];if(q0<8)return null;const order=all.subarray(0,q0).sort();const at=q=>order[Math.min(order.length-1,Math.floor(q*order.length))],mid=at(.5);
  const near=mean(lg,wt,W,H,R(.05)),wide=mean(lg,wt,W,H,R(.2)),Lo=new Float32Array(N);
  for(let k=0;k<N;k++){const a=smooth(0,.03,near.w[k]),b=smooth(0,.02,wide.w[k]);Lo[k]=(near.v[k]*a+(wide.v[k]*b+mid*(1-b))*(1-a));}
  // 1) scalp: how far the place is one where it shows (zone), and the brightness between hair and scalp there
  const zone=new Float32Array(N),hairL=new Float32Array(N).fill(mid),scalpL=new Float32Array(N).fill(mid+1);let line=null,bare=null;
  if(g){
   const cx=g.cx*W,cy=g.cy*H,fw=g.w*W,brow=new Uint8Array(N),sk=new Float32Array(N);
   for(let v=0;v<H;v++)for(let u=0;u<W;u++){const k=v*W+u;if(v<cy-.14*fh&&v>cy-1.2*fh&&Math.abs(u-cx)<.62*fw&&skin[k]>.6&&own[k]<.3){brow[k]=1;sk[k]=1;}}
   const dist=distance(brow,W,H),face=mean(lg,sk,W,H,R(.12)),inner=new Float32Array(N);for(let k=0;k<N;k++)inner[k]=wt[k]*(dist[k]>.04*fh?1:.15)*Math.pow(2,-3*Math.max(0,lg[k]-mid+1));
   const dark=mean(lg,inner,W,H,R(.09));
   // (above the forehead only: beside it the hair hangs over the temple; and only where the colour leans to the skin's, not
   // on the grey sheen of a strand)
   let peak=H,pu=cx;for(let k=0;k<N;k++)if(brow[k]){peak=(k/W)|0;let a=0,b=0;for(let q=k;q<Math.min(N,(peak+3)*W);q++)if(brow[q]){a+=q%W;b++;}pu=a/b;break;}
   let fw0=0,fh0=0;for(let k=0;k<N;k++)if(brow[k]){fw0++;fh0+=(c[0][k]-c[2][k])/(l[k]+.004);}const lean=Math.max(.2,fh0/(fw0||1));let bare0=[0,0,0];for(let k=0;k<N;k++)if(brow[k])for(let j=0;j<3;j++)bare0[j]+=c[j][k]/(l[k]+.004)/fw0;if(fw0>8)bare=bare0.map(v=>1+(v-1)*.6);
   for(let v=0;v<H;v++)for(let u=0;u<W;u++){const k=v*W+u;if(dist[k]>.17*fh||base[k]<.02&&dist[k]>2||!(face.w[k]>1e-4)||!(dark.w[k]>1e-4))continue;
    const step=face.v[k]-dark.v[k];zone[k]=(1-smooth(.06*fh,.16*fh,dist[k]))*smooth(.8,1.6,step)*(1-smooth(.12*fh,.28*fh,v-peak))*smooth(.3,.62,(c[0][k]-c[2][k])/(l[k]+.004)/lean)*(1-smooth(.24*fw,.42*fw,Math.abs(u-pu)));hairL[k]=dark.v[k];scalpL[k]=face.v[k]-.32*step;}
   line=parting(l,own,skin,W,H,g);
   if(line){const r=.06*fw,T=Math.ceil(r);for(const[i,b]of line){const u0=i%W,v0=(i-u0)/W;for(let y=-2;y<=2;y++)for(let x=-T;x<=T;x++){const u=u0+x,v=v0+y;if(u<0||v<0||u>=W||v>=H)continue;const k=v*W+u,z=(1-smooth(.3*r,r,Math.abs(x)))*smooth(.12,.45,b);if(z<=zone[k])continue;zone[k]=z;scalpL[k]=lg[i];hairL[k]=lg[i]-Math.max(.6,b);}}}
   const z=blur2(zone,W,H,1),q=Math.max(1,R(.012)),a=blur2(hairL,W,H,q),b=blur2(scalpL,W,H,q);zone.set(z);hairL.set(a);scalpL.set(b);
  }
  // 2) hair colour, to tell what is not hair low down inside the outline and what is hair in the gaps
  const hr=new Float32Array(N),hb=new Float32Array(N);for(let k=0;k<N;k++){const q=l[k]+.004;hr[k]=c[0][k]/q;hb[k]=c[2][k]/q;}
  const solid=new Float32Array(N);for(let k=0;k<N;k++)solid[k]=base[k]>.9?1:0;let sn=0,mr=0,mb=0;for(let k=0;k<N;k++)if(solid[k]){sn++;mr+=hr[k];mb+=hb[k];}mr/=sn||1;mb/=sn||1;let vr=.004,vb=.004;for(let k=0;k<N;k++)if(solid[k]){vr+=(hr[k]-mr)**2/sn;vb+=(hb[k]-mb)**2/sn;}
  const off=k=>Math.sqrt((hr[k]-mr)**2/vr+(hb[k]-mb)**2/vb);
  // (a lock lit by the sun has the hair's own hue, only stronger: that is no other thing)
  const hx=mr-1,hy=mb-1,hh=hx*hx+hy*hy,odds=k=>{let x=hr[k]-mr,y=hb[k]-mb;const t=hh>.02?(x*hx+y*hy)/hh:0;if(t>0){x-=t*hx;y-=t*hy;}return Math.sqrt(x*x/vr+y*y/vb);};
  const cover=base.slice(),dOwn=(()=>{const on=new Uint8Array(N);for(let k=0;k<N;k++)on[k]=own[k]>.6?1:0;return distance(on,W,H);})();
  if(g){const cy=g.cy*H,edge=(()=>{const on=new Uint8Array(N);for(let k=0;k<N;k++)on[k]=own[k]<.75?1:0;return distance(on,W,H);})();
   const odd=new Float32Array(N);for(let k=0;k<N;k++){const v=(k/W)|0;if(base[k]<.05||v<cy+.1*fh)continue;odd[k]=smooth(1.9,3.2,odds(k))*smooth(mid+.4,mid+1.6,lg[k])*(1-smooth(.1*fh,.22*fh,edge[k]))*smooth(cy+.1*fh,cy+.4*fh,v);}
   // and, under hair with a colour of its own, dark cloth without one (a black lapel between the ends)
   const own2=smooth(.25,.45,mr-1);if(own2>0){const w=Math.max(1,R(.02)),sr=blur2(hr,W,H,w),dark=new Float32Array(N);for(let k=0;k<N;k++){const v=(k/W)|0;if(base[k]<.05||v<cy+.45*fh)continue;
     const t=(sr[k]-1)/(mr-1);dark[k]=own2*(1-smooth(.3,.55,t))*(1-smooth(mid-.5,mid+1,lg[k]))*smooth(cy+.45*fh,cy+.7*fh,v);}
    if(shade)shaded(dark,own,W,H);for(let k=0;k<N;k++)if(dark[k]>odd[k])odd[k]=dark[k];}
   const o=blur2(odd,W,H,1);for(let k=0;k<N;k++)cover[k]*=1-clamp(Math.max(o[k],odd[k]*.8)*1.2);}
  // light cloth showing between the ends (a jumper under loose locks): places with the colour and the light of the cloth
  // beside them. There only what is darker than the cloth is a strand, told apart pixel by pixel
  const veil=new Float32Array(N),veilL=new Float32Array(N);
  if(g&&fg){const cy=g.cy*H,sure=new Float32Array(N);let any=false;for(let k=0;k<N;k++)if(((k/W)|0)>cy+.45*fh&&fg[k]>.7&&own[k]<.08&&skin[k]<.2&&lg[k]>mid+1.5){sure[k]=1;any=true;}
   if(any){const q=R(.13),L=mean(lg,sure,W,H,q),r=mean(hr,sure,W,H,q).v,b=mean(hb,sure,W,H,q).v;
    for(let k=0;k<N;k++){const v=(k/W)|0;if(base[k]<.05||!(L.w[k]>.004))continue;const dl=lg[k]-L.v[k];
     // (a cloth much like the hair in light and hue is not told from it)
     const far=smooth(1.4,2.2,L.v[k]-mid)*smooth(.12,.3,Math.hypot(r[k]-mr,b[k]-mb));
     veil[k]=far*smooth(.004,.03,L.w[k])*(1-smooth(.45,1.1,Math.abs(dl)))*(1-smooth(.35,.7,Math.hypot(hr[k]-r[k],hb[k]-b[k])/Math.max(.12,Math.hypot(r[k]-mr,b[k]-mb))))*smooth(cy+.4*fh,cy+.55*fh,v);}
    const a=blur2(veil,W,H,1);for(let k=0;k<N;k++){veil[k]=Math.min(1,Math.max(veil[k],a[k]*1.5));veilL[k]=L.w[k]>1e-4?L.v[k]:mid+9;}}}
  // 3) gaps: hair on the left, on the right and above (a hollow in the outline has it on one side only: that is background),
  // not skin, not clothes, the colour of the hair
  const reach=R(.42);
  const seen=new Uint8Array(N);for(const[du,dv,bit]of[[1,0,1],[-1,0,2],[0,1,4],[0,-1,8]]){const us=du>0?0:W-1,vs=dv>0?0:H-1;
   if(du){for(let v=0;v<H;v++){let last=-1e9;for(let i=0;i<W;i++){const u=du>0?i:W-1-i,k=v*W+u;if(own[k]>.6)last=i;else if(i-last<=reach)seen[k]|=bit;}}}
   else for(let u=0;u<W;u++){let last=-1e9;for(let i=0;i<H;i++){const v=dv>0?i:H-1-i,k=v*W+u;if(own[k]>.6)last=i;else if(i-last<=reach)seen[k]|=bit;}}}
  const gap=new Float32Array(N),sides=[0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4];
  for(let k=0;k<N;k++){if(own[k]>.75||skin[k]>.4)continue;if((seen[k]&7)!==7)continue;const s=sides[seen[k]];const cloth=fg?smooth(.55,.8,fg[k])*smooth(.35,.1,own[k]):0;
   gap[k]=(s>3?1:.9)*(1-smooth(1.6,3,off(k)))*(1-smooth(mid+3,mid+4.5,lg[k]))*(1-cloth)*(1-skin[k])*(m.other?1-smooth(.05,.3,m.other[k]):1);}
  const gs=blur2(gap,W,H,1);for(let k=0;k<N;k++)cover[k]=Math.max(cover[k],Math.min(1-skin[k],gs[k]*GAP));
  // where hair meets skin
  const meet=new Float32Array(N),skW=new Float32Array(N),hW=new Float32Array(N);for(let k=0;k<N;k++){skW[k]=skin[k]>.7&&own[k]<.2?1:0;hW[k]=wt[k];}
  const fl=mean(lg,skW,W,H,R(.05)),hl=mean(lg,hW,W,H,R(.05)),faceL=fl.v,darkL=hl.v;
  if(g)for(let k=0;k<N;k++)if(dOwn[k]<.05*fh&&fl.w[k]>.02&&hl.w[k]>.02&&(skin[k]>.03||own[k]<.97))meet[k]=.95*(1-smooth(.012*fh,.05*fh,dOwn[k]))*smooth(.9,1.8,faceL[k]-darkL[k])*smooth(.02,.12,fl.w[k]);
  {const q=blur2(meet,W,H,1);meet.set(q);}
  // 4) around the outline, a light coat (band) on what still belongs to the hair: the glow of backlit hair (where the
  // outline itself glows), dark strands over a plain wall or sky (not over a pattern: a railing is no strand), and
  // single coloured strands flying further out, thin and joined to the hair
  const glow=new Float32Array(N),wisp=new Float32Array(N),fly=new Float32Array(N),out=new Float32Array(N),far=new Float32Array(N),rimW=new Float32Array(N),lg2=new Float32Array(N);
  for(let k=0;k<N;k++){out[k]=Math.max(0,1-own[k]*1.6)*(1-skin[k])+1e-4;far[k]=dOwn[k]>.07*fh?out[k]:1e-5;rimW[k]=own[k]>.12&&own[k]<.92&&skin[k]<.2?1:0;lg2[k]=lg[k]*lg[k];}
  const near2=mean(lg,out,W,H,R(.035)).v,away=mean(lg,far,W,H,R(.1)).v,away2=mean(lg2,far,W,H,R(.1)).v,rim=mean(lg,rimW,W,H,R(.05)).v;
  const nr=mean(hr,out,W,H,R(.035)).v,nb=mean(hb,out,W,H,R(.035)).v;
  const face2=(u,v)=>g?Math.hypot((u-g.cx*W)/(.5*g.w*W),(v-g.cy*H)/(.5*fh)):9;
  // coloured strands: cells leaning from the background's hue to the hair's, in thin runs that touch the hair
  // (a ridge: more of the hair's hue than on both sides of it, so the edge of a door or a light strip is none)
  const lean2=k=>{const x=mr-nr[k],y=mb-nb[k],q=x*x+y*y;if(q<.02)return 0;const t=(hr[k]*x+hb[k]*y)/q,D=Math.max(3,R(.026)),u=k%W,v=(k-u)/W;let best=0;if(u<D||v<D||u>=W-D||v>=H-D)return 0;
   for(const e of[D,D*W,Math.round(D*.7)*(W+1),Math.round(D*.7)*(W-1)]){const a=k+e,b=k-e,m=t-Math.max((hr[a]*x+hb[a]*y)/q,(hr[b]*x+hb[b]*y)/q);if(m>best)best=m;}return best;};
  {const hot=new Uint8Array(N),seenF=new Uint8Array(N),reachF=.62*fh;/* (only where the hair has a clear colour of its own: a grey or black strand cannot be told by its hue) */if(mr-mb>.7)for(let k=0;k<N;k++)if(own[k]<.5&&skin[k]<.3&&dOwn[k]<reachF&&lean2(k)>.22)hot[k]=1;
   const st=[],part=[];for(let s0=0;s0<N;s0++){if(!hot[s0]||seenF[s0])continue;st.length=part.length=0;st.push(s0);seenF[s0]=1;let u0=W,u1=0,v0=H,v1=0,touch=false;
    while(st.length){const k=st.pop(),u=k%W,v=(k-u)/W;part.push(k);if(u<u0)u0=u;if(u>u1)u1=u;if(v<v0)v0=v;if(v>v1)v1=v;if(dOwn[k]<.16*fh)touch=true;for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){const a=u+x,b=v+y;if(a<0||b<0||a>=W||b>=H)continue;const q=b*W+a;if(hot[q]&&!seenF[q]){seenF[q]=1;st.push(q);}}}
    const span=Math.hypot(u1-u0+1,v1-v0+1);if(touch&&span>.08*fh&&part.length<4.5*span)for(const k of part)fly[k]=1-smooth(.4*fh,reachF,dOwn[k]);}
   const w=new Float32Array(N);for(let k=0;k<N;k++)if(fly[k])for(const q of[k,k-1,k+1,k-W,k+W])if(q>=0&&q<N&&w[q]<fly[k])w[q]=fly[k];fly.set(w);}
  for(let v=0;v<H;v++)for(let u=0;u<W;u++){const k=v*W+u;if(cover[k]>.92||dOwn[k]>.62*fh){fly[k]=0;continue;}
   const free=(1-smooth(.1,.4,skin[k]))*(1-cover[k])*smooth(1,1.12,face2(u,v)),cloth=fg?1-smooth(.6,.9,fg[k])*(1-smooth(.15,.5,own[k])):1,ring=1-smooth(.05*fh,.13*fh,dOwn[k]);
   fly[k]*=free;if(ring<.01)continue;
   glow[k]=ring*free*cloth*smooth(mid+1.4,mid+2.8,rim[k]);
   wisp[k]=ring*free*cloth*(1-smooth(.12,.35,Math.sqrt(Math.max(0,away2[k]-away[k]*away[k]))));}
  // another person's hair stays as it is
  if(m.other)for(let k=0;k<N;k++){const q=1-smooth(.05,.3,m.other[k]);if(q<1){glow[k]*=q;wisp[k]*=q;fly[k]*=q;meet[k]*=q;}}
  return{veil,veilL,meet,faceL,darkL,fh,mid,Lo,zone,hairL,scalpL,bare,cover,glow,wisp,fly,near:near2,away,nr,nb,mr,mb,line};}
 // the colour tables of one person: by how bright the hair is against its middle tone
 function tables(v,a){
  const dye=colour(v.hairColor),s=clamp(Number(v.hair)||0),M=Math.pow(2,a.mid)-E0,lt=dye.l>M?Math.exp(Math.log(dye.l)*(1-HOLD*smooth(1,5,Math.log2(dye.l/Math.max(M,.004))))+Math.log(Math.max(M,.004))*HOLD*smooth(1,5,Math.log2(dye.l/Math.max(M,.004)))):dye.l;
  // tint against brightness (log2 of the hair over its middle tone, -8..+8)
  const tint=[0,1,2].map(()=>new Float32Array(NL+1));
  for(let i=0;i<=NL;i++){const x=i/NL*16-8,depth=1+.8*smooth(0,3,-x),pale=1-.5*smooth(.8,3.4,x),t=dye.tint.map(q=>Math.pow(Math.max(q,1e-4),depth)),n=lumOf(...t)||1;for(let j=0;j<3;j++)tint[j][i]=1+(t[j]/n-1)*pale;}
  // how much of the dye the scalp keeps: a trace, more when the dye has the skin's own hue (a brown leaves no grey line)
  let keep=KEEP;if(a.bare){const x=dye.tint.map(q=>q-1),y=a.bare.map(q=>q-1),n=Math.hypot(...x)*Math.hypot(...y);if(n>1e-4)keep+=.56*smooth(.55,.95,(x[0]*y[0]+x[1]*y[1]+x[2]*y[2])/n);}
  return{s,lt,room:.84*(1-lt),tint,keep,hue:1-Math.pow(1-s,1.9)};}
 const bil=(a,k0,k1,k2,k3,w0,w1,w2,w3)=>a[k0]*w0+a[k1]*w1+a[k2]*w2+a[k3]*w3;
 function paint(d,W,H,GW,GH,a,t){
  // (the grid is the part of the map round the hair, from cell u0,v0)
  const MW=a.w,MH=a.h,X=new Int32Array(W),FX=new Float32Array(W);let xa=W,xb=-1;for(let x=0;x<W;x++){const u=clamp((x+.5)*GW/W-.5,0,GW-1)-a.u0;if(u<0||u>MW-1&&a.u0+MW<GW)continue;if(x<xa)xa=x;xb=x;X[x]=Math.min(MW-1,u|0);FX[x]=u-X[x];}
  const{veil,veilL,meet,faceL,darkL,bare,cover,glow,wisp,fly,near,away,nr,nb,mr,mb,zone,Lo,hairL,scalpL,mid}=a,{s,lt,room,tint,hue,keep}=t,live=new Uint8Array(MW*MH);
  for(let v=0;v<MH;v++)for(let u=0;u<MW;u++){const k=v*MW+u;if(cover[k]>.002||glow[k]>.01||wisp[k]>.01||fly[k]>.01||meet[k]>.01)for(const q of[k,u?k-1:k,v?k-MW:k,u&&v?k-MW-1:k])live[q]=1;}
  for(let y=0;y<H;y++){const v=clamp((y+.5)*GH/H-.5,0,GH-1)-a.v0;if(v<0||v>MH-1)continue;const y0=v|0,fy=v-y0,r0=y0*MW,r1=Math.min(MH-1,y0+1)*MW;
   for(let x=xa;x<=xb;x++){const x0=X[x],k0=r0+x0;if(!live[k0])continue;const i=(y*W+x)*4;if(!d[i+3])continue;
    const x1=x0<MW-1?x0+1:x0,fx=FX[x],k1=r0+x1,k2=r1+x0,k3=r1+x1,w0=(1-fx)*(1-fy),w1=fx*(1-fy),w2=(1-fx)*fy,w3=fx*fy;
    let A=bil(cover,k0,k1,k2,k3,w0,w1,w2,w3);const r=linear[d[i]],g=linear[d[i+1]],b=linear[d[i+2]],l=lumOf(r,g,b),lg=logOf(l);
    if(A<.95){const G=bil(glow,k0,k1,k2,k3,w0,w1,w2,w3),S=bil(wisp,k0,k1,k2,k3,w0,w1,w2,w3),F=bil(fly,k0,k1,k2,k3,w0,w1,w2,w3);let e=0;
     if(G>.01)e=G*smooth(.8,2,lg-bil(away,k0,k1,k2,k3,w0,w1,w2,w3));
     if(S>.01)e=Math.max(e,S*smooth(.3,.9,bil(near,k0,k1,k2,k3,w0,w1,w2,w3)-lg));
     if(F>.01){const x=mr-nr[k0],y0r=mb-nb[k0],q=x*x+y0r*y0r,t=q>.02?((r/(l+.004)-nr[k0])*x+(b/(l+.004)-nb[k0])*y0r)/q:0;e=Math.max(e,F*smooth(.15,.6,t));}
     if(e>0)A+=(1-A)*BAND*e;}
    // where hair meets skin the two maps both give way: there the strands are told from the skin by their brightness
    const M0=bil(meet,k0,k1,k2,k3,w0,w1,w2,w3);if(M0>.01&&A<.95){const f0=bil(faceL,k0,k1,k2,k3,w0,w1,w2,w3),h0=bil(darkL,k0,k1,k2,k3,w0,w1,w2,w3);A=Math.max(A,M0*smooth(.4,.85,(f0-lg)/Math.max(1,f0-h0)));}
    const V=bil(veil,k0,k1,k2,k3,w0,w1,w2,w3);if(V>.01)A*=1-V*(1-smooth(.3,.95,bil(veilL,k0,k1,k2,k3,w0,w1,w2,w3)-lg));
    if(A<.002)continue;
    const z=bil(zone,k0,k1,k2,k3,w0,w1,w2,w3);
    // the scalp showing here: it takes the light of the hair round it but keeps the skin's hue, with a trace of the dye
    let S0=0;if(z>.01&&bare){const h=bil(hairL,k0,k1,k2,k3,w0,w1,w2,w3),q=bil(scalpL,k0,k1,k2,k3,w0,w1,w2,w3);S0=(1-keep)*z*smooth(.25,.95,(lg-h)/Math.max(.6,q-h));}
    // brightness: the hair's local tone, half evened towards its middle, then the strand's own light and shade over it
    const lo=bil(Lo,k0,k1,k2,k3,w0,w1,w2,w3),dl=lo-mid,wide=dl>0?dl*(1-UP):dl*(1-DOWN),fine=(lg-lo)*FINE,rel=wide+fine;
    let T;if(rel<=0)T=lt*Math.pow(2,rel*1.04);else{const u=.72*lt*rel*.6931/room;T=lt+room*u/Math.sqrt(1+u*u);if(l>T)T+=(l-T)*.55*smooth(1.6,4,rel);}
    const p=clamp((rel+8)/16*NL,0,NL-.001),j=p|0,f=p-j,L=l+(T-l)*s,il=1/Math.max(l,.0012);
    let o0=(r*il)*(1-hue)+(tint[0][j]+(tint[0][j+1]-tint[0][j])*f)*hue,o1=(g*il)*(1-hue)+(tint[1][j]+(tint[1][j+1]-tint[1][j])*f)*hue,o2=(b*il)*(1-hue)+(tint[2][j]+(tint[2][j+1]-tint[2][j])*f)*hue;
    if(S0){o0+=(bare[0]-o0)*S0;o1+=(bare[1]-o1)*S0;o2+=(bare[2]-o2)*S0;}
    const n=L/Math.max(1e-4,lumOf(o0,o1,o2));o0*=n;o1*=n;o2*=n;
    // back into range by paling, not clipping, so the hue holds
    const hi=Math.max(o0,o1,o2);if(hi>1){const q=hi>L?(1-L)/(hi-L):0;o0=L+(o0-L)*q;o1=L+(o1-L)*q;o2=L+(o2-L)*q;}
    d[i]=srgb[Math.round(clamp(r+(o0-r)*A)*16384)];d[i+1]=srgb[Math.round(clamp(g+(o1-g)*A)*16384)];d[i+2]=srgb[Math.round(clamp(b+(o2-b)*A)*16384)];}}}
 const kept=[];
 // a number for the content of a few arrays (the maps after Kiểu tóc are new arrays every time, but mostly the same)
 function hash(list){let h=2166136261;for(const a of list){if(!a){h=Math.imul(h^7,16777619);continue;}const b=a.byteOffset%4||a.byteLength%4?new Uint8Array(a.buffer,a.byteOffset,a.byteLength):new Int32Array(a.buffer,a.byteOffset,a.byteLength/4);
  for(let k=0;k<b.length;k++)h=Math.imul(h^b[k],16777619);}return h>>>0;}
 // Hair the recognition left without an owner, between people who are all being dyed: shared by the two nearest, by
 // proximity (as RayHair does), so two dyed heads meet without an undyed stripe. Next to someone who is not dyed it is left.
 function shares(m,active,R=4){
  const W=m.width,H=m.height,own=m.hairOwners,out=new Map(),w=new Float64Array(256),seen=[];
  for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){if(own[k]||!m.hair[k])continue;let blocked=false;seen.length=0;
   for(let v=Math.max(0,y-R);v<=Math.min(H-1,y+R)&&!blocked;v++)for(let u=Math.max(0,x-R);u<=Math.min(W-1,x+R);u++){const j=v*W+u,o=own[j];if(!o||!m.hair[j])continue;if(!active.has(o)){blocked=true;break;}
     if(!w[o])seen.push(o);w[o]+=m.hair[j]/255/(1+(u-x)**2+(v-y)**2);}
   if(!blocked&&seen.length){seen.sort((p,q)=>w[q]-w[p]);const a=seen[0],b=seen[1]||0,t=b?w[b]/(w[a]+w[b]):0;out.set(k,[a,b,t]);}
   for(const o of seen)w[o]=0;}
  return out;}
 // one person's analysis on the part of the map round their hair
 function person(c,l,MW,MH,m,skin,fg,own,g,other,shade){
  let u0=MW,u1=-1,v0=MH,v1=-1,n=0;for(let v=0,k=0;v<MH;v++)for(let u=0;u<MW;u++,k++)if(own[k]>.02){n+=own[k];if(u<u0)u0=u;if(u>u1)u1=u;if(v<v0)v0=v;v1=v;}if(n<12)return null;
  const pad=Math.ceil(.66*(g?g.h*MH:Math.sqrt(n)*.62))+2;u0=Math.max(0,u0-pad);v0=Math.max(0,v0-pad);u1=Math.min(MW-1,u1+pad);v1=Math.min(MH-1,v1+pad);const w=u1-u0+1,h=v1-v0+1;if(w<3||h<3)return null;
  const cut=a=>{if(!a)return a;const o=new Float32Array(w*h);for(let v=0;v<h;v++){const p=(v+v0)*MW+u0;o.set(a.subarray(p,p+w),v*w);}return o;};
  const a=analyse(c.map(cut),cut(l),w,h,{foreground:cut(fg),other:cut(other)},cut(own),cut(skin),g?{cx:(g.cx*MW-u0)/w,cy:(g.cy*MH-v0)/h,w:g.w*MW/w,h:g.h*MH/h}:null,shade);if(!a)return null;
  return Object.assign(a,{u0,v0,w,h});}
 // the maps at half size, for a draft of the picture while a slider moves
 function half(m){const W=m.width,H=m.height,w=W>>1,h=H>>1,o={width:w,height:h};
  for(const n of['hair','skin','foreground'])if(m[n]){const a=m[n],b=new Uint8Array(w*h);for(let y=0,k=0;y<h;y++)for(let x=0,j=2*y*W;x<w;x++,j+=2,k++)b[k]=(a[j]+a[j+1]+a[j+W]+a[j+W+1]+2)>>2;o[n]=b;}
  if(m.hairOwners){const a=m.hairOwners,b=new Uint8Array(w*h);for(let y=0,k=0;y<h;y++)for(let x=0,j=2*y*W;x<w;x++,j+=2,k++)b[k]=a[j]||a[j+1]||a[j+W]||a[j+W+1];o.hairOwners=b;}
  return o;}
 function apply(d,W,H,m,settings,people,quick){
  if(!m?.hair||!m.width||!m.height||!settings.some(s=>s&&s.hair>.001))return false;
  if(quick&&Math.min(m.width,m.height)>=360)m=half(m);
  const MW=m.width,MH=m.height,N=MW*MH,c=cells(d,W,H,MW,MH);let done=false;
  // the analysis does not depend on the dye: while a slider or a colour is tried on the same photo it is kept
  const key=[MW,MH,W,H,hash(c),hash([m.hair,m.skin,m.foreground,m.hairOwners]),(people||[]).map(p=>p?.g?[p.g.cx,p.g.cy,p.g.w,p.g.h].join():'').join(';')].join('|');let e=kept.find(q=>q.key===key);
  if(!e){e={key,of:new Map()};kept.unshift(e);kept.length=Math.min(kept.length,2);}
  let planes=null;const read=()=>{if(planes)return planes;const l=new Float32Array(N),skin=new Float32Array(N),fg=m.foreground?new Float32Array(N):null;
   for(let k=0;k<N;k++){l[k]=lumOf(c[0][k],c[1][k],c[2][k]);if(m.skin)skin[k]=m.skin[k]/255;if(fg)fg[k]=m.foreground[k]/255;}return planes={l,skin,fg};};
  const active=new Set();settings.forEach((v,i)=>{if(v&&v.hair>.001)active.add(i+1);});let part=null;
  settings.forEach((v,i)=>{if(!active.has(i+1)||!m.hairOwners&&i>0)return;const id=i+':'+(m.hairOwners?[...active].join():'')+(v.shade?'s':'');let a=e.of.get(id);
   if(a===undefined){const own=new Float32Array(N),other=m.hairOwners?new Float32Array(N):null,q=read();if(m.hairOwners)part=part||shares(m,active);
    for(let k=0;k<N;k++){const h=m.hair[k]/255;if(!h)continue;const o=other?m.hairOwners[k]:i+1;if(o===i+1)own[k]=h;else if(o)other[k]=h;else{const p=part.get(k);if(p){own[k]=h*(p[0]===i+1?1-p[2]:p[1]===i+1?p[2]:0);}}}
    a=person(c,q.l,MW,MH,m,q.skin,q.fg,own,people?.[i]?.g||null,other,!!v.shade);e.of.set(id,a);if(e.of.size>8)e.of.delete(e.of.keys().next().value);}
   if(!a)return;paint(d,W,H,MW,MH,a,tables(v,a));done=true;});
  return done;}
 return{apply,_cells:cells,_analyse:analyse,_parting:parting};
});
