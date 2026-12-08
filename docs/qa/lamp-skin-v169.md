# v169 — Đèn chiếu người & mặt: da tay chân không lốm đốm

Phản hồi người dùng (sau v168): gửi ảnh gốc ngồi cỏ, tay giơ lên đầu, đèn 81 %. Sau khi chiếu đèn, cánh tay trong bóng râm bị lốm đốm chấm tối.

## Vì sao cánh tay bị lốm đốm
Đo trên ảnh gốc 1206×804 bằng đèn v168. Bản đồ mức nâng (EV) trên cánh tay có hai loại chấm tối:

1. **Lỗ thủng trên mặt nạ người.**
   - Mặt nạ AI có nhiều lỗ nhỏ ở chỗ da tối gần màu nền (tay trong bóng râm trước cỏ). Ở đó nó chỉ "nhận" người 0,2–0,6.
   - Đèn nâng theo tỉ lệ đó, nên mỗi lỗ thành một chấm không được chiếu.
   - Ví dụ: một điểm có ảnh gốc sáng ngang xung quanh (29/255 so với 30/255) được nâng 0,4 EV trong khi xung quanh được 1,9 EV.
2. **Đốm tối có sẵn trên da.** Một chấm 9/255 giữa vùng da 24/255:
   - bộ lọc giữ biên coi nó là chi tiết thật, nên không làm sạch;
   - phần "chân" (toe) của đèn coi nó là đen sâu, nên không nâng.
   - Kết quả: vùng da quanh nó sáng lên 2 EV, còn chấm thì đứng yên và hiện rõ.

Mặt nhòe trong ảnh này là do chính ảnh gốc: mặt nhỏ, mờ và vỡ ô JPEG. Tắt bước làm sạch thì mặt vẫn y như vậy, nên bản này không đụng tới mặt.

## Sửa — `light-recovery-core.js`: trường mới `retouch`
`retouch` có giá trị 0–1, chỉ dùng ở tầng `light`, và chịu mức của thanh đèn.

1. **Vá lỗ mặt nạ.**
   - Trên lưới làm sạch, mặt nạ người được "đóng" (closing): giãn rồi co lại, bán kính ≈ 15 % cỡ mặt.
   - Một lỗ được lấp theo mức mặt nạ vốn đã nhận ở đó: `smooth(.08, .35, owned)`. Lỗ nhận người một nửa thì được lấp đủ.
   - Khe nền thật (mặt nạ ≈ 0, ví dụ giữa tay và thân) vẫn không được chiếu.
   - Viền ngoài của người không đổi, vì phần lấp chỉ cộng thêm và bằng 0 ở viền thẳng.
   - Phép giãn/co dùng van Herk/Gil-Werman, nên thời gian O(n) bất kể bán kính.
2. **Lọc đốm trên da thân người** (kiểu "dust & scratches" của thợ hậu kỳ):
   - Lọc trung vị nhỏ (3×3 đến 7×7 theo cỡ mặt, tối thiểu nửa ô JPEG) rồi lọc dẫn hướng như bước làm sạch.
   - Trọng số theo mức nâng sắp có: đủ mức khi nâng ≥ 1,5 EV.
   - **Chỉ trên da**: màu (sắc độ 8 bit, đọc trên bản làm mềm) phải gần màu da đo được của người. Áo, quần giữ sợi vải, họa tiết và chữ in.
   - **Không trên mặt và tóc**: loại vùng trong 1,5 × khung mặt đo được, và loại vùng tóc.
   - Chỉ chạy khi mọi người được chiếu đều có khung mặt đo được. Như vậy một khuôn mặt không nhận ra không bao giờ bị coi là da thân.
   - Trên da thân, "chân" của đèn đọc độ sáng sạch xung quanh, nên một chấm tối nhỏ không còn bị giữ đen. Đen sâu thật (vùng tối lớn) vẫn giữ.

`retouch` vắng mặt hoặc bằng 0 thì đèn dựng trùng từng điểm ảnh với v168. Có test so với bản v168 đóng băng (`test/fixtures/legacy/light-recovery-core-v168.js`).

## Sửa — `ai-composer-core.js`
- Đèn `person-light` bật thêm `retouch: 1`.
- Lời giải thích của đèn nói rõ da tay chân không lốm đốm.
- Công thức đã lưu (v166–v168) mở lại y nguyên. Áp công thức sang ảnh khác thì đo lại người và có bản sửa mới.

## Đo
Ảnh của người dùng, đèn 81 %, cùng bộ mô tả Giờ vàng. Vùng đo là da thân được nâng (tay, bàn tay, đầu gối), 7 176 điểm ảnh.

| | v168 | v169 |
|---|---|---|
| Chấm tối (EV thấp hơn trung vị 9×9 quá 0,5) | 159 | 98 |
| Độ lăn tăn mịn (độ lệch thông cao, căn bậc ba độ sáng) | 0,0387 | 0,0336 |
| Mức nâng trung bình | 1,68 EV | 1,77 EV |

Bốn ảnh mẫu cũ (cỏ, hoa, biển, núi):
- chỉ dưới 0,3 % điểm ảnh đổi quá 6/255;
- chỗ đổi là các lỗ trên quần jean và vết trên chân được lấp hoặc làm sạch;
- nền không đổi.

Thời gian lớp đèn, 8,4 MP (Node): +0,3–0,5 s (3,6–3,9 s → 4,1–4,5 s khi có mặt).

## Kiểm tra
- `test/light-retouch.test.cjs`, 6 test:
  1. không có `retouch` thì trùng điểm ảnh với v168 (kể cả có `faceKey`/`hairLight`/`pop`/`face`); `retouch: 0` bằng vắng mặt;
  2. kiểm tra hợp lệ;
  3. lỗ mặt nạ trên tay được nâng như da quanh nó, khe nền thật không sáng;
  4. đốm tối trên tay giảm còn dưới 35 %; mắt giữ độ sâu, chữ in trên áo giữ, mặt không đổi;
  5. không có khung mặt thì không lọc da;
  6. đèn Composer bật `retouch`.
- Toàn bộ `npm test`: 1227 qua, 3 bỏ qua, 0 lỗi.
- `source:check`: động cơ phim giữ nguyên byte (`scriptSHA256 fa217238…`).
- Cache `ray-photo-20261208-v169-lamp-skin`.
