'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const Core=require('../source/exposure-guard/core.js'),root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const photo=(w,h,f)=>{const data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=f(x,y),i=(y*w+x)*4;data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=255;}return{width:w,height:h,data};};
const copy=p=>({...p,data:p.data.slice()}),W=320,H=240;
const disc=(x,y,cx,cy,r)=>Math.hypot(x-cx,y-cy)<r;
// a lit face on dark green, a white shirt under it, a sky ramp on the right
const scene=()=>photo(W,H,(x,y)=>disc(x,y,110,80,55)?[238-((x-80)**2+(y-60)**2)/90,196-((x-80)**2+(y-60)**2)/110,170-((x-80)**2+(y-60)**2)/125]:x<200&&y>150?[236+4*Math.sin(x/3),233+4*Math.sin(x/3),229+4*Math.sin(x/3)]:x>=200?[190+y/5,205+y/6,215+y/7]:[40,70,45]);
const skinMaps=()=>{const w=160,h=120,skin=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(disc(x*2+1,y*2+1,110,80,55))skin[y*w+x]=255;return{width:w,height:h,skin,hair:new Uint8Array(w*h)};};
const mask=(n,on)=>{const m=new Uint8Array(n);for(let i=0;i<n;i++)m[i]=on(i)?1:0;return m;};

