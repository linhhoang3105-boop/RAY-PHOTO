# v174 — Tối ưu 4 hiệu ứng cứu sáng: AI tự cứu sáng, Flash máy ảnh, Flash mềm hoàng hôn, Flash phim tối ấm

Yêu cầu người dùng: "tiếp tục tối ưu hoá 4 hiệu ứng AI tự cứu sáng, flash máy ảnh, flash mềm hoàng hôn, flash phim tối ấm".

## 1. Đo 4 hiệu ứng v173 trên ảnh người dùng
Đo trong lòng mặt (bằng 0,7 vùng mặt AI tìm được):
- Y50: độ sáng giữa, theo thang sRGB;
- sắc OKLab, trong đó khoảng 25–45° là màu da hồng đào hoặc ấm.

| Ảnh | Gốc | Tự cứu sáng | Flash máy ảnh | Hoàng hôn | Flash phim |
|---|---|---|---|---|---|
| Ngồi cỏ, mặt rất tối | 0,10 | 0,13 | 0,14 | 0,13 | 0,12 |
| Biển ngược sáng | 0,14 | 0,44 | 0,46 | 0,39 | 0,39 |
| Quán cà phê | 0,44 | 0,55 | 0,55 | 0,55 | 0,56 |
| Núi | 0,26 | 0,41 | 0,41 | 0,46 | 0,34 |

Lỗi đo được ở bản v173:
- **Ảnh cỏ:** mặt chỉ được nâng khoảng 0,6 EV. Giới hạn cũ tính theo độ tối P10 nên giữ một mặt rất tối gần như nguyên.
- **Ảnh cà phê:** 4 kiểu cho mặt giống hệt nhau (0,55). Khi mặt đã đủ sáng thì không kiểu nào bắn flash.
- **Ít đèn hậu kỳ:** 4 kiểu chưa dùng phần đèn hậu kỳ đã có ở AI Composer (v167–v173), gồm làm sạch trước khi chiếu, đèn chính vào mặt, đèn tóc, tách nền, sắc đèn theo cảnh và Flash phim.

## 2. Mỗi kiểu một tính cách (`ai-light-recovery.js`)
Khi AI đo được mặt (có tâm và cỡ mặt), cả 4 kiểu đều bật đèn hậu kỳ:
- làm sạch trước khi chiếu, gồm khử khối nén, khử đốm và trả khối sáng tối;
- đèn chính nhắm vào từng mặt;
- vá lỗ thủng trên mặt nạ người;
- đèn tóc;
- giữ mép chủ thể (mục 3).

Mức sáng của mặt được tính theo độ tối thật của mặt đó:
- đích tự nhiên là 0,36, đích flash là 0,40;
- mặt rất tối hoặc ngược sáng lấy đích thấp hơn 0,06, vì nâng quá mức sẽ lộ khối nén JPEG.

| Kiểu | Tính cách | Flash phim | Tách nền | Sắc đèn |
|---|---|---|---|---|
| AI tự cứu sáng | Tự nhiên, không bắn flash | — | — | Màu ánh sáng chính của cảnh, giữ ≤ 0,35 để da không ngả vàng xỉn |
| Flash máy ảnh | Đèn trắng rọi thẳng, luôn bắn kể cả khi mặt đã đủ sáng | 75 % | 70 % | Trắng (≤ 0,3) |
| Flash mềm hoàng hôn | Đèn rộng, mềm, màu nắng chiều | 35 % | 45 % | Ấm 0,5 – 0,65 |
| Flash phim tối ấm | Flash máy phim compact; nền giữ tối, lớp tông phim ấm vẫn là lớp riêng | 100 % | 100 % | Trắng (≤ 0,3) |

Mặt đo được càng tối (P50 dưới 0,34) thì Flash phim càng nhẹ, tối đa giảm 60 %, và tách nền giảm tối đa 35 %. Lý do: một mặt gần như không còn dữ liệu, nếu nâng mạnh sẽ thành mảng hồng sáng mịn trong khi tóc quanh mặt vẫn đen.

Bảng Nâng cao của 4 kiểu có thêm 2 thanh:
- **Flash phim · mặt sáng trong**;
- **Tách nền · nền lùi tối**.

Kéo về 0 thì xoá hẳn trường đó.

## 3. Hết viền tối quanh người ngược sáng (`edge`, 0…1, trong động cơ đèn)
Ảnh biển ngược sáng có một viền đen quanh mũ và tay, nằm giữa người đã được nâng sáng và mặt biển sáng.

Nguyên nhân: bước làm sạch trước khi chiếu (v167) chặn đèn ở mép vùng sáng. Nó đọc "điểm sạch sáng nhất gần đó" để mép giữa áo trắng và tay tối được chiếu như áo, nhờ vậy không có viền X-quang. Nhưng với người ngược sáng, điểm sáng gần mép mũ lại là mặt biển. Vì thế mép tối của mũ và áo bị coi là vùng sáng, không được nâng, và còn lại một nét đen.

