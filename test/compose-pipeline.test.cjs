const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas');
const Core=require('../dist/darkroom/compose-core.js'),Hair=require('../dist/darkroom/hair-core.js'),Layout=require('../dist/darkroom/workspace-layout.js');
const make=()=>createCanvas(1,1),pixels=c=>Buffer.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data),pixel=(c,x,y)=>[...c.getContext('2d').getImageData(x,y,1,1).data];
function image(color,W=120,H=80){const c=createCanvas(W,H),x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,W,H);return c;}
function harness(){
 const source=image('#554535'),data=new Uint8Array(120*80);for(let y=0;y<80;y++)for(let x=40;x<80;x++)data[y*120+x]=255;
 const settings=[{hair:.8,hairColor:'#25709c'}],maps={width:120,height:80,hair:new Uint8Array(120*80).fill(255),skin:new Uint8Array(120*80)};
 const state={...Core.defaults(),background:{...Core.defaults().background,enabled:true,mode:'image',asset:{id:'bg'},mask:{id:'m',width:120,height:80,data}}};
 const h={source,documentSource:source,core:Core,state,assets:new Map([['bg',{canvas:image('#ec9cb5')}]]),peopleCache:new Map(),sourceCache:null,maskCache:null,assetRevision:1,makeCanvas:make,P:{stamp:false,frame:'none'},BEAUTY:{peek:false,maps,faces:[],ready:{hair:true}},BODY:{parts:[],peek:false},retouchCount:0,beautySettings:()=>settings,console};h.window=h;
 h.beautyApply=(c,W,H)=>{if(h.BEAUTY.peek)return;h.retouchCount++;const im=c.getImageData(0,0,W,H);Hair.apply(im.data,W,H,h.BEAUTY.maps,settings);c.putImageData(im,0,0);};
 h.render=(target,src)=>{target.width=src.width;target.height=src.height;const c=target.getContext('2d');c.drawImage(src,0,0);h.beautyApply(c,src.width,src.height);return target;};
 h.maskFor=(W,H)=>{const canvas=Core.maskCanvas(Core.buildMask(h.state.background,W,H),make);h.maskCache={key:'mask',canvas};return canvas;};h.personImage=p=>h.assets.get(p.asset.id)?.canvas;h.subjectMaskFor=()=>null;h.transparencyMask=m=>m;
 const text=fs.readFileSync(path.join(__dirname,'../dist/darkroom/compose-editor.js'),'utf8'),start=text.indexOf(' const previousRender=render;'),end=text.indexOf('\n async function setPersonDepth',start);assert.ok(start>0&&end>start);h.effectiveBackground=()=>h.state.background;vm.createContext(h);vm.runInContext(text.slice(start,end),h);
 h.draw=()=>{const out=make();h.render(out,source);return out;};return{h,settings};
}
test('hair dye is applied once to original subject pixels before compositing and never tints a new background',()=>{
 const {h}=harness(),original=pixels(h.source),out=h.draw();assert.notDeepEqual(pixel(out,60,40),pixel(h.source,60,40));assert.deepEqual(pixel(out,10,40),[236,156,181,255]);assert.deepEqual(pixel(out,110,40),[236,156,181,255]);assert.deepEqual(pixels(h.source),original);assert.equal(h.retouchCount,1);assert.equal(h.BEAUTY.peek,false);assert.deepEqual([out.width,out.height],[120,80]);
});
test('changing dye or recognition invalidates the composed preview without recoloring imported people',()=>{
 const {h,settings}=harness(),first=h.draw();h.draw();assert.equal(h.retouchCount,1);settings[0]={...settings[0],hairColor:'#aa3455'};assert.notDeepEqual(pixels(h.draw()),pixels(first));assert.equal(h.retouchCount,2);
 h.BEAUTY.maps={...h.BEAUTY.maps,hair:new Uint8Array(120*80)};const natural=h.draw();assert.deepEqual(pixel(natural,60,40),pixel(h.source,60,40));assert.equal(h.retouchCount,3);
 h.BEAUTY.maps={...h.BEAUTY.maps,hair:new Uint8Array(120*80).fill(255)};h.assets.set('p',{canvas:image('#66bb44',20,20)});h.state={...h.state,people:[{id:'p',asset:{id:'p'},x:.5,y:.5,size:.3,opacity:1}]};assert.deepEqual(pixel(h.draw(),60,40),[102,187,68,255]);
});
test('a pending background image retains the original until decoded instead of exposing a black cutout',()=>{
 const {h,settings}=harness();settings[0].hair=0;h.assets.clear();const pending=h.draw();assert.deepEqual(pixel(pending,10,40),pixel(h.source,10,40));h.assets.set('bg',{canvas:image('#99ccdd')});h.assetRevision++;const ready=h.draw();assert.deepEqual(pixel(ready,10,40),[153,204,221,255]);assert.deepEqual(pixel(ready,60,40),pixel(h.source,60,40));
});
test('transparent output retains the dyed subject alpha while new captions remain above it',()=>{
 const {h}=harness();h.state={...h.state,background:{...h.state.background,mode:'transparent'},texts:[{text:'Nắng',font:'serif',x:.15,y:.5,size:.2,color:'#ffffff',opacity:1}]};const out=h.draw();assert.equal(pixel(out,0,0)[3],0);assert.equal(pixel(out,60,40)[3],255);assert.ok([...out.getContext('2d').getImageData(0,20,35,40).data].some((v,i)=>i%4===3&&v>0));
});
test('a text or background tray has usable room on short phones while still leaving photo space',()=>{
 for(const H of [420,524,600,750,1000]){const film=Layout.limits(H,'film'),text=Layout.limits(H,'text'),bg=Layout.limits(H,'background');assert.ok(text.normal>=film.normal);assert.ok(bg.normal>=text.normal);assert.equal(bg.min,text.min);assert.equal(bg.max,text.max);assert.ok(bg.min<=bg.normal&&bg.normal<=bg.max);assert.ok(bg.max<=H*.52);assert.ok(H-bg.normal-128>=100);}
});
test('portrait placement exposes its controls without cropping the complete landscape photo or altering export dimensions',()=>{
 for(const [W,H,normal]of [[390,844,260],[390,667,220]]){const bg=Layout.limits(H,'background',W);assert.equal(bg.normal,normal);const spaceWidth=W-8,spaceHeight=H-bg.normal-128,fit=Layout.fitSize(1200,900,spaceWidth,spaceHeight);assert.ok(fit.height<=spaceHeight);assert.ok(fit.width<=spaceWidth);assert.ok(Math.abs(fit.width/fit.height-4/3)<1e-10);assert.ok(fit.width>=spaceWidth-.01,'the complete 4:3 image still fits at full screen width');assert.ok(bg.normal>=220&&bg.normal<=260);assert.equal(Layout.limits(H,'film',W).normal,Layout.limits(H,'film',W).min,'common tools retain the compact photo-first tray');}
 const wide=Layout.limits(390,'background',844),short=Layout.limits(524,'background',390);assert.deepEqual(wide,Layout.limits(390,'text',844));assert.deepEqual(short,Layout.limits(524,'text',390));const fit=Layout.fitSize(1200,900,500,220);assert.ok(fit.width<=500&&fit.height<=220);assert.equal(fit.width/fit.height,4/3);
 const view=image('#d29465',1200,900),before=pixels(view),original={style:{}};view.style={};let overlays=0,redraws=0;const ctx={source:view,view,wrap:{getBoundingClientRect:()=>({width:382,height:319})},fitSize:Layout.fitSize,document:{getElementById:()=>original},syncOval(){},syncLeakHandle(){},syncNangHandle(){},syncBody(){},window:{RayBackgroundEditor:{syncGeometry(){overlays++;}}},queue(){redraws++;}};vm.createContext(ctx);const text=fs.readFileSync(require.resolve('../dist/darkroom/workspace-layout.js'),'utf8');vm.runInContext(text.slice(text.indexOf('  function fitPhoto(){'),text.indexOf('  function scheduleFit(){')),ctx);ctx.fitPhoto();assert.equal(view.style.width,'382px');assert.equal(view.style.height,'286.5px');assert.deepEqual(view.style,original.style);assert.deepEqual([view.width,view.height],[1200,900]);assert.deepEqual(pixels(view),before,'layout never resizes or redraws the preview buffer');assert.equal(overlays,1);assert.equal(redraws,0);
});
test('manual and collapsed background tray sizes survive tool changes instead of being replaced by the new default',()=>{
 const styles={},attrs={},ctx={sizes:new Map(),height:null,frame:1,measure:()=>Layout.limits(844,'background',390),tool:()=>ctx.active,slot:(name=ctx.active)=>['text','background','people','remove'].includes(name)?name:'main',active:'background',app:{dataset:{},style:{setProperty(k,v){styles[k]=v;}}},grip:{setAttribute(k,v){attrs[k]=v;}},label:{},source:{},scroll:{scrollTop:20},RayControls:{onToolChange(next){ctx.active=next;}}};vm.createContext(ctx);const text=fs.readFileSync(require.resolve('../dist/darkroom/workspace-layout.js'),'utf8');vm.runInContext(text.slice(text.indexOf('  function update(value'),text.indexOf('  function toggle(){')),ctx);vm.runInContext(text.slice(text.indexOf('  const change=RayControls.onToolChange;'),text.indexOf('  const before=draw;')),ctx);ctx.update(178,true);assert.equal(styles['--editor-controls-height'],'178px');ctx.RayControls.onToolChange('text');ctx.RayControls.onToolChange('background');assert.equal(styles['--editor-controls-height'],'178px');assert.equal(ctx.scroll.scrollTop,0);const min=Layout.limits(844,'background',390).min;ctx.update(min,true);ctx.RayControls.onToolChange('text');ctx.RayControls.onToolChange('background');assert.equal(styles['--editor-controls-height'],min+'px');assert.equal(attrs['aria-expanded'],'false');
});


