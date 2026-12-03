/* v141: "AI nhận diện ảnh bất kỳ và thêm công thức màu để người dùng áp dụng" — Bắt màu ảnh mẫu chạy trên máy.
   Tìm phần ảnh trong ảnh chụp màn hình, đo màu theo vùng sáng tối và dải màu, dựng công thức 82 số, áp qua bộ máy
   màu phim, lưu vào nháp / lớp / Màu của tôi. */
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const Core=require('../dist/darkroom/color-match-core.js'),Adapter=require('../dist/darkroom/film-looks-adapter.js'),Looks=require('../dist/darkroom/ray-film-looks.js');
const Strength=require('../dist/darkroom/filter-strength-core.js');
const rules=()=>import(pathToFileURL(path.join(__dirname,'../dist/darkroom/preset-rules.mjs')).href);
let seed=11;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
// Ảnh tổng hợp: trời trên, cây giữa, đất/đường dưới; grade(r,g,b,y) đổi màu theo kiểu ảnh mẫu.
function scene(W,H,grade=c=>c){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const v=y/H,n=(rnd()-.5)*14;let c;
  if(v<.3)c=[150+60*v,185+40*v,225];else if(v<.65)c=[50+40*(x%13)/13,110+50*Math.sin(x*.07),40];else c=[120+50*(1-v),110+40*(1-v),95+30*(1-v)];
  if(x>W*.42&&x<W*.58&&v>.35&&v<.6)c=[205,150,125];
  c=grade(c.map(k=>Math.max(0,Math.min(255,k+n))),v);data.set([...c.map(k=>Math.round(Math.max(0,Math.min(255,k)))),255],(y*W+x)*4);
 }
 return{data,width:W,height:H};
}
// Ảnh mẫu kiểu film: đen nâng, bóng đổ ngả lục lam, vùng sáng ngả vàng, màu dịu.
const film=c=>{const L=(c[0]+c[1]+c[2])/765,lift=c.map(k=>24+k*.86),w=Math.max(0,L-.45)*2,s=Math.max(0,.5-L)*2;return[lift[0]+22*w-14*s,lift[1]+8*w+6*s,lift[2]-26*w+16*s].map((k,i,a)=>{const m=(a[0]+a[1]+a[2])/3;return m+(k-m)*.8;});};
const meanLab=img=>{let L=0,a=0,b=0,n=0;for(let i=0;i<img.data.length;i+=4){const o=Core.oklab(img.data[i],img.data[i+1],img.data[i+2]);L+=o[0];a+=o[1];b+=o[2];n++;}return[L/n,a/n,b/n];};
const zoneDistance=(a,b)=>{const A=Core.measure(a.data,a.width,a.height),B=Core.measure(b.data,b.width,b.height);let d=0;for(let z=0;z<10;z++)d+=Math.hypot(A.zones[z].a-B.zones[z].a,A.zones[z].b-B.zones[z].b);return d/10;};
function apply(target,value,strength=1){const out={data:Uint8ClampedArray.from(target.data),width:target.width,height:target.height};const ctx={getImageData:()=>out,putImageData(){}};Adapter.apply(ctx,out.width,out.height,{rayMatch:strength,rayMatchLook:value});return out;}

test('a social-media screenshot is cropped to the photo: flat status bar, header text and buttons are left out',()=>{
 const W=240,H=520,data=new Uint8ClampedArray(W*H*4),photo=scene(W,300,film);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=(y*W+x)*4;let c=[16,16,16];
  if(y>=110&&y<410)c=Array.from(photo.data.slice(((y-110)*W+x)*4,((y-110)*W+x)*4+3));
  else if((y%22<9)&&(x%17<6)&&x>20&&x<200)c=[235,235,235]; // chữ trên nền tối
  else if(y>440&&y<470&&x>150&&x<220)c=[60,60,60];          // nút
  data.set([...c,255],i);
 }
 const box=Core.detectPhoto(data,W,H);
 assert.equal(box.found,true);assert.ok(Math.abs(box.y-110/H)<.02&&Math.abs(box.y+box.h-410/H)<.02,JSON.stringify(box));assert.ok(box.x<.02&&box.w>.96);
 const plain=scene(200,150,film),whole=Core.detectPhoto(plain.data,plain.width,plain.height);assert.deepEqual([whole.x,whole.y,whole.w,whole.h],[0,0,1,1],'an ordinary photo is used whole');
});

