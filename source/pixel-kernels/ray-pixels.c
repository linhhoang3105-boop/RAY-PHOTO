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

/* ---- person-rescue-core.js render(): the smoothed planes, row by row (v231) ------------------------------------------ */
/* luma, the two colour differences and the "how dark" weight of one row. t1=2*top-top, as smooth() computes it. */
void EXPORT(lamp_load)(int W,const uint8_t *restrict px,mf I,mf cr,mf cb,mf w,double top,double t1){
 for(int x=0;x<W;x++){const double r=px[x*4],g=px[x*4+1],b=px[x*4+2],y=(.299*r+.587*g+.114*b)/255;I[x]=(float)y;cr[x]=(float)(r/255-y);cb[x]=(float)(b/255-y);}
 for(int x=0;x<W;x++){double t=((double)I[x]-top)/t1;t=t<0?0:t>1?1:t;w[x]=(float)(1-.998*(t*t*(3-2*t)));}
}
/* boxPass() along one row for n rows at once (n <= 4): the running sums first (they depend on each other), then the divisions. */
void EXPORT(lamp_across)(int W,int n,const float *const *src,float *const *dst,int r,double *restrict sum){
 const double span=2*r+1;const int last=W-1;
 for(int q=0;q<n;q+=2){
  const int two=q+1<n;cf a=src[q],b=two?src[q+1]:src[q];double s=0,u=0;
  for(int k=-r;k<=r;k++){const int i=k<0?0:k>last?last:k;s+=(double)a[i];u+=(double)b[i];}
  for(int x=0;x<W;x++){sum[x*2]=s;sum[x*2+1]=u;const int i=x+r+1<last?x+r+1:last,j=x-r>0?x-r:0;s+=(double)a[i]-(double)a[j];u+=(double)b[i]-(double)b[j];}
  mf o=dst[q];for(int x=0;x<W;x++)o[x]=(float)(sum[x*2]/span);
  if(two){mf p=dst[q+1];for(int x=0;x<W;x++)p[x]=(float)(sum[x*2+1]/span);}
 }
}
/* boxPass() down the columns: single-precision sums, as the JavaScript keeps them. */
void EXPORT(lamp_add)(int W,mf s,cf a,int times){for(int k=0;k<times;k++)for(int x=0;x<W;x++)s[x]+=a[x];}
void EXPORT(lamp_step)(int W,mf s,cf a,cf b){for(int x=0;x<W;x++)s[x]=(float)((double)s[x]+((double)a[x]-(double)b[x]));}
void EXPORT(lamp_mean)(int W,cf s,mf o,float span){for(int x=0;x<W;x++)o[x]=s[x]/span;}
/* calmColour(): v = weight, g = guide, q = the plane. */
void EXPORT(lamp_pair)(int W,cf v,cf g,cf q,mf vq,mf vgq){for(int x=0;x<W;x++)vq[x]=v[x]*q[x];for(int x=0;x<W;x++)vgq[x]=(float)((double)v[x]*(double)g[x]*(double)q[x]);}
void EXPORT(lamp_fit)(int W,const float *mw,const float *mg,const float *mp,const float *gg,const float *gp,double eps,mf a,mf b){
 for(int x=0;x<W;x++){const double m=mw[x],k=1/m,g=(double)mg[x]*k,q=(double)mp[x]*k;double v=(double)gg[x]*k-g*g;v=v>0?v:0;const double s=((double)gp[x]*k-g*q)/(v+eps);a[x]=(float)(s*m);b[x]=(float)((q-s*g)*m);}
}
void EXPORT(lamp_out)(int W,cf a,cf b,cf ww,cf g,mf o){for(int x=0;x<W;x++)o[x]=(float)(((double)a[x]*(double)g[x]+(double)b[x])/(double)ww[x]);}
/* calm() of a plane guided by itself. */
void EXPORT(lamp_square)(int W,cf g,mf o){for(int x=0;x<W;x++)o[x]=g[x]*g[x];}
void EXPORT(lamp_calm)(int W,cf mg,cf gg,double eps,mf a,mf b){for(int x=0;x<W;x++){const double m=mg[x];double v=(double)gg[x]-m*m;v=v>0?v:0;a[x]=(float)(v/(v+eps));}for(int x=0;x<W;x++)b[x]=(float)((double)mg[x]-(double)a[x]*(double)mg[x]);}
void EXPORT(lamp_line)(int W,cf a,cf b,cf g,mf o){for(int x=0;x<W;x++)o[x]=(float)((double)a[x]*(double)g[x]+(double)b[x]);}
void EXPORT(lamp_bright)(int W,cf w,mf o){for(int x=0;x<W;x++)o[x]=1-w[x];}
void EXPORT(lamp_ring)(int W,cf m,cf w,mf o){for(int x=0;x<W;x++){double t=((double)m[x]-.004)/(.05-.004),u=((double)w[x]-.5)/(.95-.5);t=t<0?0:t>1?1:t;u=u<0?0:u>1?1:u;o[x]=(float)(t*t*(3-2*t)*(u*u*(3-2*u)));}}
/* rowSampler(): one grid row read at W columns. */
void EXPORT(lamp_tap)(int W,cf row,const int *restrict X,cf F,mf o){for(int x=0;x<W;x++){const int i=X[x];const double a=row[i];o[x]=(float)(a+((double)row[i+1]-a)*(double)F[x]);}}
/* render(), one row. The powers come from fine cubic tables (right to about 1e-15); a pixel whose answer lies so close to a
   step (a rounding, a threshold) that this could matter is left alone and its x goes into `ask`: the JavaScript does it.
   g: the plan's grids read at every column, in the order of GRIDS in pixel-kernels.js; g[18..21] the matte or 0.
   s: I cr cb cI cR cB cD cE ring. o: amount cloth tint.r tint.g tint.b y. Returns the pixels changed; ask[0] = how many to ask. */
