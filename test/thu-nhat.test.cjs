const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const {createCanvas,DOMMatrix}=require('@napi-rs/canvas');
const preset=require('../dist/darkroom/ray-preset-thu-nhat.js'),adapter=require('../dist/darkroom/thu-nhat-adapter.js'),Scope=require('../dist/darkroom/adjust-scope-core.js'),Layers=require('../dist/darkroom/effect-layers.js'),Catalog=require('../dist/darkroom/preset-catalog.js');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist/darkroom',n),'utf8'),make=()=>createCanvas(1,1),pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
function harness(integrated){
 const script=read('index.html').match(/<script>([\s\S]*?)<\/script>/)[1].split('/* ============ nối dây giao diện ============ */')[0];
 const h={DOMMatrix,document:{createElement:make,body:{classList:{contains:()=>false}}},view:{},beautyApply(){},BEAUTY:{peek:false,values:{},people:[],ready:{},maps:null,faces:[]}};h.window=h;vm.createContext(h);vm.runInContext(script,h);vm.runInContext(read('tone-core.js'),h);
 if(integrated)for(const n of ['ray-preset-thu-nhat.js','thu-nhat-adapter.js','clarity-core.js','clarity-adapter.js','ray-film-looks.js','film-looks-adapter.js'])vm.runInContext(read(n),h);
 vm.runInContext('this.e={P,render};',h);const defaults={...h.e.P,stamp:false,frame:'none'};
 return{draw(src,p={}){Object.assign(h.e.P,defaults,p);const out=make();Scope.renderScoped(out,src,h.e.P,h.e.render,make);return out;}};
}
function scene(){const c=createCanvas(160,120),ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,160,120);g.addColorStop(0,'#345a38');g.addColorStop(.4,'#d0a58a');g.addColorStop(1,'#99c1df');ctx.fillStyle=g;ctx.fillRect(0,0,160,120);return c;}
test('every existing preset retains identical full-resolution pixels and relative order',()=>{
 const old=harness(false),next=harness(true),src=scene(),html=read('index.html'),rolls=vm.runInNewContext('('+html.match(/const ROLLS = (\[[\s\S]*?\n\]);/)[1]+')'),existing=Catalog.extend(rolls).filter(r=>r.id!=='thunhat'&&r.id!=='nangpho');
 for(const r of existing)assert.deepEqual(pixels(next.draw(src,r.p)),pixels(old.draw(src,r.p)),r.id);
 // Frozen v114 order also works in a source ZIP without a .git directory.
 assert.deepEqual(existing.map(r=>r.id),require('./fixtures/preset-order-v114.json').order);
});
test('Thu Nhật uses the supplied algorithm, preserves dimensions and resets to exact original',()=>{
 const h=harness(true),legacy=harness(false),src=scene(),graded=scene();adapter.apply(graded.getContext('2d'),160,120,1);
 assert.deepEqual(pixels(h.draw(src,{rayThuNhat:1})),pixels(legacy.draw(graded)));assert.notDeepEqual(pixels(h.draw(src,{rayThuNhat:1})),pixels(h.draw(src)));
 assert.deepEqual([h.draw(src,{rayThuNhat:1}).width,h.draw(src,{rayThuNhat:1}).height],[160,120]);assert.deepEqual(pixels(h.draw(src,{rayThuNhat:0})),pixels(legacy.draw(src)));
 const a={width:2,height:1,data:new Uint8ClampedArray([45,90,140,73,10,90,45,0])},b=structuredClone(a);preset.apply(a);preset.apply(b);assert.deepEqual(a.data,b.data);assert.equal(a.data[3],73);assert.equal(a.data[7],0);
});
test('custom grade is confined to inside/outside masks and never touches frame pixels',()=>{
 const h=harness(true),src=scene(),region={adjustRegionShape:'rect',adjustRegionFeather:0,adjustRegionRX:.2,adjustRegionRY:.2},base=pixels(h.draw(src)),full=pixels(h.draw(src,{rayThuNhat:1}));
 for(const side of ['in','out']){const p={...Scope.defaults,...region,rayThuNhat:1,adjustRegion:side},actual=pixels(h.draw(src,p)),weight=Scope.weight(p,160,120);for(let y=0;y<120;y++)for(let x=0;x<160;x++){const i=(y*160+x)*4;assert.deepEqual(actual.subarray(i,i+4),(weight(x,y)?full:base).subarray(i,i+4));}}
 const a=h.draw(src,{frame:'polaroid'}),b=h.draw(src,{frame:'polaroid',rayThuNhat:1}),pa=pixels(a),pb=pixels(b),bw=Math.round(160*.055);assert.deepEqual([a.width,a.height],[b.width,b.height]);for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++)if(x<bw||x>=bw+160||y<bw||y>=bw+120){const i=(y*a.width+x)*4;assert.deepEqual(pa.subarray(i,i+4),pb.subarray(i,i+4));}
});
test('apply, layer value editing, portable recipes and descriptions retain custom strength',async()=>{
 const Rules=await import('../dist/darkroom/preset-rules.mjs'),Details=await import('../dist/darkroom/layer-parameters.mjs'),p={rayThuNhat:1,rayBasePreset:'thunhat',...Scope.defaults,adjustRegion:'out'};
 assert.equal(Layers.active(p),true);assert.equal(Layers.cleared(p).rayThuNhat,0);assert.equal(Layers.active(Layers.cleared(p)),false);
 const edited=Layers.withValues([{id:'thu',p}],'thu',{rayThuNhat:.65});assert.equal(edited[0].p.rayThuNhat,.65);
 const recipe=Rules.capture({p:edited[0].p,layers:[]},'Thu đã chỉnh'),restored=Rules.validate(JSON.parse(JSON.stringify(recipe)));assert.equal(restored.layers[0].rayThuNhat,.65);assert.equal(restored.layers[0].adjustRegion,'out');assert.throws(()=>Rules.validate({...recipe,layers:[{rayThuNhat:2}]}));
 assert.equal(Details.describeLayer({p}).rows.find(r=>r.key==='rayThuNhat').formatted,'+100');
});
// v104 starting source, commit 2824452: film rendering remains protected.
// v152 intentionally changes hair ownership only; its behavior has separate
// overlap/dye regressions. Normalize that reviewed delta before this guard.
test('inline film engine stays byte-for-byte intact outside the reviewed hair ownership change',()=>{
 const html=read('index.html');let inline=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const start=inline.indexOf('function beautyRefineHairOwners('),end=inline.indexOf('function beautyExtendHairOwners(');
 assert.ok(start>=0&&end>start,'the reviewed ownership helper is present');
 inline=inline.slice(0,start)+inline.slice(end);
 const assignment='if(!beautyRefineHairOwners(m,hairOwners,people))beautyExtendHairOwners(m,hairOwners);';
 assert.equal(inline.split(assignment).length,2,'only the reviewed ownership call changed');
 inline=inline.replace(assignment,'beautyExtendHairOwners(m,hairOwners);');
 // v190 (đã duyệt): bản Gọn màu tắt Chỉnh dáng bằng một accessor BODY.peek; ngoài khối này lõi giữ nguyên từng byte.
 const peekBlock=/\/\/ v190 · bản Gọn màu[^\n]*\n\/\/[^\n]*\n\/\/[^\n]*\n\{let peek=false;Object\.defineProperty\(BODY,"peek",\{enumerable:true,get\(\)\{return peek\|\|globalThis\.RAY_FILTER_SET==="curated";\},set\(v\)\{peek=!!v;\}\}\);\}\n/g;
 assert.equal((inline.match(peekBlock)||[]).length,1,'only the reviewed Gọn màu peek accessor was added');
 inline=inline.replace(peekBlock,'');
 // v204 (đã duyệt): bản Gọn màu thêm một bước Chất phim (film-texture.js) ngay sau hạt phim in; chỉ chạy khi P.filmTex > 0.
 const texBlock='\n\n  // 4\'\'. v204 chất phim (bản Gọn màu, film-texture.js): quầng đỏ sát mép vùng sáng + hạt phim hai cỡ theo tông trung\n  if(P.filmTex > 0.001 && typeof RayFilmTexture !== "undefined") RayFilmTexture.applyToContext(c, W, H, P, unit);';
 assert.equal(inline.split(texBlock).length,2,'only the reviewed Chất phim step was added');
 inline=inline.replace(texBlock,'');
 // v239 (đã duyệt): thêm một bước Bóng loáng cả ảnh (photo-gloss.js) trước hạt phim; chỉ chạy khi P.photoGloss > 0.
 const glossBlock='  // 3\'\'. v239 bóng loáng cả ảnh (photo-gloss.js): chỗ đang bắt sáng thành chấm sáng ướt, quanh đó trầm hơn, tỏa mềm; trước hạt phim để không nhặt hạt\n  if(P.photoGloss > 0.001 && typeof RayPhotoGloss !== "undefined") RayPhotoGloss.applyToContext(c, W, H, P);\n\n';
 assert.equal(inline.split(glossBlock).length,2,'only the reviewed whole-photo gloss step was added');
 inline=inline.replace(glossBlock,'');
 // v250 (đã duyệt): thêm một bước Sắc độ (color-shade.js) sau màu phim, trước bóng loáng; chỉ chạy khi P.raySacDo > 0.
 const shadeBlock='  // 3\'. v250 sắc độ (color-shade.js): tô sắc hoài cổ lên màu phim (đỏ tươi thành đỏ đô, lam thành lơ, phủ bạc), da được giữ; trước bóng loáng và hạt phim\n  if(P.raySacDo > 0.001 && typeof RayColorShade !== "undefined") RayColorShade.applyToContext(c, W, H, P);\n\n';
 assert.equal(inline.split(shadeBlock).length,2,'only the reviewed colour shade step was added');
 inline=inline.replace(shadeBlock,'');
 // v265: tab Nhuộm tóc không hiện hai câu "da và tóc giới hạn quanh đầu"; chỉ câu thông báo đổi, không đụng màu phim.
 const hairTool='// Nhuộm tóc không cần tách da cơ thể: tóc từng người chia theo khuôn mặt và sợi tóc, dài tới ngọn.\nconst beautyHairTool=()=>document.querySelector(".beauty-categories .active")?.dataset.category==="hair";\n';
 assert.equal(inline.split(hairTool).length,2,'only the reviewed hair tab check was added');
 inline=inline.replace(hairTool,'');
 assert.equal(inline.split('&&!beautyHairTool()').length,3,'only the two reviewed messages use it');
 inline=inline.replaceAll('&&!beautyHairTool()','');
 assert.equal(crypto.createHash('sha256').update(inline).digest('hex'),'9ec934f1561ed7ff6d201ce59d264e1d37f3014c2f510d4d04540dcd8421b12d');
});
