// v238 — chạm là xóa: chọn người phía sau, viền xóa vừa người, mô hình vẽ nhanh, nền không lấy nhầm chất liệu, một bước Quay lại.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const S=require('../dist/darkroom/remove-selection-core.js'),Y=require('../dist/darkroom/remove-synth.js'),C=require('../dist/darkroom/remove-core.js'),I=require('../dist/darkroom/inpaint-core.js'),RT=require('../dist/darkroom/inpaint-runtime.js'),{createQuick}=require('../dist/darkroom/inpaint.js');
const W=200,H=150;
const person=(id,x,y,w,h)=>{const data=new Uint8Array(W*H);for(let j=y;j<y+h;j++)data.fill(255,j*W+x,j*W+x+w);return{id,width:W,height:H,data};};
const list=(...m)=>S.listPeople(m,{minArea:.0006});

test('people behind are told from the main people; a child beside a parent stays; far crowds have no main person',()=>{
 const pair=list(person('a',60,30,30,110),person('b',110,34,28,106),person('far',10,60,10,34));let r=S.splitCast(pair);
 assert.deepEqual(r.main.sort(),['a','b']);assert.deepEqual(r.back,['far']);assert.equal(r.alone,false);
 r=S.splitCast(list(person('mother',60,30,34,110),person('child',98,88,16,52)));assert.deepEqual(r.back,[],'same ground line: together');
 r=S.splitCast(list(person('one',60,30,30,90)));assert.deepEqual(r.main,['one']);assert.deepEqual(r.back,[]);
 r=S.splitCast(list(person('p',20,60,5,18),person('q',80,62,5,17)));assert.equal(r.alone,true);assert.deepEqual(r.main,[]);assert.equal(r.back.length,2);
});
test('people who touch in the picture go together, others stay apart',()=>{
 const l=list(person('a',20,40,20,60),person('b',40,44,18,56),person('c',120,44,18,56));
 assert.deepEqual(S.clusters(l,['a','b','c']).map(g=>g.sort()).sort((p,q)=>p[0]<q[0]?-1:1),[['a','b'],['c']]);assert.deepEqual(S.clusters(l,['c']),[['c']]);
});
test('people chosen together each get a rim of their own size, never one as wide as the group',()=>{
 const l=list(person('a',20,60,10,40),person('b',60,60,10,40),person('c',160,60,10,40)),ids=['a','b','c'],wide=S.fringe(S.choosePeople(l,ids,'x'),'x'),own=S.chooseRimmed(l,ids,'x');
 const reach=m=>{let x=0;while(m.data[80*W+19-x])x++;return x;};
 assert.ok(reach(own)>=2,'hair and hems are still covered');assert.ok(reach(own)<reach(wide),reach(own)+' < '+reach(wide));assert.deepEqual(own.people,ids);
 for(let i=0;i<W*H;i++)if(S.choosePeople(l,ids,'x').data[i])assert.equal(own.data[i],255);
 assert.equal(S.chooseRimmed(l,['a'],'x').width,W);assert.equal(S.chooseRimmed(l,[],'x'),null);
});

// A smooth grey road under a bright house front; the model drew the hole too bright, as it does beside white clothes.
function street(){
 const w=240,h=220;let s=7;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647-.5;};const data=new Uint8ClampedArray(w*h*4),hole=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,front=y<80,pane=(x>>3)%2&&(y>>3)%2,c=front?(pane?[150,190,225]:[232,232,236]):[168,166,164],n=rnd()*(front?6:9);for(let k=0;k<3;k++)data[i+k]=c[k]+n;data[i+3]=255;}
 for(let y=96;y<190;y++)for(let x=90;x<150;x++){const i=y*w+x;hole[i]=1;for(let k=0;k<3;k++)data[i*4+k]=[214,216,222][k];}
 return{width:w,height:h,data,hole};
}
test('a road drawn too bright is filled with road, not with the house above it',async()=>{
 const input=street(),{width:w}=input,r=await Y.redraw({...input,seed:3});let edges=0,n=0,sum=0;
 const v=(x,y)=>{const i=((y-r.y)*r.width+x-r.x)*3;return(r.data[i]+r.data[i+1]+r.data[i+2])/3;};
 for(let y=104;y<182;y++)for(let x=98;x<142;x++){const a=v(x,y);sum+=a;n++;if(Math.abs(a-v(x+1,y))>24)edges++;const q=r.map[(y-r.y)*r.width+x-r.x];if(q>=0)assert.ok(Math.floor(q/w)>=78,'source row '+Math.floor(q/w));}
 assert.ok(edges/n<.004,'no window frames on the road: '+edges/n);assert.ok(sum/n>150&&sum/n<206,'light stays near the road: '+sum/n);
});

