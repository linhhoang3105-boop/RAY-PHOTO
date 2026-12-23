# RAY PHOTO trên GitHub

Repo đích: https://github.com/linhhoang3105-boop/RAY-PHOTO

**Bản hiện hành: v219.** Lưu ảnh nhanh bằng WebAssembly, trang chủ và thanh công cụ gọn lại, AI Cứu sáng, giao diện Việt/Anh. Xem [ghi chú v219](qa/luu-nhanh-sap-xep-tieng-anh-v219.md).

**Bản trước: v158.** Sửa mục tiêu đo sáng quá thấp, phân biệt sáu lựa chọn, mở trường đèn tới cổ/tay và dùng màu ánh sáng RAY cho sắc xanh/hồng; giữ báo cáo QC thật. Xem [kiểm chứng v158](qa/light-recovery-v158-metering.md).

**Bản trước: v157.** AI Light Recovery v2 có trường sáng và phản hồi vật liệu độc lập với mask, xử lý giảm nhiễu/veil/chi tiết có giới hạn, tự kiểm tra proxy và thanh Cường độ/Độ sáng dùng lại nhận diện. Bảng công cụ cố định giữ nguyên diện tích ảnh trên cả bản đầy đủ và Gọn màu. Công thức cũ đi theo renderer cũ; không thay Color Engine hoặc Makeup Engine. Xem [kiểm chứng M3](qa/light-recovery-v2-m3-review.md), [kiểm chứng M4 và giới hạn thực tế](qa/light-recovery-v2-m4-validation.md), [bố cục ảnh cố định](qa/fixed-workspace-v156.md).

**Bản trước: v151.** Chép ánh sáng bằng Tia sáng: `color-match-core.js` `beamParams` (đầu tia ở nguồn sáng, hướng về giữa cảnh, `toneLocalShape:'beam'`, `toneLocalFeather` 0,85, `toneLocalEV`/`toneLocalWarmth` theo ánh sáng, khung `F` theo cỡ ảnh đích), màu ánh sáng đo trên ô sáng nhất quanh nguồn; `color-match.js` kiểu Tia nắng / Quầng nắng, `appliedBeam` để gỡ tia cũ, ô ☀ mở `RayControls.openSection('Sáng/tối vùng')` với `toneLocalShow`. Xem [match-beam-v151.md](qa/match-beam-v151.md).

**Bản trước: v150.** Bắt màu chép ánh sáng: `color-match-core.js` `measureLight` (trường sáng 40 ô làm mờ, đỉnh nổi hơn mép cùng phía, nguồn dưới cần rõ hơn, độ tỏa trên trường ít mờ, màu quanh đỉnh), `lightParams` → `nang`/`nangSize`/`nangSat`/`nangManual` + vị trí `NK`, `describeLight`; `color-match.js` ô "Chép cả ánh sáng" + gợi ý đo, `choose(value,light)`, Cường độ tổng gồm `nang`, ô `☀ Đổi ánh sáng` (`editLight`: `RayControls.openSection('Nắng')`, `lightGuide`). Xem [match-light-v150.md](qa/match-light-v150.md).

**Bản trước: v149.** Xóa người bớt thiếu bộ nhớ: `remove-editor.js` `aiRepair` nhả bộ đệm ảnh đã vá (`discard`) sau khi cắt khung AI, `inpaintRetry` (thiếu bộ nhớ: `clearDocumentCaches` + nhả ô bản vá, chờ, thử lại một lần với dữ liệu mới), `withDetail` giới hạn vùng đọc ~6 triệu điểm; `remove-core.js` `restoreDetail` ~11 byte/điểm (`blurInto`, phần mờ nửa độ phân giải, chi tiết mịn 8 bit, mảng cộng dồn cỡ bản vá); `inpaint-runtime.js` `infer` nhận hộp `{bytes}` và nhả sau khi nạp, ORT `enableCpuMemArena:false`, `enableMemPattern:false`. Xem [remove-memory-v149.md](qa/remove-memory-v149.md).

