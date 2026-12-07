# v165 — AI tạo màu: đèn chiếu người kiểu Cứu sáng, ít lớp hơn

Phản hồi người dùng: các kiểu màu tự nhiên của AI tạo màu có quá nhiều lớp nên lag và nặng. Màu phối thì ưng. Muốn đánh đèn mặt như Cứu sáng, không bị đắp mặt nạ.

## Trước
- Ảnh cỏ tối, người ngồi ngược nắng:
  - Giờ vàng có 16 lớp, Độc bản AI 21 lớp.
  - Người được nâng sáng bằng 6–7 lớp vùng xếp chồng: "Ánh sáng chủ thể" (lasso người) và phơi sáng mặt, chuyển sáng quanh mặt, bóng trên mặt, cân màu da, da cổ/tay, đèn mặt phía sáng.
- Mỗi lớp nâng sáng trong lasso của nó, nên mặt thành một mảng sáng mờ dán lên ảnh ("mặt nạ").
- Ở Độc bản AI, các lớp tông lạnh chạy sau làm mặt ngả xanh.

## Sửa
- `ai-composer-core.js` (`personLamp`): khi Cứu sáng v2 đo được người tối (ev > 0), các kiểu phối màu thay "Ánh sáng chủ thể" và các lớp `face-N`/`face-*-N` bằng một lớp **"Đèn chiếu người"**.
  - Lớp này dùng bộ mô tả Cứu sáng của chính ảnh, ở chế độ tự nhiên. Không nâng cảnh, không flash.
  - Lớp đặt đầu tiên: ánh sáng chiếu trước, rồi các lớp màu phối lên cả người lẫn cảnh, nên da cùng tông với ảnh.
  - Mức sáng mỗi người tính theo độ tối thật của mặt họ (trung vị đo được → ~0,36 sRGB), tối đa `maxEV`, giảm theo nhiễu.
  - Lớp "Màu da dưới ánh sáng" (`face-skin-N`, v163) giữ ở cuối, đưa da về màu da sau khi phối.
  - Độc bản AI: bước tạc khối (`sculpt`) giữ nguyên bộ mô tả đèn. Trước đây `clean()` xóa mất nên đèn không chạy.
  - "Cường độ tổng" kéo cả `rayRecoveryAmount` của lớp đèn.
- `light-recovery-core.js`: thêm trường tùy chọn `faceLight` (0–1). Chỉ hợp lệ khi `stage:'light'` và `material:'region'`.
  - Trong vùng da AI đã khoanh, đèn coi đó là da, kể cả khi bóng tối đã làm da mất màu xám như tóc. Đo màu không thôi thì mặt ngược nắng chỉ nhận ~28% ánh sáng.
  - Tóc, mũ, áo tối ngoài vùng da vẫn qua phép đo màu nên vẫn tối.
  - Không có `faceLight`: tính đúng như v164. Có test so từng điểm ảnh với bản v164 đóng băng ở `test/fixtures/legacy/light-recovery-core-v164.js`.
  - Khi cảnh không đổi phơi sáng (`sceneEV`/`ambientEV` = 0), vòng lặp bỏ qua mọi điểm ảnh ngoài hộp của người. Kết quả không đổi (chênh lệch 0) và đỡ khoảng ¼ thời gian của lớp đèn.
- `ai-composer-runtime.js`: phân tích ảnh cho mọi kiểu đều đo Cứu sáng (`lightRecovery:true`).
- Ảnh có mặt đủ sáng (không ai cần nâng): giữ đúng các lớp và màu cũ (ảnh quán cà phê: chênh lệch 0).

## Đo (ảnh cỏ tối 3546×2358, Chromium giả iPhone 13, dựng đủ cỡ)
| Kiểu | Lớp trước → sau | Thời gian dựng trước → sau | Mặt (OKLab L, sắc) trước → sau |
|---|---|---|---|
| Giờ vàng | 16 → 11 | 9,3 s → 8,4 s | 0,52 mảng mặt nạ → 0,36 sáng tự nhiên, sắc 40° |
| Độc bản AI | 21 → 15 | 11,5 s → 10,7 s | 0,47 mảng mặt nạ → 0,31, sắc 30° (trước sửa sculpt: xanh −43°) |

Ảnh gốc: mặt L 0,20. Cứu sáng tự động: mặt L 0,24.

## Kiểm tra
- `test/ai-composer-person-lamp.test.cjs`, 5 test:
  - Cứu sáng không có `faceLight` cho kết quả trùng từng điểm ảnh với v164;
  - `faceLight` có giới hạn, chiếu sáng mặt mất màu nhưng không chiếu mũ cùng màu;
  - Giờ vàng, Tự nhiên, Độc bản AI có một lớp đèn, không còn lớp người/mặt chồng; lưu và mở lại công thức vẫn giữ đèn;
  - khi không có người tối thì giữ các lớp cũ;
  - runtime luôn đo Cứu sáng.
- Toàn bộ `npm test` qua.
- Cache `ray-photo-20261207-v165-composer-lamp`.
