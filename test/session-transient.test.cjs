const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {Timeline}=require('../dist/darkroom/edit-history.js');
const code=fs.readFileSync(require.resolve('../dist/darkroom/session.js'),'utf8'),copy=value=>JSON.parse(JSON.stringify(value));
function deferred(){let resolve;const promise=new Promise(fn=>resolve=fn);return{promise,resolve};}
function harness({put}={}){
 const nodes=new Map(),documentEvents=new Map(),windowEvents=new Map(),timers=new Map(),writes=[];let nextTimer=1,now=0,queued=0;
 class Node{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.style={};this.dataset={};this.value='';this.hidden=false;this.disabled=false;this.open=false;this.classes=new Set();this.events=new Map();this.width=80;this.height=60;}
  get classList(){const classes=this.classes;return{add:(...items)=>items.forEach(item=>classes.add(item)),remove:(...items)=>items.forEach(item=>classes.delete(item)),contains:item=>classes.has(item),toggle(item,on){const active=on??!classes.has(item);active?classes.add(item):classes.delete(item);return active;}};}
  append(...children){this.children.push(...children);}
  setAttribute(key,value){this.attrs[key]=String(value);}
  getAttribute(key){return this.attrs[key]??null;}
  addEventListener(type,listener){const items=this.events.get(type)||[];items.push(listener);this.events.set(type,items);}
  querySelectorAll(){return[];}
  querySelector(){return null;}
  getContext(){return{drawImage(){}};}
  toBlob(callback){callback(null);}
  setPointerCapture(){}
  remove(){}
 }
 const node=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);},app=node('app'),body=node('body');body.dataset.editorTool='film';
 const listen=(map,type,listener)=>{const items=map.get(type)||[];items.push(listener);map.set(type,items);};
 const document={body,hidden:false,createElement:tag=>new Node(tag),getElementById:node,querySelector:selector=>selector==='.film-workspace'?app:null,querySelectorAll:()=>[],addEventListener:(type,fn)=>listen(documentEvents,type,fn)};
 const storage=()=>({getItem(){return null;},setItem(){}});
 const h={console,document,RayEditHistory:{Timeline},P:{stampScale:1,rayNangPho:0,rayMatch:0,rayMatchLook:null,dehaze:0,detail:0,fill:0,rescueLight:0,rescueSharp:0,filmTex:0,temp:.1,frame:'none',stamp:false,dateText:'',rgAtmos:'off'},F:{cx:.5},NK:{x:.4},LK:{x:.2},BODY:{parts:[],sel:0,peek:false},BODY_HIST:{undo:[],redo:[],pending:null},BODY_AI:{busy:false},BEAUTY:{maps:null,faces:[],instances:[],ready:{},selected:0,nextPerson:1,values:{},people:[],busy:false,job:0},source:{width:80,height:60},preview:{width:80,height:60},view:new Node('canvas'),exportLong:null,indexedDB:{},localStorage:storage(),sessionStorage:storage(),RayAlbumStore:{create(){return{async put(kind,payload){assert.equal(kind,'drafts');writes.push(copy(payload));return put?.(payload);}};}},RayLayers:{capture:()=>[],restore(){},commit:()=>false,count:0},RayControls:{captureSelection:()=>({}),attachDateToggle(){}},requestAnimationFrame:fn=>{fn();return 1;},setTimeout(fn,delay=0){const id=nextTimer++;timers.set(id,{fn,at:now+delay});return id;},clearTimeout:id=>timers.delete(id),addEventListener:(type,fn)=>listen(windowEvents,type,fn),syncControls(){},drawReadout(){},beautyRenderPeople(){},beautyUI(){},bodyUI(){},bodyHistUI(){},syncOval(){},syncLeakHandle(){},syncNangHandle(){},syncBody(){},queue(){queued++;}};
 h.window=h;h.parent=h;vm.createContext(h);vm.runInContext(code,h,{filename:'session.js'});h.RaySession.reset({name:'fixture.jpg',type:'image/jpeg'});
 const dispatch=(map,type,target={},extra={})=>{const e={target,preventDefault(){},stopImmediatePropagation(){},...extra};for(const fn of map.get(type)||[])fn(e);};
 const tick=milliseconds=>{now+=milliseconds;for(let limit=0;limit<100;limit++){const ready=[...timers].filter(([,timer])=>timer.at<=now).sort((a,b)=>a[1].at-b[1].at);if(!ready.length)return;for(const [id,timer]of ready)if(timers.delete(id))timer.fn();}throw Error('timer loop');};
 const microtasks=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
 const input={matches:()=>true,getAttribute:()=> 'Cỡ vùng',closest:()=>null};
 return{h,api:h.RaySession,app,nodes,writes,timers,tick,microtasks,input,get queued(){return queued;},documentEvent:(type,target=input,extra)=>dispatch(documentEvents,type,target,extra),windowEvent:(type,target={},extra)=>dispatch(windowEvents,type,target,extra),history:()=>copy(h.RaySession.serialize().history),temp:value=>h.P.temp=value};
}

