# v167 — Đèn chiếu người & mặt: làm sạch & nét trước khi chiếu (hết ánh "X-quang")

Phản hồi người dùng (sau v166): "đèn vào mặt và người làm cho thật cẩn thận, học cách làm nét trước khi chiếu đèn để không bị phản sáng như X-quang".

## Vì sao trước đây ra ánh X-quang
Đèn nâng mặt và người tối lên 2–4 EV. Mọi khuyết điểm nằm sẵn trong vùng tối cũng bị nâng lên theo:
- **Ô khối JPEG 8×8 và đốm màu**: mặt tối trong ảnh JPEG mang sẵn các ô lệch sáng và lệch màu (tím, cam). Nâng lên 4 EV thì chúng hiện thành ô vuông.
- **Viền phát sáng quanh vật trắng**: cổng chặn vùng sáng (bright gate) đọc độ sáng từng điểm ảnh. Điểm ở mép mềm giữa tay tối và áo trắng tối hơn áo, nên vẫn được nâng gần như đủ mức và sáng hơn cả áo. Kết quả là một đường viền phát sáng tím/xanh quanh tay áo, mép áo và tất.
- **Ô vuông ở viền tóc**: vùng sở hữu người được tinh chỉnh trên lưới thô (≈ 1/512 khung). Thêm vào đó, tỉ lệ chia đèn bị nhảy bậc ở `a = 1`. Hai điều này làm viền tóc sáng thành từng ô.
- **Mặt phẳng, mất khối**: phần "chân" (toe) của máy ảnh ép dẹt sắc độ trong vùng tối, nên khi nâng lên mặt trông phẳng.

## Sửa — `light-recovery-core.js`: trường mới `restoreFirst` (0–1, chỉ ở tầng `light`)
Khi `restoreFirst` > 0, trước khi chiếu đèn, bước `clarify()` làm sạch phần ảnh sắp được nâng sáng. Toàn bộ tính bằng số thực.

1. **Vùng làm**:
   - chỉ trong khung những người được chiếu, không làm cả ảnh;
   - người quá lớn thì làm trong vùng da;
   - lưới tối đa 900 000 ô; ảnh lớn dùng bước lưới lớn hơn, nên bộ nhớ có giới hạn trên iPhone.
2. **Khử ô khối & đốm sáng**: lọc dẫn hướng tự thân (guided filter, He et al.) trên căn bậc ba độ sáng.
   - Bán kính theo cỡ mặt (≈ 3 % cỡ mặt).
   - Ngưỡng theo nhiễu đo được, từ trung vị phần dư Laplace.
3. **Nhận ra lưới JPEG gốc**: đo bậc sáng trung bình ở 8 pha cột. Nếu một pha nổi hẳn lên thì đó là lưới 8×8 của JPEG ở độ phân giải gốc, ví dụ ảnh gửi qua Zalo/Messenger. Khi đó:
   - bộ lọc vươn tới ít nhất nửa ô khối;
   - ngưỡng lọc theo độ lớn bậc khối;
   - nếu lưới làm việc thô hơn ô khối (ảnh lớn), các bậc 8 điểm được khử trước ở độ phân giải gốc:
     - làm theo từng dải 128 hàng;
     - lưu thành hệ số khuếch log2 dạng `Int16`, 2 byte mỗi điểm ảnh;
     - lưới thô được dựng từ ảnh đã khử khối.
4. **Trả lại khối mặt (làm nét)**: chi tiết cỡ mặt trên nền giữ biên (≈ 15 % cỡ mặt) được tăng thêm tối đa 55 % theo mức đèn sắp chiếu. Việc này bù phần sắc độ mà máy ảnh đã ép dẹt.
5. **Khử đốm màu**: hiệu màu (căn bậc ba) được lọc dẫn hướng theo độ sáng (≈ 7 % cỡ mặt). Đốm màu mất, còn màu vẫn dừng đúng ở biên thật.
6. **Trọng số**:
   - đúng bằng mức nâng mà đèn sắp cho: trường đèn × bản đồ sáng vùng × cổng sáng × độ tin cậy × toe;
   - vùng không được nâng thì giữ nguyên;
   - tóc chỉ được khử màu, độ sáng giữ ~30 % để giữ sợi tóc.
