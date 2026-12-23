/* RAY pixel kernels (v219): the heaviest per-pixel loops of the full-size save, in WebAssembly.
   Each function repeats, operation for operation and in the same order, the JavaScript loop named above it, so every
   byte comes out the same; dist/darkroom/pixel-kernels.js falls back to that JavaScript when WebAssembly SIMD is missing.
   Build: npm run kernels:build. No library, no allocation: the caller lays out memory from __heap_base. */
#include <stdint.h>
#define EXPORT(name) __attribute__((export_name(#name))) name
#define CH 256
typedef const double *restrict cd;typedef double *restrict md;typedef const float *restrict cf;typedef float *restrict mf;
static inline double fabs_(double x){return __builtin_fabs(x);}
/* Math.round for x >= 0 (0.49999999999999994 is the one value x+.5 would round up). */
static inline int round_(double x){return x<.5?0:(int)(x+.5);}
static inline double unit(double v){return v<0?0:v>1?1:v;}
/* Uint8ClampedArray store: ties to even, clamped. */
static inline uint8_t byte_(double v){return v<=0?0:v>=255?255:(uint8_t)(int)__builtin_rint(v);}

/* ---- light-recovery-restoration.js noise(): one opaque row ------------------------------------------------------- */
/* Rows are padded by 3 replicated samples at both ends, so x±1 and x±3 need no clamping. */
void EXPORT(noise_load)(int W,const uint8_t *restrict px,md Y,md RG,md BG){
 for(int x=0;x<W;x++){double r=px[x*4],g=px[x*4+1],b=px[x*4+2];Y[x]=(.2126*r+.7152*g+.0722*b)/255;RG[x]=(r-g)/255;BG[x]=(b-g)/255;}
 for(int k=1;k<=3;k++){Y[-k]=Y[0];RG[-k]=RG[0];BG[-k]=BG[0];Y[W-1+k]=Y[W-1];RG[W-1+k]=RG[W-1];BG[W-1+k]=BG[W-1];}
}
typedef struct{double power,flatA,flatW,sigma2,floorV,detailA,detailW,colour,luma;}NoiseSet;
/* rows: Y,RG,BG pointers of the current row, up 1, down 1, up 3, down 3. allowed: coverage per pixel or 0. */
void EXPORT(noise_row)(int W,uint8_t *restrict px,const double *const *rows,cd allowed,cd rangeY,cd near45,cd rangeC,cd shadow,cd LIN,const uint8_t *restrict SRGB,const NoiseSet *restrict o){
 static double sY[CH],sY2[CH],wY[CH],sR[CH],sB[CH],wC[CH],w[CH],c[CH],oR[CH],oG[CH],oB[CH];static int iy[CH],ic[CH];
 static const int rowOf[8]={0,0,1,2,0,0,3,4},dx[8]={-1,1,0,0,-3,3,0,0};const double WHITE=LIN[254];
 for(int at=0;at<W;at+=CH){
  const int n=W-at<CH?W-at:CH;cd y0=rows[0]+at,rg0=rows[1]+at,bg0=rows[2]+at;
  for(int x=0;x<n;x++){sY[x]=y0[x]*2;sY2[x]=y0[x]*y0[x]*2;wY[x]=2;sR[x]=rg0[x]*2;sB[x]=bg0[x]*2;wC[x]=2;}
  for(int q=0;q<8;q++){
   const int r=rowOf[q]*3;cd yn=rows[r]+at+dx[q],rg=rows[r+1]+at+dx[q],bg=rows[r+2]+at+dx[q],ty=q<4?rangeY:near45;
   for(int x=0;x<n;x++){double e=fabs_((yn[x]-y0[x])*255),u=fabs_(rg[x]-rg0[x]),v=fabs_(bg[x]-bg0[x]);u=v>u?v:u;u*=255;iy[x]=e<.5?0:(int)(e+.5);ic[x]=u<.5?0:(int)(u+.5);}
   for(int x=0;x<n;x++){w[x]=ty[iy[x]];c[x]=rangeC[ic[x]];}
   for(int x=0;x<n;x++){const double a=w[x],b=a*c[x];sY[x]+=yn[x]*a;sY2[x]+=yn[x]*yn[x]*a;wY[x]+=a;sR[x]+=rg[x]*b;sB[x]+=bg[x]*b;wC[x]+=b;}
  }
  cd up=rows[3]+at,down=rows[6]+at;
  for(int x=0;x<n;x++)w[x]=shadow[(int)(y0[x]*255+.5)];
  for(int x=0;x<n;x++){
   double ga=fabs_(y0[x-1]-y0[x+1]),gb=fabs_(up[x]-down[x]);ga=gb>ga?gb:ga;
   const double meanY=sY[x]/wY[x];double variance=sY2[x]/wY[x]-meanY*meanY;variance=variance>0?variance:0;const double residual=fabs_(y0[x]-meanY);
   double t=(ga-o->flatA)/o->flatW;t=t<0?0:t>1?1:t;const double flat=1-t*t*(3-2*t);double shrink=o->sigma2/(o->floorV>variance?o->floorV:variance);shrink=shrink>1?1:shrink;shrink=o->luma?shrink:0;
   t=(residual-o->detailA)/o->detailW;t=t<0?0:t>1?1:t;const double realDetail=1-t*t*(3-2*t),power=o->power*w[x];
   const double nY=y0[x]+(meanY-y0[x])*power*.80*flat*shrink*realDetail,nR=rg0[x]+(sR[x]/wC[x]-rg0[x])*power*o->colour,nB=bg0[x]+(sB[x]/wC[x]-bg0[x])*power*o->colour,G=nY-.2126*nR-.0722*nB;
   oR[x]=unit(G+nR)*255;oG[x]=unit(G)*255;oB[x]=unit(G+nB)*255;
  }
  for(int x=0;x<n;x++){
   const double may=allowed?allowed[at+x]:1;if(!may)continue;uint8_t *p=px+(at+x)*4;const int r=p[0],g=p[1],b=p[2];
   int m=(int)oR[x];if(m>254)m=254;const double R=LIN[m]+(LIN[m+1]-LIN[m])*(oR[x]-m);m=(int)oG[x];if(m>254)m=254;const double G=LIN[m]+(LIN[m+1]-LIN[m])*(oG[x]-m);m=(int)oB[x];if(m>254)m=254;const double B=LIN[m]+(LIN[m+1]-LIN[m])*(oB[x]-m);
   const double a0=LIN[r],c0=LIN[g],e0=LIN[b];double u=a0+(R-a0)*may,v=c0+(G-c0)*may,z=e0+(B-e0)*may;
   if(fabs_(u-a0)+fabs_(v-c0)+fabs_(z-e0)<1e-12)continue;
   if(u>WHITE||v>WHITE||z>WHITE){double knee=1,k;if(r<255&&u>WHITE){k=WHITE/u;if(k<knee)knee=k;}if(g<255&&v>WHITE){k=WHITE/v;if(k<knee)knee=k;}if(b<255&&z>WHITE){k=WHITE/z;if(k<knee)knee=k;}u*=knee;v*=knee;z*=knee;}
   p[0]=SRGB[round_(unit(u)*65535)];p[1]=SRGB[round_(unit(v)*65535)];p[2]=SRGB[round_(unit(z)*65535)];
  }
 }
}

