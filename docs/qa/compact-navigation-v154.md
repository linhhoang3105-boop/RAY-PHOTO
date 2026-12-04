# Khắc phục thanh điều hướng chiếm hết bảng chỉnh — v154

Ảnh Safari người dùng gửi sau v153 cho thấy hàng truy cập Makeup và thanh điều hướng dưới cùng giãn cao, làm ảnh nhỏ và phần chỉnh gần như biến mất. Kiểm tra trước đó chỉ tập trung tràn chữ và màn hình cao, chưa đủ kiểm tra ngân sách chiều cao của màn hình điện thoại ngắn.

## Thay đổi

- Ấn định đồng thời chiều cao container, flex basis, hàng grid và nút: hàng truy cập 49 px (nút 40 px); thanh điều hướng 61 px cộng safe area (nút 52 px). Hàng grid không còn tự giãn theo phần không gian trống.
- Hàng chọn nhanh công cụ chuyển vào cùng vùng cuộn với tên công cụ, nút thao tác và các thanh chỉnh trên điện thoại hoặc cửa sổ thấp. Giữ nguyên node DOM, handler, cờ ẩn và thiết lập; khôi phục đúng vị trí trên desktop cao.
- Thanh so sánh/tổng cường độ nằm vừa bề ngang điện thoại; màn hình dọc ngắn có giới hạn chiều cao bảng để không chiếm hết ảnh.
- CSS và module của trang Lab mở trực tiếp có URL kèm hash nội dung, tránh ghép trang mới với tài nguyên cũ trong HTTP cache.
- Bộ xử lý ảnh, nhận diện tóc và giá trị makeup không thay đổi. v153 vẫn giữ phần nhãn xuống dòng và thông báo mở rộng.

## Kiểm tra

Dùng Chromium và Playwright WebKit 26.5 với viewport di động 393×640, DPR 3, touch, Safari UA và hai khuôn mặt từ ảnh đã báo lỗi. Trước sửa, vùng chỉnh chỉ cao 74 px, thấp hơn dock công cụ 100 px. Sau sửa, vùng cuộn cao 117 px, vùng ảnh 235 px; hàng truy cập 49 px, thanh điều hướng 61 px. Hàng chọn nhanh giờ cuộn cùng nội dung, nên có thể đưa đầy đủ thanh chỉnh vào vùng tương tác.

WebKit kiểm tra thêm: 844×390 có vùng chỉnh 133 px và vùng ảnh 237 px; 390×560 có vùng chỉnh 103 px; desktop 1280×900 có vùng chỉnh 421 px. So sánh nằm trong màn hình; thanh trượt nhận đúng điểm bấm và tăng giá trị khi dùng phím. Thay đổi kích thước trả đúng node về desktop, quay lại portrait giữ bố cục; thử thêm safe area 34 px. Các URL CSS/JS có hash đã được tải thật trong WebKit. Kích thước giãn lớn như ảnh Safari chưa lặp lại trên WebKit hiện tại; chiều cao các hàng đã được chặn rõ ràng để tránh phụ thuộc vào phép tính hàng grid tự động. Đây là kiểm thử WebKit trên Linux, không thay thế xác minh trên đúng iPhone của người dùng.

Kiểm thử hồi quy portal chạy khối UI thật, xác nhận node/handler/cờ ẩn và vị trí khôi phục qua nhiều lần thay đổi kích thước. Hồi quy đầy đủ: 1.021 bài, 1.019 đạt, 0 lỗi, 2 bài mô hình tùy chọn bỏ qua. Các suite Makeup Lab, preview, render, integration, masks, session và updater cũng đã chạy trong lượt này. Ảnh và thư viện trình duyệt QA chỉ lưu trong scratch, không phát hành.

Build v154 dùng cache `20261204-compact-bars-v154` cho web đầy đủ và Gọn màu, với tên cache riêng của từng bản.
