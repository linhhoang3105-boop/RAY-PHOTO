# v214 – Blur kiểu Instagram

Yêu cầu: "tạo hiệu ứng blur như trên instagram". Làm thành mục **Blur** trong Điều chỉnh (chip thứ ba, sau "Cơ bản"), có ở cả
bản 90 màu và bản 25 màu. Tất cả chạy trên máy, không gọi API.

## Năm kiểu

| Kiểu | Giống gì | Cách làm |
|---|---|---|
| Xóa phông | Chế độ chân dung | Người (cả tóc, túi, bó hoa) nét, nền mờ kiểu ống kính. Thấy chân thì cỏ, đường ở chân vẫn nét rồi mờ dần ra xa |
| Vòng tròn | Tilt Shift – Radial | Nét trong vòng, mờ ngoài vòng; tự đặt vào khuôn mặt |
| Dải ngang | Tilt Shift – Linear | Nét trong dải, mờ trên và dưới; nghiêng được |
| Lướt | Ảnh lia máy | Nền kéo vệt theo một hướng, người đứng yên |
| Mờ ảo | Lớp mềm sáng | Cả ảnh dịu đi, chỗ sáng tỏa nhẹ, nét vẽ vẫn còn |

Vòng tròn và Dải ngang: chạm hoặc kéo trên ảnh để dời chỗ nét, chụm hai ngón để đổi cỡ và nghiêng dải.
Thanh kéo: Độ mờ, Cỡ vùng nét, Mềm viền, Nghiêng dải / Hướng vệt, Đốm sáng.

## Cách tính

- Nền được vá phía sau người trước khi làm mờ, nên màu áo không loang ra nền.
- Độ mờ là hình đĩa (như khẩu độ tròn), tính trong ánh sáng tuyến tính; chỉ đèn nhỏ, rất sáng mới nở thành đốm.
- Vùng người: nhận diện có sẵn của RAY (người, tóc, dáng), rồi khoanh kỹ bằng bộ khoanh vật của công cụ Xóa người.
- Blur chạy sau các đèn và trước màu phim: hạt phim phủ đều cả ảnh.
- Lưu ảnh khi còn đang tìm người: RAY đợi tìm xong rồi mới dựng ảnh.
- Viền trắng của ảnh scan được giữ nguyên; mép vàng, đỏ của viền scan không bị kéo thành vạch trong nền mờ.
- Độ mờ 0: không đọc, không đổi điểm ảnh nào.

## Đã thử

- 9 ảnh thật (tay giơ che nắng, bó hoa, tóc bay, ngồi trên cỏ, bờ hồ, biển ngược sáng, trong nhà, cặp cưới đứng xa) và một
  ảnh cảnh không có người.
- Trên khung điện thoại: bật cả năm kiểu, kéo, chạm, hoàn tác, Áp dụng thành lớp, xoay ảnh, khôi phục phiên, bấm Lưu khi còn
  đang tìm người. Ảnh lưu khớp với xem trước.
- Bộ 90 màu trên một ảnh thật: giống v213 từng điểm ảnh.

## Còn giới hạn

Ba mục đầu đã xử lý ở [v215](blur-video-v215.md).

- Lần đầu trên một ảnh phải tìm người, vài giây trên máy thử; các lần sau có ngay.
- Vật nhỏ cầm tay khi người đứng rất xa (bó hoa trong ảnh cặp cưới) có thể bị mờ theo nền.
- Chỉ dùng cho ảnh, chưa có cho video.
- Chưa chạy trên iPhone thật; chạm, kéo, chụm hai ngón mới thử bằng cảm ứng giả lập trong Chromium.

Test: `test/lens-blur.test.cjs`.
