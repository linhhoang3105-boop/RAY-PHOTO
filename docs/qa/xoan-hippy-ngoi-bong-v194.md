# v194 — Xoăn hippy giữ ngôi, đỉnh đầu gọn, bồng cân hai bên mặt

## Phản hồi
- Ảnh mẫu IMG_7197 (tóc giả xoăn hippy dài, rẽ ngôi giữa).
- Lời nhắn: "vấn đề bà đang mất ngôi, với ảnh làm thật, luôn có độ bồng cân bằng với tỷ lệ gương mặt, độ xoăn ok nhưng bên trên bồng cả tóc phải thế, trên đầu tỷ lệ tóc đang bất thường làm gương mặt k cân đối".
- Lỗi ở v193, trên ảnh IMG_6933:
  - Lọn vẽ đè qua đường ngôi.
  - Đỉnh đầu phồng cao, sợi và lọn vểnh ra ngoài dáng đầu.
  - Bên phải (tóc mỏng, ôm mặt) vẫn mỏng, nên mặt lệch một bên.
- Độ xoăn giữ nguyên như v193.

## Cách làm mới (`hair-style-core.js`, kind `'hippy'`)
1. **Giữ đường ngôi.**
   - Tìm ngôi ở phía trên trán: chỗ hướng tóc đổi chiều, trái chải sang trái, phải chải sang phải.
   - Chỉ giữ một đường liền lớn nhất (ít nhất 4 ô). Không thấy ngôi thì bỏ qua bước này.
   - Trên đường ngôi, tóc cũ không bị xóa, và tép mới mờ đi 90 %. Vạch ngôi của ảnh gốc hiện ra.
2. **Đỉnh đầu suôn, gọn.**
   - Phía trên trán, các tép mới không vẽ ra xa hơn dáng tóc cũ một khoảng nhỏ (nới ra 15 % bề ngang tép rồi làm mềm mép).
   - Phía trên trán, tóc cũ ở lại làm nền dưới các tép mới, nên không có khe hở nhìn thấy tường.
   - Kết quả: hết "chỏm vểnh" ở thái dương phải và khe trống bên dưới nó.
3. **Bồng cân hai bên mặt.**
   - Từ thái dương trở xuống, mỗi hàng đo mép trong và mép ngoài của tóc ở hai bên mặt.
   - Bên nào hẹp hơn thì được kéo giãn ra ngoài, tới khoảng:
     - lớn nhất trong 2 mức (1,1 + 0,8 × Xoăn) × nửa bề ngang mặt và 85 % bên kia,
     - không quá 2,3 lần nửa bề ngang mặt.
   - Bên đã rộng sẵn thì giữ nguyên.
   - Hệ số giãn được làm mượt theo hàng, không quá 2,5 lần.
   - Lọn ở bên giãn được vẽ nhiều sợi hơn (tối đa ×2), nên không thưa.
   - Khung vùng tóc rộng thêm ở bên hẹp, để tóc giãn ra không bị cắt thẳng ở mép.
   - Xoăn thấp hơn 30 thì giãn ít hơn, tắt hẳn khi Xoăn 0.
4. **Không còn "răng lược" ở đỉnh đầu.**
   - Ở chỗ lọn uốn gắt, sợi ở phía ngoài khúc uốn bị bỏ, không xòe ra thành vạch.
5. **Lớp tóc nền.**
   - Chỗ tóc cũ làm nền dưới tép mới giữ vân tóc thật (làm tối đi), không còn mảng tối phẳng.
6. **Giữ như v193:** cỡ tép, độ lơi của sóng, 4 tép con, bóng sáng, ảnh xem trước giống ảnh lưu, mặt, tay, nền và người khác giữ nguyên.

## Kiểm tra
- **Ảnh IMG_6933, Node, 2448×1836, Xoăn 60, Cỡ lọn 50:**
  - Ngôi hiện rõ. Đỉnh đầu ôm sát dáng đầu. Bên phải bồng ra thành lọn ôm mặt, cân với bên trái.
  - Đã thử: Cỡ lọn 15 / 85, Xoăn 25 / 100.
  - Dựng 4,7–4,9 s. v193 cùng mức mất 4,0–4,2 s (chậm hơn khoảng 15–20 %).
- **Bốn ảnh khác** (tóc dài ngoài trời, tóc xoăn ngược sáng, áo len, ảnh hai người): không lỗi.
- **`test/hair-style.test.cjs`:**
  - Ảnh thử mới, tóc bên phải mỏng (1,15 nửa bề ngang mặt, bên trái 1,6).
    - Bên phải phải rộng thêm hơn 0,3 nửa bề ngang mặt mỗi hàng, và hơn 3 lần bên trái.
    - Bên trái rộng thêm dưới 0,15. Đỉnh đầu không cao hơn mép cũ quá 2 % chiều cao ảnh.
    - Đo được: v193 bên phải +2,4 px/hàng; v194 +20,8 px/hàng, bên trái +3,7.
  - Độ nghiêng sợi giờ yêu cầu > 28° và ít nhất 95 % Lọn to (hippy 30,7°, Lọn to 30,7°).
    - v193 là 33°. Sợi phía ngoài khúc uốn gắt bị bỏ, nên bớt đoạn nằm ngang.
  - Các kiểm tra khác giữ nguyên.

## Còn lại
- Sợi tóc rủ trên mặt vẫn thẳng.
- Sợi bay lơ thơ phía trên đầu (ngoài vùng tóc) vẫn thẳng.
- Có thể còn một vạch tối nhỏ ở đỉnh đường ngôi.
