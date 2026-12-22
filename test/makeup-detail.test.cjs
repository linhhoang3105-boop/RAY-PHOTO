// v209: makeup keeps the photographed detail – lip lines, pores, brows, the glasses rim – and leaves no stencil edges.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'source/makeup-lab/lab.js'),'utf8'),built=fs.readFileSync(path.join(root,'dist/darkroom/makeup-lab/app.mjs'),'utf8');
function fn(name){const i=src.indexOf('function '+name+'(');assert.ok(i>=0,name);let d=0,j=src.indexOf('){',i)+1;for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'&&!--d)return src.slice(i,k+1);}throw Error(name);}
const clampSrc='const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));';

test('v209 the skin keeps about all its fine relief unless a smoothing slider asks otherwise',()=>{
 const share=vm.runInNewContext(clampSrc+'const layerEnabled=(s,t)=>!!s[t]&&s[t].enabled!==false;'+fn('skinTextureShare')+';skinTextureShare');
 assert.ok(Math.abs(share({})-.96)<1e-9);
 const look=share({skin:{smooth:0},concealer:{blemishSmooth:22},skintexture:{intensity:68,pores:43},finish:{intensity:42,smooth:16}});assert.ok(look>.82,'a ready-made look: '+look);
 const strong=share({skin:{smooth:100}});assert.ok(strong<.5&&strong>=.3);assert.ok(share({skin:{smooth:100,enabled:false}})>.95);
 let last=2;for(const v of [0,25,50,75,100]){const k=share({skin:{smooth:v}});assert.ok(k<last);last=k;}
 assert.ok(share({skin:{smooth:100},concealer:{blemishSmooth:100},age:{wrinkles:100},skintexture:{intensity:100,pores:100}})>=.3);
});
test('v209 the pore pass runs before made-up grain, the glasses rim after it, and both are named for the fault line',()=>{
 assert.match(src,/run\('lensGlare'[^\n]*run\('poreKeep'[^\n]*run\('grain'[^\n]*run\('glassFrame'/);
 assert.match(src,/\['poreKeep','Giữ vân da thật'\],\['glassFrame','Giữ gọng kính'\]/);
 const f=fn('restoreSkinTexture');assert.match(f,/paintSkinMaskInto/);assert.match(f,/spot/,'a hidden mark is not brought back');assert.match(f,/w\*h>9e6/);
});
test('v209 a glasses rim is only looked for on a face that wears glasses, never on eyes, brows or the nose, and takes the new light',()=>{
 const f=fn('restoreGlassesFrame');assert.match(f,/if\(!state\.img\|\|!faceWearsGlasses\(face\)\)return;/);
 assert.match(f,/\[EYE_LEFT,\.36\],\[EYE_RIGHT,\.36\]/);assert.match(f,/\[197,129,2,358\]/);assert.match(f,/lf\[1\]\[ch\]\[j\]\+4\)\/\(lf\[0\]\[ch\]\[j\]\+4\)/);
});
test('v209 features are cut out of the skin layers with a soft edge as wide as the photo is soft',()=>{
 const g=fn('featureGuard'),p=fn('paintProtectedFeatures');assert.match(g,/photoMatchBlur\(face,W,1\.5\)/);assert.match(g,/blurredCanvas\(c,sigma\*k\)/);assert.match(p,/globalAlpha=clamp\(amount,0,1\)/);assert.match(p,/drawImage\(g\.c/);
 // brightening lets 40 % of its light into brows, eyes and lips
 assert.match(src,/skinMaskTile\(face,W,H,y0,h,scope,bounds\.x0,bandW,\.6\)/);
});
test('v209 lipstick gives the lip lines back up to "Giữ chi tiết thật", and leaves the lip alone when it is off',()=>{
 const f=fn('restoreLipTexture');assert.match(f,/s\.texture\?\?85/);assert.match(f,/if\(!ref\|\|!\(want>\.01\)\)return;/);
 const want=vm.runInNewContext('tex=>'+/want=(tex>=\.85[^,;]*(?:\([^)]*\)[^,;]*)*)/.exec(f)[1].replace(/Math\.max\(0$/,'Math.max(0,(tex-.4)/.25*.4)'));
 assert.ok(Math.abs(want(.85)-.8)<1e-9);assert.equal(Math.round(want(1)*100),100);assert.ok(want(.65)>.35&&want(.65)<.45);
 const r=fn('renderLips');assert.match(r,/s\.enabled!==false&&s\.shapeOnly!==true&&Number\(s\.intensity\)>0/);assert.ok(r.indexOf('lipTextureRef(')<r.indexOf('paintLips(')&&r.indexOf('paintLips(')<r.indexOf('restoreLipTexture('));
});
test('v209 the winged liner has no notch at the corner and the built lab carries every change',()=>{
 assert.match(src,/fill=P\.mix>=0\?clamp\(\.55\+\.6\*P\.mix,0,\.8\):0/);assert.match(src,/m\.quadraticCurveTo\(e0\.x,e0\.y,e1\.x,e1\.y\);for\(let i=wing\.land\+1;/);
 for(const name of ['featureGuard','restoreLipTexture','restoreSkinTexture','restoreGlassesFrame'])assert.ok(built.includes(name),name);
});
test('v209 measured on a drawn lip with fine lines: the lipstick colours it and keeps most of the lines',()=>{
 const {harness}=require('./fixtures/makeup-lab-dom.cjs'),lips=fs.readFileSync(path.join(__dirname,'makeup-lab-lips.test.cjs'),'utf8');
 const mesh=vm.runInNewContext(/const OVAL=[\s\S]*?\nfunction mesh\(\)\{[\s\S]*?\n\}/.exec(lips)[0]+';mesh');
 const W=640,H=480,h=harness();h.context.__m=JSON.parse(JSON.stringify(mesh()));const c=h.canvas(W,H),x=c.getContext('2d');x.fillStyle='rgb(214,166,146)';x.fillRect(0,0,W,H);x.fillStyle='rgb(188,92,98)';x.beginPath();x.ellipse(.5*W,.65*H,.10*W,.035*H,0,0,Math.PI*2);x.fill();
 const raw=x.getImageData(0,0,W,H),d=raw.data;for(let y=Math.round(.62*H);y<.685*H;y++)for(let q=Math.round(.41*W);q<.59*W;q++){const i=(y*W+q)*4;if(d[i+1]<130){const v=(q%4<1?-16:q%4===2?6:0);for(let k=0;k<3;k++)d[i+k]+=v;}}x.putImageData(raw,0,0);
 const lines=ctx=>{const e=ctx.getImageData(0,0,W,H).data;let a=0,n=0;const y=Math.round(.668*H);for(let q=Math.round(.45*W);q<.55*W;q++){const L=o=>{const i=(y*W+q+o)*4;return .2126*e[i]+.7152*e[i+1]+.0722*e[i+2];};a+=Math.abs(L(0)-(L(-2)+L(-1)+L(1)+L(2))/4);n++;}return a/n;};
 const before=lines(x),run=(cfg,out)=>{const o=h.canvas(W,H),g=o.getContext('2d');g.drawImage(c,0,0);h.context.__p=g;vm.runInContext(`(()=>{const s=makeDefaults();Object.assign(s.lip,{enabled:true,intensity:82,shapeOnly:false,color:'#c21a2a',layout:'full',finish:'satin',edge:'auto'},${JSON.stringify(cfg)});renderLips(__p,${W},${H},{id:'a',landmarks:__m,raw:__m,settings:s});})()`,h.context);return g;};
 const kept=lines(run({texture:100}))/before,filled=lines(run({texture:40}))/before;assert.ok(kept>.6,'kept '+kept);assert.ok(filled<kept*.8,'filled '+filled+' of '+kept);
});
