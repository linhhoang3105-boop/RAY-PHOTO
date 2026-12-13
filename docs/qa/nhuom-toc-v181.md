# v181 — Kiểm tra toàn diện Nhuộm tóc

## Phạm vi đã đọc

| Phần | File |
|---|---|
| Lõi nhuộm (đường cong sáng theo từng người, giữ vân tóc, chống tràn màu) | `dist/darkroom/hair-core.js` |
| Gắn vào bảng Makeup, thay phần tóc cũ | `dist/darkroom/hair-editor.js` |
| Nhận diện tóc (mô hình đa lớp, mô hình tóc riêng, quét kỹ quanh đầu) | `dist/darkroom/beauty-runtime.js` |
| Chia tóc cho từng người, giữ tóc khi quét lại | `source/editor/makeup/18-face-person-regions.js` (ghép vào `dist/darkroom/index.html`) |
| Thanh Độ phủ, bảng màu, chọn người | `source/editor/makeup/23-controls-recognition.js` |
| Nút Nhuộm tóc trong Makeup Lab | `dist/darkroom/makeup-lab-editor.js` |
| Trang Makeup riêng (`beauty.html`) | `dist/makeup-core.js` |
| Cắt/xoay giữ bản đồ tóc | `dist/darkroom/photo-edit-core.js` |

## Đo trên ảnh thật (trong app, iPhone 13 giả lập)

- Màu ra đúng màu chọn: trung bình lệch 1–4 mức/255 trên tóc đen, nâu và vàng với cả 6 màu sẵn.
- Ảnh 12MP: 1,4 s (1 người), 1,6 s (2 người). Xem trước 1280 px: 0,17 s.
- Năm ảnh người dùng: một người tóc xoăn ngược sáng, ảnh ghép 2 ô, ảnh ghép 4 ô (5 mặt), một người tóc đen, ảnh cưới xa.

## Lỗi tìm thấy và đã sửa

1. **Vệt tóc không nhuộm giữa hai người** (`hair-core.js`).
   - Nguyên nhân: chỗ tóc hai người chạm nhau, phần chia người để trống (chủ 0). Lõi bỏ qua hẳn ô đó.
   - Hậu quả: bấm "Áp dụng cho mọi người" cùng một màu vẫn còn một sọc tóc gốc ở giữa. Đo được kênh đỏ 189 → 30 → 189.
   - Cạnh A|B trực tiếp cũng tụt về 50% màu gốc.
2. **Mép màu răng cưa dọc má/cằm trong ảnh nhiều người** (`hair-core.js`).
   - Nguyên nhân: tóc nằm trên da chắc chắn bị để chủ 0. Mỗi ô bản đồ như vậy thành một ô vuông không nhuộm, tạo đường chấm đen dọc má.
   - Đo trên mép: bước nhảy 122 mức trong 1 điểm ảnh.
   - **Sửa (cho lỗi 1 và 2):** ô tóc chủ 0 được "lấp" bằng hai người gần nhất, trộn theo khoảng cách. Việc lấp chỉ xảy ra khi mọi người trong bán kính 4 ô đều đang được nhuộm.
     - Người không nhuộm ở gần thì chặn việc lấp: tóc của họ không bao giờ bị ám màu người bên cạnh (giữ nguyên hợp đồng cũ).
     - Điểm ảnh giữa hai người cùng nhuộm nhận màu của cả hai theo tỉ lệ, không còn tụt về màu gốc.
     - Sau sửa: cùng màu thì liền một màu (189 suốt dải); hai màu thì chuyển dần; mép má tối đa 10 mức mỗi điểm ảnh.
     - Ảnh một người không có bản đồ chủ: kết quả giống từng byte bản cũ.
     - Viết lại vòng lặp cho nhanh hơn: 12MP 1 người 1,2 s, 2 người 1,3 s.
3. **Khối vuông cạnh thẳng ám màu cạnh đầu** (`beauty-runtime.js`, `hairMatte`).
   - Nguyên nhân: phần tóc mới chỉ được giữ trong một khoảng cách quanh lõi tóc. Khoảng cách đếm 8 hướng như nhau (hình vuông) rồi cắt cứng.
   - Hậu quả: phần nhận nhầm (áo len lông cạnh tóc) bị cắt thành khối vuông cạnh thẳng.
   - Sửa:
     - Đo khoảng cách bằng bước chamfer 5/7 (gần tròn).
     - 40% ngoài cùng mờ dần thay vì cắt cứng.
     - Tầm giữ thẳng hàng giữ nguyên như cũ.
   - Kết quả: khối vuông trên vai áo len (ảnh tóc đen) biến mất.
     - Viền ngược sáng ngoài cùng (ảnh tóc xoăn) giữ màu ánh sáng.
     - Tóc trong mái vẫn đủ màu.

## Đã thử nhưng bỏ

- **Lọc phần "quét kỹ quanh đầu" bằng xác suất tóc của mô hình cả ảnh.**
  - Ý định: loại áo len lông bị nhận nhầm là tóc (xác suất tóc toàn ảnh chỉ 2–3%).
  - Lý do bỏ: tóc thật nằm trong bóng tối dưới cằm cũng chỉ ~3%, và lọc như vậy làm thủng một mảng không nhuộm giữa mái tóc. Hai trường hợp không tách được bằng con số này.

## Giới hạn còn lại (không phải lỗi code)

- Áo len/lông đen sát tóc đôi khi bị mô hình nhận là tóc, nên bị ám màu một phần.
- Da cổ có nhiều sợi tóc mảnh vắt ngang bị tính là tóc ngay từ mô hình đa lớp, nên da cổ hơi ám màu khi nhuộm sáng.
- Một viền mảnh màu tóc gốc còn ở mép tóc–da (điểm ảnh lẫn), mờ hơn nhiều so với trước.
- Tóc rất đen nhuộm sang vàng: phần tóc trong bóng sáng lên nhiều, hạt nhiễu JPEG to theo tỉ lệ (~×3), đúng như độ tương phản được giữ.
- Ảnh có khuôn mặt nhỏ trên màn hình điện thoại/tranh có thể thành "người" thêm. Bấm "Áp dụng cho mọi người" sẽ nhuộm vật gần mặt đó (ví dụ chun buộc tóc trên cổ tay). Chọn đúng người để tránh.
- Đề xuất cho bản sau: cọ xóa/thêm vùng tóc bằng tay trong mục Nhuộm tóc.

## Test

- `test/hair.test.cjs`: 3 test mới.
  - Hai người cùng nhuộm không còn sọc.
  - Người không nhuộm giữ nguyên tóc.
  - Mép da không cắt cứng.
  - Hai test đầu tiên trong số trên (sọc, mép da) thất bại trên lõi cũ.
- `test/beauty-runtime.test.cjs`: 1 test mới. Tóc mới mở rộng tròn, mờ dần, đối xứng; thất bại trên bản cũ.
