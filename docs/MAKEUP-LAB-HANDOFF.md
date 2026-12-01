# Toàn bộ Makeup V5.90 trong RAY PHOTO — v123

## Phạm vi

Đưa toàn bộ Makeup trong `RAY-PHOTO-Makeup-Lab-V5.90.html` do người dùng cung cấp vào RAY: da/nền/finish skin, mắt, mi, mày, lens, môi, má hồng, looks/AI, công thức và các bước. File đó không có công cụ nhuộm tóc. `hair-core.js`, `hair-editor.js`, `beauty-runtime.js`, `brow-core.js` và `brows.js` giữ nguyên nguồn; mày cũ chỉ còn phục vụ nháp cũ. Không thêm bộ lọc hoặc sửa AI Composer, Photobooth hay các thuật toán gốc.

Mục Makeup mở phần AI của giao diện Lab. RAY và thanh ngay dưới header Lab đều có bốn lựa chọn Nhuộm tóc / AI tự make / Các look / Chỉnh tay; thanh Lab nằm ngoài vùng cuộn và thu gọn. AI/Look chỉ mở đúng vùng, không tự áp công thức. Chỉnh tay nhớ công cụ đã chọn; chọn tóc giữ giao diện/công cụ nhuộm cũ và tài liệu makeup đang chỉnh. Menu ⋯ vẫn có Nhuộm tóc RAY. Không còn giới hạn nhóm mắt/mày hoặc eye gloss như v120; chỉ giữ các công cụ vốn ẩn trong bản V5.90 gốc.

## Nguồn và bản dựng

- `source/makeup-lab/reference-V5.90.html`: nguyên bản đầu vào để đối chiếu, không phải entry point chạy.
- `source/makeup-lab/lab.js`, `lab.css`, `index.template.html`, `startup.js`: mã/giao diện đã tách từ file đầu vào. Các thay đổi nối tài nguyên và cầu nối được giữ riêng.
- `source/makeup-lab/document-codec.js`: định dạng trạng thái có giới hạn và biến đổi tọa độ/mặt nạ.
- `source/makeup-lab/integration.js`: API đồng bộ cho renderer và mở giao diện chỉnh.
- `source/makeup-lab/preview.js`: giới hạn kích thước xem trước khi kéo, gộp yêu cầu và lưu tối đa hai frame đã dựng; không tham gia xuất ảnh.
- `scripts/build-makeup-lab.mjs`: ghép thành `dist/darkroom/makeup-lab/`; `--check` kiểm tra đồng bộ, không ghi file.
- `dist/darkroom/makeup-lab-core.js`, `makeup-lab-editor.js`, `makeup-lab-editor.css`: adapter RAY, vòng đời iframe cùng nguồn, điều khiển mở/bỏ, bảo vệ nguồn ảnh và thay riêng các kênh cũ.

`assemble-source.mjs` gọi bộ dựng Lab khi manifest tồn tại, nên `source:build`, `source:check`, build hosting, portable, standalone và native đều dùng cùng phiên bản. Bản HTML standalone nhúng cả giao diện Lab qua `srcdoc`; chế độ `--offline` dùng tài nguyên AI nhúng của parent. Bản web/portable dùng các mô hình/WASM đã có trong `dist/vendor/mediapipe/`.

## Luồng dựng ảnh

Parent giữ ảnh gốc; không nhận PNG Lab làm nguồn mới. Khi bấm ✓ Xong, Lab gửi tài liệu thông số/vùng bằng `ray-makeup:document`. Adapter kiểm tra đúng cửa sổ, origin và ảnh đang mở trước khi chấp nhận. Hủy không đổi snapshot; mở lại khôi phục tài liệu đã chấp nhận.

`beautyApply` gọi renderer Lab ở đúng giai đoạn trước chỉnh dáng và các lớp màu. Với tài liệu đầy đủ mới, trong lượt đó tạm tắt năm giá trị cũ `skin`, `smooth`, `lip`, `blush`, `brow`, sau đó hoàn nguyên bằng `finally`; nhuộm tóc chạy như trước. Bộ giá trị tạm tắt bao gồm cả người đang chọn và giá trị toàn cục để chặn mày thủ công cũ chạy chồng. Lab dùng ảnh trước makeup của chính lượt dựng làm tham chiếu để các bước giữ kết cấu/cường độ tổng không đem pixel đã xóa quay lại.

Tài liệu mới có `scope: full`. Codec giữ scope tùy chọn: tài liệu v120 không có marker vẫn giữ mày độc lập và các cờ mắt/mày đã tắt trước đó, nên mở lại không tự đổi ảnh. Khi người dùng bấm Xong từ Lab mới, capture ghi scope đầy đủ; không tự bật các thông số cũ đã tắt. Các kiểu/AI/công cụ mới vẫn có thể bật và chỉnh bình thường.

Tài liệu chứa các mặt/mốc, settings, nét sửa, cường độ và mặt nạ có giới hạn; không chứa canvas, hàm hoặc ảnh nguồn mới. Snapshot đã chấp nhận được xem là bất biến. Adapter ghi nhớ chữ ký theo tham chiếu để cache không băm lại toàn bộ mặt nạ mỗi khung hình. Mọi chỉnh sửa hoặc biến đổi phải tạo tài liệu mới, không sửa đối tượng trong lịch sử.

