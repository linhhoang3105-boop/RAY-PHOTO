/* v269: in a group photo the hair goes to the head it grows from (RayHairOwner), Sóng and Lọn to are plain at the first
   press (person.full) and a finger held in front of the hair stays as it is. Synthetic pictures only. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Owner=require('../dist/darkroom/hair-owner-core.js'),Style=require('../dist/darkroom/hair-style-core.js'),Old=require('./fixtures/legacy/hair-style-core-v268.js');
const root=path.join(__dirname,'../dist/darkroom'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');

// Two heads in a 400 x 300 photo: L with long straight hair (her right half falls beside R's face), R nearer to the camera,
// larger, with short hair of nearly the same colour or a cap. `turn` tilts the whole scene.
const PW=400,PH=300,MW=200,MH=150;
function pair({turn=0,cap=false}={}){
 const c=Math.cos(turn),s=Math.sin(turn),back=(x,y)=>[(x-200)*c+(y-150)*s+200,(y-150)*c-(x-200)*s+150],there=(x,y)=>[(x-200)*c-(y-150)*s+200,(x-200)*s+(y-150)*c+150];
 const L={x:160,y:95,a:30,b:38},R={x:272,y:130,a:52,b:66},inside=(h,x,y,q=1)=>Math.hypot((x-h.x)/h.a,(y-h.y)/h.b)<q;
 const at=(x,y)=>{if(inside(R,x,y))return'skin';if(inside(R,x,y,1.16)&&y<R.y-18)return cap&&y<R.y-.62*R.b?'cap':'R';if(inside(L,x,y))return'skin';if(Math.hypot((x-L.x)/54,(y-L.y)/56)<1&&y<L.y||Math.abs(x-L.x)<54&&y>=L.y&&y<268&&!(Math.abs(x-L.x)<14&&y>L.y+30))return'L';return'bg';};
 const d=new Uint8ClampedArray(PW*PH*4),truth=new Uint8Array(MW*MH),m={width:MW,height:MH,hair:new Uint8Array(MW*MH),skin:new Uint8Array(MW*MH),foreground:new Uint8Array(MW*MH).fill(255)};
 for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){const[u,v]=back(x+.5,y+.5),k=at(u,v),i=(y*PW+x)*4,f=.72+.28*Math.cos(2*Math.PI*(v<L.y?Math.hypot(u-L.x,(v-L.y)*54/56)*Math.sign(u-L.x)+L.x:u)/6),q=.72+.28*Math.cos(2*Math.PI*Math.hypot(u-R.x,v-R.y)/6);
  d.set([...(k==='L'?[92*f,50*f,38*f]:k==='R'?[70*q,44*q,36*q]:k==='skin'?[224,184,164]:k==='cap'?[210,205,196]:[150,158,140]),255],i);}
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const k=at(...back(2*x+1,2*y+1)),j=y*MW+x;if(k==='L'||k==='R'){m.hair[j]=255;truth[j]=k==='L'?1:2;}if(k==='skin')m.skin[j]=255;}
 const people=[L,R].map(h=>{const face=[];for(let i=0;i<478;i++){const a=i*2*Math.PI/478,[x,y]=there(h.x+h.a*Math.cos(a),h.y+h.b*Math.sin(a));face[i]={x:x/PW,y:y/PH};}
  for(const[i,y]of[[10,h.y-h.b],[152,h.y+h.b]]){const p=there(h.x,y);face[i]={x:p[0]/PW,y:p[1]/PH};}
  const xs=face.map(p=>p.x),ys=face.map(p=>p.y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);return{face,g:{cx:(x0+x1)/2,cy:(y0+y1)/2,w:x1-x0,h:y1-y0,top:y0,bottom:y1}};});
 // the first parting: by the nearer face only
 const prior=new Uint8Array(MW*MH);for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const j=y*MW+x;if(!m.hair[j])continue;const q=people.map(({g})=>Math.hypot(((x+.5)/MW-g.cx)/g.w,((y+.5)/MH-g.cy)/g.h));prior[j]=q[0]<q[1]?1:2;}
 return{d,m,truth,people,prior};
}
const right=(s,o,who)=>{let n=0,c=0;for(let k=0;k<o.length;k++)if(s.truth[k]===who){n++;if(o[k]===who)c++;}return c/n;},part=s=>Owner.assign(s.m,s.people,s.d,PW,PH,s.prior);

test('long hair beside a larger face in front belongs to the head it grows from',()=>{
 for(const turn of [0,-.5,.5]){const s=pair({turn});assert.ok(right(s,s.prior,1)<.55,'nearness alone splits it: '+right(s,s.prior,1).toFixed(2));
  const o=part(s);assert.ok(right(s,o,1)>.85,turn+' long hair '+right(s,o,1).toFixed(3));assert.ok(right(s,o,2)>.95,turn+' short hair '+right(s,o,2).toFixed(3));
  for(let k=0;k<o.length;k++)if(!s.m.hair[k]&&o[k])assert.fail('an owner outside the hair');}
});
test('hair under a cap still has its owner, and the neighbour keeps hers',()=>{const s=pair({cap:true}),o=part(s);assert.ok(right(s,o,1)>.85,String(right(s,o,1)));assert.ok(right(s,o,2)>.9,String(right(s,o,2)));});
test('hair no head reaches keeps its owner; a face found twice takes the hair once; one person needs no parting',()=>{
 const s=pair(),far=[];for(let y=140;y<148;y++)for(let x=4;x<14;x++){const k=y*MW+x;s.m.hair[k]=255;s.prior[k]=2;far.push(k);}
 let o=part(s);assert.ok(far.every(k=>o[k]===2));
 const t=pair(),p=t.people[0],g={...p.g,w:p.g.w*.9,h:p.g.h*.9};o=Owner.assign(t.m,[p,t.people[1],{face:p.face.map(q=>({x:g.cx+(q.x-g.cx)*.9,y:g.cy+(q.y-g.cy)*.9})),g}],t.d,PW,PH,t.prior);assert.ok(!o.includes(3));assert.ok(right(t,o,1)>.85);
 assert.equal(Owner.assign(t.m,[p],t.d,PW,PH,t.prior),null);assert.equal(Owner.assign(t.m,t.people,t.d.slice(4),PW,PH,t.prior),null);
});

// the real app functions around it: page's own beautyAssignPeople, then the runtime's wrapper
function scan(s,owner,photo=s){
 const scanButton={disabled:false},active={dataset:{category:'skin'}},image={width:PW,height:PH},BEAUTY={source:image,job:0,busy:false,maps:s.m,faces:[],people:s.people.map(p=>({...p,g:{...p.g,nx:p.g.cx,ny:p.g.cy},values:{}})),selected:0,values:{},instances:[],ready:{hair:false}};
 const h={source:image,BEAUTY,BEAUTY_ASSETS:{roots:['x'],segment:'',hair:'',face:'',pose:''},beautyEngine(){},URL,RayHairOwner:owner,beautyDetect(){},beautyWorkerStop(){},beautyMessage(){},beautyUI(){},beautyRenderPeople(){},queue(){},beautySelectedReady:()=>BEAUTY.ready,
  document:{body:{dataset:{}},currentScript:{src:'https://example.test/darkroom/beauty-runtime.js'},querySelector:q=>q==='.beauty-categories .active'?active:null,getElementById:id=>id==='beautyScan'?scanButton:null,createElement:()=>({width:0,height:0,getContext(){const c=this;return{drawImage(){},getImageData(){const w=c.width,hh=c.height;if(!photo)throw Error('no pixels');const d=new Uint8ClampedArray(w*hh*4);for(let y=0;y<hh;y++)for(let x=0;x<w;x++){const i=(Math.floor((y+.5)*PH/hh)*PW+Math.floor((x+.5)*PW/w))*4;d.set(photo.d.subarray(i,i+4),(y*w+x)*4);}return{data:d};}};}})}};
 h.window=h;scanButton.onclick=()=>{};vm.createContext(h);vm.runInContext(html.slice(html.indexOf('function beautyHasHair('),html.indexOf('function beautySettings(')),h);vm.runInContext(fs.readFileSync(path.join(root,'beauty-runtime.js'),'utf8'),h,{filename:'beauty-runtime.js'});h.beautyAssignPeople();return BEAUTY;
}
test('a group scan in the app uses it, and any fault leaves the parting the app had',()=>{
 const s=pair(),b=scan(s,Owner);assert.ok(right(s,b.maps.hairOwners,1)>.85);assert.ok(b.people.every(p=>p.ready.hair));assert.equal(b.ready.hair,true);
 const t=pair(),a=scan(t,undefined).maps.hairOwners.slice(),u=pair(),v=scan(u,{PHOTO:1152,assign(){throw Error('x');}}).maps.hairOwners,w=scan(pair(),Owner,null).maps.hairOwners;assert.ok(Buffer.from(v).equals(Buffer.from(a)));assert.ok(Buffer.from(w).equals(Buffer.from(scan(pair(),undefined,null).maps.hairOwners)),'the photo cannot be read');
 const none=pair(),o=scan(none,{PHOTO:1152,assign:m=>new Uint8Array(m.hair.length).fill(1)});assert.equal(o.people[0].ready.hair,true);assert.equal(o.people[1].ready.hair,false,'a person left without hair is told so');
 const at=f=>html.indexOf('<script src="'+f+'"></script>');assert.ok(at('hair-owner-core.js')>0);assert.ok(fs.readFileSync(path.join(root,'../sw.js'),'utf8').includes("'darkroom/hair-owner-core.js'"));
});

// One head with long straight hair; `finger`: a skin-coloured finger held up in front of the lengths, `seen`: whether the
// recognition took it for skin; `next`: the face of someone sitting in front, over the ends of the hair.
const W=300,H=340,CX=150,CY=100,AX=36,AY=46;
const NEXT={x:CX+112,y:CY+110,a:54,b:66};
function single({finger=false,seen=true,next=false}={}){
 const d=new Uint8ClampedArray(W*H*4),mw=W/2,mh=H/2,m={width:mw,height:mh,hair:new Uint8Array(mw*mh),skin:new Uint8Array(mw*mh),foreground:new Uint8Array(mw*mh)};
 const isFinger=(x,y)=>finger&&Math.abs(x-(CX+46))<5.5&&y>CY+66&&y<CY+112||finger&&Math.hypot(x-(CX+46),y-(CY+66))<5.5;
 const kind=(x,y)=>{if(isFinger(x,y))return'finger';if(next&&Math.hypot((x-NEXT.x)/NEXT.a,(y-NEXT.y)/NEXT.b)<1)return'next';const u=x-CX,v=y-CY;if(Math.hypot(u/AX,v/AY)<1)return'skin';if((Math.hypot(u/AX,v/AY)<1.6&&v<0)||(Math.abs(u)<1.9*AX&&Math.abs(u)>.6*AX&&v>=0&&v<4.2*AY))return'hair';return Math.abs(u)<2.8*AX&&v>1.1*AY?'cloth':'bg';};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=kind(x+.5,y+.5),a=x+.5-CX,v=y+.5-CY,u=v<0?Math.hypot(a,v*AX/AY)*Math.sign(a):a,f=.65+.35*Math.cos(2*Math.PI*u/5),t=.85+.15*Math.sin(Math.floor(u/5)*2.39),i=(y*W+x)*4;
  d.set([...(k==='hair'?[104*f*t,60*f*t,36*f*t]:k==='cloth'?[232,222,204]:k==='bg'?[150,160,140]:[226,186,166]),255],i);}
 for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){const k=kind(2*x+1,2*y+1),j=y*mw+x;if(k==='hair')m.hair[j]=255;if(k==='skin'||k==='next'||k==='finger'&&seen)m.skin[j]=255;if(k!=='bg')m.foreground[j]=255;}
 const face=[];for(let i=0;i<478;i++){const a=i*2*Math.PI/478;face[i]={x:(CX+AX*Math.cos(a))/W,y:(CY+AY*Math.sin(a))/H};}face[10]={x:CX/W,y:(CY-AY)/H};face[152]={x:CX/W,y:(CY+AY)/H};
 return{d,m,kind,face,g:{cx:CX/W,cy:CY/H,w:2*AX/W,h:2*AY/H}};
}
const curl=(s,o,mark={full:true},api=Style)=>{const d=s.d.slice();assert.equal(api.apply(d,W,H,s.m,[{g:s.g,owner:0,curl:.6,size:.5,from:0,to:1,...o,head:Style.headOf(s.face,W,H),join:true,top:true,...mark}]),true);return d;};
// how far strands that hang straight down have gone to the side: the shift that lines each row up with the photo's own
const swing=(s,a)=>{const row=(d,x0,x1,y)=>{const r=[];for(let x=x0;x<x1;x++)r.push(d[(y*W+x)*4]);const q=r.reduce((p,v)=>p+v,0)/r.length;return r.map(v=>v-q);};let e=0,n=0;
 for(let x=CX+30;x<CX+56;x+=4){let g=0,last=null,t=0,c=0;for(let y=CY+60;y<CY+170;y++){const i=(y*W+x)*4,gx=a[i+4]-a[i-4],gy=a[i+4*W]-a[i-4*W];if(Math.abs(gx)+Math.abs(gy)<8)continue;t+=gy*gy;c+=gx*gx+gy*gy;}if(c){e+=t/c;n++;}}return 100*e/n;};

test('Sóng and Lọn to at the first press bend the strands plainly; the face stays',()=>{
 for(const kind of ['','lon']){const s=single(),o={kind,loose:true},now=swing(s,curl(s,o)),was=swing(s,curl(s,o,{}));assert.ok(now>was*1.3,JSON.stringify(kind)+' '+now.toFixed(1)+' against '+was.toFixed(1));
  const a=curl(s,o);let e=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(Math.hypot((x+.5-CX)/AX,(y+.5-CY)/AY)<.85){e+=Math.abs(a[(y*W+x)*4]-s.d[(y*W+x)*4]);n++;}assert.ok(e/n<.5,'the face: '+e/n);}
});
test('a finger in front of the lengths stays as it is, also one the recognition missed',()=>{
 const off=(s,a)=>{let e=0,n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(s.kind(x+.5,y+.5)==='finger'){const i=(y*W+x)*4;e+=Math.abs(a[i]-s.d[i])+Math.abs(a[i+2]-s.d[i+2]);n++;}return e/n;};
 for(const seen of [true,false])for(const o of [{kind:'hippy'},{kind:'',loose:true}]){const s=single({finger:true,seen}),now=off(s,curl(s,o));assert.ok(now<8,JSON.stringify({seen,...o})+' '+now.toFixed(1));}
 const s=single({finger:true,seen:false});assert.ok(off(s,curl(s,{kind:'hippy'},{}))>off(s,curl(s,{kind:'hippy'}))*2,'v268 bent it');
});
test('the face of someone in front of the hair stays as it is',()=>{
 const s=single({next:true}),g={cx:NEXT.x/W,cy:NEXT.y/H,w:2*NEXT.a/W,h:2*NEXT.b/H};s.m.hairOwners=s.m.hair.map(h=>h?1:0);
 const off=people=>{const d=s.d.slice();assert.equal(Style.apply(d,W,H,s.m,people),true);let e=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(s.kind(x+.5,y+.5)==='next'&&Math.abs(d[(y*W+x)*4]-s.d[(y*W+x)*4])>12)e++;return e;};
 for(const o of [{kind:'hippy'},{kind:'',loose:true},{kind:'lon',loose:true}]){const one={g:s.g,owner:1,curl:.6,size:.5,from:0,to:1,...o,head:Style.headOf(s.face,W,H),join:true,top:true,full:true},now=off([one,{g,owner:2,curl:0}]);assert.ok(now<2,JSON.stringify(o)+' '+now);if(o.kind==='hippy')assert.ok(off([one])>12,'without the other face: '+off([one]));}
});
test('without the v269 mark every style comes out byte for byte as in v268',()=>{
 for(const finger of [false,true])for(const o of [{kind:'hippy',lockStep:.82},{kind:'hippy',size:-.4},{loose:true},{kind:'lon',loose:true,size:.8},{curl:-.8},{}]){const s=single({finger});assert.deepEqual(curl(s,o,{}),curl(s,o,{},Old),JSON.stringify(o));}
});
