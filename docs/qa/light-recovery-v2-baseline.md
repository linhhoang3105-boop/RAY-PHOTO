# RAY Light Recovery v2 — Mốc 0: audit trước khi đổi thuật toán

**Cập nhật 05/12/2026:** người dùng đã cung cấp ảnh A4 sáu người (1206×811), ảnh tập thể lớn thiếu sáng (1085×729) và ảnh cô gái bên biển hoàng hôn (960×1280). Hai ca B/C nay có ảnh thật để audit; ảnh gốc cô gái bên cây nấm (ca A) vẫn chưa có. Ba tệp còn lại là screenshot tham khảo phong cách. Phần số liệu tổng hợp ban đầu bên dưới được giữ nguyên theo thời điểm 04/12; audit ảnh thật được ghi riêng sau khi render và kiểm tra, không thay dữ liệu lịch sử.

## Baseline và giới hạn bằng chứng

- Nhánh thử nghiệm: `work/ai-light-recovery-v2`.
- Baseline cục bộ: `96da2dc3d8ff15646fac85717f3ca3e48f3ee92b` (checkpoint giao diện). Bản `main` đã phát hành trước đó: `a5ab14a4d1b34b4e2b70041550cfd6bbc13b0f57`.
- Audit không thay engine. Harness chạy renderer native từ HTML đã assemble, cùng các adapter Tone, Light, Clarity và Adjust Scope; Makeup và chỉnh dáng được tắt để cô lập ánh sáng.
- Đã đọc toàn bộ đặc tả v2.0, `AGENTS.md`, manifest nguồn, bản đồ module, AI Composer handoff và các fixture/test hiện hữu.
- **Ở thời điểm audit tổng hợp 04/12 chưa có ba ảnh gốc A/B/C của đặc tả.** Các số trong phần audit tổng hợp dưới đây không phải kết luận về nguyên nhân trên `IMG_6691`, ảnh biển hoặc `IMG_6726`. Xem cập nhật 05/12 ở đầu tài liệu; chưa nghiệm thu người đánh giá hay thiết bị iPhone.

## Mapping symbol, đơn vị và thứ tự thực tế

| Thành phần | Symbol/điểm gọi đã đọc | Đơn vị/hành vi cần giữ |
|---|---|---|
| Phân tích | `Core.analyze`, `recoveryAnalysis`, `faceLightRegions`, `recoveryZone` | Histogram/luma thống kê là sRGB chuẩn hóa 0–1; công thức EV gọi `linear()` trước `log2`. Phân tích có `noise`, P10/P90, `channelP95`, confidence của từng mặt. |
| Sinh lớp | `Core.generate`, `relightPeople`, `signature`, `sculpt` | Plan giữ thứ tự component, mỗi component có `p`, `focus`, `sun`, `leak`, baseline. `scale` chỉ nhân tập số hiệu ứng được phép, không nhân hình vùng. |
| Tone | `RayTone.exposureLUT`, `applyPixels`, `regionMask`; `init` bọc `bodyWarp` | `toneExposure`, `toneLocalEV` −2…2 EV; LUT chuyển sRGB → linear, nhân `2^EV`, chuyển lại sRGB. `toneBrightness` và shadows/highlights là đường cong, không phải EV. |
| Light | `RayLight.geometry`, `focusRaster`, `withGeometry` | Adapter hình học gradient nắng, leak, focus; tọa độ chuẩn hóa, góc độ. **Không có** field chiếu sáng tuyến tính + vật liệu + ngân sách EV chung độc lập với alpha. |
| Clarity | `RayClarityAdapter.apply`, `RayClarity.apply/dehazeField/detail` | `fill`, `dehaze`, `detail` 0–1. Adapter chạy sau Tone trong `bodyWarp`, trước LUT phim. `area` được truyền cho dehaze có vùng; không thể coi mọi thao tác detail là phép biến đổi pointwise. |
| Giới hạn vùng | `RayAdjustScope.weight`, `renderScoped`, `blendPixels/mix`; `RayRegionPaint.raster/sampler` | Mask và stack vùng nhân nhau. `blendPixels/mix` trộn **byte RGB sRGB** của ảnh trước/sau; không phải compositing delta tuyến tính. Đây là hành vi legacy, không sửa toàn cục. |
| Chồng lớp | `RayLayers.renderApplied` | Chạy lần lượt từng lớp bật; ảnh sau lớp trước là đầu vào lớp kế. EV/đường cong/mask của nhiều lớp do đó không thể đánh giá bằng cộng đơn giản các số đo cô lập. |
| Thứ tự mỗi pass | Renderer native + chuỗi adapter | Ảnh → Makeup/warp (tắt trong audit) → Tone → Clarity/fill/dehaze → LUT/phim → sharpen/ánh sáng/hạt/quang học → blend vùng ngoài pass. Không chuyển gamma hai lần khi thêm field mới. |
| Nhiều người | `recoveryAnalysis` | Thân hàm hiện có `if(measured.length===3)break`: có thể đưa sáu landmark mặt vào nhưng chỉ đo tối đa ba mặt. Đây là giới hạn code đã xác nhận, không suy từ tài liệu cũ. |

