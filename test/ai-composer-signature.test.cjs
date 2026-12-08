/* v128: Độc bản AI — AI tự đọc ảnh rồi chồng màu, đánh sáng tối, đèn mặt bằng công cụ RAY có sẵn. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas,DOMMatrix}=require('@napi-rs/canvas');
const Core=require('../dist/darkroom/ai-composer-core.js'),Recipes=require('../dist/darkroom/ai-composer-recipes.js'),Layers=require('../dist/darkroom/effect-layers.js'),Catalog=require('../dist/darkroom/preset-catalog.js');
// v166: generate() compacts colour styles by default (see ai-composer-compact.test.cjs). These tests check every stage of
// the full builder that the compact plan is cut from, so they ask for the full layout.
{const full=Core.generate;Core.generate=(analysis,options={})=>full(analysis,{compact:false,...options});}
const presets=[{id:'goc',name:'Gốc',p:{}},{id:'natural',name:'Trong',p:{temp:.04,tint:.02,contrast:.06,sat:.04}},{id:'warm',name:'Nắng',p:{temp:.30,tint:.03,contrast:.1,sat:.06,lift:.08}},{id:'cool',name:'Mát',p:{temp:-.20,tint:-.04,contrast:.2,sat:-.1,lift:.04}},{id:'soft',name:'Mơ',p:{temp:.08,tint:.06,contrast:-.2,sat:-.06,lift:.2}},{id:'deep',name:'Trầm',p:{temp:-.1,contrast:.38,sat:-.2}}];
const component=(p,id)=>p.components.find(c=>c.id===id),copy=v=>JSON.parse(JSON.stringify(v));
// Người đứng giữa khung (mặt có nửa nắng nửa bóng), trời phía trên, nền hai bên.
function portrait({sky=[120,170,235],ground=[150,120,90],key=1}={}){
 const W=160,H=120,data=new Uint8ClampedArray(W*H*4),fw=40,fh=30,foreground=new Uint8Array(fw*fh),skin=new Uint8Array(fw*fh);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=x/W,v=y/H,person=Math.abs(u-.5)<.14&&v>.28,face=Math.abs(u-.5)<.06&&v>.34&&v<.52,lit=face&&u>.5,t=(x+y)%4<2?-3:3;
  let c=v<.30?sky:ground;if(person)c=[70,72,80];if(face)c=lit?[196,150,124]:[96,64,52];
  data.set([...c.map(n=>Math.max(0,Math.min(255,Math.round(n*key+t)))),255],(y*W+x)*4);
 }
 for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){const u=(x+.5)/fw,v=(y+.5)/fh;foreground[y*fw+x]=Math.abs(u-.5)<.14&&v>.28?255:0;skin[y*fw+x]=Math.abs(u-.5)<.06&&v>.34&&v<.52?255:0;}
 const faces=[[{x:.44,y:.34},{x:.56,y:.34},{x:.56,y:.52},{x:.44,y:.52}]];
 return{data,W,H,maps:{width:fw,height:fh,foreground,skin},faces};
}
const analyze=f=>Core.analyze(f.data,f.W,f.H,{maps:f.maps,faces:f.faces});

test('Độc bản AI is the first visible style and stacks color, burn, dodge and face light as editable native layers',()=>{
 assert.equal(Core.styles[0].id,'signature');assert.equal(Core.getVisibleStyles()[0].id,'signature');assert.equal(Recipes.styles[0],'signature');
 const a=analyze(portrait()),plans=Core.generate(a,{style:'signature',seed:7,presets});assert.equal(plans.length,4);
 assert.equal(new Set(plans.map(p=>p.title.split(' · ')[1])).size,4,'four different looks');assert.ok(plans.some(p=>/Màu riêng của ảnh/.test(p.title)),'the photo-derived palette is always offered');
 for(const p of plans){
  assert.equal(p.style,'signature');assert.match(p.title,/^Độc bản AI · /);assert.ok(p.seed>=0x80000000,'seed carries the look');
  const burn=component(p,'sculpt-burn'),pool=component(p,'sculpt-light');assert.ok(burn&&pool);
  assert.equal(burn.p.toneLocalMode,'out');assert.ok(burn.p.toneLocalEV<0&&burn.p.toneLocalEV>=-.6);assert.equal(burn.p.adjustRegion,'out','the detected person is excluded from the burn');assert.equal(burn.p.adjustRegionFeather,a.region.p.adjustRegionFeather,'v138: the burn follows the person edge itself (a wider forced feather left a bright rim)');
  assert.equal(pool.p.toneLocalMode,'in');assert.ok(pool.p.toneLocalEV>0&&pool.p.toneLocalEV<=.3);
  const key=component(p,'face-key-0');assert.ok(key,'face key light');assert.equal(key.p.adjustRegion,'in');assert.ok(key.p.toneLocalEV>0&&key.p.toneLocalEV<=.18);assert.ok(key.focus.cx>=a.recovery.faces[0].focus.cx-.001,'key light sits on the lit side');
  for(const c of p.components){assert.ok(!c.p.grain,'crisp: no grain '+c.id);assert.ok(!c.p.leak,'no random light leak '+c.id);for(const [k,v]of Object.entries(c.p))if(Core.parameterRanges[k])assert.ok(v>=Core.parameterRanges[k][0]&&v<=Core.parameterRanges[k][1],c.id+' '+k);}
  const ids=p.components.map(c=>c.id);assert.ok(ids.indexOf('sculpt-burn')>ids.indexOf('palette-sky'),'sculpting follows the color stack');assert.equal(ids.at(-1),'texture');
  const saved=Recipes.decode(Recipes.encode(Recipes.create(p,{intensity:80})));assert.equal(saved.style,'signature');assert.deepEqual(saved.components.map(c=>c.p),p.components.map(c=>c.p));
 }
});

test('looks and the own palette follow the photograph, and a saved seed reproduces its look',()=>{
 const low=analyze(portrait({key:.42})),high=analyze(portrait({key:1.18,sky:[215,225,240],ground:[220,214,205]}));
 const rank=a=>Core.generate(a,{style:'signature',seed:3,presets}).map(p=>p.title.split(' · ')[1]);
 assert.ok(rank(low).indexOf('Trầm sâu tách người')>=0&&!rank(low).includes('Trong trẻo ánh sáng'),'low-key photo gets the deep look, not the airy one');
 assert.ok(rank(high).includes('Trong trẻo ánh sáng'),'high-key photo gets the airy look');
 const blueSky=analyze(portrait({sky:[90,150,240],ground:[160,120,80]})),pinkSky=analyze(portrait({sky:[120,160,235],ground:[90,140,120]}));
 const own=a=>Core.generate(a,{style:'signature',seed:11,presets,count:5}).find(p=>/Màu riêng/.test(p.title));
 assert.notEqual(component(own(blueSky),'palette-sky').p.toneLocalColor,component(own(pinkSky),'palette-sky').p.toneLocalColor,'palette colors come from the photo');assert.notEqual(own(blueSky).title,own(pinkSky).title,'palette names describe the photo');assert.notEqual(component(own(blueSky),'sculpt-light').p.toneLocalColor,component(own(pinkSky),'sculpt-light').p.toneLocalColor,'light color follows the photo palette');
 for(const plan of Core.generate(blueSky,{style:'signature',seed:21,presets})){const again=Core.generate(blueSky,{style:'signature',seed:plan.seed,presets})[0];assert.equal(again.title,plan.title);assert.deepEqual(again.components,plan.components);}
 const recipe=Recipes.create(Core.generate(blueSky,{style:'signature',seed:21,presets})[2]),moved=Core.adapt(recipe,pinkSky,{presets});assert.equal(moved.style,'signature');assert.equal(moved.title.split(' · ')[1],recipe.name.split(' · ')[1],'the saved look is kept on another photo');assert.ok(component(moved,'sculpt-burn')&&component(moved,'sculpt-light'));
});

test('overcast skies and estimated land receive restrained color so region edges cannot paint patches',()=>{
 const a=analyze(portrait()),zone=(over)=>({confidence:.9,coverage:.3,mean:over?.80:.62,p10:.5,p90:over?1:.8,highlightCoverage:over?.35:.02,colorfulness:over?.10:.30,warmCast:-.1,tintCast:.03,focus:{cx:.5,cy:.15,rx:.5,ry:.15},p:{adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:.5,adjustRegionY:.15,adjustRegionRX:.5,adjustRegionRY:.15,adjustRegionAngle:0,adjustRegionFeather:.25}});
 const land={...zone(false),focus:{cx:.5,cy:.7,rx:.5,ry:.3},p:{...zone(false).p,adjustRegionY:.7,adjustRegionRY:.3}};
 const with_=over=>{const b=copy(a);b.palette={version:1,sky:zone(over),land};return Core.generate(b,{style:'creative',seed:5,presets})[0];};
 const clear=component(with_(false),'palette-sky'),overcast=component(with_(true),'palette-sky');
 assert.ok(overcast.p.toneLocalColorAmount<clear.p.toneLocalColorAmount*.4,'overcast sky color amount '+overcast.p.toneLocalColorAmount+' vs '+clear.p.toneLocalColorAmount);
 assert.ok(Math.abs(overcast.p.toneLocalEV)<Math.abs(clear.p.toneLocalEV)*.5,'and less darkening of white clouds');
 for(const style of ['creative','cinematic','signature'])for(const p of Core.generate({...copy(a),palette:{version:1,sky:zone(false),land}},{style,seed:9,presets})){const l=component(p,'palette-land');if(!l)continue;assert.ok(l.p.toneLocalColorAmount<=.24,style+' land amount');assert.ok(l.p.adjustRegionFeather>=.72,style+' land edge is soft');}
});

test('a half-sunlit face in a color style is opened with fill light, not a flat exposure over hair and the lit side',()=>{
 const a=analyze(portrait()),face=a.recovery.faces[0];assert.ok(face.p90-face.p10>.3&&face.p90>.45,'fixture is a mixed sun/shade face');
 for(const style of ['natural','auto-beauty','signature']){const f=component(Core.generate(a,{style,seed:4,presets})[0],'face-0');if(!f)continue;assert.ok(f.p.toneExposure<=.12,style+' EV '+f.p.toneExposure);assert.ok((f.p.filmExp||0)<=.08,style+' film exposure');assert.ok(f.p.fill>=.3&&f.p.fill<=.65,style+' fill '+f.p.fill);}
});

test('signature layers render through the native engine: corners darken, the subject does not, source untouched',()=>{
 const root=path.join(__dirname,'../dist/darkroom'),make=()=>createCanvas(1,1),script=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1].split('/* ============ nối dây giao diện ============ */')[0];
 const c={DOMMatrix,document:{createElement:make,body:{classList:{contains:()=>false}}},CanvasRenderingContext2D:make().getContext('2d').constructor,view:{},beautyApply(){},BEAUTY:{peek:true,maps:null,faces:[],values:{},people:[],ready:{}}};c.window=c;vm.createContext(c);vm.runInContext(script+'\nthis.e={P,F,NK,LK,BODY,ROLLS};',c);
 for(const name of ['brush-core.js','tone-core.js','ray-preset-thu-nhat.js','thu-nhat-adapter.js','clarity-core.js','clarity-adapter.js','ray-film-looks.js','film-looks-adapter.js','light-core.js','region-paint-core.js','adjust-scope-core.js'])vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),c,{filename:name});
 vm.runInContext('this.e.render=render;',c);const e=c.e,defaults={...e.P,frame:'none',stamp:false};e.BODY.peek=true;
 const pass=(target,source,layer)=>{Object.assign(e.P,defaults,layer.p,{frame:'none',stamp:false});Object.assign(e.F,layer.focus);Object.assign(e.NK,layer.sun);Object.assign(e.LK,layer.leak);e.render(target,source);};
 const f=portrait(),canvas=createCanvas(f.W,f.H),ctx=canvas.getContext('2d'),img=ctx.createImageData(f.W,f.H);img.data.set(f.data);ctx.putImageData(img,0,0);const before=Buffer.from(ctx.getImageData(0,0,f.W,f.H).data);
 const a=analyze(f),plan=Core.generate(a,{style:'signature',seed:7,presets:Catalog.extend(copy(e.ROLLS))}).find(p=>/Trầm sâu/.test(p.title))||Core.generate(a,{style:'signature',seed:7,presets:Catalog.extend(copy(e.ROLLS))})[0];
 const only=plan.components.filter(c=>['sculpt-burn','sculpt-light'].includes(c.id)),layers=only.map(c=>({p:{...defaults,...copy(c.p),frame:'none',stamp:false},focus:copy(c.focus),sun:copy(c.sun),leak:copy(c.leak),enabled:true}));
 const out=Layers.renderApplied(canvas,layers,pass,make),d=out.getContext('2d').getImageData(0,0,f.W,f.H).data;
 const mean=(x0,y0,x1,y1,src)=>{let s=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*f.W+x)*4;s+=src[i]*.2126+src[i+1]*.7152+src[i+2]*.0722;n++;}return s/n;};
 assert.ok(mean(0,100,20,120,d)<mean(0,100,20,120,f.data)-6,'outer corner is burned');
 assert.ok(mean(70,70,90,100,d)>=mean(70,70,90,100,f.data)-1,'subject body is not darkened');
 assert.deepEqual(Buffer.from(ctx.getImageData(0,0,f.W,f.H).data),before,'source pixels unchanged');
});