test('Lab document edits and undo invalidate a composed subject while imported people and backgrounds stay intact',()=>{
 const {h,settings}=harness();settings[0].hair=0;let color='#d88a99';h.RayMakeupLab={signature:()=>color};h.beautyApply=(c,W,H)=>{if(h.BEAUTY.peek)return;h.retouchCount++;c.fillStyle=color;c.fillRect(40,0,40,H);};
 h.assets.set('p',{canvas:image('#66bb44',20,20)});h.state={...h.state,people:[{id:'p',asset:{id:'p'},x:.5,y:.5,size:.2,opacity:1}]};
 const first=h.draw();assert.deepEqual(pixel(first,60,5),[216,138,153,255]);h.draw();assert.equal(h.retouchCount,1);
 color='#b34264';const changed=h.draw();assert.equal(h.retouchCount,2);assert.deepEqual(pixel(changed,60,5),[179,66,100,255]);assert.deepEqual(pixel(changed,10,40),[236,156,181,255]);assert.deepEqual(pixel(changed,60,40),[102,187,68,255]);
 color='#d88a99';const undone=h.draw();assert.equal(h.retouchCount,3);assert.deepEqual(pixels(undone),pixels(first));assert.deepEqual(pixel(h.source,60,5),[85,69,53,255]);
});
