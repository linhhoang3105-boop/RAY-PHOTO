/* v220: tap the date on the photo to hide it, tap the photo to bring it back. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Tap=require('../dist/darkroom/date-tap.js'),read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const measure=(text,h)=>{let x=0;for(const ch of text)x+=ch===' '?h*.34:h*.8;return x;},geometry={ox:10,oy:20,k:.25,W:1600,H:1200},text='2026 12 23';
const ask=(x,y,more={})=>Tap.meaning({x,y,geometry,text,shown:true,scale:1,measure,where:'photo',tool:'film',...more});

test('the target sits on the printed date, follows its size and is at least a finger wide',()=>{
 const src=read('source/editor/render/11-render-image.js');assert.match(src,/const h = Math\.max\(9, Math\.min\(W,H\)\*0\.042\);\s*const m = Math\.min\(W,H\)\*0\.045;/,'the rule the box copies');assert.match(src,/drawStamp\(c, txt, W - m - wpx, H - m - h, h, true\)/);
 const Controls=require('../dist/darkroom/photo-controls.js');
 for(const scale of [.4,1,2.4]){const h=1200*.042,m=1200*.045,p=Controls.stampPlacement(text,1600-m-measure(text,h),1200-m-h,h,scale,measure),b=Tap.box(text,1600,1200,scale,measure);
  for(const k of ['x','y','h'])assert.ok(Math.abs(b[k]-p[k])<1e-6,k+' at '+scale);assert.ok(Math.abs(b.x+b.w-(1600-m))<1e-6);
  const t=Tap.target(b,geometry);assert.ok(t.bottom-t.top>=36&&t.right-t.left>=44);assert.ok(t.right<=10+400&&t.bottom<=20+300,'never past the photo');}
 assert.equal(Tap.box('  ',1600,1200,1,measure),null);
});

test('a tap on the date hides it; elsewhere it does nothing while the date shows',()=>{
 assert.equal(ask(370,300),'hide');assert.equal(ask(120,100),null);assert.equal(ask(370,300,{where:'light',tool:'sun'}),'hide','also over the surface that places the sun');
 assert.equal(ask(370,300,{where:'other',tool:'remove'}),null,'a drawing surface keeps its tap');assert.equal(ask(500,300),null,'outside the photo');assert.equal(ask(370,300,{text:''}),null);assert.equal(ask(370,300,{geometry:null}),null);
});

test('a tap on the photo brings a hidden date back, except where a tap already has a job',()=>{
 assert.equal(ask(120,100,{shown:false}),'show');assert.equal(ask(120,100,{shown:false,where:'light',tool:'sun'}),null,'the tap places the sun');
 for(const tool of ['remove','people','background'])assert.equal(ask(120,100,{shown:false,tool}),null,tool);for(const tool of ['blur','adjust','sun','text'])assert.equal(ask(120,100,{shown:false,tool}),'show',tool);
});

function page({stored}={}){
 const on={stage:{},document:{},button:[]},store=new Map(stored?[[Tap.KEY,stored]]:[]),classes=new Set(['on']);let records=0;
 const element=()=>({className:'',textContent:'',classList:{add(){},remove(){}},setAttribute(){}}),view={},stage={classList:{contains:()=>false},append(){},addEventListener(t,f){(on.stage[t]??=[]).push(f);}};
 const button={classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k),remove:k=>classes.delete(k)},attrs:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(t,f){on.button.push(f);},click(){context.P.stamp=!context.P.stamp;on.button.forEach(f=>f());}};
 const document={body:{dataset:{editorTool:'film'}},getElementById:id=>({stage,view,canvasWrap:{},stampBtn:button})[id]||null,createElement:element,addEventListener(t,f){(on.document[t]??=[]).push(f);}};
 const context={P:{stamp:true,dateText:text,stampScale:1},source:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},bodyGeo:()=>geometry,stampWidth:measure,RaySession:{record(){records++;}},setTimeout,clearTimeout,Math,Date,Number,String,Set,Object};
 context.globalThis=context;vm.createContext(context);vm.runInContext(read('dist/darkroom/date-tap.js'),context);
 const fire=(where,type,e)=>{const event={type,pointerId:1,button:0,target:view,cancelable:true,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},...e};for(const f of on[where][type]||[])f(event);return event;};
 return{context,store,classes,button,get records(){return records;},tap(x,y,{to=[x,y],target=view,second=false}={}){const e=fire('stage','pointerdown',{clientX:x,clientY:y,target});if(second)fire('stage','pointerdown',{pointerId:2,clientX:x+60,clientY:y,target});if(to[0]!==x||to[1]!==y)fire('document','pointermove',{clientX:to[0],clientY:to[1]});if(second)fire('document','pointerup',{pointerId:2});fire('document','pointerup',{clientX:to[0],clientY:to[1]});return e;}};
}
test('on the page: one short tap switches, a drag or two fingers do not, and every switch is one undo step',()=>{
 const p=page();p.tap(370,300);assert.equal(p.context.P.stamp,false);assert.equal(p.records,1);assert.equal(p.store.get(Tap.KEY),'off');
 p.tap(100,100,{to:[160,100]});assert.equal(p.context.P.stamp,false,'a drag is not a tap');p.tap(100,100,{second:true});assert.equal(p.context.P.stamp,false,'nor is a pinch');
 p.tap(100,100);assert.equal(p.context.P.stamp,true);assert.equal(p.records,2);assert.equal(p.store.get(Tap.KEY),'on');p.tap(100,100);assert.equal(p.context.P.stamp,true,'a tap away from the date leaves it');
});
test('over a surface where the light jumps to the finger, a tap on the date is kept from it',()=>{
 const p=page(),surface={closest:s=>s==='#lightMoveSurface'?surface:null},hit=p.tap(370,300,{target:surface});assert.equal(hit.stopped,true);assert.equal(p.context.P.stamp,false);
 const other=p.tap(100,100,{target:surface});assert.equal(other.stopped,undefined,'elsewhere the sun gets its tap');assert.equal(p.context.P.stamp,false);
});
test('v221: over the rays and the blur ring the date still hides on a tap, and a drag may start on it',()=>{
 for(const id of ['#sunRaysSurface','#blurGuide']){
  const p=page(),surface={closest:s=>s===id?surface:null},drag=p.tap(370,300,{target:surface,to:[300,260]});assert.equal(drag.stopped,undefined,'the surface gets its drag');assert.equal(p.context.P.stamp,true,'and the date stays');
  assert.equal(p.context.RayDateTap.over(370,300),true,'the surface can ask');assert.equal(p.context.RayDateTap.over(100,100),false);
  p.tap(370,300,{target:surface});assert.equal(p.context.P.stamp,false,id);assert.equal(p.context.RayDateTap.over(370,300),false);
  assert.equal(p.context.RayDateTap.show(),true);assert.equal(p.context.P.stamp,true);assert.equal(p.context.RayDateTap.show(),false,'already there');
 }
 assert.match(read('dist/darkroom/lens-blur.js'),/if\(!c\.far&&c\.date\)\{pressing=false;syncGuide\(\);return;\}/,'the blur ring leaves that tap to the date');
});
test('the choice is remembered for the next photo, and a new photo no longer switches the date back on',()=>{
 const p=page({stored:'off'});assert.equal(p.context.P.stamp,false);assert.equal(p.button.attrs['aria-pressed'],'false');assert.equal(p.classes.has('on'),false);assert.equal(page().context.P.stamp,true,'shown the first time, as before');
 assert.match(read('dist/darkroom/app-bridge.js'),/Object\.assign\(P,thumbDefaults,\{rayBasePreset:'goc',stamp:P\.stamp\}\)/);
 assert.match(read('dist/darkroom/index.html'),/<script src="date-tap\.js"><\/script>/);assert.match(read('dist/sw.js'),/'darkroom\/date-tap\.js'/);
});
