# v252 · Sắc độ theo đúng màu phim, vùng riêng cho Sắc độ, bản 25 màu ra màn hình chính

## 1. Màu nào cũ đi theo màu đó

Người dùng định nghĩa: **Cường độ** là màu đó đậm hay nhạt; **Sắc độ** là vẫn màu đó nhưng đổi không khí, từ mới về cũ, từ vui thành hoài cổ,
mang màu sắc của màu đó. Ở v251, lớp ngà chung phủ lên mọi màu nên kéo tới 100 thì 25 màu trông giống nhau dần.

Nay thanh Sắc độ đo sắc riêng của màu phim trên một dải xám nhỏ (khoảng 1 ms, nhớ lại theo thông số), tách nó khỏi màu của cảnh:

- màu của cảnh cũ đi như trước (đỏ tươi thành đỏ đô, lá ngả rêu bạc, lam thành lơ);
- sắc riêng của phim đậm lên theo tuổi thay vì bị phủ ngà: Cinestill ngả lam, Fuji ngả lục, Portra và Vàng hoài cổ ngả hổ phách,
  Pastel hồng ngả hồng; Đen trắng vẫn ngả ngà;
- đỏ giữ lại nhiều sắc hơn (đỏ đô, không ra nâu); phim lục không kéo da ngả xanh.

Đo trên hai ảnh thật, 25 màu, khoảng cách trung bình giữa các màu (OKLab ×100):

| Ảnh | Sắc độ 0 | v251 mức 100 | v252 mức 50 | v252 mức 100 |
| --- | --- | --- | --- | --- |
| Áo dài, tường hoa | 5,46 | 4,65 | 5,67 | 5,80 |
| Phố, xe đỏ | 5,24 | 4,37 | 5,50 | 5,66 |

Kéo Sắc độ thì các màu không còn xích lại gần nhau. Đã xem mặt phóng to ở ba ảnh, sáu màu.

Khóa mới `raySacDoPhim` (0/1) do thanh kéo tự đặt. Công thức, bản nháp cũ không có khóa này nên ra đúng như v251.

## 2. Trong vùng / Ngoài vùng chỉ cho Sắc độ

Trước đây vùng luôn ôm cả lớp: chọn Trong vùng là màu phim cũng rút vào trong, phần ngoài về ảnh gốc, nên Sắc độ như không có tác dụng.

- Đang mở thanh Sắc độ mà bấm Trong vùng, Ngoài vùng hoặc Vẽ vùng thì vùng chỉ dành cho Sắc độ; màu phim vẫn ở cả ảnh. Nhãn trên ảnh ghi
  "Sắc độ trong vùng".
- Nút **Chỉ Sắc độ** cạnh Ngoài vùng: tắt đi thì vùng ôm cả màu phim như trước.
- Mở thanh khác (Cường độ, Sáng mặt…) rồi mới chọn vùng thì vẫn như trước: vùng ôm cả lớp.
- Điều chỉnh, Nắng, Blur coi như Toàn ảnh.

Đo ở độ phân giải xem trước, Sắc độ 100: phần không được chọn trùng màu phim từng điểm ảnh (0,000), phần được chọn trùng Sắc độ cả ảnh
(0,000); công thức lưu rồi mở lại và sau khi Áp dụng cũng trùng (0,000). Khóa `adjustRegionShade` (0/1, mặc định 0).

## 3. Bản 25 màu ngoài màn hình chính

`dist/index.html` ghi sẵn manifest của bản 90 màu, bản 25 màu đổi thẻ đó bằng JavaScript (v132). Trên iPhone của người dùng, biểu tượng thêm từ
bản 25 vẫn mở 90 màu; nguyên nhân hợp lý nhất là iPhone đọc thẻ trong HTML tĩnh.

- Bản 25 màu có trang chủ riêng `dist/gon.html` (dựng từ `dist/index.html` bằng `scripts/build-gon-page.mjs`, có `--check`), ghi sẵn manifest,
  tên "RAY Gọn màu" và tiêu đề. Trang này luôn là 25 màu, kể cả khi app mới mở chưa có gì trong bộ nhớ phiên, và mở được khi mất mạng.
- `gon-mau/` và link cũ `dist/?bo-loc=gon` chuyển tới trang đó. Link 90 màu giữ nguyên.
- Biểu tượng cũ không tự đổi: phải xóa rồi thêm lại từ `gon-mau/`.
- Đã thử bằng Chromium giả lập iPhone. **Chưa thử được trên iPhone thật.**
