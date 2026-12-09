const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./fixtures/composer-dom.cjs'),Engine=require('../dist/darkroom/light-recovery-core.js');
const copy=v=>JSON.parse(JSON.stringify(v));
function ui(options={}){
 const frames=new Map(),events=new Map(),stats={working:0,qc:0,starts:0,records:0,release:0};let serial=0,transient=false,done,toolbar,pane,layer;
 const h=harness({configure(c){
  const prototype=Object.getPrototypeOf(c.document.createElement('div'));prototype.remove=function(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);this.parentElement=null;};prototype.contains=function(node){return this===node||this.children.some(child=>child.contains?.(node));};
  c.requestAnimationFrame=fn=>{const id=++serial;frames.set(id,fn);return id;};c.cancelAnimationFrame=id=>frames.delete(id);c.addEventListener=(type,fn)=>{const list=events.get(type)||[];list.push(fn);events.set(type,list);};c.document.addEventListener=c.addEventListener;c.Event=Event;prototype.dispatchEvent=function(event){for(const fn of this.events[event.type]||[])fn(event);return true;};
  c.RayLightRecovery=Engine;c.BEAUTY.faces=[[{x:.32,y:.14},{x:.57,y:.14},{x:.57,y:.40},{x:.32,y:.40}]];for(let y=12;y<34;y++)for(let x=38;x<69;x++)c.BEAUTY.maps.skin[y*120+x]=255;
  if(options.noFaces){c.BEAUTY.faces=[];c.BEAUTY.maps.skin.fill(0);}
  c.RayRecoveryWorkspace={create(){return{readWorkingImage(image,base,recognition){stats.working++;return{data:image.getContext('2d').getImageData(0,0,image.width,image.height).data,width:image.width,height:image.height,recognition};},checkRecovery(){stats.qc++;return{plan:null};},getGeometryRevision:()=>0,dispose(){}};}};
  const record=c.RaySession.record;c.RaySession.record=label=>{if(!transient){stats.records++;record(label);}};c.RaySession.contextChanged=()=>{};c.RaySession.suspendTransient=()=>{c.RaySession.record('Trước sửa vùng');transient=true;let released=false;return()=>{if(!released){released=true;transient=false;stats.release++;}};};Object.defineProperty(c.RaySession,'transient',{get:()=>transient});
  toolbar=c.document.createElement('div');pane=c.document.createElement('div');layer=c.document.createElement('div');done=c.document.createElement('button');done.setAttribute('aria-label','Xong vẽ vùng');done.textContent='✓ Xong vẽ';done.onclick=()=>{if(options.doneFailure)throw Error('native done failed');c.P.adjustRegionDrawing=false;c.RaySession.contextChanged();};toolbar.append(done);c.document.body.append(toolbar,pane,layer);
  c.RayRegionPaintUI={toolbar,pane,layer,start(){stats.starts++;c.RaySession.record('Bút vẽ');if(options.startFailure)throw Error('native start failed');c.P.adjustRegionDrawing=true;},sync(){}};c.RayRegionPaint={interactive:false};c.RayAdjustScopeUI={sync(){}};
  if(options.drag)require('../dist/darkroom/photo-controls.js').bindDrag(layer,{start(){return c.P.adjustRegionDrawing?{}:null;},move(){c.P.adjustRegionStrokes=[{mode:'lasso',size:.01,points:[[.1,.1],[.6,.1],[.6,.7]]}];},end(){c.RaySession.record('Kết thúc nét');}});
 }});
 const flushFrames=()=>{const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn());};
 return Object.assign(h,{stats,frames,flushFrames,done,toolbar,pane,layer,dispatch(type,extra={}){for(const fn of events.get(type)||[])fn({preventDefault(){},stopImmediatePropagation(){},...extra});}});
}
async function compose(h,name='AI tự cứu sáng'){await h.body.querySelector('#rayAIComposerButton').click();await h.textButton(name).click();await h.flush();assert.equal(h.h.RayAIComposer.controller.state.error,null);return h.h.RayAIComposer.controller;}
function light(controller){return controller.state.variants[0].components.find(c=>c.p.rayRecovery?.stage==='light');}

