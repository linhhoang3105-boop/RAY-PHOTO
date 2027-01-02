# v269 · Xoăn ăn đủ mái tóc trong ảnh nhóm, Sóng và Lọn to thấy rõ ngay

Người dùng gửi một ảnh bốn người: "xoăn k ăn tóc, đối với ảnh này gần như k hiệu quả kiểm tra nút xoăn".

## Nguyên nhân

Ba nút Sóng, Lọn to, Xoăn hippy đều đặt đúng giá trị. Lỗi nằm ở kết quả:

1. **Tóc bị chia nhầm người.** Người tóc dài ngồi sau một người tóc ngắn có gương mặt to hơn, sát máy ảnh hơn. Gần nửa mái tóc dài nằm cạnh gương mặt đó nên bị tính là tóc của người tóc ngắn. Uốn hay nhuộm người tóc dài chỉ ăn nửa còn lại.
2. **Sóng và Lọn to quá nhẹ ở mức mặc định.** Lọn chỉ lệch 2–4% chiều cao gương mặt, ảnh nhóm mặt nhỏ nên gần như không thấy. Hệ số chặn cạnh quần áo, chặn ở dải tóc hẹp và đoạn đầu sóng vào chậm cộng dồn lại.
3. **Ngón tay giơ trước tóc bị uốn theo** khi AI không nhận ngón tay là da.

## Sửa

- `hair-owner-core.js` (tệp mới): mỗi người bắt đầu từ tóc ở trán và đỉnh đầu, rồi lần theo chiều sợi tóc. Đi dọc sợi thì rẻ; cắt ngang sợi, qua mép màu hay chỗ tóc mỏng thì đắt. Người đội mũ bắt đầu từ tóc cạnh mặt, tính thêm quãng đường từ đỉnh đầu để không giành tóc dài của người bên. Chỗ không ai lần tới giữ chủ cũ. Một gương mặt bị tìm ra hai lần thì chỉ nhận tóc một lần.
- `beauty-runtime.js`: gọi phần trên sau khi app chia người (chỉ khi có từ hai người). Có lỗi gì thì giữ cách chia cũ.
- `hair-style-core.js`, cờ `full`: sóng ngắn hơn và lượn sâu hơn, vào nhanh hơn; tóc ít chạm dưới cằm thì sóng bắt đầu từ ngang má. Ngón tay, bàn tay trước tóc được nhận ra theo màu da của gương mặt và đứng yên. Gương mặt của người khác trong ảnh (cả xương hàm và tai) cũng bị khóa: sóng tóc của người ngồi sau không lấn lên má người ngồi trước.
- Nháp, công thức cũ: `hairHead` từ 2 trở xuống ra đúng từng điểm ảnh như v268. Chạm vào một thanh hay nút của Kiểu tóc là dấu lên 3, sang cách mới. Cách chia tóc của nháp cũ giữ nguyên đến khi bấm nhận diện lại.

## Đã đo trên ảnh thật (không lưu trong kho mã)

- Ảnh bốn người, chạy trong app (v268 trên trang thật, v269 trên máy): tóc của người tóc dài từ 8.454 lên 14.371 ô bản đồ, người tóc ngắn phía trước từ 12.744 còn 7.319.
- Nhuộm tóc dùng chung cách chia này: trước chỉ nửa đầu đổi màu, giờ cả mái. Màu vẫn lem một chút ở cổ tay áo (v268 cũng vậy) và ở đầu một thanh gỗ sát đỉnh đầu khi phóng to.
- 9 ảnh nhiều người: không ảnh nào chia kém hơn. Ảnh hai người đứng sát nhau (một người đội mũ): lọn tóc dài trước đây không có chủ nay về đúng người.
- Sóng, Lọn to, Xoăn hippy trên 8 ảnh một người và 3 ảnh nhóm: sóng rõ hơn, chân tóc vẫn thẳng, mặt và kính đứng yên.
- App thật trên Chromium khổ iPhone: quét, chọn từng người, bấm từng nút.
- `test/xoan-nhom-v269.test.cjs`, `test/hair-style.test.cjs`.

## Giới hạn

- Chưa thử trên iPhone thật.
- Tóc bị tay và áo che gần hết (người tay chống má) thì Sóng và Lọn to chỉ thấy nhẹ; Xoăn hippy rõ hơn.
- Hai mái tóc cùng màu đan vào nhau thì vài lọn sát ranh giới vẫn có thể tính nhầm người.
- Xoăn hippy vẫn làm gợn nhẹ tai nghe choàng hoặc băng đô đeo trên đỉnh đầu (v268 cũng vậy), vì AI tính phần đó là tóc.