test('transient mask editing flushes the real state and blocks lexical input timers, history and drafts',async()=>{
 const f=harness();f.temp(.2);f.documentEvent('input');const release=f.api.suspendTransient(),history=f.history();assert.equal(f.api.transient,true);assert.equal(history.entries.at(-1).snapshot.p.temp,.2);
 f.temp(.91);f.documentEvent('input');f.documentEvent('change');f.documentEvent('click',{closest:selector=>selector.startsWith('.session-toolbar')?null:{title:'Vùng tạm'}});f.documentEvent('pointerup',{closest:()=>({})});f.api.contextChanged();f.tick(5000);await f.microtasks();
 assert.deepEqual(f.history(),history);assert.deepEqual(f.writes,[]);assert.equal(await f.api.saveDraft(),false);assert.equal(f.api.record('Không được lưu vùng tạm'),false);
 f.temp(.2);assert.equal(release(),true);assert.equal(f.api.transient,false);f.tick(300);await f.microtasks();assert.equal(f.writes.length,1);assert.equal(f.writes[0].state.current.p.temp,.2);assert.ok(f.writes[0].state.history.entries.every(entry=>entry.snapshot.p.temp!==.91));
});

test('a draft Promise queued before suspension checks the gate when it actually runs',async()=>{
 const f=harness();f.temp(.27);const queued=f.api.saveDraft(false),release=f.api.suspendTransient();f.temp(.93);assert.equal(await queued,false);assert.equal(f.writes.length,0);f.temp(.27);release();f.tick(300);await f.microtasks();assert.equal(f.writes.length,1);assert.equal(f.writes[0].state.current.p.temp,.27);
});

test('a backlog behind an in-flight valid save never captures transient parameters',async()=>{
 const pending=deferred();let started=0;const f=harness({put:()=>++started===1?pending.promise:undefined});f.temp(.2);const first=f.api.saveDraft();await f.microtasks();assert.equal(started,1);assert.equal(f.writes[0].state.current.p.temp,.2);
 f.temp(.3);const second=f.api.saveDraft(),release=f.api.suspendTransient();f.temp(.94);pending.resolve();assert.equal(await first,true);assert.equal(await second,false);assert.equal(f.writes.length,1);f.temp(.3);release();f.tick(300);await f.microtasks();assert.equal(f.writes.at(-1).state.current.p.temp,.3);assert.ok(f.writes.every(row=>row.state.current.p.temp!==.94));
});

test('nested tokens are idempotent and only the last release re-enables history and draft scheduling',async()=>{
 const f=harness();f.temp(.2);const first=f.api.suspendTransient();f.temp(.95);const second=f.api.suspendTransient(),history=f.history();assert.equal(history.entries.at(-1).snapshot.p.temp,.2,'nested entry cannot record temporary P');
 assert.equal(first(),true);assert.equal(first(),false);assert.equal(f.api.transient,true);f.tick(1000);await f.microtasks();assert.equal(f.writes.length,0);assert.deepEqual(f.history(),history);
 f.temp(.2);assert.equal(second(),true);assert.equal(second(),false);assert.equal(f.api.transient,false);f.tick(300);await f.microtasks();assert.equal(f.writes.length,1);assert.equal(f.writes[0].state.current.p.temp,.2);
});

test('undo, redo, Apply, Cancel, tool changes and source-replace saving stay blocked while a native mask is borrowed',async()=>{
 const f=harness();f.temp(.2);f.api.record();f.temp(.3);f.api.record();f.api.undo();assert.equal(f.h.P.temp,.2);const release=f.api.suspendTransient(),history=f.history();f.temp(.96);
 assert.equal(f.api.undo(),false);assert.equal(f.api.redo(),false);assert.equal(f.api.apply(),false);assert.equal(f.api.cancel(),undefined);assert.equal(f.api.beforeToolChange('beauty'),false);f.windowEvent('keydown',{tagName:'DIV'},{ctrlKey:true,key:'z'});await f.api.beforeReplace();f.documentEvent('visibilitychange');f.windowEvent('pagehide');f.tick(1000);await f.microtasks();
 assert.deepEqual(f.history(),history);assert.equal(f.h.P.temp,.96);assert.equal(f.writes.length,0);assert.equal(f.api.serialize().tool,'film');await assert.rejects(f.api.forkDraft(f.api.serialize()),/Hoàn tất hoặc hủy sửa vùng/);
 f.temp(.2);release();f.api.redo();assert.equal(f.h.P.temp,.3,'normal redo behavior resumes after exact state restoration');f.api.undo();assert.equal(f.h.P.temp,.2);
});

test('release after source replacement schedules only the current restored document and survives finally cleanup',async()=>{
 const f=harness(),release=f.api.suspendTransient();try{f.temp(.97);f.h.source={width:90,height:70};f.h.P.temp=.4;f.api.reset({name:'new.jpg'});throw Error('mask edit interrupted');}catch{}finally{release();}
 f.tick(300);await f.microtasks();assert.equal(f.api.transient,false);assert.equal(f.writes.length,1);assert.equal(f.writes[0].name,'new.jpg');assert.equal(f.writes[0].state.current.p.temp,.4);assert.ok(f.writes[0].state.history.entries.every(entry=>entry.snapshot.p.temp!==.97));
});
