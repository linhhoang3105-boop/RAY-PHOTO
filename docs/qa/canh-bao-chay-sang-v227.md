# v227 – Cảnh báo cháy sáng khi chỉnh ảnh

Yêu cầu: khi người dùng kéo sáng quá tay thì nhắc nhẹ, có nút tự chỉnh, giữ màu, không đụng số đã kéo; ảnh cháy sẵn không đổ lỗi cho người dùng.

## Nằm ở đâu

- Nguồn: `source/exposure-guard/core.js` (đếm và tính), `guard.js` (nối vào app, thanh nhắc), `guard.css`. Dựng ra `dist/darkroom/exposure-guard*.{js,css}`
  bằng `npm run guard:build`. **Chỉ sửa ba tệp nguồn.** Mọi con số dễ sửa nằm ở đầu `core.js`.
- Chỗ nối: bọc hàm `render` ngay ngoài các lớp màu. Ảnh gốc → Cứu cháy sáng → cứu nét → thay nền, ghép, xóa người → **chống cháy** → trang điểm → lớp màu, sáng, nắng, glow.
  Các bước nối nhau bằng ảnh 8-bit nên phải làm mềm ở đây, trước khi bước màu đẩy vùng sáng chạm 255.
- "Tự chỉnh" là một lớp `p.rayGuard:1`, tên "Chống cháy sáng". Lớp không chứa con số nào; mức làm mềm tính lại theo từng ảnh và từng trạng thái chỉnh.
  Hoàn tác, làm lại, ẩn/hiện, nháp dùng đúng cơ chế lớp có sẵn. Công thức lưu thêm `guard:true` bên cạnh, mã chia sẻ không mang theo.

## Đo

- Bản thu nhỏ 420 điểm, khi thả tay, đổi bộ lọc và trước khi lưu. Mốc so sánh là cùng ảnh đã cắt, xoay, trang điểm nhưng chưa có màu và sáng.
- Cháy hẳn: cả 3 kênh ≥ 250. Cháy một phần: 1–2 kênh ≥ 250. Nhắc khi: da mặt cháy hẳn > 1%, da mặt cháy một phần > 15%, toàn ảnh cháy hẳn > 3%. Mỗi mặt tính riêng.
- Đèn, mặt trời, đốm (theo `RayHighlightCore.lamps`) và vùng nắng không tính, trừ khi nắng đè lên mặt.
- Bộ lọc tông ấm tự đẩy riêng kênh đỏ của da: điểm mà chính bộ lọc làm chạm trần đúng một kênh không tính là cháy một phần. Thanh kéo tay giữ đúng định nghĩa trên.
- Bộ lọc cố ý sáng (`BRIGHT`): `fujicam3 ngotngao moao tanhoc anhrua2 trongveo gon-trongveo gon-fujiluc gon-trungtinh gon-thunhat`. Chọn theo thang xám: cùng ô xám 128/170/205/225,
  nhóm này cho phần giữa và phần sáng cao nhất hai bộ. Với nhóm này chỗ chính bộ lọc làm trắng không tính cho toàn ảnh.

## Tự chỉnh

- Một đường cong mềm chung cho cả ảnh, luôn chỉ tối đi, giữ tỉ lệ ba kênh; nếp áo, gợn mây tách riêng (lọc giữ biên) rồi cộng lại. Bản đầu dùng trần riêng cho da: mặt bị xám và tối hơn áo, đã bỏ.
- Tìm trần cao nhất (đụng ảnh ít nhất) mà còn dưới 0,25% / 5% / 0,75%. Chưa đủ mới giảm phơi sáng, vùng sáng, tương phản, glow theo nấc 5%, tối đa 20%, chỉ lúc dựng.
  Mọi ảnh thử đều đủ ở bước làm mềm, chưa ảnh nào phải giảm thông số.
- Vẫn còn cháy thì nói thẳng và mời giảm bớt độ sáng hoặc nắng.

## Đo trên app (iPhone 13 giả lập)

Mới cháy, %: da mặt cháy hẳn / da mặt cháy một phần / toàn ảnh cháy hẳn.

| Ảnh | Chỉnh | Trước | Sau |
|---|---|---|---|
| Chân dung trên đồi | Phơi sáng +1,5 | 1,73 / 23,2 / 12,5 | 0 / 1,98 / 0,34 |
| Chân dung trên đồi | +2, tương phản 0,8, glow 0,8 | 10,6 / 66,7 / 32,5 | 0 / 3,70 / 0,69 |
| Áo trắng bên hồ | +0,9, ấm 0,25 | 0 / 90,4 / 0 | 0 / 0,96 / 0 |
| Chân dung nắng, áo cử nhân | +0,7 | 0 / 85,4 / 7,98 | 0 / 0 / 0,39 |
| Ngược sáng trong phòng | +1,2 | 0,17 / 82,1 / 47,7 | 0 / 2,35 / 0,04 |
| Mây núi | +2 | 0 / 3,42 / 14,0 | 0 / 2,14 / 0,75 |
| Trời (gốc đã cháy sẵn một phần) | +1 | 0 / 0 / 26,2 | 0 / 0 / 0,48 |
| Tia nắng đặt ngay mặt | tia nắng 1 | 0 / 34,1 / 0 | 0 / 2,89 / 0 |

- Báo nhầm: 0/360 (90 bộ lọc × 4 ảnh: chân dung, áo trắng, thang máy nhiều đèn, hoàng hôn); bộ 25 màu + nắng, tia nắng, viền nắng, glow, tương phản vừa phải: nhắc 1/210 lần trên 6 ảnh thường, và lần đó
  da cháy thật (+0,3 trên ảnh áo trắng, 44% da mặt chạm trần). Ảnh high-key (nền trắng ghép) có nhắc khi kéo thêm sáng.
- Ảnh cháy sẵn (4 ảnh): mở ra im lặng, chỉnh lần đầu thì gợi ý "Cứu cháy sáng", nói rõ không phải do người dùng; một lần cho mỗi ảnh.
- Hoàn tác, làm lại, ẩn/hiện lớp, giữ xem trước, mở lại nháp: trùng từng điểm. Số người dùng đã kéo không đổi. Lưu công thức rồi áp ảnh khác: giữ màu, mức làm mềm tính lại. Công thức cũ mở như cũ.
- Lưu cỡ gốc 2309×1732: cháy hẳn 9,64% → 0,77%, 0,7 giây. Lệch giữa bản lưu và bản xem trước: trung bình 0,9–1,3/255 (không có lớp này: 0,5–0,9).
- Kéo thanh khi bật nhắc: 17 ms mỗi khung, không việc nào giữ trang quá 50 ms (lần kéo đầu ngay sau khi mở ảnh vốn khựng 50–130 ms, kể cả khi tắt nhắc). Nhắc hiện 1–2 giây sau khi thả tay; lần đầu 3–5 giây vì tải AI nhận diện mặt. Tự chỉnh 0,4–1,4 giây.

## Chưa làm được, chưa thử được

- Không có thư mục `anh-thu`, dùng ảnh người dùng đã gửi và 3 ảnh dựng. Chưa thử trên iPhone thật.
- Người ghép thêm từ ảnh khác không được nhận mặt riêng, chỉ tính vào toàn ảnh. Mặt quá nhỏ (dưới 40 điểm trên bản đo) cũng vậy.
- Ảnh gốc đã mất chi tiết thì lớp này không vẽ lại; dùng "Cứu cháy sáng" trước. Không đo video.
- Bước giảm thông số và câu "vẫn còn chỗ hơi cháy" mới kiểm bằng phép thử tự động, chưa ảnh thật nào chạm tới.