test('the recipe carries the reference look: lifted blacks, warm highlights, cool shadows, muted colour',()=>{
 const ref=scene(220,160,film),target=scene(220,160),r=Core.match(ref,target);
 assert.equal(r.value.length,Core.LENGTH);assert.equal(Core.LENGTH,105);assert.equal(r.value[0],2);
 const y=r.look.toneY;assert.ok(y[0]>.05,'black point lifted like the film reference: '+y[0]);
 const hi=r.look.neutralB.slice(7,10).reduce((s,v)=>s+v,0)/3,lo=r.look.neutralB.slice(1,4).reduce((s,v)=>s+v,0)/3;assert.ok(hi>lo+.004,'highlights warmer than shadows: '+hi.toFixed(4)+' vs '+lo.toFixed(4));
 assert.ok(r.look.chromaL.reduce((s,v)=>s+v,0)/11<1,'muted like the reference');
 assert.ok(r.description.includes('Đen nâng kiểu film'),r.description.join(' · '));
 // Ảnh sau khi áp gần ảnh mẫu hơn ảnh gốc (trung bình OKLab).
 const after=apply(target,r.value),d=(p,q)=>Math.hypot(p[0]-q[0],(p[1]-q[1])*3,(p[2]-q[2])*3),R=meanLab(ref);
 assert.ok(zoneDistance(after,ref)<zoneDistance(target,ref)*.9,'tone by tone the photo moves toward the reference look');
 const close=apply(target,Core.match(ref,target,{mode:'close'}).value);assert.ok(d(meanLab(close),R)<d(meanLab(target),R)*.6,'Sát ảnh mẫu moves it most of the way');
});

test('scene light is kept: a dark café is not brightened like a sunny reference, and part of its lamp warmth stays',()=>{
 const tungsten=c=>[c[0]*.55+18,c[1]*.42+6,c[2]*.24],bright=c=>c.map(k=>Math.min(255,k*1.15+20));
 const cafe=scene(200,150,tungsten),sunny=scene(200,150,bright),r=Core.match(sunny,cafe),s=r.stats;
 const mid=6,before=s.target.L[mid],full=s.ref.L[mid];
 const curve=x=>{const t=x*10,i=Math.min(9,Math.floor(t));return r.look.toneY[i]+(r.look.toneY[i+1]-r.look.toneY[i])*(t-i);};
 assert.ok(curve(before)-before<(full-before)*.45,'median moves less than half way: '+before.toFixed(2)+' → '+curve(before).toFixed(2)+' (ref '+full.toFixed(2)+')');
 const k=s.target.bins.reduce((best,b,i)=>b.weight>s.target.bins[best].weight?i:best,0),warm=s.target.bins[k].b,final=warm*r.look.chromaL[k]+r.look.neutralB[k];
 assert.ok(warm>.02,'the lamp cast is measured even without real greys: '+warm.toFixed(3));assert.ok(final>warm*.3,'lamp warmth partly kept: '+warm.toFixed(3)+' → '+final.toFixed(3));
});

test('skin hues are only nudged, and every value stays inside the safe ranges',()=>{
 const ref=scene(160,120,c=>[c[0]*.7,c[1]*1.1,c[2]*1.2]),target=scene(160,120),r=Core.match(ref,target);
 for(const j of [1,2,3])assert.ok(Math.abs(r.look.rot[j])<=6.01,'skin band '+j+' rot '+r.look.rot[j]);
 assert.ok(r.look.skin>=.45);assert.ok(Core.valid(r.value));
 for(let i=1;i<11;i++)assert.ok(r.look.toneY[i]>=r.look.toneY[i-1],'tone curve never reverses');
});

