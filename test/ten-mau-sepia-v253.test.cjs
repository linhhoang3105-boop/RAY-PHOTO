/* v253: bốn màu của bản 25 mang tên hãng khác đổi sang tên riêng của RAY (id và công thức giữ nguyên); Sepia ra nâu thật một tông. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),load=f=>import(pathToFileURL(path.join(__dirname,'..',f)).href);
const Curated=require('../dist/darkroom/preset-curated.js'),Runtime=require('../dist/darkroom/runtime-profile.js'),Match=require('../dist/darkroom/color-match-core.js'),Looks=require('../dist/darkroom/ray-film-looks.js');
const RENAMED={'gon-portra':['Portra ấm','Tan Học'],'gon-cinestill':['Cinestill lạnh','Phố lên đèn'],'gon-fujiluc':['Fuji lục','Lá non'],'gon-gr':['Tương phản GR','Phố lặng']};

test('không màu nào của hai bản và không kiểu màu AI nào còn mang tên hãng khác',async()=>{
 const {BRANDS}=await load('scripts/build-store-web.mjs');
 for(const f of ['dist/presets.json','dist/presets-gon-mau.json'])for(const r of JSON.parse(read(f)))assert.doesNotMatch(r.name+' '+(r.description||''),BRANDS,f);
 assert.doesNotMatch(read('dist/darkroom/ai-composer-core.js'),/name:'Fuji|cảm hứng Fuji/);assert.doesNotMatch(read('dist/darkroom/ai-composer-ui.js'),/preset Fuji/);
 const names=Curated.items.map(r=>r.name);assert.equal(new Set(names).size,names.length);
 const en=JSON.parse(read('source/i18n/en.json'));for(const [id,[old,name]]of Object.entries(RENAMED)){const r=Curated.items.find(r=>r.id===id);assert.equal(r.name,name);assert.equal(r.was,old);assert.ok(en[name],name);}
});

test('công thức và nháp cũ mang tên cũ vẫn nhận đúng màu; tên trùng với bản 90 không cướp màu của bản 90',async()=>{
 const rules=await load('dist/darkroom/preset-rules.mjs');
 for(const [id,[old,name]]of Object.entries(RENAMED)){assert.equal(rules.baseId({},{title:old}),id);assert.equal(rules.displayName(old),name);assert.equal(Runtime.displayName(old),name);assert.equal(rules.baseId({rayBasePreset:id},{title:name}),id,'màu có mã thì theo mã');}
 assert.equal(rules.baseId({},{title:'Tan Học'}),'tanhoc');assert.equal(rules.baseId({},{title:'Lá non'}),'fx400');assert.equal(rules.baseId({},{title:'Phố lặng'}),'grx');assert.equal(rules.baseId({},{title:'Phố lên đèn'}),'cinestill');
});

test('Sepia: màu nào trong ảnh cũng ra một tông nâu, đen nâu đậm, sáng ngả kem, không còn là xám',()=>{
 const r=Curated.items.find(r=>r.id==='gon-sepia'),out=c=>{const image={data:new Uint8ClampedArray([...c,255]),width:1,height:1};const id=Match.id(r.p.rayMatchLook);Looks.LOOKS[id]=Match.decode(r.p.rayMatchLook);Looks.apply(image,{look:id,strength:1});return[...image.data].slice(0,3);};
 const lab=c=>{const o=Looks.toOklab(c[0]/255,c[1]/255,c[2]/255,[0,0,0]);return{L:o[0],C:Math.hypot(o[1],o[2]),h:Math.atan2(o[2],o[1])*180/Math.PI};};
 for(const c of [[128,128,128],[200,40,40],[40,130,60],[40,90,200],[236,196,172],[230,150,180]]){const o=out(c),v=lab(o);assert.ok(o[0]>o[1]&&o[1]>o[2],'nâu: '+o);assert.ok(v.C>.035&&v.C<.075,c+' đủ nâu, không cam: '+v.C);assert.ok(v.h>50&&v.h<80,c+' cùng một tông: '+v.h);}
 const mid=out([128,128,128]),dark=out([40,40,40]),light=out([235,235,235]);assert.ok(mid[0]-mid[2]>40,'trước đây chỉ chênh 10: '+mid);assert.ok(dark[0]-dark[2]>18&&dark[0]<72,'đen nâu: '+dark);assert.ok(light[0]>220&&light[0]-light[2]>18&&light[0]-light[2]<55,'kem: '+light);
 assert.equal(JSON.parse(read('dist/presets.json')).find(p=>p.id==='sepia').name,'Sepia','bản 90 giữ nguyên');
});
