/* v261: "Làm nét mặt AI" gives each eye its own map, so an iris stays as dark as the model drew it. Synthetic data only. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Core=require('../dist/darkroom/face-ai-core.js'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),S=Core.SIZE,N=S*S;
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,Y=(r,g,b)=>.2126*linear(r/255)+.7152*linear(g/255)+.0722*linear(b/255);
const SKIN=[214,170,150],IRIS=[26,20,18],SMEAR=[88,120,122],GLINT=[250,250,250];
const W=600,H=600,T={a:1.6,b:.12,tx:-250,ty:-190},SCALE=Math.hypot(T.a,T.b);
const OVAL=Core.OVAL.map((_,k)=>{const a=2*Math.PI*k/Core.OVAL.length-Math.PI/2;return[256+150*Math.cos(a),290+190*Math.sin(a)];});
const face=(over={})=>({oval:OVAL,eyes:Core.TEMPLATE.slice(0,2).map(p=>[...p]),n:Math.round(S/SCALE),weight:1,...over});
const near=(u,v,list=Core.TEMPLATE.slice(0,2))=>Math.min(...list.map(([x,y])=>Math.hypot(u-x,v-y)));
// The model's drawing: skin, two dark irises with a small catch light. The photo: the same eyes smeared, greyed and tinted teal.
const drawn=(u,v)=>{const d=near(u,v);return near(u-3,v+4)<3?GLINT:d<13?IRIS:SKIN;};
const smeared=(u,v)=>{const k=Math.exp(-((near(u,v)/15)**2));return SKIN.map((s,c)=>s+(SMEAR[c]-s)*k);};
function tensor(paint){const out=new Float32Array(3*N);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const p=paint(x+.5,y+.5);for(let c=0;c<3;c++)out[c*N+y*S+x]=p[c]/127.5-1;}return out;}
const AI=tensor(drawn),INPUT=tensor(smeared),DETAIL=Core.detail(AI,INPUT,face());let made=0;
function layer(eyes,over={}){return{version:3,model:Core.MODEL,id:'eyes-'+(++made),source:{width:W,height:H},faces:[{t:[T.a,T.b,T.tx,T.ty],n:DETAIL.n,q:DETAIL.q,weight:1,boost:1,oval:OVAL,map:Core.toBase64(DETAIL.map),...(eyes?{eyes:eyes.map(e=>({...e,map:Core.toBase64(e.map)}))}:{})}],...over};}
function photo(w=W,h=H,paint=smeared){const im={width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(255)};for(let y=0;y<h;y++)for(let x=0;x<w;x++){const [u,v]=Core.forward(T,(x+.5)*W/w,(y+.5)*H/h);im.data.set(paint(u,v),(y*w+x)*4);}return im;}
const at=(im,u,v)=>{const [x,y]=Core.inverse(T,u,v),k=im.width/W,i=(Math.floor(y*k)*im.width+Math.floor(x*k))*4;return[...im.data.subarray(i,i+3)];};
const stops=(im,p,q)=>Math.log2(Y(...at(im,...p))/Y(...at(im,...q))),bytes=im=>Buffer.from(im.data.buffer);
const EYES=Core.eyePatches(AI,INPUT,face()),[LEFT,RIGHT]=Core.TEMPLATE,CHEEK=[LEFT[0],LEFT[1]+62],BLACK=[LEFT[0]-6,LEFT[1]+3];

test('an iris keeps the depth the model drew and loses the tint of the smear',()=>{
 assert.equal(EYES.length,2);assert.ok(EYES.every(e=>e.sure>.95&&e.map.length===4*e.size[0]*e.size[1]));
 const before=photo(),old=photo(),now=photo();Core.render(old,layer(null),{});Core.render(now,layer(EYES),{});
 const want=Math.log2(Y(...IRIS)/Y(...SKIN)),was=stops(old,BLACK,CHEEK),is=stops(now,BLACK,CHEEK);
 assert.ok(want<-4.5&&was>want+1.5,'the face map alone leaves the iris grey: '+was.toFixed(2)+' of '+want.toFixed(2));
 assert.ok(Math.abs(is-want)<.8,'the iris is as dark as drawn: '+is.toFixed(2)+' of '+want.toFixed(2));
 const tint=p=>Math.log2((p[2]+1)/(p[0]+1));assert.ok(tint(at(before,...BLACK))>.1,'the smear is teal');assert.ok(tint(at(now,...BLACK))<.05,'the iris no longer is: '+at(now,...BLACK));
 const glint=[RIGHT[0]+3,RIGHT[1]-4];assert.ok(stops(now,glint,CHEEK)>stops(old,glint,CHEEK)+.3,'the catch light is clear');
 assert.deepEqual(at(now,...CHEEK),at(old,...CHEEK),'skin away from the eyes is as before');
});
test('light and skin colour around the eyes stay those of the photo',()=>{
 const dim=(u,v)=>smeared(u,v).map((c,i)=>c*[.62,.5,.4][i]),im=photo(W,H,dim),before=photo(W,H,dim);Core.render(im,layer(EYES),{});
 for(const p of [[LEFT[0],LEFT[1]+27],[RIGHT[0]-32,RIGHT[1]+10]]){const a=at(im,...p),b=at(before,...p);a.forEach((v,c)=>assert.ok(Math.abs(v-b[c])<14,p+': '+a+' / '+b));}
 assert.ok(at(im,...BLACK).every(v=>v<26),String(at(im,...BLACK)));
});
test('no eye is drawn where the photo shows none, none on tiny faces, none from an older plan',()=>{
 const covered=tensor((u,v)=>Math.hypot(u-LEFT[0],v-LEFT[1])<75?SKIN.map((s,c)=>s+(u*7+v*3+c)%5):smeared(u,v)),seen=Core.eyePatches(AI,covered,face());
 assert.equal(seen.length,1);assert.ok(Math.abs(seen[0].at[0]-RIGHT[0])<1);
 assert.deepEqual(Core.eyePatches(AI,INPUT,face({n:100})),[]);const mid=Core.eyePatches(AI,INPUT,face({n:135}));assert.ok(mid[0].sure>.3&&mid[0].sure<.7);
 assert.deepEqual(Core.eyePatches(AI,INPUT,face({eyes:undefined})),[]);assert.deepEqual(Core.eyePatches(AI,INPUT,face({eyes:[[10,10],[130,10]]})),[]);
});
test('strength slides from the photo to the full eye; zero changes nothing',()=>{
 const clean=photo(),zero=photo(),half=photo(),full=photo();Core.render(zero,layer(EYES),{amount:0});assert.ok(bytes(zero).equals(bytes(clean)));
 Core.render(half,layer(EYES),{amount:.5});Core.render(full,layer(EYES),{amount:1});const [a,b,c]=[clean,half,full].map(im=>stops(im,BLACK,CHEEK));assert.ok(a>b+.4&&b>c+.4,[a,b,c].join());
});
test('preview, full size, the face box alone and a redrawn blurred person (version 4) all get the same eyes',()=>{
 const full=photo(),small=photo(W/2,H/2),d=layer(EYES);Core.render(full,d,{});Core.render(small,layer(EYES),{});
 let sum=0,n=0;for(let v=-20;v<=20;v+=2)for(let u=-32;u<=32;u+=2){const [x,y]=Core.inverse(T,LEFT[0]+u,LEFT[1]+v),X=Math.floor(x/2),Yy=Math.floor(y/2);let mean=0;for(const [p,q]of [[0,0],[1,0],[0,1],[1,1]])mean+=full.data[((2*Yy+q)*W+2*X+p)*4+1]/4;sum+=Math.abs(mean-small.data[(Yy*W/2+X)*4+1]);n++;}assert.ok(sum/n<7,'preview / full '+(sum/n).toFixed(2));
 const [box]=Core.regions(d,W,H),clean=photo(),piece={width:box.width,height:box.height,data:new Uint8ClampedArray(box.width*box.height*4)};for(let y=0;y<box.height;y++)piece.data.set(clean.data.subarray(((box.y+y)*W+box.x)*4,((box.y+y)*W+box.x+box.width)*4),y*box.width*4);
 Core.render(piece,d,{frameWidth:W,frameHeight:H,x0:box.x,y0:box.y});let off=0;for(let y=0;y<box.height;y++)for(let x=0;x<box.width*4;x++)off=Math.max(off,Math.abs(piece.data[y*box.width*4+x]-full.data[((box.y+y)*W+box.x)*4+x]));assert.ok(off<=2,'region of the face / whole photo '+off);
 const blurred=Core.redraw(AI,INPUT,face({matte:new Uint8Array(64*64).fill(255)})),four=layer(EYES,{version:4});Object.assign(four.faces[0],{n:blurred.n,q:blurred.q,map:Core.toBase64(blurred.map),cover:Core.toBase64(new Uint8Array(Core.COVER**2).fill(255))});delete four.faces[0].boost;
 const redrawn=photo();Core.render(redrawn,four,{});assert.ok(stops(redrawn,BLACK,CHEEK)<-4,'version 4: '+stops(redrawn,BLACK,CHEEK));
});
test('damaged eye data is refused, layers saved before v261 stay valid, and the app stores the eyes',()=>{
 const good=layer(EYES),bad=patch=>{const d=layer(EYES);Object.assign(d.faces[0].eyes[0],patch);return d;};assert.equal(Core.validate(good).faces[0].eyes.length,2);
 for(const patch of [{at:[1,2,3]},{at:[100,100,NaN,30]},{at:[100,100,400,30]},{size:[4,30]},{size:[500,30]},{sure:2},{map:good.faces[0].eyes[0].map.slice(8)},{map:5}])assert.throws(()=>Core.validate(bad(patch)),JSON.stringify(patch).slice(0,60));
 const many=layer(EYES);many.faces[0].eyes.push(many.faces[0].eyes[0]);assert.throws(()=>Core.validate(many));
 assert.equal(Core.validate(layer(null)).faces[0].eyes,undefined);assert.equal(Core.validate(layer([])).faces[0].eyes,undefined);
 assert.ok(good.faces[0].eyes.reduce((s,e)=>s+e.map.length,0)<80000,'small enough to save in a draft');
 assert.match(read('dist/darkroom/face-ai-worker.js'),/eyes:RayFaceAICore\.eyePatches\(/);const js=read('dist/darkroom/face-ai.js');assert.match(js,/eyes:f\.eyes/);assert.match(js,/eyes:\(r\.eyes\|\|\[\]\)\.map\(/);
});
