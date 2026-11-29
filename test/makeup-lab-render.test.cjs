const{test}=require('node:test'),assert=require('node:assert/strict');
const{harness}=require('./fixtures/makeup-lab-dom.cjs');
const clean=value=>JSON.parse(JSON.stringify(value));
const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const LIP_OUT=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185],LIP_IN=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];
const EYE_L=[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],EYE_R=[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466];
function mesh(){
 const m=Array.from({length:478},()=>({x:.5,y:.5,z:0})),set=(id,x,y)=>m[id]={x,y,z:0};
 OVAL.forEach((id,i)=>{const a=-Math.PI/2+2*Math.PI*i/OVAL.length;set(id,.5+.25*Math.cos(a),.50+.32*Math.sin(a));});
 function ring(ids,cx,cy,rx,ry,from,dir){ids.forEach((id,i)=>{const a=from+dir*2*Math.PI*i/ids.length;set(id,cx+rx*Math.cos(a),cy+ry*Math.sin(a));});}
 ring(EYE_L,.4,.42,.067,.024,Math.PI,-1);ring(EYE_R,.6,.42,.067,.024,0,1);ring(LIP_OUT,.5,.65,.10,.035,Math.PI,-1);ring(LIP_IN,.5,.65,.077,.011,Math.PI,-1);
 for(const [ids,cx]of [[[[70,63,105,66,107],[46,53,52,65,55]],.4],[[[336,296,334,293,300],[285,295,282,283,276]],.6]])for(let row=0;row<ids.length;row++)ids[row].forEach((id,i)=>set(id,cx-.07+i*.035,.365+row*.012-Math.sin(i/4*Math.PI)*.012));
 for(const[id,x,y]of[[1,.5,.52],[4,.5,.56],[5,.5,.54],[6,.5,.48],[9,.5,.35],[151,.5,.28],[50,.35,.56],[280,.65,.56],[117,.34,.51],[118,.36,.53],[346,.66,.51],[347,.64,.53],[168,.5,.43],[2,.5,.60],[94,.5,.57],[129,.47,.55],[358,.53,.55],[172,.33,.73],[397,.67,.73],[54,.33,.26],[284,.67,.26],[468,.4,.42],[473,.6,.42]])set(id,x,y);
 for(const[cx,ids]of[[.4,[469,470,471,472]],[.6,[474,475,476,477]]])ring(ids,cx,.42,.012,.012,0,1);
 return m;
}
function image(h,W=320,H=240){const c=h.canvas(W,H),ctx=c.getContext('2d'),d=ctx.createImageData(W,H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,n=(x+y)%3-1;d.data[i]=174+n*5;d.data[i+1]=125+n*4;d.data[i+2]=104+n*3;d.data[i+3]=255;}ctx.putImageData(d,0,0);ctx.fillStyle='#24a45a';ctx.fillRect(2,2,20,20);ctx.clearRect(W-8,H-8,8,8);return c;}
function documentFor(h,tool,{master=100,segmentation=null}={}){
 const settings=clean(h.lab.makeDefaults());if(tool==='skin'){settings.skin.brighten=65;settings.skin.smooth=25;}
 if(tool==='lip')Object.assign(settings.lip,{enabled:true,intensity:82,shapeOnly:false,color:'#b7374d'});
 if(tool==='blush')for(const side of['left','right'])Object.assign(settings.blush[side],{enabled:true,intensity:75,color:'#dc7b88'});
 if(['brow','shadow','liner','lashes'].includes(tool))for(const side of['left','right'])Object.assign(settings[tool][side],{enabled:true,intensity:90,color:tool==='shadow'?'#8e4485':'#241a18'});
 if(tool==='lens')for(const side of['left','right'])Object.assign(settings.lens[side],{enabled:true,intensity:90,color:'#5b74b5',size:45,ring:70,pattern:75});
 if(tool==='eyelid')for(const side of['left','right'])Object.assign(settings.eyelid[side],{enabled:true,intensity:85,height:65,depth:80,aegyo:55});
 if(tool==='eyesize')for(const side of['left','right'])Object.assign(settings.eyesize[side],{enabled:true,size:25,shape:15});

 const raw=mesh();return h.api.validateDocument({kind:'ray-makeup-lab',version:1,engine:'5.90',width:320,height:240,faces:[{id:'person-1',raw,landmarks:raw,settings,layerList:tool?[tool]:[],skinEdits:[],regionEdits:{},geometry:{forehead:100,temples:100,aiAssist:true}}],selectedId:'person-1',nextFaceId:2,master,tab:tool||'skin',side:'both',finishRegion:'face',segmentation});
}
function bytes(c){return c.getContext('2d').getImageData(0,0,c.width,c.height).data;}
function faultFree(h){assert.deepEqual(h.errors,[]);assert.equal(h.nodes.get('renderFault').hidden,true,h.nodes.get('renderFault').textContent);}
test('the supplied V5.90 skin, lip and blush render independently with no layer faults or background/alpha edits',()=>{
 const h=harness(),source=image(h),results=[];
 for(const tool of['skin','lip','blush']){const c=image(h),before=bytes(c).slice(),doc=documentFor(h,tool),saved=clean(doc);h.api.renderInto(c.getContext('2d'),320,240,source,doc);const after=bytes(c);let changed=0;for(let y=0;y<240;y++)for(let x=0;x<320;x++){const i=(y*320+x)*4;assert.equal(after[i+3],before[i+3]);if(after[i]!==before[i]||after[i+1]!==before[i+1]||after[i+2]!==before[i+2])changed++;if(x<30||x>290||y<15||y>225)assert.deepEqual(after.slice(i,i+4),before.slice(i,i+4));}assert.ok(changed>50,tool+' must visibly change its region');assert.deepEqual(clean(doc),saved,'render may not mutate a saved document');results.push(after.slice());faultFree(h);}
 assert.notDeepEqual(results[0],results[1]);assert.notDeepEqual(results[1],results[2]);
});
test('makeup zero is byte exact and restoration/blending uses already patched canvas pixels',()=>{
 const h=harness(),source=image(h),c=image(h),ctx=c.getContext('2d');ctx.fillStyle='#8921d3';ctx.fillRect(0,0,30,30);const before=bytes(c).slice();h.api.renderInto(ctx,320,240,source,documentFor(h,'skin',{master:0}));assert.deepEqual(bytes(c),before);
 for(const master of[50,100]){const result=image(h),rc=result.getContext('2d');rc.fillStyle='#8921d3';rc.fillRect(0,0,30,30);const prior=bytes(result).slice();h.api.renderInto(rc,320,240,source,documentFor(h,'skin',{master}));const after=bytes(result);for(let y=0;y<30;y++)for(let x=0;x<30;x++){const i=(y*320+x)*4;assert.deepEqual(after.slice(i,i+4),prior.slice(i,i+4),'raw source must not resurrect a removed/patched area');}assert.notDeepEqual(after,prior);faultFree(h);}
});
test('capturing and reopening copies all seven semantic masks and cosmetic settings independently',()=>{
 const h=harness(),segmentation={width:3,height:2};for(const key of['face','body','all','protection','hair','hairSoft','cover'])segmentation[key]=new Uint8Array([0,30,90,255,180,10]);
 const doc=documentFor(h,'skin',{segmentation}),source=image(h);h.api.restore(doc,source,false);const captured=h.api.capture(),saved=clean(captured);h.lab.state.faces[0].settings.skin.brighten=0;h.lab.state.skinSeg.face.getContext('2d').clearRect(0,0,3,2);assert.deepEqual(clean(captured),saved);assert.equal(doc.faces[0].settings.skin.brighten,65);for(const key of Object.keys(segmentation).slice(2))assert.deepEqual(Array.from(captured.segmentation[key]),Array.from(segmentation[key]));
 const copy=h.api.cloneDocument(doc);copy.faces[0].settings.skin.brighten=0;copy.segmentation.face[0]=255;assert.equal(doc.faces[0].settings.skin.brighten,65);assert.equal(doc.segmentation.face[0],0);
});
test('quarter turns, reflections and tiny crops keep editable geometry without clamping points onto edges',()=>{
 const h=harness(),doc=documentFor(h,'skin'),saved=clean(doc);doc.faces[0].regionEdits={0:{x:.4,y:.2}};doc.faces[0].skinEdits=[{x:.5,y:.5,size:8,mode:'add'}];
 const rot=h.api.remapDocument(doc,320,240,{width:240,height:320,matrix:[0,1,-1,0,240,0]});assert.equal(rot.width,240);assert.ok(Math.abs(rot.faces[0].raw[1].x-(1-doc.faces[0].raw[1].y))<1e-9);
 const flip=h.api.remapDocument(doc,320,240,{width:320,height:240,matrix:[-1,0,0,1,320,0]});assert.ok(Math.abs(flip.faces[0].raw[1].x-(1-doc.faces[0].raw[1].x))<1e-9);assert.equal(flip.faces[0].regionEdits[0].x,-.4);
 const partial=h.api.remapDocument(doc,320,240,{width:16,height:12,matrix:[1,0,0,1,-152,-114]});assert.equal(partial.faces.length,1);assert.ok(partial.faces[0].raw.some(p=>p.x>5||p.x<-4));assert.ok(partial.faces[0].regionEdits[0].x>.8);h.api.restore(partial,image(h,16,12),false);assert.deepEqual(clean(h.api.capture().faces[0].raw),clean(partial.faces[0].raw));
 const outside=h.api.remapDocument(doc,320,240,{width:16,height:12,matrix:[1,0,0,1,0,0]});assert.equal(outside.faces.length,0);assert.deepEqual(clean(doc.faces[0].raw),saved.faces[0].raw);
});
test('semantic masks follow an exact quarter turn and malformed/oversized documents fail validation',()=>{
 const h=harness(),segmentation={width:3,height:2};for(const key of['face','body','all','protection'])segmentation[key]=new Uint8Array([0,30,90,255,180,10]);const doc=documentFor(h,'skin',{segmentation});
 const rot=h.api.remapDocument(doc,320,240,{width:240,height:320,matrix:[0,1,-1,0,240,0]});assert.deepEqual(Array.from(rot.segmentation.face),[255,0,180,30,10,90]);assert.equal(rot.segmentation.width,2);assert.equal(rot.segmentation.height,3);
 assert.throws(()=>h.api.validateDocument({...doc,segmentation:{...segmentation,face:new Uint8Array(5)}}));assert.throws(()=>h.api.validateDocument({...doc,segmentation:{width:2048,height:2048,face:new Uint8Array(1)}}));assert.throws(()=>h.api.validateDocument({...doc,faces:[{...doc.faces[0],raw:doc.faces[0].raw.map((p,i)=>i?p:{...p,x:Infinity})}]}));assert.throws(()=>h.api.validateDocument({...doc,faces:[{...doc.faces[0],settings:{skin:{brighten:1000}}}]}));
});
test('integrated image saves, draft saves and Done return editable documents rather than a flattened PNG',async()=>{
 const h=harness(),source=image(h),doc=documentFor(h,'skin');
 for(const[id,save]of[['btnExport','image'],['btnDownloadNow','image'],['btnConfirmSaveImage','image'],['btnKeepInRay','draft'],['btnSaveSession','draft']]){h.api.restore(doc,source,false);const before=h.messages.length;await h.click(id);assert.equal(h.messages.length,before+1);assert.equal(h.messages.at(-1).type,'ray-makeup:document');assert.equal(h.messages.at(-1).save,save);assert.equal(h.messages.at(-1).blob,undefined);assert.ok(h.messages.at(-1).document.faces.length);}
 h.api.restore(doc,source,false);await h.click('btnEmbedDone');assert.equal(h.messages.at(-1).type,'ray-makeup:document');assert.ok(!h.messages.some(m=>m.type==='ray-makeup:done'));
 h.api.cancelEditing();assert.equal(h.lab.state.img,null);assert.equal(h.lab.state.busy,false);assert.equal(h.lab.state.loading,false);assert.equal(h.lab.state.segPromise,null);
});