test('recipe numbers round-trip, tampered recipes are refused, and the adapter ignores them',()=>{
 const r=Core.match(scene(120,90,film),scene(120,90)),value=r.value,back=Core.encode(Core.decode(value));assert.deepEqual(back,value);
 assert.equal(Core.id(value),Core.id(value.slice()));assert.notEqual(Core.id(value),Core.id(Core.match(scene(120,90,c=>[c[2],c[1],c[0]]),scene(120,90)).value));
 for(const bad of [value.slice(1),[...value.slice(0,5),NaN,...value.slice(6)],[1,...value.slice(1)],[3,...value.slice(1)],value.slice(0,82),[...value.slice(0,-1),1.5],[value[0],...value.slice(1,12).reverse(),...value.slice(12)],'x',null])assert.equal(Core.valid(bad),false);
 const target=scene(120,90),same=a=>Buffer.compare(Buffer.from(a.data),Buffer.from(target.data))===0;
 assert.ok(same(apply(target,[...value.slice(0,5),99,...value.slice(6)])),'a broken recipe leaves the photo unchanged');
 assert.ok(same(apply(target,value,0)),'strength 0 leaves the photo unchanged');
 assert.ok(!same(apply(target,value,1)));
 const half=apply(target,value,.5),full=apply(target,value,1),diff=a=>{let s=0;for(let i=0;i<a.data.length;i+=4)s+=Math.abs(a.data[i]-target.data[i])+Math.abs(a.data[i+2]-target.data[i+2]);return s;};
 assert.ok(diff(half)<diff(full)*.75&&diff(half)>diff(full)*.25,'Cường độ tổng scales the look');
 assert.ok(Object.keys(Looks.LOOKS).some(id=>id.startsWith('match-')),'the recipe is registered in the film look engine');
});

test('the match travels like a filter: strength slider, layer limits, saved recipes and shared codes keep the numbers',async()=>{
 assert.ok(Strength.keys.includes('rayMatch'));assert.deepEqual([...Strength.ranges.rayMatch],[0,1.5]);
 const state=Strength.create({kind:'current',name:'Màu ảnh mẫu',presetId:'anh-mau',targets:[{id:'current',p:{rayMatch:1},keys:['rayMatch']}]}),half=Strength.project(state,{p:{rayMatch:1}},40);assert.equal(half.p.rayMatch,.4);
 const R=await rules(),value=Core.match(scene(100,80,film),scene(100,80)).value;
 const snapshot={p:{rayMatch:.8,rayMatchLook:value,rayBasePreset:'anh-mau'},layers:[],presetTitle:'Màu ảnh mẫu'},recipe=R.capture(snapshot,'Công thức 01');
 assert.equal(recipe.layers[0].rayMatch,.8);assert.deepEqual(recipe.layers[0].rayMatchLook,value);assert.equal(recipe.layerMeta[0].basePreset,'goc');
 assert.deepEqual(R.validateShared(JSON.parse(JSON.stringify(recipe))).layers[0].rayMatchLook,value,'a share code keeps the recipe');
 assert.throws(()=>R.validate({...recipe,layers:[{rayMatch:1,rayMatchLook:value.slice(2)}],layerMeta:undefined}),/ảnh mẫu/);
 assert.equal(R.MATCH_LENGTH,Core.LENGTH);
 const off=R.capture({p:{rayMatch:0,rayMatchLook:value,temp:.2},layers:[]},'Không ảnh mẫu');assert.equal(off.layers[0].rayMatchLook,undefined,'an unused recipe is not saved');
 const lost=R.color({rayMatch:1});assert.equal(lost.rayMatch,undefined,'strength without its recipe is dropped');
});

/* v142: "Kiểm tra ảnh cầm hoa: áp lên chưa đúng màu." So theo thứ hạng sáng tối (ảnh film tối hơn vẫn ghép vùng sáng với
   vùng sáng), chép tông mạnh hơn, không cắt nhầm áo vest đen ở mép ảnh. */
