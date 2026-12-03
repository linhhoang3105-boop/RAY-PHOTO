const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas'),Hair=require('../dist/darkroom/hair-core.js');
const code=fs.readFileSync(path.join(__dirname,'../source/editor/makeup/18-face-person-regions.js'),'utf8');
function person(cx,cy,w,h){return{g:{cx,cy,w,h,top:cy-h/2,bottom:cy+h/2,nx:cx,ny:cy},values:{hair:0}};}
function fixture(W=120,H=160){
 const m={width:W,height:H,hair:new Uint8Array(W*H),skin:new Uint8Array(W*H)},source=createCanvas(W,H),ctx=source.getContext('2d'),pixels=ctx.createImageData(W,H);
 for(let k=0;k<W*H;k++)pixels.data.set([220,217,205,255],k*4);
 const paint=(inside,color,skin=false,alpha=255)=>{for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=y*W+x;if(inside((x+.5)/W,(y+.5)/H)){pixels.data.set([...color,255],k*4);m.hair[k]=skin?0:alpha;m.skin[k]=skin?255:0;}}};
 const finish=people=>{ctx.putImageData(pixels,0,0);const h={source,document:{createElement:()=>createCanvas(1,1)},BEAUTY:{maps:m,people,instances:[],ready:{}}};vm.createContext(h);vm.runInContext(code,h);return{h,m,pixels,index:(u,v)=>Math.floor(v*H)*W+Math.floor(u*W)};};
 return{m,paint,finish};
}
const ellipse=(cx,cy,rx,ry)=>(u,v)=>((u-cx)/rx)**2+((v-cy)/ry)**2<1;
function overlap(){
 const f=fixture();
 f.paint(ellipse(.25,.23,.24,.16),[148,119,103]);
 f.paint(ellipse(.22,.31,.17,.105),[190,137,124],true);
 f.paint(ellipse(.57,.415,.31,.18),[28,26,29]);
 f.paint((u,v)=>u>.25&&u<.38&&v>.40&&v<.70||u>.76&&u<.86&&v>.40&&v<.69,[28,26,29]);
 f.paint((u,v)=>u>.25&&u<.38&&v>.68&&v<.70,[28,26,29],false,24);
 f.paint(ellipse(.56,.47,.19,.125),[195,144,130],true);
 f.paint((u,v)=>u>.93&&u<.97&&v>.75&&v<.80,[28,26,29]);
 return f.finish([person(.23,.31,.34,.20),person(.56,.44,.38,.26)]);
}
test('overlapping blonde and black heads keep independent dye through the foreground left side and soft long ends',()=>{
 const {h,m,pixels,index}=overlap(),hair=m.hair.slice(),skin=m.skin.slice();
 // The geometry-only fallback reproduces the old split across the black head.
 const doc=h.document;h.document=undefined;h.beautyAssignPeople();assert.equal(m.hairOwners[index(.30,.37)],1);assert.equal(m.hairOwners[index(.29,.69)],0);
 h.document=doc;h.beautyAssignPeople();
 for(const [u,v]of [[.30,.37],[.29,.60],[.29,.69],[.80,.62]])assert.equal(m.hairOwners[index(u,v)],2,`foreground hair at ${u},${v}`);
 assert.equal(m.hairOwners[index(.20,.15)],1);assert.equal(m.hairOwners[index(.95,.77)],0,'disconnected background detection stays unowned');
 assert.deepEqual(m.hair,hair);assert.deepEqual(m.skin,skin);
 const dyed=pixels.data.slice();Hair.apply(dyed,m.width,m.height,m,[{hair:0},{hair:1,hairColor:'#a2a1a0'}]);
 for(const [u,v]of [[.30,.37],[.29,.60]]){const k=index(u,v)*4;assert.notDeepEqual(dyed.slice(k,k+3),pixels.data.slice(k,k+3));}
 for(const [u,v]of [[.20,.15],[.56,.47],[.95,.77]]){const k=index(u,v)*4;assert.deepEqual(dyed.slice(k,k+4),pixels.data.slice(k,k+4));}
});
test('a separate dark blonde side lock is seeded by matching geometry and appearance instead of borrowing foreground dye',()=>{
 const {h,m,index}=overlap(),k=index(.43,.24),ctx=h.source.getContext('2d');
 // A detailed crop can recover a temple lock disconnected from the blonde crown.
 for(let y=35;y<43;y++)for(let x=48;x<55;x++){const i=y*m.width+x;m.hair[i]=255;m.skin[i]=0;ctx.fillStyle='#684d46';ctx.fillRect(x,y,1,1);}
 h.beautyAssignPeople();assert.equal(m.hairOwners[k],1);assert.equal(m.hairOwners[index(.30,.37)],2);
});
test('a third person without a visible crown keeps usable earlier ownership',()=>{
 const f=fixture(60,40),people=[person(.117,.3,.15,.2),person(.45,.3,.15,.2),person(.817,.3,.15,.2)];
 f.paint((u,v)=>u>.03&&u<.09&&v>.05&&v<.95,[145,116,102]);f.paint((u,v)=>u>.43&&u<.49&&v>.05&&v<.95,[26,25,28]);f.paint((u,v)=>u>.78&&u<.84&&v>.50&&v<.95,[75,45,37]);
 const {h,m,index}=f.finish(people),owners=new Uint8Array(m.hair.length);for(let y=0;y<40;y++)for(let x=0;x<60;x++)if(m.hair[y*60+x])owners[y*60+x]=x<10?1:x<35?2:3;
 const before=m.hair.slice();assert.equal(h.beautyRefineHairOwners(m,owners,people),true);assert.equal(owners[index(.80,.80)],3);assert.deepEqual(m.hair,before);
});
test('equal-color touching heads retain uncertainty at the shared boundary while keeping each long side',()=>{
 const f=fixture(60,80);f.paint((u,v)=>(u>.15&&u<.20||u>.80&&u<.85)&&v>.1&&v<.9||u>.15&&u<.85&&v>.48&&v<.52,[30,30,30]);
 const {h,m,index}=f.finish([person(.175,.3,.15,.25),person(.825,.3,.15,.25)]),owners=new Uint8Array(m.hair.length);
 assert.equal(h.beautyRefineHairOwners(m,owners,h.BEAUTY.people),true);assert.equal(owners[index(.17,.85)],1);assert.equal(owners[index(.82,.85)],2);assert.equal(owners[index(.50,.50)],0);
});
test('an unreadable source falls back without modifying existing owners',()=>{
 const {h,m}=overlap(),owners=new Uint8Array(m.hair.length).fill(1),before=owners.slice();h.document={createElement(){throw new Error('unreadable source');}};
 assert.equal(h.beautyRefineHairOwners(m,owners,h.BEAUTY.people),false);assert.deepEqual(owners,before);
});