test('full V5.90 eye and brow tools produce independent pixels and stay editable in RAY',()=>{
 const h=harness(),source=image(h),rendered=[];
 for(const tool of['brow','shadow','liner','lashes','lens','eyelid','eyesize']){
  const doc=documentFor(h,tool),saved=clean(doc),c=image(h),before=bytes(c).slice();h.api.renderInto(c.getContext('2d'),320,240,source,doc);const after=bytes(c);let changed=0;
  for(let i=0;i<after.length;i+=4){assert.equal(after[i+3],before[i+3],tool+' preserves alpha');if(after[i]!==before[i]||after[i+1]!==before[i+1]||after[i+2]!==before[i+2])changed++;}
  assert.ok(changed>5,tool+' must visibly render its own effect (changed '+changed+' pixels)');assert.deepEqual(clean(doc),saved);faultFree(h);
  h.api.restore(doc,source,false);const reopened=h.api.capture();assert.deepEqual(clean(reopened.faces[0].settings[tool]),saved.faces[0].settings[tool]);assert.equal(reopened.tab,tool);rendered.push(Buffer.from(after).toString('base64'));
 }
 assert.equal(new Set(rendered).size,rendered.length,'different tools cannot all fall through to the same no-op');
});


test('all original visible V5.90 tools remain navigable inside RAY, including eyes, lashes and brows',()=>{
 const h=harness(),visible=Object.keys(h.lab.TABS).filter(tab=>!h.lab.HIDDEN_TOOLS.has(tab));
 assert.deepEqual([...h.lab.HIDDEN_TOOLS],['cushion'],'integration must not add eye/brow tools to the original hidden set');
 for(const tab of visible){assert.equal(h.api.selectTab(tab),true,tab+' navigation must remain available');assert.equal(h.lab.state.tab,tab);}
 for(const tab of['brow','shadow','liner','lashes','lens','eyelid','eyesize'])assert.ok(visible.includes(tab));
});

