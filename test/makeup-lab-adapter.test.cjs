const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Core=require('../dist/darkroom/makeup-lab-core.js');
const editorPath=path.join(__dirname,'../dist/darkroom/makeup-lab-editor.js');
const copy=value=>structuredClone(value);
const sample=()=>({kind:'ray-makeup-lab',version:1,engine:'5.90',width:320,height:240,faces:[{id:1,settings:{lip:{intensity:62,color:'#b73f60'}}}],master:100,segmentation:{width:2,height:2,all:new Uint8Array([0,255,255,0])}});

function harness(options={}){
 const calls={legacy:[],hair:[],render:[],opens:[],records:[],invalidated:0,composed:0,queued:0,refreshes:0,oldReset:0,cancels:0,saves:[],drafts:[]},listeners=new Map(),timers=new Map(),elements=[];let nextTimer=0;
 class Element{
  constructor(tag){this.tagName=tag.toUpperCase();this.className='';this.children=[];this.attrs={};this.events=new Map();this.open=false;this.hidden=false;this.disabled=false;this.textContent='';elements.push(this);if(tag==='iframe')this.contentWindow={};}
  get classList(){const el=this;return {contains:name=>el.className.split(/\s+/).includes(name),toggle(name,on){const set=new Set(el.className.split(/\s+/).filter(Boolean)),active=on===undefined?!set.has(name):on;if(active)set.add(name);else set.delete(name);el.className=[...set].join(' ');return active;},add(name){this.toggle(name,true);},remove(name){this.toggle(name,false);}};}
  setAttribute(key,value){this.attrs[key]=String(value);}
  append(...children){this.children.push(...children);}
  prepend(...children){this.children.unshift(...children);}
  addEventListener(type,fn){const values=this.events.get(type)||[];values.push(fn);this.events.set(type,values);}
  removeEventListener(type,fn){this.events.set(type,(this.events.get(type)||[]).filter(value=>value!==fn));}
  async emit(type,extra={}){const event={type,target:this,preventDefault(){},...extra};for(const fn of [...this.events.get(type)||[]])await fn(event);}
  showModal(){this.open=true;}
  close(){this.open=false;for(const fn of this.events.get('close')||[])fn({target:this});}
 }
 const body=new Element('body'),nodes={};for(const id of ['beautySkin','beautyLip','beautyBlush','beautyHair','beautyReset']){nodes[id]=new Element('div');nodes[id].id=id;body.append(nodes[id]);}
 nodes.beautyReset.onclick=()=>calls.oldReset++;
 const initialSource={width:320,height:240,id:'source-one'},values={skin:.45,smooth:.3,lip:.6,blush:.35,hair:.72,brow:.48,hairColor:'#794437',browColor:'#302c2b'};
 const engine={cancelEditing(){calls.cancels++;options.cancelEditing?.();},capture:()=>sample(),validateDocument(value){if(value?.kind!=='ray-makeup-lab')throw Error('Invalid lab document');return copy(value);},renderInto(...args){calls.render.push(args);if(options.renderError)throw Error('Lab rendering failed');},openForRay(...args){calls.opens.push(args);return options.openForRay?.(...args)||Promise.resolve(true);},remapDocument(value,W,H,op){return {...copy(value),width:op.width,height:op.height};}};
 const h={document:{body,baseURI:'https://ray.example/darkroom/index.html',createElement:tag=>new Element(tag),getElementById:id=>nodes[id]},location:{origin:'https://ray.example'},URL,console,BEAUTY:{source:initialSource,busy:false,peek:false,values},BODY_AI:{busy:false},BEAUTY_ASSETS:{roots:['local-vision'],face:'local-face',segment:'local-skin'},RayMakeupLabCore:Core,source:initialSource,beautySettings:()=>[values],beautyUI(){},beautyApply(c,W,H){calls.legacy.push({c,W,H,values:{...values},peek:h.BEAUTY.peek});return 'legacy-result';},beautySkinHair(c,W,H){calls.hair.push({c,W,H,values:{...values}});},queue(){calls.queued++;},RayLayers:{invalidate(){calls.invalidated++;}},RayCompose:{invalidate(){calls.composed++;},busy:false},RayRemove:{busy:false},RaySession:{record(label){calls.records.push(label);},refresh(){calls.refreshes++;},saveDraft(showMessage){calls.drafts.push({showMessage,source:h.source,document:h.RayMakeupLab.capture(),values:{...values}});return Promise.resolve(true);}},saveBtn:{click(){const entry={source:h.source,document:h.RayMakeupLab.capture(),values:{...values}};calls.saves.push(entry);h.beautyApply({},h.source.width,h.source.height);}},setTimeout(fn){const id=++nextTimer;timers.set(id,fn);return id;},clearTimeout(id){timers.delete(id);},addEventListener(type,fn){const values=listeners.get(type)||[];values.push(fn);listeners.set(type,values);}};
 h.window=h;if(options.inlineHTML)h.RAY_MAKEUP_LAB_HTML=options.inlineHTML;vm.createContext(h);vm.runInContext(fs.readFileSync(editorPath,'utf8'),h,{filename:editorPath});
 const frame=elements.find(el=>el.tagName==='IFRAME'),dialog=elements.find(el=>el.tagName==='DIALOG');frame.contentWindow.RayMakeup=engine;
 const api=h.RayMakeupLab,status=elements.find(el=>el.className.includes('ray-makeup-lab-status'));
 const flush=async()=>{for(let i=0;i<4;i++)await Promise.resolve();};
 const load=async()=>{await frame.emit('load');await flush();return api.prepare();};
 const send=async(data,{source=frame.contentWindow,origin=h.location.origin}={})=>{for(const fn of listeners.get('message')||[])await fn({source,origin,data});await flush();};
 return {h,api,values,initialSource,calls,nodes,frame,dialog,status,engine,flush,load,send,timers,setSource(value){h.source=value;h.BEAUTY.source=value;},buttons(id){return nodes[id].children[0].children;}};
}

