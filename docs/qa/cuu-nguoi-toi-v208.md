# v208 — Cứu người chìm trong bóng, tái tạo nét mặt trên máy, màu phim giữ chi tiết

Yêu cầu: "màu: rõ nét phim, nghiên cứu cứu sáng những bộ ảnh thiếu ánh sáng nặng, những ảnh mất nét mặt gốc, có thể tái tạo mà không dùng API được không?"

## 1. Người chìm trong bóng (bản 25 màu)

Trước: "Cứu sáng tự động" chỉ nâng sáng cả khung. Ảnh ngược sáng nặng thì trời bị bệch còn người vẫn đen.

Nay có đèn bù riêng cho người (`person-rescue-core.js`, `person-rescue.js`):

- Chỉ chạy khi ảnh có mảng tối đáng kể (`dark > .11` hoặc `key < .36`). Ảnh đủ sáng không gọi nhận diện.
- Nhận diện dùng chung RayVision, trên máy. Quá tối không thấy mặt thì thử lại một lần trên bản đã nâng sáng.
- Mức mở tính theo da mặt. Đèn người và đường cong cả khung chia việc (`share`) nên không cộng dồn thành sương xám; trời hoàng hôn giữ nguyên.
- Tóc đen, mũ đen, áo đen vẫn đen: trừ điểm đen của chính ảnh (một sắc chung cho cả ba kênh để không ám xanh), mở tóc ít hơn da.
- Vùng ảnh gốc không còn dữ liệu (áo đen sát mức đen) chìm vào bóng tối, không kéo thành mảng xám.
- Da ở vùng tối sâu: màu chủ yếu là nhiễu (mí mắt xanh, má cam) nên kéo một phần về một sắc da tự nhiên.
- Hai lớp màu chồng nhau cùng có Cứu sáng: lớp sau đo lại mặt trên ảnh đang vẽ, chỉ bù phần còn thiếu.
- Lưu ảnh lúc đang tìm người: RAY đợi xong rồi mới dựng bản đầy đủ.

Đo trong trình duyệt giả lập iPhone 13: tìm người 4–7 giây lần đầu của mỗi ảnh, sau đó vẽ xem trước 170–530 ms, lưu 1206×1608 mất 3 giây. Máy thật chưa đo.

## 2. Tái tạo nét mặt, không dùng API

Được, bằng GFPGAN 1.4 thu gọn (86 MB, tải một lần có hỏi trước) chạy ngay trên máy, không gửi ảnh đi. Mới ở bản này:

- AI nhìn bản đã mở sáng và khử nhiễu của mục 1 thay vì mảng đen của ảnh gốc, nên nét vẽ lại rõ và đúng khối mặt hơn.
- Bản 25 màu hiện dòng "Nét mặt chìm trong tối" / "Nét mặt đang mờ" kèm nút "✦ Tái tạo nét mặt" ở mép dưới ảnh. Xong thì dòng này thành thanh "Độ nét mặt AI". Không tự chạy, không tự tải.
- Đo mờ ngay trên khuôn mặt (`RayFaceAICore.softness`). Trên 12 ảnh thử có mặt: 2 ảnh rung tay báo mờ, 10 ảnh nét không báo.

Giới hạn cần nói rõ với người dùng: ảnh gốc không còn dữ liệu thì chi tiết là AI đoán, có thể hơi khác người thật; tóc và áo không được tái tạo; mỗi mặt mất khoảng 10–40 giây; một phần giấy phép của GFPGAN là phi thương mại.

## 3. Rõ nét phim

Đo dải chi tiết 1–3 px của 25 màu so với ảnh gốc trên bốn ảnh nét. Chín màu dịu làm chi tiết yếu đi (tông phẳng kéo theo vân da, sợi tóc). Tăng "Chi tiết" riêng cho chín màu này; đường tông và màu giữ nguyên.

| Màu (1,00 = ngang ảnh gốc) | Trước | Sau |
|---|---|---|
| Flash trắng | 0,71–0,85 | 0,79–1,01 |
| Mảnh nhớ | 0,78–0,86 | 0,86–1,02 |
| Đêm flash | 0,79–0,93 | 0,85–1,03 |
| Pastel hồng | 0,84–0,92 | 0,91–1,03 |
| Ngược nắng HK | 0,85–0,94 | 0,89–1,02 |
| Sương lạnh | 0,87–0,95 | 0,91–1,01 |
| Sepia | 0,90–0,96 | 0,93–1,02 |
| Portra ấm | 0,91–1,00 | 0,93–1,03 |
| Vàng hoài cổ | 0,94–1,04 | 0,95–1,07 |

Bộ 90 màu không đổi.

## Kiểm thử

`test/person-rescue.test.cjs` (8 bài) và `test/film-rescue.test.cjs`.

Tổng `npm test`: 1391 bài, 1388 đạt, 3 bỏ qua, 0 lỗi (bài kiểm AI mặt được cập nhật theo bước mở sáng mới).
