# v215 – Blur: hiện nhanh hơn, giữ nét đồ cầm tay ở xa, dùng được cho video

Yêu cầu: "xử lý nốt mấy phần còn hạn chế" của [v214](blur-instagram-v214.md). Tất cả vẫn chạy trên máy, không gọi API.

## 1. Lần đầu bấm Xóa phông

Trước: chờ tìm người xong (khoảng 7 giây trên máy thử) ảnh mới mờ. Nay có hai bước:

1. Mô hình nhỏ (250 KB, có sẵn trong app, dùng được khi mất mạng) tìm người và làm mờ nền ngay: 0,6–2,9 giây trên máy thử.
2. Nhận diện đầy đủ chạy tiếp (dòng "Đang làm nét viền người và đồ cầm tay…") rồi tự thay bản tạm.

Bấm Lưu giữa chừng: vẫn đợi bước 2, ảnh lưu luôn là bản đầy đủ. Bước 2 không chạy được trên máy đó: giữ bản tạm.

## 2. Người đứng xa, đồ cầm tay

Người nhỏ trong khung thì phần nhận diện nhìn kỹ một vùng cắt quanh người. Bàn tay nào vươn ra ngoài thân được hỏi riêng "đang cầm gì";
chỉ nhận vật chạm vào người, nhỏ và không dính ra nền. Bó hoa trong ảnh cặp cưới giờ nét trọn.

## 3. Video

- Cả năm kiểu dùng được khi mở video: xem khi dừng, khi phát và khi xuất. Card đồ họa vẽ (WebGL2).
- Xóa phông, Lướt: tìm người ở từng khung. Khung nào được hiện hoặc ghi vào file cũng chờ đúng viền của khung đó, nên viền không
  chạy sau người.
- Người khuất trong tích tắc: giữ viền cũ 0,4 giây. Đi hẳn khỏi khung: cả khung là nền mờ và có dòng báo.
- Khung công cụ cao thêm khi mở video. Trước đây chỗ chứa thanh kéo chỉ còn 25 px trên điện thoại, gần như không bấm được; nay rộng
  bằng lúc chỉnh ảnh (105 px). Phần này áp dụng cho mọi công cụ của video, không riêng Blur.

## Đã thử

- 8 ảnh thật: bản tạm và bản đầy đủ; lưu khi đang tìm, thêm lớp, xoay ảnh, hoàn tác, khôi phục phiên, chụm hai ngón.
- Video 6 giây ghép từ ba ảnh thật (có chuyển cảnh, phóng dần): khung dừng, phát, xuất file, chạm đặt vòng nét, đổi kiểu,
  chuyển từ video về ảnh.
- WebKitGTK 2.52 (cùng họ với Safari): bản tạm của ảnh và blur video vẽ đúng. Nhận diện đầy đủ không mở được trong bản WebKit
  này nên phần đó mới thử bằng Chromium.

## Còn giới hạn

- Chưa chạy trên iPhone thật. Tốc độ phát, tốc độ xuất và độ nóng máy chưa đo được; máy thử không có card đồ họa.
- Video: đồ nhỏ cầm tay khi người đứng xa có lúc bị mờ, vì mô hình nhanh chỉ thấy lờ mờ. Trên ảnh thì không.
- Video: viền tóc, áo lông kém mịn hơn ảnh một chút.

Test: `test/lens-blur-video.test.cjs`, `test/lens-blur.test.cjs`.
