# v267 · Uốn tóc trên đầu nghiêng, và phần tóc nằm dưới bàn tay

Người dùng gửi ảnh màn hình iPhone: ảnh tự chụp hai người, Xoăn hippy, Ra vào 82, kèm lời "xoăn này bị lỗi nè". Người bên trái đỉnh đầu đầy vân xoáy và lõm một mảng, còn tóc dưới bàn tay thẳng đơ.

## Nguyên nhân

1. **Đỉnh đầu xoáy, lõm.** Lõi uốn coi đầu nào cũng đứng thẳng theo cạnh ảnh. Hai người này nghiêng 51° và 38°, nên đường ngôi, đỉnh đầu và hai bên đều tìm sai chỗ.
2. **Tóc dưới tay không xoăn.** Lõi đi dọc mái tóc từ chân tới ngọn. Chỗ đi xuyên qua tay so sánh `cost === 1.6` trên mảng 32 bit, mà 1.6 cất vào đó không còn đúng bằng 1.6, nên không bao giờ qua được. Tóc dưới tay bị coi là không nối với đầu.

## Sửa

- `hair-style-core.js` `headOf()`: tâm, cỡ và độ nghiêng của đầu lấy từ các điểm trên mặt. Nghiêng quá khoảng 11° thì mọi phép đo đi theo trục của đầu.
- `join`: tóc đi tiếp qua tay, cánh tay, vai của chính người đó.
- Tóc nối được rồi thì sinh ra vài lỗi mới, đã chặn: màu tay hoặc áo lọt vào tóc sát mép; gọng kính sát mặt bị cong; lọn tóc hẹp uốn "Lọn to" hết cỡ thì hở áo ở giữa (độ sâu sóng nay không vượt quá bề rộng lọn).
- `hair-style.js`: dấu `hairHead` đặt khi người dùng chỉnh kiểu tóc. Nháp, công thức cũ không có dấu này thì ra đúng từng điểm ảnh như trước; chạm vào một thanh hay nút kiểu tóc là sang cách mới.

## Đã thử

- 15 ảnh thật (không lưu trong kho mã), Xoăn hippy và Sóng: không có dấu thì 0 byte khác v266; có dấu thì soi phóng to từng ảnh.
- Ảnh của người dùng: cả ba kiểu, duỗi, Siêu nhỏ, Sóng to, mức 100.
- App thật trên Chromium khổ iPhone, cả hai bản: uốn từng người bằng nút, cả hai đều ra.
- `test/uon-toc-nghieng-v267.test.cjs`, `test/hair-style.test.cjs`.

## Giới hạn

- Chưa thử trên iPhone thật.
- Uốn lần đầu cho một ảnh lâu hơn khoảng 20–30% (ảnh 1500 px, máy thử: 2,5 giây lên khoảng 3,2 giây).
- Lọn tóc hẹp uốn "Lọn to" cỡ lớn sẽ gợn nhẹ, vì sóng rộng hơn lọn thì hở nền.
