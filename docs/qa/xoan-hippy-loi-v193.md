# v193 — Xoăn hippy lơi, chia tép từ đỉnh đầu

## Phản hồi
- Ảnh IMG_7196: v192 chạy ở Sóng nhỏ, Cỡ lọn 15. Lọn xoắn tít, dày như len.
- Ảnh mẫu IMG_7198, IMG_7197 (tìm "xoăn hippie"): kiểu uốn Hàn tóc dài.
  - Sóng chữ S lơi, rủ thẳng xuống.
  - Tóc chia thành từng tép to, rõ.
  - Gợn từ gần đỉnh đầu.
- Lời nhắn: "xoăn hippy k ổn nó phải duỗi ra tự nhiên hơn, nó chính xoăn lơi nhưng xoăn từ đỉnh đầu xuống, và chia thành các tép tóc cẩn thận".
- Sau bản thử đầu, ảnh IMG_7199 (cận cảnh v192 và v193): "đừng để tóc phồng trên thành cục như thế".
  - Bên phải đường ngôi, đỉnh đầu là một khối tối mịn không có sợi.
  - Lý do: các tép bắt đầu thấp hơn mép tóc trên, nên lớp tóc tối bên dưới lộ ra thành khối.

## Cách làm mới (`hair-style-core.js`, kind `'hippy'`)
1. **Tép to hơn.**
   - Khoảng cách giữa các tép: (0,10 + 0,12 × Cỡ lọn) × cỡ mặt. v192 là (0,035 + 0,07 × Cỡ lọn) × cỡ mặt.
   - Ở Cỡ lọn 50, mỗi tép rộng hơn khoảng 2,3 lần.
   - Bề ngang mỗi tép bằng 1,2 lần khoảng cách đó, nên các tép chồng mép lên nhau như tóc thật.
2. **Sóng lơi, rủ xuống.**
   - Bán kính xoắn: (0,12 + 0,2 × Xoăn) × bề ngang tép. v192 là (0,15 + 0,24 × Xoăn).
   - Bước sóng: (2,6 − 0,8 × Xoăn) × bề ngang tép. v192 là (3,1 − Xoăn).
   - Tép to nên mỗi sóng dài, và đường lọn kéo thẳng xuống chứ không cuộn tròn như lò xo.
3. **Mỗi tép chia 4 tép con.**
   - Mỗi tép con có chỗ riêng trong tép và lệch pha một chút (±0,3 rad).
   - Sợi trong tép con gom sát (0,35 bề ngang tép), nên nhìn ra từng tép tóc rõ ràng, có khe giữa các tép.
4. **Từ đỉnh đầu.**
   - Khi vùng xoăn bắt đầu từ 0 %, chân tóc nhận đủ kiểu mới, không còn mảng tóc cũ sáng xám ở đỉnh đầu.
   - Chân tép uốn nhẹ (20 %), đủ sóng sau một bước sóng (v192: 30 %, sau 1,5 bước).
   - Phần đỉnh đầu (16 % chiều dài đầu tiên tính từ đỉnh) giữ lớp tóc tối bên dưới, không kéo màu tường vào. Đầu tròn, không bị hõm.
5. **Đỉnh đầu chải xuôi, không thành khối.**
   - Thêm lớp thứ tư nằm dưới cùng: sợi mảnh gần như thẳng, chải từ đường ngôi xuống.
     - Khoảng cách giữa các tép của lớp này bằng 0,35 lần tép thường.
     - Chỉ có ở 30 % chiều dài đầu tiên tính từ đỉnh, mờ dần từ 16 %.
   - Ở đỉnh đầu, sóng chỉ còn 30 % độ lượn. Sóng lượn đủ từ 30 % chiều dài trở xuống.
   - Kết quả: đỉnh đầu có sợi, ôm theo dáng đầu. Hết khối tối mịn, tép không vểnh ra ở mép trên.
   - Các đường tép của lớp này chỉ dò đến 30 % chiều dài, nên chỉ chậm thêm khoảng 0,3 s.
6. **Cạnh mặt.**
   - Nơi tóc cũ sát mặt, hoặc nơi điểm soi gương rơi vào mặt, tóc cũ chỉ tối xuống làm nền.
   - Hết dải màu da mờ bên cạnh đường ngôi.
7. **Giao diện.**
   - Bấm Xoăn hippy khi đang tắt xoăn thì bật 60, như các kiểu khác. v192 bật 80.
   - Lời gợi ý được viết lại.
8. **Giữ như v192:**
   - Ba lớp tép.
   - Bộ đệm độ sâu.
   - Bóng sáng trên mỗi vòng.
   - Mỗi tép có hạt giống riêng, nên ảnh xem trước và ảnh lưu giống nhau.
   - Mặt, tay, nền và người khác giữ nguyên.

## Kiểm tra
- **Ảnh IMG_6933, Node, 2448×1836, Xoăn 60, Cỡ lọn 50:**
  - Dựng 3,9–4,4 s. v192 cùng mức mất 3,1 s.
  - Đã thử các mức: Cỡ lọn 15 / 50 / 85, Xoăn 30 / 90, ảnh phóng to vùng đỉnh đầu.
  - Đỉnh đầu ở Cỡ lọn 15, 50, 85: có sợi chải xuôi, không còn khối tối.
- **Bốn ảnh khác** (tóc dài ngoài trời, tóc xoăn ngược sáng, áo len, ảnh hai người): không lỗi.
- **Bản thử có thanh chỉnh và bản trong app ra từng điểm ảnh giống nhau.**
- **`test/hair-style.test.cjs`:**
  - Độ nghiêng sợi giờ yêu cầu > 28° và lớn hơn Lọn to. Ảnh thử: hippy 33°, Lọn to 31°, ở Xoăn 80. Sóng lơi nên nghiêng ít hơn lò xo v192.
  - Bấm Xoăn hippy giờ bật 60.
  - Các kiểm tra khác giữ nguyên: đỉnh đầu, mặt, tay, nền, người khác, Chỉ đuôi, xem trước giống ảnh đầy đủ.

## Còn lại
- Sợi tóc rủ trên mặt vẫn thẳng.
- Sợi bay lơ thơ phía trên đầu (ngoài vùng tóc) vẫn thẳng.
