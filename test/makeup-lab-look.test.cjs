/* v137: Makeup mở ảnh như đang thấy trong RAY (màu, bộ lọc, lớp hiệu ứng), không phải ảnh gốc.
   Ảnh cuối không đổi; khung xem = ảnh đã chỉnh + phần makeup × độ dốc của chuỗi hiệu ứng. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Core=require('../dist/darkroom/makeup-lab-core.js');
let seed=3;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
// Một "chuỗi hiệu ứng" giả theo từng điểm: nâng sáng kiểu phơi sáng + cong tông + ấm, khác nhau theo kênh.
const pipeline=(v,c)=>{const x=v/255,lin=x<=.04045?x/12.92:((x+.055)/1.055)**2.4,g=lin*[1.9,1.6,1.3][c],s=g<=.0031308?g*12.92:1.055*g**(1/2.4)-.055,curve=s+.12*s*(1-s);return Math.max(0,Math.min(255,Math.round(curve*255+[6,0,-8][c])));};
const graded=d=>{const out=new Uint8ClampedArray(d.length);for(let i=0;i<d.length;i+=4){for(let c=0;c<3;c++)out[i+c]=pipeline(d[i+c],c);out[i+3]=d[i+3];}return out;};

test('where the Lab draws no makeup the preview is exactly the edited photo',()=>{
 const n=64*4,plain=new Uint8ClampedArray(n).map((_,i)=>i%4===3?255:Math.floor(rnd()*256)),edited=graded(plain);
 const slope=Core.lookSlope(plain,graded(plain),graded(Core.lookShift(plain)));
 for(const s of [slope,null]){const d=new Uint8ClampedArray(plain);Core.applyLook(d,edited,plain,s);assert.deepEqual(Array.from(d),Array.from(edited));}
});

test('makeup seen through the edits follows the real edited result much closer than adding it unchanged',()=>{
 const n=400*4,plain=new Uint8ClampedArray(n),lab=new Uint8ClampedArray(n);
 for(let i=0;i<n;i+=4){const skin=40+rnd()*120;plain.set([skin+30,skin,skin-15,255],i);lab.set([plain[i]+18+rnd()*10,plain[i+1]+4,plain[i+2]+8,255],i);} // má hồng, sáng da
 const edited=graded(plain),truth=graded(lab),slope=Core.lookSlope(plain,edited,graded(Core.lookShift(plain)));
 const err=d=>{let e=0,k=0;for(let i=0;i<n;i+=4)for(let c=0;c<3;c++){e+=Math.abs(d[i+c]-truth[i+c]);k++;}return e/k;};
 const withSlope=Core.applyLook(new Uint8ClampedArray(lab),edited,plain,slope),plainAdd=Core.applyLook(new Uint8ClampedArray(lab),edited,plain,null);
 assert.ok(err(withSlope)<1.6,'close to the real result: '+err(withSlope).toFixed(2));assert.ok(err(withSlope)<err(plainAdd)*.6,'slope '+err(withSlope).toFixed(2)+' vs unchanged '+err(plainAdd).toFixed(2));
});

test('the slope probe stays inside its range and never touches alpha',()=>{
 const plain=new Uint8ClampedArray([0,127,128,200, 255,10,250,255]),shifted=Core.lookShift(plain);assert.deepEqual(Array.from(shifted),[40,167,88,200,215,50,210,255]);
 const flat=new Uint8ClampedArray([0,0,0,9,255,255,255,9]),moved=new Uint8ClampedArray([255,0,0,1,0,255,255,1]),s=Core.lookSlope(plain,flat,moved);
 assert.equal(s[3],255);assert.equal(s[7],255);assert.equal(s[0],255,'steep slopes are capped');assert.equal(s[1],0,'flat or negative slopes use the floor');
 const d=new Uint8ClampedArray([10,10,10,77]);Core.applyLook(d,new Uint8ClampedArray([50,50,50,0]),new Uint8ClampedArray([0,10,10,0]),new Uint8ClampedArray([0,0,0,255]));assert.equal(d[3],77);assert.ok(Math.abs(d[0]-(50+10*Core.LOOK.min))<1);
});

test('RAY builds the edited view without the Lab makeup, body reshaping, frame or date, and Compare shows it',()=>{
 const editor=fs.readFileSync(path.join(__dirname,'../dist/darkroom/makeup-lab-editor.js'),'utf8'),preview=fs.readFileSync(path.join(__dirname,'../source/makeup-lab/preview.js'),'utf8');
 const body=editor.slice(editor.indexOf('function renderEdited'),editor.indexOf('const pause='));
 assert.match(body,/P\.frame='none';P\.stamp=false;P\.photoGloss=0;current=null;BODY\.peek=true;render\(out,input\)/);assert.match(body,/finally\{P\.frame=frameKind;P\.stamp=stamp;P\.photoGloss=shine;current=keep;BODY\.peek=peek;\}/);
 assert.match(editor,/engine\.comparePreview=\(\)=>openedSource===source&&look\.ready\?look\.ref:null/);assert.match(editor,/if\(look\.ready\)parts\.push\('look',look\.version\)/,'the Lab preview cache refreshes when the edited view changes');
 assert.match(preview,/comparePreview\?\.\(\)/);assert.match(preview,/refreshPreview\(\)\{reset\(\);if\(state\.img\)scheduleRender\(\);\}/);
 const built=fs.readFileSync(path.join(__dirname,'../dist/darkroom/makeup-lab/app.mjs'),'utf8');assert.ok(built.includes('comparePreview?.()'),'the Lab build includes the change');
});
