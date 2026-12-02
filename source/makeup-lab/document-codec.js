/* Portable logical Makeup Lab document. Pixels here are semantic alpha masks,
 * never a flattened photo; every authored tool remains editable. */
function createRayLabDocumentCodec({validateFace,makeCanvas}={}){
 const KIND='ray-makeup-lab',VERSION=1,MASK_KEYS=['face','body','all','protection','hair','hairSoft','cover'],MAX_PIXELS=1048576;
 const fail=message=>{throw new Error('Makeup Lab: '+message);};
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.prototype.toString.call(x)==='[object Object]';
 const only=(x,keys)=>{if(!obj(x)||Object.keys(x).some(k=>!keys.includes(k)))fail('trường dữ liệu không hợp lệ.');};
 const finite=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
 const dimension=x=>Number.isInteger(x)&&x>=1&&x<=100000;
 const json=x=>JSON.parse(JSON.stringify(x));
 function masks(value){
  if(value==null)return null;only(value,['width','height',...MASK_KEYS]);const{width,height}=value,n=width*height;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||n>MAX_PIXELS)fail('mặt nạ quá lớn.');const out={width,height};
  for(const key of MASK_KEYS){const a=value[key];if(a==null){if(['face','body','all','protection'].includes(key))fail('thiếu mặt nạ da.');continue;}
   if(!(ArrayBuffer.isView(a)&&a.BYTES_PER_ELEMENT===1&&a.length===n)||!['[object Uint8Array]','[object Uint8ClampedArray]'].includes(Object.prototype.toString.call(a)))fail('mặt nạ không hợp lệ.');out[key]=new Uint8Array(a);}
  return out;
 }
 function validate(input){
  only(input,['kind','version','engine','width','height','faces','selectedId','nextFaceId','master','tab','side','finishRegion','segmentation','scope']);
  if(input.kind!==KIND||input.version!==VERSION||input.engine!=='5.90'||!dimension(input.width)||!dimension(input.height)||input.width*input.height>268435456)fail('định dạng/kích thước không hợp lệ.');
  if(input.scope!==undefined&&input.scope!=='full')fail('phạm vi makeup không được hỗ trợ.');
  if(!Array.isArray(input.faces)||input.faces.length>40)fail('quá nhiều khuôn mặt.');
  // The original Lab codec applies its per-tool bounds after cross-realm JSON
  // metadata is reconstructed in this module's realm. Typed mask bytes stay out.
  const text=JSON.stringify(input.faces);if(text.length>16*1024*1024)fail('thông số quá lớn.');
  const faces=JSON.parse(text).map(f=>validateFace?validateFace(f):f);if(new Set(faces.map(f=>f.id)).size!==faces.length)fail('mã người trùng.');
  if(!finite(input.master??100,0,100))fail('cường độ không hợp lệ.');
  const tab=typeof input.tab==='string'&&input.tab.length<40?input.tab:'finish',side=['both','left','right'].includes(input.side)?input.side:'both',finishRegion=typeof input.finishRegion==='string'&&input.finishRegion.length<40?input.finishRegion:'face';
  return {kind:KIND,version:VERSION,engine:'5.90',...(input.scope===undefined?{}:{scope:input.scope}),width:input.width,height:input.height,faces,selectedId:faces.some(f=>f.id===input.selectedId)?input.selectedId:faces[0]?.id??null,nextFaceId:Number.isInteger(input.nextFaceId)&&input.nextFaceId>0&&input.nextFaceId<1000000?input.nextFaceId:faces.length+1,master:input.master??100,tab,side,finishRegion,segmentation:masks(input.segmentation)};
 }
 // v147: mặt nạ da đo theo cỡ khung Makeup (điện thoại tới 960×1280 từ v143, máy tính 1440 px) có thể vượt 1.048.576 điểm.
 // Trước đây Xong / Lưu / Nhuộm tóc báo "mặt nạ quá lớn" và không gửi được. Nay thu nhỏ đều (giữ tỉ lệ) cho vừa: mặt nạ luôn
 // được vẽ co giãn theo cỡ dựng, nên trang điểm gần như không đổi.
 function encodeMasks(seg){
  if(!seg)return null;const W0=seg.width,H0=seg.height;if(!Number.isInteger(W0)||!Number.isInteger(H0)||W0<1||H0<1)fail('mặt nạ quá lớn.');
  let width=W0,height=H0;if(width*height>MAX_PIXELS){const k=Math.sqrt(MAX_PIXELS/(W0*H0));width=Math.max(1,Math.floor(W0*k));height=Math.max(1,Math.floor(H0*k));while(width*height>MAX_PIXELS){if(width>=height)width--;else height--;}}
  const scaled=width!==W0||height!==H0,make=typeof makeCanvas==='function'?makeCanvas:(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;},out={width,height};
  for(const key of MASK_KEYS){const c=seg[key];if(!c)continue;let src=c;
   if(scaled){src=make(width,height);const g=src.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(c,0,0,width,height);}
   try{const d=src.getContext('2d').getImageData(0,0,width,height).data,a=new Uint8Array(width*height);for(let i=0;i<a.length;i++)a[i]=d[i*4+3];out[key]=a;}finally{if(scaled)src.width=src.height=0;}}
  return masks(out);
 }
 function decodeMasks(value){
  const src=masks(value);if(!src)return null;if(typeof makeCanvas!=='function')fail('thiếu bộ dựng mặt nạ.');const out={width:src.width,height:src.height};
  for(const key of MASK_KEYS){if(!src[key])continue;const c=makeCanvas(src.width,src.height),ctx=c.getContext('2d'),im=ctx.createImageData(src.width,src.height);for(let i=0;i<src[key].length;i++){const k=i*4;im.data[k]=im.data[k+1]=im.data[k+2]=255;im.data[k+3]=src[key][i];}ctx.putImageData(im,0,0);out[key]=c;}return out;
 }
 function remap(input,W,H,op){
  const d=validate(input),m=op?.matrix,nw=op?.width,nh=op?.height;
  if(!dimension(W)||!dimension(H)||d.width!==W||d.height!==H||!dimension(nw)||!dimension(nh)||!Array.isArray(m)||m.length!==6||m.some(v=>!Number.isFinite(v)))fail('phép xoay/cắt không hợp lệ.');
  const det=m[0]*m[3]-m[1]*m[2];if(Math.abs(det)<1e-9)fail('phép biến đổi suy biến.');
  const point=p=>({...p,x:(m[0]*p.x*W+m[2]*p.y*H+m[4])/nw,y:(m[1]*p.x*W+m[3]*p.y*H+m[5])/nh}),vector=p=>({x:(m[0]*p.x*W+m[2]*p.y*H)/nw,y:(m[1]*p.x*W+m[3]*p.y*H)/nh});
  function borders(value){if(!value)return;value.skinEdits=(value.skinEdits||[]).map(point);value.regionEdits=Object.fromEntries(Object.entries(value.regionEdits||{}).map(([k,p])=>[k,vector(p)]));}
  for(const f of d.faces){f.raw=f.raw.map(point);f.landmarks=f.landmarks.map(point);borders(f);for(const save of Object.values(f.stepSaves||{}))if(save.kind==='faceBorder')borders(save);}
  const seg=d.segmentation;if(seg){const ratio=Math.min(1,Math.sqrt(MAX_PIXELS/(nw*nh)),Math.max(seg.width/W,seg.height/H)),sw=Math.max(1,Math.round(nw*ratio)),sh=Math.max(1,Math.round(nh*ratio)),out={width:sw,height:sh};
   for(const key of MASK_KEYS){if(!seg[key])continue;const a=out[key]=new Uint8Array(sw*sh);for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){const nx=(x+.5)*nw/sw-m[4],ny=(y+.5)*nh/sh-m[5],ox=(m[3]*nx-m[2]*ny)/det,oy=(-m[1]*nx+m[0]*ny)/det;if(ox<0||oy<0||ox>=W||oy>=H)continue;a[y*sw+x]=seg[key][Math.min(seg.height-1,Math.floor(oy/H*seg.height))*seg.width+Math.min(seg.width-1,Math.floor(ox/W*seg.width))];}}d.segmentation=out;}
  d.width=nw;d.height=nh;
  d.faces=d.faces.filter(f=>{const xs=f.raw.map(p=>p.x),ys=f.raw.map(p=>p.y);return Math.max(...xs)>0&&Math.min(...xs)<1&&Math.max(...ys)>0&&Math.min(...ys)<1;});
  // Cropped-away manual dabs must disappear, not jump to the new image edge.
  for(const f of d.faces){f.skinEdits=f.skinEdits.filter(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);for(const save of Object.values(f.stepSaves||{}))if(save.kind==='faceBorder')save.skinEdits=save.skinEdits.filter(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);}
  return validate(d);
 }
 return {KIND,VERSION,MASK_KEYS,MAX_PIXELS,validate,clone:validate,encodeMasks,decodeMasks,remap};
}
