# Toàn bộ Makeup V5.90, giữ nhuộm tóc — v121

## Phạm vi

Mở toàn bộ công cụ của V5.90 trong mục Makeup, gồm cả mắt, mi, mày, lens và eye gloss đã bị giới hạn ở v120. Thuật toán mỹ phẩm trong Lab không viết lại. Công cụ nhuộm tóc và nhận diện tóc RAY giữ nguồn hiện hành; mày cũ không chạy chồng tài liệu V5.90 đầy đủ. Điều hướng có Makeup V5.90 / Nhuộm tóc và lối quay về tóc trong menu Lab, giữ công thức đang chỉnh.

Tài liệu mới ghi `scope: full`. Nháp v120 không có marker vẫn giữ các cờ đã tắt và mày RAY độc lập; không tự chuyển thuật toán của ảnh cũ khi chỉ mở nháp. Khi người dùng áp dụng tài liệu đầy đủ mới, mày chuyển cho V5.90. Các giá trị cũ chỉ bị tắt tạm trong lượt dựng, kể cả giá trị mày thủ công toàn cục, rồi được trả lại.

## Kiểm chứng

`npm test`: **880 bài, 878 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Adapter: **21/21**; toàn bộ renderer Lab: **11/11**. Các công cụ mắt, phấn mắt, eyeliner, mi, mày, lens, mí và kích thước mắt tạo thay đổi pixel độc lập, không lỗi lớp. Ánh bóng mắt thực sự dựng được; look/cấu hình đầy đủ giữ qua lưu/mở. Mọi công cụ vốn hiển thị trong V5.90 đều chọn được trong chế độ RAY.

Kiểm tra mày dùng bộ vẽ native thật cho cả nhận diện và đặt tay: tài liệu full không chạy chồng, nhuộm tóc vẫn nhận đúng giá trị một lần; tài liệu v120 không có scope giữ đúng pixel mày cũ. Tài liệu mới đánh dấu full khi người dùng chấp nhận; clone/cắt/xoay tài liệu cũ không tự thêm marker hoặc bật thông số đã tắt. Menu chuyển về tóc giữ toàn bộ cấu hình mắt/mày/gloss và mặt nạ còn chỉnh được.

Build hosting, portable và HTML standalone đạt. **208 tài nguyên public** khớp nguồn ở hai dạng web. **90 script classic** ngoài cùng bootstrap và ES module trong Lab đều hợp lệ; CSS/module nhúng khớp chính xác nguồn. Chạy lại **11 kiểm tra renderer** trên chính module giải mã từ HTML standalone: đều đạt. Core được giải mã từ bundle cũng chặn mày cũ cho scope full và giữ mày cũ cho tài liệu v120.

**134 file nguồn được bảo vệ** giữ nguyên so với v120, gồm nhuộm tóc/nhận diện tóc, mày cũ, AI Composer, Body, Bộ lọc và Photobooth. **90 màu Bộ lọc**, **41 nhóm module**, bản tham chiếu V5.90 và mô hình local đều giữ nguyên. Native script SHA-256: `9ec934f1561ed7ff6d201ce59d264e1d37f3014c2f510d4d04540dcd8421b12d`; editor HTML: `98ea988c8792adb6c8111f13422257baab48cb9a786416e8f06a0eee6cefebee`. Không viết lại thuật toán mỹ phẩm của bản cung cấp.

Không có công cụ browser/CUA trong phiên này; chưa kiểm tra trực tiếp trên Safari/iPhone hoặc Android thật. Renderer và giao diện được kiểm tra bằng Canvas Node/harness. Không đưa ảnh hoặc landmark riêng của người dùng vào nguồn/bản dựng.
