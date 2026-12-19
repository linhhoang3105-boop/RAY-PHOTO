# v203 — Son môi không lem, không nhận nhầm mặt

## Yêu cầu
- "kiểm tra toàn diện make up, phần đánh son (các loại son) để ko bị lem son, k bị nhận diện sai, thấy có lỗi sửa ngay"

## Cách kiểm tra
- Mở Makeup Lab thật trong Chromium, nhận diện mặt thật (MediaPipe đóng gói sẵn). Chạy trên 9 ảnh của người dùng: IMG_6853, 6908, 6933, 7202, ảnh 2 người, ảnh mặt nghiêng tóc cam ngược sáng, ảnh mặt nhỏ, ảnh ghép 4 khung và ảnh mờ cười hở răng.
- Chạy đủ 21 kiểu son trên mọi mặt:
  - Kiểu tô: phủ đầy, lì, bóng, son dưỡng trong, xí muội, chuyển màu, mềm, sắc nét, ombre, thấm màu (tint), nhung, gương, tán mờ.
  - Viền: ẩn viền, hiện viền, vẽ tràn viền, kẻ viền.
  - Khác: son hồng nhạt, chỉ sửa dáng, lót phủ màu da, cân 2 bên môi.
- Đo phần đổi màu trong lòng môi, trong khe miệng/răng và ở 3 vành da quanh môi: 0–3 %, 3–8 % và 8–20 % bề ngang miệng.

## Lỗi tìm thấy và cách sửa
1. **Viền son gãy khúc.** Mặt lớn thấy rõ 20 đoạn thẳng.
   - Sửa: viền môi giờ là đường cong mượt qua 20 điểm (`pathLip`). Hai khóe miệng vẫn nhọn.
   - Áp cho mặt nạ son, kẻ viền, vẽ tràn viền, lót môi, khối môi và làm sạch viền môi.
2. **Son tràn ra da** ở những chỗ AI đặt viền môi lên da: khóe miệng khi cười (nếp má), nhân trung, má phía xa của mặt nghiêng.
   - Sửa: trước khi tô, mỗi điểm viền môi được kéo về mép môi thật trong ảnh (`lipGateRef`).
   - Cách tìm mép: đi từ phía da vào trong, dừng ở chỗ da chuyển sang màu môi, và chỗ đó phải còn là môi thêm vài bước nữa. Nhờ vậy vệt bóng sáng hay bóng tối trong lòng môi không bị nhầm là mép.
   - Độ đỏ đo theo tỉ lệ với độ sáng, nên môi trong bóng tối vẫn được nhận là môi, còn răng và khe miệng tối không bị nhận là môi.
   - Giới hạn: kéo vào tối đa ¾ bề dày môi, đẩy ra tối đa ⅕. Chỉ kéo khi môi và da khác màu rõ.
   - Không kéo khi người dùng đã tự kéo điểm môi bằng tay, hoặc đang dùng Cân môi / Kéo viền trái phải.
3. **Ẩn viền, Tán mờ và các kiểu tán quệt son ra da quanh môi.**
   - Sửa: chặn màu ở mép theo màu da và màu môi đo ngay quanh miệng, cộng với viền đã kéo về mép thật.
   - Kết quả: vệt quệt ra da giảm rõ nhưng vẫn còn một dải mềm mỏng, vì đó là chất của kiểu tán.
   - Vẽ tràn viền vẫn được tô ra ngoài theo ý người dùng.
4. **Son đỏ đậm tô kiểu thấm màu (mặc định khi đổi màu) bị xỉn thành nâu hồng.** Ví dụ IMG_6933: môi 193,83,86 thành 152,66,72.
   - Nguyên nhân: độ tươi bị giới hạn theo độ sáng của môi.
   - Sửa: màu sâu và tươi (đỏ, mận) giữ độ tươi của chính màu đó. Kết quả mới: 194,56,66.
5. **Nhận nhầm mặt trên bàn tay** đặt trên bàn trong ảnh ghép 4 khung (quán cà phê): 5 "người", trong đó 1 là bàn tay.
   - Sửa: bỏ những "mặt" có cả hai dấu hiệu sau (`dropFalseFaces`):
     - "Mắt" sáng như "má": độ tối của mắt nhỏ hơn 0,15, trong khi mặt thật từ 0,28 trở lên.
     - "Miệng" nằm xa mắt bất thường: lớn hơn 0,92 lần khoảng cách hai mắt, trong khi mặt thật 0,6–0,88.
   - Chỉ bỏ khi trong ảnh vẫn còn mặt thật, nên ảnh chỉ có một mặt nghiêng nhắm mắt không bị mất mặt.
   - Kết quả: ảnh ghép còn 4 người đúng. 8 ảnh còn lại giữ nguyên số mặt.

## Kết quả đo (kiểu phủ đầy, son đỏ)
- **IMG_6853 (cười):** khóe miệng hết vệt son chéo lên nếp má.
- **Mặt nghiêng tóc cam:** hết mảng son mờ trên má phía xa và dưới mũi; viền son bám mép môi thật.
- **IMG_6933:** son đỏ tươi thay cho đỏ nâu xỉn.
- **Ảnh mờ cười hở răng:** trước tím xỉn, nay đỏ đúng màu.
- **Kiểm tra lỗi:** 21 kiểu son × 3 ảnh khó không có lỗi trang.

## Kiểm thử tự động
`test/makeup-lab-lips.test.cjs` có 6 test, chạy trên harness của Lab. Cả 6 test đều trượt khi chạy với code cũ.
1. Viền là đường cong qua đủ 20 điểm, hai khóe nhọn.
2. Điểm viền AI nằm trên da được kéo về mép môi thật (sai số dưới 2,5 px). Viền đã đúng mép thì giữ nguyên.
3. Dải da giữa viền AI và mép môi thật giữ nguyên màu da với 7 kiểu son.
   - Bản cũ: dải da này thành 220,124,123.
4. Son đỏ đậm trên môi đỏ vẫn đỏ tươi.
   - Bản cũ: 165,70,77.
5. "Mặt" giả không có mắt tối và có miệng xa bị bỏ khi còn mặt thật, nhưng được giữ khi chỉ có một mặt.
6. Chặn mép đi qua mọi lớp son, trừ phần vẽ tràn viền.
