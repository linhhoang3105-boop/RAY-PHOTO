/* Bound AI model lifetime. This adapter preserves the supplied film renderer. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.RayBeautyRuntime=api;api.init();}})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
async function engine(assets,loadLibrary=url=>import(url)){
  const limit=(promise,ms)=>new Promise((resolve,reject)=>{
    let expired=false;const timer=setTimeout(()=>{expired=true;reject(new Error("Tải AI quá lâu"));},ms);
    Promise.resolve(promise).then(v=>{clearTimeout(timer);if(expired){try{v?.close?.();}catch{}return;}resolve(v);},e=>{clearTimeout(timer);reject(e);});
  });
  let api,files;const libErrors=[];
  for(const root of assets.roots){
    try{
      api=await limit(loadLibrary(root+"/vision_bundle.mjs"),20000);
      files=await limit(api.FilesetResolver.forVisionTasks(root+"/wasm"),10000);
      break;
    }catch(e){api=null;libErrors.push(String(e&&e.message||e).slice(0,60));}
  }
  if(!api) throw new Error("Không tải được thư viện AI ("+libErrors.join(" / ")+")");
  const clamp01=x=>x<0?0:x>1?1:x;
  const ramp=(v,a,b)=>{const t=clamp01((v-a)/(b-a));return t*t*(3-2*t);};
  // Keep fractional strand coverage. The multiclass mask deliberately uses a
  // stricter threshold for shared skin/background tasks; it is not a hair matte.
  function hairMatte(mask,W,H,semantic,originalHair){
    const sw=mask.width,sh=mask.height,raw=mask.getAsFloat32Array();
    if(!Number.isInteger(sw)||!Number.isInteger(sh)||sw<1||sh<1||raw.length!==sw*sh)throw new Error("Mặt nạ tóc không hợp lệ");
    const alpha=new Float32Array(raw.length);
    for(let i=0;i<raw.length;i++){const p=Number.isFinite(raw[i])?clamp01(raw[i]):0;alpha[i]=clamp01((p-.035)/.93)*ramp(p,.035,.14);}
    const axes=(from,to)=>Array.from({length:to},(_,i)=>{
      if(from>to){const left=i*from/to,right=(i+1)*from/to,weights=[];for(let j=Math.floor(left);j<Math.ceil(right);j++)weights.push([Math.min(from-1,j),(Math.min(right,j+1)-Math.max(left,j))/(right-left)]);return weights;}
      const p=Math.max(0,Math.min(from-1,(i+.5)*from/to-.5)),a=Math.floor(p),f=p-a;return [[a,1-f],[Math.min(from-1,a+1),f]];
    });
    const X=sw===W?null:axes(sw,W),Y=sh===H?null:axes(sh,H),hair=new Uint8Array(W*H),limit=Math.max(3,Math.min(32,Math.ceil(Math.min(W,H)*.04))),reach=limit*5,distance=new Uint16Array(W*H).fill(65535),buckets=Array.from({length:reach+1},()=>[]);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      let a=0,p=0;if(!X&&!Y){a=alpha[y*W+x];p=raw[y*W+x];}
      else for(const [yy,wy]of Y?Y[y]:[[y,1]])for(const [xx,wx]of X?X[x]:[[x,1]]){const k=yy*sw+xx,w=wy*wx;a+=alpha[k]*w;p+=(Number.isFinite(raw[k])?clamp01(raw[k]):0)*w;}
      const k=y*W+x,skin=(semantic?.skin[k]||0)/255,h=(semantic?.hair[k]||0)/255,other=(semantic?.other[k]||0)/255;
      // Hair-only inference can mistake fur, clothing or texture for human hair.
      // Require multiclass hair evidence, reject certain non-hair, and protect
      // skin without discarding the soft roots that both models agree on.
      a*=ramp(h,.035,.13)*(1-ramp(other,.70,.94))*(1-ramp(skin,.55,.94));
      // Keep a useful original core when the detailed model is uncertain, but
      // do not retain it against that model's certain-background prediction.
      hair[k]=Math.round(255*Math.max(a,(originalHair[k]||0)/255*ramp(Number.isFinite(p)?p:0,.005,.08)));
      // The multiclass model can be uncertain across an entire soft/blurred
      // head. Let agreement with very confident dedicated hair establish a
      // core too, without accepting fur that has no semantic hair evidence.
      if(hair[k]&&(originalHair[k]>80||p>=.90&&h>=.12&&skin<.55&&other<.94)){distance[k]=0;buckets[0].push(k);}
    }
    // New detail must stay attached to a known hair core. A bounded expansion
    // prevents a false-positive blob from growing into a cat or the backdrop.
    // Chamfer steps (5 straight, 7 diagonal) give round reach instead of the
    // square an 8-neighbour count gives, and the outer part fades: a hard cut
    // there left straight-edged blocks of dye beside the head.
    for(let d=0;d<=reach;d++){
      const list=buckets[d];buckets[d]=null;
      for(let q=0;q<list.length;q++){
        const k=list[q];if(distance[k]!==d)continue;const x=k%W,y=(k-x)/W;
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const xx=x+dx,yy=y+dy;if((!dx&&!dy)||xx<0||xx>=W||yy<0||yy>=H)continue;const next=yy*W+xx,step=d+(dx&&dy?7:5);
          if(step>reach||!hair[next]||step>=distance[next])continue;distance[next]=step;buckets[step].push(next);
        }
      }
    }
    for(let k=0;k<hair.length;k++){const d=distance[k];if(d>reach)hair[k]=0;else if(d>reach*.6)hair[k]=Math.round(hair[k]*(1-ramp(d,reach*.6,reach+5)));}
    return hair;
  }
  const tasks={};let plainCanvas=false;
  async function task(kind,notify){
    if(!tasks[kind]) tasks[kind]=(async()=>{
      notify(kind === "segment" ? "Đang tải AI da và tóc…" : kind === "hair" ? "Đang tải AI nhận diện sợi tóc…" : kind === "pose" ? "Đang tải AI tách từng người…" : "Đang tải AI khuôn mặt…");
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000);
      let bytes;
      try{
        const response=await fetch(assets[kind],{signal:controller.signal,credentials:"omit"});
        if(!response.ok)throw new Error("Không tải được mô hình");
        bytes=new Uint8Array(await response.arrayBuffer());
      }finally{clearTimeout(timer);}
      const options={baseOptions:{modelAssetBuffer:bytes,delegate:"CPU"},runningMode:"IMAGE"};
      if(plainCanvas&&typeof document!=="undefined")options.canvas=document.createElement("canvas");
      if(kind === "segment"||kind === "hair"){
        Object.assign(options,{outputConfidenceMasks:true,outputCategoryMask:false});
        return limit(api.ImageSegmenter.createFromOptions(files,options),45000);
      }
      if(kind === "look"){
        Object.assign(options,{minDetectionConfidence:assets.deep?.2:.35,minSuppressionThreshold:.28});
        return limit(api.FaceDetector.createFromOptions(files,options),45000);
      }
      if(kind === "pose"){
        Object.assign(options,{numPoses:10,minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55,outputSegmentationMasks:false});
        return limit(api.PoseLandmarker.createFromOptions(files,options),45000);
      }
      Object.assign(options,{numFaces:Number.isInteger(assets.numFaces)?Math.max(1,Math.min(10,assets.numFaces)):10,minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,
        outputFaceBlendshapes:false,outputFacialTransformationMatrixes:false});
      return limit(api.FaceLandmarker.createFromOptions(files,options),45000);
    })().catch(error=>{delete tasks[kind];throw error;});
    return tasks[kind];
  }
  async function release(kind){const pending=tasks[kind];delete tasks[kind];if(pending)try{(await pending)?.close?.();}catch{}}
  function headCrops(image,faces){
    const W=image.width,H=image.height;
    if(!Number.isFinite(W)||!Number.isFinite(H)||W<2||H<2||typeof OffscreenCanvas==='undefined'&&typeof document==='undefined')return [];
    const jobs=[];
    for(const face of faces){
      if(face.length<468||![10,152,234,454].every(i=>Number.isFinite(face[i]?.x)&&Number.isFinite(face[i]?.y)))continue;
      const points=face.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)),left=Math.min(...points.map(p=>p.x))*W,right=Math.max(...points.map(p=>p.x))*W,top=Math.min(...points.map(p=>p.y))*H,bottom=Math.max(...points.map(p=>p.y))*H,fw=right-left,fh=bottom-top;
      // Overlapping heads also lose side hair in the full-frame model, even
      // when their faces are fairly close. Keep a useful head/shoulder crop
      // while skipping faces and crops that already fill almost the photo.
      if(fw<6||fh<6||Math.max(fw/W,fh/H)>.55)continue;
      const x=Math.max(0,Math.floor(left-fw*.9)),y=Math.max(0,Math.floor(top-fh*.85)),x1=Math.min(W,Math.ceil(right+fw*.9)),y1=Math.min(H,Math.ceil(bottom+fh*1.2)),width=x1-x,height=y1-y;
      if(width<2||height<2||width*height>W*H*.8)continue;
      const faceX=(left+right)/2,faceY=(top+bottom)/2;
      // Clipping two overlapping head crops to the image can give them the
      // same center. Deduplicate the faces, not their clipped crop rectangles.
      if(jobs.some(j=>Math.abs(j.faceX-faceX)<Math.min(j.faceWidth,fw)*.3&&Math.abs(j.faceY-faceY)<Math.min(j.faceHeight,fh)*.3))continue;
      const scale=Math.min(4,512/Math.max(width,height)),w=Math.max(2,Math.round(width*scale)),h=Math.max(2,Math.round(height*scale));let canvas;
      try{canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');if(!c)throw Error('Không mở được vùng đầu');c.imageSmoothingQuality='high';c.drawImage(image,x,y,width,height,0,0,w,h);jobs.push({x,y,width,height,faceX,faceY,faceWidth:fw,faceHeight:fh,canvas});}catch{if(canvas)canvas.width=canvas.height=0;}
      if(jobs.length===3)break;
    }
    return jobs;
  }
  // Người đứng xa (mặt chỉ vài chục điểm ảnh) lọt khỏi mô hình mặt và tách người vì ảnh bị thu về
  // 128–256 px. Lượt nhìn gần: tìm người trên bốn ô phóng to (tư thế), rồi tách người và dò mặt
  // trên vùng cắt quanh từng người, ghép kết quả về đúng chỗ trong ảnh. Lỗi ở đây giữ kết quả cũ.
  const cutter=image=>(b,edge)=>{
    const W=image.width,H=image.height,k=Math.min(4,edge/Math.max(b.w*W,b.h*H)),w=Math.max(2,Math.round(b.w*W*k)),h=Math.max(2,Math.round(b.h*H*k)),c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');
    c.width=w;c.height=h;const g=c.getContext('2d');if(!g)throw new Error('Không mở được vùng cắt');g.imageSmoothingQuality='high';g.drawImage(image,b.x*W,b.y*H,b.w*W,b.h*H,0,0,w,h);return c;
  };
  const CROWD=10; // kế hoạch đèn (light-recovery-core) nhận tối đa 10 người.
  async function zoomPeople(image,output,semantic,notify){
    const W=image.width,H=image.height,m=output.maps;
    if(!m||!(W>=96&&H>=96)||typeof OffscreenCanvas==='undefined'&&typeof document==='undefined')return;
    const cut=cutter(image);
    // Ghép vùng người của một khung nhìn gần vào bản đồ cả ảnh (lấy phần chắc hơn).
    // feather: phần mép khung nhạt dần (chỗ khung cắt ngang người khác thì không để lại vạch thẳng).
    const mix=(b,masks,feather=0)=>{
      if(!masks||masks.length!==6)return;
      const cw=masks[0].width,ch=masks[0].height,v=masks.map(mask=>mask.getAsFloat32Array());
      const left=Math.floor(b.x*m.width),right=Math.min(m.width,Math.ceil((b.x+b.w)*m.width)),top=Math.floor(b.y*m.height),bottom=Math.min(m.height,Math.ceil((b.y+b.h)*m.height));
      for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
        const u=((x+.5)/m.width-b.x)/b.w,t=((y+.5)/m.height-b.y)/b.h;if(u<0||u>=1||t<0||t>=1)continue;
        const j=Math.min(ch-1,Math.floor(t*ch))*cw+Math.min(cw-1,Math.floor(u*cw)),i=y*m.width+x;
        const sk=v[2][j]+v[3][j],hr=v[1][j],other=Math.max(v[0][j],v[4][j],v[5][j]);
        const edge=feather?ramp(Math.min(b.x>0?u:1,b.x+b.w<1?1-u:1,b.y>0?t:1,b.y+b.h<1?1-t:1),0,feather):1;
        m.foreground[i]=Math.max(m.foreground[i],Math.round(clamp01(1-v[0][j])*255*edge));
        m.skin[i]=Math.max(m.skin[i],Math.round(255*edge*ramp(sk,.45,.90)*ramp(sk-Math.max(hr,other),.04,.38)));
        m.hair[i]=Math.max(m.hair[i],Math.round(255*edge*ramp(hr,.45,.90)*ramp(hr-Math.max(sk,other),.04,.38)));
        if(semantic){semantic.skin[i]=Math.max(semantic.skin[i],Number.isFinite(sk)?Math.round(clamp01(sk)*255):0);semantic.hair[i]=Math.max(semantic.hair[i],Number.isFinite(hr)?Math.round(clamp01(hr)*255):0);semantic.other[i]=Math.min(semantic.other[i],Number.isFinite(other)?Math.round(clamp01(other)*255):255);}
      }
    };
    if(output.faces.length)return await crowdPeople(image,output,cut,mix,notify);
    const n=m.width*m.height;let count=0,x0=m.width,y0=m.height,x1=-1,y1=-1;
    for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++)if(m.foreground[y*m.width+x]>127){count++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    const people=[];
    if(count>=n*.002)people.push({x0:x0/m.width,y0:y0/m.height,x1:(x1+1)/m.width,y1:(y1+1)/m.height});
    else{
      notify('Đang nhìn gần để tìm người đứng xa…');
      const model=await task('pose',notify),found=[];
      try{
        for(const [tx,ty] of [[0,0],[.4,0],[0,.4],[.4,.4]]){
          const tile={x:tx,y:ty,w:.6,h:.6},c=cut(tile,768);let result;
          try{result=model.detect(c);for(const points of result.landmarks||[])found.push(points.map(q=>({...q,x:tile.x+q.x*tile.w,y:tile.y+q.y*tile.h})));}
          finally{result?.close?.();c.width=c.height=0;}
        }
      }finally{await release('pose');}
      for(const pose of found){
        const seen=pose.filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y)&&(q.visibility??1)>.5);if(seen.length<6)continue;
        const box={x0:Math.min(...seen.map(q=>q.x)),y0:Math.min(...seen.map(q=>q.y)),x1:Math.max(...seen.map(q=>q.x)),y1:Math.max(...seen.map(q=>q.y))};
        // Hai ô chồng nhau thấy cùng một người: giữ một khung.
        if(people.some(b=>Math.min(b.x1,box.x1)-Math.max(b.x0,box.x0)>.5*Math.min(b.x1-b.x0,box.x1-box.x0)&&Math.min(b.y1,box.y1)-Math.max(b.y0,box.y0)>.5*Math.min(b.y1-b.y0,box.y1-box.y0)))continue;
        people.push(box);
      }
    }
    const crops=[];
    for(const b of people.slice(0,3)){
      const bh=b.y1-b.y0,bw=b.x1-b.x0;if(bh<.02||bw<.005)continue;
      const top=Math.max(0,b.y0-bh*.18),bottom=Math.min(1,b.y1+bh*.3),h=bottom-top,w=Math.min(1,Math.max(bw*1.7,h*H*.62/W)),left=Math.min(1-w,Math.max(0,(b.x0+b.x1)/2-w/2));
      if(w*h>.42)continue; // không nhỏ hơn bao nhiêu thì phóng to cũng không giúp.
      crops.push({x:left,y:top,w,h});
    }
    // v259: người ngồi kín khung (ảnh nhóm) thì một khung quanh tất cả không phóng to được gì.
    if(!crops.length)return await crowdPeople(image,output,cut,mix,notify);
    notify('Đang nhìn gần người đứng xa…');
    let model=await task('segment',notify);
    try{
      for(const b of crops){
        const c=cut(b,512);let result;
        try{
          result=model.segment(c);mix(b,result.confidenceMasks);
        }finally{result?.close?.();c.width=c.height=0;}
      }
    }finally{await release('segment');}
    model=await task('face',notify);
    try{
      for(const b of crops){
        const c=cut(b,512);
        try{
          for(const face of model.detect(c).faceLandmarks||[]){
            const placed=face.map(p=>({...p,x:b.x+p.x*b.w,y:b.y+p.y*b.h,z:(p.z||0)*b.w})),nose=placed[1]||placed[0];
            if(nose&&output.faces.some(f=>Math.abs((f[1]||f[0]).x-nose.x)<.02&&Math.abs((f[1]||f[0]).y-nose.y)<.02))continue;
            output.faces.push(placed);
          }
        }finally{c.width=c.height=0;}
      }
    }finally{await release('face');}
    if(!output.faces.length)await crowdPeople(image,output,cut,mix,notify);
  }
  // v259 Ảnh nhóm: mười mấy người ngồi kín khung, mỗi mặt chỉ bằng 4–6 % ảnh nên mô hình mặt (thu ảnh về 128–192 px) không
  // thấy ai. Dò lại trên các ô bằng 34 % cạnh dài, chồng nhau 40 %, chỉ những ô có da hay tóc, mỗi ô nhìn hai lần:
  // như ảnh và nâng sáng. Mỗi mặt tìm được có thêm một lượt tách người ở gần, vì cả nhóm trong một bản đồ 256 px thì dính vào nhau.
  async function crowdPeople(image,output,cut,mix,notify){
    const W=image.width,H=image.height,m=output.maps,mw=m.width,mh=m.height,isBody=i=>m.foreground[i]>127&&(m.skin[i]>110||m.hair[i]>110);
    let marks=0;for(let i=0;i<mw*mh;i++)if(isBody(i))marks++;if(marks<mw*mh*.002)return;
    const side=.34*Math.max(W,H),w=Math.min(1,side/W),h=Math.min(1,side/H),nx=w<1?Math.ceil((1-w)/(w*.6))+1:1,ny=h<1?Math.ceil((1-h)/(h*.6))+1:1,tiles=[];
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const b={x:nx>1?(1-w)*i/(nx-1):0,y:ny>1?(1-h)*j/(ny-1):0,w,h};let own=0;
      for(let y=Math.floor(b.y*mh);y<Math.min(mh,Math.ceil((b.y+h)*mh));y++)for(let x=Math.floor(b.x*mw);x<Math.min(mw,Math.ceil((b.x+w)*mw));x++)if(isBody(y*mw+x))own++;
      if(own>=mw*mh*w*h*.004)tiles.push(b);
    }
    if(!tiles.length)return;
    notify('Đang tìm từng người trong ảnh nhóm…');
    const lighten=c=>{
      const g=c.getContext('2d',{willReadFrequently:true}),im=g.getImageData(0,0,c.width,c.height),d=im.data;let s=0,k=0;
      for(let i=0;i<d.length;i+=64){s+=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];k++;}if(!k||s/k>150)return false;
      const T=new Uint8ClampedArray(256);for(let i=0;i<256;i++)T[i]=Math.round(255*(i/255)**.6);
      for(let i=0;i<d.length;i+=4){d[i]=T[d[i]];d[i+1]=T[d[i+1]];d[i+2]=T[d[i+2]];}g.putImageData(im,0,0);return true;
    };
    const found=[];let model=await task('face',notify);
    try{
      for(const b of tiles){
        const c=cut(b,640);
        try{
          for(let pass=0;pass<2&&(!pass||lighten(c));pass++)for(const face of model.detect(c).faceLandmarks||[]){
            const points=face.filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y));if(points.length<100)continue;
            const placed=face.map(q=>({...q,x:b.x+q.x*b.w,y:b.y+q.y*b.h,z:(q.z||0)*b.w})),xs=points.map(q=>b.x+q.x*b.w),ys=points.map(q=>b.y+q.y*b.h),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),cx=(x0+x1)/2,cy=(y0+y1)/2;
            // Một bức tường loang cũng có khi bị nhận nhầm là mặt: mặt thật nằm trên vùng người.
            let on=0;for(const q of points){const x=Math.min(mw-1,Math.max(0,Math.floor((b.x+q.x*b.w)*mw))),y=Math.min(mh-1,Math.max(0,Math.floor((b.y+q.y*b.h)*mh)));if(m.foreground[y*mw+x]>110)on++;}
            if(on<points.length*.6)continue;
            // Ô chồng nhau thấy cùng một mặt: giữ lượt thấy mặt ở giữa ô hơn.
            const off=Math.max(Math.abs(cx-b.x-b.w/2)/b.w,Math.abs(cy-b.y-b.h/2)/b.h),item={placed,off,cx,cy,w:x1-x0,h:y1-y0},same=found.findIndex(o=>Math.abs(o.cx-cx)<.5*Math.max(o.w,item.w)&&Math.abs(o.cy-cy)<.5*Math.max(o.h,item.h));
            if(same<0)found.push(item);else if(off<found[same].off)found[same]=item;
          }
        }finally{c.width=c.height=0;}
      }
    }finally{await release('face');}
    // Mặt đã thấy từ trước giữ nguyên. Một hai người thì lượt nhìn bản nâng sáng (person-rescue) đã lo, không phải ảnh nhóm.
    const known=output.faces.map(faceBox).filter(Boolean),fresh=found.filter(f=>!known.some(o=>Math.abs(o.cx-f.cx)<.5*Math.max(o.w,f.w)&&Math.abs(o.cy-f.cy)<.5*Math.max(o.h,f.h))).sort((a,b)=>b.w*b.h-a.w*a.h).slice(0,Math.max(0,CROWD-known.length)),all=known.concat(fresh);
    if(all.length<3||known.length&&fresh.length<2)return;
    model=await task('segment',notify);
    try{
      const done=[];
      for(const f of all){
        // Khung trước đã thấy trọn đầu và thân người này ở phần giữa thì khỏi tách thêm lần nữa.
        const near={x0:f.cx-1.5*f.w,x1:f.cx+1.5*f.w,y0:f.cy-1.1*f.h,y1:f.cy+3*f.h};
        if(done.some(b=>(near.x0>=b.x+.1*b.w||b.x<=0)&&(near.x1<=b.x+.9*b.w||b.x+b.w>=1)&&(near.y0>=b.y+.05*b.h||b.y<=0)&&(near.y1<=b.y+.9*b.h||b.y+b.h>=1)))continue;
        const w=Math.min(1,f.w*6.4),h=Math.min(1,f.h*8),b={x:Math.min(1-w,Math.max(0,f.cx-w/2)),y:Math.min(1-h,Math.max(0,f.cy-f.h*1.6)),w,h},c=cut(b,384);let result;done.push(b);
        try{result=model.segment(c);mix(b,result.confidenceMasks,.1);}finally{result?.close?.();c.width=c.height=0;}
      }
    }finally{await release('segment');}
    darkIsNotSkin(m,cut,all);
    for(const f of fresh)output.faces.push(f.placed);
    m.crowd=true; // đèn của ảnh nhóm (ai-light-recovery, person-rescue) nhận ra nhờ dấu này.
  }
  const faceBox=face=>{
    const q=(Array.isArray(face)?face:[]).filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y));if(q.length<4)return null;
    const xs=q.map(p=>p.x),ys=q.map(p=>p.y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);return{cx:(x0+x1)/2,cy:(y0+y1)/2,w:x1-x0,h:y1-y0};
  };
  // v265 Người nghiêng đầu nhiều hay đeo kính màu: mô hình đặt mốc nhìn cả ảnh thì bỏ sót, nên Nhuộm tóc chỉ thấy một trong
  // hai người và tóc người kia không được quét kỹ. Mô hình tìm mặt (nhẹ, 0,2 MB) chỉ chỗ có mặt; chỗ nào chưa có mốc thì
  // cắt riêng ra, phóng to rồi đặt mốc lại. Cùng cách Makeup dùng từ v263.
  // v266: mô hình này thu cả ảnh về 128 px. Mặt nghiêng đeo kính ra điểm sát ngưỡng (Chrome .49, Safari .36–.38, ngưỡng .35)
  // nên cùng một ảnh máy này thấy, máy kia không. Nhìn thêm năm ô phóng gần thì cũng mặt đó được .66–.83 ở cả hai.
  const NEAR=[[0,0],[.4,0],[0,.4],[.4,.4],[.2,.2]].map(([x,y])=>({x,y,w:.6,h:.6})),NEARER=[0,.3,.6].flatMap(y=>[0,.3,.6].map(x=>({x,y,w:.4,h:.4})));
  async function faceSpots(image,notify){
    const W=image.width,H=image.height;if(!assets.zoom||!assets.look||!(W>=96&&H>=96)||typeof OffscreenCanvas==='undefined'&&typeof document==='undefined')return [];
    const spots=[],cut=cutter(image);
    const look=(model,c,b)=>{
      for(const d of model.detect(c).detections||[]){
        const q=d.boundingBox;if(!q||!(q.width>0&&q.height>0))continue;
        const x=q.originX/c.width,y=q.originY/c.height,w=q.width/c.width,h=q.height/c.height;
        // Mặt bị mép ô cắt ngang: ô bên cạnh thấy trọn.
        if(b.x>0&&x<.02||b.y>0&&y<.02||b.x+b.w<1&&x+w>.98||b.y+b.h<1&&y+h>.98)continue;
        const spot={cx:b.x+(x+w/2)*b.w,cy:b.y+(y+h/2)*b.h,w:w*b.w,h:h*b.h,score:d.categories?.[0]?.score||0},same=spots.findIndex(o=>shared(o,spot)>.3);
        if(same<0)spots.push(spot);else if(spot.score>spots[same].score)spots[same]=spot;
      }
    };
    try{
      const model=await task('look',notify);look(model,image,{x:0,y:0,w:1,h:1});
      for(const b of assets.deep?NEAR.concat(NEARER):NEAR){let c;try{c=cut(b,512);look(model,c,b);}catch{/* Ô này hỏng thì còn các ô khác. */}finally{if(c)c.width=c.height=0;}}
      return spots.sort((a,b)=>b.score-a.score).slice(0,24);
    }catch{return null;}finally{await release('look');}
  }
  const shared=(a,b)=>{const w=Math.min(a.cx+a.w/2,b.cx+b.w/2)-Math.max(a.cx-a.w/2,b.cx-b.w/2),h=Math.min(a.cy+a.h/2,b.cy+b.h/2)-Math.max(a.cy-a.h/2,b.cy-b.h/2),both=Math.max(0,w)*Math.max(0,h);return both/Math.max(1e-9,a.w*a.h+b.w*b.h-both);};
  function missedFaces(model,image,known,spots){
    const W=image.width,H=image.height,cut=cutter(image),boxes=known.map(faceBox).filter(Boolean),found=[];
    const look=(b,fits)=>{
      let c;
      try{
        c=cut(b,640);
        for(const face of model.detect(c).faceLandmarks||[]){
          if(face.length<468)continue;const placed=face.map(q=>({...q,x:b.x+q.x*b.w,y:b.y+q.y*b.h,z:(q.z||0)*b.w})),box=faceBox(placed);
          // Trong khung cắt có khi thấy cả mặt người đứng cạnh đã có mốc.
          if(boxes.length>=CROWD||!box||Math.min(box.w*W,box.h*H)<24||!fits(box)||boxes.some(o=>Math.abs(o.cx-box.cx)<.5*Math.max(o.w,box.w)&&Math.abs(o.cy-box.cy)<.5*Math.max(o.h,box.h)))continue;
          boxes.push(box);found.push(placed);
        }
      }catch{/* Khung này hỏng thì vẫn còn các mặt đã thấy. */}finally{if(c)c.width=c.height=0;}
    };
    // Máy không chạy được mô hình tìm mặt: để mô hình đặt mốc tự nhìn năm ô phóng gần.
    if(!spots){if(assets.zoom)for(const b of NEAR)look(b,()=>true);return found;}
    for(const spot of spots){
      // Mặt bị mép ảnh cắt mất một nửa: khung rộng hẹp khác một chút là đặt được mốc.
      for(const wide of [1.85,1.6,2.1]){
        if(boxes.length>=CROWD||boxes.some(b=>shared(b,spot)>.3))break;
        const size=Math.max(spot.w*W,spot.h*H)*wide,x0=Math.max(0,spot.cx-size/2/W),y0=Math.max(0,spot.cy-size/2/H);
        look({x:x0,y:y0,w:Math.min(1,spot.cx+size/2/W)-x0,h:Math.min(1,spot.cy+size/2/H)-y0},box=>shared(box,spot)>=.2);
      }
    }
    return found;
  }
  // Tán cây, hoa văn áo cũng có khi ra "mặt": mặt thật có da trong vòng mặt. Bản đồ cả ảnh chưa rõ thì tách da ở gần.
  const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
  function skinInFace(face,skinAt){
    const ring=OVAL.map(i=>face[i]),b=faceBox(ring);if(!b)return 0;let all=0,skin=0;
    for(let j=0;j<24;j++)for(let i=0;i<24;i++){
      const x=b.cx+((i+.5)/24-.5)*b.w,y=b.cy+((j+.5)/24-.5)*b.h;if(x<0||x>1||y<0||y>1)continue;let inside=false;
      for(let k=0,l=ring.length-1;k<ring.length;l=k++){const p=ring[k],q=ring[l];if(p.y>y!==q.y>y&&x<(q.x-p.x)*(y-p.y)/(q.y-p.y)+p.x)inside=!inside;}
      if(inside){all++;if(skinAt(x,y))skin++;}
    }
    return all?skin/all:0;
  }
  // Lượt tìm kỹ (deep) hạ ngưỡng nên soi gần từng mặt, và chỉ tính da mặt: mặt thật từ .83, vai áo khoác nâu .47.
  async function keepRealFaces(image,found,maps,semantic,notify){
    const at=(plane,w,h)=>(x,y)=>plane[Math.min(h-1,Math.max(0,Math.floor(y*h)))*w+Math.min(w-1,Math.max(0,Math.floor(x*w)))],whole=maps?at(semantic?.skin||maps.skin,maps.width,maps.height):null;
    const real=found.map(face=>!assets.deep&&!!whole&&skinInFace(face,(x,y)=>whole(x,y)>127)>=.45);if(real.every(Boolean))return found;
    try{
      const model=await task('segment',notify),W=image.width,H=image.height,cut=cutter(image);
      for(let i=0;i<found.length;i++){
        if(real[i])continue;const f=faceBox(found[i]),size=Math.max(f.w*W,f.h*H)*2.1,x0=Math.max(0,f.cx-size/2/W),y0=Math.max(0,f.cy-size/2/H),b={x:x0,y:y0,w:Math.min(1,f.cx+size/2/W)-x0,h:Math.min(1,f.cy+size/2/H)-y0},c=cut(b,256);let result;
        try{
          result=model.segment(c);const masks=result.confidenceMasks;if(masks?.length!==6)continue;
          const w=masks[0].width,h=masks[0].height,v=masks.map(m=>at(m.getAsFloat32Array(),w,h));
          real[i]=skinInFace(found[i],(x,y)=>{const u=(x-b.x)/b.w,t=(y-b.y)/b.h,p=v.map(read=>read(u,t));return assets.deep?p[3]>Math.max(p[0],p[1],p[2],p[4],p[5]):p[2]+p[3]>Math.max(p[0],p[1],p[4],p[5]);})>=(assets.deep?.6:.3);
        }finally{result?.close?.();c.width=c.height=0;}
      }
    }catch{/* Không soi được thì chỉ giữ mặt đã chắc. */}finally{await release('segment');}
    return found.filter((_,i)=>real[i]);
  }
  // Vài mặt nhỏ mà còn tóc và da của người khác (ngoài tầm đầu và thân những người đã thấy): trong ảnh còn người chưa
  // thấy mặt. Đo trên 73 ảnh: ảnh một người gần như không có tóc ở chỗ khác, ảnh nhóm có từ 5 phần nghìn.
  function moreHeads(image,output){
    const W=image.width,H=image.height,m=output.maps,n=m.width*m.height,known=output.faces.map(faceBox).filter(Boolean);
    if(!known.length||known.length>4||known.some(f=>Math.max(f.w*W,f.h*H)>.11*Math.max(W,H)))return false;
    let own=0,hair=0,skin=0;
    for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
      const i=y*m.width+x;if(m.foreground[i]<=127||m.hair[i]<=110&&m.skin[i]<=110)continue;
      const u=(x+.5)/m.width,v=(y+.5)/m.height,near=known.some(f=>Math.abs(u-f.cx)<2.6*f.w&&v>f.cy-1.5*f.h&&v<f.cy+11*f.h);
      if(m.hair[i]>110){if(near)own++;else hair++;}else if(!near)skin++;
    }
    return hair>n*.003&&hair>.4*own&&skin>n*.004;
  }
  // Chỗ đen kịt như điểm đen của ảnh không còn gì để biết là da: mô hình đoán bừa một mảng "da" trên quần tối, đèn bù rồi tô nó
  // thành đốm nâu đỏ. Trong khuôn mặt thì giữ.
  function darkIsNotSkin(m,cut,found){
    const mw=m.width,mh=m.height,c=cut({x:0,y:0,w:1,h:1},Math.max(mw,mh));
    try{
      const g=c.getContext('2d',{willReadFrequently:true}),w=c.width,h=c.height,d=g.getImageData(0,0,w,h).data,Y=new Float32Array(w*h),bins=new Uint32Array(256);
      for(let i=0;i<w*h;i++){Y[i]=.2126*d[4*i]+.7152*d[4*i+1]+.0722*d[4*i+2];bins[Math.min(255,Y[i]|0)]++;}
      let black=0;for(let n=0;black<255;black++){n+=bins[black];if(n>=w*h*.03)break;}
      const r=Math.max(1,Math.round(Math.max(w,h)/260)),mean=(x,y)=>{let s=0,k=0;for(let q=Math.max(0,y-r);q<=Math.min(h-1,y+r);q+=r)for(let p=Math.max(0,x-r);p<=Math.min(w-1,x+r);p+=r){s+=Y[q*w+p];k++;}return s/k;};
      for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){
        const i=y*mw+x;if(!m.skin[i])continue;const u=(x+.5)/mw,t=(y+.5)/mh;
        if(found.some(f=>((u-f.cx)/f.w)**2+((t-f.cy)/f.h)**2<.36))continue;
        m.skin[i]=Math.round(m.skin[i]*ramp(mean(Math.min(w-1,Math.floor(u*w)),Math.min(h-1,Math.floor(t*h))),black*1.12+2,black*1.45+6));
      }
    }finally{c.width=c.height=0;}
  }
  async function refineHeads(image,output,notify){
    const jobs=headCrops(image,output.faces);if(!jobs.length)return;
    let failed=false;
    try{
      notify('Đang nhìn kỹ tóc hai bên và đuôi tóc…');
      try{
        const model=await task('segment',notify);
        for(const job of jobs){let result;try{
          result=model.segment(job.canvas);const masks=result.confidenceMasks;
          if(masks?.length!==6)throw Error('Không đủ vùng đầu');
          const width=masks[0].width,height=masks[0].height,n=width*height,values=masks.map(m=>m.getAsFloat32Array()),semantic={skin:new Uint8Array(n),hair:new Uint8Array(n),other:new Uint8Array(n)},original=new Uint8Array(n);
          for(let k=0;k<n;k++){
            const skin=values[2][k]+values[3][k],hair=values[1][k],other=Math.max(values[0][k],values[4][k],values[5][k]);
            semantic.skin[k]=Math.round(clamp01(skin)*255);semantic.hair[k]=Math.round(clamp01(hair)*255);semantic.other[k]=Math.round(clamp01(other)*255);
            original[k]=255*ramp(hair,.45,.90)*ramp(hair-Math.max(skin,other),.04,.38);
          }
          job.local={width,height,semantic,original};
        }catch{failed=true;}finally{result?.close?.();}}
      }catch{failed=true;}finally{await release('segment');}
      if(!jobs.some(job=>job.local))return;
      try{
        const model=await task('hair',notify),labels=typeof model.getLabels==='function'?model.getLabels():[],label=labels.findIndex(value=>/^(?:hair|tóc)$/i.test(String(value).trim()));
        if(labels.length&&label<0)throw Error('Không có nhãn tóc');
        const maps=output.maps,W=maps.width,H=maps.height,combined=maps.hair.slice();
        for(const job of jobs){if(!job.local)continue;let result;try{
          result=model.segment(job.canvas);const masks=result.confidenceMasks,index=label>=0?label:(masks?.length===1?0:1),mask=masks?.[index];if(!mask)throw Error('Không có vùng tóc');
          const local=job.local,matte=hairMatte(mask,local.width,local.height,local.semantic,local.original),MW=local.width,MH=local.height;
          const sample=(x,y)=>{const xx=Math.max(0,Math.min(MW-1,x)),yy=Math.max(0,Math.min(MH-1,y)),x0=Math.floor(xx),y0=Math.floor(yy),fx=xx-x0,fy=yy-y0,x1=Math.min(MW-1,x0+1),y1=Math.min(MH-1,y0+1);return(matte[y0*MW+x0]*(1-fx)+matte[y0*MW+x1]*fx)*(1-fy)+(matte[y1*MW+x0]*(1-fx)+matte[y1*MW+x1]*fx)*fy;};
          const x0=Math.max(0,Math.ceil(job.x*W/image.width-.5)),y0=Math.max(0,Math.ceil(job.y*H/image.height-.5)),x1=Math.min(W,Math.ceil((job.x+job.width)*W/image.width-.5)),y1=Math.min(H,Math.ceil((job.y+job.height)*H/image.height-.5));
          for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
            const u=((x+.5)*image.width/W-job.x)/job.width,v=((y+.5)*image.height/H-job.y)/job.height,edge=Math.min(u,v,1-u,1-v),a=sample(u*MW-.5,v*MH-.5)*ramp(edge,0,.045),k=y*W+x;
            // Crop semantics protect the hand, clothing and nearby trees. Never
            // replace global skin/foreground maps or remove earlier hair.
            combined[k]=Math.max(combined[k],Math.round(a));
          }
        }catch{failed=true;}finally{result?.close?.();}}
        output.maps={...maps,hair:combined};
      }catch{failed=true;}finally{await release('hair');}
    }finally{
      for(const job of jobs)job.canvas.width=job.canvas.height=0;
      if(failed)output.warnings.push('Chưa quét kỹ được một phần tóc; đang giữ vùng tóc đã nhận diện.');
    }
  }
  return {async close(){for(const kind of Object.keys(tasks))await release(kind);},async detect(image,notify){
    const output={maps:null,faces:[],instances:[],errors:[],reasons:[],warnings:[]},kinds=assets.kinds||(assets.hair?["segment","hair","face","pose"]:["segment","face","pose"]);let semantic=null;
    // Kết quả đã có của cùng ảnh (trung tâm nhận diện dùng chung): lượt sau chỉ chạy phần còn thiếu, không mở lại mô hình cũ.
    const prior=assets.prior||null;
    if(prior?.maps){const m=prior.maps;output.maps={width:m.width,height:m.height,skin:Uint8Array.from(m.skin),hair:Uint8Array.from(m.hair),foreground:Uint8Array.from(m.foreground)};}
    if(prior?.semantic){const s=prior.semantic;semantic={skin:Uint8Array.from(s.skin),hair:Uint8Array.from(s.hair),other:Uint8Array.from(s.other)};}
    if(Array.isArray(prior?.faces))output.faces=prior.faces.map(face=>face.map(p=>({...p})));
    let spots=null,extra=[];
    for(const kind of kinds){
      if(kind === "pose"&&!assets.poseAlways&&(!output.maps||output.faces.length<2))continue;
      if(kind === "hair"&&(!output.maps||!assets.hair))continue;
      if(kind === "face")spots=await faceSpots(image,notify);
      for(let attempt=0;attempt<2;attempt++)try{
        const model=await task(kind,notify);
        notify(kind === "segment" ? "Đang tách vùng da và tóc…" : kind === "hair" ? "Đang nhận diện kỹ tóc con và mép tóc…" : kind === "pose" ? "Đang tách vùng riêng cho từng người…" : "Đang tìm các khuôn mặt…");
        await new Promise(resolve=>setTimeout(resolve,0));
        if(kind === "face") {
          output.faces=model.detect(image).faceLandmarks || [];
          // One bounded retry around detected hair makes a distant face larger for the same model.
          if(!output.faces.length&&output.maps?.hair&&(typeof OffscreenCanvas!=='undefined'||typeof document!=='undefined')){
            const m=output.maps;let x0=m.width,y0=m.height,x1=0,y1=0,hits=0;
            for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++)if(m.hair[y*m.width+x]>96){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);hits++;}
            if(hits>=12){const padX=(x1-x0)*.4,padY=(y1-y0)*.25,left=Math.max(0,(x0-padX)/m.width),top=Math.max(0,(y0-padY)/m.height),right=Math.min(1,(x1+padX)/m.width),bottom=Math.min(1,(y1+padY)/m.height),fw=right-left,fh=bottom-top;
              if(fw*fh<.8&&fw>.02&&fh>.02){const W=image.width,H=image.height,scale=Math.min(3,768/Math.max(fw*W,fh*H)),w=Math.max(2,Math.round(fw*W*scale)),h=Math.max(2,Math.round(fh*H*scale)),crop=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');crop.width=w;crop.height=h;
                try{const c=crop.getContext('2d');if(c){c.imageSmoothingQuality='high';c.drawImage(image,left*W,top*H,fw*W,fh*H,0,0,w,h);notify('Đang nhìn kỹ khuôn mặt trong vùng tóc…');const faces=model.detect(crop).faceLandmarks||[];output.faces=faces.map(face=>face.map(p=>({...p,x:left+p.x*fw,y:top+p.y*fh,z:(p.z||0)*fw})));}}catch{/* The optional crop retry must not discard a usable skin/hair result. */}finally{crop.width=crop.height=0;}
              }
            }
          }
          extra=missedFaces(model,image,output.faces,spots);
        }
        else if(kind === "hair"){
          const result=model.segment(image);
          try{
            const masks=result.confidenceMasks,labels=typeof model.getLabels==='function'?model.getLabels():[],label=labels.findIndex(value=>/^(?:hair|tóc)$/i.test(String(value).trim()));
            if(!masks?.length||labels.length&&label<0)throw new Error("Mô hình không trả vùng tóc");
            const index=label>=0?label:(masks.length===1?0:1),mask=masks[index];
            if(!mask)throw new Error("Mô hình không trả vùng tóc");
            const original=output.maps.hair,refined=hairMatte(mask,output.maps.width,output.maps.height,semantic,original),threshold=Math.max(8,original.length*.00015);let hasOriginal=false,hasRefined=false,originalCore=0,refinedCore=0;
            for(let i=0;i<original.length;i++){if(original[i])hasOriginal=true;if(refined[i])hasRefined=true;if(original[i]>80)originalCore++;if(refined[i]>80)refinedCore++;}
            if(hasOriginal&&(!hasRefined||originalCore>=threshold&&refinedCore<threshold))output.warnings.push('Lượt nhận diện chi tiết chưa tìm thấy tóc rõ hơn; đang giữ vùng tóc đã nhận diện.');
            else{
              output.maps.hair=refined;
              if(!hasRefined)output.warnings.push('AI chưa nhận diện rõ tóc trong ảnh này. Thử ảnh rõ hơn hoặc nhận diện lại.');
              else if(!originalCore)output.warnings.push('Vùng tóc nhận diện còn chưa chắc chắn. Kiểm tra tóc con và đuôi tóc trước khi áp dụng.');
            }
          }finally{if(result.close)result.close();}
        }
        else if(kind === "pose"){
          // Mặt nạ tư thế trên CPU làm sập WASM ở một số máy; vùng từng người lấy từ vùng người của bước
          // tách da/tóc (đã có), chia mỗi điểm ảnh cho người có mốc cơ thể gần nhất.
          const result=model.detect(image);let poses;
          try{poses=(result.landmarks||[]).map(points=>points.map(q=>({...q})));}finally{if(result.close)result.close();}
          output.poses=poses;if(!output.maps){break;}
          const m=output.maps,s=Math.min(1,256/Math.max(m.width,m.height)),width=Math.max(2,Math.round(m.width*s)),height=Math.max(2,Math.round(m.height*s)),all=new Uint8Array(width*height);
          for(let y=0;y<height;y++)for(let x=0;x<width;x++)all[y*width+x]=m.foreground[Math.min(m.height-1,Math.floor((y+.5)*m.height/height))*m.width+Math.min(m.width-1,Math.floor((x+.5)*m.width/width))];
          const splitPeople=(all,W,H,poses)=>{if(poses.length<2)return poses.map(()=>all);const s=Math.min(1,256/Math.max(W,H)),GW=Math.max(1,Math.round(W*s)),GH=Math.max(1,Math.round(H*s)),owner=new Uint8Array(GW*GH),aspect=W/H;for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){const u=(gx+.5)/GW,v=(gy+.5)/GH;let best=0,bd=Infinity;for(let k=0;k<poses.length;k++)for(const q of poses[k]){if(!Number.isFinite(q?.x)||!Number.isFinite(q?.y))continue;const dx=(u-q.x)*aspect,dy=v-q.y,d=dx*dx+dy*dy;if(d<bd){bd=d;best=k;}}owner[gy*GW+gx]=best;}const masks=poses.map(()=>new Uint8Array(all.length));for(let y=0;y<H;y++){const row=Math.min(GH-1,Math.floor(y*GH/H))*GW;for(let x=0;x<W;x++){const i=y*W+x;if(all[i])masks[owner[row+Math.min(GW-1,Math.floor(x*GW/W))]][i]=all[i];}}return masks;};
          output.instances=splitPeople(all,width,height,poses).map((data,k)=>({landmarks:poses[k]||[],width,height,data:poses.length<2?Uint8Array.from(data):data}));
        }else{
          const result=model.segment(image);
          try{
            const masks=result.confidenceMasks;
            if(!masks || masks.length !== 6)throw new Error("Mô hình không trả đủ sáu vùng");
            const width=masks[0].width,height=masks[0].height,n=width*height;
            const values=masks.map(mask=>mask.getAsFloat32Array());
            const skin=new Uint8Array(n),hair=new Uint8Array(n),foreground=new Uint8Array(n);
            semantic={skin:new Uint8Array(n),hair:new Uint8Array(n),other:new Uint8Array(n)};
            // Nhãn chính thức: 0 nền, 1 tóc, 2 da cơ thể, 3 da mặt, 4 quần áo, 5 phụ kiện.
            for(let i=0;i<n;i++){
              foreground[i]=Math.round(clamp01(1-values[0][i])*255);
              const s=values[2][i]+values[3][i],h=values[1][i];
              const other=Math.max(values[0][i],values[4][i],values[5][i]);
              semantic.skin[i]=Number.isFinite(s)?Math.round(clamp01(s)*255):0;semantic.hair[i]=Number.isFinite(h)?Math.round(clamp01(h)*255):0;semantic.other[i]=Number.isFinite(other)?Math.round(clamp01(other)*255):255;
              skin[i]=255*ramp(s,.45,.90)*ramp(s-Math.max(h,other),.04,.38);
              hair[i]=255*ramp(h,.45,.90)*ramp(h-Math.max(s,other),.04,.38);
            }
            output.maps={width,height,skin,hair,foreground};
          }finally{if(result.close)result.close();}
        }
        break;
      }catch(e){
        const text=String(e&&e.message||e);
        if(attempt===0&&!plainCanvas&&typeof document!=="undefined"&&/clone/i.test(text)){
          plainCanvas=true;notify("Đang thử lại bằng chế độ tương thích…");continue;
        }
        output.errors.push(kind);
        output.reasons.push(kind+": "+(e&&e.name&&e.name!=="Error"?e.name+" ":"")+text.slice(0,70)+(e&&e.stack&&typeof DOMException!=="undefined"&&e instanceof DOMException?" @"+String(e.stack).split("\n").slice(0,2).join("|").replace(/https?:\/\/[^\s|]*\//g,"").slice(0,90):""));
        break;
      }finally{await release(kind);}
    }
    // Khi cả ảnh không thấy mặt nào (nhìn gần để tìm người đứng xa), hay chỉ thấy vài mặt nhỏ trong một nhóm đông (v259).
    if(assets.zoom&&output.maps&&kinds.includes('segment')&&kinds.includes('face')&&(!output.faces.length||moreHeads(image,output))&&!output.errors.includes('segment')&&!output.errors.includes('face')){
      try{await zoomPeople(image,output,semantic,notify);}catch{output.warnings.push('Chưa nhìn gần được người đứng xa; đang giữ kết quả nhận diện cả ảnh.');}
    }
    extra=extra.filter(face=>{const b=faceBox(face);return output.faces.length<CROWD&&!output.faces.some(f=>{const o=faceBox(f);return o&&Math.abs(o.cx-b.cx)<.5*Math.max(o.w,b.w)&&Math.abs(o.cy-b.cy)<.5*Math.max(o.h,b.h);});});
    if(extra.length)output.faces=output.faces.concat(await keepRealFaces(image,extra,output.maps,semantic,notify)).slice(0,CROWD);
    if(output.maps&&assets.hair&&kinds.includes('hair')&&(kinds.includes('face')||Array.isArray(prior?.faces))&&assets.refineHeads!==false)await refineHeads(image,output,notify);
    if(semantic)output.semantic=semantic;
    const primary=kinds.filter(kind=>kind==="segment"||kind==="face");
    if(primary.length?primary.every(kind=>output.errors.includes(kind)):!output.maps&&!output.faces.length&&!output.poses?.length)throw new Error("Không khởi chạy được AI làm đẹp ("+output.reasons.join("; ")+")");
    return output;
  }};
}
 const api={engine};
 api.init=()=>{
  if(typeof beautyEngine==='undefined'||typeof BEAUTY_ASSETS==='undefined')return;
  beautyEngine=engine;
  if(!BEAUTY_ASSETS.hair)BEAUTY_ASSETS.hair=document.currentScript?.src?new URL('../vendor/mediapipe/hair_segmenter.tflite',document.currentScript.src).href:'https://storage.googleapis.com/mediapipe-models/image_segmenter/hair_segmenter/float32/1/hair_segmenter.tflite';
  // v265: mô hình tìm mặt nhẹ, cùng tệp với Makeup; bản một tệp dùng bản nhúng của Makeup.
  if(!BEAUTY_ASSETS.look)BEAUTY_ASSETS.look=document.currentScript?.src?new URL('../vendor/mediapipe/blaze_face_short_range.tflite',document.currentScript.src).href:window.RAY_MAKEUP_LAB_DETECTOR||'';
  const detect=beautyDetect;let scanRequest=null;
  beautyDetect=async function(input,id){
   const light=document.body.dataset.lightPreview==='true',category=document.querySelector('.beauty-categories .active')?.dataset.category;
   // Hair uses face landmarks for ownership; body pose is optional for this
   // tool and must not hold usable hair results behind a second-person scan.
   scanRequest={id,image:source,category,firstPeople:!BEAUTY.people.length};
   BEAUTY_ASSETS.kinds=category==='brow'?['face']:category==='hair'?['segment','hair','face']:['segment','hair','face','pose'];
   let reduced=null;
   try{
    if(light&&Math.max(input.width,input.height)>768){const ratio=768/Math.max(input.width,input.height);reduced=document.createElement('canvas');reduced.width=Math.max(2,Math.round(input.width*ratio));reduced.height=Math.max(2,Math.round(input.height*ratio));reduced.getContext('2d').drawImage(input,0,0,reduced.width,reduced.height);}
    // Trung tâm nhận diện dùng chung: ảnh này đã được quét (Chỉnh dáng, AI Composer, lần trước) thì dùng lại;
    // phần thiếu chạy một lượt, phần còn lại chạy nền. Bấm quét lại chỉ thử lại phần từng lỗi.
    const hub=window.RayVision;
    // v266: đã có người mà bấm quét lại nghĩa là còn thiếu ai đó: tìm mặt kỹ hơn, không trả lại kết quả cũ.
    if(hub?.ensure&&source)try{const found=await hub.ensure(source,BEAUTY_ASSETS.kinds,{light,retry:true,again:BEAUTY.people.length>0,notify:message=>{if(id===BEAUTY.job)beautyMessage(message);}});if(found.maps||found.faces.length||!BEAUTY_ASSETS.kinds.includes('segment'))return found;}catch{/* Đường nhận diện cũ vẫn dùng được. */}
    return await detect(reduced||input,id);
   }finally{
    if(reduced)reduced.width=reduced.height=0;
    if(id===BEAUTY.job){
     beautyWorkerStop();const main=BEAUTY.main;BEAUTY.main=null;BEAUTY.mainRun=null;
     if(main)try{await(await main).close();}catch{}
    }
   }
  };
  if(typeof beautyAssignPeople==='function'){
   const assign=beautyAssignPeople;
   // v269: in a group, hair goes to the head it grows from, along its own strands. Any fault leaves the owners as they were.
   const partHair=()=>{
    const m=BEAUTY.maps,people=BEAUTY.people,Owner=window.RayHairOwner;if(!Owner||!source||people.length<2||!m?.hairOwners||!m.hair)return;
    let canvas;try{
     const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height,q=Math.min(1,Owner.PHOTO/Math.max(w,h));if(!(w>1&&h>1))return;
     canvas=document.createElement('canvas');canvas.width=Math.max(2,Math.round(w*q));canvas.height=Math.max(2,Math.round(h*q));
     const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(source,0,0,canvas.width,canvas.height);
     const owners=Owner.assign(m,people,c.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height,m.hairOwners);if(!owners)return;
     const hits=people.map(()=>0),peaks=people.map(()=>0);for(let k=0;k<owners.length;k++){const i=owners[k]-1;if(i<0)continue;hits[i]+=m.hair[k]/255;if(m.hair[k]>peaks[i])peaks[i]=m.hair[k];}
     m.hairOwners=owners;people.forEach((p,i)=>{if(p.ready)p.ready={...p.ready,hair:hits[i]>=4&&peaks[i]>=32};});BEAUTY.ready.hair=people.some(p=>p.ready?.hair);
    }catch{/* the first parting stands */}finally{if(canvas)canvas.width=canvas.height=0;}
   };
   beautyAssignPeople=function(...args){
    const result=assign.apply(this,args),request=scanRequest;partHair();
    // A fresh group scan defaults to the leftmost face. A cap-wearing person
    // can have no hair matte while the foreground person's hair is ready.
    // Keep existing/explicit selections; only improve that first default.
    if(!BEAUTY.busy||!request||request.id!==BEAUTY.job||request.image!==source||request.category!=='hair'||document.querySelector('.beauty-categories .active')?.dataset.category!=='hair'||!request.firstPeople||BEAUTY.people[BEAUTY.selected]?.ready?.hair)return result;
    let best=-1,area=-1;
    BEAUTY.people.forEach((person,index)=>{if(!person.ready?.hair)return;const size=person.g?.w*person.g?.h,score=Number.isFinite(size)?size:0;if(score>area){best=index;area=score;}});
    if(best>=0){BEAUTY.selected=best;BEAUTY.values=BEAUTY.people[best].values;}
    return result;
   };
  }
  const scan=document.getElementById('beautyScan'),scanPhoto=scan.onclick;let starting=false;
  scan.onclick=async function(e){
   if(starting||!source||BEAUTY.busy)return;starting=true;const image=source;scan.disabled=true;
   const before=BEAUTY.people.length;
   try{
    await window.RaySession?.saveDraft(false);if(source!==image)return;const result=await scanPhoto.call(this,e),now=BEAUTY.people.length;
    // Dòng trạng thái ở đầu bảng thường đã cuộn khuất: nói kết quả tìm lại ngay trên ảnh.
    if(before&&source===image)window.parent?.BuongToiHost?.toast?.(now>before?'Tìm thêm được '+(now-before)+' người.':'Đã tìm kỹ lại, vẫn thấy '+now+' người.');
    return result;
   }finally{starting=false;beautyUI();}
  };
  // v266: nút tìm lại nằm ngay cạnh danh sách người, đúng chỗ nhận ra là còn thiếu ai đó.
  const title=document.querySelector?.('.beauty-people-title');let findMore=null;
  if(title?.after){findMore=document.createElement('button');findMore.type='button';findMore.id='beautyFindMore';findMore.className='beauty-find-more';findMore.onclick=()=>scan.click();title.append(findMore);}
  const originalUI=beautyUI;
  let lastCategory,lastPerson,lastSource;let lastHairState;
  api.onCategory=key=>{
   if(BEAUTY.busy)return;
   const missingHair=key==='hair'&&!beautySelectedReady().hair,recognized=BEAUTY.people.map((p,i)=>p.ready?.hair?i+1:0).filter(Boolean),hairState=recognized.join(',')+'|'+!!BEAUTY.maps;
   scan.textContent=key==='brow'?'AI · Nhận diện khuôn mặt cho mày':key==='hair'?(missingHair&&!recognized.length?'AI · Nhận diện tóc':'AI · Nhận diện lại tóc'):(BEAUTY.maps||BEAUTY.faces.length?'AI · Nhận diện lại':'AI · Nhận diện da, tóc và mặt');
   if(source&&missingHair&&(lastCategory!==key||lastPerson!==BEAUTY.selected||lastSource!==source||lastHairState!==hairState))beautyMessage(recognized.length?'Đã nhận diện tóc của Người '+recognized.join(', Người ')+'. Chọn ảnh nhỏ của người muốn nhuộm rồi chọn màu và kéo Độ phủ màu tóc.':(BEAUTY.faces.length&&!BEAUTY.maps?'Lần quét khuôn mặt chưa nhận diện vùng tóc.':BEAUTY.people.length>1?'Chưa xác định rõ tóc của người đang chọn.':'Chưa xác định rõ vùng tóc.')+' Bấm “AI · Nhận diện tóc” để quét tóc trước khi chọn màu.');
   lastCategory=key;lastPerson=BEAUTY.selected;lastSource=source;lastHairState=hairState;
  };
  beautyUI=function(){originalUI();if(findMore){findMore.disabled=!source||BEAUTY.busy;findMore.textContent=BEAUTY.busy?'Đang tìm…':'Thiếu người? Tìm lại';}api.onCategory(document.querySelector('.beauty-categories .active')?.dataset.category);};
 };
 return api;
});
