const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Bangs=require('../dist/darkroom/hair-bangs-core.js');
const root=path.join(__dirname,'../dist/darkroom');

// A front-facing head drawn in eye-distance units D (as measured on real photos: brows ~.45 D above the eye line,
// hairline ~.9 D, face sides ~1.15 D, chin ~1.8 D): bare forehead up to a fairly flat hairline, a crown cap and two side
// curtains of vertical strands, on a softly patterned background, with 478 face landmarks placed on that face.
const SKIN=[226,186,166];
function scene({W=320,H=400,faces=[{cx:.5,cy:.42,D:60}],hand=false}={}){
 const d=new Uint8ClampedArray(W*H*4),MW=Math.round(W/2),MH=Math.round(H/2);
 const m={width:MW,height:MH,hair:new Uint8Array(MW*MH),skin:new Uint8Array(MW*MH),foreground:new Uint8Array(MW*MH),hairOwners:faces.length>1?new Uint8Array(MW*MH):undefined};
 const G=faces.map(g=>({cx:g.cx*W,cy:g.cy*H,D:g.D,ax:1.15*g.D,up:.9*g.D,down:1.8*g.D}));
 const at=(x,y)=>{for(let f=0;f<G.length;f++){const g=G[f],dx=(x-g.cx)/g.ax;
   if(y<g.cy?Math.abs(dx)**3+Math.abs((y-g.cy)/g.up)**3<1:Math.hypot(dx,(y-g.cy)/g.down)<1)return{kind:'skin',f};
   if(y<g.cy?Math.hypot(dx/1.5,(y-g.cy)/(g.up+.7*g.D))<1:Math.abs(dx)<1.5&&y<g.cy+2.2*g.D)return{kind:'hair',f};}return{kind:'bg'};};
 const handBox=hand?{x0:G[0].cx+.25*G[0].D,x1:G[0].cx+.8*G[0].D,y0:G[0].cy-1.45*G[0].D,y1:G[0].cy-1.02*G[0].D}:null; // a hand resting on the hair above the hairline
 const inHand=(x,y)=>handBox&&x>=handBox.x0&&x<handBox.x1&&y>=handBox.y0&&y<handBox.y1;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,p=at(x+.5,y+.5);let c;
  if(inHand(x+.5,y+.5)||p.kind==='skin')c=SKIN;
  else if(p.kind==='hair'){const f=.6+.4*Math.cos(2*Math.PI*x/5),tone=.8+.2*Math.sin(Math.floor(x/5)*2.39);c=[95*f*tone,62*f*tone,40*f*tone];}
  else c=[150+30*Math.sin(x/9),160,140+20*Math.sin(y/13)];
  d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;}
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const k=y*MW+x,px=(x+.5)*W/MW,py=(y+.5)*H/MH,p=at(px,py);if(inHand(px,py)){m.foreground[k]=255;continue;}
  if(p.kind==='hair'){m.hair[k]=255;if(m.hairOwners)m.hairOwners[k]=p.f+1;}if(p.kind==='skin')m.skin[k]=255;if(p.kind!=='bg')m.foreground[k]=255;}
 const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
 const face=G.map(g=>{const L=Array.from({length:478},()=>({x:g.cx/W,y:g.cy/H})),set=(i,s,v)=>{L[i]={x:(g.cx+s*g.D)/W,y:(g.cy-v*g.D)/H};};
  const lid=[33,246,161,160,159,158,157,173,133],lidR=[263,466,388,387,386,385,384,398,362];
  lid.forEach((id,j)=>{const t=j/(lid.length-1);set(id,-.75+.5*t,.2*Math.sin(Math.PI*t));});lidR.forEach((id,j)=>{const t=j/(lidR.length-1);set(id,.75-.5*t,.2*Math.sin(Math.PI*t));});
  [70,63,105,66,107].forEach((id,j)=>set(id,-.95+.2*j,.4+.08*Math.sin(Math.PI*j/4)));[300,293,334,296,336].forEach((id,j)=>set(id,.95-.2*j,.4+.08*Math.sin(Math.PI*j/4)));
  OVAL.forEach((id,j)=>{const a=-Math.PI/2+2*Math.PI*j/OVAL.length,cs=Math.cos(a),sn=Math.sin(a),r=sn<0?(Math.abs(cs)**3+Math.abs(sn)**3)**(-1/3):1;set(id,.98*r*cs*g.ax/g.D,-.98*r*sn*(sn<0?g.up:g.down)/g.D);});return L;});
 return{d,W,H,m,G,face,handBox,at};
}
const people=(s,style,o={})=>s.face.map((face,i)=>({face,owner:s.m.hairOwners?i+1:0,style:o.only===undefined||o.only===i?style:0,length:o.length??.5,side:o.side??0}));
const diff=(a,b,i)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
// in face units (s across, v up from the eye line, both in D): share of an area that changed, its mean brightness,
// the largest change on the eyes (lids up) and the total change far from the head
const area=(s,f,s0,s1,v0,v1,each)=>{const g=s.G[f];for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const sx=(x+.5-g.cx)/g.D,v=(g.cy-y-.5)/g.D;if(sx>=s0&&sx<=s1&&v>=v0&&v<=v1)each((y*s.W+x)*4,sx,v);}};
function cover(s,before,s0,s1,v0,v1,f=0){let n=0,c=0;area(s,f,s0,s1,v0,v1,i=>{n++;if(diff(s.d,before,i)>12)c++;});return c/n;}
function lum(s,s0,s1,v0,v1,f=0){let n=0,l=0;area(s,f,s0,s1,v0,v1,i=>{n++;l+=s.d[i]+s.d[i+1]+s.d[i+2];});return l/n;}
function eyes(s,before,f=0){let w=0;area(s,f,-.75,.75,-.1,.25,(i,sx,v)=>{const t=(Math.abs(sx)-.25)/.5;if(t>=0&&t<=1&&v<=.2*Math.sin(Math.PI*t)+.04)w=Math.max(w,diff(s.d,before,i));});return w;}
function far(s,before,f=0){let t=0;area(s,f,-1e9,1e9,-1e9,1e9,(i,sx,v)=>{if(Math.abs(sx)>1.8||v<-2.4)t+=diff(s.d,before,i);});return t;}

