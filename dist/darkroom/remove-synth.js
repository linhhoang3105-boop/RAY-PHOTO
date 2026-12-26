/* v210: redraws the removed area with real pixels of the same photo; v246 continues what repeats with whole pieces (layout).
   The on-device model (LaMa, 512 px) decides WHAT belongs behind the person; this pass decides which real grass, rock,
   water or leaves of the photo show it, from a small copy of the photo up to its full size. Runs in a worker. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayRemoveSynth=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 // Self-contained: the same source runs in a Worker, in Node tests and as a fallback on the page.
 // data: RGBA of the photo around the hole, the hole already holding the model's drawing. hole: 1 = redraw. avoid: 1 = never copy from.
 async function redraw({width:W,height:H,data,hole,avoid=null,seed=1,maxPixels=900000,layoutMs=2500},notify=()=>{},stopped=()=>false){
  const N=W*H,t0=Date.now();if(!(W>7&&H>7)||data?.length!==N*4||hole?.length!==N)throw Error('Vùng vẽ lại chưa hợp lệ.');
  let L=W,T=H,R=-1,B=-1,count=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(hole[y*W+x]){if(x<L)L=x;if(x>R)R=x;if(y<T)T=y;if(y>B)B=y;count++;}
  if(!count)return null;
  let rnd=(seed>>>0)||1;const random=()=>{rnd^=rnd<<13;rnd^=rnd>>>17;rnd^=rnd<<5;return(rnd>>>0)/4294967296;};
  // A lone speck on a plain place (dust on water, a bird in the sky) would be stamped again and again: never copy it.
  {const z=8,cw=Math.floor(W/z),ch=Math.floor(H/z);if(cw>4&&ch>4){const peak=new Float32Array(cw*ch).fill(-1);for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){let lo=255,hi=0,known=true;for(let dy=0;dy<z&&known;dy++)for(let dx=0;dx<z;dx++){const i=(y*z+dy)*W+x*z+dx;if(hole[i]){known=false;break;}const v=.299*data[i*4]+.587*data[i*4+1]+.114*data[i*4+2];if(v<lo)lo=v;if(v>hi)hi=v;}if(known)peak[y*cw+x]=hi-lo;}
    let own=null;for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const p=peak[y*cw+x];if(p<55)continue;const v=[];for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))<2)continue;const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<cw&&Y<ch&&peak[Y*cw+X]>=0)v.push(peak[Y*cw+X]);}if(v.length<16)continue;v.sort((a,b)=>a-b);if(p<v[(v.length*.85)|0]*2.2+22)continue;
     own=own||(avoid?avoid.slice():new Uint8Array(N));for(let Y=Math.max(0,y*z-3);Y<Math.min(H,(y+1)*z+3);Y++)own.fill(1,Y*W+Math.max(0,x*z-3),Y*W+Math.min(W,(x+1)*z+3));}
    if(own)avoid=own;}}
  // ---- pyramid -------------------------------------------------------------------------------------------------------
  const span=Math.max(R-L+1,B-T+1),steps=Math.max(0,Math.min(6,Math.round(Math.log2(span/110)))),levels=[];
  function reduce(src){const w=Math.max(1,Math.ceil(src.w/2)),h=Math.max(1,Math.ceil(src.h/2)),c=new Uint8ClampedArray(w*h*3),m=new Uint8Array(w*h),a=new Uint8Array(w*h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,g=0,b=0,n=0,hh=0,aa=0;for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){const X=x*2+dx,Y=y*2+dy;if(X>=src.w||Y>=src.h)continue;const i=Y*src.w+X,k=i*src.ch;r+=src.c[k];g+=src.c[k+1];b+=src.c[k+2];n++;if(src.m[i])hh=1;if(src.a&&src.a[i])aa=1;}
    const i=y*w+x;c[i*3]=r/n;c[i*3+1]=g/n;c[i*3+2]=b/n;m[i]=hh;a[i]=aa;}return{w,h,ch:3,c,m,a};}
  levels.push({w:W,h:H,ch:4,c:data,m:hole,a:avoid});for(let k=0;k<steps;k++)levels.push(reduce(levels[k]));
  // The model's drawing at the smallest size steers tone and shape at every larger size.
  const base=levels[levels.length-1],guide=base.c.slice();
  // Texture the place should have. A model drawing is smoother than a photo, so plain colour matching would pick sky for sea
  // or a wall for leaves. Known background around the hole says how rough each colour is here; flatter sources pay for it,
  // and so does a lone speck or edge much rougher than its place.
  const gW=base.w,gH=base.h,rough=new Float32Array(gW*gH*2),want=new Float32Array(gW*gH*2);
  {const luma=(c,i)=>.299*c[i]+.587*c[i+1]+.114*c[i+2],k=levels.length-1;
   for(let y=0;y<gH;y++)for(let x=0;x<gW;x++){let s=0,q=0,n=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=gW||Y>=gH||base.m[Y*gW+X])continue;const v=luma(base.c,(Y*gW+X)*base.ch);s+=v;q+=v*v;n++;}rough[(y*gW+x)*2]=n>5?Math.sqrt(Math.max(0,q/n-s*s/n/n)):0;}
   // how rough the model itself drew the spot (a floor: it never draws rougher than the place is)
   const drawn=new Float32Array(gW*gH);for(let y=0;y<gH;y++)for(let x=0;x<gW;x++)if(base.m[y*gW+x]){let s=0,q=0,n=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=gW||Y>=gH)continue;const v=luma(base.c,(Y*gW+X)*base.ch);s+=v;q+=v*v;n++;}drawn[y*gW+x]=Math.sqrt(Math.max(0,q/n-s*s/n/n));}
   // finer grain: difference between neighbours in the photo at up to four times this size
   const f=levels[Math.max(0,k-2)],z=k-Math.max(0,k-2),fs=new Float32Array(gW*gH),fn=new Uint16Array(gW*gH);
   if(z)for(let y=0;y+1<f.h;y++)for(let x=0;x+1<f.w;x++){const i=y*f.w+x;if(f.m[i]||f.m[i+1]||f.m[i+f.w])continue;const v=luma(f.c,i*f.ch),j=(y>>z)*gW+(x>>z);fs[j]+=Math.abs(v-luma(f.c,(i+1)*f.ch))+Math.abs(v-luma(f.c,(i+f.w)*f.ch));fn[j]++;}
   const tmp=new Float32Array(gW*gH);for(let i=0;i<tmp.length;i++)tmp[i]=fn[i]?fs[i]/fn[i]:0;
   for(let y=0;y<gH;y++)for(let x=0;x<gW;x++){let s=0,n=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=gW||Y>=gH||!fn[Y*gW+X])continue;s+=tmp[Y*gW+X];n++;}rough[(y*gW+x)*2+1]=n?s/n:0;}
   const reach=Math.max(12,span/(1<<k)*.7),ring=[];let l=gW,t=gH,r=-1,b=-1;for(let i=0;i<gW*gH;i++)if(base.m[i]){const x=i%gW,y=(i-x)/gW;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
   for(let y=Math.max(0,Math.floor(t-reach));y<=Math.min(gH-1,b+reach);y++)for(let x=Math.max(0,Math.floor(l-reach));x<=Math.min(gW-1,r+reach);x++){const i=y*gW+x;if(!base.m[i]&&!(base.a&&base.a[i]))ring.push(i);}
   const every=Math.max(1,Math.floor(ring.length/1400)),known=ring.filter((_,i)=>i%every===0),near=reach*reach*.35;
   // v238: light clothes or a glow right beside the hole make the model draw the place in a tone it does not have anywhere near
   // (a road as white as the house above it), and the redraw would then fetch the house. What lies beyond the tones found
   // around, at about the same height, is drawn back towards them; a drawing that agrees with its surroundings is not touched.
   {const pull=new Float32Array(gW*gH*3),W0=ring.length?1:0;if(W0)for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){const i=y*gW+x;if(!base.m[i])continue;const o=i*base.ch;let sw=1e-9,a0=0,a1=0,a2=0;
     for(const j of known){const X=j%gW,Y=(j-X)/gW,k3=j*base.ch,dr=base.c[o]-base.c[k3],dg=base.c[o+1]-base.c[k3+1],db=base.c[o+2]-base.c[k3+2],e=(dr*dr+dg*dg+db*db)/2400+((X-x)*(X-x)*.5+(Y-y)*(Y-y)*22)/near;if(e>16)continue;const g=Math.exp(-e);sw+=g;a0+=g*dr;a1+=g*dg;a2+=g*db;}
     if(sw<1e-6)continue;a0/=sw;a1/=sw;a2/=sw;const far=Math.sqrt(a0*a0+a1*a1+a2*a2),k1=far>14?(far-14)/far:0;pull[i*3]=a0*k1;pull[i*3+1]=a1*k1;pull[i*3+2]=a2*k1;}
    for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){const i=y*gW+x;if(!base.m[i])continue;let n=0,a0=0,a1=0,a2=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=gW||Y>=gH||!base.m[Y*gW+X])continue;const q=(Y*gW+X)*3;n++;a0+=pull[q];a1+=pull[q+1];a2+=pull[q+2];}
     for(let q=0;q<base.ch&&q<3;q++)guide[i*base.ch+q]=base.c[i*base.ch+q]-[a0,a1,a2][q]/n;}
    for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){const i=y*gW+x;if(base.m[i])for(let q=0;q<3;q++)base.c[i*base.ch+q]=guide[i*base.ch+q];}}
   // The lower quarter, not the average: a kerb, a wheel or a cable on a smooth road does not make the road a rough place, while
   // leaves and water are rough all over.
   const h0=new Float32Array(64),h1=new Float32Array(64),lower=(h,all)=>{let s=0;for(let i=0;i<64;i++){s+=h[i];if(s>=all*.25)return i+(h[i]?1-(s-all*.25)/h[i]:0);}return 0;};
   for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){const i=y*gW+x;if(!base.m[i])continue;let sw=0;h0.fill(0);h1.fill(0);for(const j of known){const X=j%gW,Y=(j-X)/gW,dr=base.c[i*base.ch]-base.c[j*base.ch],dg=base.c[i*base.ch+1]-base.c[j*base.ch+1],db=base.c[i*base.ch+2]-base.c[j*base.ch+2],e=(dr*dr+dg*dg+db*db)/3000+((X-x)*(X-x)+(Y-y)*(Y-y)*16)/near;if(e>14)continue;const g=Math.exp(-e);h0[Math.min(63,rough[j*2]|0)]+=g;h1[Math.min(63,rough[j*2+1]*2|0)]+=g;sw+=g;}
    if(sw>1e-6){const s0=lower(h0,sw),s1=lower(h1,sw)/2;want[i*2]=Math.max(s0,Math.min(drawn[i],2.2*s0+4));want[i*2+1]=s1;}}}
  const OPT={guide:.08,own:60,ownk:.2,cap:5000,rough:3,height:.4,seam:.16,flat:4,ms:layoutMs};
  // v246: things that repeat (railings, windows, tiles, kerbs, waves) are continued by whole pieces of the photo. The photo itself
  // tells which shifts repeat it; a graph cut then lays a few large shifted pieces over the hole along the least visible seams.
  // Label 0 is the drawing made so far, so a place nothing in the photo fits keeps what it had.
  function layout(S,{l,t,bw,bh},est,fault){
   const {w,h,ch,c,m,a}=S,t1=Date.now(),bn=bw*bh,cells=[],id=new Int32Array(bn).fill(-1);
   for(let y=0;y<bh;y++)for(let x=0;x<bw;x++)if(m[(y+t)*w+x+l]){id[y*bw+x]=cells.length;cells.push(y*bw+x);}
   const n=cells.length;if(n<60||n>26000)return null;
   const free=i=>!m[i]&&!(a&&a[i]),I=new Float32Array(w*h*3);for(let i=0;i<w*h;i++)for(let q=0;q<3;q++)I[i*3+q]=c[i*ch+q];
   let x0=bw,x1=0,y0=bh,y1=0;for(const j of cells){const x=j%bw,y=(j-x)/bw;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
   x0+=l;x1+=l;y0+=t;y1+=t;
   // --- which shifts repeat the photo: ask rough places around the hole, in three heights
   const TAP=[[0,0],[-2,0],[2,0],[0,-2],[0,2],[-2,-2],[2,2]],pad=Math.max(14,Math.round(Math.max(x1-x0,y1-y0)*.55)),bands=3,spots=Array.from({length:bands},()=>[]);
   const texture=(x,y)=>{let s=0,q=0,k=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const i=((y+dy)*w+x+dx)*3,v=.299*I[i]+.587*I[i+1]+.114*I[i+2];s+=v;q+=v*v;k++;}return Math.sqrt(Math.max(0,q/k-s*s/k/k));};
   for(let y=Math.max(3,y0-4);y<=Math.min(h-4,y1+4);y++)for(let x=Math.max(3,x0-pad);x<=Math.min(w-4,x1+pad);x++){
    let ok=true;for(const [dx,dy]of TAP)if(!free((y+dy)*w+x+dx)){ok=false;break;}if(!ok)continue;
    spots[Math.max(0,Math.min(bands-1,Math.floor((y-y0)*bands/(y1-y0+1))))].push([x,y,texture(x,y)]);}
   const shifts=[];
   for(const list of spots){if(list.length<40)continue;
    const top=[...list].sort((p,q)=>q[2]-p[2]).slice(0,Math.ceil(list.length*.6)),step=Math.max(1,top.length/170),pick=[];for(let k=0;k<top.length;k+=step)pick.push(top[k|0]);
    const scan=(sx,sy)=>{let s=0,k=0;for(const [x,y,r]of pick){const X=x+sx,Y=y+sy;if(X<2||Y<2||X>=w-2||Y>=h-2)continue;let d=0,ok=true;for(const [dx,dy]of TAP){const i=(y+dy)*w+x+dx,j=(Y+dy)*w+X+dx;if(!free(j)){ok=false;break;}const e0=I[i*3]-I[j*3],e1=I[i*3+1]-I[j*3+1],e2=I[i*3+2]-I[j*3+2];d+=e0*e0+e1*e1+e2*e2;if(d>9000)break;}if(!ok)continue;k++;s+=Math.exp(-d/TAP.length/420)*(4+r);}
     return k<pick.length*.12?0:s/Math.sqrt(k*pick.length);};
    const mx=Math.min(w-1,x1-x0+pad*2),my=Math.min(h-1,Math.max(10,Math.round((y1-y0)*.4))),found=[];
    for(let sy=-my;sy<=my;sy+=2)for(let sx=-mx;sx<=mx;sx+=2){if(Math.abs(sx)<4&&Math.abs(sy)<4)continue;const v=scan(sx,sy);if(v>0)found.push([v,sx,sy]);}
    found.sort((p,q)=>q[0]-p[0]);const own=[];
    for(const [v,sx,sy]of found){if(own.length>=18)break;if(own.some(o=>Math.abs(o[1]-sx)<4&&Math.abs(o[2]-sy)<4))continue;let best=[v,sx,sy];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(dx||dy){const u=scan(sx+dx,sy+dy);if(u>best[0])best=[u,sx+dx,sy+dy];}own.push(best);}
    for(const o of own)if(!shifts.some(s=>s[0]===o[1]&&s[1]===o[2]))shifts.push([o[1],o[2],o[0]]);
   }
   if(shifts.length<4)return null;const K=shifts.length+1,tScan=Date.now()-t1;
   // --- costs
   const soft=(src,W,H)=>{const o=new Float32Array(W*H*3);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s0=0,s1=0,s2=0,k=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=H)continue;const i=(Y*W+X)*3;s0+=src[i];s1+=src[i+1];s2+=src[i+2];k++;}const i=(y*W+x)*3;o[i]=s0/k;o[i+1]=s1/k;o[i+2]=s2/k;}return o;};
   const LI=soft(I,w,h),INF=1e7,GUIDE=OPT.guide,data=Array.from({length:K},()=>new Float32Array(n)),src=(k,j)=>{const x=j%bw+l+shifts[k-1][0],y=((j/bw)|0)+t+shifts[k-1][1];return x<0||y<0||x>=w||y>=h?-1:y*w+x;};
   // colour a label shows at box cell j (known cells show the photo)
   const E=est,col=(k,j,o)=>{if(k===0){o[0]=E[j*3];o[1]=E[j*3+1];o[2]=E[j*3+2];return true;}const i=src(k,j);if(i<0||!free(i))return false;o[0]=I[i*3];o[1]=I[i*3+1];o[2]=I[i*3+2];return true;};
   const A=[0,0,0],B=[0,0,0],C=[0,0,0],D=[0,0,0];
   for(let k=0;k<K;k++)for(let v=0;v<n;v++){const j=cells[v],X=j%bw+l,Y=((j/bw)|0)+t,p=(Y*w+X)*3;
    if(k===0){data[0][v]=OPT.own+OPT.ownk*Math.min(3000,fault[j]);continue;}
    const i=src(k,j);if(i<0||!free(i)){data[k][v]=INF;continue;}
    const d0=LI[p]-LI[i*3],d1=LI[p+1]-LI[i*3+1],d2=LI[p+2]-LI[i*3+2],e=d0*d0+d1*d1+d2*d2;
    let s=GUIDE*Math.min(e,OPT.cap);{const o0=want[(Y*gW+X)*2]-rough[(((i/w)|0)*gW+i%w)*2];if(o0>0)s+=OPT.rough*o0*o0;}
    s+=OPT.height*Math.abs(shifts[k-1][1])/h*100;data[k][v]=s;}
   // seam against the known surroundings: the piece must also agree with the photo just outside the hole
   const near=[];for(let v=0;v<n;v++){const j=cells[v],x=j%bw,y=(j/bw)|0;for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=bw||Y>=bh)continue;const q=Y*bw+X;if(id[q]>=0)continue;if(!free((Y+t)*w+X+l))continue;near.push([v,q]);}}
   for(const [v,q]of near)for(let k=0;k<K;k++){if(data[k][v]>=INF)continue;const g=((((q/bw)|0)+t)*w+q%bw+l)*3;if(!col(k,q,A)){if(k)data[k][v]+=OPT.seam*1500;continue;}if(k===0)continue;const e0=A[0]-I[g],e1=A[1]-I[g+1],e2=A[2]-I[g+2];data[k][v]+=OPT.seam*2*Math.min(6000,e0*e0+e1*e1+e2*e2);}
   const pair=(k1,k2,j,q)=>{if(k1===k2)return 0;let s=0;if(col(k1,j,A)&&col(k2,j,B)){const e0=A[0]-B[0],e1=A[1]-B[1],e2=A[2]-B[2];s+=Math.min(9000,e0*e0+e1*e1+e2*e2);}else s+=9000;if(col(k1,q,C)&&col(k2,q,D)){const e0=C[0]-D[0],e1=C[1]-D[1],e2=C[2]-D[2];s+=Math.min(9000,e0*e0+e1*e1+e2*e2);}else s+=9000;return OPT.seam*s+OPT.flat;};
   // --- alpha expansion (Dinic on the grid)
   const label=new Uint8Array(n),order=[];for(let k=0;k<K;k++)order.push(k);
   const links=[];for(let v=0;v<n;v++){const j=cells[v],x=j%bw;if(x+1<bw&&id[j+1]>=0)links.push([v,id[j+1]]);if(j+bw<bn&&id[j+bw]>=0)links.push([v,id[j+bw]]);}
   const cur=()=>{let s=0;for(let v=0;v<n;v++)s+=data[label[v]][v];for(const [u,v]of links)if(label[u]!==label[v])s+=pair(label[u],label[v],cells[u],cells[v]);return s;};
   const maxN=n+links.length+2,maxE=(n*2+links.length*4+8)*2,head=new Int32Array(maxN),nxt=new Int32Array(maxE),to=new Int32Array(maxE),cap=new Float32Array(maxE),lev=new Int32Array(maxN),it=new Int32Array(maxN),queue=new Int32Array(maxN),stack=new Int32Array(maxN),via=new Int32Array(maxN);let en=0;
   const add=(u,v,c1,c2)=>{to[en]=v;cap[en]=c1;nxt[en]=head[u];head[u]=en++;to[en]=u;cap[en]=c2;nxt[en]=head[v];head[v]=en++;};
   const before=cur();let energy=before,moves=0;
   for(let round=0;round<3;round++){let changed=false;
    for(const alpha of order){
     let nodes=n;const Sx=maxN-1,Tx=maxN-2;head.fill(-1);en=0;
     // source side = keeps its label, sink side = takes alpha
     let some=false;for(let v=0;v<n;v++){const keep=data[label[v]][v],take=label[v]===alpha?keep:data[alpha][v];if(take<INF)some=true;add(Sx,v,label[v]===alpha?0:take>=INF?INF*4:take,0);add(v,Tx,label[v]===alpha?INF*4:keep,0);}
     // cut(S→v)=v on sink side pays take; cut(v→T)=v on source side pays keep
     if(!some)continue;
     for(const [u,v]of links){const a1=label[u],b1=label[v],j=cells[u],q=cells[v];const eKK=pair(a1,b1,j,q),eKA=pair(a1,alpha,j,q),eAK=pair(alpha,b1,j,q);
      if(a1===b1){if(eKA>0)add(u,v,eKA,eKA);}
      else{const z=nodes++;add(u,z,eKA,eKA);add(z,v,eAK,eAK);add(z,Tx,eKK,0);}}
     for(;;){lev.fill(-1);lev[Sx]=0;let qh=0,qt=0;queue[qt++]=Sx;while(qh<qt){const u=queue[qh++];for(let e=head[u];e>=0;e=nxt[e])if(cap[e]>.01&&lev[to[e]]<0){lev[to[e]]=lev[u]+1;queue[qt++]=to[e];}}
      if(lev[Tx]<0)break;it.set(head);
      let sp=0;stack[0]=Sx;for(;;){const u=stack[sp];
       if(u===Tx){let f=Infinity;for(let k=1;k<=sp;k++)if(cap[via[k]]<f)f=cap[via[k]];let back=sp;for(let k=sp;k>=1;k--){cap[via[k]]-=f;cap[via[k]^1]+=f;if(cap[via[k]]<=.01)back=k-1;}sp=back;continue;}
       let e=it[u];while(e>=0&&!(cap[e]>.01&&lev[to[e]]===lev[u]+1))e=nxt[e];it[u]=e;
       if(e>=0){sp++;stack[sp]=to[e];via[sp]=e;}else{lev[u]=-2;if(sp===0)break;sp--;}}
     }
     const old=label.slice();for(let v=0;v<n;v++)if(lev[v]<0)label[v]=alpha;// not reached from the source: takes alpha
     const now=cur();if(now<energy-1){energy=now;changed=true;moves++;}else label.set(old);
     if(Date.now()-t1>OPT.ms)break;
    }
    if(!changed||Date.now()-t1>OPT.ms)break;
   }
   const outE=new Float32Array(est),from=new Int32Array(bn).fill(-1),used=new Map();let own=0;
   for(let v=0;v<n;v++){const k=label[v],j=cells[v];used.set(k,(used.get(k)||0)+1);if(!k){own++;continue;}const i=src(k,j);from[j]=i;for(let q=0;q<3;q++)outE[j*3+q]=I[i*3+q];}
   return{est:outE,from,label,cells,report:{labels:K,used:used.size,own:+(own/n).toFixed(2),energy:[Math.round(before),Math.round(energy)],moves,scan:tScan,ms:Date.now()-t1,n}};
  }
  let map=null,box=null; // map: for every centre in the working box, the chosen source centre
  const report={levels:[],pixels:count};
  for(let k=levels.length-1;k>=0;k--){
   if(stopped())throw Error('Đã dừng vá nền.');
   const S=levels[k],{w,h,ch,c,m,a}=S,n=w*h,top=k===levels.length-1,rad=3;
   // Where a whole patch is clean, it may be copied.
   const bad=new Int32Array((w+1)*(h+1));for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){const i=y*w+x;row+=m[i]||(a&&a[i])?1:0;bad[(y+1)*(w+1)+x+1]=bad[y*(w+1)+x+1]+row;}}
   const clean=(x,y,r)=>{const x0=Math.max(0,x-r),y0=Math.max(0,y-r)*(w+1),x1=Math.min(w,x+r+1),y1=Math.min(h,y+r+1)*(w+1);return bad[y1+x1]-bad[y0+x1]-bad[y1+x0]+bad[y0+x0]===0;};
   // A patch may hang over the photo's border (its last row repeats): what stood at the border can be continued along it.
   const at=(q,dx,dy)=>{const qx=q%w,qy=(q-qx)/w,X=qx+dx,Y=qy+dy;return((Y<0?0:Y>=h?h-1:Y)*w+(X<0?0:X>=w?w-1:X))*ch;},rim=q=>{const qx=q%w,qy=(q-qx)/w;return qx<rad||qy<rad||qx>=w-rad||qy>=h-rad;};
   const valid=new Uint8Array(n);let list=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(clean(x,y,rad)){valid[y*w+x]=1;list++;}
   if(list<64)return null;const sources=new Int32Array(list);{let j=0;for(let i=0;i<n;i++)if(valid[i])sources[j++]=i;}
   // Working box: hole + patch radius.
   let l=w,t=h,r=-1,b=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(m[y*w+x]){if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;}
   l=Math.max(0,l-rad);t=Math.max(0,t-rad);r=Math.min(w-1,r+rad);b=Math.min(h-1,b+rad);const bw=r-l+1,bh=b-t+1,bn=bw*bh;
   const need=new Uint8Array(bn);{const near=new Uint8Array(bn);for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){let hit=0;for(let d=-rad;d<=rad&&!hit;d++){const X=x+d;if(X>=0&&X<bw&&m[(y+t)*w+X+l])hit=1;}near[y*bw+x]=hit;}for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){let hit=0;for(let d=-rad;d<=rad&&!hit;d++){const Y=y+d;if(Y>=0&&Y<bh&&near[Y*bw+x])hit=1;}need[y*bw+x]=hit;}}
   // est: current picture inside the box (float RGB). Known pixels are the photo.
   const est=new Float32Array(bn*3);for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const i=((y+t)*w+x+l)*ch,j=(y*bw+x)*3;est[j]=c[i];est[j+1]=c[i+1];est[j+2]=c[i+2];}
   const kg=levels.length-1-k,scale=1<<kg,gw=base.w,gh=base.h;
   const lowS=(()=>{const out=new Uint8ClampedArray(n*3);for(let y=0;y<h;y++){const fy=Math.max(0,Math.min(gh-1,(y+.5)/scale-.5)),y0=fy|0,y1=Math.min(gh-1,y0+1),v=fy-y0;for(let x=0;x<w;x++){const fx=Math.max(0,Math.min(gw-1,(x+.5)/scale-.5)),x0=fx|0,x1=Math.min(gw-1,x0+1),u=fx-x0,o=(y*w+x)*3;for(let q=0;q<3;q++)out[o+q]=(guide[(y0*gw+x0)*3+q]*(1-u)+guide[(y0*gw+x1)*3+q]*u)*(1-v)+(guide[(y1*gw+x0)*3+q]*(1-u)+guide[(y1*gw+x1)*3+q]*u)*v;}}return out;})();
   const off=[];const st=k===0&&levels.length>1?1:1;for(let dy=-rad;dy<=rad;dy+=st)for(let dx=-rad;dx<=rad;dx+=st)if(k===levels.length-1||((dx+dy)&1)===0)off.push([dx,dy]);
   const diag=Math.max(w,h),posY=26000/(diag*diag),posX=700/(diag*diag),ROUGH=9,GRAIN=12,lam=top?.7:.55;
   const next=new Int32Array(bn).fill(-1),cost=new Float32Array(bn).fill(Infinity);
   // Reuse and coherence: a spot already copied twice costs more, a neighbour's copy that simply continues costs less.
   const uw=(w>>1)+1,use=new Uint16Array(uw*((h>>1)+1)),total=need.reduce((p,q)=>p+q,0),share=4*Math.max(1,total/list),OCC=70,KEEP=top?10:26,cellOf=q=>{const x=q%w;return(((q-x)/w)>>1)*uw+(x>>1);};
   // v238: lighter or darker as a whole is a mild fault (light, not matter); another colour or another pattern is the real one.
   const KNEE=12,calm=e=>{e=e<0?-e:e;return e>KNEE?KNEE*(2*e-KNEE):e*e;};
   function price(x,y,q,limit){ // x,y in box coordinates
    const X=x+l,Y=y+t,qx=q%w,qy=(q-qx)/w;let s=(qy-Y)*(qy-Y)*posY+(qx-X)*(qx-X)*posX+OCC*Math.max(0,use[cellOf(q)]/share-1);
    {const j=y*bw+x;if(x&&next[j-1]===q-1)s-=KEEP;if(x+1<bw&&next[j+1]===q+1)s-=KEEP;if(y&&next[j-bw]===q-w)s-=KEEP;if(y+1<bh&&next[j+bw]===q+w)s-=KEEP;}
    if(lam){const p=(Y*w+X)*3,o=q*3,dr=lowS[p]-lowS[o],dg=lowS[p+1]-lowS[o+1],db=lowS[p+2]-lowS[o+2],e=(dr+dg+db)/3;s+=lam*(dr*dr+dg*dg+db*db+3*(calm(e)-e*e));}
    {const g=((Y>>kg)*gW+(X>>kg))*2,o=((qy>>kg)*gW+(qx>>kg))*2,d0=want[g]-rough[o],d1=want[g+1]-rough[o+1];if(d0>0)s+=ROUGH*d0*d0;if(d1>0)s+=GRAIN*d1*d1;const e0=-d0-.4*want[g]-4;if(e0>0)s+=14*e0*e0;}
    if(s>=limit)return s;let sum=0,used=0,all=0;const f=1/off.length,edge=qx<rad||qy<rad||qx>=w-rad||qy>=h-rad;
    for(let e=0;e<off.length;e++){const xx=x+off[e][0],yy=y+off[e][1];if(xx<0||yy<0||xx>=bw||yy>=bh)continue;const j=(yy*bw+xx)*3,i=edge?at(q,off[e][0],off[e][1]):(q+off[e][1]*w+off[e][0])*ch,dr=est[j]-c[i],dg=est[j+1]-c[i+1],db=est[j+2]-c[i+2];sum+=dr*dr+dg*dg+db*db;all+=dr+dg+db;used++;if((used&7)===0&&s+(sum-all*all/used/3)*f>=limit)return s+(sum-all*all/used/3)*f;}
    if(!used)return s;const e=all/used/3;return s+sum/used+3*(calm(e)-e*e);
   }
   // Start: enlarge the smaller answer, or random sources.
   if(map){for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const j=y*bw+x;if(!need[j])continue;const X=x+l,Y=y+t,px=Math.max(0,Math.min(box.w-1,(X>>1)-box.l)),py=Math.max(0,Math.min(box.h-1,(Y>>1)-box.t)),q=map[py*box.w+px];if(q>=0){const qx=Math.min(w-1,(q%box.W)*2+(X&1)),qy=Math.min(h-1,Math.floor(q/box.W)*2+(Y&1)),i=qy*w+qx;if(valid[i])next[j]=i;}}}
   for(let j=0;j<bn;j++)if(need[j]&&next[j]<0)next[j]=sources[(random()*list)|0];
   for(let j=0;j<bn;j++)if(need[j])use[cellOf(next[j])]++;
   function vote(sharp){
    // Each pixel is agreed on by the patches covering it, the middle of a patch counting most.
    const acc=new Float32Array(bn*3),sum=new Float32Array(bn),win=[];const vr=sharp?1:rad,sg=sharp?.75:1.6;for(let dy=-vr;dy<=vr;dy++)for(let dx=-vr;dx<=vr;dx++)win.push([dx,dy,Math.exp(-(dx*dx+dy*dy)/(2*sg*sg))]);
    const some=[];for(let j=0;j<bn;j+=Math.max(1,bn>>12))if(need[j]&&cost[j]<1e9)some.push(cost[j]);some.sort((p,q)=>p-q);const typical=(some[(some.length*.6)|0]||50)+8;
    for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const j=y*bw+x;if(!need[j])continue;const q=next[j],edge=rim(q),conf=Math.exp(-Math.min(12,cost[j]/(2*typical)))+1e-4;
     for(let e=0;e<win.length;e++){const xx=x+win[e][0],yy=y+win[e][1];if(xx<0||yy<0||xx>=bw||yy>=bh)continue;const p=yy*bw+xx,i=edge?at(q,win[e][0],win[e][1]):(q+win[e][1]*w+win[e][0])*ch,g=win[e][2]*conf;acc[p*3]+=c[i]*g;acc[p*3+1]+=c[i+1]*g;acc[p*3+2]+=c[i+2]*g;sum[p]+=g;}}
    for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const p=y*bw+x;if(!m[(y+t)*w+x+l]||!(sum[p]>0))continue;for(let q=0;q<3;q++)est[p*3+q]=acc[p*3+q]/sum[p];}
   }
   function sweep(forward,searches){
    const ys=forward?0:bh-1,ye=forward?bh:-1,d=forward?1:-1;
    for(let y=ys;y!==ye;y+=d)for(let x=forward?0:bw-1;x!==(forward?bw:-1);x+=d){
     const j=y*bw+x;if(!need[j])continue;let best=next[j];use[cellOf(best)]--;let bc=price(x,y,best,Infinity);
     const pull=(xx,yy)=>{if(xx<0||yy<0||xx>=bw||yy>=bh)return;const jj=yy*bw+xx;if(!need[jj])return;const q=next[jj]+(y-yy)*w+(x-xx),qx=next[jj]%w+(x-xx);if(q<0||q>=n||qx<0||qx>=w||!valid[q]||q===best)return;const s=price(x,y,q,bc);if(s<bc){bc=s;best=q;}};
     pull(x-d,y);pull(x,y-d);
     let reach=top?Math.max(w,h):Math.max(8,Math.max(w,h)>>3);for(let z=0;z<searches&&reach>=1;z++,reach*=.45){const bx=best%w,by=(best-bx)/w,qx=Math.round(bx+(random()*2-1)*reach),qy=Math.round(by+(random()*2-1)*reach);if(qx<0||qy<0||qx>=w||qy>=h)continue;const q=qy*w+qx;if(!valid[q]||q===best)continue;const s=price(x,y,q,bc);if(s<bc){bc=s;best=q;}}
     next[j]=best;use[cellOf(best)]++;cost[j]=Math.max(0,bc);
    }
   }
   const big=count/Math.pow(4,k)>maxPixels; // very large holes: the finest size only copies, no new search
   if(!top){for(let y=0;y<bh;y++)for(let x=0;x<bw;x++)cost[y*bw+x]=1;vote(false);}
   const rounds=big?0:top?6:k>1?3:k===1?2:1,searches=top?9:k>1?5:3;
   for(let z=0;z<rounds;z++){sweep(true,searches);sweep(false,searches);if(z<rounds-1)vote(false);if(stopped())throw Error('Đã dừng vá nền.');await new Promise(q=>setTimeout(q,0));}
   if(k===0)vote(true);
   report.levels.push({w,h,ms:Date.now()-t0,cost:+(cost.reduce((p,q,j)=>need[j]&&q<1e9?p+q:p,0)/need.reduce((p,q)=>p+q,0)).toFixed(1)});
   if(top){const made=layout(S,{l,t,bw,bh},est,cost);if(made){est.set(made.est);for(let j=0;j<bn;j++)if(made.from[j]>=0&&valid[made.from[j]]){next[j]=made.from[j];cost[j]=1;}else cost[j]=60;
     for(let z=0;z<2;z++){vote(z>0);for(let j=0;j<bn;j++)if(need[j])cost[j]=1;sweep(z===0,2);}
     report.layout=made.report;}}
   map=next;box={l,t,w:bw,h:bh,W:w};notify((levels.length-k)/levels.length);
   if(k===0){
    // Broad light follows the model's drawing (sun path on water, shade under trees): only a slow, limited shift, no texture.
    const cell=Math.max(4,Math.round(span/22)),cw=Math.ceil(bw/cell),chh=Math.ceil(bh/cell),cn=cw*chh;let f=new Float32Array(cn*3);const fw=new Float32Array(cn);
    if(!top){for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){if(!m[(y+t)*w+x+l])continue;const j=y*bw+x,o=((y+t)*w+x+l)*3,g=((y/cell)|0)*cw+((x/cell)|0);fw[g]++;for(let q=0;q<3;q++)f[g*3+q]+=lowS[o+q]-est[j*3+q];}
     for(let g=0;g<cn;g++)if(fw[g])for(let q=0;q<3;q++)f[g*3+q]/=fw[g];
     // at the rim the photo itself decides: the shift fades to nothing there
     for(let z=0;z<3;z++){const o=new Float32Array(cn*3);for(let y=0;y<chh;y++)for(let x=0;x<cw;x++){const g=y*cw+x;let s0=0,s1=0,s2=0,sw=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy,W1=dx&&dy?1:dx||dy?2:4;sw+=W1;if(X<0||Y<0||X>=cw||Y>=chh||!fw[Y*cw+X])continue;const i=(Y*cw+X)*3;s0+=f[i]*W1;s1+=f[i+1]*W1;s2+=f[i+2]*W1;}o[g*3]=s0/sw;o[g*3+1]=s1/sw;o[g*3+2]=s2/sw;}f=o;}
     for(let i=0;i<f.length;i++)f[i]=.7*Math.max(-34,Math.min(34,f[i]));}
    const out=new Uint8ClampedArray(bn*3);for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const j=(y*bw+x)*3,fx=Math.max(0,Math.min(cw-1,(x+.5)/cell-.5)),fy=Math.max(0,Math.min(chh-1,(y+.5)/cell-.5)),x0=fx|0,y0=fy|0,x1=Math.min(cw-1,x0+1),y1=Math.min(chh-1,y0+1),u=fx-x0,v=fy-y0,on=m[(y+t)*w+x+l]?1:0;for(let q=0;q<3;q++)out[j+q]=est[j+q]+on*((f[(y0*cw+x0)*3+q]*(1-u)+f[(y0*cw+x1)*3+q]*u)*(1-v)+(f[(y1*cw+x0)*3+q]*(1-u)+f[(y1*cw+x1)*3+q]*u)*v);}
    return{x:l,y:t,width:bw,height:bh,data:out,map,report:{...report,ms:Date.now()-t0}};}
  }
 }

 // ---- page side: gather the region, run the redraw in a worker, give the patch its new pixels ---------------------------
 let active=null;
 function cancel(){if(active){active.worker?.terminate();active.reject(Error('Đã dừng vá nền.'));active=null;}}
 async function run(input,notify=()=>{}){
  cancel();if(typeof Worker==='undefined'||typeof Blob==='undefined')return redraw(input,notify);
  const script='const redraw='+redraw.toString()+';self.onmessage=async({data})=>{try{const r=await redraw(data,v=>self.postMessage({progress:v}));if(r)r.source=data.data;self.postMessage({result:r},r?[r.data.buffer,r.map.buffer,r.source.buffer]:[]);}catch(e){self.postMessage({error:String(e.message||e)});}};',url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));let worker=null,timer=0;
  try{worker=new Worker(url);return await new Promise((resolve,reject)=>{active={worker,reject};timer=setTimeout(()=>reject(Error('Vẽ lại nền quá lâu.')),60000);
   worker.onmessage=({data})=>{if(data.progress!==undefined){notify(data.progress);return;}data.error?reject(Error(data.error)):resolve(data.result);};worker.onerror=()=>reject(Error('Chưa chạy được phần vẽ lại nền.'));
   worker.postMessage(input,[input.data.buffer,input.hole.buffer,...(input.avoid?[input.avoid.buffer]:[])]);});}
  finally{clearTimeout(timer);worker?.terminate();if(active?.worker===worker)active=null;URL.revokeObjectURL(url);}
 }
 // Where to look and how small to work: memory on a phone allows about 2.4 million points around the hole, 0.7 million in it.
 function plan(patch,W,H,filled,{region=2.4e6,inside=7e5}={}){
  const w=patch.width,h=patch.height,left=Math.round(patch.placement[4]*W),top=Math.round(patch.placement[5]*H),M=Math.max(160,Math.round(Math.max(w,h)*.95)),x=Math.max(0,left-M),y=Math.max(0,top-M),width=Math.min(W,left+w+M)-x,height=Math.min(H,top+h+M)-y,scale=Math.min(1,Math.sqrt(region/(width*height)),Math.sqrt(inside/Math.max(1,filled)));
  return{x,y,width,height,left,top,scale,sw:Math.max(8,Math.round(width*scale)),sh:Math.max(8,Math.round(height*scale))};
 }
 // image: the photo (canvas) with earlier repairs. avoid(u,v): true where a kept person stands. drawPatch: remove-core's painter.
 async function renew({patch,image,make,drawPatch,avoid=null,seed=1,notify=()=>{},stopped=()=>false,limits,runner=run}){
  const W=image.width,H=image.height,parts=patch.tiles||[patch];let filled=0;for(const p of parts)for(let i=3;i<p.data.length;i+=4)if(p.data[i])filled++;
  if(!filled)return null;const g=plan(patch,W,H,filled,limits),{sw,sh}=g,n=sw*sh,c=make();let data,hole,no;
  const held=parts.map(p=>{const t=make();t.width=p.width;t.height=p.height;const x=t.getContext('2d'),im=x.createImageData(p.width,p.height);im.data.set(p.data);x.putImageData(im,0,0);return t;});
  try{
   c.width=sw;c.height=sh;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(image,g.x,g.y,g.width,g.height,0,0,sw,sh);data=x.getImageData(0,0,sw,sh).data;
   x.clearRect(0,0,sw,sh);x.save();x.setTransform(sw/g.width,0,0,sh/g.height,-g.x*sw/g.width,-g.y*sh/g.height);drawPatch(x,patch,patch.tiles?held:held[0],W,H);x.restore();const drawn=x.getImageData(0,0,sw,sh).data;
   hole=new Uint8Array(n);for(let i=0;i<n;i++)if(drawn[i*4+3]){hole[i]=1;if(drawn[i*4+3]>40){data[i*4]=drawn[i*4];data[i*4+1]=drawn[i*4+1];data[i*4+2]=drawn[i*4+2];}}
  }finally{c.width=c.height=0;for(const t of held)t.width=t.height=0;}
  // Right beside the hole there may still be a hem, a shoe or a shadow of the person: it must not be copied back in.
  const ring=Math.max(2,Math.round(Math.max(patch.width,patch.height)*g.scale*.012));no=new Uint8Array(n);
  {const h1=new Uint8Array(n);for(let y=0;y<sh;y++){let s=0;for(let x=0;x<=ring&&x<sw;x++)s+=hole[y*sw+x];for(let x=0;x<sw;x++){h1[y*sw+x]=s?1:0;if(x>=ring)s-=hole[y*sw+x-ring];if(x+ring+1<sw)s+=hole[y*sw+x+ring+1];}}for(let x=0;x<sw;x++){let s=0;for(let y=0;y<=ring&&y<sh;y++)s+=h1[y*sw+x];for(let y=0;y<sh;y++){no[y*sw+x]=s&&!hole[y*sw+x]?1:0;if(y>=ring)s-=h1[(y-ring)*sw+x];if(y+ring+1<sh)s+=h1[(y+ring+1)*sw+x];}}}
  if(avoid)for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(avoid((g.x+(x+.5)*g.width/sw)/W,(g.y+(y+.5)*g.height/sh)/H))no[y*sw+x]=1;
  const r=await runner({width:sw,height:sh,data,hole,avoid:no,seed},notify);if(!r||stopped())return null;const small=r.source||data;
  const kx=sw/g.width,ky=sh/g.height,native=kx>.999&&ky>.999,size=512,cache=new Map();let t=null,tc=null;
  function tile(X,Y){const tx=(X/size)|0,ty=(Y/size)|0,key=ty*4096+tx;let v=cache.get(key);if(!v){if(!t){t=make();t.width=t.height=size;tc=t.getContext('2d',{willReadFrequently:true});}tc.clearRect(0,0,size,size);tc.drawImage(image,-tx*size,-ty*size);v=tc.getImageData(0,0,size,size).data;cache.set(key,v);if(cache.size>20)cache.delete(cache.keys().next().value);}return v;}
  const lin=(a,ch,w,h,x,y,o)=>{x=x<0?0:x>w-1?w-1:x;y=y<0?0:y>h-1?h-1:y;const x0=x|0,y0=y|0,x1=x0+1<w?x0+1:x0,y1=y0+1<h?y0+1:y0,u=x-x0,v=y-y0,p=(y0*w+x0)*ch,q=(y0*w+x1)*ch,s=(y1*w+x0)*ch,e=(y1*w+x1)*ch;for(let k=0;k<3;k++)o[k]=(a[p+k]*(1-u)+a[q+k]*u)*(1-v)+(a[s+k]*(1-u)+a[e+k]*u)*v;return o;};
  const A=[0,0,0],B=[0,0,0],clip=(v,a)=>v<0?0:v>=a?a-1:v,next=[];
  try{for(const p of parts){const out=new Uint8ClampedArray(p.data),px=p.x||0,py=p.y||0;
   for(let y=0;y<p.height;y++){if((y&127)===127){await new Promise(q=>setTimeout(q,0));if(stopped())return null;}
    for(let x=0;x<p.width;x++){const i=(y*p.width+x)*4;if(!out[i+3])continue;const X=g.left+px+x,Y=g.top+py+y;
     if(native){const bx=X-g.x-r.x,by=Y-g.y-r.y;if(bx<0||by<0||bx>=r.width||by>=r.height)continue;const j=(by*r.width+bx)*3;out[i]=r.data[j];out[i+1]=r.data[j+1];out[i+2]=r.data[j+2];continue;}
     // Large photo: tone from the redraw, the finest detail from the full-size photo at the very spot it was copied from.
     const fx=(X-g.x+.5)*kx-.5,fy=(Y-g.y+.5)*ky-.5,ix=Math.round(fx)-r.x,iy=Math.round(fy)-r.y;lin(r.data,3,r.width,r.height,fx-r.x,fy-r.y,A);
     const q=ix>=0&&iy>=0&&ix<r.width&&iy<r.height?r.map[iy*r.width+ix]:-1;if(q>=0){const qx=q%sw,qy=(q-qx)/sw,ox=qx-(ix+r.x),oy=qy-(iy+r.y),SX=clip(X+Math.round(ox/kx),W),SY=clip(Y+Math.round(oy/ky),H),v=tile(SX,SY),k=((SY%size)*size+SX%size)*4;lin(small,4,sw,sh,(SX-g.x+.5)*kx-.5,(SY-g.y+.5)*ky-.5,B);for(let e=0;e<3;e++)out[i+e]=A[e]+v[k+e]-B[e];}
     else for(let e=0;e<3;e++)out[i+e]=A[e];
    }}
   next.push({...p,data:out});}
  }finally{if(t)t.width=t.height=0;}
  const redrawn={scale:+g.scale.toFixed(3),width:sw,height:sh,...r.report};
  return patch.tiles?{...patch,tiles:next,redrawn}:{...patch,data:next[0].data,redrawn};
 }
 return{redraw,run,cancel,plan,renew};
});
