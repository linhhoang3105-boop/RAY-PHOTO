'use strict';
// v229: the home page introduces every feature once, says only what the app has, and each card opens it.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const home=read('dist/index.html'),studio=read('dist/studio.js'),css=read('dist/home.css');
const cards=[...home.matchAll(/<button class="((?:ft|tool)-card[^"]*)" ([^>]*)>([\s\S]*?)<\/button>/g)].map(m=>({cls:m[1],attr:m[2],html:m[3],title:/<strong>([^<]+)</.exec(m[3])[1],text:/<small>([^<]+)</.exec(m[3])[1],tags:[...m[3].matchAll(/<i>([^<]+)<\/i>/g)].map(t=>t[1])}));

test('five large cards, Photobooth among them, then one described card for every other tool, nothing twice',()=>{
 assert.deepEqual(cards.filter(c=>c.cls.startsWith('ft-')).map(c=>/data-open-tool="(\w+)"/.exec(c.attr)?.[1]||c.attr),['rescue','region','beauty','hair','data-open-booth']);
 const goes=cards.map(c=>/data-open-tool="(\w+)"/.exec(c.attr)?.[1]||(c.attr.includes('data-open-booth')?'booth':/id="(\w+)"/.exec(c.attr)[1]));
 assert.deepEqual([...goes].sort(),['adjust','background','beauty','blur','body','booth','film','hair','homeRecipes','people','region','remove','rescue','sun','text']);
 for(const c of cards)assert.ok(c.text.length>=40&&c.text.length<=130,c.title+' says what it does');
 for(const c of cards.filter(c=>c.cls.startsWith('ft-')))assert.ok(c.tags.length>=5,c.title);
});
test('what the cards promise is in the app',()=>{
 const looks=new Set([...read('source/makeup-lab/index.template.html').matchAll(/data-look="([^"]+)"/g)].map(m=>m[1])),beauty=cards.find(c=>c.attr.includes('"beauty"'));
 assert.equal(Number(/(\d+) look/.exec(beauty.text)[1]),looks.size,'the number of looks');
 const hair=read('dist/darkroom/hair-style.js');for(const word of ['Sóng','Lọn to','Xoăn hippy'])assert.ok(hair.includes("['"+word+"'"),word);
 assert.ok(read('dist/darkroom/hair-extend.js').includes("NAME='Nối tóc'"));assert.ok(read('dist/darkroom/hair-volume.js').includes("NAME='Tóc phồng'"));
 assert.match(read('dist/darkroom/highlight-rescue.js'),/✦ Cứu cháy sáng/);assert.match(read('dist/darkroom/face-ai.js')+read('dist/darkroom/frame-ai.js'),/✦ Chữa rung, cứu nét cả ảnh/);
 const booth=read('dist/photobooth/index.html');for(const n of [2,6])assert.ok(booth.includes('>'+n+' ảnh<'));const themes=[...booth.matchAll(/data-theme="(\w+)"/g)].map(m=>m[1]).filter(t=>t!=='custom');assert.equal(new Set(themes).size,Number(/(\d+) khung/.exec(cards.find(c=>c.attr==='data-open-booth').text)[1]),'the number of paper frames');for(const theme of ['newspaper','ticket','airmail'])assert.ok(booth.includes('data-theme="'+theme+'"'),theme);
 assert.doesNotMatch(cards.map(c=>c.title+c.text+c.tags.join()).join(),/\bmái\b|cắt ngắn/i,'fringes and short cuts are not in the app');
});
test('hair and Makeup open at their own part in the 90-colour app, as tabs of their own with 25 colours',()=>{
 const line=/showTools\(tool\)\{[\s\S]*?window\.RayAIComposer\?\.open\(\);\}/.exec(read('dist/darkroom/app-bridge.js'))[0];
 const run=(curatedTools,tool)=>{const calls=[],lab={openHair:()=>calls.push('tóc'),openFace:()=>calls.push('mặt')};vm.runInNewContext('({'+line+'})',{curatedTools,source:{},P:{},setTools:t=>calls.push(t),window:{RayMakeupLab:lab}}).showTools(tool);return calls;};
 assert.deepEqual(run(false,'hair'),['beauty','tóc']);assert.deepEqual(run(false,'beauty'),['beauty','mặt']);assert.deepEqual(run(true,'hair'),['hair']);assert.deepEqual(run(true,'beauty'),['beauty']);
 assert.match(studio,/const toolCopy=\{hair:\['Nhuộm tóc\.'/,'known in both apps');assert.match(read('dist/darkroom/makeup-lab-editor.js'),/openFace:\(\)=>chooseSection\(false\)/);
});
test('the pictures are small, ship with the app and work offline',()=>{
 const sw=read('dist/sw.js');for(const [,file]of css.matchAll(/url\((assets\/[^)]+)\)/g)){assert.ok(fs.statSync(path.join(root,'dist',file)).size<300000,file);assert.ok(sw.includes("'"+file+"'"),file+' is kept for offline use');}
 assert.equal([...css.matchAll(/url\(assets\/features\/(\w+)\.webp\)/g)].length,3);
});
