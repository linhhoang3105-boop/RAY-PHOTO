# v229 · Giới thiệu tính năng ở trang chủ

Yêu cầu: "phần giới thiệu tính năng, ghi rõ 1 chút, chỉnh sáng tối màu phim theo vùng chọn, make up 1 chạm hoặc tự phối, cứu nét cứu cháy sáng, nhuộm tóc uốn thẳng, làm xoăn… liệt kê hết và ấn tượng".

## Trang chủ

- Bốn thẻ lớn có hình minh họa, mô tả và danh sách chi tiết: AI Cứu sáng · Cứu cháy · Cứu nét; Màu phim, sáng tối theo vùng chọn; Makeup một chạm hoặc tự phối; Đổi kiểu tóc ngay trên ảnh.
- "Và còn nhiều nữa": mỗi công cụ còn lại một thẻ có mô tả. Lưới biểu tượng cũ gộp vào đây nên mỗi tính năng chỉ xuất hiện một lần. "Màu của tôi" và "Lưu công thức" mở cùng một bảng nên còn một thẻ "Lưu công thức".
- Chỉnh dáng chỉ hiện ở bản 90 màu, vì bản 25 màu không có công cụ này.
- Hộp "Giới thiệu" ở cuối trang liệt kê lại các tính năng.

## Chỉ ghi điều app có

38 look đếm từ `data-look` trong Makeup Lab; tên kiểu tóc lấy từ `hair-style.js`, `hair-extend.js`, `hair-volume.js`; khung photobooth và 2–6 ảnh lấy từ trang photobooth. `test/feature-intro-v229.test.cjs` giữ các con số này khớp với app. Không nhắc tạo mái và cắt ngắn vì không nằm trong app.

## Hình minh họa

- Hai thẻ đầu dùng ảnh mở đầu có sẵn (`golden-hour.webp`), tối và xám bằng CSS. Đây là hình minh họa, không phải kết quả xuất từ app.
- `assets/features/toc.webp` và `makeup.webp` là tranh vẽ bằng mã. Không dùng ảnh của người dùng.

## Mở đúng chỗ

Bản 90 màu để tóc trong Makeup: thẻ Tóc mở Makeup ở mục Nhuộm tóc, thẻ Makeup mở mục gương mặt. Đã chạm từng thẻ ở cả hai bản, có ảnh và chưa có ảnh.

## v230 · Thẻ Photobooth lớn

Người dùng báo "thiếu mất photobooth rồi": thẻ Photobooth nhỏ nằm gần cuối trang nên không ai thấy. Nay là thẻ lớn thứ năm, chiếm cả hàng ngang, và không còn thẻ nhỏ.
Hình `assets/features/photobooth.webp` ghép từ năm tấm in thật do Photobooth của app dựng, với ảnh có sẵn `golden-hour.webp`.