test('eye gloss renders and full look settings round trip without changing disabled v120 documents',()=>{
 const h=harness(),source=image(h),doc=documentFor(h,null),g=doc.faces[0].settings.gloss;
 Object.assign(g,{enabled:true,glossy:100,glossySkin:0,glossyGlitter:0,glossyEyes:100,glossyLips:'keep',glossyHalo:0,bloom:0});doc.faces[0].layerList=['gloss'];
 const on=image(h),off=image(h),disabled=h.api.cloneDocument(doc);disabled.faces[0].settings.gloss.glossyEyes=0;
 h.api.renderInto(on.getContext('2d'),320,240,source,doc);h.api.renderInto(off.getContext('2d'),320,240,source,disabled);assert.notDeepEqual(bytes(on),bytes(off),'eye gloss must not be forcibly zeroed in RAY');faultFree(h);
 h.api.restore(doc,source,false);assert.equal(h.api.capture().faces[0].settings.gloss.glossyEyes,100);
 const old=documentFor(h,'skin');for(const tab of['brow','shadow','liner','lashes','lens','eyelid','eyesize'])old.faces[0].settings[tab].enabled=false;old.faces[0].settings.gloss.glossyEyes=0;
 h.api.restore(old,source,false);const reopened=h.api.capture();for(const tab of['brow','shadow','liner','lashes','lens','eyelid','eyesize'])assert.equal(reopened.faces[0].settings[tab].enabled,false);assert.equal(reopened.faces[0].settings.gloss.glossyEyes,0,'stored v120 explicit choices remain unchanged');
 const lookInput=h.api.cloneDocument(old);lookInput.faces[0].settings=clean(h.lab.makeupLookSettings('stage_glam',100));const next=h.api.validateDocument(lookInput);h.api.restore(next,source,false);const fresh=h.api.capture();
 for(const tab of['brow','shadow','liner','lashes']){assert.notEqual(fresh.faces[0].settings[tab].enabled,false,tab+' from a new look must not be disabled');assert.ok(fresh.faces[0].settings[tab].left.intensity>0,tab+' full look settings retained');}
 assert.ok(fresh.faces[0].settings.gloss.glossyEyes>0);assert.deepEqual(clean(fresh.faces[0].settings),clean(next.faces[0].settings));
});


