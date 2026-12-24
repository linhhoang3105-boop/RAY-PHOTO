/* v232: lipstick must never turn black because the phone gave back an empty sample of the photo.
   On an iPhone a small read of the photo can come back fully transparent. It used to be measured as "black skin": black
   lips, olive lids, grey blush, kept for the whole photo. Every sample now goes through drawPhoto. */
const{test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const{harness}=require('./fixtures/makeup-lab-dom.cjs');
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
const W=640,H=480,SKIN=[214,166,146],LIPS=[178,92,96];
function setup(){
 const h=harness(),c=h.canvas(W,H),x=c.getContext('2d');x.fillStyle=`rgb(${SKIN})`;x.fillRect(0,0,W,H);x.fillStyle='rgb(40,30,28)';x.fillRect(0,0,W,60);
 x.fillStyle=`rgb(${LIPS})`;x.beginPath();x.ellipse(.5*W,.65*H,.10*W,.035*H,0,0,2*Math.PI);x.fill();
 h.context.__m=mesh();h.context.__photo=c;
 const run=code=>vm.runInContext(code,h.context);
 run(`(()=>{const lm=__m;Object.assign(state,{img:__photo,width:${W},height:${H},previewW:${W},previewH:${H},skinSeg:null,faces:[{id:'p1',landmarks:deepCopy(lm),raw:deepCopy(lm),settings:makeDefaults(),geometry:newGeometry(),skinEdits:[],regionEdits:{}}],selectedId:'p1'});})()`);
 return{h,run,photo:c};
}
/* The phone's fault: drawing the photo leaves the target empty. samples = only into canvases that are read back at once;
   everything = into any canvas except one of the photo's own size. */
function breakReads(h,photo,how){
 const create=h.context.document.createElement.bind(h.context.document);const state={on:true,hits:0};
 h.context.document.createElement=tag=>{const n=create(tag);if(String(tag).toLowerCase()!=='canvas')return n;const get=n.getContext.bind(n);
  n.getContext=(type,options)=>{const cx=get(type,options);if(cx&&!cx.__patched){cx.__patched=true;const draw=cx.drawImage.bind(cx),sample=!!options?.willReadFrequently;
   cx.drawImage=(src,...a)=>{if(state.on&&src===photo&&(how==='everything'||sample)){state.hits++;return;}return draw(src,...a);};}return cx;};return n;};
 return state;
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),luma=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722;
const plan=(run,season)=>JSON.parse(run(`(()=>{const f=state.faces[0];f.seasonChoice=${season?`'${season}'`:'undefined'};const p=buildFaceMakeup(f,76),s=p.settings;return JSON.stringify({skin:p.A.skin,season:p.PA.season,lip:s.lip.color,blush:s.blush.left.color,lid:s.shadow.left.color});})()`));
const near=(a,b,t,what)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=t,`${what}: ${a} against ${b}`));

test('a readable photo is sampled exactly as before',()=>{
 const{run,h}=setup();h.context.__c1=h.canvas(40,30);h.context.__c2=h.canvas(40,30);
 const same=run(`(()=>{const out=[];for(const a of [[10.5,300.2,200.7,90.3,0,0,40,30],[-3,-4,80,60],[0,0]]){const A=__c1.getContext('2d',{willReadFrequently:true}),B=__c2.getContext('2d',{willReadFrequently:true});A.clearRect(0,0,40,30);B.clearRect(0,0,40,30);A.drawImage(state.img,...a);drawPhoto(B,state.img,...a);const p=A.getImageData(0,0,40,30).data,q=B.getImageData(0,0,40,30).data;out.push(p.every((v,i)=>v===q[i]));}return JSON.stringify([out,photoEmptyReads]);})()`);
 assert.deepEqual(JSON.parse(same),[[true,true,true],0]);
});
test('a part of the target outside the photo is not taken for a failed read',()=>{
 const{run,h}=setup();h.context.__c1=h.canvas(20,20);
 assert.equal(run(`(()=>{const x=__c1.getContext('2d',{willReadFrequently:true});drawPhoto(x,state.img,-200,-200,100,100,0,0,20,20);drawPhoto(x,state.img,700,10,50,50,0,0,20,20);return photoEmptyReads;})()`),0);
});
for(const season of [null,'spring','summer','autumn','winter'])test('empty samples: the AI still measures the real skin and lips ('+(season||'auto')+')',()=>{
 const good=setup(),want=plan(good.run,season),{h,run,photo}=setup(),fault=breakReads(h,photo,'samples'),got=plan(run,season);
 assert.ok(fault.hits>5,'the fault was really simulated');assert.equal(run('photoEmptyReads'),0);
 near(got.skin,want.skin,6,'skin');assert.equal(got.season,want.season);for(const k of ['lip','blush','lid'])near(rgb(got[k]),rgb(want[k]),14,k);
});
test('no other way to draw the photo: the copy kept with the faces is used',()=>{
 const good=setup(),want=plan(good.run,'summer'),{h,run,photo}=setup();run('keepPhotoPixels(state.img,state.img)');const fault=breakReads(h,photo,'everything'),got=plan(run,'summer');
 assert.ok(fault.hits>5);near(got.skin,want.skin,6,'skin');near(rgb(got.lip),rgb(want.lip),14,'lip');
});
test('nothing can be read: natural colours for an average skin, never black, and the photo is measured again later',()=>{
 for(const season of [null,'spring','summer','autumn','winter']){
  const{h,run,photo}=setup(),fault=breakReads(h,photo,'everything'),got=plan(run,season);assert.ok(run('photoEmptyReads')>0);
  assert.deepEqual(got.skin,[200,160,140]);
  for(const k of ['lip','blush','lid']){const c=rgb(got[k]);assert.ok(luma(c)>60,`${season} ${k} ${got[k]} is not dark`);assert.ok(c[0]>c[1]&&c[0]>c[2]*.98,`${season} ${k} ${got[k]} is a skin or lip hue`);}
  fault.on=false;run(`(()=>{const now=performance.now.bind(performance);globalThis.performance={now:()=>now()+5000};})()`);
  const again=plan(run,season),want=plan(setup().run,season);near(again.skin,want.skin,2,'skin measured again');assert.equal(again.lip,want.lip);
 }
});
test('every sample of the photo goes through the checked reader',()=>{
 const lab=fs.readFileSync(path.join(__dirname,'../source/makeup-lab/lab.js'),'utf8').split('\n').filter(l=>l.includes('.drawImage(state.img,'));
 // left as they were: the segmentation crop, two thumbnails, the preview itself (twice) and the two full-size exports
 assert.equal(lab.length,7,lab.map(l=>l.trim().slice(0,90)).join('\n'));
});
