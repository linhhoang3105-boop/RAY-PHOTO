/* Shade-aware hair dye: preserve strand shading while matching the selected color. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayHair=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const GAMMA=.95,DEPTH=.8,SHINE=.35,clamp=x=>Math.max(0,Math.min(1,Number(x)||0)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);},linear=new Float64Array(256),srgb=new Uint8ClampedArray(16385);
 const luminance=(r,g,b)=>r*.2126+g*.7152+b*.0722;
 for(let i=0;i<256;i++){const x=i/255;linear[i]=x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}
 for(let i=0;i<srgb.length;i++){const x=i/(srgb.length-1);srgb[i]=(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)*255;}
 function color(hex){const m=/^#([0-9a-f]{6})$/i.exec(hex||'');return(m?[0,2,4].map(i=>linear[parseInt(m[1].slice(i,i+2),16)]):[linear[121],linear[68],linear[55]]);}
 // Retain weak hair evidence as a soft matte instead of clipping fine strands off.
 function confidence(value){return clamp((value-.035)/.93)*smooth(.035,.14,value);}
 function makeStyles(d,W,H,m,settings){
  const styles=settings.map(v=>{const c=color(v.hairColor);let l=luminance(...c);if(l<.0001){c.fill(.0001);l=.0001;}return{strength:clamp(v.hair),l,q:c.map(x=>x/l-1),hist:new Float64Array(256),energy:new Float64Array(256),weight:0};});
  // A confidence-weighted median is per person and ignores transparent/skin pixels.
  // Sample the small AI grid; no second full-resolution image buffer is needed.
  for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
   const k=y*m.width+x,s=styles[m.hairOwners?m.hairOwners[k]-1:0];if(!s?.strength)continue;
   const mask=m.hair[k]/255*(1-(m.skin?.[k]||0)/255);if(mask<=.025)continue;
   // AI cells and source pixels are both centered at half-pixels. Sampling
   // the four source centers avoids a directional bias after rotate/flip.
   const px=Math.max(0,Math.min(W-1,(x+.5)*W/m.width-.5)),py=Math.max(0,Math.min(H-1,(y+.5)*H/m.height-.5)),xx=Math.floor(px),yy=Math.floor(py),fx=px-xx,fy=py-yy;
   const a=(yy*W+xx)*4,b=(yy*W+Math.min(W-1,xx+1))*4,c=(Math.min(H-1,yy+1)*W+xx)*4,e=(Math.min(H-1,yy+1)*W+Math.min(W-1,xx+1))*4;
   const wa=(1-fx)*(1-fy)*d[a+3]/255,wb=fx*(1-fy)*d[b+3]/255,wc=(1-fx)*fy*d[c+3]/255,we=fx*fy*d[e+3]/255,alpha=wa+wb+wc+we;if(!alpha)continue;
   const at=i=>luminance(linear[d[i]],linear[d[i+1]],linear[d[i+2]]),l=(at(a)*wa+at(b)*wb+at(c)*wc+at(e)*we)/alpha,bin=Math.min(255,Math.round(Math.sqrt(l)*255)),weight=mask*mask*alpha;
   s.hist[bin]+=weight;s.energy[bin]+=l*weight;s.weight+=weight;
  }
  for(const s of styles){
   if(!s.strength)continue;let accumulated=0,anchor=s.l;
   for(let i=0;i<256;i++){accumulated+=s.hist[i];if(s.weight>0&&accumulated>=s.weight*.5){anchor=s.energy[i]/s.hist[i];break;}}
   anchor=Math.max(.002,anchor);const lt=s.l,room=.82*(1-lt),table=[new Float32Array(4097),new Float32Array(4097),new Float32Array(4097)];
   for(let i=0;i<=4096;i++){
    // Dye changes the fibre's albedo, so a strand keeps its shading ratio to
    // the hair's median: folds scale with the new color instead of being
    // lifted flat. Brighter hair rolls off logarithmically below white, so
    // sunlit hair and blurred edges keep their color instead of clipping.
    const l=i/4096,r=l/anchor;let target;
    if(r<=1)target=lt*Math.pow(r,GAMMA);else{const u=GAMMA*lt*Math.log(r)/room;target=lt+room*u/Math.sqrt(1+u*u);}
    // Light that travels deeper into the fibre is filtered by the pigment
    // again, so folds are a richer version of the color, not a gray one;
    // the brightest sheen stays paler than the dye.
    const depth=1+DEPTH*(1-smooth(.12,1,r)),pale=1-SHINE*smooth(1.6,6,r);
    let norm=0;const tint=s.q.map(q=>Math.pow(1+q,depth));norm=luminance(...tint)||1;
    const delta=tint.map(v=>(v/norm-1)*target*pale);let gamut=1;
    for(const v of delta)if(v>0)gamut=Math.min(gamut,(1-target)/v);else if(v<0)gamut=Math.min(gamut,target/-v);
    for(let c=0;c<3;c++)table[c][i]=clamp(target+delta[c]*gamut);
   }
   s.table=table;delete s.hist;delete s.energy;
  }
  return styles;
 }
 // Hair that ownership left uncertain (a shared boundary, or a strand over
 // confident skin) only between people who are all being dyed. Each such cell
 // blends the two nearest owners by proximity, so two dyed heads meet without
 // an undyed stripe or a staircase along the face. A nearby person who is not
 // dyed blocks the fill: their hair is never tinted by a neighbour's color.
 function fillOwners(m,active,R=4){
  const W=m.width,H=m.height,owners=m.hairOwners,first=new Uint8Array(W*H),second=new Uint8Array(W*H),share=new Float32Array(W*H),weight=new Float64Array(256),seen=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const k=y*W+x;if(owners[k]||!m.hair[k])continue;
   let blocked=false;seen.length=0;
   for(let yy=Math.max(0,y-R);yy<=Math.min(H-1,y+R)&&!blocked;yy++)for(let xx=Math.max(0,x-R);xx<=Math.min(W-1,x+R);xx++){
    const j=yy*W+xx,o=owners[j];if(!o||!m.hair[j])continue;
    if(!active(o)){blocked=true;break;}
    if(!weight[o])seen.push(o);weight[o]+=m.hair[j]/255/(1+(xx-x)**2+(yy-y)**2);
   }
   if(!blocked&&seen.length){
    seen.sort((p,q)=>weight[q]-weight[p]);const a=seen[0],b=seen[1]||0;
    first[k]=a;second[k]=b;share[k]=b?weight[b]/(weight[a]+weight[b]):0;
   }
   for(const o of seen)weight[o]=0;
  }
  return{first,second,share};
 }
 function apply(d,W,H,m,settings){
  if(!m?.hair||!m.width||!m.height||!settings.some(s=>s.hair>.001))return;
  const MW=m.width,MH=m.height,styles=makeStyles(d,W,H,m,settings),owners=m.hairOwners||null,X=new Int32Array(W),FX=new Float32Array(W);
  for(let x=0;x<W;x++){const u=Math.max(0,Math.min(MW-1,(x+.5)*MW/W-.5));X[x]=Math.floor(u);FX[x]=u-X[x];}
  const live=new Uint8Array(256);styles.forEach((s,k)=>{if(k<255&&s.strength)live[k+1]=1;});
  const fill=owners?fillOwners(m,o=>live[o]===1):null,skin=m.skin||null,hair=m.hair,ids=new Int32Array(8),shares=new Float64Array(8);
  for(let y=0;y<H;y++){
   const v=Math.max(0,Math.min(MH-1,(y+.5)*MH/H-.5)),y0=Math.floor(v),fy=v-y0,y1=Math.min(MH-1,y0+1);
   for(let x=0;x<W;x++){
    const i=(y*W+x)*4;if(!d[i+3])continue;const x0=X[x],fx=FX[x],x1=Math.min(MW-1,x0+1),a=y0*MW+x0,b=y0*MW+x1,c=y1*MW+x0,e=y1*MW+x1,wa=(1-fx)*(1-fy),wb=fx*(1-fy),wc=(1-fx)*fy,we=fx*fy;
    let count=0;
    if(owners){
     const nearest=(fy>=.5?y1:y0)*MW+(fx>=.5?x1:x0),owner=owners[nearest];
     // A pixel of an undyed person, or of uncertain hair next to one, stays exact.
     if(owner?!live[owner]:hair[nearest]&&!fill.first[nearest])continue;
     const oa=owners[a];
     if(oa&&oa===owners[b]&&oa===owners[c]&&oa===owners[e]){
      const h=(hair[a]*wa+hair[b]*wb+hair[c]*wc+hair[e]*we)/255;if(h){ids[0]=oa;shares[0]=h;count=1;}
     }else for(let k=0;k<4;k++){
      const cell=k===0?a:k===1?b:k===2?c:e,h=hair[cell]*(k===0?wa:k===1?wb:k===2?wc:we)/255;if(!h)continue;
      const o=owners[cell];let first=0,second=0,t=0;
      if(o){if(!live[o])continue;first=o;}else{first=fill.first[cell];if(!first)continue;second=fill.second[cell];t=fill.share[cell];}
      for(let part=0;part<2;part++){
       const id=part?second:first,w=part?h*t:h*(1-t);if(!id||!w)continue;
       let n=0;while(n<count&&ids[n]!==id)n++;
       if(n===count){ids[count]=id;shares[count++]=w;}else shares[n]+=w;
      }
     }
    }else if(live[1]){
     const h=(hair[a]*wa+hair[b]*wb+hair[c]*wc+hair[e]*we)/255;if(h){ids[0]=1;shares[0]=h;count=1;}
    }
    if(!count)continue;
    const protect=skin?1-(skin[a]*wa+skin[b]*wb+skin[c]*wc+skin[e]*we)/255:1;
    const r=linear[d[i]],g=linear[d[i+1]],blue=linear[d[i+2]],position=luminance(r,g,blue)*4096,index=Math.min(4095,Math.floor(position)),fraction=position-index;
    let rr=r,gg=g,bb=blue,total=0;
    for(let n=0;n<count;n++){
     const s=styles[ids[n]-1],alpha=shares[n]*protect*s.strength;if(alpha<.0005)continue;total+=alpha;
     const red=s.table[0],green=s.table[1],blueTone=s.table[2];
     rr+=(red[index]+(red[index+1]-red[index])*fraction-r)*alpha;
     gg+=(green[index]+(green[index+1]-green[index])*fraction-g)*alpha;
     bb+=(blueTone[index]+(blueTone[index+1]-blueTone[index])*fraction-blue)*alpha;
    }
    if(total<.001)continue;
    d[i]=srgb[Math.round(clamp(rr)*16384)];d[i+1]=srgb[Math.round(clamp(gg)*16384)];d[i+2]=srgb[Math.round(clamp(bb)*16384)];
   }
  }
 }
 return{apply,confidence};
});
