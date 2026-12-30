/* v257: bản Gọn màu thêm "Tráng lab", dựng theo ảnh mẫu chân dung ngược nắng của người dùng; 27 màu cũ và bộ 90 màu giữ nguyên. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const Curated=require('../dist/darkroom/preset-curated.js'),Match=require('../dist/darkroom/color-match-core.js'),Looks=require('../dist/darkroom/ray-film-looks.js');
const item=id=>Curated.items.find(r=>r.id===id),lookOf=id=>{const v=item(id).p.rayMatchLook,k=Match.id(v);Looks.LOOKS[k]=Looks.LOOKS[k]||Match.decode(v);return Looks.LOOKS[k];};
const LAB=c=>[...Looks.toOklab(...c,[0,0,0])],grade=c=>LAB(Looks.grade(lookOf('gon-tranglab'),...c,1)),chroma=o=>Math.hypot(o[1],o[2]),hue=o=>(Math.atan2(o[2],o[1])*180/Math.PI+360)%360;

test('28 màu: Tráng lab có tên, nhóm, tiếng Anh và có trong danh sách trang chủ; tên không trùng bộ 90',()=>{
 const r=item('gon-tranglab'),en=JSON.parse(read('source/i18n/en.json')),full=JSON.parse(read('dist/presets.json'));
 assert.equal(Curated.items.length,28);assert.deepEqual([r.name,r.g,r.sample,r.from.length],['Tráng lab','Trong & dịu',true,0]);assert.ok(en['Tráng lab']);
 assert.ok(JSON.parse(read('dist/presets-gon-mau.json')).some(h=>h.id===r.id&&h.name===r.name));assert.equal(full.length,90);assert.ok(!full.some(f=>f.name===r.name||f.id===r.id));
 assert.ok(Object.keys(r.p).every(k=>!k.startsWith('tone')),'không đụng thanh Ánh sáng');assert.equal(en['Gọn màu'],'28 colors');
});

test('27 màu cũ giữ nguyên từng con số',()=>{
 const old=Curated.items.filter(r=>r.id!=='gon-tranglab');assert.equal(old.length,27);
 assert.equal(crypto.createHash('sha1').update(JSON.stringify(old)).digest('hex'),'dcb7431aacf68845679c427ff25c65069d148f52');
});

test('Tráng lab: đen nâu ấm hơi sữa, trắng kem, nền lam ngả thép, da đào không bệch',()=>{
 const d0=LAB([.1,.1,.1]),dark=grade([.1,.1,.1]);assert.ok(dark[1]>.003&&dark[2]>.01,'đen nâu');assert.ok(dark[0]>d0[0]&&dark[0]<d0[0]+.09,'hơi sữa, không đục '+dark[0]);
 const white=grade([.93,.93,.93]);assert.ok(white[2]>0&&white[1]>=0&&chroma(white)<.02,'kem, không vàng');
 const sky=[.35,.52,.75],s=grade(sky);assert.ok(chroma(s)<chroma(LAB(sky))*.9,'lam trầm');assert.ok(hue(s)<hue(LAB(sky))-5,'ngả thép');assert.ok(s[2]<0,'vẫn là lam');
 const skin=[224/255,172/255,150/255],k=grade(skin),k0=LAB(skin);assert.ok(chroma(k)>chroma(k0)*.95&&chroma(k)<chroma(k0)*1.35,'da '+(chroma(k)/chroma(k0)).toFixed(2));assert.ok(Math.abs(hue(k)-hue(k0))<8);
 const lip=[.72,.32,.36],l=grade(lip),l0=LAB(lip);assert.ok(chroma(l)<chroma(l0)*1.12&&chroma(l)>chroma(l0)*.75,'môi không gắt lên '+(chroma(l)/chroma(l0)).toFixed(2));assert.ok(Math.abs(((hue(l)-hue(l0)+540)%360)-180)<8,'môi giữ màu');
});
