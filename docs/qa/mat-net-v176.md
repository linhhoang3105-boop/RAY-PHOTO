# v176 — Mặt nét hơn, một chạm (ảnh ngược sáng có lóa)

Yêu cầu người dùng (kèm ảnh kiểu "Flash máy ảnh" và ảnh gốc: cô gái cầm nấm, ngược nắng, có vệt lóa): "thật sự, tại sao mặt k nét? vì sao các app khác 1 chạm là được? thuật toán đang sai ở đâu?"

## 1. Chẩn đoán
Đo trên ảnh của người dùng (1206×1810, mặt rộng khoảng 370 px):

1. **Mặt trong ảnh gốc mờ thật.**
   - Chỉ số chi tiết mặt là 0,52. Ảnh chân dung nét đo được khoảng 4,5.
   - Bộ cứu sáng đo độ mờ thật (`trueBlur`) là 0,57.
   - Đèn và màu chỉ làm sáng hoặc tối, không tạo ra được chi tiết đã mất.
2. **Không có bước khử mờ.**
   - Lóa nắng phủ cả khung: điểm đen 0,275 (ảnh có 1 % điểm ảnh tối nhất ở mức 52/255), tương phản cục bộ chỉ 0,082.
   - Luật cũ chỉ coi là "màn mù" khi nguồn sáng chạm 1 % sáng nhất (p99 > 0,86). Ảnh này p99 = 0,859, nên điểm màn mù chỉ được 0,25, dưới ngưỡng 0,28. Kết quả: không có lớp khử mờ nào.
3. **Flash nâng sáng cả lớp mù.** Mặt được nâng khoảng 1,35 EV, nhưng lớp mù cũng sáng theo, nên tương phản mặt giảm từ 0,42 xuống 0,36.
4. **Vệt xám ở tóc (có từ v174).**
   - Khi mặt đã đủ sáng, bước làm sạch không có việc gì để làm. Đèn tóc khi đó rơi về nhánh dự phòng và nâng đều khoảng 0,9 EV trên cả vùng tóc, thành một mảng xám phẳng.
   - Flash phim cũng nâng phần tóc tối cạnh mặt (ngoài mặt nạ tóc) khoảng 0,9 EV, vì nó dùng cùng mức tăng với mặt.
5. **Vì sao app khác "một chạm" được.** Các app đó chạy luôn AI phục hồi mặt (kiểu GFPGAN) trong cùng một chạm. RAY đã có AI này ("Làm nét mặt AI"), nhưng là một nút riêng phải bấm thêm. Trên ảnh này, chỉ riêng AI đã đưa chi tiết từ 0,52 lên khoảng 1,05.

## 2. Các sửa đổi
Mọi trường mới đều không bắt buộc. Thiếu trường thì ảnh ra giống hệt v175 từng điểm ảnh. Có test so với hai bản đóng băng:
- `test/fixtures/legacy/light-recovery-core-v175.js`
- `test/fixtures/legacy/light-recovery-restoration-v175.js`

### 2.1 Trường `hairTone` (0…1, chỉ ở tầng light)
1. **Đèn tóc đọc từng sợi so với độ sáng sạch ở chỗ đó.**
   - Bước làm sạch không có việc thì vẫn dựng nền sạch cho vùng tóc.
   - Sợi sáng hơn nền xung quanh mới được nâng (từ +0,04 đến +0,6 stop so với nền). Khe tối giữa các sợi chỉ được một phần nhỏ.
   - Mảng tóc phẳng trong bóng không còn bị nâng thành mảng xám: ảnh mẫu v175 nâng hơn 0,3 stop, nay dưới 0,05 stop.
2. **Flash phim giảm phần tăng sáng trên tóc tối cạnh mặt.** Ô nào không phải da và tối hơn mặt từ 0,3 stop trở lên thì nhận ít hơn, tối đa bớt 80 %. Mặt vẫn được chiếu như cũ.

Cả 4 kiểu cứu sáng và đèn người của AI Composer đều bật `hairTone: 1`. Các lớp phục hồi không mang trường này.