`RaySession` giữ `makeupLab` trong capture/restore/nháp/undo/redo. Nháp mở lạnh chờ renderer sẵn sàng, kể cả tài liệu chỉ nằm trong bước redo. Cache của effect-layers và compose có chữ ký Lab; cắt/xoay/lật đi qua `RayMakeupLab.remap` trước restore. Nháp cũ không có tài liệu Lab vẫn chạy thuật toán cũ cho tới khi người dùng áp dụng bản mới.

## Kiểm tra trước khi phát hành

Chạy `npm run source:build`, `npm run source:check`, các kiểm tra `test/makeup-lab-*.test.cjs`, sau đó `npm test`. Kiểm tra ba dạng build, API local/standalone, tài nguyên đủ, engine nhuộm tóc và catalog Bộ lọc không thay đổi. Kiểm tra điều hướng mới ở [báo cáo v122](qa/makeup-navigation-v122.md); hậu kiểm đầy đủ trước đó ở [báo cáo v121](qa/makeup-lab-v121.md); phạm vi hẹp trước đó được lưu ở [báo cáo v120](qa/makeup-lab-v120.md).

## Mở nguồn và xem trước — v123

`openForRay` đưa đối tượng ảnh/canvas cùng nguồn của parent vào Lab trực tiếp; nhánh Blob/URL độc lập giữ đường đọc ảnh cũ. Parent chờ callback `onReady` sau khi nguồn và giao diện đã khôi phục xong rồi mới hiện dialog; chờ nhận diện không làm mất nguồn. Close event cũ phải được phân biệt với phiên mới, không xóa nguồn hiện hành. Parent giữ một lease tạm dừng `RayPreview` trong lúc mở/chỉnh, trả lại đúng một lần khi đóng/hủy/lỗi.

Nguồn của phiên Makeup vẫn là ảnh gốc; PNG chỉ được tạo trễ khi thao tác lưu riêng của Lab cần bản nhị phân, gồm tải dự án `.ray` và lưu mốc bước/viền mặt trên thiết bị. Luồng Xong/lưu ảnh/lưu nháp của RAY tiếp tục gửi tài liệu chỉnh được. `source/makeup-lab/preview.js` điều phối riêng phần xem trước: gộp yêu cầu, bộ đệm tối đa hai ảnh, mức nhẹ khi kéo và hoàn thiện khi nghỉ. Bộ dựng màu/mỹ phẩm và `renderInto`/export full size giữ nguyên. Màu tóc là phụ thuộc của cache, nên đổi tóc/nhận diện làm mất hiệu lực đúng frame; guide/so sánh và lịch sử vẫn độc lập.

Nhận diện và phân vùng giữ mã thế hệ ảnh/lượt quét qua các lần chờ; mở lại cùng đối tượng ảnh không cho phép kết quả cũ thay mặt nạ hoặc danh sách người của phiên mới. Xong và các lệnh gửi tài liệu cũng kiểm tra phiên trước khi chấp nhận kết quả đang chờ.

Warm-up model chỉ còn tự chạy trong bản Lab độc lập; iframe Makeup đang ẩn không tự mở thêm các mô hình AI. Nhận diện thật vẫn tải mô hình khi cần bằng đường hiện có. Xem [kiểm chứng v123](qa/makeup-performance-v123.md); số đo CPU/Canvas dùng để so sánh nội bộ, không phải FPS hoặc cam kết tốc độ trên iPhone.

## Khung Makeup hiện ảnh đã chỉnh trong RAY — v137

- **Ảnh cuối không đổi:** `beautyApply` vẽ makeup lên ảnh gốc, rồi các bước màu/lớp chạy sau.
- **`prepareLook(job)`** chạy khi dialog hiện lần đầu (`reveal`):
  - Dựng `render(out, ảnh gốc ở cỡ 960/1280)` với `P.frame='none'`, `P.stamp=false`, `current=null` (không makeup Lab) và `BODY.peek=true` (không chỉnh dáng).
  - Khác ảnh gốc ≤ 2 mức thì bỏ (Lab như cũ).
  - Khóa `lookKey()` gồm ảnh, P, F, NK, LK, các lớp, giá trị làm đẹp. Mở lại cùng trạng thái thì dùng lại.
- **`refineLook(job)`** chạy sau khi `openForRay` xong (đã nhận diện): dựng 480 px từ ảnh gốc và từ `lookShift` (±40). `lookSlope` mã hóa độ dốc 0,15–2,6 vào canvas.
- **`afterPreview`**: nhuộm/làm đẹp RAY như cũ, rồi `applyLook(khung, đã chỉnh, gốc+làm đẹp, độ dốc)`.
  - Ảnh "gốc" vẽ đúng như `preview.js` vẽ (canvas mới, mặc định), nên chỗ không makeup cho ra đúng ảnh đã chỉnh.
  - Mỗi cỡ khung lưu tối đa 3 bộ điểm ảnh.
- **`afterPreviewKey`** thêm `['look', version]`, để bộ nhớ đệm khung Lab đổi khi ảnh đã chỉnh hoặc độ dốc xong.
- **`engine.comparePreview()`** trả ảnh đã chỉnh cho So sánh. `RayMakeup.refreshPreview()` (preview.js) xóa bộ nhớ đệm khung và vẽ lại.
- **`RayMakeupLab.previewLook()`**: trạng thái để kiểm thử/chẩn đoán.