test('no style, no people or no hair map leave the photo byte for byte',()=>{
 const s=scene(),before=s.d.slice();
 assert.equal(Bangs.apply(s.d,s.W,s.H,s.m,people(s,0)),false);assert.equal(Bangs.apply(s.d,s.W,s.H,s.m,[]),false);
 assert.equal(Bangs.apply(s.d,s.W,s.H,{width:1,height:1},people(s,1)),false);assert.equal(Bangs.apply(s.d,s.W,s.H,s.m,[{style:1}]),false);
 assert.deepEqual(s.d,before);assert.deepEqual(Bangs.STYLES,['','ngang','thua','cheo','rem']);
});

test('each style covers its own part of the forehead in hair colour and leaves the eyes and the background alone',()=>{
 const run=(style,o={})=>{const s=scene(),before=s.d.slice();assert.equal(Bangs.apply(s.d,s.W,s.H,s.m,people(s,style,o)),true,'style '+style);
  const e=eyes(s,before);assert.ok(e<=6,'eyes changed by '+e+' for style '+style);assert.equal(far(s,before),0,'background changed for style '+style);
  return{s,C:cover(s,before,-.5,.5,.55,.82),L:cover(s,before,-.8,-.3,.6,.85),R:cover(s,before,.3,.8,.6,.85),mid:cover(s,before,-.15,.15,.55,.82),
   sideL:cover(s,before,-1.1,-.85,.1,.5),sideR:cover(s,before,.85,1.1,.1,.5),lum:lum(s,-.5,.5,.65,.85)};};
 // brightness over the body of the bangs (their soft wispy ends lie lower)
 const skin=lum(scene(),-.5,.5,.65,.85),ngang=run(1),thua=run(2),cheo=run(3),cheoB=run(3,{side:1}),rem=run(4);
 assert.ok(ngang.C>.95&&ngang.lum<.45*skin,'mái ngang: a full fringe '+ngang.C.toFixed(2)+', brightness '+ngang.lum.toFixed(0)+' of '+skin.toFixed(0));
 assert.ok(thua.C>.9&&thua.lum>ngang.lum*1.4&&thua.lum<.85*skin,'mái thưa: the forehead shows through '+thua.lum.toFixed(0)+' vs '+ngang.lum.toFixed(0)+' / '+skin.toFixed(0));
 assert.ok(cheo.R>.7&&cheo.L<.05&&cheo.mid<cheo.R-.25,'mái chéo sweeps to the right, lower on the far side: '+[cheo.L,cheo.mid,cheo.R].map(v=>v.toFixed(2)));
 assert.ok(cheoB.L>.7&&cheoB.R<.05,'Đổi bên sweeps to the left: '+[cheoB.L,cheoB.R].map(v=>v.toFixed(2)));
 assert.ok(rem.sideL>.9&&rem.sideR>.9&&rem.mid<.05,'mái rèm parts in the middle and falls at both sides: '+[rem.sideL,rem.mid,rem.sideR].map(v=>v.toFixed(2)));
 // the hair's own colour: reddish brown like the strands, not skin or grey
 let r=0,g=0,b=0,n=0;area(ngang.s,0,-.4,.4,.68,.85,i=>{r+=ngang.s.d[i];g+=ngang.s.d[i+1];b+=ngang.s.d[i+2];n++;});
 assert.ok(r>g*1.2&&g>b*1.2,'bangs colour '+[r,g,b].map(v=>Math.round(v/n)));
});

