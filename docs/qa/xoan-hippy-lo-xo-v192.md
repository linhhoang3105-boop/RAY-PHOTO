# v192 — Xoăn hippy thành lọn lò xo rủ xuống, hết "con nhím"

## Phản hồi
- Ảnh IMG_7195: chạy Xoăn hippy 55, Sóng lơi, trên iPhone.
- Ảnh mẫu IMG_7150: tiệm uốn hippy, tóc dài, lọn lò xo bóng rủ xuống.
- Lời nhắn: "sao như con nhím? nó phải như này bà ơi".

## Nguyên nhân
- v191 vẽ mỗi lọn là chữ S có độ nghiêng (đường trochoid). Ở mỗi khúc uốn, sợi quay vòng lại thành móc nhọn.
  - Ở viền tóc, nhất là đỉnh đầu nơi lọn chạy dọc theo viền, các móc này chĩa ra ngoài, trông như gai nhím.
- Các lọn kề nhau cùng cỡ, cùng bước, nên xếp thành hàng ngang, trông như vảy.
- Không có trước, sau: nửa sau của vòng xoắn vẽ đè lên nửa trước, nên không ra lọn lò xo.

## Cách làm mới (`hair-style-core.js`, kind `'hippy'`)
1. **Mỗi lọn là một lò xo (xoắn ốc).**
   - Bó sợi mảnh quấn quanh một đường xoắn dọc theo chiều tóc rủ. Nhìn ngang, đó là độ lệch ngang cộng với độ sâu.
   - Không còn móc quay ngược.
   - Mỗi lọn có cỡ riêng (0,65–1,35), bước xoắn riêng (2,1–3 lần bề ngang lọn), pha riêng và độ trôi pha.
2. **Bộ đệm độ sâu (Int16, 2 byte mỗi điểm ảnh).**
   - Nửa trước của mỗi vòng xoắn nằm đè lên nửa sau, và đè lên các lọn phía sau.
   - Phần bị che chỉ lộ 12 %.
   - Kết quả: mỗi vòng thành một cung chéo bóng, giữa các lọn có khe tối, giống lọn lò xo thật.
3. **Ba lớp lọn.**
   - Lớp sâu tối (60 %), lớp sau (72 %), lớp trước (100 %), cách nhau theo chiều sâu.
   - Khe giữa các lọn trước là lọn phía sau, không phải mảng tối mịn (trước đó trông mờ).
4. **Sợi dày hơn, mỗi lọn đặc hơn.**
   - Bóng sáng theo kiểu Kajiya-Kay trên mỗi vòng quay ra sáng.
   - Mặt khuất tối xuống 20 %.
5. **Viền tóc.**
   - Phần tóc cũ được làm tối thu vào sâu hơn (½ khoảng cách lọn), không còn dải tối mịn bên ngoài các lọn ở viền.
6. **Cỡ lọn và độ xoăn.**
   - Thanh Thẳng ⟷ Xoăn: 30 là sóng lơi, 80 là lọn lò xo, 100 là xoắn chặt.
   - Cỡ lọn: Sóng nhỏ là lọn nhỏ dày, Sóng to là lọn to.
7. **Giữ như v191:**
   - Đường lọn chạy một chiều từ chân đến đuôi.
   - Mỗi lọn có hạt giống riêng, nên ảnh xem trước và ảnh lưu giống nhau.
   - Mặt, tay, nền và người khác giữ nguyên.

## Kiểm tra
- **Ảnh IMG_6933, Node, 2448×1836:**
  - Dựng 2,3 s. Ở ⅓ cỡ ảnh: 0,9 s.
  - Ảnh ⅓ và ảnh đầy đủ ra cùng một bộ lọn.
  - Đã thử các mức: Cỡ lọn 15 / 85, Xoăn 30 / 100, vùng Nửa dưới.
- **Ảnh khác:**
  - Ảnh ngược sáng: hết kiểu vảy.
  - Tóc dày và ảnh hai người: ra lọn lò xo.
- **`test/hair-style.test.cjs`:**
  - Ngưỡng độ nghiêng sợi đổi thành > 35° và > 1,25 lần Lọn to (trước là 40° và 1,5 lần). Lọn lò xo có bước dài hơn nên nghiêng ít hơn chữ S cũ.
  - Các kiểm tra khác giữ nguyên: đỉnh đầu, mặt, tay, nền, người khác, Chỉ đuôi, xem trước giống ảnh đầy đủ.

## Còn lại
- Sợi tóc rủ trên mặt vẫn thẳng.
- Sợi bay lơ thơ phía trên đầu (ngoài vùng tóc) vẫn thẳng.
