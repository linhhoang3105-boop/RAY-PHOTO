# v179 — AI Composer tự lấy nét ảnh mờ, ảnh lệch nét (out nét) và ảnh rung tay

Người dùng yêu cầu: "tiếp tục nâng cấp để AI composer xử lý mờ, xử lý được ảnh outnet".

## 1. Trước v179
- AI Composer chỉ có lớp "Chi tiết", tức là làm sắc viền (unsharp). Lớp này làm viền đậm hơn nhưng không lấy lại được chi tiết đã nhòe.
- Ảnh lệch nét hoặc rung tay vẫn mềm. Nếu tăng "Chi tiết" thì xuất hiện viền sáng và hạt.

## 2. Cách làm mới: lớp "Lấy nét"
Khi mở ảnh, AI đo độ mờ một lần. Khi bấm một kiểu bất kỳ, AI tự thêm lớp **Lấy nét** nếu ảnh cần.

### 2.1. Đo độ mờ (`ai-light-recovery.js`: `focusMeasure`, `focusPlan`)
1. Dùng bản xem trước cạnh dài 1280 px, lấy tối đa 12 000 điểm viền rõ nhất.
2. Mỗi viền được so với một viền chuẩn đã bị làm mờ (hàm erf), để ra độ mờ σ của viền đó. Chỉ giữ những viền khớp rất sát (R² ≥ 0,985).
3. Chia các viền theo 8 hướng.
   - Nếu viền theo một hướng mờ hơn hẳn hướng vuông góc với nó thì đó là **rung tay**. AI tính được độ dài vệt rung và góc rung.
   - Nếu không, đó là **lệch nét**. AI tính được bán kính vòng mờ.
4. Ưu tiên đo trên mặt và người.
   - Chủ thể nét, nền mờ: đó là xóa phông, AI **không** lấy nét.
   - Chủ thể mờ, nền nét (máy lấy nét ra sau lưng): AI lấy nét với tên lớp "Lấy nét chủ thể".
5. Ảnh nét thì không thêm lớp. Trong 47 ảnh người dùng đã gửi, 46 ảnh không bị thêm. Ảnh còn lại rung nhẹ khoảng 6 px.

### 2.2. Lấy nét (`light-recovery-restoration.js`, bước `focus`)
1. Dựng lại hình dạng vết mờ: một vòng tròn (lệch nét), kéo dài theo vệt rung nếu có.
2. Giải chập theo từng ô 256/512/1024 px bằng FFT, các ô chồng mép lên nhau nên không lộ đường nối.
3. Thêm 3 bước làm mịn theo tổng biến thiên (TV). Bước này giữ viền sắc và xóa gợn sóng trên da và trời. Bản thử chỉ có bước Wiener để lại gợn quanh viền và vệt rung.
4. Có hai giới hạn an toàn:
   - không vượt quá ±12% so với khoảng sáng tối quanh mỗi điểm;
   - vùng phẳng được giữ nguyên. Ảnh một màu và ảnh dải màu chuyển đều không bị thay đổi.
5. Chỉ thay độ sáng. Màu không bị lệch. Vùng trong suốt và vùng ngoài khoanh chọn được giữ nguyên từng byte.
6. Ảnh lớn (trên 5 MP) được xử lý ở cỡ khoảng 5 MP rồi phóng phần chênh lệch lên lại. Cách này giữ máy không thiếu bộ nhớ.
   - Ảnh 12 MP mất khoảng 4–6 giây trên máy tính thử.
   - Khi kéo thanh trượt, bản xem nhanh bỏ qua bước này. Bản đầy đủ có bộ đệm, nên xem lại không phải tính lại.

### 2.3. Gắn vào AI Composer
- **Kiểu Cứu sáng:** thứ tự lớp là Giảm nhiễu → **Lấy nét** → Khử mờ sương → Ánh sáng → Chi tiết → Phim.
- **Kiểu màu** (Tự nhiên, Độc bản AI, Tách chủ thể, Phục hồi phim, Ngược sáng, Sáng tạo…): **Lấy nét** là lớp đầu tiên, trước mọi lớp màu.
- Lớp "Chi tiết" được giảm theo độ mạnh của lớp Lấy nét, để không làm sắc hai lần.
- Thanh "Cường độ" tỉ lệ theo lớp Lấy nét. Tắt hoặc chỉnh mạnh nhẹ từng lớp như các lớp khác.
- Lưu công thức giữ lại số đo. Áp công thức cho ảnh khác thì AI đo lại: ảnh nét bỏ lớp, ảnh mờ thêm lớp, và mức người dùng đã chỉnh được giữ nguyên.
- Khi ảnh mờ rõ và có mặt người, nút một chạm cũng tự chạy "Làm nét mặt AI" (từ v176) để mặt nét hơn.

## 3. Kết quả đo
Ảnh thử được làm mờ có kiểm soát từ ảnh nét của người dùng, nên có ảnh nét thật để so. PSNR càng cao càng gần ảnh thật.

| Ảnh | Mờ | Sau AI |
|---|---|---|
| Lệch nét bán kính 6 px (app thật, 1 chạm "AI tự cứu sáng") | 25,91 dB | 28,55 dB |
| Rung tay 16 px, góc 60° (app thật, 1 chạm) | 25,73 dB | 29,00 dB |
| Rung tay 10 px | 28,01 dB | 31,31 dB |
| Ảnh 12 MP, lệch nét 10 px | 27,83 dB | 30,77 dB (4,8 giây) |

Ảnh thật người dùng gửi (rung nhẹ, ngược sáng), chạy trong app: AI đo được mờ nhẹ (bán kính khoảng 2 px). Bấm một lần, AI thêm lớp Lấy nét rồi tự chạy "Nét mặt AI". Kết quả: mặt, mắt và tóc nét hơn ảnh gốc ở cả kiểu "AI tự cứu sáng" lẫn "Tự nhiên".

## 4. Kiểm thử
- Thêm `test/light-focus.test.cjs` (8 test):
  - kiểm tra thông số đầu vào;
  - giải chập lệch nét và rung tay có tăng PSNR;
  - ảnh phẳng và dải màu không đổi;
  - vùng trong suốt và vùng ngoài khoanh chọn giữ nguyên;
  - bộ đệm;
  - ảnh lớn dùng cỡ làm việc thu nhỏ;
  - đo độ mờ: ảnh nét, lệch nét, rung tay, xóa phông, lệch nét ra sau lưng;
  - thứ tự lớp trong mọi kiểu;
  - thanh cường độ, lưu và mở công thức, áp sang ảnh khác.
- Sửa `test/face-ai.test.cjs` theo điều kiện mới của "Làm nét mặt AI" một chạm.
- `npm test` và `npm run source:check` đạt. Mã khung chỉnh ảnh không đổi.

## 5. Giới hạn
- Rung tay theo đường cong hoặc xoay máy chưa xử lý tốt. AI chỉ hiểu vệt rung thẳng. Ảnh như vậy được xử lý như lệch nét nhẹ, kết quả gần như giữ nguyên.
- Chi tiết đã mất hẳn (lông mi, chữ nhỏ trong ảnh mờ nặng) thì không bịa ra được. AI chỉ lấy lại phần còn trong ảnh.
- Khi kéo thanh trượt, bản xem nhanh chưa có lấy nét. Thả tay ra thì thấy đủ.
- Ảnh bị cắt rất nhỏ trước khi mở thì đo kém chính xác hơn, nên AI lấy nét nhẹ tay hơn.
