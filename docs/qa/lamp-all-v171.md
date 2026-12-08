# v171 — Đèn mặt bật sẵn cho mọi kiểu AI Composer, da tiệp màu cảnh

Yêu cầu người dùng (sau v170): "đèn chiếu mặt cho tất cả các filter đi, màu da tiệp hơn chút nữa".

## 1. Đèn bật sẵn ở mọi kiểu
- Mọi kiểu màu của AI Composer giờ có đèn **"Đèn chiếu người & mặt"** bật sẵn ở 80 %:
  - Độc bản AI, Tách chủ thể AI, Auto Beauty;
  - Natural, Cinematic, Golden Hour, Vintage Film, Editorial, Soft Dream, Moody, Creative AI.
- Trước đây (v166–v170) đèn tắt cho tới khi người dùng kéo thanh đèn.
- Thanh đèn vẫn chỉnh hoặc tắt được như cũ.
- Ảnh không có người thì không có đèn.
- Công thức đã lưu giữ đúng trạng thái đèn của nó:
  - đèn đang tắt thì vẫn tắt;
  - công thức cũ không có lớp đèn thì không tự có thêm.

## 2. Da tiệp màu cảnh — `light-recovery-core.js`: trường mới `keyWarmth`
Đo trên ảnh ngồi cỏ của người dùng, kiểu Tách chủ thể · Nền ấm, bản v170:
- Mặt được đèn nâng có sắc OKLab ≈ 35° (hồng nhạt), C/L ≈ 0,094, trong khi cảnh là nắng chiều vàng.
- Áo trắng trong bóng râm vốn ám xanh (sắc −92°). Đèn nâng giữ nguyên tỉ lệ màu đó nên áo hóa trắng xanh (C 0,088).
- Lý do: đèn thêm ánh sáng cùng màu với chỗ bóng râm, tức ánh trời xanh. Ánh sáng chính thật của cảnh (nắng) thì ấm hơn.

Sửa:
- `keyWarmth` (−1 mát … 1 ấm), chỉ ở tầng `light`.
- **Phần ánh sáng đèn thêm vào** mang màu ánh sáng chính của cảnh: đỏ ×(1 + 0,45k), lục ×(1 + 0,08k), lam ×(1 − 0,45k).
  - Độ sáng (luminance) giữ nguyên.
  - Phần ảnh gốc không đổi.
- **Da được chiếu** hiện màu da dưới ánh sáng đó: tham số ấm của màu da (v163) cộng 1,5 × max(0, k).
  - Sắc da đi về phía vàng đào, đậm hơn chút.
  - Đèn mát không đẩy da về xanh.
- Có chặn kênh màu cháy, giống `warmth`.
- `keyWarmth` vắng mặt hoặc bằng 0 thì ảnh dựng trùng từng điểm ảnh với v170. Test so với bản đóng băng `test/fixtures/legacy/light-recovery-core-v170.js`.

Composer ước lượng màu ánh sáng chính của cảnh: `keyWarmth = 0,25 + 6 × warmCast`, giới hạn −0,5 … 0,9.
- Nắng, kể cả nắng trưa, luôn ấm hơn bóng râm, nên có một chút ấm cơ bản.
- Ảnh ám ấm (nắng chiều) cho đèn ấm hơn.
- Ảnh xanh lạnh (giờ xanh, đêm) cho đèn mát.

Ngoài ra, ở **Tách chủ thể AI**, lớp "Bước 3 · Mặt & da" nhận 80 % màu hòa của Bước 4 (trước là 40 %), nên mặt cùng tông với thân người và cảnh.

## Đo (ảnh ngồi cỏ của người dùng)
| | Mặt: sắc | Mặt: C/L | Áo trong bóng: C |
|---|---|---|---|
| Ảnh gốc | 11° | 0,060 | 0,060 |
| Tách chủ thể · Nền ấm, v170 | 35° | 0,094 | 0,088 |
| Tách chủ thể · Nền ấm, v171 | 42° | 0,107 | 0,063 |
| Natural, v170 (đèn tắt) | 25° | 0,070 | — |
| Natural, v171 (đèn 80 %) | 41° | 0,104 | — |

- Độ sáng mặt giữ như v170 (L ≈ 0,41).
- Ảnh hoa và ảnh biển ngược sáng với Natural có đèn: da tự nhiên, không viền, không loang.

## Kiểm tra
- `test/light-key-colour.test.cjs`, 7 test:
  1. không có `keyWarmth` thì trùng điểm ảnh với v170; `keyWarmth: 0` bằng vắng mặt;
  2. kiểm tra hợp lệ;
  3. đèn ấm: áo bớt xanh mà độ sáng giữ trong 4 %; mặt từ hồng tím sang màu da ấm, độ sáng giữ trong 5 %; cỏ xa người không đổi;
  4. đèn mát: áo mát hơn, da vẫn là màu da;
  5. đèn Composer bật 80 % ở mọi kiểu màu; ảnh ấm có `keyWarmth` lớn hơn ảnh lạnh;
  6. Tách chủ thể: mặt nhận 80 % màu hòa;
  7. công thức đã lưu giữ đèn tắt; công thức cũ không có lớp đèn thì không tự thêm.
- Các test cũ về "đèn tắt sẵn" (v166) được cập nhật theo yêu cầu mới.
- Toàn bộ `npm test`: 1239 qua, 3 bỏ qua, 0 lỗi.
- `source:check`: động cơ phim giữ nguyên byte (`scriptSHA256 fa217238…`).
- Cache `ray-photo-20261208-v171-lamp-all`.
