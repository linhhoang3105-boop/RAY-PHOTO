const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Style=require('../dist/darkroom/hair-style-core.js');
const root=path.join(__dirname,'../dist/darkroom');

// A head with long hair: skin oval face, a crown cap and two side curtains made of vertical strands (optionally
// wavy towards the ends), on a softly patterned background. `right` sets how far the right curtain reaches (in face half-widths);
// `part` combs the top away from a centre parting (strands left of it run down to the left, right of it down to the
// right, that much across per row at the top), `darkTop` makes the hair by the parting dark with hardly any strands
// showing (as a dark crown in a phone photo).
const SKIN=[226,186,166];
function scene({W=240,H=360,amp=0,right=1.6,part=0,darkTop=false,faces=[{cx:.5,cy:.2,w:.3,h:.2}],hand=false,scale=1}={}){
 W*=scale;H*=scale;const d=new Uint8ClampedArray(W*H*4),MW=Math.round(W/2),MH=Math.round(H/2);
 const m={width:MW,height:MH,hair:new Uint8Array(MW*MH),skin:new Uint8Array(MW*MH),foreground:new Uint8Array(MW*MH),hairOwners:faces.length>1?new Uint8Array(MW*MH):undefined};
 const lam=.17*H,str=5*scale,A=amp*.03*W;
 const at=(x,y)=>{for(let f=0;f<faces.length;f++){const g=faces[f],cx=g.cx*W,cy=g.cy*H,ax=.5*g.w*W,ay=.5*g.h*H,e=Math.hypot((x-cx)/ax,(y-cy)/ay);
   if(e<1)return{kind:'skin',f};if((e<1.6&&y<cy)||((x<cx?cx-x<1.6*ax:x-cx<right*ax)&&y>=cy-.3*ay&&y<cy+6*ay))return{kind:'hair',f,cx,cy,ax,ay};}return{kind:'bg'};};
 const handBox=hand?{x0:.31*W,x1:.39*W,y0:.48*H,y1:.54*H}:null,inHand=(x,y)=>handBox&&x>=handBox.x0&&x<handBox.x1&&y>=handBox.y0&&y<handBox.y1;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,p=at(x+.5,y+.5);let c;
  if(inHand(x,y)||p.kind==='skin')c=SKIN;
  else if(p.kind==='hair'){const k=Math.min(1,Math.max(0,(y-p.cy)/(2*p.ay))),yy=y+.5,I=yy>=p.cy?0:yy>=p.cy-p.ay?part*(p.cy-yy)**2/(2*p.ay):part*(p.ay/2+p.cy-p.ay-yy),
   xs=x-A*k*Math.sin(2*Math.PI*y/lam)+(x+.5<p.cx?-I:I),dk=darkTop&&yy<p.cy-.9*p.ay&&Math.abs(x+.5-p.cx)<.45*p.ax,f=dk?.8+.05*Math.cos(2*Math.PI*xs/str):.55+.45*Math.cos(2*Math.PI*xs/str),
   tone=dk?.45:.8+.2*Math.sin(Math.floor(xs/str)*2.39);c=[110*f*tone,70*f*tone,42*f*tone];}
  else c=[150+30*Math.sin(x/(9*scale)),160,140+20*Math.sin(y/(13*scale))];
  d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;}
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const k=y*MW+x,px=(x+.5)*W/MW,py=(y+.5)*H/MH,p=at(px,py);
  if(p.kind==='hair'){m.hair[k]=255;if(m.hairOwners)m.hairOwners[k]=p.f+1;}if(p.kind==='skin')m.skin[k]=255;if(p.kind!=='bg')m.foreground[k]=255;}
 return{d,W,H,m,faces,handBox,at};
}
const people=(s,curl,o={})=>s.faces.map((g,i)=>({g,owner:s.m.hairOwners?i+1:0,curl:o.only===undefined||o.only===i?curl:0,size:o.size??.5,from:o.from??0,to:o.to??1}));
// mean tilt of the strands away from vertical (degrees) over rows [y0,y1) of the hair: local structure tensors in
// small blocks, so blur and image size do not change it
function tilt(s,y0,y1){const B=Math.round(s.W/40),L=j=>s.d[j]+s.d[j+1]+s.d[j+2];let sum=0,n=0;
 for(let by=Math.round(y0*s.H);by+B<=Math.round(y1*s.H);by+=B)for(let bx=1;bx+B<s.W-1;bx+=B){let xx=0,yy=0,xy=0,ok=true;
  for(let y=by;y<by+B&&ok;y++)for(let x=bx;x<bx+B;x++){if(s.at(x+.5,y+.5).kind!=='hair'){ok=false;break;}const i=(y*s.W+x)*4,gx=L(i+4)-L(i-4),gy=L(i+s.W*4)-L(i-s.W*4);xx+=gx*gx;yy+=gy*gy;xy+=gx*gy;}
  if(ok){sum+=Math.abs(.5*Math.atan2(2*xy,xx-yy))*180/Math.PI;n++;}}
 return sum/n;}
const diff=(a,b,i)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
function faceAndFar(s,before){let face=0,far=0;const g=s.faces[0];for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=(y*s.W+x)*4,e=Math.hypot((x+.5-g.cx*s.W)/(.5*g.w*s.W),(y+.5-g.cy*s.H)/(.5*g.h*s.H));
 if(e<.9)face+=diff(s.d,before,i);if(x<.1*s.W||x>.9*s.W||y>.95*s.H)far+=diff(s.d,before,i);}return{face,far};}
function stats(s,a){let m=0,q=0,n=0;for(let y=Math.round(.4*s.H);y<.7*s.H;y++)for(let x=Math.round(.38*s.W);x<.62*s.W;x++){const i=(y*s.W+x)*4,l=a[i]+a[i+1]+a[i+2];m+=l;q+=l*l;n++;}m/=n;return{mean:m,sd:Math.sqrt(q/n-m*m)};}

test('no curl, no people or no hair map leave the photo byte for byte',()=>{
 const s=scene(),before=s.d.slice();
 assert.equal(Style.apply(s.d,s.W,s.H,s.m,people(s,0)),false);assert.equal(Style.apply(s.d,s.W,s.H,s.m,people(s,.0005)),false);
 assert.equal(Style.apply(s.d,s.W,s.H,s.m,[]),false);assert.equal(Style.apply(s.d,s.W,s.H,{width:1,height:1},people(s,1)),false);
 assert.equal(Style.apply(s.d,s.W,s.H,s.m,[{curl:1}]),false);assert.deepEqual(s.d,before);
});

