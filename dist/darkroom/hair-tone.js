/* Makeup → Nhuộm tóc → "Màu tóc" (v258): puts the colour on with RayHairTone, after Kiểu tóc and before Tóc phồng, so
   it follows the light and shade of the new locks (curl first, dye after). It draws only for people whose values carry
   hairDye2: the coverage slider, a swatch or the colour box sets it. A draft or a recipe dyed before v258 has no such
   key and keeps RayHair, before the styling (hair-editor.js), so it opens looking as it was saved. From v268 on the
   key is 2: the hair's own shade is no longer left black as if it were dark cloth (a 1 keeps the picture it had). */
(()=>{
 'use strict';
 if(!window.RayHairTone||typeof beautySkinHair!=='function')return;
 const KEY='hairDye2';
 BEAUTY_DEFAULT[KEY]=0;
 const fill=()=>{for(const v of [BEAUTY.values,...BEAUTY.people.map(p=>p.values)])if(v&&!(Number(v[KEY])>=0))v[KEY]=0;};
 fill();
 // choosing or changing the dye moves it to the new way; taking it away leaves no trace in the values
 const set=beautySetValue;beautySetValue=function(key,value){if(key==='hair')BEAUTY.values[KEY]=value>.001?2:0;return set(key,value);};
 const chosen=(node,name)=>{const act=node[name];node[name]=function(e){BEAUTY.values[KEY]=2;return act?.call(this,e);};};
 for(const r of beautyPalettes)if(r.key==='hairColor')chosen(r.button,'onclick');
 for(const r of beautyColors)if(r.key==='hairColor')chosen(r.input,'oninput');
 // while a slider of Kiểu tóc or Nối tóc moves, the hair lies elsewhere in every picture and is looked at anew: a draft at half size keeps
 // up with the finger, and the full one follows as soon as it is let go (or rests)
 let moving=0;const rest=()=>{if(!moving)return;clearTimeout(moving);moving=0;queue();};
 const host=document.getElementById('beautyHair');
 host?.addEventListener?.('input',e=>{if(e.target?.type!=='range'||!e.target.closest?.('.ray-hair-style,.ray-hair-extend'))return;clearTimeout(moving);moving=setTimeout(rest,700);});
 host?.addEventListener?.('change',rest);
 function dye(c,W,H){
  const values=beautySettings();if(!values.some(v=>v[KEY]>0&&v.hair>.001))return;
  // the maps with the hair where it lies after Kiểu tóc, or with Nối tóc's new lengths
  const m=window.rayHairShaped?.()||window.rayHairMaps?.()||BEAUTY.maps;if(!m?.hair)return;
  const image=c.getImageData(0,0,W,H);
  if(RayHairTone.apply(image.data,W,H,m,values.map(v=>({hair:v[KEY]>0?v.hair:0,hairColor:v.hairColor,shade:v[KEY]>1})),BEAUTY.people,!!moving&&W*H<=2.4e6))c.putImageData(image,0,0);
 }
 const skinHair=beautySkinHair;beautySkinHair=function(c,W,H){skinHair(c,W,H);dye(c,W,H);};
 const ui=beautyUI;beautyUI=function(){fill();ui();};
})();