test('the 256 px drawing is asked for by size only; without it the 512 px input is untouched',()=>{
 const w=300,h=200,photo=()=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).map((_,i)=>i%4===3?255:(i*7)%251),mask:new Float32Array(w*h).map((_,i)=>{const x=i%w,y=(i-x)/w;return x>120&&x<170&&y>60&&y<140?1:0;}),padding:2});
 const big=I.prepare(photo()),small=I.prepare({...photo(),modelSize:256});assert.equal(I.size,512);
 const len=p=>Object.values(p).filter(v=>v?.length>1000).map(v=>v.length).sort((a,b)=>b-a)[0];assert.equal(len(big)/len(small),4);
 assert.deepEqual(I.prepare({...photo(),modelSize:300}),big,'an unknown size falls back to 512');
});
test('a result drawn at 256 px is known to be twice as coarse when it is lifted onto the photo',()=>{
 const crop={x:0,y:0,width:1024,height:1024,virtualWidth:1024,virtualHeight:1024,scale:1},result={data:new Uint8ClampedArray(4),sampling:{width:1024,height:1024,x:0,y:0}};
 assert.equal(C.liftResult(result,crop).crop.factor,2);assert.equal(C.liftResult({...result,modelSize:256},crop).crop.factor,4);
});
test('only the known sizes can be written into the model',()=>assert.throws(()=>RT.resize(new Uint8Array(4),300),/Cỡ AI/));

const input=()=>({data:new Uint8ClampedArray(16),mask:new Float32Array(4),protect:null,exclude:null,width:2,height:2});
function fake(answer){const made=[];return{made,make:()=>{const w={sent:[],dead:false,terminate(){this.dead=true;},postMessage(m){this.sent.push(m);queueMicrotask(()=>{if(!w.dead)w.onmessage({data:answer(m,w)});});}};made.push(w);return w;}};}
test('one worker keeps the model between taps, and a failure or leaving the tool frees it',async()=>{
 let fail=false;const f=fake(m=>m.input?fail?{error:'Thiết bị chưa đủ bộ nhớ'}:{result:{ok:1}}:{ready:true}),q=createQuick({makeWorker:f.make,base:'https://ray.test/darkroom/'});
 await q.warm();assert.equal(q.loaded,true);await q.repair(input());await q.repair(input());assert.equal(f.made.length,1);assert.equal(f.made[0].sent.length,3,'loaded once, drawn twice');
 assert.ok(f.made[0].sent.every(m=>m.keep&&m.size===256));assert.equal(f.made[0].sent[1].input.modelSize,256);
 q.release();assert.equal(f.made[0].dead,true);assert.equal(q.loaded,false);
 fail=true;await assert.rejects(q.repair(input()),/bộ nhớ/);assert.equal(f.made[1].dead,true,'its memory is given back');fail=false;await q.repair(input());assert.equal(f.made.length,3);q.release();
});
test('stopping while it draws ends the wait at once',async()=>{
 const f=fake(m=>m.input?{status:'…'}:{ready:true}),q=createQuick({makeWorker:f.make,base:'https://ray.test/darkroom/'}),run=q.repair(input());await new Promise(r=>setTimeout(r,20));assert.equal(q.busy,true);q.release();await assert.rejects(run,/Đã dừng/);assert.equal(q.busy,false);
});

test('one tap is one step back, an unfinished one leaves the photo as it was',()=>{
 const s=read('dist/darkroom/remove-editor.js'),body=s.slice(s.indexOf(' async function eraseNow('),s.indexOf(' function undoAll('));
 assert.equal(body.match(/record\('|record\(context/g).length,1,'one named history step');assert.match(body,/if\(quickRun!==mine\)return false/);
 assert.match(s,/Đã dừng\. Ảnh vẫn như trước khi chạm\./);
});
test('the tool is on the page after the editor, works offline, and every sentence has its English',()=>{
 const page=read('dist/darkroom/index.html');assert.ok(page.indexOf('remove-clean.js')>page.indexOf('remove-editor.js'));assert.match(read('dist/sw.js'),/darkroom\/remove-clean\.js/);
 const en=JSON.parse(read('source/i18n/en.json')),src=read('dist/darkroom/remove-clean.js').replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'').replace(/console\.warn\([^)]*\)/g,''),vi=/[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i,missing=[];
 for(const [,text]of src.matchAll(/'((?:[^'\\]|\\.)*)'/g))for(const t of text.includes('<')?[...text.matchAll(/>([^<>]+)</g)].map(m=>m[1]):[text])if(vi.test(t)&&!en[t]&&!en[t+'{0})'])missing.push(t);
 assert.deepEqual(missing,[]);
});
