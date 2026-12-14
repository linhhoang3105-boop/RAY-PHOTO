/* Bangs ("Tạo mái"): new bangs made from the person's own hair.
   - A face frame comes from the face landmarks (origin between the eyes, unit = eye distance, "up" the forehead).
     The hairline is read from the hair map going up from the brows; the side hair at mid forehead marks where
     the bangs tuck in.
   - Each style is a set of ribbons rooted just inside the hairline, each with its own end point and curve:
     ngang (blunt, just above the brows), thưa (see-through: solid at the root, thinning into loose pointed
     wisps at the brows), chéo (swept to one side), rèm (curtain: parted in the middle, sweeping out to the
     cheekbones). No ribbon reaches the eyes.
   - A ribbon is a strip of the person's real hair, traced along the photo's own strand direction close to where
     it will root (same light). Its strand detail (luminance relative to a soft local mean) is laid on the
     diffuse colour of the hair just above the hairline at that spot, plus a soft sheen band as strong as the
     hair's own highlights there. Ribbons are painted over one another, then softened as much as the photo is
     blurred, and the forehead gets a soft contact shadow under them.
   - Bangs only lie on the person's own hair or the forehead, never on a hand or sleeve in front.
   apply(data,W,H,maps,people) edits RGBA data in place and returns true when something was drawn;
   maps: {width,height,hair,hairOwners?}; people: [{face (478 landmarks, 0-1, {x,y} or [x,y]), owner,
   style 0-4 (0 none, 1 ngang, 2 thưa, 3 chéo, 4 rèm), length 0-1 (0.5 = default), side 0|1 (mirrors chéo)}]. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayHairBangs=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const STYLES=['','ngang','thua','cheo','rem'];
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
  const hair=curve(hl.map(([s],i)=>{let a=0,c=0;for(let k=-3;k<=3;k++){const j=i+k;if(j>=0&&j<hl.length){a+=hl[j][1];c++;}}return[s,a/c];}));
  // ---- hair colour just above the hairline (diffuse = 20-60th percentile by luminance), sheen, per 0.1 of width ----
  const q3=[0,0,0];
  const sampleBand=(s0,s1,v0,v1)=>{const out=[];for(let s=s0;s<=s1;s+=.02)for(let v=v0;v<v1;v+=.03){const q=toP(s,hair(s)+v);if(!inside(q)||hairAt(q[0],q[1])<.8)continue;rgb(q[0],q[1],q3);out.push([luma(q3),q3[0],q3[1],q3[2]]);}return out.sort((a,b)=>a[0]-b[0]);};
  const diffuse=px=>{if(px.length<6)return null;const lo=Math.floor(px.length*.2),hi=Math.max(lo+1,Math.floor(px.length*.6)),a=[0,0,0];for(let i=lo;i<hi;i++)for(let c=0;c<3;c++)a[c]+=px[i][c+1]/(hi-lo);return a;};
  const all=sampleBand(-1,1,.05,.55);let tgt=diffuse(all);
  if(!tgt){const wide=[];for(let s=-2.4;s<=2.4;s+=.05)for(let v=-2.4;v<3.4;v+=.05){const q=toP(s,v);if(!inside(q)||hairAt(q[0],q[1])<.8)continue;rgb(q[0],q[1],q3);wide.push([luma(q3),q3[0],q3[1],q3[2]]);}wide.sort((a,b)=>a[0]-b[0]);tgt=diffuse(wide);}
  if(!tgt)return false; // no hair to make bangs from
  const bins=[],sheen=[];
  for(let s=-1.6;s<=1.6001;s+=.1){const px=sampleBand(s-.12,s+.12,.05,.5);let b=diffuse(px)||tgt;bins.push(b);const wide=px.length>20?px:sampleBand(s-.15,s+.15,.05,.75);sheen.push(wide.length>20?clamp((wide[Math.floor(wide.length*.92)][0]/Math.max(1e-4,wide[Math.floor(wide.length*.3)][0])-1)*.4,0,2.5):.3);}
  const sm=(a,i,c)=>{let s=0,n=0;for(let k=-2;k<=2;k++){const j=i+k;if(j>=0&&j<a.length){s+=c==null?a[j]:a[j][c];n++;}}return s/n;};
  const B2=bins.map((_,i)=>[0,1,2].map(c=>sm(bins,i,c))),S2=sheen.map((_,i)=>sm(sheen,i));
  const at=(arr,s)=>{const f=clamp((s+1.6)/.1,0,arr.length-1.001),i=f|0,t=f-i;return[i,t];};
  const baseAt=(s,o)=>{const [i,t]=at(B2,s);for(let c=0;c<3;c++)o[c]=B2[i][c]*(1-t)+B2[i+1][c]*t;return o;};
  const shAt=s=>{const [i,t]=at(S2,s);return S2[i]*(1-t)+S2[i+1]*t;};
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
  const eyeGuard=f=>1-(1-smooth(eyeTop(f[0])+.08,eyeTop(f[0])+.2,f[1]))*smooth(eyeSpan+.1,eyeSpan-.04,Math.abs(f[0])),rootV=s=>hair(s)+.32;
  const overHair=style==='rem'?.7:.45;
  const len=clamp(p.length==null?.5:Number(p.length)),dv=(.5-len)*.36; // shorter (+) / longer (-)
  const ribs=[];
  if(style==='ngang')for(let L=0;L<3;L++){let s=sideL-.06;while(s<sideR+.06){const w=R_(.07,.12),s0=s+w/2+R_(-.015,.015),side=Math.sign(s0-sc),out=smooth(.7,1.05,Math.abs(s0-sc)/Math.max(.3,side<0?sc-sideL:sideR-sc));
   ribs.push({s0,sE:s0+side*.06*out,vE:browMax+.09+dv-.22*out+R_(-.01,.01),w,fs:t=>t*t,fv:t=>t,jag:.035,point:0,pinch:0,alpha:1,order:L});s+=w*.72;}}
  if(style==='thua'){const lo=sideL+.1,hi=sideR-.1;
   for(let L=0;L<2;L++){let s=lo-.04;while(s<hi+.04){const w=R_(.07,.11),s0=s+w/2;ribs.push({s0,sE:s0+R_(-.03,.03),vE:browTop(s0)+.07+dv+R_(-.02,.02),w,fs:t=>t,fv:t=>t,jag:.18,point:.08,pinch:.15,afun:(u,t)=>1-.72*smooth(.22,.85,t)*(.55+.45*vn(u*9+L*5)),alpha:1,order:0});s+=w*.75;}}
   let s=lo;while(s<hi){const w=R_(.045,.09),s0=s+w/2,side=Math.sign(s0-sc),out=smooth(.55,1,Math.abs(s0-sc)/Math.max(.3,side<0?sc-lo:hi-sc));
    ribs.push({s0,sE:s0+side*.1*out+R_(-.05,.05),vE:browTop(s0)-.02+dv-.22*out+R_(-.05,.05),w,fs:t=>t*t,fv:t=>t,jag:.1,point:.22,pinch:.55,wig:R_(-.03,.03),afun:(u,t)=>1-.35*smooth(.5,1,t),alpha:R_(.65,.85),order:1});s+=w*R_(1.6,2.8);}}
  if(style==='cheo'){const part=sc-.45*half,far=sideR+.08,top=hair(part)-.3;
   for(let L=0;L<3;L++){let s=part-.04;while(s<sideR+.02){const w=R_(.07,.12),s0=s+w/2+R_(-.015,.015),k=clamp((s0-part)/(far-part));
    const sE=Math.min(far+.04,s0+.3+(far-s0)*.85)-R_(0,.08)*k,f=clamp((sE-part)/(far-part)),vE=top+(browTop(Math.min(sE,sc+half))-.12+dv-top)*Math.pow(f,.9)+R_(-.05,.02)*(.4+k); // the far ends fan out a little
    ribs.push({s0,sE,vE,w,fs:t=>Math.pow(Math.sin(t*Math.PI/2),1.3),fv:t=>Math.pow(t,1.1),jag:.1,point:.18,pinch:.45,alpha:1,order:L+k});s+=w*.7;}}}
  if(style==='rem')for(const side of [-1,1])for(let L=0;L<3;L++){const edge=side<0?sideL:sideR,span=Math.abs(edge-sc)+.06;let a=.03;
   while(a<span){const w=R_(.07,.12),ac=a+w/2,u=clamp(ac/span),s0=sc+side*ac,sE=sc+side*half*(.74+.38*u),vE=browTop(sE)+.03+(eyeTop(sE)-.55-browTop(sE)-.03)*Math.pow(u,.9)+dv*1.4+R_(-.02,.02);
    ribs.push({s0,sE,vE,w,fs:t=>1-Math.pow(1-t,1.8),fv:t=>Math.pow(t,.95),jag:.1,point:.16,pinch:.4,alpha:1,order:L-u});a+=w*.72;}}
  if(!ribs.length)return false;
  ribs.sort((a,b)=>a.order-b.order||a.s0-b.s0);
  const path=(R,t)=>{const vR=rootV(R.s0);return[R.s0+(R.sE-R.s0)*R.fs(t)+(R.wig||0)*Math.sin(Math.PI*t),vR+(R.vE-vR)*R.fv(t)];};
  // where a bang may lie: own hair, or the forehead between the brows and the hairline
  const fade=s=>smooth(-.02,.1,Math.min(s-(sideL-.08),(sideR+.08)-s));
  const onHead=(x,y,f)=>{const h=hairAt(x,y);if(h>.45)return 1;const u=Math.abs(f[0]-sc)/half,fore=smooth(1.12,1,u)*smooth(hair(f[0])+.12,hair(f[0])+.02,f[1])*smooth(browTop(f[0])-.45,browTop(f[0])-.25,f[1]);return Math.max(smooth(.15,.45,h),fore);};
  // ---- render box: the ribbons' extent ----
  let rx0=W,ry0=H,rx1=0,ry1=0;for(const R of ribs){const pad=R.w*D+4;for(let k=0;k<=12;k++){const q=toP(...path(R,k/12));rx0=Math.min(rx0,q[0]-pad);ry0=Math.min(ry0,q[1]-pad);rx1=Math.max(rx1,q[0]+pad);ry1=Math.max(ry1,q[1]+pad);}}
  const shPad=Math.ceil(D*.12);rx0=Math.max(0,Math.floor(rx0-shPad));ry0=Math.max(0,Math.floor(ry0-shPad));rx1=Math.min(W-1,Math.ceil(rx1+shPad));ry1=Math.min(H-1,Math.ceil(ry1+shPad));
  const RW=rx1-rx0+1,RH=ry1-ry0+1;if(RW<4||RH<4)return false;const RN=RW*RH,col=new Float32Array(RN*3),al=new Float32Array(RN);
  const bc=[0,0,0];let drawn=0;
  for(const R of ribs){
   let plen=0,prev=toP(...path(R,0));for(let k=1;k<=40;k++){const q=toP(...path(R,k/40));plen+=Math.hypot(q[0]-prev[0],q[1]-prev[1]);prev=q;}
   const wr=Math.max(style==='thua'?4:3,Math.round(R.w*D)),n=Math.round(plen*1.02)+2,rib=trace(n,wr,[R.s0,rootV(R.s0)]);if(!rib)continue;
   const tone=.94+.12*rnd(),tip=new Float32Array(wr);
   for(let a=0;a<wr;a++){const o=Math.abs((a-(wr-1)/2)/(wr/2)),sg=R.s0+(a-(wr-1)/2)/D;tip[a]=1-R.point*Math.pow(o,1.3)-R.jag*(.6*vn(sg*D/3.5)+.25*vn(sg*D/11+3)+.15*hsh(a*31+drawn*977));}
   // this ribbon's own splat buffer over its bounding box
   let qx0=1e9,qy0=1e9,qx1=-1e9,qy1=-1e9;for(let k=0;k<=12;k++){const q=toP(...path(R,k/12));qx0=Math.min(qx0,q[0]);qy0=Math.min(qy0,q[1]);qx1=Math.max(qx1,q[0]);qy1=Math.max(qy1,q[1]);}
   const pad=wr+3;qx0=Math.max(rx0,Math.floor(qx0-pad));qy0=Math.max(ry0,Math.floor(qy0-pad));qx1=Math.min(rx1,Math.ceil(qx1+pad));qy1=Math.min(ry1,Math.ceil(qy1+pad));
   const QW=qx1-qx0+1,QH=qy1-qy0+1;if(QW<2||QH<2)continue;const rc=new Float32Array(QW*QH*3),rw=new Float32Array(QW*QH);
   for(let l=0;l<n;l++){const t=l/(n-1),pp=toP(...path(R,t)),pn=toP(...path(R,Math.min(1,t+1/n)));let tx=pn[0]-pp[0],ty=pn[1]-pp[1];const tl=Math.hypot(tx,ty)||1;tx/=tl;ty/=tl;
    const sl=Math.min(rib.L-1,Math.round(l*(rib.L-1)/(n-1)));
    for(let a=0;a<wr;a++){const tT=tip[a];if(t>tT)continue;const oa=a-(wr-1)/2,o=oa*(1-(R.pinch||0)*clamp(wr/7)*smooth(.45,1,t/Math.max(.2,tT)));
     const x=pp[0]-ty*o,y=pp[1]+tx*o;if(x<qx0||y<qy0||x>=qx1||y>=qy1)continue;const f=toF(x,y),eg=eyeGuard(f);if(eg<.01)continue;
     const aw=smooth(0,Math.max(1.5,wr*.22),wr/2-Math.abs(oa))*smooth(0,.28,t)*(1-smooth(tT-.06,tT,t))*fade(f[0])*eg*(R.afun?R.afun(f[0],t):1);if(aw<.01)continue;const h0=hairAt(x,y),head=h0>.45?1:onHead(x,y,f);
     // over the person's own hair the bangs blend with what is there, so a lighting mismatch never reads as a patch
     const aw2=aw*head*(1-overHair*h0*smooth(.25,.5,t));if(aw2<.01)continue;
     baseAt(f[0],bc);const g=Math.max(.05,1+rib.hf[sl*wr+a])*tone*(1+shAt(f[0])*Math.exp(-Math.pow((t-.27-.1*(vn(f[0]*2.3+11)-.5))/.085,2))*(.35+.65*vn(f[0]*5+3)));
     const xl=x-qx0,yl=y-qy0,xi=xl|0,yi=yl|0,fx=xl-xi,fy=yl-yi;
     for(let j=0;j<4;j++){const dx=j&1,dy=j>>1,w=(dx?fx:1-fx)*(dy?fy:1-fy)*aw2,k=(yi+dy)*QW+xi+dx;rw[k]+=w;rc[k*3]+=w*bc[0]*g;rc[k*3+1]+=w*bc[1]*g;rc[k*3+2]+=w*bc[2]*g;}}}
   // paint this ribbon over the ones before ('over', premultiplied)
   for(let y=0;y<QH;y++)for(let x=0;x<QW;x++){const k=y*QW+x,w=rw[k];if(w<1e-3)continue;const a=Math.min(1,w)*R.alpha,K=(y+qy0-ry0)*RW+x+qx0-rx0;for(let c=0;c<3;c++)col[K*3+c]=col[K*3+c]*(1-a)+rc[k*3+c]/w*a;al[K]=al[K]*(1-a)+a;}
   drawn++;
  }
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
   const sd=sh[clamp(y-dn[1],0,RH-1)*RW+clamp(x-dn[0],0,RW-1)];if(a<.002&&sd<.01)continue;const shade=1-.38*sd*(1-hairAt(X,Y));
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
