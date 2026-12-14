const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Extend=require('../dist/darkroom/hair-extend-core.js');
const root=path.join(__dirname,'../dist/darkroom');

// A head with long hair hanging below the chin: skin oval face, a crown cap and two side curtains of vertical
// strands down to a given length, the last part of the hair (the tips) with a light band, on a soft background.
const SKIN=[226,186,166],TIP=[200,150,90];
function scene({W=240,H=480,len=4,faces=[{cx:.5,cy:.2,w:.3,h:.2}],hand=false,stray=false,scale=1}={}){
 W*=scale;H*=scale;const d=new Uint8ClampedArray(W*H*4),MW=Math.round(W/2),MH=Math.round(H/2);
 const m={width:MW,height:MH,hair:new Uint8Array(MW*MH),skin:new Uint8Array(MW*MH),foreground:new Uint8Array(MW*MH),hairOwners:faces.length>1?new Uint8Array(MW*MH):undefined};
 const str=5*scale;
 const at=(x,y)=>{for(let f=0;f<faces.length;f++){const g=faces[f],cx=g.cx*W,cy=g.cy*H,ax=.5*g.w*W,ay=.5*g.h*H,e=Math.hypot((x-cx)/ax,(y-cy)/ay),end=cy+len*ay;
   if(e<1)return{kind:'skin',f};if((e<1.6&&y<cy)||(Math.abs(x-cx)<1.6*ax&&Math.abs(x-cx)>.55*ax&&y>=cy-.3*ay&&y<end)||(e<1.6&&y<cy+ay))return{kind:'hair',f,end,ay,tip:y>end-.5*ay&&y<end-.3*ay};}
  if(stray&&x>.04*W&&x<.12*W&&y>.8*H&&y<.86*H)return{kind:'stray'};return{kind:'bg'};};
 const handBox=hand?{x0:.27*W,x1:.33*W,y0:.4*H,y1:.45*H}:null,inHand=(x,y)=>handBox&&x>=handBox.x0&&x<handBox.x1&&y>=handBox.y0&&y<handBox.y1;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,p=at(x+.5,y+.5);let c;
  if(inHand(x,y)||p.kind==='skin')c=SKIN;
  else if(p.kind==='hair'){if(p.tip)c=TIP;else{const f=.55+.45*Math.cos(2*Math.PI*x/str);c=[90*f,58*f,36*f];}}
  else if(p.kind==='stray')c=[70,45,30];
  else c=[196+20*Math.sin(x/(9*scale)),204,188+16*Math.sin(y/(13*scale))];
  d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;}
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const k=y*MW+x,px=(x+.5)*W/MW,py=(y+.5)*H/MH,p=at(px,py);
  if((p.kind==='hair'&&!inHand(px,py))||p.kind==='stray'){m.hair[k]=255;if(m.hairOwners&&p.kind==='hair')m.hairOwners[k]=p.f+1;}if(p.kind==='skin'||inHand(px,py))m.skin[k]=255;if(p.kind!=='bg')m.foreground[k]=255;}
 return{d,W,H,m,faces,handBox,at};
}
const people=(s,amount,only)=>s.faces.map((g,i)=>({g:{...g,top:g.cy-g.h/2,bottom:g.cy+g.h/2},owner:s.m.hairOwners?i+1:0,amount:only===undefined||only===i?amount:0}));
const diff=(a,b,i)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
const isHair=(d,i)=>d[i]+d[i+1]+d[i+2]<330;
// the lowest hair row in a column, and the rows of the light tip band in it
function end(s,x){for(let y=s.H-1;y>=0;y--){const i=(y*s.W+x)*4;if(isHair(s.d,i)||(Math.abs(s.d[i]-TIP[0])<20&&Math.abs(s.d[i+2]-TIP[2])<20))return y;}return -1;}
function band(s,x){const rows=[];for(let y=0;y<s.H;y++){const i=(y*s.W+x)*4;if(Math.abs(s.d[i]-TIP[0])<16&&Math.abs(s.d[i+1]-TIP[1])<16&&Math.abs(s.d[i+2]-TIP[2])<16)rows.push(y);}return rows.length?{top:rows[0],h:rows.length}:null;}
// the eye distance the core uses without landmarks, and the column in the middle of the left curtain
const eyeD=s=>.44*s.faces[0].w*s.W,curtain=s=>Math.round(s.faces[0].cx*s.W-1.1*.5*s.faces[0].w*s.W);

