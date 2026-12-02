# Bắt màu ảnh mẫu: khoanh theo màu — trời, người giữ màu, cây theo ảnh mẫu — v148

## Phản hồi

"Đối với những ảnh copy hiệu ứng, cây thì xanh như ảnh mẫu, tốt, nhưng trời thì khoanh vùng, người cũng thế :)) chứ xanh lè nè."

- Ảnh mẫu: ảnh cưới trong rừng thông Đà Lạt (toàn cây lá, cỏ, không có trời).
- Ảnh đang sửa: cô gái trước rừng thông, trời xanh mây trắng.
- Kết quả v147: rừng xanh đậm giống ảnh mẫu, nhưng trời ngả xanh lục lam, mây ngả kem vàng, mặt người ngả vàng lục.

## Nguyên nhân

Công thức màu (v141–v147) dời màu theo **độ sáng**, áp như nhau cho mọi màu ở cùng độ sáng:

1. **Màu trung bình theo vùng sáng tối:**
   - Vùng sáng nhất của ảnh đang sửa là trời xanh. Vùng sáng nhất của ảnh mẫu là váy trắng và cỏ sáng.
   - Công thức chép một phần màu trung bình "cỏ sáng − trời xanh" cho mọi điểm sáng, nên trời ngả xanh lục, mây ngả vàng.
2. **Ám màu theo vùng:**
   - Ám được đo trên những điểm ít màu nhất của vùng. Vùng toàn trời xanh không có điểm xám nào, nên "ám" đo được chính là màu trời.
   - Công thức tìm cách "khử ám xanh" bằng một lượng vàng lớn.
3. **Da người:** chỉ được giữ độ sáng và độ rực, không được giữ khỏi ám màu theo độ sáng (ám lá cây của ảnh mẫu).

## Sửa: công thức v2 (105 số, `color-match-core.js`, `ray-film-looks.js`)

- **Khoanh theo dải màu (`gateH`, 12 số):**
  - Ám màu và độ rực theo độ sáng chỉ áp đủ cho những loại màu ảnh mẫu có. Lượng mỗi loại màu đo trên màu gốc từng vùng sáng.
  - Màu ảnh mẫu không có (trời xanh khi ảnh mẫu toàn lá) chỉ nhận 15% (Sát ảnh mẫu: 50%).
  - Da và áo màu da: tối đa 35% (Tông pha 30%, Sát ảnh mẫu 55%).
  - Điểm gần xám (mây, áo trắng) vẫn nhận đủ tông của ảnh mẫu.
- **Theo độ sáng (`gateL`, 11 số):**
  - Vùng sáng tối mà ảnh mẫu bạc màu (vùng sáng kem của ảnh phim, kể cả trời) thì mọi màu ở đó theo ảnh mẫu.
  - Nhờ vậy ảnh mẫu kiểu phim có trời bạc kem vẫn làm trời của ảnh đang sửa bạc theo.
- **Màu trung bình theo vùng:**
  - Chỉ chép khi hai vùng cùng thứ hạng có cùng loại màu (trời với trời, lá với lá), hoặc khi vùng đó của ảnh mẫu bạc màu.
  - Phần bù độ rực theo đúng phần màu thật sự bị đổi, nên mây không bị kéo theo màu trời.
- **Ám của ảnh đang sửa:** chỉ tin khi vùng có điểm gần xám thật. Vùng toàn trời xanh được coi là không ám.
- **Công thức cũ 82 số (v1)** trong nháp, lớp màu, Màu của tôi, mã chia sẻ vẫn đọc được và cho ảnh y hệt trước. `preset-rules.mjs` và `ai-composer-recipes.js` nhận cả hai bản.

## Trên ảnh của bạn (ảnh mẫu ảnh cưới, ảnh đang sửa cắt từ ảnh chụp màn hình Makeup)

| | Trời | Mây | Người | Rừng |
|---|---|---|---|---|
| v147 Cân bằng | Xanh lục lam đục | Kem vàng | Mặt ngả vàng lục | Xanh đậm như ảnh mẫu |
| v148 Cân bằng | Giữ xanh | Trắng ngả kem nhẹ | Giữ màu da | Xanh đậm như ảnh mẫu |
| v148 Sát ảnh mẫu | Xanh dịu hơn | Kem nhẹ | Da ấm nhẹ | Xanh đậm |

Kiểm lại các ca cũ:

- Ảnh mẫu cầm hoa → đồi cỏ hồng (v142): gần như cũ. Khoảng cách màu tới ảnh mẫu 21,1 → 14,9 (v147: 13,6).
- Quán cà phê với ảnh mẫu Threads / ảnh mẫu cô gái đường rừng: da không còn ngả xám lục, giữ ánh đèn.

## Kiểm chứng

- `test/color-match.test.cjs`, 2 bài mới:
  - Ảnh mẫu toàn lá: trời giữ sắc và độ rực, da giữ sắc, lá tiến về màu ảnh mẫu, trời dời ít hơn hẳn bản v1.
  - Công thức 82 số cũ đọc được, lưu được, cho ảnh y hệt bản v2 với cổng mở hết.
- 9 bài cũ vẫn đạt: ảnh phim tối hơn (vùng sáng theo ảnh mẫu), Mức giống, giữ ánh đèn quán…
- Toàn bộ `npm test`.
- Chưa thử trên iPhone thật.
