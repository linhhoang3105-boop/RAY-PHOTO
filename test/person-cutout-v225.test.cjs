'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Core=require('../dist/darkroom/person-cutout-core.js');
const W=256,H=256,inside=(x,y,l,t,r,b)=>x>=l&&x<r&&y>=t&&y<b;
// A person in a dark coat before a pale wall: head, body, and an arm held up beside the head.
const head=(x,y)=>Math.hypot(x-128,y-60)<26,body=(x,y)=>inside(x,y,88,84,168,256),arm=(x,y)=>inside(x,y,164,40,196,130)||inside(x,y,150,100,196,130);
const whole=(x,y)=>head(x,y)||body(x,y)||arm(x,y);
function scene(person,colour,saw,outline=person,point={x:.5,y:.6}){
 const rgba=new Uint8ClampedArray(W*H*4),data=new Uint8Array(W*H),piece=new Float32Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,c=colour(x,y);rgba.set([c[0]+(x*7+y*13)%9,c[1]+(x*5+y*3)%9,c[2]+(x+y*11)%9,255],i*4);data[i]=saw(x,y);piece[i]=0;}
 // The outliner's own habit: the whole figure, about two pixels too wide.
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let on=false;for(let v=-2;v<=2&&!on;v++)for(let u=-2;u<=2&&!on;u++)on=outline(x+u,y+v)&&x+u>=0&&x+u<W&&y+v>=0&&y+v<H;piece[y*W+x]=on?.97:.01;}
 return{mask:{width:W,height:H,data,id:'m'},pieces:[{width:W,height:H,data:piece,point}],rgba};
}
const coat=(x,y)=>head(x,y)?[205,160,135]:whole(x,y)?[45,42,50]:[215,212,205],at=(m,x,y)=>m.data[y*W+x];
test('a sleeve the body map lost comes back, up to its real edge and not beyond',()=>{
 const s=scene(whole,coat,(x,y)=>head(x,y)||body(x,y)?255:0),out=Core.complete(s.mask,s.pieces,s.rgba);
 assert.equal(out.completed,1);assert.equal(out.id,'m');for(const [x,y] of [[180,60],[180,100],[172,45],[190,120]])assert.ok(at(out,x,y)>240,x+','+y+' '+at(out,x,y));
 for(const [x,y] of [[201,80],[180,33],[230,100],[60,60],[156,60]])assert.ok(at(out,x,y)<30,x+','+y+' '+at(out,x,y));
 let wrong=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if((at(out,x,y)>127)!==whole(x,y))wrong++;assert.ok(wrong<500,'pixels on the wrong side: '+wrong);
});
test('half-seen cloth becomes solid; a hole in the middle of a dark coat closes',()=>{
 const s=scene(whole,coat,(x,y)=>!whole(x,y)?0:inside(x,y,100,150,150,215)?120:255),out=Core.complete(s.mask,s.pieces,s.rgba);
 for(const [x,y] of [[125,180],[104,155],[146,210],[101,180]])assert.ok(at(out,x,y)>235,x+','+y+' '+at(out,x,y));
});
test('a real gap stays open: the wall seen between an arm on the hip and the body is not filled',()=>{
 const gap=(x,y)=>inside(x,y,172,130,200,190),person=(x,y)=>(head(x,y)||body(x,y)||inside(x,y,164,110,216,210))&&!gap(x,y);
 const s=scene(person,(x,y)=>head(x,y)?[205,160,135]:person(x,y)?[45,42,50]:[215,212,205],(x,y)=>person(x,y)?255:0,(x,y)=>person(x,y)||gap(x,y)),keep=s.pieces[0].data;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(gap(x,y))keep[y*W+x]=.8;
 const out=Core.complete(s.mask,s.pieces,s.rgba);assert.equal(out.completed,0);assert.ok(at(out,186,160)<20,'gap '+at(out,186,160));assert.ok(at(out,208,160)>240);
});
test('nothing missing: the outline, soft hair edge included, stays as it was',()=>{
 const soft=(x,y)=>head(x,y)||body(x,y)||arm(x,y)?255:Math.hypot(x-128,y-60)<30?110:0,s=scene(whole,coat,soft),out=Core.complete(s.mask,s.pieces,s.rgba);let most=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(y<80)most=Math.max(most,Math.abs(at(out,x,y)-soft(x,y)));assert.equal(out.completed,0);assert.ok(most<=26,'changed by '+most);
});
test('smudges of the old backdrop far from the person go; a second person stays',()=>{
 const other=(x,y)=>inside(x,y,10,90,60,256),s=scene(whole,(x,y)=>other(x,y)?[150,40,40]:coat(x,y),(x,y)=>whole(x,y)||other(x,y)?255:inside(x,y,225,20,245,40)?90:0),out=Core.complete(s.mask,s.pieces,s.rgba);
 assert.ok(at(out,235,30)<8,'smudge '+at(out,235,30));assert.ok(at(out,35,180)>240,'the other person');
});
test('no use, no change: an outline of the wall, of nothing, or no outline at all returns the same mask',()=>{
 const s=scene(whole,coat,(x,y)=>whole(x,y)?255:0);assert.equal(Core.complete(s.mask,[],s.rgba),s.mask);assert.equal(Core.complete(s.mask,null,s.rgba),s.mask);
 assert.equal(Core.complete(s.mask,[{...s.pieces[0],data:new Float32Array(W*H).fill(.99)}],s.rgba),s.mask,'the whole picture');
 assert.equal(Core.complete(s.mask,[{...s.pieces[0],point:{x:.02,y:.02}}],s.rgba),s.mask,'does not hold its own point');assert.equal(Core.complete(s.mask,s.pieces,s.rgba.subarray(4)),s.mask);assert.equal(Core.complete(null,s.pieces,s.rgba),null);
});
test('both ways of cutting a person out use it, and any failure keeps the first cut-out',()=>{
 const js=fs.readFileSync(path.join(__dirname,'../dist/darkroom/compose-editor.js'),'utf8');assert.equal((js.match(/await subjectOf\(/g)||[]).length,2);assert.match(js,/RayPersonCutoutCore/);assert.doesNotMatch(js,/window\.RayCutoutCore/);
});
