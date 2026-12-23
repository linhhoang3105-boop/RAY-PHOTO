/* v222, four display faults on a backlit phone photo:
   1. the flash's skin work ran over the hairline            -> `skinEdge` on the light stage
   2. lifted / curled hair got stripes across its strands    -> limited stretch, strands drawn along the real ones
   3. waving or lifting flying hair bent the wall behind it  -> the thinner the hair, the less it is moved
   4. a purple ring round the lips                           -> skin is never turned past the film's hue (`skinEdge` too)
   Recipes saved before v222 have no skinEdge and must render as they did (light-hair-tone-veil checks the frozen engine). */
const {test}=require('node:test'),assert=require('node:assert/strict');
const Light=require('../dist/darkroom/light-recovery-core.js'),Style=require('../dist/darkroom/hair-style-core.js'),Volume=require('../dist/darkroom/hair-volume-core.js');
const copy=v=>JSON.parse(JSON.stringify(v)),mean=v=>v.reduce((s,x)=>s+x,0)/v.length;
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
const lab=(R,G,B)=>{const r=linear(R),g=linear(G),b=linear(B),l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return[.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];};

// ---- faults 1 and 4: the flash on a face with dark hair above it and skin round the lips that is pinker than the rest
const W=300,H=400,F={cx:.5,cy:.5,rx:.2,ry:.2},rect=(x,y,rx,ry,f=0)=>({adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:f});
const PINK=[118,84,82],SKIN=[122,92,74],HAIR=[46,36,31];// (hue of PINK 21 degrees, of SKIN 53; the flash turns skin towards 28)
const pink=(u,v)=>Math.hypot((u-.5)/.09,(v-.6)/.04)<1,hairline=.5-.2*.72;
function face(){const data=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const u=(x+.5)/W,v=(y+.5)/H,i=(y*W+x)*4,t=((x*13+y*7)%5)-2,person=Math.abs(u-.5)<.34&&v>.2;
 const c=!person?[235,230,220]:v<hairline&&v>.2||Math.abs(u-.5)>.2&&v<.7?HAIR:Math.hypot((u-F.cx)/F.rx,(v-F.cy)/F.ry)<1?(pink(u,v)?PINK:SKIN):[88,80,76];data.set([c[0]+t,c[1]+t,c[2]+t,255],i);}return{width:W,height:H,data};}
const plan={version:2,stage:'light',field:{cx:.5,cy:.5,rx:.6,ry:.8,angle:0,softness:.7},people:[{id:'p',permission:rect(.5,.6,.34,.4),ev:.9,confidence:.95,noise:.01,skinRegion:rect(.5,.5,.2,.2,.3),hairRegion:rect(.5,.2+(hairline-.2)/2,.34,(hairline-.2)/2,0),face:F}],
 sceneEV:0,flashEV:.35,maxEV:4,mode:'natural',warmth:0,brightnessEV:.4,material:'region',faceLight:1,skinTone:1,faceKey:1,restoreFirst:1,retouch:1,hairLight:0,hairTone:1,edge:1,halo:0,flash:.8,pop:0};
function flash(extra){const im=face(),p={...copy(plan),...extra};Light.setSource({k:JSON.stringify(extra)+Math.random()});Light.apply(im,p,{amount:1});return im.data;}
const average=(d,pick)=>{const s=[0,0,0];let n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(pick((x+.5)/W,(y+.5)/H)){const i=(y*W+x)*4;for(let c=0;c<3;c++)s[c]+=d[i+c];n++;}return s.map(v=>v/n);};
const hue=c=>{const l=lab(...c);return Math.atan2(l[2],l[1])*180/Math.PI;};

test('skinEdge is an optional 0-1 number of the light stage; 0 is the same as leaving it out',()=>{
 assert.equal(Light.validate({...plan,skinEdge:1}).skinEdge,1);assert.equal('skinEdge' in Light.validate(plan),false);
 for(const bad of [-.1,1.2,'1',NaN])assert.throws(()=>Light.validate({...plan,skinEdge:bad}));
 assert.ok(Buffer.from(flash({}).buffer).equals(Buffer.from(flash({skinEdge:0}).buffer)));
});