**Bản trước: v148.** Bắt màu ảnh mẫu khoanh theo màu: `color-match-core.js` công thức v2 105 số (`gateH` 12 dải màu theo lượng màu gốc của ảnh mẫu, sàn `gateFloor`, da `skinGate`; `gateL` 11 mốc sáng theo vùng ảnh mẫu bạc màu; màu trung bình vùng × độ trùng loại màu `hist`; ám ảnh đang sửa chỉ tin với điểm gần xám `soft`; bù độ rực theo phần màu bị đổi), `ray-film-looks.js` `grade` áp cổng cho ám màu và độ rực theo độ sáng; v1 82 số đọc được như cũ (`preset-rules.mjs` `MATCH_LENGTHS`, `ai-composer-recipes.js`). Xem [color-match-regions-v148.md](qa/color-match-regions-v148.md).

**Bản trước: v147.** Makeup gửi được tài liệu với ảnh dọc / màn lớn: `source/makeup-lab/document-codec.js` `encodeMasks` thu nhỏ đều mặt nạ quá 1.048.576 điểm (trước báo "mặt nạ quá lớn" ở Xong/Lưu/Nhuộm tóc); `lab.js` `detectFaces` dùng `rayAnalysisSize` (`integration.js`: 1050 px điện thoại / 1440 px máy tính, ≤ giới hạn mặt nạ) cho nhận diện và tách da. Xem [makeup-mask-v147.md](qa/makeup-mask-v147.md).

**Bản trước: v146.** Xóa người chọn theo người: `remove-selection-core.js` `listPeople`/`personAt`/`chosenPeople`/`choosePeople`; `remove-editor.js` khối `remove-people-pick` (nút `removeFindPeople`, ô `removePeopleChips`, số `.remove-person-badge`, viền vàng trên lớp vùng chọn, chế độ `pick-people`, `findPeople`/`pickPeople`/`togglePerson`, danh sách tự bỏ khi đổi ảnh/lớp/bản vá); `remove-ai.js` tách lại từng tư thế trên khung cắt (người nhỏ trong khung). Xem [pick-people-v146.md](qa/pick-people-v146.md).

**Bản trước: v145.** Makeup Lab không còn vỡ/nhảy khi chạm vào ảnh: `source/makeup-lab/preview.js` `scheduleRender` chỉ dựng khung nhẹ khi `state.sliderDrag` (như V5.90); chạm/vẽ/kéo trên ảnh, Cận mặt, đổi công cụ dựng thẳng ở độ nét đầy đủ; `policy` khi phóng dựng đúng khung phóng (2048/3072), khung nhẹ khi phóng = 420 × mức phóng (tối đa 4). Xem [makeup-touch-v145.md](qa/makeup-touch-v145.md).

**Bản trước: v144.** Xóa người: `remove-core.js` `aiCrop` (khung AI từ ảnh gốc, ~2,9 lần vùng xóa, 512–1024 px), `cropMasks`, `liftResult` (đặt kết quả vào "ảnh ảo" cùng tỉ lệ khung, `softEdge`, `crop.factor`), `restoreDetail` (giữ độ sáng AI, sắc theo bản làm mờ, chi tiết mịn từ ô nền thật giống màu và gần nhất; chỉ điểm thuộc vùng xóa); `remove-editor.js` `aiRepair`/`withDetail` trong `run`; `inpaint-core.js` nhận `context`. Thêm người: `people-harmony.js` mới (`cleanEdges`, `measure`, `plan`, `apply`), `compose-editor.js` `personImage` làm sạch mép, `harmonized` hòa theo nền quanh chỗ đặt và toàn ảnh, `people-editor.js` thanh `personHarmony` (`harmony`, mặc định 0,65). Xem [remove-add-people-v144.md](qa/remove-add-people-v144.md).

