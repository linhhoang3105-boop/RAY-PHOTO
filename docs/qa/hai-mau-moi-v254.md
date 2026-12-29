# v254 · Hai màu mới cho bản Gọn màu (25 → 27 màu)

Người dùng gửi hai ảnh mẫu, hỏi RAY đã có màu như vậy chưa. Màu gần nhất là Phố lặng, chưa màu nào ra đúng. Người dùng chọn thêm cả hai và không sửa Lá non.

| Màu | Nhóm | Tiếng Anh | Lấy từ ảnh mẫu |
| --- | --- | --- | --- |
| Quán vườn | Xanh & đất | Garden Cafe | quán nhỏ trong vườn: sáng mềm, lá xanh đậm dịu, gỗ và đèn ấm |
| Bên cửa sổ | Trầm & sâu | By the Window | phòng tối bên cửa sổ: lá xanh rêu ngả bạc, trời nhạt, bóng tối dày ngả ô liu |

- Công thức nằm trong cuộn phim (`FILM` của `preset-curated.js`), không dùng thanh Ánh sáng của người dùng.
- `sample: true` và `from: []`: hai màu này không gom từ bộ 90 màu. 25 màu cũ giữ nguyên từng con số; bộ 90 màu không đổi.
- Bên cửa sổ giữ bóng tối dày khi cứu sáng (`rescueDeep` 1), như ba màu đêm.

## Đã kiểm tra

- Xem cả ảnh và mặt phóng to trên tám ảnh: vườn nắng, áo dài, Hội An, đêm có đèn, trong nhà thiếu sáng, phố, selfie. Bản nháp đầu làm da nhạt và tường be ngả hồng tím; đã trả hồng cho da và bớt ám.
- Cường độ 50 và 100, Sắc độ 50 và 100 đều ăn theo hai màu.
- Còn hạn chế: ảnh có tường gần trắng, kéo Sắc độ lên 100, tường có thể hơi không đều màu ở các màu ngả xanh (Lá non cũng vậy). Đã sửa ở v255, xem `sac-do-khong-loang-v255.md`.
- Chữ "25 màu" người dùng nhìn thấy đã đổi thành 27: manifest, trang `gon-mau/`, tiếng Anh.

Gói Google Play 247 đóng trước bản này nên vẫn có 25 màu. Khi dựng gói mới phải sửa số màu trong phần mô tả ở `STORE-RELEASE.md`.
