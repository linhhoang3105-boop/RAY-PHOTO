/* =====================================================================
   RAY PEOPLE HARMONY (v144) — người ghép hòa vào ảnh nền.
   Người tách từ ảnh khác mang theo ánh sáng, ám màu, độ tương phản, độ nét và viền nền cũ của ảnh đó, nên trông
   "lộ" khi dán vào cảnh mới. Bộ này làm hai việc, đều trên điểm ảnh của lớp người (ảnh nền không đổi):
   1. cleanEdges: mép mềm lấy màu từ bên trong người (bỏ màu nền cũ dính ở tóc, tay áo), thu viền bán trong suốt,
      và làm mờ dần chỗ người bị cắt ngang bởi mép ảnh gốc (chân váy cắt thẳng).
   2. measure / plan / apply: đo phần nền quanh chỗ đặt người và chính người (OKLab: độ sáng giữa, khoảng sáng,
      điểm đen, ám màu trên vùng gần trung tính, độ rực, hạt ảnh), rồi kéo người một phần về phía cảnh:
      sáng tối, tương phản, nâng đen theo sương, ám ánh sáng, độ rực, thêm hạt bằng hạt của cảnh.
   3. (v211) matte: viền tóc theo ảnh gốc; mainPeople / gather: giữ đúng người, khung sát người; shadow: bóng dưới
      chân và bóng đổ trên nền.
   CODE ĐỘC LẬP — chạy trên trình duyệt và Node.
   ===================================================================== */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayPeopleHarmony=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=(x,a,b)=>x<a?a:x>b?b:x;
 const LIN=new Float32Array(256);for(let i=0;i<256;i++){const v=i/255;LIN[i]=v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);}
 const toSrgb=v=>v<=0?0:v>=1?1:v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055;
 function oklab(r,g,b,out=[0,0,0]){const lr=LIN[r],lg=LIN[g],lb=LIN[b],l=Math.cbrt(.4122214708*lr+.5363325363*lg+.0514459929*lb),m=Math.cbrt(.2119034982*lr+.6806995451*lg+.1073969566*lb),s=Math.cbrt(.0883024619*lr+.2817188376*lg+.6299787005*lb);out[0]=.2104542553*l+.7936177850*m-.0040720468*s;out[1]=1.9779984951*l-2.4285922050*m+.4505937099*s;out[2]=.0259040371*l+.7827717662*m-.8086757660*s;return out;}
 function fromOklab(L,a,b,out=[0,0,0]){let l=L+.3963377774*a+.2158037573*b,m=L-.1055613458*a-.0638541728*b,s=L-.0894841775*a-1.2914855480*b;l*=l*l;m*=m*m;s*=s*s;out[0]=toSrgb(4.0767416621*l-3.3077115913*m+.2309699292*s)*255;out[1]=toSrgb(-1.2684380046*l+2.6097574011*m-.3413193965*s)*255;out[2]=toSrgb(-.0041960863*l-.7034186147*m+1.7076147010*s)*255;return out;}

 /* ---------- 1. Mép người ghép ---------- */
 // Chiều dọc cộng dồn cả hàng một lượt (bộ nhớ đi thẳng hàng, nhanh hơn nhiều); thứ tự cộng trừ của từng cột vẫn như cũ.
 function boxBlur(src,W,H,r,channels){
  const row=W*channels,out=new Float32Array(src.length),tmp=new Float32Array(src.length),sum=new Float64Array(row);
  for(let y=0;y<H;y++)for(let c=0;c<channels;c++){
   const o=y*row+c;let s=0,n=0;for(let k=0;k<=Math.min(W-1,r);k++){s+=src[o+k*channels];n++;}
   for(let x=0;x<W;x++){tmp[o+x*channels]=s/n;const a=x-r,b=x+r+1;if(a>=0){s-=src[o+a*channels];n--;}if(b<W){s+=src[o+b*channels];n++;}}
  }
  let n=0;for(let k=0;k<=Math.min(H-1,r);k++){const o=k*row;for(let i=0;i<row;i++)sum[i]+=tmp[o+i];n++;}
  for(let y=0;y<H;y++){
   const o=y*row,a=y-r,b=y+r+1;for(let i=0;i<row;i++)out[o+i]=sum[i]/n;
   if(a>=0){const q=a*row;for(let i=0;i<row;i++)sum[i]-=tmp[q+i];n--;}if(b<H){const q=b*row;for(let i=0;i<row;i++)sum[i]+=tmp[q+i];n++;}
  }
  return out;
 }
 function cleanEdges(data,W,H,{radius=null,fade=.04}={}){
  const N=W*H;if(data?.length!==N*4||N<4)return{changed:0};
  const r=radius||Math.max(2,Math.round(Math.max(W,H)/400)),core=new Float32Array(N*4);let edge=0;
  // Màu bên trong (alpha gần đủ) lan ra mép: mép bán trong suốt lấy màu người thay cho màu nền cũ.
  for(let i=0;i<N;i++){const a=data[i*4+3]/255;if(a>=.97){core[i*4]=data[i*4];core[i*4+1]=data[i*4+1];core[i*4+2]=data[i*4+2];core[i*4+3]=1;}}
  const spread=boxBlur(boxBlur(core,W,H,r,4),W,H,r,4);
  for(let i=0;i<N;i++){const a=data[i*4+3];if(a<=4||a>=248)continue;const w=spread[i*4+3];if(w>.004){const k=Math.min(1,(1-a/255)*2.2);for(let c=0;c<3;c++)data[i*4+c]=data[i*4+c]*(1-k)+spread[i*4+c]/w*k;edge++;}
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
 // Mảng số cố định và vòng lặp thẳng: cùng kết quả từng số, nhanh gấp vài lần (chạy mỗi lần đặt lại người).
 function measure(data,W,H,{alpha=false,noise=true}={}){
  const N=W*H,step=Math.max(1,Math.round(Math.sqrt(N/40000))),most=Math.ceil(W/step)*Math.ceil(H/step),Ls=new Float64Array(most),Cs=new Float64Array(most);let nw=0,na=0,nb=0,n=0;
  for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){const i=(y*W+x)*4;if(alpha&&data[i+3]<160)continue;
   const r=LIN[data[i]],g=LIN[data[i+1]],bl=LIN[data[i+2]],l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*bl),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*bl),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*bl);
   const a=1.9779984951*l-2.428592205*m+.4505937099*s,b=.0259040371*l+.7827717662*m-.808675766*s,C=Math.hypot(a,b),w=Math.exp(-(C/.045)*(C/.045));Ls[n]=.2104542553*l+.793617785*m-.0040720468*s;Cs[n]=C;nw+=w;na+=w*a;nb+=w*b;n++;}
  if(n<16)return null;
  const sorted=v=>v.subarray(0,n).sort(),L=sorted(Ls),S=sorted(Cs),q=(arr,p)=>arr[Math.min(n-1,Math.floor(p*n))];
  // Hạt ảnh: độ lệch trung bình của độ sáng so với trung bình 3×3 (trong vùng không có mép lớn).
  let grain=0,gn=0;if(noise){const gs=Math.max(1,Math.round(Math.sqrt(N/20000))),row=W*4,Y=i=>.299*data[i]+.587*data[i+1]+.114*data[i+2],around=[-row-4,-row,-row+4,-4,0,4,row-4,row,row+4];
   for(let y=1;y<H-1;y+=gs)for(let x=1;x<W-1;x+=gs){const i=(y*W+x)*4;if(alpha&&data[i+3]<250)continue;let s=0,ok=true;for(let k=0;k<9;k++){const j=i+around[k];if(alpha&&data[j+3]<250){ok=false;break;}s+=Y(j);}if(!ok)continue;const d=Math.abs(Y(i)-s/9);if(d<12){grain+=d;gn++;}}}
  return{L05:q(L,.05),L50:q(L,.5),L95:q(L,.95),cast:nw>1?[na/nw,nb/nw]:[0,0],c75:q(S,.75),grain:gn>20?grain/gn:0,samples:n};
 }
 // dest: nền quanh chỗ đặt (ánh sáng chiếu lên người: sáng tối, ám màu, hạt ảnh). scene: toàn ảnh (điểm đen, tương phản,
 // độ rực) — người thường đứng ở tiền cảnh, không bị sương của dãy núi xa phía sau phủ lên.
 function plan(person,dest,strength=.65,scene=dest){
  const k=clamp(Number(strength)||0,0,1);if(!person||!dest||k<=0)return null;scene=scene||dest;
  const span=v=>Math.max(.05,v.L95-v.L05);
  return{
   pivot:person.L50,
   shift:clamp(.5*(dest.L50-person.L50),-.12,.12)*k,
   // Người chụp ngược sáng đặt vào cảnh sáng: thêm đèn bù ở vùng tối vừa (da, áo), giữ đen của tóc và trắng của áo.
   fill:clamp(.9*(dest.L50-person.L50)-.12,0,.26)*k,
   contrast:1+k*(clamp(Math.sqrt(span(scene)/span(person)),.8,1.1)-1),
   lift:clamp(scene.L05-person.L05,0,.1)*.5*k,
   da:clamp((dest.cast[0]-person.cast[0])*.6,-.025,.025)*k,
   db:clamp((dest.cast[1]-person.cast[1])*.6,-.025,.025)*k,
   sat:1+k*(clamp(Math.sqrt(scene.c75/Math.max(.005,person.c75)),.75,1.1)-1),
   grain:k*Math.sqrt(Math.max(0,dest.grain*dest.grain-person.grain*person.grain))*1.25
  };
 }
 function apply(data,W,H,p,{seed=1}={}){
  if(!p)return data;let s=(seed>>>0)||1;const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296;},lab=[0,0,0],rgb=[0,0,0]; // v256: hai mảng dùng lại, không tạo mảng mới cho từng điểm ảnh
  for(let i=0;i<W*H*4;i+=4){if(!data[i+3])continue;
   oklab(data[i],data[i+1],data[i+2],lab);let L=lab[0],a=lab[1],b=lab[2];
   // Kéo sáng tối ở vùng giữa; tóc, váy đen giữ đen (không bợt thành nâu, không lộ ô nén ảnh).
   const t0=clamp((L-.06)/.32,0,1),mid=t0*t0*(3-2*t0);L=(L-p.pivot)*(1+(p.contrast-1)*mid)+p.pivot+p.shift*mid;if(p.fill){const t=clamp(L,0,1);L+=p.fill*16*t*t*(1-t)*(1-t);}L=p.lift+L*(1-p.lift);a=a*p.sat+p.da;b=b*p.sat+p.db;
   fromOklab(clamp(L,0,1),a,b,rgb);const g=p.grain?(rnd()+rnd()+rnd()-1.5)*p.grain*1.4:0;
   data[i]=rgb[0]+g;data[i+1]=rgb[1]+g;data[i+2]=rgb[2]+g;
  }
  return data;
 }

 /* ---------- 3. Tách viền theo ảnh gốc (v211) ----------
    Mặt nạ AI chỉ 256–768 px nên tóc thành một khối trơn. Bộ lọc dẫn đường (guided filter) học màu người và màu nền
    ở hai bên viền (bỏ qua dải viền còn nghi ngờ), rồi xét từng điểm trong dải: chỗ màu tách được người khỏi nền thì
    viền đi theo sợi tóc, chỗ người và nền cùng màu thì giữ viền AI. Điểm có màu lạ (tóc ngược nắng viền vàng) không
    nằm giữa màu người và màu nền thì không đoán, giữ theo AI. */
 function matte(data,W,H,alpha,{band=.012,eps=8e-4}={}){
  const N=W*H;if(data?.length!==N*4||alpha?.length!==N||W<16||H<16)return alpha;
  const s=Math.max(1,Math.round(Math.max(W,H)/384)),w=Math.ceil(W/s),h=Math.ceil(H/s),n=w*h,r=Math.max(2,Math.round(Math.max(w,h)*band)),C=15,f=new Float32Array(n*C),low=new Float32Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let R=0,G=0,B=0,A=0,m=0;for(let yy=y*s;yy<Math.min(H,(y+1)*s);yy++)for(let xx=x*s;xx<Math.min(W,(x+1)*s);xx++){const i=yy*W+xx;R+=data[i*4];G+=data[i*4+1];B+=data[i*4+2];A+=alpha[i];m++;}
   R/=m*255;G/=m*255;B/=m*255;A/=m*255;low[y*w+x]=A;f.set([R,G,B,A,R*R,R*G,R*B,G*G,G*B,B*B,R*A,G*A,B*A,1,(R*R+G*G+B*B)*A],(y*w+x)*C);
  }
  const near=boxBlur(low,w,h,r,1);for(let i=0;i<n;i++){const t=near[i],k=t<.03||t>.97?1:.02;if(k<1)for(let c=0;c<C;c++)f[i*C+c]*=k;}
  const m=boxBlur(f,w,h,r*3,C),ab=new Float32Array(n*13);
  for(let i=0;i<n;i++){
   const q=i*C,v=m[q+13]||1e-6;for(let c=0;c<C;c++)if(c!==13)m[q+c]/=v;const R=m[q],G=m[q+1],B=m[q+2],A=m[q+3];if(A<.004||A>.996){ab[i*13+3]=A;continue;}
   const a=m[q+4]-R*R+eps,b=m[q+5]-R*G,c=m[q+6]-R*B,d=m[q+7]-G*G+eps,e=m[q+8]-G*B,g=m[q+9]-B*B+eps,x=m[q+10]-R*A,y=m[q+11]-G*A,z=m[q+12]-B*A;
   const c0=d*g-e*e,c1=c*e-b*g,c2=b*e-c*d,det=a*c0+b*c1+c*c2;if(!(Math.abs(det)>1e-14)){ab[i*13+3]=A;continue;}
   const p=(c0*x+c1*y+c2*z)/det,q1=(c1*x+(a*g-c*c)*y+(b*c-a*e)*z)/det,q2=(c2*x+(b*c-a*e)*y+(a*d-b*b)*z)/det;
   const o=i*13,A1=Math.max(.004,1-A),S=m[q+4]+m[q+7]+m[q+9],SA=m[q+14];
   ab[o]=p;ab[o+1]=q1;ab[o+2]=q2;ab[o+3]=A-p*R-q1*G-q2*B;ab[o+4]=clamp((p*x+q1*y+q2*z)/Math.max(1e-5,A*(1-A)),0,1);
   // Màu trung bình và độ tản màu của nền cũ, của người quanh điểm này.
   for(let c=0;c<3;c++){ab[o+5+c]=(m[q+c]-m[q+10+c])/A1;ab[o+8+c]=m[q+10+c]/A;}
   ab[o+11]=Math.max(0,(S-SA)/A1-ab[o+5]**2-ab[o+6]**2-ab[o+7]**2);ab[o+12]=Math.max(0,SA/A-ab[o+8]**2-ab[o+9]**2-ab[o+10]**2);
  }
  const co=boxBlur(ab,w,h,r,13),out=new Uint8ClampedArray(N);
  for(let y=0;y<H;y++){
   const v=clamp((y+.5)/s-.5,0,h-1),y0=Math.floor(v),y1=Math.min(h-1,y0+1),fy=v-y0;
   for(let x=0;x<W;x++){
    const i=y*W+x,u=clamp((x+.5)/s-.5,0,w-1),x0=Math.floor(u),x1=Math.min(w-1,x0+1),fx=u-x0,k0=(1-fx)*(1-fy),k1=fx*(1-fy),k2=(1-fx)*fy,k3=fx*fy,i0=(y0*w+x0),i1=(y0*w+x1),i2=(y1*w+x0),i3=(y1*w+x1);
    const edge=near[i0]*k0+near[i1]*k1+near[i2]*k2+near[i3]*k3;if(edge<.012||edge>.988){out[i]=alpha[i];continue;}
    const at=c=>co[i0*13+c]*k0+co[i1*13+c]*k1+co[i2*13+c]*k2+co[i3*13+c]*k3,t=clamp((at(4)-.3)/.4,0,1);if(t<=0){out[i]=alpha[i];continue;}
    const R=data[i*4]/255,G=data[i*4+1]/255,B=data[i*4+2]/255,raw=clamp(at(0)*R+at(1)*G+at(2)*B+at(3),0,1);
    let off=0;for(let c=0;c<3;c++){const bg=at(5+c);off+=((c?c>1?B:G:R)-bg-raw*(at(8+c)-bg))**2;}
    const spread=(1-raw)*at(11)+raw*at(12)+.0012,odd=clamp((off/spread-1.6)/3,0,1),k=t*t*(3-2*t)*(1-odd*odd*(3-2*odd));
    // Sâu trong người thì không khoét, xa người thì không thêm.
    const q=clamp((raw-.14)/.72,clamp((edge-.72)/.24,0,1),clamp(edge/.24,0,1))*255,plain=q>alpha[i]?clamp((.02-at(11))/.013,0,1):1;out[i]=alpha[i]+(q-alpha[i])*k*plain;// nền cũ nhiều vân (cỏ, lá): không thêm đốm ngoài viền AI
   }
  }
  return out;
 }

 /* ---------- 4. Giữ đúng người, khung sát người (v211) ---------- */
 function box(mask,limit=127){const {width:W,height:H,data}=mask;let l=W,t=H,r=-1,b=-1,area=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(data[y*W+x]>limit){area++;if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;}return area?{x:l,y:t,w:r-l+1,h:b-t+1,area}:null;}
 // Người chính và bạn cùng khung hình; người qua đường nhỏ phía sau thì bỏ.
 function mainPeople(list){const sized=(list||[]).map(p=>({id:p.id,area:box(p)?.area||0})),top=Math.max(0,...sized.map(p=>p.area));return sized.filter(p=>p.area>0&&p.area>=.35*top).map(p=>p.id);}
 // Gom vùng của những người được giữ (kèm đồ mang theo) và cắt khung sát người; khung gần bằng cả ảnh thì giữ cả ảnh (crop = null).
 function gather(list,ids){
  const kept=(list||[]).filter(p=>ids.includes(p.id));if(!kept.length)return null;const {width:W,height:H}=kept[0],data=new Uint8Array(W*H);
  for(const p of kept){if(p.width!==W||p.height!==H)continue;for(let i=0;i<data.length;i++)data[i]=Math.max(data[i],p.data[i],p.gear?.[i]||0);}
  const b=box({width:W,height:H,data});if(!b)return null;const m=Math.max(4,Math.round(Math.max(b.w,b.h)*.07));let x=Math.max(0,b.x-m),y=Math.max(0,b.y-m),w=Math.min(W,b.x+b.w+m)-x,h=Math.min(H,b.y+b.h+m)-y;const whole=w>.94*W&&h>.94*H;if(whole){x=y=0;w=W;h=H;}const cut=new Uint8Array(w*h);
  for(let yy=0;yy<h;yy++)cut.set(data.subarray((y+yy)*W+x,(y+yy)*W+x+w),yy*w);
  return{mask:{width:w,height:h,data:cut},crop:whole?null:{x:x/W,y:y/H,w:w/W,h:h/H},body:{x:(b.x-x)/w,y:(b.y-y)/h,w:b.w/w,h:b.h/h},cutBottom:b.y+b.h>=H-1};
 }

 /* ---------- 5. Bóng dưới chân và bóng đổ (v211) ----------
    alpha: người ở cỡ nhỏ. Mặt đất dưới từng cột = đường bao dưới của người, dốc tối đa .35 (vạt áo, khuỷu tay không kéo
    mặt đất lên). Sát đất: bóng đậm, hẹp; hở đất: nhạt dần. Bóng đổ: hình người ngả trên mặt đất, càng xa chân càng mờ. */
 const CAST={left:[-.8,-.17],right:[.8,-.17],front:[.14,.42],back:[-.12,-.3]};
 function shadow(alpha,W,H,{cast='none',contact=true}={}){
  if(alpha?.length!==W*H||W<8||H<8)return null;const b=box({width:W,height:H,data:alpha});if(!b||b.h<6)return null;
  const low=new Float32Array(W).fill(-1);for(let x=b.x;x<b.x+b.w;x++)for(let y=b.y+b.h-1;y>=b.y;y--)if(alpha[y*W+x]>127){low[x]=y+1;break;}
  let touch=0;for(let x=0;x<W;x++)if(alpha[(H-1)*W+x]>127)touch++;if(touch>b.w*.12)return null;// người bị mép ảnh gốc cắt ngang: không có chân để đổ bóng
  const ground=new Float32Array(W).fill(-1),slope=.35;for(let x=b.x;x<b.x+b.w;x++)for(let k=b.x;k<b.x+b.w;k++)if(low[k]>=0){const v=low[k]-slope*Math.abs(x-k);if(v>ground[x])ground[x]=v;}
  const base=b.y+b.h,dir=CAST[cast]||null,padX=Math.ceil(Math.max(b.w*.3,dir?Math.abs(dir[0])*b.h+b.h*.1:0)),padB=Math.ceil(b.h*.16+(dir?Math.max(0,dir[1])*b.h+b.h*.06:0));
  const GW=W+padX*2,GH=H+padB,out=new Float32Array(GW*GH);
  if(contact){
   const core=new Float32Array(GW*GH),pool=new Float32Array(GW*GH),sc=Math.max(1,b.h*.017),sp=Math.max(1.6,b.h*.05);
   for(let x=b.x;x<b.x+b.w;x++){if(low[x]<0)continue;const g=ground[x],gap=Math.max(0,g-low[x]),a=.95*Math.exp(-((gap/(.06*b.h))**2)),p=.74*Math.exp(-((gap/(.17*b.h))**2));
    for(let y=Math.max(0,Math.floor(g-sp*3));y<Math.min(GH,g+sp*3.2);y++){const d=y+.5-g;core[y*GW+x+padX]=a*Math.exp(-(d*d)/(2*sc*sc));pool[y*GW+x+padX]=p*Math.exp(-(d*d)/(2*sp*sp));}}
   const c=boxBlur(core,GW,GH,Math.max(1,Math.round(b.h*.006)),1),q=boxBlur(boxBlur(pool,GW,GH,Math.max(1,Math.round(b.w*.05)),1),GW,GH,Math.max(1,Math.round(b.w*.03)),1);
   for(let i=0;i<out.length;i++)out[i]=1-(1-c[i])*(1-q[i]);
  }
  if(dir){
   // Mặt đất cho bóng đổ gần như phẳng quanh chỗ người đặt trọng lượng: dốc theo chân sẽ làm bóng dẹt thành một vệt.
   let sum=0,mass=0;for(let x=b.x;x<b.x+b.w;x++){let n=0;for(let y=b.y;y<b.y+b.h;y++)if(alpha[y*W+x]>127)n++;sum+=n*ground[x];mass+=n;}const flat=sum/Math.max(1,mass);
   const near=new Float32Array(GW*GH),far=new Float32Array(GW*GH);
   // Thân người có bề dày: bóng ngả ngang dày thêm theo bề ngang người, không mảnh như tờ giấy.
   const thick=Math.round(Math.abs(dir[0])*b.w*.1);
   for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++){const a=alpha[y*W+x]/255;if(a<.2)continue;const g=flat+.25*(ground[x]-flat),up=Math.max(0,g-y-.5),t=clamp(up/b.h,0,1),tx=Math.round(x+padX+dir[0]*up),ty=Math.round(g+dir[1]*up-.5);if(tx<0||tx>=GW-1)continue;
    for(let yy=Math.max(0,ty-thick);yy<=Math.min(GH-1,ty+thick);yy++)for(let j=yy*GW+tx;j<=yy*GW+tx+1;j++){if(near[j]<a*(1-t))near[j]=a*(1-t);if(far[j]<a*t)far[j]=a*t;}}
   const r1=Math.max(1,Math.round(b.h*.008)),r2=Math.max(2,Math.round(b.h*.028)),n1=boxBlur(boxBlur(near,GW,GH,r1,1),GW,GH,r1,1),f1=boxBlur(boxBlur(far,GW,GH,r2,1),GW,GH,r2,1);
   for(let i=0;i<out.length;i++)out[i]=1-(1-out[i])*(1-Math.min(.72,.72*n1[i]+.55*f1[i]));
  }
  const data=new Uint8ClampedArray(GW*GH);for(let i=0;i<out.length;i++)data[i]=255*out[i];
  return{width:GW,height:GH,data,x:-padX/W,y:0,w:GW/W,h:GH/H};
 }
 return{cleanEdges,measure,plan,apply,matte,box,mainPeople,gather,shadow,oklab,fromOklab};
});