test('recovery defaults to auto in a four-choice row of genuinely different looks while every artistic choice stays available',async()=>{
 const h=ui();assert.equal(h.h.RayAIComposer.controller.state.style,'recovery-auto-v2');assert.deepEqual([...h.body.querySelector('.aic-recovery-styles').children].map(b=>b.textContent),['AI tự cứu sáng','Flash máy ảnh','Flash mềm hoàng hôn','Flash phim tối ấm']);assert.equal(h.body.querySelector('.aic-styles').children.length,7);for(const name of ['Ngược sáng mạnh','Khử mờ ánh sáng','Cứu chi tiết','Cứu sáng & nét'])assert.equal(h.textButton(name),undefined,name);assert.equal(h.body.querySelector('.aic-recovery-advanced').open,false);
 const controller=await compose(h);assert.equal(controller.state.variants.length,1);assert.ok(h.input('Cường độ cứu sáng'));assert.ok(h.input('Độ sáng cứu sáng'));assert.equal(h.body.querySelector('.aic-recovery-advanced').hidden,false);assert.equal(h.body.textContent.includes('rayRecovery'),false);assert.equal(h.stats.working,1);
});

test('both sliders coalesce into one atomic update and a final action flushes the most recent values without new scans',async()=>{
 const h=ui(),controller=await compose(h),start=h.queued,intensity=h.input('Cường độ cứu sáng'),brightness=h.input('Độ sáng cứu sáng');for(const value of ['20','40','75']){intensity.value=value;await intensity.emit('input');}for(const value of ['-40','35']){brightness.value=value;await brightness.emit('input');}assert.equal(h.frames.size,1);assert.equal(controller.state.intensity,100);h.flushFrames();assert.equal(controller.state.intensity,75);assert.equal(controller.state.brightness,35);assert.equal(h.queued,start+1);assert.equal(h.stats.working,1);assert.equal(h.stats.qc,1);
 brightness.value='-25';await brightness.emit('input');await h.textButton('Lưu công thức').click();await h.flush();assert.equal([...h.rows.values()][0].recipe.brightness,-25);assert.equal(h.frames.size,0);controller.setControls({intensity:0,brightness:90});assert.equal(h.input('Độ sáng cứu sáng').disabled,true);
});

test('recovery strength zero preserves an existing artistic AI group and manual pending state across all recovery choices',async()=>{
 const h=ui();await compose(h,'Điện ảnh');const artistic=h.capture();for(const name of ['AI tự cứu sáng','Flash máy ảnh','Flash mềm hoàng hôn','Flash phim tối ấm']){await h.textButton(name).click();await h.flush();const c=h.h.RayAIComposer.controller;assert.deepEqual(h.layers.slice(0,artistic.layers.length),artistic.layers);c.setIntensity(0);assert.deepEqual(h.capture(),artistic);c.setIntensity(100);}assert.equal(h.stats.working,1);
});

test('native edits reconstruct the current recovery group with baked brightness zero and reopen without stacking',async()=>{
 const h=ui();await compose(h,'Tự nhiên');const artistCount=h.layers.filter(l=>l.aiComposer?.header?.style==='auto-beauty').length,c=await compose(h);c.setControls({intensity:73,brightness:-30});c.apply();const layers=h.layers,recovery=layers.filter(l=>l.aiComposer?.header?.style==='recovery-auto-v2');assert.ok(recovery.length);const first=recovery[0];const edited=layers.filter(l=>l!==first||recovery.length===1);const target=edited.find(l=>l.aiComposer?.header?.style==='recovery-auto-v2');target.p.rayRecoveryBrightness=.16;h.h.RayLayers.restore(edited);
 const saved=h.h.RayAIComposer.recipe;assert.equal(saved.style,'recovery-auto-v2');assert.equal(saved.intensity,100);assert.equal(saved.brightness,0);assert.equal(saved.components.find(v=>v.id===target.aiComposer.componentId).p.rayRecoveryBrightness,.16);const params=copy(target.p);
 for(let i=0;i<3;i++){await h.textButton('Mở lớp AI đang dùng').click();await h.flush();assert.equal(c.state.error,null);const actual=h.layers.find(l=>l.aiComposer?.componentId===target.aiComposer.componentId&&l.aiComposer.header.style==='recovery-auto-v2');assert.deepEqual(actual.p,params);assert.equal(h.layers.filter(l=>l.aiComposer?.header?.style==='auto-beauty').length,artistCount);}
});

