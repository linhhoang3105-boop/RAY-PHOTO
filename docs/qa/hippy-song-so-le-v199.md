# v199 — Xoăn hippy: sóng so le, lọn ra lọn vào

## Phản hồi
- Lời nhắn: "có thể điều chỉnh sóng, ko cần đều nhau, cái ra cái vào".
- Ở v198, cả mái tóc gợn cùng một nhịp như Sóng, nhìn đều quá.
- Muốn: các lọn không đều nhau. Lọn này phồng ra thì lọn bên cạnh thụt vào.

## Cách làm (`hair-style-core.js`)
- **Chia tóc thành lọn theo chiều tóc.**
  - Lấy nhiễu mịn, cỡ chừng một lọn. Kéo dài nhiễu theo chiều rủ của tóc, xa khoảng 3 bước sóng mỗi phía, tính trên lưới thô cho nhanh (`lockField`).
  - Kết quả: một giá trị giữ gần như nguyên dọc một lọn và đổi khi sang lọn bên cạnh. Cắt giá trị đó thành từng dải, mỗi dải là một lọn.
  - Mép lọn chạy theo chiều sợi tóc, nên chỗ hai lọn tách nhau trông như khe giữa hai lọn thật.
- **Mỗi lọn có nhịp riêng.**
  - Pha: lọn sau lệch lọn trước khoảng nửa vòng sóng (π ± 0,3π). Lọn này ra thì lọn kế vào.
  - Độ sâu: 0,65–1,35 lần.
  - Bước sóng: ±10 %.
- **Chỗ hai lọn tách nhau có bóng tối nhẹ.**
- **Làm mượt chỗ hai lọn gặp nhau** (bán kính 0,03 lần cỡ mặt), để tóc không bị rách.
  - Làm mượt sóng đầy đủ trước, rồi mới nhân với độ mạnh từng chỗ.
  - Nếu làm ngược lại, mép mặt cạnh tai có một vạch cứng. Lỗi này thấy trên IMG_6933 ở bản thử đầu.
- **Sóng sâu hơn một chút:** 0,18 thay vì 0,16.
  - Lý do: khi các lọn lệch nhịp, nhìn tổng thể sóng nông hơn. Tăng nhẹ để phần dài vẫn gợn ngang Sóng.
- **Giữ nguyên từ v198:** sóng chạy từ đỉnh đầu, giữ ngôi, mặt sạch, đỉnh đầu không chải.
- **Sóng, Lọn to và Duỗi không đổi.** Đã kiểm tra trên 3 ảnh: giống hệt v198 từng điểm ảnh.

## Các bản đã thử
- **Lấy toạ độ ngang từ đỉnh đầu** (như Lọn to). Toạ độ gần như không đổi trên cả mảng tóc lớn, nên chỉ có 2–3 lọn. Mép các mảng có vạch cứng cạnh tai.
- **Pha đổi mượt theo chiều ngang, không chia lọn.** Đỉnh sóng bị chéo, nhìn như vân gỗ, vân đá. Mép ngoài tóc bị răng cưa.
- **Chia lọn, nhưng kéo dài ngắn (1,2 bước sóng) và chia dày.** Nhiều lọn nhỏ li ti, tóc trông xoăn tít, rối.
- **Bản chọn:** kéo dài 3 bước sóng, mỗi lọn rộng 1 độ lệch chuẩn. Lọn dài suốt chiều tóc, rõ ràng, không rối.

## Kiểm tra
- **Trực quan.** Node, 800 px và 1600 px, Xoăn 52, Sóng lơi:
  - IMG_6908: hai bên có lọn ra lọn vào, không đều như v198. Ngôi giữ, mặt sạch.
  - IMG_6933: bên trái các lọn lệch nhịp rõ. Cạnh tai không còn vạch.
  - IMG_6853: sóng lơi tự nhiên, lọn so le nhẹ.
- **Thời gian (Node):**

  | Ảnh | Cỡ | v198 | v199 |
  |---|---|---|---|
  | IMG_6908 | 800 px | 1,4–1,6 s | 1,7 s |
  | IMG_6933 | 800 px | 1,3–1,6 s | 1,4 s |
  | IMG_6853 | 800 px | 1,1–1,3 s | 1,5 s |
  | IMG_6908 | 1600 px | 2,4 s | 2,7 s |

- **`test/hair-style.test.cjs`** (21 test, đều đạt):
  - **Test mới: lọn không cùng nhịp.**
    - Toạ độ lọn đổi theo chiều ngang nhiều gấp 2–4,5 lần so với dọc theo tóc (đòi hỏi trên 1,8 lần).
    - Phần dài có 4–6 lọn cạnh nhau (đòi hỏi ít nhất 3).
    - Chạy lại ra y hệt. Người khác trong ảnh có lọn khác.
    - Đã thử ở 2 cỡ ảnh và 3 cỡ lọn.
  - **Test chính.**
    - Đỉnh đầu đổi 47,4 (Sóng 18,0).
    - Độ nghiêng sợi phần trên là 26,6° (Sóng 12,4°); phần dài là 25,3° (Sóng 25,6°).
    - Mặt, tay, nền xa, vùng "Chỉ đuôi" và người bên cạnh vẫn giữ.
  - **Test tóc trên mặt.** Tóc rủ trên mặt đổi 0,2–0,3 (cạnh mặt 64); da không đổi.
  - **Test giữ ngôi, màu dưới ánh sáng, vân sợi:** vẫn đạt.

## Còn lại
- Lọn chia ngẫu nhiên nhưng cố định theo từng người: chạy lại vẫn ra đúng như cũ. Chưa có nút để đổi kiểu chia lọn khác.
