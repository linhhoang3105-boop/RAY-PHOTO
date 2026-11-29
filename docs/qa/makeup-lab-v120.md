# Tích hợp Makeup Lab V5.90 — v120

## Phạm vi và bảo vệ

Da/nền/finish skin, môi và má hồng dùng renderer/giao diện từ file V5.90 được cung cấp. Module riêng giữ tài liệu chỉnh, không thay ảnh gốc bằng PNG. Kênh makeup cũ bị tắt tạm trong lượt dựng Lab; nhuộm tóc và mày tiếp tục dùng các engine hiện hành. Công cụ mắt/mày của Lab bị ẩn/tắt trong chế độ tích hợp để không vượt phạm vi thay thế.

Hoàn tác, nháp mở lạnh, chỉ có Lab trong bước redo, hủy/mở lại, đổi ảnh khi đang chờ, cache lớp màu/ghép và cắt/xoay/lật được kiểm tra riêng. Chữ ký phân biệt giá trị, phần tử mảng và byte mặt nạ; snapshot được giữ bất biến. Nguồn và origin thông điệp phải trùng iframe đang chỉnh ảnh hiện tại.

## Kết quả kiểm chứng

`npm test`: **868 bài, 866 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Các kiểm tra riêng gồm 14 kiểm tra adapter, 6 kiểm tra session và 6 kiểm tra dựng ảnh thực bằng toàn bộ module V5.90 trên ảnh/mốc tổng hợp. Da, môi và má hồng tạo thay đổi pixel độc lập, không báo lỗi lớp; giữ alpha và pixel ngoài vùng, giữ bản vá ở cường độ 50/100%, mức 0% giữ đúng từng byte. Capture/mở lại độc lập, đủ 7 mặt nạ, xoay/lật/cắt rất sát mặt và các thông điệp lưu còn chỉnh được đều đạt.

Build hosting, portable và standalone thành công. **208 tài nguyên public** khớp nguồn ở hai dạng web; **90 script classic** ngoài và các script bên trong Lab đều hợp lệ. Tài liệu Lab nhúng khớp chính xác CSS/bootstrap/module hiện hành, có chế độ giới hạn phạm vi; 6 kiểm tra renderer/lưu được chạy lại trên chính module đã giải mã từ bản HTML standalone và đều đạt. Bản đồ **41 nhóm module** đủ nguồn.

**134 file nguồn được bảo vệ** giữ nguyên so với v119, gồm nhuộm tóc, mày, AI Composer, Bộ lọc, Body và Photobooth. Tất cả **90 màu Bộ lọc** còn nguyên. Native script SHA-256 vẫn là `9ec934f1561ed7ff6d201ce59d264e1d37f3014c2f510d4d04540dcd8421b12d`. Editor HTML đổi vì bổ sung liên kết module, SHA-256 mới là `98ea988c8792adb6c8111f13422257baab48cb9a786416e8f06a0eee6cefebee`.

File V5.90 tham chiếu giữ nguyên SHA-256 `e147b610dc1aff1af7a94b28cd4d6fbe7053111258a3303b2abd7d87f6ac1ea8`. Các hàm pixel da/môi/má được đối chiếu nguyên nội dung; thay đổi nằm ở tài nguyên, hook tích hợp và adapter. Locator dùng BlazeFace short range chính thức tương thích Tasks Vision đóng gói; mô hình full range trong file tham chiếu không tương thích runtime này. Luồng đề xuất mặt và quét tile/crop của Lab vẫn giữ. Mô hình local mới có SHA-256 `b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f`; kiểm tra CPU trên ảnh tham chiếu tìm được 1 mặt (độ tin cậy 0,6586). Không phát hành mô hình full range lỗi.

Không có công cụ browser/CUA trong phiên này, nên chưa kiểm tra giao diện trực tiếp trên Safari/iPhone hoặc Android thật. Không thay thế phần đó bằng trình duyệt cài thêm. Kiểm tra renderer dùng Canvas Node và fixture; ảnh người dùng không đưa vào source, bản dựng hoặc archive.