test('Xoăn sóng bends straight strands more as the slider grows; face and far background stay untouched',()=>{
 const base=scene(),t0=tilt(base,.4,.7),tilts=[];
 for(const curl of [.4,.8,1]){const s=scene(),before=s.d.slice();assert.equal(Style.apply(s.d,s.W,s.H,s.m,people(s,curl)),true);tilts.push(tilt(s,.4,.7));
  const{face,far}=faceAndFar(s,before);assert.equal(face,0,'face changed at '+curl);assert.equal(far,0,'background far from the hair changed at '+curl);}
 assert.ok(t0<2,'straight to start with: '+t0);assert.ok(tilts[0]>6&&tilts[1]>tilts[0]*1.4&&tilts[2]>tilts[1],'tilt '+t0.toFixed(1)+' -> '+tilts.map(t=>t.toFixed(1)).join(','));
});

test('Duỗi tóc takes most of the waviness out and keeps the hair’s colour',()=>{
 const s=scene({amp:1}),before=s.d.slice(),w0=tilt(s,.4,.7);assert.ok(w0>20,'wavy to start with: '+w0);
 assert.equal(Style.apply(s.d,s.W,s.H,s.m,people(s,-1)),true);const w1=tilt(s,.4,.7);assert.ok(w1<w0*.5,'waviness '+w0.toFixed(1)+' -> '+w1.toFixed(1));
 const{face,far}=faceAndFar(s,before);assert.equal(face,0,'face changed');assert.equal(far,0,'far background changed');
 const a=stats(s,before),b=stats(s,s.d);assert.ok(Math.abs(b.mean-a.mean)<a.mean*.05,'hair brightness '+a.mean.toFixed(1)+' -> '+b.mean.toFixed(1));
 const half=scene({amp:1});Style.apply(half.d,half.W,half.H,half.m,people(half,-.5));const wh=tilt(half,.4,.7);assert.ok(wh<w0&&wh>w1,'half slider in between: '+wh.toFixed(1));
});

test('straightening hair that is already straight keeps its look (no doubled grain)',()=>{
 const s=scene(),before=s.d.slice();Style.apply(s.d,s.W,s.H,s.m,people(s,-1));
 const a=stats(s,before),b=stats(s,s.d);assert.ok(Math.abs(b.mean-a.mean)<a.mean*.03,'brightness '+a.mean.toFixed(1)+' -> '+b.mean.toFixed(1));
 assert.ok(Math.abs(b.sd-a.sd)<a.sd*.15,'contrast '+a.sd.toFixed(1)+' -> '+b.sd.toFixed(1));assert.ok(tilt(s,.4,.7)<2,'still straight');
});

test('Vùng xoăn: from the ends only leaves the upper hair, up to the middle leaves the ends',()=>{
 const ends=scene(),before=ends.d.slice();Style.apply(ends.d,ends.W,ends.H,ends.m,people(ends,1,{from:.7}));
 assert.ok(tilt(ends,.4,.55)<2,'upper hair curled: '+tilt(ends,.4,.55));assert.ok(tilt(ends,.6,.7)>15,'ends not curled: '+tilt(ends,.6,.7));
 let top=0;for(let y=Math.round(.1*ends.H);y<.35*ends.H;y++)for(let x=0;x<ends.W;x++)top+=diff(ends.d,before,(y*ends.W+x)*4);assert.equal(top,0,'crown changed');
 const upper=scene();Style.apply(upper.d,upper.W,upper.H,upper.m,people(upper,1,{to:.45}));
 assert.ok(tilt(upper,.25,.45)>12,'upper part not curled: '+tilt(upper,.25,.45));assert.ok(tilt(upper,.58,.7)<2,'ends curled: '+tilt(upper,.58,.7));
});

test('Cỡ lọn changes the waves and every setting renders the same again (cached analysis)',()=>{
 const run=(curl,size=.5)=>{const s=scene();Style.apply(s.d,s.W,s.H,s.m,people(s,curl,{size}));return s.d;};
 const small=run(1,.15),big=run(1,.85);assert.notDeepEqual(small,big);
 const one=run(1),half=run(.5),again=run(1),flat=run(-1),flatAgain=run(-1);assert.notDeepEqual(one,half);assert.deepEqual(one,again);assert.deepEqual(flat,flatAgain);
 assert.deepEqual(run(1,.15),small);
});

// how often the strands turn from leaning one way to the other down the hair, in a band of columns: signed tilt of
// the strands in thin row bands (local structure tensors), turns counted where it is clear (over 3°)
function turns(s,x0,x1,y0,y1){const B=3,L=j=>s.d[j]+s.d[j+1]+s.d[j+2];let n=0,sg=0;
 for(let by=Math.round(y0*s.H);by+B<=Math.round(y1*s.H);by+=B){let xx=0,yy=0,xy=0;
  for(let y=by;y<by+B;y++)for(let x=Math.round(x0*s.W);x<x1*s.W;x++){const i=(y*s.W+x)*4,gx=L(i+4)-L(i-4),gy=L(i+s.W*4)-L(i-s.W*4);xx+=gx*gx;yy+=gy*gy;xy+=gx*gy;}
  const v=.5*Math.atan2(2*xy,xx-yy)*180/Math.PI;if(Math.abs(v)<3)continue;if(sg&&Math.sign(v)!==sg)n++;sg=Math.sign(v);}
 return n;}

test('Cỡ lọn below 0 (down to -50, Siêu nhỏ) makes ever smaller waves for Sóng, Lọn to and Xoăn hippy; face and far background stay',()=>{
 const run=(kind,size)=>{const s=scene({scale:2}),before=s.d.slice();Style.apply(s.d,s.W,s.H,s.m,people(s,1,{size}).map(p=>({...p,kind})));return{s,before};};
 for(const kind of['','lon','hippy']){
  const n=size=>{const{s}=run(kind,size);return turns(s,.3,.42,.35,.78)+turns(s,.58,.7,.35,.78);},n0=n(0),n5=n(-.5);
  assert.ok(n5>1.8*n0,(kind||'Sóng')+': at -50 the strands turn '+n5+' times, at 0 '+n0);
  const{s,before}=run(kind,-.5),{face,far}=faceAndFar(s,before);assert.equal(face,0,(kind||'Sóng')+' face');assert.equal(far,0,(kind||'Sóng')+' far background');
  assert.deepEqual(run(kind,-.9).s.d,s.d,'below -50 it stays at -50');}
});

test('a hand resting on the hair keeps its place for waves and for straightening',()=>{
 for(const [amp,curl] of [[0,1],[1,-1]]){const s=scene({hand:true,amp}),before=s.d.slice(),b=s.handBox;Style.apply(s.d,s.W,s.H,s.m,people(s,curl));
  let worst=0;for(let y=Math.ceil(b.y0)+2;y<b.y1-2;y++)for(let x=Math.ceil(b.x0)+2;x<b.x1-2;x++)worst=Math.max(worst,diff(s.d,before,(y*s.W+x)*4));
  assert.ok(worst<=6,'hand changed by '+worst+' at curl '+curl);}
});

