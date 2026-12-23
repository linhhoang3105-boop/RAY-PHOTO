/* v222: kem nền dừng ở chân tóc. Mặt nạ da của AI (256 px) gọi chân tóc và tóc con là da, nên nền trùm lên tóc.
   Sát chân tóc, chính ảnh quyết định: điểm nào giống màu tóc thì ra khỏi mặt nạ da; giữa trán giữ nguyên. */
const{test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const{harness}=require('./fixtures/makeup-lab-dom.cjs');
const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const LIP_OUT=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185],LIP_IN=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];
const EYE_L=[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],EYE_R=[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466];
function mesh(){
 const m=Array.from({length:478},()=>({x:.5,y:.5,z:0})),set=(id,x,y)=>m[id]={x,y,z:0};
 OVAL.forEach((id,i)=>{const a=-Math.PI/2+2*Math.PI*i/OVAL.length;set(id,.5+.25*Math.cos(a),.50+.32*Math.sin(a));});
 function ring(ids,cx,cy,rx,ry,from,dir){ids.forEach((id,i)=>{const a=from+dir*2*Math.PI*i/ids.length;set(id,cx+rx*Math.cos(a),cy+ry*Math.sin(a));});}
 ring(EYE_L,.4,.42,.067,.024,Math.PI,-1);ring(EYE_R,.6,.42,.067,.024,0,1);ring(LIP_OUT,.5,.65,.10,.035,Math.PI,-1);ring(LIP_IN,.5,.65,.077,.011,Math.PI,-1);
 for(const [ids,cx]of [[[[70,63,105,66,107],[46,53,52,65,55]],.4],[[[336,296,334,293,300],[285,295,282,283,276]],.6]])for(let row=0;row<ids.length;row++)ids[row].forEach((id,i)=>set(id,cx-.07+i*.035,.365+row*.012-Math.sin(i/4*Math.PI)*.012));
 for(const[id,x,y]of[[1,.5,.52],[4,.5,.56],[5,.5,.54],[6,.5,.48],[9,.5,.35],[151,.5,.28],[50,.35,.56],[280,.65,.56],[117,.34,.51],[118,.36,.53],[346,.66,.51],[347,.64,.53],[168,.5,.43],[2,.5,.60],[94,.5,.57],[129,.47,.55],[358,.53,.55],[172,.33,.73],[397,.67,.73],[54,.33,.26],[284,.67,.26],[468,.4,.42],[473,.6,.42]])set(id,x,y);
 for(const[cx,ids]of[[.4,[469,470,471,472]],[.6,[474,475,476,477]]])ring(ids,cx,.42,.012,.012,0,1);
 return m;
}
const W=720,H=960,SKIN=[206,160,138],HAIR=[44,34,30],LINE=.235;
// Trán sáng, tóc tối phía trên chân tóc, ba sợi tóc con mảnh rủ xuống trán.
const BABY=[.42,.5,.58];
function setup(){
 const h=harness(),s=h.lab.state,c=h.canvas(W,H),x=c.getContext('2d');
 x.fillStyle=`rgb(${SKIN})`;x.fillRect(0,0,W,H);x.fillStyle=`rgb(${HAIR})`;x.fillRect(0,0,W,LINE*H);x.fillRect(0,0,.2*W,H);x.fillRect(.8*W,0,.2*W,H);
 x.strokeStyle='rgb(120,88,74)';x.lineWidth=2;for(const u of BABY){x.beginPath();x.moveTo(u*W,LINE*H);x.lineTo(u*W+3,(LINE+.045)*H);x.stroke();}
 const mask=(draw)=>{const m=h.canvas(W/2,H/2),g=m.getContext('2d');g.scale(.5,.5);g.fillStyle='#fff';draw(g);return m;};
 // AI: da lấn 1,8 % chiều cao lên tóc; tóc mềm dừng sớm hơn chân tóc thật
 const skin=g=>g.fillRect(.2*W,(LINE-.018)*H,.6*W,.6*H),hair=g=>{g.fillRect(0,0,W,(LINE-.018)*H);g.fillRect(0,0,.2*W,H);g.fillRect(.8*W,0,.2*W,H);};
 s.img=c;s.width=W;s.height=H;s.skinSeg={width:W/2,height:H/2,face:mask(skin),body:mask(skin),all:mask(skin),protection:h.canvas(W/2,H/2),hair:mask(hair),hairSoft:mask(hair),cover:h.canvas(W/2,H/2)};
 vm.runInContext('if(typeof rayEditingImage!=="undefined")rayEditingImage=state.img;',h.context);h.context.__m=mesh();h.context.__o=h.canvas(W,H);
 const alpha=(extra='')=>{h.context.__o.getContext('2d').clearRect(0,0,W,H);vm.runInContext(`(()=>{const f={id:'p',landmarks:__m,raw:__m,settings:makeDefaults()${extra}};paintSkinMaskInto(__o.getContext('2d',{willReadFrequently:true}),f,${W},${H},0,0,'face');})()`,h.context);
  const d=h.context.__o.getContext('2d').getImageData(0,0,W,H).data;return(u,v)=>d[(Math.round(v*H)*W+Math.round(u*W))*4+3]/255;};
 return{h,alpha};}
const mean=v=>v.reduce((s,x)=>s+x,0)/v.length,row=(a,v,us)=>mean(us.map(u=>a(u,v)));

test('the skin mask for foundation stops at the photographed hairline and leaves out baby hairs; the forehead stays covered',()=>{
 const{h,alpha}=setup(),a=alpha(),clear=[.45,.46,.47,.53,.54,.55];
 assert.ok(row(a,LINE-.012,clear)<.12,'on the hair just above the hairline '+row(a,LINE-.012,clear).toFixed(2));
 assert.ok(row(a,LINE+.08,clear)>.95,'middle of the forehead '+row(a,LINE+.08,clear).toFixed(2));assert.ok(a(.5,.52)>.95,'nose');
 const v=LINE+.018,on=mean(BABY.map(u=>{let m=1;for(let k=-1;k<=5;k++)m=Math.min(m,a(u+k/W,v));return m;})),off=row(a,v,clear);
 assert.ok(on<off-.15,'a baby hair '+on.toFixed(2)+' against the skin beside it '+off.toFixed(2));
 // the mask fades over the skin: no hard step in the last rows before the hair
 let step=0;for(let y=Math.round((LINE-.02)*H);y<(LINE+.1)*H;y++)step=Math.max(step,Math.abs(a(.46,y/H)-a(.46,(y+1)/H)));assert.ok(step<.25,'largest step '+step.toFixed(2));
 assert.deepEqual(h.errors,[]);
});
