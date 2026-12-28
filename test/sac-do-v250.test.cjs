/* v250, làm rõ ở v251: thanh Sắc độ (tô sắc hoài cổ lên màu phim) và năm mức chỉnh của màu phim đứng chung một chỗ ở cả hai bản. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const Shade=require('../dist/darkroom/color-shade.js'),Looks=require('../dist/darkroom/ray-film-looks.js');
const at=(rgb,s)=>Shade.paint({},rgb[0]/255,rgb[1]/255,rgb[2]/255,s,[0,0,0]);
const lch=c=>{const o=Looks.toOklab(c[0],c[1],c[2],[0,0,0]);return{L:o[0],C:Math.hypot(o[1],o[2]),h:(Math.atan2(o[2],o[1])*180/Math.PI+360)%360};};
const COLOURS={'đỏ':[224,32,36],'cam':[240,130,40],'vàng':[250,215,40],'lá non':[150,200,60],'lá':[50,120,50],'lục lam':[40,160,150],'lam':[30,80,210],'trời':[70,130,210],'tím':[120,60,180],'hồng':[236,90,140],'hồng nhạt':[232,150,165],'trời nhạt':[150,190,230],'xanh ngọc nhạt':[190,215,195]};

test('mức 0 không đọc điểm ảnh nào; giá trị lạ coi như 0, quá mức thì dừng ở 100',()=>{
 assert.deepEqual(Shade.defaults,{raySacDo:0,raySacDoPhim:0});for(const v of [undefined,null,'x',NaN,-1])assert.equal(Shade.amountOf({raySacDo:v}),0);assert.equal(Shade.amountOf({raySacDo:9}),1);
 let calls=0;assert.equal(Shade.applyToContext({getImageData(){calls++;}},100,100,{raySacDo:0}),false);assert.equal(calls,0);
 const image={data:new Uint8ClampedArray([200,40,40,255]),width:1,height:1};assert.equal(Shade.apply(image,{amount:0}),false);assert.deepEqual([...image.data],[200,40,40,255]);
});

test('đỏ tươi thành đỏ đô, xanh lam ngả xanh lơ, lá ngả bạc',()=>{
 const red=lch(at(COLOURS['đỏ'],1)),blue=lch(at(COLOURS['lam'],1)),leaf=lch(at(COLOURS['lá'],1));
 assert.ok(red.L<.47&&red.L>.36,'đỏ đô trầm, không đen: '+red.L);assert.ok(red.h>10&&red.h<25,'vẫn là đỏ rượu: '+red.h);assert.ok(red.C>.1,'còn ra màu đỏ');
 assert.ok(blue.h>215&&blue.h<242,'xanh lơ: '+blue.h);assert.ok(blue.L>lch(at(COLOURS['lam'],0)).L+.04,'lơ thì sáng hơn lam');assert.ok(leaf.C<.07,'lá bạc: '+leaf.C);
});

test('mọi màu trong ảnh đều ăn theo, càng kéo càng rõ, không màu nào đổi chiều giữa chừng',()=>{
 for(const [name,rgb]of Object.entries(COLOURS)){
  const base=lch(at(rgb,0)),steps=[.25,.5,.75,1].map(s=>lch(at(rgb,s)));let last=base.C;
  if(base.C<.04)continue; // màu rất nhạt ngả ngà theo giấy ảnh, xem bài kế
  for(const one of steps){assert.ok(one.C<last,name+' bớt rực dần');last=one.C;}
  assert.ok(steps[3].C<base.C*.64,name+' ngả rõ ở mức 100: '+(steps[3].C/base.C).toFixed(2));assert.ok(steps[3].C>.015,name+' vẫn còn màu');
 }
});

test('thay đổi rõ: nhích 25 đã thấy, kéo hết thì ra hẳn phim cổ',()=>{
 const lab=c=>[...Looks.toOklab(c[0],c[1],c[2],[0,0,0])],far=(rgb,s)=>{const a=lab(at(rgb,0)),b=lab(at(rgb,s));return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);};
 for(const [name,rgb]of Object.entries({...COLOURS,'xám':[128,128,128],'trắng':[245,245,245]})){const full=far(rgb,1);assert.ok(full>(name==='xanh ngọc nhạt'?.02:.038),name+' đổi '+full.toFixed(3));assert.ok(far(rgb,.25)>full*.3,name+' ở mức 25');assert.ok(far(rgb,.5)>full*.6,name+' ở mức 50');}
});

test('trắng ngả ngà như giấy ảnh cũ, xám ấm lại, đen vẫn đen',()=>{
 const grey=at([128,128,128],1).map(x=>x*255),white=at([245,245,245],1).map(x=>x*255),black=at([12,12,12],1).map(x=>x*255);
 assert.ok(grey[0]>grey[1]&&grey[1]>grey[2]&&grey[0]-grey[2]<45,'xám ấm, chưa thành nâu: '+grey);assert.ok(white[0]>white[1]&&white[1]>white[2]&&white[0]-white[2]>40&&white[0]-white[2]<85,'ngà: '+white);assert.ok(lch(at([245,245,245],1)).L>.86,'chỗ sáng vẫn sáng');for(const v of black)assert.ok(Math.abs(v-12)<4.5,'đen: '+black);
});

test('da ngả theo nhẹ, không tối đi, không bệch, không vàng thêm',()=>{
 for(const rgb of [[236,196,172],[205,150,120],[140,92,68]]){const a=lch(at(rgb,0)),b=lch(at(rgb,1));assert.ok(Math.abs(a.L-b.L)<.012,'độ sáng giữ');assert.ok(b.C>a.C*.8,'còn máu: '+(b.C/a.C));assert.ok(b.h<=a.h+.5&&b.h>a.h-8,'không ngả vàng');}
});

test('chuyển mịn: hai màu sát nhau không tách bậc',()=>{
 let worst=0;for(const [p,q]of [[COLOURS['đỏ'],[205,150,120]],[COLOURS['lam'],COLOURS['lá']],[COLOURS['vàng'],COLOURS['đỏ']],[[205,150,120],[240,130,40]],[[245,245,245],COLOURS['trời']]]){let prev=null;for(let i=0;i<=200;i++){const c=at(p.map((v,k)=>v+(q[k]-v)*i/200),1);if(prev)worst=Math.max(worst,...c.map((v,k)=>Math.abs(v-prev[k])*255));prev=c;}}
 assert.ok(worst<4.5,'bậc lớn nhất '+worst.toFixed(2));
});

test('vẽ theo dải cho ra đúng như vẽ cả ảnh, độ trong suốt giữ nguyên',()=>{
 const W=7,H=600,make=()=>{const d=new Uint8ClampedArray(W*H*4);for(let i=0;i<d.length;i+=4){d[i]=(i*7)%256;d[i+1]=(i*3+40)%256;d[i+2]=(i*11+90)%256;d[i+3]=i%16?255:120;}return d;};
 const whole={data:make(),width:W,height:H},store=make();let reads=0,most=0;Shade.apply(whole,{amount:.7});
 const ctx={getImageData(x,y,w,h){reads++;most=Math.max(most,h);return{data:store.slice(y*W*4,(y+h)*W*4),width:w,height:h};},putImageData(img,x,y){store.set(img.data,y*W*4);}};
 assert.equal(Shade.applyToContext(ctx,W,H,{raySacDo:.7}),true);assert.ok(reads>1&&most<=256,'không giữ thêm một bản đủ cỡ lúc lưu');assert.deepEqual(store,whole.data);
});

test('Nắng Phố và màu ảnh mẫu vẫn đi đường cũ',()=>{
 assert.equal(Looks.LOOKS.nangpho.paint,undefined);const out=Looks.grade(Looks.LOOKS.nangpho,.8,.3,.2,1,[0,0,0]).map(v=>+v.toFixed(5));assert.ok(out.every(v=>v>=0&&v<=1));
});

test('khóa raySacDo đi đủ mọi nơi: lớp, công thức, cường độ, phiên, AI, bản vẽ',()=>{
 for(const f of ['effect-layers.js','adjust-scope-core.js','filter-strength-core.js','ai-composer-recipes.js','ai-composer-ui.js','preset-rules.mjs','layer-parameters.mjs','recipe-description.mjs','layer-inspector.js'])assert.match(read('dist/darkroom/'+f),/raySacDo/,f);
 for(const f of ['effect-layers.js','session.js'])assert.match(read('dist/darkroom/'+f),/RayColorShade\?\.defaults/,f);
 const draw=read('source/editor/render/11-render-image.js'),i=draw.indexOf('RayColorShade.applyToContext');assert.ok(i>0&&i<draw.indexOf('RayPhotoGloss.applyToContext'),'trước bóng loáng và hạt');assert.match(draw,/if\(P\.raySacDo > 0\.001 && typeof RayColorShade/);
 // Đổi màu phim thì mức Sắc độ giữ nguyên: nút màu không đặt lại khóa này, và không công thức nào tự bật nó.
 assert.doesNotMatch(read('dist/darkroom/app-bridge.js'),/raySacDo/);for(const r of require('../dist/darkroom/preset-curated.js').items)assert.ok(!('raySacDo' in r.p),r.id);
 const page=read('dist/darkroom/index.html'),sw=read('dist/sw.js'),map=read('source/module-map.json');for(const f of ['color-shade.js','color-shade-ui.js','film-amounts.js'])assert.ok(page.includes('src="'+f)&&sw.includes(f)&&map.includes(f),f);
 const p=n=>page.indexOf('src="'+n+'"');assert.ok(p('ray-film-looks.js')<p('color-shade.js')&&p('color-shade-ui.js')<p('workspace-dock.js')&&p('workspace-dock.js')<p('face-light-ui.js')&&p('face-light-ui.js')<p('film-amounts.js'));
});

test('năm mức chỉnh cùng hiện ở cả hai bản, không cái nào giấu cái nào',()=>{
 const amounts=read('dist/darkroom/film-amounts.js'),face=read('dist/darkroom/face-light-ui.js'),css=read('dist/darkroom/workspace-dock.css');
 for(const name of ['Cường độ','Sắc độ','Sáng mặt','Da hồng','Bóng loáng'])assert.ok(amounts.includes("'"+name+"'"),name);
 assert.doesNotMatch(amounts,/RAY_FILTER_SET|curated/,'không phân biệt bản 25 và 90');assert.doesNotMatch(amounts+face,/localStorage/,'không nhớ trạng thái mở đóng riêng cho từng bản');
 assert.doesNotMatch(face+css,/ray-face-open|is-covered/,'không còn nút Mặt & da che Cường độ');
 assert.match(css,/@media\(min-width:1000px\) and \(min-height:521px\)[\s\S]*repeat\(5,minmax\(0,1fr\)\)/);assert.match(css,/--ray-dock-height:clamp\(240px,36dvh,300px\)/,'ảnh không đổi cỡ');
 const en=JSON.parse(read('source/i18n/en.json'));for(const k of ['Sắc độ','Sắc độ hoài cổ','Sáng mặt','Da hồng','Bóng loáng','Cường độ','Mức chỉnh của màu phim'])assert.ok(en[k],k);
});
