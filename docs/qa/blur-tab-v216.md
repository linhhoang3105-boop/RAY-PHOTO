# v216 – Blur thành nút riêng, bỏ "Độ mờ nền", gộp "Mờ chuyển động"

Yêu cầu: "sao vào link mới nhất k thấy hiệu ứng blur" và "xem blur và độ mờ nền có khác nhau k? nếu k thì xoá độ mờ nền đi, chỉ
giữ lại mờ chuyển động và xếp nó lên cùng blur".

## 1. Vì sao không thấy

v214–v215 để Blur trong Điều chỉnh. Trên điện thoại nút Điều chỉnh bị cắt ở mép màn hình, trang chủ cũng không nhắc tới Blur.

Nay, ở cả hai link:

- Thanh công cụ có nút **Blur** ngay sau AI Composer. Các nút hẹp lại nên Bộ lọc, AI Composer, Blur và Điều chỉnh cùng hiện trọn từ
  màn hình 360 px trở lên; từ 375 px còn ló mép nút Nắng để biết hàng nút kéo tiếp được.
- Trang chủ có ô **Blur** ở hàng đầu. Cuối trang chủ hiện số phiên bản đang chạy (trước đây dòng này để trống vì đọc sai tên bản).
- Trong Blur, sáu nút kiểu hiện đủ một hàng, không phải kéo ngang.
- Dùng được cho video như trước.

## 2. "Độ mờ nền" và Blur

| Thanh cũ (mục Vùng nét) | Làm gì | Nay |
| --- | --- | --- |
| Độ mờ nền | Mờ ngoài một vòng bầu dục, bằng cách thu nhỏ rồi phóng to nên thấy ô vuông | Bỏ. Vòng tròn trong Blur làm cùng việc |
| Mờ chuyển động + Góc chéo | Kéo vệt ngoài vòng, chồng mờ lên ảnh gốc nên thấy bóng đôi | Vào Blur, nút **Chuyển động** |

Nút Chuyển động gộp với kiểu "Lướt" của v214, vì cả hai cùng kéo vệt nền và chỉ khác chỗ giữ nét:

- **Giữ nét người**: tự tách người (kiểu Lướt cũ).
- **Giữ nét trong vòng**: chạm hoặc kéo trên ảnh để đặt vòng, hai ngón để đổi cỡ. Dùng cho ảnh không có người, xe, cảnh.

Vòng nay là hình tròn, không kéo thành bầu dục được như vòng cũ.

Bài đã lưu với hai thanh cũ vẫn hiện như lúc lưu; chỉ khi mở bài như vậy hai thanh cũ mới hiện lại để giảm hoặc tắt.

Mục "Vùng nét" còn lại phần chọn nơi hiện nắng, quầng sáng (Trong vòng / Ngoài vòng), nên đổi tên thành **Vòng ánh sáng**.

## Đã thử

- Trang chủ → ô Blur → mở ảnh → từng nút, màn hình 390, 375, 360 px và máy tính, cả hai bộ màu.
- Video: Chuyển động theo người, theo vòng, chạm đặt vòng.
- Bản nháp cũ dừng ở mục Blur hoặc Vùng nét; bài cũ có Độ mờ nền và Mờ chuyển động.
- Kiểm thử mới: `test/blur-tab.test.cjs`.

Chưa chạy trên iPhone thật.
