# Light Recovery v2 — kiểm kê kiến trúc ở mốc 0

Phạm vi: đọc đặc tả v2 ngày 04/12/2026, `AGENTS.md`, manifest editor, module map, AI Composer handoff và thân các module dưới đây. Đây là kiểm kê mã nguồn và thiết kế điểm tích hợp; **không phải kết luận nguyên nhân halo trên ba ảnh tham chiếu**. Tại lúc bắt đầu kiểm kê, HEAD là `a5ab14a4d1b34b4e2b70041550cfd6bbc13b0f57`, cùng thay đổi bố trí v156 đang được kiểm tra cục bộ. Không phát hành trong mốc này.

## Symbol và đơn vị thực tế

| Nơi | Symbol thực tế | Đơn vị/hành vi cần giữ |
|---|---|---|
| `ai-composer-core.js` | `analyze`, `recoveryAnalysis`, `recoveryZone` | Luma histogram là tổng trọng số **sRGB** `.2126/.7152/.0722`, chuẩn hóa 0–1. `noise` hiện là median residual Laplace sRGB, không phải SNR vật lý. Không áp ngưỡng histogram đó vào RGB tuyến tính. |
| Cùng file | `describeRegion`, `faceLightRegions`, `skinVector` | Nhận bản đồ qua `normalizedPlane`; vector hóa vùng người ở lưới tối đa 384, contour `.62`, tối đa khoảng 900 điểm, feather `.24`. Vùng mặt/da và vùng người là các trường khác nhau. |
| Cùng file | `relightPeople`, `skinBalance`, `rescueStyle` | Bù mặt, bóng mặt, da ngoài mặt, thân; các kiểu rescue là `backlight`, `restore-detail`, `film-recovery`. `skinBalance` có chuyển sRGB→linear để tính gain nhưng mã hóa cân màu bằng tham số Tone. Các lớp này vẫn là lượt render riêng. |
| Cùng file | `generate`, `scale`, `adapt` | `generate` hiện dựng 3–5 phương án. `scale` chỉ nhân các khóa số trong `EFFECTS`; hình học, mode, seed và vector được sao chép. `adapt` chuyển chênh lệch so với `targetIntent.baseline`, giữ lớp tắt/xóa và chỉnh tay; mở không thích ứng trong runtime dùng nguyên components đã lưu. |
| `tone-core.js` | `exposureLUT`, `applyPixels` | `toneExposure`, `toneLocalEV`: EV, clamp từng lượt −2…+2. Exposure giải mã sRGB, nhân `2^EV`, mã hóa lại và clamp từng kênh. `toneBrightness`, `toneShadows`, `toneHighlights`, `toneWhites`, `toneBlacks`: hệ số −1…1 trên đường cong luma sRGB, không phải EV. |
| Cùng file | `regionMask`, `regionWeight` | Tâm/radius chuẩn hóa theo trục ảnh; góc độ; feather 0–1. Trường hình học độc lập có thể tái sử dụng cho nguồn sáng. Tone cục bộ hiện biến đổi màu trước rồi nội suy **delta sRGB** bằng trọng số vùng và opacity. |
| `light-core.js` | `geometry`, `focusRaster`, `withGeometry` | Adapter hình học cho gradient nắng/flare và focus của renderer gốc. `geometry` dùng radius theo cạnh dài, aspect .25–4, góc độ. **Không có API tái chiếu sáng vật liệu hay compositing linear RGB** trong module này. |
| `clarity-core.js` | `dehazeField(data,W,H,amount,area)`, `apply(image,options)` | `dehaze`, `fill`, `detail` là mức 0–1. `dehazeField` có `area` để không lấy mẫu qua miền bị loại. Thứ tự trong `apply`: dehaze → fill → detail. |
| Cùng file | `applyFill` (nội bộ) | Có guided base luma, gain RGB tuyến tính, giữ vật liệu gần đen và shoulder theo peak chung. Nguồn gain phụ thuộc độ sáng base; **chưa có tâm/hướng/falloff nguồn đèn độc lập**. Không thể coi đầu vào `fill` là một trường flash hình học. |
| Cùng file | `applyDetail` (nội bộ) | Hai dải tần, ngưỡng residual, hạn chế clipping. Không có API giảm nhiễu chroma/luma chuyên biệt trước lift. Detail không đồng nghĩa denoise. Xử lý theo dải 128 hàng với overlap, `unit=W/1200`. |
| `clarity-adapter.js` | `apply`, `clearCache`, `liveDrag` | Gắn ở `bodyWarp`, trước LUT. Dehaze lấy `RayAdjustScope.weight` khi có vùng. Cache tối đa 3 kết quả, tổng 4M pixel; không giữ export lớn. Detail có thể bỏ lúc kéo nháp, được dựng lại sau thả. |
| `region-paint-core.js` | `raster`, `sampler`, `contours` | Vector/lasso/cọ → alpha mềm; sampler song tuyến, có `rows` và bounds. Cache theo nội dung nét, không theo identity mảng. Không thay phép blur cũ hay contour threshold để che halo. |
| `adjust-scope-core.js` | `weight`, `blendPixels`, `blendCanvas`, `renderScoped`, `pointwise`, `neutral` | Stack vùng là **tích coverage**. Blend hiện thực hiện trên byte sRGB có alpha; `renderCropped` chỉ dùng cho lớp pointwise và bounds ≤60% ảnh. Một helper theo tọa độ toàn ảnh không được bị phân loại pointwise. |
| `effect-layers.js` | `renderApplied`, `active`, `cleared`, `pass`, `setState`, `previewCache` | Mỗi lớp bật là một lượt render, nguồn của lượt sau là canvas trước. Retouch chỉ ở lượt đầu; khung/stamp ở lượt cuối. Cache chỉ dành preview, khóa `[p,focus,sun,leak]` + phụ thuộc retouch. `active`/`cleared` chỉ biết danh sách effects hiện có. |
| `vision-hub.js` | `ensure`, `peek`, `resampleMaps`, `splitPeople` | Cache theo object ảnh trong WeakMap; các worker job nối đuôi, model mở/đóng tuần tự. Hub trả maps, faces, poses, instances. `resampleMaps` giữ skin/hair/foreground nhưng không giữ thêm ownership hoặc cờ `personGuided` tùy ý. `splitPeople` dùng pose gần nhất, không phải xác suất instance hoàn chỉnh. |
| `beauty-runtime.js` | `engine`, `zoomPeople`, `task('face')` | FaceLandmarker mặc định tối đa **10 mặt**, giữ `x,y,z` (z được đổi theo tỉ lệ crop), nhưng không bật transformation matrices. `zoomPeople` hiện chỉ khi không có mặt và chỉ xử lý tối đa **3 crop**. Không có normal map đã hiệu chuẩn. |
| `ai-composer-ui.js` | `imageData`, `recognize`, `refineRecognition`, `capture`, `paint`, `restore` | Phân tích chính 256px, có detail proxy 512px. Dùng Vision Hub trước, bản đồ Composer ≤512px. Refine point-object hiện từ chối nếu >3 mặt; ghép foreground bằng max nên không giữ ownership từng người. Không gọi `segment()` chung trạng thái Xóa vật. |
| `ai-composer-runtime.js` | `analyzePhoto`, `paint`, `setIntensity`, `compose`, `loadRecipe` | Cache analysis/source; intensity gọi `scale` và `host.paint` từ cùng `base`, không nhận diện lại. Có ticket loại job cũ, snapshot, compare, undo và bảo vệ chỉnh sửa bên ngoài. Chưa có brightness riêng hoặc QC proxy loop. |
| `ai-composer-recipes.js` | `params`, `component`, `summary`, `recovery`, `validate`, `create` | JSON thuần, allowlist, số hữu hạn/range, chặn accessors/prototype. Format v1, ≤32 components, ≤8MiB; recovery v1 hiện **≤3 faces**. Không lưu raster. Trường mới cần validator rõ ràng; thêm thuộc tính không tự được giữ. |

