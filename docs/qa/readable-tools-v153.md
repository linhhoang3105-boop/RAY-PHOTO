# Giao diện dễ đọc — v153

## Vấn đề và thay đổi

Bảng chỉnh chính trước đây mặc định chỉ cao 64–88 px, thấp hơn hàng chọn người. Chữ trạng thái và nút nhận diện tóc còn 9–11 px; tên công cụ dài trong Makeup Lab bị ép bởi cùng hàng nút thao tác.

- Bảng chỉnh chung mặc định 180–240 px theo không gian thực của editor. Giữ thao tác kéo/thu gọn; giới hạn mở rộng tối đa 400 px và 52% chiều cao. Nền chân dung vẫn có 220–260 px để đặt ảnh. Không đổi buffer ảnh, tỉ lệ ảnh hay kích thước xuất.
- Nhãn thanh trượt tự xuống dòng, giá trị giữ cột riêng. Nút nhận diện 14 px, trạng thái 13 px, thẻ người rõ tên. Các nút dài xuống dòng, màu tóc có vùng bấm 40 px. Lớp đã áp cuộn cùng nội dung để không che thanh công cụ con; bảng thấp bỏ sticky phụ.
- Giữ hàng thao tác chính riêng với nội dung cuộn; chừa safe area dưới màn hình. Hướng dẫn dài nằm trong mục có thể mở ra.
- Makeup Lab: tên công cụ trên một hàng riêng, thao tác bật/bút/các bước trên hàng sau; tên look và nhãn dài được xuống dòng. Màn hình hẹp dùng một cột chỉnh; bảng nhúng đủ chỗ cho nội dung, giữ phần ảnh phía trên.
- Thông báo Lab hiển thị hai dòng; chạm mở sẽ có chiều rộng ổn định, không giới hạn dòng, cuộn được và không tự mờ khi đang đọc.
- Tiêu đề editor ở màn hình ngang không còn bị ép trong khung cố định. Không đổi mã xử lý tóc, makeup, màu phim hoặc giá trị công cụ.

## Kiểm chứng

Chromium headless với ảnh đã báo lỗi và trạng thái chọn hai người; chụp đầu bảng, hàng chọn người, cuối bảng ở 320×568, 375×667, 390×740, 430×850, 1280×900, 844×390. Không có tràn ngang trang, nhãn bị cắt bởi khung của chính nó hoặc lỗi JavaScript. Dải tab công cụ vẫn cuộn ngang có chủ đích; nội dung bảng cuộn dọc. Ở 375×667, bảng tăng từ 80 lên 186 px; vùng ảnh còn 337 px.

Makeup Lab được rà soát mọi nhóm công cụ ở chiều rộng 320/375/390/430/1280; không có tràn nhãn hoặc trang. Kiểm tra cả trang nhúng và trang độc lập. Kiểm tra riêng thông báo dài khi mở ở 320 px.

Build nguồn và kiểm tra đồng bộ đạt. Build web đầy đủ và Gọn màu dùng cùng CSS/layout mới, meta v153 và cache riêng. Bộ hồi quy toàn dự án đã chạy 1.018 bài; ba kiểm tra layout giúp giữ lại giới hạn không gian ảnh và kích thước nền trước đó. Sau điều chỉnh, chạy lại toàn bộ suite compose-pipeline và body-workspace đạt; các suite Lab/layout/preview/integration, bảo vệ engine phim và updater đạt. Hai bài mô hình tùy chọn được bỏ qua.

Bản phát hành: `20261203-readable-tools-v153`. Chưa kiểm tra trên iPhone/Safari thật. Ảnh QA chỉ nằm trong scratch, không đưa vào tài nguyên hoặc kho mã.
