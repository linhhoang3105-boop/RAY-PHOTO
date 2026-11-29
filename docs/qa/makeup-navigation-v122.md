# Lối vào nhuộm tóc, AI tự make và look — v122

## Nguyên nhân và thay đổi

Trong v121, RAY mở thẳng Lab vào công cụ chỉnh tay; nhuộm tóc chỉ có trong menu ⋯ còn AI/30 look nằm ở panel Layout. Các bộ xử lý vẫn tồn tại nhưng người dùng khó tìm. V122 thêm bốn lối vào rõ ràng ở cả parent và ngay dưới header Lab: Nhuộm tóc, AI tự make, Các look, Chỉnh tay. Thanh Lab ở ngoài vùng cuộn và không bị thu gọn theo bảng công cụ.

Mở Makeup mặc định tới AI. AI/Look cuộn tới vùng tương ứng, không tự áp công thức; công cụ cuối, người được chọn, mặt nạ, ảnh gốc và màu tóc giữ nguyên. Khi chưa nhận ra mặt, AI vẫn có hướng dẫn và nút mở Nhận diện. Chuyển về tóc dùng tài liệu còn chỉnh được, không thay ảnh gốc bằng PNG.

Chỉ sửa điều hướng và trình bày. Không sửa thuật toán AI make/look, nhuộm tóc, renderer mỹ phẩm, schema, bộ lọc, AI Composer hoặc các công cụ chỉnh ảnh khác.

## Kiểm chứng

**104 kiểm tra liên quan đạt, 0 lỗi**: điều hướng parent/Lab, dựng ảnh makeup, session/nháp, các lớp, ghép nền, cắt/xoay, tóc và đồng bộ nguồn. Trong đó adapter **23/23**, native Lab **14/14**. Kiểm tra mới gọi handler AI và áp look gốc trên hai người: người đang chọn thay đổi, người còn lại, ảnh nguồn và tài liệu đã lưu giữ nguyên. Các nút AI/Look không tự áp công thức; người/công cụ cuối, cấu hình đầy đủ, mặt nạ và tóc được giữ khi đổi màn. Hướng dẫn AI khi thiếu mặt và đường dẫn nhận diện thực sự hiển thị/hoạt động.

Hosting, portable và standalone dựng thành công; **208 tài nguyên public** khớp nguồn ở cả hai dạng web. **90 script classic** ngoài cùng bootstrap/module Lab nhúng đều hợp lệ. CSS/JS nhúng khớp chính xác; chạy lại **14 kiểm tra native** trên chính module giải mã từ HTML standalone đều đạt. Thanh bốn nút nằm sau header, ngoài workspace/vùng cuộn, có vùng bấm tối thiểu 44px; mở mặc định tới AI, cuộn đúng vị trí AI và danh sách look.

**134 file được bảo vệ** giữ nguyên so với v121; lõi adapter makeup, codec và thuật toán Lab cũng không đổi. **90 màu Bộ lọc**, **41 nhóm module**, mô hình và tệp tham chiếu V5.90 giữ nguyên. Native script SHA-256 vẫn là `9ec934f1561ed7ff6d201ce59d264e1d37f3014c2f510d4d04540dcd8421b12d`; editor HTML vẫn là `98ea988c8792adb6c8111f13422257baab48cb9a786416e8f06a0eee6cefebee`.

Không có công cụ browser/CUA; chưa chạy Safari/iPhone hay Android thật. Giao diện được kiểm tra bằng DOM harness và Canvas Node, gồm các handler AI/look gốc. Không đưa ảnh hoặc landmark riêng vào nguồn/bản dựng.
