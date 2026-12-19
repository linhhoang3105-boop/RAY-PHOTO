# v201 — Xoăn hippy: hết đốm vân xoáy ở mọi kiểu chia lọn

## Phản hồi
- Ở v200 có ghi chú: chỗ tóc gặp mép áo đôi khi có một đốm vân xoáy nhỏ, giống con mắt. Kiểu 1 cũng có, ví dụ góc dưới trái IMG_6933. Kiểu 2 có đốm cạnh cằm IMG_6933, Kiểu 4 có đốm cạnh kẹp áo IMG_6908.
- Lời nhắn: "làm đi", tức là sửa luôn cho cả 4 kiểu, kể cả Kiểu 1.

## Nguyên nhân
- Hai lọn cạnh nhau uốn ngược chiều (lọn ra, lọn vào) trên một khe rất hẹp. Ở khe đó độ dịch đổi chiều quá gấp, nên tóc bị gập lật lên chính nó: ảnh lấy lại một mảng tóc hai lần, lần sau bị lật ngược, thành vòng tròn đồng tâm như vân đá.
- Đã thử tắt ánh sáng bóng, tắt chải tóc, đổi cách lấp nền sau tóc: đốm vẫn còn. Đo độ co giãn của phép uốn ngay tại đốm thì thấy âm (−1,5), tức là gập thật.
- Trước khi sửa, phần tóc bị gập là 2–5 % ở Kiểu 1 và tới 13 % ở bản thử đầu của các kiểu khác.

## Cách làm (`hair-style-core.js`, hàm `unfold`)
- Sau khi tính xong độ dịch của sóng (cả phần đẩy ra mép tóc), tìm các ô mà tóc bị gập hoặc bị ép còn dưới 1/5.
- Chỉ ở các ô đó, nới rộng ra một chút (0,022 lần cỡ mặt) và làm mờ độ dịch (0,03 lần cỡ mặt), để hai lọn chuyển mềm dần sang nhau thay vì gập.
- Lặp tối đa 8 lượt, dừng sớm khi không còn ô nào gập.
- Da mặt không bị đụng tới. Chỗ không gập giữ nguyên độ dịch như cũ, sóng không nông đi.
- Chỉ áp cho Xoăn hippy. Sóng, Lọn to và Duỗi giống hệt v200 từng điểm ảnh.

## Kiểm tra
- **Đo độ gập** (3 ảnh × Kiểu 1–4 × Đều, Vừa, Mạnh): 0 % ô bị gập. Chỗ bị ép nhất vẫn còn 0,15–0,27.
- **Trực quan:**
  - IMG_6908 1600 px: đốm mắt cạnh kẹp áo ở Kiểu 4 hết; vân đá phía trên ngực ở Kiểu 4 hết.
  - IMG_6933: đốm góc dưới trái ở Kiểu 1 hết; đốm cạnh cằm ở Kiểu 2 hết.
  - IMG_6853: Kiểu 1 nhìn như cũ.
- **Kiểu 1 đổi bao nhiêu** (ảnh 800 px, điểm ảnh lệch hơn 6 mức): IMG_6908 12,2 %, IMG_6933 13,9 %, IMG_6853 14,7 % vùng tóc uốn. Đó đúng là các khe lọn từng gập; dáng sóng chung giữ nguyên.
- **Thời gian (Node):** IMG_6908 1600 px 1,86 s (v200: 1,79 s).
- **`test/hair-style.test.cjs`** (24 test, đều đạt). Test mới: hai lọn uốn lệch nửa vòng trên khe 3 ô thì gập trên 100 ô; sau `unfold` không còn ô gập, không chỗ nào ép dưới 1/5; xa khe sóng giữ nguyên, đủ sâu; vùng mặt giữ nguyên; sóng không gập thì không đổi.
