/* v268: Xoăn hippy waves over the head as plainly as in the lengths (person.top), and the dye reaches the hair's own shade
   (settings.shade) while a dark coat between the ends stays. Synthetic pictures only. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Style=require('../dist/darkroom/hair-style-core.js'),OldStyle=require('./fixtures/legacy/hair-style-core-v267.js'),Tone=require('../dist/darkroom/hair-tone-core.js'),OldTone=require('./fixtures/legacy/hair-tone-core-v267.js');
const W=300,H=300,CX=150,CY=110,AX=36,AY=46,RED=[{hair:1,hairColor:'#8a3b32'}];

// A head (held at `roll`) with long hair combed out from a middle parting; `blot` = {u,v,ru,rv,sure}: a place of near-black
// without the hair's brown, which the recognition took for hair with the given certainty.
function scene({roll=0,blot=null}={}){
 const c=Math.cos(roll),s=Math.sin(roll),d=new Uint8ClampedArray(W*H*4),MW=W/2,MH=H/2,m={width:MW,height:MH,hair:new Uint8Array(MW*MH),skin:new Uint8Array(MW*MH),foreground:new Uint8Array(MW*MH)};
 const uv=(x,y)=>[(x-CX)*c+(y-CY)*s,(y-CY)*c-(x-CX)*s],kind=(x,y)=>{const[u,v]=uv(x,y);if(Math.hypot(u/AX,v/AY)<1)return'skin';
  if((Math.hypot(u/AX,v/AY)<1.6&&v<0)||(Math.abs(u)<1.7*AX&&Math.abs(u)>.75*AX&&v>=0&&v<3*AY))return blot&&Math.hypot((u-blot.u)/blot.ru,(v-blot.v)/blot.rv)<1?'blot':'hair';
  return(Math.abs(u)<2.6*AX&&v>1.1*AY)||(Math.abs(u)<.5*AX&&v>0)?'cloth':'bg';};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=kind(x+.5,y+.5),[a,v]=uv(x+.5,y+.5),u=v<0?Math.hypot(a,v*AX/AY)*Math.sign(a):a,f=.6+.4*Math.cos(2*Math.PI*u/5),t=.85+.15*Math.sin(Math.floor(u/5)*2.39),i=(y*W+x)*4;
  d.set([...(k==='hair'?[104*f*t,60*f*t,36*f*t]:k==='blot'?[15+4*f,16+4*f,18+4*f]:k==='cloth'?[232,222,204]:k==='bg'?[150,160,140]:[226,186,166]),255],i);}
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const k=kind(2*x+1,2*y+1),j=y*MW+x;if(k==='hair')m.hair[j]=255;if(k==='blot')m.hair[j]=255*blot.sure;if(k==='skin')m.skin[j]=255;if(k!=='bg')m.foreground[j]=255;}
 const hw=Math.hypot(AX*c,AY*s),hh=Math.hypot(AX*s,AY*c),face=[];for(let i=0;i<478;i++){const a=i*2*Math.PI/478;face[i]={x:(CX+AX*Math.cos(a)*c-AY*Math.sin(a)*s)/W,y:(CY+AX*Math.cos(a)*s+AY*Math.sin(a)*c)/H};}
 face[10]={x:(CX+AY*s)/W,y:(CY-AY*c)/H};face[152]={x:(CX-AY*s)/W,y:(CY+AY*c)/H};
 return{d,m,kind,uv,face,g:{cx:CX/W,cy:CY/H,w:2*hw/W,h:2*hh/H}};
}
const curl=(s,o={},mark={},api=Style)=>{const d=s.d.slice();assert.equal(api.apply(d,W,H,s.m,[{g:s.g,owner:0,curl:.7,size:.5,from:0,to:1,...o,head:Style.headOf(s.face,W,H),join:true,...mark}]),true);return d;};
const KINDS=[{kind:'hippy',lockStep:.82},{kind:'hippy',size:-.4,lockStep:0},{loose:true},{kind:'lon',loose:true,size:.8},{curl:-.8}];

test('without the v268 mark every style comes out byte for byte as in v267',()=>{
 for(const roll of [0,-.8])for(const o of KINDS){const s=scene({roll});assert.deepEqual(curl(s,o),curl(s,o,{},OldStyle),JSON.stringify(o)+' '+roll);}
});

test('hippy waves are plain over the head too; the face stays',()=>{
 // the strands run round the head from the parting to the temples with one even brightness: how much lighter and darker the
 // bends are on that way, all the strands beside each other taken together, is the wave one sees there
 const bands=(s,a)=>{let e=0,n=0;for(const side of [-1,1]){const r=[];for(let q=.2;q<=1.3;q+=.02){let t=0,c=0;for(let z=1.1;z<1.5;z+=.01){const u=side*Math.sin(q)*z*AX,v=-Math.cos(q)*z*AY,x=CX+u*Math.cos(s.roll)-v*Math.sin(s.roll),y=CY+u*Math.sin(s.roll)+v*Math.cos(s.roll),i=(Math.floor(y)*W+Math.floor(x))*4;t+=a[i]+a[i+1]+a[i+2];c++;}r.push(t/c);}
   const mean=r.reduce((p,v)=>p+v,0)/r.length;for(const v of r){e+=(v/mean-1)**2;n++;}}return 100*Math.sqrt(e/n);};
 let now=0,old=0;for(const roll of [0,-.87,.66]){const s=Object.assign(scene({roll}),{roll});for(const lockStep of [.5,.82]){const a=curl(s,{kind:'hippy',size:.15,lockStep},{top:true});now+=bands(s,a);old+=bands(s,curl(s,{kind:'hippy',size:.15,lockStep}));
   let e=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const[u,v]=s.uv(x+.5,y+.5);if(Math.hypot(u/AX,v/AY)>.85)continue;const i=(y*W+x)*4;e+=Math.abs(a[i]-s.d[i]);n++;}assert.ok(e/n<.5,'the face: '+e/n);}}
 assert.ok(now>old*1.25,'over the head '+(now/6).toFixed(2)+'%, v267 '+(old/6).toFixed(2)+'%');
});

test('without the v268 mark the dye comes out byte for byte as in v267',()=>{
 for(const sure of [1,.5]){const s=scene({blot:{u:-1.2*AX,v:1.9*AY,ru:12,rv:22,sure}}),a=s.d.slice(),b=s.d.slice();Tone.apply(a,W,H,s.m,RED,[{g:s.g}]);OldTone.apply(b,W,H,s.m,RED,[{g:s.g}]);assert.deepEqual(a,b);}
});

test('the shade of the hair itself is dyed; a dark coat between the ends is not',()=>{
 const blot={u:-1.2*AX,v:1.9*AY,ru:12,rv:22},red=(s,a)=>{let q=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const[u,v]=s.uv(x+.5,y+.5);if(Math.hypot((u-blot.u)/blot.ru,(v-blot.v)/blot.rv)>.6)continue;const i=(y*W+x)*4;q+=a[i]-a[i+2];n++;}return q/n;};
 const dye=(sure,shade)=>{const s=scene({blot:{...blot,sure}}),a=s.d.slice();Tone.apply(a,W,H,s.m,RED.map(v=>({...v,shade})),[{g:s.g}]);return red(s,a);};
 assert.ok(dye(1,false)<6,'v267 left the shade black: '+dye(1,false));assert.ok(dye(1,true)>20,'now it is red: '+dye(1,true));assert.ok(dye(.55,true)<6,'the coat: '+dye(.55,true));
});

test('the panel marks a dye set now; a v267 draft is dyed as before',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../dist/darkroom/hair-tone.js'),'utf8'),seen=[],v={hair:.6,hairDye2:1,hairColor:'#8a3b32'},h={BEAUTY:{values:v,people:[{g:{},values:v}],maps:{hair:new Uint8Array(4)}},BEAUTY_DEFAULT:{},queue(){},beautySettings:()=>[v],beautyPalettes:[],beautyColors:[],beautySetValue(k,x){v[k]=x;},beautyUI(){},beautySkinHair(){},
  RayHairTone:{apply(_d,_w,_h,_m,s){seen.push(s[0].shade);return false;}},document:{getElementById:()=>null},setTimeout(){},clearTimeout(){}};h.window=h;vm.createContext(h);vm.runInContext(src,h);
 const c={getImageData:()=>({data:new Uint8ClampedArray(16)}),putImageData(){}};h.beautySkinHair(c,2,2);h.beautySetValue('hair',.7);h.beautySkinHair(c,2,2);assert.deepEqual(seen,[false,true]);
});