test('native permission painting suppresses temporary history and Done changes only the selected permission',async()=>{
 const h=ui(),c=await compose(h),before=h.capture(),original=light(c),records=h.stats.records;await h.textButton('Sửa vùng người trên ảnh').click();await h.flush();assert.equal(h.stats.starts,1);assert.equal(h.h.RaySession.transient,true);assert.deepEqual(copy(h.h.P.adjustRegionTargets),[]);assert.equal(h.stats.records,records+1);const strokes=[{mode:'lasso',size:.01,points:[[.2,.2],[.7,.2],[.7,.8],[.2,.8]]}];h.h.P.adjustRegionStrokes=copy(strokes);h.h.P.adjustRegionShape='freehand';await h.done.click();await h.flush();assert.equal(h.h.RaySession.transient,false);assert.equal(h.stats.release,1);assert.equal(c.state.error,null);assert.deepEqual(light(c).p.rayRecovery.field,original.p.rayRecovery.field);assert.deepEqual(light(c).p.rayRecovery.people[0].permission.adjustRegionStrokes,strokes);assert.deepEqual(h.h.P,before.p);assert.equal(h.stats.records,records+2);assert.equal(h.stats.working,1);
});

test('cancel, Escape, source change and a throwing native paint start release the transaction and restore real parameters',async()=>{
 for(const how of ['cancel','escape','source']){const h=ui(),c=await compose(h),before=h.capture(),plan=copy(light(c));await h.textButton('Sửa vùng người trên ảnh').click();await h.flush();h.h.P.adjustRegionStrokes=[];if(how==='cancel')await h.textButton('Hủy sửa vùng').click();else if(how==='escape')h.dispatch('keydown',{key:'Escape'});else{h.h.source=h.image(true);h.h.P.temp=.88;h.h.draw();}await h.flush();assert.equal(h.h.RaySession.transient,false);assert.equal(h.stats.release,1);if(how!=='source'){assert.deepEqual(h.capture(),before);assert.deepEqual(light(c),plan);}else assert.equal(h.h.P.temp,.88);}
 const failing=ui({startFailure:true});await compose(failing);const before=failing.capture();await failing.textButton('Sửa vùng người trên ảnh').click();await failing.flush();assert.equal(failing.h.RaySession.transient,false);assert.deepEqual(failing.capture(),before);assert.match(failing.body.querySelector('#rayAIComposerStatus').textContent,/native start failed/);
});

test('invalid mask data, native Done errors and pagehide always restore the real state before releasing history',async()=>{
 for(const how of ['invalid','throw','pagehide']){const h=ui({doneFailure:how==='throw'}),c=await compose(h),before=h.capture(),plan=copy(light(c));await h.textButton('Sửa vùng người trên ảnh').click();await h.flush();if(how==='invalid'){h.h.P.adjustRegionStrokes=[{mode:'lasso',size:.01,points:[[NaN,.1]]}];await h.done.click();}else if(how==='throw')await h.done.click();else h.dispatch('pagehide');await h.flush();assert.equal(h.h.RaySession.transient,false);assert.equal(h.stats.release,1);assert.deepEqual(h.capture(),before);assert.deepEqual(light(c),plan);}
});

test('explicit manual subject painting works without invented faces and keeps independent lamp geometry',async()=>{
 const h=ui({noFaces:true}),c=await compose(h),measurementCount=c.state.analysis.lightRecovery.measurements.length;assert.equal(measurementCount,0);await h.textButton('Khoanh vùng chủ thể').click();await h.flush();assert.equal(h.h.RaySession.transient,true);h.h.P.adjustRegionStrokes=[{mode:'lasso',size:.01,points:[[.2,.2],[.7,.2],[.7,.9],[.2,.9]]}];await h.done.click();await h.flush();const d=light(c).p.rayRecovery;assert.equal(d.people[0].id,'manual-subject');assert.equal(c.state.analysis.lightRecovery.measurements.length,0);assert.equal(h.body.textContent.includes('Vùng đã khoanh'),true);assert.equal(h.stats.working,1);
});

