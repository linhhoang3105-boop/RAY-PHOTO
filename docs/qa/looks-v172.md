# v172 — Gộp màu AI thành 4 họ, thanh Sắc đèn, Nâng cao cho mọi kiểu, kéo mượt

Yêu cầu người dùng: "ấm hay trắng cho thanh sắc độ ng dùng chọn, lọc lại các màu AI tạo, những màu giống nhau thì gộp gọn, bảng điều khiển nâng cao thì hiện cho tất cả các filter đều dùng được, giữ các màu có bản sắc và hiệu quả, kéo mượt".

## 1. Đo các màu AI tạo (trước v172)
Dựng mọi kiểu × 4 phương án bằng động cơ RAY thật trên 6 ảnh: ảnh ngồi cỏ, núi, hoa, biển ngược sáng và 2 ảnh mẫu cũ. So màu OKLab trên lưới 32×24, đơn vị ΔE × 100; khoảng 2 là ngưỡng mắt vừa thấy.

| | Khoảng cách |
|---|---|
| 9 kiểu màu thường với nhau | 0,3 – 2 |
| 4 phương án trong một kiểu | 0,4 – 0,8 (gần như một ảnh) |
| Độc bản AI với các kiểu khác | 2,1 – 2,5 |

Nguyên nhân:
- Các kiểu chỉ khác nhau nhẹ ở nhiệt màu, tương phản và độ bão hòa của preset trộn, trong khi phần lớn thay đổi là cân sáng chung.
- Lớp cân bằng lại trung hòa một phần độ ấm hoặc lạnh của kiểu.
- Trong động cơ, `temp` 0,1 chỉ đổi ΔE khoảng 0,5 và `sat` 0,1 chỉ khoảng 0,2.

## 2. Bốn họ màu
Trên nút giờ còn 8 kiểu (trước là 13):
- Độc bản AI, Tách chủ thể AI, Cứu sáng & nét, Màu phim cứu sáng (giữ nguyên);
- 4 họ màu dưới đây.

Mỗi họ có 4 phương án là 4 **cách nhìn** khác hẳn nhau. Mỗi cách nhìn:
- dựng như một kiểu gốc cũ (`base`), nên công thức đã lưu vẫn mở và áp được;
- rồi cộng thông số đặc trưng lên lớp "Phối màu" toàn ảnh.

| Họ (mã) | Cách nhìn → kiểu gốc |
|---|---|
| **Tự nhiên** (`auto-beauty`) | Trong sáng → auto-beauty · Màu thật → natural · Mơ nhẹ → soft-dream · Tạp chí → editorial |
| **Nắng ấm** (`golden-hour`) | Nắng vàng → golden-hour · Phim cổ → vintage-film · Hổ phách → golden-hour · Nắng đào → soft-dream |
| **Điện ảnh** (`cinematic`) | Teal & cam → cinematic · Trầm lạnh → moody · Thép → editorial · Lục điện ảnh → moody |
| **Creative AI** (`creative`) | Rực rỡ · Tương phản màu · Pastel · Đậm sâu (cùng gốc creative) |

Các mã cũ bị ẩn khỏi nút:
- natural, soft-dream → Tự nhiên;
- vintage-film → Nắng ấm;
- moody, editorial → Điện ảnh.

Ghi trong `styleCuration` (cùng cách gộp "Cứu ngược sáng" trước đây). Các mã cũ vẫn gọi được, lưu, mở và áp công thức như cũ.

Tự giảm theo ảnh:
- Ảnh đã ám ấm nhận ít ấm thêm, ảnh đã lạnh nhận ít lạnh thêm (tối đa giảm một nửa).
- Ảnh đã rực nhận ít độ bão hòa thêm.

Không đổi:
- bộ dựng đầy đủ (`compact: false`);
- Độc bản AI, các kiểu cứu sáng;
- áp công thức sang ảnh khác (`adapt`).

Công thức đã lưu từ một cách nhìn giữ thông số đặc trưng trên lớp "Phối màu" khi áp sang ảnh khác.

### Sau v172 (cùng 6 ảnh, cùng cách đo)
| Họ | 4 phương án cách nhau (trung bình) | Trước |
|---|---|---|
| Tự nhiên | 5,3 (thấp nhất 2,9) | 0,4 – 0,8 |
| Nắng ấm | 4,2 | 0,4 – 0,8 |
| Điện ảnh | 3,7 | 0,4 – 0,8 |
| Creative AI | 4,5 (thấp nhất 2,8) | 0,4 – 0,8 |

