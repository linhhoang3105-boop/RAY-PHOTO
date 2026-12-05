# Light Recovery v2 — Mốc 2: noise, veil và chi tiết

Ngày kiểm tra: 05/12/2026. Điểm rollback trước mốc này: `186f8ad` (Mốc 1). Phần việc này thêm helper có phiên bản và kiểm thử; không thay Color Engine, Makeup, renderer Clarity cũ, bộ màu hoặc model. Không phát hành.

## Năng lực native đã kiểm tra

`RayClarity.dehazeField(data,W,H,amount,area)` có guided field và loại miền không hợp lệ khỏi ước lượng. Tuy nhiên, `area` **chỉ giới hạn ước lượng**, không giới hạn đầu ra của `RayClarity.apply`: hàm `applyDehaze` vẫn sửa mọi pixel, cân trắng và bù midtone toàn ảnh. Fixture veil tuyến tính 240×320: native dehaze 0,2 giảm MAE mặt/tóc từ 28,16 xuống 21,16/255, nhưng thay 158.319 kênh màu ngoài miền mặt/tóc đã chỉ định. Không được coi tham số đó là quyền tác động đầu ra.

Native còn bỏ `area` nếu phần lõi sau loại dải biên dưới 2% ảnh. Helper kiểm tra phần lõi trước, bỏ qua correction nếu không đủ dữ liệu, thay vì âm thầm ước lượng toàn cảnh hoặc nới mask.

Native detail có hai dải tần và ngưỡng residual, không có API denoise luma/chroma trước lift. Fixture tối phẳng có sigma 5,384/255: detail 0,1/0,2/0,3 cho sigma 5,408/5,840/5,999. Vì vậy không dùng tăng detail như một cách giảm noise.

## API và dữ liệu

Nguồn mới: `dist/darkroom/light-recovery-restoration.js`; global trình duyệt `RayLightRecoveryRestoration`; CommonJS dùng cùng hàm. Exports: `validate`, `apply`, `clearCache`.

`validate(options)` chỉ nhận JSON thuần với `version:2`, `stage:noise|veil|detail`, `strength`, `lumaNoise`, `chromaNoise`, `confidence`, `blur`, `clippingRisk` trong 0–1; `preserveGrain` boolean và `scope:scene|people|field`. Không nhận pixel, raster, model, endpoint, accessor hay trường tùy ý. `scope` được engine chuyển thành `area` cho helper.

`apply(image,options,{amount,area,debug,reference})` chỉ sửa RGBA làm việc đã được renderer tách từ nguồn. `reference` là proxy RGBA bất biến, tối đa 512×512, do engine truyền; không đưa vào descriptor hoặc recipe. `amount`/`strength`/`confidence` bằng 0 là identity từng byte. Alpha không đổi. Quyền tác động đầu ra được trộn **một lần trong RGB tuyến tính**; ngoài `area` giữ nguyên byte. Trần chung cho RGB giữ hướng màu và không thêm kênh clipping mới.

## Các pass

- **Noise:** cửa sổ bảy hàng RGB gốc bất biến, kèm luma/chroma của đúng bảy hàng. Lân cận bán kính 1 và 3 pixel dùng trọng số theo luma và khác màu; chroma giảm trước, residual luma chỉ thu khi phù hợp mức noise đo được. Biên có cấu trúc và residual vượt noise được bảo vệ. Không dùng mask da như bộ làm mịn mặt. Không đọc lại hàng đã lọc. Bộ nhớ làm việc phụ thuộc chiều rộng, dưới 1 MiB ở ảnh rộng 4.000 pixel; không có Float RGB toàn ảnh. Tùy chọn giữ hạt giảm mức tác động, không thêm grain.
- **Veil:** tái sử dụng `Clarity.dehazeField` để ước lượng. Proxy có noise đo được được giảm noise nhẹ trên một bản sao trước ước lượng. Hệ số field và luma dẫn hướng được cache từ cùng reference; đổi amount/strength hoặc pixel làm việc của các pass trước không dựng lại field. Ứng dụng dùng trừ veil và transmission có giới hạn trong linear RGB, bảo vệ highlight, dữ liệu gần đen và SNR. Không áp cân trắng/bù midtone toàn ảnh của native. Đây là ước lượng bảo thủ, không phải đảo ngược chính xác quang học hay dựng lại mắt bị flare che.
- **Detail:** gọi native `Clarity.apply` ở mức nhỏ, giảm theo noise, blur và clipping. Sau đó chặn delta bằng extrema của nguồn lân cận để không tạo vành sáng/tối mới. Noise rất cao hoặc blur nặng thì giữ nguyên. Pass này dùng một bản sao RGBA8 để kiểm tra nguồn, không có Float RGB toàn ảnh; không dùng beauty smoothing hoặc deconvolution suy diễn.

