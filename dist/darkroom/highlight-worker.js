/* "Cứu cháy sáng": đo và tính điểm ảnh ngoài luồng giao diện. Không gửi ảnh đi đâu. */
'use strict';
importScripts('highlight-core.js');
const run=RayHighlightCore.engine();
self.onmessage=({data})=>{
 try{const out=run(data),list=out.pixels?[out.pixels.buffer]:[];postMessage({id:data.id,...out},list);}
 catch(error){postMessage({id:data.id,error:String(error?.message||error)});}
};
