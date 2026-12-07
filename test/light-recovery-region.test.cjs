const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Light=require('../dist/darkroom/light-recovery-core.js'),Scope=require('../dist/darkroom/adjust-scope-core.js'),Recovery=require('../dist/darkroom/ai-light-recovery.js');
// The v160 engine, frozen: saved 'smooth' layers must keep rendering exactly as they did.
function legacyEngine(){
 const file=path.join(__dirname,'fixtures/legacy/light-recovery-core-v160.js'),dist=path.join(__dirname,'../dist/darkroom'),module={exports:{}};
 new Function('module','exports','require',fs.readFileSync(file,'utf8'))(module,module.exports,id=>require(id.startsWith('./')?path.join(dist,id):id));
 return module.exports;
}
const Old=legacyEngine();
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;},Y=(d,i)=>.2126*linear(d[i])+.7152*linear(d[i+1])+.0722*linear(d[i+2]);
const rect=(x,y,rx,ry,feather=0)=>({adjustRegion:'in',adjustRegionShape:'rect',adjustRegionX:x,adjustRegionY:y,adjustRegionRX:rx,adjustRegionRY:ry,adjustRegionFeather:feather});
// Backlit portrait like the user's sunset photo: a dark face and a black cap the sun
// rims to the same luminance and the warm sunset tints near skin colour, so only
// the measured skin region tells them apart.
const HAT=[33,31,26],FACE=[[30,26,21],[29,27,20],[31,25,21],[30,26,22]],COAT=[3,4,2];
function scene(material,{skin=true}={}){
 const W=128,H=160,data=new Uint8ClampedArray(W*H*4),permission=rect(.5,.5,.27,.45),at=Scope.weight(permission,W,H),skinRegion=rect(.5,.39,.13,.15,.2);
 const part=(x,y)=>!at(x,y)?'sky':y>=18&&y<42&&x>=38&&x<90?'hat':y>=42&&y<88&&x>=46&&x<82?'face':'coat';
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const kind=part(x,y),rgb=kind==='sky'?[180,190,200]:kind==='hat'?HAT:kind==='face'?FACE[((x>>3)+(y>>3))%4]:COAT;data.set([...rgb,255],(y*W+x)*4);}
 const plan={version:2,stage:'light',field:{cx:.5,cy:.5,rx:2,ry:2,angle:0,softness:1},people:[{id:'p',permission,ev:3.4,confidence:.95,noise:.01}],sceneEV:0,flashEV:.3,maxEV:4,mode:'hard',warmth:0,brightnessEV:.7};
 if(skin)plan.people[0].skinRegion=skinRegion;if(material)plan.material=material;
 return{W,H,image:{width:W,height:H,data},plan,part};
}
function render(engine,f,options={}){const out={...f.image,data:f.image.data.slice()};engine.setSource({fixture:JSON.stringify(f.plan)+Math.random()});engine.apply(out,f.plan,options);return out;}
function meanEV(f,out,kind,inset=4){
 let sum=0,n=0;for(let y=0;y<f.H;y++)for(let x=0;x<f.W;x++){if(f.part(x,y)!==kind)continue;let edge=false;for(let k=-inset;k<=inset&&!edge;k++)if(f.part(x+k,y)!==kind||f.part(x,y+k)!==kind)edge=true;if(edge)continue;const i=(y*f.W+x)*4;sum+=Math.log2((Y(out.data,i)+1e-8)/(Y(f.image.data,i)+1e-8));n++;}
 return sum/n;
}

test('material "region" validates; other material names are still rejected',()=>{
 const f=scene('region');assert.equal(Light.validate(f.plan).material,'region');
 assert.throws(()=>Light.validate({...f.plan,material:'regional'}));assert.throws(()=>Light.validate({...f.plan,material:1}));
});

test('saved v160 layers render byte-identical: "smooth", no material and the film flash ambient',()=>{
 for(const [material,extra] of [['smooth',{}],[undefined,{}],['smooth',{ambientEV:-1.4}],['smooth',{flashEV:1.2,warmth:.4}]]){
  const f=scene(material);Object.assign(f.plan,extra);
  for(const options of [{},{amount:.6,brightness:.4},{draft:true}]){
   const a=render(Light,f,options),b=render(Old,f,options);
   assert.ok(Buffer.from(a.data).equals(Buffer.from(b.data)),'identical to v160 for '+JSON.stringify([material,extra,options]));
  }
 }
});

test('region light keeps a sun-rimmed black cap dark while the face gets the same lift',()=>{
 const smooth=scene('smooth'),region=scene('region'),a=render(Light,smooth),b=render(Light,region);
 const hatSmooth=meanEV(smooth,a,'hat'),hatRegion=meanEV(region,b,'hat'),faceSmooth=meanEV(smooth,a,'face'),faceRegion=meanEV(region,b,'face');
 assert.ok(faceSmooth>2,'the dark face is lit: '+faceSmooth);
 assert.ok(hatSmooth>faceSmooth-1,'v160 spreads almost the face light onto the cap (grey fog): '+hatSmooth);
 assert.ok(hatRegion<hatSmooth-.5,'the cap stays clearly darker in region mode: '+hatRegion+' vs '+hatSmooth);
 assert.ok(faceRegion>faceSmooth-.35,'the face keeps its light: '+faceRegion+' vs '+faceSmooth);
 // No dark ring: along the cap's lower edge the light falls off smoothly, never below the cap's own lift.
 const ring=[];for(let x=50;x<78;x++){const i=(40*region.W+x)*4;ring.push(Math.log2((Y(b.data,i)+1e-8)/(Y(region.image.data,i)+1e-8)));}
 assert.ok(Math.min(...ring)>=hatRegion-.25,'no dark outline where cap meets face: '+Math.min(...ring)+' vs '+hatRegion);
 for(let y=0;y<region.H;y++)for(let x=0;x<region.W;x++)if(region.part(x,y)==='sky'){const i=(y*region.W+x)*4;assert.deepEqual(b.data.slice(i,i+4),region.image.data.slice(i,i+4),'background untouched');}
});

test('region without a measured skin region renders exactly like smooth',()=>{
 const a=render(Light,scene('smooth',{skin:false})),b=render(Light,scene('region',{skin:false}));
 assert.ok(Buffer.from(a.data).equals(Buffer.from(b.data)));
});

test('new recovery runs use region light and the film tone keeps deep blacks',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../dist/darkroom/ai-light-recovery.js'),'utf8');
 assert.match(src,/const descriptor=\{version:2,stage:'light',material:'region',/);
 const tone=/const FILM_TONE=(\{[^}]+\})/.exec(src)[1],p=Function('return '+tone)();
 assert.ok(p.lift<=.06&&p.toneBlacks<0&&p.contrast>=.15,'less lift and a black point for the film tone: '+tone);
 assert.equal(typeof Recovery.generate,'function');
});
