/* v223: "AI tự cứu sáng" rippled a sharp selfie (doubled glasses, stripes in the teeth), and "Flash máy ảnh" looked the
   same as before. Two causes:
   1. The refocus measure took soft things (folds of a scarf, shaded cheeks, reflections in steel) for a shaken camera.
      Thin lines settle it: no photo can hold a line narrower than its own blur, so crisp hair or a crisp glasses rim
      proves the photo sharp, and caps how long a shake can be.
   2. The safety review blamed the lamp for glints the refocus had brought back to white, and dropped the lamp. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const LR=require('../dist/darkroom/ai-light-recovery.js'),Core=require('../dist/darkroom/ai-composer-core.js'),Review=require('../dist/darkroom/ai-light-recovery-review.js'),Light=require('../dist/darkroom/light-recovery-core.js');
const Workspace=require('../dist/darkroom/ai-recovery-workspace.js');
const copy=v=>JSON.parse(JSON.stringify(v)),W=640,H=480;
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
// Soft folds whose tone changes over `ramp` pixels, mostly up and down (steps that are soft by nature, not by blur), and
// strands `width` pixels thin in every direction.
function photo({ramp=13,width=1.6,strands=90,seed=5,discs=0}={}){
 const r=rng(seed),data=new Uint8ClampedArray(W*H*4),folds=[],lines=[];
 for(let k=0;k<26;k++)folds.push({y:r()*H,x:r()*W,half:40+r()*90,tilt:(r()-.5)*.3,ramp:ramp*(.85+r()*.3),v:(r()<.5?-1:1)*(45+r()*30)});
 for(let k=0;k<strands;k++){const a=r()*Math.PI;lines.push({x:r()*W,y:r()*H,ca:Math.cos(a),sa:Math.sin(a),half:25+r()*45,v:r()<.5?-70:70});}
 const spots=[];for(let k=0;k<discs;k++)spots.push({x:r()*W,y:r()*H,rad:25+r()*45,v:35+r()*185});
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=128;for(const s of spots){const a=Math.min(1,Math.max(0,s.rad+.5-Math.hypot(x-s.x,y-s.y)));v+=(s.v-v)*a;}
  for(const f of folds){const u=Math.abs(x-f.x)/f.half;if(u>=1)continue;const d=(y-f.y-f.tilt*(x-f.x))/f.ramp;if(d<-.5||d>4)continue;v+=f.v*(d<.5?d+.5:1-(d-.5)/3.5)*(1-u*u);}
  for(const l of lines){const u=(x-l.x)*l.ca+(y-l.y)*l.sa;if(Math.abs(u)>l.half)continue;const d=Math.abs(-(x-l.x)*l.sa+(y-l.y)*l.ca);if(d<width/2+.5)v+=l.v*Math.min(1,width/2+.5-d);}
  data.set([v,v,v,255],(y*W+x)*4);}
 const n=rng(9);for(let i=0;i<data.length;i+=4){const e=(n()+n()+n()-1.5)*1.6;for(let c=0;c<3;c++)data[i+c]=data[i+c]+e;}
 return{data,width:W,height:H};
}
function shake(im,len,deg){
 const out=new Uint8ClampedArray(im.data.length),M=len*2+1,ca=Math.cos(deg*Math.PI/180),sa=Math.sin(deg*Math.PI/180),taps=[];for(let k=0;k<M;k++){const t=(k/(M-1)-.5)*len;taps.push([Math.round(t*ca),Math.round(t*sa)]);}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0;for(const [dx,dy]of taps)s+=im.data[(Math.min(H-1,Math.max(0,y+dy))*W+Math.min(W-1,Math.max(0,x+dx)))*4];s/=M;out.set([s,s,s,255],(y*W+x)*4);}
 return{data:out,width:W,height:H};
}

test('v223 soft folds and shading do not pass for a shaken camera when the photo holds crisp thin lines',()=>{
 const m=LR.focusMeasure(photo()),plan=LR.focusPlan(m,false);
 assert.ok(m.line>0&&m.line<3.2,'the strands are read as thin: '+m.line);assert.equal(plan.need,0,'no refocus: '+JSON.stringify(plan));
 // The steps alone (all that was measured before) ask for one: the thin lines are what clears the photo.
 const steps={...m};delete steps.line;delete steps.lineAcross;assert.ok(LR.focusPlan(steps,false).need>.3,'the steps alone read '+JSON.stringify(LR.focusPlan(steps,false)));
});
test('v223 a truly shaken photo is still found, with the length of its shake',()=>{
 for(const [len,deg]of[[10,90],[14,30]]){const plan=LR.focusPlan(LR.focusMeasure(shake(photo({ramp:3,discs:40,strands:60}),len,deg)),false);
  assert.ok(plan.need>.5,len+'px: '+JSON.stringify(plan));const got=plan.motion*W;assert.ok(got>len*.65&&got<len*1.4,`shake ${len} read ${got}`);assert.ok(Math.abs(((plan.angle-deg+90)%180+180)%180-90)<16,'angle '+plan.angle);}
});
test('v223 a photo without thin lines is judged by its steps, as before',()=>{
 const m=LR.focusMeasure(photo({strands:0}));assert.ok(!m.line||m.line>6,'nothing thin: '+m.line);assert.ok(LR.focusPlan(m,false).need>.3);const bare={...m};delete bare.line;delete bare.lineAcross;assert.deepEqual(LR.focusPlan(m,false),LR.focusPlan(bare,false));
});

function image(rgb){const width=96,height=128,data=new Uint8ClampedArray(width*height*4);for(let i=0;i<data.length;i+=4)data.set([...rgb,255],i);return{width,height,data};}
const field={cx:.5,cy:.5,rx:.5,ry:.6,angle:0,softness:.8},layer=(stage,extra={})=>({id:'recovery-'+stage,title:stage,role:stage==='light'?'light':'texture',enabled:true,p:{rayRecovery:{version:2,stage,field,people:[],sceneEV:0,flashEV:stage==='light'?.35:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0,...extra},rayRecoveryAmount:1},focus:{cx:.5,cy:.5,rx:.5,ry:.6},sun:{x:.5,y:.1},leak:{x:.1,y:.1}});
const plan=()=>({version:1,id:'v223',style:'recovery-flash-v2',components:[layer('focus'),layer('light',{pop:.7,flash:.75})],analysis:{lightRecovery:{metrics:{p50:.3},measurements:[]}}});
const white=(im,n)=>{const out={...im,data:im.data.slice()};for(let i=0;i<n*4;i+=4)out.data.set([255,255,255,255],i);return out;};
test('v223 glints that the refocus brings back to white do not cost the photo its flash',()=>{
 const before=image([90,80,70]),sharp=white(before,9),p=plan(),r=Review.check(p,before,sharp,{focused:sharp});
 assert.deepEqual(r.metrics.flags,[]);assert.equal(r.plan,null);assert.equal(r.metrics.newClippedPixels,0);assert.equal(r.metrics.focusClippedPixels,9);
 // Without knowing what the refocus did, the lamp takes the blame, as before.
 assert.ok(Review.check(p,before,sharp).metrics.flags.includes('clipping'));
 // What the lamp itself burns is still held back, first by half and then by dropping it; the refocus stays.
 const burnt=white(before,40),first=Review.check(p,before,burnt,{focused:sharp});assert.equal(first.metrics.newClippedPixels,31);
 const part=(q,id)=>q.components.find(c=>c.id==='recovery-'+id);
 assert.ok(part(first.plan,'light').p.rayRecovery.flash<.75);assert.equal(part(first.plan,'focus').p.rayRecoveryAmount,1);
 const last=Review.check(first.plan,before,burnt,{focused:sharp,iteration:1});assert.equal(part(last.plan,'light').enabled,false);assert.equal(part(last.plan,'focus').enabled,true);
 // A refocus that burns a visible part of the photo is itself held back, and the lamp stays.
 const harsh=white(before,60),held=Review.check(p,before,harsh,{focused:harsh});assert.ok(held.metrics.flags.includes('clipping'));assert.ok(part(held.plan,'focus').p.rayRecoveryAmount<1);assert.equal(part(held.plan,'light').p.rayRecovery.flash,.75);
});
test('v223 the review is given the refocused photo before the light, only when there is a refocus layer',async()=>{
 const make=()=>{const c={width:0,height:0,layers:'',getContext:()=>({drawImage(){},getImageData:(x,y,w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4),layers:c.layers})})};return c;};
 const layers={cleared:p=>({...p}),renderSnapshot(target,input,snapshot){target.width=input.width;target.height=input.height;target.layers=snapshot.layers.map(l=>l.id).join('+');return target;}},seen=[];
 const source=Object.assign(make(),{width:64,height:64}),snapshot={p:{},focus:{},sun:{},leak:{},layers:[]},review={retarget:p=>p,check(p,a,b,ctx){seen.push([b.layers,ctx.focused&&ctx.focused.layers]);return{plan:null,metrics:{},status:''};}};
 const workspace=Workspace.create({getSource:()=>source,capture:()=>snapshot,makeCanvas:make,layers,review,recoveryRecognition:{async complete(i,r){return r;}}}),full=plan();full.components.splice(1,0,layer('veil'));
 await workspace.checkRecovery(full,snapshot,{},{iteration:0});await workspace.checkRecovery({...full,components:full.components.slice(1)},snapshot,{},{iteration:0});workspace.dispose();
 assert.deepEqual(seen,[['recovery-focus+recovery-veil+recovery-light','recovery-focus+recovery-veil'],['recovery-veil+recovery-light',undefined]]);
});
test('v223 the lamp gives refocused strands less of its hair shine; a sharp photo keeps all of it',()=>{
 const w=240,h=160,data=new Uint8ClampedArray(w*h*4),foreground=new Uint8Array(w*h),skin=foreground.slice(),hair=foreground.slice();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=y*w+x,body=x>70&&x<170&&y>25,face=x>95&&x<145&&y>45&&y<85;data.set(face?[75,67,61,255]:body?[64,70,67,255]:[82,78,74,255],j*4);if(body)foreground[j]=255;if(face)skin[j]=255;if(body&&y<44)hair[j]=255;}
 const a=Core.analyze(data,w,h,{maps:{width:w,height:h,foreground,skin,hair},faces:[[{x:95/w,y:45/h},{x:145/w,y:45/h},{x:145/w,y:85/h},{x:95/w,y:85/h}]],lightRecovery:true});
 const lamp=focus=>{const b=copy(a);if(focus)b.lightRecovery.focus=focus;const p=Core.generate(b,{style:'recovery-flash-v2',seed:7})[0];return[p.components.some(c=>c.id==='recovery-focus'),p.components.find(c=>c.id==='recovery-light').p.rayRecovery];};
 const shaken=need=>({radius:0,need,confidence:1,scope:'scene',sigma:.004,subject:0,background:0,edges:900,motion:.012,angle:90});
 const [none,plain]=lamp(null),[some,half]=lamp(shaken(.5)),[full,gone]=lamp(shaken(1));
 assert.equal(none,false);assert.ok(some&&full);assert.equal(plain.hairLight,1);assert.ok(Math.abs(half.hairLight-.5)<1e-6);assert.equal(gone.hairLight,undefined);
 assert.equal(gone.flash,plain.flash);assert.ok(gone.flash>0,'the flash itself stays');for(const d of [plain,half,gone])assert.doesNotThrow(()=>Light.validate(d));
});
