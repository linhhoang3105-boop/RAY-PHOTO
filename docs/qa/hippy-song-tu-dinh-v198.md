# v198 — Xoăn hippy: uốn như Sóng, sóng chạy từ đỉnh đầu xuống

## Phản hồi
- Lời nhắn: "hippi vẫn sai, có thể dùng như xoăn sóng nhưng cho cao lên tận đỉnh đầu xuống k".
- Tức là bỏ cách vẽ lọn mới. Dùng cách của Sóng: uốn chính sợi tóc trong ảnh. Nhưng sóng phải bắt đầu ngay từ đỉnh đầu, không chỉ ở nửa dưới.

## Vì sao Sóng không lên tới đỉnh đầu
- Sóng tính chiều dài tóc từ cả vùng đỉnh đầu: mọi điểm tóc trên đỉnh đều được coi là chân tóc (chiều dài 0).
  - Vì thế ở đỉnh, sóng còn rất yếu và cả mảng chỉ dịch cùng một hướng, không thành sóng.
- Sóng còn giảm dần khi tới gần mặt (từ 1,05 đến 1,45 lần cỡ khuôn mặt), nên phần tóc từ trán lên đỉnh gần như đứng yên.

## Cách làm mới (`hair-style-core.js`)
- **Xoăn hippy giờ là sóng của chính tóc trong ảnh**, cùng cách với Sóng. Không vẽ sợi mới nữa.
  - Phần vẽ lọn mới (v191–v197) đã bỏ khỏi lõi, gồm cả tách lớp sáng, khóa màu và cân độ bồng hai bên. Lõi còn 44 KB (cũ 80 KB).
  - Màu tóc là màu tóc thật trong ảnh, nên không còn lọn xám hay tím.
- **Chiều dài tính từ đỉnh đầu.**
  - Có đường ngôi: mỗi bên tính từ chính đường ngôi và từ đỉnh của bên đó. Hai bên không nối với nhau trên cằm.
  - Không có ngôi (tóc chải lệch, có mái, tay trên đầu): tính từ đỉnh tóc quanh giữa đầu.
- **Sóng bắt đầu ngay đỉnh đầu.**
  - Sóng tăng dần trong 6 % chiều dài đầu tiên, nên đường ngôi vẫn gọn.
  - Ở đỉnh, sóng cao bằng 60 % chỗ khác; từ thái dương xuống thì đủ.
  - Sóng ngắn hơn Sóng: bước sóng (0,3 + 0,7 × Cỡ lọn) lần chiều cao mặt; Sóng là 0,45 + 0,9.
- **Giữ mặt sạch.**
  - Gần da mặt: không có sóng, và không kéo tóc đè lên da.
  - Lý do: tóc mỏng ở chân tóc bị kéo lên trán sẽ thành vệt mờ nhạt. Lỗi này thấy trên IMG_6933 ở bản thử đầu.
- **Đỉnh đầu không chải.**
  - Bước chải tóc cho bớt loang lổ chỉ bắt đầu từ 15–35 % chiều dài.
  - Ở đỉnh, tóc mỏng trên nền sáng bị chải sẽ thành mảng nhạt, nhòe (thấy trên IMG_6908 và IMG_6933).
- **Bóng tóc nhẹ hơn Sóng** (0,4 lần), để tóc nâu đỏ không ngả hồng.
- **Trả lại vân sợi nhiều hơn** (1,5 thay vì 1,2). Sóng hippy uốn gắt hơn nên khi lấy mẫu lại, sợi tóc bị mềm đi nhiều hơn.
- **Sóng và Lọn to không đổi.** Đã kiểm tra trên 3 ảnh: kết quả giống hệt v197 từng điểm ảnh.

## Kiểm tra
- **Trực quan.** Node, 800 px và 1600 px, Xoăn 52, Sóng lơi:
  - IMG_6908: sóng từ đỉnh đầu xuống hai bên, ngôi giữ, màu tóc như ảnh gốc, không có vệt mờ trên trán.
  - IMG_6933: sóng rõ từ đỉnh bên trái, mặt sạch.
  - IMG_6853: sóng tự nhiên, ngôi rõ.
- **Thời gian (Node):**

  | Ảnh | Cỡ | v197 | v198 |
  |---|---|---|---|
  | IMG_6908 | 800 px | 3,4 s | 1,4–1,6 s |
  | IMG_6933 | 800 px | 3,3 s | 1,3–1,6 s |
  | IMG_6853 | 800 px | 2,4 s | 1,1–1,3 s |
  | IMG_6908 | 1600 px | 4,4 s | 2,4 s |

- **`test/hair-style.test.cjs`** (20 test, đều đạt):
  - **Test chính, viết lại.**
    - Mặt, tay và nền xa không đổi.
    - Đỉnh đầu đổi 50,9 (Sóng chỉ 18,0).
    - Độ nghiêng sợi ở phần trên là 23,8° (Sóng 12,4°); phần dài là 29,8° (Sóng 25,6°).
    - Độ sáng tóc đổi dưới 9 %.
    - Vùng "Chỉ đuôi" và người bên cạnh vẫn giữ.
    - Bản xem trước giống bản lưu.
  - **Test giữ ngôi:** giữ nguyên, vẫn đạt.
  - **Test màu dưới ánh sáng, viết lại.** Tóc giữ màu như ảnh: tỉ lệ xanh/đỏ lệch dưới 0,07, lớp sáng mờ vẫn như ảnh.
  - **Test tóc trên mặt, viết lại.** Tóc rủ trên mặt giữ như ảnh (đổi 0,3, so với 65 ở cạnh mặt); da không đổi.
  - **Test vân sợi:** thêm Xoăn hippy. Tỉ lệ đo được 1,30 / 1,03 / 0,80 / 0,91, gần bằng Sóng.
  - **Bỏ:** test "chấm của sợi vẽ" và test cân độ bồng hai bên, vì không còn vẽ sợi.

## Còn lại
- Tóc rủ trên trán, má giữ nguyên như ảnh, không uốn.
- Không còn tự cân độ bồng hai bên mặt. Muốn bồng hơn thì dùng thêm thanh Tóc phồng.