**Bản trước: v143.** Makeup Lab nét theo màn hình: `source/makeup-lab/integration.js` `rayViewWidth`/`rayIsMobile`/`rayMobileCap` (ảnh ngang theo bề rộng màn hình × DPR, ảnh dọc theo 62% chiều cao, trần 1280; đúng cả khi khung Lab chưa có kích thước), canvas ảnh và khung ổn định (`preview.js`) dùng cỡ đó; `lab.js` `rayBoxColumns` cho `v41AgeBoxBlur`/`skinFinishBlur` (trùng từng bit V5.90, nhanh ~1,7×); `startup.js` canvas tạm `willReadFrequently`; `makeup-lab-editor.js` ảnh đã chỉnh 1280 px. Xem [makeup-sharp-v143.md](qa/makeup-sharp-v143.md).

**Bản trước: v142.** `color-match-core.js`: vùng sáng tối theo thứ hạng (`measure` → `zones`: 10 phần, màu trung bình, ám vùng gần trung tính, độ tản), `fit` chép màu từng mốc theo vùng cùng thứ hạng (`TUNE`), `MODES` tone/balanced/close (Mức giống trong hộp, `color-match.js`), cột lề giao diện cần trơn ≥90% (`isUIColumn`), giới hạn dời màu ±0,1. Xem [color-match-v142.md](qa/color-match-v142.md).

**Bản trước: v141.** Bắt màu ảnh mẫu trên máy: `color-match-core.js` (`detectPhoto` bỏ giao diện ảnh chụp màn hình, `measure` OKLab theo 11 dải sáng và 12 dải màu, `fit` dựng công thức dạng màu phim RAY, `encode` 82 số), `film-looks-adapter.js` áp `P.rayMatch`/`P.rayMatchLook`, `color-match.js` ô Ảnh mẫu trên dải Bộ lọc và hộp khung cắt; khóa mới trong `effect-layers.js`, `session.js`, `filter-strength-core.js`, `adjust-scope-core.js`, `preset-rules.mjs` (`matchLook`). Xem [color-match-v141.md](qa/color-match-v141.md).

**Bản trước: v140.** `ai-composer-core.js`: họ tông `TONE_FAMILIES` (3 họ mỗi cách nhìn, họ = hạt % 3, Phối lại đổi họ), lớp `tone`/`tone-scene` tính từ ám màu đo được (`castEV`, `toneLayers`), `face-glow-N` (60% phơi sáng mặt, trần 0,35 EV, trên elip mềm giao người; không dùng cho kiểu cứu sáng), `face-key-N` elip mềm ×0,7; `makeup-lab-core.js` `lookSmooth` (độ dốc Makeup mượt); `workspace-layout.js` chiều cao bảng chung cho tab chính. Xem [tone-variants-v140.md](qa/tone-variants-v140.md).

**Bản trước: v139.** Tự cập nhật: `sw.js` hỏi lại máy chủ cho mọi tệp (`cache:'no-cache'`) và trả lời phiên bản qua `postMessage`; `app-update.js` kiểm tra bản mới khi app hiện lại, tự tải lại ở Khám phá/Kho ảnh khi an toàn, đang chỉnh ảnh thì hiện thanh Cập nhật (lưu nháp, `session.js` mở lại ảnh). Phát hành: đổi `CACHE` trong `dist/sw.js` và `ray-build` trong `dist/index.html` cùng lúc. Xem [auto-update-v139.md](qa/auto-update-v139.md).

**Bản trước: v136.** Lưu ảnh và nhận diện nhanh hơn, điểm ảnh không đổi: `adjust-scope-core.js` bỏ lượt nền trung tính khi kiểm thấy trùng ảnh vào (`identity`), dựng riêng khung vùng cho lớp chỉ đổi từng điểm (`pointwise`, `renderCropped`), chép khối phần ngoài vùng; `tone-core.js` ánh sáng cục bộ chỉ tính trong khung hình (`inside`); `region-paint-core.js` khung mặt nạ và bỏ dòng toàn 0; `ai-composer-ui.js` nhận diện từ lúc mở bảng; `vision-hub.js` công cụ đến sau vẫn nhận tiến độ. Xem [save-speed-v136.md](qa/save-speed-v136.md).

