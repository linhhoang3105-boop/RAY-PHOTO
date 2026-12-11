const {test}=require('node:test'),assert=require('node:assert/strict');
const Light=require('../dist/darkroom/light-recovery-core.js'),Scope=require('../dist/darkroom/adjust-scope-core.js'),Core=require('../dist/darkroom/ai-composer-core.js'),Recovery=require('../dist/darkroom/ai-light-recovery.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js');
const crypto=require('node:crypto');
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},Y=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]),ev=(a,b,i)=>Math.log2((Y(b,i)+1e-8)/(Y(a,i)+1e-8));
const rect=(x,y,rx,ry,feather=0)=>({adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:feather});
// A backlit portrait the way a phone JPEG stores it: the dark face is 8 px chroma
// blocks of slightly different skin tones, with one darker eye inside it.
function blockyFace({material=true,ambientEV}={}){
 const W=128,H=160,data=new Uint8ClampedArray(W*H*4),permission=rect(.5,.55,.25,.4),at=Scope.weight(permission,W,H),skinRegion=rect(.5,.325,.15,.175);
 const tones=[[30,25,20],[28,26,18],[31,24,21],[29,26,19]];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const inside=at(x,y)>0,face=y>=26&&y<104&&x>=44&&x<84,eye=y>=50&&y<54&&x>=56&&x<64;
  const rgb=!inside?[180,190,200]:eye?[12,10,9]:face?tones[((x>>3)+(y>>3))%4]:[8,10,9];data.set([...rgb,255],(y*W+x)*4);}
 const plan={version:2,stage:'light',field:{cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1},people:[{id:'face',permission,skinRegion,ev:2.2,confidence:.95,noise:.015}],sceneEV:0,flashEV:0,maxEV:3,mode:'hard',warmth:0,brightnessEV:.7};
 if(material)plan.material='smooth';if(ambientEV!==undefined)plan.ambientEV=ambientEV;
 return{W,H,image:{width:W,height:H,data},plan,at};
}
function render(f,options={}){const out={...f.image,data:f.image.data.slice()};Light.setSource({fixture:JSON.stringify(f.plan)});Light.apply(out,f.plan,options);return out;}

test('regional material lights a JPEG-blocky dark face with one even gain while the eye keeps its contrast',()=>{
 const smooth=blockyFace(),legacy=blockyFace({material:false}),a=render(smooth),b=render(legacy),gain=(f,out)=>{const E=new Float64Array(128*160);for(let n=0;n<E.length;n++)E[n]=ev(f.image.data,out.data,n*4);return E;},A=gain(smooth,a),B=gain(legacy,b);
 // Gain step between horizontally neighbouring pixels on 8 px block boundaries of the face.
 const steps=E=>{let sum=0,n=0;for(let y=34;y<96;y++)for(let x=55;x<76;x+=8){if(y>=46&&y<58&&x<68)continue;sum+=Math.abs(E[y*128+x+1]-E[y*128+x]);n++;}return sum/n;};
 assert.ok(A[70*128+60]>1,'the dark face still receives a clear lift');
 assert.ok(steps(A)<.04,'neighbouring chroma blocks get the same gain instead of a mosaic: '+steps(A));
 assert.ok(steps(A)<steps(B)/4,'per-pixel material tests light each block differently; the regional map does not');
 const eye=(52*128+60)*4,cheek=(70*128+60)*4;
 assert.ok(Y(a.data,eye)/Y(a.data,cheek)<=Y(smooth.image.data,eye)/Y(smooth.image.data,cheek)*1.05,'a lift never flattens the eye into the skin around it');
 for(let y=0;y<160;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4;if(!smooth.at(x,y))assert.deepEqual(a.data.slice(i,i+4),smooth.image.data.slice(i,i+4),'certain background is untouched');}
 const coat=(120*128+64)*4;for(let c=0;c<3;c++)assert.ok(a.data[coat+c]-smooth.image.data[coat+c]<=4,'crushed black without data stays black');
});

test('descriptors without the new keys keep their exact rendering',()=>{
 const f=blockyFace({material:false}),hash=crypto.createHash('sha256').update(render(f).data).digest('hex');
 assert.equal(hash,'7bfb1be2720de5a6bc183fc08322d5c22a284bec22ba44f4414ae3db9c60a553','legacy recipes must render pixel-identically');
 assert.throws(()=>Light.validate({...f.plan,material:'sharp'}));
});