test('a dusk silhouette is lit like a soft fill from the camera: no pasted face, falloff over the body, no overhead sun beam',()=>{
 // Cả người tối trước trời hoàng hôn sáng: mặt và thân đều gần đen.
 const W=160,H=120,data=new Uint8ClampedArray(W*H*4),fw=40,fh=30,foreground=new Uint8Array(fw*fh),skin=new Uint8Array(fw*fh);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const u=x/W,v=y/H,person=Math.abs(u-.5)<.14&&v>.28,face=Math.abs(u-.5)<.06&&v>.34&&v<.52,t=(x+y)%4<2?-2:2;let c=v<.55?[225,200,185]:[18,18,22];if(person)c=[12,11,10];if(face)c=[24,17,14];data.set([...c.map(n=>Math.max(0,n+t)),255],(y*W+x)*4);}
 for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){const u=(x+.5)/fw,v=(y+.5)/fh;foreground[y*fw+x]=Math.abs(u-.5)<.14&&v>.28?255:0;skin[y*fw+x]=Math.abs(u-.5)<.06&&v>.34&&v<.52?255:0;}
 const a=Core.analyze(data,W,H,{maps:{width:fw,height:fh,foreground,skin},faces:[[{x:.44,y:.34},{x:.56,y:.34},{x:.56,y:.52},{x:.44,y:.52}]]});
 assert.ok(a.recovery.faces[0].mean<.12&&a.recovery.zones.subject.p90<.16,'fixture is a silhouette');
 for(const p of Core.generate(a,{style:'signature',seed:5,presets})){
  const body=component(p,'subject'),face=component(p,'face-0');assert.ok(body&&face);
  assert.equal(body.p.toneLocalEnabled,true);assert.equal(body.p.toneLocalMode,'in');assert.ok(body.p.toneLocalEV>.2,'soft fill around face and shoulders: '+body.p.toneLocalEV);assert.ok(body.focus.cy>a.recovery.faces[0].focus.cy,'fill centred below the face, fading down the body');
  assert.ok(face.p.toneExposure<=(body.p.toneExposure||0)+body.p.toneLocalEV+.61,'face stays within ~0.6 EV of the lit body: '+face.p.toneExposure);
  assert.ok((body.p.sat||0)<0,'near-black film shadows are calmed instead of turning olive');
  const accent=component(p,'accent-light');assert.ok(!accent||!accent.p.nang,'no overhead sun beam on a dusk sky');
 }
 const rescue=Core.generate(a,{style:'restore-detail',seed:5,presets})[0];assert.ok(!component(rescue,'subject')?.p.toneLocalEnabled,'approved rescue styles keep their own recipe');
});