**Bản trước: v135.** Độc bản AI với ảnh ngược sáng, người đứng xa: RayVision nhìn gần người nhỏ trong khung (`beauty-runtime.js` `zoomPeople`, bật qua `vision-hub.js` `zoom:true`), trời trong xanh rực giữ sắc lam (`clearSky` trong `applyPalette`), lớp `backlight-fill` dùng Đèn bù ngoài trời, chừa quầng mặt trời và người (`ai-composer-core.js`). Xem [backlight-v135.md](qa/backlight-v135.md).

**Bản trước: v134.** AI Composer dựng 16 lớp nhanh gấp khoảng 2 lần, điểm ảnh không đổi: mặt nạ vùng nhớ theo nội dung và làm mềm nhanh hơn (`region-paint-core.js`), độ phủ đọc theo hàng và bỏ qua dải không cần trộn (`adjust-scope-core.js`), khóa bộ nhớ lớp bỏ siêu dữ liệu (`effect-layers.js`), Composer so trạng thái qua `peek()`. Xem [composer-speed-v134.md](qa/composer-speed-v134.md).

**Bản trước: v133.** Makeup Lab giữ ảnh ở khung lớn trên điện thoại: trang chủ ẩn thanh tiêu đề khi Lab mở (`makeup-lab-editor.js` + `studio.css`), Lab trong RAY không tự nâng bảng, hàng chọn/bảng gọn hơn (`source/makeup-lab`). Xem [lab-immersive-v133.md](qa/lab-immersive-v133.md).

**Bản trước: v132.** Thêm bản Gọn màu vào Màn hình chính mở đúng 25 màu: `dist/manifest-gon-mau.webmanifest` (start_url `./?bo-loc=gon#home`), `filter-set.js` trỏ manifest này và giữ `?bo-loc=gon` trong địa chỉ. Xem [home-screen-gon-v132.md](qa/home-screen-gon-v132.md).

**Bản trước: v131.** Makeup Lab giữ ảnh ở khung lớn sau khi nhận diện mặt: chỉ cuộn do người dùng mới nâng bảng (`source/makeup-lab/lab.js`, `integration.js`). Xem [lab-layout-v131.md](qa/lab-layout-v131.md).

**Bản trước: v130.** Mặt ảnh quá tối không còn ám vàng: lớp AI Composer "Cân màu da" (`face-color-N`, phơi sáng riêng từng kênh theo màu da mô phỏng sau khi nâng sáng), bỏ công thức "ám xanh thì cộng ấm". Xem [skin-colour-v130.md](qa/skin-colour-v130.md).

**Bản trước: v129.** Nhận diện AI một lần cho mỗi ảnh: `vision-hub.js` (RayVision) dùng chung cho Makeup/Nhuộm tóc/Chỉnh dáng/AI Composer; Makeup Lab nhớ kết quả và chia sẻ mốc mặt. AI Composer một chạm xử lý người ngược sáng thành bóng và núi sương. Xem [vision-once-v129.md](qa/vision-once-v129.md).

**Bản trước: v128.** AI Composer có kiểu **Độc bản AI** (đứng đầu, chọn sẵn): AI đọc ảnh rồi chồng màu, đánh sáng tối theo hướng nắng, đèn mặt và điểm sáng quang học bằng lớp RAY có sẵn. Sửa mặt nửa nắng nửa bóng bị bệt, trời u ám bị tô mảng và vết loang ở Creative. Xem [ai-signature-v128.md](qa/ai-signature-v128.md).

**Bản trước: v127.** Bản Gọn màu hết giật khi dùng AI: nhớ kết quả Chi tiết/Khử mờ/Đèn bù sáng theo dấu vân điểm ảnh, bản nháp không có Chi tiết khi đang kéo và ở ảnh nhỏ preset, engine Chi tiết/Đèn bù sáng nhanh hơn. Xem [speed-v127.md](qa/speed-v127.md).

