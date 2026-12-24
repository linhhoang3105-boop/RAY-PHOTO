# v226 – Cứu cháy sáng

Yêu cầu: một nút tự kéo lại chỗ da, áo trắng, trời bị cháy; chạy đầu tiên trên ảnh gốc; ảnh không cháy giữ nguyên; không bịa chi tiết.

## Nằm ở đâu

- `dist/darkroom/highlight-core.js`: đo và tính, không đụng tới giao diện. `highlight-worker.js`: chạy phần đó ngoài luồng giao diện.
  `highlight-rescue.js`: nút, thanh 0–100, "Xem vùng cháy", giữ xem trước/sau, và chỗ nối.
- Nối bằng cách bọc ngoài cùng hàm `render(target, src)`: ảnh gốc → **Cứu cháy sáng** → cứu nét → xóa người, thay nền → trang điểm → lớp sáng →
  màu phim, nắng, glow. Các bước cũ không đổi. Phiên và nháp chỉ giữ `burn: {amount}`; bản đồ đo lại từ ảnh.

## Cách làm

- Cháy hẳn: cả ba kênh ≥ 250. Cháy một phần: một hoặc hai kênh ≥ 250. Sắp cháy: từ khoảng 235. Đèn, mặt trời, đốm phản chiếu, khung giấy và mắt không tính.
- Ảnh không có gì cháy thì dừng ở lượt xem điểm ảnh đầu tiên, không cần nhận diện, và trả lại đúng tấm ảnh.
- Tính bằng số thực trong không gian tuyến tính, đổi về sRGB ở bước cuối kèm dithering. Kênh mất lấy theo tỉ lệ màu của da/vùng lân cận chưa cháy.
  Phần nền sáng (lọc giữ biên) được nén bằng đường cong mềm luôn tăng, chi tiết giữ nguyên. Chỗ cháy hẳn chỉ lan nhẹ màu từ viền và thêm hạt.
- Bản đồ nhỏ (≤ 480 điểm) dùng chung cho bản xem trước và bản lưu, nên hai bản cùng một công thức. Ảnh lớn đi từng dải 512 hàng trong worker.

## Đo trên app (iPhone 13 giả lập, bản lưu PNG cỡ gốc)

Cháy hẳn / cháy một phần, % cả tấm ảnh, tính luôn đèn, mặt trời và khung giấy:

| Loại ảnh | Trước | Sau | Mức tự chọn | Điểm ngoài mặt nạ bị đổi |
|---|---|---|---|---|
| Mặt cháy (ảnh bà gửi) | 0,005 / 0,863 | 0 / 0 | 79 | 0 |
| Áo trắng, nắng gắt | 1,614 / 1,231 | 0,100 / 0,091 | 77 | 0 |
| Áo trắng bên hồ | 0,257 / 1,248 | 0,115 / 0,496 | 71 | 0 |
| Trời, mây cháy | 4,951 / 1,211 | 0,281 / 0,144 | 82 | 0 |
| Hoàng hôn (mặt trời giữ nguyên) | 0,020 / 2,281 | 0,018 / 1,712 | 58 | 0 |
| Đèn đêm (ảnh dựng, đèn giữ nguyên) | 0,249 / 0,246 | 0,227 / 0,022 | 59 | 0 |
| High-key (ảnh ghép nền trắng) | 26,557 / 10,675 | 0 / 0 | 82 | 0 |
| Trời cháy nặng (ảnh tăng sáng 1,1 EV) | 9,643 / 26,342 | 0,111 / 1,442 | 81 | 0 |
| Thang máy kim loại | 3,601 / 1,421 | 0,175 / 0,196 | 82 | 0 |
| Không cháy (2 ảnh) | 0 / 0,002 và 0 / 0 | y như cũ 100% | – | 0 |

- Bản lưu khớp phép tính trực tiếp trên ảnh gốc từng điểm (lệch 0). Bản xem trước so với bản lưu thu nhỏ: lệch trung bình 0,01–0,26/255, tối đa 12/255 ở vài mép rất gắt
  (bản chưa cứu cũng lệch tới 6/255 vì hai cách thu nhỏ khác nhau).
- Kéo thanh: 17 ms mỗi khung, không có việc nào giữ trang quá 50 ms. Bấm nút lần đầu 2–5 giây (tải AI nhận diện), ảnh không cháy 0,1–0,2 giây.
- Hoàn tác, làm lại, mức 0, giữ xem trước, mở lại nháp, xoay, lật, cắt, xóa người, màu phim, AI Cứu sáng chồng lên: đúng.

## Còn hạn chế

- Chỗ cháy hẳn không còn dữ liệu nên chỉ dịu lại, không hiện thêm chi tiết.
- Mảng phản chiếu kim loại lớn không được nhận là "đốm phản chiếu" nên cũng dịu nhẹ từ 255 xuống khoảng 245.
- Ảnh đèn đêm và high-key là ảnh dựng vì chưa có ảnh thật. Chưa thử trên iPhone thật.
- Bước này chỉ sửa cháy có sẵn trong ảnh gốc. Màu phim hoặc kéo sáng quá tay sau đó vẫn có thể làm cháy lại.
