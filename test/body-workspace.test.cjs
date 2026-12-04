const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {fitSize}=require('../dist/darkroom/body-ai/workspace.js');
const Workspace=require('../dist/darkroom/workspace-layout.js');
test('settling to a smaller preview buffer cannot shrink the displayed body-editing photograph',()=>{
 for(const space of [[390,310],[390,650],[1253,532],[1253,773]]){
  const expected=fitSize(1200,1600,...space);
  for(const buffer of [[1200,1600],[900,1200],[300,400],[75,100]]){
   const display=fitSize(...buffer,...space);
   assert.ok(Math.abs(display.width-expected.width)<.001);assert.ok(Math.abs(display.height-expected.height)<.001);
   assert.ok(display.width<=space[0]+.001&&display.height<=space[1]+.001);
  }
 }
});
test('every tool keeps display size independent of source and settled canvas dimensions',()=>{
 for(const [W,H]of [[3024,4032],[4032,3024],[8000,1600]]){
  const expected=Workspace.fitSize(W,H,394,280);for(const k of [1,.5,.1]){const shown=Workspace.fitSize(W*k,H*k,394,280);assert.ok(Math.abs(shown.width-expected.width)<1e-6);assert.ok(Math.abs(shown.height-expected.height)<1e-6);}
 }
 for(const tool of ['text','background','people','remove','body','adjust']){const tray=Workspace.limits(542,tool);assert.ok(tray.min<=88&&tray.min<=tray.normal&&tray.normal<tray.max);assert.ok(542-tray.max>=180,'even an expanded tray leaves photo and navigation space');}
 // v140: các tab chỉnh chính dùng chung chiều cao với Bộ lọc, nên khung ảnh không co lại khi bấm Điều chỉnh, Nắng, Chỉnh dáng.
 for(const tool of ['adjust','sun','body','beauty','all'])assert.equal(Workspace.limits(542,tool).normal,Workspace.limits(542,'film').normal,tool);
 for(const tool of ['text','people','remove'])assert.ok(Workspace.limits(542,tool).normal>Workspace.limits(542,tool).min,tool+' keeps room for its placement controls');
});
test('main tools start compact while placement defaults stay bounded across screen sizes',()=>{
 for(const [width,height]of [[320,400],[390,667],[430,932],[844,390],[1280,800]]){
  const common=Workspace.limits(height,'film',width);
  for(const tool of ['adjust','sun','body','beauty','all'])assert.deepEqual(Workspace.limits(height,tool,width),common,tool);
  for(const tool of ['film','adjust','beauty','background','text','people','remove']){
   const tray=Workspace.limits(height,tool,width);
   assert.ok(tray.min>=64&&tray.min<=88);assert.ok(tray.min<=tray.normal&&tray.normal<=tray.max);assert.ok(tray.max<=400&&tray.max<=height*.52);
   if(['film','adjust','beauty'].includes(tool))assert.equal(tray.normal,tray.min);
   else if(height>=600)assert.ok(tray.normal>=180&&tray.normal<=260);
  }
 }
 assert.equal(Workspace.limits(667,'beauty',390).normal,667*.13);
 assert.equal(Workspace.limits(932,'beauty',430).normal,88);
 for(const tool of ['text','people','remove'])assert.equal(Workspace.limits(667,tool,390).normal,667*.30);
 assert.equal(Workspace.limits(667,'background',390).normal,220);
});
test('closing the tool tray grows the photo in the available space without changing its aspect ratio',()=>{
 const before=fitSize(4032,3024,390,240),after=fitSize(4032,3024,390,590);
 assert.ok(after.height>=before.height);assert.equal(after.width/after.height,4032/3024);
 assert.equal(fitSize(0,400,390,590),null);assert.equal(fitSize(300,400,390,0),null);
});