**Bản trước: v126.** Sửa nhận diện AI treo (mặt nạ tư thế trên CPU làm sập WASM; vùng người lấy từ bộ tách người nhiều lớp), Chỉnh dáng tự nhận diện, Makeup gọn. Xem [ai-recognition-v126.md](qa/ai-recognition-v126.md).

**Bản trước: v125.** Bản Gọn màu (25 màu sắc nét, đậm đà + Gốc) ở link riêng `/gon-mau/` của GitHub Pages (chế độ nhánh, chuyển tới `/dist/?bo-loc=gon`); `/dist/` 90 màu và link gốc giữ nguyên. Xem [curated-filters-v125.md](qa/curated-filters-v125.md).

**Bản trước: v124.** AI Composer: Đèn bù sáng theo từng điểm ảnh cho mặt trong bóng (bỏ mảng sáng có viền), ánh sáng tập trung vào người ở mọi nhóm màu; thanh Đèn bù sáng trong Chất phim. Xem [person-light-v124.md](qa/person-light-v124.md).

**Bản trước: v123.** Sửa nguồn ảnh khi mở lại Makeup và lỗi Xong báo chưa có ảnh; giảm tải xem trước bằng khung nhẹ khi kéo và bộ đệm. Giữ đầy đủ V5.90, nhuộm tóc, AI tự make và Các look. [Hướng dẫn Makeup](MAKEUP-LAB-HANDOFF.md) · [Hướng dẫn AI Composer](AI-COMPOSER-HANDOFF.md).

Lần nhập nguồn v115 ban đầu bổ sung dự án đầy đủ từ nguồn RAY v115 đã phát hành, gồm 598 file nguồn/tài nguyên: editor, các engine chức năng, backend, mô hình AI, font, kiểm thử, cấu hình build và wrapper Android/iOS. Nguồn được đối chiếu với ZIP đã kiểm chứng SHA-256 `a49f66acd5a105088be27fdd99c3acb1416d28b6f04495a471432b8100113a3b`; commit nguồn RAY là `9c186b9f9d93356b10fbf7f3e3ec48f633766fbe`.

## Bắt đầu

Dùng Node.js từ 22.13 trở lên. Clone repo hoặc tải **Code → Download ZIP**, giải nén rồi mở terminal trong thư mục có `package.json`:

```sh
npm ci
npm run dev:local
```

Mở `http://localhost:4173`. Hướng dẫn đầy đủ, yêu cầu chạy kiểm thử và cấu hình backend nằm trong [SOURCE-HANDOFF.md](SOURCE-HANDOFF.md).

## Chọn đúng nguồn để sửa

- Lõi editor: 29 phần JavaScript cùng HTML template/CSS trong `source/editor/`.
- Các engine đã độc lập: theo đường dẫn trong `source/module-map.json`, phần lớn ở `dist/darkroom/`.
- Trang chính/Photobooth và tài nguyên public: `dist/`.
- Backend chia sẻ công thức: `server/`, `api-server/`.
- Xuất frontend cho hosting khác: `npm run build:web`, lấy output trong `build/web/`.

Hai file `index.html` và `RAY-PHOTO-v48.html` từng được tải lên gốc repo vẫn được giữ nguyên để tham khảo. Chúng không phải entry point của quy trình phát triển v115. Server local phục vụ app hiện hành từ `dist/`; sửa lõi trong `source/editor/` rồi chạy `npm run source:build` và các kiểm thử phù hợp.

Repo GitHub không tự triển khai lên website RAY đang chạy. Các quy trình GitHub Pages hoặc hosting khác cần được cấu hình riêng. API chia sẻ cần database riêng; ảnh/nháp trên thiết bị và dữ liệu database của website hiện hành không nằm trong mã nguồn.

## Kiểm chứng bản hiện hành

Bản v123: **916 bài, 914 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Adapter 29/29; native Lab 14/14; tích hợp nguồn/lưu 13/13; preview 12/12. Chặn tác vụ nhận diện, Xong và lưu bước cũ ghi nhầm vào phiên mở lại. Nguồn ảnh chuyển trực tiếp, thao tác lưu riêng của Lab tạo PNG trễ khi cần.

