/* RAY "Blur" cho video (v215): cùng năm kiểu với lens-blur-core.js, vẽ bằng card đồ họa (WebGL2) để kịp từng khung.
   - Cùng cách tính của bản ảnh: ánh sáng tuyến tính, nhân hình tròn hoặc vệt, đốm đèn nở, chỗ người đứng được thay bằng
     màu nền xung quanh rồi mới làm mờ, mặt đất dưới chân còn nét rồi mờ dần. Bán kính, vùng nét, độ mạnh lấy từ lõi.
   - Viền người: bản đồ người thô của khung đó, kéo sát theo màu của chính khung hình.
   - follow(): giữ người ổn định qua các khung (bỏ mảng lạc, làm êm viền và đường chân, nhìn gần khi người đứng xa).
   Không dùng DOM ngoài canvas được đưa vào. Ảnh và video không rời máy. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./lens-blur-core.js'):root.RayLensBlurCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.RayLensBlurGL=api;})(typeof globalThis!=='undefined'?globalThis:this,Core=>{
 'use strict';
 const GRID=640,MAP=384,RADIUS=.032,STREAK=.13,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};

 // ---- The person from frame to frame ----
 // The large figures of a mask (0–255): islands under `share` of the largest are dropped. box in 0–1 units, null when empty.
 // known: who was there a moment ago (or in the first look at the whole frame); then only what overlaps them counts, within
 // an arm's reach, so passers-by and a bright path that a close look takes for people stay out.
 function figures(data,w,h,share=.25,known=null){
  const n=w*h,label=new Int32Array(n).fill(-1),stack=new Int32Array(n),parts=[];
  if(known){const b=known.box,reach=.3*b.height*h,l=b.x*w-reach,r=(b.x+b.width)*w+reach,t=b.y*h-reach,e=(b.y+b.height)*h+reach;data=Uint8Array.from(data);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(x<l||x>r||y<t||y>e)data[y*w+x]=0;}
  for(let i=0;i<n;i++){if(data[i]<=127||label[i]>=0)continue;const id=parts.length,c={area:0,met:0,x0:w,y0:h,x1:-1,y1:-1};let sp=0;stack[sp++]=i;label[i]=id;
   while(sp){const j=stack[--sp],x=j%w,y=(j-x)/w;c.area++;if(known&&known.data[j]>127)c.met++;if(x<c.x0)c.x0=x;if(x>c.x1)c.x1=x;if(y<c.y0)c.y0=y;if(y>c.y1)c.y1=y;
    if(x>0&&label[j-1]<0&&data[j-1]>127){label[j-1]=id;stack[sp++]=j-1;}if(x<w-1&&label[j+1]<0&&data[j+1]>127){label[j+1]=id;stack[sp++]=j+1;}
    if(y>0&&label[j-w]<0&&data[j-w]>127){label[j-w]=id;stack[sp++]=j-w;}if(y<h-1&&label[j+w]<0&&data[j+w]>127){label[j+w]=id;stack[sp++]=j+w;}}
   parts.push(c);}
  const real=c=>!known||c.met>.12*c.area,most=parts.reduce((a,c)=>real(c)?Math.max(a,c.area):a,0),out=new Uint8Array(n);if(most<n*.0015)return{data:out,box:null,area:0};
  const keep=parts.map(c=>real(c)&&c.area>=share*most);let x0=w,y0=h,x1=-1,y1=-1,area=0;
  parts.forEach((c,i)=>{if(!keep[i])return;area+=c.area;x0=Math.min(x0,c.x0);y0=Math.min(y0,c.y0);x1=Math.max(x1,c.x1);y1=Math.max(y1,c.y1);});
  // Soft edges belong to a kept body when they touch it within two pixels.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!data[i])continue;let ok=label[i]>=0&&keep[label[i]];
   if(!ok&&label[i]<0)for(let v=Math.max(0,y-2);v<=Math.min(h-1,y+2)&&!ok;v+=2)for(let u=Math.max(0,x-2);u<=Math.min(w-1,x+2)&&!ok;u+=2){const l=label[v*w+u];ok=l>=0&&keep[l];}
   if(ok)out[i]=data[i];}
  patch(out,w,h,.02*area);
  return{data:out,area:area/n,box:{x:x0/w,y:y0/h,width:(x1+1-x0)/w,height:(y1+1-y0)/h}};
 }
 // Pinholes the quick model leaves in dark cloth, closed; the gap between an arm and the body is larger and stays open.
 function patch(data,w,h,most){
  const n=w*h,seen=new Uint8Array(n),stack=[];
  for(let i=0;i<n;i++){if(seen[i]||data[i]>127)continue;const list=[i];let open=false;seen[i]=1;stack.push(i);
   while(stack.length){const j=stack.pop(),x=j%w;if(!x||x===w-1||j<w||j>=n-w)open=true;for(const k of [x?j-1:-1,x<w-1?j+1:-1,j-w,j+w])if(k>=0&&k<n&&!seen[k]&&data[k]<=127){seen[k]=1;stack.push(k);if(list.length<=most)list.push(k);}}
   if(!open&&list.length<=most)for(const j of list)data[j]=255;}
 }
 // The part of the frame to look at next time: the figure with room to move. null = the whole frame. The model sees that
 // part squeezed into a square, and people squeezed by more than about a quarter lose a raised arm or a dark sleeve; so the
 // part keeps natural proportions wherever the figure lets it.
 const SQUEEZE=1.25;
 function room(box,ratio){
  if(!box)return null;const side=Math.max(.4*box.height/ratio,.35*box.width),up=.18*box.height;
  const fit=(lo,hi,size,a,b)=>{size=Math.min(1,Math.max(size,b-a));const at=clamp((lo+hi-size)/2,Math.max(0,b-size),Math.min(1-size,a));return[at,at+size];};
  const l=clamp(box.x-.05*box.width),r=clamp(box.x+1.05*box.width),t=clamp(box.y-.05*box.height),b=clamp(box.y+1.05*box.height);
  let x=[clamp(box.x-side),clamp(box.x+box.width+side)],y=[clamp(box.y-up),clamp(box.y+box.height+up)];const wide=()=>(x[1]-x[0])*ratio,tall=()=>y[1]-y[0];
  if(tall()>SQUEEZE*wide()){x=fit(...x,tall()/SQUEEZE/ratio,l,r);if(tall()>SQUEEZE*wide())y=fit(...y,SQUEEZE*wide(),t,b);}
  else if(wide()>SQUEEZE*tall()){y=fit(...y,wide()/SQUEEZE,t,b);if(wide()>SQUEEZE*tall())x=fit(...x,SQUEEZE*tall()/ratio,l,r);}
  const out={x:x[0],y:y[0],width:x[1]-x[0],height:y[1]-y[0]};return out.width*out.height>.95?null:out;
 }
 // look(image,box) → {width,height,data}: one segmentation of that part (box null = all). step(image,ratio) → the person of this frame.
 function follow(look,{refresh=12}={}){
  let last=null,zoom=null,count=0;
  // A squeezed square of the box, laid back into a map of the frame.
  function lay(piece,box,W,H){
   const out=new Uint8Array(W*H),{width:w,height:h,data}=piece,b=box||{x:0,y:0,width:1,height:1},x0=Math.max(0,Math.floor(b.x*W)),x1=Math.min(W,Math.ceil((b.x+b.width)*W)),y0=Math.max(0,Math.floor(b.y*H)),y1=Math.min(H,Math.ceil((b.y+b.height)*H));
   for(let y=y0;y<y1;y++){const v=clamp(((y+.5)/H-b.y)/b.height*h-.5,0,h-1),va=v|0,vb=Math.min(h-1,va+1),fy=v-va;for(let x=x0;x<x1;x++){const u=clamp(((x+.5)/W-b.x)/b.width*w-.5,0,w-1),ua=u|0,ub=Math.min(w-1,ua+1),fx=u-ua;out[y*W+x]=(data[va*w+ua]*(1-fx)+data[va*w+ub]*fx)*(1-fy)+(data[vb*w+ua]*(1-fx)+data[vb*w+ub]*fx)*fy;}}
   return out;
  }
  async function step(image,ratio){
   const W=ratio>=1?MAP:Math.max(2,Math.round(MAP*ratio)),H=ratio>=1?Math.max(2,Math.round(MAP/ratio)):MAP;let seen=null,near=null,known=last&&last.width===W&&last.height===H?last:null;
   // Every so often the whole frame is searched again, so somebody walking in is noticed.
   if(!zoom||count%refresh===0){seen=figures(lay(await look(image,null),null,W,H),W,H);near=room(seen.box,ratio);if(seen.box)known=seen;if(near)seen=null;}else near=zoom;
   if(near){const close=figures(lay(await look(image,near),near,W,H),W,H,.25,known);if(close.box)seen=close;else if(zoom&&count%refresh){count=0;zoom=null;last=null;return step(image,ratio);}else seen=known;}
   count++;const box=seen?.box||null;zoom=room(box,ratio);
   if(!box){last=null;return null;}
   const data=seen.data,old=last&&last.width===W&&last.height===H?last:null;
   // Small flicker along the outline is averaged away; a real move is followed at once.
   if(old)for(let i=0;i<data.length;i++){const d=data[i]-old.data[i];if(d)data[i]=Math.round(old.data[i]+d*(.45+.55*smooth(.2,.6,Math.abs(d)/255)));}
   const now=stand(data,W,H,box),jump=!old||Math.abs(now.top-old.top)+Math.abs(now.bottom-old.bottom)>.25,t=jump?1:.3,mix=(a,b)=>a+(b-a)*t;
   last={width:W,height:H,data,area:seen.area,top:old?mix(old.top,now.top):now.top,bottom:old?mix(old.bottom,now.bottom):now.bottom,feet:old?mix(old.feet,now.feet):now.feet,box};
   return last;
  }
  return{step,reset(){last=null;zoom=null;count=0;},get last(){return last;}};
 }
 // Top, ground line and whether the feet are in the frame: the figure ends clearly above the lower edge and narrows there.
 function stand(data,w,h,box){
  const top=Math.round(box.y*h),end=Math.round((box.y+box.height)*h)-1,row=y=>{let n=0;for(let x=0;x<w;x++)if(data[y*w+x]>127)n++;return n;};let widest=1,foot=0;
  for(let y=top;y<=end;y++)widest=Math.max(widest,row(y));const tail=Math.max(1,Math.round(.06*(end-top)));for(let y=end-tail+1;y<=end;y++)foot=Math.max(foot,row(Math.max(0,y)));
  return{top:top/h,bottom:(end+1)/h,feet:smooth(.012,.04,(h-1-end)/h)*(1-smooth(.6,.85,foot/widest))};
 }

 // ---- Drawing ----
 const HEAD='#version 300 es\nprecision highp float;precision highp sampler2D;in vec2 uv;out vec4 o;\n',VERTEX='#version 300 es\nin vec2 p;out vec2 uv;uniform float flip;void main(){uv=p*.5+.5;uv.y=mix(uv.y,1.-uv.y,flip);gl_Position=vec4(p,0.,1.);}';
 const PASS={
  // The rough map pulled onto the picture's own colours: every sure neighbour votes for the pixels that look like it.
  matte:`uniform sampler2D frame,map;uniform vec2 px;uniform float lod;vec3 tone(vec2 q){return sqrt(textureLod(frame,q,lod).rgb);}
void main(){float raw=texture(map,uv).r,m=smoothstep(.3,.7,raw),lo=m,hi=m,by=raw;for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 d=vec2(cos(a),sin(a))*px;float v=texture(map,uv+d*11.).r;lo=min(lo,v);hi=max(hi,v);by=max(by,texture(map,uv+d*4.5).r);}
 if(hi<.04||lo>.96){o=vec4(m);return;}
 vec3 c=tone(uv);float s=0.,t=0.;for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){vec2 d=vec2(x,y)*2.6;vec2 q=uv+d*px;float v=smoothstep(.25,.75,texture(map,q).r),sure=.02+pow(abs(2.*v-1.),2.);vec3 e=tone(q)-c;float w=sure*exp(-dot(d,d)/110.-dot(e,e)/.0075);s+=w*v;t+=w;}
 // A dark tree behind dark hair looks alike; it stays backdrop once it is some way from the figure.
 o=vec4(mix(m,s/max(t,1e-6),smoothstep(0.,.02,t))*smoothstep(.1,.5,by));}`,
  // Everything but the person, weighted; its mip levels then give the colours around them at every size.
  open:`uniform sampler2D frame,matte;uniform vec2 px;uniform float lod,person;void main(){float m=0.;if(person>.5){m=texture(matte,uv).r;for(int i=0;i<12;i++){float a=float(i)*.5236,r=mod(float(i),2.)<.5?2.:3.6;m=max(m,texture(matte,uv+vec2(cos(a),sin(a))*px*r).r);}}
 float w=1.-smoothstep(.02,.25,m);o=vec4(textureLod(frame,uv,lod).rgb*w,w);}`,
  // The person's place filled in, coarse to fine. Alpha marks small bright lights.
  fill:`uniform sampler2D open;uniform float top,person,lights;void main(){vec4 a=textureLod(open,uv,0.);vec3 c=a.rgb;
 if(person>.5&&a.a<.999){vec4 b=textureLod(open,vec2(.5),top);vec3 f=b.rgb/max(b.a,.004);for(float l=top-1.;l>.5;l-=1.){vec4 s=textureLod(open,uv,l);f=mix(f,s.rgb/max(s.a,.004),smoothstep(0.,.25,s.a));}c=a.rgb+f*(1.-a.a);}
 float lamp=0.;if(lights>.001){float p=max(c.r,max(c.g,c.b));vec4 q=textureLod(open,uv,4.);vec3 n=q.rgb/max(q.a,.25);lamp=smoothstep(.5,.95,p)*smoothstep(.15,.5,p-max(n.r,max(n.g,n.b)));}
 o=vec4(c,lamp);}`,
  spread:`uniform int style;uniform vec2 at,scale,ring,ground;uniform float angle,feet;
float spread(vec2 q){if(style==1||style==5)return smoothstep(ring.x,ring.y,length((q-at)*scale));if(style==2){vec2 d=(q-at)*scale;return smoothstep(ring.x,ring.y,abs(dot(d,vec2(-sin(angle),cos(angle)))));}
 if(style==0&&feet>.01){float d=q.y-ground.y,far=clamp(.45*max(.08,ground.y-ground.x),.2,.34),g=d>=0.?smoothstep(0.,.3,d):smoothstep(.004,far,-d);return 1.-feet*(1.-g);}return 1.;}
`,
  // A round opening (golden-angle points), a camera streak, or a soft bell; size in grid pixels.
  gather:`uniform sampler2D fill;uniform vec2 px;uniform float reach,lights,bell,grid;const int N=56;
void main(){float e=style==4?1.:spread(uv)*reach;vec3 s=vec3(0.);float t=0.;
 if(style==3||style==5){float len=max(1.5,e*${STREAK}*grid);vec2 d=vec2(cos(angle),sin(angle));float l=log2(max(1.,len/float(N)*1.4));for(int i=0;i<N;i++){float k=(float(i)+.5)/float(N)*2.-1.,w=1.-.45*abs(k);vec4 c=textureLod(fill,uv+d*k*.5*len*px,l);s+=w*c.rgb*(1.+7.*.35*lights*e*c.a);t+=w;}}
 else{float r=style==4?bell:max(.8,e*${RADIUS}*grid),l=max(0.,log2(max(1.,(style==4?2.6:1.77)*r/sqrt(float(N)))));
  for(int i=0;i<N;i++){float k=(float(i)+.5)/float(N),a=float(i)*2.399963,q=style==4?sqrt(-2.*log(1.-k*.985)):sqrt(k);vec4 c=textureLod(fill,uv+vec2(cos(a),sin(a))*q*r*px,l);s+=c.rgb*(style==4?1.:1.+7.*lights*e*c.a);t+=1.;}}
 o=vec4(s/t,1.);}`,
  // The sharp frame, the person and the blurred backdrop laid together at full size.
  finish:`uniform sampler2D frame,matte,fill,near,wide;uniform vec2 px,size;uniform float reach,amount,person;
vec3 enc(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
float grain(vec2 q){return fract(52.9829189*fract(dot(floor(q),vec2(.06711056,.00583715))))-.5;}
void main(){vec3 own=textureLod(frame,uv,0.).rgb,c=own;float z=1.4*grain(uv*size)/255.;
 if(style==4){float d=smoothstep(0.,1.,amount)*.5+.5*amount,g=.5*d;vec3 m=mix(own,texture(near,uv).rgb,.8*d);c=(m+texture(wide,uv).rgb*g*(1.-min(vec3(1.),m)))/(1.+.22*g);o=vec4(enc(c)+z,1.);return;}
 float e=spread(uv);if(e<=.004){o=vec4(enc(own),1.);return;}
 float a=0.;if(person>.5){a=texture(matte,uv).r;float lo=a,hi=a;for(int i=0;i<8;i++){float r=float(i)*.7854,v=texture(matte,uv+vec2(cos(r),sin(r))*px*2.).r;lo=min(lo,v);hi=max(hi,v);}
  if(hi-lo>.05){vec3 q=sqrt(own);float s=0.,t=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 d=vec2(x,y),p=uv+d*px;vec3 k=sqrt(texture(near,p).rgb)-q;float w=exp(-dot(d,d)/4.5-dot(k,k)/.006);s+=w*texture(matte,p).r;t+=w;}a=mix(a,s/max(t,1e-6),smoothstep(0.,.05,t));}
  a=smoothstep(.12,.88,a);}
 if(a>.996){o=vec4(enc(own),1.);return;}
 float level=e*reach,t=clamp(level/${Core.STEPS[0]},0.,1.);vec3 back=texture(wide,uv).rgb,over=back;
 if(a>.004){vec3 mine=clamp((own-(1.-a)*textureLod(fill,uv,1.).rgb)/max(a,.2),0.,1.2);over=a*mine+(1.-a)*back;}
 o=vec4(enc(mix(own,over,t))+z*min(1.,t),1.);}`
 };
 function create(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});if(!gl)return null;
  let lost=false;canvas.addEventListener?.('webglcontextlost',e=>{e.preventDefault();lost=true;});
  const programs={},textures={},square=gl.createBuffer(),target=gl.createFramebuffer();gl.bindBuffer(gl.ARRAY_BUFFER,square);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  function program(name){
   if(programs[name])return programs[name];const shader=(type,text)=>{const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(name+': '+gl.getShaderInfoLog(s));return s;};
   const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,VERTEX));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,HEAD+(name==='gather'||name==='finish'?PASS.spread:'')+PASS[name]));gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(name+': '+gl.getProgramInfoLog(p));
   const at={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const u=gl.getActiveUniform(p,i);at[u.name]={at:gl.getUniformLocation(p,u.name),type:u.type};}
   return programs[name]={p,at};
  }
  function texture(name,w,h,format,mips){
   let t=textures[name];if(t&&t.w===w&&t.h===h)return t;if(t)gl.deleteTexture(t.id);
   t=textures[name]={id:gl.createTexture(),w,h,top:mips?Math.floor(Math.log2(Math.max(w,h))):0};gl.bindTexture(gl.TEXTURE_2D,t.id);gl.texStorage2D(gl.TEXTURE_2D,t.top+1,format,w,h);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;
  }
  const mips=t=>{gl.bindTexture(gl.TEXTURE_2D,t.id);gl.generateMipmap(gl.TEXTURE_2D);};
  function pass(name,out,values){
   const {p,at}=program(name);gl.useProgram(p);let unit=0;
   for(const [key,v]of Object.entries({flip:out?0:1,...values})){const u=at[key];if(!u)continue;
    if(u.type===gl.SAMPLER_2D){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,v.id);gl.uniform1i(u.at,unit++);}else if(u.type===gl.INT)gl.uniform1i(u.at,v);else if(u.type===gl.FLOAT_VEC2)gl.uniform2f(u.at,v[0],v[1]);else gl.uniform1f(u.at,v);}
   gl.activeTexture(gl.TEXTURE0);gl.bindFramebuffer(gl.FRAMEBUFFER,out?target:null);if(out)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,out.id,0);
   gl.viewport(0,0,out?out.w:canvas.width,out?out.h:canvas.height);gl.bindBuffer(gl.ARRAY_BUFFER,square);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.disable(gl.BLEND);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  // image: a canvas W×H; person: a follow() result, needed by "Xóa phông" and "Chuyển động" theo người. Returns the canvas with the result, or null.
  function draw(image,W,H,p,person){
   if(lost||gl.isContextLost())return null;const s=Core.settings(p),kind=Core.STYLES.indexOf(s.style),needs=s.style==='subject'||s.style==='motion';if(!(s.amount>.001)||needs&&!person?.data)return null;
   if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
   const D=Math.max(W,H),k=Math.min(1,GRID/D),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),grid=Math.max(w,h),px=[1/w,1/h],lod=Math.max(0,Math.log2(1/k)),color=gl.SRGB8_ALPHA8;
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
   const frame=texture('frame',W,H,color,true);gl.bindTexture(gl.TEXTURE_2D,frame.id);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);mips(frame);
   const matte=texture('matte',w,h,gl.R8,false);
   if(needs){const map=texture('map',person.width,person.height,gl.R8,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.bindTexture(gl.TEXTURE_2D,map.id);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,person.width,person.height,gl.RED,gl.UNSIGNED_BYTE,person.data);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);pass('matte',matte,{frame,map,px,lod});}
   const on=needs?1:0,lights=s.style==='dream'?0:s.lights,open=texture('open',w,h,color,true),fill=texture('fill',w,h,color,true);
   pass('open',open,{frame,matte,px,lod,person:on});mips(open);pass('fill',fill,{open,top:open.top,person:on,lights});mips(fill);
   const ring=Core.radii(s),ratio=W/H,where={style:kind,at:[s.x,s.y],scale:ratio>=1?[1,1/ratio]:[ratio,1],ring:ring?[ring.r0,ring.r1]:[0,1],ground:on?[person.top,Math.min(1,person.bottom)]:[0,1],angle:s.angle*Math.PI/180,feet:on&&s.style==='subject'?person.feet:0};
   const reach=Core.streaks(s)?.1+.9*s.amount:.08+.92*s.amount,near=texture('near',w,h,color,false),wide=texture('wide',w,h,color,false),bell=q=>Math.max(.7,q*grid*(.35+.9*s.amount));
   if(s.style==='dream')pass('gather',near,{fill,px,...where,reach,lights,bell:bell(.0035),grid});else pass('open',near,{frame,matte,px,lod,person:0});
   pass('gather',wide,{fill,px,...where,reach,lights,bell:bell(.022),grid});
   pass('finish',null,{frame,matte,fill,near,wide,px,size:[W,H],...where,reach,amount:s.amount,person:on});
   return gl.isContextLost()?null:canvas;
  }
  function dispose(){for(const t of Object.values(textures))gl.deleteTexture(t.id);for(const q of Object.values(programs))gl.deleteProgram(q.p);gl.deleteBuffer(square);gl.deleteFramebuffer(target);gl.getExtension('WEBGL_lose_context')?.loseContext();lost=true;}
  return{draw,dispose,get lost(){return lost||gl.isContextLost();}};
 }
 return{GRID,MAP,figures,room,stand,follow,create};
});
