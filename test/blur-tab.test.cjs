/* v216 · Blur là một nút riêng (thanh công cụ + trang chủ) ở cả hai bản; "Độ mờ nền" cũ bỏ hẳn, "Mờ chuyển động" nằm trong Blur. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8'),Core=require('../dist/darkroom/lens-blur-core.js');

test('Blur has its own tab, works on videos too, and leaves the chip row of Điều chỉnh',()=>{
 const bridge=read('dist/darkroom/app-bridge.js'),controls=read('dist/darkroom/photo-controls.js'),blur=read('dist/darkroom/lens-blur.js'),html=read('dist/darkroom/index.html');
 assert.match(bridge,/toolLabels=\{film:'Bộ lọc',blur:'Blur',adjust:/);assert.match(bridge,/icons\.blur=/);
 assert.match(bridge,/\['blur','sun','background','remove','people','text'\]\.includes\(tool\)\?true/,'only the Blur group shows in the Blur tab');
 assert.match(html,/id="blurGroup" data-tool-only="blur"/);assert.match(controls,/if\(e\.group\?\.dataset\.toolOnly\)continue;/,'a tool with its own tab has no chip');
 assert.match(blur,/dataset\.editorTool==='blur'\?s:null/,'the guide on the photo follows the tab');assert.match(blur,/dataset\.editorTool==='blur'&&!filming\(\)/,'the search starts when the tab opens');
 assert.doesNotMatch(blur,/adjustName==='Blur'/);
 const video=read('dist/darkroom/video-editor.js');assert.match(video,/TOOLS=\['film','blur','adjust','sun'\]/);assert.equal(video.split('!TOOLS.includes(').length,3,'the tab row and showTools use the same list');
 assert.match(read('dist/darkroom/session.js'),/names=\{film:'Màu phim',blur:'Blur',/,'a kept layer is called Blur');
});

test('home page: a Blur card in both colour sets, and the tool copy that goes with it',()=>{
 const html=read('dist/index.html'),js=read('dist/studio.js'),card=html.match(/<button class="tool-card blur-tool"[^>]*>/)[0];
 assert.match(card,/data-open-tool="blur"/);assert.doesNotMatch(card,/data-ray-set/,'shown in both apps');assert.match(html,/<symbol id="s-blur"/);
 assert.ok(html.indexOf('blur-tool')<html.indexOf('id="openBeauty"'),'in the first row on a phone');assert.match(js,/blur:\['Blur\.'/);
 const tools=[...html.matchAll(/<button class="tool-card([^"]*)"[^>]*data-open-tool="(\w+)"/g)].map(m=>[m[2],m[1]]);
 for(const [drop,rest]of [['body',['film','blur','adjust','sun','beauty','hair']],['hair',['film','blur','adjust','sun','beauty','body']]]){const shown=tools.filter(t=>!t[1].includes(drop+'-tool')).map(t=>t[0]);assert.deepEqual(shown,[...rest,'background','remove','people','text'],'same order as the editor tabs without '+drop);}
});

test('the old sliders are gone from view; a work saved with them can still turn them down',()=>{
 const page=read('source/editor/index.template.html'),blur=read('dist/darkroom/lens-blur.js');
 for(const [key,old]of [['bgBlur','bgBlur'],['motion','motion'],['motionAngle','motion']])assert.match(page,new RegExp('<div class="row" data-old-blur="'+old+'" hidden>\\s*<div class="t"><span>[^<]+</span><em data-v="'+key+'">'),key);
 assert.match(blur,/\[data-old-blur\]'\)\)el\.hidden=!\(Number\(P\[el\.dataset\.oldBlur\]\)>\.001\)/);
 assert.match(page,/<p class="lbl">Vòng ánh sáng<\/p>/);assert.doesNotMatch(page,/<p class="lbl">Vùng nét<\/p>/);
 const controls=read('dist/darkroom/photo-controls.js');assert.match(controls,/\['Màu','Chất phim','Blur'\]\.includes\(name\)\?'Cơ bản':name==='Vùng nét'\?'Vòng ánh sáng':name/,'sections remembered by earlier versions still open');
 assert.match(controls,/if\(name==='Blur'\)\{window\.BuongToiApp\.showTools\('blur'\);return;\}/);
 for(const f of ['photo-controls','tone-controls'])assert.doesNotMatch(read('dist/darkroom/'+f+'.js').replace("name==='Vùng nét'?'Vòng ánh sáng'",''),/'Vùng nét'/,f);
});

test('Chuyển động: one button, sharp round the person or inside a round spot',()=>{
 const blur=read('dist/darkroom/lens-blur.js');assert.match(blur,/\['motion','Chuyển động',/);assert.doesNotMatch(blur,/\['sweep','[^']*','<circle/,'no second button');
 assert.match(blur,/KEEP_SHARP=\[\['motion','Giữ nét người'\],\['sweep','Giữ nét trong vòng'\]\]/);
 assert.equal(Core.STYLES[3],'motion','works saved before keep their style');assert.equal(Core.STYLES[5],'sweep');
 assert.equal(Core.needsPerson({rayBlurStyle:5}),false);assert.deepEqual(Core.radii({style:'sweep',size:.4,soft:.5}),Core.radii({style:'circle',size:.4,soft:.5}));
 // Upright stripes: a sideways streak wipes them out, an upright one keeps them; inside the spot nothing moves.
 const W=240,H=160,data=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=(x>>2)%2?210:60,i=(y*W+x)*4;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;}
 const image={width:W,height:H,data},base=Core.base(image,null,null),draw=angle=>{const out={width:W,height:H,data:data.slice()},p={...Core.defaults,rayBlur:.7,rayBlurStyle:5,rayBlurX:.5,rayBlurY:.5,rayBlurSize:.2,rayBlurAngle:angle};Core.render(out,Core.field(base,p));return out.data;};
 const spread=(d,x0,x1)=>{let lo=255,hi=0;for(let y=70;y<90;y++)for(let x=x0;x<x1;x++){const v=d[(y*W+x)*4];lo=Math.min(lo,v);hi=Math.max(hi,v);}return hi-lo;},side=draw(0),up=draw(90);
 assert.equal(spread(side,114,126),150,'the spot is untouched');assert.ok(spread(side,10,40)<30,'streaked sideways '+spread(side,10,40));assert.ok(spread(up,10,40)>110,'streaked along the stripes '+spread(up,10,40));
 const gl=read('dist/darkroom/lens-blur-gl.js');assert.match(gl,/style==1\|\|style==5/);assert.match(gl,/style==3\|\|style==5/);assert.match(gl,/Core\.streaks\(s\)/);
});
