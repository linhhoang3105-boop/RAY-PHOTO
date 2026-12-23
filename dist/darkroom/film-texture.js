/* v204 — Chất phim (bản Gọn màu): hai dấu hiệu nhìn là biết ảnh phim mà không làm ảnh mờ đi.
   - Quầng phim (halation): ánh đỏ cam chỉ loang ra sát MÉP vùng rất sáng (đèn, cửa sổ, viền trời, vệt nắng trên tóc),
     như ánh sáng dội lại từ đế phim vào lớp cảm màu đỏ; lõi vùng sáng và phần còn lại của ảnh giữ nguyên độ nét
     (khác Quầng sáng cũ phủ nhòe cả vùng sáng lớn).
   - Hạt phim: hạt bạc hai cỡ (mịn + cụm) theo tỉ lệ ảnh nên ảnh xem trước và ảnh lưu cùng kiểu hạt; rõ nhất ở tông
     trung, mờ ở đen sâu và vùng trắng như hạt phim in thật, chủ yếu theo độ sáng với một chút sắc hạt màu
     (khác Hạt phim cũ: nhiễu trắng từng điểm, đậm ở vùng tối, nhìn như nhiễu ISO máy số).
   Một thanh "Chất phim" (P.filmTex 0…1) điều khiển cả hai; 0 không đổi điểm ảnh nào. Bản 90 màu không dùng khóa này. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports,api=factory(()=>node?require('./pixel-kernels.js'):root.RayPixels);
 if(node)module.exports=api;
 else{
  root.RayFilmTexture=api;P.filmTex=0;
  const mount=()=>{
   if(root.RAY_FILTER_SET!=='curated'||typeof addSliders!=='function'||typeof document==='undefined')return;
   const host=document.getElementById?.('grpFilm');if(!host||host.querySelector('input[data-k="filmTex"]'))return;
   addSliders(host,api.SLIDERS);const grain=host.querySelector('input[data-k="grain"]')?.closest('.row'),row=host.querySelector('input[data-k="filmTex"]')?.closest('.row');
   if(grain&&row)grain.before(row);
   if(typeof syncControls==='function')try{syncControls();}catch{}
  };
  if(typeof document!=='undefined'&&document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
 }
})(typeof globalThis!=='undefined'?globalThis:this,getPixels=>{
 'use strict';
 const SLIDERS=[['filmTex','Chất phim (hạt mịn, quầng mép sáng)',0,1]];
 const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
 const LIN=new Float32Array(256);for(let i=0;i<256;i++){const v=i/255;LIN[i]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}
 const SRGB=new Uint8Array(4096);for(let i=0;i<4096;i++){const v=i/4095;SRGB[i]=Math.round((v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)*255);}
 function rng(seed){let s=(seed>>>0)||0x9e3779b9;const next=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};next.state=()=>s;next.set=v=>{s=v>>>0;};return next;}
 function blur(src,dst,tmp,w,h,r){
  // Hai lượt hộp tách hàng/cột (gần Gauss), biên kẹp.
  for(let pass=0;pass<2;pass++){
   const a=pass?dst:src;
   for(let y=0;y<h;y++){let s=0;const o=y*w;for(let x=-r;x<=r;x++)s+=a[o+clamp(x,0,w-1)];for(let x=0;x<w;x++){tmp[o+x]=s/(2*r+1);s+=a[o+Math.min(w-1,x+r+1)]-a[o+Math.max(0,x-r)];}}
   // Chiều dọc cộng dồn cả hàng một lượt: cùng phép tính từng cột, bộ nhớ đi thẳng hàng nên nhanh hơn.
   const sum=new Float64Array(w);for(let y=-r;y<=r;y++){const o=clamp(y,0,h-1)*w;for(let x=0;x<w;x++)sum[x]+=tmp[o+x];}
   for(let y=0;y<h;y++){const o=y*w,add=Math.min(h-1,y+r+1)*w,sub=Math.max(0,y-r)*w;for(let x=0;x<w;x++){dst[o+x]=sum[x]/(2*r+1);sum[x]+=tmp[add+x]-tmp[sub+x];}}
  }
 }
 // Lưới nhiễu giá trị (≈ Gauss, trung bình 0) cỡ ô `cell` px, nội suy song tuyến lên từng điểm ảnh.
 function noiseGrid(W,H,cell,rnd){
  const gw=Math.ceil(W/cell)+2,gh=Math.ceil(H/cell)+2,g=new Float32Array(gw*gh);
  let s=rnd.state()|0,a=0;const n=g.length;for(let i=0;i<n;i++){s^=s<<13;s^=s>>>17;s^=s<<5;a=(s>>>0)/4294967296;s^=s<<13;s^=s>>>17;s^=s<<5;a+=(s>>>0)/4294967296;s^=s<<13;s^=s>>>17;s^=s<<5;a+=(s>>>0)/4294967296;g[i]=(a-1.5)*2;}
  rnd.set(s);
  return{g,gw,gh,cell};
 }
 // v218: hạt chỉ tùy cỡ ảnh, đơn vị và mã hạt. Ảnh xem trước dựng lại liên tục (kéo thanh, kéo người ghép) nên hạt của hai cỡ
 // gần nhất được giữ lại; ảnh lớn lúc lưu thì tính thẳng để không tốn bộ nhớ. Kết quả y như tính lại từ đầu.
 const KEEP=1100000,kept=[];let idle=0;
 const colour=.12,sample=(n,x,y)=>{const u=x/n.cell,v=y/n.cell,x0=u|0,y0=v|0,fx=u-x0,fy=v-y0,i=y0*n.gw+x0,g=n.g;return(g[i]*(1-fx)+g[i+1]*fx)*(1-fy)+(g[i+n.gw]*(1-fx)+g[i+n.gw+1]*fx)*fy;};
 function grids(W,H,unit,seed){const rnd=rng((Number(seed)||1)*2654435761),fine=noiseGrid(W,H,Math.max(1,unit*.9),rnd),clump=noiseGrid(W,H,Math.max(1.5,unit*2.4),rnd);return{rnd,fine,clump,perPixel:fine.cell<=1.0001};}
 function grainOf(W,H,unit,seed){
  const key=[W,H,unit,seed].join(),at=kept.findIndex(e=>e.key===key);
  if(typeof setTimeout==='function'){clearTimeout(idle);idle=setTimeout(()=>{kept.length=0;},60000);idle?.unref?.();}
  if(at>=0){const [e]=kept.splice(at,1);kept.unshift(e);return e;}
  const {rnd,fine,clump,perPixel}=grids(W,H,unit,seed),N=W*H,n=new Float64Array(N),tint=new Float64Array(N*2);
  for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k++){n[k]=(perPixel?(rnd()+rnd()+rnd()-1.5)*2:sample(fine,x,y))*.66+sample(clump,x,y)*.42;tint[k*2]=(rnd()-.5)*colour*2;tint[k*2+1]=(rnd()-.5)*colour*2;}
  const e={key,n,tint};kept.unshift(e);kept.length=Math.min(kept.length,2);return e;
 }
 function apply(image,{amount=0,unit,seed=1}={}){
  amount=clamp(Number(amount)||0);const {data:d,width:W,height:H}=image;if(!(amount>.001)||!d||W<2||H<2)return image;
  unit=Number(unit)>0?unit:W/1200;
  // ---- quầng phim sát mép vùng sáng (tính ở lưới thô, ô ≈ 1,5 đơn vị) ----
  const cell=Math.max(1,Math.round(unit*1.5)),gw=Math.max(2,Math.ceil(W/cell)),gh=Math.max(2,Math.ceil(H/cell)),M=new Float32Array(gw*gh),cnt=new Float32Array(gw*gh),col=new Int32Array(W);let solid=true;
  for(let x=0;x<W;x++)col[x]=Math.min(gw-1,(x/cell)|0);
  for(let y=0;y<H;y++){const row=Math.min(gh-1,(y/cell)|0)*gw;for(let x=0,i=y*W*4;x<W;x++,i+=4){const l=(d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722)/255,k=row+col[x];if(l>.80)M[k]+=smooth(.80,.985,l);cnt[k]++;if(!d[i+3])solid=false;}}
  let any=0;for(let k=0;k<M.length;k++){M[k]/=cnt[k]||1;any+=M[k];}
  let halo=null;
  if(any>gw*gh*.0004){
   const B=new Float32Array(M.length),T=new Float32Array(M.length),r=Math.max(1,Math.round(3.2*unit/cell*1.5));blur(M,B,T,gw,gh,r);
   halo=new Float32Array(M.length);for(let k=0;k<M.length;k++)halo[k]=clamp(B[k]*1.6-M[k]*1.1)*(1-.6*M[k]);
  }
  // ---- hạt: mịn (≈ 0,9 đơn vị) + cụm (≈ 2,4 đơn vị) ----
  // Điểm trong suốt không tung số ngẫu nhiên, nên ảnh có chỗ trong suốt phải tính thẳng.
  const grain=solid&&W*H<=KEEP?grainOf(W,H,unit,seed):null,{rnd,fine,clump,perPixel}=grain?{}:grids(W,H,unit,seed),amp=amount*11,hal=amount*.34;
  const AMP=new Float32Array(256);for(let k=0;k<256;k++){const l=k/255;AMP[k]=amp*(.22+.78*Math.pow(4*l*(1-l),.8))*(1-.5*smooth(.9,1,l));}
  // v219: mỗi hàng của lưới (quầng, hạt mịn, hạt cụm) nội suy ngang một lần rồi dùng cho mọi hàng ảnh nằm giữa hai hàng lưới
  // đó; từng điểm chỉ còn nội suy dọc. Cùng phép tính, cùng thứ tự số ngẫu nhiên như trước nên từng điểm ảnh y như cũ.
  const rows=(g,gw,GX,GF)=>{let at=-1,top=new Float64Array(W),low=new Float64Array(W);const fill=(o,to)=>{for(let x=0;x<W;x++){const i=o+GX[x],f=GF[x];to[x]=g[i]*(1-f)+g[i+1]*f;}};
   return y0=>{if(y0!==at){if(y0===at+1&&at>=0){const t=top;top=low;low=t;}else fill(y0*gw,top);fill((y0+1)*gw,low);at=y0;}return[top,low];};};
  const HX=new Int32Array(W),HF=new Float64Array(W);if(halo)for(let x=0;x<W;x++){const hu=clamp((x+.5)/cell-.5,0,gw-1);HX[x]=Math.min(gw-2,hu|0);HF[x]=hu-HX[x];}
  if(solid&&!grain&&getPixels?.()?.grain(d,W,H,{halo,gw,gh,cell,hal,HX,HF,fine,clump,perPixel,AMP,LIN,SRGB,colour2:colour*2,state:rnd.state()}))return image;
  const lattice=n=>{const X=new Int32Array(W),F=new Float64Array(W);for(let x=0;x<W;x++){const u=x/n.cell;X[x]=u|0;F[x]=u-X[x];}return rows(n.g,n.gw,X,F);};
  const haloRows=halo?rows(halo,gw,HX,HF):null,clumpRows=grain?null:lattice(clump),fineRows=grain||perPixel?null:lattice(fine),C2=colour*2,kn=grain?.n,kt=grain?.tint;
  let s=grain?0:rnd.state()|0;
  for(let y=0,p=0;y<H;y++){
   const hv=halo?clamp((y+.5)/cell-.5,0,gh-1):0,hy0=Math.min(gh-2,hv|0),hfy=hv-hy0,hgy=1-hfy,halos=haloRows?.(hy0),ht=halos?.[0],hb=halos?.[1];
   let ct,cb,cf=0,cg=0,ft,fb,ff=0,fg=0;
   if(clumpRows){const v=y/clump.cell,y0=v|0;[ct,cb]=clumpRows(y0);cf=v-y0;cg=1-cf;}
   if(fineRows){const v=y/fine.cell,y0=v|0;[ft,fb]=fineRows(y0);ff=v-y0;fg=1-ff;}
   for(let x=0,i=y*W*4;x<W;x++,i+=4,p++){
    if(!solid&&!d[i+3])continue;let r=d[i],g=d[i+1],b=d[i+2];
    if(ht){const a=ht[x],c=hb[x];if(a||c){const h=(a*hgy+c*hfy)*hal;
     if(h>.002){const R=LIN[r],G=LIN[g],Bb=LIN[b];r=SRGB[Math.min(4095,Math.round((1-(1-R)*(1-h))*4095))];g=SRGB[Math.min(4095,Math.round((1-(1-G)*(1-h*.30))*4095))];b=SRGB[Math.min(4095,Math.round((1-(1-Bb)*(1-h*.10))*4095))];}}}
    const l=(r*.2126+g*.7152+b*.0722+.5)|0,a=AMP[l>255?255:l];let n,c1,c2;
    if(kn){n=kn[p];c1=kt[p*2];c2=kt[p*2+1];}
    else{
     // rng() viết thẳng vào vòng: s là cùng một trạng thái 32 bit.
     let f;if(perPixel){s^=s<<13;s^=s>>>17;s^=s<<5;f=(s>>>0)/4294967296;s^=s<<13;s^=s>>>17;s^=s<<5;f+=(s>>>0)/4294967296;s^=s<<13;s^=s>>>17;s^=s<<5;f+=(s>>>0)/4294967296;f=(f-1.5)*2;}else f=ft[x]*fg+fb[x]*ff;
     n=f*.66+(ct[x]*cg+cb[x]*cf)*.42;
     s^=s<<13;s^=s>>>17;s^=s<<5;c1=((s>>>0)/4294967296-.5)*C2;s^=s<<13;s^=s>>>17;s^=s<<5;c2=((s>>>0)/4294967296-.5)*C2;
    }
    const na=n*a;d[i]=r+na*(1+c1);d[i+1]=g+na;d[i+2]=b+na*(1+c2);
   }
  }
  return image;
 }
 function applyToContext(ctx,W,H,p,unit){
  const amount=clamp(Number(p?.filmTex)||0);if(!(amount>.001))return;
  const image=ctx.getImageData(0,0,W,H);apply(image,{amount,unit:unit??W/1200,seed:p?.seed??1});ctx.putImageData(image,0,0);
 }
 return{VERSION:1,SLIDERS,apply,applyToContext};
});
