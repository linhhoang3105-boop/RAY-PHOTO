# Makeup Lab: ảnh luôn ở khung lớn trên điện thoại — v133

## Yêu cầu

"Sao vẫn nhỏ thế? Chỉnh lại giao diện." Ảnh chụp iPhone sau v131: ảnh ngang trong Makeup chỉ khoảng 214×157 px. Thanh tiêu đề trang chủ RAY ("Lưu ảnh") nằm chồng trên thanh của Makeup, và bảng chỉnh chiếm hơn nửa màn hình.

## Nguyên nhân

- **Trang chủ RAY** đặt trình chỉnh ảnh trong một khung lồng (`#darkroomFrame`) và giữ thanh tiêu đề của mình ở trên (~48 px, cộng vùng tai thỏ). Makeup Lab mở trong khung đó nên có hai thanh tiêu đề chồng nhau.
- **Bảng tự nâng (`sheet-auto`):** chỉ cần cuộn danh sách look xuống là bảng nâng cao, ảnh co còn ~165 px. Bảng chỉ hạ lại khi cuộn về sát đầu. v131 đã chặn cuộn tự động, nhưng cuộn bằng tay vẫn kích hoạt.
- **Hàng chọn** Nhuộm tóc / AI tự make / Các look / Chỉnh tay cao 57 px, **bảng chỉnh** mặc định 39% chiều cao màn hình.

## Sửa (chỉ giao diện, không đụng nhận diện/makeup)

- `dist/darkroom/makeup-lab-editor.js`: theo dõi trạng thái mở của hộp Makeup. Khi đang nằm trong trang chủ cùng nguồn, bật/tắt lớp `ray-lab-immersive` trên trang chủ; khi rời trang thì tắt.
- `dist/studio.css`: với `ray-lab-immersive`, ẩn thanh tiêu đề và thanh điều hướng của trang chủ, khung chỉnh ảnh cao 100%. Phía trên chừa `env(safe-area-inset-top)` để nút Quay lại và Xong của Makeup không nằm dưới tai thỏ/giờ/pin.
- `source/makeup-lab/lab.js`: trong RAY (`ray-embed`), không tự nâng bảng khi cuộn. Muốn bảng to thì bấm **Mở rộng**, thu bảng thì bấm **Thu gọn**.
- `source/makeup-lab/lab.css`: trên điện thoại trong RAY, bảng mặc định `clamp(232px, 33dvh, 318px)`; nút hàng chọn cao 38 px.
- Dựng lại `dist/darkroom/makeup-lab/` bằng `scripts/build-makeup-lab.mjs`; `--check` khớp nguồn.

## Kết quả (Chromium, khung 402×874 mật độ 3, mở qua trang chủ RAY)

| | Trước | Sau |
|---|---|---|
| Thanh tiêu đề trang chủ khi Makeup mở | 48 px | ẩn |
| Hàng chọn | 57 px | 47 px |
| Vùng ảnh (cao) | 355 px (máy người dùng ~170 px khi bảng nâng) | **447 px** |
| Ảnh dọc 1206×1809 | 236×355 | **290×435** |
| Ảnh ngang 1085×723 | giới hạn theo chiều cao | **390×260** (tràn chiều ngang) |
| Bảng chỉnh | 322 px | 288 px |

Cuộn danh sách look bằng tay thì vùng ảnh vẫn 447 px. Đóng Makeup thì thanh tiêu đề trang chủ hiện lại.

## Kiểm chứng

- `test/makeup-lab-immersive.test.cjs` (2 bài):
  - Trang chủ chỉ ẩn thanh khi hộp Makeup mở và có khoảng đệm vùng an toàn.
  - Lab trong RAY không tự nâng bảng; hàng chọn và bảng gọn; bản dựng chứa đủ thay đổi.
- `test/makeup-lab-layout.test.cjs` (v131) vẫn đạt.
- Hồi quy toàn bộ `npm test`: **946 bài, 944 đạt, 0 lỗi, 2 bỏ qua** (suy luận LaMa tùy chọn).
- Chưa thử trên iPhone thật. Nếu máy vẫn hiện bản cũ, tải lại trang 1–2 lần (hoặc đóng hẳn app trên màn hình chính rồi mở lại).
