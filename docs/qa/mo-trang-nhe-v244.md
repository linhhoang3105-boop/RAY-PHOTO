# Mở trang nhẹ hơn (v244)

Tệp AI chọn vật `vendor/mediapipe/magic_touch.tflite` (6,2 MB, nén còn 5,8 MB) nằm trong danh sách tải sẵn của `dist/sw.js`,
nên ai mở trang cũng phải tải dù không dùng. Nay bỏ khỏi danh sách; tệp vẫn ở chỗ cũ trên trang.

- Tải khi chạm chọn người hoặc vật lần đầu (Tạo sticker, Xóa người, tách lớp ghép, đèn riêng cho người), rồi nằm lại trong bộ nhớ đệm.
- Mỗi lần có bản mới, bộ nhớ đệm cũ bị xóa, nên lần dùng đầu sau khi cập nhật sẽ tải lại, giống các mô hình AI khác.

## Đo (Chromium, iPhone 13 giả lập, lần mở đầu tiên, chưa nén)

| | v242 | v244 |
|---|---|---|
| Dung lượng mở trang | 17,0 MB | 10,8 MB |
| Tải mô hình chọn vật | có | không |

Bản 25 màu: chạm chọn vật lần đầu tải đúng một lần; tắt máy chủ rồi mở lại vẫn chọn được vật.
Chưa thử trên iPhone thật.
