# v236 – Da hồng hào, và chỗ chỉnh đèn cho cả người dễ thấy

Ba yêu cầu sau v235: thêm nút trả da hồng hào sau khi cứu sáng mà không mất nét; cho biết chỉnh sáng cả người ở đâu; màu phim
tự mở sáng mặt thì chỉnh flash mặt ở đâu.

## Đặt ở đâu

| Việc | Chỗ |
|---|---|
| Sáng cả người, Flash mặt, ✦ Da hồng hào, Sắc đèn | AI Cứu sáng: một hàng bốn nút ngay dưới "Cứu sáng", mỗi nút ghi mức đang dùng, bấm nút nào thì thanh của nút đó hiện ngay dưới. Trước đây thanh nằm khuất dưới mép màn hình hoặc trong Nâng cao |
| Sáng mặt & người, ✦ Da hồng hào cho màu phim | Tab Bộ lọc: nút "Mặt & da" cạnh Toàn ảnh / Trong vùng / Ngoài vùng. Hai thanh thay chỗ hàng nhóm màu, dãy màu vẫn bấm được, khung ảnh không đổi cỡ |
| Hai thanh đó | Có thêm trong Điều chỉnh › Chất phim |

## Cách tính

- `RayRosySkinCore` (khóa `rosySkin`, 0–1, mặc định 0). Màu da đo theo mảng lớn rồi dời về sắc hồng đào khỏe; phần khác nhau
  giữa các điểm gần nhau được giữ nên mắt, mày, môi, nếp da còn đủ. Độ sáng chỉ đi theo một đường cong trơn: phần da xỉn
  trong lên một chút, chỗ đậm và chỗ sáng đứng yên.
- Độ đậm của sắc hồng giảm dần khi da sáng lên. Bản nháp đầu dùng một độ đậm cho mọi độ sáng: da tối đẹp nhưng da đã sáng
  ngả cam.
- Trong khuôn mặt, trừ môi và mắt, mảng đỏ hoặc cam do đèn, ghế hắt vào được làm dịu.
- Ảnh đen trắng, một màu: không thêm màu. Áo, tóc, nền không đổi.
- `rescueFace` (−1…1, mặc định 0). Sang phải: `RayPersonRescueCore.flash`, nâng phơi sáng đều cho người, da nhận đủ, áo 55 %,
  tóc 25 %, chỗ gần trắng cuộn lại nên không cháy. Dùng được cả khi không chọn màu phim. Sang trái: bớt phần đèn RAY tự
  chiếu vào người, nền giữ nguyên.
- Mức hồng là của người dùng, không thuộc kết quả AI: đổi kiểu AI không mất. "Giữ xem trước/sau" cho thấy ảnh trước cả khi đã
  bật hồng. "Đóng" hoặc "Hủy thay đổi" trả về mức lúc mở bảng.

## Bản nháp bị loại

- Đèn mặt mạnh thêm bằng đèn cứu tối cũ: mặt phẳng, mờ, viền đỏ quanh tóc.
- Một độ đậm hồng cho mọi màu da: ra da cam. Bản giảm quá tay: da sáng nhìn còn nhạt.

## Giữ nguyên

- Mức 0 của cả hai khóa: đúng từng điểm ảnh như v235. Công thức, lớp, bản nháp cũ không đổi.
- Màu của bộ 25 và bộ 90 không đổi.

## Đã thử

- Sáu ảnh thật: khán phòng tối, sương núi, phòng thiếu sáng, chân dung đủ sáng, ngoài trời, quán ám khói. Mỗi ảnh thử với màu
  phim và một kiểu AI. Màn 320, 390 và 1280 điểm, tiếng Việt và tiếng Anh.
- Hoàn tác từng bước. Lưu ngay khi máy còn đang tìm vùng da: ảnh lưu giống ảnh xem trước.

## Giới hạn

- Bàn tay giơ lên trong ảnh khán phòng không được nhận ra là da nên giữ màu cũ.
- Ảnh khán phòng là bản cắt từ ảnh chụp màn hình, mặt chỉ rộng khoảng 110 điểm ảnh.
- Chưa thử trên iPhone thật, mới trên trình duyệt giả lập iPhone.
- Ảnh AI thấy người đã đủ sáng thì ba nút đèn ẩn đi; muốn sáng thêm dùng "Mặt & da" ở tab Bộ lọc.
