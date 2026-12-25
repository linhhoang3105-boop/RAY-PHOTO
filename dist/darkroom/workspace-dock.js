/* Presentation only: all tool surfaces share one bounded dock below the photo. */
(()=>{
 'use strict';
 const app=document.querySelector('.film-workspace');if(!app||app.classList.contains('ray-fixed-workspace'))return;
 const stage=app.querySelector(':scope>.stage'),panel=app.querySelector('.panel'),presets=app.querySelector('.preset-dock'),tabs=app.querySelector('.editor-tabs'),apply=app.querySelector('.session-apply-bar');
 if(!stage||!panel||!presets||!tabs||!apply)return;
 const make=(tag,name)=>{const el=document.createElement(tag);el.className=name;return el;};
 const dock=make('section','ray-tool-dock'),navigation=make('div','ray-dock-navigation'),content=make('div','ray-dock-content');
 dock.setAttribute('aria-label','Công cụ chỉnh ảnh');dock.append(navigation,content);app.append(dock);
 const tools=make('div','ray-preset-tools');tools.setAttribute('aria-label','Màu và phạm vi áp dụng');
 // v228: Toàn ảnh / Trong vùng / Ngoài vùng comes first, so it shows without swiping; searching sits with the colour groups.
 for(const selector of [':scope>.adjust-scope-bar',':scope>.adjust-shape-picker','.filter-strength']){const el=presets.querySelector(selector);if(el)tools.append(el);}
 const finder=make('div','ray-preset-finder');for(const selector of ['.preset-dock-head','.preset-search',':scope>.preset-groups']){const el=presets.querySelector(selector);if(el)finder.append(el);}
 presets.prepend(tools,finder);
 // v240: Bóng loáng cả ảnh stands right under the colour strength, above the colour groups.
 const gloss=presets.querySelector(':scope>.ray-photo-gloss');if(gloss)tools.after(gloss);
 const composer=presets.querySelector('.aic-entry');if(composer)tabs.insertBefore(composer,tabs.children[1]||null);
 function syncChrome(){
  if(tabs.parentNode!==navigation)navigation.append(tabs);
  if(apply.parentNode!==navigation)navigation.append(apply);
  for(const el of [app.querySelector('#rayVideoControls'),presets,panel,app.querySelector('.region-shape-dock'),app.querySelector('.ray-doodle-dock')])if(el&&el.parentNode!==content)content.append(el);
 }
 let frame=0;
 function fit(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;window.RayWorkspace?.fitPhoto?.();});}
 const info=()=>{const s=stage.getBoundingClientRect(),d=dock.getBoundingClientRect();return{stageHeight:s.height,stageWidth:s.width,dockHeight:d.height,sideBySide:d.left>=s.right-1&&Math.abs(d.top-s.top)<2};};
 window.RayFixedDock={syncChrome,layoutInfo:info};
 app.classList.add('ray-fixed-workspace');syncChrome();
 try{if(window.parent!==window)window.parent.document.body.classList.add('ray-fixed-editor-host');}catch{}
 new MutationObserver(()=>{syncChrome();fit();}).observe(app,{childList:true});
 new ResizeObserver(fit).observe(stage);new ResizeObserver(fit).observe(dock);
 window.addEventListener('resize',()=>{syncChrome();fit();});
 fit();
})();
