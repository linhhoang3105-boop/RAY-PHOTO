/* v262: Blur và viền trắng của ảnh scan. Nhà trắng, trời trắng chạm vào viền không còn bị tính là viền (trước đây còn nét
   nguyên từng mảng vuông); viền ở cạnh có trời trắng hoặc ám màu vẫn được nhận ra (trước đây nhòe thành quầng trắng). */
const test=require('node:test'),assert=require('node:assert/strict'),Core=require('../dist/darkroom/lens-blur-core.js');
const W=600,H=400;
// Cảnh xanh xám có vân, viền dày b, từng cạnh lệch thêm tilt; put(x,y) trả màu riêng của cảnh.
function photo({b=6,tilt=0,put=()=>null,paper=()=>[250,250,248],round=0}={}){
 const data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const edge=b+tilt*(y/H),dx=Math.min(x,W-1-x),dy=Math.min(y,H-1-y),cut=round&&dx<edge+round&&dy<edge+round&&Math.hypot(edge+round-dx,edge+round-dy)>round,on=b&&(dx<edge||dy<b||cut),v=(x>>2)+(y>>2)&1?26:0;
  data.set([...(on?paper(x,y):put(x,y)||[60+v,90+v,80+v]),255],(y*W+x)*4);
 }
 return{width:W,height:H,data};
}
const plane=im=>{const g=Core.guide(im);return{g,found:Core.border(g.planes,g.width,g.height)};},px=(im,x,y)=>[...im.data.slice((y*W+x)*4,(y*W+x)*4+3)];
const blurred=(im,style=1)=>{const out={...im,data:im.data.slice()};Core.render(out,Core.field(Core.base(im,null,null),{...Core.defaults,rayBlur:.8,rayBlurStyle:style,rayBlurX:.95,rayBlurY:.95,rayBlurSize:0}));return out;};
const rough=(im,x0,y0,x1,y1)=>{let s=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){s+=Math.abs(im.data[(y*W+x)*4]-im.data[(y*W+x+1)*4]);n++;}return s/n;};
const wide=(photo,w,h)=>({left:y=>{let d=0;while(d<w&&!photo[y*w+d])d++;return d;},top:x=>{let d=0;while(d<h&&!photo[d*w+x])d++;return d;},right:y=>{let d=0;while(d<w&&!photo[y*w+w-1-d])d++;return d;}});

test('a white house and a white sky that touch the border are blurred like the rest of the scene',()=>{
 // A white wall with dark windows from the top border down, a white patch from the left border in.
 const house=(x,y)=>x>150&&x<230&&y<60?(x>>2)%4===0&&(y>>3)%2?[70,70,75]:[246,246,246]:x<40&&y>180&&y<230?[248,248,248]:null,im=photo({put:house}),{g,found}=plane(im);
 assert.ok(found,'border found');const at=wide(found.photo,g.width,g.height);
 for(let x=160;x<220;x+=5)assert.ok(at.top(x)<=9,'top strip keeps its width at the house: '+at.top(x));for(let y=185;y<225;y+=5)assert.ok(at.left(y)<=9,'left strip: '+at.left(y));
 const out=blurred(im);assert.ok(rough(out,160,20,220,50)<.2*rough(im,160,20,220,50),'the wall is blurred: '+rough(out,160,20,220,50));
 for(const [x,y]of [[190,2],[2,200],[2,100],[400,2],[597,300],[300,397]])assert.deepEqual(px(out,x,y),px(im,x,y),'paper stays: '+x+','+y);
});

test('a side beside a white sky, or stained by a light leak, is still a border',()=>{
 // White sky over 2/3 of the top: the run of white never ends there. The other sides are plain.
 const sky=photo({put:(x,y)=>x<400&&y<150?[251,251,251]:null}),a=plane(sky),t=wide(a.found.photo,a.g.width,a.g.height);
 for(let x=30;x<570;x+=30)assert.ok(t.top(x)>=5&&t.top(x)<=9,'top at '+x+': '+t.top(x));
 for(const x of [450,520])assert.deepEqual(px(blurred(sky),x,2),px(sky,x,2),'no white fog along the top');
 // Orange paper over the right half of the top.
 const leak=photo({paper:(x,y)=>y<6&&x>250&&x<560?[235,170,110]:[250,250,248]}),b=plane(leak),u=wide(b.found.photo,b.g.width,b.g.height);let hit=0,all=0;
 for(let x=280;x<540;x+=10){all++;if(u.top(x)>=5&&u.top(x)<=9)hit++;}assert.ok(hit>.9*all,'stained part: '+hit+'/'+all);
 const [r,,bl]=px(blurred(leak),400,16);assert.ok(r-bl<40,'the stain does not smear into the scene: '+px(blurred(leak),400,16));
});

test('a slightly crooked scan and rounded corners keep their whole border',()=>{
 const im=photo({tilt:4,round:7}),{g,found}=plane(im),at=wide(found.photo,g.width,g.height);
 assert.ok(at.left(40)>=6&&at.left(40)<=8,'upper end '+at.left(40));assert.ok(at.left(360)>=9&&at.left(360)<=11,'lower end '+at.left(360));assert.ok(at.right(360)>=9&&at.right(360)<=11);
 const out=blurred(im);for(const [x,y]of [[7,7],[592,7],[2,200]])assert.deepEqual(px(out,x,y),px(im,x,y),'corner '+x+','+y);
});

test('photos without a border have none: white sky, snow, white walls, clouds',()=>{
 const none=(name,put)=>assert.equal(plane(photo({b:0,put})).found,null,name);
 none('plain scene',()=>null);none('white sky',(x,y)=>y<130?[251,251,251]:null);none('snow',(x,y)=>y>260?[250,251,252]:null);
 none('wall left and right',(x,y)=>x<120||x>470?[248,248,247]:null);none('white almost everywhere',(x,y)=>Math.hypot(x-300,y-200)>150?[250,250,250]:null);
 none('ragged clouds along the top',(x,y)=>y<10+30*Math.abs(Math.sin(x/37))+20*Math.abs(Math.sin(x/11))?[250,250,250]:null);
 // Nothing to keep: the blur runs to the very edge.
 const im=photo({b:0});assert.ok(rough(blurred(im),0,0,40,40)<2);
});
