// v212: xem thử chạy liền, dựng video đủ từng khung, nhận ra ảnh tĩnh của Live Photo.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {createCanvas}=require('@napi-rs/canvas');
const M=require('../dist/booth-media.js'),Mp4=require('../dist/mp4-writer.js');M.setCanvasFactory(createCanvas);

// Nén H.264 thật bằng ffmpeg rồi tách từng khung, giống thứ VideoEncoder trả về.
function encoded(count,fps=30){
 const c=createCanvas(64,48),x=c.getContext('2d'),raw=[];for(let i=0;i<count;i++){x.fillStyle=`rgb(${i*8},40,60)`;x.fillRect(0,0,64,48);raw.push(Buffer.from(x.getImageData(0,0,64,48).data));}
 const r=spawnSync('ffmpeg',['-v','error','-f','rawvideo','-pix_fmt','rgba','-s','64x48','-r',String(fps),'-i','pipe:0','-c:v','libx264','-bf','0','-g','10','-x264-params','aud=0:scenecut=0','-pix_fmt','yuv420p','-f','h264','pipe:1'],{input:Buffer.concat(raw),maxBuffer:1e7});assert.equal(r.status,0,r.stderr.toString());
 const b=r.stdout,nals=[];let at=-1;for(let i=0;i+3<=b.length;i++)if(b[i]===0&&b[i+1]===0&&b[i+2]===1){if(at>=0)nals.push(b.subarray(at,b[i-1]===0?i-1:i));at=i+3;i+=2;}nals.push(b.subarray(at));
 const sps=nals.find(n=>(n[0]&31)===7),pps=nals.find(n=>(n[0]&31)===8),len=n=>[n.length>>8,n.length&255],samples=[];
 for(const n of nals){const t=n[0]&31;if(t!==1&&t!==5)continue;const data=new Uint8Array(n.length+4);new DataView(data.buffer).setUint32(0,n.length);data.set(n,4);samples.push({data,time:Math.round(samples.length*1e6/fps),key:t===5});}
 return{samples,fps,codec:'avc1.64000a',width:64,height:48,description:Uint8Array.from([1,sps[1],sps[2],sps[3],255,225,...len(sps),...sps,1,...len(pps),...pps])};
}
const bytes=async blob=>Buffer.from(await blob.arrayBuffer());
function probe(input,entries){const r=spawnSync('ffprobe',['-v','error','-show_entries',entries,'-of','json','pipe:0'],{input});assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stderr.toString(),'');return JSON.parse(r.stdout);}

