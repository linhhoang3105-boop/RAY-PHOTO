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
 const hint=face.slice(face.indexOf('function mountHint'),face.indexOf('function current()'));assert.match(hint,/RAY_FILTER_SET!=='curated'/);assert.match(hint,/button\.onclick=.*run\(\)/);
 const look=face.slice(face.indexOf('async function lookForLostFace'),face.indexOf('function syncHint'));assert.doesNotMatch(look,/\brun\(|consent\(/,'phát hiện mặt mờ không tự tải hay tự chạy AI');
});
