# v219 – Lưu ảnh nhanh, sắp xếp lại app, AI Cứu sáng, tiếng Anh

Yêu cầu: "lưu chậm lắm, và phần trình bày còn lộn xộn, với tâm thế là 1 app chuyên nghiệp, chuẩn bị ra mắt thương mại, sắp xếp lại app và AI composer nên để AI cứu sáng, và bổ sung thêm tiếng anh để chọn".

## 1. Lưu ảnh nhanh hơn

Đo trên trình duyệt giả lập iPhone 13 ở máy chủ, ảnh 12 triệu điểm. Ảnh lưu ra giống bản v218 từng byte (so SHA-256).

| Ảnh đang chỉnh | v218 | v219 |
| --- | --- | --- |
| Màu phim | 5,9 giây | 2,8 giây |
| Blur | 9,5 giây | 6,0 giây |
| AI Cứu sáng | 14,1 giây | 8,4 giây |
| Không chỉnh gì | 0,7 giây | 0,7 giây |

- `pixel-kernels.js`: vòng lặp nặng nhất (khử nhiễu, hạt phim, chi tiết, bảng màu phim) chạy bằng WebAssembly; máy không chạy được thì dùng vòng lặp JavaScript cũ, kết quả y hệt.
- `pixel-hold.js`: khi lưu, bước sau dùng thẳng dữ liệu bước trước vừa ghi, không đọc lại canvas.
- Không vẽ lại bản xem trước trong lúc lưu. Lưu lần hai khi ảnh chưa đổi dùng lại tệp đã có.
- Bấm Lưu ảnh là hiện ngay bảng tiến trình, xong hiện ảnh và các nút Lưu vào máy, Chia sẻ, Chỉnh tiếp, Đưa vào Photobooth.

## 2. Sắp xếp lại

- Trang chủ: một ảnh lớn, hai nút chính (Chọn ảnh, Photobooth), ô AI Cứu sáng, lưới công cụ cùng thứ tự với thanh công cụ trong trình chỉnh ảnh, dải màu phim có ảnh mẫu thật do chính app tô màu. Bỏ các khối trùng nhau; `studio.css` giảm từ 49,9 KB còn 31,4 KB.
- Trình chỉnh ảnh (điện thoại): hàng trên còn So sánh và Lớp; Lưu nháp, Ngày, Hủy bước, Xem nhanh nằm trong Lớp; các nút cùng cỡ và cùng bo góc; thông báo hiện trên ảnh, không che công cụ.
- Hai bản (90 màu và 25 màu) giữ nguyên bộ màu và công cụ riêng.

## 3. AI Composer thành AI Cứu sáng

Nút đứng ngay sau Bộ lọc. Mở ra là các kiểu cứu sáng trước, "Lên màu theo ảnh" đứng sau. Công thức và ảnh đã lưu bằng tên cũ vẫn mở được.

## 4. Tiếng Anh

- Chọn ở góc trên trang chủ (VI / EN) hoặc trong menu ⋯ khi đang chỉnh ảnh. Đổi ngay, không tải lại trang, không mất bản đang chỉnh; lần sau app nhớ lựa chọn.
- Mặc định tiếng Việt và không tải thêm gì ngoài một tệp nhỏ. Từ điển (5.487 câu, khoảng 148 KB khi nén) chỉ tải khi chọn English và dùng được khi không có mạng.
- Tên lớp, công thức, bản nháp vẫn lưu bằng tiếng Việt nên đổi ngôn ngữ không làm hỏng dữ liệu cũ.
- Chữ in trên khung giấy của Photobooth giữ tiếng Việt vì đó là thiết kế của khung.

## 5. Kiểm tra

- `test/pixel-kernels.test.cjs`: WebAssembly và JavaScript cho cùng từng byte; chuyển dữ liệu khi lưu chỉ dùng khi an toàn.
- `test/i18n.test.cjs`: mọi câu tiếng Việt, kể cả câu ghép lúc chạy, đều có bản tiếng Anh; đổi qua lại khôi phục đủ chữ; không có mã nào tìm nút bằng nhãn tiếng Việt.
- Chụp mọi màn hình bằng tiếng Anh ở cả hai bản và dò chữ Việt còn sót: chỉ còn tên riêng.
- Sửa thêm: bản đóng gói một tệp (`build-standalone.mjs`) thiếu khoảng 30 tệp từ các bản trước, nay dựng lại được.
