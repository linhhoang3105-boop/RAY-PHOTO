const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Volume=require('../dist/darkroom/hair-volume-core.js');
const root=path.join(__dirname,'../dist/darkroom');

// A head on a striped background: skin face oval, dark textured hair around it, vertical background lines.
const SKIN=[214,170,146],HAIR=[58,38,30];
function scene({W=240,H=300,faces=[{cx:.5,cy:.55,w:.3,h:.3}],hand=false,scale=1}={}){
 W*=scale;H*=scale;const d=new Uint8ClampedArray(W*H*4),MW=Math.round(W/2),MH=Math.round(H/2);
 const m={width:MW,height:MH,hair:new Uint8Array(MW*MH),skin:new Uint8Array(MW*MH),foreground:new Uint8Array(MW*MH),hairOwners:faces.length>1?new Uint8Array(MW*MH):undefined};
 const at=(px,py)=>{for(let f=0;f<faces.length;f++){const g=faces[f],ex=(px-g.cx*W)/(.5*g.w*W),ey=(py-g.cy*H)/(.5*g.h*H),r=Math.hypot(ex,ey);
   if(r<1)return{kind:'skin',f};if(r<2&&ey<.6)return{kind:'hair',f,t:Math.atan2(ex,-ey)};}return{kind:'bg'};};
 const handBox=hand?{x0:.5*W-.06*W,x1:.5*W+.06*W,y0:.55*H-.27*H,y1:.55*H-.24*H}:null,inHand=(x,y)=>handBox&&x>=handBox.x0&&x<handBox.x1&&y>=handBox.y0&&y<handBox.y1;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,p=at(x+.5,y+.5);let c;
  if(inHand(x,y))c=SKIN;else if(p.kind==='skin')c=SKIN;else if(p.kind==='hair'){const s=.75+.25*Math.sin(p.t*90);c=HAIR.map(v=>v*s);}else c=(Math.floor(x/(12*scale))%2?[176,188,170]:[120,132,116]);
  d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;}
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const k=y*MW+x,px=(x+.5)*W/MW,py=(y+.5)*H/MH,p=at(px,py);
  if(p.kind==='hair'){m.hair[k]=255;if(m.hairOwners)m.hairOwners[k]=p.f+1;}if(p.kind==='skin'&&!inHand(px,py))m.skin[k]=255;if(p.kind!=='bg')m.foreground[k]=255;}
 return{d,W,H,m,faces,handBox};
}
const people=(s,amount,only)=>s.faces.map((g,i)=>({g,owner:s.m.hairOwners?i+1:0,amount:only===undefined||only===i?amount:0}));
const dark=(d,W,x,y)=>{const i=(y*W+x)*4;return d[i]+d[i+1]+d[i+2]<300;};
function crownTop(d,W,H,x){for(let y=0;y<H;y++)if(dark(d,W,x,y))return y;return H;}
function radius(s,f,x,y){const g=s.faces[f];return Math.hypot((x+.5-g.cx*s.W)/(.5*g.w*s.W),(y+.5-g.cy*s.H)/(.5*g.h*s.H));}

test('zero amount, no people or no hair map leave the photo byte for byte',()=>{
 const s=scene(),before=s.d.slice();
 assert.equal(Volume.apply(s.d,s.W,s.H,s.m,people(s,0)),false);assert.deepEqual(s.d,before);
 assert.equal(Volume.apply(s.d,s.W,s.H,s.m,[]),false);assert.equal(Volume.apply(s.d,s.W,s.H,{width:1,height:1},people(s,1)),false);assert.deepEqual(s.d,before);
});

