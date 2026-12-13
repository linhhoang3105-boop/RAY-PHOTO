# v183 — Tóc phồng

## Yêu cầu
Làm phồng chân tóc bằng chính sợi tóc thật trong ảnh: nhân sợi lên, biến tóc bết thành tóc bồng bềnh, chỉ bằng một thanh trượt.

## Chỗ dùng
**Makeup → Nhuộm tóc → Tóc phồng**, ngay dưới "Màu khác".
- Mỗi người có giá trị riêng, giống các thanh khác.
- Cần AI nhận diện được khuôn mặt.
- Chạy sau màu nhuộm và trước son, má, mày.
- Giá trị đi theo phiên làm việc, hoàn tác và Makeup V5.90, như các giá trị làm đẹp khác.

## Cách làm (`dist/darkroom/hair-volume-core.js`)
1. **Nâng theo bán kính** quanh khuôn mặt, tính theo toạ độ của hình oval mặt:
   - Mặt (bán kính dưới 1,02) đứng yên.
   - Vùng chân tóc được kéo giãn mềm.
   - Phần tóc còn lại dịch ra ngoài nguyên khối.
   - Mạnh nhất ở đỉnh đầu, nhạt dần về hai vai.
   - Mức 100 nâng đỉnh tóc khoảng 0,26 nửa chiều cao mặt.
2. **Tóc là một lớp đặt lên ảnh gốc**: nền không bao giờ bị kéo cong (tường gỗ, lan can vẫn thẳng). Một viền mỏng vài điểm ảnh đi theo tóc, nên viền nắng ngược sáng và tóc con vẫn nằm ở mép mới.
3. **Vật nằm trước tóc giữ nguyên chỗ**, và độ nâng giảm dần quanh chúng:
   - Tay đặt trên đầu: AI tóc thường phủ lên tay, nên nhận ra tay bằng màu. Màu gần da mặt hơn màu tóc của chính người đó (mô hình màu Gauss trong log độ sáng, r/Y, b/Y) thì coi là tay.
   - Tay áo, mũ, trán: các phần của người mà không phải tóc, lấy theo bản đồ người.
   - Tóc của người khác.
4. **Nhân sợi**: vùng chân tóc bị giãn được cộng thêm chi tiết sợi thật lấy từ hai bên dọc theo chân tóc, ±3,5% bề ngang mặt. Nhờ vậy phần tóc mới có thêm sợi thay vì bị kéo nhòe.
5. **Tốc độ**:
   - Phần phân tích (vị trí tóc, vật phía trước) được nhớ cho 6 lần dựng gần nhất. Khi kéo thanh chỉ phải nắn lại ảnh.
   - Mặt to được phân tích trên lưới thô, khoảng 40 ô cho nửa mặt.
   - Chỉ xử lý khung quanh đầu, nên tốn ít bộ nhớ khi lưu ảnh lớn.

## Đo trong app (Chromium giả lập iPhone 13, ảnh người dùng)

| Ảnh | Lần đầu (xem trước) | Mỗi lần kéo sau đó | Bản đầy đủ |
|---|---|---|---|
| Chân dung mặt to 1206×1606 | 414 ms | 116–184 ms | 621 ms |
| Ảnh có tay trên đầu 1179×1769 | 241 ms | 18–37 ms | 199 ms |

Kết quả trên 5 ảnh của người dùng (1 tới 5 người):
- **Ảnh chân dung**: đỉnh tóc tròn đều, lan can không cong.
- **Ảnh ngược sáng**: viền nắng còn nguyên ở mép mới.
- **Ảnh 2 người**: mỗi người phồng riêng.
- **Ảnh ghép 5 khuôn mặt**: không lỗi.
- **Ảnh tay trên đầu**: tay đứng yên, tóc hai bên tay vẫn phồng.

## Giới hạn đã biết
- Khi AI tóc nhận nhầm một mảng quần áo sát đầu là tóc, mảng đó bị nâng theo tóc. Ví dụ: tay áo len đen sát đỉnh đầu. Hạ thanh xuống để giảm, hoặc chạy lại Nhận diện.
- Không có mặt thì không có toạ độ để nâng, nên thanh bị khoá.

## Kiểm thử
`test/hair-volume.test.cjs`, 9 bài:
- Mức 0 giữ ảnh y nguyên từng byte.
- Đỉnh tóc nâng tăng dần theo thanh, mặt và nền xa không đổi.
- Nền chỉ bị tóc phủ lên, không bị kéo.
- Tay trên tóc đứng yên.
- Chỉ nâng tóc của người được chọn.
- Xem trước và bản đầy đủ cho cùng kết quả.
- Bộ nhớ đệm không giữ lại mức cũ.
- Thanh trượt nằm đúng mục và chạy sau màu nhuộm, kể cả khi chỉ bật riêng nó.
- Thứ tự script và danh sách tải sẵn ngoại tuyến đúng.