test('fault 1: the flash stays on the skin and off the hair at the hairline; the middle of the face is lit as before',()=>{
 const src=face().data,old=flash({}),now=flash({skinEdge:1}),band=(u,v)=>Math.abs(u-.5)<.08&&v>hairline-.03&&v<hairline-.005,mid=(u,v)=>Math.abs(u-.5)<.08&&v>.47&&v<.54,L=d=>mean(average(d,band)),far=d=>mean(average(d,(u,v)=>Math.abs(u-.5)<.08&&v>.23&&v<.27)),M=d=>mean(average(d,mid));
 // (the lamp in front of the face lights the hair beside it a little too: that part stays)
 const a=L(old)-far(old),b=L(now)-far(now);assert.ok(a>15,'the fixture shows the fault: '+a.toFixed(1));assert.ok(b<.75*a,'hair at the hairline over hair further up '+a.toFixed(1)+' -> '+b.toFixed(1));
 assert.ok(M(old)-M(src)>15,'the face is lit');assert.ok(Math.abs(M(now)-M(old))<2.5,'middle of the face '+M(old).toFixed(1)+' vs '+M(now).toFixed(1));
});

test('fault 4: skin that is already pinker than the film is not turned on to purple, other skin still turns to it',()=>{
 const at=(u,v)=>Math.hypot((u-.5)/.07,(v-.6)/.028)<1,rest=(u,v)=>Math.abs(u-.5)<.1&&v>.46&&v<.52,src=face().data,old=flash({}),now=flash({skinEdge:1});
 const h0=hue(average(src,at)),h1=hue(average(old,at)),h2=hue(average(now,at));
 assert.ok(h1<h0-3,'the fixture shows the fault: hue '+h0.toFixed(1)+' -> '+h1.toFixed(1));assert.ok(h2>h0-1.5,'hue round the lips '+h0.toFixed(1)+' -> '+h2.toFixed(1));
 assert.ok(Math.abs(hue(average(now,rest))-hue(average(old,rest)))<1.5&&hue(average(now,rest))<hue(average(src,rest))-5,'the rest of the face keeps the film colour');
});

// ---- faults 2 and 3: a head with a cap of hair; on its left a net of flying strands over a striped wall
const GW=480,GH=480,G={cx:.55,cy:.5,w:.3,h:.34},gx=G.cx*GW,gy=G.cy*GH,ax=.5*G.w*GW,ay=.5*G.h*GH;
const wall=x=>x%24<4?[196,184,150]:[240,228,196];
let seed=1;const noise=()=>{seed=seed*16807%2147483647;return seed/2147483647-.5;};
function head({net=true,grain=0,strands=0,sheen=false,cap:out=1.75}={}){
 seed=7;const d=new Uint8ClampedArray(GW*GH*4),m={width:GW/2,height:GH/2,hair:new Uint8Array(GW*GH/4),skin:new Uint8Array(GW*GH/4),foreground:new Uint8Array(GW*GH/4)},kind=new Uint8Array(GW*GH);
 for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const ex=(x+.5-gx)/ax,ey=(y+.5-gy)/ay,r=Math.hypot(ex,ey),i=(y*GW+x)*4,k=y*GW+x;let c=wall(x);
  const cap=r>=1&&r<out&&ey<1.1,fly=net&&!cap&&r>=1&&ex<-1&&ex>-2.6&&Math.abs(ey-.45)<.55;
  if(r<1){c=[214,172,148];kind[k]=1;}else if(cap){kind[k]=2;const w=strands?1-smooth(.3,.45,Math.hypot(ex-1.3,ey+.4)):0,s=(1+grain*noise())*(1-w)+w*(.78+.28*Math.sin((x*Math.sin(strands)-y*Math.cos(strands))*2*Math.PI/6));c=[62*s,42*s,33*s];if(sheen&&Math.hypot(ex-.9,ey+1.15)<.35){const q=1-smooth(.05,.35,Math.hypot(ex-.9,ey+1.15));c=c.map((v,j)=>v+(wall(1)[j]-v)*.75*q);}}
  else if(fly){kind[k]=3;if((y+Math.round(.35*x))%7<2)c=[70,48,38];}
  d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;}
 for(let y=0;y<GH/2;y++)for(let x=0;x<GW/2;x++){const q=kind[y*2*GW+x*2],k=y*GW/2+x;m.hair[k]=q>1?255:0;m.skin[k]=q===1?255:0;m.foreground[k]=q?255:0;}
 return{d,m,kind};}
