/* v258 "Nhuộm và uốn như tóc thật": the new dye (RayHairTone: scalp kept, light and shade kept, strands and glow coloured,
   nothing beside the hair), the uneven curls of Sóng and Lọn to (person.loose), the order curl then dye, and the drafts
   saved before, which keep RayHair and the old curls. Synthetic pictures only. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../dist/darkroom'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const Tone=require('../dist/darkroom/hair-tone-core.js'),Style=require('../dist/darkroom/hair-style-core.js');
const lum=(d,i)=>.299*d[i]+.587*d[i+1]+.114*d[i+2],smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const random=seed=>{let s=seed;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};};

// a head with long hair over a grey wall: a bare parting down the crown, hair light on one side and dark on the other,
// a white shirt between the ends, one thin loose strand out over the wall that the recognition left out
function head({W=360,H=480,cx=180,skinTop=true,brown=[120,70,44]}={}){
 const g={cx:cx/W,cy:.3,w:.3,h:.25},w=W>>1,h=H>>1,d=new Uint8ClampedArray(W*H*4),m={width:w,height:h,hair:new Uint8Array(w*h),skin:new Uint8Array(w*h),foreground:new Uint8Array(w*h)},rnd=random(7);
 const cy=g.cy*H,rx=.5*g.w*W,ry=.5*g.h*H,where=(x,y)=>{const ex=(x-cx)/rx,ey=(y-cy)/ry;
  if(Math.hypot(ex,ey)<1&&ey>-.75)return'face';
  if(Math.abs(ex)<=.5&&ey>0&&ey<1.4)return'neck';
  const cap=Math.hypot(ex/1.35,(ey+.1)/1.5)<1,falls=Math.abs(ex)<1.55-.12*smooth(0,4,ey)&&Math.abs(ex)>.5&&ey>-.2&&ey<3.6;
  if(cap||falls){if(cap&&skinTop&&ey<-.72&&ey>-1.35&&Math.abs(x-cx)<2.2)return'part';return'hair';}
  if(ey>1.1&&Math.abs(ex)<2.4)return'shirt';
  return'wall';};
 const strand=(x,y)=>{const t=(y-(cy+.2*ry))/(1.6*ry);return t>0&&t<1&&Math.abs(x-(cx+rx*(1.5+.55*t)))<1.6;};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;let k=where(x+.5,y+.5);if(k==='wall'&&strand(x+.5,y+.5))k='strand';
  const grain=6*(rnd()-.5),side=x<cx?1.35:.62,s=.75+.25*Math.cos(x*1.1+3*Math.sin(y/40));
  const c=k==='face'||k==='neck'?[224,176,150]:k==='part'?[196,150,126]:k==='hair'?brown.map(v=>v*side*s):k==='strand'?[150,88,52]:k==='shirt'?[238,238,240]:[186,188,190];
  d[i]=c[0]+grain;d[i+1]=c[1]+grain;d[i+2]=c[2]+grain;d[i+3]=255;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,p=where(x*2+1,y*2+1);if(p==='hair'||p==='part')m.hair[k]=255;if(p==='face'||p==='neck')m.skin[k]=255;if(p!=='wall')m.foreground[k]=255;}
 return{W,H,d,m,g,where:(x,y)=>{const k=where(x+.5,y+.5);return k==='wall'&&strand(x+.5,y+.5)?'strand':k;}};
}
const mean=(s,a,ok)=>{const o=[0,0,0];let n=0;for(let y=1;y<s.H-1;y++)for(let x=1;x<s.W-1;x++)if(ok(x,y)){const i=(y*s.W+x)*4;for(let c=0;c<3;c++)o[c]+=a[i+c];n++;}return o.map(v=>v/n);};
const change=(s,a,b,ok)=>{let e=0,n=0;for(let y=1;y<s.H-1;y++)for(let x=1;x<s.W-1;x++)if(ok(x,y)){const i=(y*s.W+x)*4;e+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);n++;}return e/3/n;};
const inside=(s,kind,r=3)=>(x,y)=>x>=r&&y>=r&&x<s.W-r&&y<s.H-r&&[[0,0],[r,0],[-r,0],[0,r],[0,-r]].every(([u,v])=>s.where(x+u,y+v)===kind);
const purple=c=>(c[2]-c[1])/Math.max(1,(c[0]+c[1]+c[2])/3);
const VIOLET=[{hair:.85,hairColor:'#9b83ad'}];

test('the parting keeps the skin while the hair beside it takes the dye',()=>{
 const s=head(),a=s.d.slice();assert.equal(Tone.apply(a,s.W,s.H,s.m,VIOLET,[{g:s.g}]),true);
 const part=(x,y)=>s.where(x,y)==='part'&&s.where(x-1,y)==='part'&&s.where(x+1,y)==='part',hair=inside(s,'hair');
 assert.ok(purple(mean(s,a,hair))>.2,'hair is violet: '+purple(mean(s,a,hair)));
 const p=mean(s,a,part);assert.ok(p[0]>p[2]+8,'the scalp is still skin: '+p.map(Math.round));assert.ok(purple(p)<.35*purple(mean(s,a,hair)),'only a trace of the dye there: '+purple(p));
 const b=s.d.slice();Tone.apply(b,s.W,s.H,s.m,[{hair:0,hairColor:'#9b83ad'}],[{g:s.g}]);assert.deepEqual(b,s.d,'strength 0 leaves the photo alone');
});
test('light and shade stay, the dark side is tinted instead of black',()=>{
 const s=head(),a=s.d.slice();Tone.apply(a,s.W,s.H,s.m,VIOLET,[{g:s.g}]);const hair=inside(s,'hair'),cx=s.g.cx*s.W,L=c=>.299*c[0]+.587*c[1]+.114*c[2];
 const light=mean(s,a,(x,y)=>x<cx-40&&hair(x,y)),dark=mean(s,a,(x,y)=>x>cx+40&&hair(x,y));
 assert.ok(L(light)>1.25*L(dark),'the light side stays lighter');assert.ok(purple(dark)>.2,'violet in the shade: '+purple(dark));assert.ok(L(dark)>25,'not black');
});
test('a loose strand is coloured; wall, face, neck and shirt are not',()=>{
 const s=head(),a=s.d.slice();Tone.apply(a,s.W,s.H,s.m,VIOLET,[{g:s.g}]);
 const strand=(x,y)=>s.where(x,y)==='strand'&&s.where(x-1,y)==='strand'&&s.where(x+1,y)==='strand';
 assert.ok(purple(mean(s,a,strand))>purple(mean(s,s.d,strand))+.25,'the strand left the orange: '+purple(mean(s,a,strand)));
 for(const [k,most,r]of [['wall',.6,7],['face',.6,7],['shirt',.6,7],['neck',1.2,3]])assert.ok(change(s,a,s.d,inside(s,k,r))<most,k+' '+change(s,a,s.d,inside(s,k,r)));
});
test('a lock lit orange by the sun is hair, a white stud between the ends is not',()=>{
 const s=head(),cx=s.g.cx*s.W,cy=s.g.cy*s.H,lit=(x,y)=>Math.hypot(x-(cx-68),(y-(cy+120))/1.6)<13&&s.where(x,y)==='hair',stud=(x,y)=>Math.hypot(x-(cx+70),y-(cy+150))<6;
 for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=(y*s.W+x)*4;if(lit(x,y)){s.d[i]=236;s.d[i+1]=128;s.d[i+2]=58;}else if(stud(x,y)){s.d[i]=236;s.d[i+1]=242;s.d[i+2]=250;}}
 const a=s.d.slice();Tone.apply(a,s.W,s.H,s.m,VIOLET,[{g:s.g}]);const core=(ok,r)=>(x,y)=>ok(x-r,y)&&ok(x+r,y)&&ok(x,y-r)&&ok(x,y+r);
 assert.ok(purple(mean(s,a,core(lit,5)))>.05&&purple(mean(s,s.d,core(lit,5)))<-.3,'lit lock '+purple(mean(s,a,core(lit,5))));assert.ok(purple(mean(s,a,core(stud,3)))<.12,'stud '+purple(mean(s,a,core(stud,3))));
});
test('a cream jumper seen through the ends keeps its colour, the strands over it take the dye',()=>{
 const s=head(),cx=s.g.cx*s.W,cy=s.g.cy*s.H,w=s.W>>1,open=(x,y)=>x>cx-78&&x<cx-34&&y>cy+138&&y<cy+196,lock=x=>((x%11)+11)%11<3;
 for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=(y*s.W+x)*4,k=s.where(x,y);if(k==='shirt'||open(x,y)&&!lock(x)){s.d[i]=236;s.d[i+1]=212;s.d[i+2]=182;}}
 const a=s.d.slice();Tone.apply(a,s.W,s.H,s.m,VIOLET,[{g:s.g}]);const at=ok=>(x,y)=>open(x-4,y-8)&&open(x+4,y+8)&&ok(x);
 const knit=at(x=>((x%11)+11)%11>=5&&((x%11)+11)%11<=8),strand=at(x=>((x%11)+11)%11===1);
 assert.ok(change(s,a,s.d,knit)<6,'jumper '+change(s,a,s.d,knit));assert.ok(purple(mean(s,a,strand))>.2,'strands '+purple(mean(s,a,strand)));
});
test('grey roots and orange ends meet in one colour',()=>{
 const s=head({skinTop:false}),W=s.W,cy=s.g.cy*s.H;for(let y=0;y<cy;y++)for(let x=0;x<W;x++)if(s.where(x,y)==='hair'){const i=(y*W+x)*4,l=lum(s.d,i);s.d[i]=l*1.02;s.d[i+1]=l;s.d[i+2]=l*.99;}
 const a=s.d.slice();Tone.apply(a,W,s.H,s.m,[{hair:.7,hairColor:'#a8683f'}],[{g:s.g}]);const hair=inside(s,'hair'),warm=c=>c[0]/Math.max(1,c[2]);
 const top=(x,y)=>y<cy-20&&hair(x,y),low=(x,y)=>y>cy+80&&hair(x,y);
 const before=Math.abs(Math.log(warm(mean(s,s.d,top))/warm(mean(s,s.d,low)))),after=Math.abs(Math.log(warm(mean(s,a,top))/warm(mean(s,a,low))));
 assert.ok(warm(mean(s,a,top))>1.6,'brown roots, not grey: '+warm(mean(s,a,top)));assert.ok(after<.45*before,before+' → '+after);
});
test('two people: each keeps their own colour, someone not dyed is left alone, hair without an owner is shared',()=>{
 const W=720,A=head(),B=head(),H=A.H,d=new Uint8ClampedArray(W*H*4),m={width:W>>1,height:H>>1};for(const n of ['hair','skin','foreground','hairOwners'])m[n]=new Uint8Array((W>>1)*(H>>1));
 for(const [s,o]of [[A,0],[B,360]]){for(let y=0;y<H;y++)d.set(s.d.subarray(y*360*4,(y+1)*360*4),(y*W+o)*4);for(let y=0;y<H>>1;y++)for(let x=0;x<180;x++){const j=y*180+x,k=y*(W>>1)+x+o/2;for(const n of ['hair','skin','foreground'])m[n][k]=s.m[n][j];if(s.m.hair[j])m.hairOwners[k]=o?2:1;}}
 const people=[{g:{...A.g,cx:A.g.cx/2,w:A.g.w/2}},{g:{...B.g,cx:.5+B.g.cx/2,w:B.g.w/2}}],s={W,H},hair=o=>(x,y)=>x>=o&&x<o+360&&inside(A,'hair')(x-o,y);
 const a=d.slice();Tone.apply(a,W,H,m,[{hair:.9,hairColor:'#9b83ad'},{hair:0,hairColor:'#ff0000'}],people);
 assert.ok(purple(mean(s,a,hair(0)))>.2);assert.ok(change(s,a,d,hair(360))<.05,'the neighbour is untouched');
 const b=d.slice();Tone.apply(b,W,H,m,[{hair:.9,hairColor:'#9b83ad'},{hair:.9,hairColor:'#3f8a5a'}],people);const q=mean(s,b,hair(360));
 assert.ok(purple(mean(s,b,hair(0)))>.2);assert.ok(q[1]>q[0]&&q[1]>q[2],'green: '+q.map(Math.round));
 // a stripe of the first person's hair whose owner is not known, between two dyed heads, is not left brown
 const n={...m,hairOwners:m.hairOwners.slice()};let cells=0;for(let y=150;y<200;y++)for(let x=52;x<55;x++){const k=y*(W>>1)+x;if(n.hair[k]){n.hairOwners[k]=0;cells++;}}assert.ok(cells>60);
 const c=d.slice();Tone.apply(c,W,H,n,[{hair:.9,hairColor:'#9b83ad'},{hair:.9,hairColor:'#3f8a5a'}],people);const stripe=(x,y)=>x>=104&&x<110&&y>=304&&y<396&&A.where(x,y)==='hair';assert.ok(purple(mean(s,c,stripe))>.18,'stripe '+purple(mean(s,c,stripe)));
});
test('the same picture twice gives the same pixels, another picture is looked at anew, a draft is close to the full one',()=>{
 const s=head(),run=(d,q)=>{const a=d.slice();Tone.apply(a,s.W,s.H,s.m,VIOLET,[{g:s.g}],q);return a;},a=run(s.d),b=run(s.d);assert.deepEqual(a,b);
 const e=s.d.slice();for(let i=0;i<e.length;i+=4)e[i]=Math.min(255,e[i]*1.2);assert.notDeepEqual(run(e),a);assert.deepEqual(run(s.d),a);
 assert.deepEqual(run(s.d,true),a,'small maps are not halved');
 const big={...s,m:{width:s.W*2,height:s.H*2}};for(const n of ['hair','skin','foreground']){const o=big.m[n]=new Uint8Array(s.W*s.H*4);for(let y=0;y<s.H*2;y++)for(let x=0;x<s.W*2;x++)o[y*s.W*2+x]=s.m[n][(y>>2)*(s.W>>1)+(x>>2)];}
 const full=s.d.slice(),draft=s.d.slice();Tone.apply(full,s.W,s.H,big.m,VIOLET,[{g:s.g}]);Tone.apply(draft,s.W,s.H,big.m,VIOLET,[{g:s.g}],true);assert.notDeepEqual(full,draft);assert.ok(change(s,full,draft,()=>true)<2.5,'draft '+change(s,full,draft,()=>true));
});

/* ---- curls ---- */
const curl=(s,o,out)=>{const a=s.d.slice();Style.apply(a,s.W,s.H,s.m,[{g:s.g,owner:0,curl:.7,kind:'',size:.5,from:0,to:1,...o}],out);return a;};
test('loose curls: straight at the crown, waving below the chin; face and wall stay, the old kinds do not change',()=>{
 const s=head({skinTop:false}),old=curl(s,{}),now=curl(s,{loose:1}),hair=inside(s,'hair'),cy=s.g.cy*s.H,fh=s.g.h*s.H;
 const top=(x,y)=>y<cy-.3*fh&&hair(x,y),low=(x,y)=>y>cy+.75*fh&&hair(x,y);
 assert.ok(change(s,now,s.d,low)>3,'waves below: '+change(s,now,s.d,low));assert.ok(change(s,now,s.d,top)<.35*change(s,now,s.d,low),'crown '+change(s,now,s.d,top));
 assert.ok(change(s,now,s.d,inside(s,'face',5))<.4);assert.ok(change(s,now,s.d,inside(s,'wall',9))<1.2,'wall '+change(s,now,s.d,inside(s,'wall',9)));assert.notDeepEqual(now,old);
 for(const o of [{kind:'hippy'},{curl:-.7}])assert.deepEqual(curl(s,{...o,loose:1}),curl(s,o),'hippy and straightening have no loose way');
 assert.notDeepEqual(curl(s,{kind:'lon',loose:1}),now);
});
test('out.maps carries the hair to where it lies after the style and leaves the given maps alone',()=>{
 const s=head({skinTop:false}),keep=s.m.hair.slice(),out={},with0=curl(s,{loose:1}),with1=curl(s,{loose:1},out);assert.deepEqual(with0,with1,'asking for the maps changes no pixel');
 assert.deepEqual(s.m.hair,keep);assert.notEqual(out.maps,s.m);assert.equal(out.maps.width,s.m.width);let moved=0,sum0=0,sum1=0;for(let k=0;k<keep.length;k++){if(out.maps.hair[k]!==keep[k])moved++;sum0+=keep[k];sum1+=out.maps.hair[k];}
 assert.ok(moved>40,'moved '+moved);assert.ok(Math.abs(sum1/sum0-1)<.12,'about as much hair as before '+sum1/sum0);
 const none={};const a=s.d.slice();Style.apply(a,s.W,s.H,s.m,[{g:s.g,owner:0,curl:0,size:.5,from:0,to:1}],none);assert.equal(none.maps,s.m,'nothing styled: the same maps');
});

