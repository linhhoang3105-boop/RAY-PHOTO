/* v236: "Da hồng hào" (rosy-skin-core.js), "Sáng mặt & người" (flash trong person-rescue-core.js, rescueFace trong
   film-rescue.js) và chỗ đặt các nút. Không dùng ảnh người thật: mặt dựng bằng số. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8');
const Rosy=require('../dist/darkroom/rosy-skin-core.js'),Skin=require('../dist/darkroom/skin-tone-core.js'),Person=require('../dist/darkroom/person-rescue-core.js'),Film=require('../dist/darkroom/film-rescue.js');
const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},lab=(d,i)=>{const [L,a,b]=Skin.toLab(lin(d[i]),lin(d[i+1]),lin(d[i+2]));return{L,a,b,hue:Math.atan2(b,a)*180/Math.PI,rich:Math.hypot(a,b)/Math.max(.06,L)};};
const W=320,H=240,CX=160,CY=110,at=(x,y)=>(y*W+x)*4,copy=im=>({width:im.width,height:im.height,data:new Uint8ClampedArray(im.data)});
const inFace=(x,y)=>((x-CX)/40)**2+((y-CY)/52)**2<1,inBody=(x,y)=>y>150&&Math.abs(x-CX)<70,inHair=(x,y)=>((x-CX)/54)**2+((y-100)/66)**2<1&&!inFace(x,y)&&y<150;
// Một người: da (màu cho trước, sáng dần từ trái sang phải), mắt và môi đậm, tóc đen, áo xanh, nền nâu đỏ gần màu da.
function person(skin,{patch=null,grey=false}={}){
 const d=new Uint8ClampedArray(W*H*4),S=new Uint8Array(W*H),F=new Uint8Array(W*H),K=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let c=[126,52,44];const j=y*W+x;if(inHair(x,y)){c=[24,20,20];K[j]=255;F[j]=255;}if(inBody(x,y)&&!inFace(x,y)){c=[40,60,110];F[j]=255;}
  if(inFace(x,y)){const k=.86+.28*(x-CX+40)/80;c=skin.map(v=>v*k);S[j]=255;F[j]=255;
   if(patch&&((x-140)**2+(y-125)**2<11**2))c=patch;
   if(Math.abs(y-98)<3&&(Math.abs(x-145)<7||Math.abs(x-175)<7))c=[30,22,20];if(Math.abs(y-138)<4&&Math.abs(x-160)<13)c=skin.map((v,q)=>v*[.78,.42,.46][q]);}
  if(grey){const g=.2126*c[0]+.7152*c[1]+.0722*c[2];c=[g,g,g];}const i=at(x,y);d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;}
 // Lưới mặt 478 điểm: vòng ngoài, môi và mắt đúng chỗ, điểm khác nằm giữa mặt.
 const pts=Array.from({length:478},()=>({x:CX/W,y:CY/H})),ring=(ids,cx,cy,rx,ry)=>ids.forEach((id,k)=>{const t=-Math.PI/2+k*2*Math.PI/ids.length;pts[id]={x:(cx+rx*Math.cos(t))/W,y:(cy+ry*Math.sin(t))/H};});
 ring([10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109],CX,CY,40,52);
 ring([0,267,269,270,409,291,375,321,405,314,17,84,181,91,146,61,185,40,39,37],160,138,13,4);
 for(const [a,b,c,e,x]of [[33,133,159,145,145],[263,362,386,374,175]]){pts[a]={x:(x-8)/W,y:98/H};pts[b]={x:(x+8)/W,y:98/H};pts[c]={x:x/W,y:94/H};pts[e]={x:x/W,y:102/H};}
 pts[50]={x:142/W,y:120/H};pts[280]={x:178/W,y:120/H};pts[4]={x:160/W,y:115/H};
 return{image:{data:d,width:W,height:H},maps:{width:W,height:H,skin:S,foreground:F,hair:K},faces:[pts]};
}
const paint=(p,amount)=>{const out=copy(p.image),plan=Rosy.measure(p.image,p.maps,p.faces),n=plan?Rosy.render(out,plan,{amount}):0;return{out,plan,n};};

test('Da hồng hào: mức 0 không đổi điểm ảnh nào; mặc định tắt',()=>{
 const p=person([150,132,120]),{out,n}=paint(p,0);assert.equal(n,0);assert.deepEqual(out.data,p.image.data);
 assert.deepEqual(Rosy.defaults,{rosySkin:0});assert.equal(Rosy.active({}),false);assert.equal(Rosy.active({rosySkin:.4}),true);
});

test('da bệch thành hồng khỏe; mắt, môi giữ độ đậm nên không mất nét',()=>{
 const p=person([150,132,120]),{out}=paint(p,.7),spots=[[150,75],[170,75],[186,112],[160,152]];
 for(const [x,y]of spots){const a=lab(p.image.data,at(x,y)),b=lab(out.data,at(x,y));assert.ok(b.rich>a.rich*1.4,`hồng hơn ở ${x},${y}: ${a.rich.toFixed(3)} → ${b.rich.toFixed(3)}`);assert.ok(b.hue>22&&b.hue<50,'sắc hồng đào '+b.hue.toFixed(0));assert.ok(b.L>=a.L-.004&&b.L<a.L+.06,'sáng tối gần như cũ');}
 // Mắt so với da ngay cạnh: đậm nhạt không giảm.
 const gap=d=>lab(d,at(160,98)).L-lab(d,at(145,98)).L,lip=d=>lab(d,at(160,150)).L-lab(d,at(160,138)).L;assert.ok(gap(out.data)>=gap(p.image.data)-.004,'mắt còn đậm');assert.ok(lip(out.data)>=lip(p.image.data)-.004,'môi còn đậm');
 // Khối mặt: bên sáng vẫn sáng hơn bên tối.
 assert.ok(lab(out.data,at(190,115)).L>lab(out.data,at(130,115)).L+.05);
});

test('da đã sáng thì hồng nhạt, không ngả cam (cùng một độ đậm cho mọi độ sáng sẽ ra da cam)',()=>{
 const p=person([228,206,198]),{out}=paint(p,1);for(const [x,y]of [[150,75],[172,75],[160,152]]){const b=lab(out.data,at(x,y));assert.ok(b.rich<.1,'không gắt '+b.rich.toFixed(3));assert.ok(b.hue<50,'không vàng cam '+b.hue.toFixed(0));}
 const dark=person([128,96,82]),deep=lab(paint(dark,1).out.data,at(160,75));assert.ok(deep.rich>.11,'da tối thì đậm hơn '+deep.rich.toFixed(3));
});

test('mảng đỏ cam do đèn hắt vào má dịu đi; môi vẫn đỏ',()=>{
 const p=person([150,125,110],{patch:[176,96,66]}),{out}=paint(p,.7),off=d=>{const a=lab(d,at(140,125)),b=lab(d,at(180,125));return Math.hypot(a.a/a.L-b.a/b.L,a.b/a.L-b.b/b.L);};
 assert.ok(off(out.data)<off(p.image.data)*.68,`${off(p.image.data).toFixed(3)} → ${off(out.data).toFixed(3)}`);
 const l=lab(out.data,at(160,138)),s=lab(out.data,at(160,150));assert.ok(l.a/l.L>s.a/s.L+.02,'môi đỏ hơn da');
});

test('áo, tóc và nền gần màu da đứng yên; ảnh đen trắng và ảnh không có da thì không làm gì',()=>{
 const p=person([150,132,120]),{out}=paint(p,1);let moved=0,n=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const near=((x-CX)/46)**2+((y-CY)/58)**2<1;if(near)continue;const i=at(x,y);n++;if(Math.abs(out.data[i]-p.image.data[i])+Math.abs(out.data[i+1]-p.image.data[i+1])+Math.abs(out.data[i+2]-p.image.data[i+2])>3)moved++;}
 assert.equal(moved,0,moved+' / '+n);
 const g=person([150,132,120],{grey:true});assert.equal(Rosy.measure(g.image,g.maps,g.faces),null,'đen trắng');
 const none=person([150,132,120]);none.maps.skin.fill(0);assert.equal(Rosy.measure(none.image,none.maps,none.faces),null,'không có da');
});

test('vẽ trong khung cắt ra đúng như vẽ cả ảnh, và làm hai lần không chồng thành đỏ gắt',()=>{
 const p=person([150,132,120]),plan=Rosy.measure(p.image,p.maps,p.faces),full=copy(p.image);Rosy.render(full,plan,{amount:.7});
 const [x0,y0,x1,y1]=Rosy.bounds(plan,W,H),bw=x1-x0,bh=y1-y0,part={width:bw,height:bh,data:new Uint8ClampedArray(bw*bh*4)};for(let y=0;y<bh;y++)part.data.set(p.image.data.subarray(at(x0,y+y0),at(x0,y+y0)+bw*4),y*bw*4);
 Rosy.render(part,plan,{amount:.7,x0,y0,frameWidth:W,frameHeight:H});let worst=0;for(let y=0;y<bh;y++)for(let k=0;k<bw*4;k++)worst=Math.max(worst,Math.abs(part.data[y*bw*4+k]-full.data[at(x0,y+y0)+k]));assert.ok(worst<=1,'lệch '+worst);
 const twice=copy(full);Rosy.render(twice,Rosy.measure(full,p.maps,p.faces),{amount:.7});const a=lab(full.data,at(160,75)),b=lab(twice.data,at(160,75));assert.ok(b.rich<a.rich*1.25,'không chồng '+a.rich.toFixed(3)+' → '+b.rich.toFixed(3));
});

test('Sáng mặt & người: flash nâng da nhiều, áo ít hơn, nền đứng yên, không mất nét và không cháy',()=>{
 const p=person([110,84,72]),plan=Person.flashPlan(p.image,p.maps,p.faces,null,null);assert.ok(plan);const out=copy(p.image);assert.ok(Person.flash(out,plan,{amount:1})>0);
 const up=(x,y)=>lab(out.data,at(x,y)).L-lab(p.image.data,at(x,y)).L;assert.ok(up(160,75)>.12,'da sáng lên '+up(160,75).toFixed(3));assert.ok(up(160,200)<up(160,75)*.8,'áo ít hơn');assert.ok(Math.abs(up(20,30))<.004&&Math.abs(up(300,200))<.004,'nền đứng yên');
 const ratio=d=>lin(d[at(160,98)+1])/lin(d[at(145,98)+1]);assert.ok(ratio(out.data)>ratio(p.image.data)*.72,'mắt vẫn đậm so với da');
 const bright=person([244,226,214]),b=copy(bright.image);Person.flash(b,Person.flashPlan(bright.image,bright.maps,bright.faces,null,null),{amount:1});let burnt=0;for(let y=70;y<90;y++)for(let x=140;x<180;x++)if(Math.min(...b.data.subarray(at(x,y),at(x,y)+3))>=255)burnt++;assert.equal(burnt,0,'da sáng không cháy trắng');
 const same=copy(p.image);assert.equal(Person.flash(same,plan,{amount:0}),0);assert.deepEqual(same.data,p.image.data);
});

test('rescueFace: 0 và không có khóa ra y hệt nhau từng điểm ảnh; khóa không có người thì ảnh giữ nguyên',()=>{
 const p=person([60,46,40]),run=keys=>{Film.clearCache();let image=copy(p.image);const ctx={getImageData:()=>copy(image),putImageData(im){image=copy(im);}};Film.applyToContext(ctx,W,H,keys);return image.data;};
 const base=run({rescueLight:1,rescueSharp:0});assert.deepEqual(run({rescueLight:1,rescueSharp:0,rescueFace:0}),base);assert.deepEqual(run({rescueLight:0,rescueSharp:0,rescueFace:1}),p.image.data);
 // Kéo sang trái: phần đèn người nhân với keep, nền sáng như cũ.
 const src=read('dist/darkroom/film-rescue.js');assert.match(src,/openPerson\(image,person,light,shared\.part\*keep\)/);assert.match(src,/keep<1\?'-'\+keep\.toFixed\(2\):''/,'bộ nhớ kết quả phân biệt mức');
});

test('hai khóa được khai báo đủ chỗ: lớp, nháp, công thức, cường độ, trong/ngoài vùng, nhắc cháy sáng',()=>{
 for(const f of ['effect-layers.js','session.js','ai-composer-recipes.js','filter-strength-core.js','adjust-scope-core.js','layer-parameters.mjs','preset-rules.mjs','recipe-description.mjs','layer-inspector.js'])for(const k of [/rosySkin|RayRosySkinCore\?\.defaults/,/rescueFace|RayFilmRescue\?\.defaults/])assert.match(read('dist/darkroom/'+f),k,f);
 assert.ok(read('dist/darkroom/exposure-guard-core.js').includes('rescueFace'));
 const html=read('dist/darkroom/index.html'),i=n=>html.indexOf('<script src="'+n+'"></script>');assert.ok(i('skin-tone.js')>0&&i('skin-tone.js')<i('rosy-skin-core.js')&&i('rosy-skin-core.js')<i('rosy-skin.js')&&i('workspace-dock.js')<i('face-light-ui.js'));
 assert.match(read('dist/sw.js'),/'darkroom\/rosy-skin-core\.js','darkroom\/rosy-skin\.js','darkroom\/face-light-ui\.js'/);
 assert.match(read('dist/darkroom/quality-editor.js'),/await waitFor\(window\.RayRosySkin,/,'lưu ảnh chờ tìm xong vùng da');
});

test('chỗ đặt: một hàng nút ngay dưới Cứu sáng, và hai thanh cạnh dãy màu phim',()=>{
 const ui=read('dist/darkroom/ai-composer-ui.js');for(const id of ['lamp','flash','rosy','tone'])assert.match(ui,new RegExp("chip\\('"+id+"'"));
 assert.ok(ui.indexOf("'aic-lights')")<ui.indexOf("'Lên màu theo ảnh','aic-group-label'"),'đứng trước Lên màu theo ảnh');
 assert.match(ui,/rosySkin:0\}/,'mức hồng là của người dùng, không thuộc kết quả AI');assert.match(ui,/s\.comparing&&rosyKept===null/,'xem ảnh trước thì da cũng là ảnh trước');
 const row=read('dist/darkroom/face-light-ui.js');assert.match(row,/ray-face-cell/);assert.match(row,/ray-preset-tools/);assert.match(read('dist/darkroom/film-amounts.js'),/data-face=rosySkin/,'v250: đứng chung hàng với Cường độ');
 const en=JSON.parse(read('source/i18n/en.json'));for(const k of ['Da hồng hào','✦ Da hồng hào','Sáng mặt & người','Sáng cả người','Flash mặt','Sắc đèn'])assert.ok(en[k],k);
});
