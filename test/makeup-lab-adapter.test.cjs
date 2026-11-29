const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Core=require('../dist/darkroom/makeup-lab-core.js');
const editorPath=path.join(__dirname,'../dist/darkroom/makeup-lab-editor.js');
const copy=value=>structuredClone(value);
const sample=()=>({kind:'ray-makeup-lab',scope:'full',version:1,engine:'5.90',width:320,height:240,faces:[{id:1,settings:{lip:{intensity:62,color:'#b73f60'}}}],master:100,segmentation:{width:2,height:2,all:new Uint8Array([0,255,255,0])}});

function harness(options={}){
 const calls={legacy:[],hair:[],render:[],opens:[],records:[],invalidated:0,composed:0,queued:0,refreshes:0,oldReset:0,cancels:0,saves:[],drafts:[],browRestore:[],categories:[],pauses:[],releases:0,activePauses:0},listeners=new Map(),timers=new Map(),elements=[],closeEvents=[];let nextTimer=0;
 class Element{
  constructor(tag){this.tagName=tag.toUpperCase();this.className='';this.children=[];this.attrs={};this.dataset={};this.style={};this.events=new Map();this.open=false;this.hidden=false;this.disabled=false;this.textContent='';elements.push(this);if(tag==='iframe')this.contentWindow={};}
  get classList(){const el=this;return {contains:name=>el.className.split(/\s+/).includes(name),toggle(name,on){const set=new Set(el.className.split(/\s+/).filter(Boolean)),active=on===undefined?!set.has(name):on;if(active)set.add(name);else set.delete(name);el.className=[...set].join(' ');return active;},add(name){this.toggle(name,true);},remove(name){this.toggle(name,false);}};}
  setAttribute(key,value){this.attrs[key]=String(value);}
  append(...children){for(const child of children)child.parentElement=this;this.children.push(...children);}
  prepend(...children){for(const child of children)child.parentElement=this;this.children.unshift(...children);}
  before(...children){const p=this.parentElement;if(!p)return;const i=p.children.indexOf(this);for(const child of children)child.parentElement=p;p.children.splice(i,0,...children);}
  after(...children){const p=this.parentElement;if(!p)return;const i=p.children.indexOf(this);for(const child of children)child.parentElement=p;p.children.splice(i+1,0,...children);}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  querySelectorAll(selector){const last=selector.split(/\s+/).at(-1),match=el=>{if(last.startsWith('#'))return el.id===last.slice(1);if(last.startsWith('.'))return el.classList.contains(last.slice(1));const m=last.match(/^([a-z]+)?(?:\[([^=\]]+)(?:=[\"']?([^\"'\]]+)[\"']?)?\])?$/i);if(!m)return false;if(m[1]&&el.tagName!==m[1].toUpperCase())return false;if(!m[2])return true;const value=m[2].startsWith('data-')?el.dataset[m[2].slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]:el.attrs[m[2]];return m[3]===undefined?value!==undefined:value===m[3];};const result=[];const walk=el=>{for(const child of el.children){if(match(child))result.push(child);walk(child);}};walk(this);return result;}
  closest(selector){let node=this;while(node){if(selector==='.'+node.className||selector==='#'+node.id)return node;node=node.parentElement;}return null;}
  addEventListener(type,fn){const values=this.events.get(type)||[];values.push(fn);this.events.set(type,values);}
  removeEventListener(type,fn){this.events.set(type,(this.events.get(type)||[]).filter(value=>value!==fn));}
  async emit(type,extra={}){const event={type,target:this,preventDefault(){},...extra};if(type==='click'&&this.onclick)await this.onclick(event);for(const fn of [...this.events.get(type)||[]])await fn(event);}
  showModal(){this.open=true;}
  close(){this.open=false;const emit=()=>{for(const fn of this.events.get('close')||[])fn({target:this});};if(options.queuedClose)closeEvents.push(emit);else emit();}
 }
 const body=new Element('body'),nodes={};for(const id of ['beautySkin','beautySmooth','beautyLip','beautyBlush','beautyBrow','beautyHair','beautyPeople','beautyScan','beautyStatus','beautyReset']){nodes[id]=new Element('div');nodes[id].id=id;body.append(nodes[id]);}
 nodes.beautyReset.onclick=()=>calls.oldReset++;
 const nativeCategories=new Element('nav');nativeCategories.className='beauty-categories';body.append(nativeCategories);
 const toolbar=new Element('nav');toolbar.className='editor-tabs';const beautyTool=new Element('button');beautyTool.dataset.tool='beauty';toolbar.append(beautyTool);body.append(toolbar);let browState={enabled:true,span:.09,category:'skin'};
 const initialSource={width:320,height:240,id:'source-one'},values={skin:.45,smooth:.3,lip:.6,blush:.35,hair:.72,brow:.48,hairColor:'#794437',browColor:'#302c2b'};
 const engine={hasImage:()=>options.hasImage?.()??true,cancelEditing(){calls.cancels++;options.cancelEditing?.();},capture:()=>sample(),validateDocument(value){if(value?.kind!=='ray-makeup-lab')throw Error('Invalid lab document');return copy(value);},renderInto(...args){calls.render.push(args);if(options.renderError)throw Error('Lab rendering failed');},openForRay(...args){calls.opens.push(args);if(!options.deferReady)args[2].onReady?.();return options.openForRay?options.openForRay(...args):Promise.resolve(true);},remapDocument(value,W,H,op){return {...copy(value),width:op.width,height:op.height};}};
 const h={document:{body,baseURI:'https://ray.example/darkroom/index.html',createElement:tag=>new Element(tag),getElementById:id=>nodes[id]||elements.find(el=>el.id===id)||null,querySelector:selector=>body.querySelector(selector),querySelectorAll:selector=>body.querySelectorAll(selector)},location:{origin:'https://ray.example'},URL,console,BEAUTY:{source:initialSource,busy:false,peek:false,values},BODY_AI:{busy:false},BEAUTY_ASSETS:{roots:['local-vision'],face:'local-face',segment:'local-skin'},RayMakeupLabCore:Core,RayPreview:{pause(settings){calls.pauses.push(settings);calls.activePauses++;let released=false;return()=>{assert.equal(released,false,'each pause lease releases once');released=true;calls.releases++;calls.activePauses--;};}},RayBrows:{capture:()=>copy(browState),restore(value){calls.browRestore.push(copy(value));browState={...browState,...value};const category=value?.category||'skin';for(const key of['skin','smooth','hair','lip','blush','brow']){const id='beauty'+key[0].toUpperCase()+key.slice(1);if(nodes[id])nodes[id].hidden=key!==category;}calls.categories.push(category);}},source:initialSource,beautySettings:()=>options.peopleValues||[values],beautyUI(){},beautyApply(c,W,H){calls.legacy.push({c,W,H,values:{...values},people:(options.peopleValues||[values]).map(v=>({...v})),peek:h.BEAUTY.peek});return 'legacy-result';},beautySkinHair(c,W,H){calls.hair.push({c,W,H,values:{...values}});},queue(){calls.queued++;},RayLayers:{invalidate(){calls.invalidated++;}},RayCompose:{invalidate(){calls.composed++;},busy:false},RayRemove:{busy:false},RaySession:{record(label){calls.records.push(label);},refresh(){calls.refreshes++;},saveDraft(showMessage){calls.drafts.push({showMessage,source:h.source,document:h.RayMakeupLab.capture(),values:{...values}});return Promise.resolve(true);}},saveBtn:{click(){const entry={source:h.source,document:h.RayMakeupLab.capture(),values:{...values}};calls.saves.push(entry);h.beautyApply({},h.source.width,h.source.height);}},setTimeout(fn){const id=++nextTimer;timers.set(id,fn);return id;},clearTimeout(id){timers.delete(id);},addEventListener(type,fn){const values=listeners.get(type)||[];values.push(fn);listeners.set(type,values);}};
 h.window=h;if(options.inlineHTML)h.RAY_MAKEUP_LAB_HTML=options.inlineHTML;vm.createContext(h);vm.runInContext(fs.readFileSync(editorPath,'utf8'),h,{filename:editorPath});
 const frame=elements.find(el=>el.tagName==='IFRAME'),dialog=elements.find(el=>el.tagName==='DIALOG');frame.contentWindow.RayMakeup=engine;
 const api=h.RayMakeupLab,status=elements.find(el=>el.className.includes('ray-makeup-lab-status'));
 const flush=async()=>{for(let i=0;i<4;i++)await Promise.resolve();};
 const load=async()=>{await frame.emit('load');await flush();return api.prepare();};
 const send=async(data,{source=frame.contentWindow,origin=h.location.origin}={})=>{for(const fn of listeners.get('message')||[])await fn({source,origin,data});await flush();};
 return {h,api,values,initialSource,calls,nodes,frame,dialog,status,engine,flush,load,send,timers,beautyTool,nativeCategories,flushCloseEvents(){for(const emit of closeEvents.splice(0))emit();},setSource(value){h.source=value;h.BEAUTY.source=value;},buttons(id){return nodes[id].children.find(el=>el.className.includes('ray-makeup-lab-entry'))?.children||[];}};
}

test('full Lab replaces legacy cosmetics including brows while preserving original hair parameters and render order',()=>{
 const values={skin:.5,smooth:.3,lip:.7,blush:.4,hair:.8,brow:.6,hairColor:'#abcdef'},original={...values},events=[],document=sample(),image={width:320,height:240},context={};
 const result=Core.render({engine:{renderInto(c,W,H,src,doc){events.push('lab');assert.equal(c,context);assert.equal(src,image);assert.equal(doc,document);assert.deepEqual([W,H],[320,240]);assert.deepEqual(values,{...original,skin:0,smooth:0,lip:0,blush:0,brow:0});}},context,width:320,height:240,image,document,settings:[values,values],legacy(){events.push('hair');assert.equal(values.hair,.8);assert.equal(values.brow,0);assert.equal(values.hairColor,'#abcdef');assert.equal(values.skin,0);return 'result';}});
 assert.equal(result,'result');assert.deepEqual(events,['lab','hair']);assert.deepEqual(values,original);
});

test('legacy makeup is byte-compatible without a Lab document and exceptions cannot leave controls temporarily zeroed',()=>{
 const values={skin:.25,lip:.5,hair:.75},original={...values};let passes=0;
 assert.equal(Core.render({document:null,settings:[values],legacy(){passes++;assert.deepEqual(values,original);return 123;}}),123);assert.equal(passes,1);
 assert.throws(()=>Core.render({engine:{renderInto(){throw Error('render-fault');}},document:sample(),settings:[values],legacy(){passes++;}}),/render-fault/);assert.deepEqual(values,original);assert.equal(passes,1);
 assert.throws(()=>Core.render({engine:{renderInto(){}},document:sample(),settings:[values],legacy(){throw Error('hair-fault');}}),/hair-fault/);assert.deepEqual(values,original);assert.equal(Object.hasOwn(values,'smooth'),false);assert.equal(Object.hasOwn(values,'blush'),false);assert.equal(Object.hasOwn(values,'brow'),false);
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
 t.h.beautyApply({},320,240);assert.equal(t.calls.render.length,1);assert.equal(t.calls.render[0][4],captured);assert.equal(t.calls.legacy[0].values.skin,0);assert.equal(t.calls.legacy[0].values.lip,0);assert.equal(t.calls.legacy[0].values.hair,.72);assert.equal(t.calls.legacy[0].values.brow,0);assert.equal(t.values.brow,.48);assert.equal(t.values.skin,.45);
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
 const remove=t.buttons('beautySkin')[1];assert.equal(remove.hidden,false);remove.onclick();assert.equal(t.api.capture(),null);assert.deepEqual(t.values,before);t.h.beautyApply({},320,240);assert.equal(t.calls.legacy.at(-1).values.skin,.45);assert.equal(t.calls.legacy.at(-1).values.brow,.48);assert.equal(t.calls.legacy.at(-1).values.hair,.72);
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

// The old adapter may invoke brow-kit for detected faces and again for manual
// placement. Both paths must be neutral while full V5.90 owns the makeup.
test('detected and manual native brow rendering cannot paint over full Lab brows, while removing Lab restores both paths',()=>{
 const {createCanvas}=require('@napi-rs/canvas'),Brow=require('../dist/darkroom/brow-core.js'),W=320,H=240,face=[];
 for(const [side,index]of Brow.sides.map((v,i)=>[v,i]))side.ids.forEach((id,k)=>{const u=k<5?k/4:1-(k-5)/4;face[id]={x:index ? .72-u*.16 : .28+u*.16,y:.32+(k<5?-.008:.008)};});
 const values={brow:.68,browStyle:'natural',browColor:'#302c2b',hair:.72,hairColor:'#794437'},original={...values},canvas=createCanvas(W,H),ctx=canvas.getContext('2d');ctx.fillStyle='#bb9079';ctx.fillRect(0,0,W,H);
 const before=ctx.getImageData(0,0,W,H).data.slice();let hairPasses=0;const legacy=()=>{hairPasses++;assert.equal(values.hair,.72);Brow.render(ctx,W,H,[{face,values}],createCanvas);Brow.render(ctx,W,H,[{face,values}],createCanvas);};
 Core.render({engine:{renderInto(c){c.fillStyle='#e65a89';c.fillRect(150,170,20,5);}},context:ctx,width:W,height:H,image:canvas,document:sample(),settings:[values],legacy});
 const after=ctx.getImageData(0,0,W,H).data;for(let y=40;y<110;y++)for(let x=40;x<280;x++){const i=(y*W+x)*4;assert.deepEqual(after.slice(i,i+4),before.slice(i,i+4));}assert.equal(hairPasses,1);assert.deepEqual(values,original);
 const prior=ctx.getImageData(0,0,W,H).data.slice();Core.render({document:null,settings:[values],legacy});assert.notDeepEqual(ctx.getImageData(0,0,W,H).data,prior);assert.equal(hairPasses,2);assert.deepEqual(values,original);
});

test('full Lab suppresses the separate global manual-brow settings as well as detected people without changing hair',async()=>{
 const person={skin:.4,smooth:.2,lip:.5,blush:.3,brow:.7,hair:.81,hairColor:'#82475a'},t=harness({peopleValues:[person]});await t.load();t.api.restore(sample());const globalBefore={...t.values},personBefore={...person};
 t.h.beautyApply({},320,240);assert.equal(t.calls.legacy.length,1);assert.equal(t.calls.legacy[0].values.brow,0);assert.equal(t.calls.legacy[0].people[0].brow,0);assert.equal(t.calls.legacy[0].people[0].hair,.81);assert.equal(t.calls.legacy[0].values.hair,.72);assert.deepEqual(t.values,globalBefore);assert.deepEqual(person,personBefore);
 t.api.restore(null);t.h.beautyApply({},320,240);assert.equal(t.calls.legacy.at(-1).values.brow,.48);assert.equal(t.calls.legacy.at(-1).people[0].brow,.7);assert.deepEqual(person,personBefore);
});

test('the Makeup navigation opens the full Lab and keeps the existing dye screen and its values separate',async()=>{
 const t=harness();await t.load();const nav=t.h.document.getElementById('rayMakeupNavigation'),makeup=t.h.document.getElementById('rayFullMakeup'),hair=t.h.document.getElementById('rayKeepHair');
 assert.ok(nav);assert.deepEqual(nav.children.map(el=>el.dataset.makeupCategory).sort(),['ai','hair','looks','makeup']);assert.equal(t.nodes.beautySkin.hidden,false);assert.equal(t.nodes.beautyHair.hidden,true);assert.equal(t.nodes.beautyBrow.hidden,true);assert.equal(t.buttons('beautyLip').length,0);assert.equal(t.buttons('beautyBlush').length,0);
 const before={...t.values};await makeup.emit('click');await t.flush();assert.equal(t.dialog.open,true);assert.equal(t.calls.opens.at(-1)[2].tab,null);assert.equal(t.calls.opens.at(-1)[2].section,'makeup');
 const full=sample();Object.assign(full.faces[0].settings,{brow:{enabled:true,left:{shape:'hair',intensity:75}},lashes:{enabled:true,left:{intensity:64}},shadow:{enabled:true,left:{intensity:42}},gloss:{glossyEyes:55}});
 await t.send({type:'ray-makeup:document',document:full,action:'hair'});assert.equal(t.dialog.open,false);assert.equal(t.nodes.beautySkin.hidden,true);assert.equal(t.nodes.beautyHair.hidden,false);assert.equal(hair.attrs['aria-pressed'],'true');assert.deepEqual(t.api.capture(),full);assert.deepEqual(t.values,before);assert.equal(t.calls.opens.length,1,'switching to dye must not launch a second Lab');
 await makeup.emit('click');await t.flush();assert.equal(t.dialog.open,true);assert.equal(t.nodes.beautySkin.hidden,false);assert.equal(t.nodes.beautyHair.hidden,true);assert.deepEqual(t.calls.opens.at(-1)[1],full);assert.equal(t.calls.opens.at(-1)[1].faces[0].settings.gloss.glossyEyes,55);assert.deepEqual(t.values,before);await t.send({type:'ray-makeup:cancel'});
 await hair.emit('click');assert.equal(t.nodes.beautyHair.hidden,false);assert.equal(t.dialog.open,false);assert.deepEqual(t.api.capture(),full);assert.deepEqual(t.values,before);
});

test('the outer Makeup toolbar enters full V5.90 once, while returning to an already selected dye screen stays on dye',async()=>{
 const t=harness();await t.load();await t.beautyTool.emit('click');await t.flush();assert.equal(t.dialog.open,true);assert.equal(t.calls.opens.length,1);assert.equal(t.calls.opens[0][2].tab,null);assert.equal(t.calls.opens[0][2].section,'ai');await t.send({type:'ray-makeup:cancel'});
 t.api.openHair();assert.equal(t.nodes.beautyHair.hidden,false);await t.beautyTool.emit('click');await t.flush();assert.equal(t.calls.opens.length,1);assert.equal(t.dialog.open,false);assert.equal(t.nodes.beautyHair.hidden,false);assert.equal(t.values.hair,.72);
});

test('a v120 partial Lab document remains editable without silently enabling its saved disabled eye settings',async()=>{
 const t=harness(),saved=sample();delete saved.scope;saved.faces[0].settings.brow={enabled:false,left:{intensity:0}};saved.faces[0].settings.lashes={enabled:false,left:{intensity:0}};saved.faces[0].settings.gloss={glossyEyes:0};await t.load();t.api.restore(saved);const previous=copy(saved);
 await t.api.open('brow');assert.equal(t.calls.opens.at(-1)[1],saved);assert.equal(t.calls.opens.at(-1)[2].tab,'brow');assert.deepEqual(saved,previous);await t.send({type:'ray-makeup:cancel'});assert.equal(t.api.capture(),saved);assert.equal(saved.faces[0].settings.brow.enabled,false);assert.equal(t.values.brow,.48);assert.equal(t.values.hair,.72);
});


test('a v120 document with no scope keeps native brow pixels until the user explicitly applies the full V5.90 scope',()=>{
 const {createCanvas}=require('@napi-rs/canvas'),Brow=require('../dist/darkroom/brow-core.js'),W=320,H=240,face=[];
 Brow.sides.forEach((side,index)=>side.ids.forEach((id,k)=>{const u=k<5?k/4:1-(k-5)/4;face[id]={x:index ? .72-u*.16 : .28+u*.16,y:.32+(k<5?-.008:.008)};}));
 const make=()=>{const c=createCanvas(W,H);const ctx=c.getContext('2d');ctx.fillStyle='#bb9079';ctx.fillRect(0,0,W,H);return c;},values={skin:.3,smooth:.2,lip:.6,blush:.4,brow:.68,browStyle:'natural',browColor:'#302c2b',hair:.72,hairColor:'#794437'},old=sample();delete old.scope;
 const original={...values},reference=make(),expected=reference.getContext('2d');Brow.render(expected,W,H,[{face,values}],createCanvas);const expectedPixels=expected.getImageData(0,0,W,H).data;
 const canvas=make(),ctx=canvas.getContext('2d');Core.render({engine:{renderInto(){}},context:ctx,width:W,height:H,image:canvas,document:old,settings:[values],legacy(){assert.equal(values.brow,.68);assert.equal(values.skin,0);assert.equal(values.hair,.72);Brow.render(ctx,W,H,[{face,values}],createCanvas);}});assert.deepEqual(ctx.getImageData(0,0,W,H).data,expectedPixels,'old saved documents retain the v120 native brow result');assert.deepEqual(values,original);assert.equal(Object.hasOwn(old,'scope'),false);
 const full=make(),fc=full.getContext('2d'),before=fc.getImageData(0,0,W,H).data.slice();Core.render({engine:{renderInto(){}},context:fc,width:W,height:H,image:full,document:{...old,scope:'full'},settings:[values],legacy(){assert.equal(values.brow,0);assert.equal(values.hair,.72);Brow.render(fc,W,H,[{face,values}],createCanvas);}});assert.deepEqual(fc.getImageData(0,0,W,H).data,before,'full scope replaces the old brow while keeping the dye setting');assert.deepEqual(values,original);
});

test('reopening an old partial document does not change its native brow until an explicit full document is accepted',async()=>{
 const t=harness(),old=sample();delete old.scope;await t.load();t.api.restore(old);t.h.beautyApply({},320,240);assert.equal(t.calls.legacy.at(-1).values.brow,.48);assert.equal(t.calls.legacy.at(-1).values.skin,0);assert.equal(t.calls.legacy.at(-1).values.hair,.72);
 await t.api.open('brow');assert.equal(t.calls.opens.at(-1)[1],old);await t.send({type:'ray-makeup:cancel'});assert.equal(t.api.capture(),old);assert.equal(Object.hasOwn(old,'scope'),false);t.h.beautyApply({},320,240);assert.equal(t.calls.legacy.at(-1).values.brow,.48);
 await t.api.open('brow');const full={...copy(old),scope:'full'};await t.send({type:'ray-makeup:document',document:full});assert.equal(t.api.capture().scope,'full');t.h.beautyApply({},320,240);assert.equal(t.calls.legacy.at(-1).values.brow,0);assert.equal(t.calls.legacy.at(-1).values.hair,.72);assert.equal(t.values.brow,.48);assert.equal(t.values.hair,.72);assert.equal(Object.hasOwn(old,'scope'),false);
});


test('visible AI, look and manual entries route to the existing Lab without resetting selected people, their formula or hair',async()=>{
 const t=harness();await t.load();const saved=sample();saved.selectedId=2;saved.tab='brow';saved.faces.push({id:2,settings:{lip:{intensity:71,color:'#b54e70'},brow:{enabled:true,left:{intensity:54}},shadow:{enabled:true,right:{intensity:48}}}});t.h.BEAUTY.selected=1;t.api.restore(saved);const previous=copy(saved),values={...t.values};
 for(const[id,section]of[['rayAccessAIParent','ai'],['rayAccessLooksParent','looks'],['rayFullMakeup','makeup']]){
  const button=t.h.document.getElementById(id);assert.ok(button,id+' must be an actual visible entry');assert.equal(button.hidden,false);assert.equal(button.disabled,false);const count=t.calls.opens.length;
  await button.emit('click');await t.flush();assert.equal(t.calls.opens.length,count+1);assert.equal(t.calls.opens.at(-1)[2].section,section);assert.equal(t.calls.opens.at(-1)[1],saved);assert.equal(t.calls.opens.at(-1)[0],t.initialSource);assert.equal(t.calls.opens.at(-1)[1].selectedId,2);assert.equal(t.calls.opens.at(-1)[2].tab,null);assert.equal(saved.tab,'brow');assert.deepEqual(saved,previous);assert.deepEqual(t.values,values);assert.equal(t.h.BEAUTY.selected,1);await t.send({type:'ray-makeup:cancel'});assert.equal(t.api.capture(),saved);
 }
 const count=t.calls.opens.length;await t.h.document.getElementById('rayKeepHair').emit('click');assert.equal(t.calls.opens.length,count);assert.equal(t.nodes.beautyHair.hidden,false);assert.equal(t.api.capture(),saved);assert.equal(t.h.BEAUTY.selected,1);assert.deepEqual(saved,previous);assert.deepEqual(t.values,values);assert.equal(t.h.source,t.initialSource);
});

test('AI and look shortcuts open their named sections after returning from dye without applying a new formula',async()=>{
 const t=harness();await t.load();const saved=sample();t.api.restore(saved);t.api.openHair();const before=copy(saved),values={...t.values};
 for(const[method,section]of[['openAI','ai'],['openLooks','looks']]){assert.equal(typeof t.api[method],'function');assert.equal(await t.api[method](),true);assert.equal(t.dialog.open,true);assert.equal(t.nodes.beautyHair.hidden,true);assert.equal(t.calls.opens.at(-1)[2].section,section);assert.equal(t.calls.opens.at(-1)[1],saved);assert.deepEqual(t.api.capture(),before);assert.deepEqual(t.values,values);await t.send({type:'ray-makeup:cancel'});}
 assert.equal(t.calls.render.length,0,'navigation may not apply or flatten a different look');assert.equal(t.h.source,t.initialSource);
});

test('a stale visible canvas is never revealed before its current editable source is ready',async()=>{
 let ready=false,finish;const t=harness({deferReady:true,hasImage:()=>ready,openForRay:()=>new Promise(resolve=>finish=resolve)});await t.load();
 assert.equal(t.calls.pauses.length,0,'preparing the hidden engine does not suspend RAY');
 const opening=t.api.open('finish');await t.flush();assert.equal(t.dialog.open,false);assert.equal(t.calls.activePauses,1);assert.equal(t.calls.pauses[0].refineOnResume,false);
 const options=t.calls.opens[0][2];assert.equal(options.onReady(),false,'last canvas pixels without a source are not ready');assert.equal(t.dialog.open,false);
 ready=true;assert.equal(options.onReady(),true);assert.equal(t.dialog.open,true);finish(true);assert.equal(await opening,true);
 await t.send({type:'ray-makeup:document',document:sample()});assert.ok(t.api.capture());assert.equal(t.calls.activePauses,0);assert.equal(t.calls.releases,1);assert.equal(t.calls.queued,1,'accepted document queues the outer preview once');
});

test('queued close from the previous session cannot cancel a reopened source or release its preview lease',async()=>{
 const jobs=[];let ready=true;const t=harness({queuedClose:true,deferReady:true,hasImage:()=>ready,openForRay:()=>new Promise(resolve=>jobs.push(resolve))});await t.load();
 const first=t.api.open();await t.flush();t.calls.opens[0][2].onReady();jobs[0](true);assert.equal(await first,true);await t.send({type:'ray-makeup:cancel'});assert.equal(t.dialog.open,false);assert.equal(t.calls.releases,1);
 ready=false;const second=t.api.open('lip');await t.flush();assert.equal(t.dialog.open,false);assert.equal(t.calls.activePauses,1);t.flushCloseEvents();assert.equal(t.calls.activePauses,1);assert.equal(t.calls.cancels,1);
 ready=true;t.calls.opens[1][2].onReady();jobs[1](true);assert.equal(await second,true);assert.equal(t.dialog.open,true);
 await t.send({type:'ray-makeup:document',document:sample()});assert.ok(t.api.capture());assert.equal(t.calls.activePauses,0);assert.equal(t.calls.releases,2);t.flushCloseEvents();assert.equal(t.calls.cancels,2);
});

test('a delayed previous close delivered after a new modal is shown preserves the new editable session',async()=>{
 const t=harness({queuedClose:true});await t.load();await t.api.open();await t.send({type:'ray-makeup:cancel'});await t.api.open('blush');assert.equal(t.dialog.open,true);t.flushCloseEvents();assert.equal(t.dialog.open,true);assert.equal(t.calls.activePauses,1);
 await t.send({type:'ray-makeup:document',document:sample()});assert.ok(t.api.capture());assert.equal(t.calls.activePauses,0);assert.equal(t.calls.releases,2);t.flushCloseEvents();
});

test('canceled source callbacks and jobs cannot reveal or clear the current photo',async()=>{
 const jobs=[];const t=harness({deferReady:true,openForRay:()=>new Promise(resolve=>jobs.push(resolve))});await t.load();const first=t.api.open();await t.flush();t.api.reset();const oldReady=t.calls.opens[0][2].onReady;
 const second=t.api.open('blush');await t.flush();assert.equal(oldReady(),false);assert.equal(t.dialog.open,false);assert.equal(t.calls.activePauses,1);
 t.calls.opens[1][2].onReady();jobs[0](true);assert.equal(await first,false);assert.equal(t.dialog.open,true);assert.equal(t.calls.activePauses,1);jobs[1](true);assert.equal(await second,true);await t.send({type:'ray-makeup:document',document:sample()});assert.ok(t.api.capture());assert.equal(t.calls.activePauses,0);assert.equal(t.calls.releases,2);
});

test('missing sources, failed opens, reset and native dialog close release their preview lease once',async()=>{
 for(const options of [{openForRay:()=>false},{hasImage:()=>false},{openForRay:()=>Promise.reject(Error('decode failed'))}]){
  const t=harness(options);await t.load();assert.equal(await t.api.open(),false);assert.equal(t.dialog.open,false);assert.equal(t.calls.activePauses,0);assert.equal(t.calls.releases,1);t.api.reset();assert.equal(t.calls.releases,1);
 }
 const t=harness();await t.load();await t.api.open();t.dialog.close();assert.equal(t.calls.activePauses,0);assert.equal(t.calls.releases,1);assert.equal(t.calls.cancels,1);await t.send({type:'ray-makeup:document',document:sample()});assert.equal(t.api.capture(),null);
 const loading=harness();const opening=loading.api.open();await loading.flush();loading.setSource({width:320,height:240});await loading.load();assert.equal(await opening,false);assert.equal(loading.calls.activePauses,0);assert.equal(loading.calls.releases,1);assert.equal(loading.calls.opens.length,0);
});

test('the hair preview cache key tracks settings and recognition identity without reading mask pixels',async()=>{
 const t=harness();await t.load();assert.equal(t.engine.afterPreviewKey(),'');await t.api.open();const first=t.engine.afterPreviewKey();assert.equal(typeof first,'string');assert.equal(t.engine.afterPreviewKey(),first);
 t.values.hairColor='#bb8899';const next=t.engine.afterPreviewKey();assert.notEqual(next,first);t.h.BEAUTY.maps={get hair(){throw Error('mask raster was read');}};const recognized=t.engine.afterPreviewKey();assert.notEqual(recognized,next);assert.equal(t.engine.afterPreviewKey(),recognized);t.h.BEAUTY.faces=[];assert.notEqual(t.engine.afterPreviewKey(),recognized);
 t.values.hair=0;assert.equal(t.engine.afterPreviewKey(),'');t.values.hair=.5;await t.send({type:'ray-makeup:cancel'});assert.equal(t.engine.afterPreviewKey(),'');
});
