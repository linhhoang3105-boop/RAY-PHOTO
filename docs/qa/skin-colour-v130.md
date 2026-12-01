# Mặt ảnh quá tối không còn bị ám vàng khi cứu sáng — v130

## Câu hỏi

"Ảnh mà quá khó cứu, mặt không thể đánh sáng mà cứ bị ám vàng hay sao?"

Ảnh quá tối vẫn đánh sáng mặt được. Mặt bị ám vàng không phải giới hạn của ảnh mà do cách AI Composer xử lý màu.

## Nguyên nhân (đo trên ảnh phim hoàng hôn của người dùng)

- **Vùng tối của ảnh, nhất là ảnh phim, giữ màu cam vàng rất đậm.** Mặt gốc có màu trung bình (32, 24, 13): sắc 32°, độ rực 0,60. Nâng EV nhân đều ba kênh trong không gian tuyến tính nên giữ nguyên tỉ lệ này. Sau khi nâng, mặt thành (122, 90, 58): sắc 30–37°, độ rực 0,52. Da tự nhiên nằm khoảng sắc 14–24°, độ rực khoảng 0,3–0,4.
- **Công thức cũ cho mặt tối sâu làm ám vàng nặng thêm.** Thấy ám xanh lá, công thức vừa thêm hồng (tint) vừa tự cộng ấm (temp, ảnh thử +0,23).
- **Đèn bù sáng (Fill) cố định đỏ +4,5%, xanh dương −8,5% ở phần được mở.** Mức này hợp bóng ngoài trời ngả tím, nhưng cộng thêm vàng cho má phía bóng của mặt phim.
- **Thanh nhiệt độ/tint không đủ để sửa.** Tint 0,4 chỉ đổi sắc 30° → 29°; giảm nhiệt độ còn đẩy sắc sang vàng xanh (36°).

## Sửa (`ai-composer-core.js`)

- **`skinBalance`:**
  - Dựng lại màu trung bình của mặt từ số đo có sẵn: độ sáng, ám nóng R−B, ám tím ½(R+B)−G.
  - Mô phỏng màu sau khi nâng EV.
  - Tính phơi sáng riêng từng kênh, dùng Ánh sáng màu sẵn có của RAY (Tone cục bộ, `toneLocalColor` + mức). Mục tiêu là đưa sắc về khoảng da tự nhiên 14–23° và độ rực ≤ 0,40, giữ độ sáng.
  - Chỉ bật khi mặt được nâng ≥ 0,8 EV và màu nằm ngoài khoảng đó. Da hồng hay vàng tự nhiên trong khoảng được giữ nguyên.
- **Lớp riêng "Cân màu da N" (`face-color-N`):**
  - Chỉ trong vùng mặt, đứng sau "Bóng trên mặt", nên sửa được cả ám vùng tối lẫn phần ấm do Đèn bù thêm vào.
  - Tắt được nếu muốn da ấm hơn.
  - Áp cho mọi kiểu phối, gồm Cứu sáng & nét.
- Bỏ phần "ám xanh thì cộng ấm" của công thức mặt tối sâu; vẫn giữ phần tăng tương phản và hạ điểm đen.
- Với cảnh người ngược sáng thành bóng: lớp nâng sáng thân (elip quanh mặt, vai) dùng cùng độ lệch màu đo ở da, ở mức 55%. Ám màu vùng tối của phim là chung cho mặt, tóc, áo, nên viền xanh rêu quanh má, cằm, chân tóc giảm hẳn.

## Kết quả (sắc / độ rực của mặt sau khi cứu, Độc bản AI)

| Ảnh | Trước | Sau |
|---|---|---|
| Hoàng hôn, nghiêng mặt | 32° / 0,52 | 25° / 0,46 |
| Hoàng hôn, nhìn thẳng | 37° / 0,46 | 23° / 0,44 |
| Núi sương, góc phải | 34° / 0,52 | 26° / 0,48 |
| Hoàng hôn, kiểu Cứu sáng & nét | 39° / 0,35 | 19° / 0,34 |

Da hết ánh vàng ô liu, chuyển hồng hào tự nhiên hơn. Ảnh mẫu v124 (mặt hơi hồng, nâng nhẹ) không bị đổi, và mã băm điểm ảnh đóng băng vẫn khớp.

Giới hạn: ảnh quá tối mất nhiều chi tiết, nên mặt sau khi cứu vẫn mềm và hạt. Độ rực còn nhỉnh hơn mục tiêu một chút do các lớp phối màu ấm phía trước, ví dụ Nắng tạc khối.

## Kiểm chứng

- `test/ai-composer-signature.test.cjs` thêm bài "mặt tối sâu ám cam":
  - Với Độc bản, Cứu sáng và Natural đều có lớp Cân màu da sau lớp mặt và Bóng trên mặt.
  - Kênh xanh dương tăng hơn xanh lá, chỉ trong vùng mặt, không cộng ấm.
  - Mặt hồng tự nhiên nâng nhẹ thì không thêm lớp.
- Hồi quy toàn bộ `npm test`: **941 bài, 939 đạt, 0 lỗi, 2 bỏ qua** (suy luận LaMa tùy chọn).
- Chưa thử trên iPhone/Android thật.
