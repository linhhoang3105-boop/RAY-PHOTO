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

## v251 · Rõ hơn

Người dùng thấy thay đổi ở v250 chưa rõ và muốn "từ hiện đại về phim cổ trong tích tắc theo các màu". Đo độ đổi màu trung bình (OKLab ×100)
trên ảnh thật, không kèm màu phim:

| Ảnh | v250 mức 50 | v250 mức 100 | v251 mức 25 | v251 mức 50 | v251 mức 100 |
| --- | --- | --- | --- | --- | --- |
| Áo dài, tường hoa | 1,0 | 2,0 | 1,4 | 2,4 | 3,3 |
| Tốt nghiệp, bó hoa | 1,3 | 2,6 | 1,6 | 2,8 | 3,9 |
| Phố, xe đỏ | 0,8 | 1,6 | 1,5 | 2,6 | 3,6 |

- Mức 50 bây giờ rõ hơn mức 100 cũ. Đầu thanh ăn mạnh hơn cuối thanh.
- Thêm không khí ảnh cũ cho cả tấm: trắng ngả ngà và dịu xuống, xám ấm lại, bóng tối ngả lơ rất nhẹ. Bảng màu ở trên là số của v250; ở v251
  mức 100: đỏ tươi 118, 25, 31 · vàng 196, 158, 91 · lá 71, 102, 86 · lam 31, 134, 156 · trắng 242, 216, 169.
- Da giữ độ sáng và sắc hồng (236, 196, 172 → 237, 192, 168). Đã xem ba khuôn mặt phóng to, một mặt trong bóng râm: bản nháp đầu làm da xỉn
  vàng, tóc đen ngả xanh, môi tối; đã sửa trước khi lên bản.
- Công thức hay bản nháp lưu ở v250 có Sắc độ khác 0 sẽ hiện đậm hơn khi mở lại. Mức 0 vẫn trùng từng điểm ảnh.