test('a held-down ambient darkens the scene, keeps the sun core and returns the light only to the person, within maxEV',()=>{
 assert.throws(()=>Light.validate({...blockyFace().plan,ambientEV:-2.5}));assert.throws(()=>Light.validate({...blockyFace().plan,ambientEV:.2}));
 assert.throws(()=>Light.validate({...blockyFace().plan,stage:'noise',ambientEV:-1}));
 // The planner returns the held-down ambient to the person (3.7 = 2.2 + 1.5).
 const f=blockyFace({ambientEV:-1.5});f.plan.people[0].ev=3.7;f.image.data.set([252,250,240,255],0);f.image.data.set([90,95,100,255],4);
 assert.deepEqual(render(f,{amount:0}).data,f.image.data,'zero intensity is the exact original');
 const out=render(f),mid=1,sun=0;
 assert.ok(Math.abs(ev(f.image.data,out.data,mid*4)+1.5)<.12,'mid-tones follow the ambient compensation');
 assert.ok(out.data[sun*4]>=245,'a highlight keeps its white core instead of turning grey');
 const cheek=(70*128+60)*4,gain=ev(f.image.data,out.data,cheek);assert.ok(gain>.5,'the lamp returns the light to the face');assert.ok(gain<=f.plan.maxEV+.03,'total gain over the source stays within maxEV');
 assert.deepEqual(Light.expose([.2,.2,.2],0,-1).map(v=>+v.toFixed(6)),[.1,.1,.1]);
});

test('in the edge band only the person share of a bright background pixel is lit, so no outline forms',()=>{
 // A soft, low-confidence mask spills over mist about two stops above the skin:
 // too close for the bright-rim gate alone, and image refinement is not trusted.
 const W=96,H=96,data=new Uint8ClampedArray(W*H*4),permission=rect(.5,.5,.25,.3,.5),at=Scope.weight(permission,W,H),skinRegion=rect(.5,.4,.12,.1);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const core=Math.abs(x/W-.5)<.2&&Math.abs(y/H-.5)<.25;data.set([...(core?[80,66,58]:[150,154,158]),255],(y*W+x)*4);}
 const plan={version:2,stage:'light',material:'smooth',ambientEV:-1.6,field:{cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1},people:[{id:'p',permission,skinRegion,ev:3.4,confidence:.55,noise:.01}],sceneEV:0,flashEV:.6,maxEV:4,mode:'hard',warmth:0,brightnessEV:.7};
 const out={width:W,height:H,data:data.slice()};Light.setSource({band:1});Light.apply(out,plan);let band=0;const background=ev(data,out.data,0);
 assert.ok(Math.abs(background+1.6)<.05,'the background follows the ambient compensation');assert.ok(ev(data,out.data,(48*W+48)*4)>0,'the person is lit');
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=at(x,y),i=(y*W+x)*4;if(a<=.1||a>=1||data[i]!==150)continue;band++;assert.ok(ev(data,out.data,i)<=background+.05,'mist inside the soft mask stays with the background: '+ev(data,out.data,i)+' vs '+background);}
 assert.ok(band>20,'the fixture has a real uncertain band');
});

function backlitGroup(){
 const W=240,H=160,count=3,data=new Uint8ClampedArray(W*H*4),foreground=new Uint8Array(W*H),skin=foreground.slice(),hair=foreground.slice(),faces=[],cell=W/count;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=y*W+x,local=x%cell,body=local>cell*.2&&local<cell*.8&&y>35&&y<145,face=local>cell*.3&&local<cell*.7&&y>40&&y<68;data.set(face?[34,28,23,255]:body?[14,15,14,255]:[205,195,175,255],j*4);foreground[j]=body?255:0;skin[j]=face?255:0;}
 for(let n=0;n<count;n++)faces.push([{x:(n*cell+cell*.3)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:40/H},{x:(n*cell+cell*.7)/W,y:68/H},{x:(n*cell+cell*.3)/W,y:68/H}]);
 return{data,W,H,options:{maps:{width:W,height:H,foreground,skin,hair},faces,lightRecovery:true}};
}