test('Mái ngắn ⟷ dài moves the ends of the bangs and stays clear of the eyes',()=>{
 const reach=len=>{const s=scene(),before=s.d.slice(),g=s.G[0];Bangs.apply(s.d,s.W,s.H,s.m,people(s,1,{length:len}));let low=-1;
  for(let y=Math.round(g.cy-g.D);y<g.cy;y++){let n=0;for(let x=Math.round(g.cx-.4*g.D);x<g.cx+.4*g.D;x++)if(diff(s.d,before,(y*s.W+x)*4)>12)n++;if(n>.3*.8*g.D)low=y;}
  const e=eyes(s,before);assert.ok(e<=6,'eyes changed by '+e+' at length '+len);return low;};
 const rows=[0,.5,1].map(reach);assert.ok(rows[0]<rows[1]&&rows[1]<rows[2],'lowest row of mái ngang '+rows.join(' < '));
 const across=[0,1].map(len=>{const s=scene(),before=s.d.slice();Bangs.apply(s.d,s.W,s.H,s.m,people(s,4,{length:len}));const e=eyes(s,before);assert.ok(e<=6,'eyes changed by '+e);return cover(s,before,.3,.8,.6,.85);});
 assert.ok(across[1]>across[0]+.1,'longer mái rèm reaches further across: '+across.map(v=>v.toFixed(2)));
});

// the hair map is half size, so the hand's outline is soft over its outer 2 pixels
test('a hand resting on the hair keeps its place',()=>{
 for(const style of [1,2,3,4]){const s=scene({hand:true}),before=s.d.slice(),b=s.handBox;Bangs.apply(s.d,s.W,s.H,s.m,people(s,style));
  let worst=0;for(let y=Math.ceil(b.y0)+3;y<b.y1-3;y++)for(let x=Math.ceil(b.x0)+3;x<b.x1-3;x++)worst=Math.max(worst,diff(s.d,before,(y*s.W+x)*4));
  assert.ok(worst<=8,'hand changed by '+worst+' for style '+style);}
});

test('only the chosen person gets bangs and every setting renders the same again',()=>{
 const faces=[{cx:.27,cy:.42,D:45},{cx:.73,cy:.42,D:45}],W=480;
 const s=scene({W,faces}),before=s.d.slice();assert.equal(Bangs.apply(s.d,s.W,s.H,s.m,people(s,1,{only:0})),true);
 let own=0,other=0;for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++)if(diff(s.d,before,(y*s.W+x)*4)>0)x<s.W/2?own++:other++;
 assert.ok(own>1000,'own bangs drawn: '+own);assert.equal(other,0,'other person changed');
 const run=(style,o)=>{const t=scene();Bangs.apply(t.d,t.W,t.H,t.m,people(t,style,o));return t.d;};
 for(const style of [1,2,3,4])assert.deepEqual(run(style,{length:.3}),run(style,{length:.3}),'style '+style+' not repeatable');
 assert.notDeepEqual(run(1),run(2));assert.notDeepEqual(run(3,{length:.2}),run(3,{length:.8}));
});