/* ---- film-texture.js ---------------------------------------------------------------------------------------------- */
void EXPORT(lattice_row)(int W,cf g,const int *restrict X,cd F,md out){for(int x=0;x<W;x++){const int i=X[x];const double f=F[x];out[x]=(double)g[i]*(1-f)+(double)g[i+1]*f;}}
static inline double next(uint32_t *s){uint32_t v=*s;v^=v<<13;v^=v>>17;v^=v<<5;*s=v;return v/4294967296.0;}
/* One opaque row. ht/hb: halo rows or 0; ft/fb: fine grain rows or 0 (then one random value per pixel). Returns the random state. */
uint32_t EXPORT(grain_row)(int W,uint8_t *restrict px,cd ht,cd hb,double hfy,double hal,cd ct,cd cb,double cv,cd ft,cd fb,double fv,cf AMP,cf LIN,const uint8_t *restrict SRGB,double colour2,uint32_t s){
 const double hgy=1-hfy,cg=1-cv,fg=1-fv;
 for(int x=0;x<W;x++){
  uint8_t *p=px+x*4;int r=p[0],g=p[1],b=p[2];
  if(ht){const double a=ht[x],c=hb[x];if(a||c){const double h=(a*hgy+c*hfy)*hal;if(h>.002){const double R=LIN[r],G=LIN[g],B=LIN[b];int k=round_((1-(1-R)*(1-h))*4095);r=SRGB[k<4095?k:4095];k=round_((1-(1-G)*(1-h*.30))*4095);g=SRGB[k<4095?k:4095];k=round_((1-(1-B)*(1-h*.10))*4095);b=SRGB[k<4095?k:4095];}}}
  int l=(int)(r*.2126+g*.7152+b*.0722+.5);const double a=AMP[l>255?255:l];
  double f;if(ft)f=ft[x]*fg+fb[x]*fv;else{f=next(&s);f+=next(&s);f+=next(&s);f=(f-1.5)*2;}
  const double n=f*.66+(ct[x]*cg+cb[x]*cv)*.42;const double c1=(next(&s)-.5)*colour2,c2=(next(&s)-.5)*colour2,na=n*a;
  p[0]=byte_(r+na*(1+c1));p[1]=byte_(g+na);p[2]=byte_(b+na*(1+c2));
 }
 return s;
}