static inline double cube_(cd c,double t){return((c[3]*t+c[2])*t+c[1])*t+c[0];}
static inline double lin_(double s,cd T){if(s<=.04045)return s/12.92;const double u=s*4096;const int k=(int)u;return cube_(T+k*4,u-k);}
static inline double two_(double e,cd T){const double u=e*1024;const int k=(int)u;return cube_(T+(k&1023)*4,u-k)*(double)(1<<(k>>10));}
static inline double clamp_(double v,double a,double b){return v<a?a:v>b?b:v;}
static inline double ease_(double t){t=t<0?0:t>1?1:t;return t*t*(3-2*t);}
static inline double max_(double a,double b){return a>b?a:b;}
static inline double min_(double a,double b){return a<b?a:b;}
#define EASE(a,b,x) ease_(((x)-(a))/((b)-(a)))
#define NEAR(v,at) (fabs_((v)-(at))<1e-9)
static inline double shown_(double v,cf T){if(v<=0)return 0;if(v>=1)return 255;const double u=v*8192;const int k=(int)u;return(double)T[k]+((double)T[k+1]-(double)T[k])*(u-k);}
static inline double lift_(double v,double k,double e,double under,double more){const double u=v-k,l=u>e?u:u<-e?0:(u+e)*(u+e)/(4*e);return v+more*(l>under?l:under);}
int EXPORT(lamp_row)(int W,uint8_t *restrict px,const float *const *g,const float *const *s,cd o,cd TL,cd TE,cf LIN,cf SRGB,int *restrict ask){
 cf A=g[0],O=g[1],keep=g[2],rim=g[3],mask=g[4],spill=g[5],field=g[6],level=g[7],fg=g[8],bg=g[9],beside=g[10],skin=g[11],soft=g[12],hair=g[13],near=g[14],fr=g[15],fg0=g[16],fb=g[17],m0=g[18],m1=g[19],m2=g[20],m3=g[21];
 cf I=s[0],cr=s[1],cb=s[2],cI=s[3],cR=s[4],cB=s[5],cD=s[6],cE=s[7],ring=s[8];
 const double amount=o[0],cloth=o[1],y=o[5],step=.35;int changed=0,asks=0;
 for(int x=0;x<W;x++){
  uint8_t *p=px+x*4;const double ev=(double)field[x]*amount;if(ev<.02||!p[3])continue;
  const double r=p[0],gr=p[1],b=p[2],rg=ring[x],i0=I[x],even=((double)cE[x]-i0)*rg,s0=(.2126*r+.7152*gr+.0722*b)/255+even,shown=clamp_((double)A[x]*s0+(double)O[x],.002,1);
  const double kp=keep[x],mk=mask[x],F=fg[x],Bk=bg[x],F5=max_(1e-5,F),ratio=Bk/F5;
  double a=mk;if(m0){const double t=((double)m0[x]*r+(double)m1[x]*gr+(double)m2[x]*b)/255+(double)m3[x];a=EASE(.08,.92,t)*kp;}
  const double lr=LIN[p[0]],lg=LIN[p[1]],lz=LIN[p[2]],yl=rg>.02?lin_(clamp_(s0,0,1),TL):.2126*lr+.7152*lg+.0722*lz;
  if(kp>.02&&ratio>2){const double u=clamp_((Bk-yl)/(Bk-F),0,1)*EASE(2,5,ratio)*kp*EASE(.04,.35,mk);if(u>a)a=u;}
  {const double dd=(1-EASE(.006,.02,F))*(1-EASE(2,5,yl/F5));if(dd>0)a+=((double)soft[x]-a)*dd;}
  if(a==0&&shown>.3815)continue;
  const double base=lin_(shown,TL),lv=level[x],c=clamp_(lv*2.2,.006,.12),fR=fr[x],fG=fg0[x],fB=fb[x],fy=.2126*fR+.7152*fG+.0722*fB,fe=max_(1e-5,fy);
  if(NEAR(a,.97)||NEAR(a,.03)||NEAR(a,.02)){ask[++asks]=x;continue;}
  double fgY=a>.97?base:base*a+F*(1-a);if(ratio>3&&a>.02)fgY=min_(fgY,1.6*max_(yl,F));const double bgY=a<.03?base:base*(1-a)+Bk*a;
  const double gap=max_(lv*step,lv-fy),k0=a==0?0:(two_(ev,TE)-1)*lv/gap*(c+lv),k1=bgY>=.12?0:(two_(ev*(double)spill[x],TE)-1)*lv/gap*(c+lv);
  const double hs=hair[x],hr=EASE(.25,.8,hs)*(1-EASE(.9,2,yl/lv)),steady=ratio>3?rim[x]:0,be=beside[x],seen=fgY+(min_(be,lv)-fgY)*steady,sk=skin[x];
  const double body=max_(near[x],hs),known=max_(EASE(.1,1.1,(seen-fy)/fe),EASE(.3,.7,sk)),kf=k0/(c+fgY)*(1-(.5+.3*(1-cloth))*hr)*(.12+.88*known)*(cloth<1?cloth+(1-cloth)*body:1),kb=k1/(c+bgY)*(1-EASE(.02,.12,bgY));
  const double lf=a*fgY,lb=(1-a)*bgY,sum=lf+lb+1e-6,more=(lf*kf+lb*kb)/sum,gain=1+more;
  if(NEAR(gain,1.004)){ask[++asks]=x;continue;}if(gain<1.004)continue;
  const double t=EASE(1.15,3.2,gain),own=lf/sum,ci=cI[x],low=t*(1-EASE(.05,.13,ci)),yn=ci+((double)cE[x]-ci)*rg,yc=yn+((double)cD[x]-yn)*low*(1-rg),yy=i0+(yc-i0)*t,rr=(double)cr[x]+((double)cR[x]-(double)cr[x])*t,bb=(double)cb[x]+((double)cB[x]-(double)cb[x])*t;
  const double r0=clamp_(yy+rr,0,1),b0=clamp_(yy+bb,0,1),g0=clamp_(yy-(.299*rr+.114*bb)/.587,0,1);
  /* t follows the gain, so r0, g0, b0 are not exact either: the foot of the sRGB curve is one more step. */
  if(NEAR(r0,.04045)||NEAR(g0,.04045)||NEAR(b0,.04045)){ask[++asks]=x;continue;}
  double R=lin_(r0,TL),G=lin_(g0,TL),B=lin_(b0,TL);
  const double mx0=max_(max_(R,G),B),sat0=mx0>0?(mx0-min_(min_(R,G),B))/mx0:0;
  const double rm=rim[x],un=ratio>4&&rm>.01?rm*EASE(4,12,ratio)*EASE(.6,.98,a)*.7*max_(0,min_(be,lv*.4)-fy)*(1-.5*hr):0,e=.35*fy+1e-5;
  R=lift_(R,fR,e,un,more);G=lift_(G,fG,e,un,more);B=lift_(B,fB,e,un,more);
  {const double mx=max_(max_(R,G),B),mn=min_(min_(R,G),B),sat=mx>0?(mx-mn)/mx:0,cap=1.08*sat0+.03;if(sat>cap){const double y1=.2126*R+.7152*G+.0722*B,q1=(mx*(1-cap)-mn)/max_(1e-6,y1-mn+(1-cap)*(mx-y1)),z=clamp_(q1,0,1);R+=(y1-R)*z;G+=(y1-G)*z;B+=(y1-B)*z;}}
  const double over=(yl-fy)/max_(1e-5,lv-fy),L=.2126*R+.7152*G+.0722*B;double ds=max_(max_(.2+.42*(1-EASE(.1,.5,over)),.88*hr),.85*steady*(1-EASE(.5,1.2,yl/lv)));if(cloth<1)ds=max_(ds,.75*(1-body)*(1-EASE(.25,.9,over)));ds=t*ds;R+=(L-R)*ds;G+=(L-G)*ds;B+=(L-B)*ds;
  const double tw=t*own*(.12+.88*EASE(.1,.5,sk));R*=1+(o[2]-1)*tw;G*=1+(o[3]-1)*tw;B*=1+(o[4]-1)*tw;
  {const double sw=.55*EASE(1.6,3.4,ev)*tw*EASE(.35,.75,sk)*(1-EASE(1.6,3,yl/lv));if(NEAR(sw,.01)){ask[++asks]=x;continue;}if(sw>.01){const double y1=.2126*R+.7152*G+.0722*B;R+=(1.5*y1-R)*sw;G+=(.893*y1-G)*sw;B+=(.587*y1-B)*sw;}}
  {const double pk=max_(max_(R,G),B),was=max_(max_(lr,lg),lz);if(pk>.5&&NEAR(pk,was)){ask[++asks]=x;continue;}if(pk>.6&&pk>was){const double kn=max_(.6,was*.98),room=max_(.02,.97-kn),q=pk-kn;if(q>0){const double v=(kn+room*q/(room+q))/pk;R*=v;G*=v;B*=v;}}}
  double w=.06711056*x+.00583715*y;w-=(double)(int)w;w*=52.9829189;w-=(double)(int)w;const double dn=w-.5;
  const double v0=shown_(R,SRGB)+dn+.5,v1=shown_(G,SRGB)+dn+.5,v2=shown_(B,SRGB)+dn+.5,f0=v0-(double)(int)v0,f1=v1-(double)(int)v1,f2=v2-(double)(int)v2;
  if(f0<1e-6||f0>1-1e-6||f1<1e-6||f1>1-1e-6||f2<1e-6||f2>1-1e-6){ask[++asks]=x;continue;}
  {const int q0=(int)v0,q1=(int)v1,q2=(int)v2;p[0]=q0>255?255:q0;p[1]=q1>255?255:q1;p[2]=q2>255?255:q2;}changed++;
 }
 ask[0]=asks;return changed;
}
