# v212 – Photobooth: Live Photo từ iPhone, xem thử và video mượt

## Live Photo trên iPhone: được gì, không được gì

| Việc | Trạng thái |
|---|---|
| Chọn thẳng Live Photo trong Safari | Trang web chỉ nhận ảnh tĩnh, không nhận phần chuyển động. Đây là giới hạn của iPhone, RAY không vượt qua được |
| Live Photo → Lưu thành video → chọn video đó | Được, ô tự lặp, có nhãn LIVE |
| Chọn cùng lúc ảnh và MOV cùng tên từ Tệp | Được, tự ghép thành một ô (có từ v100) |
| Lưu bộ ảnh ra dạng Live Photo | Không được từ trang web. Việc ghép ảnh với video thành Live Photo chỉ app cài trên máy mới làm được. RAY lưu video MP4 và ảnh PNG |

Mới: RAY đọc mã ghép cặp của Apple trong ảnh (thẻ 0x0011). Thấy ô nào là ảnh tĩnh của Live Photo thì hiện dải nhắc ngay trên khung,
kèm ba bước lấy chuyển động. Video chọn sau đó vào đúng những ô đang đứng yên, giữ màu của ô. Nếu iPhone xóa mã này khi đưa ảnh
cho trang web thì dải nhắc không hiện; hướng dẫn cũ trong mục "Dùng Live Photo từ iPhone" vẫn còn.

## Chỗ giật đã sửa

Đo bằng bốn clip 3 giây, 30 hình/giây, có đánh số từng hình, chạy Chrome không có card đồ họa.

| | Trước | Sau |
|---|---|---|
| Xem chuyển động | 6 hình/giây | 28–29 hình/giây |
| Xem chuyển động khi dùng màu phim | 9–10 hình/giây | 13–14 hình/giây (tự hạ cỡ hình lúc chạy) |
| Video xuất ra: nhịp khung | trung bình 44 ms, có chỗ khựng 163 ms | đều 33 ms |
| Video xuất ra: hình bị nhảy | tới 4 hình | không có, 149/149 hình liên tiếp |
| Ảnh xem trước trên màn hình nét cao | 480 px, bị mềm | theo đúng màn hình, tới 1200 px |

- **Xem thử:** mỗi video tự chạy, chỉ tua khi lặp lại hoặc lệch. Trước đây tua từng hình, từng ô một.
- **Xuất video:** dựng đủ từng khung bằng bộ nén H.264 của máy (WebCodecs) rồi tự gói MP4 (`dist/mp4-writer.js`), không ghi hình
  theo thời gian thực nữa. Máy chậm thì chờ lâu hơn, nhưng video không rớt hình. Có phần trăm và thời gian còn lại, giữ màn hình sáng.
- Máy không có bộ nén này thì tự về cách ghi cũ.
- iPhone ở chế độ nguồn điện thấp có thể chặn video tự chạy: xem thử tự về cách tua từng hình, video xuất ra không bị ảnh hưởng.

## Còn giới hạn

- Chưa chạy trên iPhone thật; số đo ở trên là của Chrome trên máy chủ.
- Video xuất ra không có tiếng, như trước.
- Video dài 20 giây kèm màu phim có thể mất vài phút.

Test: `test/booth-smooth.test.cjs`, `test/app.test.cjs`, `test/media.test.cjs`.
