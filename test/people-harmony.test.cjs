const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../dist/darkroom/people-harmony.js');
// Người giả: nền cũ xanh lá dính ở mép mềm, thân màu da/áo; chân bị mép ảnh gốc cắt ngang.
function person(W=80,Hh=120){
 const d=new Uint8ClampedArray(W*Hh*4);
 for(let y=0;y<Hh;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,dx=Math.abs(x-W/2),edge=W*.3;
  let a=dx<edge-3?255:dx<edge?Math.round(255*(edge-dx)/3):0;if(y<10)a=0;
  if(a>=250)d.set([200,150,120,a],i);else if(a)d.set([20,200,30,a],i);}
 return{d,W,H:Hh};
}
test('clean edges replace the old background colour in soft edges and fade a straight cut at the source border',()=>{
 const {d,W,H:Hh}=person(),before=d.slice(),out=H.cleanEdges(d,W,Hh,{radius:2});
 assert.ok(out.changed>0);assert.equal(out.sides.bottom,true);assert.equal(out.sides.top,false);
 for(let i=0;i<W*Hh;i++){const a=before[i*4+3];if(a>4&&a<248&&d[i*4+3]>0){assert.ok(d[i*4+1]<170,'edge pixel still green '+d[i*4+1]);assert.ok(d[i*4+3]<=a,'soft edge never grows');}}
 // Giữa thân người không đổi; hàng cuối (mép cắt) trong suốt, hàng giữa còn nguyên.
 const mid=(60*W+40)*4;assert.deepEqual([...d.slice(mid,mid+4)],[...before.slice(mid,mid+4)]);
 assert.equal(d[((Hh-1)*W+40)*4+3],0);assert.ok(d[((Hh-3)*W+40)*4+3]<before[((Hh-3)*W+40)*4+3]);
 assert.deepEqual(H.cleanEdges(new Uint8ClampedArray(8),3,3),{changed:0});
});
function flat(W,Hh,rgb,noise=0,seed=7){let s=seed;const r=()=>{s=(s*1103515245+12345)>>>0;return s/4294967296-.5;};const d=new Uint8ClampedArray(W*Hh*4);for(let i=0;i<W*Hh;i++){const n=noise*r();d.set([rgb[0]+n,rgb[1]+n,rgb[2]+n,255],i*4);}return d;}
test('harmony pulls a bright clean cutout partly toward a dim hazy grainy scene within safe limits',()=>{
 const W=64,Hh=64,p=new Uint8ClampedArray(W*Hh*4);
 for(let y=0;y<Hh;y++)for(let x=0;x<W;x++)p.set(x<32?[230,190,160,255]:[15,15,20,255],(y*W+x)*4);
 const scene=flat(W,Hh,[70,85,80],14),pm=H.measure(p,W,Hh,{alpha:true}),sm=H.measure(scene,W,Hh);
 assert.ok(sm.grain>pm.grain);const plan=H.plan(pm,sm,.65);
 assert.ok(plan.shift<0&&plan.shift>=-.12*.65);assert.ok(plan.contrast>=.8&&plan.contrast<1);assert.ok(plan.lift>0&&plan.lift<=.05);
 assert.ok(Math.abs(plan.da)<=.025&&Math.abs(plan.db)<=.025);assert.ok(plan.sat>=.75&&plan.sat<=1.1);assert.ok(plan.grain>0);
 const out=p.slice();H.apply(out,W,Hh,plan,{seed:3});
 const L=(d,i)=>H.oklab(d[i],d[i+1],d[i+2])[0],face=(10*W+10)*4,coat=(10*W+50)*4;
 assert.ok(L(out,face)<L(p,face),'bright face is dimmed');assert.ok(L(out,coat)>L(p,coat),'deep black is lifted into the haze');
 assert.ok(L(out,face)-L(out,coat)>.4,'person keeps its own contrast');
 assert.equal(H.plan(pm,sm,0),null);assert.equal(H.plan(null,sm,.6),null);
 const same=p.slice();H.apply(same,W,Hh,null);assert.deepEqual(same,p);
});
test('transparent pixels are untouched and the same seed gives the same grain',()=>{
 const W=16,Hh=16,p=flat(W,Hh,[120,110,100]);for(let i=0;i<W*Hh;i+=3)p[i*4+3]=0;
 const plan={pivot:.5,shift:.02,contrast:1,lift:0,da:0,db:0,sat:1,grain:3},a=p.slice(),b=p.slice();H.apply(a,W,Hh,plan,{seed:9});H.apply(b,W,Hh,plan,{seed:9});
 assert.deepEqual(a,b);for(let i=0;i<W*Hh;i+=3)assert.deepEqual([...a.slice(i*4,i*4+4)],[...p.slice(i*4,i*4+4)]);
});
test('whole-scene black point is used for the lift so a foreground person is not fogged by distant haze',()=>{
 const W=48,Hh=48,p=new Uint8ClampedArray(W*Hh*4);for(let i=0;i<W*Hh;i++)p.set(i%2?[220,180,150,255]:[10,10,12,255],i*4);
 const pm=H.measure(p,W,Hh,{alpha:true}),haze=H.measure(flat(W,Hh,[150,160,165],6),W,Hh),scene=H.measure((()=>{const d=flat(W,Hh,[150,160,165],6);for(let i=0;i<W*Hh;i+=4)d.set([8,8,10,255],i*4);return d;})(),W,Hh);
 assert.ok(H.plan(pm,haze,1,scene).lift<H.plan(pm,haze,1,haze).lift);
});
