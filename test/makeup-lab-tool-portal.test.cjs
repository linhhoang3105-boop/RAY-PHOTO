const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const lab=fs.readFileSync(path.join(__dirname,'../source/makeup-lab/lab.js'),'utf8');
const start=lab.indexOf("{const dock=$('toolDock'),quick=$('quickTools'),mq="),end=lab.indexOf('// V5.80 SLIDE TO SEE THE TOOLS',start),portal=lab.slice(start,end);
function harness(initialPortrait,legacy=false){
 class Node{
  constructor(name,comment=false){this.name=name;this.comment=comment;this.children=[];this.parentNode=null;this.hidden=false;this.listeners=new Map();const classes=new Set();this.classList={add:value=>classes.add(value),remove:value=>classes.delete(value),contains:value=>classes.has(value)};}
  get nextSibling(){const siblings=this.parentNode?.children,index=siblings?.indexOf(this);return index>=0?siblings[index+1]||null:null;}
  insertBefore(node,anchor=null){if(node.parentNode){const siblings=node.parentNode.children;siblings.splice(siblings.indexOf(node),1);}const index=anchor===null?this.children.length:this.children.indexOf(anchor);assert.ok(index>=0,'insertion anchor belongs to its parent');this.children.splice(index,0,node);node.parentNode=this;}
  append(...nodes){for(const node of nodes)this.insertBefore(node);}
  prepend(...nodes){for(const node of [...nodes].reverse())this.insertBefore(node,this.children[0]||null);}
  before(node){this.parentNode.insertBefore(node,this);}
  after(node){this.parentNode.insertBefore(node,this.nextSibling);}
  addEventListener(type,listener){const listeners=this.listeners.get(type)||[];listeners.push(listener);this.listeners.set(type,listeners);}
  click(){for(const listener of this.listeners.get('click')||[])listener({target:this});}
 }
 const home=new Node('settingsPanel'),head=new Node('sheetHead'),dock=new Node('toolDock'),groups=new Node('toolGroups'),quick=new Node('quickTools'),scroll=new Node('panelScroll'),navigation=new Node('panelNav'),controls=new Node('controls');
 home.append(head,dock,groups,quick,scroll,navigation);scroll.append(controls);scroll.scrollTop=73;
 const original=[...home.children],nodes=new Map(original.map(node=>[node.name,node])),events={quick:0,dock:0};
 const quickListener=()=>events.quick++,dockListener=()=>events.dock++;quick.addEventListener('click',quickListener);dock.addEventListener('click',dockListener);quick.hidden=true;
 const listeners=[],media={matches:initialPortrait};
 if(legacy)media.addListener=listener=>listeners.push(listener);else media.addEventListener=(type,listener)=>{assert.equal(type,'change');listeners.push(listener);};
 const context={document:{createComment:text=>new Node(text,true)},window:{matchMedia(query){assert.equal(query,'(max-width:760px) and (min-height:561px), (max-height:560px)');return media;}},$:id=>nodes.get(id)};
 vm.createContext(context);vm.runInContext(portal,context);
 return{home,dock,quick,scroll,controls,original,events,quickListener,dockListener,listeners,viewport(width,height){media.matches=width<=760&&height>=561||height<=560;for(const listener of listeners)listener({matches:media.matches});}};
}
for(const [name,initialPortrait,legacy]of [['portrait',true,false],['desktop',false,false],['legacy media listener',true,true]])test(`tool choices preserve identity, handlers and visibility through ${name} layout transitions`,()=>{
 assert.ok(start>=0&&end>start,'the actual UI portal block is available');
 const h=harness(initialPortrait,legacy),quick=h.quick,dock=h.dock;let restored=null;
 const check=portrait=>{
  assert.equal(h.quick,quick);assert.equal(h.dock,dock);assert.equal(quick.classList.contains('quick-tools-inline'),portrait);assert.equal(dock.classList.contains('dock-inline'),portrait);
  if(portrait){assert.equal(quick.parentNode,h.scroll);assert.equal(dock.parentNode,h.scroll);assert.deepEqual(h.scroll.children,[quick,dock,h.controls]);}
  else{assert.equal(quick.parentNode,h.home);assert.equal(dock.parentNode,h.home);assert.deepEqual(h.home.children.filter(node=>!node.comment),h.original);assert.deepEqual(h.scroll.children,[h.controls]);if(restored)assert.deepEqual(h.home.children,restored);else restored=[...h.home.children];}
  const all=[...h.home.children,...h.scroll.children];assert.equal(all.filter(node=>node===quick).length,1);assert.equal(all.filter(node=>node===dock).length,1);assert.equal(h.scroll.scrollTop,73,'moving chrome does not reset the controls scroll position');
  assert.deepEqual(quick.listeners.get('click'),[h.quickListener]);assert.deepEqual(dock.listeners.get('click'),[h.dockListener]);
 };
 check(initialPortrait);assert.equal(quick.hidden,true);assert.equal(dock.hidden,false);assert.equal(h.listeners.length,1);
 for(const [i,[width,height]]of [[844,390],[1280,900],[393,640],[390,560],[393,640],[393,640],[1280,900],[393,640]].entries()){
  const hiddenQuick=i%2===0,hiddenDock=i%3===0;quick.hidden=hiddenQuick;dock.hidden=hiddenDock;
  h.viewport(width,height);check(width<=760&&height>=561||height<=560);assert.equal(quick.hidden,hiddenQuick);assert.equal(dock.hidden,hiddenDock);quick.click();dock.click();assert.equal(h.events.quick,i+1);assert.equal(h.events.dock,i+1);
 }
});
