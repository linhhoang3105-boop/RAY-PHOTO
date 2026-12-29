/* v246 · Ghi rõ phần AI đã làm trên ảnh lưu ra.
 *
 * Ảnh JPEG/PNG do RAY lưu được kèm một đoạn XMP mà máy đọc được: AI đã tham gia ở khâu nào và loại nội dung theo bảng mã
 * Digital Source Type của IPTC. Điểm ảnh không đổi: đoạn này chỉ chèn vào đầu tệp. Ảnh mở vào đã mang dấu AI (của RAY hay
 * của app khác) thì ảnh lưu ra giữ dấu đó.
 *
 * Ba mức:
 *  made      AI vẽ ra điểm ảnh mới (nền sau khi xóa người, nét mặt dựng lại)   → compositeWithTrainedAlgorithmicMedia
 *  composite AI tách rồi ghép ảnh có thật (thay nền, ghép người)               → composite
 *  helped    AI tìm mặt, người, tóc, vùng sáng để chỉnh ảnh gốc                → algorithmicallyEnhanced
 *
 * Nhãn chữ nhìn thấy được là lựa chọn của người dùng, giữ trên máy (khóa ray-ai-label).
 */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.RayAiMark=api;})(typeof globalThis!=='undefined'?globalThis:this,root=>{
 'use strict';
 const VERSION=1,KEY='ray-ai-label',LABEL='Ảnh có chỉnh bằng AI',LABEL_EN='Edited with AI',URI='http://cv.iptc.org/newscodes/digitalsourcetype/';
 // Tên mã nằm trong tệp ảnh nên viết không dấu; tên hiện trên màn hình là tiếng Việt.
 const TOOLS=Object.freeze({
  remove:{name:'Xóa người',kind:'made'},face:{name:'Làm nét mặt',kind:'made'},
  background:{name:'Thay nền',kind:'composite'},people:{name:'Ghép người',kind:'composite'},
  rescue:{name:'Cứu sáng',kind:'helped'},sharp:{name:'Chữa rung, cứu nét',kind:'helped'},makeup:{name:'Makeup',kind:'helped'},hair:{name:'Đổi tóc',kind:'helped'},
  body:{name:'Chỉnh dáng',kind:'helped'},blur:{name:'Xóa phông',kind:'helped'},sun:{name:'Nắng quanh người',kind:'helped'},skin:{name:'Da hồng hào',kind:'helped'},
 });
 const ORDER=Object.keys(TOOLS),SOURCES=['algorithmicallyEnhanced','composite','compositeSynthetic','compositeWithTrainedAlgorithmicMedia','trainedAlgorithmicMedia'];
 const on=v=>Number.isFinite(+v)&&Math.abs(+v)>.001;

 /** Các khâu có AI trong một bản chỉnh (RaySession.snapshot()). */
 function used(snap){
  const found=new Set();if(!snap)return[];
  const layers=(snap.layers||[]).filter(l=>l&&l.enabled!==false),sheets=[snap.p,...layers.map(l=>l.p)].filter(Boolean);
  if(layers.some(l=>l.aiComposer))found.add('rescue');
  for(const p of sheets){
   if(p.rayRecovery&&on(p.rayRecoveryAmount??1)||+p.rescueFace>.001)found.add('rescue');
   if(p.rayFaceAI&&on(p.rayFaceAIAmount??1))found.add('face');
   if(p.rayFrameAI&&on(p.rayFrameAIAmount??1))found.add('sharp');
   if(on(p.rayBlur)&&(!+p.rayBlurStyle||+p.rayBlurStyle===3))found.add('blur');
   if(on(p.rayRim)||on(p.rayShaft)||on(p.rayTia)&&on(p.rayTiaFront??1))found.add('sun');
   if(on(p.rosySkin))found.add('skin');
  }
  const r=snap.removal,docs=[r,...Object.values(r?.targetDocuments||{})];if(docs.some(d=>d?.patches?.some(x=>x&&x.engine!=='erase'&&x.engine!=='patch')))found.add('remove');
  const c=snap.compose;if(c?.background?.enabled)found.add('background');if(c?.people?.some(p=>p&&!p.hidden))found.add('people');
  const values=(snap.beauty?.people?.length?snap.beauty.people:[snap.beauty]).map(p=>p?.values).filter(Boolean);
  if(values.some(v=>['hair','hairVolume','hairExtend','hairCurl','hairStraight'].some(k=>on(v[k]))))found.add('hair');
  if(snap.makeupLab?.faces?.length||values.some(v=>['skin','smooth','lip','blush','brow'].some(k=>on(v[k]))))found.add('makeup');
  if(root.RAY_FILTER_SET!=='curated'&&(snap.body?.some(b=>on(b.size)||on(b.wid)||on(b.len)||on(b.push))||snap.bodyProfiles?.profiles?.length))found.add('body');
  return ORDER.filter(id=>found.has(id));
 }
 const stronger=(a,b)=>SOURCES.indexOf(a)>=SOURCES.indexOf(b)?a:b;
 function sourceOf(tools){if(tools.some(id=>TOOLS[id]?.kind==='made'))return SOURCES[3];if(tools.some(id=>TOOLS[id]?.kind==='composite'))return SOURCES[1];return tools.length?SOURCES[0]:null;}
 const merge=(a,b)=>a&&b?{tools:ORDER.filter(id=>a.tools.includes(id)||b.tools.includes(id)),source:stronger(a.source,b.source)}:a||b||null;
 /** Dấu cho ảnh sắp lưu: những khâu vừa làm, cộng dấu có sẵn của ảnh mở vào. Trả về null khi không có AI. */
 const info=(tools,kept=null)=>merge(tools.length?{tools:ORDER.filter(id=>tools.includes(id)),source:sourceOf(tools)}:null,kept);
 const names=tools=>tools.map(id=>TOOLS[id]?.name).filter(Boolean);
 /** Nội dung do AI tạo hoặc ghép: loại nên ghi nhãn khi đăng lên mạng. */
 const notable=mark=>!!mark&&SOURCES.indexOf(mark.source)>0;

 /* ---------- Đọc, ghi XMP ---------- */
 const bytes=text=>new TextEncoder().encode(text);
 function packet(mark){return'<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" xmlns:ray="urn:rayphoto:ns:1.0/" xmp:CreatorTool="RAY PHOTO" Iptc4xmpExt:DigitalSourceType="'+URI+mark.source+'" ray:AiEdited="True" ray:AiTools="'+mark.tools.join(' ')+'"/></rdf:RDF></x:xmpmeta><?xpacket end="w"?>';}
 let table=null;function crc(...parts){if(!table){table=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xEDB88320^c>>>1:c>>>1;table[i]=c>>>0;}}let c=0xFFFFFFFF;for(const part of parts)for(const b of part)c=table[(c^b)&255]^c>>>8;return(c^0xFFFFFFFF)>>>0;}
 const u32=n=>new Uint8Array([n>>>24&255,n>>>16&255,n>>>8&255,n&255]);
 // v256: ảnh có dấu AI từng là tệp ghép từ năm mảnh, trong đó hai mảnh trỏ về tệp cũ; ảnh không dùng AI thì là một khối. iPhone
 // phải giữ cả tệp cũ rồi nối lại mỗi lần xem, cất vào kho, chia sẻ. Nay chép thành một khối liền, từng byte như trước.
 const solid=async(parts,type)=>{const all=await Promise.all(parts.map(async part=>part instanceof Uint8Array?part:new Uint8Array(await part.arrayBuffer()))),out=new Uint8Array(all.reduce((n,part)=>n+part.length,0));let at=0;for(const part of all){out.set(part,at);at+=part.length;}return new Blob([out],{type});};
 /** Chèn dấu vào đầu tệp. Không giải nén lại ảnh; loại tệp khác thì trả lại nguyên tệp. */
 async function write(blob,mark){
  if(!mark||!blob?.size)return blob;const head=new Uint8Array(await blob.slice(0,64).arrayBuffer()),body=bytes(packet(mark));
  if(head[0]===0xFF&&head[1]===0xD8){
   const at=head[2]===0xFF&&head[3]===0xE0?4+(head[4]<<8|head[5]):2,name=bytes('http://ns.adobe.com/xap/1.0/\0'),length=2+name.length+body.length;if(length>65535||at>=blob.size)return blob;
   return solid([blob.slice(0,at),new Uint8Array([0xFF,0xE1,length>>8,length&255]),name,body,blob.slice(at)],blob.type||'image/jpeg');
  }
  if(head[0]===0x89&&head[1]===0x50&&head[2]===0x4E&&head[3]===0x47){
   const type=bytes('iTXt'),data=new Uint8Array([...bytes('XML:com.adobe.xmp'),0,0,0,0,0,...body]);
   return solid([blob.slice(0,33),u32(data.length),type,data,u32(crc(type,data)),blob.slice(33)],blob.type||'image/png');
  }
  return blob;
 }
 /** Dấu AI có sẵn trong tệp mở vào, của RAY hoặc của app khác. */
 async function read(blob){
  try{
   if(!blob?.size||blob.type?.startsWith('video/'))return null;const HEAD=262144,TAIL=65536,parts=[blob.slice(0,HEAD)];if(blob.size>HEAD)parts.push(blob.slice(Math.max(HEAD,blob.size-TAIL)));
   for(const part of parts){
    const text=new TextDecoder('latin1').decode(await part.arrayBuffer()),type=/digitalsourcetype\/(\w+)/i.exec(text)?.[1],source=SOURCES.find(s=>s.toLowerCase()===type?.toLowerCase());
    if(source)return{source,tools:(/AiTools="([\w ]*)"/.exec(text)?.[1]||'').split(' ').filter(id=>Object.hasOwn(TOOLS,id))};
   }
  }catch{}
  return null;
 }
 let opened=Promise.resolve(null);
 /** Gọi khi mở một ảnh vào trình chỉnh; kept() trả lại dấu của ảnh đang mở. */
 function open(file){opened=read(file);return opened;}
 const kept=()=>opened;

 /* ---------- Nhãn chữ trên ảnh ---------- */
 const store=()=>{try{return root.localStorage;}catch{return null;}};
 const labelled=()=>{try{return store()?.getItem(KEY)==='1';}catch{return false;}};
 function setLabelled(value){try{value?store()?.setItem(KEY,'1'):store()?.removeItem(KEY);}catch{}}
 function draw(canvas,language=root.RayI18n?.language){
  const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height,size=Math.max(11,Math.round(Math.min(W,H)*.026)),text=language==='en'?LABEL_EN:LABEL,pad=size*.62,gap=size*.9;
  c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';c.filter='none';c.shadowBlur=0;c.shadowColor='transparent';c.font='600 '+size+"px 'BT Sans',system-ui,sans-serif";c.textAlign='left';c.textBaseline='middle';
  const w=c.measureText(text).width+pad*2,h=size*1.9,x=gap,y=gap,r=h/2;c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
  c.fillStyle='rgba(13,14,16,.62)';c.fill();c.fillStyle='#fff';c.fillText(text,x+pad,y+h*.53);c.restore();return{x,y,width:w,height:h};
 }
 return{VERSION,KEY,merge,LABEL,LABEL_EN,TOOLS,SOURCES,used,sourceOf,info,names,notable,packet,write,read,open,kept,labelled,setLabelled,draw};
});
