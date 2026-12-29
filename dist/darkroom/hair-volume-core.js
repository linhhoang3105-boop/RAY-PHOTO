/* Hair volume ("Tóc phồng"): lift the hair at the roots using the person's own hair.
   - The hair band around the face is lifted radially (in face-oval coordinates): zero at the face, a smooth
     stretch over the roots, a plain shift for the rest, strongest on the crown and fading towards the shoulders.
   - The lifted hair is laid over the untouched photo, so the background never bends; a thin fringe travels
     with it so rim light and flyaways stay on the new edge.
   - Things in front of the hair (a hand on the head, a sleeve, the forehead, another person's hair) keep their
     place, and the lift eases off around them.
   - Stretched roots get real strand detail from beside them, so the extra hair shows strands instead of a smear.
   apply(data,W,H,maps,people) edits RGBA data in place; people: [{g:{cx,cy,w,h} (0-1), owner, amount 0-1}]. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayHairVolume=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const R0=1.02,AMAX=.26,T0=1.0,T1=2.35,BINS=720,STEPS=256,DENSITY=.7,SHIFT=.035,
  // (v222) how much the roots may be stretched: the stretch is spread over more of the hair's thickness to stay near
  // SOFT, and where the hair is too thin for that it is lifted less, so it never passes MOST
  SOFT=.4,MOST=1;
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const linear=new Float32Array(256);for(let i=0;i<256;i++){const x=i/255;linear[i]=x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}
 function bilinear(m,w,h,u,v){u=clamp(u,0,w-1);v=clamp(v,0,h-1);const x0=Math.floor(u),y0=Math.floor(v),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),fx=u-x0,fy=v-y0;
  return(m[y0*w+x0]*(1-fx)+m[y0*w+x1]*fx)*(1-fy)+(m[y1*w+x0]*(1-fx)+m[y1*w+x1]*fx)*fy;}
 // separable box blur; out may be a typed array of any kind (Uint8 for the full-resolution luminance)
 function boxBlur(a,w,h,r,Out=Float32Array){const t=new Out(w*h),o=new Out(w*h);if(r<1){o.set(a);return o;}const n=2*r+1;
  for(let y=0;y<h;y++){const row=y*w;let s=0;for(let x=-r;x<=r;x++)s+=a[row+clamp(x,0,w-1)];for(let x=0;x<w;x++){t[row+x]=s/n;s+=a[row+Math.min(w-1,x+r+1)]-a[row+Math.max(0,x-r)];}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[clamp(y,0,h-1)*w+x];for(let y=0;y<h;y++){o[y*w+x]=s/n;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x];}}
  return o;}
 // v256: the same blur on bytes (r >= 1) over a itself, with one spare plane t shared between them: a full-size photo used to
 // hold nine planes here.
 function blurOver(a,w,h,r,t){const n=2*r+1;
  for(let y=0;y<h;y++){const row=y*w;let s=0;for(let x=-r;x<=r;x++)s+=a[row+clamp(x,0,w-1)];for(let x=0;x<w;x++){t[row+x]=s/n;s+=a[row+Math.min(w-1,x+r+1)]-a[row+Math.max(0,x-r)];}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[clamp(y,0,h-1)*w+x];for(let y=0;y<h;y++){a[y*w+x]=s/n;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x];}}
  return a;}
 function morph(a,w,h,r,grow){const t=new Float32Array(w*h),o=new Float32Array(w*h),pick=grow?Math.max:Math.min,init=grow?0:1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=init;for(let k=Math.max(0,x-r);k<=Math.min(w-1,x+r);k++)m=pick(m,a[y*w+k]);t[y*w+x]=m;}
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){let m=init;for(let k=Math.max(0,y-r);k<=Math.min(h-1,y+r);k++)m=pick(m,t[k*w+x]);o[y*w+x]=m;}return o;}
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
 // The analysis (where the hair is, what lies in front of it) depends on the photo, the AI maps and the face,
 // not on the amount: it is kept for the last few renders so dragging the slider only re-warps.
 const cache=[],mapIds=new WeakMap();let mapSeq=0;
 function mapId(m){let id=mapIds.get(m);if(!id){id=++mapSeq;mapIds.set(m,id);}return id;}
 function hash(a,stride,every){let h=2166136261;const n=Math.floor(a.length/stride),step=Math.max(1,Math.floor(n/every));for(let k=0;k<n;k+=step){const i=k*stride;h=Math.imul(h^(a[i]|a[i+1]<<8|a[i+2]<<16),16777619);}return h>>>0;}
 function analyse(src,BW,BH,x0,y0,W,H,m,g,owner){
  const MW=m.width,MH=m.height,cx=g.cx*W,cy=g.cy*H,ax=.5*g.w*W,ay=.5*g.h*H;
  // map box; big faces are analysed on a coarser grid (about 40 cells across half the face)
  const full=.5*g.w*MW,step=Math.max(1,Math.floor(full/40)),cells=Math.max(1,full/step);
  const mx0=Math.max(0,Math.floor(x0*MW/W)-2),mx1=Math.min(MW-1,Math.ceil((x0+BW)*MW/W)+2),my0=Math.max(0,Math.floor(y0*MH/H)-2),my1=Math.min(MH-1,Math.ceil((y0+BH)*MH/H)+2);
  const GW=Math.ceil((mx1-mx0+1)/step),GH=Math.ceil((my1-my0+1)/step),GN=GW*GH;
  const hair=new Float32Array(GN),other=new Float32Array(GN),skin=m.skin?new Float32Array(GN):null,fg=m.foreground?new Float32Array(GN):null,count=new Float32Array(GN);
  for(let my=my0;my<=my1;my++){const row=Math.floor((my-my0)/step)*GW;for(let mx=mx0;mx<=mx1;mx++){
   const k=row+Math.floor((mx-mx0)/step),mk=my*MW+mx,o=m.hairOwners?m.hairOwners[mk]:0,h=m.hair[mk]/255;count[k]++;
   if(!owner||!o||o===owner)hair[k]+=h;else other[k]+=h;if(skin)skin[k]+=m.skin[mk]/255;if(fg)fg[k]+=m.foreground[mk]/255;}}
  for(let k=0;k<GN;k++){const n=count[k]||1;hair[k]/=n;other[k]/=n;if(skin)skin[k]/=n;if(fg)fg[k]/=n;}
  const feat=(px,py)=>{const i=(clamp(Math.floor(py)-y0,0,BH-1)*BW+clamp(Math.floor(px)-x0,0,BW-1))*4,r=linear[src[i]],gg=linear[src[i+1]],b=linear[src[i+2]],Y=.2126*r+.7152*gg+.0722*b+1e-4;return[Math.log(Y),r/Y,b/Y];};
  const px=x=>(mx0+(x+.5)*step)*W/MW,py=y=>(my0+(y+.5)*step)*H/MH;
  // 1) this person's hair, its outer radius per angle, colour samples of face skin and hair
  const R=new Float32Array(GN),B=new Uint16Array(GN),outer=new Float32Array(BINS),skinS=[],hairS=[];
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){
   const k=y*GW+x,ex=(px(x)-cx)/ax,ey=(py(y)-cy)/ay,r=Math.hypot(ex,ey),b=Math.floor(((Math.atan2(ex,-ey)/Math.PI+1)/2)*BINS)%BINS;R[k]=r;B[k]=b;
   if(r>R0&&r<3.2&&hair[k]>.35&&r>outer[b])outer[b]=r;
   if(step===1&&(x&1||y&1))continue;
   if(r<.85&&(!skin||skin[k]>.78)&&hair[k]+other[k]<.16)skinS.push(feat(px(x),py(y)));
   if(r>1.1&&r<3&&hair[k]>.9)hairS.push(feat(px(x),py(y)));
  }
  // a small face has fewer grid cells than angle bins on its outline: spread each bin's radius over the bins one
  // cell spans, then smooth over +-15 degrees
  const span=Math.ceil(BINS/(2*Math.PI*2*cells)),wide=new Float32Array(BINS),rim=new Float32Array(BINS);
  for(let b=0;b<BINS;b++){let o=0;for(let j=-span;j<=span;j++)o=Math.max(o,outer[(b+j+BINS)%BINS]);wide[b]=o;}
  for(let b=0;b<BINS;b++){let s=0,n=0;for(let j=-30;j<=30;j++){const o=wide[(b+j+BINS)%BINS];if(o>0){s+=o;n++;}}rim[b]=n?s/n:0;}
  if(!rim.some(Boolean))return null;
  // 2) things in front of the hair: skin-coloured, not hair-coloured areas inside the hair (a hand resting on it),
  //    solid non-hair parts of the person (sleeve, hat, forehead) and other people's hair
  const fw=Math.max(1,Math.round(.03*cells)),closed=morph(morph(hair,GW,GH,fw,true),GW,GH,fw,false);
  const dSkin=colourModel(skinS),dHair=colourModel(hairS),hand=new Float32Array(GN),front=new Float32Array(GN);
  for(let k=0;k<GN;k++){if(!(R[k]>R0&&R[k]<(rim[B[k]]||R0)-.04))continue;let p=skin?skin[k]:0;
   if(dSkin&&dHair){const x=k%GW,f=feat(px(x),py((k-x)/GW)),ds=dSkin(f);p=Math.max(p,(1-smooth(2,4,ds))*smooth(-.5,1.5,dHair(f)-ds));}hand[k]=p;}
  keepLarge(hand,GW,GH,.008*(g.w*MW)*(g.h*MH)/(step*step));
  if(fg){const part=new Float32Array(GN);for(let k=0;k<GN;k++)if(R[k]>R0&&R[k]<3.2)part[k]=smooth(.4,.7,fg[k])*(1-smooth(.2,.5,closed[k]));
   const ow=Math.max(1,Math.round(.04*cells)),opened=morph(morph(part,GW,GH,ow,false),GW,GH,ow,true);for(let k=0;k<GN;k++)front[k]=Math.min(part[k],opened[k]);}
  for(let k=0;k<GN;k++)front[k]=Math.max(front[k],hand[k],smooth(.3,.6,other[k]));
  const pr=Math.max(1,Math.round(.1*cells)),ease=boxBlur(morph(front,GW,GH,pr,true),GW,GH,pr*2);
  // 3) what the lifted layer carries: own hair plus a thin fringe, never the things in front
  const fr=Math.max(1,Math.round(.024*cells)),carry=boxBlur(morph(hair,GW,GH,fr,true),GW,GH,fr);
  for(let k=0;k<GN;k++)carry[k]=clamp(Math.max(hair[k],carry[k]))*(1-front[k]);
  // image pixel -> analysis grid coordinate (cell centres at integers)
  const gx=x=>((x+.5)*MW/W-mx0)/step-.5,gy=y=>((y+.5)*MH/H-my0)/step-.5;
  // 4) (v222) how thick the hair is (as in hair-style-core): a net of flying strands with the wall showing through would
  //    be laid over itself and drag the wall along, so the thinner the hair, the less it is lifted. Each cell's mean
  //    colour is read between the colour of the hair and that of the room behind, where the two clearly differ and the hair
  //    looks like a net (dark strands and bright gaps side by side; a sheen on solid hair is smooth)
  const thick=new Float32Array(GN).fill(1);let net=new Float32Array(GN);
  {const mean=[0,1,2].map(()=>new Float32Array(GN)),mc=new Float32Array(GN),near1=Math.max(1,Math.round(ax/224)),at=i=>.299*src[i]+.587*src[i+1]+.114*src[i+2],every=Math.max(1,Math.floor(step*W/MW/6));
   for(let y=0;y<BH;y+=every){const row=clamp(Math.round(gy(y+y0)),0,GH-1)*GW;for(let x=0;x<BW;x+=every){const k=row+clamp(Math.round(gx(x+x0)),0,GW-1),i=(y*BW+x)*4;mc[k]++;for(let c=0;c<3;c++)mean[c][k]+=src[i+c];
     if(x>=near1&&y>=near1&&x<BW-near1&&y<BH-near1)net[k]+=Math.max(Math.abs(at(i+4*near1)-at(i-4*near1)),Math.abs(at(i+4*near1*BW)-at(i-4*near1*BW)));}}
   const room=new Float32Array(GN),sure=new Float32Array(GN),deep=morph(hair,GW,GH,Math.max(1,Math.round(.08*cells)),false);let ns=0,nr=0;
   for(let k=0;k<GN;k++){const n=mc[k];if(!n)continue;for(let c=0;c<3;c++)mean[c][k]/=n;net[k]/=n;room[k]=hair[k]<.05&&other[k]<.1&&front[k]<.1&&(!fg||fg[k]<.35)&&(!skin||skin[k]<.3)?1:0;nr+=room[k];}
   // (the hair's own colour: from solid hair, and only where there is none of that from a net)
   net=boxBlur(net,GW,GH,Math.max(1,Math.round(.04*cells)));for(const most of [20,1e9]){ns=0;for(let k=0;k<GN;k++){sure[k]=mc[k]&&deep[k]>.9&&front[k]<.1&&net[k]<most?1:0;ns+=sure[k];}if(ns>20)break;}
   if(ns>20&&nr>20){
    // the average colour of the cells marked in w round each cell, looking further out where there are none near
    const near=(w,rs)=>{const o=[0,1,2].map(()=>new Float32Array(GN)),got=new Float32Array(GN);for(const r of rs){const q=boxBlur(boxBlur(w,GW,GH,r),GW,GH,r),a=mean.map(m=>{const t=new Float32Array(GN);for(let k=0;k<GN;k++)t[k]=m[k]*w[k];return boxBlur(boxBlur(t,GW,GH,r),GW,GH,r);});
      for(let k=0;k<GN;k++)if(!got[k]&&q[k]>.02){got[k]=1;for(let c=0;c<3;c++)o[c][k]=a[c][k]/q[k];}}return{o,got};};
    const c1=Math.max(1,Math.round(.12*cells)),R=near(room,[c1,3*c1,6*c1]),Hr=near(sure,[4*c1,10*c1]),dens=new Float32Array(GN).fill(1),dw=new Float32Array(GN);
    for(let k=0;k<GN;k++){dw[k]=Math.max(.01,hair[k]*hair[k]);if(hair[k]<.05||!R.got[k]||!Hr.got[k])continue;let hb=0,xb=0,mm=0;for(let c=0;c<3;c++){const b=R.o[c][k],h=Hr.o[c][k],q=mean[c][k]-b;hb+=(h-b)**2;xb+=q*(h-b);mm+=q*q;}
     const share=clamp(xb/Math.max(1,hb)/Math.max(.25,hair[k])),off=Math.sqrt(Math.max(0,mm-xb*xb/Math.max(1,hb))/Math.max(1,hb));dens[k]=1-(1-share)*smooth(60,120,Math.sqrt(hb))*(1-smooth(.18,.32,off))*smooth(10,20,net[k]);}
    for(let k=0;k<GN;k++)dens[k]*=dw[k];const a=boxBlur(boxBlur(dens,GW,GH,c1),GW,GH,c1),b=boxBlur(boxBlur(dw,GW,GH,c1),GW,GH,c1);for(let k=0;k<GN;k++)thick[k]=smooth(.4,.8,a[k]/b[k]);}}
  // the lift is radial, so it is read per angle (over the outer part of the hair, +-15 degrees, twice): it then changes
  // only from one direction to the next and can never fold the picture
  let full1=new Float32Array(BINS),sum=new Float32Array(BINS);
  for(let k=0;k<GN;k++){const b=B[k],o=rim[b];if(!o||R[k]<=R0||R[k]>o+.1)continue;const w=hair[k]*smooth(R0+.3*(o-R0),R0+.7*(o-R0),R[k]);full1[b]+=thick[k]*w;sum[b]+=w;}
  for(let pass=0;pass<2;pass++){const a=new Float32Array(BINS),c=new Float32Array(BINS);for(let b=0;b<BINS;b++)for(let j=-30;j<=30;j++){const q=(b+j+BINS)%BINS;a[b]+=full1[q];c[b]+=sum[q];}full1=a;sum=c;}
  const dense=new Float32Array(BINS);for(let b=0;b<BINS;b++)dense[b]=sum[b]>1e-3?full1[b]/sum[b]:1;
  return{GW,GH,rim,front,ease,carry,gx,gy,thick,dense};
 }
 function lift(d,W,H,m,person){
  const v=clamp(Number(person.amount)||0),g=person.g;if(v<.001||!g||!(g.w>0)||!(g.h>0))return false;
  const owner=person.owner||0,cx=g.cx*W,cy=g.cy*H,ax=.5*g.w*W,ay=.5*g.h*H,A=v*AMAX;if(ax<2||ay<2)return false;
  // work box (image pixels): the face oval out to the shoulders
  const x0=Math.max(0,Math.floor(cx-ax*3.4)),x1=Math.min(W-1,Math.ceil(cx+ax*3.4)),y0=Math.max(0,Math.floor(cy-ay*3.4)),y1=Math.min(H-1,Math.ceil(cy+ay*2.2));if(x1<=x0||y1<=y0)return false;
  const BW=x1-x0+1,BH=y1-y0+1,src=new Uint8ClampedArray(BW*BH*4);for(let y=0;y<BH;y++)src.set(d.subarray(((y+y0)*W+x0)*4,((y+y0)*W+x1+1)*4),y*BW*4);
  const key=[mapId(m),hash(m.hair,1,4096),W,H,x0,y0,x1,y1,g.cx,g.cy,g.w,g.h,owner,hash(src,4,4096)].join();
  let found=cache.find(e=>e.key===key);
  if(!found){found={key,value:analyse(src,BW,BH,x0,y0,W,H,m,g,owner)};cache.unshift(found);cache.length=Math.min(cache.length,6);}
  const an=found.value;if(!an)return false;const{GW,GH,rim,front,ease,carry,gx,gy,thick,dense}=an;
  // 4) per-angle inverse of rho' = rho + a*smooth(R0,R1,rho); beyond R1 the hair is simply shifted by a
  const table=new Float32Array(BINS*STEPS),hi=new Float32Array(BINS),amp=new Float32Array(BINS),r1=new Float32Array(BINS),fwd=new Float32Array(1025);
  for(let b=0;b<BINS;b++){
   const th=Math.abs((b+.5)/BINS*2-1)*Math.PI,scale=Math.hypot(Math.sin(th)*ax,Math.cos(th)*ay)/ay,full=A*dense[b]*(1-smooth(T0,T1,th))/scale;if(full<1e-4||!rim[b])continue;
   const thick=Math.max(.12,rim[b]-R0),span=Math.max(.1,.6*thick,Math.min(.95*thick,1.5*full/SOFT)),a=Math.min(full,MOST*span/1.5),R1=R0+span,end=R1+a;amp[b]=a;r1[b]=R1;hi[b]=end;
   for(let i=0;i<=1024;i++){const r=R0+(R1-R0)*i/1024;fwd[i]=r+a*smooth(R0,R1,r);}
   let j=0;for(let s=0;s<STEPS;s++){const q=R0+(end-R0)*s/(STEPS-1);while(j<1024&&fwd[j+1]<q)j++;const t=fwd[j+1]>fwd[j]?clamp((q-fwd[j])/(fwd[j+1]-fwd[j])):0;table[b*STEPS+s]=R0+(R1-R0)*(j+t)/1024;}
  }
  const inverse=(b,rq)=>{if(!hi[b])return rq;if(rq>=hi[b])return rq-amp[b];const s=(rq-R0)/(hi[b]-R0)*(STEPS-1),i=Math.min(STEPS-2,Math.floor(s)),t=s-i;return table[b*STEPS+i]*(1-t)+table[b*STEPS+i+1]*t;};
  // 5) strand detail (luminance minus its local mean) for the stretched roots
  const DR=Math.max(1,Math.round(.012*ax)),luma=new Uint8Array(BW*BH);for(let k=0;k<BW*BH;k++)luma[k]=.299*src[k*4]+.587*src[k*4+1]+.114*src[k*4+2]+.5;
  const spare=new Uint8ClampedArray(BW*BH),low=blurOver(blurOver(new Uint8ClampedArray(luma),BW,BH,DR,spare),BW,BH,DR,spare);
  const detail=(px,py)=>{const u=clamp(px-x0,0,BW-1),w=clamp(py-y0,0,BH-1),xa=Math.floor(u),ya=Math.floor(w),xb=Math.min(BW-1,xa+1),yb=Math.min(BH-1,ya+1),fx=u-xa,fy=w-ya,at=k=>luma[k]-low[k];
   return(at(ya*BW+xa)*(1-fx)+at(ya*BW+xb)*fx)*(1-fy)+(at(yb*BW+xa)*(1-fx)+at(yb*BW+xb)*fx)*fy;};
  // only the faint part of it: a bright flyaway or the old outline of the hair would show twice. How much there is near a
  // spot (busy) decides, so a strong strand is left out whole, not cut where it crosses zero
  const near=new Uint8ClampedArray(BW*BH);for(let k=0;k<BW*BH;k++)near[k]=Math.min(255,8*Math.abs(luma[k]-low[k]));blurOver(near,BW,BH,Math.max(1,Math.round(.02*ax)),spare);
  const fine=(px,py)=>{const k=(clamp(Math.round(py)-y0,0,BH-1))*BW+clamp(Math.round(px)-x0,0,BW-1),t=1-smooth(16,32,near[k]);return t>0?detail(px,py)*t:0;};
  let changed=false;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const ex=(x+.5-cx)/ax,ey=(y+.5-cy)/ay,rq=Math.hypot(ex,ey);if(rq<=R0)continue;
   const fb=((Math.atan2(ex,-ey)/Math.PI+1)/2)*BINS-.5,b0=(Math.floor(fb)+BINS)%BINS,b1=(b0+1)%BINS,wb=fb-Math.floor(fb);
   let rs=inverse(b0,rq)*(1-wb)+inverse(b1,rq)*wb;if(rq-rs<1e-5)continue;
   const u=gx(x),w=gy(y);rs=rq-(rq-rs)*(1-clamp(bilinear(ease,GW,GH,u,w)*1.4));if((rq-rs)*Math.max(ax,ay)<.05)continue;
   const s=rs/rq,sx=cx+ex*s*ax-.5,sy=cy+ey*s*ay-.5,su=gx(sx),sv=gy(sy),c=bilinear(carry,GW,GH,su,sv)*bilinear(thick,GW,GH,su,sv),alpha=c*(1-bilinear(front,GW,GH,u,w));if(alpha<.002)continue;
   // more strands where the roots are stretched: detail from beside the spot itself, along the hairline. (v222) It is
   // taken unstretched, and the photo's own faint grain, pulled out into stripes across the strands, gives way to it
   let add=0;const R1=r1[b0]||r1[b1]||R0+.3,zone=smooth(R0,R0+.08,rs)*(1-smooth(R1-.15,R1,rs))*v*DENSITY;
   if(zone>.01){const tx=-ey*ay,ty=ex*ax,o=SHIFT*ax/(Math.hypot(tx,ty)||1);add=zone*.5*(fine(x+tx*o,y+ty*o)+fine(x-tx*o,y-ty*o))*c*bilinear(carry,GW,GH,u,w)-.7*Math.min(1,zone/DENSITY)*fine(sx,sy);}
   const xx=clamp(sx-x0,0,BW-1),yy=clamp(sy-y0,0,BH-1),xa=Math.floor(xx),ya=Math.floor(yy),xb=Math.min(BW-1,xa+1),yb=Math.min(BH-1,ya+1),fx=xx-xa,fy=yy-ya,i=(y*W+x)*4,o=((y-y0)*BW+x-x0)*4;
   for(let ch=0;ch<3;ch++){const L=(src[(ya*BW+xa)*4+ch]*(1-fx)+src[(ya*BW+xb)*4+ch]*fx)*(1-fy)+(src[(yb*BW+xa)*4+ch]*(1-fx)+src[(yb*BW+xb)*4+ch]*fx)*fy+add;d[i+ch]=src[o+ch]+(L-src[o+ch])*alpha;}
   changed=true;
  }
  return changed;
 }
 function apply(data,W,H,maps,people){
  if(!maps?.hair||!maps.width||!maps.height||!Array.isArray(people))return false;let changed=false;
  for(const person of people)if(lift(data,W,H,maps,person))changed=true;
  return changed;
 }
 return{apply,AMAX,_analyse:analyse};
});