test('advanced edits preserve disabled passes and only explicit restore can bring back a deleted proposal pass',async()=>{
 const h=ui(),c=await compose(h),id=light(c).id;await h.textButton('Tắt',h.body.querySelectorAll('.aic-component')[c.state.variants[0].components.findIndex(v=>v.id===id)]).click();const input=h.input('Mức flash');input.value='.25';await input.emit('input');assert.equal(light(c).enabled,false);c.remove(id);assert.equal(light(c),undefined);c.setControls({intensity:75,brightness:-20});assert.equal(light(c),undefined);await h.textButton('Khôi phục đề xuất AI').click();await h.flush();assert.ok(light(c));assert.equal(light(c).enabled,true);assert.equal(c.state.brightness,0);
});

test('Escape drains the original native drag while its history gate is held, so late pointer moves cannot alter restored P',async()=>{
 const h=ui({drag:true});await compose(h);const before=h.capture();await h.textButton('Sửa vùng người trên ảnh').click();await h.flush();h.dispatch('pointerdown',{target:h.layer,pointerId:7});await h.layer.emit('pointerdown',{pointerId:7,pointerType:'mouse',clientX:10,clientY:10,button:0});await h.layer.emit('pointermove',{pointerId:7,clientX:20,clientY:20});h.dispatch('keydown',{key:'Escape'});assert.equal(h.h.RaySession.transient,false);assert.deepEqual(h.capture(),before);await h.layer.emit('pointermove',{pointerId:7,clientX:40,clientY:30});await h.layer.emit('pointerup',{pointerId:7,clientX:40,clientY:30});assert.deepEqual(h.capture(),before);assert.equal(h.stats.release,1);
});

test('brightness is unavailable for an empty recovery result and measured native colour balance stays editable without another scan',async()=>{
 const h=ui(),controller=await compose(h),plan=copy(controller.state.variants[0]),component=plan.components.find(c=>c.p.rayRecovery?.stage==='light'),person=component.p.rayRecovery.people[0];
 person.balance={color:'#ff5588',amount:.12};component.targetIntent.baseline.p.rayRecovery.people[0].balance=copy(person.balance);
 await controller.loadRecipe(h.h.RayAIComposerRecipes.create(plan,{intensity:100,brightness:0}),{adapt:false});await h.flush();
 const before=copy(h.stats),input=h.input('Cân sắc da');assert.ok(input);input.value='50';input.oninput();await h.flush();
 assert.ok(Math.abs(light(controller).p.rayRecovery.people[0].balance.amount-.06)<1e-12);assert.equal(h.stats.working,before.working);assert.equal(h.stats.qc,before.qc);
 const empty=copy(controller.state.variants[0]);empty.components=[];await controller.loadRecipe(h.h.RayAIComposerRecipes.create(empty),{adapt:false});await h.flush();assert.equal(h.input('Độ sáng cứu sáng').disabled,true);
});

test('v174: a saved Ngược sáng mạnh recipe reopens unchanged under AI tự cứu sáng, and a new composition uses the merged auto choice',async()=>{
 const h=ui(),controller=h.h.RayAIComposer.controller;await h.body.querySelector('#rayAIComposerButton').click();assert.equal(await controller.compose('recovery-backlight-v2'),true);await h.flush();
 const saved=controller.recipe('Ngược sáng cũ');assert.equal(saved.style,'recovery-backlight-v2');assert.equal(await controller.loadRecipe(saved,{adapt:false}),true);await h.flush();
 assert.equal(controller.state.style,'recovery-backlight-v2');assert.deepEqual(controller.state.variants[0].components,saved.components);assert.equal(h.textButton('AI tự cứu sáng').getAttribute('aria-pressed'),'true');
 await h.textButton('✦ Tự phối ảnh').click();await h.flush();assert.equal(controller.state.error,null);assert.equal(controller.state.style,'recovery-auto-v2');
});
