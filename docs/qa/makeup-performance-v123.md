# Nguồn ảnh và độ trễ Makeup — v123

## Phát hiện

Ảnh người dùng cho thấy toast Chưa có ảnh để gửi dù canvas vẫn hiện. Parent v122 mở dialog trước khi chờ child đọc nguồn; khi phiên cũ bị hủy, state.img đã xóa nhưng canvas cũ còn đó. Mở lại phải chờ vòng canvas→PNG→Blob→Image trước khi có nguồn mới, tạo khoảng trống thấy ảnh cũ nhưng không gửi được. Close event native đến muộn sau khi mở lại cũng có thể xóa trạng thái phiên mới.

Finish Skin trên Canvas Node có chi phí đáng kể ngay ở ảnh nhỏ: với cùng fixture, frame 360×640 mất khoảng 1,8 giây khi ấm. Ngưỡng xem nhẹ cũ chỉ bật trên 1,6 triệu pixel nên nhiều ảnh chân dung không dùng đường nhẹ; zoom tăng buffer rồi không giảm lại. Những lần chuyển tab/guide không đổi makeup cũng vẽ lại. Parent còn có lượt làm nét nền đang chờ trong khi Lab mở.

## Thay đổi

Chỉ hiện dialog sau khi nguồn sẵn sàng; giữ nguồn theo đúng thế hệ mở ảnh và phân biệt close event cũ. Ảnh cùng nguồn đi thẳng vào Lab, bỏ chuyển PNG ở lượt mở; dữ liệu nhị phân cho thao tác lưu riêng của Lab (dự án `.ray` và mốc bước/viền mặt) được chuẩn bị trễ khi cần. Xong, lưu ảnh và lưu nháp của RAY không đi qua lượt mã hóa đó. RAY tạm dừng refinement trong lúc chỉnh và trả lại khi kết thúc.

Hậu kiểm còn phát hiện tác vụ nhận diện/phân vùng hoặc Xong đang chờ có thể trả kết quả vào phiên mới nếu mở lại cùng ảnh. Các tác vụ này kiểm tra thế hệ ảnh/lượt mở trước khi ghi kết quả; checkpoint cũ không được thay nội dung của phiên mới.

Điều phối preview riêng có giới hạn kích thước khi kéo, gộp yêu cầu mới, hoàn thiện khi nghỉ và bộ đệm tối đa hai frame. Cache theo nguồn, vùng nhận diện, dữ liệu makeup và màu tóc; không làm thay đổi công thức hoặc kết quả native export. Iframe ẩn không tự warm-up mô hình. Không đổi engine nhuộm tóc, các màu Bộ lọc, AI Composer, Body hoặc Photobooth.

## Kiểm chứng

`npm test`: **916 bài, 914 đạt, 0 lỗi, 2 bỏ qua** do mô hình tùy chọn; không có bài hủy. Trong đó adapter parent 29/29, native V5.90 14/14, nguồn/lưu/lượt mở 13/13 và preview 12/12. Các kiểm tra nguồn mới dùng ảnh và landmark tổng hợp, bao gồm mở lại cùng đối tượng ảnh khi nhận diện/phân vùng/Xong còn chờ, lưu mốc công cụ/viền mặt và hủy ở cả pha PNG lẫn pha lưu phiên.

Build hosting, portable và HTML một file đều thành công. Đối chiếu 208 tài nguyên public khớp nhau; 90 script ngoài và module Lab nhúng hợp lệ. Chạy lại 39 bài native/nguồn/preview trên chính module giải mã từ bản HTML đều đạt. Còn đủ 41 nhóm module, 90 màu Bộ lọc; 134 file engine/preset ngoài phạm vi được bảo vệ giữ nguyên. File V5.90 gốc, codec và lõi thay kênh makeup không đổi.

Kiểm tra pixel xác nhận export native không phụ thuộc adapter preview; cache ảnh hai người giữ kết quả trước/sau khi sửa riêng một người. Đóng/hủy giải phóng frame xem trước, không giải phóng ảnh do RAY sở hữu. Trong `lab.js`, thay đổi chỉ thuộc vòng đời tác vụ nhận diện/lưu, warm-up mô hình và điều kiện dùng cache cho context preview; công thức dựng mỹ phẩm giữ nguyên.

Fixture chân dung tổng hợp 591×1050, Finish Glass, chạy CPU bằng `@napi-rs/canvas`:

| Lượt | v122 | v123 |
| --- | ---: | ---: |
| Khung khi kéo đầu tiên | 5399,8 ms, 591×1050 | 1006,7 ms, 236×420 |
| Yêu cầu lại với thông số không đổi | 4824,7 ms | 0,7 ms, dùng bộ đệm |
| Khung chi tiết sau khi nghỉ | — | 5057,9 ms, 540×960 |
| Đổi tab sau khi khung chi tiết sẵn sàng | — | 0,6 ms, giữ khung nét |

Đây là một phép đo so sánh, không phải phân phối thời gian hay chuẩn tốc độ. Khung chi tiết đầu tiên vẫn chạy đồng bộ và còn đắt; thay đổi này giảm tải khi kéo và bỏ các lượt tính lại không cần thiết, chưa chuyển bộ xử lý mỹ phẩm sang worker.

Số đo bằng Canvas Node/synthetic fixture là so sánh CPU nội bộ, không phải FPS trên iPhone. Không có browser/CUA và chưa thử Safari/iPhone hoặc Android thật. Ảnh, mask và landmark riêng không đưa vào repo hoặc bản dựng.