7. **Cổng của đèn đọc ảnh sạch**:
   - cổng sáng lấy độ sáng sạch lớn nhất quanh điểm (giãn nhẹ rồi làm mềm), nên điểm ở mép mềm cạnh áo trắng được coi là áo và hết viền phát sáng;
   - vùng sở hữu người được làm mượt trên một ô và không bao giờ nới rộng, nên hết ô vuông ở viền tóc;
   - chia đèn liên tục (`lightShareY`).
8. **Phần giữ nguyên**:
   - mức sáng cuối, các vùng ngoài người và giới hạn `allowed` vẫn tính từ ảnh gốc;
   - mắt, môi và biên thật được giữ.

`restoreFirst` vắng mặt hoặc bằng 0 thì đi đúng đường cũ: dựng trùng từng điểm ảnh với động cơ v166. Có test so với bản v166 đóng băng (`test/fixtures/legacy/light-recovery-core-v166.js`).

## Sửa — `ai-composer-core.js`
- Đèn chiếu người & mặt (`person-light`) luôn đặt `restoreFirst: 1`.
- Công thức v166 đã lưu không có trường này, nên mở lại y nguyên.
- Áp công thức sang ảnh khác thì đo lại người, nên được làm sạch.
- Cứu sáng, Cứu sáng & nét, Khôi phục chi tiết, Cứu phim và Ngược sáng không đổi.

## Đo
Ảnh cỏ ngược nắng 3546×2358 và cùng ảnh nén lại JPEG 70 % ở 2400 px. Đèn 100 %, cùng bộ mô tả Giờ vàng.

| | v166 | v167 |
|---|---|---|
| Mặt Giờ vàng (OKLab L / sắc) | 0,357 / 40° | 0,358 / 40° |
| Mặt Độc bản AI | 0,307 / 30° | 0,308 / 31° |
| Ô vuông tím/cam trên mặt, viền tóc | có | hết |
| Viền phát sáng tay áo, mép áo, tất | có | hết |
| Thời gian lớp đèn, 8,4 MP (Node) | 1,9–2,2 s | 2,8–3,1 s |
| Thời gian lớp đèn, 2400 px nén lại (Node) | 2,1 s | 2,6 s |

Độ sáng và sắc mặt giữ nguyên; chỉ phần bẩn bị làm sạch.

Ảnh mẫu tổng hợp (`test/light-clean-before-lamp.test.cjs`):
- **Bậc ô khối trên mặt**:
  - 160×200: 0,021 → ≈ 0;
  - 1200×1500 (lưới bước 2, khử khối ở độ phân giải gốc): 0,052 → 0,005.
- **Đốm màu** (độ lệch sắc OKLab trong mặt): 0,0039 → 0,0024.
- **Viền phát sáng ở cổ áo xám**: +0,34 EV → 0.
- **Mắt**: vẫn tối hơn mặt như trước.

## Kiểm tra
- `test/light-clean-before-lamp.test.cjs`, 6 test:
  1. không có `restoreFirst` thì trùng điểm ảnh với v166;
  2. kiểm tra hợp lệ của trường `restoreFirst`;
  3. ô khối và đốm màu trên mặt, giữ mắt, không đụng nền;
  4. viền phát sáng ở mép mềm;
  5. ảnh lớn dùng lưới thô và khử khối gốc, bộ nhớ có giới hạn;
  6. đèn Composer bật làm sạch.
- Toàn bộ `npm test`: 1214 qua, 3 bỏ qua, 0 lỗi.
- `source:check`: động cơ phim giữ nguyên byte (`scriptSHA256 fa217238…`).
- Cache `ray-photo-20261208-v167-lamp-clean`.
