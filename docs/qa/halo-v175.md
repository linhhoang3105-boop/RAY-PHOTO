# v175 — Hết viền sáng quanh tóc (ảnh núi)

Yêu cầu người dùng: "sửa viền sáng quanh tóc ảnh núi".

## 1. Nguyên nhân
Đo theo hàng ngang qua mép tóc ảnh núi (thang sRGB 0–255, kiểu Flash phim tối ấm):

| Vị trí | Nền xa (130 px ra ngoài) | Sát mép tóc |
|---|---|---|
| Ảnh gốc | 46–48 | 78–84 |
| v174 | 33–35 | 62–67 |

Có 3 nguyên nhân chồng lên nhau:
1. **Ảnh gốc có sẵn quầng sáng.** HDR của điện thoại làm thung lũng sát tóc sáng hơn nền xa khoảng 1,5 stop. Quầng nhạt dần trong khoảng 100 px.
2. **Tách nền làm tối theo khung chữ nhật quanh người.** Bản v168 không đụng tới nền nằm trong khung, nên nền xa tối đi còn quầng sát tóc giữ nguyên. Quầng vì thế càng lộ.
3. **Lỗi do v174 gây ra.** Trường `edge` (giữ mép chủ thể) quyết định giữ mép theo tiêu chí "không sáng hơn da/tóc". Thung lũng tối hơn da nên mép nền lẫn trong tóc được giữ, rồi bị đèn nâng sáng thành một vệt sáng quanh tóc, tay và chân.

## 2. Sửa lỗi `edge` (v174)
Một ô ở mép chỉ được giữ nguyên mặt nạ khi:
- giá trị sạch của nó gần với phần trong của chủ thể (các ô sở hữu trọn vẹn quanh đó) hơn là gần nền bên ngoài;
- và chủ thể với nền khác nhau từ khoảng một stop trở lên.

Ví dụ được giữ: mép mũ tối trên nền biển sáng. Ô giống nền (thung lũng lọt qua kẽ tóc) thì làm mượt như trước, nên đèn không nâng sáng nó nữa.
- Ảnh núi: vệt sáng biến mất. So với bản trước v174 (r5) chỉ còn 200 điểm ảnh khác quá 8 mức; với v174 thì có 12 041 điểm ảnh khác.
- Ảnh biển: viền tối quanh người vẫn được sửa như v174 (chỉ khác 70 điểm ảnh).

## 3. Trường mới `halo` (0…1, chỉ ở tầng light)
Thiếu trường này thì ảnh ra giống hệt v174 từng điểm ảnh (có test so với bản đóng băng `test/fixtures/legacy/light-recovery-core-v174.js`).

Tính trên lưới khoảng 1/720 khung hình, quanh đường viền người (độ rộng vòng R = 1,2 % cạnh dài):
1. **Xoá quầng, chỉ quanh đầu.**
   - HDR của điện thoại vẽ quầng ở chỗ tóc tối gặp nền. Vì vậy chỉ xét những ô nền có phần người gần nhất là đầu: vùng tóc AI tìm được, hoặc vùng mặt nới rộng ra cả đầu. Hệ số này làm mềm dọc đường viền, nên nhạt dần xuống cổ và vai.
   - Mỗi ô nền cách người dưới 4R được so với nền xa hơn theo hướng vuông góc đường viền, tại 5R và 7R. Lấy giá trị sáng hơn, nên một cái cây tối cạnh người không bị coi là quầng.
   - Nếu cảnh vốn sáng dần về phía người (trời sáng dần về chân trời) thì giữ đúng nhịp đó.
   - Phần sáng hơn mức ấy là quầng và được hạ xuống, tối đa 1,5 stop, nhạt dần từ 3R đến 4R.
   - Cạnh tay, thân hay chân, vùng sáng hơn bên cạnh là cảnh thật nên được giữ nguyên. Lần thử đầu áp dụng quanh cả người thì làm tối tảng đá ngay dưới tay (ảnh núi) và mặt biển lấp lánh sát thân (ảnh biển).