test('the crown rises with the slider while the face and the far background stay untouched',()=>{
 const base=scene(),top0=crownTop(base.d,base.W,base.H,base.W/2),tops=[];
 for(const amount of [.3,.6,1]){const s=scene(),before=s.d.slice();assert.equal(Volume.apply(s.d,s.W,s.H,s.m,people(s,amount)),true);
  tops.push(crownTop(s.d,s.W,s.H,s.W/2));
  let face=0,far=0;for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const r=radius(s,0,x,y),i=(y*s.W+x)*4,diff=Math.abs(s.d[i]-before[i])+Math.abs(s.d[i+1]-before[i+1])+Math.abs(s.d[i+2]-before[i+2]);
   if(r<1)face+=diff;if(r>2.7)far+=diff;}
  assert.equal(face,0,'face changed at '+amount);assert.equal(far,0,'background beyond the lifted hair changed at '+amount);}
 assert.ok(tops[0]<top0&&tops[1]<tops[0]&&tops[2]<tops[1],'crown top '+top0+' -> '+tops.join(','));
 const ay=.5*.3*base.H;assert.ok((top0-tops[2])/ay>.15&&(top0-tops[2])/ay<.35,'full lift '+(top0-tops[2])/ay+' of the face half-height');
});

test('the background is covered by the lifted hair, never stretched: straight lines stay straight',()=>{
 const s=scene(),before=s.d.slice();Volume.apply(s.d,s.W,s.H,s.m,people(s,1));
 // every changed pixel is either hair now or lies in the thin fringe that travels with the lifted hair (a few pixels)
 for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=(y*s.W+x)*4;if(s.d[i]===before[i]&&s.d[i+1]===before[i+1]&&s.d[i+2]===before[i+2])continue;
  const wasBg=radius(s,0,x,y)>=2||(y+.5-.55*s.H)/(.5*.3*s.H)>=.6,isHairish=s.d[i]+s.d[i+1]+s.d[i+2]<260;
  if(wasBg&&!isHairish){let near=false;for(let dy=-6;dy<=6&&!near;dy++)for(let dx=-6;dx<=6&&!near;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<s.W&&yy<s.H&&dark(s.d,s.W,xx,yy))near=true;}
   assert.ok(near,'background pixel '+x+','+y+' changed away from the hair edge');}}
});

test('a hand resting on the hair keeps its place even though the hair matte covers it',()=>{
 const s=scene({hand:true}),before=s.d.slice(),b=s.handBox,cx=Math.round(s.W/2);Volume.apply(s.d,s.W,s.H,s.m,people(s,1));
 const mid=(Math.round((b.y0+b.y1)/2)*s.W+cx)*4;for(let c=0;c<3;c++)assert.ok(Math.abs(s.d[mid+c]-before[mid+c])<=6,'hand centre moved');
 // the row just above the hand stays hair: the hand is not stretched upwards
 const above=((Math.floor(b.y0)-3)*s.W+cx)*4;assert.ok(s.d[above]+s.d[above+1]+s.d[above+2]<330,'hand pulled upwards');
});

test('only the chosen person is lifted and the other person’s hair stays where it is',()=>{
 const faces=[{cx:.3,cy:.55,w:.18,h:.24},{cx:.7,cy:.55,w:.18,h:.24}],s=scene({W:320,H:300,faces}),before=s.d.slice();
 assert.equal(Volume.apply(s.d,s.W,s.H,s.m,people(s,1,0)),true);
 let changedOwn=0,changedOther=0;for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=(y*s.W+x)*4;if(s.d[i]===before[i]&&s.d[i+1]===before[i+1]&&s.d[i+2]===before[i+2])continue;if(x<s.W/2)changedOwn++;else changedOther++;}
 assert.ok(changedOwn>200,'own hair lifted');
 const k=s.m;for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const mk=Math.floor(y*k.height/s.H)*k.width+Math.floor(x*k.width/s.W);if(k.hairOwners[mk]!==2)continue;const i=(y*s.W+x)*4;assert.deepEqual([...s.d.slice(i,i+3)],[...before.slice(i,i+3)],'other hair moved at '+x+','+y);}
 assert.ok(changedOther<changedOwn*.05,'other person barely touched: '+changedOther);
});

