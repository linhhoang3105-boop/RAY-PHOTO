/* Object masks and protected subjects are independent of the color engine. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayRemoveSelection=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const valid=m=>!!m&&Number.isInteger(m.width)&&Number.isInteger(m.height)&&m.width>0&&m.height>0&&m.width*m.height<=1048576&&m.data?.length===m.width*m.height;
 const at=(m,x,y)=>valid(m)?m.data[Math.min(m.height-1,Math.max(0,Math.floor(y*m.height)))*m.width+Math.min(m.width-1,Math.max(0,Math.floor(x*m.width)))]/255:0;
 function component(values,width,height,point,id,maxFraction=.72){
  if(!values||values.length!==width*height||width*height>1048576)throw Error('AI trả vùng chọn chưa hợp lệ.');
  const x=Math.min(width-1,Math.max(0,Math.floor(point.x*width))),y=Math.min(height-1,Math.max(0,Math.floor(point.y*height)));let seed=y*width+x,best=values[seed];
  if(best<.45){let distance=Infinity;for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){const xx=x+dx,yy=y+dy,d=dx*dx+dy*dy;if(xx<0||xx>=width||yy<0||yy>=height)continue;const i=yy*width+xx;if(values[i]>=.45&&d<distance){distance=d;best=values[i];seed=i;}}}
  if(best<.45)throw Error('AI chưa thấy rõ vật tại điểm chạm. Chạm vào giữa vật hoặc dùng bút tô.');
  const data=new Uint8Array(values.length),seen=new Uint8Array(values.length),queue=new Int32Array(values.length);let head=0,tail=1;queue[0]=seed;seen[seed]=1;
  while(head<tail){const i=queue[head++],xx=i%width,yy=Math.floor(i/width);data[i]=Math.round(Math.max(0,Math.min(1,values[i]))*255);for(const [dx,dy]of [[-1,0],[1,0],[0,-1],[0,1]]){const a=xx+dx,b=yy+dy;if(a<0||a>=width||b<0||b>=height)continue;const j=b*width+a;if(!seen[j]&&values[j]>=.4){seen[j]=1;queue[tail++]=j;}}}
  if(tail<8||tail>values.length*maxFraction)throw Error('Vùng AI quá nhỏ hoặc quá rộng. Chạm rõ hơn vào đúng vật cần chọn.');
  return{id,width,height,data,point:{...point},points:[{...point}],candidate:Uint8Array.from(values,v=>Math.round(Math.max(0,Math.min(1,v))*255))};
 }
 function anchors(mask){return(mask?.points?.length?mask.points:mask?.point?[mask.point]:[]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);}
 function owners(people,points){const found=new Set();for(const p of points||[]){let best=null,score=.2;for(const m of people.filter(valid)){let value=at(m,p.x,p.y);if(value<.35)for(const [dx,dy]of [[-.008,0],[.008,0],[0,-.008],[0,.008]])value=Math.max(value,at(m,p.x+dx,p.y+dy)*.8);if(value>score){score=value;best=m;}}if(best)found.add(best);}return found;}
 function merge(a,b,id){if(!valid(a))return b;const width=b.width,height=b.height,data=new Uint8Array(b.data.length),candidate=new Uint8Array(data.length),exclusions=new Uint8Array(data.length),am={...a,data:a.candidate||a.data},bm={...b,data:b.candidate||b.data},ae=a.exclusions?{...a,data:a.exclusions}:null,be=b.exclusions?{...b,data:b.exclusions}:null;for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=y*width+x,u=(x+.5)/width,v=(y+.5)/height;exclusions[i]=at(ae,u,v)>.4||at(be,u,v)>.4?255:0;if(!exclusions[i]){data[i]=Math.max(b.data[i],Math.round(at(a,u,v)*255));candidate[i]=Math.max(bm.data[i],Math.round(at(am,u,v)*255));}}const points=[...anchors(a),...anchors(b)].filter((p,i,all)=>at({width,height,data},p.x,p.y)>.4&&all.findIndex(q=>Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<1e-6)===i);return{...b,id,data,candidate,exclusions,points,point:points.at(-1)||null,...(a.people?{people:a.people}:{})};}
 function subtract(a,b,id){if(!valid(a)||!valid(b))return a;const data=a.data.slice(),candidate=(a.candidate||a.data).slice(),exclusions=a.exclusions?.slice()||new Uint8Array(data.length);let count=0;for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){const i=y*a.width+x;if(at(b,(x+.5)/a.width,(y+.5)/a.height)>=.4){data[i]=candidate[i]=0;exclusions[i]=255;}if(data[i]>=102)count++;}if(count<8)return null;const points=anchors(a).filter(p=>at({...a,data},p.x,p.y)>=.4);return{...a,id,data,candidate,exclusions,points,point:points.at(-1)||null};}
 function completePerson(mask,people,id){
  if(!valid(mask)||mask.candidate?.length!==mask.data.length)return mask;const target=owners((people||[]).filter(valid),anchors(mask));if(!target.size)return mask;
  const targets=[...target],others=(people||[]).filter(m=>valid(m)&&!target.has(m)),data=mask.data.slice();let changed=false;
  for(let y=0;y<mask.height;y++)for(let x=0;x<mask.width;x++){const i=y*mask.width+x,u=(x+.5)/mask.width,v=(y+.5)/mask.height;if(mask.exclusions?.[i]>=128||mask.candidate[i]<64||!targets.some(m=>at(m,u,v)>=.15)||others.some(m=>at(m,u,v)>=.2))continue;const value=Math.max(128,mask.candidate[i]);if(value>data[i]){data[i]=value;changed=true;}}
  // v210: chạm vào người mà AI đã phủ được phần lớn thì lấy trọn người (chân sau bụi hoa, tà áo); chạm vào mũ hay túi thì chỉ lấy món đó.
  for(const m of targets){const gear=m.gear?.length===m.data.length?{...m,data:m.gear}:null;let whole=0,got=0;for(let y=0;y<mask.height;y+=2)for(let x=0;x<mask.width;x+=2)if(at(m,(x+.5)/mask.width,(y+.5)/mask.height)>=.5){whole++;if(data[y*mask.width+x]>=102)got++;}if(!whole||got<whole*.35)continue;
   for(let y=0;y<mask.height;y++)for(let x=0;x<mask.width;x++){const i=y*mask.width+x,u=(x+.5)/mask.width,v=(y+.5)/mask.height;if(data[i]>=128||mask.exclusions?.[i]>=128||(gear&&at(gear,u,v)>=.5?false:mask.candidate[i]<13&&!m.detected||at(m,u,v)<.5)||others.some(o=>at(o,u,v)>=.2))continue;data[i]=255;changed=true;}}
  return changed?{...mask,id,data}:mask;
 }
 // The interactive mask is tight: a small visible rim removes hair/cloth
 // leftovers that would otherwise be fed back into the reconstruction model.
 // Apply once to a fresh AI pick; manual erase strokes and person guards follow.
 function fringe(mask,id,share=.036){
  if(!valid(mask))return mask;const W=mask.width,H=mask.height,N=W*H,base=Uint8Array.from(mask.data,v=>v>=102?1:0);let l=W,r=0,t=H,b=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(base[y*W+x]){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}if(l>r)return mask;
  const radius=Math.max(2,Math.min(16,Math.round(Math.max(r-l+1,b-t+1)*share))),horizontal=new Uint8Array(N),data=new Uint8Array(N);let count=0;
  for(let y=0;y<H;y++){let sum=0;for(let x=0;x<=radius&&x<W;x++)sum+=base[y*W+x];for(let x=0;x<W;x++){horizontal[y*W+x]=sum?1:0;if(x-radius>=0)sum-=base[y*W+x-radius];if(x+radius+1<W)sum+=base[y*W+x+radius+1];}}
  for(let x=0;x<W;x++){let sum=0;for(let y=0;y<=radius&&y<H;y++)sum+=horizontal[y*W+x];for(let y=0;y<H;y++){const i=y*W+x;if(sum){data[i]=255;count++;}if(y-radius>=0)sum-=horizontal[(y-radius)*W+x];if(y+radius+1<H)sum+=horizontal[(y+radius+1)*W+x];}}
  if(count>N*.7)return mask;
  // v210: a small gap fully inside the person (dark scarf, fold, shadow under a hand) is the person too: left in, it would be
  // taken for background and copied around. A gap the user erased on purpose stays.
  const seen=new Uint8Array(N),stack=new Int32Array(N),largest=Math.max(12,count*.05);
  for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){const first=y*W+x;if(data[first]||seen[first])continue;let n=1,read=0,open=false;stack[0]=first;seen[first]=1;
   while(read<n){const i=stack[read++],X=i%W,Y=(i-X)/W;if(!X||!Y||X===W-1||Y===H-1||mask.exclusions?.[i]>=128)open=true;for(const j of [X?i-1:-1,X<W-1?i+1:-1,Y?i-W:-1,Y<H-1?i+W:-1])if(j>=0&&!seen[j]&&!data[j]){seen[j]=1;stack[n++]=j;}}
   if(!open&&n<=largest)for(let k=0;k<n;k++)data[stack[k]]=255;}
  return{...mask,id,data,cleanupRim:radius};
 }
 function hasSelection(state,paint){return valid(state.aiSelection)||paint.hasPaint(state.strokes);}
 const cache=[];
 function raster(state,W,H,paint){
  const keys=[state.aiSelection,state.strokes,state.protectedMasks,state.autoMasks,state.protectStrokes],found=cache.find(c=>c.width===W&&c.height===H&&keys.every((v,i)=>v===c.keys[i]));if(found)return found;
  if(!Number.isInteger(W)||!Number.isInteger(H)||W<1||H<1||W*H>1048576)throw Error('Vùng chọn quá lớn.');
  const mask=new Float32Array(W*H),protect=new Float32Array(W*H),ai=state.aiSelection,masks=[...(state.protectedMasks||[]),...(state.autoMasks||[])].filter(valid);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,u=(x+.5)/W,v=(y+.5)/H;if(valid(ai))mask[i]=at(ai,u,v)>=.4?1:0;for(const m of masks)if(at(m,u,v)>=.15){protect[i]=1;break;}}
  for(const s of state.strokes||[])paint.stamp(s,mask,W,H);
  for(const s of state.protectStrokes||[])paint.stamp(s,protect,W,H);
  // Keep a narrow conservative rim for hair, fingers and uncertain boundaries.
  if(masks.length){const copy=protect.slice(),r=Math.max(1,Math.round(Math.max(W,H)/480));for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(copy[y*W+x])for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H)protect[(y+dy)*W+x+dx]=1;}
  for(let i=0;i<mask.length;i++)if(protect[i]>.05)mask[i]=0;
  const result={mask,protect,width:W,height:H,keys};if(cache.length>=3)cache.shift();cache.push(result);return result;
 }
 function otherPeople(people,selection,W,H,points=null){
  const target=points?.length?owners((people||[]).filter(valid),points):null;if(target)return(people||[]).filter(m=>valid(m)&&!target.has(m)).map(sealGuard);
  return(people||[]).filter(valid).filter(m=>{let total=0,covered=0;for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){const i=y*m.width+x;if(m.data[i]<128)continue;total++;const xx=Math.min(W-1,Math.floor((x+.5)*W/m.width)),yy=Math.min(H-1,Math.floor((y+.5)*H/m.height));if(selection[yy*W+xx]>.5)covered++;}return total>8&&covered/total<.65;}).map(sealGuard);
 }
 function sealGuard(m){
  const W=m.width,H=m.height,N=W*H,seen=new Uint8Array(N),queue=new Int32Array(N);let read=0,write=0;
  const add=i=>{if(!seen[i]&&m.data[i]<39){seen[i]=1;queue[write++]=i;}};
  for(let x=0;x<W;x++){add(x);add((H-1)*W+x);}for(let y=0;y<H;y++){add(y*W);add(y*W+W-1);}
  while(read<write){const i=queue[read++],x=i%W,y=Math.floor(i/W);if(x)add(i-1);if(x<W-1)add(i+1);if(y)add(i-W);if(y<H-1)add(i+W);}
  let data=null;for(let i=0;i<N;i++)if(!seen[i]&&m.data[i]<39){if(!data)data=m.data.slice();data[i]=255;}return data?{...m,data}:m;
 }
 function retainRepair(raster,prior,explicit){
  if(!prior)return raster;const mask=raster.mask.slice(),protect=raster.protect.slice();
  for(let i=0;i<mask.length;i++)if(prior[i]){const keep=explicit?.[i]>.05;mask[i]=keep?0:1;protect[i]=keep?1:0;}
  return{...raster,mask,protect};
 }
 function withRepairProtection(state,W,H,paint,repairs){
  const r=raster(state,W,H,paint);if(!repairs||!state.autoMasks?.length)return r;const explicit=raster({...state,autoMasks:[]},W,H,paint),mask=r.mask.slice(),protect=r.protect.slice();for(let i=0;i<mask.length;i++)if(repairs[i]){mask[i]=explicit.mask[i];protect[i]=explicit.protect[i];}return{...r,mask,protect};
 }
 // v146: "AI tìm người" — AI khoanh từng người và đánh số; người dùng chạm chọn người cần xóa thay vì tự khoanh vùng.
 // listPeople: mỗi người một mục (khung bao, điểm neo nằm trong người, chỗ đặt số), xếp trái → phải, bỏ mảnh quá nhỏ.
 function listPeople(people,{minArea=.0012}={}){
  const out=[];
  for(const m of (people||[]).filter(valid)){
   const W=m.width,H=m.height;let n=0,sx=0,sy=0,l=W,t=H,r=-1,b=-1;
   for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(m.data[y*W+x]>=128){n++;sx+=x;sy+=y;if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;}
   if(n<Math.max(24,W*H*minArea))continue;
   // Điểm neo: điểm thuộc người gần trọng tâm nhất (người cong/ngồi có trọng tâm rơi ra ngoài).
   const cx=sx/n,cy=sy/n;let ax=Math.round(cx),ay=Math.round(cy);
   if(m.data[Math.min(H-1,ay)*W+Math.min(W-1,ax)]<128){let bd=Infinity;for(let y=t;y<=b;y++)for(let x=l;x<=r;x++)if(m.data[y*W+x]>=128){const d=(x-cx)**2+(y-cy)**2;if(d<bd){bd=d;ax=x;ay=y;}}}
   // Chỗ đặt số: giữa phần trên cùng của người (thường là đầu).
   const band=t+Math.max(1,Math.round((b-t+1)*.08));let bx=0,bn=0;for(let y=t;y<=Math.min(b,band);y++)for(let x=l;x<=r;x++)if(m.data[y*W+x]>=128){bx+=x;bn++;}
   out.push({id:m.id,mask:m,area:n/(W*H),box:{x:l/W,y:t/H,width:(r-l+1)/W,height:(b-t+1)/H},anchor:{x:(ax+.5)/W,y:(ay+.5)/H},badge:{x:((bn?bx/bn:cx)+.5)/W,y:t/H}});
  }
  return out.sort((p,q)=>p.box.x+p.box.width/2-(q.box.x+q.box.width/2)).map((p,i)=>({...p,index:i}));
 }
 // Người tại điểm chạm: người phủ điểm đó (người nhỏ hơn thắng khi chồng nhau), hoặc người gần nhất trong bán kính nhỏ.
 function personAt(list,x,y,radius=.015){
  let hit=null;for(const p of list||[])if(at(p.mask,x,y)>=.5&&(!hit||p.area<hit.area))hit=p;if(hit)return hit;
  let best=null,score=0;for(const p of list||[])for(const [dx,dy]of [[-1,0],[1,0],[0,-1],[0,1],[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]]){const v=at(p.mask,x+dx*radius,y+dy*radius);if(v>score&&v>=.5){score=v;best=p;}}return best;
 }
 // Các người đang được chọn: điểm neo của họ nằm trong vùng xóa hiện tại.
 // v210: vùng chọn nhớ đúng người đã bấm; hai người đứng sát nhau không còn bị tính lẫn.
 function chosenPeople(list,selection){if(!valid(selection))return[];if(selection.people)return(list||[]).filter(p=>selection.people.includes(p.id)).map(p=>p.id);return(list||[]).filter(p=>at(selection,p.anchor.x,p.anchor.y)>=.4).map(p=>p.id);}
 // Gộp những người được chọn thành một vùng xóa AI (cùng dạng với vùng chạm AI), điểm neo là từng người.
 // v238: people chosen together, each with a rim of their own size: a rim as wide as the whole group would shave the lamp post or
 // the railing beside them.
 function chooseRimmed(list,ids,id,share=.028){
  const all=choosePeople(list,ids,id);if(!all||all.people.length<2)return all&&fringe(all,id,share);
  let data=all.data.slice(),rim=0;for(const one of all.people){const own=fringe(choosePeople(list,[one],id),id,share);rim=Math.max(rim,own.cleanupRim||0);if(own.width===all.width&&own.height===all.height)for(let i=0;i<data.length;i++)if(own.data[i]>data[i])data[i]=own.data[i];}
  return{...all,data,cleanupRim:rim};
 }
 function choosePeople(list,ids,id){
  const chosen=(list||[]).filter(p=>(ids||[]).includes(p.id)&&valid(p.mask));if(!chosen.length)return null;
  const base=chosen[0].mask,W=base.width,H=base.height,data=new Uint8Array(W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,u=(x+.5)/W,v=(y+.5)/H;let value=0;for(const p of chosen){const a=p.mask.width===W&&p.mask.height===H?p.mask.data[i]:Math.round(at(p.mask,u,v)*255);if(a>value)value=a;if(value<255&&p.mask.gear?.length===p.mask.data.length&&at({...p.mask,data:p.mask.gear},u,v)>=.5)value=255;}data[i]=value;}
  // v210: khe hẹp giữa hai người cùng bị xóa (bó hoa, tay nắm tay) cũng được xóa, không để đồ lơ lửng.
  if(chosen.length>1){const tall=Math.max(...chosen.map(p=>p.box.height*H)),gap=Math.max(3,Math.round(tall*.16));for(let y=0;y<H;y++){let last=-1,who=-1;for(let x=0;x<W;x++){const i=y*W+x;if(data[i]<128)continue;const u=(x+.5)/W,v=(y+.5)/H,k=chosen.findIndex(p=>at(p.mask,u,v)>=.5);if(k<0)continue;if(last>=0&&who!==k&&x-last>1&&x-last<=gap)for(let q=last+1;q<x;q++)if(!(list||[]).some(p=>!chosen.includes(p)&&at(p.mask,(q+.5)/W,v)>=.35))data[y*W+q]=255;last=x;who=k;}}}
  const points=chosen.map(p=>({...p.anchor}));
  return{id,width:W,height:H,data,candidate:data.slice(),points,point:points.at(-1),people:chosen.map(p=>p.id)};
 }
 // v238: chạm là xóa. Who the photo is about, and who only walked through it: the largest figures stay, clearly smaller
 // ones behind them are offered for removal. One person alone is always the subject; in a far
 // view with nobody large everybody is offered, but never all at once.
 function splitCast(list){
  const all=(list||[]).filter(p=>valid(p.mask)),tall=all.reduce((n,p)=>Math.max(n,p.box.height),0),wide=all.reduce((n,p)=>Math.max(n,p.area),0);
  if(all.length<2)return{main:all.map(p=>p.id),back:[],alone:false};
  if(tall<.2&&wide<.02)return{main:[],back:all.map(p=>p.id),alone:true};
  // Someone much smaller who stands on the same line as a main figure is with them (a child, a seated friend), not behind them.
  const main=all.filter(p=>p.box.height>=tall*.7&&p.area>=wide*.25||p.area>=wide*.5),foot=p=>p.box.y+p.box.height;
  for(const p of all)if(!main.includes(p)&&p.box.height>=tall*.3&&p.area>=wide*.05&&main.some(q=>foot(q)>.985?foot(p)>.985&&p.box.height>=tall*.45:Math.abs(foot(q)-foot(p))<q.box.height*.1))main.push(p);return{main:main.map(p=>p.id),back:all.filter(p=>!main.includes(p)).map(p=>p.id),alone:false};
 }
 // People who touch each other in the picture (a rider behind a walker) go together: taking away one alone would ask the
 // model to invent the hidden half of the other. Returns lists of ids; `reach` is a share of the longer photo side.
 function clusters(list,ids,reach=.012){
  const items=(list||[]).filter(p=>(ids||[]).includes(p.id)&&valid(p.mask)),group=items.map((_,i)=>i),find=i=>group[i]===i?i:(group[i]=find(group[i]));
  const whole=(p,i)=>p.mask.data[i]>=128||p.mask.gear?.[i]>=128;
  for(let a=0;a<items.length;a++)for(let b=a+1;b<items.length;b++){
   if(find(a)===find(b))continue;const p=items[a],q=items[b],W=p.mask.width,H=p.mask.height;if(q.mask.width!==W||q.mask.height!==H)continue;const near=Math.max(1,Math.round(Math.max(W,H)*reach));let touch=false;
   for(let y=0;y<H&&!touch;y+=2)for(let x=0;x<W&&!touch;x++){if(!whole(p,y*W+x))continue;for(const [dx,dy]of [[0,0],[near,0],[-near,0],[0,near],[0,-near]]){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<W&&Y<H&&whole(q,Y*W+X)){touch=true;break;}}}
   if(touch)group[find(b)]=find(a);
  }
  const out=new Map();items.forEach((p,i)=>{const g=find(i);out.set(g,[...(out.get(g)||[]),p.id]);});return[...out.values()];
 }
 function signature(m){return valid(m)?m.id:null;}
 return{valid,at,anchors,owners,merge,subtract,completePerson,fringe,component,hasSelection,raster,otherPeople,retainRepair,withRepairProtection,signature,listPeople,personAt,chosenPeople,choosePeople,chooseRimmed,splitCast,clusters};
});
