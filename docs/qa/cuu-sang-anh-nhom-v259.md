# v259 · Cứu sáng ảnh nhóm chụp tối

Người dùng gửi một ảnh nhóm chụp đêm: khoảng mười hai người ngồi vòng tròn, đèn flash trên máy chỉ tới được một phần, những người bên phải chìm trong tối. Cứu sáng của v258 gần như không làm gì với ảnh này.

## Nguyên nhân

1. **Không thấy ai.** Mỗi mặt chỉ chiếm khoảng 4–5% bề ngang ảnh nên lượt nhận diện cả khung không thấy mặt nào (hoặc chỉ một mặt). Không có mặt thì không có đèn cho người.
2. **Đèn cho một người không hợp cho cả nhóm.** Đèn cũ để lại vệt xám giữa các đầu người và một viền sáng sát má, còn tường ngay sau lưng vẫn tối.
3. **Bước tự kiểm tắt nhầm.** Tường và sàn sáng lên cùng người bị hiểu là quầng sáng, lớp đèn bị tắt.

## Đã sửa

| Phần | Cách làm |
| --- | --- |
| Tìm mặt (`beauty-runtime.js`) | Chia ảnh thành các ô gối nhau, mỗi ô nhìn hai lần (nguyên bản và bản nâng sáng), gộp mặt trùng, bỏ mặt nằm ngoài vùng người. Chỉ nhận là ảnh nhóm khi có từ ba mặt. |
| Khi nào tìm thêm | Không thấy mặt nào, hoặc mới thấy 1–4 mặt nhỏ mà trong ảnh vẫn còn tóc và da của người khác. Ảnh một hai người không tốn thêm lượt nào. |
| Da đoán bừa | Mảng "da" mô hình đoán trên chỗ đen kịt (quần đen, nền đêm) bị bỏ, hết đốm nâu đỏ. |
| Đèn nhóm (`person-rescue-core.js`, khóa `group:1`) | Người càng xa flash càng được bù nhiều, người đã sáng gần như giữ nguyên. Ánh sáng lan rộng hơn ra tường và sàn, tắt dần êm, tường giữ màu của chính nó. Chỗ đen kịt không có gì để cứu thì để đen, không thành mảng xám. |
| Tự kiểm (`ai-light-recovery-review.js`) | Ngưỡng quầng sáng riêng cho đèn nhóm. Quầng sáng thật vẫn bị bắt. |

Màu phim có Cứu sáng dùng cùng đèn nhóm này.

## Kiểm tra

- Ảnh của người dùng, bản sáng hơn và bản tối hơn của nó: 9, 8 và 9 mặt, không có mặt giả; ba bản đều qua bước tự kiểm.
- 76 ảnh khác đã dùng trong dự án: 74 ảnh cho kết quả nhận diện và đèn giống hệt v258 từng điểm; hai ảnh khác đi là ảnh chụp màn hình có nhiều chân dung, mặt tìm được đều là mặt thật.
- AI tự cứu sáng, Flash máy ảnh và Flash phim tối ấm đều chiếu đủ cả nhóm.
- `test/anh-nhom-v259.test.cjs` dùng hình vẽ và mô hình giả, không có ảnh người dùng.

## Giới hạn

- Mặt gần như đen hẳn trong ảnh gốc thì sáng lên được nhưng ít chi tiết: máy không ghi lại chi tiết ở đó.
- Người quay lưng hoặc che kín mặt không được tính là một mặt; họ vẫn sáng lên theo cả nhóm.
- Tìm từng người trong ảnh nhóm lâu hơn ảnh thường vài giây.
