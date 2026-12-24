/* v237 "Chữa rung, làm nét": a shaken camera is seen by its thin lines; a person who moved in front of a sharp scene is
   sharpened alone; a blurred face turned to the side keeps both eyes. Synthetic data only. */
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const LR=require('../dist/darkroom/ai-light-recovery.js'),Frame=require('../dist/darkroom/frame-ai-core.js'),Face=require('../dist/darkroom/face-ai-core.js'),Film=require('../dist/darkroom/film-rescue.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
const grey=(W,H,v)=>{const data=new Uint8ClampedArray(W*H*4);for(let i=0;i<W*H;i++)data.set([v[i],v[i],v[i],255],i*4);return{width:W,height:H,data};};
// Discs, tilted blocks and strands in every direction, on a gentle gradient: what a street or a head of hair gives the measure.
function street(W=800,H=600,seed=5){
 const r=rng(seed),v=new Float32Array(W*H),clamp=t=>Math.max(0,Math.min(1,t));for(let y=0;y<H;y++)for(let x=0;x<W;x++)v[y*W+x]=110+30*x/W;
 const lay=(X,Y,reach,at)=>{for(let y=Math.max(0,Y-reach|0);y<Math.min(H,Y+reach);y++)for(let x=Math.max(0,X-reach|0);x<Math.min(W,X+reach);x++){const i=y*W+x,q=at(x-X,y-Y);if(q)v[i]+=q[0]==='to'?(q[1]-v[i])*q[2]:q[1];}};
 for(let k=0;k<70;k++){const R=16+r()*40,t=25+r()*210;if(k%2)lay(r()*W,r()*H,R+2,(x,y)=>['to',t,clamp(R+.5-Math.hypot(x,y))]);else{const a=r()*Math.PI,ca=Math.cos(a),sa=Math.sin(a),w=R*(.4+r()*.6);lay(r()*W,r()*H,1.5*R+2,(x,y)=>['to',t,clamp(Math.min(R-Math.abs(x*ca+y*sa),w-Math.abs(y*ca-x*sa))+.5)]);}}
 for(let k=0;k<150;k++){const a=r()*Math.PI,ca=Math.cos(a),sa=Math.sin(a),L=20+r()*40,d=r()<.5?-80:80;lay(r()*W,r()*H,L,(x,y)=>Math.abs(x*ca+y*sa)<L?['add',d*clamp(1.3-Math.abs(y*ca-x*sa))]:null);}
 return v;
}
function smear(v,W,H,length,degrees){const out=new Float32Array(W*H),n=Math.ceil(length*3)+1,c=Math.cos(degrees*Math.PI/180),s=Math.sin(degrees*Math.PI/180);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let t=0;for(let k=0;k<n;k++){const e=(k/(n-1)-.5)*length,a=Math.min(W-1.001,Math.max(0,x+e*c)),b=Math.min(H-1.001,Math.max(0,y+e*s)),i=a|0,j=b|0,f=a-i,g=b-j;t+=(v[j*W+i]*(1-f)+v[j*W+i+1]*f)*(1-g)+(v[(j+1)*W+i]*(1-f)+v[(j+1)*W+i+1]*f)*g;}out[y*W+x]=t/n;}return out;}

