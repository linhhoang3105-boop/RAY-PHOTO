# v161: mặt rõ hơn, mũ/áo đen không bị phủ xám

Bản trước: `e283ac2` (v160). Ảnh của người dùng và kết quả thử nằm ngoài repository.

## Yêu cầu

- Người dùng so với một bộ lọc trên TikTok/Hypic: mặt sáng, rõ; mũ, áo đen sâu; tương phản cao.
- Kết quả v160 trên ảnh hoàng hôn ngược sáng: mặt vẫn "mờ tịt", mũ đen thành xám, có viền tối quanh mũ.
- Ảnh mẫu là một khung hình khác (mặt quay ra máy, nguồn sáng tốt hơn), nên không thể giống y hệt; mục tiêu là bớt sương xám và tăng độ rõ của mặt.

## Nguyên nhân (đo trên ảnh hoàng hôn)

1. **Mũ được nâng sáng gần bằng mặt.** Trong ảnh gốc mũ đen được mặt trời viền sáng nên có cùng độ sáng với mặt (~0,011 tuyến tính). Bản đồ ánh sáng "smooth" (v159) làm mờ phản hồi vật liệu trên toàn người, nên mũ nhận gần đủ +3,9 EV → xám.
2. **Viền tối ở mép mũ:** pixel mép bị chặn sáng (chống quầng) trong khi bên trong mũ được nâng.
3. **Tông phim tối ấm** nâng điểm đen (`lift` 0,16) → cả ảnh có lớp sương.
4. **Nét mặt AI v160** chỉ lấy chi tiết rất nhỏ (σ = 24 px khung chuẩn): mắt, mũi có nét nhưng khối mặt vẫn bệt.

## Thay đổi

### 1. Cứu sáng theo vùng da (`light-recovery-core.js`, `material: 'region'`)

- Giá trị mới `material: 'region'` trong dữ liệu lớp cứu sáng. Lần chạy mới (`ai-light-recovery.js`) dùng giá trị này.
- Trong vùng da đo được: làm mờ phản hồi vật liệu như cũ (σ = 3 % cạnh dài).
- Ngoài vùng da (mũ, tóc, áo): tin màu da ít hơn (hệ số 0,35), vì trong bóng tối vải đen ánh hoàng hôn trùng màu da; làm mờ hẹp hơn (σ × 0,35).
- Vùng da đo được thô và thủng ở mắt, mày: đóng lỗ và làm mềm viền (σ hẹp, ngưỡng ½) để cả mặt sáng đều, ánh sáng giảm dần ra ngoài, không thành "mặt nạ dán".
- Trộn 50 % với bản đồ rộng kiểu cũ: mũ tối hẳn mà chỗ chuyển mặt–mũ vẫn tự nhiên, không có viền tối.
- Không có vùng da: dựng y như `smooth`.
- Đo trên ảnh hoàng hôn (chỉ lớp cứu sáng): mũ từ 47,8 xuống 31,8 (sRGB 0–255); mặt (vùng mắt / giữa / dưới) 85,6 / 100,2 / 100,7 so với 92,1 / 105,6 / 100,3.

### 2. Nét mặt AI phiên bản lớp 2 (`face-ai-core.js`)

- Dải rộng hơn: σ = 48 px (khung 512) thay vì 24 → lấy thêm khối mắt, hốc mắt, sống mũi, môi, gò má từ AI.
- Nền mờ chỉ lấy **trong viền mặt** (làm mờ có trọng số theo viền mặt) cho cả kết quả AI lẫn ảnh bên dưới: độ chênh mặt–mũ–tóc và ánh sáng toàn mặt vẫn của RAY, mặt không bị tối đi.
- Cấu trúc AI nhân 1,5 lần để mặt tối có tương phản như mặt được chiếu sáng; vẫn giới hạn ±2,5 EV, chỉ đổi độ sáng (giữ tỉ lệ màu).
- Lớp phiên bản 1 (đã lưu từ v160): dựng y hệt bản cũ (σ = 24, làm mờ thường, hệ số 1).

### 3. Tông phim tối ấm (lần chạy mới)

- `lift` 0,16 → 0,05; `contrast` 0,11 → 0,17; thêm `toneBlacks` −0,10. Ấm và tách màu giữ nguyên.
- Áo khoác đen trên ảnh hoàng hôn: 7,4 → 1,9 (sRGB).

## Tương thích

- Lớp đã lưu không đổi: lớp cứu sáng `smooth` / không có `material`, lớp nét mặt AI phiên bản 1 và lớp tông phim cũ (thông số nằm trong lớp) dựng **trùng từng byte** với v160 (kiểm thử so với bản v160 đóng băng trong `test/fixtures/legacy/`).
- Chỉ lần chạy mới (bấm phong cách cứu sáng, bấm "Làm nét mặt AI") dùng cách mới.
- Không đổi bộ máy Màu, Makeup; không thêm tải mạng; mô hình AI giữ nguyên (không tải lại 86 MB).

## Kiểm tra

- `test/light-recovery-region.test.cjs` (dữ liệu tổng hợp):
  - `region` hợp lệ, tên khác bị từ chối;
  - lớp `smooth`, không có `material`, có giảm nền (`ambientEV`), có đèn ấm: trùng từng byte với v160 ở mọi mức độ/độ sáng/xem nháp;
  - mũ đen được viền sáng: tối hơn ≥0,5 EV so với `smooth`, mặt giữ độ sáng (lệch <0,35 EV), không có viền tối ở mép mũ, nền không đổi;
  - không có vùng da: `region` = `smooth`;
  - lần chạy mới dùng `region`, tông phim có `lift` ≤0,06, `toneBlacks` <0.
- `test/face-ai.test.cjs`:
  - lớp phiên bản 1: bản đồ và ảnh dựng trùng từng byte với v160; bản v160 không đọc nhầm lớp phiên bản 2;
  - phiên bản 2: má, trán giữ độ sáng (lệch <0,08 EV) khi mặt sáng hơn mũ/tóc; mắt, miệng rõ hơn phiên bản 1.
- Thử trong trình duyệt giả lập iPhone 13 với 4 ảnh của người dùng (không đưa vào repository): ảnh hoàng hôn với "Flash phim tối ấm" + "Làm nét mặt AI" (~20 giây); 3 ảnh khác với "AI tự cứu sáng" + "Làm nét mặt AI".

## Giới hạn

- Ảnh gốc mặt chỉ còn rất ít dữ liệu (sương ngược sáng): mặt rõ hơn nhưng không thể giống ảnh mẫu chụp ở khung khác.
- Chi tiết khuôn mặt do AI đoán; nhân 1,5 lần làm rõ hơn nhưng nếu thấy lạ, kéo "Độ nét mặt AI" xuống.
- Vùng da do nhận diện chung của RAY ước lượng: tay hoặc cổ không được nhận là da sẽ sáng ít hơn mặt.
