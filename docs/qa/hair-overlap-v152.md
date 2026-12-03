# Nhận diện tóc khi hai người đứng sát nhau — v152

## Tái hiện

Chạy mô hình MediaPipe đóng gói thật trong Chromium headless trên ảnh báo lỗi 588 × 1280, rồi chạy chính `beautyBuildPeople`, `beautyAssignPeople` và `RayHair.apply` của sản phẩm. Trước sửa, tóc đen bên trái của người phía trước nhận owner của người phía sau; phần tóc dài ở dưới nhận owner 0. Khi chỉ nhuộm người phía trước, vùng đó giữ đen và có đường cắt chéo rõ.

Khoảng cách tới khuôn mặt không đủ để chia hai mái tóc chạm nhau. Bước nối tóc cũ cũng bỏ qua cả cụm khi thấy hai owner. Ngoài ra, quét chi tiết từng đầu chỉ cho phép mặt nhỏ hơn 22% khung hình, nên bỏ qua cả hai mặt trong ảnh này.

## Thay đổi

- Dùng vùng đỉnh đầu để lấy mẫu màu tóc gốc của từng người; bổ sung hạt giống khi hình học và màu tóc cùng đồng ý. Tìm đường trong vùng tóc với chi phí theo màu và mép ảnh, giữ ranh giới chưa chắc chắn.
- Tính đường đi riêng cho từng người trên lưới có cạnh dài tối đa 384 px. Không thay mặt nạ tóc, da hoặc foreground. Giữ vùng đã gán của người không có hạt giống đáng tin cậy; canvas không đọc được thì dùng đường chia cũ.
- Quét chi tiết đầu vừa/lớn trong ảnh nhóm, giới hạn mặt 55%, vùng cắt 80% ảnh, ba vùng cắt tối đa, cạnh dài mỗi vùng không quá 512 px. Khử vùng trùng theo vị trí mặt, tránh gộp nhầm hai đầu do crop bị cắt ở mép ảnh.
- Nâng cache và ray-build đồng bộ lên `20261203-hair-overlap-v152`. Web đầy đủ và Gọn màu 25 filter cùng dùng bộ máy tóc này; bản xuất riêng giữ cache độc lập.

## Kiểm chứng

Ảnh báo lỗi: cả hai khuôn mặt được nhận diện; phần tóc trái và tóc dài của người phía trước có màu sau sửa, phần tóc vàng ở thái dương người phía sau giữ owner riêng. Không có lỗi hoặc cảnh báo mô hình ở cả ảnh gốc và ảnh phân tích 353 × 768 như chế độ nhẹ. Ví dụ ở ảnh gốc: điểm tóc trái (200,425) đổi owner 1 → 2, đuôi tóc (142,662) đổi 0 → 2; tóc vàng ở (260,305) giữ owner 1. Đây là điểm kiểm tra hồi quy, không phải phép đo độ chính xác toàn ảnh.

Mở bản build web và Gọn màu ở viewport 390 × 844, tải ảnh thành công; bộ máy tóc mới có mặt ở cả hai. Đường dẫn Makeup Lab `?embed=1&ray=1` khởi tạo API bình thường; không ghi nhận lỗi JavaScript trong lượt smoke test.

Các kiểm thử hồi quy dùng ảnh tổng hợp, không đưa ảnh cá nhân vào kho mã: hai đầu chạm nhau khác màu, chân tóc tối, lọn bên tách rời, người thứ ba thiếu đỉnh đầu, tóc cùng màu khó phân biệt, lỗi đọc canvas, nhuộm thực tế theo owner, worker serialization, crop trùng và giải phóng tài nguyên.

Lượt hồi quy toàn bộ chạy 1.012 bài: 1.009 đạt, hai bài mô hình tùy chọn bỏ qua; một kiểm tra checksum v104 phát hiện đúng thay đổi có chủ đích ở ownership. Điều chỉnh kiểm tra này để chỉ miễn trừ helper và lời gọi ownership v152, vẫn đối chiếu nguyên checksum v104 cho toàn bộ phần còn lại; chạy lại suite Thu Nhật đạt. Các suite tóc/beauty và kiểm tra build/web/Gọn màu cũng đạt.

Giới hạn: không suy đoán vùng bị che; tóc cùng màu chạm nhau và tóc cực mảnh vẫn có vùng chưa chắc chắn. Kiểm thử trình duyệt dùng Chromium headless, chưa xác minh trên iPhone/Safari thật. Ảnh tham khảo và kết quả dựng thử chỉ nằm trong scratch, không được đóng gói phát hành.
