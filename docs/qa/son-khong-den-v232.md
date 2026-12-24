# v232: son không còn hóa đen trên iPhone

## Lỗi

Trên iPhone, AI tự make với mùa Hạ cho môi đen, bầu mắt ngả rêu, má có mảng xám. Trên máy tính, cùng ảnh đó cho son hồng.

## Nguyên nhân

AI đo màu da, môi, ánh sáng bằng cách vẽ một phần ảnh vào canvas nhỏ rồi đọc điểm ảnh. Khi lần vẽ đó không để lại điểm ảnh nào, canvas trong suốt và đọc ra 0,0,0. AI hiểu là "da đen", kéo độ sáng của son, má và bầu mắt xuống 0, rồi nhớ kết quả này cho cả ảnh.

- Giả lập đúng tình huống này trên Chromium cho lại y hệt ảnh lỗi: son `#000000`, má `#000000`, mắt `#523e00`. Độ đậm AI tự chọn cũng đổi từ 72% sang 76%, mùa tự động từ Đông sang Hạ, đúng như màn hình iPhone đã chụp.
- WebKitGTK 2.52.6 đọc đúng. Chưa có iPhone thật để biết vì sao máy trả về mẫu trống; nghi do thiếu bộ nhớ canvas. Cách sửa không dựa vào phỏng đoán này.

## Cách sửa

Trong `source/makeup-lab/lab.js`, mọi lần lấy mẫu ảnh đi qua `drawPhoto`:

1. Vẽ như cũ, kiểm tra có điểm ảnh hay không. Có thì dừng, kết quả không đổi.
2. Trống thì vẽ qua một canvas trung gian ở cỡ ảnh gốc.
3. Vẫn trống thì tính từng điểm từ canvas trung gian đó, hoặc từ bản sao giữ lại lúc nhận ra khuôn mặt.
4. Không cách nào đọc được thì dùng màu da trung bình (200,160,140), không nhớ lâu, 0,6 giây sau đo lại.

## Kiểm tra

- Máy đọc bình thường: 4 ảnh, mã băm bản cũ và bản mới trùng nhau ở cả 7 lượt.
- Mẫu trống, bốn mùa: màu son, má, mắt lệch không quá 14/255 so với đọc bình thường.
- Không đọc được gì: son mùa Hạ `#ed6788`, bình thường là `#ed6688`.
- `test/makeup-lab-photo-sample.test.cjs`: 10 bài.
- Chưa thử trên iPhone thật.