test('Lab replaces only skin, smoothing, lip and blush while preserving original hair and brow parameters and render order',()=>{
 const values={skin:.5,smooth:.3,lip:.7,blush:.4,hair:.8,brow:.6,hairColor:'#abcdef'},original={...values},events=[],document=sample(),image={width:320,height:240},context={};
 const result=Core.render({engine:{renderInto(c,W,H,src,doc){events.push('lab');assert.equal(c,context);assert.equal(src,image);assert.equal(doc,document);assert.deepEqual([W,H],[320,240]);assert.deepEqual(values,{...original,skin:0,smooth:0,lip:0,blush:0});}},context,width:320,height:240,image,document,settings:[values,values],legacy(){events.push('hair+brow');assert.equal(values.hair,.8);assert.equal(values.brow,.6);assert.equal(values.hairColor,'#abcdef');assert.equal(values.skin,0);return 'result';}});
 assert.equal(result,'result');assert.deepEqual(events,['lab','hair+brow']);assert.deepEqual(values,original);
});

test('legacy makeup is byte-compatible without a Lab document and exceptions cannot leave controls temporarily zeroed',()=>{
 const values={skin:.25,lip:.5,hair:.75},original={...values};let passes=0;
 assert.equal(Core.render({document:null,settings:[values],legacy(){passes++;assert.deepEqual(values,original);return 123;}}),123);assert.equal(passes,1);
 assert.throws(()=>Core.render({engine:{renderInto(){throw Error('render-fault');}},document:sample(),settings:[values],legacy(){passes++;}}),/render-fault/);assert.deepEqual(values,original);assert.equal(passes,1);
 assert.throws(()=>Core.render({engine:{renderInto(){}},document:sample(),settings:[values],legacy(){throw Error('hair-fault');}}),/hair-fault/);assert.deepEqual(values,original);assert.equal(Object.hasOwn(values,'smooth'),false);assert.equal(Object.hasOwn(values,'blush'),false);
});

test('an unavailable Lab cannot silently export the original makeup or half-render a result',()=>{
 let passes=0;assert.throws(()=>Core.render({document:sample(),engine:null,settings:[],legacy(){passes++;}}),/chưa sẵn sàng/);assert.equal(passes,0);
});

test('recipe signatures are stable across key order and typed-array clones but identify edits to masks, values and array boundaries',()=>{
 const a=sample(),b=copy(a);assert.equal(Core.signature(a),Core.signature(b));assert.equal(Core.signature({b:2,a:1}),Core.signature({a:1,b:2}));
 b.segmentation.all[1]=254;assert.notEqual(Core.signature(a),Core.signature(copy(b)));
 const c=sample();c.faces[0].settings.lip.intensity=61;assert.notEqual(Core.signature(a),Core.signature(c));
 assert.notEqual(Core.signature({path:[1,23]}),Core.signature({path:[12,3]}),'arrays need unambiguous boundaries for history/cache invalidation');
 assert.notEqual(Core.signature({path:[null,1]}),Core.signature({path:[1,null]}));
});

