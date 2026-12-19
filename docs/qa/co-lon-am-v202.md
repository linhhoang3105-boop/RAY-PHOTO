# v202 — Cỡ lọn từ −50 đến 100: số âm là sóng siêu nhỏ (uốn hippie)

## Yêu cầu
- "cỡ lọn cho từ -50 đến 100, nếu cỡ lọn âm tức là siêu nhỏ nó sẽ ra hippi"

## Cách làm
- **Thanh Cỡ lọn** kéo được từ −50 đến 100. Từ 0 đến 100 giữ nguyên như v201. Số âm là sóng nhỏ hơn cả "Sóng nhỏ"; càng âm càng nhỏ, tới −50 là nhỏ nhất. Gõ hoặc lưu số dưới −50 thì tính là −50.
- **Nút cỡ sóng:** thêm nút "Siêu nhỏ" (−40) đứng đầu. Bốn nút là Siêu nhỏ, Sóng nhỏ (15), Sóng lơi (50), Sóng to (85).
- **Phần lõi** (`hair-style-core.js`, hàm `waveLen`):
  - Dưới 0, chiều dài sóng co lại theo công thức gốc × (1 + 1,2 × cỡ).
  - Xoăn hippy: sóng từ 0,3 lần cỡ mặt (ở 0) còn 0,12 (ở −50). Bề ngang mỗi lọn cũng thu từ 0,3 còn 0,12, nên các tép tóc nhỏ đi cùng với sóng.
  - Sóng: từ 0,45 còn 0,18 lần cỡ mặt.
  - Lọn to: từ 0,42 còn 0,17 lần cỡ mặt.
- **Sáng tối trên sóng nhỏ** (hàm `smallLight`): sóng càng nhỏ thì vệt sáng tối càng nhẹ, còn khoảng 64 % ở −50. Nếu để nguyên độ đậm thì sóng nhỏ thành sọc ngang như vẽ (đã thấy ở bản thử trên IMG_6908).
- **Làm mềm khe lọn và chống gập** (v201) thu nhỏ theo sóng, nên sóng nhỏ không bị làm mờ mất.
- Áp cho cả Sóng, Lọn to và Xoăn hippy. Duỗi không đổi.

## Kiểm tra
- **0–100 giống hệt v201 từng điểm ảnh:** cỡ 50 và 0 cho cả Sóng, Lọn to, Xoăn hippy, cùng với Duỗi, trên 3 ảnh IMG_6908, IMG_6933, IMG_6853.
- **Số vòng sóng** trên ảnh thử, từ cỡ 0 xuống −50:
  - Sóng: 9 → 21–23.
  - Lọn to: 13 → 27–32.
  - Xoăn hippy: 13 → 32–37.
  - −90 cho kết quả y như −50.
- **Trực quan:**
  - Xoăn hippy −25 và −50: sóng nhỏ, tép nhỏ.
  - IMG_6933 ở −50: sóng li ti như tóc bấm xù.
  - IMG_6908 1600 px ở −50: sạch, không đốm xoáy, không sọc ngang.
  - Sóng −50 và Lọn to −50 đều chạy được.
- **Giao diện** (Playwright, khổ điện thoại): 4 nút cỡ sóng mỗi nút rộng 85 px, thanh Cỡ lọn có min −0,5, không lỗi trang.
- **`test/hair-style.test.cjs`** (25 test, đều đạt). Test mới: cỡ −50 cho số vòng sóng gấp hơn 1,8 lần cỡ 0 ở cả Sóng, Lọn to, Xoăn hippy; mặt và nền xa giữ nguyên; −90 bằng −50. Test cũ cập nhật cho nút Siêu nhỏ, min của thanh, và việc kẹp giá trị.
