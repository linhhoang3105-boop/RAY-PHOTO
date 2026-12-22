/* Gói các khung hình đã nén (H.264 hoặc VP9) thành tệp MP4 ngay trên máy: moov đứng trước, một mạch dữ liệu. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayMp4=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const SCALE=90000,text=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
 const u8=(...v)=>Uint8Array.from(v),u16=(...v)=>{const b=new Uint8Array(v.length*2),d=new DataView(b.buffer);v.forEach((x,i)=>d.setUint16(i*2,x));return b;},u32=(...v)=>{const b=new Uint8Array(v.length*4),d=new DataView(b.buffer);v.forEach((x,i)=>d.setUint32(i*4,x>>>0));return b;};
 function join(parts){let n=0;for(const p of parts)n+=p.length;const out=new Uint8Array(n);n=0;for(const p of parts){out.set(p,n);n+=p.length;}return out;}
 const box=(type,...parts)=>{const body=join(parts);return join([u32(body.length+8),text(type),body]);};
 const full=(type,version,flags,...parts)=>box(type,u32(version<<24|flags),...parts);
 const MATRIX=u32(0x10000,0,0,0,0x10000,0,0,0,0x40000000);
 const PRIMARIES={bt709:1,bt470bg:5,smpte170m:6,bt2020:9,smpte432:12},TRANSFER={bt709:1,smpte170m:6,linear:8,'iec61966-2-1':13,pq:16,hlg:18},MATRICES={rgb:0,bt709:1,bt470bg:5,smpte170m:6,'bt2020-ncl':9};
 // Giá trị giống nhau liền nhau gộp thành một dòng: [số khung, giá trị].
 function runs(values){const out=[];for(const v of values)if(out.length&&out.at(-1)[1]===v)out.at(-1)[0]++;else out.push([1,v]);return out;}
 function entry({codec,width,height,description,colorSpace:c={}}){
  const colour=[PRIMARIES[c?.primaries]||1,TRANSFER[c?.transfer]||1,MATRICES[c?.matrix]??1],colr=box('colr',text('nclx'),u16(...colour),u8(c?.fullRange?128:0));
  const head=[u32(0),u16(0,1),u32(0,0,0,0),u16(width,height),u32(0x480000,0x480000,0),u16(1),new Uint8Array(32),u16(24,0xffff)];
  if(/^avc/.test(codec)){if(!description?.length)throw new Error('Thiếu phần mô tả H.264.');return box('avc1',...head,box('avcC',description),colr);}
  const v=codec.split('.').map(Number);return box('vp09',...head,full('vpcC',1,0,u8(v[1]||0,v[2]||40,(v[3]||8)<<4|1<<1|(c?.fullRange?1:0),...colour),u16(0)),colr);
 }
 /** samples: [{data:Uint8Array, time: micro giây, key}] theo thứ tự nén; fps cố định. */
 function build({samples,fps,...video}){
  const n=samples.length;if(!n)throw new Error('Chưa có khung hình nào.');
  const step=Math.round(SCALE/fps),length=n*step,first=Math.min(...samples.map(s=>s.time)),shift=samples.map((s,i)=>Math.round((s.time-first)*SCALE/1e6/step)*step-i*step),keys=samples.map((s,i)=>s.key?i+1:0).filter(Boolean),{width,height}=video;
  const table=box('stbl',full('stsd',0,0,u32(1),entry(video)),full('stts',0,0,u32(1,n,step)),
   ...(shift.some(Boolean)?[full('ctts',1,0,u32(runs(shift).length,...runs(shift).flat()))]:[]),
   full('stss',0,0,u32(keys.length,...keys)),full('stsc',0,0,u32(1,1,n,1)),full('stsz',0,0,u32(0,n,...samples.map(s=>s.data.length))));
  const moov=offset=>{
   const stbl=join([table,full('stco',0,0,u32(1,offset))]);new DataView(stbl.buffer).setUint32(0,stbl.length);
   return box('moov',full('mvhd',0,0,u32(0,0,SCALE,length,0x10000),u16(0x100,0),u32(0,0),MATRIX,u32(0,0,0,0,0,0,2)),
    box('trak',full('tkhd',0,3,u32(0,0,1,0,length,0,0),u16(0,0,0,0),MATRIX,u32(width*65536,height*65536)),
     box('mdia',full('mdhd',0,0,u32(0,0,SCALE,length),u16(0x55c4,0)),full('hdlr',0,0,u32(0),text('vide'),u32(0,0,0),text('RAY PHOTO\0')),
      box('minf',full('vmhd',0,1,u16(0,0,0,0)),box('dinf',full('dref',0,0,u32(1),full('url ',0,1))),stbl))));
  };
  const ftyp=box('ftyp',text('isom'),u32(0x200),text('isomiso2'+(/^avc/.test(video.codec)?'avc1':'iso6')+'mp41')),size=samples.reduce((a,s)=>a+s.data.length,0),head=moov(0).length+ftyp.length+8;
  return new Blob([ftyp,moov(head),u32(size+8),text('mdat'),...samples.map(s=>s.data)],{type:'video/mp4'});
 }
 return{build};
});
