# v211 – Thêm người: đúng người, viền tóc thật, có bóng trên nền

Chạy hết trên máy người dùng, không gọi API.

## Lỗi thấy trên ảnh thật (v210)

| Lỗi | Sửa |
|---|---|
| Người qua đường phía sau bị ghép theo | Bộ dò người khoanh từng người; tự giữ người chính (và bạn có cỡ tương đương) |
| Không đổi được người cần ghép | Hàng ảnh nhỏ "Ghép ai trong ảnh này?": chạm để thêm hoặc bỏ từng người |
| Người chụp xa bị mờ khi phóng lên | Cắt khung sát người từ ảnh gốc, nên người giữ tới 1536 px riêng cho mình |
| Khung kéo to bằng cả ảnh cũ, khó bấm | Khung kéo ôm sát người |
| Người vừa thêm nhỏ xíu, lơ lửng giữa ảnh | Tự đứng ở phần đất phía dưới, cao khoảng 58% khung; ảnh nửa thân thì sát mép dưới. Đã kéo rồi thì giữ nguyên chỗ |
| Tóc thành một khối trơn, dính nền cũ | Viền đi theo từng sợi tóc trong ảnh gốc (`matte`) |
| Không có bóng, người như bay | Bóng dưới chân tự có; thêm **Bóng đổ theo nắng**: Trái, Phải, Ra trước, Ra sau |
| Người chụp ngược sáng tối thui trong cảnh sáng | Đèn bù ở vùng da và áo, giữ đen của tóc và váy |
| Tô bút sửa viền bị giật | Viền chỉ tính một lần, nét bút chồng lên: 350 ms xuống khoảng 110 ms mỗi nhịp trên máy thử không có card đồ họa |

## Quy tắc viền tóc

- Học màu người và màu nền ở hai bên viền, bỏ qua dải đang nghi ngờ.
- Người và nền cùng màu: giữ viền AI.
- Điểm có màu lạ, như tóc viền nắng: giữ theo AI, không đoán.
- Nền cũ nhiều vân (cỏ, lá): không thêm đốm ngoài viền AI.
- Nét bút của người dùng luôn thắng.

## Tương thích

- Lớp người trong bản nháp cũ không tự mọc bóng (`shadow` chưa có thì bằng 0).
- Danh sách người trong ảnh chỉ giữ khi app đang mở. Mở lại bản nháp thì bấm **Tách người bằng AI** để chọn lại.
- Sticker không đổi, và không tự có bóng.

## Còn giới hạn

- Hướng bóng đổ do người dùng chọn theo bóng cây, bóng vật trong ảnh; RAY chưa tự đoán hướng nắng.
- Người bị mép ảnh gốc cắt ngang chân thì không có bóng dưới chân.
- Ảnh ghép quá mờ hoặc quá nhỏ vẫn lộ vì khác độ nét với ảnh nền.

Test: `test/people-cut.test.cjs`, `test/people-harmony.test.cjs`.
