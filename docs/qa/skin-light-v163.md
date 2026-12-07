# v163 — Màu da dưới ánh sáng

Phản hồi người dùng (ảnh Flash "Mức flash 1.78" và một kiểu phối màu 15 lớp): mặt được nâng sáng trông như **một lớp đắp lên mặt**,
không phải màu da khi có ánh sáng chiếu vào.

## Nguyên nhân (đo trên ảnh người dùng)
- Mặt trong bóng (ngược nắng) gần như mất màu: máy ảnh, nhiễu và nén JPEG để lại sắc xám hồng tím, OKLab C ≈ 0,01–0,02, sắc −30…40°.
- Phơi sáng, Đèn bù sáng và đèn Flash/Cứu sáng nhân sáng giữ nguyên tỉ lệ màu, nên mặt sáng lên thành mảng xám hồng nhạt.
- Ở kiểu phối có tông lạnh, sắc xanh tím của tông phủ thêm lên mặt (Độc bản AI: 40% điểm ảnh của mặt mang sắc xanh tím).
- Da thật đủ sáng trong ảnh người dùng: sắc đào hồng 21–53° (giữa ≈ 45°), độ đậm C/L ≈ 0,073–0,11 (giữa ≈ 0,085).

## Cách làm
- Lõi mới `skin-tone-core.js` (RaySkinToneCore): giữ nguyên độ sáng OKLab L của từng điểm ảnh (khối mặt, bóng mắt, mũi không đổi),
  chỉ đưa sắc và độ đậm về màu da theo độ sáng, ở những chỗ màu gốc kém tin cậy (nhạt hơn màu da).
  - Môi, má có màu thật đủ đậm thì giữ. Cỏ xanh, áo xanh, áo trắng, tóc và mắt tối không đổi (chặn theo sắc và độ sáng).
  - Ám xanh tím nhẹ của tông phối trên da được coi là ám, không phải màu da, nên cũng được thay.
  - Quyết định "đây là da" được làm mềm theo vùng (≈ 2% cỡ vùng), nên không còn đốm xanh lẻ giữa da.
- Flash / Cứu sáng (light-recovery v2): kế hoạch mới mang `skinTone:1`.
  - Trên vùng da/mặt đã nhận diện, bước màu da chạy theo lượng sáng đã nâng ở từng điểm ảnh (bỏ qua tóc).
  - Các tầng giảm nhiễu, khử mờ, chi tiết không mang khóa này.
- AI Composer: lớp mới "Màu da dưới ánh sáng N" (khóa `raySkinTone` 0–1).
  - Đặt ngay sau các lớp sáng mặt, trên đúng vùng da của mặt; tắt được như mọi lớp.
  - Mức theo lượng sáng đã nâng (phơi sáng + đèn bù + Film Exposure + bóng trên mặt). Mặt vốn đủ sáng thì không có lớp này.
- Công thức và phiên cũ: không có `skinTone` / `raySkinTone` nên dựng ra y hệt trước (mức 0 không đọc, không đổi điểm ảnh nào).

## Đo trước/sau (ảnh cỏ tối của người dùng, mặt giữa)
| Kiểu | Bản | L | C/L | Sắc | Điểm ảnh xanh tím |
|---|---|---|---|---|---|
| Flash máy ảnh | v162 | 0,250 | 0,042 | −4° | 0,8% |
| Flash máy ảnh | v163 | 0,252 | 0,059 | 25° | 0,1% |
| Golden Hour (15 lớp → 16) | v162 | 0,517 | 0,056 | 52° | 0% |
| Golden Hour | v163 | 0,517 | 0,080 | 47° | 0% |
| Độc bản AI (20 → 21 lớp) | v162 | 0,470 | 0,039 | −44° | 39,9% |
| Độc bản AI | v163 | 0,471 | 0,080 | 41° | 1,3% (tóc ở mép) |

Độ sáng giữ nguyên. Sắc và độ đậm về đúng khoảng da thật đo được. Áo trắng, cỏ, tóc không đổi.

## Kiểm thử
- `test/skin-tone.test.cjs`:
  - mức 0 không đổi điểm ảnh nào;
  - xám hồng tím thành da mà vẫn giữ L;
  - ám xanh thành da, còn môi, cỏ, áo xanh, trắng, tóc tối giữ nguyên;
  - bộ nối chỉ đọc hộp của vùng;
  - `skinTone` chỉ hợp lệ ở tầng light;
  - các nối dây.
- `test/ai-composer-severe.test.cjs`: mọi lớp cũ giữ hash v138, chỉ thêm `face-skin-0`.
- Cache `ray-photo-20261207-v163-skin-light`.