test('thin lines name a camera shake: its direction, and that a sharp photo has none',()=>{
 const W=800,H=600,v=street(),still=LR.focusMeasure(grey(W,H,v));assert.ok(still.streak.across<1.4*still.streak.along||still.streak.across<3.8,JSON.stringify(still.streak));
 const calm=LR.focusPlan(still,false,true);assert.ok(!calm||!(calm.motion*Frame.PROBE>=3.5),'a sharp photo is no shake');
 for(const degrees of [0,35,90,140]){const m=LR.focusMeasure(grey(W,H,smear(v,W,H,8,degrees))),p=LR.focusPlan(m,false,true);assert.ok(m.streak.across>1.4*m.streak.along,degrees+' '+JSON.stringify(m.streak));
  const off=Math.abs(p.angle-degrees)%180;assert.ok(Math.min(off,180-off)<=15,degrees+'° read as '+p.angle);assert.ok(p.need*p.confidence>=.5&&p.motion>0,JSON.stringify(p));}
});
test('the shake reading only invites: what a saved photo is rendered with has not changed',()=>{
 const base={line:3,lineAcross:3,sigma:1,sigmaMin:.9,sigmaMax:1.3,angle:20,edges:400,total:900,subject:0,background:0,probe:1280},streak={angle:70,across:7,along:3};
 assert.deepEqual(LR.focusPlan({...base,streak},false),LR.focusPlan(base,false),'without the third argument the lines are not looked at');
 const seen=LR.focusPlan({...base,streak},false,true);assert.equal(seen.angle,70);assert.ok(seen.need>.9&&seen.motion*1280>4);
 for(const no of [{...streak,across:3.7},{...streak,along:5.2}])assert.deepEqual(LR.focusPlan({...base,streak:no},false,true),LR.focusPlan(base,false),'thin or even: no shake');
 assert.deepEqual(LR.focusPlan({...base,sigmaMax:1.1,streak},false,true),LR.focusPlan({...base,sigmaMax:1.1},false),'stripes of one width with crisp edges are a pattern');
 const W=1280,H=640,photo=grey(W,H,smear(street(W,H),W,H,8,35)),seenHere={};assert.deepEqual(Film.focusPlan(photo,seenHere),Film.focusPlan(photo));assert.ok(seenHere.trail.motion>0);
 assert.match(read('dist/darkroom/film-rescue.js'),/shakeOf:photo=>shakes\?\.get\(photo\)/);assert.match(read('dist/darkroom/frame-ai.js'),/shakeOf/);
});
test('a long trail alone is reason enough for the whole-photo rescue',()=>{
 const f={need:1,confidence:.8,sigma:1,scope:'frame'};assert.equal(Frame.wanted(f),false);assert.equal(Frame.wanted({...f,motion:3.6/Frame.PROBE,angle:10}),true);assert.equal(Frame.wanted({...f,motion:3.4/Frame.PROBE,angle:10}),false);assert.equal(Frame.wanted({...f,scope:'people',motion:.01}),false);
});

