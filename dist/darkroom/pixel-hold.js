/* v219: while a full-size picture is drawn for saving, a step that reads back exactly what the step before it has just written gets that same
   buffer instead of asking the canvas again (each read of a 12 MP canvas costs about 0.1 s, more on a phone's GPU canvas).
   Only whole, opaque frames are handed on, once, and only when nothing was drawn in between; anything else reads the canvas as usual.
   The canvas itself is always written, so the picture is the same with or without this. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.RayPixelHold=api;})(typeof globalThis!=='undefined'?globalThis:this,root=>{
 'use strict';
 const DRAWS=['fillRect','clearRect','strokeRect','fill','stroke','fillText','strokeText','reset'],MIN=1e6;
 const opaque=image=>{const d=image.data,v=new Int32Array(d.buffer,d.byteOffset,d.length>>2),n=v.length;let all=-1;for(let i=0;i<n;i++)all&=v[i];return all>>>24===255;};
 function during(work,{Context=root.CanvasRenderingContext2D,Canvas=root.HTMLCanvasElement}={}){
  const P=Context?.prototype,C=Canvas?.prototype;if(!P?.getImageData||!C)return work();
  let held=null,reused=0;const undo=[],plain=new WeakSet(),forget=ctx=>{if(held&&held.ctx===ctx)held=null;};
  const patch=(object,name,make)=>{const own=Object.getOwnPropertyDescriptor(object,name);if(!own)return;Object.defineProperty(object,name,make(own));undo.push(()=>Object.defineProperty(object,name,own));};
  const method=(name,wrap)=>patch(P,name,own=>({...own,value:wrap(own.value)}));
  try{
   for(const name of DRAWS)method(name,old=>function(...a){forget(this);return old.apply(this,a);});
   // A fresh canvas has no clip, transform or blending: a plain copy of the held picture onto it is that picture.
   for(const name of ['clip','setTransform','transform','translate','scale','rotate'])method(name,old=>function(...a){plain.delete(this.canvas);return old.apply(this,a);});
   for(const side of ['width','height'])patch(C,side,own=>({...own,set(v){if(held&&held.ctx.canvas===this)held=null;plain.add(this);own.set.call(this,v);}}));
   method('drawImage',old=>function(...a){
    const [image,x,y,w,h]=a,c=this.canvas,from=held&&held.ctx!==this&&held.ctx.canvas===image?held:null;
    const same=from&&plain.has(c)&&x===0&&y===0&&(a.length===3||a.length===5&&w===image.width&&h===image.height)&&c.width===image.width&&c.height===image.height&&this.globalAlpha===1&&(this.globalCompositeOperation==='source-over'||this.globalCompositeOperation==='copy')&&(!this.filter||this.filter==='none')&&!(this.shadowBlur>0||this.shadowOffsetX||this.shadowOffsetY);
    forget(this);const out=old.apply(this,a);if(same)held={ctx:this,image:from.image};return out;
   });
   method('putImageData',old=>function(image,x,y,...rest){
    const out=old.call(this,image,x,y,...rest),c=this.canvas,n=image.width*image.height;
    if(x===0&&y===0&&!rest.length&&n>=MIN&&image.width===c.width&&image.height===c.height&&opaque(image))held={ctx:this,image};else forget(this);
    return out;
   });
   method('getImageData',old=>function(x,y,w,h,...rest){
    if(held&&held.ctx===this&&x===0&&y===0&&!rest.length&&w===held.image.width&&h===held.image.height){const {image}=held;held=null;reused++;return image;}
    return old.call(this,x,y,w,h,...rest);
   });
   return work();
  }finally{held=null;while(undo.length)undo.pop()();api.reused=reused;}
 }
 const api={during,reused:0};return api;
});
