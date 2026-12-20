const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {Timeline}=require('../dist/darkroom/edit-history.js');
const source=fs.readFileSync(require.resolve('../dist/darkroom/session.js'),'utf8');
const doc=(lip=60)=>({kind:'ray-makeup-lab',version:1,engine:'5.90',width:80,height:60,faces:[{id:1,settings:{lip:{intensity:lip,color:'#c04b65'}}}],segmentation:{width:2,height:1,hair:new Uint8Array([0,255])}});
function harness({cold=false}={}){
 const node=()=>({style:{},dataset:{},classList:{toggle(){},remove(){},contains(){return false;}},setAttribute(){}}),nodes=new Map(),events=[];
 let current=null,ready=!cold,resolvePrepare;
 const h={console,RayEditHistory:{Timeline},P:{temp:.1,stampScale:1,rayNangPho:0,dehaze:0,detail:0,fill:0,rayMatch:0,rayMatchLook:null,rescueLight:0,rescueSharp:0,filmTex:0},F:{},NK:{},LK:{},source:{width:80,height:60},exportLong:null,BODY:{parts:[],sel:0,peek:false},BODY_HIST:{undo:[],redo:[],pending:null},BODY_AI:{busy:false},BEAUTY:{maps:null,faces:[],instances:[],ready:{hair:true},selected:0,nextPerson:1,values:{hair:.65,hairColor:'#a83c50'},people:[],busy:false,job:0},document:{querySelector:()=>node(),querySelectorAll:()=>[],getElementById:id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);},body:{dataset:{editorTool:'beauty'}}},clearTimeout(){},syncControls(){},drawReadout(){},beautyRenderPeople(){},beautyUI(){},bodyUI(){},bodyHistUI(){},syncOval(){},syncLeakHandle(){},syncNangHandle(){},syncBody(){},queue(){events.push('render');},update(){},scheduleSave(){events.push('save');},showResult(){},BuongToiApp:{showTools(){}},RayPhotoEdit:{capture:()=>({width:80,height:60,matrix:[1,0,0,1,0,0]}),restore(){},reset(){}},cancel:node(),apply:node(),resume:node(),RayMakeupLab:{capture:()=>current,signature:value=>JSON.stringify(value===undefined?current:value),restore(value){assert.ok(ready||!value,'renderer must be prepared before restoring Lab state');events.push(value?'lab-restore':'lab-clear');current=value;},reset(){events.push('lab-reset');current=null;},prepare(){events.push('prepare');return new Promise(resolve=>{resolvePrepare=()=>{ready=true;events.push('prepared');resolve();};});}}};h.window=h;h.parent=h;
 vm.createContext(h);
 const draft=source.slice(source.indexOf(' async function restoreDraft('),source.indexOf(' function changedLabel(')),reset=source.slice(source.indexOf(' function reset(file,'),source.indexOf(' function beforeReplace('));
 vm.runInContext(source.slice(0,source.indexOf(' const floating='))+'let lastPoster=null;'+draft+reset+'window.fixture={capture,restore,keyOf,history,restoreDraft,reset,get stageBase(){return stageBase;}};})();',h);
 return{h,events,api:h.fixture,set(value){current=value;},get(){return current;},finishPrepare(){resolvePrepare();}};
}
test('makeup Lab edits are distinct reversible session steps without changing hair dye or film settings',()=>{
 const f=harness(),a=f.api.capture();assert.equal(a.makeupLab,null);assert.equal(JSON.parse(a.key).makeupLab,undefined);f.api.history.reset(a);
 const made=doc();f.set(made);const b=f.api.capture();assert.notEqual(b.key,a.key);assert.equal(b.makeupLab,made);f.api.history.push(b,'Trang điểm V5.90');
 f.set(doc(88));f.api.history.push(f.api.capture(),'Tăng son');
 f.api.restore(f.api.history.undo());assert.equal(f.get().faces[0].settings.lip.intensity,60);
 f.api.restore(f.api.history.undo());assert.equal(f.get(),null);assert.equal(f.h.BEAUTY.values.hair,.65);assert.equal(f.h.P.temp,.1);
 f.api.restore(f.api.history.redo());assert.equal(f.get().faces[0].settings.lip.intensity,60);assert.equal(f.h.BEAUTY.values.hairColor,'#a83c50');
 const reopened=new Timeline();reopened.restore(structuredClone(f.api.history.serialize()));f.api.restore(reopened.redo());assert.equal(f.get().faces[0].settings.lip.intensity,88);assert.deepEqual([...f.get().segmentation.hair],[0,255]);
});
test('restoring a pre-Lab snapshot clears the new makeup state and retains its original session key',()=>{
 const f=harness(),old=f.api.capture();delete old.makeupLab;const key=old.key;
 f.set(doc());assert.notEqual(f.api.capture().key,key);f.api.restore(old);assert.equal(f.get(),null);assert.equal(f.api.capture().key,key);
 delete f.h.RayMakeupLab;assert.equal(f.api.capture().key,key,'absence of adapter preserves the legacy key');
});
test('cold draft restoration waits for the Lab renderer before any document is restored or rendered',async()=>{
 const f=harness({cold:true}),base=f.api.capture();f.set(doc());const current=f.api.capture();const draft={version:1,history:{entries:[{snapshot:base},{snapshot:current}],cursor:1},current,stageBase:current,tool:'beauty'};f.set(null);
 const pending=f.api.restoreDraft(structuredClone(draft),'restored');assert.deepEqual(f.events,['prepare']);assert.equal(f.get(),null);
 f.finishPrepare();await pending;assert.equal(f.get().faces[0].settings.lip.intensity,60);assert.ok(f.events.indexOf('prepared')<f.events.indexOf('lab-restore'));assert.ok(f.events.indexOf('lab-restore')<f.events.indexOf('render'));assert.deepEqual([...f.api.stageBase.makeupLab.segmentation.hair],[0,255]);
});
test('cold drafts also preload Lab edits kept only in a future redo entry',async()=>{
 const f=harness({cold:true}),base=f.api.capture();f.set(doc());const future=f.api.capture();f.set(null);
 const pending=f.api.restoreDraft({version:1,history:{entries:[{snapshot:base},{snapshot:future}],cursor:0},current:base,tool:'film'});assert.deepEqual(f.events,['prepare']);f.finishPrepare();await pending;assert.equal(f.get(),null);
 f.api.restore(f.api.history.redo());assert.equal(f.get().faces[0].settings.lip.intensity,60);
});
test('changing the source during a cold restore never installs makeup on the new image',async()=>{
 const f=harness({cold:true});f.set(doc());const current=f.api.capture();f.set(null);
 const pending=f.api.restoreDraft({version:1,history:{entries:[{snapshot:current}],cursor:0},current});f.h.source={width:90,height:70};f.finishPrepare();await assert.rejects(pending,/Ảnh đã đổi/);assert.equal(f.get(),null);assert.ok(!f.events.includes('lab-restore'));
});


test('opening another source clears Lab state before the new initial history snapshot',()=>{
 const f=harness();f.set(doc());f.api.history.reset(f.api.capture());f.api.reset({name:'next.jpg'});assert.equal(f.get(),null);assert.ok(f.events.includes('lab-reset'));assert.equal(f.api.history.cursor,0);assert.equal(f.api.history.current().makeupLab,null);assert.equal(f.api.capture().makeupLab,null);
});
