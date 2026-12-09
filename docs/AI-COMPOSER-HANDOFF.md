# Tiếp tục phát triển RAY AI Composer

Bản v158 sửa đo sáng quá yếu và thêm cân sắc da bằng `skinBalance`/Tone LUT hiện hữu. Descriptor v2 có tùy chọn `person.balance={color,amount≤0.3}`; phép đo mặt có `warmCast`/`tintCast` tùy chọn. Công thức không có các trường này giữ nguyên nhánh render. Xem [bằng chứng v158](qa/light-recovery-v158-metering.md).

Mã nguồn AI nằm trong repo RAY PHOTO cùng các engine, model và kiểm thử của toàn bộ dự án. Claude hoặc một công cụ phát triển khác có thể tiếp tục sửa các file này bằng workflow Git thông thường; hướng dẫn chạy độc lập nằm trong [SOURCE-HANDOFF.md](SOURCE-HANDOFF.md).

## Cuộn mượt và gộp kiểu cứu sáng — v174

**Cuộn cảm ứng.** Các hàng cuộn ngang (nút kiểu, phương án, lớp, thanh trượt, danh mục…) đặt `touch-action:pan-x`. Trình duyệt lấy giao của `touch-action` từ điểm chạm lên tới khung cuộn, nên vuốt dọc bắt đầu trên các hàng đó không cuộn được bảng cha: bảng AI Composer chỉ cuộn được từ 7/11 điểm vuốt, Điều chỉnh 3/7 — cảm giác khựng/lag. Nay dùng `touch-action:pan-x pan-y` (vẫn chặn phóng to hai ngón); vuốt ngang vẫn cuộn hàng, vuốt dọc cuộn bảng: 11/11 và 7/7. Đừng đặt lại `pan-x` một mình cho phần tử nằm trong khung cuộn dọc. Đo bằng `Input.dispatchTouchEvent` (CDP); `synthesizeScrollGesture` không cuộn được trong Chromium headless nên không dùng để đo.

**Cứu sáng.** Ngược sáng mạnh, Khử mờ ánh sáng và Cứu chi tiết chỉ khác AI tự cứu sáng vài hệ số (EV ×0,85–1,25, khử mờ .55/.8, chi tiết .38/.72); trên ảnh thử, chênh trung bình < 0,3/255. Bộ chọn nay có bốn lựa chọn khác nhau thật: **AI tự cứu sáng · Flash máy ảnh · Flash mềm hoàng hôn · Flash phim tối ấm** (`Core.getVisibleRecoveryStyles()`; `getRecoveryStyles()` vẫn trả đủ 7 mã). AI tự cứu sáng tự làm phần việc của ba kiểu kia theo bằng chứng đo được:
- `backK = scores.backlight × (1 − .5·lowLightNoise)`: người ×(1 + .25k) + .08k EV (≤ maxEV), cảnh ×(1 − .15k).
- `veilK = smooth(.32,.72, max(veil, .75·flareStreak))` (tắt khi nhiễu tối ≥ .7): khử mờ .55 + .25k, người ×(1 − .10k).
- `detailK = (1 − smooth(.25,1.1, nhu cầu sáng)) × edgeConfidence × (1 − trueBlur)`: chi tiết .38 + .34k, giảm nhiễu ×(1 + .15k). Không tự thêm lớp khi ảnh đủ sáng.

Cứu sáng & nét (`restore-detail`, alias `backlight`) rời bộ chọn màu; `styleCuration` trỏ về `recovery-auto-v2`. Mã cũ (kể cả ba mã v2 đã ẩn) vẫn mở, lưu, phối lại và dựng đúng như trước; mở công thức cũ thì nút AI tự cứu sáng sáng lên, bấm Tự phối mới dùng `recovery-auto-v2`.

## Light Recovery v2 — v157

Nhóm **Cứu sáng** mới là thuật toán opt-in, tách khỏi các kiểu phối màu cũ. UI lấy sáu kiểu qua `Core.getRecoveryStyles()`; mặc định `recovery-auto-v2`, một phương án với thứ tự noise → veil → light → detail. `Core.styles`/`getVisibleStyles()` lịch sử và preset thường vẫn giữ nguyên. Mở recipe cũ không thích ứng không tự chuyển renderer; 24 frozen RGBA legacy đã được đối chiếu từng byte.

