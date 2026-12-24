const {test}=require('node:test'),assert=require('node:assert/strict');
const {createPlayer,KEY}=require('../dist/intro.js'),Range=require('../dist/video-range.js');
test('opening videos stay 20 seconds at the sizes of the cartoon film, with a small baseline H.264 stream and fast-start metadata',()=>{
 const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
 for(const [kind,width,height]of [['portrait',768,1362],['landscape',1366,768]]){
  const file=path.join(__dirname,'../dist/assets/intro-'+kind+'.mp4'),bytes=fs.readFileSync(file),probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,codec_type,profile,width,height,pix_fmt,r_frame_rate,nb_frames','-show_entries','format=duration','-of','json',file],{encoding:'utf8'}));
  assert.ok(bytes.length<500000);assert.equal(probe.streams.length,1);const s=probe.streams[0];assert.equal(s.codec_name,'h264');assert.equal(s.profile,'Constrained Baseline');assert.equal(s.width,width);assert.equal(s.height,height);assert.equal(s.pix_fmt,'yuv420p');assert.equal(s.r_frame_rate,'24/1');assert.equal(Number(s.nb_frames),480);assert.equal(Number(probe.format.duration),20);
  const atoms=[];for(let pos=0;pos+8<=bytes.length;){const size=bytes.readUInt32BE(pos);atoms.push(bytes.toString('ascii',pos+4,pos+8));if(size<8)break;pos+=size;}assert.ok(atoms.indexOf('moov')>=0&&atoms.indexOf('moov')<atoms.indexOf('mdat'));
 }
});
test('v233: the shipped films and posters are the cartoon ones the notes describe',()=>{
 const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),root=path.join(__dirname,'..'),notes=JSON.parse(fs.readFileSync(path.join(root,'source/intro-compression.json'),'utf8'));
 assert.deepEqual(notes.files.map(f=>f.kind),['portrait','landscape']);
 for(const f of notes.files){
  const film=fs.readFileSync(path.join(root,'dist/assets/intro-'+f.kind+'.mp4'));assert.equal(film.length,f.bytes);assert.equal(createHash('sha256').update(film).digest('hex'),f.sha256);
  // The still shown before the film starts has the film's own shape, so nothing jumps when it begins to play.
  const jpg=fs.readFileSync(path.join(root,'dist/assets/intro-'+f.kind+'.jpg'));let at=2,size=null;while(!size&&at<jpg.length){const marker=jpg[at+1],length=jpg.readUInt16BE(at+2);if(marker>=0xc0&&marker<=0xc2)size=[jpg.readUInt16BE(at+7),jpg.readUInt16BE(at+5)];at+=2+length;}
  assert.deepEqual(size,f.dimensions);assert.ok(jpg.length<120000);
 }
});
class Target{
 constructor(){this.events=new Map();this.dataset={};this.attrs=new Map();}
 addEventListener(type,fn){const a=this.events.get(type)||[];a.push(fn);this.events.set(type,a);}
 emit(type){for(const fn of this.events.get(type)||[])fn({target:this});}
 setAttribute(k,v){this.attrs.set(k,v);if(k==='open')this.open=true;}
 removeAttribute(k){this.attrs.delete(k);if(k==='open')this.open=false;if(k==='src')this.src='';}
}
function setup({portrait=false,reduced=false,blocked=false,seen=false}={}){
 const dialog=new Target();dialog.open=true;dialog.showModal=()=>dialog.open=true;dialog.close=()=>{dialog.open=false;dialog.emit('close');};
 const video=new Target();Object.assign(video,{currentTime:0,duration:20,paused:true,playCount:0,pause(){this.paused=true;},load(){},play(){this.playCount++;if(blocked)return Promise.reject(new Error('autoplay blocked'));this.paused=false;return Promise.resolve();}});
 const progress={style:{},parentElement:new Target()},time={},toggle=new Target(),enter=new Target(),document=new Target(),orientation=new Target();orientation.matches=portrait;document.hidden=false;
 const values=new Map(seen?[[KEY,'1']]:[]),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},timers=new Map();let next=0;
 const player=createPlayer({dialog,video,enter,toggle,progress,time},{storage,document,portrait:orientation,reduced:{matches:reduced},setTimeout:function(fn){'use strict';assert.equal(this,undefined,'browser timer must not use the injected environment as its receiver');timers.set(++next,fn);return next;},clearTimeout:function(id){'use strict';assert.equal(this,undefined);return timers.delete(id);}});
 return{player,dialog,video,progress,time,toggle,enter,document,orientation,values,timers};
}
test('opening film selects the matching uploaded format, mutes playback and completes into the app',()=>{const f=setup({portrait:true});assert.equal(f.player.open(),true);assert.match(f.video.src,/intro-portrait\.mp4$/);assert.equal(f.video.muted,true);assert.equal(f.video.playsInline,true);f.video.emit('playing');f.video.currentTime=10;f.video.emit('timeupdate');assert.equal(f.progress.style.width,'50%');assert.equal(f.time.textContent,'00:10');f.video.emit('ended');assert.equal(f.dialog.open,false);assert.equal(f.values.get(KEY),'1');assert.equal(f.video.src,'');assert.equal(f.player.active,false);assert.equal(f.timers.size,0);});
test('skip by native dialog close or tap enters immediately, and the same session can replay on demand',()=>{const f=setup();f.player.open();f.dialog.close();assert.equal(f.player.active,false);assert.equal(f.player.open(),false);assert.equal(f.player.open(true),true);assert.match(f.video.src,/intro-landscape\.mp4$/);f.enter.emit('click');assert.equal(f.dialog.open,false);});
test('reduced motion and blocked autoplay keep a still image with an immediate entry route',async()=>{const a=setup({reduced:true});a.player.open();assert.equal(a.video.playCount,0);assert.equal(a.timers.size,0);a.toggle.emit('click');assert.equal(a.video.playCount,1);a.enter.emit('click');const b=setup({blocked:true});b.player.open();await Promise.resolve();await Promise.resolve();assert.match(b.toggle.textContent,/Xem giới thiệu/);assert.equal(b.timers.size,0);b.enter.emit('click');assert.equal(b.dialog.open,false);});
test('pause, app backgrounding and rotation keep position without starting another film sequence',()=>{const f=setup();f.player.open();f.video.currentTime=7;f.document.hidden=true;f.document.emit('visibilitychange');assert.equal(f.video.paused,true);f.document.hidden=false;f.document.emit('visibilitychange');assert.equal(f.video.paused,false);f.orientation.matches=true;f.orientation.emit('change');assert.match(f.video.src,/portrait/);f.video.emit('loadedmetadata');assert.equal(f.video.currentTime,7);f.toggle.emit('click');assert.equal(f.video.paused,true);f.document.hidden=true;f.document.emit('visibilitychange');f.document.hidden=false;f.document.emit('visibilitychange');assert.equal(f.video.paused,true);});
test('a missing or stalled video cannot trap the user before the editor',()=>{const a=setup();a.player.open();a.video.emit('error');assert.equal(a.dialog.open,false);const b=setup();b.player.open();const timer=[...b.timers.values()][0];timer();assert.equal(b.dialog.open,false);const c=setup({seen:true});assert.equal(c.player.open(),false);assert.equal(c.video.playCount,0);});
test('cached MP4 range responses include Safari probe bytes, open ends and suffixes',async()=>{assert.deepEqual(Range.parse('bytes=0-1',10),{start:0,end:1});assert.deepEqual(Range.parse('bytes=4-',10),{start:4,end:9});assert.deepEqual(Range.parse('bytes=-3',10),{start:7,end:9});assert.equal(Range.parse('bytes=20-30',10),null);assert.equal(Range.parse('bytes=0-1,4-6',10),null);const body=Uint8Array.from({length:10},(_,i)=>i),r=await Range.response(new Response(body),'bytes=0-1');assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),'bytes 0-1/10');assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],[0,1]);const bad=await Range.response(new Response(body),'bytes=99-');assert.equal(bad.status,416);assert.equal(bad.headers.get('content-range'),'bytes */10');});
