/* On-device object selection and person instance masks; no photo upload. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayRemoveAI=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 function detectionStats(raw,point){
  const {width:W,height:H,data}=raw,N=W*H,x=Math.max(0,Math.min(W-1,Math.floor(point.x*W))),y=Math.max(0,Math.min(H-1,Math.floor(point.y*H)));let seed=y*W+x,nearest=Infinity;
  if(data[seed]<.45)for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){const xx=x+dx,yy=y+dy,d=dx*dx+dy*dy;if(xx>=0&&xx<W&&yy>=0&&yy<H&&data[yy*W+xx]>=.45&&d<nearest){seed=yy*W+xx;nearest=d;}}
  if(data[seed]<.45)return{area:0,confidence:data[seed]||0,left:x,top:y,right:x+1,bottom:y+1,touch:[false,false,false,false]};
  const seen=new Uint8Array(N),queue=new Int32Array(N);queue[0]=seed;seen[seed]=1;let read=0,write=1,left=W,top=H,right=0,bottom=0;
  while(read<write){const i=queue[read++],xx=i%W,yy=Math.floor(i/W);left=Math.min(left,xx);top=Math.min(top,yy);right=Math.max(right,xx+1);bottom=Math.max(bottom,yy+1);for(const j of [xx?i-1:-1,xx<W-1?i+1:-1,yy?i-W:-1,yy<H-1?i+W:-1])if(j>=0&&!seen[j]&&data[j]>=.4){seen[j]=1;queue[write++]=j;}}
  return{area:write,confidence:data[seed],left,top,right,bottom,touch:[left===0,top===0,right===W,bottom===H]};
 }
 function detectionPlan(raw,point,W,H,attempt=0){
  const s=detectionStats(raw,point),fallback=s.area<8||s.area>raw.width*raw.height*.8,ratio=1.7+attempt*.8,width=Math.min(W,Math.max(96,Math.ceil(fallback?W*(.5+attempt*.3):(s.right-s.left)*W/raw.width*ratio))),height=Math.min(H,Math.max(96,Math.ceil(fallback?H*(.5+attempt*.3):(s.bottom-s.top)*H/raw.height*ratio)));
  if(width*height>W*H*.92)return null;const cx=fallback?point.x*W:(s.left+s.right)/2*W/raw.width,cy=fallback?point.y*H:(s.top+s.bottom)/2*H/raw.height,x=Math.max(0,Math.min(W-width,Math.round(cx-width/2))),y=Math.max(0,Math.min(H-height,Math.round(cy-height/2)));return{x,y,width,height,sourceWidth:W,sourceHeight:H,point:{x:(point.x*W-x)/width,y:(point.y*H-y)/height}};
 }
 function refinedDetection(raw,close,plan){
  const s=detectionStats(close,plan.point),touch=s.touch;if(s.area<8||s.area>close.width*close.height*.85||touch[0]&&plan.x>0||touch[1]&&plan.y>0||touch[2]&&plan.x+plan.width<plan.sourceWidth||touch[3]&&plan.y+plan.height<plan.sourceHeight)return null;
  // A tighter crop can reinterpret a whole chair as only its tapped leg.
  // Compare connected areas in native coordinates before replacing a confident
  // bounded object; different model/crop resolutions are not comparable counts.
  const base=detectionStats(raw,{x:(plan.x+plan.point.x*plan.width)/plan.sourceWidth,y:(plan.y+plan.point.y*plan.height)/plan.sourceHeight}),baseArea=base.area*plan.sourceWidth*plan.sourceHeight/(raw.width*raw.height),closeArea=s.area*plan.width*plan.height/(close.width*close.height);
  if(base.area>=8&&base.confidence>=.65&&base.area<raw.width*raw.height*.6&&!base.touch.some(Boolean)&&closeArea<baseArea*.35)return null;
  const data=raw.data.slice(),W=raw.width,H=raw.height;for(let y=Math.floor(plan.y/plan.sourceHeight*H);y<Math.min(H,Math.ceil((plan.y+plan.height)/plan.sourceHeight*H));y++)for(let x=Math.floor(plan.x/plan.sourceWidth*W);x<Math.min(W,Math.ceil((plan.x+plan.width)/plan.sourceWidth*W));x++){const px=Math.max(0,Math.min(close.width-1,((x+.5)*plan.sourceWidth/W-plan.x)/plan.width*close.width-.5)),py=Math.max(0,Math.min(close.height-1,((y+.5)*plan.sourceHeight/H-plan.y)/plan.height*close.height-.5)),x0=Math.floor(px),y0=Math.floor(py),x1=Math.min(close.width-1,x0+1),y1=Math.min(close.height-1,y0+1),u=px-x0,v=py-y0;data[y*W+x]=(close.data[y0*close.width+x0]*(1-u)+close.data[y0*close.width+x1]*u)*(1-v)+(close.data[y1*close.width+x0]*(1-u)+close.data[y1*close.width+x1]*u)*v;}
  return{...raw,data,refined:true,region:{x:plan.x/plan.sourceWidth,y:plan.y/plan.sourceHeight,width:plan.width/plan.sourceWidth,height:plan.height/plan.sourceHeight}};
 }
 // Deliberately self-contained: identical code runs in a Worker and in tests.
 async function infer(image,kind,point,assets,report=()=>{},loadModule=url=>import(url),read=url=>fetch(url)){
  const vision=await loadModule(assets.root+'/vision_bundle.mjs'),files=await vision.FilesetResolver.forVisionTasks(assets.root+'/wasm');
  report('Đang chuẩn bị nhận diện '+(kind==='object'?'vật được chạm':'người cần giữ')+'…');
  const open=async()=>{const response=await read(kind==='object'?assets.object:assets.pose);if(!response.ok)throw Error('Chưa tải được mô hình nhận diện.');return new Uint8Array(await response.arrayBuffer());};let task;
  try{
   if(kind==='object'){
    task=await vision.InteractiveSegmenter.createFromOptions(files,{baseOptions:{modelAssetBuffer:await open(),delegate:'CPU'},outputConfidenceMasks:true,outputCategoryMask:false});
    const detect=(input,at)=>{let output;task.segment(input,{keypoint:at},result=>{const masks=result.confidenceMasks,mask=masks?.length===1?masks[0]:masks?.[1];if(!mask)throw Error('AI chưa trả được vùng vật.');output={width:mask.width,height:mask.height,data:new Float32Array(mask.getAsFloat32Array())};});if(!output)throw Error('AI chưa nhận diện được vật.');return output;};
    if(Array.isArray(point))return point.map(at=>({...detect(image,at),point:{x:at.x,y:at.y}}));
    const base=detect(image,point),makeCrop=typeof OffscreenCanvas!=='undefined'?(W,H)=>new OffscreenCanvas(W,H):typeof document!=='undefined'?(W,H)=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c;}:null;
    if(assets.refine===false||!makeCrop||!image.width||!image.height)return base;
    for(let attempt=0;attempt<2;attempt++){const plan=detectionPlan(base,point,image.width,image.height,attempt);if(!plan)break;const crop=makeCrop(plan.width,plan.height);try{const c=crop.getContext('2d');if(!c)break;c.drawImage(image,plan.x,plan.y,plan.width,plan.height,0,0,plan.width,plan.height);report('Đang xem kỹ đường viền vật được chạm…');const close=detect(crop,plan.point),result=refinedDetection(base,close,plan);if(result)return result;}finally{crop.width=crop.height=0;}}
    return base;
   }
   // v210: bộ dò người (EfficientDet-Lite2) khoanh từng người trước: thấy cả khách quay lưng, người bị cắt đầu, người đứng sát nhau.
   // Mỗi khung được tách viền riêng; điểm nằm trong hai khung thuộc về người mà mô hình chạm vật nhận ra rõ hơn.
   const canvasOf=typeof OffscreenCanvas!=='undefined'?(w,h)=>new OffscreenCanvas(w,h):typeof document!=='undefined'?(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;}:null;
   async function detectPeople(){
    const W=image.width,H=image.height,part=(x,y,w,h)=>{const c=canvasOf(Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));c.getContext('2d').drawImage(image,x,y,w,h,0,0,c.width,c.height);return c;},load=async url=>{const r=await read(url);if(!r.ok)throw Error('Chưa tải được mô hình nhận diện.');return new Uint8Array(await r.arrayBuffer());};
    // v210: đồ đi kèm người (xe đang chạy, túi, ô…) được nhớ riêng ở `gear` để xóa cùng người, không đứng lại một mình.
    const ride=['bicycle','motorcycle','skateboard','surfboard','snowboard','skis','horse'],carry=['umbrella','handbag','backpack','suitcase','tie','cell phone','book','cup','bottle','sports ball','teddy bear','tennis racket','baseball bat'],things=[];
    report('Đang tìm mọi người trong ảnh…');task=await vision.ObjectDetector.createFromOptions(files,{baseOptions:{modelAssetBuffer:await load(assets.detector),delegate:'CPU'},runningMode:'IMAGE',scoreThreshold:assets.wide?.24:.35,maxResults:40,categoryAllowlist:['person',...ride,...carry]});
    const boxes=[],faint=[],over=(a,b)=>{const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);return w>0&&h>0?w*h:0;};
    try{
     // v238: `wide` (chạm là xóa) also looks closer along the sides, where riders and passers-by are small.
     for(const [u,v,s]of [[0,0,1],[0,0,.6],[.4,0,.6],[0,.4,.6],[.4,.4,.6],...(assets.wide?[[0,.2,.45],[.275,.2,.45],[.55,.2,.45],[0,.45,.45],[.275,.45,.45],[.55,.45,.45]]:[])]){
      const x=u*W,y=v*H,w=s*W,h=s*H,c=s===1?null:part(x,y,w,h);let got;try{got=task.detect(c||image).detections||[];}finally{if(c)c.width=c.height=0;}
      for(const d of got){const q=d.boundingBox,score=d.categories?.[0]?.score||0;if(!q)continue;const unsure=s<1?score<.42:score<.35,rider=assets.wide&&score>=(ride.includes(d.categories?.[0]?.categoryName)?.36:.24)&&['person',...ride].includes(d.categories?.[0]?.categoryName);if(unsure&&!rider)continue;const b={x:Math.max(0,x+q.originX),y:Math.max(0,y+q.originY),w:q.width,h:q.height,score};b.w=Math.min(W-b.x,b.w);b.h=Math.min(H-b.y,b.h);if(b.w<6||b.h<6)continue;const name=d.categories?.[0]?.categoryName||'person';
       // a close-up look adds what the whole photo did not show and may correct a box, but never one cut by its own edge
       if(s<1&&(u>0&&q.originX<3||v>0&&q.originY<3||u===0&&q.originX+q.width>w-3||v===0&&q.originY+q.height>h-3))continue;
       if(unsure&&name==='person'){if(b.h>=10)faint.push(b);continue;}
       const list=name==='person'?boxes:things,same=list.find(k=>{const o=over(k,b);return o>.5*(k.w*k.h+b.w*b.h-o);});if(same){if(name==='person'){const l=Math.min(same.x,b.x),t=Math.min(same.y,b.y);Object.assign(same,{x:l,y:t,w:Math.max(same.x+same.w,b.x+b.w)-l,h:Math.max(same.y+same.h,b.y+b.h)-t,score:Math.max(same.score,b.score)});}else if(b.score>same.score+.03)Object.assign(same,b,{name});continue;}
       if(name!=='person'){if(!things.some(k=>over(k,b)>.6*Math.min(k.w*k.h,b.w*b.h))&&(s===1||score>=(rider?.36:.5)))things.push({...b,name});continue;}if(b.h<10)continue;
       if(s<1&&boxes.some(k=>{const o=over(k,b);return o>.35*(k.w*k.h+b.w*b.h-o)||o>.6*Math.min(k.w*k.h,b.w*b.h);}))continue;
       boxes.push(b);}
     }
    }finally{task.close();task=null;}
    // v238: a rider half hidden by a passer-by scores low; sitting on a bike the detector does see settles it.
    for(const b of faint.sort((a,z)=>z.score-a.score)){const bike=things.find(t=>ride.includes(t.name)&&over(t,b)>.12*Math.min(b.w*b.h,t.w*t.h)&&b.y<t.y+t.h*.35&&b.y+b.h>t.y+t.h*.3&&b.h<t.h*2.6&&b.w<t.w*1.8);if(!bike||boxes.some(k=>{const o=over(k,b);return o>.35*(k.w*k.h+b.w*b.h-o)||o>.7*Math.min(k.w*k.h,b.w*b.h);}))continue;boxes.push(b);}
    if(!boxes.length)return[];boxes.sort((a,b)=>b.score*Math.sqrt(b.w*b.h)-a.score*Math.sqrt(a.w*a.h));boxes.length=Math.min(boxes.length,14);
    const grow=(b,k)=>{const x=Math.max(0,Math.floor(b.x-b.w*k-4)),y=Math.max(0,Math.floor(b.y-b.h*k-4));return{x,y,w:Math.min(W,Math.ceil(b.x+b.w*(1+k)+4))-x,h:Math.min(H,Math.ceil(b.y+b.h*(1+k)+4))-y};},sample=(m,b,x,y)=>m.data[Math.min(m.height-1,Math.floor((y-b.y+.5)/b.h*m.height))*m.width+Math.min(m.width-1,Math.floor((x-b.x+.5)/b.w*m.width))];
    report('Đang tách viền từng người…');task=await vision.ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetBuffer:await load(assets.segment||assets.root+'/selfie_multiclass_256x256.tflite'),delegate:'CPU'},runningMode:'IMAGE',outputCategoryMask:true,outputConfidenceMasks:false});
    const out=[];
    try{for(const b of boxes){const g=grow(b,.1),c=part(g.x,g.y,g.w,g.h),data=new Uint8Array(W*H);let n=0,inside=0;try{const seg=task.segment(c);try{const m=seg.categoryMask,cls={width:m.width,height:m.height,data:m.getAsUint8Array()};for(let y=g.y;y<g.y+g.h;y++)for(let x=g.x;x<g.x+g.w;x++)if(sample(cls,g,x,y)>0){data[y*W+x]=255;n++;if(x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h)inside++;}}finally{seg.close?.();}}finally{c.width=c.height=0;}out.push({box:b,data,n,share:inside/(b.w*b.h)});}}finally{task.close();task=null;}
    const pairs=[];for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++)if(over(out[i].box,out[j].box)>4)pairs.push([i,j]);
    {
     task=await vision.InteractiveSegmenter.createFromOptions(files,{baseOptions:{modelAssetBuffer:await load(assets.object),delegate:'CPU'},outputConfidenceMasks:true,outputCategoryMask:false});
     const touch=(g,X,Y)=>{const c=part(g.x,g.y,g.w,g.h);let r=null;try{task.segment(c,{keypoint:{x:(X-g.x)/g.w,y:(Y-g.y)/g.h}},v=>{const ms=v.confidenceMasks,m=ms?.length===1?ms[0]:ms?.[1];if(m)r={width:m.width,height:m.height,data:new Float32Array(m.getAsFloat32Array())};});}finally{c.width=c.height=0;}return r;};
     try{
      // Two models check each other. Touching the person confirms what the portrait model saw: a wall or a bag it took for
      // clothes goes, hair and hems it missed come in. People it hardly knows (from behind, legs only, in the dark) rest on the touch.
      for(const p of out){
       const b=p.box,g=grow(b,.15),weak=p.share<.42;let X=b.x+b.w/2,Y=b.y+b.h*.45;
       if(p.n){let best=Infinity;const step=Math.max(1,Math.round(Math.min(b.w,b.h)/30));for(let y=Math.ceil(b.y);y<b.y+b.h;y+=step)for(let x=Math.ceil(b.x);x<b.x+b.w;x+=step)if(p.data[y*W+x]&&p.data[Math.min(H-1,y+step)*W+x]&&p.data[y*W+Math.min(W-1,x+step)]&&p.data[Math.max(0,y-step)*W+x]&&p.data[y*W+Math.max(0,x-step)]){const d=((x-b.x)/b.w-.5)**2+((y-b.y)/b.h-.42)**2;if(d<best){best=d;X=x;Y=y;}}}
       const m=touch(g,X,Y);if(!m)continue;const x0=Math.max(g.x,Math.floor(b.x-3)),x1=Math.min(g.x+g.w,b.x+b.w+3),y0=Math.max(g.y,Math.floor(b.y-3)),y1=Math.min(g.y+g.h,b.y+b.h+3);let seen=0,both=0,t=0;
       for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const v=sample(m,g,x,y)>.5,k=p.data[y*W+x]>0;if(v)t++;if(k)seen++;if(v&&k)both++;}
       const wide=t/((x1-x0)*(y1-y0));if(t<24||wide>.93||!(weak?both>=.3*seen:both>=.55*seen))continue;
       let n=0,inside=0;for(let y=g.y;y<g.y+g.h;y++)for(let x=g.x;x<g.x+g.w;x++){const k=y*W+x,v=sample(m,g,x,y),within=x>=x0&&x<x1&&y>=y0&&y<y1;if(p.data[k]&&v<.08&&!weak)p.data[k]=0;else if(!p.data[k]&&within&&v>.6)p.data[k]=255;if(p.data[k]){n++;if(within)inside++;}}
       p.n=n;p.share=inside/(b.w*b.h);
      }
      // Still mostly unknown: touch the upper and the lower part of the box as well (shirt, trousers); each fills only rows where nothing of the person is known yet.
      for(const p of out)if(p.share<.42){const b=p.box,g=grow(b,.35);for(const at of [.2,.75]){const m=touch(g,b.x+b.w/2,b.y+b.h*at);if(!m)continue;let t=0,all=0;for(let y=g.y;y<g.y+g.h;y++)for(let x=g.x;x<g.x+g.w;x++)if(sample(m,g,x,y)>.5){all++;if(x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)t++;}if(t<.72*all||t>.9*b.w*b.h||t<.04*b.w*b.h)continue;let beside=0,rows=0;for(let y=Math.ceil(b.y);y<Math.min(H,b.y+b.h);y++){let known=0,hit=0;for(let x=Math.ceil(b.x);x<b.x+b.w;x++){if(p.data[y*W+x]===255)known++;if(sample(m,g,x,y)>.5)hit++;}if(!hit)continue;rows++;if(known>b.w*.14)beside++;}if(beside>rows*.4)continue;for(let y=Math.ceil(b.y);y<Math.min(H,b.y+b.h);y++){let known=0;for(let x=Math.ceil(b.x);x<b.x+b.w;x++)if(p.data[y*W+x]===255)known++;if(known>b.w*.14)continue;for(let x=Math.ceil(b.x);x<b.x+b.w;x++){const k=y*W+x;if(k<W*H&&!p.data[k]&&sample(m,g,x,y)>.5){p.data[k]=255;p.n++;p.share+=1/(b.w*b.h);}}}}}
      // Legs of a standing person behind flowers or a fence: the box reaches lower than the mask. Touch there, and keep only what stays under this person.
      for(const p of out){
       const b=p.box;if(p.share<.2||b.h<b.w*1.6)continue;let low=-1,l=W,r=-1;for(let y=Math.min(H-1,Math.ceil(b.y+b.h)-1);y>=b.y&&low<0;y--){let c=0;for(let x=Math.ceil(b.x);x<b.x+b.w;x++)if(p.data[y*W+x])c++;if(c>b.w*.18)low=y;}
       if(low<0||b.y+b.h-low<b.h*.07)continue;for(let y=Math.max(0,Math.floor(low-b.h*.06));y<=low;y++)for(let x=Math.ceil(b.x);x<b.x+b.w;x++)if(p.data[y*W+x]){if(x<l)l=x;if(x>r)r=x;}
       const g=grow(b,.35),wide=(r-l)*.12;for(const [u,v]of [[.5,.35],[.3,.4],[.7,.4]]){const X=l+(r-l)*u,Y=low+(b.y+b.h-low)*v,m=touch(g,X,Y);if(!m||sample(m,g,X,Y)<.5)continue;let all=0,t=0;for(let y=g.y;y<g.y+g.h;y++)for(let x=g.x;x<g.x+g.w;x++)if(sample(m,g,x,y)>.5){all++;if(x>=l-wide&&x<=r+wide&&y<b.y+b.h*1.06)t++;}if(all<24||t<.8*all)continue;
        for(let y=Math.max(g.y,Math.floor(low-b.h*.06));y<Math.min(g.y+g.h,b.y+b.h*1.06);y++)for(let x=Math.max(g.x,Math.floor(l-wide));x<=Math.min(g.x+g.w-1,r+wide);x++){const k=y*W+x;if(!p.data[k]&&sample(m,g,x,y)>.5){p.data[k]=255;p.n++;p.share+=1/(b.w*b.h);}}}
      }
      // v238: a passer-by that will go completely must not leave a shirt or a shoulder behind. Rows of the box where nothing of the
      // person is known are touched; where the touch runs off into the background, the middle of the box is taken instead.
      // Only figures clearly smaller than the largest one: the people the photo is about keep their exact outline.
      if(assets.wide){const tall=out.reduce((n,p)=>Math.max(n,p.box.h),0);for(const p of out){
       const b=p.box;if(b.h>=tall*.62||b.h<16)continue;const X0=Math.max(0,Math.floor(b.x-b.w*.04)),X1=Math.min(W,Math.ceil(b.x+b.w*1.04)),Y0=Math.max(0,Math.floor(b.y-b.h*.03)),Y1=Math.min(H,Math.ceil(b.y+b.h*1.04));
       for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(p.data[y*W+x]&&(x<X0||x>=X1||y<Y0||y>=Y1))p.data[y*W+x]=0;
       const top=Math.ceil(b.y),end=Math.min(H,Math.floor(b.y+b.h)),empty=y=>{let n=0;for(let x=X0;x<X1;x++)if(p.data[y*W+x])n++;return n<b.w*.26;};
       for(let y=top;y<end;y++){if(!empty(y))continue;let z=y;while(z<end&&empty(z))z++;const h=z-y;if(h<b.h*.14){y=z;continue;}
        const g=grow(b,.3),m=touch(g,b.x+b.w/2,y+h/2);let all=0,t=0;if(m)for(let v=g.y;v<g.y+g.h;v++)for(let u=g.x;u<g.x+g.w;u++)if(sample(m,g,u,v)>.5){all++;if(u>=X0&&u<X1&&v>=Y0&&v<Y1)t++;}
        const good=m&&t>=.62*all&&t>.06*b.w*b.h&&sample(m,g,b.x+b.w/2,y+h/2)>.5;let filled=0;
        if(good)for(let v=y;v<z;v++)for(let u=X0;u<X1;u++)if(!p.data[v*W+u]&&sample(m,g,u,v)>.4){p.data[v*W+u]=255;filled++;}
        // the head is narrower than the shoulders
        if(filled<h*b.w*.3)for(let v=y;v<z;v++){const head=b.y>H*.01&&v<b.y+b.h*.16,half=b.w*(head?.24:.4);for(let u=Math.max(X0,Math.ceil(b.x+b.w/2-half));u<Math.min(X1,b.x+b.w/2+half);u++)p.data[v*W+u]=255;}
        y=z;}
      }}
      for(const [i,j]of pairs){const a=out[i],b=out[j],x0=Math.min(a.box.x,b.box.x),y0=Math.min(a.box.y,b.box.y),g=grow({x:x0,y:y0,w:Math.max(a.box.x+a.box.w,b.box.x+b.box.w)-x0,h:Math.max(a.box.y+a.box.h,b.box.y+b.box.h)-y0},.12);
       const own=(p,q)=>{let best=-1,score=-1;const bx=p.box,step=Math.max(1,Math.round(Math.min(bx.w,bx.h)/40));for(let y=Math.ceil(bx.y);y<bx.y+bx.h;y+=step)for(let x=Math.ceil(bx.x);x<bx.x+bx.w;x+=step){const k=y*W+x;if(!p.data[k])continue;const dx=Math.max(q.box.x-x,0,x-q.box.x-q.box.w),dy=Math.max(q.box.y-y,0,y-q.box.y-q.box.h),out=Math.min(1,Math.hypot(dx,dy)/(.2*bx.w+1)),mid=1-Math.abs((x-bx.x)/bx.w-.5)-.6*Math.abs((y-bx.y)/bx.h-.4);const s=out*1.5+mid;if(s>score){score=s;best=k;}}return best;};
       const ka=own(a,b),kb=own(b,a);if(ka<0||kb<0||ka===kb)continue;const ma=touch(g,ka%W,Math.floor(ka/W)),mb=touch(g,kb%W,Math.floor(kb/W));if(!ma||!mb)continue;
       for(let y=g.y;y<g.y+g.h;y++)for(let x=g.x;x<g.x+g.w;x++){const k=y*W+x;if(!a.data[k]||!b.data[k])continue;const ca=sample(ma,g,x,y),cb=sample(mb,g,x,y),ina=x>=a.box.x&&x<a.box.x+a.box.w&&y>=a.box.y&&y<a.box.y+a.box.h,inb=x>=b.box.x&&x<b.box.x+b.box.w&&y>=b.box.y&&y<b.box.y+b.box.h,da=Math.hypot(x-(ka%W),y-Math.floor(ka/W)),db=Math.hypot(x-(kb%W),y-Math.floor(kb/W)),va=ca+(ina?.35:0)+.25*db/(da+db+1),vb=cb+(inb?.35:0)+.25*da/(da+db+1);if(va>=vb)b.data[k]=0;else a.data[k]=0;}
      }
      for(const o of things){
       const riding=ride.includes(o.name);let owner=null,best=0;for(const p of out){const b=p.box,a=over(o,b);if(riding?a<.15*Math.min(o.w*o.h,b.w*b.h)||b.x+b.w/2<o.x||b.x+b.w/2>o.x+o.w||b.y>o.y+o.h*.25:a<.45*o.w*o.h||o.name!=='umbrella'&&o.w*o.h>.6*b.w*b.h)continue;if(a>best){best=a;owner=p;}}
       if(!owner)continue;const g=grow(o,.25),x0=Math.max(0,Math.floor(o.x-o.w*.05)),x1=Math.min(W,Math.ceil(o.x+o.w*1.05)),y0=Math.max(0,Math.floor(o.y-o.h*.05)),y1=Math.min(H,Math.ceil(o.y+o.h*1.05)),gear=owner.gear||(owner.gear=new Uint8Array(W*H));let found=0;
       for(const [u,v]of riding?[[.5,.6],[.2,.65],[.8,.65],[.5,.8],[.2,.3],[.8,.3],[.15,.1],[.85,.1]]:[[.5,.5],[.5,.7],[.3,.5],[.7,.5]]){
        const X=o.x+o.w*u,Y=o.y+o.h*v,k=Math.min(H-1,Math.floor(Y))*W+Math.min(W-1,Math.floor(X));if(gear[k]||owner.data[k])continue;const m=touch(g,X,Y);if(!m||sample(m,g,X,Y)<.5)continue;
        let all=0,t=0;for(let y=g.y;y<g.y+g.h;y++)for(let x=g.x;x<g.x+g.w;x++)if(sample(m,g,x,y)>.5&&!owner.data[y*W+x]){all++;if(x>=x0&&x<x1&&y>=y0&&y<y1)t++;}if(all<12||t<.75*all||t>.92*(x1-x0)*(y1-y0))continue;
        for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const q=y*W+x;if(!gear[q]&&sample(m,g,x,y)>.4&&!out.some(p=>p!==owner&&p.data[q])){gear[q]=255;found++;}}
       }
       if(!found&&!gear.some(Boolean))delete owner.gear;
      }
     }finally{task.close();task=null;}
    }
    const kept=out.filter(p=>p.share>.08);
    return kept.map((p,i)=>({id:'person-'+i,width:W,height:H,data:p.data,detected:p.box.score,...(p.gear?{gear:p.gear}:{})}));
   }
   let boxed=[];if(assets.detector&&vision.ObjectDetector&&canvasOf&&image.width>63&&image.height>63){try{boxed=await detectPeople();}catch(error){boxed=[];try{task?.close?.();}catch{}task=null;}}
   // Mặt nạ tư thế trên CPU làm sập WASM ở một số máy: tư thế chỉ cho mốc cơ thể, vùng người lấy từ mô hình
   // tách người nhiều lớp và chia mỗi điểm ảnh cho người có mốc gần nhất.
   let people=boxed;
   if(!boxed.length){
   task=await vision.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer:await open(),delegate:'CPU'},runningMode:'IMAGE',numPoses:6,outputSegmentationMasks:false,minPoseDetectionConfidence:.4,minPosePresenceConfidence:.4});
   const result=task.detect(image);let poses;try{poses=(result.landmarks||[]).map(points=>points.map(q=>({x:q.x,y:q.y})));}finally{result.close?.();task.close();task=null;}
   if(poses.length){
    report('Đang tách viền từng người…');const segResponse=await read(assets.segment||assets.root+'/selfie_multiclass_256x256.tflite');if(!segResponse.ok)throw Error('Chưa tải được mô hình tách người.');
    task=await vision.ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetBuffer:new Uint8Array(await segResponse.arrayBuffer()),delegate:'CPU'},runningMode:'IMAGE',outputCategoryMask:true,outputConfidenceMasks:false});let all,W,H,cropped=[];
    try{const seg=task.segment(image);try{const mask=seg.categoryMask,classes=mask.getAsUint8Array();W=mask.width;H=mask.height;all=new Uint8Array(classes.length);for(let i=0;i<classes.length;i++)all[i]=classes[i]>0?255:0;}finally{seg.close?.();}
     // v146: người nhỏ trong khung (đứng xa, ngược sáng) mô hình tách người 256 px trên cả ảnh thường không thấy:
     // tách lại trên khung cắt quanh từng tư thế, rồi gộp vào mặt nạ của đúng người đó.
     const IW=image.width||W,IH=image.height||H,makeCanvas=typeof OffscreenCanvas!=='undefined'?(w,h)=>new OffscreenCanvas(w,h):typeof document!=='undefined'?(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;}:null;
     if(makeCanvas)for(const pose of poses){const xs=pose.map(q=>q?.x).filter(Number.isFinite),ys=pose.map(q=>q?.y).filter(Number.isFinite);if(!xs.length){cropped.push(null);continue;}
      const l=Math.max(0,Math.min(...xs)),r=Math.min(1,Math.max(...xs)),t=Math.max(0,Math.min(...ys)),b=Math.min(1,Math.max(...ys)),w=Math.max(.02,r-l),h=Math.max(.02,b-t);
      const x0=Math.max(0,Math.floor((l-.3*w-.02)*IW)),x1=Math.min(IW,Math.ceil((r+.3*w+.02)*IW)),y0=Math.max(0,Math.floor((t-.25*h-.02)*IH)),y1=Math.min(IH,Math.ceil((b+.12*h+.02)*IH)),cw=x1-x0,ch=y1-y0;
      if(cw<16||ch<16||cw*ch>IW*IH*.55){cropped.push(null);continue;}
      const crop=makeCanvas(cw,ch);try{crop.getContext('2d').drawImage(image,x0,y0,cw,ch,0,0,cw,ch);const seg=task.segment(crop);try{const m=seg.categoryMask,cls=m.getAsUint8Array();cropped.push({x0,y0,cw,ch,mw:m.width,mh:m.height,cls:Uint8Array.from(cls)});}finally{seg.close?.();}}finally{crop.width=crop.height=0;}
     }}finally{task.close();task=null;}
    const splitPeople=(all,W,H,poses)=>{if(poses.length<2)return poses.map(()=>all);const s=Math.min(1,256/Math.max(W,H)),GW=Math.max(1,Math.round(W*s)),GH=Math.max(1,Math.round(H*s)),owner=new Uint8Array(GW*GH),aspect=W/H;for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){const u=(gx+.5)/GW,v=(gy+.5)/GH;let best=0,bd=Infinity;for(let k=0;k<poses.length;k++)for(const q of poses[k]){if(!Number.isFinite(q?.x)||!Number.isFinite(q?.y))continue;const dx=(u-q.x)*aspect,dy=v-q.y,d=dx*dx+dy*dy;if(d<bd){bd=d;best=k;}}owner[gy*GW+gx]=best;}const masks=poses.map(()=>new Uint8Array(all.length));for(let y=0;y<H;y++){const row=Math.min(GH-1,Math.floor(y*GH/H))*GW;for(let x=0;x<W;x++){const i=y*W+x;if(all[i])masks[owner[row+Math.min(GW-1,Math.floor(x*GW/W))]][i]=all[i];}}return masks;};
    people=splitPeople(all,W,H,poses).map((data,i)=>({width:W,height:H,data,id:'person-'+i}));
    if(cropped.some(Boolean)){const IW=image.width||W,IH=image.height||H,aspect=W/H,ownerOf=(u,v)=>{let best=0,bd=Infinity;for(let k=0;k<poses.length;k++)for(const q of poses[k]){if(!Number.isFinite(q?.x)||!Number.isFinite(q?.y))continue;const dx=(u-q.x)*aspect,dy=v-q.y,d=dx*dx+dy*dy;if(d<bd){bd=d;best=k;}}return best;};
     if(poses.length<2&&people[0])people[0]={...people[0],data:people[0].data.slice()};
     cropped.forEach((c,k)=>{if(!c||!people[k])return;const data=people[k].data,x0=Math.floor(c.x0*W/IW),x1=Math.ceil((c.x0+c.cw)*W/IW),y0=Math.floor(c.y0*H/IH),y1=Math.ceil((c.y0+c.ch)*H/IH);
      for(let y=Math.max(0,y0);y<Math.min(H,y1);y++)for(let x=Math.max(0,x0);x<Math.min(W,x1);x++){const cx=((x+.5)*IW/W-c.x0)/c.cw,cy=((y+.5)*IH/H-c.y0)/c.ch;if(cx<0||cy<0||cx>=1||cy>=1)continue;if(!c.cls[Math.min(c.mh-1,Math.floor(cy*c.mh))*c.mw+Math.min(c.mw-1,Math.floor(cx*c.mw))])continue;if(poses.length>1&&ownerOf((x+.5)/W,(y+.5)/H)!==k)continue;data[y*W+x]=255;}});}
   }
   }
   // Low-angle selfies can have clear faces but no detectable full-body pose.
   // Use each uncovered face as an independent interactive foreground seed.
   report('Đang kiểm tra khuôn mặt để giữ đúng từng người…');const faceResponse=await read(assets.face||assets.root+'/face_landmarker.task');if(!faceResponse.ok)throw Error('Chưa tải được nhận diện khuôn mặt.');
   task=await vision.FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer:new Uint8Array(await faceResponse.arrayBuffer()),delegate:'CPU'},runningMode:'IMAGE',numFaces:6,minFaceDetectionConfidence:.4,minFacePresenceConfidence:.4});let faces;
   try{faces=task.detect(image).faceLandmarks||[];}finally{task.close();task=null;}
   for(const [index,face]of faces.entries()){
    const seed=face[1];if(!seed||!Number.isFinite(seed.x)||!Number.isFinite(seed.y)||seed.x<0||seed.x>1||seed.y<0||seed.y>1)continue;
    if(people.some(m=>m.data[Math.min(m.height-1,Math.floor(seed.y*m.height))*m.width+Math.min(m.width-1,Math.floor(seed.x*m.width))]>=64))continue;
    const raw=await infer(image,'object',{x:seed.x,y:seed.y},{...assets,refine:false},report,loadModule,read),data=Uint8Array.from(raw.data,v=>Math.round(Math.max(0,Math.min(1,v))*255)),area=data.reduce((n,v)=>n+(v>=128),0);if(area<8||area>data.length*.92)throw Error('Chưa tách rõ từng người. Dùng AI chạm chủ thể để giữ trước.');people.push({id:'face-person-'+index,width:raw.width,height:raw.height,data});
   }
   return people;
  }finally{task?.close?.();}
 }
 let active=null,sequence=0;
 function friendly(error){const text=String(error?.message||error);return /WebGL|kGpuService|emscripten|GPU/i.test(text)?'Trình duyệt chưa chạy được đồ họa cho AI. Dùng bút giữ lại hoặc thử Chrome/Safari trên thiết bị.':/quá lâu|Đã dừng/.test(text)?text:/fetch|network|tải được/i.test(text)?'Chưa tải được mô hình AI. Kiểm tra kết nối rồi thử lại.':'AI chưa thấy rõ vùng này. Chạm vào giữa vật hoặc dùng bút tô.';}
 function cancel(){sequence++;if(active){active.worker?.terminate();active.reject?.(Error('Đã dừng nhận diện.'));active=null;}}
 function assetsOf(){const root=typeof BODY_AI_ASSETS!=='undefined'?BODY_AI_ASSETS.roots[0]:new URL('../vendor/mediapipe/',location.href).href.replace(/\/$/,'');return{root,object:typeof BODY_AI_ASSETS!=='undefined'&&BODY_AI_ASSETS.object||(/cdn.jsdelivr.net|unpkg.com/.test(root)?'https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite':root+'/magic_touch.tflite'),pose:typeof BODY_AI_ASSETS!=='undefined'?BODY_AI_ASSETS.pose:root+'/pose_landmarker_lite.task',face:typeof BODY_AI_ASSETS!=='undefined'?BODY_AI_ASSETS.face:root+'/face_landmarker.task',detector:/cdn.jsdelivr.net|unpkg.com/.test(root)?'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite2/int8/1/efficientdet_lite2.tflite':root+'/efficientdet_lite2_int8.tflite'};}
 const workerCode=()=>'const detectionStats='+detectionStats.toString()+';const detectionPlan='+detectionPlan.toString()+';const refinedDetection='+refinedDetection.toString()+';const infer='+infer.toString()+';self.onmessage=async({data:d})=>{try{const result=await infer(d.image,d.kind,d.point,d.assets,text=>postMessage({status:text}));postMessage({result});}catch(e){postMessage({error:String(e.message||e)});}finally{d.image.close?.();}};';
 async function run(image,kind,point,report=()=>{},more={}){
  cancel();const token=sequence,assets={...assetsOf(),...more};
  let timer,worker,url,bitmap;
  try{
   if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return await infer(image,kind,point,assets,report);
   url=URL.createObjectURL(new Blob([workerCode()],{type:'text/javascript'}));worker=new Worker(url);bitmap=await createImageBitmap(image);if(token!==sequence)throw Error('Đã dừng nhận diện.');
   return await new Promise((resolve,reject)=>{active={worker,reject};timer=setTimeout(()=>reject(Error('Nhận diện mất quá lâu. Thử lại hoặc dùng bút giữ lại.')),60000);worker.onmessage=({data:d})=>{if(d.status){report(d.status);return;}d.error?reject(Error(d.error)):resolve(d.result);};worker.onerror=()=>reject(Error('Trình duyệt chưa chạy được AI. Dùng bút giữ lại hoặc thử trình duyệt khác.'));worker.postMessage({image:bitmap,kind,point,assets},[bitmap]);bitmap=null;});
  }catch(error){
   // Some browsers expose Workers without an OffscreenCanvas WebGL context.
   if(worker&&token===sequence&&!/Đã dừng|quá lâu/.test(error.message)){worker.terminate();worker=null;report('Đang thử nhận diện tương thích…');try{return await infer(image,kind,point,assets,report);}catch(e){throw Error(friendly(e));}}
   throw Error(friendly(error));
  }finally{clearTimeout(timer);worker?.terminate();bitmap?.close();if(url)URL.revokeObjectURL(url);if(token===sequence)active=null;}
 }
 // v214: the figure at several points at once, for effects that only need to know what stands there (Blur). It has its own
 // short-lived worker, so it neither stops nor is stopped by a detection the remove tool is running.
 async function outlines(image,points,report=()=>{}){
  const assets={...assetsOf(),refine:false};if(!points?.length)return[];
  let worker,url,timer,bitmap;
  try{
   if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return await infer(image,'object',points,assets,report);
   try{
    url=URL.createObjectURL(new Blob([workerCode()],{type:'text/javascript'}));worker=new Worker(url);bitmap=await createImageBitmap(image);
    return await new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(Error('Nhận diện mất quá lâu.')),60000);worker.onmessage=({data:d})=>{if(d.status){report(d.status);return;}d.error?reject(Error(d.error)):resolve(d.result);};worker.onerror=()=>reject(Error('Trình duyệt chưa chạy được AI.'));worker.postMessage({image:bitmap,kind:'object',point:points,assets},[bitmap]);bitmap=null;});
   }catch(error){if(/quá lâu/.test(error.message))throw error;worker?.terminate();worker=null;return await infer(image,'object',points,assets,report);}
  }finally{clearTimeout(timer);worker?.terminate();bitmap?.close();if(url)URL.revokeObjectURL(url);}
 }
 return{infer,detectionStats,detectionPlan,refinedDetection,segment:(image,point,report)=>run(image,'object',point,report),people:(image,report,more)=>run(image,'people',null,report,more),outlines,cancel};
});