## Cách đo và artifact

Script local: `/workspace/scratch/light-recovery-v2/baseline/audit.cjs`. Kết quả fixture 240×320 tại `results.json`; các fixture nhỏ/biên lệch/nhóm tại `quick/results.json` cùng thư mục. Không đưa ảnh, mask raster hoặc debug cá nhân vào recipe/repository.

Đã hoàn tất 24 ca (6 fixture × 4 kiểu). `frozen-manifest.json` giữ SHA-256 RGBA của 24 ảnh full và SHA-256 11 module baseline lấy trực tiếp từ commit, để phát hiện thay đổi legacy sau nâng cấp. Lượt fixture lớn mất khoảng 140 giây; lượt 20 ca nhỏ mất khoảng 210 giây trên Cloud hiện tại. Đây là thời gian audit nhiều ablation, không phải benchmark tương tác của app.

Mỗi ca dùng cùng nguồn, kích thước, seed `177`, vị trí và trạng thái. Với `restore-detail`, `backlight`, `film-recovery`, `signature`: lưu plan đầy đủ; render từng component riêng; render stack từ đầu tới component; hiệu số của từng bước; stack bỏ riêng một component; và cặp lớp có tương tác (`subject/depth`, `subject/face-0`, `face/shadow`, `face/glow`, `sculpt-burn/sculpt-light`). Các PNG gồm original, full, single, cumulative-stack, coverage, signed-distance, EV-delta và EV-increment.

Luminance EV được đo sau khi chuyển RGB sang linear: `log2((Y_after+1/65535)/(Y_before+1/65535))`. Signed-distance tính từ alpha ground truth của fixture. Dải ngoài gần 0,3–2,5% chiều ngang; ngoài xa 4–8%; có dải phía trong tương ứng. `rimEV = median(ΔEV_near) − median(ΔEV_far)`; dương là gần biên ít tối hơn/sáng hơn nền xa, âm là vành tối. Chỉ số này là chỉ báo, không chứng minh mọi cạnh thật đều là halo. Không dùng tăng luma trung bình như tiêu chí đạt.

Fixture tự cung cấp alpha/landmark, do đó không đánh giá độ chính xác nhận diện model. Renderer legacy không xuất một field F hoặc ownership độc lập: coverage theo từng lớp và EV đáp ứng thực được lưu thay vì bịa một field vật lý. Confidence trong analysis là scalar thực của nhánh landmark/skin fallback, không phải bản đồ confidence pixel. Field/ownership độc lập là năng lực còn thiếu cần kiểm thử ở mốc 1.

## Bằng chứng nguyên nhân đã tái hiện

Fixture `mixed-face-black-logo` có bóng tay trên mặt, tóc tối, áo đen và logo trắng. Cùng nguồn 240×320:

| Kiểu | Rim ngoài (EV) | Median EV vùng da mặt | Số lớp | Pixel clipping mới toàn ảnh |
|---|---:|---:|---:|---:|
| Cứu sáng & nét (`restore-detail`) | +0,1160 | +1,4880 | 8 | 4 |
| `backlight` | +0,0581 | +1,4751 | 8 | 0 |
| Màu phim cứu sáng (`film-recovery`) | +0,0842 | +1,4751 | 10 | 0 |
| Độc bản AI (`signature`) | +0,1295 | +1,1067 | 17 | 125 |

Các pixel clipping ở đây đếm toàn fixture; không đánh đồng với số pixel trên mặt hoặc logo. Kiểu Độc bản có chủ ý màu/quang học nên cần tách lớp, không so số tổng như kiểu cứu tự nhiên.

**1. Bảng nền ở chế độ đảo mask góp phần tạo vành.** Với `restore-detail`, near-background median ΔEV −0,4493 và far −0,5654: vành tương đối sáng +0,1160 EV dù cả hai dải đều tối đi. `depth` chạy riêng có rim +0,0628 EV và thay đổi 42.508 pixel nền chắc chắn; median ở dải trong sát mép là −0,0644 EV. Lớp này gồm tone/dehaze và quyền tác động ngoài silhouette, không phải một nguồn đèn độc lập. Cần điều phối/bỏ burn nền theo silhouette cho đường cứu mới; không tăng Feather để che.