test('only the chosen person’s hair changes',()=>{
 const faces=[{cx:.28,cy:.2,w:.2,h:.16},{cx:.72,cy:.2,w:.2,h:.16}];
 for(const curl of [1,-1]){const s=scene({W:320,faces,amp:curl<0?1:0}),before=s.d.slice();assert.equal(Style.apply(s.d,s.W,s.H,s.m,people(s,curl,{only:0})),true);
  let own=0,other=0;for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=(y*s.W+x)*4;if(!diff(s.d,before,i))continue;if(x<s.W/2)own++;else other++;
   const k=s.m,mk=Math.floor(y*k.height/s.H)*k.width+Math.floor(x*k.width/s.W);assert.notEqual(k.hairOwners[mk],2,'other person’s hair changed at '+x+','+y);}
  assert.ok(own>2000,'own hair changed: '+own);assert.ok(other<own*.02,'other side barely touched: '+other);}
});

test('the same slider looks the same on the preview and on the full-size photo',()=>{
 const pair=(amp,curl)=>[1,2].map(scale=>{const s=scene({amp,scale}),w0=tilt(s,.4,.7);Style.apply(s.d,s.W,s.H,s.m,people(s,curl));return[w0,tilt(s,.4,.7)];});
 const [a,b]=pair(0,.8);assert.ok(a[1]/b[1]>.8&&a[1]/b[1]<1.25,'waves '+a[1].toFixed(1)+' vs '+b[1].toFixed(1));
 const [c,d]=pair(1,-1);assert.ok(c[1]<c[0]*.5&&d[1]<d[0]*.5,'straightening '+c.map(v=>v.toFixed(1))+' vs '+d.map(v=>v.toFixed(1)));
});

test('Lọn to theo nếp tóc: big S-curls along the strands, growing towards the ends; face and far background stay',()=>{
 const lon=(s,curl,o)=>people(s,curl,o).map(p=>({...p,kind:'lon'}));let last=0;
 for(const curl of [.5,1]){const s=scene(),before=s.d.slice();assert.equal(Style.apply(s.d,s.W,s.H,s.m,lon(s,curl)),true);
  const up=tilt(s,.3,.42),low=tilt(s,.55,.7);assert.ok(low>last*1.3&&low>15,'lower curls '+low.toFixed(1)+' at '+curl);assert.ok(low>up*1.15,'more curl at the ends: '+up.toFixed(1)+' vs '+low.toFixed(1));last=low;
  const{face,far}=faceAndFar(s,before);assert.equal(face,0,'face changed at '+curl);assert.equal(far,0,'background far from the hair changed at '+curl);
  const a=stats(s,before),b=stats(s,s.d);assert.ok(Math.abs(b.mean-a.mean)<a.mean*.09,'hair brightness (a sheen on the bends, no recolouring) '+a.mean.toFixed(1)+' -> '+b.mean.toFixed(1));}
 const run=kind=>{const s=scene();Style.apply(s.d,s.W,s.H,s.m,people(s,1).map(p=>({...p,kind})));return s.d;};
 assert.notDeepEqual(run('lon'),run(''),'not the same as Sóng');assert.deepEqual(run('lon'),run('lon'),'the same again');
 // hair that already waves keeps and deepens its own waves
 const w=scene({amp:.5}),w0=tilt(w,.55,.7);Style.apply(w.d,w.W,w.H,w.m,lon(w,1));assert.ok(tilt(w,.55,.7)>w0*1.6,'own waves '+w0.toFixed(1)+' -> '+tilt(w,.55,.7).toFixed(1));
 // a hand on the hair stays, and the preview looks like the full-size photo
 const h=scene({hand:true}),hb=h.handBox,hand0=h.d.slice();Style.apply(h.d,h.W,h.H,h.m,lon(h,1));let worst=0;
 for(let y=Math.ceil(hb.y0)+2;y<hb.y1-2;y++)for(let x=Math.ceil(hb.x0)+2;x<hb.x1-2;x++)worst=Math.max(worst,diff(h.d,hand0,(y*h.W+x)*4));assert.ok(worst<=6,'hand changed by '+worst);
 const [p1,p2]=[1,2].map(scale=>{const s=scene({scale});Style.apply(s.d,s.W,s.H,s.m,lon(s,.8));return tilt(s,.55,.7);});assert.ok(p1/p2>.8&&p1/p2<1.25,'preview '+p1.toFixed(1)+' vs full '+p2.toFixed(1));
});

test('Xoăn hippy: the photo’s own hair waves from the top of the head down (like Sóng, but starting at the crown); face, hand and background stay',()=>{
 const hip=(s,curl,o)=>people(s,curl,o).map(p=>({...p,kind:'hippy'}));
 // mean change over the hair cells in rows [y0,y1)
 const change=(s,before,y0,y1)=>{let t=0,n=0;for(let y=Math.round(y0*s.H);y<y1*s.H;y++)for(let x=0;x<s.W;x++){if(s.at(x+.5,y+.5).kind!=='hair')continue;t+=diff(s.d,before,(y*s.W+x)*4);n++;}return t/n;};
 const run=kind=>{const s=scene(),before=s.d.slice();assert.equal(Style.apply(s.d,s.W,s.H,s.m,people(s,.8).map(p=>({...p,kind}))),true);return{s,before};};
 const h=run('hippy'),w=run('');
 const{face,far}=faceAndFar(h.s,h.before);assert.equal(face,0,'face changed');assert.equal(far,0,'background far from the hair changed');
 // the waves start at the top of the head: the hair there moves far more than with Sóng (which takes the whole top
 // as roots and starts lower down) and its strands already turn
 const crown=change(h.s,h.before,0,.1),cw=change(w.s,w.before,0,.1);assert.ok(crown>2*cw&&crown>30,'crown '+crown.toFixed(1)+' vs Sóng '+cw.toFixed(1));
 const top=tilt(h.s,.12,.25),tw=tilt(w.s,.12,.25);assert.ok(top>1.5*tw&&top>18,'tilt at the top '+top.toFixed(1)+' vs Sóng '+tw.toFixed(1));
 // and the lengths wave about as much as with Sóng
 const t=tilt(h.s,.4,.7),tl=tilt(w.s,.4,.7);assert.ok(t>22&&t>.9*tl,'tilt of the lengths '+t.toFixed(1)+' vs Sóng '+tl.toFixed(1));
 const a=stats(h.s,h.before),b=stats(h.s,h.s.d);assert.ok(Math.abs(b.mean-a.mean)<a.mean*.09,'hair brightness (the photo’s own hair, bent) '+a.mean.toFixed(1)+' -> '+b.mean.toFixed(1));
 assert.deepEqual(run('hippy').s.d,h.s.d,'the same again');assert.notDeepEqual(h.s.d,w.s.d,'not the same as Sóng');
 // a hand on the hair stays; the zone holds (only the ends); the other person stays
 const hd=scene({hand:true}),hb=hd.handBox,hand0=hd.d.slice();Style.apply(hd.d,hd.W,hd.H,hd.m,hip(hd,1));let worst=0;
 for(let y=Math.ceil(hb.y0)+2;y<hb.y1-2;y++)for(let x=Math.ceil(hb.x0)+2;x<hb.x1-2;x++)worst=Math.max(worst,diff(hd.d,hand0,(y*hd.W+x)*4));assert.ok(worst<=6,'hand changed by '+worst);
 const z=scene(),z0=z.d.slice();Style.apply(z.d,z.W,z.H,z.m,hip(z,.8,{from:.7}));assert.equal(change(z,z0,0,.1),0,'crown with Chỉ đuôi');assert.ok(change(z,z0,.6,.8)>20,'ends with Chỉ đuôi');
 const two=scene({faces:[{cx:.27,cy:.2,w:.22,h:.15},{cx:.73,cy:.2,w:.22,h:.15}]}),two0=two.d.slice();Style.apply(two.d,two.W,two.H,two.m,hip(two,.8,{only:0}));
 let right=0;for(let y=0;y<two.H;y++)for(let x=Math.ceil(two.W/2);x<two.W;x++)right+=diff(two.d,two0,(y*two.W+x)*4);assert.equal(right,0,'the other person');
 // the preview looks like the full-size photo
 const [p1,p2]=[1,2].map(scale=>{const s=scene({scale});Style.apply(s.d,s.W,s.H,s.m,hip(s,.8));return tilt(s,.4,.7);});assert.ok(p1/p2>.8&&p1/p2<1.25,'preview '+p1.toFixed(1)+' vs full '+p2.toFixed(1));
});