test('zero amount, no people or no hair map leave the photo byte for byte',()=>{
 const s=scene(),before=s.d.slice();
 assert.equal(Extend.apply(s.d,s.W,s.H,s.m,people(s,0)),false);assert.deepEqual(s.d,before);
 assert.equal(Extend.apply(s.d,s.W,s.H,s.m,[]),false);assert.equal(Extend.apply(s.d,s.W,s.H,{width:1,height:1},people(s,1)),false);assert.deepEqual(s.d,before);
 assert.equal(Extend.extendMaps(s.m),s.m,'no stretch, the same maps');
});

test('the hair ends move down by the added length; the face, the hair above the chin and the sides stay',()=>{
 const base=scene(),x=curtain(base),e0=end(base,x),D=eyeD(base);let last=e0;
 for(const amount of [.25,.5,.8]){const s=scene(),before=s.d.slice();assert.equal(Extend.apply(s.d,s.W,s.H,s.m,people(s,amount)),true);
  const e=end(s,x),want=amount*Extend.MAXD*D;assert.ok(Math.abs(e-e0-want)<.15*want+3,'end moved '+(e-e0)+' for '+want.toFixed(1));assert.ok(e>last);last=e;
  const g=s.faces[0],chin=(g.cy+g.h/2)*s.H;let above=0,side=0;
  for(let y=0;y<s.H;y++)for(let x2=0;x2<s.W;x2++){const i=(y*s.W+x2)*4;if(y<chin)above+=diff(s.d,before,i);if(x2<.08*s.W||x2>.92*s.W)side+=diff(s.d,before,i);}
  assert.equal(above,0,'above the chin changed at '+amount);assert.equal(side,0,'the sides changed at '+amount);}
});

test('the ends move down whole: the tip band keeps its height and moves with the ends',()=>{
 const base=scene(),x=curtain(base),b0=band(base,x);
 const s=scene();Extend.apply(s.d,s.W,s.H,s.m,people(s,.6));const b1=band(s,x),moved=end(s,x)-end(base,x);
 assert.ok(b0&&b1,'tip band found');assert.ok(Math.abs(b1.h-b0.h)<=2,'band height '+b0.h+' -> '+b1.h);assert.ok(Math.abs(b1.top-b0.top-moved)<=3,'band moved '+(b1.top-b0.top)+' with the end '+moved);
});

test('the new lengths are the person’s own strands, not a smear',()=>{
 const s=scene(),x0=curtain(s);Extend.apply(s.d,s.W,s.H,s.m,people(s,.8));
 // across the stretched lengths the strand stripes still alternate light and dark
 const y=Math.round(.55*s.H);let lo=1e9,hi=0;for(let x=x0-6;x<=x0+6;x++){const i=(y*s.W+x)*4,l=s.d[i]+s.d[i+1]+s.d[i+2];lo=Math.min(lo,l);hi=Math.max(hi,l);}
 assert.ok(hi-lo>60,'strand contrast '+(hi-lo));
});

test('a hand on the hair keeps its place and stray hair-coloured spots on the clothes are left alone',()=>{
 const s=scene({hand:true,stray:true}),before=s.d.slice();Extend.apply(s.d,s.W,s.H,s.m,people(s,.6));
 const h=s.handBox;let hand=0,stray=0;
 for(let y=Math.ceil(h.y0)+1;y<h.y1-1;y++)for(let x=Math.ceil(h.x0)+1;x<h.x1-1;x++)hand+=diff(s.d,before,(y*s.W+x)*4);
 for(let y=Math.round(.8*s.H);y<.86*s.H;y++)for(let x=Math.round(.04*s.W);x<.12*s.W;x++)stray+=diff(s.d,before,(y*s.W+x)*4);
 assert.equal(hand,0,'hand changed');assert.equal(stray,0,'stray spot changed');
});