// A small DOM for the adapters: enough HTML parsing for their own markup and the selectors they use.
function dom(){
 const node=(tag,attrs={})=>{const n={tagName:tag.toUpperCase(),attrs,children:[],parent:null,_text:'',value:attrs.value??'0',disabled:'disabled' in attrs,dataset:{},listeners:{},onclick:null,
  get className(){return this.attrs.class||'';},set className(v){this.attrs.class=v;},
  get classList(){const n=this;return{contains:c=>n.className.split(/\s+/).includes(c),toggle(c,on){const set=new Set(n.className.split(/\s+/).filter(Boolean));on?set.add(c):set.delete(c);n.className=[...set].join(' ');}};},
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('');},set textContent(v){this._text=String(v);this.children=[];},
  get innerHTML(){return this._html||'';},set innerHTML(h){this._html=h;this.children=[];parse(this,h);},
  setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return k in this.attrs?this.attrs[k]:null;},
  addEventListener(t,f){(this.listeners[t]||(this.listeners[t]=[])).push(f);},fire(t){for(const f of this.listeners[t]||[])f();if(t==='click'&&this.onclick)this.onclick();},
  matches(sel){const m=/^(\w+)?((?:\.[\w-]+)*)(?:\[([\w-]+)\])?$/.exec(sel);if(!m)throw Error('selector '+sel);if(m[1]&&m[1].toUpperCase()!==this.tagName)return false;
   for(const c of m[2].split('.').filter(Boolean))if(!this.classList.contains(c))return false;return !m[3]||m[3] in this.attrs;},
  closest(sel){let n=this;while(n&&!n.matches(sel))n=n.parent;return n;},
  all(){return this.children.flatMap(c=>[c,...c.all()]);},
  querySelectorAll(sel){if(sel.startsWith(':scope > '))return this.children.filter(c=>c.matches(sel.slice(9)));const parts=sel.split(' '),last=parts.pop();
   return this.all().filter(n=>{if(!n.matches(last))return false;let p=n.parent,i=parts.length-1;while(i>=0&&p&&p!==this){if(p.matches(parts[i]))i--;p=p.parent;}return i<0;});},
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;},
  append(c){c.parent=this;this.children.push(c);},
  insertBefore(c,ref){c.parent=this;const i=ref?this.children.indexOf(ref):-1;i<0?this.children.push(c):this.children.splice(i,0,c);},
  after(c){const p=this.parent;c.parent=p;p.children.splice(p.children.indexOf(this)+1,0,c);}};
  for(const k in attrs)if(k.startsWith('data-'))n.dataset[k.slice(5)]=attrs[k];return n;};
 function parse(into,html){let cur=into;const re=/<(\/?)(\w+)([^>]*)>|([^<]+)/g;let m;
  while((m=re.exec(html))){if(m[4]){cur._text+=m[4];continue;}if(m[1]){cur=cur.parent;continue;}
   const attrs={};for(const a of m[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g))attrs[a[1]]=a[2]??'';const n=node(m[2],attrs);cur.append(n);if(m[2]!=='input')cur=n;}}
 return{node};
}

