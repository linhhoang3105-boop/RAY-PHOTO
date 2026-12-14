/* Bangs ("Tạo mái"): new bangs made from the person's own hair, as fine strands gathered into soft locks.
   - A face frame comes from the face landmarks (origin between the eyes, unit = eye distance, "up" the forehead).
     The hairline is read from the hair map going up from the brows (a narrow parting is not taken for the
     hairline, but strands root above it); the side hair at mid forehead marks where the bangs tuck in.
   - Each style is a set of locks (clumps). A lock is a bundle of fine strands sharing one guide curve: they
     spread over the lock's width at the root, gather towards its tip and stop a little short of it at random,
     so a lock thins out into soft points. Neighbouring locks sway together, so no gaps open between them;
     the locks root inside the person's own hair but are drawn only from its edge down: they come out from under
     the hair at the hairline, dense there, the head's roundness bows the outer locks out, and the ends turn a little.
     ngang (full, ending just above the brows in a short wispy edge), thưa (see-through "air" bangs: dense where they leave the hair, fading softly, then single
     hairs side by side that wave a little and curl in at the ends, so the ends are rounded and soft, never
     points; a few fly loose; wisps frame the face), chéo (swept to one side, the lower edge made of tips), rèm (curtain:
     parted in the middle, an arch from the brows out to the cheekbones). Nothing ends over the eyes.
   - Colour: the diffuse colour of the hair just above the hairline at that spot (sunlit patches and dark things
     caught in the hair map, like a black sleeve, tamed towards the hair's median colour; shaded hanging side hair darkens it only a little), brought up to
     the hair's mean brightness, times real strands: strips of the person's own hanging side hair, traced along its
     flow, each pixel kept relative to its strip's soft mean, so every strand carries the real hair's own
     highlights and texture (its tint halved, so a cool sheen does not streak the bangs); plus the forehead's own light and shade under it.
   - The ends are softer than the roots, the layer is softened as much as the photo is blurred, it is never drawn
     over the person's own hair (only over its soft edge), and the forehead gets a soft contact shadow.
   - Bangs only lie on the edge of the person's own hair, the forehead and (framing wisps) the sides of the face, never on
     a hand or sleeve in front.
   apply(data,W,H,maps,people) edits RGBA data in place and returns true when something was drawn;
   maps: {width,height,hair,hairOwners?}; people: [{face (478 landmarks, 0-1, {x,y} or [x,y]), owner,
   style 0-4 (0 none, 1 ngang, 2 thưa, 3 chéo, 4 rèm), length 0-1 (0.5 = default), side 0|1 (mirrors chéo)}]. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayHairBangs=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const STYLES=['','ngang','thua','cheo','rem'];
 const EXP=new Float32Array(1025);for(let i=0;i<=1024;i++)EXP[i]=Math.exp(-(i+.5)/128); // exp(-x), x in [0,8)
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const LIN=new Float32Array(256);for(let i=0;i<256;i++){const x=i/255;LIN[i]=x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}
 const gam=v=>255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055);
 const hsh=i=>{let s=(i*374761393+668265263)>>>0;s=Math.imul(s^s>>>13,1274126177)>>>0;return((s^s>>>16)>>>0)/4294967296;};
 const vn=x=>{const i=Math.floor(x),f=x-i,t=f*f*(3-2*f);return hsh(i)*(1-t)+hsh(i+1)*t;};
 const rng=seed=>{let s=(seed>>>0)||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296;};};
 function box(a,w,h,r,t,o){t=t||new Float32Array(w*h);o=o||new Float32Array(w*h);if(r<1){o.set(a);return o;}const n=2*r+1;
  for(let y=0;y<h;y++){const row=y*w;let s=0;for(let x=-r;x<=r;x++)s+=a[row+clamp(x,0,w-1)];for(let x=0;x<w;x++){t[row+x]=s/n;s+=a[row+Math.min(w-1,x+r+1)]-a[row+Math.max(0,x-r)];}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[clamp(y,0,h-1)*w+x];for(let y=0;y<h;y++){o[y*w+x]=s/n;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x];}}
  return o;}
 const pt=(f,i,W,H)=>{const q=f[i];return Array.isArray(q)?[q[0]*W,q[1]*H]:[q.x*W,q.y*H];};
 // face frame; `mirror` flips the across axis so a one-sided style can sweep either way
 function frame(face,W,H,mirror){
  const avg=ids=>{let x=0,y=0;for(const i of ids){const q=pt(face,i,W,H);x+=q[0]/ids.length;y+=q[1]/ids.length;}return[x,y];};
  const eL=avg([33,133]),eR=avg([263,362]),O=[(eL[0]+eR[0])/2,(eL[1]+eR[1])/2],D=Math.hypot(eR[0]-eL[0],eR[1]-eL[1])||1;
  let e=[(eR[0]-eL[0])/D,(eR[1]-eL[1])/D];const n=[e[1],-e[0]];if(mirror)e=[-e[0],-e[1]];
  const toF=(x,y)=>{const dx=x-O[0],dy=y-O[1];return[(dx*e[0]+dy*e[1])/D,(dx*n[0]+dy*n[1])/D];};
  const toP=(s,v)=>[O[0]+D*(s*e[0]+v*n[0]),O[1]+D*(s*e[1]+v*n[1])];
  const fl=i=>{const q=pt(face,i,W,H);return toF(q[0],q[1]);};
  return{O,D,e,n,toF,toP,fl};
 }
 const curve=pts=>{pts=pts.slice().sort((a,b)=>a[0]-b[0]);return s=>{if(s<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(s<=pts[i][0]){const t=(s-pts[i-1][0])/((pts[i][0]-pts[i-1][0])||1);return pts[i-1][1]*(1-t)+pts[i][1]*t;}return pts[pts.length-1][1];};};
 const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
 const BROWS=[70,63,105,66,107,300,293,334,296,336],LIDS=[33,246,161,160,159,158,157,173,133,362,398,384,385,386,387,388,466,263];

 function bangs(data,W,H,maps,p,style,index){
  const MW=maps.width,MH=maps.height,hairMap=maps.hair,own=maps.hairOwners,owner=Number(p.owner)||0;
  const F=frame(p.face,W,H,(Number(p.side)||0)>.5),{O,D,toF,toP,fl}=F;if(!(D>=6))return false;
  const hairK=k=>{const o=own?own[k]:0;return(!owner||!o||o===owner)?hairMap[k]/255:0;};
  const hairAt=(x,y)=>{let u=(x+.5)*MW/W-.5,v=(y+.5)*MH/H-.5;u=u<0?0:u>MW-1?MW-1:u;v=v<0?0:v>MH-1?MH-1:v;const x0=u|0,y0=v|0,x1=x0<MW-1?x0+1:x0,y1=y0<MH-1?y0+1:y0,fx=u-x0,fy=v-y0;
   return(hairK(y0*MW+x0)*(1-fx)+hairK(y0*MW+x1)*fx)*(1-fy)+(hairK(y1*MW+x0)*(1-fx)+hairK(y1*MW+x1)*fx)*fy;};
  const inside=q=>q[0]>=1&&q[1]>=1&&q[0]<W-2&&q[1]<H-2;
  // linear rgb, bilinear
  const rgb=(x,y,o)=>{x=clamp(x,0,W-1.001);y=clamp(y,0,H-1.001);const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=(y0*W+x0)*4,j=i+4,k=i+W*4,l=k+4;
   for(let c=0;c<3;c++)o[c]=(LIN[data[i+c]]*(1-fx)+LIN[data[j+c]]*fx)*(1-fy)+(LIN[data[k+c]]*(1-fx)+LIN[data[l+c]]*fx)*fy;return o;};
  const luma=q=>.2126*q[0]+.7152*q[1]+.0722*q[2];
  const browTop=curve(BROWS.map(fl)),eyeTop=curve(LIDS.map(fl)),oval=OVAL.map(fl),v10=fl(10)[1];
  const faceSpan=v=>{let lo=1e9,hi=-1e9;for(let i=0;i<oval.length;i++){const a=oval[i],b=oval[(i+1)%oval.length];if((a[1]-v)*(b[1]-v)<=0&&a[1]!==b[1]){const s=a[0]+(b[0]-a[0])*(v-a[1])/(b[1]-a[1]);lo=Math.min(lo,s);hi=Math.max(hi,s);}}return lo<hi?[lo,hi]:[-1,1];};
  // hairline: first hair going up from the brows; where none, the face outline top
  const hl=[];for(let s=-1.6;s<=1.6001;s+=.05){let hv=null;for(let v=browTop(s)+.08;v<3.2;v+=.02){const q=toP(s,v);if(!inside(q))break;if(hairAt(q[0],q[1])>.5){hv=v;break;}}const fb=v10+.1-.35*s*s;hl.push([s,hv==null?fb:Math.min(hv,fb+.6)]);}
  // a narrow parting is not the hairline (opening), but the bangs must start above it (hairTop: the highest skin nearby)
  const hairTop=curve(hl.map(([s],i)=>[s,Math.max(...hl.slice(Math.max(0,i-2),i+3).map(h=>h[1]))]));
  {const v=hl.map(h=>h[1]),r=3,er=v.map((_,i)=>Math.min(...v.slice(Math.max(0,i-r),i+r+1)));for(let i=0;i<hl.length;i++)hl[i][1]=Math.max(...er.slice(Math.max(0,i-r),i+r+1));}
  const hair=curve(hl.map(([s],i)=>{let a=0,c=0;for(let k=-3;k<=3;k++){const j=i+k;if(j>=0&&j<hl.length){a+=hl[j][1];c++;}}return[s,a/c];}));
  // ---- hair colour just above the hairline (diffuse = 20-60th percentile by luminance), per 0.1 of width ----
  const q3=[0,0,0];
  const sampleBand=(s0,s1,v0,v1)=>{const out=[];for(let s=s0;s<=s1;s+=.02)for(let v=v0;v<v1;v+=.03){const q=toP(s,hair(s)+v);if(!inside(q)||hairAt(q[0],q[1])<.8)continue;rgb(q[0],q[1],q3);out.push([luma(q3),q3[0],q3[1],q3[2]]);}return out.sort((a,b)=>a[0]-b[0]);};
  const diffuse=px=>{if(px.length<6)return null;const lo=Math.floor(px.length*.2),hi=Math.max(lo+1,Math.floor(px.length*.6)),a=[0,0,0];for(let i=lo;i<hi;i++)for(let c=0;c<3;c++)a[c]+=px[i][c+1]/(hi-lo);return a;};
  const all=sampleBand(-1,1,.05,.55);let tgt=diffuse(all);
  if(!tgt){const wide=[];for(let s=-2.4;s<=2.4;s+=.05)for(let v=-2.4;v<3.4;v+=.05){const q=toP(s,v);if(!inside(q)||hairAt(q[0],q[1])<.8)continue;rgb(q[0],q[1],q3);wide.push([luma(q3),q3[0],q3[1],q3[2]]);}wide.sort((a,b)=>a[0]-b[0]);tgt=diffuse(wide);}
  if(!tgt)return false; // no hair to make bangs from
  const bins=[];
  for(let s=-1.6;s<=1.6001;s+=.1){const px=sampleBand(s-.12,s+.12,.05,.5);let b=diffuse(px)||tgt;bins.push(b);}
  const sm=(a,i,c)=>{let s=0,n=0;for(let k=-2;k<=2;k++){const j=i+k;if(j>=0&&j<a.length){s+=c==null?a[j]:a[j][c];n++;}}return s/n;};
  const B2=bins.map((_,i)=>[0,1,2].map(c=>sm(bins,i,c)));
  {const side=[];for(const sg of [-1,1])for(let s=1.05;s<=1.7;s+=.05)for(let v=-.9;v<.4;v+=.05){const q=toP(sg*s,v);if(!inside(q)||hairAt(q[0],q[1])<.85)continue;rgb(q[0],q[1],q3);side.push([luma(q3),q3[0],q3[1],q3[2]]);}
   side.sort((a,b)=>a[0]-b[0]);const ds=diffuse(side);const med=B2.slice(6,27).map(b=>luma(b)).sort((a,b)=>a-b)[10];
   if(ds){const ls=luma(ds);if(med>1.3*ls){const k=Math.max(.7,Math.pow(1.3*ls/med,.7));for(const b of B2)for(let c=0;c<3;c++)b[c]*=k;}}
   // a sunlit patch on the crown is not the colour of bangs hanging over the face: compress anything far above the median
   const m2=B2.slice(6,27).map(b=>luma(b)).sort((a,b)=>a-b)[10];const mc=B2.slice(6,27).sort((a,b)=>luma(a)-luma(b))[10],ml=luma(mc);
   for(const b of B2){const l=luma(b);if(l>1.5*m2){const l2=1.5*m2*Math.pow(l/(1.5*m2),.4),w=smooth(1.2,2.5,l/m2);for(let c=0;c<3;c++)b[c]=l2*((1-w)*b[c]/l+w*mc[c]/ml);}
    // nor is something dark caught in the hair map (a black sleeve or hat over the hairline): lift it to the median
    else if(l<m2/1.8){const l2=m2/1.8*Math.pow(l/(m2/1.8),.4),w=smooth(1.8,3.5,m2/Math.max(1e-5,l));for(let c=0;c<3;c++)b[c]=l2*((1-w)*b[c]/Math.max(1e-5,l)+w*mc[c]/ml);}}}
  const at=(arr,s)=>{const f=clamp((s+1.6)/.1,0,arr.length-1.001),i=f|0,t=f-i;return[i,t];};
  const baseAt=(s,o)=>{const [i,t]=at(B2,s);for(let c=0;c<3;c++)o[c]=B2[i][c]*(1-t)+B2[i+1][c]*t;return o;};
  // ---- strand direction on a coarse grid (about 80 px per eye distance) over the head ----
  const corners=[[-3,-3.5],[3,-3.5],[3,3.6],[-3,3.6]].map(([s,v])=>toP(s,v));
  const bx0=Math.max(0,Math.floor(Math.min(...corners.map(q=>q[0])))),bx1=Math.min(W-1,Math.ceil(Math.max(...corners.map(q=>q[0])))),by0=Math.max(0,Math.floor(Math.min(...corners.map(q=>q[1])))),by1=Math.min(H-1,Math.ceil(Math.max(...corners.map(q=>q[1]))));
  if(bx1-bx0<4||by1-by0<4)return false;
  const fS=Math.min(1,80/D),GW=Math.max(3,Math.ceil((bx1-bx0+1)*fS)),GH=Math.max(3,Math.ceil((by1-by0+1)*fS)),GN=GW*GH,Lg=new Float32Array(GN),Cg=new Float32Array(GN);
  for(let y=by0;y<=by1;y++){const gy=Math.min(GH-1,((y-by0)*fS)|0);for(let x=bx0;x<=bx1;x++){const i=(y*W+x)*4,k=gy*GW+Math.min(GW-1,((x-bx0)*fS)|0);Lg[k]+=.299*data[i]+.587*data[i+1]+.114*data[i+2];Cg[k]++;}}
  for(let k=0;k<GN;k++)Lg[k]/=Math.max(1,Cg[k]);
  const J1=new Float32Array(GN),J2=new Float32Array(GN),J3=new Float32Array(GN);
  for(let y=1;y<GH-1;y++)for(let x=1;x<GW-1;x++){const i=y*GW+x,gx=(Lg[i+1]-Lg[i-1])/2,gy=(Lg[i+GW]-Lg[i-GW])/2;J1[i]=gx*gx;J2[i]=gx*gy;J3[i]=gy*gy;}
  const tr=Math.max(1,Math.round(80*Math.min(1,D*fS/80)*.03)),tmp=new Float32Array(GN),A1=box(box(J1,GW,GH,tr,tmp),GW,GH,tr),A2=box(box(J2,GW,GH,tr,tmp),GW,GH,tr),A3=box(box(J3,GW,GH,tr,tmp),GW,GH,tr);
  const dirAt=(x,y)=>{const i=clamp(Math.round((y-by0)*fS),0,GH-1)*GW+clamp(Math.round((x-bx0)*fS),0,GW-1),a=A1[i],b=A2[i],c=A3[i],th=.5*Math.atan2(2*b,a-c)+Math.PI/2,l=Math.sqrt((a-c)*(a-c)+4*b*b);return[Math.cos(th),Math.sin(th),l/(a+c+1e-6)];};
  // ---- donor ribbons: real hair traced along its flow, near the root first ----
  const rndD=rng(9187+index*131+style.length*17);
  function trace(len,wr,near){
   for(let tries=0;tries<500;tries++){
    let s=(rndD()*2-1)*2.6,v=-2.5+rndD()*5.5;if(near&&tries<250){const r=.25+.9*tries/250;s=near[0]+(rndD()*2-1)*r;v=near[1]+rndD()*r*1.2;}
    const q=toP(s,v);if(!inside(q))continue;if(Math.hypot(s/1.15,(v-.1)/1.75)<1)continue;
    let ok=true;for(const [ox,oy] of [[0,0],[wr,0],[-wr,0],[0,wr],[0,-wr]])if(hairAt(q[0]+ox,q[1]+oy)<.85){ok=false;break;}if(!ok)continue;
    let [dx,dy,co]=dirAt(q[0],q[1]);if(co<.25)continue;if(dx*-F.n[0]+dy*-F.n[1]<0){dx=-dx;dy=-dy;}
    const cl=[];let x=q[0],y=q[1],px=dx,py=dy;
    for(let k=0;k<len;k++){const d=dirAt(x,y);let qx=d[0],qy=d[1];if(qx*px+qy*py<0){qx=-qx;qy=-qy;}px=px*.7+qx*.3;py=py*.7+qy*.3;const l=Math.hypot(px,py);px/=l;py/=l;
     if(x<1||y<1||x>W-2||y>H-2||hairAt(x+py*wr/2,y-px*wr/2)<.6||hairAt(x-py*wr/2,y+px*wr/2)<.6)break;const f=toF(x,y);if(Math.hypot(f[0]/1.1,(f[1]-.1)/1.7)<1)break;cl.push(x,y,px,py);x+=px;y+=py;}
    const L=cl.length/4;if(L<len*.55)continue;
    const lum=new Float32Array(L*wr),c=[0,0,0];
    for(let l=0;l<L;l++){const cx=cl[l*4],cy=cl[l*4+1],tx=cl[l*4+2],ty=cl[l*4+3];for(let a=0;a<wr;a++){const o=a-(wr-1)/2;rgb(cx-ty*o,cy+tx*o,c);lum[l*wr+a]=luma(c);}}
    // strand detail only: luminance relative to a soft local mean; the bang's shading comes from the base colour
    const r1=Math.max(2,Math.round(.035*D)),t1=new Float32Array(L*wr),lp=box(box(lum,wr,L,r1,t1),wr,L,r1,t1,new Float32Array(L*wr)),hf=new Float32Array(L*wr);let s2=0;
    for(let i=0;i<L*wr;i++){hf[i]=clamp(lum[i]/Math.max(1e-4,lp[i])-1,-.85,1.6);s2+=hf[i]*hf[i];}
    if(Math.sqrt(s2/(L*wr))>.9)continue;
    return{L,hf};}
   return null;}
  // ---- style layout (face units) ----
  const rnd=rng(4219+index*977+style.length*31),R_=(a,b)=>a+rnd()*(b-a);
  const sp=faceSpan(browTop(0)),half=Math.max(.4,(sp[1]-sp[0])/2),sc=(sp[0]+sp[1])/2;
  const vMid=browTop(0)+.35;let sideL=sp[0],sideR=sp[1];
  for(let s=sc;s>sp[0]-.4;s-=.02){const q=toP(s,vMid);if(inside(q)&&hairAt(q[0],q[1])>.5){sideL=s;break;}}
  for(let s=sc;s<sp[1]+.4;s+=.02){const q=toP(s,vMid);if(inside(q)&&hairAt(q[0],q[1])>.5){sideR=s;break;}}
  const wide=style==='rem'?1:.78;sideL=clamp(sideL,sc-half*1.15,sc-half*wide);sideR=clamp(sideR,sc+half*wide,sc+half*1.15);
  const browMax=Math.max(...[-.5,-.25,0,.25,.5].map(browTop)),eyeSpan=Math.max(Math.abs(fl(33)[0]),Math.abs(fl(263)[0]))+.06;
  // never over the eyes: fades out just above the lids, only across the eyes' width
  const eyeGuard=f=>1-(1-smooth(eyeTop(f[0])+.08,eyeTop(f[0])+.2,f[1]))*smooth(eyeSpan+.1,eyeSpan-.04,Math.abs(f[0])),rootV=s=>Math.max(hair(s)+.25,hairTop(s)+.12);
  const len=clamp(p.length==null?.5:Number(p.length)),dv=(.5-len)*.36; // shorter (+) / longer (-)
  // Each style is a set of locks (clumps). A lock is a bundle of fine strands sharing one guide curve: the strands
  // spread over the lock's width at the root and gather towards its tip (pinch), and each stops a little short of
  // the tip at random (taper), so a lock thins out into soft points and the forehead shows between locks.
  const locks=[];
  // o: s0 root, sE/vE tip, w width; shape fs/fv easings, bow sideways sag; pinch, taper (share of the length over
  // which strands stop), alpha; frame: may lie on the sides of the face. Each lock gets its own small variations.
  const lock=o=>{const L=Object.assign({fs:t=>t*t,fv:t=>t,bow:0,pinch:.4,taper:.2,alpha:.7,layer:0,frame:false,vary:.2},o);if(L.taperAbs)L.taper=Math.min(L.taper,L.taperAbs/Math.max(.1,rootV(L.s0)-L.vE));L.rv=.12*rnd();L.curl=(rnd()-.5)*(L.curlA||.05);L.sE+=(rnd()-.5)*.05;L.a0=L.alpha*(1-L.vary*.5);L.alpha*=1-L.vary*rnd();L.sway=(vn(L.s0*4+L.layer*3.7+11)-.5)*.05+(rnd()-.5)*.01;locks.push(L);};
  const outAt=(s,lo,hi)=>{const side=Math.sign(s-sc)||1;return smooth(lo,hi,Math.abs(s-sc)/Math.max(.3,side<0?sc-sideL:sideR-sc));};
  const lerp=(a,b,t)=>a+(b-a)*t;
  if(style==='ngang'){for(let L=0;L<2;L++){let s=sideL-.05+L*.03;while(s<sideR+.05){const w=R_(.06,.12),s0=s+w/2,side=clamp((s0-sc)/.25,-1,1),out=outAt(s0,.55,1.05);
    lock({s0,sE:s0+side*.06*out+R_(-.015,.015),vE:browMax+.08+dv-.16*out*out-.03*L+.07*(vn(s0*6+17)-.5)+R_(-.025,.025),w,fs:t=>t*t,fv:t=>t,pinch:.04+.05*L,taper:.5,taperAbs:.12+.03*L,tp:1.6,edge:.1,alpha:.97-.1*L,layer:L,vary:.06});s+=w*R_(.6,.75);}}}
  if(style==='thua'){const lo=sideL+.04,hi=sideR-.04;
   // air bangs: thin and see-through. Strands fan out a little towards the ends instead of gathering into
   // points, stop at many lengths with long soft fades, turn at the tips and drift across each other, and a
   // few fly loose, so the fringe reads light and airy, never spiky
   const air={jit:1,fs:t=>t*t,fv:t=>1-Math.pow(1-t,1.25),tp:1.3,tipThin:0,tipLen:.16,arch:.11,waA:.055,drA:.04,flyP:.14,vary:.15};
   // dense and short at the root, so no scalp shows where the bangs leave the head
   {let s=lo-.02;while(s<hi+.02){const w=R_(.1,.15),s0=s+w/2,side=clamp((s0-sc)/.25,-1,1),out=outAt(s0,.4,1),hv=hair(s0),vT=browTop(s0)+.05+dv-.18*out*out;
     lock({...air,s0,sE:s0+side*(.01+.05*out),vE:hv-(hv-vT)*R_(.5,.62),w,pinch:0,taper:.15,tipLen:.45,tipA:1,edge:.2,alpha:.92,layer:-1,flyP:.05,curlA:.03});s+=w*R_(.55,.7);}}
   // soft locks, overlapping: the forehead shows between single hairs, not between spikes
   {let s=lo-.02;while(s<hi+.02){const w=R_(.07,.13),s0=s+w/2,side=clamp((s0-sc)/.25,-1,1),out=outAt(s0,.4,1),mid=smooth(.12,0,Math.abs(s0-sc));
     lock({...air,s0,sE:s0+side*(.015+.05*out)+R_(-.02,.02),vE:browTop(s0)+.04+dv-.18*out*out+.04*mid+.06*(vn(s0*2.2+5)-.5)+R_(-.008,.008),w,bow:R_(-.03,.03),pinch:R_(-.03,.03),taper:R_(.22,.3),edge:.12,alpha:R_(.62,.72),sparse:2.1,curlA:.12,layer:0});s+=w*R_(.62,.8);}}
   // wisps in between, a little shorter and lighter
   {let s=lo+.04;while(s<hi-.02){const w=R_(.03,.06),s0=s,side=clamp((s0-sc)/.25,-1,1),out=outAt(s0,.4,1);
     lock({...air,s0,sE:s0+side*(.015+.05*out)+R_(-.03,.03),vE:browTop(s0)+.07+dv-.18*out*out+.04*smooth(.12,0,Math.abs(s0-sc))+.06*(vn(s0*2.2+5)-.5)+R_(-.015,.015),w,bow:R_(-.03,.03),pinch:R_(-.03,.03),taper:R_(.25,.35),edge:.15,alpha:R_(.45,.58),sparse:2.4,curlA:.12,flyP:.22,layer:1});s+=R_(.08,.2);}}
   // pieces that frame the face from the temples down past the cheekbones, ends turning in towards the face
   for(const side of [-1,1])for(let k=0;k<2;k++){const s0=sc+side*(eyeSpan-.1+.08*k+R_(-.02,.02)),w=R_(.07,.1);
    lock({...air,s0,sE:sc+side*(eyeSpan+.14+.06*k),vE:eyeTop(sc+side*eyeSpan)-.75-.3*k+dv*1.5+R_(-.06,.06),w,fs:t=>Math.sqrt(t),bow:side*.035,pinch:-.1,taper:.5,edge:.45,alpha:.65,curlA:0,layer:1,frame:true});locks[locks.length-1].curl=-side*.06;}}
  if(style==='cheo'){const part=sc-.45*half,far=sideR+.06,v0=browTop(part)+.32,v1=browTop(Math.min(far,sc+half))-.1;
   // swept locks: the nearer to the part, the shorter the sweep, so the lower edge is made of tips, not of one lock
   for(let L=0;L<2;L++){let s=part-.04;while(s<sideR+.02){const w=R_(.07,.11),s0=s+w/2,sE=Math.min(far+.02,s0+R_(.5,.75)),f=clamp((sE-part)/(far-part));
    lock({s0,sE,vE:lerp(v0,v1,Math.pow(f,1.1))+dv+R_(-.04,.03),w,fs:t=>1-Math.pow(1-t,1.35),fv:t=>Math.pow(t,.9),pinch:.18,taper:.35,tp:1.3,edge:.15,alpha:.9-.1*L,layer:L});s+=w*R_(.55,.7);}}
   // a few short locks falling the other way from the part
   for(let k=0;k<3;k++){const s0=part-.04-.07*k,w=R_(.05,.08);lock({s0,sE:s0-R_(.1,.2),vE:browTop(s0)+.35+dv+R_(-.04,.04),w,fs:t=>1-Math.pow(1-t,1.6),fv:t=>Math.pow(t,1.2),pinch:.5,taper:.35,alpha:.6,layer:0});}}
  if(style==='rem')for(const side of [-1,1])for(let L=0;L<2;L++){const edge=side<0?sideL:sideR,span=Math.abs(edge-sc)+.06;let a=.02;
   // parted in the middle like a curtain: the inner locks fall to the brows beside the part, the outer ones sweep
   // out past the eyes to the cheekbones, so the opening is an arch and nothing ends over the eyes
   while(a<span){const w=R_(.05,.09),ac=a+w/2,u=clamp(ac/span),s0=sc+side*(.02+ac*.85),sE=sc+side*half*(.32+.82*u),d=Math.abs(sE-sc),
     deep=smooth(eyeSpan-.12,eyeSpan+.18,d),vE=browTop(sE)+.05-deep*(browTop(sE)+.05-(eyeTop(sE)-.62))+dv*(1+.4*deep)+R_(-.04,.04);
    lock({s0,sE,vE,w,fs:t=>1-Math.pow(1-t,1.7),fv:t=>Math.pow(t,1.15),pinch:.25,taper:.32+.2*(1-u),tp:1.2,edge:.15,alpha:(.84-.1*L)*(.45+.55*smooth(0,.4,u)),layer:L,frame:deep>.3});a+=w*R_(.72,.88);}}
  if(!locks.length)return false;
  const path=(R,t,o)=>{const vR=rootV(R.s0)+R.rv,rb=clamp((R.s0-sc)/Math.max(.3,half),-1,1);o[0]=R.s0+(R.sE-R.s0)*R.fs(t)+(R.bow+R.sway+(R.arch??.07)*rb*Math.abs(rb))*Math.sin(Math.PI*Math.min(1,t*.85));o[0]+=R.curl*t*t*t;o[1]=vR+(R.vE-vR)*R.fv(t);return o;};
  // ---- donor pool: strips of the person's real hair, traced along its flow near the hairline first ----
  // each donor keeps its real colour relative to its own soft mean: strands, highlights and tint of this hair
  const wr=Math.max(6,Math.round(.14*D)),pool=[],rndC=rng(5531+index*71+style.length*13);
  const traceC=(len,near)=>{for(let tries=0;tries<400;tries++){
    let s=(rndC()*2-1)*2.4,v=-2.4+rndC()*5.4;if(tries<250){const r=.25+.9*tries/250;s=near[0]+(rndC()*2-1)*r;v=near[1]+rndC()*r*1.2;}
    const q=toP(s,v);if(!inside(q)||Math.hypot(s/1.15,(v-.1)/1.75)<1)continue;let ok=true;for(const [ox,oy] of [[0,0],[wr,0],[-wr,0],[0,wr],[0,-wr]])if(hairAt(q[0]+ox,q[1]+oy)<.85){ok=false;break;}if(!ok)continue;
    let [dx,dy,co]=dirAt(q[0],q[1]);if(co<.25)continue;if(dx*-F.n[0]+dy*-F.n[1]<0){dx=-dx;dy=-dy;}
    const cl=[];let x=q[0],y=q[1],px=dx,py=dy;
    for(let k=0;k<len;k++){const d=dirAt(x,y);let qx=d[0],qy=d[1];if(qx*px+qy*py<0){qx=-qx;qy=-qy;}px=px*.7+qx*.3;py=py*.7+qy*.3;const l=Math.hypot(px,py);px/=l;py/=l;
     if(x<1||y<1||x>W-2||y>H-2||hairAt(x+py*wr/2,y-px*wr/2)<.6||hairAt(x-py*wr/2,y+px*wr/2)<.6)break;const f=toF(x,y);if(Math.hypot(f[0]/1.1,(f[1]-.1)/1.7)<1)break;cl.push(x,y,px,py);x+=px;y+=py;}
    const L=cl.length/4;if(L<len*.55)continue;
    const N=L*wr,ch=[new Float32Array(N),new Float32Array(N),new Float32Array(N)],cc=[0,0,0];
    for(let l=0;l<L;l++){const cx=cl[l*4],cy=cl[l*4+1],tx=cl[l*4+2],ty=cl[l*4+3];for(let a=0;a<wr;a++){const o=a-(wr-1)/2;rgb(cx-ty*o,cy+tx*o,cc);for(let c=0;c<3;c++)ch[c][l*wr+a]=cc[c];}}
    const r1=Math.max(4,Math.round(.45*D)),rel=new Float32Array(N*3),t1=new Float32Array(N);let s2=0;
    for(let c=0;c<3;c++){const m=box(box(ch[c],wr,L,r1,t1),wr,L,r1,t1,new Float32Array(N));for(let i=0;i<N;i++){const v2=clamp(ch[c][i]/Math.max(1e-4,m[i]),.25,2.6);rel[i*3+c]=v2;if(c===1)s2+=(v2-1)*(v2-1);}}
    if(Math.sqrt(s2/N)>.75)continue;for(let i=0;i<N;i++){const l=.2126*rel[i*3]+.7152*rel[i*3+1]+.0722*rel[i*3+2];for(let c=0;c<3;c++)rel[i*3+c]=.5*(l+rel[i*3+c]);}return{L,rel};}return null;};
  for(let k=0;k<10;k++){const sd=k%2?1:-1,r=traceC(Math.round(1.1*D)+4,[sd*(1.05+.08*(k>>1)),.5-.1*(k>>1)]);if(r)pool.push(r);}
  if(pool.length<3)for(let k=0;k<6;k++){const s=sc+(k/5-.5)*1.6*half,r=traceC(Math.round(1.1*D)+4,[s,rootV(s)]);if(r)pool.push(r);}
  // the hair's mean colour, not its darker diffuse part: real strands with their highlights average to it
  const kM=[1,1,1];{const lo2=Math.floor(all.length*.1),hi2=Math.max(lo2+1,Math.floor(all.length*.9)),m=[0,0,0],d=diffuse(all);if(d){for(let i=lo2;i<hi2;i++)for(let c=0;c<3;c++)m[c]+=all[i][c+1]/(hi2-lo2);const k=clamp(luma(m)/Math.max(1e-5,luma(d)),1,1.5);kM[0]=kM[1]=kM[2]=k;}}
  // ---- strands ----
  const sig=Math.max(.7,.0045*D),fW=sig*1.3,kS=clamp((.0045*D-.45)/.35);
  // sparse locks: on a large face the forehead shows between single hairs; on a small one (hairs under a pixel)
  // the same sparseness is fainter, more closely set hairs, so it reads as a fine see-through veil, not as bars
  const kL=.25+.75*kS;for(const R of locks){const sp=R.sparse||1,s2=1+(sp-1)*kS;R.sp=s2;R.aS=s2/sp;R.alpha=R.a0+(R.alpha-R.a0)*kL;R.edgeK=kL;} // strand half width (px) and spacing
  const strands=[];
  for(const R of locks){const nf=R.w*D/(fW*R.sp),n=Math.max(1,Math.floor(nf+rnd())),ld=pool.length?Math.floor(rnd()*pool.length):-1,lc=Math.floor(rnd()*wr);for(let j=0;j<n;j++){
   const fly=rnd()<(R.flyP||.07);strands.push({R,o:((j+.5)/n-.5+(rnd()-.5)*(R.jit||.6)/n+(fly?(rnd()-.5)*1.2:0))*R.w,tip:1-R.taper*Math.pow(rnd(),fly?.6:(R.tp||1.2)),tone:(1.03-.25*R.edgeK*Math.pow((j+.5)/n-.5,2)*4),a:(fly?.45:1)*(1-(R.edge??.45)*R.edgeK*smooth(.28,.5,Math.abs((j+.5)/n-.5))),d:ld,c:Math.min(wr-1,Math.round(j*Math.min(wr,n)/n)),ph:rnd()*6.283,fq:.6+rnd(),wa:(rnd()-.5)*(fly?Math.max(.06,2*(R.waA||0)):(R.waA||.025)),dr:(rnd()-.5)*(R.drA||.05),ord:R.layer+rnd()});}}
  strands.sort((a,b)=>a.ord-b.ord);
  const q2=[0,0],q4=[0,0];
  // each lock's guide curve, sampled once and shared by its strands (positions and unit tangents)
  const PK=48;for(const R of locks){const P=new Float32Array((PK+1)*4);for(let k=0;k<=PK;k++){path(R,k/PK,q2);P[k*4]=q2[0];P[k*4+1]=q2[1];}
   for(let k=0;k<=PK;k++){const a=Math.min(k,PK-1);let ts=P[a*4+4]-P[a*4],tv=P[a*4+5]-P[a*4+1];const l=Math.hypot(ts,tv)||1;P[k*4+2]=ts/l;P[k*4+3]=tv/l;}R.P=P;}
  const strandAt=(S,t,o)=>{const R=S.R,P=R.P,f=clamp(t)*PK,i=Math.min(PK-1,f|0),u=f-i,b=i*4;q2[0]=P[b]+(P[b+4]-P[b])*u;q2[1]=P[b+1]+(P[b+5]-P[b+1])*u;
   let ts=P[b+2]+(P[b+6]-P[b+2])*u,tv=P[b+3]+(P[b+7]-P[b+3])*u;const l=Math.hypot(ts,tv)||1;ts/=l;tv/=l;
   const off=S.o*(1+.3*(1-smooth(0,.3,t)))*(1-R.pinch*smooth(.2,1,t/S.tip))+S.wa*Math.sin(S.ph+S.fq*6.283*t)*smooth(0,.4,t)+S.dr*t*t;o[0]=q2[0]+tv*off;o[1]=q2[1]-ts*off;return o;};
  // ---- render box: the locks' extent ----
  let rx0=W,ry0=H,rx1=0,ry1=0;const qq=[0,0];
  for(const R of locks){const pad=R.w*D+4;for(let k=0;k<=12;k++){const q=toP(...path(R,k/12,qq));rx0=Math.min(rx0,q[0]-pad);ry0=Math.min(ry0,q[1]-pad);rx1=Math.max(rx1,q[0]+pad);ry1=Math.max(ry1,q[1]+pad);}}
  const shPad=Math.ceil(D*.12);rx0=Math.max(0,Math.floor(rx0-shPad));ry0=Math.max(0,Math.floor(ry0-shPad));rx1=Math.min(W-1,Math.ceil(rx1+shPad));ry1=Math.min(H-1,Math.ceil(ry1+shPad));
  const RW=rx1-rx0+1,RH=ry1-ry0+1;if(RW<4||RH<4)return false;const RN=RW*RH,col=new Float32Array(RN*3),al=new Float32Array(RN);
  // where a strand may lie, per pixel: own hair or the forehead (all locks), the sides of the face (framing wisps)
  const fac=new Float32Array(RN*2),okCore=new Float32Array(RN),okFrame=new Float32Array(RN),h0=new Float32Array(RN),hb=new Float32Array(RN);
  for(let y=0;y<RH;y++)for(let x=0;x<RW;x++)h0[y*RW+x]=hairAt(x+rx0,y+ry0);{const r=Math.max(1,Math.round(.05*D));box(box(h0,RW,RH,r,new Float32Array(RN),hb),RW,RH,r,new Float32Array(RN),hb);}
  const spans=[];for(let v=-2.2;v<=1.6;v+=.05)spans.push(faceSpan(v));const spanAt=v=>spans[clamp(Math.round((v+2.2)/.05),0,spans.length-1)];
  for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){const k=y*RW+x,X=x+rx0,Y=y+ry0,f=toF(X,Y),h=Math.max(h0[k],smooth(.55,.85,hb[k])),eg=eyeGuard(f);fac[k*2]=f[0];fac[k*2+1]=f[1];if(eg<.01)continue;
   const u=Math.abs(f[0]-sc)/half,fore=smooth(1.12,1,u)*smooth(hair(f[0])+.12,hair(f[0])+.02,f[1])*smooth(browTop(f[0])-.45,browTop(f[0])-.25,f[1]),head=h>.45?1:Math.max(smooth(.15,.45,h),fore);
   const fs=smooth(-.02,.1,Math.min(f[0]-(sideL-.08),(sideR+.08)-f[0]));okCore[k]=eg*head*fs;
   const sp2=spanAt(f[1]),edge=Math.max(sc-sp2[0],sp2[1]-sc),d=Math.abs(f[0]-sc),cheek=smooth(eyeSpan-.06,eyeSpan+.04,d)*smooth(edge+.1,edge-.02,d)*smooth(-1.9,-1.6,f[1])*smooth(browTop(f[0])+.2,browTop(f[0]),f[1]);
   okFrame[k]=eg*Math.max(head,cheek);}
  // light on the face under the bangs: the forehead's own brightness (skin only, softly) relative to its mean, so
  // bangs over a sunlit patch are brighter and over a shaded one darker
  const lit=new Float32Array(RN);{const lw=new Float32Array(RN),wt=new Float32Array(RN),t1=new Float32Array(RN),o1=new Float32Array(RN),o2=new Float32Array(RN),r=Math.max(2,Math.round(.12*D));
   for(let k=0;k<RN;k++){const X=k%RW+rx0,Y=(k/RW|0)+ry0,i=(Y*W+X)*4,w=1-smooth(.2,.6,h0[k]);wt[k]=w;lw[k]=w*(.2126*LIN[data[i]]+.7152*LIN[data[i+1]]+.0722*LIN[data[i+2]]);}
   box(box(lw,RW,RH,r,t1,o1),RW,RH,r,t1,o1);box(box(wt,RW,RH,r,t1,o2),RW,RH,r,t1,o2);let s=0,n=0;
   for(let k=0;k<RN;k++){const f0=fac[k*2],f1=fac[k*2+1];if(Math.abs(f0-sc)<.6*half&&f1>browTop(f0)+.05&&f1<hair(f0)&&wt[k]>.8&&o2[k]>.3){s+=o1[k]/o2[k];n++;}}
   const ref=n>20?s/n:0;for(let k=0;k<RN;k++)lit[k]=ref>0&&o2[k]>.05?clamp(Math.pow(o1[k]/o2[k]/ref,.5),.72,1.12):1;}
  const cov=new Float32Array(RN),cv=new Float32Array(RN*3),ct=new Float32Array(RN),stamp=new Int32Array(RN).fill(-1),touched=new Int32Array(RN);
  const bc=[0,0,0],pp=[0,0];let drawn=0;
  for(let si=0;si<strands.length;si++){const S=strands[si],R=S.R;
   let plen=0,pq=toP(R.P[0],R.P[1]);for(let k=1;k<=20;k++){const f=k/20*S.tip*PK,i=Math.min(PK-1,f|0),u=f-i,P=R.P,q=toP(P[i*4]+(P[i*4+4]-P[i*4])*u,P[i*4+1]+(P[i*4+5]-P[i*4+1])*u);plen+=Math.hypot(q[0]-pq[0],q[1]-pq[1]);pq=q;}
   const n=Math.max(4,Math.ceil(plen/Math.max(.6,sig*.8))),dn=S.d>=0?pool[S.d]:null;baseAt(S.R.s0+S.o,bc);let nt=0;
   for(let l=0;l<=n;l++){const t=l/n*S.tip;strandAt(S,t,pp);const q=toP(pp[0],pp[1]),x=q[0]-rx0,y=q[1]-ry0;
    const tl=R.tipLen||.3,ft=smooth(S.tip-tl,S.tip,t),s1=1-(R.tipThin??.5)*ft,sg=sig*s1,a=R.alpha*R.aS*S.a*smooth(-.01,.04,t)*(1-(R.tipA??.75)*ft);if(a<.01)continue;
    const di=dn?(Math.min(dn.L-1,Math.round(t*(dn.L-1)))*wr+S.c)*3:-1;
    const g=S.tone*(R.layer>0?1:.95);
    const r=Math.ceil(sg*2.2),xi=Math.round(x),yi=Math.round(y),inv=1/(2*sg*sg);
    for(let yy=yi-r;yy<=yi+r;yy++){if(yy<0||yy>=RH)continue;for(let xx=xi-r;xx<=xi+r;xx++){if(xx<0||xx>=RW)continue;const dd=(xx-x)*(xx-x)+(yy-y)*(yy-y),x2=dd*inv,c=x2<8?a*EXP[(x2*128)|0]:0;if(c<.004)continue;
     const k=yy*RW+xx;if(stamp[k]!==si){stamp[k]=si;touched[nt++]=k;cov[k]=0;}if(c>cov[k]){cov[k]=c;ct[k]=t;for(let c=0;c<3;c++)cv[k*3+c]=bc[c]*kM[c]*g*(di>=0?dn.rel[di+c]:1);}}}}
   // lay this strand over the ones before ('over', premultiplied)
   const ok=R.frame?okFrame:okCore;
   for(let m=0;m<nt;m++){const k=touched[m],a=cov[k]*ok[k];if(a<.004)continue;const lk=lit[k];for(let c=0;c<3;c++)col[k*3+c]=col[k*3+c]*(1-a)+cv[k*3+c]*lk*a;al[k]=al[k]*(1-a)+a;}
   if(nt)drawn++;
  }
  // nothing is drawn over the person's own hair: the bangs come out from under it at the hairline (they cover
  // only its soft edge), so the hair already there is never painted over and dragged down
  for(let k=0;k<RN;k++){if(al[k]<1e-4)continue;const f=1-smooth(.8,.97,hb[k]);al[k]*=f;col[k*3]*=f;col[k*3+1]*=f;col[k*3+2]*=f;}
  if(!drawn)return false;
  // soften the bangs as much as the photo itself is soft (measured at this resolution)
  {let m1=0,m2=0;const rS=rng(77+index),L=(x,y)=>{const i=(y*W+x)*4;return .299*data[i]+.587*data[i+1]+.114*data[i+2];},Lb=(x,y)=>{let s=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)s+=L(x+i,y+j);return s/25;};
   for(let k=0;k<3000;k++){const x=4+Math.floor(rS()*Math.max(1,bx1-bx0-8))+bx0,y=4+Math.floor(rS()*Math.max(1,by1-by0-8))+by0;if(x<4||y<4||x>W-5||y>H-5)continue;m1+=Math.abs(L(x+1,y)-L(x-1,y))+Math.abs(L(x,y+1)-L(x,y-1));m2+=Math.abs(Lb(x+1,y)-Lb(x-1,y))+Math.abs(Lb(x,y+1)-Lb(x,y-1));}
   const q=m1>0?m2/m1:.5,rb=Math.round(D/180*3.2*smooth(.45,.85,q));
   if(rb>=1){const ch=new Float32Array(RN),t1=new Float32Array(RN),o1=new Float32Array(RN);for(let c=0;c<3;c++){for(let i=0;i<RN;i++)ch[i]=col[i*3+c];box(ch,RW,RH,rb,t1,o1);for(let i=0;i<RN;i++)col[i*3+c]=o1[i];}box(al,RW,RH,rb,t1,o1);al.set(o1);}}
  // contact shadow on the skin just under the bangs, then the bangs over it
  const shR=Math.max(2,Math.round(D*.035)),sh=box(box(al,RW,RH,shR),RW,RH,shR),dn=[Math.round(-F.n[0]*D*.03),Math.round(-F.n[1]*D*.03)];
  let changed=false;
  for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){const k=y*RW+x,X=x+rx0,Y=y+ry0,i=(Y*W+X)*4,a=al[k];
   const sd=sh[clamp(y-dn[1],0,RH-1)*RW+clamp(x-dn[0],0,RW-1)];if(a<.002&&sd<.01)continue;const shade=1-.3*sd*(1-hairAt(X,Y));
   for(let c=0;c<3;c++){const base=LIN[data[i+c]]*shade,b=a>1e-4?col[k*3+c]/a:0;data[i+c]=gam(clamp(base*(1-a)+b*a));}changed=true;}
  return changed;
 }
 function apply(data,W,H,maps,people){
  if(!data||!maps?.hair||!(maps.width>0)||!(maps.height>0)||!Array.isArray(people))return false;let changed=false;
  people.forEach((p,i)=>{const style=STYLES[Math.round(Number(p?.style)||0)];if(!style||!p.face||p.face.length<468)return;if(bangs(data,W,H,maps,p,style,i))changed=true;});
  return changed;
 }
 return{apply,STYLES,_frame:frame};
});