test('only the chosen person’s hair grows',()=>{
 const faces=[{cx:.27,cy:.2,w:.22,h:.16},{cx:.73,cy:.2,w:.22,h:.16}];
 const s=scene({W:400,faces}),before=s.d.slice();Extend.apply(s.d,s.W,s.H,s.m,people(s,.7,1));
 let left=0,right=0;for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=(y*s.W+x)*4;if(x<.48*s.W)left+=diff(s.d,before,i);if(x>.52*s.W)right+=diff(s.d,before,i);}
 assert.equal(left,0,'the other person changed');assert.ok(right>0);
});

test('the same slider looks the same on the preview and on the full-size photo',()=>{
 const rel=scale=>{const base=scene({scale}),x=curtain(base),e0=end(base,x),s=scene({scale});Extend.apply(s.d,s.W,s.H,s.m,people(s,.5));return(end(s,x)-e0)/s.H;};
 const a=rel(1),b=rel(2);assert.ok(Math.abs(a-b)<.012,'preview '+a.toFixed(3)+' vs full '+b.toFixed(3));
});

test('the hair map given to the effects after this one has the new lengths',()=>{
 const s=scene(),x=curtain(s);Extend.apply(s.d,s.W,s.H,s.m,people(s,.6));const e=end(s,x),m=Extend.extendMaps(s.m);
 assert.notEqual(m,s.m);assert.equal(m.width,s.m.width);const mx=Math.round((x+.5)*m.width/s.W-.5),row=y=>m.hair[Math.min(m.height-1,Math.floor(y*m.height/s.H))*m.width+mx];
 assert.ok(row(e-6)>127,'map has hair at the new end');assert.ok(s.m.hair[Math.floor((e-6)*m.height/s.H)*m.width+mx]<128,'the original map did not');
 assert.equal(row(e+12),0,'nothing below the new end');
});

