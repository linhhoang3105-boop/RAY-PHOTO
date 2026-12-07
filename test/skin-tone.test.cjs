/* v163 "Màu da dưới ánh sáng": lit skin shows skin colour, not the shadow's washed-out grey-mauve pasted on the face. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const project=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(project,f),'utf8');
const Core=require('../dist/darkroom/skin-tone-core.js');
const lin=v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;};
const lab=([r,g,b])=>{const [L,a,bb]=Core.toLab(lin(r),lin(g),lin(b));return{L,C:Math.hypot(a,bb),h:Math.atan2(bb,a)*180/Math.PI};};
function image(colours){const W=colours.length,data=new Uint8ClampedArray(W*4);colours.forEach((c,i)=>data.set([...c,255],i*4));return{width:W,height:1,data};}
const px=(im,i)=>[...im.data.slice(i*4,i*4+3)];

test('amount 0 and an absent weight change nothing',()=>{
 const im=image([[150,138,145],[90,110,60]]),before=Buffer.from(im.data);
 assert.equal(Core.apply(im,{amount:0}),0);assert.deepEqual(Buffer.from(im.data),before);
 assert.equal(Core.apply(im,{amount:1,weight:()=>0}),0);assert.deepEqual(Buffer.from(im.data),before);
});

test('a lifted grey-mauve face becomes peach skin at the same OKLab lightness',()=>{
 // Measured on the user's flash rescue: lifted dark faces sit at C ≈ .01–.02, hue −30…40°.
 const greys=[[150,138,145],[172,160,168],[120,112,118],[190,178,180]],im=image(greys);Core.apply(im,{amount:1});
 greys.forEach((g,i)=>{const a=lab(g),b=lab(px(im,i));
  assert.ok(Math.abs(a.L-b.L)<.006,`lightness kept ${a.L} → ${b.L}`);
  assert.ok(b.C/b.L>.065&&b.C/b.L<.13,`skin chroma ${b.C/b.L}`);
  assert.ok(b.h>30&&b.h<60,`skin hue ${b.h}`);
 });
});

test('a weak blue cast from a grade on lit skin is replaced; real colours keep theirs',()=>{
 const im=image([[150,155,170],[200,70,80],[70,140,60],[40,70,160],[245,245,245],[28,22,20],[205,150,125]]),before=[0,1,2,3,4,5,6].map(i=>lab(px(im,i)));Core.apply(im,{amount:1});
 const after=[0,1,2,3,4,5,6].map(i=>lab(px(im,i)));
 assert.ok(after[0].h>30&&after[0].h<60,'blue cast on skin becomes skin');
 assert.deepEqual(px(im,1),[200,70,80],'red lips keep their own colour');
 assert.deepEqual(px(im,2),[70,140,60],'green grass is never skin');
 assert.deepEqual(px(im,3),[40,70,160],'a blue shirt is not skin');
 assert.deepEqual(px(im,4),[245,245,245],'white stays white');
 assert.deepEqual(px(im,5),[28,22,20],'dark hair and eyes keep their colour');
 assert.ok(Math.abs(after[6].h-before[6].h)<4&&Math.abs(after[6].C-before[6].C)<.01,'skin that already has its colour is (almost) untouched');
});

test('the region adapter reads only the layer box and leaves amount 0 recipes untouched',()=>{
 let reads=0,writes=0;const c={RaySkinToneCore:Core,document:{},P:{raySkinTone:0},bodyWarp(){return 'ok';}};c.globalThis=c;
 vm.createContext(c);vm.runInContext(read('dist/darkroom/skin-tone.js'),c);
 const ctx={getImageData(x,y,w,h){reads++;return{width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(150)};},putImageData(){writes++;}};
 assert.equal(c.bodyWarp(ctx,100,80),'ok');assert.equal(reads,0);
 c.P.raySkinTone=1;c.bodyWarp(ctx,100,80);assert.equal(reads,1);assert.equal(writes,1);
 assert.equal(JSON.stringify(c.RaySkinTone.box({adjustRegion:'in',adjustRegionX:.5,adjustRegionY:.5,adjustRegionRX:.1,adjustRegionRY:.1,adjustRegionFeather:0},100,100)),'[30,30,70,70]');
 assert.equal(JSON.stringify(c.RaySkinTone.box({adjustRegion:'all'},100,80)),'[0,0,100,80]');
});

test('light recovery: absent skinTone validates as before; only the light stage may carry it',()=>{
 const Engine=require('../dist/darkroom/light-recovery-core.js'),base={version:2,stage:'light',field:{cx:.5,cy:.5,rx:.3,ry:.3,angle:0,softness:.7},people:[],sceneEV:0,flashEV:0,maxEV:4,mode:'natural',warmth:0,brightnessEV:0};
 assert.equal(Object.hasOwn(Engine.validate(base),'skinTone'),false);
 assert.equal(Engine.validate({...base,skinTone:1}).skinTone,1);
 assert.throws(()=>Engine.validate({...base,skinTone:.5}));
 assert.match(read('dist/darkroom/ai-light-recovery.js'),/stage:'light',material:'region',skinTone:1,/);
});

test('wiring: keys, ranges, labels, defaults, scripts, cache and the composer face layer',()=>{
 const Layers=require('../dist/darkroom/effect-layers.js'),Strength=require('../dist/darkroom/filter-strength-core.js');
 assert.ok(Layers.keys.includes('raySkinTone')&&Strength.keys.includes('raySkinTone'));
 assert.match(read('dist/darkroom/adjust-scope-core.js'),/'raySkinTone'/);
 for(const file of ['dist/darkroom/ai-composer-recipes.js','dist/darkroom/preset-rules.mjs','dist/darkroom/ai-composer-core.js'])assert.match(read(file),/raySkinTone:\[0,1\]/);
 for(const file of ['dist/darkroom/recipe-description.mjs','dist/darkroom/layer-parameters.mjs','dist/darkroom/ai-composer-ui.js'])assert.match(read(file),/Màu da dưới ánh sáng/);
 for(const file of ['dist/darkroom/session.js','dist/darkroom/effect-layers.js'])assert.match(read(file),/window\.RaySkinTone\?\.defaults/);assert.match(read('dist/darkroom/skin-tone.js'),/defaults:\{raySkinTone:0\}/);
 const html=read('dist/darkroom/index.html');assert.match(html,/<script src="skin-tone-core\.js"><\/script>\s*<script src="light-recovery-core\.js"><\/script>/);assert.match(html,/<script src="rim-light\.js"><\/script>\s*<script src="skin-tone\.js"><\/script>/);
 assert.match(read('dist/sw.js'),/FILES\.push\('darkroom\/skin-tone-core\.js','darkroom\/skin-tone\.js'\)/);
 assert.match(read('dist/darkroom/ai-composer-core.js'),/'face-skin-'\+index,'Màu da dưới ánh sáng '/);
 const map=JSON.parse(read('source/module-map.json'));for(const file of ['dist/darkroom/skin-tone-core.js','dist/darkroom/skin-tone.js'])assert.ok(map.browserDeclarationOrder.some(m=>m.path===file),file);
});
