const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const mobile=require('../dist/editor-mobile.js');
const source=fs.readFileSync(require.resolve('../dist/darkroom/workspace-dock.js'),'utf8');

function harness({mobileFirst=false,beforeInstall}={}){
 const mutations=[],resizes=[],frames=new Map(),events=new Map(),mediaListeners=[];let nextFrame=1,fits=0;
 const doc={};
 class Node{
  constructor(tag='div',className='',id=''){this.tagName=tag;this.className=className;this.id=id;this.ownerDocument=doc;this.children=[];this.parentNode=null;this.attrs={};this.dataset={};this.style={};this.hidden=false;this.listeners=new Map();this.rect={left:0,top:0,right:0,bottom:0,width:0,height:0};}
  get classList(){const node=this,values=()=>new Set(node.className.split(/\s+/).filter(Boolean)),write=set=>{node.className=[...set].join(' ');};return{contains:value=>values().has(value),add(...items){const set=values();items.forEach(value=>set.add(value));write(set);},remove(...items){const set=values();items.forEach(value=>set.delete(value));write(set);},toggle(value,on){const set=values(),active=on??!set.has(value);active?set.add(value):set.delete(value);write(set);return active;}};}
  get nextSibling(){const siblings=this.parentNode?.children,index=siblings?.indexOf(this);return index>=0?siblings[index+1]||null:null;}
  insertBefore(node,anchor=null){if(node===anchor)return;node.remove();const index=anchor===null?this.children.length:this.children.indexOf(anchor);assert.ok(index>=0,'anchor belongs to this parent');this.children.splice(index,0,node);node.parentNode=this;return node;}
  append(...nodes){nodes.forEach(node=>this.insertBefore(node));}
  prepend(...nodes){[...nodes].reverse().forEach(node=>this.insertBefore(node,this.children[0]||null));}
  before(node){this.parentNode.insertBefore(node,this);}
  after(node){this.parentNode.insertBefore(node,this.nextSibling);}
  remove(){if(this.parentNode){const siblings=this.parentNode.children;siblings.splice(siblings.indexOf(this),1);this.parentNode=null;}}
  setAttribute(key,value){this.attrs[key]=String(value);}
  getAttribute(key){return this.attrs[key]??null;}
  matches(selector){if(selector.startsWith('.'))return this.classList.contains(selector.slice(1));if(selector.startsWith('#'))return this.id===selector.slice(1);const attr=selector.match(/^(\w+)\[([^=]+)="([^"]+)"\]$/);return attr?this.tagName===attr[1]&&this.attrs[attr[2]]===attr[3]:this.tagName===selector;}
  querySelectorAll(selector){const direct=selector.startsWith(':scope>'),query=direct?selector.slice(7):selector,out=[];for(const child of this.children){if(child.matches(query))out.push(child);if(!direct)out.push(...child.querySelectorAll(query));}return out;}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  contains(node){return this===node||this.children.some(child=>child.contains(node));}
  closest(selector){return selector.split(',').some(item=>this.matches(item))?this:this.parentNode?.closest(selector)||null;}
  addEventListener(type,fn){const listeners=this.listeners.get(type)||[];listeners.push(fn);this.listeners.set(type,listeners);}
  click(){this.onclick?.({target:this});for(const listener of this.listeners.get('click')||[])listener({target:this});}
  getBoundingClientRect(){return this.rect;}
 }
 doc.body=new Node('body');doc.createElement=tag=>new Node(tag);doc.createComment=()=>new Node('#comment');doc.querySelector=selector=>doc.body.querySelector(selector);doc.getElementById=id=>doc.body.querySelector('#'+id);doc.addEventListener=()=>{};
 const node=(name,tag='div',id='')=>new Node(tag,name,id),app=node('film-workspace app'),stage=node('stage'),presets=node('preset-dock'),panel=node('panel'),scroll=node('scroll'),group=node('grp'),tabs=node('editor-tabs'),apply=node('session-apply-bar'),quick=node('session-quick'),head=node('preset-dock-head'),strength=node('filter-strength'),scope=node('adjust-scope-bar'),shapes=node('adjust-shape-picker'),search=node('preset-search','input'),composer=node('aic-entry'),tool=node('','button'),applyButton=node('','button');
 doc.body.append(app);app.append(stage,presets,tabs,apply,panel);stage.append(quick);presets.append(head,search,strength,scope,shapes,composer);panel.append(scroll);scroll.append(group);tabs.append(tool);apply.append(applyButton);
 const parentBody=new Node('body'),media={matches:true,addEventListener(type,callback){assert.equal(type,'change');mediaListeners.push(callback);}},requestAnimationFrame=callback=>{const id=nextFrame++;frames.set(id,callback);return id;};
 class MutationObserver{constructor(callback){this.callback=callback;}observe(target,options){mutations.push({target,options,callback:this.callback});}}
 class ResizeObserver{constructor(callback){this.callback=callback;}observe(target){resizes.push({target,callback:this.callback});}}
 const win={parent:{document:{body:parentBody}},RayWorkspace:{fitPhoto(){fits++;}},MutationObserver,ResizeObserver,requestAnimationFrame,matchMedia(){return media;},addEventListener(type,callback){const listeners=events.get(type)||[];listeners.push(callback);events.set(type,listeners);}};
 const context=vm.createContext({window:win,document:doc,MutationObserver,ResizeObserver,requestAnimationFrame});
 beforeInstall?.({tool,applyButton,search,scope,scroll});if(mobileFirst)mobile.init(doc,win);
 const install=()=>vm.runInContext(source,context);install();
 const flush=()=>{while(frames.size){const callbacks=[...frames.values()];frames.clear();callbacks.forEach(callback=>callback());}};
 return{doc,win,parentBody,app,stage,presets,panel,scroll,group,tabs,apply,tool,applyButton,head,strength,scope,shapes,search,composer,node,install,flush,mutations,resizes,frames,fits:()=>fits,mutate(){for(const observer of mutations)if(observer.target===app)observer.callback();},resize(){for(const callback of events.get('resize')||[])callback();},viewport(mobile){media.matches=mobile;mediaListeners.forEach(callback=>callback({matches:mobile}));}};
}

test('a bounded dock reuses controls, preserving handlers, visibility, values and direct control groups',()=>{
 let changes=0,applied=0;const onTool=()=>changes++,onApply=()=>applied++;
 const h=harness({beforeInstall({tool,applyButton,search,scope,scroll}){tool.addEventListener('click',onTool);applyButton.onclick=onApply;search.value='Golden';scope.hidden=true;scroll.scrollTop=83;}}),navigation=h.app.querySelector('.ray-dock-navigation'),content=h.app.querySelector('.ray-dock-content'),tools=h.presets.querySelector('.ray-preset-tools');
 for(let index=0;index<5;index++){h.win.RayFixedDock.syncChrome();h.mutate();h.resize();}
 assert.deepEqual(navigation.children,[h.tabs,h.apply]);assert.deepEqual(content.children,[h.presets,h.panel]);assert.deepEqual(tools.children,[h.scope,h.shapes,h.strength],'the area and strength share one row');assert.deepEqual(h.presets.querySelector('.ray-preset-finder').children,[h.head,h.search],'finding a filter has a row of its own');
 assert.equal(h.composer.parentNode,h.tabs);assert.equal(h.group.parentNode,h.scroll,'feature visibility still finds direct .scroll > .grp');assert.equal(h.panel.parentNode,content);assert.equal(h.stage.parentNode,h.app);
 assert.equal(h.search.value,'Golden');assert.equal(h.scope.hidden,true);assert.equal(h.scroll.scrollTop,83);assert.deepEqual(h.tool.listeners.get('click'),[onTool]);assert.equal(h.applyButton.onclick,onApply);
 h.tool.click();h.applyButton.click();assert.equal(changes,1);assert.equal(applied,1);assert.equal(h.app.querySelectorAll('.editor-tabs').length,1);assert.equal(h.app.querySelectorAll('.session-apply-bar').length,1);
});

test('late tool surfaces enter the existing dock and refits coalesce without replacing the stage',()=>{
 const h=harness(),content=h.app.querySelector('.ray-dock-content'),dock=h.app.querySelector('.ray-tool-dock');h.flush();const originalFits=h.fits();
 const video=h.node('','section','rayVideoControls'),region=h.node('region-shape-dock'),drawing=h.node('ray-doodle-dock');region.hidden=true;drawing.hidden=true;h.app.append(video,region,drawing);h.mutate();
 for(const surface of [video,region,drawing])assert.equal(surface.parentNode,content);assert.equal(region.hidden,true);assert.equal(drawing.hidden,true);
 h.mutate();h.resize();for(const observer of h.resizes)observer.callback();assert.equal(h.frames.size,1);h.flush();assert.equal(h.fits(),originalFits+1);assert.equal(h.stage.parentNode,h.app);assert.equal(h.app.querySelector('.ray-tool-dock'),dock);
 assert.deepEqual(content.children,[h.presets,h.panel,video,region,drawing]);
});

test('real mobile portal breakpoint restores cannot pull navigation out of the fixed dock or duplicate controls',()=>{
 const h=harness({mobileFirst:true}),navigation=h.app.querySelector('.ray-dock-navigation');let clicks=0;h.tool.addEventListener('click',()=>clicks++);h.scroll.scrollTop=47;
 for(const active of [false,true,true,false,true,false,true]){
  h.viewport(active);assert.equal(h.tabs.parentNode,navigation);assert.equal(h.apply.parentNode,navigation);assert.equal(h.app.querySelectorAll('.editor-tabs').length,1);assert.equal(h.app.querySelectorAll('.session-apply-bar').length,1);assert.equal(h.group.parentNode,h.scroll);assert.equal(h.scroll.scrollTop,47);h.tool.click();
 }
 assert.equal(clicks,7);assert.equal(h.doc.body.classList.contains('ray-mobile-editor'),true);
});

test('layout information follows the same photo stage in portrait and side by side, with idempotent installation',()=>{
 const h=harness(),dock=h.app.querySelector('.ray-tool-dock');assert.equal(h.parentBody.classList.contains('ray-fixed-editor-host'),true);
 h.stage.rect={left:0,top:0,right:393,bottom:352,width:393,height:352};dock.rect={left:0,top:352,right:393,bottom:592,width:393,height:240};
 let info=h.win.RayFixedDock.layoutInfo();assert.equal(info.stageHeight,352);assert.equal(info.stageWidth,393);assert.equal(info.dockHeight,240);assert.equal(info.sideBySide,false);
 h.stage.rect={left:0,top:0,right:472,bottom:342,width:472,height:342};dock.rect={left:472,top:0,right:844,bottom:342,width:372,height:342};
 info=h.win.RayFixedDock.layoutInfo();assert.equal(info.stageHeight,342);assert.equal(info.stageWidth,472);assert.equal(info.dockHeight,342);assert.equal(info.sideBySide,true);
 const api=h.win.RayFixedDock,observerCount=h.mutations.length;h.install();assert.equal(h.win.RayFixedDock,api);assert.equal(h.mutations.length,observerCount);assert.equal(h.app.querySelectorAll('.ray-tool-dock').length,1);
});
