/* v246: what a removed person leaves behind. rim: the thin line of their hair or clothes still sitting on the edge of the
   person who stays. shadow: their shadow on the ground, joined to their feet. Both only widen the area that is redrawn. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RayRemoveTrace=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 // A kept person is guarded with a few pixels to spare, and where two people touch, those pixels may show the one who goes.
 // Such a pixel is handed over only when its colour is found in the removed person close by and is far from the kept one's.
 function rim({data,width:W,height:H,mask,protect,hold=null}){
  const N=W*H,reach=Math.max(3,Math.round(Math.max(W,H)/150)),step=new Uint8Array(N),line=[];let read=0;
  const near=i=>{const x=i%W,y=(i-x)/W;return[x?i-1:-1,x<W-1?i+1:-1,y?i-W:-1,y<H-1?i+W:-1];};
  for(let i=0;i<N;i++)if(protect[i]>.05&&mask[i]<=.08&&near(i).some(j=>j>=0&&mask[j]>.08)){step[i]=1;line.push(i);}
  if(!line.length)return 0;
  while(read<line.length){const i=line[read++];if(step[i]>=reach*3)continue;for(const j of near(i))if(j>=0&&!step[j]&&protect[j]>.05&&mask[j]<=.08){step[j]=step[i]+1;line.push(j);}}
  const colour=(i,o)=>{o[0]=data[i*4];o[1]=data[i*4+1];o[2]=data[i*4+2];return o;},A=[0,0,0],gone=new Uint8Array(N),R=reach*2+3,gap=(j)=>{const r=A[0]-data[j*4],g=A[1]-data[j*4+1],b=A[2]-data[j*4+2];return Math.sqrt(r*r*.9+g*g*1.2+b*b*.9);};
  for(const i of line){if(step[i]>reach||hold&&hold[i]>.05)continue;const x=i%W,y=(i-x)/W;colour(i,A);const own=[],other=[];
   for(let dy=-R;dy<=R;dy+=2)for(let dx=-R;dx<=R;dx+=2){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=H)continue;const j=Y*W+X;if(step[j]>reach)own.push(gap(j));else if(mask[j]>.08&&dx*dx+dy*dy<=R*R)other.push(gap(j));}
   if(own.length<8||other.length<6)continue;own.sort((p,q)=>p-q);other.sort((p,q)=>p-q);const k=own[(own.length*.12)|0],t=other[(other.length*.12)|0];if(k>30&&k>t*1.5)gone[i]=1;}
  // Only what hangs together with the removed person goes; a lone odd pixel inside the kept one stays.
  const queue=[];for(const i of line)if(step[i]===1&&gone[i]===1){gone[i]=2;queue.push(i);}
  for(let q=0;q<queue.length;q++)for(const j of near(queue[q]))if(j>=0&&gone[j]===1){gone[j]=2;queue.push(j);}
  if(queue.length<6)return 0;
  // one pixel further: the soft step between the two colours
  const soft=[];for(const i of queue)for(const j of near(i))if(j>=0&&!gone[j]&&step[j]&&step[j]<=reach&&!(hold&&hold[j]>.05)){gone[j]=3;soft.push(j);}
  for(const i of [...queue,...soft]){mask[i]=1;protect[i]=0;}return queue.length;
 }
 function shadow({data,width:W,height:H,mask,protect,hold=null}){
  const N=W*H,M=i=>mask[i]>.08,seen=new Uint8Array(N),bodies=[];
  for(let i=0;i<N;i++)if(M(i)&&!seen[i]){const q=[i];seen[i]=1;let l=W,r=0,t=H,b=0;for(let k=0;k<q.length;k++){const p=q[k],x=p%W,y=(p-x)/W;if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;for(const j of [x?p-1:-1,x<W-1?p+1:-1,y?p-W:-1,y<H-1?p+W:-1])if(j>=0&&!seen[j]&&M(j)){seen[j]=1;q.push(j);}}
   if(q.length>=Math.max(40,N*.0002))bodies.push({q,l,r,t,b});}
  let added=0;const out=new Uint8Array(N),notes=[];
  for(const body of bodies){const {l,r,t,b}=body,h=b-t+1,area=body.q.length;
   if(b>=H-3||h<24){notes.push('cut');continue;} // the feet are outside the photo
   const x0=Math.max(0,Math.round(l-h*1.25)),x1=Math.min(W-1,Math.round(r+h*1.25)),y0=Math.max(0,Math.round(b-h*.42)),y1=Math.min(H-1,Math.round(b+h*.5)),w=x1-x0+1,g=y1-y0+1,n=w*g;
   // a softened copy of the ground, people left out
   const s=Math.max(1,Math.round(h/70)),sum=[0,1,2,3].map(()=>new Float64Array((w+1)*(g+1)));
   for(let y=0;y<g;y++){const row=[0,0,0,0];for(let x=0;x<w;x++){const i=(y+y0)*W+x+x0;if(!M(i)&&!(protect[i]>.05)&&data[i*4+3]>200){row[0]+=data[i*4];row[1]+=data[i*4+1];row[2]+=data[i*4+2];row[3]++;}for(let c=0;c<4;c++)sum[c][(y+1)*(w+1)+x+1]=sum[c][y*(w+1)+x+1]+row[c];}}
   const box=(c,x,y)=>{const a=Math.max(0,x-s),e=Math.min(w,x+s+1),u=Math.max(0,y-s)*(w+1),d=Math.min(g,y+s+1)*(w+1);return sum[c][d+e]-sum[c][u+e]-sum[c][d+a]+sum[c][u+a];};
   const C=new Float32Array(n*3),open=new Uint8Array(n),L=new Float32Array(n);for(let y=0;y<g;y++)for(let x=0;x<w;x++){const i=y*w+x,k=(y+y0)*W+x+x0;if(M(k)||protect[k]>.05)continue;const c=box(3,x,y);if(c<1)continue;open[i]=1;for(let q=0;q<3;q++)C[i*3+q]=Math.pow(box(q,x,y)/c/255,2.2)+.002;L[i]=.25*C[i*3]+.6*C[i*3+1]+.15*C[i*3+2];}
   // what the ground looks like in the light, row by row: the brighter part of a wide strip at that height
   const band=Math.max(2,Math.round(h*.05)),lit=new Float32Array(g*3),flat=new Float32Array(g);for(let y=0;y<g;y++){const v=[];for(let Y=Math.max(0,y-band);Y<=Math.min(g-1,y+band);Y+=Math.max(1,band>>1))for(let x=0;x<w;x+=2){const i=Y*w+x;if(open[i])v.push(i);}
    if(v.length<20){flat[y]=1;continue;}v.sort((p,q)=>L[p]-L[q]);const a=(v.length*.55)|0,e=Math.max(a+1,(v.length*.82)|0);for(let k=a;k<e;k++)for(let q=0;q<3;q++)lit[y*3+q]+=C[v[k]*3+q]/(e-a);flat[y]=L[v[(v.length*.2)|0]]/L[v[(v.length*.7)|0]];}
   const dark=new Uint8Array(n);let all=0,shade=0;for(let y=0;y<g;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!open[i]||!lit[y*3+1])continue;all++;const R=C[i*3]/lit[y*3],G=C[i*3+1]/lit[y*3+1],B=C[i*3+2]/lit[y*3+2],k=.25*R+.6*G+.15*B;
    // the same matter with less light: every channel falls together, blue a little less
    if(k>.06&&k<.72&&Math.abs(R-G)<.1+.22*k&&B-G<.12+.4*k&&G-B<.08+.16*k){dark[i]=1;shade++;}}
   // seeds at the feet
   const line=[],foot=b-h*.16,contact=[];for(const p of body.q){const x=p%W,y=(p-x)/W;if(y<foot)continue;if(p+W<N&&!M(p+W)||x&&!M(p-1)||x<W-1&&!M(p+1))contact.push([x,y]);}
   const got=new Uint8Array(n),R=Math.max(3,Math.round(h*.045));for(const [x,y]of contact)for(let dy=-1;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const X=x+dx-x0,Y=y+dy-y0;if(X<0||Y<0||X>=w||Y>=g)continue;const i=Y*w+X;if(dark[i]&&!got[i]){got[i]=1;line.push(i);}}
   if(line.length<Math.max(8,area*.004)){notes.push('none');continue;}
   // the feet of the people who stay: their own shadows are theirs
   const keep=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x+=2){const i=y*W+x;if(protect[i]>.05&&(y+1>=H||!(protect[i+W]>.05)))keep.push([x,y]);}
   const cx=contact.reduce((v,p)=>v+p[0],0)/contact.length,cy=contact.reduce((v,p)=>v+p[1],0)/contact.length,own=h*.2,gap=(X,Y,x,y)=>(x-X)**2+((y-Y)*1.6)**2,
    mine=(x,y,half)=>{const d=half?gap(cx,cy,x,y):own*own;for(const [X,Y]of keep)if(gap(X,Y,x,y)<d)return false;return true;};
   const seeds=line.slice();let edge=0,met=0;const spread=half=>{line.length=0;got.fill(0);edge=met=0;for(const i of seeds){got[i]=1;line.push(i);}
    for(let k=0;k<line.length;k++){const i=line[k],x=i%w,y=(i-x)/w;if(!x||x===w-1||!y||y===g-1)edge++;for(const j of [x?i-1:-1,x<w-1?i+1:-1,y?i-w:-1,y<g-1?i+w:-1])if(j>=0&&dark[j]&&!got[j]){if(!mine(j%w+x0,((j/w)|0)+y0,half)){met++;continue;}got[j]=1;line.push(j);}}};
   spread(false);if(met>3)spread(true);// it runs into the shadow of someone who stays: each keeps the nearer half
   // light on a shadow is even; leaves and flowers are dark in spots
   let m1=0,m2=0,rim0=0;for(const i of line){const k=L[i]/(.25*lit[((i/w)|0)*3]+.6*lit[((i/w)|0)*3+1]+.15*lit[((i/w)|0)*3+2]);m1+=k;m2+=k*k;const x=i%w;if(x&&!got[i-1]||x<w-1&&!got[i+1]||i>=w&&!got[i-w]||i+w<n&&!got[i+w])rim0++;}
   m1/=line.length;const uneven=Math.sqrt(Math.max(0,m2/line.length-m1*m1))/m1,elsewhere=(shade-line.length)/Math.max(1,all-line.length),note={size:+(line.length/area).toFixed(2),edge,elsewhere:+elsewhere.toFixed(2),uneven:+uneven.toFixed(2),rim:+(rim0/line.length).toFixed(2),level:+m1.toFixed(2)};notes.push(note);
   if(line.length>area*1.5||edge>3||elsewhere>.42||note.rim>.42){note.left=true;continue;} // the shade of a tree or a house, a dark floor, a bush
   // its soft outer edge
   {const far=Math.max(3,Math.round(h*.09)),pale=new Uint8Array(n);let ring=line.slice();for(let z=0;z<far&&ring.length;z++){const more=[];for(const i of ring){const x=i%w,y=(i-x)/w;for(const j of [x?i-1:-1,x<w-1?i+1:-1,y?i-w:-1,y<g-1?i+w:-1])if(j>=0&&open[j]&&!got[j]&&!pale[j]&&lit[((j/w)|0)*3+1]){const q=((j/w)|0)*3,k=L[j]/(.25*lit[q]+.6*lit[q+1]+.15*lit[q+2]);if(k<m1+(1-m1)*.72&&mine(j%w+x0,((j/w)|0)+y0,met>3)){pale[j]=1;more.push(j);}}}ring=more;line.push(...more);}}
   const grow=Math.max(2,Math.round(h/60));for(const i of line){const x=i%w+x0,y=((i/w)|0)+y0;for(let dy=-grow;dy<=grow;dy++)for(let dx=-grow;dx<=grow;dx++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<W&&Y<H)out[Y*W+X]=1;}}
  }
  // small light islands inside a shadow go with it
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(!out[i]&&out[i-1]+out[i+1]+out[i-W]+out[i+W]>=3)out[i]=1;}
  for(let i=0;i<N;i++)if(out[i]&&!M(i)&&!(protect[i]>.05)&&!(hold&&hold[i]>.05)){mask[i]=1;added++;}
  return{added,notes};
 }
 function tidy(input){const a=rim(input),b=shadow(input);return{rim:a,shadow:b.added,notes:b.notes};}
 return{rim,shadow,tidy};
});