### 2.2 Trường `floor` (0…1, chỉ ở tầng veil): khử "sàn" mù
1. Bộ máy tự đo mức sàn: lấy 1 % điểm ảnh tối nhất của kênh màu nhỏ nhất, trong không gian tuyến tính, trên ảnh tham chiếu (tối đa 0,25).
2. Sau đó trừ phần sàn này trên cả khung bằng một đường cong mềm: `c' = (c − V·(1 − e^(−c/V))) / (1 − V)`, với `V = floor × mức sàn × cường độ`.
   - Màu đen trở lại, nhưng không có vùng nào bị bẹp đen.
   - Thứ tự sáng tối được giữ, màu trắng vẫn trắng.
3. Bước đo lại mặt trước khi chiếu đèn (`retarget`, ±0,25 EV) bù phần mặt tối đi do khử sàn.

### 2.3 Luật màn mù mới
1. Không cần nguồn sáng chói: điểm đen từ 0,2 đến 0,3 cùng tương phản cục bộ thấp đã là bằng chứng màn mù. Điểm màn mù tăng từ 0,25 lên tối đa 0,8.
2. **Chỉ tính khi sàn nằm thấp hơn hẳn chủ thể.**
   - Tỉ lệ = (điểm đen, tuyến tính) / (mặt tối nhất đo được, hoặc trung vị cảnh nếu không có mặt).
   - Từ 0,5 tới 0,75 thì luật nhạt dần, trên 0,75 thì tắt hẳn.
   - Lý do: ảnh nhóm phai, thiếu sáng mà mặt chỉ sáng hơn vùng tối một chút là ảnh thiếu sáng, không phải ảnh bị mù. Khử sàn ở đó chỉ làm mặt tối đi, nhiều hơn mức bước đo lại có thể bù.
   - Ảnh người dùng có tỉ lệ 0,43, nên vẫn được khử mù đầy đủ.
3. Có sàn thì lớp khử mờ phủ cả cảnh (`scope: 'scene'`), `floor = 0,85 × hệ số`. Ảnh người dùng: điểm màn mù 0,71, `floor` 0,71.

### 2.4 Một chạm tự làm nét mặt AI
1. Chọn một kiểu Cứu sáng xong thì RAY kiểm tra: nếu bộ cứu sáng đo được mặt và độ mờ thật ≥ 0,4, nó tự chạy "Làm nét mặt AI". Mỗi ảnh chỉ chạy một lần.
2. Lần đầu vẫn hỏi trước khi tải mô hình (86 MB).
   - Từ chối thì phiên đó không hỏi lại. Dòng trạng thái báo: "Bỏ qua làm nét mặt AI. Bấm nút bên dưới khi cần."
3. Lớp "Nét mặt AI" lấy chi tiết từ ảnh gốc. Vì vậy đổi sang kiểu Cứu sáng khác sau đó vẫn giữ lớp, không phải chạy lại.
4. Có ô tắt "Tự làm nét mặt mờ khi chọn kiểu Cứu sáng", lưu trên máy với khoá `ray-face-ai-auto-v1`.

### 2.5 Composer nhận lớp ngoài ngay
- Trước đây, sau khi lớp Nét mặt AI được thêm, lần bấm kiểu tiếp theo chỉ dùng để "phát hiện chỉnh sửa bên ngoài", nên không có gì xảy ra.
- Nay `controller.sync(note)` nhả quyền ngay khi lớp được chèn, kèm ghi chú: "Đã áp dụng và làm nét mặt AI. Chọn kiểu khác để phối lại, lớp Nét mặt AI vẫn giữ."
- Lần bấm kiểu tiếp theo phối ngay một lần, trên nền đã có lớp mặt.
- `sync()` không có ghi chú vẫn chạy như cũ.

## 3. Kết quả trên ảnh người dùng
Đo trên vùng mặt thu về rộng 256 px:
- chi tiết = độ lệch chuẩn của (L − L làm mờ 1,5 px) chia cho L trung bình, nhân 100;
- tương phản = (p98 − p2) / p50;
- điểm đen = 1 % điểm ảnh tối nhất của cả khung.

