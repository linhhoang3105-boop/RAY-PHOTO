/* v203: son không lem, không nhận nhầm mặt.
   – Viền son là đường cong mượt qua 20 điểm môi (không gãy khúc), hai khóe miệng vẫn nhọn.
   – Điểm viền AI đặt lên da (nhân trung, nếp má, mặt nghiêng) được kéo về mép môi thật trước khi tô: dải da giữa
     viền AI và mép môi thật giữ nguyên màu da.
   – Son đỏ đậm (tô kiểu thấm màu) giữ được độ tươi của màu đã chọn, không xỉn thành nâu hồng.
   – "Mặt" nhận nhầm trên bàn tay (mắt sáng như má, miệng xa mắt bất thường) bị bỏ khi ảnh còn mặt thật. */
const{test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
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
const W=640,H=480,SKIN=[214,166,146];
// Ảnh môi thật: môi dưới đúng như mốc AI, môi trên mỏng hơn (mép trên thật thấp hơn viền AI ~0.6 bề dày môi).
function photo(h,lip,upperTop){const c=h.canvas(W,H),x=c.getContext('2d');x.fillStyle=`rgb(${SKIN})`;x.fillRect(0,0,W,H);
 x.fillStyle=`rgb(${lip})`;x.beginPath();x.ellipse(.5*W,.65*H,.10*W,.035*H,0,0,Math.PI);x.lineTo(.4*W,.65*H);x.ellipse(.5*W,.65*H,.10*W,upperTop*H,0,Math.PI,2*Math.PI);x.fill();return c;}
function setup(){const h=harness();h.context.__m=mesh();return{h,run:code=>vm.runInContext(code,h.context)};}
function paint(h,run,ctx,cfg){h.context.__p=ctx;run(`(()=>{const s=makeDefaults();Object.assign(s.lip,{enabled:true,intensity:82,shapeOnly:false,color:'#c21a2a',layout:'full',finish:'satin',edge:'auto'},${JSON.stringify(cfg||{})});renderLips(__p,${W},${H},{id:'p',landmarks:__m,raw:__m,settings:s});})()`);}
const px=(d,x,y)=>{const o=(Math.round(y*H)*W+Math.round(x*W))*4;return [d[o],d[o+1],d[o+2]];};

test('the lip line is a smooth curve through its 20 points with sharp mouth corners',()=>{
 const{run}=setup(),calls=run(`(()=>{const P=__m&&${JSON.stringify(LIP_OUT)}.map(i=>({x:__m[i].x*640,y:__m[i].y*480})),log=[],ctx={moveTo:(...a)=>log.push(['M',...a]),lineTo:(...a)=>log.push(['L',...a]),bezierCurveTo:(...a)=>log.push(['C',...a]),closePath:()=>log.push(['Z'])};pathLip(ctx,P);const few=[];pathLip({moveTo:()=>few.push('M'),lineTo:()=>few.push('L'),bezierCurveTo:()=>few.push('C'),closePath:()=>few.push('Z')},P.slice(0,6));return JSON.stringify({log,P,few});})()`);
 const{log,P,few}=JSON.parse(calls);
 assert.equal(log[0][0],'M');assert.deepEqual(log[0].slice(1),[P[0].x,P[0].y]);
 const curves=log.filter(c=>c[0]==='C');assert.equal(curves.length,20,'one curve per point');assert.equal(log.at(-1)[0],'Z');
 curves.forEach((c,i)=>{const end=P[(i+1)%20];assert.ok(Math.abs(c[5]-end.x)<1e-9&&Math.abs(c[6]-end.y)<1e-9,'passes through point '+(i+1)%20);});
 // corner 0: the curve leaving it starts straight towards point 1, the curve arriving ends straight from point 19
 const out=curves[0],into=curves[19],dir=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 assert.ok(Math.abs(dir(P[0],{x:out[1],y:out[2]})-dir(P[0],P[1]))<1e-6,'leaves the corner along the lip line');
 assert.ok(Math.abs(dir({x:into[3],y:into[4]},P[0])-dir(P[19],P[0]))<1e-6,'arrives at the corner along the lip line');
 // an incomplete outline falls back to straight segments
 assert.ok(!few.includes('C')&&few.includes('L'));
});

test('a lip point the AI put on skin is pulled onto the photographed lip edge; hand-placed points are left alone',()=>{
 const{h,run}=setup(),c=photo(h,'186,72,82',.020);h.context.__c=c.getContext('2d');
 const r=JSON.parse(run(`(()=>{const face={landmarks:__m,raw:__m},G=v4LipGeometry(face,${W},${H}),R=lipGateRef(__c,${W},${H},G,true),R0=lipGateRef(__c,${W},${H},G,false);
  return JSON.stringify({refined:R.refined,kept:R0.outer===G.outer&&!R0.refined,top:[G.outer[15].y,R.outer[15].y],up:[13,17].map(k=>[G.outer[k].y,R.outer[k].y]),bot:[G.outer[5].y,R.outer[5].y],c0:[G.outer[0].x,R.outer[0].x],c10:[G.outer[10].x,R.outer[10].x]});})()`));
 const edge=(.65-.020)*H;
 assert.equal(r.refined,true);assert.equal(r.kept,true,'no snapping when asked not to');
 assert.ok(Math.abs(r.top[1]-edge)<2.5,`top point ${r.top[0].toFixed(1)} → ${r.top[1].toFixed(1)}, real edge ${edge.toFixed(1)}`);
 for(const [ai,now] of r.up)assert.ok(now>ai+3,'upper lip line comes in from the skin');
 assert.ok(Math.abs(r.bot[1]-r.bot[0])<2,'a lip line already on the edge stays');
 assert.ok(Math.abs(r.c0[1]-r.c0[0])<3&&Math.abs(r.c10[1]-r.c10[0])<3,'mouth corners stay');
 const src=fs.readFileSync(path.join(__dirname,'../source/makeup-lab/lab.js'),'utf8');
 assert.match(src,/own=!!raw&&raw!==lm&&LIP_OUT\.every\(i=>lm\[i\]&&raw\[i\]&&lm\[i\]\.x===raw\[i\]\.x&&lm\[i\]\.y===raw\[i\]\.y\)\|\|raw===lm/,'only the AI’s own lip points are snapped');
 assert.match(src,/lipGateRef\(c,W,H,G0,own\)/);
});

// Mặt nghiêng: môi dưới dày và đậm, môi trên mỏng và nhạt (gần màu da ở mép, đậm dần về khe miệng) — viền AI nằm đúng mép môi thật cả trên lẫn dưới;
// thêm vệt bóng son sát mép môi dưới. Viền không được kéo vào trong (v203 cũ coi môi trên nhạt là da → môi trên thành dải mỏng).
test('a pale upper lip over a deep lower lip stays lip: its line is not pulled in, and a gloss highlight at the edge is not skin',()=>{
 const{h,run}=setup(),m=h.context.__m,UP=.025,LO=.045;
 LIP_OUT.forEach((id,i)=>{const a=Math.PI-2*Math.PI*i/20;m[id]={x:.5+.10*Math.cos(a),y:.65+(i<=10?LO:UP)*Math.sin(a),z:0};});
 const c=h.canvas(W,H),x=c.getContext('2d');x.fillStyle=`rgb(${SKIN})`;x.fillRect(0,0,W,H);
 x.fillStyle='rgb(170,55,70)';x.beginPath();x.ellipse(.5*W,.65*H,.10*W,LO*H,0,0,Math.PI);x.fill();
 {const g=x.createLinearGradient(0,(.65-UP)*H,0,.65*H);g.addColorStop(0,'rgb(208,132,124)');g.addColorStop(1,'rgb(192,92,98)');x.fillStyle=g;}x.beginPath();x.ellipse(.5*W,.65*H,.10*W,UP*H,0,Math.PI,2*Math.PI);x.fill();
 x.fillStyle='rgb(250,236,230)';x.beginPath();x.ellipse(.455*W,.686*H,.018*W,.0035*H,.25,0,2*Math.PI);x.fill();
 h.context.__c=x;
 const r=JSON.parse(run(`(()=>{const face={landmarks:__m,raw:__m},G=v4LipGeometry(face,${W},${H}),R=lipGateRef(__c,${W},${H},G,true);
  return JSON.stringify({moved:[13,14,15,16,17,3,4,5].map(k=>Math.hypot(R.outer[k].x-G.outer[k].x,R.outer[k].y-G.outer[k].y))});})()`));
 r.moved.slice(0,5).forEach((d,i)=>assert.ok(d<2.5,`upper lip point ${13+i} moved ${d.toFixed(1)} px on a pale upper lip`));
 r.moved.slice(5).forEach((d,i)=>assert.ok(d<2.5,`lower lip point ${3+i} moved ${d.toFixed(1)} px by a gloss highlight`));
 paint(h,run,x);const d=x.getImageData(0,0,W,H).data;assert.deepEqual(h.errors,[]);
 for(const xx of [.46,.5,.54]){const p=px(d,xx,.633);assert.ok(p[0]-(p[1]+p[2])/2>70,`upper lip painted at x=${xx}: ${p}`);}
});

test('lipstick stops at the photographed lip edge instead of painting the skin under the AI line',()=>{
 const{h,run}=setup(),c=photo(h,'186,72,82',.020),ctx=c.getContext('2d');paint(h,run,ctx);
 const d=ctx.getImageData(0,0,W,H).data;assert.deepEqual(h.errors,[]);
 for(const y of [.618,.622]){const p=px(d,.5,y);assert.ok(p.every((v,i)=>Math.abs(v-SKIN[i])<=6),`skin between the AI line and the lip edge stays skin at y=${y}: ${p}`);}
 const lip=px(d,.5,.665);assert.ok(lip[0]-(lip[1]+lip[2])/2>100,'the lip itself is painted: '+lip);
 // every lipstick type keeps the skin strip clean
 for(const layout of['soft','gradient','defined','tint','velvet','glass']){const c2=photo(h,'186,72,82',.020),x2=c2.getContext('2d');paint(h,run,x2,{layout});const d2=x2.getImageData(0,0,W,H).data,p=px(d2,.5,.618);
  assert.ok(Math.abs(p[1]-SKIN[1])<=14,`${layout}: no lipstick on the skin above the lip (${p})`);}
 assert.deepEqual(h.errors,[]);
});

test('a deep red tint stays a true red on a red lip, not a dull rose-brown',()=>{
 const{h,run}=setup(),c=photo(h,'193,83,86',.035),ctx=c.getContext('2d');paint(h,run,ctx);
 const d=ctx.getImageData(0,0,W,H).data;let n=0,R=0,G=0,B=0;
 for(let y=Math.round(.655*H);y<Math.round(.675*H);y++)for(let x=Math.round(.45*W);x<Math.round(.55*W);x++){const o=(y*W+x)*4;n++;R+=d[o];G+=d[o+1];B+=d[o+2];}
 R/=n;G/=n;B/=n;assert.ok(R>180,'bright red '+[R,G,B].map(Math.round));assert.ok(R-(G+B)/2>115,'vivid '+[R,G,B].map(Math.round));
});

test('a false face on a hand (eyes as light as its cheeks, mouth far below the eyes) is dropped when a real face stays',()=>{
 const{h,run}=setup(),WW=1280,c=h.canvas(WW,H),x=c.getContext('2d');x.fillStyle=`rgb(${SKIN})`;x.fillRect(0,0,WW,H);
 const m=mesh(),real=m.map(p=>({x:p.x*.5,y:p.y,z:0})),fake=m.map(p=>({x:.75+(p.x-.5)*.25,y:p.y,z:0}));
 x.fillStyle='rgb(40,30,28)';for(const ids of[EYE_L,EYE_R]){x.beginPath();ids.forEach((i,k)=>k?x.lineTo(real[i].x*WW,real[i].y*H):x.moveTo(real[i].x*WW,real[i].y*H));x.closePath();x.fill();}
 h.context.__src=c;h.context.__faces=[real,fake];
 const r=JSON.parse(run(`(()=>{const [a,b]=__faces,sa=falseFaceSigns(a,__src,${WW},${H}),sb=falseFaceSigns(b,__src,${WW},${H}),v=()=>[{lm:a,id:'real'},{lm:b,id:'fake'}];
  return JSON.stringify({sa,sb,both:dropFalseFaces(v(),__src,${WW},${H}).map(q=>q.id),alone:dropFalseFaces([{lm:b,id:'fake'}],__src,${WW},${H}).map(q=>q.id),one:dropFalseFaces([{lm:a,id:'real'}],__src,${WW},${H}).map(q=>q.id)});})()`));
 assert.ok(r.sa.eyeDark>.5&&r.sa.mouthDrop<.8,'real face: '+JSON.stringify(r.sa));
 assert.ok(r.sb.eyeDark<.15&&r.sb.mouthDrop>.92,'false face: '+JSON.stringify(r.sb));
 assert.deepEqual(r.both,['real']);assert.deepEqual(r.alone,['fake'],'a lone face is never dropped');assert.deepEqual(r.one,['real']);
 const src=fs.readFileSync(path.join(__dirname,'../source/makeup-lab/lab.js'),'utf8'),body=src.slice(src.indexOf('async function collectFaceLandmarks'),src.indexOf('async function detectFaces'));
 assert.equal((body.match(/dropFalseFaces\(valid,source,W,H\)/g)||[]).length,2,'both the reused and the fresh detection are filtered');
 assert.match(body,/if\(mock\)\{[^\n]*return valid;\}/,'the test detector is left as it is');
});

test('the lip guard reaches every lipstick mask, and the drawn-over line (overline) is left free',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../source/makeup-lab/lab.js'),'utf8'),body=src.slice(src.indexOf('function renderLips('),src.indexOf('function renderLips(')+30000);
 assert.ok((body.match(/lipGate:lipGate\(G\)/g)||[]).length>=3,'liner, lipstick and lip base masks are guarded');
 assert.match(body,/lipGate:null/,'the overline fill is not cut back to the lip');
 assert.match(body,/if\(gateRef\?\.refined\)\{const bb=boundsPx\(gateRef\.outer,W,H,G\.width\*\.02\);/);
 const built=fs.readFileSync(path.join(__dirname,'../dist/darkroom/makeup-lab/app.mjs'),'utf8');assert.ok(built.includes('function dropFalseFaces(')&&built.includes('function lipGateRef('),'the Lab build includes the change');
});
