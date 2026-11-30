# Ánh sáng tập trung vào người và Đèn bù sáng — v124

## Yêu cầu

Kiểm tra Bộ lọc, các nhóm AI Composer và nhóm màu, đặc biệt phần cứu sáng: ánh sáng phải tập trung vào người và cân bằng sáng. Ảnh thử là cặp phố nắng của người dùng: mặt trong bóng tay, nền tường gỗ và trời sáng.

## Kiểm tra trên v123

Mỗi nhóm nhìn thấy trong AI Composer được dựng với vùng người, mặt và tóc khoanh tay; đo độ sáng trung bình mặt, thân và nền, cùng tỷ lệ điểm cháy (kênh ≥ 254).

| | Mặt | Nền | Cháy |
|---|---|---|---|
| Ảnh gốc | 0,25 | 0,34 | 3,0% |
| v123 Cứu sáng & nét | 0,54 | 0,34 | 5,6% |
| v123 Natural | 0,58 | 0,38 | 7,6% |
| v123 Soft Dream | 0,59 | 0,40 | 3,6% |

Lỗi tìm thấy:

1. **Mặt có mảng sáng viền cứng.** Lớp *Bóng trên mặt* (`face-shadow-N`) đẩy phơi sáng +1,2 EV lên một đường viền vùng bóng dựng từ ngưỡng điểm ảnh. Mái tóc và trán đang có nắng bị cháy trắng, mép vùng lộ thành mảng.
2. **Mặt bệt sữa và quầng sáng.** Lớp *Ánh sáng khuôn mặt* (`face-N`) dùng Film Exposure tới 0,89, vốn nâng cả nền đen nên mặt mất tương phản. Viền vùng mềm 0,85 loang thành quầng lên tóc.
3. **Nền sáng ngang người ở các nhóm màu.** `upgradeComposition` tính một mức phơi sáng chung (+0,26 EV trên ảnh thử) cho cả ảnh, nên nền và trời sáng lên cùng người, kèm điểm cháy.

90 màu Bộ lọc được dựng trên cùng ảnh: không màu nào hỏng (không ám lệch, không cháy bất thường). Các màu tối như Đêm flash, Tiệc đêm, Flash trắng là chủ ý thiết kế; Nắng Phố đè đen sâu đúng ảnh mẫu.

## Thay đổi

- **Đèn bù sáng (`fill`, 0..1)** trong `clarity-core.js`. Nền sáng mượt theo cạnh (guided filter tự dẫn, eps 0,02) cho biết điểm ảnh nằm trong bóng hay trong nắng. Phần bóng được nhân sáng trong không gian tuyến tính về mức đích; vân da/tóc đi cùng ánh sáng vì cả vùng nhận chung một hệ số. Phần đã có nắng gần như giữ nguyên. Đồ đen/xám ít màu (áo, túi) chỉ mở rất ít. Da trong bóng được làm ấm nhẹ để khớp phần có nắng. Vùng sáng cuộn mềm, không tạo điểm cháy mới khi ảnh gốc chưa cháy. Có thanh **Đèn bù sáng** trong Chất phim; khóa `fill` đi qua lớp hiệu ứng, phạm vi vùng, Cường độ tổng, công thức AI, công thức chia sẻ, mô tả lớp, nháp và session.
- **Bóng trên mặt** dùng `fill` trên vùng mặt (thay đường viền vùng bóng), phơi sáng tối đa 0,12 EV; mức giảm khi lớp mặt chính đã có đèn bù.
- **Ánh sáng khuôn mặt**: khi khuôn mặt tin cậy, phần Film Exposure trên 0,12 chuyển 85% sang `fill`, chỉ giữ 20% làm màu da; viền vùng tối đa 0,5. Vì mở bóng làm giảm tương phản mắt/môi, lớp này thêm Chi tiết RAY trong đúng vùng mặt (0,12 + 0,25·fill, tối đa 0,32, giảm theo nhiễu).
- **`focusLight`** cho mọi nhóm màu (cả nhánh cũ và `upgradeComposition`): khi có vùng người đã nhận diện, 50–75% mức tăng sáng chung chuyển vào người (theo độ chênh nền/người), kèm giảm Vùng sáng trên người; nền hạ thêm tối đa 0,12 EV theo độ chênh.
- **Cứu sáng & nét / Màu phim cứu sáng**: nền ngoài người hạ tông trung (Độ sáng RAY, không phải phơi sáng) theo độ chênh nền/người. Mức này giảm dần khi nền vốn rất sáng (trời/mây chiếm phần lớn), nên trời và mây sáng giữ nguyên.
- **Chi tiết**: phần làm sáng mờ dần ở vùng gần trắng để không thêm điểm cháy.

## Kết quả trên ảnh thử (v124)

| Nhóm | Mặt | Thân | Nền | Cháy |
|---|---|---|---|---|
| Ảnh gốc | 0,25 | 0,29 | 0,34 | 3,0% |
| Cứu sáng & nét | 0,50 | 0,30 | 0,32 | 4,0% |
| Màu phim cứu sáng | 0,50 | 0,30 | 0,31 | 0,2% |
| Auto Beauty | 0,52 | 0,34 | 0,34 | 0,5% |
| Natural | 0,52 | 0,34 | 0,35 | 3,6% |
| Cinematic | 0,51 | 0,33 | 0,32 | 0,1% |
| Golden Hour | 0,54 | 0,35 | 0,35 | 0,3% |
| Vintage Film | 0,53 | 0,35 | 0,36 | 0,1% |
| Editorial | 0,51 | 0,33 | 0,33 | 0,2% |
| Soft Dream | 0,52 | 0,34 | 0,37 | 1,9% |
| Moody | 0,52 | 0,33 | 0,31 | 0,1% |
| Creative AI | 0,52 | 0,34 | 0,34 | 2,9% |

Mặt sáng gấp đôi ở mọi nhóm, không còn mảng viền hay quầng; nền giữ ngang hoặc thấp hơn ảnh gốc (trước đây sáng lên tới 0,40). Cảnh núi mây của người dùng vẫn giữ kết quả khử mờ v116; mặt sáng và sạch hơn, nền sâu hơn một chút.

Vùng người/mặt trong phép thử được khoanh tay vì mô hình nhận diện MediaPipe không chạy trong môi trường thử; trong app, vùng do AI nhận diện. Ảnh của người dùng và kết quả thử không đưa vào mã nguồn.

## Kiểm chứng

- `test/film-clarity.test.cjs` thêm hai bài: Đèn bù sáng mở phần bóng ≥ 1,5 lần, giữ phần có nắng, giữ vân, giữ vải đen, không cháy, không làm lạnh da; mọi nhóm nhìn thấy dùng `fill` cho bóng mặt (phơi sáng ≤ 0,12 EV), không dựa vào Film Exposure bệt và cho người nhiều sáng hơn nền.
- Fixture v117 trong `ai-composer-severe.test.cjs` được đóng băng lại ở v124 sau khi so ảnh: v123 làm nửa mặt có nắng cháy trắng kèm quầng sáng; v124 giữ màu da phần có nắng và vẫn mở phần bóng.
- Kiểm thử cũ cập nhật cho hành vi mới: mặt tối có bảo vệ vùng sáng nhận `fill` hoặc Film Exposure; snapshot session có `fill:0`; bài xem vùng ánh sáng cục bộ đặt Vùng sáng chủ thể về 0.
- Hồi quy toàn bộ `npm test`: **918 bài, 916 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Engine nhúng gốc giữ SHA-256 `9ec934f1…`.