Bảy module mới nằm trong `dist/darkroom/`, được khai báo tại `source/module-map.json` và tải theo thứ tự trong template:

| File | Trách nhiệm |
|---|---|
| `light-recovery-core.js` | Descriptor v2, field độc lập mask, vật liệu, linear delta và giới hạn EV/biên |
| `light-recovery-adapter.js` | Chỉ bật v2 khi có descriptor; giữ đường pixel legacy |
| `light-recovery-restoration.js` | Noise có giới hạn bộ nhớ; tái dùng native Clarity cho veil/detail với quyền tác động riêng |
| `ai-light-recovery.js` | Analyze/generate/scale/adapt và một plan chất lượng, không random tone |
| `ai-light-recovery-recognition.js` | Hoàn thiện Mesh qua crop nguồn bằng model có sẵn, không dựng khuôn mặt |
| `ai-light-recovery-review.js` | Đo sau prefix và QC proxy thật; không gọi nhận diện |
| `ai-recovery-workspace.js` | Đọc đúng điểm chèn qua `RayLayers.renderSnapshot`, cache theo ảnh/geometry/baseline và đóng tài nguyên |

Hai thanh chính dùng `Runtime.setControls`: cường độ 0–100% và độ sáng −100…+100 với offset thích ứng tối đa ±0,7 EV. Chúng tính lại từ cùng snapshot/guidance, không thay field/mask hoặc chạy lại nhận diện; 0% trả trạng thái trước nhóm. Runtime QC tối đa hai lần đánh giá, giảm/tắt đúng stage không an toàn thay vì blur ảnh hoặc tăng Feather. Sửa permission dùng giao dịch Region Paint/Adjust Scope và `RaySession.suspendTransient`; recipe chỉ có descriptor/vector có giới hạn, không pixel/raster/embedding. Color Engine, Makeup Engine và model không bị viết lại.

Đọc [đặc tả đầy đủ](specs/RAY_AI_Light_Recovery_v2_Natural_Flash_Anti_Halo.md), [audit M0](qa/light-recovery-v2-baseline.md), [M1 anti-halo](qa/light-recovery-v2-m1-validation.md), [M2 restoration](qa/light-recovery-v2-m2-restoration.md), [M3 tích hợp](qa/light-recovery-v2-m3-review.md) và [M4 bằng chứng/giới hạn](qa/light-recovery-v2-m4-validation.md) trước khi sửa. Bằng chứng ảnh thật và trạng thái kiểm tra cuối nằm ở M4; không coi bản nâng cấp là đã khôi phục mọi mặt hoặc mọi dữ liệu tối. Các mục phiên bản phía dưới là lịch sử của pipeline cũ, không dùng chúng để thay đổi hành vi v2 ngoài descriptor opt-in.

## Phạm vi v117

Chỉ chỉnh công thức và giao diện AI Composer. Toàn bộ màu trong Bộ lọc thường, ID, thứ tự và thông số gốc của chúng được giữ nguyên. Engine pixel, Makeup, tóc, chỉnh dáng và Photobooth không được viết lại trong thay đổi này.

- Lựa chọn **Cứu ngược sáng** và **Phục hồi sáng & nét** được gộp trên giao diện thành **Cứu sáng & nét**, dùng ID `restore-detail`.
- `Core.styles` và `Core.STYLES` vẫn giữ các ID lịch sử, gồm `backlight`. UI dùng `Core.getVisibleStyles()` và thông tin alias; không xóa ID cũ khỏi validator công thức.
- Mở công thức cũ không thích ứng giữ nguyên ID và tham số đã lưu. Thao tác tự phối mới dùng lựa chọn hiển thị hiện hành; phối lại một công thức cũ vẫn giữ ID của công thức đó.
- Runtime chỉ gộp các phương án có cùng tác động: giữ thứ tự lớp, tham số, vị trí và các seed thực sự được engine sử dụng. Một phương án khác tham số hoặc khác chất ảnh ngẫu nhiên vẫn là lựa chọn riêng.