test('the Lab menu returns all editable makeup to the original RAY hair tool without baking pixels',async()=>{
 const h=harness(),source=image(h),doc=documentFor(h,'brow');doc.faces[0].settings.lashes.left.intensity=75;doc.faces[0].settings.gloss.glossyEyes=84;
 h.api.restore(doc,source,false);const before=h.messages.length;await h.click('rayNativeHair');assert.equal(h.messages.length,before+1);
 const message=h.messages.at(-1);assert.equal(message.type,'ray-makeup:document');assert.equal(message.action,'hair');assert.equal(message.document.scope,'full');assert.equal(message.blob,undefined);assert.deepEqual(clean(message.document.faces[0].settings),clean(doc.faces[0].settings));
 assert.equal(h.nodes.get('moreMenu').hidden,true);assert.equal(h.nodes.get('btnMore').attributes['aria-expanded'],'false');
});


test('full-makeup ownership is explicit while older v120 documents keep their legacy scope until accepted',()=>{
 const h=harness(),source=image(h),old=documentFor(h,'skin');assert.equal(Object.hasOwn(old,'scope'),false);
 assert.equal(Object.hasOwn(h.api.cloneDocument(old),'scope'),false);assert.equal(Object.hasOwn(h.api.remapDocument(old,320,240,{width:240,height:320,matrix:[0,1,-1,0,240,0]}),'scope'),false);
 h.api.restore(old,source,false);const accepted=h.api.capture();assert.equal(accepted.scope,'full','only accepting/capturing the new Lab takes full makeup ownership');
 assert.equal(h.api.cloneDocument(accepted).scope,'full');assert.equal(h.api.remapDocument(accepted,320,240,{width:240,height:320,matrix:[0,1,-1,0,240,0]}).scope,'full');assert.equal(Object.hasOwn(old,'scope'),false,'acceptance must not mutate the old draft');
 for(const scope of['skin-lip-blush','all',null,1])assert.throws(()=>h.api.validateDocument({...old,scope}));
});