test('new Lab controls retain the hair section, use its existing assets and open the requested existing Lab tab',async()=>{
 const t=harness();assert.equal(t.buttons('beautySkin')[0].disabled,false);assert.equal(t.nodes.beautyHair.children.length,0);assert.equal(t.frame.src,'https://ray.example/darkroom/makeup-lab/index.html?embed=1&ray=1');
 await t.load();assert.equal(t.api.assets.face,'local-face');assert.equal(t.api.assets.segment,'local-skin');assert.deepEqual(t.api.assets.roots,['local-vision']);
 assert.equal(await t.api.open('lip'),true);assert.equal(t.dialog.open,true);assert.equal(t.calls.opens.length,1);assert.equal(t.calls.opens[0][0],t.initialSource);assert.equal(t.calls.opens[0][1],null);assert.equal(t.calls.opens[0][2].tab,'lip');assert.equal(t.api.capture(),null);
 t.engine.afterPreview({},320,240);assert.equal(t.calls.hair.length,1);assert.equal(t.calls.hair[0].values.skin,0);assert.equal(t.calls.hair[0].values.lip,0);assert.equal(t.calls.hair[0].values.hair,.72);assert.equal(t.values.skin,.45);
 await t.send({type:'ray-makeup:cancel'});assert.equal(t.dialog.open,false);assert.equal(t.api.capture(),null);assert.equal(t.calls.render.length,0);
});

test('only the current same-origin Lab window may commit a document, without replacing source pixels',async()=>{
 const t=harness();await t.load();await t.api.open('blush');const input=sample();
 await t.send({type:'ray-makeup:document',document:input},{source:{}});assert.equal(t.api.capture(),null);
 await t.send({type:'ray-makeup:document',document:input},{origin:'https://other.example'});assert.equal(t.api.capture(),null);
 await t.send({type:'ray-makeup:document',document:input},{origin:'null'});assert.equal(t.api.capture(),null);
 await t.send({type:'ray-makeup:document',document:input});const captured=t.api.capture();assert.notEqual(captured,input);assert.deepEqual(captured,input);assert.equal(t.h.source,t.initialSource);assert.equal(t.dialog.open,false);assert.equal(t.calls.invalidated,1);assert.equal(t.calls.composed,1);assert.ok(t.calls.records.some(label=>String(label).includes('Makeup V5.90')));
 input.faces[0].settings.lip.intensity=1;input.segmentation.all[1]=1;assert.equal(captured.faces[0].settings.lip.intensity,62);assert.equal(captured.segmentation.all[1],255);
 t.h.beautyApply({},320,240);assert.equal(t.calls.render.length,1);assert.equal(t.calls.render[0][4],captured);assert.equal(t.calls.legacy[0].values.skin,0);assert.equal(t.calls.legacy[0].values.lip,0);assert.equal(t.calls.legacy[0].values.hair,.72);assert.equal(t.values.skin,.45);
 assert.equal(await t.api.open('finish'),true);assert.equal(t.calls.opens.at(-1)[1],captured);await t.send({type:'ray-makeup:cancel'});assert.equal(t.api.capture(),captured);
});

test('documents from a stale photo are ignored and reopening cannot apply to a newly selected source',async()=>{
 let release;const t=harness({openForRay:()=>new Promise(resolve=>{release=resolve;})});await t.load();const opening=t.api.open('lip');await t.flush();assert.equal(typeof release,'function');
 const replacement={width:120,height:80,id:'replacement'};t.setSource(replacement);await t.send({type:'ray-makeup:document',document:sample()});assert.equal(t.api.capture(),null);release(true);assert.equal(await opening,false);assert.equal(t.dialog.open,false);assert.equal(t.h.source,replacement);assert.equal(t.calls.render.length,0);
});

test('a restored document requires the Lab engine before export, retries after load failure, and then remains editable',async()=>{
 const t=harness();const saved=sample();t.api.restore(saved);assert.equal(t.api.capture(),saved);assert.throws(()=>t.h.beautyApply({},320,240),/chưa sẵn sàng/);assert.equal(t.calls.legacy.length,0);
 const waiting=t.api.prepare();await t.frame.emit('error');await assert.rejects(waiting,/Chưa tải được/);assert.equal(t.api.capture(),saved);
 const retry=t.api.prepare();await t.load();await retry;t.h.beautyApply({},320,240);assert.equal(t.calls.render.length,1);assert.equal(t.calls.legacy.length,1);assert.equal(await t.api.open('lip'),true);assert.equal(t.calls.opens[0][1],saved);
});

test('removing the Lab restores the old makeup channels and never resets hair, while full reset also clears its document',async()=>{
 const t=harness();await t.load();await t.api.open();await t.send({type:'ray-makeup:document',document:sample()});const before={...t.values};
 const remove=t.buttons('beautySkin')[1];assert.equal(remove.hidden,false);remove.onclick();assert.equal(t.api.capture(),null);assert.deepEqual(t.values,before);t.h.beautyApply({},320,240);assert.equal(t.calls.legacy.at(-1).values.skin,.45);assert.equal(t.calls.legacy.at(-1).values.hair,.72);
 t.api.restore(sample());t.nodes.beautyReset.onclick({});assert.equal(t.api.capture(),null);assert.equal(t.calls.oldReset,1);assert.equal(t.values.hair,.72);
});

