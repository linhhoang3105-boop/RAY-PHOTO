'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../dist/darkroom/person-rescue-core.js'),F=require('../dist/darkroom/film-rescue.js'),Face=require('../dist/darkroom/face-ai-core.js'),Curated=require('../dist/darkroom/preset-curated.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const W=240,H=320;
// Person: head oval (skin level s), black hair cap above it, coat below; bright sky behind.
function scene({skin=[34,24,20],hair=[9,8,9],coat=[22,20,24],sky=[205,196,176],noise=0}={}){
 const d=new Uint8ClampedArray(W*H*4),n=W*H,m={width:W,height:H,foreground:new Uint8Array(n),hair:new Uint8Array(n),skin:new Uint8Array(n)};let seed=7;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647-.5;};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,face=((x-120)/30)**2+((y-120)/40)**2<1,cap=!face&&((x-120)/42)**2+((y-108)/52)**2<1&&y<150,body=!face&&!cap&&y>158&&Math.abs(x-120)<36+(y-158)*.35;
  const c=face?skin:cap?hair:body?coat:sky,g=noise*rnd();d[i*4]=c[0]+g;d[i*4+1]=c[1]+g;d[i*4+2]=c[2]+g;d[i*4+3]=255;
  if(face||cap||body)m.foreground[i]=255;if(cap)m.hair[i]=255;if(face)m.skin[i]=255;
 }
 const pts=[];for(let k=0;k<478;k++){const a=k/478*Math.PI*2,r=k%3===0?1:.55;pts.push({x:(120+30*r*Math.cos(a))/W,y:(120+40*r*Math.sin(a))/H,z:0});}
 return{image:{data:d,width:W,height:H},maps:m,faces:[pts]};
}
const clone=i=>({data:new Uint8ClampedArray(i.data),width:i.width,height:i.height});
const at=(im,x,y)=>{const o=[0,0,0];let n=0;for(let b=-3;b<4;b++)for(let a=-3;a<4;a++){const i=((y+b)*W+x+a)*4;for(let j=0;j<3;j++)o[j]+=im.data[i+j];n++;}return o.map(v=>v/n);};
const Y=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];