test('the MP4 writer produces a clean H.264 file: every frame, even spacing, real duration, keyframes marked',async()=>{
 const video=encoded(24),file=await bytes(Mp4.build(video)),info=probe(file,'stream=codec_name,width,height,duration,nb_frames,avg_frame_rate:packet=pts_time,flags'),s=info.streams[0];
 assert.deepEqual([s.codec_name,s.width,s.height,s.nb_frames,s.avg_frame_rate],['h264',64,48,'24','30/1']);assert.ok(Math.abs(s.duration-.8)<.001);
 info.packets.forEach((p,i)=>{assert.ok(Math.abs(p.pts_time-i/30)<.0005);assert.equal(p.flags.startsWith('K'),i%10===0);});
 const raw=spawnSync('ffmpeg',['-v','error','-xerror','-i','pipe:0','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{input:file,maxBuffer:1e7});assert.equal(raw.stderr.toString(),'');assert.equal(raw.stdout.length,24*64*48*3);assert.ok(raw.stdout.at(-3)>raw.stdout[0]+100);
 assert.ok(file.indexOf('moov')<file.indexOf('mdat'),'mở được ngay khi chưa tải hết');
});
test('frames that arrive in coding order keep their display time',async()=>{
 const video=encoded(4),t=video.samples.map(s=>s.time);[0,2,1,3].forEach((k,i)=>video.samples[i].time=t[k]);
 const info=probe(await bytes(Mp4.build(video)),'packet=pts_time');assert.deepEqual(info.packets.map(p=>Math.round(p.pts_time*30)),[0,2,1,3]);
 assert.throws(()=>Mp4.build({...video,samples:[]}),/khung hình/);assert.throws(()=>Mp4.build({...video,description:null}),/H\.264/);
});

function withEncoder(run,{fail=-1,support=()=>true}={}){
 const source=encoded(12),log={configs:[],keys:[],stamps:[],closed:0,frames:0};
 class VideoEncoder{
  static async isConfigSupported(c){log.configs.push(c.codec);return{supported:support(c.codec)};}
  constructor({output,error}){this.output=output;this.error=error;this.state='unconfigured';this.encodeQueueSize=0;this.n=0;}
  configure(c){this.state='configured';this.config=c;}
  encode(frame,{keyFrame}){log.keys.push(keyFrame);log.stamps.push(frame.timestamp);if(this.n===fail)return this.error(new Error('bộ nén hỏng'));const s=source.samples[this.n%12],i=this.n++;this.output({byteLength:s.data.length,timestamp:frame.timestamp,type:keyFrame?'key':'delta',copyTo:b=>b.set(s.data)},i?{}:{decoderConfig:{description:source.description}});}
  async flush(){}close(){this.state='closed';log.closed++;}
 }
 class VideoFrame{constructor(c,{timestamp}){this.timestamp=timestamp;log.frames++;}close(){log.frames--;}}
 Object.assign(globalThis,{VideoEncoder,VideoFrame,RayMp4:Mp4});return Promise.resolve(run(log)).finally(()=>{delete globalThis.VideoEncoder;delete globalThis.VideoFrame;delete globalThis.RayMp4;});
}
const noRecorder=class{static isTypeSupported(){return false;}};
test('exact export asks for every frame once, at its middle, and never waits for the clock',()=>withEncoder(async log=>{
 const c=createCanvas(64,48),times=[],progress=[],out=await M.record(c,{exact:true,Recorder:noRecorder,duration:2.5,renderAt:async(t,mode)=>{assert.equal(mode.exact,true);times.push(t);},onProgress:(t,d)=>progress.push(t/d)});
 assert.equal(times.length,75);times.forEach((t,i)=>assert.ok(Math.abs(t-(i+.5)/30)<1e-9));assert.deepEqual([out.ext,out.mime,out.fps,out.duration,out.exact],['mp4','video/mp4',30,2.5,true]);
 assert.deepEqual(log.keys.map((k,i)=>k?i:-1).filter(i=>i>=0),[0,60]);assert.equal(log.stamps[30],1e6);assert.equal(log.frames,0,'khung nào cũng được giải phóng');assert.equal(log.closed,1);assert.equal(progress.at(-1),1);
 assert.equal(probe(await bytes(out.blob),'stream=nb_frames').streams[0].nb_frames,'75');
}));
test('exact export stops at once, falls back to the recorder when the encoder breaks, and leaves the video editor alone',async()=>{
 await withEncoder(async()=>{const stop=new AbortController();let n=0;await assert.rejects(M.record(createCanvas(64,48),{exact:true,signal:stop.signal,Recorder:noRecorder,duration:5,renderAt:async()=>{if(++n===4)stop.abort();}}),{name:'AbortError'});assert.equal(n,4);});
 await withEncoder(async log=>{let why;await assert.rejects(M.record(createCanvas(64,48),{exact:true,Recorder:noRecorder,duration:1,renderAt:async()=>{},onFallback:e=>why=e.message}),/chưa hỗ trợ xuất video/);assert.equal(why,'bộ nén hỏng');assert.equal(log.closed,1);},{fail:3});
 await withEncoder(async log=>{await assert.rejects(M.record(createCanvas(64,48),{Recorder:noRecorder,duration:1,renderAt:async()=>{}}),/chưa hỗ trợ/);assert.equal(log.configs.length,0);});
 await withEncoder(async()=>{assert.equal((await M.exactConfig(1440,1920,30)).codec,'avc1.640033');assert.equal((await M.exactConfig(810,1080,30)).codec,'avc1.640028');});
 await withEncoder(async()=>assert.equal(await M.exactConfig(1440,1920,30),null),{support:()=>false});assert.equal(await M.exactConfig(1440,1920,30),null);
});

function clip({fps=15,duration=3,blocked=false}={}){
 const v=createCanvas(64,48),on=new Map(),log={seeks:[],plays:0,pauses:0};let now=0,waiting=[],shown=-1;const frame=t=>Math.floor(t*fps+1e-6)/fps;
 Object.assign(v,{videoWidth:64,videoHeight:48,duration,readyState:2,seeking:false,paused:true,playbackRate:1,play(){log.plays++;if(blocked)return Promise.reject(new Error('blocked'));v.paused=false;return Promise.resolve();},pause(){if(!v.paused)log.pauses++;v.paused=true;},
  requestVideoFrameCallback(fn){waiting.push(fn);return waiting.length;},cancelVideoFrameCallback(){waiting=[];},addEventListener(t,f){on.set(t,f);},removeEventListener(t){on.delete(t);}});
 // Trình duyệt không báo khung mới khi tua mà hình vẫn là khung cũ.
 Object.defineProperty(v,'currentTime',{get:()=>now,set(t){log.seeks.push(t);now=t;v.seeking=true;setImmediate(()=>{v.seeking=false;on.get('seeked')?.();const f=frame(t);if(f!==shown){shown=f;const list=waiting;waiting=[];for(const fn of list)fn(0,{mediaTime:f});}});}});
 return{v,log,move:t=>{now=t;}};
}
test('stepping through a slow Live Photo skips seeks that would land on the frame already shown',async()=>{
 const {v,log}=clip({fps:15}),source=new M.VideoSource(v,'blob:x');let fresh=0;
 for(let i=0;i<60;i++)if(await source.drawAt((i+.5)/30,64,{exact:true}))fresh++;
 assert.ok(Math.abs(source.gap-1/15)<.002);assert.ok(fresh>=30&&fresh<=32,String(fresh));assert.ok(log.seeks.length<=33,'khung lặp không phải tua: '+log.seeks.length);
 assert.equal(await source.drawAt(.01,64,{exact:true}),true,'lặp lại từ đầu thì phải tua về');
});
test('preview lets the video run, seeks only on a loop, and reports a phone that refuses to autoplay',async()=>{
 const {v,log,move}=clip(),source=new M.VideoSource(v,'blob:x'),mode={playing:true,speed:1,span:3};
 assert.equal(source.follow(0,64,mode),true);await new Promise(setImmediate);for(let t=.03;t<2.9;t+=.03){move(t+.05);assert.equal(source.follow(t,64,mode),true);}
 assert.equal(log.seeks.length,0);assert.equal(log.plays,1);assert.equal(source.follow(2.88,64,mode),false,'chưa có hình mới thì không vẽ lại');
 assert.equal(source.follow(.02,64,mode),false,'đang tua thì giữ hình cũ, không chờ');assert.deepEqual(log.seeks,[.02]);await new Promise(setImmediate);assert.equal(source.follow(.03,64,mode),true);
 source.follow(.05,64,{...mode,playing:false});assert.equal(v.paused,true);
 const stuck=new M.VideoSource(clip({blocked:true}).v,'blob:y');stuck.follow(0,64,mode);await new Promise(setImmediate);assert.equal(stuck.blocked,true);
});

const maker=tags=>{const b=Buffer.alloc(16+tags.length*12);b.write('Apple iOS\0','latin1');b[11]=1;b.write('MM',12);b.writeUInt16BE(tags.length,14);tags.forEach((t,i)=>b.writeUInt16BE(t,16+i*12));return b;};
test('a Live Photo still is recognised by its pairing tag; ordinary and foreign photos are not',async()=>{
 const photo=(body,type='image/jpeg',name='IMG_1.JPG')=>new File([Buffer.from([255,216,255,225]),Buffer.from('Exif Apple iPhone A '),body,Buffer.alloc(200)],name,{type});
 assert.equal(await M.isLiveStill(photo(maker([1,3,0x11,0x14]))),true);assert.equal(await M.isLiveStill(photo(maker([1,0x11]),'','IMG_1.HEIC')),true);
 assert.equal(await M.isLiveStill(photo(maker([1,3,0x14]))),false);assert.equal(await M.isLiveStill(photo(Buffer.from('Canon'))),false);assert.equal(await M.isLiveStill(photo(maker([0x11]),'image/png','a.png')),false);assert.equal(await M.isLiveStill({type:'image/jpeg'}),false);
});