test('Xoăn hippy waves are not all in step: the hair parts into locks down its flow, each with its own phase (one swings out where the next swings in)',()=>{
 for(const scale of [1,2])for(const size of [.15,.5,.85]){
  const s=scene({scale}),g=people(s,.8)[0].g,box=Style._hairBox(s.W,s.H,s.m,g,0),BW=box.x1-box.x0+1,BH=box.y1-box.y0+1,src=new Uint8ClampedArray(BW*BH*4);
  for(let y=0;y<BH;y++)src.set(s.d.subarray(((y+box.y0)*s.W+box.x0)*4,((y+box.y0)*s.W+box.x1+1)*4),y*BW*4);
  const an=Style._analyse(src,BW,BH,box.x0,box.y0,s.W,s.H,s.m,g,0),b=Style._hippyLocks(an,size,0),{AW,AH,mine,ey,fh}=an,dl=Math.max(1,Math.round(.1*fh));
  // the lock coordinate (a lock per whole number) holds down the lengths and changes across them
  let along=0,across=0,n=0;const locks=new Set();
  for(let v=0;v+dl<AH;v++)for(let u=0;u+dl<AW;u++){const k=v*AW+u;if(ey[k]<1.3||mine[k]<.5||mine[k+dl]<.5||mine[k+dl*AW]<.5)continue;
   along+=Math.abs(b[k+dl*AW]-b[k]);across+=Math.abs(b[k+dl]-b[k]);n++;locks.add(Math.floor(b[k]));}
  assert.ok(n>100&&across>1.8*along,'locks run down the hair: across '+(across/n).toFixed(3)+' vs along '+(along/n).toFixed(3)+' at '+scale+'/'+size);
  assert.ok(locks.size>=3,'locks side by side '+locks.size+' at '+scale+'/'+size);
  assert.deepEqual(Style._hippyLocks(an,size,0),b,'the same again');assert.notDeepEqual(Style._hippyLocks(an,size,1),b,'another person has other locks');}
});

test('Xoăn hippy Kiểu chia lọn and Ra vào: the default is the look as before, each way of parting gives other locks, Đều puts them all in step',()=>{
 const run=o=>{const s=scene();Style.apply(s.d,s.W,s.H,s.m,people(s,.8).map(p=>({...p,kind:'hippy',...o})));return s.d;};
 const base=run({});
 assert.deepEqual(run({lockSeed:0,lockStep:.5}),base,'Kiểu 1, Vừa is the default');assert.deepEqual(run({lockStep:NaN,lockSeed:'x'}),base,'odd values fall back to the default');
 const seeds=[1,2,3].map(lockSeed=>run({lockSeed}));for(const d of seeds)assert.notDeepEqual(d,base,'another way of parting');
 assert.notDeepEqual(seeds[0],seeds[1]);assert.deepEqual(run({lockSeed:2}),seeds[1],'the same again');
 // Đều: every lock in the same step, so the way of parting makes no difference; Nhẹ and Mạnh differ from the default
 const even=run({lockStep:0});assert.deepEqual(run({lockStep:0,lockSeed:3}),even,'Đều ignores the parting');assert.notDeepEqual(even,base);
 assert.notDeepEqual(run({lockStep:.25}),base);assert.notDeepEqual(run({lockStep:1}),base);
 // every setting keeps the face and the far background
 for(const o of [{lockStep:0},{lockStep:1},{lockSeed:3,lockStep:1}]){const s=scene(),before=s.d.slice();Style.apply(s.d,s.W,s.H,s.m,people(s,.8).map(p=>({...p,kind:'hippy',...o})));
  const{face,far}=faceAndFar(s,before);assert.equal(face,0,'face '+JSON.stringify(o));assert.equal(far,0,'background '+JSON.stringify(o));}
 // Sóng and Lọn to do not use them
 for(const kind of ['','lon']){const r=o=>{const s=scene();Style.apply(s.d,s.W,s.H,s.m,people(s,.8).map(p=>({...p,kind,...o})));return s.d;};assert.deepEqual(r({lockSeed:2,lockStep:1}),r({}),kind||'Sóng');}
});