function workspaceHarness(width=393,height=640){
 const styles={},observers=[],frames=new Map();let appWidth=width,appHeight=height,nextFrame=1,drag,draws=0;
 const node=()=>({attributes:{},style:{},children:[],append(...children){this.children.push(...children);},setAttribute(key,value){this.attributes[key]=value;}}),scroll={scrollTop:31},panel={querySelector:()=>scroll,prepend(child){this.grip=child;}},app={dataset:{},style:{setProperty(key,value){styles[key]=value;}},querySelector:()=>panel,getBoundingClientRect:()=>({width:appWidth,height:appHeight})};
 const wrap={getBoundingClientRect:()=>({width:appWidth-8,height:Math.max(1,appHeight-164-parseFloat(styles['--editor-controls-height']))})},original={style:{}},view={width:1200,height:900,style:{}},source={width:4032,height:3024};
 const document={body:{dataset:{editorTool:'film'}},querySelector:selector=>selector==='.film-workspace'?app:null,getElementById:id=>id==='canvasWrap'?wrap:id==='sessionOriginal'?original:null,createElement:node};
 const context={document,source,view,draw(){draws++;},RayControls:{bindDrag(grip,handlers){drag=handlers;},onToolChange(tool){document.body.dataset.editorTool=tool;}},ResizeObserver:class{constructor(callback){this.callback=callback;}observe(target){observers.push({target,callback:this.callback});}},requestAnimationFrame(callback){const id=nextFrame++;frames.set(id,callback);return id;},syncOval(){},syncLeakHandle(){},syncNangHandle(){},syncBody(){}};
 context.window=context;vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../dist/darkroom/workspace-layout.js'),'utf8'),context);
 const flush=()=>{while(frames.size){const pending=[...frames.values()];frames.clear();for(const callback of pending)callback();}};flush();
 return{context,app,scroll,source,view,original,grip:panel.grip,height:()=>parseFloat(styles['--editor-controls-height']),flush,change(tool){context.RayControls.onToolChange(tool);flush();},redraw(){context.draw();flush();},resize(w,h){appWidth=w;appHeight=h;for(const observer of observers)if(observer.target===app)observer.callback();flush();},dragBy(dy){const state=drag.start();drag.move(state,{dy});drag.end(state);flush();},draws:()=>draws};
}
test('common tools initially keep a large photo until the user explicitly expands the shared tray',()=>{
 const h=workspaceHarness(),compact=Workspace.limits(640,'film',393).min;
 assert.equal(h.height(),Math.round(compact));assert.equal(h.grip.attributes['aria-expanded'],'false');assert.equal(h.app.dataset.controlsCompact,'true');
 const display={...h.view.style};for(const tool of ['adjust','sun','body','beauty','all','film']){h.change(tool);assert.equal(h.height(),Math.round(compact));assert.deepEqual(h.view.style,display);}
 h.grip.onclick({detail:0});h.flush();assert.equal(h.height(),Math.round(Workspace.limits(640,'film',393).max));assert.equal(h.grip.attributes['aria-expanded'],'true');
 assert.ok(parseFloat(h.view.style.height)<parseFloat(display.height),'explicit expansion gives space to the controls');
});
test('explicit expanded, dragged and collapsed sizes survive redraws, main-tab changes and viewport resizing',()=>{
 const h=workspaceHarness(393,844),beforeSource={...h.source};h.grip.onclick({detail:0});h.flush();const expanded=h.height();assert.equal(expanded,400);
 h.redraw();assert.equal(h.height(),expanded);assert.equal(h.draws(),1);
 for(const tool of ['adjust','sun','body','beauty','film']){h.change(tool);assert.equal(h.height(),expanded);}
 h.resize(393,600);assert.equal(h.height(),Math.round(Workspace.limits(600,'film',393).max));h.resize(393,844);assert.equal(h.height(),expanded,'a temporary viewport clamp does not overwrite the chosen size');
 h.dragBy(120);assert.equal(h.height(),280);h.redraw();h.change('adjust');h.resize(430,850);assert.equal(h.height(),280);
 h.change('background');assert.equal(h.height(),260,'placement keeps its independent default');h.change('body');assert.equal(h.height(),280,'placement does not overwrite the shared main size');
 const shown={...h.view.style};h.view.width=300;h.view.height=225;h.redraw();assert.deepEqual(h.view.style,shown,'a smaller settled buffer retains display dimensions');assert.deepEqual(h.original.style,h.view.style);assert.deepEqual(h.source,beforeSource);
 h.grip.onclick({detail:0});h.flush();assert.equal(h.height(),88);h.change('beauty');h.redraw();h.resize(393,844);assert.equal(h.height(),88);assert.equal(h.grip.attributes['aria-expanded'],'false');
});