test('mặt và áo chìm trong bóng được mở, trời và nền không đổi, tóc đen vẫn đen',()=>{
 const s=scene(),f=C.measure(s.image,s.maps,s.faces,null,{});assert.ok(f,'có người cần đèn bù');assert.ok(f.need>.8);
 const o=clone(s.image);C.render(o,f,{amount:1});
 const before=Y(at(s.image,120,125)),after=Y(at(o,120,125));assert.ok(after>before*2.4&&after<190,`mặt ${before.toFixed(0)} → ${after.toFixed(0)}`);
 for(const [x,y]of [[16,20],[220,30],[14,300]])assert.ok(Math.abs(Y(at(o,x,y))-Y(at(s.image,x,y)))<2,'nền sáng giữ nguyên');
 const hair=Y(at(o,120,66));assert.ok(hair<after*.45,`tóc ${hair.toFixed(0)} tối hơn hẳn da ${after.toFixed(0)}`);
 const none=clone(s.image);C.render(none,f,{amount:0});assert.deepEqual(none.data,s.image.data);
});
test('da mở sáng giữ sắc da: đỏ > lục > lam, không ám xanh; tóc xám không nhuộm màu',()=>{
 const s=scene({skin:[26,24,17],hair:[11,12,12],noise:3}),f=C.measure(s.image,s.maps,s.faces,null,{}),o=clone(s.image);C.render(o,f,{amount:1});
 const c=at(o,120,125);assert.ok(c[0]>c[1]&&c[1]>c[2],c.map(Math.round).join());
 const h=at(o,120,66);assert.ok(Math.max(...h)-Math.min(...h)<22,'tóc trung tính '+h.map(Math.round).join());
});
test('ảnh người đủ sáng không có kế hoạch đèn hoặc gần như không đổi',()=>{
 const s=scene({skin:[208,168,146],hair:[40,34,32],coat:[150,140,130]}),f=C.measure(s.image,s.maps,s.faces,null,{});
 if(f){const o=clone(s.image);C.render(o,f,{amount:1});assert.ok(Math.abs(Y(at(o,120,125))-Y(at(s.image,120,125)))<4);}
 assert.equal(C.measure(s.image,{width:W,height:H,foreground:new Uint8Array(W*H)},[],null,{}),null,'không có người thì không làm gì');
});
test('đèn người và nâng sáng cả khung chia việc: da sau cùng không bị cộng dồn, nền không bị kéo sáng quá',()=>{
 const s=scene(),f=C.measure(s.image,s.maps,s.faces,null,{}),global=clone(s.image),both=clone(s.image);
 F.apply(global,{light:1,sharp:0});F.apply(both,{light:1,sharp:0,person:f});
 const plain=Y(at(global,120,125)),lit=Y(at(both,120,125));assert.ok(lit>plain+12,`có đèn người ${lit.toFixed(0)} > chỉ nâng khung ${plain.toFixed(0)}`);assert.ok(lit<200);
 assert.ok(Y(at(both,16,20))<=Y(at(global,16,20))+2,'trời không sáng hơn bản nâng cả khung');
 // Hai lớp màu chồng nhau cùng có Cứu sáng: lớp thứ hai không mở người thêm lần nữa.
 const twice=clone(both);F.apply(twice,{light:1,sharp:0,person:f});assert.ok(Math.abs(Y(at(twice,120,125))-lit)<14,`lần hai ${Y(at(twice,120,125)).toFixed(0)} ≈ ${lit.toFixed(0)}`);
});
test('kết quả giống nhau ở ảnh nhỏ và ảnh gấp đôi cỡ (xem trước = bản lưu)',()=>{
 const s=scene(),f=C.measure(s.image,s.maps,s.faces,null,{}),small=clone(s.image);C.render(small,f,{amount:1});
 const big={width:W*2,height:H*2,data:new Uint8ClampedArray(W*H*16)};for(let y=0;y<H*2;y++)for(let x=0;x<W*2;x++)for(let j=0;j<4;j++)big.data[(y*W*2+x)*4+j]=s.image.data[((y>>1)*W+(x>>1))*4+j];C.render(big,f,{amount:1});
 for(const [x,y]of [[120,125],[120,250],[16,20]]){const a=Y(at(small,x,y)),i=(y*2*W*2+x*2)*4,b=Y([big.data[i],big.data[i+1],big.data[i+2]]);assert.ok(Math.abs(a-b)<7,`(${x},${y}) ${a.toFixed(0)} ≈ ${b.toFixed(0)}`);}
});
test('đo mặt mờ: vân nét → 0, làm nhòe → gần 1, ảnh phẳng → 0',()=>{
 const S=256,make=sigma=>{const p=new Float32Array(S*S);let seed=3;for(let i=0;i<S*S;i++){seed=seed*16807%2147483647;const x=i%S,y=i/S|0;p[i]=128+34*Math.sin(x/23)*Math.cos(y/19)+26*Math.sign(Math.sin(x/9)*Math.sin(y/11))+30*(seed/2147483647-.5);}const q=sigma?C.blur(p,S,S,sigma):p,d=new Uint8ClampedArray(S*S*4);for(let i=0;i<S*S;i++){d[i*4]=d[i*4+1]=d[i*4+2]=q[i];d[i*4+3]=255;}return{data:d,width:S,height:S};};
 assert.equal(Face.softness(make(0)),0);assert.ok(Face.softness(make(7))>.8);assert.equal(Face.softness({data:new Uint8ClampedArray(S*S*4).fill(120),width:S,height:S}),0);
});
test('bộ 25 màu: chín màu dịu được trả chi tiết, đường tông giữ nguyên; bộ 90 màu không có Cứu sáng',()=>{
 for(const [id,min]of Object.entries({'gon-flash':.6,'gon-polaroid':.6,'gon-pastel':.5,'gon-demflash':.45,'gon-nguocnang':.4,'gon-suonglanh':.38,'gon-sepia':.34,'gon-portra':.3,'gon-vang':.26})){const it=Curated.items.find(r=>r.id===id);assert.ok(it&&it.p.detail>=min,id);}
 assert.equal(Curated.items.length,25);
 const catalog=read('dist/darkroom/preset-catalog.js');assert.doesNotMatch(catalog,/rescueLight:1/);
});
test('nối dây: thứ tự tải, chạy ngoại tuyến, đợi khi lưu, nút tái tạo chỉ ở bản 25 màu và không tự tải mô hình',()=>{
 const html=read('dist/darkroom/index.html'),sw=read('dist/sw.js'),face=read('dist/darkroom/face-ai.js'),quality=read('dist/darkroom/quality-editor.js'),adapter=read('dist/darkroom/person-rescue.js');
 const order=['person-rescue-core.js','person-rescue.js','film-rescue.js'].map(f=>html.indexOf(`src="${f}"`));assert.ok(order.every(i=>i>0)&&order[0]<order[1]&&order[1]<order[2]);
 for(const f of ['person-rescue-core.js','person-rescue.js'])assert.ok(sw.includes(`darkroom/${f}`),f);
 assert.match(quality,/RayPersonRescue/);assert.match(adapter,/needs\(meter\)/);
 const hint=face.slice(face.indexOf('function mountHint'),face.indexOf('function current()'));assert.match(hint,/button\.onclick=.*run\(/);
 const look=face.slice(face.indexOf('async function lookForLostFace'),face.indexOf('function syncHint'));assert.doesNotMatch(look,/\brun\(|consent\(/,'phát hiện mặt mờ không tự tải hay tự chạy AI');
 // v245: bản 90 màu có nút trên ảnh khi cả ảnh bị rung, mờ; mời tái tạo nét mặt thì vẫn chỉ bản 25 màu.
 const gate=look.indexOf("RAY_FILTER_SET!=='curated'");assert.ok(gate>look.indexOf("'Ảnh bị mờ, rung'")&&gate<look.indexOf('RayPersonRescue'),'ngưng ở bản 90 màu trước phần tìm người và mặt');
});

// v213: người đứng trong bóng rất tối.
test('v213 hai lượt nhận diện ghép lại: bộ phận nào một lượt thấy thì có, tóc theo bản nâng sáng, mặt không trùng',()=>{
 const s=scene(),n=W*H,cut={...s.maps,foreground:Uint8Array.from(s.maps.foreground,(v,i)=>(i/W|0)>220?0:v),hair:new Uint8Array(n),skin:Uint8Array.from(s.maps.skin,(v,i)=>v||s.maps.hair[i])};
 const other=[s.faces[0].map(p=>({...p,x:p.x*.3,y:p.y*.3}))],out=C.join({maps:cut,faces:[s.faces[0],...other],poses:[]},{maps:s.maps,faces:s.faces,poses:[[{x:.5,y:.5}]]});
 assert.equal(out.maps.foreground[300*W+120],255,'nửa thân mất ở lượt đầu được trả lại');assert.equal(out.maps.hair[62*W+120],255);assert.equal(out.maps.skin[62*W+120],0,'tóc không bị coi là da');
 assert.equal(out.faces.length,2);assert.equal(out.poses.length,1);const plain={maps:s.maps,faces:s.faces};assert.equal(C.join(plain,{}),plain,'lượt hai hỏng thì giữ lượt đầu');
});
test('v213 mức mặt: đo mặt tối nhất, không thấy mặt là 0 (cần nhìn lại)',()=>{
 const s=scene();assert.ok(C.faceLevel(s.image,s.faces)<C.DEEP);assert.ok(C.faceLevel(scene({skin:[180,150,130]}).image,s.faces)>.5);assert.equal(C.faceLevel(s.image,[]),0);
});
test('v213 da bị thủng được vá theo chính bức ảnh: nửa má và cả bàn tay, không lan sang áo',()=>{
 const s=scene(),m={...s.maps,skin:Uint8Array.from(s.maps.skin,(v,i)=>i%W<112?0:v),foreground:Uint8Array.from(s.maps.foreground)},image=clone(s.image);
 for(let y=236;y<266;y++)for(let x=106;x<136;x++){const i=y*W+x;image.data.set([33,23,19,255],i*4);m.foreground[i]=255;if(x>126)m.skin[i]=200;}
 const pose=Array.from({length:33},()=>({x:0,y:0,visibility:0}));for(const j of [16,18,20,22])pose[j]={x:121/W,y:251/H,visibility:.9};
 const out=C.flesh(m,s.faces,[pose],image);assert.ok(out.skin[130*W+100]>200,'nửa má');assert.ok(out.skin[250*W+110]>200,'cả bàn tay');assert.ok(out.skin[250*W+146]<20,'áo cạnh tay');assert.ok(out.skin[62*W+120]<20,'tóc');
 assert.equal(m.skin[130*W+100],0,'không sửa bản đồ gốc');assert.equal(C.flesh(m,[],[pose],image),m);
});
test('v213 cánh tay khung xương thấy được giữ lại dù nhận diện còn yếu; mảng rời không có xương vẫn bị bỏ',()=>{
 const s=scene(),fg=Uint8Array.from(s.maps.foreground);for(let y=170;y<230;y++)for(let x=20;x<34;x++){fg[y*W+x]=110;fg[y*W+x+182]=110;}
 const pose=Array.from({length:33},()=>({x:0,y:0,visibility:0}));pose[13]={x:27/W,y:228/H,visibility:.8};pose[15]={x:27/W,y:176/H,visibility:.8};
 const out=C.tidy({...s.maps,foreground:fg},s.faces,[pose]);assert.ok(out.foreground[200*W+27]>120,'cẳng tay '+out.foreground[200*W+27]);assert.ok(out.foreground[200*W+209]<20,'mảng rời');
});
test('v213 cạnh nền đỏ rực, tóc đen không hiện dải xanh; bớt sáng vải thì da giữ nguyên',()=>{
 const s=scene({sky:[150,26,30],coat:[7,5,4],hair:[7,5,4],noise:2}),f=C.measure(s.image,s.maps,s.faces,null,{}),o=clone(s.image);C.render(o,f,{amount:1});
 for(const y of [90,100,110])for(let x=150;x<166;x++){const i=(y*W+x)*4;if(!s.maps.hair[y*W+x])continue;assert.ok(o.data[i+2]-o.data[i]<14,`(${x},${y}) ${[...o.data.slice(i,i+3)]}`);}
 const half=clone(s.image);C.render(half,f,{amount:1,cloth:.5});assert.ok(Math.abs(Y(at(half,120,125))-Y(at(o,120,125)))<4);assert.ok(Y(at(half,120,260))<=Y(at(o,120,260)));
});
test('v213 màu Thu Nhật chạy sau đèn người: đen phim không bị nâng thành xanh',()=>{
 for(const f of ['dist/darkroom/index.html','source/editor/index.template.html']){const html=read(f),at=n=>html.indexOf(`src="${n}"`);assert.ok(at('film-rescue.js')>0&&at('film-rescue.js')<at('thu-nhat-adapter.js')&&at('thu-nhat-adapter.js')<at('clarity-adapter.js'),f);}
});
test('v213 chỉ mặt bị che bóng (tay, chân, áo sáng hơn hẳn) thì không dùng đèn cả người',()=>{
 const s=scene(),coat=(level)=>{const image=clone(s.image),maps={...s.maps,skin:Uint8Array.from(s.maps.skin)};for(let y=200;y<300;y++)for(let x=90;x<112;x++){image.data.set([level,level*.8,level*.7,255],(y*W+x)*4);maps.skin[y*W+x]=255;}return C.evenly(maps,s.faces,image);};
 assert.equal(coat(36),true);assert.equal(coat(110),false);assert.equal(C.evenly(s.maps,[],s.image),false);
});
test('v213 hạt JPEG cạnh trời sáng không bị thổi thành đốm trắng trên tóc',()=>{
 const s=scene({hair:[14,14,14],skin:[26,21,18]}),f=C.measure(s.image,s.maps,s.faces,null,{});let seed=11;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647-.5;};
 for(let y=60;y<150;y++)for(let x=70;x<170;x++){const i=y*W+x;if(!s.maps.hair[i])continue;let edge=false;for(const [a,b]of [[-7,0],[7,0],[0,-7],[5,-5],[-5,-5]])if(!s.maps.foreground[(y+b)*W+x+a])edge=true;if(edge){const v=Math.max(0,14+22*rnd());s.image.data.set([v,v,v,255],i*4);}}
 const o=clone(s.image);C.render(o,f,{amount:1});let worst=0;for(let y=64;y<140;y++)for(let x=74;x<166;x++){const i=y*W+x;if(!s.maps.hair[i])continue;let inside=true;for(const [a,b]of [[-3,0],[3,0],[0,-3],[0,3]])if(!s.maps.foreground[(y+b)*W+x+a])inside=false;if(!inside)continue;const v=[-2,-1,0,1,2].map(k=>o.data[(i+k)*4]).sort((a,b)=>a-b);worst=Math.max(worst,o.data[i*4]-v[2]);}
 assert.ok(worst<52,'đốm cao nhất '+worst);
});

// v234: người đứng trong tối nhưng có đèn sân khấu quét qua vai, trán ("như bị bỏng").
function grazed(){
 const s=scene({skin:[41,33,33],hair:[24,27,31],coat:[22,27,31],sky:[150,140,140]}),d=s.image.data,m=s.maps;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,arm=x>124&&x<164&&y>196&&y<312;
  if(arm){m.skin[i]=255;d.set([41,33,33],i*4);}
  // Ánh đèn: vai và mép tay sáng, trán sáng vừa; cả hai ngả đỏ cam.
  const g=arm?Math.max(0,1-Math.hypot((x-124)/34,(y-196)/80)):m.skin[i]?.3*Math.max(0,1-(y-82)/34):0;if(g>0)for(let c=0;c<3;c++)d[i*4+c]+=([215,140,95][c]-d[i*4+c])*g;}
 return s;
}
const hue=c=>{const t=c[0]+c[1]+c[2];return[c[0]/t,c[2]/t];};
test('v234 xem ánh sáng trên người: tối đều, bị đèn quét một phần, hay chỉ mặt bị che',()=>{
 const s=grazed(),a=scene();assert.equal(C.lighting(a.maps,a.faces,a.image),'even');assert.equal(C.lighting(s.maps,s.faces,s.image),'grazed');assert.equal(C.evenly(s.maps,s.faces,s.image),false);assert.equal(C.lighting(s.maps,[],s.image),'');
 for(let i=0;i<W*H;i++)if(s.maps.skin[i]&&(i/W|0)>190)s.image.data.set([190,140,115],i*4);assert.equal(C.lighting(s.maps,s.faces,s.image),'shaded','cả cánh tay sáng, chỉ mặt tối');
 assert.ok(C.DIM>C.DEEP);
});
test('v234 đèn mở vùng tối: chỗ đã sáng không cháy cam, chỗ khuất không ra xám, áo và nền giữ nguyên',()=>{
 const s=grazed(),f=C.measure(s.image,s.maps,s.faces,null,{goal:.43}),old=clone(s.image),o=clone(s.image);C.render(old,f,{amount:1});C.render(o,f,{amount:1,even:1,warm:.2});
 const lit=at(o,130,204),shade=at(o,150,296),was=at(s.image,150,296),burnt=at(old,130,204);assert.ok(Y(shade)>1.6*Y(was),'chỗ khuất được mở '+Y(shade).toFixed(0));
 assert.ok(Y(lit)<205&&Y(lit)>=Y(at(s.image,130,204))-2,'vai không cháy, không tối đi '+Y(lit).toFixed(0));assert.ok(Y(at(o,120,96))<Y(at(old,120,96))-20&&Y(lit)<=Y(burnt),'trán, vai không cháy như đèn cũ');
 // Da khuất gần như xám (41,33,33) phải về màu da người: đo theo tỉ lệ đỏ và lam trong tổng, so với da thật (200,150,125).
 const skin=hue([200,150,125]),off=c=>Math.hypot(hue(c)[0]-skin[0],hue(c)[1]-skin[1]);for(const [x,y]of [[150,296],[112,130],[120,96]])assert.ok(off(at(o,x,y))<.035,`màu da ở ${x},${y}: `+at(o,x,y).map(Math.round));
 assert.ok(off(shade)<.6*off(was),'da khuất gần màu da hơn ảnh gốc');
 for(let i=0;i<W*H;i++)if(s.maps.skin[i])assert.ok(o.data[i*4+1]>=s.image.data[i*4+1]-2,'không có hạt đen trên da');
 assert.ok(Y(at(o,100,290))<62,'áo đen vẫn đen '+Y(at(o,100,290)).toFixed(0));assert.ok(Math.abs(Y(at(o,16,20))-Y(at(s.image,16,20)))<2,'nền sáng giữ nguyên');
 const half=clone(s.image);C.render(half,f,{amount:.5,even:1});assert.ok(Y(at(half,150,296))<Y(shade)&&Y(at(half,150,296))>Y(was),'kéo cường độ được');
 const same=clone(s.image);C.render(same,{...f,even:1,warm:.2},{amount:1});assert.deepEqual(same.data,o.data,'màu phim đọc khóa trong kế hoạch');
});
test('v234 giữ nét mặt: mắt, mũi, môi còn nguyên thứ tự đậm nhạt; má tối dần vào tóc, không có viền khuôn nhận diện',()=>{
 const s=grazed(),d=s.image.data,m=s.maps;
 // Mắt, chân mày, môi tối hơn da; má bên phải chìm dần vào tóc đen, còn vùng nhận diện da thì cắt cứng ở mép mặt.
 for(let y=80;y<162;y++)for(let x=88;x<153;x++){const i=y*W+x;if(!m.skin[i])continue;const eye=Math.max(...[[108,112],[132,112],[120,140]].map(([a,b])=>1-Math.hypot((x-a)/7,(y-b)/3.5))),side=1-Math.max(0,Math.min(1,(x-126)/24)),k=side*(eye>0?.35:1);for(let c=0;c<3;c++)d[i*4+c]=[24,27,31][c]+(d[i*4+c]*1.35-[24,27,31][c])*k;}
 const f=C.measure(s.image,m,s.faces,null,{goal:.43}),o=clone(s.image);C.render(o,f,{amount:1,even:1});
 const spot=(im,x,y)=>{let t=0;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const i=((y+b)*W+x+a)*4;t+=.2126*im.data[i]+.7152*im.data[i+1]+.0722*im.data[i+2];}return t/9;};
 for(const [a,b,c,e]of [[108,112,108,122],[132,112,129,122],[120,140,112,130]]){const before=spot(s.image,c,e)-spot(s.image,a,b),after=spot(o,c,e)-spot(o,a,b);assert.ok(after>1.5*before,`nét ở ${a},${b}: ${before.toFixed(0)} → ${after.toFixed(0)}`);}
 let step=0,most=0;for(let x=132;x<158;x++){const j=Math.abs(spot(o,x+1,122)-spot(o,x,122));if(j>step)step=j;most=Math.max(most,spot(o,x,122));}assert.ok(step<.22*most,`má vào tóc mượt: bước lớn nhất ${step.toFixed(1)} trên ${most.toFixed(0)}`);
});
test('v234 chỗ ảnh không còn gì trên nền đen thì không bịa ra ánh sáng',()=>{
 const s=grazed();for(let y=230;y<290;y++)for(let x=60;x<100;x++){const i=y*W+x;s.image.data.set([6,6,6,255],i*4);s.maps.foreground[i]=255;}
 const f=C.measure(s.image,s.maps,s.faces,null,{goal:.43}),o=clone(s.image);C.render(o,f,{amount:1,even:1});assert.ok(Y(at(o,82,262))<30,'áo đen đặc '+Y(at(o,82,262)).toFixed(0));
});
test('v234 nối dây: AI cứu sáng và màu phim cùng nhận ra cảnh đèn quét; người tối đều giữ đèn v213',()=>{
 const ui=read('dist/darkroom/ai-composer-ui.js'),film=read('dist/darkroom/person-rescue.js'),plan=read('dist/darkroom/ai-light-recovery.js');
 assert.match(ui,/Person\.lighting\(maps,out\.faces,small\)/);assert.match(ui,/grazed\?\{grazed:true\}/);assert.match(film,/even:1/);assert.match(plan,/if\(dim\.some\(r=>r\.grazed===1\)\)d\.even=1/);
});