test('a darker film reference is matched by brightness rank: the brightest part of the photo takes the reference highlight tone',()=>{
 // Ảnh mẫu tối hơn (kiểu phim), vùng sáng kem vàng, bóng đổ xanh rêu; ảnh đang sửa sáng và trung tính.
 const dense=c=>{const L=(c[0]+c[1]+c[2])/765,w=Math.max(0,L-.5)*2,s=Math.max(0,.4-L)*2.5;return[c[0]*.72+18*w-6*s,c[1]*.72+12*w+4*s,c[2]*.72-22*w-4*s];};
 const ref=scene(200,150,dense),target=scene(200,150),r=Core.match(ref,target),after=apply(target,r.value);
 const R=Core.measure(ref.data,ref.width,ref.height).zones,T=Core.measure(target.data,target.width,target.height).zones,A=Core.measure(after.data,after.width,after.height).zones;
 assert.ok(R[9].L<T[9].L,'the reference is darker');
 assert.ok(A[9].b-T[9].b>.5*(R[9].b-T[9].b),'highlights take most of the cream tone: '+T[9].b.toFixed(3)+' → '+A[9].b.toFixed(3)+' (ref '+R[9].b.toFixed(3)+')');
 assert.ok(zoneDistance(after,ref)<zoneDistance(target,ref)*.85,'tone by tone the photo is closer to the reference');
 assert.ok(A[5].L<T[5].L,'a denser reference darkens the mid tones');
});
test('a dark suit or hair along the photo edge is kept; only flat app margins are cropped',()=>{
 const W=240,H=320,data=new Uint8ClampedArray(W*H*4),photo=scene(W,H);data.set(photo.data);
 for(let y=0;y<H;y++)for(let x=0;x<40;x++){const i=(y*W+x)*4,v=Math.round(10+rnd()*16+6*Math.sin(y*.05+x*.2));data.set([v,v+1,v+2],i);} // vải tối có nhiễu và nếp
 const box=Core.detectPhoto(data,W,H);assert.equal(box.x,0,'the dark suit is part of the photo: '+JSON.stringify(box));
 const flat=Uint8ClampedArray.from(data);for(let y=0;y<H;y++)for(let x=0;x<30;x++)flat.set([16,16,16,255],(y*W+x)*4);assert.ok(Core.detectPhoto(flat,W,H).x>.1,'a flat app margin is still cropped');
});

test('Mức giống: Tông pha keeps object colours, Sát ảnh mẫu comes closest to the reference',()=>{
 const ref=scene(200,150,c=>[c[0]*.8+30,c[1]*.85+20,c[2]*.6]),target=scene(200,150),dist={};
 for(const mode of ['tone','balanced','close']){const r=Core.match(ref,target,{mode});assert.ok(Core.valid(r.value),mode);dist[mode]=zoneDistance(apply(target,r.value),ref);}
 assert.ok(dist.close<dist.balanced&&dist.balanced<dist.tone,JSON.stringify(dist));assert.ok(dist.tone<zoneDistance(target,ref),'even Tông pha moves toward the reference');
 assert.deepEqual(Object.keys(Core.MODES),['tone','balanced','close']);
});

/* v148: "Ảnh copy hiệu ứng: cây xanh như ảnh mẫu là tốt, nhưng trời và người cũng xanh lè." Ảnh mẫu toàn cây lá (không có
   trời): trời xanh của ảnh đang sửa và da người giữ màu, chỉ lá cây theo ảnh mẫu (khoanh theo màu). */
