# Dựng 16 lớp AI Composer nhanh gấp khoảng 2 lần — v134

## Yêu cầu

"Tối ưu tiếp phần dựng 16 lớp AI Composer cho đỡ lag."

## Đo trước khi sửa

Đo trên Chromium, khung điện thoại 430×900, ảnh 1206×1809, kiểu Độc bản AI (16 lớp). Mỗi lần đổi phương án hay cường độ, RAY dựng lại cả 16 lớp hai lần: một bản nháp 533×800 để thấy ngay, rồi một bản nét 659×988.

Hồ sơ CPU cho thấy khoảng **42% thời gian** nằm ở mặt nạ vùng của các lớp (trời, mây, cây, đất, chủ thể, mặt):

- Mỗi lần dựng, Composer sao chép thông số lớp. Bộ nhớ mặt nạ cũ nhận ra mặt nạ theo **đúng đối tượng mảng nét**, và chỉ giữ 3 mặt nạ. Vì vậy cùng một vùng bị vẽ lại và làm mềm lại mỗi lần: **38 lần dựng mặt nạ cho một lần đổi cường độ**, trong khi chỉ có 9 vùng khác nhau. Riêng vùng chủ thể bị dựng 8 lần ở mỗi cỡ ảnh.
- Hàm làm mềm (3 lượt hộp × 2 chiều) gọi hàm phụ cho từng điểm, tạo mảng mới mỗi lượt, và đọc theo cột ở chiều dọc.
- Phần trộn vùng tính lại độ phủ cho từng điểm ảnh qua nhiều hàm lồng nhau, đọc và ghi lại cả những dải ảnh nằm trọn trong vùng, và tạo một mảng con cho mỗi điểm nằm ngoài vùng.
- Mỗi lớp AI mang theo bản tóm tắt phân tích ảnh (~80 KB). Khóa bộ nhớ của các lớp và các phép so trạng thái của Composer phải chuyển cả 1,9 MB này thành chuỗi nhiều lần.

## Sửa (công thức màu và điểm ảnh giữ nguyên)

- `region-paint-core.js`:
  - **Nhớ mặt nạ theo nội dung:** khóa gồm nét vẽ, cỡ ảnh và độ mềm. Bản sao của cùng một vùng dùng lại mặt nạ đã có. Bộ nhớ chỉ giữ khung chứa phần khác 0 của mặt nạ (thường ~30% ảnh), tối đa 4 triệu điểm (~16 MB). Vài mặt nạ dùng gần nhất được giữ nguyên dạng đầy đủ. Đường vẽ tay từng nét (dựng nối tiếp) giữ như cũ.
  - **Làm mềm nhanh hơn:** dùng hai bộ đệm cố định, chiều dọc đi theo hàng với một tổng chạy cho mỗi cột. Phép tính và thứ tự cộng giữ nguyên, nên kết quả **trùng từng bit** với bản cũ.
  - Thêm `sampler(mask, W, H)` cho độ phủ: tính trước vị trí lấy mẫu theo cột, và `rows()` đọc cả hàng. Kết quả bằng đúng `mask.at((x+.5)/W,(y+.5)/H)`.
- `adjust-scope-core.js`:
  - Độ phủ của lớp (kể cả nhiều vùng lồng nhau) đọc theo hàng.
  - Khi trộn, dải ảnh nằm trọn trong vùng được giữ nguyên, không đọc và ghi lại. Dải nằm trọn ngoài vùng lấy thẳng ảnh nền, không đọc ảnh đã chỉnh.
  - Vòng trộn không còn gọi hàm hay tạo mảng con cho từng điểm. Công thức trộn giữ nguyên.
- `effect-layers.js`: khóa bộ nhớ của các lớp chỉ gồm những gì lượt dựng đọc (bật/tắt, thông số, vùng tiêu điểm, nắng, vệt sáng). Tên lớp và siêu dữ liệu công thức AI không đổi điểm ảnh nên không còn nằm trong khóa.
- `ai-composer-runtime.js` + `ai-composer-ui.js`: khi chỉ cần so trạng thái, Composer đọc qua `peek()` (không sao chép). Kết quả chuỗi giống hệt `capture()`. Các chỗ cần bản sao để hoàn tác vẫn dùng `capture()`.

## Kết quả

CPU (tổng tác vụ dài trên luồng chính) cho mỗi lần đổi, trung bình 3 lần đo. Ảnh cuối trên khung xem trước so bằng SHA-256 và **trùng khớp từng điểm ảnh** giữa bản cũ và bản mới ở cả ba ảnh.

| Ảnh | Đổi phương án | Đổi cường độ |
|---|---|---|
| Ảnh dọc 1206×1809 | 4,56 s → **2,27 s** | 4,40 s → **2,09 s** |
| Ảnh dọc thứ hai | 2,90 s → **1,73 s** | 2,89 s → **1,73 s** |
| Ảnh phim ngang (hoàng hôn) | 2,75 s → **1,46 s** | 2,77 s → **1,40 s** |

Trên ảnh đầu, sau khi sửa:

- Mặt nạ vùng: 38 lần dựng (~2 s) → 0 lần khi đổi cường độ; lần đầu ở mỗi cỡ ảnh nhanh hơn khoảng 1,7 lần.
- Phần trộn vùng không còn nằm trong nhóm tốn nhất.
- Thời gian còn lại chủ yếu là chính các hiệu ứng của 16 lớp: engine dựng ảnh gốc, Tone, Đèn bù/Chi tiết, đọc/ghi điểm ảnh. Các phần này không đổi để giữ nguyên màu.

## Kiểm chứng

- `test/composer-render-speed.test.cjs` (5 bài):
  - Mặt nạ trùng từng bit với cách làm mềm cũ trên 40 tổ hợp ngẫu nhiên. Bản sao nét vẽ dùng lại mặt nạ đã có.
  - Bộ nhớ chỉ giữ khung khác 0 và không vượt ngân sách. Mặt nạ bị loại được dựng lại y hệt.
  - Đọc theo hàng bằng đúng đọc từng điểm, kể cả vùng lồng nhau, vùng trống, điểm lẻ và điểm ngoài ảnh.
  - Trộn bằng đúng công thức cũ, cả ảnh có điểm trong suốt. Dải trong vùng không bị đọc; dải ngoài vùng không đọc ảnh đã chỉnh.
  - Composer dùng `peek()`: ít bản sao hơn, kết quả giống hệt, vẫn nhận ra chỉnh sửa từ bên ngoài.
- So khớp riêng (không đưa vào repo): 21 triệu giá trị mặt nạ, 18 triệu giá trị độ phủ và 1,7 triệu điểm trộn giữa bản cũ và bản mới đều trùng.
- Mã băm điểm ảnh đóng băng của `ai-composer-severe` vẫn khớp.
- Chưa thử trên iPhone/Android thật. Điện thoại chậm hơn máy đo nhiều lần, nhưng tỉ lệ giảm sẽ tương tự vì phần bỏ đi là việc tính toán thuần.
