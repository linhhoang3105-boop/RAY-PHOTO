# v257 · Thêm màu "Tráng lab" cho bản Gọn màu (27 → 28 màu)

Người dùng gửi một ảnh mẫu (chân dung ngược nắng, bong bóng xà phòng, phim tráng ở lab) và hỏi RAY đã có màu như vậy chưa. Đo với cả 27 màu và bộ 90 màu: chưa có. Màu gần nhất trong bản gọn là Quán vườn, vùng tối ngả rêu chứ không nâu ấm. Người dùng đồng ý thêm thành màu thứ 28.

| Màu | Nhóm | Tiếng Anh | Lấy từ ảnh mẫu |
| --- | --- | --- | --- |
| Tráng lab | Trong & dịu | Lab Scan | đen nâu ấm hơi sữa, trắng kem, da màu đào, nền xanh ngả lam thép |

- Công thức nằm trong cuộn phim (`FILM` của `preset-curated.js`), `sample: true`, `from: []`, không dùng thanh Ánh sáng của người dùng.
- 27 màu cũ và bộ 90 màu giữ nguyên từng con số (có kiểm tra tự động).
- So với bản nháp người dùng xem: hạ phần đỏ, vì ảnh đêm bị đỏ gắt ở mép trán và môi hồng thành đỏ tươi. Các màu khác như bản nháp. Bản cuối đã xem lại trên bốn ảnh (đêm có đèn, selfie trong nhà, ngược sáng, vườn nắng).

## Đã kiểm tra

- Xem cả ảnh và mặt phóng to trên chín ảnh: ngược sáng, vườn nắng, Hội An, áo dài, đêm có đèn, selfie trong nhà, selfie ngược cửa sổ, cổng hoa cưới, rừng thông.
- Cường độ 50 và 100, Sắc độ 50 và 100 đều ăn theo màu.
- Phông mờ, nắng viền tóc và bong bóng trong ảnh mẫu là ánh sáng lúc chụp, màu phim không tạo ra được. Trong app có Blur, Viền nắng và AI Cứu sáng để phối thêm.
- Còn hạn chế: ảnh bị nắng lóa đục cả mặt thì màu này không làm trong lại được.

Gói Google Play 247 đóng trước bản này nên vẫn có 25 màu, xem `STORE-RELEASE.md`.