## Kiểm thử đã chạy

`node test/light-recovery-restoration.test.cjs`: **10 đạt, 0 lỗi**. Các điều kiện gồm validator; endpoint 0 và alpha; giảm sai số noise có ground truth mà giữ chữ/vải đen; outside identity; coverage tuyến tính một lần; snapshot xác định; kernel có overlap ba hàng không tạo đường nối tại hàng 128; veil tổng hợp tiến gần nguồn nhưng không tuyên bố khôi phục hoàn hảo; native detail không tạo extrema/clipping; blur/noise nặng fallback; reference bất biến và cache không phụ thuộc slider; miền veil quá nhỏ không fallback sang toàn cảnh.

Kiểm tra ảnh thật bước denoise riêng: ảnh nhóm sáu người do người dùng cung cấp, 1.206×811, strength 0,85. Residual luma đo bởi analyzer giảm khoảng 0,01663 → 0,01165; mean luma khoảng 0,28244 → 0,28247. Đã xem crop sáu mặt ở 100%: hạt giảm bảo thủ, các mặt và áo trắng còn nguyên. Đây chỉ là quan sát một pass noise, **không phải nghiệm thu toàn bộ cứu sáng/flash** và không có ground truth cho ảnh thật. Ảnh nguồn, PNG và crop đối chiếu chỉ nằm trong scratch.

## Benchmark helper

Cloud Linux/Node, ảnh tổng hợp, mỗi stage chạy trong process riêng; cold/warm dùng cùng reference. Đo này không bao gồm nhận diện, Color/Makeup, chồng toàn recipe hay encode. Chưa đo Safari iPhone/Capacitor. Không coi đây là SLA thiết bị.

| Kích thước | Noise cold/warm (ms) | Veil cold/warm (ms) | Detail cold/warm (ms) |
|---|---:|---:|---:|
| 512×384 | 75 / 69 | 123 / 47 | 88 / 75 |
| 1.500×1.000 | 374 / 372 | 315 / 175 | 332 / 272 |
| 4.000×3.000 | 2.522 / 3.939 | 1.251 / 1.100 | 1.816 / 1.744 |

Các job QA khác chạy trên cùng Cloud; số đo có dao động, warm không nhất thiết nhanh hơn cold. Lượt trước noise 12 MP là 2.328/2.312 ms; bảng giữ nguyên lượt đo cuối, không chọn số nhanh nhất. Chi phí này cần được xét trong preview scheduling khi kéo slider.

Ở 12 MP, source RGBA8 là 45,78 MiB. Mức tăng peak RSS của process so với lúc đã có source và working buffer: noise khoảng 7 MiB, veil khoảng 14 MiB, detail khoảng 81 MiB (gồm buffer native và runtime/JIT). RSS là số đo process, không phải riêng heap helper hoặc bảo đảm RAM trên iPhone. Noise dùng ít hơn 1 MiB row scratch; detail chủ động dùng thêm một source RGBA8 khoảng 45,78 MiB, cộng scratch native. Chưa đo peak toàn app.

Artifact cục bộ: `/workspace/scratch/light-recovery-v2/restoration/bench.cjs`, `bench-final.jsonl`, `photo1-denoise-metrics.json`, `photo1-denoise.png`, `photo1-denoise-crop-comparison.png`. Không đưa ảnh cá nhân vào Git.

## Việc còn lại trước nghiệm thu

Root tích hợp thứ tự noise → veil → đo lại proxy → light/flash → detail, chạy QC và recipe/export/offline theo đặc tả. Cần xem toàn pipeline cùng độ sáng mục tiêu trên ba ảnh thật, ảnh veil/flare thực tế, crop 100%, full-resolution export, các mặt chưa đo được ở nhóm trên mười người, và benchmark trên thiết bị. Chưa có nghiệm thu ba người đánh giá hoặc tuyên bố xử lý triệt để trên mọi ảnh.