208 tài nguyên khớp hosting/portable; 90 script ngoài hợp lệ; 39 kiểm tra chạy trên module giải mã từ HTML standalone đều đạt. 134 file engine/preset được bảo vệ giữ nguyên; bộ dựng mỹ phẩm và export không đổi công thức. [Báo cáo v123](qa/makeup-performance-v123.md). Commit nguồn Sites: `0dc24eab5391480d58775bd3f6adde74ec63f325`. Tag riêng: `v123`.

Preview giới hạn kích thước khi kéo, hoàn thiện khi nghỉ, giữ tối đa hai ảnh đã dựng. Đổi tab/cuộn không tính lại mỹ phẩm khi thông số vẫn giữ. Lượt dựng Finish Skin chi tiết đầu tiên còn nặng; số đo Canvas Node là CPU nội bộ, chưa phải kiểm tra Safari/iPhone thật.

## Kiểm chứng v122 trước đó

Bản v122: **104 kiểm tra liên quan đạt, 0 lỗi**, gồm adapter 23/23 và native Lab 14/14. Handler AI và applyLook gốc thực sự chạy; đổi đúng người, giữ nguồn, mặt nạ, công thức và tóc. Thanh bốn nút luôn thấy; AI thiếu mặt có hướng dẫn/nhận diện. Không đổi thuật toán mỹ phẩm/AI/look hay nhuộm tóc.

208 tài nguyên khớp hosting/portable, 90 script ngoài và Lab nhúng hợp lệ; 14 kiểm tra native chạy trên chính module giải mã từ HTML standalone đều đạt. 134 file được bảo vệ cùng lõi makeup/codec/lab.js giữ nguyên. [Báo cáo v122](qa/makeup-navigation-v122.md). Commit nguồn Sites: `769b34f75cc251a2c2e10d2c3e898a1529a64346`. Tag riêng: `v122`.

Trong Makeup: **Nhuộm tóc / AI tự make / Các look / Chỉnh tay**. Chuyển màn không tự áp công thức; chọn nút AI gốc hoặc một look sau khi nhận diện mặt để áp dụng. Chỉnh tay nhớ công cụ cuối.

## Kiểm chứng v121 trước đó

Bản v121: **880 bài, 878 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Adapter 21/21 và native Lab 11/11; toàn bộ mắt/mi/mày/lens/gloss thực sự dựng được và giữ thông số. Không chồng mày cũ lên scope full; nháp v120 vẫn giữ pixel mày cũ đến khi người dùng áp dụng Lab đầy đủ. Nhuộm tóc nhận đúng giá trị, không bị thay engine.

208 tài nguyên public khớp hosting/portable; 90 script ngoài và module Lab nhúng hợp lệ; 11 kiểm tra native chạy trên chính module giải mã từ HTML standalone đều đạt. 134 file engine/preset được bảo vệ giữ nguyên. [Báo cáo v121](qa/makeup-lab-v121.md). Commit nguồn Sites: `8867f6f164c4bef62ac2fc6c061b65ead6e2b3c1`. Tag nguồn riêng: `v121`.

Mục **Makeup** mở giao diện V5.90 đầy đủ. Có hai lựa chọn Makeup V5.90 / Nhuộm tóc; trong menu ⋯ của Lab có **Nhuộm tóc RAY** để giữ phần đang chỉnh rồi sang tóc. Nguồn chỉnh ở `source/makeup-lab/`, adapter ở `dist/darkroom/makeup-lab-*.js`. Nhuộm tóc tiếp tục ở `hair-core.js` và `hair-editor.js`.

## Kiểm chứng v120 trước đó

