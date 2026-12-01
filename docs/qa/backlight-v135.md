# Độc bản AI với ảnh ngược sáng, người đứng xa — v135

## Phản hồi

"Kết quả Độc bản AI chưa có tác dụng với trường hợp này. Là một chuyên gia hậu kỳ, kiểm tra lại."

Ảnh: một người đứng trước cối xay gió giữa trưa, mặt trời nằm ngay sau đỉnh cối xay. Người chiếm khoảng 4% bề ngang khung, mặt rộng khoảng 55 điểm ảnh trên ảnh 1932×2576. Mọi mặt hướng về máy (người, cối xay, hoa, cỏ phía trước) đều nằm trong bóng.

## Chẩn đoán

1. **AI không thấy người.** RayVision thu ảnh về 960×1280. Mô hình tách người kiểu selfie và mô hình mặt còn thu nhỏ thêm (256 và 128 px), nên người chỉ còn vài điểm ảnh. Kết quả: vùng người 0,01%, không da, không tóc, không mặt, không tư thế. Composer coi như ảnh không có người, nên không có lớp nâng chủ thể hay đèn mặt.
2. **Trời lam rực bị tô sang màu khác.** Phương án "Nắng đào" phủ màu đào lên trời đã lam đậm, thành trời tím lavender. Phần ấm phủ lên rìa quầng mặt trời thành một vòng cam/hồng quanh mặt trời. "Mận xám" thì thành trời tím than.
3. **Ảnh ngược sáng nhưng không được mở bóng.** Lớp đánh tối viền (−0,28 EV) còn làm tiền cảnh tối thêm.

## Sửa

- **Nhìn gần người đứng xa** (`beauty-runtime.js`, chỉ bật qua RayVision).
  - Khi cả ảnh không thấy mặt nào, engine dò tư thế trên 4 ô phóng to (mỗi ô 60% khung) để tìm người.
  - Với mỗi người tìm được (tối đa 3), cắt vùng quanh người rồi tách người, da, tóc và dò mặt trên vùng cắt. Kết quả được ghép về đúng chỗ trong ảnh.
  - Nếu bản đồ người đã có (người không quá nhỏ) thì dùng luôn khung đó, không dò tư thế.
  - Mỗi mô hình vẫn mở/đóng lần lượt. Lỗi ở lượt này giữ nguyên kết quả cả ảnh.
- **Trời trong xanh rực giữ sắc lam** (`clearSky`, trong `applyPalette`).
  - Áp khi trời có sắc 185–250°, độ rực > 0,18 và màu phối lệch hơn 25°.
  - Khi đó màu phối được kéo gần về sắc trời thật, và ám nóng/tím của lớp trời giảm cùng mức.
  - Trời u ám, ít màu giữ cách phối cũ.
- **Mở bóng ngược sáng** (Độc bản, lớp `backlight-fill`).
  - Mức ngược sáng tính từ chênh sáng giữa vùng trời và vùng cảnh, có mặt trời hoặc vùng cháy sáng.
  - Lớp dùng **Đèn bù (Fill)** của RAY: mở bóng theo nền sáng cục bộ, bảo vệ vải đen, ấm nhẹ và giảm rực phần được mở. Không nâng điểm đen, không tăng bão hòa.
  - Vùng áp là ngoài trời, chừa quầng mặt trời và chừa người.
  - Lý do chừa người: ở ảnh này đồ tối trong bóng ám lam rất đậm (vest 0,7,22; sơ mi đỏ rượu 14,2,20 có lam cao hơn đỏ). Mở thêm thì vest thành lam chói (20,52,119) và sơ mi thành tím. Người đã có lớp chủ thể và đèn mặt riêng.
  - Lớp đánh tối viền giảm theo mức ngược sáng. Lớp chủ thể không làm lạnh thêm người đứng trong bóng.

## Kết quả (ảnh cối xay, phương án "Màu riêng"; trung bình RGB cùng vùng đo)

| Vùng | Gốc | Độc bản cũ (ảnh bạn gửi) | Độc bản v135 |
|---|---|---|---|
| Mặt | 62, 50, 52 | 72, 54, 59 | **117, 89, 83** |
| Vest | 1, 7, 21 | 1, 12, 39 | **5, 24, 58** (xanh than; nếu không chừa người: 20, 52, 119 lam chói) |
| Sơ mi | 12, 3, 19 | 25, 4, 37 | 42, 12, 57 |
| Tường cối xay (bóng) | 30, 34, 40 | 33, 40, 52 | **53, 63, 74** |
| Cửa gỗ | 25, 23, 27 | 32, 28, 36 | **49, 44, 55** |
| Cỏ trong bóng | 16, 37, 25 | 7, 44, 26 | **20, 73, 42** |
| Cỏ có nắng | 153, 151, 87 | 144, 154, 64 | 144, 140, 53 |
| Trời | 134, 163, 209 | 98, 166, 226 | 95, 135, 212 |

Phương án "Nắng đào" không còn trời tím, mặt trời không còn vòng màu.
Cả 4 phương án đều giữ trời lam và nâng người.

Kiểm tra lại trên 7 ảnh cũ của bạn (mã băm điểm ảnh của cả 4 phương án):

- 5 ảnh không đổi.
- 2 ảnh có trời xanh (ảnh phố) đổi ở phương án 1–3: trời không còn ngả hồng/tím.
- Lớp mở bóng không bật ở ảnh nào trong 7 ảnh.
- Lượt nhìn gần không chạy, vì các ảnh đều đã thấy mặt.

Thời gian nhận diện (một lần mỗi ảnh):

- Ảnh cối xay: 1,4 s → 2,7 s, tìm ra người và mặt.
- Ảnh phong cảnh không người: 1,17 s → 1,6 s.

## Kiểm chứng

- `test/ai-composer-backlight.test.cjs` (3 bài):
  - Cảnh ngược sáng tổng hợp có lớp Fill ngoài trời, chừa quầng sáng và người; không nâng đen, không tăng bão hòa. Lớp đánh tối nhẹ hơn cảnh thuận sáng; chủ thể không bị làm lạnh. Cảnh thuận sáng không có lớp này.
  - Trời lam rực giữ sắc 165–262° ở mọi phương án (cả kiểu Hoàng hôn và Sáng tạo).
  - Engine thật với mô hình giả: tìm người trên 4 ô; hai ô cùng thấy một người thì chỉ cắt một lần; mặt và bản đồ người được ghép về đúng chỗ; mô hình mở lần lượt. Không chạy khi tắt tùy chọn hoặc khi cả ảnh đã thấy mặt.
- Mã băm điểm ảnh đóng băng (`ai-composer-severe`) và các bài AI Composer, RayVision, beauty-runtime cũ đều đạt.
- Chưa thử trên iPhone/Android thật.