/* ---- the panel ---- */
function editor(values={}){
 const calls=[],v={hair:0,hairColor:'#794437',...values},el=()=>{const h={};return{textContent:'',className:'',dataset:{},style:{},children:[],classList:{toggle(){}},append(){},insertBefore(){},querySelector:()=>el(),querySelectorAll:()=>[],closest:()=>null,addEventListener(t,f){(h[t]??=[]).push(f);},fire(t,e){for(const f of h[t]||[])f(e);}};};
 const host=el(),swatch={onclick(){v.hairColor='#6b466e';if(v.hair<=.001)v.hair=.55;}},box={oninput(){v.hairColor='#112233';if(v.hair<=.001)v.hair=.55;}};
 const h={BEAUTY:{values:v,people:[{g:{cx:.5,cy:.3,w:.3,h:.3},values:v}],maps:{hair:new Uint8Array(4),name:'photo'},source:1},source:1,BEAUTY_DEFAULT:{hair:0},queue(){calls.push('queue');},beautySettings:()=>[v],
  beautyPalettes:[{key:'hairColor',button:swatch},{key:'lipColor',button:{onclick(){}}}],beautyColors:[{key:'hairColor',input:box}],beautySetValue(k,x){v[k]=x;},beautyUI(){},beautySkinHair(){calls.push('skin '+v.hair);},
  RayHair:{apply(_d,W,H,m,s){calls.push('old '+s.map(q=>q.hair).join());}},RayHairTone:{apply(_d,W,H,m,s,p,quick){calls.push('new '+s.map(q=>q.hair).join()+' '+m.name+(quick?' draft':''));return true;}},
  document:{getElementById:()=>host,createElement:el},setTimeout:f=>{h.timer=f;return 1;},clearTimeout(){h.timer=null;}};
 h.window=h;vm.createContext(h);vm.runInContext(read('hair-editor.js'),h);calls.length=0;
 return{h,v,calls,swatch,box,host,load:()=>vm.runInContext(read('hair-tone.js'),h),draw:()=>{calls.length=0;h.beautySkinHair({getImageData:()=>({data:new Uint8ClampedArray(16)}),putImageData(){}},2,2);return calls.filter(c=>!c.startsWith('skin'));}};
}
test('a dye saved before v258 keeps the old engine; choosing or moving it takes the new one, after the styling',()=>{
 const e=editor({hair:.6});e.h.rayHairShaped=()=>e.h.shaped;
 const style=()=>{const s=e.h.beautySkinHair;e.h.beautySkinHair=(c,W,H)=>{s(c,W,H);e.calls.push('style');};};style();e.load();
 assert.equal(e.v.hairDye2,0);assert.equal(e.h.BEAUTY_DEFAULT.hairDye2,0);assert.deepEqual(e.draw(),['old 0.6','style'],'an old draft');
 e.h.beautySetValue('hair',.7);assert.equal(e.v.hairDye2,2);assert.deepEqual(e.draw(),['style','new 0.7 photo']);
 e.h.shaped={hair:new Uint8Array(4),name:'curled'};assert.deepEqual(e.draw(),['style','new 0.7 curled'],'on the hair where it lies after the curl');
 e.h.beautySetValue('hair',0);assert.equal(e.v.hairDye2,0);assert.deepEqual(e.draw(),['style']);
 e.swatch.onclick();assert.equal(e.v.hairDye2,2);assert.equal(e.v.hair,.55);e.h.beautySetValue('hair',0);e.box.oninput();assert.equal(e.v.hairDye2,2);assert.equal(e.v.hairColor,'#112233');
 e.h.beautySetValue('lip',.5);assert.equal(e.v.hairDye2,2,'other sliders do not touch it');
});
test('a draft of the dye while a style slider moves, the full one when it is let go',()=>{
 const e=editor({hair:.6,hairDye2:1});e.load();const style={type:'range',dataset:{},closest:q=>q.includes('ray-hair-style')},dye={type:'range',dataset:{beauty:'hair'},closest:()=>null};
 assert.deepEqual(e.draw(),['new 0.6 photo']);e.host.fire('input',{target:dye});assert.deepEqual(e.draw(),['new 0.6 photo'],'the dye itself needs no draft');
 e.host.fire('input',{target:style});assert.deepEqual(e.draw(),['new 0.6 photo draft']);e.calls.length=0;e.host.fire('change',{target:style});assert.deepEqual(e.calls,['queue']);assert.deepEqual(e.draw(),['new 0.6 photo']);
 e.host.fire('input',{target:style});e.h.timer();assert.deepEqual(e.draw(),['new 0.6 photo'],'a finger resting on the slider gets the full one too');
});
test('the page loads the new files in order and keeps them offline',()=>{
 const html=read('index.html'),sw=fs.readFileSync(path.join(__dirname,'../dist/sw.js'),'utf8'),at=f=>html.indexOf('<script src="'+f+'"></script>');
 assert.ok(at('hair-core.js')>0&&at('hair-tone-core.js')>at('hair-core.js'));assert.ok(at('hair-style.js')>0&&at('hair-tone.js')>at('hair-style.js')&&at('hair-tone.js')<at('hair-volume.js'));
 for(const f of ['hair-tone-core.js','hair-tone.js'])assert.ok(sw.includes("'darkroom/"+f+"'"),f);
});