test('the original AI makeup action and look application remain available and keep other people and saved input untouched',async()=>{
 const h=harness(),source=image(h),doc=documentFor(h,'lip'),second=clean(doc.faces[0]);second.id='person-2';second.settings.lip.color='#213f7c';second.settings.lip.intensity=35;doc.faces.push(second);doc.nextFaceId=3;
 const input=clean(doc),originalPixels=bytes(source).slice();h.api.restore(doc,source,false);const other=clean(h.lab.state.faces[1]),before=clean(h.lab.state.faces[0].settings);
 h.lab.renderFaceAdvice();const action=h.nodes.get('btnApplyAdvice');assert.equal(typeof action.onclick,'function','the real AI button must have its original action');await h.click('btnApplyAdvice');
 const ai=h.api.capture();assert.equal(ai.faces[0].look.id,'__advice');assert.notDeepEqual(clean(ai.faces[0].settings),before);assert.ok(ai.faces[0].settings.lip.intensity>0);assert.deepEqual(clean(ai.faces[1]),other);assert.deepEqual(clean(doc),input);assert.deepEqual(bytes(source),originalPixels);
 h.lab.applyLook('stage_glam',80);const look=h.api.capture();assert.equal(look.faces[0].look.id,'stage_glam');assert.equal(look.faces[0].look.strength,80);assert.notDeepEqual(clean(look.faces[0].settings),clean(ai.faces[0].settings));assert.deepEqual(clean(look.faces[1]),other);assert.equal(look.scope,'full');
 h.api.restore(look,source,false);assert.deepEqual(clean(h.api.capture().faces[0].settings),clean(look.faces[0].settings));assert.deepEqual(bytes(source),originalPixels);assert.deepEqual(h.errors,[]);
});