## Thứ tự render hiện tại

Manifest lắp 29 phần native. Các adapter classic được thực thi theo `browserDeclarationOrder`, không theo vị trí hàm trong tài liệu. Tại native `render`:

1. Vẽ input vào canvas; `beautyApply`.
2. `bodyWarp` gốc, rồi chuỗi wrapper theo thứ tự thực thi: Tone → Thu Nhật → Clarity (dehaze/fill/detail) → FilmLook. Các adapter thêm muộn tiếp tục bọc chuỗi này.
3. `buildLUT(P)`, gồm Film Exposure, màu và contrast; unsharp/soft, film optics/print clear.
4. Flash cũ screen + multiply, nắng/flare/optics, texture, frame/stamp theo renderer native.
5. Adjust Scope bọc render của từng lớp: dựng bản tác động và bản trung tính rồi trộn coverage; đây là blend sRGB ở **ngoài** Tone/Clarity.
6. Effect Layers bọc toàn stack. Mỗi component giữ thứ tự, render nối tiếp; cuối cùng dựng pending P/decorations. Các wrapper Compose/background/remove/doodle bên ngoài tiếp tục theo chuỗi hiện có.

Vì vậy một loạt EV riêng ở subject/face/shadow có tổng tác động phụ thuộc thứ tự nonlinear và mask, không thể cộng các số `toneExposure` rồi xem là gain cuối. Việc render từng lớp ở cùng seed/input và đo delta là bắt buộc trước khi quy lỗi.

