# v207 — Nắng chiếu người

Người dùng gửi một ảnh mẫu: người đạp xe chụp từ trên cao, một vệt nắng vàng ấm chiếu thẳng vào người, bóng đổ dài, phần còn lại chìm trong bóng râm xanh két rất tối. Yêu cầu: RAY tạo được ánh sáng như vậy, chủ động chiếu vào chủ thể.

Đo trên ảnh mẫu:
- Bóng râm khoảng [3,19,27] (xanh két rất tối).
- Đầu vệt nắng khoảng [251,224,180], cuối vệt khoảng [102,81,66].
- Trung vị độ sáng 19/255: ảnh rất tối, chỉ vệt nắng sáng.

## Ở đâu trong app

- Chất phim: thanh **Nắng chiếu người**, ngay dưới Viền nắng.
- Công cụ Nắng: nút **Nắng chiếu người**. Bấm vào thì bật ở mức 80 và hiện thêm các thanh:
  - Hướng nắng (0° = nắng từ trên xuống, + = từ bên phải, − = từ bên trái)
  - Độ rộng vệt nắng
  - Dời vệt sang trái / phải
  - Mềm mép vệt
  - Độ tối ngoài vệt
  - Màu nắng (trắng → vàng cam)
  - Bóng đổ
- Các khóa `rayShaft*` được lưu trong phiên, lớp, công thức, lịch sử, AI Composer và phạm vi vùng, giống như các khóa `rayRim*`.

## Cách làm (`dist/darkroom/sun-shaft-core.js`)

### Nhận diện
Dùng nhận diện chung của RAY: người, tóc/da và dáng người (pose). Không tải thêm mô hình mới. Mép người được bám vào mép thật bằng chính guided filter của Viền nắng (`RayRimLightCore.base`).

### Chọn người
- Người chính là người to nhất và gần giữa ảnh nhất.
- Người đứng cạnh (cặp đôi, nhóm) được tính chung.
- Người qua đường ở xa vẫn nằm trong bóng râm.

### Vệt nắng
- Nhắm vào nửa trên của người (đầu và vai), rộng vừa ôm người.
- Khi người ngồi co hoặc chụp cận, vệt chỉ giữ phần đầu và vai.
- Vệt bắt đầu ngay trước người ở phía mặt trời, nên không có cột sáng chạy ngang bầu trời phía sau.

### Trong vệt
Nắng ấm. Người được nâng lên mức nắng:
- Độ sáng mặt lấy từ vùng da.
- Mặt ngược sáng được nâng tối đa +2,2 EV.
- Phần đã sáng (áo trắng, hoa, giấy) gần như giữ nguyên tông, không bị cháy.

### Ngoài vệt
Cảnh tối xuống tối đa khoảng −3 stop, bớt màu và lạnh xanh. Vẫn giữ chi tiết vì nhân tuyến tính, không tô đen bệt.

### Đất quanh chân
- Chỉ có nắng khi ảnh thấy chân: người không chạm mép dưới, hoặc pose thấy đầu gối.
- Vùng nắng trên đất tính từ ngang hông trở xuống.
- Phông nền phía sau người (bầu trời, đồi xa, tường sau ảnh chân dung) chỉ nhận một quầng tán xạ rất mỏng sát người. Vì vậy không còn mảng sáng sau lưng.

### Bóng đổ
- Dáng người in xuống đất theo hướng nắng, dài gấp rưỡi người.
- Mép bóng nhòe dần khi xa chân.
- Chỉ có khi thấy chân và nắng chiếu từ trên hoặc phía sau xuống.

### Sửa sau khi thử trên 9 ảnh của người dùng
- **Viền sáng quanh người tối trên nền trời sáng.** Điểm ảnh ở mép một phần là người, một phần là trời. Mỗi điểm ảnh mép giờ chỉ nhận nắng theo phần ánh sáng thật sự đến từ người: ước lượng từ độ sáng của người và của nền ngay cạnh đó. Hết đường viền sáng mảnh.
- **Áo đen bị nâng thành màu nâu bùn.** Phần nâng sáng giờ giữ điểm đen của chính người (khoảng 5% tối nhất). Mặt sáng lên còn áo đen vẫn đen, chỉ ấm nhẹ.

### Thứ tự chạy
Chạy trong bodyWarp, sau Viền nắng và Màu da dưới ánh sáng. Xem trước và bản lưu đủ cỡ dùng cùng một cách tính.

Độ đậm 0 thì không đọc và không đổi điểm ảnh nào. Công thức cũ không có khóa này nên giữ nguyên.

## Đo

### Trong Chromium (iPhone 13 giả lập, ảnh 46e09c44)
- Chip "Nắng chiếu người" hiện sau "Viền nắng quanh người".
- Nhận diện xong trong khoảng 2 giây.
- Bản đủ cỡ 2309×1732 dựng trong khoảng 0,8 giây, tính cả toàn bộ chuỗi chỉnh.
- Độ sáng trung bình của bản xem trước (1146×860) và bản đủ cỡ khớp nhau: 97,9 và 97,6. Phần trên ảnh: 109,9 và 109,5.

### Trên Node, 9 ảnh của người dùng ở 1280 px
- Tách mép: 200–280 ms.
- Dựng trường sáng: 70–250 ms.
- Vẽ: 70–380 ms.

## Kiểm thử

`test/sun-shaft.test.cjs`, 10 bài, dùng cảnh tổng hợp có mép khử răng cưa:
- Tắt thì không đổi gì; giá trị được kẹp trong giới hạn.
- Người sáng ấm trong vệt; nền ở xa lạnh và tối.
- Không có mảng sáng sau lưng.
- Đất quanh chân có nắng và bóng đổ (thanh Bóng đổ = 0 thì không có bóng).
- Ảnh nửa người thì không có nắng trên đất, không có bóng.
- Hướng nắng ±60° đúng phía.
- Áo đen vẫn đen. Mép người tối trên nền sáng không phát sáng; bài này fail ở bản cũ: 1,40 lần nền so với ngưỡng 1,25.
- Tái dùng base. Vẽ một vùng con cho đúng từng điểm ảnh như vẽ cả khung.
- Adapter: hỏi RayVision một lần để lấy người, tóc và pose, vẽ lại khi nhận diện xong.
- Nối dây (khóa, khoảng giá trị, nhãn, mặc định, script, cache, chip trong công cụ Nắng, bản đồ module).

Ngoài ra, `recipe-description.mjs` giờ ghi góc Viền nắng và góc Nắng chiếu người bằng độ. Trước đây góc bị nhân 100.

Tổng `npm test`: 1383 bài, 1380 đạt, 3 bỏ qua, 0 lỗi.
