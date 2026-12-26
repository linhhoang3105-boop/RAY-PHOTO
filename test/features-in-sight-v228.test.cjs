'use strict';
// v228: Cứu cháy, Trong/Ngoài vùng and Lưu công thức are named where people look first.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const home=read('dist/index.html'),studio=read('dist/studio.js'),presets=read('dist/darkroom/my-presets.mjs');

test('the home page names all three, and each card opens something the studio knows',()=>{
 const card=/<button class="(?:ft|tool)-card[^>]*data-open-tool="rescue"[\s\S]*?<\/button>/.exec(home)[0];assert.match(card,/AI Cứu sáng · Cứu cháy/);
 const region=/<button[^>]*data-open-tool="region"[\s\S]*?<\/button>/.exec(home)[0];assert.match(region,/theo vùng chọn[\s\S]*Trong vùng[\s\S]*Ngoài vùng/);
 assert.match(/<button[^>]*id="homeRecipes"[\s\S]*?<\/button>/.exec(home)[0],/Lưu công thức/);
 const known=/const toolCopy=\{([\s\S]*?)\]\};/.exec(studio)[1];for(const [,tool]of home.matchAll(/data-open-tool="([^"]+)"/g))assert.ok(new RegExp('(^|,)'+tool+':\\[').test(known)||studio.includes('toolCopy.'+tool+'='),tool);
 assert.match(studio,/\$\('homeRecipes'\)\.onclick=/);
});
test('Lưu công thức on the save sheet shows only for a photo that just came from the editor',()=>{
 assert.match(/<button id="recipeResult"[^>]*>/.exec(home)[0],/ hidden>/);
 const rule=/\$\('recipeResult'\)\.hidden=([^;]+);/.exec(studio)[1],hidden=(edited,type)=>vm.runInNewContext(rule,{edited,file:{blob:{type}}});
 assert.equal(hidden(true,'image/jpeg'),false);assert.equal(hidden(false,'image/jpeg'),true,'a photo opened from the album has no recipe open');assert.equal(hidden(true,'video/mp4'),true);
 assert.equal([...studio.matchAll(/openResult\([^)]*\{edited:true\}/g)].length,1);
});
test('the region card opens Điều chỉnh and puts an area on the photo, but keeps an area that is already there',()=>{
 const source=/showTools\(tool\)\{[\s\S]*?window\.RayAIComposer\?\.open\(\);\}/.exec(read('dist/darkroom/app-bridge.js'))[0],run=(photo,has,tool='region')=>{const calls=[];const api=vm.runInNewContext('({'+source+'})',{curatedTools:true,source:photo,P:{},setTools:t=>calls.push(t),requestAnimationFrame(){},document:{},window:{RayAdjustScope:{regional:()=>has},RayAdjustScopeUI:{choose:m=>calls.push('chọn '+m)},RayAIComposer:{open:()=>calls.push('AI')}}});api.showTools(tool);return calls;};
 assert.deepEqual(run({},false),['adjust','chọn in']);assert.deepEqual(run({},true),['adjust']);assert.deepEqual(run(null,false),['adjust']);assert.deepEqual(run({},false,'rescue'),['film','AI']);assert.deepEqual(run({},false,'blur'),['blur']);
});
test('a recipe is laid on a photo once: over the look of the previous photo, and over the very look it was saved from',()=>{
 const body=presets.slice(presets.indexOf('function applyRecipe('),presets.indexOf('\nconst trialBar='));
 const make=()=>{const neutral={temp:0,sat:0,adjustRegion:'all',rgAtmos:'off'};let layers=[],n=0;const P={...neutral},h={P,source:{},F:{},trialBar:{},trialName:{},cancelPreview(){},keepTrial(){},uid:()=>String(++n),syncControls(){},queue(){},queueMicrotask(){},$:()=>({}),document:{querySelectorAll:()=>[]},window:{},session:()=>({record(){},snapshot:()=>({})}),Rules:{validate:r=>r,defaults:{temp:0,sat:0},baseId:()=>'goc'},
   RayAdjustScope:{settings:p=>({adjustRegion:p.adjustRegion}),regional:r=>r.adjustRegion!=='all'},
   RayLayers:{cleared:p=>({...p,temp:0,sat:0}),active:p=>!!(p.temp||p.sat),capture:()=>layers.slice(),restore:l=>{layers=l;},commit(){layers=[...layers,{id:'tay',enabled:true,p:{...P}}];Object.assign(P,{temp:0,sat:0});}}};
  vm.createContext(h);vm.runInContext(body,h);return{h,P,get layers(){return Array.from(layers);},say:code=>vm.runInContext(code,h)};};
 const recipe={name:'Hồng',layers:[{temp:.5}]};
 const own=make();own.P.temp=.3;own.h.applyRecipe(recipe);assert.deepEqual(own.layers.map(l=>l.p.temp),[.3,.5],'what was set by hand on this photo stays under it');
 const next=make();next.P.temp=.5;next.say('carriedLook=pendingLook()');next.P.adjustRegion='in';next.h.applyRecipe(recipe);assert.deepEqual(next.layers.map(l=>l.p.temp),[.5]);assert.equal(next.layers[0].p.adjustRegionStack[0].adjustRegion,'in','the area chosen on the new photo holds');
 const touched=make();touched.P.temp=.5;touched.say('carriedLook=pendingLook()');touched.P.sat=.2;touched.h.applyRecipe(recipe);assert.equal(touched.layers.length,2,'once changed on the new photo it is that photo’s own edit');
 const same=make();same.P.temp=.5;same.P.adjustRegion='out';same.h.saved=recipe;same.say('savedLook={state:wholeLook(),layers:JSON.stringify(saved.layers)}');same.h.applyRecipe(recipe);assert.deepEqual(same.layers.map(l=>l.p.temp),[.5]);assert.equal(same.P.adjustRegion,'all','the recipe already holds its area');same.h.applyRecipe(recipe);assert.equal(same.layers.length,2,'adding it again on purpose still works');
 assert.match(presets,/if\(key==='reset'\)\{savedLook=null;carriedLook=!args\[1\]\?\.restoring&&/,'a reopened draft keeps its own edits');
});
test('names stand beside their buttons and the three areas come before the strength slider',()=>{
 assert.match(read('dist/darkroom/highlight-rescue.js'),/'Cứu cháy'/);assert.match(read('dist/darkroom/ai-composer-ui.js'),/AI Cứu sáng · Cứu cháy/);
 assert.match(read('dist/darkroom/refinements.css'),/\.adjust-scope-bar\.is-whole>button:not\(\[data-adjust-region\]\):not\(\[aria-expanded=true\]\)\{display:none\}/);
 assert.match(read('dist/darkroom/filter-strength.js'),/Cường độ tổng bộ lọc/,'the slider keeps its full name for screen readers');
});