Cách sửa, khi có `edge`:
- chỉ điểm thuộc người mới được tính, theo mức người sở hữu điểm đó; phần làm mềm sau đó cũng được tính theo cùng trọng số;
- bước thu nhỏ mặt nạ (dùng để hết ô vuông ở tóc trên nền trời) không còn gọt mất mép của người tối. Điểm ở mép không sáng hơn chất liệu của chính người đó (da, tóc) thì giữ nguyên mặt nạ; điểm lẫn nền sáng (tóc trên nền trời) vẫn được làm mịn như cũ.
- **Trên ảnh mô phỏng (người tối trước biển sáng):** viền ngoài 2 px được nâng khoảng 1,0 stop (phần giữa người 1,07–1,29 stop) thay vì 0–0,1 stop, phần giữa người không đổi, và biển cạnh người không bị loang sáng.
- **Trên ảnh biển thật:** viền đen dày mất đi; chỉ còn vành mũ, vốn tối sẵn trong ảnh gốc.

Không có `edge` (hoặc `edge` = 0) thì ảnh dựng giống v173 từng điểm ảnh, nên công thức đã lưu không đổi. Đèn người của AI Composer cũng bật `edge`.

## 4. Bước tự kiểm tra không còn tắt đèn oan (`ai-light-recovery-review.js`)
- **Màu da:** ở ảnh cỏ, mặt nằm trong bóng râm xanh. Khi được chiếu bằng đèn mang màu nắng, màu da đổi rất nhiều (0,088 > 0,08), nên bước kiểm tra tắt cả lớp đèn của "Tự cứu sáng" và "Hoàng hôn" và ảnh y như gốc.

  Từ v174, nếu đèn có sắc đèn hoặc Flash phim thì việc đổi màu là có chủ đích. Bước kiểm tra chỉ còn báo lỗi khi mặt sau chiếu không ra màu da, tức nằm ngoài sắc OKLab 15–85° hoặc có độ đậm bất thường; mặt hoá xanh lá vẫn bị bắt. Công thức cũ giữ cách kiểm tra cũ.
- **Cháy sáng:** ở ảnh hoa, phần tách nền (độ nét áo/tóc) đẩy khoảng 30 điểm áo sáng lên trắng, nên lần thử thứ hai tắt cả đèn Flash phim.

  Từ v174, lần thử đầu giảm một nửa tách nền và còn 70 % Flash phim. Ảnh hoa qua kiểm tra ngay ở lần thử thứ hai mà vẫn giữ đèn.

## 5. Kết quả trên ảnh người dùng
Số đo là Y50 lòng mặt (sắc OKLab). Cột "v173 → v174" ghi lần lượt Tự cứu sáng · Flash máy ảnh · Hoàng hôn · Flash phim.

| Ảnh | Gốc | v173 | v174 |
|---|---|---|---|
| Ngồi cỏ, mặt rất tối | 0,10 (−19°) | 0,13 · 0,14 · 0,13 · 0,12 | 0,29 (41°) · 0,37 (40°) · 0,33 (45°) · 0,40 (40°) |
| Biển ngược sáng | 0,14 | 0,44 · 0,46 · 0,39 · 0,39 | 0,37 (59°) · 0,48 (54°) · 0,43 (67°) · 0,51 (49°) |
| Quán cà phê | 0,44 (44°) | 0,55 · 0,55 · 0,55 · 0,56 | 0,55 (44°) · 0,73 (37°) · 0,64 (43°) · 0,77 (36°) |
| Núi | 0,26 (36°) | 0,41 · 0,41 · 0,46 · 0,34 | 0,44 (38°) · 0,66 (33°) · 0,55 (41°) · 0,67 (35°) |
| Hoa ngược sáng, mặt đã sáng | 0,69 (45°) | 0,69 · 0,69 · 0,69 · 0,70 | 0,69 · 0,75 (40°) · 0,74 (44°) · 0,74 (42°) |

Đánh giá:
- 4 kiểu giờ khác nhau rõ. Flash máy ảnh và Flash phim cho mặt sáng trong, ngả hồng đào (33–40°); hoàng hôn ấm hơn; tự cứu sáng giữ tự nhiên.
- Ảnh biển hết viền đen quanh mũ.
- Ảnh hoa, mặt vốn đã sáng: v173 không đổi gì; v174 các kiểu flash làm mặt trong hơn, và Flash phim không còn bị tắt đèn vì cháy sáng.
- Ảnh cỏ, mặt cực tối, đã sáng rõ. Khi phóng to vẫn thấy khối nén JPEG ở mép tóc, vì dữ liệu gốc quá ít.

## 6. Kiểm thử
- `test/light-subject-edge.test.cjs`:
  - không có `edge` thì ảnh dựng trùng từng điểm ảnh với v173 (`fixtures/legacy/light-recovery-core-v173.js`);
  - viền người ngược sáng được nâng theo phần giữa người, và biển không bị loang sáng.
- `test/light-recovery-looks.test.cjs`:
  - tính cách của 4 kiểu;
  - các bước phục hồi (nhiễu/mù/chi tiết) không mang trường của đèn;
  - mặt rất tối nhận flash và tách nền nhẹ hơn.
- `test/light-recovery-review.test.cjs`:
  - đổi màu có chủ đích ra màu da thì qua;
  - mặt xanh lá hoặc công thức cũ vẫn bị kiểm tra;
  - khi cháy sáng, lần thử đầu giảm tách nền và Flash phim.
- `test/light-recovery-plans.test.cjs`: ở các kiểu có Flash phim, mặt được nâng tới mức flash phim (tối đa 3,2 stop thay vì 2,2).
