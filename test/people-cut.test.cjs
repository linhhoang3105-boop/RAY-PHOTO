// v211: thêm người — viền tóc theo ảnh gốc, giữ đúng người, khung sát người, bóng dưới chân.
const {test}=require('node:test'),assert=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas');
const H=require('../dist/darkroom/people-harmony.js'),Core=require('../dist/darkroom/compose-core.js');
const make=()=>createCanvas(1,1);
function blob(id,W,Hh,x0,y0,w,h,extra={}){const data=new Uint8Array(W*Hh);for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)data[y*W+x]=255;return{id,width:W,height:Hh,data,...extra};}
test('the matte follows dark strands on a light background and keeps the AI edge where colours are alike',()=>{
 const W=200,Hh=200,d=new Uint8ClampedArray(W*Hh*4),flat=new Uint8ClampedArray(W*Hh*4),alpha=new Uint8ClampedArray(W*Hh),strand=(x,y)=>x>=100&&x<112&&y%6<2;
 for(let y=0;y<Hh;y++)for(let x=0;x<W;x++){const i=y*W+x,hair=x<100||strand(x,y);d.set(hair?[40,28,22,255]:[215,220,225,255],i*4);flat.set([128,128,128,255],i*4);alpha[i]=x<106?255:0;}
 const out=H.matte(d,W,Hh,alpha,{band:.04});let gap=0,kept=0,n=0,m=0;for(let y=20;y<180;y++)for(let x=101;x<105;x++){const v=out[y*W+x];if(strand(x,y)){kept+=v;n++;}else{gap+=v;m++;}}
 assert.ok(kept/n>gap/m+110,'strands '+kept/n+' stay, gaps '+gap/m+' open');assert.equal(out[100*W+20],255);assert.equal(out[100*W+180],0);
 assert.deepEqual([...H.matte(flat,W,Hh,alpha)],[...alpha],'no colour evidence, no change');
});
test('passers-by are left out, friends of similar size stay, and the frame is cut close to the kept person',()=>{
 const W=100,Hh=80,girl=blob('a',W,Hh,40,20,20,50),friend=blob('b',W,Hh,65,25,16,45),far=blob('c',W,Hh,5,5,5,12);
 assert.deepEqual(H.mainPeople([girl,friend,far]),['a','b']);assert.deepEqual(H.mainPeople([]),[]);
 const bag=blob('bag',W,Hh,58,50,8,10),one=H.gather([{...girl,gear:bag.data},far],['a']);
 assert.ok(one.crop.x>=.35&&one.crop.x<.4&&one.crop.w<.4);assert.equal(one.mask.data.length,one.mask.width*one.mask.height);assert.equal(one.cutBottom,false);
 let area=0;for(const v of one.mask.data)if(v)area++;assert.equal(area,20*50+6*10,'the bag goes with the person, the passer-by does not');
 assert.equal(H.gather([girl],['x']),null);assert.equal(H.gather([blob('w',W,Hh,1,1,98,79)],['w']).crop,null);assert.equal(H.gather([blob('w',W,Hh,30,40,20,40)],['w']).cutBottom,true);
});
test('changing the close frame leaves the person where it was, and a new person stands on the ground of the photo',()=>{
 const W=1200,Hh=900,p={x:.4,y:.6,size:.7,angle:20,flipX:true},whole={width:1000,height:800},from=null,to={x:.3,y:.1,w:.4,h:.8},next={...p,...Core.reframe(p,whole,from,to,W,Hh)},cut={width:400,height:640};
 for(const [u,v]of [[.35,.2],[.6,.85]]){const a=Core.personPoint(p,whole,W,Hh,u,v),b=Core.personPoint(next,cut,W,Hh,(u-to.x)/to.w,(v-to.y)/to.h);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.01);}
 const body={x:.1,y:.1,w:.8,h:.8},n={...Core.placeNew(cut,body,false,W,Hh),angle:0},foot=Core.personPoint(n,cut,W,Hh,.5,.9),head=Core.personPoint(n,cut,W,Hh,.5,.1);
 assert.ok(Math.abs(foot[1]/Hh-.94)<1e-6&&Math.abs(foot[0]/W-.5)<1e-6);assert.ok(Math.abs((foot[1]-head[1])/Hh-.58)<1e-6);
 const half={...Core.placeNew(cut,{x:.1,y:.1,w:.8,h:.9},true,W,Hh),angle:0};assert.ok(Math.abs(Core.personPoint(half,cut,W,Hh,.5,1)[1]/Hh-1)<1e-6,'a half-length portrait rests on the bottom edge');
});
test('shadow is darkest at the feet, falls the chosen way, and is absent for a person cut by the photo edge',()=>{
 const W=60,Hh=120,a=new Uint8Array(W*Hh);for(let y=10;y<100;y++)for(let x=22;x<38;x++)a[y*W+x]=255;
 const s=H.shadow(a,W,Hh),at=(q,x,y)=>q.data[y*q.width+x+Math.round(-q.x*W)];
 assert.ok(at(s,30,100)>150&&at(s,30,60)<20&&at(s,30,115)<at(s,30,102));
 const right=H.shadow(a,W,Hh,{cast:'right'}),left=H.shadow(a,W,Hh,{cast:'left'}),front=H.shadow(a,W,Hh,{cast:'front'});
 assert.ok(at(right,70,93)>60&&at(right,-10,93)<20);assert.ok(at(left,-10,93)>60&&at(left,70,93)<20);assert.ok(at(front,33,118)>60);
 const cut=a.slice();for(let y=100;y<Hh;y++)for(let x=22;x<38;x++)cut[y*W+x]=255;assert.equal(H.shadow(cut,W,Hh),null);assert.equal(H.shadow(new Uint8Array(W*Hh),W,Hh),null);
});
test('the shadow is multiplied into the ground before the person and older layers without one stay as they were',()=>{
 const img=createCanvas(20,20),x=img.getContext('2d');x.fillStyle='#ff0000';x.fillRect(5,0,10,16);const dark=createCanvas(20,20),y=dark.getContext('2d');y.fillStyle='#101010';y.fillRect(0,0,20,20);
 const draw=p=>{const c=createCanvas(100,100),g=c.getContext('2d');g.fillStyle='#808080';g.fillRect(0,0,100,100);Core.drawPeople(g,[p],()=>img,100,100,null,make,()=>({image:dark,x:0,y:0,w:1,h:1}));return(u,v)=>[...g.getImageData(u,v,1,1).data];};
 const p={id:'p',x:.5,y:.5,size:1,opacity:1},plain=draw(p),shaded=draw({...p,shadow:1});assert.deepEqual(plain(5,50),[128,128,128,255]);assert.ok(shaded(5,50)[0]<20);assert.deepEqual(shaded(50,40),[255,0,0,255]);
});
test('a person shot against the light is lifted in the mid tones while black clothes stay black',()=>{
 const W=40,Hh=40,p=new Uint8ClampedArray(W*Hh*4),scene=new Uint8ClampedArray(W*Hh*4);for(let i=0;i<W*Hh;i++){p.set(i%W<20?[92,66,54,255]:[12,10,10,255],i*4);scene.set(i%3?[214,168,150,255]:[30,30,24,255],i*4);}
 const plan=H.plan(H.measure(p,W,Hh,{alpha:true,noise:false}),H.measure(scene,W,Hh,{noise:false}),.65);assert.ok(plan.fill>0);const out=H.apply(p.slice(),W,Hh,{...plan,grain:0});
 assert.ok(out[0]>p[0]+20,'skin '+p[0]+' → '+out[0]);assert.ok(out[25*4]-p[25*4]<18,'black '+p[25*4]+' → '+out[25*4]);
});
