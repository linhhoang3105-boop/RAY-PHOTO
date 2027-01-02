// v267: hair of a tilted head is styled along the head, and goes on behind a hand or an arm lying across it.
// (The panel's side of it is in hair-style.test.cjs.)
const {test}=require('node:test'),assert=require('node:assert/strict');
const Style=require('../dist/darkroom/hair-style-core.js'),Old=require('./fixtures/legacy/hair-style-core-v266.js');
const W=300,H=300,CX=150,CY=110,AX=36,AY=46,SKIN=[226,186,166],CLOTH=[232,222,204];

// A person in head coordinates (u to their left ear, v down), turned by `roll` around the face: an oval face and hair
// parted in the middle, combed round the head and hanging straight; `hand` lays a band of skin right across the right curtain, `tail` narrows that
// curtain to a tail on light clothes.
function scene({roll=0,hand=false,tail=false}={}){
 const c=Math.cos(roll),s=Math.sin(roll),d=new Uint8ClampedArray(W*H*4),MW=W/2,MH=H/2,m={width:MW,height:MH,hair:new Uint8Array(MW*MH),skin:new Uint8Array(MW*MH),foreground:new Uint8Array(MW*MH)};
 const uv=(x,y)=>[(x-CX)*c+(y-CY)*s,(y-CY)*c-(x-CX)*s],kind=(x,y)=>{const[u,v]=uv(x,y),e=Math.hypot(u/AX,v/AY);
  if(e<1)return'skin';if(hand&&u>.5*AX&&u<2.3*AX&&v>.75*AY&&v<1.25*AY)return'hand';
  if((e<1.6&&v<0)||(Math.abs(u)<(tail&&u>0&&v>AY?1.45:1.7)*AX&&Math.abs(u)>.75*AX&&v>=0&&v<3*AY))return'hair';
  return(Math.abs(u)<2.6*AX&&v>1.1*AY)||(Math.abs(u)<.5*AX&&v>0)?'cloth':'bg';};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=kind(x+.5,y+.5),[a,v]=uv(x+.5,y+.5),u=v<0?Math.hypot(a,v*AX/AY)*Math.sign(a):a,f=.6+.4*Math.cos(2*Math.PI*u/5),t=.85+.15*Math.sin(Math.floor(u/5)*2.39),i=(y*W+x)*4,q=k==='hair'?[84*f*t,56*f*t,40*f*t]:k==='cloth'?CLOTH:k==='bg'?[150,160,140]:SKIN;d.set([...q,255],i);}
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const k=kind(2*x+1,2*y+1),j=y*MW+x;if(k==='hair')m.hair[j]=255;if(k==='skin'||k==='hand')m.skin[j]=255;if(k!=='bg')m.foreground[j]=255;}
 const hw=Math.hypot(AX*c,AY*s),hh=Math.hypot(AX*s,AY*c),face=[];for(let i=0;i<478;i++){const a=i*2*Math.PI/478;face[i]={x:(CX+AX*Math.cos(a)*c-AY*Math.sin(a)*s)/W,y:(CY+AX*Math.cos(a)*s+AY*Math.sin(a)*c)/H};}
 face[10]={x:(CX+AY*s)/W,y:(CY-AY*c)/H};face[152]={x:(CX-AY*s)/W,y:(CY+AY*c)/H};
 return{d,m,kind,uv,face,g:{cx:CX/W,cy:CY/H,w:2*hw/W,h:2*hh/H},back:(a,u,v)=>{const x=CX+u*c-v*s-.5,y=CY+u*s+v*c-.5,x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0,at=(X,Y)=>{const i=(Y*W+X)*4;return a[i]+a[i+1]+a[i+2];};return(at(x0,y0)*(1-fx)+at(x0+1,y0)*fx)*(1-fy)+(at(x0,y0+1)*(1-fx)+at(x0+1,y0+1)*fx)*fy;}};
}
const entry=(s,o={},on=true)=>[{g:s.g,owner:0,curl:.8,size:.3,from:0,to:1,...o,...(on?{head:Style.headOf(s.face,W,H),join:true}:{})}];
const run=(s,o,on,api=Style)=>{const d=s.d.slice();assert.equal(api.apply(d,W,H,s.m,entry(s,o,on)),true);return d;};
const KINDS=[{kind:'hippy',lockStep:.8},{loose:true},{kind:'lon',size:.85,curl:1,loose:true},{curl:-.8}];

test('headOf: the centre, size and tilt of the head; no landmarks, no head',()=>{
 for(const deg of [0,38,-50]){const h=Style.headOf(scene({roll:deg*Math.PI/180}).face,W,H);assert.ok(Math.abs(h.roll*180/Math.PI-deg)<.01);assert.ok(Math.abs(h.cx*W-CX)<2&&Math.abs(h.cy*H-CY)<2,'centre');assert.ok(Math.abs(h.w*W-2*AX)<4&&Math.abs(h.h*H-2*AY)<4,'size '+h.w*W+' '+h.h*H);}
 assert.equal(Style.headOf(null,W,H),null);assert.equal(Style.headOf([],W,H),null);
});

test('without the v267 mark every style comes out byte for byte as in v266',()=>{
 for(const roll of [0,-.8])for(const o of KINDS){const s=scene({roll,hand:true});assert.deepEqual(run(s,o,false),run(s,o,false,Old),JSON.stringify(o)+' '+roll);}
});

test('a head held askew gets the waves of an upright one',()=>{
 const up=scene(),want=run(up,KINDS[0]);let now=0,old=0;
 for(const roll of [-.87,-.5,.66,.9]){const s=scene({roll}),off=a=>{let q=0,n=0;
   for(let v=-1.45*AY;v<-.2*AY;v+=2)for(let u=-1.5*AX;u<1.5*AX;u+=2){if(up.kind(CX+u,CY+v)!=='hair')continue;q+=Math.abs(s.back(a,u,v)-up.back(want,u,v));n++;}return q/n;};
  now+=off(run(s,KINDS[0]));old+=off(run(s,KINDS[0],false));}
 assert.ok(now<old*.9,'crown off the upright one: '+(now/4).toFixed(1)+', v266 '+(old/4).toFixed(1));
});

test('hair below a hand lying across it waves too; the hand itself stays',()=>{
 const s=scene({hand:true}),moved=(a,lo,hi)=>{let q=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const[u,v]=s.uv(x+.5,y+.5);if(u<1.1*AX||u>1.6*AX||v<lo*AY||v>hi*AY)continue;const i=(y*W+x)*4;q+=Math.abs(a[i]-s.d[i]);n++;}return q/n;};
 for(const o of KINDS.slice(0,2)){const now=run(s,o),old=run(s,o,false);assert.ok(moved(old,1.6,2.7)<1,'v266 left it straight');assert.ok(moved(now,1.6,2.7)>6,'below the hand: '+moved(now,1.6,2.7));assert.ok(moved(now,.9,1.1)<1,'the hand: '+moved(now,.9,1.1));}
});

test('a narrow tail never waves so far that the clothes show through it',()=>{
 const s=scene({hand:true,tail:true}),a=run(s,KINDS[2]);let light=0,n=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const[u,v]=s.uv(x+.5,y+.5);if(u<.95*AX||u>1.25*AX||v<1.5*AY||v>2.6*AY)continue;const i=(y*W+x)*4;n++;if(a[i]+a[i+1]+a[i+2]>380)light++;}
 assert.ok(n>300);assert.equal(light,0,light+' light pixels of '+n+' in the middle of the tail');
});
