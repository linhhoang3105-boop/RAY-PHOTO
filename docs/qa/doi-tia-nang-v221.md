# v221 – Dời tia nắng ngay trên ảnh

Yêu cầu: "cho phép tia nắng đc di chuyển".

## Trước đó sai ở đâu

- Chạm vào đâu trên ảnh thì mặt trời **nhảy** tới ngón tay. Kéo ở giữa ảnh không dời được chùm tia, mà ném mặt trời vào giữa ảnh.
- Bấm Áp dụng xong thì không dời được nữa.
- Mỗi khung hình lúc kéo phải tính lại hình tia từ đầu.

## Giờ

| Tay | Kết quả |
| --- | --- |
| Kéo ở bất cứ đâu trên ảnh | Cả chùm tia đi theo tay, giữ nguyên hướng |
| Nắm mặt trời rồi kéo | Dời nguồn nắng, tia tự quay vào ảnh |
| Nắm nút tròn ở đầu tia | Đổi hướng (đủ một vòng) và độ dài |
| Hai ngón | Dời, xoay, mở ra thì tia dài thêm |
| Chạm một cái | Mặt trời tới đó, như v220 |

- **Tia đã Áp dụng vẫn dời được.** Kéo trên ảnh là tia được lấy lại từ lớp đã giữ; nút "Chỉnh lại tia đã áp dụng" mở lại mọi thanh.
  Phần khác của lớp đó giữ nguyên. Tia thuộc lớp của AI Cứu sáng, lớp đang ẩn, hoặc bó trong một vùng mà bước đang chỉnh không cùng
  vùng thì không lấy lại bằng cách này (vẫn sửa được trong Lớp).
- Một lần kéo là một bước hoàn tác, kéo chậm cỡ nào cũng vậy.
- Kéo bắt đầu ngay từ chỗ có dấu ngày cũng được (cả ở Blur). Chạm vào ngày vẫn ẩn ngày.
- Lúc kéo tra bảng thay vì tính lại: 40 ms còn 10 ms mỗi lần dời (Node, máy thử). Thả tay thì vẽ đủ nét, giống v220 từng byte.

## Kiểm tra

- `test/sun-rays.test.cjs`, `test/date-tap.test.cjs`: đủ các kiểu dời, giới hạn, nút luôn trong tầm tay, tia đã áp dụng.
- iPhone 13 giả lập, chạm thật (CDP), hai ảnh, cả hai bản: kết quả đúng bảng trên; dời tia đã áp dụng rồi dời về chỗ cũ thì ảnh khớp từng điểm.
