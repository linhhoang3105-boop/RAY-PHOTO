# Light Recovery v2 — Mốc 4: bằng chứng và giới hạn nghiệm thu

Ngày kiểm tra: 05/12/2026. Bản v157, nhánh `work/ai-light-recovery-v2`. Pipeline mới opt-in đã được kiểm tra với renderer native, model cục bộ và ảnh thật. Kết quả kỹ thuật dưới đây không đồng nghĩa mọi tiêu chí chất lượng ảnh thật đã được nghiệm thu. Người dùng đã yêu cầu kiểm tra và đẩy lên GitHub sau yêu cầu ban đầu giữ bản thử nghiệm.

## Browser, giao diện và export cuối

Ảnh biển được chạy với model thực, không seed landmark, ở full 393×640 trên Chromium/WebKit Cloud Linux:

| Browser | Phương án/mặt | Median EV mặt sau QC | P95 near/far | JPEG xuất |
|---|---|---:|---|---|
| WebKit | 1 / 1 Mesh xác nhận; light còn bật | +1,321 | 0 / 0 EV | 960×1.280, 364.989 byte |
| Chromium | 1 / 1 Mesh xác nhận; light còn bật | +1,510 | 0 / 0 EV | 960×1.280, 364.824 byte |

Cả hai lượt không có flag QC, clipping mới hoặc black-point crush trên proxy; export không fallback/giới hạn kích thước. Điểm biển từng lộ viền ngoài permission giữ đúng RGB nguồn 129/117/94 trong kiểm tra Chromium. Gain khác giữa browser do dữ liệu nhận diện/render khác; không giả định JPEG giống byte giữa hai engine. Mười trạng thái thanh điều khiển không tăng bộ đếm nhận diện, giữ nguyên kích thước ảnh; không có page error, request ngoài origin hoặc request bị chặn.

Ma trận full/Gọn màu ở 393×640 và 844×390 dùng nhận diện thật đã cache: mở Nâng cao, vẽ permission bằng chuột, Hủy trả đúng snapshot, Done chỉ đổi permission được chọn, giữ trước/sau rồi thả trả đúng state; tải JSON và mở lại khớp thông số/pixel. Sáu kiểu ở cả hai hướng không có chữ bị cắt. Các thanh không đổi diện tích ảnh. WebKit Linux có thông báo giới hạn Blob/IndexedDB của host trong một lượt lưu nháp; Chromium không có thông báo đó. Cần kiểm tra lưu nháp trên thiết bị thật.

Chromium đã chuyển offline sau khi chuẩn bị tài nguyên/nhận diện, kéo các thanh và xuất JPEG thành công. Đây là **warm offline** trên Cloud, không phải cold-start offline hoặc chế độ máy bay trên iPhone. Không thêm API inference ngoài, model trả phí, generative, upload ảnh/crop/mask, khóa API hoặc dependency nặng. Model/library được đọc từ asset cùng origin.

## Ảnh thật và render native

Ảnh nguồn, PNG, crop 100%, nhận diện và recipe chỉ nằm trong scratch cục bộ, không vào Git hoặc source archive. Screenshot Threads là tham khảo phong cách, không phải ground truth. Lượt native cuối `real/m4-final` dùng nguồn gốc, seed 177, Mesh/map thật và Core đã chặn coverage; output giữ kích thước và hash nguồn không đổi. Kiểm tra toàn ảnh cuối của A4 và biển đều có **0 pixel clipping mới**, ghi ở `review-v157/verification.json`. Các số gain là median EV ở ROI, không phải chỉ số chất lượng tổng hợp.

| Ảnh | Nhận diện/đầu ra | Kết quả và giới hạn |
|---|---|---|
| Biển hoàng hôn, 960×1.280 | 1 Mesh; auto: light → detail | Mặt +1,396 EV; áo đen, biển và mặt trời 0 EV tại ROI đo. Vùng đo không có clipping mới. Cần người dùng xem texture và độ tự nhiên trên màn thật |
| Nhóm A4, 1.206×811 | 4/6 Mesh; auto: noise → light | Bốn mặt +0,360 / +0,439 / +0,327 / +0,337 EV. Hạt còn nhiều, chưa đo riêng được hai mặt bên phải; không được báo đã nhận diện đủ sáu người |
| Sân trường, 1.085×729, hơn mười người | 0 Mesh; foreground khoảng 2,3%, không đủ cấp đèn nhóm mạnh | Cứu cảnh thận trọng. Lượt M3: nhóm +0,218 EV, trời +0,111 EV; descriptor scene khoảng +0,22 EV không đổi ở sửa biên cuối. Đây không phải đo sáng từng người hoặc phục hồi chi tiết khuôn mặt |

Nhánh ambient cảnh của A4 dùng `sceneEV = 0,289922`, có trần và gate noise/backlight, không mở field theo silhouette. Hai cửa sổ mẫu thủ công ở người bên phải tăng khoảng +0,329 / +0,288 EV trong lượt ambient; **không phải mặt được model xác nhận**. Lượt cuối sau sửa biên giữ mức gain ROI tương ứng. Chưa dùng đó để khẳng định mọi texture hoặc sáu khuôn mặt đã đạt nghiệm thu.

