# v170 — AI Composer: kiểu "Tách chủ thể AI" (hậu kỳ 4 bước)

Yêu cầu người dùng: làm thành bộ lọc trong AI Composer, chạy theo thứ tự:
1. tách chủ thể, đổi màu nền và màu người độc lập;
2. làm rõ nét chủ thể;
3. làm rõ mặt, da và đường nét;
4. tô màu chủ thể cho hợp với nền mới phía sau.

## Cách dùng
- Vào **Bộ lọc → AI Composer** và chọn **Tách chủ thể AI** (ngay sau "Độc bản AI").
- Có 4 phương án, mỗi phương án là một màu nền khác nhau: **Nền trong**, **Nền ấm**, **Nền xanh mát**, **Nền trầm**.
- Nút **Phối lại** xoay vòng sang màu nền kế tiếp.
- Mỗi bước là một lớp RAY riêng, chỉnh hoặc tắt riêng được.
- Đèn người & mặt (v168–v169) bật sẵn ở 80 %, kéo thanh đèn để đổi.

## Các lớp của một phương án
| Lớp | Vùng | Làm gì |
|---|---|---|
| Đèn người & mặt | người AI nhận ra | đèn chính lên mặt, đèn tóc, sáng người, da tay chân sạch (bật 80 %) |
| Bước 1 · Màu nền riêng · <tên> | ngoài người | phối màu theo bộ phim Fuji của phương án; nền hạ sáng nhẹ (nhiều hơn khi nền sáng hơn người); giữ vùng sáng; khử mù |
| Bước 1 · Màu người riêng | trong người, trừ mặt | cân ám màu theo điểm trung tính đo trên người (60 %); áo quần rõ màu hơn một chút; mở nhẹ vùng tối |
| Bước 2 · Nét chủ thể | trong người | nét mịn, độ trong, chi tiết cỡ mặt; mức giảm theo nhiễu đo được |
| Bước 3 · Mặt & da N | khung mặt đo được ×1,15, trong người | chi tiết cỡ mặt (mắt, mày, môi), màu da dưới ánh sáng, mở vùng tối trên mặt; mang 40 % màu hòa của Bước 4 |
| Bước 4 · Hòa màu người theo nền | trong người, trừ mặt | người nhận 35 % độ lệch ánh sáng màu giữa nền mới và người, cùng một phần chất màu nền: tách tông 50 %, bão hòa 40 %, tương phản 35 %, đen bạc 50 % |

### Màu ánh sáng của nền
- Màu ánh sáng của nền = ám màu nền gốc (đo trên điểm trung tính) + màu phối của Bước 1.
- Vì vậy tường gốc ấm vẫn làm người ấm lên, kể cả khi bước nền chỉ làm mát nhẹ.
- Trên tường xám trung tính, người đi đúng theo chiều màu phối: ấm theo "Nền ấm", mát theo "Nền xanh mát".

### Mức tự giảm
- Viền người chỉ là ước lượng (không có bản đồ người AI): mọi bước còn một nửa.
- Nhiễu cao: nét giảm còn 35–100 %.
- Không đo được mặt (ví dụ người quay lưng): không có Bước 3, và Bước 1 không cần loại vùng mặt.

## Áp công thức sang ảnh khác
- Công thức đã lưu giữ kiểu `subject-pro`.
- Viền người và các khung mặt được đo lại trên ảnh mới.
- Lớp mặt không mang sang ảnh không có mặt.

## Hiệu năng
- Khi có mặt, đèn là lớp đầu (lớp toàn ảnh), nên trang điểm/chỉnh dáng chỉ dựng 1 lần.
- Khi không có mặt, lớp đầu là Bước 1 nền (lớp theo vùng):
  - bản nền và bản hiệu ứng đều dựng từ cùng ảnh vào rồi trộn, nên trang điểm vẫn chỉ áp một lần;
  - chi phí bằng một chồng lớp người dùng bắt đầu bằng chỉnh vùng.

## Thử trên ảnh
Thử trong app (iPhone 13 giả lập, Playwright) trên:
- ảnh ngồi cỏ của người dùng: 4 phương án;
- ba ảnh mẫu cũ: núi, hoa, biển ngược sáng.

Kết quả:
- Nền khác nhau rõ giữa 4 phương án.
- Mặt được đèn chiếu sáng.
- Bước 3 làm đường nét mặt rõ hơn một chút.
- Ảnh biển ngược sáng không đo chắc được mặt, nên không có Bước 3.

Mặt rất nhỏ hoặc mờ sẵn trong ảnh gốc: dùng nút **Làm nét mặt AI** (GFPGAN) ngay trong Composer sau khi chọn phương án.

## Kiểm tra
- `test/ai-composer-subject-pro.test.cjs`, 5 test:
  1. có trong danh sách kiểu và công thức; thứ tự lớp; vùng in/out; khoảng giá trị; lưu/mở công thức;
  2. 4 màu nền khác nhau; người chỉ nhận một phần màu nền; tường xám theo chiều màu phối; tường ấm làm người ấm hơn; mặt nhận ít màu hơn thân;
  3. cùng seed ra cùng kết quả; Phối lại xoay màu nền;
  4. nét theo nhiễu và độ chắc của viền người;
  5. áp sang ảnh khác: lấy viền người mới; ảnh không có mặt thì không có lớp mặt.
- Các test đếm danh sách kiểu được cập nhật: 13 kiểu hiện trên nút, 14 mã kiểu.
- Toàn bộ `npm test`: 1232 qua, 3 bỏ qua, 0 lỗi.
- `source:check`: động cơ phim giữ nguyên byte (`scriptSHA256 fa217238…`).
- Cache `ray-photo-20261208-v170-subject-pro`.