2. **Tách nền giữ nguyên như v168.** Có thử làm tối thêm nền theo dáng người. Chỗ phần này gặp phần làm tối theo khung thì hiện ra một hình chữ nhật (thấy rõ trên ảnh cà phê ở kiểu Flash phim), nên đã bỏ.
3. **Bảo vệ người.** Phần xoá quầng nhạt dần khi điểm ảnh thuộc về người (từ 40 %, hết hẳn ở 98 %), nên da và thân tóc không bị tối.

Cả 4 kiểu cứu sáng (khi tìm được mặt) và đèn người của AI Composer đều bật `halo: 1`. Lớp phục hồi chi tiết không mang trường này.

## 4. Kiểm tra tự động (review)
Bước kiểm tra "boundary" trước đây coi mọi thay đổi ở nền sát người là lỗi. Khi thử bật `halo`, nó tắt đèn trên mọi ảnh.
- Với kế hoạch có `halo`, bước này chỉ tính phần **sáng lên**. Đèn tràn ra nền vẫn bị bắt.
- Phần nền tối đi là chủ ý nên không bị tính.

## 5. Kết quả trên ảnh người dùng
Ảnh núi, 2 hàng cắt ngang mép tóc. Ghi theo dạng: điểm sáng nhất trong 12 px sát mép tóc / nền xa (thang sRGB 0–255):

| Kiểu | Gốc | v174 | v175 |
|---|---|---|---|
| Tự cứu sáng | 86 / 48 | 110 / 62 | 92 / 62 |
| Flash máy ảnh | 86 / 48 | 110 / 62 | 93 / 62 |
| Flash mềm hoàng hôn | 86 / 48 | 111 / 62 | 93 / 62 |
| Flash phim tối ấm | 86 / 48 | 70 / 35 | 57 / 35 |

- Quầng sáng giảm khoảng 0,5–0,65 stop ở sát mép, còn ở vòng ngoài thì gần như hết.
- Nền xa giữ nguyên.
- Độ sáng mặt (Y50) của cả 5 ảnh × 4 kiểu không đổi so với v174 (chênh tối đa 0,001):
  - núi: 0,44 / 0,66 / 0,55 / 0,67;
  - biển: 0,43 / 0,48 / 0,43 / 0,51;
  - cà phê: 0,55 / 0,73 / 0,64 / 0,77;
  - cỏ: 0,29 / 0,37 / 0,33 / 0,40;
  - hoa: 0,69 / 0,75 / 0,74 / 0,74.
- Lần kiểm tra tự động không tắt lớp nào trên cả 5 ảnh. Riêng ảnh hoa, kiểu Flash phim vẫn được hạ pop/flash ở vòng đầu do cháy sáng, giống v174.
- Phần thay đổi so với v174 chỉ nằm quanh đầu. Trên ảnh núi có thêm vệt quanh tay và chân, là chỗ lỗi `edge` được sửa.
- Ảnh hoa ngược sáng vẫn giữ viền nắng trên tóc.

## 6. Kiểm thử
- `test/light-subject-halo.test.cjs`:
  - thiếu `halo` (hoặc bằng 0) thì giống hệt v174; kiểm tra giới hạn giá trị;
  - quầng sáng 0,95 stop cạnh tóc trong ảnh mẫu giảm còn dưới 35 %;
  - không tạo vòng tối; nền xa và thân người giữ nguyên;
  - cạnh thân (dưới vùng tóc) quầng được giữ nguyên;
  - nền phẳng hoặc nền sáng dần về phía người không bị tối đi quá 0,15 stop;
  - có tách nền nhưng nền không có quầng thì ảnh gần như giữ nguyên (không điểm ảnh nào lệch quá 2 mức).
- `test/light-recovery-review.test.cjs`: có `halo` thì nền tối đi không bị báo lỗi, vòng sáng vẫn bị báo.
- `test/light-recovery-looks.test.cjs`: cả 4 kiểu có `halo: 1`; lớp phục hồi không mang trường này.
- `test/light-subject-edge.test.cjs` vẫn đạt với tiêu chí `edge` mới.