| Bản | Chi tiết mặt | Tương phản mặt | Điểm đen ảnh |
|---|---|---|---|
| Ảnh gốc | 0,52 | 0,42 | 52 |
| v175 Flash máy ảnh | 0,42 | 0,36 | 53 |
| v175 Tự cứu sáng | 0,54 | 0,43 | 52 |
| v175 Flash phim tối ấm | 0,42 | 0,38 | 41 |
| v176 Flash máy ảnh (1 chạm) | 1,02 | 0,53 | 33 |
| v176 Tự cứu sáng | 1,48 | 0,67 | 31 |
| v176 Flash phim tối ấm | 1,15 | 0,50 | 23 |

- Chạy thử một chạm theo thứ tự Flash → Tự cứu sáng → Flash phim: AI làm nét mặt chạy đúng một lần ở lần chọn đầu. Lớp mặt được giữ qua các kiểu sau, và mỗi kiểu chỉ cần bấm một lần.
- Vệt xám ở tóc biến mất.
- Bước kiểm tra tự động không báo cờ nào.

## 4. Ảnh khác (so với v175)
Đã chạy lại 5 ảnh (núi, biển, cà phê, cỏ, hoa) × 4 kiểu:
- **Ảnh gốc giữ nguyên.** Cả 5 ảnh đều có điểm đen ≤ 0,13, nên luật màn mù và `floor` không bật trên ảnh nào.
- **Núi, biển, cà phê, cỏ** (đã xem từng ảnh: chỗ lệch nằm ở phần tóc quanh mặt, v175 nâng xám, v176 giữ tóc tối có sợi):
  - trung bình lệch dưới 0,5 mức;
  - dưới 1,7 % điểm ảnh lệch quá 8 mức, tất cả ở vùng tóc.
  - Mức đèn mặt (`faceEV` trong nhật ký kiểm tra) lệch tối đa 0,02 EV.
- **Hoa:** 4–6 % điểm ảnh tối đi, tất cả nằm trong tóc. Khe tóc không còn bị nâng phẳng, nên mái tóc có chiều sâu hơn. Mặt giữ nguyên.
- **Quầng sáng (`halo`)** sát người giảm nhẹ trên ảnh biển và cà phê.
- **Không có cờ kiểm tra mới.**

## 5. Kiểm thử
- `test/light-hair-tone-veil.test.cjs` (mới):
  - thiếu `hairTone` (hoặc bằng 0) thì giống hệt v175; giới hạn giá trị;
  - tóc bóng phẳng không còn bị nâng (dưới 0,05 stop), sợi sáng vẫn được nâng;
  - flash phim nâng tóc tối cạnh mặt ít hơn một nửa so với v175, mặt giữ nguyên;
  - thiếu `floor` thì lớp phục hồi giống hệt v175; `floor` chỉ hợp lệ ở tầng veil;
  - khử sàn đơn điệu: đen trở lại, trắng giữ ≥ 250, tông giữa giữ trên 70 %;
  - ảnh điểm đen cao nằm thấp hơn hẳn mặt thì có lớp khử mờ phủ cả cảnh với `floor` > 0,5, còn đèn có `hairTone: 1`; ảnh có đen thật thì không có `floor`;
  - ảnh nhóm phai thiếu sáng (mặt sát sàn), có mặt hay không có mặt, đều không bị coi là màn mù.
- `test/ai-composer-recovery-runtime.test.cjs`: lớp ngoài (Nét mặt AI) được nhả kèm ghi chú, lần bấm kiểu tiếp theo phối ngay và giữ lớp.
- `test/face-ai.test.cjs`: điều kiện một chạm (kiểu Cứu sáng, mặt đo được, độ mờ ≥ 0,4, mỗi ảnh một lần), vẫn hỏi trước khi tải, có ô tắt.
- `test/light-recovery-plans.test.cjs` (nhóm phai thiếu sáng) vẫn đạt nhờ điều kiện "sàn thấp hơn hẳn chủ thể".
