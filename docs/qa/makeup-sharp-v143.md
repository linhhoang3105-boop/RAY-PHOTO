# Makeup nét theo màn hình, làm mịn da nhanh hơn — v143

## Phản hồi

"Vào Makeup toàn bị vỡ ảnh, các thao tác vẫn chậm." Kèm ảnh chụp Makeup V5.90 trên iPhone.

## Nguyên nhân vỡ ảnh

1. **Khung xem của Lab dựng nhỏ hơn màn hình.**
   - Khung "ổn định" trên điện thoại: 960 px. Canvas ảnh: 1050 px.
   - Màn iPhone cần khoảng 1170 (ảnh ngang) đến 1280+ (ảnh dọc) điểm ảnh, nên ảnh bị phóng 1,2–1,3 lần.
   - Khi đang kéo thanh: 420 px, phóng gần 3 lần.
2. **Khung Lab đo nhầm kích thước màn hình.**
   - Lúc nhận ảnh, hộp Makeup chưa mở nên khung Lab chỉ 300×150; app tính ra cỡ nhỏ nhất.
   - Sửa cỡ tối đa thôi thì không thay đổi gì.
3. **Ảnh đã chỉnh RAY gửi sang Lab cũng chỉ 960 px** trên điện thoại.

## Sửa

- **`source/makeup-lab/integration.js`:**
  - `rayViewWidth` lấy bề rộng của trang RAY (cùng nguồn) hoặc màn hình khi khung Lab chưa có kích thước.
  - `rayIsMobile` dùng bề rộng đó.
  - `rayMobileCap(min, w, h)`: ảnh ngang theo bề rộng màn hình × DPR (iPhone 13: 1170); ảnh dọc theo 62% chiều cao màn hình × DPR. Trần 1280.
- **Canvas ảnh** (`integration.js` và nhánh tải ảnh trong `lab.js`): dùng `rayMobileCap(1050, …)` thay cho 1050 cố định.
- **`source/makeup-lab/preview.js`:**
  - Khung ổn định trên điện thoại dùng `rayMobileCap(960, …)`.
  - Khung lúc đang kéo giữ 420 px để kéo vẫn nhẹ; thả tay là dựng lại đúng độ nét màn hình.
- **`makeup-lab-editor.js`:** ảnh đã chỉnh của RAY gửi sang Lab dựng ở 1280 px trên mọi máy (trước: 960 trên điện thoại).

## Tăng tốc (thuật toán trang điểm V5.90 giữ nguyên)

- **`v41AgeBoxBlur`, `skinFinishBlur`** (hai bước làm mịn/làm sáng da tốn nhất):
  - Lượt dọc đi theo hàng, mỗi cột giữ tổng riêng (`rayBoxColumns`); truy cập bộ nhớ liên tiếp.
  - Mỗi cột cộng/trừ đúng các số theo đúng thứ tự như V5.90, nên kết quả trùng từng bit.
  - Nhanh hơn ~1,7 lần (ảnh 820×820: 11,3 → 6,6 ms).
- **`startup.js`:** canvas 2D tạm của Lab mặc định `willReadFrequently`, để trình duyệt giữ điểm ảnh trong bộ nhớ thường, không phải đọc ngược từ GPU mỗi lần. Canvas hiển thị giữ như cũ.

## Đo

Trình duyệt giả lập iPhone 13 (DPR 3), ảnh chân dung 1179×1769, AI tự make → Tự động:

| | v142 | v143 |
|---|---|---|
| Canvas ảnh Lab | 700×1050 | 853×1280 |
| Khung ổn định | 640×960 | 853×1280 (1,8 lần số điểm) |
| Một khung lúc đang kéo (420 px) | ~0,19 giây | ~0,19 giây |
| Một khung ổn định | ~0,31 giây | ~0,36 giây |

- Thời gian xử lý mỗi điểm ảnh nhanh hơn ~35%, nên khung nét gấp 1,8 lần số điểm chỉ thêm ~15% thời gian.
- Ảnh trong Makeup hết nhòe: sợi tóc, len áo, vân gỗ rõ.

## Kiểm chứng

- `test/makeup-lab-preview.test.cjs`, 3 bài mới:
  - Cỡ khung theo màn 3x, kể cả khi khung Lab chưa có kích thước.
  - Hai hàm làm mờ trùng từng bit với bản V5.90 gốc (`reference-V5.90.html`).
  - Ảnh đã chỉnh gửi sang ở 1280 px; canvas tạm có `willReadFrequently`.
- Chưa thử trên iPhone thật. Tốc độ `willReadFrequently` không đo được trong trình duyệt thử (vẽ bằng phần mềm); trên iPhone (vẽ bằng GPU) đây là chỗ đọc điểm ảnh tốn nhất.
