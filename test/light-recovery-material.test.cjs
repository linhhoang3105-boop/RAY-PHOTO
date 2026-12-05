const {test}=require('node:test'),assert=require('node:assert/strict');
const Light=require('../dist/darkroom/light-recovery-core.js'),Scope=require('../dist/darkroom/adjust-scope-core.js');
const linear=value=>{value/=255;return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;},Y=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]),ev=(a,b,i)=>Math.log2((Y(b,i)+1e-8)/(Y(a,i)+1e-8));
function fixture(skin=[30,25,20],hasSkin=true){const W=128,H=160,data=new Uint8ClampedArray(W*H*4),permission={adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:.5,adjustRegionY:.55,adjustRegionRX:.25,adjustRegionRY:.4,adjustRegionFeather:0},at=Scope.weight(permission,W,H),skinRegion={adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:.5,adjustRegionY:.325,adjustRegionRX:.15,adjustRegionRY:.175,adjustRegionFeather:0};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const inside=at(x,y)>0,rgb=!inside?[180,190,200]:y<104?skin:y>=124&&y<130&&x>55&&x<73?[245,246,248]:[8,10,9];data.set([...rgb,255],(y*W+x)*4);}
 return{image:{width:W,height:H,data},plan:{version:2,stage:'light',field:{cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1},people:[{id:'confirmed-face',permission,...(hasSkin?{skinRegion}:{}),ev:2.1616,confidence:.95,noise:.015}],sceneEV:0,flashEV:0,maxEV:2.5,mode:'natural',warmth:0,brightnessEV:.7},at};}
function render(f){const out={...f.image,data:f.image.data.slice()},debug={};Light.apply(out,f.plan,{debug});return{out,debug};}
function faceValues(f,rendered,key){const values=[];for(let y=48;y<78;y++)for(let x=53;x<75;x++){const n=y*f.image.width+x;values.push(key?rendered.debug[key][n]:ev(f.image.data,rendered.out.data,n*4));}return values.sort((a,b)=>a-b);}

test('confirmed low-RGB warm skin receives visible bounded fill while black cloth, background and logo stay protected',()=>{
 const f=fixture(),before=JSON.stringify(f.plan),result=render(f),lift=faceValues(f,result),material=faceValues(f,result,'material');assert.ok(material[material.length>>1]>.55,'skin material evidence must survive low absolute chroma');assert.ok(lift[lift.length>>1]>.7,'a reliable dark face must not be starved by black-fabric protection');assert.ok(lift.at(-1)<=f.plan.maxEV+.03);
 for(let y=0;y<160;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4;if(!f.at(x,y))assert.deepEqual(result.out.data.slice(i,i+4),f.image.data.slice(i,i+4),'flash leaves certain background unchanged');if(y>=110&&y<120&&f.at(x,y))for(let c=0;c<3;c++)assert.ok(result.out.data[i+c]-f.image.data[i+c]<=6,'black garment retains its black point');for(let c=0;c<3;c++)assert.ok(result.out.data[i+c]<255,'no new clipped skin, cloth or logo channel');}
 const center=(64*128+64)*4,gains=[0,1,2].map(c=>linear(result.out.data[center+c])/linear(f.image.data[center+c]));assert.ok(Math.max(...gains)/Math.min(...gains)<1.08,'fill preserves the observed linear RGB ratios instead of whitening skin toward a fixed color');
 assert.equal(JSON.stringify(f.plan),before,'the fix changes material evidence rather than raising recipe EV');
});

test('identical face and neck colors keep identical response across a missing semantic skin boundary',()=>{
 const f=fixture(),result=render(f),above=(79*128+64)*4,below=(80*128+64)*4;assert.deepEqual(f.image.data.slice(above,above+4),f.image.data.slice(below,below+4));assert.deepEqual(result.out.data.slice(above,above+4),result.out.data.slice(below,below+4),'semantic coverage is a material sample, never an EV stencil');assert.ok(Math.abs(result.debug.material[above/4]-result.debug.material[below/4])<1e-7);
 const extended=fixture();extended.plan.people[0].skinRegion.adjustRegionY=.4;extended.plan.people[0].skinRegion.adjustRegionRY=.25;assert.deepEqual(render(extended).out.data,result.out.data,'adding more of the same observed skin does not paint a second bright patch');
});

test('source-relative skin evidence remains useful across exposure changes without turning near-black fabric into skin',()=>{
 const responses=[];for(const skin of [[15,13,10],[30,25,20],[60,50,40]]){const f=fixture(skin),result=render(f),material=faceValues(f,result,'material');responses.push(material[material.length>>1]);assert.ok(responses.at(-1)>.55,'relative color evidence should not vanish as RGB falls');const i=(115*128+64)*4;for(let c=0;c<3;c++)assert.ok(result.out.data[i+c]-f.image.data[i+c]<=6);}
 assert.ok(Math.max(...responses)-Math.min(...responses)<.25,'exposure changes must not switch a reliable skin prototype into neutral black cloth');
});

test('without trustworthy semantic material samples the same dark pixels retain the conservative fallback',()=>{
 const known=fixture(),unknown=fixture([30,25,20],false),a=faceValues(known,render(known)),b=faceValues(unknown,render(unknown));assert.ok(a[a.length>>1]>b[b.length>>1]*4,'stronger fill needs observed material evidence, not a guessed face ellipse');
});

test('small clipped or black outliers do not replace the observed dark-skin material prototype',()=>{
 const clean=fixture(),contaminated=fixture(),expected=render(clean);
 for(let y=25;y<79;y++)for(let x=46;x<82;x++){const i=(y*128+x)*4;if((x+y)%17===0)contaminated.image.data.set([255,255,255,255],i);else if((x*7+y)%29===0)contaminated.image.data.set([0,0,0,255],i);}
 const actual=render(contaminated),i=(66*128+64)*4;assert.deepEqual(contaminated.image.data.slice(i,i+4),clean.image.data.slice(i,i+4));assert.deepEqual(actual.out.data.slice(i,i+4),expected.out.data.slice(i,i+4),'trimmed material sampling rejects a few specular/no-data points without changing valid skin');assert.ok(Math.abs(actual.debug.material[i/4]-expected.debug.material[i/4])<1e-6);
});
