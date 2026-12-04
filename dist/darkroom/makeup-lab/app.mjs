// Prefer the parent asset resolver for standalone/srcdoc builds; otherwise use
// the models already bundled with this RAY installation. No image leaves device.
function rayLabAsset(kind){
 let a=null;try{if(window.parent!==window)a=window.parent.RayMakeupLab?.assets;}catch{}
 if(kind==='root'&&a?.roots?.[0])return String(a.roots[0]).replace(/\/$/,'');
 if(kind!=='root'&&typeof a?.[kind]==='string')return a[kind];
 return new URL('../../vendor/mediapipe'+(kind==='root'?'':kind==='face'?'/face_landmarker.task':kind==='detector'?'/blaze_face_short_range.tflite':'/selfie_multiclass_256x256.tflite'),import.meta.url).href;
}

function rayLabVision(root){return /^(?:data:|blob:)/.test(root)||/\.mjs(?:[?#]|$)/.test(root)?root:root+'/vision_bundle.mjs';}


/* RAY PHOTO – Makeup Lab V4.5 (standalone research prototype)
 * Copyright (c) 2026 RAY PHOTO – by Linh Linh.
 * Face landmark inference: MediaPipe Tasks Vision (Apache-2.0), lazily loaded.
 * No dependency on, nor modification to, the RAY PHOTO production application.
 */
'use strict';
const $ = id => document.getElementById(id);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const deepCopy = obj => JSON.parse(JSON.stringify(obj));
const pair = (a,b,t=.5)=>({x:a.x*(1-t)+b.x*t,y:a.y*(1-t)+b.y*t});
const length = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const hasNum = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const LIP_OUT=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185];
const LIP_IN=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];
const EYE_LEFT=[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246];
const EYE_RIGHT=[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466];
const EYE_UPPER={left:[33,246,161,160,159,158,157,173,133],right:[263,466,388,387,386,385,384,398,362]};
const BROWS={left:{top:[70,63,105,66,107],bottom:[55,65,52,53,46]},right:{top:[300,293,334,296,336],bottom:[285,295,282,283,276]}};
const BROW_IDS=[...BROWS.left.top,...BROWS.left.bottom,...BROWS.right.top,...BROWS.right.bottom];
const FACE_POINTS=[...OVAL,...LIP_OUT,...LIP_IN,...BROW_IDS,...EYE_LEFT,...EYE_RIGHT,1,4,6,49,279,195,117,346,130,116,359,345];

const DEFAULT_SIDE={color:'#694b3d',intensity:0,shape:'natural',thickness:100,arch:0,length:100};
const UI_SKIN_FINISHES={glass:'Glass · Bóng kính',dewy:'Dewy · Căng ẩm',satin:'Satin · Lụa',cloud:'Cloud · Mây',velvet:'Velvet · Nhung',porcelain:'Porcelain · Sứ'};
const UI_FINISH_REGIONS={face:'Toàn mặt',forehead:'Trán',leftCheek:'Má trái ảnh',rightCheek:'Má phải ảnh',nose:'Sống mũi',chin:'Cằm'};
const HIDDEN_TOOLS=new Set(['cushion']);
const INDEPENDENT_SKIN_LAYERS=['autolight','age','finish','skinlight','skintexture','colorcorrect'];/* V5.87 the colour correction is kept when a look is chosen */
function skinFinishConfig(style='glass',enabled=true){return {enabled,style,variant:'none',evenTone:55,sculpt:45,intensity:0,shine:40,coat:65,roughness:40,micro:65,smooth:20,polish:0,repair:0,preserveMoles:true,preserveFreckles:true,coverage:65,texture:85,brightness:0,warmth:0,color:'#ffffff',colorAmount:0};}
function skinFinishDefaults(){const styles={forehead:'cloud',leftCheek:'glass',rightCheek:'glass',nose:'satin',chin:'velvet'};return {...skinFinishConfig(),harmonize:0,regions:Object.fromEntries(Object.entries(styles).map(([id,style])=>[id,skinFinishConfig(style,false)]))};}
const TABS={
 autolight:{title:'Ánh sáng tự động chung',summary:'Phân tích ánh sáng nguồn và cân vùng tối, vùng chói trước makeup. Cổ bật riêng khi đủ rõ; không phủ sáng nền ảnh.',sides:false,controls:[
 ['intensity','Mức tự động','range',0,100,1],['exposure','Bù sáng bổ sung','range',-50,50,1],['shadows','Nâng vùng tối','range',0,100,1],['highlights','Giảm chói sáng','range',0,100,1],['balance','Cân ám màu','range',0,100,1],['neck','Đồng bộ ánh sáng cổ','toggle'],['warmFix','Giảm ám cam cả ảnh (tuỳ chọn)','toggle'],['vignetteFix','Giảm tối góc ảnh (tuỳ chọn)','toggle'],['neckBalance','Cân cổ với mặt','range',0,100,1]]},
 brow:{title:'Chân mày · Gốc và makeup',summary:'AI định vị chân mày; giảm hoặc nhấn nét gốc riêng với màu trang điểm. Chỉnh độc lập hai bên.',sides:true,controls:[
  ['originalStrength','Mày gốc: xóa nét ↔ đậm nét','range',-100,100,1],['shape','Layout chân mày','choices',{natural:'Tự nhiên',straight:'Ngang mềm',soft:'Cong nhẹ',higharch:'Cong cao',slim:'Thanh mảnh',defined:'Sắc nét',feather:'Dày mềm',korean:'Hàn nhẹ',western:'Tây mềm',tailup:'Nâng đuôi'}],['color','Màu chân mày','color'],['intensity','Cường độ màu mày','range',0,100,1],['thickness','Độ dày','range',55,160,1],['arch','Độ cong bổ sung','range',-45,45,1],['length','Chiều dài','range',75,125,1]]},
 lip:{title:'Môi',summary:'Màu, chất son và cách đánh độc lập. Giữ nguyên màu má và chân mày.',sides:false,controls:[
  ['layout','Layout đánh son','choices',{full:'Phủ môi',ximuoi:'Xí muội',gradient:'Lòng môi',soft:'Viền tan',defined:'Viền rõ'}],['color','Màu son','color'],['finish','Chất son','choices',{matte:'Lì',satin:'Satin',tint:'Tint',gloss:'Bóng',clear:'Gel trong'}],['intensity','Cường độ','range',0,100,1],['gloss','Độ bóng','range',0,100,1],['glossCoat','Độ dày gel bóng','range',0,100,1],['glossRoughness','Độ tán bóng son','range',0,100,1]]},
 blush:{title:'Má hồng',summary:'Sắc má trong, tán mềm theo gò má; vị trí, diện tích và độ trong hiện ngay bên dưới.',sides:true,controls:[
  ['style','Layout má hồng','choices',{apple:'Tròn nhẹ',lifted:'Nâng gò má',draped:'Kéo thái dương',sun:'Ngang sống mũi',undereye:'Dưới mắt',korean:'Má đào'}],['color','Màu má','color'],['intensity','Cường độ','range',0,100,1],['size','Diện tích','range',60,155,1],['lift','Dịch vị trí lên / xuống','range',-50,50,1]]},
 shadow:{title:'Phấn mắt',summary:'Chọn layout phủ nhẹ, ombré hoặc nhấn đuôi. Mắt trái / phải độc lập.',sides:true,controls:[
  ['style','Layout phấn mắt','choices',{wash:'Một màu',outer:'Nhấn đuôi',ombre:'Ombré',halo:'Nhũ giữa'}],['color','Màu phấn','color'],['intensity','Cường độ','range',0,100,1],['spread','Phạm vi tán','range',60,150,1]]},
 liner:{title:'Eyeliner',summary:'Kẻ mí đúng đường, có các kiểu tự nhiên, mảnh, có đuôi hoặc đậm.',sides:true,controls:[
  ['style','Kiểu kẻ','choices',{natural:'Tự nhiên',classic:'Mảnh',wing:'Có đuôi',bold:'Sắc nét'}],['color','Màu eyeliner','color'],['intensity','Cường độ','range',0,100,1],['width','Độ dày','range',50,160,1]]},
 lashes:{title:'Mi mắt',summary:'6 mẫu mi giả tự vừa từng dáng mắt (tự nhiên, wispy, cáo, búp bê, manga, dày) và các dáng Mi Studio. Gắn mi làm mắt rõ và có chiều sâu; dáng và kích thước mắt giữ nguyên (to · nhỏ chỉnh ở công cụ riêng).',sides:true,controls:[
  ['style','Kiểu cả bộ mi','choices',{natural:'Tự nhiên',length:'Dài nhẹ',volume:'Dày nhẹ'}],['color','Màu cả bộ mi','color'],['intensity','Mức cả bộ mi','range',0,100,1]]},
 finish:{title:'Finish Skin',summary:'Một chạm: giảm đốm mụn/thâm, làm đều nền rồi phủ chất da. Tự chỉnh mức che và giữ vân da; ánh bóng theo bề mặt đã xử lý.',sides:false,controls:[
  ['style','Kiểu Finish Skin','choices',UI_SKIN_FINISHES],['variant','Biến thể','choices',{none:'Nguyên chất',clear:'Trong trẻo',pearl:'Ánh ngọc trai',sun:'Bắt nắng',softmatte:'Lì nhẹ'}],['intensity','Độ áp dụng','range',0,100,1],['shine','Độ bóng phản chiếu','range',0,100,1],['coat','Độ dày lớp phủ','range',0,100,1],['roughness','Độ tán bóng','range',0,100,1],['micro','Chi tiết phản chiếu','range',0,100,1],['evenTone','Đều màu da','range',0,100,1],['sculpt','Giữ khối · tạo khối','range',0,100,1],['repair','Che khuyết điểm','range',0,100,1],['preserveMoles','Giữ nốt ruồi','toggle'],['preserveFreckles','Giữ tàn nhang','toggle'],['polish','Độ hoàn thiện da','range',0,100,1],['smooth','Độ mịn','range',0,100,1],['coverage','Độ phủ','range',0,100,1],['texture','Giữ vân da','range',0,100,1],['brightness','Độ sáng','range',-40,40,1],['warmth','Ấm / lạnh','range',-40,40,1]]},
 skinlight:{title:'Ánh sáng trên da',summary:'Thêm ánh phản chiếu theo vùng gò má, trán, mũi hoặc chấm/vẽ trực tiếp. Ánh sáng được pha theo bề mặt và sáng tối ảnh gốc.',sides:false,controls:[
  ['region','Vùng ánh sáng','choices',{cheeks:'Hai gò má',forehead:'Trán',nose:'Sống mũi',chin:'Cằm',painted:'Chỉ vùng vẽ'}],['scope','Phạm vi cho phép','choices',{face:'Da mặt',visibleSkin:'Da mặt + vùng da lộ'}],['intensity','Cường độ','range',0,100,1],['shine','Độ bóng','range',0,100,1],['warmth','Nhiệt màu','range',-40,40,1]]},
 skintexture:{title:'Chỉnh kết cấu da',summary:'Làm dịu đốm mụn, quầng thâm, sắc da không đều và lỗ chân lông; giữ dấu da theo lựa chọn. Có thể chỉ chỉnh vùng được chấm/vẽ.',sides:false,controls:[
  ['scope','Vùng chỉnh','choices',{face:'Toàn vùng da mặt',painted:'Chỉ vùng vẽ'}],['intensity','Cường độ','range',0,100,1],['blemishes','Giảm đốm mụn','range',0,100,1],['darkCircles','Giảm quầng thâm','range',0,100,1],['uneven','Đều sắc da','range',0,100,1],['pores','Mềm lỗ chân lông','range',0,100,1],['texture','Giữ vân da','range',0,100,1],['preserveMoles','Giữ nốt ruồi','toggle'],['preserveFreckles','Giữ tàn nhang','toggle']]},

 colorcorrect:{title:'Triệt sắc',summary:'Kem màu đối nghịch khử màu xấu trước khi đánh nền: xanh lá khử đỏ, cam đào khử quầng thâm xanh tím, tím khử vàng xỉn, vàng khử tím. Chỉ trung hoà màu – không làm trắng, giữ vân da.',sides:false,controls:[
  ['intensity','Cường độ triệt sắc','range',0,100,1],['undereye','Quầng mắt','choices',{off:'Không',peach:'Cam đào',orange:'Cam (da ngăm)',yellow:'Vàng'}],['nose','Cánh mũi','choices',{off:'Không',green:'Xanh lá'}],['cheek','Má','choices',{off:'Không',green:'Xanh lá',lavender:'Tím'}],['chin','Cằm · quanh miệng','choices',{off:'Không',green:'Xanh lá',peach:'Cam đào'}],['lid','Mí mắt','choices',{off:'Không',yellow:'Vàng',peach:'Cam đào'}],['face','Toàn mặt','choices',{off:'Không',lavender:'Tím · da vàng xỉn',green:'Xanh lá · da ửng đỏ'}],['spots','Chấm xanh lá vào từng nốt mụn đỏ','toggle']]},
 primer:{title:'Kem lót',summary:'Chuẩn bị bề mặt da: làm dịu lỗ chân lông, cân sắc nhẹ trước kem nền. Giữ vân da và sáng tối gốc.',sides:false,controls:[
 ['intensity','Cường độ kem lót','range',0,100,1],['tone','Sắc kem lót','choices',{clear:'Trong suốt',pink:'Hồng nhẹ',green:'Xanh cân đỏ',lavender:'Tím sáng dịu'}],['smooth','Độ mịn','range',0,100,1],['blur','Mềm lỗ chân lông','range',0,100,1],['texture','Giữ vân da','range',0,100,1],['brightness','Độ sáng','range',-30,30,1]]},
 cushion:{title:'Phấn nước (Cushion)',summary:'Lớp phấn nước mỏng, đều sắc và căng ẩm. Độ phủ, độ trong và bắt sáng độc lập.',sides:false,controls:[
 ['intensity','Cường độ phấn nước','range',0,100,1],['color','Màu phấn nước','color'],['sheer','Độ trong','range',0,100,1],['coverage','Độ che phủ','range',0,100,1],['texture','Giữ vân da','range',0,100,1],['shine','Độ căng bóng','range',0,100,1],['brightness','Độ sáng','range',-40,40,1],['warmth','Ấm / lạnh','range',-40,40,1],['saturation','Sắc độ','range',0,100,1]]},
 powder:{title:'Phấn phủ · Kiềm dầu',summary:'Giảm bóng dầu ở trán, mũi, má mà không đổi màu da hay chất Finish Skin. Dùng khi ảnh bị bóng nhờn (đèn flash, nắng gắt); da khô hoặc ảnh đã lì thì không cần bật.',sides:false,controls:[
 ['intensity','Cường độ phấn phủ','range',0,100,1],['finish','Loại phấn phủ','choices',{translucent:'Trong suốt',tinted:'Có màu'}],['color','Màu phấn phủ','color'],['coverage','Độ phủ','range',0,100,1],['matte','Độ lì / giảm bóng dầu','range',0,100,1],['softness','Độ mềm','range',0,100,1],['texture','Giữ vân da','range',0,100,1]]},
 gloss:{title:'Phủ bóng',summary:'Lớp ánh bóng phủ sau makeup, theo gò má và hướng sáng của ảnh. Có thể đặt trước/sau phấn phủ để pha chất da.',sides:false,controls:[
 ['intensity','Cường độ phủ bóng','range',0,100,1],['region','Vùng phủ bóng','choices',{highpoints:'Điểm cao gương mặt',cheeks:'Hai gò má',tzone:'Trán và sống mũi',face:'Da toàn mặt'}],['shine','Độ bóng','range',0,100,1],['softness','Độ tán ánh bóng','range',0,100,1],['warmth','Ấm / lạnh','range',-40,40,1],['texture','Giữ vân da','range',0,100,1],['glossy','Bóng loáng (chấm sáng điểm cao · má nhũ · môi thạch · mắt long lanh)','range',0,100,1],['glossySkin','Bóng loáng · da bóng (chấm sáng, má ướt)','range',0,100,1],['glossyGlitter','Bóng loáng · nhũ (má và dưới mắt)','range',0,100,1],['glossyEyes','Bóng loáng · mắt long lanh','range',0,100,1],['glossyLips','Bóng loáng · môi','choices',{jelly:'Môi thạch bóng',keep:'Giữ son như look',matte:'Môi lì'}],['bloom','Hào quang sáng mềm','range',0,100,1]]},
 foundation:{title:'Kem nền (Foundation)',summary:'Lớp nền trong, đều màu nhưng vẫn giữ ánh sáng và texture da thật.',sides:false,controls:[
  ['finish','Hiệu ứng nền','choices',{natural:'Tự nhiên',matte:'Lì mịn',satin:'Satin',dewy:'Căng bóng'}],['color','Màu nền','color'],['intensity','Cường độ nền','range',0,100,1],['sheer','Độ trong','range',0,100,1],['coverage','Độ che phủ','range',10,100,1],['realism','Giữ texture / chân thật','range',0,100,1],['warmth','Ấm / lạnh','range',-30,30,1],['brightness','Độ sáng nền','range',-40,40,1],['saturation','Sắc độ nền','range',0,100,1]]},
 concealer:{title:'Che khuyết điểm',summary:'Hai cách che: (1) làm sáng theo vùng – dưới mắt, chữ T, cánh mũi; (2) bật bút rồi chấm đúng chỗ muốn che – mụn, thâm, nốt ruồi, vết đỏ. Chỗ chấm lấy màu da xung quanh và vẫn giữ vân da.',sides:false,controls:[
  ['layout','Vị trí che','choices',{undereye:'Dưới mắt',tzone:'Chữ T',nose:'Cánh mũi',all:'Kết hợp'}],['intensity','Che theo vùng','range',0,100,1],['brightness','Độ bắt sáng','range',0,70,1],['softness','Độ tán','range',30,100,1],['spot','Độ che điểm chấm','range',0,100,1],['evenTone','Làm đều màu da sau khi che','range',0,100,1],['blemishSmooth','Làm mịn riêng cho da mụn · tàn nhang · rỗ (0 = giữ nguyên vân da)','range',0,100,1],['markFade','Mờ vết thâm sau mụn (AI tìm từng vết · giữ lỗ chân lông, nốt ruồi)','range',0,100,1]]},
 contour:{title:'Tạo khối (Contour)',summary:'Tạo chiều sâu bằng bóng mềm theo gò má, hàm hoặc sống mũi; không đổi hình dạng mặt.',sides:false,controls:[
  ['layout','Layout tạo khối','choices',{natural:'Nhẹ toàn mặt',cheek:'Gò má',jaw:'Viền hàm',nose:'Sống mũi',sculpt:'Theo khung mặt (AI)'}],['color','Sắc khối','color'],['intensity','Cường độ','range',0,100,1],['spread','Độ tán','range',40,130,1]]},
 highlight:{title:'Bắt sáng (Highlight)',summary:'Bắt sáng mềm ở gò má, sống mũi hoặc giữa mặt, giữ ánh nắng tự nhiên.',sides:false,controls:[
  ['layout','Layout bắt sáng','choices',{natural:'Tự nhiên',cheek:'Gò má',tzone:'Chữ T',glow:'Căng bóng',sculpt:'Theo khung mặt (AI)'}],['color','Màu ánh sáng','color'],['intensity','Cường độ','range',0,100,1],['spread','Độ tán','range',40,130,1]]},
 skin:{title:'Da',summary:'Làm mịn, tăng sáng và glow riêng vùng da; so sánh bằng nút Xem gốc.',sides:false,controls:[
  ['smooth','Làm mịn','range',0,100,1],['brighten','Độ sáng da','range',0,100,1],['glow','Độ glow','range',0,100,1]]},
 age:{title:'Trẻ / già làn da',summary:'Kéo về âm để làm mềm rãnh/nếp nhăn; kéo về dương để làm rõ và tăng cảm giác tuổi da. 0 giữ nguyên.',sides:false,controls:[['keepForm','Giữ nét khuôn mặt (sống mũi, rãnh cười, khối má)','range',0,100,1],
  ['smileLines','Rãnh cười: giảm / tăng','range',-100,100,1],['wrinkles','Nếp nhăn: trẻ / già','range',-100,100,1],['texture','Giữ chi tiết da','range',0,100,1]]},
 skintone:{title:'Nhuộm da',summary:'Chọn tone trắng hồng, be, mật ong hoặc nâu và kéo cường độ để thấy thay đổi rõ.',sides:false,controls:[
  ['scope','Phạm vi nhuộm','choices',{face:'Chỉ mặt',faceNeck:'Mặt + cổ',all:'Toàn da lộ'}],['tone','Tone da','choices',{softivory:'Trắng ngà',rosefair:'Trắng hồng',coolfair:'Trắng lạnh',naturallight:'Sáng tự nhiên',beige:'Be sáng',honey:'Mật ong',warmtan:'Nâu ấm',cooltan:'Nâu lạnh',sunkissed:'Rám nắng'}],['color','Màu tùy chọn','color'],['intensity','Cường độ nhuộm','range',0,100,1],['brightness','Độ sáng','range',-40,40,1],['warmth','Độ ấm / lạnh','range',-40,40,1],['saturation','Sắc độ','range',0,100,1]]}
};
const V4_LAYOUTS={
 brow:{natural:'Tự nhiên',straight:'Ngang mềm',soft:'Cong nhẹ',higharch:'Cong cao',slim:'Thanh mảnh',defined:'Sắc nét',feather:'Dày mềm',korean:'Hàn nhẹ',western:'Tây mềm',tailup:'Nâng đuôi'},
 lip:{full:'Phủ môi',ximuoi:'Xí muội · lòng đậm tán ra',gradient:'Lòng môi',soft:'Viền tan',defined:'Viền rõ',ombre:'Hai sắc độ',tint:'Tint trong',velvet:'Lì nhung',glass:'Bóng kính',blur:'Đỏ mọng · tán viền'},
 blush:{apple:'Giữa má',lifted:'Nâng gò má',draped:'Kéo thái dương',sun:'Nắng ngang mũi',undereye:'Dưới mắt',korean:'Má đào',diagonal:'Má xéo',flush:'Ửng hồng'},
 shadow:{wash:'Một màu',ombre:'Ombré ngang',vertical:'Ombré dọc',outer:'Nhấn đuôi V',halo:'Sáng giữa mí',smokey:'Khói nhẹ',crease:'Nếp mí mềm',shimmer:'Nhũ nhẹ',korean:'Hàn tự nhiên',lower:'Sát mi dưới'},
 liner:{natural:'Sát chân mi',classic:'Mảnh',wing:'Đuôi mềm',cat:'Mắt mèo',puppy:'Đuôi xuôi',bold:'Sắc nét',extended:'Kéo dài',inner:'Khóe trong'},
 lashes:{roseDoll:'Búp bê hồng · Mi tơi',bronzeCat:'Nâu đồng · Nhấn đuôi',natural:'Tự nhiên',mascara:'Mascara rõ',length:'Dài nhẹ',volume:'Volume',curl:'Cong C/D',cluster:'Katun',wispy:'Wispy · Tơi tầng',doll:'Doll · Búp bê',fox:'Fox · Đuôi cáo',wet:'Mi ướt',manga:'Manga',outer:'Nhấn đuôi',korean:'Tơi Hàn',western:'Sắc nét Tây'}
};
for(const tab of ['finish','skinlight','gloss','highlight']){if(!TABS[tab].controls.some(c=>c[0]==='color'))TABS[tab].controls.push(['color','Màu ánh sáng','color']);TABS[tab].controls.push(['colorAmount','Đậm màu ánh sáng','range',0,100,1]);}
const LENS_STYLES={
 brownNatural:{name:'Nâu tự nhiên',color:'#6e4a33',size:22,ring:45,pattern:55},
 choco:{name:'Nâu choco',color:'#4b2e20',size:38,ring:62,pattern:50},
 hazel:{name:'Nâu tây',color:'#8a6442',size:32,ring:58,pattern:65},
 greyTay:{name:'Xám tây',color:'#8b9097',size:40,ring:70,pattern:60},
 blackRing:{name:'Đen viền · Big eye',color:'#2c2424',size:62,ring:92,pattern:30},
 blue:{name:'Xanh lam',color:'#5f88b6',size:34,ring:68,pattern:65},
 green:{name:'Xanh rêu',color:'#6f8b5c',size:34,ring:66,pattern:65},
 pink:{name:'Hồng sữa',color:'#bd8a93',size:36,ring:60,pattern:55}
};
TABS.lens={title:'Kính áp tròng',summary:'Chọn màu lens; tròng mắt đổi màu theo vân mống mắt thật, có viền tròng, giãn tròng như lens thật và giữ nguyên ánh phản chiếu (cả khi đeo kính cận). Mí mắt luôn che đúng phần trên của lens.',sides:true,controls:[['style','Mẫu lens','choices',Object.fromEntries(Object.entries(LENS_STYLES).map(([k,v])=>[k,v.name]))],['color','Màu lens','color'],['intensity','Độ đậm màu','range',0,100,1],['size','Độ giãn tròng (to mắt)','range',0,100,1],['ring','Viền tròng','range',0,100,1],['pattern','Vân lens','range',0,100,1],['shine','Độ long lanh','range',0,100,1]]};
TABS.eyelid={title:'Kích mí · Bọng mắt',summary:'Bọng mắt (aegyo-sal): dải sáng căng mọng ngay dưới mi dưới cùng bóng mờ bên dưới, mi dưới và viền mi dưới tự nằm trên bọng. Kích mí: nếp mí đôi song song mí trên làm mắt to, sâu hơn mà không đổi dáng mắt.',sides:true,controls:[['aegyoOn','Bọng mắt: bật / tắt','toggle'],['aegyo','Bọng mắt (aegyo-sal)','range',0,100,1],['aegyoTone','Màu bọng mắt','choices',{auto:'Theo tông trang điểm',champagne:'Nhũ champagne',peach:'Đào',pink:'Hồng',rose:'Hồng đất',plain:'Chỉ sáng (không màu)'}],['aegyoFold','Nếp bọng mắt (nâu tạo khối, tán nhẹ)','range',0,100,1],['aegyoStyle','Kiểu bọng mắt','choices',{natural:'Tự nhiên',korean:'Hàn · nhũ sáng',doll:'Búp bê · hồng nhũ',soft:'Mờ mềm'}],['aegyoSize','Độ đầy bọng','range',50,150,1],['style','Kiểu nếp mí','choices',{parallel:'Song song',tapered:'Rẻ quạt',natural:'Mí tự nhiên',tape:'Dán mí'}],['intensity','Độ rõ nếp mí','range',0,100,1],['height','Độ cao nếp mí','range',0,100,1],['depth','Độ sâu (bóng nếp)','range',0,100,1]]};
TABS.eyesize={title:'Mắt to · nhỏ',summary:'Chỉnh kích thước mắt theo ý bạn: 0 là giữ nguyên mắt thật. Look và mi giả không bao giờ tự đổi kích thước mắt. Chỉ vùng mắt thay đổi; má, mày và mặt giữ nguyên.',sides:true,controls:[['size','Mắt nhỏ ↔ to','range',-100,100,1],['shape','Dài ↔ tròn','range',-100,100,1]]};
const PAINT_KINDS={lipstick:'Bút son',tintpaint:'Bút màu má / phấn',inkpaint:'Bút kẻ nét',glowpaint:'Bút bắt sáng',aegyo:'Bút bọng mắt'};
TABS.beautymarks={title:'Bút vẽ · Tàn nhang · Nốt ruồi',summary:'Chạm và kéo để tự vẽ lên mặt: son, màu má / phấn, nét kẻ, bắt sáng, tàn nhang hoặc nốt ruồi. Bút Xóa chỉ bỏ nét đã vẽ; từng người giữ lớp riêng.',sides:false,controls:[['style','Loại bút','choices',{...PAINT_KINDS,freckles:'Tàn nhang',mole:'Nốt ruồi'}],['color','Màu bút','color'],['intensity','Độ đậm cả lớp','range',0,100,1],['size','Cỡ bút (% mặt)','range',.2,8,.05],['opacity','Độ đậm nét mới','range',10,100,1],['softness','Mềm viền nét','range',0,100,1],['spread','Cỡ bút tàn nhang','range',2,18,1],['density','Số nốt mỗi lần chấm','range',1,20,1]]};
// V4.21: a control is shown only when the chosen layout / finish actually uses it.
const LIGHT_TINTED=s=>String(s.color||'#ffffff').toLowerCase()!=='#ffffff';
const LIP_SHINE=s=>['gloss','satin','clear'].includes(s.finish)||s.layout==='glass';
const CONTROL_WHEN={
 lip:{inner:s=>['gradient','tint'].includes(s.layout)||s.finish==='tint',velvet:s=>s.layout==='velvet'||(s.finish==='matte'&&s.layout!=='glass'),color2:s=>['ombre','blur','defined'].includes(s.layout),gloss:LIP_SHINE,glossCoat:LIP_SHINE,glossRoughness:LIP_SHINE},
 shadow:{color2:s=>!['wash','shimmer','lower'].includes(s.style),accent:s=>!['wash','shimmer'].includes(s.style)},
 autolight:{neckBalance:s=>s.neck===true},
 finish:{colorAmount:LIGHT_TINTED},skinlight:{colorAmount:LIGHT_TINTED},gloss:{colorAmount:LIGHT_TINTED},
 beautymarks:{spread:s=>s.style==='freckles',density:s=>s.style==='freckles'},
 concealer:{spot:s=>(s.edits||[]).some(e=>e.mode!=='erase')}
};
V4_LAYOUTS.lens=Object.fromEntries(Object.entries(LENS_STYLES).map(([k,v])=>[k,v.name]));
const COSMETIC_TOOLS=['brow','lip','blush','shadow','liner','lashes'];
for(const tab of COSMETIC_TOOLS){
 const key=tab==='brow'?'shape':tab==='lip'?'layout':'style';
 TABS[tab].controls.find(c=>c[0]===key)[3]=V4_LAYOUTS[tab];
 // Lash drawing fixes edge softness and detail retention itself (see renderLashes), so those two sliders would do nothing there.
 TABS[tab].controls.push(['sheer','Độ trong','range',0,100,1],['coverage','Độ che phủ','range',0,100,1],...(tab==='lashes'?[]:[['softness','Mềm viền','range',0,100,1],['texture','Giữ chi tiết thật','range',0,100,1]]));
}
TABS.brow.controls.push(['replace','Thay mày gốc (xoá mày thật, vẽ mày mới đè lên)','range',0,100,1],['realHair','Sợi mày thật của khách (ghép vào dáng mới)','range',0,100,1],['sharpness','Độ sắc nét','range',0,100,1],['density','Mật độ sợi','range',0,100,1],['tail','Đuôi mày rõ','range',0,100,1],['nativeTint','Phủ nâu ấm mày gốc (mày phun xám, giữ sợi)','range',0,100,1]);
TABS.lip.controls.unshift(['shapeOnly','Chỉ sửa dáng / viền môi – giữ màu môi thật (không tô son)','toggle']);
TABS.lip.controls.push(['lipLight','Đậm ◂ ▸ Nhạt (son)','range',-50,50,1],['linerOn','Kẻ viền môi cho rõ','toggle'],['balance','Cân 2 bên môi (AI)','range',0,100,1],['sideL','Kéo viền trái: − gọn / + đầy','range',-50,50,1],['sideR','Kéo viền phải: − gọn / + đầy','range',-50,50,1],['lipBase','Lót môi trước khi lên son','choices',{auto:'Tự động (khi đổi màu)',lip:'Lót màu môi tự nhiên',skin:'Phủ màu da (che hết son cũ)',off:'Không lót'}],['edge','Viền môi','choices',{auto:'Theo layout',show:'Hiện viền',hide:'Ẩn viền'}],['linerTone','Màu kẻ viền môi','choices',{auto:'Theo son, đậm hơn',same:'Cùng màu son',nude:'Nâu hồng',rose:'Hồng đất',peach:'Cam đào',red:'Đỏ',berry:'Mận'}],['linerWidth','Độ dày viền môi','range',30,200,1],['overline','Vẽ tràn viền (môi đầy hơn)','range',0,100,1],['color2','Màu chuyển môi','color'],['inner','Phạm vi lòng môi','range',10,100,1],['velvet','Độ nhung','range',0,100,1]);
TABS.blush.controls.push(['horizontal','Dịch trái / phải','range',-30,30,1],['direction','Hướng tán','range',-45,45,1]);
TABS.shadow.controls.push(['lowerGlitter','Nhũ bọng mắt (dưới mắt)','toggle'],['color2','Màu chuyển tiếp','color'],['accent','Màu nhấn','color'],['shimmer','Độ nhũ','range',0,100,1],['depth','Sáng / tối','range',-50,50,1]);
TABS.finish.controls.unshift(['blend','Hoà trộn makeup vào da (tán tan viền, nối màu má – mắt – da)','range',0,100,1]);
TABS.liner.controls.push(['length','Chiều dài đuôi','range',50,160,1],['curve','Hướng cong đuôi','range',-60,60,1],['sharpness','Độ sắc nét','range',0,100,1]);
TABS.lashes.controls.push(['realLash','Mi thật của khách (kéo dài, chuốt mascara)','range',0,100,1],['upperRimColor','Màu viền mi trên','choices',{auto:'Theo mi (nhạt hơn)',black:'Đen',soft:'Đen nhạt',brown:'Nâu',ashbrown:'Nâu tây',grey:'Ghi'}],['lowerRimColor','Màu viền mi dưới','choices',{shadow:'Theo phấn mắt',ink:'Đen như mi',brown:'Nâu mềm',ashbrown:'Nâu tây',grey:'Ghi',rose:'Hồng đất',mauve:'Tím hồng',coral:'San hô',peach:'Đào',bright:'Sáng nhũ'}],['mascara','Độ đậm mascara','range',0,100,1],['lowerStyle','Dáng mi dưới','choices',{follow:'Theo bộ mi',delicate:'Tơi nhẹ',defined:'Mascara rõ',spikes:'Tia dài ngắn',clusters:'Cụm mi ướt'}],['length','Chiều dài mi trên','range',50,180,1],['density','Mật độ mi trên','range',40,180,1],['curl','Độ cong mi trên','range',0,100,1],['thickness','Độ dày sợi mi trên','range',50,180,1],['eyePop','Mắt rõ hơn (lòng trắng · viền mi dưới)','range',0,100,1],['lower','Mức mi dưới','range',0,100,1],['upperIntensity','Mức mi trên','range',0,100,1],['lowerLength','Chiều dài mi dưới','range',50,180,1],['lowerDensity','Mật độ mi dưới','range',40,180,1],['lowerCurl','Độ cong mi dưới','range',0,100,1],['lowerThickness','Độ dày sợi mi dưới','range',50,180,1],['rimWidth','Kẻ viền mi trên (độ dày)','range',0,200,1],['lowerRim','Viền mi dưới (đậm nhạt)','range',0,200,1]);
const COLOR_SWATCHES={
 brow:['#201916','#45322c','#694b3d','#86634b','#ae8462','#d1b08f','#bd6268','#773b8a','#dbba69'],
 lip:['#f48a88','#e2957f','#d4857c','#f4a0ac','#fb7f8f','#bc657a','#f68a68','#f0675a','#e0402e','#c21a2a','#a2442f','#8e2b3a','#a8456a'],
 blush:['#e59b9a','#ec7d88','#d76b83','#e3a284','#c46e72','#d98ba8','#b76780'],
 shadow:['#a88669','#704b50','#bd8da2','#ca9e70','#757ba1','#754a80','#b9a6a0'],
 liner:['#181516','#302a29','#4e372d','#76604f','#57514f','#38302f','#56403b','#4c3d70','#694b3a'],
 lashes:['#161211','#302a29','#4e372d','#76604f','#57514f','#322724','#624b43'],
 foundation:['#efd4bc','#e3bfa6','#d8ad92','#c89b76','#a87a5c','#7c5745'],
 contour:['#765a4c','#8a6a55','#a77f63','#614637','#4f3b37'],
 highlight:['#f9e9cb','#f3d6c6','#ead0ba','#fff3df'],
 skintone:['#f6dcc7','#f0d2c7','#f2d8bf','#ddc09b','#c99c74','#a56f4b','#8d5a43','#6a4431','#cc9d7a']
};
// V5.11 named colours for mascara and eyeliner (soft black, brown, light ash brown, grey – not only black)
const LIP_HONG_DAO='#f48a88';
const COLOR_NAMES={'#f48a88':'Hồng đào','#e2957f':'Nude đào','#d4857c':'Nude hồng','#f4a0ac':'Hồng baby','#fb7f8f':'Hồng thạch','#bc657a':'Hồng đất','#f68a68':'Cam đào','#f0675a':'San hô','#e0402e':'Đỏ cam','#c21a2a':'Đỏ thật','#a2442f':'Đỏ gạch','#8e2b3a':'Đỏ rượu','#a8456a':'Mận nhẹ','#161211':'Đen','#181516':'Đen','#302a29':'Đen nhạt','#4e372d':'Nâu','#76604f':'Nâu tây','#57514f':'Ghi','#4c3d70':'Tím khói'},NAMED_SWATCH_TABS=['lashes','liner','lip'];
for(const tab of ['finish','skinlight','highlight','gloss'])COLOR_SWATCHES[tab]=['#ffffff','#ffe4ca','#ff9cc7','#ef668f','#cfa7ff','#91ceff','#a4e4d1','#ffd680'];
COLOR_SWATCHES.lens=Object.values(LENS_STYLES).map(v=>v.color);
COLOR_SWATCHES.beautymarks=['#ffe9de','#b3262f','#c8423c','#d86a78','#e58a9a','#8c1f2c','#56352b','#80523d','#ab7953','#261f20','#fff1e4'];
const SKIN_TONE_MAP={softivory:'#f6e4d9',rosefair:'#f6d5db',coolfair:'#e8dfe7',naturallight:'#e9cdb7',beige:'#daba96',honey:'#c69163',warmtan:'#aa724d',cooltan:'#987161',sunkissed:'#bb825f'};
const LOOKS={
 fresh:{label:'Trong trẻo',brow:['#5b4039',54,'soft'],lip:['#cb7280',67,'tint'],blush:['#e39ca4',43,'apple'],shadow:['#bb998e',27],liner:24,lashes:28,skin:{smooth:18,brighten:14,glow:10},skintone:['naturallight',18,4,8,36]},
 peach:{label:'Hồng đào',brow:['#63453b',63,'soft'],lip:['#d85c66',78,'satin'],blush:['#ea929a',67,'lifted'],shadow:['#bd8b92',44],liner:40,lashes:43,skin:{smooth:19,brighten:12,glow:11},skintone:['rosefair',26,6,10,40]},
 tea:{label:'Trà sữa',brow:['#604539',61,'straight'],lip:['#b86a54',73,'matte'],blush:['#ce9284',53,'lifted'],shadow:['#a78068',47],liner:42,lashes:38,skin:{smooth:16,brighten:5,glow:6},skintone:['beige',18,1,8,34]},
 sun:{label:'Nắng cam',brow:['#624332',65,'natural'],lip:['#ce633d',81,'satin'],blush:['#e29a7d',66,'draped'],shadow:['#b28051',51],liner:48,lashes:47,skin:{smooth:15,brighten:8,glow:10},skintone:['honey',28,3,18,44]},
 velvet:{label:'Đỏ nhung',brow:['#3e2a30',72,'defined'],lip:['#9f2541',91,'matte'],blush:['#c17b86',56,'lifted'],shadow:['#80536b',62],liner:72,lashes:60,skin:{smooth:18,brighten:10,glow:8},skintone:['softivory',18,5,-4,28]}
};
Object.assign(LOOKS,{"porcelain_red":{"label":"Đỏ ngọc trai","caption":"Da sứ · son đỏ mọng","brow":["#4c3530",51,"soft"],"lip":["#a72138",88,"gloss"],"blush":["#cf8198",41,"lifted"],"shadow":["#b78e9c",36],"liner":58,"lashes":78,"skin":{"smooth":12,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],"lipCfg":{"layout":"gradient","gloss":86,"glossCoat":80,"glossRoughness":23,"inner":70,"sheer":36},"shadowCfg":{"style":"shimmer","shimmer":37},"linerCfg":{"style":"wing","width":90},"lashesCfg":{"style":"cluster","length":110,"curl":75,"density":95,"lower":38},"finishCfg":{"style":"porcelain","variant":"pearl","intensity":58,"shine":62,"coat":70,"roughness":30,"micro":66},"regions":{"leftCheek":{"style":"glass","intensity":42,"shine":68},"rightCheek":{"style":"glass","intensity":42,"shine":68}},"reference":true},"pink_crystal":{"label":"Hồng pha lê","caption":"Bóng lạnh · hồng thạch","brow":["#60483e",45,"soft"],"lip":["#ce5478",74,"gloss"],"blush":["#db84ae",48,"undereye"],"shadow":["#c48d9d",35],"liner":43,"lashes":72,"skin":{"smooth":11,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],"lipCfg":{"layout":"gradient","gloss":83,"glossCoat":75,"glossRoughness":27,"inner":65},"shadowCfg":{"style":"shimmer","shimmer":34},"linerCfg":{"style":"classic","width":80},"lashesCfg":{"style":"korean","length":110,"curl":77,"lower":35},"finishCfg":{"style":"glass","variant":"pearl","intensity":62,"shine":73,"coat":72,"roughness":30,"micro":68,"warmth":-5},"reference":true},"rose_dew":{"label":"Hồng căng sương","caption":"Dewy · nude hồng bóng","brow":["#634b3d",44,"feather"],"lip":["#c07576",70,"gloss"],"blush":["#dc8c94",45,"lifted"],"shadow":["#ad817b",32],"liner":42,"lashes":68,"skin":{"smooth":10,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],"lipCfg":{"layout":"soft","gloss":75,"glossCoat":65,"glossRoughness":35},"shadowCfg":{"style":"outer","shimmer":18},"linerCfg":{"style":"wing","width":84},"lashesCfg":{"style":"outer","length":105,"curl":68,"lower":27},"finishCfg":{"style":"dewy","variant":"none","intensity":62,"shine":64,"coat":66,"roughness":43},"regions":{"leftCheek":{"style":"glass","intensity":48,"shine":72},"rightCheek":{"style":"glass","intensity":48,"shine":72},"nose":{"style":"satin","intensity":38,"shine":50}},"reference":true},"nude_satin":{"label":"Nude ánh lụa","caption":"Satin ấm · môi nude","brow":["#564136",53,"defined"],"lip":["#b87969",73,"gloss"],"blush":["#ce9889",38,"draped"],"shadow":["#9c7564",46],"liner":58,"lashes":76,"skin":{"smooth":10,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],"lipCfg":{"layout":"defined","gloss":72,"glossCoat":68,"glossRoughness":38},"shadowCfg":{"style":"outer","shimmer":18},"linerCfg":{"style":"cat","width":105,"length":115},"lashesCfg":{"style":"western","length":107,"curl":70,"lower":25},"finishCfg":{"style":"satin","variant":"sun","intensity":55,"shine":45,"coat":53,"roughness":52,"warmth":5},"reference":true},"rose_soft":{"label":"Hồng mềm","caption":"Cloud · hồng dịu","brow":["#675044",43,"feather"],"lip":["#b96680",67,"satin"],"blush":["#cf88a0",38,"flush"],"shadow":["#a88c91",30],"liner":40,"lashes":63,"skin":{"smooth":6,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],"lipCfg":{"layout":"soft","gloss":24,"sheer":55},"shadowCfg":{"style":"wash","shimmer":12},"linerCfg":{"style":"classic","width":78},"lashesCfg":{"style":"natural","length":103,"curl":62,"lower":30},"finishCfg":{"style":"cloud","variant":"softmatte","intensity":48,"shine":24,"coat":42,"roughness":72,"texture":92},"reference":true},"stage_pearl":{"label":"Ánh sân khấu","caption":"Ngọc trai · mắt sắc","brow":["#594439",59,"defined"],"lip":["#bb777a",74,"gloss"],"blush":["#cc8292",44,"draped"],"shadow":["#af8b91",45],"liner":72,"lashes":86,"skin":{"smooth":11,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],"lipCfg":{"layout":"defined","gloss":82,"glossCoat":74,"glossRoughness":26},"shadowCfg":{"style":"halo","shimmer":42},"linerCfg":{"style":"extended","width":108,"length":124},"lashesCfg":{"style":"cluster","length":118,"curl":78,"density":113,"lower":44,"lowerLength":115},"finishCfg":{"style":"satin","variant":"pearl","intensity":62,"shine":65,"coat":67,"roughness":35,"micro":75},"regions":{"leftCheek":{"style":"glass","variant":"pearl","intensity":53,"shine":78},"rightCheek":{"style":"glass","variant":"pearl","intensity":53,"shine":78},"nose":{"style":"glass","intensity":43,"shine":69}},"reference":true},"rose_film":{"label":"Hồng ánh phim","caption":"Lụa ấm · đỏ trầm","brow":["#594334",40,"natural"],"lip":["#ae4d65",73,"satin"],"blush":["#cc8d89",30,"lifted"],"shadow":["#9b8171",28],"liner":32,"lashes":55,"skin":{"smooth":7,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],"lipCfg":{"layout":"soft","gloss":43},"shadowCfg":{"style":"wash","shimmer":12},"linerCfg":{"style":"natural","width":82},"lashesCfg":{"style":"outer","length":100,"curl":61,"lower":18},"finishCfg":{"style":"satin","variant":"sun","intensity":43,"shine":35,"coat":46,"roughness":58,"warmth":6},"reference":true},"rose_jelly":{"label":"Thạch hồng","caption":"Son bóng · hồng đất","brow":["#70534a",35,"soft"],"lip":["#be7380",78,"gloss"],"blush":["#db9b9c",29,"apple"],"shadow":["#ba9991",22],"liner":24,"lashes":48,"skin":{"smooth":7,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],"lipCfg":{"layout":"full","gloss":92,"glossCoat":86,"glossRoughness":21,"sheer":48},"shadowCfg":{"style":"wash","shimmer":10},"linerCfg":{"style":"classic","width":75},"lashesCfg":{"style":"length","length":98,"curl":65,"lower":18},"finishCfg":{"style":"dewy","variant":"none","intensity":42,"shine":43,"coat":45,"roughness":55},"reference":true}});
// V4.13: two additional reference-inspired looks; existing looks retain their values.
Object.assign(LOOKS,{"rose_boudoir":{"label":"Búp bê hồng bóng","caption":"Hồng lạnh · da bóng ngọc · mi tơi trên/dưới","brow":["#685046",46,"feather"],"lip":["#bb7078",73,"gloss"],"blush":["#df7994",57,"undereye"],"shadow":["#bc7c8d",45],"liner":59,"lashes":92,"skin":{"smooth":8,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],"lipCfg":{"layout":"soft","color2":"#9e445d","inner":58,"gloss":88,"glossCoat":78,"glossRoughness":27,"sheer":44},"browCfg":{"thickness":106,"density":52,"sharpness":44},"blushCfg":{"size":113,"lift":8,"sheer":66,"coverage":38,"softness":91,"texture":96},"shadowCfg":{"style":"halo","color2":"#e9c1bf","accent":"#965c71","shimmer":31,"spread":110,"depth":-5},"linerCfg":{"style":"wing","color":"#382326","width":85,"length":104,"curve":9,"sharpness":72},"lashesCfg":{"style":"roseDoll","color":"#241a1c","length":111,"curl":84,"density":104,"thickness":96,"mascara":88,"upperIntensity":100,"lower":82,"lowerStyle":"spikes","lowerLength":118,"lowerDensity":100,"lowerCurl":69,"lowerThickness":94},"finishCfg":{"style":"glass","variant":"pearl","intensity":65,"shine":73,"coat":66,"roughness":34,"micro":68,"coverage":60,"texture":89,"warmth":-4,"smooth":18,"polish":20},"regions":{"leftCheek":{"style":"glass","intensity":48,"shine":76,"roughness":35},"rightCheek":{"style":"glass","intensity":48,"shine":76,"roughness":35},"nose":{"style":"satin","intensity":37,"shine":59},"forehead":{"style":"satin","intensity":28,"shine":35}},"reference":true},"bronze_luxe":{"label":"Nâu đồng sang","caption":"Mắt nhũ champagne · môi caramel · mi nhấn đuôi","brow":["#59463b",60,"defined"],"lip":["#ac6d59",80,"gloss"],"blush":["#c8876c",44,"draped"],"shadow":["#a27550",57],"liner":78,"lashes":95,"skin":{"smooth":8,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],"lipCfg":{"layout":"defined","color2":"#8a4f43","inner":57,"gloss":78,"glossCoat":68,"glossRoughness":34,"sheer":40},"browCfg":{"thickness":108,"density":64,"sharpness":73},"blushCfg":{"size":98,"lift":18,"sheer":64,"coverage":37,"softness":88,"texture":96},"shadowCfg":{"style":"outer","color2":"#d8b68b","accent":"#644635","shimmer":49,"spread":108,"depth":-9},"linerCfg":{"style":"cat","color":"#2b2020","width":111,"length":124,"curve":12,"sharpness":83},"lashesCfg":{"style":"bronzeCat","color":"#211b19","length":109,"curl":76,"density":111,"thickness":107,"mascara":93,"upperIntensity":100,"lower":43,"lowerStyle":"delicate","lowerLength":92,"lowerDensity":80,"lowerCurl":56,"lowerThickness":83},"finishCfg":{"style":"satin","variant":"sun","intensity":62,"shine":54,"coat":58,"roughness":43,"micro":67,"coverage":62,"texture":91,"warmth":5,"smooth":17,"polish":18},"regions":{"leftCheek":{"style":"glass","variant":"sun","intensity":40,"shine":65,"roughness":41},"rightCheek":{"style":"glass","variant":"sun","intensity":40,"shine":65,"roughness":41},"nose":{"style":"satin","intensity":38,"shine":57}},"reference":true}});
// V4.25 looks are built like real makeup: a thin base that keeps the person's own skin tone and
// texture, then dimension (contour, under-eye light, highlight), then eyes, then colour that is
// blended into skin and lips. No layer whitens the face or lays an opaque flat colour on it.
const NATURAL_BASE={
 "skin":{"smooth":6,"brighten":0,"glow":0},"skintone":["naturallight",0,0,0,0],
 "foundationCfg":{"finish":"natural","intensity":16,"sheer":74,"coverage":40,"realism":95,"warmth":0,"brightness":0,"saturation":50},
 "concealerCfg":{"layout":"undereye","intensity":36,"brightness":44,"softness":84},
 "contourCfg":{"layout":"natural","color":"#7a5a49","intensity":42,"spread":92},
 "highlightCfg":{"layout":"natural","color":"#fff1e0","intensity":22,"spread":86},
 "skintextureCfg":{"enabled":true,"intensity":56,"blemishes":62,"darkCircles":50,"uneven":42,"pores":22,"texture":94,"preserveMoles":true,"preserveFreckles":true,"scope":"face","edits":[]},
 "reference":true};
Object.assign(LOOKS,{
 "soft_natural":{...NATURAL_BASE,"label":"Tự nhiên · Trong veo","caption":"Như không trang điểm · mắt có thần · môi hồng đất","brow":["#5c4539",42,"natural"],"lip":["#b9656a",66,"satin"],"blush":["#e0958f",38,"korean"],"shadow":["#b08d78",30],"liner":46,"lashes":86,
  "lipCfg":{"layout":"gradient","edge":"hide","inner":72,"gloss":30,"glossCoat":40,"glossRoughness":45,"sheer":38,"coverage":62,"softness":80,"texture":95},
  "browCfg":{"thickness":100,"density":54,"sharpness":50},
  "blushCfg":{"size":110,"lift":4,"sheer":62,"coverage":42,"softness":95,"texture":97},
  "shadowCfg":{"style":"wash","color2":"#d9bba6","accent":"#7a5546","shimmer":10,"spread":100,"depth":-4},
  "linerCfg":{"style":"natural","color":"#2a2020","width":105,"sharpness":60},
  "lashesCfg":{"style":"tplNatural","color":"#1a1414","length":100,"curl":60,"density":100,"thickness":100,"mascara":88,"upperIntensity":100,"lower":30,"lowerStyle":"delicate","eyePop":62},
  "finishCfg":{"style":"dewy","variant":"clear","intensity":52,"evenTone":70,"sculpt":55,"shine":56,"coat":62,"roughness":44,"micro":66,"coverage":46,"texture":95,"warmth":0,"smooth":14,"polish":12,"brightness":0},
  "regions":{"leftCheek":{"style":"dewy","intensity":30,"shine":56},"rightCheek":{"style":"dewy","intensity":30,"shine":56}},
  "contourCfg":{"layout":"natural","color":"#7a5a49","intensity":30,"spread":92}},
 "aodai_coral":{...NATURAL_BASE,"label":"Áo dài · Cam đỏ","caption":"Da lụa giữ màu thật · mày ngang · mắt kéo đuôi · son cam đỏ","brow":["#3b2b25",62,"straight"],"lip":["#b83a30",80,"satin"],"blush":["#dc8672",44,"lifted"],"shadow":["#a8795f",46],"liner":80,"lashes":92,
  "lipCfg":{"layout":"full","edge":"auto","color2":"#96282a","gloss":18,"glossCoat":34,"glossRoughness":52,"velvet":50,"sheer":30,"coverage":74,"softness":66,"texture":93},
  "browCfg":{"thickness":106,"density":68,"sharpness":70,"originalStrength":12,"length":103},
  "blushCfg":{"size":108,"lift":10,"sheer":60,"coverage":44,"softness":93,"texture":96},
  "shadowCfg":{"style":"crease","color2":"#dab59c","accent":"#62402f","shimmer":12,"spread":106,"depth":-8},
  "linerCfg":{"style":"wing","color":"#1c1616","width":104,"length":112,"curve":8,"sharpness":80},
  "lashesCfg":{"style":"tplFox","color":"#141010","length":100,"curl":60,"density":100,"thickness":100,"mascara":92,"upperIntensity":100,"lower":30,"lowerStyle":"follow","eyePop":70},
  "finishCfg":{"style":"satin","variant":"clear","intensity":58,"evenTone":70,"sculpt":55,"shine":46,"coat":66,"roughness":46,"micro":62,"coverage":50,"texture":94,"warmth":2,"smooth":16,"polish":14,"brightness":0},
  "regions":{"leftCheek":{"style":"satin","intensity":30,"shine":50,"roughness":44},"rightCheek":{"style":"satin","intensity":30,"shine":50,"roughness":44},"nose":{"style":"satin","intensity":30,"shine":50}}},
 "red_glass":{...NATURAL_BASE,"label":"Đỏ mọng · Da gương","caption":"Da căng bóng giữ màu thật · má tán rộng · môi đỏ mọng tán viền","brow":["#4a3a33",52,"soft"],"lip":["#9e1f2b",84,"gloss"],"blush":["#e2848f",48,"draped"],"shadow":["#bd8286",42],"liner":72,"lashes":92,
  "lipCfg":{"layout":"blur","edge":"auto","gloss":70,"glossCoat":66,"glossRoughness":30,"inner":60,"sheer":22,"coverage":80,"softness":72,"texture":93},
  "browCfg":{"thickness":104,"density":60,"sharpness":60},
  "blushCfg":{"size":112,"lift":8,"sheer":58,"coverage":46,"softness":95,"texture":97},
  "shadowCfg":{"style":"shimmer","color2":"#edc9c0","accent":"#8e4f58","shimmer":40,"spread":106,"depth":-4},
  "linerCfg":{"style":"wing","color":"#1c1516","width":100,"length":110,"curve":8,"sharpness":78},
  "lashesCfg":{"style":"tplWispy","color":"#161112","length":100,"curl":62,"density":100,"thickness":100,"mascara":92,"upperIntensity":100,"lower":44,"lowerStyle":"follow","eyePop":70},
  "finishCfg":{"style":"glass","variant":"pearl","intensity":64,"evenTone":70,"sculpt":55,"shine":80,"coat":80,"roughness":28,"micro":76,"coverage":48,"texture":94,"warmth":0,"smooth":16,"polish":14,"brightness":0},
  "regions":{"leftCheek":{"style":"glass","intensity":46,"shine":80,"roughness":30},"rightCheek":{"style":"glass","intensity":46,"shine":80,"roughness":30},"nose":{"style":"glass","intensity":44,"shine":78,"roughness":26},"forehead":{"style":"dewy","intensity":26,"shine":52}},
  "highlightCfg":{"layout":"glow","color":"#fff1e6","intensity":24,"spread":88}}
});
// V4.45 One-tap looks from the reference photos: every look has its own false-lash set
// (upper AND lower), its own blush placement, eye layout and lip technique, so the change is obvious.
Object.assign(LOOKS,{
 "bridal_soft":{...NATURAL_BASE,"finishCfg":{"style":"satin","variant":"clear","intensity":58,"evenTone":72,"sculpt":55,"shine":52,"coat":64,"roughness":42,"micro":64,"coverage":50,"texture":95,"warmth":0,"smooth":16,"polish":14,"brightness":0},"label":"Cô dâu · Trong veo","caption":"Da lụa · má hồng đào · mi tơi · son cam hồng lòng môi","brow":["#3e2d27",56,"straight"],"lip":["#c8574f",80,"satin"],"blush":["#ec9a92",62,"korean"],"shadow":["#c99a88",48],"liner":70,"lashes":96,
  "lipCfg":{"layout":"gradient","edge":"hide","inner":78,"gloss":44,"glossCoat":52,"glossRoughness":40,"sheer":30,"coverage":70,"softness":82,"texture":95},
  "browCfg":{"thickness":104,"density":62,"sharpness":58},
  "blushCfg":{"size":116,"lift":6,"sheer":54,"coverage":50,"softness":95,"texture":97},
  "shadowCfg":{"style":"korean","color2":"#e8c7b8","accent":"#93624f","shimmer":18,"spread":106,"depth":-4},
  "linerCfg":{"style":"puppy","color":"#241a18","width":98,"length":106,"curve":4,"sharpness":66},
  "lashesCfg":{"style":"tplNatural","color":"#181212","length":112,"curl":64,"density":112,"thickness":108,"mascara":92,"upperIntensity":100,"lower":62,"lowerStyle":"follow","eyePop":72}},
 "doll_flush":{...NATURAL_BASE,"label":"Búp bê · Má ửng","caption":"Má hồng dưới mắt · mi búp bê trên/dưới · môi hồng bóng tán viền","brow":["#6a4b3c",50,"feather"],"lip":["#d4566e",82,"gloss"],"blush":["#ef7f96",72,"undereye"],"shadow":["#e09aa2",56],"liner":62,"lashes":100,
  "lipCfg":{"layout":"blur","edge":"hide","inner":66,"gloss":86,"glossCoat":82,"glossRoughness":24,"sheer":30,"coverage":72,"softness":86,"texture":94},
  "browCfg":{"thickness":108,"density":56,"sharpness":46},
  "blushCfg":{"size":122,"lift":2,"sheer":50,"coverage":54,"softness":96,"texture":97},
  "shadowCfg":{"style":"halo","color2":"#f3cdc8","accent":"#c76f80","shimmer":40,"spread":112,"depth":-6},
  "linerCfg":{"style":"puppy","color":"#3a2427","width":88,"length":104,"curve":2,"sharpness":64},
  "lashesCfg":{"style":"tplDoll","color":"#1b1314","length":118,"curl":78,"density":110,"thickness":108,"mascara":95,"upperIntensity":100,"lower":82,"lowerStyle":"spikes","lowerLength":125,"eyePop":80},
  "finishCfg":{"style":"dewy","variant":"pearl","intensity":60,"evenTone":72,"sculpt":50,"shine":66,"coat":70,"roughness":36,"micro":70,"coverage":48,"texture":95,"warmth":0,"smooth":16,"polish":14,"brightness":0},
  "highlightCfg":{"layout":"glow","color":"#fff0f2","intensity":28,"spread":90}},
 "glow_coral":{...NATURAL_BASE,"label":"Căng bóng · San hô","caption":"Da cushion bóng · má san hô kéo gò · mi wispy · son san hô mọng","brow":["#4a3830",54,"soft"],"lip":["#d4514f",84,"gloss"],"blush":["#ee7c72",70,"lifted"],"shadow":["#c98f86",48],"liner":64,"lashes":100,
  "lipCfg":{"layout":"blur","edge":"auto","inner":64,"gloss":80,"glossCoat":76,"glossRoughness":28,"sheer":26,"coverage":76,"softness":80,"texture":94},
  "browCfg":{"thickness":104,"density":60,"sharpness":56},
  "blushCfg":{"size":120,"lift":12,"sheer":50,"coverage":54,"softness":95,"texture":97},
  "shadowCfg":{"style":"shimmer","color2":"#f0cbbd","accent":"#a5625c","shimmer":42,"spread":108,"depth":-4},
  "linerCfg":{"style":"wing","color":"#211818","width":94,"length":108,"curve":6,"sharpness":74},
  "lashesCfg":{"style":"tplWispy","color":"#161112","length":112,"curl":70,"density":108,"thickness":104,"mascara":95,"upperIntensity":100,"lower":64,"lowerStyle":"follow","eyePop":76},
  "finishCfg":{"style":"glass","variant":"pearl","intensity":68,"evenTone":72,"sculpt":58,"shine":84,"coat":82,"roughness":26,"micro":78,"coverage":50,"texture":94,"warmth":0,"smooth":16,"polish":14,"brightness":0},
  "regions":{"leftCheek":{"style":"glass","intensity":50,"shine":84,"roughness":26},"rightCheek":{"style":"glass","intensity":50,"shine":84,"roughness":26},"nose":{"style":"glass","intensity":46,"shine":80,"roughness":24},"forehead":{"style":"dewy","intensity":30,"shine":56}},
  "highlightCfg":{"layout":"glow","color":"#fff1e6","intensity":34,"spread":92}},
 "asian_cat":{...NATURAL_BASE,"finishCfg":{"style":"satin","variant":"clear","intensity":56,"evenTone":72,"sculpt":58,"shine":46,"coat":62,"roughness":46,"micro":62,"coverage":50,"texture":95,"warmth":0,"smooth":14,"polish":12,"brightness":0},"label":"Á Đông · Mắt mèo","caption":"Kẻ mắt mèo sắc · mi dưới tách sợi · má hồng ngang · môi hồng đất","brow":["#3a2c27",58,"straight"],"lip":["#c0707a",76,"satin"],"blush":["#ea8a98",66,"sun"],"shadow":["#c48a8c",50],"liner":96,"lashes":100,
  "lipCfg":{"layout":"soft","edge":"hide","inner":60,"gloss":36,"glossCoat":44,"glossRoughness":44,"sheer":32,"coverage":70,"softness":84,"texture":95},
  "browCfg":{"thickness":100,"density":62,"sharpness":64},
  "blushCfg":{"size":118,"lift":0,"sheer":52,"coverage":52,"softness":95,"texture":97},
  "shadowCfg":{"style":"lower","color2":"#efc6c4","accent":"#9e5a64","shimmer":20,"spread":104,"depth":-4},
  "linerCfg":{"style":"cat","color":"#121010","width":112,"length":124,"curve":12,"sharpness":90},
  "lashesCfg":{"style":"tplManga","color":"#121010","length":108,"curl":66,"density":104,"thickness":104,"mascara":96,"upperIntensity":100,"lower":88,"lowerStyle":"spikes","lowerLength":135,"eyePop":74}},
 "missvn_red":{...NATURAL_BASE,"label":"Hoa hậu · Đỏ gương","caption":"Mày sắc · mi cụm dày · mắt đỏ nâu sát mi dưới · son đỏ bóng kính","brow":["#3a2c27",66,"defined"],"lip":["#a3162a",90,"gloss"],"blush":["#e08a92",58,"draped"],"shadow":["#a45a58",60],"liner":90,"lashes":100,
  "lipCfg":{"layout":"glass","edge":"auto","inner":62,"gloss":92,"glossCoat":88,"glossRoughness":20,"sheer":18,"coverage":86,"softness":66,"texture":93},
  "browCfg":{"thickness":104,"density":70,"sharpness":76,"originalStrength":10},
  "blushCfg":{"size":114,"lift":12,"sheer":54,"coverage":50,"softness":94,"texture":97},
  "shadowCfg":{"style":"outer","color2":"#e6b9aa","accent":"#6e2f33","shimmer":30,"spread":110,"depth":-8},
  "linerCfg":{"style":"wing","color":"#120e0e","width":110,"length":118,"curve":10,"sharpness":86},
  "lashesCfg":{"style":"tplClusterBold","color":"#100c0c","length":112,"curl":68,"density":108,"thickness":110,"mascara":98,"upperIntensity":100,"lower":70,"lowerStyle":"clusters","eyePop":82},
  "finishCfg":{"style":"porcelain","variant":"pearl","intensity":64,"evenTone":74,"sculpt":62,"shine":64,"coat":72,"roughness":30,"micro":68,"coverage":54,"texture":94,"warmth":0,"smooth":16,"polish":14,"brightness":0},
  "contourCfg":{"layout":"natural","color":"#7a5a49","intensity":40,"spread":92},
  "highlightCfg":{"layout":"tzone","color":"#fff3ea","intensity":30,"spread":86}},
 "stage_glam":{...NATURAL_BASE,"finishCfg":{"style":"dewy","variant":"pearl","intensity":62,"evenTone":72,"sculpt":62,"shine":66,"coat":70,"roughness":34,"micro":70,"coverage":52,"texture":94,"warmth":0,"smooth":16,"polish":14,"brightness":0},"label":"Sân khấu · Nhũ hồng","caption":"Nhũ hồng vàng cả mí · kẻ đậm · mi volume · má hồng tán rộng · son cam đỏ","brow":["#4a3830",62,"defined"],"lip":["#cf5142",82,"satin"],"blush":["#e5838c",64,"draped"],"shadow":["#d48c8e",66],"liner":94,"lashes":100,
  "lipCfg":{"layout":"gradient","edge":"auto","inner":70,"gloss":56,"glossCoat":60,"glossRoughness":34,"sheer":24,"coverage":78,"softness":76,"texture":94},
  "browCfg":{"thickness":106,"density":66,"sharpness":70},
  "blushCfg":{"size":120,"lift":10,"sheer":50,"coverage":54,"softness":95,"texture":97},
  "shadowCfg":{"style":"shimmer","color2":"#f2d0a8","accent":"#8e4a52","shimmer":70,"spread":116,"depth":-8},
  "linerCfg":{"style":"bold","color":"#100c0c","width":118,"length":120,"curve":8,"sharpness":88},
  "lashesCfg":{"style":"tplVolume","color":"#100c0c","length":114,"curl":72,"density":112,"thickness":112,"mascara":98,"upperIntensity":100,"lower":72,"lowerStyle":"clusters","eyePop":84},
  "contourCfg":{"layout":"cheek","color":"#7a5a49","intensity":42,"spread":92},
  "highlightCfg":{"layout":"glow","color":"#fff0e0","intensity":34,"spread":90}},
 "editorial_cool":{...NATURAL_BASE,"finishCfg":{"style":"satin","variant":"clear","intensity":58,"evenTone":72,"sculpt":64,"shine":56,"coat":66,"roughness":40,"micro":66,"coverage":50,"texture":94,"warmth":0,"smooth":14,"polish":12,"brightness":0},"label":"Editorial · Lạnh lùng","caption":"Mắt nâu khói nhẹ · gò má bắt sáng · mi tơi dài · son hồng mận bóng","brow":["#2f2522",58,"slim"],"lip":["#b8475f",84,"gloss"],"blush":["#d98c94",50,"diagonal"],"shadow":["#8f6a5e",58],"liner":84,"lashes":100,
  "lipCfg":{"layout":"blur","edge":"hide","inner":64,"gloss":84,"glossCoat":80,"glossRoughness":24,"sheer":24,"coverage":78,"softness":80,"texture":94},
  "browCfg":{"thickness":96,"density":60,"sharpness":72},
  "blushCfg":{"size":112,"lift":16,"sheer":56,"coverage":48,"softness":95,"texture":97},
  "shadowCfg":{"style":"smokey","color2":"#d6b8aa","accent":"#4e3530","shimmer":16,"spread":108,"depth":-8},
  "linerCfg":{"style":"extended","color":"#120e0e","width":100,"length":118,"curve":8,"sharpness":84},
  "lashesCfg":{"style":"tplFox","color":"#120e0e","length":116,"curl":66,"density":106,"thickness":106,"mascara":96,"upperIntensity":100,"lower":60,"lowerStyle":"follow","eyePop":76},
  "contourCfg":{"layout":"cheek","color":"#76574a","intensity":44,"spread":90},
  "highlightCfg":{"layout":"cheek","color":"#fff3ea","intensity":40,"spread":88}}
});
// V4.48 Eye-focused looks: the eyes are the focus (aegyo-sal, crease, inner-corner light, lens, upper+lower
// false lashes) and the blush sits high and diffused right under the eyes or across the nose.
Object.assign(LOOKS,{
 "xt_puredesire":{...NATURAL_BASE,"label":"Mắt xinh · Thuần dục","caption":"Bọng mắt sáng · má hồng sát mắt · mi búp bê trên/dưới · môi hồng bóng căng","finishCfg":{"style":"dewy","variant":"pearl","intensity":62,"evenTone":74,"sculpt":52,"shine":66,"coat":70,"roughness":34,"micro":70,"coverage":50,"texture":95,"warmth":0,"smooth":18,"polish":14,"brightness":0},
  "brow":["#5a4034",52,"straight"],"lip":["#d65a72",84,"gloss"],"blush":["#f08aa0",74,"undereye"],"shadow":["#e0a0a6",58],"liner":66,"lashes":100,
  "lipCfg":{"layout":"blur","edge":"hide","inner":70,"gloss":90,"glossCoat":86,"glossRoughness":20,"sheer":26,"coverage":76,"softness":86,"texture":94},
  "browCfg":{"thickness":104,"density":58,"sharpness":58},
  "blushCfg":{"size":124,"lift":4,"sheer":48,"coverage":56,"softness":97,"texture":97},
  "shadowCfg":{"style":"lower","color2":"#f6d2cc","accent":"#c46d7c","shimmer":46,"spread":110,"depth":-6},
  "linerCfg":{"style":"puppy","color":"#2e1e20","width":92,"length":106,"curve":2,"sharpness":72},
  "lashesCfg":{"style":"tplDoll","color":"#141010","length":118,"curl":78,"density":110,"thickness":108,"mascara":96,"upperIntensity":100,"lower":86,"lowerStyle":"spikes","lowerLength":130,"eyePop":82},
  "highlightCfg":{"layout":"glow","color":"#fff0f2","intensity":30,"spread":90}},
 "xt_genki":{...NATURAL_BASE,"label":"Mắt xinh · Nguyên khí","caption":"Má cam hồng tròn · mắt nâu ấm có nhũ · mi wispy · son cam san hô","finishCfg":{"style":"satin","variant":"clear","intensity":58,"evenTone":72,"sculpt":55,"shine":54,"coat":64,"roughness":40,"micro":64,"coverage":50,"texture":95,"warmth":2,"smooth":16,"polish":14,"brightness":0},
  "brow":["#4e3a30",54,"natural"],"lip":["#e0604e",82,"satin"],"blush":["#f39a80",72,"apple"],"shadow":["#d79a7c",56],"liner":64,"lashes":100,
  "lipCfg":{"layout":"gradient","edge":"hide","inner":76,"gloss":56,"glossCoat":60,"glossRoughness":34,"sheer":28,"coverage":74,"softness":82,"texture":95},
  "browCfg":{"thickness":104,"density":60,"sharpness":58},
  "blushCfg":{"size":122,"lift":2,"sheer":48,"coverage":56,"softness":97,"texture":97},
  "shadowCfg":{"style":"shimmer","color2":"#f3d1b8","accent":"#a8604a","shimmer":52,"spread":110,"depth":-4},
  "linerCfg":{"style":"natural","color":"#261a16","width":100,"length":104,"curve":4,"sharpness":72},
  "lashesCfg":{"style":"tplWispy","color":"#141010","length":112,"curl":72,"density":108,"thickness":104,"mascara":95,"upperIntensity":100,"lower":72,"lowerStyle":"follow","eyePop":78}},
 "xt_peachblossom":{...NATURAL_BASE,"label":"Mắt xinh · Mắt hoa đào","caption":"Phấn hồng đào quanh mắt · đuôi mắt ửng · mi tơi dài · má hồng nối mắt","finishCfg":{"style":"dewy","variant":"pearl","intensity":60,"evenTone":72,"sculpt":52,"shine":62,"coat":68,"roughness":36,"micro":68,"coverage":50,"texture":95,"warmth":0,"smooth":16,"polish":14,"brightness":0},
  "brow":["#5a4034",52,"soft"],"lip":["#cf5c6c",82,"gloss"],"blush":["#ee8696",70,"draped"],"shadow":["#e38c98",66],"liner":70,"lashes":100,
  "lipCfg":{"layout":"soft","edge":"hide","inner":66,"gloss":80,"glossCoat":76,"glossRoughness":26,"sheer":28,"coverage":74,"softness":86,"texture":94},
  "browCfg":{"thickness":102,"density":58,"sharpness":58},
  "blushCfg":{"size":120,"lift":14,"sheer":48,"coverage":56,"softness":97,"texture":97},
  "shadowCfg":{"style":"outer","color2":"#f6cfd0","accent":"#c35e72","shimmer":38,"spread":118,"depth":-6},
  "linerCfg":{"style":"wing","color":"#2e1c1e","width":92,"length":112,"curve":6,"sharpness":76},
  "lashesCfg":{"style":"tplFox","color":"#141010","length":116,"curl":70,"density":108,"thickness":104,"mascara":95,"upperIntensity":100,"lower":74,"lowerStyle":"follow","eyePop":80}},
 "xt_sunkissed":{...NATURAL_BASE,"label":"Mắt xinh · Cháy nắng","caption":"Má hồng ngang sống mũi · tàn nhang nhẹ · mắt nâu đất · mi tách sợi · son tint","finishCfg":{"style":"satin","variant":"clear","intensity":56,"evenTone":70,"sculpt":55,"shine":50,"coat":62,"roughness":42,"micro":62,"coverage":48,"texture":95,"warmth":2,"smooth":14,"polish":12,"brightness":0},
  "brow":["#4a3830",56,"straight"],"lip":["#c8505a",80,"tint"],"blush":["#ec7e7e",74,"sun"],"shadow":["#b98270",54],"liner":62,"lashes":100,
  "lipCfg":{"layout":"gradient","edge":"hide","inner":80,"gloss":46,"glossCoat":50,"glossRoughness":38,"sheer":30,"coverage":72,"softness":86,"texture":95},
  "browCfg":{"thickness":104,"density":62,"sharpness":62},
  "blushCfg":{"size":122,"lift":0,"sheer":48,"coverage":56,"softness":97,"texture":97},
  "shadowCfg":{"style":"korean","color2":"#e6c2ae","accent":"#86523f","shimmer":26,"spread":108,"depth":-4},
  "linerCfg":{"style":"natural","color":"#221816","width":96,"length":104,"curve":2,"sharpness":72},
  "lashesCfg":{"style":"tplManga","color":"#141010","length":108,"curl":68,"density":104,"thickness":104,"mascara":95,"upperIntensity":100,"lower":80,"lowerStyle":"spikes","lowerLength":125,"eyePop":76}}
});
// V4.83 "trong veo" looks for students: clear dewy skin, pink under-eye blush, juicy gradient lips, light brows,
// soft lashes – a school-day version and a doll / photo-day version (pink lower lid, thin wing, spiky lashes, glitter).
Object.assign(LOOKS,{
 "tv_school":{...NATURAL_BASE,"aiKeep":["blush","blushColor","lip","lipColor"],"label":"Trong veo · Học sinh","caption":"Da trong căng · má hồng dưới mắt · môi tint bóng lòng môi · mày nâu nhạt · mi tơi nhẹ","skin":{"smooth":10,"brighten":6,"glow":10},"skintone":["naturallight",10,4,0,45],
  "finishCfg":{"style":"dewy","variant":"clear","intensity":54,"evenTone":72,"sculpt":46,"shine":60,"coat":62,"roughness":38,"micro":64,"coverage":46,"texture":96,"warmth":0,"smooth":14,"polish":12,"brightness":2},
  "brow":["#7a5e4c",44,"straight"],"lip":["#e46a7c",86,"tint"],"blush":["#f294a4",74,"undereye"],"shadow":["#e8a4ac",48],"liner":44,"lashes":92,
  "lipCfg":{"layout":"gradient","edge":"hide","inner":84,"gloss":64,"glossCoat":66,"glossRoughness":28,"sheer":34,"coverage":68,"softness":90,"texture":95},
  "browCfg":{"thickness":100,"density":52,"sharpness":58,"tail":35},"blushCfg":{"size":112,"lift":2,"sheer":54,"coverage":50,"softness":97,"texture":97},
  "shadowCfg":{"style":"wash","color2":"#f6d9d6","accent":"#c98290","shimmer":34,"spread":100,"depth":-6},
  "linerCfg":{"style":"natural","color":"#3a2a2a","width":84,"length":100,"curve":2,"sharpness":66},
  "lashesCfg":{"style":"tplNatural","color":"#1d1617","length":106,"curl":72,"density":104,"thickness":96,"mascara":88,"upperIntensity":100,"lower":40,"lowerStyle":"delicate","eyePop":66,"rimWidth":70,"lowerRim":50},
  "highlightCfg":{"layout":"glow","color":"#fff3f2","intensity":22,"spread":88}},
 "tv_doll":{...NATURAL_BASE,"aiKeep":["blush","blushColor","lip","lipColor","shadow","liner"],"label":"Trong veo · Búp bê hồng","caption":"Má say dưới mắt lan sống mũi · mí dưới hồng · kẻ đuôi mảnh · mi tơi mềm, mi dưới mảnh · môi bóng · nhũ lấp lánh","skin":{"smooth":12,"brighten":8,"glow":14},"skintone":["rosefair",14,5,-2,40],
  "finishCfg":{"style":"dewy","variant":"pearl","intensity":60,"evenTone":76,"sculpt":50,"shine":68,"coat":70,"roughness":34,"micro":70,"coverage":52,"texture":95,"warmth":0,"smooth":16,"polish":14,"brightness":3},
  "brow":["#8a6a58",44,"straight"],"lip":["#e2667e",86,"gloss"],"blush":["#f07a95",88,"undereye"],"shadow":["#ee9aa8",58],"liner":64,"lashes":100,
  "lipCfg":{"layout":"blur","edge":"hide","inner":70,"gloss":88,"glossCoat":84,"glossRoughness":22,"sheer":30,"coverage":72,"softness":88,"texture":94},
  "browCfg":{"thickness":98,"density":50,"sharpness":62,"tail":40},"blushCfg":{"size":124,"lift":4,"sheer":46,"coverage":58,"softness":97,"texture":97},
  "shadowCfg":{"style":"halo","color2":"#f8d6d8","accent":"#d06e86","shimmer":52,"spread":110,"depth":-8},
  "linerCfg":{"style":"wing","color":"#24181a","width":78,"length":106,"curve":6,"sharpness":80},
  "lashesCfg":{"style":"tplWispy","color":"#1c1412","length":112,"curl":70,"density":112,"thickness":92,"mascara":88,"upperIntensity":100,"lower":58,"lowerStyle":"delicate","lowerLength":104,"eyePop":72,"rimWidth":76,"lowerRim":55},
  "highlightCfg":{"layout":"glow","color":"#fff0f4","intensity":30,"spread":92}}
});
// V5.26 "Thợ make · Sáng trong" – the camera makeup of a pro artist (Douyin / Korean studio): a bright, rosy porcelain
// base with the photo's warm, dim light lifted; a clear pink flush in the middle of the cheek; light on the nose bridge and
// cheekbones and a white shimmer under the eyes; a fine winged liner with full doll lashes; soft straight brows; a glossy
// coral-red jelly lip laid on a lip base. (The AI makeup keeps its own, more natural skin reading.)
Object.assign(LOOKS,{
 "pro_bright":{...NATURAL_BASE,"aiKeep":["blush","blushColor","lip","lipColor","liner","brow"],"label":"Thợ make · Sáng trong","caption":"Nền sáng hồng như ra đèn · má hồng giữa gò · bắt sáng sống mũi, gò má · nhũ dưới mắt · kẻ đuôi, mi dày · môi thạch đỏ cam",
  "skin":{"smooth":16,"brighten":14,"glow":16},"skintone":["rosefair",44,10,-10,42],
  "foundationCfg":{"finish":"natural","intensity":30,"sheer":60,"coverage":52,"realism":92,"warmth":-4,"brightness":6,"saturation":50},
  "concealerCfg":{"layout":"undereye","intensity":52,"brightness":56,"softness":84},
  "contourCfg":{"layout":"natural","color":"#8a6a5a","intensity":22,"spread":90},
  "highlightCfg":{"layout":"sculpt","color":"#fff4f0","intensity":62,"spread":94},
  "autolightCfg":{"enabled":true,"intensity":60,"exposure":12,"shadows":66,"highlights":52,"balance":64},
  "finishCfg":{"style":"dewy","variant":"pearl","intensity":62,"evenTone":80,"sculpt":44,"shine":62,"coat":68,"roughness":36,"micro":66,"coverage":54,"texture":94,"warmth":-8,"smooth":22,"polish":18,"brightness":18},
  "brow":["#7a5e50",44,"straight"],"lip":["#ee4a5c",90,"gloss"],"blush":["#f28c9e",72,"korean"],"shadow":["#f0b4a8",44],"liner":70,"lashes":100,
  "lipCfg":{"layout":"gradient","edge":"hide","inner":74,"gloss":84,"glossCoat":80,"glossRoughness":24,"sheer":30,"coverage":74,"softness":84,"texture":94,"lipBase":"auto"},
  "browCfg":{"thickness":100,"density":52,"sharpness":58,"tail":30},"blushCfg":{"size":118,"lift":2,"sheer":44,"coverage":60,"softness":96,"texture":97},
  "shadowCfg":{"style":"wash","color2":"#fbe2d8","accent":"#c97a6e","shimmer":46,"spread":104,"depth":-8},
  "linerCfg":{"style":"wing","color":"#1c1416","width":84,"length":110,"curve":8,"sharpness":84},
  "lashesCfg":{"style":"tplDoll","color":"#141010","length":116,"curl":74,"density":116,"thickness":96,"mascara":94,"upperIntensity":100,"lower":52,"lowerStyle":"delicate","lowerLength":104,"eyePop":74,"rimWidth":70,"lowerRim":80,"lowerRimColor":"bright"}}
});
// V4.56 trend looks (2025–26). Each look names what defines it ("aiKeep"); the AI face fit adapts the rest.
Object.assign(LOOKS,{
 "tr_coldgirl":{...NATURAL_BASE,"aiKeep":["blush"],"label":"Trend · Cold girl","caption":"Má hồng vắt ngang mũi như gió lạnh · môi hồng bóng · mi tơi","finishCfg":{"style":"dewy","variant":"pearl","intensity":60,"evenTone":70,"sculpt":50,"shine":62,"coat":66,"roughness":36,"micro":66,"coverage":48,"texture":95,"warmth":-2,"smooth":16,"polish":14,"brightness":0},
  "brow":["#5a4236",50,"feather"],"lip":["#d26a80",80,"gloss"],"blush":["#ee7f92",76,"sun"],"shadow":["#cfa0a4",50],"liner":56,"lashes":96,
  "lipCfg":{"layout":"blur","edge":"hide","inner":66,"gloss":86,"glossCoat":80,"glossRoughness":24,"sheer":30,"coverage":72,"softness":86,"texture":94},
  "browCfg":{"thickness":104,"density":56,"sharpness":54},"blushCfg":{"size":124,"lift":2,"sheer":48,"coverage":56,"softness":97,"texture":97},
  "shadowCfg":{"style":"halo","color2":"#f3d3d0","accent":"#b26f7c","shimmer":40,"spread":110,"depth":-6},
  "linerCfg":{"style":"puppy","color":"#3a2a28","width":90,"length":104,"curve":2,"sharpness":64},
  "lashesCfg":{"style":"tplWispy","color":"#161112","length":110,"curl":70,"density":106,"thickness":104,"mascara":94,"upperIntensity":100,"lower":60,"lowerStyle":"delicate","eyePop":74}},
 "tr_latte":{...NATURAL_BASE,"aiKeep":[],"label":"Trend · Latte","caption":"Nâu cà phê sữa ấm · mắt khói nâu · môi nude nâu · má đất nung","finishCfg":{"style":"satin","variant":"sun","intensity":58,"evenTone":70,"sculpt":62,"shine":52,"coat":64,"roughness":40,"micro":64,"coverage":50,"texture":94,"warmth":4,"smooth":14,"polish":12,"brightness":0},
  "brow":["#3e2c24",60,"soft"],"lip":["#a8624e",82,"satin"],"blush":["#c97a62",62,"draped"],"shadow":["#9c6a4c",64],"liner":84,"lashes":100,
  "lipCfg":{"layout":"defined","edge":"auto","color2":"#7a3e30","inner":60,"gloss":40,"glossCoat":46,"glossRoughness":40,"sheer":24,"coverage":80,"softness":64,"texture":94},
  "browCfg":{"thickness":104,"density":66,"sharpness":66},"blushCfg":{"size":118,"lift":12,"sheer":52,"coverage":52,"softness":95,"texture":97},
  "shadowCfg":{"style":"smokey","color2":"#d8b39a","accent":"#4e3020","shimmer":26,"spread":112,"depth":-8},
  "linerCfg":{"style":"wing","color":"#2c1c16","width":104,"length":114,"curve":6,"sharpness":76},
  "lashesCfg":{"style":"tplFox","color":"#1a1210","length":110,"curl":66,"density":106,"thickness":106,"mascara":95,"upperIntensity":100,"lower":56,"lowerStyle":"follow","eyePop":76},
  "contourCfg":{"layout":"cheek","color":"#7a5643","intensity":46,"spread":92}},
 "tr_strawberry":{...NATURAL_BASE,"aiKeep":["blush"],"label":"Trend · Strawberry","caption":"Má dâu tròn ửng giữa má · môi tint đỏ dâu lòng môi · da căng","finishCfg":{"style":"dewy","variant":"clear","intensity":58,"evenTone":70,"sculpt":50,"shine":62,"coat":66,"roughness":36,"micro":66,"coverage":48,"texture":95,"warmth":0,"smooth":16,"polish":14,"brightness":0},
  "brow":["#56402f",50,"natural"],"lip":["#c8323e",84,"tint"],"blush":["#ec6f80",74,"apple"],"shadow":["#d79a98",48],"liner":56,"lashes":94,
  "lipCfg":{"layout":"gradient","edge":"hide","inner":82,"gloss":60,"glossCoat":62,"glossRoughness":30,"sheer":28,"coverage":74,"softness":88,"texture":95},
  "browCfg":{"thickness":102,"density":58,"sharpness":56},"blushCfg":{"size":120,"lift":0,"sheer":48,"coverage":56,"softness":97,"texture":97},
  "shadowCfg":{"style":"wash","color2":"#f2cfcb","accent":"#b0646c","shimmer":30,"spread":106,"depth":-4},
  "linerCfg":{"style":"natural","color":"#2a1c1c","width":96,"length":102,"curve":2,"sharpness":70},
  "lashesCfg":{"style":"tplNatural","color":"#161112","length":110,"curl":70,"density":108,"thickness":104,"mascara":94,"upperIntensity":100,"lower":62,"lowerStyle":"delicate","eyePop":74}},
 "tr_glazed":{...NATURAL_BASE,"aiKeep":[],"label":"Trend · Glazed skin","caption":"Da bóng như phủ đường · màu tối giản · môi nude bóng · mày chải dựng","finishCfg":{"style":"glass","variant":"pearl","intensity":72,"evenTone":74,"sculpt":56,"shine":88,"coat":86,"roughness":22,"micro":80,"coverage":50,"texture":94,"warmth":0,"smooth":18,"polish":16,"brightness":0},
  "regions":{"leftCheek":{"style":"glass","intensity":54,"shine":88,"roughness":22},"rightCheek":{"style":"glass","intensity":54,"shine":88,"roughness":22},"nose":{"style":"glass","intensity":48,"shine":84,"roughness":22},"forehead":{"style":"glass","intensity":36,"shine":70}},
  "brow":["#4e3a30",50,"feather"],"lip":["#c97d78",76,"gloss"],"blush":["#e9958e",50,"lifted"],"shadow":["#c8a090",40],"liner":46,"lashes":92,
  "lipCfg":{"layout":"glass","edge":"hide","inner":64,"gloss":94,"glossCoat":90,"glossRoughness":16,"sheer":34,"coverage":66,"softness":84,"texture":94},
  "browCfg":{"thickness":108,"density":56,"sharpness":50},"blushCfg":{"size":116,"lift":8,"sheer":56,"coverage":48,"softness":97,"texture":97},
  "shadowCfg":{"style":"wash","color2":"#efd6c8","accent":"#9a6c5c","shimmer":34,"spread":104,"depth":-4},
  "linerCfg":{"style":"natural","color":"#2a2020","width":92,"length":100,"curve":0,"sharpness":66},
  "lashesCfg":{"style":"tplNatural","color":"#161112","length":108,"curl":68,"density":104,"thickness":102,"mascara":92,"upperIntensity":100,"lower":50,"lowerStyle":"delicate","eyePop":70},
  "highlightCfg":{"layout":"glow","color":"#fff3ea","intensity":38,"spread":92}},
 "tr_siren":{...NATURAL_BASE,"aiKeep":["liner"],"label":"Trend · Siren eyes","caption":"Mắt kéo dài nhọn đuôi · kẻ khóe trong · mi cáo · môi nude lì · tạo khối","finishCfg":{"style":"satin","variant":"clear","intensity":58,"evenTone":72,"sculpt":66,"shine":46,"coat":62,"roughness":44,"micro":62,"coverage":52,"texture":94,"warmth":0,"smooth":14,"polish":12,"brightness":0},
  "brow":["#3a2c26",64,"defined"],"lip":["#b06e64",80,"matte"],"blush":["#d08a86",48,"diagonal"],"shadow":["#8e6a5c",62],"liner":96,"lashes":100,
  "lipCfg":{"layout":"velvet","edge":"auto","inner":56,"velvet":70,"gloss":10,"sheer":22,"coverage":82,"softness":66,"texture":93},
  "browCfg":{"thickness":100,"density":64,"sharpness":76},"blushCfg":{"size":110,"lift":18,"sheer":56,"coverage":48,"softness":95,"texture":97},
  "shadowCfg":{"style":"outer","color2":"#d8bcae","accent":"#3e2a24","shimmer":14,"spread":112,"depth":-8},
  "linerCfg":{"style":"extended","color":"#100c0c","width":104,"length":126,"curve":10,"sharpness":90},
  "lashesCfg":{"style":"tplFox","color":"#100c0c","length":116,"curl":64,"density":106,"thickness":106,"mascara":97,"upperIntensity":100,"lower":52,"lowerStyle":"follow","eyePop":80},
  "contourCfg":{"layout":"cheek","color":"#6f5244","intensity":48,"spread":90},"highlightCfg":{"layout":"cheek","color":"#fff3ea","intensity":34,"spread":86}},
 "tr_softglam":{...NATURAL_BASE,"aiKeep":[],"label":"Trend · Soft glam","caption":"Mắt nâu ấm nhũ sáng giữa mí · mi volume · môi hồng nude satin · khối và bắt sáng","finishCfg":{"style":"satin","variant":"pearl","intensity":60,"evenTone":72,"sculpt":64,"shine":58,"coat":66,"roughness":38,"micro":66,"coverage":52,"texture":94,"warmth":2,"smooth":16,"polish":14,"brightness":0},
  "brow":["#45342c",62,"soft"],"lip":["#bb6d6e",82,"satin"],"blush":["#df8a88",60,"draped"],"shadow":["#b07c62",66],"liner":86,"lashes":100,
  "lipCfg":{"layout":"soft","edge":"auto","inner":64,"gloss":52,"glossCoat":56,"glossRoughness":34,"sheer":24,"coverage":78,"softness":76,"texture":94},
  "browCfg":{"thickness":104,"density":64,"sharpness":68},"blushCfg":{"size":118,"lift":12,"sheer":52,"coverage":52,"softness":95,"texture":97},
  "shadowCfg":{"style":"halo","color2":"#f0d2b4","accent":"#6c4232","shimmer":58,"spread":114,"depth":-8},
  "linerCfg":{"style":"wing","color":"#1a1414","width":104,"length":114,"curve":6,"sharpness":80},
  "lashesCfg":{"style":"tplVolume","color":"#120e0e","length":112,"curl":70,"density":110,"thickness":108,"mascara":97,"upperIntensity":100,"lower":60,"lowerStyle":"clusters","eyePop":80},
  "contourCfg":{"layout":"natural","color":"#76574a","intensity":42,"spread":92},"highlightCfg":{"layout":"glow","color":"#fff0e0","intensity":34,"spread":90}}
});
// V4.45: one tap must show a clear change (clearly visible); the slider still goes down to 0 for a lighter look.
const LOOK_DEFAULT_STRENGTH=65;
const LOOK_BASE_TABS=['foundation','concealer','contour','highlight','primer','skintexture','autolight','skinlight'];
// V5.51 REAL MAKEUP, NOT A FILTER: makeup corrects COLOUR (redness, marks, uneven tone – the low frequencies) and never
// erases the skin's texture. The looks and the AI makeup do not blur the skin ("Làm mịn") nor shrink pores (both read as a
// beauty filter at 200%); primer / finish keep their full texture. The manual tools can still be used on purpose.
function keepSkinReal(s){
 if(!s)return s;if(s.skin)s.skin.smooth=0;if(s.skintexture){s.skintexture.pores=0;s.skintexture.texture=Math.max(Number(s.skintexture.texture)||0,92);}
 if(s.primer){s.primer.smooth=Math.min(Number(s.primer.smooth)||0,12);s.primer.blur=Math.min(Number(s.primer.blur)||0,10);s.primer.texture=Math.max(Number(s.primer.texture)||0,95);}
 if(s.foundation)s.foundation.texture=Math.max(Number(s.foundation.texture)||0,92);if(s.cushion)s.cushion.texture=Math.max(Number(s.cushion.texture)||0,92);if(s.powder)s.powder.texture=Math.max(Number(s.powder.texture)||0,92);
 return s;
}
function makeupLookSettings(id,strength=LOOK_DEFAULT_STRENGTH){
 const l=LOOKS[id],s=makeDefaults();if(!l)return s;const alpha=clamp(Number(strength)||0,0,100)/100;
 // V4.42: a light look is light in COLOUR (skin, lips, cheeks, shadow); the frame of the face (brows, lashes, liner)
 // stays readable – at 30% these get ~60% of the full look instead of a barely visible 30%.
 const feat=alpha>0?Math.min(1,.42+.58*alpha):0;
 // V4.43: blush is the first thing people miss in a light look – at 30% it gets ~half of the full look.
 const cheek=alpha>0?Math.min(1,.40+.60*alpha):0;
 for(const side of ['left','right']){
  Object.assign(s.brow[side],{color:l.brow[0],intensity:Math.round(l.brow[1]*feat),shape:l.brow[2]});
  Object.assign(s.blush[side],{color:l.blush[0],intensity:Math.round(l.blush[1]*cheek),style:l.blush[2]});
  // V4.73 eyeshadow is an eye feature: at a light look strength it keeps more of its depth (it vanished on small lids)
  Object.assign(s.shadow[side],{color:l.shadow[0],intensity:Math.round(l.shadow[1]*(alpha>0?Math.min(1,.25+.75*alpha)*1.12:0))});
  Object.assign(s.liner[side],{intensity:Math.round(l.liner*feat),style:'natural'});
  Object.assign(s.lashes[side],{intensity:Math.round(l.lashes*feat),style:'natural'});
 }
 Object.assign(s.lip,{layout:'full',color:l.lip[0],intensity:Math.round(l.lip[1]*alpha),finish:l.lip[2]});
 Object.assign(s.foundation,{intensity:Math.round(16*alpha),coverage:42});
 Object.assign(s.concealer,{intensity:Math.round(10*alpha)});
 Object.assign(s.contour,{intensity:Math.round(14*alpha),layout:'natural'});
 Object.assign(s.highlight,{intensity:Math.round(12*alpha),layout:'natural'});
 Object.assign(s.skin,{smooth:Math.round((l.skin?.smooth||0)*alpha),brighten:Math.round((l.skin?.brighten||0)*alpha),glow:Math.round((l.skin?.glow||0)*alpha)});
 Object.assign(s.skintone,{scope:'face',tone:l.skintone[0],color:SKIN_TONE_MAP[l.skintone[0]],intensity:Math.round(l.skintone[1]*alpha),brightness:Math.round(l.skintone[2]*alpha),warmth:Math.round(l.skintone[3]*alpha),saturation:Math.round((l.skintone[4]||0)*alpha)});
 if(l.reference){
  for(const side of ['left','right']){
   for(const tab of ['brow','blush','shadow','liner','lashes'])Object.assign(s[tab][side],l[tab+'Cfg']||{});
   // V4.43: a look with lower lashes keeps them visible (≥45); looks designed without lower lashes stay clean.
   if(Number(s.lashes[side].lower)>0)s.lashes[side].lower=Math.max(45,Number(s.lashes[side].lower));
   Object.assign(s.blush[side],{sheer:62,coverage:40,softness:85,texture:94},l.blushCfg||{});
  }
  Object.assign(s.lip,l.lipCfg||{});
  Object.assign(s.foundation,{intensity:Math.round(9*alpha),sheer:85,coverage:22,realism:95});
  s.concealer.intensity=Math.round(6*alpha);s.contour.intensity=Math.round((id==='nude_satin'||id==='bronze_luxe'?25:10)*alpha);s.highlight.intensity=0;
  Object.assign(s.finish,l.finishCfg,{repair:76,intensity:Math.round(l.finishCfg.intensity*alpha)});
  for(const [region,cfg]of Object.entries(l.regions||{}))Object.assign(s.finish.regions[region],skinFinishConfig(cfg.style),cfg,{enabled:true,intensity:Math.round(cfg.intensity*alpha)});
 }
 // V4.22: a look may fully configure base / skin layers (nền, che khuyết điểm, tạo khối, kết cấu da…).
 for(const tab of LOOK_BASE_TABS)if(l[tab+'Cfg'])Object.assign(s[tab],l[tab+'Cfg'],{intensity:Math.round((l[tab+'Cfg'].intensity||0)*alpha)});
 upgradeLookEyes(id,s,feat);
 harmonizeLookEyes(id,s,feat);
 // V5.01 clear eyes in every look: the accent is a deeper shade of the lid colour, never a muddy brown-black
 for(const side of ['left','right']){const S=s.shadow[side];if(S&&S.color&&S.accent)S.accent=mixHex(S.accent,clearShadowAccent(S.color),.7);}
 // V4.93 a look's lower lashes must read on every photo (fine hairs vanished on soft photos): a little thicker and longer
 for(const side of ['left','right']){const L=s.lashes[side];if(Number(L.lower)>0){L.lower=Math.max(Number(L.lower),50);L.lowerThickness=Math.max(Number(L.lowerThickness)||90,112);L.lowerLength=Math.max(Number(L.lowerLength)||100,104);}}
 return keepSkinReal(s);
}
// V4.46: the 18 earlier looks get a fitted false-lash set (upper AND lower) and crisper eyes/brows,
// chosen to match each look's character. Colour, skin and lips keep their original design.
const LOOK_EYE_UPGRADE={
 porcelain_red:{lashes:96,liner:68,lash:{style:'tplCluster',length:108,curl:70,lower:52,lowerStyle:'follow',eyePop:76},lineSharp:84,browSharp:66},
 pink_crystal:{lashes:94,liner:56,lash:{style:'tplWispy',length:108,curl:72,lower:50,lowerStyle:'delicate',eyePop:74},lineSharp:78,browSharp:60},
 rose_dew:{lashes:92,liner:54,lash:{style:'tplDoll',length:106,curl:70,lower:50,lowerStyle:'follow',eyePop:72},lineSharp:76,browSharp:58},
 nude_satin:{lashes:96,liner:70,lash:{style:'tplFox',length:110,curl:66,lower:48,lowerStyle:'follow',eyePop:76},lineSharp:86,browSharp:70},
 rose_soft:{lashes:90,liner:50,lash:{style:'tplNatural',length:110,curl:66,lower:50,lowerStyle:'delicate',eyePop:70},lineSharp:74,browSharp:58},
 stage_pearl:{lashes:100,liner:80,lash:{style:'tplVolume',length:114,curl:74,lower:62,lowerStyle:'clusters',eyePop:82},lineSharp:88,browSharp:70},
 rose_film:{lashes:90,liner:48,lash:{style:'tplNatural',length:106,curl:64,lower:46,lowerStyle:'delicate',eyePop:70},lineSharp:74,browSharp:58},
 rose_jelly:{lashes:90,liner:46,lash:{style:'tplDoll',length:104,curl:70,lower:50,lowerStyle:'spikes',eyePop:70},lineSharp:72,browSharp:56},
 rose_boudoir:{lashes:98,liner:62,lash:{style:'tplDoll',length:108,curl:76,lower:70,lowerStyle:'spikes',eyePop:80},lineSharp:80,browSharp:60},
 bronze_luxe:{lashes:98,liner:80,lash:{style:'tplFox',length:110,curl:68,lower:55,lowerStyle:'follow',eyePop:80},lineSharp:88,browSharp:72},
 soft_natural:{lashes:94,liner:54,lash:{length:106,lower:50,eyePop:72},lineSharp:74,browSharp:60},
 aodai_coral:{lashes:96,liner:84,lash:{length:106,lower:48,eyePop:76},lineSharp:86,browSharp:72},
 red_glass:{lashes:96,liner:76,lash:{length:106,lower:54,eyePop:76},lineSharp:84,browSharp:66},
 // basic looks: had mascara only – now a fitted false-lash set and a defined liner
 fresh:{lashes:90,liner:50,lash:{style:'tplNatural',length:106,curl:66,lower:48,lowerStyle:'delicate',eyePop:70},line:{style:'natural'},lineSharp:74,browSharp:60},
 peach:{lashes:94,liner:54,lash:{style:'tplDoll',length:108,curl:72,lower:56,lowerStyle:'spikes',eyePop:74},line:{style:'puppy'},lineSharp:76,browSharp:58},
 tea:{lashes:92,liner:58,lash:{style:'tplWispy',length:106,curl:68,lower:48,lowerStyle:'follow',eyePop:72},line:{style:'wing'},lineSharp:80,browSharp:64},
 sun:{lashes:94,liner:62,lash:{style:'tplFox',length:108,curl:66,lower:50,lowerStyle:'follow',eyePop:74},line:{style:'wing'},lineSharp:82,browSharp:64},
 velvet:{lashes:98,liner:78,lash:{style:'tplClusterBold',length:110,curl:70,lower:58,lowerStyle:'clusters',eyePop:80},line:{style:'cat'},lineSharp:88,browSharp:72}
};
// V4.67 lashes and liner in harmony with each look: a soft, natural look gets a lighter brown-black lash set and
// a liner that matches its eyeshadow; a glam / stage look gets full black lashes. "Energy" is read from the look's
// own liner, eyeshadow and lip strength, so every look (old and new) is placed automatically.
function lookEyeEnergy(l){return clamp(((l.liner||0)/100*.55+((l.shadow?.[1]||0)/70)*.30+((l.lip?.[1]||0)/100)*.15-.30)/.60,0,1);}
function mixHex(a,b,t){const A=colorRGB(a),B=colorRGB(b);return '#'+A.map((v,i)=>Math.round(clamp(v+(B[i]-v)*t,0,255)).toString(16).padStart(2,'0')).join('');}
function harmonizeEyeSet(L,N,e,shadowColor,keepLinerColor){
 // e: 0 = barely-there, 1 = full glam
 Object.assign(L,{mascara:Math.round(74+24*e),density:Math.round(92+16*e),thickness:Math.round(88+16*e),length:Math.round((Number(L.length)||100)*(.95+.10*e)),lower:Math.round((Number(L.lower)||0)*(.86+.22*e))});
 L.intensity=Math.round((Number(L.intensity)||0)*(.84+.16*e));
 const base=keepLinerColor&&N?.color?N.color:(shadowColor?mixHex(shadowColor,'#1a1210',.62):'#2a1d18');
 L.color=mixHex(base,'#0c0a0a',.42+.45*e);
 if(N&&!keepLinerColor)N.color=mixHex(base,'#100c0c',.25+.55*e);
}
// a deeper shade of the same colour (rosy / warm), at least ~60% of its brightness – depth without greying the eye
function clearShadowAccent(color){const c=colorRGB(color),sat=c.map(v=>v+(v-(c[0]+c[1]+c[2])/3)*.25),warm=[1,.94,.80];return '#'+sat.map((v,i)=>Math.round(clamp(v*.70*warm[i],0,255)).toString(16).padStart(2,'0')).join('');}
// V5.02 lower lash line colour: by default it follows the eyeshadow (a deeper shade of the lid colour) – the upper rim
// stays lash-black. It can be set to lash-black, soft brown, or a trend colour, or to a light shimmer line.
const LOWER_RIM_TONES={brown:'#7a4c3e',ashbrown:'#8a7262',grey:'#7d7676',rose:'#b8636e',mauve:'#a8648a',coral:'#d8705c',peach:'#e09078'};
// V5.12 the upper lash-line rim has its own colour (it no longer has to be as black as the mascara)
const UPPER_RIM_COLORS={black:'#161211',soft:'#302a29',brown:'#4e372d',ashbrown:'#76604f',grey:'#57514f'};
function upperRimColor(s){return UPPER_RIM_COLORS[s.upperRimColor]||mixHex(s.color||'#291f1e','#6b5853',.40);}
function lowerRimTone(face,side,s){const k=s.lowerRimColor||'shadow';
 if(k==='ink')return {color:s.color||'#1c1412',mode:'ink'};if(k==='bright')return {color:'#fff0d8',mode:'illuminate'};
 if(LOWER_RIM_TONES[k])return {color:LOWER_RIM_TONES[k],mode:'shadow',boost:1.35};
 const S=face.settings.shadow,L=S?.[side];if(S&&S.enabled!==false&&L&&L.enabled!==false&&Number(L.intensity)>0&&L.color)return {color:clearShadowAccent(L.color),mode:'shadow'};
 return {color:'#8a5a4c',mode:'shadow'};}
function harmonizeLookEyes(id,s,feat){
 const l=LOOKS[id];if(!l||!(feat>0))return;const e=lookEyeEnergy(l),keep=!!l.linerCfg?.color,shadowColor=l.shadowCfg?.accent||l.shadow?.[0];
 for(const side of ['left','right']){const L=s.lashes[side],N=s.liner[side];if(!(Number(L.intensity)>0))continue;harmonizeEyeSet(L,N,e,shadowColor,keep);}
}
function upgradeLookEyes(id,s,feat){
 const u=LOOK_EYE_UPGRADE[id];if(!u||!(feat>0))return;
 for(const side of ['left','right']){
  const L=s.lashes[side],N=s.liner[side],B=s.brow[side];
  Object.assign(L,{color:L.color&&L.color!=='#291f1e'?L.color:'#141010',density:Math.max(Number(L.density)||100,104),thickness:Math.max(Number(L.thickness)||100,104),mascara:Math.max(Number(L.mascara)||70,94),upperIntensity:100},u.lash||{});
  L.intensity=Math.round(u.lashes*feat);
  if(u.line)Object.assign(N,u.line);
  N.intensity=Math.max(Number(N.intensity)||0,Math.round(u.liner*feat));N.sharpness=Math.max(Number(N.sharpness)||0,u.lineSharp);
  B.sharpness=Math.max(Number(B.sharpness)||0,u.browSharp);B.density=Math.max(Number(B.density)||0,60);
 }
}
function withLayerDefaults(settings){
 settings.beautymarks??={enabled:true,style:'freckles',color:'#80523d',intensity:0,size:.65,opacity:65,softness:45,spread:7,density:7,marks:[]};
 const assignMissing=(target,defaults)=>{if(!target||typeof target!=='object')return;for(const [key,value]of Object.entries(defaults))if(target[key]===undefined)target[key]=value;};
 for(const tab of ['skinlight','gloss','highlight'])assignMissing(settings[tab],{color:'#ffffff',colorAmount:0});
 assignMissing(settings.autolight,{neckBalance:60});
 for(const sd of ["left","right"])assignMissing(settings.brow?.[sd],{replace:85,realHair:80,nativeTint:0});
 for(const sd of ["left","right"])assignMissing(settings.lashes?.[sd],{lowerRimColor:"shadow",upperRimColor:"auto",realLash:85});
 for(const sd of ['left','right'])assignMissing(settings.eyelid?.[sd],{aegyo:0,aegyoStyle:'korean',aegyoSize:100});
 assignMissing(settings.concealer,{evenTone:55,blemishSmooth:0,markFade:0});assignMissing(settings.autolight,{warmFix:false,vignetteFix:false});assignMissing(settings.age,{keepForm:80});for(const sd of ['left','right'])if(settings.shadow?.[sd])assignMissing(settings.shadow[sd],{lowerGlitter:false});/* V5.60 off-by-default switches (an unset switch showed as on) */for(const sd of ['left','right'])if(settings.eyelid?.[sd])assignMissing(settings.eyelid[sd],{aegyoOn:true,aegyoTone:'auto',aegyoFold:50});assignMissing(settings.lip,{linerOn:false,lipBase:'auto',lipLight:0,linerTone:'auto',linerWidth:100,overline:0,balance:0,sideL:0,sideR:0,shapeOnly:false});
 assignMissing(settings.finish,{blend:typeof BLEND_PREF==='number'?BLEND_PREF:60});
 for(const [tab,raw]of Object.entries(settings)){
  const conf=TABS[tab];if(!conf||!raw)continue;
  if(conf.sides&&raw.enabled===undefined)raw.enabled=true;
  for(const s of conf.sides?[raw.left,raw.right]:[raw])assignMissing(s,{enabled:true,sheer:40,coverage:65,softness:65,texture:85});
 }
 for(const side of ['left','right']){
  assignMissing(settings.brow[side],{sharpness:65,density:60,originalStrength:0});
  assignMissing(settings.blush[side],{direction:0,horizontal:0});
  assignMissing(settings.shadow[side],{color2:'#d1a894',accent:'#67423b',shimmer:20,depth:0});
  assignMissing(settings.liner[side],{length:100,curve:0,sharpness:70});
  assignMissing(settings.lashes[side],{length:100,density:100,curl:55,thickness:100,upperIntensity:100,lower:50,lowerLength:100,lowerDensity:90,lowerCurl:55,lowerThickness:90,mascara:70,lowerStyle:'follow',eyePop:55});
 }
 assignMissing(settings.lip,{edge:'auto',color2:'#8f2b43',inner:55,velvet:60,glossCoat:65,glossRoughness:30});
 return settings;
}
function makeDefaults(){return withLayerDefaults({
 autolight:{enabled:true,intensity:0,exposure:0,shadows:50,highlights:50,balance:50,neck:false,neckBalance:60},
 brow:{left:deepCopy(DEFAULT_SIDE),right:deepCopy(DEFAULT_SIDE)},
 lip:{layout:'full',color:'#f48a88',finish:'satin',intensity:0,gloss:28},
 blush:{left:{color:'#df8793',style:'lifted',intensity:0,size:100,lift:0},right:{color:'#df8793',style:'lifted',intensity:0,size:100,lift:0}},
 shadow:{left:{style:'wash',color:'#ab796b',intensity:0,spread:100},right:{style:'wash',color:'#ab796b',intensity:0,spread:100}},
 liner:{left:{color:'#302522',style:'natural',intensity:0,width:100},right:{color:'#302522',style:'natural',intensity:0,width:100}},
 lashes:{left:{color:'#291f1e',style:'natural',intensity:0},right:{color:'#291f1e',style:'natural',intensity:0}},
 primer:{enabled:true,intensity:0,tone:'clear',smooth:35,blur:30,texture:90,brightness:0},
 colorcorrect:{enabled:true,intensity:0,undereye:'peach',nose:'green',cheek:'off',chin:'off',lid:'off',face:'off',spots:true},
 cushion:{enabled:true,intensity:0,color:'#dfbaa3',sheer:72,coverage:38,texture:90,shine:28,brightness:0,warmth:0,saturation:50},
 powder:{enabled:true,intensity:0,finish:'translucent',color:'#d9bda7',coverage:35,matte:65,softness:30,texture:90},
 gloss:{enabled:true,intensity:0,shine:45,softness:65,warmth:0,region:'highpoints',texture:95,glossy:0,bloom:0,glossySkin:100,glossyGlitter:100,glossyEyes:100,glossyLips:'jelly',glossyHalo:100},
 foundation:{finish:'natural',color:'#dfbaa3',intensity:0,sheer:68,coverage:42,realism:86,warmth:0,brightness:0,saturation:50},
 finish:skinFinishDefaults(),
 skinlight:{enabled:true,intensity:0,shine:45,warmth:0,scope:'face',region:'cheeks',edits:[]},
 skintexture:{enabled:true,intensity:0,blemishes:40,darkCircles:30,uneven:25,pores:20,texture:85,preserveMoles:true,preserveFreckles:true,scope:'face',edits:[]},
 concealer:{layout:'undereye',intensity:0,brightness:40,softness:75,spot:85,edits:[]},
 contour:{layout:'natural',color:'#9a6e58',intensity:0,spread:88},
 highlight:{layout:'natural',color:'#f8dfc2',intensity:0,spread:85},
 skin:{smooth:0,brighten:0,glow:0},
 age:{enabled:true,smileLines:0,wrinkles:0,texture:85},
 skintone:{scope:'face',tone:'naturallight',color:SKIN_TONE_MAP.naturallight,intensity:0,brightness:0,warmth:0,saturation:30},
 eyelid:{left:{style:'parallel',intensity:0,height:50,depth:50,aegyo:0,aegyoStyle:'korean',aegyoSize:100},right:{style:'parallel',intensity:0,height:50,depth:50,aegyo:0,aegyoStyle:'korean',aegyoSize:100}},
 eyesize:{left:{size:0,shape:0},right:{size:0,shape:0}},
 lens:{left:{style:'brownNatural',color:'#6e4a33',intensity:0,size:22,ring:45,pattern:55,shine:30},right:{style:'brownNatural',color:'#6e4a33',intensity:0,size:22,ring:45,pattern:55,shine:30}}});}
function hydrateSettings(saved){
 const next=makeDefaults();if(!saved)return next;
 for(const tab of Object.keys(TABS)){
  if(TABS[tab].sides){for(const side of ['left','right'])Object.assign(next[tab][side],deepCopy(saved[tab]?.[side]||{}));next[tab].enabled=saved[tab]?.enabled!==false;}
  else {Object.assign(next[tab],deepCopy(saved[tab]||{}));if(tab==='finish')for(const id of Object.keys(UI_FINISH_REGIONS).filter(id=>id!=='face'))next.finish.regions[id]={...skinFinishDefaults().regions[id],...deepCopy(saved.finish?.regions?.[id]||{})};}
 }
 return next;
}
function ensureSettings(face){if(!face.settings||Object.keys(TABS).some(tab=>!face.settings[tab]))face.settings=hydrateSettings(face.settings);face.layerOrder=normalizeLayerOrder(face.layerOrder);if(!Array.isArray(face.layerList)){const defaults=makeDefaults();face.layerList=face.layerOrder.filter(tab=>JSON.stringify(face.settings[tab])!==JSON.stringify(defaults[tab]));}else face.layerList=[...new Set(face.layerList.filter(tab=>Object.hasOwn(TABS,tab)))];return face.settings;}
const state={img:null,url:null,file:null,width:0,height:0,previewW:0,previewH:0,faces:[],nextFaceId:1,selectedId:null,aiEnabled:true,tab:'finish',side:'both',lashPart:'upper',lashQuick:'shape',zoom:1,showGuides:false,manual:false,compare:false,busy:false,loading:false,undo:[],redo:[],renderPending:false,skinSeg:null,skinSegMessage:'Chưa có phân vùng da.',showSkinMask:false,skinBrush:false,skinBrushMode:'outline',regionSoft:true,skinBrushSize:8,finishRegion:'face',beautyMarkBrush:false,beautyMarkMode:'add',surfaceBrush:false,surfaceBrushMode:'add',surfaceBrushSize:8};
const photo=$('photoCanvas'),guide=$('guideCanvas'),stage=$('stageOuter'),holder=$('canvasHolder');
const pctx=photo.getContext('2d',{willReadFrequently:true}),gctx=guide.getContext('2d');
let detector=null,modelPromise=null,skinSegmenter=null,skinSegPromise=null,dragging=null,comparePointer=null,imageLoadGeneration=0;
function setStatus(msg,isError=false){$('statusText').textContent=msg;$('statusText').title=msg;$('statusText').style.color=isError?'#e6a29c':'';showStatusToast(isError);}
// V5.78 the status reads as a short notice floating over the photo (as in Ray Photo); it hides by itself
let statusToastTimer=0;function showStatusToast(isError){const f=document.querySelector('.stage-footer');if(!f)return;f.classList.add('toast-on');f.classList.toggle('toast-error',!!isError);clearTimeout(statusToastTimer);statusToastTimer=setTimeout(()=>f.classList.remove('toast-on'),isError?6000:2200);}
function hideRecognitionOverlays(){
 state.showGuides=false;state.showSkinMask=false;state.manual=false;state.skinBrush=false;state.surfaceBrush=false;dragging=null;
 $('showGuides').checked=false;$('manualMode').checked=false;$('btnClearGuides').textContent='Hiện đường viền';
 gctx.clearRect(0,0,guide.width,guide.height);
}
// V4.41 iOS Safari: tổng bộ nhớ canvas bị giới hạn (~384MB). Canvas tạm của mỗi lần vẽ được thu hồi ngay (0×0) để Safari không trả canvas trống.
const RENDER_TEMP={depth:0,list:[]},KEEP_CANVAS=new WeakSet();
function newCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;if(RENDER_TEMP.depth)RENDER_TEMP.list.push(c);return c;}
function keepCanvas(c){if(c&&typeof c==='object')KEEP_CANVAS.add(c);return c;}
function releaseRenderCanvases(){const list=RENDER_TEMP.list;RENDER_TEMP.list=[];for(const c of list)if(!KEEP_CANVAS.has(c)){c.width=0;c.height=0;}}
function pxy(landmark,W,H){return {x:landmark.x*W,y:landmark.y*H};}
function points(face,ids,W,H){return ids.map(id=>pxy(face.landmarks[id],W,H));}
function faceBounds(landmarks){const ps=OVAL.map(i=>landmarks[i]);return {l:Math.min(...ps.map(p=>p.x)),r:Math.max(...ps.map(p=>p.x)),t:Math.min(...ps.map(p=>p.y)),b:Math.max(...ps.map(p=>p.y))};}


/* =============================================================
   V4.5 — FACE ROI  ≠  FACE REGION  ≠  SKIN MASK
   • Face ROI    : khung bao khuôn mặt (gồm cả trán). CHỈ dùng để chọn người, zoom/focus,
                   hit-test và vùng cho phép đặt bút. Không bao giờ dùng để cắt makeup.
   • Face Region : đa giác viền mặt dựng theo HÌNH HỌC khuôn mặt, trong khung tọa độ xoay theo
                   trục mặt (mắt → miệng). Phần trên chân mày được ước lượng lại tới đường chân tóc.
                   Từng điểm có thể kéo tay (regionEdits).
   • Skin Mask   : Region − tóc/kính + nét thêm − nét xóa − mắt/môi/mày
                   (một hàm duy nhất: paintSkinMaskInto; mọi lớp nền/da/nhuộm da/che khuyết điểm/
                   tạo khối/bắt sáng đều dùng chung).
   ============================================================= */
const DEFAULT_FOREHEAD=100; // 100% = tới đường chân tóc ước lượng; <100 thu lại (mái dày); >100 nới thêm (trán cao)
const DEFAULT_TEMPLES=120; // Nới mask thái dương tự động ngay lần nhận diện đầu; 100% = viền mesh gốc.
const newGeometry=()=>({forehead:DEFAULT_FOREHEAD,temples:DEFAULT_TEMPLES,aiAssist:true});
function geometryOf(face){return face.geometry||(face.geometry=newGeometry());}
function hasRegionEdits(face){return !!face.regionEdits&&Object.keys(face.regionEdits).length>0;}

/* Khung tọa độ gắn với khuôn mặt: s = dọc theo trục mặt (dương = hướng lên trán),
   t = ngang. Nhờ vậy mặt nghiêng/xoay vẫn bù trán đúng hướng, không dịch box cố định theo pixel. */
function faceFrame(face,W,H){
 // Anatomy stays independent of hand-edited makeup landmarks.
 const lm=face.raw||face.landmarks,left=pair(pxy(lm[33],W,H),pxy(lm[133],W,H)),right=pair(pxy(lm[263],W,H),pxy(lm[362],W,H));
 const eyeMid=pair(left,right),mouthMid=pair(pxy(lm[61],W,H),pxy(lm[291],W,H));
 const eyeDist=length(left,right)||1;let rx=(right.x-left.x)/eyeDist,ry=(right.y-left.y)/eyeDist,ux=ry,uy=-rx;
 if((eyeMid.x-mouthMid.x)*ux+(eyeMid.y-mouthMid.y)*uy<0){ux=-ux;uy=-uy;}
 const em=Math.max(eyeDist*.40,(eyeMid.x-mouthMid.x)*ux+(eyeMid.y-mouthMid.y)*uy);
 return {o:eyeMid,ux,uy,rx,ry,em,eyeDist};
}
function toF(F,p){const dx=p.x-F.o.x,dy=p.y-F.o.y;return {s:dx*F.ux+dy*F.uy,t:dx*F.rx+dy*F.ry};}
function fromF(F,s,t){return {x:F.o.x+F.ux*s+F.rx*t,y:F.o.y+F.uy*s+F.ry*t};}

/* Viền mặt tự động (chưa có chỉnh tay): dùng mesh gốc và trục hai mắt.
 * Thanh trán co/giãn khoảng chân mày → chân tóc ước lượng; thái dương
 * đổi độ rộng độc lập. Mọi phép tính trong pixel-space để không méo theo tỉ lệ ảnh. */
// V5.29 THE OUTLINE FOLLOWS THE VISIBLE FACE: the mesh oval often stops short of the visible cheek near the ear and of
// the jaw/chin on a lowered or turned head. Once the AI face-skin mask is ready, each cheek / jaw / chin point of the
// outline is pushed outward to where the face skin really ends (never into the neck, which is body skin, and never
// on the forehead, which follows the hairline estimate). Offsets are in face units, so they fit any canvas size.
const ovalSnapCache=new WeakMap();
function ovalSnap(face){
 const seg=state.skinSeg;if(!seg?.face||!face||geometryOf(face).aiAssist===false)return null;
 let per=ovalSnapCache.get(seg);if(!per){per=new WeakMap();ovalSnapCache.set(seg,per);}
 const lm=face.raw||face.landmarks,key=[10,152,234,454,33,263].map(i=>lm[i]?(lm[i].x*1e4|0)+','+(lm[i].y*1e4|0):'').join(';'),hit=per.get(face);if(hit&&hit.key===key)return hit.d;
 let d=null;
 try{
  if(!seg.__faceData){const w=seg.face.width,h=seg.face.height,cx=document.createElement('canvas');cx.width=w;cx.height=h;const g=cx.getContext('2d',{willReadFrequently:true});g.drawImage(seg.face,0,0);seg.__faceData={w,h,a:g.getImageData(0,0,w,h).data};}
  const FD=seg.__faceData,Ws=FD.w,Hs=FD.h,F=faceFrame(face,Ws,Hs),em=F.em,oval=OVAL.map(i=>toF(F,pxy(lm[i],Ws,Hs)));
  const browIds=[...BROWS.left.top,...BROWS.right.top],browS=browIds.reduce((v,i)=>v+toF(F,pxy(lm[i],Ws,Hs)).s,0)/browIds.length;
  const c=oval.reduce((a,q)=>({s:a.s+q.s/oval.length,t:a.t+q.t/oval.length}),{s:0,t:0});
  const skin=(s0,t0)=>{const p=fromF(F,s0,t0),x=Math.round(p.x),y=Math.round(p.y);if(x<0||y<0||x>=Ws||y>=Hs)return false;return FD.a[(y*Ws+x)*4+3]>110;};
  const step=em*.012,maxK=Math.ceil(em*.34/step),raw=new Float32Array(oval.length);
  for(let i=0;i<oval.length;i++){const q=oval[i];if(q.s>browS-em*.10)continue;let ds=q.s-c.s,dt=q.t-c.t;const L=Math.hypot(ds,dt)||1;ds/=L;dt/=L;
   if(!skin(q.s-ds*step,q.t-dt*step)&&!skin(q.s,q.t))continue;
   let last=0,gap=0;for(let k=1;k<=maxK;k++){if(skin(q.s+ds*k*step,q.t+dt*k*step)){last=k;gap=0;}else if(++gap>1)break;}
   raw[i]=last*step/em;}
  const n=oval.length,med=new Float32Array(n);for(let i=0;i<n;i++){const a=[raw[(i+n-1)%n],raw[i],raw[(i+1)%n]].sort((x,y)=>x-y);med[i]=a[1];}
  d=new Float32Array(n);for(let i=0;i<n;i++)d[i]=clamp(med[(i+n-1)%n]*.25+med[i]*.5+med[(i+1)%n]*.25,0,.32);
  if(!d.some(v=>v>.005))d=null;else d.center=c;
 }catch(e){console.warn('outline snap',e);d=null;}
 per.set(face,{key,d});return d;
}
function faceRegionAuto(face,W,H){
 const lm=face.raw||face.landmarks,F=faceFrame(face,W,H),em=F.em;
 const oval=OVAL.map(i=>toF(F,pxy(lm[i],W,H)));
 const browIds=[...BROWS.left.top,...BROWS.right.top];
 const browS=browIds.reduce((v,i)=>v+toF(F,pxy(lm[i],W,H)).s,0)/browIds.length;
 const meshTop=Math.max(...oval.map(q=>q.s));
 const tc=(Math.min(...oval.map(q=>q.t))+Math.max(...oval.map(q=>q.t)))/2;
 const range=Math.max(em*.08,meshTop-browS);
 // The mesh's top is below the hairline on many portraits. Estimate the full
 // brow-to-hairline distance from both its upper arc and eye-to-mouth scale.
 // Scale the complete brow-to-hairline distance so every slider step works.
 const hairHeight=Math.max(range*1.38,em*.94)+em*.035;
 const hairS=browS+hairHeight;
 const k=clamp((Number(geometryOf(face).forehead)||0)/100,0,1.6);
 const topS=browS+Math.max(em*.08,hairHeight*k),kv=(topS-browS)/range;
 const templeGain=(clamp(Number(geometryOf(face).temples??DEFAULT_TEMPLES),60,160)-100)/100;
 const snap=ovalSnap(face),cs=oval.reduce((a,q)=>a+q.s,0)/oval.length,ct=oval.reduce((a,q)=>a+q.t,0)/oval.length;
 const pts=oval.map(q=>{
  let s=q.s,t=q.t;
  const v=clamp((s+em*.28)/(range+browS+em*.28),0,1);
  t=tc+(t-tc)*(1+templeGain*Math.sin(Math.PI*v));
  if(s>browS){
   s=browS+(s-browS)*kv;
  }
  return {s,t};
 }).map((q,i)=>{
  const d=snap?.[i];if(d>0){const o=oval[i];let ds=o.s-cs,dt=o.t-ct;const L=Math.hypot(ds,dt)||1;q={s:q.s+ds/L*d*em,t:q.t+dt/L*d*em};}
  return fromF(F,q.s,q.t);
 });
 return {pts,F,em,browS,meshTop,tc,hairS,topS};
}
function faceRegionPoints(face,W,H){
 const R=faceRegionAuto(face,W,H),ed=face.regionEdits;
 if(!ed)return R.pts;
 return R.pts.map((p,i)=>{const e=ed[i];return e?{x:p.x+e.x*W,y:p.y+e.y*H}:p;});
}
// Catmull-Rom khép kín: viền mượt, kéo một điểm sẽ ra một đường cong chứ không ra gai nhọn.
function pathSmoothClosed(ctx,pts){
 const n=pts?.length||0;if(n<3){pathPoly(ctx,pts);return;}
 ctx.moveTo(pts[0].x,pts[0].y);
 for(let i=0;i<n;i++){
  const p0=pts[(i+n-1)%n],p1=pts[i],p2=pts[(i+1)%n],p3=pts[(i+2)%n];
  ctx.bezierCurveTo(p1.x+(p2.x-p0.x)/6,p1.y+(p2.y-p0.y)/6,p2.x-(p3.x-p1.x)/6,p2.y-(p3.y-p1.y)/6,p2.x,p2.y);
 }
 ctx.closePath();
}
function pathFaceMask(m,face,W,H){m.beginPath();pathSmoothClosed(m,faceRegionPoints(face,W,H));}
// Face ROI (toạ độ chuẩn hoá 0..1). Bám theo viền mặt đã bù trán + chỉnh tay → luôn bao hết trán.
function faceROI(face,W=state.previewW||1000,H=state.previewH||1000){
 const pts=faceRegionPoints(face,W,H);
 let l=1e9,r=-1e9,t=1e9,b=-1e9;
 for(const p of pts){l=Math.min(l,p.x);r=Math.max(r,p.x);t=Math.min(t,p.y);b=Math.max(b,p.y);}
 const pad=(r-l)*.02;l-=pad;r+=pad;t-=pad;b+=pad*.5;
 const L=l/W,R=r/W,T=t/H,B=b/H;
 return {l:L,r:R,t:T,b:B,w:R-L,h:B-T,cx:(L+R)/2,cy:(T+B)/2};
}
// Điểm neo giữa trán (dùng cho bắt sáng / che khuyết điểm vùng trán), theo trục mặt.
function foreheadAnchor(face,W,H){
 const R=faceRegionAuto(face,W,H),pts=faceRegionPoints(face,W,H),F=R.F;
 const local=pts.map(p=>toF(F,p));let topS=-1e9;for(const p of local)topS=Math.max(topS,p.s);
 const hgt=topS-R.browS;if(!(hgt>R.em*.12))return null;
 const upper=local.filter(p=>p.s>R.browS+hgt*.25),ts=upper.map(p=>p.t);
 const lo=Math.min(...ts),hi=Math.max(...ts),centerT=(lo+hi)/2;
 return {center:fromF(F,R.browS+hgt*.50,centerT),rx:Math.min(faceSizePx(face,W,H).w*.19,(hi-lo)*.35),ry:hgt*.40,angle:Math.atan2(F.ry,F.rx)};
}

function faceQuality(lm,W=state.width||1000,H=state.height||1000){
 if(!lm||lm.length<468||!FACE_POINTS.every(i=>hasNum(lm[i])))return {ok:false,reason:'Thiếu điểm mốc'};
 const bb=faceBounds(lm),w=(bb.r-bb.l)*W,h=(bb.b-bb.t)*H;
 // Test source pixels, not a percentage of a potentially huge group photo.
 if(Math.min(w,h)<24||Math.max(w,h)<34)return {ok:false,reason:'Khuôn mặt quá nhỏ để đặt makeup'};
 if(!Number.isFinite(w+h)||bb.r<0||bb.l>1||bb.b<0||bb.t>1)return {ok:false,reason:'Vùng mặt không hợp lệ'};
 const eye=pair(lm[33],lm[263]),mouth=pair(lm[61],lm[291]);
 if(Math.hypot((lm[33].x-lm[263].x)*W,(lm[33].y-lm[263].y)*H)<4||Math.hypot((eye.x-mouth.x)*W,(eye.y-mouth.y)*H)<4)return {ok:false,reason:'Điểm mắt/miệng không đủ rõ'};
 if(w<80||h<95)return {ok:true,warning:'Mặt nhỏ: nên kiểm tra mắt, môi ở chế độ Cận mặt'};
 if(Math.abs(lm[1].x-(bb.l+bb.r)/2)>(bb.r-bb.l)*.32)return {ok:true,warning:'Mặt nghiêng: hãy kiểm tra viền'};
 return {ok:true,warning:''};
}
function faceCenter(face){const b=faceBounds(face.landmarks);return {x:(b.l+b.r)/2,y:(b.t+b.b)/2,w:b.r-b.l,h:b.b-b.t};}
function selectedFace(){return state.faces.find(f=>f.id===state.selectedId)||null;}
function isMaskTab(tab=state.tab){return ['autolight','foundation','skin','age','finish','skinlight','skintexture','skintone','concealer','contour','highlight'].includes(tab);}
function activeMaskScope(face){return state.tab==='skintone'?skinScope(face.settings.skintone):'face';}
function snapshot(){return deepCopy(state.faces.map(f=>({id:f.id,landmarks:f.landmarks,settings:f.settings,layerList:deepCopy(f.layerList||[]),recipeRef:f.recipeRef||null,layoutDraftName:f.layoutDraftName||'',stepSaves:deepCopy(f.stepSaves||{}),layerOrder:normalizeLayerOrder(f.layerOrder),look:f.look,lookEdits:f.lookEdits||{},preLook:f.preLook||null,glossyPref:Number.isFinite(f.glossyPref)?f.glossyPref:null,glossyParts:f.glossyParts||null,skinEdits:f.skinEdits||[],geometry:f.geometry||newGeometry(),regionEdits:f.regionEdits||{}})))}
function checkpoint(){if(!state.faces.length)return;const snap=snapshot(),last=state.undo[state.undo.length-1];if(!last||JSON.stringify(last)!==JSON.stringify(snap)){state.undo.push(snap);if(state.undo.length>42)state.undo.shift();}state.redo.length=0;updateActions();}
function mergeStepSaveAnchors(current,recorded){const result=deepCopy(recorded||{});for(const [key,point]of Object.entries(current||{}))if(!result[key]||Date.parse(point.savedAt)>=Date.parse(result[key].savedAt))result[key]=deepCopy(point);return result;}
function restoreSnapshot(snap){for(const entry of snap){const f=state.faces.find(x=>x.id===entry.id);if(f){f.landmarks=deepCopy(entry.landmarks);f.settings=hydrateSettings(entry.settings);f.layerOrder=normalizeLayerOrder(entry.layerOrder);f.layerList=deepCopy(entry.layerList||[]);f.recipeRef=deepCopy(entry.recipeRef||null);f.layoutDraftName=entry.layoutDraftName||'';f.stepSaves=mergeStepSaveAnchors(f.stepSaves,entry.stepSaves);f.look=deepCopy(entry.look||null);f.lookEdits=deepCopy(entry.lookEdits||{});f.preLook=deepCopy(entry.preLook||null);f.glossyPref=Number.isFinite(entry.glossyPref)?entry.glossyPref:undefined;f.glossyParts=deepCopy(entry.glossyParts||null)||undefined;f.skinEdits=deepCopy(entry.skinEdits||[]);f.geometry=deepCopy(entry.geometry||newGeometry());f.regionEdits=deepCopy(entry.regionEdits||{});}}renderControls();renderLooks();scheduleRender();updateActions();}
function undo(){if(workSessionBusy||stepSavePending||state.busy||!state.undo.length)return;const old=state.undo.pop();state.redo.push(snapshot());restoreSnapshot(old)}
function redo(){if(workSessionBusy||stepSavePending||state.busy||!state.redo.length)return;const old=state.redo.pop();state.undo.push(snapshot());restoreSnapshot(old)}
function updateActions(){const ready=!!state.img&&!state.loading,has=!!selectedFace()&&!state.loading;for(const id of ['btnScan'])$(id).disabled=!ready||state.busy||!state.aiEnabled;for(const id of ['btnExport','btnCompare'])$(id).disabled=!ready;for(const id of ['btnResetFace','btnResetTool','btnEditRegion','btnOpenAge','btnOpenFinish','btnStartCustomLayout'])$(id).disabled=!has; $('btnFocusFace').disabled=!has;$('btnUndo').disabled=!state.undo.length||state.busy||workSessionBusy;$('btnRedo').disabled=!state.redo.length||state.busy||workSessionBusy;$('btnUndoSteps').disabled=$('btnUndo').disabled;$('btnRedoSteps').disabled=$('btnRedo').disabled;$('btnResetBorderOnly').disabled=!has||state.busy||workSessionBusy;
 for(const id of ['zoomIn','zoomOut','zoomReset'])$(id).disabled=!ready;
 $('btnExport').disabled=!ready||state.busy||workSessionBusy;$('btnConfirmSaveImage').disabled=!ready||state.busy||workSessionBusy;
 $('btnSaveSession').disabled=!ready||state.busy||workSessionBusy;$('btnResumeSession').disabled=!workSessionAvailable||state.loading||state.busy||workSessionBusy;
 document.querySelector('.settings-panel').inert=state.loading||workSessionBusy;guide.style.pointerEvents=state.loading||workSessionBusy?'none':'auto';$('aiDetectionEnabled').disabled=state.busy||state.loading||workSessionBusy;$('upload').disabled=state.busy||state.loading||workSessionBusy;$('btnDiscardSession').disabled=!workSessionAvailable||state.loading||state.busy||workSessionBusy;$('btnRecipes').disabled=state.busy||state.loading||workSessionBusy;renderRecipeStatus();renderStepSaves();renderSkinHarmonyControls();renderWorkflowSave();}
function scheduleRender(){if(state.renderPending)return;state.renderPending=true;requestAnimationFrame(()=>{state.renderPending=false;try{renderPreview()}catch(e){console.error('Render error',e);setStatus('Lỗi render: '+e.message,true);try{reportRenderFaults([{tab:'preview',e}]);}catch(_){}}});}
function updateFit(){if(typeof syncFocusButton==='function')syncFocusButton();if(!state.previewW)return;const cs=getComputedStyle(stage),padX=(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0),padY=(parseFloat(cs.paddingTop)||0)+(parseFloat(cs.paddingBottom)||0);const cw=Math.max(120,stage.clientWidth-padX),ch=Math.max(120,stage.clientHeight-padY);const fit=Math.min(cw/state.previewW,ch/state.previewH,4),w=Math.max(60,Math.floor(state.previewW*fit*state.zoom)),h=Math.floor(w*state.previewH/state.previewW);holder.style.width=w+'px';holder.style.height=h+'px';stage.style.justifyContent=w>cw+.5?'flex-start':'center';stage.style.alignItems=h>ch+.5?'flex-start':'center';$('zoomLabel').textContent=Math.round(state.zoom*100)+'%';}
function ensurePreviewDetail(){
 if(!state.img)return;
 const cap=window.innerWidth<720?2048:3072,scale=Math.min(1,cap/Math.max(state.width,state.height));
 const w=Math.max(1,Math.round(state.width*scale)),h=Math.max(1,Math.round(state.height*scale));
 if(w<=state.previewW&&h<=state.previewH)return;
 state.previewW=w;state.previewH=h;photo.width=guide.width=w;photo.height=guide.height=h;scheduleRender();
}
function setZoom(val){state.zoom=clamp(val,.5,16);if(state.zoom>1.25)ensurePreviewDetail();updateFit();scheduleRender();}
function focusSelectedFace(){
 const f=selectedFace();if(!f||!state.img)return;
 ensurePreviewDetail();
 const roi=faceROI(f),ratio=Math.max(.03,roi.w);
 // Zoom/focus bám Face ROI (đã gồm trán), không bám hộp bao thấp của mesh.
 state.zoom=clamp(.62/ratio,1.35,16);updateFit();
 requestAnimationFrame(()=>{
   const rw=holder.getBoundingClientRect().width,rh=holder.getBoundingClientRect().height;
   stage.scrollLeft=clamp(rw*roi.cx-stage.clientWidth/2,0,Math.max(0,rw-stage.clientWidth));
   stage.scrollTop=clamp(rh*roi.cy-stage.clientHeight/2,0,Math.max(0,rh-stage.clientHeight));
 });
 scheduleRender();
}
function focusIfSmall(){/* V4.12 Focus: không tự phóng to khi chọn người hoặc áp bước. Dùng nút Cận mặt khi cần. */}

function getImageCoords(evt){const r=guide.getBoundingClientRect();return{x:(evt.clientX-r.left)*guide.width/r.width,y:(evt.clientY-r.top)*guide.height/r.height,scale:guide.width/r.width};}
function pathPoly(ctx,pts){if(!pts?.length)return;ctx.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].x,pts[i].y);ctx.closePath();}
function boundsPx(ps,W,H,pad=0){const p=ps.filter(hasNum);if(!p.length)return null;return{x0:clamp(Math.floor(Math.min(...p.map(q=>q.x))-pad),0,W),y0:clamp(Math.floor(Math.min(...p.map(q=>q.y))-pad),0,H),x1:clamp(Math.ceil(Math.max(...p.map(q=>q.x))+pad),0,W),y1:clamp(Math.ceil(Math.max(...p.map(q=>q.y))+pad),0,H)};}
function colorRGB(hex){const str=String(hex||'').replace('#','');if(!/^[a-f\d]{6}$/i.test(str))return [128,80,80];return [0,2,4].map(i=>parseInt(str.slice(i,i+2),16));}
function activeSides(){return state.side==='both'?['left','right']:[state.side];}
async function loadImage(file){if(!file)return;if(!file.type.startsWith('image/')&&!/\.(jpe?g|png|webp|heic|heif|avif)$/i.test(file.name)){setStatus('Chỉ hỗ trợ ảnh hợp lệ.',true);return false;}
 warmUpModels();const generation=++imageLoadGeneration,objUrl=URL.createObjectURL(file),img=new Image();state.loading=true;updateActions();setStatus('Đang đọc ảnh…');try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Không thể đọc định dạng ảnh này.'));img.src=objUrl;});
 if(generation!==imageLoadGeneration){URL.revokeObjectURL(objUrl);return false;}
 if(!img.naturalWidth||!img.naturalHeight)throw new Error('Ảnh không có kích thước hợp lệ.');
 const prev=state.url;state.img=img;state.url=objUrl;state.file=file;state.width=img.naturalWidth;state.height=img.naturalHeight;state.faces=[];state.nextFaceId=1;state.selectedId=null;toolViewMemory.clear();state.undo=[];state.redo=[];state.skinSeg=null;state.skinSegMessage='Chưa có phân vùng da';state.zoom=1;state.compare=false;hideRecognitionOverlays();
 // The image used for detection and preview has the same orientation & aspect as the decoded source.
 const maxDim=(typeof rayIsMobile==='function'?rayIsMobile():window.innerWidth<720)?rayMobileCap(1050,state.width,state.height):1440,scale=Math.min(1,maxDim/Math.max(state.width,state.height));state.previewW=Math.max(1,Math.round(state.width*scale));state.previewH=Math.max(1,Math.round(state.height*scale));photo.width=guide.width=state.previewW;photo.height=guide.height=state.previewH;holder.hidden=false;$('empty').hidden=true;
 if(prev)URL.revokeObjectURL(prev);updateFit();renderFaces();renderControls();renderLooks();updateActions();scheduleRender();$('imageInfo').textContent=state.width+' × '+state.height+' px';setStatus('Đã mở ảnh. Bấm “Nhận diện mặt” để kiểm tra đường viền.');return true;
 }catch(e){URL.revokeObjectURL(objUrl);if(generation===imageLoadGeneration)setStatus('Không mở được ảnh: '+e.message,true);return false;}
 finally{if(generation===imageLoadGeneration){state.loading=false;updateActions();}}}
// A multi-face landmarker alone still uses a short-range locator internally.
// Full-range proposals and overlapping source crops recover small group faces.
const MAX_DETECTED_FACES=40,MAX_FACE_SCAN_TILES=24;
let faceProposalDetector=null,faceProposalPromise=null;
async function ensureDetector(quiet=false){if(detector)return detector;if(modelPromise)return modelPromise;
 modelPromise=(async()=>{if(!quiet)setStatus('Đang tải mô hình điểm mốc khuôn mặt…');
  const root=rayLabAsset('root'),mp=await import(rayLabVision(root)),resolver=await mp.FilesetResolver.forVisionTasks(root+'/wasm');
  return mp.FaceLandmarker.createFromOptions(resolver,{baseOptions:{modelAssetPath:rayLabAsset('face'),delegate:'CPU'},runningMode:'IMAGE',numFaces:MAX_DETECTED_FACES,minFaceDetectionConfidence:.36,minFacePresenceConfidence:.40,outputFaceBlendshapes:false,outputFacialTransformationMatrixes:false});
 })();try{detector=await modelPromise;return detector;}catch(e){modelPromise=null;throw e;}
}
// V4.84 the three AI models are loaded in the background once the page is idle and again when a photo is opened,
// so "Nhận diện" no longer waits for downloads (nothing runs while AI detection is switched off).
let modelWarmupStarted=false;
function warmUpModels(){if(window.parent!==window||window.RAY_LAB_DOCUMENT_MODE===true||new URLSearchParams(location.search).get('ray')==='1')return;if(modelWarmupStarted||!state.aiEnabled)return;modelWarmupStarted=true;
 const go=async()=>{try{await ensureDetector(true);await ensureFaceProposalDetector();await ensureSkinSegmenter();}catch(e){modelWarmupStarted=false;console.warn('model warm-up',e);}};
 (window.requestIdleCallback?f=>window.requestIdleCallback(f,{timeout:3000}):f=>setTimeout(f,1200))(()=>{go();});}
async function ensureFaceProposalDetector(){
 if(faceProposalDetector)return faceProposalDetector;if(faceProposalPromise)return faceProposalPromise;
 faceProposalPromise=(async()=>{
  const root=rayLabAsset('root'),mp=await import(rayLabVision(root)),resolver=await mp.FilesetResolver.forVisionTasks(root+'/wasm');
  return mp.FaceDetector.createFromOptions(resolver,{baseOptions:{modelAssetPath:rayLabAsset('detector'),delegate:'CPU'},runningMode:'IMAGE',minDetectionConfidence:.35,minSuppressionThreshold:.28});
 })();try{faceProposalDetector=await faceProposalPromise;return faceProposalDetector;}catch(e){faceProposalPromise=null;throw e;}
}
function boxOverlap(a,b){
 const area=Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));
 return area/Math.max(1e-9,(a.r-a.l)*(a.b-a.t)+(b.r-b.l)*(b.b-b.t)-area);
}
function sameDetectedFace(a,b,W,H){
 const A=faceBounds(a),B=faceBounds(b);if(boxOverlap(A,B)>.47)return true;
 const size=Math.min(Math.max((A.r-A.l)*W,(A.b-A.t)*H),Math.max((B.r-B.l)*W,(B.b-B.t)*H));
 const distance=[1,33,263].reduce((sum,i)=>sum+Math.hypot((a[i].x-b[i].x)*W,(a[i].y-b[i].y)*H),0)/3;
 return distance<Math.max(3,size*.16);
}
function sourceFaceCrop(source,box,maxEdge=1024){
 const W=source.naturalWidth||source.width,H=source.naturalHeight||source.height,x=clamp(box.x,0,W-1),y=clamp(box.y,0,H-1),w=clamp(box.w,1,W-x),h=clamp(box.h,1,H-y);
 const scale=Math.min(1,maxEdge/Math.max(w,h)),canvas=newCanvas(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
 canvas.getContext('2d').drawImage(source,x,y,w,h,0,0,canvas.width,canvas.height);
 return {canvas,x,y,w,h,W,H};
}
function mapCropLandmarks(lm,crop){return lm.map(p=>({x:(crop.x+p.x*crop.w)/crop.W,y:(crop.y+p.y*crop.h)/crop.H,z:(p.z||0)*crop.w/crop.W}));}
function faceScanTiles(W,H,targetEdge=Infinity){
 const positions=(limit,edge)=>{if(limit<=edge)return [0];const count=Math.ceil((limit-edge)/(edge*.70))+1;return Array.from({length:count},(_,i)=>(limit-edge)*i/(count-1));};
 let edge=Math.min(768,Math.max(320,Math.min(W,H)*.62),Math.max(320,targetEdge)),xs,ys;
 for(let i=0;i<40;i++){xs=positions(W,Math.min(edge,W));ys=positions(H,Math.min(edge,H));if(xs.length*ys.length<=MAX_FACE_SCAN_TILES)break;edge*=1.16;}
 return ys.flatMap(y=>xs.map(x=>({x,y,w:Math.min(edge,W-x),h:Math.min(edge,H-y)})));
}
function recognitionCurrent(source,generation,scan){return source===state.img&&generation===imageLoadGeneration&&scan===detectScanToken;}
async function refineFaceLandmarks(lm,source,generation=imageLoadGeneration,scan=detectScanToken){
 const W=source.naturalWidth||source.width,H=source.naturalHeight||source.height,b=faceBounds(lm),fw=(b.r-b.l)*W,fh=(b.b-b.t)*H,size=Math.max(fw,fh)*1.75,cx=(b.l+b.r)*W/2,cy=(b.t+b.b)*H/2;
 const x=Math.max(0,cx-size/2),y=Math.max(0,cy-size/2),crop=sourceFaceCrop(source,{x,y,w:Math.min(W,cx+size/2)-x,h:Math.min(H,cy+size/2)-y},960);
 await new Promise(resolve=>requestAnimationFrame(resolve));if(!recognitionCurrent(source,generation,scan))return lm;
 try{
  const landmarker=await ensureDetector();if(!recognitionCurrent(source,generation,scan))return lm;const result=landmarker.detect(crop.canvas);let best=lm,bestError=.15;
  for(const candidate of result.faceLandmarks||[]){
   const mapped=mapCropLandmarks(candidate,crop);if(!faceQuality(mapped,W,H).ok||boxOverlap(b,faceBounds(mapped))<.55)continue;
   const errors=[1,33,263,61,291,152,10].map(i=>Math.hypot((mapped[i].x-lm[i].x)*W,(mapped[i].y-lm[i].y)*H)/Math.max(fw,fh)),error=errors.reduce((a,v)=>a+v,0)/errors.length;
   if(error<bestError&&Math.max(...errors)<.28){best=mapped;bestError=error;}
  }return best;
 }catch(e){console.warn('Face crop refinement unavailable',e);return lm;}
}
async function collectFaceLandmarks(source,analysis,mock,generation=imageLoadGeneration,scan=detectScanToken){
 const W=source.naturalWidth||source.width,H=source.naturalHeight||source.height,valid=[];
 const add=(lm,detail=0)=>{
  const quality=faceQuality(lm,W,H);if(!quality.ok)return;
  const found=valid.find(v=>sameDetectedFace(v.lm,lm,W,H));
  if(found){if(detail>found.detail){found.lm=lm;found.detail=detail;found.quality=quality;}return;}
  if(valid.length<MAX_DETECTED_FACES)valid.push({lm,quality,detail});
 };
 if(mock){const result=await mock.detect(analysis);if(!recognitionCurrent(source,generation,scan))return [];for(const lm of result.faceLandmarks||[])add(lm);return valid;}
 // Mốc mặt RAY đã dò cho đúng ảnh này (cùng mô hình): dùng lại khi mọi mặt đủ lớn; mặt nhỏ thì vẫn quét kỹ như cũ.
 try{const prior=rayParentVision()?.peek?.(source);if(prior?.faces?.length){for(const lm of prior.faces)add(lm,1);const small=valid.some(v=>{const b=faceBounds(v.lm);return Math.min((b.r-b.l)*W,(b.b-b.t)*H)<48;});if(valid.length&&!small)return valid;valid.length=0;}}catch(e){valid.length=0;}
 const landmarker=await ensureDetector();if(!recognitionCurrent(source,generation,scan))return [];
 const initial=landmarker.detect(analysis);for(const lm of initial.faceLandmarks||[])add(lm,Math.max(analysis.width,analysis.height)/Math.max(W,H));
 let proposals=[],locator=null;
 try{locator=await ensureFaceProposalDetector();if(!recognitionCurrent(source,generation,scan))return [];proposals=locator.detect(analysis).detections||[];}catch(e){console.warn('Full-range face locator unavailable; using overlapping scans',e);}
 const visitProposals=async(detections,reference)=>{
  for(let i=0;i<Math.min(detections.length,MAX_DETECTED_FACES)&&valid.length<MAX_DETECTED_FACES;i++){
   if(!recognitionCurrent(source,generation,scan))return;
   const b=detections[i].boundingBox;if(!b)continue;
   const bx=reference.x+b.originX*reference.w/reference.canvas.width,by=reference.y+b.originY*reference.h/reference.canvas.height,bw=b.width*reference.w/reference.canvas.width,bh=b.height*reference.h/reference.canvas.height;
   const proposal={l:bx/W,r:(bx+bw)/W,t:by/H,b:(by+bh)/H};
   if(valid.some(v=>boxOverlap(faceBounds(v.lm),proposal)>.30))continue;
   const cx=bx+bw/2,cy=by+bh/2,size=Math.max(bw,bh)*1.85,x=Math.max(0,cx-size/2),y=Math.max(0,cy-size/2);
   const crop=sourceFaceCrop(source,{x,y,w:Math.min(W,cx+size/2)-x,h:Math.min(H,cy+size/2)-y},960);
   await new Promise(resolve=>requestAnimationFrame(resolve));if(!recognitionCurrent(source,generation,scan))return;
   const result=landmarker.detect(crop.canvas);for(const lm of result.faceLandmarks||[])add(mapCropLandmarks(lm,crop),3+crop.canvas.width/crop.w);
  }
 };
 setStatus(`Đang đặt điểm mốc cho ${proposals.length} vùng mặt trong ảnh nhóm…`);
 await visitProposals(proposals,{canvas:analysis,x:0,y:0,w:W,h:H});if(!recognitionCurrent(source,generation,scan))return [];
 const smallestFace=valid.length?Math.min(...valid.map(v=>{const b=faceBounds(v.lm);return Math.min((b.r-b.l)*W,(b.b-b.t)*H);})):Infinity;
 // V4.84 the overlapping tile scan only hunts for faces too small for the full-range locator. When the locator ran,
 // every face it found already has landmarks and no face is tiny, the scan is skipped (it was ~35% of the time).
 const unmatched=proposals.filter(d=>{const b=d.boundingBox;if(!b)return false;const box={l:b.originX/analysis.width,r:(b.originX+b.width)/analysis.width,t:b.originY/analysis.height,b:(b.originY+b.height)/analysis.height};return !valid.some(v=>boxOverlap(faceBounds(v.lm),box)>.30);}).length;
 const skipTiles=!!locator&&proposals.length>0&&unmatched===0&&valid.length>0&&smallestFace>=Math.min(W,H)*.14;
 const tiles=skipTiles?[]:faceScanTiles(W,H,smallestFace*6);
 for(let i=0;i<tiles.length&&valid.length<MAX_DETECTED_FACES;i++){
  if(!recognitionCurrent(source,generation,scan))return [];
  setStatus(`Đang tìm thêm mặt nhỏ: ${i+1}/${tiles.length} vùng · đã tìm ${valid.length} người…`);
  await new Promise(resolve=>requestAnimationFrame(resolve));if(!recognitionCurrent(source,generation,scan))return [];
  const crop=sourceFaceCrop(source,tiles[i],1024),result=landmarker.detect(crop.canvas);
  for(const lm of result.faceLandmarks||[])add(mapCropLandmarks(lm,crop),1+crop.canvas.width/crop.w);
  if(locator&&valid.length<MAX_DETECTED_FACES){await visitProposals(locator.detect(crop.canvas).detections||[],crop);}
 }
 for(let i=0;i<valid.length;i++){
  if(!recognitionCurrent(source,generation,scan))return [];
  setStatus(`Đang căn mắt/môi cho Người ${i+1}/${valid.length}…`);
  valid[i].lm=await refineFaceLandmarks(valid[i].lm,source,generation,scan);valid[i].quality=faceQuality(valid[i].lm,W,H);
 }
 return valid;
}
async function detectFaces(){
 if(!state.aiEnabled){setStatus('Bật AI nhận diện trong bước 01 để quét ảnh.');return;}
 if(!state.img||state.busy||state.loading)return;const scan=++detectScanToken,generation=imageLoadGeneration;state.busy=true;updateActions();setStatus('Đang quét nhiều khuôn mặt và kiểm tra mask…');const original=state.img;
 try{
  // RAY v147: nhận diện và tách da ở cỡ như V5.90 (điện thoại 1050 px, máy tính 1440 px, ≤ 1.048.576 điểm), không theo khung xem đã nâng lên 1280 / 2048 px khi phóng.
  const analysisSize=rayAnalysisSize(state.previewW,state.previewH),analysis=newCanvas(analysisSize[0],analysisSize[1]);analysis.getContext('2d').drawImage(original,0,0,analysis.width,analysis.height);
  const mock=location.hostname==='localhost'&&new URLSearchParams(location.search).get('test')==='1'&&window.__RAY_MAKEUP_TEST__;
  const valid=await collectFaceLandmarks(original,analysis,mock,generation,scan);if(!recognitionCurrent(original,generation,scan))return;
  const old=state.faces,used=new Set(),ordered=valid.sort((a,b)=>{const A=faceBounds(a.lm),B=faceBounds(b.lm);return A.l-B.l||A.t-B.t;}),next=[];
  for(const item of ordered){
   const bb=faceBounds(item.lm);let prev=null,best=.33;
   for(const f of old){if(used.has(f.id))continue;const score=boxOverlap(bb,faceBounds(f.raw||f.landmarks));if(score>best){best=score;prev=f;}}
   if(prev)used.add(prev.id);
   const raw=deepCopy(item.lm),landmarks=deepCopy(item.lm);
   if(prev?.raw?.length===landmarks.length)for(let k=0;k<landmarks.length;k++){
    landmarks[k].x=clamp(landmarks[k].x+prev.landmarks[k].x-prev.raw[k].x,-.05,1.05);landmarks[k].y=clamp(landmarks[k].y+prev.landmarks[k].y-prev.raw[k].y,-.05,1.05);
   }
   next.push({id:prev?.id||'person-'+(state.nextFaceId++),landmarks,raw,settings:hydrateSettings(prev?.settings),layerOrder:normalizeLayerOrder(prev?.layerOrder),layerList:prev?.layerList?deepCopy(prev.layerList):undefined,recipeRef:deepCopy(prev?.recipeRef||null),layoutDraftName:prev?.layoutDraftName||'',stepSaves:deepCopy(prev?.stepSaves||{}),look:prev?.look||null,skinEdits:prev?.skinEdits||[],geometry:{...newGeometry(),...deepCopy(prev?.geometry||{})},regionEdits:deepCopy(prev?.regionEdits||{}),warning:item.quality.warning});
  }
  state.faces=next;state.selectedId=next.find(f=>f.id===state.selectedId)?.id||next[0]?.id||null;state.undo=[];state.redo=[];
  if(next.length)try{rayParentVision()?.offerFaces?.(original,next.map(f=>f.raw));}catch(e){}
  hideRecognitionOverlays();
  renderFaces();renderControls();renderLooks();scheduleRender();
  // V4.84 the app is usable as soon as the landmarks are in – skin / hair segmentation finishes in the background
  // (saving a recipe, the AI and the tools no longer wait for it; exporting a photo does)
  if(recognitionCurrent(original,generation,scan)){state.busy=false;updateActions();}if(next.length)setStatus(`Đã nhận diện ${next.length} người – đang tách da, tóc ở nền, bạn dùng được ngay…`);
  const segRun=yieldUI().then(()=>refreshSkinSegmentation(analysis,original,generation,scan));state.segPromise=segRun;try{await segRun;}finally{if(state.segPromise===segRun)state.segPromise=null;}
  if(!recognitionCurrent(original,generation,scan))return;
  hideRecognitionOverlays();renderGuides();try{renderFaceAdvice();}catch(e){}scheduleRender();if(document.activeElement?.type!=='range')renderControls();
  setStatus(next.length?`Đã nhận diện ${next.length} người${next.length>=MAX_DETECTED_FACES?' (giới hạn '+MAX_DETECTED_FACES+' người/lần)':''}. Mỗi người có mask và lớp makeup riêng; viền trán/thái dương đã áp dụng.`:'Chưa tìm được mặt đủ rõ. Hãy dùng ảnh gốc, mặt ít nhất khoảng 24–34 px.',!next.length);
  if(next.length)rayRememberRecognition(original);
 }catch(e){if(recognitionCurrent(original,generation,scan)){console.error(e);setStatus('Không nhận diện được: '+e.message+'. Kiểm tra mạng/CDN hoặc thử lại.',true);}}
 finally{if(recognitionCurrent(original,generation,scan)){state.busy=false;updateActions();}}
}
let detectScanToken=0;
// RAY v129 — nhận diện một lần cho mỗi ảnh. (1) Nhớ mặt và phân vùng da theo ảnh trong phiên: mở lại Makeup cho cùng
// ảnh không quét lại. (2) Mốc mặt dùng chung với trung tâm nhận diện của RAY (RayVision, cùng mô hình 478 điểm):
// đã có thì Lab không dò mặt lần nữa, Lab dò trước thì RAY không phải dò lại.
const rayRecognitionMemory=new WeakMap();
function rayParentVision(){try{return window.parent&&window.parent!==window?window.parent.RayVision||null:null;}catch(e){return null;}}
function rayRememberRecognition(image){if(image&&typeof image==='object'&&state.faces.length)rayRecognitionMemory.set(image,{faces:deepCopy(state.faces),skinSeg:state.skinSeg,skinSegMessage:state.skinSegMessage,nextFaceId:state.nextFaceId});}
function rayRestoreRecognition(image){
 const memory=image&&typeof image==='object'?rayRecognitionMemory.get(image):null;if(!memory||!memory.faces.length)return false;
 state.faces=deepCopy(memory.faces);state.selectedId=state.faces[0]?.id||null;state.skinSeg=memory.skinSeg;state.skinSegMessage=memory.skinSegMessage;state.nextFaceId=Math.max(state.nextFaceId||1,memory.nextFaceId||1);state.undo=[];state.redo=[];
 hideRecognitionOverlays();renderFaces();renderControls();renderLooks();try{renderGuides();renderFaceAdvice();}catch(e){}scheduleRender();
 setStatus(`Đã nhận diện ${state.faces.length} người (dùng lại kết quả của ảnh này, không quét lại).`);return true;
}
// V4.84 give the browser a frame between the heavy steps, so the faces, the makeup and taps are handled in between
const yieldUI=()=>new Promise(r=>{let done=false;const go=()=>{if(!done){done=true;setTimeout(r,0);}};requestAnimationFrame(go);setTimeout(go,60);});

/* Semantic skin segmentation: MediaPipe SelfieMulticlass categories
 * 0 background, 1 hair, 2 body skin, 3 face/neck skin, 4 clothes, 5 accessories.
 * CPU delegate avoids known iOS Safari GPU category issue.
 * No image is uploaded by RAY; model and WASM load from Google/jsDelivr.
 */
async function ensureSkinSegmenter(){
 if(skinSegmenter)return skinSegmenter;
 if(skinSegPromise)return skinSegPromise;
 skinSegPromise=(async()=>{
  const root=rayLabAsset('root');
  const mp=await import(rayLabVision(root));
  const wasm=await mp.FilesetResolver.forVisionTasks(root+'/wasm');
  return await mp.ImageSegmenter.createFromOptions(wasm,{
   baseOptions:{modelAssetPath:rayLabAsset('segment'),delegate:'CPU'},
   runningMode:'IMAGE',outputCategoryMask:true,outputConfidenceMasks:true
  });
 })();
 try{skinSegmenter=await skinSegPromise;return skinSegmenter;}catch(e){skinSegPromise=null;throw e;}
}
function buildCategoryCanvas(cats,w,h,kind){
 const c=newCanvas(w,h),cx=c.getContext('2d',{willReadFrequently:true}),pixels=cx.createImageData(w,h);
 for(let k=0;k<cats.length;k++){
  const t=cats[k],alpha=kind==='all'?(t===2||t===3):(kind==='body'?t===2:t===3);
  pixels.data[k*4]=255;pixels.data[k*4+1]=255;pixels.data[k*4+2]=255;pixels.data[k*4+3]=alpha?255:0;
 }
 cx.putImageData(pixels,0,0);return c;
}
// Hair and accessory classes are used ONLY as exclusions inside the trusted
// landmark face contour. Never intersect a face oval with class #3: that was
// the root cause of hard horizontal gaps / rectangular patches on real faces.
// V4.38: hair only (no glasses / accessories). Eye makeup is seen THROUGH clear eyeglass lenses, so liner,
// lashes and lenses avoid hair only; the combined mask cut wings and lashes wherever a frame or lens was.
function buildHairCanvas(cats,w,h,confidence,lo=.55,gain=3){
 const c=newCanvas(w,h),ctx=c.getContext('2d'),d=ctx.createImageData(w,h),hair=confidence?.[1];
 for(let i=0;i<cats.length;i++){const block=hair?clamp(((Number(hair[i])||0)-lo)*gain,0,1):(cats[i]===1?(lo<.5?.7:.88):0),k=i*4;d.data[k]=d.data[k+1]=d.data[k+2]=255;d.data[k+3]=Math.round(block*255);}
 ctx.putImageData(d,0,0);return c;
}
// V5.09 clothes and headwear in front of the face (a hood, a cap brim, a scarf, a raised collar): makeup is never
// painted on them. Kept apart from "protection" (hair + glasses), which other code reads as hair / eyeglasses.
function buildCoverCanvas(cats,w,h,confidence){
 const c=newCanvas(w,h),ctx=c.getContext('2d'),d=ctx.createImageData(w,h),cl=confidence?.[4],ot=confidence?.[5];
 for(let i=0;i<cats.length;i++){const block=confidence?clamp(Math.max((Number(cl?.[i])||0)-.45,(Number(ot?.[i])||0)-.5)*3,0,1):(cats[i]===4||cats[i]===5?.9:0),k=i*4;d.data[k]=d.data[k+1]=d.data[k+2]=255;d.data[k+3]=Math.round(block*255);}
 ctx.putImageData(d,0,0);return c;
}
// V5.09 OCCLUDED FACE (a hood, hat brim, scarf or hand over the brows / eyes). When the AI face-skin class is missing
// where the brows should be, every brow and eye layer of that face is limited to the visible face skin (slightly
// widened so the lash line and brow edge stay), so nothing is painted on the fabric in front of the face.
const faceOcclusionCache=new WeakMap();
function faceOcclusionAllow(face){
 const seg=state.skinSeg;if(!seg?.face||!face)return null;let per=faceOcclusionCache.get(seg);if(!per){per=new WeakMap();faceOcclusionCache.set(seg,per);}
 if(per.has(face))return per.get(face);let out=null;
 try{const W=seg.face.width,H=seg.face.height,cov=[];
  for(const sd of ['left','right']){const G=nativeBrowGeometry(face,sd,W,H);if(!G)continue;const bb=boundsPx(G.polygon,W,H,1);if(!bb)continue;const w=Math.max(2,Math.ceil(bb.x1-bb.x0)),h=Math.max(2,Math.ceil(bb.y1-bb.y0));
   const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.translate(-bb.x0,-bb.y0);m.beginPath();pathPoly(m,G.polygon);m.closePath();m.fill();const M=m.getImageData(0,0,w,h).data;
   const fc=newCanvas(w,h),fx=fc.getContext('2d',{willReadFrequently:true});fx.drawImage(seg.face,-bb.x0,-bb.y0);const F=fx.getImageData(0,0,w,h).data;let t=0,n=0;for(let i=3;i<M.length;i+=4){if(M[i]<128)continue;t+=F[i]/255;n++;}if(n)cov.push(t/n);}
  if(cov.length&&Math.min(...cov)<.7){const fw=faceSizePx(face,W,H).w,bl=blurredCanvas(seg.face,Math.max(1,fw*.018)),bx=bl.getContext('2d',{willReadFrequently:true}),id=bx.getImageData(0,0,W,H);for(let k=3;k<id.data.length;k+=4)id.data[k]=Math.min(255,id.data[k]*2.2);// a persistent canvas: canvases from newCanvas() are recycled after each render
   const keep=document.createElement('canvas');keep.width=W;keep.height=H;keep.getContext('2d').putImageData(id,0,0);out=keep;}
 }catch(e){console.warn('occlusion',e);out=null;}
 per.set(face,out);return out;
}
// V5.12 HIDDEN EYE / BROW (an eye under a hood brim, a brow under the fringe, a cap or a hand): the AI face-skin class
// is missing there. Each eye and brow is measured on its own; a hidden one gets no makeup and no reshaping (nothing is
// painted on the fabric or the hair in front of it), a half-hidden one gets a lighter touch. Normal faces measure ~1.
const featureVisCache=new WeakMap();
function featureVisibility(face){
 const seg=state.skinSeg;if(!seg?.face||!face)return null;let per=featureVisCache.get(seg);if(!per){per=new WeakMap();featureVisCache.set(seg,per);}
 if(per.has(face))return per.get(face);let out=null;
 try{const W=seg.face.width,H=seg.face.height,frac=(poly,keys)=>{const bb=boundsPx(poly,W,H,1);if(!bb)return null;const w=Math.max(2,Math.ceil(bb.x1-bb.x0)),h=Math.max(2,Math.ceil(bb.y1-bb.y0));
   const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.translate(-bb.x0,-bb.y0);m.beginPath();pathPoly(m,poly);m.closePath();m.fill();const M=m.getImageData(0,0,w,h).data,r={};
   for(const k of keys){const cv=seg[k];if(!cv){r[k]=k==='face'?1:0;continue;}const tc=newCanvas(w,h),tx=tc.getContext('2d',{willReadFrequently:true});tx.drawImage(cv,-bb.x0,-bb.y0);const F=tx.getImageData(0,0,w,h).data;let t=0,n=0;for(let i=3;i<M.length;i+=4){if(M[i]<128)continue;t+=F[i]/255;n++;}r[k]=n?t/n:(k==='face'?1:0);}
   return r;};
  out={};
  for(const sd of ['left','right']){
   const e=frac(points(face,sd==='left'?EYE_LEFT:EYE_RIGHT,W,H),['face','cover']);out['eye_'+sd]=e?clamp((e.face-.10)/.25,0,1)*clamp((.40-e.cover)/.15,0,1):1;
   const G=nativeBrowGeometry(face,sd,W,H),b=G?frac(G.polygon,['face']):null;out['brow_'+sd]=b?clamp((b.face-.12)/.25,0,1):1;
  }
 }catch(e){console.warn('visibility',e);out=null;}
 per.set(face,out);return out;
}
const EYE_LAYER_TABS=new Set(['shadow','liner','lashes','lens','eyelid','eyesize']);
function withFeatureVisibility(face,tab,fn){
 const eye=EYE_LAYER_TABS.has(tab);if(!eye&&tab!=='brow')return fn();
 const V=featureVisibility(face),cfg=face.settings?.[tab];if(!V||!cfg)return fn();
 const saved=[];
 for(const sd of ['left','right']){const g=V[(eye?'eye_':'brow_')+sd],s=cfg[sd];if(!s||!(g<.999))continue;
  const keep={};for(const k of ['enabled','intensity','size','shape','aegyo'])keep[k]=[Object.prototype.hasOwnProperty.call(s,k),s[k]];saved.push([s,keep]);
  if(g<.12)s.enabled=false;else for(const k of ['intensity','size','shape','aegyo'])if(typeof s[k]==='number')s[k]*=g;}
 try{return fn();}finally{for(const [s,keep] of saved)for(const [k,[had,v]] of Object.entries(keep)){if(had)s[k]=v;else delete s[k];}}
}
function applyFaceOcclusion(m,face,ox,oy,W,H){const A=faceOcclusionAllow(face);if(!A)return;m.save();m.setTransform(1,0,0,1,0,0);m.globalCompositeOperation='destination-in';m.drawImage(A,-ox,-oy,W,H);m.restore();}
function buildProtectionCanvas(cats,w,h,confidence){
 const c=newCanvas(w,h),ctx=c.getContext('2d'),d=ctx.createImageData(w,h);
 const hair=confidence?.[1],other=confidence?.[5];
 for(let i=0;i<cats.length;i++){
  const hProb=hair?.[i],oProb=other?.[i];
  // Defend against false positives: only confidently segmented hair / frames
  // should remove face-skin coverage. Category-only fallback is conservative.
  const block=confidence
   ? clamp(Math.max((Number(hProb)||0)-.55,(Number(oProb)||0)-.64)*3,0,1)
   : (cats[i]===1||cats[i]===5 ? .88 : 0);
  const k=i*4;d.data[k]=255;d.data[k+1]=255;d.data[k+2]=255;d.data[k+3]=Math.round(block*255);
 }
 ctx.putImageData(d,0,0);return c;
}
// Body skin (hands, arms) eroded so only confident pixels remain; cached per segmentation.
function bodyCoreMask(seg){
 if(seg.bodyCore!==undefined)return seg.bodyCore;
 const w=seg.width,h=seg.height,src=seg.body.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data,out=newCanvas(w,h),oc=out.getContext('2d'),d=oc.createImageData(w,h),r=Math.max(1,Math.round(Math.min(w,h)/220));let any=false;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let ok=src[(y*w+x)*4+3]>128;for(let dy=-r;ok&&dy<=r;dy+=r)for(let dx=-r;ok&&dx<=r;dx+=r){const xx=clamp(x+dx,0,w-1),yy=clamp(y+dy,0,h-1);if(src[(yy*w+xx)*4+3]<128)ok=false;}if(ok){const k=(y*w+x)*4;d.data[k]=d.data[k+1]=d.data[k+2]=255;d.data[k+3]=255;any=true;}}
 oc.putImageData(d,0,0);seg.bodyCore=any?keepCanvas(out):null;return seg.bodyCore;
}
// V4.35: the segmenter works at 256×256. On a wide photo a face is only a few dozen of those pixels, so
// the hair line, glasses and far cheek come out blocky and hair is kept as skin. Each face is therefore
// segmented again on a square crop of the ORIGINAL photo around it, and the result replaces the coarse
// one inside that crop with a feathered edge.
async function refineSegmentationPerFace(seg,source,generation=imageLoadGeneration,scan=detectScanToken){
 const segmenter=await ensureSkinSegmenter();if(!recognitionCurrent(source,generation,scan))return;
 const SW=state.width,SH=state.height;
 // V4.53: groups up to 16 people all get the sharper per-face skin mask (was the first 8 only)
 for(const face of state.faces.slice(0,16)){
  await yieldUI();if(!recognitionCurrent(source,generation,scan))return;
  const b=faceBounds(face.raw||face.landmarks),fw=(b.r-b.l)*SW,fh=(b.b-b.t)*SH,size=Math.max(fw,fh)*2.1;
  if(size>Math.max(SW,SH)*.85)continue;// face already large in the frame: the global pass is fine
  const cx=(b.l+b.r)/2*SW,cy=(b.t+b.b)/2*SH-fh*.12,x0=clamp(cx-size/2,0,SW),y0=clamp(cy-size/2,0,SH),x1=clamp(cx+size/2,0,SW),y1=clamp(cy+size/2,0,SH),cw=x1-x0,ch=y1-y0;if(cw<16||ch<16)continue;
  const res=Math.min(512,Math.round(Math.max(cw,ch))),crop=newCanvas(Math.max(8,Math.round(res*cw/Math.max(cw,ch))),Math.max(8,Math.round(res*ch/Math.max(cw,ch))));
  crop.getContext('2d').drawImage(state.img,x0,y0,cw,ch,0,0,crop.width,crop.height);
  let out=null;segmenter.segment(crop,result=>{const m=result.categoryMask;if(m){const conf=result.confidenceMasks?.map(mask=>new Float32Array(mask.getAsFloat32Array()));out={width:m.width,height:m.height,data:new Uint8Array(m.getAsUint8Array()),confidence:conf};}});
  if(!out||out.data.length!==out.width*out.height)continue;
  const parts={face:buildCategoryCanvas(out.data,out.width,out.height,'face'),body:buildCategoryCanvas(out.data,out.width,out.height,'body'),all:buildCategoryCanvas(out.data,out.width,out.height,'all'),protection:buildProtectionCanvas(out.data,out.width,out.height,out.confidence),cover:buildCoverCanvas(out.data,out.width,out.height,out.confidence),hair:buildHairCanvas(out.data,out.width,out.height,out.confidence),hairSoft:buildHairCanvas(out.data,out.width,out.height,out.confidence,.22,2.6)};
  // target rectangle in the global mask's pixels
  const tx=Math.floor(x0/SW*seg.width),ty=Math.floor(y0/SH*seg.height),tw=Math.max(1,Math.ceil(x1/SW*seg.width)-tx),th=Math.max(1,Math.ceil(y1/SH*seg.height)-ty),edge=Math.max(2,Math.min(tw,th)*.12);
  for(const key of ['face','body','all','protection','hair','hairSoft','cover']){
   if(!seg[key])continue;const g=seg[key].getContext('2d',{willReadFrequently:true}),gd=g.getImageData(tx,ty,tw,th),tmp=newCanvas(tw,th),tc=tmp.getContext('2d',{willReadFrequently:true});
   tc.imageSmoothingQuality='high';tc.drawImage(parts[key],0,0,tw,th);const cd=tc.getImageData(0,0,tw,th).data;
   for(let y=0;y<th;y++)for(let x=0;x<tw;x++){const f=clamp(Math.min(x,y,tw-1-x,th-1-y)/edge,0,1),k=(y*tw+x)*4;gd.data[k+3]=Math.round(gd.data[k+3]*(1-f)+cd[k+3]*f);gd.data[k]=gd.data[k+1]=gd.data[k+2]=255;}
   g.putImageData(gd,tx,ty);
  }
 }
}
async function refreshSkinSegmentation(analysis,source,generation=imageLoadGeneration,scan=detectScanToken){
 if(!state.faces.length||!recognitionCurrent(source,generation,scan))return;
 try{
  let out=null;
  const mock=location.hostname==='localhost'&&new URLSearchParams(location.search).get('test')==='1'&&window.__RAY_MAKEUP_TEST__;
  if(mock?.segment)out=await mock.segment(analysis);
  else{
   setStatus('Đang phân vùng da mặt, cổ và tay (lần đầu cần mạng)…');
   const seg=await ensureSkinSegmenter();await yieldUI();if(!recognitionCurrent(source,generation,scan))return;
   seg.segment(analysis,result=>{
    const m=result.categoryMask;if(m){const conf=result.confidenceMasks?.map(mask=>new Float32Array(mask.getAsFloat32Array()));out={width:m.width,height:m.height,data:new Uint8Array(m.getAsUint8Array()),confidence:conf};}
   });
  }
  if(!recognitionCurrent(source,generation,scan))return;
  if(!out||!out.data||out.data.length!==out.width*out.height)throw new Error('Mặt nạ phân vùng không hợp lệ');
  const next={width:out.width,height:out.height,
   face:buildCategoryCanvas(out.data,out.width,out.height,'face'),
   body:buildCategoryCanvas(out.data,out.width,out.height,'body'),
   all:buildCategoryCanvas(out.data,out.width,out.height,'all'),
   protection:buildProtectionCanvas(out.data,out.width,out.height,out.confidence),cover:buildCoverCanvas(out.data,out.width,out.height,out.confidence),
   hair:buildHairCanvas(out.data,out.width,out.height,out.confidence),hairSoft:buildHairCanvas(out.data,out.width,out.height,out.confidence,.22,2.6)};
  if(!mock?.segment){try{await yieldUI();if(!recognitionCurrent(source,generation,scan))return;await refineSegmentationPerFace(next,source,generation,scan);}catch(e){console.warn('Per-face segmentation skipped',e);}}
  if(!recognitionCurrent(source,generation,scan))return;
  state.skinSeg=next;
  state.skinSegMessage='Viền trán/thái dương quyết định vùng da mặt. AI loại tóc/kính trong viền; cổ/tay dùng phân vùng AI.';
 }catch(e){
  if(!recognitionCurrent(source,generation,scan))return;
  console.warn('Skin segmentation unavailable',e);
  state.skinSeg=null;
  state.skinSegMessage='Không tải được AI phân vùng: viền mặt chỉ là ước lượng và có thể chạm tóc/kính. Dùng Xem vùng nhuộm và bút Xóa vùng sai; mặt + cổ/tay tạm khóa.';
 }
 renderControls();scheduleRender();
}
/* =============================================================
   Beauty-app style interaction: one-tap looks and immediate feedback.
   All preview effects remain per-person and non-destructive.
   ============================================================= */
// BEGIN V4.37 FACE ADVICE
// Reads THIS face and THIS photo, then proposes a complete, gentle starting point – which look and how
// strong, which lashes, liner, blush placement, brow amount and lip style – with the reason for each.
function analyzeFace(face){
 const W=state.previewW||photo.width,H=state.previewH||photo.height,tone=photoTone(face),lm=face.raw||face.landmarks,fs=faceSizePx(face,W,H);
 // skin colour on the cheeks of the original photo
 const S=96,cv=newCanvas(S,S),cx=cv.getContext('2d',{willReadFrequently:true}),b=faceBounds(lm);cx.drawImage(state.img,b.l*state.width,b.t*state.height,(b.r-b.l)*state.width,(b.b-b.t)*state.height,0,0,S,S);
 const d=cx.getImageData(0,0,S,S).data;let R=0,G=0,B=0,n=0;
 for(const [u0,u1]of [[.14,.34],[.66,.86]])for(let j=Math.floor(S*.52);j<S*.68;j++)for(let i=Math.floor(S*u0);i<S*u1;i++){const k=(j*S+i)*4,Y=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;if(Y<tone.faceY*.6)continue;R+=d[k];G+=d[k+1];B+=d[k+2];n++;}
 if(n){R/=n;G/=n;B/=n;}else{R=G=B=tone.faceY;}
 // undertone: how much yellow there is relative to red (every skin is redder than green, so red alone says little)
 const Y=R*.2126+G*.7152+B*.0722;let yr=(G-B)/Math.max(8,R-G);
 // V4.81 undertone is read on three areas – cheeks (often flushed / red), forehead and chin – and the middle value wins,
 // so natural cheek redness no longer turns a neutral skin "cool" (rose lips and grey brows on a coral-lip face)
 try{const lmS=lm,cvS=newCanvas(8,8).getContext('2d',{willReadFrequently:true}),fwS=Math.hypot((lmS[234].x-lmS[454].x)*state.width,(lmS[234].y-lmS[454].y)*state.height),rS=Math.max(2,fwS*.035);
  const area=ids=>{let a=0,b2=0,c2=0,n2=0;for(const i of ids){const x=lmS[i].x*state.width,y=lmS[i].y*state.height;cvS.clearRect(0,0,8,8);cvS.drawImage(state.img,x-rS,y-rS,2*rS,2*rS,0,0,8,8);const dd=cvS.getImageData(0,0,8,8).data;for(let k=0;k<dd.length;k+=4){a+=dd[k];b2+=dd[k+1];c2+=dd[k+2];n2++;}}a/=n2;b2/=n2;c2/=n2;const yy=a*.2126+b2*.7152+c2*.0722;return yy>Y*.72&&yy<252?(b2-c2)/Math.max(8,a-b2):null;};
  const ys2=[yr,area([151,9,108,337]),area([199,175])].filter(v=>Number.isFinite(v));if(ys2.length===3){ys2.sort((a,b2)=>a-b2);yr=ys2[1];}}catch(e){}
 const depth=Y>172?'light':Y<112?'deep':'medium',under=yr>.48?'warm':yr<.20?'cool':'neutral';
 const eyes=['left','right'].map(side=>{const G2=eyeGeometry(face,side,W,H);if(!G2)return null;const B2=eyeBalance(face,side,W,H,G2);return {ratio:B2.ratio,open:eyeOpening(face,side,W,H,G2)/G2.width,widthPx:G2.width*(state.previewW||W)/W};}).filter(Boolean);
 const eyeRatio=eyes.length?eyes.reduce((a,e)=>a+e.ratio,0)/eyes.length:.23,eyeOpen=eyes.length?eyes.reduce((a,e)=>a+e.open,0)/eyes.length:.3,eyePx=eyes.length?eyes[0].widthPx:40;
 const shape=fs.w/Math.max(1,fs.h)>.88?'round':fs.w/Math.max(1,fs.h)<.74?'long':'oval';
 const mouthW=length(pxy(lm[61],W,H),pxy(lm[291],W,H)),lipH=length(pxy(lm[0],W,H),pxy(lm[13],W,H))+length(pxy(lm[14],W,H),pxy(lm[17],W,H)),lips=lipH/Math.max(1,mouthW)<.19?'thin':lipH/Math.max(1,mouthW)>.34?'full':'medium';
 let brow=.5;try{brow=(browLightingResponse(face,'left',W,H).nativeContrast+browLightingResponse(face,'right',W,H).nativeContrast)/2;}catch(e){}
 const light=tone.backlit>.45?'backlit':tone.faceY<95?'dim':tone.veil>22?'hazy':tone.faceY>190?'bright':'normal';
 return {tone,depth,under,yr,eyeRatio,eyeOpen,eyePx,shape,lips,brow,light,skin:[R,G,B].map(Math.round)};
}
function faceAdvice(face){
 const A=analyzeFace(face),why=[],reco={};
 // strength: a gentle 30% start, adjusted to the photo
 // V4.47: advice follows the clear one-tap level of the looks (it used to drop everything back to ~30%).
 // V4.72: the AI makeup must read at first tap – a backlit / dim / hazy photo veils the colour, so it gets a little more
 let strength=72;if(A.light==='backlit'||A.light==='dim')strength+=4;if(A.light==='hazy')strength+=3;if(A.eyePx<26)strength+=5;if(A.light==='bright')strength-=2;reco.strength=clamp(Math.round(strength),62,85);
 // look by skin depth and undertone
 // V4.47: advice picks looks that read clearly in one tap (the earlier picks were the two most natural looks).
 reco.look=A.depth==='deep'?'bronze_luxe':A.under==='warm'?'glow_coral':A.under==='cool'?'pink_crystal':'bridal_soft';
 reco.alt=A.depth==='deep'?['tea','sun']:A.under==='warm'?['peach','soft_natural']:A.under==='cool'?['doll_flush','soft_natural']:['rose_dew','aodai_coral'];
 why.push(`<b>Da:</b> ${({light:'sáng',medium:'trung bình',deep:'ngăm'})[A.depth]}, ánh ${({warm:'ấm (vàng)',cool:'lạnh (hồng)',neutral:'trung tính'})[A.under]} → hợp tông ${({bronze_luxe:'nâu đồng',aodai_coral:'cam san hô',rose_soft:'hồng dịu',soft_natural:'hồng đất tự nhiên'})[reco.look]}.`);
 // light
 if(A.light==='backlit')why.push('<b>Ánh sáng:</b> ngược sáng – mặt tối hơn nền. Bật Ánh sáng tự động cho mặt, giảm độ đậm, màu tự dịu theo ảnh.');
 else if(A.light==='dim')why.push('<b>Ánh sáng:</b> thiếu sáng – bật Ánh sáng tự động, giảm độ đậm.');
 else if(A.light==='hazy')why.push('<b>Ánh sáng:</b> ảnh mờ sương – mi, kẻ mắt, son được làm dịu theo độ mờ của ảnh.');
 else if(A.light==='bright')why.push('<b>Ánh sáng:</b> sáng mạnh – có thể đậm hơn một chút.');
 reco.autolight=A.light==='backlit'||A.light==='dim';
 // eyes → lashes & liner
 if(A.eyeOpen<.25){reco.lash='tplCluster';reco.liner='natural';why.push('<b>Mắt:</b> mí lót / mắt hẹp → mi giả cụm ngắn, kẻ sát chân mi (đuôi dài sẽ bị mí che).');}
 else if(A.eyeRatio<.185){reco.lash='tplDoll';reco.liner='classic';why.push('<b>Mắt:</b> nhỏ so với mặt → mi búp bê dài ở giữa, kẻ mảnh để mắt tròn và to hơn.');}
 else if(A.eyeOpen>.36){reco.lash='tplWispy';reco.liner='wing';why.push('<b>Mắt:</b> to tròn → mi wispy tia nhọn, kẻ đuôi ngắn để mắt dài và sắc hơn.');}
 else{reco.lash='tplCluster';reco.liner=A.shape==='round'?'wing':'classic';why.push('<b>Mắt:</b> cân đối → mi giả cụm tự nhiên, kẻ '+(A.shape==='round'?'đuôi ngắn':'mảnh')+'.');}
 // face shape → blush
 reco.blush=A.shape==='round'?'lifted':A.shape==='long'?'korean':'lifted';
 why.push(`<b>Dáng mặt:</b> ${({round:'tròn',long:'dài',oval:'trái xoan'})[A.shape]} → má hồng ${({lifted:'nâng gò má (xéo lên thái dương)',korean:'đánh ngang giữa má'})[reco.blush]}.`);
 // brows
 reco.browK=A.brow>.42?.6:A.brow<.22?1.35:1;why.push(`<b>Mày:</b> ${A.brow>.42?'đã đậm – chỉ tô nhẹ':A.brow<.22?'thưa/nhạt – tô đậm hơn':'vừa – tô vừa'}.`);
 // lips
 reco.lipLayout=A.lips==='thin'?'blur':A.lips==='full'?'full':null;why.push(`<b>Môi:</b> ${({thin:'mỏng → son tán viền cho môi đầy hơn',full:'dày → son phủ gọn trong viền',medium:'cân đối → giữ cách đánh của look'})[A.lips]}.`);
 return {A,why,reco};
}
// V4.54 "Gợi ý cho gương mặt" builds a makeup of its OWN from measurements of this face and this photo,
// using every tool (light, skin prep, primer, foundation, concealer, powder, contour, blush, highlight, Finish
// Skin, eyeshadow, liner, lashes, brows, lips, crease, lens, aegyo-sal). The result can be saved as a recipe,
// copied as a code, and recipes can be typed / pasted in and applied right here.
// V5.08 SKIN ANALYSIS BEFORE MAKEUP. Every acne spot, red mark and post-acne dark mark on the face skin is found on
// the photo (a compact patch clearly redder or darker than the skin right around it), moles stay (very dark, not
// red). The result drives the prep the AI does BEFORE colour: "Chỉnh kết cấu da" (spots, uneven tone), Finish Skin
// even-tone / repair, and a concealer dab placed on each spot (the same dabs the user can place by hand).
const skinBlemishCache=new WeakMap(),skinBlemishCacheFine=new WeakMap();
function analyzeSkinBlemishes(face,fine=false){
 if(!state.img||!face)return null;const lm=face.raw||face.landmarks,key=lm.slice(0,12).map(p=>(p.x*1e4|0)+','+(p.y*1e4|0)).join(';')+(state.skinSeg?'|s':'');
 const cache=fine?skinBlemishCacheFine:skinBlemishCache,hit=cache.get(face);if(hit&&hit.key===key&&hit.img===state.img)return hit.out;
 const T0=fine?.72:1,T1=fine?.50:.62;
 let out=null;
 try{
  const SW=state.width,SH=state.height,b=faceBounds(lm),fwFull=faceSizePx(face,SW,SH).w,sc=Math.min(1,(fine?440:380)/Math.max(1,fwFull)),W=SW*sc,H=SH*sc;
  const x0=Math.max(0,Math.floor(b.l*W)),y0=Math.max(0,Math.floor(b.t*H)),w=Math.min(Math.ceil(b.r*W),Math.round(W))-x0,h=Math.min(Math.ceil(b.b*H),Math.round(H))-y0;
  if(w>40&&h>40){
   const cv=newCanvas(w,h),cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(state.img,x0/sc,y0/sc,w/sc,h/sc,0,0,w,h);const d=cx.getImageData(0,0,w,h).data;
   // face skin only: no eyes, brows, lips, nostrils, and a margin from the face outline (hairline / jaw shadows)
   const mk=newCanvas(w,h),mc=mk.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(mc,face,W,H,x0,y0,'face');
   mc.save();mc.translate(-x0,-y0);mc.globalCompositeOperation='destination-out';mc.fillStyle='#fff';mc.strokeStyle='#fff';mc.lineJoin='round';const fw=fwFull*sc;
   // eye sockets, the whole nose with its side shadows and the philtrum are shaded by the face's own form: left out
   for(const [ids,pad] of (fine?[[EYE_LEFT,.09],[EYE_RIGHT,.09],[LIP_OUT,.022],[[...BROWS.left.top,...BROWS.left.bottom],.018],[[...BROWS.right.top,...BROWS.right.bottom],.018],[[168,193,245,128,114,217,198,209,49,48,64,98,97,2,326,327,294,278,279,429,420,437,343,357,465,417],.025]]:[[EYE_LEFT,.13],[EYE_RIGHT,.13],[LIP_OUT,.07],[[...BROWS.left.top,...BROWS.left.bottom],.08],[[...BROWS.right.top,...BROWS.right.bottom],.08],[[168,193,245,128,114,217,198,209,49,48,64,98,97,2,326,327,294,278,279,429,420,437,343,357,465,417],.07],[[2,164,0,267,37],.05]])){mc.beginPath();pathPoly(mc,points(face,ids,W,H));mc.closePath();mc.fill();mc.lineWidth=fw*pad;mc.stroke();}
   if(!fine){mc.lineWidth=fw*.22;mc.beginPath();pathPoly(mc,points(face,OVAL,W,H));mc.closePath();mc.stroke();}mc.restore();/* V5.66 the fine scan keeps its margin from the real skin edge (below), not from the mesh outline – on a turned face that line cuts through the far cheek */
   if(state.skinSeg?.hairSoft){mc.globalCompositeOperation='destination-out';mc.drawImage(state.skinSeg.hairSoft,-x0,-y0,W,H);if(fine&&state.skinSeg.protection){mc.drawImage(state.skinSeg.protection,-x0,-y0,W,H);const pr=Math.max(1,fw*.012),tc=newCanvas(w,h),tg=tc.getContext('2d',{willReadFrequently:true});tg.drawImage(state.skinSeg.protection,-x0,-y0,W,H);const pd=tg.getImageData(0,0,w,h);for(let q=3;q<pd.data.length;q+=4)pd.data[q]=pd.data[q]>140?255:0;tg.putImageData(pd,0,0);for(const [ox,oy] of [[pr,0],[-pr,0],[0,pr],[0,-pr],[pr,pr],[-pr,-pr],[pr,-pr],[-pr,pr]])mc.drawImage(tc,ox,oy);}/* glasses frames are not spots – V5.71 widened, a half-masked frame left short pieces that read as red spots */mc.globalCompositeOperation='source-over';}
   const M=mc.getImageData(0,0,w,h).data,N=w*h,Y=new Float32Array(N),RG=new Float32Array(N),K=new Float32Array(N);
   for(let i=0;i<N;i++){const k=i*4;Y[i]=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;RG[i]=d[k]-d[k+1];K[i]=M[k+3]>200?1:0;}
   if(fine){/* V5.66 margin from the outer skin edge (face outline, hairline, hair over the cheek) – eyes, brows, lips and glasses are filled in first so they add no extra margin */
    const oc=newCanvas(w,h),og=oc.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(og,face,W,H,x0,y0,'face');og.save();og.translate(-x0,-y0);og.fillStyle='#fff';
    if(state.skinSeg?.protection)og.drawImage(state.skinSeg.protection,0,0,W,H);for(const ids of [EYE_LEFT,EYE_RIGHT,LIP_OUT,[...BROWS.left.top,...BROWS.left.bottom],[...BROWS.right.top,...BROWS.right.bottom]]){og.beginPath();pathPoly(og,points(face,ids,W,H));og.closePath();og.fill();}og.restore();
    if(state.skinSeg?.hairSoft){og.globalCompositeOperation='destination-out';og.drawImage(state.skinSeg.hairSoft,-x0,-y0,W,H);}
    const oa=og.getImageData(0,0,w,h).data,O=new Float32Array(N);for(let i=0;i<N;i++)O[i]=oa[i*4+3]>200?1:0;const Oe=skinFinishBlur(O,w,h,Math.max(3,fw*.06));for(let i=0;i<N;i++)if(Oe[i]<.92)K[i]=0;}
   // local skin level: masked blur at ~3% of the face width (a spot is smaller, so it does not set its own level)
   const r=Math.max(2,fw*.03),bl=a=>{const t=new Float32Array(N);for(let i=0;i<N;i++)t[i]=a[i]*K[i];return skinFinishBlur(t,w,h,r);},Kb=skinFinishBlur(K,w,h,r),Yb=bl(Y),Rb=bl(RG);
   const score=new Float32Array(N),dark=new Float32Array(N),red=new Float32Array(N),lite=new Float32Array(N);let skinN=0,skinY=0;
   for(let i=0;i<N;i++){if(!K[i]||Kb[i]<.35)continue;const ly=Yb[i]/Kb[i],lr=Rb[i]/Kb[i];skinN++;skinY+=ly;dark[i]=(ly-Y[i])/Math.max(fine?8:10,ly*(fine?.055:.075));red[i]=(RG[i]-lr)/(fine?7.5:9);lite[i]=(Y[i]-ly)/Math.max(10,ly*.075)*.7;score[i]=Math.max(dark[i],red[i],.62*(dark[i]+red[i]),lite[i]);}
   if(fine){
    const rw=Math.max(2,Math.round(fw*.010)),cand=[];
    for(let y=rw;y<h-rw;y++)for(let x=rw;x<w-rw;x++){const i=y*w+x;const sc0=score[i];if(sc0<T0||!K[i]||Kb[i]<.6)continue;/* a shadow at the edge of the skin (hair, jaw) is not a spot */let mx=true;
     for(let dy=-rw;dy<=rw&&mx;dy++)for(let dx=-rw;dx<=rw;dx++){if(!dx&&!dy)continue;if(score[i+dy*w+dx]>sc0){mx=false;break;}}if(mx)cand.push(i);}
    cand.sort((a,b)=>score[b]-score[a]);const fineSpots=[],R2=rw*2,taken=[];
    for(const i of cand){const x=i%w,y=(i/w)|0;if(taken.some(q=>Math.hypot(q.x-x,q.y-y)<rw*1.4))continue;const pk=score[i];
     if(lite[i]>=Math.max(dark[i],red[i]))continue; // a highlight / shine, not a spot
     {const d2=rw*2,S=(dx,dy)=>{const xx=clamp(x+dx,0,w-1),yy=clamp(y+dy,0,h-1);return score[yy*w+xx];};let line=false;
      for(const [ax,ay] of [[1,0],[0,1],[.707,.707],[.707,-.707]]){const along=Math.min(S(Math.round(ax*d2),Math.round(ay*d2)),S(-Math.round(ax*d2),-Math.round(ay*d2))),across=Math.max(S(Math.round(-ay*d2),Math.round(ax*d2)),S(Math.round(ay*d2),Math.round(-ax*d2)));if(along>pk*.55&&across<pk*.35){line=true;break;}}
      if(line)continue;}
     {/* V5.38 loose hair strands over the cheek: many much darker pixels around the spot are hair, not a mark */const ly=Math.max(Yb[i]/Math.max(.01,Kb[i]),skinY/Math.max(1,skinN)*.92)/* hair the segmenter missed lowers the local mean itself */,R=rw*3;let n=0,dk=0;for(let dy=-R;dy<=R;dy+=2)for(let dx=-R;dx<=R;dx+=2){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h||dx*dx+dy*dy>R*R)continue;n++;if(Y[yy*w+xx]<ly*.76)dk++;}if(n&&dk/n>.08)continue;}
     if(dark[i]>3.2&&red[i]<.6)continue; // a mole stays
     {/* V5.71 the edge of a shade (smile bulge, jaw, nose side) is not a spot: a spot has skin of the same light on both sides, an edge one side darker */const ly0=Yb[i]/Math.max(.01,Kb[i]),dY=Math.max(1,ly0-Y[i]),R3=rw*3,L=(xx,yy)=>{xx=clamp(xx,0,w-1);yy=clamp(yy,0,h-1);const j=yy*w+xx;return Kb[j]>.2?Yb[j]/Kb[j]:ly0;};let edge=false;for(const [ax,ay] of [[1,0],[0,1],[.707,.707],[.707,-.707]]){const a=L(x+Math.round(ax*R3),y+Math.round(ay*R3)),b=L(x-Math.round(ax*R3),y-Math.round(ay*R3));if(Math.abs(a-b)>dY*.55&&Y[i]>=Math.min(a,b)-.35*dY){edge=true;break;}}if(edge&&red[i]<1.2)continue;}/* a spot is darker than BOTH sides */
     {/* V5.71 a thin line through the spot (glasses rim, hair strand – often outside the mask, so the photo itself is read): dark on both ends along one direction, skin-light across it */const ly0=Yb[i]/Math.max(.01,Kb[i]),dY=Math.max(4,ly0-Y[i]),R2l=Math.max(2,rw*2),YY=(xx,yy)=>Y[clamp(yy,0,h-1)*w+clamp(xx,0,w-1)];let line=false;for(const [ax,ay] of [[1,0],[0,1],[.707,.707],[.707,-.707],[.924,.383],[.383,.924],[.924,-.383],[.383,-.924]]){const dx=Math.round(ax*R2l),dy=Math.round(ay*R2l),along=Math.max(YY(x+dx,y+dy),YY(x-dx,y-dy)),across=Math.min(YY(x-dy,y+dx),YY(x+dy,y-dx));if(along<ly0-.45*dY&&across>ly0-.30*dY){line=true;break;}}if(line)continue;}
     let A=0;for(let dy=-R2;dy<=R2;dy++)for(let dx=-R2;dx<=R2;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;if(score[yy*w+xx]>=pk*.5&&dx*dx+dy*dy<=R2*R2)A++;}
     const r0=Math.sqrt(A/Math.PI);if(r0<fw*.0060&&pk<1.6)continue;/* a pore or fine texture is smaller (and fainter) than a spot */const r=clamp(r0,fw*.004,fw*.02);taken.push({x,y});fineSpots.push({x:(x0+x)/sc,y:(y0+y)/sc,r:r/sc,strength:pk,red:red[i]>dark[i],rd:Math.round(red[i]*100)/100,dk:Math.round(dark[i]*100)/100});}
    let v0=0;const mY0=skinY/Math.max(1,skinN);for(let i=0;i<N;i+=3){if(!K[i]||Kb[i]<.35)continue;const ly=Yb[i]/Kb[i];v0+=(ly-mY0)*(ly-mY0);}
    const sd0=Math.sqrt(v0/Math.max(1,skinN/3))/Math.max(30,mY0);
    out={spots:fineSpots.slice(0,400),count:fineSpots.length,severity:clamp((fineSpots.length-4)/26,0,1),tone:clamp((sd0-.05)/.10,0,1)};
    cache.set(face,{key,img:state.img,out});return out;
   }
   // connected spots
   const seen=new Uint8Array(N),spots=[],minA=Math.max(2,Math.PI*Math.pow(fw*.0035,2)),maxA=Math.PI*Math.pow(fw*.018,2);
   for(let i=0;i<N;i++){if(seen[i]||score[i]<T0)continue;const q=[i];seen[i]=1;let A=0,sx=0,sy=0,pk=0,dk=0,rd=0,lt=0,minx=1e9,maxx=-1,miny=1e9,maxy=-1;
    while(q.length){const j=q.pop(),x=j%w,y=(j/w)|0;A++;sx+=x;sy+=y;pk=Math.max(pk,score[j]);dk=Math.max(dk,dark[j]);rd=Math.max(rd,red[j]);lt=Math.max(lt,lite[j]);minx=Math.min(minx,x);maxx=Math.max(maxx,x);miny=Math.min(miny,y);maxy=Math.max(maxy,y);
     for(const n of [x>0?j-1:-1,x<w-1?j+1:-1,y>0?j-w:-1,y<h-1?j+w:-1])if(n>=0&&!seen[n]&&score[n]>=T1){seen[n]=1;q.push(n);}}
    if(A<minA||A>maxA)continue;const ext=Math.max(maxx-minx+1,maxy-miny+1);if(ext>Math.sqrt(A)*3.2)continue;// a line (wrinkle, hair) is not a spot
    const mole=dk>3.2&&rd<.6&&A<Math.PI*Math.pow(fw*.012,2);if(mole)continue;
    // a light spot (whitehead) only when small – larger light patches are highlights / shine
    if(lt>=Math.max(dk,rd)&&A>Math.PI*Math.pow(fw*.011,2))continue;
    spots.push({x:(x0+sx/A)/sc,y:(y0+sy/A)/sc,r:Math.sqrt(A/Math.PI)/sc,strength:pk,red:rd>dk});}
   spots.sort((a,c)=>c.strength-a.strength);
   // tone unevenness: spread of the local skin level (blotches) relative to the mean
   let v=0;const mY=skinY/Math.max(1,skinN);for(let i=0;i<N;i+=3){if(!K[i]||Kb[i]<.35)continue;const ly=Yb[i]/Kb[i];v+=(ly-mY)*(ly-mY);}
   const toneSd=Math.sqrt(v/Math.max(1,skinN/3))/Math.max(30,mY),count=spots.length;
   out={spots:spots.slice(0,fine?400:140),count,severity:clamp((count-4)/26,0,1),tone:clamp((toneSd-.05)/.10,0,1)};
  }
 }catch(e){console.warn('skin analysis',e);out=null;}
 cache.set(face,{key,img:state.img,out});return out;
}
// concealer dabs for the detected spots, added to the person's own dabs (no duplicates)
function spotConcealerDab(face,sp){const fw=faceSizePx(face,state.width,state.height).w,p=skinLocalCoordinates(face,state.width,state.height,sp.x,sp.y);
 if(!Number.isFinite(p.s)||!Number.isFinite(p.t)||Math.abs(p.s)>20||Math.abs(p.t)>20)return null;return {s:p.s,t:p.t,size:Math.round(clamp(sp.r*2/fw*100*3.0,2.8,10)*10)/10,mode:'add'};}
// V5.35 VÙNG KHÓ: between the brows, the philtrum, the mouth corners and the chin are often darker or redder than the
// cheek (a cluster of small spots, a shadow, a dark rim). Where they are, a soft dab the size of the zone evens them
// out – what a makeup artist does with concealer before the look.
function difficultZoneDabs(face,redOnly=false){
 const out=[];if(!state.img||!face)return out;
 try{const lm=face.raw||face.landmarks,SW=state.width,SH=state.height,fw=faceSizePx(face,SW,SH).w,P=i=>pxy(lm[i],SW,SH),mid=(a,b,t=.5)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  const sc=Math.min(1,260/Math.max(1,fw)),cv=newCanvas(Math.max(1,Math.round(SW*sc)),Math.max(1,Math.round(SH*sc))),cx=cv.getContext('2d',{willReadFrequently:true});
  const stat=(c,r)=>{const x0=Math.max(0,Math.floor((c.x-r)*sc)),y0=Math.max(0,Math.floor((c.y-r)*sc)),w=Math.max(1,Math.ceil(2*r*sc)),h=w;cx.clearRect(0,0,w,h);cx.drawImage(state.img,x0/sc,y0/sc,w/sc,h/sc,0,0,w,h);const d=cx.getImageData(0,0,w,h).data;let Y=0,R=0,n=0;const rr=(w/2)*(w/2);for(let y=0;y<h;y++)for(let x=0;x<w;x++){if((x-w/2)**2+(y-h/2)**2>rr)continue;const k=(y*w+x)*4,yy=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;if(yy<25||yy>245)continue;Y+=yy;R+=d[k]-d[k+1];n++;}return n?{Y:Y/n,R:R/n}:null;};
  const cheeks=[stat(mid(P(50),P(123),.4),fw*.05),stat(mid(P(280),P(352),.4),fw*.05)].filter(Boolean);if(!cheeks.length)return out;
  const ref={Y:cheeks.reduce((a,c)=>a+c.Y,0)/cheeks.length,R:cheeks.reduce((a,c)=>a+c.R,0)/cheeks.length};
  const out2=(p,dir,k)=>({x:p.x+dir.x*k,y:p.y+dir.y*k}),mc=mid(P(61),P(291)),toOut=q=>{const dx=q.x-mc.x,dy=q.y-mc.y,L=Math.hypot(dx,dy)||1;return {x:dx/L,y:dy/L};};
  const Z=[{c:mid(P(9),P(168),.35),r:fw*.050,form:true},{c:mid(P(164),P(0),.5),r:fw*.034},{c:out2(P(61),toOut(P(61)),fw*.028),r:fw*.030},{c:out2(P(291),toOut(P(291)),fw*.028),r:fw*.030}];/* the chin is left to the spot finder: its ring takes the lip and jaw shadow and greys a natural chin */
  for(const z of Z){const st=stat(z.c,z.r);if(!st)continue;const dark=(ref.Y-st.Y)/Math.max(10,ref.Y),red=(st.R-ref.R)/14,k=z.form||redOnly?red/1.3:Math.max(dark/.10,red);if(k<1)continue;
   const p=skinLocalCoordinates(face,SW,SH,z.c.x,z.c.y);if(!Number.isFinite(p.s)||!Number.isFinite(p.t))continue;out.push({s:p.s,t:p.t,size:Math.round(clamp(z.r*2/fw*100*1.15,2,25)*10)/10,mode:'add'});}
 }catch(e){console.warn('difficult zones',e);}
 return out;
}
// V5.76 acne skin = many spots AND some truly red ones (shadows at glasses / a blurry hairline are dark, not red); used by the AI and by every look
function acneSkinFrom(face,B){return !!B&&(B.spots.filter(sp=>sp.strength>=1.3).length>=7||B.spots.filter(sp=>sp.strength>=1.0).length>=14)&&B.spots.filter(sp=>sp.strength>=1.0&&(sp.rd??0)>=.75).length>=(faceWearsGlasses(face)?5:3);}
function isAcneSkin(face){try{return acneSkinFrom(face,analyzeSkinBlemishes(face,true));}catch(e){return false;}}
function blemishConcealerEdits(face,existing,fine=false){
 /* fine==='ai': the automatic makeup keeps to the clearer spots and smaller dabs (a wide chin / jaw shadow stays) */const auto=fine==='ai';fine=!!fine;
 const existing0=existing;const B=analyzeSkinBlemishes(face,fine);if(!B||!B.spots.length)return existing||[];
 // V5.66 an acne-prone face (many clear red / dark spots) gets every spot covered, as an artist dabs each one; a clean
 // face keeps the strict threshold (its freckles and texture are not dabbed away)
 const acne=auto&&acneSkinFrom(face,B);/* V5.71 a gold rim's corners can still read as a few red spots *//* V5.66 acne skin = many spots AND some truly red ones (shadows at glasses / a blurry hairline are dark, not red) */if(auto)face.__acneSkin=acne;
 const spots=fine?B.spots.filter(sp=>sp.strength>=(auto?(acne?1.0:1.5):.9)).slice(0,auto?(acne?90:45):90):B.spots;
 if(fine)for(const e of difficultZoneDabs(face,auto)){/* the automatic makeup evens a zone only when it is red (a dark smile line or chin shadow is the face's form) */if(!(existing||[]).some(q=>q.mode!=='erase'&&Math.hypot(q.s-e.s,q.t-e.t)<.01))(existing=(existing||[]).slice()).push(e);}
 const out=(existing||[]).slice(),fw=faceSizePx(face,state.width,state.height).w;
 for(const sp of spots){if(out.length>=1100)break;const p=skinLocalCoordinates(face,state.width,state.height,sp.x,sp.y);
  if(!Number.isFinite(p.s)||!Number.isFinite(p.t)||Math.abs(p.s)>20||Math.abs(p.t)>20)continue;
  if(out.some(e=>Math.hypot(e.s-p.s,e.t-p.t)<.012))continue;
  out.push({s:p.s,t:p.t,size:fine?Math.round(clamp(sp.r*2/fw*100*(auto?(face.__acneSkin?2.8:2.4):3.0),2.6,auto?(face.__acneSkin?7:6):10)*10)/10:Math.round(clamp(sp.r*2/fw*100*1.7,2,6)*10)/10,mode:'add'});}
 // V5.85 no AI dab on the client's own brow: a tattooed / powdered brow reaches past the detected brow outline, and a
 // dab there cut its head off in a hard line with a light rim under it. Dabs touching the brow (outline grown by about
 // the brow's height, more at the head) are dropped; dabs placed by hand stay.
 if(auto){try{const W=state.width,H=state.height,F=faceFrame(face,W,H),kept=new Set(existing0||[]),guards=['left','right'].map(side=>{const poly=points(face,[...BROWS[side].top,...BROWS[side].bottom],W,H),top=points(face,BROWS[side].top,W,H),bot=points(face,BROWS[side].bottom,W,H);const h=top.reduce((a,p,j)=>a+Math.hypot(p.x-bot[bot.length-1-j].x,p.y-bot[bot.length-1-j].y),0)/top.length;return {poly,h:Math.max(4,h)};});
  const dist=(P,poly)=>{let inside=false,d=1e9;for(let a=0,b=poly.length-1;a<poly.length;b=a++){const A=poly[a],B2=poly[b];if((A.y>P.y)!==(B2.y>P.y)&&P.x<(B2.x-A.x)*(P.y-A.y)/(B2.y-A.y)+A.x)inside=!inside;const vx=B2.x-A.x,vy=B2.y-A.y,t=clamp(((P.x-A.x)*vx+(P.y-A.y)*vy)/Math.max(1e-6,vx*vx+vy*vy),0,1);d=Math.min(d,Math.hypot(P.x-A.x-vx*t,P.y-A.y-vy*t));}return inside?0:d;};
  return out.filter(e=>{if(kept.has(e)||e.mode==='erase')return true;const P=fromF(F,e.s*F.em,e.t*F.em),r=(Number(e.size)||3)/100*fw/2;return !guards.some(g=>dist(P,g.poly)<g.h*1.1+r);});}catch(e){console.warn('brow dab guard',e);}}
 return out;
}
// prep values the AI uses on a skin with spots / uneven tone
function applyBlemishPrep(s,B,col=1){
 if(!B)return null;const sev=Math.max(B.severity,B.tone*.35);if(!(B.count>=5||sev>.2))return null;
 const k=Math.max(sev,clamp(B.count/12,0,.5));
 Object.assign(s.skintexture,{enabled:true,intensity:Math.round(Math.max(Number(s.skintexture.intensity)||0,48+40*k)),blemishes:Math.round(Math.max(Number(s.skintexture.blemishes)||0,58+38*k)),uneven:Math.round(Math.max(Number(s.skintexture.uneven)||0,30+45*Math.max(k,B.tone))),pores:Math.round(Math.max(Number(s.skintexture.pores)||0,26+34*k)),texture:Math.round(clamp(Math.max(Number(s.skintexture.texture)||85,88)-6*k,84,96)),preserveMoles:true,preserveFreckles:true});
 if(s.finish){s.finish.evenTone=Math.round(Math.max(Number(s.finish.evenTone)||0,58+34*k));s.finish.repair=Math.round(Math.max(Number(s.finish.repair)||0,62+30*k));}
 s.concealer.spot=Math.max(Number(s.concealer.spot??85),88);s.concealer.enabled=true;
 if(B.count>=18||sev>.40)s.concealer.blemishSmooth=Math.round(clamp(10+26*k,0,30));/* V5.62 only clearly acne-prone skin, and lighter *//* V5.54 clearly acne-prone skin: a moderate blemish-band smoothing (pores kept) */
 if(Number(s.foundation.intensity)>0)s.foundation.coverage=Math.round(Math.min(78,(Number(s.foundation.coverage)||40)+14*k));
 return k;
}
function faceSkinMetrics(face){
 const lm=face.raw||face.landmarks,b=faceBounds(lm),S=128,cv=newCanvas(S,S),cx=cv.getContext('2d',{willReadFrequently:true});
 cx.drawImage(state.img,b.l*state.width,b.t*state.height,(b.r-b.l)*state.width,(b.b-b.t)*state.height,0,0,S,S);const d=cx.getImageData(0,0,S,S).data;
 const P=i=>lm[i],mix=(a,c,t)=>({x:a.x+(c.x-a.x)*t,y:a.y+(c.y-a.y)*t});
 const patch=(p,rad=5)=>{const x0=Math.round((p.x-b.l)/(b.r-b.l)*S),y0=Math.round((p.y-b.t)/(b.b-b.t)*S);let R=0,G=0,B=0,n=0;const ys=[];
  for(let y=y0-rad;y<=y0+rad;y++)for(let x=x0-rad;x<=x0+rad;x++){if(x<0||y<0||x>=S||y>=S)continue;const k=(y*S+x)*4;R+=d[k];G+=d[k+1];B+=d[k+2];ys.push(d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722);n++;}
  if(!n)return {R:150,G:120,B:110,Y:128,sd:0,ys:[]};R/=n;G/=n;B/=n;const Y=R*.2126+G*.7152+B*.0722,sd=Math.sqrt(ys.reduce((a,v)=>a+(v-Y)*(v-Y),0)/n);return {R,G,B,Y,sd,ys};};
 const cheekL=patch(P(50),6),cheekR=patch(P(280),6),underL=patch(mix(P(145),P(50),.32),3),underR=patch(mix(P(374),P(280),.32),3),forehead=patch(P(151),6),nose=patch(P(4),3);
 const cheekY=(cheekL.Y+cheekR.Y)/2,underY=(underL.Y+underR.Y)/2,cr=(cheekL.R+cheekR.R)/2,cg=(cheekL.G+cheekR.G)/2,cb=(cheekL.B+cheekR.B)/2;
 const dark=clamp((cheekY-underY)/Math.max(30,cheekY)*5.5,0,1),redness=clamp(((cr-cg)/Math.max(30,cheekY)-.30)/.28,0,1),sallow=clamp(((cg-cb)/Math.max(30,cheekY)-.16)/.18,0,1);
 const bright=[...forehead.ys,...nose.ys],hiCut=Math.min(248,cheekY*1.28),shine=clamp((bright.filter(v=>v>hiCut).length/Math.max(1,bright.length)-.04)*2.2,0,1);
 const uneven=clamp(((cheekL.sd+cheekR.sd)/2/Math.max(30,cheekY)-.05)/.10,0,1);
 // turned faces: the far cheek / under-eye samples may fall on hair or background – trust them less
 const eL=Math.hypot(P(33).x-P(133).x,P(33).y-P(133).y),eR=Math.hypot(P(263).x-P(362).x,P(263).y-P(362).y),front=clamp((Math.min(eL,eR)/Math.max(1e-6,Math.max(eL,eR))-.45)/.4,0,1),t=.35+.65*front;
 return {dark:dark*t,redness:redness*t,sallow:sallow*t,shine:shine*(.6+.4*front),uneven:uneven*t,cheekY,front};
}
// V4.61 professional consultation. What a makeup artist checks before touching the face: personal colour
// (skin undertone + hair + iris + their contrast → colour season), face shape (forehead / cheekbone / jaw /
// length → 6 shapes), eye spacing and canthal tilt, lid space, nose width, lip balance, and which feature
// to make the focus. All measured on this photo; cached per face.
const proAnalysisCache=new WeakMap();
function proHairSample(face){
 const seg=state.skinSeg,lm=face.raw||face.landmarks,b=faceBounds(lm),fw=b.r-b.l,fh=b.b-b.t;
 const x0=clamp(b.l-fw*.35,0,1),x1=clamp(b.r+fw*.35,0,1),y0=clamp(b.t-fh*.45,0,1),y1=clamp(b.b+fh*.05,0,1);if(x1-x0<.01||y1-y0<.01)return null;
 const cw=96,ch=Math.max(8,Math.min(160,Math.round(96*(y1-y0)*state.height/((x1-x0)*state.width)))),ic=newCanvas(cw,ch).getContext('2d',{willReadFrequently:true});
 ic.drawImage(state.img,x0*state.width,y0*state.height,(x1-x0)*state.width,(y1-y0)*state.height,0,0,cw,ch);const d=ic.getImageData(0,0,cw,ch).data;let m=null;
 if(seg?.hair){const mx=newCanvas(cw,ch).getContext('2d',{willReadFrequently:true});mx.drawImage(seg.hair,x0*seg.hair.width,y0*seg.hair.height,(x1-x0)*seg.hair.width,(y1-y0)*seg.hair.height,0,0,cw,ch);m=mx.getImageData(0,0,cw,ch).data;}
 const px=[];for(let i=0;i<cw*ch;i++){const k=i*4;if(m?m[k+3]<150:Math.floor(i/cw)>ch*.18)continue;px.push([d[k],d[k+1],d[k+2],d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722]);}
 if(px.length<25)return null;px.sort((a,c)=>a[3]-c[3]);const use=px.slice(Math.floor(px.length*.08),Math.ceil(px.length*.75)),n=use.length;
 const rgb=[0,1,2].map(ch2=>use.reduce((a,v)=>a+v[ch2],0)/n);return {rgb,Y:rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722,fromMask:!!m};
}
function proIrisSample(face){
 const lm=face.landmarks;if(!lm||lm.length<478)return null;const W=state.width,H=state.height,out=[];
 for(const ids of [[468,469,470,471,472],[473,474,475,476,477]]){const c={x:lm[ids[0]].x*W,y:lm[ids[0]].y*H},r=ids.slice(1).reduce((a,i)=>a+Math.hypot(lm[i].x*W-c.x,lm[i].y*H-c.y),0)/4;if(!(r>2))continue;
  const S=32,cx=newCanvas(S,S).getContext('2d',{willReadFrequently:true});cx.drawImage(state.img,c.x-r,c.y-r,2*r,2*r,0,0,S,S);const d=cx.getImageData(0,0,S,S).data;
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const dx=(x+.5)/S*2-1,dy=(y+.5)/S*2-1,q=Math.hypot(dx,dy);if(q<.42||q>.85||dy<-.45)continue;const k=(y*S+x)*4,Y=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;if(Y>200)continue;out.push([d[k],d[k+1],d[k+2],Y]);}}
 if(out.length<12)return null;const n=out.length,rgb=[0,1,2].map(ch=>out.reduce((a,v)=>a+v[ch],0)/n),Y=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
 const type=Y<58?'dark':Y>75&&(rgb[2]>rgb[0]*.95||rgb[1]>rgb[0]*1.02)?'light':'brown';return {rgb,Y,type};
}
function proFaceAnalysis(face){
 const key=finishFaceSignature(face)+'|'+(state.img?finishImageIds.get(state.img)||0:0)+'|'+(state.skinSeg?1:0)+'|'+(face.seasonChoice||'auto');let hit=proAnalysisCache.get(face);if(hit&&hit.key===key)return hit;
 const A=analyzeFace(face);let M;try{M=faceSkinMetrics(face);}catch(e){M={dark:.2,redness:.2,sallow:.2,shine:.1,uneven:.2,cheekY:150,front:1};}
 const lm=face.raw||face.landmarks,Wp=state.width,Hp=state.height,P=i=>({x:lm[i].x*Wp,y:lm[i].y*Hp}),dist=(i,j)=>{const a=P(i),c=P(j);return Math.hypot(a.x-c.x,a.y-c.y);};
 const fore=dist(54,284),cheek=dist(234,454),jaw=dist(172,397),len=dist(10,152),foreR=fore/cheek,jawR=jaw/cheek,lenR=len/cheek;
 const frontal=(M.front??1)>=.55;let shape6='oval';
 if(!frontal)shape6='oval';else if(lenR>1.32)shape6='long';else if(jawR>.84&&lenR<1.25)shape6='square';else if(lenR<1.14)shape6='round';else if(foreR>.88&&jawR<.77)shape6='heart';else if(foreR<.80&&jawR<.78)shape6='diamond';
 // eyes: spacing, canthal tilt, size, lid space
 const eyeWL=dist(33,133),eyeWR=dist(263,362),eyeW=(eyeWL+eyeWR)/2,inter=dist(133,362),spacing=inter/Math.max(1,eyeW);
 const h0=P(133),h1=P(362),hl=Math.hypot(h1.x-h0.x,h1.y-h0.y)||1,hx=(h1.x-h0.x)/hl,hy=(h1.y-h0.y)/hl,nx=hy,ny=-hx;
 const tiltOf=(outer,inner,dir)=>{const o=P(outer),i=P(inner),vx=o.x-i.x,vy=o.y-i.y;return Math.atan2(vx*nx+vy*ny,(vx*hx+vy*hy)*dir)*180/Math.PI;};
 const tilt=(tiltOf(33,133,-1)+tiltOf(263,362,1))/2,eyeSpacing=!frontal?'balanced':spacing>1.45?'wide':spacing<1.15?'close':'balanced',eyeTilt=!frontal?'neutral':tilt<4?'down':tilt>11?'up':'neutral';
 const hooded=A.eyeOpen<.26,browGap=(dist(105,159)+dist(334,386))/2/Math.max(1,eyeW),lowBrow=frontal&&browGap<.55;
 const noseW=dist(129,358),noseR=noseW/Math.max(1,inter),noseWide=frontal&&noseR>1.32;
 const n4=P(4),c0=P(234),c1=P(454),yaw=((n4.x-(c0.x+c1.x)/2)*hx+(n4.y-(c0.y+c1.y)/2)*hy)/Math.max(1,cheek);// <0: turned to image-left (left eye is the far one)
 const upper=dist(0,13),lower=dist(14,17),lipRatio=lower/Math.max(1,upper),thinUpper=lipRatio>2.0;
 // personal colour
 const hair=proHairSample(face),iris=proIrisSample(face),skinY=A.skin?A.skin[0]*.2126+A.skin[1]*.7152+A.skin[2]*.0722:150;
 const hairY=hair?hair.Y:skinY*.4,contrast=clamp((skinY-Math.min(hairY,iris?iris.Y:hairY))/Math.max(60,skinY),0,1),contrastLevel=contrast>.68?'high':contrast<.45?'low':'medium';
 let season;const u=A.under;
 if(u==='warm')season=(A.depth==='light'||contrastLevel==='low')&&A.depth!=='deep'?'spring':'autumn';
 else if(u==='cool')season=contrastLevel==='high'?'winter':'summer';
 // V4.76 a neutral skin is read by which way it leans (yellow/red of the cheek): almost every Asian face has dark hair
 // and eyes, so "high contrast" alone used to send all of them to winter (black wing, berry lip) – a pro reads the skin
 else{const sk=A.skin&&A.skin.length===3?A.skin:[200,160,140],yr=Number.isFinite(A.yr)?A.yr:(sk[1]-sk[2])/Math.max(8,sk[0]-sk[1]);season=contrastLevel==='high'?(yr>=.30?(A.depth==='deep'?'autumn':'spring'):yr>=.22?(A.depth==='deep'?'autumn':'summer')/* V5.42 a neutral skin only a little short of warm is not winter */:'winter'):A.depth==='deep'?'autumn':A.depth==='light'?'summer':'spring';}
 const autoSeason=season;if(SEASON_PALETTES[face.seasonChoice])season=face.seasonChoice;
 // focus: one feature leads
 const bigEyes=frontal&&A.eyeRatio>.235&&A.eyeOpen>.30,smallEyes=(frontal&&A.eyeRatio<.19)||hooded;
 const focus=A.lips==='full'&&!smallEyes?'lips':smallEyes||A.lips==='thin'?'eyes':bigEyes?'lips':'balanced';
 hit={key,A,M,frontal,yaw,eyeW,autoSeason,shape6,ratios:{foreR,jawR,lenR},eyeSpacing,eyeTilt,tilt,spacing,hooded,lowBrow,browGap,noseWide,noseR,lipRatio,thinUpper,hair,iris,contrast,contrastLevel,season,focus};
 proAnalysisCache.set(face,hit);return hit;
}
// V4.79 FACE STRUCTURE: read the bone structure like a makeup artist, from the 3D face mesh (MediaPipe gives every
// landmark a depth). Each score is 0..1 against the spread measured on real photos; depth-based scores fade out on a
// turned face, where the mesh depth is less reliable.
const faceStructCache=new WeakMap();
function faceStructure(face){
 const key=finishFaceSignature(face)+'|'+(state.img?finishImageIds.get(state.img)||0:0);const hit=faceStructCache.get(face);if(hit&&hit.key===key)return withStructOverride(face,hit.v);
 const lm=face.raw||face.landmarks,Wp=state.width,Hp=state.height,P=i=>({x:lm[i].x*Wp,y:lm[i].y*Hp,z:(lm[i].z||0)*Wp}),d=(i,j)=>{const a=P(i),b=P(j);return Math.hypot(a.x-b.x,a.y-b.y);};
 const fw=Math.max(1,d(234,454)),len=Math.max(1,d(10,152)),inter=Math.max(1,d(133,362)),mw=Math.max(1,d(61,291)),z=i=>P(i).z,hasZ=lm[4]&&Number.isFinite(lm[4].z)&&lm[4].z!==0;
 const n4=P(4),c0=P(234),c1=P(454),e0=P(133),e1=P(362),el=Math.hypot(e1.x-e0.x,e1.y-e0.y)||1,hx=(e1.x-e0.x)/el,hy=(e1.y-e0.y)/el;
 const yaw=((n4.x-(c0.x+c1.x)/2)*hx+(n4.y-(c0.y+c1.y)/2)*hy)/fw,wz=hasZ?clamp(1-(Math.abs(yaw)-.15)/.2,0,1):0,C=(v,a,b)=>clamp((v-a)/(b-a),0,1);
 const bridge=((z(133)+z(362))/2-z(6))/inter,nasion=((z(133)+z(362))/2-z(168))/inter,bIdx=.6*bridge+.4*nasion,tip=((z(234)+z(454))/2-z(4))/fw;
 const cheekZ=((z(117)+z(346))/2-(z(205)+z(425))/2)/fw,eyeDepth=((z(159)+z(386))/2-(z(105)+z(334))/2)/inter;
 const mid=Math.hypot((P(33).x+P(263).x)/2-(P(61).x+P(291).x)/2,(P(33).y+P(263).y)/2-(P(61).y+P(291).y)/2)/len,chin=d(17,152)/len,noseLen=d(168,2)/len,noseR=d(129,358)/inter;
 const jawR=d(172,397)/fw,temple=d(54,284)/fw,phLen=d(2,0)/len,lipMid=(P(13).y+P(14).y)/2,mc=((P(61).y+P(291).y)/2-lipMid)/mw;
 const v={yaw,wz,raw:{bIdx,tip,cheekZ,eyeDepth,mid,chin,noseLen,noseR,jawR,temple,phLen,mc},
  lowBridge:C(.548-bIdx,0,.045)*wz,highBridge:C(bIdx,.565,.595)*wz,flat:C(.715-tip,0,.035)*wz,
  highCheek:C(.045-cheekZ,0,.03)*wz,fullCheek:C(cheekZ,.07,.095)*wz,deepSet:C(eyeDepth,.29,.35)*wz,fullLid:C(.17-eyeDepth,0,.05)*wz,
  longMid:C(mid,.40,.43),shortMid:C(.37-mid,0,.02),longChin:C(chin,.185,.215),shortChin:C(.155-chin,0,.02),longNose:C(noseLen,.335,.36),
  wideNose:C(noseR,1.26,1.34),wideJaw:C(jawR,.80,.83),wideFore:C(temple,.89,.92),downMouth:C(mc,.02,.06),longPhil:C(phLen,.085,.10)};
 faceStructCache.set(face,{key,v});return withStructOverride(face,v);
}
// V4.80 the user can correct what the AI read ("Gò má cao" on/off …); a correction always wins over the measurement
const STRUCT_PAIRS={highCheek:'fullCheek',fullCheek:'highCheek',longChin:'shortChin',shortChin:'longChin',longMid:'shortMid',shortMid:'longMid',deepSet:'fullLid',fullLid:'deepSet',lowBridge:'highBridge'};
function withStructOverride(face,v){const o=face.structOverride;if(!o)return v;const r={...v};for(const [k,val]of Object.entries(o))if(k in r)r[k]=val;return r;}
const STRUCT_CHIPS=[['highCheek','Gò má cao'],['lowBridge','Sống mũi thấp'],['fullCheek','Má bầu'],['flat','Mặt ít khối'],['longMid','Trung đình dài'],['wideJaw','Hàm rộng'],['wideNose','Cánh mũi rộng'],['longChin','Cằm dài'],['shortChin','Cằm ngắn'],['downMouth','Khóe miệng trễ'],['deepSet','Mắt sâu'],['fullLid','Mí mắt dày']];
function toggleStructure(k){
 const face=selectedFace();if(!face)return;const S=faceStructure(face),on=S[k]>=.4;face.structOverride={...(face.structOverride||{})};face.structOverride[k]=on?0:1;if(!on&&STRUCT_PAIRS[k])face.structOverride[STRUCT_PAIRS[k]]=0;
 if(face.look?.id===ADVICE_LOOK_ID)applyFaceAdvice(face.look.strength);else renderLooks();
 setStatus((on?'Đã bỏ':'Đã đánh dấu')+' “'+(STRUCT_CHIPS.find(x=>x[0]===k)||[k,k])[1]+'” – AI dựng lại tạo khối, má, mày theo khung mặt bạn chỉnh.');
}
const STRUCT_NOTES={
 lowBridge:['sống mũi thấp','tối mềm hai bên sống mũi và hốc giữa mày–khóe mắt, bắt sáng một đường dọc sống mũi → mũi cao, thẳng hơn'],
 flat:['mặt ít khối (khá phẳng)','đậm khối dưới gò má, bắt sáng đỉnh gò má → mặt có chiều sâu'],
 highCheek:['gò má cao','má hồng đặt THẤP và ngang dưới gò má (không đánh lên gò), tối nhẹ mép ngoài gò má, không bắt sáng đỉnh gò, làm sáng vùng dưới mắt → gương mặt mềm, hài hoà'],
 fullCheek:['má bầu','khối dưới gò má rõ hơn, má đánh xéo lên → mặt thon gọn'],
 longMid:['trung đình (mắt → miệng) dài','má đánh ngang, mày ngang → rút ngắn trung đình'],
 shortMid:['trung đình ngắn','má xéo lên thái dương → mặt cân hơn'],
 longChin:['cằm dài','tối nhẹ đầu cằm'],
 shortChin:['cằm ngắn','bắt sáng giữa cằm → cằm dài, thanh hơn'],
 longNose:['mũi dài','tối nhẹ dưới đầu mũi'],
 wideNose:['cánh mũi rộng','tối nhẹ hai cánh mũi'],
 wideJaw:['góc hàm rộng','tối góc hàm → mặt V-line'],
 wideFore:['trán, thái dương rộng','tối nhẹ thái dương'],
 downMouth:['khóe miệng hơi trễ','sáng nhẹ hai khóe miệng → nụ cười tươi'],
 longPhil:['nhân trung dài','bắt sáng viền môi trên, son phủ đầy môi trên'],
 deepSet:['mắt sâu','phấn mắt sáng có nhũ trên mí, không đánh tối nếp'],
 fullLid:['mí mắt dày','phấn lì tối hơn ở nếp mí → mắt sâu, to']
};
function structureWhy(S){
 const note=k=>k==='flat'&&S.highCheek>=.4?'tạo khối thái dương, sống mũi, viền hàm (không đào sâu thêm hõm má) → mặt có chiều sâu':STRUCT_NOTES[k][1];
 const hits=Object.keys(STRUCT_NOTES).filter(k=>S[k]>=.4).sort((a,b)=>S[b]-S[a]).slice(0,5);
 const head='<b>Khung mặt 3D:</b> '+(S.wz<.5?'(mặt nghiêng – độ sâu chỉ đo được một phần) ':'');
 if(!hits.length)return head+'khung xương cân đối → tạo khối và bắt sáng nhẹ theo đúng cấu trúc 3D của gương mặt.';
 return head+hits.map(k=>`${STRUCT_NOTES[k][0]} <i>(${Math.round(S[k]*100)}%)</i> → ${note(k)}`).join('; ')+'.';
}
// Sculpt map: where THIS face needs shade (contour) and light (highlight), each zone weighted by the structure scores.
// Zones are anchored to landmarks, so they follow a turned or tilted head; the far side of a turned face is lighter.
function sculptZones(face,W,H){
 const S=faceStructure(face),lm=face.landmarks,p=i=>pxy(lm[i],W,H),fs=faceSizePx(face,W,H),F=faceFrame(face,W,H),shade=[],light=[];
 const farK=side=>{const t=clamp((Math.abs(S.yaw)-.12)/.3,0,1);return t>0&&((S.yaw<0)===(side==='left'))?1-.35*t:1;};
 const add=(list,c,rx,ry,angle,amt,why)=>{if(amt>.03&&rx>.5&&ry>.5)list.push({c,rx,ry,angle,amt:Math.min(1.2,amt),why});};
 const inward=(q,side,k)=>({x:q.x+F.rx*(side==='left'?1:-1)*fs.w*k,y:q.y+F.ry*(side==='left'?1:-1)*fs.w*k});
 for(const side of ['left','right']){const L=side==='left',k=farK(side),E=p(L?234:454),M=p(L?61:291),ang=Math.atan2(M.y-E.y,M.x-E.x),dEM=length(E,M);
  // cheek hollow under the cheekbone, ear → mouth corner (softer where the cheek is already hollow)
  const hc={x:E.x+(M.x-E.x)*.36,y:E.y+(M.y-E.y)*.36-fs.h*.012};add(shade,inward(hc,side,.02),dEM*.36,fs.h*.052,ang,(.62+.30*S.fullCheek+.25*S.flat-.30*S.highCheek)*k,'hollow');
  // outer edge of a prominent cheekbone: recede it
  add(shade,inward({x:E.x,y:E.y-fs.h*.05},side,.05),fs.w*.07,fs.h*.09,0,.55*S.highCheek*k,'cheekbone');
  // temples
  add(shade,inward(p(L?21:251),side,.05),fs.w*.07,fs.h*.10,0,(.22+.45*S.wideFore)*k,'temple');
  // jaw
  {const q=p(L?172:397);q.y-=fs.h*.04;add(shade,inward(q,side,.02),fs.w*.15,fs.h*.06,ang*.2,(.18+.55*S.wideJaw)*k,'jaw');}
  // nose wing
  add(shade,inward(p(L?129:358),side,-.012),fs.w*.032,fs.h*.042,0,.5*S.wideNose*k,'wing');
  // the socket between brow head, inner eye corner and bridge: depth for a low bridge
  {const a=p(L?133:362),b=p(168);add(shade,{x:a.x+(b.x-a.x)*.55,y:a.y+(b.y-a.y)*.55-fs.h*.01},fs.w*.034,fs.h*.05,0,(.14+.40*S.lowBridge)*k,'socket');}
  // highlights: cheekbone top (not on an already prominent one), under-eye C zone, brow bone, cupid's bow, mouth corners
  {const q=p(L?117:346);q.y-=fs.h*.05;add(light,inward(q,side,-.01),fs.w*.15,fs.h*.06,ang*.35,(.62*(1-S.highCheek)*(.75+.35*S.flat))*k,'cheekbone');}
  {const q=p(L?145:374);q.y+=fs.h*.065;add(light,q,fs.w*.085,fs.h*.045,0,(.26+.34*S.highCheek)*k,'undereye');}
  {const q=p(L?52:282);q.y+=fs.h*.018;add(light,q,fs.w*.05,fs.h*.014,0,(.20+.12*S.fullLid)*k,'browbone');}
  {const q=p(L?61:291);q.y-=fs.h*.012;add(light,inward(q,side,-.012),fs.w*.02,fs.h*.014,0,.55*S.downMouth*k,'corner');}
 }
 // nose: two soft side shadows along the bridge and a narrow light down its centre – stronger for a low bridge
 {const top=p(168),bot=p(5),ang=Math.atan2(bot.y-top.y,bot.x-top.x)-Math.PI/2,len=length(top,bot),mid=pair(top,bot,.45);
  for(const sg of [-1,1])add(shade,{x:mid.x+F.rx*sg*fs.w*.055,y:mid.y+F.ry*sg*fs.w*.055},fs.w*.03,len*.6,ang,(.28+.62*S.lowBridge-.15*S.highBridge)*farK(sg<0?'left':'right'),'bridge');
  add(light,mid,fs.w*.026,len*.56,ang,.42+.45*S.lowBridge,'bridge');
  add(light,p(4),fs.w*.04,fs.h*.028,0,.38+.18*S.lowBridge-.2*S.longNose,'tip');
  {const q=p(2);add(shade,{x:q.x,y:q.y-fs.h*.008},fs.w*.05,fs.h*.018,0,.45*S.longNose,'tipshade');}}
 // forehead, chin, cupid's bow
 {const fa=foreheadAnchor(face,W,H);if(fa)add(light,fa.center,fa.rx*.8,fa.ry*.9,fa.angle||0,.40-.18*S.wideFore,'forehead');}
 {const q=p(152);q.y-=fs.h*.055;add(light,q,fs.w*.075,fs.h*.035,0,.24+.45*S.shortChin-.24*S.longChin,'chin');}
 {const q=p(152);q.y-=fs.h*.012;add(shade,q,fs.w*.10,fs.h*.03,0,.5*S.longChin,'chintip');}
 {const q=p(0);q.y-=fs.h*.012;add(light,q,fs.w*.034,fs.h*.011,0,.30+.30*S.longPhil,'cupid');}
 return {shade,light,S};
}
const SEASON_PALETTES={
 spring:{name:'Xuân (ấm · sáng · tươi)',blush:'#f7a48c',lip:'#f4717f',lipDeep:'#e4566d',shadow:[238,168,128],liner:'#3a2a22',brow:'#5e4436'},
 summer:{name:'Hạ (lạnh · dịu · nhẹ)',blush:'#e99ab6',lip:'#e8687e',lipDeep:'#c8566c',shadow:[214,160,178],liner:'#3a3036',brow:'#57463f'},
 autumn:{name:'Thu (ấm · trầm · đậm)',blush:'#c8705a',lip:'#b04a36',lipDeep:'#953d2b',shadow:[196,118,80],liner:'#2c1c16',brow:'#3e2c22'},
 winter:{name:'Đông (lạnh · tương phản cao)',blush:'#de7896',lip:'#c21a2a',lipDeep:'#a01422',shadow:[176,122,148],liner:'#121012',brow:'#2a2224'}
};
const SHAPE6_LABEL={oval:'trái xoan',round:'tròn',long:'dài',square:'vuông',heart:'trái tim',diamond:'kim cương'};
const SHAPE6_PLAN={
 oval:{contour:'natural',contourK:.8,blush:'draped',highlight:'glow',brow:'soft',why:'cân đối – giữ khối nhẹ, má kéo nhẹ lên thái dương'},
 round:{contour:'cheek',contourK:1.25,blush:'lifted',highlight:'tzone',brow:'tailup',why:'khối dưới gò má + má xéo lên, bắt sáng dọc chữ T cho mặt thon dài'},
 long:{contour:'natural',contourK:.9,blush:'korean',highlight:'cheek',brow:'straight',why:'má đánh ngang, bắt sáng gò má ngang, mày ngang để mặt ngắn lại'},
 square:{contour:'jaw',contourK:1.15,blush:'apple',highlight:'glow',brow:'soft',why:'tối nhẹ góc hàm, má tròn giữa má, mày cong mềm làm dịu đường nét'},
 heart:{contour:'natural',contourK:.85,blush:'apple',highlight:'tzone',brow:'soft',why:'má thấp giữa má, bắt sáng cằm và chữ T cân trán rộng'},
 diamond:{contour:'cheek',contourK:.8,blush:'korean',highlight:'tzone',brow:'straight',why:'má ngang làm mềm gò má cao, bắt sáng trán và cằm'}
};
// V4.72 colour depth that reads on THIS skin: blush and lipstick must sit deeper than the skin (and never lighter
// than lipstick the person already wears), otherwise a light peach / coral on a medium skin almost vanishes.
function lumRGB(c){return c[0]*.2126+c[1]*.7152+c[2]*.0722;}
function deepenTo(hexColor,targetY,satBoost=1){let c=colorRGB(hexColor);const y=lumRGB(c);if(y>targetY&&y>1)c=c.map(v=>v*targetY/y);const ny=lumRGB(c);c=c.map(v=>ny+(v-ny)*satBoost);return '#'+c.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');}
function sampleLipColor(face){
 // small patches INSIDE the lips (upper / lower centre and the lower sides) – the bounding box also holds skin and teeth
 try{const lm=face.raw||face.landmarks,P=i=>lm[i],mid=(a,b,t=.5)=>({x:P(a).x+(P(b).x-P(a).x)*t,y:P(a).y+(P(b).y-P(a).y)*t}),spots=[mid(0,13),mid(14,17),mid(84,87),mid(314,317),mid(37,82),mid(267,312)];
  const fw=Math.abs(P(291).x-P(61).x)*state.width,r=Math.max(1.5,fw*.035),cx=newCanvas(8,8).getContext('2d',{willReadFrequently:true}),cols=[];
  for(const q of spots){cx.clearRect(0,0,8,8);cx.drawImage(state.img,q.x*state.width-r,q.y*state.height-r,2*r,2*r,0,0,8,8);const d=cx.getImageData(0,0,8,8).data;let R=0,G=0,B=0,n=0;for(let k=0;k<d.length;k+=4){if(lumRGB([d[k],d[k+1],d[k+2]])>215)continue;R+=d[k];G+=d[k+1];B+=d[k+2];n++;}if(n>8)cols.push([R/n,G/n,B/n]);}
  if(cols.length<2)return null;cols.sort((a,b)=>(b[0]-b[1])-(a[0]-a[1]));const use=cols.slice(0,Math.max(2,cols.length-2)),c=[0,1,2].map(ch=>use.reduce((t,v)=>t+v[ch],0)/use.length);
  return {rgb:c,Y:lumRGB(c),red:c[0]-c[1]};}catch(e){return null;}
}
// V4.75 lighting environment, read like a makeup artist reads a set: how much light, from where (outdoor / window /
// indoor), its colour (warm bulb / neutral / cool white), how hard it is (sun, flash) and whether the face is backlit
// or veiled. The AI makeup is then tuned to it.
const lightEnvCache=new WeakMap();
function lightEnvironment(face){
 const key=finishFaceSignature(face)+'|'+(state.img?finishImageIds.get(state.img)||0:0);const hit=lightEnvCache.get(face);if(hit&&hit.key===key)return hit.v;
 const tone=photoTone(face),S=72,sh=Math.max(8,Math.round(S*state.height/state.width)),g=newCanvas(S,sh).getContext('2d',{willReadFrequently:true});g.drawImage(state.img,0,0,S,sh);const d=g.getImageData(0,0,S,sh).data;
 const b=faceBounds(face.raw||face.landmarks),fx0=b.l*S,fx1=b.r*S,fy0=b.t*sh,fy1=b.b*sh;let sky=0,top=0,nR=0,nG=0,nB=0,nn=0,green=0,all=0,sumY=0;
 for(let y=0;y<sh;y++)for(let x=0;x<S;x++){const k=(y*S+x)*4,r=d[k],gg=d[k+1],bb=d[k+2],Y=r*.2126+gg*.7152+bb*.0722,mx=Math.max(r,gg,bb),mn=Math.min(r,gg,bb);all++;sumY+=Y;
  if(x>fx0-2&&x<fx1+2&&y>fy0-2&&y<fy1+4)continue;
  if(y<sh*.6){top++;if(bb>r+14&&bb>=gg&&Y>120)sky++;}
  if(gg>r+10&&gg>bb+18&&Y>30&&Y<175)green++;// foliage (a smooth mint wall is light and nearly as blue as green)
  if(mx-mn<38&&Y>70&&Y<245){nR+=r;nG+=gg;nB+=bb;nn++;}}
 // face light: spread of light on the face skin (hard light = deep shadows next to bright highlights) and side-to-side balance
 const S2=64,fc=newCanvas(S2,S2).getContext('2d',{willReadFrequently:true});fc.drawImage(state.img,b.l*state.width,b.t*state.height,(b.r-b.l)*state.width,(b.b-b.t)*state.height,0,0,S2,S2);const fd=fc.getImageData(0,0,S2,S2).data,ys=[];let L=0,R=0,ln=0,rn=0;
 for(let y=Math.floor(S2*.35);y<S2*.8;y++)for(let x=Math.floor(S2*.15);x<S2*.85;x++){const k=(y*S2+x)*4,Y=fd[k]*.2126+fd[k+1]*.7152+fd[k+2]*.0722;ys.push(Y);if(x<S2*.42){L+=Y;ln++;}else if(x>S2*.58){R+=Y;rn++;}}
 ys.sort((a,c)=>a-c);const q=f=>ys[Math.floor((ys.length-1)*f)]||0,p10=q(.1),p50=q(.5),p95=q(.95),side=Math.abs(L/Math.max(1,ln)-R/Math.max(1,rn))/Math.max(40,p50);
 const skyF=sky/Math.max(1,top),greenF=green/Math.max(1,all),meanY=sumY/all,cast=nn>20?((nR-nB)/nn)/Math.max(40,(nR+nG+nB)/(3*nn)):0;
 const harsh=clamp(((p95-p10)/Math.max(40,p50)-.55)/.6,0,1),directional=clamp((side-.08)/.22,0,1);
 const where=skyF>.22||greenF>.12?'outdoor':skyF>.04||tone.bgY>175?'window':'indoor';
 const level=tone.faceY<92||meanY<70?'dim':tone.faceY>192?'bright':'normal';
 const temp=cast>.16?'warm':cast<-.02?'cool':'neutral';
 const v={where,level,temp,cast,harsh,directional,backlit:tone.backlit,haze:clamp(tone.veil/40,0,1),faceY:tone.faceY,skyF,greenF};
 lightEnvCache.set(face,{key,v});return v;
}
function applyLightEnvironment(s,E,why,k){
 if(!(k>0)||!E)return;const sides=t=>['left','right'].map(x=>s[t][x]),mul=(t,f)=>{for(const c of (s[t].left?sides(t):[s[t]]))c.intensity=Math.round(clamp((Number(c.intensity)||0)*f,0,100));};
 const notes=[],where={outdoor:'ngoài trời',window:'cạnh cửa sổ (sáng tự nhiên)',indoor:'trong nhà'}[E.where],lvl={dim:'thiếu sáng',normal:'đủ sáng',bright:'rất sáng / đèn flash'}[E.level],tmp={warm:'ánh đèn vàng ấm',neutral:'ánh sáng trung tính',cool:'ánh sáng trắng lạnh'}[E.temp];
 if(E.level==='dim'){mul('brow',1.10);mul('liner',1.12);mul('lashes',1.06);mul('shadow',1.08);mul('blush',1.06);mul('highlight',1.30);mul('contour',.85);
  s.finish.style='dewy';s.finish.shine=Math.min(100,(Number(s.finish.shine)||50)+10);s.skin.brighten=Math.round(clamp((Number(s.skin.brighten)||0)+6*k,0,100));
  notes.push('thiếu sáng → mắt, mày nét hơn, da căng sáng để bắt sáng, giảm khối (bóng tối đã sâu)');}
 if(E.level==='bright'){mul('highlight',.55);mul('blush',1.08);mul('lip',1.05);mul('contour',1.12);s.finish.shine=Math.max(0,(Number(s.finish.shine)||50)-15);s.lip.gloss=Math.max(0,(Number(s.lip.gloss)||30)-15);
  notes.push('ánh sáng mạnh / flash làm nhạt màu và loá → thêm màu má, môi, giảm bắt sáng và độ bóng');}
 // the sun only sculpts and lights a face that it actually reaches: not in shade (dim) and not with the sun behind
 const flatSky=E.where==='outdoor'&&E.backlit<.4&&E.level!=='dim'&&!(E.harsh>.35&&E.faceY>110)&&E.directional<.3&&(E.temp==='cool'||E.harsh<.18);
 if(flatSky){mul('highlight',1.14);mul('blush',1.05);mul('lip',1.04);if(s.finish.style==='matte')s.finish.style='satin';s.finish.warmth=Math.round((Number(s.finish.warmth)||0)+3);
  notes.push('trời râm / nhiều mây: ánh sáng phẳng làm mặt bẹt và xám → thêm bắt sáng gò má, má và môi ấm, da căng cho mặt có sức sống');}
 else if(E.where==='outdoor'&&E.backlit<.4&&E.level!=='dim'){const hard=E.harsh>.35&&E.faceY>110;mul('contour',hard?.6:.78);mul('highlight',hard?.5:.72);mul('liner',.92);mul('blush',.96);
  if(s.finish.style==='glass'||(hard&&s.finish.style==='dewy'))s.finish.style='satin';s.finish.shine=Math.max(0,(Number(s.finish.shine)||50)-10);
  if(hard&&!(Number(s.powder.intensity)>0))Object.assign(s.powder,{intensity:Math.round(22*k),finish:'translucent',matte:60,coverage:30});
  notes.push(hard?'nắng ngoài trời đã tự tạo khối và bắt sáng → giảm khối, bắt sáng, da satin + phấn mỏng chống bóng loá':'ánh sáng ngoài trời → trang điểm nhẹ, tự nhiên, giảm khối và bắt sáng');}
 if(E.where==='window'&&E.level!=='dim'){mul('highlight',1.08);notes.push('ánh sáng cửa sổ mềm → giữ tự nhiên, bắt sáng nhẹ');}
 if(E.temp==='warm'){for(const c of sides('blush'))c.color=hueToward(c.color,'#e0607e',.20);s.lip.color=hueToward(s.lip.color,'#c8405e',.14);for(const c of sides('shadow')){c.color=hueToward(c.color,'#8a7268',.18);}
  s.foundation.warmth=Math.round((Number(s.foundation.warmth)||0)-4);notes.push('đèn vàng → má, son ngả hồng để không bị cam, nền bớt vàng');}
 if(E.temp==='cool'){for(const c of sides('blush')){const q=colorRGB(c.color);c.color=hueToward(c.color,'#f08a6a',q[2]>q[1]*.85?.20:.06);}s.lip.color=hueToward(s.lip.color,'#d0503c',.12);
  s.foundation.warmth=Math.round((Number(s.foundation.warmth)||0)+4);s.finish.warmth=Math.round((Number(s.finish.warmth)||0)+4);notes.push('ánh sáng lạnh → tông đào ấm để da không xám, nền ấm hơn');}
 if(E.haze>.35||E.backlit>.4){mul('blush',1.08);mul('lip',1.06);mul('liner',1.08);mul('brow',1.05);mul('shadow',1.06);notes.push('ảnh mờ sương / ngược sáng → màu và nét đậm hơn để không bị nhạt');}
 if(E.directional>.5){mul('contour',.8);mul('highlight',.85);notes.push('ánh sáng chiếu một bên đã tạo khối → giảm tạo khối để hai bên mặt cân');}
 why.unshift(`<b>Môi trường ánh sáng:</b> ${where}, ${lvl}, ${tmp}${E.harsh>.35&&E.level!=='dim'&&E.backlit<.4?', ánh sáng gắt':flatSky?', trời râm (ánh sáng phẳng)':''}${E.where==='outdoor'&&E.level==='dim'?' (bóng râm)':''}${E.backlit>.4?', ngược sáng':''}${notes.length?' → '+notes.join('; '):' → giữ cân bằng'}.`);
}
function buildFaceMakeup(face,strengthOverride){
 const PA=proFaceAnalysis(face),adv=faceAdvice(face),A=PA.A,reco=adv.reco,M=PA.M;if(Number.isFinite(strengthOverride))reco.strength=clamp(Math.round(strengthOverride),0,100);
 const k=reco.strength/100,feat=k>0?Math.min(1.12,.22+.90*k):0,col=k>0?Math.min(1.12,.26+.86*k):0;/* V5.48 "Độ đậm phong cách" reaches from barely-there to clearly made up (it used to start at ~half and end near the default) */
 const s=makeDefaults(),why=[],r=v=>Math.round(clamp(v,0,100)),hex=a=>'#'+a.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join(''),mixC=(a,c,t)=>a.map((v,i)=>v+(c[i]-v)*t),pct=v=>Math.round(v*100)+'%';
 const warm=A.under==='warm',cool=A.under==='cool',deep=A.depth==='deep',lightSkin=A.depth==='light';
 const sides=(tab,cfg)=>{for(const side of ['left','right'])Object.assign(s[tab][side],{enabled:true},deepCopy(cfg));s[tab].enabled=true;};
 const ST=faceStructure(face);
 const pal=SEASON_PALETTES[PA.season],plan=SHAPE6_PLAN[PA.shape6],darken=(c,t)=>hex(colorRGB(c).map(v=>v*(1-t)));
 const eyeK=PA.focus==='eyes'?1.08:PA.focus==='lips'?.94:1,lipK=PA.focus==='lips'?1.1:PA.focus==='eyes'?.92:1;
 const hairWord=!PA.hair?'chưa đo được':PA.hair.Y<45?'đen':PA.hair.Y<80?'nâu đậm':PA.hair.Y<125?'nâu':'sáng màu',irisWord=!PA.iris?'chưa đo được':({dark:'đen/nâu đậm',brown:'nâu',light:'sáng màu'})[PA.iris.type];
 why.push(`<b>Màu cá nhân:</b> da ${({light:'sáng',medium:'trung bình',deep:'ngăm'})[A.depth]} ánh ${({warm:'ấm',cool:'lạnh',neutral:'trung tính'})[A.under]}, tóc ${hairWord}, mắt ${irisWord}, tương phản ${({high:'cao',medium:'vừa',low:'thấp'})[PA.contrastLevel]} → <b>mùa ${pal.name}</b>.`);
 // 1 light
 if(A.light==='backlit'||A.light==='dim'){Object.assign(s.autolight,{intensity:r((A.light==='backlit'?72:62)*Math.min(1,col*1.25)),shadows:62,highlights:55,balance:55});why.push('<b>Ánh sáng:</b> '+(A.light==='backlit'?'ngược sáng':'thiếu sáng')+' → bật Ánh sáng tự động cho mặt trước khi trang điểm.');}
 // 2 skin prep & colour correction
 Object.assign(s.skin,{smooth:r((12+22*M.uneven)*col),brighten:r((A.light==='dim'?14:5)*col),glow:r(6*col)});
 Object.assign(s.skintexture,{intensity:r((38+42*Math.max(M.uneven,M.dark,M.redness))*col),blemishes:r(35+40*M.uneven),darkCircles:r(20+60*M.dark),uneven:r(20+55*M.redness),pores:22,texture:92});
 const primerTone=M.redness>.45?'green':(M.dark>.45&&!lightSkin)?'pink':M.sallow>.55&&!deep?'lavender':(A.light==='dim'||A.light==='hazy')?'pink':'clear';
 Object.assign(s.primer,{tone:primerTone,intensity:r((primerTone==='clear'?28:44)*col),smooth:40,blur:32,texture:92});
 {/* V5.87 triệt sắc, zone by zone, like an artist before the foundation */const need=Math.max(M.dark,M.redness,M.sallow*.7,M.uneven*.5);if(s.colorcorrect&&need>.10)Object.assign(s.colorcorrect,{enabled:true,intensity:r(clamp(40+50*need,0,85)*col),undereye:M.dark>.10||lightSkin===false?(deep?'orange':'peach'):'off',nose:M.redness>.12?'green':'off',cheek:M.redness>.5?'green':'off',chin:'off',lid:'off',face:M.sallow>.6&&!deep?'lavender':'off',spots:true});}
 why.push(`<b>Da:</b> quầng thâm ${pct(M.dark)} · ửng đỏ ${pct(M.redness)} · không đều ${pct(M.uneven)} · bóng dầu ${pct(M.shine)} → kem lót ${({green:'xanh lá trung hoà đỏ',pink:'hồng đào trung hoà thâm',lavender:'tím trung hoà vàng xỉn',clear:'trong'})[primerTone]}.`);
 const skinRGB=A.skin&&A.skin.length===3?A.skin:[220,180,160],textured=M.uneven>.5;
 const fBase=mixC(skinRGB,[255,238,226],deep?.06:.10),fPeach=(()=>{const p=[242,192,166],k=lumRGB(fBase)/Math.max(1,lumRGB(p));return p.map(v=>clamp(v*k,0,255));})();/* V5.74 the AI base takes the skin's own lightness with a healthy peach-beige colour – a dull, grey-brown sample made the whole face look sallow */
 Object.assign(s.foundation,{color:hex(mixC(fBase,fPeach,.38)),finish:M.shine>.35&&!textured?'matte':M.shine>.35?'satin':A.light==='bright'?'satin':'natural',intensity:r((26+14*M.uneven)*col),coverage:r(36+22*M.uneven),sheer:70,realism:92});
 why.push(`<b>Nền:</b> khớp đúng màu da (chỉ sáng hơn ~${deep?5:8}% để không lệch màu cổ), ${({matte:'lì',satin:'satin',natural:'tự nhiên'})[s.foundation.finish]}${textured&&M.shine>.35?' – da có kết cấu nên dùng satin thay vì lì':''}, che phủ ${s.foundation.coverage}%.`);
 // V4.80 a youthful base: fine under-eye lines and smile folds are softened a little (never erased – texture is kept)
 Object.assign(s.age,{enabled:true,wrinkles:-Math.round(clamp(30*col*(.8+.4*M.uneven),0,40)),smileLines:-Math.round(clamp(24*col,0,30)),texture:88});
 const matureSkin=M.uneven>.4||(Number(s.age?.wrinkles)||0)<=-28;
 Object.assign(s.concealer,{layout:M.dark>.2?'undereye':M.redness>.5?'nose':'undereye',intensity:r((22+58*Math.max(M.dark,M.redness*.6))*col),brightness:r((matureSkin?14:20)+18*M.dark)/* V5.74 a lighter under-eye lift: a bright band under the eyes read as a block */,softness:80});
 if(M.shine>.25){Object.assign(s.powder,{intensity:r((26+40*M.shine)*col),finish:'translucent',matte:r(55+30*M.shine),coverage:35});}
 // 3 face shape: contour, blush, highlight
 const contourLayout=PA.noseWide&&['oval','long','heart'].includes(PA.shape6)?'nose':plan.contour;
 // V4.79 contour and highlight follow the 3D structure of this face (sculpt map) instead of a fixed layout
 /* V5.74 lighter sculpting: bands of light and shade read as visible blocks, on textured / mature skin most */
 Object.assign(s.contour,{layout:'sculpt',color:deep?'#7a5040':cool||A.under==='neutral'?'#9a7266':'#9c6c56',intensity:r(.75*50*plan.contourK*col*(.92+.30*ST.flat+.18*ST.lowBridge+.12*ST.fullCheek)),spread:96});
 const skinY=lumRGB(A.skin&&A.skin.length===3?A.skin:[200,160,140]),blushCol=deepenTo((()=>{const b=deep?darken(pal.blush,.12):pal.blush;return !face.seasonChoice&&PA.season!=='winter'&&PA.season!=='summer'?hueShiftToward(b,LIP_HONG_DAO,.35):b;})()/* V5.71 with the AI's peach-pink lip, a warm season's orange cheek moves to peach pink too – one tone, no orange patch */,skinY*.96,1.0);/* V5.14 a clear, sheer flush – not a saturated coral patch – V5.74 a touch fresher (a deep, muted rose read dull) */
 const turnT=PA.frontal?0:clamp((Math.abs(PA.yaw||0)-.10)/.25,0,1),farSide=(PA.yaw||0)<0?'left':'right';
 let blushStyle=!PA.frontal?(ST.highCheek>=.5?'korean':'undereye'):ST.highCheek>=.5?'korean':ST.fullCheek>=.5?'lifted':ST.longMid>=.5?'korean':ST.shortMid>=.5?'lifted':plan.blush;if(blushStyle==='draped')blushStyle='lifted';/* V5.74 a draped sweep read as a pink band across the face */
 sides('blush',{style:blushStyle,color:blushCol,intensity:r((deep?96:lightSkin?84:90)*.74*col*(blushStyle==='apple'?.74:blushStyle==='korean'?.86:1)),size:blushStyle==='apple'?104:116,lift:ST.highCheek>=.5?-22:blushStyle==='apple'||blushStyle==='korean'?0:PA.shape6==='round'||blushStyle==='lifted'?12:PA.shape6==='long'?0:8,sheer:54,coverage:54,softness:96,texture:96});
 if(turnT>0){const b=s.blush[farSide];b.intensity=r(b.intensity*(1-.3*turnT));b.size=r(b.size*(1-.12*turnT));}
 Object.assign(s.highlight,{layout:'sculpt',color:warm?'#ffe9cf':cool?'#fff0f2':'#fff1e4',intensity:r(34*col*(matureSkin?.75:1)*(M.shine>.35?.6:1)*(1+.18*ST.flat+.12*ST.lowBridge)),spread:92});
 why.push(`<b>Dáng mặt ${SHAPE6_LABEL[PA.shape6]}:</b> ${PA.frontal?plan.why:'mặt nghiêng – má đánh cao ngay dưới mắt, bên má xa nhẹ hơn theo phối cảnh'}${contourLayout==='nose'?' · mũi rộng → tạo khối thon sống mũi':''}.`);
 why.push(structureWhy(ST));
 Object.assign(s.finish,{style:M.shine>.35?'satin':'dewy',variant:'clear',intensity:r(46*col),evenTone:r(55+35*M.redness),sculpt:r((PA.shape6==='round'||PA.shape6==='square'?46:36)*(matureSkin?.8:1)),shine:M.shine>.35?42:58,coat:64,roughness:40,micro:64,coverage:50,texture:94,repair:r(45+30*M.uneven)});
 // 4 eyes – shape first, then colour
 let shadowStyle='crease',linerStyle=reco.liner,lashStyle=reco.lash,curve=6,linerLen=110,eyeNote=[];
 if(PA.hooded){shadowStyle='korean';linerStyle='natural';lashStyle='tplCluster';curve=4;linerLen=96;eyeNote.push('mí lót → phấn tán cao trên nếp, kẻ sát chân mi, mi cụm cong');}
 else if(PA.eyeTilt==='down'){shadowStyle='outer';linerStyle='wing';lashStyle='tplFox';curve=14;linerLen=114;eyeNote.push('đuôi mắt cụp → nhấn đuôi chữ V và kẻ vểnh lên để nâng mắt');}
 else if(PA.eyeSpacing==='close'){shadowStyle='outer';linerStyle='wing';lashStyle='tplFox';eyeNote.push('hai mắt gần → nhấn nửa ngoài, sáng khóe trong');}
 else if(PA.eyeSpacing==='wide'){shadowStyle='crease';linerStyle='inner';lashStyle='tplCluster';eyeNote.push('hai mắt xa → kẻ khóe trong, mi dày phần đầu mắt');}
 else if(PA.frontal&&A.eyeRatio<.19){shadowStyle='halo';linerStyle='classic';lashStyle='tplDoll';eyeNote.push('mắt nhỏ so với mặt → nhũ sáng giữa mí, mi dài ở giữa cho mắt tròn to');}
 else if(PA.eyeTilt==='up'){shadowStyle='wash';linerStyle='puppy';curve=-4;eyeNote.push('mắt xếch → kẻ đuôi xuôi cho ánh mắt dịu');}
 else{shadowStyle='wash';const sl={spring:['tplWispy','classic'],summer:['tplNatural','natural'],autumn:['tplFox','wing'],winter:['tplClusterBold','wing']}[PA.season];lashStyle=sl[0];linerStyle=sl[1];eyeNote.push('mắt cân đối → mi và kẻ theo mùa '+pal.name.split(' ')[0]);}
 // V4.76 the eyes must not out-shout the lead feature: when the lips lead the spiky templates step down, and an eye only a
 // few dozen pixels wide (full-body / group photo) gets fine natural lashes – wispy spikes there read as a comb
 const tinyEyes=Number.isFinite(PA.eyeW)&&PA.eyeW<46;
 if(tinyEyes&&!PA.hooded&&lashStyle!=='tplNatural'){lashStyle='tplNatural';eyeNote.push('mắt nhỏ trong khung hình (ảnh chụp xa) → mi tự nhiên mảnh, ngắn để không thành răng lược');}
 else if(PA.focus==='lips'){const soft={tplWispy:'tplNatural',tplClusterBold:'tplCluster'}[lashStyle];if(soft){lashStyle=soft;eyeNote.push('trọng tâm môi → mi mềm tự nhiên');}}
 // V4.73 eyeshadow starts from a skin-deep brown (a shadow that belongs to this face), takes the season colour and
 // is pulled toward the blush – the cool seasons no longer give a grey / violet patch next to a warm cheek.
 // V5.01 CLEAR EYES: the lid takes a light, clear season tone (peach / rose / soft coral) pulled toward the blush –
 // a skin-brown or mauve base read as tired, purple-grey, older eyes on a photo.
 let shadowBase=mixC(pal.shadow,colorRGB(blushCol),.30);if(!face.seasonChoice&&PA.season!=='winter'&&PA.season!=='summer')shadowBase=colorRGB(hueShiftToward(hex(shadowBase),LIP_HONG_DAO,.70));/* V5.71 the lid follows the peach-pink tone (an orange lid stood out as a block) */if(PA.iris?.type==='light')shadowBase=mixC(shadowBase,[214,140,104],.25);
 shadowBase=colorRGB(warmGuard(hex(shadowBase),A.skin,1.06));{/* V5.89 a muted, skin-friendly lid colour: a saturated coral read as a patch of paint around the eye */const Ys=lumRGB(shadowBase),sk=A.skin&&A.skin.length===3?A.skin:[200,160,140],skd=sk.map(v=>v*Ys/Math.max(1,lumRGB(sk)));shadowBase=shadowBase.map((v,i)=>v*.62+skd[i]*.38);}const shadowRGB=deep?shadowBase.map(v=>v*.82):shadowBase;
 if(ST.deepSet>=.5&&['crease','wash'].includes(shadowStyle))shadowStyle='halo';else if(ST.fullLid>=.5&&['wash','halo'].includes(shadowStyle))shadowStyle='crease';
 sides('shadow',{style:shadowStyle,color:hex(shadowRGB),color2:hex(mixC(shadowRGB,[250,232,222],.55)),accent:clearShadowAccent(hex(shadowRGB)),intensity:r(48*feat*eyeK)/* V5.72 lighter AI lid colour – V5.89 lighter still */,shimmer:shadowStyle==='halo'?42:ST.fullLid>=.5?12:ST.deepSet>=.5?36:24,spread:108,depth:-6});
 const linerColor=PA.contrastLevel!=='high'?pal.liner:PA.season==='winter'?'#121012':mixHex(pal.liner,'#121012',.45);
 sides('liner',{style:linerStyle,color:linerColor,intensity:r(82*feat*eyeK),width:PA.hooded?88:102,length:linerLen,curve,sharpness:80});
 // V4.76 three-quarter face: the far eye turns away, so its wing (and its lashes) must be shorter or it reads as a graphic
 // flick; the near eye's wing is also kept a little shorter – the reference makeups keep the tail soft on a turned face
 if(!PA.frontal&&Number.isFinite(PA.yaw)){const t=clamp(Math.abs(PA.yaw)/.35,0,1),far=PA.yaw<0?'left':'right',near=far==='left'?'right':'left',wing=['wing','cat','extended','bold'].includes(linerStyle);
  const sh=s.shadow[far];sh.intensity=r(sh.intensity*(1-.15*t));sh.spread=r((Number(sh.spread)||100)*(1-.08*t));
  s.liner[far].length=r(linerLen*(1-(wing?.30:.16)*t));s.liner[far].width=r(s.liner[far].width*(1-.12*t));s.liner[near].length=r(linerLen*(1-(wing?.10:.04)*t));
  eyeNote.push('mặt nghiêng → đuôi kẻ và phấn mắt xa gọn lại theo phối cảnh, mi giả chĩa theo hướng mặt quay như mi thật');}
 // V4.67 lash weight and colour follow the person's contrast and the chosen focus; colour follows the season
 const eE=clamp(({low:.25,medium:.55,high:.85})[PA.contrastLevel]+(PA.focus==='eyes'?.15:PA.focus==='lips'?-.15:0)+({summer:-.12,spring:-.05,autumn:0,winter:.06})[PA.season],0,1);
 const lashBase={spring:'#2b1d17',summer:'#2a2226',autumn:'#24160f',winter:'#0e0b0b'}[PA.season];
 sides('lashes',{...lashTemplateDefaults(lashStyle),style:lashStyle,intensity:r(100*feat*Math.min(1,eyeK)),length:tinyEyes?94:108,curl:PA.hooded?80:66,lower:r(tinyEyes?26:PA.frontal&&A.eyeRatio<.19?46:34),lowerStyle:'delicate',eyePop:62,rimWidth:PA.hooded?70:78,lowerRim:40});
 const colE=PA.season==='winter'?eE:PA.season==='autumn'?Math.min(eE,.75):Math.min(eE,.5);
 for(const side of ['left','right']){harmonizeEyeSet(s.lashes[side],s.liner[side],eE,null,true);s.lashes[side].color=mixHex(lashBase,'#0c0a0a',.25+.5*colE);}
 const lidStyle=PA.hooded?'parallel':'natural';sides('eyelid',{style:lidStyle,intensity:r((lidStyle==='parallel'?44:24)*feat),height:50,depth:50});
 if(PA.frontal&&A.eyeRatio<.19&&PA.iris?.type!=='light'){const Lz=LENS_STYLES.brownNatural;sides('lens',{style:'brownNatural',color:Lz.color,ring:Lz.ring,pattern:Lz.pattern,size:30,shine:30,intensity:r(52*feat)});}
 why.push(`<b>Mắt:</b> ${eyeNote.join('; ')} · màu phấn ${PA.iris?.type==='light'?'đồng ấm tôn mắt sáng màu':'nâu theo da, cùng họ màu với má và môi'} · kẻ ${linerColor==='#121012'?'đen':PA.contrastLevel==='high'?'nâu đen':'nâu'} (tương phản ${({high:'cao',medium:'vừa',low:'thấp'})[PA.contrastLevel]}) · mi ${V4_LAYOUTS.lashes[lashStyle]||(LASH_STUDIO_BY_ID[lashStyle]?.name||lashStyle).replace('Mẫu · ','')}, ${eE>.65?'dày đen':eE>.4?'vừa, nâu đen':'mảnh, nâu'}.`);
 // 5 brows: frame the face, colour from the hair
 const smallEyeBrow=PA.frontal&&A.eyeRatio<.19&&!PA.lowBrow;
 let browShape=PA.lowBrow?'straight':PA.eyeTilt==='down'?'tailup':PA.eyeTilt==='up'&&plan.brow==='tailup'?'soft':plan.brow;
 if(!PA.lowBrow&&PA.eyeTilt!=='down'&&PA.frontal){if(ST.longMid>=.6)browShape='straight';else if(ST.highCheek>=.5||ST.wideFore>=.6)browShape='soft';}
 // V5.05 soft brows like current pro work: a light, warm brown a few shades lighter than the hair
 const browColor=hex(mixC(PA.hair?mixC(mixC(PA.hair.rgb,[255,240,230],PA.hair.Y<45?.14:.06),colorRGB(pal.brow),.5):colorRGB(pal.brow),[150,112,92],.30));
 sides('brow',{shape:browShape,color:browColor,intensity:r(50*Math.min(reco.browK,1.15)*feat),thickness:PA.lowBrow||smallEyeBrow?94:102,density:62,sharpness:62,tail:18,length:104});
 {/* V5.73 natural brows: the client's own hairs are kept – a dense, dark brow is never erased and over-painted in a lighter brown (that read as a flat grey block); only its gaps and outline are filled, in its own colour. A medium brow is replaced only a little; a sparse or light brow is still drawn in full */
  const dense=A.brow>.42,sparse=A.brow<.22,nbt=nativeBrowTone(face),tattoo=!!(nbt&&nbt.cool);for(const side of ['left','right']){const B=s.brow[side];B.replace=dense?(tattoo?10:0):sparse?60:25;if(tattoo){/* V5.75 a grey-blue tattooed brow: a light warm-brown cover and added hairs, its shape kept */B.color=hex(mixC(colorRGB(B.color),[124,86,64],.45));B.nativeTint=Math.round(62*Math.min(1,feat+.2));B.density=86;B.sharpness=75;B.intensity=Math.round(Math.max(Number(B.intensity)||0,clamp(58*(.55+.45*Math.min(1,feat/.8)),40,62)));/* V5.85 clear hair strokes over the tattoo (it read as a flat powder block) */}else if(dense){B.color=hex(mixC(colorRGB(B.color),PA.hair?PA.hair.rgb:[62,46,38],.20));B.density=44;B.intensity=Math.round((Number(B.intensity)||0)*.85);}
   /* V5.89 a natural (not tattooed) brow: the drawn colour is the client's own brow colour, a touch softer, and the edges are feathered – a grey strip with a hard lower edge read as drawn on */
   if(!tattoo){/* V5.90 like a brow app: a new brow of real-looking hairs is laid over the old one, on its exact shape, covering it (85%) – coloured like the client's own brow */if(nbt?.rgb&&!sparse)B.color=hex(mixC(colorRGB(B.color),nbt.rgb.map(v=>Math.min(255,v*1.12+6)),.55));B.replace=85;B.softness=60;B.sharpness=80;B.density=90;B.intensity=Math.round(clamp((dense?52:58)*Math.min(1.1,feat+.25),38,64));}}}
 why.push(`<b>Mày:</b> ${V4_LAYOUTS.brow[browShape]}${PA.lowBrow?' (mày sát mắt → mảnh, ngang để mí thoáng)':PA.eyeTilt==='down'?' (đuôi mắt cụp → nâng đuôi mày để nâng cả vùng mắt)':smallEyeBrow?' (mắt nhỏ → mày thanh hơn để mắt không bị lấn)':''}, màu theo tóc nhạt hơn 1 tông, ${A.brow>.42?'mày đã đậm – tô nhẹ':A.brow<.22?'mày nhạt – tô đậm hơn':'tô vừa'}.`);
 // 6 lips
 // V4.76 lipstick vs bare lips / a light tint: bare lips are already ~1.6-1.75x redder than the cheek, a lipstick is
 // clearly redder than that, or shows a hue lips never have (coral / orange, berry / plum), or is much darker
 const lip0=sampleLipColor(face),skinRed=A.skin&&A.skin.length===3?A.skin[0]-A.skin[1]:50,wearing=!face.seasonChoice&&!!(lip0&&(lip0.red>Math.max(62,skinRed*1.8)||Math.abs(lip0.rgb[1]-lip0.rgb[2])>26||lip0.Y<skinY*.46||(lip0.red>skinRed*1.4&&(Math.max(...lip0.rgb)-Math.min(...lip0.rgb))/Math.max(1,Math.max(...lip0.rgb))>.52)/* V5.42 a lipstick in shade or a small face: clearly redder and more saturated than the skin */));
 const lipLayout=wearing?'soft':PA.thinUpper||A.lips==='thin'?'blur':ST.longPhil>=.5&&A.lips!=='full'?'full':A.lips==='full'?'soft':PA.focus==='lips'?'full':'soft';
 const softSeason=PA.season==='spring'||PA.season==='summer';
 let lipColor=PA.focus==='lips'&&PA.contrastLevel!=='low'&&!softSeason?pal.lipDeep:pal.lip;if(PA.contrastLevel==='low')lipColor=hex(mixC(colorRGB(lipColor),[200,140,128],.25));if(deep)lipColor=darken(lipColor,.08);
 if(wearing)lipColor=hex(mixC(lip0.rgb.map(v=>Math.min(255,v*1.14+6)),colorRGB(lipColor),.18));/* V5.35 the worn lipstick, a touch fresher and brighter – not a deep maroon */else lipColor=deepenTo(lipColor,Math.min(lumRGB(colorRGB(lipColor)),skinY*(face.seasonChoice?({spring:.80,summer:.84,autumn:.72,winter:.70})[PA.season]:.74)/* V5.41 no season lip lighter than ~80% of the skin: a pastel read as milky, a sticker on the lips */),PA.focus==='lips'&&softSeason?1.14:1.05);/* V5.21 a chosen spring stays clear and bright */
 if(!wearing)lipColor=hueShiftToward(lipColor,blushCol,face.seasonChoice?.40:PA.season==='winter'?.25:.06);/* V5.65 a chosen season's lipstick follows the makeup's tone more */
 if(!wearing&&lip0&&!face.seasonChoice){const y=lumRGB(colorRGB(lipColor)),m=lip0.Y*(PA.focus==='lips'?.80:.92);if(y<m)lipColor=hex(colorRGB(lipColor).map(v=>v*m/Math.max(1,y)));}/* V5.42 the AI lipstick is never much darker than the lips themselves (a wine red on a fresh face read heavy and old) *//* V5.41 the lipstick sits in the same colour family as the blush – one tone for the whole makeup */
 if(!wearing&&!face.seasonChoice&&PA.season!=='winter'){/* V5.70 the AI's own lipstick is a fresh peach pink (hồng đào), not an orange peach or a dull rose-brown: the tint follows the lips' own light and shade; a deep skin gets it a touch deeper – a chosen season keeps its palette */
  lipColor=PA.season==='summer'?hueShiftToward(lipColor,LIP_HONG_DAO,.45):deep?darken(LIP_HONG_DAO,.10):LIP_HONG_DAO;}
 Object.assign(s.lip,{layout:lipLayout,color:lipColor,color2:hex(mixC(colorRGB(lipColor),[60,20,30],.35)),finish:lipLayout==='blur'&&!wearing?'gloss':'satin',intensity:r(k>0?(86*col+10)*lipK*(wearing?.55:1):0),edge:'auto',gloss:wearing?40:lipLayout==='blur'?50:softSeason?42:34,glossCoat:60,glossRoughness:34,inner:66,sheer:30,coverage:72,softness:72,texture:65});/* V5.79 the lipstick fills the lip lines (94 kept them all) */
 for(const side of ['left','right'])s.blush[side].color=hueToward(s.blush[side].color,lipColor,!face.seasonChoice&&!wearing&&PA.season!=='winter'?.22:.08);/* V5.70 with the peach-pink lip the cheek follows the lip (one tone) *//* V5.45 lighter pull: each season keeps its own blush */
 // V5.21 SEASON SIGNATURE – the four seasons read clearly apart, the lips first:
 //  Xuân: a clear, juicy coral gloss (trong trẻo) and a light, airy rest; Hạ: a soft cool rose satin, soft eyes;
 //  Thu: a brick / terracotta velvet-matte with warmer, deeper eyes; Đông: a defined berry-red satin, crisper liner.
 {const SIG={spring:{finish:'gloss',gloss:56,glossCoat:52,inner:72,sheer:36,coverage:70,lip:1.04,blush:1,shadow:.95,liner:.85,hl:1.35,ct:.8},summer:{finish:'satin',gloss:40,sheer:36,coverage:68,lip:.96,blush:.95,shadow:1.0,liner:.90,hl:1.1,ct:.9},
   autumn:{finish:'matte',gloss:12,sheer:22,coverage:80,velvet:70,lip:1.04,blush:1,shadow:1.45,liner:1,hl:.7,ct:1.45},winter:{finish:'satin',gloss:30,sheer:20,coverage:84,lip:1.06,blush:.95,shadow:1.30,liner:1.12,hl:1.15,ct:1.25}}[PA.season];
  if(SIG&&Number(s.lip.intensity)>0&&!wearing){const L=s.lip;L.finish=L.layout==='blur'&&PA.season!=='autumn'?'gloss':SIG.finish;L.gloss=SIG.gloss;L.sheer=SIG.sheer;L.coverage=SIG.coverage;if(SIG.velvet)L.velvet=SIG.velvet;if(SIG.glossCoat)L.glossCoat=SIG.glossCoat;if(SIG.inner)L.inner=SIG.inner;
   if(PA.season==='winter'&&L.layout==='soft')L.layout='full';if(PA.season==='spring'&&L.layout!=='blur')L.layout='gradient';L.intensity=Math.round(clamp(L.intensity*SIG.lip,0,100));}
  if(SIG){/* V5.45 each season has its own skin light: dewy spring, matte sculpted autumn, crisp winter */s.highlight.intensity=Math.round(clamp((Number(s.highlight.intensity)||0)*SIG.hl,0,100));s.contour.intensity=Math.round(clamp((Number(s.contour.intensity)||0)*SIG.ct,0,100));}
  if(SIG)for(const side of ['left','right']){s.blush[side].intensity=Math.round((Number(s.blush[side].intensity)||0)*SIG.blush);s.shadow[side].intensity=Math.round((Number(s.shadow[side].intensity)||0)*SIG.shadow);s.liner[side].intensity=Math.round(clamp((Number(s.liner[side].intensity)||0)*SIG.liner,0,100));}}
 for(const side of ['left','right'])harmonizeShadow(s.shadow[side],blushCol,lipColor,.18,A.skin,1.04);
 why.push(`<b>Môi:</b> ${PA.thinUpper?'môi trên mỏng hơn môi dưới → tán viền bóng cho cân':A.lips==='thin'?'môi mỏng → tán viền bóng cho đầy':A.lips==='full'?'môi dày → viền tan gọn':'cân đối'}, màu ${pal.name.split(' ')[0]}${PA.contrastLevel==='low'?' pha nude (tương phản thấp)':''}.`);
 if(wearing)s.lip.lipLight=22;/* V5.35 a worn lipstick is kept bright (the film over it must not darken it) */
 // V5.37 an uneven mouth (one corner lower, one half of the border higher / fuller) on a near-frontal face is evened –
 // a crooked smile only part of the way, so the expression stays
 try{const LA=lipAsymmetry(face,state.width,state.height);if(LA&&LA.yaw<.07&&LA.score>.07){s.lip.balance=Math.round(clamp(45+LA.score*120,45,70));why.push(`<b>Dáng môi:</b> hai bên môi chưa đều (${LA.reach*2.2>LA.height?'một khoé dài hơn':'một bên khoé / viền thấp hơn'}) → AI cân lại hai bên ${s.lip.balance}%.`);}}catch(e){console.warn('lip balance',e);}
 if(wearing)why.push('<b>Son đang có:</b> môi đã đánh son đậm → AI giữ độ đậm đó, chỉ hoà sắc theo mùa.');
 why.push(`<b>Trọng tâm:</b> ${({eyes:'nhấn MẮT – môi nhẹ hơn',lips:'nhấn MÔI – mắt nhẹ hơn',balanced:'cân bằng mắt và môi'})[PA.focus]}.`);
 let ENV=null;try{ENV=lightEnvironment(face);applyLightEnvironment(s,ENV,why,k);}catch(e){console.warn('light env',e);}
 // V5.08 skin prep before colour: spots and uneven tone are evened out first (texture tool, Finish Skin, concealer dabs)
 let blem=null;try{blem=analyzeSkinBlemishes(face);const bk=applyBlemishPrep(s,blem);if(bk!=null)why.unshift(`<b>Làm đều da trước khi trang điểm:</b> phát hiện ${blem.count} nốt mụn / thâm${blem.tone>.3?', sắc da không đều':''} → che từng nốt bằng bút che khuyết điểm, Chỉnh kết cấu da (mụn ${s.skintexture.blemishes}%, không đều ${s.skintexture.uneven}%), Finish Skin làm đều ${s.finish.evenTone}%; giữ nốt ruồi và vân da.`);}catch(e){console.warn('blemish prep',e);}
 const aegyo=A.eyeRatio<.21?1:.75,inner=PA.eyeSpacing==='close'?1:PA.eyeSpacing==='wide'?.25:.6;
 softenTinyEyes(face,s);
 // V5.15 YOUTHFUL FINISH – what makes a beauty-app result read younger, applied with the AI strength: brighter, even,
 // softly lit skin; under-eye shadow and smile lines lifted; less sculpting shadow (it adds years); softer, lighter
 // brows; a thin line at the lash roots instead of a drawn line; the eye opened a touch. Texture and freckles stay.
 {const yk=clamp(col,0,1.2);
  const wl=eyeWrinkleLevel(face);/* V5.63 lined skin around the eyes is softened more (the eye bag is kept separately) */
  s.age.smileLines=Math.min(Number(s.age.smileLines)||0,-Math.round((30+18*wl)*yk));s.age.wrinkles=Math.min(Number(s.age.wrinkles)||0,-Math.round((28+42*wl)*yk));/* V5.62 a lighter touch: young faces kept their smile folds flattened */
  s.finish.brightness=Math.max(Number(s.finish.brightness)||0,Math.round(14*yk));s.finish.smooth=Math.max(Number(s.finish.smooth)||0,Math.round(42*yk));
  // soft, even face light: shadows under the eyes / beside the nose lifted, harsh highlights and colour cast calmed
  if(s.autolight&&!(Number(s.autolight.intensity)>0))Object.assign(s.autolight,{enabled:true,intensity:Math.round(46*yk),exposure:Math.round(6*yk),shadows:64,highlights:56,balance:58});s.finish.evenTone=Math.min(100,(Number(s.finish.evenTone)||55)+8);
  if(Number(s.concealer.intensity)>0&&s.concealer.layout==='undereye'){s.concealer.brightness=Math.min(70,(Number(s.concealer.brightness)||40)+(matureSkin?0:6));s.concealer.intensity=Math.max(Number(s.concealer.intensity),Math.round(36*yk));}/* V5.74 a softer under-eye lift – a bright patch under the eyes read as a band */
  s.contour.intensity=Math.round((Number(s.contour.intensity)||0)*.6);
  for(const side of ['left','right']){const B=s.brow[side];B.intensity=Math.round((Number(B.intensity)||0)*.82);B.color=mixHex(B.color,'#b0907c',.14);
   const N=s.liner[side];if(Number(N.intensity)>0){if(N.style==='classic')N.style='natural';N.intensity=Math.round(N.intensity*.82);}
   const E=s.eyesize[side];if(E&&!(Number(E.size)>0)&&!(face.__tinyEyes>.3))E.size=Math.round(12*yk*(1-(face.__tinyEyes||0)));}
  why.push('<b>Trẻ trung:</b> da sáng và đều hơn, mờ rãnh cười và quầng mắt, bớt tạo khối, mày nhạt mềm, kẻ sát chân mi, mắt mở nhẹ.');
  // V5.24 CLEAR, BRIGHT FINISH (how a pro makeup reads on camera): porcelain-bright, slightly rosy skin instead of the
  // photo's yellow / orange cast, a clearly visible clear-pink flush, light on the nose bridge and cheekbones and a
  // white shimmer under the eyes. Warm autumn keeps its warmth; deep skin is brightened less.
  {const au=PA.season==='autumn',dk=deep?.5:1,golden=au||warm||M.sallow>.45||matureSkin,coolSkin=cool&&!golden;/* V5.74 golden / olive / mature skin keeps its warmth: cooled and turned rosy-pale it read grey and dull */
   if(s.skintone&&!(Number(s.skintone.intensity)>0))Object.assign(s.skintone,{enabled:true,tone:coolSkin?'rosefair':'naturallight',scope:'face',intensity:Math.round((coolSkin?26:16)*yk*dk),saturation:coolSkin?30:55});/* V5.74 the lift keeps the skin's own colour (a 30% tone greyed the centre of the face while the cheeks went pink) *//* V5.74 only a cool skin is turned rosy-fair; neutral and warm skin get a natural peach-beige lift *//* V5.51 a lighter lift: a face 10% brighter than its photo reads as a filter */
   s.finish.brightness=Math.max(Number(s.finish.brightness)||0,Math.round(15*yk*dk));s.finish.warmth=Math.min(Number(s.finish.warmth)||0,-Math.round((golden?2:coolSkin?7:4)*yk));
   s.highlight.intensity=Math.max(Number(s.highlight.intensity)||0,Math.round((matureSkin?28:40)*yk));/* V5.74 lighter: a strong cheekbone / under-eye light read as a visible band */
   for(const side of ['left','right']){const B=s.blush[side];if(Number(B.intensity)>0){B.color=hueToward(B.color,coolSkin?'#f28c9e':'#f0937a',au?.15:golden?.35:.45);B.intensity=Math.round(clamp(B.intensity*1.20,0,62+20*k));B.size=Math.round((Number(B.size)||110)*1.10);/* V5.89 the same flush spread wider and softer – a round patch read as stuck on *//* V5.75 a warmer peach flush – V5.76 more of it: a too-light flush left the brightened skin pale */B.lift=Math.round((Number(B.lift)||0)-8);/* V5.74 the flush sits on the cheekbone, not as a band right under the eyes *//* V5.74 a fresh peach-pink flush for neutral / warm skin (a dusty rose read dull), a little lighter */B.size=Math.round(Math.max(Number(B.size)||100,104)*1.04);/* V5.74 a smaller flush – at 128 it reached up under the eyes as a pink band */B.softness=100;/* V5.51 a wider, sheerer flush – a strong core read as a blot *//* V5.48 the cap follows Độ đậm phong cách */}
    const L=s.lashes[side];if(!au&&Number(L.intensity)>0&&!(face.__tinyEyes>.3))L.lowerRimColor='bright';}}
  why.push('<b>Trong trẻo:</b> nền da sáng hồng, má hồng trong rõ hơn, bắt sáng sống mũi – gò má, nhũ sáng dưới mắt.');}
 keepSkinReal(s);
 return {settings:s,why,strength:reco.strength,A,M,PA,aegyo,inner,ENV,blem};
}
// V4.55: the AI-built makeup behaves like a look – "Độ đậm phong cách" rebuilds it lighter or stronger.
const ADVICE_LOOK_ID='__advice';
// V5.69 "Mờ vết thâm · đều màu da": the AI amount for this face (more marks, acne skin: more), and setting it switches the concealer layer on
function autoMarkFade(face){const B=analyzeSkinBlemishes(face,true),n1=B?B.spots.filter(sp=>sp.strength>=1.0).length:0;return face.__acneSkin?95:Math.round(clamp(45+n1*2,50,70));}/* V5.71 lower: glasses frames and hair counted as marks pushed it to 90 and flattened the face */
function applyBlemishSmooth(face,v){const C=ensureSettings(face).concealer;C.blemishSmooth=clamp(Math.round(Number(v)||0),0,100);if(C.blemishSmooth>0)C.enabled=true;}/* V5.76 the acne-skin smoothing, also from the Looks panel */
function applyMarkFade(face,v){const C=ensureSettings(face).concealer;C.markFade=clamp(Math.round(Number(v)||0),0,100);if(C.markFade>0)C.enabled=true;}
function applyFaceAdvice(strength,saveHistory=true){
 const face=selectedFace();if(!face)return;if(saveHistory){checkpoint();captureBeforeLook(face);}
 const wasActive=Object.fromEntries(LAYER_ORDER.map(([tab])=>[tab,layerEnabled(face.settings,tab)])),spots=deepCopy(ensureSettings(face).concealer.edits||[]);
 const plan=buildFaceMakeup(face,Number.isFinite(strength)?strength:undefined);face.settings=plan.settings;face.settings.finish.blend=face.blendPref??BLEND_PREF;applyGlossyDefault(face,ADVICE_LOOK_ID,plan.strength);face.__acneSkin=false;const fineB=analyzeSkinBlemishes(face,true),fineN=fineB?fineB.spots.filter(sp=>sp.strength>=1.3).length:0;/* V5.67 marks already half-covered (grey, not red) are missed by the coarse scan – the fine scan opens the concealer too */face.settings.concealer.edits=(plan.blem&&plan.blem.count>=3)||fineN>=3?blemishConcealerEdits(face,spots,'ai'):spots;if(face.blemishSmoothPref!=null)applyBlemishSmooth(face,face.blemishSmoothPref);applyMarkFade(face,face.markFadePref??autoMarkFade(face));/* V5.68 like a foundation, every AI face gets its tone evened; more marks, more fading – V5.69 the user's own amount (Looks panel) wins *//* V5.67 the AI fades the marks it found (the faint ones a dab threshold leaves) */if(face.__acneSkin){const C=face.settings.concealer;C.evenTone=Math.max(Number(C.evenTone)||0,85);C.blemishSmooth=face.blemishSmoothPref??Math.max(Number(C.blemishSmooth)||0,22);for(const side of ['left','right']){const B=face.settings.blush?.[side];if(B&&Number(B.intensity)>0){B.intensity=Math.round(B.intensity*.70);B.color=hueToward(B.color,'#eea48e',.40);}}/* V5.66 a sheer peach flush – pink over acne skin brought the redness back */}/* V5.66 acne skin: the redness around the spots is evened too */face.layerList=undefined;face.look=null;face.lookEyes={};
 LOOK_EYE_FOCUS.__advice={aegyo:plan.aegyo,inner:plan.inner,crease:null,lens:null};applyLookEyeFocus(face,'__advice',plan.strength);
 for(const [tab]of LAYER_ORDER)recordLayerActivation(face,tab,wasActive[tab]);
 face.adviceApplied=true;face.look={id:ADVICE_LOOK_ID,strength:plan.strength};applyLookEdits(face);clearGuidesForMakeup();renderLooks();renderControls();scheduleRender();
 setStatus('Đã dựng trang điểm riêng cho Người '+(state.faces.indexOf(face)+1)+' từ phân tích gương mặt ('+plan.strength+'%). Có thể lưu thành công thức hoặc chỉnh tiếp từng công cụ.');
}
// V4.62 the user can pick the colour season; the AI rebuilds its makeup (and a look's AI fit) with that palette.
function chooseSeason(k){
 const face=selectedFace();if(!face)return;face.seasonChoice=k==='auto'?undefined:k;
 if(face.look&&face.look.id!==ADVICE_LOOK_ID&&AI_FIT_LOOKS)applyLook(face.look.id,face.look.strength);
 else applyFaceAdvice(face.look?.id===ADVICE_LOOK_ID?face.look.strength:undefined);
 const P=SEASON_PALETTES[proFaceAnalysis(face).season];setStatus('Mùa màu: '+P.name+(k==='auto'?' (tự động)':' (bạn chọn)')+' – đã dựng lại bảng màu má, môi, mắt, kẻ và mày.');
}
function adviceRecipeName(face){return 'Gợi ý · Người '+(state.faces.indexOf(face)+1);}
function saveAdviceRecipe(){
 const face=selectedFace();if(!face)return null;
 try{ensureSettings(face);const recipe=RAY_RECIPE_CODEC.createRecipeFromFace(face,{name:adviceRecipeName(face)});persistRecipes([recipe,...recipeLibrary]);attachRecipe(face,recipe);renderRecipeLibrary();renderRecipeStatus();$('adviceMsg').textContent='Đã lưu “'+recipe.name+'” vào Công thức đã lưu.';return recipe;}
 catch(e){$('adviceMsg').textContent='Không lưu được: '+e.message;return null;}
}
function copyAdviceRecipe(){
 const face=selectedFace();if(!face)return;
 try{ensureSettings(face);const text=RAY_RECIPE_CODEC.stringify(RAY_RECIPE_CODEC.createRecipeFromFace(face,{name:adviceRecipeName(face)}));$('adviceCode').value=text;$('adviceCode').select();
  const done=()=>{$('adviceMsg').textContent='Đã chép mã công thức – dán vào ô này trên máy khác để dùng lại.';};
  if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(done,()=>{$('adviceMsg').textContent='Mã công thức đã hiện trong ô – chọn và sao chép.';});else done();}
 catch(e){$('adviceMsg').textContent='Không tạo được mã: '+e.message;}
}
function applyAdviceCode(){
 const text=$('adviceCode').value.trim();if(!text){$('adviceMsg').textContent='Dán hoặc gõ mã công thức vào ô trước.';return;}
 const imported=importRecipeText(text);if(!imported){$('adviceMsg').textContent='Mã công thức chưa hợp lệ – kiểm tra lại (xem thông báo ở mục Công thức).';return;}
 applySavedRecipe(imported.id);$('adviceMsg').textContent='Đã nhập và áp “'+imported.name+'” cho người đang chọn.';
}
function renderFaceAdvice(){
 const box=$('faceAdvice'),face=selectedFace();if(!box)return;if(!face||!state.img){box.hidden=true;return;}
 let plan;try{plan=buildFaceMakeup(face);}catch(e){console.warn(e);box.hidden=true;return;}
 box.hidden=false;
 const autoS=plan.PA?.autoSeason,cur=face.seasonChoice||'auto',sName=k=>SEASON_PALETTES[k].name.split(' ')[0],dots=k=>{const P=SEASON_PALETTES[k];return `<i style="background:${P.blush}"></i><i style="background:${P.lip}"></i><i style="background:rgb(${P.shadow.join(',')})"></i>`;};
 box.innerHTML=`<h4>✦ Tư vấn chuyên gia trang điểm cho gương mặt này</h4><div class="season-pick" role="group" aria-label="Chọn mùa màu"><span>Mùa màu:</span>${['auto','spring','summer','autumn','winter'].map(k=>`<button type="button" class="season-pill${cur===k?' selected':''}" data-season="${k}">${k==='auto'?'Tự động'+(autoS?' ('+sName(autoS)+')':''):sName(k)}${k==='auto'&&autoS?dots(autoS):k!=='auto'?dots(k):''}</button>`).join('')}</div><div class="sculpt-map"><canvas id="sculptMap" width="240" height="280" aria-label="Bản đồ khối theo khung mặt"></canvas><div class="sculpt-legend"><b>Bản đồ khối 3D</b><span><i class="sh"></i>Tạo khối (tối mềm)</span><span><i class="hl"></i>Bắt sáng</span><small>Đo từ cấu trúc 3D của gương mặt này: chỗ đậm là chỗ cần sửa nhiều.</small></div></div><div class="struct-pick" role="group" aria-label="Sửa khung mặt"><span>Khung mặt (bấm để sửa nếu AI đoán chưa đúng):</span>${(()=>{const S=faceStructure(face);return STRUCT_CHIPS.map(([k,l])=>`<button type="button" class="struct-chip${S[k]>=.4?' selected':''}${face.structOverride&&k in face.structOverride?' user':''}" data-struct="${k}" aria-pressed="${S[k]>=.4}">${l}</button>`).join('');})()}</div><ul>${plan.why.map(w=>'<li>'+w+'</li>').join('')}</ul><p class="advice-reco">Không dùng look có sẵn: mọi công cụ được tính từ gương mặt và ánh sáng ảnh, độ đậm ${plan.strength}%.</p><button type="button" class="primary" id="btnApplyAdvice">✦ Dựng trang điểm cho gương mặt này</button><div class="advice-recipe"><button type="button" class="outline small" id="btnSaveAdvice">Lưu thành công thức</button><button type="button" class="outline small" id="btnCopyAdvice">Chép mã công thức</button></div><label class="advice-code-label" for="adviceCode">Nhập công thức (dán / gõ mã)</label><textarea id="adviceCode" rows="3" spellcheck="false" placeholder="Dán mã công thức RAY ở đây…"></textarea><button type="button" class="outline small" id="btnApplyAdviceCode">Áp công thức này</button><p id="adviceMsg" class="advice-msg" role="status"></p>`;
 try{drawSculptMap(face);}catch(e){console.warn('sculpt map',e);}
 $('btnApplyAdvice').onclick=()=>applyFaceAdvice();
 box.querySelectorAll('.season-pill').forEach(b=>b.onclick=()=>chooseSeason(b.dataset.season));box.querySelectorAll('.struct-chip').forEach(b=>b.onclick=()=>toggleStructure(b.dataset.struct));$('btnSaveAdvice').onclick=saveAdviceRecipe;$('btnCopyAdvice').onclick=copyAdviceRecipe;$('btnApplyAdviceCode').onclick=applyAdviceCode;
}
// V4.79 the sculpt map shown in the advice card: the face with its own shade (brown) and light (gold) zones
function drawSculptMap(face){
 const cv=$('sculptMap');if(!cv||!state.img)return;const W=state.width,H=state.height,b=faceBounds(face.raw||face.landmarks),bw=b.r-b.l,bh=b.b-b.t;
 const x0=Math.max(0,(b.l-bw*.10)*W),y0=Math.max(0,(b.t-bh*.14)*H),x1=Math.min(W,(b.r+bw*.10)*W),y1=Math.min(H,(b.b+bh*.04)*H);if(!(x1-x0>4&&y1-y0>4))return;
 const cw=cv.width,ch=Math.round(cw*(y1-y0)/(x1-x0));cv.height=ch;const g=cv.getContext('2d');g.drawImage(state.img,x0,y0,x1-x0,y1-y0,0,0,cw,ch);
 g.fillStyle='rgba(255,255,255,.18)';g.fillRect(0,0,cw,ch);
 const Z=sculptZones(face,W,H),sx=cw/(x1-x0),sy=ch/(y1-y0),ov=document.createElement('canvas');ov.width=cw;ov.height=ch;const og=ov.getContext('2d');
 const draw=(q,rgb,k)=>{const R=q.rx*sx;if(!(R>.5))return;const g=og;g.save();g.translate((q.c.x-x0)*sx,(q.c.y-y0)*sy);g.rotate(q.angle||0);g.scale(1,q.ry*sy/R);const a=clamp(q.amt,0,1)*k,gr=g.createRadialGradient(0,0,0,0,0,R);gr.addColorStop(0,`rgba(${rgb},${a})`);gr.addColorStop(.55,`rgba(${rgb},${a*.5})`);gr.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=gr;g.beginPath();g.arc(0,0,R,0,Math.PI*2);g.fill();g.restore();};
 for(const q of Z.shade)draw(q,'92,44,22',.95);for(const q of Z.light)draw(q,'255,236,170',.95);
 // only on the face, like the real makeup (the skin mask clips it there too)
 try{og.globalCompositeOperation='destination-in';og.beginPath();pathSmoothClosed(og,faceRegionPoints(face,W,H).map(q=>({x:(q.x-x0)*sx,y:(q.y-y0)*sy})));og.fillStyle='#fff';og.fill();}catch(e){}
 g.drawImage(ov,0,0);
}
// END V4.37 FACE ADVICE
function lookLabel(id){return id===ADVICE_LOOK_ID?'Gợi ý dựng riêng (AI đo gương mặt)':LOOKS[id]?.label||id;}
function renderLooks(){
 try{renderFaceAdvice();}catch(e){console.warn(e);}
 const f=selectedFace(),look=f?.look?.id||null;
 for(const b of document.querySelectorAll('.look-card')){
  b.disabled=!f;b.classList.toggle('selected',b.dataset.look===look);b.setAttribute('aria-pressed',String(b.dataset.look===look));
 }
 // Keep the active preset visible when switching between faces; do not scroll the page itself.
 const list=$('lookList'),active=look?list.querySelector(`.look-card[data-look="${look}"]`):null;
 if(active){const left=active.offsetLeft-list.offsetLeft,right=left+active.offsetWidth;
  if(left<list.scrollLeft)list.scrollLeft=left;
  else if(right>list.scrollLeft+list.clientWidth)list.scrollLeft=right-list.clientWidth;
 }
 const strength=$('lookStrength'),caption=$('lookSummary'),value=$('lookStrengthValue');
 strength.disabled=!f||!look;strength.value=f?.look?.strength??LOOK_DEFAULT_STRENGTH;
 {const bl=$('lookBlend');if(bl){const v=f?Math.round(Number(f.settings?.finish?.blend??BLEND_PREF)):BLEND_PREF;bl.disabled=!f;bl.value=v;$('lookBlendValue').textContent=v+'%';}}
 syncMarkFadeUI(f);syncBlemishSmoothUI(f);
 syncGlossyUI(f);
 value.textContent=look?strength.value+'%':'—';
 {const box=$('lookRestore');if(box){box.hidden=!f||!look;if(!box.hidden){const n=lookEditCount(f);$('lookEditNote').textContent=n?`Bạn đã chỉnh ${n} công cụ – giữ nguyên khi kéo Độ đậm.`:'Chỉnh bất kỳ công cụ nào – look vẫn giữ, có thể hoàn lại.';$('btnLookReset').disabled=!n;}}}
 caption.textContent=!f?'Nhận diện trước khi thử':look?'Đang áp: '+lookLabel(look):'Chọn một phong cách';
 renderLayerStrip();
 const fdb=$('photoFeedback');
 fdb.hidden=!f||!anyMakeup(f.settings);
 if(!fdb.hidden)$('photoFeedbackText').textContent=look?'Đang xem · '+lookLabel(look):'Đang xem · Makeup tùy chỉnh';
}
function anyMakeup(s){return !!s&&Object.keys(TABS).some(tab=>layerEnabled(s,tab));}
const LAYER_ORDER=[
 ['autolight','Ánh sáng tự động'],
 ['skin','Da'],['skintexture','Kết cấu da'],['age','Trẻ / già da'],['skintone','Nhuộm da'],['primer','Kem lót'],['colorcorrect','Triệt sắc'],['foundation','Kem nền'],['cushion','Phấn nước'],['concealer','Che khuyết điểm'],
 ['contour','Tạo khối'],['blush','Má hồng'],['powder','Phấn phủ'],['finish','Finish Skin'],['highlight','Bắt sáng'],['gloss','Phủ bóng'],['skinlight','Ánh sáng da'],
 ['lens','Kính áp tròng'],['shadow','Phấn mắt'],['eyelid','Bọng mắt · Kích mí'],['liner','Eyeliner'],['lashes','Mi mắt'],['eyesize','Mắt to · nhỏ'],['brow','Chân mày'],['lip','Môi'],['beautymarks','Bút vẽ · Tàn nhang']
];
function normalizeLayerOrder(order){
 const ids=LAYER_ORDER.map(([id])=>id),valid=new Set(ids),seen=new Set();
 return [...(Array.isArray(order)?order:[]),...ids].filter(id=>valid.has(id)&&!seen.has(id)&&seen.add(id));
}
function faceLayerOrder(face){return normalizeLayerOrder(face?.layerOrder);}
function recordLayerActivation(face,tab,wasActive){
 face.layerList??=[];if(layerEnabled(face.settings,tab)&&!face.layerList.includes(tab)){face.layerList.push(tab);face.layerOrder=faceLayerOrder(face);}
}
function moveLayer(tab,direction){
 const face=selectedFace();if(!face)return;
 const order=faceLayerOrder(face),active=layerListOf(face),i=active.indexOf(tab),neighbor=active[i+(direction==='up'?-1:1)];
 if(!neighbor)return;checkpoint();const a=order.indexOf(tab),b=order.indexOf(neighbor);[order[a],order[b]]=[order[b],order[a]];face.layerOrder=order;
 clearGuidesForMakeup();renderLayerStrip();scheduleRender();setStatus('Đã đổi thứ tự lớp cho Người '+(state.faces.indexOf(face)+1)+'. Lớp ở dưới được phủ sau; giữ Xem gốc để so sánh.');
}
function recommendedLayerOrder(){const face=selectedFace();if(!face)return;checkpoint();face.layerOrder=LAYER_ORDER.map(([id])=>id);clearGuidesForMakeup();renderLayerStrip();scheduleRender();setStatus('Đã xếp lại các lớp theo thứ tự gợi ý cho người đang chọn.');}
function layerEnabled(settings,tab){
 if(HIDDEN_TOOLS.has(tab))return false;const s=settings?.[tab];if(!s||s.enabled===false)return false;
 if(!TABS[tab].sides)return layerConfigActive(s,tab);
 if(TABS[tab].sides)return ['left','right'].some(side=>layerConfigActive(s[side],tab));
}
function layerConfigActive(s,tab){
 if(!s||s.enabled===false)return false;
 if(tab==='brow')return (s.intensity||0)>0||Math.abs(Number(s.originalStrength)||0)>0;
 if(tab==='eyesize')return Math.abs(Number(s.size)||0)>0||Math.abs(Number(s.shape)||0)>0;
 if(tab==='eyelid')return (s.intensity||0)>0||(Number(s.aegyo)||0)>0;
 if(tab==='lip')return s.shapeOnly===true||(s.intensity||0)>0||(Number(s.balance)||0)>0||(Number(s.sideL)||0)!==0||(Number(s.sideR)||0)!==0;
 if(tab==='concealer')return (s.intensity||0)>0||(Number(s.blemishSmooth)||0)>0||(Number(s.markFade)||0)>0||((s.spot??85)>0&&(s.edits||[]).some(e=>e.mode!=='erase'));
 if(tab==='skin')return ['smooth','brighten','glow'].some(k=>(s[k]||0)>0);
 if(tab==='age')return ['smileLines','wrinkles'].some(k=>Math.abs(Number(s[k])||0)>0);
 if(tab==='finish')return (s.intensity||0)>0||(s.harmonize||0)>0||Object.values(s.regions||{}).some(cfg=>cfg.enabled!==false&&(cfg.intensity||0)>0);
 if(tab==='skinlight')return (s.intensity||0)>0&&(s.shine||0)>0;
 if(tab==='gloss')return (s.intensity||0)>0||(s.glossy||0)>0||(s.bloom||0)>0||s.glossyLips==='matte';
 if(tab==='skintexture')return (s.intensity||0)>0&&['blemishes','darkCircles','uneven','pores'].some(key=>(s[key]||0)>0);
 return (s.intensity||0)>0;
}
function activateLayerConfig(s,tab){
 s.enabled=true;if(layerConfigActive(s,tab))return;
 if(tab==='autolight'){s.intensity=65;}
 else if(tab==='skin'){s.smooth=32;s.brighten=10;}
 else if(tab==='age'){s.smileLines=-35;s.wrinkles=-35;}
 else if(tab==='finish'){s.intensity=55;}
 else if(tab==='skinlight'){s.intensity=60;if(!s.shine)s.shine=45;}
 else if(tab==='lip'){s.intensity=82;s.shapeOnly=true;}/* V5.51 turning Môi on keeps the lips' own colour – a lipstick goes on once a colour is picked */
 else if(tab==='eyelid'){s.aegyo=65;if(!s.aegyoStyle)s.aegyoStyle='korean';}/* V5.28 the tool opens with the aegyo-sal; the crease is its own slider */
 else if(tab==='skintexture'){s.intensity=60;if(!['blemishes','darkCircles','uneven','pores'].some(key=>s[key]>0)){s.blemishes=40;s.pores=20;}}
 else s.intensity=({colorcorrect:55,primer:60,cushion:58,powder:60,gloss:60,brow:78,lip:82,blush:68,shadow:60,liner:62,lashes:78,skintone:48,foundation:55,concealer:48,contour:52,highlight:50})[tab]??60;
}
function renderLayerStrip(){
 const container=$('layerStrip');if(!container)return;if(inlineLayerUpdating){syncInlineLayerEditors(container);renderRecipeStatus();renderStepSaves();return;}
 const face=selectedFace(),settings=face?.settings,order=faceLayerOrder(face),active=layerListOf(face),labels=Object.fromEntries(LAYER_ORDER);
 $('layerSummary').textContent=face?active.length+' lớp · '+active.filter(id=>layerEnabled(settings,id)).length+' đang bật':'Chưa chọn khuôn mặt';$('btnRecommendedOrder').disabled=!face;
 const notice=$('layerOrderNotice');if(notice){const colorIds=['contour','blush','highlight','gloss','skinlight'],baseIds=['autolight','skin','skintexture','age','skintone','primer','colorcorrect','foundation','cushion','concealer'];const applied=active.filter(id=>layerEnabled(settings,id));const lateBase=applied.some((id,i)=>baseIds.includes(id)&&applied.slice(0,i).some(x=>colorIds.includes(x)));notice.textContent=lateBase?'Thứ tự riêng: đang có lớp nền sau lớp màu. Bấm Thứ tự gợi ý để đưa nền về trước.':'Thứ tự xử lý được giữ khi chỉnh. Bật/tắt từng lớp để so sánh tác dụng trên ảnh.';notice.classList.toggle('warn',lateBase);}
 container.replaceChildren();const inactive=document.createElement('div');inactive.className='layer-inactive';
 for(const id of order){
  if(HIDDEN_TOOLS.has(id))continue;const on=active.includes(id),button=document.createElement('button');button.type='button';button.dataset.layerSelect=id;
  button.className='layer-chip'+(on?' on':'');button.textContent=(on?(active.indexOf(id)+1)+'. ':'○ ')+labels[id]+(on&&!layerEnabled(settings,id)?' · Tắt / 0%':'');button.disabled=!face;
  button.addEventListener('click',()=>selectTool(id));
  if(on){const row=document.createElement('div');row.className='layer-row'+(!layerEnabled(settings,id)?' muted':'');row.dataset.layer=id;row.append(button);
   for(const [direction,label]of [['up','↑'],['down','↓']]){const move=document.createElement('button');move.type='button';move.className='layer-move';move.dataset.layer=id;move.dataset.layerMove=direction;move.textContent=label;move.setAttribute('aria-label',labels[id]+(direction==='up'?' vẽ sớm hơn':' phủ sau hơn'));move.disabled=direction==='up'?active[0]===id:active.at(-1)===id;move.addEventListener('click',()=>moveLayer(id,direction));row.append(move)}const toggleLabel=document.createElement('label');toggleLabel.className='layer-toggle-label';const toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=layerEnabled(settings,id);toggle.dataset.layerToggle=id;toggle.setAttribute('aria-label','Bật / tắt lớp '+labels[id]);toggle.addEventListener('change',()=>toggleMakeupLayer(id,toggle.checked));toggleLabel.append(toggle,document.createTextNode('Bật lớp'));const remove=document.createElement('button');remove.type='button';remove.className='layer-delete';remove.dataset.layerDelete=id;remove.textContent='Xóa lớp';remove.setAttribute('aria-label','Xóa lớp '+labels[id]);remove.addEventListener('click',()=>deleteMakeupLayer(id));row.append(toggleLabel,remove);const editor=makeInlineLayerEditor(liveInlineTarget(face,id)),orderTools=document.createElement('div');orderTools.className='inline-layer-order';const orderLabel=document.createElement('span');orderLabel.textContent='Thứ tự phủ';orderTools.append(orderLabel,...row.querySelectorAll('.layer-move'));editor.querySelector('.inline-more-controls').append(orderTools);row.append(editor);container.append(row);
  }else inactive.append(button);
 }container.append(inactive);syncInlineLayerEditors(container);renderRecipeStatus();renderStepSaves();
}
function clearGuidesForMakeup(){
 state.showSkinMask=false;
 if(state.manual)return;
 state.showGuides=false;$('showGuides').checked=false;$('btnClearGuides').textContent='Hiện đường viền';renderGuides();
}
// V4.48 Eye focus: every look also dresses the EYES – aegyo-sal (bọng mắt) under the lower
// lashes, a soft lid crease, a light at the inner corner and, for some looks, a natural contact lens.
// Eyelid / lens chosen by the user are kept; ones put on by a previous look are replaced.
const LOOK_EYE_FOCUS_DEFAULT={aegyo:.75,crease:{style:'natural',intensity:30},inner:.6,lens:null};
const LOOK_EYE_FOCUS={
 soft_natural:{aegyo:.6,inner:.45},rose_soft:{aegyo:.6,inner:.45},rose_film:{aegyo:.55,inner:.4},fresh:{aegyo:.6,inner:.45},
 bronze_luxe:{aegyo:.55,crease:{style:'tapered',intensity:36},inner:.5},tea:{aegyo:.6},sun:{aegyo:.65},
 doll_flush:{aegyo:1,crease:{style:'parallel',intensity:40},inner:.8,lens:{style:'choco',intensity:55,size:34}},
 asian_cat:{aegyo:.85,crease:{style:'tapered',intensity:38},inner:.7,lens:{style:'brownNatural',intensity:55,size:28}},
 editorial_cool:{aegyo:.6,crease:{style:'tapered',intensity:40},inner:.5,lens:{style:'greyTay',intensity:42,size:26}},
 missvn_red:{aegyo:.75,crease:{style:'parallel',intensity:38},inner:.7,lens:{style:'brownNatural',intensity:48,size:26}},
 stage_glam:{aegyo:.8,crease:{style:'parallel',intensity:40},inner:.85,lens:{style:'hazel',intensity:50,size:30}},
 pink_crystal:{aegyo:.9,crease:{style:'parallel',intensity:36},inner:.75,lens:{style:'brownNatural',intensity:45,size:28}},
 rose_jelly:{aegyo:.9,inner:.7},peach:{aegyo:.9,inner:.7},rose_boudoir:{aegyo:.95,inner:.75,lens:{style:'choco',intensity:45,size:30}},
 xt_puredesire:{aegyo:1,crease:{style:'parallel',intensity:42},inner:.85,lens:{style:'choco',intensity:58,size:36}},
 xt_genki:{aegyo:.9,crease:{style:'natural',intensity:34},inner:.75,lens:{style:'brownNatural',intensity:50,size:30}},
 xt_peachblossom:{aegyo:1,crease:{style:'parallel',intensity:40},inner:.85,lens:{style:'hazel',intensity:50,size:32}},
 xt_sunkissed:{aegyo:.85,crease:{style:'natural',intensity:32},inner:.7,lens:{style:'brownNatural',intensity:45,size:28}},
 tv_school:{aegyo:.85,inner:.7,sparkle:.25,noseBlush:.3},
 pro_bright:{aegyo:1,aegyoStyle:'korean',inner:.8},
 tv_doll:{aegyo:1,aegyoStyle:'doll',crease:{style:'parallel',intensity:36},inner:.9,lens:{style:'choco',intensity:55,size:34},sparkle:1,mole:true,noseBlush:.45}
};
// V4.83 look accents: glitter under the eyes, a beauty mark and a flush on the nose tip. They are ordinary brush marks
// (editable / erasable in "Bút vẽ"), recognised by their colours so a new look replaces them.
const LOOK_SPARKLE_COLOR='#fffdf6',LOOK_MOLE_COLOR='#3a2622',LOOK_NOSE_TINT='#ef8fa2';
// V4.85 "Bóng loáng" (Phủ bóng → glossy + bloom): the glassy doll finish is ONE amount. Looks built around it carry their
// own amount (scaled by the look strength); once the person moves the slider, that amount follows them to every look.
const GLOSSY_KEYS=new Set(['glossy','bloom','glossySkin','glossyGlitter','glossyEyes','glossyLips','glossyHalo']),GLOSSY_BLOOM_RATIO=.55;
const LOOK_GLOSSY={pro_bright:{glossy:34,bloom:26},tv_doll:{glossy:72,bloom:42},tv_school:{glossy:38,bloom:22}};
function applyGlossyDefault(f,id,strength){const g=ensureSettings(f).gloss,def=LOOK_GLOSSY[id];
 if(Number.isFinite(f.glossyPref)){g.glossy=f.glossyPref;g.bloom=Math.round(f.glossyPref*GLOSSY_BLOOM_RATIO);}
 else if(def){const k=clamp((Number(strength)||0)/LOOK_DEFAULT_STRENGTH,.45,1.15);g.glossy=Math.round(clamp(def.glossy*k,0,100));g.bloom=Math.round(clamp(def.bloom*k,0,100));}
 else{g.glossy=0;g.bloom=0;}
 // V4.88 the person's choice of parts (shine but no glitter, matte lips…) follows them to every look
 for(const [k,v]of Object.entries(f.glossyParts||{}))if(GLOSSY_PART_KEYS.includes(k))g[k]=v;
 if(g.glossy>0||g.bloom>0||g.glossyLips==='matte')g.enabled=true;}
const GLOSSY_PART_KEYS=['glossySkin','glossyGlitter','glossyEyes','glossyLips','glossyHalo'];
function glossyPart(g,k){const v=g?.[k];return k==='glossyLips'?(['jelly','keep','matte'].includes(v)?v:'jelly'):clamp(Number(v??100),0,100)/100;}
function clearLookAccents(face){const cfg=ensureSettings(face).beautymarks;cfg.marks=(cfg.marks||[]).filter(q=>!(((q.kind==='glowpaint'||q.kind==='mole')&&q.color===LOOK_SPARKLE_COLOR)||(q.kind==='mole'&&q.color===LOOK_MOLE_COLOR)||(q.kind==='tintpaint'&&q.color===LOOK_NOSE_TINT)));}
function addLookAccents(face,e,feat){
 const cfg=ensureSettings(face).beautymarks,W=guide.width||state.previewW,H=guide.height||state.previewH,F=faceFrame(face,W,H),fw=faceSizePx(face,W,H).w,lm=face.landmarks;let g=cfg.marks.reduce((n,q)=>Math.max(n,q.g||0),0),added=0;
 const put=(p,size,opacity,kind,color,softness)=>{const q=toF(F,p);cfg.marks.push({s:clamp(q.s/F.em,-20,20),t:clamp(q.t/F.em,-20,20),size:clamp(size/fw*100,.1,8),color,opacity:clamp(opacity,0,1),softness,kind,g});added++;};
 for(const side of ['left','right']){const G=eyeGeometry(face,side,W,H);if(!G)continue;const lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),ew=G.width;g++;
  // glitter: fine specks scattered (not in a row) over the under-eye and upper cheek, mostly faint with a few bright ones
  if(e.sparkle>0){const rnd=(i,k)=>{const x=Math.sin(i*12.9898+k*78.233+(side==='left'?3.1:7.7))*43758.5453;return x-Math.floor(x);},n=Math.round(6+20*e.sparkle);
   for(let i=0;i<n;i++){const u=-.02+rnd(i,1)*1.08,d=.22+1.15*Math.pow(rnd(i,2),1.35),p=G.at(clamp(u,-.1,1.08),v47SmoothEyeCurve(G,lower,clamp(u,0,.99))-ew*d*.55),big=rnd(i,3);
    put(p,Math.max(.35,ew*(.005+.011*big*big)),(.30+.70*Math.pow(rnd(i,4),.7))*(.55+.45*big)*Math.min(1,e.sparkle*1.15)*feat,'mole',LOOK_SPARKLE_COLOR,.55);}}
  if(e.mole&&side==='right'){const p=G.at(.62,v47SmoothEyeCurve(G,lower,.62)-ew*.42);put(p,Math.max(.6,ew*.032),.85*feat,'mole',LOOK_MOLE_COLOR,.35);}
 }
 if(e.noseBlush>0&&lm[4]&&lm[5]){g++;const tip=pxy(lm[4],W,H),up=pxy(lm[5],W,H);put(tip,fw*.050,Math.min(1,e.noseBlush*1.5)*feat,'tintpaint',LOOK_NOSE_TINT,.95);put(pair(tip,up,.6),fw*.040,Math.min(1,e.noseBlush*1.1)*feat,'tintpaint',LOOK_NOSE_TINT,.95);}
 if(added){cfg.enabled=true;if(!(cfg.intensity>0))cfg.intensity=100;}
}
// the look's inner-corner light is recognised by its colour, so saved recipes keep only standard mark fields
const INNER_GLOW_COLOR='#fff3eb';
function addInnerCornerGlow(face,amount){
 const cfg=ensureSettings(face).beautymarks,W=guide.width||state.previewW,H=guide.height||state.previewH,F=faceFrame(face,W,H),fw=faceSizePx(face,W,H).w;
 cfg.marks=cfg.marks.filter(q=>!(q.kind==='glowpaint'&&q.color===INNER_GLOW_COLOR));let g=cfg.marks.reduce((n,q)=>Math.max(n,q.g||0),0);
 for(const side of ['left','right']){
  const G=eyeGeometry(face,side,W,H);if(!G)continue;const lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),r=G.width*.075;g++;
  for(const [u,dv,k] of [[.93,-.30,.9],[.99,-.05,1],[1.04,.15,.75],[.86,-.55,.55]]){
   const p=G.at(u,v47SmoothEyeCurve(G,lower,Math.min(u,.99))+r*dv),q=toF(F,p);
   cfg.marks.push({s:clamp(q.s/F.em,-20,20),t:clamp(q.t/F.em,-20,20),size:clamp(r*(.8+.4*k)/fw*100,.1,8),color:INNER_GLOW_COLOR,opacity:clamp(.62*amount*k,0,1),softness:.9,kind:'glowpaint',g});
  }
 }
}
// V4.52 lashes fitted to EACH person: the look keeps its lash family, but length, curl, lower lashes and the
// liner tail follow this eye – hooded/narrow eyes get more curl and a shorter tail (a long wing hides under the
// lid), small eyes get longer lashes and more lower lashes, big/round eyes get shorter, flatter, more elongating ones.
function fitLashesToFace(f,opts={}){
 const W=state.previewW||photo.width,H=state.previewH||photo.height,s=f.settings,notes=new Set();
 for(const side of opts.sides||['left','right']){
  const L=s.lashes[side],N=s.liner[side];if(!L||!(Number(L.intensity)>0))continue;
  // V4.57 realism caps: no look may turn the lashes into a heavy black brush or long lower sticks
  L.length=Math.min(Number(L.length)||100,112);L.thickness=Math.min(Number(L.thickness)||100,100);L.density=Math.min(Number(L.density)||100,106);
  // V5.46 LOOK LASHES REFINED – a makeup artist's soft set, not a black brush: finer and less clumped strands (spiky
  // mascara stars read harsh), a lighter coat, a thinner rim, short soft lower lashes that follow the lid
  L.intensity=Math.min(Number(L.intensity)||0,74);L.mascara=Math.min(Number(L.mascara??80),62);L.thickness=Math.min(Number(L.thickness)||100,86);L.density=Math.min(Number(L.density)||100,98);
  L.rimWidth=Math.min(Number(L.rimWidth)||100,78);L.lower=Math.min(Number(L.lower)||0,34);L.lowerThickness=Math.min(Number(L.lowerThickness)||90,80);L.lowerLength=Math.min(Number(L.lowerLength)||100,96);if(L.lowerStyle==='spikes')L.lowerStyle='follow';L.lowerLength=Math.min(Number(L.lowerLength)||100,116);L.lowerThickness=Math.min(Number(L.lowerThickness)||90,135);/* V4.93 fine grouped lower lashes may be clearer */
  const G=eyeGeometry(f,side,W,H);if(!G)continue;let open=.3,ratio=.23,yaw=0;try{open=eyeOpening(f,side,W,H,G)/G.width;const B=eyeBalance(f,side,W,H,G);ratio=B.ratio;yaw=B.yaw||0;}catch(e){}
  // V4.76 on a turned face the far eye is foreshortened: it is not a small eye, and its lashes stay shorter and lighter
  const turn=clamp((Math.abs(yaw)-.15)/.25,0,1),farEye=turn>0&&(yaw<0?side==='left':side==='right');
  const len=k=>{L.length=Math.round(clamp((Number(L.length)||100)*k,60,160));};
  if(open<.30)len(clamp(.80+open,.86,1));
  // V4.74 the lower lid sits close to the lashes on a narrow / smiling eye: short, sparse lower lashes
  if(open<.34){const k=clamp(.62+open*1.1,.82,1);L.lowerLength=Math.round((Number(L.lowerLength)||100)*k);L.lower=Math.round((Number(L.lower)||0)*clamp(.6+open*1.3,.88,1));L.lowerDensity=Math.round((Number(L.lowerDensity)||90)*k);if(L.lowerStyle==='spikes')L.lowerStyle='follow';notes.add('mắt híp/cười → mi dưới ngắn, thưa');}
  if(open<.25){L.curl=Math.min(95,(Number(L.curl)||60)+14);len(.97);L.lower=Math.min(100,(Number(L.lower)||0)+8);if(N&&Number(N.intensity)>0&&!opts.lashesOnly)N.length=Math.round(clamp((Number(N.length)||100)*.85,60,160));notes.add('mắt hẹp/mí lót → mi cong hơn, đuôi kẻ ngắn');}
  if(farEye){len(1-.06*turn);L.lower=Math.round((Number(L.lower)||0)*(1-.4*turn));L.lowerLength=Math.round((Number(L.lowerLength)||100)*(1-.15*turn));notes.add('mặt nghiêng → mi mắt xa ngắn, nhẹ theo phối cảnh');}
  if(turn>.3){/* eye size is unreadable on a turned face */}else if(ratio<.185){len(1.04);L.density=Math.min(108,(Number(L.density)||100)+4);L.lower=Math.min(100,(Number(L.lower)||0)+10);L.eyePop=Math.min(100,(Number(L.eyePop)||60)+6);notes.add('mắt nhỏ so với mặt → mi dài hơn, thêm mi dưới');}
  else if(ratio>.25){len(.93);L.lower=Math.max(0,(Number(L.lower)||0)-8);notes.add('mắt to → mi ngắn gọn');}
  if(open>.36){L.curl=Math.max(30,(Number(L.curl)||60)-6);if(L.style==='tplDoll'){Object.assign(L,{style:'tplWispy'});notes.add('mắt tròn → mi wispy kéo dài mắt');}}
 }
 return [...notes];
}
function applyLookEyeFocus(f,id,strength){
 const alpha=clamp(Number(strength)||0,0,100)/100,feat=alpha>0?Math.min(1,.42+.58*alpha):0;if(!(feat>0))return;
 const e={...LOOK_EYE_FOCUS_DEFAULT,...(LOOK_EYE_FOCUS[id]||{})},s=f.settings,mine=f.lookEyes||{};f.lookEyes={};
 try{
  {s.beautymarks.marks=(s.beautymarks.marks||[]).filter(q=>!(q.kind==='aegyo'&&q.color==='#ffe9de'));
   const tiny=clamp(Number(f.__tinyEyes)||0,0,1);
   for(const side of ['left','right']){const lid=s.eyelid[side];if(!lid)continue;
    if(e.aegyo>0&&(!(Number(lid.aegyo)>0)||mine.aegyo)){Object.assign(lid,{enabled:true,aegyo:Math.round(clamp(e.aegyo*.66*(.55+.45*feat),0,1)*100*(1-.5*tiny))/* V5.58 a light touch, as artists do */,aegyoStyle:e.aegyoStyle||(e.aegyo>=.95?'korean':e.aegyo>=.85?'korean':'natural'),aegyoSize:Math.round((e.aegyoSize||100)*(1-.2*tiny))});f.lookEyes.aegyo=true;}
    else if(!(e.aegyo>0)&&mine.aegyo)lid.aegyo=0;}
   if(e.aegyo>0)s.eyelid.enabled=true;}
  if(e.inner>0)addInnerCornerGlow(f,e.inner);
  clearLookAccents(f);if(e.sparkle>0||e.mole||e.noseBlush>0)addLookAccents(f,e,feat);
  if(e.aegyo>0||e.inner>0){s.beautymarks.enabled=true;s.beautymarks.intensity=100;for(const q of s.beautymarks.marks)if(q.kind==='glowpaint'&&q.color===INNER_GLOW_COLOR)q.opacity=clamp(q.opacity*(.55+.45*feat),0,1);}
  for(const side of ['left','right']){
   const lid=s.eyelid[side];delete lid.fromLook;if(e.crease&&(!(Number(lid.intensity)>0)||mine.eyelid)){Object.assign(lid,{enabled:true,style:e.crease.style,intensity:Math.round(e.crease.intensity*feat),height:50,depth:50});f.lookEyes.eyelid=true;}
   else if(!e.crease&&mine.eyelid)lid.intensity=0;
   const lens=s.lens[side];delete lens.fromLook;
   if(e.lens&&(!(Number(lens.intensity)>0)||mine.lens)){f.lookEyes.lens=true;const L=LENS_STYLES[e.lens.style]||LENS_STYLES.brownNatural;Object.assign(lens,{enabled:true,style:e.lens.style,color:L.color,ring:L.ring,pattern:L.pattern,size:e.lens.size??L.size,shine:30,intensity:Math.round(Math.min(80,e.lens.intensity+10)*feat)});}
   else if(!e.lens&&mine.lens)lens.intensity=0;
  }
  if(e.crease)s.eyelid.enabled=true;if(e.lens)s.lens.enabled=true;
  f.lashFitNotes=fitLashesToFace(f);
 }catch(err){console.warn('eye focus skipped',err);}
}
// V4.56 AI face fit for EVERY look: the look keeps its character (and whatever it lists in "aiKeep"), but
// colours follow this skin's undertone/depth, blush placement follows the face shape, liner follows the lid,
// lipstick technique follows lip thickness and the base follows the measured skin.
var BLEND_PREF=60;try{const v=Number(localStorage.getItem('ray.blend'));if(localStorage.getItem('ray.blend')!==null&&Number.isFinite(v))BLEND_PREF=clamp(Math.round(v),0,100);}catch(e){}
let AI_FIT_LOOKS=true;try{AI_FIT_LOOKS=localStorage.getItem('ray.aiFitLooks')!=='0';}catch(e){}
// V4.73 eyeshadow in the same colour family as the layout's cheeks and lips.
// V5.45 move only the HUE of a colour toward another's, keeping its own saturation and lightness (a deep red pulled
// toward a pink blush stays a clear red – mixing the RGB greyed it to burgundy / brown)
function hueShiftToward(color,target,t){
 const hsl=c=>{const [r,g,b]=c.map(v=>v/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;let h=0,s=0;if(d>1e-6){s=d/(1-Math.abs(2*l-1));h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360;}return [h,s,l];};
 const rgb=(h,s,l)=>{const C=(1-Math.abs(2*l-1))*s,X=C*(1-Math.abs((h/60)%2-1)),m=l-C/2;const [r,g,b]=h<60?[C,X,0]:h<120?[X,C,0]:h<180?[0,C,X]:h<240?[0,X,C]:h<300?[X,0,C]:[C,0,X];return [r+m,g+m,b+m].map(v=>Math.round(clamp(v*255,0,255)));};
 const a=hsl(colorRGB(color)),b=hsl(colorRGB(target));if(b[1]<.08)return color;let dh=((b[0]-a[0]+540)%360)-180;const h=(a[0]+dh*t+360)%360;
 return '#'+rgb(h,a[1],a[2]).map(v=>v.toString(16).padStart(2,'0')).join('');
}
function hueToward(color,target,t){const c=colorRGB(color),g=colorRGB(target),y=c[0]*.2126+c[1]*.7152+c[2]*.0722;let m=c.map((v,i)=>v+(g[i]-v)*t);const ny=m[0]*.2126+m[1]*.7152+m[2]*.0722||1;m=m.map(v=>v*y/ny);return '#'+m.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');}
// a shade much cooler (bluer) than the lid skin reads grey-violet, like a bruise, once it sits on a warm lid
function warmGuard(color,skin,tol){if(!skin)return color;const c=colorRGB(color),y=c[0]*.2126+c[1]*.7152+c[2]*.0722,sr=skin[2]/Math.max(1,skin[0]),cr=c[2]/Math.max(1,c[0]);if(cr<=sr*tol)return color;
 const m=[c[0],c[1],c[0]*sr*tol];const ny=m[0]*.2126+m[1]*.7152+m[2]*.0722||1;return '#'+m.map(v=>Math.round(clamp(v*y/ny,0,255)).toString(16).padStart(2,'0')).join('');}
function harmonizeShadow(sh,blush,lip,t,skin,tol=1.12){if(!sh||!(Number(sh.intensity)>0))return;const fam=mixHex(blush,lip,.3);
 sh.color=warmGuard(hueToward(sh.color,fam,t),skin,tol);if(sh.color2)sh.color2=warmGuard(hueToward(sh.color2,blush,t*.8),skin,tol+.06);if(sh.accent)sh.accent=warmGuard(hueToward(sh.accent,mixHex(lip,'#3a2420',.18),t*.7),skin,tol);}
// V5.20 TINY EYES (a full-body or far photo, glasses): liner, lashes and the lid crease are scaled down and the eye is
// not enlarged – at that size a full eye makeup becomes a black band over the lid that reads as a drooping lid
function softenTinyEyes(face,s){
 let ew=0;try{ew=Math.min(...['left','right'].map(sd=>eyeGeometry(face,sd,state.width,state.height)?.width||99));}catch(e){}
 const tiny=clamp((46-ew)/22,0,1);face.__tinyEyes=tiny;if(!(tiny>0))return 0;
 for(const side of ['left','right']){const N=s.liner[side],L=s.lashes[side],E=s.eyelid[side];
  if(Number(N.intensity)>0){N.intensity=Math.round(N.intensity*(1-.42*tiny));if(!['natural','classic','inner'].includes(N.style))N.length=Math.round((Number(N.length)||100)*(1-.3*tiny));N.width=Math.round((Number(N.width)||100)*(1-.25*tiny));if(tiny>.5&&N.style!=='inner')N.style='natural';}
  if(Number(L.intensity)>0){L.intensity=Math.round(L.intensity*(1-.42*tiny));L.length=Math.round((Number(L.length)||100)*(1-.28*tiny));/* V5.42 tiny eyes in the photo: drawn lashes read as black spikes */L.rimWidth=Math.round((Number(L.rimWidth)||100)*(1-.35*tiny));L.lower=Math.round((Number(L.lower)||0)*(1-.5*tiny));}
  if(E&&Number(E.intensity)>0)E.intensity=Math.round(E.intensity*(1-.8*tiny));
  if(s.eyesize?.[side]&&tiny>.3){s.eyesize[side].size=0;}}
 return tiny;
}
function fitLookToFace(f,id,strength){
 const look=LOOKS[id];if(!look||!AI_FIT_LOOKS||!(Number(strength)>0))return [];
 let A,M,PA;try{PA=proFaceAnalysis(f);A=PA.A;M=PA.M;}catch(e){return [];}const pal=SEASON_PALETTES[PA.season],plan=SHAPE6_PLAN[PA.shape6];
 const s=f.settings,keep=new Set(look.aiKeep||[]),notes=[],hex=a=>'#'+a.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join(''),mixC=(a,c,t)=>a.map((v,i)=>v+(c[i]-v)*t);
 const warm=A.under==='warm',cool=A.under==='cool',deep=A.depth==='deep',lightSkin=A.depth==='light';
 const tint=(color,target,t,dark)=>{let c=mixC(colorRGB(color),target,t);if(dark)c=c.map(v=>v*(1-dark));return hex(c);};
 // colour harmony with the undertone (and a little deeper on deep skin so colour still reads)
 const blushT=colorRGB(pal.blush),lipT=colorRGB(pal.lip);
 for(const side of ['left','right']){const b=s.blush[side];if(Number(b.intensity)>0&&!keep.has('blushColor'))b.color=tint(b.color,blushT,.22,deep?.12:0);}
 if(Number(s.lip.intensity)>0&&!keep.has('lipColor'))s.lip.color=tint(s.lip.color,lipT,.16,deep?.10:lightSkin?0:.02);
 if(!keep.has('shadow'))for(const side of ['left','right'])harmonizeShadow(s.shadow[side],s.blush[side].color,s.lip.color,.30,A.skin,1.14);
 notes.push('màu má/son/phấn mắt theo mùa '+pal.name.split(' ')[0]);
 // blush placement by face shape (unless placement defines the look)
 if(!keep.has('blush')&&PA.shape6!=='oval'){const g=plan.blush;for(const side of ['left','right']){const b=s.blush[side];if(Number(b.intensity)>0&&['apple','lifted','draped','korean','diagonal'].includes(b.style)){b.style=g;b.lift=PA.shape6==='long'?0:Math.max(Number(b.lift)||0,8);}}notes.push('má '+V4_LAYOUTS.blush[g]+' cho mặt '+SHAPE6_LABEL[PA.shape6]);}
 if(!keep.has('contour')&&PA.shape6!=='oval'&&Number(s.contour.intensity)>0){s.contour.layout=plan.contour;s.highlight.layout=Number(s.highlight.intensity)>0?plan.highlight:s.highlight.layout;}
 // liner follows the lid
 if(!keep.has('liner')&&A.eyeOpen<.25)for(const side of ['left','right']){const N=s.liner[side];if(Number(N.intensity)>0&&['cat','extended','bold'].includes(N.style)){N.style='wing';N.width=Math.min(Number(N.width)||100,96);}}
 if(!keep.has('liner')&&A.eyeOpen<.25)notes.push('kẻ gọn cho mí lót');
 if(!keep.has('liner')&&PA.eyeTilt==='down'){for(const side of ['left','right']){const N=s.liner[side];if(Number(N.intensity)>0&&N.style!=='natural')N.curve=Math.max(Number(N.curve)||0,12);}notes.push('đuôi kẻ vểnh lên cho mắt cụp');}
 // lipstick technique by lip thickness
 if(!keep.has('lip')&&Number(s.lip.intensity)>0){if(A.lips==='thin'&&['full','gradient','soft','defined'].includes(s.lip.layout)){s.lip.layout='blur';s.lip.gloss=Math.max(Number(s.lip.gloss)||0,60);notes.push('môi mỏng → tán viền bóng');}
  else if(A.lips==='full'&&['blur'].includes(s.lip.layout)){s.lip.layout='soft';notes.push('môi dày → son gọn viền');}}
 // brows balance the face shape when the look uses a generic shape
 if(!keep.has('brow'))for(const side of ['left','right']){const B=s.brow[side];if(Number(B.intensity)>0&&['natural','soft'].includes(B.shape)&&PA.shape6!=='oval')B.shape=PA.lowBrow?'straight':plan.brow;B.intensity=Math.round(clamp((Number(B.intensity)||0)*(A.brow>.42?.75:A.brow<.22?1.25:1),0,100));if(A.brow>.42)B.replace=0;/* V5.73 a dense brow keeps its own hairs in every look */}
 // base from the measured skin
 if(Number(s.foundation.intensity)>0&&A.skin?.length===3)s.foundation.color=hex(mixC(colorRGB(s.foundation.color),mixC(A.skin,[255,238,226],deep?.10:.18),.6));
 if(M.dark>.2){s.concealer.intensity=Math.round(clamp((Number(s.concealer.intensity)||0)+22*M.dark*Math.min(1,strength/65),0,100));s.concealer.layout='undereye';notes.push('che quầng thâm');}
 try{if(softenTinyEyes(f,s)>.15)notes.push('mắt nhỏ trong ảnh → kẻ và mi nhẹ hơn');}catch(e){}
 // V5.08 a skin with spots is evened out before the look's colour
 try{const B=analyzeSkinBlemishes(f),bk=applyBlemishPrep(s,B);if(bk!=null){if(B.count>=3)s.concealer.edits=blemishConcealerEdits(f,s.concealer.edits,'ai');notes.push('làm đều da trước ('+B.count+' nốt mụn/thâm)');}}catch(e){}
 if(M.shine>.3&&!(Number(s.powder.intensity)>0)){Object.assign(s.powder,{intensity:Math.round((24+34*M.shine)*Math.min(1,strength/65)),finish:'translucent',matte:Math.round(55+30*M.shine),coverage:35});notes.push('phấn kiềm dầu');}
 if(Number(s.finish.intensity)>0&&M.redness>.3)s.finish.evenTone=Math.round(clamp((Number(s.finish.evenTone)||55)+25*M.redness,0,100));
 return notes;
}
// V4.82 A LOOK KEEPS YOUR CHANGES: after a look (or the AI makeup) is applied, every change made in the tools is kept
// as an override on top of it – moving "Độ đậm phong cách" rebuilds the look and puts the changes back. "Về look gốc"
// drops the changes; "Bỏ look" returns to the makeup from before the first look was applied.
function lookEditPart(face,tab,cfg){const raw=face.settings[tab];if(!raw)return '_';if(TABS[tab]?.sides){if(raw.left===cfg)return 'left';if(raw.right===cfg)return 'right';}if(raw.regions)for(const [k,v]of Object.entries(raw.regions))if(v===cfg)return 'region:'+k;return '_';}
function recordLookEdit(face,tab,cfg,before){if(!face?.look||!cfg)return;face.lookEdits=face.lookEdits||{};const part=lookEditPart(face,tab,cfg);for(const k of Object.keys(cfg)){if(k==='edits'||k==='marks')continue;if(before&&JSON.stringify(before[k])===JSON.stringify(cfg[k]))continue;face.lookEdits[tab+'|'+part+'|'+k]=deepCopy(cfg[k]);}}
function applyLookEdits(face){const E=face.lookEdits;if(!E)return;for(const [path,v]of Object.entries(E)){const [tab,part,key]=path.split('|'),raw=face.settings[tab];if(!raw)continue;const cfg=part==='_'?raw:part.startsWith('region:')?raw.regions?.[part.slice(7)]:raw[part];if(!cfg)continue;cfg[key]=deepCopy(v);if(key!=='enabled'&&cfg.enabled===false&&!(path.replace(/\|[^|]*$/,'|enabled') in E))cfg.enabled=true;if(TABS[tab]?.sides&&cfg.enabled!==false)raw.enabled=true;}}
function lookEditCount(face){const tabs=new Set(Object.keys(face?.lookEdits||{}).map(k=>k.split('|')[0]));return tabs.size;}
function captureBeforeLook(face){if(!face.look)face.preLook={settings:deepCopy(face.settings),layerOrder:deepCopy(face.layerOrder),layerList:deepCopy(face.layerList||[]),lookEyes:deepCopy(face.lookEyes||{})};face.lookEdits={};}
function resetLookEdits(){const f=selectedFace();if(!f?.look||!lookEditCount(f))return;checkpoint();f.lookEdits={};if(f.look.id===ADVICE_LOOK_ID)applyFaceAdvice(f.look.strength,false);else applyLook(f.look.id,f.look.strength,false);setStatus('Đã hoàn lại look gốc – bỏ các chỉnh sửa sau khi áp, giữ độ đậm '+f.look.strength+'%.');}
function removeLook(){const f=selectedFace();if(!f?.look)return;checkpoint();stopSurfaceBrush();const p=f.preLook;
 if(p){f.settings=hydrateSettings(deepCopy(p.settings));f.layerOrder=normalizeLayerOrder(p.layerOrder);f.layerList=deepCopy(p.layerList||[]);f.lookEyes=deepCopy(p.lookEyes||{});}else{const spots=deepCopy(ensureSettings(f).concealer.edits||[]);f.settings=makeDefaults();f.settings.concealer.edits=spots;f.layerList=[];f.lookEyes={};}
 f.look=null;f.lookEdits={};f.preLook=null;f.adviceApplied=false;clearGuidesForMakeup();renderLooks();renderControls();scheduleRender();setStatus('Đã bỏ look – trang điểm trở về như trước khi áp. Bấm ↶ để lấy lại look.');}
function applyLook(id,strength=LOOK_DEFAULT_STRENGTH,saveHistory=true){state.compare=false;
 const f=selectedFace(),look=LOOKS[id];if(!f||!look)return;
 if(saveHistory){checkpoint();captureBeforeLook(f);}
 const wasActive=Object.fromEntries(LAYER_ORDER.map(([tab])=>[tab,layerEnabled(f.settings,tab)]));
 const preserved=[...INDEPENDENT_SKIN_LAYERS.filter(tab=>(!look.reference||tab!=='finish')&&!look[tab+'Cfg']),'eyesize','eyelid','lens'];/* V5.26 a layer the PREVIOUS look set itself (e.g. its light lift) does not carry over into the next look */const prevLook=f.look&&f.look.id!==ADVICE_LOOK_ID?LOOKS[f.look.id]:null,independent=Object.fromEntries(preserved.map(tab=>[tab,deepCopy(prevLook&&prevLook[tab+'Cfg']?(f.preLook?.settings?.[tab]||makeDefaults()[tab]):ensureSettings(f)[tab])]));const spots=deepCopy(ensureSettings(f).concealer.edits||[]),spotAmount=f.settings.concealer.spot??85;f.settings=makeupLookSettings(id,strength);Object.assign(f.settings,independent);Object.assign(f.settings.concealer,{edits:spots,spot:spotAmount});applyMarkFade(f,f.markFadePref??autoMarkFade(f));/* V5.69 every look evens the skin too */applyBlemishSmooth(f,f.blemishSmoothPref??(isAcneSkin(f)?22:0));/* V5.76 acne skin keeps its smoothing in every look */f.settings.finish.blend=f.blendPref??BLEND_PREF;applyGlossyDefault(f,id,strength);f.aiFitNotes=fitLookToFace(f,id,strength);applyLookEyeFocus(f,id,strength);f.layerList=(f.layerList||[]).filter(tab=>preserved.includes(tab)||layerEnabled(f.settings,tab));f.look={id,strength};for(const [tab]of LAYER_ORDER)recordLayerActivation(f,tab,wasActive[tab]);
 applyLookEdits(f);
 clearGuidesForMakeup();renderLooks();renderControls();scheduleRender();
 setStatus(`Đã áp dụng ${look.label} cho Người ${state.faces.indexOf(f)+1}${f.aiFitNotes?.length?' · AI chỉnh theo gương mặt: '+f.aiFitNotes.join('; '):''}${f.lashFitNotes?.length?' · mi tự vừa mắt: '+f.lashFitNotes.join('; '):''}. Giữ “Xem gốc” để so sánh.`);
}
/* =============================================================
   Geometry and image processing. ALL geometries use source-normalized
   landmarks. No fixed pixel offsets between preview and output canvases.
   ============================================================= */
// BEGIN V4.5 SOURCE-AWARE COSMETIC VISIBILITY
const cosmeticSourceLightCache=new WeakMap();
function cosmeticSourceLight(W,H,x,y,w,h,mask,mode){
 if(!state.img||!['lip','blush','shadow','tint'].includes(mode))return {gain:1,bright:0};
 let cache=cosmeticSourceLightCache.get(state.img);if(!cache){cache=new Map();cosmeticSourceLightCache.set(state.img,cache);}
 let maskKey=2166136261;for(let j=0;j<8;j++)for(let i=0;i<8;i++){const px=clamp(Math.floor((i+.5)*w/8),0,w-1),py=clamp(Math.floor((j+.5)*h/8),0,h-1);maskKey=Math.imul(maskKey^mask[(py*w+px)*4+3],16777619);}const key=[W,H,x,y,w,h,mode,maskKey].join(':');if(cache.has(key))return cache.get(key);
 const S=24,tile=newCanvas(S,S),c=tile.getContext('2d',{willReadFrequently:true});c.drawImage(state.img,x/W*state.width,y/H*state.height,w/W*state.width,h/H*state.height,0,0,S,S);
 const d=c.getImageData(0,0,S,S).data,values=[];
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){const px=clamp(Math.floor((i+.5)*w/S),0,w-1),py=clamp(Math.floor((j+.5)*h/S),0,h-1),k=(j*S+i)*4;if(mask[(py*w+px)*4+3]>20&&d[k+3]>64)values.push(d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722);}
 values.sort((a,b)=>a-b);const median=values[Math.floor(values.length*.5)]||0,high=values[Math.floor(values.length*.9)]||0,bright=clamp((median-165)/75,0,1),highKey=clamp((high-215)/40,0,1)*clamp((median-140)/65,0,1);
 const response={gain:1+bright*.19+highKey*.06,bright};if(cache.size>96)cache.clear();cache.set(key,response);return response;
}
// END V4.5 SOURCE-AWARE COSMETIC VISIBILITY

// V4.39: Safari / iOS does not apply CanvasRenderingContext2D.filter (blur). Code that relied on it
// drew masks with hard edges – eyeshadow came out as blocks, brows lost their soft fill. Blur support is
// tested once by actually blurring a dot; otherwise a 3-pass box blur (≈ Gaussian, premultiplied so
// transparent edges do not darken) is used.
let CANVAS_BLUR_OK=null;
function canvasBlurWorks(){
 if(CANVAS_BLUR_OK!==null)return CANVAS_BLUR_OK;
 try{const a=newCanvas(11,11),x=a.getContext('2d',{willReadFrequently:true});if(!('filter' in x))return CANVAS_BLUR_OK=false;
  const b=newCanvas(11,11),bx=b.getContext('2d');bx.fillStyle='#fff';bx.fillRect(5,5,1,1);x.filter='blur(2px)';x.drawImage(b,0,0);x.filter='none';
  CANVAS_BLUR_OK=x.getImageData(3,5,1,1).data[3]>0;}catch(e){CANVAS_BLUR_OK=false;}
 return CANVAS_BLUR_OK;
}
function boxBlurRGBA(data,w,h,sigma){
 if(!(sigma>.2))return data;const r=Math.max(1,Math.round(Math.sqrt(sigma*sigma+.25)-.5)),n=w*h,A=new Float32Array(n),C=[new Float32Array(n),new Float32Array(n),new Float32Array(n)];
 for(let i=0;i<n;i++){const a=data[i*4+3]/255;A[i]=a;for(let c=0;c<3;c++)C[c][i]=data[i*4+c]*a;}
 const pass=v=>skinFinishBlur(skinFinishBlur(skinFinishBlur(v,w,h,r),w,h,r),w,h,r),Ab=pass(A),Cb=C.map(pass),out=new Uint8ClampedArray(data.length);
 for(let i=0;i<n;i++){const a=Ab[i];out[i*4+3]=Math.round(a*255);for(let c=0;c<3;c++)out[i*4+c]=a>.002?Math.round(Cb[c][i]/a):data[i*4+c];}
 return out;
}
// Returns a new canvas: `src` (any drawable, optional source rect) blurred by `sigma` px (CSS blur radius).
function blurredCanvas(src,sigma,sx=0,sy=0,sw=src.width,sh=src.height,w=Math.round(sw),h=Math.round(sh),dx=0,dy=0){
 const cv=newCanvas(Math.max(1,w),Math.max(1,h)),ctx=cv.getContext('2d',{willReadFrequently:true});
 if(canvasBlurWorks()){ctx.filter=`blur(${Math.max(0,sigma).toFixed(2)}px)`;ctx.drawImage(src,sx,sy,sw,sh,dx,dy,sw,sh);ctx.filter='none';return cv;}
 ctx.drawImage(src,sx,sy,sw,sh,dx,dy,sw,sh);if(!(sigma>.2))return cv;const id=ctx.getImageData(0,0,cv.width,cv.height);id.data.set(boxBlurRGBA(id.data,cv.width,cv.height,sigma));ctx.putImageData(id,0,0);return cv;
}
function cosmeticBlurTile(source,x,y,w,h,radius,alphaOnly=false){
 return blurredCanvas(source,radius,x,y,w,h,w,h).getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
}

// BEGIN V4.23 PHOTO-MATCHED SHARPNESS
// Drawn pigment (mi, eyeliner, sợi mày, viền son) is vector-sharp, while a photographed face
// never is. The lens softness around the eyes is measured once per photo and every drawn
// mask is blurred by the same amount, so makeup sits *in* the photo instead of on top of it.
const photoSoftnessCache=new WeakMap();
function photoSoftness(face,W){
 if(!state.img||!face?.landmarks||!state.width)return 0;
 let hit=photoSoftnessCache.get(face);
 if(!hit||hit.img!==state.img){
  let sigma=.8;
  try{
   const ids=[...EYE_LEFT,...EYE_RIGHT],ps=ids.map(i=>face.landmarks[i]).filter(hasNum);
   const x0=Math.min(...ps.map(q=>q.x))*state.width,x1=Math.max(...ps.map(q=>q.x))*state.width,y0=Math.min(...ps.map(q=>q.y))*state.height,y1=Math.max(...ps.map(q=>q.y))*state.height;
   const padX=(x1-x0)*.06,padY=(y1-y0)*.55,sx=Math.max(0,x0-padX),sy=Math.max(0,y0-padY),sw=Math.min(state.width-sx,x1-x0+padX*2),sh=Math.min(state.height-sy,y1-y0+padY*2);
   if(sw>=12&&sh>=6){
    const f=Math.max(1,sw/700),w=Math.max(8,Math.round(sw/f)),h=Math.max(6,Math.round(sh/f)),cv=newCanvas(w,h),cx=cv.getContext('2d',{willReadFrequently:true});
    cx.drawImage(state.img,sx,sy,sw,sh,0,0,w,h);const d=cx.getImageData(0,0,w,h).data,Y=new Float32Array(w*h);
    for(let i=0;i<Y.length;i++)Y[i]=d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722;
    const grads=[],lum=[];
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,gx=(Y[i+1]-Y[i-1])*.5,gy=(Y[i+w]-Y[i-w])*.5;grads.push(Math.hypot(gx,gy));if(((x+y)&3)===0)lum.push(Y[i]);}
    grads.sort((a,b)=>a-b);lum.sort((a,b)=>a-b);
    const top=grads[Math.floor(grads.length*.997)]||1,contrast=(lum[Math.floor(lum.length*.97)]||0)-(lum[Math.floor(lum.length*.03)]||0);
    // Ideal step edge blurred by a Gaussian: peak gradient = contrast / (sigma·√2π).
    if(top>.5&&contrast>12)sigma=clamp(contrast/(top*2.5066)*f,.35,Math.max(1,(x1-x0)*.02));
   }
  }catch(e){sigma=.8;}
  hit={img:state.img,sigma};photoSoftnessCache.set(face,hit);
 }
 return hit.sigma*W/state.width;
}
// Blur radius to apply to a drawn mask so it matches the photographed softness.
function photoMatchBlur(face,W,gain=1){const sigma=photoSoftness(face,W)*gain;return sigma>.45?sigma:0;}
// END V4.23 PHOTO-MATCHED SHARPNESS

// V4.37 photo tone: backlit, hazy or flat photos have a lifted black level (the darkest tone is grey, not
// black) and muted colour. Drawn pigment – liner, mascara, brow pencil, lipstick, eyeshadow – must sit in
// the same tonal range, or it reads as stuck on. Measured once per face from the original photo.
const photoToneCache=new WeakMap();
function photoTone(face){
 if(!face||!state.img)return {veil:0,chromaK:1,black:12,backlit:0,faceY:140,bgY:140};
 let t=photoToneCache.get(face);if(t&&t.img===state.img)return t;
 const b=faceBounds(face.raw||face.landmarks),SW=state.width,SH=state.height,x0=b.l*SW,y0=b.t*SH,fw=(b.r-b.l)*SW,fh=(b.b-b.t)*SH,S=160;
 const cv=newCanvas(S,S),cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(state.img,x0,y0,fw,fh,0,0,S,S);const d=cx.getImageData(0,0,S,S).data,ys=[],ch=[];
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){const k=(j*S+i)*4,Y=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;ys.push(Y);if(j>S*.48&&j<S*.72&&i>S*.18&&i<S*.82)ch.push([Math.max(d[k],d[k+1],d[k+2])-Math.min(d[k],d[k+1],d[k+2]),Y]);}
 ys.sort((a,c)=>a-c);const black=ys[Math.floor(ys.length*.02)],faceY=ys[Math.floor(ys.length*.5)];
 const sk=ch.filter(v=>v[1]>faceY*.75).map(v=>v[0]).sort((a,c)=>a-c),chroma=sk.length?sk[sk.length>>1]:45;
 // background around the face (a ring 1.6× the face box) for backlight
 const bg=newCanvas(64,64),bc=bg.getContext('2d',{willReadFrequently:true});bc.drawImage(state.img,x0-fw*.8,y0-fh*.8,fw*2.6,fh*2.6,0,0,64,64);const bd=bc.getImageData(0,0,64,64).data,bys=[];
 for(let j=0;j<64;j++)for(let i=0;i<64;i++){if(i>16&&i<48&&j>16&&j<48)continue;const k=(j*64+i)*4;bys.push(bd[k]*.2126+bd[k+1]*.7152+bd[k+2]*.0722);}
 bys.sort((a,c)=>a-c);const bgY=bys[bys.length>>1]||faceY;
 t={img:state.img,black,veil:clamp((black-16)*.92,0,95),chromaK:clamp(chroma/44,.55,1),faceY,bgY,backlit:clamp((bgY-faceY-25)/60,0,1),chroma};photoToneCache.set(face,t);return t;
}
function toneMatch(tone,rgb,veil=true,keepColour=false){
 // V5.04 eye colour keeps most of its colour in a backlit / hazy photo: a rose or peach desaturated by the photo's
 // haze turns dusty mauve (the purple seen at the outer corner). The haze itself is warm, never a cool blue-grey.
 let [r,g,b]=rgb;const Y=r*.2126+g*.7152+b*.0722,k0=tone.chromaK*(1-.30*tone.backlit),k=keepColour?Math.max(.88,k0):k0;r=Y+(r-Y)*k;g=Y+(g-Y)*k;b=Y+(b-Y)*k;
 if(veil&&tone.veil>0){const v=tone.veil,f=1-v/255;r=v*1.03+r*f;g=v+g*f;b=v*.93+b*f;}
 return [r,g,b];
}
function maskPatch(c,W,H,box,painter,opts={}){
 if(!box||!c)return;
 const cosmetic=opts.cosmetic,sheer=clamp(Number(cosmetic?.sheer??40)/100,0,1),coverage=clamp(Number(cosmetic?.coverage??65)/100,0,1),texture=clamp(Number(cosmetic?.texture??85)/100,0,1);
 const softK=clamp(Number(cosmetic?.softness??65)/100,0,1),feather=(opts.feather||0)*(cosmetic?(.22+1.55*Math.pow(softK,1.25)):1),pad=Math.ceil(feather*3+3+(Number(opts.photoBlur)||0)*2.6);
 const x=clamp(Math.floor(box.x0-pad),0,W),y=clamp(Math.floor(box.y0-pad),0,H),right=clamp(Math.ceil(box.x1+pad),0,W),bottom=clamp(Math.ceil(box.y1+pad),0,H),w=right-x,h=bottom-y;
 if(w<=0||h<=0||w*h>20_000_000)return;
 const mask=newCanvas(w,h),m=mask.getContext('2d',{willReadFrequently:true});
 if(opts.softFibers&&w*h<=2_000_000){
  const hi=newCanvas(w*2,h*2),hm=hi.getContext('2d');hm.scale(2,2);hm.translate(-x,-y);painter(hm);m.imageSmoothingEnabled=true;m.imageSmoothingQuality='high';m.drawImage(hi,0,0,w,h);
 }else{m.save();m.translate(-x,-y);painter(m);m.restore();}
 if(opts.protectFace){
  // Cùng một mask với Nền/Da/Nhuộm da: viền mặt − tóc/kính + nét bút − mắt/môi/mày.
  const fm=newCanvas(w,h),fc=fm.getContext('2d');
  paintSkinMaskInto(fc,opts.face,W,H,x,y,'face');
  m.save();m.globalCompositeOperation='destination-in';m.drawImage(fm,0,0);m.restore();
 }
 if(opts.protectOcclusion&&!opts.protectFace&&state.skinSeg?.protection){
  m.save();m.globalCompositeOperation='destination-out';m.drawImage(opts.hairOnly&&state.skinSeg.hair?state.skinSeg.hair:state.skinSeg.protection,-x,-y,W,H);m.restore();
 }
 if((opts.protectOcclusion||opts.protectFace)&&state.skinSeg?.cover){m.save();m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.cover,-x,-y,W,H);m.restore();}
 if(opts.face)applyFaceOcclusion(m,opts.face,x,y,W,H);
 let mdata=m.getImageData(0,0,w,h).data,featherData=null;
 const photoBlur=Number(opts.photoBlur)||0;
 if(photoBlur>0){
  // V4.23: true two-sided blur (not erosion) so thin drawn pigment gets the photo's own softness.
  const hardMask=mdata;mdata=cosmeticBlurTile(mask,0,0,w,h,photoBlur,true);
  if(opts.softEdge){
   // Filled shapes (son): pull the edge slightly inside the contour and let it melt into skin.
   for(let k=3;k<mdata.length;k+=4){const v=clamp((mdata[k]/255-.30)/.55,0,1);mdata[k]=Math.round(255*v*v*(3-2*v)*Math.max(hardMask[k]/255,.0));}
   // re-blur lightly so the remapped edge has no hard polygon steps
   const tmp=newCanvas(w,h),tc=tmp.getContext('2d');tc.putImageData(new ImageData(new Uint8ClampedArray(mdata),w,h),0,0);mdata=cosmeticBlurTile(tmp,0,0,w,h,Math.max(.6,photoBlur*.55),true);
  }else if(opts.inkBoost){
   // Blurring a hair-thin line spreads its pigment; restore part of the density so lashes stay readable.
   const boost=1+Math.min(1.3,photoBlur*.55)*(typeof opts.inkBoost==='number'?opts.inkBoost:1);for(let k=3;k<mdata.length;k+=4)mdata[k]=Math.min(255,mdata[k]*boost);
  }
 }else if((opts.mode==='blush'||opts.softFibers)&&feather>.05){featherData=cosmeticBlurTile(mask,0,0,w,h,feather,true);}
 else if(feather>.35){featherData=cosmeticBlurTile(mask,0,0,w,h,feather,true);}
 const original=c.getImageData(x,y,w,h),arr=original.data,strength=opts.strength??1,mode=opts.mode||'tint',adaptiveLight=cosmetic?cosmeticSourceLight(W,H,x,y,w,h,mdata,mode):{gain:1,bright:0},rgb=colorRGB(opts.color||'#a04040'),tintGains=lightColorGains(opts.color,opts.colorAmount);
 if(opts.softEdge&&photoBlur>0){
  // V4.23: landmarks can overshoot the real vermilion border. Near the edge, pigment follows the
  // photographed lip redness, so lipstick does not sit on plain skin beside the mouth.
  const lipRG=[],skinRG=[];
  for(let k=0;k<arr.length;k+=16){const al=mdata[k+3],rg=arr[k]-arr[k+1];if(al>235)lipRG.push(rg);else if(al<2)skinRG.push(rg);}
  if(lipRG.length>24&&skinRG.length>24){
   lipRG.sort((a,b)=>a-b);skinRG.sort((a,b)=>a-b);const lip=lipRG[lipRG.length>>1],skin=skinRG[skinRG.length>>1],span=lip-skin;
   if(span>9)for(let k=0;k<arr.length;k+=4){const al=mdata[k+3];if(al<2||al>235)continue;const like=clamp((arr[k]-arr[k+1]-skin)/span*1.7,0,1),edge=1-al/235;mdata[k+3]=Math.round(al*(1-edge*(1-like)*.75));}
  }
 }
 // V4.24: reference brightness of the photographed lip, for the opaque lipstick model below.
 // V4.31: eyeshadow is pigment too – same opaque-film model as lipstick, using the lid's own brightness.
 let shadowRefY=0;if(cosmetic&&mode==='shadow'){const ys=[];for(let k=0;k<arr.length;k+=8)if(mdata[k+3]>90)ys.push(arr[k]*.2126+arr[k+1]*.7152+arr[k+2]*.0722);if(ys.length>12){ys.sort((a,b)=>a-b);shadowRefY=ys[Math.floor(ys.length*.6)];}}
 let lipRefY=0;const lipNeutral=mode==='lip'&&opts.lipNeutral?.k>0?opts.lipNeutral:null;
 let baseRefY=0;if(mode==='lipbase'){const ys=[];for(let k=0;k<arr.length;k+=8)if(mdata[k+3]>150)ys.push(arr[k]*.2126+arr[k+1]*.7152+arr[k+2]*.0722);ys.sort((a,b)=>a-b);baseRefY=ys.length>12?ys[Math.floor(ys.length*.6)]:128;}
 if(cosmetic&&(mode==='lip'||mode==='liphue')){const ys=[];for(let k=0;k<arr.length;k+=8)if(mdata[k+3]>150)ys.push(arr[k]*.2126+arr[k+1]*.7152+arr[k+2]*.0722);if(ys.length>12){ys.sort((a,b)=>a-b);lipRefY=ys[ys.length>>1];if(lipNeutral)lipRefY=clamp(lipRefY+(lipNeutral.d[0]*.2126+lipNeutral.d[1]*.7152+lipNeutral.d[2]*.0722)*lipNeutral.k,8,255);}}
 const tone=cosmetic&&opts.face&&['ink','lip','shadow'].includes(mode)?photoTone(opts.face):null;
 let lowPass=null;
 if(cosmetic&&texture<.99&&coverage>0){
  const ref=newCanvas(w,h),rc=ref.getContext('2d',{willReadFrequently:true});
  if(mode==='blush')lowPass=cosmeticBlurTile(c.canvas,x,y,w,h,Math.max(.35,(w+h)*.011));
  else lowPass=cosmeticBlurTile(c.canvas,x,y,w,h,Math.max(.3,(w+h)*.011));
 }
 for(let k=0;k<arr.length;k+=4){const a0=mdata[k+3]/255;if(a0<.003)continue;
  // Multiplication by the hard mask prevents soft-edge leaks outside the lip/brow contour.
  const blurred=featherData?featherData[k+3]/255:a0,fade=mode==='blush'?Math.min(a0,a0*.35+blurred*.65):Math.min(a0,blurred);
  const edgeFade=opts.edgeFade?opts.edgeFade(x+(k>>2)%w+.5,y+Math.floor((k>>2)/w)+.5):1;
  const a=clamp(fade*edgeFade*strength*adaptiveLight.gain*(cosmetic?(mode==='blush'?(.78+.22*coverage)*(1-.52*sheer):opts.inkSliders&&mode==='ink'?.82*((.40+.60*coverage)/.79)*clamp(1-.8*(sheer-.4),.25,1.3):(.72+.30*coverage)*(1-.26*sheer)):1),0,1);if(a<.003)continue;
  let r=arr[k],g=arr[k+1],b=arr[k+2];
  // V5.13 the lipstick already on the photo is taken back toward a bare lip first, so a look's colour is what shows
  if(lipNeutral){const Yp=r*.2126+g*.7152+b*.0722,sh=clamp(Yp/Math.max(8,lipNeutral.Y),.55,1.35),w=Math.min(1,a0*1.3)*lipNeutral.k*sh;/* the lip border too, or a red rim stays */r=clamp(r+lipNeutral.d[0]*w,0,255);g=clamp(g+lipNeutral.d[1]*w,0,255);b=clamp(b+lipNeutral.d[2]*w,0,255);}
  const lum=(r*.2126+g*.7152+b*.0722)/255;
  let tr,tg,tb;
  if(mode==='liphue'){
   // V5.51 LIP TINT ON THE REAL LIP: only the hue and colourfulness move toward the lipstick; the lip keeps its own light,
   // lines and shine (no painted film, no hard rim), and the colour never turns harsher than the chosen shade
   const Y=lum*255,Yt=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722,ref=Math.max(8,lipRefY||Y),ct=[rgb[0]-Yt,rgb[1]-Yt,rgb[2]-Yt],mT=Math.hypot(...ct)||1,c0=[r-Y,g-Y,b-Y],m0=Math.hypot(...c0);
   const Yn=Y*clamp(1+.62*(Yt/ref-1),.66,1.22)/* V5.65 a deeper shade darkens the lip a little, as a stain does */,shineK=clamp((Y-ref*1.22)/(ref*.45+8),0,1);
   const dir=ct.map((v,i)=>v/mT*.86+(m0>1?c0[i]/m0*.14:0)),dm=Math.hypot(...dir)||1,want=mT*clamp(Yn/Math.max(20,Yt),.55,1.15),mag=Math.min((m0+(want-m0)*.88)*(1-.55*shineK)+m0*.55*shineK,mT*1.02,Yn*.92,Math.max(m0*1.20+6,mT*.88))/* V5.65 a pale lip can take the colour (a red lip still not harsher) */;
   tr=Yn+dir[0]/dm*mag;tg=Yn+dir[1]/dm*mag;tb=Yn+dir[2]/dm*mag;
   if(opts.lipLight){const kk=1+opts.lipLight;tr=clamp(tr*kk,0,255);tg=clamp(tg*kk,0,255);tb=clamp(tb*kk,0,255);}/* V5.77 "Đậm ◂ ▸ Nhạt" also lightens / deepens a tint (it only reached a painted lipstick) */
   {/* V5.65 the tint reaches its colour (the film opacity of a painted lipstick does not apply to a stain) */const bo=Math.min(1.75,1/Math.max(.05,a));tr=r+(tr-r)*bo;tg=g+(tg-g)*bo;tb=b+(tb-b)*bo;}
  }else if(mode==='lipbase'){
   // V5.25 LIP BASE: the lip is covered with a bare-lip (or skin) tone, keeping only its light and shade, so the old lipstick is gone before the new one
   const sh=Math.pow(clamp(lum*255/Math.max(8,baseRefY),.62,1.08-.10*clamp((.95-blurred)/.5,0,1)),.72);/* V5.47 light skin caught at the lip border is not lifted into a pale ring *//* V5.40 more of the lip's own light and shade (the form) */tr=rgb[0]*sh;/* V5.31 the old lipstick's own darkness (a darker upper lip) is not kept as shading */tg=rgb[1]*sh;tb=rgb[2]*sh;
  }else if(cosmetic&&mode==='ink'){
   // Liner/mascara deposit dark pigment along tiny paths; a skin-colour blend
   // would lift black ink toward the eyelid luminance until it disappeared.
   const keep=typeof opts.inkKeep==='number'?clamp(opts.inkKeep,0,.5):.08+.12*texture;tr=rgb[0]*(1-keep)+r*keep;tg=rgb[1]*(1-keep)+g*keep;tb=rgb[2]*(1-keep)+b*keep;
   }else if(cosmetic&&mode==='blush'){
   const Y=lum*255,C=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
   const low=lowPass?lowPass[k]*.2126+lowPass[k+1]*.7152+lowPass[k+2]*.0722:Y;
   const soften=(1-texture)*coverage*.82,baseR=lowPass?r+(lowPass[k]-r)*soften:r,baseG=lowPass?g+(lowPass[k+1]-g)*soften:g,baseB=lowPass?b+(lowPass[k+2]-b)*soften:b;
   const poreSmooth=(Y-low)*(1-texture)*coverage*1.0,highlightGuard=clamp((252-Y)/92,.28,1);
   const depthShift=(.45+coverage*1.15)*(1-sheer*.68)*highlightGuard,targetY=clamp(Y-poreSmooth-depthShift,0,255);
   const pigment=(.84+.46*coverage)*(1-.38*sheer)*clamp(.68+Y/255*.38,.68,1.08)*(.75+.25*highlightGuard),retain=.44+.34*texture;
   // V4.24: powder/cream blush is translucent pigment *in* the skin: it filters the light the skin
   // reflects (multiply), so pores, freckles and highlights stay exactly where the photo has them.
   // The earlier additive tint (kept at a low weight for brightness) floated like a colour sticker.
   const mx=Math.max(rgb[0],rgb[1],rgb[2],1),stain=(.52+.40*coverage)*(1-sheer*.22),lift=(.10+.10*coverage)*(1-sheer*.45)*clamp(Y/165,.5,1.12)*highlightGuard;
   const addR=targetY+(baseR-Y)*retain+(rgb[0]-C)*pigment,addG=targetY+(baseG-Y)*retain+(rgb[1]-C)*pigment,addB=targetY+(baseB-Y)*retain+(rgb[2]-C)*pigment;
   const mulR=baseR*(1-stain*(1-rgb[0]/mx))+(rgb[0]-C)*lift,mulG=baseG*(1-stain*(1-rgb[1]/mx))+(rgb[1]-C)*lift,mulB=baseB*(1-stain*(1-rgb[2]/mx))+(rgb[2]-C)*lift;
   tr=clamp(mulR*.78+addR*.22,0,255);tg=clamp(mulG*.78+addG*.22,0,255);tb=clamp(mulB*.78+addB*.22,0,255);
  }else if(cosmetic&&['brow','lip','shadow','tint'].includes(mode)){
   const Y=lum*255,C=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
   const low=lowPass?lowPass[k]*.2126+lowPass[k+1]*.7152+lowPass[k+2]*.0722:Y;
   const detail=(Y-low)*(1-texture)*(.35+.65*coverage)*.98;
   let targetY=Y-detail+(mode==='shadow'?(Math.min(0,C-Y)*(.20+.30*coverage)*(1-sheer*.55)+Math.max(0,C-Y)*.04*clamp((Y-60)/60,0,1)):(C-Y)*(mode==='lip'?(.08+.40*coverage)*(1-sheer*.75):(.08+.16*coverage)*(1-sheer)));
   if(['lip','blush','shadow','tint'].includes(mode)&&Y>C)targetY-=(Y-C)*adaptiveLight.bright*.07*coverage;
   if(mode==='brow')targetY=Y-detail-(Y-C)*(.34+.25*coverage)*(1-sheer*.45);
   const saturation=(mode==='brow'?.55:mode==='blush'?.72:1.02)*(.68+.58*coverage)*(1-sheer*.34);
   const lightScale=clamp(.60+Y/255*.58,.55,1.16);
   const inkGuard=mode==='shadow'?clamp((Y-38)/70,.15,1)*.6:1,skinKeep=mode==='shadow'?.45:0;/* V5.72 more of the lid's own texture shows through the shadow */tr=targetY+(rgb[0]-C)*saturation*lightScale*inkGuard+(r-Y)*skinKeep;tg=targetY+(rgb[1]-C)*saturation*lightScale*inkGuard+(g-Y)*skinKeep;tb=targetY+(rgb[2]-C)*saturation*lightScale*inkGuard+(b-Y)*skinKeep;
   if(mode==='shadow'&&shadowRefY>8){
    // The lid takes the pan colour, shaded by the lid's own light; a tint that keeps skin luminance
    // could never show a real brown / plum / pink and turned warm shades orange.
    const shade=Math.pow(clamp(Y/shadowRefY,.5,1.5),.75),expo=Math.pow(clamp(shadowRefY/165,.55,1.2),.6),film=(.34+.46*coverage)*(1-sheer*.50);/* V5.72 a thinner pigment film: the lid shows through */
    // V5.01 a LIGHT pan colour (pink, peach, coral, champagne) does not darken as an opaque film – darkened, a pastel
    // turns dusty mauve / violet. It tints the lid like real sheer powder: the lid's own colour filtered by the pan
    // colour (multiply), so a pink stays a warm, clear rose on any skin.
    const lightPan=clamp((C-88)/70,0,1)*.80,mx=Math.max(rgb[0],rgb[1],rgb[2],1),lift=1.06;
    const fr=rgb[0]*shade*expo,fg=rgb[1]*shade*expo,fb=rgb[2]*shade*expo,mr=Math.min(255,r*rgb[0]/mx*lift),mg=Math.min(255,g*rgb[1]/mx*lift),mb=Math.min(255,b*rgb[2]/mx*lift);
    tr+=(fr+(mr-fr)*lightPan-tr)*film;tg+=(fg+(mg-fg)*lightPan-tg)*film;tb+=(fb+(mb-fb)*lightPan-tb)*film;
   }
   if(mode==='lip'&&lipRefY>8){
    // V4.24: lipstick is an opaque film. The lip takes the bullet colour, shaded by the lip's own
    // light and shadow; a luminance-preserving tint could never reach a true red on a pale lip.
    const shade=opts.onBase?Math.pow(clamp(Y/lipRefY,.76,1.10-.12*clamp((.95-blurred)/.5,0,1)),.62)/* the border never lighter than the lip *//* V5.47 the light base at the lip border no longer lifts the lipstick into a pale outline */:Math.pow(clamp(Y/lipRefY,.66,1.45),.80),expo=Math.pow(clamp(lipRefY/128,.5,1.3),.6),film0=(.36+.60*coverage)*(1-sheer*.62),film=opts.onBase?Math.min(.94,film0*1.4+.08):film0;
    const glint=clamp((Y-lipRefY*1.22)/(lipRefY*.45+8),0,1)*.38;
    const fr=rgb[0]*shade*expo,fg=rgb[1]*shade*expo,fb=rgb[2]*shade*expo;
    tr+=(fr+(255-fr)*glint-tr)*film;tg+=(fg+(250-fg)*glint-tg)*film;tb+=(fb+(246-fb)*glint-tb)*film;
   }
   // V5.22 Sáng / tối son: a dark (thâm) lip no longer darkens the lipstick; lifted (or deepened) keeping the lip's texture
   if((mode==='lip'||mode==='liphue')&&opts.lipLight){const k=1+opts.lipLight;tr=clamp(tr*k,0,255);tg=clamp(tg*k,0,255);tb=clamp(tb*k,0,255);}
  }else if(mode==='brow'){
   const f=.40+lum*.72;tr=rgb[0]*f+r*.14;tg=rgb[1]*f+g*.14;tb=rgb[2]*f+b*.14;
  }else if(mode==='gloss'){
   tr=255;tg=249;tb=243;
  }else if(mode==='blush'){
   const f=.52+lum*.85;tr=rgb[0]*f;tg=rgb[1]*f;tb=rgb[2]*f;
  }else if(mode==='shade'){
   // V5.03 contour is a warm shadow IN the skin: the skin gets darker and a little richer in its own colour, tinted
   // toward the contour shade – darkening all channels evenly (plus grey) read as a black / grey smudge
   // V5.06 a real shadow MULTIPLIES the skin by a warm tint (blue drops most, red least), so the hollow reads as the
   // same skin in shade – never a grey wash. The tint comes from the contour colour, kept warm.
   const T0=.66+.34*rgb[0]/255,T1=.60+.34*rgb[1]/255,T2=.55+.34*rgb[2]/255,warm=[Math.max(T0,T1+.04),T1,Math.min(T2,T1-.03)];
   tr=r*warm[0];tg=g*warm[1];tb=b*warm[2];
  }else if(mode==='illuminate'){
   const lift=clamp(40*(1-lum*.36),10,40);if(Number(opts.colorAmount)>0){const gains=tintGains,cK=2.4;/* V5.82 a chosen light colour (pink, champagne, lilac…) reads clearly, not just a brighter white */tr=r+lift*(1+(gains[0]-1)*cK);tg=g+lift*(1+(gains[1]-1)*cK);tb=b+lift*(1+(gains[2]-1)*cK);}else{tr=r+lift+(rgb[0]-220)*.05;tg=g+lift+(rgb[1]-220)*.05;tb=b+lift+(rgb[2]-220)*.05;}
  }else{
   const colLum=(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)/255;
   const f=clamp((.19+lum*.92)/Math.max(.21,colLum),.47,1.58);
   tr=rgb[0]*f;tg=rgb[1]*f;tb=rgb[2]*f;
  }
  if(tone&&(mode==='ink'||mode==='lip'||mode==='shadow')){
   [tr,tg,tb]=toneMatch(tone,[tr,tg,tb],mode!=='shadow',mode==='shadow'||(mode==='lip'&&!!opts.onBase));
   // eyeshadow pigment can deepen or tint the lid, never glow brighter than it (only shimmer may)
   if(mode==='shadow'){const Yt=tr*.2126+tg*.7152+tb*.0722,lim=lum*255*.95+1;if(Yt>lim){const f=lim/Yt;tr*=f;tg*=f;tb*=f;}}
  }
  // V5.11 brown / grey mascara and liner tint the dark lash line, they never paint it lighter (a light line on the lash roots)
  if(mode==='ink'&&opts.noLift){const Yt=tr*.2126+tg*.7152+tb*.0722,lim=lum*255+5;if(Yt>lim){const f=lim/Math.max(1,Yt);tr*=f;tg*=f;tb*=f;}}
  arr[k]=r+(tr-r)*a;arr[k+1]=g+(tg-g)*a;arr[k+2]=b+(tb-b)*a;
 }
 c.putImageData(original,x,y);
}
function layerStrokeAlpha(s){return clamp((s.intensity||0)/100*(.94-.28*(s.sheer??40)/100)*(.62+.38*(s.coverage??65)/100),0,1);}

// Keep both brow rims in their native perimeter order. Reversing the lower
// rim twice paired opposite ends and produced crossed, displaced brow polygons.
function stabilizeBrowPoints(face,side,W,H,top,bottom){
 return {top:top.map(p=>({...p})),bottom:bottom.map(p=>({...p}))};
}
// Shape each brow in its own anatomical frame. The ends remain anchored to
// the native brow; presets change the arch and taper, never its screen position.
function browPolygon(face,side,setting,W,H){
 const def=BROWS[side],top=points(face,def.top,W,H),bottom=points(face,def.bottom,W,H);
 const centers=top.map((p,i)=>pair(p,bottom[4-i])),a=centers[0],b=centers[4],w=length(a,b);
 if(!Number.isFinite(w)||w<.25)return [...top,...bottom];
 const tx=(b.x-a.x)/w,ty=(b.y-a.y)/w,mid=pair(a,b);
 let ux=-ty,uy=tx;const forehead=pxy((face.raw||face.landmarks)[10],W,H);
 if((forehead.x-mid.x)*ux+(forehead.y-mid.y)*uy<0){ux=-ux;uy=-uy;}
 const preset={
  natural:{native:1,lift:0,thick:1,tail:.72,head:1},
  straight:{native:.55,lift:.012,thick:.98,tail:.68,head:1.0},/* V5.53 'Ngang mềm' keeps a soft arch – at .20 the brow became a flat bar */
  soft:{native:.72,lift:.026,thick:1.02,tail:.64,head:.96},
  higharch:{native:.58,lift:.085,thick:.90,tail:.52,head:.93},
  slim:{native:.94,lift:0,thick:.62,tail:.48,head:.78},
  defined:{native:.82,lift:.042,thick:1.08,tail:.44,head:.90},
  feather:{native:1,lift:.018,thick:1.22,tail:.72,head:1.15},
  korean:{native:.32,lift:.012,thick:.98,tail:.72,head:1.12},
  western:{native:.66,lift:.071,thick:1.10,tail:.48,head:.96},
  tailup:{native:.74,lift:.028,thick:.94,tail:.55,head:.93,tailLift:.055}
 }[setting.shape]||{native:1,lift:0,thick:1,tail:.72,head:1};
 // V5.00 every brow a little fuller (the slider still goes thinner or thicker from here)
 const thickness=clamp((Number(setting.thickness)||100)/100,.50,1.65)*preset.thick*1.14;
 // V5.53 A REAL BROW SHAPE: full under the arch, a rounded head and a tail that thins to a finished point – the V5.01
 // open tail (≥70% of the body) made the brow a bar of the same height from head to tail. The tail hairs now lie
 // along the brow (they no longer bunch), so the tail may narrow to about a third of the body.
 const tailTip=clamp(preset.tail*.45,.18,.32);
 const manualArch=clamp(Number(setting.arch)||0,-45,45)/45*.065*w;
 const elongate=clamp((Number(setting.length)||100)/100,.70,1.30);
 // V5.05 a replaced brow is at least as big as the client's real brow (measured on the photo), so it covers it
 const E=(Number(setting.intensity)>0&&Number(setting.replace??85)>0)?nativeBrowExtent(face,side):null,overhang=E&&E.tailU<0?Math.min(.32,-E.tailU)*w*.92:0;
 const altered=top.map((hi0,i)=>{
  const lo0=bottom[4-i],u=i/4,p=centers[i],base=pair(a,b,u);let hi=hi0,lo=lo0;
  if(E){const X=browExtentAt(E,u),hU=length(hi0,lo0)/2||1,dTop=Math.max((hi0.x-p.x)*ux+(hi0.y-p.y)*uy,X.top*hU),dBot=Math.max(-((lo0.x-p.x)*ux+(lo0.y-p.y)*uy),-X.bot*hU);hi={x:p.x+ux*dTop,y:p.y+uy*dTop};lo={x:p.x-ux*dBot,y:p.y-uy*dBot};}
  const nativeHeight=(p.x-base.x)*ux+(p.y-base.y)*uy;
  const archBell=Math.sin(Math.PI*Math.pow(u,.72));
  const targetHeight=nativeHeight*preset.native+w*preset.lift*archBell+manualArch*Math.sin(Math.PI*u)+w*(preset.tailLift||0)*Math.pow(1-u,2);
  const delta=targetHeight-nativeHeight,along=(p.x-mid.x)*tx+(p.y-mid.y)*ty;
  const tailExt=i===0?overhang:i===1?overhang*.35:0,dx=tx*along*(elongate-1)+ux*delta-tx*tailExt,dy=ty*along*(elongate-1)+uy*delta-ty*tailExt;
  const taper=(tailTip+(1-tailTip)*Math.pow(Math.sin(Math.PI*u/2),.6))*(1+(preset.head*.88-1)*u*u)/* a softer, narrower head (not a squared block) */;
  const hiK=i===4?.72:i===3?.95:1;/* V5.53 the head starts low and rises into the arch (a slanted, soft start, not a square end) */
  return {hi:{x:p.x+dx+(hi.x-p.x)*thickness*taper*hiK,y:p.y+dy+(hi.y-p.y)*thickness*taper*hiK},lo:{x:p.x+dx+(lo.x-p.x)*thickness*taper,y:p.y+dy+(lo.y-p.y)*thickness*taper}};
 });
 return [...altered.map(p=>p.hi),...altered.slice().reverse().map(p=>p.lo)];
}
// V5.05 THE REAL SIZE OF THE CLIENT'S BROW. Face landmarks only give a thin core line: real brows are usually thicker
// and the tail runs past the last landmark. The photo is measured along the brow (u: 0 = tail, 1 = head) and across it
// (v: in units of the landmark half-height, + = up): for every slice the dark hair band is followed outward from the
// core while it stays dark, and the tail is followed past the landmark while slices still hold brow. A new brow then
// covers at least this size, and the old brow is erased over all of it.
const browExtentCache=new WeakMap();
function browFrame(face,side,W,H){
 const G=nativeBrowGeometry(face,side,W,H);if(!G)return null;
 const C=G.top.map((p,i)=>pair(p,G.bottom[4-i])),hs=G.top.map((p,i)=>Math.max(G.width*.035,length(p,G.bottom[4-i])/2));
 const at=u=>{const t=clamp(u,0,1)*4,i=Math.min(3,Math.floor(t)),f=t-i;let c=pair(C[i],C[i+1],f);const h=hs[i]+(hs[i+1]-hs[i])*f;
  if(u<0){const d={x:C[0].x-C[1].x,y:C[0].y-C[1].y};c={x:C[0].x+d.x*(-u*4),y:C[0].y+d.y*(-u*4)};}else if(u>1){const d={x:C[4].x-C[3].x,y:C[4].y-C[3].y};c={x:C[4].x+d.x*((u-1)*4),y:C[4].y+d.y*((u-1)*4)};}
  return {c,h:u<0?hs[0]:u>1?hs[4]:h};};
 const point=(u,v)=>{const q=at(u);return {x:q.c.x+G.up.x*q.h*v,y:q.c.y+G.up.y*q.h*v};};
 return {G,at,point};
}
function nativeBrowExtent(face,side){
 if(!state.img||!face)return null;const lm=face.raw||face.landmarks;let per=browExtentCache.get(face);if(!per){per=new Map();browExtentCache.set(face,per);}
 const key=side+'|'+BROWS[side].top.concat(BROWS[side].bottom).map(i=>lm[i]?(lm[i].x*1e4|0)+','+(lm[i].y*1e4|0):'').join(';');if(per.has(key))return per.get(key);
 let out=null;
 try{
  const SW=state.width,SH=state.height,Fr=browFrame(face,side,SW,SH);
  if(Fr){const G=Fr.G,U0=-.45,U1=1.12,V0=-2.0,V1=2.6,corners=[];for(const u of [U0,0,.5,1,U1])for(const v of [V0,V1])corners.push(Fr.point(u,v));
   const bx=boundsPx(corners,SW,SH,2);if(bx){const sc=Math.min(1,170/Math.max(1,G.width)),w=Math.max(8,Math.round((bx.x1-bx.x0)*sc)),h=Math.max(8,Math.round((bx.y1-bx.y0)*sc));
    const cv=newCanvas(w,h),cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(state.img,bx.x0,bx.y0,bx.x1-bx.x0,bx.y1-bx.y0,0,0,w,h);const d=cx.getImageData(0,0,w,h).data,N=w*h,Y=new Float32Array(N);
    for(let i=0;i<N;i++){const k=i*4;Y[i]=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;}
    const hAvg=Fr.at(.5).h*sc,Ls=skinFinishBlur(Y,w,h,Math.max(1,hAvg*.18)),Lb=skinFinishBlur(Y,w,h,Math.max(3,hAvg*2.6));
    const hair=state.skinSeg?.hairSoft?(()=>{const t=newCanvas(w,h),tc=t.getContext('2d',{willReadFrequently:true});tc.drawImage(state.skinSeg.hairSoft,(-bx.x0)*sc,(-bx.y0)*sc,SW*sc,SH*sc);return tc.getImageData(0,0,w,h).data;})():null;
    const NU=32,NV=46,sum=new Float32Array(NU*NV),cnt=new Float32Array(NU*NV);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const idx=j*w+i;if(hair&&hair[idx*4+3]>140)continue;const p={x:bx.x0+(i+.5)/sc,y:bx.y0+(j+.5)/sc};
     const u=((p.x-G.a.x)*G.tx+(p.y-G.a.y)*G.ty)/G.width;if(u<U0||u>=U1)continue;const q=Fr.at(u),v=((p.x-q.c.x)*G.up.x+(p.y-q.c.y)*G.up.y)/q.h;if(v<V0||v>=V1)continue;
     const m=clamp((Lb[idx]-Ls[idx])/Math.max(8,Lb[idx]*.26),0,1),bu=Math.floor((u-U0)/(U1-U0)*NU),bv=Math.floor((v-V0)/(V1-V0)*NV);sum[bu*NV+bv]+=m;cnt[bu*NV+bv]++;}
    const vOf=b=>V0+(b+.5)/NV*(V1-V0),bins=[];
    for(let bu=0;bu<NU;bu++){const prof=[];for(let bv=0;bv<NV;bv++){const k=bu*NV+bv;prof.push(cnt[k]>0?sum[k]/cnt[k]:0);}
     let core=0,cb=-1;for(let bv=0;bv<NV;bv++){const v=vOf(bv);if(v>-.9&&v<.9&&prof[bv]>core){core=prof[bv];cb=bv;}}
     let top=cb,bot=cb;if(cb>=0){while(top+1<NV&&prof[top+1]>core*.42)top++;while(bot-1>=0&&prof[bot-1]>core*.42)bot--;}
     bins.push({u:U0+(bu+.5)/NU*(U1-U0),core,top:cb>=0?vOf(top)+.5*(V1-V0)/NV:1,bot:cb>=0?vOf(bot)-.5*(V1-V0)/NV:-1});}
    const body=bins.filter(b=>b.u>.15&&b.u<.65),ref=body.length?body.reduce((a,b)=>a+b.core,0)/body.length:0;
    if(ref>.06){for(const b of bins)b.ok=b.core>ref*.45&&b.top-b.bot<4.2;
     let tailU=0;for(let k=bins.findIndex(b=>b.u>=0)-1;k>=0;k--){if(bins[k].ok)tailU=bins[k].u-.5*(U1-U0)/NU;else break;}
     out={bins,tailU,ref};}
   }}
 }catch(e){console.warn('brow extent',e);out=null;}
 per.clear();per.set(key,out);return out;
}
// measured half-thickness above / below the core at u (in landmark half-heights); landmarks' own size is the minimum
function browExtentAt(E,u){if(!E)return {top:1,bot:-1};let best=null,d=9;for(const b of E.bins){if(!b.ok)continue;const q=Math.abs(b.u-u);if(q<d){d=q;best=b;}}
 if(!best||d>.12)return {top:1,bot:-1};return {top:Math.max(1,Math.min(2.4,best.top)),bot:Math.min(-1,Math.max(-2.0,best.bot))};}
// the measured outline of the real brow, for erasing
function nativeBrowOutline(face,side,W,H,E,grow=.18){
 const Fr=browFrame(face,side,W,H);if(!Fr||!E)return null;const ok=E.bins.filter(b=>b.ok&&b.u>=E.tailU-.02&&b.u<=1.06);if(ok.length<4)return null;
 return [...ok.map(b=>Fr.point(b.u,b.top+grow)),...ok.slice().reverse().map(b=>Fr.point(b.u,b.bot-grow))];
}
function browRimSample(poly,u){
 const t=clamp(u,0,1)*4,i=Math.min(3,Math.floor(t)),f=t-i;
 return {hi:pair(poly[i],poly[i+1],f),lo:pair(poly[9-i],poly[8-i],f)};
}
function browNoise(i,seed=1){const n=Math.sin((i+1)*127.1+seed*311.7)*43758.5453;return n-Math.floor(n);}
function lipContours(face,W,H){return {outer:points(face,LIP_OUT,W,H),inner:points(face,LIP_IN,W,H)};}


// BEGIN V4.5 NATIVE BROW DETAIL
// Native hair is located inside AI/manually corrected brow landmarks, apart from the
// makeup layout. This is a local contrast heuristic, not semantic hair AI.
function nativeBrowGeometry(face,side,W,H){
 const source={...face,landmarks:face.landmarks||face.raw},ids=BROWS[side];
 const top=points(source,ids.top,W,H),bottom=points(source,ids.bottom,W,H);
 const centers=top.map((p,i)=>pair(p,bottom[4-i])),a=centers[0],b=centers[4],width=length(a,b);
 if(!Number.isFinite(width)||width<1)return null;
 let up={x:-(b.y-a.y)/width,y:(b.x-a.x)/width};const mid=pair(a,b),forehead=pxy((face.raw||source.landmarks)[10],W,H);
 if((forehead.x-mid.x)*up.x+(forehead.y-mid.y)*up.y<0)up={x:-up.x,y:-up.y};
 const expanded=top.map((hi,i)=>{const lo=bottom[4-i],center=centers[i];return {hi:pair(center,hi,1.22),lo:pair(center,lo,1.22)};});
 const polygon=[...expanded.map(p=>p.hi),...expanded.slice().reverse().map(p=>p.lo)];
 return {top,bottom,polygon,width,up,a,b,tx:(b.x-a.x)/width,ty:(b.y-a.y)/width};
}
function nativeBrowMask(face,side,W,H,box,geometry=nativeBrowGeometry(face,side,W,H)){
 const mask=newCanvas(box.x1-box.x0,box.y1-box.y0),m=mask.getContext('2d');
 if(!geometry)return mask;
 m.translate(-box.x0,-box.y0);m.beginPath();pathSmoothClosed(m,geometry.polygon);m.fillStyle='#fff';m.fill();
 if(state.skinSeg?.protection){m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.protection,0,0,W,H);}
 if(state.skinSeg?.cover){m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.cover,0,0,W,H);}
 applyFaceOcclusion(m,face,box.x0,box.y0,W,H);
 return mask;
}
// V5.75 "Phủ nâu ấm mày gốc": the client's own brow (a faded grey-blue tattoo, ashy powder) takes a warm brown –
// each pixel keeps its lightness and texture, only its colour moves toward the brown, by how much brow pigment it holds.
function tintNativeBrow(c,W,H,face,side,setting){
 const k=clamp(Number(setting.nativeTint)||0,0,100)/100;if(!(k>0)||setting.enabled===false)return;
 const G=nativeBrowGeometry(face,side,W,H);if(!G)return;const box=boundsPx(G.polygon,W,H,G.width*.16);if(!box)return;const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<2||bh<2)return;
 const mask=nativeBrowMask(face,side,W,H,box,G).getContext('2d').getImageData(0,0,bw,bh).data,work=c.getImageData(box.x0,box.y0,bw,bh),d=work.data,ys=[];
 for(let q=0;q<d.length;q+=16)ys.push(d[q]*.2126+d[q+1]*.7152+d[q+2]*.0722);ys.sort((a,b)=>a-b);const skinY=ys[Math.floor(ys.length*.8)]||180;
 const tc=colorRGB(setting.color||'#7c5640'),tY=tc[0]*.2126+tc[1]*.7152+tc[2]*.0722||1;
 for(let q=0;q<d.length;q+=4){const a=mask[q+3]/255;if(a<.01)continue;const Y=d[q]*.2126+d[q+1]*.7152+d[q+2]*.0722,pig=clamp((skinY-Y)/Math.max(20,skinY*.45),0,1);if(pig<=0)continue;const t=k*a*pig*.85,f=Y/tY;
  for(let j=0;j<3;j++)d[q+j]=clamp(d[q+j]+(tc[j]*f-d[q+j])*t,0,255);}
 c.putImageData(work,box.x0,box.y0);
}
function renderNativeBrow(c,W,H,face,side,setting){
 const amount=clamp(Number(setting.originalStrength)||0,-100,100)/100;if(!amount||setting.enabled===false)return;
 const G=nativeBrowGeometry(face,side,W,H);if(!G)return;
 const box=boundsPx(G.polygon,W,H,G.width*.16);if(!box)return;
 const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<1||bh<1)return;
 const src=newCanvas(bw,bh),sc=src.getContext('2d',{willReadFrequently:true});sc.drawImage(state.img,-box.x0,-box.y0,W,H);
 const original=sc.getImageData(0,0,bw,bh).data,work=c.getImageData(box.x0,box.y0,bw,bh),pixels=work.data;
 const mask=nativeBrowMask(face,side,W,H,box,G).getContext('2d').getImageData(0,0,bw,bh).data;
 const smooth=cosmeticBlurTile(src,0,0,bw,bh,Math.max(.65,G.width*.014));
 const sample=(x,y)=>{const ix=clamp(Math.round(x-box.x0),0,bw-1),iy=clamp(Math.round(y-box.y0),0,bh-1),k=(iy*bw+ix)*4;return [original[k],original[k+1],original[k+2]];};
 const luminance=rgb=>rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
 for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
  const k=(y*bw+x)*4,a0=mask[k+3]/255;if(a0<.004)continue;
  const px=x+box.x0+.5,py=y+box.y0+.5,u=clamp(((px-G.a.x)*G.tx+(py-G.a.y)*G.ty)/G.width,0,1);
  const z=u*4,i=Math.min(3,Math.floor(z)),t=z-i,hi=pair(G.top[i],G.top[i+1],t),lo=pair(G.bottom[4-i],G.bottom[3-i],t),height=Math.max(G.width*.055,length(hi,lo));
  // Forehead samples follow the local brow arc, so brightening does not paint
  // a flat skin-coloured rectangle or borrow eyelid/eyeliner pixels.
  const samples=[];for(const lateral of [-.026,0,.026])for(const distance of [.7,1.1])samples.push(sample(hi.x+G.up.x*(height*distance+G.width*.018)+G.tx*G.width*lateral,hi.y+G.up.y*(height*distance+G.width*.018)+G.ty*G.width*lateral));
  samples.sort((a,b)=>luminance(a)-luminance(b));const central=samples.slice(1,5),upper=[0,1,2].map(channel=>central.reduce((sum,rgb)=>sum+rgb[channel],0)/central.length);
  const center=pair(hi,lo),v=((px-center.x)*G.up.x+(py-center.y)*G.up.y)/height,edge=clamp((.61-Math.abs(v))/.28,0,1),feather=edge*edge*(3-2*edge)*Math.pow(Math.max(0,Math.sin(Math.PI*u)),.35);
  const lower=sample(lo.x-G.up.x*(height*.68+G.width*.010),lo.y-G.up.y*(height*.68+G.width*.010)),lowerY=luminance(lower),upperY=luminance(upper),lowerWeight=lowerY>upperY*.70&&Math.abs(lowerY-upperY)<65?clamp(.46-v*.34,.20,.72):0,skin=upper.map((value,ch)=>value*(1-lowerWeight)+lower[ch]*lowerWeight);
  const Y=original[k]*.2126+original[k+1]*.7152+original[k+2]*.0722,skinY=luminance(skin),lowY=smooth[k]*.2126+smooth[k+1]*.7152+smooth[k+2]*.0722;
  const dark=clamp((skinY-Y-7)/Math.max(20,skinY*.26),0,1),strand=clamp((lowY-Y-1)/12,0,1);
  // The pigment mass contributes to locating dense brows; high-frequency
  // dark strands raise confidence, while normal skin shading remains weak.
  const hair=dark*dark*(.73+.27*strand),alpha=a0*feather*hair*Math.abs(amount);if(alpha<.004)continue;
  if(amount<0){
   const tex=sample(px+G.up.x*(height*1.45+G.width*.022),py+G.up.y*(height*1.45+G.width*.022));
   const texY=luminance(tex),grain=clamp(texY-skinY,-5,5);
   for(let ch=0;ch<3;ch++)pixels[k+ch]+=((skin[ch]+grain*.42)-pixels[k+ch])*alpha*.94;
  }else{
   const lift=clamp(14+strand*16+dark*8,12,35)*alpha;
   for(let ch=0;ch<3;ch++)pixels[k+ch]-=lift*(.92+pixels[k+ch]/255*.08);
  }
 }
 c.putImageData(work,box.x0,box.y0);
}
// END V4.5 NATIVE BROW DETAIL

// BEGIN V4.5 ADAPTIVE BROW RENDERER
// This profile measures photographed light, never the already-painted stack.
// It is a bounded visibility correction, not an indoor/outdoor classifier.
// V5.75 the colour of the client's own brow (its darkest pixels, both sides). A tattooed / powdered brow that faded to
// grey-taupe (red < 1.45× blue, mid-dark) is "cool": the AI warms it with a light brown and adds hairs.
function nativeBrowTone(face){
 try{const W=state.width,H=state.height,px=[];for(const side of ['left','right']){const G=nativeBrowGeometry(face,side,W,H);if(!G)continue;const box=boundsPx(G.polygon,W,H,2);if(!box)continue;const w=Math.max(2,Math.round(box.x1-box.x0)),h=Math.max(2,Math.round(box.y1-box.y0));
   const cv=newCanvas(w,h),cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(state.img,box.x0,box.y0,w,h,0,0,w,h);cx.globalCompositeOperation='destination-in';cx.translate(-box.x0,-box.y0);cx.fillStyle='#fff';cx.beginPath();pathPoly(cx,G.polygon);cx.closePath();cx.fill();
   const d=cx.getImageData(0,0,w,h).data;for(let k=0;k<d.length;k+=4)if(d[k+3]>200)px.push([d[k],d[k+1],d[k+2]]);}
  if(px.length<20)return null;const L=p=>p[0]*.2126+p[1]*.7152+p[2]*.0722;px.sort((a,b)=>L(a)-L(b));const n=Math.max(5,Math.floor(px.length*.35)),m=[0,0,0];for(let i=0;i<n;i++)for(let j=0;j<3;j++)m[j]+=px[i][j]/n;
  const Y=L(m);return {rgb:m,Y,cool:Y>55&&m[0]/Math.max(1,m[2])<1.45};/* a natural brown hair is clearly warmer (red ≥1.5× blue); a faded tattoo is a mid-dark grey-taupe – a black brow is darker */}catch(e){return null;}
}
function browLightingResponse(face,side,W,H){
 const G=nativeBrowGeometry(face,side,W,H);if(!G)return {gain:1,skinLuma:150,nativeContrast:.5,brightness:0};
 const box=boundsPx(G.polygon,W,H,G.width*.26);if(!box)return {gain:1,skinLuma:150,nativeContrast:.5,brightness:0};
 const sw=96,sh=48,sample=newCanvas(sw,sh),sc=sample.getContext('2d',{willReadFrequently:true});
 sc.drawImage(state.img,box.x0/W*state.width,box.y0/H*state.height,(box.x1-box.x0)/W*state.width,(box.y1-box.y0)/H*state.height,0,0,sw,sh);
 const data=sc.getImageData(0,0,sw,sh).data,skin=[],brow=[],hairRGB=[];
 const atRGB=p=>{const x=clamp(Math.floor((p.x-box.x0)/(box.x1-box.x0)*sw),0,sw-1),y=clamp(Math.floor((p.y-box.y0)/(box.y1-box.y0)*sh),0,sh-1),k=(y*sw+x)*4;return [data[k],data[k+1],data[k+2]];};
 const at=p=>{const x=clamp(Math.floor((p.x-box.x0)/(box.x1-box.x0)*sw),0,sw-1),y=clamp(Math.floor((p.y-box.y0)/(box.y1-box.y0)*sh),0,sh-1),k=(y*sw+x)*4;return data[k]*.2126+data[k+1]*.7152+data[k+2]*.0722;};
 for(let j=1;j<16;j++){
  const z=j/16*4,i=Math.min(3,Math.floor(z)),t=z-i,hi=pair(G.top[i],G.top[i+1],t),lo=pair(G.bottom[4-i],G.bottom[3-i],t),h=Math.max(G.width*.055,length(hi,lo));
  brow.push(at(pair(hi,lo,.50)),at(pair(hi,lo,.72)));hairRGB.push(atRGB(pair(hi,lo,.50)),atRGB(pair(hi,lo,.72)));
  for(const d of [.65,1.05,1.55])skin.push(at({x:hi.x+G.up.x*(h*d+G.width*.015),y:hi.y+G.up.y*(h*d+G.width*.015)}));
 }
 skin.sort((a,b)=>a-b);brow.sort((a,b)=>a-b);const q=(v,f)=>v[Math.min(v.length-1,Math.floor((v.length-1)*f))]||0;
 const skinLuma=q(skin,.50),hairLuma=q(brow,.25),nativeContrast=clamp((skinLuma-hairLuma)/Math.max(36,skinLuma),0,1),brightness=clamp((skinLuma-155)/80,0,1),washed=clamp((.38-nativeContrast)/.36,0,1);
 // V4.42: colour cast of the photographed brow hairs (darkest third), so the pigment takes the photo's light.
 const lum=v=>v[0]*.2126+v[1]*.7152+v[2]*.0722,dark=hairRGB.sort((a,b)=>lum(a)-lum(b)).slice(0,Math.max(1,Math.round(hairRGB.length*.35)));
 const mean=[0,1,2].map(ch=>dark.reduce((t,v)=>t+v[ch],0)/dark.length),mY=lum(mean),hairCast=mean.map(v=>clamp(v-mY,-40,40));
 // V4.68: the darkest tone the photo itself has around this eye (lash line, pupil). On hazy / backlit photos it is
 // a grey, not black – a brow darker than that reads as painted on ("bệt"), so the pigment never goes below it.
 let eyeDark=0;try{const E=eyeGeometry(face,side,W,H);if(E){const eb=boundsPx(points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H),W,H,E.width*.12);if(eb){const es=48,ec=newCanvas(es,es).getContext('2d',{willReadFrequently:true});ec.drawImage(state.img,eb.x0/W*state.width,eb.y0/H*state.height,(eb.x1-eb.x0)/W*state.width,(eb.y1-eb.y0)/H*state.height,0,0,es,es);const ed=ec.getImageData(0,0,es,es).data,ys=[];for(let k=0;k<ed.length;k+=4)ys.push(ed[k]*.2126+ed[k+1]*.7152+ed[k+2]*.0722);ys.sort((a,b)=>a-b);eyeDark=ys[Math.floor(ys.length*.04)]||0;}}}catch(e){}
 return {gain:clamp(1+brightness*.24+washed*(.12+.10*brightness),1,1.40),skinLuma,nativeContrast,brightness,hairCast,eyeDark};
}
function browPigmentPatch(c,W,H,face,box,painter,setting,profile,strength,feather,body=false,photoBlur=0,hairMode='soft'){
 const pad=Math.ceil(feather*3+3),x=clamp(Math.floor(box.x0-pad),0,W),y=clamp(Math.floor(box.y0-pad),0,H),right=clamp(Math.ceil(box.x1+pad),0,W),bottom=clamp(Math.ceil(box.y1+pad),0,H),w=right-x,h=bottom-y;if(w<1||h<1)return;
 const mask=newCanvas(w,h),m=mask.getContext('2d');m.save();m.translate(-x,-y);painter(m);m.restore();
 if(state.skinSeg?.protection){m.save();m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.protection,-x,-y,W,H);m.restore();}
 if(state.skinSeg?.cover){m.save();m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.cover,-x,-y,W,H);m.restore();}
 applyFaceOcclusion(m,face,x,y,W,H);
 // V4.69 the brow sits UNDER the hair: wherever the AI sees hair over the brow (even thin, see-through strands)
 // the drawn brow fades out in proportion, so fringes and loose strands stay in front.
 // ('hard': only hair the AI is sure about – the dark tail of a brow next to the hairline reads as faint "hair")
 {const hm=hairMode==='hard'?state.skinSeg?.hair:state.skinSeg?.hairSoft;if(hm){m.save();m.globalCompositeOperation='destination-out';m.drawImage(hm,-x,-y,W,H);m.restore();}}
 let hard=mask.getContext('2d').getImageData(0,0,w,h).data;
 if(photoBlur>0){hard=cosmeticBlurTile(mask,0,0,w,h,photoBlur,true);const boost=1+Math.min(.9,photoBlur*.35);for(let k=3;k<hard.length;k+=4)hard[k]=Math.min(255,hard[k]*boost);}
 let softened=null;if(feather>.55){softened=cosmeticBlurTile(mask,0,0,w,h,feather,true);}
 const rgba=c.getImageData(x,y,w,h),d=rgba.data,texture=clamp(Number(setting.texture??85)/100,0,1),sheer=clamp(Number(setting.sheer??40)/100,0,1),coverage=clamp(Number(setting.coverage??65)/100,0,1),rgb=colorRGB(setting.color),C=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
 let low=null;if(body){low=cosmeticBlurTile(c.canvas,x,y,w,h,Math.max(.7,(box.x1-box.x0)*.011));}
 const illumination=clamp(.83+profile.skinLuma/255*.30,.83,1.12),gain=profile.gain,opacity=(.62+.38*coverage)*(1-.38*sheer),hairCast=profile.hairCast;
 for(let k=0;k<d.length;k+=4){
  const a0=hard[k+3]/255;if(a0<.004)continue;const fade=softened?Math.min(a0,softened[k+3]/255):a0,a=clamp(fade*strength*opacity*gain,0,.94);if(a<.004)continue;
  const Y=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722,lowY=low?low[k]*.2126+low[k+1]*.7152+low[k+2]*.0722:Y;
  const tn=photoTone(face);let targetY=(tn.veil+C*illumination*(1-tn.veil/255))+(body?(Y-lowY)*clamp(.85+(texture-.85)*2.2,0,1.3):0);
  // A usual dark brow pigment cannot bleach photographed dark hairs; this
  // was a source of weak, grey-looking brows in the old luminance blend.
  if(C<145)targetY=Math.min(Y+.6,targetY);
  if(profile.eyeDark>22)targetY=Math.max(targetY,Math.min(Y,profile.eyeDark*1.04+5));
  const chroma=(.78+.22*coverage)*illumination*tn.chromaK;
  for(let ch=0;ch<3;ch++){const off=hairCast?(rgb[ch]-C)*.72+hairCast[ch]*.28:rgb[ch]-C,target=clamp(targetY+off*chroma,0,255);d[k+ch]+=a*(target-d[k+ch]);}
 }
 c.putImageData(rgba,x,y);
}
function browClarity(c,W,H,face,poly,bw,amount){
 if(!(amount>0))return;const bb=boundsPx(poly,W,H,bw*.06);if(!bb)return;
 const x=clamp(Math.floor(bb.x0),0,W),y=clamp(Math.floor(bb.y0),0,H),w=clamp(Math.ceil(bb.x1),0,W)-x,h=clamp(Math.ceil(bb.y1),0,H)-y;if(w<3||h<3)return;
 const mk=newCanvas(w,h),mc=mk.getContext('2d',{willReadFrequently:true});mc.translate(-x,-y);mc.fillStyle='#fff';mc.beginPath();pathSmoothClosed(mc,poly);mc.fill();
 if(state.skinSeg?.protection){mc.globalCompositeOperation='destination-out';mc.drawImage(state.skinSeg.protection,0,0,W,H);}
 if(state.skinSeg?.hairSoft){mc.globalCompositeOperation='destination-out';mc.drawImage(state.skinSeg.hairSoft,0,0,W,H);}
 if(state.skinSeg?.cover){mc.globalCompositeOperation='destination-out';mc.drawImage(state.skinSeg.cover,0,0,W,H);}
 applyFaceOcclusion(mc,face,x,y,W,H);
 const mask=cosmeticBlurTile(mk,0,0,w,h,Math.max(.8,bw*.025),true);
 const img=c.getImageData(x,y,w,h),d=img.data,r=Math.max(.7,lashMinWidth(W,.9)),low=cosmeticBlurTile(c.canvas,x,y,w,h,r),k=clamp(amount,0,1.4)*1.35;
 for(let i=0;i<d.length;i+=4){const a=mask[i+3]/255;if(a<.02)continue;const g=k*a;
  for(let ch=0;ch<3;ch++){const v=d[i+ch],dv=v-low[i+ch];d[i+ch]=clamp(v+g*(dv<0?dv*1.15:dv*.55),0,255);}}
 c.putImageData(img,x,y);
}
// V4.96 BROW REPLACEMENT – the way brow apps change a brow: the client's own brow is first removed (the skin under it
// is rebuilt from the skin around it – its light gradient by a smooth membrane fill, its pores from the forehead just
// above), then the new brow is drawn crisp on clean skin. Without this, a new shape is laid over the old brow and the
// two mix into a flat, muddy block. Hair (fringe) lying over the brow is kept in front.
function eraseNativeBrow(c,W,H,face,side,amount){
 if(!(amount>0))return;const G=nativeBrowGeometry(face,side,W,H);if(!G)return;
 // real brow hairs reach past the landmarks, mostly upward: the erase area is the outline shifted up as well
 const realOutline=nativeBrowOutline(face,side,W,H,nativeBrowExtent(face,side)),lifted=G.polygon.map(p=>({x:p.x+G.up.x*G.width*.05,y:p.y+G.up.y*G.width*.05})),box=boundsPx([...G.polygon,...lifted,...(realOutline||[])],W,H,G.width*.20);if(!box)return;const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<6||bh<4)return;
 // where the brow is: its outline, widened (real brows grow past the landmarks), minus hair in front of it
 const mk=nativeBrowMask(face,side,W,H,box,G),mc=mk.getContext('2d');
 mc.save();mc.translate(-box.x0,-box.y0);mc.strokeStyle='#fff';mc.lineJoin='round';mc.lineWidth=G.width*.13;mc.beginPath();pathSmoothClosed(mc,G.polygon);mc.stroke();mc.fillStyle='#fff';mc.beginPath();pathSmoothClosed(mc,lifted);mc.fill();mc.stroke();
 if(realOutline){mc.lineWidth=G.width*.05;mc.beginPath();pathSmoothClosed(mc,realOutline);mc.fill();mc.stroke();}mc.restore();
 if(state.skinSeg?.hairSoft){mc.globalCompositeOperation='destination-out';mc.drawImage(state.skinSeg.hairSoft,-box.x0,-box.y0,W,H);mc.globalCompositeOperation='source-over';}
 if(state.skinSeg?.cover){mc.globalCompositeOperation='destination-out';mc.drawImage(state.skinSeg.cover,-box.x0,-box.y0,W,H);mc.globalCompositeOperation='source-over';}
 applyFaceOcclusion(mc,face,box.x0,box.y0,W,H);
 const soft=cosmeticBlurTile(mk,0,0,bw,bh,Math.max(.8,G.width*.025),true);
 // 1. membrane fill on a small grid: the brow pixels are holes, filled from the skin around them
 const sc=Math.min(1,150/Math.max(bw,bh)),gw=Math.max(4,Math.round(bw*sc)),gh=Math.max(4,Math.round(bh*sc));
 const small=newCanvas(gw,gh),sx=small.getContext('2d',{willReadFrequently:true});sx.drawImage(c.canvas,box.x0,box.y0,bw,bh,0,0,gw,gh);const sd=sx.getImageData(0,0,gw,gh);
 const smk=newCanvas(gw,gh),smc=smk.getContext('2d',{willReadFrequently:true});smc.drawImage(mk,0,0,bw,bh,0,0,gw,gh);const mm=smc.getImageData(0,0,gw,gh).data;
 const n=gw*gh,hole=new Uint8Array(n),ch=[new Float32Array(n),new Float32Array(n),new Float32Array(n)];let sr=0,sg=0,sb=0,sn=0;
 for(let i=0;i<n;i++){const k=i*4;hole[i]=mm[k+3]>20?1:0;for(let q=0;q<3;q++)ch[q][i]=sd.data[k+q];if(!hole[i]){sr+=sd.data[k];sg+=sd.data[k+1];sb+=sd.data[k+2];sn++;}}
 if(sn<8)return;
 // stray brow hairs just outside the outline are dark: they are holes too, or they would smear grey into the fill
 {const Yg=new Float32Array(n);for(let i=0;i<n;i++)Yg[i]=ch[0][i]*.2126+ch[1][i]*.7152+ch[2][i]*.0722;const Mg=new Float32Array(n);for(let i=0;i<n;i++)Mg[i]=hole[i]?0:1;const Ys=Yg.map((v,i)=>v*Mg[i]),rB=Math.max(3,gw*.10),Lb=skinFinishBlur(Ys,gw,gh,rB),Mb=skinFinishBlur(Mg,gw,gh,rB),Lg=Lb.map((v,i)=>Mb[i]>.05?v/Mb[i]:255);sr=sg=sb=sn=0;
  // V4.99 only THIN dark detail (a hair) is a hole – broad shadow (eye socket, near the hairline) is skin and stays
  for(let i=0;i<n;i++){if(!hole[i]&&Yg[i]<Lg[i]-12)hole[i]=2;if(!hole[i]){sr+=ch[0][i];sg+=ch[1][i];sb+=ch[2][i];sn++;}}if(sn<8)return;}
 // grow into the brow's soft fringe (only within the brow frame, never into head hair)
 let growMask=null;{const Fr=browFrame(face,side,W,H),hg=state.skinSeg?.hairSoft?(()=>{const t=newCanvas(gw,gh),tc=t.getContext('2d',{willReadFrequently:true});tc.drawImage(state.skinSeg.hairSoft,-box.x0*sc,-box.y0*sc,W*sc,H*sc);return tc.getImageData(0,0,gw,gh).data;})():null;
  if(Fr){const allow=new Uint8Array(n),hU=Fr.at(.5).h*sc;for(let i=0;i<n;i++){const px=box.x0+((i%gw)+.5)/sc,py=box.y0+(((i/gw)|0)+.5)/sc,u=((px-Fr.G.a.x)*Fr.G.tx+(py-Fr.G.a.y)*Fr.G.ty)/Fr.G.width;if(u<-.42||u>1.12)continue;const q=Fr.at(u),v=((px-q.c.x)*Fr.G.up.x+(py-q.c.y)*Fr.G.up.y)/q.h;if(v<-1.7||v>2.5)continue;if(hg&&hg[i*4+3]>140)continue;allow[i]=1;}
   for(let i=0;i<n;i++)if(hole[i]===2)hole[i]=0;
   if(growBrowHole(hole,ch,gw,gh,Math.max(2,Math.round(hU*1.3)),allow)>0){const gm=newCanvas(gw,gh),gc=gm.getContext('2d'),id=gc.createImageData(gw,gh);for(let i=0;i<n;i++)if(hole[i]===3)id.data[i*4+3]=255;gc.putImageData(id,0,0);growMask=gm;}
   const Yg=new Float32Array(n);for(let i=0;i<n;i++)Yg[i]=ch[0][i]*.2126+ch[1][i]*.7152+ch[2][i]*.0722;const Mg=new Float32Array(n);for(let i=0;i<n;i++)Mg[i]=hole[i]?0:1;const Ys=Yg.map((v,i)=>v*Mg[i]),rB=Math.max(3,gw*.10),Lb=skinFinishBlur(Ys,gw,gh,rB),Mb=skinFinishBlur(Mg,gw,gh,rB),Lg=Lb.map((v,i)=>Mb[i]>.05?v/Mb[i]:255);sr=sg=sb=sn=0;
   for(let i=0;i<n;i++){if(!hole[i]&&Yg[i]<Lg[i]-12)hole[i]=2;if(!hole[i]){sr+=ch[0][i];sg+=ch[1][i];sb+=ch[2][i];sn++;}}if(sn<8)return;}}
 for(let i=0;i<n;i++)if(hole[i]){ch[0][i]=sr/sn;ch[1][i]=sg/sn;ch[2][i]=sb/sn;}
 holeColumnInit(hole,ch,gw,gh);
 for(let it=0;it<260;it++)for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const i=y*gw+x;if(!hole[i])continue;const l=x>0?i-1:i,r=x<gw-1?i+1:i,u=y>0?i-gw:i,d=y<gh-1?i+gw:i;for(let q=0;q<3;q++){const A=ch[q];A[i]=(A[l]+A[r]+A[u]+A[d])*.25;}}
 for(let i=0;i<n;i++){const k=i*4;for(let q=0;q<3;q++)sd.data[k+q]=ch[q][i];sd.data[k+3]=255;}sx.putImageData(sd,0,0);
 const big=newCanvas(bw,bh),bx=big.getContext('2d',{willReadFrequently:true});bx.imageSmoothingEnabled=true;bx.imageSmoothingQuality='high';bx.drawImage(small,0,0,bw,bh);const fill=bx.getImageData(0,0,bw,bh).data;
 // 2. skin grain: fine detail of the forehead right above the brow, laid over the fill (no plastic patch)
 const shift=Math.round(Math.max(bh*1.0,G.width*.30)),gy0=Math.max(0,box.y0-shift),grainSrc=c.getImageData(box.x0,gy0,bw,bh).data,grainLow=cosmeticBlurTile(c.canvas,box.x0,gy0,bw,bh,Math.max(.8,G.width*.012));
 // skin level reference: the photo blurred wide, with the brow area itself left out (masked blur)
 const skinRef=(()=>{const N=bw*bh,Y=new Float32Array(N),M=new Float32Array(N),cd=c.getImageData(box.x0,box.y0,bw,bh).data,mk2=mc.getImageData(0,0,bw,bh).data;const Y0=new Float32Array(N);for(let i=0;i<N;i++){const k=i*4;Y0[i]=cd[k]*.2126+cd[k+1]*.7152+cd[k+2]*.0722;}const Lo=skinFinishBlur(Y0,bw,bh,Math.max(2,G.width*.03));
  for(let i=0;i<N;i++){const k=i*4,m=(1-mk2[k+3]/255)*(Y0[i]<Lo[i]-6?0:1);M[i]=m;Y[i]=Y0[i]*m;}const r=Math.max(3,G.width*.16),Yb=skinFinishBlur(Y,bw,bh,r),Mb=skinFinishBlur(M,bw,bh,r),out=new Float32Array(N*4);for(let i=0;i<N;i++)out[i*4]=Mb[i]>.04?Yb[i]/Mb[i]:255;return out;})();
 const grownA=growMask?glossyGrab(blurredCanvas(growMask,Math.max(.6,G.width*.02*sc)),0,0,gw,gh,bw,bh):null;
 const raw=c.getImageData(box.x0,box.y0,bw,bh),d=raw.data;
 for(let k=0;k<d.length;k+=4){const a=Math.min(1,Math.max(soft[k+3]/255*1.6,grownA?grownA[k+3]/255*1.3:0))*amount;if(a<.004)continue;
  const gY=(grainSrc[k]-grainLow[k])*.2126+(grainSrc[k+1]-grainLow[k+1])*.7152+(grainSrc[k+2]-grainLow[k+2])*.0722,g=clamp(gY,-6,6)*.8;
  // never lighter than the skin around this spot (a membrane over a socket shadow came out white)
  const fY=fill[k]*.2126+fill[k+1]*.7152+fill[k+2]*.0722,cap=Math.max(0,fY-(skinRef[k]+18)),fk=cap>0?(fY-cap)/Math.max(1,fY):1;
  for(let q=0;q<3;q++)d[k+q]+=(clamp(fill[k+q]*fk+g,0,255)-d[k+q])*a;}
 c.putImageData(raw,box.x0,box.y0);
}
// V4.97 REAL HAIR TRANSPLANT – the client's own brow hairs are lifted off the photo and laid into the new shape:
//  1. hair map: the original photo divided by the same skin with the brow removed (membrane fill) – what remains is
//     only the hairs (their real positions, directions, thickness, gaps), as darkness 0..1, normalised so the
//     strongest hairs reach full ink;
//  2. that map is warped strand-for-strand from the native brow frame into the new shape frame (a mesh of small
//     triangles: same place along the brow, same height across it), with a second, slightly shifted copy where the
//     native brow is sparse;
//  3. the chosen brow colour is laid into those real hairs. Drawn hairs only fill in what the real brow lacks.
const browHairMapCache=new WeakMap();
// V5.05 the membrane fill starts from the skin right above and below each hole pixel (interpolated down its column);
// starting from the box average let dark head hair in the box leave a grey brow-shaped band (too few iterations to
// relax a tall hole)
// V5.05 a real brow fades out softly past any outline: the hole grows into neighbouring pixels that are still darker
// than the skin around (skin = upper percentile of the box), a limited number of steps and only where allowed (not
// head hair, not toward the eye). Without this the brow's soft fringe was taken as "skin" and the fill came out grey.
function growBrowHole(hole,ch,gw,gh,steps,allow){
 const n=gw*gh,Y=new Float32Array(n),ys=[];for(let i=0;i<n;i++){Y[i]=ch[0][i]*.2126+ch[1][i]*.7152+ch[2][i]*.0722;if(!hole[i]&&(!allow||allow[i]))ys.push(Y[i]);}
 if(ys.length<10)return 0;ys.sort((a,b)=>a-b);const skinY=ys[Math.floor(ys.length*.65)],thr=skinY-Math.max(6,skinY*.06);
 let front=[];for(let i=0;i<n;i++)if(hole[i]===1)front.push(i);let grown=0;
 for(let s=0;s<steps&&front.length;s++){const next=[];for(const i of front){const x=i%gw,y=(i/gw)|0;for(const j of [x>0?i-1:-1,x<gw-1?i+1:-1,y>0?i-gw:-1,y<gh-1?i+gw:-1]){if(j<0||hole[j]===1||hole[j]===3)continue;if(allow&&!allow[j])continue;if(Y[j]<thr){hole[j]=3;next.push(j);grown++;}}}front=next;}
 return grown;
}
function holeColumnInit(hole,ch,gw,gh){for(let x=0;x<gw;x++){let y=0;while(y<gh){if(!hole[y*gw+x]){y++;continue;}let y1=y;while(y1<gh&&hole[y1*gw+x])y1++;const a=y-1,b=y1;
 for(let yy=y;yy<y1;yy++){const t=a<0?1:b>=gh?0:(yy-a)/(b-a);for(let q=0;q<3;q++){const va=a>=0?ch[q][a*gw+x]:null,vb=b<gh?ch[q][b*gw+x]:null;ch[q][yy*gw+x]=va==null?(vb??ch[q][yy*gw+x]):vb==null?va:va+(vb-va)*t;}}y=y1;}}}
function browMembraneFill(src,mask,bw,bh,G){
 const sc=Math.min(1,150/Math.max(bw,bh)),gw=Math.max(4,Math.round(bw*sc)),gh=Math.max(4,Math.round(bh*sc));
 const small=newCanvas(gw,gh),sx=small.getContext('2d',{willReadFrequently:true});sx.drawImage(src,0,0,bw,bh,0,0,gw,gh);const sd=sx.getImageData(0,0,gw,gh);
 const smk=newCanvas(gw,gh),smc=smk.getContext('2d',{willReadFrequently:true});smc.drawImage(mask,0,0,bw,bh,0,0,gw,gh);const mm=smc.getImageData(0,0,gw,gh).data;
 const n=gw*gh,hole=new Uint8Array(n),ch=[new Float32Array(n),new Float32Array(n),new Float32Array(n)];
 for(let i=0;i<n;i++){const k=i*4;hole[i]=mm[k+3]>20?1:0;for(let q=0;q<3;q++)ch[q][i]=sd.data[k+q];}
 const ys=[];for(let i=0;i<n;i++)if(!hole[i])ys.push(ch[0][i]*.2126+ch[1][i]*.7152+ch[2][i]*.0722);if(ys.length<8)return null;ys.sort((a,b)=>a-b);const med=ys[ys.length>>1];
 let sr=0,sg=0,sb=0,sn=0;for(let i=0;i<n;i++){if(!hole[i]&&ch[0][i]*.2126+ch[1][i]*.7152+ch[2][i]*.0722<med-14)hole[i]=2;if(!hole[i]){sr+=ch[0][i];sg+=ch[1][i];sb+=ch[2][i];sn++;}}if(sn<8)return null;
 for(let i=0;i<n;i++)if(hole[i]){ch[0][i]=sr/sn;ch[1][i]=sg/sn;ch[2][i]=sb/sn;}
 holeColumnInit(hole,ch,gw,gh);
 for(let it=0;it<260;it++)for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const i=y*gw+x;if(!hole[i])continue;const l=x>0?i-1:i,r=x<gw-1?i+1:i,u=y>0?i-gw:i,d=y<gh-1?i+gw:i;for(let q=0;q<3;q++){const A=ch[q];A[i]=(A[l]+A[r]+A[u]+A[d])*.25;}}
 for(let i=0;i<n;i++){const k=i*4;for(let q=0;q<3;q++)sd.data[k+q]=ch[q][i];sd.data[k+3]=255;}sx.putImageData(sd,0,0);
 const big=newCanvas(bw,bh),bx=big.getContext('2d',{willReadFrequently:true});bx.imageSmoothingEnabled=true;bx.imageSmoothingQuality='high';bx.drawImage(small,0,0,bw,bh);return bx.getImageData(0,0,bw,bh).data;
}
function nativeBrowHairMap(face,side,W,H){
 if(!state.img)return null;let per=browHairMapCache.get(face);if(!per){per=new Map();browHairMapCache.set(face,per);}
 const key=[side,W,H,state.skinSeg?1:0,JSON.stringify(BROWS[side].top.concat(BROWS[side].bottom).map(i=>[(face.raw||face.landmarks)[i]?.x,(face.raw||face.landmarks)[i]?.y]))].join('|');if(per.has(key))return per.get(key);
 const G=nativeBrowGeometry(face,side,W,H);let out=null;
 if(G){const lifted=G.polygon.map(p=>({x:p.x+G.up.x*G.width*.05,y:p.y+G.up.y*G.width*.05})),box=boundsPx([...G.polygon,...lifted],W,H,G.width*.20);
  if(box){const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw>=6&&bh>=4){
   const src=newCanvas(bw,bh),sc=src.getContext('2d',{willReadFrequently:true});sc.drawImage(state.img,box.x0/W*state.width,box.y0/H*state.height,bw/W*state.width,bh/H*state.height,0,0,bw,bh);
   const mk=nativeBrowMask(face,side,W,H,box,G),mc=mk.getContext('2d');mc.save();mc.translate(-box.x0,-box.y0);mc.strokeStyle='#fff';mc.lineJoin='round';mc.lineWidth=G.width*.13;mc.beginPath();pathSmoothClosed(mc,G.polygon);mc.stroke();mc.fillStyle='#fff';mc.beginPath();pathSmoothClosed(mc,lifted);mc.fill();mc.stroke();mc.restore();
   if(state.skinSeg?.hairSoft){mc.globalCompositeOperation='destination-out';mc.drawImage(state.skinSeg.hairSoft,-box.x0,-box.y0,W,H);mc.globalCompositeOperation='source-over';}
   const fill=browMembraneFill(src,mk,bw,bh,G);
   if(fill){let qS=0,qM=0;const o=sc.getImageData(0,0,bw,bh).data,lo=cosmeticBlurTile(src,0,0,bw,bh,Math.max(.8,G.width*.010)),m=mc.getImageData(0,0,bw,bh).data,soft=cosmeticBlurTile(mk,0,0,bw,bh,Math.max(.8,G.width*.02),true),D=new Float32Array(bw*bh);const ds=[];
    for(let i=0;i<bw*bh;i++){const k=i*4;const a=soft[k+3]/255;if(a<.02)continue;const Y=o[k]*.2126+o[k+1]*.7152+o[k+2]*.0722,F=fill[k]*.2126+fill[k+1]*.7152+fill[k+2]*.0722;const L=lo[k]*.2126+lo[k+1]*.7152+lo[k+2]*.0722,mass=clamp(1-L/Math.max(8,F),0,1),strand=clamp((L-Y)/Math.max(6,F*.16),0,1);if(a>.5){qS+=strand;qM+=mass;}
     // a dense, soft brow is one dark mass on the photo: its mass counts only partly, its fine strand contrast fully
     const d=clamp(Math.min(mass,.30)*.9+Math.max(0,mass-.30)*.25+strand*.85,0,1)*a;D[i]=d;if(d>.02)ds.push(d);}
    if(ds.length>20){ds.sort((a,b)=>a-b);const p92=Math.max(.08,ds[Math.floor(ds.length*.92)]),mean=ds.reduce((a,b)=>a+b,0)/Math.max(1,bw*bh*.35);
     // remove the soft shadow under the hairs (it would print a smudge): only the part of each pixel above a low floor is hair
     const cv=newCanvas(bw,bh),cc=cv.getContext('2d',{willReadFrequently:true}),img=cc.createImageData(bw,bh);
     for(let i=0;i<bw*bh;i++){const v=clamp((D[i]-p92*.24)/(p92*.76),0,1);img.data[i*4]=img.data[i*4+1]=img.data[i*4+2]=255;img.data[i*4+3]=Math.round(255*Math.pow(v,1.1));}
     cc.putImageData(img,0,0);// strand clarity of the photographed brow (hairs resolved vs one soft dark mass)
     const clarity=qS/Math.max(1e-3,qM);out={canvas:cv,box,rim:[...G.top,...G.bottom],sparse:clamp(1-mean/(p92*.45),0,1),clarity,quality:clamp((clarity-.80)/.16,0,1)*clamp((G.width-60)/80,0,1)};}}
  }}}
 per.clear();per.set(key,out);return out;
}
function warpTri(ctx,img,s0,s1,s2,d0,d1,d2){
 const den=s0.x*(s1.y-s2.y)+s1.x*(s2.y-s0.y)+s2.x*(s0.y-s1.y);if(Math.abs(den)<1e-6)return;
 const a=(d0.x*(s1.y-s2.y)+d1.x*(s2.y-s0.y)+d2.x*(s0.y-s1.y))/den,b=(d0.y*(s1.y-s2.y)+d1.y*(s2.y-s0.y)+d2.y*(s0.y-s1.y))/den,
  cc=(d0.x*(s2.x-s1.x)+d1.x*(s0.x-s2.x)+d2.x*(s1.x-s0.x))/den,d=(d0.y*(s2.x-s1.x)+d1.y*(s0.x-s2.x)+d2.y*(s1.x-s0.x))/den,
  e=(d0.x*(s1.x*s2.y-s2.x*s1.y)+d1.x*(s2.x*s0.y-s0.x*s2.y)+d2.x*(s0.x*s1.y-s1.x*s0.y))/den,f=(d0.y*(s1.x*s2.y-s2.x*s1.y)+d1.y*(s2.x*s0.y-s0.x*s2.y)+d2.y*(s0.x*s1.y-s1.x*s0.y))/den;
 // grow the clip a hair so neighbouring triangles leave no seam
 const cx=(d0.x+d1.x+d2.x)/3,cy=(d0.y+d1.y+d2.y)/3,g=p=>{const dx=p.x-cx,dy=p.y-cy,l=Math.hypot(dx,dy)||1;return {x:p.x+dx/l*.6,y:p.y+dy/l*.6};},q0=g(d0),q1=g(d1),q2=g(d2);
 ctx.save();ctx.beginPath();ctx.moveTo(q0.x,q0.y);ctx.lineTo(q1.x,q1.y);ctx.lineTo(q2.x,q2.y);ctx.closePath();ctx.clip();ctx.transform(a,b,cc,d,e,f);ctx.drawImage(img,0,0);ctx.restore();
}
function warpNativeBrowHairs(map,ps,W,H,du=0,dv=0){
 const B=boundsPx(ps,W,H,length(pair(ps[0],ps[9]),pair(ps[4],ps[5]))*.25);if(!B)return null;const bw=B.x1-B.x0,bh=B.y1-B.y0,out=newCanvas(bw,bh),ctx=out.getContext('2d');
 const nu=22,v0=-.35,v1=1.35,nv=6,src=(u,v)=>{const r=browRimSample(map.rim,u),p=pair(r.lo,r.hi,v);return {x:p.x-map.box.x0,y:p.y-map.box.y0};},dst=(u,v)=>{const r=browRimSample(ps,u),p=pair(r.lo,r.hi,v);return {x:p.x-B.x0,y:p.y-B.y0};};
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const ua=i/nu,ub=(i+1)/nu,va=v0+(v1-v0)*j/nv,vb=v0+(v1-v0)*(j+1)/nv;
  const S=[src(clamp(ua+du,0,1),va+dv),src(clamp(ub+du,0,1),va+dv),src(clamp(ub+du,0,1),vb+dv),src(clamp(ua+du,0,1),vb+dv)],D=[dst(ua,va),dst(ub,va),dst(ub,vb),dst(ua,vb)];
  warpTri(ctx,map.canvas,S[0],S[1],S[2],D[0],D[1],D[2]);warpTri(ctx,map.canvas,S[0],S[2],S[3],D[0],D[2],D[3]);}
 return {canvas:out,box:B};
}
// V4.98 SPARSE SPOTS FILLED WITH THE CLIENT'S OWN HAIRS: copies of the real hair layer, taken from other places along
// the brow (shifted along it and a little across it), are laid only where the transplanted brow is thin – measured
// as local hair density against the brow's own typical density. A pixel keeps the strongest hair (max), so copies
// never stack into a dark blot, and dense parts stay exactly as photographed.
function realHairLayer(map,ps,W,H,bw){
 const base=warpNativeBrowHairs(map,ps,W,H);if(!base)return null;const B=base.box,w=B.x1-B.x0,h=B.y1-B.y0;
 const read=cv=>cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h);
 const out=read(base.canvas),A=out.data,dens=cosmeticBlurTile(base.canvas,0,0,w,h,Math.max(1.5,bw*.05),true);
 // where the brow is: the shape itself
 const sk=newCanvas(w,h),sc=sk.getContext('2d',{willReadFrequently:true});sc.translate(-B.x0,-B.y0);sc.fillStyle='#fff';sc.beginPath();pathSmoothClosed(sc,ps);sc.fill();const S=sc.getImageData(0,0,w,h).data;
 const ds=[];for(let k=3;k<A.length;k+=16)if(S[k]>200)ds.push(dens[k]);if(ds.length<12)return base;ds.sort((a,b)=>a-b);const target=Math.max(8,ds[Math.floor(ds.length*.72)]);
 // the head (inner ~quarter) stays airy: it is never filled
 const t0=pair(ps[0],ps[9]),h0=pair(ps[4],ps[5]),ax=h0.x-t0.x,ay=h0.y-t0.y,al=ax*ax+ay*ay||1;
 const need=new Float32Array(w*h);let any=0;for(let i=0;i<w*h;i++){const k=i*4+3;if(S[k]<10)continue;const px=B.x0+(i%w)+.5,py=B.y0+Math.floor(i/w)+.5,u=((px-t0.x)*ax+(py-t0.y)*ay)/al,body=1-clamp((u-.66)/.16,0,1);const v=clamp((target-dens[k])/target,0,1)*S[k]/255*body;need[i]=v;if(v>.05)any++;}
 if(any<w*h*.01)return base;
 for(const [du,dv,g] of [[.07,.06,1],[-.07,-.05,1],[.14,-.08,.9],[-.13,.09,.9],[.21,.03,.8],[-.20,-.03,.8]]){
  const cp=warpNativeBrowHairs(map,ps,W,H,du,dv);if(!cp)continue;const C=read(cp.canvas).data;
  for(let i=0;i<w*h;i++){const n=need[i];if(n<.02)continue;const k=i*4+3,v=C[k]*n*g*.95;if(v>A[k]){A[k]=v;A[k-3]=A[k-2]=A[k-1]=255;}}
 }
 const cv=newCanvas(w,h);cv.getContext('2d').putImageData(out,0,0);return {canvas:cv,box:B};
}
function renderBrows(c,W,H,face){for(const side of ['left','right']){
 const s=face.settings.brow[side];if(s.enabled===false)continue;
 // a light brow cannot cover a removed one: the native brow is removed only as far as the new brow is strong
 const replaceK=s.intensity>0?clamp(Number(s.replace??85)/100,0,1)*clamp((Number(s.intensity)-15)/45,0,1):0;if(replaceK>0)eraseNativeBrow(c,W,H,face,side,replaceK);
 renderNativeBrow(c,W,H,face,side,s);tintNativeBrow(c,W,H,face,side,s);if(s.intensity<=0)continue;
 const ps=browPolygon(face,side,s,W,H),w=length(pair(ps[0],ps[9]),pair(ps[4],ps[5]));if(w<.5)continue;
 const bb=boundsPx(ps,W,H,w*.045);if(!bb)continue;
 const softness=clamp(Number(s.softness??65)/100,0,1),sharpness=clamp(Number(s.sharpness??65)/100,0,1),density=clamp(Number(s.density??60)/100,0,1),profile=browLightingResponse(face,side,W,H),
  // V4.28 one-tap fit: dense, dark native brows need little pigment (or they turn into a block);
  // sparse or light brows get more. nativeContrast is measured on the original photo.
  fitK=clamp(1.30-profile.nativeContrast*.9,.85,1.25)*(1-replaceK)+1.12*replaceK;
 const tail=pair(ps[0],ps[9]),head=pair(ps[4],ps[5]),preset=s.shape||'natural';
 // V4.42 phone-size brows: when the brow is only a few dozen pixels long, single hairs cannot be resolved and
 // turn into a grey hatch. Small brows carry their shape with powder; hairs take over as the brow gets larger.
 // V4.65 "rõ sợi": powder only helps very small on-screen brows; hairs carry the brow from ~90 px up.
 // V4.66: the powder keeps its full V4.64 depth; definition comes from crisp hairs + brow clarity, not thinner powder.
 const tailK=clamp(Number(s.tail??0)/100,0,1),small=clamp((150-w)/110,0,1),texK=clamp(Number(s.texture??85)/100,0,1),powderK=(1+.75*small)*(1.30-.6*texK)/.79,hairK=(1-.12*small)*(1.18-.2*texK)/1.01;
 browPigmentPatch(c,W,H,face,bb,m=>{
  m.save();m.beginPath();pathSmoothClosed(m,ps);m.clip();const g=m.createLinearGradient(tail.x,tail.y,head.x,head.y);
  // V4.80 "Đuôi mày rõ": the tail keeps its colour to the tip instead of fading out
  g.addColorStop(0,`rgba(255,255,255,${(.05+.55*tailK).toFixed(3)})`);g.addColorStop(.14,`rgba(255,255,255,${(.62+.30*tailK).toFixed(3)})`);g.addColorStop(.38,'rgba(255,255,255,.92)');g.addColorStop(.62,'rgba(255,255,255,.62)');g.addColorStop(.82,'rgba(255,255,255,.20)');g.addColorStop(1,'rgba(255,255,255,0)');
  m.fillStyle=g;m.fillRect(bb.x0,bb.y0,bb.x1-bb.x0,bb.y1-bb.y0);m.restore();
 },s,profile,Math.min(.80,s.intensity/100*fitK*powderK*(preset==='defined'?.34:preset==='feather'?.17:.22)*(1+(.5+.9*small)*replaceK)*(1-.45*clamp(Number(s.realHair??80)/100,0,1)*(replaceK>0?(nativeBrowHairMap(face,side,W,H)?.quality||0):0))*(.55+.70*softness)),w*(.014+.044*Math.pow(softness,1.4))*(.35+softness),true);/* V5.77 "Độ tán": a softer brow is a wider, more visible powder haze, a crisp one a thin, faint one (65 = as before) */// V4.95 sheer powder: the hairs carry the brow
 // V4.80 "Đuôi mày rõ": a tapered pencil stroke along the outer third, the way an artist defines the tail –
 // crisp to the tip, fading into the body of the brow (0 = no stroke, the brow as before)
 if(tailK>0){const top=[],bot=[];for(let i=0;i<=12;i++){const u=.01+i/12*.40,r=browRimSample(ps,u),cxy=pair(r.hi,r.lo),k=.80-.25*(1-u/.41);top.push({x:cxy.x+(r.hi.x-cxy.x)*k,y:cxy.y+(r.hi.y-cxy.y)*k});bot.push({x:cxy.x+(r.lo.x-cxy.x)*k,y:cxy.y+(r.lo.y-cxy.y)*k});}
  const end=browRimSample(ps,.41),endC=pair(end.hi,end.lo);
  // the tail may reach the darkness of the brow BODY (measured on the canvas), never darker – so it is finished
  // to the tip without turning into a block (the usual eye-darkness floor would stop it at a faded tail)
  let tailProfile=profile;try{const ys=[];for(let i=0;i<=8;i++){const r=browRimSample(ps,.45+i*.04),q=pair(r.hi,r.lo),px=c.getImageData(clamp(Math.round(q.x)-1,0,W-3),clamp(Math.round(q.y)-1,0,H-3),3,3).data;for(let k=0;k<px.length;k+=4)ys.push(px[k]*.2126+px[k+1]*.7152+px[k+2]*.0722);}
   ys.sort((a2,b2)=>a2-b2);const bodyY=ys.slice(0,Math.max(1,Math.floor(ys.length*.5))).reduce((a2,b2)=>a2+b2,0)/Math.max(1,Math.floor(ys.length*.5));if(profile.eyeDark>22)tailProfile={...profile,eyeDark:Math.min(profile.eyeDark*.80,Number.isFinite(bodyY)?Math.max(12,(bodyY-5)/1.04):1e9)};}catch(e){}
  // a thin pencil line is a shade deeper than the brow powder (it is what makes the tail read in dim photos)
  const tailSet={...s,color:mixHex(s.color||'#4a3a33','#141010',.22*tailK)};
  browPigmentPatch(c,W,H,face,bb,m=>{m.save();const g2=m.createLinearGradient(tail.x,tail.y,endC.x,endC.y);g2.addColorStop(0,'rgba(255,255,255,.85)');g2.addColorStop(.55,'rgba(255,255,255,.70)');g2.addColorStop(1,'rgba(255,255,255,0)');m.fillStyle=g2;m.beginPath();pathSmoothClosed(m,[...top,...bot.reverse()]);m.fill();m.restore();},
   tailSet,tailProfile,Math.min(.95,tailK*(.70+.40*s.intensity/100)*Math.max(1,fitK)),w*(.002+.012*softness),true,0,'hard');}/* V5.77 a clearly visible pencil tail at the top of the slider */
 // V4.39 real hairs: hairs may cross the outline a little (as real brows do), each hair is at least ~0.7
 // screen pixels wide so it reads as a hair instead of a smudge, and hair darkness varies hair to hair.
 const count=Math.round(clamp(density*Math.max(w*1.9,300)*(1+.55*replaceK)*1.18,60,1000)),/* V4.96 hairs per brow length, the same on small and large brows */seed=side==='left'?3:7,minHair=lashHairFloor(W,.85);
 // hairs are a shade deeper than the powder (as brow pencil strokes / real hairs are) so each one reads
 const hairColor='#'+colorRGB(s.color||'#694b3d').map(v=>Math.round(clamp(v*.64,0,255)).toString(16).padStart(2,'0')).join('');
 const loose=ps.map((p,i)=>{const q=ps[9-i],m2=pair(p,q);return {x:m2.x+(p.x-m2.x)*1.32,y:m2.y+(p.y-m2.y)*1.32};});
 // V4.97 the client's own hairs, lifted off the photo and laid into this shape, take the chosen colour
 let realK=clamp(Number(s.realHair??80)/100,0,1);const hairProfile=profile.eyeDark>22?{...profile,eyeDark:profile.eyeDark*.58}:profile;let realCover=0;
 if(realK>0){const map=nativeBrowHairMap(face,side,W,H);if(map&&map.quality>.05){const realK0=realK;realK*=map.quality;const wp=realHairLayer(map,ps,W,H,w),wp2=null;
  if(wp){realCover=realK*(1-.15*map.sparse);browPigmentPatch(c,W,H,face,wp.box,m=>{m.save();m.drawImage(wp.canvas,wp.box.x0,wp.box.y0);if(wp2){m.globalAlpha=.6*map.sparse;m.drawImage(wp2.canvas,wp2.box.x0,wp2.box.y0);}m.globalAlpha=1;
   // soft edges: faded outside the (widened) shape, and the head lighter than the body, as a real brow is
   m.globalCompositeOperation='destination-in';const ek=newCanvas(wp.box.x1-wp.box.x0,wp.box.y1-wp.box.y0),ec=ek.getContext('2d');ec.translate(-wp.box.x0,-wp.box.y0);ec.fillStyle='#fff';ec.beginPath();pathSmoothClosed(ec,loose);ec.fill();ec.globalCompositeOperation='destination-in';const hg=ec.createLinearGradient(tail.x,tail.y,head.x,head.y);hg.addColorStop(0,'rgba(255,255,255,.30)');hg.addColorStop(.20,'rgba(255,255,255,1)');hg.addColorStop(.66,'rgba(255,255,255,1)');hg.addColorStop(.86,'rgba(255,255,255,.45)');hg.addColorStop(1,'rgba(255,255,255,.22)');ec.fillStyle=hg;ec.fillRect(wp.box.x0,wp.box.y0,wp.box.x1-wp.box.x0,wp.box.y1-wp.box.y0);
   m.drawImage(blurredCanvas(ek,Math.max(.8,w*.035)),wp.box.x0,wp.box.y0);m.restore();},
   {...s,color:hairColor,sheer:Math.min(Number(s.sheer??40),25)},hairProfile,Math.min(1,s.intensity/100*1.7*Math.sqrt(realK)*clamp(fitK,1,1.25)),0,false,Math.min(photoMatchBlur(face,W,.3),lashMinWidth(W,.35)));}if(window.__browDbg)window.__browDbg.push([side,map.clarity,map.quality,realK0]);}}
 browPigmentPatch(c,W,H,face,boundsPx(loose,W,H,w*.06)||bb,m=>{
  m.save();m.beginPath();pathSmoothClosed(m,loose);m.clip();m.lineCap='round';m.lineJoin='round';m.strokeStyle='#fff';
  for(let i=0;i<count;i++){
   // V4.40 real brow hair: random root positions (no comb rhythm), hairs lie mostly OUTWARD along the brow
   // with only a small up (from the bottom) / down (from the top) slant, the head stands up; each hair is a
   // tapered strand (full at the root, a fine point at the tip) with its own length, angle and darkness.
   const rand=browNoise(i,seed),n1=browNoise(i,seed+1),n2=browNoise(i,seed+2),n3=browNoise(i,seed+6),u=clamp(.015+.97*browNoise(i,seed+11),.015,.985),rim=browRimSample(ps,u);
   // V4.95 brows grow in a herringbone: lower hairs rise up-and-out, upper hairs lie down-and-out and meet them along
   // the spine of the brow, the head (inner fifth) stands up – hairs, not a coloured shape
   const headK=clamp((u-.80)/.17,0,1),fromTop=u<.80&&browNoise(i,seed+5)<.36,direction=(.07+.10*(1-u))*(.55+.9*rand)*(1-.80*headK),tipRim=browRimSample(ps,u-direction);
   const rootV=fromTop?.96-.26*n1:.02+.50*n1,tipV=fromTop?Math.max(.30,rootV-.12-.18*n2):Math.min(1.06,rootV+(.18+.28*n2)+headK*(.45+.25*n2));
   const root=pair(rim.lo,rim.hi,rootV),tip=pair(tipRim.lo,tipRim.hi,tipV),bend=pair(root,tip,.5),cross={x:(tipRim.hi.x-rim.hi.x)*(.06+.10*n3),y:(tipRim.hi.y-rim.hi.y)*(.06+.10*n3)},control={x:bend.x+cross.x,y:bend.y+cross.y};
   const curve=t=>({x:(1-t)*(1-t)*root.x+2*(1-t)*t*control.x+t*t*tip.x,y:(1-t)*(1-t)*root.y+2*(1-t)*t*control.y+t*t*tip.y});
   const opacity=(.50+.50*Math.sin(Math.PI*clamp(rootV,0,1)))*(.45+.55*clamp(u/.22,0,1))*(.34+.66*Math.pow(browNoise(i,seed+3),1.4))*(1-.55*headK)*(1-.6*realCover*(1-clamp((u-.62)/.2,0,1)))*(.55+.45*Math.max(Math.sin(Math.PI*clamp(u*1.04,0,1)),tailK*clamp(1-u/.4,0,1)));
   const w0=Math.max(minHair*(.75+.4*browNoise(i,seed+4)),w*(.0022+.0024*sharpness)*(.7+.6*browNoise(i,seed+4)))*(preset==='feather'?1.05:1);
   const L=[],R2=[];for(let k2=0;k2<=10;k2++){const t=k2/10,p=curve(t),q=curve(Math.min(1,t+.05)),r0=curve(Math.max(0,t-.05)),dx=q.x-r0.x,dy=q.y-r0.y,len=Math.hypot(dx,dy)||1,half=w0*.5*(1-.90*Math.pow(t,.9));L.push({x:p.x-dy/len*half,y:p.y+dx/len*half});R2.push({x:p.x+dy/len*half,y:p.y-dx/len*half});}
   m.globalAlpha=opacity;m.fillStyle='#fff';m.beginPath();m.moveTo(L[0].x,L[0].y);for(const q of L)m.lineTo(q.x,q.y);for(let k2=R2.length-1;k2>=0;k2--)m.lineTo(R2[k2].x,R2[k2].y);m.closePath();m.fill();
  }m.restore();
 },{...s,color:hairColor,sheer:Math.min(Number(s.sheer??40),30)},hairProfile,Math.min(1,s.intensity/100*clamp(fitK*1.2,.95,1.3)*(.95+.55*sharpness)*hairK*1.1),0,false,
  // V4.65: hairs are never blurred more than ~half a screen pixel – on soft photos they used to melt into a smudge
  Math.min(photoMatchBlur(face,W,.15+.55*(1-sharpness)),lashMinWidth(W,.12+.40*(1-sharpness)))*(.25+1.6*softness)/1.29+Math.max(0,softness-.65)/.35*w*.006);/* V5.77 above its default "Độ tán" visibly softens the hairs */
 // V4.66 brow clarity: like a lash line, the brow reads by its edges – the hairs (drawn and photographed) are
 // sharpened inside the brow only; the "Độ sắc nét" slider drives it.
 browClarity(c,W,H,face,loose,w,s.intensity/100*(.25+1.15*sharpness)*(1-.6*replaceK)*clamp(profile.nativeContrast/.32,.35,1)*(profile.eyeDark>40?.6:1));
 // V4.30 clean-up: a little light right under the brow (concealer along the lower edge) is what makes a
 // filled brow look crisp and finished instead of only darker.
 {const mid=pair(ps[2],ps[7]),upv={x:ps[2].x-ps[7].x,y:ps[2].y-ps[7].y},ul=Math.hypot(upv.x,upv.y)||1,ux=upv.x/ul,uy=upv.y/ul,under=ps.slice(5).map(p=>({x:p.x-ux*w*.07,y:p.y-uy*w*.07}));
  const ub=boundsPx(under,W,H,w*.10);if(ub)maskPatch(c,W,H,ub,m=>{m.save();clipOval(m,face,W,H);m.strokeStyle='#fff';m.lineCap='round';m.lineJoin='round';for(let i=0;i<under.length-1;i++){m.globalAlpha=.55+.45*Math.sin(Math.PI*(i+.5)/(under.length-1));m.lineWidth=w*.075;m.beginPath();m.moveTo(under[i].x,under[i].y);m.lineTo(under[i+1].x,under[i+1].y);m.stroke();}m.restore();v4ProtectEyeFeatures(m,face,side,W,H);},
   {face,protectFace:true,protectOcclusion:true,mode:'illuminate',color:'#fff4ea',strength:s.intensity/100*.20*(1-.75*replaceK),photoBlur:Math.max(photoMatchBlur(face,W,1),w*.03)});}
}}
// END V4.5 ADAPTIVE BROW RENDERER

// Lip colour follows the vermilion ring, with the entire mouth aperture cut out.
// The local frame is reconstructed from the corners so all material details
// rotate and scale with the photograph rather than with screen coordinates.
function v4LipGeometry(face,W,H){
 const {outer,inner}=lipContours(face,W,H),left=pxy(face.landmarks[61],W,H),right=pxy(face.landmarks[291],W,H),width=length(left,right);
 if(!Number.isFinite(width)||width<1)return null;
 const tx=(right.x-left.x)/width,ty=(right.y-left.y)/width,F=faceFrame(face,W,H),o=pair(left,right);
 let nx=-ty,ny=tx;if(nx*F.ux+ny*F.uy<0){nx=-nx;ny=-ny;}
 const at=(u,v)=>({x:o.x+tx*u+nx*v,y:o.y+ty*u+ny*v});
 const project=p=>({u:(p.x-o.x)*tx+(p.y-o.y)*ty,v:(p.x-o.x)*nx+(p.y-o.y)*ny});
 const top=pxy(face.landmarks[0],W,H),upper=pxy(face.landmarks[13],W,H),lower=pxy(face.landmarks[14],W,H),bottom=pxy(face.landmarks[17],W,H);
 const topThickness=Math.max(width*.025,Math.abs(project(top).v-project(upper).v)),bottomThickness=Math.max(width*.030,Math.abs(project(bottom).v-project(lower).v));
 const bb=boundsPx(outer,W,H,width*.02);if(!bb||bb.x1<=bb.x0||bb.y1<=bb.y0)return null;
 return {outer,inner,left,right,width,tx,ty,nx,ny,o,at,project,top,upper,lower,bottom,topThickness,bottomThickness,bb};
}
function v4ClipLip(m,G,paint){
 m.save();m.beginPath();pathPoly(m,G.outer);pathPoly(m,G.inner);m.clip('evenodd');paint(m);m.restore();
}
function v4LipGlow(m,G,center,rx,ry,alpha){
 if(!(rx>0&&ry>0&&alpha>0))return;
 m.save();m.translate(center.x,center.y);m.transform(G.tx,G.ty,G.nx,G.ny,0,0);m.scale(1,ry/rx);
 const gr=m.createRadialGradient(0,0,0,0,0,rx);gr.addColorStop(0,`rgba(255,255,255,${alpha})`);gr.addColorStop(.48,`rgba(255,255,255,${alpha*.72})`);gr.addColorStop(1,'rgba(255,255,255,0)');
 m.fillStyle=gr;m.beginPath();m.arc(0,0,rx,0,Math.PI*2);m.fill();m.restore();
}
function v4LipLightAnchor(c,G,W,H,center){
 // Use the brighter side of the photographed lip, avoiding a fixed synthetic
 // shine location. The final vermilion clip still excludes teeth and the mouth.
 let best=center,bestLum=-1;
 for(const fraction of [-.13,0,.13]){
  const p={x:center.x+G.tx*G.width*fraction,y:center.y+G.ty*G.width*fraction};
  const x=clamp(Math.round(p.x),0,W-1),y=clamp(Math.round(p.y),0,H-1),rgb=c.getImageData(x,y,1,1).data,lum=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
  if(lum>bestLum){bestLum=lum;best=p;}
 }
 return {point:best,light:clamp(bestLum/255,.15,1)};
}
function lipCoatSections(G,count=97){
 const outer=G.outer.map(G.project),inner=G.inner.map(G.project),rows=[];
 const intersections=(poly,u)=>{const v=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];if((a.u<=u&&b.u>u)||(b.u<=u&&a.u>u))v.push(a.v+(b.v-a.v)*(u-a.u)/(b.u-a.u));}return v.sort((a,b)=>a-b);};
 for(let i=0;i<count;i++){const u=(-.495+i/(count-1)*.99)*G.width,o=intersections(outer,u),n=intersections(inner,u);rows.push({u,lo:o[0]??0,hi:o.at(-1)??0,innerLo:n[0]??0,innerHi:n.at(-1)??0});}
 return rows;
}
function lipCoatNoise(i){const n=Math.sin(i*12.9898+17.347)*43758.5453;return n-Math.floor(n);}
function renderLipClearcoat(c,W,H,face,s,G,finish,layout,lighting){
 const glossRaw=clamp(Number(s.gloss??28)/100,0,1),amount=finish==='gloss'?.30+.70*glossRaw:finish==='satin'?.25+.75*glossRaw:glossRaw,strength=finish==='gloss'?(layout==='glass'?1.1:1):finish==='satin'?.42:0;
 if(amount===0||strength===0)return;
 const coat=clamp(Number(s.glossCoat??65)/100,0,1),rough=clamp(Number(s.glossRoughness??30)/100,0,1);if(coat===0)return;
 const bb=G.bb,x=bb.x0,y=bb.y0,w=bb.x1-x,h=bb.y1-y;if(w<1||h<1)return;
 const ring=newCanvas(w,h),m=ring.getContext('2d',{willReadFrequently:true});m.save();m.translate(-x,-y);v4ClipLip(m,G,()=>{m.fillStyle='#fff';m.fillRect(x,y,w,h);});m.restore();
 if(state.skinSeg?.protection){m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.protection,0,0,state.skinSeg.protection.width,state.skinSeg.protection.height,-x,-y,W,H);}
 const mask=m.getImageData(0,0,w,h).data,raw=c.getImageData(x,y,w,h),d=raw.data,sections=lipCoatSections(G);
 const lowerLight=lighting?.lower||v4LipLightAnchor(c,G,W,H,pair(G.lower,G.bottom,.48)),upperLight=lighting?.upper||v4LipLightAnchor(c,G,W,H,pair(G.upper,G.top,.55));
 const centers={lower:clamp(G.project(lowerLight.point).u/G.width,-.15,.15),upper:clamp(G.project(upperLight.point).u/G.width,-.12,.12)};
 const q=amount*strength*clamp(Number(s.intensity||0)/100,0,1),lowerSpan=.24+rough*.11,band=.052+rough*.12;
 // V4.23: hair-fine glints only exist on a sharp photo; on a soft one they read as scratches.
 const sharpK=clamp(1.3/(1+photoSoftness(face,W)),.12,1);
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){
  const k=(yy*w+xx)*4,a=mask[k+3]/255;if(a<.01)continue;
  const point=G.project({x:x+xx+.5,y:y+yy+.5}),u=point.u/G.width,t=clamp((u+.495)/.99,0,1)*(sections.length-1),i=Math.floor(t),j=Math.min(i+1,sections.length-1),f=t-i,A=sections[i],B=sections[j];
  const lo=A.lo+(B.lo-A.lo)*f,hi=A.hi+(B.hi-A.hi)*f,innerLo=A.innerLo+(B.innerLo-A.innerLo)*f,innerHi=A.innerHi+(B.innerHi-A.innerHi)*f;
  const lower=point.v<=(innerLo+innerHi)*.5,thickness=lower?innerLo-lo:hi-innerHi;if(thickness<G.width*.006)continue;
  const v=lower?(innerLo-point.v)/thickness:(point.v-innerHi)/thickness;if(v<=0||v>=1)continue;
  const edge=Math.pow(Math.sin(Math.PI*v),.68),center=lower?centers.lower:centers.upper;
  const cellX=(u+.5)*31,cell=Math.floor(cellX),noise=lipCoatNoise(cell),offset=.16+.64*lipCoatNoise(cell+71),fiberWidth=.075+.18*lipCoatNoise(cell+157);
  const roll=(lower?.39+.055*Math.sin((u-center)*13):.62+.04*Math.sin((u-center)*15))+(noise-.5)*.105;
  const along=Math.exp(-Math.pow((u-center)/(lower?lowerSpan:lowerSpan*.61),4));
  const broad=Math.exp(-Math.pow((v-roll)/(.22+rough*.12),2))*along;
  const streak=Math.exp(-Math.pow((v-roll)/band,2))*along;
  const rib=Math.exp(-Math.pow((cellX-cell-offset)/fiberWidth,2))*(noise>.29?.40+.60*noise:.025);
  const second=Math.exp(-Math.pow((cellX-cell-.76)/(.055+.09*noise),2))*(noise>.62?1:0);
  const sourceY=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722,gate=clamp((sourceY+20)/150,.48,1.35);
  // Short broken reflections follow the curved lip band. They are not a
  // continuous white bar; the mouth opening is removed by the vermilion mask.
  let reflection=(broad*(4+9*coat)+streak*(29+110*coat)*(1-rough*.42)*(0.17+(rib*sharpK+.36*(1-sharpK))*.93)+second*sharpK*streak*42*coat)*(lower?1:.47);
  if(!lower){const cupid=Math.exp(-Math.pow((u-center-.055)/.034,2))*Math.exp(-Math.pow((v-.72)/(.09+rough*.08),2));reflection+=cupid*18*coat;}
  reflection*=q*edge*a*gate;
  const alpha=Math.min(.94,1-Math.exp(-reflection/38));
  // Specular light converges towards the reflected light colour. Limiting all
  // channels by red-channel headroom would leave every glint pink and dull.
  d[k]+= (Math.max(d[k],254)-d[k])*alpha;
  d[k+1]+=(Math.max(d[k+1],250)-d[k+1])*alpha;
  d[k+2]+=(Math.max(d[k+2],247)-d[k+2])*alpha;
 }
 c.putImageData(raw,x,y);
}

// V5.37 CÂN MÔI: an uneven mouth is evened as a makeup artist redraws it. The AI mirrors the two halves of the lips
// about the lip's own centre (corner height, how far each corner reaches, the border on each side); each side's border
// can also be pulled fuller (+) or slimmer (−) by hand. The photo is reshaped locally – the real lip texture moves – and
// the lipstick, liner and shine follow the new shape (renderMakeupLayers hands the evened landmarks to every later layer).
const LIP_PAIRS=[[61,291],[146,375],[91,321],[181,405],[84,314],[409,185],[270,40],[269,39],[267,37],[78,308],[95,324],[88,318],[178,402],[87,317],[415,191],[310,80],[311,81],[312,82]];
const LIP_UPPER_OUT=new Set([409,270,269,267,0,37,39,40,185]),LIP_LOWER_OUT=new Set([146,91,181,84,17,314,405,321,375]);
function lipHalves(face,W,H){
 const lm=face.landmarks,ids=[...new Set([...LIP_OUT,...LIP_IN])];if(!lm||!ids.every(i=>hasNum(lm[i])))return null;
 const F=faceFrame(face,W,H),q=new Map(ids.map(i=>[i,toF(F,pxy(lm[i],W,H))])),tm=[0,17,13,14].reduce((a,i)=>a+q.get(i).t,0)/4;
 const raw=face.raw||lm,yaw=hasNum(raw[1])?Math.abs(toF(F,pxy(raw[1],W,H)).t)/Math.max(1,F.eyeDist):0;
 const halfW=Math.max(1,Math.abs(q.get(291).t-q.get(61).t)/2),up=Math.max(1,q.get(0).s-q.get(13).s),lo=Math.max(1,q.get(14).s-q.get(17).s);
 const L={F,q,ids,tm,yaw,halfW,up,lo};try{lipEdgeRefine(face,W,H,L);}catch(e){console.warn('lip edge',e);}return L;
}
// the face mesh keeps the two halves of the lips close to a mirror image, so an uneven mouth reads as even: each border
// point is moved onto the photographed lip line – where the lip colour turns into skin along the line through it
// (lipstick or a bare lip both read redder than the skin) – within a third of the lip's thickness, and only where that
// line is clear
const lipEdgeCache=new WeakMap();
function lipEdgeRefine(face,W,H,L){
 const img=state.img;if(!img)return;const {F,q,tm,halfW,up,lo}=L,lm=face.landmarks;
 const key=[W,H,...LIP_OUT.map(i=>lm[i].x.toFixed(5)+','+lm[i].y.toFixed(5))].join('|'),hit=lipEdgeCache.get(face);
 if(hit&&hit.key===key&&hit.img===img){for(const [i,sv] of hit.s)q.get(i).s=sv;return;}
 const P=LIP_OUT.map(i=>pxy(lm[i],W,H)),pad=halfW*.7;let bx=Math.min(...P.map(p=>p.x))-pad,by=Math.min(...P.map(p=>p.y))-pad,bw=Math.max(...P.map(p=>p.x))+pad-bx,bh=Math.max(...P.map(p=>p.y))+pad-by;
 const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,sc=clamp(170/(2*halfW),.4,6),cw=Math.max(8,Math.round(bw*sc)),ch=Math.max(8,Math.round(bh*sc));
 const cv=newCanvas(cw,ch),cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(img,bx*iw/W,by*ih/H,bw*iw/W,bh*ih/H,0,0,cw,ch);const d=cx.getImageData(0,0,cw,ch).data;
 const red=(x,y)=>{x=clamp(x,0,cw-1.001);y=clamp(y,0,ch-1.001);const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,v=k=>d[k]-d[k+1]*.85-d[k+2]*.15,a=(iy*cw+ix)*4;return (v(a)*(1-fx)+v(a+4)*fx)*(1-fy)+(v(a+cw*4)*(1-fx)+v(a+cw*4+4)*fx)*fy;};
 const at=(sv,tv)=>{const p=fromF(F,sv,tv);return red((p.x-bx)*sc,(p.y-by)*sc);},out=[];
 for(const i of LIP_OUT){const upper=LIP_UPPER_OUT.has(i);if(!upper&&!LIP_LOWER_OUT.has(i))continue;const p=q.get(i),rel=(p.t-tm)/halfW,th=(upper?up:lo)*Math.sqrt(clamp(1-rel*rel*.85,.12,1)),dir=upper?1:-1,N=28,vals=[];
  for(let k=0;k<=N;k++)vals.push(at(p.s+dir*th*(-.55+1.15*k/N),p.t));
  const rin=(vals[0]+vals[1]+vals[2]+vals[3])/4,rout=(vals[N]+vals[N-1]+vals[N-2]+vals[N-3])/4;if(!(rin-rout>9))continue;
  const mid=(rin+rout)/2;let edge=null;for(let k=2;k<N-2;k++)if(vals[k]>=mid&&vals[k+1]<mid){edge=k+(vals[k]-mid)/Math.max(1e-6,vals[k]-vals[k+1]);break;}
  if(edge===null)continue;const shift=clamp(dir*th*(-.55+1.15*edge/N),-th*.33,th*.33);p.s+=shift;out.push([i,p.s]);}
 lipEdgeCache.set(face,{key,img,s:out});
}
// how uneven the two halves are (0 = mirror image): corner reach and the height of each border point, in lip units
function lipAsymmetry(face,W,H){
 const L=lipHalves(face,W,H);if(!L)return null;const {q,tm,halfW,up,lo}=L;let reach=0,height=0,n=0;
 for(const [a,b] of LIP_PAIRS.slice(0,9)){const A=q.get(a),B=q.get(b),th=LIP_UPPER_OUT.has(a)?up:(a===61?(up+lo)/2:lo);height+=Math.abs(A.s-B.s)/th;n++;if(a===61)reach=Math.abs(Math.abs(A.t-tm)-Math.abs(B.t-tm))/halfW;}
 return {reach,height:height/n,score:Math.max(reach*2.2,height/n),yaw:L.yaw};
}
function lipBalanceShape(face,W,H){
 const s=face.settings?.lip;if(!s)return null;
 const bal=clamp(Number(s.balance)||0,0,100)/100,sl=clamp(Number(s.sideL)||0,-50,50)/50,sr=clamp(Number(s.sideR)||0,-50,50)/50;if(!(bal>0)&&!sl&&!sr)return null;
 const L=lipHalves(face,W,H);if(!L)return null;const {F,q,ids,tm,yaw,halfW,up,lo}=L,lm=face.landmarks;
 // a turned head shortens the far half of the mouth by itself: the reach is evened only on a near-frontal face,
 // the heights a little further round
 const wH=bal*clamp(1-yaw/.07,0,1),wV=bal*clamp(1-yaw/.22,0,1),out=new Map(ids.map(i=>[i,{...q.get(i)}]));
 if(bal>0)for(const [a0,b0] of LIP_PAIRS){let a=a0,b=b0;if(q.get(a).t>q.get(b).t)[a,b]=[b,a];const A=q.get(a),B=q.get(b),d=((tm-A.t)+(B.t-tm))/2,sm=(A.s+B.s)/2;
  out.get(a).t+=(tm-d-A.t)*wH;out.get(b).t+=(tm+d-B.t)*wH;out.get(a).s+=(sm-A.s)*wV;out.get(b).s+=(sm-B.s)*wV;}
 // the hand sliders (left / right as seen on the photo): the border of that half moves out (+) or in (−), most at the
 // middle of the half, tapering to the centre of the lips and to the corner; the corner reaches a little further
 if(sl||sr)for(const i of ids){const rel=(q.get(i).t-tm)/halfW,wl=clamp(.5-rel*.9,0,1),k=sl*wl+sr*(1-wl);if(!k)continue;const p=out.get(i),taper=Math.sqrt(clamp(1-rel*rel*.8,0,1));
  if(LIP_UPPER_OUT.has(i))p.s+=k*up*.40*taper;else if(LIP_LOWER_OUT.has(i))p.s-=k*lo*.36*taper;else if(i===61||i===291)p.t+=k*Math.sign(rel)*halfW*.05;}
 const landmarks=lm.slice(),ctrl=[];let most=0;
 for(const i of ids){const o=out.get(i),to=fromF(F,o.s,o.t),from=fromF(F,q.get(i).s,q.get(i).t)/* the photographed lip line */,dx=to.x-from.x,dy=to.y-from.y;most=Math.max(most,Math.hypot(dx,dy));landmarks[i]={...lm[i],x:to.x/W,y:to.y/H};ctrl.push({x:to.x,y:to.y,dx,dy,outer:LIP_OUT.includes(i)});}
 if(most<.2)return null;
 return {landmarks,ctrl,width:halfW*2};
}
function warpLipShape(c,W,H,face,B){
 const ctrl=B.ctrl,n=ctrl.length;if(!n)return;
 const cx=ctrl.reduce((a,p)=>a+p.x,0)/n,cy=ctrl.reduce((a,p)=>a+p.y,0)/n,wd=Math.max(4,B.width),pts=ctrl.slice();
 // still points around the mouth: the reshaping fades out before the nose, cheeks and chin
 for(const p of ctrl){if(!p.outer)continue;const dx=p.x-cx,dy=p.y-cy,L=Math.hypot(dx,dy)||1;for(const m of [.20,.42])pts.push({x:p.x+dx/L*wd*m,y:p.y+dy/L*wd*m,dx:0,dy:0});}
 let x0=W,y0=H,x1=0,y1=0;for(const p of pts){x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y);}
 x0=clamp(Math.floor(x0),0,W);y0=clamp(Math.floor(y0),0,H);x1=clamp(Math.ceil(x1),0,W);y1=clamp(Math.ceil(y1),0,H);const w=x1-x0,h=y1-y0;if(w<6||h<6||w*h>9e6)return;
 const g=Math.max(1,Math.round(wd/90)),gw=Math.ceil(w/g)+2,gh=Math.ceil(h/g)+2,DX=new Float32Array(gw*gh),DY=new Float32Array(gw*gh),inv=1/Math.pow(wd*.085,2);
 for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const px=x0+i*g,py=y0+j*g;let sw=0,sx=0,sy=0;for(const p of pts){const e=Math.exp(-((px-p.x)**2+(py-p.y)**2)*inv);sw+=e;sx+=e*p.dx;sy+=e*p.dy;}const k=j*gw+i;if(sw>1e-12){DX[k]=sx/sw;DY[k]=sy/sw;}}
 const src=c.getImageData(x0,y0,w,h),out=c.createImageData(w,h),sd=src.data,od=out.data;od.set(sd);
 for(let y=0;y<h;y++){const gy=y/g,j=Math.min(gh-2,Math.floor(gy)),fy=gy-j;for(let x=0;x<w;x++){const gx=x/g,i=Math.min(gw-2,Math.floor(gx)),fx=gx-i,k=j*gw+i;
  const dx=(DX[k]*(1-fx)+DX[k+1]*fx)*(1-fy)+(DX[k+gw]*(1-fx)+DX[k+gw+1]*fx)*fy,dy=(DY[k]*(1-fx)+DY[k+1]*fx)*(1-fy)+(DY[k+gw]*(1-fx)+DY[k+gw+1]*fx)*fy;if(Math.abs(dx)+Math.abs(dy)<.02)continue;
  const sx=clamp(x-dx,0,w-1.001),sy=clamp(y-dy,0,h-1.001),ix=Math.floor(sx),iy=Math.floor(sy),ax=sx-ix,ay=sy-iy,a=(iy*w+ix)*4,b=a+4,cc=a+w*4,dd=cc+4,o=(y*w+x)*4;
  for(let ch=0;ch<3;ch++)od[o+ch]=(sd[a+ch]*(1-ax)+sd[b+ch]*ax)*(1-ay)+(sd[cc+ch]*(1-ax)+sd[dd+ch]*ax)*ay;}}
 c.putImageData(out,x0,y0);
}

// V5.45 a lipstick under the photo's light: the light's colour cast (read from the skin against a neutral-light skin) is
// given to the lipstick colour, half way – a rose under a warm bulb reads coral-rose, not a cold lilac beside the skin
function lipCast(face,color){
 try{const sk=proFaceAnalysis(face)?.A?.skin;if(!sk||sk.length!==3)return color;const ref=[208,162,140],yS=lumRGB(sk),yR=lumRGB(ref);if(!(yS>20))return color;
  const f=sk.map((v,i)=>1+(clamp((v/yS)/(ref[i]/yR),.80,1.24)-1)*.85)/* V5.47 most of the light's cast: a pink in warm light is a warm rose, never lilac */,c=colorRGB(color),y0=lumRGB(c),m=c.map((v,i)=>v*f[i]),y1=lumRGB(m)||1;
  return '#'+m.map(v=>Math.round(clamp(v*y0/y1,0,255)).toString(16).padStart(2,'0')).join('');}catch(e){return color;}
}
// V5.57 LÀM SẠCH VIỀN MÔI: dry flakes and broken skin along the lip line read as scratches once the skin around is
// made even – as an artist smooths the lip line with a little concealer, the narrow band on the border loses its fine
// grit (the lip shape, its colour edge and its light stay)
function cleanLipBorder(c,W,H,face,k){
 const G=v4LipGeometry(face,W,H);if(!G||!(k>0))return;const lw=G.width,bb=boundsPx(G.outer,W,H,lw*.08);if(!bb)return;const x=bb.x0,y=bb.y0,w=bb.x1-x,h=bb.y1-y;if(w<6||h<6)return;
 const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.translate(-x,-y);m.lineJoin='round';m.strokeStyle='#fff';m.lineWidth=Math.max(2,lw*.055);m.beginPath();pathPoly(m,G.outer);m.closePath();m.stroke();
 if(state.skinSeg?.protection){m.setTransform(1,0,0,1,0,0);m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.protection,-x,-y,W,H);}
 const M=cosmeticBlurTile(mk,0,0,w,h,Math.max(.8,lw*.012),true),B=cosmeticBlurTile(c.canvas,x,y,w,h,Math.max(.9,lw*.010)),raw=c.getImageData(x,y,w,h),d=raw.data;
 for(let i=0;i<d.length;i+=4){const a=M[i+3]/255*k;if(a<.01)continue;for(let o=0;o<3;o++)d[i+o]+=(B[i+o]-d[i+o])*a;}
 c.putImageData(raw,x,y);
}
// V5.79 A LIPSTICK FILLS THE LIP LINES. Over the whole lip (teeth and mouth opening left out) the fine vertical lines and
// the bright flecks in them move toward the lip's own local tone – a blur measured inside the lip only, so no skin is
// pulled in at the border. The lip's shape, its light and shade and its shine stay. "Giữ chi tiết thật": 100 keeps
// every line, lower fills them (95 ≈ half, 85 ≈ ¾, 65 or less ≈ almost all).
function fillLipLines(c,W,H,face,s){
 const tex=clamp(Number(s.texture??85)/100,0,1),k=(tex>=1?0:clamp(.30+Math.pow(1-tex,.55)*1.1,0,.9))*(s.finish==='clear'?.6:1)*clamp(Number(s.intensity)/40,.3,1);if(!(k>0))return;
 const G=v4LipGeometry(face,W,H);if(!G)return;const bb=boundsPx(G.outer,W,H,2);if(!bb)return;const x=bb.x0,y=bb.y0,w=bb.x1-x,h=bb.y1-y;if(w<6||h<4||w*h>4e6)return;
 const mc=newCanvas(w,h),mx=mc.getContext('2d',{willReadFrequently:true});mx.translate(-x,-y);mx.fillStyle='#fff';mx.beginPath();pathPoly(mx,G.outer);pathPoly(mx,G.inner);mx.fill('evenodd');
 {/* the parting line between the lips (and the mouth corners) keeps its shade */const th0=(G.topThickness+G.bottomThickness)/2;mx.globalCompositeOperation='destination-out';mx.lineJoin='round';mx.lineCap='round';mx.strokeStyle='#fff';mx.lineWidth=Math.max(2,th0*.28);mx.beginPath();pathPoly(mx,G.inner);mx.closePath();mx.stroke();mx.globalCompositeOperation='source-over';}
 const md=mx.getImageData(0,0,w,h).data,raw=c.getImageData(x,y,w,h),d=raw.data,N=w*h,M=new Float32Array(N),R=new Float32Array(N),Gc=new Float32Array(N),B=new Float32Array(N);
 for(let i=0;i<N;i++){const m=md[i*4+3]/255;M[i]=m;R[i]=d[i*4]*m;Gc[i]=d[i*4+1]*m;B[i]=d[i*4+2]*m;}
 const th=(G.topThickness+G.bottomThickness)/2,rad=Math.max(1,th*.16),bm=v41AgeBoxBlur(M,w,h,rad),br=v41AgeBoxBlur(R,w,h,rad),bg=v41AgeBoxBlur(Gc,w,h,rad),bb2=v41AgeBoxBlur(B,w,h,rad),me=v41AgeBoxBlur(M,w,h,Math.max(1,rad*.6));
 for(let i=0;i<N;i++){const m=M[i];if(m<.05||bm[i]<.15)continue;const t=k*clamp((me[i]-.35)/.5,0,1);if(t<=0)continue;const q=i*4;
  for(const [o,bv] of [[0,br[i]],[1,bg[i]],[2,bb2[i]]]){const v=bv/bm[i];d[q+o]=clamp(d[q+o]+(v-d[q+o])*t,0,255);}}
 c.putImageData(raw,x,y);
}
function renderLips(c,W,H,face){
 let s=face.settings.lip;if(!s||s.enabled===false)return;
 try{cleanLipBorder(c,W,H,face,.85);}catch(e){console.warn('lip border',e);}
 if(s.shapeOnly!==true&&Number(s.intensity)>0)try{fillLipLines(c,W,H,face,s);}catch(e){console.warn('lip lines',e);}
 // V5.49 CHỈ SỬA DÁNG MÔI: the lips keep their own colour – only the shape (Cân môi / Kéo viền, done before this layer)
 // and, if asked, a fine lip line in a deeper shade of the photographed lip
 if(s.shapeOnly===true){if(s.linerOn!==true)return;const G=v4LipGeometry(face,W,H);if(!G)return;let base=[170,90,90];try{const L0=sampleLipColor(face);if(L0)base=L0.rgb;}catch(e){}
  const col='#'+base.map(v=>Math.round(clamp(v*.80,0,255)).toString(16).padStart(2,'0')).join(''),lw=clamp(Number(s.linerWidth??100)/100,.3,2),ebb=boundsPx(G.outer,W,H,G.width*.05);
  if(ebb)maskPatch(c,W,H,ebb,m=>{m.save();m.beginPath();pathPoly(m,G.outer);pathPoly(m,G.inner);m.clip('evenodd');m.beginPath();pathPoly(m,G.outer);m.closePath();m.strokeStyle='rgba(255,255,255,.75)';m.lineWidth=G.width*.022*lw;m.lineJoin='round';m.stroke();m.restore();},
   {face,protectOcclusion:true,cosmetic:{...s,sheer:20,coverage:70,texture:90,softness:30},color:col,mode:'lip',strength:.8,feather:Math.max(.2,G.width*.004),photoBlur:Math.max(photoMatchBlur(face,W,.7),G.width*.007),softEdge:false});
  return;}
 if(s.intensity<=0)return;
 // V4.88 Bóng loáng → Môi lì: the lipstick is drawn matte (the look's own lip settings are left untouched)
 {const g=face.settings.gloss;if(g&&g.enabled!==false&&g.glossyLips==='matte')s={...s,finish:'matte',gloss:0,layout:s.layout==='glass'?'full':s.layout==='tint'?'soft':s.layout};}
 let G=v4LipGeometry(face,W,H);if(!G)return;
 if(s.finish==='clear'){renderLipClearcoat(c,W,H,face,s,G,'gloss','full');return;}
 const layout=s.layout||'full',finish=layout==='velvet'?'matte':layout==='glass'?'gloss':layout==='tint'?'tint':s.finish||'satin';
 const intensity=clamp(s.intensity/100,0,1),soft=clamp((Number(s.softness??65))/100,0,1),velvet=clamp((Number(s.velvet??60))/100,0,1),innerSize=clamp((Number(s.inner??55))/100,.20,.90);
 const edgeWidth=G.width*(.003+soft*.011)*(layout==='soft'?1.9:layout==='velvet'?1.35:layout==='defined'?.44:1);
 const feather=clamp(edgeWidth,.25,G.width*.045);
 const opacity={matte:.96,satin:.86,tint:.70,gloss:.83}[finish]||.86;
 const lightLower=v4LipLightAnchor(c,G,W,H,pair(G.lower,G.bottom,.53)),lightUpper=v4LipLightAnchor(c,G,W,H,pair(G.upper,G.top,.51));
 const cosmetic=layout==='tint'?{...s,sheer:Math.max(65,Number(s.sheer??40)),coverage:Math.min(52,Number(s.coverage??65))}:layout==='velvet'?{...s,sheer:Math.max(0,Number(s.sheer??40)-12*velvet),coverage:Math.min(100,Number(s.coverage??65)+18*velvet)}:s;
 // V4.23: lipstick edge melts into the skin with the photo's own softness, and thins out at the
 // mouth corners where real lipstick is never fully applied.
 // V4.50: "Mềm viền" now really moves the lip edge from crisp (0) to buffed (100); the default (65) looks as before.
 const lipBlur=Math.max(photoMatchBlur(face,W,.45+.90*soft),G.width*(layout==='defined'?.0065:.010)*(.25+1.90*soft)),half=G.width*.5;
 const edgeFade=(px,py)=>{const u=Math.abs((px-G.o.x)*G.tx+(py-G.o.y)*G.ty)/half,k=clamp((1.0-u)/.16,0,1);return .25+.75*k*k*(3-2*k);};
 // V4.25 "Viền môi": Ẩn viền = colour is buffed out past the lip line; Hiện viền = a lip-liner
 // contour is drawn on top of any layout.
 // V5.37 XÍ MUỘI + KẺ VIỀN (as a makeup artist evens a lip): the colour stays pressed into the inner lips, the rest of the
 // lip carries a light veil of it right to a clean lip line, and the line is traced lightly in the lipstick's own shade –
 // the eye goes to the centre and the border just closes the shape
 const xmLine=layout==='ximuoi'&&s.linerOn===true;
 const edgeMode=s.edge||(layout==='ximuoi'&&!xmLine?'hide':'auto'),blurLayout=layout==='blur'||edgeMode==='hide'||(layout==='ximuoi'&&edgeMode!=='show'&&!xmLine);
 let lipLight=clamp(Number(s.lipLight)||0,-50,50)/100*.8;
 try{const L0=sampleLipColor(face),sk=proFaceAnalysis(face)?.A?.skin;if(L0&&sk?.length===3){const sY=lumRGB(sk),auto=clamp((sY*.62-L0.Y)/(sY*.62)*.9,0,.22);if(lipLight>=0&&!(s.lipBase&&s.lipBase!=='off'&&s.lipBase!=='auto'))lipLight=Math.max(lipLight,auto)+(lipLight>0?auto*.5:0);}}catch(e){}
 const options=(color,strength=1,mode='lip',edge=feather)=>({face,protectOcclusion:true,cosmetic,color,mode,strength:intensity*strength,feather:edge,photoBlur:blurLayout?Math.max(lipBlur*(layout==='ximuoi'?1.1:1.6),G.width*(layout==='ximuoi'?.014:.030)):lipBlur,softEdge:!blurLayout,edgeFade,lipLight,onBase:!!lipBase});
 // V5.13 LIPS THAT ALREADY WEAR LIPSTICK: a look's lipstick is a film of ~50-80%, so half of a red lipstick on the
 // photo showed through any nude / pink / berry look. When the photographed lip is clearly made up AND the chosen
 // colour is clearly different, the old colour is first taken back toward a bare lip of this skin (inside the lips,
 // keeping their light and texture), then the new lipstick goes on. The AI makeup keeps a worn lipstick on purpose –
 // its colour is close to the worn one, so nothing is taken off there.
 let lipNeutral=null,lipBase=null,lipWear=0;
 try{const L0=sampleLipColor(face),skin=proFaceAnalysis(face)?.A?.skin;
  if(L0&&skin?.length===3){const skinRed=skin[0]-skin[1],skinY=lumRGB(skin),lipY=L0.Y;
   // V5.16 the BARE lip of this face: at least as light as ~78% of the skin, as saturated as a bare lip (~1.3x the skin),
   // its hue between the skin's and the lip's own – a red lipstick maps to a soft rosy-nude lip, a bare lip barely moves
   const bareY=Math.max(lipY,skinY*.78),sc=skin.map(v=>v-skinY),lc=L0.rgb.map(v=>v-lipY),sm=Math.hypot(...sc)||1,lm=Math.hypot(...lc)||1,mag=sm*(bareY/Math.max(1,skinY))*1.30;
   const bc=sc.map((v,i)=>(v/sm*.55+lc[i]/lm*.45)*Math.min(mag,lm)),bare=bc.map(v=>bareY+v);
   // worn lipstick (as the AI reads it) – and how far the chosen colour is from the lip as photographed (lighter counts more)
   const wear=clamp(Math.max((L0.red-Math.max(55,skinRed*1.6))/35,(Math.abs(L0.rgb[1]-L0.rgb[2])-20)/20,(skinY*.50-lipY)/20),0,1);lipWear=wear;
   const tgt=colorRGB(s.color),tY=lumRGB(tgt),dY=(tY-lipY)*(tY>lipY?1.3:.8),dC=Math.hypot(...tgt.map((v,i)=>(v-tY)-lc[i]))*1.6,need=clamp((Math.hypot(dY,dC)-18)/36,0,1),ai=face.look?.id===ADVICE_LOOK_ID&&!face.seasonChoice&&!(s.lipBase==='lip'||s.lipBase==='skin')&&!Object.keys(face.lookEdits||{}).some(k=>/^lip\|[^|]*\|(color|lipBase)$/.test(k))/* V5.27 on the AI makeup, a colour or lip base the person picks in the Môi tab is primed too */;
   // a colour chosen by hand or by a look: the lip is taken straight to that colour as it looks in this photo's light
   // (shading and texture kept), as far as the colour differs – no guessing whether lipstick is worn, which fails in
   // warm light where the skin is red too. The AI makeup keeps a worn lipstick on purpose (only a clash is softened).
   const expo=Math.pow(clamp(lipY/128,.5,1.3),.6),dest=ai?bare:tgt.map(v=>v*expo),intF=clamp(intensity*1.3,0,1);
   const k=(ai?.90*wear*need:.85*need)*intF;
   // V5.25 LÓT MÔI: a colour chosen by hand / a look / a season is laid on a lip base (the bare-lip tone of this face, or
   // the skin tone that hides everything), as a makeup artist primes a made-up lip – the new colour shows true
   const tintable=(s.lipBase||'auto')==='auto'&&wear<.35&&tY/Math.max(1,lipY)>.48&&tY/Math.max(1,lipY)<1.45&&!['defined','velvet','ombre','ximuoi'].includes(s.layout)/* V5.65 a bare lip takes a colour as a TINT (its own light, lines, shine stay); a base only for a worn lipstick or a far lighter / darker shade */,baseMode=s.lipBase||'auto',useBase=(!ai||s.layout==='ximuoi')&&!tintable&&baseMode!=='off'&&(baseMode!=='auto'||need>.15||s.layout==='ximuoi'/* V5.88 a xí muội always starts from a concealed, pale lip */);
   if(useBase){const rosy=[217,154,142],rY=lumRGB(rosy),bY=Math.max(lipY,skinY*.90),nude=rosy.map((v,i)=>v*bY/rY*.6+skin[i]*bY/Math.max(1,skinY)*.4),tgtL=tgt.map(v=>v*clamp(skinY/165,.75,1.1)),baseCol=baseMode==='skin'?skin.map(v=>v*.97):baseMode==='lip'?nude:s.layout==='ximuoi'?nude.map((v,i)=>s.linerOn===true?v*.40+tgtL[i]*.60:Math.min(255,(v*.45+skin[i]*bY/Math.max(1,skinY)*.25+tgtL[i]*.30)*1.04))/* V5.88 the outer lip is concealed to a pale pink-nude, almost skin – the border disappears *//* V5.37 with the light border the outer lip is a veil of the colour, not nude */:nude.map((v,i)=>['glass','blur'].includes(s.layout)?v*.25+tgtL[i]*.75:v*.45+tgtL[i]*.55)/* V5.47 a layout that thins the colour at the border lays it on a base of the colour itself – a nude base showed as a pale ring */ /* V5.45 the base leans to the new colour, so a sheer film over it cannot read dusty */,baseK=(baseMode==='auto'?clamp(.55+need*.6,0,.96):.96)*clamp(intensity*1.6,0,1);
    lipBase={color:'#'+baseCol.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join(''),k:baseK};lipLight=clamp(Number(s.lipLight)||0,-50,50)/100*.8;}
   else if(baseMode!=='off'&&k>.02)lipNeutral={d:dest.map((v,i)=>v-L0.rgb[i]),k,Y:lipY};}}catch(e){lipNeutral=null;}
 // V5.31 a new colour over a made-up lip also covers the old lipstick's own border (its liner / dark rim sits on the lip
 // line and showed as a ragged edge above the new colour): the lip area is widened a little and, as always near the
 // edge, follows only the pixels that read as lip, never the skin around it
 if(lipBase&&lipWear>.35&&(layout!=='ximuoi'||xmLine)){const c=G.outer.reduce((a,p)=>({x:a.x+p.x/G.outer.length,y:a.y+p.y/G.outer.length}),{x:0,y:0}),m=G.width*.014*lipWear,outer=G.outer.map(p=>{const dx=p.x-c.x,dy=p.y-c.y,L=Math.hypot(dx,dy)||1;return {x:p.x+dx/L*m,y:p.y+dy/L*m*1.15};});const bb=boundsPx(outer,W,H,G.width*.03);if(bb)G={...G,outer,bb};}
 // Base pigment is subtly weighted along the photographed lip thickness.
 // Inner gradients are attached to BOTH inner rims; the center of an open
 // mouth is never used as the colour center of the lip surface.
 const baseBlur=layout==='soft'?Math.max(lipBlur,G.width*.010):Math.max(photoMatchBlur(face,W,.5),G.width*.004);/* V5.55 Viền tan: the base melts at the border like the colour */
 // V5.37 on a xí muội the base thins toward the seam: the photographed colour stays in the heart of the lips (a worn
 // red is already the deep centre) and only the outer lip is taken lighter
 // V5.51 a colour close to the lip's own (no base needed) is laid as a TINT on the real lip: hue and colourfulness only
 const tintMode=!lipBase&&['full','soft','gradient','tint','glass'].includes(layout);
 if(lipBase)maskPatch(c,W,H,G.bb,m=>v4ClipLip(m,G,()=>{m.fillStyle='#fff';m.fillRect(G.bb.x0,G.bb.y0,G.bb.x1-G.bb.x0,G.bb.y1-G.bb.y0);
  if(layout==='ximuoi'){m.globalCompositeOperation='destination-out';v4LipGlow(m,G,pair(G.upper,G.lower,.5),G.width*(.20+innerSize*.10),Math.max(G.topThickness,G.bottomThickness)*.80,.72);m.globalCompositeOperation='source-over';}}),{face,protectOcclusion:true,color:lipBase.color,mode:'lipbase',strength:lipBase.k,feather:Math.max(.25,feather*.8),photoBlur:blurLayout?Math.max(lipBlur*1.6,G.width*.030):baseBlur,softEdge:blurLayout||layout==='soft',edgeFade});
 // V5.40 the base flattens the lip (an old lipstick's dark upper lip must not stay), which left a new colour flat as a
 // sticker – a real lip is a little deeper on the upper lip (it faces down) and at the lower lip's rim: that form is
 // laid back, softly, before the colour
 if(lipBase&&layout!=='ximuoi')lipFormShade(c,W,H,G,clamp(lipBase.k,0,1));/* V5.55 a xí muội's heart is the colour, not a shadow */
 maskPatch(c,W,H,G.bb,m=>v4ClipLip(m,G,()=>{
  if(layout==='ximuoi'){
   // V5.34 XÍ MUỘI (Korean gradient lip): the colour is pressed into the inner lips along the seam and buffed outward –
   // deepest at the centre of the seam, fading to a bare, sheer border; no hard lip line
   m.fillStyle=`rgba(255,255,255,${xmLine?.54:.14})`;m.fillRect(G.bb.x0,G.bb.y0,G.bb.x1-G.bb.x0,G.bb.y1-G.bb.y0);
   const radiusX=G.width*(.30+innerSize*.15),seam=pair(G.upper,G.lower,.5);
   /* V5.88 like the reference: the upper lip keeps the colour close to the seam, the lower lip takes it over its inner two-thirds */
   v4LipGlow(m,G,pair(G.upper,G.top,.02),radiusX,G.topThickness*(.42+innerSize*.30),1);
   v4LipGlow(m,G,pair(G.lower,G.bottom,.10),radiusX*1.08,G.bottomThickness*(.78+innerSize*.40),1);
   v4LipGlow(m,G,seam,G.width*(.20+innerSize*.10),Math.max(G.topThickness,G.bottomThickness)*.55,.9);
  }else if(layout==='gradient'||layout==='tint'){
   m.fillStyle=`rgba(255,255,255,${tintMode?(layout==='tint'?.62:.52)/* V5.65 a tint covers the lip, deeper in the middle */:lipNeutral?(layout==='tint'?.40:.34):layout==='tint'?.19:.10})`;m.fillRect(G.bb.x0,G.bb.y0,G.bb.x1-G.bb.x0,G.bb.y1-G.bb.y0);
   /* V5.55 Lòng môi: the colour sits in the middle of each lip and thins clearly toward the border */
   const radiusX=G.width*(.22+innerSize*.14),topCenter=pair(G.upper,G.top,.18),bottomCenter=pair(G.lower,G.bottom,.20);
   v4LipGlow(m,G,topCenter,radiusX,G.topThickness*(.62+innerSize*.50),.98);
   v4LipGlow(m,G,bottomCenter,radiusX,G.bottomThickness*(.62+innerSize*.50),.98);
  }else{
   const topV=G.project(G.top).v,bottomV=G.project(G.bottom).v,a=G.at(0,topV),b=G.at(0,bottomV),gr=m.createLinearGradient(a.x,a.y,b.x,b.y);
   gr.addColorStop(0,layout==='soft'?'rgba(255,255,255,.68)':'rgba(255,255,255,.88)');gr.addColorStop(.47,'rgba(255,255,255,.96)');gr.addColorStop(1,layout==='soft'?'rgba(255,255,255,.76)':'rgba(255,255,255,.99)');
   m.fillStyle=gr;m.fillRect(G.bb.x0,G.bb.y0,G.bb.x1-G.bb.x0,G.bb.y1-G.bb.y0);
  }
 }),tintMode?{...options(s.color,Math.min(1,opacity*1.45))/* V5.65 a tint shows its colour clearly */,mode:'liphue',lipNeutral:null}:{...options(lipCast(face,s.color),lipBase?Math.min(1,opacity*1.16):opacity)/* V5.45 on a lip base the colour covers like a bullet lipstick (a 70% film over the light base read mauve) */,lipNeutral,...(lipBase&&!blurLayout&&layout!=='soft'?{softEdge:false,photoBlur:baseBlur,feather:Math.max(.25,feather*.8)}:{})/* V5.47 the colour reaches exactly as far as its base – no pale base ring outside the lipstick */});
 if(layout==='ximuoi'){
  const deepX='#'+(()=>{const q=colorRGB(s.color),Y=lumRGB(q);return q.map((v,i)=>Math.round(clamp((Y+(v-Y)*1.18)*.84,0,255)));})().map(v=>v.toString(16).padStart(2,'0')).join('');/* V5.88 a richer, juicier heart, always from the chosen lipstick (the AI's second shade followed the old colour) *//* V5.55 the heart in the lipstick's own (slightly deeper) colour – .74 read brown */
  maskPatch(c,W,H,G.bb,m=>v4ClipLip(m,G,()=>{const seam=pair(G.upper,G.lower,.5);v4LipGlow(m,G,pair(G.upper,G.top,.04),G.width*(.30+innerSize*.10),G.topThickness*.62,1);v4LipGlow(m,G,pair(G.lower,G.bottom,.22),G.width*(.32+innerSize*.10),G.bottomThickness*.95,1);v4LipGlow(m,G,seam,G.width*.28,Math.max(G.topThickness,G.bottomThickness)*.55,1);}),
   {...options(deepX,.92,'lipbase'),lipLight:0,lipNeutral:null,softEdge:false,photoBlur:Math.max(lipBlur,G.width*.016)});/* V5.88 the heart is real pigment: it may be deeper than the lip under it */
  maskPatch(c,W,H,G.bb,m=>v4ClipLip(m,G,()=>{const seam=pair(G.upper,G.lower,.5);v4LipGlow(m,G,seam,G.width*.20,Math.max(G.topThickness,G.bottomThickness)*.30,.85);v4LipGlow(m,G,pair(G.lower,G.bottom,.05),G.width*.18,G.bottomThickness*.38,.8);}),
   {...options(deepX,.75,'lipbase'),lipLight:0,lipNeutral:null,softEdge:false,photoBlur:Math.max(lipBlur,G.width*.012)});
 }
 if(layout==='ombre'){
  // A second shade lives on the upper lip and fades toward the lower lip.
  // It is a distinct pigment layer, not just another name for opacity.
  maskPatch(c,W,H,G.bb,m=>v4ClipLip(m,G,()=>{
   const a=G.top,b=G.bottom,gr=m.createLinearGradient(a.x,a.y,b.x,b.y);gr.addColorStop(0,'rgba(255,255,255,.93)');gr.addColorStop(.40,'rgba(255,255,255,.70)');gr.addColorStop(.62,'rgba(255,255,255,.28)');gr.addColorStop(1,'rgba(255,255,255,.06)');
   m.fillStyle=gr;m.fillRect(G.bb.x0,G.bb.y0,G.bb.x1-G.bb.x0,G.bb.y1-G.bb.y0);
  }),options(s.color2||'#9d2848',.66));
 }
 if(layout==='blur'){
  // V4.24 "Đỏ mọng · tán viền": the full colour is buffed past the lip line into a soft halo and a
  // deeper shade is pressed into the centre of both lips, as in editorial red-lip makeup.
  const deep=s.color2&&s.color2!=='#8f2b43'?s.color2:'#'+colorRGB(s.color).map(v=>Math.round(v*.76).toString(16).padStart(2,'0')).join('');
  maskPatch(c,W,H,G.bb,m=>v4ClipLip(m,G,()=>{
   const radiusX=G.width*(.30+innerSize*.16);v4LipGlow(m,G,pair(G.upper,G.top,.30),radiusX,G.topThickness*(.95+innerSize*.6),.96);v4LipGlow(m,G,pair(G.lower,G.bottom,.32),radiusX,G.bottomThickness*(.95+innerSize*.6),.96);
  }),{...options(deep,.58),softEdge:false,photoBlur:Math.max(lipBlur,G.width*.02)});
 }
 // V5.22 LIP LINER: its own colour (or the lipstick's deeper shade), thickness and an overline that draws the lip
 // slightly past its border for a fuller mouth (the gap is filled with the lipstick, the line sits on the new edge)
 const linerTone=s.linerTone||'auto',linerW=clamp(Number(s.linerWidth??100)/100,.3,2),over=clamp(Number(s.overline)||0,0,100)/100;
 if((layout==='defined'&&edgeMode!=='hide')||edgeMode==='show'||over>0||linerTone!=='auto'||s.linerOn===true){
  const deeper='#'+colorRGB(s.color).map(v=>Math.round(v*.66).toString(16).padStart(2,'0')).join(''),TONES={same:s.color,nude:'#9a5a52',rose:'#a65464',peach:'#e07858',red:'#b0283a',berry:'#7e2442'};
  const soft=s.linerOn===true&&linerTone==='auto'&&edgeMode!=='show'&&layout!=='defined'&&!(over>0),liner=soft?(xmLine?s.color:'#'+colorRGB(s.color).map(v=>Math.round(v*.76).toString(16).padStart(2,'0')).join('')):TONES[linerTone]||(layout==='defined'?(s.color2&&s.color2!=='#8f2b43'&&s.color2!==s.color?s.color2:deeper):'#'+colorRGB(s.color).map(v=>Math.round(v*.60).toString(16).padStart(2,'0')).join('')),show=edgeMode==='show'||linerTone!=='auto'||over>0||s.linerOn===true;
  let edgePoly=G.outer;
  if(over>0){const cx=(G.left.x+G.right.x)/2,cy=(G.top.y+G.bottom.y)/2,c0={x:cx,y:cy},grow=G.width*.045*over;
   edgePoly=G.outer.map(p=>{const q=G.project(p),dv=q.v-G.project(c0).v,du=q.u-G.project(c0).u,len=Math.hypot(du*.35,dv)||1;return G.at(q.u+du*.35/len*grow*.35,q.v+dv/len*grow);});
   const bb2=boundsPx(edgePoly,W,H,G.width*.03);
   if(bb2)maskPatch(c,W,H,bb2,m=>{m.save();m.beginPath();pathPoly(m,edgePoly);pathPoly(m,G.outer);m.clip('evenodd');m.fillStyle='#fff';m.fillRect(bb2.x0,bb2.y0,bb2.x1-bb2.x0,bb2.y1-bb2.y0);m.restore();},{...options(s.color,opacity*.92),softEdge:false,photoBlur:Math.max(lipBlur,G.width*.006)});}
  const ebb=boundsPx(edgePoly,W,H,G.width*.05);
  if(ebb)maskPatch(c,W,H,ebb,m=>{m.save();m.beginPath();pathPoly(m,edgePoly);pathPoly(m,G.inner);m.clip('evenodd');
   m.beginPath();pathPoly(m,edgePoly);m.closePath();m.strokeStyle=`rgba(255,255,255,${xmLine&&soft?.42:soft?.82:show?.95:.88})`;m.lineWidth=G.width*(xmLine&&soft?.020:soft?.026:show?.034:.032)*linerW;m.lineJoin='round';m.stroke();m.restore();
  },{...options(liner,show?.95:.80,'lip',Math.max(.2,feather*.40)),softEdge:false,photoBlur:Math.max(photoMatchBlur(face,W,.7),G.width*.007)});
 }
 // V4.21: finishes are physically different, not only different opacity.
 if(finish==='matte'&&!tintMode)v421LipMatte(c,G,intensity*(layout==='velvet'?1:.85),velvet);
 if(finish==='tint'&&!tintMode&&layout!=='tint'&&layout!=='gradient')maskPatch(c,W,H,G.bb,m=>v4ClipLip(m,G,()=>{
  const radiusX=G.width*(.27+innerSize*.20);v4LipGlow(m,G,pair(G.upper,G.top,.20),radiusX,G.topThickness*(.85+innerSize*.75),.92);v4LipGlow(m,G,pair(G.lower,G.bottom,.23),radiusX,G.bottomThickness*(.85+innerSize*.75),.92);
 }),options(s.color,.48));
 renderLipClearcoat(c,W,H,face,s,G,finish,layout,{lower:lightLower,upper:lightUpper});
}
// Matte / velvet lipstick: flattens the photographed shine, softens creases
// (soft-focus) and keeps the lip's own shading, so the mouth shape is unchanged.
function lipFormShade(c,W,H,G,k){
 if(!(k>0))return;const bb=G.bb,x=Math.max(0,Math.floor(bb.x0)),y=Math.max(0,Math.floor(bb.y0)),w=Math.min(W,Math.ceil(bb.x1))-x,h=Math.min(H,Math.ceil(bb.y1))-y;if(w<3||h<3)return;
 const up=[...G.outer.slice(10),G.outer[0]],upIn=[...G.inner.slice(10),G.inner[0]].reverse(),mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.translate(-x,-y);
 m.save();m.beginPath();pathPoly(m,G.outer);pathPoly(m,G.inner);m.clip('evenodd');
 m.fillStyle='rgba(255,255,255,1)';m.beginPath();pathPoly(m,[...up,...upIn]);m.fill();
 // the lower lip's rim (not its centre, where the light sits)
 m.globalAlpha=.45;m.lineWidth=G.bottomThickness*.42;m.strokeStyle='#fff';m.beginPath();G.outer.slice(0,11).forEach((p,i)=>i?m.lineTo(p.x,p.y):m.moveTo(p.x,p.y));m.stroke();m.restore();
 if(state.skinSeg?.protection){m.setTransform(1,0,0,1,0,0);m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.protection,-x,-y,W,H);}
 const M=cosmeticBlurTile(mk,0,0,w,h,Math.max(.6,G.width*.018),true),raw=c.getImageData(x,y,w,h),d=raw.data;
 for(let i=0;i<d.length;i+=4){const a=M[i+3]/255*k;if(a<.004)continue;const f=1-.25*a;d[i]*=f+.06*a;d[i+1]*=f;d[i+2]*=f+.02*a;}
 c.putImageData(raw,x,y);
}
function v421LipMatte(c,G,q,velvet){
 if(!(q>0))return;const bb=G.bb,x=Math.max(0,Math.floor(bb.x0)),y=Math.max(0,Math.floor(bb.y0)),w=Math.min(c.canvas.width,Math.ceil(bb.x1))-x,h=Math.min(c.canvas.height,Math.ceil(bb.y1))-y;if(w<2||h<2)return;
 const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.translate(-x,-y);v4ClipLip(m,G,()=>{m.fillStyle='#fff';m.fillRect(x,y,w,h);});
 if(state.skinSeg?.protection){m.setTransform(1,0,0,1,0,0);m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.protection,-x,-y,c.canvas.width,c.canvas.height);}
 const mask=cosmeticBlurTile(mk,0,0,w,h,Math.max(.5,G.width*.006),true),broad=cosmeticBlurTile(c.canvas,x,y,w,h,Math.max(1,G.width*.035)),fine=cosmeticBlurTile(c.canvas,x,y,w,h,Math.max(.6,G.width*.0065));
 const raw=c.getImageData(x,y,w,h),d=raw.data;
 for(let k=0;k<d.length;k+=4){const a=mask[k+3]/255*q;if(a<.004)continue;
  const Y=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722,B=broad[k]*.2126+broad[k+1]*.7152+broad[k+2]*.0722;
  // A shine spot is replaced by the surrounding lip colour (not just darkened, which would turn it grey).
  const shineW=Y>B?clamp((Y-B)/22,0,1)*.9:0,flat=Y>B?0:(B-Y)*.30*velvet,soften=.25+.55*velvet;
  for(let ch=0;ch<3;ch++){let v=d[k+ch]+(fine[k+ch]-d[k+ch])*soften*a;v+=(broad[k+ch]-v)*shineW*a+flat*a-1.5*a;d[k+ch]=clamp(v,0,255);}
 }
 c.putImageData(raw,x,y);
}

function clipOval(m,face,W,H){pathFaceMask(m,face,W,H);m.clip();}
// V4 cheek placement lives in the anatomical face frame, not screen x/y.
function v4EllipseMask(m,center,rx,ry,angle,peak=1,soft=.65){
 m.save();m.translate(center.x,center.y);m.rotate(angle);m.scale(1,ry/Math.max(.01,rx));
 const g=m.createRadialGradient(0,0,0,0,0,rx);
 g.addColorStop(0,`rgba(255,255,255,${peak})`);
 g.addColorStop(clamp(.17+(1-soft)*.22,.12,.48),`rgba(255,255,255,${peak*.80})`);
 g.addColorStop(.70,`rgba(255,255,255,${peak*.23})`);g.addColorStop(1,'rgba(255,255,255,0)');
 m.fillStyle=g;m.beginPath();m.arc(0,0,rx,0,Math.PI*2);m.fill();m.restore();
}
function blushSoftMask(m,z,soft){
 m.save();m.translate(z.center.x,z.center.y);m.rotate(z.angle);m.scale(1,z.ry/Math.max(.01,z.rx));
 const expand=1+.22*soft,radius=z.rx*expand,peak=z.peak*(1.04-.14*soft),curve=1.18-.42*soft;
 const g=m.createRadialGradient(0,0,0,0,0,radius);
 // V4.24: bell-shaped falloff without a readable rim.
 for(const [r,a]of [[0,.92],[.12,.90],[.25,.80],[.38,.64],[.50,.46],[.62,.30],[.74,.17],[.86,.075],[.94,.025],[1,0]])/* V5.51 a flatter top: no bright core */g.addColorStop(clamp(Math.pow(r,curve),0,1),`rgba(255,255,255,${(peak*a).toFixed(4)})`);
 m.fillStyle=g;m.beginPath();m.arc(0,0,radius,0,Math.PI*2);m.fill();m.restore();
}
function renderBlush(c,W,H,face){
 // V4.28 blush, rebuilt after studying one-tap beauty apps: one wide, airbrushed cloud of colour
 // centred on the apple of the cheek (below the pupil, around nose-bridge height), with a Gaussian
 // falloff that has no visible rim, plus a faint wider haze so it melts into the skin. Every
 // position is measured from this face (eye, mouth, nose, cheek line), so it fits any face shape.
 const F=faceFrame(face,W,H),fs=faceSizePx(face,W,H),fw=fs.w,lp=face.landmarks,baseAngle=Math.atan2(F.ry,F.rx);
 const offset=(p,x,y)=>({x:p.x+F.rx*x+F.ux*y,y:p.y+F.ry*x+F.uy*y}),along=(a,b)=>(b.x-a.x)*F.ux+(b.y-a.y)*F.uy;
 for(const side of ['left','right']){
  const s=face.settings.blush[side];if(s.enabled===false||s.intensity<=0)continue;
  const sign=side==='left'?-1:1,style=s.style||'lifted',size=clamp((Number(s.size)||100)/100,.45,1.65),soft=clamp((s.softness??65)/100,.1,1);
  const lowerLid=pxy(lp[side==='left'?145:374],W,H),mouth=pxy(lp[side==='left'?61:291],W,H),nose=pxy(lp[1],W,H),wing=pxy(lp[side==='left'?49:279],W,H),edge=pxy(lp[side==='left'?234:454],W,H),temple=pxy(lp[side==='left'?162:389],W,H);
  const drop=Math.max(fw*.05,along(mouth,lowerLid)),outward=Math.abs((edge.x-lowerLid.x)*F.rx+(edge.y-lowerLid.y)*F.ry);
  // apple of the cheek: halfway between the lower lid and the nostril line, slightly outward
  const nostril=pxy(lp[side==='left'?98:327],W,H),toNostril=Math.max(fw*.05,along(nostril,lowerLid));
  let center=offset(lowerLid,sign*outward*.18,-toNostril*.62),rx=fw*.215*size,ry=fw*.19*size,tilt=0,peak=.62;
  if(style==='apple'){rx*=.92;ry*=1.02;peak=.86;}
  if(style==='lifted'){center=offset(center,sign*outward*.16,drop*.10);rx*=1.12;ry*=.86;tilt=-.32;}
  if(style==='draped'){center=offset(center,sign*outward*.30,drop*.20);rx*=1.20;ry*=.80;tilt=-.52;}
  if(style==='sun'){center=offset(pair(center,wing,.40),0,drop*.06);rx*=1.25;ry*=.62;peak=.70;}
  if(style==='undereye'){center=offset(center,-sign*outward*.04,drop*.22);rx*=1.05;ry*=.70;peak=.72;}
  if(style==='korean'){center=offset(center,-sign*outward*.06,drop*.04);rx*=.96;ry*=.92;peak=.74;}
  if(style==='diagonal'){center=offset(center,sign*outward*.18,drop*.06);rx*=1.25;ry*=.68;tilt=-.62;}
  if(style==='flush'){center=offset(center,-sign*outward*.10,drop*.02);rx*=1.30;ry*=1.12;peak=.60;}
  center=offset(center,sign*(Number(s.horizontal)||0)/30*fw*.075,(Number(s.lift)||0)/50*fw*.075);
  // V4.81 the lifted / draped / diagonal clouds follow THIS face's cheekbone line (apple of the cheek → top of the ear)
  // instead of one fixed tilt, so the colour sits along the bone on every face shape
  if(['lifted','draped','diagonal'].includes(style)){const ear=pxy(lp[side==='left'?127:356],W,H),apple=pxy(lp[side==='left'?117:346],W,H),vx=(ear.x-apple.x)*F.rx+(ear.y-apple.y)*F.ry,vy=(ear.x-apple.x)*F.ux+(ear.y-apple.y)*F.uy,bone=Math.atan2(vy,Math.abs(vx)||1);
   if(Number.isFinite(bone))tilt=-clamp(bone*({lifted:.85,draped:1,diagonal:1.15})[style],.12,.80);}
  const angle=baseAngle+sign*(tilt+(Number(s.direction)||0)*Math.PI/180);
  const zones=[{center,rx,ry,angle,peak},{center:offset(center,sign*fw*.012,drop*.04),rx:rx*1.45,ry:ry*1.38,angle,peak:peak*.30}];
  if(style==='draped'||style==='lifted')zones.push({center:pair(center,temple,.45),rx:rx*.70,ry:ry*.62,angle,peak:peak*.30});
  if(style==='sun')zones.push({center:pair(nose,wing,.25),rx:rx*.35,ry:ry*.45,angle:baseAngle,peak:peak*.35});
  const ps=zones.flatMap(z=>{const zx=Math.hypot(z.rx*Math.cos(z.angle),z.ry*Math.sin(z.angle)),zy=Math.hypot(z.rx*Math.sin(z.angle),z.ry*Math.cos(z.angle));return [{x:z.center.x-zx,y:z.center.y-zy},{x:z.center.x+zx,y:z.center.y+zy}];});
  const bb=boundsPx(ps,W,H,fw*.02);
  const G=eyeGeometry(face,side,W,H),lid=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),ew=G?.width||fw*.2;
  const iris=lp.length>=478?pxy(lp[side==='left'?468:473],W,H):(lid.length?pair(lid[0],lid.at(-1)):lowerLid);
  const win={lid,ew,gap:ew*(style==='undereye'?.17:style==='flush'?.22:.30),iris,nostril,drop,sign,F,inner:!['sun','flush'].includes(style),innerFrom:style==='undereye'?.38:.08,innerTo:style==='undereye'?.95:.62,reach:fw};
  maskPatch(c,W,H,bb,m=>{for(const z of zones)blushGaussianMask(m,z,soft);blushAnatomyWindow(m,win);},
   {face,protectFace:true,protectOcclusion:true,cosmetic:s,color:s.color,mode:'blush',strength:s.intensity/100*.92,feather:fw*(.006+.012*soft)});
 }
}
// V4.81 where a makeup artist puts blush: never on the lower lid / under-eye hollow (a gap of about a third of the eye
// width under the lash line, also past the outer corner), not inside the line of the pupil (toward the nose) and fading
// out below the line of the nostrils. Soft gradients only – the cloud keeps its airbrushed edges.
function blushAnatomyWindow(m,o){
 const {lid,ew,gap,iris,nostril,drop,sign,F,inner,reach,innerFrom=.08,innerTo=.62}=o;if(!lid||lid.length<3)return;
 const down=(p,d)=>({x:p.x-F.ux*d,y:p.y-F.uy*d}),side=(p,d)=>({x:p.x+F.rx*d,y:p.y+F.ry*d});
 const outer=lid[0],innerC=lid.at(-1),curve=[side(outer,sign*ew*.30),...lid,side(innerC,-sign*ew*.06)];
 m.save();m.globalCompositeOperation='destination-out';m.lineCap='round';m.lineJoin='round';
 for(let j=0;j<7;j++){const t=j/6,pts=curve.map(p=>down(p,gap*t*.85));m.strokeStyle=`rgba(255,255,255,${Math.pow(1-t,1.5).toFixed(3)})`;m.lineWidth=gap*.62;m.beginPath();m.moveTo(pts[0].x,pts[0].y);for(const q of pts.slice(1))m.lineTo(q.x,q.y);m.stroke();}
 const fillGrad=(a,b,a0,a1)=>{const g=m.createLinearGradient(a.x,a.y,b.x,b.y);g.addColorStop(0,`rgba(255,255,255,${a0})`);g.addColorStop(1,`rgba(255,255,255,${a1})`);m.fillStyle=g;m.fillRect(iris.x-reach*1.5,iris.y-reach*1.5,reach*3,reach*3);};
 if(inner){const p0=side(iris,-sign*ew*innerFrom),p1=side(iris,-sign*ew*innerTo);fillGrad(p0,p1,0,.92);}
 {const b0=down(nostril,drop*.10),b1=down(nostril,drop*.62);fillGrad(b0,b1,0,.85);}
 m.restore();
}
// Gaussian cloud (airbrush): alpha = peak·exp(−k·r²), faded to exactly zero at the rim, combined
// with 'lighter' so overlapping zones add up smoothly instead of stacking hard edges.
function blushGaussianMask(m,z,soft){
 m.save();m.translate(z.center.x,z.center.y);m.rotate(z.angle);m.scale(1,z.ry/Math.max(.01,z.rx));m.globalCompositeOperation='lighter';
 // Plateau Gaussian: broad, even centre and a long soft shoulder (an airbrush spray, not a dab).
 const g=m.createRadialGradient(0,0,0,0,0,z.rx),scale=.45+.28*soft,pw=2.0+1.2*(1-soft);
 for(let i=0;i<=20;i++){const r=i/20,a=z.peak*Math.exp(-1.1*Math.pow(r/scale,pw))*(1-Math.pow(r,8));g.addColorStop(r,`rgba(255,255,255,${Math.max(0,a).toFixed(4)})`);}
 m.fillStyle=g;m.beginPath();m.arc(0,0,z.rx,0,Math.PI*2);m.fill();m.restore();
}

function upperPoints(face,side,W,H){return points(face,EYE_UPPER[side],W,H);}
// Each eye has its own orthonormal pixel-space frame. Offsets follow the real
// eyelid/brow direction, including roll and different image aspect ratios.
function eyeGeometry(face,side,W,H){
 const upper=upperPoints(face,side,W,H),outer=upper[0],inner=upper.at(-1),width=length(outer,inner);
 if(!Number.isFinite(width)||width<.5)return null;
 const tx=(inner.x-outer.x)/width,ty=(inner.y-outer.y)/width;
 let ux=-ty,uy=tx;const brow=points(face,BROWS[side].bottom.slice().reverse(),W,H);
 const browCenter=brow.reduce((a,p)=>({x:a.x+p.x/brow.length,y:a.y+p.y/brow.length}),{x:0,y:0}),mid=pair(outer,inner);
 if((browCenter.x-mid.x)*ux+(browCenter.y-mid.y)*uy<0){ux=-ux;uy=-uy;}
 const project=p=>({u:((p.x-outer.x)*tx+(p.y-outer.y)*ty)/width,v:(p.x-outer.x)*ux+(p.y-outer.y)*uy});
 const at=(u,v=0)=>({x:outer.x+tx*width*u+ux*v,y:outer.y+ty*width*u+uy*v});
 return {upper,outer,inner,width,tx,ty,ux,uy,brow,project,at,angle:Math.atan2(ty,tx)};
}
function sampleEyeCurve(G,curve,u){
 const ps=curve.map(p=>G.project(p)).sort((a,b)=>a.u-b.u);
 if(u<=ps[0].u)return ps[0].v;if(u>=ps.at(-1).u)return ps.at(-1).v;
 for(let i=1;i<ps.length;i++)if(u<=ps[i].u){const a=ps[i-1],b=ps[i],t=(u-a.u)/Math.max(.00001,b.u-a.u);return a.v+(b.v-a.v)*t;}
 return 0;
}
function eyeShadowGeometry(face,side,setting,W,H){
 const G=eyeGeometry(face,side,W,H);if(!G)return null;
 const spread=clamp((Number(setting.spread)||100)/100,.6,1.5),style=setting.style||'wash';
 const heightScale={wash:.90,ombre:1,vertical:1.08,outer:1.02,halo:1,smokey:1.16,crease:1.12,shimmer:.83,korean:.68,lower:.70}[style]||1;
 const bandTop=G.upper.map(p=>{
  const q=G.project(p),u=clamp(q.u,0,1),browV=sampleEyeCurve(G,G.brow,u),gap=Math.max(0,browV-q.v);
  const height=Math.min(G.width*.46*spread*heightScale,gap*(.62+.26*Math.min(1,spread)))*(.68+.32*Math.sin(Math.PI*u));
  return G.at(q.u,q.v+height);
 });
 const lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H);
 const lowerEdge=lower.map(p=>{const q=G.project(p),u=clamp(q.u,0,1);return G.at(q.u,q.v-G.width*.13*spread*(.15+.85*Math.sin(Math.PI*u)))});
 const outerV=sampleEyeCurve(G,G.upper,0),wingTip=G.at(-.17*spread,outerV+G.width*(.07+.05*spread)),wingLow=G.at(-.07*spread,outerV-G.width*.012);
 const upperPolygon=[...G.upper,...bandTop.slice().reverse(),wingTip,wingLow],lowerPolygon=[...lower,...lowerEdge.slice().reverse()];
 const polygon=style==='lower'?lowerPolygon:upperPolygon,u=style==='outer'?.26:.50;
 const lidV=sampleEyeCurve(G,G.upper,u),topV=sampleEyeCurve(G,bandTop,u),height=Math.max(0,topV-lidV);
 const center=G.at(u,lidV+height*.44),rx=G.width*(style==='outer'?.40:.62)*spread,ry=Math.max(.35,height*.72);
 return {G,polygon,upperPolygon,lowerPolygon,lower,lowerEdge,center,rx,ry,spread,style,bandTop,height};
}
function v4ProtectEyeFeatures(m,face,side,W,H){
 m.save();m.globalCompositeOperation='destination-out';
 for(const ids of [side==='left'?EYE_LEFT:EYE_RIGHT,[...BROWS[side].top,...BROWS[side].bottom]]){m.beginPath();pathPoly(m,points(face,ids,W,H));m.fillStyle='#fff';m.fill();}m.restore();
}
function renderShadow(c,W,H,face){
 for(const side of ['left','right']){
  const s=face.settings.shadow[side];if(s.enabled===false||s.intensity<=0)continue;
  const R=eyeShadowGeometry(face,side,s,W,H);if(!R||R.height<.2)continue;
  const {G,polygon,upperPolygon,lowerPolygon,center,rx,ry,style}=R,blend=G.width*(.05+.08*clamp((s.softness??65)/100,0,1))/* V5.72 a wider blend at the outer and upper edge – the colour melts into the lid */,bb=boundsPx([...upperPolygon,...lowerPolygon],W,H,G.width*.035+blend*2),zoneMasks=new Map();
  // The zone is blurred together with the eye opening: outer and upper edges blend out, the lash line keeps full colour; the eye itself is removed afterwards.
  const zoneMask=zone=>{if(zoneMasks.has(zone))return zoneMasks.get(zone);const raw=newCanvas(Math.max(1,Math.ceil(bb.x1-bb.x0)),Math.max(1,Math.ceil(bb.y1-bb.y0))),zc=raw.getContext('2d');zc.translate(-bb.x0,-bb.y0);zc.fillStyle='#fff';zc.beginPath();pathPoly(zc,zone);pathPoly(zc,points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H));zc.fill('nonzero');const cv=blurredCanvas(raw,blend);zoneMasks.set(zone,cv);return cv;};
  // V4.80 above 60% the slider keeps deepening: more pigment film and the lid colour moves toward the accent
  // (a light, one-colour look used to stop changing once its wash was fully laid down). At ≤60% nothing changes.
  const over=clamp((Number(s.intensity)-60)/40,0,1),sc=over>0?{...s,coverage:Math.min(100,Number(s.coverage??65)+30*over),sheer:Number(s.sheer??40)*(1-.6*over)}:s;
  const intensity=Math.pow(s.intensity/100,.85)*1.65,depth=clamp((s.depth??0)/100,-.5,.5),lid=over>0?mixHex(v421Shade(s.color,depth),v421Shade(s.accent||'#67423b',depth),.42*over):v421Shade(s.color,depth),transition=v421Shade(s.color2||'#d1a894',depth*.6),accent=v421Shade(s.accent||'#67423b',depth),soft=clamp((s.softness??65)/100,.1,1);
  const paint=(shape,color,amount,mode='shadow',zone=polygon)=>maskPatch(c,W,H,bb,m=>{
   m.save();clipOval(m,face,W,H);shape(m);m.restore();m.save();m.globalCompositeOperation='destination-in';m.drawImage(zoneMask(zone),bb.x0,bb.y0);m.restore();v4ProtectEyeFeatures(m,face,side,W,H);
  },{face,protectOcclusion:true,cosmetic:sc,color,mode,strength:intensity*amount,feather:G.width*(.008+soft*.016)});
  const ellipse=(at,x,y,peak=1)=>m=>v4EllipseMask(m,at,x,y,G.angle,peak,soft);
  const atBand=(u,t=.45)=>{const lo=sampleEyeCurve(G,G.upper,u),hi=sampleEyeCurve(G,R.bandTop,u);return G.at(u,lo+(hi-lo)*t)};
  const bandFill=(m)=>{
   const a=atBand(.5,.03),b=atBand(.5,1),g=m.createLinearGradient(a.x,a.y,b.x,b.y);
   g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.28,'rgba(255,255,255,.86)');g.addColorStop(.55,'rgba(255,255,255,.50)');g.addColorStop(.80,'rgba(255,255,255,.18)');g.addColorStop(1,'rgba(255,255,255,0)');/* V5.72 deepest at the lash line, fading evenly up the lid (a flat band up to half the lid read as a block of colour) */
   m.fillStyle=g;m.fillRect(bb.x0,bb.y0,bb.x1-bb.x0,bb.y1-bb.y0);
  };
  if(style==='lower'){
   const lowV=sampleEyeCurve(G,R.lower,.52),bottomV=sampleEyeCurve(G,R.lowerEdge,.52),at=G.at(.52,(lowV+bottomV)/2);
   paint(ellipse(at,G.width*.54,G.width*.065,.83),lid,.78);
   paint(ellipse(G.at(.16,sampleEyeCurve(G,R.lower,.16)-G.width*.025),G.width*.26,G.width*.043,.68),accent,.34);
   continue;
  }
  // A shaped lid wash plus a separate transition colour follows the lid/brow gap.
  paint(bandFill,lid,style==='korean'?.52:style==='smokey'?.83:.74);
  if(over>0&&['wash','korean','shimmer'].includes(style))paint(ellipse(atBand(.40,.55),G.width*.55,ry*.70,.80),accent,.40*over);
  // V4.31: a soft smudge under the outer lower lash line completes the eye (not for the lightest layouts).
  if(!['korean','shimmer','smokey'].includes(style)){const p=G.at(.30,sampleEyeCurve(G,R.lower,.30)-G.width*.032);paint(ellipse(p,G.width*.40*R.spread,G.width*.058,.62),lid,.34,'shadow',lowerPolygon);}
  if(['ombre','vertical','smokey','crease','outer'].includes(style))paint(ellipse(atBand(.52,.76),G.width*.61,ry*.84,.65),transition,.44);
  if(style==='ombre'){
   paint(ellipse(atBand(.18,.40),G.width*.34,ry*.78,.95),accent,.86+depth*.24);
   paint(ellipse(atBand(.82,.36),G.width*.28,ry*.65,.80),transition,.60);
  }
  if(style==='vertical'){
   const a=atBand(.5,.03),b=atBand(.5,.92);
   paint(m=>{const g=m.createLinearGradient(a.x,a.y,b.x,b.y);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.50,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');m.fillStyle=g;m.fillRect(bb.x0,bb.y0,bb.x1-bb.x0,bb.y1-bb.y0)},accent,.82+depth*.20);
  }
  if(style==='outer'){
   // V4.31: the outer "V" is two blended clouds (outer corner + along the socket), not a filled triangle.
   paint(ellipse(atBand(.10,.42),G.width*.30,ry*.95,.92),accent,.90+depth*.20);
   paint(ellipse(atBand(.24,.70),G.width*.30,ry*.50,.70),accent,.55+depth*.15);
  }
  if(style==='halo'){
   paint(ellipse(atBand(.14,.42),G.width*.25,ry*.82),accent,.75);
   paint(ellipse(atBand(.86,.42),G.width*.24,ry*.78),accent,.58);
   paint(ellipse(atBand(.52,.36),G.width*.21,ry*.62,.88),transition,.77);
   paint(ellipse(atBand(.52,.34),G.width*.115,ry*.45,.78),'#fff0d2',.46,'illuminate');
  }
  if(style==='smokey'){
   paint(ellipse(atBand(.35,.23),G.width*.63,ry*.69,.94),accent,.94+depth*.2);
   paint(ellipse(atBand(.12,.52),G.width*.30,ry*.99,.68),accent,.55);
   const p=G.at(.37,sampleEyeCurve(G,R.lower,.37)-G.width*.035);
   paint(ellipse(p,G.width*.47,G.width*.065,.60),accent,.42,'shadow',lowerPolygon);
  }
  if(style==='crease'){
   // V4.31: the socket shade is a soft blended band (three overlapping strokes), never a drawn arc.
   paint(m=>{const ps=R.bandTop.map((p,i)=>pair(G.upper[i],p,.66));m.lineCap='round';m.lineJoin='round';for(const [wd,al]of [[.20,.16],[.135,.26],[.075,.40]]){m.beginPath();strokeSmoothPath(m,ps);m.strokeStyle=`rgba(255,255,255,${al})`;m.lineWidth=G.width*wd;m.stroke();}},accent,.62+depth*.2);
   paint(ellipse(atBand(.54,.25),G.width*.40,ry*.42,.78),transition,.62);
  }
  if(style==='korean'){
   paint(ellipse(atBand(.82,.28),G.width*.22,ry*.48,.69),transition,.40);
   paint(ellipse(atBand(.15,.22),G.width*.26,ry*.48,.76),accent,.43);
  }
  const shimmerAmount=clamp(Math.max(s.shimmer??20,style==='shimmer'?58:0)/100,0,1)*(style==='shimmer'?1:style==='halo'?.85:style==='korean'?.7:.6);
  if(shimmerAmount>0){
   paint(ellipse(atBand(.50,.32),G.width*.34,ry*.56,.62),'#fff3dc',shimmerAmount*(style==='shimmer'?1.35:.85),'illuminate');
   paint(m=>{
    const count=style==='shimmer'?68:38;
    for(let i=0;i<count;i++){
     const u=.12+((i*.61803398875)%1)*.76,t=.10+((i*.41421356237)%1)*.52,p=atBand(u,t);
     // V4.82 sparkles are at least ~half a screen pixel (they were sub-pixel and invisible on most photos)
     const bell=Math.sin(Math.PI*(u-.12)/.76),radius=Math.max(G.width*(.0030+(i%4)*.0012),lashMinWidth(W,.5))*(.65+.35*bell);
     m.fillStyle=`rgba(255,255,255,${(.34+(i%5)*.14)*bell})`;m.beginPath();m.arc(p.x,p.y,radius,0,Math.PI*2);m.fill();
    }
   },'#fff2d6',shimmerAmount,'illuminate');
  }
 }
}

// V4.21: Sáng / tối shifts every shadow shade toward white or black, so the slider works in all layouts.
function v421Shade(hex,depth){if(!depth)return hex;const c=colorRGB(hex),t=depth>0?0:255,k=Math.min(.6,Math.abs(depth)*1.1);return '#'+c.map(v=>clamp(Math.round(v+(t-v)*k),0,255).toString(16).padStart(2,'0')).join('');}
function strokeSmoothPath(c,ps){c.moveTo(ps[0].x,ps[0].y);for(let i=1;i<ps.length-1;i++){const mid=pair(ps[i],ps[i+1]);c.quadraticCurveTo(ps[i].x,ps[i].y,mid.x,mid.y);}c.lineTo(ps.at(-1).x,ps.at(-1).y);}
function linerWingGeometry(G,tip,width){
 const u=.20,start=G.at(u,v47SmoothEyeCurve(G,G.upper,u)+width*.35),outer=G.at(0,v47SmoothEyeCurve(G,G.upper,0));
 const a=G.at(u-.015,v47SmoothEyeCurve(G,G.upper,u-.015)),b=G.at(u+.015,v47SmoothEyeCurve(G,G.upper,u+.015)),len=Math.max(.00001,length(a,b));
 const c1={x:start.x+(a.x-b.x)/len*G.width*.10,y:start.y+(a.y-b.y)/len*G.width*.10};
 const c2=pair(outer,tip,.72),back=pair(outer,tip,.43);
 return {start,outer,c1,c2,back,tip};
}
function renderLiner(c,W,H,face){
 // V4.30 eyeliner fitted to each face. Like a makeup artist's rule: the line hugs the lash line (thin at
 // the tear duct, full at the outer third); the wing continues the lower lash line toward the tail of
 // THIS brow; length scales with this eye's width and never reaches the brow; hooded / narrow eyes get
 // a slimmer body and a flatter, slightly longer wing so it stays visible with the eye open.
 const lm=face.raw||face.landmarks,norm=v=>{const l=Math.hypot(v.x,v.y)||1;return {x:v.x/l,y:v.y/l};};
 for(const side of ['left','right']){
  let s=face.settings.liner[side];if(s.enabled===false||s.intensity<=0)continue;
  const G=eyeGeometry(face,side,W,H);if(!G)continue;
  // V5.44 an eye only a few pixels wide on this canvas (small face, phone preview): a full wing is a black blot –
  // the line gets thinner, shorter and lighter, and the wing turns natural
  {const px=clamp((34-G.width)/16,0,1);if(px>0)s={...s,intensity:s.intensity*(1-.45*px),width:Math.round((Number(s.width)||100)*(1-.35*px)),length:Math.round((Number(s.length)||100)*(1-.30*px)),style:px>.5&&!['natural','inner','classic'].includes(s.style)?'natural':s.style};}
  const ew=G.width,style=s.style||'natural',scale=clamp((s.width??100)/100,.35,2),extension=clamp((s.length??100)/100,.5,1.6),bend=clamp((s.curve??0)/60,-1,1),sharpness=clamp((s.sharpness??70)/100,0,1);
  const lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),open=eyeOpening(face,side,W,H,G)/ew,hooded=clamp((.30-open)/.12,0,1),softK=clamp(Number(s.softness??65)/100,0,1),sheerK=clamp(Number(s.sheer??40)/100,0,1),covK=clamp(Number(s.coverage??65)/100,0,1);
  // V4.50 eyeliner: bodies ~30% fuller, tails a little longer, so each style reads clearly on a phone photo.
  const P={natural:{w:.026,inner:.45,len:0,mix:0,tw:1},classic:{w:.034,inner:.18,len:.15,mix:.30,tw:1.25},wing:{w:.042,inner:.25,len:.29,mix:.28,tw:1.4},cat:{w:.052,inner:.30,len:.37,mix:.40,tw:1.65},puppy:{w:.042,inner:.28,len:.23,mix:-.38,tw:1.35},bold:{w:.070,inner:.55,len:.30,mix:.30,tw:1.45},extended:{w:.042,inner:.22,len:.46,mix:.22,tw:1.35},inner:{w:.036,inner:.70,len:.10,mix:.25,tw:1.1}}[style]||{w:.026,inner:.45,len:0,mix:0};
  // coverage builds the line up (denser, a touch wider); a minimum on-screen width keeps it a line, not a grey haze
  const propW=ew*P.w*scale*(1-.18*hooded),floorW=lashMinWidth(W,1.1)*scale,smallEye=clamp(ew/Math.max(.1,floorW/P.w/scale)/1.0,0,1),width=Math.max(propW,Math.min(floorW,propW*1.5))*(1+.30*Math.max(0,(.7-sharpness)/.7))*(.80+.40*covK),texK=clamp(Number(s.texture??85)/100,0,1);
  const lid=u=>v47SmoothEyeCurve(G,G.upper,clamp(u,0,1)),thick=u=>width*(P.inner+(1-P.inner)*Math.pow(clamp((1-u)/.75,0,1),1.2));
  // Liners without a wing: shorter than 100% starts further out; longer adds a soft tail.
  const uIn=(style==='natural'?.93:.975)*(P.len===0?Math.min(1,.30+.70*extension):1),N=40,top=[],bot=[];
  for(let i=0;i<=N;i++){const u=uIn*(1-i/N);top.push(G.at(u,lid(u)+thick(u)));bot.push(G.at(u,lid(u)-width*.35));}
  let wing=null;const L0=ew*(P.len>0?P.len*extension:.34*Math.max(0,extension-1)+(Math.abs(bend)>.02?.05+.20*Math.abs(bend):0))*(1+.12*hooded);
  if(L0>ew*.015){
   const O=G.at(0,lid(0)),Lp=G.at(.32,v47SmoothEyeCurve(G,lower,.32)),Lo=G.at(0,v47SmoothEyeCurve(G,lower,0));
   const dLow=norm({x:Lo.x-Lp.x,y:Lo.y-Lp.y}),tail=pair(pxy(lm[BROWS[side].top[0]],W,H),pxy(lm[BROWS[side].bottom[4]],W,H)),dBrow=norm({x:tail.x-O.x,y:tail.y-O.y}),up={x:G.ux,y:G.uy};
   const mix=P.mix*(1-.25*hooded);
   let dir=mix>=0?norm({x:dLow.x*(1-mix)+dBrow.x*mix,y:dLow.y*(1-mix)+dBrow.y*mix}):norm({x:dLow.x-up.x*(-mix)*.6,y:dLow.y-up.y*(-mix)*.6});
   dir=norm({x:dir.x+up.x*bend*.65,y:dir.y+up.y*bend*.65});
   // V4.38: angle measured in THIS eye's own frame (outward along the eye, up toward the brow), limited to
   // −8°…+32° (+ the curve slider). A tilted or lowered head no longer sends the wing up into the brow.
   {const out={x:-G.tx,y:-G.ty},a=Math.atan2(dir.x*up.x+dir.y*up.y,dir.x*out.x+dir.y*out.y),lim=(32+18*Math.max(0,bend))*Math.PI/180,b=clamp(a,-(8+16*Math.max(0,-bend))*Math.PI/180,lim);dir={x:out.x*Math.cos(b)+up.x*Math.sin(b),y:out.y*Math.cos(b)+up.y*Math.sin(b)};}
   // A tapered flick: full liner thickness (×tw) at the outer corner, narrowing to a point; its top edge
   // joins the liner's top edge smoothly instead of forming a filled flag.
   // V4.38: length is limited by THIS eye (never more than ~95% of its width), not by how close the brow
   // tail happens to be – low or short brows blocked the slider on some faces.
   const L=Math.min(L0,ew*.95,Math.max(length(O,tail)*1.05,ew*.55)),base=G.at(0,lid(0)-width*.15);let n={x:-dir.y,y:dir.x};if(n.x*up.x+n.y*up.y<0)n={x:-n.x,y:-n.y};
   const t0=thick(0)*P.tw,edgeTop=[],edgeBot=[];
   for(let i=0;i<=16;i++){const t=i/16,lift=L*.035*Math.sin(Math.PI*t)*(P.mix>=0?1:-1),cx=O.x+dir.x*L*t+n.x*lift,cy=O.y+dir.y*L*t+n.y*lift,hw=t0*Math.pow(1-t,1.15);edgeTop.push({x:cx+n.x*hw,y:cy+n.y*hw});edgeBot.push({x:cx-n.x*hw*.25,y:cy-n.y*hw*.25});}
   const uw=.12,join=G.at(uw,lid(uw)+thick(uw)),back=G.at(uw,lid(uw)-width*.35);
   wing={join,edgeTop,edgeBot,base,back,tip:edgeTop[16]};
  }
  const extra=style==='inner'?[G.at(1.14,lid(1)-ew*.05),G.at(1.0,lid(1)+width*.6)]:[];
  const all=[...top,...bot,...extra,...(wing?[...wing.edgeTop,...wing.edgeBot,wing.join]:[])],bb=boundsPx(all,W,H,ew*.05+width*2);if(!bb)continue;
  maskPatch(c,W,H,bb,m=>{
   // the wing may pass the face outline toward the temple (turned faces); hair is still protected below
   m.save();{const rp=faceRegionPoints(face,W,H),rc=rp.reduce((a,p)=>({x:a.x+p.x/rp.length,y:a.y+p.y/rp.length}),{x:0,y:0});m.beginPath();pathSmoothClosed(m,rp.map(p=>({x:rc.x+(p.x-rc.x)*1.35,y:rc.y+(p.y-rc.y)*1.35})));m.clip();}m.fillStyle='#fff';
   m.beginPath();m.moveTo(top[0].x,top[0].y);for(const q of top)m.lineTo(q.x,q.y);for(let i=bot.length-1;i>=0;i--)m.lineTo(bot[i].x,bot[i].y);m.closePath();m.fill();
   if(wing){m.beginPath();m.moveTo(wing.join.x,wing.join.y);const e0=wing.edgeTop[0],e1=wing.edgeTop[3];m.quadraticCurveTo(e0.x,e0.y,e1.x,e1.y);for(let i=4;i<wing.edgeTop.length;i++)m.lineTo(wing.edgeTop[i].x,wing.edgeTop[i].y);for(let i=wing.edgeBot.length-1;i>=0;i--)m.lineTo(wing.edgeBot[i].x,wing.edgeBot[i].y);m.lineTo(wing.base.x,wing.base.y);m.lineTo(wing.back.x,wing.back.y);m.closePath();m.fill();}
   if(extra.length){const p=G.at(.96,lid(.96)-width*.3);m.beginPath();m.moveTo(top[0].x,top[0].y);m.lineTo(extra[1].x,extra[1].y);m.lineTo(extra[0].x,extra[0].y);m.lineTo(p.x,p.y);m.closePath();m.fill();}
   m.restore();m.save();m.globalCompositeOperation='destination-out';m.beginPath();pathPoly(m,points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H));m.fillStyle='#fff';m.fill();m.restore();
  },{face,protectOcclusion:true,hairOnly:true,cosmetic:{...s,sheer:0,coverage:100},color:s.color,mode:'ink',noLift:true,strength:Math.min(1,Math.pow(s.intensity/100,.6)*1.12)*(.62+.38*smallEye)*clamp((1-.62*sheerK)/(1-.62*.4),.3,1.15),feather:ew*.0015,photoBlur:Math.max(.18+.35*(1-sharpness),photoMatchBlur(face,W,.25+.60*(1-sharpness))*(.45+.85*softK))+ew*.09*Math.max(0,softK-.65),inkBoost:.6+.8*covK,inkKeep:clamp(.182+(texK-.85)*.95,.02,.34)});
 }
}
function v4QuadraticPoint(a,b,c,t){const q=1-t;return {x:q*q*a.x+2*q*t*b.x+t*t*c.x,y:q*q*a.y+2*q*t*b.y+t*t*c.y};}
// BEGIN V4.5 NATURAL LASHES
// Curves start on the photographed upper lid. Pigment visibility adapts gently
// to original-source eyelid light; it never creates a heavier false-lash band.

function v45LashNoise(index,seed=0){const n=Math.sin((index+1)*12.9898+seed*7.233)*43758.5453;return n-Math.floor(n);}
function v47SmoothEyeCurve(G,curve,u){
 const ps=curve.map(p=>G.project(p)).sort((a,b)=>a.u-b.u);
 if(u<=ps[0].u)return ps[0].v;if(u>=ps.at(-1).u)return ps.at(-1).v;
 for(let i=1;i<ps.length;i++)if(u<=ps[i].u){
  const a=ps[i-1],b=ps[i],span=b.u-a.u;if(span<1e-5)return b.v;
  const p=ps[Math.max(0,i-2)],q=ps[Math.min(ps.length-1,i+1)],t=(u-a.u)/span;
  const da=(b.v-p.v)/Math.max(1e-5,b.u-p.u)*span,db=(q.v-a.v)/Math.max(1e-5,q.u-a.u)*span;
  const v=(2*t*t*t-3*t*t+1)*a.v+(t*t*t-2*t*t+t)*da+(-2*t*t*t+3*t*t)*b.v+(t*t*t-t*t)*db;
  return clamp(v,Math.min(a.v,b.v)-G.width*.007,Math.max(a.v,b.v)+G.width*.007);
 }return 0;
}
function v47CubicPoint(a,b,c,d,t){const q=1-t;return {x:q*q*q*a.x+3*q*q*t*b.x+3*q*t*t*c.x+t*t*t*d.x,y:q*q*q*a.y+3*q*q*t*b.y+3*q*t*t*c.y+t*t*t*d.y};}
// Visible mascara and extension fibers. The lower lid never depends on how
// wide the eye is open; all dimensions remain tied to original-source geometry.
// V4.23: on a frontal photo the upper lashes point toward the camera, so only a short,
// foreshortened part of each hair is visible above the lid. Full "profile" lengths looked drawn on.
// V4.63: Mi Studio and classic lash styles were ~12–18% of the eye width – a thick liner, not lashes. Real strip lashes
// seen from the front reach ~25–35%, so these styles are drawn 1.4× longer (still capped below the brow).
const LASH_REAL=1.4,LASH_MAX_REACH=.44;
// V4.28 one-tap fit: lashes are sized from THIS eye, not from a fixed template. A narrow / hooded
// eye gets a shorter, denser fringe (long strands look glued on there); a wide-open eye may carry
// longer lashes. Very small eyes in the preview get slightly thicker strands so they stay readable.
// Smallest hair width, in preview pixels, that still reads as a lash (export scales it up).
function lashMinWidth(W,px){return px*W/(state.previewW||W);}
// V4.89 a lash hair must stay visible on the phone preview (~1 screen pixel), but in the saved full-size photo that
// floor used to grow with the photo and turned every hair into a 3–4 px black stick. Above the preview size it now
// grows much more slowly, so the saved photo keeps fine, soft hairs.
function lashHairFloor(W,px){const k=W/(state.previewW||W);return px*(k>1?Math.pow(k,.45):k);}
function lashFit(face,side,W,H,G){
 const lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H);
 let open=0;for(const u of [.35,.5,.65])open+=(v47SmoothEyeCurve(G,G.upper,u)-v47SmoothEyeCurve(G,lower,u))/G.width/3;
 const previewW=G.width*(state.previewW||W)/W,narrow=clamp((.30-open)/.12,0,1),wide=clamp((open-.36)/.10,0,1);
 return {open,len:(1-.20*narrow)*(1+.08*wide),dens:1+.18*narrow,thick:clamp(34/Math.max(1,previewW),1,1.6)};
}
const V45_LASH_PROFILES={
 natural:{count:42,height:.27,width:.011,spread:1.32,curl:.70,lower:.082},
 length:{count:44,height:.32,width:.011,spread:1.38,curl:.74,lower:.115},
 volume:{count:56,height:.28,width:.011,spread:1.30,curl:.72,lower:.105},
 curl:{count:27,height:.235,width:.0115,spread:.90,curl:.95,lower:.102},
 cluster:{count:10,height:.280,width:.013,spread:1.02,curl:.73,cluster:3,lower:.142},
 outer:{count:44,height:.31,width:.0115,spread:1.48,curl:.74,outer:true,lower:.112},
 korean:{count:10,height:.235,width:.0105,spread:.86,curl:.76,cluster:3,lower:.125},
 western:{count:34,height:.260,width:.014,spread:1.22,curl:.79,outer:true,lower:.120},
 mascara:{count:46,height:.26,width:.0115,spread:1.28,curl:.76,lower:.104,mascara:true},
 wispy:{count:13,height:.275,width:.0105,spread:1.10,curl:.74,cluster:3,wispy:true,lower:.128},
 doll:{count:13,height:.275,width:.012,spread:.88,curl:.86,cluster:3,doll:true,lower:.155},
 fox:{count:12,height:.270,width:.012,spread:1.48,curl:.62,cluster:3,outer:true,fox:true,lower:.118},
 wet:{count:11,height:.255,width:.014,spread:.94,curl:.70,cluster:3,wet:true,lower:.138},
 manga:{count:8,height:.315,width:.0135,spread:1.02,curl:.82,cluster:4,manga:true,lower:.172}
};
// Additional profiles share the existing eye-aligned renderer and independent lower-lid controls.
Object.assign(V45_LASH_PROFILES,{"roseDoll":{"count":14,"height":0.29,"width":0.011,"spread":1.02,"curl":0.88,"cluster":3,"doll":true,"wispy":true,"lower":0.15},"bronzeCat":{"count":19,"height":0.275,"width":0.0125,"spread":1.34,"curl":0.77,"cluster":3,"outer":true,"wispy":true,"lower":0.106}});
const V413_LASH_DEFAULTS={"roseDoll":{"style":"roseDoll","color":"#241a1c","length":111,"curl":84,"density":104,"thickness":96,"mascara":88,"upperIntensity":100,"lower":82,"lowerStyle":"spikes","lowerLength":118,"lowerDensity":100,"lowerCurl":69,"lowerThickness":94},"bronzeCat":{"style":"bronzeCat","color":"#211b19","length":109,"curl":76,"density":111,"thickness":107,"mascara":93,"upperIntensity":100,"lower":43,"lowerStyle":"delicate","lowerLength":92,"lowerDensity":80,"lowerCurl":56,"lowerThickness":83}};
// BEGIN MI STUDIO INTEGRATION
const LASH_STUDIO_STYLES=[
    { id: 'studioAngel', name: 'Mi thiên thần', note: 'Sợi đều, dài vừa, cong nhẹ. Nhìn tự nhiên, hợp mắt tròn.',
      len: [[0,.42],[.3,.72],[.62,1],[1,.8]], sw: [-22,56,1.1], dens: 1, thick: 1, curl: 0, vr: .12, jit: 6,
      low: { len: [[0,.25],[.45,.65],[1,.75]], dens: .55, sw: [-22,42], from: .16, to: .98 } },
    { id: 'studioBunny', name: 'Mi thỏ', note: 'Mi giữa dài nhất, mi dưới rõ. Mắt trông to và hiền.',
      len: [[0,.5],[.3,.86],[.55,1],[.82,.9],[1,.62]], sw: [-16,44,1], dens: 1.05, thick: 1, curl: .12, vr: .1, jit: 5,
      low: { len: [[0,.35],[.5,.85],[1,.8]], dens: .9, sw: [-24,38], from: .1, to: .98 } },
    { id: 'studioFox', name: 'Mi cáo', note: 'Ngắn ở đầu mắt, dài dần về đuôi. Mắt trông xếch và sắc.',
      len: [[0,.26],[.35,.48],[.7,.84],[1,1]], sw: [-14,70,1.4], dens: .95, thick: 1, curl: .18, vr: .1, jit: 5,
      low: { len: [[0,.3],[1,.85]], dens: .4, sw: [0,48], from: .42, to: 1 } },
    { id: 'studioDoll', name: 'Mi búp bê', note: 'Dài và rậm ở giữa, cong mạnh. Mắt trông tròn và to.',
      len: [[0,.55],[.25,.92],[.5,1],[.8,.9],[1,.68]], sw: [-30,58,1.2], dens: 1.25, thick: .92, curl: .22, vr: .08, jit: 5,
      low: { len: [[0,.4],[.5,.85],[1,.7]], dens: .95, sw: [-26,36], from: .08, to: .98 } },
    { id: 'studioKatun', name: 'Mi katun', note: 'Sợi thưa, dài ngắn xen kẽ, nhìn như mi vẽ hoạt hình.',
      len: [[0,.5],[.4,.9],[1,1]], sw: [-20,66,1], dens: .4, thick: 1.7, curl: -.05, vr: .08, jit: 5, alt: [1,.6,.85,.5],
      low: { len: [[0,.5],[.5,1],[1,.9]], dens: .5, sw: [-18,34], from: .06, to: .96, alt: [1,.55] } },
    { id: 'studioWispy', name: 'Mi cụm', note: 'Từng cụm nhọn xòe ra như mi nối wispy. Nhẹ và có khối.',
      len: [[0,.45],[.4,.85],[.75,1],[1,.8]], sw: [-24,62,1.1], dens: 1, thick: .9, curl: .1, vr: .1, jit: 3, cluster: 4,
      low: { len: [[0,.3],[.5,.65],[1,.7]], dens: .4, sw: [-20,40], from: .18, to: .98 } },
    { id: 'studioNatural', name: 'Mi tự nhiên', note: 'Ngắn, mảnh, mọc dày đều. Chỉ làm mắt rõ nét hơn.',
      len: [[0,.38],[.5,.64],[1,.7]], sw: [-20,42,1], dens: 1.0, thick: .78, curl: -.05, vr: .16, jit: 7,
      low: { len: [[0,.3],[.5,.55],[1,.55]], dens: .5, sw: [-18,32], from: .2, to: .96 } },
    { id: 'studioUnder', name: 'Mi dưới nổi', note: 'Mi trên nhẹ, mi dưới dài và rõ. Mắt sâu và có thần.',
      len: [[0,.34],[.5,.58],[1,.7]], sw: [-20,44,1], dens: 1, thick: .85, curl: 0, vr: .12, jit: 6, lowBoost: 1.35,
      low: { len: [[0,.5],[.45,1],[1,.95]], dens: 1.25, sw: [-30,36], from: .04, to: .98 } }
  ];
// Mi Studio profiles retain their original length envelopes, fan angles and tufts.
// Studio runs from inner to outer corner; the photo frame runs outer to inner.
const LASH_STUDIO_BY_ID=Object.fromEntries(LASH_STUDIO_STYLES.map((style,i)=>{
 style.i=i;V4_LAYOUTS.lashes[style.id]=style.name;return [style.id,style];
}));
const LASH_STUDIO_DEFAULTS={color:'#221a18',intensity:30,upperIntensity:100,lower:48,length:100,density:100,curl:60,thickness:95,lowerLength:95,lowerDensity:90,lowerCurl:35,lowerThickness:90,lowerStyle:'follow',mascara:88};
// V4.43: lower lashes were too short/fine to show at default settings on phone-size eyes.
// V4.57: the V4.43 boost made lower lashes long even sticks ("spider legs"); real lower lashes are short and fine.
const LOWER_LASH_LEN=1.12,LOWER_LASH_THICK=1.0;// V4.64: a little clearer again
function studioLashRandom(seed){
 return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
}
function studioLashProfile(profile,t){
 if(t<=profile[0][0])return profile[0][1];
 for(let i=1;i<profile.length;i++)if(t<=profile[i][0]){const a=profile[i-1],b=profile[i];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]);}
 return profile.at(-1)[1];
}
// BEGIN V4.29 LASH TEMPLATES ("mẫu mi")
// Designed like false-lash strips: fine base hairs plus pointed spikes whose hairs start apart on
// the lid and MEET at one tip (the wedge shape of real lash clusters), a soft wing past the outer
// corner, and lower lashes as separate little ticks. Every size is a fraction of this eye's width
// and follows this eye's own lid curve, so one template fits round, narrow, hooded or tilted eyes.
const LASH_TEMPLATES=[
 {id:'tplCluster',name:'Mẫu · Mi giả cụm',note:'Từng cụm 2–3 sợi chụm nhọn ở ngọn, dài ngắn xen kẽ, như mi giả nối cụm. Mắt rõ, có chiều sâu mà vẫn tơi.',lowDefault:55,
  tpl:{n:7,len:[[0,.06],[.5,.09],[1,.10]],fan:[-16,58,1.15],curl:.55,thick:.8,cross:4,clump:0,
   spikes:{n:17,hairs:[2,3,3],spread:1.45,len:[[0,.14],[.3,.24],[.65,.31],[1,.30]],alt:[1,.70,.88,.62,.95,.74],from:.05,to:.99},
   low:{n:10,hairs:2,len:[[0,.06],[.5,.12],[1,.12]],fan:[-18,40],from:.12,to:.96}}},
 {id:'tplClusterBold',name:'Mẫu · Mi giả cụm dày',note:'Cụm 3–4 sợi dày và đen, dài vút ra đuôi. Hiệu ứng mi giả rõ như chụp kỷ yếu, cưới.',lowDefault:62,
  tpl:{n:9,len:[[0,.07],[.5,.11],[1,.12]],fan:[-14,64,1.2],curl:.58,thick:.95,cross:5,clump:0,beyond:.03,
   spikes:{n:19,hairs:[3,3,4],spread:1.55,len:[[0,.16],[.3,.27],[.65,.34],[1,.35]],alt:[1,.74,.92,.68],from:.05,to:1.02},
   low:{n:11,hairs:3,len:[[0,.07],[.5,.14],[1,.13]],fan:[-18,42],from:.12,to:.96}}},
 {id:'tplNatural',name:'Mẫu · Tự nhiên tơi',note:'Sợi mảnh, tơi đều như vừa chuốt mascara. Hợp mọi dáng mắt, đi làm hằng ngày.',lowDefault:34,
  tpl:{n:46,len:[[0,.055],[.15,.12],[.35,.185],[.6,.225],[.85,.24],[1,.20]],fan:[-14,52,1.15],curl:.5,thick:1,cross:5,clump:.30,
   low:{n:14,hairs:2,len:[[0,.065],[.5,.115],[1,.125]],fan:[-16,34],from:.12,to:.95}}},
 {id:'tplWispy',name:'Mẫu · Wispy tia nhọn',note:'Các tia nhọn dài xen sợi ngắn, tơi mà có khối. Mắt to và sắc nhưng vẫn nhẹ.',lowDefault:46,
  tpl:{n:52,len:[[0,.09],[.3,.17],[.7,.22],[1,.20]],fan:[-16,64,1.2],curl:.5,thick:.95,cross:5,clump:.25,
   spikes:{n:10,hairs:3,len:[[0,.16],[.3,.27],[.6,.33],[.85,.36],[1,.33]],from:.07,to:.99},
   low:{n:9,hairs:2,len:[[0,.06],[.5,.11],[1,.12]],fan:[-18,40],from:.14,to:.96}}},
 {id:'tplFox',name:'Mẫu · Cáo kéo đuôi',note:'Ngắn ở đầu mắt, dài và vút dần ra đuôi. Mắt dài, xếch nhẹ; hợp mặt tròn.',lowDefault:30,
  tpl:{n:38,len:[[0,.07],[.4,.13],[.75,.22],[1,.27],[1.1,.24]],fan:[-6,72,1.5],curl:.42,thick:1,cross:4,clump:.25,beyond:.07,
   spikes:{n:7,hairs:3,len:[[.3,.16],[.6,.27],[.85,.38],[1.08,.44]],from:.30,to:1.08},
   low:{n:10,hairs:2,len:[[0,.065],[.4,.095],[1,.13]],fan:[-8,46],from:.22,to:.99}}},
 {id:'tplDoll',name:'Mẫu · Búp bê mắt tròn',note:'Dài nhất ở giữa mắt, cong đứng. Mắt mở to tròn; hợp mắt nhỏ hoặc mắt một mí.',lowDefault:62,
  tpl:{n:44,len:[[0,.13],[.25,.24],[.5,.30],[.75,.26],[1,.17]],fan:[-24,40,1],curl:.62,thick:1,cross:4,clump:.25,
   spikes:{n:9,hairs:3,len:[[0,.18],[.25,.30],[.5,.36],[.75,.32],[1,.20]],from:.08,to:.94},
   low:{n:11,hairs:2,len:[[0,.07],[.5,.13],[1,.10]],fan:[-22,30],from:.10,to:.94}}},
 {id:'tplManga',name:'Mẫu · Manga cụm thưa',note:'Cụm nhọn thưa, dài ngắn xen kẽ; mi dưới thành từng tia. Phong cách châu Á / anime.',lowDefault:66,
  tpl:{n:20,len:[[0,.07],[.5,.12],[1,.12]],fan:[-18,58,1.1],curl:.45,thick:.9,cross:4,clump:0,
   spikes:{n:9,hairs:3,spread:1.25,len:[[0,.20],[.5,.33],[1,.31]],alt:[1,.70],from:.07,to:.98},
   low:{n:9,hairs:2,len:[[0,.07],[.5,.12],[1,.12]],fan:[-20,44],from:.14,to:.96}}},
 {id:'tplVolume',name:'Mẫu · Dày quyến rũ',note:'Rất nhiều sợi đan chéo, dày và đen như mi giả nguyên dải. Hợp tiệc tối, chụp ảnh.',lowDefault:40,
  tpl:{n:66,len:[[0,.12],[.3,.24],[.65,.31],[1,.28]],fan:[-12,60,1.2],curl:.55,thick:1.2,cross:13,clump:.38,beyond:.03,
   low:{n:16,hairs:1,len:[[0,.04],[.5,.08],[1,.09]],fan:[-18,38],from:.12,to:.96}}}
];
function lashTemplateDefaults(style){const t=LASH_STUDIO_BY_ID[style];return t?.tpl?{color:'#17120f',intensity:30,upperIntensity:100,mascara:92,lower:t.lowDefault,length:100,density:100,curl:60,thickness:100,lowerLength:100,lowerDensity:100,lowerCurl:40,lowerThickness:100,lowerStyle:'follow',eyePop:70}:{};}
// V4.90 selective-mascara plan of each lash set: where the coated accent spikes sit (and how long), and how long the
// bare hairs between them are. Longest spikes: mid-eye for round/doll sets, outer third for fox/wispy; the inner
// corner (< ~18%) never gets a spike.
const LASH_ACCENTS={
 tplCluster:{n:9,hairs:[2,3,3],from:.20,to:.99,rhythm:[1,.64,.86,.58,.95,.70,.90]},
 tplClusterBold:{n:11,hairs:[3,3,4],from:.18,to:1.02,rhythm:[1,.70,.90,.62,.96,.74]},
 tplNatural:{n:6,hairs:[2,2,3],from:.24,to:.96,lenK:1.12,rhythm:[1,.80,.92,.76,.98,.84],bare:44},
 tplWispy:{n:8,hairs:[2,3,3],from:.20,to:.99,rhythm:[.86,.62,1,.70,.92,.58,.98,.74]},
 tplFox:{n:7,hairs:[2,3,3],from:.34,to:1.08,rhythm:[.80,.62,.92,.70,1,.84,.96]},
 tplDoll:{n:8,hairs:[2,3,3],from:.18,to:.94,rhythm:[.84,.64,.96,.72,1,.66,.90,.70]},
 tplManga:{n:9,hairs:[3,3,4],from:.18,to:.98,rhythm:[1,.60,.84,.56,.96,.66,.90]},
 tplVolume:{n:11,hairs:[3,3,4],from:.18,to:.99,lenK:1.08,rhythm:[1,.72,.90,.66,.96,.78],bare:64}
};
function lashAccentPlan(T){
 const id=Object.keys(LASH_STUDIO_BY_ID).find(k=>LASH_STUDIO_BY_ID[k].tpl===T),P=LASH_ACCENTS[id]||{n:8,hairs:[2,3,3],from:.2,to:.98,rhythm:[1,.66,.88,.6,.95,.72]};
 const S=T.spikes,lenK=P.lenK||1,bareLen=S?S.len.map(([t,v])=>[t,v*.66]):T.len.map(([t,v])=>[t,v*1.06]);
 return {n:P.n,hairs:P.hairs,from:Math.max(P.from,S?.from||0),to:P.to,spread:S?.spread||1,rhythm:P.rhythm,len:(S?S.len:T.len).map(([t,v])=>[t,v*(S?1.03:1.18)*lenK]),bareLen,bare:P.bare||Math.max(T.n,46)};
}
function lashTemplateStrands(G,lowerCurve,setting,sty,sourceWidth=G.width,sideSeed=0){
 const T=sty.tpl,W=G.width,frac=(key,fb,min,max)=>clamp(Number(setting[key]??fb)/100,min,max),rng=studioLashRandom(9001+sty.i*7919+sideSeed*131),strands=[];
 const dark=frac('mascara',90,0,1),upperAmount=frac('upperIntensity',100,0,1),lowerAmount=frac('lower',100,0,1);
 const turnLen=Number(setting.turnLen)||1,lenK=frac('length',100,.5,1.8)*turnLen*1.12,/* V5.18 a little longer */densK=frac('density',100,.4,1.8),thickK=frac('thickness',100,.5,1.8)*(.78+.22*dark),curlK=clamp(frac('curl',60,0,1)/.6,.3,1.5),px=setting.minPx||0,minW=0;
 const mix=(a,b,t)=>a+(b-a)*t,deg=Math.PI/180;
 // Local frame: x runs from the tear duct (0) to the outer corner (W), y is up toward the brow.
 // Past the outer corner the lash line continues as a soft upward wing.
 const lidY=(curve,t)=>t<=1?v47SmoothEyeCurve(G,curve,1-clamp(t,0,1)):v47SmoothEyeCurve(G,curve,0)+(t-1)*W*(curve===G.upper?.30:.05);
 const lidAngle=(curve,t)=>{const a=Math.max(t-.02,0),b=Math.min(t+.02,1.3);return Math.atan2(lidY(curve,b)-lidY(curve,a),W*(b-a));};
 const toImage=q=>G.at(1-q.x/W,q.y);
 // One hair: starts leaning (deg0) and relaxes toward the tip (deg1) – the curl of a real lash.
 const hair=(x,y,deg0,deg1,len,dir)=>{const pts=[{x,y}],steps=14,ds=len/steps;for(let k=1;k<=steps;k++){const s=(k-.5)/steps,a=(deg0+(deg1-deg0)*Math.pow(s,1.6))*deg;x+=Math.sin(a)*ds;y+=dir*Math.cos(a)*ds;pts.push({x,y});}return pts;};
 const push=(pts,width,alpha,lower,len,taper,band=true)=>{const rp=pts.map(toImage);strands.push({root:rp[0],p:rp[0],control:rp[4],c1:rp[4],c2:rp[9],tip:rp[14],width:Math.max(width,minW),alpha:clamp(alpha*(.45+.55*dark),0,1),u:clamp(1-pts[0].x/W,0,1),height:len,lower,ribbonPoints:rp,taper,band});};
 const cap=(t,y,len)=>Math.min(len,W*.46*turnLen,Math.max(W*.08*turnLen,(v47SmoothEyeCurve(G,G.brow,1-clamp(t,0,1))-y)*.86));
 const slots=(n,a,b,pairChance,random=rng)=>{const gaps=Array.from({length:n},()=>{const g=.6+random()*.8;return random()<pairChance?g*.45:g;}),total=gaps.reduce((x,y)=>x+y,0);let acc=0;return gaps.map(g=>{const mid=acc+g/2;acc+=g;return a+(b-a)*mid/total;});};
 if(upperAmount>0){
  const fanAt=t=>mix(T.fan[0],T.fan[1],Math.pow(clamp(t,0,1),T.fan[2]||1))+(t>1?(t-1)*70:0);
  // V4.78 the inner corner is floored: following the steep lid there laid the lashes flat toward the tear duct (the "fan")
  const curlMin=(15+16*T.curl*curlK),curlVar=d=>.75+.5*(Math.abs(Math.sin(d*12.9898)*43758.5453)%1),rootDeg=t=>Math.max(-24,fanAt(t)-lidAngle(G.upper,t)/deg*.55),bend=d=>{const b=(17+33*T.curl*curlK)*Math.tanh(d/18);return Math.sign(d||1)*Math.max(Math.abs(b),curlMin*curlVar(d));},startDeg=d=>Math.max(-34,d+bend(d)*.45),tipDeg=d=>d-bend(d)*.55;
  const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a),0,1);return k*k*(3-2*k);};
  // V4.90 SELECTIVE MASCARA – how lash artists actually do (and draw) it: the brush coats only a few hairs and pulls them
  // into accent spikes set in an uneven long–short–medium rhythm; the hairs between them stay BARE – fine, lighter,
  // loose and crossing – and the inner corner stays almost bare. The bare hairs are what make lashes look fluffy;
  // the few spikes are what make them read. (Coating every hair the same is what turns lashes into a comb.)
  const A=lashAccentPlan(T),bareA=.40+.42*dark;
  // 1. accent spikes
  {const n=Math.max(2,Math.round(A.n*Math.pow(densK,.6))),gap=(A.to-A.from)/n,rhythm=A.rhythm;
   for(let j=0;j<n;j++){
    const t=A.from+gap*(j+.5)+(rng()-.5)*gap*.55,y0=lidY(G.upper,t)+W*.004,d0=rootDeg(t)+(rng()-.5)*10;
    const len=cap(t,y0,W*studioLashProfile(A.len,t)*lenK*(.30+.70*rhythm[j%rhythm.length])*(.93+rng()*.14)),k=A.hairs[Math.floor(rng()*A.hairs.length)];
    const centre=hair(t*W,y0,startDeg(d0),tipDeg(d0),len,1);
    for(let m=0;m<k;m++){
     const off=(m-(k-1)/2)*W*.0060*A.spread,dy=lidY(G.upper,t+off/W)-lidY(G.upper,t),dj=(rng()-.5)*8,lj=len*(m===Math.floor(k/2)?1:.80+rng()*.16);
     const own=hair(t*W+off,y0+dy,startDeg(d0+dj),tipDeg(d0+dj),lj,1);
     // mascara pulls the coated hairs together toward the tip; the very tip frays a little
     const pts=own.map((q,i)=>{const s2=i/14,pull=s2<.78?Math.pow(s2/.78,1.3)*.58:.58-(s2-.78)/.22*.26,c=centre[Math.min(14,Math.round(i*lj/len))]||centre[14];return {x:q.x+(c.x-q.x)*pull,y:q.y+(c.y-q.y)*pull};});
     push(pts,Math.max(W*(m===Math.floor(k/2)?.0064:.0052),px*(m===Math.floor(k/2)?.60:.50))*thickK,upperAmount*(m===Math.floor(k/2)?1:.86),false,lj,.92,false);
    }
   }
  }
  // 2. bare hairs: many, fine, lighter, each with its own length, lean and curl; sparse and short in the inner corner
  const n=Math.max(10,Math.min(Math.round(A.bare*densK*.98),Math.max(10,Math.floor(sourceWidth*.9)))),hi=.985+(T.beyond||0),roots=slots(n,.05,hi,.22).map(r=>.05+(hi-.05)*(1-Math.pow(1-(r-.05)/(hi-.05),1.35))),fine=[];
  for(let i=0;i<n;i++){
   const t=roots[i],y0=lidY(G.upper,t)+W*.003,d0=rootDeg(t)+(rng()-.5)*2*Math.max(7,T.cross||5),inner=.5+.5*smooth(.04,.26,t);
   const len=cap(t,y0,W*studioLashProfile(A.bareLen,t)*lenK*inner*(1+(rng()-.5)*.36)*(rng()<.15?.7:1));
   const cv=.6+rng()*.8,b=bend(d0)*cv;
   fine.push({pts:hair(t*W,y0,Math.max(-34,d0+b*.45),d0-b*.55,len,1),len,t,a:bareA*(.72+rng()*.46)*(.6+.4*inner),width:Math.max(W*.0053,px*.50)*T.thick*thickK*(.85+rng()*.3)});
  }
  // a little natural clumping between bare neighbours (pairs, loosely) – never the comb of identical needles
  // V4.93 more hairs are joined by the mascara: pairs and threes, tips pulled together firmly
  // V5.19 MASCARA GATHERS THE LASHES: nearly every hair is pulled into a pointed clump of 2–5 (more mascara = more and
  // tighter clumps), so the row reads as defined spikes with clear gaps between them – the sparse, airy look of a
  // well-mascaraed lash line – instead of a dense, even fringe of loose hairs. A few hairs stay single.
  {const gK=clamp(dark,0,1),wantClump=.45+.5*gK;
   for(let i=0;i<fine.length;){const r0=rng();let size=1;if(r0<wantClump+.08){const r1=rng();size=r1<.25?2:r1<.60?3:r1<.88?4:5;}
    const grp=fine.slice(i,i+size);i+=size;if(grp.length<2)continue;
    const lead=grp.reduce((a,f)=>f.len>a.len?f:a,grp[0]),mx=grp.reduce((a,f)=>a+f.pts[14].x,0)/grp.length,my=grp.reduce((a,f)=>a+f.pts[14].y,0)/grp.length,tx=mx*.5+lead.pts[14].x*.5,ty=my*.5+lead.pts[14].y*.5,pull=(.70+.22*gK)*(.90+.20*rng());
    for(const f of grp){const dx=(tx-f.pts[14].x)*pull,dy=(ty-f.pts[14].y)*pull;f.pts=f.pts.map((q,k)=>{const w=Math.pow(k/14,1.2);return {x:q.x+dx*w,y:q.y+dy*w};});f.a*=1.12;}}}
  for(const f of fine)push(f.pts,f.width,upperAmount*clamp(f.a,0,1),false,f.len,1.15);
  // 3. the root: short dense hairs that make the lash line read as one dark line, fading into the bare hairs above
  const nb=Math.round(n*.5);for(const t of slots(nb,.06,.97+(T.beyond||0),.1)){const y0=lidY(G.upper,t)+W*.002,d0=rootDeg(t)+(rng()-.5)*24,len=cap(t,y0,W*studioLashProfile(A.bareLen,t)*lenK*(.32+rng()*.26)*(.6+.4*smooth(.04,.22,t)));
   push(hair(t*W,y0,startDeg(d0),tipDeg(d0),len,1),Math.max(W*.0048,px*.46)*thickK*(.85+rng()*.3),upperAmount*.80*clamp((t-.02)/.08,.45,1),false,len,.95);}
 }
 if(lowerAmount>0&&T.low){
  // Lower lashes use their own random stream: changing upper-lash sliders no longer reshuffles the lower row.
  const rng=studioLashRandom(9001+sty.i*7919+sideSeed*131+52711);
  const L=T.low,mode=setting.lowerStyle||'follow',delicate=mode==='delicate',defined=mode==='defined',spiky=mode==='spikes'||mode==='clusters';
  // V4.94 THE LOWER ROW ANSWERS THE UPPER ROW – two curves designed together, as in professional work:
  //  • under each coated upper spike sits a small coated lower spike (same rhythm, same place along the eye), with a
  //    few single fine hairs between them – a sparse, soft upper row gets a sparse, soft lower row;
  //  • lower lengths follow the upper length profile at ~45% of the coated spikes (longest where the upper lashes are longest);
  //  • the lower fan mirrors the upper fan across the eye: where the upper lashes sweep out, the lower ones do too;
  //  • the lower row is always lighter than the upper row (its tone is capped below the upper one when drawn).
  const A=lashAccentPlan(T),fanUp=t=>mix(T.fan[0],T.fan[1],Math.pow(clamp(t,0,1),T.fan[2]||1)),lowFrom=Math.max(L.from,.17),lowTo=Math.min(L.to,.97);
  const lenL=LOWER_LASH_LEN*frac('lowerLength',100,.5,1.8)*(delicate?.9:defined?1.08:1),thickL=LOWER_LASH_THICK*frac('lowerThickness',100,.5,1.8)*(.82+.18*dark)*(delicate?.9:defined?1.25:1),curlL=frac('lowerCurl',40,0,1),densL=frac('lowerDensity',100,.4,1.8);
  const lowLen=t=>W*studioLashProfile(A.len,clamp(t,0,1))*.60*(.80+.30*t)*lenL*turnLen,lowDeg=t=>clamp(.55*.8*fanUp(t)+.45*mix(L.fan[0],L.fan[1],t),-20,50)+lidAngle(lowerCurve,t)/deg*.5;
  const groups=[];
  {const nA=Math.max(2,Math.round(A.n*Math.pow(densL,.6))),gap=(A.to-A.from)/nA;for(let j=0;j<nA;j++){const t=A.from+gap*(j+.5)+(rng()-.5)*gap*.4;if(t<lowFrom||t>lowTo)continue;groups.push({t,k:delicate?2:spiky?3:(rng()<.5?2:3),lenK:A.rhythm[j%A.rhythm.length]*(.92+rng()*.14),coat:1});}}
  {const nB=Math.max(2,Math.round(groups.length*(delicate?1.2:1.6)*densL));for(const t of slots(nB,lowFrom,lowTo,.05,rng))groups.push({t,k:rng()<.75?1:2,lenK:.74+rng()*.22,coat:.78});}
  for(const g of groups){
   const t=g.t,y0=lidY(lowerCurve,t)-W*.004,d0=lowDeg(t)+(rng()-.5)*8,len=lowLen(t)*g.lenK*(.9+rng()*.2),k=g.k;
   // curl: the tip leans outward (+) or straightens (−) around the 40% default
   const lc=Math.sign(d0||1)*(5+8*curlL),centre=hair(t*W,y0,d0,d0*(1-.14)+(curlL-.4)*55+lc,len,-1);
   for(let m=0;m<k;m++){
    const mid=m===Math.floor(k/2),off=(m-(k-1)/2)*W*.0066,dj=(rng()-.5)*9,lj=len*(mid?1:.80+rng()*.14),own=hair(t*W+off,y0+lidY(lowerCurve,t+off/W)-lidY(lowerCurve,t),d0+dj,(d0+dj)*(1-.14)+(curlL-.4)*55+lc,lj,-1);
    // coated hairs meet toward the tip (a little lower spike); single hairs stay loose
    const pts=k>1?own.map((q,i)=>{const s2=i/14,pull=Math.pow(s2,1.2)*.72,c=centre[Math.min(14,Math.round(i*lj/len))]||centre[14];return {x:q.x+(c.x-q.x)*pull,y:q.y+(c.y-q.y)*pull};}):own;
    push(pts,Math.max(W*(mid&&k>1?.0076:.0060),px*(mid&&k>1?.64:.52))*thickL,Math.pow(lowerAmount,.4)*g.coat*(.9+rng()*.1)*clamp((sourceWidth-36)/70,.3,1),true,lj*(.75+.25*clamp((sourceWidth-36)/70,0,1)),.62,false);
   }
  }
 }
 return strands;
}
// V4.29: templates are part of the Mi Studio family (same picker, thumbnails and controls) and are
// listed first. They use their own index range so the older styles keep their exact patterns.
LASH_TEMPLATES.forEach((style,k)=>{style.i=40+k;LASH_STUDIO_BY_ID[style.id]=style;});
{const old=Object.entries(V4_LAYOUTS.lashes);for(const [key]of old)delete V4_LAYOUTS.lashes[key];for(const style of LASH_TEMPLATES)V4_LAYOUTS.lashes[style.id]=style.name;for(const [key,label]of old)V4_LAYOUTS.lashes[key]=label;}
// END V4.29 LASH TEMPLATES
function studioLashStrands(G,lowerCurve,setting,sty,sourceWidth=G.width,sideSeed=0){
 if(sty.tpl)return lashTemplateStrands(G,lowerCurve,setting,sty,sourceWidth,sideSeed);
 const fraction=(key,fallback,min,max)=>clamp(Number(setting[key]??fallback)/100,min,max);
 const scale=G.width/374,seed=7*7919+sty.i*104729+sideSeed*1301,rng=studioLashRandom(seed),strands=[];
 const dark=fraction('mascara',90,0,1),upperAmount=fraction('upperIntensity',100,0,1),lowerAmount=fraction('lower',100,0,1);
 const minPx=setting.minPx||0,thickPx=Math.max(.12*26*.72*sty.thick*scale,minPx*.66)*fraction('thickness',100,.5,1.8)*(.72+.28*dark)/.97;
 const lenPx=10*8.4*scale*fraction('length',100,.5,1.8)*(Number(setting.turnLen)||1),curl=clamp(fraction('curl',60,0,1)+sty.curl,0,1);
 const dens=Math.max(4,Math.min(Math.round(44*fraction('density',100,.4,1.8)*sty.dens),Math.max(4,Math.floor(sourceWidth*.75))));
 const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a),0,1);return k*k*(3-2*k);};
 // t runs from the tear duct (0) to the outer corner (1). Hairs stay short next to the
 // tear duct and never run past either corner of the real eye.
 const cornerLen=t=>(.42+.58*smooth(0,.5,t))*(.88+.12*smooth(0,.12,1-t));
 // Uneven gaps with occasional close neighbours: real lashes do not sit on a comb grid.
 const rootSlots=(n,a,b,random,pairChance)=>{
  const gaps=Array.from({length:n},()=>{const g=.55+random()*.9;return random()<pairChance?g*.4:g;}),total=gaps.reduce((x,y)=>x+y,0);
  let acc=0;return gaps.map(g=>{const mid=acc+g/2;acc+=g;return a+(b-a)*mid/total;});
 };
 const frame=(curve,t,sy)=>{
  const u=1-t,v=v47SmoothEyeCurve(G,curve,u),lo=Math.max(0,u-.01),hi=Math.min(1,u+.01);
  const slope=(v47SmoothEyeCurve(G,curve,hi)-v47SmoothEyeCurve(G,curve,lo))/Math.max(.00001,G.width*(hi-lo));
  const m=Math.hypot(1,slope),tan={x:1/m,y:slope/m},n=sy<0?{x:tan.y,y:-tan.x}:{x:-tan.y,y:tan.x};
  return {p:{x:t*G.width,y:-v},tan,n};
 };
 const addStrand=(R,angle,len,width,curve,tipAngle,sy,alpha,taper=.84)=>{
  if(sy<0){const u=1-R.x/G.width,gap=v47SmoothEyeCurve(G,G.brow,u)+R.y;len=Math.min(len*LASH_REAL,G.width*LASH_MAX_REACH,Math.max(G.width*.07,gap*.74));}
  const local=[{...R}],steps=14,ds=len/steps,ph0=angle*Math.PI/180,phT=tipAngle*Math.PI/180;
  let x=R.x,y=R.y;
  for(let k=1;k<=steps;k++){const s=(k-.5)/steps,ph=ph0+(phT-ph0)*curve*Math.pow(s,1.15);x=clamp(x+Math.sin(ph)*ds,-G.width*.02,G.width*1.02);y+=sy*Math.cos(ph)*ds;local.push({x,y});}
  const ribbonPoints=local.map(p=>G.at(1-p.x/G.width,-p.y)),p=ribbonPoints[0],c1=ribbonPoints[4],c2=ribbonPoints[9],tip=ribbonPoints[14];
  strands.push({root:p,p,control:c1,c1,c2,tip,width,alpha:clamp(alpha*(.35+.65*dark),0,1),u:1-R.x/G.width,height:len,lower:sy>0,ribbonPoints,taper});
 };
 const root=(f,off=0,offset=-.15)=>({x:f.p.x+f.n.x*offset*scale+f.tan.x*off*1.65*scale,y:f.p.y+f.n.y*offset*scale+f.tan.y*off*1.65*scale});
 const mix=(a,b,t)=>a+(b-a)*t,t0=.07,t1=.975,sw=sty.sw;
 // Lean is capped on the tear-duct side so inner hairs stand up instead of lying along the lid.
 const sweep=t=>clamp(mix(sw[0],sw[1],Math.pow(t,sw[2])),-14,90);
 if(upperAmount>0&&sty.cluster){
  const cl=sty.cluster,tufts=Math.max(4,Math.round(dens/cl)),tm=[1,.74,.9,.64];
  for(let j=0;j<tufts;j++){
   const t=clamp(t0+(t1-t0)*(j+.5)/tufts+(rng()-.5)*.02,t0,t1),f=frame(G.upper,t,-1),ph=sweep(t);
   const baseLen=lenPx*studioLashProfile(sty.len,t)*cornerLen(t)*tm[j%4]*(.92+rng()*.16);
   for(let m=0;m<cl;m++){
    const off=m-(cl-1)/2,spread=off*8.5+(rng()-.5)*3.5,L=baseLen*(1-.15*Math.abs(off)/((cl-1)/2||1))*(.94+rng()*.12);
    addStrand(root(f,off),ph+spread,L,thickPx*.86*(.9+rng()*.2),curl,-6,-1,upperAmount,.82);
   }
   if(j<tufts-1){
    const mid=clamp(t+(t1-t0)/tufts*.5,t0,t1),fMid=frame(G.upper,mid,-1),phMid=sweep(mid);
    addStrand(root(fMid),phMid+(rng()-.5)*5,baseLen*.56,thickPx*.58,curl*.88,-4,-1,upperAmount*.68,.88);
   }
  }
 }else if(upperAmount>0){
  const slots=rootSlots(dens,t0,t1,rng,.22);
  for(let i=0;i<dens;i++){
   const t=slots[i],f=frame(G.upper,t,-1),alt=sty.alt?sty.alt[i%sty.alt.length]:1;
   const wave=.94+.06*Math.sin(t*21+sty.i*1.7),odd=!sty.alt&&rng()<.10?.74:1;
   const L=lenPx*studioLashProfile(sty.len,t)*cornerLen(t)*alt*wave*odd*(1+(rng()-.5)*2*sty.vr);
   const ph=sweep(t)+(rng()-.5)*2*sty.jit;
   addStrand(root(f),ph,L,thickPx*(.85+rng()*.3),clamp(curl*(.88+rng()*.24),0,1),-6,-1,upperAmount,sty.alt?.76:.84);
  }
 }
 // A separate deterministic stream keeps lower lashes unchanged by upper edits.
 if(lowerAmount>0){
  const random=studioLashRandom(seed+52711),lw=sty.low,mode=setting.lowerStyle||'follow',delicate=mode==='delicate',defined=mode==='defined';
  const count=Math.max(4,Math.min(Math.round(44*.7*lw.dens*fraction('lowerDensity',100,.4,1.8)*(defined?1.1:1)),Math.max(4,Math.floor(sourceWidth*.36))));
  const length=1.35*LOWER_LASH_LEN*5*8.4*scale*(sty.lowBoost||1)*fraction('lowerLength',100,.5,1.8)*(defined?1.05:delicate?.7:1),lowerCurl=fraction('lowerCurl',35,0,1);
  const width=1.15*LOWER_LASH_THICK*Math.max(.12*26*.70*sty.thick*scale*.7,minPx*.55)*fraction('lowerThickness',100,.5,1.8)*(.72+.28*dark)/.97*(defined?1.35:1);
  const from=Math.max(lw.from,.12),to=Math.min(lw.to,.93),slots=rootSlots(count,from,to,random,.18);
  const lowerCorner=t=>(.5+.5*smooth(0,.2,t-.08))*(.55+.45*smooth(0,.2,1-t));
  for(let i=0;i<count;i++){
   const t=slots[i],f=frame(lowerCurve,t,1);
   const alt=mode==='spikes'?(i%2?.54:1.06):(lw.alt?lw.alt[i%lw.alt.length]:1);
   const L=length*studioLashProfile(lw.len,t)*lowerCorner(t)*alt*(1+(random()-.5)*.30)*(random()<.12?.62:1)*(delicate?.72:1),ph=mix(lw.sw[0],lw.sw[1],t)+(random()-.5)*5;
   const sub=mode==='clusters'?3:1;
   for(let j=0;j<sub;j++){
    const off=sub>1?j-(sub-1)/2:0,main=j===1||sub===1;
    addStrand(root(f,off*.72,-.10),ph+off*6,L*(main?1:.80),width*(.85+random()*.28)*(delicate?.72:1)*(main?1:.76),lowerCurl,(sub>1?10-off*5:10)+(lowerCurl-.35)*105,1,lowerAmount*(main?1:.88)*(defined?1.1:.95),mode==='spikes'?.68:defined?.9:.86);
   }
  }
 }
 return strands;
}
// V4.77 false lashes stand OUT of the face: seen at an angle they lean toward where the face turns – the far eye's
// lashes stick out past its outer corner (the profile silhouette of real lashes), the near eye's lean toward the nose.
// A frontal face (|yaw| < .08) is left exactly as before.
function lashTurnLean(face,W,H){
 const lm=face.raw||face.landmarks;if(!lm||!lm[454]||!lm[234]||!lm[4])return null;
 const F=faceFrame(face,W,H),n=pxy(lm[4],W,H),l=pxy(lm[234],W,H),r=pxy(lm[454],W,H),fw=Math.max(1,faceSizePx(face,W,H).w);
 const yaw=((n.x-(l.x+r.x)/2)*F.rx+(n.y-(l.y+r.y)/2)*F.ry)/fw,m=clamp((Math.abs(yaw)-.08)*1.5,0,1);if(!(m>0))return null;
 const sg=Math.sign(yaw);return {x:sg*F.rx*m,y:sg*F.ry*m,m};
}
function applyLashLean(strands,lean,K=.55){
 if(!lean)return;const seen=new Set();
 for(const s of strands){const ps=s.ribbonPoints||[s.p,s.c1,s.c2,s.tip];if(!ps[0]||ps.some(q=>!q))continue;
  let L=0;const cum=[0];for(let i=1;i<ps.length;i++){L+=Math.hypot(ps[i].x-ps[i-1].x,ps[i].y-ps[i-1].y);cum.push(L);}if(!(L>0))continue;
  // the lash leaves the lid pointing forward and curls up, so most of the lean is gained near the root
  for(let i=1;i<ps.length;i++){const q=ps[i];if(seen.has(q))continue;seen.add(q);const t=cum[i]/L,d=K*L*(1-(1-t)*(1-t));q.x+=lean.x*d;q.y+=lean.y*d;}
 }
}
function studioLashGeometry(face,side,setting,W,H,G,sty){
 const sourceGeometry=eyeGeometry(face,side,state.width||W,state.height||H),sourceWidth=sourceGeometry?.width||G.width;
 // V4.77 a turned face narrows the far eye on the photo, but its lashes are as long as the near eye's: lash length
 // follows the wider (less foreshortened) eye instead of this eye's squeezed width
 const lean=lashTurnLean(face,W,H);let turnLen=1;if(lean){const other=eyeGeometry(face,side==='left'?'right':'left',W,H);if(other&&other.width>G.width)turnLen=Math.pow(clamp(other.width/G.width,1,1.7),.8);}
 // V5.07 lash length fitted to the client's own lashes: short real lashes get a slightly shorter set, long ones a longer
 let realLenK=1;{const ms=['left','right'].map(sd=>measureLashLine(face,sd)).filter(Boolean);if(ms.length){const Lr=ms.reduce((a,m)=>a+m.lashLen,0)/ms.length;if(Lr>0)realLenK=clamp(.88+1.5*(Lr-.06),.86,1.10);}}
 const lowerCurve=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),fit=lashFit(face,side,W,H,G),fitted={...setting,length:(Number(setting.length)||100)*fit.len*realLenK,density:(Number(setting.density)||100)*fit.dens,thickness:(Number(setting.thickness)||100)*fit.thick,minPx:lashHairFloor(W,1),turnLen},strands=studioLashStrands(G,lowerCurve,fitted,sty,sourceWidth,side==='left'?11:29);
 if(!strands.length)return null;
 applyLashLean(strands,lean);
 const bandBottom=[],bandTop=[];
 for(let i=0;i<=24;i++){const u=.025+i/24*.94,v=v47SmoothEyeCurve(G,G.upper,u),gap=v47SmoothEyeCurve(G,G.brow,u)-v;bandBottom.push(G.at(u,v));bandTop.push(G.at(u,v+Math.max(0,Math.min(G.width*.25,gap*.86))));}
 const nativePolygon=[...bandBottom,...bandTop.reverse()],bb=boundsPx([...nativePolygon,...strands.flatMap(s=>s.ribbonPoints)],W,H,G.width*.035);
 return {G,strands,bb,style:setting.style,sourceEyeWidth:sourceWidth,nativePolygon};
}
function softLashRibbon(m,strand,ps){
 const a=[],b=[];
 for(let i=0;i<ps.length;i++){
  const t=i/(ps.length-1),p=ps[i],prev=ps[Math.max(0,i-1)],next=ps[Math.min(ps.length-1,i+1)],dx=next.x-prev.x,dy=next.y-prev.y,len=Math.max(.00001,Math.hypot(dx,dy));
  const rootEase=t<.10?.66+.34*t/.10:1,half=strand.width*.5*rootEase*Math.pow(1-t,(strand.taper??.76)+.32),nx=-dy/len,ny=dx/len;
  a.push({x:p.x+nx*half,y:p.y+ny*half});b.push({x:p.x-nx*half,y:p.y-ny*half});
 }
 const p=ps[0],next=ps[1],dx=next.x-p.x,dy=next.y-p.y,len=Math.max(.00001,Math.hypot(dx,dy)),cap=strand.width*.34;
 m.beginPath();m.moveTo(a[0].x,a[0].y);for(let i=1;i<a.length;i++)m.lineTo(a[i].x,a[i].y);for(let i=b.length-1;i>=0;i--)m.lineTo(b[i].x,b[i].y);
 m.quadraticCurveTo(p.x-dx/len*cap,p.y-dy/len*cap,a[0].x,a[0].y);m.closePath();
 // V4.38 soft, feathery lash: full density at the root, thinning out to a soft, almost transparent tip
 const end=ps[ps.length-1],old=m.fillStyle;let g=null;try{g=m.createLinearGradient(p.x,p.y,end.x,end.y);}catch(e){}
 if(g&&Math.hypot(end.x-p.x,end.y-p.y)>.5){g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.38,'rgba(255,255,255,.93)');g.addColorStop(.74,'rgba(255,255,255,.50)');g.addColorStop(1,'rgba(255,255,255,.07)');m.fillStyle=g;}
 m.fill();m.fillStyle=old;
}
function studioLashRibbon(c,strand){softLashRibbon(c,strand,strand.ribbonPoints);}
function studioLashThumbnail(c,value){
 const G={width:44,at:(u,v)=>({x:51-44*u,y:21-v}),project:p=>({u:(51-p.x)/44,v:21-p.y})};
 G.upper=Array.from({length:17},(_,i)=>G.at(i/16,7*Math.sin(i/16*Math.PI)));
 G.brow=[G.at(0,24),G.at(1,24)];
 const lower=Array.from({length:17},(_,i)=>G.at(i/16,-4*Math.sin(i/16*Math.PI)));
 c.strokeStyle='#bdb3a4';c.lineWidth=1;c.beginPath();pathPoly(c,[...G.upper,...lower.reverse()]);c.closePath();c.stroke();
 G.ux=0;G.uy=-1;const thumbStrands=studioLashStrands(G,lower,LASH_STUDIO_DEFAULTS,LASH_STUDIO_BY_ID[value],374);try{lashBrushComb(thumbStrands,G,lashCombSeed('left',value));}catch(e){}
 c.fillStyle='#edcf9e';for(const strand of thumbStrands){c.globalAlpha=strand.alpha;studioLashRibbon(c,strand);}c.globalAlpha=1;
}
// END MI STUDIO INTEGRATION

// V4.91 MASCARA COMBED SIDEWAYS – how real (and well drawn) lashes look: the wand is pulled across the lashes, so whole
// sections are dragged one way – some toward the outer corner, some toward the nose, some straight up – and the tips
// move more than the roots. The coat is uneven too: well-brushed sections are dark, lightly brushed ones stay grey.
// Lower lashes curve softly toward the outer corner instead of standing as straight sticks. Applied to every lash set.
// V5.07 THE CLIENT'S REAL LASH LINE, measured like the real brow: along the eye, the darkest band near the landmark
// lid margin is where lashes root (landmarks often sit a little inside the eye opening, or are pulled by glasses);
// above it, how far the client's own lashes reach. False lashes are then rooted on that line and are at least as long
// as the real lashes, so they sit exactly on the eye and cover the real ones. Values are fractions of the eye width.
const lashLineCache=new WeakMap();
function measureLashLine(face,side){
 if(!state.img||!face)return null;const lm=face.raw||face.landmarks;let per=lashLineCache.get(face);if(!per){per=new Map();lashLineCache.set(face,per);}
 const ids=side==='left'?EYE_LEFT:EYE_RIGHT,key=side+'|'+ids.map(i=>lm[i]?(lm[i].x*1e4|0)+','+(lm[i].y*1e4|0):'').join(';');if(per.has(key))return per.get(key);
 let out=null;
 try{
  const SW=state.width,SH=state.height,G=eyeGeometry(face,side,SW,SH);
  if(G&&G.width>12){const Wd=G.width,lower=points(face,ids.slice(0,9),SW,SH),corners=[];for(const u of [-.05,.5,1.05])for(const v of [-.30,.34])corners.push(G.at(u,v*Wd));
   const bx=boundsPx(corners,SW,SH,2);if(bx){const sc=Math.min(1,220/Wd),w=Math.max(8,Math.round((bx.x1-bx.x0)*sc)),h=Math.max(8,Math.round((bx.y1-bx.y0)*sc));
    const cv=newCanvas(w,h),cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(state.img,bx.x0,bx.y0,bx.x1-bx.x0,bx.y1-bx.y0,0,0,w,h);const d=cx.getImageData(0,0,w,h).data;
    const Y=(x,y)=>{const i=clamp(Math.round((x-bx.x0)*sc),0,w-1),j=clamp(Math.round((y-bx.y0)*sc),0,h-1),k=(j*w+i)*4;return d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;};
    // vertical luminance profile at u (averaged across a small window along the eye), v in fractions of the eye width
    const prof=(u,v0,v1,curve)=>{const out=[],n=Math.round((v1-v0)/.004);for(let s=0;s<=n;s++){const v=v0+s*.004;let t=0,c=0;for(const du of [-.02,-.01,0,.01,.02]){const uu=u+du,base=v47SmoothEyeCurve(G,curve,clamp(uu,0,1)),p=G.at(uu,base+v*Wd);t+=Y(p.x,p.y);c++;}out.push({v,y:t/c});}return out;};
    const up=[],low=[],len=[];
    for(let u=.10;u<=.90;u+=.04){
     // only ABOVE the eye opening (the iris right under the lid is darker than any lash), and the band nearest the
     // lid wins over a crease or liner further up
     const P=prof(u,-.006,.26,G.upper),skin=P.filter(q=>q.v>.17).map(q=>q.y).sort((a,b)=>a-b),skinY=skin.length?skin[Math.floor(skin.length*.6)]:P.at(-1).y;
     let mi=0,best=1e9;for(let i=0;i<P.length;i++){if(P[i].v>.04)break;const cost=P[i].y+(skinY-P[0].y)*.35*(P[i].v/.04);if(cost<best){best=cost;mi=i;}}const depth=skinY-P[mi].y;
     if(depth>12){up.push({u,off:P[mi].v,depth});let top=mi;while(top+1<P.length&&skinY-P[top+1].y>depth*.28)top++;len.push({u,len:P[top].v-P[mi].v});}
    }
    const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s.length?s[s.length>>1]:0;};
    if(up.length>=6){
     // smooth: a running median of the offsets, then clamped – a glasses frame or a crease never pulls the line far
     const all=med(up.filter(q=>q.u>.15&&q.u<.85).map(q=>q.off)),sm=up.map((q,i)=>({u:q.u,off:clamp(all+clamp(med(up.slice(Math.max(0,i-2),i+3).map(z=>z.off))-all,-.010,.010),-.006,.032)}));
     out={upper:sm,lower:null,
      lashLen:med(len.filter(q=>q.u<.6).map(q=>q.len)),n:up.length};}
   }}
 }catch(e){console.warn('lash line',e);out=null;}
 per.clear();per.set(key,out);return out;
}
function lashLineOffset(list,u){if(!list||!list.length)return 0;if(u<=list[0].u)return list[0].off*clamp(1-(list[0].u-u)/.12,0,1);if(u>=list.at(-1).u)return list.at(-1).off*clamp(1-(u-list.at(-1).u)/.12,0,1);
 for(let i=1;i<list.length;i++)if(u<=list[i].u){const a=list[i-1],b=list[i],t=(u-a.u)/(b.u-a.u);return a.off+(b.off-a.off)*t;}return 0;}
// an eye geometry whose upper lid curve sits on the measured lash line
function fitEyeToLashLine(face,side,G){
 const M=measureLashLine(face,side);if(!M||!G)return G;
 const shift=p=>{const u=clamp(G.project(p).u,0,1),off=lashLineOffset(M.upper,u)*G.width;return {x:p.x+G.ux*off,y:p.y+G.uy*off};};
 return {...G,upper:G.upper.map(shift),lashLine:M};
}
function lashBrushComb(strands,G,seed){
 if(!strands?.length||!G)return;
 const rng=studioLashRandom(seed),ph=[rng(),rng(),rng(),rng()].map(v=>v*Math.PI*2),o=G.at(0,0),e=G.at(1,0);
 let tx=o.x-e.x,ty=o.y-e.y;const tl=Math.hypot(tx,ty)||1;tx/=tl;ty/=tl;
 const sgn=Math.sign(G.ux*ty-G.uy*tx)||1; // a positive turn leans an upper lash toward the outer corner
 // u: 0 = outer corner, 1 = tear duct. Sections of ~1/3 of the eye share a direction; less sway at the tear duct.
 const sway=u=>26*(.62*Math.sin(2*Math.PI*1.25*u+ph[0])+.38*Math.sin(2*Math.PI*2.6*u+ph[1]))*(1-.5*clamp((u-.72)/.28,0,1));
 const coat=u=>.5+.5*Math.sin(2*Math.PI*1.7*u+ph[2]);
 const seen=new Set();
 for(const s of strands){
  const ps=s.ribbonPoints||[s.p,s.c1,s.c2,s.tip];if(!ps[0]||ps.some(q=>!q))continue;
  const r={x:ps[0].x,y:ps[0].y},u=clamp(Number(s.u)||0,0,1),n=ps.length;
  // most hairs follow the wand; about a third spring back the other way, so neighbours cross (the fluffy X pattern)
  const back=!s.lower&&s.band!==false&&rng()<.34,ang=s.lower?-(7+9*rng()+4*Math.sin(2*Math.PI*2.1*u+ph[3])):back?-sway(u)*.35+(rng()<.5?-1:1)*(8+8*rng()):sway(u)+(rng()-.5)*10,expo=s.lower?1.6:.85;
  for(let k=1;k<n;k++){const q=ps[k];if(seen.has(q))continue;seen.add(q);const a=sgn*ang*Math.pow(k/(n-1),expo)*Math.PI/180,dx=q.x-r.x,dy=q.y-r.y,c=Math.cos(a),sn=Math.sin(a);q.x=r.x+dx*c-dy*sn;q.y=r.y+dx*sn+dy*c;}
  const cv=coat(u);s.alpha=clamp((s.alpha||0)*(s.lower?.80+.30*rng():s.band===false?.88+.16*cv:back?.42+.40*cv:.50+.62*cv)*(s.lower?1:.86+.28*rng()),0,1);
 }
 // V4.92 a few STRAY hairs, out of order: a real lash line always has some hairs that grow in between at their own
 // length and angle (and a couple caught by the wand at a steep angle). They break the "printed" regularity.
 const pool=strands.filter(s=>!s.lower&&s.band!==false&&(s.ribbonPoints||s.tip)),nStray=pool.length>6?3+Math.floor(rng()*5):0;
 for(let i=0;i<nStray;i++){
  const src=pool[Math.floor(rng()*pool.length)],ps=(src.ribbonPoints||[src.p,src.c1,src.c2,src.tip]).map(q=>({x:q.x,y:q.y})),r=ps[0];
  const rot=sgn*((rng()<.5?-1:1)*(10+24*rng()))*Math.PI/180,len=.72+.48*rng(),shift=(rng()-.5)*G.width*.05,sx=tx*shift,sy=ty*shift;
  const out=ps.map((q,k)=>{const w=Math.pow(k/(ps.length-1),.8),a=rot*w,dx=(q.x-r.x)*len,dy=(q.y-r.y)*len,c=Math.cos(a),sn=Math.sin(a);return {x:r.x+sx+dx*c-dy*sn,y:r.y+sy+dx*sn+dy*c};});
  strands.push({...src,root:out[0],p:out[0],control:out[Math.min(4,out.length-1)],c1:out[Math.min(src.ribbonPoints?4:1,out.length-1)],c2:out[Math.min(src.ribbonPoints?9:2,out.length-1)],tip:out[out.length-1],ribbonPoints:src.ribbonPoints?out:undefined,
   alpha:clamp((src.alpha||.6)*(.55+.45*rng()),0,1),width:src.width*(.8+.3*rng()),height:(src.height||0)*len,band:false,stray:true});
 }
}
function lashCombSeed(side,style){let h=side==='left'?17:43;for(const ch of String(style||''))h=(h*31+ch.charCodeAt(0))>>>0;return h;}
function v45LashGeometry(face,side,setting,W,H){
 const G0=eyeGeometry(face,side,W,H);if(!G0||G0.width<1)return null;
 // V5.07 false lashes are rooted on the client's measured lash line, not on the landmark lid line
 const G=fitEyeToLashLine(face,side,G0);
 if(LASH_STUDIO_BY_ID[setting.style]){
  const R=studioLashGeometry(face,side,setting,W,H,G,LASH_STUDIO_BY_ID[setting.style]);
  if(R){lashBrushComb(R.strands,G,lashCombSeed(side,setting.style));R.bb=boundsPx([...R.nativePolygon,...R.strands.flatMap(s=>s.ribbonPoints||[s.p,s.c1,s.c2,s.tip])],W,H,G.width*.035);R.tightline=Array.from({length:25},(_,i)=>{const u=.025+i/24*.94;return G.at(u,v47SmoothEyeCurve(G,G.upper,u));});}
  return R;
 }
 const style=setting.style||'natural',profile=V45_LASH_PROFILES[style]||V45_LASH_PROFILES.natural;
 const fraction=(key,fallback,min,max)=>clamp(Number(setting[key]??fallback)/100,min,max);
 const fit=lashFit(face,side,W,H,G),density=fraction('density',100,.4,1.8)*fit.dens,lengthGain=fraction('length',100,.5,1.8)*fit.len,thickness=fraction('thickness',100,.5,1.8)*fit.thick,curl=fraction('curl',65,0,1),mascara=fraction('mascara',80,0,1);
 const sourceGeometry=eyeGeometry(face,side,state.width||W,state.height||H),sourceWidth=sourceGeometry?.width||G.width,sourceScale=G.width/Math.max(1,sourceWidth);
 const count=Math.min(profile.cluster?24:96,Math.max(6,Math.floor(sourceWidth*.72)),Math.max(profile.cluster?5:8,Math.round(profile.count*density))),strands=[];
 const seed=side==='left'?1:7,lowerCurve=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),curve=clamp(curl*.70+profile.curl*.30,0,1);
 const upperAmount=fraction('upperIntensity',100,0,1),pinchSpike=!!(profile.manga||profile.wet||style==='cluster');
 const rootSlots=(n,from,to,offset)=>{const gaps=Array.from({length:n},(_,i)=>.55+v45LashNoise(i+offset,seed)*.9),total=gaps.reduce((a,b)=>a+b,0);let at=0;return gaps.map(g=>{const u=from+(to-from)*(at+g*.5)/total;at+=g;return u;});};
 const upperRoots=rootSlots(count,.045,.94,401);
 const cornerFade=u=>{const inner=clamp((.97-u)/.22,0,1),outer=clamp((u-.015)/.16,0,1);return (.45+.55*inner*inner*(3-2*inner))*(.68+.32*outer);};
 for(let i=0;upperAmount>0&&i<count;i++){
  const noise=v45LashNoise(i,seed),u0=upperRoots[i],fibers=profile.cluster||1;
  for(let j=0;j<fibers;j++){
   const rel=fibers>1?j-(fibers-1)/2:0,rootSpread=rel*(.015+.007*noise)*(profile.wet?.55:profile.wispy?1.12:1);
   const u=clamp(u0+rootSpread,.022,.972),v=v47SmoothEyeCurve(G,G.upper,u),p=G.at(u,v-G.width*.0012);
   const clearance=Math.max(G.width*.09,v47SmoothEyeCurve(G,G.brow,u)-v);
   let envelope=.44+.56*Math.pow(Math.sin(Math.PI*u),.65);
   if(profile.outer)envelope*=1.40-u*.78;
   if(profile.doll)envelope=.40+.66*Math.pow(Math.sin(Math.PI*u),1.82);
   if(profile.fox)envelope*=1.16-u*.32;
   {const k=clamp((1-u)/.30,0,1);envelope*=.50+.50*k*k*(3-2*k);}
   const isCenter=Math.abs(rel)<.6,companion=profile.manga?.50+.16*noise:profile.wet?.78+.10*noise:.64+.20*v45LashNoise(i+j+47,seed);
   const spike=fibers>1?(isCenter?1:companion):(.56+.44*v45LashNoise(i+23,seed));
   const h=Math.min(G.width*LASH_MAX_REACH,G.width*profile.height*lengthGain*envelope*spike*LASH_REAL,clearance*.74);
   const slope=(v47SmoothEyeCurve(G,G.upper,Math.min(.98,u+.025))-v47SmoothEyeCurve(G,G.upper,Math.max(.02,u-.025)))/(G.width*.05);
   let fan=(u-.51)*profile.spread*1.24-clamp(slope,-1.1,1.1)*.45-(profile.outer?.25:0)+(v45LashNoise(i+71,seed)-.5)*.16;
   if(fan>0)fan=Math.min(fan*.55,.38);
   fan*=1+.35*Math.pow(clamp((.35-u)/.35,0,1),1.5);
   const tipSpread=fibers>1?(pinchSpike?rootSpread*.14:rootSpread*(profile.wispy?1.35:1.10)):0;
   const tipU=u0+fan*h/G.width*(1.20-.38*curve)+tipSpread,tip=G.at(tipU,v+h*(.86+.14*curve));
   const c1=G.at(u+fan*h/G.width*.28-(.032+.16*curve)*h/G.width+tipSpread*.25,v+h*(.14+.18*curve));
   const c2=G.at(u+(tipU-u)*.92+(.055+.12*curve)*h/G.width,v+h*(.85+.33*curve));
   const body=(.70+.80*mascara)*(profile.mascara?1.12:1),compWidth=isCenter?1:(profile.wet?.82:profile.manga?.62:.70);
   const width=Math.max(G.width*profile.width*body*.68,lashHairFloor(W,.62+.20*mascara))*thickness*(.80+.20*v45LashNoise(i+101,seed))*compWidth;
   const alpha=upperAmount*(.72+.28*v45LashNoise(i+53,seed))*(isCenter?1:.84)*(.70+.30*mascara)*cornerFade(u);
   strands.push({root:p,p,control:c1,c1,c2,tip,width,alpha,u,height:h,lower:false,taper:pinchSpike?.68:.84});
  }
  if(fibers>1&&i<count-1){
   const u=clamp(u0+.48/count,.03,.96),v=v47SmoothEyeCurve(G,G.upper,u),p=G.at(u,v-G.width*.0012);
   const envelope=.42+.52*Math.sin(Math.PI*u)*(profile.outer?1.30-u*.68:1),clearance=Math.max(G.width*.09,v47SmoothEyeCurve(G,G.brow,u)-v);
   const h=Math.min(G.width*LASH_MAX_REACH,G.width*profile.height*lengthGain*envelope*(profile.manga?.42:.52)*LASH_REAL,clearance*.74);
   const fan=(u-.51)*profile.spread*1.05-(profile.outer?.18:0),tipU=u+fan*h/G.width*(1.12-.35*curve);
   const c1=G.at(u+fan*h/G.width*.25,v+h*.22),c2=G.at(u+(tipU-u)*.88,v+h*.84),tip=G.at(tipU,v+h*(.86+.12*curve));
   strands.push({root:p,p,control:c1,c1,c2,tip,width:Math.max(G.width*profile.width*.38,sourceScale*.30)*thickness,alpha:upperAmount*.62*(.74+.26*mascara),u,height:h,lower:false,taper:.90,baby:true});
  }
 }
 const lowerAmount=fraction('lower',55,0,1);
 if(lowerAmount>0){
  const lowerDensity=fraction('lowerDensity',100,.4,1.8),lowerLength=fraction('lowerLength',100,.5,1.8),lowerThickness=fraction('lowerThickness',100,.5,1.8),lowerCurl=fraction('lowerCurl',65,0,1);
  const lowerStyle=setting.lowerStyle||'follow',definedLower=lowerStyle==='defined',spikes=lowerStyle==='spikes'||(lowerStyle==='follow'&&(profile.manga||profile.doll)),clusters=lowerStyle==='clusters'||(lowerStyle==='follow'&&profile.wet),delicate=lowerStyle==='delicate';
  const n=Math.min(30,Math.max(5,Math.round((spikes?11:clusters?12:20)*lowerDensity*(definedLower?1.1:1))),Math.max(6,Math.floor(sourceWidth*.36))),subCount=clusters?3:spikes?2:1,lowerRoots=rootSlots(n,.13,.88,617);
  for(let i=0;i<n;i++){
   const noise=v45LashNoise(i+213,seed),u0=lowerRoots[i];
   for(let j=0;j<subCount;j++){
    const rel=subCount>1?j-(subCount-1)/2:0,rootOff=rel*.011,tipOff=clusters?rel*.003:spikes?rel*.002:0;
    const u=clamp(u0+rootOff,.050,.955),v=v47SmoothEyeCurve(G,lowerCurve,u),envelope=.52+.48*Math.sin(Math.PI*u);
    const lengthFactor=spikes?(i%2===0?(Math.abs(rel)<.6?1.08:.82):.58):.75+.25*noise;
    const h=LOWER_LASH_LEN*G.width*profile.lower*lowerLength*envelope*lengthFactor*.82*(spikes?.72:1)*(delicate?.72:1)*(Math.abs(rel)<.6?1:.82);
    const p=G.at(u,v+G.width*.0010),slope=(v47SmoothEyeCurve(G,lowerCurve,Math.min(.98,u+.025))-v47SmoothEyeCurve(G,lowerCurve,Math.max(.02,u-.025)))/(G.width*.05);
    const fan=(u0-.49)*1.18+clamp(slope,-.8,.8)*.35,tipU=u0+h/G.width*(fan*(1.14-.34*lowerCurl)+(lowerCurl-.65)*.55)+tipOff,tip=G.at(tipU,v-h*(.86+.14*lowerCurl));
    const c1=G.at(u+h/G.width*(fan*.28-.09*lowerCurl)+tipOff*.3,v-h*(.16+.22*lowerCurl)),c2=G.at(u+(tipU-u)*.86-h/G.width*.30*lowerCurl,v-h*(.80+.34*lowerCurl));
    const width=LOWER_LASH_THICK*Math.max(G.width*(spikes?.0088:.0085)*(.70+.85*mascara)*.90,lashHairFloor(W,.55+.20*mascara))*lowerThickness*(.80+.20*noise)*(delicate?.72:1)*(definedLower?1.35:1)*(Math.abs(rel)<.6?1:.76);
    const alpha=lowerAmount*(.88+.12*noise)*(.80+.20*mascara)*(delicate?.78:1)*(definedLower?1.1:1)*(Math.abs(rel)<.6?1:.82);
    strands.push({root:p,p,control:c1,c1,c2,tip,width,alpha:clamp(alpha*cornerFade(u),0,1),u,height:h,lower:true,taper:spikes?.72:.80});
   }
  }
 }
 if(!strands.length)return null;
 // V4.28 mascara clumping: neighbouring upper hairs meet at the tips in twos and threes, the way
 // real lashes do once coated. A perfectly even comb of parallel hairs is what reads as fake.
 if(!profile.cluster){
  const upper=strands.filter(st=>!st.lower&&!st.baby).sort((a,b)=>a.u-b.u),pull=.38+.22*mascara;
  for(let i=0;i<upper.length;){
   const n=v45LashNoise(i+311,seed)<.45?2:3,grp=upper.slice(i,i+n);i+=n;if(grp.length<2)continue;
   const tx=grp.reduce((a,st)=>a+st.tip.x,0)/grp.length,ty=grp.reduce((a,st)=>a+st.tip.y,0)/grp.length;
   for(const st of grp){st.tip={x:st.tip.x+(tx-st.tip.x)*pull,y:st.tip.y+(ty-st.tip.y)*pull};st.c2={x:st.c2.x+(tx-st.c2.x)*pull*.45,y:st.c2.y+(ty-st.c2.y)*pull*.45};st.control=st.c1;}
  }
 }
 const bandBottom=[],bandTop=[],tightline=[];
 for(let i=0;i<=24;i++){const u=.025+i/24*.94,v=v47SmoothEyeCurve(G,G.upper,u),gap=v47SmoothEyeCurve(G,G.brow,u)-v,pt=G.at(u,v);tightline.push(pt);bandBottom.push(pt);bandTop.push(G.at(u,v+Math.max(0,Math.min(G.width*.25,gap*.86))));}
 lashBrushComb(strands,G,lashCombSeed(side,style));
 applyLashLean(strands,lashTurnLean(face,W,H));
 const nativePolygon=[...bandBottom,...bandTop.reverse()],bb=boundsPx([...nativePolygon,...strands.flatMap(s=>[s.p,s.c1,s.c2,s.tip])],W,H,G.width*.035);
 return {G,strands,bb,style,sourceEyeWidth:sourceWidth,nativePolygon,tightline};
}
function applyLashStyle(style){
 const face=selectedFace();if(!face||(!V45_LASH_PROFILES[style]&&!LASH_STUDIO_BY_ID[style]))return;
 checkpoint();const wasActive=layerEnabled(face.settings,'lashes'),strong=['cluster','wispy','doll','fox','wet','manga','western','volume'].includes(style);
 face.settings.lashes.enabled=true;
 // V4.47: changing the lash set keeps how strong the lashes already were (it used to drop them to 30%).
 for(const cfg of editingConfigs(face,'lashes')){const prev=cfg.enabled!==false?Number(cfg.intensity)||0:0,prevLower=Number(cfg.lower)||0;Object.assign(cfg,{enabled:true,style,intensity:30,upperIntensity:100,lower:strong?54:32,length:100,curl:65,density:100,thickness:95,lowerLength:100,lowerCurl:55,lowerDensity:90,lowerThickness:90,lowerStyle:'follow',mascara:88},V413_LASH_DEFAULTS[style]||{},LASH_STUDIO_BY_ID[style]?LASH_STUDIO_DEFAULTS:{},lashTemplateDefaults(style));cfg.intensity=prev>0?Math.max(prev,80):90;if(style==='studioUnder')cfg.lower=Math.max(Number(cfg.lower)||0,85);
  // V4.63 the lash tool starts from the same finished set the looks use (it used to start shorter and paler)
  Object.assign(cfg,{length:Math.max(Number(cfg.length)||100,110),curl:Math.max(Number(cfg.curl)||60,68),density:Math.max(Number(cfg.density)||100,104),mascara:Math.max(Number(cfg.mascara)||70,92),eyePop:Math.max(Number(cfg.eyePop)||55,72),upperIntensity:100});cfg.lower=Math.max(Number(cfg.lower)||0,Math.min(prevLower,90),45);}
 /* V5.50 the lash tool starts from the same refined set as the looks (V5.46): fine strands, a light coat, a thin rim, few short lower lashes – the full-black, clumped start made the lid look heavy */
 for(const cfg of editingConfigs(face,'lashes'))Object.assign(cfg,{mascara:Math.min(Number(cfg.mascara??80),62),thickness:Math.min(Number(cfg.thickness)||100,86),density:Math.min(Number(cfg.density)||100,98),eyePop:Math.min(Number(cfg.eyePop)||55,55),rimWidth:Math.min(Number(cfg.rimWidth)||100,78),lower:Math.min(Number(cfg.lower)||0,34),lowerThickness:Math.min(Number(cfg.lowerThickness)||90,80),intensity:Math.min(Number(cfg.intensity)||0,80)});
recordLayerActivation(face,'lashes',wasActive);if(face.look)for(const cfg of editingConfigs(face,'lashes'))recordLookEdit(face,'lashes',cfg,null);clearGuidesForMakeup();renderControls();renderLooks();scheduleRender();
 setStatus('Đã áp '+V4_LAYOUTS.lashes[style]+'. Mi trên và mi dưới có thể chỉnh tiếp riêng.');
}

function v45LashLight(c,W,H,G){
 const positions=[];for(const u of [.18,.33,.49,.66,.81])for(const rise of [.035,.070,.10,.26,-.40])positions.push(G.at(u,sampleEyeCurve(G,G.upper,u)+G.width*rise));
 const box=boundsPx(positions,W,H,G.width*.012);if(!box)return {luma:140,gain:1,bright:0};
 const w=box.x1-box.x0,h=box.y1-box.y0;if(w<1||h<1)return {luma:140,gain:1,bright:0};
 const tile=newCanvas(w,h),t=tile.getContext('2d',{willReadFrequently:true});
 if(state.img)t.drawImage(state.img,-box.x0,-box.y0,W,H);else t.drawImage(c.canvas,-box.x0,-box.y0);
 const d=t.getImageData(0,0,w,h).data,values=[];
 for(const p of positions){const x=clamp(Math.floor(p.x-box.x0),0,w-1),y=clamp(Math.floor(p.y-box.y0),0,h-1),k=(y*w+x)*4;values.push(d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722);}
 values.sort((a,b)=>a-b);const luma=values[Math.floor(values.length*.72)],bright=clamp((luma-133)/100,0,1),spread=values.at(-3)-values[2],flat=clamp((24-spread)/24,0,1);
 return {luma,bright,gain:clamp(1+bright*.20+bright*flat*.02,1,1.22)};
}
function v45NativeLashDefinition(c,W,H,face,side,setting,R,light,ink){
 const box=R.bb,w=box.x1-box.x0,h=box.y1-box.y0;if(w<1||h<1)return;
 const source=newCanvas(w,h),sc=source.getContext('2d',{willReadFrequently:true});
 if(state.img)sc.drawImage(state.img,-box.x0,-box.y0,W,H);else sc.drawImage(c.canvas,-box.x0,-box.y0);
 const src=sc.getImageData(0,0,w,h).data,work=c.getImageData(box.x0,box.y0,w,h),pixels=work.data;
 const mask=newCanvas(w,h),m=mask.getContext('2d');m.save();m.translate(-box.x0,-box.y0);clipOval(m,face,W,H);m.beginPath();pathPoly(m,R.nativePolygon);m.fillStyle='#fff';m.fill();m.restore();
 m.save();m.translate(-box.x0,-box.y0);v4ProtectEyeFeatures(m,face,side,W,H);m.restore();
 if(state.skinSeg?.protection){m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.hair||state.skinSeg.protection,-box.x0,-box.y0,W,H);}
 const alpha=m.getImageData(0,0,w,h).data,sample=(x,y)=>{const i=(clamp(Math.round(y),0,h-1)*w+clamp(Math.round(x),0,w-1))*4;return src[i]*.2126+src[i+1]*.7152+src[i+2]*.0722;};
 const step=Math.max(.7,R.G.width*.015),strength=layerStrokeAlpha(setting)*.88*light.gain,tnL=photoTone(face);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=(y*w+x)*4,a=alpha[k+3]/255;if(a<.003)continue;
  const Y=sample(x,y),left=sample(x-R.G.tx*step,y-R.G.ty*step),right=sample(x+R.G.tx*step,y+R.G.ty*step);
  // A dark, narrow ridge across the lash direction is hair-like. Broad lid
  // shading or a continuous eyeliner strip has no two-sided ridge response.
  const ridge=clamp((Math.min(left,right)-Y-2)/23,0,1),dark=clamp((light.luma-Y-8)/55,0,1),amount=a*ridge*dark*strength;if(amount<.003)continue;
  for(let ch=0;ch<3;ch++){const target=(tnL.veil+ink[ch]*(1-tnL.veil/255))*.80+pixels[k+ch]*.20,delta=clamp(target-pixels[k+ch],-36,4);pixels[k+ch]+=delta*amount;}
 }
 c.putImageData(work,box.x0,box.y0);
}
function v45LashRibbon(m,strand){
 if(strand.ribbonPoints){studioLashRibbon(m,strand);return;}
 const ps=Array.from({length:21},(_,i)=>v47CubicPoint(strand.p,strand.c1,strand.c2,strand.tip,i/20));softLashRibbon(m,strand,ps);
}
// BEGIN V4.25 EYE POP
// What lashes really do on a face: the eye reads bigger, brighter and clearer. Drawing hairs alone
// did not do that, so applying lashes now also (1) opens the eye by a few percent with a seamless
// local magnification, (2) clears the white of the eye and deepens the iris edge, (3) lifts the
// under-eye and inner corner, (4) shades the outer third of the lower lash line.
function renderEyePop(c,W,H,face,side,s,G){
 const amount=clamp(Number(s.eyePop??55)/100,0,1)*clamp(Number(s.intensity||0)/100,0,1);if(!G)return;
 const ring=points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H),lower=ring.slice(0,9),cx=ring.reduce((a,p)=>a+p.x,0)/ring.length,cy=ring.reduce((a,p)=>a+p.y,0)/ring.length,ew=G.width;
 // (2) clarity inside the eye opening
 if(amount>0){const bb=boundsPx(ring,W,H,ew*.06);if(bb){const w=bb.x1-bb.x0,h=bb.y1-bb.y0;if(w>3&&h>2){
  const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.translate(-bb.x0,-bb.y0);m.beginPath();pathPoly(m,ring);m.fillStyle='#fff';m.fill();m.setTransform(1,0,0,1,0,0);
  if(state.skinSeg?.protection){m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.hair||state.skinSeg.protection,-bb.x0,-bb.y0,W,H);}
  // V4.80 clarity works on the iris pattern, not on the photo's pixel noise (a sharpened noisy iris read as grainy and aged)
  const mask=cosmeticBlurTile(mk,0,0,w,h,Math.max(.6,ew*.02),true),soft=cosmeticBlurTile(c.canvas,bb.x0,bb.y0,w,h,Math.max(.8,ew*.045)),fine=cosmeticBlurTile(c.canvas,bb.x0,bb.y0,w,h,Math.max(.5,ew*.011)),raw=c.getImageData(bb.x0,bb.y0,w,h),d=raw.data,ys=[];
  for(let k=0;k<d.length;k+=4)if(mask[k+3]>128)ys.push(d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722);ys.sort((a,b)=>a-b);const hi=ys[Math.floor(ys.length*.80)]||160,lo=ys[Math.floor(ys.length*.25)]||60;
  for(let k=0;k<d.length;k+=4){const a=mask[k+3]/255*amount;if(a<.01)continue;
   const Y=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722,B=soft[k]*.2126+soft[k+1]*.7152+soft[k+2]*.0722,Yf=fine[k]*.2126+fine[k+1]*.7152+fine[k+2]*.0722;
   const white=clamp((Y-(lo+(hi-lo)*.55))/Math.max(8,(hi-lo)*.45),0,1),dark=clamp(((lo+(hi-lo)*.45)-Y)/Math.max(8,(hi-lo)*.45),0,1);
   const delta=clamp(Yf-B,-20,20)*.55*a+white*11*a-dark*9*a,mean=(d[k]+d[k+1]+d[k+2])/3,neutral=white*.30*a;
   for(let ch=0;ch<3;ch++)d[k+ch]=clamp(d[k+ch]+(mean-d[k+ch])*neutral+delta,0,255);}
  c.putImageData(raw,bb.x0,bb.y0);}}}
 // (4) soft shade under the outer third of the lower lash line
 const rimPicked=s.lowerRimColor&&s.lowerRimColor!=='shadow';
 if(amount>0||(rimPicked&&Number(s.intensity)>0)){const pts=[],span=rimPicked?.70:.40;for(let i=0;i<=10;i++){const u=.04+i/10*span;pts.push(G.at(u,v47SmoothEyeCurve(G,lower,u)-ew*.014));}const bb=boundsPx(pts,W,H,ew*.12);/* V5.82 a picked lower-rim colour runs along most of the lower lash line */
  if(bb)maskPatch(c,W,H,bb,m=>{m.save();clipOval(m,face,W,H);m.strokeStyle='#fff';m.lineCap='round';m.lineJoin='round';for(let i=0;i<pts.length-1;i++){const t=i/(pts.length-1);m.globalAlpha=.85*(1-t*(rimPicked?.45:.75));m.lineWidth=ew*(.058-.026*t)*(1-.25*clamp((Number(face.settings.eyelid?.enabled!==false&&face.settings.eyelid?.[side]?.aegyo)||0)/100,0,1));m.beginPath();m.moveTo(pts[i].x,pts[i].y);m.lineTo(pts[i+1].x,pts[i+1].y);m.stroke();}m.restore();v4ProtectEyeFeatures(m,face,side,W,H);},
   {...(()=>{const T=lowerRimTone(face,side,s),k=(T.mode==='ink'?.42:T.mode==='illuminate'?.65:.90)*(T.boost||1),picked=rimPicked,lrK=clamp(Math.max(Number(s.lowerRim??100),picked?80:0)/100,0,1);/* V5.82 the lower lash-line shade reads (it was ~5%), and a colour the user picks always shows */return {face,protectOcclusion:true,cosmetic:picked?{sheer:22,coverage:85,texture:85,softness:70}:{sheer:55,coverage:45,texture:90,softness:80}/* a picked colour is laid as a real pencil / shadow line */,color:T.color,mode:T.mode,noLift:true,strength:Math.min(1,k*Math.max(amount,picked?.85:amount)*lrK)};})(),photoBlur:Math.max(photoMatchBlur(face,W,1),ew*.022)});}
 // V4.82 "Viền mi dưới" above 100: a soft smudged line along the whole lower lash line, strongest at the outer corner
 {const lr=clamp(Number(s.lowerRim??100)/100,0,2)-1,inten=clamp(Number(s.intensity||0)/100,0,1);if(lr>0&&inten>0){const pts=[];for(let i=0;i<=14;i++){const u=.03+i/14*.82;pts.push(G.at(u,v47SmoothEyeCurve(G,lower,u)-ew*.010));}const bb=boundsPx(pts,W,H,ew*.10);
  if(bb)maskPatch(c,W,H,bb,m=>{m.save();clipOval(m,face,W,H);m.strokeStyle='#fff';m.lineCap='round';m.lineJoin='round';for(let i=0;i<pts.length-1;i++){const t=i/(pts.length-1);m.globalAlpha=.95*(1-t*.55);m.lineWidth=ew*(.042-.018*t);m.beginPath();m.moveTo(pts[i].x,pts[i].y);m.lineTo(pts[i+1].x,pts[i+1].y);m.stroke();}m.restore();v4ProtectEyeFeatures(m,face,side,W,H);},
   {...(()=>{const T=lowerRimTone(face,side,s),k=(T.mode==='ink'?.62:T.mode==='illuminate'?.55:.80)*(T.boost||1);return {face,protectOcclusion:true,cosmetic:{sheer:45,coverage:55,texture:88,softness:75},color:T.color,mode:T.mode,noLift:true,strength:k*lr*inten};})(),photoBlur:Math.max(photoMatchBlur(face,W,1),ew*.016)});}}
}
// BEGIN V4.34 CONTACT LENS
// A coloured lens is a printed ring over the iris. Like the real thing it (1) colours the iris but
// leaves the clear pupil zone, (2) is usually a little LARGER than the iris – that is the "big eye"
// effect – with a darker limbal ring at its edge, (3) carries a radial print pattern, (4) is always
// covered by the eyelids (only the visible eye opening is painted, the upper lid casts a soft shadow
// on it) and (5) keeps every reflection on the eye – catchlights and the glare of eyeglasses – on top.
function applyLensStyle(style){
 const face=selectedFace(),L=LENS_STYLES[style];if(!face||!L)return;checkpoint();const was=layerEnabled(face.settings,'lens');face.settings.lens.enabled=true;
 for(const cfg of editingConfigs(face,'lens'))Object.assign(cfg,{enabled:true,style,color:L.color,size:L.size,ring:L.ring,pattern:L.pattern,intensity:cfg.intensity>0?cfg.intensity:85,shine:cfg.shine??30});
 recordLayerActivation(face,'lens',was);clearGuidesForMakeup();renderControls();renderLooks();scheduleRender();setStatus('Đã đeo lens '+L.name+'. Chỉnh Độ giãn tròng để mắt to hơn, Viền tròng để mắt sâu hơn.');
}
function irisGeometry(face,side,W,H,G){
 const lm=face.landmarks,ring=points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H),ec={x:ring.reduce((a,p)=>a+p.x,0)/ring.length,y:ring.reduce((a,p)=>a+p.y,0)/ring.length};
 if(lm.length>=478){
  // pick the iris whose centre lies in this eye (index order differs between model versions)
  const cand=[[468,469,470,471,472],[473,474,475,476,477]].map(ids=>{const c=pxy(lm[ids[0]],W,H),r=ids.slice(1).reduce((a,i)=>a+length(c,pxy(lm[i],W,H)),0)/4;return {c,r};}).sort((a,b)=>length(a.c,ec)-length(b.c,ec))[0];
  if(cand&&Number.isFinite(cand.r)&&cand.r>G.width*.12&&cand.r<G.width*.34&&length(cand.c,ec)<G.width*.45)return {c:cand.c,r:cand.r,ring};
 }
 return {c:ec,r:G.width*.215,ring};
}
function lensNoise(a,seed){return .5+.25*Math.sin(a*23+seed)+.15*Math.sin(a*51+seed*1.7)+.10*Math.sin(a*97+seed*2.3);}
function renderLens(c,W,H,face){
 const cfg=face.settings.lens;if(!cfg||cfg.enabled===false)return;
 for(const side of ['left','right']){
  const s=cfg[side];if(!s||s.enabled===false||!(s.intensity>0))continue;
  const G=eyeGeometry(face,side,W,H);if(!G)continue;
  const I=irisGeometry(face,side,W,H,G),r=I.r,R=r*(1+.17*clamp(Number(s.size??30)/100,0,1)),amt=clamp(s.intensity/100,0,1),ringK=clamp(Number(s.ring??50)/100,0,1),patK=clamp(Number(s.pattern??55)/100,0,1),shineK=clamp(Number(s.shine??30)/100,0,1);
  const pad=Math.ceil(R*1.15+3),x=clamp(Math.floor(I.c.x-pad),0,W),y=clamp(Math.floor(I.c.y-pad),0,H),w=clamp(Math.ceil(I.c.x+pad),0,W)-x,h=clamp(Math.ceil(I.c.y+pad),0,H)-y;if(w<4||h<4)continue;
  // visible eye opening (lids clip the lens), softened by the photo's own sharpness
  const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.translate(-x,-y);m.beginPath();pathPoly(m,I.ring);m.fillStyle='#fff';m.fill();m.setTransform(1,0,0,1,0,0);
  if(state.skinSeg?.protection){m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.hair||state.skinSeg.protection,-x,-y,W,H);m.globalCompositeOperation='source-over';}
  const open=cosmeticBlurTile(mk,0,0,w,h,Math.max(.5,photoMatchBlur(face,W,.8)),true);
  const raw=c.getImageData(x,y,w,h),d=raw.data,src=newCanvas(w,h),sc=src.getContext('2d',{willReadFrequently:true});sc.drawImage(state.img,x/W*state.width,y/H*state.height,w/W*state.width,h/H*state.height,0,0,w,h);const o=sc.getImageData(0,0,w,h).data;
  // reference brightness of the photographed iris (to keep its light, shadow and texture)
  const ys=[];for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=(j*w+i)*4,px=x+i+.5,py=y+j+.5,dd=Math.hypot(px-I.c.x,py-I.c.y);if(dd>r*.45&&dd<r*.92&&open[k+3]>200)ys.push(o[k]*.2126+o[k+1]*.7152+o[k+2]*.0722);}
  ys.sort((a,b)=>a-b);const irisY=ys.length?ys[Math.floor(ys.length*.5)]:60,hiY=ys.length?ys[Math.floor(ys.length*.92)]:irisY+40;
  // Veil: a real pupil is nearly black, so any brightness it has in the photo comes from what sits in front
  // of the eye – eyeglass lenses, haze, flat light. The lens print is seen through the same veil.
  const ps=[];for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=(j*w+i)*4;if(Math.hypot(x+i+.5-I.c.x,y+j+.5-I.c.y)<r*.20&&open[k+3]>200)ps.push(o[k]*.2126+o[k+1]*.7152+o[k+2]*.0722);}
  ps.sort((a,b)=>a-b);const pupilY=ps.length?ps[Math.floor(ps.length*.15)]:20,veil=clamp((pupilY-16)*.95,0,110),veilK=1-veil/255,irisLo=ys.length?ys[Math.floor(ys.length*.25)]:irisY;
  const col=colorRGB(s.color),colY=col[0]*.2126+col[1]*.7152+col[2]*.0722,seed=side==='left'?1.3:4.1,up={x:G.ux,y:G.uy};
  // lens print brightness: pale lenses must still read as pale on a dark iris
  const lift=clamp((colY-irisY)/255,-.4,.6);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const k=(j*w+i)*4,vis=open[k+3]/255;if(vis<.01)continue;
   const px=x+i+.5,py=y+j+.5,dx=px-I.c.x,dy=py-I.c.y,dist=Math.hypot(dx,dy),q=dist/R;if(q>1.06)continue;
   // clear centre (pupil zone) → colour band → soft outer edge
   const inner=clamp((q-.30)/.14,0,1),outer=clamp((1.06-q)/.08,0,1),cover=inner*outer;if(cover<.01)continue;
   const Y0=o[k]*.2126+o[k+1]*.7152+o[k+2]*.0722,Yc=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;
   // reflections stay on top of the lens (catchlights, glasses glare)
   // light reflected by the cornea / eyeglasses sits ON TOP of the lens print
   const refl=Math.min(90,Math.max(0,Y0-irisLo-3)*.82);
   const ang=Math.atan2(dy,dx),spoke=lensNoise(ang,seed)*(.6+.4*Math.sin(q*19+seed)),dots=.5+.5*Math.sin(ang*140+q*60+seed*3);
   const shade=clamp(.72+.33*(Math.min(Y0,irisLo+6)-veil)/Math.max(10,irisLo-veil+6),.6,1.06);
   const pat=1+patK*((spoke-.5)*.55+(dots-.5)*.18)+patK*.18*Math.cos(q*Math.PI*1.6);
   const ringD=ringK*Math.pow(clamp((q-.70)/.30,0,1),1.4)*(q<=1?1:clamp((1.06-q)/.06,0,1));
   // soft shadow of the upper lid on the top of the eye
   const pr=G.project({x:px,y:py}),lid=v47SmoothEyeCurve(G,G.upper,clamp(pr.u,0,1)),lidShade=1-.30*clamp(1-(lid-pr.v)/(r*.55),0,1);
   const k2=amt*cover*vis;
   for(let ch=0;ch<3;ch++){
    let t=(col[ch]*(1+lift*.35))*shade*pat*lidShade;
    t=t*(1-ringD*.82)+12*ringD*.82;
    t=t*veilK+veil*(ch===2?1.02:1)+refl;
    d[k+ch]=clamp(d[k+ch]+(t-d[k+ch])*k2,0,255);
   }
   // wet shine: a soft highlight up and to the outer side of the lens
   if(shineK>0){const hx=dx/R+.32,hy=(dx*0+(dx*up.x+dy*up.y))/R-.38,hs=Math.exp(-(hx*hx+hy*hy)/.035)*shineK*.55*vis*amt;if(hs>.004)for(let ch=0;ch<3;ch++)d[k+ch]=clamp(d[k+ch]+(250-d[k+ch])*hs,0,255);}
  }
  c.putImageData(raw,x,y);
 }
}
// END V4.34 CONTACT LENS
// BEGIN V4.30 EYELID & EYE SIZE
// Kích mí · Dán mí: a double-eyelid crease drawn as light and shadow only (no warping):
// a fine dark crease line parallel to the lash line, a soft shadow on the lid skin just below it
// (cast by the fold) and a faint light on the fold above it. Heights are fractions of this eye's
// width and follow this lid's own curve, so the crease fits round, narrow, hooded or tilted eyes.
function lidShadow(c,W,H,face,bb,painter,amount,blur){
 const x=bb.x0,y=bb.y0,w=bb.x1-bb.x0,h=bb.y1-bb.y0;if(w<2||h<2||!(amount>0))return;
 const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.save();m.translate(-x,-y);painter(m);m.restore();
 const fm=newCanvas(w,h),fc=fm.getContext('2d');paintSkinMaskInto(fc,face,W,H,x,y,'face');m.globalCompositeOperation='destination-in';m.drawImage(fm,0,0);
 const a=blur>.3?cosmeticBlurTile(mk,0,0,w,h,blur,true):m.getImageData(0,0,w,h).data,raw=c.getImageData(x,y,w,h),d=raw.data;
 for(let k=0;k<d.length;k+=4){const t=a[k+3]/255*amount;if(t<.003)continue;d[k]*=1-t*.80;d[k+1]*=1-t;d[k+2]*=1-t*.94;}
 c.putImageData(raw,x,y);
}
// V5.28 BỌNG MẮT (aegyo-sal): a plump light band right under the lower lash line (fullest under the iris, tapering to
// both corners) and the soft shadow of its lower fold. It is painted before the liner and lashes, so the lower lash
// line and the lower lashes sit ON the band (before, the light was painted last and washed the lower lashes out).
const AEGYO_STYLES={natural:{tint:'#fff0e6',amount:20,light:.70,glint:0,shade:.40},korean:{tint:'#fff4ef',amount:32,light:.86,glint:.55,shade:.48},
 doll:{tint:'#ffe3e8',amount:58,light:.80,glint:.70,shade:.42,rose:.5},soft:{tint:'#fff1ea',amount:18,light:.56,glint:0,shade:.26}};
function aegyoBand(face,side,s,W,H,G){
 const lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),ew=G.width,size=clamp(Number(s.aegyoSize??100)/100,.5,1.5);
 const low=u=>v47SmoothEyeCurve(G,lower,clamp(u,0,1)),prof=u=>{const t=clamp((u-.04)/.86,0,1);return Math.pow(Math.sin(Math.PI*t),.62)*(.88+.12*Math.sin(Math.PI*clamp(u*1.1,0,1)));};
 const hgt=u=>ew*.15*size*prof(u),top=[],bot=[],mid=[];
 for(let i=0;i<=24;i++){const u=.03+i/24*.90,v=low(u)-ew*.010;top.push(G.at(u,v));bot.push(G.at(u,v-hgt(u)));mid.push({u,v,h:hgt(u)});}
 return {ew,size,low,hgt,top,bot,mid,poly:[...top,...bot.slice().reverse()]};
}
// V5.60 THE CLIENT'S OWN AEGYO-SAL. Read on the original photo under the middle of the eye: a natural eye bag is a light
// roll right under the lower lashes, a darker fold under it, then the cheek again. 0 = none, 1 = a clear one.
const naturalAegyoCache=new WeakMap();
function naturalAegyo(face,side,W,H){
 if(!state.img)return 0;let per=naturalAegyoCache.get(face);if(!per){per={};naturalAegyoCache.set(face,per);}const lmk=face.landmarks[145],key=side+W+'x'+H+':'+(lmk?(lmk.x*1e4|0)+','+(lmk.y*1e4|0):'');if(per[side]&&per[side].key===key)return per[side].v;
 let v=0;try{const G=eyeGeometry(face,side,W,H);if(G&&G.width>8){const ew=G.width,lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),low=u=>v47SmoothEyeCurve(G,lower,clamp(u,0,1));
   const pts=[];for(const u of [.3,.5,.7])for(let d=.01;d<=.50;d+=.01)pts.push(G.at(u,low(u)-ew*d));const bb=boundsPx(pts,W,H,3);
   if(bb){const w=bb.x1-bb.x0,h=bb.y1-bb.y0,O=originalTile(W,H,bb.x0,bb.y0,w,h),Y=p=>{const x=clamp(Math.round(p.x-bb.x0),0,w-1),y=clamp(Math.round(p.y-bb.y0),0,h-1),k=(y*w+x)*4;return O[k]*.2126+O[k+1]*.7152+O[k+2]*.0722;};
    let sc=0;for(const u of [.3,.5,.7]){const prof=[];for(let d=.01;d<=.50;d+=.01){let t=0;for(const du of [-.03,0,.03])t+=Y(G.at(u+du,low(u+du)-ew*d));prof.push(t/3);}
     /* a real bag: the roll ~.03-.18 of the eye width under the lashes, its fold ~.15-.38, then the cheek */
     const band=Math.max(...prof.slice(2,18)),fold=Math.min(...prof.slice(14,38)),cheek=prof.slice(38,50).reduce((a,b)=>a+b,0)/Math.max(1,prof.slice(38,50).length);
     sc+=clamp((Math.min(band-fold,cheek-fold+4)-2)/Math.max(10,band*.12),0,1);}v=sc/3;}}}catch(e){v=0;}
 per[side]={key,v};return v;
}
// keeps the eye bag's own relief (light roll + fold) after the skin layers evened the under-eye: the shape of the
// original photo is laid back, the makeup's colour stays
// V5.63 how lined the skin is around the eyes (fine creases under the eye and at the outer corner, measured on the
// original photo against the cheek): 0 = smooth young skin, 1 = clearly lined
const wrinkleCache=new WeakMap();
function eyeWrinkleLevel(face){
 if(!state.img)return 0;const hit=wrinkleCache.get(face);if(hit&&hit.img===state.img)return hit.v;let v=0;
 try{const W=state.width,H=state.height,fw=faceSizePx(face,W,H).w,sc=Math.min(1,320/Math.max(1,fw));let tot=0,n=0;
  for(const side of ['left','right']){const G=eyeGeometry(face,side,W,H);if(!G)continue;const ew=G.width,lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),low=u=>v47SmoothEyeCurve(G,lower,clamp(u,0,1));
   const pts=[];for(let u=-.35;u<=1.0;u+=.05)for(let d=.06;d<=.45;d+=.04)pts.push(G.at(u,low(u)-ew*d));const bb=boundsPx(pts,W,H,ew*.2);if(!bb)continue;
   const w=Math.max(8,Math.round((bb.x1-bb.x0)*sc)),h=Math.max(8,Math.round((bb.y1-bb.y0)*sc)),t=newCanvas(w,h),tc=t.getContext('2d',{willReadFrequently:true});tc.drawImage(state.img,bb.x0,bb.y0,bb.x1-bb.x0,bb.y1-bb.y0,0,0,w,h);const d0=tc.getImageData(0,0,w,h).data,Y=new Float32Array(w*h);for(let i=0;i<Y.length;i++)Y[i]=d0[i*4]*.2126+d0[i*4+1]*.7152+d0[i*4+2]*.0722;
   const fws=fw*sc,fine=v41AgeBoxBlur(Y,w,h,Math.max(.6,fws*.0035)),broad=v41AgeBoxBlur(Y,w,h,Math.max(1.5,fws*.018));
   for(const p of pts){const x=clamp(Math.round((p.x-bb.x0)*sc),0,w-1),y=clamp(Math.round((p.y-bb.y0)*sc),0,h-1),i=y*w+x;tot+=clamp(broad[i]-fine[i]-.25,0,17)/Math.max(30,broad[i])*100;n++;}}
  v=n?clamp((tot/n-1.6)/.65,0,1):0;}catch(e){v=0;}
 wrinkleCache.set(face,{img:state.img,v});return v;
}
function keepNaturalAegyo(c,W,H,face){
 if(!state.img)return;for(const side of ['left','right']){const p=naturalAegyo(face,side,W,H);if(!(p>.08))continue;const G=eyeGeometry(face,side,W,H);if(!G)continue;
  const ew=G.width,lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),low=u=>v47SmoothEyeCurve(G,lower,clamp(u,0,1)),top=[],bot=[];
  for(let i=0;i<=20;i++){const u=.02+i/20*.96;top.push(G.at(u,low(u)-ew*.045));/* below the lower lash line: drawn lower lashes stay */bot.push(G.at(u,low(u)-ew*.48*Math.pow(Math.sin(Math.PI*clamp((u-.02)/.96,0,1)),.5)));}
  const poly=[...top,...bot.reverse()],bb=boundsPx(poly,W,H,ew*.12);if(!bb)continue;const x=bb.x0,y=bb.y0,w=bb.x1-x,h=bb.y1-y;if(w<6||h<6)continue;
  const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.translate(-x,-y);m.fillStyle='#fff';m.beginPath();pathPoly(m,poly);m.fill();v4ProtectEyeFeatures(m,face,side,W,H);
  const M=cosmeticBlurTile(mk,0,0,w,h,Math.max(1,ew*.06),true),O=originalTile(W,H,x,y,w,h),raw=c.getImageData(x,y,w,h),d=raw.data,N=w*h,YO=new Float32Array(N),YC=new Float32Array(N);
  for(let i=0;i<N;i++){YO[i]=O[i*4]*.2126+O[i*4+1]*.7152+O[i*4+2]*.0722;YC[i]=d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722;}
  /* V5.63 the bag's VOLUME only: fine lines and creases on it are smaller than this and are not brought back (the wrinkle softening stays) */
  {const rs=Math.max(1,ew*.05),a1=v41AgeBoxBlur(YO,w,h,rs),a2=v41AgeBoxBlur(YC,w,h,rs);YO.set(a1);YC.set(a2);}
  // local means over SKIN only (the eye and lashes in the tile would pull them and turn the restore around)
  const sk=m.getImageData(0,0,w,h).data,Wm=new Float32Array(N),WO=new Float32Array(N),WC=new Float32Array(N);for(let i=0;i<N;i++){const wv=sk[i*4+3]/255;Wm[i]=wv;WO[i]=YO[i]*wv;WC[i]=YC[i]*wv;}
  const rb=Math.max(3,ew*.22),bW=v41AgeBoxBlur(Wm,w,h,rb),bO=v41AgeBoxBlur(WO,w,h,rb),bC=v41AgeBoxBlur(WC,w,h,rb),BO=new Float32Array(N),BC=new Float32Array(N);for(let i=0;i<N;i++){const q=Math.max(1e-4,bW[i]);BO[i]=bO[i]/q;BC[i]=bC[i]/q;}
  const k=clamp(p*1.8,0,1);
  for(let i=0;i<N;i++){const a=M[i*4+3]/255*k;if(a<.01)continue;let delta=((YO[i]-BO[i])-(YC[i]-BC[i]))*a;if(delta<0)delta*=.85;/* the light roll fully, the fold a little softer (no dark circle comes back) */const Yp=d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722,f=(Yp+delta)/Math.max(8,Yp);for(let o=0;o<3;o++)d[i*4+o]=clamp(d[i*4+o]*f,0,255);}
  c.putImageData(raw,x,y);}
}
// V5.62 GIỮ NÉT KHUÔN MẶT: the layers that even the skin (concealer, even tone, finish, smile-line softening, brightening)
// also flattened the face's own form – the sides of the nose, the smile folds, the cheek and chin shading – and the face
// read blurred and "too young". The form band of the ORIGINAL photo (larger than spots and pores, smaller than the face
// light) is compared with the result and, where the makeup weakened it, part of it is laid back (luminance only, so the
// colours of the makeup stay; contour or highlight the makeup added are not undone).
function keepFaceForm(c,W,H,face,k){
 if(!(k>0)||!state.img)return;const fw=faceSizePx(face,W,H).w,box=boundsPx(faceRegionPoints(face,W,H),W,H,fw*.06);if(!box)return;
 const x=box.x0,y=box.y0,w=box.x1-x,h=box.y1-y;if(w<12||h<12||w*h>16e6)return;
 const sc=Math.min(1,300/Math.max(1,fw)),sw=Math.max(8,Math.round(w*sc)),sh=Math.max(8,Math.round(h*sc)),N=sw*sh;
 const grab=(src,sx,sy,sW,sH)=>{const t=newCanvas(sw,sh),tc=t.getContext('2d',{willReadFrequently:true});tc.drawImage(src,sx,sy,sW,sH,0,0,sw,sh);return tc.getImageData(0,0,sw,sh).data;};
 /* V5.68 the form is taken from the prepared skin (concealed, marks faded) when there is one – from the raw photo it also laid the dark marks back */
 const O=RENDER_BASE&&RENDER_BASE.W===W&&RENDER_BASE.H===H?grab(RENDER_BASE.c,x,y,w,h):grab(state.img,x*state.width/W,y*state.height/H,w*state.width/W,h*state.height/H),Cd=grab(c.canvas,x,y,w,h);
 const fm=newCanvas(w,h),fc=fm.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(fc,face,W,H,x,y,'face');const mk=newCanvas(sw,sh),mc=mk.getContext('2d',{willReadFrequently:true});mc.drawImage(fm,0,0,sw,sh);const Md=mc.getImageData(0,0,sw,sh).data;
 const Mw=new Float32Array(N),YO=new Float32Array(N),YC=new Float32Array(N);for(let i=0;i<N;i++){const m=Md[i*4+3]/255;Mw[i]=m;YO[i]=(O[i*4]*.2126+O[i*4+1]*.7152+O[i*4+2]*.0722)*m;YC[i]=(Cd[i*4]*.2126+Cd[i*4+1]*.7152+Cd[i*4+2]*.0722)*m;}
 const fws=fw*sc,r1=Math.max(1,fws*.018),r2=Math.max(3,fws*.12),nb=(a,r)=>{const b=v41AgeBoxBlur(a,sw,sh,r),bw=v41AgeBoxBlur(Mw,sw,sh,r),o=new Float32Array(N);for(let i=0;i<N;i++)o[i]=bw[i]>.02?b[i]/bw[i]:0;return o;};
 const o1=nb(YO,r1),o2=nb(YO,r2),c1=nb(YC,r1),c2=nb(YC,r2),D=new Float32Array(N);
 // V5.64 what the "Trẻ / già làn da" sliders soften on purpose (smile folds, wrinkle lines) is not brought back: inside
 // those zones the restore gives way in proportion to the slider – so a flatter face is just "Rãnh cười" further down
 let soft=null;{const ag=face.settings.age;if(ag&&ag.enabled!==false){const sm=Math.max(0,-(Number(ag.smileLines)||0))/100,wr=Math.max(0,-(Number(ag.wrinkles)||0))/100;if(sm>0||wr>0){try{const G=v41AgeGuides(face,W,H),bx={x0:x,y0:y,x1:x+w,y1:y+h};
   const fz=v41AgeBoxBlur(v41AgePaintPaths(sw,sh,bx,G,'foldZone'),sw,sh,Math.max(1,fws*.02)),wz=wr>0?v41AgeBoxBlur(v41AgePaintPaths(sw,sh,bx,G,'wrinkleZone'),sw,sh,Math.max(1,fws*.03)):null;soft=new Float32Array(N);
   for(let i=0;i<N;i++){const a=clamp(fz[i]*1.6,0,1)*clamp((sm-.05)/.45,0,1)*.8/* V5.86 the smile folds come back only part-way (they read hard and deep) */,b=wz?clamp(wz[i]*1.4,0,1)*clamp((wr-.3)/.6,0,1):0;soft[i]=Math.max(a,b);}}catch(e){soft=null;}}}}
 /* V5.86 the chin: the crease under the lower lip and the shade under the chin come back at half strength (moderate, not stiff) */
 let chinS=null;try{const lmk=face.landmarks,Pp=i=>({x:(lmk[i].x*W-x)*sc,y:(lmk[i].y*H-y)*sc}),cc=newCanvas(sw,sh),cx2=cc.getContext('2d',{willReadFrequently:true}),lipB=Pp(17),chin=Pp(152),ml=Pp(61),mr=Pp(291),wd=Math.hypot(mr.x-ml.x,mr.y-ml.y);
  cx2.fillStyle='#fff';cx2.beginPath();cx2.ellipse((lipB.x+chin.x)/2,(lipB.y+chin.y)/2+wd*.08,wd*.72,Math.max(4,Math.hypot(chin.x-lipB.x,chin.y-lipB.y)*.85),Math.atan2(chin.y-lipB.y,chin.x-lipB.x)-Math.PI/2,0,Math.PI*2);cx2.fill();
  const cd=cx2.getImageData(0,0,sw,sh).data,raw0=new Float32Array(N);for(let i=0;i<N;i++)raw0[i]=cd[i*4+3]/255;chinS=v41AgeBoxBlur(raw0,sw,sh,Math.max(1,fws*.03));}catch(e){chinS=null;}
 for(let i=0;i<N;i++){if(Mw[i]<.05)continue;const bo=o1[i]-o2[i],bc=c1[i]-c2[i],d=bo-bc;if(bo*d>0)D[i]=k*(soft?1-soft[i]:1)*(chinS?1-.5*clamp(chinS[i]*1.3,0,1):1)*Math.sign(d)*Math.min(Math.abs(d),Math.abs(bo));}
 const Ds=v41AgeBoxBlur(D,sw,sh,Math.max(1,fws*.008)),dc=newCanvas(sw,sh),dx=dc.getContext('2d',{willReadFrequently:true}),di=dx.createImageData(sw,sh);
 for(let i=0;i<N;i++){const v=clamp(Math.round(128+Ds[i]*2),0,255);di.data[i*4]=v;di.data[i*4+1]=v;di.data[i*4+2]=v;di.data[i*4+3]=255;}dx.putImageData(di,0,0);
 const up=newCanvas(w,h),ux=up.getContext('2d',{willReadFrequently:true});ux.imageSmoothingEnabled=true;ux.drawImage(dc,0,0,w,h);const U=ux.getImageData(0,0,w,h).data,FM=fc.getImageData(0,0,w,h).data,raw=c.getImageData(x,y,w,h),d=raw.data;
 for(let i=0;i<d.length;i+=4){const m=FM[i+3]/255;if(m<.02)continue;const delta=(U[i]-128)/2*m;if(Math.abs(delta)<.2)continue;const Y=d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722,f=(Y+delta)/Math.max(10,Y);d[i]=clamp(d[i]*f,0,255);d[i+1]=clamp(d[i+1]*f,0,255);d[i+2]=clamp(d[i+2]*f,0,255);}
 c.putImageData(raw,x,y);
}
function renderAegyoSal(c,W,H,face,side,s,G,glintOnly=false){
 const amt=glintOnly?.6:clamp(Number(s.aegyo)/100,0,1);if(!(amt>0))return;
 // V5.60 a client who already has an eye bag keeps it: only its colour (makeup tone) is added; the drawn light, fold and
 // brown fold are used for a missing bag, or to bring the smaller one up to its partner
 const nat=naturalAegyo(face,side,W,H),pair0=naturalAegyo(face,side==='left'?'right':'left',W,H),shapeK=glintOnly?0:clamp(1-nat*.9+Math.max(0,pair0-nat)*.9,.10,1);
 const glitterOn=layerEnabled(face.settings,'shadow')&&face.settings.shadow?.[side]?.lowerGlitter===true;
 const st=AEGYO_STYLES[s.aegyoStyle]||AEGYO_STYLES.korean,B=aegyoBand(face,side,s,W,H,G),ew=B.ew,bb=boundsPx([...B.poly,...B.bot.map(p=>({x:p.x+G.ux*-ew*.05,y:p.y+G.uy*-ew*.05}))],W,H,ew*.08);if(!bb)return;
 const soft=photoMatchBlur(face,W,1);
 // (1) the fold shadow under the band (a real shadow, multiplied into the skin)
 if(shapeK>.12)lidShadow(c,W,H,face,bb,m=>{m.save();clipOval(m,face,W,H);m.strokeStyle='#fff';m.lineCap='round';m.lineJoin='round';
   for(let i=0;i<B.mid.length-1;i++){const a=B.mid[i],b=B.mid[i+1],t=Math.sin(Math.PI*i/(B.mid.length-1)),pa=G.at(a.u,a.v-a.h*1.02),pb=G.at(b.u,b.v-b.h*1.02);m.globalAlpha=clamp(.95*t,0,1);m.lineWidth=Math.max(1,ew*.030*B.size*(.5+.5*t));m.beginPath();m.moveTo(pa.x,pa.y);m.lineTo(pb.x,pb.y);m.stroke();}
   // the band itself stays light: cut it out of the shadow
   m.globalCompositeOperation='destination-out';m.globalAlpha=1;m.beginPath();pathPoly(m,B.poly);m.closePath();m.fillStyle='#fff';m.fill();m.restore();v4ProtectEyeFeatures(m,face,side,W,H);},
  amt*shapeK*st.shade*((s.aegyoTone||'auto')==='plain'?1.05:.78),Math.max(soft,ew*.022));/* V5.58 a softer fold under a coloured band */
 // (1b) V5.59 NẾP BỌNG – a light brown (contour-coloured) stroke laid in the fold under the band and only partly blended,
 // as artists press a little contour shade there so the roll reads; strongest under the middle, fading to both ends
 {const fk=glintOnly||face.aegyoFoldOn===false?0:clamp(Number(s.aegyoFold??50)/100,0,1)*Math.max(shapeK,.85)/* V5.61 a natural bag gets the brown fold too (switch in the look panel) */;if(fk>.04){const fs=face.settings,cc=layerEnabled(fs,'contour')&&fs.contour?.color?fs.contour.color:'#8d6a58',col=mixHex(cc,'#a5806b',.30);
  const bb2=boundsPx(B.mid.map(q=>G.at(q.u,q.v-q.h*1.25)),W,H,ew*.10);
  if(bb2)maskPatch(c,W,H,bb2,m=>{m.save();clipOval(m,face,W,H);m.strokeStyle='#fff';m.lineCap='round';m.lineJoin='round';
    for(let i=0;i<B.mid.length-1;i++){const a=B.mid[i],b=B.mid[i+1],t=Math.pow(Math.sin(Math.PI*(i+.5)/(B.mid.length-1)),.8),pa=G.at(a.u,a.v-a.h*1.10),pb=G.at(b.u,b.v-b.h*1.10);m.globalAlpha=clamp(t,0,1);m.lineWidth=Math.max(1.4,ew*.068*B.size*(.55+.45*t));m.beginPath();m.moveTo(pa.x,pa.y);m.lineTo(pb.x,pb.y);m.stroke();}
    m.globalCompositeOperation='destination-out';m.globalAlpha=.85;m.beginPath();pathPoly(m,B.poly);m.closePath();m.fillStyle='#fff';m.fill();m.restore();v4ProtectEyeFeatures(m,face,side,W,H);},
   {face,protectOcclusion:true,cosmetic:{sheer:18,coverage:85,texture:94,softness:50},mode:'shadow',color:col,strength:Math.min(1,fk*1.5*(.6+.4*amt)),photoBlur:Math.max(soft,ew*.020)});}}
 // (2) the light: the whole band, plus a brighter core in its upper middle (reads as a rounded, plump roll)
 if(!glintOnly)maskPatch(c,W,H,bb,m=>{m.save();clipOval(m,face,W,H);m.fillStyle='#fff';m.globalAlpha=.80;m.beginPath();pathPoly(m,B.poly);m.closePath();m.fill();
   const core=[...B.mid.map(q=>G.at(q.u,q.v-q.h*.12)),...B.mid.slice().reverse().map(q=>G.at(q.u,q.v-q.h*.62))];m.globalAlpha=.75;m.beginPath();pathPoly(m,core);m.closePath();m.fill();m.restore();v4ProtectEyeFeatures(m,face,side,W,H);},
  {face,protectOcclusion:true,mode:'illuminate',color:st.tint,colorAmount:st.amount,strength:Math.min(1,amt*st.light*1.35*((s.aegyoTone||'auto')==='plain'?1:.66)*(.25+.75*shapeK)),photoBlur:Math.max(soft,ew*.028*B.size)});/* V5.58 with a tone the band is lit softly – white light washed the colour out */
 // (3) a rosy tint on the doll style (the pink under-eye of the reference makeups)
 if(st.rose&&!glintOnly)maskPatch(c,W,H,bb,m=>{m.save();clipOval(m,face,W,H);m.fillStyle='#fff';m.globalAlpha=.7;m.beginPath();pathPoly(m,B.poly);m.closePath();m.fill();m.restore();v4ProtectEyeFeatures(m,face,side,W,H);},
  {face,protectOcclusion:true,cosmetic:{sheer:55,coverage:45,texture:96,softness:95},mode:'blush',color:'#f2a0ae',strength:amt*st.rose*.45,photoBlur:Math.max(soft,ew*.035)});
 // (3b) V5.55 the band's colour in the makeup's tone (or a chosen shade): a sheer wash of colour on the light band
 {const tone=s.aegyoTone||'auto';if(tone!=='plain'&&!glintOnly){const fs=face.settings,bl=fs.blush?.[side],sh=fs.shadow?.[side],pick=layerEnabled(fs,'blush')&&bl?.color?bl.color:layerEnabled(fs,'shadow')&&sh?.color?sh.color:'#f2b6a6';
  const col=({champagne:'#f3d3b4',peach:'#f6b9a0',pink:'#f3a9bb',rose:'#dca0a0'})[tone]||mixHex(mixHex(pick,'#f7b3a4',.35),'#ffe6dc',.18);/* auto: the blush in a soft peach-pink */
  maskPatch(c,W,H,bb,m=>{m.save();clipOval(m,face,W,H);m.fillStyle='#fff';m.globalAlpha=.85;m.beginPath();pathPoly(m,B.poly);m.closePath();m.fill();m.restore();v4ProtectEyeFeatures(m,face,side,W,H);},
   {face,protectOcclusion:true,cosmetic:{sheer:50,coverage:50,texture:96,softness:95},mode:'blush',color:col,strength:amt*(tone==='auto'?.72:.80),photoBlur:Math.max(soft,ew*.04)});}}
 // (4) shimmer: fine glints on the band – the style's own (for a drawn bag), or the eyeshadow's "Nhũ bọng mắt"
 const gl=glitterOn?Math.max(st.glint||0,.6):face.aegyoGlitterOn===false?0:Math.max(st.glint||0,nat>.5?.45:0);if(gl>0){let seed=(side==='left'?7:19)+Math.round(ew);const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};const dots=[];
  for(let i=0;i<Math.round(10+ew*.10);i++){const q=B.mid[1+Math.floor(rnd()*(B.mid.length-2))],p=G.at(q.u+(rnd()-.5)*.03,q.v-q.h*(.15+.55*rnd()));dots.push({p,r:Math.max(.6,ew*(.0045+.004*rnd())),a:.5+.5*rnd()});}
  maskPatch(c,W,H,bb,m=>{for(const d of dots){const g=m.createRadialGradient(d.p.x,d.p.y,0,d.p.x,d.p.y,d.r);g.addColorStop(0,`rgba(255,255,255,${d.a})`);g.addColorStop(1,'rgba(255,255,255,0)');m.fillStyle=g;m.beginPath();m.arc(d.p.x,d.p.y,d.r,0,Math.PI*2);m.fill();}v4ProtectEyeFeatures(m,face,side,W,H);},
   {face,protectOcclusion:true,mode:'illuminate',color:'#ffffff',strength:amt*gl,photoBlur:Math.max(.3,soft*.6)});}
}
function renderEyelid(c,W,H,face){
 const cfg=face.settings.eyelid;if(!cfg||cfg.enabled===false)return;
 for(const side of ['left','right']){
  const s=cfg[side];if(!s||s.enabled===false)continue;
  if(Number(s.aegyo)>0&&s.aegyoOn!==false){const GA=eyeGeometry(face,side,W,H);if(GA)renderAegyoSal(c,W,H,face,side,s,GA);}
  else if(layerEnabled(face.settings,'shadow')&&face.settings.shadow?.[side]?.lowerGlitter===true){const GA=eyeGeometry(face,side,W,H);if(GA)renderAegyoSal(c,W,H,face,side,s,GA,true);}
  if(!(s.intensity>0))continue;
  const G=eyeGeometry(face,side,W,H);if(!G)continue;
  const ew=G.width,style=s.style||'parallel',amt=clamp(s.intensity/100,0,1),hK=clamp(Number(s.height??50)/100,0,1),depth=clamp(Number(s.depth??50)/100,0,1);
  const lid=u=>v47SmoothEyeCurve(G,G.upper,clamp(u,0,1)),gap=u=>Math.max(ew*.06,v47SmoothEyeCurve(G,G.brow,clamp(u,0,1))-lid(u));
  const H0=ew*(.05+.10*hK)*(style==='tape'?.85:1);
  // profile from the inner end (u≈1) to just past the outer corner (u<0)
  const prof=u=>{const t=clamp(1-u,0,1.1);
   if(style==='tapered')return clamp(Math.pow(clamp((1-u)/.62,0,1),.85),0,1)*(.92+.08*t);   // rẻ quạt: merges into the lid at the inner corner
   if(style==='natural')return .55+.45*Math.pow(clamp(t,0,1),.7);
   return .80+.20*Math.pow(clamp(t,0,1),.8);};                                                  // song song / dán mí
  const uIn=style==='tapered'?.98:style==='natural'?.92:.95,uOut=-.07,N=36,crease=[];
  for(let i=0;i<=N;i++){const u=uIn+(uOut-uIn)*i/N,base=lid(u)+(u<0?u*ew*.10:0),h=Math.min(H0*prof(u),gap(u)*.42);
   const fade=clamp((uIn-u)/.10,0,1)*clamp((u-uOut)/.10,0,1);crease.push({p:G.at(u,base+h),h,fade,u});}
  const pad=ew*.12,bb=boundsPx(crease.flatMap(q=>[G.at(q.u,lid(q.u)),G.at(q.u,lid(q.u)+q.h*1.9+ew*.04)]),W,H,pad);if(!bb)continue;
  const stroke=(m,offset,width,alpha)=>{m.save();clipOval(m,face,W,H);m.strokeStyle='#fff';m.lineCap='round';m.lineJoin='round';
   for(let i=0;i<crease.length-1;i++){const a=crease[i],b=crease[i+1],o=offset(a),o2=offset(b);m.globalAlpha=clamp(alpha*(a.fade+b.fade)/2,0,1);m.lineWidth=width(a);
    const pa=G.at(a.u,G.project(a.p).v+o),pb=G.at(b.u,G.project(b.p).v+o2);m.beginPath();m.moveTo(pa.x,pa.y);m.lineTo(pb.x,pb.y);m.stroke();}
   m.restore();v4ProtectEyeFeatures(m,face,side,W,H);};
  const soft=photoMatchBlur(face,W,1);
  // (a) shadow on the lid skin just under the fold, (b) the crease line itself – both as a real shadow
  // (multiplied into the skin, slightly warm) so the fold reads as depth, not as a drawn line.
  lidShadow(c,W,H,face,bb,m=>stroke(m,q=>-q.h*.16,q=>Math.max(1,q.h*.36),.9),amt*(.14+.26*depth),Math.max(soft,ew*.014));
  lidShadow(c,W,H,face,bb,m=>stroke(m,()=>0,()=>Math.max(1,ew*(style==='tape'?.013:.018)),1),amt*(.45+.25*depth),Math.max(soft*.8,ew*(style==='tape'?.004:.0065)));
  // (c) a faint light on the fold above the crease
  maskPatch(c,W,H,bb,m=>stroke(m,q=>q.h*.55+ew*.022,()=>Math.max(1,ew*.045),.7),{face,protectFace:true,protectOcclusion:true,mode:'illuminate',color:'#fff3ea',strength:amt*.16,photoBlur:Math.max(soft,ew*.03)});
 }
}
// Mắt to · nhỏ: only when the user moves the slider (0 = the real eye). The warp covers the eye
// opening and lids only, fading to zero before the cheek, brow and temple, so the face never puffs.
function warpEyeRegion(c,W,H,G,cx,cy,kx,ky,rx,ry){
 const ex=Math.abs(rx*G.tx)+Math.abs(ry*G.ux),ey=Math.abs(rx*G.ty)+Math.abs(ry*G.uy),x0=clamp(Math.floor(cx-ex-2),0,W),y0=clamp(Math.floor(cy-ey-2),0,H),x1=clamp(Math.ceil(cx+ex+2),0,W),y1=clamp(Math.ceil(cy+ey+2),0,H),w=x1-x0,h=y1-y0;
 if(!(Math.max(Math.abs(kx),Math.abs(ky))>.002)||w<6||h<6)return;
 const src=c.getImageData(x0,y0,w,h),out=c.createImageData(w,h),sd=src.data,od=out.data;od.set(sd);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const px=x0+x+.5-cx,py=y0+y+.5-cy,a0=px*G.tx+py*G.ty,b0=px*G.ux+py*G.uy,u=a0/rx,v=b0/ry,q=u*u+v*v;if(q>=1)continue;
  const f=(1-q)*(1-q),a2=a0/(1+kx*f),b2=b0/(1+ky*f),sx=cx+a2*G.tx+b2*G.ux-x0-.5,sy=cy+a2*G.ty+b2*G.uy-y0-.5;if(sx<0||sy<0||sx>w-1.001||sy>h-1.001)continue;
  const ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,a=(iy*w+ix)*4,b=a+4,cc=a+w*4,dd=cc+4,o=(y*w+x)*4;
  for(let ch=0;ch<3;ch++)od[o+ch]=(sd[a+ch]*(1-fx)+sd[b+ch]*fx)*(1-fy)+(sd[cc+ch]*(1-fx)+sd[dd+ch]*fx)*fy;
 }
 c.putImageData(out,x0,y0);
}
function eyeOpening(face,side,W,H,G){const lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H);let open=0;for(const u of [.35,.5,.65])open+=(v47SmoothEyeCurve(G,G.upper,u)-v47SmoothEyeCurve(G,lower,u))/3;return Math.max(1,open);}
function renderEyeSize(c,W,H,face){
 const cfg=face.settings.eyesize;if(!cfg||cfg.enabled===false)return;
 for(const side of ['left','right']){
  const s=cfg[side];if(!s||s.enabled===false)continue;const size=clamp(Number(s.size)||0,-100,100)/100,shape=clamp(Number(s.shape)||0,-100,100)/100;if(!size&&!shape)continue;
  const G=eyeGeometry(face,side,W,H);if(!G)continue;
  const ring=points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H),cx=ring.reduce((a,p)=>a+p.x,0)/ring.length,cy=ring.reduce((a,p)=>a+p.y,0)/ring.length,open=eyeOpening(face,side,W,H,G);
  const k=size*(size>0?.16:.12),kx=k-.05*shape,ky=k+.10*shape;
  warpEyeRegion(c,W,H,G,cx,cy,kx,ky,G.width*.80,Math.max(G.width*.36,open*1.9));
 }
}
// Suggestion only (applied when the user taps it): bring the visibly smaller eye up to its partner
// on a near-frontal face. Nothing is changed automatically.
function suggestEyeBalance(face){
 const W=state.previewW||photo.width,H=state.previewH||photo.height,out={left:0,right:0},G={left:eyeGeometry(face,'left',W,H),right:eyeGeometry(face,'right',W,H)};
 if(!G.left||!G.right)return out;
 const B=eyeBalance(face,'left',W,H,G.left);if(Math.abs(B.yaw)>.06)return out;
 const area=side=>G[side].width*eyeOpening(face,side,W,H,G[side]),al=area('left'),ar=area('right'),small=al<ar?'left':'right',ratio=Math.max(al,ar)/Math.max(1,Math.min(al,ar));
 if(ratio>1.04)out[small]=Math.round(clamp((Math.sqrt(ratio)-1)/.16*100,0,60));
 return out;
}
function renderEyeSizeEditor(area,face){
 const cfg=ensureSettings(face).eyesize,panel=document.createElement('div');panel.className='surface-editor';
 const note=document.createElement('p');note.className='control-caption';note.textContent='0 = mắt thật. Kéo + để to hơn, − để nhỏ hơn; “Dài ↔ tròn” chỉ đổi tỉ lệ cao / rộng. Chỉ vùng mắt thay đổi.';panel.append(note);
 const bal=document.createElement('button');bal.type='button';bal.className='outline small';bal.textContent='✦ Gợi ý cân hai mắt';bal.onclick=()=>{const sug=suggestEyeBalance(face);checkpoint();const was=layerEnabled(face.settings,'eyesize');cfg.enabled=true;for(const side of ['left','right'])Object.assign(cfg[side],{enabled:true,size:sug[side],shape:cfg[side].shape||0});recordLayerActivation(face,'eyesize',was);renderControls();scheduleRender();setStatus(sug.left||sug.right?`Đã gợi ý: mắt ${sug.left?'trái':'phải'} ảnh +${sug.left||sug.right} để cân với mắt còn lại. Có thể kéo lại hoặc Hoàn tác.`:'Hai mắt đã cân (hoặc mặt đang nghiêng), không cần chỉnh.');};panel.append(bal);
 const reset=document.createElement('button');reset.type='button';reset.className='text-button';reset.textContent='Về mắt thật (0)';reset.onclick=()=>{checkpoint();for(const side of ['left','right'])Object.assign(cfg[side],{size:0,shape:0});renderControls();scheduleRender();};panel.append(reset);
 area.prepend(panel);
}
// END V4.30 EYELID & EYE SIZE
// V4.29: how far to open an eye so it sits in proportion with THIS face (used by the eye-size suggestion).
// • eyes that are small for the face (eye width / face width below the ideal) are opened more;
// • narrow or hooded eyes are opened more in height than in width, so they read rounder, not wider;
// • on a near-frontal face the visibly smaller eye is brought up toward its partner.
const EYE_IDEAL_RATIO=.235;
function eyeBalance(face,side,W,H,G){
 const fw=Math.max(1,faceSizePx(face,W,H).w),ratio=G.width/fw,lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H);
 let open=0;for(const u of [.35,.5,.65])open+=(v47SmoothEyeCurve(G,G.upper,u)-v47SmoothEyeCurve(G,lower,u))/G.width/3;
 const need=clamp((EYE_IDEAL_RATIO-ratio)/EYE_IDEAL_RATIO,0,.22),narrow=clamp((.30-open)/.12,0,1);
 let k=.045+need*.36;
 const other=eyeGeometry(face,side==='left'?'right':'left',W,H),lm=face.raw||face.landmarks,F=faceFrame(face,W,H),nose=pxy(lm[4],W,H),l=pxy(lm[234],W,H),r=pxy(lm[454],W,H);
 const yaw=((nose.x-(l.x+r.x)/2)*F.rx+(nose.y-(l.y+r.y)/2)*F.ry)/fw;
 if(other&&Math.abs(yaw)<.05&&other.width>G.width)k+=Math.min(.045,(other.width-G.width)/other.width*.6);
 return {kx:k*.85,ky:k*(1.05+.45*narrow),ratio,open,yaw};
}
// END V4.25 EYE POP
// V4.74 a glasses rim (or any thin bright strand) crossing the lashes is IN FRONT of them. Thin bright lines of the
// original photo inside the lash area are put back over the drawn lashes, so the frame is never hidden by lashes.
const glassesCache=new WeakMap();
function faceWearsGlasses(face){
 // the segmenter marks glasses (frames, nose pads, temples) as "other" – not hair; look for them around the eyes
 const seg=state.skinSeg;if(!seg?.protection)return false;const key=(seg.protection.width)+':'+finishFaceSignature(face);const hit=glassesCache.get(face);if(hit&&hit.key===key)return hit.v;
 const lm=face.landmarks,xs=[33,133,263,362,6,168].map(i=>lm[i].x),ys=[33,133,263,362,6,168].map(i=>lm[i].y),ew=Math.abs(lm[33].x-lm[133].x);
 const x0=Math.min(...xs)-ew*.6,x1=Math.max(...xs)+ew*.6,y0=Math.min(...ys)-ew*.55,y1=Math.max(...ys)+ew*.75,S=64,sh=Math.max(8,Math.round(S*(y1-y0)/(x1-x0)*state.height/state.width));
 const grab=src=>{const g=newCanvas(S,sh).getContext('2d',{willReadFrequently:true});g.drawImage(src,x0*src.width,y0*src.height,(x1-x0)*src.width,(y1-y0)*src.height,0,0,S,sh);return g.getImageData(0,0,S,sh).data;};
 const P=grab(seg.protection),Hh=grab(seg.hair);let n=0;for(let k=3;k<P.length;k+=4)if(P[k]>20&&Hh[k]<60)n++;
 // measured: glasses photos 40–46 such cells, bare faces 0–3
 const v=n>=Math.max(14,S*sh*.011);glassesCache.set(face,{key,v});return v;
}
function restoreFrontOccluders(c,W,H,face,side,R){
 const bb=R?.bb;if(!bb||!state.img||!faceWearsGlasses(face))return;const G=R.G,ew=G.width;
 const x=clamp(Math.floor(bb.x0),0,W),y=clamp(Math.floor(bb.y0),0,H),w=clamp(Math.ceil(bb.x1),0,W)-x,h=clamp(Math.ceil(bb.y1),0,H)-y;if(w<6||h<6)return;
 const oc=newCanvas(w,h).getContext('2d',{willReadFrequently:true});oc.drawImage(state.img,x/W*state.width,y/H*state.height,w/W*state.width,h/H*state.height,0,0,w,h);
 const o=oc.getImageData(0,0,w,h).data,n=w*h,Y=new Float32Array(n);for(let i=0;i<n;i++){const k=i*4;Y[i]=o[k]*.2126+o[k+1]*.7152+o[k+2]*.0722;}
 const r=Math.max(2,Math.round(ew*.045)),M=skinFinishBlur(Y,w,h,r),hp=new Float32Array(n);for(let i=0;i<n;i++)hp[i]=Y[i]-M[i];
 // exclude the eye opening (catch-lights, sclera) and require a LINE: a bright pixel only counts if bright pixels continue on both sides
 const em=newCanvas(w,h).getContext('2d',{willReadFrequently:true});em.translate(-x,-y);em.fillStyle='#fff';em.beginPath();pathPoly(em,points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H));em.closePath();em.fill();em.lineWidth=Math.max(1.5,ew*.03);em.strokeStyle='#fff';em.stroke();
 const eye=em.getImageData(0,0,w,h).data,step=Math.max(2,Math.round(ew*.035)),lo=10,hi=24,cand=new Float32Array(n);
 for(let yy=1;yy<h-1;yy++)for(let xx=0;xx<w;xx++){const i=yy*w+xx;if(eye[i*4+3]>40)continue;const v=hp[i];if(v<lo)continue;cand[i]=clamp((v-lo)/(hi-lo),0,1);}
 const keep=new Float32Array(n);let lit=0;
 for(let yy=1;yy<h-1;yy++)for(let xx=step;xx<w-step;xx++){const i=yy*w+xx;if(!cand[i])continue;
  let L=0,Rr=0;for(let dy=-2;dy<=2;dy++){const yl=yy+dy;if(yl<0||yl>=h)continue;L=Math.max(L,cand[yl*w+xx-step]);Rr=Math.max(Rr,cand[yl*w+xx+step]);}
  let U=0,D=0;for(let dx=-2;dx<=2;dx++){const xu=xx+dx;if(xu<0||xu>=w)continue;if(yy-step>=0)U=Math.max(U,cand[(yy-step)*w+xu]);if(yy+step<h)D=Math.max(D,cand[(yy+step)*w+xu]);}
  const line=Math.max(Math.min(L,Rr),Math.min(U,D));if(line>.15){keep[i]=cand[i]*Math.min(1,line*1.4);lit++;}}
 // a real rim is a long line; a few scattered bright pixels (skin glints) are ignored
 if(lit<ew*.6)return;
 const img=c.getImageData(x,y,w,h),d=img.data;
 for(let i=0;i<n;i++){let a=keep[i];if(!a){const xx=i%w,yy=(i/w)|0;let m2=0;for(const j of [i-1,i+1,i-w,i+w])if(j>=0&&j<n&&Math.abs((j%w)-xx)<=1)m2=Math.max(m2,keep[j]);a=m2*.5;if(!a)continue;}
  const k=i*4;for(let ch=0;ch<3;ch++)d[k+ch]+=(o[k+ch]-d[k+ch])*a;}
 c.putImageData(img,x,y);
}
// V5.10 THE CLIENT'S OWN LASHES, like the brow transplant: the real upper lashes are lifted off the photo (thin dark
// strands that cross the lid direction – a lid crease or shadow runs along the lid and is ignored), lengthened along
// their own direction from the lash line (a mascara "lengthening" effect) and coated with the lash colour. On a
// sharp photo with visible lashes this gives the softest, most natural result; drawn lashes then only fill in.
const lashHairCache=new WeakMap();
function lashGauss(src,w,h,sigma){
 const r=Math.max(1,Math.ceil(sigma*2.8)),k=new Float32Array(2*r+1);let ks=0;for(let i=-r;i<=r;i++){k[i+r]=Math.exp(-i*i/(2*sigma*sigma));ks+=k[i+r];}for(let i=0;i<k.length;i++)k[i]/=ks;
 const t=new Float32Array(w*h),o=new Float32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let i=-r;i<=r;i++)s+=src[y*w+clamp(x+i,0,w-1)]*k[i+r];t[y*w+x]=s;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let i=-r;i<=r;i++)s+=t[clamp(y+i,0,h-1)*w+x]*k[i+r];o[y*w+x]=s;}
 return o;
}
function nativeLashHairMap(face,side){
 if(!state.img||!face)return null;const lm=face.raw||face.landmarks;let per=lashHairCache.get(face);if(!per){per=new Map();lashHairCache.set(face,per);}
 const ids=side==='left'?EYE_LEFT:EYE_RIGHT,key=side+'|'+ids.map(i=>lm[i]?(lm[i].x*1e4|0)+','+(lm[i].y*1e4|0):'').join(';');if(per.has(key))return per.get(key);
 let out=null;
 try{
  const SW=state.width,SH=state.height,G0=eyeGeometry(face,side,SW,SH);
  if(G0&&G0.width>=55){const G=fitEyeToLashLine(face,side,G0),Wd=G.width,top=.34;
   const corners=[];for(const u of [-.08,.5,1.06])for(const v of [-.03,top])corners.push(G.at(u,v47SmoothEyeCurve(G,G.upper,clamp(u,0,1))+v*Wd));
   const box=boundsPx(corners,SW,SH,Wd*.04);if(box){const bw=Math.round(box.x1-box.x0),bh=Math.round(box.y1-box.y0);
    if(bw>8&&bh>8&&bw*bh<4e6){
     const cv=newCanvas(bw,bh),cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(state.img,-box.x0,-box.y0);const d=cx.getImageData(0,0,bw,bh).data,N=bw*bh,Y=new Float32Array(N);
     for(let i=0;i<N;i++){const k=i*4;Y[i]=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;}
     // band above the lash line only (not the eye opening, not the brow, not hair)
     const mk=newCanvas(bw,bh),mc=mk.getContext('2d',{willReadFrequently:true});mc.translate(-box.x0,-box.y0);mc.beginPath();
     for(let i=0;i<=24;i++){const u=-.07+i/24*1.12;const p=G.at(u,v47SmoothEyeCurve(G,G.upper,clamp(u,0,1))-Wd*.012);i?mc.lineTo(p.x,p.y):mc.moveTo(p.x,p.y);}
     for(let i=24;i>=0;i--){const u=-.07+i/24*1.12,base=v47SmoothEyeCurve(G,G.upper,clamp(u,0,1)),browGap=v47SmoothEyeCurve(G,G.brow,clamp(u,0,1))-base,p=G.at(u,base+Math.min(top*Wd,browGap*.80));mc.lineTo(p.x,p.y);}
     mc.closePath();mc.fillStyle='#fff';mc.fill();mc.globalCompositeOperation='destination-out';mc.beginPath();pathPoly(mc,points(face,ids,SW,SH));mc.closePath();mc.fill();
     if(state.skinSeg?.hair)mc.drawImage(state.skinSeg.hair,0,0,SW,SH);
     const M=mc.getImageData(0,0,bw,bh).data;
     const ys=[];for(let i=0;i<N;i+=3)if(M[i*4+3]>128)ys.push(Y[i]);ys.sort((a,b)=>a-b);if(ys.length<40)throw 0;const med=ys[Math.floor(ys.length*.55)];
     const K=new Float32Array(N),YK=new Float32Array(N);for(let i=0;i<N;i++){const k=(M[i*4+3]>60&&Y[i]>med*.82)?1:0;K[i]=k;YK[i]=Y[i]*k;}
     const rb=Math.max(3,Wd*.07),Kb=skinFinishBlur(K,bw,bh,rb),Yb=skinFinishBlur(YK,bw,bh,rb);
     // thin dark lines (Hessian ridge, two scales); a line running ALONG the lid (crease, fold, lid shadow, the
     // root band) is rejected, a line crossing it (a lash, also the slanted outer-corner lashes) is kept
     const s1=Math.max(.7,Wd*.0045),R=new Float32Array(N),NX=new Float32Array(N),NY=new Float32Array(N);
     for(const sg of [s1,s1*1.9]){const Yg=lashGauss(Y,bw,bh,sg),nrm=sg*sg;
      for(let y=1;y<bh-1;y++)for(let x=1;x<bw-1;x++){const i=y*bw+x;if(M[i*4+3]<20)continue;
       const hxx=Yg[i+1]-2*Yg[i]+Yg[i-1],hyy=Yg[i+bw]-2*Yg[i]+Yg[i-bw],hxy=(Yg[i+bw+1]-Yg[i+bw-1]-Yg[i-bw+1]+Yg[i-bw-1])/4;
       const m=(hxx+hyy)/2,q=Math.sqrt(((hxx-hyy)/2)**2+hxy*hxy),l1=m+q,l2=m-q;if(l1<=0)continue;
       const r=(l1-1.2*Math.max(0,l2))*nrm;if(r>R[i]){R[i]=r;let ex=hxy,ey=l1-hxx;if(Math.abs(ex)+Math.abs(ey)<1e-6){ex=l1-hyy;ey=hxy;}const L=Math.hypot(ex,ey)||1;NX[i]=ex/L;NY[i]=ey/L;}}}
     const VR=new Float32Array(N),DK=new Float32Array(N);const map=document.createElement('canvas');map.width=bw;map.height=bh;/* cached: not a released render temp */const mp=map.getContext('2d',{willReadFrequently:true}),img=mp.createImageData(bw,bh),A=new Float32Array(N);let sum=0,cnt=0;
     const nb=12,slopeW=new Float32Array(nb),slopeS=new Float32Array(nb),tx=G.tx,ty=G.ty,ux=G.ux,uy=G.uy,curve=u=>v47SmoothEyeCurve(G,G.upper,clamp(u,0,1));
     // the LOCAL lid direction (the lid bends steeply at both corners) and the height above the lash line
     const nt=48,ltx=new Float32Array(nt),lty=new Float32Array(nt),cvv=new Float32Array(nt);for(let k=0;k<nt;k++){const u=-.1+k/(nt-1)*1.2,dv=(curve(u+.02)-curve(u-.02))/.04,ax=tx*Wd+ux*dv,ay=ty*Wd+uy*dv,L=Math.hypot(ax,ay)||1;ltx[k]=ax/L;lty[k]=ay/L;cvv[k]=curve(u);}
     for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const i=y*bw+x;if(M[i*4+3]<20)continue;cnt++;if(R[i]<=0)continue;
      const px=x+box.x0-G.outer.x,py=y+box.y0-G.outer.y,pu=(px*tx+py*ty)/Wd,kk=clamp(Math.round((pu+.1)/1.2*(nt-1)),0,nt-1),vrel=(px*ux+py*uy-cvv[kk])/Wd,root=clamp((vrel-.006)/.03,0,1);if(root<=0)continue;
      const ref=Kb[i]>.05?Yb[i]/Kb[i]:med,v=Y[i],across=Math.abs(NX[i]*ltx[kk]+NY[i]*lty[kk]),orient=clamp((across-.42)/.33,0,1)*root;
      const ridge=clamp((R[i]-1.2)/7,0,1),dark=clamp((ref-v)/Math.max(10,ref*.26),0,1),tipFade=1-.38*clamp((vrel-.05)/.22,0,1),a=Math.pow(ridge,.85)*Math.sqrt(dark)*orient*tipFade*M[i*4+3]/255;if(a>=.02){A[i]=a;VR[i]=vrel;DK[i]=(ref-v)/Math.max(1,ref);}}
     const L=Math.max(3,Wd*.032)/4,Aat=(x,y)=>{const xi=Math.round(x),yi=Math.round(y);return xi<0||yi<0||xi>=bw||yi>=bh?0:A[yi*bw+xi];};
     // pass 2: keep only long strokes (a lash is long, skin texture is a short blob) and collect, along the eye,
     // the direction the strokes share (lashes in one stretch of the lid run parallel, texture points every way)
     const A2=new Float32Array(N),TH=new Float32Array(N),PB=new Uint8Array(N),bc=new Float32Array(nb),bs=new Float32Array(nb),bw2=new Float32Array(nb);
     for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const i=y*bw+x;let a=A[i];if(a<=0)continue;
      const lx=-NY[i],ly=NX[i];let al=0;for(let k=1;k<=4;k++)al+=Aat(x+lx*L*k,y+ly*L*k)+Aat(x-lx*L*k,y-ly*L*k);al/=8;a=Math.min(a,al*1.7);
      {const xa=clamp(Math.round(x+NX[i]),0,bw-1),ya=clamp(Math.round(y+NY[i]),0,bh-1),xb=clamp(Math.round(x-NX[i]),0,bw-1),yb=clamp(Math.round(y-NY[i]),0,bh-1);if(R[i]<R[ya*bw+xa]||R[i]<R[yb*bw+xb])a*=.30;}
      if(a<.02)continue;
      const du=lx*tx+ly*ty,dv=lx*ux+ly*uy,th=Math.atan2(dv,du),pu=((x+box.x0-G.outer.x)*tx+(y+box.y0-G.outer.y)*ty)/Wd,b=clamp(Math.floor(pu*nb),0,nb-1);
      A2[i]=a;TH[i]=th;PB[i]=b;bc[b]+=a*Math.cos(2*th);bs[b]+=a*Math.sin(2*th);bw2[b]+=a;}
     const thB=[],coB=[],slope=[],reachL=[];let dkS=0,dkN=0;let coSum=0,coW=0;
     for(let b=0;b<nb;b++){let c2=0,s2=0,w2=0;for(let d=-1;d<=1;d++){const j=b+d;if(j<0||j>=nb)continue;const k=d?.5:1;c2+=bc[j]*k;s2+=bs[j]*k;w2+=bw2[j]*k;}
      const th=Math.atan2(s2,c2)/2,co=w2>0?Math.hypot(c2,s2)/w2:0;thB.push(th);coB.push(co);coSum+=co*bw2[b];coW+=bw2[b];
      let du=Math.cos(th),dv=Math.sin(th);if(dv<0){du=-du;dv=-dv;}const u=(b+.5)/nb,fan=-.75+1.0*u,meas=clamp(du/Math.max(.2,dv),-1.6,1.6),w=clamp(bw2[b]/Math.max(1,Wd*.5),0,1)*clamp((co-.25)/.35,0,1);slope.push(fan*(1-w)+meas*w);}
     for(let i=0;i<N;i++){let a=A2[i];if(a<=0)continue;const b=PB[i],agree=(1+Math.cos(2*(TH[i]-thB[b])))/2;a*=clamp((coB[b]-.18)/.4,0,1)*agree*agree;if(a<.02)continue;
      img.data[i*4]=img.data[i*4+1]=img.data[i*4+2]=255;img.data[i*4+3]=Math.round(255*Math.pow(clamp(a*1.3,0,1),1.35));sum+=a;if(a>.25){reachL.push(VR[i]);dkS+=DK[i];dkN++;}}
     mp.putImageData(img,0,0);
     const coherence=coW>0?coSum/coW:0;reachL.sort((a,b)=>a-b);const reach=reachL.length?reachL[Math.floor(reachL.length*.92)]:0,darkness=dkN?dkS/dkN:0;
     const strength=sum/Math.max(1,cnt);
     out={canvas:map,box,G,slope,coherence,reach,darkness,quality:clamp((strength-.004)/.010,0,1)*clamp((coherence-.5)/.25,0,1)*clamp((Wd-55)/55,0,1),strength};}}}
 }catch(e){if(e)console.warn('lash map',e);out=null;}
 per.clear();per.set(key,out);return out;
}
// the map warped onto the output: each lash keeps its root and grows `stretch` times longer along its own direction
function warpNativeLashes(map,Gd,W,H,stretch){
 const Gs=map.G,ws=Gs.width,wd=Gd.width,top=.34,nb=map.slope.length,sl=u=>{const f=clamp(u*nb-.5,0,nb-1),i=Math.floor(f),j=Math.min(nb-1,i+1);return map.slope[i]+(map.slope[j]-map.slope[i])*(f-i);};
 const D0=(u,v)=>{const k=v<=0?1:stretch,uu=u+(v>0?sl(clamp(u,0,1))*(k-1)*v:0);return Gd.at(uu,v47SmoothEyeCurve(Gd,Gd.upper,clamp(uu,0,1))+v*wd*k);};
 const pts=[];for(const u of [-.08,.25,.5,.75,1.06])for(const v of [-.03,top])pts.push(D0(u,v));
 const outBox=boundsPx(pts,W,H,wd*.06);if(!outBox)return null;
 const ow=Math.max(2,Math.round(outBox.x1-outBox.x0)),oh=Math.max(2,Math.round(outBox.y1-outBox.y0)),cv=newCanvas(ow,oh),ctx=cv.getContext('2d');
 const S=(u,v)=>{const p=Gs.at(u,v47SmoothEyeCurve(Gs,Gs.upper,clamp(u,0,1))+v*ws);return {x:p.x-map.box.x0,y:p.y-map.box.y0};},D=(u,v)=>{const p=D0(u,v);return {x:p.x-outBox.x0,y:p.y-outBox.y0};};
 const nu=22,vs=[-.02,0,.03,.07,.12,.18,.24,.29,top];
 for(let i=0;i<nu;i++)for(let j=0;j<vs.length-1;j++){const ua=-.07+i/nu*1.12,ub=-.07+(i+1)/nu*1.12,va=vs[j],vb=vs[j+1];
  const s=[S(ua,va),S(ub,va),S(ub,vb),S(ua,vb)],t=[D(ua,va),D(ub,va),D(ub,vb),D(ua,vb)];warpTri(ctx,map.canvas,s[0],s[1],s[2],t[0],t[1],t[2]);warpTri(ctx,map.canvas,s[0],s[2],s[3],t[0],t[2],t[3]);}
 return {canvas:cv,box:{x0:outBox.x0,y0:outBox.y0,x1:outBox.x0+ow,y1:outBox.y0+oh}};
}
// V5.50 an upper lash never points down: on a tilted head or a down-turned outer corner the outer lashes followed the
// lid and drooped below the horizontal – the eye read heavy, as if the lid sagged. Each upper strand is turned about its
// root until it rises at least ~22° above the face's horizontal (outer lashes lift and fan out, like curled lashes).
function liftDroopingLashes(R,face,W,H){
 const F=faceFrame(face,W,H),Ux=F.ux,Uy=F.uy,minA=22*Math.PI/180,seen=new Set();let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const st of R.strands||[]){if(st.lower)continue;const root=st.root||st.p;if(!root)continue;const ps=[...(st.ribbonPoints||[]),st.control,st.c1,st.c2,st.tip].filter(q=>q&&q!==root&&q!==st.p&&q!==st.root);const tip=st.tip||ps.at(-1);if(!tip)continue;
  const dx=tip.x-root.x,dy=tip.y-root.y,up=dx*Ux+dy*Uy,side=Math.abs(dx*-Uy+dy*Ux),ang=Math.atan2(up,side);if(!(ang<minA))continue;
  const need=minA-ang,sg=Math.sign(dx*Uy-dy*Ux)||1,rot=-sg*need,c=Math.cos(rot),sn=Math.sin(rot);
  for(const q of ps){if(seen.has(q))continue;seen.add(q);const qx=q.x-root.x,qy=q.y-root.y;q.x=root.x+qx*c-qy*sn;q.y=root.y+qx*sn+qy*c;x0=Math.min(x0,q.x);y0=Math.min(y0,q.y);x1=Math.max(x1,q.x);y1=Math.max(y1,q.y);}}
 if(Number.isFinite(x0)&&R.bb){const pad=2;R.bb={...R.bb,x0:clamp(Math.floor(Math.min(R.bb.x0,x0-pad)),0,W),y0:clamp(Math.floor(Math.min(R.bb.y0,y0-pad)),0,H),x1:clamp(Math.ceil(Math.max(R.bb.x1,x1+pad)),0,W),y1:clamp(Math.ceil(Math.max(R.bb.y1,y1+pad)),0,H)};}
}
function renderLashes(c,W,H,face){
 if(face.settings.lashes.enabled===false)return;
 for(const side of ['left','right']){
  let s=face.settings.lashes[side];if(s.enabled===false||s.intensity<=0)continue;
  // V5.43 an eye looking down / laughing shows only a slit: full-length dense lashes curtained it and the eye read as
  // shut – the drawn set gets shorter, sparser and lighter as the eye closes, so the slit and the real lashes stay
  {let G0=null;try{G0=eyeGeometry(face,side,W,H);}catch(e){}if(G0){const ratio=eyeOpening(face,side,W,H,G0)/Math.max(1,G0.width),droop=clamp((.22-ratio)/.12,0,1);
   if(droop>0)s={...s,length:Math.round((Number(s.length)||100)*(1-.38*droop)),intensity:s.intensity*(1-.45*droop),density:Math.round((Number(s.density)||100)*(1-.35*droop)),lower:Math.round((Number(s.lower)||0)*(1-droop)),mascara:Math.round((Number(s.mascara??80))*(1-.4*droop))};}}
  // V5.44 the same for an eye only a few pixels wide on this canvas: single strands cannot be drawn finer than a pixel, so
  // they merge into a black smudge at the outer corner – fewer, shorter, lighter strands and a softer rim
  {let G1=null;try{G1=eyeGeometry(face,side,W,H);}catch(e){}const px=G1?clamp((34-G1.width)/16,0,1):0;
   if(px>0)s={...s,length:Math.round((Number(s.length)||100)*(1-.30*px)),intensity:s.intensity*(1-.50*px),density:Math.round((Number(s.density)||100)*(1-.40*px)),thickness:Math.round((Number(s.thickness)||100)*(1-.30*px)),mascara:Math.round((Number(s.mascara??80))*(1-.5*px)),rimWidth:Math.round((Number(s.rimWidth)||100)*(1-.35*px)),lower:Math.round((Number(s.lower)||0)*(1-px))};}
  const R=v45LashGeometry(face,side,s,W,H);if(!R?.bb)continue;try{liftDroopingLashes(R,face,W,H);}catch(e){console.warn('lash lift',e);}
  const light=v45LashLight(c,W,H,R.G),ink=colorRGB(s.color||'#291f1e').map(channel=>Math.round(channel*(1-light.bright*.08))),color='#'+ink.map(value=>clamp(value,0,255).toString(16).padStart(2,'0')).join('');
  const upperGain=clamp(Number(s.upperIntensity??100)/100,0,1),mascaraGain=clamp(Number(s.mascara??80)/100,0,1);
  const rimInk=colorRGB(upperRimColor(s)).map(channel=>Math.round(channel*(1-light.bright*.08))),rimColor='#'+rimInk.map(value=>clamp(value,0,255).toString(16).padStart(2,'0')).join('');
  if(upperGain>0)v45NativeLashDefinition(c,W,H,face,side,{...s,intensity:s.intensity*upperGain},R,light,rimInk);
  // V5.10 the client's own lashes, lengthened and coated (strength follows how clearly they show on the photo)
  let realQ=0;{const rk=clamp(Number(s.realLash??85)/100,0,1);if(rk>0&&upperGain>0){const map=nativeLashHairMap(face,side),pair=nativeLashHairMap(face,side==='left'?'right':'left'),mq=map?Math.max(map.quality,.5*(map.quality+(pair?.quality||0))):0;if(map&&mq>.05){realQ=rk*mq;
   /* lashes already long (false lashes) are hardly lengthened; lashes already dark get a lighter coat */const lenRoom=clamp((.30-(map.reach||0))/.10,0,1),coatRoom=clamp((.62-(map.darkness||0))/.25,.35,1);
   const stretch=1+.52*clamp(Number(s.length??100)/100,.6,1.6)*rk*lenRoom,wp=warpNativeLashes(map,R.G,W,H,stretch);
   if(wp)maskPatch(c,W,H,wp.box,m=>{m.drawImage(wp.canvas,wp.box.x0,wp.box.y0);v4ProtectEyeFeatures(m,face,side,W,H);},{face,protectOcclusion:true,hairOnly:true,cosmetic:{...s,sheer:15,coverage:85,texture:30,softness:20},color,mode:'ink',noLift:true,strength:Math.min(1,(.55+.45*clamp(s.intensity/100,0,1))*realQ*1.25*coatRoom*light.gain),softFibers:true,inkSliders:true,feather:Math.max(.06,R.G.width*.001),photoBlur:photoMatchBlur(face,W,.25),inkKeep:.10});}}}
  // with real lashes showing, the drawn set is lighter and airier (it fills in, it does not cover)
  if(realQ>0)for(const st of R.strands)if(!st.lower)st.alpha*=st.band===false?(1-.44*realQ):(1-.60*realQ);
  // V5.12 the upper rim (tightline + dark lash base) in its own colour and a touch lighter than before
  const rimSoft=s.upperRimColor&&s.upperRimColor!=='auto'?.92:.80;
  maskPatch(c,W,H,R.bb,m=>{
   m.save();clipOval(m,face,W,H);
   if(upperGain>0&&R.tightline?.length>2){
    m.strokeStyle='#fff';m.lineCap='round';m.lineJoin='round';
    // V4.25: the lash root reads as a dark, slightly thicker line – this is what makes an eye look defined.
    // V4.80 "kẻ viền mi trên": its thickness is its own slider (100 = as before, 0 = no rim line)
    const popK=clamp(Number(s.eyePop??55)/100,0,1),rimK=clamp(Number(s.rimWidth??100)/100,0,2),sourceScale=R.G.width/Math.max(1,R.sourceEyeWidth),rootWidth=Math.max(.5*sourceScale,R.G.width*(.0036+.0030*mascaraGain))*(1+.5*popK)*rimK;// V4.93 thinner rim
    if(rimK>0)for(let i=0;i<R.tightline.length-1;i++){
     const u=i/(R.tightline.length-1),fade=Math.sin(Math.PI*clamp(u,.04,.96)),a0=Math.min(.70,upperGain*(.17+.20*mascaraGain+.16*popK)*fade*Math.min(1,.35+.65*rimK)*(1+.45*Math.max(0,rimK-1))),lw=rootWidth*(.45+.55*fade)*(1+.35*popK*(1-u));
     // V5.03 the rim is smudged, not a uniform black wire: a soft wide pass, a mid pass and a thin core, with the depth
     // varying a little along the eye (as a pencil smudged into the lash roots does)
     const vary=.78+.22*Math.sin(u*17.3+(side==='left'?1.1:2.7))*Math.sin(u*7.1+.4);
     m.beginPath();m.moveTo(R.tightline[i].x,R.tightline[i].y);m.lineTo(R.tightline[i+1].x,R.tightline[i+1].y);
     for(const [wk,ak] of [[2.4,.20],[1.5,.32],[.7,.55]]){m.globalAlpha=a0*ak*vary*rimSoft;m.lineWidth=lw*wk;m.stroke();}
    }
   }
   // V4.25 lash base: seen from the front, upper lashes overlap near the lid and read as one dark
   // fringe that thins out into separate tips. Without it the hairs looked like faint scratches.
   const upperStrands=R.strands.filter(st=>!st.lower&&!st.baby&&st.band!==false).concat(R.strands.some(st=>!st.lower&&st.band!==false)?[]:R.strands.filter(st=>!st.lower));
   if(upperGain>0&&upperStrands.length>2&&R.tightline?.length>2){
    const heightAt=u=>{let best=upperStrands[0],d=9;for(const st of upperStrands){const q=Math.abs(st.u-u);if(q<d){d=q;best=st;}}return best.height*clamp(best.alpha+.25,0,1);};
    // the dark base of the lashes is the main part of the "rim line": it follows the rim slider too (100 = as before)
    const rimB=clamp(Number(s.rimWidth??100)/100,0,2),baseH=.45+.55*rimB,baseA=Math.min(1.25,.55+.45*rimB);
    m.strokeStyle='#fff';m.lineCap='round';m.lineJoin='round';const layers=5;
    for(let j=0;j<layers;j++){
     const t=j/layers,pts=[];for(let i=0;i<=28;i++){const u=.035+i/28*.925,v=v47SmoothEyeCurve(R.G,R.G.upper,u),h=Math.min(R.G.width*.030*baseH,heightAt(u)*(.15+.12*mascaraGain)*baseH);pts.push({p:R.G.at(u,v+h*(t+.10)),h,u});}
     for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],corner=clamp((.985-a.u)/.20,0,1)*clamp((a.u-.01)/.10,.35,1);
      m.globalAlpha=clamp(upperGain*(.28+.26*mascaraGain)*Math.pow(1-t,1.5)*corner*baseA*rimSoft*.78,0,1);m.lineWidth=Math.max(.5,(a.h+b.h)*.5/layers*1.55);m.beginPath();m.moveTo(a.p.x,a.p.y);m.lineTo(b.p.x,b.p.y);m.stroke();}
    }
   }
   m.restore();v4ProtectEyeFeatures(m,face,side,W,H);
  },{face,protectOcclusion:true,hairOnly:true,cosmetic:{...s,sheer:Number(s.sheer??40)*.25,coverage:60+.4*Number(s.coverage??65),texture:35,softness:30},color:rimColor,mode:'ink',noLift:true,strength:Math.min(1,s.intensity/100*.96*light.gain),softFibers:true,inkSliders:true,feather:Math.max(.08,R.G.width*.0015),photoBlur:photoMatchBlur(face,W,.30),inkBoost:LASH_STUDIO_BY_ID[s.style]?.tpl?.55:1.9,inkKeep:clamp(.122+(Number(s.texture??85)/100-.85)*.75,.02,.34)});
  maskPatch(c,W,H,R.bb,m=>{
   m.save();clipOval(m,face,W,H);
   // V4.63 screen-aware lash width: a hair narrower than ~1 screen pixel renders as an almost invisible grey
   // hairline on a phone (most lash styles looked empty). Every strand is at least ~0.9 preview pixel wide –
   // the same in the saved photo, since the floor scales with the output size.
   {const floorUp=Math.min(lashHairFloor(W,.92),R.G.width*.011)*clamp((Number(s.thickness)||100)/100,.6,1.5),floorLow=Math.min(lashHairFloor(W,.68),R.G.width*.008)*clamp((Number(s.lowerThickness)||90)/90,.5,1.7);/* V5.20 capped by the eye's size */for(const strand of R.strands){const f=strand.lower?floorLow:floorUp;if(strand.width<f){strand.alpha=Math.min(1,(strand.alpha||0)*(.62+.38*strand.width/f));strand.width=f;}}}
   // V4.94 the lower row is always lighter than the upper row: its tone is capped at ~60% of the upper row's
   const upS=R.strands.filter(st=>!st.lower&&!st.stray&&!st.baby),upTone=upS.length?upS.map(st=>clamp(st.alpha*1.25,0,1)).sort((a,b)=>a-b)[Math.floor(upS.length*.85)]:.9,lowCap=clamp(upTone*(s.lowerStyle==='defined'?.82:s.lowerStyle==='delicate'?.60:.68),.4,.8);
   m.fillStyle='#fff';for(const strand of R.strands){m.globalAlpha=strand.lower?Math.min(lowCap,clamp(Math.pow(clamp(strand.alpha,0,1),.6)*1.1,0,1)):clamp(strand.alpha*1.25,0,1);/* V4.93 lower lashes as clear as the upper ones */v45LashRibbon(m,strand);}// V4.43: lower lashes read at 30–40% instead of vanishing
   m.restore();v4ProtectEyeFeatures(m,face,side,W,H);
  },{face,protectOcclusion:true,hairOnly:true,cosmetic:{...s,sheer:Number(s.sheer??40)*.25,coverage:60+.4*Number(s.coverage??65),texture:35,softness:30},color,mode:'ink',noLift:true,strength:Math.min(1,s.intensity/100*.96*light.gain),softFibers:true,inkSliders:true,feather:Math.max(.08,R.G.width*.0015),photoBlur:photoMatchBlur(face,W,.30),inkBoost:LASH_STUDIO_BY_ID[s.style]?.tpl?.55:1.9,inkKeep:clamp(.122+(Number(s.texture??85)/100-.85)*.75,.02,.34)});
  try{restoreFrontOccluders(c,W,H,face,side,R);}catch(e){console.warn('occluders',e);}
  renderEyePop(c,W,H,face,side,s,R.G);
 }
}
// END V4.5 NATURAL LASHES

// BEGIN V4.5 SKIN ZONES
// Soft anatomical supports for Skin Finish, local lighting and texture work.
// These weights do not grant skin coverage: paintSkinMaskInto remains the
// authoritative contour/feature/occlusion mask for every effect.
function skinZones(face,W,H){
 const lm=face.raw||face.landmarks,F=faceFrame(face,W,H),size=faceSizePx(face,W,H),width=size.w,height=size.h;
 const contour=faceRegionPoints(face,W,H),local=contour.map(p=>toF(F,p));
 const minS=Math.min(...local.map(p=>p.s)),maxS=Math.max(...local.map(p=>p.s)),minT=Math.min(...local.map(p=>p.t)),maxT=Math.max(...local.map(p=>p.t));
 const browIds=[70,63,105,66,107,300,293,334,296,336],brows=browIds.map(i=>toF(F,pxy(lm[i],W,H)));
 const browS=brows.reduce((n,p)=>n+p.s,0)/brows.length,browT=brows.reduce((n,p)=>n+p.t,0)/brows.length;
 const foreheadHeight=Math.max(F.em*.04,maxS-browS),upper=local.filter(p=>p.s>browS+foreheadHeight*.48);
 let peakT=browT,peakWeight=0,weightedT=0;
 for(const p of upper){const weight=Math.pow(clamp((p.s-browS)/foreheadHeight,0,1),2);weightedT+=p.t*weight;peakWeight+=weight;}
 if(peakWeight>0)peakT=weightedT/peakWeight;
 const regions={};
 const add=(name,center,rx,ry)=>{const q=toF(F,center);regions[name]={center,rx:Math.max(width*.001,rx),ry:Math.max(height*.001,ry),s:q.s,t:q.t,angle:Math.atan2(F.ry,F.rx)};};
 add('face',fromF(F,(minS+maxS)/2,(minT+maxT)/2),(maxT-minT)*.55,(maxS-minS)*.55);
 // The support follows the currently edited hairline. Its soft lower end
 // blends towards the brow ridge; the eye/brow holes are cut by the skin mask.
 add('forehead',fromF(F,browS+foreheadHeight*.53,peakT*.76+browT*.24),width*.49,foreheadHeight*.75);
 for(const [side,cheekId,lowerCheekId,outerEyeId,innerEyeId,lowerEyeId,innerLowerId] of [
  ['left',117,50,33,133,145,153],['right',346,280,263,362,374,380]
 ]){
  const cheek=pair(pxy(lm[cheekId],W,H),pxy(lm[lowerCheekId],W,H),.57);
  add(side==='left'?'leftCheek':'rightCheek',cheek,width*.225,height*.225);
  const lower=pair(pxy(lm[lowerEyeId],W,H),pxy(lm[innerLowerId],W,H),.35),eyeWidth=length(pxy(lm[outerEyeId],W,H),pxy(lm[innerEyeId],W,H));
  const under={x:lower.x-F.ux*height*.041,y:lower.y-F.uy*height*.041};
  add(side==='left'?'underEyeLeft':'underEyeRight',under,eyeWidth*.78,height*.053);
 }
 const bridge=pxy(lm[6],W,H),tip=pxy(lm[4],W,H),nose=pair(bridge,tip,.55);
 add('nose',nose,width*.108,Math.max(length(bridge,tip)*.90,height*.145));
 const lowerLip=pxy(lm[17],W,H),chin=pxy(lm[152],W,H),chinGap=length(lowerLip,chin);
 add('chin',pair(lowerLip,chin,.61),width*.245,Math.max(chinGap*.69,height*.083));
 return {F,width,height,regions,contour,browS,foreheadHeight,topS:maxS,bottomS:minS,leftT:minT,rightT:maxT};
}
function skinZoneWeight(zones,region,x,y){
 if(region==='face'||region==='all')return 1;
 if(region==='cheeks')return Math.max(skinZoneWeight(zones,'leftCheek',x,y),skinZoneWeight(zones,'rightCheek',x,y));
 if(region==='underEyes')return Math.max(skinZoneWeight(zones,'underEyeLeft',x,y),skinZoneWeight(zones,'underEyeRight',x,y));
 if(region==='tzone')return Math.max(skinZoneWeight(zones,'forehead',x,y),skinZoneWeight(zones,'nose',x,y));
 const z=zones.regions[region];if(!z)return 0;
 const dx=x-z.center.x,dy=y-z.center.y,F=zones.F,nx=(dx*F.rx+dy*F.ry)/z.rx,ny=(dx*F.ux+dy*F.uy)/z.ry,q=nx*nx+ny*ny;
 if(!(q<1))return 0;const v=1-q;return v*v*(3-2*v);
}
function skinLocalCoordinates(face,W,H,x,y){
 const F=faceFrame(face,W,H),q=toF(F,{x,y});return {s:q.s/F.em,t:q.t/F.em};
}
// Call on an empty effect mask (or an existing selection for add/erase). The
// caller may translate/scale for a crop; this helper keeps that transform and
// restores both global alpha and compositing afterwards.
function paintSkinLocalEdits(m,face,W,H,edits){
 if(!edits?.length)return;
 const F=faceFrame(face,W,H),radiusBase=faceSizePx(face,W,H).w;
 m.save();const alpha=m.globalAlpha;
 for(const edit of edits){
  const s=Number(edit.s),t=Number(edit.t),size=Number(edit.size??8);if(!Number.isFinite(s+t+size)||size<=0)continue;
  const p=fromF(F,s*F.em,t*F.em),r=radiusBase*clamp(size,.25,60)/100;if(!(r>.0001))continue;
  const strength=clamp(Number(edit.strength??1),0,1);if(strength===0)continue;
  m.globalAlpha=alpha*strength;m.globalCompositeOperation=edit.mode==='erase'?'destination-out':'source-over';
  const g=m.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.62,'rgba(255,255,255,.97)');g.addColorStop(1,'rgba(255,255,255,0)');
  m.fillStyle=g;m.beginPath();m.arc(p.x,p.y,r,0,Math.PI*2);m.fill();
 }
 m.restore();
}

// END V4.5 SKIN ZONES
function skinScope(s){
 let scope=s?.scope||'face';
 // Multi-person selfie segmenter does NOT provide instance IDs for neck/arms.
 // Fall back to selected face only, preventing coloring other people's skin.
 if(scope!=='face'&&state.faces.length>1)return 'face';
 if(scope!=='face'&&!state.skinSeg)return 'face';
 return scope;
}
// Mép mềm của viền mặt; dùng chung cho mọi lớp.
function paintFaceRegion(m,face,W,H){
 const faceWidth=faceSizePx(face,W,H).w,soft=clamp(faceWidth*.010,1.1,9);
 m.save();m.shadowColor='#fff';m.shadowBlur=soft;m.shadowOffsetX=0;m.shadowOffsetY=0;
 m.beginPath();pathSmoothClosed(m,faceRegionPoints(face,W,H));m.fillStyle='#fff';m.fill();m.restore();
}
function paintProtectedFeatures(m,face,W,H){
 const ignored=[LIP_OUT,EYE_LEFT,EYE_RIGHT,
  BROWS.left.top.concat(BROWS.left.bottom),
  BROWS.right.top.concat(BROWS.right.bottom)];
 m.globalCompositeOperation='destination-out';
 for(const ids of ignored){m.beginPath();pathPoly(m,points(face,ids,W,H));m.fillStyle='#fff';m.fill();}
 // V5.43 an eye looking down / laughing: the mesh closes the lids to a line while the photo still shows a dark slit and
 // lash line around it – the skin layers kept smoothing over it and the eye vanished. A narrow eye keeps a margin.
 for(const side of ['left','right']){let G=null;try{G=eyeGeometry(face,side,W,H);}catch(e){}if(!G)continue;const droop=clamp((.22-eyeOpening(face,side,W,H,G)/Math.max(1,G.width))/.12,0,1);if(!(droop>0))continue;
  m.beginPath();pathPoly(m,points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H));m.lineJoin='round';m.strokeStyle='#fff';m.lineWidth=G.width*.17*droop;m.stroke();}
 m.globalCompositeOperation='source-over';
}
// The editable forehead/temple boundary is authoritative. AI only excludes
// hair/accessories inside it; it cannot silently paint outside the visible guide.
/* MỘT hàm mask duy nhất. m: ctx có gốc (0,0) ứng với điểm ảnh (ox,oy) của ảnh W×H.
 * Thứ tự: nền theo phạm vi → viền mặt (hình học) → trừ tóc/kính (AI)
 *         → nét bút thêm/xóa của người dùng (ghi đè được tóc, không bị giới hạn bởi ROI)
 *         → trừ mắt/môi/mày. Không có bước nào cắt theo hộp bao. */
function paintSkinMaskInto(m,face,W,H,ox,oy,scope){
 const seg=state.skinSeg;
 m.save();m.translate(-ox,-oy);
 if(seg&&scope==='all'){m.drawImage(seg.all,0,0,W,H);}
 else if(seg&&scope==='faceNeck'){
  const box=faceBounds(face.landmarks),fh=(box.b-box.t)*H;
  const minX=clamp((box.l-(box.r-box.l)*.18)*W,0,W),maxX=clamp((box.r+(box.r-box.l)*.18)*W,0,W);
  const top=clamp(box.b*H-fh*.17,0,H),bottom=clamp(box.b*H+fh*.75,0,H);
  m.fillStyle='#fff';m.fillRect(minX,top,maxX-minX,bottom-top);
  m.globalCompositeOperation='destination-in';m.drawImage(seg.all,0,0,W,H);m.globalCompositeOperation='source-over';
 }
 paintFaceRegion(m,face,W,H);
 if(seg?.protection&&geometryOf(face).aiAssist!==false){m.save();m.globalCompositeOperation='destination-out';m.drawImage(seg.protection,0,0,W,H);m.restore();}
 // V4.35: a hand or arm in front of the face is body skin, not face skin – leave it out (only with the face
 // scope, and only where the AI is sure: the class mask is eroded so the jaw / neck seam is not cut).
 if(seg?.body&&scope==='face'&&geometryOf(face).aiAssist!==false&&!hasRegionEdits(face)){
  const fw=faceSizePx(face,W,H).w,er=Math.max(1,fw*.025*seg.width/W);const core=bodyCoreMask(seg);if(core){seg.bodyCoreSoft=seg.bodyCoreSoft&&seg.bodyCoreSoft.width>0&&seg.bodyCoreSoftR===Math.round(er)?seg.bodyCoreSoft:keepCanvas(blurredCanvas(core,er));seg.bodyCoreSoftR=Math.round(er);m.save();m.globalCompositeOperation='destination-out';m.drawImage(seg.bodyCoreSoft,0,0,W,H);m.restore();}
 }
 // V4.35: on turned faces the mesh outline can stop short of the visible far cheek. Face skin found by the
 // AI just outside the outline (within ~18% of the face size) is added; nothing farther away can leak in.
 if(seg?.face&&geometryOf(face).aiAssist!==false&&!hasRegionEdits(face)){
  const pts=faceRegionPoints(face,W,H),c=pts.reduce((a,p)=>({x:a.x+p.x/pts.length,y:a.y+p.y/pts.length}),{x:0,y:0});
  m.save();m.beginPath();pathSmoothClosed(m,pts.map(p=>({x:c.x+(p.x-c.x)*1.18,y:c.y+(p.y-c.y)*1.18})));m.clip();m.drawImage(seg.face,0,0,W,H);m.restore();
 }
 if(face.skinEdits?.length){
  const radiusBase=faceSizePx(face,W,H).w,cw=m.canvas.width,ch=m.canvas.height;
  for(const e of face.skinEdits){
   const px=e.x*W,py=e.y*H,r=Math.max(1,radiusBase*e.size/100);
   if(px+r<ox||px-r>ox+cw||py+r<oy||py-r>oy+ch)continue;
   m.save();m.globalCompositeOperation=e.mode==='erase'?'destination-out':'source-over';
   const g=m.createRadialGradient(px,py,0,px,py,r);
   g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.68,'rgba(255,255,255,.96)');g.addColorStop(1,'rgba(255,255,255,0)');
   m.fillStyle=g;m.beginPath();m.arc(px,py,r,0,Math.PI*2);m.fill();m.restore();
  }
 }
 paintProtectedFeatures(m,face,W,H);
 m.restore();
 if(scope!=='all')try{protectNativeBrows(m,face,W,H,ox,oy);}catch(e){}/* V5.85 every skin layer leaves the client's own brow (with the part of a tattoo past its outline) untouched */
}
function skinMaskTile(face,W,H,startY,height,scope,startX=0,width=W){
 const faceW=faceSizePx(face,W,H).w,pad=clamp(Math.ceil(faceW*.038),8,35),offsetY=startY-pad;
 const canvas=newCanvas(width,height+pad*2),m=canvas.getContext('2d',{willReadFrequently:true});
 paintSkinMaskInto(m,face,W,H,startX,offsetY,scope);
 return m.getImageData(0,pad,width,height).data;
}
function skinEffectBounds(face,W,H,scope){
 if(scope==='all')return {x0:0,y0:0,x1:W,y1:H};
 const pts=faceRegionPoints(face,W,H),fw=faceSizePx(face,W,H).w;
 for(const edit of face.skinEdits||[]){if(edit.mode==='erase')continue;const r=fw*edit.size/100;pts.push({x:edit.x*W-r,y:edit.y*H-r},{x:edit.x*W+r,y:edit.y*H+r});}
 if(scope==='faceNeck'){const b=faceBounds(face.landmarks),bw=(b.r-b.l)*W,fh=(b.b-b.t)*H;pts.push({x:b.l*W-bw*.18,y:b.t*H},{x:b.r*W+bw*.18,y:b.b*H+fh*.75});}
 return boundsPx(pts,W,H,fw*.06+4);
}
function applySkinLayer(c,W,H,face,kind){
 const cfg=kind==='tone'?face.settings.skintone:kind==='foundation'?face.settings.foundation:face.settings.skin;
 if(!cfg||cfg.enabled===false)return;
 const strength=(kind==='tone'||kind==='foundation')?clamp(Number(cfg.intensity||0)/100,0,1):Math.max(cfg.smooth||0,cfg.brighten||0,cfg.glow||0)/100;
 if(strength<=0)return;
 const scope=kind==='tone'?skinScope(face.settings.skintone):'face',bounds=skinEffectBounds(face,W,H,scope);
 if(!bounds)return;const bandW=bounds.x1-bounds.x0,bandH=bounds.y1-bounds.y0;if(bandW<1||bandH<1)return;
 const tileH=bandW*bandH>1100000?Math.max(24,Math.min(128,Math.floor(750000/bandW))):bandH;
 const color=colorRGB(kind==='foundation'?cfg.color:(face.settings.skintone.color||SKIN_TONE_MAP[face.settings.skintone.tone]));
 // Geometry-only fallback is deliberately face-limited; remote model failure is explicit.
 for(let y0=bounds.y0;y0<bounds.y1;y0+=tileH){
  const h=Math.min(tileH,bounds.y1-y0),md=skinMaskTile(face,W,H,y0,h,scope,bounds.x0,bandW),raw=c.getImageData(bounds.x0,y0,bandW,h),d=raw.data;
  let blurred=null,fineBlur=null;
  if(kind==='skin'&&(cfg.smooth||0)>0){
   // Blur includes overlap across tile boundary to avoid horizontal seams.
   const fwS=faceSizePx(face,W,H).w,radius=clamp(fwS*.011,1.2,24),fineRadius=clamp(fwS*.0028,.5,6),pad=Math.ceil(radius*3),sy=Math.max(0,y0-pad),ey=Math.min(H,y0+h+pad),sx=Math.max(0,bounds.x0-pad),ex=Math.min(W,bounds.x1+pad);
   const src=newCanvas(ex-sx,ey-sy),sctx=src.getContext('2d');sctx.drawImage(c.canvas,sx,sy,ex-sx,ey-sy,0,0,ex-sx,ey-sy);
   blurred=blurredCanvas(src,radius,0,0,src.width,src.height,bandW,h,sx-bounds.x0,sy-y0).getContext('2d',{willReadFrequently:true}).getImageData(0,0,bandW,h).data;fineBlur=blurredCanvas(src,fineRadius,0,0,src.width,src.height,bandW,h,sx-bounds.x0,sy-y0).getContext('2d',{willReadFrequently:true}).getImageData(0,0,bandW,h).data;
  }
  const warm=clamp(Number(cfg.warmth||0)/40,-1,1),brightTone=clamp(Number(cfg.brightness||0)/40,-1,1),sat=clamp(Number(cfg.saturation??30)/100,0,1),a=strength;
  // V5.51 "Làm sáng" works on the LOCAL mean light (low frequency) and scales each pixel by it, so a pore keeps its depth;
  // adding the same lift to a dark pore and its lighter surround erased the pores
  let Lb=null;if(kind==='skin'&&cfg.brighten>0){const L=new Float32Array(bandW*h);for(let q=0,i=0;i<d.length;i+=4,q++)L[q]=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];Lb=v41AgeBoxBlur(L,bandW,h,Math.max(2,faceSizePx(face,W,H).w*.012));}
  for(let i=0;i<d.length;i+=4){const ma=md[i+3]/255;if(ma<.02)continue;
   const r=d[i],g=d[i+1],b=d[i+2],lum=.2126*r+.7152*g+.0722*b;
   if(kind==='skin'){
    // V4.21 frequency separation: blotches and uneven patches are smoothed,
    // pores (fine band) mostly stay, and feature edges are guarded.
    const smooth=ma*ma*(cfg.smooth||0)/100;
    if(blurred&&smooth>0){const bY=blurred[i]*.2126+blurred[i+1]*.7152+blurred[i+2]*.0722,guard=clamp(1-(Math.abs(bY-lum)-10)/22,0,1);for(let ch=0;ch<3;ch++)d[i+ch]=clamp(d[i+ch]+((blurred[i+ch]-fineBlur[i+ch])*.92+(fineBlur[i+ch]-d[i+ch])*.22)*smooth*guard,0,255);}
    if(cfg.brighten>0){const lb=Lb?Lb[i>>2]:lum,highlightGuard=clamp((258-lb)/135,.16,1);const add=(cfg.brighten/100)*ma*highlightGuard*(.21*(245-lb)+6),k=add/Math.max(24,lb);d[i]=clamp(d[i]*(1+k*1.025),0,255);d[i+1]=clamp(d[i+1]*(1+k),0,255);d[i+2]=clamp(d[i+2]*(1+k*.97),0,255);}
    if(cfg.glow>0){const gain=ma*(cfg.glow/100)*(.025+.04*lum/255);d[i]=clamp(d[i]*(1+gain)+2*gain,0,255);d[i+1]=clamp(d[i+1]*(1+gain)+2*gain,0,255);d[i+2]=clamp(d[i+2]*(1+gain)+2*gain,0,255);}
   }else if(kind==='foundation'){
 const targetY=color[0]*.2126+color[1]*.7152+color[2]*.0722;
 const warmth=clamp((cfg.warmth||0)/30,-1,1),coverage=clamp((cfg.coverage||42)/100,.10,1);
 const sheer=clamp((cfg.sheer??68)/100,0,1),realism=clamp((cfg.realism??86)/100,0,1);
 const baseBlend=ma*a*(0.22+coverage*0.56)*(1-sheer*0.34);
 const evenness=(1-realism*0.55)*(0.07+coverage*0.10);
 const targetLight=clamp(lum+(targetY-lum)*(0.05+coverage*0.09)*(0.45+0.55*(1-sheer))+clamp(Number(cfg.brightness||0)/40,-1,1)*22,0,255);
 const colorWeight=(cfg.finish==='matte'?0.76:cfg.finish==='dewy'?0.37:cfg.finish==='satin'?0.48:0.55)*(0.72+coverage*0.28)*clamp(Number(cfg.saturation??50)/50,0,2);
 const tr=targetLight+(color[0]-targetY)*colorWeight+warmth*6;
 const tg=targetLight+(color[1]-targetY)*colorWeight;
 const tb=targetLight+(color[2]-targetY)*colorWeight-warmth*5;
 const finishLift=(cfg.finish==='dewy'?clamp((lum-95)/165,0,1)*5.5:cfg.finish==='satin'?1.1:0);
 let nr=r+(tr-r)*baseBlend+finishLift*baseBlend;
 let ng=g+(tg-g)*baseBlend+finishLift*baseBlend;
 let nb=b+(tb-b)*baseBlend+finishLift*baseBlend;
 // Preserve the original photograph's depth and skin texture so the foundation
 // feels sheer and expensive instead of flat or chalky.
 nr=nr*(1-evenness)+r*evenness;
 ng=ng*(1-evenness)+g*evenness;
 nb=nb*(1-evenness)+b*evenness;
 const preserve=0.16+realism*0.18+sheer*0.12;
 d[i]=clamp(nr*(1-preserve)+r*preserve,0,255);d[i+1]=clamp(ng*(1-preserve)+g*preserve,0,255);d[i+2]=clamp(nb*(1-preserve)+b*preserve,0,255);
   }else{

    // Work in luminance + chroma: preserve the photo's sunlight, shadows and
    // texture instead of replacing every face pixel with a bright flat color.
    const targetY=color[0]*.2126+color[1]*.7152+color[2]*.0722;
    const saturation=.58+sat*.80;
    const keepHighlights=clamp((272-lum)/115,.25,1);
    const cosmeticLight=clamp((targetY-lum)*.24,-26,26)+brightTone*26*keepHighlights;
    const targetL=clamp(lum+cosmeticLight,0,255);
    const tr=clamp(targetL+(color[0]-targetY)*saturation+warm*9,0,255);
    const tg=clamp(targetL+(color[1]-targetY)*saturation,0,255);
    const tb=clamp(targetL+(color[2]-targetY)*saturation-warm*10,0,255);
    const mix=ma*a*.78;
    d[i]=clamp(r+(tr-r)*mix,0,255);d[i+1]=clamp(g+(tg-g)*mix,0,255);d[i+2]=clamp(b+(tb-b)*mix,0,255);
   }
  }
  c.putImageData(raw,bounds.x0,y0);
 }
}

/* V3.3: Layer-specific position templates. Anchored to normalized landmarks.
 * Soft gradients preserve the original photograph, never redraw facial features. */
function faceSizePx(face,W,H){const F=faceFrame(face,W,H),ps=OVAL.map(i=>toF(F,pxy((face.raw||face.landmarks)[i],W,H)));return {w:Math.max(...ps.map(p=>p.t))-Math.min(...ps.map(p=>p.t)),h:Math.max(...ps.map(p=>p.s))-Math.min(...ps.map(p=>p.s))};}
function paintRadialZone(c,W,H,face,center,rx,ry,opts={}){
 const shadeMode=(opts.mode||'shade')==='shade';if(shadeMode){rx*=1.28;ry*=1.28;}
 if(rx<1||ry<1)return;
 const angle=opts.angle||0,pad=Math.max(rx,ry)*.10,ex=Math.hypot(rx*Math.cos(angle),ry*Math.sin(angle)),ey=Math.hypot(rx*Math.sin(angle),ry*Math.cos(angle)),bb={x0:center.x-ex-pad,x1:center.x+ex+pad,y0:center.y-ey-pad,y1:center.y+ey+pad};
 maskPatch(c,W,H,bb,m=>{
  m.save();m.translate(center.x,center.y);m.rotate(opts.angle||0);m.scale(1,ry/rx);
  const gr=m.createRadialGradient(0,0,0,0,0,rx);
  // V5.06 contour is buffed like a brush: a wide, gaussian-like falloff with no dense core (no blotches)
  if(shadeMode){gr.addColorStop(0,'rgba(255,255,255,.80)');gr.addColorStop(.30,'rgba(255,255,255,.66)');gr.addColorStop(.60,'rgba(255,255,255,.34)');gr.addColorStop(.82,'rgba(255,255,255,.12)');}
  else{gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.27,'rgba(255,255,255,.85)');gr.addColorStop(.65,'rgba(255,255,255,.38)');}
  gr.addColorStop(1,'rgba(255,255,255,0)');
  m.fillStyle=gr;m.beginPath();m.arc(0,0,rx,0,Math.PI*2);m.fill();m.restore();
 },{face,protectFace:true,color:opts.color||'#c69e82',colorAmount:opts.colorAmount,mode:opts.mode||'shade',strength:opts.strength??.5});
}
// V4.21 concealer: fills the local darkness up to the surrounding lit skin and
// neutralises its blue/purple cast. The correction is low-frequency, so pores,
// lashes shadows and the eye shape stay exactly where the photo has them.
// V4.32 spot concealer: wherever the user dabs, the skin takes the colour of the clean skin around the
// dab (the dabbed area itself is left out of that average), while fine texture is kept on top. Strong
// marks inside the dab (a pimple, a mole, a dark spot) are flattened; pores and fine lines stay.
// V5.85 the client's own brow pigment (a tattoo reaches past the detected outline, most at the head) stays out of
// skin layers and concealer dabs. Only pixels near the brow that are clearly darker than the skin around them (and not
// red, so a spot between the brows is still covered) are protected – the skin around the brow gets its makeup as before.
const NATIVE_BROW_GUARD=new WeakMap();
function nativeBrowGuard(face,W,H){
 if(!state.img)return null;const key=W+'x'+H+'|'+finishFaceSignature(face)+'|'+prepObjId(state.img),hit=NATIVE_BROW_GUARD.get(face);if(hit&&hit.key===key)return hit.v;
 let v=null;try{if(!nativeBrowTone(face)?.cool)throw 0;/* only a tattooed / powdered brow runs past its outline; natural hairs stay inside it */const zones=[],all=[];for(const side of ['left','right']){const top=points(face,BROWS[side].top,W,H),bot=points(face,BROWS[side].bottom,W,H),poly=[...top,...bot],h=Math.max(4,top.reduce((a,p,j)=>a+Math.hypot(p.x-bot[bot.length-1-j].x,p.y-bot[bot.length-1-j].y),0)/top.length);zones.push({poly,h});all.push(...poly.map(p=>({x:p.x,y:p.y})));}
  const hmax=Math.max(...zones.map(z=>z.h)),bb=boundsPx(all,W,H,hmax*1.6);if(!bb)throw 0;const x=bb.x0,y=bb.y0,w=bb.x1-x,h=bb.y1-y;if(w<6||h<4||w*h>6e6)throw 0;
  const zc=newCanvas(w,h),zx=zc.getContext('2d',{willReadFrequently:true});zx.translate(-x,-y);zx.fillStyle='#fff';zx.strokeStyle='#fff';zx.lineJoin='round';zx.lineCap='round';
  for(const z of zones){zx.lineWidth=z.h*1.8;zx.beginPath();pathPoly(zx,z.poly);zx.closePath();zx.fill();zx.stroke();}
  const Z=zx.getImageData(0,0,w,h).data,pc=newCanvas(w,h),px=pc.getContext('2d',{willReadFrequently:true});px.drawImage(state.img,x*state.width/W,y*state.height/H,w*state.width/W,h*state.height/H,0,0,w,h);const d=px.getImageData(0,0,w,h).data,N=w*h;
  const Yk=new Float32Array(N),K=new Float32Array(N);for(let i=0;i<N;i++){const q=i*4,Y=d[q]*.2126+d[q+1]*.7152+d[q+2]*.0722;Yk[i]=Y;K[i]=1;}
  // local skin light: a wide blur of the brighter pixels (the brow itself is left out of its own reference)
  const sorted=Array.from(Yk).sort((a,b)=>a-b),mid=sorted[Math.floor(N*.6)],Sk=new Float32Array(N),Sw=new Float32Array(N);for(let i=0;i<N;i++){const ok=Yk[i]>mid*.86?1:0;Sk[i]=Yk[i]*ok;Sw[i]=ok;}
  const r=Math.max(3,hmax*1.4),bs=v41AgeBoxBlur(Sk,w,h,r),bw=v41AgeBoxBlur(Sw,w,h,r),G=new Float32Array(N);
  for(let i=0;i<N;i++){const z=Z[i*4+3]/255;if(z<.02)continue;const ref=bw[i]>.05?bs[i]/bw[i]:mid,q=i*4,dk=(ref-Yk[i])/Math.max(10,ref),red=(d[q]-d[q+1])/Math.max(10,Yk[i]);G[i]=z*clamp((dk-.07)/.12,0,1)*(red>.42?Math.max(0,1-(red-.42)/.2):1);}
  const Gs=v41AgeBoxBlur(G,w,h,Math.max(1,hmax*.12)),out=newCanvas(w,h),ox=out.getContext('2d'),od=ox.createImageData(w,h);for(let i=0;i<N;i++){od.data[i*4]=od.data[i*4+1]=od.data[i*4+2]=255;od.data[i*4+3]=Math.round(clamp(Math.max(G[i],Gs[i])*1.15,0,1)*255);}ox.putImageData(od,0,0);
  v={c:keepCanvas(out),x,y};}catch(e){v=null;}
 NATIVE_BROW_GUARD.set(face,{key,v});return v;
}
function protectNativeBrows(m,face,W,H,ox,oy){
 const g=nativeBrowGuard(face,W,H);if(!g)return;m.save();m.setTransform(1,0,0,1,0,0);m.globalCompositeOperation='destination-out';m.drawImage(g.c,g.x-ox,g.y-oy);m.restore();
}
function renderConcealerSpots(c,W,H,face,s,touchUp=false){
 const edits=s.edits||[],q=clamp(Number(s.spot??85)/100,0,1);if(!(q>0)||!edits.some(e=>e.mode!=='erase'))return;
 const F=faceFrame(face,W,H),fw=faceSizePx(face,W,H).w,clusters=[];
 for(const e of edits){if(e.mode==='erase'||!Number.isFinite(Number(e.s)+Number(e.t)))continue;const p=fromF(F,e.s*F.em,e.t*F.em),r=fw*clamp(Number(e.size??3),.25,60)/100,pad=r*3.6+3;/* room for the wide clean-skin estimate */
  const box={x0:p.x-pad,y0:p.y-pad,x1:p.x+pad,y1:p.y+pad,r,n:1};let hit=clusters.find(k=>p.x>=k.x0&&p.x<=k.x1&&p.y>=k.y0&&p.y<=k.y1);
  if(hit){hit.x0=Math.min(hit.x0,box.x0);hit.y0=Math.min(hit.y0,box.y0);hit.x1=Math.max(hit.x1,box.x1);hit.y1=Math.max(hit.y1,box.y1);hit.r+=r;hit.n++;}else clusters.push(box);}
 // V5.34 clusters whose boxes overlap are merged: each tile paints every dab it contains, so a dab cut by a neighbour's
 // box edge left a straight seam (rectangles on the cheek) where the two tiles met
 for(let merged=true;merged;){merged=false;for(let i=0;i<clusters.length&&!merged;i++)for(let j=i+1;j<clusters.length;j++){const A=clusters[i],B=clusters[j];if(A.x0<=B.x1&&B.x0<=A.x1&&A.y0<=B.y1&&B.y0<=A.y1){A.x0=Math.min(A.x0,B.x0);A.y0=Math.min(A.y0,B.y0);A.x1=Math.max(A.x1,B.x1);A.y1=Math.max(A.y1,B.y1);A.r+=B.r;A.n+=B.n;clusters.splice(j,1);merged=true;break;}}}
 for(const k of clusters){
  const x=clamp(Math.floor(k.x0),0,W),y=clamp(Math.floor(k.y0),0,H),w=clamp(Math.ceil(k.x1),0,W)-x,h=clamp(Math.ceil(k.y1),0,H)-y,rm=k.r/k.n;if(w<3||h<3||w*h>9_000_000)continue;
  const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.translate(-x,-y);paintSkinLocalEdits(m,face,W,H,edits);m.setTransform(1,0,0,1,0,0);
  const fm=newCanvas(w,h),fc=fm.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(fc,face,W,H,x,y,'face');m.globalCompositeOperation='destination-in';m.drawImage(fm,0,0);m.globalCompositeOperation='source-over';try{protectNativeBrows(m,face,W,H,x,y);}catch(e){}
  const M=cosmeticBlurTile(mk,0,0,w,h,Math.max(.6,rm*.30)/* V5.54 a softer melt at the edge: a large dab no longer shows its circle */,true),skin=fc.getImageData(0,0,w,h).data,raw=c.getImageData(x,y,w,h),d=raw.data,N=w*h;
  const wt=new Float32Array(N),P=[new Float32Array(N),new Float32Array(N),new Float32Array(N)],Wp=[new Float32Array(N),new Float32Array(N),new Float32Array(N)];let any=false;
  /* V5.36 the clean-skin estimate leaves out what is much darker than this tile's skin (hair, the background past the jaw,
     a deep fold): near the face edge they greyed the dab */
  const hist=new Uint32Array(256);let hn=0;for(let i=0;i<N;i++){if(skin[i*4+3]<128||M[i*4+3]>12)continue;hist[Math.round(d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722)]++;hn++;}
  let med=0;for(let acc=0;med<255&&acc+hist[med]<hn/2;med++)acc+=hist[med];const darkCut=hn>20?med*.78:0;
  for(let i=0;i<N;i++){const a=M[i*4+3]/255;if(a>.004)any=true;const Y=d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722,v=skin[i*4+3]/255*Math.pow(1-a,3)*(Y<darkCut?Math.max(0,1-(darkCut-Y)/(med*.08)):1);wt[i]=v;for(let ch=0;ch<3;ch++){P[ch][i]=d[i*4+ch];Wp[ch][i]=d[i*4+ch]*v;}}
  if(!any)continue;
  const blur2=(pl,r)=>skinFinishBlur(skinFinishBlur(pl,w,h,r),w,h,r),r1=Math.max(2,rm*.9),r2=Math.max(4,rm*3.2);
  // V5.54 THE CLEAN SKIN IS READ FROM THE PHOTO'S OWN LIGHT, without the blemishes: brown marks, red marks and white
  // bumps that were not dabbed are left out of the sample (they made a concealed patch darker – "đen loang" – or lighter
  // – "trắng loang" – than the skin around it). The reference is the local light of the skin (a wide blur), so a cheek
  // in shade is matched by shade and a lit forehead by light.
  /* the last touch-up runs on the made-up skin (highlight, blush): it keeps the plain sample of the skin around */
  if(!touchUp){const Yl=new Float32Array(N),Rl=new Float32Array(N);for(let i=0;i<N;i++){Yl[i]=(d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722)*wt[i];Rl[i]=(d[i*4]-d[i*4+1])*wt[i];}
   const rb=Math.max(5,rm*4),dB=blur2(wt,rb),yB=blur2(Yl,rb),gB=blur2(Rl,rb);
   const w0=wt.slice();let base=[dB,yB,gB];
   for(let pass=0;pass<2;pass++){const [bd,by,bg]=base;
    for(let i=0;i<N;i++){if(!(w0[i]>0)||bd[i]<.02)continue;const Y=d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722,ly=by[i]/bd[i],lr=bg[i]/bd[i],red=(d[i*4]-d[i*4+1])-lr;
     const out=Math.max((ly-Y)/Math.max(9,ly*.10),(Y-ly)/Math.max(12,ly*.15));/* V5.55 only clear marks: a wider cut lifted the patch into a light disc *//* marks and white bumps only – leaving out red skin made an inflamed area's patch whitish */wt[i]=w0[i]*(out>1?Math.max(0,1-(out-1)*1.5):1);}
    if(pass===0){for(let i=0;i<N;i++){Yl[i]=(d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722)*wt[i];Rl[i]=(d[i*4]-d[i*4+1])*wt[i];}base=[blur2(wt,rb),blur2(Yl,rb),blur2(Rl,rb)];}}
   for(let i=0;i<N;i++)for(let ch=0;ch<3;ch++)Wp[ch][i]=P[ch][i]*wt[i];}
  const den1=blur2(wt,r1),den2=blur2(wt,r2),c1=Wp.map(pl=>blur2(pl,r1)),c2=Wp.map(pl=>blur2(pl,r2)),low=P.map(pl=>blur2(pl,Math.max(1,fw*.0040)));
  // V5.56 THE SPOT KEEPS ITS OWN LIGHT: the brightness under a dab is the skin's own local light (dark marks left out),
  // not the light of the skin around it – a concealed glabella took the lighter forehead's light and read white
  let YB=null;{const rl=Math.max(3,rm*1.1),Yf=new Float32Array(N),Kf=new Float32Array(N);for(let i=0;i<N;i++){Kf[i]=skin[i*4+3]/255;Yf[i]=(P[0][i]*.2126+P[1][i]*.7152+P[2][i]*.0722)*Kf[i];}
   let kb=blur2(Kf,rl),yb=blur2(Yf,rl);for(let i=0;i<N;i++){if(!(Kf[i]>0)||kb[i]<.02)continue;const Y=P[0][i]*.2126+P[1][i]*.7152+P[2][i]*.0722,ly=yb[i]/kb[i];if(Y<ly-Math.max(7,ly*.07)){Kf[i]=0;Yf[i]=0;}}
   kb=blur2(Kf,rl);yb=blur2(Yf,rl);YB=new Float32Array(N);for(let i=0;i<N;i++)YB[i]=kb[i]>.02?yb[i]/kb[i]:-1;}/* V5.34 pore-scale texture, whatever the dab size */
  let skinRef=null,skinRefY=1;if(!touchUp)try{const A=proFaceAnalysis(face)?.A;if(A?.skin?.length===3){skinRef=A.skin;skinRefY=Math.max(1,lumRGB(A.skin));}}catch(e){}
  const hairCut=hn>20?med*.76:0;/* V5.38 a hair strand crossing a dab keeps its own colour (no light blot over the hair) */
  for(let i=0;i<N;i++){const Yp=d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722,a=M[i*4+3]/255*q*(Yp<hairCut?Math.max(0,1-(hairCut-Yp)/(med*.08)):1);if(a<.004)continue;const t=clamp((den1[i]-.04)/.20,0,1),ok2=den2[i]>.01;if(t<=0&&!ok2)continue;
   // V5.54 only PORE-scale texture is kept inside a dab (soft-limited, symmetric): the white top of a bump or a dark
   // speck at the core is not "texture" and no longer shows through; a still-red or dark pixel near the dab's edge is
   // covered a little more, so no red ring is left
   const cl=[0,1,2].map(ch=>{const far=ok2?c2[ch][i]/den2[i]:c1[ch][i]/den1[i],near=den1[i]>.01?c1[ch][i]/den1[i]:far;return far+(near-far)*t;});
   if(YB&&YB[i]>8){const cY1=cl[0]*.2126+cl[1]*.7152+cl[2]*.0722,tY=YB[i]+(cY1-YB[i])*.30;if(cY1>8)for(let ch=0;ch<3;ch++)cl[ch]*=tY/cY1;}
   {const cY0=cl[0]*.2126+cl[1]*.7152+cl[2]*.0722;if(skinRef&&cY0>8){const k=cY0/skinRefY;for(let ch=0;ch<3;ch++)cl[ch]=cl[ch]*.84+skinRef[ch]*k*.16;}}/* the face's own skin colour at this light: no grey-brown or pink cast */
   const cY=cl[0]*.2126+cl[1]*.7152+cl[2]*.0722,dev=Math.max((cY-Yp)/Math.max(6,cY*.05),((P[0][i]-P[1][i])-(cl[0]-cl[1]))/8,(Yp-cY)/Math.max(7,cY*.07)),aa=Math.min(1,a*(1+.4*clamp(dev-1,0,1)));/* V5.55 a mark wider than its dab: its darker / redder rim in the soft edge is covered too (no dark ring) */
   const keepK=1-clamp(dev-.6,0,1)*.85;/* V5.62 normal skin inside a dab keeps its whole fine texture – only the mark itself loses it */for(let ch=0;ch<3;ch++){const detail=clamp(P[ch][i]-low[ch][i],-12,10)*keepK;d[i*4+ch]=clamp(P[ch][i]+(cl[ch]+detail-P[ch][i])*aa,0,255);}}
  c.putImageData(raw,x,y);
 }
}
// V5.54 LÀM MỊN RIÊNG CHO DA MỤN · TÀN NHANG · RỖ: frequency separation that smooths only the blemish band (bumps, pits,
// freckles, leftover marks – between pore size and ~1.5% of the face), keeps most of the pore-scale texture and leaves
// features (nostrils, brows, moles and other strong edges) alone. 0 = the skin texture untouched.
function renderBlemishSmooth(c,W,H,face,amt){
 const k=clamp(Number(amt)/100,0,1);if(!(k>0))return;const fw=faceSizePx(face,W,H).w,box=boundsPx(faceRegionPoints(face,W,H),W,H,fw*.04+3);if(!box)return;
 const x=box.x0,y=box.y0,w=box.x1-x,h=box.y1-y;if(w<8||h<8||w*h>9e6)return;
 const fm=newCanvas(w,h),fc=fm.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(fc,face,W,H,x,y,'face');const mk=fc.getImageData(0,0,w,h).data,raw=c.getImageData(x,y,w,h),d=raw.data,N=w*h;
 const chs=[0,1,2].map(o=>{const a=new Float32Array(N);for(let i=0;i<N;i++)a[i]=d[i*4+o];return a;}),rf=Math.max(.8,fw*.0030),rmid=Math.max(2,fw*.015);
 const fine=chs.map(a=>v41AgeBoxBlur(a,w,h,rf)),mid=chs.map(a=>v41AgeBoxBlur(a,w,h,rmid));
 for(let i=0;i<N;i++){const m=mk[i*4+3]/255;if(m<.02)continue;const bY=(fine[0][i]-mid[0][i])*.2126+(fine[1][i]-mid[1][i])*.7152+(fine[2][i]-mid[2][i])*.0722,g=clamp(1-(Math.abs(bY)-20)/14,0,1),kk=k*m*m*g;if(kk<.004)continue;
  for(let o=0;o<3;o++){const v=d[i*4+o],band=fine[o][i]-mid[o][i],pore=v-fine[o][i];d[i*4+o]=clamp(v-band*kk*.88-pore*kk*.08,0,255);}}
 c.putImageData(raw,x,y);
}
// V5.66 REDNESS NEUTRALIZER (an artist's colour-correcting base on acne skin): patches redder than the face's own skin
// colour around them (inflamed acne areas, red marks) are taken to that skin's colour – chroma only, so the light, the
// form and the pores stay. Eyes, brows and lips are outside the skin mask.
function evenSkinRedness(c,W,H,face,k,kMark=0){
 if(!(k>0)&&!(kMark>0))return;const fw=faceSizePx(face,W,H).w,box=boundsPx(faceRegionPoints(face,W,H),W,H,fw*.04+3);if(!box)return;const x=box.x0,y=box.y0,w=box.x1-x,h=box.y1-y;if(w<8||h<8||w*h>12e6)return;
 const fm=newCanvas(w,h),fc=fm.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(fc,face,W,H,x,y,'face');const mk=fc.getImageData(0,0,w,h).data,raw=c.getImageData(x,y,w,h),d=raw.data,N=w*h;
 const Mw=new Float32Array(N),R=new Float32Array(N),G=new Float32Array(N),B=new Float32Array(N);for(let i=0;i<N;i++){const m=mk[i*4+3]/255;Mw[i]=m;R[i]=d[i*4]*m;G[i]=d[i*4+1]*m;B[i]=d[i*4+2]*m;}
 const nb=(a,r,bw)=>{const b=v41AgeBoxBlur(a,w,h,r),o=new Float32Array(N);for(let i=0;i<N;i++)o[i]=bw[i]>.02?b[i]/bw[i]:0;return o;};
 const rm=Math.max(1,fw*.012),rb=Math.max(3,fw*.09),wm=v41AgeBoxBlur(Mw,w,h,rm),wb=v41AgeBoxBlur(Mw,w,h,rb);
 /* a mole (much darker than the skin around it, not red) is guarded – measured on the photo before the redness is evened */
 const rr=Math.max(3,fw*.06),wr=v41AgeBoxBlur(Mw,w,h,rr),Yw=new Float32Array(N),Cw=new Float32Array(N);for(let i=0;i<N;i++){Yw[i]=(R[i]*.2126+G[i]*.7152+B[i]*.0722);Cw[i]=R[i]-G[i];}
 const qY0=nb(Yw,rr,wr),qC0=nb(Cw,rr,wr),mole=new Float32Array(N);for(let i=0;i<N;i++){if(Mw[i]<.05||qY0[i]<8)continue;const y0=d[i*4]*.2126+d[i*4+1]*.7152+d[i*4+2]*.0722;if((qY0[i]-y0)/qY0[i]>.17&&(d[i*4]-d[i*4+1])-qC0[i]<4.5)mole[i]=1;}
 const moleG=v41AgeBoxBlur(mole,w,h,Math.max(1.5,fw*.012));
 /* V5.71 thin dark lines (glasses frames, hair strands, lash lines) are not marks, and the face outline keeps its shade (a lifted edge read as a mask): both stay out of the evening */
 const rs0=Math.max(1,fw*.008),ws0=v41AgeBoxBlur(Mw,w,h,rs0),sY0=nb(Yw,rs0,ws0),dk0=new Float32Array(N);for(let i=0;i<N;i++)dk0[i]=qY0[i]>8&&sY0[i]>0?(qY0[i]-sY0[i])/qY0[i]:0;
 const lineM=new Float32Array(N),ld=Math.max(2,Math.round(rs0*3)),DK=(xx,yy)=>xx<0||yy<0||xx>=w||yy>=h?0:dk0[yy*w+xx];
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const i=yy*w+xx,pk=dk0[i];if(pk<=.015||Mw[i]<.05)continue;for(const [ax,ay] of [[1,0],[0,1],[.707,.707],[.707,-.707]]){const dx=Math.round(ax*ld),dy=Math.round(ay*ld),along=Math.min(DK(xx+dx,yy+dy),DK(xx-dx,yy-dy)),across=Math.max(DK(xx-dy,yy+dx),DK(xx+dy,yy-dx));if(along>pk*.55&&across<pk*.40){lineM[i]=1;break;}}}
 const lineG=v41AgeBoxBlur(lineM,w,h,Math.max(1.5,rs0*1.5)),Me=v41AgeBoxBlur(Mw,w,h,Math.max(3,fw*.05)),keepP=new Float32Array(N),lineK=new Float32Array(N),edgeK=new Float32Array(N);for(let i=0;i<N;i++){lineK[i]=1-clamp(lineG[i]*2.5,0,1);edgeK[i]=clamp((Me[i]-.55)/.35,0,1);keepP[i]=lineK[i]*edgeK[i];}
 const mR=nb(R,rm,wm),mG=nb(G,rm,wm),mB=nb(B,rm,wm),bR=nb(R,rb,wb),bG=nb(G,rb,wb),bB=nb(B,rb,wb);
 if(k>0)for(let i=0;i<N;i++){const m=Mw[i];if(m<.05)continue;const mY=mR[i]*.2126+mG[i]*.7152+mB[i]*.0722,bY=bR[i]*.2126+bG[i]*.7152+bB[i]*.0722;if(mY<8||bY<8)continue;
  const exM=(mR[i]-mG[i])/mY,exB=(bR[i]-bG[i])/bY,red=exM-exB;if(red<=.008)continue;const t=clamp(red/.06,0,1)*k*m*.85*keepP[i],sc=mY/bY;
  for(const [o,mc,bc] of [[0,mR[i],bR[i]],[1,mG[i],bG[i]],[2,mB[i],bB[i]]])d[i*4+o]=clamp(d[i*4+o]+(bc*sc-mc)*t,0,255);}
 /* V5.66 post-acne marks: small spots darker than the skin around them are lifted to it (pores stay – only the spot's mid tone moves); the nose sides and smile lines keep their shade */
 const ex=newCanvas(w,h),eg=ex.getContext('2d',{willReadFrequently:true}),P=i=>{const q=pxy(face.landmarks[i],W,H);return {x:q.x-x,y:q.y-y};};eg.strokeStyle='#fff';eg.lineCap='round';
 const aw=Math.hypot(P(129).x-P(358).x,P(129).y-P(358).y);for(const [a,b,lw] of [[168,4,aw*.62],[4,2,aw*1.30],[129,61,fw*.05],[358,291,fw*.05]]){eg.lineWidth=lw;eg.beginPath();eg.moveTo(P(a).x,P(a).y);eg.lineTo(P(b).x,P(b).y);eg.stroke();}
 {/* V5.68 the mouth corners and the crease under the lower lip are form too */eg.lineWidth=fw*.07;eg.lineJoin='round';eg.beginPath();LIP_OUT.forEach((id,j)=>{const q=P(id);j?eg.lineTo(q.x,q.y):eg.moveTo(q.x,q.y);});eg.closePath();eg.stroke();}
 const exA=eg.getImageData(0,0,w,h).data,ExR=new Float32Array(N);for(let i=0;i<N;i++)ExR[i]=exA[i*4+3]/255;const Ex=v41AgeBoxBlur(ExR,w,h,Math.max(2,fw*.03));
 for(let i=0;i<N;i++){R[i]=d[i*4]*Mw[i];G[i]=d[i*4+1]*Mw[i];B[i]=d[i*4+2]*Mw[i];}
 /* V5.67 "Mờ vết thâm": the same lift, at full slider strength, on each mark the fine scan found (lines, moles, shadows are not in that list) */
 let Dm=null;if(kMark>0){const B=analyzeSkinBlemishes(face,true),sx=W/Math.max(1,state.width);if(B?.spots?.length){const dc=newCanvas(w,h),dg=dc.getContext('2d',{willReadFrequently:true});
  for(const sp of B.spots){const cx=sp.x*sx-x,cy=sp.y*sx-y,R=Math.max(sp.r*2.4,fw*.022/sx)*sx;if(cx<-R||cy<-R||cx>w+R||cy>h+R)continue;const g=dg.createRadialGradient(cx,cy,0,cx,cy,R);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.55,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');dg.fillStyle=g;dg.beginPath();dg.arc(cx,cy,R,0,7);dg.fill();}
  const da=dg.getImageData(0,0,w,h).data;Dm=new Float32Array(N);for(let i=0;i<N;i++)Dm[i]=da[i*4+3]/255;}}
 const rs=Math.max(1,fw*.008),ws=v41AgeBoxBlur(Mw,w,h,rs),sR=nb(R,rs,ws),sG=nb(G,rs,ws),sB=nb(B,rs,ws),qR=nb(R,rr,wr),qG=nb(G,rr,wr),qB=nb(B,rr,wr);
 for(let i=0;i<N;i++){const m=Mw[i]*(1-clamp(Ex[i]*1.4,0,1))*(1-clamp(moleG[i]*4,0,1))*lineK[i];if(m<.05)continue;const sY=sR[i]*.2126+sG[i]*.7152+sB[i]*.0722,qY=qR[i]*.2126+qG[i]*.7152+qB[i]*.0722;if(sY<8||qY<8)continue;
  const kk=Math.max((k>0?k:0)*edgeK[i],kMark*(.25+.40*kMark)*edgeK[i],Dm?kMark*Dm[i]:0);/* V5.71 gentler over the whole face (the face's own shade is form), full on the marks *//* V5.69 stronger: blotches too wide or faint to be listed fade with the slider (100 → 80%), listed marks fully */if(kk<=0)continue;const dk=(qY-sY)/qY;if(dk<=.010||dk>.30)continue;const t=clamp((dk-.010)/.035,0,1)*(1-clamp((dk-.20)/.10,0,1))*kk*m;
  for(const [o,mc,qc] of [[0,sR[i],qR[i]],[1,sG[i],qG[i]],[2,sB[i],qB[i]]])d[i*4+o]=clamp(d[i*4+o]+(qc-mc)*t,0,255);}
 c.putImageData(raw,x,y);
}
// V5.87 TRIỆT SẮC (colour correcting). As an artist dabs a corrector before the foundation: in each chosen zone the
// skin's unwanted cast is measured against the face's own skin colour at the same light and only that cast is taken
// out – red (green corrector), blue / grey / purple darkness (peach / orange, with a little lift), yellow-sallow
// (lavender), purple (yellow). The corrector colour itself is never painted on, pores and form stay.
const CC_AXES={green:[.816,-.408,-.408],lavender:[.408,.408,-.816],yellow:[.408,-.816,.408],peach:[-.62,-.12,.78],orange:[-.62,-.12,.78]};
function renderColorCorrect(c,W,H,face){
 const s=face.settings.colorcorrect;if(!s||s.enabled===false)return;const k=clamp(Number(s.intensity)||0,0,100)/100;if(!(k>0))return;
 const fs=faceSizePx(face,W,H),fw=fs.w,box=boundsPx(faceRegionPoints(face,W,H),W,H,fw*.03);if(!box)return;const x=box.x0,y=box.y0,w=box.x1-x,h=box.y1-y;if(w<8||h<8||w*h>12e6)return;
 const layers={};const zone=(col,draw)=>{if(!col||col==='off'||!CC_AXES[col])return;let L=layers[col];if(!L){const cv=newCanvas(w,h),cx=cv.getContext('2d',{willReadFrequently:true});cx.translate(-x,-y);cx.fillStyle='#fff';L=layers[col]={cv,cx,lift:0};}draw(L.cx);if(col==='peach'||col==='orange')L.lift=1;};
 const ell=(p,rx,ry,ang=0)=>m=>{m.beginPath();m.ellipse(p.x,p.y,Math.max(1,rx),Math.max(1,ry),ang,0,Math.PI*2);m.fill();};
 for(const side of ['left','right']){const G=eyeGeometry(face,side,W,H);if(!G)continue;const ring=points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H),vs=ring.map(p=>G.project(p).v),low=Math.min(...vs),up=Math.max(...vs);
  zone(s.undereye,ell(G.at(.50,low-G.width*.20),G.width*.66,G.width*.24,G.angle));zone(s.lid,ell(G.at(.50,up+G.width*.13),G.width*.58,G.width*.17,G.angle));}
 const lm=face.landmarks,P=i=>pxy(lm[i],W,H);
 for(const i of [49,279])zone(s.nose,ell(P(i),fw*.065,fs.h*.07));
 for(const i of [50,280])zone(s.cheek,ell(P(i),fw*.13,fs.h*.10));
 {const a=P(17),b=P(152);zone(s.chin,ell({x:(a.x+b.x)/2,y:(a.y+b.y)/2},fw*.17,Math.max(4,Math.hypot(b.x-a.x,b.y-a.y)*.62)));for(const i of [61,291])zone(s.chin,ell(P(i),fw*.06,fs.h*.05));}
 if(s.face&&s.face!=='off')zone(s.face,m=>{m.beginPath();pathSmoothClosed(m,faceRegionPoints(face,W,H));m.fill();});
 if(s.spots!==false){try{const B=analyzeSkinBlemishes(face,true),sx=W/Math.max(1,state.width);for(const sp of B?.spots||[])if((sp.rd??0)>=.45&&sp.strength>=.9)zone('green',ell({x:sp.x*sx,y:sp.y*sx},sp.r*sx*2.2+1,sp.r*sx*2.2+1));}catch(e){}}
 const cols=Object.keys(layers);if(!cols.length)return;
 const fm=newCanvas(w,h),fc=fm.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(fc,face,W,H,x,y,'face');const SK=fc.getImageData(0,0,w,h).data;
 const raw=c.getImageData(x,y,w,h),d=raw.data,N=w*h,Mw=new Float32Array(N),R=new Float32Array(N),Gc=new Float32Array(N),Bc=new Float32Array(N);
 for(let i=0;i<N;i++){const m=SK[i*4+3]/255;Mw[i]=m;R[i]=d[i*4]*m;Gc[i]=d[i*4+1]*m;Bc[i]=d[i*4+2]*m;}
 const nb=(a,r,bw)=>{const b=v41AgeBoxBlur(a,w,h,r),o=new Float32Array(N);for(let i=0;i<N;i++)o[i]=bw[i]>.03?b[i]/bw[i]:0;return o;};
 const rm=Math.max(1,fw*.007),rw=Math.max(3,fw*.10),wm=v41AgeBoxBlur(Mw,w,h,rm),ww=v41AgeBoxBlur(Mw,w,h,rw),mR=nb(R,rm,wm),mG=nb(Gc,rm,wm),mB=nb(Bc,rm,wm),wR=nb(R,rw,ww),wG=nb(Gc,rw,ww),wB=nb(Bc,rw,ww);
 let ref=null;try{const A=proFaceAnalysis(face)?.A;if(A?.skin?.length===3)ref=A.skin;}catch(e){}
 for(const col of cols){const L=layers[col],ax=CC_AXES[col],md=cosmeticBlurTile(L.cv,0,0,w,h,Math.max(1,fw*.018),true);
  for(let i=0;i<N;i++){const a=md[i*4+3]/255*Mw[i];if(a<.01)continue;const q=i*4,Ym=mR[i]*.2126+mG[i]*.7152+mB[i]*.0722,Yw=wR[i]*.2126+wG[i]*.7152+wB[i]*.0722;if(Ym<8||Yw<8)continue;
   // the cast: this area's colour minus the clean skin colour at this light (the face's skin tone blended with the wide surround)
   const rr=ref?ref.map((v,j)=>v*Ym/Math.max(1,lumRGB(ref))*.75+[wR[i],wG[i],wB[i]][j]*Ym/Yw*.25):[wR[i]*Ym/Yw,wG[i]*Ym/Yw,wB[i]*Ym/Yw];
   const cast=[mR[i]-rr[0],mG[i]-rr[1],mB[i]-rr[2]],cY=cast[0]*.2126+cast[1]*.7152+cast[2]*.0722,ch=[cast[0]-cY,cast[1]-cY,cast[2]-cY],pr=ch[0]*ax[0]+ch[1]*ax[1]+ch[2]*ax[2];
   const t=a*k;let dr=0,dg=0,db=0;if(pr>0){const f=-Math.min(pr*1.5,pr+10)*t;dr=ax[0]*f;dg=ax[1]*f;db=ax[2]*f;}
   if(L.lift&&Yw>Ym){const lift=Math.min(30,(Yw-Ym))*t*(col==='orange'?.60:.50);dr+=lift*1.04;dg+=lift;db+=lift*.92;}
   d[q]=clamp(d[q]+dr,0,255);d[q+1]=clamp(d[q+1]+dg,0,255);d[q+2]=clamp(d[q+2]+db,0,255);}}
 c.putImageData(raw,x,y);
}
function renderConcealer(c,W,H,face){
 const s=face.settings.concealer;if(!s)return;/* V5.33 the dabs are concealed at the end (renderMakeupLayers), on the finished base */if(!s.intensity)return;
 const fs=faceSizePx(face,W,H),q=clamp(s.intensity/100,0,1),soft=clamp(Number(s.softness??75)/75,.4,1.34),bright=clamp(Number(s.brightness??40)/70,0,1),zones=[];
 const add=(center,rx,ry,angle=0,amt=1)=>zones.push({center,rx:rx*soft,ry:ry*soft,angle,amt});
 const under=s.layout==='undereye'||s.layout==='all',tzone=s.layout==='tzone'||s.layout==='all',nose=s.layout==='nose'||s.layout==='all';
 if(under)for(const side of ['left','right']){const G=eyeGeometry(face,side,W,H);if(!G)continue;const lower=points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H),low=Math.min(...lower.map(p=>G.project(p).v));add(G.at(.52,low-G.width*.24),G.width*.72,G.width*.30,G.angle,1);zones.at(-1).guard={ring:lower,ew:G.width};}
 if(tzone){add(pxy(face.landmarks[6],W,H),fs.w*.11,fs.h*.20,0,.72);add(pxy(face.landmarks[4],W,H),fs.w*.075,fs.h*.10,0,.70);const fa=foreheadAnchor(face,W,H);if(fa)add(fa.center,fa.rx*.8,fa.ry,fa.angle,.5);}
 if(nose)for(const i of [49,279])add(pxy(face.landmarks[i],W,H),fs.w*.082,fs.h*.085,0,.65);
 for(const z of zones)v421ConcealZone(c,W,H,face,z,q*z.amt,bright,fs.w);
}
function v421ConcealZone(c,W,H,face,z,q,bright,fw){
 if(z.rx<1||z.ry<1||q<=0)return;
 const ex=Math.hypot(z.rx*Math.cos(z.angle),z.ry*Math.sin(z.angle)),ey=Math.hypot(z.rx*Math.sin(z.angle),z.ry*Math.cos(z.angle));
 const x=clamp(Math.floor(z.center.x-ex-2),0,W),y=clamp(Math.floor(z.center.y-ey-2),0,H),w=clamp(Math.ceil(z.center.x+ex+2),0,W)-x,h=clamp(Math.ceil(z.center.y+ey+2),0,H)-y;if(w<3||h<3)return;
 const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.save();m.translate(z.center.x-x,z.center.y-y);m.rotate(z.angle);m.scale(1,z.ry/z.rx);
 const gr=m.createRadialGradient(0,0,0,0,0,z.rx);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.88)');gr.addColorStop(.72,'rgba(255,255,255,.36)');gr.addColorStop(1,'rgba(255,255,255,0)');
 m.fillStyle=gr;m.beginPath();m.arc(0,0,z.rx,0,Math.PI*2);m.fill();m.restore();
 const fm=newCanvas(w,h),fc=fm.getContext('2d');paintSkinMaskInto(fc,face,W,H,x,y,'face');m.globalCompositeOperation='destination-in';m.drawImage(fm,0,0);
 if(z.guard){
  // V4.31: the dark line of the lower lash line and the lid fold right under it are what outline the
  // eye. Lifting them made the eye read smaller, so concealer now fades out before it reaches them.
  m.save();m.translate(-x,-y);m.globalCompositeOperation='destination-out';m.lineJoin='round';m.lineCap='round';m.beginPath();pathPoly(m,z.guard.ring);
  for(const [wd,al]of [[.30,.30],[.20,.55],[.11,.85],[.05,1]]){m.lineWidth=Math.max(1,z.guard.ew*wd);m.strokeStyle=`rgba(255,255,255,${al})`;m.stroke();}
  m.restore();
 }
 const mask=m.getImageData(0,0,w,h).data,blur=cosmeticBlurTile(c.canvas,x,y,w,h,Math.max(1,fw*.012)),raw=c.getImageData(x,y,w,h),d=raw.data,vals=[];
 for(let k=0;k<d.length;k+=4)if(mask[k+3]>60)vals.push(blur[k]*.2126+blur[k+1]*.7152+blur[k+2]*.0722);
 if(vals.length<12)return;vals.sort((a,b)=>a-b);const ref=vals[Math.floor(vals.length*.82)],cut=vals[Math.floor(vals.length*.62)];
 let cr=0,cb=0,n=0;for(let k=0;k<d.length;k+=4){if(mask[k+3]<=60)continue;const Y=blur[k]*.2126+blur[k+1]*.7152+blur[k+2]*.0722;if(Y<cut)continue;cr+=blur[k]-Y;cb+=blur[k+2]-Y;n++;}
 cr/=Math.max(1,n);cb/=Math.max(1,n);
 for(let k=0;k<d.length;k+=4){const a=mask[k+3]/255;if(a<.01)continue;
  const Y=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722,bY=blur[k]*.2126+blur[k+1]*.7152+blur[k+2]*.0722,guard=clamp((252-Y)/45,0,1);
  const qq=Math.pow(q,.7),lift=(Math.max(0,ref-bY)*(.80+.25*bright)+(bright*10+Math.pow(bright,3)*20)*(1-bY/310))*qq*a*guard/* V5.77 "Độ bắt sáng" reaches a clear lift at the top of the slider (the default stays close) */,neutral=qq*a*.7*clamp((ref-bY+4)/18,0,1);
  const dr=lift+(cr-(blur[k]-bY))*neutral,db=lift+(cb-(blur[k+2]-bY))*neutral,dg=lift-((cr-(blur[k]-bY))*.2126+(cb-(blur[k+2]-bY))*.0722)*neutral/.7152;
  d[k]=clamp(d[k]+dr,0,255);d[k+1]=clamp(d[k+1]+dg,0,255);d[k+2]=clamp(d[k+2]+db,0,255);
 }
 c.putImageData(raw,x,y);
}
function renderContour(c,W,H,face){
 const s=face.settings.contour;if(!s||!s.intensity)return;
 const fs=faceSizePx(face,W,H),z=clamp(s.spread/100,.4,1.3),gain=s.intensity/100*.95;
 const place=(p,x,y,amt=1,angle=0)=>paintRadialZone(c,W,H,face,p,x*z,y*z,{color:s.color,mode:'shade',strength:gain*amt,angle});
 // the sculpt map spreads the shade over many small anatomical zones, so each one carries more of it
 if(s.layout==='sculpt'){for(const q of sculptZones(face,W,H).shade)paintRadialZone(c,W,H,face,q.c,q.rx*z,q.ry*z,{color:s.color,mode:'shade',strength:gain*1.8*q.amt,angle:q.angle});return;}
 if(['natural','cheek'].includes(s.layout)){
  for(const side of ['left','right']){const p=pxy(face.landmarks[side==='left'?117:346],W,H);p.y+=fs.h*.075;place(p,fs.w*.205,fs.h*.085,1,side==='left'?-.20:.20);}
 }
 if(['natural','jaw'].includes(s.layout)){
  for(const i of [172,397]){const p=pxy(face.landmarks[i],W,H);p.y-=fs.h*.04;place(p,fs.w*.155,fs.h*.065,.72);}
 }
 if(s.layout==='nose'||s.layout==='natural'){
  // V4.25: one soft shadow down each side of the bridge (face frame, so it follows a tilted head).
  const F=faceFrame(face,W,H),top=pxy(face.landmarks[6],W,H),tip=pxy(face.landmarks[4],W,H),mid=pair(top,tip,.42),len=length(top,tip),ang=Math.atan2(tip.y-top.y,tip.x-top.x)-Math.PI/2;
  for(const sign of [-1,1])place({x:mid.x+F.rx*sign*fs.w*.062,y:mid.y+F.ry*sign*fs.w*.062},fs.w*.036,len*.62,s.layout==='nose'?.80:.58,ang);
 }
}
function renderHighlight(c,W,H,face){
 const s=face.settings.highlight;if(!s||!s.intensity)return;
 const fs=faceSizePx(face,W,H),z=clamp(s.spread/100,.4,1.3)*(s.layout==='glow'?1.28:1),gain=s.intensity/100*1.22;
 const place=(p,x,y,amt=1)=>paintRadialZone(c,W,H,face,p,x*z,y*z,{color:s.color,colorAmount:s.colorAmount,mode:'illuminate',strength:gain*amt});
 if(s.layout==='sculpt'){for(const q of sculptZones(face,W,H).light)paintRadialZone(c,W,H,face,q.c,q.rx*z,q.ry*z,{color:s.color,colorAmount:s.colorAmount,mode:'illuminate',strength:gain*1.45*q.amt,angle:q.angle});return;}
 if(['natural','tzone','glow'].includes(s.layout)){
  const fa=foreheadAnchor(face,W,H);
  if(fa)paintRadialZone(c,W,H,face,fa.center,fa.rx*z,fa.ry*z,{color:s.color,colorAmount:s.colorAmount,mode:'illuminate',strength:gain*(s.layout==='tzone'?.8:s.layout==='glow'?.66:.42),angle:fa.angle});
 }
 if(['natural','cheek','glow'].includes(s.layout)){
  for(const i of [117,346]){const p=pxy(face.landmarks[i],W,H);p.y-=fs.h*.07;place(p,fs.w*.18,fs.h*.072,.88);}
 }
 if(['natural','tzone','glow'].includes(s.layout)){
  const p=pxy(face.landmarks[6],W,H);place(p,fs.w*.067,fs.h*.20,.72);
  const tip=pxy(face.landmarks[4],W,H);place(tip,fs.w*.075,fs.h*.055,.58);
  if(s.layout==='glow'){const chin=pxy(face.landmarks[152],W,H);chin.y-=fs.h*.10;place(chin,fs.w*.14,fs.h*.06,.33);}
 }
}


// BEGIN V4.5 SKIN AGE
// Local, deterministic guides for skin-detail retouching. These are effect
// supports, not replacement facial landmarks; no face geometry is moved.
function v41AgeGuides(face,W,H){
 const lm=face.raw||face.landmarks,F=faceFrame(face,W,H),size=faceSizePx(face,W,H),fw=size.w,fh=size.h;
 const shift=(p,t,s)=>({x:p.x+F.rx*t+F.ux*s,y:p.y+F.ry*t+F.uy*s});
 const cubic=(a,b,c,d,count=19)=>Array.from({length:count},(_,i)=>{const u=i/(count-1),q=1-u;return{x:q*q*q*a.x+3*q*q*u*b.x+3*q*u*u*c.x+u*u*u*d.x,y:q*q*q*a.y+3*q*q*u*b.y+3*q*u*u*c.y+u*u*u*d.y}});
 const folds=[],wrinkles=[],zones=[];
 for(const [side,wingId,mouthId,outerId,innerId,lowerId] of [[-1,49,61,33,133,145],[1,279,291,263,362,374]]){
  const wing=pxy(lm[wingId],W,H),mouth=pxy(lm[mouthId],W,H);
  // Curves start beside the nostril, bow into the cheek and stop beside/below
  // the corner. The lip aperture is independently excluded by the skin mask.
  const a=shift(wing,side*fw*.012,-fh*.006),b=shift(pair(wing,mouth,.26),side*fw*.040,fh*.004),c=shift(pair(wing,mouth,.74),side*fw*.040,-fh*.002),d=shift(mouth,side*fw*.029,-fh*.025);
  folds.push({kind:'nasolabial',side,points:cubic(a,b,c,d),width:fw*.065,creaseWidth:fw*.0043,alpha:.80});
  const outer=pxy(lm[outerId],W,H),inner=pxy(lm[innerId],W,H),lower=pxy(lm[lowerId],W,H);
  for(let j=0;j<3;j++){
   const s=(j-1)*fh*.014,begin=shift(outer,side*fw*.012,s*.24),end=shift(outer,side*fw*(.064+j*.007),s),control=shift(pair(begin,end,.53),side*fw*.003,fh*.002*Math.sin(j+1));
   wrinkles.push({kind:'crowFeet',side,points:cubic(begin,pair(begin,control,.70),pair(control,end,.58),end,13),width:fw*(.0017+j*.00025),alpha:[.42,.62,.36][j]});
  }
  // A short natural under-eye fold, below the lower lid rather than through
  // the eye. Depth and opacity stay milder than the nasolabial supports.
  const ea=shift(pair(outer,inner,.12),0,-fh*.017),ed=shift(pair(outer,inner,.83),0,-fh*.019),em=shift(lower,0,-fh*.020);
  wrinkles.push({kind:'underEye',side,points:cubic(ea,pair(ea,em,.70),pair(em,ed,.65),ed,19),width:fw*.0016,alpha:.26});
  zones.push({kind:'underEye',side,center:shift(lower,0,-fh*.027),rx:fw*.12,ry:fh*.041,angle:Math.atan2(F.ry,F.rx)});
 }
 const browIds=[70,63,105,66,107,300,293,334,296,336],brow=browIds.map(i=>toF(F,pxy(lm[i],W,H))),browS=brow.reduce((n,p)=>n+p.s,0)/brow.length,top=toF(F,pxy(lm[10],W,H));
 const height=Math.max(F.em*.26,top.s-browS),centerT=(top.t+brow.reduce((n,p)=>n+p.t,0)/brow.length)*.5;
 for(let j=0;j<3;j++){
  const span=fw*[.265,.239,.196][j],s=browS+height*[.31,.55,.77][j],points=[];
  for(let k=0;k<29;k++){
   const u=k/28,t=(u-.5)*2,arch=height*.045*(1-t*t),variation=fh*.0018*Math.sin(u*Math.PI*(2.1+j*.34)+j*1.7)*Math.sin(Math.PI*u);
   points.push(fromF(F,s+arch+variation,centerT+t*span));
  }
  wrinkles.push({kind:'forehead',points,width:fw*(.0018+j*.0002),alpha:[.34,.46,.29][j]});
 }
 zones.push({kind:'forehead',center:fromF(F,browS+height*.52,centerT),rx:fw*.245,ry:height*.42,angle:Math.atan2(F.ry,F.rx)});
 return {folds,wrinkles,zones,F,width:fw,height:fh};
}

// Frequency-based skin-age retouch. Zero is an exact no-op; signed controls
// alter photographed creases and guided fine details, never facial geometry.
// RAY v143: lượt dọc đi theo hàng (mỗi cột giữ tổng riêng) thay vì đi dọc từng cột: truy cập bộ nhớ liên tiếp, nhanh hơn
// nhiều trên điện thoại. Mỗi cột cộng/trừ đúng các số theo đúng thứ tự như bản V5.90 nên kết quả trùng từng bit.
function rayBoxColumns(tmp,out,w,h,r){
 const sums=new Float64Array(w);let count=0;
 for(let k=0;k<=Math.min(h-1,r);k++){const row=k*w;for(let x=0;x<w;x++)sums[x]+=tmp[row+x];count++;}
 for(let x=0;x<w;x++)out[x]=sums[x]/count;
 for(let y=1;y<h;y++){
  const a=y-r-1,b=y+r;
  if(a>=0){const row=a*w;for(let x=0;x<w;x++)sums[x]-=tmp[row+x];count--;}
  if(b<h){const row=b*w;for(let x=0;x<w;x++)sums[x]+=tmp[row+x];count++;}
  const row=y*w;for(let x=0;x<w;x++)out[row+x]=sums[x]/count;
 }
 return out;
}
function v41AgeBoxBlur(input,w,h,radius){
 const r=Math.max(1,Math.round(radius)),tmp=new Float32Array(input.length),out=new Float32Array(input.length);
 for(let y=0;y<h;y++){
  let sum=0,count=0;const row=y*w;
  for(let x=0;x<w;x++){
   if(x===0){for(let k=0;k<=Math.min(w-1,r);k++){sum+=input[row+k];count++;}}
   else{const a=x-r-1,b=x+r;if(a>=0){sum-=input[row+a];count--;}if(b<w){sum+=input[row+b];count++;}}
   tmp[row+x]=sum/count;
  }
 }
 return rayBoxColumns(tmp,out,w,h,r);
}
function v41AgePaintPaths(w,h,box,G,kind){
 const canvas=newCanvas(w,h),m=canvas.getContext('2d',{willReadFrequently:true}),sx=w/(box.x1-box.x0),sy=h/(box.y1-box.y0);
 m.setTransform(sx,0,0,sy,-box.x0*sx,-box.y0*sy);m.lineCap='round';m.lineJoin='round';m.strokeStyle='#fff';
 const paths=kind==='foldZone'?G.folds:kind==='foldCrease'?G.folds:G.wrinkles;
 for(const path of paths){
  const broad=kind==='foldZone',width=broad?path.width:kind==='foldCrease'?path.creaseWidth:path.width;
  // Fade both ends of every small path, avoiding obvious painted dashes.
  for(let i=0;i<path.points.length-1;i++){
   const a=path.points[i],b=path.points[i+1],u=(i+.5)/(path.points.length-1),fade=Math.pow(Math.sin(Math.PI*u),.48);
   m.globalAlpha=(broad?1:path.alpha)*fade;m.lineWidth=width*(.68+.32*Math.sin(Math.PI*u));
   m.beginPath();m.moveTo(a.x,a.y);m.lineTo(b.x,b.y);m.stroke();
  }
 }
 const rgba=m.getImageData(0,0,w,h).data,out=new Float32Array(w*h);for(let i=0;i<out.length;i++)out[i]=rgba[i*4+3]/255;
 return out;
}
function v41AgeZoneWeights(w,h,box,G){
 const canvas=newCanvas(w,h),m=canvas.getContext('2d',{willReadFrequently:true}),sx=w/(box.x1-box.x0),sy=h/(box.y1-box.y0);
 m.setTransform(sx,0,0,sy,-box.x0*sx,-box.y0*sy);
 for(const z of G.zones){
  m.save();m.translate(z.center.x,z.center.y);m.rotate(z.angle);m.scale(1,z.ry/z.rx);
  const g=m.createRadialGradient(0,0,0,0,0,z.rx);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.58,'rgba(255,255,255,.72)');g.addColorStop(1,'rgba(255,255,255,0)');m.fillStyle=g;m.beginPath();m.arc(0,0,z.rx,0,Math.PI*2);m.fill();m.restore();
 }
 const rgba=m.getImageData(0,0,w,h).data,out=new Float32Array(w*h);for(let i=0;i<out.length;i++)out[i]=rgba[i*4+3]/255;
 return out;
}
function renderSkinAge(c,W,H,face){
 const cfg=face.settings.age;if(!cfg||cfg.enabled===false)return;
 const smile=clamp(Number(cfg.smileLines)||0,-100,100)/100,wrinkles=clamp(Number(cfg.wrinkles)||0,-100,100)/100;
 if(Math.abs(smile)+Math.abs(wrinkles)<.0001)return;
 const G=v41AgeGuides(face,W,H),box=boundsPx(faceRegionPoints(face,W,H),W,H,G.width*.015);if(!box)return;
 const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<2||bh<2)return;
 // Analyse a bounded crop, then apply its luminance correction in small
 // original-resolution strips. Export memory does not grow as 5 full faces.
 const scale=Math.min(1,820/Math.max(bw,bh)),sw=Math.max(2,Math.round(bw*scale)),sh=Math.max(2,Math.round(bh*scale));
 const sample=newCanvas(sw,sh),sc=sample.getContext('2d',{willReadFrequently:true});sc.drawImage(c.canvas,box.x0,box.y0,bw,bh,0,0,sw,sh);
 const rgba=sc.getImageData(0,0,sw,sh).data,Y=new Float32Array(sw*sh);for(let i=0;i<Y.length;i++)Y[i]=rgba[i*4]*.2126+rgba[i*4+1]*.7152+rgba[i*4+2]*.0722;
 const faceW=G.width*sw/bw,fine=v41AgeBoxBlur(Y,sw,sh,faceW*.0035),broad=v41AgeBoxBlur(Y,sw,sh,faceW*.018),foldBroad=v41AgeBoxBlur(Y,sw,sh,faceW*.042);
 const foldRaw=v41AgePaintPaths(sw,sh,box,G,'foldZone'),foldZone=v41AgeBoxBlur(foldRaw,sw,sh,faceW*.007);
 const foldCrease=v41AgeBoxBlur(v41AgePaintPaths(sw,sh,box,G,'foldCrease'),sw,sh,Math.max(.6,faceW*.0016));
 const wrinkleCrease=v41AgeBoxBlur(v41AgePaintPaths(sw,sh,box,G,'wrinkleCrease'),sw,sh,Math.max(.6,faceW*.0010)),zones=v41AgeZoneWeights(sw,sh,box,G);
 const texture=clamp(Number(cfg.texture??85)/100,0,1),map=newCanvas(sw,sh),mc=map.getContext('2d'),data=mc.createImageData(sw,sh);
 for(let i=0;i<Y.length;i++){
  const darkDetail=clamp(broad[i]-fine[i]-.25,0,17),darkFold=clamp(foldBroad[i]-fine[i]-.35,0,23),zone=.38+.62*zones[i];
  // Wrinkle reductions target darker medium-frequency creases. Fine pores
  // remain in the source; texture controls only their very small correction.
  let delta=0;
  if(wrinkles<0)delta+=-wrinkles*(darkDetail*1.45*zone+clamp(fine[i]-Y[i],-3,5)*(1-texture)*1.5);
  else if(wrinkles>0)delta-=wrinkles*(darkDetail*.66*zone+wrinkleCrease[i]*24.0);
  if(smile<0)delta+=-smile*foldZone[i]*(darkFold*1.38+clamp(broad[i]-Y[i],-2,5)*(1-texture)*.75);
  else if(smile>0)delta-=smile*(foldZone[i]*darkFold*.95+foldCrease[i]*clamp(darkFold/7,0,1)*4.0);
  // Keep the photographed illumination and avoid changing deep shadows or
  // white highlights into a flat retouched patch.
  const exposureGuard=clamp(Math.min((Y[i]-13)/44,(254-Y[i])/36),.12,1),d=clamp(delta*exposureGuard,-25,25),k=i*4;
  data.data[k]=data.data[k+1]=data.data[k+2]=Math.round(128+d*4);data.data[k+3]=255;
 }
 mc.putImageData(data,0,0);
 const stripHeight=Math.max(16,Math.min(96,Math.floor(400000/bw)));
 for(let row=0;row<bh;row+=stripHeight){
  const h=Math.min(stripHeight,bh-row),light=newCanvas(bw,h),lc=light.getContext('2d',{willReadFrequently:true});lc.drawImage(map,0,-row,bw,bh);
  const correction=lc.getImageData(0,0,bw,h).data,mask=newCanvas(bw,h),m=mask.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(m,face,W,H,box.x0,box.y0+row,'face');
  const alpha=m.getImageData(0,0,bw,h).data,original=c.getImageData(box.x0,box.y0+row,bw,h),out=original.data;
  for(let k=0;k<out.length;k+=4){const amount=alpha[k+3]/255;if(amount<.01)continue;const delta=(correction[k]-128)/4*amount;if(Math.abs(delta)<.13)continue;out[k]=clamp(out[k]+delta,0,255);out[k+1]=clamp(out[k+1]+delta,0,255);out[k+2]=clamp(out[k+2]+delta,0,255);}
  c.putImageData(original,box.x0,box.y0+row);
 }
}

// END V4.5 SKIN AGE
// BEGIN V4.5 SKIN FINISH
// Skin Finish separates diffuse skin detail from a small material reflection.
// Its lobe directions come from the facial frame and the photographed light;
// the final contour/occlusion mask, never the rectangular analysis crop, grants
// coverage. No replacement skin texture or fixed white patches are generated.
const SKIN_FINISH_REGIONS=['forehead','leftCheek','rightCheek','nose','chin'];
const SKIN_FINISH_PROFILES={
 glass:{roughness:.18,spec:1.40,hard:.96,soft:.04,silk:0,glow:.48,matte:0,soften:.60,even:.13,depth:.02,lift:0},
 dewy:{roughness:.37,spec:.80,hard:.08,soft:.92,silk:0,glow:1.12,matte:.02,soften:.76,even:.18,depth:.02,lift:0},
 satin:{roughness:.46,spec:.54,hard:.08,soft:.27,silk:.65,glow:.35,matte:.18,soften:.67,even:.19,depth:.05,lift:0},
 cloud:{roughness:.72,spec:.095,hard:0,soft:.95,silk:.05,glow:.62,matte:.72,soften:1.18,even:.30,depth:.01,lift:.80},
 velvet:{roughness:.82,spec:.035,hard:.04,soft:.30,silk:.66,glow:.08,matte:.94,soften:.98,even:.23,depth:.34,lift:-.25},
 porcelain:{roughness:.38,spec:.34,hard:.32,soft:.20,silk:.48,glow:.50,matte:.48,soften:1.25,even:.39,depth:.025,lift:2.10}
};
function lightColorGains(color,amount=0){const a=clamp(Number(amount)||0,0,100)/100;if(a===0)return[1,1,1];const rgb=colorRGB(/^#[0-9a-f]{6}$/i.test(color||'')?color:'#ffffff'),Y=Math.max(24,rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722);return rgb.map(v=>1+(clamp(v/Y,0,2.5)-1)*a);}
function skinFinishParameters(raw){
 const cfg=raw||{},style=SKIN_FINISH_PROFILES[cfg.style]?cfg.style:'satin';
 return {style,profile:SKIN_FINISH_PROFILES[style],colorGains:lightColorGains(cfg.color,cfg.colorAmount),variant:cfg.variant||'none',intensity:clamp(Number(cfg.intensity||0)/100,0,1),shine:clamp(Number(cfg.shine??40)/100,0,1),coat:clamp(Number(cfg.coat??65)/100,0,1),roughness:clamp(Number(cfg.roughness??40)/100,0,1),micro:clamp(Number(cfg.micro??65)/100,0,1),smooth:clamp(Number(cfg.smooth??20)/100,0,1),evenTone:clamp(Number(cfg.evenTone??55)/100,0,1),sculpt:clamp(Number(cfg.sculpt??45)/100,0,1),polish:clamp(Number(cfg.polish||0)/100,0,1),repair:clamp(Number(cfg.repair||0)/100,0,1),preserveMoles:cfg.preserveMoles!==false,preserveFreckles:cfg.preserveFreckles!==false,coverage:clamp(Number(cfg.coverage??65)/100,0,1),texture:clamp(Number(cfg.texture??85)/100,0,1),brightness:clamp(Number(cfg.brightness||0)/100,-1,1),warmth:clamp(Number(cfg.warmth||0)/100,-1,1)};
}
function skinFinishBlur(input,w,h,radius){
 const r=Math.max(1,Math.round(radius)),tmp=new Float32Array(input.length),out=new Float32Array(input.length);
 for(let y=0;y<h;y++){let sum=0,count=0;const row=y*w;for(let x=0;x<w;x++){
  if(x===0){for(let k=0;k<=Math.min(w-1,r);k++){sum+=input[row+k];count++;}}
  else{const a=x-r-1,b=x+r;if(a>=0){sum-=input[row+a];count--;}if(b<w){sum+=input[row+b];count++;}}
  tmp[row+x]=sum/count;
 }}
 return rayBoxColumns(tmp,out,w,h,r);
}
function skinFinishLight(zones,box,w,h,sourceY,sourceWide,skinAlpha){
 const names=SKIN_FINISH_REGIONS,sums=Object.fromEntries(names.map(name=>[name,{w:0,y:0}]));
 let sum=0,weight=0;
 const dx=(box.x1-box.x0)/w,dy=(box.y1-box.y0)/h;
 for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){const i=y*w+x,a=skinAlpha[i*4+3]/255;if(a<.60)continue;
  const px=box.x0+(x+.5)*dx,py=box.y0+(y+.5)*dy,Y=sourceWide[i];sum+=Y*a;weight+=a;
  for(const name of names){const z=skinZoneWeight(zones,name,px,py)*a;sums[name].w+=z;sums[name].y+=Y*z;}
 }
 const mean=weight?sum/weight:128,average=name=>sums[name].w>1?sums[name].y/sums[name].w:mean;
 const left=average('leftCheek'),right=average('rightCheek'),top=average('forehead'),bottom=average('chin');
 let lx=clamp((right-left)/Math.max(26,mean*.22),-.72,.72),ly=clamp((top-bottom)/Math.max(28,mean*.24),-.38,.70);
 // Frontal diffuse portraits still have a plausible broad upper light. This
 // does not manufacture unbounded reflections inside the photographic shadow.
 ly=ly*.74+.16;const lz=1,llen=Math.hypot(lx,ly,lz);lx/=llen;ly/=llen;
 const hz=lz/llen+1,hlen=Math.hypot(lx,ly,hz);return {x:lx/hlen,y:ly/hlen,z:hz/hlen,mean};
}
function skinFinishSurface(zones,x,y,light,out){
 const F=zones.F;let hard=0,soft=0,silk=0,support=0,tint=0;
 for(const name of SKIN_FINISH_REGIONS){
  const z=zones.regions[name],w=skinZoneWeight(zones,name,x,y);if(w<.001)continue;support=Math.max(support,w);
  const dx=x-z.center.x,dy=y-z.center.y,qx=(dx*F.rx+dy*F.ry)/z.rx,qy=(dx*F.ux+dy*F.uy)/z.ry;
  const cheek=name==='leftCheek'||name==='rightCheek';
  const tiltX=name==='leftCheek'?-.12:name==='rightCheek'?.12:0;
  // Lift the cheek reflection towards the cheekbone. A narrower cross-nose
  // normal makes a longitudinal bridge glint rather than a round white spot.
  let nx=qx*(name==='nose'?.98:cheek?.64:.52)+tiltX;
  let ny=(qy-(cheek?.24:name==='forehead'?.10:name==='chin'?-.12:0))*(name==='nose'?.22:.48);
  const xy=nx*nx+ny*ny;if(xy>.88){const k=Math.sqrt(.88/xy);nx*=k;ny*=k;}
  const nz=Math.sqrt(Math.max(.12,1-nx*nx-ny*ny)),dot=clamp(nx*light.x+ny*light.y+nz*light.z,0,1);
  const prominence=name==='nose'?.90:name==='chin'?.52:name==='forehead'?.80:1;
  const envelope=Math.pow(w,.72)*prominence;
  hard=Math.max(hard,envelope*Math.pow(dot,62));
  soft=Math.max(soft,envelope*Math.pow(dot,10));
  silk=Math.max(silk,envelope*Math.pow(dot,29));
  if(w>support*.8)tint=clamp(qx*.55+qy*.25+light.x*.9,-1,1);
 }
 out.hard=hard;out.soft=soft;out.silk=silk;out.support=support;out.tint=tint;return out;
}
// Source-guided 2D clear coat. Normals are estimated from facial geometry,
// not a measured 3D reconstruction. Geometry grants shape; the skin mask
// alone grants coverage. All noise/detail comes from the photograph.
function finishCoatSurface(zones,x,y,light,out,bumpX=0,bumpY=0,grain=0,relief=0){
 const F=zones.F,yaw=zones.finishYaw||0;let support=0,soft=0,silk=0,hard=0,tint=0;
 for(let j=0;j<SKIN_FINISH_REGIONS.length;j++){
  const name=SKIN_FINISH_REGIONS[j],z=zones.regions[name],w=skinZoneWeight(zones,name,x,y);out.weights[j]=0;
  if(w<.001)continue;
  const dx=x-z.center.x,dy=y-z.center.y,qx=(dx*F.rx+dy*F.ry)/z.rx,qy=(dx*F.ux+dy*F.uy)/z.ry;
  const cheek=name==='leftCheek'||name==='rightCheek',sign=name==='leftCheek'?-1:name==='rightCheek'?1:0;
  let nx=qx*(name==='nose'?1.23:cheek?.69:.48)+sign*.085+yaw*.28+bumpX;
  let ny=(qy-(cheek?.26:name==='forehead'?.08:name==='chin'?-.12:0))*(name==='nose'?.23:cheek?.62:.52)+bumpY;
  const r2=nx*nx+ny*ny;if(r2>.91){const scale=Math.sqrt(.91/r2);nx*=scale;ny*=scale;}
  const nz=Math.sqrt(Math.max(.09,1-nx*nx-ny*ny)),dot=clamp(nx*light.x+ny*light.y+nz*light.z,0,1);
  const prominence=name==='nose'?.88:name==='forehead'?.72:name==='chin'?.42:1;
  const envelope=Math.pow(w,.83)*prominence*(cheek?clamp(1+sign*yaw*.38,.7,1.15):1);
  out.nx[j]=nx;out.ny[j]=ny;out.nz[j]=nz;out.weights[j]=envelope;out.dot[j]=dot;
  support=Math.max(support,w);hard=Math.max(hard,envelope*Math.pow(dot,62));soft=Math.max(soft,envelope*Math.pow(dot,10));silk=Math.max(silk,envelope*Math.pow(dot,29));
  if(w>support*.8)tint=clamp(qx*.55+qy*.25+light.x*.9,-1,1);
 }
 out.support=support;out.hard=hard;out.soft=soft;out.silk=silk;out.tint=tint;out.grain=grain;out.relief=relief;return out;
}
function skinFinishDelta(p,Y,mid,wide,sourceMid,sourceWide,surface,light,out,fineY=Y){
 const M=p.profile,rough=clamp(M.roughness*(.55+p.roughness*1.15),.075,.86),alpha=rough*rough,a2=alpha*alpha;
 const localRough=clamp(rough-surface.grain*p.micro*.026,.07,.9),softPower=6+(1-localRough)*10,silkPower=14+(1-localRough)*28;
 let reflection=0,broad=0;
 for(let j=0;j<surface.weights.length;j++){
  const w=surface.weights[j];if(w<.001)continue;
  const nh=surface.dot[j],d=nh*nh*(a2-1)+1,ggx=clamp(a2*a2/Math.max(1e-8,d*d),0,1);
  // A finite softbox has a width and height. It is reflected by the curved
  // skin surface, producing a soft streak rather than a painted white disk.
  const rx=.064+localRough*.27,ry=.036+localRough*.16;
  const dx=(surface.nx[j]-light.x)/rx,dy=(surface.ny[j]-light.y)/ry;
  const box=Math.exp(-Math.pow(Math.abs(dx),2.15)-dy*dy);
  const fresnel=clamp((.035+.965*Math.pow(1-surface.nz[j],5))/.035,1,1.8);
  const response=(M.hard*(box*.78+ggx*.22)+M.soft*Math.pow(nh,softPower)*(.83-.18*localRough)+M.silk*(box*.30+Math.pow(nh,silkPower)*.70));
  reflection=Math.max(reflection,w*response*fresnel);broad=Math.max(broad,w*Math.pow(nh,softPower));
 }
 const sourceGate=clamp(Math.pow((sourceWide+16)/Math.max(42,light.mean+16),1.65),.25,1.38),darkGate=Math.pow(clamp((sourceWide-5)/76,0,1),.65);
 const shine=Math.pow(p.shine,.82),coat=p.coat,grain=clamp(1+surface.grain*p.micro*.55,.55,1.45),relief=clamp(1+surface.relief*.20,.75,1.20);
 let spec=M.spec*shine*coat*(128+30*p.coverage)*reflection*(p.specScale??1)*grain*relief*sourceGate*darkGate;
 let glow=M.glow*shine*coat*broad*13*sourceGate*darkGate,matte=M.matte*(1-p.shine*.23);
 if(p.variant==='pearl'){spec=spec*.76+shine*coat*(surface.silk*22+broad*10)*darkGate;glow+=broad*shine*coat*3;}
 if(p.variant==='sun'){spec+=shine*coat*(surface.silk*12+broad*5)*darkGate;}
 if(p.variant==='softmatte'){spec*=.16;glow*=.35;matte=Math.min(1,matte+.42);}
 // V4.38 'Trong trẻo': clear, luminous skin – a soft lift of the mid-tones (never the shadows, so the face
 // keeps its form), a cleaner neutral-pink cast instead of a dull yellow/grey one, and a fine inner glow.
 let clearLift=0;if(p.variant==='clear'){const mid=Math.exp(-Math.pow((sourceWide-150)/70,2));clearLift=(4.5+3.5*broad)*mid*darkGate*(.55+.45*surface.support);glow+=broad*shine*coat*2.2*darkGate;spec*=.85;}
 const originalPeak=clamp(sourceMid-sourceWide-1.2,0,32),guard=clamp(1-(Math.abs(mid-Y)-10)/22,0,1),smoothing=((mid-fineY)*Math.min(.85,p.smooth*M.soften*1.15+p.polish*.5)+(fineY-Y)*Math.min(.8,(p.smooth*M.soften*.82+p.polish*.75+.35*p.coverage)*(1-p.texture)))*guard;
 // V4.24: only low-amplitude blotchiness is evened. Larger tonal steps are facial form (nose side,
 // cheek hollow, smile fold): flattening them made the face look out of focus, so they are kept
 // and gently reinforced like a retoucher's dodge & burn.
 const tonal=wide-mid,blotch=clamp(tonal,-4.5,4.5),form=tonal-blotch;
 const even=blotch*p.coverage*(.30+M.even)*.62*guard-form*(.24+.16*p.texture),shadow=-clamp((light.mean-sourceWide)/28,0,2.5)*M.depth*p.coverage*4.8;
 const diffuse=M.lift*p.coverage*(.35+.65*surface.support)*darkGate;
 // Polish evens broad skin tone. It must respect the same texture control as
 // smoothing; a fixed high-frequency blend used to erase pores even at 100%.
 const polish=p.polish*clamp(wide-mid,-10,10)*.45;
 let delta=clamp(smoothing+even+polish-originalPeak*matte+spec+glow+shadow+diffuse+p.brightness*18,-31,84);
 let r=delta+p.warmth*9+clearLift*1.0,g=delta+p.warmth*2+clearLift*.94,b=delta-p.warmth*9+clearLift*1.06;
 if(p.variant==='pearl'){const pearl=Math.min(9,(spec+glow)*.22),rose=(surface.tint+1)*.5;r+=pearl*(.20+.14*rose);g-=pearl*.12;b+=pearl*(.64-.12*rose);}
 if(p.variant==='sun'){const sun=Math.min(10,(spec+glow)*.24);r+=sun*.82;g+=sun*.28;b-=sun*.72;}
 const gains=p.colorGains||[1,1,1],tinted=Math.max(0,spec+glow)*p.intensity;out.r=r*p.intensity+tinted*(gains[0]-1);out.g=g*p.intensity+tinted*(gains[1]-1);out.b=b*p.intensity+tinted*(gains[2]-1);return out;
}

// Local skin repair inside Finish Skin. Defects are estimated from the source;
// low-frequency colour comes from neighbouring valid skin in the current
// makeup stack. Keep the photographed fine texture at its original position.
// This is deterministic local image processing, not medical classification.
const finishDenominators=new WeakMap();
function finishSkinMean(planes,mask,w,h,radius,reuse=false){
 // V4.52: the normaliser depends only on the (cached) skin mask and the radius – reuse it between redraws
 let denominator=null,store=reuse?finishDenominators.get(mask):null;const rk=Math.round(radius*1000);
 if(store)denominator=store.get(rk);
 if(!denominator){denominator=skinFinishBlur(mask,w,h,radius);if(reuse){if(!store){store=new Map();finishDenominators.set(mask,store);}store.set(rk,denominator);}}
 return planes.map(plane=>{const weighted=new Float32Array(plane.length);for(let i=0;i<plane.length;i++)weighted[i]=plane[i]*mask[i];const mean=skinFinishBlur(weighted,w,h,radius);for(let i=0;i<plane.length;i++)mean[i]=denominator[i]>.018?mean[i]/denominator[i]:plane[i];return mean;});
}
function finishSkinPlanes(rgba){
 const n=rgba.length/4,R=new Float32Array(n),G=new Float32Array(n),B=new Float32Array(n),Y=new Float32Array(n);
 for(let i=0;i<n;i++){const k=i*4;R[i]=rgba[k];G[i]=rgba[k+1];B[i]=rgba[k+2];Y[i]=R[i]*.2126+G[i]*.7152+B[i]*.0722;}
 return {rgb:[R,G,B],Y};
}
function finishSkinPrepare(wrgb,orgb,skinAlpha,w,h,fw,base,regional,zones,box){
 if(base.repair*base.intensity<=0&&!regional.some(r=>r.p.repair*r.p.intensity>0))return null;
 const n=w*h,source=finishSkinPlanes(orgb),work=finishSkinPlanes(wrgb),valid=new Float32Array(n);
 for(let i=0;i<n;i++)valid[i]=Math.pow(skinAlpha[i*4+3]/255,2);
 const mean=finishSkinMean(source.rgb,valid,w,h,Math.max(2,fw*.020)),meanY=new Float32Array(n),safety=skinFinishBlur(valid,w,h,Math.max(1,fw*.008));
 for(let i=0;i<n;i++)meanY[i]=mean[0][i]*.2126+mean[1][i]*.7152+mean[2][i]*.0722;
 const marks=v42TxCompactMarks(...source.rgb,source.Y,...mean,meanY,w,h,fw),guard=new Float32Array(n),amount=new Float32Array(n),keep=new Float32Array(n),candidate=new Float32Array(n),seed=new Uint8Array(n);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,px=box.x0+(x+.5)*(box.x1-box.x0)/w,py=box.y0+(y+.5)*(box.y1-box.y0)/h;
  let sum=0;const weights=[];for(const r of regional){const q=skinZoneWeight(zones,r.name,px,py);weights.push(q);sum+=q;}
  const cover=Math.min(1,sum),mix=(p,weight)=>{const gain=p.repair*(1-Math.pow(1-p.intensity,1.5))*weight;amount[i]+=gain;keep[i]+=p.texture*weight;if(p.preserveMoles&&marks.moles[i])guard[i]=1;if(p.preserveFreckles&&marks.freckles[i])guard[i]=1;};
  if(1-cover>.0001)mix(base,1-cover);for(let j=0;j<regional.length;j++)if(weights[j]>.0001)mix(regional[j].p,weights[j]/Math.max(sum,1e-9)*cover);
  if(valid[i]<.98||safety[i]<.96||amount[i]<=0)continue;
  const red=(source.rgb[0][i]-mean[0][i])-(source.rgb[1][i]-mean[1][i])*.65-(source.rgb[2][i]-mean[2][i])*.35;
  const dark=meanY[i]-source.Y[i],redScore=clamp((red-2.2)/10,0,1),darkScore=clamp((dark-4.5)/17,0,1);
  const halo=clamp((mean[0][i]-mean[1][i]-(source.rgb[0][i]-source.rgb[1][i])*.2-12)/22,0,1);
  const white=clamp((source.Y[i]-meanY[i]-8)/22,0,1)*halo*.7;
  // The nostril/wing shadows are anatomy, not neutral dark blemishes.
  const nose=skinZoneWeight(zones,'nose',px,py),neutral=nose>.40?darkScore*redScore:darkScore;
  candidate[i]=Math.max(redScore,neutral,white);if(candidate[i]>.18)seed[i]=1;
 }
 // Explicitly preserved identity marks remain protected, including on red skin.
 const preserved=v42TxDilate(guard,w,h,Math.max(1,fw*.0035)),visited=new Uint8Array(n),queue=new Int32Array(n),labels=new Int32Array(n);let componentCount=0;
 for(let start=0;start<n;start++){
  if(!seed[start]||visited[start]||preserved[start]>.1)continue;
  let head=0,tail=1,x0=start%w,x1=x0,y0=Math.floor(start/w),y1=y0;queue[0]=start;visited[start]=1;
  while(head<tail){const i=queue[head++],x=i%w,y=Math.floor(i/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const j=yy*w+xx;if(seed[j]&&!visited[j]&&preserved[j]<=.1){visited[j]=1;queue[tail++]=j;}}
  }
  const spanX=x1-x0+1,spanY=y1-y0+1,aspect=spanX/spanY,density=tail/(spanX*spanY);
  if(spanX>fw*.10||spanY>fw*.10||tail>fw*fw*.005||aspect<.34||aspect>2.95||density<.18)continue;
  const id=++componentCount;for(let j=0;j<tail;j++)labels[queue[j]]=id;
 }
 if(!componentCount)return null;
 const compact=new Float32Array(n);for(let i=0;i<n;i++)if(labels[i])compact[i]=clamp((candidate[i]-.10)/.58,0,1);
 const expansion=Math.max(1,Math.round(fw*.004)),spread=v42TxDilate(compact,w,h,expansion),soft=skinFinishBlur(spread,w,h,Math.max(1,fw*.0025)),clean=new Float32Array(n);
 for(let i=0;i<n;i++)clean[i]=valid[i]*Math.pow(1-spread[i],4)*(1-preserved[i]);
 const cleanSource=finishSkinMean(source.rgb,clean,w,h,Math.max(3,fw*.039)),cleanWork=finishSkinMean(work.rgb,clean,w,h,Math.max(3,fw*.039));
 const fineSource=source.rgb.map(p=>skinFinishBlur(p,w,h,Math.max(1,fw*.0035))),fineWork=work.rgb.map(p=>skinFinishBlur(p,w,h,Math.max(1,fw*.0035)));
 const paint=newCanvas(w,h),ctx=paint.getContext('2d'),pixels=ctx.createImageData(w,h);let changed=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,k=i*4;if(soft[i]<.005||amount[i]<=0||preserved[i]>.01||valid[i]<.98||safety[i]<.94)continue;
  let label=labels[i];if(!label){let nearest=Infinity;const reach=expansion+2;for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;const id=labels[yy*w+xx],d=dx*dx+dy*dy;if(id&&d<nearest){label=id;nearest=d;}}}if(!label)continue;
  const detail=.45+.55*keep[i],alpha=clamp(soft[i]*amount[i],0,1);if(alpha<.005)continue;
  for(let ch=0;ch<3;ch++){
   const target=clamp(cleanWork[ch][i]+(work.rgb[ch][i]-fineWork[ch][i])*detail,1,254),reference=clamp(cleanSource[ch][i]+(source.rgb[ch][i]-fineSource[ch][i])*detail,1,254);
   // Upsample a correction, never a low-resolution replacement skin tile.
   // Native-resolution pores survive the 820px analysis cap on export.
   const correction=clamp(target-wrgb[k+ch],-63,63);
   pixels.data[k+ch]=Math.round(128+correction*2);wrgb[k+ch]+=Math.round(correction*alpha);orgb[k+ch]+=Math.round(clamp(reference-orgb[k+ch],-63,63)*alpha);
  }pixels.data[k+3]=Math.round(alpha*255);changed++;
 }
 if(!changed)return null;ctx.putImageData(pixels,0,0);return {paint,changed,components:componentCount};
}
// Finish may further exclude features, but never expand the shared skin mask.
// Soft margins also protect lash tips and brow hairs just outside the mesh holes.
function paintFinishMaskInto(m,face,W,H,ox,oy){
 paintSkinMaskInto(m,face,W,H,ox,oy,'face');
 m.save();m.translate(-ox,-oy);m.globalCompositeOperation='destination-out';m.lineJoin='round';m.lineCap='round';
 const fw=faceSizePx(face,W,H).w;
 for(const ids of [EYE_LEFT,EYE_RIGHT,LIP_OUT,BROWS.left.top.concat(BROWS.left.bottom),BROWS.right.top.concat(BROWS.right.bottom)]){
  m.beginPath();pathPoly(m,points(face,ids,W,H));
  for(const [width,alpha]of [[.026,.18],[.016,.42],[.007,.80]]){m.lineWidth=Math.max(.5,fw*width);m.strokeStyle=`rgba(255,255,255,${alpha})`;m.stroke();}
 }
 m.restore();
}
function finishSkinPaintRepair(c,W,H,face,box,paint){
 const bw=box.x1-box.x0,bh=box.y1-box.y0,strip=Math.max(16,Math.min(96,Math.floor(400000/bw)));
 for(let row=0;row<bh;row+=strip){
  const h=Math.min(strip,bh-row),tile=newCanvas(bw,h),t=tile.getContext('2d',{willReadFrequently:true});t.drawImage(paint,0,-row,bw,bh);const repair=t.getImageData(0,0,bw,h).data;
  const mask=newCanvas(bw,h),m=mask.getContext('2d',{willReadFrequently:true});paintFinishMaskInto(m,face,W,H,box.x0,box.y0+row);const alpha=m.getImageData(0,0,bw,h).data;
  const image=c.getImageData(box.x0,box.y0+row,bw,h),out=image.data;
  for(let k=0;k<out.length;k+=4){const a=repair[k+3]/255*alpha[k+3]/255;if(a<.003)continue;for(let ch=0;ch<3;ch++)out[k+ch]=clamp(out[k+ch]+(repair[k+ch]-128)/2*a,0,255);}c.putImageData(image,box.x0,box.y0+row);
 }
}

const finishSourceStore=new WeakMap();let finishImageIds=new WeakMap(),finishImageNext=1;
function finishFaceSignature(face){const lm=face.landmarks||[];let h=0;for(let i=0;i<lm.length;i++){const p=lm[i];h=(h*31+Math.round(p.x*1e5)*7+Math.round(p.y*1e5))%2147483647;}return h+'|'+lm.length+'|'+JSON.stringify([face.geometry||null,face.regionEdits||null,face.skinEdits||null]).length+'|'+JSON.stringify(face.geometry||null);}
function finishSourceCache(face,W,H,box,sw,sh,working){
 const img=state.img;let imgId=img?finishImageIds.get(img):0;if(img&&!imgId){imgId=finishImageNext++;finishImageIds.set(img,imgId);}
 let segId=0;if(state.skinSeg){segId=finishImageIds.get(state.skinSeg);if(!segId){segId=finishImageNext++;finishImageIds.set(state.skinSeg,segId);}}
 const key=[imgId,segId,W,H,box.x0,box.y0,box.x1,box.y1,sw,sh,finishFaceSignature(face)].join(':');
 let hit=finishSourceStore.get(face);if(hit&&hit.key===key)return hit;
 const original=newCanvas(sw,sh),oc=original.getContext('2d',{willReadFrequently:true}),bw=box.x1-box.x0,bh=box.y1-box.y0,n=sw*sh;
 if(img)oc.drawImage(img,box.x0/W*state.width,box.y0/H*state.height,bw/W*state.width,bh/H*state.height,0,0,sw,sh);else oc.drawImage(working,0,0);
 const orgb=oc.getImageData(0,0,sw,sh).data,sampleMask=newCanvas(sw,sh),sm=sampleMask.getContext('2d',{willReadFrequently:true});sm.scale(sw/bw,sh/bh);paintFinishMaskInto(sm,face,W,H,box.x0,box.y0);
 const skinAlpha=sm.getImageData(0,0,sw,sh).data,sourceY=new Float32Array(n),valid=new Float32Array(n);
 for(let i=0;i<n;i++){const k=i*4;sourceY[i]=orgb[k]*.2126+orgb[k+1]*.7152+orgb[k+2]*.0722;valid[i]=skinAlpha[k+3]/255;}
 const memo=new Map();hit={key,orgb,skinAlpha,sourceY,valid,get:(name,make)=>{if(!memo.has(name))memo.set(name,make());return memo.get(name);}};
 finishSourceStore.set(face,hit);return hit;
}
function renderSkinFinish(c,W,H,face){
 const cfg=face.settings.finish;if(!cfg||cfg.enabled===false)return;
 const base=skinFinishParameters(cfg),regional=[];
 for(const name of SKIN_FINISH_REGIONS){const region=cfg.regions?.[name];if(region?.enabled!==false&&Number(region?.intensity)>0)regional.push({name,p:skinFinishParameters(region)});}
 if(base.intensity===0&&regional.length===0)return;
 const zones=skinZones(face,W,H),leftEye=eyeGeometry(face,'left',W,H),rightEye=eyeGeometry(face,'right',W,H);zones.finishYaw=leftEye&&rightEye?clamp((leftEye.width-rightEye.width)/Math.max(1,leftEye.width+rightEye.width)*1.9,-.45,.45):0;const box=boundsPx(faceRegionPoints(face,W,H),W,H,zones.width*.018);if(!box)return;
 // V4.27: a hard glint needs a face large enough to show its curvature. Measured in preview pixels so
 // the exported PNG matches the preview; small group / far faces keep a soft sheen only.
 const specScale=clamp((zones.width*(state.previewW||W)/W-50)/230,.25,1);base.specScale=specScale;for(const r of regional)r.p.specScale=specScale;
 const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<2||bh<2)return;
 const scale=Math.min(1,820/Math.max(bw,bh)),sw=Math.max(2,Math.round(bw*scale)),sh=Math.max(2,Math.round(bh*scale)),n=sw*sh;
 const working=newCanvas(sw,sh),wc=working.getContext('2d',{willReadFrequently:true});wc.drawImage(c.canvas,box.x0,box.y0,bw,bh,0,0,sw,sh);
 // V4.52 speed: everything measured on the ORIGINAL photo (skin mask, source light and its blurs) is the same
 // on every redraw while the photo, face and size stay – it is cached per face instead of recomputed, which
 // made Finish Skin the slowest layer (and group photos lag).
 const SRC=finishSourceCache(face,W,H,box,sw,sh,working);
 const wrgb=wc.getImageData(0,0,sw,sh).data,orgb=SRC.orgb.slice(),Y=new Float32Array(n),fw=zones.width*sw/bw;let sourceY=SRC.sourceY;
 const skinAlpha=SRC.skinAlpha;
 const repaired=finishSkinPrepare(wrgb,orgb,skinAlpha,sw,sh,fw,base,regional,zones,box);if(repaired)finishSkinPaintRepair(c,W,H,face,box,repaired.paint);
 // skin repair edits the source copy: then its light and blurs are measured again on the repaired skin
 const SG=repaired?(name,make)=>make():SRC.get;if(repaired){sourceY=new Float32Array(n);for(let i=0;i<n;i++){const k=i*4;sourceY[i]=orgb[k]*.2126+orgb[k+1]*.7152+orgb[k+2]*.0722;}}
 for(let i=0;i<n;i++){const k=i*4;Y[i]=wrgb[k]*.2126+wrgb[k+1]*.7152+wrgb[k+2]*.0722;}
 const valid=SRC.valid;
 // Do not average black lashes, lip pigment or hair into neighbouring skin.
 const [fineY]=finishSkinMean([Y],valid,sw,sh,Math.max(1,fw*.0035),true),[mid]=finishSkinMean([Y],valid,sw,sh,fw*.012,true),[wide]=finishSkinMean([Y],valid,sw,sh,fw*.054,true),sourceMid=SG('mid',()=>finishSkinMean([sourceY],valid,sw,sh,fw*.016)[0]),sourceWide=SG('wide',()=>finishSkinMean([sourceY],valid,sw,sh,fw*.065)[0]);
 const chromaR=new Float32Array(n),chromaG=new Float32Array(n),chromaB=new Float32Array(n);for(let i=0;i<n;i++){const k=i*4;chromaR[i]=wrgb[k]-Y[i];chromaG[i]=wrgb[k+1]-Y[i];chromaB[i]=wrgb[k+2]-Y[i];}
 const [polishR,polishG,polishB]=finishSkinMean([chromaR,chromaG,chromaB],valid,sw,sh,fw*.027,true);
 // V4.32 "Đều màu da": the photographed skin's own colour patches (redness around the nose and cheeks,
 // brownish marks, sallow or dull areas) are measured on the ORIGINAL photo at a medium scale and pulled
 // toward the colour of the surrounding skin. It is a low-frequency colour correction only: pores and
 // fine lines (high frequency), facial form (luminance) and any blush / contour already applied stay.
 const anyTone=base.evenTone*base.intensity>0||regional.some(r=>r.p.evenTone*r.p.intensity>0);let toneMid=null,toneWide=null;
 if(anyTone){const sR=new Float32Array(n),sG=new Float32Array(n),sB=new Float32Array(n);for(let i=0;i<n;i++){const k=i*4;sR[i]=orgb[k]-sourceY[i];sG[i]=orgb[k+1]-sourceY[i];sB[i]=orgb[k+2]-sourceY[i];}
  toneMid=SG('toneMid',()=>finishSkinMean([sR,sG,sB],valid,sw,sh,Math.max(1,fw*.017)));toneWide=SG('toneWide',()=>finishSkinMean([sR,sG,sB],valid,sw,sh,fw*.095));}
 const anySculpt=base.sculpt*base.intensity>0||regional.some(r=>r.p.sculpt*r.p.intensity>0);let sculptA=null,sculptB=null;
 if(anySculpt){sculptA=SG('sculptA',()=>finishSkinMean([sourceY],valid,sw,sh,Math.max(1,fw*.035))[0]);sculptB=SG('sculptB',()=>finishSkinMean([sourceY],valid,sw,sh,fw*.16)[0]);}
 const light=skinFinishLight(zones,box,sw,sh,sourceY,sourceWide,skinAlpha),map=newCanvas(sw,sh),mc=map.getContext('2d'),data=mc.createImageData(sw,sh),dx=bw/sw,dy=bh/sh;
 const surface={hard:0,soft:0,silk:0,support:0,tint:0,nx:new Float64Array(5),ny:new Float64Array(5),nz:new Float64Array(5),weights:new Float64Array(5),dot:new Float64Array(5),grain:0,relief:0},baseDelta={r:0,g:0,b:0},regionDelta={r:0,g:0,b:0},weights=new Float64Array(regional.length);
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const i=y*sw+x,k=i*4,px=box.x0+(x+.5)*dx,py=box.y0+(y+.5)*dy;
  if(skinAlpha[k+3]===0){data.data[k]=data.data[k+1]=data.data[k+2]=128;data.data[k+3]=255;continue;}
  const gx=(sourceMid[y*sw+Math.min(sw-1,x+1)]-sourceMid[y*sw+Math.max(0,x-1)])*fw/255*.030,gy=(sourceMid[Math.min(sh-1,y+1)*sw+x]-sourceMid[Math.max(0,y-1)*sw+x])*fw/255*.030;
  const bumpX=clamp(gx*zones.F.rx+gy*zones.F.ry,-.035,.035),bumpY=clamp(gx*zones.F.ux+gy*zones.F.uy,-.035,.035);
  finishCoatSurface(zones,px,py,light,surface,bumpX,bumpY,clamp((sourceY[i]-sourceMid[i])/12,-1,1),clamp((sourceMid[i]-sourceWide[i])/30,-1,1));
  let sum=0;for(let j=0;j<regional.length;j++){weights[j]=skinZoneWeight(zones,regional[j].name,px,py);sum+=weights[j];}
  const cover=Math.min(1,sum),d=baseDelta;if(base.intensity>0)skinFinishDelta(base,Y[i],mid[i],wide[i],sourceMid[i],sourceWide[i],surface,light,baseDelta,fineY[i]);else d.r=d.g=d.b=0;
  let r=d.r*(1-cover),g=d.g*(1-cover),b=d.b*(1-cover);
  for(let j=0;j<regional.length;j++){if(weights[j]<.0001)continue;const weight=weights[j]/Math.max(sum,1e-9)*cover,q=skinFinishDelta(regional[j].p,Y[i],mid[i],wide[i],sourceMid[i],sourceWide[i],surface,light,regionDelta,fineY[i]);r+=q.r*weight;g+=q.g*weight;b+=q.b*weight;}
  if(anyTone){let tone=base.evenTone*base.intensity*(1-cover);for(let j=0;j<regional.length;j++)tone+=regional[j].p.evenTone*regional[j].p.intensity*weights[j]/Math.max(sum,1e-9)*cover;
   if(tone>.003){const gate=Math.pow(clamp((sourceWide[i]-5)/70,0,1),.5),g1=tone*.92*gate;
    // colour: remove the local cast; brightness: only fill small dull / dark patches, never the facial form
    // V4.36: colour only. Lifting the brightness of mid-size dark areas filled the under-eye, smile-line and
    // cheek-hollow shadows – that is exactly what made a finished face look puffy and flat.
    r+=(toneWide[0][i]-toneMid[0][i])*g1;g+=(toneWide[1][i]-toneMid[1][i])*g1;b+=(toneWide[2][i]-toneMid[2][i])*g1;}}
  // V4.36 "Giữ khối · tạo khối": dodge & burn taken from the photo's own light at the scale of cheekbones,
  // hollows, jaw and nose (a band-pass of the original luminance), so the finished skin is clean but keeps
  // – and gently deepens – the structure a makeup artist sculpts.
  if(anySculpt){let k=base.sculpt*base.intensity*(1-cover);for(let j=0;j<regional.length;j++)k+=regional[j].p.sculpt*regional[j].p.intensity*weights[j]/Math.max(sum,1e-9)*cover;
   if(k>.003){const band=clamp(sculptA[i]-sculptB[i],-26,26),dd=band*k*.42*Math.pow(clamp((sourceWide[i]-5)/70,0,1),.5);r+=dd;g+=dd;b+=dd*.96;}}
  let polish=base.polish*base.intensity*(1-base.texture)*(1-cover);for(let j=0;j<regional.length;j++)polish+=regional[j].p.polish*regional[j].p.intensity*(1-regional[j].p.texture)*weights[j]/Math.max(sum,1e-9)*cover;
  const polishGain=polish*.40*Math.pow(clamp((sourceWide[i]-5)/70,0,1),.5);r+=(polishR[i]-chromaR[i])*polishGain;g+=(polishG[i]-chromaG[i])*polishGain;b+=(polishB[i]-chromaB[i])*polishGain;
  data.data[k]=Math.round(128+clamp(r,-84.5,84.5)*1.5);data.data[k+1]=Math.round(128+clamp(g,-84.5,84.5)*1.5);data.data[k+2]=Math.round(128+clamp(b,-84.5,84.5)*1.5);data.data[k+3]=255;
 }
 mc.putImageData(data,0,0);
 const stripHeight=Math.max(16,Math.min(96,Math.floor(400000/bw)));
 for(let row=0;row<bh;row+=stripHeight){
  const h=Math.min(stripHeight,bh-row),patch=newCanvas(bw,h),pc=patch.getContext('2d',{willReadFrequently:true});pc.drawImage(map,0,-row,bw,bh);const correction=pc.getImageData(0,0,bw,h).data;
  const mask=newCanvas(bw,h),m=mask.getContext('2d',{willReadFrequently:true});paintFinishMaskInto(m,face,W,H,box.x0,box.y0+row);const alpha=m.getImageData(0,0,bw,h).data;
  const raw=c.getImageData(box.x0,box.y0+row,bw,h),out=raw.data;
  for(let k=0;k<out.length;k+=4){
   const a=alpha[k+3]/255;if(a<.01)continue;
   const dr=(correction[k]-128)/1.5*a,dg=(correction[k+1]-128)/1.5*a,db=(correction[k+2]-128)/1.5*a;
   // One common shoulder for all channels preserves chroma and the reflected
   // tint. Both shoulders protect photographed highlight and shadow detail;
   // neither can introduce a new clipped channel.
   // Untouched source pixels and the final AI mask stay authoritative.
   let shoulder=1;const delta=[dr,dg,db];
   for(let ch=0;ch<3;ch++){
    if(delta[ch]>0){const room=Math.max(0,254-out[k+ch]);shoulder=Math.min(shoulder,room/(room+delta[ch]));}
    else if(delta[ch]<0){const room=Math.max(0,out[k+ch]-1);shoulder=Math.min(shoulder,room/(room-delta[ch]));}
   }
   for(let ch=0;ch<3;ch++)out[k+ch]=clamp(out[k+ch]+delta[ch]*shoulder,0,255);
  }
  c.putImageData(raw,box.x0,box.y0+row);
 }
 try{finishStyleSignature(c,W,H,face,box,zones,base,regional);}catch(e){console.warn('finish style',e);}
 finishClarity(c,W,H,face,box,zones.width,Math.max(base.intensity,...regional.map(r=>r.p.intensity*.8),0));
}
// V5.82 FINISH STYLE SIGNATURE. The six skin finishes read clearly different, measured on this face's own light:
// Glass – a crisp wet sheen on the nose bridge, cheekbones and forehead; Dewy – a soft, wide glow; Satin – a light
// silky sheen; Porcelain – even, bright and smooth; Cloud – a soft-focus matte; Velvet – a full matte with richer colour.
// Pores stay (only shine spots and a small part of the fine contrast move), moles and features are outside the mask.
const FINISH_SIGNATURE={glass:{sheen:1,sharp:.75,matte:0,soft:0,lift:.15,even:.12,sat:-.04,cool:0},dewy:{sheen:.78,sharp:.25,matte:0,soft:.12,lift:.30,even:.18,sat:.02,cool:0},satin:{sheen:.45,sharp:.30,matte:.18,soft:.10,lift:.22,even:.22,sat:0,cool:0},porcelain:{sheen:.22,sharp:.20,matte:.30,soft:.28,lift:.55,even:.45,sat:-.10,cool:.35},cloud:{sheen:.04,sharp:0,matte:.60,soft:.42,lift:.32,even:.32,sat:-.04,cool:0},velvet:{sheen:0,sharp:0,matte:.95,soft:.10,lift:-.06,even:.28,sat:.10,cool:0}};
function finishStyleSignature(c,W,H,face,box,zones,base,regional){
 const any=(base.intensity>0&&FINISH_SIGNATURE[base.style])||regional.some(r=>r.p.intensity>0);if(!any)return;
 const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<8||bh<8)return;const N=bw*bh;
 const mk=newCanvas(bw,bh),mx=mk.getContext('2d',{willReadFrequently:true});paintFinishMaskInto(mx,face,W,H,box.x0,box.y0);const A=mx.getImageData(0,0,bw,bh).data;
 const raw=c.getImageData(box.x0,box.y0,bw,bh),d=raw.data;
 // light measured at a reduced size (fast while dragging), read back per pixel
 const sc=Math.min(1,560/Math.max(bw,bh)),sw=Math.max(4,Math.round(bw*sc)),sh=Math.max(4,Math.round(bh*sc)),n=sw*sh,fw=zones.width*sc;
 const tc=newCanvas(sw,sh),tx=tc.getContext('2d',{willReadFrequently:true});tx.drawImage(c.canvas,box.x0,box.y0,bw,bh,0,0,sw,sh);const td=tx.getImageData(0,0,sw,sh).data;
 const mc=newCanvas(sw,sh),mcx=mc.getContext('2d',{willReadFrequently:true});mcx.drawImage(mk,0,0,sw,sh);const md=mcx.getImageData(0,0,sw,sh).data;
 const M=new Float32Array(n),YM=new Float32Array(n);for(let i=0;i<n;i++){const m=md[i*4+3]/255>.5?1:0;M[i]=m;YM[i]=(td[i*4]*.2126+td[i*4+1]*.7152+td[i*4+2]*.0722)*m;}
 const nb=r=>{const b=v41AgeBoxBlur(YM,sw,sh,r),w=v41AgeBoxBlur(M,sw,sh,r),o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=w[i]>.05?b[i]/w[i]:0;return o;};
 const L1=nb(Math.max(1,fw*.012)),L2=nb(Math.max(2,fw*.10));let s1=0,s2=0,cnt=0;for(let i=0;i<n;i++)if(M[i]){s1+=L2[i];s2+=L2[i]*L2[i];cnt++;}if(cnt<20)return;
 const mean=s1/cnt,sd=Math.sqrt(Math.max(1,s2/cnt-mean*mean)),spread=sd*1.6+4;
 const at=(arr,x,y)=>{const fx=clamp(x*sc,0,sw-1),fy=clamp(y*sc,0,sh-1),x0=fx|0,y0=fy|0,x1=Math.min(sw-1,x0+1),y1=Math.min(sh-1,y0+1),ax=fx-x0,ay=fy-y0;return (arr[y0*sw+x0]*(1-ax)+arr[y0*sw+x1]*ax)*(1-ay)+(arr[y1*sw+x0]*(1-ax)+arr[y1*sw+x1]*ax)*ay;};
 const zw=regional.length?(px,py)=>regional.map(r=>skinZoneWeight(zones,r.name,px,py)):null,specScale=base.specScale??1,cg0=base.colorGains||[1,1,1],tintOn=cg0.some(v=>Math.abs(v-1)>.01),cg=cg0.map(v=>1+(v-1)*1.6);
 for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const i=y*bw+x,q=i*4,a=A[q+3]/255;if(a<.02)continue;
  // blend of the face style and any region styles at this point
  let P=null,k=0;const sig=(st,int)=>FINISH_SIGNATURE[st]?[FINISH_SIGNATURE[st],int]:null;
  if(regional.length){const ws=zw(box.x0+x,box.y0+y);let sum=0;for(const w of ws)sum+=w;const cover=Math.min(1,sum);const parts=[];if(base.intensity>0&&cover<1){const b0=sig(base.style,base.intensity);if(b0)parts.push([b0[0],b0[1],1-cover,base.shine]);}
   regional.forEach((r,j)=>{if(ws[j]>1e-4){const s0=sig(r.p.style,r.p.intensity);if(s0)parts.push([s0[0],s0[1],ws[j]/Math.max(sum,1e-9)*cover,r.p.shine]);}});if(!parts.length)continue;
   P={sheen:0,sharp:0,matte:0,soft:0,lift:0,even:0,sat:0,cool:0,shine:0};for(const [g,int,w,sh0] of parts){for(const key of Object.keys(g))P[key]+=g[key]*w;P.shine+=sh0*w;k+=int*w;}}
  else{const b0=sig(base.style,base.intensity);if(!b0)continue;P={...b0[0],shine:base.shine};k=b0[1];}
  k*=a;if(k<.01)continue;
  const r0=d[q],g0=d[q+1],b0=d[q+2],Y=r0*.2126+g0*.7152+b0*.0722,l1=at(L1,x,y),l2=at(L2,x,y),hi=clamp((l2-mean)/spread,-1,1),ridge=clamp((l1-l2)/(sd*.9+3),0,1);
  let dY=0;
  // matte: shine spots (lighter than the skin around them) and broad hot areas come down
  if(P.matte>0){if(Y>l1)dY-=(Y-l1)*P.matte*k*.75;if(hi>0)dY-=hi*P.matte*k*Y*.05;}
  // soft focus / even: a part of the fine and mid contrast moves toward the local tone
  if(P.soft>0)dY+=(l1-Y)*P.soft*k*.40;
  if(P.even>0)dY+=(l2-l1)*P.even*k*.30;
  // lift
  dY+=Y*P.lift*k*.07;
  let r=r0+dY,g=g0+dY,b=b0+dY;
  // sheen: a light, slightly white reflection where the face catches the light (ridges for glass, wide for dewy)
  if(P.sheen>0){const w=(Math.pow(Math.max(0,hi),1.5+P.sharp)*(1-P.sharp)+Math.pow(ridge,1.7)*P.sharp*1.3)*P.sheen*(.45+P.shine)*k*specScale*.32;if(w>0){/* the reflection is the skin's own colour, lighter – not a white paint */r+=(Math.min(255,(r*1.16+26)*cg[0])-r)*w;g+=(Math.min(255,(g*1.16+26)*cg[1])-g)*w;b+=(Math.min(255,(b*1.16+28)*cg[2])-b)*w;}}
  /* "Màu ánh sáng": the skin's light takes the chosen colour (pearl pink, champagne, lilac…) */if(tintOn){const t=k*.10;r*=1+(cg[0]-1)*t;g*=1+(cg[1]-1)*t;b*=1+(cg[2]-1)*t;}
  // colour: richer (velvet) or cleaner, slightly cool (porcelain)
  if(P.sat||P.cool){const Yn=r*.2126+g*.7152+b*.0722,f=1+P.sat*k;r=Yn+(r-Yn)*f;g=Yn+(g-Yn)*f;b=Yn+(b-Yn)*f;if(P.cool){r-=P.cool*k*2.5;b+=P.cool*k*3;}}
  d[q]=clamp(r,0,255);d[q+1]=clamp(g,0,255);d[q+2]=clamp(b,0,255);}
 c.putImageData(raw,box.x0,box.y0);
}
// V4.24: final "nét" pass of Finish Skin. A finished face is smooth *and* crisp: skin keeps a fine
// micro-contrast, while eyes, brows, lashes and the lip line get a clearer edge. It is an unsharp
// mask limited to the face region, with halo and clipping guards; nothing outside the face changes.
function finishClarity(c,W,H,face,box,fw,amount){
 if(!(amount>0))return;
 const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<8||bh<8||bw*bh>24_000_000)return;
 const radius=clamp(fw*.0055,.7,6),fine=cosmeticBlurTile(c.canvas,box.x0,box.y0,bw,bh,radius),broad=cosmeticBlurTile(c.canvas,box.x0,box.y0,bw,bh,clamp(fw*.030,2,30));
 const region=newCanvas(bw,bh),rc=region.getContext('2d',{willReadFrequently:true});rc.translate(-box.x0,-box.y0);pathFaceMask(rc,face,W,H);rc.fillStyle='#fff';rc.fill();rc.setTransform(1,0,0,1,0,0);
 if(state.skinSeg?.protection){rc.globalCompositeOperation='destination-out';rc.drawImage(state.skinSeg.protection,-box.x0,-box.y0,W,H);rc.globalCompositeOperation='source-over';}
 const inside=cosmeticBlurTile(region,0,0,bw,bh,Math.max(1,fw*.012),true);
 // V4.36: strong definition only ON the features (eyes, brows, lips and a thin margin around them);
 // everywhere else – including skin outside the strict finish mask – gets only a light touch, so the
 // skin stays clean instead of turning grainy.
 const feat=newCanvas(bw,bh),fc=feat.getContext('2d',{willReadFrequently:true});fc.translate(-box.x0,-box.y0);fc.fillStyle='#fff';fc.strokeStyle='#fff';fc.lineJoin='round';fc.lineWidth=Math.max(1,fw*.022);
 for(const ids of [EYE_LEFT,EYE_RIGHT,LIP_OUT,[...BROWS.left.top,...BROWS.left.bottom],[...BROWS.right.top,...BROWS.right.bottom]]){fc.beginPath();pathPoly(fc,points(face,ids,W,H));fc.fill();fc.stroke();}
 fc.setTransform(1,0,0,1,0,0);const featA=cosmeticBlurTile(feat,0,0,bw,bh,Math.max(.8,fw*.008),true);
 const raw=c.getImageData(box.x0,box.y0,bw,bh),d=raw.data,k1=amount*.04,k2=amount*1.15,k3=amount*.22;
 for(let k=0;k<d.length;k+=4){
  const a=inside[k+3]/255;if(a<.02)continue;
  const Y=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722,F=fine[k]*.2126+fine[k+1]*.7152+fine[k+2]*.0722,B=broad[k]*.2126+broad[k+1]*.7152+broad[k+2]*.0722;
  // skin: light micro-contrast; features (outside the skin mask): stronger edge definition.
  const fe=featA[k+3]/255,gain=k1+(k2-k1)*fe,detail=clamp(Y-F,-16,16),local=clamp(F-B,-22,22);
  let delta=(detail*gain+local*k3*(.35+.65*fe))*a;
  // never push a highlight or a shadow into clipping
  delta=delta>0?delta*clamp((250-Y)/40,0,1):delta*clamp((Y-6)/30,0,1);
  if(Math.abs(delta)<.2)continue;
  d[k]=clamp(d[k]+delta,0,255);d[k+1]=clamp(d[k+1]+delta,0,255);d[k+2]=clamp(d[k+2]+delta,0,255);
 }
 c.putImageData(raw,box.x0,box.y0);
}

// END V4.5 SKIN FINISH
// BEGIN V4.5 LOCAL SKIN TOOLS
// Local skin illumination follows the photographed lighting and anatomical
// selection. Brush marks use the owner's face frame, so copied settings move
// with each person and are independent of preview/export resolution.
function v42LightBounds(face,W,H,cfg){
 const F=faceFrame(face,W,H),fw=faceSizePx(face,W,H).w,pts=faceRegionPoints(face,W,H).slice();
 for(const edit of cfg.edits||[]){
  if(edit.mode==='erase'||!Number.isFinite(Number(edit.s)+Number(edit.t)+Number(edit.size??8)))continue;
  const p=fromF(F,(Number(edit.s)||0)*F.em,(Number(edit.t)||0)*F.em),r=fw*clamp(Number(edit.size??8),.25,60)/100;
  pts.push({x:p.x-r,y:p.y-r},{x:p.x+r,y:p.y+r});
 }
 return boundsPx(pts,W,H,fw*.025+2);
}
function v42LightSampleMask(face,W,H,box,sw,sh,scope){
 const canvas=newCanvas(sw,sh),m=canvas.getContext('2d',{willReadFrequently:true});
 m.scale(sw/(box.x1-box.x0),sh/(box.y1-box.y0));paintSkinMaskInto(m,face,W,H,box.x0,box.y0,scope);
 return m.getImageData(0,0,sw,sh).data;
}
function v42LightSelection(face,W,H,box,sw,sh,cfg,zones){
 const canvas=newCanvas(sw,sh),m=canvas.getContext('2d',{willReadFrequently:true}),d=m.createImageData(sw,sh),bw=box.x1-box.x0,bh=box.y1-box.y0;
 if(cfg.region!=='painted')for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const px=box.x0+(x+.5)*bw/sw,py=box.y0+(y+.5)*bh/sh,region=cfg.region||'cheeks';
  const weight=region==='cheeks'?Math.max(skinZoneWeight(zones,'leftCheek',px,py),skinZoneWeight(zones,'rightCheek',px,py)):skinZoneWeight(zones,region,px,py),k=(y*sw+x)*4;
  d.data[k]=d.data[k+1]=d.data[k+2]=255;d.data[k+3]=Math.round(clamp(weight,0,1)*255);
 }
 m.putImageData(d,0,0);m.setTransform(sw/bw,0,0,sh/bh,-box.x0*sw/bw,-box.y0*sh/bh);
 paintSkinLocalEdits(m,face,W,H,cfg.edits||[]);
 const pixels=m.getImageData(0,0,sw,sh).data,out=new Float32Array(sw*sh);for(let i=0;i<out.length;i++)out[i]=pixels[i*4+3]/255;
 return out;
}
// Free-placement cosmetic marks: positions and radii follow the selected face frame.
function beautyMarksValidate(value){
 if(!Array.isArray(value)||value.length>8000)throw Error('Tối đa 8000 nét trong một lớp.');
 return value.map(p=>{if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['s','t','size','color','opacity','softness','kind','g'].includes(k)))throw Error('Dữ liệu nốt không hợp lệ.');
  for(const [key,min,max]of [['s',-20,20],['t',-20,20],['size',.1,8],['opacity',0,1],['softness',0,1]])if(typeof p[key]!=='number'||!Number.isFinite(p[key])||p[key]<min||p[key]>max)throw Error('Thông số nốt không hợp lệ.');
  if(!/^#[0-9a-f]{6}$/i.test(p.color)||!['mole','freckles',...Object.keys(PAINT_KINDS)].includes(p.kind))throw Error('Màu hoặc kiểu nốt không hợp lệ.');if(p.g!==undefined&&!(Number.isInteger(p.g)&&p.g>=0&&p.g<=1e7))throw Error('Nhóm nét không hợp lệ.');return{s:p.s,t:p.t,size:p.size,color:p.color,opacity:p.opacity,softness:p.softness,kind:p.kind,...(p.g?{g:p.g}:{})};
 });
}
function addBeautyMarkDab(face,x,y){
 if(!Number.isFinite(x+y)||x<0||x>1||y<0||y>1)return false;
 const cfg=ensureSettings(face).beautymarks,F=faceFrame(face,guide.width,guide.height),fw=faceSizePx(face,guide.width,guide.height).w,at=skinLocalCoordinates(face,guide.width,guide.height,x*guide.width,y*guide.height);
 if(Math.abs(at.s)>20||Math.abs(at.t)>20)return false;
 if(state.beautyMarkMode==='erase'){const r=fw*Math.max(cfg.size*2,cfg.spread)/100,old=cfg.marks.length;cfg.marks=cfg.marks.filter(p=>Math.hypot((p.s-at.s)*F.em,(p.t-at.t)*F.em)>r);return old!==cfg.marks.length;}
 const was=layerEnabled(face.settings,'beautymarks');cfg.enabled=true;if(!(cfg.intensity>0))cfg.intensity=100;
 if(PAINT_KINDS[cfg.style]){if(cfg.marks.length<8000)cfg.marks.push({s:clamp(at.s,-20,20),t:clamp(at.t,-20,20),size:cfg.size,color:cfg.color,opacity:cfg.opacity/100,softness:cfg.softness/100,kind:cfg.style,...(dragging?.stroke?{g:dragging.stroke}:{})});recordLayerActivation(face,'beautymarks',was);face.look=null;return true;}
 const count=cfg.style==='mole'?1:Math.round(cfg.density),seed=cfg.marks.length*31+17;
 for(let i=0;i<count&&cfg.marks.length<8000;i++){
  const rnd=j=>{const n=Math.sin((seed+i*11+j*37)*12.9898)*43758.5453;return n-Math.floor(n);},theta=rnd(1)*Math.PI*2,rad=cfg.style==='mole'?0:Math.sqrt(rnd(2))*fw*cfg.spread/100;
  cfg.marks.push({s:clamp(at.s+Math.sin(theta)*rad/F.em,-20,20),t:clamp(at.t+Math.cos(theta)*rad/F.em,-20,20),size:cfg.size*(cfg.style==='mole'?1:.55+.45*rnd(3)),color:cfg.color,opacity:cfg.opacity/100*(cfg.style==='mole'?1:.60+.40*rnd(4)),softness:cfg.softness/100,kind:cfg.style});
 }
 recordLayerActivation(face,'beautymarks',was);face.look=null;return true;
}
function renderBeautyMarks(c,W,H,face){
 const cfg=face.settings.beautymarks;if(!cfg||cfg.enabled===false||!(cfg.intensity>0)||!cfg.marks?.length)return;
 const F=faceFrame(face,W,H),fw=faceSizePx(face,W,H).w;c.save();
 // V4.25 free brushes: dabs of one kind and colour form one pigment mask that is blended with the
 // same physical models as the tools (lipstick film, blush stain, ink, light), not flat paint.
 const groups=new Map();for(const dot of cfg.marks)if(PAINT_KINDS[dot.kind]){const key=dot.kind+'|'+dot.color;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(dot);}
 c.restore();
 for(const [key,dabs]of groups){
  const kind=key.split('|')[0],color=key.split('|')[1],ps=dabs.map(d=>({p:fromF(F,d.s*F.em,d.t*F.em),r:Math.max(.6,fw*d.size/100),d})),bb=boundsPx(ps.flatMap(q=>[{x:q.p.x-q.r,y:q.p.y-q.r},{x:q.p.x+q.r,y:q.p.y+q.r}]),W,H,2);if(!bb)continue;
  const meanR=ps.reduce((a,q)=>a+q.r,0)/ps.length,softness=dabs.reduce((a,d)=>a+d.softness,0)/dabs.length;
  const painter=m=>{for(const q of ps){const a=1-Math.pow(1-clamp(q.d.opacity,0,.98),.34),g=m.createRadialGradient(q.p.x,q.p.y,0,q.p.x,q.p.y,q.r);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(clamp(.9-q.d.softness*.6,.15,.9),`rgba(255,255,255,${a*.8})`);g.addColorStop(1,'rgba(255,255,255,0)');m.fillStyle=g;m.beginPath();m.arc(q.p.x,q.p.y,q.r,0,Math.PI*2);m.fill();}};
  const blur=Math.max(photoMatchBlur(face,W,.9),meanR*(.10+.30*softness)),strength=clamp(cfg.intensity/100,0,1);
  if(kind==='aegyo'){
   // V4.26 bọng mắt (aegyo-sal): a soft light band right under the lower lash line plus a fine
   // shadow along its lower edge. Light and shadow together read as a real fold, not a white stripe.
   const down=q=>fromF(F,q.d.s*F.em-q.r*.95,q.d.t*F.em),strength=clamp(cfg.intensity/100,0,1);
   maskPatch(c,W,H,bb,m=>{for(const q of ps){const a=1-Math.pow(1-clamp(q.d.opacity,0,.98),.34),g=m.createRadialGradient(q.p.x,q.p.y,0,q.p.x,q.p.y,q.r);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(.55,`rgba(255,255,255,${a*.75})`);g.addColorStop(1,'rgba(255,255,255,0)');m.fillStyle=g;m.beginPath();m.arc(q.p.x,q.p.y,q.r,0,Math.PI*2);m.fill();}},
    {face,protectOcclusion:true,mode:'illuminate',color,colorAmount:35,strength:strength*.82,photoBlur:Math.max(photoMatchBlur(face,W,1),meanR*.35)});
   const shadowBox=boundsPx(ps.flatMap(q=>{const p=down(q);return [{x:p.x-q.r,y:p.y-q.r},{x:p.x+q.r,y:p.y+q.r}];}),W,H,2);
   if(shadowBox)maskPatch(c,W,H,shadowBox,m=>{
    for(const q of ps){const p=down(q),a=1-Math.pow(1-clamp(q.d.opacity,0,.98),.34);m.save();m.translate(p.x,p.y);m.rotate(Math.atan2(F.ry,F.rx));m.scale(1,.38);const g=m.createRadialGradient(0,0,0,0,0,q.r);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(1,'rgba(255,255,255,0)');m.fillStyle=g;m.beginPath();m.arc(0,0,q.r,0,Math.PI*2);m.fill();m.restore();}
    m.save();m.globalCompositeOperation='destination-out';for(const q of ps){const g=m.createRadialGradient(q.p.x,q.p.y,0,q.p.x,q.p.y,q.r*.85);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');m.fillStyle=g;m.beginPath();m.arc(q.p.x,q.p.y,q.r*.85,0,Math.PI*2);m.fill();}m.restore();
   },{face,protectFace:true,protectOcclusion:true,mode:'shade',color:'#8a6252',strength:strength*.42,photoBlur:Math.max(photoMatchBlur(face,W,1),meanR*.30)});
   continue;
  }
  const opts=kind==='lipstick'?{mode:'lip',cosmetic:{sheer:14,coverage:86,texture:90,softness:60},strength}:kind==='tintpaint'?{mode:'blush',cosmetic:{sheer:46,coverage:52,texture:94,softness:85},strength:strength*.9}:kind==='inkpaint'?{mode:'ink',cosmetic:{sheer:20,coverage:85,texture:90,softness:40},strength,inkBoost:true}:{mode:'illuminate',strength:strength*.8};
  maskPatch(c,W,H,bb,painter,{face,protectOcclusion:true,color,photoBlur:blur,softEdge:false,...opts});
 }
 c.save();
 const gl=face.settings.gloss,sparkK=gl&&gl.enabled!==false?glossyPart(gl,'glossyGlitter'):1;
 for(const dot of cfg.marks){if(PAINT_KINDS[dot.kind])continue;const sk=dot.color===LOOK_SPARKLE_COLOR?sparkK:1;if(!(sk>0))continue;const p=fromF(F,dot.s*F.em,dot.t*F.em),r=fw*dot.size/100;if(p.x+r<0||p.y+r<0||p.x-r>W||p.y-r>H)continue;
  const rgb=colorRGB(dot.color),a=clamp(dot.opacity*sk*cfg.intensity/100,0,1),edge=.92-dot.softness*.58,g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);g.addColorStop(0,`rgba(${rgb.join(',')},${a})`);g.addColorStop(edge,`rgba(${rgb.join(',')},${a*.85})`);g.addColorStop(1,`rgba(${rgb.join(',')},0)`);c.fillStyle=g;c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.fill();
 }c.restore();
}
// V4.26: places one aegyo-sal stroke under each eye, following the detected lower lid.
function autoAegyo(face){
 {const st=ensureSettings(face),was=layerEnabled(st,'eyelid');st.beautymarks.marks=(st.beautymarks.marks||[]).filter(q=>q.kind!=='aegyo');st.eyelid.enabled=true;for(const side of ['left','right'])Object.assign(st.eyelid[side],{enabled:true,aegyo:Math.max(Number(st.eyelid[side].aegyo)||0,70)});recordLayerActivation(face,'eyelid',was);face.look=null;return 2;}
 const cfg=ensureSettings(face).beautymarks,W=guide.width||state.previewW,H=guide.height||state.previewH,F=faceFrame(face,W,H),fw=faceSizePx(face,W,H).w;
 const was=layerEnabled(face.settings,'beautymarks');let g=cfg.marks.reduce((n,q)=>Math.max(n,q.g||0),0),added=0;
 cfg.marks=cfg.marks.filter(q=>q.kind!=='aegyo');
 for(const side of ['left','right']){
  const G=eyeGeometry(face,side,W,H);if(!G)continue;const lower=points(face,(side==='left'?EYE_LEFT:EYE_RIGHT).slice(0,9),W,H),r=G.width*.115;g++;
  for(let i=0;i<=14;i++){const u=.10+i/14*.80,v=v47SmoothEyeCurve(G,lower,u)-r*.95,p=G.at(u,v),q=toF(F,p),taper=Math.sin(Math.PI*(.08+.84*i/14));
   cfg.marks.push({s:clamp(q.s/F.em,-20,20),t:clamp(q.t/F.em,-20,20),size:clamp(r*(.70+.30*taper)/fw*100,.1,8),color:'#ffe9de',opacity:clamp(.55*taper+.15,0,1),softness:.85,kind:'aegyo',g});added++;}
 }
 if(added){cfg.enabled=true;if(!(cfg.intensity>0))cfg.intensity=80;recordLayerActivation(face,'beautymarks',was);face.look=null;}
 return added;
}
function renderBeautyMarksEditor(area,face){
 const cfg=face.settings.beautymarks,panel=document.createElement('div');panel.className='surface-editor';
 const toggle=document.createElement('button');toggle.type='button';toggle.id='beautyMarkBrushToggle';toggle.className='primary block';toggle.textContent=state.beautyMarkBrush?'✓ Xong vẽ · Chỉnh tiếp được':'Bật bút · chạm và kéo để vẽ lên mặt';toggle.setAttribute('aria-pressed',String(state.beautyMarkBrush));toggle.onclick=()=>{state.surfaceBrush=false;state.skinBrush=false;state.manual=false;state.beautyMarkBrush=!state.beautyMarkBrush;hideRecognitionOverlays();renderControls();setStatus(state.beautyMarkBrush?'Chạm để chấm, kéo để vẽ. Bút Xóa bỏ các nét đã vẽ.':'Đã giữ các nét vẽ; bật bút để chỉnh tiếp.');};panel.append(toggle);
 for(const[mode,label]of[['add','Vẽ thêm'],['erase','Xóa nét đã vẽ']]){const b=document.createElement('button');b.type='button';b.className='outline small';b.textContent=label;b.setAttribute('aria-pressed',String(state.beautyMarkMode===mode));b.onclick=()=>{state.beautyMarkMode=mode;state.beautyMarkBrush=true;renderControls();};panel.append(b);}
 const note=document.createElement('p');note.className='control-caption';note.textContent=cfg.marks.length+' nét · Loại bút, màu và cỡ áp cho nét vẽ tiếp theo. Độ đậm cả lớp chỉnh tất cả nét.';panel.append(note);
 const undo=document.createElement('button');undo.type='button';undo.className='outline small';undo.textContent='Bỏ nét vừa vẽ';undo.disabled=!cfg.marks.length;undo.onclick=()=>{checkpoint();const g=cfg.marks.at(-1)?.g;if(g)cfg.marks=cfg.marks.filter(q=>q.g!==g);else cfg.marks.pop();renderControls();scheduleRender();};panel.append(undo);
 const auto=document.createElement('button');auto.type='button';auto.className='outline small';auto.textContent='✦ Tự vẽ bọng mắt hai bên';auto.onclick=()=>{checkpoint();const n=autoAegyo(face);renderControls();scheduleRender();setStatus(n?'Đã bật Bọng mắt hai bên (công cụ Bọng mắt · Kích mí) – mi dưới nằm trên bọng. Chỉnh độ đầy, kiểu ở công cụ đó.':'Không đủ thông tin mí dưới để tự vẽ bọng mắt.',!n);};panel.append(auto);
 const clear=document.createElement('button');clear.type='button';clear.className='text-button';clear.textContent='Xóa tất cả nét đã vẽ';clear.disabled=!cfg.marks.length;clear.onclick=()=>{checkpoint();cfg.marks=[];renderControls();scheduleRender();};panel.append(clear);area.prepend(panel);
}

function renderSkinLight(c,W,H,face){
 const cfg=face.settings.skinlight;if(!cfg||cfg.enabled===false)return;
 const intensity=clamp(Number(cfg.intensity)||0,0,100)/100,shine=clamp(Number(cfg.shine??45),0,100)/100;
 if(intensity<=0||shine<=0)return;
 if(cfg.region==='painted'&&!(cfg.edits||[]).some(e=>e.mode!=='erase'))return;
 const box=v42LightBounds(face,W,H,cfg);if(!box)return;const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<2||bh<2)return;
 const scale=Math.min(1,820/Math.max(bw,bh)),sw=Math.max(2,Math.round(bw*scale)),sh=Math.max(2,Math.round(bh*scale)),zones=skinZones(face,W,H),F=faceFrame(face,W,H),fw=faceSizePx(face,W,H).w;
 const scope=cfg.scope==='visibleSkin'&&state.faces.length===1&&state.skinSeg?'all':'face';
 const mask=v42LightSampleMask(face,W,H,box,sw,sh,scope),selection=v42LightSelection(face,W,H,box,sw,sh,cfg,zones);
 if(!selection.some(v=>v>.005))return;
 const source=newCanvas(sw,sh),sc=source.getContext('2d',{willReadFrequently:true});
 if(state.img){const iw=state.width||state.img.naturalWidth,ih=state.height||state.img.naturalHeight;sc.drawImage(state.img,box.x0/W*iw,box.y0/H*ih,bw/W*iw,bh/H*ih,0,0,sw,sh);}
 else sc.drawImage(c.canvas,box.x0,box.y0,bw,bh,0,0,sw,sh);
 const original=sc.getImageData(0,0,sw,sh).data,Y=new Float32Array(sw*sh);for(let i=0;i<Y.length;i++)Y[i]=original[i*4]*.2126+original[i*4+1]*.7152+original[i*4+2]*.0722;
 const faceW=fw*sw/bw,low=v41AgeBoxBlur(Y,sw,sh,Math.max(1,faceW*.035)),skinField=new Float32Array(sw*sh);for(let i=0;i<skinField.length;i++)skinField[i]=mask[i*4+3]/255;
 const softSkin=v41AgeBoxBlur(skinField,sw,sh,Math.max(1,faceW*.065));
 let sum=0,weight=0,left=0,leftW=0,right=0,rightW=0,up=0,upW=0,down=0,downW=0;
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const i=y*sw+x,a=mask[i*4+3]/255;if(a<.55)continue;
  const px=box.x0+(x+.5)*bw/sw,py=box.y0+(y+.5)*bh/sh,q=toF(F,{x:px,y:py});
  // Body paint may be selected far from the face; it must not rotate the
  // estimated light direction or inherit a bright background average.
  if(Math.abs(q.t)>fw*.53||q.s<-.95*F.em||q.s>1.70*F.em)continue;
  const v=low[i];sum+=v*a;weight+=a;
  if(q.t<0){left+=v*a;leftW+=a;}else{right+=v*a;rightW+=a;}
  if(q.s>0){up+=v*a;upW+=a;}else{down+=v*a;downW+=a;}
 }
 const mean=weight>0?sum/weight:145,dirT=clamp(((rightW?right/rightW:mean)-(leftW?left/leftW:mean))/55,-.75,.75),dirS=clamp(((upW?up/upW:mean)-(downW?down/downW:mean))/70,-.65,.65);
 const colorGains=lightColorGains(cfg.color,cfg.colorAmount),warmth=clamp(Number(cfg.warmth)||0,-40,40)/40,map=newCanvas(sw,sh),mc=map.getContext('2d'),data=mc.createImageData(sw,sh);
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const i=y*sw+x,k=i*4,q=toF(F,{x:box.x0+(x+.5)*bw/sw,y:box.y0+(y+.5)*bh/sh});
  const illuminated=clamp((low[i]-mean+34)/83,0,1),reflection=.30+.70*Math.pow(illuminated,1.65),direction=clamp(1+dirT*q.t/Math.max(1,fw*.5)*.45+dirS*q.s/Math.max(1,F.em)*.18,.48,1.45);
  const headroom=clamp((256-Y[i])/82,.08,1),edgeFade=Math.pow(clamp((softSkin[i]-.48)/.50,0,1),1.15),lift=clamp(intensity*Math.pow(shine,.8)*(26+58*shine)*reflection*direction*headroom*selection[i]*edgeFade,0,40);
  data.data[k]=Math.round(clamp(128+lift*(1+warmth*.42)*3,0,255));data.data[k+1]=Math.round(clamp(128+lift*(1+warmth*.05)*3,0,255));data.data[k+2]=Math.round(clamp(128+lift*(1-warmth*.48)*3,0,255));data.data[k+3]=255;
 }
 mc.putImageData(data,0,0);
 const strip=Math.max(16,Math.min(96,Math.floor(400000/bw)));
 for(let row=0;row<bh;row+=strip){
  const h=Math.min(strip,bh-row),light=newCanvas(bw,h),lc=light.getContext('2d',{willReadFrequently:true});lc.drawImage(map,0,-row,bw,bh);const correction=lc.getImageData(0,0,bw,h).data;
  const nativeMask=newCanvas(bw,h),m=nativeMask.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(m,face,W,H,box.x0,box.y0+row,scope);const alpha=m.getImageData(0,0,bw,h).data,pixels=c.getImageData(box.x0,box.y0+row,bw,h),d=pixels.data;
  for(let k=0;k<d.length;k+=4){const a=alpha[k+3]/255;if(a<.01)continue;for(let ch=0;ch<3;ch++){const delta=(correction[k+ch]-128)/3*a*colorGains[ch];if(Math.abs(delta)>.13)d[k+ch]=clamp(d[k+ch]+delta,0,255);}}
  c.putImageData(pixels,box.x0,box.y0+row);
 }
}

// Conservative image-space skin cleanup. It does not classify skin conditions:
// small dark, warm compact marks are guarded when the user keeps moles/freckles.
function v42TxCompactMarks(R,G,B,Y,meanR,meanG,meanB,meanY,w,h,faceWidth){
 const n=w*h,seed=new Uint8Array(n),visited=new Uint8Array(n),queue=new Int32Array(n),moles=new Float32Array(n),freckles=new Float32Array(n),spots=new Float32Array(n);
 for(let i=0;i<n;i++){
  const dark=meanY[i]-Y[i],redResidual=(R[i]-meanR[i])-((G[i]-meanG[i])+(B[i]-meanB[i]))*.5;
  if(dark>2.3&&redResidual<5&&R[i]>=G[i]*.99&&(G[i]>=B[i]+2||Math.max(R[i],G[i],B[i])-Math.min(R[i],G[i],B[i])<12))seed[i]=1;
 }
 const maxArea=Math.max(6,faceWidth*faceWidth*.0011),maxSpan=Math.max(4,faceWidth*.060);
 for(let start=0;start<n;start++){
  if(!seed[start]||visited[start])continue;
  let head=0,tail=1,x0=start%w,x1=x0,y0=Math.floor(start/w),y1=y0,contrast=0;queue[0]=start;visited[start]=1;
  while(head<tail){
   const i=queue[head++],x=i%w,y=Math.floor(i/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);contrast+=meanY[i]-Y[i];
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const j=yy*w+xx;
    if(seed[j]&&!visited[j]){visited[j]=1;queue[tail++]=j;}
   }
  }
  const spanX=x1-x0+1,spanY=y1-y0+1,aspect=spanX/spanY,density=tail/(spanX*spanY),average=contrast/tail;
  if(tail>maxArea||spanX>maxSpan||spanY>maxSpan||aspect<.23||aspect>4.35||density<.19)continue;
  const isMole=average>=6.5&&tail>=Math.max(8,faceWidth*faceWidth*.00009),isFreckle=!isMole&&average>=2.6;
  const confidence=clamp((average-2)/13,.18,1);
  for(let k=0;k<tail;k++){const i=queue[k];spots[i]=confidence;if(isMole)moles[i]=1;if(isFreckle)freckles[i]=1;}
 }
 return {moles,freckles,spots};
}
function v42TxDilate(input,w,h,radius){
 const out=new Float32Array(input.length),r=Math.max(1,Math.round(radius));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;if(input[i]===0)continue;
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
   if(dx*dx+dy*dy>r*r)continue;const xx=x+dx,yy=y+dy;if(xx>=0&&xx<w&&yy>=0&&yy<h)out[yy*w+xx]=Math.max(out[yy*w+xx],input[i]);
  }
 }
 return out;
}
function v42TxCheekReference(zones,side,R,G,B,Y,w,h,box){
 const z=zones.regions?.[side==='left'?'leftCheek':'rightCheek'],center=z?.center;
 if(!center)return null;
 const cx=(center.x-box.x0)*w/(box.x1-box.x0),cy=(center.y-box.y0)*h/(box.y1-box.y0),rx=Math.max(2,(z.rx||zones.width*.09)*w/(box.x1-box.x0)*.40),ry=Math.max(2,(z.ry||zones.height*.06)*h/(box.y1-box.y0)*.40);
 let r=0,g=0,b=0,y=0,count=0;
 for(let yy=Math.max(0,Math.floor(cy-ry));yy<=Math.min(h-1,Math.ceil(cy+ry));yy++)for(let xx=Math.max(0,Math.floor(cx-rx));xx<=Math.min(w-1,Math.ceil(cx+rx));xx++){
  if(((xx-cx)/rx)**2+((yy-cy)/ry)**2>1)continue;const i=yy*w+xx;r+=R[i];g+=G[i];b+=B[i];y+=Y[i];count++;
 }
 return count?{r:r/count,g:g/count,b:b/count,y:y/count}:null;
}
function renderSkinTexture(c,W,H,face,over=null){
 const cfg=over||face.settings.skintexture;if(!cfg||cfg.enabled===false)return;
 const intensity=clamp(Number(cfg.intensity)||0,0,100)/100;
 const blemishes=clamp(Number(cfg.blemishes??40),0,100)/100,darkCircles=clamp(Number(cfg.darkCircles??30),0,100)/100,uneven=clamp(Number(cfg.uneven??25),0,100)/100,pores=clamp(Number(cfg.pores??20),0,100)/100,texture=clamp(Number(cfg.texture??85),0,100)/100;
 if(intensity<=0||blemishes+darkCircles+uneven+pores<=0)return;
 const edits=cfg.edits||[],painted=cfg.scope==='painted';if(painted&&!edits.some(e=>e.mode!=='erase'))return;
 const fw=faceSizePx(face,W,H).w,box=boundsPx(faceRegionPoints(face,W,H),W,H,fw*.04+3);if(!box)return;
 const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<2||bh<2)return;
 const scale=Math.min(1,820/Math.max(bw,bh)),sw=Math.max(2,Math.round(bw*scale)),sh=Math.max(2,Math.round(bh*scale)),n=sw*sh,faceWidth=fw*sw/bw;
 const sample=newCanvas(sw,sh),sc=sample.getContext('2d',{willReadFrequently:true});sc.drawImage(c.canvas,box.x0,box.y0,bw,bh,0,0,sw,sh);
 const rgba=sc.getImageData(0,0,sw,sh).data,R=new Float32Array(n),G=new Float32Array(n),B=new Float32Array(n),Y=new Float32Array(n);
 for(let i=0;i<n;i++){const k=i*4;R[i]=rgba[k];G[i]=rgba[k+1];B[i]=rgba[k+2];Y[i]=R[i]*.2126+G[i]*.7152+B[i]*.0722;}
 const fineRadius=Math.max(1,faceWidth*.0033),midRadius=Math.max(1,faceWidth*.012),broadRadius=Math.max(2,faceWidth*.037);
 const fineR=v41AgeBoxBlur(R,sw,sh,fineRadius),fineG=v41AgeBoxBlur(G,sw,sh,fineRadius),fineB=v41AgeBoxBlur(B,sw,sh,fineRadius);
 const midR=v41AgeBoxBlur(R,sw,sh,midRadius),midG=v41AgeBoxBlur(G,sw,sh,midRadius),midB=v41AgeBoxBlur(B,sw,sh,midRadius),midY=v41AgeBoxBlur(Y,sw,sh,midRadius);
 const broadR=v41AgeBoxBlur(R,sw,sh,broadRadius),broadG=v41AgeBoxBlur(G,sw,sh,broadRadius),broadB=v41AgeBoxBlur(B,sw,sh,broadRadius),broadY=v41AgeBoxBlur(Y,sw,sh,broadRadius);
 const marks=v42TxCompactMarks(R,G,B,Y,midR,midG,midB,midY,sw,sh,faceWidth),guard=new Float32Array(n);
 for(let i=0;i<n;i++)guard[i]=Math.max(cfg.preserveMoles!==false?marks.moles[i]:0,cfg.preserveFreckles!==false?marks.freckles[i]:0);
 const preserved=v42TxDilate(guard,sw,sh,Math.max(1,faceWidth*.0035)),zones=skinZones(face,W,H),left=v42TxCheekReference(zones,'left',broadR,broadG,broadB,broadY,sw,sh,box),right=v42TxCheekReference(zones,'right',broadR,broadG,broadB,broadY,sw,sh,box);
 const map=newCanvas(sw,sh),mc=map.getContext('2d'),mapData=mc.createImageData(sw,sh);
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const i=y*sw+x,k=i*4,gx=box.x0+(x+.5)*bw/sw,gy=box.y0+(y+.5)*bh/sh;
  const excessRed=Math.max((R[i]-midR[i])-((G[i]-midG[i])+(B[i]-midB[i]))*.5,(fineR[i]-broadR[i])-((fineG[i]-broadG[i])+(fineB[i]-broadB[i]))*.5-2),redSpot=clamp((excessRed-1.4)/12,0,1),spot=Math.min(1,Math.max(redSpot,marks.spots[i]*.72)*Math.pow(blemishes,.6)*1.25);
  const keepDetail=texture*.65;
  // Spots are refilled from the broader neighbourhood (a spot the size of the mid blur would refill itself).
  const refR=midR[i]+(broadR[i]-midR[i])*.7,refG=midG[i]+(broadG[i]-midG[i])*.7,refB=midB[i]+(broadB[i]-midB[i])*.7;
  let dr=(refR+(R[i]-fineR[i])*keepDetail-R[i])*spot,dg=(refG+(G[i]-fineG[i])*keepDetail-G[i])*spot,db=(refB+(B[i]-fineB[i])*keepDetail-B[i])*spot;
  const tone=uneven*.75,lumShift=clamp(broadY[i]-midY[i],-9,9)*uneven*.38;
  dr+=((broadR[i]-broadY[i])-(midR[i]-midY[i]))*tone+lumShift;dg+=((broadG[i]-broadY[i])-(midG[i]-midY[i]))*tone+lumShift;db+=((broadB[i]-broadY[i])-(midB[i]-midY[i]))*tone+lumShift;
  const poreGain=pores*(.32+.50*(1-texture));dr+=(fineR[i]-R[i])*poreGain;dg+=(fineG[i]-G[i])*poreGain;db+=(fineB[i]-B[i])*poreGain;
  if(darkCircles>0){
   const ul=skinZoneWeight(zones,'underEyeLeft',gx,gy),ur=skinZoneWeight(zones,'underEyeRight',gx,gy),weight=Math.max(ul,ur),ref=ul>=ur?left:right;
   if(ref&&weight>.001){
    const lift=clamp((ref.y-midY[i]-3)*.38,0,14)*darkCircles*weight,colorGain=darkCircles*weight*.22;
    dr+=lift+((ref.r-ref.y)-(midR[i]-midY[i]))*colorGain;dg+=lift+((ref.g-ref.y)-(midG[i]-midY[i]))*colorGain;db+=lift+((ref.b-ref.y)-(midB[i]-midY[i]))*colorGain;
   }
  }
  const exposure=clamp(Math.min((Y[i]-12)/34,(255-Y[i])/28),.12,1);
  mapData.data[k]=Math.round(128+clamp(dr*exposure,-62,62)*2);mapData.data[k+1]=Math.round(128+clamp(dg*exposure,-62,62)*2);mapData.data[k+2]=Math.round(128+clamp(db*exposure,-62,62)*2);mapData.data[k+3]=Math.round((1-preserved[i])*255);
 }
 mc.putImageData(mapData,0,0);
 const stripHeight=Math.max(16,Math.min(96,Math.floor(400000/bw)));
 for(let row=0;row<bh;row+=stripHeight){
  const h=Math.min(stripHeight,bh-row),deltaCanvas=newCanvas(bw,h),dc=deltaCanvas.getContext('2d',{willReadFrequently:true});dc.drawImage(map,0,-row,bw,bh);
  const delta=dc.getImageData(0,0,bw,h).data,mask=newCanvas(bw,h),m=mask.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(m,face,W,H,box.x0,box.y0+row,'face');const alpha=m.getImageData(0,0,bw,h).data;
  const select=newCanvas(bw,h),sel=select.getContext('2d',{willReadFrequently:true});if(!painted){sel.fillStyle='#fff';sel.fillRect(0,0,bw,h);}sel.translate(-box.x0,-box.y0-row);paintSkinLocalEdits(sel,face,W,H,edits);const selection=sel.getImageData(0,0,bw,h).data;
  const image=c.getImageData(box.x0,box.y0+row,bw,h),out=image.data;
  for(let k=0;k<out.length;k+=4){const a=intensity*alpha[k+3]/255*selection[k+3]/255*delta[k+3]/255;if(a<.001)continue;out[k]=clamp(out[k]+(delta[k]-128)/2*a,0,255);out[k+1]=clamp(out[k+1]+(delta[k+1]-128)/2*a,0,255);out[k+2]=clamp(out[k+2]+(delta[k+2]-128)/2*a,0,255);}
  c.putImageData(image,box.x0,box.y0+row);
 }
}

// END V4.5 LOCAL SKIN TOOLS
function renderSkin(c,W,H,face){applySkinLayer(c,W,H,face,'skin');}
function renderSkinTone(c,W,H,face){applySkinLayer(c,W,H,face,'tone');}
function renderFoundation(c,W,H,face){renderFoundationV44(c,W,H,face);}
// BEGIN V4.5 MAKEUP BASE PRODUCTS
// Each product transforms the current stack; original-photo light estimates
// remain stable. Native masks are authoritative at every output resolution.
function v44BaseAnalysis(c,W,H,face,needChroma=false){
 const box=skinEffectBounds(face,W,H,'face');if(!box)return null;
 const bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<2||bh<2)return null;
 const scale=Math.min(1,900/Math.max(bw,bh)),sw=Math.max(2,Math.round(bw*scale)),sh=Math.max(2,Math.round(bh*scale)),n=sw*sh;
 const work=newCanvas(sw,sh),wc=work.getContext('2d',{willReadFrequently:true});wc.drawImage(c.canvas,box.x0,box.y0,bw,bh,0,0,sw,sh);
 const source=newCanvas(sw,sh),sc=source.getContext('2d',{willReadFrequently:true});
 if(state.img)sc.drawImage(state.img,box.x0/W*state.width,box.y0/H*state.height,bw/W*state.width,bh/H*state.height,0,0,sw,sh);else sc.drawImage(work,0,0);
 const rgba=wc.getImageData(0,0,sw,sh).data,original=sc.getImageData(0,0,sw,sh).data,Y=new Float32Array(n),sourceY=new Float32Array(n),R=needChroma?new Float32Array(n):null,G=needChroma?new Float32Array(n):null,B=needChroma?new Float32Array(n):null;
 for(let i=0;i<n;i++){const k=i*4;if(needChroma){R[i]=rgba[k];G[i]=rgba[k+1];B[i]=rgba[k+2];}Y[i]=rgba[k]*.2126+rgba[k+1]*.7152+rgba[k+2]*.0722;sourceY[i]=original[k]*.2126+original[k+1]*.7152+original[k+2]*.0722;}
 const zones=skinZones(face,W,H),fw=zones.width*sw/bw,fine=skinFinishBlur(Y,sw,sh,Math.max(1,fw*.0035)),mid=skinFinishBlur(Y,sw,sh,fw*.012),wide=skinFinishBlur(Y,sw,sh,fw*.052),sourceMid=skinFinishBlur(sourceY,sw,sh,fw*.016),sourceWide=skinFinishBlur(sourceY,sw,sh,fw*.065);
 const mask=newCanvas(sw,sh),m=mask.getContext('2d',{willReadFrequently:true});m.scale(sw/bw,sh/bh);paintSkinMaskInto(m,face,W,H,box.x0,box.y0,'face');const alpha=m.getImageData(0,0,sw,sh).data;
 const wideR=needChroma?skinFinishBlur(R,sw,sh,fw*.035):null,wideG=needChroma?skinFinishBlur(G,sw,sh,fw*.035):null,wideB=needChroma?skinFinishBlur(B,sw,sh,fw*.035):null;
 const light=skinFinishLight(zones,box,sw,sh,sourceY,sourceWide,alpha);
 let weight=0,sumR=0,sumG=0,sumB=0;
 for(let i=0;i<n;i++){const k=i*4,a=alpha[k+3]/255;if(a<.75||sourceY[i]<25||sourceY[i]>240)continue;weight+=a;sumR+=original[k]*a;sumG+=original[k+1]*a;sumB+=original[k+2]*a;}
 const meanRGB=weight?[sumR/weight,sumG/weight,sumB/weight]:[light.mean,light.mean,light.mean],meanY=meanRGB[0]*.2126+meanRGB[1]*.7152+meanRGB[2]*.0722;
 return {box,bw,bh,sw,sh,n,rgba,original,Y,sourceY,fine,mid,wide,sourceMid,sourceWide,wideR,wideG,wideB,alpha,zones,light,meanRGB,meanY};
}
function v44BaseComposite(c,W,H,face,A,map){
 const {box,bw,bh,sw,sh}=A,correction=newCanvas(sw,sh),dc=correction.getContext('2d');dc.putImageData(map,0,0);
 const stripHeight=Math.max(16,Math.min(96,Math.floor(400000/bw)));
 for(let row=0;row<bh;row+=stripHeight){
  const h=Math.min(stripHeight,bh-row),tile=newCanvas(bw,h),tc=tile.getContext('2d',{willReadFrequently:true});tc.drawImage(correction,0,-row,bw,bh);const delta=tc.getImageData(0,0,bw,h).data;
  const alpha=skinMaskTile(face,W,H,box.y0+row,h,'face',box.x0,bw),raw=c.getImageData(box.x0,box.y0+row,bw,h),pixels=raw.data;
  for(let k=0;k<pixels.length;k+=4){const a=alpha[k+3]/255;if(a<.01)continue;for(let ch=0;ch<3;ch++)pixels[k+ch]=clamp(pixels[k+ch]+(delta[k+ch]-128)*.5*a,0,255);}
  c.putImageData(raw,box.x0,box.y0+row);
 }
}
function v44BaseMap(A,compute){
 const data=new ImageData(A.sw,A.sh),out={r:0,g:0,b:0};
 for(let y=0;y<A.sh;y++)for(let x=0;x<A.sw;x++){
  const i=y*A.sw+x,k=i*4;if(A.alpha[k+3]<1){data.data[k]=data.data[k+1]=data.data[k+2]=128;data.data[k+3]=255;continue;}
  out.r=out.g=out.b=0;compute(i,x,y,out);
  data.data[k]=Math.round(128+clamp(out.r,-63.5,63.5)*2);data.data[k+1]=Math.round(128+clamp(out.g,-63.5,63.5)*2);data.data[k+2]=Math.round(128+clamp(out.b,-63.5,63.5)*2);data.data[k+3]=255;
 }return data;
}
// Edge guard: near eyes, brows and lips the blurred bands mix in non-skin colour.
function v421Guard(A,i){return clamp(1-(Math.abs(A.mid[i]-A.Y[i])-9)/20,0,1);}
function v44ProductFraction(value,fallback=0){return clamp(Number(value??fallback)||0,0,100)/100;}
function v44ProductRegion(A,region,x,y){
 const px=A.box.x0+(x+.5)*A.bw/A.sw,py=A.box.y0+(y+.5)*A.bh/A.sh;
 if(region==='face')return 1;
 if(region==='cheeks')return Math.max(skinZoneWeight(A.zones,'leftCheek',px,py),skinZoneWeight(A.zones,'rightCheek',px,py));
 if(region==='tzone')return Math.max(skinZoneWeight(A.zones,'forehead',px,py),skinZoneWeight(A.zones,'nose',px,py));
 return Math.max(skinZoneWeight(A.zones,'leftCheek',px,py),skinZoneWeight(A.zones,'rightCheek',px,py),skinZoneWeight(A.zones,'nose',px,py)*.9,skinZoneWeight(A.zones,'forehead',px,py)*.70,skinZoneWeight(A.zones,'chin',px,py)*.35);
}
function v44ProductSheen(A,i,x,y,softness=.65){
 const px=A.box.x0+(x+.5)*A.bw/A.sw,py=A.box.y0+(y+.5)*A.bh/A.sh,surface=skinFinishSurface(A.zones,px,py,A.light,{hard:0,soft:0,support:0});
 const originalPeak=clamp((A.sourceMid[i]-A.sourceWide[i]+5)/22,0,1),gate=.30+.70*originalPeak;
 return (surface.hard*(1-softness)*24+surface.soft*softness*16)*gate;
}
function renderPrimer(c,W,H,face){
 const cfg=face.settings.primer;if(!cfg||cfg.enabled===false)return;const q=v44ProductFraction(cfg.intensity);if(q===0)return;
 const A=v44BaseAnalysis(c,W,H,face);if(!A)return;
 const smooth=v44ProductFraction(cfg.smooth,35),blur=v44ProductFraction(cfg.blur,30),texture=v44ProductFraction(cfg.texture,90),bright=clamp(Number(cfg.brightness||0)/30,-1,1),tone=cfg.tone||'clear';
 const baseRed=A.meanRGB[0]-(A.meanRGB[1]+A.meanRGB[2])*.5;
 const map=v44BaseMap(A,(i,x,y,out)=>{
  const exposure=clamp((A.Y[i]-8)/28,0,1)*clamp((255-A.Y[i])/28,0,1),guard=v421Guard(A,i),soft=((A.mid[i]-A.fine[i])*smooth*.95+(A.fine[i]-A.Y[i])*smooth*(.12+1.15*(1-texture)))*guard,even=(A.wide[i]-A.mid[i])*blur*.50*guard;
  const d=(soft+even+bright*12)*q*exposure;out.r=out.g=out.b=d;
  const k=i*4,redExcess=clamp((A.rgba[k]-(A.rgba[k+1]+A.rgba[k+2])*.5-baseRed-2)/25,0,1);
  // V4.33: stronger, clearly different tints (they were about one level)
  if(tone==='green'){out.r-=(redExcess*12+2.2)*q*exposure;out.g+=(redExcess*3+.8)*q*exposure;}
  if(tone==='pink'){out.r+=q*7*exposure;out.g-=q*1.8*exposure;out.b+=q*3*exposure;}
  if(tone==='lavender'){out.r+=q*3*exposure;out.g-=q*3.6*exposure;out.b+=q*7.5*exposure;}
 });v44BaseComposite(c,W,H,face,A,map);
}
function v44RenderPigmentedBase(c,W,H,face,kind){
 const cfg=face.settings[kind];if(!cfg||cfg.enabled===false)return;const q=v44ProductFraction(cfg.intensity);if(q===0)return;
 const A=v44BaseAnalysis(c,W,H,face,true);if(!A)return;
 const color=colorRGB(cfg.color||'#dfbaa3'),targetY=color[0]*.2126+color[1]*.7152+color[2]*.0722,coverage=v44ProductFraction(cfg.coverage,kind==='foundation'?42:38),sheer=v44ProductFraction(cfg.sheer,kind==='foundation'?68:72),texture=v44ProductFraction(kind==='foundation'?cfg.realism:cfg.texture,kind==='foundation'?86:90),warmth=clamp(Number(cfg.warmth||0)/40,-1,1),brightness=clamp(Number(cfg.brightness||0)/40,-1,1),saturation=clamp(Number(cfg.saturation??50)/50,0,2);
 const blend=q*(kind==='foundation'?.34+.66*coverage:.23+.54*coverage)*(1-sheer*.50),shade=clamp((targetY-A.meanY)*(.44+.30*coverage)+brightness*28,-38,38);
 const map=v44BaseMap(A,(i,x,y,out)=>{
  const k=i*4,Y=A.Y[i],lowY=A.wideR[i]*.2126+A.wideG[i]*.7152+A.wideB[i]*.0722,exposure=clamp((Y-5)/26,0,1)*clamp((258-Y)/25,.08,1);
  // Tone correction acts on broad colour, while photographic grain and form
  // remain in the high-frequency luminance. Coverage is actual spatial evening.
  const even=(A.wide[i]-A.mid[i])*coverage*(kind==='foundation'?.50:.30)*v421Guard(A,i),smooth=((A.mid[i]-A.fine[i])*(.22+1.4*(1-texture))+(A.fine[i]-Y)*(1-texture)*.95)*coverage*.95*v421Guard(A,i);
  const pigment=[(color[0]-targetY-(A.wideR[i]-lowY))*saturation,(color[1]-targetY-(A.wideG[i]-lowY))*saturation,(color[2]-targetY-(A.wideB[i]-lowY))*saturation];
  const light=shade,texBlend=q*(.55+.45*coverage),peak=clamp(A.mid[i]-A.wide[i]-1.4,0,26);
  let finishDelta=0;
  if(kind==='cushion')finishDelta=v44ProductSheen(A,i,x,y,.78)*v44ProductFraction(cfg.shine,28)*.42;
  else if(cfg.finish==='matte')finishDelta=-peak*.95-1.2;
  else if(cfg.finish==='dewy')finishDelta=v44ProductSheen(A,i,x,y,.72)*1.45;
  else if(cfg.finish==='satin')finishDelta=v44ProductSheen(A,i,x,y,.74)*1.0;
  // Pigment follows coverage/sheer; evening and smoothing follow the product amount, so Coverage and Realism are visible.
  // Coverage hides small red / dark marks: their chroma moves to the surrounding skin chroma.
  const cover=coverage*texBlend*v421Guard(A,i),cR=((A.wideR[i]-lowY)-(A.rgba[k]-Y))*cover*.75,cG=((A.wideG[i]-lowY)-(A.rgba[k+1]-Y))*cover*.75,cB=((A.wideB[i]-lowY)-(A.rgba[k+2]-Y))*cover*.75,lift=Math.max(0,A.wide[i]-Y-4)*cover*.45;
  const tex=(even+smooth)*texBlend+lift,fin=finishDelta*q*.8;
  // V4.33: warmth is a tone shift of its own (it used to be multiplied by the blend and nearly vanished)
  const tw=warmth*q*8;
  out.r=((light+pigment[0])*blend+tex+fin+cR+tw)*exposure;
  out.g=((light+pigment[1])*blend+tex+fin+cG+tw*.22)*exposure;
  out.b=((light+pigment[2])*blend+tex+fin+cB-tw)*exposure;
 });v44BaseComposite(c,W,H,face,A,map);
}
function renderFoundationV44(c,W,H,face){v44RenderPigmentedBase(c,W,H,face,'foundation');}
function renderCushion(c,W,H,face){v44RenderPigmentedBase(c,W,H,face,'cushion');}
function renderPowder(c,W,H,face){
 const cfg=face.settings.powder;if(!cfg||cfg.enabled===false)return;const q=v44ProductFraction(cfg.intensity);if(q===0)return;
 const A=v44BaseAnalysis(c,W,H,face,cfg.finish==='tinted');if(!A)return;
 const matte=v44ProductFraction(cfg.matte,65),coverage=v44ProductFraction(cfg.coverage,35),softness=v44ProductFraction(cfg.softness,30),texture=v44ProductFraction(cfg.texture,90),tinted=cfg.finish==='tinted',color=colorRGB(cfg.color||'#d9bda7'),targetY=color[0]*.2126+color[1]*.7152+color[2]*.0722;
 const map=v44BaseMap(A,(i,x,y,out)=>{
  const Y=A.Y[i],peak=clamp(A.mid[i]-A.wide[i]-1.0,0,30),broadSheen=clamp((A.wide[i]-A.meanY-22)/60,0,1),exposure=clamp((Y-5)/30,0,1)*clamp((255-Y)/26,.08,1);
  const dull=-(peak*(.45+.55*coverage)+broadSheen*2.8)*matte,smooth=(A.mid[i]-Y)*softness*(.12+.45*(1-texture)),even=(A.wide[i]-A.mid[i])*coverage*.08;
  const d=(dull+smooth+even)*q*exposure;out.r=out.g=out.b=d;
  if(tinted){const k=i*4,low=A.wideR[i]*.2126+A.wideG[i]*.7152+A.wideB[i]*.0722,mix=q*(.16+.40*coverage),shade=clamp((targetY-A.meanY)*.2,-12,12);out.r+=(color[0]-targetY-A.wideR[i]+low+shade)*mix;out.g+=(color[1]-targetY-A.wideG[i]+low+shade)*mix;out.b+=(color[2]-targetY-A.wideB[i]+low+shade)*mix;}
 });v44BaseComposite(c,W,H,face,A,map);
}
function renderGloss(c,W,H,face){
 const cfg=face.settings.gloss;if(!cfg||cfg.enabled===false)return;const q=v44ProductFraction(cfg.intensity),shine=v44ProductFraction(cfg.shine,45);if(q===0||shine===0)return;
 const A=v44BaseAnalysis(c,W,H,face);if(!A)return;
 const softness=v44ProductFraction(cfg.softness,65),texture=v44ProductFraction(cfg.texture,95),warmth=clamp(Number(cfg.warmth||0)/40,-1,1);
 const colorGains=lightColorGains(cfg.color,cfg.colorAmount);
 const map=v44BaseMap(A,(i,x,y,out)=>{
  const weight=v44ProductRegion(A,cfg.region||'highpoints',x,y),Y=A.Y[i],exposure=clamp((Y-8)/30,0,1)*clamp((255-Y)/40,0,1),reflection=v44ProductSheen(A,i,x,y,softness),micro=(A.mid[i]-Y)*(1-texture)*1.7*v421Guard(A,i);
  const d=(reflection*2.6+micro)*weight*q*Math.pow(shine,.75)*exposure,gains=colorGains;out.r=d*(1+warmth*.35)*gains[0];out.g=d*gains[1];out.b=d*(1-warmth*.35)*gains[2];
 });v44BaseComposite(c,W,H,face,A,map);
}
// END V4.5 MAKEUP BASE PRODUCTS

// BEGIN V4.5 AUTOMATIC SKIN LIGHTING
// Source-based exposure/tonal correction. It does not infer ethnicity or a
// preferred skin colour. The original face and lighting direction remain.
let v45AutoSceneCache=null;
const v45AutoFaceCache=new WeakMap();
function v45AutoSmooth(a,b,value){const t=clamp((value-a)/Math.max(1e-6,b-a),0,1);return t*t*(3-2*t);}
function v45AutoPercentile(hist,fraction){let total=0;for(const count of hist)total+=count;let count=0;const target=total*fraction;for(let i=0;i<hist.length;i++){count+=hist[i];if(count>=target)return i;}return 0;}
function v45AutoScene(){
 if(v45AutoSceneCache?.image===state.img)return v45AutoSceneCache;
 const scale=Math.min(1,256/Math.max(state.width,state.height)),w=Math.max(1,Math.round(state.width*scale)),h=Math.max(1,Math.round(state.height*scale)),c=newCanvas(w,h),x=c.getContext('2d',{willReadFrequently:true});
 x.drawImage(state.img,0,0,w,h);const data=x.getImageData(0,0,w,h).data,hist=new Float32Array(256),neutral=[0,0,0];let neutralWeight=0;
 for(let k=0;k<data.length;k+=4){const r=data[k],g=data[k+1],b=data[k+2],Y=r*.2126+g*.7152+b*.0722;hist[Math.round(Y)]++;const spread=Math.max(r,g,b)-Math.min(r,g,b);if(Y>70&&Y<235&&spread<Y*.18){const q=1-spread/(Y*.18);neutral[0]+=r*q;neutral[1]+=g*q;neutral[2]+=b*q;neutralWeight+=q;}}
 const gains=[1,1,1];if(neutralWeight>16){const mean=neutral.map(value=>value/neutralWeight),gray=(mean[0]+mean[1]+mean[2])/3;for(let ch=0;ch<3;ch++)gains[ch]=clamp(gray/Math.max(1,mean[ch]),.965,1.035);}
 return v45AutoSceneCache={image:state.img,p10:v45AutoPercentile(hist,.1),median:v45AutoPercentile(hist,.5),p95:v45AutoPercentile(hist,.95),gains};
}
function autoLightNeckGeometry(face,W,H){
 const lm=face.raw||face.landmarks,F=faceFrame(face,W,H),size=faceSizePx(face,W,H),fw=Math.max(2,size.w),jaw=[172,136,150,149,176,148,152,377,400,378,379,365,397].map(index=>toF(F,pxy(lm[index],W,H))).sort((a,b)=>a.t-b.t);
 if(jaw.some(point=>!Number.isFinite(point.s+point.t)))return null;
 const left=jaw[0].t,right=jaw.at(-1).t,centerT=(left+right)*.5,halfWidth=fw*.36,depth=fw*.57;
 const jawS=t=>{if(t<=jaw[0].t)return jaw[0].s;if(t>=jaw.at(-1).t)return jaw.at(-1).s;for(let i=1;i<jaw.length;i++)if(t<=jaw[i].t){const a=jaw[i-1],b=jaw[i];return a.s+(b.s-a.s)*clamp((t-a.t)/Math.max(.001,b.t-a.t),0,1);}return jaw.at(-1).s;};
 const points=[];for(const t of [centerT-halfWidth,centerT,centerT+halfWidth]){points.push(fromF(F,jawS(t)+fw*.055,t),fromF(F,jawS(t)-depth,t));}
 const box=boundsPx(points,W,H,fw*.04+2);if(!box)return null;
 return {F,fw,jaw,centerT,halfWidth,depth,jawS,box};
}
function v45AutoNeckWeight(G,x,y){
 const q=toF(G.F,{x,y}),lateral=Math.abs(q.t-G.centerT)/G.halfWidth,down=G.jawS(q.t)-q.s;
 if(lateral>=1||down<-.055*G.fw||down>G.depth)return 0;
 return (1-v45AutoSmooth(.72,1,lateral))*v45AutoSmooth(-.055*G.fw,.055*G.fw,down)*(1-v45AutoSmooth(G.depth*.71,G.depth,down));
}
function autoLightNeckAvailability(face,W=state.width,H=state.height){
 if(state.faces.length!==1)return {available:false,reason:'Vùng cổ tự động chỉ dùng cho ảnh một người.'};
 if(!state.skinSeg?.all)return {available:false,reason:'Cần AI phân vùng da để xác định vùng cổ lộ.'};
 const G=autoLightNeckGeometry(face,W,H);if(!G)return {available:false,reason:'Chưa xác định được đường hàm đủ rõ.'};
 // The model has no separate hand/neck class. Reject ambiguous wide skin
 // below the jaw instead of treating every body-skin pixel as neck.
 const span=G.fw*.86,samples=80,rows=46,points=[];for(let yi=0;yi<rows;yi++)for(let xi=0;xi<samples;xi++){const t=G.centerT+(xi/(samples-1)*2-1)*span,down=G.fw*(.10+yi/(rows-1)*.46);points.push(fromF(G.F,G.jawS(t)-down,t));}
 const box=boundsPx(points,W,H,2);if(!box)return {available:false,reason:'Vùng cổ nằm ngoài ảnh.'};
 const sw=Math.max(2,Math.round((box.x1-box.x0)/W*state.skinSeg.width*2)),sh=Math.max(2,Math.round((box.y1-box.y0)/H*state.skinSeg.height*2)),mask=newCanvas(sw,sh),m=mask.getContext('2d',{willReadFrequently:true});m.drawImage(state.skinSeg.all,0,0,state.skinSeg.width,state.skinSeg.height,-box.x0*sw/(box.x1-box.x0),-box.y0*sh/(box.y1-box.y0),W*sw/(box.x1-box.x0),H*sh/(box.y1-box.y0));const data=m.getImageData(0,0,sw,sh).data;
 let core=0,coreCount=0,outer=0,outerCount=0;
 for(const point of points){if(point.x<0||point.y<0||point.x>=W||point.y>=H)continue;const q=toF(G.F,point),x=clamp(Math.floor((point.x-box.x0)*sw/(box.x1-box.x0)),0,sw-1),y=clamp(Math.floor((point.y-box.y0)*sh/(box.y1-box.y0)),0,sh-1),a=data[(y*sw+x)*4+3]/255;if(Math.abs(q.t-G.centerT)<G.halfWidth*.75){core+=a;coreCount++;}else if(Math.abs(q.t-G.centerT)>G.fw*.44){outer+=a;outerCount++;}}
 const coverage=core/Math.max(1,coreCount),outerCoverage=outer/Math.max(1,outerCount);
 if(coverage<.07)return {available:false,reason:'Không thấy đủ da cổ lộ dưới đường hàm.',coverage,outerCoverage};
 if(outerCoverage>.18&&outerCoverage>coverage*.38)return {available:false,reason:'Vùng dưới cằm có da tay/vùng che nhập nhằng; cần kiểm tra cổ bằng tay.',coverage,outerCoverage};
 return {available:true,reason:'Vùng da cổ lộ được giới hạn dưới đường hàm.',coverage,outerCoverage};
}
function autoLightNeckMaskTile(face,W,H,startY,height,startX=0,width=W){
 const canvas=newCanvas(width,height),m=canvas.getContext('2d',{willReadFrequently:true}),result=m.createImageData(width,height),G=autoLightNeckGeometry(face,W,H);
 if(!G||!autoLightNeckAvailability(face,W,H).available)return result.data;
 m.drawImage(state.skinSeg.all,-startX,-startY,W,H);
 if(state.skinSeg.protection){m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.protection,-startX,-startY,W,H);m.globalCompositeOperation='source-over';}
 const rgba=m.getImageData(0,0,width,height).data;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const k=(y*width+x)*4,a=rgba[k+3]*v45AutoNeckWeight(G,startX+x+.5,startY+y+.5);result.data[k]=result.data[k+1]=result.data[k+2]=255;result.data[k+3]=Math.round(a);}
 return result.data;
}
function v45AutoMaskTile(face,W,H,startY,height,includeNeck,startX=0,width=W){
 const faceMask=skinMaskTile(face,W,H,startY,height,'face',startX,width);if(!includeNeck)return faceMask;
 const neck=autoLightNeckMaskTile(face,W,H,startY,height,startX,width);for(let k=3;k<faceMask.length;k+=4)faceMask[k]=Math.max(faceMask[k],neck[k]);return faceMask;
}
function v45AutoBounds(face,W,H,includeNeck){
 const faceBox=skinEffectBounds(face,W,H,'face');if(!faceBox)return null;const neck=includeNeck?autoLightNeckGeometry(face,W,H)?.box:null;if(!neck)return faceBox;
 return {x0:Math.min(faceBox.x0,neck.x0),y0:Math.min(faceBox.y0,neck.y0),x1:Math.max(faceBox.x1,neck.x1),y1:Math.max(faceBox.y1,neck.y1)};
}
function paintAutoLightNeckInto(m,face,W,H,ox=0,oy=0){
 const box=autoLightNeckGeometry(face,W,H)?.box;if(!box)return;const w=box.x1-box.x0,h=box.y1-box.y0,c=newCanvas(w,h),x=c.getContext('2d'),d=x.createImageData(w,h);d.data.set(autoLightNeckMaskTile(face,W,H,box.y0,h,box.x0,w));x.putImageData(d,0,0);m.save();m.translate(-ox,-oy);m.drawImage(c,box.x0,box.y0);m.restore();
}
function paintAutoLightMaskInto(m,face,W,H,ox=0,oy=0,includeNeck=false){
 const box=v45AutoBounds(face,W,H,includeNeck);if(!box)return;const w=box.x1-box.x0,h=box.y1-box.y0,c=newCanvas(w,h),x=c.getContext('2d'),d=x.createImageData(w,h);d.data.set(v45AutoMaskTile(face,W,H,box.y0,h,includeNeck,box.x0,w));x.putImageData(d,0,0);m.save();m.translate(-ox,-oy);m.drawImage(c,box.x0,box.y0);m.restore();
}
function v45AutoAnalysis(face){
 const key=JSON.stringify([state.img?.src,state.skinSeg?.width,state.skinSeg?.height,face.raw||face.landmarks,face.landmarks,face.geometry,face.skinEdits,face.regionEdits]),old=v45AutoFaceCache.get(face);if(old?.key===key&&old.seg===state.skinSeg)return old;
 const W=state.width,H=state.height,box=v45AutoBounds(face,W,H,true);if(!box)return null;
 const bw=box.x1-box.x0,bh=box.y1-box.y0,scale=Math.min(1,640/Math.max(bw,bh)),sw=Math.max(2,Math.round(bw*scale)),sh=Math.max(2,Math.round(bh*scale)),sample=newCanvas(sw,sh),x=sample.getContext('2d',{willReadFrequently:true});x.drawImage(state.img,box.x0,box.y0,bw,bh,0,0,sw,sh);const rgba=x.getImageData(0,0,sw,sh).data,Y=new Float32Array(sw*sh);
 const mask=newCanvas(sw,sh),m=mask.getContext('2d',{willReadFrequently:true});m.scale(sw/bw,sh/bh);paintSkinMaskInto(m,face,W,H,box.x0,box.y0,'face');const faceAlpha=m.getImageData(0,0,sw,sh).data,hist=new Float32Array(256);let count=0,sum=0;
 for(let i=0;i<Y.length;i++){const k=i*4;Y[i]=rgba[k]*.2126+rgba[k+1]*.7152+rgba[k+2]*.0722;if(faceAlpha[k+3]>190){hist[Math.round(Y[i])]++;sum+=Y[i];count++;}}
 if(count<4)return null;const fw=faceSizePx(face,W,H).w*sw/bw,wide=skinFinishBlur(Y,sw,sh,Math.max(1,fw*.055)),mid=skinFinishBlur(Y,sw,sh,Math.max(1,fw*.016));
 const scene=v45AutoScene(),p10=v45AutoPercentile(hist,.10),median=v45AutoPercentile(hist,.50),p90=v45AutoPercentile(hist,.90),dim=1-v45AutoSmooth(115,170,scene.p95),bright=v45AutoSmooth(185,225,median),backlight=v45AutoSmooth(210,245,scene.p95)*(1-v45AutoSmooth(70,120,median));
 const autoEV=clamp(dim*(1-v45AutoSmooth(120,180,median))*.34-bright*.17,-.20,.36),contrast=bright*.10+(1-v45AutoSmooth(36,80,p90-p10))*v45AutoSmooth(200,240,scene.p95)*.06;
 const result={key,seg:state.skinSeg,box,bw,bh,sw,sh,rgba,Y,wide,mid,faceAlpha,scene,p10,median,p90,mean:sum/count,dim,bright,backlight,autoEV,contrast};v45AutoFaceCache.set(face,result);return result;
}
// Neck coverage at the analysis resolution (same geometry as the full-size neck mask, skin-AI limited).
function v45AutoNeckSample(face,A){
 if(A.neckSample!==undefined)return A.neckSample;
 let result=null;const W=state.width,H=state.height,G=autoLightNeckGeometry(face,W,H);
 if(G&&state.skinSeg?.all){
  const {sw,sh,box,bw,bh}=A,canvas=newCanvas(sw,sh),m=canvas.getContext('2d',{willReadFrequently:true}),ox=-box.x0*sw/bw,oy=-box.y0*sh/bh,dw=W*sw/bw,dh=H*sh/bh;
  m.drawImage(state.skinSeg.all,0,0,state.skinSeg.width,state.skinSeg.height,ox,oy,dw,dh);
  if(state.skinSeg.protection){m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.protection,ox,oy,dw,dh);m.globalCompositeOperation='source-over';}
  const d=m.getImageData(0,0,sw,sh).data,ref=new Float32Array(sw*sh);result=new Float32Array(sw*sh);
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
   const i=y*sw+x,px=box.x0+(x+.5)*bw/sw,py=box.y0+(y+.5)*bh/sh,a=d[i*4+3]/255;if(a>.02)result[i]=a*v45AutoNeckWeight(G,px,py);
   // Reference skin for the neck: the lower face just above the jaw line (cheeks and chin), not the whole face,
   // so forehead shadow under hair or a turned cheek does not decide how bright the neck should be.
   const q=toF(G.F,{x:px,y:py}),up=(q.s-G.jawS(q.t))/G.fw,side=Math.abs(q.t-G.centerT)/G.fw;
   ref[i]=v45AutoSmooth(.02,.07,up)*(1-v45AutoSmooth(.28,.36,up))*(1-v45AutoSmooth(.34,.44,side));
  }
  A.faceRef=ref;
 }
 A.neckSample=result;return result;
}
// Compares the neck with the face after the shared auto-light curve and returns a gentle per-channel gain
// that closes the gap. Skin under the chin may stay a little darker than the lit face, so the target is
// 92% of the face brightness, and colour is pulled only part of the way toward the face skin.
function v45AutoNeckBalance(histF,histN,sumF,nF,sumN,nN,strength){
 if(strength<=0)return null;
 const Yf=v45AutoPercentile(histF,.5),Yn=v45AutoPercentile(histN,.5);
 const stops=clamp(Math.log2(Math.max(8,Yf*.92)/Math.max(8,Yn)),-.35,.8)*strength;
 const chroma=sum=>[sum[0]/Math.max(1,sum[1]),sum[2]/Math.max(1,sum[1])],cf=chroma(sumF),cn=chroma(sumN);
 const gR=clamp(1+(cf[0]/Math.max(.2,cn[0])-1)*.6,.95,1.05),gB=clamp(1+(cf[1]/Math.max(.2,cn[1])-1)*.6,.93,1.07),y=Math.pow(2,stops);
 const gain=[y*Math.pow(gR,strength),y,y*Math.pow(gB,strength)];
 return gain.every(g=>Math.abs(g-1)<.004)?null:{gain,faceY:Yf,neckY:Yn};
}
function analyzeAutoLight(face,W=state.width,H=state.height){
 const A=v45AutoAnalysis(face);if(!A)return null;const neck=autoLightNeckAvailability(face,W,H);
 let neckGap=null;
 if(neck.available){const S=v45AutoNeckSample(face,A);if(S){const hn=new Float32Array(256),hf=new Float32Array(256);let n=0,f=0;for(let i=0;i<S.length;i++){const y=A.Y[i];if(y<=30||y>=248)continue;if(S[i]>.6&&A.faceAlpha[i*4+3]<=190){hn[Math.round(y)]++;n++;}else if(A.faceAlpha[i*4+3]>190&&A.faceRef[i]>.5){hf[Math.round(y)]++;f++;}}if(n>=80&&f>=80)neckGap=v45AutoPercentile(hn,.5)/Math.max(1,v45AutoPercentile(hf,.5))-1;}}
 return {p10:A.p10,median:A.median,p90:A.p90,mean:A.mean,sceneMedian:A.scene.median,sceneP95:A.scene.p95,autoEV:A.autoEV,contrast:A.contrast,profile:A.dim>.4?'dim':A.bright>.3?'bright':A.backlight>.35?'backlit':'balanced',neckAvailable:neck.available,neckReason:neck.reason,neckGap};
}
function renderAutoLight(c,W,H,face){
 const cfg=face.settings.autolight;if(!cfg||cfg.enabled===false)return;const intensity=clamp(Number(cfg.intensity)||0,0,100)/100;if(intensity===0)return;
 const A=v45AutoAnalysis(face);if(!A)return;const exposure=clamp(Number(cfg.exposure)||0,-50,50)/100,shadow=clamp(Number(cfg.shadows??50),0,100)/100,highlight=clamp(Number(cfg.highlights??50),0,100)/100,balance=clamp(Number(cfg.balance??50),0,100)/100,neck=cfg.neck===true&&autoLightNeckAvailability(face,W,H).available;
 const neckStrength=clamp(Number(cfg.neckBalance??60),0,100)/100*intensity,neckSample=neck&&neckStrength>0?v45AutoNeckSample(face,A):null;
 const map=newCanvas(A.sw,A.sh),m=map.getContext('2d'),data=m.createImageData(A.sw,A.sh),gain=Math.pow(2,A.autoEV+exposure),pivot=clamp(A.median*.82,35,165),knee=clamp(A.p90-10,160,228);
 // Face and neck brightness/colour after the shared curve, measured so the neck can be balanced against the face.
 const histF=neckSample?new Float32Array(256):null,histN=neckSample?new Float32Array(256):null,sumF=[0,0,0],sumN=[0,0,0],adj=[0,0,0];let nF=0,nN=0;
 for(let i=0;i<A.Y.length;i++){
  const k=i*4,Y=A.Y[i],low=A.wide[i],shadowWeight=1-v45AutoSmooth(pivot*.25,pivot,low),highlightWeight=v45AutoSmooth(knee,252,low),protectNoise=v45AutoSmooth(4,26,Y);
  const lift=shadowWeight*(3+A.dim*11+A.backlight*7)*shadow*protectNoise,recover=highlightWeight*(5+A.bright*14)*highlight,local=clamp(A.mid[i]-low,-22,22)*A.contrast;
  const curve=lift-recover+local;
  for(let ch=0;ch<3;ch++){const original=A.rgba[k+ch],white=original*(A.scene.gains[ch]-1)*balance*.70,delta=clamp((original*(gain-1)+curve+white)*intensity,-31,31);data.data[k+ch]=Math.round(128+delta*4);adj[ch]=original+delta;}data.data[k+3]=255;
  if(neckSample){
   const solid=A.faceAlpha[k+3]>190,inFace=solid&&A.faceRef[i]>.5,inNeck=!solid&&neckSample[i]>.6;
   if(inFace||inNeck){const yy=adj[0]*.2126+adj[1]*.7152+adj[2]*.0722;if(yy>30&&yy<248){const bin=Math.round(yy);if(inFace){histF[bin]++;nF++;sumF[0]+=adj[0];sumF[1]+=adj[1];sumF[2]+=adj[2];}else{histN[bin]++;nN++;sumN[0]+=adj[0];sumN[1]+=adj[1];sumN[2]+=adj[2];}}}
  }
 }
 const balanceNeck=neckSample&&nF>=80&&nN>=80?v45AutoNeckBalance(histF,histN,sumF,nF,sumN,nN,neckStrength):null;
 m.putImageData(data,0,0);const sx=W/state.width,sy=H/state.height,box={x0:Math.max(0,Math.floor(A.box.x0*sx)),y0:Math.max(0,Math.floor(A.box.y0*sy)),x1:Math.min(W,Math.ceil(A.box.x1*sx)),y1:Math.min(H,Math.ceil(A.box.y1*sy))},bw=box.x1-box.x0,bh=box.y1-box.y0,strip=Math.max(16,Math.min(96,Math.floor(400000/Math.max(1,bw))));
 for(let row=0;row<bh;row+=strip){const h=Math.min(strip,bh-row),tile=newCanvas(bw,h),t=tile.getContext('2d',{willReadFrequently:true});t.drawImage(map,0,-row,bw,bh);const delta=t.getImageData(0,0,bw,h).data,faceTile=skinMaskTile(face,W,H,box.y0+row,h,'face',box.x0,bw),neckTile=neck?autoLightNeckMaskTile(face,W,H,box.y0+row,h,box.x0,bw):null,raw=c.getImageData(box.x0,box.y0+row,bw,h),pixels=raw.data;
  for(let k=0;k<pixels.length;k+=4){const af=faceTile[k+3]/255,an=neckTile?neckTile[k+3]/255:0,a=Math.max(af,an);if(a<.01)continue;for(let ch=0;ch<3;ch++)pixels[k+ch]=clamp(pixels[k+ch]+(delta[k+ch]-128)/4*a,0,255);
   // Neck-only balance; fades to zero at the jaw so the face itself is never touched.
   const w=an*(1-af*.9);if(balanceNeck&&w>.01)for(let ch=0;ch<3;ch++){const g=balanceNeck.gain[ch],v=pixels[k+ch],hold=g>1?1-v45AutoSmooth(205,252,v):1;pixels[k+ch]=clamp(v*(1+(g-1)*w*hold),0,255);}
  }c.putImageData(raw,box.x0,box.y0+row);
 }
}
// END V4.5 AUTOMATIC SKIN LIGHTING

// BEGIN V4.20 POST-MAKEUP SKIN HARMONY
// Use the finished lower-face skin as reference. Transfer its broad colour
// change to AI-confirmed exposed skin, never its blush, specular patches or blur.
const skinHarmonyCache=new WeakMap();
function skinHarmonyGeometry(face){
 if(!face)return {available:false,reason:'Nhận diện và chọn khuôn mặt trước khi dung hòa.'};
 if(state.faces.length!==1)return {available:false,reason:'Dung hòa da lộ dùng cho ảnh một người để tránh cân nhầm da của người khác.'};
 if(!state.img||!state.skinSeg?.all)return {available:false,reason:'Cần nhận diện AI và phân vùng da trước khi cân cổ, vai và da lộ.'};
 const key=JSON.stringify([face.landmarks,face.geometry,face.regionEdits,face.skinEdits]),old=skinHarmonyCache.get(face);
 if(old?.key===key&&old.image===state.img&&old.seg===state.skinSeg)return old;
 const scale=Math.min(1,480/Math.max(state.width,state.height)),w=Math.max(2,Math.round(state.width*scale)),h=Math.max(2,Math.round(state.height*scale)),n=w*h,G=autoLightNeckGeometry(face,w,h);
 if(!G)return {available:false,reason:'Chưa xác định được đường hàm để cân sắc da.'};
 const canvas=newCanvas(w,h),m=canvas.getContext('2d',{willReadFrequently:true});m.drawImage(state.skinSeg.all,0,0,w,h);
 m.globalCompositeOperation='destination-out';if(state.skinSeg.protection)m.drawImage(state.skinSeg.protection,0,0,w,h);
 m.beginPath();pathSmoothClosed(m,faceRegionPoints(face,w,h));m.fillStyle='#fff';m.fill();m.lineWidth=Math.max(.5,G.fw*.012);m.strokeStyle='#fff';m.stroke();m.globalCompositeOperation='source-over';
 const rgba=m.getImageData(0,0,w,h),body=new Float32Array(n);for(let i=0;i<n;i++)body[i]=rgba.data[i*4+3]/255;
 const soft=skinFinishBlur(body,w,h,Math.max(1,G.fw*.006)),refCanvas=newCanvas(w,h),r=refCanvas.getContext('2d',{willReadFrequently:true});paintFinishMaskInto(r,face,w,h,0,0);const skin=r.getImageData(0,0,w,h).data,ref=new Float32Array(n),neck=new Float32Array(n);
 let faceCount=0,bodyCount=0,neckCount=0,x0=w,y0=h,x1=0,y1=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,k=i*4,a=Math.min(body[i],soft[i]);body[i]=a;rgba.data[k+3]=Math.round(a*255);
  if(a>.02){bodyCount+=a;neck[i]=a*v45AutoNeckWeight(G,x+.5,y+.5);neckCount+=neck[i];x0=Math.min(x0,x);x1=Math.max(x1,x+1);y0=Math.min(y0,y);y1=Math.max(y1,y+1);}
  const q=toF(G.F,{x:x+.5,y:y+.5}),up=(q.s-G.jawS(q.t))/G.fw,side=Math.abs(q.t-G.centerT)/G.fw;
  ref[i]=skin[k+3]/255*v45AutoSmooth(.02,.07,up)*(1-v45AutoSmooth(.28,.40,up))*(1-v45AutoSmooth(.37,.46,side));faceCount+=ref[i];
 }
 m.putImageData(rgba,0,0);
 const available=faceCount>=6&&bodyCount>=Math.max(8,faceCount*.08),result={key,image:state.img,seg:state.skinSeg,w,h,body,ref,neck,useNeck:neckCount>=6,mask:canvas,box:{x0,y0,x1,y1},available,reason:available?'Cân da cổ, vai và da lộ theo makeup; giữ nguyên màu mắt, môi, má và vân da.':'Không thấy đủ cổ hoặc da lộ ngoài mặt để dung hòa.'};
 keepCanvas(result.mask);skinHarmonyCache.set(face,result);return result;
}
function skinHarmonyReference(source,current,weights){
 const hist=new Float32Array(256);for(let i=0;i<weights.length;i++){const k=i*4,Y=source[k]*.2126+source[k+1]*.7152+source[k+2]*.0722;if(weights[i]>.01&&Y>25&&Y<235)hist[Math.round(Y)]+=weights[i];}
 const lo=v45AutoPercentile(hist,.18),hi=v45AutoPercentile(hist,.78),from=[0,0,0],to=[0,0,0];let count=0;
 for(let i=0;i<weights.length;i++){
  const k=i*4,a=weights[i],Y=source[k]*.2126+source[k+1]*.7152+source[k+2]*.0722,L=current[k]*.2126+current[k+1]*.7152+current[k+2]*.0722;
  if(a<=.01||Y<lo||Y>hi||Y<=25||L<20||L>238)continue;
  // Reject newly pink blush and bright reflection from the neutral reference.
  const pink=(current[k]-current[k+1])-(source[k]-source[k+1]);if(pink>14||L-Y>55)continue;
  for(let ch=0;ch<3;ch++){from[ch]+=source[k+ch]*a;to[ch]+=current[k+ch]*a;}count+=a;
 }
 if(count<3)return null;return {from:from.map(x=>x/count),to:to.map(x=>x/count),count};
}
function skinHarmonyGains(source,current,A){
 const face=skinHarmonyReference(source,current,A.ref),body=skinHarmonyReference(source,current,A.useNeck?A.neck:A.body);if(!face||!body)return null;
 const luminance=rgb=>rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722,Yf=luminance(face.from),Yb=luminance(body.from),baseline=.15*clamp(Math.log((Yf*.94+20)/(Yb+20)),-.35,.40);
 const gain=face.from.map((value,ch)=>{
  const makeup=Math.log((face.to[ch]+20)/(value+20))-Math.log((body.to[ch]+20)/(body.from[ch]+20));
  const chroma=.25*Math.log(clamp((value+20)/(Yf+20)/((body.from[ch]+20)/(Yb+20)),.88,1.12));
  return Math.exp(clamp(makeup+baseline+chroma,Math.log(.80),Math.log(1.30)));
 });
 return gain;
}
function renderSkinHarmony(c,W,H,face){
 const cfg=face.settings.finish,q=clamp(Number(cfg?.harmonize)||0,0,100)/100;if(!q||cfg.enabled===false)return;
 const A=skinHarmonyGeometry(face);if(!A.available)return;
 const source=newCanvas(A.w,A.h),s=source.getContext('2d',{willReadFrequently:true});s.drawImage(renderBaseImage(W,H).img,0,0,A.w,A.h);const original=s.getImageData(0,0,A.w,A.h).data;
 s.clearRect(0,0,A.w,A.h);s.drawImage(c.canvas,0,0,A.w,A.h);const current=s.getImageData(0,0,A.w,A.h).data,gains=skinHarmonyGains(original,current,A);if(!gains)return;
 const gain=gains.map(g=>Math.pow(g,q)),box={x0:Math.max(0,Math.floor(A.box.x0/A.w*W)),y0:Math.max(0,Math.floor(A.box.y0/A.h*H)),x1:Math.min(W,Math.ceil(A.box.x1/A.w*W)),y1:Math.min(H,Math.ceil(A.box.y1/A.h*H))},bw=box.x1-box.x0,bh=box.y1-box.y0;if(bw<1||bh<1)return;
 const strip=Math.max(16,Math.min(96,Math.floor(400000/bw)));
 for(let row=0;row<bh;row+=strip){
  const h=Math.min(strip,bh-row),mask=newCanvas(bw,h),m=mask.getContext('2d',{willReadFrequently:true});m.drawImage(A.mask,-box.x0,-box.y0-row,W,H);
  m.globalCompositeOperation='destination-in';m.drawImage(state.skinSeg.all,-box.x0,-box.y0-row,W,H);
  if(state.skinSeg.protection){m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.protection,-box.x0,-box.y0-row,W,H);}m.globalCompositeOperation='source-over';
  // Re-cut the original face contour at export resolution: interpolation of
  // the analysis mask cannot spill correction onto the finished face.
  m.save();m.translate(-box.x0,-box.y0-row);m.globalCompositeOperation='destination-out';m.beginPath();pathSmoothClosed(m,faceRegionPoints(face,W,H));m.fillStyle='#fff';m.fill();m.restore();
  const alpha=m.getImageData(0,0,bw,h).data,image=c.getImageData(box.x0,box.y0+row,bw,h),pixels=image.data;
  for(let k=0;k<pixels.length;k+=4){const a=alpha[k+3]/255;if(a<.02)continue;const Y=pixels[k]*.2126+pixels[k+1]*.7152+pixels[k+2]*.0722,hold=v45AutoSmooth(8,30,Y)*(1-v45AutoSmooth(215,252,Y)*.85)*a;
   for(let ch=0;ch<3;ch++){const value=pixels[k+ch],delta=(value+16)*(gain[ch]-1)*hold,room=delta>0?Math.max(0,254-value):Math.max(0,value-1),shoulder=room/(room+Math.abs(delta)+1e-9);pixels[k+ch]=clamp(value+delta*shoulder,0,255);}
  }c.putImageData(image,box.x0,box.y0+row);
 }
}
function renderSkinHarmonyControls(){
 const button=$('btnHarmonizeSkin');if(!button)return;const f=selectedFace(),cfg=f?.settings?.finish,A=skinHarmonyGeometry(f),active=cfg?.enabled!==false&&(cfg?.harmonize||0)>0;
 button.disabled=!A.available||state.busy||state.loading||workSessionBusy;button.setAttribute('aria-pressed',String(active));button.textContent=active?'✓ Đang dung hòa · Bấm để tắt':'Dung hòa với cổ & da còn lại';
 $('skinHarmonyRangeRow').hidden=!active;$('skinHarmonyStrength').value=cfg?.harmonize||65;$('skinHarmonyValue').textContent=(cfg?.harmonize||0)+'%';$('skinHarmonyStatus').textContent=A.reason;
}
// END V4.20 POST-MAKEUP SKIN HARMONY

// V4.70 "Hoà trộn makeup vào da": the last step a makeup artist does – buff every edge into the skin and let the
// colours talk to each other. On face skin only (eyes + lash band, brows, lips stay crisp):
//  1. the colour each layer added is softened at a small radius, so blush / contour / highlight borders melt;
//  2. where a little colour is missing next to a lot (cheek → cheekbone → temple → outer eye), the neighbourhood
//     colour is pulled in, so blush, eyeshadow and skin read as one family of tones;
//  3. a part of the light change (contour / highlight) is softened too, keeping the skin texture of the photo.
function renderMakeupBlend(c,W,H,face){
 const s=face.settings,cfg=s.finish||{},amt=clamp(Number(cfg.blend??60)/100,0,1);if(!(amt>0)||!state.img)return;
 if(!['blush','contour','highlight','shadow','foundation','concealer','skintone','primer','colorcorrect','cushion','powder','finish','gloss','skinlight','beautymarks'].some(t=>layerEnabled(s,t)))return;
 const b=faceBounds(face.landmarks),fw=faceSizePx(face,W,H).w;
 const x=clamp(Math.floor(b.l*W-fw*.15),0,W),y=clamp(Math.floor(b.t*H-fw*.25),0,H),w=clamp(Math.ceil(b.r*W+fw*.15),0,W)-x,h=clamp(Math.ceil(b.b*H+fw*.08),0,H)-y;if(w<8||h<8)return;
 // work grid (≤700 px) for the result, and a coarser grid (≤300 px) for the wide blurs
 const ws=Math.min(1,700/Math.max(w,h)),ww=Math.max(4,Math.round(w*ws)),wh=Math.max(4,Math.round(h*ws)),N=ww*wh,fwW=fw*ws;
 const grab=(src,sx,sy,sw0,sh0,tw,th)=>{const t=newCanvas(tw,th).getContext('2d',{willReadFrequently:true});t.drawImage(src,sx,sy,sw0,sh0,0,0,tw,th);return t.getImageData(0,0,tw,th).data;};
 const mk=newCanvas(ww,wh),mc=mk.getContext('2d',{willReadFrequently:true});mc.scale(ws,ws);paintSkinMaskInto(mc,face,W,H,x,y,'face');
 mc.translate(-x,-y);mc.globalCompositeOperation='destination-out';mc.fillStyle='#fff';mc.strokeStyle='#fff';mc.lineJoin='round';mc.lineCap='round';
 for(const [ids,pad] of [[EYE_LEFT,.15],[EYE_RIGHT,.15],[LIP_OUT,.035],[BROWS.left.top.concat(BROWS.left.bottom),.05],[BROWS.right.top.concat(BROWS.right.bottom),.05]]){mc.beginPath();pathPoly(mc,points(face,ids,W,H));mc.closePath();mc.fill();mc.lineWidth=fw*pad;mc.stroke();}
 const A=cosmeticBlurTile(mk,0,0,ww,wh,Math.max(.8,fwW*.012),true);
 const RB=renderBaseImage(W,H),cd=grab(c.canvas,x,y,w,h,ww,wh),od=grab(RB.img,x*RB.kx,y*RB.ky,w*RB.kx,h*RB.ky,ww,wh);
 const sc=Math.min(1,300/Math.max(ww,wh)),sw=Math.max(4,Math.round(ww*sc)),sh=Math.max(4,Math.round(wh*sc)),n=sw*sh,fs=fwW*sc;
 const cs=grab(mk,0,0,ww,wh,sw,sh),cc=grab(c.canvas,x,y,w,h,sw,sh),oc=grab(RB.img,x*RB.kx,y*RB.ky,w*RB.kx,h*RB.ky,sw,sh);
 const m=new Float32Array(n),dY=new Float32Array(n),dR=new Float32Array(n),dG=new Float32Array(n),dB=new Float32Array(n);
 for(let i=0;i<n;i++){const k=i*4,a=cs[k+3]/255,r=cc[k]-oc[k],g=cc[k+1]-oc[k+1],bb=cc[k+2]-oc[k+2],yy=.2126*r+.7152*g+.0722*bb;m[i]=a;dY[i]=yy*a;dR[i]=(r-yy)*a;dG[i]=(g-yy)*a;dB[i]=(bb-yy)*a;}
 const r1=Math.max(1,fs*.035),r2=Math.max(2,fs*.12),den1=skinFinishBlur(m,sw,sh,r1),den2=skinFinishBlur(m,sw,sh,r2);
 const nb=(arr,r,den)=>{const o=skinFinishBlur(arr,sw,sh,r);for(let i=0;i<n;i++)o[i]=den[i]>.03?o[i]/den[i]:0;return o;};
 const F=[nb(dY,r1,den1),nb(dR,r1,den1),nb(dG,r1,den1),nb(dB,r1,den1),nb(dR,r2,den2),nb(dG,r2,den2),nb(dB,r2,den2)];
 // per work-pixel correction, written as an offset-encoded image and stretched onto the photo in one draw
 const corr=new ImageData(ww,wh),cdat=corr.data,ix0=new Int32Array(ww),ix1=new Int32Array(ww),itx=new Float32Array(ww);
 for(let px=0;px<ww;px++){const fx=clamp((px+.5)*sc-.5,0,sw-1);ix0[px]=Math.floor(fx);ix1[px]=Math.min(sw-1,ix0[px]+1);itx[px]=fx-ix0[px];}
 const v=new Float32Array(7);
 for(let py=0;py<wh;py++){const fy=clamp((py+.5)*sc-.5,0,sh-1),y0=Math.floor(fy),y1=Math.min(sh-1,y0+1),ty=fy-y0;
  for(let px=0;px<ww;px++){const k=(py*ww+px)*4;cdat[k]=cdat[k+1]=cdat[k+2]=128;cdat[k+3]=255;const a=A[k+3]/255*amt;if(a<.01)continue;
   const a00=y0*sw+ix0[px],a01=y0*sw+ix1[px],a10=y1*sw+ix0[px],a11=y1*sw+ix1[px],tx=itx[px];
   for(let q=0;q<7;q++){const f=F[q];v[q]=(f[a00]*(1-tx)+f[a01]*tx)*(1-ty)+(f[a10]*(1-tx)+f[a11]*tx)*ty;}
   const r=cd[k]-od[k],g=cd[k+1]-od[k+1],bb=cd[k+2]-od[k+2],yy=.2126*r+.7152*g+.0722*bb;let cr=r-yy,cg=g-yy,cb=bb-yy;
   const dy=a*.32*(v[0]-yy);cr+=a*.70*(v[1]-cr);cg+=a*.70*(v[2]-cg);cb+=a*.70*(v[3]-cb);
   const m1=Math.hypot(cr,cg,cb),m2=Math.hypot(v[4],v[5],v[6]),t=.48*a*clamp(1-m1/(m2+.6),0,1);cr+=t*(v[4]-cr);cg+=t*(v[5]-cg);cb+=t*(v[6]-cb);
   cdat[k]=clamp(128+(yy+dy+cr)-r,0,255);cdat[k+1]=clamp(128+(yy+dy+cg)-g,0,255);cdat[k+2]=clamp(128+(yy+dy+cb)-bb,0,255);}}
 const cv=newCanvas(ww,wh);cv.getContext('2d').putImageData(corr,0,0);
 const up=newCanvas(w,h),uc=up.getContext('2d',{willReadFrequently:true});uc.imageSmoothingEnabled=true;uc.imageSmoothingQuality='high';uc.drawImage(cv,0,0,w,h);
 const U=uc.getImageData(0,0,w,h).data,img=c.getImageData(x,y,w,h),d=img.data;
 for(let k=0;k<d.length;k+=4){const er=U[k]-128,eg=U[k+1]-128,eb=U[k+2]-128;if(er===0&&eg===0&&eb===0)continue;d[k]=clamp(d[k]+er,0,255);d[k+1]=clamp(d[k+1]+eg,0,255);d[k+2]=clamp(d[k+2]+eb,0,255);}
 c.putImageData(img,x,y);
}
const GLOSSY_SPEC=[255,252,247];
// V4.85 "Bóng loáng" – the glassy, wet finish of a K-beauty doll look, drawn after every layer and the blend:
//  1. specular dots on the high points (nose tip, bridge, cheekbone tops, cupid's bow, chin, centre forehead), sized by
//     the face, weaker on the shadow side and on the far cheek of a turned face, and broken up by the skin's own
//     texture so they read as light on skin, not paint;
//  2. a wet sheen with fine glitter on the top of the cheeks;
//  3. a clear jelly coat on the lips;
//  4. catchlights and a lighter lower iris – the "wet", sparkling eye;
//  5. "Hào quang sáng mềm" (bloom): the bright parts of the face glow softly, like a soft-focus filter.
function glossyLevels(s){const g=s?.gloss;if(!g||g.enabled===false)return {glossy:0,bloom:0};return {glossy:clamp(Number(g.glossy)||0,0,100)/100,bloom:clamp(Number(g.bloom)||0,0,100)/100};}
function glossyHash(i,k,seed){const x=Math.sin(i*12.9898+k*78.233+seed*.7319)*43758.5453;return x-Math.floor(x);}
function glossyGrab(src,sx,sy,sw,sh,w,h){const t=newCanvas(w,h).getContext('2d',{willReadFrequently:true});t.imageSmoothingQuality='high';t.drawImage(src,sx,sy,sw,sh,0,0,w,h);return t.getImageData(0,0,w,h).data;}
function renderGlossyFinish(c,W,H,face){
 const {glossy,bloom:bloom0}=glossyLevels(face.settings),G0=face.settings.gloss,kSkin=glossyPart(G0,'glossySkin'),kGlitter=glossyPart(G0,'glossyGlitter'),kEyes=glossyPart(G0,'glossyEyes'),lips=glossyPart(G0,'glossyLips'),bloom=bloom0*glossyPart(G0,'glossyHalo');
 if(!(glossy>0||bloom>0)||!state.img)return;
 const lm=face.landmarks,P=i=>hasNum(lm[i])?pxy(lm[i],W,H):null;
 // light side from the photo: the brighter cheek
 let lightX=-1;{const a=P(50),b=P(280),fw=faceSizePx(face,W,H).w;if(a&&b){const y=p=>{const r=Math.max(2,fw*.04),d=glossyGrab(state.img,(p.x-r)/W*state.width,(p.y-r)/H*state.height,2*r/W*state.width,2*r/H*state.height,4,4);let t=0;for(let k=0;k<64;k+=4)t+=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;return t/16;};lightX=y(a)>=y(b)?(a.x<b.x?-1:1):(a.x<b.x?1:-1);}}
 if(glossy>0){if(kSkin>0||kGlitter>0)glossySkin(c,W,H,face,glossy,kSkin,kGlitter);if(lips==='jelly')glossyLips(c,W,H,face,glossy);if(kEyes>0)glossyEyes(c,W,H,face,glossy*kEyes,lightX);}
 if(bloom>0)glossyBloom(c,W,H,face,bloom);
}
function glossySkin(c,W,H,face,a,kSkin=1,kGlitter=1){
 const lm=face.landmarks,P=i=>hasNum(lm[i])?pxy(lm[i],W,H):null,fw=faceSizePx(face,W,H).w;if(!(fw>24))return;
 if([4,5,6,0,2,17,152,9,151,117,118,50,346,347,280,33,263,61,291].some(i=>!P(i)))return;
 const unit=(p,q)=>{const dx=q.x-p.x,dy=q.y-p.y,l=Math.hypot(dx,dy)||1;return {x:dx/l,y:dy/l};},ang=v=>Math.atan2(v.y,v.x);
 const nose=P(4),dA=Math.abs(nose.x-P(33).x),dB=Math.abs(P(263).x-nose.x),turn=clamp(Math.abs(dA-dB)/Math.max(1,dA+dB)*2.2,0,1),farA=dA<dB;
 const noseAx=ang(unit(P(6),P(4))),mouthAx=ang(unit(P(61),P(291)));
 // on a soft photo a reflection is soft too: every spot widens by the photo's own blur
 const sig=photoMatchBlur(face,W,1.6),spots=[],spot=(p,rx,ry,angle,k)=>{k*=kSkin;if(k>.01)spots.push({p,rx:Math.hypot(Math.max(.8,rx*fw),sig),ry:Math.hypot(Math.max(.6,ry*fw),sig),angle,k});};
 spot(pair(P(4),P(5),.32),.022,.017,noseAx,1);                // nose tip: a small hard dot
 spot(pair(P(6),P(4),.56),.050,.010,noseAx,.55);              // lower bridge: a thin line along the nose
 const cheeks=[];
 for(const [ids,far] of [[[117,118,50],farA],[[346,347,280],!farA]]){
  const top=pair(pair(P(ids[0]),P(ids[1]),.5),P(ids[2]),.12),sign=P(ids[0]).x<nose.x?1:-1,k=far?1-.65*turn:1,an=mouthAx+sign*.38;
  spot(top,.042,.017,an,.62*k);                                // cheekbone top: a slanted streak
  spot(pair(top,P(ids[2]),.30),.100,.056,an,.15*k);            // wet sheen over the top of the cheek
  cheeks.push({c:pair(top,P(ids[2]),.38),an,k});
 }
 spot(pair(P(0),P(2),.22),.026,.007,mouthAx,.40);             // cupid's bow
 spot(pair(P(17),P(152),.55),.028,.018,mouthAx,.42);           // chin
 spot(pair(P(9),P(151),.6),.060,.026,mouthAx,.16);             // centre forehead, broad and soft
 const b=faceBounds(lm),x=clamp(Math.floor(b.l*W-fw*.04),0,W),y=clamp(Math.floor(b.t*H-fw*.06),0,H),w=clamp(Math.ceil(b.r*W+fw*.04),0,W)-x,h=clamp(Math.ceil(b.b*H+fw*.02),0,H)-y;if(w<8||h<8)return;
 // skin only: lips and eyes are cut out
 const mk=newCanvas(w,h),mc=mk.getContext('2d',{willReadFrequently:true});paintSkinMaskInto(mc,face,W,H,x,y,'face');
 mc.save();mc.translate(-x,-y);mc.globalCompositeOperation='destination-out';mc.fillStyle='#fff';mc.strokeStyle='#fff';mc.lineJoin='round';
 for(const [ids,pad] of [[LIP_OUT,.012],[EYE_LEFT,.05],[EYE_RIGHT,.05]]){mc.beginPath();pathPoly(mc,points(face,ids,W,H));mc.closePath();mc.fill();mc.lineWidth=fw*pad;mc.stroke();}
 mc.restore();const M=mc.getImageData(0,0,w,h).data;
 const raw=c.getImageData(x,y,w,h),d=raw.data,blurY=glossyGrab(blurredCanvas(c.canvas,Math.max(.8,fw*.007),x,y,w,h),0,0,w,h,w,h);
 // the photo's light is only measured, so it is read at a small size (keeps a full-size export light on memory)
 const os=Math.min(1,360/Math.max(w,h)),ow=Math.max(2,Math.round(w*os)),oh=Math.max(2,Math.round(h*os)),o=glossyGrab(state.img,x/W*state.width,y/H*state.height,w/W*state.width,h/H*state.height,ow,oh);
 const oY=(i,j)=>{const k=(j*ow+i)*4;return o[k]*.2126+o[k+1]*.7152+o[k+2]*.0722;},onSkin=(i,j)=>M[(Math.min(h-1,Math.floor((j+.5)/os))*w+Math.min(w-1,Math.floor((i+.5)/os)))*4+3];
 // reference light: the bright part of the face skin in the photo
 const ys=[];for(let j=0;j<oh;j+=2)for(let i=0;i<ow;i+=2)if(onSkin(i,j)>160)ys.push(oY(i,j));ys.sort((p,q)=>p-q);const ref=Math.max(50,ys.length?ys[Math.floor(ys.length*.8)]:150);
 const localY=(p,r)=>{let t=0,n=0;const i0=Math.floor((p.x-r-x)*os),i1=Math.ceil((p.x+r-x)*os),j0=Math.floor((p.y-r-y)*os),j1=Math.ceil((p.y+r-y)*os);for(let j=Math.max(0,j0);j<=Math.min(oh-1,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(ow-1,i1);i++){if(onSkin(i,j)<128)continue;t+=oY(i,j);n++;}return n?t/n:ref*.8;};
 const S=new Float32Array(w*h);
 for(const q of spots){
  const gate=clamp(localY(q.p,Math.max(q.rx,q.ry))/ref*1.15,.35,1.1),ca=Math.cos(q.angle),sa=Math.sin(q.angle),R=Math.max(q.rx,q.ry)*2.3;
  const x0=Math.max(0,Math.floor(q.p.x-R-x)),x1=Math.min(w-1,Math.ceil(q.p.x+R-x)),y0=Math.max(0,Math.floor(q.p.y-R-y)),y1=Math.min(h-1,Math.ceil(q.p.y+R-y));
  for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++){const dx=xx+x+.5-q.p.x,dy=yy+y+.5-q.p.y,u=(dx*ca+dy*sa)/q.rx,v=(-dx*sa+dy*ca)/q.ry,d2=u*u+v*v;if(d2>5.3)continue;S[yy*w+xx]+=q.k*gate*(.80*Math.exp(-d2*2.2)+.28*Math.exp(-d2*.6));}
 }
 // fine glitter on the cheeks: a few bright specks among many faint ones, deterministic per face
 const GA=new Float32Array(w*h),GC=new Uint8Array(w*h),pal=[[255,255,255],[255,242,222],[255,222,234],[232,242,255]];
 if(kGlitter>0)cheeks.forEach((ch,ci)=>{const n=Math.round((16+44*a)*ch.k),ca=Math.cos(ch.an),sa=Math.sin(ch.an),gate=clamp(localY(ch.c,fw*.05)/ref*1.1,.45,1.05);
  for(let i=0;i<n;i++){const r1=Math.sqrt(glossyHash(i,1,ci+3)),th=glossyHash(i,2,ci+3)*Math.PI*2,u=Math.cos(th)*r1*fw*.095,v=Math.sin(th)*r1*fw*.062,px=ch.c.x+u*ca-v*sa,py=ch.c.y+u*sa+v*ca,big=glossyHash(i,3,ci+3);
   const rad=Math.max(.55,fw*(.0016+.0034*big*big)),amp=(.25+.75*Math.pow(glossyHash(i,4,ci+3),1.6))*(1-.55*r1*r1)*gate,col=Math.floor(glossyHash(i,5,ci+3)*3.2)%4,R=rad*2.2;
   for(let yy=Math.max(0,Math.floor(py-R-y));yy<=Math.min(h-1,Math.ceil(py+R-y));yy++)for(let xx=Math.max(0,Math.floor(px-R-x));xx<=Math.min(w-1,Math.ceil(px+R-x));xx++){const dd=Math.hypot(xx+x+.5-px,yy+y+.5-py)/rad,g=amp*Math.exp(-dd*dd*1.6);const j=yy*w+xx;if(g>GA[j]){GA[j]=g;GC[j]=col;}}}
 });
 const spec=GLOSSY_SPEC;
 for(let i=0,k=0;i<w*h;i++,k+=4){const m=M[k+3]/255;if(m<.01)continue;const s0=S[i],g0=GA[i];if(s0<.002&&g0<.01)continue;
  if(s0>=.002){const Y=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722,Yb=blurY[k]*.2126+blurY[k+1]*.7152+blurY[k+2]*.0722,tex=clamp(1+(Y-Yb)/24,.3,1.9);
   const al=Math.min(.86,1-Math.exp(-s0*a*1.5*tex))*m;d[k]+=(spec[0]-d[k])*al;d[k+1]+=(spec[1]-d[k+1])*al;d[k+2]+=(spec[2]-d[k+2])*al;}
  if(g0>=.01){const al=Math.min(.95,g0*(.45+.75*a)*kGlitter)*m,col=pal[GC[i]];d[k]+=(col[0]-d[k])*al;d[k+1]+=(col[1]-d[k+1])*al;d[k+2]+=(col[2]-d[k+2])*al;}
 }
 c.putImageData(raw,x,y);
}
// jelly lips: a clear glassy coat over whatever lip colour is there (less on a lipstick that is already glossy)
function glossyLips(c,W,H,face,a){
 const G=v4LipGeometry(face,W,H);if(!G)return;const lip=face.settings.lip||{},own=lip.enabled!==false&&Number(lip.intensity)>0&&LIP_SHINE(lip)?clamp(Number(lip.gloss??28)/100,0,1):0;
 renderLipClearcoat(c,W,H,face,{gloss:100,glossCoat:Math.round(68+30*a),glossRoughness:Math.round(clamp(30-24*a,4,30)),intensity:Math.round(100*Math.min(1,a*1.1)*(1-.45*own))},G,'gloss','glass');
}
// wet eyes: a catchlight high in the iris on the light side (the photo's own one is sharpened when it has one),
// a small second sparkle opposite it, and a light lower iris as if light passes through a clear lens
function glossyEyes(c,W,H,face,a,lightX){
 for(const side of ['left','right']){
  const G=eyeGeometry(face,side,W,H);if(!G)continue;const I=irisGeometry(face,side,W,H,G),r=I.r;if(!(r>2.5))continue;const up={x:G.ux,y:G.uy};if(!Number.isFinite(up.x)||!Number.isFinite(up.y))continue;
  const pad=Math.ceil(r*1.25+3),x=clamp(Math.floor(I.c.x-pad),0,W),y=clamp(Math.floor(I.c.y-pad),0,H),w=clamp(Math.ceil(I.c.x+pad),0,W)-x,h=clamp(Math.ceil(I.c.y+pad),0,H)-y;if(w<4||h<4)continue;
  const mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true});m.translate(-x,-y);m.beginPath();pathPoly(m,I.ring);m.fillStyle='#fff';m.fill();m.setTransform(1,0,0,1,0,0);
  if(state.skinSeg?.protection){m.globalCompositeOperation='destination-out';m.drawImage(state.skinSeg.hair||state.skinSeg.protection,-x,-y,W,H);m.globalCompositeOperation='source-over';}
  const open=cosmeticBlurTile(mk,0,0,w,h,Math.max(.5,photoMatchBlur(face,W,.7)),true),raw=c.getImageData(x,y,w,h),d=raw.data,o=glossyGrab(state.img,x/W*state.width,y/H*state.height,w/W*state.width,h/H*state.height,w,h);
  const vis=(px,py)=>{const i=Math.round(px-x),j=Math.round(py-y);return i<0||j<0||i>=w||j>=h?0:open[(j*w+i)*4+3]/255;};
  // the photo's own catchlight
  let best=null,bestY=0;const ys=[];for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=(j*w+i)*4;if(open[k+3]<200)continue;const dd=Math.hypot(x+i+.5-I.c.x,y+j+.5-I.c.y);if(dd>r*.92)continue;const Y=o[k]*.2126+o[k+1]*.7152+o[k+2]*.0722;ys.push(Y);if(Y>bestY){bestY=Y;best={x:x+i+.5,y:y+j+.5};}}
  if(ys.length<6)continue;ys.sort((p,q)=>p-q);const irisY=ys[Math.floor(ys.length*.5)];
  let main=best&&bestY>irisY+55?best:null,own=!!main;
  if(!main){for(const t of [.36,.26,.14,.02,-.1]){const p={x:I.c.x+lightX*r*.30+up.x*r*t,y:I.c.y+up.y*r*t};if(vis(p.x,p.y)>.6){main=p;break;}}}
  if(!main)continue;
  const dx0=main.x-I.c.x,dy0=main.y-I.c.y,second={x:I.c.x-dx0*.62-up.x*r*.10,y:I.c.y-dy0*.62-up.y*r*.10};
  const dots=[[main,r*(own?.10:.15),own?.55:.92],[second,r*.06,.55]];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const k=(j*w+i)*4,v=open[k+3]/255;if(v<.01)continue;const px=x+i+.5,py=y+j+.5,dx=px-I.c.x,dy=py-I.c.y,q=Math.hypot(dx,dy)/r;if(q>1.02)continue;
   // lower iris glow
   const down=-(dx*up.x+dy*up.y)/r,glow=clamp((down-.02)/.5,0,1)*clamp((q-.32)/.18,0,1)*clamp((.98-q)/.14,0,1)*.42*a*v;
   if(glow>.004)for(let ch=0;ch<3;ch++){const t=Math.min(255,d[k+ch]*1.42+(ch===0?22:ch===1?16:12));d[k+ch]+=(t-d[k+ch])*glow;}
   let sp=0;for(const [p,rad,amp]of dots){const dd=Math.hypot(px-p.x,py-p.y)/Math.max(.7,rad);if(dd<2.6)sp=Math.max(sp,amp*Math.exp(-dd*dd*1.4));}
   sp*=a*v;if(sp>.004){const al=Math.min(.96,sp*1.25);d[k]+=(255-d[k])*al;d[k+1]+=(255-d[k+1])*al;d[k+2]+=(252-d[k+2])*al;}
  }
  c.putImageData(raw,x,y);
 }
}
// soft bloom: the bright parts of the face (skin highlights, gloss, catchlights) glow softly into their surroundings
function glossyBloom(c,W,H,face,amt){
 const b=faceBounds(face.landmarks),fw=faceSizePx(face,W,H).w;if(!(fw>24))return;
 const x=clamp(Math.floor(b.l*W-fw*.32),0,W),y=clamp(Math.floor(b.t*H-fw*.42),0,H),w=clamp(Math.ceil(b.r*W+fw*.32),0,W)-x,h=clamp(Math.ceil(b.b*H+fw*.28),0,H)-y;if(w<8||h<8)return;
 const sc=Math.min(1,280/Math.max(w,h)),sw=Math.max(4,Math.round(w*sc)),sh=Math.max(4,Math.round(h*sc)),fs=fw*sc;
 const t=newCanvas(sw,sh),tc=t.getContext('2d',{willReadFrequently:true});tc.imageSmoothingQuality='high';tc.drawImage(c.canvas,x,y,w,h,0,0,sw,sh);const id=tc.getImageData(0,0,sw,sh),d=id.data;
 // threshold from the face itself: the brightest third of the face area
 const cx=(b.l+b.r)/2*W,cy=(b.t+b.b)/2*H,ex=(b.r-b.l)*W*.42,ey=(b.b-b.t)*H*.45,ys=[];
 for(let j=0;j<sh;j+=2)for(let i=0;i<sw;i+=2){const px=x+(i+.5)/sc,py=y+(j+.5)/sc;if(((px-cx)/ex)**2+((py-cy)/ey)**2>1)continue;const k=(j*sw+i)*4;ys.push(d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722);}
 if(ys.length<20)return;ys.sort((p,q)=>p-q);const thr=Math.min(235,ys[Math.floor(ys.length*.72)]),span=Math.max(28,Math.min(90,255-thr));
 for(let k=0;k<d.length;k+=4){const Y=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722,e=clamp((Y-thr)/span,0,1),g=e*e*(3-2*e);d[k]*=g;d[k+1]*=g;d[k+2]*=g;d[k+3]=255;}
 tc.putImageData(id,0,0);
 const near=blurredCanvas(t,Math.max(1,fs*.030)),far=blurredCanvas(t,Math.max(2,fs*.085));
 const out=newCanvas(sw,sh),oc=out.getContext('2d');oc.drawImage(near,0,0);oc.globalCompositeOperation='screen';oc.drawImage(far,0,0);
 // fade out towards the edge of the face area so the glow never shows as a box
 oc.globalCompositeOperation='destination-in';const gx=(cx-x)*sc,gy=(cy-y)*sc,R=Math.max(ex,ey)*sc*1.55;oc.save();oc.translate(gx,gy);oc.scale(ex/Math.max(ex,ey),ey/Math.max(ex,ey));
 const gr=oc.createRadialGradient(0,0,R*.35,0,0,R);gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(1,'rgba(0,0,0,0)');oc.fillStyle=gr;oc.fillRect(-R,-R,2*R,2*R);oc.restore();
 c.save();c.globalCompositeOperation='screen';c.globalAlpha=clamp(amt*.62,0,1);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(out,0,0,sw,sh,x,y,w,h);c.restore();
}
function renderMakeup(ctx,W,H){if(!state.faces.length)return;RENDER_TEMP.depth++;try{renderMakeupLayers(ctx,W,H);}finally{if(!--RENDER_TEMP.depth)releaseRenderCanvases();}}
const faceRenderCache=new WeakMap();let faceCacheIds=new WeakMap(),faceCacheNext=1;
function faceCacheObjId(o){if(!o)return 0;let id=faceCacheIds.get(o);if(!id){id=faceCacheNext++;faceCacheIds.set(o,id);}return id;}
function faceCacheRegion(f,W,H,tabs){
 const s=f.settings;
 // layers that may reach far beyond the face (whole-body tone, visible-skin light) are always redrawn
 if(tabs.includes('skintone')&&s.skintone.scope&&s.skintone.scope!=='face')return null;
 if(tabs.includes('skinlight')&&s.skinlight.scope&&s.skinlight.scope!=='face')return null;
 const b=faceBounds(f.landmarks),fw=(b.r-b.l)*W,fh=(b.b-b.t)*H;let x0=b.l*W-fw*.7,x1=b.r*W+fw*.7,y0=b.t*H-fh*.7,y1=b.b*H+fh*1.3;
 if(tabs.includes('beautymarks')&&s.beautymarks.marks?.length){const F=faceFrame(f,W,H),fs=faceSizePx(f,W,H).w;for(const m of s.beautymarks.marks){const p=fromF(F,m.s*F.em,m.t*F.em),r=fs*(m.size||1)/100*2+2;x0=Math.min(x0,p.x-r);x1=Math.max(x1,p.x+r);y0=Math.min(y0,p.y-r);y1=Math.max(y1,p.y+r);}}
 const x=Math.max(0,Math.floor(x0)),y=Math.max(0,Math.floor(y0)),w=Math.min(W,Math.ceil(x1))-x,h=Math.min(H,Math.ceil(y1))-y;
 if(w<2||h<2||w*h>4.2e6)return null;return {x,y,w,h};
}
function faceCacheKey(f,W,H,tabs,region,done){
 // an earlier person whose area overlaps this one is part of the key: their pixels are inside this patch
 const over=done.filter(d=>d.region.x<region.x+region.w&&region.x<d.region.x+d.region.w&&d.region.y<region.y+region.h&&region.y<d.region.y+d.region.h).map(d=>d.key.length+':'+d.key.slice(-40));
 return [faceCacheObjId(state.img),faceCacheObjId(state.skinSeg),W,H,region.x,region.y,region.w,region.h,tabs.join(','),JSON.stringify([f.settings,f.landmarks.length,f.geometry||null,f.regionEdits||null,f.skinEdits||null]),finishFaceSignature(f),over.join('|')].join('#');
}
// V5.51 the original photo at this canvas size (tile)
function originalTile(W,H,x,y,w,h){const t=newCanvas(w,h),tc=t.getContext('2d',{willReadFrequently:true});tc.drawImage(state.img,x*state.width/W,y*state.height/H,w*state.width/W,h*state.height/H,0,0,w,h);return tc.getImageData(0,0,w,h).data;}
function hashNoise(x,y){const a=Math.sin(x*12.9898+y*78.233)*43758.5453,b=Math.sin(x*39.3468+y*11.135)*24634.6345;return ((a-Math.floor(a))+(b-Math.floor(b))-1)*2.45;}
// LENS GLARE: the bright / cyan-green reflections on spectacle lenses are light on the glass, not skin – the original
// pixels are put back there, so no foundation, blush or concealer tints a reflection
function restoreLensGlare(c,W,H,face){
 if(!state.img||!faceWearsGlasses(face))return;let sk=null;try{sk=proFaceAnalysis(face)?.A?.skin;}catch(e){}const skinY=sk?.length===3?lumRGB(sk):140;
 for(const side of ['left','right']){const G=eyeGeometry(face,side,W,H);if(!G||G.width<6)continue;const ring=points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H),cx=ring.reduce((a,p)=>a+p.x,0)/ring.length,cy=ring.reduce((a,p)=>a+p.y,0)/ring.length;
  const hw=G.width*1.25,hh=G.width*1.0,x=clamp(Math.floor(cx-hw),0,W),y=clamp(Math.floor(cy-hh*.85),0,H),w=clamp(Math.ceil(cx+hw),0,W)-x,h=clamp(Math.ceil(cy+hh*1.15),0,H)-y;if(w<4||h<4)continue;
  const O=originalTile(W,H,x,y,w,h),raw=c.getImageData(x,y,w,h),d=raw.data,mk=newCanvas(w,h),m=mk.getContext('2d',{willReadFrequently:true}),md=m.createImageData(w,h);
  for(let i=0,q=0;i<O.length;i+=4,q++){const r=O[i],g=O[i+1],b=O[i+2],Y=.2126*r+.7152*g+.0722*b,mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=(mx-mn)/Math.max(1,mx);
   const cyan=clamp((g-r+6)/14,0,1)*clamp((b-r*.78)/18,0,1),white=clamp((Y-skinY*1.20)/(skinY*.18+6),0,1)*clamp((.24-sat)/.10,0,1);md.data[i+3]=Math.round(255*Math.max(cyan,white));}
  m.putImageData(md,0,0);m.globalCompositeOperation='destination-out';m.translate(-x,-y);m.beginPath();pathPoly(m,ring);m.lineWidth=Math.max(1,G.width*.04);m.strokeStyle='#fff';m.fill();m.stroke();
  const M=cosmeticBlurTile(mk,0,0,w,h,Math.max(.6,G.width*.02),true);let any=false;
  for(let i=0;i<d.length;i+=4){const a=Math.min(1,M[i+3]/255*1.3);if(a<.01)continue;any=true;d[i]+=(O[i]-d[i])*a;d[i+1]+=(O[i+1]-d[i+1])*a;d[i+2]+=(O[i+2]-d[i+2])*a;}
  if(any)c.putImageData(raw,x,y);}
}
// MATCHED GRAIN: where the makeup changed the skin, the photo's own fine grain is restored if the layers smoothed it, so
// the face keeps the same "film" as the hair, clothes and background
function matchPhotoGrain(c,W,H,face){
 if(!state.img)return;const b=faceBounds(face.landmarks),fw=(b.r-b.l)*W,x=clamp(Math.floor(b.l*W-fw*.1),0,W),y=clamp(Math.floor(b.t*H-fw*.15),0,H),w=clamp(Math.ceil(b.r*W+fw*.1),0,W)-x,h=clamp(Math.ceil(b.b*H+fw*.1),0,H)-y;if(w<8||h<8||w*h>6e6)return;
 const O=originalTile(W,H,x,y,w,h),raw=c.getImageData(x,y,w,h),d=raw.data,N=w*h,LO=new Float32Array(N),LR=new Float32Array(N);
 for(let i=0,q=0;q<N;i+=4,q++){LO[q]=.2126*O[i]+.7152*O[i+1]+.0722*O[i+2];LR[q]=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];}
 const hf=(L,q)=>L[q]-(L[q-1]+L[q+1]+L[q-w]+L[q+w])/4;let so=0,sr=0,n=0;
 for(let yy=1;yy<h-1;yy+=2)for(let xx=1;xx<w-1;xx+=2){const q=yy*w+xx;if(Math.abs(LR[q]-LO[q])<3)continue;const a=hf(LO,q),r=hf(LR,q);if(Math.abs(a)>18)continue;so+=a*a;sr+=r*r;n++;}
 if(n<200)return;so=Math.sqrt(so/n);sr=Math.sqrt(sr/n);if(!(sr<so*.97))return;const add=Math.sqrt(Math.max(0,so*so-sr*sr))*.8;if(add<.25)return;
 for(let yy=0,q=0,i=0;yy<h;yy++)for(let xx=0;xx<w;xx++,q++,i+=4){const ch=Math.min(1,Math.abs(LR[q]-LO[q])/6);if(ch<.05)continue;const v=hashNoise(x+xx,y+yy)*add*ch;d[i]+=v;d[i+1]+=v;d[i+2]+=v;}
 c.putImageData(raw,x,y);
}
// optional photo fixes (off by default – they change the whole picture, not only the makeup)
const photoStatCache=new WeakMap();
function photoStats(){let t=photoStatCache.get(state.img);if(t)return t;const S=96,cv=newCanvas(S,S),cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(state.img,0,0,S,S);const d=cx.getImageData(0,0,S,S).data;let r=0,g=0,b=0,n=0,cY=0,cn=0,eY=0,en=0;
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){const k=(j*S+i)*4,Y=.2126*d[k]+.7152*d[k+1]+.0722*d[k+2];if(Y>25&&Y<235){r+=d[k];g+=d[k+1];b+=d[k+2];n++;}const rr=Math.hypot(i/S-.5,j/S-.5);if(rr<.18){cY+=Y;cn++;}else if(rr>.58){eY+=Y;en++;}}
 t={r:r/Math.max(1,n),g:g/Math.max(1,n),b:b/Math.max(1,n),center:cY/Math.max(1,cn),edge:eY/Math.max(1,en)};photoStatCache.set(state.img,t);return t;}
function photoWarmVignetteFix(c,W,H){
 const on=k=>state.faces.some(f=>f.settings?.autolight?.[k]===true);const warm=on('warmFix'),vig=on('vignetteFix');if(!(warm||vig)||!state.img)return;
 const st=photoStats(),gm=(st.r+st.g+st.b)/3,gain=warm?[st.r,st.g,st.b].map(v=>clamp(1+(gm/Math.max(1,v)-1)*.32,.90,1.10)):[1,1,1],vk=vig?clamp((st.center/Math.max(1,st.edge)-1)*.45,0,.35):0;
 const raw=c.getImageData(0,0,W,H),d=raw.data,R2=.5;
 for(let y=0,i=0;y<H;y++){const dy=y/H-.5;for(let x=0;x<W;x++,i+=4){const dx=x/W-.5,v=1+vk*Math.min(1,(dx*dx+dy*dy)/R2);d[i]=clamp(d[i]*gain[0]*v,0,255);d[i+1]=clamp(d[i+1]*gain[1]*v,0,255);d[i+2]=clamp(d[i+2]*gain[2]*v,0,255);}}
 c.putImageData(raw,0,0);
}
// CƯỜNG ĐỘ TỔNG: the whole result mixed with the original photo (0 = photo, 100 = full makeup)
function applyMasterStrength(c,W,H){
 const m=clamp(Number(state.master??100),0,100)/100;if(m>=.999||!state.img)return;const O=originalTile(W,H,0,0,W,H),raw=c.getImageData(0,0,W,H),d=raw.data;
 for(let i=0;i<d.length;i+=4){d[i]=O[i]+(d[i]-O[i])*m;d[i+1]=O[i+1]+(d[i+1]-O[i+1])*m;d[i+2]=O[i+2]+(d[i+2]-O[i+2])*m;}c.putImageData(raw,0,0);
}
// the photo as the skin layers see it: the original, or – once the concealer has prepared the skin – that prepared skin
let RENDER_BASE=null;
const PREP_CACHE=new Map();const PREP_IDS=new WeakMap();let PREP_ID_N=0;/* one prepared skin per canvas size (the quick drag preview and the full preview) */
function prepObjId(o){if(!o||typeof o!=='object')return 0;let v=PREP_IDS.get(o);if(!v){v=++PREP_ID_N;PREP_IDS.set(o,v);}return v;}
function prepCacheKey(W,H){if(!state.img)return null;try{return [W,H,prepObjId(state.img),prepObjId(state.skinSeg),state.faces.map(f=>f.id+':'+finishFaceSignature(f)+':'+(layerEnabled(f.settings,'concealer')?1:0)+':'+JSON.stringify(f.settings?.concealer||null)).join('#')].join('|');}catch(e){return null;}}
function renderBaseImage(W,H){return RENDER_BASE&&RENDER_BASE.W===W&&RENDER_BASE.H===H?{img:RENDER_BASE.c,kx:1,ky:1}:{img:state.img,kx:state.width/W,ky:state.height/H};}
// V5.43 a narrow eye (looking down, laughing): before the eye makeup goes on, the slit and lash line of the photo are
// laid back over whatever the skin layers smoothed there, so the eye does not vanish under the base
function restoreEyeSlit(c,W,H,face){
 const RB=renderBaseImage(W,H);
 for(const side of ['left','right']){let G=null;try{G=eyeGeometry(face,side,W,H);}catch(e){}if(!G)continue;const droop=clamp((.22-eyeOpening(face,side,W,H,G)/Math.max(1,G.width))/.12,0,1);if(!(droop>0))continue;
  const ring=points(face,side==='left'?EYE_LEFT:EYE_RIGHT,W,H),bb=boundsPx(ring,W,H,G.width*.30);if(!bb)continue;const w=bb.x1-bb.x0,h=bb.y1-bb.y0;if(w<3||h<3)continue;
  const mk=newCanvas(w,h),m=mk.getContext('2d');m.translate(-bb.x0,-bb.y0);m.fillStyle='#fff';m.strokeStyle='#fff';m.lineJoin='round';m.beginPath();pathPoly(m,ring);m.fill();m.lineWidth=G.width*.16;m.stroke();
  /* the soft edge without ctx.filter (iPhone Safari has none) */const M=cosmeticBlurTile(mk,0,0,w,h,Math.max(.6,G.width*.035),true),mk2=newCanvas(w,h),m2=mk2.getContext('2d'),id=m2.createImageData(w,h);id.data.set(M);m2.putImageData(id,0,0);
  const t=newCanvas(w,h),tc=t.getContext('2d');tc.drawImage(RB.img,bb.x0*RB.kx,bb.y0*RB.ky,w*RB.kx,h*RB.ky,0,0,w,h);tc.globalCompositeOperation='destination-in';tc.drawImage(mk2,0,0);
  c.save();c.globalAlpha=Math.min(1,.95*droop);c.drawImage(t,bb.x0,bb.y0);c.restore();}
}
function renderMakeupLayers(ctx,W,H){
 const renderers={beautymarks:renderBeautyMarks,autolight:renderAutoLight,skin:renderSkin,skintexture:renderSkinTexture,finish:renderSkinFinish,skinlight:renderSkinLight,age:renderSkinAge,skintone:renderSkinTone,primer:renderPrimer,colorcorrect:renderColorCorrect,foundation:renderFoundationV44,cushion:renderCushion,powder:renderPowder,gloss:renderGloss,concealer:renderConcealer,contour:renderContour,highlight:renderHighlight,blush:renderBlush,shadow:renderShadow,liner:renderLiner,lashes:renderLashes,lens:renderLens,eyelid:renderEyelid,eyesize:renderEyeSize,brow:renderBrows,lip:renderLips};
 // V4.44: each layer is isolated. A layer that fails on one browser (e.g. iPhone Safari) no longer stops
 // every layer after it – the rest of the makeup still renders and the failing layer is reported on screen.
 const faults=[];
 const run=(tab,fn)=>{ctx.save();try{fn();}catch(e){faults.push({tab,e});console.error('Layer '+tab,e);}finally{ctx.restore();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';}};
 // V4.52 group photos: while one person is being edited the others have not changed, so their finished
 // makeup is reused from the previous draw instead of being painted again (preview only, 2+ faces).
 const useCache=(ctx===pctx||window.RayMakeup?.previewContext===ctx)&&state.faces.length>1,done=[];
 // V5.39 CHE TRƯỚC – ĐỀU DA – RỒI MỚI MAKEUP (as a makeup artist works): the concealer dabs go on the bare skin first,
 // the skin tone is then evened, and only then primer, foundation, blush, eyes and lips go on top. The blend and skin
 // harmony passes take this prepared skin as the photo, so a concealed spot is never pulled back.
 RENDER_BASE=null;let prepped=false;
 // V5.77 the prepared skin only changes with the photo, the face points and the concealer settings: dragging a lip,
 // blush or eye slider reuses it instead of concealing and evening the skin again on every frame
 const prepKey=prepCacheKey(W,H),prepSize=W+'x'+H,prepHit=prepKey?PREP_CACHE.get(prepSize):null;if(prepHit&&prepHit.key===prepKey&&prepHit.c.width===W){if(prepHit.prepped){ctx.drawImage(prepHit.c,0,0);RENDER_BASE={c:prepHit.c,W,H};}}else{
 for(const f of state.faces){ensureSettings(f);const cs=f.settings.concealer;const dabs=!!cs?.edits?.some(e=>e.mode!=='erase'),sm=clamp(Number(cs?.blemishSmooth)||0,0,100),mf=clamp(Number(cs?.markFade)||0,0,100);if(!layerEnabled(f.settings,'concealer')||!(dabs||sm>0||mf>0))continue;
  if(dabs){run('concealSpots',()=>renderConcealerSpots(ctx,W,H,f,cs));const ev=clamp(Number(cs.evenTone??55),0,100);
  if(ev>0)run('evenTone',()=>renderSkinTexture(ctx,W,H,f,{enabled:true,intensity:ev,blemishes:0,darkCircles:0,uneven:Math.round(45+ev*.45),pores:0,texture:90,preserveMoles:true,preserveFreckles:true}));}
  if(sm>0)run('blemishSmooth',()=>renderBlemishSmooth(ctx,W,H,f,sm));
  {const ev=clamp(Number(cs.evenTone??55),0,100),kR=Math.max(ev>70?(ev-70)/30:0,mf/100*.35)/* V5.69 the slider evens red patches too – V5.74 lighter, it took the skin's warmth with them */;if(kR>0||mf>0)run('evenRedness',()=>evenSkinRedness(ctx,W,H,f,kR,mf/100));}prepped=true;}
 if(prepped){try{const b=newCanvas(W,H);b.getContext('2d').drawImage(ctx.canvas,0,0);RENDER_BASE={c:b,W,H};}catch(e){RENDER_BASE=null;}}
 if(prepKey&&!faults.length){const old=PREP_CACHE.get(prepSize);if(old&&old.c!==RENDER_BASE?.c){old.c.width=0;old.c.height=0;}PREP_CACHE.delete(prepSize);PREP_CACHE.set(prepSize,RENDER_BASE?{key:prepKey,c:keepCanvas(RENDER_BASE.c),prepped:true}:{key:prepKey,c:{width:W},prepped:false});while(PREP_CACHE.size>2){const [k0,v0]=PREP_CACHE.entries().next().value;v0.c.width=0;v0.c.height=0;PREP_CACHE.delete(k0);}}}
 try{
 for(const f of state.faces){ensureSettings(f);
  const tabs=faceLayerOrder(f).filter(tab=>layerEnabled(f.settings,tab)),region=useCache?faceCacheRegion(f,W,H,tabs):null;
  let key=null;if(region){key=faceCacheKey(f,W,H,tabs,region,done);const hit=faceRenderCache.get(f);if(hit&&hit.key===key){ctx.putImageData(hit.data,region.x,region.y);done.push({region,key});continue;}}
  // V5.37 CÂN MÔI: just before the lipstick the mouth is evened (photo reshaped) and the evened lip points are used by
  // the lipstick and every layer after it; the detected points are put back once this person is drawn
  const lm0=f.landmarks;let slitDone=false;try{
  for(const tab of tabs){
   if(!slitDone&&['lens','shadow','eyelid','liner','lashes','eyesize','brow','lip'].includes(tab)){slitDone=true;run('eyeSlit',()=>restoreEyeSlit(ctx,W,H,f));}
   if(tab==='lip'&&f.landmarks===lm0){let B=null;try{B=lipBalanceShape(f,W,H);}catch(e){console.warn('lip balance',e);}if(B){run('lipshape',()=>warpLipShape(ctx,W,H,f,B));f.landmarks=B.landmarks;}}
   run(tab,()=>withFeatureVisibility(f,tab,()=>renderers[tab](ctx,W,H,f)));}
  if(tabs.length)run('blend',()=>renderMakeupBlend(ctx,W,H,f));
  // V5.33 CHE KHUYẾT ĐIỂM HOÀ VỚI LOOK: the concealer dabs are laid on the finished base, after foundation, blush and the
  // blend – each spot takes the made-up skin around it (foundation, blush, finish), so it melts into the look; before,
  // the blend pass smoothed the concealer away and part of the redness came back.
  // a last touch-up with the same dabs: what a layer took back from the original photo (the brow keeps its real hairs –
  // and a dark mark beside them) is covered again; on skin already concealed it changes nothing
  if(tabs.includes('concealer')&&RENDER_BASE)run('concealSpots',()=>renderConcealerSpots(ctx,W,H,f,f.settings.concealer,true));
  // V5.60 the client's own eye bag: its relief is laid back after every skin pass (the colour of the makeup stays)
  if(tabs.length)run('faceForm',()=>keepFaceForm(ctx,W,H,f,clamp(Number(f.settings.age?.keepForm??80),0,100)/100));
  if(tabs.length)run('aegyoKeep',()=>keepNaturalAegyo(ctx,W,H,f));
  if(tabs.includes('gloss'))run('glossy',()=>renderGlossyFinish(ctx,W,H,f));
  }finally{f.landmarks=lm0;}
  if(region){try{faceRenderCache.set(f,{key,data:ctx.getImageData(region.x,region.y,region.w,region.h)});}catch(e){faceRenderCache.delete(f);}done.push({region,key});}else faceRenderCache.delete(f);
 }
 for(const f of state.faces)run('harmony',()=>renderSkinHarmony(ctx,W,H,f));
 // V5.51 finishing passes that make it read as real makeup, not a filter
 for(const f of state.faces){if(!faceLayerOrder(f).some(tab=>layerEnabled(f.settings,tab)))continue;run('lensGlare',()=>restoreLensGlare(ctx,W,H,f));run('grain',()=>matchPhotoGrain(ctx,W,H,f));}
 run('photoFix',()=>photoWarmVignetteFix(ctx,W,H));
 run('master',()=>applyMasterStrength(ctx,W,H));
 }finally{RENDER_BASE=null;}
 reportRenderFaults(faults);
}
const LAYER_LABEL_BY_ID=new Map(LAYER_ORDER.concat([['harmony','Hài hoà da'],['blend','Hoà trộn makeup'],['glossy','Bóng loáng'],['lipshape','Cân môi'],['concealSpots','Che khuyết điểm (chấm)'],['evenTone','Làm đều màu da'],['blemishSmooth','Làm mịn da mụn'],['aegyoKeep','Giữ bọng mắt tự nhiên'],['faceForm','Giữ nét khuôn mặt'],['evenRedness','Trung hoà vùng đỏ · mờ vết thâm'],['lensGlare','Giữ phản chiếu tròng kính'],['grain','Hạt ảnh'],['photoFix','Giảm ám cam / tối góc'],['master','Cường độ tổng']]));
function errorWhere(e){const line=String(e?.stack||'').split('\n').map(x=>x.trim()).find(x=>/\d+:\d+/.test(x))||'';const m=line.match(/([\w$.]*)@?.*?:(\d+):(\d+)\)?$/);return m?((m[1]?m[1]+' ':'')+'dòng '+m[2]):'';}
function reportRenderFaults(faults){
 const box=document.getElementById('renderFault');if(!box)return;
 if(!faults.length){box.hidden=true;box.textContent='';return;}
 const seen=new Set(),parts=[];for(const {tab,e}of faults){if(seen.has(tab))continue;seen.add(tab);parts.push((LAYER_LABEL_BY_ID.get(tab)||tab)+': '+(e?.name||'Error')+' – '+(e?.message||String(e))+(errorWhere(e)?' ('+errorWhere(e)+')':''));}
 box.hidden=false;box.textContent='⚠ V'+(document.querySelector('.lab-version')?.textContent||'').replace(/^V/,'')+' · Lớp chưa vẽ được trên máy này – các lớp khác vẫn hiện. Chụp màn hình gửi Ray: '+parts.join(' | ')+' · '+(navigator.userAgent.match(/(iPhone OS|CPU OS|Mac OS X) [\d_]+/)?.[0]||'')+' Safari '+(navigator.userAgent.match(/Version\/([\d.]+)/)?.[1]||'');
}
function renderPreview(){if(!state.img||!photo.width)return;pctx.setTransform(1,0,0,1,0,0);
 // V5.77 while a slider is dragged on a large photo the makeup is drawn on a smaller canvas (long edge ~1100 px) and
 // scaled up – it follows the finger; the full-detail render comes as soon as the finger lifts
 if(state.sliderDrag&&!state.compare&&photo.width*photo.height>1.6e6){const sc=clamp((window.innerWidth<720?960:1100)/Math.max(photo.width,photo.height),.3,1),lw=Math.max(1,Math.round(photo.width*sc)),lh=Math.max(1,Math.round(photo.height*sc));let lc=state.fastCanvas;if(!lc||lc.width!==lw||lc.height!==lh){lc=keepCanvas(document.createElement('canvas'));lc.width=lw;lc.height=lh;state.fastCanvas=lc;}
  const lx=lc.getContext('2d',{willReadFrequently:true});lx.setTransform(1,0,0,1,0,0);lx.globalAlpha=1;lx.globalCompositeOperation='source-over';lx.drawImage(state.img,0,0,lw,lh);renderMakeup(lx,lw,lh);window.RayMakeup?.afterPreview?.(lx,lw,lh);pctx.clearRect(0,0,photo.width,photo.height);pctx.imageSmoothingEnabled=true;pctx.imageSmoothingQuality='high';pctx.drawImage(lc,0,0,photo.width,photo.height);renderGuides();return;}
 pctx.clearRect(0,0,photo.width,photo.height);pctx.drawImage(state.img,0,0,photo.width,photo.height);
 if(!state.compare){renderMakeup(pctx,photo.width,photo.height);window.RayMakeup?.afterPreview?.(pctx,photo.width,photo.height);}renderGuides();}
// V5.77 a finger on any slider = quick preview; lifting it renders the full detail once
document.addEventListener('pointerdown',e=>{if(e.target?.matches?.('input[type=range]'))state.sliderDrag=true;},true);
{const endSliderDrag=()=>{if(state.sliderDrag){state.sliderDrag=false;scheduleRender();}};window.addEventListener('pointerup',endSliderDrag,true);window.addEventListener('pointercancel',endSliderDrag,true);document.addEventListener('change',e=>{if(e.target?.matches?.('input[type=range]'))endSliderDrag();},true);}

/* =============================================================
   Face selection, overlays, and manual geometry correction.
   ============================================================= */
function drawLine(ctx,face,ids,W,H,color,lineWidth=1){if(ids.some(id=>!hasNum(face.landmarks[id])))return;ctx.save();ctx.beginPath();pathPoly(ctx,points(face,ids,W,H));ctx.strokeStyle=color;ctx.lineWidth=lineWidth;ctx.stroke();ctx.restore();}
function editableIds(){if(!state.manual||!selectedFace())return[];if(state.tab==='brow')return activeSides().flatMap(side=>[...BROWS[side].top,...BROWS[side].bottom]);if(['shadow','liner','lashes'].includes(state.tab))return activeSides().flatMap(side=>side==='left'?EYE_LEFT:EYE_RIGHT);if(state.tab==='lip')return [...LIP_OUT,...LIP_IN];return[];}
function renderGuides(){gctx.clearRect(0,0,guide.width,guide.height);if(!state.faces.length)return;const W=guide.width,H=guide.height;if(state.showSkinMask&&selectedFace()){const f=selectedFace(),md=skinMaskTile(f,W,H,0,H,activeMaskScope(f)),overlay=gctx.createImageData(W,H);for(let i=0;i<md.length;i+=4){overlay.data[i]=235;overlay.data[i+1]=187;overlay.data[i+2]=91;overlay.data[i+3]=Math.round(md[i+3]*.4);}gctx.putImageData(overlay,0,0);}drawConcealCircle();if(!state.showGuides)return;for(let i=0;i<state.faces.length;i++){
 // Khung vàng = Face ROI (đã gồm trán). Đường cong đặc = viền vùng làm việc thực sự của mask. Nét chấm mảnh = viền gốc của mesh để so sánh.
 const f=state.faces[i],selected=f.id===state.selectedId,roi=faceROI(f,W,H),x=roi.l*W,y=roi.t*H,w=roi.w*W,h=roi.h*H;
 gctx.save();gctx.strokeStyle=selected?'#f5cb7b':'#a9b0b7';gctx.lineWidth=selected?Math.max(1.5,W/950):1;gctx.setLineDash(selected?[]:[5,5]);gctx.strokeRect(x,y,w,h);gctx.setLineDash([]);
 const lw=selected?Math.max(1.4,W/1000):1;
 if(selected){gctx.save();gctx.setLineDash([2,4]);drawLine(gctx,f,OVAL,W,H,'#ffffff55',1);gctx.restore();}
 gctx.beginPath();pathSmoothClosed(gctx,faceRegionPoints(f,W,H));gctx.strokeStyle=selected?'#f8d593':'#c4c5ca66';gctx.lineWidth=selected?lw*1.5:lw;gctx.stroke();
 if(selected){drawLine(gctx,f,LIP_OUT,W,H,'#ff9b9b',lw);drawLine(gctx,f,LIP_IN,W,H,'#ff9b9b',lw);drawLine(gctx,f,[...BROWS.left.top,...BROWS.left.bottom],W,H,'#efc34d',lw);drawLine(gctx,f,[...BROWS.right.top,...BROWS.right.bottom],W,H,'#efc34d',lw);drawLine(gctx,f,EYE_LEFT,W,H,'#9bdcd9',lw);drawLine(gctx,f,EYE_RIGHT,W,H,'#9bdcd9',lw);
  if(state.tab==='shadow'){for(const side of activeSides()){const R=eyeShadowGeometry(f,side,f.settings.shadow[side],W,H);if(!R)continue;gctx.beginPath();pathPoly(gctx,R.polygon);gctx.fillStyle='#9bdcd922';gctx.fill();gctx.strokeStyle='#9bdcd9';gctx.setLineDash([3,3]);gctx.stroke();gctx.setLineDash([]);}}
  if(['highlight','concealer'].includes(state.tab)){const a=foreheadAnchor(f,W,H);if(a&&a.rx>0){gctx.beginPath();gctx.ellipse(a.center.x,a.center.y,a.rx,a.ry,a.angle,0,Math.PI*2);gctx.strokeStyle='#f9d79a';gctx.setLineDash([3,3]);gctx.stroke();gctx.setLineDash([]);}}
 }
 const font=Math.max(10,Math.min(16,W/80));gctx.font=`600 ${font}px sans-serif`;const label='Người '+(i+1);const labelWidth=gctx.measureText(label).width+14,ly=Math.max(3,y-font-9);gctx.fillStyle=selected?'#d4ae69':'#373c41';gctx.fillRect(x,ly,labelWidth,font+9);gctx.fillStyle=selected?'#231b0d':'#fff';gctx.fillText(label,x+7,ly+font+1);gctx.restore();
 }
 const f=selectedFace();if(f){
  for(const idx of editableIds()){const p=pxy(f.landmarks[idx],W,H);gctx.beginPath();gctx.arc(p.x,p.y,Math.max(3,W/330),0,Math.PI*2);gctx.fillStyle='#fbd977';gctx.fill();gctx.lineWidth=1;gctx.strokeStyle='#33281d';gctx.stroke();}
  if(regionEditActive()){for(const p of faceRegionPoints(f,W,H)){gctx.beginPath();gctx.arc(p.x,p.y,Math.max(4,W/290),0,Math.PI*2);gctx.fillStyle='#fbd977';gctx.fill();gctx.lineWidth=Math.max(1,W/900);gctx.strokeStyle='#33281d';gctx.stroke();}}
 }
}
function renderFaces(){const area=$('faceList');area.replaceChildren();$('peopleStrip').replaceChildren();document.body.classList.toggle('multi-faces',state.faces.length>1);$('faceCount').textContent=state.faces.length+' khuôn mặt';document.body.classList.toggle('has-faces',!!state.faces.length);
 if(!state.faces.length){const empty=document.createElement('div');empty.className='hint-empty';empty.textContent='Chưa có nhận diện. Hãy chọn ảnh và bấm “Nhận diện mặt”.';area.append(empty);$('faceWarning').textContent='Cần kiểm tra viền trước khi áp hiệu ứng.';return;}
 for(let i=0;i<state.faces.length;i++){const face=state.faces[i],b=faceROI(face),chip=document.createElement('button');chip.type='button';chip.className='face-chip'+(face.id===state.selectedId?' selected':'');chip.setAttribute('aria-label','Chỉnh riêng người '+(i+1));chip.setAttribute('aria-pressed',String(face.id===state.selectedId));const thumb=newCanvas(56,63),t=thumb.getContext('2d');
 const bx=b.l*state.width,by=b.t*state.height,bw=(b.r-b.l)*state.width,bh=(b.b-b.t)*state.height;
 const x=clamp(bx-bw*.24,0,state.width-1),y=clamp(by-bh*.10,0,state.height-1),w=Math.min(state.width-x,bw*1.48),h=Math.min(state.height-y,bh*1.30);
 try{t.drawImage(state.img,x,y,Math.max(1,w),Math.max(1,h),0,0,56,63)}catch(e){console.warn('Thumbnail',e);}
 const label=document.createElement('small');label.textContent='Người '+(i+1);chip.append(thumb,label);if(face.warning){const warn=document.createElement('small');warn.className='warn';warn.textContent='⚠ Kiểm tra';chip.append(warn);}chip.addEventListener('click',()=>selectPerson(face.id));area.append(chip);{const dot=document.createElement('button');dot.type='button';dot.className='person-dot'+(face.id===state.selectedId?' selected':'');dot.setAttribute('aria-label','Chỉnh riêng người '+(i+1));dot.setAttribute('aria-pressed',String(face.id===state.selectedId));const dc=newCanvas(56,63);dc.getContext('2d').drawImage(thumb,0,0);const dl=document.createElement('small');dl.textContent=String(i+1);dot.append(dc,dl);dot.addEventListener('click',()=>selectPerson(face.id));$('peopleStrip').append(dot);}
 }
 $('faceWarning').textContent=state.faces.some(f=>f.warning)?'⚠ Có khuôn mặt nhỏ/nghiêng. Kiểm tra viền; kết quả AI không có điểm tin cậy riêng cho từng landmark.':'Nhấn vào ảnh chân dung hoặc chọn trực tiếp trên ảnh để chỉnh từng người.';
}
function selectPerson(id){if(!state.faces.some(f=>f.id===id))return;if(state.selectedId!==id){rememberToolView();stopSurfaceBrush();}state.selectedId=id;renderFaces();renderControls();renderLooks();focusIfSmall();renderGuides();updateActions();setStatus('Đang chỉnh Người '+(state.faces.findIndex(f=>f.id===id)+1)+'; thông số được giữ riêng.');}
function nearestFace(x,y){let matched=null,score=1e9;for(const f of state.faces){const b=faceROI(f),pad=.012;if(x>=b.l-pad&&x<=b.r+pad&&y>=b.t-pad&&y<=b.b+pad){const dist=(x-b.cx)**2+(y-b.cy)**2;if(dist<score){score=dist;matched=f;}}}return matched;}
// Chế độ chỉnh mask: 'outline' = kéo điểm viền; 'add' / 'erase' = bút.
function regionEditActive(){return state.manual&&isMaskTab()&&state.skinBrushMode==='outline'&&!!selectedFace();}
function canPaintSkin(){return (state.skinBrush||state.manual)&&isMaskTab()&&state.skinBrushMode!=='outline';}
// Vùng cho phép đặt bút: rộng hơn ROI (đặc biệt phía trên), KHÔNG còn bị giới hạn bởi hộp bao thấp của mesh.
function brushZone(face){const r=faceROI(face);return {l:r.l-r.w*.5,r:r.r+r.w*.5,t:r.t-r.h*.6,b:r.b+r.h*.35};}
function addSkinDab(face,x,y){
 const z=brushZone(face);
 if(x<z.l||x>z.r||y<z.t||y>z.b)return false;
 face.skinEdits??=[];
 if(face.skinEdits.length>=950)return false;
 face.skinEdits.push({x:clamp(x,0,1),y:clamp(y,0,1),size:state.skinBrushSize,mode:state.skinBrushMode});
 return true;
}
// Công cụ viền cần thấy đường viền + điểm kéo; bút thêm/xóa thì ẩn viền để thấy vùng mask.
function applyToolGuides(){
 const needs=state.skinBrushMode==='outline';
 state.showGuides=needs;$('showGuides').checked=needs;$('btnClearGuides').textContent=needs?'Ẩn đường viền':'Hiện đường viền';
}
function setMaskEditing(on){
 if(on)state.surfaceBrush=false;
 state.skinBrush=on;state.manual=on;$('manualMode').checked=on;
 if(on){state.showSkinMask=true;applyToolGuides();}
 renderControls();renderGuides();
}
function startGuidePointer(e){if(!state.faces.length)return;const {x,y,scale}=getImageCoords(e),f=selectedFace(),ids=editableIds();
 if(f&&state.tab==='beautymarks'&&state.beautyMarkBrush){checkpoint();dragging={type:'beautymarks',id:f.id,lastX:x/guide.width,lastY:y/guide.height,stroke:(ensureSettings(f).beautymarks.marks.reduce((n,q)=>Math.max(n,q.g||0),0)+1)};addBeautyMarkDab(f,dragging.lastX,dragging.lastY);guide.setPointerCapture(e.pointerId);e.preventDefault();scheduleRender();return;}
 if(f&&surfaceBrushActive()&&state.tab==='concealer'){
  const C=concealCirclePx(f),d=Math.hypot(x-C.x,y-C.y),tol=Math.max(12*scale,C.r*.20),hx=C.x+C.r*Math.SQRT1_2,hy=C.y+C.r*Math.SQRT1_2,dH=Math.hypot(x-hx,y-hy),onHandle=dH<Math.max(18*scale,C.r*.28)&&dH<d;
  if(onHandle||(Math.abs(d-C.r)<tol&&d>C.r*.82))dragging={type:'circleResize',id:f.id};
  else if(d<C.r)dragging={type:'circleMove',id:f.id,ox:C.x-x,oy:C.y-y,sx:x,sy:y,moved:false};
  else{const c=concealCircleOf(f);c.x=x/guide.width;c.y=y/guide.height;dragging={type:'circleMove',id:f.id,ox:0,oy:0,sx:x,sy:y,moved:true};}
  guide.setPointerCapture(e.pointerId);e.preventDefault();renderGuides();return;
 }
 if(f&&surfaceBrushActive()){
  if(!surfacePointAllowed(f,x,y)){setStatus('Chọn vùng da của người đang chỉnh; vùng ngoài mặt cần bật Da mặt + vùng da lộ cho ảnh một người.');return;}
  checkpoint();dragging={type:'surface',id:f.id,tool:state.tab,lastX:x/guide.width,lastY:y/guide.height};{const smart=state.tab==='concealer'&&state.surfaceBrushMode!=='erase'?addSmartConcealerDabs(f,dragging.lastX,dragging.lastY):0;dragging.smart=smart;if(smart)setStatus('Đã bắt '+smart+' nốt quanh chỗ chạm và che từng nốt. Kéo để che cả mảng.');else addSurfaceDab(f,dragging.lastX,dragging.lastY);}guide.setPointerCapture(e.pointerId);e.preventDefault();scheduleRender();return;
 }
 if(f&&canPaintSkin()){
  checkpoint();dragging={type:'skin',id:f.id,lastX:x/guide.width,lastY:y/guide.height};
  addSkinDab(f,dragging.lastX,dragging.lastY);guide.setPointerCapture(e.pointerId);e.preventDefault();scheduleRender();return;
 }
 if(f&&regionEditActive()){
  const W=guide.width,H=guide.height,pts=faceRegionPoints(f,W,H),dmax=Math.max(10,16*scale);let best=-1,dist=dmax*dmax;
  pts.forEach((p,i)=>{const sq=(p.x-x)**2+(p.y-y)**2;if(sq<dist){dist=sq;best=i;}});
  if(best>=0){checkpoint();dragging={type:'region',id:f.id,index:best,lastX:x,lastY:y};guide.setPointerCapture(e.pointerId);e.preventDefault();return;}
 }
 if(f&&ids.length){const dmax=Math.max(8,12*scale),W=guide.width,H=guide.height;let best=null,dist=dmax*dmax;
 for(const index of ids){const p=pxy(f.landmarks[index],W,H),sq=(p.x-x)**2+(p.y-y)**2;if(sq<dist){best=index;dist=sq;}}
 if(best!==null){checkpoint();dragging={id:f.id,index:best};guide.setPointerCapture(e.pointerId);e.preventDefault();return;}}
 const clicked=nearestFace(x/guide.width,y/guide.height);if(clicked)selectPerson(clicked.id);
}
function moveGuidePointer(e){if(!dragging)return;const f=state.faces.find(q=>q.id===dragging.id);if(!f)return;const p=getImageCoords(e);
 if(dragging.type==='beautymarks'){const x=p.x/guide.width,y=p.y/guide.height,cfg=f.settings.beautymarks,dist=Math.hypot((x-dragging.lastX)*guide.width,(y-dragging.lastY)*guide.height),step=faceSizePx(f,guide.width,guide.height).w*(PAINT_KINDS[cfg.style]?Math.max(.12,cfg.size*.30):cfg.style==='mole'?Math.max(cfg.size*3,1.5):cfg.spread*.65)/100;if(dist>=step){const n=Math.min(80,Math.ceil(dist/Math.max(2,step)));for(let i=1;i<=n;i++)addBeautyMarkDab(f,dragging.lastX+(x-dragging.lastX)*i/n,dragging.lastY+(y-dragging.lastY)*i/n);dragging.lastX=x;dragging.lastY=y;scheduleRender();}return;}
 if(dragging.type==='circleMove'){const c=concealCircleOf(f);if(Math.hypot(p.x-dragging.sx,p.y-dragging.sy)>Math.max(6,6*p.scale))dragging.moved=true;if(dragging.moved){c.x=clamp((p.x+dragging.ox)/guide.width,0,1);c.y=clamp((p.y+dragging.oy)/guide.height,0,1);renderGuides();}return;}
 if(dragging.type==='circleResize'){const C=concealCirclePx(f),fw=faceSizePx(f,guide.width,guide.height).w;state.surfaceBrushSize=Math.round(clamp(Math.hypot(p.x-C.x,p.y-C.y)/Math.max(1,fw)*100,2,25));surfaceBrushSizeByTool.concealer=state.surfaceBrushSize;renderGuides();return;}
 if(dragging.type==='surface'){
  const x=p.x/guide.width,y=p.y/guide.height,r=faceSizePx(f,guide.width,guide.height).w*state.surfaceBrushSize/100;
  const steps=Math.max(1,Math.ceil(Math.hypot((x-dragging.lastX)*guide.width,(y-dragging.lastY)*guide.height)/Math.max(2,r*.32)));
  if(dragging.smart&&!dragging.moved){dragging.moved=true;addSurfaceDab(f,dragging.lastX,dragging.lastY,dragging.tool);}
  for(let i=1;i<=steps;i++){const t=i/steps;addSurfaceDab(f,dragging.lastX+(x-dragging.lastX)*t,dragging.lastY+(y-dragging.lastY)*t,dragging.tool);}
  dragging.lastX=x;dragging.lastY=y;scheduleRender();return;
 }
 if(dragging.type==='skin'){
  const x=p.x/guide.width,y=p.y/guide.height,dx=(x-dragging.lastX)*guide.width,dy=(y-dragging.lastY)*guide.height;
  const r=faceSizePx(f,guide.width,guide.height).w*state.skinBrushSize/100;
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/Math.max(2,r*.32)));
  for(let i=1;i<=steps;i++){
   const t=i/steps;addSkinDab(f,dragging.lastX+(x-dragging.lastX)*t,dragging.lastY+(y-dragging.lastY)*t);
  }
  dragging.lastX=x;dragging.lastY=y;scheduleRender();return;
 }
 if(dragging.type==='region'){
  // Offset lưu theo toạ độ chuẩn hoá, tương đối so với điểm viền tự động → preview và xuất ảnh khớp nhau.
  const W=guide.width,H=guide.height,n=OVAL.length,dx=(p.x-dragging.lastX)/W,dy=(p.y-dragging.lastY)/H;
  const weights=state.regionSoft?[1,.62,.28]:[1];
  f.regionEdits??={};
  for(let k=0;k<weights.length;k++){
   const targets=k===0?[dragging.index]:[(dragging.index+k)%n,(dragging.index-k+n)%n];
   for(const j of targets){const ed=f.regionEdits[j]||(f.regionEdits[j]={x:0,y:0});ed.x=clamp(ed.x+dx*weights[k],-.8,.8);ed.y=clamp(ed.y+dy*weights[k],-.8,.8);}
  }
  dragging.lastX=p.x;dragging.lastY=p.y;scheduleRender();return;
 }
 f.landmarks[dragging.index].x=clamp(p.x/guide.width,-.03,1.03);f.landmarks[dragging.index].y=clamp(p.y/guide.height,-.03,1.03);scheduleRender();}
function endGuidePointer(e){if(!dragging)return;const tapIn=dragging.type==='circleMove'&&!dragging.moved,edited=['region','skin','surface','beautymarks','circleResize','circleMove'].includes(dragging.type);dragging=null;if(tapIn){try{if(guide.hasPointerCapture(e.pointerId))guide.releasePointerCapture(e.pointerId)}catch{}applyConcealCircle(false);return;}try{if(guide.hasPointerCapture(e.pointerId))guide.releasePointerCapture(e.pointerId)}catch{}renderFaces();if(edited)renderControls();scheduleRender();}

function stopSurfaceBrush(){state.beautyMarkBrush=false;state.surfaceBrush=false;if(dragging?.type==='surface')dragging=null;}
const SURFACE_TABS=['skinlight','skintexture','concealer'],surfaceBrushSizeByTool={concealer:6};
function surfaceBrushActive(){return state.surfaceBrush&&SURFACE_TABS.includes(state.tab)&&!!selectedFace();}
function surfacePointAllowed(face,x,y,tool=state.tab){
 if(x<0||y<0||x>=guide.width||y>=guide.height)return false;
 gctx.beginPath();pathSmoothClosed(gctx,faceRegionPoints(face,guide.width,guide.height));if(gctx.isPointInPath(x,y))return true;
 if(tool==='skinlight'&&face.settings.skinlight.scope==='visibleSkin'&&state.faces.length===1&&state.skinSeg?.all){
  const c=state.skinSeg.all,px=clamp(Math.floor(x/guide.width*c.width),0,c.width-1),py=clamp(Math.floor(y/guide.height*c.height),0,c.height-1);return c.getContext('2d').getImageData(px,py,1,1).data[3]>100;
 }
 return false;
}
// V5.32 VÒNG TRÒN CHE KHUYẾT ĐIỂM: with the concealer brush on, a circle shows on the photo. Tap moves it, dragging it
// moves it (the finger never covers the spot), dragging its edge or the size slider makes it bigger / smaller. A tap
// inside the circle conceals every spot found inside it; "Phủ kín cả vòng" conceals the whole circle evenly.
function concealCircleOf(face){
 const c=state.concealCircle;if(c&&c.id===face.id)return c;
 const p=(face.raw||face.landmarks)[1]||{x:.5,y:.5};state.concealCircle={id:face.id,x:p.x,y:p.y};return state.concealCircle;
}
function concealCirclePx(face,W=guide.width,H=guide.height){const c=concealCircleOf(face);return {x:c.x*W,y:c.y*H,r:faceSizePx(face,W,H).w*clamp(Number(state.surfaceBrushSize)||6,2,25)/100};}
function drawConcealCircle(){
 const f=selectedFace();if(!f||!state.surfaceBrush||state.tab!=='concealer')return;const C=concealCirclePx(f),W=guide.width,lw=Math.max(1.5,W/600),erase=state.surfaceBrushMode==='erase';
 gctx.save();gctx.beginPath();gctx.arc(C.x,C.y,C.r,0,Math.PI*2);gctx.fillStyle=erase?'rgba(255,120,120,.10)':'rgba(255,236,200,.10)';gctx.fill();
 gctx.lineWidth=lw*2.6;gctx.strokeStyle='rgba(0,0,0,.55)';gctx.stroke();gctx.lineWidth=lw*1.4;gctx.strokeStyle=erase?'#ff9b9b':'#ffe6a8';gctx.stroke();
 gctx.setLineDash([lw*3,lw*3]);gctx.beginPath();gctx.arc(C.x,C.y,C.r*.62,0,Math.PI*2);gctx.lineWidth=lw;gctx.strokeStyle='rgba(255,255,255,.55)';gctx.stroke();gctx.setLineDash([]);
 const k=Math.max(lw*2,C.r*.05);gctx.beginPath();gctx.moveTo(C.x-k,C.y);gctx.lineTo(C.x+k,C.y);gctx.moveTo(C.x,C.y-k);gctx.lineTo(C.x,C.y+k);gctx.lineWidth=lw;gctx.strokeStyle='#fff';gctx.stroke();
 const hx=C.x+C.r*Math.SQRT1_2,hy=C.y+C.r*Math.SQRT1_2,hr=Math.max(lw*4,W/120);gctx.beginPath();gctx.arc(hx,hy,hr,0,Math.PI*2);gctx.fillStyle=erase?'#ff9b9b':'#f5cb7b';gctx.fill();gctx.lineWidth=lw;gctx.strokeStyle='#2b2116';gctx.stroke();
 gctx.restore();
}
function concealInCircle(face,whole=false){
 const cfg=ensureSettings(face).concealer;cfg.edits??=[];const was=layerEnabled(face.settings,'concealer'),C=concealCirclePx(face,state.width,state.height),size=clamp(Number(state.surfaceBrushSize)||6,2,25);
 if(state.surfaceBrushMode==='erase'){const local=skinLocalCoordinates(face,state.width,state.height,C.x,C.y),F=faceFrame(face,state.width,state.height),before=cfg.edits.length;
  cfg.edits=cfg.edits.filter(e=>{const p=fromF(F,e.s*F.em,e.t*F.em);return Math.hypot(p.x-C.x,p.y-C.y)>C.r;});const n=before-cfg.edits.length;
  if(Number.isFinite(local.s))cfg.edits.push({s:local.s,t:local.t,size,mode:'erase'});return {erased:n};}
 let n=0;
 if(!whole){const B=analyzeSkinBlemishes(face,true);for(const sp of B?.spots||[]){if(Math.hypot(sp.x-C.x,sp.y-C.y)>C.r)continue;const e=spotConcealerDab(face,sp);if(!e)continue;if(cfg.edits.some(q=>q.mode!=='erase'&&Math.hypot(q.s-e.s,q.t-e.t)<.006))continue;if(cfg.edits.length>=1200)break;e.size=clamp(e.size,2,25);cfg.edits.push(e);n++;}}
 if(whole||!n){const local=skinLocalCoordinates(face,state.width,state.height,C.x,C.y);if(Number.isFinite(local.s)&&cfg.edits.length<1200){cfg.edits.push({s:local.s,t:local.t,size,mode:'add'});n=n||1;whole=true;}}
 cfg.enabled=true;if(!((cfg.spot??85)>0))cfg.spot=85;recordLayerActivation(face,'concealer',was);return {spots:whole?0:n,whole};
}
function applyConcealCircle(whole=false){
 const f=selectedFace();if(!f)return;checkpoint();const r=concealInCircle(f,whole);
 setStatus(r.erased!=null?'Đã xoá điểm che trong vòng tròn.':r.whole?'Đã phủ đều cả vùng trong vòng tròn.':'Đã che '+r.spots+' nốt trong vòng tròn. Dời vòng sang chỗ khác và chạm vào giữa để che tiếp.');
 renderControls();renderGuides();scheduleRender();
}
// V5.30 CHẤM THÔNG MINH: a fingertip is wider than a pimple and never lands exactly on it. A tap with the concealer
// brush finds the spots (pimples, red / dark marks) within the finger's reach and puts one dab on each, sized to it;
// a tap on clean skin, a drag, or the erase mode work as before.
function addSmartConcealerDabs(face,x,y){
 const cfg=ensureSettings(face).concealer;cfg.edits??=[];const B=analyzeSkinBlemishes(face,true);if(!B?.spots?.length)return 0;
 const px=x*state.width,py=y*state.height,fw=faceSizePx(face,state.width,state.height).w,reach=Math.max(fw*.045,fw*(state.surfaceBrushSize||4)/100*1.6);let n=0;
 for(const sp of B.spots){if(Math.hypot(sp.x-px,sp.y-py)>reach+sp.r)continue;const e=spotConcealerDab(face,sp);if(!e)continue;if(cfg.edits.some(q=>q.mode!=='erase'&&Math.hypot(q.s-e.s,q.t-e.t)<.008))continue;if(cfg.edits.length>=1200)break;cfg.edits.push(e);n++;}
 if(n){const was=layerEnabled(face.settings,'concealer');cfg.enabled=true;recordLayerActivation(face,'concealer',was);}
 return n;
}
function addSurfaceDab(face,x,y,tool=state.tab){
 if(!surfacePointAllowed(face,x*guide.width,y*guide.height,tool))return false;
 const cfg=ensureSettings(face)[tool];cfg.edits??=[];if(cfg.edits.length>=1200)return false;
 const local=skinLocalCoordinates(face,guide.width,guide.height,x*guide.width,y*guide.height);
 const was=tool==='concealer'&&layerEnabled(face.settings,'concealer');cfg.edits.push({s:local.s,t:local.t,size:state.surfaceBrushSize,mode:state.surfaceBrushMode});if(tool==='concealer'){cfg.enabled=true;recordLayerActivation(face,'concealer',was);}return true;
}
function setSurfaceBrush(on){
 const f=selectedFace();if(!f)return;if(!on){state.surfaceBrush=false;renderControls();return;}
 checkpoint();const wasActive=layerEnabled(f.settings,state.tab),cfg=ensureSettings(f)[state.tab];state.surfaceBrushSize=surfaceBrushSizeByTool[state.tab]??8;state.surfaceBrushMode='add';
 if(state.tab==='concealer'){cfg.enabled=true;cfg.edits??=[];if(!((cfg.spot??85)>0))cfg.spot=85;}
 else{if(state.tab==='skinlight')cfg.region='painted';else cfg.scope='painted';activateLayerConfig(cfg,state.tab);}recordLayerActivation(f,state.tab,wasActive);
 hideRecognitionOverlays();state.surfaceBrush=true;/* V4.12 Focus: giữ nguyên khung nhìn khi bắt đầu vẽ mask */
 renderControls();renderLooks();scheduleRender();
}
function renderSurfaceEditor(area,face){
 const cfg=face.settings[state.tab],panel=document.createElement('div');panel.className='surface-editor';
 const spot=state.tab==='concealer',title=document.createElement('b');title.textContent=spot?'CHẤM CHE KHUYẾT ĐIỂM':state.tab==='skinlight'?'CHẤM / VẼ ÁNH SÁNG':'CHẤM / VẼ VÙNG CHỈNH';panel.append(title);
 const note=document.createElement('p');note.className='control-caption';note.textContent=spot?'Bật bút: vòng tròn hiện trên ảnh. Chạm chỗ khác hoặc kéo vòng tròn để dời tới vùng mụn; kéo nút tròn ở mép vòng (hoặc thanh Cỡ) để to / nhỏ theo vùng. Chạm vào giữa vòng để che các nốt bên trong; “Phủ kín cả vòng” che đều cả vùng. Hoặc bấm “AI tìm và che mụn cả mặt”. Chỗ chấm lấy màu da xung quanh, vân da vẫn giữ. Bút Xóa bỏ điểm che, không đổi ảnh gốc.':state.tab==='skinlight'?'Vẽ trực tiếp trên da để thêm ánh bóng. Vùng qua xương quai xanh dùng Da mặt + vùng da lộ, cần AI và ảnh một người.':'Chấm hoặc vẽ lên vùng cần chỉnh. Bút Xóa chỉ bỏ hiệu ứng, không xóa pixel ảnh. Giữ nốt ruồi / tàn nhang là lựa chọn cho phần chỉnh kết cấu.';panel.append(note);
 const toggle=document.createElement('button');toggle.type='button';toggle.id='surfaceBrushToggle';toggle.className='outline block';toggle.textContent=state.surfaceBrush?(spot?'✓ Đang chấm · Bấm để dừng':'✓ Đang vẽ · Bấm để dừng'):(spot?'Bật bút chấm che khuyết điểm':'Bật bút chọn vùng');if(spot)toggle.className='primary block';toggle.addEventListener('click',()=>setSurfaceBrush(!state.surfaceBrush));panel.append(toggle);
 if(state.surfaceBrush){const modes=document.createElement('div');modes.className='geometry-presets';for(const [mode,label]of spot?[['add','Chấm che'],['erase','Xóa điểm che']]:[['add','Thêm vùng'],['erase','Xóa hiệu ứng']]){const b=document.createElement('button');b.type='button';b.dataset.surfaceMode=mode;b.setAttribute('aria-pressed',String(state.surfaceBrushMode===mode));b.textContent=(state.surfaceBrushMode===mode?'✓ ':'')+label;b.addEventListener('click',()=>{state.surfaceBrushMode=mode;renderControls()});modes.append(b)}panel.append(modes);
  const label=document.createElement('label');label.htmlFor='surfaceBrushSize';label.textContent=(spot?'Cỡ vòng tròn: ':'Cỡ bút: ')+state.surfaceBrushSize+'% chiều rộng mặt';const size=document.createElement('input');size.type='range';size.id='surfaceBrushSize';size.min=2;size.max=25;size.step=1;size.value=state.surfaceBrushSize;size.addEventListener('input',()=>{state.surfaceBrushSize=Number(size.value);surfaceBrushSizeByTool[state.tab]=state.surfaceBrushSize;label.textContent=(spot?'Cỡ vòng tròn: ':'Cỡ bút: ')+state.surfaceBrushSize+'% chiều rộng mặt';if(spot)renderGuides();});panel.append(label,size);if(spot){const row=document.createElement('div');row.className='geometry-presets';const go=document.createElement('button');go.type='button';go.id='concealCircleApply';go.textContent=state.surfaceBrushMode==='erase'?'✕ Xoá che trong vòng':'✓ Che các nốt trong vòng';go.addEventListener('click',()=>applyConcealCircle(false));row.append(go);if(state.surfaceBrushMode!=='erase'){const all=document.createElement('button');all.type='button';all.id='concealCircleWhole';all.textContent='◎ Phủ kín cả vòng';all.addEventListener('click',()=>applyConcealCircle(true));row.append(all);}panel.append(row);}
 }
 if(spot){const auto=document.createElement('button');auto.type='button';auto.className='outline block';auto.textContent='✦ AI tìm và che mụn cả mặt';auto.addEventListener('click',()=>{checkpoint();const before=(cfg.edits||[]).length,was=layerEnabled(face.settings,'concealer');cfg.edits=blemishConcealerEdits(face,cfg.edits||[],true);cfg.enabled=true;cfg.spot=Math.max(Number(cfg.spot??85),92);recordLayerActivation(face,'concealer',was);const n=cfg.edits.length-before;renderControls();scheduleRender();setStatus(n?'AI đã chấm che '+n+' nốt mụn / thâm. Chạm thêm chỗ còn sót, hoặc bật Xóa điểm che để bỏ chỗ không muốn.':'AI chưa thấy nốt nào rõ – hãy bật bút và chạm vào chỗ muốn che.');});panel.append(auto);}
 const count=document.createElement('p');count.className='control-caption';count.textContent=(cfg.edits?.length||0)+(spot?' điểm che lưu riêng cho người này. Áp look khác vẫn giữ các điểm che.':' điểm vẽ lưu riêng cho người này.');panel.append(count);
 const clear=document.createElement('button');clear.type='button';clear.id='surfaceBrushClear';clear.className='text-button';clear.textContent=spot?'Xóa tất cả điểm che':'Xóa toàn bộ nét vẽ lớp này';clear.disabled=!cfg.edits?.length;clear.addEventListener('click',()=>{checkpoint();cfg.edits=[];renderControls();scheduleRender()});panel.append(clear);area.append(panel);
}

/* =============================================================
   Controls: isolated parameters by face and by image-side.
   ============================================================= */
const percentFields=new Set(['glossy','bloom','glossySkin','glossyGlitter','glossyEyes','sculpt','ring','pattern','evenTone','markFade','spot','neckBalance','coat','roughness','micro','polish','repair','glossCoat','glossRoughness','upperIntensity','lower','lowerCurl','mascara','intensity','gloss','smooth','brighten','glow','saturation','sheer','realism','texture','density','sharpness','inner','velvet','shimmer','curl','shine','blemishes','darkCircles','uneven','pores','blur','matte','shadows','highlights','balance','blemishSmooth','evenTone','aegyoFold','keepForm']);
function editingConfigs(face,tab=state.tab){const raw=ensureSettings(face)[tab];if(TABS[tab].sides)return activeSides().map(side=>raw[side]);if(tab==='finish'&&state.finishRegion!=='face')return [raw.regions[state.finishRegion]];return [raw];}
function uiSetting(){const f=selectedFace();return f?editingConfigs(f)[0]:null;}
function formatValue(key,v){if(state.tab==='eyesize')return (Number(v)>0?'+':'')+v;if(state.tab==='beautymarks'&&key==='density')return v+' nốt';if(state.tab==='beautymarks'&&key==='opacity')return v+'%';if(['smileLines','wrinkles','originalStrength'].includes(key))return (Number(v)>0?'+':'')+v+'%';if(percentFields.has(key))return v+'%';if(['thickness','length','lowerLength','lowerDensity','lowerThickness','size','spread','width','coverage','softness'].includes(key))return v+'%';if(['lift','arch','brightness','warmth','sideL','sideR'].includes(key))return (Number(v)>0?'+':'')+v;return String(v);}
const LIP_SHAPE_KEYS=new Set(['shapeOnly','balance','sideL','sideR','linerOn','linerWidth']);
function mutateValue(key,v){const f=selectedFace();if(!f)return;const tab=state.tab,def=TABS[tab],settings=editingConfigs(f),wasActive=layerEnabled(f.settings,tab);
 const befores=f.look?settings.map(cfg=>deepCopy(cfg)):null;
 if(tab==='finish')f.settings.finish.enabled=true;if(TABS[tab].sides)f.settings[tab].enabled=true;
 for(const cfg of settings){
  cfg.enabled=true;
  cfg[key]=v;
  if(key==='color'&&['finish','skinlight','highlight','gloss'].includes(tab)&&!(cfg.colorAmount>0))cfg.colorAmount=70;
  // V4.81 a new eyeshadow colour recolours the whole eye (transition and accent follow it); they can still be set apart
  if(tab==='shadow'&&key==='color'&&/^#[0-9a-f]{6}$/i.test(v)){cfg.color2=mixHex(v,'#fae8de',.55);cfg.accent=clearShadowAccent(v);}
  if(tab==='skintone'&&key==='tone'){cfg.color=SKIN_TONE_MAP[v]||cfg.color;}
  // V5.51 the lip SHAPE tools (Cân môi, Kéo viền, Kẻ viền, Chỉ sửa dáng) never paint a lipstick; picking a colour / shade /
  // layout does, and leaves "Chỉ sửa dáng" by itself
  if(tab==='eyelid'&&key==='aegyoOn'&&!(Number(cfg.aegyo)>0)){cfg.aegyoOn=true;cfg.aegyo=65;setTimeout(()=>renderControls(),0);}/* no aegyo yet: the switch turns it on */
  const lipShapeKey=tab==='lip'&&LIP_SHAPE_KEYS.has(key);if(tab==='lip'&&!lipShapeKey)cfg.shapeOnly=false;
  if(tab==='lip'&&lipShapeKey&&key!=='shapeOnly'&&!(cfg.intensity>0))cfg.shapeOnly=true;
  if(!lipShapeKey&&!(tab==='concealer'&&['blemishSmooth','evenTone','spot','markFade'].includes(key))&&key!=='intensity'&&key!=='originalStrength'&&!GLOSSY_KEYS.has(key)&&'intensity' in cfg&&cfg.intensity===0&&!(tab==='eyelid'&&key.startsWith('aegyo'))){/* V5.28 the aegyo-sal sliders never switch the crease on */
   cfg.intensity=({autolight:65,colorcorrect:55,primer:60,cushion:58,powder:60,gloss:60,brow:78,lip:82,blush:68,shadow:55,liner:55,lashes:78,skintone:48,foundation:55,concealer:48,contour:52,highlight:50,finish:55,skinlight:60,skintexture:60})[tab]??60;
  }
 }
 if(befores)settings.forEach((cfg,i)=>recordLookEdit(f,tab,cfg,befores[i]));
 recordLayerActivation(f,tab,wasActive);
 // Auto-enabling a zero-intensity layer can also change a second slider.
 // Keep its value and the Finish summary in sync without rebuilding the drawer.
 const current=uiSetting();
 for(const input of $('controls').querySelectorAll('input[data-setting]')){
  const setting=input.dataset.setting;if(current[setting]==null)continue;
  input.value=current[setting];const output=input.closest('.control-group')?.querySelector('output');if(output)output.textContent=formatValue(setting,current[setting]);
 }
 $('controls').querySelector('.fin-status')?.dispatchEvent(new Event('finishchange'));
 const layerToggle=$('layerEnabled');if(layerToggle){layerToggle.checked=settings.every(cfg=>editingConfigActive(f,cfg,tab));layerToggle.indeterminate=false;}
 if(state.surfaceBrush&&!layerEnabled(f.settings,tab)){stopSurfaceBrush();renderControls();}
 const applyAll=$('btnApplyLayerAll');if(applyAll)applyAll.disabled=state.faces.length<2||!layerEnabled(f.settings,tab);
 clearGuidesForMakeup();renderLooks();scheduleRender();
 focusIfSmall();
 setStatus(`Đang xem ${def.title} ở Người ${state.faces.indexOf(f)+1}. Giữ “Xem gốc” để so sánh; bấm Cận mặt để kiểm tra.`);
}

function renderFaceGeometry(face){
 const area=$('faceGeometryControls');area.replaceChildren();
 if(!face){const p=document.createElement('p');p.className='control-caption';p.textContent='Nhận diện mặt để chỉnh viền theo từng người.';area.append(p);return;}
 const geo=geometryOf(face);
 for(const [key,title,min,max,fallback,id] of [['temples','Độ rộng thái dương',60,160,DEFAULT_TEMPLES,'temple'],['forehead','Chiều cao trán',0,160,DEFAULT_FOREHEAD,'forehead']]){
  const group=document.createElement('div');group.className='geometry-control';
  const label=document.createElement('label');label.htmlFor=id+'Number';label.textContent=title;
  const row=document.createElement('div');row.className='geometry-number';
  const minus=document.createElement('button');minus.type='button';minus.className='mini';minus.textContent='−';minus.setAttribute('aria-label','Giảm '+title.toLowerCase());
  const number=document.createElement('input');number.type='number';number.id=id+'Number';number.min=min;number.max=max;number.step=1;number.value=geo[key]??fallback;number.setAttribute('aria-label',title+' (%)');
  const unit=document.createElement('span');unit.textContent='%';
  const plus=document.createElement('button');plus.type='button';plus.className='mini';plus.textContent='+';plus.setAttribute('aria-label','Tăng '+title.toLowerCase());row.append(minus,number,unit,plus);
  const range=document.createElement('input');range.type='range';range.id=id+'Range';range.min=min;range.max=max;range.step=1;range.value=number.value;range.setAttribute('aria-label',title);
  let draggingRange=false;
  const apply=(value,history=true)=>{if(!Number.isFinite(value))return;const v=clamp(Math.round(value),min,max);if(v!==geo[key]){if(history)checkpoint();geo[key]=v;}number.value=range.value=String(v);state.showSkinMask=true;state.showGuides=true;$('showGuides').checked=true;$('btnClearGuides').textContent='Ẩn đường viền';scheduleRender();renderLooks();};
  range.addEventListener('pointerdown',()=>{checkpoint();draggingRange=true});for(const evt of ['pointerup','pointercancel','blur'])range.addEventListener(evt,()=>{draggingRange=false});
  range.addEventListener('input',()=>apply(Number(range.value),!draggingRange));
  number.addEventListener('input',()=>{if(number.value!==''&&number.validity.valid)apply(Number(number.value))});number.addEventListener('change',()=>apply(number.value===''?geo[key]:Number(number.value)));
  minus.addEventListener('click',()=>apply(Number(geo[key]??fallback)-1));plus.addEventListener('click',()=>apply(Number(geo[key]??fallback)+1));
  group.append(label,row,range);area.append(group);
 }
 const presets=document.createElement('div');presets.className='geometry-presets';
 for(const n of [90,100,110,120,140]){const b=document.createElement('button');b.type='button';b.textContent=n+'%';b.title='Độ rộng thái dương '+n+'%';b.addEventListener('click',()=>{checkpoint();geo.temples=n;renderFaceGeometry(face);state.showSkinMask=true;scheduleRender()});presets.append(b)}
 const help=document.createElement('p');help.className='control-caption';help.textContent='100% = viền gốc; 120% = nới 20% tại vùng thái dương. Không đổi mắt hoặc cằm. Tỷ lệ được áp dụng vào mask ngay khi nhận diện, lưu riêng từng người và xuất ảnh theo đúng viền.';
 const ai=document.createElement('label');ai.className='toggle';const cb=document.createElement('input');cb.type='checkbox';cb.checked=geo.aiAssist!==false;cb.disabled=!state.skinSeg;cb.addEventListener('change',()=>{checkpoint();geo.aiAssist=cb.checked;scheduleRender()});const text=document.createElement('span');text.textContent='AI loại tóc / kính trong viền';ai.append(cb,text);area.append(presets,help,ai);
}
function toggleCurrentLayer(force){
 const f=selectedFace();if(!f)return;const configs=editingConfigs(f),wasActive=layerEnabled(f.settings,state.tab);
 checkpoint();const on=force??!configs.every(s=>editingConfigActive(f,s)),befores=f.look?configs.map(c=>deepCopy(c)):null;for(const s of configs){if(on)activateLayerConfig(s,state.tab);else s.enabled=false;}if(on&&(state.tab==='finish'||TABS[state.tab].sides))f.settings[state.tab].enabled=true;recordLayerActivation(f,state.tab,wasActive);if(befores)configs.forEach((c,i)=>recordLookEdit(f,state.tab,c,befores[i]));renderControls();renderLooks();scheduleRender();if(on)focusIfSmall();
}
function applyCurrentLayerToAll(){
 const source=selectedFace(),tab=state.tab;if(!source||state.faces.length<2||!layerEnabled(source.settings,tab))return;
 checkpoint();for(const face of state.faces){if(face.id===source.id)continue;ensureSettings(face);const wasActive=layerEnabled(face.settings,tab);
  if(TABS[tab].sides){for(const side of activeSides())face.settings[tab][side]=deepCopy(source.settings[tab][side]);}
  else if(tab==='finish'&&state.finishRegion!=='face'){face.settings.finish.regions[state.finishRegion]=deepCopy(source.settings.finish.regions[state.finishRegion]);face.settings.finish.enabled=true;}
  else face.settings[tab]=deepCopy(source.settings[tab]);if(TABS[tab].sides)face.settings[tab].enabled=true;recordLayerActivation(face,tab,wasActive);if(!INDEPENDENT_SKIN_LAYERS.includes(tab))face.look=null;
 }
 hideRecognitionOverlays();setZoom(1);renderControls();renderLooks();scheduleRender();setStatus(`Đã áp dụng lớp ${TABS[tab].title} cho ${state.faces.length} người. Các lớp khác được giữ riêng; có thể Hoàn tác.`);
}
// V4.58 "Mi từ các look": every look's finished false-lash set (style, length, curl, density, thickness,
// lower lashes, mascara, eye-pop) can be put on by itself from the lash tool; the other layers stay.
const LOOK_LASH_ORDER=()=>{const ids=[...document.querySelectorAll('#lookList .look-card')].map(b=>b.dataset.look).filter(id=>LOOKS[id]);return ids.length?ids:Object.keys(LOOKS);};
function lookLashSet(id){
 const set=makeupLookSettings(id,100),L=deepCopy(set.lashes.left),R=deepCopy(set.lashes.right);
 for(const c of [L,R]){c.length=Math.min(Number(c.length)||100,112);c.thickness=Math.min(Number(c.thickness)||100,100);c.density=Math.min(Number(c.density)||100,106);c.lowerLength=Math.min(Number(c.lowerLength)||100,116);c.lowerThickness=Math.min(Number(c.lowerThickness)||90,135);}
 return {left:L,right:R};
}
function applyLookLashes(id){
 const face=selectedFace();if(!face||!LOOKS[id])return;checkpoint();
 const wasActive=layerEnabled(face.settings,'lashes'),src=lookLashSet(id),raw=ensureSettings(face).lashes;raw.enabled=true;
 for(const side of activeSides()){const cur=raw[side],prev=cur.enabled!==false?Number(cur.intensity)||0:0;Object.assign(cur,deepCopy(src[side]),{enabled:true,intensity:prev>0?Math.max(prev,80):92,lookLashes:undefined});delete cur.lookLashes;}
 face.lookLashId=id;fitLashesToFace(face,{sides:activeSides(),lashesOnly:true});
 recordLayerActivation(face,'lashes',wasActive);if(face.look)for(const cfg of editingConfigs(face,'lashes'))recordLookEdit(face,'lashes',cfg,null);clearGuidesForMakeup();renderControls();renderLooks();scheduleRender();
 setStatus('Đã gắn mi của look '+LOOKS[id].label+' – các lớp khác giữ nguyên. Chỉnh tiếp độ dài, cong, mi dưới bên dưới.');
}
function lookLashPicker(face){
 const wrap=document.createElement('div');wrap.className='look-lash-picker';
 const head=document.createElement('div');head.className='control-label';head.innerHTML='Mi từ các look (chỉ đổi mi) <small>· vuốt ngang để xem thêm</small>';wrap.append(head);
 const row=document.createElement('div');row.className='option-pills layout-choices look-lash-grid';
 for(const id of LOOK_LASH_ORDER()){const look=LOOKS[id],cfg=look.lashesCfg||{},style=face?.lookLashId===id?face.settings.lashes.left.style:(lookLashSet(id).left.style||cfg.style||'natural');
  const btn=document.createElement('button');btn.type='button';btn.className='option-pill'+(face?.lookLashId===id?' selected':'');btn.title='Gắn bộ mi của '+look.label;
  try{btn.append(layoutThumbnail('lashes',style));}catch(e){}
  const cap=document.createElement('span');cap.textContent=look.label.replace(/^(Trend|Mắt xinh) · /,'');btn.append(cap);
  btn.addEventListener('click',()=>applyLookLashes(id));row.append(btn);}
 wrap.append(row);return wrap;
}
function layoutThumbnail(tab,value){
 const canvas=newCanvas(62,32),c=canvas.getContext('2d'),i=Object.keys(V4_LAYOUTS[tab]||{}).indexOf(value);c.lineCap='round';c.lineJoin='round';c.strokeStyle='#e4c38b';c.fillStyle='#c79775';
 if(tab==='lashes'&&LASH_STUDIO_BY_ID[value]){studioLashThumbnail(c,value);canvas.setAttribute('aria-hidden','true');return canvas;}
 if(tab==='lens'&&LENS_STYLES[value]){const L=LENS_STYLES[value],R=10+L.size/14;c.fillStyle='#f3ece6';c.beginPath();c.ellipse(31,16,24,10,0,0,Math.PI*2);c.fill();c.save();c.beginPath();c.ellipse(31,16,24,10,0,0,Math.PI*2);c.clip();const g=c.createRadialGradient(31,16,2,31,16,R);g.addColorStop(0,'#1a1414');g.addColorStop(.32,'#1a1414');g.addColorStop(.38,L.color);g.addColorStop(.86,L.color);g.addColorStop(1,`rgba(20,16,16,${.4+L.ring/170})`);c.fillStyle=g;c.beginPath();c.arc(31,16,R,0,Math.PI*2);c.fill();c.fillStyle='rgba(255,255,255,.85)';c.beginPath();c.arc(27,12,1.6,0,Math.PI*2);c.fill();c.restore();canvas.setAttribute('aria-hidden','true');return canvas;}
 if(tab==='brow'){const arch={natural:7,straight:2,soft:9,higharch:14,slim:8,defined:10,feather:7,korean:3,western:12,tailup:11}[value]||7;c.lineWidth=value==='slim'?2:value==='feather'?5:3.5;c.beginPath();c.moveTo(8,24);c.quadraticCurveTo(31,24-arch*1.6,54,value==='tailup'?13:21);c.stroke();for(let n=0;n<11;n++){const x=11+n*3.5;c.lineWidth=.65;c.beginPath();c.moveTo(x,23-Math.sin(n/11*Math.PI)*arch);c.lineTo(x+1,19-Math.sin(n/11*Math.PI)*arch);c.stroke()}}
 else if(tab==='lip'){const g=c.createLinearGradient(0,7,value==='ombre'?62:0,27);g.addColorStop(0,value==='tint'?'#aa686b':'#cc6779');g.addColorStop(1,value==='ombre'?'#7d304a':'#a94461');c.fillStyle=g;c.beginPath();c.ellipse(31,18,23,value==='gradient'?7:10,0,0,Math.PI*2);c.fill();if(value==='ximuoi'){c.fillStyle='rgba(246,214,206,.85)';c.beginPath();c.ellipse(31,18,23,10,0,0,Math.PI*2);c.fill();const r=c.createRadialGradient(31,18,1,31,18,17);r.addColorStop(0,'#b02a48');r.addColorStop(.55,'rgba(204,80,110,.8)');r.addColorStop(1,'rgba(230,150,160,0)');c.fillStyle=r;c.beginPath();c.ellipse(31,18,22,9,0,0,Math.PI*2);c.fill();}c.fillStyle='#291e23';c.beginPath();c.ellipse(31,18,19,2,0,0,Math.PI*2);c.fill();if(value==='glass'||value==='full'){c.strokeStyle='#f5d8d6';c.lineWidth=1.6;c.beginPath();c.ellipse(31,22,10,1.5,0,0,Math.PI);c.stroke()}}
 else if(tab==='blush'){
  const x=value==='draped'?39:value==='sun'?31:value==='korean'?25:value==='apple'?28:29,y=value==='undereye'?12:value==='korean'?15:value==='apple'?20:18;
  c.save();c.translate(x,y);c.rotate(value==='diagonal'?-.55:value==='lifted'?-.32:value==='draped'?-.42:0);
  c.scale(value==='sun'?1.55:value==='korean'?.84:value==='draped'?1.25:value==='lifted'?1.12:value==='diagonal'?1.24:1,value==='flush'?.88:value==='apple'?1.12:value==='undereye'?.68:value==='draped'?.72:value==='lifted'?.76:value==='diagonal'?.62:value==='korean'?.86:1);
  const g=c.createRadialGradient(0,0,0,0,0,15);g.addColorStop(0,'#e69a9bd8');g.addColorStop(.55,'#e69a9b66');g.addColorStop(1,'#e69a9b00');c.fillStyle=g;c.fillRect(-18,-18,36,36);c.restore();
  c.strokeStyle='#a99a89';c.lineWidth=1;c.beginPath();c.moveTo(9,26);c.quadraticCurveTo(31,31,53,24);c.stroke();
 }
 else{c.strokeStyle='#bdb3a4';c.lineWidth=1.3;c.beginPath();c.moveTo(7,22);c.quadraticCurveTo(29,7,51,22);c.quadraticCurveTo(29,30,7,22);c.stroke();if(tab==='shadow'){const g=c.createLinearGradient(9,8,52,value==='vertical'?28:8);g.addColorStop(0,value==='outer'?'#986a88':'#bd9189');g.addColorStop(1,value==='halo'?'#efd2b1':'#776273');c.fillStyle=g;c.globalAlpha=.8;c.beginPath();c.ellipse(value==='outer'?44:30,value==='lower'?27:13,value==='outer'?11:22,value==='crease'?2:6,0,0,Math.PI*2);c.fill()}
 else if(tab==='liner'){c.strokeStyle='#edc88e';c.lineWidth=value==='bold'?3:1.7;c.beginPath();c.moveTo(8,22);c.quadraticCurveTo(29,8,51,22);if(!['natural','classic','inner'].includes(value))c.lineTo(58,value==='puppy'?25:value==='cat'?9:15);c.stroke()}
 else{c.fillStyle='#edcf9e';const profile=V45_LASH_PROFILES[value]||V45_LASH_PROFILES.natural,n=profile.cluster?8:value==='volume'?23:17;for(let j=0;j<n;j++){const u=j/(n-1),x=9+u*44,y=22-Math.sin(u*Math.PI)*7,h=48*profile.height*(.54+.46*Math.sin(u*Math.PI))*(profile.cluster?1:j%4===1?1:.67),fan=(u-.5)*.70;for(let f=0;f<(profile.cluster?3:1);f++){const off=f===0?0:f===1?-1.4:1.4,len=h*(f?.66:1),p={x:x+off,y};c.globalAlpha=f?.64:.90;v45LashRibbon(c,{p,c1:{x:p.x+fan,y:y-len*.25},c2:{x:x+fan*2,y:y-len*.91},tip:{x:x+fan*3,y:y-len},width:f?.54:value==='volume'?.95:.72});}}c.globalAlpha=1;}}
 canvas.setAttribute('aria-hidden','true');return canvas;
}
function skinMaterialThumbnail(style){
 const canvas=newCanvas(62,32),c=canvas.getContext('2d'),matte=['cloud','velvet','porcelain'].includes(style);
 const base=c.createRadialGradient(24,10,1,31,18,23);base.addColorStop(0,style==='porcelain'?'#efcdb3':'#dfb08f');base.addColorStop(.65,style==='velvet'?'#b68670':'#ca977c');base.addColorStop(1,'#705247');c.fillStyle=base;c.beginPath();c.ellipse(31,17,23,14,0,0,Math.PI*2);c.fill();
 const radius={glass:5,dewy:11,satin:13,cloud:16,velvet:18,porcelain:14}[style]||13,peak={glass:.95,dewy:.63,satin:.32,cloud:.17,velvet:.10,porcelain:.25}[style]||.3;
 const g=c.createRadialGradient(25,10,0,25,10,radius);g.addColorStop(0,`rgba(255,244,223,${peak})`);g.addColorStop(1,'rgba(255,244,223,0)');c.fillStyle=g;c.beginPath();c.ellipse(25,10,radius,Math.min(12,radius*.7),-.3,0,Math.PI*2);c.fill();
 if(!matte){c.fillStyle='#fff4df';c.globalAlpha=style==='glass'?.7:.25;c.beginPath();c.ellipse(39,18,1.8,4,-.4,0,Math.PI*2);c.fill()}canvas.setAttribute('aria-hidden','true');return canvas;
}
function editingConfigActive(face,cfg,tab=state.tab){if(TABS[tab].sides&&face.settings[tab].enabled===false)return false;return !(tab==='finish'&&state.finishRegion!=='face'&&face.settings.finish.enabled===false)&&layerConfigActive(cfg,tab);}
function setFinishRegion(region){if(!UI_FINISH_REGIONS[region])return;state.finishRegion=region;state.surfaceBrush=false;renderControls();}
// A complete, editable clear-coat preset in one action. Replaces the previous
// Finish configuration so regional overrides cannot hide the chosen material.
const FINISH_MAGIC_PRESETS={
 glass:{intensity:80,shine:88,coat:86,roughness:24,micro:78,smooth:24,coverage:58,texture:93},
 dewy:{intensity:82,shine:84,coat:84,roughness:42,micro:70,smooth:26,coverage:58,texture:92},
 satin:{intensity:84,shine:70,coat:82,roughness:40,micro:67,smooth:26,coverage:60,texture:93},
 cloud:{intensity:84,shine:28,coat:72,roughness:78,micro:60,smooth:32,coverage:64,texture:92},
 velvet:{intensity:84,shine:20,coat:70,roughness:83,micro:58,smooth:28,coverage:62,texture:93},
 porcelain:{intensity:82,shine:64,coat:80,roughness:34,micro:72,smooth:32,coverage:64,texture:92}
};
function applyFinishMagic(style,variant,keepValues=false){
 const face=selectedFace();if(!face)return;ensureSettings(face);
 const region=UI_FINISH_REGIONS[state.finishRegion]?state.finishRegion:'face',parent=face.settings.finish,current=region==='face'?parent:parent.regions[region];
 const chosen=FINISH_MAGIC_PRESETS[style]?style:current.style||'glass',active=current.enabled!==false&&current.intensity>0;
 checkpoint();const wasActive=layerEnabled(face.settings,'finish');
 const cfg=keepValues&&active?{...current,enabled:true,variant:variant??current.variant??'none'}:{...skinFinishConfig(chosen),...FINISH_MAGIC_PRESETS[chosen],polish:22,repair:68,evenTone:70,sculpt:55,color:current.color||'#ffffff',colorAmount:current.colorAmount||0,variant:variant??(current.variant&&current.variant!=='none'?current.variant:'clear'),enabled:true};
 if(variant!==undefined){
  // A named variant starts at its own neutral light colour; an earlier custom
  // tint must not turn a pearl selection orange. Custom colour stays editable.
  cfg.color='#ffffff';cfg.colorAmount=0;
  if(['pearl','sun'].includes(cfg.variant)){cfg.shine=Math.max(55,cfg.shine);cfg.coat=Math.max(50,cfg.coat);}
 }
 if(region==='face')face.settings.finish={...skinFinishDefaults(),...cfg,harmonize:parent.harmonize||0};else{parent.enabled=true;parent.regions[region]=cfg;}
 state.finishRegion=region;recordLayerActivation(face,'finish',wasActive);clearGuidesForMakeup();renderControls();renderLooks();scheduleRender();
 setStatus('Đã áp '+UI_SKIN_FINISHES[cfg.style]+' · '+UI_FINISH_REGIONS[region]+'. Các vùng khác được giữ khi chỉnh riêng.');
}

function renderFinishEditor(area,face){
 const cfg=face.settings.finish,row=document.createElement('div');row.className='finish-editor';
 const label=document.createElement('label');label.htmlFor='finishRegion';label.textContent='Vùng đang pha';
 const select=document.createElement('select');select.id='finishRegion';for(const [id,name]of Object.entries(UI_FINISH_REGIONS)){const option=document.createElement('option');option.value=id;option.textContent=name;select.append(option)}select.value=state.finishRegion;select.addEventListener('change',()=>setFinishRegion(select.value));row.append(label,select);
 const count=Object.values(cfg.regions).filter(r=>r.enabled!==false&&r.intensity>0).length,note=document.createElement('p');note.className='control-caption';note.textContent=count?`${count} vùng đang có Finish Skin riêng. “Toàn mặt” là lớp phủ chung; tắt lớp tại Toàn mặt để tạm ẩn cả bản phối.`:'Chỉnh Toàn mặt hoặc chọn từng vùng. Chọn vùng chỉ đổi chỗ đang chỉnh, chưa thêm hiệu ứng.';row.append(note);
 const mix=document.createElement('button');mix.type='button';mix.id='btnFinishMix';mix.className='outline block';mix.textContent='Phối bóng: trán Satin · má Glass · mũi Dewy';mix.addEventListener('click',()=>{checkpoint();const wasActive=layerEnabled(face.settings,'finish');cfg.enabled=true;cfg.intensity=0;for(const [id,style,shine]of [['forehead','satin',35],['leftCheek','glass',68],['rightCheek','glass',68],['nose','dewy',55],['chin','satin',30]])Object.assign(cfg.regions[id],skinFinishConfig(style),{enabled:true,intensity:65,shine});recordLayerActivation(face,'finish',wasActive);state.finishRegion='face';clearGuidesForMakeup();renderControls();renderLooks();scheduleRender();focusIfSmall()});row.append(mix);
 const clear=document.createElement('button');clear.type='button';clear.id='btnFinishClearRegions';clear.className='text-button';clear.textContent='Xóa phối riêng, giữ lớp toàn mặt';clear.disabled=!count;clear.addEventListener('click',()=>{checkpoint();cfg.regions=skinFinishDefaults().regions;renderControls();renderLooks();scheduleRender()});row.append(clear);
 const tools=document.createElement('div');tools.className='skin-tool-links';for(const [tab,text]of [['skinlight','Vẽ ánh sáng'],['skintexture','Chỉnh kết cấu'],['foundation','Nền trong']]){const b=document.createElement('button');b.type='button';b.className='outline small';b.textContent=text;b.addEventListener('click',()=>$('categoryTabs').querySelector(`[data-tab="${tab}"]`).click());tools.append(b)}row.append(tools);area.append(row);
}
const QUICK_CONTROL_KEYS={
 brow:['originalStrength','shape','intensity','color','thickness','nativeTint'],lip:['color','layout','lipLight','intensity','lipBase','finish','gloss'],
 blush:['intensity','style','color','size'],shadow:['intensity','style','color'],liner:['intensity','style','color'],lashes:['length','curl','density','thickness','upperIntensity','lower','lowerLength','lowerCurl','lowerDensity','lowerThickness','intensity','style','color'],
 primer:['intensity','tone','smooth'],colorcorrect:['intensity','undereye','nose','cheek','spots'],foundation:['intensity','finish','color'],cushion:['intensity','color','sheer'],concealer:['intensity','layout','spot','brightness','markFade','blemishSmooth','evenTone'],
 powder:['intensity','finish','matte'],gloss:['intensity','region','shine'],contour:['intensity','layout','color'],highlight:['intensity','layout','color'],
 autolight:['intensity','exposure'],skin:['smooth','brighten','glow'],skintexture:['intensity','scope','blemishes'],
 lens:['style','intensity','size','color','ring'],eyelid:['aegyo','aegyoStyle','aegyoSize','intensity','style','height','depth'],eyesize:['size','shape'],
 age:['smileLines','wrinkles'],skintone:['intensity','tone','color'],finish:['intensity','style','evenTone','sculpt','repair','texture','shine'],skinlight:['intensity','region','shine','color','colorAmount'],beautymarks:['style','color','size','opacity','intensity']
};
// V4.20: open the current layer values rather than reapplying presets.
const FINISH_TOOLS=['finish','autolight','gloss','highlight','skinlight'];
const FINISH_TOOL_NAMES={finish:'Chất da',autolight:'Ánh sáng',gloss:'Phủ bóng & màu',highlight:'Bắt sáng',skinlight:'Vẽ ánh sáng'};
const toolViewMemory=new Map(),TOOL_DETAIL_OPEN=new Set(),TOOL_GROUP_LAST=new Map();
const TOOL_GROUP_SHORT={'Nền và phấn':'Nền','Mắt và chân mày':'Mắt · mày','Má và môi':'Má · môi','Da và chất liệu':'Da'};
let lastMakeupTool='finish';
function rememberToolView(){if($('panelScroll').dataset.active!=='makeup'||!selectedFace())return;toolViewMemory.set(state.selectedId+':'+state.tab,{side:state.side,region:state.finishRegion,scroll:$('panelScroll').scrollTop});}
function makeFinishSectionLinks(){
 const nav=document.createElement('nav');nav.className='finish-section-links';nav.setAttribute('aria-label','Thông số Finish Skin');
 for(const [section,label]of [['look','Chất da'],['clean','Làm đều'],['gloss','Ánh bóng & màu'],['blend','Phối vùng'],['mask','Mask da'],['harmony','Dung hòa']]){const b=document.createElement('button');b.type='button';b.dataset.finishSection=section;b.textContent=label;b.addEventListener('click',()=>scrollToFinishSection(section));nav.append(b);}return nav;
}
// V4.20: shared slider controls for live steps and editable recipe drafts.
let inlineLayerUpdating=0;
const inlineLayerViews=new Map(),inlineLayerDetails=new Map();
function inlineLayerValue(key,value,tab){if(typeof value!=='number')return String(value??'');if(tab==='eyesize')return (value>0?'+':'')+value;if(tab==='beautymarks'&&key==='density')return value+' nốt';if(['originalStrength','smileLines','wrinkles'].includes(key))return (value>0?'+':'')+value+'%';if(['brightness','warmth','arch','lift','originalStrength','smileLines','wrinkles','depth','exposure','direction','horizontal','curve'].includes(key))return (value>0?'+':'')+value;return value+'%';}
function inlineView(target){
 const key=target.id+':'+target.tab;let view=inlineLayerViews.get(key);
 if(!view){const saved=target.kind==='live'?toolViewMemory.get(target.face.id+':'+target.tab):null;view={side:saved?.side||(state.tab===target.tab?state.side:'both'),region:saved?.region||'face'};inlineLayerViews.set(key,view);}return view;
}
function inlineConfigs(target){const raw=target.get();if(!raw)return [];const view=inlineView(target);if(TABS[target.tab].sides)return (view.side==='both'?['left','right']:[view.side]).map(side=>raw[side]);return [target.tab==='finish'&&view.region!=='face'?raw.regions[view.region]:raw];}
function liveInlineTarget(face,tab){return {id:'face:'+face.id,kind:'live',face,tab,get:()=>face.settings[tab]};}
function inlineTargetReady(target){return target.kind==='live'?state.faces.includes(target.face)&&!state.busy&&!state.loading&&!workSessionBusy:!!recipeEditorDraft&&!state.busy&&!state.loading&&!workSessionBusy;}
function checkpointInline(target){if(!inlineTargetReady(target))return;if(target.kind==='live')checkpoint();else{checkpointRecipeDraft();if(recipePreviewActive())checkpoint();}}
function changeInlineLayer(target,key,value){
 if(!inlineTargetReady(target))return;const raw=target.get();if(!raw)return;const configs=inlineConfigs(target),tab=target.tab;
 const was=target.kind==='live'?layerEnabled(target.face.settings,tab):false;raw.enabled=true;
 for(const cfg of configs){cfg.enabled=true;cfg[key]=value;
  if(key==='color'&&['finish','gloss','highlight','skinlight'].includes(tab)&&!(cfg.colorAmount>0))cfg.colorAmount=70;
  if(tab==='skintone'&&key==='tone')cfg.color=SKIN_TONE_MAP[value]||cfg.color;
  if(tab==='finish'&&key==='variant'){cfg.color='#ffffff';cfg.colorAmount=0;if(['pearl','sun'].includes(value)){cfg.shine=Math.max(55,cfg.shine);cfg.coat=Math.max(50,cfg.coat);}}
  if(key!=='intensity'&&key!=='originalStrength'&&key!=='harmonize'&&!GLOSSY_KEYS.has(key)&&cfg.intensity===0&&!(tab==='eyelid'&&key.startsWith('aegyo'))&&!(tab==='concealer'&&['blemishSmooth','evenTone','spot','markFade'].includes(key)))activateLayerConfig(cfg,tab);
 }
 if(target.kind==='live'){
  recordLayerActivation(target.face,tab,was);if(!INDEPENDENT_SKIN_LAYERS.includes(tab))target.face.look=null;
  inlineLayerUpdating++;try{renderLooks();updateActions();syncInlineLayerEditors();scheduleRender();}finally{inlineLayerUpdating--;}
  setStatus('Đang chỉnh '+TABS[tab].title+' bằng thanh trượt. Các bước khác giữ nguyên thông số.');
 }else{updateRecipePreviewLayer(tab);syncInlineLayerEditors();renderRecipeEditorStatus();}
}
function syncInlineLayerEditors(root=document){
 for(const editor of root.querySelectorAll('.inline-layer-editor')){
  const target=editor._inlineTarget;if(!target)continue;const configs=inlineConfigs(target);if(!configs.length)continue;
  for(const node of editor.querySelectorAll('[data-inline-setting]')){
   const key=node.dataset.inlineSetting,values=configs.map(c=>c[key]),value=values[0],mixed=values.some(v=>v!==value);
   if(node.type==='checkbox'){node.checked=values.every(Boolean);node.indeterminate=mixed;}
   else if(node.type==='range'||node.type==='color'||node.tagName==='SELECT')node.value=value??(node.type==='color'?'#ffffff':0);
   const out=node.closest('.inline-control')?.querySelector('output');if(out)out.textContent=node.type==='range'?(mixed&&TABS[target.tab].sides?'Trái '+inlineLayerValue(key,values[0],target.tab)+' · Phải '+inlineLayerValue(key,values.at(-1),target.tab):inlineLayerValue(key,value,target.tab)):(node.type==='color'?(mixed?'Hai bên khác màu':String(value||'').toUpperCase()):(mixed?'Hai bên khác nhau':''));
  }
  const row=editor.closest('.layer-row');if(row){row.classList.toggle('muted',!layerEnabled(target.face.settings,target.tab));const toggle=row.querySelector('[data-layer-toggle]');if(toggle)toggle.checked=layerEnabled(target.face.settings,target.tab);}
 }
}
function makeInlineLayerEditor(target){
 const editor=document.createElement('div');editor.className='inline-layer-editor';editor._inlineTarget=target;editor.dataset.inlineTab=target.tab;editor.dataset.inlineContext=target.kind;
 const tab=target.tab,view=inlineView(target),raw=target.get();if(!raw)return editor;
 if(TABS[tab].sides||tab==='finish'){
  const label=document.createElement('label');label.className='inline-scope';label.textContent=TABS[tab].sides?'Đang chỉnh':'Vùng Finish';const select=document.createElement('select');select.setAttribute('aria-label',label.textContent+' · '+TABS[tab].title);select.dataset.inlineScope=tab;
  const choices=TABS[tab].sides?{both:'Hai bên',left:'Trái ảnh',right:'Phải ảnh'}:UI_FINISH_REGIONS;
  for(const [value,text]of Object.entries(choices)){const opt=document.createElement('option');opt.value=value;opt.textContent=text;select.append(opt);}select.value=TABS[tab].sides?view.side:view.region;
  select.addEventListener('change',()=>{if(TABS[tab].sides)view.side=select.value;else view.region=select.value;if(target.kind==='live')toolViewMemory.set(target.face.id+':'+tab,{side:view.side,region:view.region,scroll:0});const next=makeInlineLayerEditor(target);editor.replaceWith(next);syncInlineLayerEditors(next.parentNode);});label.append(select);editor.append(label);
 }
 const rangeKeys=TABS[tab].controls.filter(c=>c[2]==='range').map(c=>c[0]),preferred=tab==='lashes'?['intensity','upperIntensity','lower','length','lowerLength']:tab==='finish'?['intensity','shine','texture']:(QUICK_CONTROL_KEYS[tab]||['intensity']).filter(k=>rangeKeys.includes(k));
 const primary=new Set(preferred.slice(0,tab==='lashes'?5:3));for(const key of rangeKeys)if(primary.size<Math.min(2,rangeKeys.length))primary.add(key);
 const quick=document.createElement('div');quick.className='inline-quick-sliders';const extra=document.createElement('details');extra.className='inline-more-controls';extra.open=inlineLayerDetails.get(target.id+':'+tab)||false;const summary=document.createElement('summary');summary.textContent='Chỉnh đầy đủ · kiểu, màu và các thanh trượt';extra.append(summary);extra.addEventListener('toggle',()=>inlineLayerDetails.set(target.id+':'+tab,extra.open));
 const definitions=[...TABS[tab].controls];if(tab==='finish'&&view.region==='face')definitions.push(['harmonize','Dung hòa cổ & da còn lại','range',0,100,1]);
 for(const [key,title,type,a,b,step]of definitions){
  const group=document.createElement('label');group.className='inline-control';const head=document.createElement('span');head.className='inline-control-head';const name=document.createElement('span');name.textContent=title;const out=document.createElement('output');head.append(name,out);group.append(head);
  let input;
  if(type==='range'){
   input=document.createElement('input');input.type='range';input.min=a;input.max=b;input.step=step||1;let pointer=false,keyboard=false;
   input.addEventListener('pointerdown',()=>{checkpointInline(target);pointer=true;});for(const event of ['pointerup','pointercancel','blur'])input.addEventListener(event,()=>{pointer=false;keyboard=false;});
   input.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(event.key)&&!keyboard){checkpointInline(target);keyboard=true;}});input.addEventListener('keyup',()=>{keyboard=false;});
   input.addEventListener('input',()=>{if(!pointer&&!keyboard)checkpointInline(target);changeInlineLayer(target,key,Number(input.value));});
  }else if(type==='color'){
   input=document.createElement('input');input.type='color';let started=false;input.addEventListener('pointerdown',()=>{checkpointInline(target);started=true;});input.addEventListener('input',()=>{if(!started)checkpointInline(target);changeInlineLayer(target,key,input.value);});input.addEventListener('change',()=>{started=false;});
  }else if(type==='choices'){
   input=document.createElement('select');for(const [value,label]of Object.entries(a)){const opt=document.createElement('option');opt.value=value;opt.textContent=label;if(target.kind==='live'&&key==='scope'&&['skintone','skinlight'].includes(tab)&&!['face'].includes(value)&&(!state.skinSeg||state.faces.length!==1))opt.disabled=true;input.append(opt);}input.addEventListener('change',()=>{checkpointInline(target);changeInlineLayer(target,key,input.value);});
  }else if(type==='toggle'){
   input=document.createElement('input');input.type='checkbox';input.addEventListener('change',()=>{checkpointInline(target);changeInlineLayer(target,key,input.checked);});
  }else continue;
  if(target.kind==='live'&&tab==='autolight'&&key==='neck'){const availability=autoLightNeckAvailability(target.face);input.disabled=!availability.available;input.title=availability.reason;}if(target.kind==='live'&&key==='harmonize'){const availability=skinHarmonyGeometry(target.face);input.disabled=!availability.available;input.title=availability.reason;}
  input.dataset.inlineSetting=key;input.setAttribute('aria-label',title+' · '+TABS[tab].title);input.value=inlineConfigs(target)[0]?.[key]??0;if(type==='checkbox')input.checked=inlineConfigs(target)[0]?.[key]!==false;out.textContent=type==='range'?inlineLayerValue(key,inlineConfigs(target)[0]?.[key],tab):'';group.append(input);(primary.has(key)?quick:extra).append(group);
 }
 editor.append(quick,extra);return editor;
}
let recipeEditorDraft=null,recipeEditorSavedSignature='',recipeEditorUndo=[],recipeEditorRedo=[],recipePreviewFace=null;
function recipePreviewActive(){return !!recipePreviewFace&&$('recipeEditorPreview').checked&&state.faces.includes(recipePreviewFace)&&selectedFace()===recipePreviewFace;}
function checkpointRecipeDraft(){if(!recipeEditorDraft)return;const copy=deepCopy(recipeEditorDraft),last=recipeEditorUndo.at(-1);if(!last||JSON.stringify(last)!==JSON.stringify(copy)){recipeEditorUndo.push(copy);if(recipeEditorUndo.length>42)recipeEditorUndo.shift();}recipeEditorRedo=[];renderRecipeEditorStatus();}
function openRecipeEditor(id){
 const stored=recipeLibrary.find(r=>r.id===id);if(!stored)return;
 if(!recipeEditorDraft||recipeEditorDraft.id!==id||JSON.stringify(recipeEditorDraft)===recipeEditorSavedSignature){recipeEditorDraft=deepCopy(stored);recipeEditorSavedSignature=JSON.stringify(stored);recipeEditorUndo=[];recipeEditorRedo=[];}
 recipePreviewFace=null;$('recipeEditorPreview').checked=false;$('recipeEditorName').value=recipeEditorDraft.name;
 if($('recipeDialog').open)$('recipeDialog').close();renderRecipeEditorLayers();renderRecipeEditorStatus();$('recipeEditorDialog').showModal();
}
function renderRecipeEditorStatus(){
 if(!$('recipeEditorStatus')||!recipeEditorDraft)return;const dirty=JSON.stringify(recipeEditorDraft)!==recipeEditorSavedSignature,exists=recipeLibrary.some(r=>r.id===recipeEditorDraft.id),has=!!selectedFace()&&!state.busy&&!state.loading&&!workSessionBusy;
 $('recipeEditorStatus').textContent=(dirty?'Đã chỉnh · chưa lưu. ':'Đang mở công thức đã lưu. ')+(recipePreviewActive()?'Ảnh đang cập nhật theo thanh trượt.':'Chỉnh tại đây giữ nguyên ảnh cho đến khi bật Xem trực tiếp hoặc Áp dụng.');
 $('btnRecipeEditorUpdate').disabled=!exists||state.busy||workSessionBusy;$('btnRecipeEditorQuickSave').disabled=$('btnRecipeEditorUpdate').disabled;$('btnRecipeEditorCopy').disabled=state.busy||workSessionBusy;$('btnRecipeEditorApply').disabled=!has;$('recipeEditorPreview').disabled=!has;
 $('btnRecipeEditorUndo').disabled=!recipeEditorUndo.length;$('btnRecipeEditorRedo').disabled=!recipeEditorRedo.length;
 for(const cb of $('recipeEditorLayers').querySelectorAll('[data-recipe-layer-enabled]'))cb.checked=recipeEditorDraft.layers.find(l=>l.type===cb.dataset.recipeLayerEnabled)?.config.enabled!==false;
 const select=$('recipeEditorAddType'),old=select.value;select.replaceChildren();for(const [tab,label]of LAYER_ORDER)if(!HIDDEN_TOOLS.has(tab)&&!recipeEditorDraft.layers.some(l=>l.type===tab)){const opt=document.createElement('option');opt.value=tab;opt.textContent=label;select.append(opt);}if([...select.options].some(o=>o.value===old))select.value=old;$('btnRecipeEditorAdd').disabled=!select.options.length;
}
function renderRecipeEditorLayers(){
 const container=$('recipeEditorLayers'),scroll=$('recipeEditorDialog').scrollTop;container.replaceChildren();if(!recipeEditorDraft)return;
 if(!recipeEditorDraft.layers.length){const p=document.createElement('p');p.textContent='Chưa có bước trong công thức. Thêm một bước để bắt đầu.';container.append(p);}
 for(const layer of recipeEditorDraft.layers){
  const card=document.createElement('section');card.className='recipe-editor-layer';card.dataset.recipeLayer=layer.type;const head=document.createElement('div');head.className='recipe-editor-layer-head';const title=document.createElement('h4');title.textContent=TABS[layer.type].title;
  const toggle=document.createElement('label');toggle.className='recipe-layer-toggle';const cb=document.createElement('input');cb.type='checkbox';cb.dataset.recipeLayerEnabled=layer.type;cb.checked=layer.config.enabled!==false;cb.setAttribute('aria-label','Bật bước '+TABS[layer.type].title+' trong công thức');cb.addEventListener('change',()=>{checkpointRecipeDraft();if(recipePreviewActive())checkpoint();layer.config.enabled=cb.checked;updateRecipePreviewLayer(layer.type);renderRecipeEditorStatus();});toggle.append(cb,document.createTextNode('Bật'));
  const remove=document.createElement('button');remove.type='button';remove.className='layer-delete';remove.textContent='Xóa bước';remove.dataset.recipeRemove=layer.type;remove.addEventListener('click',()=>{checkpointRecipeDraft();if(recipePreviewActive())checkpoint();recipeEditorDraft.layers=recipeEditorDraft.layers.filter(l=>l.type!==layer.type);if(recipePreviewActive()){recipePreviewFace.settings[layer.type]=deepCopy(makeDefaults()[layer.type]);recipePreviewFace.layerList=recipePreviewFace.layerList.filter(t=>t!==layer.type);renderLooks();scheduleRender();}renderRecipeEditorLayers();renderRecipeEditorStatus();});
  head.append(title,toggle,remove);card.append(head,makeInlineLayerEditor({id:'recipe:'+recipeEditorDraft.id,kind:'recipe',tab:layer.type,get:()=>recipeEditorDraft?.layers.find(l=>l.type===layer.type)?.config}));container.append(card);
 }
 $('recipeEditorDialog').scrollTop=scroll;syncInlineLayerEditors(container);
}
function updateRecipePreviewLayer(tab){
 if(!recipePreviewActive())return;const layer=recipeEditorDraft.layers.find(l=>l.type===tab);if(!layer)return;
 const face=recipePreviewFace,was=layerEnabled(face.settings,tab);face.settings[tab]=deepCopy(layer.config);recordLayerActivation(face,tab,was);face.look=null;inlineLayerUpdating++;try{renderLooks();updateActions();scheduleRender();}finally{inlineLayerUpdating--;}
}
function applyRecipeEditorToFace(){
 const face=selectedFace();if(!face||!recipeEditorDraft||state.busy||workSessionBusy)return false;
 try{const valid=RAY_RECIPE_CODEC.validateRecipe(recipeEditorDraft),next=RAY_RECIPE_CODEC.recipeToFaceSettings(valid);checkpoint();stopSurfaceBrush();Object.assign(face,next);face.look=null;attachRecipe(face,valid);hideRecognitionOverlays();renderControls();renderLooks();scheduleRender();setStatus('Đã áp dụng công thức đang chỉnh. Bật Xem trực tiếp để ảnh đổi theo thanh trượt.');return true;}catch(error){$('recipeEditorMessage').textContent=error.message;return false;}
}
function saveRecipeEditor(asNew=false){
 if(!recipeEditorDraft)return null;try{const exists=recipeLibrary.find(r=>r.id===recipeEditorDraft.id);if(!asNew&&!exists)throw new Error('Công thức gốc không còn trong thư viện. Chọn Lưu bản mới.');
  const now=new Date().toISOString(),recipe=RAY_RECIPE_CODEC.validateRecipe({...recipeEditorDraft,id:asNew?recipeId():recipeEditorDraft.id,name:$('recipeEditorName').value,createdAt:asNew?now:recipeEditorDraft.createdAt,updatedAt:now});
  persistRecipes(asNew?[recipe,...recipeLibrary]:recipeLibrary.map(r=>r.id===recipe.id?recipe:r));recipeEditorDraft=deepCopy(recipe);recipeEditorSavedSignature=JSON.stringify(recipe);recipeEditorUndo=[];recipeEditorRedo=[];
  if(recipePreviewActive())attachRecipe(recipePreviewFace,recipe);renderRecipeLibrary();renderRecipeStatus();renderRecipeEditorLayers();renderRecipeEditorStatus();$('recipeEditorMessage').textContent=(asNew?'Đã lưu bản mới “':'Đã cập nhật “')+recipe.name+'”.';return recipe;
 }catch(error){$('recipeEditorMessage').textContent='Chưa lưu được: '+error.message;return null;}
}
function undoRecipeEditor(redo=false){
 const source=redo?recipeEditorRedo:recipeEditorUndo,target=redo?recipeEditorUndo:recipeEditorRedo;if(!source.length||!recipeEditorDraft)return;target.push(deepCopy(recipeEditorDraft));recipeEditorDraft=source.pop();$('recipeEditorName').value=recipeEditorDraft.name;
 if(recipePreviewActive())applyRecipeEditorToFace();renderRecipeEditorLayers();renderRecipeEditorStatus();
}
function saveRecipeFromSteps(update=false){
 if(!selectedFace())return;const name=$('stepsRecipeName').value.trim()||'Công thức của tôi';setDraftLayoutName(name);$('recipeName').value=name;const recipe=saveCurrentRecipe(update);$('stepsRecipeStatus').textContent=recipe?(update?'Đã cập nhật công thức “':'Đã lưu công thức “')+recipe.name+'”. Bạn có thể mở lại và sửa bằng thanh trượt.':$('recipeMessage').textContent;
}

function stepParameterSummary(face,tab){
 const cfg=face.settings[tab],s=TABS[tab].sides?(cfg[state.side==='right'?'right':'left']||cfg.left):cfg,parts=[];
 if(TABS[tab].sides)parts.push(state.side==='both'?'Hai bên':state.side==='left'?'Trái ảnh':'Phải ảnh');
 for(const [key,label,type,choices]of TABS[tab].controls){if(type==='choices'&&s[key]!=null){parts.push(choices[s[key]]||s[key]);if(parts.length>=3)break;}}
 if(s.intensity!=null)parts.push('Mức '+s.intensity+'%');
 if(tab==='lashes')parts.push('Mi trên '+s.upperIntensity+'% · Mi dưới '+s.lower+'%');
 if(tab==='finish'&&cfg.harmonize>0)parts.push('Dung hòa '+cfg.harmonize+'%');
 if(s.color)parts.push(s.color.toUpperCase());if(!parts.length)for(const [key,label,type]of TABS[tab].controls){if(type==='range'){parts.push(label+': '+(s[key]??0)+'%');if(parts.length===2)break;}}return parts.join(' · ');
}
function renderWorkflowSave(){
 const ready=!!state.img&&!state.loading,locked=state.busy||workSessionBusy||stepSavePending;
 for(const id of ['btnDownloadNow','btnSaveWithName','btnKeepInRay','btnDownloadProject'])if($(id))$(id).disabled=!ready||locked;
 if($('btnContinueRay'))$('btnContinueRay').disabled=!workSessionAvailable||locked||state.loading;
 if($('rayProjectFile'))$('rayProjectFile').disabled=locked||state.loading;
 if($('raySaveStatus'))$('raySaveStatus').textContent=$('sessionSummary')?.textContent||'Lưu phiên để giữ các bước còn chỉnh được trên thiết bị này.';
}
function resetBorderOnly(){const f=selectedFace();if(!f)return;checkpoint();stopSurfaceBrush();f.geometry=newGeometry();f.skinEdits=[];f.regionEdits={};hideRecognitionOverlays();renderControls();renderLooks();scheduleRender();setStatus('Đã đặt lại riêng viền mặt; giữ nguyên toàn bộ thông số makeup. Có thể Hoàn tác.');}
// Portable .ray files contain validated JSON metadata and original binary parts.
// They do not depend on a previous browser session or store flattened makeup.
const RAY_PROJECT_MAGIC='RAYWORK1';
function currentWorkRecord(){return validateWorkSession({kind:'ray-makeup-work',version:1,source:state.file,fileName:state.file.name||'ray-photo.png',width:state.width,height:state.height,savedAt:new Date().toISOString(),faces:deepCopy(state.faces),selectedId:state.selectedId,nextFaceId:state.nextFaceId,tab:state.tab,side:state.side,aiEnabled:state.aiEnabled,finishRegion:state.finishRegion,view:{zoom:state.zoom,scrollLeft:stage.scrollLeft,scrollTop:stage.scrollTop,panel:['scan','layout','makeup'].includes($('panelScroll').dataset.active)?$('panelScroll').dataset.active:'makeup'},segmentation:null,skinSegMessage:state.skinSegMessage,undo:deepCopy(state.undo),redo:deepCopy(state.redo)});}
async function buildRayProject(){
 const image=state.img,record=currentWorkRecord(),masks=state.skinSeg?await encodeWorkSegmentation(state.skinSeg):null;if(image!==state.img)throw new Error('Ảnh đã đổi; vui lòng tải lại dự án.');
 const {source,segmentation,...work}=record,parts=[{name:'source',type:source.type||'image/png',size:source.size}],blobs=[source];
 if(masks)for(const key of ['face','body','all','protection']){parts.push({name:key,type:'image/png',size:masks[key].size});blobs.push(masks[key]);}
 const meta={kind:'ray-edit-project',version:1,work,mask:masks?{width:masks.width,height:masks.height}:null,parts},json=new TextEncoder().encode(JSON.stringify(meta));if(json.byteLength>32*1024*1024)throw new Error('Lịch sử dự án quá lớn để đóng gói. Lưu phiên trên thiết bị để giữ tiếp.');
 const prefix=new Uint8Array(12);prefix.set(new TextEncoder().encode(RAY_PROJECT_MAGIC));new DataView(prefix.buffer).setUint32(8,json.byteLength,true);return new Blob([prefix,json,...blobs],{type:'application/x-ray-project'});
}
async function parseRayProject(file){
 if(!(file instanceof Blob)||file.size<13||file.size>480*1024*1024)throw new Error('Tệp .ray không hợp lệ hoặc quá lớn.');
 const prefix=await file.slice(0,12).arrayBuffer();if(new TextDecoder().decode(prefix.slice(0,8))!==RAY_PROJECT_MAGIC)throw new Error('Đây không phải tệp dự án RAY.');
 const size=new DataView(prefix).getUint32(8,true);if(size<2||size>32*1024*1024||12+size>=file.size)throw new Error('Phần thông tin dự án thiếu hoặc bị hỏng.');
 let meta;try{meta=JSON.parse(await file.slice(12,12+size).text());}catch{throw new Error('Không đọc được thông tin dự án.');}
 workSessionKnownKeys(meta,['kind','version','work','mask','parts'],'tệp RAY');if(meta.kind!=='ray-edit-project'||meta.version!==1||!workSessionRecord(meta.work))throw new Error('Phiên bản tệp RAY chưa được hỗ trợ.');
 const names=meta.mask===null?['source']:['source','face','body','all','protection'];if(!Array.isArray(meta.parts)||meta.parts.length!==names.length)throw new Error('Dự án thiếu ảnh hoặc mặt nạ da.');
 if(meta.mask!==null)workSessionKnownKeys(meta.mask,['width','height'],'kích thước mask dự án');
 let offset=12+size;const blobs={};for(let i=0;i<names.length;i++){
  const part=meta.parts[i];workSessionKnownKeys(part,['name','type','size'],'phần dữ liệu dự án');const limit=i===0?300*1024*1024:32*1024*1024;
  if(part.name!==names[i]||!Number.isInteger(part.size)||part.size<1||part.size>limit||typeof part.type!=='string'||!/^image\/[a-z0-9.+-]{1,60}$/i.test(part.type)||(i>0&&part.type!=='image/png')||offset+part.size>file.size)throw new Error('Dữ liệu ảnh trong dự án không hợp lệ.');
  blobs[part.name]=file.slice(offset,offset+part.size,part.type);offset+=part.size;
 }
 if(offset!==file.size)throw new Error('Kích thước tệp dự án không khớp.');
 return validateWorkSession({...meta.work,source:blobs.source,segmentation:meta.mask===null?null:{width:meta.mask.width,height:meta.mask.height,...Object.fromEntries(['face','body','all','protection'].map(key=>[key,blobs[key]]))}});
}
async function downloadRayProject(){
 if(!state.img||state.busy||state.loading||workSessionBusy)return false;workSessionBusy=true;updateActions();$('projectFileStatus').textContent='Đang tạo tệp dự án RAY…';
 const sourceImage=state.img,generation=imageLoadGeneration,current=()=>sourceImage===state.img&&generation===imageLoadGeneration;
 try{const blob=await buildRayProject();if(!current())return false;const name=(state.file.name||'ray-photo').replace(/\.[^.]+$/,'').replace(/[^\w\-\p{L}\p{N} ]/gu,'_');downloadBlob(blob,name+'_RAY.ray');$('projectFileStatus').textContent='Đã tạo tệp .ray. Chọn Mở tệp dự án .ray trong RAY để chỉnh tiếp.';setStatus('Đã tải dự án RAY gồm ảnh gốc, các lớp và lịch sử chỉnh.');return true;}catch(error){if(current())$('projectFileStatus').textContent='Không tạo được dự án: '+error.message;return false;}finally{if(current()){workSessionBusy=false;updateActions();}}
}
async function openRayProject(file){
 if(!file||state.busy||state.loading||workSessionBusy)return false;workSessionBusy=true;state.busy=true;updateActions();const generation=imageLoadGeneration;$('projectFileStatus').textContent='Đang kiểm tra và mở dự án RAY…';
 try{
  const record=await parseRayProject(file),[[width,height],segmentation]=await Promise.all([workSessionProbeImage(record.source),decodeWorkSegmentation(record.segmentation)]);
  if(width!==record.width||height!==record.height)throw new Error('Ảnh gốc không khớp kích thước dự án.');if(generation!==imageLoadGeneration)throw new Error('Ảnh đang chỉnh đã đổi.');
  const source=new File([record.source],record.fileName,{type:record.source.type,lastModified:Date.parse(record.savedAt)});if(!await loadImage(source))throw new Error('Không mở được ảnh gốc của dự án.');
  Object.assign(state,{faces:record.faces,nextFaceId:record.nextFaceId,selectedId:record.selectedId,tab:record.tab,side:record.side,finishRegion:record.finishRegion,undo:record.undo,redo:record.redo,zoom:record.view.zoom,compare:false,skinSeg:segmentation,skinSegMessage:record.skinSegMessage,aiEnabled:record.aiEnabled});
  $('aiDetectionEnabled').checked=state.aiEnabled;hideRecognitionOverlays();if(state.zoom>1.25)ensurePreviewDetail();updateFit();renderFaces();renderControls();renderLooks();showPanel(record.view.panel||'makeup',{reset:true});scheduleRender();
  requestAnimationFrame(()=>{stage.scrollLeft=record.view.scrollLeft;stage.scrollTop=record.view.scrollTop;});$('projectFileStatus').textContent='Đã mở dự án. Các lớp, thông số và lịch sử chỉnh sửa được giữ.';setStatus('Đã mở dự án RAY. Bấm một bước để chỉnh tiếp, xóa riêng hoặc Hoàn tác.');return true;
 }catch(error){$('projectFileStatus').textContent='Không mở được dự án: '+error.message;setStatus('Không mở được dự án: '+error.message,true);return false;}finally{workSessionBusy=false;state.busy=false;updateActions();}
}

// V5.77 the four tool groups as one always-visible segmented row above the tool strip
function syncToolGroups(active){const nav=$('toolGroups');if(!nav)return;if(!nav.childElementCount){/* V5.80 the panel's collapse / full-height buttons sit at the end of this row (the separate "Thu gọn" row is hidden on phones) */for(const g of $('categoryTabs').querySelectorAll('.tool-group')){const label=g.getAttribute('aria-label');if(!g.querySelector('[data-tab]:not([hidden])'))continue;const gb=document.createElement('button');gb.type='button';gb.dataset.groupLabel=label;gb.textContent=TOOL_GROUP_SHORT[label]||label;gb.addEventListener('click',()=>{const first=g.querySelector('[data-tab]:not([hidden])'),t=TOOL_GROUP_LAST.get(label);selectTool(t&&g.querySelector(`[data-tab="${t}"]:not([hidden])`)?t:first.dataset.tab);});nav.append(gb);}
  for(const [cls,txt,lbl,target] of [['tg-size','⤢','Mở rộng / vừa khung bảng chỉnh','btnSheetSize'],['tg-fold','⌄','Thu gọn bảng chỉnh','btnSheetToggle']]){const b=document.createElement('button');b.type='button';b.className='tg-icon '+cls;b.textContent=txt;b.setAttribute('aria-label',lbl);b.title=lbl;b.addEventListener('click',()=>$(target).click());nav.append(b);}}
 for(const b of nav.querySelectorAll('button[data-group-label]')){const on=b.dataset.groupLabel===active;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}}
function syncToolDock(){
 const source=$('categoryTabs').querySelector(`[data-tab="${state.tab}"]`),group=source?.closest('.tool-group'),isFinish=FINISH_TOOLS.includes(state.tab);
 $('currentToolName').textContent=isFinish?'Finish Skin · '+FINISH_TOOL_NAMES[state.tab]:(source?.textContent||TABS[state.tab].title);
 $('btnToolPicker').title=TABS[state.tab].summary+' · Chọn công cụ khác';$('btnToolPicker').setAttribute('aria-label','Đổi công cụ · '+$('currentToolName').textContent);
 $('finishActionBar').hidden=state.tab!=='finish';$('btnFinishMagic').disabled=!selectedFace();{const ff=selectedFace();$('btnFinishOff').hidden=!(ff&&ff.settings?.finish&&(layerEnabled(ff.settings,'finish')||ff.settings.finish.enabled===false));}$('autoLightSection').hidden=state.tab!=='autolight';
 const row=$('quickTools'),groupKey=isFinish?'finish:hub':group?.getAttribute('aria-label')||'';row.classList.toggle('finish-variants',isFinish);row.setAttribute('aria-label',isFinish?'Finish Skin · Chất da, ánh sáng và màu':'Chọn nhanh công cụ');
 if(row.dataset.group!==groupKey){row.dataset.group=groupKey;row.replaceChildren();const tabs=isFinish?FINISH_TOOLS:[...(group?.querySelectorAll('[data-tab]:not([hidden])')||[])].map(b=>b.dataset.tab);
  for(const tab of tabs){const b=document.createElement('button');b.type='button';b.dataset.tool=tab;b.textContent=isFinish?FINISH_TOOL_NAMES[tab]:($('categoryTabs').querySelector(`[data-tab="${tab}"]`)?.textContent||TABS[tab].title);b.addEventListener('click',()=>selectTool(tab));row.append(b);}
 }
 for(const b of row.querySelectorAll('[data-tool]')){const on=b.dataset.tool===state.tab;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
 {const gl=group?.getAttribute('aria-label')||'';if(gl)TOOL_GROUP_LAST.set(gl,state.tab);syncToolGroups(gl);}
 for(const b of $('categoryTabs').querySelectorAll('[data-tab]')){const on=b.dataset.tab===state.tab;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
}

function setToolDetail(on,redraw=true){document.body.classList.remove('tool-detailed');$('panelScroll').scrollTop=0;if(redraw)renderControls();}
const detailKeyByTool={};
const LASH_FIELD_PAIRS=[['length','lowerLength'],['curl','lowerCurl'],['density','lowerDensity'],['thickness','lowerThickness'],['upperIntensity','lower']];
function renderLashScope(area){
 const row=document.createElement('div');row.className='lash-scope';row.setAttribute('role','group');row.setAttribute('aria-label','Chọn mi trên hoặc mi dưới');
 for(const [part,label]of [['upper','Mi trên'],['lower','Mi dưới']]){const button=document.createElement('button');button.type='button';button.dataset.lashPart=part;button.textContent=label;button.className=state.lashPart===part?'selected':'';button.setAttribute('aria-pressed',String(state.lashPart===part));button.addEventListener('click',()=>{const old=state.lashPart==='lower'?1:0,next=part==='lower'?1:0;for(const pair of LASH_FIELD_PAIRS)if(detailKeyByTool.lashes===pair[old])detailKeyByTool.lashes=pair[next];state.lashPart=part;renderControls();$('panelScroll').scrollTop=0;});row.append(button);}
 const select=document.createElement('select');select.id='lashQuickMode';select.setAttribute('aria-label','Thông số mi đang chỉnh');for(const [value,label]of [['shape','Dài và cong'],['density','Mật độ và độ dày'],['amount','Mức áp dụng'],['style','Kiểu và màu chung']]){const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option);}select.value=state.lashQuick||'shape';select.addEventListener('change',()=>{state.lashQuick=select.value;renderControls();$('panelScroll').scrollTop=0;});row.append(select);area.append(row);
}
function configureLashQuickEditor(quick){
 quick.classList.add('lash-quick');const lower=state.lashPart==='lower',mode=state.lashQuick||'shape';
 const visible=mode==='shape'?(lower?['lowerLength','lowerCurl']:['length','curl','eyePop']):mode==='density'?(lower?['lowerDensity','lowerThickness','lowerRim','lowerRimColor']:['density','thickness','rimWidth','upperRimColor']):mode==='amount'?[lower?'lower':'upperIntensity','intensity','eyePop',lower?'lowerRim':'rimWidth']:['style','color'];
 for(const group of quick.children)if(group.classList.contains('control-group'))group.classList.toggle('lash-active',visible.includes(group.dataset.key));
}

// BEGIN V4.15 FINISH SKIN PANEL
// Groups the flat Finish Skin controls into labelled cards: where (region chips), what
// (material + variant), how clean, how glossy. Existing controls, ids and handlers are reused.
function layoutFinishPanel(area,groups,extras){
 const face=selectedFace();if(!face)return false;
 const cfg=face.settings.finish,region=UI_FINISH_REGIONS[state.finishRegion]?state.finishRegion:'face';
 const target=region==='face'?cfg:(cfg.regions[region]||cfg);
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 const used=new Set(),take=key=>{const g=groups.find(x=>x.dataset.key===key);if(g)used.add(g);return g||null;};
 const card=(cls,title,hint)=>{const c=el('section','fin-card '+cls);c.id=cls;if(title){const h=el('header');h.append(el('h3',null,title));if(hint)h.append(el('p',null,hint));c.append(h);}return c;};
 const grid=(keys,notes={})=>{const g=el('div','fin-grid');for(const key of keys){const group=take(key);if(!group)continue;if(notes[key]){group.title=notes[key];group.querySelector('input')?.setAttribute('aria-description',notes[key]);}g.append(group);}return g;};
 const wide=(key,label)=>{const g=take(key);if(!g)return null;g.classList.add('fin-wide');const t=g.querySelector('.control-head span');if(label&&t)t.textContent=label;return g;};
 const hasOwn=id=>id==='face'?(cfg.enabled!==false&&(Number(cfg.intensity)||0)>0):(cfg.regions[id]?.enabled!==false&&(Number(cfg.regions[id]?.intensity)||0)>0);
 const variantLabels=TABS.finish.controls.find(control=>control[0]==='variant')[3];
 // 1. Where am I editing, and how strong is it
 const status=card('fin-status'),summary=el('div','fin-summary'),name=el('b',null,UI_FINISH_REGIONS[region]),detail=el('span'),out=el('output');summary.append(name,detail,out);
 const meter=el('div','fin-meter'),bar=el('i');meter.setAttribute('aria-hidden','true');meter.append(bar);
 const hint=el('p','fin-hint');
 const refresh=()=>{const v=Math.round(Number(target.intensity)||0);detail.textContent=(UI_SKIN_FINISHES[target.style]||'')+(target.variant&&target.variant!=='none'?' · '+(variantLabels[target.variant]||''):'');out.textContent=v+'%';bar.style.width=Math.min(100,v)+'%';hint.textContent=v>0?'Kéo các thanh bên dưới để pha chất da cho đúng vùng đang chọn.':'Chưa có Finish ở vùng này. Bấm “✦ Phủ Finish Skin” hoặc kéo Độ áp dụng lên.';};
 refresh();status.addEventListener('finishchange',refresh);
 const chips=el('div','fin-chips');chips.setAttribute('role','radiogroup');chips.setAttribute('aria-label','Vùng Finish Skin');
 for(const [id,label] of Object.entries(UI_FINISH_REGIONS)){const b=el('button','fin-chip'+(hasOwn(id)?' has':''),label);b.type='button';b.dataset.region=id;b.setAttribute('role','radio');b.setAttribute('aria-checked',String(id===region));b.title=hasOwn(id)?'Vùng này đang có Finish':'Chưa có Finish riêng';b.addEventListener('click',()=>setFinishRegion(id));chips.append(b);}
 status.append(summary,meter);
 const intensity=wide('intensity');if(intensity){status.append(intensity);intensity.querySelector('input[type=range]')?.addEventListener('input',refresh);}
 status.append(chips,hint);
 const applyAll=extras.find(n=>n.id==='btnApplyLayerAll');if(applyAll)status.append(applyAll);
 // 2. Material
 const look=card('fin-look','Chất da & ánh da','Chọn chất da và ánh da cho vùng đang chỉnh.');
 for(const g of [wide('style'),wide('variant','Ánh da')])if(g)look.append(g);
 const variantNote=el('p','fin-variant-note');variantNote.textContent=({none:'Nguyên chất · giữ sắc da và ánh sáng đang chọn.',clear:'Trong trẻo · da sáng trong, bớt xỉn vàng, có ánh từ bên trong; giữ khối mặt.',pearl:'Ngọc trai · ánh trắng hồng lạnh, trong và óng nhẹ.',sun:'Bắt nắng · ánh vàng champagne ấm trên vùng bắt sáng.',softmatte:'Lì nhẹ · dịu bóng, giữ sắc da và đường nét.'})[target.variant||'none'];look.append(variantNote);
 // 3. Evenness
 const clean=card('fin-clean','Làm đều da','Che đốm, làm đều nền và giữ dấu da thật.');
 clean.append(grid(['evenTone','sculpt','repair','polish','smooth','coverage','texture'],{evenTone:'Làm đều các mảng đỏ, thâm, loang màu; giữ nguyên vân da và khối mặt',sculpt:'Giữ và nhấn nhẹ khối mặt theo ánh sáng của ảnh (gò má, hõm má, sống mũi, viền hàm); 0 = không đổi',repair:'Làm dịu đốm mụn, thâm, sắc da không đều',texture:'Cao = giữ vân và lỗ chân lông thật'}));
 const toggles=el('div','fin-toggles');
 for(const key of ['preserveMoles','preserveFreckles']){const g=take(key);if(!g)continue;const title=g.querySelector('.control-head span')?.textContent,label=g.querySelector('.toggle span');if(label&&title)label.textContent=title;g.querySelector('.control-head')?.setAttribute('hidden','');toggles.append(g);}
 if(toggles.childElementCount)clean.append(toggles);
 // 4. Gloss and colour
 const gloss=card('fin-gloss','Ánh bóng & màu','Độ bóng, độ tán của ánh sáng, sắc độ và màu ánh sáng.');
 gloss.append(grid(['shine','coat','roughness','micro','brightness','warmth'],{roughness:'Thấp = bóng gắt như kính; cao = bóng tán mềm',micro:'Điểm sáng nhỏ li ti trên da'}));
 for(const g of [wide('color'),wide('colorAmount')])if(g)gloss.append(g);
 // 5. Per-region blend (existing editor, region select kept hidden for scripts)
 const blend=card('fin-blend','Phối theo vùng','Mỗi vùng có thể có chất da riêng; chọn vùng ở trên rồi chỉnh.');
 const editor=extras.find(n=>n.classList?.contains('finish-editor'));
 if(editor){for(const n of editor.querySelectorAll(':scope>label,:scope>select'))n.hidden=true;editor.className='fin-blend-body';blend.append(editor);}
 // 6. Mask tools, notes, and anything not placed above
 const rest=extras.filter(n=>n!==applyAll&&n!==editor);
 const mask=card('fin-mask','Vùng da áp dụng');for(const n of rest)mask.append(n);
 const other=groups.filter(g=>!used.has(g));
 area.append(status,look,clean,gloss,blend);
 if(other.length){const more=card('fin-more','Khác');for(const g of other)more.append(g);area.append(more);}
 if(rest.length)area.append(mask);
 return true;
}
// END V4.15 FINISH SKIN PANEL
const DEFAULT_DETAIL_KEYS={lashes:'length',blush:'size',brow:'thickness',lip:'gloss',shadow:'spread',liner:'width',finish:'roughness',skinlight:'tools',skintexture:'tools'};
function configureDetailEditor(area){
 // Every field lives directly in the editor; no parameter picker or hidden mode.
 const quick=area.previousElementSibling,groups=[...quick.children,...area.children].filter(child=>child.classList.contains('control-group'));
 const extras=[...area.children].filter(child=>!groups.includes(child));area.replaceChildren();area.classList.add('all-controls');
 if(state.tab==='finish'&&layoutFinishPanel(area,groups,extras)){area.prepend(makeFinishSectionLinks());quick.remove();return;}
 if(state.tab==='lashes'){
  for(const key of ['style','color','intensity','mascara']){const group=groups.find(g=>g.dataset.key===key);if(group)area.append(group);}
  const parts=document.createElement('div');parts.className='lash-parts-grid';
  for(const [name,keys]of [['Mi trên',['upperIntensity','length','curl','density','thickness']],['Mi dưới',['lowerStyle','lower','lowerLength','lowerCurl','lowerDensity','lowerThickness']]]){
   const section=document.createElement('section');section.className='lash-part-controls';section.setAttribute('aria-label',name);
   const title=document.createElement('h3');title.textContent=name;section.append(title);
   for(const key of keys){const group=groups.find(g=>g.dataset.key===key);if(group)section.append(group);}parts.append(section);
  }area.append(parts);
  for(const group of groups)if(!group.parentNode)area.append(group);
 }else for(const group of groups)area.append(group);
 if(extras.length){const box=document.createElement('div');box.className='detail-extras';for(const child of extras)box.append(child);area.append(box);}
 if(['beautymarks','eyesize','concealer'].includes(state.tab)){const brush=area.querySelector('.surface-editor');if(brush){brush.style.gridColumn='1/-1';area.prepend(brush);}}
 // V5.77 the main sliders first; the fine-tuning ones behind one button (remembered per tool) – a tool no longer scrolls on for a whole screen
 if(state.tab!=='lashes'){const primary=QUICK_CONTROL_KEYS[state.tab]||['intensity'],fine=[...area.children].filter(g=>g.classList.contains('control-group')&&!primary.includes(g.dataset.key));
  if(fine.length>=3){const open=TOOL_DETAIL_OPEN.has(state.tab),tg=document.createElement('button');tg.type='button';tg.className='outline block detail-toggle';tg.style.gridColumn='1/-1';tg.setAttribute('aria-expanded',String(open));tg.textContent=(open?'▴ Thu gọn tinh chỉnh':'▾ Tinh chỉnh thêm')+' ('+fine.length+' mục)';
   tg.addEventListener('click',()=>{if(TOOL_DETAIL_OPEN.has(state.tab))TOOL_DETAIL_OPEN.delete(state.tab);else TOOL_DETAIL_OPEN.add(state.tab);renderControls();});
   area.insertBefore(tg,fine[0]);for(const g of fine){area.insertBefore(g,null);if(!open)g.style.display='none';}const ex=area.querySelector(':scope>.detail-extras');if(ex)area.append(ex);}}
 quick.remove();
}

function selectTool(tab,opts={}){
 if(!TABS[tab]||HIDDEN_TOOLS.has(tab))return;lastMakeupTool=tab;const previous=state.tab;rememberToolView();if(previous!==tab)stopSurfaceBrush();state.tab=tab;const remembered=toolViewMemory.get((state.selectedId||'none')+':'+tab);if(remembered){state.side=remembered.side;state.finishRegion=remembered.region;}else if(previous!==tab){state.side='both';if(tab==='finish')state.finishRegion='face';}
 if(!isMaskTab())state.showSkinMask=false;
 if(state.manual){if(isMaskTab()){state.skinBrush=true;applyToolGuides();}else{state.showGuides=true;$('showGuides').checked=true;$('btnClearGuides').textContent='Ẩn đường viền';}}
 for(const id of ['toolPickerDialog','layerManagerDialog'])if($(id).open)$(id).close();
 setToolDetail(!!opts.detailed,false);showPanel('makeup',{reset:true});renderControls();if(remembered)$('panelScroll').scrollTop=remembered.scroll;
 // Only the horizontal tool strip scrolls; image scale and position are stable.
 const row=$('quickTools'),active=row.querySelector(`[data-tool="${tab}"]`);
 if(active){const x=active.offsetLeft-row.offsetLeft;row.scrollLeft=Math.max(0,x-(row.clientWidth-active.offsetWidth)/2);}
}

function renderControls(){const savedScroll=$('panelScroll').scrollTop;if(state.tab!=='beautymarks')state.beautyMarkBrush=false;const conf=TABS[state.tab],f=selectedFace(),area=$('controls');if(state.surfaceBrush&&(!f||!SURFACE_TABS.includes(state.tab)||(state.tab!=='concealer'&&(!layerEnabled(f.settings,state.tab)||(state.tab==='skinlight'?f.settings.skinlight.region!=='painted':f.settings.skintexture.scope!=='painted')))))stopSurfaceBrush();renderFaceGeometry(f);$('toolTitle').textContent=conf.title;$('toolSummary').textContent=conf.summary;const side=$('sideSelect');side.hidden=!conf.sides;for(const button of side.querySelectorAll('button'))button.classList.toggle('selected',state.side===button.dataset.side);
 $('manualHint').hidden=!(state.manual&&editableIds().length);
 area.replaceChildren();area.classList.toggle('finish-ui',state.tab==='finish');$('layerSwitchSlot').replaceChildren();syncToolDock();if(!f){const div=document.createElement('div');div.className='hint-empty';div.textContent='Hãy nhận diện và chọn khuôn mặt để sử dụng công cụ.';area.append(div);updateActions();return;}
 const s=uiSetting(),configs=editingConfigs(f);
 const quick=document.createElement('div');quick.className='quick-controls';const detailed=document.createElement('div');detailed.className='detail-controls';
 const primary=QUICK_CONTROL_KEYS[state.tab]||['intensity'];
 const target=document.createElement('p');target.id='editTargetNote';target.className='edit-target';target.textContent=`Đang chỉnh riêng Người ${state.faces.indexOf(f)+1} / ${state.faces.length}`+(state.tab==='finish'?` · ${UI_FINISH_REGIONS[state.finishRegion]}`:'')+'.';area.append(target);
 // Mi trên và mi dưới luôn hiện cùng lúc trong bản Focus.
 if(state.tab==='finish'){const row=document.createElement('label');row.className='finish-region-quick';row.textContent='Vùng đang pha';const sel=document.createElement('select');sel.id='quickFinishRegion';sel.setAttribute('aria-label','Vùng Finish Skin');for(const [id,label]of Object.entries(UI_FINISH_REGIONS)){const opt=document.createElement('option');opt.value=id;opt.textContent=label;sel.append(opt)}sel.value=state.finishRegion;sel.addEventListener('change',()=>setFinishRegion(sel.value));row.append(sel);area.append(row);}
 const layerRow=document.createElement('label');layerRow.className='layer-switch';const enabled=document.createElement('input');enabled.type='checkbox';enabled.id='layerEnabled';enabled.checked=configs.every(cfg=>editingConfigActive(f,cfg));enabled.indeterminate=configs.some(cfg=>editingConfigActive(f,cfg))&&!enabled.checked;enabled.addEventListener('change',()=>toggleCurrentLayer(enabled.checked));const label=document.createElement('span');label.textContent='Bật';layerRow.title='Bật / tắt '+conf.title;enabled.setAttribute('aria-label','Bật / tắt '+conf.title);layerRow.append(enabled,label);$('layerSwitchSlot').append(layerRow);
 if(state.faces.length>1){const all=document.createElement('button');all.type='button';all.id='btnApplyLayerAll';all.className='outline block';all.textContent=`Áp dụng ${state.tab==='finish'&&state.finishRegion!=='face'?UI_FINISH_REGIONS[state.finishRegion].toLowerCase():'lớp này'} cho cả ${state.faces.length} người`;all.disabled=!layerEnabled(f.settings,state.tab);all.addEventListener('click',applyCurrentLayerToAll);detailed.append(all);}
 for(const [key,title,type,a,b,step] of [...conf.controls].sort((a,b)=>{const ai=primary.indexOf(a[0]),bi=primary.indexOf(b[0]);return (ai<0?100:ai)-(bi<0?100:bi)})){if(CONTROL_WHEN[state.tab]?.[key]&&!CONTROL_WHEN[state.tab][key](s))continue;const group=document.createElement('div');group.className='control-group';group.dataset.kind=type;group.dataset.key=key;const head=document.createElement('div');head.className='control-head';const name=document.createElement('span');name.textContent=title;const out=document.createElement('output');out.textContent=type==='range'?formatValue(key,s[key]):'';head.append(name,out);group.append(head);
 if(type==='range'){const input=document.createElement('input');input.type='range';input.min=a;input.max=b;input.step=step||1;input.value=s[key]??0;input.dataset.setting=key;input.id='control-'+state.tab+'-'+key;input.setAttribute('aria-label',title);let pointerHistory=false;
 input.addEventListener('pointerdown',()=>{checkpoint();pointerHistory=true;});for(const event of ['pointerup','pointercancel','blur'])input.addEventListener(event,()=>{pointerHistory=false;});
 input.addEventListener('input',()=>{if(!pointerHistory)checkpoint();mutateValue(key,Number(input.value));out.textContent=formatValue(key,input.value);});
 input.addEventListener('change',()=>{if(!['intensity','smooth','brighten','glow','saturation','brightness','warmth'].includes(key))renderControls();});group.append(input);
 }else if(type==='choices'){const row=document.createElement('div');row.className='option-pills'+(['layout','shape','style','finish'].includes(key)?' layout-choices':'');for(const [value,label] of Object.entries(a)){const btn=document.createElement('button');btn.type='button';btn.className='option-pill'+(s[key]===value?' selected':'');btn.dataset.layout=value;btn.dataset.setting=key;if(state.tab==='lashes'&&key==='style'&&LASH_STUDIO_BY_ID[value])btn.title=LASH_STUDIO_BY_ID[value].note;if(state.tab==='finish'&&key==='style'){btn.append(skinMaterialThumbnail(value));const caption=document.createElement('span');caption.textContent=label;btn.append(caption);}else if(V4_LAYOUTS[state.tab]&&['layout','shape','style'].includes(key)){btn.append(layoutThumbnail(state.tab,value));const caption=document.createElement('span');caption.textContent=label;btn.append(caption);}else btn.textContent=label;btn.setAttribute('aria-pressed',String(s[key]===value));if(state.tab==='skintone'&&key==='scope'&&((value!=='face'&&!state.skinSeg)||(value!=='face'&&state.faces.length>1))){btn.disabled=true;btn.title=!state.skinSeg?'Cần tải được mặt nạ da AI trước':'Ảnh nhiều người: chỉ cho phép tô từng khuôn mặt; cổ/tay chưa có ID riêng';}if(state.tab==='skinlight'&&key==='scope'&&value==='visibleSkin'&&(!state.skinSeg||state.faces.length!==1)){btn.disabled=true;btn.title='Vùng da ngoài mặt cần AI và ảnh một người';}btn.addEventListener('click',()=>{if(state.tab==='lashes'&&key==='style'){applyLashStyle(value);return;}if(state.tab==='lens'&&key==='style'){applyLensStyle(value);return;}if(state.tab==='finish'&&key==='style'){applyFinishMagic(value,s.variant);return;}if(state.tab==='finish'&&key==='variant'){applyFinishMagic(undefined,value,true);return;}checkpoint();mutateValue(key,value);if(((state.tab==='skinlight'&&key==='region')||(state.tab==='skintexture'&&key==='scope'))&&value==='painted'){detailKeyByTool[state.tab]='tools';setToolDetail(true,false);}renderControls();});row.append(btn);}group.append(row);
 }else if(type==='color'){const line=document.createElement('div');line.className='color-line';const chooser=document.createElement('input');chooser.type='color';chooser.value=s[key];chooser.setAttribute('aria-label',title+' tùy chọn');const hex=document.createElement('span');hex.className='color-hex';hex.textContent=s[key].toUpperCase();let started=false;chooser.addEventListener('pointerdown',()=>{checkpoint();started=true;});chooser.addEventListener('input',()=>{if(!started)checkpoint();mutateValue(key,chooser.value);hex.textContent=chooser.value.toUpperCase();});chooser.addEventListener('change',()=>{started=false;renderControls();});line.append(chooser,hex);group.append(line);
 const swatches=COLOR_SWATCHES[state.tab]||[];if(swatches.length){const row=document.createElement('div');row.className='swatches';if(state.tab==='lip'&&key==='color'){group.classList.add('lip-shades');const other=document.createElement('span');other.className='other-color-label';other.textContent='Màu khác:';line.prepend(other);}for(const col of swatches){const btn=document.createElement('button');btn.type='button';btn.className='swatch'+(state.tab==='skintone'?' skin-swatch':'')+(s[key].toLowerCase()===col.toLowerCase()?' selected':'');const cname=NAMED_SWATCH_TABS.includes(state.tab)&&key==='color'?COLOR_NAMES[col]:null;if(cname){btn.classList.add('named');const dot=document.createElement('i');dot.style.background=col;const tx=document.createElement('span');tx.textContent=cname;btn.append(dot,tx);}else btn.style.background=col;btn.title=cname||col;btn.setAttribute('aria-label','Chọn màu '+(cname||col));btn.addEventListener('click',()=>{checkpoint();mutateValue(key,col);renderControls();});row.append(btn);}group.append(row);if(group.classList.contains('lip-shades'))group.append(line);}
 }else if(type==='toggle'){const label=document.createElement('label');label.className='toggle';const input=document.createElement('input');input.type='checkbox';input.id='control-'+state.tab+'-'+key;input.checked=s[key]!==false;if(state.tab==='autolight'&&key==='neck')input.disabled=!autoLightNeckAvailability(f,photo.width,photo.height).available;input.setAttribute('aria-label',title);input.addEventListener('change',()=>{if(state.tab==='autolight'&&key==='neck'){setAutoLightNeck(input.checked);return;}checkpoint();mutateValue(key,input.checked);renderControls()});const text=document.createElement('span');text.textContent=state.tab==='autolight'?'Áp dụng cho cổ':state.tab==='lip'?'Bật':'Giữ';label.append(input,text);group.append(label);}
 if(state.tab==='skintone'&&key==='tone'){const note=document.createElement('div');note.className='control-note';note.textContent='Chọn tone sẵn hoặc kéo bảng màu/ thanh sắc độ để nhuộm da theo ý. Chỉ mặt dùng hình học khuôn mặt có bù trán khi tóc che nhẹ; Mặt + cổ / Toàn da lộ cần AI phân vùng da. Nếu AI không tải được, Chỉ mặt vẫn dùng được nhưng có thể dính tóc/kính và nên dùng bút Xóa vùng sai.';group.append(note);}
 if(state.tab==='lashes'&&key==='style'){try{group.append(lookLashPicker(f));}catch(e){console.warn('look lashes',e);}}
 (primary.includes(key)?quick:detailed).append(group);}
 area.append(quick,detailed);
 if(state.tab==='brow')renderBrowNativePanel(detailed,f);if(state.tab==='finish')renderFinishEditor(detailed,f);
 if(SURFACE_TABS.includes(state.tab))renderSurfaceEditor(detailed,f);if(state.tab==='beautymarks')renderBeautyMarksEditor(detailed,f);if(state.tab==='eyesize')renderEyeSizeEditor(detailed,f);
 if(isMaskTab()){const n=document.createElement('p');n.className='control-caption';n.textContent=state.skinSegMessage+(state.faces.length>1?' · Ảnh nhóm: cổ và tay bị khóa để tránh nhuộm nhầm người khác.':'');detailed.append(n);const b=document.createElement('button');b.type='button';b.className='outline block';b.textContent=state.showSkinMask?'Ẩn vùng mask':'Xem vùng mask';b.addEventListener('click',()=>{state.showSkinMask=!state.showSkinMask;renderControls();renderGuides();});detailed.append(b);}
 if(isMaskTab()&&!['skinlight','skintexture'].includes(state.tab)){
  const panel=document.createElement('div');panel.className='skin-paint-panel';
  const title=document.createElement('b');title.textContent='CHỈNH MASK THỦ CÔNG';panel.append(title);
  const desc=document.createElement('p');desc.textContent='Nền, Da, Trẻ / già da, Nhuộm da, Che khuyết điểm, Tạo khối và Bắt sáng dùng chung một mask. Kéo điểm vàng để đưa viền lên đúng chân tóc; dùng bút Thêm để phủ phần da còn thiếu (bút không bị giới hạn bởi khung cũ), bút Xóa để loại tóc/kính. Kết quả xuất giữ đúng vị trí.';panel.append(desc);
  const active=state.skinBrush||state.manual;
  const toggle=document.createElement('button');toggle.type='button';toggle.className='outline block'+(active?' on':'');toggle.textContent=active?'✓ Đang chỉnh mask — bấm để tắt':'Bật chỉnh mask thủ công';
  toggle.onclick=()=>setMaskEditing(!(state.skinBrush||state.manual));panel.append(toggle);
  if(active){
   const modes=document.createElement('div');modes.className='option-pills';
   for(const [value,label] of [['outline','✋ Kéo viền'],['add','＋ Thêm da'],['erase','－ Xóa vùng sai']]){
    const b=document.createElement('button');b.type='button';b.className='option-pill'+(state.skinBrushMode===value?' selected':'');b.textContent=label;b.setAttribute('aria-pressed',String(state.skinBrushMode===value));
    b.onclick=()=>{state.skinBrushMode=value;state.showSkinMask=true;applyToolGuides();renderControls();renderGuides()};modes.append(b);
   }
   panel.append(modes);
   if(state.skinBrushMode==='outline'){
    const soft=document.createElement('label');soft.className='toggle';
    const sc=document.createElement('input');sc.type='checkbox';sc.checked=state.regionSoft;sc.onchange=()=>{state.regionSoft=sc.checked};
    const st=document.createElement('span');st.textContent='Kéo mềm: điểm lân cận đi theo';soft.append(sc,st);panel.append(soft);
   }else{
    const lab=document.createElement('label');lab.textContent='Cỡ bút: '+state.skinBrushSize+'% chiều rộng mặt';
    const size=document.createElement('input');size.type='range';size.min='2';size.max='22';size.value=state.skinBrushSize;
    size.oninput=()=>{state.skinBrushSize=Number(size.value);lab.textContent='Cỡ bút: '+state.skinBrushSize+'% chiều rộng mặt';};
    panel.append(lab,size);
   }
  }
  const nEdit=Object.keys(f.regionEdits||{}).length;
  const resetOutline=document.createElement('button');resetOutline.type='button';resetOutline.className='text-button';resetOutline.textContent=`Đặt lại viền kéo tay (${nEdit} điểm)`;
  resetOutline.disabled=!nEdit;resetOutline.onclick=()=>{checkpoint();f.regionEdits={};renderControls();scheduleRender()};panel.append(resetOutline);
  const clear=document.createElement('button');clear.type='button';clear.className='text-button';clear.textContent=`Xóa các nét bút (${f.skinEdits?.length||0})`;
  clear.disabled=!f.skinEdits?.length;clear.onclick=()=>{checkpoint();f.skinEdits=[];renderControls();scheduleRender()};panel.append(clear);
  detailed.append(panel);
 }

 if(state.tab==='foundation'){
  const sheer=document.createElement('button');sheer.type='button';sheer.id='btnSheerFoundation';sheer.className='outline block';sheer.textContent='Nền trong · giữ màu đang chọn';sheer.addEventListener('click',()=>{checkpoint();const wasActive=layerEnabled(f.settings,'foundation');Object.assign(f.settings.foundation,{enabled:true,intensity:35,sheer:85,coverage:25,realism:92,finish:'natural'});recordLayerActivation(f,'foundation',wasActive);f.look=null;clearGuidesForMakeup();renderControls();renderLooks();scheduleRender()});detailed.append(sheer);
  const note=document.createElement('div');note.className='control-note';
  note.textContent='Mẹo: Độ trong cao + Giữ texture cao sẽ cho cảm giác nền mỏng, trong và thật. Độ che phủ tăng sẽ rõ hiệu ứng hơn nhưng vẫn giữ sáng tối gốc của ảnh.';
  detailed.append(note);
 }

 if(state.manual&&editableIds().length){const btn=document.createElement('button');btn.type='button';btn.className='outline block';btn.textContent='Khôi phục các điểm mốc thủ công của '+(state.tab==='brow'?'chân mày':state.tab==='lip'?'môi':'mắt');btn.addEventListener('click',()=>{
  const ids=editableIds();checkpoint();for(const i of ids)f.landmarks[i]=deepCopy(f.raw[i]);scheduleRender();});detailed.append(btn);} 
 configureDetailEditor(detailed);updateActions();renderGuides();$('panelScroll').scrollTop=savedScroll;syncFinishSection();
}
function resetCurrentTool(){const f=selectedFace();if(!f)return;checkpoint();stopSurfaceBrush();if(!INDEPENDENT_SKIN_LAYERS.includes(state.tab))f.look=null;const template=makeDefaults()[state.tab];if(TABS[state.tab].sides){for(const s of activeSides())f.settings[state.tab][s]=deepCopy(template[s]);}else if(state.tab==='finish'&&state.finishRegion!=='face')f.settings.finish.regions[state.finishRegion]=deepCopy(template.regions[state.finishRegion]);else f.settings[state.tab]=deepCopy(template);renderControls();renderLooks();scheduleRender();}
function resetCurrentFace(){const f=selectedFace();if(!f)return;checkpoint();stopSurfaceBrush();f.settings=makeDefaults();f.layerOrder=normalizeLayerOrder();f.layerList=[];f.recipeRef=null;f.layoutDraftName='';f.look=null;f.landmarks=deepCopy(f.raw);f.skinEdits=[];f.geometry=newGeometry();f.regionEdits={};renderControls();renderLooks();scheduleRender();setStatus('Đã khôi phục makeup và đường viền của người đang chọn.');}

/* =============================================================
   Full-resolution export. Failure must be explicit: never silently
   downscale the user's photo or claim to preserve unavailable metadata.
   ============================================================= */
// V4.56 saving on iPhone / iPad and in in-app browsers (Google app, Zalo, Facebook, Instagram…): a download link
// is ignored there, so the finished photo opens in a sheet with "Lưu vào Ảnh / Chia sẻ" (the system share sheet
// → Save Image) and the image itself can be long-pressed → Save to Photos.
function isAppleMobile(){return /iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);}
function isInAppBrowser(){return /GSA\/|FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\/|TikTok|musical_ly|Snapchat|; wv\)|WebView/i.test(navigator.userAgent);}
function needsSaveSheet(){return isAppleMobile()||isInAppBrowser()||!('download' in HTMLAnchorElement.prototype);}
function showSaveSheet(blob,filename){
 document.getElementById('saveSheet')?.remove();
 const url=URL.createObjectURL(blob),file=new File([blob],filename,{type:blob.type||'image/png'}),sheet=document.createElement('div');sheet.id='saveSheet';sheet.className='save-sheet';sheet.setAttribute('role','dialog');sheet.setAttribute('aria-label','Lưu ảnh');
 const canShare=!!(navigator.share&&navigator.canShare?.({files:[file]}));
 sheet.innerHTML=`<div class="save-sheet-box"><b>Ảnh đã sẵn sàng</b><p>${canShare?'Bấm “Lưu vào Ảnh / Chia sẻ” rồi chọn <b>Lưu hình ảnh</b>. Hoặc nhấn giữ ảnh bên dưới → <b>Lưu vào Ảnh</b>.':'Nhấn giữ ảnh bên dưới → <b>Lưu vào Ảnh</b> (hoặc Tải hình ảnh). Nếu không thấy, bấm “Mở ảnh” rồi nhấn giữ.'}</p><img alt="Ảnh trang điểm RAY PHOTO" src="${url}"><div class="save-sheet-actions">${canShare?'<button type="button" class="primary" data-act="share">Lưu vào Ảnh / Chia sẻ</button>':''}<button type="button" class="outline" data-act="open">Mở ảnh</button><button type="button" class="outline" data-act="download">Tải tệp PNG</button><button type="button" class="outline" data-act="close">Đóng</button></div><p class="save-sheet-msg" role="status"></p></div>`;
 const msg=t=>{sheet.querySelector('.save-sheet-msg').textContent=t;};
 sheet.addEventListener('click',async e=>{const act=e.target?.dataset?.act;if(e.target===sheet)return close();if(!act)return;
  if(act==='close')return close();
  if(act==='share'){try{await navigator.share({files:[file],title:filename});msg('Đã mở bảng chia sẻ – chọn Lưu hình ảnh để lưu vào Ảnh.');}catch(err){if(err?.name!=='AbortError')msg('Không mở được bảng chia sẻ – nhấn giữ ảnh để lưu.');}}
  if(act==='open'){const w=window.open(url,'_blank');if(!w)location.href=url;}
  if(act==='download'){const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();msg('Nếu trình duyệt này không tải được, dùng “Lưu vào Ảnh” hoặc nhấn giữ ảnh.');}
 });
 function close(){sheet.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
 document.body.append(sheet);
}
async function exportOriginal(outputName){if(!state.img||state.busy)return;if(state.segPromise){setStatus('Đang hoàn tất tách da, tóc trước khi lưu ảnh…');try{await state.segPromise;}catch(e){}if(state.busy)return;}state.busy=true;updateActions();setStatus('Đang dựng PNG tại '+state.width+' × '+state.height+' px…');
 try{const out=newCanvas(state.width,state.height),oc=out.getContext('2d',{willReadFrequently:true});if(!oc)throw new Error('Thiết bị không cấp được canvas xuất ảnh.');oc.drawImage(state.img,0,0,state.width,state.height);renderMakeup(oc,state.width,state.height);
 const blob=await new Promise((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(new Error('Không tạo được PNG. Có thể thiếu bộ nhớ.')),'image/png'));
 const url=URL.createObjectURL(blob),link=document.createElement('a'),base=(typeof outputName==='string'&&outputName.trim()?outputName:state.file?.name||'ray-photo').replace(/\.(png|jpe?g|webp|avif|heic|heif)$/i,'').replace(/[^\w\-\p{L}\p{N} ]/gu,'_');if(needsSaveSheet()){URL.revokeObjectURL(url);showSaveSheet(blob,`${base}.png`);}else{link.href=url;link.download=`${base}.png`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);}
 setStatus(`Đã tạo PNG ${state.width} × ${state.height}px. Metadata/ICC gốc không được giữ khi xuất qua canvas.`);return true;
 }catch(e){console.error('Export',e);setStatus('Xuất ảnh thất bại: '+e.message+'. Ảnh gốc không thay đổi.',true);return false;}
 finally{state.busy=false;updateActions();}}

// BEGIN V4.5 RECIPE CODEC
// Uses the editor's TABS and makeDefaults; never stores image or face geometry.
const RAY_RECIPE_CODEC=(()=>{
 const KIND='ray-makeup-look',VERSION=1,MAX_BYTES=512*1024,MAX_STROKES=1200;
 const FORBIDDEN=new Set(['__proto__','prototype','constructor']);
 const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
 const copy=value=>JSON.parse(JSON.stringify(value));
 const fail=message=>{throw new Error('Công thức không hợp lệ: '+message)};
 function record(value){if(!value||typeof value!=='object'||Array.isArray(value))return false;const p=Object.getPrototypeOf(value);return p===null||Object.getPrototypeOf(p)===null;}
 function byteLength(text){let n=0;for(const ch of text){const p=ch.codePointAt(0);n+=p<=0x7f?1:p<=0x7ff?2:p<=0xffff?3:4;}return n;}
 function safeTree(value,depth=0,seen=new Set()){
  if(depth>20)fail('dữ liệu lồng quá sâu.');
  if(value===null||['string','boolean'].includes(typeof value))return;
  if(typeof value==='number'){if(!Number.isFinite(value))fail('hệ số phải là số hữu hạn.');return;}
  if(typeof value!=='object')fail('kiểu dữ liệu không được hỗ trợ.');
  if(seen.has(value))fail('dữ liệu có vòng lặp.');seen.add(value);
  if(!Array.isArray(value)&&!record(value))fail('đối tượng dữ liệu không hợp lệ.');
  if(Object.getOwnPropertySymbols(value).length)fail('khóa dữ liệu không được hỗ trợ.');
  for(const key of Object.getOwnPropertyNames(value)){
   if(FORBIDDEN.has(key))fail('khóa dữ liệu bị cấm.');
   const desc=Object.getOwnPropertyDescriptor(value,key);if(desc.get||desc.set)fail('dữ liệu không được chứa hàm.');
   if(Array.isArray(value)&&key==='length')continue;safeTree(value[key],depth+1,seen);
  }
  seen.delete(value);
 }
 function text(value,label,max,allowEmpty=false){if(typeof value!=='string')fail(label+' phải là văn bản.');const clean=value.normalize('NFC').trim();if(!allowEmpty&&!clean)fail(label+' không được để trống.');if([...clean].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(clean))fail(label+' quá dài hoặc có ký tự điều khiển.');return clean;}
 function name(value){return text(value,'Tên công thức',80);}
 function date(value,fallback){if(value===undefined)return fallback;if(typeof value!=='string'||value.length>40||!/^\d{4}-\d{2}-\d{2}T/.test(value)||!Number.isFinite(Date.parse(value)))fail('ngày lưu không hợp lệ.');return new Date(value).toISOString();}
 function uid(){return globalThis.crypto?.randomUUID?.()||'look-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);}
 function id(value){if(value===undefined)return uid();if(typeof value!=='string'||!value||value.length>128||!/^[-A-Za-z0-9_.:]+$/.test(value))fail('mã công thức không hợp lệ.');return value;}
 function only(obj,allowed,label){for(const key of Object.keys(obj))if(!allowed.has(key))fail(label+': trường không được hỗ trợ “'+key+'”.');}
 function strokes(value){
  if(!Array.isArray(value)||value.length>MAX_STROKES)fail('vùng vẽ vượt giới hạn '+MAX_STROKES+' điểm.');
  return value.map(point=>{
   if(!record(point))fail('điểm vẽ không hợp lệ.');only(point,new Set(['s','t','size','mode']),'Điểm vẽ');
   for(const key of ['s','t'])if(typeof point[key]!=='number'||!Number.isFinite(point[key])||Math.abs(point[key])>20)fail('tọa độ vùng vẽ không hợp lệ.');
   if(typeof point.size!=='number'||!Number.isFinite(point.size)||point.size<2||point.size>25)fail('cỡ bút phải từ 2 đến 25%.');
   if(!['add','erase'].includes(point.mode))fail('chế độ bút không hợp lệ.');
   return {s:point.s,t:point.t,size:point.size,mode:point.mode};
  });
 }
 function leaf(tab,input,template,regional=false){
  if(!record(input))fail('thông số lớp '+tab+' không hợp lệ.');
  const controls=new Map(TABS[tab].controls.map(control=>[control[0],control]));
  const allowed=new Set([...Object.keys(template),...controls.keys(),'enabled']);
  if(regional)allowed.delete('regions');only(input,allowed,'Lớp '+tab);
  const result={};
  // Default key order makes signatures deterministic even for reordered JSON.
  for(const key of new Set([...Object.keys(template),...Object.keys(input)])){
   if(key==='regions')continue;
   const value=own(input,key)?input[key]:template[key];if(value===undefined)continue;
   if(key==='marks'){result.marks=beautyMarksValidate(value);continue;}
   if(key==='edits'){result.edits=strokes(value);continue;}
   const control=controls.get(key),kind=control?.[2];
   if(key==='enabled'||kind==='toggle'||typeof template[key]==='boolean'){
    if(typeof value!=='boolean')fail(tab+'.'+key+' phải bật hoặc tắt.');result[key]=value;
   }else if(kind==='range'||typeof template[key]==='number'){
    const min=kind==='range'?control[3]:0,max=kind==='range'?control[4]:100;
    if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)fail(tab+'.'+key+' phải từ '+min+' đến '+max+'.');result[key]=value;
   }else if(kind==='choices'){
    if(typeof value!=='string'||!own(control[3],value))fail(tab+'.'+key+' có lựa chọn không hợp lệ.');result[key]=value;
   }else if(kind==='color'||typeof template[key]==='string'&&/^#[0-9a-f]{6}$/i.test(template[key])){
    if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))fail(tab+'.'+key+' phải là màu HEX 6 chữ số.');result[key]=value.toLowerCase();
   }else fail('trường cấu hình '+tab+'.'+key+' không được hỗ trợ.');
  }
  return result;
 }
 function config(tab,value,defaults){
  if(!record(value))fail('thông số lớp '+tab+' không hợp lệ.');
  if(TABS[tab].sides){only(value,new Set(['left','right','enabled']),'Lớp '+tab);const enabled=own(value,'enabled')?value.enabled:defaults.enabled??true;if(typeof enabled!=='boolean')fail(tab+'.enabled phải bật hoặc tắt.');const result={enabled};for(const side of ['left','right'])result[side]=leaf(tab,own(value,side)?value[side]:{},defaults[side]);return result;}
  const result=leaf(tab,value,defaults);
  if(tab==='finish'){
   const regions=own(value,'regions')?value.regions:{};if(!record(regions))fail('vùng Finish Skin không hợp lệ.');only(regions,new Set(Object.keys(defaults.regions)),'Vùng Finish Skin');
   result.regions={};for(const key of Object.keys(defaults.regions))result.regions[key]=leaf(tab,own(regions,key)?regions[key]:{},defaults.regions[key],true);
  }
  return result;
 }
 function validateRecipe(input){
  safeTree(input);if(!record(input))fail('cần một đối tượng công thức.');
  only(input,new Set(['kind','version','id','name','createdAt','updatedAt','layers','warnings']),'Công thức');
  if(input.kind!==KIND||input.version!==VERSION)fail('khác định dạng hoặc phiên bản được hỗ trợ.');
  const defaults=makeDefaults(),types=Object.keys(TABS);if(!Array.isArray(input.layers)||input.layers.length>types.length)fail('danh sách lớp vượt giới hạn.');
  const seen=new Set(),layers=input.layers.map(layer=>{
   if(!record(layer))fail('lớp không hợp lệ.');only(layer,new Set(['type','config']),'Lớp');
   if(typeof layer.type!=='string'||!own(TABS,layer.type))fail('loại lớp không được hỗ trợ.');if(seen.has(layer.type))fail('mỗi hiệu ứng chỉ có một lớp.');seen.add(layer.type);
   return {type:layer.type,config:config(layer.type,layer.config,defaults[layer.type])};
  });
  const now=new Date().toISOString(),result={kind:KIND,version:VERSION,id:id(input.id),name:name(input.name),createdAt:date(input.createdAt,now),updatedAt:date(input.updatedAt,now),layers};
  // Imported warning strings are never displayed; regenerate trusted wording.
  const warnings=getWarnings(result);if(warnings.length)result.warnings=warnings;
  if(byteLength(JSON.stringify(result))>MAX_BYTES)fail('tệp vượt 512 KB.');return result;
 }
 function knownOrder(face){const ids=Object.keys(TABS),seen=new Set();return [...(Array.isArray(face.layerOrder)?face.layerOrder:[]),...ids].filter(type=>own(TABS,type)&&!seen.has(type)&&seen.add(type));}
 function faceLayers(face){
  if(!face||!record(face.settings))fail('chưa có cấu hình khuôn mặt.');
  const defaults=makeDefaults(),list=Array.isArray(face.layerList)?face.layerList:knownOrder(face).filter(type=>JSON.stringify(face.settings[type]??defaults[type])!==JSON.stringify(defaults[type]));
  const wanted=new Set(list);return knownOrder(face).filter(type=>!HIDDEN_TOOLS.has(type)&&wanted.has(type)).map(type=>({type,config:config(type,face.settings[type]??{},defaults[type])}));
 }
 function createRecipeFromFace(face,meta={}){
  const now=new Date().toISOString();return validateRecipe({kind:KIND,version:VERSION,id:meta.id??uid(),name:meta.name??'Look mới',createdAt:meta.createdAt??now,updatedAt:meta.updatedAt??now,layers:faceLayers(face)});
 }
 function recipeToFaceSettings(input){const recipe=validateRecipe(input),settings=makeDefaults(),layerList=recipe.layers.map(layer=>layer.type);for(const layer of recipe.layers)settings[layer.type]=copy(layer.config);return {settings,layerOrder:normalizeLayerOrder(layerList),layerList:[...layerList]};}
 function recipeSignature(input){return JSON.stringify(input?.kind===KIND?validateRecipe(input).layers:faceLayers(input));}
 function parse(value){if(typeof value!=='string'||byteLength(value)>MAX_BYTES)fail('tệp vượt 512 KB hoặc không phải văn bản.');let input;try{input=JSON.parse(value)}catch{fail('JSON bị lỗi.')}return validateRecipe(input);}
 function stringify(input){return JSON.stringify(validateRecipe(input),null,2);}
 function getWarnings(input){
  const layers=input?.layers||[];return layers.some(layer=>['skinlight','skintexture','concealer'].includes(layer.type)&&layer.config?.edits?.length)?['Vùng vẽ đặt theo tỷ lệ khuôn mặt; kiểm tra lại sau khi áp dụng trên người khác.']:[];
 }
 function filename(value){const clean=name(value).replace(/[^\p{L}\p{N} _.-]/gu,'_').replace(/^[. ]+|[. ]+$/g,'').slice(0,100)||'ray-look';return clean+'.raymakeup.json';}
 return Object.freeze({KIND,VERSION,MAX_BYTES,MAX_STROKES,createRecipeFromFace,validateRecipe,recipeToFaceSettings,recipeSignature,parse,stringify,getWarnings,filename});
})();
// END V4.5 RECIPE CODEC

function setDraftLayoutName(value){const face=selectedFace();if(!face)return;face.layoutDraftName=[...String(value).normalize('NFC').trim()].slice(0,80).join('');$('recipeName').value=value;$('customLayoutName').value=value;renderRecipeStatus();}
function startCustomLayout(){const face=selectedFace();if(!face)return;try{const name=$('customLayoutName').value.normalize('NFC').trim();if(!name||[...name].length>80)throw new Error('Đặt tên layout từ 1 đến 80 ký tự.');checkpoint();face.layoutDraftName=name;face.recipeRef=null;face.look=null;recipeNameTarget='';renderLooks();selectTool(state.tab);setStatus('Đang tạo layout “'+name+'”. Các bước makeup tiếp theo được giữ trong layout này; bấm Lưu layout để lưu vào thư viện.');}catch(error){setStatus(error.message,true);}}
function setAIDetection(enabled){state.aiEnabled=!!enabled;$('aiDetectionEnabled').checked=state.aiEnabled;$('aiDetectionNote').textContent=state.aiEnabled?'AI sẵn sàng định vị mặt và chân mày. Bấm Nhận diện để quét ảnh.':'AI đang tắt. Các mặt đã nhận diện và chỉnh sửa hiện tại vẫn được giữ.';renderControls();updateActions();}
function detectBrowsForSelected(){const face=selectedFace();if(!face||!state.aiEnabled)return;stopSurfaceBrush();hideRecognitionOverlays();setStatus('Đã định vị hai chân mày của Người '+(state.faces.indexOf(face)+1)+'. Dùng Mày gốc để giảm hoặc nhấn nét sẵn có; Cường độ màu mày để thêm makeup.');renderControls();scheduleRender();}
function renderBrowNativePanel(area,face){const panel=document.createElement('div');panel.className='brow-native-panel';const title=document.createElement('b');title.textContent='CHÂN MÀY GỐC · AI ĐỊNH VỊ';const note=document.createElement('p');note.textContent='Mày gốc: kéo về âm để giảm/xóa nét, về dương để nhấn sợi mày sẵn có. 0 giữ nguyên. Cường độ bên dưới chỉ thêm màu trang điểm; chọn Trái / Phải để chỉnh riêng.';const actions=document.createElement('div');actions.className='brow-actions';const detect=document.createElement('button');detect.type='button';detect.id='btnDetectBrows';detect.className='outline small';detect.textContent='Nhận diện chân mày';detect.disabled=!state.aiEnabled;detect.addEventListener('click',detectBrowsForSelected);const edit=document.createElement('button');edit.type='button';edit.id='btnEditBrows';edit.className='outline small';edit.textContent='Chỉnh vị trí chân mày';edit.addEventListener('click',()=>{state.manual=true;state.showGuides=true;$('manualMode').checked=true;$('showGuides').checked=true;$('btnClearGuides').textContent='Ẩn đường viền';stopSurfaceBrush();focusSelectedFace();renderControls();renderGuides()});actions.append(detect,edit);panel.append(title,note,actions);area.append(panel);}

function renderAutoLightSummary(){const face=selectedFace(),cfg=face?ensureSettings(face).autolight:null,active=face&&layerEnabled(face.settings,'autolight'),availability=face?autoLightNeckAvailability(face,photo.width,photo.height):{available:false,reason:'Nhận diện và chọn người trước.'};$('btnAutoLightFace').disabled=!face||state.busy||state.loading;$('btnAutoLightFace').setAttribute('aria-pressed',String(!!active));$('btnAutoLightFace').textContent=active?'Tắt ánh sáng tự động mặt':'Bật ánh sáng tự động mặt';$('btnAutoLightNeck').disabled=!face||!availability.available||state.busy||state.loading;$('btnAutoLightNeck').setAttribute('aria-pressed',String(!!(active&&cfg.neck)));$('btnAutoLightNeck').textContent=active&&cfg.neck?'✓ Đang đồng bộ ánh sáng cổ':'Đồng bộ ánh sáng cổ';$('autoLightStrength').disabled=!face||state.busy||state.loading;$('autoLightStrength').value=cfg?.intensity||0;$('autoLightStrengthValue').textContent=(cfg?.intensity||0)+'%';$('btnAutoLightAll').hidden=state.faces.length<2;$('btnAutoLightAll').disabled=state.faces.length<2||state.busy||state.loading;$('btnOpenAutoLight').disabled=!face;$('autoLightSummary').textContent=!face?'Nhận diện mặt để cân sáng.':availability.available?'Mặt và cổ bật riêng. Cân sáng trước các lớp makeup; giữ nền ảnh và vân da.'+((gap=>gap==null||Math.abs(gap)<.03?'':' Cổ đang '+(gap<0?'tối':'sáng')+' hơn mặt khoảng '+Math.round(Math.abs(gap)*100)+'% trước khi cân.')(analyzeAutoLight(face)?.neckGap)):availability.reason;}
function autoLightAllPeople(){if(!state.faces.length)return;checkpoint();for(const face of state.faces){ensureSettings(face);const was=layerEnabled(face.settings,'autolight');activateLayerConfig(face.settings.autolight,'autolight');recordLayerActivation(face,'autolight',was);}hideRecognitionOverlays();renderControls();renderLooks();scheduleRender();setStatus('Đã cân sáng riêng theo ánh sáng nguồn của '+state.faces.length+' người. Các lớp makeup khác được giữ.');}
function toggleAutoLightFace(){const face=selectedFace();if(!face)return;checkpoint();const was=layerEnabled(face.settings,'autolight');if(was)face.settings.autolight.enabled=false;else activateLayerConfig(face.settings.autolight,'autolight');recordLayerActivation(face,'autolight',was);hideRecognitionOverlays();renderControls();renderLooks();scheduleRender();}
function setAutoLightNeck(on){const face=selectedFace();if(!face)return;const availability=autoLightNeckAvailability(face,photo.width,photo.height);if(on&&!availability.available){setStatus(availability.reason);return;}checkpoint();const was=layerEnabled(face.settings,'autolight'),cfg=face.settings.autolight;cfg.neck=!!on;if(on)activateLayerConfig(cfg,'autolight');recordLayerActivation(face,'autolight',was);hideRecognitionOverlays();renderControls();renderLooks();scheduleRender();}
function toggleAutoLightNeck(){const face=selectedFace();if(face)setAutoLightNeck(!(layerEnabled(face.settings,'autolight')&&face.settings.autolight.neck));}

// BEGIN V4.5 RECIPE LIBRARY AND LAYER EDITOR
const RECIPE_STORAGE_KEY='ray.makeup.looks.v1';
let recipeLibrary=[],recipeStorageError='',deletedRecipe=null,recipeNameTarget='',shareRecipeDraft=null,savedLayoutGalleryKey='';
function recipeId(){return crypto.randomUUID?.()||'look-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
// V4.84 a saved recipe that this version cannot read is kept untouched (and skipped) instead of making the whole
// library unreadable – and it is written back as-is on the next save, so nothing is ever lost.
let recipeUnreadable=[];
function readRecipeLibrary(){
 try{const raw=localStorage.getItem(RECIPE_STORAGE_KEY);if(!raw)return;const parsed=JSON.parse(raw);if(!Array.isArray(parsed))throw new Error('Thư viện không hợp lệ.');
  const next=[],bad=[],seen=new Set();for(const item of parsed){try{const r=RAY_RECIPE_CODEC.validateRecipe(item);if(seen.has(r.id))continue;seen.add(r.id);next.push(r);}catch(err){bad.push(item);}}
  recipeLibrary=next.slice(0,100);recipeUnreadable=bad.concat(next.slice(100));if(bad.length)recipeStorageError=bad.length+' công thức cũ không đọc được ở phiên bản này – vẫn giữ nguyên trong máy.';}
 catch(e){recipeStorageError='Chưa đọc được thư viện trên thiết bị: '+e.message;}
}
function storageErrorText(e){const q=e&&(e.name==='QuotaExceededError'||e.code===22||/quota/i.test(String(e.message)));
 return q?'Bộ nhớ trình duyệt đã đầy hoặc bị chặn (chế độ duyệt riêng tư, hoặc mở link trong Zalo / Messenger / Facebook). Mở bằng Safari hoặc Chrome thường, hoặc bấm “Chia sẻ layout đang chỉnh” để giữ công thức ra tệp.':(e?.message||String(e));}
function persistRecipes(next){
 if(next.length>100)throw new Error('Thư viện tối đa 100 công thức. Tải bản sao rồi xóa bớt công thức cũ.');
 const json=JSON.stringify(next.concat(recipeUnreadable));if(new Blob([json]).size>4_000_000)throw new Error('Thư viện gần đầy. Tải công thức ra tệp trước khi xóa bớt.');
 try{localStorage.setItem(RECIPE_STORAGE_KEY,json);}catch(e){throw new Error(storageErrorText(e));}
 recipeLibrary=next;recipeStorageError=recipeUnreadable.length?recipeUnreadable.length+' công thức cũ không đọc được ở phiên bản này – vẫn giữ nguyên trong máy.':'';
}
function recipeMessage(message,error=false){$('recipeMessage').textContent=message;$('recipeMessage').classList.toggle('error',error);setStatus(message,error);}
function currentRecipe(name,id,createdAt){const face=selectedFace();if(!face)throw new Error('Chọn khuôn mặt trước khi lưu công thức.');ensureSettings(face);return RAY_RECIPE_CODEC.createRecipeFromFace(face,{name,id,createdAt});}
function recipeIsDirty(face){if(!face?.recipeRef)return false;try{const saved=recipeLibrary.find(recipe=>recipe.id===face.recipeRef.id),signature=saved?RAY_RECIPE_CODEC.recipeSignature(saved):face.recipeRef.signature;return RAY_RECIPE_CODEC.recipeSignature(face)!==signature||!!face.layoutDraftName&&face.layoutDraftName!==(saved?.name||face.recipeRef.name);}catch{return true;}}
function attachRecipe(face,recipe){face.layoutDraftName=recipe.name;face.recipeRef={id:recipe.id,name:recipe.name,signature:RAY_RECIPE_CODEC.recipeSignature(recipe)};}
function renderRecipeStatus(){
 const face=selectedFace(),ref=face?.recipeRef,existing=recipeLibrary.find(r=>r.id===ref?.id),dirty=recipeIsDirty(face),target=(face?.id||'none')+':'+(ref?.id||'');
 $('recipeSummary').textContent=!face?'Lưu, mở lại và chia sẻ layout trang điểm':ref?(existing?.name||ref.name)+(dirty?' · Đã chỉnh, chưa cập nhật':existing?' · Đã lưu':' · Bản chỉnh trên ảnh'):(face.layoutDraftName?'Đang làm: '+face.layoutDraftName:'Look đang chỉnh')+' · Chưa lưu thành layout';
 if(document.activeElement!==$('stepsRecipeName'))$('stepsRecipeName').value=face?.layoutDraftName||existing?.name||ref?.name||'';$('btnSaveStepsRecipe').disabled=!face||state.busy||state.loading||workSessionBusy;$('btnUpdateStepsRecipe').disabled=!face||!existing||state.busy||state.loading||workSessionBusy;
 $('recipeSummary').dataset.dirty=String(dirty);$('recipeSummary').classList.toggle('dirty',dirty);
 $('recipeCurrentLabel').textContent=face?'Đang chỉnh riêng Người '+(state.faces.indexOf(face)+1):'Chọn ảnh và nhận diện để áp dụng lên gương mặt.';
 if(recipeNameTarget!==target){$('recipeName').value=face?.layoutDraftName||existing?.name||ref?.name||'Look của tôi';$('customLayoutName').value=$('recipeName').value;recipeNameTarget=target;}
 for(const id of ['btnSaveRecipe','btnExportCurrentRecipe'])$(id).disabled=!face||state.busy||state.loading;
 $('btnUpdateRecipe').disabled=!face||!existing||state.busy||state.loading;
 $('btnAddLayer').disabled=!face||state.busy||state.loading;$('addLayerType').disabled=!face;
 $('customLayoutName').disabled=!face||state.busy||state.loading;$('btnStartCustomLayout').disabled=!face||state.busy||state.loading;const draftName=face?.layoutDraftName||existing?.name||ref?.name||'';$('draftLayoutLabel').textContent=face?(draftName?'Các bước tiếp theo thuộc layout: '+draftName:'Đặt tên để lưu các bước tiếp theo thành layout riêng.'):'Nhận diện và chọn người trước khi tạo layout.';$('makeupLayoutTarget').textContent=face&&draftName?'Đang chỉnh layout: '+draftName+' · Người '+(state.faces.indexOf(face)+1):'Mỗi hiệu ứng là một lớp có thể chỉnh và sắp thứ tự.';if(recipeStorageError)$('recipeMessage').textContent=recipeStorageError;renderAutoLightSummary();renderSavedLayoutGallery();
}
function renderSavedLayoutGallery(){
 const container=$('savedLayoutList');if(!container)return;const face=selectedFace(),disabled=!face||state.busy||state.loading;
 const key=JSON.stringify([recipeLibrary.map(recipe=>[recipe.id,recipe.updatedAt,recipe.name]),face?.id,face?.recipeRef?.id,disabled]);if(key===savedLayoutGalleryKey)return;savedLayoutGalleryKey=key;container.replaceChildren();
 if(!recipeLibrary.length){const empty=document.createElement('p');empty.className='control-caption';empty.textContent='Lưu công thức thành layout riêng, rồi chọn lại ở đây để dùng cho ảnh khác.';container.append(empty);return;}
 for(const recipe of recipeLibrary){const button=document.createElement('button');button.type='button';button.className='saved-layout-card'+(face?.recipeRef?.id===recipe.id?' selected':'');button.dataset.savedLayoutId=recipe.id;button.disabled=disabled;button.setAttribute('aria-label','Áp dụng layout '+recipe.name+' cho người đang chọn');button.setAttribute('aria-pressed',String(face?.recipeRef?.id===recipe.id));
  const palette=document.createElement('span');palette.className='saved-layout-palette';palette.setAttribute('aria-hidden','true');for(const type of ['shadow','blush','lip']){const cfg=recipe.layers.find(layer=>layer.type===type)?.config,color=cfg?.left?.color||cfg?.color||'#706056',swatch=document.createElement('i');swatch.style.backgroundColor=color;palette.append(swatch);}
  const title=document.createElement('b');title.textContent=recipe.name;const count=document.createElement('small');count.textContent=recipe.layers.length+' lớp · Có thể sửa';button.append(palette,title,count);button.addEventListener('click',()=>applySavedRecipe(recipe.id));container.append(button);
 }
}
function saveCurrentRecipe(update=false){
 const face=selectedFace();if(!face)return;
 try{const existing=update?recipeLibrary.find(r=>r.id===face.recipeRef?.id):null;if(update&&!existing)throw new Error('Chọn công thức đã lưu để cập nhật.');
  const recipe=currentRecipe($('recipeName').value,existing?.id,existing?.createdAt),next=existing?recipeLibrary.map(r=>r.id===existing.id?recipe:r):[recipe,...recipeLibrary];
  persistRecipes(next);attachRecipe(face,recipe);renderRecipeStatus();renderRecipeLibrary();recipeMessage((update?'Đã cập nhật “':'Đã lưu layout mới “')+recipe.name+'” trên thiết bị này.');return recipe;
 }catch(e){recipeMessage('Không lưu được công thức: '+e.message,true);return null;}
}
function editRecipeLayer(tab){if(!selectedFace()||HIDDEN_TOOLS.has(tab))return;selectTool(tab);renderLayerStrip();}

function applySavedRecipe(id){
 const face=selectedFace(),recipe=recipeLibrary.find(r=>r.id===id);if(!face||!recipe)return;
 try{const next=RAY_RECIPE_CODEC.recipeToFaceSettings(recipe);checkpoint();stopSurfaceBrush();Object.assign(face,next);face.look=null;attachRecipe(face,recipe);
  hideRecognitionOverlays();renderControls();renderLooks();scheduleRender();renderRecipeLibrary();if($('recipeDialog').open)$('recipeDialog').close();$('layerDetails').open=true;
  const first=next.layerList.find(type=>!HIDDEN_TOOLS.has(type));if(first)editRecipeLayer(first);setStatus('Đã mở “'+recipe.name+'” cho Người '+(state.faces.indexOf(face)+1)+'. Có thể sửa từng lớp rồi Cập nhật hoặc Lưu thành layout mới.'+(RAY_RECIPE_CODEC.getWarnings(recipe).length?' '+RAY_RECIPE_CODEC.getWarnings(recipe)[0]:''));
 }catch(e){recipeMessage('Không áp dụng được: '+e.message,true);}
}
function renameRecipe(id){
 const found=recipeLibrary.find(r=>r.id===id);if(!found)return;const value=prompt('Tên mới của công thức',found.name);if(value===null)return;
 try{const next=RAY_RECIPE_CODEC.validateRecipe({...found,name:value,updatedAt:new Date().toISOString()});persistRecipes(recipeLibrary.map(r=>r.id===id?next:r));
  for(const face of state.faces)if(face.recipeRef?.id===id){if(!face.layoutDraftName||face.layoutDraftName===found.name)face.layoutDraftName=next.name;face.recipeRef.name=next.name;}recipeNameTarget='';renderRecipeStatus();renderRecipeLibrary();recipeMessage('Đã đổi tên thành “'+next.name+'”.');
 }catch(e){recipeMessage('Không đổi tên được: '+e.message,true);}
}
function deleteRecipe(id){const recipe=recipeLibrary.find(r=>r.id===id);if(!recipe)return;try{persistRecipes(recipeLibrary.filter(r=>r.id!==id));deletedRecipe=recipe;renderRecipeLibrary();renderRecipeStatus();recipeMessage('Đã xóa công thức khỏi thư viện. Makeup đang chỉnh trên ảnh vẫn giữ nguyên.');}catch(e){recipeMessage('Không xóa được: '+e.message,true);}}
function restoreDeletedRecipe(){if(!deletedRecipe)return;try{const restore={...deletedRecipe,id:recipeLibrary.some(r=>r.id===deletedRecipe.id)?recipeId():deletedRecipe.id};persistRecipes([restore,...recipeLibrary]);deletedRecipe=null;renderRecipeLibrary();renderRecipeStatus();recipeMessage('Đã khôi phục công thức vừa xóa.');}catch(e){recipeMessage(e.message,true);}}
function downloadBlob(blob,filename){const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);}
function exportRecipe(recipe){const valid=RAY_RECIPE_CODEC.validateRecipe(recipe);downloadBlob(new Blob([RAY_RECIPE_CODEC.stringify(valid)],{type:'application/json'}),RAY_RECIPE_CODEC.filename(valid.name));recipeMessage('Đã tải công thức “'+valid.name+'”. Người nhận có thể Nhập công thức để sửa và dùng lại.');}
function openShareRecipe(recipe){shareRecipeDraft=RAY_RECIPE_CODEC.validateRecipe(recipe);$('shareRecipeName').textContent=shareRecipeDraft.name;$('shareRecipeText').value=RAY_RECIPE_CODEC.stringify(shareRecipeDraft);$('shareRecipeMessage').textContent='Chia sẻ công thức và vùng vẽ theo tỷ lệ mặt; không kèm ảnh, điểm nhận diện hoặc viền cá nhân.';$('shareRecipeDialog').showModal();}
async function shareRecipeNative(){
 if(!shareRecipeDraft)return;const recipe=shareRecipeDraft,file=new File([RAY_RECIPE_CODEC.stringify(recipe)],RAY_RECIPE_CODEC.filename(recipe.name),{type:'application/json'});
 try{if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({title:recipe.name,text:'Công thức makeup RAY PHOTO · '+recipe.name,files:[file]});$('shareRecipeMessage').textContent='Đã mở chia sẻ công thức.';}else{exportRecipe(recipe);$('shareRecipeMessage').textContent='Đã tải tệp công thức. Gửi tệp này qua ứng dụng bạn chọn.';}}
 catch(e){$('shareRecipeMessage').textContent=e.name==='AbortError'?'Đã hủy chia sẻ.':'Chưa chia sẻ được. Bạn có thể tải tệp hoặc sao chép mã.';}
}
async function copyRecipeCode(){try{await navigator.clipboard.writeText($('shareRecipeText').value);$('shareRecipeMessage').textContent='Đã sao chép công thức. Người nhận dán vào Nhập công thức.';}catch{$('shareRecipeText').focus();$('shareRecipeText').select();$('shareRecipeMessage').textContent='Chọn toàn bộ mã bên dưới rồi sao chép để gửi.';}}
function importRecipeText(text){
 try{const parsed=RAY_RECIPE_CODEC.parse(text),imported=RAY_RECIPE_CODEC.validateRecipe({...parsed,id:recipeId(),updatedAt:new Date().toISOString()});persistRecipes([imported,...recipeLibrary]);renderRecipeLibrary();renderRecipeStatus();recipeMessage('Đã nhập “'+imported.name+'”. Chọn Mở / chỉnh để áp dụng; ảnh hiện tại chưa thay đổi.');return imported;}
 catch(e){recipeMessage('Không nhập được công thức: '+e.message,true);return null;}
}
function renderRecipeLibrary(){
 const container=$('recipeList');container.replaceChildren();$('btnUndoRecipeDelete').hidden=!deletedRecipe;
 if(!recipeLibrary.length){const empty=document.createElement('p');empty.className='control-caption';empty.textContent='Chưa có layout. Đặt tên look đang chỉnh và Lưu thành layout mới, hoặc nhập layout được chia sẻ.';container.append(empty);}
 for(const recipe of recipeLibrary){
  const card=document.createElement('article');card.className='recipe-card';const title=document.createElement('strong');title.textContent=recipe.name;
  const detail=document.createElement('p');detail.textContent=recipe.layers.filter(layer=>!HIDDEN_TOOLS.has(layer.type)).length+' lớp · '+new Date(recipe.updatedAt).toLocaleDateString('vi-VN');const buttons=document.createElement('div');buttons.className='recipe-actions';
  for(const [action,label]of [['edit','Chỉnh công thức'],['apply','Áp dụng lên ảnh'],['rename','Đổi tên'],['export','Tải layout'],['share','Chia sẻ'],['delete','Xóa']]){
   const button=document.createElement('button');button.type='button';button.className='outline small';button.dataset.recipeId=recipe.id;button.dataset.recipeAction=action;button.textContent=label;button.disabled=action==='apply'&&(!selectedFace()||state.busy||state.loading);
   button.addEventListener('click',()=>{if(action==='edit')openRecipeEditor(recipe.id);else if(action==='apply')applySavedRecipe(recipe.id);else if(action==='rename')renameRecipe(recipe.id);else if(action==='delete')deleteRecipe(recipe.id);else if(action==='export')exportRecipe(recipe);else openShareRecipe(recipe);});buttons.append(button);
  }card.append(title,detail,buttons);container.append(card);
 }
}
function openRecipes(){renderRecipeStatus();renderRecipeLibrary();$('recipeDialog').showModal();}
function layerListOf(face){if(!face)return [];ensureSettings(face);return faceLayerOrder(face).filter(id=>!HIDDEN_TOOLS.has(id)&&face.layerList.includes(id));}
function addMakeupLayer(tab=$('addLayerType').value){
 const face=selectedFace();if(!face||!TABS[tab]||HIDDEN_TOOLS.has(tab))return;ensureSettings(face);
 if(face.layerList.includes(tab)){editRecipeLayer(tab);setStatus('Lớp này đã có. Đang mở thông số để chỉnh tiếp.');return;}
 checkpoint();face.layerList.push(tab);face.layerOrder=faceLayerOrder(face);
 const cfg=face.settings[tab];if(TABS[tab].sides){cfg.enabled=true;for(const side of ['left','right'])activateLayerConfig(cfg[side],tab);}else activateLayerConfig(cfg,tab);
 face.look=null;hideRecognitionOverlays();editRecipeLayer(tab);renderLooks();scheduleRender();setStatus('Đã thêm lớp '+TABS[tab].title+' vào thứ tự xử lý hiện tại. Có thể đổi thứ tự trong bảng Lớp.');
}
function deleteMakeupLayer(tab){const face=selectedFace();if(!face||!face.layerList.includes(tab))return;checkpoint();stopSurfaceBrush();face.settings[tab]=deepCopy(makeDefaults()[tab]);face.layerList=face.layerList.filter(id=>id!==tab);face.look=null;renderControls();renderLooks();scheduleRender();setStatus('Đã xóa toàn bộ lớp '+TABS[tab].title+'. Có thể Quay lại để khôi phục.');}
function toggleMakeupLayer(tab,on){const face=selectedFace();if(!face||!face.layerList.includes(tab))return;checkpoint();const cfg=face.settings[tab];cfg.enabled=on;if(on&&!layerEnabled(face.settings,tab)){if(TABS[tab].sides){for(const side of ['left','right'])activateLayerConfig(cfg[side],tab);}else activateLayerConfig(cfg,tab);}face.look=null;stopSurfaceBrush();renderControls();renderLooks();scheduleRender();}
function syncLayerSelectors(){const select=$('addLayerType'),old=select.value;select.replaceChildren();for(const [id,label]of LAYER_ORDER){if(HIDDEN_TOOLS.has(id))continue;const option=document.createElement('option');option.value=id;option.textContent=label;select.append(option);}if(TABS[old])select.value=old;}
readRecipeLibrary();
// END V4.5 RECIPE LIBRARY AND LAYER EDITOR

// BEGIN V4.5 LOCAL WORK SESSION
// Explicit, device-local save. Source photos never enter shared look recipes.
let workSessionBusy=false,workSessionAvailable=false,workSessionStorageReady=true;
let workSessionOperation=0;
const RAY_WORK_DB='ray-makeup-work-v1',RAY_WORK_STORE='sessions';
function workSessionMessage(message){const node=$('sessionSummary');if(node)node.textContent=message;}
function workSessionError(message){throw new Error('Phiên chỉnh không hợp lệ: '+message);}
function workSessionRecord(value){return !!value&&typeof value==='object'&&!Array.isArray(value)&&[Object.prototype,null].includes(Object.getPrototypeOf(value));}
function workSessionFinite(value,min,max){return typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;}
function workSessionText(value,max,label){if(typeof value!=='string'||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value))workSessionError(label);return value;}
function workSessionId(value){workSessionText(value,128,'mã người/công thức');if(!/^[-A-Za-z0-9_.:]+$/.test(value))workSessionError('mã người/công thức');return value;}
function workSessionKnownKeys(value,keys,label){if(!workSessionRecord(value)||Object.keys(value).some(key=>!keys.includes(key)))workSessionError(label);}
function workSessionPoints(points){
 if(!Array.isArray(points)||points.length<468||points.length>512)workSessionError('điểm mốc khuôn mặt');
 return points.map(point=>{
  workSessionKnownKeys(point,['x','y','z','visibility','presence'],'điểm mốc khuôn mặt');
  if(!workSessionFinite(point.x,-4,5)||!workSessionFinite(point.y,-4,5))workSessionError('tọa độ điểm mốc');
  const next={x:point.x,y:point.y};
  for(const key of ['z','visibility','presence'])if(point[key]!==undefined){if(!workSessionFinite(point[key],-10,10))workSessionError('tọa độ điểm mốc');next[key]=point[key];}
  return next;
 });
}
function workSessionRecipeRef(value){
 if(value===undefined||value===null)return null;
 workSessionKnownKeys(value,['id','name','signature'],'tên công thức trong phiên');
 return {id:workSessionId(value.id),name:workSessionText(value.name,160,'tên công thức'),signature:workSessionText(value.signature,512*1024,'dữ liệu công thức')};
}
function workSessionFace(input,base=null){
 if(!workSessionRecord(input))workSessionError('khuôn mặt');
 const id=workSessionId(input.id),raw=workSessionPoints(input.raw||base?.raw),landmarks=workSessionPoints(input.landmarks);
 if(raw.length!==landmarks.length)workSessionError('số điểm mốc gốc/đã chỉnh khác nhau');
 if(!workSessionRecord(input.settings))workSessionError('thông số makeup');
 // Validate all tool configs, including muted/inactive tools and authored strokes.
 const recipe=RAY_RECIPE_CODEC.createRecipeFromFace({settings:input.settings,layerList:Object.keys(TABS),layerOrder:input.layerOrder},{name:'Phiên chỉnh riêng'});
 const settings=RAY_RECIPE_CODEC.recipeToFaceSettings(recipe).settings;
 const validTypes=Object.keys(TABS),list=input.layerList===undefined?validTypes.filter(type=>JSON.stringify(settings[type])!==JSON.stringify(makeDefaults()[type])):input.layerList;
 if(!Array.isArray(list)||list.length>validTypes.length||list.some(type=>!validTypes.includes(type))||new Set(list).size!==list.length)workSessionError('danh sách lớp');
 const layerOrder=input.layerOrder??validTypes;
 if(!Array.isArray(layerOrder)||layerOrder.length>validTypes.length||layerOrder.some(type=>!validTypes.includes(type))||new Set(layerOrder).size!==layerOrder.length)workSessionError('thứ tự lớp');
 const geometry={...newGeometry()};
 if(input.geometry!==undefined){workSessionKnownKeys(input.geometry,['forehead','temples','aiAssist'],'viền trán/thái dương');Object.assign(geometry,input.geometry);}
 if(!workSessionFinite(geometry.forehead,0,160)||!workSessionFinite(geometry.temples,60,160)||typeof geometry.aiAssist!=='boolean')workSessionError('viền trán/thái dương');
 const skinEdits=input.skinEdits??[];
 if(!Array.isArray(skinEdits)||skinEdits.length>950)workSessionError('nét sửa mask');
 const edits=skinEdits.map(edit=>{
  workSessionKnownKeys(edit,['x','y','size','mode'],'nét sửa mask');
  if(!workSessionFinite(edit.x,0,1)||!workSessionFinite(edit.y,0,1)||!workSessionFinite(edit.size,2,22)||!['add','erase'].includes(edit.mode))workSessionError('nét sửa mask');
  return {x:edit.x,y:edit.y,size:edit.size,mode:edit.mode};
 });
 const regionEdits=input.regionEdits??{};if(!workSessionRecord(regionEdits)||Object.keys(regionEdits).length>128)workSessionError('viền kéo tay');
 const region={};for(const [key,edit]of Object.entries(regionEdits)){
  if(!/^\d{1,3}$/.test(key)||Number(key)>127)workSessionError('chỉ số viền kéo tay');workSessionKnownKeys(edit,['x','y'],'viền kéo tay');
  if(!workSessionFinite(edit.x,-.8,.8)||!workSessionFinite(edit.y,-.8,.8))workSessionError('viền kéo tay');region[key]={x:edit.x,y:edit.y};
 }
 let look=null;if(input.look?.id==='douyin_cat')input.look.id='asian_cat';if(input.look){workSessionKnownKeys(input.look,['id','strength'],'preset');if(!(Object.hasOwn(LOOKS,input.look.id)||input.look.id===ADVICE_LOOK_ID)||!workSessionFinite(input.look.strength,0,100))workSessionError('preset');look={id:input.look.id,strength:input.look.strength};}
 return {id,raw,landmarks,settings,layerOrder:normalizeLayerOrder(layerOrder),layerList:[...list],look,recipeRef:workSessionRecipeRef(input.recipeRef),layoutDraftName:workSessionText(input.layoutDraftName||'',160,'tên layout đang chỉnh'),stepSaves:validateStepSaves(input.stepSaves),skinEdits:edits,geometry,regionEdits:region,warning:workSessionText(input.warning||'',500,'cảnh báo nhận diện')};
}
function workSessionHistory(value,faces){
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>42)workSessionError('lịch sử chỉnh sửa');
 return value.map(snapshot=>{
  if(!Array.isArray(snapshot)||snapshot.length>faces.length)workSessionError('lịch sử chỉnh sửa');
  const seen=new Set();return snapshot.map(input=>{
   const base=faces.find(face=>face.id===input?.id);if(!base||seen.has(base.id))workSessionError('người trong lịch sử');seen.add(base.id);
   const entry=workSessionFace(input,base);delete entry.raw;delete entry.warning;return entry;
  });
 });
}
function validateWorkSegmentation(value){
 if(value===undefined||value===null)return null;
 workSessionKnownKeys(value,['width','height','face','body','all','protection'],'mặt nạ da AI');
 if(!Number.isInteger(value.width)||!Number.isInteger(value.height)||value.width<1||value.height<1||value.width>4096||value.height>4096||value.width*value.height>16777216)workSessionError('kích thước mặt nạ da AI');
 const next={width:value.width,height:value.height};
 for(const key of ['face','body','all','protection']){const blob=value[key];if(!(blob instanceof Blob)||!blob.size||blob.size>32*1024*1024||blob.type!=='image/png')workSessionError('mặt nạ da AI thiếu hoặc hỏng');next[key]=blob;}
 return next;
}
async function encodeWorkSegmentation(source){
 if(!source)return null;
 const result={width:source.width,height:source.height};
 await Promise.all(['face','body','all','protection'].map(async key=>{
  const canvas=source[key];if(!canvas||canvas.width!==source.width||canvas.height!==source.height||typeof canvas.toBlob!=='function')workSessionError('mặt nạ da AI không khớp');
  result[key]=await new Promise((resolve,reject)=>{try{canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Không mã hóa được mặt nạ da AI để lưu phiên.')),'image/png');}catch(error){reject(error);}});
 }));
 return validateWorkSegmentation(result);
}
async function decodeWorkSegmentation(value){
 const record=validateWorkSegmentation(value);if(!record)return null;
 const result={width:record.width,height:record.height};
 await Promise.all(['face','body','all','protection'].map(key=>new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(record[key]),image=new Image();let done=false;
  const finish=error=>{if(done)return;done=true;clearTimeout(timer);image.src='';URL.revokeObjectURL(url);error?reject(error):resolve();};
  const timer=setTimeout(()=>finish(new Error('Không đọc được mặt nạ da AI của phiên đã lưu.')),12000);
  image.onerror=()=>finish(new Error('Mặt nạ da AI của phiên đã lưu bị hỏng.'));
  image.onload=()=>{
   try{if(image.naturalWidth!==record.width||image.naturalHeight!==record.height)throw new Error('Kích thước mặt nạ da AI không khớp.');const canvas=newCanvas(record.width,record.height);canvas.getContext('2d').drawImage(image,0,0);result[key]=canvas;finish();}catch(error){finish(error);}
  };
  image.src=url;
 })));
 return result;
}
function validateWorkSession(input){
 if(!workSessionRecord(input)||input.kind!=='ray-makeup-work'||input.version!==1)workSessionError('định dạng/phiên bản');
 if(!(input.source instanceof Blob)||!input.source.size||input.source.size>300*1024*1024)workSessionError('ảnh gốc không có hoặc quá lớn');
 const width=input.width,height=input.height;if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>100000||height>100000||width*height>268435456)workSessionError('kích thước ảnh');
 if(!Array.isArray(input.faces)||input.faces.length>40)workSessionError('số khuôn mặt');
 const faces=input.faces.map(face=>workSessionFace(face));if(new Set(faces.map(face=>face.id)).size!==faces.length)workSessionError('mã người trùng');
 const selectedId=faces.some(face=>face.id===input.selectedId)?input.selectedId:faces[0]?.id??null;
 const view=input.view??{};if(!workSessionRecord(view))workSessionError('vị trí xem ảnh');
 const zoom=workSessionFinite(view.zoom,.5,16)?view.zoom:1;
 const savedAt=workSessionText(input.savedAt,40,'ngày lưu');if(!Number.isFinite(Date.parse(savedAt)))workSessionError('ngày lưu');
 const fileName=workSessionText(input.fileName||'ray-photo.png',240,'tên ảnh');
 return {kind:'ray-makeup-work',version:1,source:input.source,fileName,width,height,savedAt,faces,selectedId,segmentation:validateWorkSegmentation(input.segmentation),skinSegMessage:workSessionText(input.skinSegMessage||'Phiên này dùng viền mặt hình học.',1500,'thông tin mặt nạ da'),
  nextFaceId:Number.isInteger(input.nextFaceId)&&input.nextFaceId>0&&input.nextFaceId<1000000?input.nextFaceId:Math.max(1,...faces.map(face=>Number(face.id.match(/person-(\d+)$/)?.[1])||0))+1,
  tab:Object.hasOwn(TABS,input.tab)&&!HIDDEN_TOOLS.has(input.tab)?input.tab:'finish',side:['both','left','right'].includes(input.side)?input.side:'both',finishRegion:Object.hasOwn(UI_FINISH_REGIONS,input.finishRegion)?input.finishRegion:'face',
  view:{panel:['scan','layout','makeup'].includes(view.panel)?view.panel:'makeup',zoom,scrollLeft:workSessionFinite(view.scrollLeft,0,1000000)?view.scrollLeft:0,scrollTop:workSessionFinite(view.scrollTop,0,1000000)?view.scrollTop:0},
  undo:workSessionHistory(input.undo,faces),redo:workSessionHistory(input.redo,faces)};
}
function workSessionOpenDB(){
 return new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(new Error('Trình duyệt không hỗ trợ lưu phiên trên thiết bị.'));return;}
  let settled=false,request;const timer=setTimeout(()=>{settled=true;reject(new Error('Kho lưu phiên đang bị khóa hoặc không phản hồi.'));},8000);
  const fail=message=>{if(settled)return;settled=true;clearTimeout(timer);reject(new Error(message));};
  try{request=indexedDB.open(RAY_WORK_DB,1);}catch(error){clearTimeout(timer);reject(error);return;}
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(RAY_WORK_STORE))request.result.createObjectStore(RAY_WORK_STORE);};
  request.onblocked=()=>fail('Kho lưu phiên bị khóa. Đóng tab RAY cũ rồi thử lại.');
  request.onerror=()=>fail(request.error?.message||'Không mở được kho lưu phiên trên thiết bị.');
  request.onsuccess=()=>{if(settled){request.result.close();return;}settled=true;clearTimeout(timer);request.result.onversionchange=()=>request.result.close();resolve(request.result);};
 });
}
async function workSessionTransaction(mode,action,guard=()=>true){
 const db=await workSessionOpenDB();
 return new Promise((resolve,reject)=>{
  let done=false,result,transaction;
  const finish=(error)=>{if(done)return;done=true;clearTimeout(timer);db.close();error?reject(error):resolve(result);};
  const timer=setTimeout(()=>{try{transaction?.abort();}catch{}finish(new Error('Lưu phiên quá lâu. Phiên đã lưu trước đó được giữ nguyên.'));},12000);
  try{
   if(!guard())throw new Error('Ảnh đã đổi; không ghi đè phiên đang lưu.');
   transaction=db.transaction(RAY_WORK_STORE,mode);const store=transaction.objectStore(RAY_WORK_STORE);
   action(store,value=>{result=value;},()=>{if(!guard())transaction.abort();});
   transaction.oncomplete=()=>finish();transaction.onabort=()=>finish(transaction.error||new Error('Thao tác lưu phiên bị hủy. Phiên đã lưu trước đó được giữ nguyên.'));transaction.onerror=()=>{};
  }catch(error){try{transaction?.abort();}catch{}finish(error);}
 });
}
function workSessionDate(value){try{return new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(value));}catch{return '';}}
async function refreshWorkSessionAvailability(){
 try{
  const meta=await workSessionTransaction('readonly',(store,set)=>{const request=store.get('meta');request.onsuccess=()=>set(request.result);});
  workSessionStorageReady=true;workSessionAvailable=!!meta;workSessionMessage(meta?'Có phiên đã lưu · '+meta.fileName+' · '+workSessionDate(meta.savedAt):'Lưu ảnh gốc và các lớp trên thiết bị để mở lại chỉnh tiếp.');
 }catch(error){workSessionStorageReady=false;workSessionAvailable=false;workSessionMessage('Không truy cập được lưu phiên trên thiết bị. Công thức và lưu ảnh vẫn dùng được.');}
 updateActions();return workSessionAvailable;
}
async function saveWorkSession(){
 if(workSessionBusy||state.busy||state.loading||!state.img)return false;
 const sourceImage=state.img,generation=imageLoadGeneration,operation=++workSessionOperation;
 // The engine replaces these canvases as a group; it never paints into them.
 const maskSource=state.skinSeg?Object.fromEntries(['width','height','face','body','all','protection'].map(key=>[key,state.skinSeg[key]])):null;
 if(!(state.file instanceof Blob)){setStatus('Không còn dữ liệu ảnh gốc để lưu phiên. Hãy chọn lại ảnh gốc.',true);return false;}
 let record;
 try{record=validateWorkSession({kind:'ray-makeup-work',version:1,source:state.file,fileName:state.file.name||'ray-photo.png',width:state.width,height:state.height,savedAt:new Date().toISOString(),faces:deepCopy(state.faces),selectedId:state.selectedId,nextFaceId:state.nextFaceId,tab:state.tab,side:state.side,aiEnabled:state.aiEnabled,finishRegion:state.finishRegion,view:{zoom:state.zoom,scrollLeft:stage.scrollLeft,scrollTop:stage.scrollTop,panel:['scan','layout','makeup'].includes($('panelScroll').dataset.active)?$('panelScroll').dataset.active:'makeup'},segmentation:null,skinSegMessage:state.skinSegMessage,undo:deepCopy(state.undo),redo:deepCopy(state.redo)});}catch(error){setStatus('Không lưu được phiên: '+error.message,true);return false;}
 workSessionBusy=true;state.busy=true;updateActions();setStatus('Đang lưu ảnh gốc và các bước chỉnh trên thiết bị…');
 const guard=()=>operation===workSessionOperation&&sourceImage===state.img&&generation===imageLoadGeneration;
 try{
  record.segmentation=await encodeWorkSegmentation(maskSource);
  if(!guard())throw new Error('Ảnh đã đổi; không ghi đè phiên đang lưu.');
  await workSessionTransaction('readwrite',(store,set,check)=>{
   const request=store.put(record,'last');request.onsuccess=()=>{check();set(true);};store.put({fileName:record.fileName,savedAt:record.savedAt,width:record.width,height:record.height,people:record.faces.length},'meta');
  },guard);
  if(!guard())return false;
  workSessionStorageReady=true;workSessionAvailable=true;workSessionMessage('Đã lưu phiên · '+record.fileName+' · '+workSessionDate(record.savedAt));
  if(guard())setStatus('Đã lưu phiên trên thiết bị. Dùng “Mở phiên đã lưu” để quay lại ảnh gốc và chỉnh từng lớp.');return true;
 }catch(error){if(guard())setStatus('Không lưu được phiên: '+error.message+'. Phiên đã lưu trước đó được giữ nguyên.',true);return false;}
 finally{if(guard()){workSessionBusy=false;state.busy=false;updateActions();}}
}
async function workSessionProbeImage(blob){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(blob),image=new Image();let finished=false;
  const finish=(error)=>{if(finished)return;finished=true;clearTimeout(timer);const dimensions=[image.naturalWidth,image.naturalHeight];image.src='';URL.revokeObjectURL(url);error?reject(error):resolve(dimensions);};
  const timer=setTimeout(()=>finish(new Error('Không đọc được ảnh gốc của phiên đã lưu.')),20000);
  image.onload=()=>finish();image.onerror=()=>finish(new Error('Ảnh gốc của phiên đã lưu không đọc được.'));image.src=url;
 });
}
async function resumeWorkSession(){
 if(workSessionBusy||state.busy||state.loading)return false;
 const operation=++workSessionOperation,startGeneration=imageLoadGeneration;workSessionBusy=true;state.busy=true;updateActions();setStatus('Đang mở phiên đã lưu trên thiết bị…');let restoredImage=null;
 try{
  const saved=await workSessionTransaction('readonly',(store,set)=>{const request=store.get('last');request.onsuccess=()=>set(request.result);});
  if(!saved)throw new Error('Chưa có phiên đã lưu trên thiết bị này.');
  const record=validateWorkSession(saved),[[width,height],segmentation]=await Promise.all([workSessionProbeImage(record.source),decodeWorkSegmentation(record.segmentation)]);
  if(width!==record.width||height!==record.height)throw new Error('Ảnh gốc và kích thước lưu không khớp.');
  if(operation!==workSessionOperation||startGeneration!==imageLoadGeneration)throw new Error('Ảnh đã đổi; không thay ảnh vừa mở bằng phiên cũ.');
  const file=new File([record.source],record.fileName,{type:record.source.type||'image/png',lastModified:Date.parse(record.savedAt)});
  const loaded=await loadImage(file);
  if(!loaded||state.file!==file||operation!==workSessionOperation)throw new Error('Không mở được ảnh gốc của phiên đã lưu.');
  restoredImage=state.img;
  Object.assign(state,{faces:record.faces,nextFaceId:record.nextFaceId,selectedId:record.selectedId,tab:record.tab,side:record.side,finishRegion:record.finishRegion,undo:record.undo,redo:record.redo,zoom:record.view.zoom,compare:false,skinSeg:segmentation,skinSegMessage:record.skinSegMessage});
  hideRecognitionOverlays();for(const button of $('categoryTabs').querySelectorAll('.tab'))button.classList.toggle('active',button.dataset.tab===state.tab);
  if(state.zoom>1.25)ensurePreviewDetail();updateFit();renderFaces();renderControls();renderLooks();scheduleRender();updateActions();
  requestAnimationFrame(()=>{if(restoredImage===state.img){stage.scrollLeft=record.view.scrollLeft;stage.scrollTop=record.view.scrollTop;}});
  // Restore the exact captured masks. Rescan is the user's explicit way to update AI.
  hideRecognitionOverlays();renderControls();renderGuides();showPanel(record.view.panel||'makeup',{reset:true});scheduleRender();workSessionAvailable=true;workSessionStorageReady=true;workSessionMessage('Đang chỉnh tiếp phiên · '+record.fileName+' · '+workSessionDate(record.savedAt));setStatus('Đã mở lại ảnh gốc, các lớp và lịch sử chỉnh sửa. Có thể sửa tiếp rồi lưu ảnh mới.');return true;
 }catch(error){if(!restoredImage||restoredImage===state.img)setStatus('Không mở được phiên: '+error.message,true);return false;}
 finally{workSessionBusy=false;state.busy=false;updateActions();}
}
async function discardWorkSession(){
 if(workSessionBusy||state.busy||state.loading)return false;
 if(!confirm('Xóa phiên đã lưu trên thiết bị? Ảnh đang chỉnh và các công thức đã lưu vẫn được giữ.'))return false;
 workSessionBusy=true;updateActions();
 try{await workSessionTransaction('readwrite',(store)=>{store.delete('last');store.delete('meta');});workSessionAvailable=false;workSessionMessage('Đã xóa phiên lưu trên thiết bị. Ảnh đang chỉnh vẫn được giữ.');setStatus('Đã xóa phiên đã lưu; không đổi ảnh đang chỉnh.');return true;}
 catch(error){setStatus('Không xóa được phiên đã lưu: '+error.message,true);return false;}
 finally{workSessionBusy=false;updateActions();}
}
// END V4.5 LOCAL WORK SESSION

function openSaveImageDialog(){if(!state.img||state.busy||state.loading)return;$('saveImageName').value=(state.file?.name||'ray-photo').replace(/\.[^.]+$/,'')+'_MAKEUP';$('saveImageInfo').textContent='PNG · '+state.width+' × '+state.height+' px · Tất cả người và lớp đang bật';$('saveImageMessage').textContent='Ảnh PNG giữ nguyên kích thước nguồn. Sau khi lưu, bạn vẫn chỉnh tiếp được.';$('saveImageDialog').showModal();}
async function confirmSaveImage(){const ok=await exportOriginal($('saveImageName').value);$('saveImageMessage').textContent=ok?'Đã tạo ảnh PNG. Chọn vị trí lưu trong trình duyệt; Quay lại chỉnh sửa vẫn giữ ảnh gốc và mọi lớp.':'Chưa lưu được ảnh. '+$('statusText').textContent;$('saveImageMessage').classList.toggle('save-success',!!ok);}
// BEGIN V4.5 SAVED MAKEUP STEPS
// Step checkpoints are private project data. Shared layouts remain parameter-only.
let stepSavePending=false,stepSaveListKey='';
function stepSaveFail(message){throw new Error('Bước đã lưu không hợp lệ: '+message);}
function stepSaveRecord(value){return !!value&&typeof value==='object'&&!Array.isArray(value)&&[Object.prototype,null].includes(Object.getPrototypeOf(value));}
function stepSaveOnly(value,keys,label){if(!stepSaveRecord(value)||Object.keys(value).some(key=>!keys.includes(key)))stepSaveFail(label);}
function stepSaveNumber(value,min,max){return typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;}
function stepSaveDate(value){if(typeof value!=='string'||value.length>40||!/^\d{4}-\d{2}-\d{2}T/.test(value)||!Number.isFinite(Date.parse(value)))stepSaveFail('ngày lưu');return new Date(value).toISOString();}
function validateStepSaves(input){
 if(input===undefined||input===null)return {};
 if(!stepSaveRecord(input))stepSaveFail('danh sách bước');
 const types=Object.keys(TABS),keys=Object.keys(input);if(keys.length>types.length+1)stepSaveFail('quá nhiều bước');
 const result={};
 for(const key of keys){
  if(key!=='faceBorder'&&!Object.hasOwn(TABS,key))stepSaveFail('loại bước');
  const entry=input[key];
  if(key==='faceBorder'){
   stepSaveOnly(entry,['kind','geometry','skinEdits','regionEdits','savedAt'],'viền mặt');if(entry.kind!=='faceBorder')stepSaveFail('loại bước viền mặt');
   const geometry={...newGeometry()};stepSaveOnly(entry.geometry,['forehead','temples','aiAssist'],'hình học viền mặt');Object.assign(geometry,entry.geometry);
   if(!stepSaveNumber(geometry.forehead,0,160)||!stepSaveNumber(geometry.temples,60,160)||typeof geometry.aiAssist!=='boolean')stepSaveFail('hệ số viền mặt');
   if(!Array.isArray(entry.skinEdits)||entry.skinEdits.length>950)stepSaveFail('nét sửa mask');
   const skinEdits=entry.skinEdits.map(edit=>{
    stepSaveOnly(edit,['x','y','size','mode'],'nét sửa mask');if(!stepSaveNumber(edit.x,0,1)||!stepSaveNumber(edit.y,0,1)||!stepSaveNumber(edit.size,2,22)||!['add','erase'].includes(edit.mode))stepSaveFail('nét sửa mask');
    return {x:edit.x,y:edit.y,size:edit.size,mode:edit.mode};
   });
   if(!stepSaveRecord(entry.regionEdits)||Object.keys(entry.regionEdits).length>128)stepSaveFail('điểm viền mặt');
   const regionEdits={};for(const [index,point]of Object.entries(entry.regionEdits)){
    if(!/^\d{1,3}$/.test(index)||Number(index)>127)stepSaveFail('chỉ số điểm viền mặt');stepSaveOnly(point,['x','y'],'điểm viền mặt');if(!stepSaveNumber(point.x,-.8,.8)||!stepSaveNumber(point.y,-.8,.8))stepSaveFail('điểm viền mặt');regionEdits[index]={x:point.x,y:point.y};
   }
   result[key]={kind:'faceBorder',geometry,skinEdits,regionEdits,savedAt:stepSaveDate(entry.savedAt)};
  }else{
   stepSaveOnly(entry,['kind','config','present','orderIndex','savedAt'],'lớp makeup');if(entry.kind!=='tool'||typeof entry.present!=='boolean'||!Number.isInteger(entry.orderIndex)||entry.orderIndex<0||entry.orderIndex>=types.length)stepSaveFail('thông tin lớp makeup');
   const savedAt=stepSaveDate(entry.savedAt),recipe=RAY_RECIPE_CODEC.validateRecipe({kind:RAY_RECIPE_CODEC.KIND,version:RAY_RECIPE_CODEC.VERSION,id:'private-step-check',name:'Bước makeup riêng',createdAt:savedAt,updatedAt:savedAt,layers:[{type:key,config:entry.config}]});
   result[key]={kind:'tool',config:recipe.layers[0].config,present:entry.present,orderIndex:entry.orderIndex,savedAt};
  }
 }
 if(new Blob([JSON.stringify(result)]).size>2*1024*1024)stepSaveFail('dữ liệu vượt giới hạn');return result;
}
function stepSaveLabel(key){return key==='faceBorder'?'Viền mặt · Trán / Thái dương':TABS[key]?.title||'Bước makeup';}
function stepSaveTime(value){try{return new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(value));}catch{return '';}}
function stepSaveCanonical(value){if(Array.isArray(value))return value.map(stepSaveCanonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,stepSaveCanonical(value[key])]));return value;}
function stepSaveEqual(a,b){return JSON.stringify(stepSaveCanonical(a))===JSON.stringify(stepSaveCanonical(b));}
function captureStepSave(face,key){
 const savedAt=new Date().toISOString();ensureSettings(face);
 const entry=key==='faceBorder'?{kind:'faceBorder',geometry:deepCopy(face.geometry||newGeometry()),skinEdits:deepCopy(face.skinEdits||[]),regionEdits:deepCopy(face.regionEdits||{}),savedAt}:{kind:'tool',config:deepCopy(face.settings[key]),present:face.layerList.includes(key),orderIndex:faceLayerOrder(face).indexOf(key),savedAt};
 return validateStepSaves({[key]:entry})[key];
}
function stepSaveLocked(){return stepSavePending||workSessionBusy||state.busy||state.loading||!state.img;}
async function saveNamedStep(key){
 const face=selectedFace();if(!face||stepSaveLocked()||(key!=='faceBorder'&&!Object.hasOwn(TABS,key)))return false;
 const sourceImage=state.img,generation=imageLoadGeneration,current=()=>sourceImage===state.img&&generation===imageLoadGeneration;
 let oldPoints,entry;
 try{oldPoints=validateStepSaves(face.stepSaves);entry=captureStepSave(face,key);}catch(error){setStatus('Không lưu được bước: '+error.message,true);return false;}
 stepSavePending=true;face.stepSaves={...oldPoints,[key]:entry};renderStepSaves();let saved=false;
 try{saved=await saveWorkSession();}catch(error){if(current())setStatus('Không lưu được tiến trình: '+error.message,true);}
 if(!current())return false;
 if(!saved&&face.stepSaves?.[key]===entry)face.stepSaves=oldPoints;
 stepSavePending=false;renderStepSaves();
 if(saved)setStatus('Đã lưu bước '+stepSaveLabel(key)+' và tiến trình trên thiết bị. Có thể đóng trang rồi Mở phiên đã lưu; layout trong thư viện chỉ đổi khi bấm Cập nhật layout.');
 else setStatus('Chưa lưu được bước '+stepSaveLabel(key)+'. Mốc đã lưu trước đó vẫn được giữ. '+$('statusText').textContent,true);
 return saved;
}
function saveCurrentToolStep(){return saveNamedStep(state.tab);}
function saveFaceBorderStep(){return saveNamedStep('faceBorder');}
function restoreNamedStep(key){
 const face=selectedFace();if(!face||stepSaveLocked())return false;
 let point;try{point=validateStepSaves(face.stepSaves)[key];}catch(error){setStatus(error.message,true);return false;}
 if(!point){setStatus('Chưa có bản lưu cho bước này.',true);return false;}
 checkpoint();stopSurfaceBrush();
 if(key==='faceBorder'){face.geometry=deepCopy(point.geometry);face.skinEdits=deepCopy(point.skinEdits);face.regionEdits=deepCopy(point.regionEdits);}
 else{
  ensureSettings(face);face.settings[key]=deepCopy(point.config);face.layerList=face.layerList.filter(type=>type!==key);if(point.present)face.layerList.push(key);
  const order=faceLayerOrder(face).filter(type=>type!==key);order.splice(Math.min(point.orderIndex,order.length),0,key);face.layerOrder=order;face.look=null;
 }
 hideRecognitionOverlays();renderControls();renderLooks();scheduleRender();updateActions();
 setStatus('Đã quay lại bản lưu của bước '+stepSaveLabel(key)+'. Các bước khác được giữ; dùng Quay lại nếu muốn hủy lần khôi phục này.');return true;
}
function restoreCurrentToolStep(){return restoreNamedStep(state.tab);}
function restoreFaceBorderStep(){return restoreNamedStep('faceBorder');}
function goToSavedStep(key){
 const face=selectedFace();if(!face||stepSaveLocked()||!face.stepSaves?.[key])return;
 stopSurfaceBrush();if($('layerManagerDialog').open)$('layerManagerDialog').close();restoreNamedStep(key);if(key==='faceBorder')showPanel('scan',{reset:true});else editRecipeLayer(key);
 renderStepSaves();setStatus('Đã mở bản lưu của bước '+stepSaveLabel(key)+' với đúng thông số. Các bước khác được giữ; có thể Hoàn tác.');
}
function stepSaveHasChanges(face,key,point){
 if(!point)return false;
 if(key==='faceBorder')return !stepSaveEqual({geometry:face.geometry||newGeometry(),skinEdits:face.skinEdits||[],regionEdits:face.regionEdits||{}},{geometry:point.geometry,skinEdits:point.skinEdits,regionEdits:point.regionEdits});
 return !stepSaveEqual(face.settings[key],point.config)||face.layerList.includes(key)!==point.present||faceLayerOrder(face).indexOf(key)!==point.orderIndex;
}
function renderStepSaves(){
 const face=selectedFace(),points=face?.stepSaves||{},locked=!face||stepSaveLocked(),tool=state.tab,toolPoint=points[tool],facePoint=points.faceBorder;
 const setDisabled=(id,value)=>{const node=$(id);if(node)node.disabled=value;};
 setDisabled('btnSaveToolStep',locked);setDisabled('btnSaveStepImage',locked);setDisabled('btnRestoreToolStep',locked||!toolPoint);setDisabled('btnSaveFaceStep',locked);setDisabled('btnRestoreFaceStep',locked||!facePoint);
 const status=(key,point)=>!face?'Chọn người để lưu hoặc mở lại bước.':!point?'Chưa lưu bước này.':(stepSaveHasChanges(face,key,point)?'Đã chỉnh sau bản lưu · ':'Bản đang chỉnh trùng bản lưu · ')+stepSaveTime(point.savedAt);
 const toolStatus=$('toolStepSaveStatus'),faceStatus=$('faceStepSaveStatus');if(toolStatus)toolStatus.textContent=stepSavePending?'Đang lưu bước và tiến trình…':status(tool,toolPoint);if(faceStatus)faceStatus.textContent=stepSavePending?'Đang lưu bước và tiến trình…':status('faceBorder',facePoint);
 const list=$('savedStepsList');if(!list)return;
 const key=JSON.stringify([face?.id,tool,locked,Object.entries(points).map(([type,point])=>[type,point.savedAt])]);if(key===stepSaveListKey)return;stepSaveListKey=key;list.replaceChildren();
 const savedKeys=['faceBorder',...faceLayerOrder(face)].filter(type=>!HIDDEN_TOOLS.has(type)&&Object.hasOwn(points,type));
 if(!savedKeys.length){const empty=document.createElement('p');empty.className='control-caption';empty.textContent='Lưu bước để tạo mốc quay lại. Chọn một mốc để mở và khôi phục riêng thông số đã lưu của bước đó.';list.append(empty);return;}
 for(const type of savedKeys){const button=document.createElement('button');button.type='button';button.className='outline small'+(tool===type?' selected':'');button.dataset.savedStep=type;button.textContent=stepSaveLabel(type)+' · '+stepSaveTime(points[type].savedAt);button.disabled=locked;button.setAttribute('aria-label','Mở và khôi phục bước đã lưu: '+stepSaveLabel(type));button.addEventListener('click',()=>goToSavedStep(type));list.append(button);}
}
// END V4.5 SAVED MAKEUP STEPS

/* =============================================================
   UI wiring. No interaction changes live RAY PHOTO state or files.
   ============================================================= */
$('btnFinishMagic').addEventListener('click',()=>applyFinishMagic());
// V4.31: one obvious way back. Removes the whole Finish Skin (toàn mặt + mọi vùng phối riêng).
$('btnFinishOff').addEventListener('click',()=>{const f=selectedFace();if(!f)return;checkpoint();f.settings.finish=skinFinishDefaults();state.finishRegion='face';f.layerList=(f.layerList||[]).filter(tab=>tab!=='finish');renderControls();renderLooks();scheduleRender();setStatus('Đã bỏ Finish Skin: da trở về như trước khi phủ. Bấm Hoàn tác nếu muốn lấy lại.');});
$('btnHarmonizeSkin').addEventListener('click',()=>{const f=selectedFace();if(!f||!skinHarmonyGeometry(f).available)return;checkpoint();const cfg=ensureSettings(f).finish,was=layerEnabled(f.settings,'finish'),on=cfg.enabled!==false&&cfg.harmonize>0;cfg.enabled=true;cfg.harmonize=on?0:65;recordLayerActivation(f,'finish',was);renderControls();renderLooks();scheduleRender();setStatus(cfg.harmonize?'Đã dung hòa cổ, vai và da lộ theo makeup. Kéo Mức dung hòa hoặc bấm lại để tắt.':'Đã tắt dung hòa; giữ nguyên lớp makeup trên mặt.');});
let skinHarmonyDragging=false;
$('skinHarmonyStrength').addEventListener('pointerdown',()=>{checkpoint();skinHarmonyDragging=true;});
for(const event of ['pointerup','pointercancel','blur'])$('skinHarmonyStrength').addEventListener(event,()=>{skinHarmonyDragging=false;});
$('skinHarmonyStrength').addEventListener('input',event=>{const f=selectedFace();if(!f)return;if(!skinHarmonyDragging)checkpoint();const was=layerEnabled(f.settings,'finish');f.settings.finish.enabled=true;f.settings.finish.harmonize=Number(event.target.value);recordLayerActivation(f,'finish',was);renderSkinHarmonyControls();renderLooks();scheduleRender();});
$('btnLookReset').addEventListener('click',resetLookEdits);$('btnLookRemove').addEventListener('click',removeLook);
$('lookList').addEventListener('click',e=>{const b=e.target.closest('[data-look]');if(!b||b.disabled)return;applyLook(b.dataset.look);});
let lookStrengthDragging=false;
// V4.71 blend slider next to the look strength: changes only the final blend pass, nothing is rebuilt
let lookBlendDragging=false;
$('lookBlend').addEventListener('pointerdown',()=>{if(selectedFace()){checkpoint();lookBlendDragging=true;}});
$('lookBlend').addEventListener('pointerup',()=>{lookBlendDragging=false;});
$('lookBlend').addEventListener('input',e=>{const f=selectedFace();if(!f)return;if(!lookBlendDragging)checkpoint();const v=clamp(Math.round(Number(e.target.value)||0),0,100);ensureSettings(f).finish.blend=v;f.blendPref=v;BLEND_PREF=v;try{localStorage.setItem('ray.blend',String(v));}catch(err){}$('lookBlendValue').textContent=v+'%';syncLookTuneSummary();scheduleRender();});
function syncMarkFadeUI(f){const el=$('lookMarkFade');if(!el)return;const C=f?.settings?.concealer,v=C&&C.enabled!==false?Math.round(Number(C.markFade)||0):0;el.disabled=!f;el.value=v;$('lookMarkFadeValue').textContent=f?(v>0?v+'%':'Tắt'):'—';}
function syncBlemishSmoothUI(f){const el=$('lookBlemishSmooth');if(!el)return;const C=f?.settings?.concealer,v=C&&C.enabled!==false?Math.round(Number(C.blemishSmooth)||0):0;el.disabled=!f;el.value=v;$('lookBlemishSmoothValue').textContent=f?(v>0?v+'%':'Tắt'):'—';}
let lookBlemishSmoothDragging=false;
$('lookBlemishSmooth').addEventListener('pointerdown',()=>{if(selectedFace()){checkpoint();lookBlemishSmoothDragging=true;}});
$('lookBlemishSmooth').addEventListener('pointerup',()=>{lookBlemishSmoothDragging=false;});
$('lookBlemishSmooth').addEventListener('input',e=>{const f=selectedFace();if(!f)return;if(!lookBlemishSmoothDragging)checkpoint();const v=clamp(Math.round(Number(e.target.value)||0),0,100);const was=layerEnabled(f.settings,'concealer');applyBlemishSmooth(f,v);f.blemishSmoothPref=v;recordLayerActivation(f,'concealer',was);if(was!==layerEnabled(f.settings,'concealer'))renderLayerStrip();if(state.tab==='concealer')renderControls();syncBlemishSmoothUI(f);scheduleRender();});
let lookMarkFadeDragging=false;
$('lookMarkFade').addEventListener('pointerdown',()=>{if(selectedFace()){checkpoint();lookMarkFadeDragging=true;}});
$('lookMarkFade').addEventListener('pointerup',()=>{lookMarkFadeDragging=false;});
$('lookMarkFade').addEventListener('input',e=>{const f=selectedFace();if(!f)return;if(!lookMarkFadeDragging)checkpoint();const v=clamp(Math.round(Number(e.target.value)||0),0,100);const was=layerEnabled(f.settings,'concealer');applyMarkFade(f,v);f.markFadePref=v;recordLayerActivation(f,'concealer',was);if(was!==layerEnabled(f.settings,'concealer'))renderLayerStrip();if(state.tab==='concealer')renderControls();syncMarkFadeUI(f);syncLookTuneSummary();scheduleRender();});
// V4.85 "Bóng loáng": switch on and drag; the amount stays with this person for every look (and the AI makeup)
function syncLookTuneSummary(){const el=$('lookTuneSummary');if(!el)return;const f=selectedFace();if(!f){el.textContent='Hoà trộn · Bóng loáng · AI';return;}const g=f.settings?.gloss,v=g&&g.enabled!==false?Math.round(Number(g.glossy)||0):0;const mf=f.settings?.concealer?.enabled!==false?Math.round(Number(f.settings?.concealer?.markFade)||0):0;el.textContent='Hoà trộn '+Math.round(Number(f.settings?.finish?.blend??BLEND_PREF))+'% · Mờ thâm '+(mf>0?mf+'%':'tắt')+' · Bóng '+(v>0?v+'%':'tắt')+(g&&g.enabled!==false&&g.glossyLips==='matte'?' · môi lì':'');}
function setLookTuneOpen(open,save=true){const d=$('lookTune'),h=$('lookTuneHead');if(!d||!h)return;d.classList.toggle('closed',!open);h.setAttribute('aria-expanded',String(open));if(save)try{localStorage.setItem('ray.lookTune',open?'1':'0');}catch(e){}}
{let saved=null;try{saved=localStorage.getItem('ray.lookTune');}catch(e){}setLookTuneOpen(saved!=='0',false);$('lookTuneHead')?.addEventListener('click',()=>setLookTuneOpen($('lookTune').classList.contains('closed')));}
function syncGlossyParts(f){const g=f?.settings?.gloss;
 for(const b of document.querySelectorAll('#glossyParts .gp-chip')){b.disabled=!f;b.setAttribute('aria-pressed',String(!!g&&glossyPart(g,b.dataset.part)>0));}
 const lips=g?glossyPart(g,'glossyLips'):'jelly';for(const b of document.querySelectorAll('.glossy-lips button')){b.disabled=!f;b.setAttribute('aria-checked',String(b.dataset.lips===lips));}
 for(const k of ['glossySkin','glossyGlitter','glossyEyes','glossyHalo']){const r=$('gp_'+k);if(!r)continue;const v=g?Math.round(glossyPart(g,k)*100):100;r.disabled=!f;if(document.activeElement!==r)r.value=v;$('gpv_'+k).textContent=v+'%';}}
// V4.88 one part of the glossy finish (and the person's choice is remembered for the next look)
function setGlossyPart(f,k,v){const g=ensureSettings(f).gloss,was=layerEnabled(f.settings,'gloss');g[k]=v;g.enabled=true;f.glossyParts={...(f.glossyParts||{}),[k]:v};
 if(f.lookEdits)delete f.lookEdits['gloss|_|'+k];recordLayerActivation(f,'gloss',was);if(was!==layerEnabled(f.settings,'gloss'))renderLayerStrip();if(state.tab==='gloss')renderControls();}
function syncAegyoLookUI(f){for(const [id,k] of [['lookAegyoFold','aegyoFoldOn'],['lookAegyoGlitter','aegyoGlitterOn']]){const el=$(id);if(!el)continue;el.disabled=!f;el.checked=!f||f[k]!==false;}}
function syncGlossyUI(f){syncAegyoLookUI(f);const on=$('lookGlossyOn'),sl=$('lookGlossy'),out=$('lookGlossyValue');if(!on||!sl)return;const g=f?.settings?.gloss,v=g&&g.enabled!==false?Math.round(Number(g.glossy)||0):0;on.disabled=!f;on.checked=v>0;sl.disabled=!f;sl.value=v;out.textContent=v>0?v+'%':'Tắt';syncGlossyParts(f);syncLookTuneSummary();}
function setGlossy(f,v){const g=ensureSettings(f).gloss,was=layerEnabled(f.settings,'gloss');g.glossy=v;g.bloom=Math.round(v*GLOSSY_BLOOM_RATIO);if(v>0)g.enabled=true;f.glossyPref=v;if(v>0)f.glossyLast=v;
 if(f.lookEdits){delete f.lookEdits['gloss|_|glossy'];delete f.lookEdits['gloss|_|bloom'];}recordLayerActivation(f,'gloss',was);if(was!==layerEnabled(f.settings,'gloss'))renderLayerStrip();if(state.tab==='gloss')renderControls();}
$('glossyParts').addEventListener('click',e=>{const b=e.target.closest('.gp-chip');const f=selectedFace();if(!b||!f)return;checkpoint();const k=b.dataset.part,g=ensureSettings(f).gloss,cur=Math.round(glossyPart(g,k)*100);f.glossyPartLast=f.glossyPartLast||{};
 if(cur>0){f.glossyPartLast[k]=cur;setGlossyPart(f,k,0);}else{setGlossyPart(f,k,f.glossyPartLast[k]||100);if(!(Number(g.glossy)>0))setGlossy(f,f.glossyLast||60);}
 syncGlossyUI(f);scheduleRender();setStatus((cur>0?'Đã tắt ':'Đã bật ')+b.textContent.replace(/^✓\s*/,'')+' trong Bóng loáng. Lựa chọn này giữ nguyên khi đổi look.');});
document.querySelector('.glossy-lips').addEventListener('click',e=>{const b=e.target.closest('button[data-lips]');const f=selectedFace();if(!b||!f)return;checkpoint();setGlossyPart(f,'glossyLips',b.dataset.lips);syncGlossyUI(f);scheduleRender();
 setStatus({jelly:'Môi thạch bóng: thêm lớp bóng trong lên son.',keep:'Giữ son: môi giữ đúng chất son của look, Bóng loáng không phủ lên môi.',matte:'Môi lì: son vẽ chất lì, không bóng – da vẫn bóng nếu đang bật Bóng loáng.'}[b.dataset.lips]+' Lựa chọn này giữ nguyên khi đổi look.');});
$('glossyMoreBtn').addEventListener('click',()=>{const open=$('glossyMore').hidden;$('glossyMore').hidden=!open;$('glossyMoreBtn').setAttribute('aria-expanded',String(open));});
for(const k of ['glossySkin','glossyGlitter','glossyEyes','glossyHalo']){const r=$('gp_'+k);let drag=false;
 r.addEventListener('pointerdown',()=>{if(selectedFace()){checkpoint();drag=true;}});r.addEventListener('pointerup',()=>{drag=false;});
 r.addEventListener('input',()=>{const f=selectedFace();if(!f)return;if(!drag)checkpoint();const v=clamp(Math.round(Number(r.value)||0),0,100);setGlossyPart(f,k,v);if(v>0&&!(Number(f.settings.gloss.glossy)>0))setGlossy(f,f.glossyLast||60);syncGlossyUI(f);scheduleRender();});}
let lookGlossyDragging=false;
$('lookGlossy').addEventListener('pointerdown',()=>{if(selectedFace()){checkpoint();lookGlossyDragging=true;}});
$('lookGlossy').addEventListener('pointerup',()=>{lookGlossyDragging=false;});
$('lookGlossy').addEventListener('input',e=>{const f=selectedFace();if(!f)return;if(!lookGlossyDragging)checkpoint();setGlossy(f,clamp(Math.round(Number(e.target.value)||0),0,100));syncGlossyUI(f);scheduleRender();});
$('lookGlossyOn').addEventListener('change',e=>{const f=selectedFace();if(!f)return;checkpoint();setGlossy(f,e.target.checked?(f.glossyLast||60):0);syncGlossyUI(f);scheduleRender();setStatus(e.target.checked?'Bóng loáng: chấm sáng ở đầu mũi, gò má, cằm; má nhũ; môi thạch; mắt long lanh và hào quang mềm. Kéo thanh để chỉnh.':'Đã tắt Bóng loáng.');});
$('aiFitLooks').checked=AI_FIT_LOOKS;
$('aiFitLooks').addEventListener('change',e=>{AI_FIT_LOOKS=e.target.checked;try{localStorage.setItem('ray.aiFitLooks',AI_FIT_LOOKS?'1':'0');}catch(err){}const f=selectedFace();if(f?.look&&f.look.id!==ADVICE_LOOK_ID)applyLook(f.look.id,f.look.strength);});
for(const [id,k,label] of [['lookAegyoFold','aegyoFoldOn','nếp nâu bọng mắt'],['lookAegyoGlitter','aegyoGlitterOn','nhũ bọng mắt']])$(id).addEventListener('change',e=>{const f=selectedFace();if(!f)return;checkpoint();f[k]=e.target.checked;scheduleRender();setStatus((e.target.checked?'Đã bật ':'Đã tắt ')+label+'.');});
$('masterStrength').addEventListener('input',e=>{state.master=clamp(Math.round(Number(e.target.value)||0),0,100);$('masterStrengthValue').textContent=state.master+'%';scheduleRender();});
$('lookStrength').addEventListener('pointerdown',()=>{if(selectedFace()?.look){checkpoint();lookStrengthDragging=true;}});
$('lookStrength').addEventListener('pointerup',()=>{lookStrengthDragging=false;});
$('lookStrength').addEventListener('input',e=>{
 const f=selectedFace();if(!f?.look)return;
 if(!lookStrengthDragging)checkpoint();
 if(f.look.id===ADVICE_LOOK_ID)applyFaceAdvice(Number(e.target.value),false);else applyLook(f.look.id,Number(e.target.value),false);
});
$('btnClearGuides').addEventListener('click',()=>{
 state.showGuides=!state.showGuides;$('showGuides').checked=state.showGuides;
 $('btnClearGuides').textContent=state.showGuides?'Ẩn đường viền':'Hiện đường viền';if(!state.showGuides){hideRecognitionOverlays();renderControls();}renderGuides();
});
$('upload').addEventListener('change',e=>{const file=e.target.files?.[0];if(file)loadImage(file);e.target.value='';});
$('btnScan').addEventListener('click',detectFaces);setTimeout(warmUpModels,2500);$('btnExport').addEventListener('click',()=>exportOriginal());
$('btnOpenFinish').addEventListener('click',()=>{if(selectedFace()){state.finishRegion='face';$('categoryTabs').querySelector('[data-tab="finish"]').click()}});
$('btnOpenAge').addEventListener('click',()=>{if(selectedFace())$('categoryTabs').querySelector('[data-tab="age"]').click()});
$('btnEditRegion').addEventListener('click',()=>{if(!selectedFace())return;rememberToolView();state.tab='skin';state.skinBrushMode='outline';setMaskEditing(true);showPanel('scan');$('faceBorderSection').scrollIntoView({block:'start'});});
$('showGuides').addEventListener('change',e=>{state.showGuides=e.target.checked;if(!state.showGuides){hideRecognitionOverlays();renderControls();}$('btnClearGuides').textContent=state.showGuides?'Ẩn đường viền':'Hiện đường viền';renderGuides();});
$('manualMode').addEventListener('change',e=>{state.manual=e.target.checked;if(state.manual){state.surfaceBrush=false;if(isMaskTab()){state.showSkinMask=true;state.skinBrush=true;applyToolGuides();}else{state.showGuides=true;$('showGuides').checked=true;$('btnClearGuides').textContent='Ẩn đường viền';}}else{hideRecognitionOverlays();}renderControls();renderGuides();});
$('categoryTabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)selectTool(b.dataset.tab);});
// V4.25: one-tap entry to the free brush.
$('btnPaintBrush').addEventListener('click',()=>{const f=selectedFace();if(!f){setStatus('Nhận diện mặt trước khi dùng bút vẽ.',true);return;}
 selectTool('beautymarks');const cfg=ensureSettings(f).beautymarks;if(!cfg.marks.length&&!PAINT_KINDS[cfg.style])Object.assign(cfg,{style:'lipstick',color:'#b3262f',size:1.6,opacity:80,softness:55});
 state.surfaceBrush=false;state.skinBrush=false;state.manual=false;hideRecognitionOverlays();state.beautyMarkBrush=true;renderControls();setStatus('Bút vẽ đang bật: chạm và kéo trên mặt để vẽ. Đổi loại bút, màu, cỡ ở bảng bên; Bút Xóa bỏ nét đã vẽ.');});
$('btnToolPicker').addEventListener('click',()=>$('toolPickerDialog').showModal());
$('btnToolDetail').addEventListener('click',()=>setToolDetail(!document.body.classList.contains('tool-detailed')));
$('btnLayerManager').addEventListener('click',()=>showPanel('steps',{reset:true}));
$('sideSelect').addEventListener('click',e=>{const btn=e.target.closest('[data-side]');if(!btn)return;state.side=btn.dataset.side;renderControls();});
$('btnRecommendedOrder').addEventListener('click',recommendedLayerOrder);
$('btnResetTool').addEventListener('click',resetCurrentTool);$('btnResetFace').addEventListener('click',resetCurrentFace);
$('btnUndo').addEventListener('click',undo);$('btnRedo').addEventListener('click',redo);
$('btnFocusFace').addEventListener('click',()=>{if(state.zoom>1.05){$('zoomReset').click();}else focusSelectedFace();requestAnimationFrame(syncFocusButton);});/* V5.81 one button: close-up on the face ↔ the whole photo */$('zoomIn').addEventListener('click',()=>setZoom(state.zoom*1.25));$('zoomOut').addEventListener('click',()=>setZoom(state.zoom/1.25));$('zoomReset').addEventListener('click',()=>{setZoom(1);stage.scrollLeft=0;stage.scrollTop=0;});
$('btnCompare').addEventListener('pointerdown',e=>{if(!state.img)return;state.compare=true;comparePointer=e.pointerId;$('btnCompare').setPointerCapture(e.pointerId);scheduleRender();});
const releaseCompare=()=>{if(!state.compare)return;state.compare=false;comparePointer=null;scheduleRender();};
$('btnCompare').addEventListener('pointerup',releaseCompare);$('btnCompare').addEventListener('pointercancel',releaseCompare);$('btnCompare').addEventListener('lostpointercapture',releaseCompare);
$('btnCompare').addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();state.compare=true;scheduleRender();}});
$('btnCompare').addEventListener('keyup',e=>{if(e.code==='Space'){e.preventDefault();releaseCompare();}});
guide.addEventListener('pointerdown',startGuidePointer);guide.addEventListener('pointermove',moveGuidePointer);guide.addEventListener('pointerup',endGuidePointer);guide.addEventListener('pointercancel',endGuidePointer);
window.addEventListener('resize',()=>{if(state.img)updateFit();});
/* ===== V4.12 Focus · Bố cục app: bảng chỉnh cố định + thanh điều hướng; khung ảnh luôn giữ nguyên khi áp bước ===== */
const PANEL_TITLES={scan:'Nhận diện & viền mặt',layout:'Layout',makeup:'Makeup',steps:'Các bước',save:'Lưu'};
function setSheetCollapsed(collapsed){document.body.classList.toggle('sheet-collapsed',!!collapsed);const b=$('btnSheetToggle');b.setAttribute('aria-expanded',String(!collapsed));b.setAttribute('aria-label',collapsed?'Mở bảng chỉnh':'Thu gọn bảng chỉnh');$('sheetToggleLabel').textContent=collapsed?'Mở bảng chỉnh':'Thu gọn';}
function syncAppViewport(){const v=window.visualViewport;if(v&&Math.abs(v.scale-1)>.02)return;document.documentElement.style.setProperty('--app-height',Math.round(v?.height||innerHeight)+'px');}
syncAppViewport();window.addEventListener('resize',syncAppViewport);window.visualViewport?.addEventListener('resize',syncAppViewport);
$('btnSheetSize').addEventListener('click',()=>{const on=!document.body.classList.contains('sheet-expanded');document.body.classList.toggle('sheet-expanded',on);$('btnSheetSize').setAttribute('aria-pressed',String(on));$('btnSheetSize').textContent=on?'Vừa khung':'Mở rộng';setSheetCollapsed(false);});
function scrollToFinishSection(section){const box=$('panelScroll'),target=$(section==='look'?'fin-status':section==='harmony'?'skinHarmonySection':'fin-'+section);if(!target)return;box.scrollTop+=target.getBoundingClientRect().top-box.getBoundingClientRect().top-12;syncFinishSection();}
function syncFinishSection(){if(state.tab!=='finish')return;const box=$('panelScroll'),buttons=[...$('controls').querySelectorAll('[data-finish-section]')],edge=box.getBoundingClientRect().top+28;let active=buttons[0];for(const b of buttons){const card=$(b.dataset.finishSection==='harmony'?'skinHarmonySection':'fin-'+b.dataset.finishSection);if(card&&card.getBoundingClientRect().top<=edge)active=b;}for(const b of buttons){const on=b===active;b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current');}}
$('panelScroll').addEventListener('scroll',syncFinishSection,{passive:true});
// On portrait phones and short windows, quick choices and detailed actions scroll with
// the sliders. Only the group and person rows stay above the controls.
{const dock=$('toolDock'),quick=$('quickTools'),mq=window.matchMedia('(max-width:760px) and (min-height:561px), (max-height:560px)'),moves=[quick,dock].map(node=>{
 const marker=document.createComment('makeup-tool-home');node.before(marker);return{node,marker};
});
 const place=()=>{const box=$('panelScroll');
  if(mq.matches){for(const {node}of [...moves].reverse())if(node.parentNode!==box)box.prepend(node);dock.classList.add('dock-inline');quick.classList.add('quick-tools-inline');}
  else{for(const {node,marker}of moves)if(node.parentNode!==marker.parentNode)marker.after(node);dock.classList.remove('dock-inline');quick.classList.remove('quick-tools-inline');}
 };
 place();mq.addEventListener?mq.addEventListener('change',place):mq.addListener(place);}
// V5.80 SLIDE TO SEE THE TOOLS (phone): scrolling down inside the panel lifts it so the sliders are in view; back at the
// top the photo gets its full size again. Only while the panel is at its normal size (not "Mở rộng" / collapsed).
// RAY v131: chỉ người dùng tự cuộn mới nâng bảng. Lab tự cuộn tới mục AI khi mở ảnh và sau khi nhận diện mặt; trước đây
// lần cuộn tự động đó cũng nâng bảng nên ảnh co lại còn một ô nhỏ. Nay ảnh giữ khung lớn cho tới khi bạn tự kéo bảng.
{const box=$('panelScroll');let lastTop=0,changedAt=0,userAt=-Infinity;const small=()=>window.matchMedia('(max-width:760px)').matches&&!window.matchMedia('(max-height:560px)').matches;
 for(const type of ['touchstart','touchmove','wheel','pointerdown','keydown'])box.addEventListener(type,()=>{userAt=performance.now();},{passive:true});
 box.addEventListener('scroll',()=>{const t=box.scrollTop,now=performance.now(),on=document.body.classList.contains('sheet-auto');
  // RAY v133: trong RAY không tự nâng bảng khi cuộn; ảnh luôn giữ khung lớn, muốn bảng to thì bấm Mở rộng.
  if(!small()||document.body.classList.contains('ray-embed')||document.body.classList.contains('sheet-expanded')||document.body.classList.contains('sheet-collapsed')){if(on)document.body.classList.remove('sheet-auto');lastTop=t;return;}
  if(now-changedAt<380){lastTop=t;return;}
  if(!on&&t>28&&t>lastTop&&now-userAt<1500){document.body.classList.add('sheet-auto');changedAt=now;}
  else if(on&&t<=2&&t<lastTop&&box.scrollHeight>box.clientHeight+40){document.body.classList.remove('sheet-auto');changedAt=now;}
  lastTop=t;},{passive:true});}
function showPanel(name,opts={}){if(name==='border')name='scan';if(name==='light'){selectTool('autolight');return;}if(!PANEL_TITLES[name])return;if($('panelScroll').dataset.active==='makeup'&&name!=='makeup')rememberToolView();if(name==='makeup')lastMakeupTool=state.tab;if(name==='steps'){$('layerDetails').open=true;renderLayerStrip();}if(name==='save')renderWorkflowSave();const box=$('panelScroll'),changed=box.dataset.active!==name;box.dataset.active=name;document.body.dataset.panel=name;if(changed){document.body.classList.remove('sheet-auto');}if(changed||opts.reset)box.scrollTop=0;document.querySelector('.settings-panel').dataset.active=name;for(const id of ['toolDock','quickTools','toolGroups'])$(id).hidden=name!=='makeup';for(const b of document.querySelectorAll('#panelNav [data-panel]')){const on=b.dataset.panel===name;b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}if(opts.open!==false)setSheetCollapsed(false);}
$('panelNav').addEventListener('click',e=>{const b=e.target.closest('[data-panel]');if(!b)return;if(b.dataset.panel==='makeup'){if($('panelScroll').dataset.active==='scan')hideRecognitionOverlays();selectTool(lastMakeupTool);}else showPanel(b.dataset.panel);});
{const head=document.querySelector('.sheet-head');let y0=null;head.addEventListener('pointerdown',e=>{if(!e.target.closest('button,.people-strip'))y0=e.clientY;});head.addEventListener('pointerup',e=>{if(y0==null)return;const dy=e.clientY-y0;y0=null;if(matchMedia('(min-width:761px)').matches)return;if(dy>18)setSheetCollapsed(true);else if(dy<-18)setSheetCollapsed(false);});head.addEventListener('pointercancel',()=>{y0=null;});const tb=$('btnSheetToggle');let tapAt=0;const flip=()=>setSheetCollapsed(!document.body.classList.contains('sheet-collapsed'));
 tb.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')return;const r=tb.getBoundingClientRect();if(e.clientX<r.left-8||e.clientX>r.right+8||e.clientY<r.top-8||e.clientY>r.bottom+8)return;tapAt=Date.now();flip();});
 tb.addEventListener('click',()=>{if(Date.now()-tapAt<700)return;flip();});}
$('btnOpenAutoLight').addEventListener('click',()=>{if(selectedFace())showPanel('makeup',{reset:true});});
if('ResizeObserver' in window){let fitFrame=0;new ResizeObserver(()=>{cancelAnimationFrame(fitFrame);fitFrame=requestAnimationFrame(()=>{if(state.img)updateFit();});}).observe(stage);}
$('statusText').addEventListener('click',()=>$('statusLine').classList.toggle('open'));
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#statusLine'))$('statusLine').classList.remove('open');});
$('btnHelp').addEventListener('click',()=>{closeMoreMenu();$('helpDialog').showModal();});
// V5.78 "⋯" menu: zoom, fit, close-up on the face and help, out of the way of the photo
function closeMoreMenu(){$('moreMenu').hidden=true;$('btnMore').setAttribute('aria-expanded','false');}
$('btnMore').addEventListener('click',e=>{e.stopPropagation();const open=$('moreMenu').hidden;$('moreMenu').hidden=!open;$('btnMore').setAttribute('aria-expanded',String(open));if(open)$('moreVersion').textContent=$('appVersion').textContent;});
document.addEventListener('click',e=>{if(!$('moreMenu').hidden&&!e.target.closest('#moreMenu,#btnMore'))closeMoreMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('moreMenu').hidden)closeMoreMenu();});
for(const id of ['zoomReset'])$(id).addEventListener('click',()=>{closeMoreMenu();requestAnimationFrame(syncFocusButton);});
function syncFocusButton(){const b=$('btnFocusFace');if(!b)return;const on=state.zoom>1.05;b.textContent=on?'Toàn ảnh':'Cận mặt';b.setAttribute('aria-pressed',String(on));b.classList.toggle('on',on);}
/* =============================================================
   V5.78 RAY PHOTO INTEGRATION – Makeup Lab as the "Makeup" screen of Ray Photo
   • Open it in a full-screen iframe:  <iframe src=".../nang-cap-make-up-Ray/?embed=1" allow="clipboard-write"></iframe>
     (inside any iframe the embed mode turns on by itself; ?embed=1 forces it)
   • Ray Photo → Lab:  frame.contentWindow.postMessage({type:'ray-makeup:open', image, name}, '*')
       image = Blob / File / data:URL / ImageBitmap / <canvas> / <img>; name = file name (optional)
   • Lab → Ray Photo:  {type:'ray-makeup:ready', version}   when the Lab is loaded
                       {type:'ray-makeup:done', blob, name, width, height}   on "✓ Xong" (PNG, full original size)
                       {type:'ray-makeup:cancel'}            on "‹"
   • Same site (both on github.io of the same account): frame.contentWindow.RayMakeup.open(image[,name]),
     .exportBlob(type='image/png',quality) → Promise<Blob>, .hasImage(), .version()
   The photo never leaves the browser; it only goes back to the window that opened the Lab.
   ============================================================= */
const RAY_EMBED=(()=>{try{return new URLSearchParams(location.search).has('embed')||window.parent!==window;}catch(e){return true;}})();
async function renderResultBlob(type='image/png',quality=.95){
 if(!state.img)throw new Error('Chưa có ảnh.');if(state.segPromise){try{await state.segPromise;}catch(e){}}
 const out=newCanvas(state.width,state.height),oc=out.getContext('2d',{willReadFrequently:true});if(!oc)throw new Error('Thiết bị không cấp được canvas xuất ảnh.');oc.drawImage(state.img,0,0,state.width,state.height);renderMakeup(oc,state.width,state.height);
 return await new Promise((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(new Error('Không tạo được ảnh. Có thể thiếu bộ nhớ.')),type,quality));
}
async function rayOpenImage(src,name){
 let blob=null;
 if(src instanceof Blob)blob=src;
 else if(typeof src==='string')blob=await (await fetch(src)).blob();
 else if(src&&typeof src==='object'&&('width' in src||'naturalWidth' in src)){const w=src.naturalWidth||src.width,h=src.naturalHeight||src.height,c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(src,0,0);blob=await new Promise(r=>c.toBlob(r,'image/png'));}
 if(!blob)throw new Error('Không đọc được ảnh.');
 const type=blob.type&&blob.type.startsWith('image/')?blob.type:'image/png',file=blob instanceof File&&blob.name?blob:new File([blob],name||('ray-photo.'+((type.split('/')[1]||'png').replace('jpeg','jpg'))),{type});
 await loadImage(file);return true;
}
window.RayMakeup={get embedded(){return RAY_EMBED;},version:()=>$('appVersion').textContent,open:rayOpenImage,exportBlob:renderResultBlob,hasImage:()=>!!state.img,faceCount:()=>state.faces.length,detect:()=>detectFaces()};
const rayParentOrigin=(()=>{try{return document.referrer?new URL(document.referrer).origin:'*';}catch(e){return '*';}})();
function rayPost(msg){if(window.parent===window)return;try{window.parent.postMessage(msg,rayParentOrigin);}catch(e){try{window.parent.postMessage(msg,'*');}catch(_){}}}
if(RAY_EMBED){
 document.body.classList.add('ray-embed');$('btnBack').hidden=false;$('btnEmbedDone').hidden=false;
 window.addEventListener('message',e=>{if(e.source!==window.parent)return;const d=e.data;if(!d||typeof d!=='object')return;
  if(d.type==='ray-makeup:open'&&d.image)rayOpenImage(d.image,d.name).then(()=>{if(state.img&&!state.faces.length&&d.autoDetect!==false)return detectFaces();}).catch(err=>setStatus('Không mở được ảnh từ Ray Photo: '+err.message,true));});/* a photo sent from Ray Photo is scanned for faces at once (autoDetect:false skips it) */
 $('btnBack').addEventListener('click',()=>rayPost({type:'ray-makeup:cancel'}));
 $('btnEmbedDone').addEventListener('click',async()=>{if(!state.img||state.busy){setStatus(state.img?'Đang xử lý, chờ một chút…':'Chưa có ảnh để gửi.',!state.img);return;}
  state.busy=true;updateActions();setStatus('Đang dựng ảnh '+state.width+' × '+state.height+' px để đưa về Ray Photo…');
  try{if(rayDocumentMode){if(state.segPromise){try{await state.segPromise;}catch(e){}}rayPost({type:'ray-makeup:document',document:window.RayMakeup.capture()});}else{const blob=await renderResultBlob();const base=(state.file?.name||'ray-photo').replace(/\.(png|jpe?g|webp|avif|heic|heif)$/i,'');rayPost({type:'ray-makeup:done',blob,name:base+'-makeup.png',width:state.width,height:state.height});}setStatus('Đã đưa các lớp trang điểm về Ray Photo.');}
  catch(err){setStatus('Không dựng được ảnh: '+err.message,true);}finally{state.busy=false;updateActions();}});
 rayPost({type:'ray-makeup:ready',version:$('appVersion').textContent});
}$('btnCloseHelp').addEventListener('click',()=>$('helpDialog').close());$('btnOkHelp').addEventListener('click',()=>$('helpDialog').close());
document.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea')||e.target.isContentEditable)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)redo();else undo();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();}});
document.querySelectorAll('[data-close-dialog]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.closeDialog).close()));
$('aiDetectionEnabled').addEventListener('change',event=>setAIDetection(event.target.checked));$('customLayoutName').addEventListener('input',event=>setDraftLayoutName(event.target.value));$('recipeName').addEventListener('input',event=>setDraftLayoutName(event.target.value));$('btnStartCustomLayout').addEventListener('click',startCustomLayout);
$('btnAutoLightAll').addEventListener('click',autoLightAllPeople);$('btnAutoLightFace').addEventListener('click',toggleAutoLightFace);$('btnAutoLightNeck').addEventListener('click',toggleAutoLightNeck);$('btnOpenAutoLight').addEventListener('click',()=>editRecipeLayer('autolight'));$('autoLightStrength').addEventListener('input',event=>{const face=selectedFace();if(!face)return;const intensity=Number(event.target.value);checkpoint();const was=layerEnabled(face.settings,'autolight');face.settings.autolight.enabled=true;face.settings.autolight.intensity=intensity;recordLayerActivation(face,'autolight',was);clearGuidesForMakeup();renderControls();renderLooks();scheduleRender()});
$('btnRecipes').addEventListener('click',openRecipes);$('btnSaveRecipe').addEventListener('click',()=>saveCurrentRecipe(false));$('btnUpdateRecipe').addEventListener('click',()=>saveCurrentRecipe(true));
$('btnExportCurrentRecipe').addEventListener('click',()=>{try{openShareRecipe(currentRecipe($('recipeName').value));}catch(e){recipeMessage(e.message,true)}});
$('btnUndoRecipeDelete').addEventListener('click',restoreDeletedRecipe);
$('btnImportRecipeText').addEventListener('click',()=>importRecipeText($('recipeImportText').value));
$('recipeImportFile').addEventListener('change',async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;if(file.size>RAY_RECIPE_CODEC.MAX_BYTES){recipeMessage('Không nhập được: tệp vượt 512 KB.',true);return;}try{importRecipeText(await file.text());}catch(e){recipeMessage('Không đọc được tệp: '+e.message,true)}});
$('btnShareRecipeNative').addEventListener('click',shareRecipeNative);$('btnCopyRecipeCode').addEventListener('click',copyRecipeCode);$('btnDownloadSharedRecipe').addEventListener('click',()=>{if(shareRecipeDraft)exportRecipe(shareRecipeDraft)});
$('btnAddLayer').addEventListener('click',()=>addMakeupLayer());$('btnConfirmSaveImage').addEventListener('click',confirmSaveImage);
$('btnBackEdit').addEventListener('click',()=>{$('saveImageDialog').close();});
$('btnSaveRecipeAfterImage').addEventListener('click',()=>{$('saveImageDialog').close();openRecipes()});
$('btnSaveToolStep').addEventListener('click',saveCurrentToolStep);$('btnRestoreToolStep').addEventListener('click',restoreCurrentToolStep);$('btnSaveFaceStep').addEventListener('click',saveFaceBorderStep);$('btnRestoreFaceStep').addEventListener('click',restoreFaceBorderStep);$('btnSaveStepImage').addEventListener('click',()=>exportOriginal());
$('btnSaveSession').addEventListener('click',saveWorkSession);$('btnResumeSession').addEventListener('click',resumeWorkSession);$('btnDiscardSession').addEventListener('click',discardWorkSession);

$('btnUndoSteps').addEventListener('click',undo);$('btnRedoSteps').addEventListener('click',redo);
$('btnStepBorder').addEventListener('click',()=>{showPanel('scan');$('faceBorderSection').scrollIntoView({block:'start'});});$('btnResetBorderOnly').addEventListener('click',resetBorderOnly);
$('btnDownloadNow').addEventListener('click',()=>exportOriginal());$('btnSaveWithName').addEventListener('click',openSaveImageDialog);
$('btnKeepInRay').addEventListener('click',saveWorkSession);$('btnContinueRay').addEventListener('click',resumeWorkSession);
$('btnDownloadProject').addEventListener('click',downloadRayProject);$('rayProjectFile').addEventListener('change',event=>{const file=event.target.files?.[0];event.target.value='';if(file)openRayProject(file);});


$('stepsRecipeName').addEventListener('input',event=>setDraftLayoutName(event.target.value));
$('stepsRecipeForm').addEventListener('submit',event=>{event.preventDefault();saveRecipeFromSteps(false);});$('btnUpdateStepsRecipe').addEventListener('click',()=>saveRecipeFromSteps(true));$('btnStepsRecipes').addEventListener('click',openRecipes);
$('recipeEditorName').addEventListener('focus',checkpointRecipeDraft);$('recipeEditorName').addEventListener('input',event=>{if(recipeEditorDraft)recipeEditorDraft.name=event.target.value;renderRecipeEditorStatus();});
$('btnRecipeEditorQuickSave').addEventListener('click',()=>saveRecipeEditor(false));$('btnRecipeEditorUpdate').addEventListener('click',()=>saveRecipeEditor(false));$('btnRecipeEditorCopy').addEventListener('click',()=>saveRecipeEditor(true));
$('btnRecipeEditorUndo').addEventListener('click',()=>undoRecipeEditor(false));$('btnRecipeEditorRedo').addEventListener('click',()=>undoRecipeEditor(true));
$('btnRecipeEditorApply').addEventListener('click',()=>applyRecipeEditorToFace());
$('recipeEditorPreview').addEventListener('change',event=>{if(event.target.checked){if(applyRecipeEditorToFace())recipePreviewFace=selectedFace();else event.target.checked=false;}else recipePreviewFace=null;renderRecipeEditorStatus();});
$('btnRecipeEditorAdd').addEventListener('click',()=>{if(!recipeEditorDraft)return;const tab=$('recipeEditorAddType').value;if(!TABS[tab]||recipeEditorDraft.layers.some(l=>l.type===tab))return;checkpointRecipeDraft();if(recipePreviewActive())checkpoint();const config=deepCopy(makeDefaults()[tab]);if(TABS[tab].sides){config.enabled=true;for(const side of ['left','right'])activateLayerConfig(config[side],tab);}else activateLayerConfig(config,tab);recipeEditorDraft.layers.push({type:tab,config});updateRecipePreviewLayer(tab);renderRecipeEditorLayers();renderRecipeEditorStatus();});
$('btnRecipeEditorBack').addEventListener('click',()=>{$('recipeEditorDialog').close();recipePreviewFace=null;openRecipes();});

syncLayerSelectors();renderControls();renderLooks();updateActions();showPanel('scan');refreshWorkSessionAvailability();

// Controlled smoke-test instrumentation, available only on localhost with ?test=1.
if(location.hostname==='localhost'&&new URLSearchParams(location.search).get('test')==='1'){
 window.RayMakeupV2Test={getState:()=>deepCopy({faces:state.faces,selectedId:state.selectedId,tab:state.tab,side:state.side,aiEnabled:state.aiEnabled,finishRegion:state.finishRegion,surfaceBrush:state.surfaceBrush,skinSegMessage:state.skinSegMessage,hasSeg:!!state.skinSeg}),getPreviewPixel:(x,y)=>[...pctx.getImageData(x,y,1,1).data],applyLook,previewData:()=>pctx.getImageData(0,0,photo.width,photo.height).data,render:renderPreview,detect:detectFaces,select:selectPerson,exportImage:exportOriginal,focus:focusSelectedFace,roi:()=>faceROI(selectedFace()),regionPoints:()=>faceRegionPoints(selectedFace(),photo.width,photo.height),maskAlpha:(scope='face')=>{const f=selectedFace(),d=skinMaskTile(f,photo.width,photo.height,0,photo.height,scope),a=new Uint8Array(photo.width*photo.height);for(let i=0;i<a.length;i++)a[i]=d[i*4+3];return a},setGeometry:(v)=>{geometryOf(selectedFace()).forehead=v;scheduleRender()},setTab:selectTool,setValue:mutateValue,setBrush:(mode,size)=>{state.manual=true;state.skinBrush=true;state.skinBrushMode=mode;if(size)state.skinBrushSize=size;renderControls();renderGuides()},toggleHandlesActive:regionEditActive,previewSize:()=>[photo.width,photo.height]};
 Object.assign(window.RayMakeupV2Test,{
  inspectGeometry:(f=selectedFace(),W=photo.width,H=photo.height)=>({frame:faceFrame(f,W,H),region:faceRegionPoints(f,W,H),anchor:foreheadAnchor(f,W,H),size:faceSizePx(f,W,H),brows:Object.fromEntries(['left','right'].map(side=>[side,browPolygon(f,side,f.settings.brow[side],W,H)])),eyes:Object.fromEntries(['left','right'].map(side=>{const R=eyeShadowGeometry(f,side,f.settings.shadow[side],W,H);return [side,R?{polygon:R.polygon,center:R.center,upper:R.G.upper,brow:R.G.brow,outer:R.G.outer,inner:R.G.inner,width:R.G.width,up:{x:R.G.ux,y:R.G.uy},rx:R.rx,ry:R.ry}:null]}))}),
  setGeometry:v=>{Object.assign(geometryOf(selectedFace()),typeof v==='number'?{forehead:v}:v);renderControls();scheduleRender()},
  setFinishRegion,skinZones:()=>skinZones(selectedFace(),photo.width,photo.height),skinZoneWeights:(x,y)=>Object.fromEntries(Object.keys(UI_FINISH_REGIONS).map(id=>[id,skinZoneWeight(skinZones(selectedFace(),photo.width,photo.height),id,x,y)])),
  zoneWeights:region=>{const W=photo.width,H=photo.height,z=skinZones(selectedFace(),W,H),weights=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)weights[y*W+x]=skinZoneWeight(z,region,x+.5,y+.5);return weights},
  saveCurrentToolStep,restoreCurrentToolStep,saveFaceBorderStep,restoreFaceBorderStep,validateStepSaves,mergeStepSaveAnchors,setDraftLayoutName,startCustomLayout,setAIDetection,detectBrowsForSelected,autolightStats:()=>analyzeAutoLight(selectedFace(),photo.width,photo.height),autolightNeckAvailability:()=>autoLightNeckAvailability(selectedFace(),photo.width,photo.height),autolightMaskAlpha:(includeNeck=false)=>{const c=newCanvas(photo.width,photo.height);paintAutoLightMaskInto(c.getContext('2d'),selectedFace(),photo.width,photo.height,0,0,includeNeck);const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return Uint8Array.from({length:c.width*c.height},(_,i)=>d[i*4+3])},autolightNeckAlpha:()=>{const d=autoLightNeckMaskTile(selectedFace(),photo.width,photo.height,0,photo.height);return Uint8Array.from({length:photo.width*photo.height},(_,i)=>d[i*4+3])},lashGeometry:(side)=>v45LashGeometry(selectedFace(),side,selectedFace().settings.lashes[side],photo.width,photo.height),getRecipeState:()=>deepCopy({recipes:recipeLibrary,deletedRecipe,storageError:recipeStorageError}),recipeCodec:RAY_RECIPE_CODEC,addMakeupLayer,deleteMakeupLayer,saveWorkSession,resumeWorkSession,sessionState:()=>({busy:workSessionBusy,available:workSessionAvailable}),
  getLayerOrder:()=>faceLayerOrder(selectedFace()),setLayerOrder:order=>{checkpoint();selectedFace().layerOrder=normalizeLayerOrder(order);renderLayerStrip();scheduleRender()},moveLayer,recommendedLayerOrder,
  editableIds,undo,redo,toggleLayer:toggleCurrentLayer,applyLayerAll:applyCurrentLayerToAll,layouts:deepCopy(V4_LAYOUTS)
 });
}




/* Portable logical Makeup Lab document. Pixels here are semantic alpha masks,
 * never a flattened photo; every authored tool remains editable. */
function createRayLabDocumentCodec({validateFace,makeCanvas}={}){
 const KIND='ray-makeup-lab',VERSION=1,MASK_KEYS=['face','body','all','protection','hair','hairSoft','cover'],MAX_PIXELS=1048576;
 const fail=message=>{throw new Error('Makeup Lab: '+message);};
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.prototype.toString.call(x)==='[object Object]';
 const only=(x,keys)=>{if(!obj(x)||Object.keys(x).some(k=>!keys.includes(k)))fail('trường dữ liệu không hợp lệ.');};
 const finite=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
 const dimension=x=>Number.isInteger(x)&&x>=1&&x<=100000;
 const json=x=>JSON.parse(JSON.stringify(x));
 function masks(value){
  if(value==null)return null;only(value,['width','height',...MASK_KEYS]);const{width,height}=value,n=width*height;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||n>MAX_PIXELS)fail('mặt nạ quá lớn.');const out={width,height};
  for(const key of MASK_KEYS){const a=value[key];if(a==null){if(['face','body','all','protection'].includes(key))fail('thiếu mặt nạ da.');continue;}
   if(!(ArrayBuffer.isView(a)&&a.BYTES_PER_ELEMENT===1&&a.length===n)||!['[object Uint8Array]','[object Uint8ClampedArray]'].includes(Object.prototype.toString.call(a)))fail('mặt nạ không hợp lệ.');out[key]=new Uint8Array(a);}
  return out;
 }
 function validate(input){
  only(input,['kind','version','engine','width','height','faces','selectedId','nextFaceId','master','tab','side','finishRegion','segmentation','scope']);
  if(input.kind!==KIND||input.version!==VERSION||input.engine!=='5.90'||!dimension(input.width)||!dimension(input.height)||input.width*input.height>268435456)fail('định dạng/kích thước không hợp lệ.');
  if(input.scope!==undefined&&input.scope!=='full')fail('phạm vi makeup không được hỗ trợ.');
  if(!Array.isArray(input.faces)||input.faces.length>40)fail('quá nhiều khuôn mặt.');
  // The original Lab codec applies its per-tool bounds after cross-realm JSON
  // metadata is reconstructed in this module's realm. Typed mask bytes stay out.
  const text=JSON.stringify(input.faces);if(text.length>16*1024*1024)fail('thông số quá lớn.');
  const faces=JSON.parse(text).map(f=>validateFace?validateFace(f):f);if(new Set(faces.map(f=>f.id)).size!==faces.length)fail('mã người trùng.');
  if(!finite(input.master??100,0,100))fail('cường độ không hợp lệ.');
  const tab=typeof input.tab==='string'&&input.tab.length<40?input.tab:'finish',side=['both','left','right'].includes(input.side)?input.side:'both',finishRegion=typeof input.finishRegion==='string'&&input.finishRegion.length<40?input.finishRegion:'face';
  return {kind:KIND,version:VERSION,engine:'5.90',...(input.scope===undefined?{}:{scope:input.scope}),width:input.width,height:input.height,faces,selectedId:faces.some(f=>f.id===input.selectedId)?input.selectedId:faces[0]?.id??null,nextFaceId:Number.isInteger(input.nextFaceId)&&input.nextFaceId>0&&input.nextFaceId<1000000?input.nextFaceId:faces.length+1,master:input.master??100,tab,side,finishRegion,segmentation:masks(input.segmentation)};
 }
 // v147: mặt nạ da đo theo cỡ khung Makeup (điện thoại tới 960×1280 từ v143, máy tính 1440 px) có thể vượt 1.048.576 điểm.
 // Trước đây Xong / Lưu / Nhuộm tóc báo "mặt nạ quá lớn" và không gửi được. Nay thu nhỏ đều (giữ tỉ lệ) cho vừa: mặt nạ luôn
 // được vẽ co giãn theo cỡ dựng, nên trang điểm gần như không đổi.
 function encodeMasks(seg){
  if(!seg)return null;const W0=seg.width,H0=seg.height;if(!Number.isInteger(W0)||!Number.isInteger(H0)||W0<1||H0<1)fail('mặt nạ quá lớn.');
  let width=W0,height=H0;if(width*height>MAX_PIXELS){const k=Math.sqrt(MAX_PIXELS/(W0*H0));width=Math.max(1,Math.floor(W0*k));height=Math.max(1,Math.floor(H0*k));while(width*height>MAX_PIXELS){if(width>=height)width--;else height--;}}
  const scaled=width!==W0||height!==H0,make=typeof makeCanvas==='function'?makeCanvas:(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;},out={width,height};
  for(const key of MASK_KEYS){const c=seg[key];if(!c)continue;let src=c;
   if(scaled){src=make(width,height);const g=src.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(c,0,0,width,height);}
   try{const d=src.getContext('2d').getImageData(0,0,width,height).data,a=new Uint8Array(width*height);for(let i=0;i<a.length;i++)a[i]=d[i*4+3];out[key]=a;}finally{if(scaled)src.width=src.height=0;}}
  return masks(out);
 }
 function decodeMasks(value){
  const src=masks(value);if(!src)return null;if(typeof makeCanvas!=='function')fail('thiếu bộ dựng mặt nạ.');const out={width:src.width,height:src.height};
  for(const key of MASK_KEYS){if(!src[key])continue;const c=makeCanvas(src.width,src.height),ctx=c.getContext('2d'),im=ctx.createImageData(src.width,src.height);for(let i=0;i<src[key].length;i++){const k=i*4;im.data[k]=im.data[k+1]=im.data[k+2]=255;im.data[k+3]=src[key][i];}ctx.putImageData(im,0,0);out[key]=c;}return out;
 }
 function remap(input,W,H,op){
  const d=validate(input),m=op?.matrix,nw=op?.width,nh=op?.height;
  if(!dimension(W)||!dimension(H)||d.width!==W||d.height!==H||!dimension(nw)||!dimension(nh)||!Array.isArray(m)||m.length!==6||m.some(v=>!Number.isFinite(v)))fail('phép xoay/cắt không hợp lệ.');
  const det=m[0]*m[3]-m[1]*m[2];if(Math.abs(det)<1e-9)fail('phép biến đổi suy biến.');
  const point=p=>({...p,x:(m[0]*p.x*W+m[2]*p.y*H+m[4])/nw,y:(m[1]*p.x*W+m[3]*p.y*H+m[5])/nh}),vector=p=>({x:(m[0]*p.x*W+m[2]*p.y*H)/nw,y:(m[1]*p.x*W+m[3]*p.y*H)/nh});
  function borders(value){if(!value)return;value.skinEdits=(value.skinEdits||[]).map(point);value.regionEdits=Object.fromEntries(Object.entries(value.regionEdits||{}).map(([k,p])=>[k,vector(p)]));}
  for(const f of d.faces){f.raw=f.raw.map(point);f.landmarks=f.landmarks.map(point);borders(f);for(const save of Object.values(f.stepSaves||{}))if(save.kind==='faceBorder')borders(save);}
  const seg=d.segmentation;if(seg){const ratio=Math.min(1,Math.sqrt(MAX_PIXELS/(nw*nh)),Math.max(seg.width/W,seg.height/H)),sw=Math.max(1,Math.round(nw*ratio)),sh=Math.max(1,Math.round(nh*ratio)),out={width:sw,height:sh};
   for(const key of MASK_KEYS){if(!seg[key])continue;const a=out[key]=new Uint8Array(sw*sh);for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){const nx=(x+.5)*nw/sw-m[4],ny=(y+.5)*nh/sh-m[5],ox=(m[3]*nx-m[2]*ny)/det,oy=(-m[1]*nx+m[0]*ny)/det;if(ox<0||oy<0||ox>=W||oy>=H)continue;a[y*sw+x]=seg[key][Math.min(seg.height-1,Math.floor(oy/H*seg.height))*seg.width+Math.min(seg.width-1,Math.floor(ox/W*seg.width))];}}d.segmentation=out;}
  d.width=nw;d.height=nh;
  d.faces=d.faces.filter(f=>{const xs=f.raw.map(p=>p.x),ys=f.raw.map(p=>p.y);return Math.max(...xs)>0&&Math.min(...xs)<1&&Math.max(...ys)>0&&Math.min(...ys)<1;});
  // Cropped-away manual dabs must disappear, not jump to the new image edge.
  for(const f of d.faces){f.skinEdits=f.skinEdits.filter(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);for(const save of Object.values(f.stepSaves||{}))if(save.kind==='faceBorder')save.skinEdits=save.skinEdits.filter(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);}
  return validate(d);
 }
 return {KIND,VERSION,MASK_KEYS,MAX_PIXELS,validate,clone:validate,encodeMasks,decodeMasks,remap};
}

/* Integration boundary only. Cosmetic algorithms in lab.js remain the supplied
 * V5.90 implementation. RAY keeps its source, native dye and other tools. */
// RAY v143: trên điện thoại khung Makeup dựng đúng số điểm ảnh màn hình (iPhone: ~1170–1280), không phóng ảnh 960 px
// lên màn 3x làm ảnh nhòe/vỡ. Trần 1280 để giữ tốc độ và bộ nhớ canvas.
// Lúc Lab nhận ảnh, hộp Makeup có thể chưa mở: khung Lab chưa có kích thước thật (300×150). Đọc bề rộng của trang RAY
// (cùng nguồn) và kích thước màn hình thật thay vì của khung.
function rayViewWidth(){let w=window.innerWidth||0;try{if(window.parent&&window.parent!==window)w=Math.max(w,window.parent.innerWidth||0);}catch{}return w||globalThis.screen?.width||0;}
function rayIsMobile(){return rayViewWidth()<720;}
// Ảnh ngang hiện theo bề rộng màn hình; ảnh dọc theo khoảng 62% chiều cao màn hình. Trần 1280 điểm ảnh.
function rayMobileCap(min,width=1,height=1){const dpr=Math.min(3,window.devicePixelRatio||1),across=Math.max(globalThis.screen?.width||0,rayViewWidth()),edge=(width>=height?across:Math.max(across,(globalThis.screen?.height||0)*.62))*dpr;return Math.round(Math.max(min,Math.min(1280,edge)));}
const rayDocumentMode=window.RAY_LAB_DOCUMENT_MODE===true||new URLSearchParams(location.search).get('ray')==='1';
const rayLabCodec=createRayLabDocumentCodec({validateFace:rayValidateFace,makeCanvas:(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;}});
// Quarter turns/crops can place the unused part of a visible face beyond the
// interactive Lab's original -4..5 bounds. Validate a bounded projection, then
// retain the exact geometric coordinates; never pin off-image points to edges.
function rayValidateFace(input){
 const face=deepCopy(input),coordinates=[],vectors=[];
 const bounded=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1000000;
 for(const key of ['raw','landmarks'])for(const p of face[key]||[]){if(!bounded(p.x)||!bounded(p.y))throw new Error('Makeup Lab: điểm mốc vượt giới hạn.');coordinates.push([key,p.x,p.y]);p.x=clamp(p.x,-4,5);p.y=clamp(p.y,-4,5);}
 const rememberBorder=(border,path)=>{for(const [k,p]of Object.entries(border?.regionEdits||{})){if(!bounded(p.x)||!bounded(p.y))throw new Error('Makeup Lab: viền mặt vượt giới hạn.');vectors.push([path,k,p.x,p.y]);p.x=clamp(p.x,-.8,.8);p.y=clamp(p.y,-.8,.8);}};
 rememberBorder(face,null);for(const [key,point]of Object.entries(face.stepSaves||{}))if(point.kind==='faceBorder')rememberBorder(point,key);
 const checked=workSessionFace(face);let offset=0;
 for(const key of ['raw','landmarks'])for(const p of checked[key]){const value=coordinates[offset++];p.x=value[1];p.y=value[2];}
 for(const [path,key,x,y]of vectors){const border=path===null?checked:checked.stepSaves[path];border.regionEdits[key]={x,y};}return checked;
}
const rayRenderDocs=new WeakMap();let rayOpenSource=null,rayEditingImage=null,rayOpenEpoch=0,raySourceName='ray-photo.png',rayProjectFilePromise=null;
if(rayDocumentMode){
 document.body.classList.add('ray-integrated');
 // Photo ownership stays with the parent. A standalone resume/upload could
 // otherwise return landmarks for a different image with the same dimensions.
 for(const id of ['upload','btnResumeSession','btnContinueRay','rayProjectFile','btnDiscardSession'])if($(id))$(id).hidden=true;
 for(const n of document.querySelectorAll('label[for="upload"],label[for="rayProjectFile"]'))n.hidden=true;
 if($('btnDownloadProject'))$('btnDownloadProject').textContent='Tải dự án Makeup riêng (.ray)';
}
// These routes stay visible while the original controls scroll or collapse.
let rayAccessSection='ai';
const rayAccessButtons=new Map();
if(rayDocumentMode){
 const originalAdvice=renderFaceAdvice;
 renderFaceAdvice=function(){const result=originalAdvice();if(!selectedFace()){
  const area=$('faceAdvice');area.hidden=false;area.replaceChildren();const note=document.createElement('p');note.className='mini-note';note.textContent=state.busy||state.loading?'Đang nhận diện mặt để AI tự make…':'AI tự make cần một khuôn mặt đã nhận diện. Mở Nhận diện để kiểm tra hoặc quét lại.';
  const scan=document.createElement('button');scan.id='rayAIRecognition';scan.type='button';scan.className='outline small';scan.textContent='Mở nhận diện';scan.addEventListener('click',()=>showPanel('scan',{reset:true}));area.append(note,scan);
 }return result;};
}
function raySyncAccess(){
 for(const [key,button]of rayAccessButtons){const active=key===rayAccessSection;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));}
}
function rayShowSection(section){
 if(!['hair','ai','looks','makeup'].includes(section))return false;
 if(section==='hair')return raySendDocument(undefined,'hair');
 rayAccessSection=section;
 if(section==='makeup')selectTool(TABS[lastMakeupTool]?lastMakeupTool:state.tab);
 else{
  showPanel('layout',{reset:true});renderFaceAdvice();
  requestAnimationFrame(()=>{if(rayAccessSection!==section)return;const box=$('panelScroll'),anchor=$(section==='ai'?'faceAdvice':'lookList');if(!anchor)return;const offset=anchor.getBoundingClientRect().top-box.getBoundingClientRect().top;box.scrollTop=Math.max(0,box.scrollTop+offset-8);});
 }
 raySyncAccess();return true;
}
if(rayDocumentMode){
 const navigation=document.createElement('nav');navigation.id='rayMakeupAccess';navigation.className='ray-makeup-access';navigation.setAttribute('aria-label','Nhuộm tóc, AI và look trang điểm');
 for(const [key,id,label]of [['hair','rayAccessHair','Nhuộm tóc'],['ai','rayAccessAI','AI tự make'],['looks','rayAccessLooks','Các look'],['makeup','rayAccessManual','Chỉnh tay']]){
  const button=document.createElement('button');button.type='button';button.id=id;button.textContent=label;button.addEventListener('click',()=>{void rayShowSection(key);});rayAccessButtons.set(key,button);navigation.append(button);
 }
 document.querySelector('.topbar').after(navigation);
 const originalShowPanel=showPanel;
 showPanel=function(name,options){const result=originalShowPanel(name,options);if(name==='makeup')rayAccessSection='makeup';else if(name==='layout'){if(!['ai','looks'].includes(rayAccessSection))rayAccessSection='looks';}else rayAccessSection='';raySyncAccess();return result;};
}
// v147: cỡ ảnh dùng để nhận diện mặt và tách da: như V5.90 (điện thoại 1050 px, máy tính 1440 px) và không quá giới hạn mặt nạ của tài liệu.
function rayAnalysisSize(w,h){const W=Math.max(1,Number(w)||1),H=Math.max(1,Number(h)||1),cap=(typeof rayIsMobile==='function'?rayIsMobile():(globalThis.innerWidth||1024)<720)?1050:1440,k=Math.min(1,cap/Math.max(W,H),Math.sqrt(rayLabCodec.MAX_PIXELS/(W*H)));return[Math.max(1,Math.floor(W*k)),Math.max(1,Math.floor(H*k))];}
function rayCapture(){
 if(!state.img)return null;
 if(rayDocumentMode&&rayEditingImage&&state.img!==rayEditingImage)throw new Error('Ảnh trong RAY đã đổi. Đóng Makeup rồi mở lại từ ảnh đang chỉnh.');
 return rayLabCodec.validate({kind:rayLabCodec.KIND,version:1,engine:'5.90',scope:'full',width:state.width,height:state.height,faces:state.faces.map(rayValidateFace),selectedId:state.selectedId,nextFaceId:state.nextFaceId,master:state.master??100,tab:state.tab,side:state.side,finishRegion:state.finishRegion,segmentation:rayLabCodec.encodeMasks(state.skinSeg)});
}
function rayPrepared(input){
 if(!input)return null;let v=rayRenderDocs.get(input);if(!v){const d=rayLabCodec.validate(input);v={document:d,faces:d.faces,skinSeg:rayLabCodec.decodeMasks(d.segmentation)};rayRenderDocs.set(input,v);}return v;
}
function rayRestore(input,image,refresh=true){
 if(!input){state.faces=[];state.skinSeg=null;state.selectedId=null;state.nextFaceId=1;state.master=100;state.undo=[];state.redo=[];if(image){state.img=image;state.width=image.naturalWidth||image.width;state.height=image.naturalHeight||image.height;}}
 else{const prepared=rayPrepared(input),d=prepared.document;if(image&&(image.naturalWidth||image.width)!==d.width)throw new Error('Ảnh và công thức makeup không khớp.');if(image&&(image.naturalHeight||image.height)!==d.height)throw new Error('Ảnh và công thức makeup không khớp.');
  Object.assign(state,{img:image||state.img,width:d.width,height:d.height,faces:deepCopy(prepared.faces),skinSeg:prepared.skinSeg,selectedId:d.selectedId,nextFaceId:d.nextFaceId,master:d.master,tab:HIDDEN_TOOLS.has(d.tab)||!TABS[d.tab]?'finish':d.tab,side:d.side,finishRegion:UI_FINISH_REGIONS[d.finishRegion]?d.finishRegion:'face',undo:[],redo:[],compare:false});}
 if(refresh){hideRecognitionOverlays();$('masterStrength').value=state.master;$('masterStrengthValue').textContent=state.master+'%';renderFaces();renderControls();renderLooks();updateActions();scheduleRender();}return true;
}
function rayRenderInto(ctx,W,H,image,input){
 if(!input||!image)return false;const prepared=rayPrepared(input),d=prepared.document;if(!d.faces.length||d.master===0)return false;
 const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;if(iw!==d.width||ih!==d.height)throw new Error('Ảnh và vùng makeup không khớp kích thước.');
 // Restoration/blending passes must see the pixels already in the parent's
 // canvas, including existing removal patches, rather than resurrect raw pixels.
 const before=document.createElement('canvas');before.width=W;before.height=H;before.getContext('2d').drawImage(ctx.canvas,0,0);
 const keys=['img','width','height','faces','skinSeg','master','selectedId'],saved=Object.fromEntries(keys.map(k=>[k,state[k]]));
 // Native caches keyed by face/image must distinguish this prepared source from
 // the UI image and from a prior removal/compose revision at the same size.
 const faces=deepCopy(prepared.faces);finishImageIds.set(before,finishImageNext++);
 try{Object.assign(state,{img:before,width:W,height:H,faces,skinSeg:prepared.skinSeg,master:d.master,selectedId:d.selectedId});renderMakeup(ctx,W,H);return true;}
 finally{for(const k of keys)state[k]=saved[k];before.width=before.height=0;}
}
async function rayOpenForRay(image,input=null,options={}){
 // RAY v131: mỗi lần mở ảnh, ảnh bắt đầu ở khung lớn (bỏ trạng thái bảng nâng còn từ lần cuộn trước).
 document.body.classList.remove('sheet-auto');
 const epoch=++rayOpenEpoch;
 if(rayOpenSource!==image||!state.img){
  window.RayMakeup?.resetPreviewCache?.();
  const width=image?.naturalWidth||image?.width,height=image?.naturalHeight||image?.height;
  if(typeof image==='object'&&Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0){
   if(width>100000||height>100000||width*height>268435456)throw new Error('Kích thước ảnh vượt giới hạn Makeup.');
   ++imageLoadGeneration;++detectScanToken;++workSessionOperation;workSessionBusy=false;stepSavePending=false;const oldURL=state.url;
   // Same-origin canvases/decoded images are already in the orientation RAY uses.
   // Sharing them avoids a full-size PNG encode and a second image decode.
   Object.assign(state,{img:image,url:null,file:null,width,height,faces:[],nextFaceId:1,selectedId:null,undo:[],redo:[],skinSeg:null,skinSegMessage:'Chưa có phân vùng da',zoom:1,compare:false,loading:false,busy:false,sliderDrag:false,segPromise:null});
   raySourceName=options.name||image.name||'ray-photo.png';rayProjectFilePromise=null;toolViewMemory.clear();hideRecognitionOverlays();
   const cap=rayIsMobile()?rayMobileCap(1050,width,height):1440,scale=Math.min(1,cap/Math.max(width,height));state.previewW=Math.max(1,Math.round(width*scale));state.previewH=Math.max(1,Math.round(height*scale));photo.width=guide.width=state.previewW;photo.height=guide.height=state.previewH;holder.hidden=false;$('empty').hidden=true;
   if(oldURL)URL.revokeObjectURL(oldURL);$('imageInfo').textContent=width+' × '+height+' px';
  }else{
   let blob=image;
   if(typeof image==='string'){const response=await fetch(image);if(epoch!==rayOpenEpoch)return false;blob=await response.blob();if(epoch!==rayOpenEpoch)return false;}
   if(!blob||!['[object Blob]','[object File]'].includes(Object.prototype.toString.call(blob)))throw new Error('Không đọc được ảnh từ RAY.');
   const type=blob.type?.startsWith('image/')?blob.type:'image/png',file=new File([blob],options.name||blob.name||'ray-photo.png',{type});
   const loaded=await loadImage(file);if(epoch!==rayOpenEpoch)return false;if(!loaded)throw new Error('Không mở được ảnh trong Makeup.');raySourceName=file.name;rayProjectFilePromise=null;
  }
  if(epoch!==rayOpenEpoch)return false;rayOpenSource=image;
 }
 const loaded=state.img;rayEditingImage=loaded;rayRestore(input,loaded,false);
 if(options.tab&&TABS[options.tab]&&!HIDDEN_TOOLS.has(options.tab))state.tab=options.tab;
 hideRecognitionOverlays();renderFaces();renderControls();renderLooks();updateActions();selectTool(state.tab);scheduleRender();
 if(rayDocumentMode)rayShowSection(['ai','looks','makeup'].includes(options.section)?options.section:'ai');
 if(epoch!==rayOpenEpoch||!state.img)return false;
 options.onReady?.();updateFit();scheduleRender();
 if(!input&&options.autoDetect!==false&&!rayRestoreRecognition(loaded))await detectFaces();return epoch===rayOpenEpoch;
}
function rayCancelEditing(){
 window.RayMakeup?.resetPreviewCache?.();
 ++rayOpenEpoch;++imageLoadGeneration;++detectScanToken;++workSessionOperation;workSessionBusy=false;stepSavePending=false;rayOpenSource=null;rayEditingImage=null;rayProjectFilePromise=null;
 if(state.url)URL.revokeObjectURL(state.url);
 Object.assign(state,{img:null,url:null,file:null,faces:[],selectedId:null,skinSeg:null,busy:false,loading:false,segPromise:null,compare:false,sliderDrag:false});
 photo.width=photo.height=guide.width=guide.height=0;holder.hidden=true;$('empty').hidden=false;updateActions();return true;
}
// Explicit Makeup project/checkpoint storage needs a source File. RAY Done,
// image save and draft save exchange the editable document without PNG work.
async function rayEnsureProjectSource(){
 if(state.file instanceof Blob)return state.file;if(!state.img)throw new Error('Chưa có ảnh để tạo dự án Makeup.');
 if(rayProjectFilePromise)return rayProjectFilePromise;
 const image=state.img,epoch=rayOpenEpoch,width=state.width,height=state.height,canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 rayProjectFilePromise=(async()=>{try{
  canvas.getContext('2d').drawImage(image,0,0,width,height);const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Không mã hóa được ảnh gốc cho dự án Makeup.')),'image/png'));
  if(epoch!==rayOpenEpoch||state.img!==image)throw new Error('Ảnh đã đổi khi đang tạo dự án Makeup.');
  state.file=new File([blob],raySourceName,{type:'image/png'});return state.file;
 }finally{canvas.width=canvas.height=0;}})();
 try{return await rayProjectFilePromise;}catch(error){if(epoch===rayOpenEpoch)rayProjectFilePromise=null;throw error;}
}
if(rayDocumentMode){const originalBuildProject=buildRayProject;buildRayProject=async function(){const image=state.img,epoch=rayOpenEpoch;await rayEnsureProjectSource();if(epoch!==rayOpenEpoch||state.img!==image)throw new Error('Ảnh đã đổi khi đang tạo dự án Makeup.');const project=await originalBuildProject();if(epoch!==rayOpenEpoch||state.img!==image)throw new Error('Ảnh đã đổi khi đang tạo dự án Makeup.');return project;};}
if(rayDocumentMode){
 const originalSaveWorkSession=saveWorkSession;
 saveWorkSession=async function(){
  if(workSessionBusy||state.busy||state.loading||!state.img)return false;
  const image=state.img,epoch=rayOpenEpoch,current=()=>epoch===rayOpenEpoch&&state.img===image;
  workSessionBusy=true;state.busy=true;updateActions();
  try{await rayEnsureProjectSource();if(!current())return false;workSessionBusy=false;state.busy=false;return await originalSaveWorkSession();}
  catch(error){if(current())setStatus('Không lưu được tiến trình: '+error.message,true);return false;}
  finally{if(current()){workSessionBusy=false;state.busy=false;updateActions();}}
 };
}
Object.assign(window.RayMakeup,{documentVersion:1,capture:rayCapture,validate:rayLabCodec.validate,validateDocument:rayLabCodec.validate,cloneDocument:rayLabCodec.clone,restore:rayRestore,renderInto:rayRenderInto,openForRay:rayOpenForRay,showSection:rayShowSection,remapDocument:rayLabCodec.remap,selectTab(tab){if(!TABS[tab]||HIDDEN_TOOLS.has(tab))return false;selectTool(tab);return true;},afterPreview:null,cancelEditing:rayCancelEditing,reset(){this.cancelEditing();rayRestore(null,null);}});
window.addEventListener('message',event=>{if(event.source!==window.parent||event.data?.type!=='ray-makeup:open-document')return;rayOpenForRay(event.data.image,event.data.document,event.data.options).catch(error=>setStatus(error.message,true));});
if(rayDocumentMode){selectTool('finish');rayPost({type:'ray-makeup:document-ready',version:'5.90',documentVersion:1});}

async function raySendDocument(save,action){
 if(!state.img||state.loading||state.busy)return false;const image=state.img,epoch=rayOpenEpoch;state.busy=true;updateActions();
 try{if(state.segPromise){try{await state.segPromise;}catch{}}if(state.img!==image||epoch!==rayOpenEpoch)return false;const document=rayCapture();rayPost({type:'ray-makeup:document',document,save,...(action?{action}:{})});return true;}
 catch(error){if(epoch===rayOpenEpoch&&state.img===image)setStatus(error.message,true);return false;}
 finally{if(epoch===rayOpenEpoch){state.busy=false;updateActions();}}
}
if(rayDocumentMode){
 const nativeHair=document.createElement('button');nativeHair.id='rayNativeHair';nativeHair.type='button';nativeHair.textContent='Nhuộm tóc RAY';
 nativeHair.addEventListener('click',()=>{closeMoreMenu();void raySendDocument(undefined,'hair');});$('moreMenu').append(nativeHair);
 for(const [id,save]of [['btnEmbedDone',undefined],['btnExport','image'],['btnDownloadNow','image'],['btnConfirmSaveImage','image'],['btnKeepInRay','draft'],['btnSaveSession','draft']]){
  $(id)?.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();void raySendDocument(save);},true);
 }
}

/* Bounded interactive presentation for the embedded Lab. Cosmetic rendering and
 * full-resolution export still use the supplied V5.90 engines unchanged. */
(()=>{
 'use strict';
 if(!rayDocumentMode)return;
 const objectIds=new WeakMap();let nextObjectId=0;
 const id=value=>{if(!value||typeof value!=='object'&&typeof value!=='function')return 0;let n=objectIds.get(value);if(!n){n=++nextObjectId;objectIds.set(value,n);}return n;};
 const entries=[],stats={requests:0,coalesced:0,cosmeticPasses:0,cacheHits:0,presented:0,comparisons:0,released:0,lastWidth:0,lastHeight:0,lastMode:''};
 let frame=0,frameKind='',settleTimer=0,revision=0,lastSource=null;
 // v145: khung nhẹ (420/640 px) chỉ dùng khi ngón tay đang kéo thanh trượt, như V5.90. Khi phóng to (Cận mặt), khung ổn định
 // dựng đủ độ nét của ảnh phóng (2048 / 3072 px như ensurePreviewDetail của V5.90), khung nhẹ cũng tăng theo mức phóng.
 function policy({width,height,mobile=rayIsMobile(),interactive=false,zoom=state.zoom||1}={}){
  const W=Math.max(1,Number(width)||1),H=Math.max(1,Number(height)||1),light=mobile?420:640,zoomed=zoom>1.25,full=mobile?2048:3072;
  const cap=zoomed?(interactive?Math.min(full,Math.round(light*Math.min(zoom,4))):full):interactive?light:(mobile?rayMobileCap(960,W,H):1440),scale=Math.min(1,cap/Math.max(W,H));
  return{width:Math.max(1,Math.round(W*scale)),height:Math.max(1,Math.round(H*scale)),cap,interactive:!!interactive};
 }
 function release(entry){entry.canvas.width=entry.canvas.height=0;stats.released++;}
 function clearEntries(){while(entries.length)release(entries.pop());}
 function reset(){revision++;if(frame)cancelAnimationFrame(frame);if(settleTimer)clearTimeout(settleTimer);frame=settleTimer=0;frameKind='';state.renderPending=false;lastSource=null;clearEntries();}
 function pixelsKey(){
  const faces=state.faces.map(f=>[f.id,f.raw,f.landmarks,f.settings,f.geometry,f.regionEdits,f.skinEdits,f.layerOrder,f.layerList,f.aegyoFoldOn,f.aegyoGlitterOn,f.look,f.lookEdits,f.seasonChoice]);
  let hair='';try{hair=window.RayMakeup?.afterPreviewKey?.()??'';}catch{hair='unavailable:'+revision;}
  return JSON.stringify([id(state.img),state.width,state.height,id(state.skinSeg),state.previewW,state.previewH,state.master??100,faces,id(window.RayMakeup?.afterPreview),hair]);
 }
 function find(key,size){
  let hit=-1;for(let i=0;i<entries.length;i++){const e=entries[i];if(e.key===key&&e.width>=size.width&&e.height>=size.height&&(hit<0||e.width>entries[hit].width))hit=i;}
  if(hit<0)return null;const entry=entries.splice(hit,1)[0];entries.push(entry);return entry;
 }
 function remember(entry){
  for(let i=entries.length-1;i>=0;i--)if(entries[i].key===entry.key&&entries[i].width===entry.width&&entries[i].height===entry.height)release(entries.splice(i,1)[0]);
  entries.push(entry);while(entries.length>2)release(entries.shift());
 }
 function present(canvas){
  pctx.setTransform(1,0,0,1,0,0);pctx.globalAlpha=1;pctx.globalCompositeOperation='source-over';pctx.clearRect(0,0,photo.width,photo.height);pctx.imageSmoothingEnabled=canvas.width!==photo.width||canvas.height!==photo.height;pctx.imageSmoothingQuality='high';pctx.drawImage(canvas,0,0,photo.width,photo.height);renderGuides();stats.presented++;
 }
 function paint(interactive=false){
  if(!state.img||!photo.width||!photo.height)return false;
  if(lastSource!==state.img){clearEntries();lastSource=state.img;}
  // RAY v137: So sánh = ảnh như trong RAY (đã chỉnh màu/hiệu ứng), chưa có makeup.
  if(state.compare){let before=null;try{before=window.RayMakeup?.comparePreview?.()||null;}catch{}present(before||state.img);stats.comparisons++;stats.lastMode=before?'edited':'original';return true;}
  const key=pixelsKey(),size=policy({width:photo.width,height:photo.height,interactive}),cached=find(key,size);
  if(cached){stats.cacheHits++;stats.lastWidth=cached.width;stats.lastHeight=cached.height;stats.lastMode='cache';present(cached.canvas);return true;}
  const canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});
  try{
   ctx.drawImage(state.img,0,0,size.width,size.height);
   const makeup=window.RayMakeup,oldContext=makeup.previewContext;makeup.previewContext=ctx;
   try{renderMakeup(ctx,size.width,size.height);}finally{makeup.previewContext=oldContext;}
   makeup.afterPreview?.(ctx,size.width,size.height);stats.cosmeticPasses++;stats.lastWidth=size.width;stats.lastHeight=size.height;stats.lastMode=interactive?'interactive':'settled';present(canvas);
   // Normalization inside the supplied renderer may fill missing defaults. Keep
   // the resulting logical key, never a stale pre-normalization key.
   if(document.getElementById('renderFault')?.hidden!==false)remember({key:pixelsKey(),width:size.width,height:size.height,canvas});else release({canvas});
   return true;
  }catch(error){canvas.width=canvas.height=0;throw error;}
 }
 function report(error){console.error('Render error',error);setStatus('Lỗi render: '+error.message,true);try{reportRenderFaults([{tab:'preview',e:error}]);}catch{}}
 function needsSettle(){if(!state.img||state.compare)return false;const size=policy({width:photo.width,height:photo.height}),key=pixelsKey();return!entries.some(e=>e.key===key&&e.width>=size.width&&e.height>=size.height);}
 function queueSettle(expected){
  if(state.sliderDrag||!needsSettle())return;
  settleTimer=setTimeout(()=>{settleTimer=0;if(expected!==revision||state.sliderDrag||!state.img)return;frameKind='settled';frame=requestAnimationFrame(()=>{frame=0;frameKind='';state.renderPending=false;if(expected!==revision||state.sliderDrag||!state.img)return;try{paint(false);}catch(error){report(error);}});state.renderPending=true;},180);
 }
 renderPreview=function(){return paint(false);};
 // v145: chạm/vẽ bút/kéo điểm trên ảnh, Cận mặt, đổi công cụ… dựng ngay ở độ nét đầy đủ (V5.90 cũng vậy). Trước đây mọi lần
 // dựng lại đều hiện khung 420 px rồi 0,18 giây sau mới hiện khung nét: chạm vào ảnh là ảnh vỡ rồi nhảy.
 scheduleRender=function(){
  stats.requests++;revision++;if(settleTimer)clearTimeout(settleTimer);settleTimer=0;
  if(frame&&frameKind==='settled'){cancelAnimationFrame(frame);frame=0;frameKind='';}
  if(frame){stats.coalesced++;return;}
  state.renderPending=true;frameKind='request';frame=requestAnimationFrame(()=>{frame=0;frameKind='';state.renderPending=false;const expected=revision,interactive=!!state.sliderDrag;try{paint(interactive);if(interactive)queueSettle(expected);}catch(error){report(error);}});
 };
 Object.assign(window.RayMakeup,{previewPolicy:policy,previewStats:()=>({...stats,cacheEntries:entries.length,pendingFrame:!!frame,pendingSettle:!!settleTimer}),resetPreviewCache:reset,refreshPreview(){reset();if(state.img)scheduleRender();}});
})();
