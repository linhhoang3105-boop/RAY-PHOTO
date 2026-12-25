# Rà giao diện và luồng dùng (v243)

Chạy Chromium giả lập iPhone 13, 320×568, 375×667, Pixel 7, màn ngang và máy tính; bản 25 màu và 90 màu; tiếng Việt và tiếng Anh.
Mỗi màn đo: tràn mép, nút bị che, nút nhỏ, chữ bị cắt, chữ dưới 10px, lỗi trang, tệp không tải được.

## Đã sửa

- Ảnh cao: **Hoàn tác, So sánh, Lớp** không bấm được trong Xóa người và Vẽ, vì lớp nhận chạm nằm trên các nút.
- Thay nền: chọn ô màu hay ảnh nền khi chưa tách người thì ảnh đứng im. Nay AI tự tách luôn.
- Vẽ: hàng nút bị cắt ở mép phải, có một ô chọn trống.
- Tạo sticker trên điện thoại: ảnh chỉ còn một ô nhỏ. Nay ảnh to gấp đôi, bốn nút lưu nằm một hàng, nút Hoàn tác vẫn thấy ngay.
- Hộp Lưu ảnh: hàng nút cuối bị cụt trên máy thấp và khi xoay ngang.
- Tên màu phim bị cắt, thông báo trong Makeup bị cắt, "Chuyển động" gãy giữa chữ ở máy nhỏ.
- Nút tư vấn trong Makeup mỗi nút chiếm cả hàng. Nay xếp cạnh nhau.
- Chữ 6–9px nâng lên 10px; nút đóng, nút xóa, ô màu, nút tìm to hơn.
- Tiếng Anh: lời khuyên theo ánh sáng còn lẫn tiếng Việt.

## Luồng đã chạy

Màu phim → hoàn tác → làm lại → xoay → chỉnh → lưu → mở lại nháp (từng điểm ảnh giống hệt); nhuộm tóc; Makeup; xóa người; vẽ; chữ;
Blur; Nắng; thay nền; ghép ảnh; AI Cứu sáng; Photobooth 4 ô; video đổi màu, Blur và lưu.

## Giới hạn

Chưa thử trên iPhone hay điện thoại Android thật. Chromium giả lập không đọc được MP4/H.264 nên video thử bằng WebM.