test('the same slider looks the same on the preview and on the full-size photo',()=>{
 const small=scene(),big=scene({scale:2});Volume.apply(small.d,small.W,small.H,small.m,people(small,.8));Volume.apply(big.d,big.W,big.H,big.m,people(big,.8));
 const a=crownTop(small.d,small.W,small.H,small.W/2)/small.H,b=crownTop(big.d,big.W,big.H,big.W/2)/big.H;assert.ok(Math.abs(a-b)<.012,a+' vs '+b);
});

test('the cached analysis never freezes the amount: renders repeat exactly',()=>{
 const run=amount=>{const s=scene();Volume.apply(s.d,s.W,s.H,s.m,people(s,amount));return s.d;};
 const one=run(1),half=run(.5),again=run(1);assert.notDeepEqual(one,half);assert.deepEqual(one,again);
});

test('the Tóc phồng slider sits in the hair section and lifts after the dye, also on its own',()=>{
 const calls=[],el=()=>({className:'',innerHTML:'',hidden:false,textContent:'',children:[],after(n){this.next=n;},addEventListener(t,f){(this.on||(this.on={}))[t]=f;},querySelector(q){return q==='input'?(this.input||(this.input=el())):q==='em'?(this.em||(this.em=el())):null;}});
 const host={...el(),inserted:[],insertBefore(n){this.inserted.push(n);},querySelector:()=>null};
 const values={hair:0,hairColor:'#794437'},h={BEAUTY:{values,people:[{g:{cx:.5,cy:.5,w:.3,h:.3},values}],maps:{width:2,height:2,hair:new Uint8Array(4)},peek:false,source:1},source:1,
  BEAUTY_DEFAULT:{hair:0},BEAUTY_SLIDERS:[['hair','Độ phủ màu tóc','hair']],beautyControls:[],clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
  beautySettings:()=>[values],beautyUI(){calls.push('ui');},queue(){},beautySetValue(k,v){values[k]=v;},
  beautySkinHair(){calls.push('dye');},beautyApply(c,W,H){if(values.hair>.001)h.beautySkinHair(c,W,H);},
  RayHairVolume:{apply(d,W,H,m,p){calls.push('lift:'+p.map(q=>q.amount+'/'+q.owner).join());return false;}},
  document:{getElementById:id=>id==='beautyHair'?host:null,createElement:el}};
 h.window=h;vm.createContext(h);vm.runInContext(fs.readFileSync(path.join(root,'hair-volume.js'),'utf8'),h);
 assert.equal(h.BEAUTY_DEFAULT.hairVolume,0);assert.equal(values.hairVolume,0);assert.ok(h.BEAUTY_SLIDERS.some(([k,n])=>k==='hairVolume'&&n==='Tóc phồng'));
 assert.equal(h.beautyControls.at(-1).key,'hairVolume');assert.equal(host.inserted.length,1);assert.match(host.inserted[0].innerHTML,/Tóc phồng/);
 const c={getImageData:()=>({data:new Uint8ClampedArray(16)}),putImageData(){}};
 calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,[],'nothing to do at zero');
 values.hairVolume=.6;calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,['lift:0.6/0'],'lift alone');
 values.hair=.5;calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,['dye','lift:0.6/0'],'dye first, lift once');
 h.BEAUTY.peek=true;values.hair=0;calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,[],'compare view shows the original');
});

test('the editor loads the hair volume after the dye and caches it for offline use',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),sw=fs.readFileSync(path.join(__dirname,'../dist/sw.js'),'utf8');
 const at=f=>html.indexOf('<script src="'+f+'"></script>');
 assert.ok(at('hair-editor.js')>0&&at('hair-editor.js')<at('hair-volume-core.js')&&at('hair-volume-core.js')<at('hair-volume.js')&&at('hair-volume.js')<at('makeup-lab-core.js'));
 for(const f of ['darkroom/hair-volume-core.js','darkroom/hair-volume.js'])assert.ok(sw.includes("'"+f+"'"),f);
});