// ---- the person alone
const matteOf=(w,h,x0,y0,x1,y1)=>{const data=new Uint8Array(w*h);for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)data[y*w+x]=255;return{width:w,height:h,data};};
test('a blurred person in front of a sharp scene: only their box is worked on, only they change',()=>{
 assert.equal(Frame.figure(null),null);assert.equal(Frame.figure({figure:{soft:.49,sigma:2}}),null);const f=Frame.figure({need:0,figure:{soft:.8,sigma:2}});assert.deepEqual(f,{scope:'figure',need:1,confidence:1,sigma:2});
 const matte=matteOf(100,80,30,20,60,80),p=Frame.plan(1200,960,f,matte),{box,map}=p;assert.equal(p.motion,null);assert.ok(box.x>0&&box.x<=.3*map.width&&box.x+box.width>=.6*map.width&&box.x+box.width<map.width&&box.y+box.height===map.height,JSON.stringify(p));assert.ok(p.work.width*p.work.height<=163000&&p.work.width<=box.width);
 assert.equal(Frame.plan(1200,960,f,matteOf(100,80,0,0,0,0)),null,'nobody there: nothing to do');assert.equal(Frame.plan(1200,960,f,null),null);
 const out=Frame.place(new Float32Array(box.width*box.height).fill(1),box,map.width,map.height,matte),at=(x,y)=>out[Math.round(y*map.height)*map.width+Math.round(x*map.width)];
 assert.ok(at(.45,.6)>.99);for(const [x,y]of [[.05,.5],[.27,.6],[.64,.6],[.45,.2],[.95,.05]])assert.equal(at(x,y),0,'the scene stays byte for byte at '+x+','+y);
 let step=0;for(let x=1;x<map.width;x++)step=Math.max(step,Math.abs(out[600*map.width+x]-out[600*map.width+x-1]));assert.ok(step<.75,'the outline is not a cut: '+step);
});
test('the face is looked at by itself, so a sharp scene cannot hide a blurred person',()=>{
 const W=800,H=600,v=street(),box={cx:.5,cy:.5,rx:.11,ry:.15},inside=(x,y)=>((x/W-.5)/.14)**2+((y/H-.5)/.19)**2<1;
 const face=Float32Array.from(v);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(inside(x,y)){const d=Math.hypot((x-W/2)/80,(y-H/2)/86);face[y*W+x]=150-50*d;for(const [ex,ey]of [[-32,-20],[32,-20],[0,38]])if(Math.hypot((x-W/2-ex)/13,(y-H/2-ey)/5)<1)face[y*W+x]=30;if(Math.abs(y-H/2+34)<2&&Math.abs(Math.abs(x-W/2)-32)<18)face[y*W+x]=45;}
 const moved=smear(smear(face,W,H,15,20),W,H,12,110),mixed=Float32Array.from(face);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(inside(x,y))mixed[y*W+x]=moved[y*W+x];
 const sharp=LR.figureFocus(grey(W,H,face),[box]),soft=LR.figureFocus(grey(W,H,mixed),[box]);assert.ok(soft.soft>=.5&&soft.soft>sharp.soft+.3,JSON.stringify([sharp,soft]));assert.ok(soft.sigma>=1.6&&soft.sigma<=2.6);
 assert.equal(Frame.figure({figure:sharp}),null);assert.ok(Frame.figure({figure:soft}));
 assert.equal(LR.figureFocus(grey(W,H,mixed),[{cx:.5,cy:.5,rx:.02,ry:.02}]),null,'a face too small to judge');assert.equal(LR.figureFocus(grey(W,H,mixed),null),null);
});
test('one tap carries the reading, and does not draw shine on hair that has no strands left',()=>{
 const src=read('dist/darkroom/ai-composer-core.js');assert.match(src,/lr\.focus\?\.figure\?\.soft/);
 const js=read('dist/darkroom/face-ai.js');assert.match(js,/ensure\?\.\(image,\['segment','face'\]/,'people first: a small face is only found inside them, and the result is shared by the whole app');
 assert.match(read('dist/darkroom/ai-composer-recipes.js'),/keys\(f\.figure,\['soft','sigma'\]\)/);assert.ok(Recipes);
});

// ---- the face of someone who moved
const S=Face.SIZE,N=S*S;
const oval=(cx=256,rx=150)=>Face.OVAL.map((_,k)=>{const a=2*Math.PI*k/Face.OVAL.length-Math.PI/2;return[cx+rx*Math.cos(a),290+190*Math.sin(a)];});
function pair(){ // the model's picture has an eye and a mouth and is a little brighter; the photo has only their smear
 const input=new Float32Array(3*N),output=new Float32Array(3*N);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const j=y*S+x,skin=Math.hypot((x-256)/150,(y-290)/190)<1?.1:-.4;let ink=0,smudge=0;
  for(const [cx,cy]of [Face.TEMPLATE[0],Face.TEMPLATE[1]]){if(Math.hypot((x-cx)/22,(y-cy)/9)<1)ink=.6;smudge=Math.max(smudge,.35*Math.exp(-(((x-cx)/30)**2+((y-cy)/16)**2)));}
  for(let c=0;c<3;c++){input[c*N+j]=skin-smudge;output[c*N+j]=skin+.12-ink;}}
 return{input,output};}
const matte=()=>{const m=128,out=new Uint8Array(m*m);for(let y=0;y<m;y++)for(let x=0;x<m;x++)out[y*m+x]=Math.hypot((x*4-256)/200,(y*4-290)/240)<1?255:0;return out;};
function layer4(W=700,H=700,id='t4-'+Math.random()){
 const {input,output}=pair(),t={a:1,b:0,tx:-90,ty:-90},r=Face.redraw(output,input,{matte:matte(),oval:oval(),n:512});
 return{r,desc:{version:Face.REDRAW,model:Face.MODEL,id,source:{width:W,height:H},faces:[{t:[t.a,t.b,t.tx,t.ty],n:r.n,q:r.q,weight:1,cover:Face.toBase64(new Int8Array(r.cover.buffer)),oval:oval(),map:Face.toBase64(r.map)}]}};}
