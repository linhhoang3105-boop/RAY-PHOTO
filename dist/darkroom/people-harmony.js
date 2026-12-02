/* =====================================================================
   RAY PEOPLE HARMONY (v144) — người ghép hòa vào ảnh nền.
   Người tách từ ảnh khác mang theo ánh sáng, ám màu, độ tương phản, độ nét và viền nền cũ của ảnh đó, nên trông
   "lộ" khi dán vào cảnh mới. Bộ này làm hai việc, đều trên điểm ảnh của lớp người (ảnh nền không đổi):
   1. cleanEdges: mép mềm lấy màu từ bên trong người (bỏ màu nền cũ dính ở tóc, tay áo), thu viền bán trong suốt,
      và làm mờ dần chỗ người bị cắt ngang bởi mép ảnh gốc (chân váy cắt thẳng).
   2. measure / plan / apply: đo phần nền quanh chỗ đặt người và chính người (OKLab: độ sáng giữa, khoảng sáng,
      điểm đen, ám màu trên vùng gần trung tính, độ rực, hạt ảnh), rồi kéo người một phần về phía cảnh:
      sáng tối, tương phản, nâng đen theo sương, ám ánh sáng, độ rực, thêm hạt bằng hạt của cảnh.
   CODE ĐỘC LẬP — chạy trên trình duyệt và Node.
   ===================================================================== */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayPeopleHarmony=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=(x,a,b)=>x<a?a:x>b?b:x;
 const LIN=new Float32Array(256);for(let i=0;i<256;i++){const v=i/255;LIN[i]=v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);}
 const toSrgb=v=>v<=0?0:v>=1?1:v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055;
 function oklab(r,g,b){const lr=LIN[r],lg=LIN[g],lb=LIN[b],l=Math.cbrt(.4122214708*lr+.5363325363*lg+.0514459929*lb),m=Math.cbrt(.2119034982*lr+.6806995451*lg+.1073969566*lb),s=Math.cbrt(.0883024619*lr+.2817188376*lg+.6299787005*lb);return[.2104542553*l+.7936177850*m-.0040720468*s,1.9779984951*l-2.4285922050*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s];}
 function fromOklab(L,a,b){let l=L+.3963377774*a+.2158037573*b,m=L-.1055613458*a-.0638541728*b,s=L-.0894841775*a-1.2914855480*b;l*=l*l;m*=m*m;s*=s*s;return[toSrgb(4.0767416621*l-3.3077115913*m+.2309699292*s)*255,toSrgb(-1.2684380046*l+2.6097574011*m-.3413193965*s)*255,toSrgb(-.0041960863*l-.7034186147*m+1.7076147010*s)*255];}

 /* ---------- 1. Mép người ghép ---------- */
 function boxBlur(src,W,H,r,channels){
  const out=new Float32Array(src.length),tmp=new Float32Array(src.length);
  for(let c=0;c<channels;c++){
   for(let y=0;y<H;y++){let s=0,n=0;const row=y*W;for(let k=0;k<=Math.min(W-1,r);k++){s+=src[(row+k)*channels+c];n++;}for(let x=0;x<W;x++){tmp[(row+x)*channels+c]=s/n;const a=x-r,b=x+r+1;if(a>=0){s-=src[(row+a)*channels+c];n--;}if(b<W){s+=src[(row+b)*channels+c];n++;}}}
   for(let x=0;x<W;x++){let s=0,n=0;for(let k=0;k<=Math.min(H-1,r);k++){s+=tmp[(k*W+x)*channels+c];n++;}for(let y=0;y<H;y++){out[(y*W+x)*channels+c]=s/n;const a=y-r,b=y+r+1;if(a>=0){s-=tmp[(a*W+x)*channels+c];n--;}if(b<H){s+=tmp[(b*W+x)*channels+c];n++;}}}
  }
  return out;
 }
 function cleanEdges(data,W,H,{radius=null,fade=.04}={}){
  const N=W*H;if(data?.length!==N*4||N<4)return{changed:0};
  const r=radius||Math.max(2,Math.round(Math.max(W,H)/400)),core=new Float32Array(N*4);let edge=0;
  // Màu bên trong (alpha gần đủ) lan ra mép: mép bán trong suốt lấy màu người thay cho màu nền cũ.
  for(let i=0;i<N;i++){const a=data[i*4+3]/255;if(a>=.97){core[i*4]=data[i*4];core[i*4+1]=data[i*4+1];core[i*4+2]=data[i*4+2];core[i*4+3]=1;}}
  const spread=boxBlur(boxBlur(core,W,H,r,4),W,H,r,4);
  for(let i=0;i<N;i++){const a=data[i*4+3];if(a<=4||a>=248)continue;const w=spread[i*4+3];if(w>.02){for(let c=0;c<3;c++)data[i*4+c]=spread[i*4+c]/w;edge++;}
   // Thu viền mờ: phần gần trong suốt (thường là nền cũ còn sót) mờ hẳn đi, giữ tóc mảnh ở giữa.
   data[i*4+3]=Math.round(255*clamp((a/255-.1)/.85,0,1));}
  // Người bị mép ảnh gốc cắt ngang: làm mờ dần ở mép đó thay cho đường cắt thẳng.
  const band=Math.max(2,Math.round(Math.min(W,H)*fade)),touch=(get,len)=>{let n=0;for(let k=0;k<len;k++)if(get(k)>200)n++;return n>len*.02;};
  const sides={bottom:touch(x=>data[((H-1)*W+x)*4+3],W),top:touch(x=>data[x*4+3],W),left:touch(y=>data[(y*W)*4+3],H),right:touch(y=>data[(y*W+W-1)*4+3],H)};
  let faded=0;if(Object.values(sides).some(Boolean))for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   let d=Infinity;if(sides.bottom)d=Math.min(d,H-1-y);if(sides.top)d=Math.min(d,y);if(sides.left)d=Math.min(d,x);if(sides.right)d=Math.min(d,W-1-x);
   if(d<band){const i=(y*W+x)*4,t=d/band,k=t*t*(3-2*t);data[i+3]=Math.round(data[i+3]*k);faded++;}
  }
  return{changed:edge,faded,sides};
 }

 /* ---------- 2. Đo và hòa màu ---------- */
 function measure(data,W,H,{alpha=false,noise=true}={}){
  const N=W*H,step=Math.max(1,Math.round(Math.sqrt(N/40000))),Ls=[],Cs=[];let nw=0,na=0,nb=0,n=0;
  for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){const i=(y*W+x)*4;if(alpha&&data[i+3]<160)continue;const [L,a,b]=oklab(data[i],data[i+1],data[i+2]),C=Math.hypot(a,b),w=Math.exp(-(C/.045)*(C/.045));Ls.push(L);Cs.push(C);nw+=w;na+=w*a;nb+=w*b;n++;}
  if(n<16)return null;
  Ls.sort((p,q)=>p-q);Cs.sort((p,q)=>p-q);const q=(arr,p)=>arr[Math.min(arr.length-1,Math.floor(p*arr.length))];
  // Hạt ảnh: độ lệch trung bình của độ sáng so với trung bình 3×3 (trong vùng không có mép lớn).
  let grain=0,gn=0;if(noise){const Y=i=>.299*data[i]+.587*data[i+1]+.114*data[i+2];const gs=Math.max(1,Math.round(Math.sqrt(N/20000)));
   for(let y=1;y<H-1;y+=gs)for(let x=1;x<W-1;x+=gs){const i=(y*W+x)*4;if(alpha&&data[i+3]<250)continue;let s=0,ok=true;for(let dy=-1;dy<=1&&ok;dy++)for(let dx=-1;dx<=1;dx++){const j=((y+dy)*W+x+dx)*4;if(alpha&&data[j+3]<250){ok=false;break;}s+=Y(j);}if(!ok)continue;const d=Math.abs(Y(i)-s/9);if(d<12){grain+=d;gn++;}}}
  return{L05:q(Ls,.05),L50:q(Ls,.5),L95:q(Ls,.95),cast:nw>1?[na/nw,nb/nw]:[0,0],c75:q(Cs,.75),grain:gn>20?grain/gn:0,samples:n};
 }
 // dest: nền quanh chỗ đặt (ánh sáng chiếu lên người: sáng tối, ám màu, hạt ảnh). scene: toàn ảnh (điểm đen, tương phản,
 // độ rực) — người thường đứng ở tiền cảnh, không bị sương của dãy núi xa phía sau phủ lên.
 function plan(person,dest,strength=.65,scene=dest){
  const k=clamp(Number(strength)||0,0,1);if(!person||!dest||k<=0)return null;scene=scene||dest;
  const span=v=>Math.max(.05,v.L95-v.L05);
  return{
   pivot:person.L50,
   shift:clamp(.5*(dest.L50-person.L50),-.12,.12)*k,
   contrast:1+k*(clamp(Math.sqrt(span(scene)/span(person)),.8,1.1)-1),
   lift:clamp(scene.L05-person.L05,0,.1)*.5*k,
   da:clamp((dest.cast[0]-person.cast[0])*.6,-.025,.025)*k,
   db:clamp((dest.cast[1]-person.cast[1])*.6,-.025,.025)*k,
   sat:1+k*(clamp(Math.sqrt(scene.c75/Math.max(.005,person.c75)),.75,1.1)-1),
   grain:k*Math.sqrt(Math.max(0,dest.grain*dest.grain-person.grain*person.grain))*1.25
  };
 }
 function apply(data,W,H,p,{seed=1}={}){
  if(!p)return data;let s=(seed>>>0)||1;const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296;};
  for(let i=0;i<W*H*4;i+=4){if(!data[i+3])continue;
   let [L,a,b]=oklab(data[i],data[i+1],data[i+2]);
   L=(L-p.pivot)*p.contrast+p.pivot+p.shift;L=p.lift+L*(1-p.lift);a=a*p.sat+p.da;b=b*p.sat+p.db;
   const rgb=fromOklab(clamp(L,0,1),a,b),g=p.grain?(rnd()+rnd()+rnd()-1.5)*p.grain*1.4:0;
   data[i]=rgb[0]+g;data[i+1]=rgb[1]+g;data[i+2]=rgb[2]+g;
  }
  return data;
 }
 return{cleanEdges,measure,plan,apply,oklab,fromOklab};
});
