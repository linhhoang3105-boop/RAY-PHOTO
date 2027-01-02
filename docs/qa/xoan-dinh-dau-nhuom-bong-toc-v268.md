# v268 · Xoăn hippy rõ từ đỉnh đầu, và nhuộm hết phần tóc trong bóng

Người dùng trả lời ảnh trước/sau của v267: "có, với cả xoăn bên trái chỉ xoăn đuôi lại k xoăn đầu, sửa nốt". "Có" là đồng ý sửa hai mảng đen trên lọn tóc dưới của người bên phải khi nhuộm.

## Nguyên nhân

1. **Đầu không thấy xoăn.** Sóng trên đầu chỉ sâu bằng 60% phần đuôi, bước sóng lại dài so với đoạn tóc ngắn ở đó. Các lọn nhỏ sát nhau lượn ngược nhau nên triệt tiêu, chỉ còn vệt loang. Phần đó cũng không được chải và không có bóng của nếp gấp.
2. **Hai mảng đen khi nhuộm.** Luật v258 chừa "vải đen không có màu của tóc" (ve áo khoác lẫn trong đuôi tóc). Tóc nâu nằm trong bóng cũng đen và không còn màu nên bị coi là vải.

## Sửa

- `hair-style-core.js`, cờ `top`: ở chân tóc sóng ngắn hơn (`TL`) và sâu hơn (`TA`), các lọn gần cùng nhịp (`TT`), rồi mở dần về như cũ từ khoảng giữa mái tóc. Chải từ sát đường ngôi. Chỗ không thấy sợi tóc (ảnh mù sương, ngược sáng) thì không thêm bóng của nếp gấp. Tóc sát ngón tay đặt ở má được thả ra, chỗ gọng kính vẫn khóa.
- `hair-tone-core.js`, cờ `shade`: xét từng mảng tối liền nhau. Nơi AI nhận tóc chắc chắn trên cả mảng (trung bình trên 84%) là bóng của chính mái tóc, nhuộm cùng. Nơi AI nửa tin nửa ngờ (dưới 74%) là vải, để yên.
- Nháp, công thức cũ: `hairHead` bằng 1 và `hairDye2` bằng 1 ra đúng từng điểm ảnh như v267. Chạm vào một thanh hay nút là dấu lên 2, sang cách mới.

## Đã đo trên ảnh thật (không lưu trong kho mã)

- 64 ảnh nhuộm cùng một màu: 13 ảnh đổi, đều là bóng tóc được nhuộm thêm. Ba ảnh áo khoác tối vẫn sạch màu.
- Mảng tối là tóc: AI chắc 84–100%. Mảng tối là áo khoác: 15–75%.
- Xoăn hippy trên 12 ảnh khác: đường ngôi rõ, đỉnh đầu không phồng, không có vân xoáy, không cong gọng kính. Ảnh hai người còn thử thêm 6 mức kéo khác nhau.
- Sóng, Lọn to, Duỗi trên ảnh hai người: nhìn như cũ.
- App thật trên Chromium khổ iPhone, cả hai bản: uốn rồi nhuộm từng người, cả hai đều ra.
- `test/uon-nhuom-v268.test.cjs`, `test/hair-style.test.cjs`, `test/hair-tone-v258.test.cjs`.

## Giới hạn

- Chưa thử trên iPhone thật.
- Ra vào bằng 0 (mọi lọn cùng nhịp) thì đầu trông gần như v267, vì vốn đã không triệt tiêu.
- Đoạn tóc sát ngón tay vẫn ít sóng hơn, để ngón tay không bị méo.
- Áo đen mà AI nhận chắc chắn là tóc thì sẽ bị nhuộm.
- Mặt rất nhỏ trong ảnh (khoảng 80 điểm ảnh bề ngang) thì app có thể không tìm ra đường ngôi; khi đó đường ngôi lượn theo sóng, phóng to mới thấy.