## File cần sửa

| File | Trách nhiệm |
| --- | --- |
| `dist/darkroom/ai-composer-core.js` | Phân tích ảnh, công thức thích ứng, bù sáng người, lựa chọn phong cách và tương thích khi áp sang ảnh khác |
| `dist/darkroom/ai-composer-runtime.js` | Trạng thái phiên, phân tích/nhận diện có cache, phương án, cường độ, so sánh và hoàn tác |
| `dist/darkroom/ai-composer-ui.js` | Lựa chọn hiển thị, alias cũ, thanh chỉnh, vùng và thao tác lưu/mở |
| `dist/darkroom/ai-composer-recipes.js` | Validator/codec/store công thức và các trường phân tích tùy chọn có giới hạn |
| `dist/darkroom/tone-core.js`, `adjust-scope-core.js`, `light-core.js` | Engine RAY hiện có được công thức gọi lại; không thêm một renderer riêng trong Composer |

Các file ở `dist/darkroom/` nêu trên là nguồn JavaScript có thể sửa trực tiếp. 29 phần nguồn editor gốc ở `source/editor/` tiếp tục được ghép theo manifest, không cần chuyển sang một bản HTML duy nhất để phát triển AI.

## Bù sáng người

Tình huống kiểm tra chính là mặt bị bóng bàn tay/tán cây trong khi hậu cảnh và logo áo đã sáng. Đo trung bình mặt thôi sẽ bỏ qua vùng tối sâu; tăng phơi sáng toàn người dễ làm áo đen bạc và vùng trắng cháy. Công thức cần dùng các vùng và công cụ tone hiện có để điều chỉnh riêng phần cần sáng, với giới hạn màu/vùng sáng và kiểm tra kết cấu da.

`personLightVersion` là dấu phiên bản phân tích tùy chọn để phân biệt công thức trước khi có bù sáng người với công thức mới mà người dùng đã chủ động xóa lớp bù sáng. Không tự thêm lại lớp họ đã xóa. Dữ liệu ảnh, mask raster và ảnh mẫu không đưa vào JSON công thức hoặc repo. Các trường đo bổ sung như `channelP95` phải có giới hạn và vẫn đọc được công thức cũ.

Khi thích ứng công thức trước `personLightVersion`, lớp `face-i` còn tồn tại và có baseline được chuyển sang đường cong sáng hiện hành, rồi cộng lại chênh lệch người dùng đã sửa so với baseline cũ. Giữ trạng thái tắt và các lớp đã xóa. Lớp cũ thiếu baseline được xử lý bảo thủ vì không thể phân biệt thông số tự động với chỉnh sửa thủ công; mở không thích ứng luôn giữ nguyên công thức.

Các phong cách AI có thể yêu cầu tìm khuôn mặt còn thiếu một lần cho mỗi ảnh; chuyển phong cách hoặc phối lại dùng kết quả đã cache. Khi không có nhận diện đủ tin cậy, không dựng một khuôn mặt cố định theo vị trí của ảnh mẫu.

## Kiểm chứng và phát hành

Chạy kiểm thử AI/runtime/UI, kiểm tra dựng ảnh qua engine thật, rồi chạy hồi quy chung trước khi phát hành. Cần xem ảnh kết quả thực tế để phát hiện quầng, bệt màu hoặc cháy kênh dù điểm trung bình độ sáng đã tăng đúng.

```sh
npm run source:check
node --test test/ai-composer*.test.cjs
npm test
npm run build:web
```