function smooth(a,b,x){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
const changed=(s,before,pick)=>{let v=0,n=0;for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const k=y*GW+x;if(!pick(x,y,s.kind[k]))continue;const i=k*4;v+=(Math.abs(s.d[i]-before[i])+Math.abs(s.d[i+1]-before[i+1])+Math.abs(s.d[i+2]-before[i+2]))/3;n++;}return v/n;};
const flying=(x,y,k)=>k===3&&(x+.5-gx)/ax<-1.9&&(x+.5-gx)/ax>-2.5&&Math.abs((y+.5-gy)/ay-.45)<.4;

test('fault 3: waving or lifting leaves thin flying hair and the striped wall behind it in place',()=>{
 for(const [name,run] of [['wave',s=>Style.apply(s.d,GW,GH,s.m,[{g:G,owner:0,curl:.8,size:.3}])],['volume',s=>Volume.apply(s.d,GW,GH,s.m,[{g:G,owner:0,amount:1}])]]){
  const s=head(),before=s.d.slice();assert.equal(run(s),true,name);const net=changed(s,before,flying);assert.ok(net<(name==='wave'?12:6),name+': the net of strands moved by '+net.toFixed(1));}
 // the solid cap still moves
 const s=head(),before=s.d.slice();Volume.apply(s.d,GW,GH,s.m,[{g:G,owner:0,amount:1}]);let up=0;for(let y=0;y<GH;y++){const k=y*GW+Math.round(gx);if(s.d[k*4]<120&&before[k*4]>150)up++;}assert.ok(up/ay>.12,'the crown rises by '+(up/ay).toFixed(2));
});

test('fault 3: a smooth sheen on solid hair, near the wall in colour, is not taken for thin hair',()=>{
 const plain=head({net:false}),shiny=head({net:false,sheen:true}),top=s=>{const b=s.d.slice();Volume.apply(s.d,GW,GH,s.m,[{g:G,owner:0,amount:1}]);const x=Math.round(gx+.8*ax);let up=0;for(let y=0;y<GH/2;y++){const i=(y*GW+x)*4;if(s.d[i]<150&&b[i]>180)up++;}return up;};
 const a=top(plain),b=top(shiny);assert.ok(a>5);assert.ok(Math.abs(a-b)<=2,'lift over the sheen '+a+' vs '+b);
});

test('fault 2: the roots are stretched by at most about two times, so the grain of the hair does not become stripes',()=>{
 const s=head({net:false,grain:.5,cap:1.4});Volume.apply(s.d,GW,GH,s.m,[{g:G,owner:0,amount:1}]);let v=0,h=0;
 for(let y=Math.round(gy-1.3*ay);y<gy-1.04*ay;y++)for(let x=Math.round(gx-.3*ax);x<gx+.3*ax;x++){const i=(y*GW+x)*4;v+=Math.abs(s.d[i]-s.d[i+GW*4]);h+=Math.abs(s.d[i]-s.d[i+4]);}
 assert.ok(v/h>.62,'change along the lift against change across it '+(v/h).toFixed(2));
});

test('fault 2: clear strands that run their own way are combed along themselves, not across by the broad flow',()=>{
 // a patch of strands at an angle to the rest of the hair: combing it across wipes the strands out and leaves streaks
 const sharp=d=>{let a=0,n=0;for(let y=1;y<GH-1;y++)for(let x=1;x<GW-1;x++){if(Math.hypot((x+.5-gx)/ax-1.3,(y+.5-gy)/ay+.4)>.25)continue;const i=(y*GW+x)*4;a+=Math.hypot(d[i+4]-d[i-4],d[i+GW*4]-d[i-GW*4]);n++;}return a/n;};
 for(const angle of [110,130]){const s=head({net:false,grain:.4,cap:1.9,strands:angle*Math.PI/180}),a0=sharp(s.d);Style.apply(s.d,GW,GH,s.m,[{g:G,owner:0,curl:.6,size:.15}]);const a1=sharp(s.d);assert.ok(a1>.7*a0,'strand contrast at '+angle+' degrees '+a0.toFixed(1)+' -> '+a1.toFixed(1));}
});
