# v200 — Xoăn hippy: nút Kiểu chia lọn và Ra vào

## Phản hồi
- Lời nhắn: "giữ hiện trạng tóc, cho phép thêm nút kiểu chia lọn, ra vào".
- Giữ nguyên dáng tóc của v199 làm mặc định. Thêm nút để tự chọn cách chia lọn và mức lọn ra lọn vào.

## Giao diện (`hair-style.js`)
- Chỉ hiện khi đang chọn **Xoăn hippy** và đang kéo Xoăn. Với Sóng, Lọn to, Duỗi thì ẩn.
- **Kiểu chia lọn:** Kiểu 1, Kiểu 2, Kiểu 3, Kiểu 4.
  - Kiểu 1 là cách chia của v199, là mặc định.
- **Ra vào:** Đều, Nhẹ, Vừa, Mạnh, và thanh trượt Ra vào 0–100 (chạm đúp để về Vừa).
  - **Đều:** cả mái gợn cùng nhịp, như Sóng nhưng từ đỉnh đầu.
  - **Nhẹ:** lọn lệch nhau ít.
  - **Vừa:** đúng như v199. Là mặc định.
  - **Mạnh:** lọn ra vào rõ, có lọn sâu lọn nông, khe giữa hai lọn tối hơn.
- Giá trị lưu trong từng người (`hairLockSeed`, `hairLockStep`), nên phiên làm việc, hoàn tác và Makeup Lab mang theo như các thanh khác.

## Cách làm (`hair-style-core.js`)
- **`lockSeed` (Kiểu chia lọn):** chỉ đổi chỗ tóc tách thành lọn, tức đổi nhiễu của trường lọn.
  - Mỗi lọn vẫn giữ đúng chuỗi pha, độ sâu và bước sóng như Kiểu 1.
  - Bản thử đầu đổi cả chuỗi pha/độ sâu theo kiểu. Đo độ gập ảnh (chỗ ảnh bị lật ngược khi uốn, gây vân xoáy): Kiểu 3, Kiểu 4 gập gấp khoảng 3 lần Kiểu 1 trên cả 3 ảnh (IMG_6908 12–13 % so với 4,5 %). Thấy rõ vân xoáy ở cạnh tai và vùng áo len trên ảnh 1600 px. Nên đã bỏ cách này.
  - Bản chọn: Kiểu 2–4 gập 3,7–4,8 % trên IMG_6908, 2,0–2,7 % trên IMG_6933, 1,5–2,3 % trên IMG_6853. Ngang Kiểu 1.
- **`lockStep` (Ra vào), 0–1, mặc định 0,5:**
  - Từ 0 đến 0,5: độ lệch pha, độ sâu, bước sóng và bóng khe lọn tăng dần từ 0 đến mức v199.
  - Từ 0,5 đến 1: độ sâu lệch thêm tới ±60 %, bóng khe lọn đậm thêm, độ lệch pha ngẫu nhiên giảm một nửa để lọn ra vào đều tay hơn.
  - Giá trị lạ (không phải số) thì dùng 0,5.
- **Mặc định giống hệt v199 từng điểm ảnh** trên IMG_6908, IMG_6933, IMG_6853 (có truyền hay không truyền hai giá trị mới đều vậy).
- **Sóng, Lọn to và Duỗi không đổi**, giống hệt v199 từng điểm ảnh.

## Kiểm tra
- **Trực quan.** Node, 800 px và 1600 px, Xoăn 100, Sóng lơi:
  - IMG_6908, IMG_6933: Kiểu 1–4 chia lọn khác nhau rõ. Đều → Mạnh tăng dần độ ra vào.
  - Mạnh trên IMG_6908 1600 px sạch, ít gập hơn Vừa (2,3 % so với 4,5 %).
- **Giao diện.** Ảnh chụp Playwright: 4 nút mỗi hàng, vừa khung 356 px.
- **`test/hair-style.test.cjs`** (23 test, đều đạt):
  - **Test lõi mới:** mặc định bằng `{lockSeed:0, lockStep:.5}`; giá trị lạ về mặc định; Kiểu 2–4 khác Kiểu 1 và khác nhau, chạy lại ra y hệt; Đều bỏ qua Kiểu chia lọn; Nhẹ, Mạnh khác Vừa; mặt và nền vẫn giữ ở mức cực; Sóng, Lọn to không đọc hai giá trị này.
  - **Test giao diện mới:** chỉ hiện với Xoăn hippy; mặc định sáng Kiểu 1 và Vừa; bấm nút gửi đúng giá trị; thanh 0,4 không sáng nút nào; chạm đúp về 0,5; ẩn khi tắt Xoăn; khoá khi chưa có người.

## Còn lại
- Ở chỗ tóc gặp mép áo, đôi khi có một đốm vân xoáy nhỏ. Kiểu 1 hiện tại cũng có, ví dụ góc dưới trái IMG_6933. Mỗi kiểu có đốm ở chỗ khác nhau; ảnh nào thấy đốm thì đổi kiểu chia lọn khác. Muốn bỏ hẳn đốm này thì phải sửa chung cho cả Kiểu 1, nên chưa làm, để giữ hiện trạng.