test('Xoăn hippy never folds the hair over itself: where two locks swing opposite ways across a narrow parting the shift eases out there (no swirl like an eye), elsewhere and on the face it stays as it was',()=>{
 // two locks of vertical strands, the shift across them a wave half a turn apart, parted over 3 cells at x=60
 const AW=120,AH=140,fh=100,N=AW*AH,mk=()=>{const dx=new Float32Array(N),dy=new Float32Array(N);for(let y=0;y<AH;y++)for(let x=0;x<AW;x++){const s=Math.max(-1,Math.min(1,(60-x)/1.5));dx[y*AW+x]=7*s*Math.sin(2*Math.PI*y/40);}return{dx,dy};};
 const folds=(dx,dy)=>{let n=0,lo=Infinity;for(let y=1;y<AH-1;y++)for(let x=1;x<AW-1;x++){const k=y*AW+x,a=(dx[k+1]-dx[k-1])/2,b=(dx[k+AW]-dx[k-AW])/2,c=(dy[k+1]-dy[k-1])/2,e=(dy[k+AW]-dy[k-AW])/2,d=(1-a)*(1-e)-b*c;if(d<0)n++;lo=Math.min(lo,d);}return{n,lo};};
 const f0=mk();assert.ok(folds(f0.dx,f0.dy).n>100,'the test field folds to begin with');
 const f=mk(),left=Style._unfold(f.dx,f.dy,AW,AH,fh);const after=folds(f.dx,f.dy);
 assert.equal(left,0);assert.equal(after.n,0);assert.ok(after.lo>=.19,'nowhere squeezed below a fifth: '+after.lo);
 // away from the parting the waves are as they were (full depth, untouched)
 for(let y=0;y<AH;y++)for(const x of[5,25,95,115])assert.equal(f.dx[y*AW+x],f0.dx[y*AW+x]);
 let peak=0;for(let y=0;y<AH;y++)peak=Math.max(peak,Math.abs(f.dx[y*AW+30]));assert.ok(peak>6.9,'the waves keep their depth: '+peak);
 // the face's skin keeps its shift exactly
 const keep=new Float32Array(N);for(let y=50;y<90;y++)for(let x=50;x<70;x++)keep[y*AW+x]=1;
 const g=mk();Style._unfold(g.dx,g.dy,AW,AH,fh,keep);for(let k=0;k<N;k++)if(keep[k]===1)assert.equal(g.dx[k],f0.dx[k]);
 // a shift that folds nowhere is left as it is
 const h=new Float32Array(N),v=new Float32Array(N);for(let y=0;y<AH;y++)for(let x=0;x<AW;x++)h[y*AW+x]=3*Math.sin(2*Math.PI*y/40);const h0=h.slice();
 assert.equal(Style._unfold(h,v,AW,AH,fh),0);assert.deepEqual(h,h0);
});
test('Xoăn hippy keeps the parting: each side waves on its own from the parting and the waves never cross it, also where the crown is dark and shows no strands',()=>{
 const s=scene({part:.7,darkTop:true}),before=s.d.slice(),g=s.faces[0],cx=g.cx*s.W,cy=g.cy*s.H,ax=.5*g.w*s.W,ay=.5*g.h*s.H;
 assert.equal(Style.apply(s.d,s.W,s.H,s.m,people(s,.8).map(p=>({...p,kind:'hippy'}))),true);
 const L=(a,j)=>a[j]+a[j+1]+a[j+2],top=cy-1.6*ay,y1=cy-.6*ay,hair=(x,y)=>s.at(x+.5,y+.5).kind==='hair';
 // mean change over the lower part of the top, in a band of columns: on the parting and a little to each side of it
 const change=(xc)=>{let t=0,n=0;for(let y=Math.round(top+.4*(y1-top));y<y1;y++)for(let x=Math.round(xc-2);x<xc+2;x++){if(!hair(x,y))continue;const i=(y*s.W+x)*4;t+=Math.abs(L(s.d,i)-L(before,i));n++;}return t/n;};
 const on=change(cx),beside=(change(cx-.6*ax)+change(cx+.6*ax))/2;
 assert.ok(beside>10&&on<.3*beside,'parting changed by '+on.toFixed(1)+', beside it '+beside.toFixed(1));
 // each side still lies combed away from the parting (strands left of it run down to the left, right of it to the right)
 const lean=(a,x0,x1)=>{let xy=0,n=0;for(let y=Math.round(top);y<y1;y++)for(let x=Math.round(x0);x<x1;x++){if(!hair(x,y))continue;const i=(y*s.W+x)*4,gx=L(a,i+4)-L(a,i-4),gy=L(a,i+s.W*4)-L(a,i-s.W*4);xy+=gx*gy;n++;}return xy/n;};
 const [l0,r0,l1,r1]=[before,s.d].flatMap(a=>[lean(a,cx-1.4*ax,cx-.15*ax),lean(a,cx+.15*ax,cx+1.4*ax)]);
 assert.ok(l0>0&&r0<0&&l1>.25*l0&&r1<.25*r0,'lean left '+l0.toFixed(0)+' -> '+l1.toFixed(0)+', right '+r0.toFixed(0)+' -> '+r1.toFixed(0));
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
 const calls=[],values={hair:0,hairColor:'#794437'},h={BEAUTY:{values,people:[{g:{cx:.5,cy:.3,w:.3,h:.3},values}],maps:{width:2,height:2,hair:new Uint8Array(4)},peek:false,busy:false,source:1},source:1,
  BEAUTY_DEFAULT:{hair:0},BEAUTY_SLIDERS:[['hair','Độ phủ màu tóc','hair']],beautyControls:[],clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
  beautySettings:()=>[values],beautySelectedReady:()=>({hair:true}),beautyUI(){calls.push('ui');},queue(){},beautySetValue(k,v){values[k]=v;h.beautyUI();},
  beautySkinHair(){calls.push('dye');},beautyApply(c,W,H){if(values.hair>.001)h.beautySkinHair(c,W,H);},
  RayHairStyle:{apply(_d,W,H,m,p){calls.push('style:'+p.map(q=>[q.curl,q.owner,q.size,q.from,q.to].join('/')).join());return false;}},
  RayHairVolume:{apply(_d,W,H,m,p){calls.push('lift:'+p.map(q=>q.amount).join());return false;}},
  document:{getElementById:id=>id==='beautyHair'?host:null,createElement:t=>d.node(t)}};
 h.window=h;vm.createContext(h);
 for(const f of ['hair-style.js','hair-volume.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),h);
 return{h,host,values,calls,c:{getImageData:()=>({data:new Uint8ClampedArray(16)}),putImageData(){}}};
}

const lum=(d,i)=>.299*d[i]+.587*d[i+1]+.114*d[i+2];
// a light on the left of the hair, with a bright window in the background: a white veil (the window behind the head
// lifts even the darkest strands) or a cool lilac cast. Mean colour (blue and green over red) and lightness of the
// hair left or right of the face, rows .4-.7
function lit(kind){const s=scene(),cx=s.faces[0].cx*s.W;for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=(y*s.W+x)*4,p=s.at(x+.5,y+.5);
  if(p.kind==='bg'&&x<.12*s.W&&y<.5*s.H){s.d[i]=244;s.d[i+1]=247;s.d[i+2]=250;continue;}
  if(p.kind!=='hair'||x>=cx)continue;if(kind==='veil')for(let c=0;c<3;c++)s.d[i+c]=s.d[i+c]*.45+.55*[238,242,246][c];else{s.d[i]*=.9;s.d[i+2]*=1.9;}}
 return s;}
function side(s,a,left){const g=s.faces[0],cx=g.cx*s.W,ax=.5*g.w*s.W;let r=0,b=0,L=0,n=0;for(let y=Math.round(.4*s.H);y<.7*s.H;y++)for(let x=0;x<s.W;x++){
  if(s.at(x+.5,y+.5).kind!=='hair'||(left?x>cx-1.15*ax:x<cx+1.15*ax))continue;const i=(y*s.W+x)*4;r+=a[i];b+=a[i+2];L+=lum(a,i);n++;}return{br:b/r,L:L/n};}
const hippy=(s,curl)=>people(s,curl).map(p=>({...p,kind:'hippy'}));

test('Xoăn hippy keeps the hair’s own colour under a light: the photo’s own hair is bent, nothing is drawn in another colour (no grey or lilac curls)',()=>{
 for(const kind of ['veil','cool']){const s=lit(kind),before=s.d.slice();Style.apply(s.d,s.W,s.H,s.m,hippy(s,.8));const i=side(s,before,true),o=side(s,s.d,true);
  assert.ok(Math.abs(o.br-i.br)<.07,kind+': colour (blue over red) '+i.br.toFixed(2)+' -> '+o.br.toFixed(2));
  if(kind==='veil')assert.ok(Math.abs(o.L-i.L)<.1*i.L,'the veil stays as in the photo: '+i.L.toFixed(0)+' -> '+o.L.toFixed(0));}
});

test('Xoăn hippy keeps the face clear: hair hanging over the face stays as in the photo (no pale smear over the skin), the skin never changes',()=>{
 for(const e0 of [.45,.62]){const s=scene(),g=s.faces[0],cx=g.cx*s.W,cy=g.cy*s.H,ax=.5*g.w*s.W,ay=.5*g.h*s.H,MW=s.m.width,MH=s.m.height,
   e=(x,y)=>Math.hypot((x-cx)/ax,(y-cy)/ay),inF=(x,y)=>e(x,y)>=e0&&e(x,y)<1&&x<cx-.25*ax&&y>cy-.6*ay;
  // strands over the left of the face, down from the hair beside it, hair in the map there
  for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){if(!inF(x+.5,y+.5))continue;const i=(y*s.W+x)*4,f=.55+.45*Math.cos(2*Math.PI*x/5);s.d[i]=93*f;s.d[i+1]=60*f;s.d[i+2]=36*f;}
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const px=(x+.5)*s.W/MW,py=(y+.5)*s.H/MH;if(inF(px,py)){s.m.hair[y*MW+x]=255;s.m.skin[y*MW+x]=0;}}
  const before=s.d.slice();Style.apply(s.d,s.W,s.H,s.m,hippy(s,.8));let a=0,na=0,b=0,nb=0,skin=0;
  for(let y=0;y<s.H;y++)for(let x=0;x<s.W;x++){const i=(y*s.W+x)*4,q=e(x+.5,y+.5),dd=diff(s.d,before,i);
   if(inF(x+.5,y+.5)&&q<.95){a+=dd;na++;}else if(q>1.05&&q<1.3&&x<cx-.25*ax&&y>cy-.6*ay){b+=dd;nb++;}
   else if(q<.9){let near=false;for(let j=-3;j<=3&&!near;j++)for(let k=-3;k<=3;k++)if(inF(x+.5+k,y+.5+j)){near=true;break;}if(!near)skin+=dd;}}
  a/=na;b/=nb;assert.ok(b>20&&a<.1*b,'hair over the face changed by '+a.toFixed(1)+', beside it '+b.toFixed(1)+' (from '+e0+')');assert.equal(skin,0,'skin changed (from '+e0+')');}
});

