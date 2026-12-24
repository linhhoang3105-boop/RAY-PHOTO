/* RAY pixel kernels (v219): WebAssembly twins of the heaviest per-pixel loops (noise, film grain, detail, film colour table).
   Same arithmetic in the same order as the JavaScript they stand in for, so the bytes are the same; each call returns
   false when it cannot run (no WebAssembly SIMD, too little memory, transparent pixels) and the caller's own loop does the work.
   GENERATED into dist/darkroom/pixel-kernels.js by scripts/build-pixel-kernels.mjs from source/pixel-kernels/. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports){module.exports=api;api.start(true);}else{root.RayPixels=api;api.start(false);}})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const SOURCE='@@SOURCE@@',CODE='@@CODE@@';
 const STRIP=32,MAX_PAGES=1600;let k=null,memory=null,base=0,U8=null,F32=null,F64=null,I32=null;
 function bytes(){if(typeof atob==='function'){const s=atob(CODE),out=new Uint8Array(s.length);for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out;}return new Uint8Array(Buffer.from(CODE,'base64'));}
 function ready(instance){k=instance.exports;base=k.__heap_base.value;views();}
 function views(){const b=memory.buffer;U8=new Uint8Array(b);F32=new Float32Array(b);F64=new Float64Array(b);I32=new Int32Array(b);}
 function start(now){
  if(typeof WebAssembly!=='object'||typeof WebAssembly.Memory!=='function')return;
  try{memory=new WebAssembly.Memory({initial:4,maximum:MAX_PAGES});const imports={env:{memory}};
   if(now)ready(new WebAssembly.Instance(new WebAssembly.Module(bytes()),imports));
   else WebAssembly.instantiate(bytes(),imports).then(r=>ready(r.instance)).catch(()=>{k=null;});
  }catch{k=null;}
 }
 // Memory is laid out anew for each call: at(bytes) hands out the next 16-byte aligned block.
 function plan(sizes){let at=(base+15)&~15;const out=sizes.map(n=>{const p=at;at=(at+n+15)&~15;return p;});if(at>memory.buffer.byteLength){try{memory.grow(Math.ceil((at-memory.buffer.byteLength)/65536));}catch{return null;}views();}return out;}
 const solid=d=>{if(d.byteOffset%4)return false;const v=new Int32Array(d.buffer,d.byteOffset,d.length>>2),n=v.length;for(let i=0;i<n;i++)if((v[i]&-0x1000000)===0)return false;return true;};
 const usable=(d,W,H)=>!!k&&api.enabled&&W>=8&&H>=8&&d instanceof Uint8ClampedArray&&solid(d);
 // light-recovery-restoration.js noise(). t: rangeY, near45, rangeC, shadow, LIN (Float64Array), SRGB (Uint8Array).
 function noise(d,W,H,o,t,coverage){
  if(!usable(d,W,H))return false;const RW=W+6,N=STRIP+8,m=plan([W*STRIP*4,W*4,RW*N*8,RW*N*8,RW*N*8,W*8,256*8,256*8,512*8,256*8,256*8,65536,9*8,15*4]);if(!m)return false;
  const [px,one,pY,pR,pB,may,tY,t45,tC,tS,tL,tB,set,rows]=m;F64.set(t.rangeY,tY>>3);F64.set(t.near45,t45>>3);F64.set(t.rangeC,tC>>3);F64.set(t.shadow,tS>>3);F64.set(t.LIN,tL>>3);U8.set(t.SRGB,tB);
  F64.set([o.power,o.flatA,o.flatW,o.sigma2,o.floorV,o.detailA,o.detailW,o.colour,o.luma?1:0],set>>3);
  const stride=W*4,slot=(p,y)=>p+((y%N)*RW+3)*8;let loaded=0;
  for(let y0=0;y0<H;y0+=STRIP){
   const y1=Math.min(H,y0+STRIP);
   for(const end=Math.min(H,y1+3);loaded<end;loaded++){U8.set(d.subarray(loaded*stride,(loaded+1)*stride),one);k.noise_load(W,one,slot(pY,loaded),slot(pR,loaded),slot(pB,loaded));}
   U8.set(d.subarray(y0*stride,y1*stride),px);
   for(let y=y0;y<y1;y++){
    if(coverage){let any=0;for(let x=0,q=may>>3;x<W;x++,q++)any|=(F64[q]=coverage(x,y))>0;if(!any)continue;}
    [y,Math.max(0,y-1),Math.min(H-1,y+1),Math.max(0,y-3),Math.min(H-1,y+3)].forEach((r,i)=>{const q=(rows>>2)+i*3;I32[q]=slot(pY,r);I32[q+1]=slot(pR,r);I32[q+2]=slot(pB,r);});
    k.noise_row(W,px+(y-y0)*stride,rows,coverage?may:0,tY,t45,tC,tS,tL,tB,set);
   }
   d.set(U8.subarray(px,px+(y1-y0)*stride),y0*stride);
  }
  return true;
 }
 // film-texture.js apply(): halo and the two grain lattices, the random numbers drawn in the same order.
 function grain(d,W,H,o){
  if(!usable(d,W,H))return false;const {halo,gw,gh,cell,hal,HX,HF,fine,clump,perPixel,AMP,LIN,SRGB,colour2}=o,wide=Math.max(gw,fine.gw,clump.gw),m=plan([W*STRIP*4,W*8,W*8,W*8,W*8,W*8,W*8,W*4,W*8,W*4,W*8,W*4,W*8,wide*4,1024,1024,4096]);if(!m)return false;
  const [px,h0,h1,c0,c1,f0,f1,hx,hf,cx,cf,fx,ff,line,amp,lin,srgb]=m,stride=W*4;F32.set(AMP,amp>>2);F32.set(LIN,lin>>2);U8.set(SRGB,srgb);
  const columns=(n,X,F)=>{for(let x=0;x<W;x++){const u=x/n.cell,i=u|0;I32[(X>>2)+x]=i;F64[(F>>3)+x]=u-i;}};if(halo){I32.set(HX,hx>>2);F64.set(HF,hf>>3);}columns(clump,cx,cf);if(!perPixel)columns(fine,fx,ff);
  const reader=(g,w,X,F,a,b)=>{let at=-1,top=a,low=b;const fill=(row,to)=>{F32.set(g.subarray(row*w,(row+1)*w),line>>2);k.lattice_row(W,line,X,F,to);};return row=>{if(row!==at){if(row===at+1&&at>=0){const t=top;top=low;low=t;}else fill(row,top);fill(row+1,low);at=row;}return[top,low];};};
  const H1=halo?reader(halo,gw,hx,hf,h0,h1):null,C1=reader(clump.g,clump.gw,cx,cf,c0,c1),F1=perPixel?null:reader(fine.g,fine.gw,fx,ff,f0,f1);let s=o.state>>>0;
  for(let y0=0;y0<H;y0+=STRIP){const y1=Math.min(H,y0+STRIP);U8.set(d.subarray(y0*stride,y1*stride),px);
   for(let y=y0;y<y1;y++){
    let ht=0,hb=0,hfy=0,ft=0,fb=0,fv=0;if(H1){const v=(y+.5)/cell-.5,hv=v<0?0:v>gh-1?gh-1:v,r=Math.min(gh-2,hv|0);[ht,hb]=H1(r);hfy=hv-r;}
    const v=y/clump.cell,r=v|0,[ct,cb]=C1(r);if(F1){const u=y/fine.cell,q=u|0;[ft,fb]=F1(q);fv=u-q;}
    s=k.grain_row(W,px+(y-y0)*stride,ht,hb,hfy,hal,ct,cb,v-r,ft,fb,fv,amp,lin,srgb,colour2,s)>>>0;
   }
   d.set(U8.subarray(px,px+(y1-y0)*stride),y0*stride);}
  return true;
 }
 // clarity-core.js applyDetail(). blur(q,mid): the caller's own coarse Gaussian; core(): its noise floor.
 function detail(d,W,H,o){
  if(!usable(d,W,H))return false;const {s,qw,qh,cellX,QX,QF,r1,m:edge,k1,k2,up,down,toneN}=o,S=64,hs=S+2*edge,cap=W*hs*4,m=plan([W*S*4,cap,cap,cap,cap,W*8,W*4,W*4,W*8,(toneN+1)*4,(toneN+1)*4,qw*qh*4,qw*qh*4]);if(!m)return false;
  const [px,L,F,A,B,acc,cell,qx,qf,tu,td,q,qn]=m,stride=W*4;I32.set(cellX,cell>>2);I32.set(QX,qx>>2);F64.set(QF,qf>>3);F32.set(up,tu>>2);F32.set(down,td>>2);
  F32.fill(0,q>>2,(q>>2)+qw*qh);F32.fill(0,qn>>2,(qn>>2)+qw*qh);
  for(let y=0;y<H;y+=S){const rows=Math.min(S,H-y);U8.set(d.subarray(y*stride,(y+rows)*stride),px);for(let r=0;r<rows;r++){const at=Math.min(qh-1,((y+r)/s)|0)*qw*4;k.cell_row(W,px+r*stride,cell,q+at,qn+at);}}
  const Q=F32.slice(q>>2,(q>>2)+qw*qh),n=F32.subarray(qn>>2,(qn>>2)+qw*qh);for(let i=0;i<Q.length;i++)Q[i]/=n[i]||1;
  const mid=o.blur(Q);F32.set(mid,q>>2);const core=o.core();
  // Rows of source luminance kept from the strip above: its pixels have changed by now.
  let from=0,to=0;
  for(let y0=0;y0<H;y0+=S){const y1=Math.min(H,y0+S),a=Math.max(0,y0-edge),b=Math.min(H,y1+edge);
   if(to>a)F32.copyWithin(L>>2,(L>>2)+(a-from)*W,(L>>2)+(to-from)*W);else to=a;from=a;
   for(;to<b;){const rows=Math.min(S,b-to);U8.set(d.subarray(to*stride,(to+rows)*stride),px);k.luma_rows(W*rows,px,L+(to-a)*W*4);to+=rows;}
   k.box_blur(L,F,A,acc,W,b-a,r1);k.box_blur(F,B,A,acc,W,b-a,r1);k.box_blur(B,F,A,acc,W,b-a,r1);
   U8.set(d.subarray(y0*stride,y1*stride),px);
   for(let y=y0;y<y1;y++){const t=(y+.5)/s-.5,v=t<0?0:t>qh-1?qh-1:t,qy=Math.min(qh-2,Math.floor(v)),off=(y-a)*W*4;k.detail_row(W,px+(y-y0)*stride,L+off,F+off,q+qy*qw*4,q+(qy+1)*qw*4,qx,qf,v-qy,core,k1,k2,tu,td,toneN);}
   d.set(U8.subarray(px,px+(y1-y0)*stride),y0*stride);
  }
  return true;
 }
 // ray-film-looks.js apply(): the 33³ colour table (Float32Array).
 function look(d,T){
  if(!k||!api.enabled||!(d instanceof Uint8ClampedArray)||d.length<4096)return false;const n=1<<18,m=plan([n,T.length*4]);if(!m)return false;const [px,t]=m;F32.set(T,t>>2);
  for(let i=0;i<d.length;i+=n){const part=d.subarray(i,Math.min(d.length,i+n));U8.set(part,px);k.look_rows(part.length>>2,px,t);part.set(U8.subarray(px,px+part.length));}
  return true;
 }
 // Cubic (Hermite) tables of f over n steps, from its values and slopes: the powers of the row loop below.
 let powers=null;function curves(){if(powers)return powers;const make=(f,g,n,to)=>{const T=new Float64Array((to+1)*4),h=1/n;for(let i=0;i<=to;i++){const a=f(i/n),b=f((i+1)/n),p=g(i/n)*h,q=g((i+1)/n)*h;T.set([a,p,3*(b-a)-2*p-q,2*(a-b)+p+q],i*4);}return T;},s=x=>(x+.055)/1.055;
  return powers={lin:make(x=>s(x)**2.4,x=>2.4/1.055*s(x)**1.4,4096,4096),two:make(x=>2**x,x=>Math.LN2*2**x,1024,1023)};}
 const GRIDS=['A','O','keep','rim','mask','spill','field','level','fg','bg','beside','skin','soft','hair','near','fr','fg0','fb'],SMOOTHED=['I','cr','cb','cI','cR','cB','cD','cE','ring'];
 // person-rescue-core.js render(): the smoothed planes of a full frame, handed out one row at a time. A full-size photo used
 // to hold about twenty planes of 48 MB at once; here only the rows the filters reach across are kept. Rows are read from d
 // well before the caller writes them. o: top (weight), r1, r2, r3, re (radii), e1, e2, e3, ee (epsilons),
 // grids (the plan's planes by name, w × h), matte ({width,height,coef} or null), LIN, SRGB (tables), set (amount, cloth, tint).
 function lamp(d,W,H,o){
  const {top,r1,r2,r3,re,w,h,matte}=o,most=Math.max(r1,r2,r3,re);if(!k||!api.enabled||!(d instanceof Uint8ClampedArray)||W<2*most+2||H<2*most+2)return null;
  const L=Math.max(2*r1,2*r2,2*r1+2*r3,2*re)+1,row=((W*4)+15)&~15,sizes=[],want=n=>sizes.push(n)-1;
  const px=want(W*4),sum=want(W*16),ps=want(16),pd=want(16),planes={};for(const n of ['I','cr','cb','w','cI','cR','cB','cE','cD','ring'])planes[n]={slot:want(row*(L+1))};
  const temp=Array.from({length:8},()=>want(row)),boxes=[],box=r=>{const b={r,n:2*r+2,slot:want(row*(2*r+2)),s:want(row),o:want(row)};boxes.push(b);return b;},some=(n,r)=>Array.from({length:n},()=>box(r));
  // Luma (r1), both colours (r2) and the edge copy (re) fit against the same weight and guide; the calm copy (r3) reads cI.
  const A=some(3,r1),Az=some(3,r1),C=some(7,r2),Cz=some(5,r2),E=some(3,re),Ez=some(3,re),G=some(1,re),D=some(2,r3),Dz=some(2,r3);
  // The plan's grids: the two grid rows in use, blended down, then read at every column.
  const wide=Math.max(w,matte?.width||0),gx=want(W*4),gf=want(W*4),mx=want(W*4),mf=want(W*4),mix=want(wide*4),taps=Array.from({length:matte?22:18},()=>want(row)),rowPx=want(W*4),pg=want(22*4),pn=want(9*4),set=want(48),ask=want(W*4+4),tl=want(4097*32),te=want(1024*32),tn=want(1024),tb=want(o.SRGB.length*4);
  const at=plan(sizes);if(!at)return null;const Q=curves();F64.set(Q.lin,at[tl]>>3);F64.set(Q.two,at[te]>>3);F32.set(o.LIN,at[tn]>>2);F32.set(o.SRGB,at[tb]>>2);F64.set(o.set,at[set]>>3);
  const columns=(n,X,F)=>{for(let x=0;x<W;x++){const u=(x+.5)*n/W-.5,v=u<0?0:u>n-1.001?n-1.001:u,a=v|0;I32[(at[X]>>2)+x]=a;F32[(at[F]>>2)+x]=v-a;}};columns(w,gx,gf);if(matte)columns(matte.width,mx,mf);
  for(let i=0;i<22;i++)I32[(at[pg]>>2)+i]=i<taps.length?at[taps[i]]:0;const names=[...GRIDS,...(matte?['m0','m1','m2','m3']:[])],source=[...GRIDS.map(n=>o.grids[n]),...(matte?matte.coef:[])];
  function grids(y){
   source.forEach((p,i)=>{const own=i<18,cw=own?w:matte.width,ch=own?h:matte.height,u=(y+.5)*ch/H-.5,v=u<0?0:u>ch-1.001?ch-1.001:u,a=v|0,f=v-a,at0=a*cw,to=at[mix]>>2;for(let x=0;x<cw;x++)F32[to+x]=p[at0+x]+(p[at0+cw+x]-p[at0+x])*f;k.lamp_tap(W,at[mix],at[own?gx:mx],at[own?gf:mf],at[taps[i]]);});
  }
  for(const n in planes)planes[n]=at[planes[n].slot];for(const b of boxes){b.slot=at[b.slot];b.s=at[b.s];b.o=at[b.o];F32.fill(0,b.s>>2,(b.s>>2)+W);}
  const T=temp.map(i=>at[i]),P=at[px],S=at[sum],PS=at[ps],PD=at[pd],line=(n,y)=>planes[n]+(y%(L+1))*row;
  // Rows j of several boxes with one radius go in together; from row r on, the means of row j-r come out in b.o.
  function tick(list,j,inputs){
   const r=list[0].r,n=list[0].n;if(j<H)for(let q=0;q<list.length;q+=4){const m=Math.min(4,list.length-q);for(let i=0;i<m;i++){I32[(PS>>2)+i]=inputs[q+i];I32[(PD>>2)+i]=list[q+i].slot+(j%n)*row;}k.lamp_across(W,m,PS,PD,r,S);}
   const add=(Math.min(H-1,j)%n)*row,sub=j>r?(Math.max(0,j-2*r-1)%n)*row:0;
   for(const b of list){if(j<=r)k.lamp_add(W,b.s,b.slot+add,j?1:r+1);else k.lamp_step(W,b.s,b.slot+add,b.slot+sub);if(j>=r)k.lamp_mean(W,b.s,b.o,2*r+1);}
   return j-r;
  }
  // weighted fit of planes against I: first the means, then the fitted lines, then their means.
  function fit(first,second,j,parts,eps){
   const r=first[0].r;if(j>=H+2*r)return;let y=j;
   if(j<H+r){
    const inputs=[];if(j<H){const w=line('w',j),g=line('I',j);inputs.push(w);k.lamp_pair(W,w,g,g,T[0],T[1]);inputs.push(T[0],T[1]);parts.forEach(([name],i)=>{if(name!=='I'){k.lamp_pair(W,w,g,line(name,j),T[2+i*2],T[3+i*2]);inputs.push(T[2+i*2],T[3+i*2]);}});}
    y=tick(first,j,inputs);if(y<0)return;
   }else y=j-r;
   const inputs=[];if(y<H){const [mw,mg,gg]=first;inputs.push(mw.o);parts.forEach(([name],i)=>{const own=name!=='I',mp=own?first[3+i*2]:mg,gp=own?first[4+i*2]:gg;k.lamp_fit(W,mw.o,mg.o,mp.o,gg.o,gp.o,eps,T[2+i*2],T[3+i*2]);inputs.push(T[2+i*2],T[3+i*2]);});}
   const z=tick(second,y,inputs);if(z<0||z>=H)return;parts.forEach(([,out],i)=>k.lamp_out(W,second[1+i*2].o,second[2+i*2].o,second[0].o,line('I',z),line(out,z)));
   return z;
  }
  let t=0;const luma=[['I','cI']],colours=[['cr','cR'],['cb','cB']],edge=[['I','cE']],view=n=>F32.subarray(n>>2,(n>>2)+W);
  function step(){
   const j=t++;if(j<H){U8.set(d.subarray(j*W*4,(j+1)*W*4),P);k.lamp_load(W,P,line('I',j),line('cr',j),line('cb',j),line('w',j),top,2*top-top);}
   const z=fit(A,Az,j,luma,o.e1);fit(C,Cz,j,colours,o.e2);fit(E,Ez,j,edge,o.ee);
   if(j<H+re){if(j<H)k.lamp_bright(W,line('w',j),T[0]);const y=tick(G,j,[T[0]]);if(y>=0)k.lamp_ring(W,G[0].o,line('w',y),line('ring',y));}
   // calm copy of cI, fed as its rows appear.
   const c=j-2*r1;if(c<0||c>=H+2*r3)return;let y=c;if(c<H+r3){const inputs=[];if(c<H){const g=line('cI',c);k.lamp_square(W,g,T[0]);inputs.push(g,T[0]);}y=tick(D,c,inputs);if(y<0)return;}else y=c-r3;
   const inputs=[];if(y<H){k.lamp_calm(W,D[0].o,D[1].o,o.e3,T[1],T[2]);inputs.push(T[1],T[2]);}const v=tick(Dz,y,inputs);if(v>=0&&v<H)k.lamp_line(W,Dz[0].o,Dz[1].o,line('cI',v),line('cD',v));
  }
  // Lights row y of d. ask(x,smoothed rows,grid rows) is called for the few pixels that need the exact powers; it returns 1 or 0.
  return(y,exact)=>{
   while(t<=y+L-1)step();grids(y);SMOOTHED.forEach((n,i)=>{I32[(at[pn]>>2)+i]=line(n,y);});F64[(at[set]>>3)+5]=y;const to=y*W*4;U8.set(d.subarray(to,to+W*4),at[rowPx]);
   if(o.whole){const s={},g={};let n=0;for(const p of SMOOTHED)s[p]=view(line(p,y));names.forEach((p,i)=>{g[p]=view(at[taps[i]]);});for(let x=0;x<W;x++)n+=exact(x,s,g);return n;}
   let n=k.lamp_row(W,at[rowPx],at[pg],at[pn],at[set],at[tl],at[te],at[tn],at[tb],at[ask]);d.set(U8.subarray(at[rowPx],at[rowPx]+W*4),to);
   const asked=I32[at[ask]>>2];if(asked){const s={},g={};for(const n of SMOOTHED)s[n]=view(line(n,y));names.forEach((n,i)=>{g[n]=view(at[taps[i]]);});for(let i=1;i<=asked;i++)n+=exact(I32[(at[ask]>>2)+i],s,g);}
   return n;
  };
 }
 const api={VERSION:1,SOURCE,enabled:true,start,get ready(){return!!k;},noise,grain,detail,look,lamp};return api;
});