## Preview và export

`runtime-profile.js` tạo preview 800/1024…1440px tùy chế độ. `preview-quality.js` refine từ nguồn giữ lại, plan tối đa 1.6M pixel; màn hình giới hạn cạnh 2400/3M pixel, DPR tối đa 3. `preview-texture.js` đổi cách hiển thị grain ở preview, không thay recipe/export.

Đường export thực tế được `quality-editor.js` ghi đè handler native cũ: `RayQualityExport.exportFile` → `RayQuality.output({source,...render})`. Ảnh lấy từ source, long edge do người dùng chọn, cap hiện hữu 16MP; chỉ khi lỗi mới thử .75/.5. **Không dùng canvas preview hoặc preview cache làm nguồn xuất.** Adapter mới phải được gọi qua cùng `render` cho cả preview/export và dùng tọa độ chuẩn hóa để trường sáng không thay đổi theo kích thước buffer.

## Khả năng native và phần thiếu đã xác nhận

Có thể dùng ngay Tone.regionMask cho trường hình học; Vision Hub/Face Mesh cho anchor và số đo; Scope.weight/Region Paint cho coverage, bounds và chỉnh vùng; Clarity cho dehaze có miền và detail có ngưỡng; Layers/Runtime cho stack, baseline, cache, undo và hủy job.

Chỉ ghép tham số hiện hữu **không biểu diễn đúng toàn bộ** yêu cầu v2: Light là geometry-only; fill thiếu nguồn đèn độc lập; local Tone và Scope blend delta trong sRGB; các pass người riêng không có ownership chuẩn hóa hoặc gain budget chung. Điều này là bằng chứng thiếu năng lực API, **không phải bằng chứng một lớp cụ thể đã gây halo trong ảnh thật**. Sau audit pixel, một helper quang học nhỏ, opt-in và có version là hợp lý. Chưa cần model/dependency mới. Hướng dẫn v117 “không thêm renderer riêng” phải được đọc cùng chỉ thị mới: dùng native trước, chỉ thêm helper khi chứng minh phần thiếu.

## Điểm tích hợp tối thiểu được đề xuất, chưa triển khai

