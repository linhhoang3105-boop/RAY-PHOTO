# v263 · Makeup: nhận đủ người trong ảnh, không nhận nhầm áo và cây thành mặt

Người dùng gửi ảnh hai người chụp nghiêng: "nhận diện make up chỉ nhận đc mỗi bên phải".

## Lỗi

1. RAY dò mặt nhanh một lượt khi mở ảnh. Ảnh này lượt đó chỉ thấy người bên phải (người bên trái nghiêng hơn 50°, đeo kính màu).
   Makeup lấy lại kết quả đó và dừng luôn, nên lượt quét kỹ của Makeup (vốn thấy cả hai) không chạy. Bấm "Nhận diện" lại cũng lấy đúng kết quả cũ.
2. Tìm thấy khi thử các ảnh khác: lượt quét kỹ đôi khi nhận nhầm hoa văn trên áo, cây dừa, mái nhà mờ, kệ hàng thành một khuôn mặt.

## Sửa (`source/makeup-lab/lab.js`)

- `collectFaceLandmarks()`: trước khi dùng lại mặt RAY đã dò, bộ định vị soi lại cả ảnh. Chỗ nào có mặt mà chưa có mốc thì soi gần riêng chỗ đó.
  Không thiếu ai thì dùng lại như cũ.
- Bấm nhận diện lại khi đã có mặt: quét đủ từ đầu, không lấy lại kết quả cũ.
- `dropSkinlessFaces()`: có từ hai mặt trở lên thì xem trong viền từng mặt có da không (mô hình tách da sẵn có của Makeup). Dưới 12% da là
  nhận nhầm và bị bỏ. Không bỏ gì khi chỉ có một mặt, khi không mặt nào chắc, hoặc khi mô hình chưa tải được.

## Đã thử

- Ảnh của người dùng trong app thật (khổ iPhone): trước 1 người, sau 2 người; đánh makeup cho cả hai, son và phấn vào đúng chỗ trên mặt nghiêng đeo kính.
- 38 ảnh thật (không lưu trong kho mã): mặt thật nào cũng giữ nguyên, kể cả ảnh nhóm 9 người, mặt ngược sáng đen và mặt bị tóc che nửa.
  Mặt thật có từ 45% da trong viền; mặt nhận nhầm đều 0%. Bỏ đúng 6 mặt nhận nhầm ở 5 ảnh.
- Thời gian: ảnh một người gần như không đổi; ảnh từ hai người lâu thêm khoảng 0,3 đến 1,2 giây trên máy thử.
- `test/makeup-hai-mat-v263.test.cjs`.

## Giới hạn

- Hoa hồng nhạt giống màu da (một ảnh thử) vẫn bị nhận thành một mặt thừa, như trước.
- Ngón tay chạm vào mặt: lớp mịn da vẫn có thể ăn lên đầu ngón tay làm mờ mép, như trước.
- Chỉ sửa trong Makeup; các công cụ khác vẫn dùng lượt dò nhanh của RAY.