function forest(W,H){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=y/H,n=(rnd()-.5)*12;let c=v<.55?[30+25*Math.sin(x*.09),70+40*(x%11)/11,25]:[70+20*Math.sin(x*.05),120+30*(1-v),35];
  if(x>W*.45&&x<W*.55&&v>.3&&v<.75)c=[235,232,222];data.set([...c.map(k=>Math.round(Math.max(0,Math.min(255,k+n)))),255],(y*W+x)*4);}
 return{data,width:W,height:H};
}
const region=(img,x0,x1,y0,y1)=>{let L=0,a=0,b=0,n=0;for(let y=Math.floor(y0*img.height);y<y1*img.height;y++)for(let x=Math.floor(x0*img.width);x<x1*img.width;x++){const i=(y*img.width+x)*4,o=Core.oklab(img.data[i],img.data[i+1],img.data[i+2]);L+=o[0];a+=o[1];b+=o[2];n++;}return[L/n,a/n,b/n];};
const hueOf=([,a,b])=>(Math.atan2(b,a)*180/Math.PI+360)%360,chromaOf=([,a,b])=>Math.hypot(a,b);
test('a foliage-only reference keeps a blue sky blue and skin natural, while the foliage takes the reference green',()=>{
 const ref=forest(220,160),target=scene(220,160),r=Core.match(ref,target),after=apply(target,r.value);
 assert.equal(r.value.length,105);assert.ok(r.look.gateH[8]<.3&&r.look.gateH[5]>.8,'sky hues gated, foliage open: '+r.look.gateH.map(v=>v.toFixed(2)).join(' '));
 const skyB=region(target,.1,.9,.02,.25),skyA=region(after,.1,.9,.02,.25);
 assert.ok(Math.abs(hueOf(skyA)-hueOf(skyB))<12,'sky hue kept: '+hueOf(skyB).toFixed(0)+' → '+hueOf(skyA).toFixed(0));assert.ok(chromaOf(skyA)>chromaOf(skyB)*.75,'sky stays blue, not grey-green');
 const skinB=region(target,.44,.56,.4,.55),skinA=region(after,.44,.56,.4,.55);assert.ok(Math.abs(hueOf(skinA)-hueOf(skinB))<10,'skin hue kept: '+hueOf(skinB).toFixed(0)+' → '+hueOf(skinA).toFixed(0));
 const refLeaf=region(ref,.05,.4,.05,.5),leafB=region(target,.05,.4,.4,.6),leafA=region(after,.05,.4,.4,.6),d=(p,q)=>Math.hypot(p[1]-q[1],p[2]-q[2]);
 assert.ok(d(leafA,refLeaf)<d(leafB,refLeaf),'foliage moves toward the reference green');
 // Bản v1 (82 số, trước v148) làm trời ngả lục: bản mới giữ trời gần màu gốc hơn hẳn.
 const v1=[1,...r.value.slice(1,82)],old=apply(target,v1),skyOld=region(old,.1,.9,.02,.25);assert.ok(d(skyA,skyB)<d(skyOld,skyB)*.6,'much less sky shift than the v1 recipe');
});
test('older 82-number recipes still load, save and render exactly as before',async()=>{
 const r=Core.match(scene(120,90,film),scene(120,90)),v1=[1,...r.value.slice(1,82)],ones=[...r.value.slice(0,82),...Array(23).fill(1)];
 assert.ok(Core.valid(v1));assert.ok(Core.valid(ones));assert.equal(Core.decode(v1).gateH,undefined);
 const target=scene(120,90);assert.deepEqual(apply(target,v1).data,apply(target,ones).data,'a v1 recipe renders like a v2 recipe whose gates are all open');
 const R=await rules();assert.deepEqual(R.matchLook(v1),v1);assert.deepEqual(R.matchLook(r.value),r.value);assert.throws(()=>R.matchLook([2,...v1.slice(1)]),/ảnh mẫu/);
});

/* v150: "Copy cả hiệu ứng ánh sáng của ảnh, cho phép thay đổi ánh sáng chiếu đến khi ấn nút (như hiệu ứng nắng)."
   Đo nguồn sáng của ảnh mẫu → lớp Nắng (vị trí tự kéo) của RAY. */
