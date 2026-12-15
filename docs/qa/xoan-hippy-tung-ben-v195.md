# v195 — Xoăn hippy: tìm đường ngôi, uốn từng bên rồi cân đối

## Phản hồi
- Ảnh IMG_7202: kết quả v194 trên ảnh mới IMG_6853 (ngôi giữa, tóc dài thẳng, tay đỡ cằm), Xoăn hippy, Cỡ lọn 22.
  - Đỉnh đầu thành một khối xoăn phồng.
  - Mất đường ngôi.
- Lời nhắn: "no, ý tôi là cái đỉnh đầu... với nhìn ra vấn đề chưa? tôi thấy nên làm từng bên 1 rồi cuối cùng cân đối, chạy lệnh chung cho tóc toàn bị lỗi đỉnh đầu".

## Nguyên nhân
- Hướng sợi đo từ ảnh vẫn đúng: bên trái ngôi tóc chải "/", bên phải "\".
- Nhưng tóc đen ở đỉnh đầu gần như không thấy sợi (độ rõ hướng < 0,25).
  - Ở đó v194 lấy hướng theo trục dài tính từ đỉnh đầu, đi thẳng xuống.
  - Hướng này lật dấu từng mảng sát ngôi, nên lọn chạy ngang qua ngôi.
  - Kết quả: đỉnh rối, ngôi biến mất.
- Chạy một lần cho cả mái tóc thì đỉnh đầu là chỗ hai bên giẫm lên nhau.

## Cách làm mới (`hair-style-core.js`, kind `'hippy'`)
1. **Tìm đường ngôi (`partingOf`).**
   - Chỉ xét các ô tóc phía trên trán có sợi rõ. Mỗi ô được tính là "chải sang trái" hoặc "chải sang phải".
   - Thử mọi đường thẳng hơi nghiêng: chân đường trong khoảng ±0,8 nửa bề ngang mặt, độ nghiêng tối đa 0,6.
     - Mỗi hàng: đếm số ô chải sai phía của đường.
     - Chọn đường có ít ô sai nhất.
   - Chỉ nhận đường khi:
     - số ô sai dưới 6 % số ô có sợi rõ;
     - và đường chạm trán trong khoảng ±0,75 nửa bề ngang mặt.
   - Không nhận (tóc chải lệch một bên, có mái, tay đặt trên đầu) thì làm như v194.
   - Đã thử 6 ảnh:

     | Ảnh | Tỉ lệ ô sai | Kết quả |
     |---|---|---|
     | IMG_6853 | 0,9 % | Ngôi giữa |
     | IMG_6933 | 2,5 % | Ngôi lệch, nghiêng đúng |
     | Ảnh tóc dài ngoài trời | 5,8 % | Nhận |
     | Ảnh ghép 2×2 | khoảng 5 % | Nhận |
     | Ảnh có mái | 8,9 % | Không nhận |
     | Ảnh tay trên đầu | 18,3 % | Không nhận |

   - Trước đó đã thử 2 cách khác, đều hỏng vì bám theo vệt bóng sáng và sợi tóc bay ở đỉnh:
     - đường ngôi tự do (quy hoạch động);
     - đường theo vệt sáng.
2. **Uốn từng bên một.**
   - Mỗi bên có trục dài riêng, tính từ sát đường ngôi xuống.
     - Trên cằm không được đi sang bên kia.
     - Dưới cằm, ô nào gần bên nào hơn thì thuộc bên đó.
   - Mỗi bên có hướng tóc riêng: sợi rõ thì theo sợi, không thì theo trục dài của bên đó.
   - Mỗi bên chia tép riêng. Hai bộ tép được ghép lại, nên không tép nào vắt qua ngôi.
3. **Giữ đường ngôi.**
   - Lấy đúng đường vừa tìm.
   - Tép mới mờ đi trên đường ngôi, mờ dần lên phía đỉnh, nơi tóc khép lại.
