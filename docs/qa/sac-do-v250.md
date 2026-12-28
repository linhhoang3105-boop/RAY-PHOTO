# v250 · Thanh Sắc độ, và năm mức chỉnh của màu phim đứng chung một chỗ

## Vì sao mỗi bản như thiếu một nút

Hai bản dùng chung mã và có đủ nút như nhau. Trên điện thoại, mở **Mặt & da** thì **Cường độ** và **Bóng loáng cả ảnh** bị giấu đi,
và máy nhớ trạng thái mở/đóng đó riêng cho từng nơi mở app. Bản 25 đang mở nên như thiếu Cường độ, bản 90 đang đóng nên như thiếu
Da hồng hào.

Nay năm mức chỉnh đứng chung ngay trên dãy màu, giống nhau ở hai bản, không cái nào che cái nào:

| Màn hình | Cách hiện |
| --- | --- |
| Điện thoại, máy tính bảng dọc | Năm nút Cường độ · Sắc độ · Sáng mặt · Da hồng · Bóng loáng; chạm nút nào thì thanh kéo rộng của nút đó hiện ngay dưới, nút đang có mức chỉnh mang một chấm vàng |
| Laptop (từ 1000 px) | Năm thanh hiện cùng lúc, cạnh Toàn ảnh / Trong vùng / Ngoài vùng; đang vẽ vùng thì xuống một hàng riêng |

Khung công cụ giữ chiều cao cũ nên ảnh không đổi cỡ. Đã xem ở 360×640, 390×664, 820×1000, 844×390, 1024×700, 1366×700, tiếng Việt và
tiếng Anh.

**Cường độ** đo trên ảnh thật, 13 màu của bản 25 và 10 màu của bản 90, ở 0/25/50/75/100%: 0% trùng ảnh gốc từng điểm ảnh, càng kéo càng
đậm đều tay ở cả hai bản. Không phải sửa cách tính.

## Sắc độ

Một thanh 0–100 tô dần sắc hoài cổ lên đúng màu phim đang chọn (`raySacDo`, `dist/darkroom/color-shade.js`). Công thức của 25 và 90 màu
không đổi. Mọi màu trong ảnh cùng ngả theo. Ở mức 100:

| Màu | Trước | Sau |
| --- | --- | --- |
| Đỏ tươi | 224, 32, 36 | 139, 41, 51 (đỏ đô) |
| Cam | 240, 130, 40 | 181, 116, 84 (gạch) |
| Vàng | 250, 215, 40 | 220, 196, 131 (vàng ngà) |
| Lá | 50, 120, 50 | 74, 111, 90 (rêu bạc) |
| Xanh lam | 30, 80, 210 | 39, 128, 166 (xanh lơ) |
| Tím | 120, 60, 180 | 99, 91, 144 (tím khói) |
| Hồng gắt | 236, 90, 140 | 184, 105, 121 (hồng khô) |
| Da sáng | 236, 196, 172 | 233, 197, 178 |
| Xám / trắng / đen | 128 / 245 / 12 | hơi lạnh / ngà nhẹ / giữ nguyên |

- Chạy sau màu phim và ánh sáng, trước Bóng loáng và hạt phim. Bảng tra 33³ (khoảng 25 ms để dựng), vẽ theo dải 256 hàng nên lúc lưu
  không giữ thêm một bản đủ cỡ trong bộ nhớ.
- Đổi màu phim thì mức Sắc độ giữ nguyên; kéo Cường độ không làm đổi Sắc độ. Có trong lớp, công thức "Màu của tôi", hoàn tác, bản nháp.
- Mức 0: ảnh trùng v249 từng điểm ảnh (so với trang đang chạy, mỗi bản 13–14 màu, ở cường độ 100 và 40).
- Kéo 65 → hoàn tác 0 → làm lại 65 → Áp dụng: ảnh sau Áp dụng trùng ảnh trước Áp dụng.