test('a deeply lifted face gets a final, removable skin-colour layer instead of turning yellow-orange; natural or lightly lifted faces are untouched',()=>{
 const build=(faceColor,personColor=[12,11,10])=>{const W=160,H=120,data=new Uint8ClampedArray(W*H*4),fw=40,fh=30,foreground=new Uint8Array(fw*fh),skin=new Uint8Array(fw*fh);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const u=x/W,v=y/H,person=Math.abs(u-.5)<.14&&v>.28,face=Math.abs(u-.5)<.06&&v>.34&&v<.52,t=(x+y)%4<2?-2:2;let c=v<.55?[225,200,185]:[18,18,22];if(person)c=personColor;if(face)c=faceColor;data.set([...c.map(n=>Math.max(0,n+t)),255],(y*W+x)*4);}
  for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){const u=(x+.5)/fw,v=(y+.5)/fh;foreground[y*fw+x]=Math.abs(u-.5)<.14&&v>.28?255:0;skin[y*fw+x]=Math.abs(u-.5)<.06&&v>.34&&v<.52?255:0;}
  return Core.analyze(data,W,H,{maps:{width:fw,height:fh,foreground,skin},faces:[[{x:.44,y:.34},{x:.56,y:.34},{x:.56,y:.52},{x:.44,y:.52}]]});};
 // Mặt phim tối ám cam vàng (sắc ~36°): sau khi nâng phải có lớp Cân màu da, đứng sau Bóng trên mặt.
 const orange=build([34,25,9]);
 for(const style of ['signature','restore-detail','natural']){const p=Core.generate(orange,{style,seed:5,presets})[0],ids=p.components.map(c=>c.id),color=component(p,'face-color-0');
  assert.ok(color,style+': skin colour layer');assert.ok(ids.indexOf('face-color-0')>ids.indexOf('face-0'));if(ids.includes('face-shadow-0'))assert.ok(ids.indexOf('face-color-0')>ids.indexOf('face-shadow-0'),'after the warm fill light');
  const hex=color.p.toneLocalColor,ch=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),amount=color.p.toneLocalColorAmount;assert.equal(color.p.toneLocalMode,'all');assert.equal(color.p.toneLocalEV,0);assert.ok(amount>0&&amount<=.6);
  assert.ok(ch[2]>ch[1],style+': blue gains relative to green to remove the yellow cast '+hex);assert.equal(color.p.adjustRegion,'in','limited to the face');
  assert.ok(!(component(p,'face-0').p.temp>0),style+': no extra warmth added for a dark face');}
 // Mặt hồng tự nhiên chỉ nâng nhẹ: không thêm lớp.
 const natural=Core.analyze(...(()=>{const W=96,H=72,d=new Uint8ClampedArray(W*H*4),fw=24,fh=18,fg=new Uint8Array(fw*fh),sk=new Uint8Array(fw*fh);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const u=x/W,v=y/H,p=Math.abs(u-.5)<.15&&v>.2,f=Math.abs(u-.5)<.07&&v>.25&&v<.5;d.set([...(f?[150,105,95]:p?[60,60,70]:[170,175,185]),255],(y*W+x)*4);}for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){const u=(x+.5)/fw,v=(y+.5)/fh;fg[y*fw+x]=Math.abs(u-.5)<.15&&v>.2?255:0;sk[y*fw+x]=Math.abs(u-.5)<.07&&v>.25&&v<.5?255:0;}return[d,W,H,{maps:{width:fw,height:fh,foreground:fg,skin:sk},faces:[[{x:.43,y:.25},{x:.57,y:.25},{x:.57,y:.5},{x:.43,y:.5}]]}];})());
 for(const style of ['signature','natural'])assert.equal(component(Core.generate(natural,{style,seed:5,presets})[0],'face-color-0'),undefined,style+': natural face keeps its colour');
});