function lit(W,H,{sun=null,warm=0,sky=false,ground=false}={}){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=y/H,u=x/W,n=(rnd()-.5)*8;let base=sky&&v<.45?200:70+30*Math.sin(u*9)*Math.cos(v*7);if(ground&&v>.75&&u>.6)base=225;
  let g=0;if(sun){const d=Math.hypot(u-sun[0],(v-sun[1])*H/W);g=180*Math.exp(-((d/.22)**2));}
  const c=[base+g+warm*g/180*30,base+g+warm*g/180*8,base+g-warm*g/180*40].map(k=>k+n);data.set([...c.map(k=>Math.max(0,Math.min(255,Math.round(k)))),255],(y*W+x)*4);}
 return{data,width:W,height:H};
}
test('a reference with a sun glow gives an adjustable light layer at the right place, colour and spread',()=>{
 const r=lit(240,180,{sun:[.18,.12],warm:1}),l=Core.measureLight(r.data,r.width,r.height);
 assert.equal(l.found,true);assert.ok(l.x<.35&&l.y<.35,'light from the top left: '+l.x.toFixed(2)+','+l.y.toFixed(2));
 const p=Core.lightParams(l);assert.equal(p.nangManual,true);assert.ok(p.nang>.1&&p.nang<=.45,'strength '+p.nang);assert.ok(p.nangSat>1,'warm sun → saturated warm light '+p.nangSat);assert.ok(p.nangSize>=.22&&p.nangSize<=1.1);
 assert.match(Core.describeLight(l),/Nắng ấm từ trên trái/);
 const white=Core.lightParams(Core.measureLight(lit(240,180,{sun:[.8,.1],warm:-.3}).data,240,180));assert.ok(white&&white.x>.6&&white.nangSat<.6,'neutral light stays white-ish: '+JSON.stringify(white));
 assert.ok(Core.lightParams(l,{strength:.5}).nang<p.nang,'strength scales the light');
});
test('a plain bright sky, an evenly lit scene or a sunlit pavement is not mistaken for a light source',()=>{
 for(const [name,img] of [['bright sky',lit(240,180,{sky:true})],['flat',lit(240,180)],['sunlit ground',lit(240,180,{ground:true})]]){
  const l=Core.measureLight(img.data,img.width,img.height);assert.equal(l.found,false,name+': '+JSON.stringify(l));assert.equal(Core.lightParams(l),null);assert.equal(Core.describeLight(l),'');
 }
 assert.equal(Core.measureLight(new Uint8ClampedArray(16),2,2),null);
 // Bắt màu trọn gói trả kèm ánh sáng đo được và mô tả.
 const m=Core.match(lit(200,150,{sun:[.2,.1],warm:1}),scene(200,150));assert.equal(m.light.found,true);assert.match(m.lightText,/từ trên trái/);
});

/* v151: "Chép ánh nắng bằng công cụ tia sáng, mềm mại và giống ảnh, có nút xoay để điều chỉnh tia nắng." */
test('copied light can be a soft Tia sáng beam: narrow head at the light source, aimed into the scene, rotatable',()=>{
 const l=Core.measureLight(lit(240,180,{sun:[.15,.1],warm:1}).data,240,180),W=1200,H=1600,b=Core.beamParams(l,{width:W,height:H});
 assert.equal(b.p.toneLocalShape,'beam');assert.equal(b.p.toneLocalEnabled,true);assert.equal(b.p.toneLocalMode,'in');assert.ok(b.p.toneLocalFeather>=.8,'very soft edges');
 assert.ok(b.p.toneLocalEV>.15&&b.p.toneLocalEV<=1.3,'ray brightness '+b.p.toneLocalEV);assert.ok(b.p.toneLocalWarmth>.1,'warm sunlight gives a warm ray');
 // Đầu tia (u=-1) nằm ở nguồn sáng; tia chiếu xuống, về phía giữa ảnh.
 const a=b.p.toneLocalAngle*Math.PI/180,headX=(b.f.cx*W-b.f.rx*W*Math.cos(a))/W,headY=(b.f.cy*H-b.f.rx*W*Math.sin(a))/H;
 assert.ok(Math.abs(headX-l.x)<.03&&Math.abs(headY-l.y)<.03,'head at the light: '+headX.toFixed(2)+','+headY.toFixed(2)+' vs '+l.x.toFixed(2)+','+l.y.toFixed(2));
 assert.ok(b.p.toneLocalAngle>0&&b.p.toneLocalAngle<90,'from top-left the ray points down-right: '+b.p.toneLocalAngle);
 assert.ok(b.f.ry*H<b.f.rx*W*.5,'a ray, not a wash over the whole photo');
 // Vùng sáng của tia theo đúng bộ máy Sáng/tối vùng: trong tia sáng hơn, ngoài tia giữ nguyên.
 const Tone=require('../dist/darkroom/tone-core.js'),w=120,h=160,m=Tone.regionMask(w,h,b.f,b.p.toneLocalFeather,'in','beam',b.p.toneLocalAngle),cx=Math.round(b.f.cx*w),cy=Math.round(b.f.cy*h);
 assert.ok(m(cx,cy)>.5,'the middle of the ray is lit');assert.equal(m(w-2,2),0,'the far corner is untouched');
 // Không có nguồn sáng: không có tia.
 assert.equal(Core.beamParams(Core.measureLight(lit(240,180,{sky:true}).data,240,180),{width:W,height:H}),null);
 assert.ok(Core.beamParams(l,{width:W,height:H,strength:.5}).p.toneLocalEV<b.p.toneLocalEV,'strength scales the ray');
});
