/* Coherent background synthesis with boundary color correction at original detail. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayRemoveCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 function defaults(){return{patches:[],strokes:[],lastSelection:[],lastPatchId:null,editingPatchId:null,reference:null,size:.12,padding:.004,mode:typeof location!=='undefined'&&location.protocol==='file:'?'paint':'ai-remove',engine:typeof location!=='undefined'&&location.protocol==='file:'?'patch':'ai',showMask:true,seed:1731,aiSelection:null,lastAiSelection:null,protectedMasks:[],autoMasks:[],protectStrokes:[],autoProtect:true};}
 function signature(s){const {targetDocuments,activeTarget,...value}=s||{};return JSON.stringify({...value,activeTarget,targetDocuments:targetDocuments?Object.fromEntries(Object.entries(targetDocuments).map(([key,doc])=>[key,signature(doc)])):undefined,aiSelection:s?.aiSelection?.id,lastAiSelection:s?.lastAiSelection?.id,protectedMasks:s?.protectedMasks?.map(m=>m.id),autoMasks:s?.autoMasks?.map(m=>m.id),patches:(s?.patches||[]).map(p=>({id:p.id,placement:p.placement}))});}
 function resultInfo(state){
  const patches=state?.patches||[],ai=patches.filter(p=>p.engine==='lama'&&p.detail==='generated').length,fast=patches.filter(p=>p.engine==='patch'||p.detail==='original').length,erased=patches.filter(p=>p.engine==='erase').length,unknown=patches.length-ai-fast-erased,last=patches.find(p=>p.id===state?.lastPatchId),lastAI=last?.engine==='lama'&&last?.detail==='generated';
  const kind=!patches.length?'none':ai===patches.length?'ai':fast===patches.length?'patch':erased===patches.length?'erase':unknown===patches.length?'legacy':'mixed';
  const label=kind==='none'?'':kind==='ai'?'AI đã tái tạo nền':kind==='patch'?'Vá nhanh · chưa chạy AI':kind==='erase'?'Đã xóa trên lớp ghép · giữ nền phía sau':kind==='legacy'?'Bản vá cũ · chưa xác minh AI':'AI: '+ai+' · Vá nhanh: '+fast+(erased?' · Lớp ghép: '+erased:'')+(unknown?' · Cũ: '+unknown:'');
  return{kind,label,count:patches.length,ai,fast,erased,unknown,canRebuild:!!last&&!lastAI&&last.engine!=='erase'&&!!(state.lastSelection?.length||state.lastAiSelection)};
 }
 function drawPatch(c,p,canvas,W,H){
  const m=p.placement;c.save();c.transform(m[0]*W,m[1]*H,m[2]*W,m[3]*H,m[4]*W,m[5]*H);
  if(p.tiles){
   const a=c.getTransform?.(),aligned=a&&(Math.abs(a.b)<1e-7&&Math.abs(a.c)<1e-7||Math.abs(a.a)<1e-7&&Math.abs(a.d)<1e-7);
   for(let i=0;i<p.tiles.length;i++){
    const t=p.tiles[i];
    if(aligned){
     // Share device-pixel boundaries when previewing, rotating or resizing.
     // Fractional destination edges otherwise expose the removed object as
     // hairline gaps between tiles. At native export this is the exact grid.
     const point=(x,y)=>[Math.round(a.a*x/p.width+a.c*y/p.height+a.e),Math.round(a.b*x/p.width+a.d*y/p.height+a.f)],o=point(t.x,t.y),x=point(t.x+t.width,t.y),y=point(t.x,t.y+t.height);
     if(x[0]===o[0]&&x[1]===o[1]||y[0]===o[0]&&y[1]===o[1])continue;
     c.setTransform(x[0]-o[0],x[1]-o[1],y[0]-o[0],y[1]-o[1],o[0],o[1]);c.drawImage(canvas[i],0,0,1,1);
    }else c.drawImage(canvas[i],t.x/p.width,t.y/p.height,t.width/p.width,t.height/p.height);
   }
  }else c.drawImage(canvas,0,0,1,1);
  c.restore();
 }
 // Self-contained so the exact same engine can run in a Worker or in Node tests.
 async function repair(input,notify=()=>{},stopped=()=>false){
  const {width:W,height:H}=input,N=W*H,original=input.data;
  if(!Number.isInteger(W)||!Number.isInteger(H)||W<4||H<4||N>1024*1024||!original||original.length!==N*4||input.mask?.length!==N)throw new Error('Ảnh hoặc vùng chọn chưa hợp lệ.');
  const selected=new Uint8Array(N);let count=0;for(let i=0;i<N;i++)if(input.mask[i]>.08){selected[i]=1;count++;}
  if(!count)throw new Error('Tô lên người hoặc vật cần xóa trước.');if(count>N*.7)throw new Error('Vùng chọn quá rộng. Hãy xóa từng vùng nhỏ hơn.');
  const radius=Math.max(0,Math.min(12,Math.round(Number(input.padding)||0)));
  if(radius){const horizontal=new Uint8Array(N);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let n=0;for(let dx=-radius;dx<=radius;dx++)if(x+dx>=0&&x+dx<W)n|=selected[y*W+x+dx];horizontal[y*W+x]=n;}for(let y=0;y<H;y++)for(let x=0;x<W;x++){let n=0;for(let dy=-radius;dy<=radius;dy++)if(y+dy>=0&&y+dy<H)n|=horizontal[(y+dy)*W+x];selected[y*W+x]=n;}}
  const protection=input.protect?.length===N?new Float32Array(input.protect):null;
  if(protection){let available=0;for(let i=0;i<N;i++){if(protection[i]>.05)selected[i]=0;available+=selected[i];}if(!available)throw Error('Vùng xóa đang nằm trong vùng giữ lại. Chọn đúng vật cần xóa hoặc sửa vùng giữ.');}
  const missing=selected.slice(),work=new Uint8ClampedArray(original),blocked=new Uint8Array(N),integral=new Int32Array((W+1)*(H+1)),stride=W+1;
  let remaining=0,minX=W,minY=H,maxX=0,maxY=0;
  for(let y=0;y<H;y++){let row=0;for(let x=0;x<W;x++){const i=y*W+x,bad=selected[i]||protection?.[i]>.05||original[i*4+3]<250||(input.exclude?.length===N&&input.exclude[i]>96);blocked[i]=bad?1:0;row+=bad?1:0;integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+row;if(selected[i]){remaining++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}}}
  if(remaining>N*.75)throw new Error('Nền còn lại quá ít để vá. Hãy thu nhỏ vùng chọn.');
  const total=remaining,ref=input.reference,refX=ref?ref.x*W:0,refY=ref?ref.y*H:0,refRadius=Math.max(12,Math.min(W,H)*.32);
  // Similar colors far above the object must not drag sky or distant detail into foreground texture.
  const spatialScale=(480/Math.max(W,H))**2;
  let R=Math.min(5,Math.max(3,Math.round(Math.max(W,H)/192))),valid=null,sources=[];
  function buildSources(){valid=new Uint8Array(N);sources=[];for(let y=R;y<H-R;y++)for(let x=R;x<W-R;x++){const x0=x-R,y0=y-R,x1=x+R+1,y1=y+R+1,bad=integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0];if(!bad&&(!ref||(x-refX)**2+(y-refY)**2<=refRadius**2)){const i=y*W+x;valid[i]=1;sources.push(i);}}}
  buildSources();if(!sources.length){R=1;buildSources();}if(!sources.length)throw new Error(ref?'Vùng nền mẫu quá sát chỗ xóa. Chọn một khoảng nền sạch khác.':'Không còn đủ nền sạch để vá. Hãy chọn vùng nhỏ hơn.');
  let seed=(Number(input.seed)||1731)>>>0;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const from=new Int32Array(N);from.fill(-1);const queued=new Uint8Array(N),heap=[];
  // Prefer one coherent translation when the surrounding scene supports it.
  // Match the complete boundary, including gradients; a flat color alone is
  // not evidence that sky, road, or a wall at another height is the same scene.
  const ring=[],seen=new Uint8Array(N),directions=[[-1,0],[1,0],[0,-1],[0,1]];
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++)if(selected[y*W+x])for(const [dx,dy]of directions){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<W&&yy>=0&&yy<H){const i=yy*W+xx;if(!selected[i]&&!seen[i]&&original[i*4+3]>=250){seen[i]=1;ring.push(i);}}}
  const samples=ring.filter((_,i)=>i%Math.max(1,Math.ceil(ring.length/240))===0),tested=new Set();let coherent=null;
  function shift(dx,dy){
   if(!dx&&!dy)return;const key=dx+','+dy;if(tested.has(key))return;tested.add(key);
   const x0=minX+dx,y0=minY+dy,x1=maxX+dx+1,y1=maxY+dy+1;
   if(x0<0||y0<0||x1>W||y1>H||integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0])return;
   if(ref&&Math.max((x0-refX)**2,(x1-1-refX)**2)+Math.max((y0-refY)**2,(y1-1-refY)**2)>refRadius**2)return;
   const offsets=[0,0,0];let used=0;
   for(const i of samples){const x=i%W+dx,y=Math.floor(i/W)+dy;if(x<1||x>=W-1||y<1||y>=H-1||blocked[y*W+x])continue;const q=y*W+x;for(let c=0;c<3;c++)offsets[c]+=original[i*4+c]-original[q*4+c];used++;}
   if(used<Math.min(12,samples.length*.6))return;for(let c=0;c<3;c++)offsets[c]=Math.max(-48,Math.min(48,offsets[c]/used));
   let cost=0;
   for(const i of samples){const x=i%W+dx,y=Math.floor(i/W)+dy;if(x<1||x>=W-1||y<1||y>=H-1||blocked[y*W+x])continue;const q=y*W+x;
    for(let c=0;c<3;c++){const d=original[i*4+c]-original[q*4+c]-offsets[c];cost+=d*d;
     for(const [ox,oy]of directions){const ix=i%W+ox,iy=Math.floor(i/W)+oy,j=i+oy*W+ox,k=q+oy*W+ox;if(ix<0||ix>=W||iy<0||iy>=H||selected[j]||blocked[k])continue;const dg=(original[j*4+c]-original[i*4+c])-(original[k*4+c]-original[q*4+c]);cost+=dg*dg*.2;}
    }
   }
   const error=cost/(used*3),score=error+(dx*dx*.04+dy*dy*.3)*spatialScale*.001;
   if(!coherent||score<coherent.score)coherent={dx,dy,error,score};
  }
  for(let dx=-minX;dx<W-maxX;dx++)shift(dx,0);
  for(let dy=-minY;dy<H-maxY;dy++)shift(0,dy);
  for(let k=0;k<220;k++)shift(Math.round(random()*(W-maxX+minX-1))-minX,Math.round(random()*(H-maxY+minY-1))-minY);
  if(coherent?.error<=36){for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const i=y*W+x;if(!selected[i])continue;const q=(y+coherent.dy)*W+x+coherent.dx;from[i]=q;work.set(original.subarray(q*4,q*4+4),i*4);missing[i]=0;}remaining=0;}
  function priority(i){const x=i%W,y=(i/W)|0;let known=0,edge=0;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=W||yy<0||yy>=H)continue;const j=yy*W+xx;if(!missing[j]){known++;if(xx+1<W&&!missing[j+1])edge+=Math.abs(work[j*4+1]-work[(j+1)*4+1]);}}return known+Math.min(4,edge/180);}
  function push(i){if(i<0||i>=N||!missing[i]||queued[i])return;queued[i]=1;let k=heap.length;heap.push({i,p:priority(i)});while(k>0){const parent=(k-1)>>1;if(heap[parent].p>=heap[k].p)break;[heap[parent],heap[k]]=[heap[k],heap[parent]];k=parent;}}
  function pop(){const best=heap[0],tail=heap.pop();if(heap.length){heap[0]=tail;let k=0;for(;;){let j=k*2+1;if(j>=heap.length)break;if(j+1<heap.length&&heap[j+1].p>heap[j].p)j++;if(heap[k].p>=heap[j].p)break;[heap[k],heap[j]]=[heap[j],heap[k]];k=j;}}queued[best.i]=0;return best.i;}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(missing[i]&&((x&&!missing[i-1])||(x+1<W&&!missing[i+1])||(y&&!missing[i-W])||(y+1<H&&!missing[i+W])))push(i);}
  let patches=0;
  while(remaining&&heap.length){
   if(stopped())throw new Error('Đã dừng vá nền.');const center=pop();if(!missing[center])continue;const x=center%W,y=(center/W)|0,samples=[],offsets=[];
   for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=W||yy<0||yy>=H)continue;const j=yy*W+xx;if(!missing[j]){samples.push([dx,dy,j*4]);if(from[j]>=0){const q=from[j]-dy*W-dx;if(q>=0&&q<N)offsets.push(q);}}}
   if(!samples.length)continue;let best=-1,bestCost=Infinity;
   function check(q){if(q<0||q>=N||!valid[q])return;const qx=q%W,qy=(q/W)|0;let cost=((qy-y)**2*.3+(qx-x)**2*.04)*spatialScale;for(const [dx,dy,k]of samples){const k2=((qy+dy)*W+qx+dx)*4,dr=work[k]-original[k2],dg=work[k+1]-original[k2+1],db=work[k+2]-original[k2+2];cost+=(dr*dr+dg*dg+db*db)/samples.length;if(cost>=bestCost)return;}if(cost<bestCost){bestCost=cost;best=q;}}
   for(const q of offsets)check(q);for(let k=0;k<110;k++)check(sources[(random()*sources.length)|0]);
   if(best<0)best=sources[0];for(let distance=Math.max(W,H)>>1;distance>=1;distance>>=1){const bx=best%W,by=(best/W)|0;for(let k=0;k<5;k++){const xx=Math.max(R,Math.min(W-R-1,bx+Math.round((random()*2-1)*distance))),yy=Math.max(R,Math.min(H-R-1,by+Math.round((random()*2-1)*distance)));check(yy*W+xx);}}
   const bx=best%W,by=(best/W)|0,changed=[];
   for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=W||yy<0||yy>=H)continue;const j=yy*W+xx;if(!missing[j])continue;const q=(by+dy)*W+bx+dx;work[j*4]=original[q*4];work[j*4+1]=original[q*4+1];work[j*4+2]=original[q*4+2];work[j*4+3]=255;from[j]=q;missing[j]=0;remaining--;changed.push(j);}
   for(const j of changed){const xx=j%W,yy=(j/W)|0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(xx+dx>=0&&xx+dx<W&&yy+dy>=0&&yy+dy<H)push((yy+dy)*W+xx+dx);}
   if(++patches%50===0){notify(Math.min(.8,(1-remaining/total)*.8));await new Promise(resolve=>setTimeout(resolve,0));}
  }
  if(remaining)throw new Error('Chưa vá hết vùng chọn. Hãy chia vùng xóa nhỏ hơn.');
  const width=maxX-minX+1,height=maxY-minY+1,data=new Uint8ClampedArray(width*height*4),donors=new Int32Array(width*height);donors.fill(-1);
  // Solve only the low-frequency color difference. Texture still comes from
  // clean source pixels, and the original selected person is never blended back.
  const scale=Math.min(1,144/Math.max(width,height)),cw=Math.max(1,Math.ceil(width*scale)),ch=Math.max(1,Math.ceil(height*scale)),cn=cw*ch,area=new Uint8Array(cn),fixed=new Uint8Array(cn),weights=new Uint32Array(cn),field=new Float32Array(cn*3);
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const i=y*W+x;if(!selected[i])continue;const cell=Math.min(ch-1,Math.floor((y-minY)*ch/height))*cw+Math.min(cw-1,Math.floor((x-minX)*cw/width));area[cell]=1;const q=from[i],qx=q%W,qy=Math.floor(q/W);
   for(const [dx,dy]of directions){const xx=x+dx,yy=y+dy,sx=qx+dx,sy=qy+dy;if(xx<0||xx>=W||yy<0||yy>=H||sx<0||sx>=W||sy<0||sy>=H)continue;const j=yy*W+xx,p=sy*W+sx;if(selected[j]||blocked[p])continue;const delta=[0,1,2].map(c=>original[j*4+c]-original[p*4+c]);if(delta.some(d=>Math.abs(d)>64))continue;for(let c=0;c<3;c++)field[cell*3+c]+=Math.max(-48,Math.min(48,delta[c]));weights[cell]++;}
  }
  const frontier=new Int32Array(cn);let head=0,tail=0;
  for(let i=0;i<cn;i++)if(weights[i]){for(let c=0;c<3;c++)field[i*3+c]/=weights[i];fixed[i]=1;frontier[tail++]=i;}
  const initialized=fixed.slice();while(head<tail){const i=frontier[head++],x=i%cw,y=Math.floor(i/cw);for(const [dx,dy]of directions){const xx=x+dx,yy=y+dy;if(xx<0||xx>=cw||yy<0||yy>=ch)continue;const j=yy*cw+xx;if(area[j]&&!initialized[j]){initialized[j]=1;for(let c=0;c<3;c++)field[j*3+c]=field[i*3+c];frontier[tail++]=j;}}}
  for(let iteration=0;iteration<140;iteration++){
   if(stopped())throw new Error('Đã dừng vá nền.');let change=0;
   for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=y*cw+x;if(!area[i]||fixed[i])continue;let n=0,r=0,g=0,b=0;for(const [dx,dy]of directions){const xx=x+dx,yy=y+dy;if(xx<0||xx>=cw||yy<0||yy>=ch)continue;const j=yy*cw+xx;if(area[j]){n++;r+=field[j*3];g+=field[j*3+1];b+=field[j*3+2];}}if(!n)continue;const values=[r/n,g/n,b/n];for(let c=0;c<3;c++){const d=(values[c]-field[i*3+c])*1.65;field[i*3+c]+=d;change=Math.max(change,Math.abs(d));}}
   if(iteration%20===0){notify(.82+iteration/140*.16);await new Promise(resolve=>setTimeout(resolve,0));}if(change<.02)break;
  }
  if(!ref&&(coherent?.error>36||!coherent)){
   // Exemplar texture can match locally but carry a different broad light/shadow
   // mass. Continue that broad tone from the real boundary, then retain the
   // source's fine texture. All box averages exclude selected/forbidden pixels.
   const sums=[0,1,2].map(()=>new Uint32Array((W+1)*(H+1))),blur=Math.max(4,R*2);
   for(let y=0;y<H;y++){const row=[0,0,0];for(let x=0;x<W;x++){const i=y*W+x,a=(y+1)*stride+x+1;for(let c=0;c<3;c++){if(!blocked[i])row[c]+=original[i*4+c];sums[c][a]=sums[c][a-stride]+row[c];}}}
   function localColor(i){const x=i%W,y=Math.floor(i/W),x0=Math.max(0,x-blur),y0=Math.max(0,y-blur),x1=Math.min(W,x+blur+1),y1=Math.min(H,y+blur+1),bad=integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0],n=(x1-x0)*(y1-y0)-bad;if(!n)return[original[i*4],original[i*4+1],original[i*4+2]];return sums.map(s=>(s[y1*stride+x1]-s[y0*stride+x1]-s[y1*stride+x0]+s[y0*stride+x0])/n);}
   const sourceTone=new Float32Array(cn*3),hits=new Uint32Array(cn),tone=new Float32Array(cn*3),toneWeight=new Uint32Array(cn);let variation=0;
   for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const i=y*W+x;if(!selected[i])continue;const cell=Math.min(ch-1,Math.floor((y-minY)*ch/height))*cw+Math.min(cw-1,Math.floor((x-minX)*cw/width)),color=localColor(from[i]);for(let c=0;c<3;c++)sourceTone[cell*3+c]+=color[c];hits[cell]++;}
   let first=null;for(let i=0;i<cn;i++)if(hits[i]){for(let c=0;c<3;c++)sourceTone[i*3+c]/=hits[i];if(!first)first=sourceTone.slice(i*3,i*3+3);for(let c=0;c<3;c++)variation=Math.max(variation,Math.abs(sourceTone[i*3+c]-first[c]));}
   if(variation>3){
    for(const i of ring){if(blocked[i])continue;const x=i%W,y=Math.floor(i/W),color=localColor(i);for(const [dx,dy]of directions){const xx=x+dx,yy=y+dy;if(xx<minX||xx>maxX||yy<minY||yy>maxY||!selected[yy*W+xx])continue;const cell=Math.min(ch-1,Math.floor((yy-minY)*ch/height))*cw+Math.min(cw-1,Math.floor((xx-minX)*cw/width));for(let c=0;c<3;c++)tone[cell*3+c]+=color[c];toneWeight[cell]++;}}
    const depth=new Int16Array(cn);depth.fill(-1);head=tail=0;
    for(let i=0;i<cn;i++)if(toneWeight[i]){for(let c=0;c<3;c++)tone[i*3+c]/=toneWeight[i];depth[i]=0;frontier[tail++]=i;}
    while(head<tail){const i=frontier[head++],x=i%cw,y=Math.floor(i/cw);for(const [dx,dy]of directions){const xx=x+dx,yy=y+dy;if(xx<0||xx>=cw||yy<0||yy>=ch)continue;const j=yy*cw+xx;if(area[j]&&depth[j]<0){depth[j]=depth[i]+1;for(let c=0;c<3;c++)tone[j*3+c]=tone[i*3+c];frontier[tail++]=j;}}}
    for(let iteration=0;iteration<200;iteration++){if(stopped())throw new Error('Đã dừng vá nền.');let change=0;
     for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=y*cw+x;if(!area[i]||toneWeight[i])continue;let n=0,r=0,g=0,b=0;for(const [dx,dy]of directions){const xx=x+dx,yy=y+dy;if(xx<0||xx>=cw||yy<0||yy>=ch)continue;const j=yy*cw+xx;if(area[j]){n++;r+=tone[j*3];g+=tone[j*3+1];b+=tone[j*3+2];}}if(!n)continue;const values=[r/n,g/n,b/n];for(let c=0;c<3;c++){const d=(values[c]-tone[i*3+c])*1.8;tone[i*3+c]+=d;change=Math.max(change,Math.abs(d));}}
     if(iteration%40===0)await new Promise(resolve=>setTimeout(resolve,0));if(change<.03)break;
    }
    for(let i=0;i<cn;i++)if(area[i]&&depth[i]>0){const mix=Math.min(.9,depth[i]/5);for(let c=0;c<3;c++){const correction=Math.max(-56,Math.min(56,tone[i*3+c]-sourceTone[i*3+c]));field[i*3+c]=field[i*3+c]*(1-mix)+correction*mix;}}
   }
  }
  function correction(x,y,c){const fx=Math.max(0,Math.min(cw-1,(x+.5)*cw/width-.5)),fy=Math.max(0,Math.min(ch-1,(y+.5)*ch/height-.5)),x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(cw-1,x0+1),y1=Math.min(ch-1,y0+1),ax=fx-x0,ay=fy-y0;return(field[(y0*cw+x0)*3+c]*(1-ax)+field[(y0*cw+x1)*3+c]*ax)*(1-ay)+(field[(y1*cw+x0)*3+c]*(1-ax)+field[(y1*cw+x1)*3+c]*ax)*ay;}
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y+minY)*W+x+minX,k=(y*width+x)*4;if(!selected[i])continue;for(let c=0;c<3;c++)data[k+c]=work[i*4+c]+correction(x,y,c);data[k+3]=255;donors[y*width+x]=from[i];}
  notify(1);return{width,height,data,placement:[width/W,0,0,height/H,minX/W,minY/H],pixels:total,patches:patches||1,donors,blocked,protection,texture:'native',correction:{width:cw,height:ch,data:field},sampling:{width:W,height:H,x:minX,y:minY},synthesis:coherent?.error<=36?'coherent':'exemplar'};
 }
 // Reuse the chosen background at source resolution; never enlarge a small RGB patch.
 function materialize(source,plan,make){
  if(!plan.sampling||!plan.donors&&!plan.generated)return plan;
  const g=plan.sampling,W=source.width,H=source.height,sx=W/g.width,sy=H/g.height,left=Math.round(g.x*sx),top=Math.round(g.y*sy),width=Math.round((g.x+plan.width)*sx)-left,height=Math.round((g.y+plan.height)*sy)-top;
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)throw Error('Ảnh hoặc vùng chọn chưa hợp lệ.');
  // A diagonal brush can span most of a photo while selecting very few pixels.
  // Budget occupied tiles, not its bounding rectangle, and retain one logical
  // patch so corrections, geometry changes and undo still act atomically.
  const size=512,tiled=width*height>4e6,regions=[],donor=(x,y)=>plan.generated?(plan.data[(y*plan.width+x)*4+3]?((g.y+y)*g.width+g.x+x):-1):plan.donors[y*plan.width+x];
  function runs(visit,region){
   const L=left+(region?.x||0),T=top+(region?.y||0),R=L+(region?.width||width),B=T+(region?.height||height),
    firstX=Math.max(0,Math.floor(L/sx)-g.x-1),lastX=Math.min(plan.width,Math.ceil(R/sx)-g.x+1),firstY=Math.max(0,Math.floor(T/sy)-g.y-1),lastY=Math.min(plan.height,Math.ceil(B/sy)-g.y+1);
   for(let y=firstY;y<lastY;y++)for(let x=firstX;x<lastX;){
    const q=donor(x,y);if(q<0){x++;continue;}
    const dx=q%g.width-g.x-x,dy=Math.floor(q/g.width)-g.y-y,start=x;
    while(++x<lastX){const next=donor(x,y);if(next<0||next%g.width-g.x-x!==dx||Math.floor(next/g.width)-g.y-y!==dy)break;}
    const ox=Math.round(dx*sx),oy=Math.round(dy*sy),l=Math.max(L,Math.round((g.x+start)*sx),-ox),r=Math.min(R,Math.round((g.x+x)*sx),W-ox),t=Math.max(T,Math.round((g.y+y)*sy),-oy),b=Math.min(B,Math.round((g.y+y+1)*sy),H-oy);
    if(r>l&&b>t)visit(l,r,t,b,ox,oy);
   }
  }
  if(tiled){
   const occupied=new Map();let pixels=0;
   runs((l,r,t,b)=>{for(let ty=Math.floor((t-top)/size);ty<=Math.floor((b-top-1)/size);ty++)for(let tx=Math.floor((l-left)/size);tx<=Math.floor((r-left-1)/size);tx++){
    const key=tx+','+ty;if(occupied.has(key))continue;const x=tx*size,y=ty*size,part={x,y,width:Math.min(size,width-x),height:Math.min(size,height-y)};
    pixels+=part.width*part.height;if(pixels>8e6)throw Error('Vùng xóa quá lớn để xử lý cùng lúc trên thiết bị. Xóa từng phần nhỏ hơn; vùng đã tô vẫn được giữ.');occupied.set(key,part);
   }});
   regions.push(...occupied.values());
  }else regions.push({x:0,y:0,width,height});
  let canvas=null;
  try{
   let c=plan.generated?null:source.getContext?.('2d',{willReadFrequently:true});
   if(!plan.generated&&!c){canvas=make();canvas.width=W;canvas.height=H;c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(source,0,0);}
   // Read only donor neighborhoods. Never allocate a second full-photo RGB
   // buffer just to repair a thin stroke on a large phone image.
   const originals=new Map();
   function originalAt(x,y){const tx=Math.floor(x/size),ty=Math.floor(y/size),key=tx+','+ty;let tile=originals.get(key);if(tile)originals.delete(key);else{const l=tx*size,t=ty*size,w=Math.min(size,W-l),h=Math.min(size,H-t);tile={x:l,y:t,width:w,data:c.getImageData(l,t,w,h).data};if(originals.size>=8)originals.delete(originals.keys().next().value);}originals.set(key,tile);return tile;}
   for(const part of regions){
    const {width:w,height:h}=part,data=part.data=new Uint8ClampedArray(w*h*4),L=left+part.x,T=top+part.y;
    if(plan.generated){
     // Generated color replaces only the selected pixels. Upsample its RGB
     // separately from the hard selection, keeping original/protected pixels
     // byte-for-byte intact at source resolution rather than scaling an alpha.
     runs((l,r,t,b)=>{for(let y=t;y<b;y++)for(let x=l;x<r;x++){
      const px=Math.max(0,Math.min(plan.width-1,(x+.5)/sx-g.x-.5)),py=Math.max(0,Math.min(plan.height-1,(y+.5)/sy-g.y-.5)),x0=Math.floor(px),y0=Math.floor(py),x1=Math.min(plan.width-1,x0+1),y1=Math.min(plan.height-1,y0+1),u=px-x0,v=py-y0,k=((y-T)*w+x-L)*4;
      for(let ch=0;ch<3;ch++)data[k+ch]=(plan.data[(y0*plan.width+x0)*4+ch]*(1-u)+plan.data[(y0*plan.width+x1)*4+ch]*u)*(1-v)+(plan.data[(y1*plan.width+x0)*4+ch]*(1-u)+plan.data[(y1*plan.width+x1)*4+ch]*u)*v;
      // v144: mép vùng tái tạo mềm theo nội suy (trước: cứng theo từng ô ảnh thu nhỏ → răng cưa khi phóng lên ảnh gốc).
      const a=(plan.data[(y0*plan.width+x0)*4+3]*(1-u)+plan.data[(y0*plan.width+x1)*4+3]*u)*(1-v)+(plan.data[(y1*plan.width+x0)*4+3]*(1-u)+plan.data[(y1*plan.width+x1)*4+3]*u)*v;data[k+3]=plan.softEdge?Math.min(255,Math.round(a*1.6)):255;
     }},part);
    }else runs((l,r,t,b,ox,oy)=>{for(let y=t;y<b;y++)for(let x=l;x<r;){const tile=originalAt(x+ox,y+oy),end=Math.min(r,tile.x+tile.width-ox),start=((y+oy-tile.y)*tile.width+x+ox-tile.x)*4;data.set(tile.data.subarray(start,start+(end-x)*4),((y-T)*w+x-L)*4);x=end;}},part);
    if(plan.correction){
    const field=plan.correction,cw=field.width,ch=field.height,coherent=plan.synthesis==='coherent'||plan.texture==='native';
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y*w+x)*4;if(!data[k+3])continue;const X=part.x+x,Y=part.y+y;
     // Vote only across changes of donor displacement, using full-resolution
     // source texture. No blur of the photograph and no transparent feathering.
     const px=(left+X+.5)/sx-g.x-.5,py=(top+Y+.5)/sy-g.y-.5,bx=Math.floor(px),by=Math.floor(py),ax=px-bx,ay=py-by;let weight=coherent?1:0,r=coherent?data[k]:0,green=coherent?data[k+1]:0,b=coherent?data[k+2]:0;
     if(!coherent)for(let oy=0;oy<2;oy++)for(let ox=0;ox<2;ox++){const xx=bx+ox,yy=by+oy;if(xx<0||xx>=plan.width||yy<0||yy>=plan.height)continue;const q=plan.donors[yy*plan.width+xx];if(q<0)continue;const dx=Math.round((q%g.width-g.x-xx)*sx),dy=Math.round((Math.floor(q/g.width)-g.y-yy)*sy),qx=left+X+dx,qy=top+Y+dy;if(qx<0||qx>=W||qy<0||qy>=H)continue;const tx=Math.min(g.width-1,Math.floor((qx+.5)/sx)),ty=Math.min(g.height-1,Math.floor((qy+.5)/sy));if(plan.blocked?.[ty*g.width+tx])continue;const a=(ox?ax:1-ax)*(oy?ay:1-ay),tile=originalAt(qx,qy),j=((qy-tile.y)*tile.width+qx-tile.x)*4;weight+=a;r+=tile.data[j]*a;green+=tile.data[j+1]*a;b+=tile.data[j+2]*a;}
     const fx=Math.max(0,Math.min(cw-1,(X+.5)*cw/width-.5)),fy=Math.max(0,Math.min(ch-1,(Y+.5)*ch/height-.5)),x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(cw-1,x0+1),y1=Math.min(ch-1,y0+1),u=fx-x0,v=fy-y0;
     for(let c=0;c<3;c++){const d=(field.data[(y0*cw+x0)*3+c]*(1-u)+field.data[(y0*cw+x1)*3+c]*u)*(1-v)+(field.data[(y1*cw+x0)*3+c]*(1-u)+field.data[(y1*cw+x1)*3+c]*u)*v;data[k+c]=(weight>1e-8?[r,green,b][c]/weight:data[k+c])+d;}data[k+3]=255;
    }
    }
    if(plan.protection)for(let y=0;y<h;y++)for(let x=0;x<w;x++){const xx=Math.min(g.width-1,Math.floor((L+x+.5)/sx)),yy=Math.min(g.height-1,Math.floor((T+y+.5)/sy));if(plan.protection[yy*g.width+xx]>.05)data[(y*w+x)*4+3]=0;}
   }
   return{width,height,...(tiled?{tiles:regions}:{data:regions[0].data}),placement:[width/W,0,0,height/H,left/W,top/H],pixels:plan.pixels,patches:plan.patches,detail:plan.generated?'generated':'original',...(plan.generated?{engine:'lama'}:{})};
  }finally{if(canvas)canvas.width=canvas.height=0;}
 }
 function beginCorrection(state){
  if(!state.lastPatchId||!state.patches.some(p=>p.id===state.lastPatchId)||!state.lastSelection?.length&&!state.lastAiSelection)return state;
  return{...state,aiSelection:state.lastAiSelection||null,strokes:state.lastSelection.map(s=>({...s,points:s.points.map(p=>p.slice())})),editingPatchId:state.lastPatchId,showMask:true,mode:'paint'};
 }
 function footprint(p,W,H,make){
  const patches=Array.isArray(p)?p:p?[p]:[];if(!patches.length)return null;const cv=make();cv.width=W;cv.height=H;const c=cv.getContext('2d');c.imageSmoothingQuality='high';
  try{for(const patch of patches){const parts=(patch.tiles||[patch]).map(part=>{const tile=make();tile.width=part.width;tile.height=part.height;const x=tile.getContext('2d'),im=x.createImageData(part.width,part.height);im.data.set(part.data);x.putImageData(im,0,0);return tile;});try{drawPatch(c,patch,patch.tiles?parts:parts[0],W,H);}finally{for(const tile of parts)tile.width=tile.height=0;}}const rgba=c.getImageData(0,0,W,H).data;return Float32Array.from({length:W*H},(_,i)=>rgba[i*4+3]>0?1:0);}finally{cv.width=cv.height=0;}
 }
 function erasePlan(input){
  const W=input.width,H=input.height,N=W*H;if(!Number.isInteger(W)||!Number.isInteger(H)||W<1||H<1||N>1048576||input.mask?.length!==N)throw Error('Vùng xóa chưa hợp lệ.');const selected=Uint8Array.from(input.mask,v=>v>.08?1:0),radius=Math.max(0,Math.min(12,Math.round(input.padding||0)));let left=W,top=H,right=0,bottom=0,count=0;
  if(radius){const horizontal=new Uint8Array(N);for(let y=0;y<H;y++){let sum=0;for(let x=0;x<=radius&&x<W;x++)sum+=selected[y*W+x];for(let x=0;x<W;x++){horizontal[y*W+x]=sum?1:0;if(x-radius>=0)sum-=selected[y*W+x-radius];if(x+radius+1<W)sum+=selected[y*W+x+radius+1];}}for(let x=0;x<W;x++){let sum=0;for(let y=0;y<=radius&&y<H;y++)sum+=horizontal[y*W+x];for(let y=0;y<H;y++){selected[y*W+x]=sum?1:0;if(y-radius>=0)sum-=horizontal[(y-radius)*W+x];if(y+radius+1<H)sum+=horizontal[(y+radius+1)*W+x];}}}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(input.protect?.[i]>.05)selected[i]=0;if(selected[i]){count++;left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);bottom=Math.max(bottom,y+1);}}
  if(!count)throw Error('Chọn phần cần xóa trên lớp ghép trước.');const width=right-left,height=bottom-top,data=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++)data[(y*width+x)*4+3]=selected[(y+top)*W+x+left]?255:0;return{width,height,data,placement:[width/W,0,0,height/H,left/W,top/H],sampling:{width:W,height:H,x:left,y:top},generated:true,engine:'erase',detail:'layer-erasure',pixels:count,patches:1,protection:input.protect};
 }
 function clearSelection(state){return{...state,strokes:[],aiSelection:null,editingPatchId:null,showMask:false};}
 function jobSettings(state,retry=false){
  const pending=!!state.aiSelection||!!state.strokes?.length,replay=retry&&!pending,id=replay?state.lastPatchId:state.editingPatchId;
  return{selection:replay?state.lastSelection:state.strokes,aiSelection:replay?state.lastAiSelection:state.aiSelection,replaceId:state.patches.some(p=>p.id===id)?id:null};
 }
 function completed(state,patch,selection,seed,replaceId){return{...state,patches:[...state.patches.filter(p=>p.id!==replaceId),patch],lastAiSelection:state.aiSelection,aiSelection:null,strokes:[],lastSelection:selection,lastPatchId:patch.id,editingPatchId:null,seed,showMask:false};}
 // v144: AI tái tạo nền trên vùng cắt từ ảnh độ phân giải đầy đủ, ngữ cảnh rộng quanh vùng xóa.
 // Trước đây cả ảnh bị thu về 960 px (Nhẹ: 640), rồi LaMa chỉ nhìn khung 1,4 lần vùng xóa: vùng xóa chiếm gần nửa khung
 // nên AI trả mảng mờ lốm đốm, rồi bị phóng ngược lên ảnh gốc 4–6 lần. Nay khung AI rộng ~2,6 lần vùng xóa (ít nhất 512 px
 // gốc) lấy thẳng từ ảnh gốc; vật nhỏ được tái tạo đúng độ nét gốc, vật lớn có đủ cảnh xung quanh để nối cấu trúc.
 function aiCrop(mask,sw,sh,W,H,{context=2.9,min=512,max=1024}={}){
  if(!mask||mask.length!==sw*sh||!(W>0&&H>0))return null;let l=sw,t=sh,r=-1,b=-1;
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(mask[y*sw+x]>=.5){if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;}
  if(r<0)return null;
  const hw=(r-l+1)*W/sw,hh=(b-t+1)*H/sh;let side=Math.max(Math.ceil(Math.max(hw,hh)*context),Math.min(min,W,H));
  const cwN=Math.min(W,side),chN=Math.min(H,side),scale=Math.min(1,max/Math.max(cwN,chN)),gW=Math.max(1,Math.round(W*scale)),gH=Math.max(1,Math.round(H*scale));
  const width=Math.max(4,Math.min(gW,Math.round(cwN*scale))),height=Math.max(4,Math.min(gH,Math.round(chN*scale))),cx=(l+r+1)/2*gW/sw,cy=(t+b+1)/2*gH/sh;
  const x=Math.round(Math.max(0,Math.min(gW-width,cx-width/2))),y=Math.round(Math.max(0,Math.min(gH-height,cy-height/2))),fx=W/gW,fy=H/gH;
  return{x,y,width,height,virtualWidth:gW,virtualHeight:gH,scale,source:{x:x*fx,y:y*fy,width:width*fx,height:height*fy},hole:{width:hw,height:hh}};
 }
 // Vùng xóa / vùng giữ / người khác tính ở ảnh thu nhỏ; lấy mẫu lại cho từng điểm của vùng cắt.
 function cropMasks(crop,{mask,protect,exclude},sw,sh){
  const {width:w,height:h}=crop,kx=sw/crop.virtualWidth,ky=sh/crop.virtualHeight,n=w*h,out={mask:new Float32Array(n),protect:protect?new Float32Array(n):null,exclude:exclude?new Uint8Array(n):null};
  const bilinear=(arr,px,py)=>{const x=Math.max(0,Math.min(sw-1,px-.5)),y=Math.max(0,Math.min(sh-1,py-.5)),x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(sw-1,x0+1),y1=Math.min(sh-1,y0+1),u=x-x0,v=y-y0;return(arr[y0*sw+x0]*(1-u)+arr[y0*sw+x1]*u)*(1-v)+(arr[y1*sw+x0]*(1-u)+arr[y1*sw+x1]*u)*v;};
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const px=(crop.x+i+.5)*kx,py=(crop.y+j+.5)*ky,k=j*w+i;
   out.mask[k]=bilinear(mask,px,py)>=.5?1:0;
   if(protect)out.protect[k]=bilinear(protect,px,py);
   if(exclude)out.exclude[k]=exclude[Math.min(sh-1,Math.floor(py))*sw+Math.min(sw-1,Math.floor(px))];
  }
  return out;
 }
 // Kết quả của vùng cắt → bản vá theo toạ độ của "ảnh ảo" cùng tỉ lệ vùng cắt, để materialize ghép đúng chỗ ở ảnh gốc.
 function liftResult(result,crop){
  if(!result?.sampling)return result;
  return{...result,protection:null,softEdge:true,sampling:{width:crop.virtualWidth,height:crop.virtualHeight,x:crop.x+result.sampling.x,y:crop.y+result.sampling.y},crop:{x:crop.x,y:crop.y,width:crop.width,height:crop.height,scale:crop.scale,factor:Math.max(crop.width,crop.height)/(result.modelSize||512)/crop.scale}};
 }
 // v144: bù chi tiết cho vùng AI tái tạo khi phải phóng lên ảnh gốc (LaMa chạy ở 512 px).
 // 1. Màu: nhiễu màu lốm đốm của mô hình được làm mượt (giữ độ sáng, sắc lấy theo bản làm mờ bán kính ~ hệ số phóng).
 // 2. Chi tiết: từng ô nhỏ trong vùng xóa lấy phần chi tiết cao tần (ảnh − bản làm mờ) của ô nền thật quanh đó có màu
 //    trung bình giống nhất, đắp chồng mềm (cửa sổ sin²) — thớ cỏ, lá, vân gỗ, hạt ảnh của chính tấm ảnh.
 // Chỉ chạm vào điểm thuộc vùng xóa (alpha của bản vá); nền gốc ngoài vùng xóa giữ nguyên từng byte.
 // Làm mờ hộp tách hai chiều, ghi vào out (dùng lại tmp). src/out có stride kênh `ch` riêng; tổng chạy nên O(N).
 function blurInto(src,sch,out,och,tmp,W,H,r){
  for(let c=0;c<3;c++){
   for(let y=0;y<H;y++){let s=0,n=0;const row=y*W;for(let k=0;k<=Math.min(W-1,r);k++){s+=src[(row+k)*sch+c];n++;}for(let x=0;x<W;x++){tmp[(row+x)*3+c]=s/n;const a=x-r,b=x+r+1;if(a>=0){s-=src[(row+a)*sch+c];n--;}if(b<W){s+=src[(row+b)*sch+c];n++;}}}
   for(let x=0;x<W;x++){let s=0,n=0;for(let k=0;k<=Math.min(H-1,r);k++){s+=tmp[(k*W+x)*3+c];n++;}for(let y=0;y<H;y++){out[(y*W+x)*och+c]=s/n;const a=y-r,b=y+r+1;if(a>=0){s-=tmp[(a*W+x)*3+c];n--;}if(b<H){s+=tmp[(b*W+x)*3+c];n++;}}}
  }
  return out;
 }
 // v149: tiết kiệm bộ nhớ (iPhone báo "chưa đủ bộ nhớ" sau vài lần xóa): ghép AI vào chính vùng đọc (khôi phục lại sau),
 // phần mờ tính ở nửa độ phân giải, chi tiết mịn 8 bit, mảng cộng dồn chỉ cỡ bản vá. ~11 byte/điểm thay vì ~110.
 function restoreDetail(patch,region,offX,offY,factor,{seed=1,fineRadius=null,choices=6,spatial=1600,reuse=60}={}){
  const {width:w,height:h,data}=patch,{width:RW,height:RH}=region,src=region.data;
  if(!data||!(factor>=1.25)||w<4||h<4||src?.length!==RW*RH*4)return patch;
  const r=Math.max(1,Math.round(factor)),rf=fineRadius||Math.max(1,Math.round(factor*.5)),N=RW*RH,hole=new Uint8Array(N);
  let count=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const X=offX+x,Y=offY+y;if(X<0||Y<0||X>=RW||Y>=RH||data[(y*w+x)*4+3]<128)continue;hole[Y*RW+X]=1;count++;}
  if(!count)return patch;
  // Ảnh ghép (AI trong vùng xóa) ghi thẳng vào vùng đọc; giữ lại điểm gốc để trả nguyên vùng đọc khi xong.
  const saved=new Uint8Array(count*3);
  try{
   {let k=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const X=offX+x,Y=offY+y;if(X<0||Y<0||X>=RW||Y>=RH||!hole[Y*RW+X])continue;const i=(Y*RW+X)*4,j=(y*w+x)*4;for(let c=0;c<3;c++){saved[k++]=src[i+c];src[i+c]=data[j+c];}}}
   // Phần mờ (sắc sạch, so màu ô) ở nửa độ phân giải khi phóng đủ lớn: lấy mẫu song tuyến tính khi dùng.
   const s=r>=2?2:1,LW=Math.ceil(RW/s),LH=Math.ceil(RH/s),LN=LW*LH,small=new Float32Array(LN*3),tmpL=new Float32Array(LN*3);
   if(s===1)for(let i=0;i<N;i++)for(let c=0;c<3;c++)small[i*3+c]=src[i*4+c];
   else for(let y=0;y<LH;y++)for(let x=0;x<LW;x++){let a=0,b=0,c2=0,n=0;for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){const X=x*2+dx,Y=y*2+dy;if(X>=RW||Y>=RH)continue;const i=(Y*RW+X)*4;a+=src[i];b+=src[i+1];c2+=src[i+2];n++;}const k=(y*LW+x)*3;small[k]=a/n;small[k+1]=b/n;small[k+2]=c2/n;}
   const lr=Math.max(1,Math.round(r/s)),lowS=blurInto(blurInto(small,3,new Float32Array(LN*3),3,tmpL,LW,LH,lr),3,small,3,tmpL,LW,LH,lr);
   const lowAt=(X,Y,out)=>{const fx=Math.max(0,Math.min(LW-1,(X+.5)/s-.5)),fy=Math.max(0,Math.min(LH-1,(Y+.5)/s-.5)),x0=fx|0,y0=fy|0,x1=Math.min(LW-1,x0+1),y1=Math.min(LH-1,y0+1),u=fx-x0,v=fy-y0;for(let c=0;c<3;c++)out[c]=(lowS[(y0*LW+x0)*3+c]*(1-u)+lowS[(y0*LW+x1)*3+c]*u)*(1-v)+(lowS[(y1*LW+x0)*3+c]*(1-u)+lowS[(y1*LW+x1)*3+c]*u)*v;return out;};
   // Chi tiết mịn = ảnh − bản mờ nhẹ (bán kính rf), 8 bit. Ô nguồn nằm ngoài vùng xóa + rf nên trùng với ảnh gốc.
   const fine=new Uint8ClampedArray(N*3);{const tmp=new Uint8ClampedArray(N*3);blurInto(src,4,fine,3,tmp,RW,RH,rf);}
   const B=Math.max(12,Math.min(40,6*r)),reach=2*r+Math.ceil(B/2),near=new Uint8Array(N);
   {let q=[];for(let i=0;i<N;i++)if(hole[i]){near[i]=1;q.push(i);}for(let d=0;d<reach&&q.length;d++){const next=[];for(const i of q){const x=i%RW,y=(i-x)/RW;if(x&&!near[i-1]){near[i-1]=1;next.push(i-1);}if(x<RW-1&&!near[i+1]){near[i+1]=1;next.push(i+1);}if(y&&!near[i-RW]){near[i-RW]=1;next.push(i-RW);}if(y<RH-1&&!near[i+RW]){near[i+RW]=1;next.push(i+RW);}}q=next;}}
   const lo=new Float32Array(3),lo2=new Float32Array(3),cands=[],step=Math.max(4,B>>1);
   for(let y=0;y+B<=RH;y+=step)for(let x=0;x+B<=RW;x+=step){
    let ok=true;for(let yy=y;yy<y+B&&ok;yy+=3)for(let xx=x;xx<x+B;xx+=3)if(near[yy*RW+xx]){ok=false;break;}if(!ok)continue;
    let m0=0,m1=0,m2=0,e=0,gr=0,n=0;for(let yy=y;yy<y+B;yy+=2)for(let xx=x;xx<x+B;xx+=2){lowAt(xx,yy,lo);m0+=lo[0];m1+=lo[1];m2+=lo[2];const i=yy*RW+xx;e+=Math.abs(src[i*4+1]-fine[i*3+1]);if(xx+2<x+B&&yy+2<y+B){lowAt(xx+6,yy,lo2);gr+=Math.abs(lo[1]-lo2[1]);lowAt(xx,yy+6,lo2);gr+=Math.abs(lo[1]-lo2[1]);}n++;}
    cands.push({x,y,m:[m0/n,m1/n,m2/n],e:e/n,g:gr/n,cx:x+B/2,cy:y+B/2,cell:Math.floor(x/B)+','+Math.floor(y/B)});
   }
   if(cands.length<6)return patch;
   // Bỏ ô có cạnh mạnh hoặc chi tiết gắt bất thường (để không chép sọc ván gỗ, lan can, chữ vào cỏ/lá).
   const median=arr=>{const a=arr.slice().sort((p,q)=>p-q);return a[a.length>>1]||0;},me=median(cands.map(c=>c.e)),mg=median(cands.map(c=>c.g));
   const pool=cands.filter(c=>c.e<=me*1.8+1&&c.g<=mg*2+2);if(pool.length<6)return patch;
   const acc=new Float32Array(w*h*3),wsum=new Float32Array(w*h),win=new Float32Array(B);for(let i=0;i<B;i++)win[i]=Math.sin(Math.PI*(i+.5)/B)**2;
   let rnd=(seed>>>0)||1;const used=new Map();const random=()=>{rnd^=rnd<<13;rnd^=rnd>>>17;rnd^=rnd<<5;return(rnd>>>0)/4294967296;};
   const D=Math.max(w,h),x0=Math.max(0,offX-B),y0=Math.max(0,offY-B),x1=Math.min(RW-B,offX+w),y1=Math.min(RH-B,offY+h);
   for(let ty=y0;ty<=y1;ty+=step)for(let tx=x0;tx<=x1;tx+=step){
    let any=false;for(let yy=ty;yy<ty+B&&!any;yy+=2)for(let xx=tx;xx<tx+B;xx+=2)if(hole[yy*RW+xx]){any=true;break;}if(!any)continue;
    let m0=0,m1=0,m2=0,n=0;for(let yy=ty;yy<ty+B;yy+=2)for(let xx=tx;xx<tx+B;xx+=2){lowAt(xx,yy,lo);m0+=lo[0];m1+=lo[1];m2+=lo[2];n++;}m0/=n;m1/=n;m2/=n;
    // Chọn ngẫu nhiên trong vài ô tốt nhất: các ô cạnh nhau không lặp cùng một ô nguồn (lặp sẽ thành vân dệt / sọc đều).
    const cx=tx+B/2,cy=ty+B/2,top=[];
    for(const c of pool){const col=(c.m[0]-m0)**2+(c.m[1]-m1)**2+(c.m[2]-m2)**2,d=col+spatial*(((c.cx-cx)**2+(c.cy-cy)**2)/(D*D))+reuse*(used.get(c.cell)||0);if(top.length<choices||d<top[top.length-1].d){top.push({c,d,col});top.sort((p,q)=>p.d-q.d);if(top.length>choices)top.pop();}}
    const bd=top[0].d,ok=top.filter(t=>t.d<=bd*1.6+40),chosen=ok[Math.floor(random()*ok.length)],pick=chosen.c,gain=Math.max(.2,Math.min(1,1-(chosen.col-120)/500)); // nền không giống màu: đắp ít chi tiết
    used.set(pick.cell,(used.get(pick.cell)||0)+1); // ô nguồn đã dùng bị tính thêm chi phí: chi tiết không lặp thành sọc
    for(let j=0;j<B;j++)for(let i=0;i<B;i++){const X=tx+i,Y=ty+j,T=Y*RW+X;if(!hole[T])continue;const S=(pick.y+j)*RW+pick.x+i,P=(Y-offY)*w+X-offX,wt=win[i]*win[j];wsum[P]+=wt;for(let c=0;c<3;c++)acc[P*3+c]+=wt*gain*(src[S*4+c]-fine[S*3+c]);}
   }
   const out=new Uint8ClampedArray(data);let touched=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=(y*w+x)*4,X=offX+x,Y=offY+y;if(X<0||Y<0||X>=RW||Y>=RH||!hole[Y*RW+X])continue;const P=y*w+x;lowAt(X,Y,lo);
    // Độ sáng của AI giữ nguyên; sắc màu theo phần mờ (bỏ đốm màu của mô hình), cộng chi tiết mịn thật của nền.
    const Yg=.299*data[k]+.587*data[k+1]+.114*data[k+2],YL=.299*lo[0]+.587*lo[1]+.114*lo[2],sw=wsum[P]>1e-3?1/wsum[P]:0;
    for(let c=0;c<3;c++)out[k+c]=Yg+(lo[c]-YL)+.85*acc[P*3+c]*sw;touched++;
   }
   return{...patch,data:out,detailRestored:{factor:+factor.toFixed(2),block:B,sources:pool.length,pixels:touched,picks:[...used.values()].reduce((a,b)=>a+b,0),cells:used.size,maxReuse:Math.max(0,...used.values())}};
  }finally{let k=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const X=offX+x,Y=offY+y;if(X<0||Y<0||X>=RW||Y>=RH||!hole[Y*RW+X])continue;const i=(Y*RW+X)*4;for(let c=0;c<3;c++)src[i+c]=saved[k++];}}
 }
 return{defaults,signature,resultInfo,drawPatch,repair,materialize,footprint,erasePlan,clearSelection,beginCorrection,jobSettings,completed,aiCrop,cropMasks,liftResult,restoreDetail};
});