test('version 4: eyes come back, the light stays the photo\'s, nothing outside the person is touched',()=>{
 const {r,desc}=layer4();assert.equal(Face.validate(desc).faces[0].cover.length,Face.COVER**2);assert.ok(r.corr>.5);assert.ok(r.cover[32*Face.COVER+32]>250&&r.cover[0]===0);
 const at=(x,y)=>r.map[Math.round(y*r.n/S)*r.n+Math.round(x*r.n/S)]*r.q,[lx,ly]=Face.TEMPLATE[0];assert.ok(at(lx,ly)<-.25,'the pupil is darker: '+at(lx,ly));assert.ok(Math.abs(at(256,430))<.05,'plain skin keeps its light although the model was brighter: '+at(256,430));assert.equal(at(6,6),0);
 const W=700,H=700,photo=()=>{const f={width:W,height:H,data:new Uint8ClampedArray(W*H*4)};for(let i=0;i<f.data.length;i+=4)f.data.set([150,96,60,255],i);return f;},a=photo();assert.ok(Face.render(a,desc,{amount:1})>0);
 const px=(im,x,y)=>[...im.data.subarray((y*W+x)*4,(y*W+x)*4+3)];assert.deepEqual(px(a,5,5),[150,96,60]);assert.ok(px(a,Math.round(lx+90),Math.round(ly+90))[0]<140);
 const [R,G,B]=px(a,Math.round(lx+90),Math.round(ly+90)),lin=v=>v/255<=.04045?v/255/12.92:((v/255+.055)/1.055)**2.4;assert.ok(Math.abs(lin(R)/lin(150)-lin(G)/lin(96))<.03&&Math.abs(lin(G)/lin(96)-lin(B)/lin(60))<.03,'only lighter or darker, never another colour');
 const off=photo();assert.equal(Face.render(off,desc,{amount:0}),0);assert.deepEqual(off.data,photo().data);
 const strips=photo();for(let y=0;y<H;y+=133){const h=Math.min(133,H-y);Face.render({width:W,height:h,data:strips.data.subarray(y*W*4,(y+h)*W*4)},desc,{amount:1,frameWidth:W,frameHeight:H,y0:y});}assert.deepEqual(strips.data,a.data,'saving in strips equals the preview');
});
test('where the face is redrawn the person layer gives its own sharpening back, so no edge is sharpened twice',()=>{
 const {desc}=layer4(),W=700,H=700,before=new Uint8ClampedArray(W*H*4).fill(100),image={width:W,height:H,data:new Uint8ClampedArray(W*H*4).fill(160)};assert.ok(Face.giveBack(image,before,desc,{amount:1})>0);
 const at=(x,y)=>image.data[(y*W+x)*4];assert.equal(at(346,346),100);assert.equal(at(5,5),160);const half={width:W,height:H,data:new Uint8ClampedArray(W*H*4).fill(160)};Face.giveBack(half,before,desc,{amount:.5});assert.ok(Math.abs(half.data[(346*W+346)*4]-130)<=1);
 assert.equal(Face.giveBack(half,before,desc,{amount:0}),0);
});
test('a face turned to the side: the outline moves out to hold the far eye, a front face keeps its own',()=>{
 const W=1400,H=1400,t={a:1,b:0,tx:-400,ty:-400},marks=(cx,rx)=>{const at=(u,v)=>{const [x,y]=Face.inverse(t,u,v);return{x:x/W,y:y/H};},p=Array.from({length:478},()=>at(256,300)),[le,re,nose,lm,rm]=Face.TEMPLATE;p[468]=at(...le);p[473]=at(...re);for(const i of [33,133,160,159,158,144,145,153])p[i]=at(...le);for(const i of [362,263,387,386,385,373,374,380])p[i]=at(...re);p[1]=at(...nose);p[61]=at(...lm);p[291]=at(...rm);oval(cx,rx).forEach((q,k)=>{p[Face.OVAL[k]]=at(...q);});return p;};
 const front=Face.plan(marks(256,150),W,H),side=Face.plan(marks(312,95),W,H),[ex,ey]=Face.TEMPLATE[0];
 for(const [i,q]of front.oval.entries())assert.ok(Math.hypot(q[0]-oval()[i][0],q[1]-oval()[i][1])<.2,'front face untouched');
 const cut=Face.mask(oval(312,95),S),held=Face.mask(side.oval,S),i=Math.round(ey)*S+Math.round(ex);assert.ok(cut[i]<.6&&held[i]>.8&&held[i]>cut[i]+.2,cut[i]+' → '+held[i]);
});