/* ---- clarity-core.js ----------------------------------------------------------------------------------------------- */
void EXPORT(luma_rows)(int n,const uint8_t *restrict px,mf L){for(int i=0;i<n;i++)L[i]=(float)(((double)px[i*4]*.2126+(double)px[i*4+1]*.7152+(double)px[i*4+2]*.0722)/255);}
/* q[k]+=luminance for every pixel of a row, k by column cell. */
void EXPORT(cell_row)(int W,const uint8_t *restrict px,const int *restrict cell,mf q,mf qn){for(int x=0;x<W;x++){const int k=cell[x];q[k]=(float)((double)q[k]+((double)px[x*4]*.2126+(double)px[x*4+1]*.7152+(double)px[x*4+2]*.0722)/255);qn[k]+=1;}}
void EXPORT(box_blur)(cf src,mf dst,mf tmp,md acc,int W,int H,int r){
 const double norm=1.0/(2*r+1);const int head=W<r+1?W:r+1,tail=head>W-r-1?head:W-r-1;
 for(int y=0;y<H;y++){
  cf s=src+(long)y*W;mf t=tmp+(long)y*W;const int last=W-1;double a=(double)s[0]*(r+1);for(int k=1;k<=r;k++)a+=(double)s[k<last?k:last];
  int x=0;for(;x<head;x++){t[x]=(float)(a*norm);a+=(double)s[x+r+1<last?x+r+1:last]-(double)s[0];}
  for(;x<tail;x++){t[x]=(float)(a*norm);a+=(double)s[x+r+1]-(double)s[x-r];}
  for(;x<W;x++){t[x]=(float)(a*norm);a+=(double)s[last]-(double)s[x-r>0?x-r:0];}
 }
 for(int x=0;x<W;x++)acc[x]=(double)tmp[x]*(r+1);
 for(int k=1;k<=r;k++){cf t=tmp+(long)(k<H-1?k:H-1)*W;for(int x=0;x<W;x++)acc[x]+=(double)t[x];}
 for(int y=0;y<H;y++){mf o=dst+(long)y*W;cf add=tmp+(long)(y+r+1<H-1?y+r+1:H-1)*W,sub=tmp+(long)(y-r>0?y-r:0)*W;for(int x=0;x<W;x++){o[x]=(float)(acc[x]*norm);acc[x]+=(double)add[x]-(double)sub[x];}}
}
/* One opaque row of applyDetail. m0/m1: the coarse mean's two grid rows. */
void EXPORT(detail_row)(int W,uint8_t *restrict px,cf L,cf F,cf m0,cf m1,const int *restrict QX,cd QF,double fy,double core,double k1,double k2,cf toneUp,cf toneDown,int toneN){
 static double md_[CH],raw[CH];
 for(int at=0;at<W;at+=CH){const int n=W-at<CH?W-at:CH;
  for(int x=0;x<n;x++){const int q=QX[at+x];const double fx=QF[at+x],p0=m0[q],p1=m0[q+1],p2=m1[q],p3=m1[q+1],top=p0+(p1-p0)*fx;md_[x]=top+((p2+(p3-p2)*fx)-top)*fy;}
  for(int x=0;x<n;x++){const double l=L[at+x],f=F[at+x];double d1=l-f;d1=d1>core?d1-core:d1<-core?d1+core:0;d1/=1+fabs_(d1)/.06;double d2=f-md_[x];d2/=1+fabs_(d2)/.10;raw[x]=d1*k1+d2*k2;}
  for(int x=0;x<n;x++){const double w=raw[x];if(w==0)continue;const double l=L[at+x];const int t=l<=0?0:l>=1?toneN:(int)(l*toneN+.5);double delta=w*(w>0?toneUp[t]:toneDown[t]);if(delta<.25&&delta>-.25)continue;
   uint8_t *p=px+(at+x)*4;const int R=p[0],G=p[1],B=p[2];
   if(delta>0){const int hi=R>G?(R>B?R:B):(G>B?G:B);if(hi+delta>255)delta=255-hi;}else{const int lo=R<G?(R<B?R:B):(G<B?G:B);if(lo+delta<0)delta=-lo;}
   p[0]=byte_(R+delta);p[1]=byte_(G+delta);p[2]=byte_(B+delta);}
 }
}

