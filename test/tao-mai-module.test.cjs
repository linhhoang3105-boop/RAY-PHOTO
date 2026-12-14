const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');

// Tạo mái (bangs) was taken out of RAY (v187) and kept as a module of its own in modules/tao-mai/:
// the editor no longer loads, caches or redraws for it, and the module keeps its engine, glue, tests and history.
test('Tạo mái is a separate module: the RAY editor does not load, cache or redraw for it',()=>{
 for(const f of ['dist/darkroom/index.html','source/editor/index.template.html','dist/sw.js','source/module-map.json','dist/darkroom/makeup-lab-editor.js']){
  const s=read(f);assert.ok(!/hair-bangs|hairBang|RayHairBangs/.test(s),f);}
 for(const f of ['dist/darkroom/hair-bangs-core.js','dist/darkroom/hair-bangs.js'])assert.ok(!fs.existsSync(path.join(root,f)),f);
 for(const f of ['modules/tao-mai/hair-bangs-core.js','modules/tao-mai/hair-bangs.js','modules/tao-mai/test/hair-bangs.test.cjs','modules/tao-mai/README.md'])assert.ok(fs.existsSync(path.join(root,f)),f);
 const Bangs=require(path.join(root,'modules/tao-mai/hair-bangs-core.js'));assert.deepEqual(Bangs.STYLES,['','ngang','thua','cheo','rem']);
});