Bản v120: **868 bài, 866 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Có kiểm tra pixel thật bằng toàn bộ module V5.90; da/môi/má độc lập, không lỗi lớp, giữ alpha, bản vá, cường độ 0%, lưu/mở và hình học. Build hosting/standalone/portable đã đối chiếu **208 tài nguyên public**, 90 script ngoài và các script Lab nhúng; 6 kiểm tra native chạy trên chính module giải mã từ HTML standalone đều đạt. **134 file** engine/preset được bảo vệ giữ nguyên, gồm tóc, mày, AI Composer, Body và Photobooth. [Báo cáo v120](qa/makeup-lab-v120.md). Commit nguồn Sites: `65bfc59f18c11724fc139942d023e530eef98f1e`. Tag nguồn riêng: `v120`.

Mở **Makeup → Da / Môi / Má hồng → Mở Makeup V5.90**. Các tab RAY giữ vị trí hiện tại; Lab dùng giao diện có sẵn trong tệp cung cấp. ✓ Xong giữ tài liệu chỉnh, không thay nguồn bằng PNG; mở lại để sửa/bỏ riêng. Mã mới ở `source/makeup-lab/` và adapter `dist/darkroom/makeup-lab-*.js`. Tóc vẫn nằm ở `hair-core.js`, `hair-editor.js`. Hai HTML cũ tại gốc repo được giữ nguyên.

## Kiểm chứng v119 trước đó

Bản v119: **839 bài, 837 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Kiểm tra trên ảnh núi và hoàng hôn bằng các engine RAY: da sáng riêng, áo đen giữ đậm, trời hoàng hôn gần nguyên; hạt và phần chi tiết yếu của ảnh gốc vẫn còn. Ảnh, landmark và mask không nằm trong repo. Build hosting/standalone/portable đã kiểm tra: 200 tài nguyên public, 87 script standalone và 40 nhóm module; 41 file engine/preset/editor được bảo vệ giữ nguyên. [Báo cáo v119](qa/ai-composer-regional-v119.md). Commit nguồn Sites: `38700d3e46307e76fbdd22fa91e9ab149ffcb1b2`. Tag nguồn riêng: `v119`.

Công thức cũ không tự đổi. Chọn **AI Composer → Cứu sáng & nét → Tự phối ảnh/Phối lại** để tạo công thức bằng điều phối v119. Từng vùng/bước vẫn chỉnh, tắt hoặc xóa được.

## Kiểm chứng v118 trước đó

Bản v118: **827 bài,825 đạt,0 lỗi,2 bỏ qua** (mô hình tùy chọn). Ba ảnh tham chiếu nhận diện/khoanh người tự động; ảnh và mask không nằm trong repo. Build hosting/standalone/portable đã kiểm tra:200 tài nguyên public và87 script standalone. [Báo cáo v118](qa/ai-composer-severe-v118.md). Commit nguồn Sites:`e3e4700a9d13ef38449602afb864c9ea3e4e6855`. Tag nguồn riêng:`v118`.

## Kiểm chứng v117 trước đó

Bản v117: `npm test` có **810 bài, 808 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Build hosting, standalone và portable đã kiểm tra; 200 tài nguyên public khớp nguồn. Có kiểm tra qua engine thật trên ảnh bóng tay che mặt; ảnh/mask thử không đưa vào repo. [Báo cáo v117](qa/ai-composer-person-v117.md). Commit nguồn Sites: `d5113c75e56770e794f856b800f8cfeef6616a76`.

Các module AI nằm trong `dist/darkroom/ai-composer-*.js`; Claude có thể tiếp tục sửa trực tiếp cùng repo. Nguồn v117 được gắn tag riêng, không ghi đè gói ZIP cũ.

## Kiểm chứng bản nhập trước

Bản v116 đã qua 796 kiểm thử: 794 đạt, 0 lỗi, 2 kiểm thử mô hình tùy chọn bỏ qua. 29 phần JS lõi và native bridge giữ nguyên nội dung; các engine Nắng Phố/Khử mờ/Chi tiết ở file độc lập. Bảo vệ vùng sáng, lớp cũ và nháp cũ được hậu kiểm khi đưa lên Sites. Báo cáo v116: [film-clarity-v116.md](qa/film-clarity-v116.md). Commit nguồn Sites cùng phiên bản: `0366c30b9a5b07dd2ec30b0474bbe667c4551b38`.