/* ---- ray-film-looks.js apply(): trilinear read of the 33³ table ----------------------------------------------------- */
void EXPORT(look_rows)(int n,uint8_t *restrict px,cf T){
 enum{SIZE=33,S=32,S2=SIZE*SIZE};const double k=S/255.0;static double frac[256];static int lo[256],hi[256];
 for(int v=0;v<256;v++){const double f=v*k;lo[v]=(int)f;hi[v]=lo[v]<S?lo[v]+1:S;frac[v]=f-lo[v];}
 for(int i=0;i<n;i++){uint8_t *p=px+i*4;if(!p[3])continue;const int r=p[0],g=p[1],b=p[2],r0=lo[r],g0=lo[g]*SIZE,b0=lo[b]*S2,r1=hi[r],g1=hi[g]*SIZE,b1=hi[b]*S2;const double dr=frac[r],dg=frac[g],db=frac[b];
  cf a=T+(b0+g0+r0)*3,c=T+(b0+g0+r1)*3,d=T+(b0+g1+r0)*3,e=T+(b0+g1+r1)*3,f=T+(b1+g0+r0)*3,h=T+(b1+g0+r1)*3,j=T+(b1+g1+r0)*3,m=T+(b1+g1+r1)*3;
  for(int q=0;q<3;q++){const double a0=a[q],d0=d[q],f0=f[q],j0=j[q],c00=a0+((double)c[q]-a0)*dr,c10=d0+((double)e[q]-d0)*dr,c01=f0+((double)h[q]-f0)*dr,c11=j0+((double)m[q]-j0)*dr,c0=c00+(c10-c00)*dg,c1=c01+(c11-c01)*dg;p[q]=byte_(c0+(c1-c0)*db);}
 }
}
