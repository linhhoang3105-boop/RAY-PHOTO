# v162 — Viền nắng + sửa mặt loang trắng (Độc bản AI)

## Viền nắng (mới)

Bộ lọc nắng ngược quanh người, trong Chỉnh ảnh:
- Chất phim: thanh **Viền nắng** (dưới Nắng).
- Công cụ Nắng: nút **Viền nắng quanh người**. Bấm vào thì bật ở mức 70 và hiện thêm các thanh: Nắng trên mặt và người, Nắng phủ cả ảnh, Hướng nắng, Độ rộng viền, Màu nắng, Quầng sáng quanh viền.

Cách làm:
- Vùng người và tóc lấy từ nhận diện chung của RAY (chạy trên máy, không tải thêm). Mặt nạ được bám vào mép thật bằng guided filter màu; chỗ nào ảnh không có cạnh thật thì không có nắng.
- Mép người có một nét vàng nhạt. Tóc có dải ánh hổ phách như nắng xuyên qua.
- **Nắng trên người** (`rayRimFill`, mặc định 0.5): nâng phơi sáng ấm theo mặt nạ sắc. Mặt và nửa trên nhận nhiều nhất, da sáng hơn áo.
- **Nắng phủ ảnh** (`rayRimHaze`, mặc định 0.4): cả ảnh ấm lên, kèm một màn nắng mỏng từ phía mặt trời, nhẹ hơn trên người.
- Độ đậm 0 thì không đọc và không đổi điểm ảnh nào. Công thức cũ không có khóa này nên giữ nguyên.
- Chạy trong bodyWarp, sau Cứu sáng và Nét mặt AI, nên xem trước và bản lưu đủ cỡ cho cùng kết quả.

Đo (ảnh 3546×2358 trong Chromium): bản đủ cỡ dựng trong khoảng 3,5 giây, tính cả nắng phủ toàn ảnh. Lần đầu nhận diện người và tóc mất khoảng 2 giây.

## Sửa: mặt bị mảng trắng viền cứng (Độc bản AI, ảnh ngược sáng tối)

Lỗi xảy ra với ảnh người ngồi trên cỏ, ngược nắng, mặt rất tối (p90 = 0.11):
- Mô hình tóc 256 px đọc phần lớn khuôn mặt trong bóng thành tóc. Vùng "da" chỉ còn một mẩu ở má và mũi.
- Lớp "Ánh sáng khuôn mặt" (+1.65 EV) và lớp "Bóng trên mặt" (đèn bù 0.85) cùng nâng đúng mẩu đó.
- Kết quả là một mảng trắng có viền cứng (bên trong khoảng 0.52, nửa mặt còn lại 0.05).

Cách sửa (chỉ áp dụng khi tạo phương án mới, công thức đã lưu giữ nguyên):
- Mặt tối (p90 < 0.25): trong lòng hình bầu dục dựng từ các điểm mốc khuôn mặt, khuôn mặt được ưu tiên hơn bản đồ tóc. Vùng nâng sáng phủ cả khuôn mặt.
- Phần đèn bù ở chế độ cứu mặt rất tối được giảm một nửa, để không cộng dồn lên phần đã nâng bằng phơi sáng.
- Đo trên ảnh lỗi: độ sáng mặt p90 giảm từ 0.52 xuống 0.41, p10 tăng từ 0.053 lên 0.070, không còn ranh giới cứng.
- Năm ảnh khác (mặt đủ sáng) cho ra đúng từng điểm ảnh như trước. Ảnh mặt tối 06d03a85 chỉ lệch tối đa 10/255, trên 0.01% điểm ảnh.

## Kiểm thử

- `test/rim-light.test.cjs`: 11 bài. Gồm tắt/kẹp giá trị, ánh sáng nằm đúng mép, hướng nắng, tóc rộng và ấm hơn áo, mép giả không có nắng, quầng chỉ ra ngoài, tái dùng base và vùng cập nhật, adapter, nối dây, nắng trên người, nắng phủ ảnh.
- `test/ai-composer-skin-regions.test.cjs`: thêm bài mặt tối bị bản đồ tóc che. Bản cũ chỉ phủ 11×10 px, bản mới phủ cả mặt.
- `npm test`: 1188 đạt, 3 bỏ qua, 0 lỗi.