- Thêm một descriptor có version cho nhóm mới (tên ví dụ `rayRecovery`, chưa là API cam kết), chứa tham số scalar và geometry chuẩn hóa có giới hạn. Một field nhóm mặt–cổ–thân trên dùng chung hướng/falloff; per-person chỉ có đo sáng/confidence/ownership, không phải sáu ellipse tăng sáng cộng độc lập. Vector vùng có thể lưu; raster/maps chỉ cache cục bộ theo source + crop/geometry.
- Tách `illumination` không có silhouette, `coverage` từ Scope/Paint, `material/confidence/headroom` và contribution cuối. Tính linear RGB một lần trong helper, shoulder có identity ở EV=0; tổng coverage ≤1. Áp alpha đúng một lần. Flash-only giữ nguyên byte nền chắc chắn ở ngoài coverage. Không làm tối nền theo mask đảo để tạo flash.
- Hook opt-in ở lượt pixel trước LUT (cùng cơ chế wrapper `bodyWarp`) là điểm nhỏ, nhưng **phải xử lý outer Scope**: nếu helper đã đọc coverage thì không được blend lại ngoài renderScoped. Hai cách cần chọn sau baseline: descriptor tự mang coverage và giữ p.adjustRegion=all ở riêng lượt này; hoặc nhánh version-gated để Scope chuyển giao coverage cho helper và bỏ lần blend sRGB bên ngoài. Không sửa đường legacy.
- `effect-layers.active/cleared/setState` cần nhận biết/reset descriptor mới. Nếu không, UI xem lớp mới là trung tính, hoặc tham số còn lại trong P sau đổi lượt. `AdjustScope.neutral` phải xóa hiệu ứng mới, `pointwise` phải từ chối helper không gian; không tận dụng crop khi thiếu offset toàn ảnh.
- Codec phải allowlist descriptor lồng, giới hạn số đèn/người/vector, ranges hữu hạn và reject pixel arrays/raster. Metadata `analysis` chỉ lưu số đo/phiên bản, không mask. Scalar `brightness` −100…100 và intensity 0…100 là trạng thái khác geometry. Endpoint 0 phục hồi base chính xác; 100/brightness0 khớp auto. Chỉ energy/EV/detail/veil được scale, không scale mode/ID/anchor/mask/ownership.
- Thêm ID mới, giữ toàn bộ ID lịch sử. Không thay `generate`/`scale`/`adapt` legacy ngầm khi mở công thức cũ. Nhánh v2 có baseline riêng; adapt ảnh mới nhận diện lại, giữ lớp đã tắt/xóa và chênh chỉnh tay. Mở không thích ứng phải đi đúng renderer version đã lưu.
- Mở giới hạn nhiều người theo nhánh v2 đồng bộ ở core, UI refine và codec. FaceLandmarker đã có thể trả 10 mặt, nhưng chỉ tăng limit core/codec không giải quyết crop thiếu người hoặc ownership. Không thay Makeup/tóc; tái dùng Hub và làm crop/retry có ngân sách trong Composer nếu cần.
- Brightness/intensity chỉ đổi plan từ snapshot/cached fields. `analyzePhoto` không được gọi lại khi kéo. QC là tối đa 1–2 vòng trên proxy **của đầu vào thực tại điểm chèn**, không phải ảnh gốc nếu trước đó có lớp người dùng; phát hiện lỗi thì giảm đúng nhóm gain/veil/detail, không thêm feather hoặc blur ảnh cuối.

## Kiểm chứng còn phải thực hiện

Đây là audit mã nguồn; chưa thực hiện pixel baseline, benchmark, test offline hoặc nghiệm thu ảnh thật trong tài liệu này. Các ảnh gốc A/B/C chưa có trong các attachment hiện tại. Cần kết quả per-layer từ mốc 0 trước khi chốt helper, rồi test ground truth/alpha lệch/overlap/transition vật liệu, legacy frozen pixels, recipe, export và toàn app. Cần kiểm tra request mạng ở offline vì model engine có fallback roots; việc không có API inference không tự chứng minh mọi asset đã đóng gói/cached.
