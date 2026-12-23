# v222 – Sửa 4 lỗi hiển thị (chân tóc, sọc tóc, phông méo, quầng tím quanh môi)

Yêu cầu: sửa đúng nguyên nhân, sửa tối thiểu, không đổi giao diện, preset, undo/redo, export, không đổi đường nét gương mặt.
Ảnh thử là ảnh ngược sáng của người dùng (không đưa vào repo), cùng một bộ thông số cho mọi lần so trước/sau.

## Nguyên nhân và cách sửa

| Lỗi | Nguyên nhân trong code | Sửa |
| --- | --- | --- |
| 1. Nền lem lên chân tóc | Đèn mặt và bước làm mịn da của Flash máy ảnh, cùng mặt nạ nền của Makeup, lan ra ngoài da vì bản đồ da/tóc (256 px) gọi chân tóc là da | `light-recovery-core.js`: cờ `skinEdge` trừ tóc khỏi phần da, viền mềm về phía trong trán. `makeup-lab/lab.js`: `hairlineGuard` nhìn màu ngay trên ảnh để tách chân tóc và tóc con |
| 2. Sọc cắt ngang sợi | Bước uốn vẽ và chải sợi theo góc quanh mặt chứ không theo sợi thật; bước phồng kéo giãn chân tóc tới 2,7 lần nên hạt ảnh thành sọc | `hair-style-core.js`: chải và vẽ theo hướng sợi đo được, chỗ hai hướng không khớp thì không vẽ. `hair-volume-core.js`: giãn tối đa khoảng 2 lần, thêm hạt không giãn |
| 3. Phông bị kéo méo | Tóc bay thưa bị coi là tóc đặc nên tường phía sau đi theo tóc | Đo độ dày tóc (`thick`): màu mỗi ô nằm đâu giữa màu tóc và màu phông, và có lấm tấm sợi/khe hay không. Tóc càng thưa thì uốn và phồng càng nhẹ. Cạnh phông có hoa văn, viền tóc không lùi vào để khỏi phải bịa phông |
| 4. Quầng tím quanh môi | Flash xoay màu của cả khuôn mặt cùng một góc; da quanh môi vốn đã hồng nên bị xoay quá sang tím | Mỗi điểm chỉ được xoay tới sắc da đích, không vượt (cùng cờ `skinEdge`) |

## Giữ nguyên

- Công thức và lớp đã lưu trước v222 không có `skinEdge` nên hiện đúng từng điểm như cũ. Bấm lại Flash máy ảnh hoặc AI tự cứu sáng thì
  có bản mới.
- Uốn, phồng và mặt nạ nền không lưu ảnh kết quả mà tính lại, nên phiên đang mở dùng cách mới ngay.
- Không thêm nút, chữ, thanh trượt hay tệp mới trong app.

## Kiểm tra

- `test/display-faults-v222.test.cjs`: chân tóc, sắc da quanh môi, độ giãn, sợi thật không bị chải ngang, tóc bay và sọc tường đứng yên,
  vệt bóng trên tóc đặc không bị nhầm là tóc thưa.
- `test/makeup-lab-hairline.test.cjs`: mặt nạ nền dừng ở chân tóc, chừa tóc con, giữa trán vẫn phủ đủ.
- Cả app trên ảnh ngược sáng sau từng lỗi; hai ảnh đủ sáng không đeo kính; lõi tóc trên năm ảnh thường (sóng, hippy, phồng 100).

## Còn hạn chế

- Kéo Xoăn lên 100 ở chỗ tóc giáp phông, vẫn còn vài gợn rất nhẹ ở viền.
- Màu nhuộm tóc dừng sát chân tóc, chừa vài điểm ảnh ở mép da.
