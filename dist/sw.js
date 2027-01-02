importScripts('video-range.js');
const CACHE='ray-photo-20270211-v269-xoan-an-du-toc';
// v264: tệp AI nhận diện (vendor/mediapipe) không đổi theo bản app. Để kho riêng, tên theo dấu của assets.json, và lấy từ máy trước:
// lên bản mới không phải tải lại hàng chục MB, mạng chậm không bắt Makeup, Nhuộm tóc, Blur đứng chờ.
const MODELS='ray-ai-mediapipe-bd8dd88a';
const isModel=url=>/\/vendor\/mediapipe\/(?:wasm\/)?[\w.-]+\.(?:tflite|task|wasm|m?js)$/.test(url.pathname);
const ANY={ignoreSearch:true,ignoreVary:true};
const FILES=['intro.css','intro.js','video-range.js','assets/intro-portrait.mp4','assets/intro-landscape.mp4','assets/intro-portrait.jpg','assets/intro-landscape.jpg','fonts/fonts.css','fonts/montserrat-regular.woff2','fonts/montserrat-italic.woff2','fonts/playfair-display-regular.woff2','fonts/playfair-display-italic.woff2','fonts/cormorant-garamond-regular.woff2','fonts/cormorant-garamond-italic.woff2','fonts/patrick-hand.woff2','fonts/dancing-script.woff2','fonts/lora-regular.woff2','fonts/lora-italic.woff2','fonts/mali-regular.woff2','fonts/mali-italic.woff2','fonts/mali-semibold.woff2','fonts/mali-semibold-italic.woff2','fonts/be-vietnam-italic.woff2','fonts/be-vietnam-semibold-italic.woff2','fonts/noto-serif-regular.woff2','fonts/noto-serif-italic.woff2','fonts/be-vietnam-regular.woff2','fonts/be-vietnam-medium.woff2','fonts/be-vietnam-semibold.woff2','./','index.html','studio.css','studio.js','native-bridge.js','module-native.js','presets.json','manifest.webmanifest','manifest-gon-mau.webmanifest','assets/icon.svg','assets/icon-192.png','assets/icon-512.png','assets/golden-hour.webp','darkroom/index.html','darkroom/app.css','darkroom/runtime-profile.js','darkroom/body-ai/people.js','darkroom/preset-catalog.js','darkroom/preset-rules.mjs','darkroom/my-presets-store.mjs','darkroom/my-presets.mjs','darkroom/quality-core.js','darkroom/quality-editor.js','darkroom/preview-quality.js','darkroom/preview-texture.js','darkroom/workspace-layout.js','darkroom/hair-core.js','darkroom/hair-tone-core.js','darkroom/hair-editor.js','darkroom/hair-extend-core.js','darkroom/hair-extend.js','darkroom/hair-owner-core.js','darkroom/hair-style-core.js','darkroom/hair-style.js','darkroom/hair-tone.js','darkroom/hair-volume-core.js','darkroom/hair-volume.js','darkroom/light-core.js','darkroom/brush-core.js','darkroom/remove-core.js','darkroom/remove-synth.js','darkroom/remove-trace.js','darkroom/remove-editor.js','darkroom/remove-clean.js','darkroom/background-core.js','darkroom/background-editor.js','darkroom/compose-core.js','darkroom/photo-edit-core.js','darkroom/photo-edit.js','darkroom/people-editor.js','darkroom/compose-editor.js','darkroom/tone-core.js','darkroom/tone-controls.js','darkroom/brush-controls.js','darkroom/app-bridge.js','darkroom/photo-controls.js','darkroom/brow-core.js','darkroom/beauty-runtime.js','darkroom/vision-hub.js','darkroom/brows.js','darkroom/effect-layers.js','darkroom/edit-history.js','darkroom/session.js','photobooth/index.html','booth-app.css','styles.css','media.css','app.js','booth-core.js','booth-designs.js','mp4-writer.js','booth-media.js','buongtoi-lab.js','photo-beauty.js','vendor/gifuct/gifuct.js','privacy.html','support.html','licenses.html'];
FILES.push('vendor/mediapipe/blaze_face_short_range.tflite','darkroom/makeup-lab-core.js','darkroom/makeup-lab-editor.js','darkroom/makeup-lab-editor.css','darkroom/makeup-lab/index.html','darkroom/makeup-lab/lab.css','darkroom/makeup-lab/startup.js','darkroom/makeup-lab/app.mjs');
FILES.push('darkroom/ray-preset-thu-nhat.js','darkroom/thu-nhat-adapter.js');
FILES.push('darkroom/filter-set.js','darkroom/preset-curated.js','presets-gon-mau.json','gon.html');
FILES.push('darkroom/pixel-kernels.js','darkroom/pixel-hold.js','darkroom/clarity-core.js','darkroom/clarity-adapter.js','darkroom/ray-film-looks.js','darkroom/film-looks-adapter.js');
FILES.push('darkroom/color-match-core.js','darkroom/color-match.js');
FILES.push('darkroom/people-harmony.js','darkroom/people-live.js','darkroom/background-live.js');
FILES.push('darkroom/region-shape-core.js','darkroom/region-shape-ui.js');
FILES.push('darkroom/region-paint-core.js','darkroom/region-paint-ui.js','darkroom/adjust-scope-core.js','darkroom/adjust-scope-ui.js');
FILES.push('darkroom/body-ai/line-core.js','darkroom/body-ai/line-editor.js');
FILES.push('darkroom/editor-visibility.js','darkroom/body-ai/contour-core.js','darkroom/body-ai/contour-editor.js');
FILES.push('editor-mobile.js','album-store.js','darkroom/refinements.css','darkroom/body-ai/region-core.js','darkroom/body-ai/region-editor.js');
FILES.push('darkroom/preset-bases.mjs');
FILES.push('darkroom/creative-save.mjs','darkroom/recipe-description.mjs','darkroom/video-editor.js','booth-workspace.js','booth-gestures.js');
FILES.push('darkroom/layer-parameters.mjs','darkroom/layer-inspector.mjs');
FILES.push('darkroom/layer-inspector.js');
FILES.push('darkroom/body-ai/body-ai.css','darkroom/body-ai/compat.js','darkroom/body-ai/geometry.js','darkroom/body-ai/face.js','darkroom/body-ai/overall.js','darkroom/body-ai/one-tap.js','darkroom/body-ai/workspace.js');
FILES.push('darkroom/body-ai/pose-core.js','darkroom/body-ai/recognition-core.js','darkroom/body-ai/pose-adapter.js');
FILES.push('darkroom/doodle-core.js','darkroom/doodle-ui.js');
// v244: magic_touch.tflite (5,8 MB) chỉ tải khi chạm chọn người/vật lần đầu; bộ nhớ đệm giữ lại cho lần sau như các mô hình AI khác.
FILES.push('darkroom/remove-selection-core.js','darkroom/remove-ai.js');
FILES.push('darkroom/inpaint.js','darkroom/inpaint-core.js','darkroom/inpaint-runtime.js','darkroom/inpaint-worker.js');
FILES.push('darkroom/filter-strength-core.js','darkroom/filter-strength.js');
FILES.push('darkroom/ai-composer.css','darkroom/ai-composer-regions.js','darkroom/ai-composer-core.js','darkroom/ai-composer-recipes.js','darkroom/ai-composer-runtime.js','darkroom/ai-composer-ui.js');
FILES.push('app-update.js');
FILES.push('darkroom/workspace-dock.js','darkroom/workspace-dock.css');
FILES.push('darkroom/light-recovery-core.js','darkroom/light-recovery-adapter.js','darkroom/light-recovery-restoration.js','darkroom/ai-light-recovery.js','darkroom/ai-light-recovery-recognition.js','darkroom/ai-light-recovery-review.js','darkroom/ai-recovery-workspace.js');
FILES.push('darkroom/frame-ai-core.js','darkroom/frame-ai.js','darkroom/frame-ai-worker.js','darkroom/shake-fix.js','darkroom/person-cutout-core.js');
FILES.push('darkroom/ort-memory.js','darkroom/face-ai-core.js','darkroom/face-ai-runtime.js','darkroom/face-ai-worker.js','darkroom/face-ai.js','vendor/face-ai/model.json','vendor/face-ai/stages.json');
FILES.push('darkroom/highlight-core.js','darkroom/highlight-worker.js','darkroom/highlight-rescue.js');
FILES.push('darkroom/exposure-guard-core.js','darkroom/exposure-guard.js','darkroom/exposure-guard.css');
FILES.push('darkroom/rim-light-core.js','darkroom/rim-light.js');
FILES.push('darkroom/sun-shaft-core.js','darkroom/sun-shaft.js');
FILES.push('darkroom/sun-rays-core.js','darkroom/sun-rays.js');
FILES.push('darkroom/date-tap.js');
FILES.push('darkroom/lens-blur-core.js','darkroom/lens-blur.js');
FILES.push('darkroom/lens-blur-gl.js','darkroom/person-quick.js','vendor/mediapipe/selfie_segmenter.tflite');
FILES.push('darkroom/person-rescue-core.js','darkroom/person-rescue.js');
FILES.push('darkroom/film-rescue.js','darkroom/film-texture.js');
FILES.push('darkroom/skin-tone-core.js','darkroom/skin-tone.js');
FILES.push('darkroom/rosy-skin-core.js','darkroom/rosy-skin.js','darkroom/face-light-ui.js');
FILES.push('darkroom/photo-gloss.js','darkroom/photo-gloss-ui.js');
FILES.push('darkroom/color-shade.js','darkroom/color-shade-ui.js','darkroom/film-amounts.js');
FILES.push('ai.html','ai-mark.js','ai-notice.js','home.css','i18n.js','i18n-en.js',...['trongveo','ngocdiep','trongxanh','tanhoc','portra400','gold200','gon-trongveo','gon-trungtinh','gon-portra','gon-dienanh','gon-cinestill','gon-lamtroi'].map(id=>'assets/looks/'+id+'.webp'),'assets/features/toc.webp','assets/features/makeup.webp','assets/features/photobooth.webp');
// Luôn hỏi lại máy chủ (304 nếu tệp không đổi), để bản mới không lấy nhầm tệp cũ còn trong bộ nhớ HTTP (GitHub Pages giữ 10 phút).
const fresh=request=>new Request(request,{cache:'no-cache'});
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(fresh))).then(()=>self.skipWaiting())));
self.addEventListener('message',event=>{if(event.data?.type==='ray-version')event.ports?.[0]?.postMessage({version:CACHE});});
// Tới v263 tệp AI nằm chung kho với bản app: chuyển sang kho riêng rồi mới xóa kho cũ, máy đã tải thì khỏi tải lại.
// Khi thay tệp AI (MODELS đổi tên) thì bỏ bước chuyển này, kẻo mang tệp cũ sang.
async function moveModels(old){try{const store=await caches.open(MODELS);for(const key of old){const from=await caches.open(key);for(const request of await from.keys()){if(!isModel(new URL(request.url))||await store.match(request,ANY))continue;const kept=await from.match(request);if(kept?.status===200)await store.put(request,kept);}}}catch{}}
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(async keys=>{const old=keys.filter(k=>k.startsWith('ray-photo-')&&k!==CACHE);await moveModels(old);await Promise.all([...old,...keys.filter(k=>k.startsWith('ray-ai-mediapipe-')&&k!==MODELS)].map(k=>caches.delete(k)));}).then(()=>self.clients.claim())));
async function model(event){
 const store=await caches.open(MODELS).catch(()=>null),kept=await store?.match(event.request,ANY).catch(()=>null);if(kept)return kept;
 try{const response=await fetch(fresh(event.request));if(store&&response.status===200){const copy=response.clone();event.waitUntil(store.put(event.request,copy).catch(()=>{}));}return response;}
 catch{return await caches.match(event.request,ANY)||Response.error();}
}
self.addEventListener('fetch',event=>{const u=new URL(event.request.url);if(event.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/ray/')||/\/vendor\/inpaint\/lama-512-int8-\d{2}\.bin$/.test(u.pathname)||/\/vendor\/face-ai\/gfpgan-1\.4-int8w-\d{2}\.bin$/.test(u.pathname)||/\/vendor\/frame-ai\/realesr-general-x4v3\.onnx$/.test(u.pathname))return;if(isModel(u)){event.respondWith(model(event));return;}if(event.request.headers.has('range')&&/\/assets\/intro-(portrait|landscape)\.mp4$/.test(u.pathname)){event.respondWith(caches.match(event.request,{ignoreSearch:true,ignoreVary:true}).then(cached=>cached&&cached.status===200?RayVideoRange.response(cached,event.request.headers.get('range')):fetch(event.request)));return;}event.respondWith(fetch(fresh(event.request)).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(event.request,copy)).catch(()=>{});}return response;}).catch(()=>caches.match(event.request,{ignoreSearch:true}).then(cached=>cached||(event.request.mode==='navigate'?caches.match('index.html'):Response.error()))));});
