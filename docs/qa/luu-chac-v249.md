# v249 · Lưu ảnh không còn đứng im

Người dùng báo "bản 90 không lưu được". Luồng lưu thường (không chỉnh, AI tự cứu sáng, Da hồng hào, Xóa phông, chỉnh dáng,
màu của bộ 90) chạy đúng trên trang thật với iPhone 14 giả lập, nên lỗi được dựng lại bằng tình huống xấu. Bản 25 màu dùng
chung mã lưu nên cũng được sửa.

| Tình huống | v248 | v249 |
| --- | --- | --- |
| Kho trên máy (IndexedDB) nhận lệnh cất nháp mà không trả lời | Treo ở "Đang lưu ảnh", không đóng được | Sau 6 giây vẫn dựng và lưu ảnh, nháp cất tiếp phía sau |
| AI tìm người/da chưa xong | Chờ tới 60 giây, không nói lý do | Hộp ghi đang tìm gì, có nút "Lưu luôn, không chờ AI"; ảnh ghi rõ phần chưa kịp vào |
| iPhone từ chối bảng chia sẻ | Dòng báo nằm khuất sau hộp ảnh | Báo ngay trong hộp: nhấn giữ vào ảnh, chọn "Lưu vào Ảnh" |
| Trình duyệt trong Zalo/Facebook (không có bảng chia sẻ) | Bấm không ra gì | Như trên, kèm lời khuyên mở bằng Safari |
| Kho ảnh đầy | Vẫn ghi "Đã cất trong Kho ảnh" | Ghi là chưa cất được, vẫn lưu vào máy được |
| Safari ngắt kết nối kho khi trang nằm nền | Mọi lần cất sau đều lỗi | Tự mở lại kết nối một lần |

## Makeup + tóc + chỉnh màu trên cùng một ảnh

Người dùng cho biết thêm: làm cả ba việc rồi thì không lưu được, ở cả hai bản. Làm lại trên ảnh 12 MP (2656 × 4593), đo bộ nhớ
thật của trang trong Chromium. Chưa đo được trên iPhone, nên đây là nguyên nhân có khả năng nhất chứ chưa phải đã xác nhận.

| | v248 | v249 |
| --- | --- | --- |
| Trước khi lưu, sau dọn rác | 1401 MB | 1023 MB |
| Đỉnh lúc lưu | 1919–2136 MB | 1647–1779 MB |
| Sau khi lưu, sau dọn rác | 1457 MB | 879 MB |
| Bộ nhớ WASM của Makeup còn giữ | 171 MB | 0 MB |

Bảng trên là bản 90 màu. Bản 25 màu đo riêng: đỉnh lúc lưu 1867–1961 MB → 1779–1900 MB (chỉ giảm 3–5%), sau khi lưu 1346 → 1052 MB.
Phần app thật sự giữ sau khi lưu khoảng 290 MB (ảnh gốc 47, canvas 28, mảng 95, JS 114); còn lại là phần Chromium giữ riêng, không
suy ra cho Safari được. Vì vậy chỗ dựa chính khi máy vẫn thiếu là lưu cỡ gọn hơn ở lần sau.

- Đóng Makeup rồi, ba bộ AI nhận diện, mặt nạ da và một ảnh nháp đủ cỡ (47 MB) vẫn nằm lại. Giờ trả hết ngay trước khi dựng ảnh,
  hoặc 12 giây sau khi đóng Makeup. Mở lại thì tự nạp, quét mặt vẫn chạy.
- Safari hết bộ nhớ là tắt cả trang, không báo lỗi được. Dấu "đang dựng" còn sót ở lần mở sau cho biết vừa bị như vậy: trong một
  ngày, ảnh lưu giảm một nửa số điểm ảnh (bị nữa thì giảm tiếp, thấp nhất 2,5 MP) và app nói rõ.
- Ảnh lưu của v248 và v249 giống nhau từng điểm ảnh ở phép thử này.

Dòng báo chung của trang giờ nằm trong hộp thoại đang mở, nên không bị hộp che. Điểm ảnh của ảnh lưu không đổi.

Chưa thử trên iPhone thật. Phép thử: `test/luu-chac-v249.test.cjs`.