// A small DOM for the adapters: enough HTML parsing for their own markup and the selectors they use.
function dom(){
 const node=(tag,attrs={})=>{const n={tagName:tag.toUpperCase(),attrs,children:[],parent:null,_text:'',value:attrs.value??'0',disabled:'disabled' in attrs,dataset:{},listeners:{},onclick:null,
  get className(){return this.attrs.class||'';},set className(v){this.attrs.class=v;},
  get classList(){const n=this;return{contains:c=>n.className.split(/\s+/).includes(c),toggle(c,on){const set=new Set(n.className.split(/\s+/).filter(Boolean));on?set.add(c):set.delete(c);n.className=[...set].join(' ');}};},
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('');},set textContent(v){this._text=String(v);this.children=[];},
  get innerHTML(){return this._html||'';},set innerHTML(h){this._html=h;this.children=[];parse(this,h);},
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
 const calls=[],values={hair:0,hairColor:'#794437'},maps={width:2,height:2,hair:new Uint8Array(4)},longer={width:2,height:2,hair:new Uint8Array([0,0,255,255])};
 const h={BEAUTY:{values,people:[{g:{cx:.5,cy:.3,w:.3,h:.3},face:[{x:.5,y:.5}],values}],maps,peek:false,busy:false,source:1},source:1,
  BEAUTY_DEFAULT:{hair:0},BEAUTY_SLIDERS:[['hair','Độ phủ màu tóc','hair']],beautyControls:[],clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
  beautySelectedReady:()=>({hair:true}),beautyUI(){for(const r of h.beautyControls){r.input.value=values[r.key];r.value.textContent=Math.round(values[r.key]*100);}},queue(){},beautySetValue(k,v){values[k]=v;h.beautyUI();},
  beautySkinHair(){calls.push('dye');},beautyApply(c,W,H){if(values.hair>.001)h.beautySkinHair(c,W,H);},
  RayHairExtend:{MAXD:3,apply(_d,W,H,m,p){calls.push('extend:'+p.map(q=>[q.amount,q.owner,!!q.face].join('/')).join());return p.some(q=>q.amount>0);},extendMaps:m=>m===maps?{...longer}:m},
  RayHairStyle:{apply(_d,W,H,m,p){calls.push('style:'+(m.hair[2]?'longer':'map'));return false;}},
  RayHairVolume:{apply(_d,W,H,m,p){calls.push('lift:'+(m.hair[2]?'longer':'map'));return false;}},
  document:{getElementById:id=>id==='beautyHair'?host:null,createElement:t=>d.node(t)}};
 h.window=h;vm.createContext(h);
 for(const f of ['hair-extend.js','hair-style.js','hair-volume.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),h);
 return{h,host,values,calls,maps,c:{getImageData:()=>({data:new Uint8ClampedArray(16)}),putImageData(){}}};
}

test('Nối tóc sits in the hair section after the colour, before Kiểu tóc and Tóc phồng, and reads in centimetres',()=>{
 const{h,host,values}=editor();
 assert.deepEqual(host.children.map(n=>n.className),['row','ray-hair-extend','ray-hair-style','row ray-hair-volume','hint','hint']);
 assert.equal(h.BEAUTY_DEFAULT.hairExtend,0);assert.equal(values.hairExtend,0);assert.ok(h.BEAUTY_SLIDERS.some(([k,n,r])=>k==='hairExtend'&&n==='Nối tóc'&&r==='hair'));
 const box=host.children[1],input=box.querySelector('input'),label=box.querySelector('em');assert.match(box.textContent,/Nối tóc/);assert.match(box.querySelector('p').textContent,/dưới cằm/);
 input.value='0.5';input.fire('input');assert.equal(values.hairExtend,.5);assert.equal(label.textContent,'+9 cm');
 input.value='1';input.fire('input');assert.equal(label.textContent,'+19 cm');
 input.value='0';input.fire('input');assert.equal(label.textContent,'0');
 h.BEAUTY.people=[];h.beautyUI();assert.equal(input.disabled,true,'needs a recognised face');
});

test('it runs after the dye and before Kiểu tóc and Tóc phồng, which get the hair map with the new lengths',()=>{
 const{h,values,calls,maps,c}=editor();
 calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,[],'nothing to do at zero');assert.equal(h.rayHairMaps(),maps);
 values.hairExtend=.6;calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,['extend:0.6/0/true'],'extension alone, with the face landmarks');
 const first=h.rayHairMaps();assert.notEqual(first,maps);assert.equal(first.hair[2],255);
 values.hairCurl=.5;values.hairVolume=.4;values.hair=.5;calls.length=0;h.beautyApply(c,2,2);
 assert.deepEqual(calls,['dye','extend:0.6/0/true','style:longer','lift:longer'],'dye, extension, style, lift, each once, on the longer hair');
 assert.equal(h.rayHairMaps(),first,'an unchanged longer map stays the same object (the effects after keep their analysis)');
 values.hairExtend=0;calls.length=0;h.beautyApply(c,2,2);assert.equal(h.rayHairMaps(),maps,'back to the photo’s own map');assert.deepEqual(calls,['dye','style:map','lift:map']);
 values.hairExtend=.6;values.hair=0;values.hairCurl=0;values.hairVolume=0;h.BEAUTY.peek=true;calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,[],'compare view shows the original');
});

test('the editor loads Nối tóc between the dye and Kiểu tóc, caches it offline and the Makeup Lab redraws for it',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),sw=fs.readFileSync(path.join(__dirname,'../dist/sw.js'),'utf8'),lab=fs.readFileSync(path.join(root,'makeup-lab-editor.js'),'utf8'),map=JSON.parse(fs.readFileSync(path.join(__dirname,'../source/module-map.json'),'utf8'));
 const at=f=>html.indexOf('<script src="'+f+'"></script>');
 assert.ok(at('hair-editor.js')>0&&at('hair-editor.js')<at('hair-extend-core.js')&&at('hair-extend-core.js')<at('hair-extend.js')&&at('hair-extend.js')<at('hair-style-core.js'));
 for(const f of ['darkroom/hair-extend-core.js','darkroom/hair-extend.js'])assert.ok(sw.includes("'"+f+"'"),f);
 assert.match(lab,/v\.hairExtend>\.001/);
 assert.ok(JSON.stringify(map).includes('dist/darkroom/hair-extend-core.js'));
 for(const f of ['hair-style.js','hair-volume.js'])assert.match(fs.readFileSync(path.join(root,f),'utf8'),/rayHairMaps\(\)/,f);
});