Website RAY hiện tại chạy trên Sites; push GitHub không tự triển khai website đó. Giữ bản mã nguồn và version phát hành khớp nhau, theo [GITHUB-HANDOFF.md](https://github.com/linhhoang3105-boop/RAY-PHOTO/blob/main/docs/GITHUB-HANDOFF.md) khi làm từ repo GitHub. Các bản ZIP nguồn phải đặt tên phiên bản mới, không ghi đè bản đã gửi trước đó.

## Người tối sâu trước trời sáng — v118

Nhận diện theo điểm dùng lại `RayRemoveAI.infer` riêng biệt, không gọi `segment()` dùng chung trạng thái hủy của công cụ Xóa vật. Runtime yêu cầu hook `refineRecognition` tối đa một lần mỗi ảnh; helper chỉ chạy khi có mặt đo được đủ tối, xác suất cao và lệch sáng với cảnh. Ảnh nhận diện dài tối đa 512 px. Khi có tối đa ba khuôn mặt, phải chọn thành công tất cả người rồi mới thay foreground; bất kỳ người nào thất bại thì giữ mask cũ. Không tự bỏ người đã sáng khỏi vùng bảo vệ.

`recovery.personGuided` là boolean tùy chọn được đặt khi vùng đã qua kiểm tra theo điểm mặt. Thân người chỉ nhận bù sáng mạnh khi cờ này đúng và các percentile đo được còn tối, không có áo trắng cần bảo vệ. Không đưa mask raster vào JSON. Mở công thức không thích ứng vẫn giữ tham số đã lưu; muốn tạo công thức theo thuật toán mới dùng Tự phối.

Thứ tự native được xác nhận trực tiếp: Tone áp trong `bodyWarp`, trước `buildLUT` (gồm Film Exposure). Với ảnh tối sâu, tăng EV có giới hạn rồi chỉ nâng đường cong phim rất ít; tránh nền xám làm mặt/thân trông như mảng tô. Phần bóng bổ sung giữ khoảng trống kênh màu còn lại. Khi nhận diện tóc gần như trống ở ảnh tối, không dùng oval dự phòng để tô sáng lên vùng tóc.

Công thức cảnh có kiểm tra histogram hai cụm sáng/tối để phân biệt chạng vạng với sương núi. Không hứa khôi phục chi tiết đã đen hoặc cháy hoàn toàn; kiểm tra ảnh thật và để người dùng điều chỉnh lại vùng/cường độ. Nguồn ảnh tham chiếu và kết quả chỉ nằm trong scratch.

## Phân vùng da và trang phục — v119

`Core.needsPersonRefinement(analysis)` là gate dùng chung cho runtime/UI, gồm tối sâu và tối đều trước cảnh sáng. Nhánh tối đều đo cả trung bình, span percentile và chênh sáng với cảnh; không đánh đồng với mặt có bóng tay và vùng da sáng hỗn hợp. Phương án mới dùng EV/tương phản và rất ít Film Exposure để giữ điểm đen.

Chỉ khi có đúng một người đủ tin cậy và mask theo điểm đã chấp nhận mới đo `recovery.faces[0].extraSkin` và `recovery.zones.clothing`. ExtraSkin có vùng vector và đo sáng/màu riêng; component `face-extra-0` xử lý cổ/tay ngoài mặt và giữ tay đã sáng. Vùng da này được loại khỏi lớp trang phục, màu thân và làm nét để tránh cộng dồn. Nhiều người vẫn dùng vùng mặt riêng, không áp một vùng da toàn ảnh cho từng người.

Codec cho phép hai trường phân tích tùy chọn có giới hạn; extraSkin không lồng extraSkin, không chứa raster/pixel. Giữ `personLightVersion:1` vì đây là dấu bảo vệ bước đã xóa, không dùng nó làm số phiên bản thuật toán. ID `face-extra-*` cùng prefix face để tự bỏ vùng thích ứng khi ảnh mới không có mặt. Mở công thức cũ giữ các chỉnh sửa; muốn dùng thuật toán mới trên ảnh gốc thì Tự phối/Phối lại.

Ảnh tối sâu dùng tối đa hai lần EV native (mỗi lần trong phạm vi 0–2), tính tổng theo dữ liệu/không gian kênh RGB và nhiễu tương đối; hạn chế tăng sáng vật liệu gần đen. Không coi noise median 0 ở ảnh ít sắc độ là bằng chứng có kết cấu sạch. Vùng da được mềm mép theo kích thước mặt; cân ám xanh có giới hạn và chỉnh được. Chỉ thay điều phối, không sửa engine pixel.

## Độc bản AI — v128

Kiểu `signature` (**Độc bản AI**) đứng đầu bộ chọn và được chọn sẵn. Không có renderer riêng: `signature()` trong `ai-composer-core.js` dựng mỗi phương án từ một kiểu nền đã có (`golden-hour`, `cinematic`, `moody`, `soft-dream`, `creative`), rồi chồng thêm các lớp RAY thường:

- `sculpt-burn`: Tone cục bộ chế độ `out` hình elip (vignette có hướng). Lớp này lệch về phía ngược hướng sáng, nhuộm màu bóng của phương án và dùng vùng người ở chế độ `out` (mép ≥ 0,6) để không làm tối người.
- `sculpt-light`: Tone cục bộ chế độ `in`, tạo vùng sáng mềm trên chủ thể, lệch về phía có nắng và mang màu ánh sáng của phương án.
- `face-key-i`: đèn chính nhẹ trên nửa mặt phía có sáng, chỉ trong vùng mặt đã nhận diện. Mức EV giảm theo khoảng trống kênh màu của da (`channelP95`).
- `accent-light`: nắng (`nang`), quầng sáng hoặc ánh mơ đặt theo hướng sáng.

Hướng sáng (`lightDirection`) ưu tiên vùng trời sáng trong khung. Tâm vùng sáng của ảnh dễ bị áo trắng hay tường sáng kéo lệch.

`pickLooks` chấm điểm năm cách nhìn theo khóa sáng, chênh nền/người, hướng sáng và độ rực. Phương án "Màu riêng của ảnh" luôn có mặt; `ownDirection` dựng bảng màu (bổ túc lệch, tương đồng hoặc tam sắc) từ sắc đo được của trời, cảnh và cây. Trời được giữ ngoài dải lục, lá được giữ ngoài dải tím và hồng. `applyPalette`/`upgradeComposition` nhận thêm `direction` tùy chọn; các kiểu cũ không đổi.

Hạt của phương án `signature` mang mã cách nhìn: bit 31 bật, bit 28–30 là chỉ số cách nhìn, bit 0–27 là hạt bên trong. `generate(a,{style:'signature',seed})` với hạt đã gắn mã dựng lại đúng phương án đó ở vị trí đầu. Nhờ vậy, mở lại công thức hoặc áp sang ảnh khác (`adapt`) vẫn giữ đúng cách nhìn; tên bảng màu được tính lại theo ảnh mới. Codec công thức không đổi định dạng, chỉ thêm `signature` vào danh sách kiểu.

Quy tắc giữ nguyên: bảng màu sắc nét không thêm hạt; Độc bản tắt lọt sáng ngẫu nhiên của nền Creative.

Các sửa chung trong v128:

- **Lớp Trời:** mức màu nhân hệ số theo độ rực thật của vùng trời và lượng mây trắng trong vùng đó. Trời u ám không còn bị tô mảng.
- **Lớp Cảnh nền:** màu tối đa 0,24, mép vùng ≥ 0,72, vì vùng này chỉ là ước lượng và hay cắt ngang tường hay vỉa hè.
- **Lọt sáng của Creative:** đặt ở mép khung phía có sáng.
- **Mặt nửa nắng nửa bóng ở các kiểu phối màu:** giảm phơi sáng và Film Exposure, dùng Đèn bù sáng vừa phải kèm một chút tương phản. Các kiểu cứu sáng giữ mức đã duyệt.

## Nhận diện dùng chung và cảnh người thành bóng — v129

**Nhận diện.** `recognize()` của Composer gọi `RayVision.ensure(source,['segment','face'])`, nên dùng lại kết quả đã quét cho ảnh này ở Makeup hay Chỉnh dáng. Bản đồ được thu về ≤512 px để `refineRecognition` vẫn nhận (giới hạn 1M điểm ảnh). Nếu trung tâm lỗi, Composer quay về engine riêng như cũ.

**Người ngược sáng thành bóng.** Áp cho các kiểu không cứu sáng, gồm Độc bản, khi: vùng người do AI xác định; mặt tối sâu (`severe`); p90 của người < 0,16; p90 hậu cảnh > 0,55–0,75.
- Lớp `subject` nhận Tone cục bộ hình elip chế độ `in` quanh mặt và vai, nhạt dần xuống thân. Mức nâng theo log2 độ sáng đích 0,12 so với độ sáng thân, tối đa 0,85 EV × 1,15.
- Phơi sáng đều của lớp giảm một nửa; giảm màu −0,2; cân xanh lá theo `tintCast` của mặt.
- `face-0` bị giới hạn ở mức sáng của thân cộng 0,6 EV; Đèn bù của `face-shadow-*` giảm 60%.
- Độc bản đổi điểm sáng "nắng" thành quầng sáng trong cảnh này.

**Sương.** Độc bản tự thêm `dehaze` cho lớp `depth` (hậu cảnh) và lớp `clarity` khi độ sương ≥ 0,15. Độ sương dùng cùng công thức `darkMean`/`chroma` của kiểu cứu sáng.

Các kiểu cứu sáng giữ công thức đã duyệt.

## Cân màu da sau khi nâng sáng mạnh — v130

`skinBalance(record, ev)` dựng lại màu trung bình của mặt từ `mean`, `warmCast` và `tintCast`, mô phỏng phơi sáng `ev` trong không gian tuyến tính, rồi tính độ lệch phơi sáng từng kênh (trừ trung bình theo luma để giữ độ sáng) để đưa sắc về [14°, 23°] và độ rực ≤ 0,40. Độ lệch được mã hóa thành `toneLocalColor` + `toneLocalColorAmount`, với `toneLocalMode:'all'` và `toneLocalEV:0`.
- Chỉ chạy khi `ev ≥ 0,8` và màu nằm ngoài khoảng da.
- Kết quả là component `face-color-N` (vai trò `skin`, vùng mặt), đặt sau `face-shadow-N` vì Đèn bù có độ ấm cố định.
- Công thức mặt tối sâu (`severe`) không còn cộng `temp`/`tint` theo ám xanh.
- Lớp nâng sáng thân của cảnh người thành bóng dùng cùng độ lệch ở mức 55%.

Không áp cho mặt hồng/vàng tự nhiên hay mặt chỉ nâng nhẹ, nên ảnh mẫu v124 giữ nguyên.

## Dựng 16 lớp nhanh hơn, điểm ảnh không đổi — v134

Mỗi lớp AI là một lượt dựng toàn ảnh (`RayLayers.renderApplied`); lớp có vùng thì dựng thêm ảnh nền trung tính rồi trộn theo độ phủ (`RayAdjustScope.renderScoped`).
- `RayRegionPaint.raster` nhớ mặt nạ theo nội dung (`cỡ:độ mềm:JSON nét`), vì `scale()`/`clone()` tạo mảng nét mới mỗi lần dựng. Chỉ giữ khung khác 0, ngân sách 4e6 điểm, 48 mục; 6 mục gần nhất giữ dạng đầy đủ (≤ 3e6 điểm). Bộ nhớ theo đối tượng (dựng nối tiếp khi vẽ tay) giữ nguyên.
- `blur` giữ đúng thứ tự cộng (tổng chạy kiểu double, ghi Float32) nên trùng từng bit. Đừng đổi sang Float32 cho tổng hay đổi thứ tự cộng: mã băm đóng băng sẽ lệch.
- `RayRegionPaint.sampler(mask,W,H)` và `weight(...).rows(y,count,out)` cho cùng giá trị với `mask.at`/`weight(x,y)`. `blendCanvas` dùng `rows`, bỏ qua dải toàn 1, lấy nền cho dải toàn 0.
- Khóa bộ nhớ của `effect-layers` chỉ gồm `[p,focus,sun,leak]` của lớp đang bật. Siêu dữ liệu `aiComposer` (~80 KB/lớp vì mỗi lớp giữ `header.analysis`) không còn bị chuyển thành chuỗi mỗi lần dựng.
- Host có thể cấp `peek()` (đọc, không sao chép). Runtime dùng nó cho `stable(...)` khi so trạng thái; `capture()` vẫn dùng cho bản lưu hoàn tác.

## Ảnh ngược sáng, người đứng xa — v135

- **Nhìn gần** (`beauty-runtime.js` `zoomPeople`, chỉ khi `assets.zoom`; RayVision luôn bật):
  - Chạy khi lượt `segment`+`face` trên cả ảnh không thấy mặt nào.
  - Nếu bản đồ người phủ ≥ 0,2% ảnh: dùng khung người đó. Nếu không: dò tư thế trên 4 ô 0,6×0,6, lấy khung các điểm có `visibility > .5`, gộp khung trùng.
  - Mỗi người (≤ 3) được cắt ra (cao +18% trên, +30% dưới; rộng ≥ 1,7× hoặc 0,62× chiều cao). Bỏ qua khi vùng cắt > 42% ảnh.
  - Trên vùng cắt: tách người (ghép `max` vào foreground/skin/hair, semantic `other` lấy `min`) và dò mặt (đổi tọa độ về ảnh, bỏ mặt trùng).
- **`clearSky(z, wanted)`** trong `applyPalette`:
  - Điều kiện: trời sắc 185–250°, `colorfulness > .18`, `highlightCoverage < .35`, màu phối lệch > 25°.
  - Màu phối kéo về sắc trời theo `k = clamp((d−25)/60)·clamp((colorfulness−.18)/.10)`; `temp`/`tint` của lớp trời nhân `1 − .65k`.
  - Áp cho mọi kiểu dùng bảng màu, không chỉ Độc bản.
- **`backlight(a)`** = `clamp((sky.mean − land.mean − .25)/.25) · clamp((.38 − land.mean)/.15)`, ×0,5 nếu không có vùng cháy sáng hay vầng sáng.
  - Khi > 0, `sculpt()` thêm `backlight-fill` trước Đánh tối: `fill .58s`, `toneShadows .10s`, `toneHighlights −.08s`, `temp .04s` (khi cảnh không ấm).
  - Vùng áp: ngoài trời, `adjustRegionStack` loại vầng sáng (mây) và người.
  - Đánh tối viền nhân `1 − .65s`. `subject.temp ≥ −.01`.
  - Không dùng Tone Shadows mạnh hay nâng Blacks ở đây: Tone nhân đều ba kênh, nên đồ tối ám lam trong bóng thành lam chói.

## Lưu ảnh và nhận diện nhanh hơn — v136

- **`renderScoped(target, src, p, render, make, cache, identity, crop)`**:
  - `identity(src)` (trong `init`) dựng trạng thái trung tính trên bản ≤ 160 px của `src`. Chỉ khi từng điểm khớp, nền mới là `src` (đọc với viền 0, không đưa vào bộ nhớ đệm nền).
  - Khi nền là `src`, lớp `pointwise(p)` và `weight(...).bounds` ≤ 60% ảnh, `renderCropped` dựng riêng khung rồi trộn.
  - `crop` tắt khi đích là `view`, để engine gốc còn đặt `LASTG`.
- **`pointwise`**: chỉ cho phép `temp`, `tint`, `split`, `contrast`, `sat`, `lift`, `filmExp`, Tone toàn ảnh, `toneLocal*` khi `toneLocalMode:'all'`. Không cọ, `rgAtmos` tắt.
  - **Đừng thêm `film` hay `gloss`:** engine gốc còn chạy `filmOptics`/`filmGrain`/`glossSurface` theo vị trí.
- **Khung vùng**:
  - `Paint.sampler(...).bounds` lấy theo phần khác 0 của mặt nạ, nới 1 px và nửa ô lấy mẫu.
  - `Tone.regionMask(...)` có `inside` (khung của hình, cả Trong lẫn Ngoài), `outside` (giá trị ngoài khung: 0 hoặc 1) và `bounds` (chỉ với Trong).
  - Tích nhiều vùng lấy giao các khung đã biết; vùng Ngoài không có khung.
- **`blendCanvas`**:
  - Dải toàn 1 giữ nguyên. Dải toàn ≤ 0 chép khối từ nền (`clearRect` + `drawImage` 1:1).
  - Dải có vùng chỉ đọc/trộn khoảng cột có độ phủ > 0.
- **`ai-composer-ui.js` `prefetch()`**: mở bảng là gọi `RayVision.ensure(source, ['segment','face'])`. Hub gộp với lượt phối sau đó và chuyển tiến độ cho người chờ (`r.listeners`).

## Viền sáng quanh người — v138

- **Vùng người** (`describeRegion`): lưới 384 px, contour ở ngưỡng `.62`, tối đa ~900 điểm, `adjustRegionFeather: .24`.
  - Đừng nới lại lưới thô hay ngưỡng thấp: đường bao phình ra nền, mọi lớp chừa người để lại viền.
- **`sculpt-burn`** dùng đúng mép vùng người (trước ép `≥ .6`).
- **Vùng màu cảnh** (`ai-composer-regions.js`):
  - Điểm người (`foreground > .16`, da, tóc, elip mặt) được giao cho vùng cảnh gần nhất qua BFS, chỉ để vẽ hình (`region(..., shape)`); số đo màu dùng mặt nạ gốc.
  - Chỉ khi có vùng người `ai`/`face`, vì người được trừ bằng `adjustRegionStack`.
- **Khử mờ theo vùng**:
  - `clarity-core.js` `dehazeField(data, W, H, amount, area)`: ô có độ phủ < 0,5, và ô trong khoảng r0+1 quanh chúng, bị loại khỏi kênh tối, màu sương và cân màu. Độ truyền/độ sáng của các ô đó được điền từ nền trước guided filter.
  - `clarity-adapter.js` truyền `RayAdjustScope.weight(p)` khi lớp có vùng; khóa bộ nhớ đệm có vùng.
  - Không có `area` thì kết quả như cũ.
- **Đo viền:** lấy đổi sáng (ảnh sau − ảnh gốc) ở dải nền 0,3–2,5% chiều ngang quanh bản đồ người, trừ dải 4–8%. Tắt từng lớp để biết lớp nào gây viền.

## Tông màu, đèn mặt mềm — v140

- **Họ tông** (`TONE_FAMILIES`): 3 họ cho mỗi cách nhìn của Độc bản. Họ = `inner % 3`; `signature()` ép `inner ≡ (hạt + chỉ số cách nhìn) mod 3`, nên Phối lại (hạt + 1) chuyển mọi cách nhìn sang họ kế tiếp. Thứ tự trong mảng được xếp để một lượt gồm các tông xa nhau; đổi thứ tự là đổi cả bộ.
- **`toneLayers(a, id, family, direction, people)`**:
  - Lớp `tone` (toàn ảnh): cân màu theo kênh qua `toneLocalColor`/`toneLocalColorAmount`, chế độ `all`; `toneExposure`, `contrast`, `lift`.
    - Cân màu = −`castEV(a)` × `neutral` × độ tin + `light`; bỏ phần đổi độ sáng chung; ±0,5 EV.
    - Ảnh có mặt: phần làm lạnh ≤ 0,9 × ám nóng đo được + 0,15; phần ngả lục cũng có giới hạn.
  - Lớp `tone-scene`: `split`, `sat`, chừa elip mặt.
  - `temp`/`tint` của RAY quá yếu để tách tông trên ảnh ám màu mạnh, nên đừng thay bằng `temp`.
- **Đèn mặt** (`relightPeople`):
  - `face-glow-N` nhận 60% `toneExposure`/`filmExp` của `face-N` (trần 0,35 EV / 0,15): elip 1,75 × 1,8 lần mặt, dời xuống cổ, mép 0,6, giao vùng người.
  - Không dùng cho kiểu cứu sáng (`rescueStyle`): lan 1–2 EV ra quanh mặt làm sáng áo sáng dưới cằm (`ai-composer-render` có bài kiểm).
  - Vùng da tô tay có mép mờ cố định ~0,6% cạnh ảnh, quá gắt cho mặt lớn.
  - `skinBalance` vẫn tính theo tổng mức nâng (`faceEV`).
  - `face-key-N`: elip 1,35 lần mặt giao người, mép 0,55, EV × 0,7.
- **Đo:**
  - ΔE giữa phương án, khung 160 px.
  - Bậc sáng viền mặt (EV trong dải da sát viền − EV ngay ngoài viền, trong người).

