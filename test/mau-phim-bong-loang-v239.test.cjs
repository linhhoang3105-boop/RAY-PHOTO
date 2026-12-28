/* v239: 25 màu phim theo ba ảnh mẫu của người dùng (đen sâu khi cứu sáng, màu đặc) và "Bóng loáng cả ảnh".
   Bản 90 màu và công thức đã lưu không đổi. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8');
const Gloss=require('../dist/darkroom/photo-gloss.js'),Rescue=require('../dist/darkroom/film-rescue.js'),Match=require('../dist/darkroom/color-match-core.js'),Looks=require('../dist/darkroom/ray-film-looks.js'),Curated=require('../dist/darkroom/preset-curated.js');

const random=seed=>()=>{seed=Math.imul(seed^seed>>>15,seed|1);seed^=seed+Math.imul(seed^seed>>>7,seed|61);return((seed^seed>>>14)>>>0)/4294967296;};
function image(W,H,paint){const d=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=paint(x,y),i=(y*W+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;}return{data:d,width:W,height:H};}
const copy=img=>({data:img.data.slice(),width:img.width,height:img.height});
const luma=(img,x,y)=>{const i=(y*img.width+x)*4,d=img.data;return d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722;};
const mean=(img,x0,y0,x1,y1)=>{let s=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){s+=luma(img,x,y);n++;}return s/n;};
const spread=(img,x0,y0,x1,y1)=>{const m=mean(img,x0,y0,x1,y1);let s=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){s+=(luma(img,x,y)-m)**2;n++;}return Math.sqrt(s/n);};

test('gloss at 0 touches no pixel, and the key is 0 unless the person moves the slider',()=>{
 const img=image(64,48,(x,y)=>[x*3,y*4,90]),same=copy(img);
 assert.equal(Gloss.apply(img,{amount:0}),false);assert.deepEqual(img.data,same.data);
 assert.deepEqual(Gloss.defaults,{photoGloss:0});assert.equal(Gloss.amountOf({}),0);assert.equal(Gloss.amountOf({photoGloss:'x'}),0);assert.equal(Gloss.amountOf({photoGloss:7}),1);
 let calls=0;assert.equal(Gloss.applyToContext({getImageData(){calls++;}},100,100,{photoGloss:0}),false);assert.equal(calls,0,'no read at 0');
 for(const r of Curated.items)assert.ok(!('photoGloss' in r.p),r.id+' does not switch gloss on by itself');
});

test('narrow highlights (hair strands, wet leaves) get brighter, and more so with the slider; what lies between keeps its depth',()=>{
 const strands=image(576,432,(x,y)=>{const t=Math.max(0,Math.cos((x+y*.15)/9)),v=34+92*t**6;return[v*1.12,v*.92,v*.8];}),peak=[];
 for(const a of [.3,.7,1]){const out=copy(strands);assert.equal(Gloss.apply(out,{amount:a}),true);let hi=0,lo=0,n=0,m=0;for(let y=150;y<280;y++)for(let x=150;x<420;x++){const b=luma(strands,x,y),v=luma(out,x,y)-b;if(b>105){hi+=v;n++;}else if(b<40){lo+=v;m++;}}peak.push(hi/n);assert.ok(lo/m<6,'dark hair stays dark at '+a+' ('+(lo/m).toFixed(1)+')');}
 assert.ok(peak[0]>5&&peak[1]>peak[0]+8&&peak[2]>peak[1]+4,'highlights '+peak.map(v=>v.toFixed(1)));
});

test('a grainy plain wall gets no white specks, and a dark head in front of a bright wall gets no white rim',()=>{
 const rnd=random(11),wall=image(576,432,()=>{const n=(rnd()-.5)*26;return[96+n,150+n,122+n];}),shiny=copy(wall);Gloss.apply(shiny,{amount:1});
 const was=spread(wall,40,40,536,392),now=spread(shiny,40,40,536,392);assert.ok(now<was*1.12,'grain '+was.toFixed(2)+' → '+now.toFixed(2));
 assert.ok(Math.abs(mean(shiny,40,40,536,392)-mean(wall,40,40,536,392))<7,'the wall keeps its brightness');
 const head=image(576,432,(x,y)=>Math.hypot(x-288,y-216)<110?[34,26,24]:[150,190,172]),out=copy(head);Gloss.apply(out,{amount:1});
 const far=luma(out,40,216),ring=[];for(let r=114;r<190;r+=2)ring.push(luma(out,288+r,216));// chỉ có ánh sáng tỏa rất mềm, không có đường viền
 assert.ok(Math.max(...ring)<far+13,'soft glow only ('+Math.max(...ring).toFixed(0)+' vs '+far.toFixed(0)+')');for(let k=1;k<ring.length;k++)assert.ok(Math.abs(ring[k]-ring[k-1])<2.5,'no line at '+(114+k*2));
});

test('blue sky seen through leaves is not treated as a shiny surface, and no square patch appears in a corner of sky',()=>{
 const sky=[176,204,242],leaf=[38,48,30],scene=image(576,432,(x,y)=>{if(y>250+x*.25)return[92,70,52];const g=Math.sin(x/11)*Math.cos(y/9);return x<300&&g<.35?leaf:sky;}),out=copy(scene);Gloss.apply(out,{amount:1});
 let most=0;for(let y=20;y<200;y++)for(let x=20;x<560;x++){const i=(y*576+x)*4;if(scene.data[i]===sky[0])most=Math.max(most,luma(out,x,y)-luma(scene,x,y));}
 assert.ok(most<30,'sky lifted at most '+most.toFixed(1));
 let step=0;for(let y=40;y<200;y++)for(let x=420;x<540;x++)step=Math.max(step,Math.abs(luma(out,x,y)-luma(out,x+1,y)));assert.ok(step<4,'open sky stays smooth ('+step.toFixed(1)+')');
});

test('preview and full-size save agree, and lips keep their red',()=>{
 const paint=k=>(x,y)=>{const X=x/k,Y=y/k,v=60+70*Math.max(0,Math.sin(X/7))*Math.max(0,Math.cos(Y/31));return[v*1.1,v,v*.9];};
 const small=image(400,300,paint(1)),big=image(1200,900,paint(3));Gloss.apply(small,{amount:.8});Gloss.apply(big,{amount:.8});
 let s=0,n=0;for(let y=20;y<280;y+=3)for(let x=20;x<380;x+=3){s+=Math.abs(luma(small,x,y)-mean(big,x*3,y*3,x*3+3,y*3+3));n++;}assert.ok(s/n<3,'average difference '+(s/n).toFixed(2));
 const lips=image(400,300,(x,y)=>Math.hypot((x-200)/60,(y-150)/16)<1?[186+20*Math.sin(x/5),30,44]:[214,160,138]),out=copy(lips);Gloss.apply(out,{amount:1});
 const at=(y,x,c)=>{let t=0;for(let k=-20;k<=20;k++)t+=out.data[(y*400+x+k)*4+c];return t/41;};assert.ok(at(150,200,0)-at(150,200,1)>120,'lips stay red');
});

test('gloss is drawn in the main picture before grain, frame and date, and is wired everywhere a setting must be known',()=>{
 const render=read('source/editor/render/11-render-image.js'),at=render.indexOf('RayPhotoGloss.applyToContext(c, W, H, P)');assert.ok(at>0);assert.ok(at<render.indexOf('// 4. hạt phim'),'before the film grain');assert.ok(read('dist/darkroom/index.html').includes('RayPhotoGloss.applyToContext(c, W, H, P)'));
 for(const file of ['effect-layers.js','adjust-scope-core.js','filter-strength-core.js','ai-composer-recipes.js','preset-rules.mjs','layer-parameters.mjs','recipe-description.mjs','ai-composer-ui.js','exposure-guard-core.js'])assert.match(read('dist/darkroom/'+file),/photoGloss/,file);
 for(const file of ['effect-layers.js','adjust-scope-core.js','preset-rules.mjs','layer-parameters.mjs','recipe-description.mjs','filter-strength-core.js'])assert.match(read('dist/darkroom/'+file),/rescueDeep/,file);
 assert.match(read('dist/darkroom/session.js'),/window\.RayPhotoGloss\?\.defaults,snap\.p\)/,'a draft without gloss opens at 0');assert.equal(Rescue.defaults.rescueDeep,0);
 const page=read('dist/darkroom/index.html'),sw=read('dist/sw.js'),map=read('source/module-map.json');for(const file of ['photo-gloss.js','photo-gloss-ui.js']){assert.ok(page.includes('src="'+file),file+' in the page');assert.ok(sw.includes(file),file+' works offline');assert.ok(map.includes(file),file+' in the map');}
 assert.ok(page.indexOf('src="photo-gloss.js')<page.indexOf('src="photo-gloss-ui.js')&&page.indexOf('src="makeup-lab-editor.js')<page.indexOf('src="photo-gloss-ui.js'));
 const words=JSON.parse(read('source/i18n/en.json'));for(const t of ['Bóng loáng cả ảnh','Giữ đen sâu khi cứu sáng'])assert.ok(words[t],t);
});

test('Makeup: the slider sits on one row right under the makeup buttons, and Quay lại / Xong in the Makeup frame keep or drop its level',()=>{
 const ui=read('dist/darkroom/photo-gloss-ui.js'),css=read('dist/darkroom/makeup-lab-editor.css'),lab=read('dist/darkroom/makeup-lab-editor.js');
 assert.match(ui,/getElementById\('beautySkin'\)\?\.prepend\(slider\('rayPhotoGloss'\)\)/);assert.match(css,/\.ray-photo-gloss\{display:grid;grid-template-columns:auto minmax\(0,1fr\)/);assert.match(css,/:not\(\.ray-photo-gloss\)/);
 assert.match(lab,/function dropGloss\(\)/);assert.match(lab,/P\.photoGloss=0;current=null/,'the photo handed to Makeup has no gloss yet, so it is never applied twice');
 const frame=read('dist/darkroom/makeup-lab/index.html');assert.match(frame,/id="photoGloss"/);assert.match(read('source/makeup-lab/integration.js'),/connectPhotoGloss/);
});

test('Giữ đen sâu: a night photo is opened but its blacks stay black; at 0 the rescue is exactly the old one',()=>{
 const rnd=random(5),night=image(600,450,(x,y)=>{const lamp=Math.hypot(x-90,y-70)<16;if(lamp)return[250,240,214];if(y<230)return[9+rnd()*7,9+rnd()*7,12+rnd()*7];const v=52+34*Math.sin(x/16)*Math.cos(y/14);return[v*1.1,v,v*.85];});
 const plain=copy(night),zero=copy(night),deep=copy(night);assert.ok(Rescue.apply(plain,{light:1}).changed);Rescue.apply(zero,{light:1,deep:0});Rescue.apply(deep,{light:1,deep:1});
 assert.deepEqual(zero.data,plain.data,'deep 0 = v238');
 const box=[200,20,580,210],mid=[40,260,560,430];assert.ok(mean(deep,...box)<mean(plain,...box)-6,'sky '+mean(plain,...box).toFixed(1)+' → '+mean(deep,...box).toFixed(1));assert.ok(spread(deep,...box)<spread(plain,...box),'less noise in the sky');
 assert.ok(mean(deep,...mid)>mean(night,...mid)+12,'the scene itself is still opened');
});

test('film recipe v3 adds one number (dense colour); v1 and v2 recipes read exactly as before',()=>{
 const look=Curated.items.find(r=>r.id==='gon-demflash').p.rayMatchLook;assert.equal(look[0],3);assert.equal(look.length,106);assert.ok(Match.valid(look));assert.ok(!Match.valid(look.slice(0,105)));
 const v2=[2,...look.slice(1,105)];assert.ok(Match.valid(v2));assert.equal(Match.decode(v2).dense,undefined);assert.ok(Match.decode(look).dense>0);
 Looks.LOOKS.t3=Match.decode(look);Looks.LOOKS.t2=Match.decode(v2);const lum=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722,red=[.85,.12,.1],gray=[.5,.5,.5];
 assert.ok(lum(Looks.grade(Looks.LOOKS.t3,...red,1))<lum(Looks.grade(Looks.LOOKS.t2,...red,1))-.004,'a vivid red gets deeper');
 assert.ok(Math.abs(lum(Looks.grade(Looks.LOOKS.t3,...gray,1))-lum(Looks.grade(Looks.LOOKS.t2,...gray,1)))<.01,'grey does not');
});

test('the three colours made after the sample photos have the character asked for',()=>{
 const grade=(id,c)=>{const v=Curated.items.find(r=>r.id===id).p.rayMatchLook,k='m-'+id;Looks.LOOKS[k]=Looks.LOOKS[k]||Match.decode(v);return Looks.grade(Looks.LOOKS[k],...c,1);};
 // Phố nắng → Portra ấm: trắng ngả kem. Phòng tối cửa sổ → Fuji lục: xám tối ngả ô liu. Flash trong nhà → Đêm flash: đỏ đậm, nền đen.
 const cream=grade('gon-portra',[.9,.9,.9]);assert.ok(cream[0]>cream[2]+.03,'cream '+cream.map(v=>v.toFixed(3)));
 const olive=grade('gon-fujiluc',[.25,.25,.25]);assert.ok(olive[1]>olive[2]+.008&&olive[1]>=olive[0]-.004,'olive '+olive.map(v=>v.toFixed(3)));
 const red=grade('gon-demflash',[.8,.12,.1]);assert.ok(red[0]>red[1]*3,'red '+red.map(v=>v.toFixed(3)));
 for(const id of ['gon-demflash','gon-hkdem'])if(Curated.items.some(r=>r.id===id))assert.ok(Curated.items.find(r=>r.id===id).p.rescueDeep>0,id+' keeps the night dark');
 assert.equal(Curated.items.length,25);
});

test('v240: the whole-photo gloss also stands with the film colours, right under the colour strength',()=>{
 const ui=read('dist/darkroom/photo-gloss-ui.js'),dock=read('dist/darkroom/workspace-dock.js'),css=read('dist/darkroom/workspace-dock.css');
 assert.match(ui,/querySelector\('\.preset-dock'\)[\s\S]*slider\('rayPhotoGlossFilm'\)/);
 assert.ok(dock.indexOf("tools.after(gloss)")>dock.indexOf('presets.prepend(tools,finder)'),'placed between the colour strength and the colour groups');
 // Chỉ hiện ở Bộ lọc; các công cụ khác giữ hàng Toàn ảnh / Trong vùng như cũ.
 // v250: thanh này đứng chung hàng với Cường độ, Sắc độ, Sáng mặt, Da hồng.
 assert.match(read('dist/darkroom/film-amounts.js'),/\.ray-photo-gloss\.is-film/);assert.match(css,/\.preset-dock>\.ray-amounts\{display:none/);assert.match(css,/body\[data-editor-tool=film\] \.ray-fixed-workspace \.preset-dock>\.ray-amounts\{display:flex/);
 // Chiều cao khung công cụ không đổi, nên ảnh không đổi cỡ.
 assert.match(css,/--ray-dock-height:clamp\(240px,36dvh,300px\)/);
 // Mọi thanh cùng một giá trị.
 assert.match(ui,/for\(const \{input,out\}of rows\)/);
});
