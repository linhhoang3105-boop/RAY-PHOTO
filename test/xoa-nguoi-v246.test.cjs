/* v246: Xóa người — dọn dấu người bị xóa để lại (viền tóc trên người ở lại, bóng đổ dưới đất) và vá nền nối tiếp họa tiết. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../dist/darkroom/remove-trace.js'),Y=require('../dist/darkroom/remove-synth.js');
function photo(W,H,paint){let r=11;const rnd=()=>{r=(r*16807)%2147483647;return r/2147483647-.5;},data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=paint(x,y),n=rnd()*8,i=(y*W+x)*4;for(let k=0;k<3;k++)data[i+k]=c[k]+n;data[i+3]=255;}
 return{data,width:W,height:H,mask:new Float32Array(W*H),protect:new Float32Array(W*H)};}
const fill=(a,W,x0,y0,x1,y1,v=1)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)a[y*W+x]=v;};

/* Người đi (tóc đen, x < 100) đứng sát người ở lại (áo trắng, x ≥ 102); 2 điểm tóc đen nằm trong phần giữ. */
function pair(own=[225,220,215]){const p=photo(300,300,x=>x<102?[35,28,26]:own);fill(p.mask,300,40,60,100,240);fill(p.protect,300,100,60,180,240);return p;}
test('the thin line of the removed person on the edge of the one who stays is redrawn too',()=>{
 const p=pair();assert.ok(T.rim(p)>250);let line=0,inside=0;for(let y=70;y<230;y++){for(let x=100;x<102;x++)if(p.mask[y*300+x]>.5&&p.protect[y*300+x]===0)line++;for(let x=108;x<180;x++)if(p.mask[y*300+x])inside++;}
 assert.ok(line>300,'line '+line+'/320');assert.equal(inside,0,'the person who stays keeps everything else');
});
test('two people in the same colours keep their border, and what the user keeps by hand is never taken',()=>{
 const same=pair([37,30,28]);assert.equal(T.rim(same),0);
 const held=pair();held.hold=new Float32Array(300*300);fill(held.hold,300,100,60,180,240);assert.equal(T.rim(held),0);assert.equal(held.protect.reduce((a,b)=>a+b,0),80*180);
});

/* Nền đường sáng, người đứng x 140–170 · y 60–200, bóng đổ xiên sang phải. */
const inShade=(x,y)=>y>=196&&y<=226&&x>=150+(y-196)*1.2&&x<=178+(y-196)*2.6;
function ground({shade=inShade,k=.45,base=()=>[176,170,160]}={}){const p=photo(360,300,(x,y)=>{const c=base(x,y);return shade&&shade(x,y)?c.map((v,i)=>v*Math.pow(k,1/2.2)*(i===2?1.03:1)):c;});fill(p.mask,360,140,60,170,200);return p;}
const covered=p=>{let n=0,all=0;for(let y=200;y<227;y++)for(let x=140;x<260;x++)if(inShade(x,y)){all++;if(p.mask[y*360+x])n++;}return n/all;};
test('the shadow at their feet goes with them',()=>{
 const p=ground(),r=T.shadow(p);assert.ok(r.added>300,JSON.stringify(r));assert.ok(covered(p)>.9,'covered '+covered(p));
 let far=0;for(let y=60;y<180;y++)for(let x=200;x<360;x++)if(p.mask[y*360+x])far++;assert.equal(far,0);
});
test('no shadow, the shade of a tree, a dark floor or feet outside the photo: nothing more is taken',()=>{
 const none=ground({shade:null});assert.equal(T.shadow(none).added,0);
 const tree=ground({shade:(x,y)=>y>150&&(x+y)%97<60});assert.equal(T.shadow(tree).added,0,JSON.stringify(T.shadow(tree).notes));
 const dark=ground({shade:null,base:()=>[34,32,30]});assert.equal(T.shadow(dark).added,0);
 const cut=ground();fill(cut.mask,360,140,60,170,300);assert.equal(T.shadow(cut).added,0);
});
test('a shadow the user keeps by hand stays, and the shadow of someone who stays is theirs',()=>{
 const held=ground();held.hold=new Float32Array(360*300).fill(1);assert.equal(T.shadow(held).added,0);
 const other=ground({shade:(x,y)=>inShade(x-120,y)});fill(other.protect,360,260,60,290,200);T.shadow(other);let taken=0;for(let y=200;y<227;y++)for(let x=262;x<360;x++)if(other.mask[y*360+x])taken++;assert.equal(taken,0);
});
test('stripes behind the person run on through the gap instead of a smooth patch',async()=>{
 // gạch ngang xen kẽ; hố che 60 cột, bên trong là bản vẽ nhòe của mô hình
 const W=260,H=200,line=y=>((y/10)|0)%2?[205,196,184]:[96,84,74],p=photo(W,H,(x,y)=>line(y)),hole=new Uint8Array(W*H);
 for(let y=50;y<150;y++)for(let x=100;x<160;x++){hole[y*W+x]=1;const m=((y/10)|0)%2?[176,166,156]:[124,113,103];for(let k=0;k<3;k++)p.data[(y*W+x)*4+k]=m[k];}
 const r=await Y.redraw({layoutMs:Infinity,width:W,height:H,data:p.data,hole,seed:4});let bad=0,all=0;
 for(let y=52;y<148;y++){if(y%10<1||y%10>8)continue;for(let x=104;x<156;x++){all++;if(Math.abs(r.data[((y-r.y)*r.width+x-r.x)*3]-line(y)[0])>30)bad++;}}
 assert.ok(bad/all<.06,'wrong stripe pixels '+(bad/all).toFixed(3));
});
test('the removal tool tidies the traces before it draws, and the app ships the file',()=>{
 const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');assert.match(read('dist/darkroom/remove-editor.js'),/RayRemoveTrace/);
 for(const f of ['dist/darkroom/index.html','dist/sw.js','source/module-map.json'])assert.match(read(f),/remove-trace\.js/,f);
});