Giữa các họ: Nắng ấm và Điện ảnh cách nhau 5,6, các cặp còn lại 2–3,3.

Vài cặp còn gần nhau trên ảnh ít màu (ảnh núi mù):
- Nắng vàng – Nắng đào (1,6–3,6);
- Teal & cam – Lục điện ảnh (1,7–3,5).

Nhìn bằng mắt các cặp này vẫn phân biệt rõ: vàng so với hồng đào, xanh ngọc so với lục.

## 3. Thanh "Sắc đèn · Trắng ↔ Ấm"
- Nằm dưới thanh "Đèn chiếu người & mặt", trên hàng riêng, có dải màu trắng → cam.
- **0 = Trắng**: đèn chỉ làm sáng thêm, giữ nguyên màu vật. Không ghi trường `keyWarmth`, nên ảnh dựng trùng từng điểm ảnh với đèn trước v171.
- **100 = Ấm**: ánh đèn mang màu nắng vàng (`keyWarmth` = 1).
- Vị trí ban đầu là ước lượng của AI theo ánh sáng chính của cảnh (v171).
- Ở các kiểu Cứu sáng, thanh này nằm trong Nâng cao.

## 4. Nâng cao cho mọi kiểu
- Bảng "Nâng cao" hiện ở mọi kiểu (trước chỉ ở Cứu sáng).
- Ở kiểu màu, bảng chỉnh lớp "Đèn chiếu người & mặt":
  - Mức flash, Độ mềm đèn, Ấm / lạnh đèn;
  - Cân sắc da (khi có), Giữ hậu cảnh;
  - bật/tắt từng người, chọn người;
  - Sửa vùng người trên ảnh, Xem vùng trên ảnh;
  - Khôi phục đề xuất AI.
- Ảnh không có người thì bảng ghi rõ là chưa nhận ra người để chiếu đèn, và vẫn có nút Khôi phục đề xuất AI.

## 5. Kéo mượt
- Mọi thanh trượt của Composer dùng chung một cách xử lý:
  - đèn, sắc đèn, các thanh trong Nâng cao, độ đậm phối màu, các thanh của từng lớp;
  - riêng Cường độ / Độ sáng đã gộp theo khung hình từ trước.
- Bước kéo đầu dựng ngay.
- Trong lúc kéo, mỗi khung hình dựng tối đa một lần với giá trị mới nhất, không dồn hàng đợi.
- Trong lúc kéo không dựng lại danh sách lớp và không ghi đè vị trí núm (trước đây núm có thể giật lùi một nhịp).
- Thả tay thì dựng giá trị cuối rồi cập nhật bảng.
- Thanh đèn giờ xem trực tiếp khi kéo (trước v172 chỉ dựng khi thả tay). Trong lúc kéo, khung xem dùng bản nháp sẵn có của app, thả tay thì dựng đầy đủ.

## Kiểm tra
- `test/ai-composer-families.test.cjs`, 7 test:
  1. 8 nút; tên và mã gộp; mã cũ vẫn dựng, lưu, mở được;
  2. mỗi họ đủ 4 cách nhìn, đúng kiểu gốc; thông số màu giữa các cách nhìn khác nhau rõ; lớp đèn vẫn đứng đầu; lưu/mở công thức giữ thông số;
  3. ảnh đã ấm nhận ít ấm thêm;
  4. bộ dựng đầy đủ, Độc bản, áp công thức không bị đổi; cùng seed cùng kết quả; Phối lại đổi phương án; công thức "Trầm lạnh" áp sang ảnh khác giữ màu lạnh;
  5. Sắc đèn 100 → `keyWarmth` 1, 35 → 0,35, 0 → bỏ trường;
  6. Nâng cao hiện ở kiểu màu và chỉnh được đèn; ảnh không người thì không có thanh đèn;
  7. bốn lần kéo trong một khung hình chỉ dựng một lần; thả tay dựng giá trị cuối.
- Các test cũ về số kiểu (13 → 8) và tên nút (Auto Beauty → Tự nhiên, Golden Hour → Nắng ấm, Cinematic → Điện ảnh) được cập nhật.
- Toàn bộ `npm test`: 1246 qua, 3 bỏ qua, 0 lỗi.
- `source:check`: động cơ phim giữ nguyên byte (`scriptSHA256 fa217238…`).
- Cache `ray-photo-20261208-v172-looks`.