test('Sóng, Lọn to and Xoăn hippy keep the photo’s own fine strands: the combing smooths blotches, it does not smear the hair',()=>{
 // energy of the fine detail (second differences across the strands) in the hair, after over before
 const rough=(d,s)=>{let e=0;for(let y=Math.round(.4*s.H);y<.7*s.H;y++)for(let x=1;x<s.W-1;x++){if(s.at(x+.5,y+.5).kind!=='hair')continue;const i=(y*s.W+x)*4,q=2*lum(d,i)-lum(d,i-4)-lum(d,i+4);e+=q*q;}return e;};
 for(const kind of ['','lon','hippy'])for(const amp of [0,.5])for(const scale of [1,2]){const s=scene({amp,scale}),before=s.d.slice();Style.apply(s.d,s.W,s.H,s.m,people(s,.8).map(p=>({...p,kind})));
  const r=rough(s.d,s)/rough(before,s);assert.ok(r>.7&&r<1.6,(kind||'Sóng')+' fine detail '+r.toFixed(2)+' of the photo’s (amp '+amp+', scale '+scale+')');}
});

test('the Kiểu tóc controls sit in the hair section, after the colour and before Tóc phồng',()=>{
 const{h,host,values}=editor();
 assert.deepEqual(host.children.map(n=>n.className),['row','ray-hair-style','row ray-hair-volume','hint','hint']);
 for(const [k,v] of Object.entries({hairCurl:0,hairStraight:0,hairWave:.5,hairFrom:0,hairTo:1,hairLockSeed:0,hairLockStep:.5})){assert.equal(h.BEAUTY_DEFAULT[k],v,k);assert.equal(values[k],v,k);}
 assert.ok(h.BEAUTY_SLIDERS.some(([k,n])=>k==='hairCurl'&&n==='Xoăn sóng')&&h.BEAUTY_SLIDERS.some(([k,n])=>k==='hairStraight'&&n==='Duỗi tóc'));
 assert.deepEqual(h.beautyControls.map(c=>c.key+':'+c.ready),['hairWave:hair','hairLockStep:hair','hairFrom:hair','hairTo:hair','hairVolume:hair']);
 const box=host.children[1];assert.match(box.textContent,/Kiểu tóc/);assert.match(box.textContent,/Vùng xoăn/);
 assert.deepEqual(box.querySelectorAll('.ray-hair-waves button').map(b=>b.textContent),['Siêu nhỏ','Sóng nhỏ','Sóng lơi','Sóng to']);
 assert.deepEqual(box.querySelectorAll('.ray-hair-zones button').map(b=>b.textContent),['Tự nhiên','Nửa dưới','Chỉ đuôi'],'Sóng and Lọn to start by themselves at the chin');
 assert.equal(box.querySelector('.ray-hair-curl input').disabled,false,'enabled once the hair is ready');
});