test('persistent Hair, AI, Looks and Manual access stays outside the scrolling controls and routes without resetting makeup',async()=>{
 const h=harness(),source=image(h),doc=documentFor(h,'lip');h.api.restore(doc,source,false);
 const nav=h.nodes.get('rayMakeupAccess'),header=h.nodes.get('fixtureTopbar');assert.ok(nav,'navigation must actually be created, not a fixture-autocreated ID');assert.ok(header.afterNodes.includes(nav),'access must be directly after the fixed header');
 const ids=['rayAccessHair','rayAccessAI','rayAccessLooks','rayAccessManual'];assert.deepEqual(nav.children.map(n=>n.id),ids);assert.deepEqual(nav.children.map(n=>n.textContent),['Nhuộm tóc','AI tự make','Các look','Chỉnh tay']);
 const before=h.api.capture(),faces=clean(before.faces),selected=before.selectedId,frames=[],box=h.nodes.get('panelScroll');
 h.context.requestAnimationFrame=callback=>{frames.push(callback);return frames.length;};box.getBoundingClientRect=()=>({top:100});h.nodes.get('faceAdvice').getBoundingClientRect=()=>({top:560});h.nodes.get('lookList').getBoundingClientRect=()=>({top:1000});
 await h.click('rayAccessAI');frames.at(-1)();assert.equal(box.scrollTop,452,'AI route must reveal the original advice action, not leave the user at the top of the looks panel');assert.equal(h.nodes.get('panelScroll').dataset.active,'layout');assert.equal(h.nodes.get('faceAdvice').hidden,false);assert.equal(typeof h.nodes.get('btnApplyAdvice').onclick,'function');assert.equal(h.nodes.get('rayAccessAI').getAttribute('aria-pressed'),'true');
 await h.click('rayAccessLooks');frames.at(-1)();assert.equal(box.scrollTop,892,'Looks route must reveal the real existing look list');assert.equal(h.nodes.get('panelScroll').dataset.active,'layout');assert.equal(h.nodes.get('rayAccessLooks').getAttribute('aria-pressed'),'true');assert.equal(h.nodes.get('rayAccessAI').getAttribute('aria-pressed'),'false');
 assert.equal(h.api.selectTab('lashes'),true);assert.equal(h.nodes.get('panelScroll').dataset.active,'makeup');assert.equal(h.nodes.get('rayAccessManual').getAttribute('aria-pressed'),'true');
 await h.click('rayAccessLooks');await h.click('rayAccessManual');assert.equal(h.lab.state.tab,'lashes','manual route remembers the selected tool');assert.equal(h.nodes.get('panelScroll').dataset.active,'makeup');
 const after=h.api.capture();assert.deepEqual(clean(after.faces),faces);assert.equal(after.selectedId,selected);assert.equal(after.width,before.width);assert.equal(after.height,before.height);assert.equal(nav.hidden,false);assert.ok(header.afterNodes.includes(nav));assert.deepEqual(h.errors,[]);
 const messages=h.messages.length;await h.click('rayAccessHair');assert.equal(h.messages.length,messages+1);const message=h.messages.at(-1);assert.equal(message.action,'hair');assert.equal(message.type,'ray-makeup:document');assert.equal(message.blob,undefined);assert.deepEqual(clean(message.document.faces),faces);assert.equal(message.document.selectedId,selected);
});

test('AI access remains visible before a face is found and links to original recognition without clearing the image',async()=>{
 const h=harness(),source=image(h),doc=documentFor(h,'skin');doc.faces=[];doc.selectedId=null;doc.nextFaceId=1;h.api.restore(doc,source,false);const before=h.api.capture(),original=bytes(source).slice();
 assert.equal(h.api.showSection('ai'),true);const advice=h.nodes.get('faceAdvice'),scan=h.nodes.get('rayAIRecognition');assert.equal(advice.hidden,false);assert.ok(scan,'recognition link must actually be created');assert.equal(scan.textContent,'Mở nhận diện');assert.match(advice.children[0].textContent,/cần một khuôn mặt/);
 await h.click('rayAIRecognition');assert.equal(h.nodes.get('panelScroll').dataset.active,'scan');assert.deepEqual(clean(h.api.capture().faces),clean(before.faces));assert.equal(h.lab.state.img,source);assert.deepEqual(bytes(source),original);
 h.lab.state.busy=true;assert.equal(h.api.showSection('ai'),true);assert.equal(h.nodes.get('faceAdvice').hidden,false);assert.match(h.nodes.get('faceAdvice').children[0].textContent,/Đang nhận diện/);assert.ok(h.nodes.get('rayMakeupAccess'));assert.equal(h.nodes.get('rayMakeupAccess').hidden,false);h.lab.state.busy=false;assert.deepEqual(h.errors,[]);
});
