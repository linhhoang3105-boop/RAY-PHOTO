const{test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const{harness}=require('./fixtures/makeup-lab-dom.cjs');
// Mặt nạ trắng, alpha = vùng da: nửa trái 255, nửa phải 0, một dải giữa 128.
function maskCanvas(h,W,H){const c=h.canvas(W,H),g=c.getContext('2d'),im=g.createImageData(W,H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=(y*W+x)*4;im.data[k]=im.data[k+1]=im.data[k+2]=255;im.data[k+3]=x<W*.45?255:x<W*.55?128:0;}g.putImageData(im,0,0);return c;}
function seg(h,W,H){const out={width:W,height:H};for(const key of['face','body','all','protection','hair','hairSoft','cover'])out[key]=maskCanvas(h,W,H);return out;}

test('Xong / Lưu / Nhuộm tóc keep working when the skin masks are larger than the document limit (portrait phone view 960×1280)',()=>{
 const h=harness(),s=h.lab.state,img=h.canvas(1732,2309);s.img=img;s.width=1732;s.height=2309;s.faces=[];s.skinSeg=seg(h,960,1280);
 vm.runInContext('if(typeof rayEditingImage!=="undefined")rayEditingImage=state.img;',h.context);
 const doc=h.lab.makeDoc(),m=doc.segmentation;
 assert.ok(m.width*m.height<=1048576,'masks fit the document limit');assert.ok(Math.abs(m.width/m.height-960/1280)<.01,'aspect is kept');
 for(const key of['face','body','all','protection','hair','hairSoft','cover'])assert.equal(m[key].length,m.width*m.height);
 const row=Math.floor(m.height/2)*m.width;assert.equal(m.face[row+2],255);assert.equal(m.face[row+m.width-3],0);assert.ok(Math.abs(m.face[row+Math.floor(m.width/2)]-128)<8,'soft values survive');
 // Bản đã thu nhỏ hợp lệ khi RAY mở lại tài liệu.
 assert.equal(h.api.validateDocument(doc).segmentation.width,m.width);
 // Landscape on a large iPhone (1280×960) and a desktop 4:3 view (1440×1080) as well.
 for(const [W,H]of[[1280,960],[1440,1080]]){s.skinSeg=seg(h,W,H);const d=h.lab.makeDoc().segmentation;assert.ok(d.width*d.height<=1048576);assert.ok(Math.abs(d.width/d.height-W/H)<.01);}
 // Masks already within the limit are passed through unchanged.
 s.skinSeg=seg(h,700,1050);assert.deepEqual([h.lab.makeDoc().segmentation.width,h.lab.makeDoc().segmentation.height],[700,1050]);
});

test('face detection and skin segmentation use the V5.90 analysis size, not the enlarged phone or zoom view',()=>{
 const mobile=harness({context:{innerWidth:390}}),desktop=harness({context:{innerWidth:1400}});
 const size=(h,w,ht)=>JSON.parse(JSON.stringify(vm.runInContext(`rayAnalysisSize(${w},${ht})`,h.context)));
 assert.deepEqual(size(mobile,960,1280),[787,1050]);assert.deepEqual(size(mobile,1365,2048),[699,1050],'Cận mặt view (2048 px) still analyses at 1050 px');
 assert.deepEqual(size(mobile,600,800),[600,800],'never upscales');
 const d=size(desktop,1440,1080);assert.ok(d[0]*d[1]<=1048576&&d[0]<=1440);assert.ok(Math.abs(d[0]/d[1]-4/3)<.01);
 const sq=size(mobile,1050,1050);assert.ok(sq[0]*sq[1]<=1048576);
});
