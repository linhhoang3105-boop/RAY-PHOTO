/* RAY pixel kernels (v219): WebAssembly twins of the heaviest per-pixel loops (noise, film grain, detail, film colour table).
   Same arithmetic in the same order as the JavaScript they stand in for, so the bytes are the same; each call returns
   false when it cannot run (no WebAssembly SIMD, too little memory, transparent pixels) and the caller's own loop does the work.
   GENERATED into dist/darkroom/pixel-kernels.js by scripts/build-pixel-kernels.mjs from source/pixel-kernels/. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports){module.exports=api;api.start(true);}else{root.RayPixels=api;api.start(false);}})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const SOURCE='@@SOURCE@@',CODE='@@CODE@@';
 const STRIP=32,MAX_PAGES=640;let k=null,memory=null,base=0,U8=null,F32=null,F64=null,I32=null;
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
 const api={VERSION:1,SOURCE,enabled:true,start,get ready(){return!!k;},noise,grain,detail,look};return api;
});
