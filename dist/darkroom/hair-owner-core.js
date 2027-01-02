/* Whose hair is it, in a photo of several people (v269). Hair runs down from a head: a long-haired person behind a
   short-haired face that is nearer to the camera keeps the half that falls beside that face. Each head starts from the
   hair over its forehead and crown, and the hair goes to the head it is reached from most easily, where going along the
   strands costs little and stepping across them, over a colour edge or through thin hair costs more. Hair that no head
   reaches keeps the owner it had; where two heads are as near, the owner is left open (0).
   UMD: window.RayHairOwner / require(). Works on the recognition's maps and a small copy of the photo; no page needed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayHairOwner=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
// the steps on the grid: to the eight cells around and, like a knight, between those directions, so that tilted hair costs no more
const STEPS=[];for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const a=Math.abs(i),b=Math.abs(j);if(a+b===3||a<2&&b<2&&a+b)STEPS.push([i,j,Math.hypot(i,j)]);}
const GRID=384,PHOTO=1152,ALONG=2.5,THIN=1.5,COLOUR=10,OPEN=1.5,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
// how a head is held, in a W x H picture: centre, half width and height, and the tilt from the face's top to its chin
function headOf(person,W,H){
 const g=person.g,f=person.face,a=f&&f[10],b=f&&f[152];let roll=0;if(a&&b){const dx=(b.x-a.x)*W,dy=(b.y-a.y)*H;if(Math.hypot(dx,dy)>1)roll=Math.atan2(-dx,dy);}
 const c=Math.cos(roll),s=Math.sin(roll);let cx=g.cx*W,cy=g.cy*H,ax=g.w*W/2,ay=g.h*H/2;
 if(a&&b&&f.length>400){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const q of f){if(!q)continue;const x=q.x*W,y=q.y*H,u=x*c+y*s,v=y*c-x*s;if(u<x0)x0=u;if(u>x1)x1=u;if(v<y0)y0=v;if(v>y1)y1=v;}
  const u=(x0+x1)/2,v=(y0+y1)/2;if(Number.isFinite(u+v)){cx=u*c-v*s;cy=u*s+v*c;ax=(x1-x0)/2;ay=(y1-y0)/2;}}
 return{cx,cy,ax:Math.max(1,ax),ay:Math.max(1,ay),c,s};}
// one face found twice: only the larger find takes the hair
function twins(heads){const out=heads.map(()=>false);for(let i=0;i<heads.length;i++)for(let j=0;j<i;j++){if(out[i]||out[j])continue;const a=heads[i],b=heads[j];
  if(Math.hypot(a.cx-b.cx,a.cy-b.cy)<.7*Math.min(a.ax,b.ax,a.ay,b.ay))out[a.ax*a.ay>b.ax*b.ay?j:i]=true;}return out;}
function box(a,w,h,r){const N=w*h,t=new Float32Array(N),o=new Float32Array(N);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0,c=0;for(let i=Math.max(0,x-r);i<=Math.min(w-1,x+r);i++){s+=a[y*w+i];c++;}t[y*w+x]=s/c;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0,c=0;for(let i=Math.max(0,y-r);i<=Math.min(h-1,y+r);i++){s+=t[i*w+x];c++;}o[y*w+x]=s/c;}return o;}
// maps: {width,height,hair,skin}; people: [{g,face}]; pixels: RGBA of the photo at PW x PH; prior: the owners so far.
// Returns the new owners (person number from 1, 0 = open) on the maps' grid, or null when there is nothing to part
function assign(maps,people,pixels,PW,PH,prior){
 const{width:W,height:H,hair:hm,skin:sm}=maps,n=people.length;if(n<2||n>254||!hm||hm.length!==W*H||pixels.length!==PW*PH*4)return null;
 const sc=Math.min(1,GRID/Math.max(W,H),PW/W,PH/H),GW=Math.max(1,Math.round(W*sc)),GH=Math.max(1,Math.round(H*sc)),N=GW*GH,cellOf=(x,y,w,h)=>Math.min(GH-1,Math.floor((y+.5)*GH/h))*GW+Math.min(GW-1,Math.floor((x+.5)*GW/w));
 const hair=new Float32Array(N),count=new Float32Array(N);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=cellOf(x,y,W,H);hair[j]+=hm[y*W+x]/255;count[j]++;}
 for(let k=0;k<N;k++)hair[k]/=count[k]||1;
 // the mean colour of each cell, and the way its strands run
 const R=new Float32Array(N),G=new Float32Array(N),B=new Float32Array(N),L=new Float32Array(PW*PH);let xx=new Float32Array(N),yy=new Float32Array(N),xy=new Float32Array(N);count.fill(0);
 for(let k=0;k<PW*PH;k++)L[k]=Math.sqrt(.3*pixels[4*k]+.59*pixels[4*k+1]+.11*pixels[4*k+2]);
 for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){const k=y*PW+x,j=cellOf(x,y,PW,PH);R[j]+=pixels[4*k];G[j]+=pixels[4*k+1];B[j]+=pixels[4*k+2];count[j]++;
  if(x&&y&&x<PW-1&&y<PH-1){const gx=L[k+1]-L[k-1],gy=L[k+PW]-L[k-PW];xx[j]+=gx*gx;yy[j]+=gy*gy;xy[j]+=gx*gy;}}
 for(let k=0;k<N;k++){const c=count[k]||1,w=clamp((hair[k]-.5)*2.5);R[k]/=c;G[k]/=c;B[k]/=c;xx[k]*=w;yy[k]*=w;xy[k]*=w;}// the edge to the background is no strand
 xx=box(xx,GW,GH,2);yy=box(yy,GW,GH,2);xy=box(xy,GW,GH,2);
 const tx=new Float32Array(N),ty=new Float32Array(N),sure=new Float32Array(N);
 for(let k=0;k<N;k++){const d=xx[k]-yy[k],t=xx[k]+yy[k],q=t>1e-4?Math.hypot(d,2*xy[k])/t:0,a=.5*Math.atan2(2*xy[k],d);sure[k]=q*q;tx[k]=-Math.sin(a);ty[k]=Math.cos(a);}
 // the head each piece of hair lies nearest to, measured in head sizes
 const heads=people.map(p=>headOf(p,GW,GH)),twin=twins(heads),near=new Float32Array(N).fill(Infinity),who=new Uint8Array(N);
 const at=(h,k)=>{const x=k%GW+.5-h.cx,y=Math.floor(k/GW)+.5-h.cy;return[(x*h.c+y*h.s)/h.ax,(y*h.c-x*h.s)/h.ay];};
 heads.forEach((h,i)=>{if(twin[i])return;for(let k=0;k<N;k++){if(hair[k]<.35)continue;const[u,v]=at(h,k),d=Math.hypot(u,v<0?v*.85:v);if(d<near[k]){near[k]=d;who[k]=i+1;}}});
 const best=new Float32Array(N).fill(Infinity),second=new Float32Array(N).fill(Infinity),owner=new Uint8Array(N),D=new Float32Array(N),Q=[],S=[];
 const push=(k,d)=>{let i=Q.length;Q.push(k);S.push(d);while(i){const p=(i-1)>>1;if(S[p]<=d)break;Q[i]=Q[p];S[i]=S[p];i=p;}Q[i]=k;S[i]=d;};
 const grow=(seeds,id)=>{D.fill(Infinity);Q.length=S.length=0;for(const[k,d]of seeds){D[k]=Math.fround(d);push(k,D[k]);}
  while(Q.length){const k=Q[0],d=S[0],last=Q.pop(),ld=S.pop();if(Q.length){let i=0;while(2*i+1<Q.length){let j=2*i+1;if(j+1<Q.length&&S[j+1]<S[j])j++;if(S[j]>=ld)break;Q[i]=Q[j];S[i]=S[j];i=j;}Q[i]=last;S[i]=ld;}
   if(D[k]!==d)continue;const x=k%GW,y=(k-x)/GW;
   for(const[i,j,l]of STEPS){const u=x+i,v=y+j;if(u<0||v<0||u>=GW||v>=GH)continue;const q=v*GW+u;if(hair[q]<.12||l>2&&(hair[(y+Math.sign(j))*GW+x+Math.trunc(i/2)]<.12||hair[(y+Math.trunc(j/2))*GW+x+Math.sign(i)]<.12))continue;
    const across=Math.abs(i*ty[q]-j*tx[q])/l,edge=Math.hypot(R[q]-R[k],G[q]-G[k],B[q]-B[k])/441,t=Math.fround(d+l*(1+ALONG*sure[q]*across*across+THIN*(1-hair[q]))+COLOUR*edge);if(t<D[q]){D[q]=t;push(q,t);}}}
  for(let k=0;k<N;k++)if(D[k]<best[k]){second[k]=best[k];best[k]=D[k];owner[k]=id;}else if(D[k]<second[k])second[k]=D[k];};
 let grown=0;heads.forEach((h,i)=>{if(twin[i])return;const own=[],crown=[];for(let k=0;k<N;k++)if(who[k]===i+1){own.push(k);const[u,v]=at(h,k);if(v<-.75&&v>-2&&Math.abs(u)<.6)crown.push([k,0]);}
  // under a cap no crown shows: the hair right beside the face, as far along as if it came from the crown, so that a
  // neighbour's long hair hanging there is not taken for this head's
  const seeds=crown.length>3?crown:own.filter(k=>near[k]<1.35).map(k=>{const[u,v]=at(h,k);return[k,Math.hypot(u*h.ax,Math.max(0,v+1.2)*h.ay)];});if(seeds.length){grow(seeds,i+1);grown++;}});
 if(!grown)return null;
 const out=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=y*W+x;if(hm[k]<8||sm&&sm[k]>=160)continue;const j=cellOf(x,y,W,H),was=prior?prior[k]:0;out[k]=!owner[j]?twin[was-1]?0:was:second[j]-best[j]<=OPEN?0:owner[j];}
 return out;}
return{assign,headOf,PHOTO};});
