# v195 — Xoăn hippy: tìm đường ngôi, uốn từng bên rồi cân đối

## Phản hồi
- Ảnh IMG_7202: kết quả v194 trong app, trên ảnh mới IMG_6853 (ngôi giữa, tóc dài thẳng, tay đỡ cằm). Xoăn hippy, Cỡ lọn 22.
  - Đỉnh đầu thành một khối xoăn tròn, mất đường ngôi.
- Lời nhắn: "no, ý tôi là cái đỉnh đầu... với nhìn ra vấn đề chưa? tôi thấy nên làm từng bên 1 rồi cuối cùng cân đối, chạy lệnh chung cho tóc toàn bị lỗi đỉnh đầu".
- Bản thử đầu (đỉnh đầu giữ tóc thật, suôn, sóng từ thái dương) bị chê: "v194 rẽ ngôi rõ hơn chứ ver 195 bị xẹp đỉnh rồi".
  - Bản thử đó không đưa lên link chính.
  - Bản cuối giữ độ bồng và sóng ở đỉnh như v194, chỉ thêm phần tách hai bên ở ngôi.

## Nguyên nhân
- Hướng sợi đo từ ảnh vẫn đúng: bên trái ngôi tóc chải "/", bên phải "\".
- Nhưng tóc đen ở đỉnh đầu gần như không thấy sợi (độ rõ hướng < 0,25). Ở đó v194 lấy hướng theo trục dài tính từ đỉnh đầu.
  - Hướng này lật dấu từng mảng sát ngôi, nên lọn chạy qua ngôi.
- Trong app, khung người lấy từ nhận diện nên hơi khác khung khi chạy Node. Cách tìm ngôi của v194 (chỗ hướng tóc đổi chiều) hay hụt ở đây.
  - Ví dụ IMG_6853 ở Xoăn 60: v194 không thấy ngôi, đỉnh thành một khối.

## Cách làm mới (`hair-style-core.js`, kind `'hippy'`)
1. **Tìm đường ngôi (`partingOf`).**
   - Chỉ xét các ô tóc phía trên trán có sợi rõ. Mỗi ô được tính là "chải sang trái" hoặc "chải sang phải".
   - Thử mọi đường thẳng hơi nghiêng: chân đường trong khoảng ±0,8 nửa bề ngang mặt, độ nghiêng tối đa 0,6. Chọn đường có ít ô chải sai phía nhất.
   - Chỉ nhận đường khi:
     - số ô sai dưới 6 % số ô có sợi rõ;
     - và đường chạm trán trong khoảng ±0,75 nửa bề ngang mặt.
   - Kết quả trên 6 ảnh:

     | Ảnh | Ô sai | Kết quả |
     |---|---|---|
     | IMG_6853 | 0,9 % | Ngôi giữa |
     | IMG_6933 | 2,5 % | Ngôi lệch, nghiêng đúng |
     | Ảnh tóc dài ngoài trời | 5,8 % | Nhận |
     | Ảnh ghép 2×2 | khoảng 5 % | Nhận |
     | Ảnh có mái | 8,9 % | Không nhận |
     | Ảnh tay trên đầu | 18,3 % | Không nhận |

   - Không nhận thì làm cả đầu như v194.
   - Đã thử và bỏ 2 cách khác: đường ngôi tự do (quy hoạch động), và đường theo vệt sáng. Cả hai bám theo vệt bóng và sợi bay ở đỉnh.
2. **Uốn từng bên một.**
   - Mỗi bên có trục dài riêng, tính từ đỉnh đầu của chính bên đó: ô tóc trên cùng của mỗi cột, trong khoảng ±0,5 nửa bề ngang mặt.
     - Trên cằm không được đi sang bên kia.
     - Dưới cằm, ô nào gần bên nào hơn thì thuộc bên đó.
   - Mỗi bên có hướng tóc riêng: sợi rõ thì theo sợi, không thì theo trục dài của bên đó.
   - Mỗi bên chia tép riêng. Lọn rủ từ đỉnh xuống sát hai bên ngôi, không lọn nào vắt qua ngôi.
   - Đỉnh giữ độ bồng và sóng như v194.
   - Một bên không có phần đỉnh (ngôi lệch hẳn sang một bên) thì làm cả đầu như v194. IMG_6933 rơi vào trường hợp này.
   - Đã thử cho tóc mỗi bên mọc từ chính đường ngôi rồi bỏ: lọn ở đỉnh chạy ngang, thành vệt kẻ sọc và đỉnh bẹt.
