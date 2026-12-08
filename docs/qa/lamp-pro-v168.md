# v168 — Đèn chiếu người & mặt kiểu hậu kỳ: đèn chính vào mặt, đèn tóc, tách chủ thể

Phản hồi người dùng (sau v167): "là 1 chuyên gia hậu kỳ, xử lý lại đèn, đèn vào mặt tóc làm sáng chủ thể, hơn nữa làm bật chủ thể".

## Vì sao đèn cũ chưa đủ
- **Mặt nhỏ chỉ nhận khoảng một nửa mức sáng đo được.** Bản đồ sáng của đèn được làm mượt rất rộng (≈ 3 % khung). Trên một mặt nhỏ, ánh sáng của mặt bị trải ra tóc và áo tối xung quanh.
  - Ví dụ ảnh ngồi cỏ: đo sáng xin +4 EV, mặt chỉ nhận ≈ +2,2 EV và còn tối (54/255).
- **Tóc chỉ được giữ đen**, không có ánh sáng tóc.
- **Không có gì tách chủ thể khỏi nền.** Từ v166, các lớp tách nền đã được bỏ khỏi kiểu màu.

## Sửa — `light-recovery-core.js`
Thêm ba trường mới ở tầng `light`, mỗi trường 0–1 và cùng chịu mức của thanh đèn. Vắng mặt thì đèn dựng trùng từng điểm ảnh với v167, có test so với bản v167 đóng băng.

- **`faceKey` — đèn chính vào mặt.**
  - Mỗi người có thể mang `face {cx, cy, rx, ry}`: vị trí và cỡ mặt AI nhận ra.
  - Ánh sáng là một vùng Gauss mềm, rộng hơn mặt 15 %. Nó bù phần EV bị loãng, để mặt nhận đúng mức đo sáng muốn và không bao giờ vượt mức đó.
  - Các cổng của đèn vẫn giữ nguyên: chặn vùng sáng, giữ chỗ đen sâu. Vì vậy mắt, lông mày và kẽ môi vẫn đậm.
  - Tóc sát mặt chỉ nhận một phần ba, để không bị xám.
- **`hairLight` — đèn tóc.**
  - Sợi tóc đã bắt sáng (sáng hơn trung bình cục bộ sạch, giữ biên) nhận nhiều sáng nhất, tối đa ≈ 1,8 EV. Kẽ tóc nhận ít, điểm đen hẳn giữ nguyên.
  - Ánh sáng tóc hơi ấm, và có vai nén vùng sáng nên không cháy.
  - Kết quả là tóc bóng, có khối, không bị phủ màu xám.
- **`pop` — tách chủ thể.**
  - **Nền quanh tối dần theo khoảng cách**, như vignette của thợ hậu kỳ đặt quanh người:
    - Đường dốc theo một hộp bo tròn (superellipse) quanh mỗi người, không theo viền mặt nạ, nên không có quầng sáng.
    - Vùng sát người không đổi. Nền xa nhất giảm tối đa 0,7 EV × mức.
    - Vùng sáng gắt (mặt trời, trời sáng) chỉ giảm tối đa 40 % mức đó.
  - **Độ trong cho áo và tóc**: tăng tương phản chi tiết cỡ mặt, có trọng số theo vùng người. Da không bị làm sắc.

## Sửa — `ai-composer-core.js`
- Đèn `person-light` bật `faceKey: 1`, `hairLight: 1`, `pop: 0.85`, cùng làm sạch trước khi chiếu từ v167.
- Mỗi người có số đo mặt thì mang `face` lấy từ khung mặt đo sáng.
- Mức sáng mặt đích nâng từ 0,36 lên 0,40 (sRGB).
- Người không nhận ra mặt (bóng người ngược nắng) được tối thiểu 2 EV, trước đây là 0,8.
- Công thức đã lưu (v166/v167) mở lại y nguyên. Áp công thức sang ảnh khác thì đo lại người và có đèn mới.

## Đo
Giờ vàng, đèn 100 %, dựng đủ cỡ qua app (Chromium giả iPhone 13).

| Ảnh | Mặt OKLab L v167 → v168 | Góc nền OKLab L v167 → v168 |
|---|---|---|
| Ngồi cỏ ngược nắng 3546×2358 | 0,385 → 0,435 | 0,330 → 0,296 |
| Núi 1206×2061 | 0,449 → 0,511 | 0,633 → 0,553 |
| Tóc ngược sáng 1061×1857 | 0,557 → 0,618 | — |

- Thời gian lớp đèn, 8,4 MP (Node): 2,9 s → 3,4–3,6 s.

## Kiểm tra
- `test/light-subject-pop.test.cjs`, 7 test:
  1. vắng trường mới thì trùng điểm ảnh với v167;
  2. kiểm tra hợp lệ của các trường mới;
  3. đèn chính đưa mặt nhỏ tới gần mức đo (≥ 90 %, không vượt), mắt giữ độ sâu, áo và nền không đổi;
  4. đèn tóc làm sợi tóc sáng hơn kẽ, đen giữ đen;
  5. nền tối dần đơn điệu theo khoảng cách, sát người không đổi, trời sáng giữ mức hơn;
  6. độ trong tăng ở nếp áo, không tăng ở da;
  7. đèn Composer có đủ ba phần và khung mặt.
- Toàn bộ `npm test`: 1221 qua, 3 bỏ qua, 0 lỗi.
- `source:check`: động cơ phim giữ nguyên byte (`scriptSHA256 fa217238…`).
- Cache `ray-photo-20261208-v168-lamp-pro`.