Kiểm tra riêng noise A4 ở M2: residual luma 0,01663 → 0,01165, mean luma 0,28244 → 0,28247; crop 100% giữ mặt, áo và nếp gấp. Noise thấp hơn do ảnh vẫn tối không được tính là thành công phục hồi sáng. Ảnh cô gái bên cây nấm chưa có nguồn để kiểm tra veil/flare. Ba ảnh hiện có vừa dùng phân tích lỗi vừa hiệu chỉnh, chưa có bộ nghiệm thu độc lập 30–50 ảnh hoặc A/B blind của ba người.

## Nguyên nhân halo và kiểm chứng

Audit M0 tắt từng lớp đã xác định inverse-mask depth/dehaze và cộng gain/detail có thể gây viền; xem [baseline](light-recovery-v2-baseline.md). M1 dựng field độc lập với mask, trộn delta tuyến tính một lần và dùng ngân sách EV chung. Kết quả cùng mức sáng chủ thể, P95 residual khoảng 0,01798 EV ở [checkpoint M1](light-recovery-v2-m1-validation.md), là số đo lịch sử trên fixture, không phải benchmark mới sau mọi thay đổi M3.

Kiểm tra WebKit cuối tìm thêm lỗi thật: màu biển ấm có texture bên tóc tối bị guided refinement suy thành foreground, cấp coverage ngoài permission. Sửa nguyên nhân bằng refinement chỉ giảm coverage, chặn cả sampler nội suy và đường dẫn hướng 512 px → permission native ở kích thước xuất. Không tăng Feather, blur ảnh cuối hoặc nới ngưỡng QC. QC cũng lấy coverage từ cùng raster/pixel render; grid 128 px chỉ đo khoảng cách, tránh gán nhầm transition hợp lệ thành nền.

**11 kiểm thử anti-halo đạt**: nền biển ấm có texture ở ba kích thước, capture 512 px → freehand export 960×1.280 có coverage không vượt permission và ngoài vùng RGBA giữ nguyên; các fixture GT alpha lệch 1–3 px cũ vẫn đạt P95 ≤0,035 EV và max ≤0,10 EV theo điều kiện fixture, không nới tiêu chí. Mask thiếu tóc thật không tự được mở rộng: phải giữ bù sáng thận trọng hoặc cho sửa vùng.

## Regression, build và nguồn bàn giao

- **157/157 kiểm thử tập trung đạt, 0 lỗi** sau sửa Core/QC cuối: renderer, anti-halo, vật liệu, noise/veil/detail, nhận diện, plan, workspace, runtime, recipe, UI. Fixture hồi quy tái hiện được expansion cũ và phân loại QC coarse cũ; threshold QC không đổi.
- **24/24 frozen RGBA legacy khớp** checkpoint `96da2dc3d8ff15646fac85717f3ca3e48f3ee92b`; adapter v2 đã tải nhưng không bật. Lượt cuối ghi ở `legacy-24-final.json`, khoảng 45,7 giây trên Cloud. Không đổi hash fixture để làm xanh.
- **Regression toàn app cuối:** `npm test` đạt 1.137 bài: 1.135 pass, 0 fail, hai bài model tùy chọn skip; 274,1 giây. Log riêng: `full-suite-release-v157.log`. Lượt này chạy sau khi đóng băng bản sửa Core/QC và giới hạn permission export cuối.
- `npm run build:pages` sau sửa cuối thành công: web và Gọn màu mỗi bản 226 file; bản gọn 25 màu + Gốc. 29 part native Color/Makeup giữ nguyên SHA; không viết lại engine hoặc preset cũ.
- **Nguồn bàn giao:** `exports/RAY-PHOTO-source-v157.zip`, xuất bằng `scripts/package-source.mjs --version v157` và kiểm tra lại bằng `--verify`. Manifest liệt kê kích thước và SHA-256 của từng file. Không chứa ảnh cá nhân, raster mask, credential, dependency/cache/build tạm.

Giới hạn permission export dùng raster native cap 1.536 px, tối đa khoảng 9 MiB Float32 mỗi người (90 MiB nếu mười map vuông cùng giữ), ngoài buffer/pass khác và cache hiện hữu. Không tạo mask Float32 12 MP. Benchmark Cloud của [M1](light-recovery-v2-m1-renderer.md)/[M2](light-recovery-v2-m2-restoration.md) không phải peak RAM toàn app sau tích hợp cuối hoặc SLA iPhone. Chưa đo pin/nhiệt, peak RAM hoặc thời gian slider/export trên Safari iPhone/Capacitor thật.

## Giới hạn còn lại và rollback

A4 chưa đo đủ sáu người, ảnh sân trường thiếu dữ liệu/mask quá nặng; không dựng mặt hoặc texture đã mất. Ảnh cây nấm/flare mặt thực tế, nhiều tông da, blur/nửa sáng và bộ ảnh độc lập vẫn thiếu. Chưa có nghiệm thu nhiều người trên điện thoại thật, cold-start offline hoặc benchmark iPhone/Capacitor. Không tuyên bố hết halo trên mọi ảnh chỉ từ fixture/QC proxy; cần xem toàn ảnh và crop 100% ở cùng mức sáng mục tiêu.

Rollback mã: `49e9710` trước M3, `96da2dc` trước toàn bộ v2 nhưng giữ giao diện vùng ảnh cố định. Trong ảnh: tắt/xóa nhóm v2 hoặc intensity 0 trả snapshot trước nhóm, giữ các chỉnh sửa người dùng khác. Recipe cũ mở không thích ứng vẫn dùng tham số/renderer cũ. Xem [M3 tích hợp và API](light-recovery-v2-m3-review.md).