3. **Giữ đường ngôi.** Lấy đúng đường vừa tìm. Tép mới mờ đi trên đường ngôi, gần tới tận đỉnh đầu (chỉ mờ dần ở 12 % trên cùng).
4. **Cân hai bên.**
   - Bên mỏng vẫn được kéo giãn ra như v194, nhưng bắt đầu từ ngang lông mày, đủ mức ở ngang mắt (v194 bắt đầu từ thái dương).
     - Hết mảng tóc thẳng chĩa ngang ở thái dương.
   - Khi giãn, đường lọn dời ra ngoài theo độ giãn, nhưng vòng xoăn chỉ rộng theo căn bậc hai của độ giãn.
     - Vòng vẫn tròn, không thành vòng dẹt văng ngang.

## Kiểm tra
- **Trong app (Chromium, iPhone 13), IMG_6853:**
  - Xoăn 60: v194 mất ngôi, đỉnh thành khối. v195 có vạch ngôi từ trán lên.
  - Xoăn 100 / Cỡ lọn 22: v194 có lọn vắt qua ngôi. v195 giữ rãnh ngôi giữa hai bên.
  - Dựng bản đầy đủ 2,0–2,5 s (v194: 2,0–2,4 s). Không lỗi.
- **Node, IMG_6853** (2016×1512), Xoăn 100 / Cỡ lọn 22 và Xoăn 60 / Cỡ lọn 50:
  - Đỉnh bồng, sóng từ đỉnh xuống, ngôi rõ.
  - 2,4–3,0 s.
- **Node, IMG_6933** (2448×1836), Xoăn 60, Cỡ lọn 50:
  - Đỉnh như v194, ngôi lệch giữ đúng.
  - Bên phải (tóc đen, ngắn) ôm mặt, bồng từ ngang mắt.
  - 4,0–4,8 s.
- **Bốn ảnh khác** (tóc dài ngoài trời, ảnh ghép 2×2, tóc xoăn ngược sáng, áo len và tay trên đầu): không lỗi.
- **`test/hair-style.test.cjs`:**
  - Ảnh thử có thêm 2 lựa chọn:
    - `part`: đỉnh chải ra hai bên ngôi giữa;
    - `darkTop`: đỉnh tối, gần như không thấy sợi.
  - Test mới "keeps the parting", đo ở nửa dưới vùng đỉnh đầu:
    - Thay đổi trên đường ngôi phải nhỏ hơn 0,3 lần thay đổi ở hai bên.
      - v194: 18,4 so với 44,3 → trượt.
      - v195: 11,1 so với 50,6 → qua.
    - Mỗi bên vẫn chải ra xa ngôi (độ nghiêng có dấu giữ dấu, còn hơn 1/4).
  - Đỉnh đầu vẫn phải đổi ít nhất 0,7 lần phần thân tóc. Đo được 48,2 so với 64,0.
    - Bản thử "xẹp đỉnh" chỉ được 35,4 so với 63,8, nên test này chặn lỗi đó.
  - Bên mỏng: +20,9 px/hàng, bên dày +3,1 (v194: 20,7 / 3,6).
  - Độ nghiêng sợi 32,9° (Lọn to 30,7°).
- Gợi ý trong bảng Kiểu tóc: "tự tìm đường ngôi rồi uốn từng bên một từ đỉnh đầu xuống, không lọn nào vắt qua ngôi, đỉnh đầu giữ độ bồng, cuối cùng cân độ bồng hai bên mặt".

## Còn lại
- Ngôi lệch hẳn sang một bên (một bên không có đỉnh), hoặc không tìm được ngôi: vẫn làm cả đầu một lần như v194.
- Sợi bay lơ thơ ngoài vùng tóc vẫn thẳng.