test('one Thẳng ⟷ Xoăn slider: right curls, left straightens, and it runs after the dye and before Tóc phồng',()=>{
 const{h,host,values,calls,c}=editor(),box=host.children[1],curl=box.querySelector('.ray-hair-curl input'),label=box.querySelector('.ray-hair-curl em');
 calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,[],'nothing to do at zero');
 curl.value='0.7';curl.fire('input');assert.equal(values.hairCurl,.7);assert.equal(values.hairStraight,0);assert.equal(label.textContent,'Xoăn 70');
 calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,['style:0.7/0/0.5/0/1'],'style alone');
 curl.value='-0.4';curl.fire('input');assert.equal(values.hairCurl,0);assert.equal(values.hairStraight,.4);assert.equal(label.textContent,'Duỗi 40');
 values.hair=.5;values.hairVolume=.6;calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,['dye','style:-0.4/0/0.5/0/1','lift:0.6'],'dye, then style, then lift, each once');
 curl.value='0.003';curl.fire('input');assert.equal(values.hairCurl,0);assert.equal(values.hairStraight,0);assert.equal(label.textContent,'0');
 values.hairCurl=.5;h.BEAUTY.peek=true;values.hair=0;values.hairVolume=0;calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,[],'compare view shows the original');
});

test('wave and zone chips set the size and the stretch of hair, and light up',()=>{
 const{h,host,values,calls,c}=editor(),box=host.children[1],waves=box.querySelectorAll('.ray-hair-waves button'),zones=box.querySelectorAll('.ray-hair-zones button');
 assert.deepEqual(waves.map(b=>b.textContent),['Siêu nhỏ','Sóng nhỏ','Sóng lơi','Sóng to']);
 waves[1].fire('click');assert.equal(values.hairWave,.15);assert.equal(values.hairCurl,.6,'a wave chip starts the curl when it is off');
 assert.deepEqual(waves.map(b=>b.classList.contains('on')),[false,true,false,false]);
 // Siêu nhỏ: Cỡ lọn below 0, tiny waves (a hippie perm), down to -50 on the slider; the other sliders stay 0-100
 waves[0].fire('click');assert.equal(values.hairWave,-.4);assert.deepEqual(waves.map(b=>b.classList.contains('on')),[true,false,false,false]);
 calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,['style:0.6/0/-0.4/0/1']);
 const size=h.beautyControls.find(x=>x.key==='hairWave').input;assert.equal(size.attrs.min,'-0.5');
 size.value='-0.5';size.fire('input');assert.equal(values.hairWave,-.5);size.value='-0.9';size.fire('input');assert.equal(values.hairWave,-.5);
 values.hairWave=-.3;h.beautyUI();assert.equal(values.hairWave,-.3,'a size below 0 is kept');values.hairWave=-2;h.beautyUI();assert.equal(values.hairWave,.5,'out of range: back to Sóng lơi');
 const to=h.beautyControls.find(x=>x.key==='hairTo').input;assert.equal(to.attrs.min,'0');to.value='-0.3';to.fire('input');assert.equal(values.hairTo,0);values.hairTo=1;
 values.hairCurl=0;values.hairStraight=.8;waves[3].fire('click');assert.equal(values.hairWave,.85);assert.equal(values.hairCurl,.6);assert.equal(values.hairStraight,0);
 zones[2].fire('click');assert.equal(values.hairFrom,.7);assert.equal(values.hairTo,1);assert.deepEqual(zones.map(b=>b.classList.contains('on')),[false,false,true]);
 calls.length=0;h.beautyApply(c,2,2);assert.deepEqual(calls,['style:0.6/0/0.85/0.7/1']);
 const from=h.beautyControls.find(x=>x.key==='hairFrom').input;from.value='0.3';from.fire('input');assert.equal(values.hairFrom,.3);assert.ok(zones.every(b=>!b.classList.contains('on')),'custom stretch: no chip lit');
 h.BEAUTY.people=[];h.beautyUI();assert.ok(box.querySelector('.ray-hair-curl input').disabled&&waves.every(b=>b.disabled),'needs a recognised face');
});

test('Kiểu xoăn chips choose Sóng, Lọn to or Xoăn hippy and pass it to the core',()=>{
 const{h,host,values,c}=editor(),box=host.children[1],kinds=box.querySelectorAll('.ray-hair-kinds button'),on=()=>kinds.map(b=>b.classList.contains('on'));
 assert.deepEqual(kinds.map(b=>b.textContent),['Sóng','Lọn to','Xoăn hippy']);assert.equal(h.BEAUTY_DEFAULT.hairCurlKind,0);assert.deepEqual(on(),[false,false,false],'nothing lit while the curl is off');
 const seen=[];h.RayHairStyle.apply=(_d,W,H,m,p)=>{seen.push(p.map(q=>q.kind+':'+q.curl).join());return false;};
 kinds[1].fire('click');assert.equal(values.hairCurlKind,1);assert.equal(values.hairCurl,.6,'a kind chip starts the curl when it is off');assert.deepEqual(on(),[false,true,false]);
 h.beautyApply(c,2,2);kinds[0].fire('click');assert.equal(values.hairCurlKind,0);assert.deepEqual(on(),[true,false,false]);h.beautyApply(c,2,2);
 values.hairFrom=.7;kinds[2].fire('click');assert.equal(values.hairCurlKind,2);assert.deepEqual(on(),[false,false,true]);assert.equal(values.hairFrom,0,'hippy curls start at the roots');assert.equal(values.hairTo,1);h.beautyApply(c,2,2);
 assert.deepEqual(seen,['lon:0.6',':0.6','hippy:0.6']);
 values.hairCurl=0;kinds[2].fire('click');assert.equal(values.hairCurl,.6,'hippy starts as a loose perm');values.hairCurl=.6;
 values.hairCurl=0;values.hairStraight=.5;kinds[1].fire('click');assert.equal(values.hairCurl,.6);assert.equal(values.hairStraight,0,'from straightening to curls');
 h.BEAUTY.people=[];h.beautyUI();assert.ok(kinds.every(b=>b.disabled),'needs a recognised face');
});

test('a curl set by hand is the uneven kind (v258), a draft from before keeps the old one, and a preview already styled is not styled again',()=>{
 const{h,host,values,c}=editor(),box=host.children[1],kinds=box.querySelectorAll('.ray-hair-kinds button'),zones=box.querySelectorAll('.ray-hair-zones button'),curl=box.querySelector('.ray-hair-curl input'),seen=[];
 h.RayHairStyle.apply=(_d,W,H,m,p,out)=>{seen.push(p.map(q=>(q.kind||'song')+(q.loose?' loose':' old')).join());out.maps={hair:'moved'};return true;};
 assert.equal(h.BEAUTY_DEFAULT.hairCurl2,0);values.hairCurl=.6;delete values.hairCurl2;h.beautyUI();assert.equal(values.hairCurl2,0);assert.equal(zones[0].textContent,'Từ đỉnh','the old curl starts at the crown');
 h.beautyApply(c,2,2);assert.deepEqual(h.rayHairShaped(),{hair:'moved'});h.beautyApply(c,2,2);assert.deepEqual(seen,['song old'],'the same picture and the same style: kept');
 curl.value='0.7';curl.fire('input');assert.equal(values.hairCurl2,1);assert.equal(zones[0].textContent,'Tự nhiên');h.beautyApply(c,2,2);
 kinds[1].fire('click');h.beautyApply(c,2,2);kinds[2].fire('click');assert.equal(values.hairCurl2,0,'hippy keeps its own way');assert.equal(zones[0].textContent,'Từ đỉnh');h.beautyApply(c,2,2);
 kinds[0].fire('click');assert.equal(values.hairCurl2,1);curl.value='-0.5';curl.fire('input');assert.equal(values.hairCurl2,0);h.beautyApply(c,2,2);assert.deepEqual(seen,['song old','song loose','lon loose','hippy old','song old']);
 values.hairCurl=.6;values.hairStraight=0;values.hairCurl2=0;const size=h.beautyControls.find(x=>x.key==='hairWave').input;size.value='0.2';size.fire('input');assert.equal(values.hairCurl2,1,'a slider of the panel moves an old curl to the new way');
 curl.value='0';curl.fire('input');assert.equal(values.hairCurl2,0);h.beautyApply(c,2,2);assert.equal(h.rayHairShaped(),null,'no style: the plain maps');
});

