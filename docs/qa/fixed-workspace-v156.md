# Khung ảnh cố định, công cụ cuộn ngang — v156

## Vấn đề và cách bố trí

Ở v155, AI Composer, phạm vi vùng và một số bảng phụ vẫn là các phần tử nằm ngoài bảng chỉnh. Mở các phần này tiếp tục lấy chiều cao của ảnh; chọn Makeup còn đổi kích thước iframe của Studio. Cùng ảnh 1200×900 và màn hình 393×640, mở Composer trong Điều chỉnh chỉ còn ảnh khoảng 145×109 px, mở phạm vi chỉ còn khoảng 66×50 px.

`workspace-dock.js` gom các nút và bảng đang có vào một vùng công cụ có chiều cao cố định. Hàng chọn tính năng, hàng màu/phạm vi và các thanh lựa chọn cuộn ngang. Nội dung dài cuộn bên trong vùng công cụ. Composer, bảng ghép vùng, vẽ, video và mọi tab dùng chung giới hạn này. Màn hình ngang thấp đặt vùng công cụ bên phải ảnh. Việc đổi công cụ, mở bảng phụ và đổi trạng thái hiển thị không thay đổi khung ảnh.

Makeup Lab dùng cùng kích thước khung do editor cha cung cấp. Bản độc lập dùng khung cố định riêng. Hàng chọn nhóm và hàng lệnh cuộn ngang, cài đặt cuộn trong phần còn lại. Menu thêm vẫn mở bên ngoài vùng cắt của thanh cuộn. Studio giữ nguyên thanh đầu và chiều cao iframe khi mở Makeup.

## Phạm vi thay đổi

Chỉ thay đổi bố trí. Di chuyển chính các nút và input hiện có, giữ nguyên ID, giá trị, trạng thái, node và handler. Các `.grp` tiếp tục là con trực tiếp của `.scroll`, theo hợp đồng tìm công cụ của app. Adapter mobile gọi đồng bộ lại sau khi khôi phục portal ở breakpoint. Phần JavaScript native lắp từ 29 mảnh giữ nguyên SHA-256 `fa217238e72a94dd0b77f1975f375caccb8dba6a11da51600d0aeab5563798ab`. `integration.js` của Lab chỉ thêm một IIFE bố trí ở cuối; mọi nội dung trước đó giữ nguyên. Không thay đổi nhận diện, màu, mask, công thức, render hoặc xuất ảnh.

Bản đầy đủ và bản 25 màu dùng chung bố trí này. Cache/meta phát hành là `20261204-fixed-workspace-v156`; hai bộ xuất vẫn có cache riêng. Không thêm ảnh cá nhân vào repository.

## Kiểm tra

WebKit trên Linux, Studio host thật, ảnh tổng hợp 4:3 giống nhau cho cả hai bản. Màn hình 393×640 kiểm tra 43 trạng thái mỗi bản: các nhóm Điều chỉnh/Nắng, Composer mở/đóng, phạm vi mở, ghép vùng, tóc native, dáng, nền, xóa, người, thêm/xóa chữ, tìm và đổi nhóm màu, thay chiều cao viewport rồi khôi phục. Mọi nút được bấm thật; handler và node giữ nguyên. Sai lệch hình học lớn nhất giữa các trạng thái cùng viewport: **0 CSS px**. Khung 393×352, ảnh 385×288,75 px.

Các màn hình 393×600 và 430×740 cũng giữ nguyên ảnh ở 37 trạng thái mỗi bản; ảnh lần lượt 385×288,75 và 422×316,5 px. Lab mở qua tab Makeup thật tại 393×640 có cùng khung toàn cục với native; khác biệt kích thước ảnh dưới 1 CSS px do phép làm tròn hiện có của Lab.

Bốn kiểm thử VM mới chạy adapter thật và module mobile thật: giữ node/handler/giá trị/trạng thái/cuộn; các bảng thêm muộn vào đúng vùng; đổi breakpoint nhiều lần không tạo bản sao hoặc lấy thanh công cụ ra ngoài; thông tin khung dọc/ngang cập nhật đúng và khởi tạo lại an toàn.

Hồi quy toàn bộ: 1.023 bài, 1.021 đạt, không lỗi, hai bài mô hình tùy chọn bỏ qua. Bốn bài mới nêu trên chạy riêng đều đạt. `source:build`, `source:check` và `build:pages` đạt; mỗi bản xuất có 219 tệp, bản Gọn màu có 25 màu + Gốc. Bốn tệp giao diện native/Lab giống byte ở hai bộ xuất.

Kiểm tra trình duyệt là WebKit Linux, chưa trực tiếp xác minh trên iPhone của người dùng.
