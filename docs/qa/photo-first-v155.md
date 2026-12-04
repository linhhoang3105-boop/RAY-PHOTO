# Trả lại ảnh lớn khi chỉnh — v155

## Vấn đề

v153 đã tăng bảng chỉnh chính mặc định lên 180–240 px. Khi mở Điều chỉnh, bảng này cùng các hàng Composer/phạm vi phía trên chiếm phần lớn chiều cao điện thoại và ép ảnh nhỏ. So sánh bằng cùng ảnh 1200×900, cùng viewport và cùng công cụ cho thấy web đầy đủ và Gọn màu đều bị ảnh hưởng; số lượng filter không gây ra khác biệt kích thước.

## Sửa

Các tab chính Bộ lọc, Điều chỉnh, Nắng, Makeup và Chỉnh dáng trở lại mặc định gọn 64–88 px. Mở rộng hoặc kéo bảng là lựa chọn chủ động, được nhớ khi đổi tab, vẽ lại ảnh và đổi chiều cao màn hình. Công cụ đặt nền/người/chữ/xóa giữ không gian làm việc riêng hiện có. Không đổi pixel, tỉ lệ ảnh, buffer preview hoặc kích thước xuất.

## Kiểm tra

WebKit với Studio host thật, cùng ảnh tổng hợp 4:3 và cùng thao tác cho bản đầy đủ và bản Gọn màu, ở 393×600, 393×640 và 430×740. Lượt trước sửa xác nhận hai bản giống nhau; ở 393×640, ảnh khi chọn Điều chỉnh chỉ 150×113 px, trong khi tab Bộ lọc là 288×216 px. Sau sửa, ở 393×600 ảnh Điều chỉnh tăng từ 97×73 lên 241×181 px, tương đương cỡ ảnh tab Bộ lọc 234×176 px. Ở 393×640, Điều chỉnh trở lại 288×216 px; ở 430×740 tăng từ 246×185 lên 406×305 px, gần cỡ tab Bộ lọc 421×316 px. Đổi filter 0→23 và mở rộng/thu gọn bảng không làm sai kích thước khôi phục. Bản đầy đủ và Gọn màu khớp kích thước ở cùng trạng thái; làm tròn buffer preview có thể gây sai số dưới 1,5 CSS px.

Kiểm thử khởi tạo workspace thật trong VM xác nhận mặc định gọn, click/kéo mở rộng chỉ khi người dùng chủ động, giữ kích thước đã chọn qua đổi tab/redraw/resize, clamp tạm thời không xóa lựa chọn mở rộng, công cụ nền có slot độc lập, buffer giảm độ phân giải không làm ảnh trên màn hình nhỏ lại.

Hồi quy đầy đủ: 1.023 bài, 1.021 đạt, không lỗi; hai bài mô hình tùy chọn được bỏ qua. Build nguồn và kiểm tra đồng bộ đạt.

Cache/meta phát hành đồng bộ: `20261204-photo-first-v155`; cả hai bản dùng cùng bộ layout, cache vẫn tách theo bản xuất. Không thêm ảnh cá nhân vào repo. Kiểm tra WebKit trên Linux, chưa trực tiếp xác minh trên iPhone của người dùng.
