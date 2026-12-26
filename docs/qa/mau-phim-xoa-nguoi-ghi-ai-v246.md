# v246 · Màu phim, vá nền khi xóa người, ghi rõ AI, giao diện

Lời người dùng: "cải thiện màu phim, cải thiện vá ảnh xoá người, app ghi rõ hệ thống vận hành bởi AI theo quy định, sắp xếp giao diện nâng cấp".

## 1. Màu phim (chỉ bộ 25 màu; 90 màu không đổi)

- Lỗi đo được: ảnh đêm bị cứu sáng quá tay (trời đêm .16 lên .33), nếp váy trắng và áo sáng bị bệt, Flash trắng ra xám.
- `film-rescue.js`: khóa mới `rescueFold` (0…1). Cảnh đêm (`nightOf`) chỉ nâng người, trời giữ đen; vùng sáng nâng theo nền sáng quanh điểm nên giữ nếp.
- `preset-curated.js`: cả 25 màu có `rescueFold:1`; chỉnh Flash trắng, Tương phản GR, Vàng hoài cổ, HK điện ảnh, Ráng hạ, HK đêm, Ngày trong, Cinestill, Nắng Phố.
- Trên 8 ảnh thử: trời đêm còn khoảng .23, ảnh ban ngày giữ độ sáng cũ, cặp màu gần nhau nhất 21 → 24, sắc da lệch tối đa 7,1°.
- Công thức, nháp cũ và 90 màu không có khóa mới: 8 ảnh × 5 cách cứu sáng so với bản v245 giống từng điểm ảnh.

## 2. Xóa người

- `remove-trace.js` (mới): viền tóc, áo của người bị xóa còn dính trên người ở lại được vẽ lại; bóng đổ dưới chân đi theo người. Bóng cây, nền tối, bụi cây, chân ngoài khung ảnh thì không đụng.
- `remove-synth.js`: thêm bước ghép mảng lớn theo họa tiết lặp (lan can, vỉa hè, luống hoa). Tối đa 2,5 giây; hết giờ thì giữ bản đang có.
- Đo trong app thật (chế độ Nhanh), sai khác so với nền thật, chi tiết/mảng lớn, càng nhỏ càng tốt:

| Ảnh | v245 | v246 |
|---|---|---|
| Đêm | 24,9 / 11,5 | 23,4 / 10,7 |
| Tháp | 21,6 / 10,1 | 21,0 / 9,6 |
| Đường | 18,4 / 9,2 | 17,7 / 8,6 |
| Phố | 37,1 / 29,1 | 34,8 / 28,2 |
| Sông | 29,7 / 20,3 | 28,7 / 20,2 |
| Mây | 8,6 / 6,6 | 8,7 / 6,7 |

- Còn hạn chế: bóng phức tạp lẫn trong bóng cây trên cỏ được để nguyên; nền phía sau là AI đoán. Thêm khoảng 1–2 giây mỗi lần xóa trên máy thử.

## 3. Ghi rõ AI

- Căn cứ: Luật Trí tuệ nhân tạo 134/2025/QH15 (hiệu lực 01/03/2026), Nghị định 142/2026/NĐ-CP điều 18 (hiệu lực 01/05/2026), chính sách nội dung AI của Google Play. Chỉ đọc được bản tóm tắt, chưa đọc được văn bản gốc; cần người hiểu luật xem lại trước khi nộp.
- Trang chủ, menu ⋯, phần giới thiệu và chân trang có "AI trong RAY" (`ai.html`): AI làm gì, cách nhận ra, giới hạn, dùng có trách nhiệm, gửi báo cáo, mô hình.
- `ai-mark.js`: ảnh JPEG/PNG lưu ra có XMP với `Iptc4xmpExt:DigitalSourceType` và tên công cụ AI đã dùng. Điểm ảnh không đổi. Ảnh mở vào đã có dấu thì giữ dấu; Photobooth gộp dấu của các ô.
- Màn lưu ảnh ghi AI đã tham gia khâu nào, có ô bật nhãn chữ "Ảnh có chỉnh bằng AI" (mặc định tắt, nhớ lựa chọn).
- Chưa có: dấu trong tệp video. Mạng xã hội có thể xóa dấu khi nén ảnh.

## 4. Giao diện

- Trang chủ: hàng 8 nút mở nhanh ngay màn đầu, màu phim lên trước phần giới thiệu, thẻ có AI mang nhãn AI.
- Trình chỉnh trên điện thoại: AI Cứu sáng · Cứu cháy là nút vàng hai dòng, công cụ có AI mang dấu ✦; bảng Bộ lọc còn ba hàng, Cường độ và Bóng loáng cạnh nhau, ảnh màu lớn hơn; Mặt & da mở ra thay chỗ hai thanh đó.
- Thay nền, Ghép ảnh: việc chính đứng đầu, kho sticker xuống sau. Điều chỉnh, Nắng: bỏ tiêu đề lặp.

## 5. Kiểm tra

`test/ai-mark-v246.test.cjs`, `test/xoa-nguoi-v246.test.cjs`, phần v246 trong `test/film-rescue.test.cjs`; chạy thử trên iPhone 13, màn 320 px, máy tính, tiếng Việt và tiếng Anh, bản 25 và 90 màu.

## v247: hộp thư của app
- Mẫu báo cáo AI mở thư tới hộp thư của app; địa chỉ cũng ghi trong `ai.html`, `privacy.html`, `support.html`. Đổi địa chỉ thì sửa đủ bốn nơi (có bài kiểm tra).
- `privacy.html` ghi rõ "Chính sách quyền riêng tư", tên app, người phát triển và nơi liên hệ, theo quy định Dữ liệu người dùng của Google Play.
