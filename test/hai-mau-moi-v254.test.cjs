/* v254: bản Gọn màu thêm "Bên cửa sổ" và "Quán vườn", dựng theo hai ảnh mẫu của người dùng; Lá non và bộ 90 màu giữ nguyên. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const Curated=require('../dist/darkroom/preset-curated.js'),Match=require('../dist/darkroom/color-match-core.js'),Looks=require('../dist/darkroom/ray-film-looks.js');
const item=id=>Curated.items.find(r=>r.id===id),lookOf=id=>{const v=item(id).p.rayMatchLook,k=Match.id(v);Looks.LOOKS[k]=Looks.LOOKS[k]||Match.decode(v);return Looks.LOOKS[k];};
const LAB=c=>[...Looks.toOklab(...c,[0,0,0])],grade=(id,c)=>LAB(Looks.grade(lookOf(id),...c,1)),chroma=o=>Math.hypot(o[1],o[2]),hue=o=>(Math.atan2(o[2],o[1])*180/Math.PI+360)%360;
const LEAF=[.30,.52,.18],WOOD=[.72,.45,.24],SKIN=[224/255,172/255,150/255],LIP=[.72,.22,.25];

test('28 màu: hai màu mới có tên, nhóm và tiếng Anh; không đụng thanh Ánh sáng của người dùng',()=>{
 assert.equal(Curated.items.length,28);assert.deepEqual(Curated.items.filter(r=>r.sample&&r.id!=='gon-tranglab').map(r=>[r.id,r.name,r.g]),[['gon-quanvuon','Quán vườn','Xanh & đất'],['gon-cuaso','Bên cửa sổ','Trầm & sâu']]);
 const en=JSON.parse(read('source/i18n/en.json')),full=JSON.parse(read('dist/presets.json'));
 for(const r of Curated.items.filter(r=>r.sample)){assert.ok(en[r.name],r.name);assert.ok(!full.some(f=>f.name===r.name||f.id===r.id),r.name+' không trùng bộ 90');assert.ok(Object.keys(r.p).every(k=>!k.startsWith('tone')),r.id);assert.equal(r.p.rescueLight,1);assert.equal(r.p.rescueFold,1);}
 for(const f of ['dist/manifest-gon-mau.webmanifest','gon-mau/index.html']){assert.match(read(f),/28 màu/);assert.doesNotMatch(read(f),/2[57] màu/);}
 assert.equal(full.length,90);
});

test('Lá non giữ nguyên từng con số như người dùng dặn',()=>{
 const r=item('gon-fujiluc');assert.equal(r.name,'Lá non');
 assert.equal(crypto.createHash('sha1').update(JSON.stringify(r.p)).digest('hex'),'b4968923130c2acde3e95be498d8545e0e3908e9');
});

test('Bên cửa sổ: lá xanh rêu trầm và nhạt màu hơn Lá non, vẫn là màu lá; vùng tối ngả ô liu; da và môi vẫn hồng',()=>{
 const raw=LAB(LEAF),leaf=grade('gon-cuaso',LEAF),young=grade('gon-fujiluc',LEAF);
 assert.ok(chroma(leaf)<chroma(young)*.75,'nhạt hơn Lá non');assert.ok(chroma(leaf)>chroma(raw)*.25,'không thành xám');assert.ok(leaf[0]<raw[0]-.03,'trầm hơn');assert.ok(hue(leaf)>95&&hue(leaf)<165,'vẫn xanh lá '+hue(leaf));
 const dark=grade('gon-cuaso',[.16,.16,.16]);assert.ok(dark[2]>.006&&dark[1]<=0,'ô liu');
 const skin=grade('gon-cuaso',SKIN),s0=LAB(SKIN);assert.ok(chroma(skin)>chroma(s0)*.85,'da không bệch '+(chroma(skin)/chroma(s0)).toFixed(2));assert.ok(Math.abs(hue(skin)-hue(s0))<8);assert.ok(Math.abs(skin[0]-s0[0])<.05);
 assert.ok(chroma(grade('gon-cuaso',LIP))>chroma(LAB(LIP))*.6,'môi còn màu');
});

test('Quán vườn: lá dịu mà vẫn xanh hơn Bên cửa sổ, gỗ và đèn giữ ấm, da hồng',()=>{
 const raw=LAB(LEAF),leaf=grade('gon-quanvuon',LEAF);assert.ok(chroma(leaf)<chroma(raw),'dịu hơn ảnh gốc');assert.ok(-leaf[1]>-grade('gon-cuaso',LEAF)[1]*1.4,'xanh hơn Bên cửa sổ');
 const wood=grade('gon-quanvuon',WOOD),w0=LAB(WOOD);assert.ok(chroma(wood)>chroma(w0)*.9,'gỗ ấm '+(chroma(wood)/chroma(w0)).toFixed(2));assert.ok(wood[2]>.05);
 const skin=grade('gon-quanvuon',SKIN),s0=LAB(SKIN);assert.ok(chroma(skin)>chroma(s0)*.9,'da '+(chroma(skin)/chroma(s0)).toFixed(2));assert.ok(Math.abs(hue(skin)-hue(s0))<8);
 assert.ok(item('gon-quanvuon').p.glow>0&&item('gon-quanvuon').p.glow<=.6,'tỏa sáng nhẹ, không đục');
});