test('burnt means every channel at 250 or more, partly burnt one or two; only what the edit burnt counts',()=>{
 assert.deepEqual([...Core.levels(new Uint8ClampedArray([250,250,250,255, 255,249,249,255, 250,251,100,255, 249,249,249,255]))],[3,1,2,0]);
 assert.deepEqual([...Core.fresh([0,0,0,3,3,1,2],[3,1,0,3,0,2,3])],[2,1,0,0,0,0,2],'already burnt before the edit is not the user\'s doing');
 assert.deepEqual([...Core.fresh([0,0,0],[1,1,2],[1,0,1])],[0,1,1],'the red channel a warm film filter lifts by itself is film colour, a hand slider is not');
});
test('the three limits, each face on its own, and no face leaves only the third',()=>{
 assert.deepEqual(Core.LIMITS,{faceFull:1,facePart:15,frameFull:3});
 const n=10000,marks=new Uint8Array(n),a={mask:mask(n,i=>i<1000),area:1000},b={mask:mask(n,i=>i>=1000&&i<1400),area:400};
 for(let i=1000;i<1006;i++)marks[i]=2; // 6 points: 0.4% of both faces together, 1.5% of the small one
 const r=Core.report({marks,faces:[a,b]});assert.equal(r.faces[0].full,0);assert.equal(r.faceFull,1.5);assert.equal(Core.verdict(r),'face');
 assert.equal(Core.verdict(Core.report({marks,faces:[]})),null);
 const part=k=>{const m=new Uint8Array(n);for(let i=0;i<k;i++)m[i]=1;return Core.verdict(Core.report({marks:m,faces:[a]}));};assert.equal(part(150),null);assert.equal(part(151),'face');
 const all=k=>{const m=new Uint8Array(n);for(let i=n-k;i<n;i++)m[i]=2;return m;};assert.equal(Core.verdict(Core.report({marks:all(300)})),null);assert.equal(Core.verdict(Core.report({marks:all(301)})),'frame');
 assert.equal(Core.verdict(Core.report({marks:all(3000),skip:mask(n,i=>i>=7000)})),null,'lamps, the sun and glints are left out');
 assert.equal(Core.verdict(Core.report({marks:all(3000),baseline:Uint8Array.from({length:n},()=>3)})),null,'a filter that is meant to be bright whitens on purpose');
});
test('"keep it" is remembered until it is clearly worse',()=>{
 const r=(faceFull,facePart,frameFull)=>({faceFull,facePart,frameFull});
 assert.equal(Core.worse(r(2,0,0),null),true);assert.equal(Core.worse(r(2.4,0,0),r(2,0,0)),false);assert.equal(Core.worse(r(3.3,0,0),r(2,0,0)),true);assert.equal(Core.worse(r(2,0,4),r(2,0,0)),false);assert.equal(Core.worse(r(2,0,5),r(2,0,0)),true,'another part of the photo has become burnt');
});
test('softening only ever darkens, keeps the order of tones and leaves the dark half alone',()=>{
 for(const top of [.95,.7,.45])for(let last=-1,i=0;i<=255;i++){const v=i/255,out=Core.curve(v,top);assert.ok(out<=v+1e-9&&out>=last-1e-9&&out<=top+1e-9,`${top} ${i}`);last=out;}
 const p=scene(),map=Core.map({...p,maps:skinMaps()}),out=copy(p);assert.equal(Core.soften(copy(p),map,{top:1}),false);assert.equal(Core.soften(out,map,{top:.7}),true);
 let up=0,shade=0;for(let i=0;i<p.data.length;i++){if(i%4===3){assert.equal(out.data[i],p.data[i]);continue;}up=Math.max(up,out.data[i]-p.data[i]);if(p.data[i-i%4]<90&&p.data[i-i%4+1]<90)shade=Math.max(shade,Math.abs(out.data[i]-p.data[i]));}
 assert.ok(up<=1,'brighter by '+up);assert.equal(shade,0);
});
test('skin keeps its colour instead of turning grey, and the shirt keeps its folds',()=>{
 const p=scene(),out=copy(p);Core.soften(out,Core.map({...p,maps:skinMaps()}),{top:.7});let worst=0,n=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(!disc(x,y,110,80,48))continue;const i=(y*W+x)*4;if(p.data[i]<150)continue;n++;for(const k of [1,2])worst=Math.max(worst,Math.abs(p.data[i+k]/p.data[i]-out.data[i+k]/out.data[i]));}
 assert.ok(n>2000&&worst<.03,'ratio moved '+worst);
 const swing=d=>{let lo=255,hi=0;for(let x=60;x<140;x++){let s=0;for(let y=190;y<200;y++)s+=d[(y*W+x)*4];lo=Math.min(lo,s/10);hi=Math.max(hi,s/10);}return hi-lo;};assert.ok(swing(out.data)>.6*swing(p.data),swing(out.data)+' of '+swing(p.data));
 // face, shirt and sky come down together: a face next to white cloth never ends up a dark patch
 const drop=(x,y)=>out.data[(y*W+x)*4]/p.data[(y*W+x)*4];assert.ok(Math.abs(drop(85,65)-drop(100,200))<.12,drop(85,65)+' vs '+drop(100,200));
});
test('a big photo done in strips is the same photo, and light sources stay lit',()=>{
 const p=scene(),lamps=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(disc(x,y,260,60,24))lamps[y*W+x]=1;const map=Core.map({...p,maps:skinMaps(),lamps}),whole=copy(p),out=new Uint8ClampedArray(p.data.length);Core.soften(whole,map,{top:.6});
 for(let y=0;y<H;y+=50){const h=Math.min(50,H-y),s={width:W,height:h,data:p.data.slice(y*W*4,(y+h)*W*4)};Core.soften(s,map,{top:.6,frameWidth:W,frameHeight:H,y0:y});out.set(s.data,y*W*4);}assert.deepEqual(out,whole.data);
 const i=(60*W+260)*4,j=(200*W+300)*4;assert.deepEqual([...whole.data.slice(i,i+3)],[...p.data.slice(i,i+3)]);assert.ok(whole.data[j]<p.data[j]-15);
});
test('the last resort lowers only the settings that burn, 5% at a time and never past 20%, and never rewrites them',()=>{
 assert.deepEqual(Core.TRIMS,[.05,.1,.15,.2]);const p={toneExposure:1,contrast:.5,glow:.4,toneHighlights:-.3,temp:.3,grain:.4,sat:.2},before=JSON.stringify(p),e=Core.eased(p,.2);
 assert.equal(JSON.stringify(p),before);assert.deepEqual(e,{...p,toneExposure:.8,contrast:.4,glow:.4*.8});assert.equal(Core.eased(p,0),p);
 for(const k of Core.TRIMMED)assert.ok(Core.LIFTS.includes(k),k);for(const k of ['temp','tint','sat','grain','toneShadows','toneBlacks'])assert.ok(!Core.TRIMMED.includes(k),k);
});
test('measuring looks at the filter alone, without sun effects, grain or frame',()=>{
 assert.deepEqual(Core.filterOnly({toneExposure:1.2,contrast:.1,temp:.3},{toneExposure:.2,contrast:.4}),{toneExposure:.2,contrast:.1,temp:.3});
 assert.equal(Core.sunny({nang:0,rayTia:.4}),true);assert.equal(Core.sunny({nang:0}),false);assert.equal(Core.sunless({rayTia:.4,temp:.1}).rayTia,0);const q=Core.plain({grain:.5,frame:'phim',stamp:true,temp:.1});assert.deepEqual([q.grain,q.frame,q.stamp,q.temp],[0,'none',false,.1]);
});
test('red for burnt, orange for partly burnt, nothing elsewhere',()=>{
 const d=Core.paint(Uint8Array.from([2,1,0]));assert.ok(d[0]>200&&d[1]<90&&d[3]>0);assert.ok(d[4]>200&&d[5]>110&&d[7]>0);assert.equal(d[11],0);
});
test('the app files are built from source, load in order and are offline',()=>{
 execFileSync('node',[path.join(root,'scripts/build-exposure-guard.mjs'),'--check'],{cwd:root});
 for(const file of ['source/editor/index.template.html','dist/darkroom/index.html']){const html=read(file),at=s=>{const i=html.indexOf(s);assert.ok(i>0,file+' '+s);return i;};assert.ok(at('effect-layers.js')<at('exposure-guard-core.js')&&at('exposure-guard-core.js')<at('exposure-guard.js'));at('exposure-guard.css');}
 const sw=read('dist/sw.js');for(const f of ['exposure-guard-core.js','exposure-guard.js','exposure-guard.css'])assert.ok(sw.includes('darkroom/'+f),f);
 const presets=fs.readdirSync(path.join(root,'dist/darkroom')).filter(f=>/\.(js|mjs|html)$/.test(f)&&!f.startsWith('exposure-guard')).map(f=>read('dist/darkroom/'+f)).join('\n');for(const id of Core.BRIGHT)assert.match(presets,new RegExp(`['"]?id['"]?:\\s*['"]${id}['"]`),id);
});
test('the words are the ones asked for, with no jargon, and the switch is in the menu',()=>{
 const js=read('source/exposure-guard/guard.js');for(const s of ['Vùng mặt đang hơi quá sáng, dễ mất chi tiết. Để Ray chỉnh nhẹ giúp bạn nhé? Màu vẫn giữ nguyên.','Một phần ảnh đang hơi quá sáng, dễ mất chi tiết. Để Ray chỉnh nhẹ giúp bạn nhé? Màu vẫn giữ nguyên.','Tự chỉnh','Giữ nguyên','Xem chỗ cháy','Đã chỉnh nhẹ vùng sáng','Hoàn tác','Lưu thành công thức của tôi'])assert.ok(js.includes(s),s);
 assert.match(read('dist/editor-mobile.js'),/Nhắc khi chỉnh ảnh quá sáng/);assert.match(read('dist/editor-mobile.js'),/ray-exposure-warning/);assert.match(js,/ray-exposure-warning/);
});
test('a recipe keeps the look and the wish to be guarded, never the numbers fitted to one photo; old recipes still open',async()=>{
 const rules=await import('../dist/darkroom/preset-rules.mjs'),base={focus:{x:.5,y:.45,r:.24},sun:{x:.2,y:.2,a:0},leak:{x:0,y:0,a:0}},guard={id:'g',title:'Chống cháy sáng',enabled:true,p:{rayGuard:1},...base};
 const shot={p:{temp:.2,toneExposure:.9,rayBasePreset:'goc'},...base,layers:[{id:'a',title:'Màu',enabled:true,p:{temp:.1,rayBasePreset:'goc'},...base},guard]};
 assert.equal(rules.guarded(shot),true);assert.equal(rules.guarded({...shot,layers:[]}),false);assert.equal(rules.guarded({...shot,layers:[{...guard,enabled:false}]}),false);
});
test('"auto-fix" is never dropped when a measurement is running, and no name is declared twice',()=>{
 const js=read('source/exposure-guard/guard.js');assert.match(js,/async function check\([^)]*\)\{\s*while\(fixing\)await fixing;/);assert.match(js,/async function runFix\(\)\{\s*while\(working\)await working;/);
 const names=[...js.matchAll(/^ (?:async )?function (\w+)/gm)].map(m=>m[1]);assert.equal(new Set(names).size,names.length);
});

// ---- v237
test('v237: under a film colour the white no longer reaches 250; what the hand burnt is found below the film',()=>{
 const keys=['toneExposure','rgAtmos','splitWarm','grain','rayTia','toneLocalEV'];
 assert.equal(Core.tinted({toneExposure:40,grain:20,rayTia:5,toneLocalEV:1},keys),false,'light, texture and sun are no film colour');assert.equal(Core.tinted({splitWarm:.3},keys),true);assert.equal(Core.tinted({splitWarm:0},keys),false);
 const bare={rayBasePreset:'x',splitWarm:0,toneExposure:0,contrast:0,glow:0,rgAtmos:'tron',toneLocalEV:0},hand=Core.handOnly({...bare,splitWarm:.4,toneExposure:60,contrast:10,glow:.2,toneLocalEV:1.5},{contrast:25,glow:.3,toneExposure:15},bare);
 assert.equal(hand.splitWarm,0);assert.equal(hand.toneExposure,45,'only what the person added to the filter');assert.equal(hand.contrast,-15,'a slider pulled back counts too');assert.equal(hand.glow,0,'less glow than the filter is not negative glow');assert.equal(hand.toneLocalEV,1.5);assert.equal(hand.rgAtmos,'off');assert.equal(hand.rayBasePreset,'goc');
 // pixels: turned yellow by the film (238), dark after the film, near white already in the photo, not burnt underneath
 const data=new Uint8ClampedArray([238,226,190,255, 200,190,170,255, 240,238,236,255, 240,230,200,255]),before=new Uint8ClampedArray([180,170,150,255, 180,170,150,255, 240,236,231,255, 180,170,150,255]);
 assert.deepEqual([...Core.pale(before)],[0,0,1,0]);assert.deepEqual([...Core.buried(new Uint8Array(4),[3,3,3,1],Core.pale(before),data)],[2,0,0,0]);
});
test('v237: a face burnt by its own lamp is eased by that lamp alone',()=>{
 const p={rescueFace:.8,toneExposure:20,rayRecovery:{flash:.6,person:1},rayRecoveryAmount:1};assert.equal(Core.lit(p),true);assert.equal(Core.lit({rescueFace:0}),false);assert.equal(Core.lit({rayRecovery:{flash:.6},rayRecoveryAmount:0}),false);
 const d=Core.dimmed(p,.5);assert.deepEqual(d,{rescueFace:.4,toneExposure:20,rayRecovery:{flash:.3,person:1},rayRecoveryAmount:1});assert.equal(p.rayRecovery.flash,.6,'the saved step itself is not edited');assert.equal(Core.dimmed(p,0),p);const plain={toneExposure:20};assert.equal(Core.dimmed(plain,.5),plain);
 assert.equal(Core.faceOk({faceFull:.2,facePart:4,frameFull:9}),true,'the frame has its own cure');assert.equal(Core.faceOk({faceFull:.3,facePart:0}),false);assert.ok(Core.faceLoad({faceFull:4,facePart:30})>Core.faceLoad({faceFull:2,facePart:30}));
});
test('v237: a draft saved with the older guard is measured the older way; the bar also shows inside AI Cứu sáng',()=>{
 const js=read('source/exposure-guard/guard.js');assert.match(js,/const RULE=2,rule=\(\)=>/);assert.match(js,/Number\(l\.p\.rayGuard\)\|\|1/);assert.match(js,/if\(by>=2&&!Core\.faceOk\(first\.report\)/);assert.match(js,/if\(by>=2&&list\.some\(l=>Core\.tinted/);
 assert.match(read('dist/darkroom/ai-composer-ui.js'),/flash/);assert.match(read('source/exposure-guard/guard.css'),/ray-composer-open/);
});