function editor(){
 const d=dom(),host=d.node('div',{id:'beautyHair'});
 const dye=d.node('div',{class:'row'}),hint=d.node('p',{class:'hint'});host.append(dye);host.append(hint);
 const calls=[],values={hair:0,hairColor:'#794437'},face=[{x:.4,y:.3}],h={BEAUTY:{values,people:[{face,g:{cx:.5,cy:.3,w:.3,h:.3},values}],maps:{width:2,height:2,hair:new Uint8Array(4)},peek:false,busy:false,source:1},source:1,
  BEAUTY_DEFAULT:{hair:0},BEAUTY_SLIDERS:[['hair','Độ phủ màu tóc','hair']],beautyControls:[],clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
  beautySettings:()=>[values],beautySelectedReady:()=>({hair:true}),beautyUI(){calls.push('ui');},queue(){calls.push('queue');},beautySetValue(k,v){values[k]=v;h.beautyUI();},
  beautySkinHair(){calls.push('dye');},beautyApply(c,W,H){if(values.hair>.001)h.beautySkinHair(c,W,H);},
  RayHairStyle:{apply(_d,W,H,m,p){if(p.some(q=>q.curl>0))calls.push('style');return false;}},
  RayHairVolume:{apply(_d,W,H,m,p){if(p.some(q=>q.amount>0))calls.push('lift');return false;}},
  RayHairBangs:{apply(_d,W,H,m,p){calls.push('bangs:'+p.map(q=>[q.style,q.owner,q.length,q.side,q.face===face].join('/')).join());return false;}},
  document:{getElementById:id=>id==='beautyHair'?host:null,createElement:t=>d.node(t)}};
 h.window=h;vm.createContext(h);
 for(const f of ['hair-style.js','hair-volume.js','hair-bangs.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),h);
 return{h,host,values,calls,c:{getImageData:()=>({data:new Uint8ClampedArray(16)}),putImageData(){}}};
}

test('the Tạo mái controls sit in the hair section after Kiểu tóc, with five kinds, length and side',()=>{
 const{h,host,values}=editor();
 assert.deepEqual(host.children.map(n=>n.className),['row','ray-hair-style','ray-hair-bangs','row ray-hair-volume','hint','hint']);
 for(const [k,v] of Object.entries({hairBang:0,hairBangLen:.5,hairBangSide:0})){assert.equal(h.BEAUTY_DEFAULT[k],v,k);assert.equal(values[k],v,k);}
 assert.ok(h.BEAUTY_SLIDERS.some(([k,n,r])=>k==='hairBang'&&n==='Tạo mái'&&r==='hair'));
 assert.ok(h.beautyControls.some(c=>c.key==='hairBangLen'&&c.ready==='hair'));
 const box=host.children[2],kinds=box.querySelectorAll('.ray-bang-kinds button');assert.match(box.textContent,/Tạo mái/);
 assert.deepEqual(kinds.map(b=>b.textContent),['Không','Ngang','Thưa','Chéo','Rèm']);
 assert.deepEqual(kinds.map(b=>b.classList.contains('on')),[true,false,false,false,false],'Không lit at the start');
 assert.equal(box.querySelector('.ray-bang-len input').disabled,true,'length waits for a style');assert.equal(box.querySelector('.ray-bang-side button').disabled,true);
});

test('a kind chip draws the bangs last, after the dye, Kiểu tóc and Tóc phồng; Đổi bên only for mái chéo',()=>{
 const{h,host,values,calls,c}=editor(),box=host.children[2],kinds=box.querySelectorAll('.ray-bang-kinds button'),len=box.querySelector('.ray-bang-len input'),side=box.querySelector('.ray-bang-side button');
 calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,[],'nothing to do with no bangs');
 kinds[1].fire('click');assert.equal(values.hairBang,1);assert.ok(calls.includes('queue'));assert.deepEqual(kinds.map(b=>b.classList.contains('on')),[false,true,false,false,false]);
 assert.equal(kinds[1].getAttribute('aria-pressed'),'true');assert.equal(len.disabled,false);assert.equal(side.disabled,true,'no side for mái ngang');
 calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,['bangs:1/0/0.5/0/true'],'bangs alone');
 len.value='0.8';len.fire('input');assert.equal(values.hairBangLen,.8);len.fire('dblclick');assert.equal(values.hairBangLen,.5,'double tap resets');
 kinds[3].fire('click');assert.equal(side.disabled,false,'chéo can switch sides');side.fire('click');assert.equal(values.hairBangSide,1);assert.ok(side.classList.contains('on'));
 values.hair=.5;values.hairCurl=.4;values.hairVolume=.6;calls.length=0;h.beautyApply(c,2,2);
 assert.deepEqual(calls.filter(x=>x!=='ui'),['dye','style','lift','bangs:3/0/0.5/1/true'],'dye, style, lift, then bangs, each once');
 kinds[4].fire('click');assert.equal(side.disabled,true,'rèm is symmetric');
 h.BEAUTY.peek=true;values.hair=0;values.hairCurl=0;values.hairVolume=0;calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,[],'compare view shows the original');
 h.BEAUTY.peek=false;kinds[0].fire('click');calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,[],'Không removes the bangs');assert.equal(len.disabled,true);
 h.BEAUTY.people=[];h.beautyUI();assert.ok(kinds.every(b=>b.disabled),'needs a recognised face');
});

test('the editor loads Tạo mái after Tóc phồng, caches it offline and the Makeup Lab redraws for it',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),tpl=fs.readFileSync(path.join(__dirname,'../source/editor/index.template.html'),'utf8');
 const sw=fs.readFileSync(path.join(__dirname,'../dist/sw.js'),'utf8'),lab=fs.readFileSync(path.join(root,'makeup-lab-editor.js'),'utf8');
 for(const page of [html,tpl]){const at=f=>page.indexOf('<script src="'+f+'"></script>');
  assert.ok(at('hair-volume.js')>0&&at('hair-volume.js')<at('hair-bangs-core.js')&&at('hair-bangs-core.js')<at('hair-bangs.js')&&at('hair-bangs.js')<at('makeup-lab-core.js'));}
 for(const f of ['darkroom/hair-bangs-core.js','darkroom/hair-bangs.js'])assert.ok(sw.includes("'"+f+"'"),f);
 assert.match(lab,/v\.hairBang>\.001/);
});
