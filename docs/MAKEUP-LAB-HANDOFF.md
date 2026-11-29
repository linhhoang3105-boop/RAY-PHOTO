# Makeup Lab V5.90 trong RAY PHOTO — v120

## Phạm vi

Thay phần da/nền/finish skin, môi và má hồng bằng bộ xử lý trong `RAY-PHOTO-Makeup-Lab-V5.90.html` do người dùng cung cấp. File đó không có công cụ nhuộm tóc. `hair-core.js`, `hair-editor.js`, `beauty-runtime.js`, `brow-core.js` và `brows.js` giữ nguyên. Không thêm bộ lọc hoặc sửa AI Composer, Photobooth hay các thuật toán gốc.

Các tab Da, Môi, Má hồng của RAY mở giao diện Lab có sẵn; tab Tóc và Mày giữ điều khiển hiện tại. Trong chế độ tích hợp, Lab không áp các công cụ mắt/mày để tránh chồng với công cụ RAY ngoài phạm vi yêu cầu.

## Nguồn và bản dựng

- `source/makeup-lab/reference-V5.90.html`: nguyên bản đầu vào để đối chiếu, không phải entry point chạy.
- `source/makeup-lab/lab.js`, `lab.css`, `index.template.html`, `startup.js`: mã/giao diện đã tách từ file đầu vào. Các thay đổi nối tài nguyên và cầu nối được giữ riêng.
- `source/makeup-lab/document-codec.js`: định dạng trạng thái có giới hạn và biến đổi tọa độ/mặt nạ.
- `source/makeup-lab/integration.js`: API đồng bộ cho renderer và mở giao diện chỉnh.
- `scripts/build-makeup-lab.mjs`: ghép thành `dist/darkroom/makeup-lab/`; `--check` kiểm tra đồng bộ, không ghi file.
- `dist/darkroom/makeup-lab-core.js`, `makeup-lab-editor.js`, `makeup-lab-editor.css`: adapter RAY, vòng đời iframe cùng nguồn, điều khiển mở/bỏ, bảo vệ nguồn ảnh và thay riêng các kênh cũ.

`assemble-source.mjs` gọi bộ dựng Lab khi manifest tồn tại, nên `source:build`, `source:check`, build hosting, portable, standalone và native đều dùng cùng phiên bản. Bản HTML standalone nhúng cả giao diện Lab qua `srcdoc`; chế độ `--offline` dùng tài nguyên AI nhúng của parent. Bản web/portable dùng các mô hình/WASM đã có trong `dist/vendor/mediapipe/`.

## Luồng dựng ảnh

Parent giữ ảnh gốc; không nhận PNG Lab làm nguồn mới. Khi bấm ✓ Xong, Lab gửi tài liệu thông số/vùng bằng `ray-makeup:document`. Adapter kiểm tra đúng cửa sổ, origin và ảnh đang mở trước khi chấp nhận. Hủy không đổi snapshot; mở lại khôi phục tài liệu đã chấp nhận.

`beautyApply` gọi renderer Lab ở đúng giai đoạn trước chỉnh dáng và các lớp màu. Trong lượt đó chỉ tạm tắt bốn giá trị cũ `skin`, `smooth`, `lip`, `blush`, sau đó hoàn nguyên bằng `finally`; nhuộm tóc và mày gốc chạy như trước. Lab dùng ảnh trước makeup của chính lượt dựng làm tham chiếu để các bước giữ kết cấu/cường độ tổng không đem pixel đã xóa quay lại.

Tài liệu chứa các mặt/mốc, settings, nét sửa, cường độ và mặt nạ có giới hạn; không chứa canvas, hàm hoặc ảnh nguồn mới. Snapshot đã chấp nhận được xem là bất biến. Adapter ghi nhớ chữ ký theo tham chiếu để cache không băm lại toàn bộ mặt nạ mỗi khung hình. Mọi chỉnh sửa hoặc biến đổi phải tạo tài liệu mới, không sửa đối tượng trong lịch sử.

`RaySession` giữ `makeupLab` trong capture/restore/nháp/undo/redo. Nháp mở lạnh chờ renderer sẵn sàng, kể cả tài liệu chỉ nằm trong bước redo. Cache của effect-layers và compose có chữ ký Lab; cắt/xoay/lật đi qua `RayMakeupLab.remap` trước restore. Nháp cũ không có tài liệu Lab vẫn chạy thuật toán cũ cho tới khi người dùng áp dụng bản mới.

## Kiểm tra trước khi phát hành

Chạy `npm run source:build`, `npm run source:check`, các kiểm tra `test/makeup-lab-*.test.cjs`, sau đó `npm test`. Kiểm tra ba dạng build, API local/standalone, tài nguyên đủ, engine tóc/mày và catalog Bộ lọc không thay đổi. Hậu kiểm thực tế và giới hạn nằm trong [báo cáo v120](qa/makeup-lab-v120.md).