test('one touch on film flash gives a darker ambient, a lamp on the people and a separate, removable film tone last',()=>{
 const f=backlitGroup(),a=Core.analyze(f.data,f.W,f.H,f.options),plan=Core.generate(a,{style:'recovery-filmflash-v2',seed:3})[0],light=plan.components.find(c=>c.id==='recovery-light'),film=plan.components.at(-1);
 assert.equal(film.id,'recovery-film');assert.equal(film.role,'grade');assert.equal(film.p.rayRecovery,undefined);assert.ok(film.p.temp>0&&film.p.lift>0,'warm film tone with lifted blacks');
 const d=light.p.rayRecovery;assert.equal(d.material,'region');assert.ok(d.ambientEV<-.4,'the bright backlit scene is held down');assert.equal(d.sceneEV,0);
 for(const p of d.people)assert.ok(p.ev<=d.maxEV);assert.ok(d.flashEV<=3);
 const other=Core.generate(a,{style:'recovery-flash-v2',seed:3})[0];assert.equal(other.components.some(c=>c.id==='recovery-film'),false,'the film tone belongs to the film flash choice only');
 // v177: Flash máy ảnh holds a backlit scene down too (a real flash photo), but less than the film flash; the natural
 // and sunset looks keep the full ambient.
 const camera=other.components.find(c=>c.id==='recovery-light').p.rayRecovery.ambientEV;assert.ok(camera<0&&camera>d.ambientEV,`camera flash ${camera} vs film ${d.ambientEV}`);
 for(const style of ['recovery-auto-v2','recovery-sunset-v2'])assert.equal(Core.generate(a,{style,seed:3})[0].components.find(c=>c.id==='recovery-light').p.rayRecovery.ambientEV,undefined,style+' keeps the full ambient');
 // Intensity scales the colour layer with the light; zero turns everything off.
 const half=Core.scale(plan,50),none=Core.scale(plan,0),hf=half.components.at(-1);
 assert.ok(Math.abs(hf.p.temp-film.p.temp/2)<1e-9&&Math.abs(hf.p.lift-film.p.lift/2)<1e-9);assert.equal(none.components.every(c=>c.enabled===false),true);
 // Removing only the film layer leaves the light recovery untouched.
 const without={...plan,components:plan.components.filter(c=>c.id!=='recovery-film')};assert.deepEqual(without.components.map(c=>c.id),plan.components.slice(0,-1).map(c=>c.id));
});

test('a saved film-flash recipe round-trips and adapts to a new photo keeping the user colour edits',()=>{
 const f=backlitGroup(),a=Core.analyze(f.data,f.W,f.H,f.options),plan=Core.generate(a,{style:'recovery-filmflash-v2',seed:3})[0];
 const edited=JSON.parse(JSON.stringify(plan)),film=edited.components.at(-1);film.p.temp+=.1;film.p.lift-=.04;
 const saved=Recipes.create(edited,{intensity:80}),decoded=Recipes.decode(Recipes.encode(saved));assert.equal(decoded.style,'recovery-filmflash-v2');assert.equal(decoded.components.at(-1).id,'recovery-film');
 const g=backlitGroup();for(let i=0;i<g.data.length;i+=4)if(g.data[i]>150)g.data.set([215,190,160],i);
 const next=Core.analyze(g.data,g.W,g.H,g.options),adapted=Core.adapt({...edited,analysis:a},next),fresh=Core.generate(next,{style:'recovery-filmflash-v2',seed:3})[0];
 const tone=adapted.components.find(c=>c.id==='recovery-film'),base=fresh.components.find(c=>c.id==='recovery-film');
 assert.ok(Math.abs(tone.p.temp-(base.p.temp+.1))<1e-9&&Math.abs(tone.p.lift-(base.p.lift-.04))<1e-9,'colour edits travel as offsets from the new proposal');
 assert.ok(adapted.components.find(c=>c.id==='recovery-light').p.rayRecovery.ambientEV<0);
});

test('the safety review does not mistake 8-bit rounding of a held-down dark background for a halo',()=>{
 const Review=require('../dist/darkroom/ai-light-recovery-review.js'),W=160,H=120,data=new Uint8ClampedArray(W*H*4),permission=rect(.5,.55,.18,.3),at=Scope.weight(permission,W,H);
 // Dusk: a dark, slightly textured foreground around a dark subject.
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const inside=at(x,y)>0,v=9+((x*7+y*13)%6);data.set([...(inside?[30,24,20]:[v,v+1,v+2]),255],(y*W+x)*4);}
 const d={version:2,stage:'light',material:'smooth',ambientEV:-2,field:{cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1},people:[{id:'p',permission,ev:4,confidence:.9,noise:.01}],sceneEV:0,flashEV:.5,maxEV:4,mode:'hard',warmth:0,brightnessEV:.7};
 const plan={components:[{id:'recovery-light',enabled:true,p:{rayRecovery:d,rayRecoveryAmount:1,rayRecoveryBrightness:0}}]},before={width:W,height:H,data},after={width:W,height:H,data:data.slice()};
 Light.setSource({review:1});Light.apply(after,d);const result=Review.check(plan,before,after,{analysis:null,preLight:before,lightOnly:after});
 assert.ok(result.metrics.halo.farCount>=12,'the far ring is measured');assert.equal(result.metrics.flags.includes('boundary'),false,'rounding near black is not a lit band: '+JSON.stringify(result.metrics.halo));
 // A real lit band (one stop) beside the subject is still caught.
 const ring=Scope.weight(rect(.5,.55,.2,.33),W,H),glow={width:W,height:H,data:after.data.slice()},srgb=v=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(ring(x,y)>0&&!at(x,y))for(let c=0;c<3;c++){const i=(y*W+x)*4+c;glow.data[i]=srgb(Math.min(1,2*linear(glow.data[i])));}
 assert.ok(Review.check(plan,before,glow,{analysis:null,preLight:before,lightOnly:glow}).metrics.flags.includes('boundary'),'a lit outline is still flagged');
});