**2. Detail/dehaze và layer màu có thể góp vành qua kernel và tương tác stack.** `clarity` riêng trên fixture trên có rim +0,0248 EV; khi thêm sau các lớp trước, increment là +0,0285 EV. Trong Độc bản, `palette-vegetation` riêng +0,0202 EV nhưng increment +0,0483 EV; `sculpt-burn` riêng +0,0295 EV, increment +0,0330 EV. Không được gán mọi viền cho segment hoặc cộng các số cô lập như các EV thuần.

**3. Các lớp mặt là nhiều phép chiếu độc lập, không có field/ngân sách chung.** Trên fixture soft-black-aligned, `signature` dựng `face-0`, `face-glow-0`, `face-shadow-0`, `face-key-0` cùng các lớp subject/sculpt. Median EV da khi render từng lớp riêng lần lượt +1,4445 / +0,3960 / +0,4758 / +0,0739. Điều này xác nhận nhiều đóng góp chồng nhau; không tự suy ra tổng bằng phép cộng vì fill/tone/clip phi tuyến. Trong fixture mixed-face, lớp mặt không đổi nền chắc chắn: đây là ca **không** tái hiện spill nền do face, cần giữ kết luận hẹp.

**4. Độ lệch alpha thay đổi dấu vành, không thể chỉ nới mask.** Fixture soft-black 96×128, `restore-detail`: alpha đúng cho rim −0,0210 EV, lệch ngang 3 px cho +0,0534 EV; `backlight` −0,0396 → +0,0357; `film-recovery` −0,0356 → +0,0243. Với Độc bản, cùng fixture đúng đã có +0,3148 EV, lệch 3 px +0,2118 EV. Chuyển dấu không có nghĩa mask lệch cải thiện chất lượng; cần kiểm tra gain/alpha thật, ownership và đáp ứng vật liệu, đồng thời so cùng độ sáng mục tiêu.

**5. Sáu mặt cùng dữ liệu không được đo sáng đồng đều vì giới hạn ba mặt.** Fixture `six-person-group` có sáu landmark và sáu mặt cùng RGB/texture, 192×144; cả bốn kiểu chỉ đo ba mặt. Với `restore-detail`, median ΔEV tại sáu vùng mặt nhỏ từ trái sang phải là +0,3156 / +0,3356 / +0,3556 / +2,2477 / +2,2548 / +2,2548 EV. Kiểu `backlight`: +0,3734 / +0,3904 / +0,4075 / +2,2477 / +2,2548 / +2,2548. Các khung gần bằng nhau bị xếp theo diện tích float, không đảm bảo luôn chọn ba người đầu. Đây là lỗi điều phối/giới hạn vùng đo đã tái hiện, chưa phải kết luận về khả năng phát hiện sáu mặt từ ảnh thật.

## Quyết định thiết kế rút ra từ audit

- Giữ pixel và codec legacy khi mở công thức cũ không thích ứng.
- Field mới phải là hình học liên tục độc lập với mask; mask chỉ cấp quyền. Không dùng contour/distance alpha làm hình đèn.
- Một pass gain/delta tuyến tính có coverage chuẩn hóa và ngân sách EV chung tránh các lớp mặt/da/tóc cộng không kiểm soát. Không thay Color/Makeup.
- Cứu mới không burn nền bằng inverse silhouette. Nếu có điều chỉnh cảnh, tách curve cảnh độc lập khỏi hình người và tắt được.
- Noise/veil/detail cần đo riêng sau bước ánh sáng; không xem việc giảm gain làm tối ảnh là đã hết halo. Phải so old/new ở độ sáng mặt gần nhau.
- Chưa kết luận sửa triệt để trên ảnh thật; còn cần ba ảnh gốc, crop 100%, preview/export, offline, hiệu năng thiết bị và nghiệm thu của người dùng.

## Rollback và trạng thái

Không publish. Có thể quay về checkpoint `96da2dc3d8ff15646fac85717f3ca3e48f3ee92b` để bỏ nâng cấp ánh sáng nhưng giữ bản bố trí công cụ đã kiểm thử; `main` ổn định không bị ghi đè. Các thay đổi mốc sau phải nằm trong opt-in/descriptor version mới và được kiểm thử độc lập.