4. **Đỉnh đầu là tóc thật.**
   - Từ ngôi xuống tới thái dương:
     - sóng thấp: 10–15 % độ lơi, đủ lơi từ 1/3 chiều dài, hoặc từ dưới thái dương;
     - tép mới mỏng đi tới 70 %;
     - tóc cũ dưới tép không bị làm tối (bớt 90 %).
   - Vì vậy đỉnh đầu giữ vệt bóng và vân tóc thật, không còn những vệt sáng thẳng kẻ sọc như vẽ.
   - Sóng mọc dần ra từ phần tóc thật đó.
5. **Cân hai bên.**
   - Bên mỏng vẫn được kéo giãn ra như v194, nhưng chỉ từ ngang mắt trở xuống.
     - Phía trên mắt không giãn, nên hết mảng tóc thẳng chĩa ngang ở thái dương (bên phải IMG_6933).
   - Khi giãn: đường lọn dời ra ngoài theo độ giãn, nhưng vòng xoăn chỉ rộng theo căn bậc hai của độ giãn.
     - Vòng vẫn tròn, không thành vòng dẹt văng ngang.

## Kiểm tra
- **IMG_6853** (2016×1512):
  - Xoăn 100 / Cỡ lọn 22 và Xoăn 60 / Cỡ lọn 50: ngôi giữa rõ, đỉnh đầu suôn, xoăn từ thái dương xuống, hai bên cân.
  - Dựng 3,3–3,8 s.
- **IMG_6933** (2448×1836), Xoăn 60, Cỡ lọn 50:
  - Ngôi lệch giữ đúng. Hết vết gấp khúc ở ngôi.
  - Bên phải (tóc đen, ngắn) ôm mặt, bồng từ ngang mắt.
  - Dựng 5,0–6,0 s, so với 4,7–4,9 s ở v194.
- **Bốn ảnh khác** (tóc dài ngoài trời, ảnh ghép 2×2, tóc xoăn ngược sáng, áo len và tay trên đầu): không lỗi.
- **`test/hair-style.test.cjs`:**
  - Ảnh thử có thêm lựa chọn `part` (đỉnh chải ra hai bên ngôi giữa) và `darkTop` (đỉnh tối, gần như không thấy sợi).
  - Test mới "keeps the parting", đo trên vùng dưới của đỉnh đầu:
    - Thay đổi trên đường ngôi phải nhỏ hơn 1/4 thay đổi ở hai bên.
      - v194: 18,4 so với 44,3 → trượt.
      - v195: 0,9 so với 28,2 → qua.
    - Mỗi bên vẫn chải ra xa ngôi.
      - Độ nghiêng có dấu bên trái 13 881 → 6 847; bên phải −12 825 → −5 186.
  - Đỉnh đầu giờ đổi ít hơn phần thân tóc (tóc thật hiện qua):
    - yêu cầu > 0,4 lần phần thân và < phần thân, và > 30;
    - đo được 35,4 so với 63,8 (v194: 50,6).
  - Bên mỏng: +19,3 px/hàng, bên dày +3,0 (v194: 20,7 / 3,6).
  - Độ nghiêng sợi 33,1° (Lọn to 30,7°).
  - Các kiểm tra khác giữ nguyên.
- Gợi ý trong bảng Kiểu tóc ghi: "tự tìm đường ngôi rồi uốn từng bên một, đỉnh đầu giữ tóc thật suôn gọn, sóng bắt đầu từ thái dương, cuối cùng cân độ bồng hai bên mặt".

## Còn lại
- Không tìm được ngôi (tóc chải lệch, có mái, tay trên đầu) thì vẫn làm cả mái một lần như v194.
- Sợi bay lơ thơ ngoài vùng tóc vẫn thẳng.
- Ở Xoăn 100 vẫn có vài sợi bay ngang ở mép tóc ngang mắt.