test('comparison skips Lab evaluation and a source replacement never reuses the old Lab document',async()=>{
 const t=harness();await t.load();t.api.restore(sample());t.h.BEAUTY.peek=true;t.h.beautyApply({},320,240);assert.equal(t.calls.render.length,0);assert.equal(t.calls.legacy.length,1);
 t.h.BEAUTY.peek=false;t.setSource({width:320,height:240,id:'source-two'});assert.equal(t.api.capture(),null);t.h.beautyApply({},320,240);assert.equal(t.calls.render.length,0);assert.equal(t.calls.legacy.length,2);
});

test('saving an image from Lab delegates to the RAY export after committing its editable document and retains original hair and pixels',async()=>{
 const t=harness();await t.load();await t.api.open('lip');const input=sample(),before={...t.values};await t.send({type:'ray-makeup:document',document:input,save:'image'});
 assert.equal(t.calls.saves.length,1);assert.equal(t.calls.drafts.length,0);assert.equal(t.calls.saves[0].source,t.initialSource);assert.equal(t.h.source,t.initialSource);assert.equal(t.calls.saves[0].document,t.api.capture());assert.deepEqual(t.calls.saves[0].document,input);assert.deepEqual(t.calls.saves[0].values,before);
 assert.equal(t.calls.render.length,1);assert.equal(t.calls.render[0][4],t.api.capture());assert.equal(t.calls.legacy.length,1);assert.equal(t.calls.legacy[0].values.hair,.72);assert.equal(t.calls.legacy[0].values.skin,0);assert.equal(t.calls.legacy[0].values.lip,0);assert.deepEqual(t.values,before);assert.equal(t.dialog.open,false);assert.equal(t.calls.cancels,1);
});

test('saving a draft from Lab uses the existing RAY draft writer with a full editable document and preserves hair independently',async()=>{
 const t=harness();await t.load();await t.api.open('blush');const before={...t.values};await t.send({type:'ray-makeup:document',document:sample(),save:'draft'});
 assert.equal(t.calls.drafts.length,1);assert.equal(t.calls.saves.length,0);assert.equal(t.calls.drafts[0].showMessage,true);assert.equal(t.calls.drafts[0].source,t.initialSource);assert.equal(t.calls.drafts[0].document,t.api.capture());assert.ok(t.calls.drafts[0].document.faces[0].settings);assert.equal(t.calls.drafts[0].document.segmentation.all[1],255);assert.deepEqual(t.calls.drafts[0].values,before);assert.deepEqual(t.values,before);assert.equal(t.calls.render.length,0);
 await t.api.open('finish');await t.send({type:'ray-makeup:document',document:sample(),save:'image'},{source:{}});assert.equal(t.calls.saves.length,0);assert.equal(t.dialog.open,true);await t.send({type:'ray-makeup:cancel'});assert.equal(t.calls.drafts.length,1);
});

test('canceling while the engine is loading prevents that late open from displaying or committing into the reset session',async()=>{
 const t=harness();const opening=t.api.open('lip');await t.flush();t.api.reset();await t.load();assert.equal(await opening,false);assert.equal(t.calls.opens.length,0);assert.equal(t.dialog.open,false);assert.equal(t.api.capture(),null);assert.equal(t.calls.saves.length,0);
 assert.equal(await t.api.open('blush'),true);assert.equal(t.calls.opens.length,1);assert.equal(t.calls.opens[0][2].tab,'blush');await t.send({type:'ray-makeup:cancel'});assert.equal(t.calls.cancels,1);assert.equal(t.dialog.open,false);
});

test('cancel stops child jobs and an old rejected open cannot close a newer editing session',async()=>{
 const jobs=[];const t=harness({openForRay:()=>new Promise((resolve,reject)=>jobs.push({resolve,reject}))});await t.load();const first=t.api.open('lip');await t.flush();assert.equal(t.dialog.open,true);await t.dialog.emit('cancel');assert.equal(t.calls.cancels,1);assert.equal(t.dialog.open,false);
 const second=t.api.open('blush');await t.flush();assert.equal(jobs.length,2);assert.equal(t.dialog.open,true);jobs[0].reject(Error('late canceled detection'));assert.equal(await first,false);assert.equal(t.dialog.open,true);assert.equal(t.status.classList.contains('error'),false);jobs[1].resolve(true);assert.equal(await second,true);
 await t.send({type:'ray-makeup:document',document:sample()});assert.ok(t.api.capture());assert.equal(t.calls.cancels,2);assert.equal(t.dialog.open,false);assert.equal(t.calls.saves.length,0);assert.equal(t.calls.drafts.length,0);assert.equal(t.h.source,t.initialSource);assert.equal(t.values.hair,.72);
});
