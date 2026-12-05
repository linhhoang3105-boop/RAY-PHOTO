# Light Recovery v2 — mốc 2: điều phối phục hồi

Checkpoint trước bước này: `186f8ad264e7fc21ea68bb57e6edf5a366ff6146` (M1). Nhánh thử nghiệm, chưa phát hành hoặc nghiệm thu.

`ai-light-recovery.js` tạo một phương án với thứ tự noise → veil → ánh sáng → detail, chỉ thêm bước có bằng chứng/tác dụng. Các kiểu mới dùng chung pipeline; không thêm saturation, grain, makeup hay preset. Noise dùng residual trong patch phẳng; detail cần biên có cấu trúc ở nhiều thang. Nhiễu đo bằng 0 không được xem là có dữ liệu sạch. Veil cần điểm đen cao/thiếu tương phản và nguồn sáng; ridge flare cần hỗ trợ theo hướng và vùng người. Không có bằng chứng thì giữ hiệu ứng nhỏ hoặc không tạo lớp.

Mọi pass của một plan có cùng `guidanceKey` từ fingerprint ảnh phân tích, kiểu và seed. Engine giữ proxy RGB gốc tại điểm chèn, tối đa 512 px, LRU ba nhóm. Do đó alpha đã refine, mẫu vật liệu và trường đèn không đổi theo noise/veil/cường độ/độ sáng. Đổi nguồn, geometry hoặc phối mới tạo khóa/cấp lại reference. Reference chỉ nằm trong RAM, không vào JSON.

Khi có Mesh thật, đo từng khuôn mặt (tối đa mười trong phiên bản này), phân quyền vùng và dùng một đèn nhóm. Nếu không có Mesh nhưng foreground lớn và có skin/hair cùng xác nhận, chỉ tạo một `subject-group` có confidence ≤0,55 và EV yêu cầu ≤0,85; đây là bù nhóm thận trọng, **không phải khuôn mặt được nhận diện**. Foreground nhỏ/yếu không tạo lamp giả, chỉ còn cứu cảnh bảo thủ và cảnh báo. Ảnh hơn mười người hoặc thiếu nhận diện không được báo là đã đo từng người.

Helper nhận diện bổ sung dùng model Face Mesh có sẵn: một proxy gamma phục vụ phân tích, các crop từ độ phân giải gốc có ngân sách, kiểm chứng lại bằng RGB/foreground gốc, đổi tọa độ về ảnh, loại trùng và hủy công việc stale. Giữ nguyên semantic maps gốc. Không dùng proxy gamma làm ảnh xuất, không tạo landmark hoặc khuôn mặt bằng hình oval. Slider không gọi helper này.

Ngày 05/12 đã nhận được ba ảnh thật: nhóm sáu người A4 nhiều hạt, tập thể sân trường tối nặng và chân dung biển. Các screenshot Threads còn lại chỉ là tham khảo phong cách. Ảnh cô gái bên cây nấm chưa có. Nhận diện trên raw/gamma/4 tile hiện không tìm được Mesh của hai ảnh nhóm; crop ảnh biển tìm được một Mesh thật. Nhánh bù nhóm/cảnh và cảnh báo được giữ vì giới hạn dữ liệu này. Bộ thử thật chưa được xem là nghiệm thu.

Kiểm tra ở thời điểm ghép pipeline: 58 bài M1/M2/recipe/runtime liên quan đạt, không lỗi; build/check nguồn đạt. Kiểm thử mới còn kiểm tra noise trước gain, key guidance chung, không sửa pixel nguồn khi phân tích, không tăng sharpen trên dữ liệu blur không tin cậy và không tạo nhóm từ mảnh mask yếu. Cần chạy lại regression toàn app, kiểm thử giao diện, offline, export và đối chiếu ảnh thật ở mốc 4.

Rollback dùng commit M1 nêu trên; `main` ổn định không bị thay đổi. Không đưa ảnh cá nhân vào Git hoặc source archive.
