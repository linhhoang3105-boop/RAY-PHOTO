/* v255: kéo Sắc độ cao, tường và trời gần trắng không loang hồng/xanh; da vẫn hồng; ảnh, công thức lưu trước đó ra đúng từng điểm ảnh. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),load=f=>import(pathToFileURL(path.join(__dirname,'..',f)).href);
const Shade=require('../dist/darkroom/color-shade.js'),Looks=require('../dist/darkroom/ray-film-looks.js');
// Sắc riêng đo từ app: Bên cửa sổ, Lá non, Tan Học, Phố lặng, Phố lên đèn; và ảnh không màu phim.
const FILMS={cuaso:[[.328,-.006,.014],[.534,-.007,.016],[.758,-.005,.014],[.917,-.002,.012]],lanon:[[.299,-.014,.011],[.528,-.018,.022],[.784,-.017,.026],[.947,-.013,.022]],tanhoc:[[.293,.009,.011],[.52,.014,.024],[.771,.017,.044],[.936,.013,.049]],
 pholang:[[.254,-.004,0],[.503,-.003,.01],[.791,-.001,.021],[.955,0,.022]],lenden:[[.273,-.002,-.021],[.506,.003,-.021],[.769,.007,-.015],[.931,.007,-.01]],khong:null};
const lookOf=(cast,even)=>Looks.LOOKS[Shade.lookFor(cast,even)],lab=c=>[...Looks.toOklab(...c,[0,0,0])];
function rgb(L,a,b){const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3,f=v=>v<=.0031308?12.92*Math.max(0,v):1.055*v**(1/2.4)-.055;return[f(4.0767416621*l-3.3077115913*m+.2309699292*s),f(-1.2684380046*l+2.6097574011*m-.3413193965*s),f(-.0041960863*l-.7034186147*m+1.707614701*s)];}
// Hai điểm gần trắng lệch nhau rất ít thì sau Sắc độ 100 lệch gấp mấy lần (lấy hướng xấu nhất).
function worst(look){let top=0;const at=(L,a,b)=>{const p=rgb(L,a,b);return p.some(v=>v>1)?null:lab(look.paint(look,...p,1,[0,0,0]));},e=.002;
 for(let L=.65;L<.93;L+=.05)for(let a=-.028;a<=.029;a+=.004)for(let b=-.028;b<=.053;b+=.004){const o=at(L,a,b),u=o&&at(L,a+e,b),v=u&&at(L,a,b+e);if(!v)continue;const J=[u[1]-o[1],v[1]-o[1],u[2]-o[2],v[2]-o[2]].map(x=>x/e),S=J.reduce((s,x)=>s+x*x,0),d=J[0]*J[3]-J[1]*J[2];top=Math.max(top,Math.sqrt((S+Math.sqrt(Math.max(0,S*S-4*d*d)))/2));}return top;}

test('tường gần trắng: chênh lệch nhỏ không bị phóng to ở màu phim nào',()=>{
 for(const [id,cast] of Object.entries(FILMS)){const now=worst(lookOf(cast,true)),was=worst(lookOf(cast,false));assert.ok(now<2.3,id+' '+now.toFixed(2));/* phim lạnh gần như không ngà nên trước đó cũng ít loang */assert.ok(was>now*(id==='lenden'?1.1:1.4),id+' trước '+was.toFixed(2)+' nay '+now.toFixed(2));}
});

test('không khí cũ vẫn mạnh, da và son vẫn như trước',()=>{
 for(const [id,cast] of Object.entries(FILMS))for(const c of [[.86,.66,.58],[.75,.55,.46],[.93,.76,.68]]){const a=lab(lookOf(cast,false).paint(lookOf(cast,false),...c,1,[0,0,0])),b=lab(lookOf(cast,true).paint(lookOf(cast,true),...c,1,[0,0,0]));assert.ok(Math.hypot(a[1]-b[1],a[2]-b[2])<.013&&Math.abs(a[0]-b[0])<.01,id+' da '+a.map(v=>v.toFixed(3))+' / '+b.map(v=>v.toFixed(3)));}
 for(const id of ['cuaso','lanon','tanhoc','pholang','khong']){const o=lab(lookOf(FILMS[id],true).paint(lookOf(FILMS[id],true),.93,.93,.93,1,[0,0,0]));assert.ok(Math.hypot(o[1],o[2])>.035,id+' trắng ngả màu giấy cũ');}
 const red=lab(lookOf(FILMS.cuaso,true).paint(lookOf(FILMS.cuaso,true),.8,.12,.14,1,[0,0,0]));assert.ok(red[1]>.08&&red[1]>red[2]*1.5,'son vẫn đỏ đô');
});

test('ảnh, bản nháp và công thức đã lưu ra đúng từng điểm ảnh như v254; kéo thanh từ v255 mới dùng cách mới',async()=>{
 const make=()=>{const d=new Uint8ClampedArray(48*48*4);for(let i=0;i<48*48;i++){d[i*4]=(i*37)%256;d[i*4+1]=(i*91+(i>>3))%256;d[i*4+2]=(i*53+(i>>5)*7)%256;d[i*4+3]=255;}return{data:d,width:48,height:48};},hash=o=>{const im=make();Shade.apply(im,o);return crypto.createHash('sha1').update(im.data).digest('hex').slice(0,12);};
 assert.deepEqual([hash({amount:.6}),hash({amount:1,cast:FILMS.cuaso}),hash({amount:.5,cast:FILMS.tanhoc}),hash({amount:.8,cast:FILMS.lenden})],['f0b64fbc93b1','7c1be89c35bc','bcd32d0b789a','4c2694f705ea']);
 assert.notEqual(hash({amount:1,cast:FILMS.cuaso,even:true}),hash({amount:1,cast:FILMS.cuaso}));
 assert.equal(Shade.evened({raySacDoPhim:1}),false);assert.equal(Shade.evened({}),false);assert.equal(Shade.evened({raySacDoPhim:2}),true);
 assert.match(read('dist/darkroom/color-shade-ui.js'),/raySacDoPhim=Shade\.active\(P\)\?2:0/);assert.match(read('dist/darkroom/effect-layers.js'),/raySacDoPhim:2\}/);
 const rules=await load('dist/darkroom/preset-rules.mjs');for(const v of [1,2]){const saved=rules.validate(JSON.parse(JSON.stringify(rules.capture({p:{...rules.defaults,raySacDo:.6,raySacDoPhim:v,temp:.2},layers:[],preset:'Gốc'},'Thử Sắc độ'))));assert.equal(saved.layers[0].raySacDoPhim,v);}
});