test('a style set now is laid along the head (v267); an older draft keeps its look until a control of the panel is touched',()=>{
 for(const[row,i,old]of[['ray-hair-steps',3,{hairCurl:.6,hairCurlKind:2}],['ray-hair-locks',1,{hairCurl:.6,hairCurlKind:2}],['ray-hair-zones',1,{hairCurl:.6}],['ray-hair-waves',0,{hairStraight:.6}]]){
  const{h,host,values,c}=editor(),box=host.children[1],seen=[];h.RayHairStyle.apply=(_d,_w,_h,_m,p)=>{seen.push(p[0]);return false;};h.RayHairStyle.headOf=(face,W,H)=>({face,W,H,roll:-.9});
  h.BEAUTY.people[0].face='landmarks';assert.equal(h.BEAUTY_DEFAULT.hairHead,0);Object.assign(values,old);delete values.hairHead;h.beautyUI();
  h.beautyApply(c,2,2);assert.equal(values.hairHead,0);assert.ok(seen[0].curl&&!('head'in seen[0])&&!('join'in seen[0]),'as before v267');
  box.querySelectorAll('.'+row+' button')[i].fire('click');assert.equal(values.hairHead,3,row);h.beautyApply(c,2,2);assert.equal(seen.length,2);assert.equal(seen[1].join,true);assert.equal(seen[1].top,true);assert.equal(seen[1].full,true);assert.deepEqual({...seen[1].head},{face:'landmarks',W:2,H:2,roll:-.9});
  values.hairHead=1;h.beautyApply(c,2,2);assert.equal(seen[2].join,true);assert.ok(!('top'in seen[2]),'a v267 draft keeps its look');values.hairHead=2;h.beautyApply(c,2,2);assert.equal(seen[3].top,true);assert.ok(!('full'in seen[3]),'a v268 draft too');
  const curl=box.querySelector('.ray-hair-curl input');curl.value='0';curl.fire('input');assert.equal(values.hairHead,0,'no style, no mark');
 }
});

test('Kiểu chia lọn and Ra vào show for Xoăn hippy only, set the values, light up and reach the core',()=>{
 const{h,host,values,c}=editor(),box=host.children[1],kinds=box.querySelectorAll('.ray-hair-kinds button'),hip=box.querySelector('.ray-hair-hippy'),
  locks=box.querySelectorAll('.ray-hair-locks button'),steps=box.querySelectorAll('.ray-hair-steps button'),lit=list=>list.map(b=>b.classList.contains('on'));
 assert.deepEqual(locks.map(b=>b.textContent),['Kiểu 1','Kiểu 2','Kiểu 3','Kiểu 4']);assert.deepEqual(steps.map(b=>b.textContent),['Đều','Nhẹ','Vừa','Mạnh']);
 assert.match(hip.textContent,/Kiểu chia lọn/);assert.match(hip.textContent,/Ra vào/);
 h.beautyUI();assert.equal(hip.hidden,true,'hidden while the curl is off');
 kinds[1].fire('click');assert.equal(hip.hidden,true,'hidden for Lọn to');kinds[0].fire('click');assert.equal(hip.hidden,true,'hidden for Sóng');
 kinds[2].fire('click');assert.equal(hip.hidden,false,'shown for Xoăn hippy');
 assert.deepEqual(lit(locks),[true,false,false,false],'Kiểu 1 by default');assert.deepEqual(lit(steps),[false,false,true,false],'Vừa by default');
 const seen=[];h.RayHairStyle.apply=(_d,W,H,m,p)=>{seen.push(p.map(q=>q.kind+':'+q.lockSeed+'/'+q.lockStep).join());return false;};
 h.beautyApply(c,2,2);locks[2].fire('click');assert.equal(values.hairLockSeed,2);assert.deepEqual(lit(locks),[false,false,true,false]);
 steps[3].fire('click');assert.equal(values.hairLockStep,1);assert.deepEqual(lit(steps),[false,false,false,true]);h.beautyApply(c,2,2);
 steps[0].fire('click');assert.equal(values.hairLockStep,0);h.beautyApply(c,2,2);
 assert.deepEqual(seen,['hippy:0/0.5','hippy:2/1','hippy:2/0']);
 const ra=h.beautyControls.find(x=>x.key==='hairLockStep').input;ra.value='0.4';ra.fire('input');assert.equal(values.hairLockStep,.4);assert.ok(lit(steps).every(x=>!x),'custom Ra vào: no chip lit');
 ra.fire('dblclick');assert.equal(values.hairLockStep,.5,'double tap back to Vừa');
 values.hairCurl=0;h.beautyUI();assert.equal(hip.hidden,true,'hidden again with the curl off');
 h.BEAUTY.people=[];h.beautyUI();assert.ok(locks.every(b=>b.disabled)&&steps.every(b=>b.disabled),'needs a recognised face');
});

test('the editor loads the hair style between the dye and Tóc phồng, caches it offline and the Makeup Lab redraws for it',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),sw=fs.readFileSync(path.join(__dirname,'../dist/sw.js'),'utf8'),lab=fs.readFileSync(path.join(root,'makeup-lab-editor.js'),'utf8');
 const at=f=>html.indexOf('<script src="'+f+'"></script>');
 assert.ok(at('hair-editor.js')>0&&at('hair-editor.js')<at('hair-style-core.js')&&at('hair-style-core.js')<at('hair-style.js')&&at('hair-style.js')<at('hair-volume-core.js'));
 for(const f of ['darkroom/hair-style-core.js','darkroom/hair-style.js'])assert.ok(sw.includes("'"+f+"'"),f);
 assert.match(lab,/v\.hairCurl>\.001\|\|v\.hairStraight>\.001/);
});
