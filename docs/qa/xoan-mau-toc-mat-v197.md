# v197 — Xoăn: hết vệt mờ, lọn hippy đúng màu tóc

## Phản hồi
- Ảnh IMG_7208: kết quả v196 trong app (Xoăn hippy, Xoăn 52, Sóng lơi). Ảnh gốc IMG_6908: tóc nâu, đuôi hơi đỏ, chụp ngược sáng cửa sổ, cả ảnh phủ một lớp sáng mờ.
- Lời nhắn: "làm sao thế? cứ xoăn là hiện vệt mờ, phần xoăn hippi thì màu k khớp tóc".
- Những lỗi thấy trên ảnh:
  - lọn hippy màu xám bạc, ngả tím, không phải nâu;
  - trên trán và má còn một mảng tóc thẳng mờ, lọn xoăn dừng thành một đường cong cứng quanh mặt;
  - với Sóng và Lọn to, sợi tóc nhỏ bị kéo nhòe thành vệt.

## Nguyên nhân (đo trên IMG_6908, 800 px và 1600 px)
1. **Màu lấy cả lớp sáng mờ.** Màu tóc mà lọn dùng là màu trung bình của tóc trong ảnh. Ở ảnh ngược sáng, màu đó đã lẫn lớp sáng từ cửa sổ, nên lọn nhạt và xám.
2. **Ánh sáng màu làm lệch màu.** Bên trái ảnh, ánh cửa sổ ngả xanh. Ở đó cả những điểm tóc tối nhất cũng ngả tím hồng, nên lọn bên trái ra màu tím bạc.
3. **Lọn dừng ở mép mặt.** Lọn chỉ được vẽ ngoài hình bầu dục của mặt. Tóc rủ trên trán và má nằm trong hình bầu dục nên giữ nguyên là tóc thẳng mờ. Mép vùng vẽ thành đường cong cứng.
4. **Chải làm nhòe.** Sóng và Lọn to chải tóc theo chiều sợi để bớt loang lổ. Bước chải này kéo nhòe luôn các sợi tóc nhỏ trong ảnh.

## Cách làm mới (`hair-style-core.js`)
- **Tách lớp sáng mờ** (hàm `hippy`).
  - Tóc được chia thành từng ô. Mỗi ô lấy độ tối của các điểm tóc tối nhất: ô càng bị phủ sáng thì điểm tối nhất càng sáng lên.
  - Màu lớp sáng lấy từ phần nền sáng nhất ngoài tóc, để ở màu xám trung tính. Nếu để đúng màu xanh trắng của cửa sổ thì khi trừ đi, lọn bị ngả hồng.
  - Chỉ tính là có lớp sáng khi điểm tối nhất của ô vừa sáng vừa nhạt màu. Nhờ vậy tóc nhuộm sáng như hồng, nâu đỏ nhạt không bị coi là lớp sáng.
  - Lọn được dựng theo màu tóc đã bỏ lớp sáng. Sau đó lớp sáng được phủ lại khoảng 65 %, để lọn vẫn hợp với không khí của ảnh mà không bạc màu.
- **Khóa màu theo tóc rõ nhất** (hàm `hippy`).
  - Ở mỗi đoạn dọc chiều dài tóc, lấy sắc màu của phần tóc rõ nhất, ít bị phủ sáng nhất. Tóc ấm (nâu, đỏ) được ưu tiên khi có đủ.
  - Chỗ nào tóc ngả xanh hay ngả tím hơn sắc chuẩn đó thì kéo về sắc chuẩn, giữ nguyên độ sáng tối.
- **Bóng dưới lọn chỉ ở chỗ có lọn.** Phần tóc cũ được làm tối xuống chỉ ở nơi thật sự có lọn phủ lên. Không còn mảng tối hay mảng mờ ở chỗ không có lọn.
- **Uốn cả tóc rủ trên mặt** (hàm `hippy`).
  - Tóc trong hình bầu dục của mặt mà không phải da (tóc mái, tóc rủ trên má) có các lọn riêng, nối tiếp từ đỉnh đầu xuống.
  - Lọn dừng ở mép da, không vẽ đè lên da.
  - Ngôi vẫn giữ: lọn trên mặt không bắt đầu từ vùng sát đường ngôi.
- **Chải không nhòe** (Sóng, Lọn to; hàm `combed`). Sau khi chải, vân sợi nhỏ của chính ảnh gốc được trả lại (phần chênh của từng điểm so với vùng quanh nó, bán kính rất nhỏ). Bước chải giờ chỉ làm mịn mảng loang lổ.

## Kiểm tra
- **Trực quan.** Node, 800 px và 1600 px, so v196 với v197 trên:
  - IMG_6908:
    - lọn hippy màu nâu, không còn xám bạc hay tím;
    - không khí ngược sáng vẫn còn;
    - tóc rủ trên trán và má bên trái được uốn, dừng gọn ở mép da;
    - hết đường cong quanh mặt.
  - IMG_6933, IMG_6853, và hai ảnh nhuộm hồng giả lập: không đổi xấu. Tóc hồng không bị bạc màu.
  - Sóng và Lọn to trên IMG_6908: nét hơn, hết vệt kéo nhòe.
- **Thời gian Xoăn hippy (Node):**

  | Ảnh | Cỡ | v196 | v197 |
  |---|---|---|---|
  | IMG_6908 | 800 px | 2,15 s | 2,5 s |
  | IMG_6908 | 1600 px | 3,7 s | 4,7 s |
  | IMG_6933 | 800 px | — | 2,65 s |
  | IMG_6853 | 800 px | — | 2,1 s |

- **`test/hair-style.test.cjs`:** 3 test mới, cả 3 đều trượt ở v196.
  1. "Xoăn hippy keeps the hair’s own colour under a light…"
     - Ảnh giả lập: tóc nâu, nửa trái phủ lớp sáng mờ, hoặc ánh xanh lạnh. Lọn phải giữ được sắc ấm của tóc.
     - v196 đo được tỉ lệ xanh/đỏ 0,95, tức đã thành xám. v197 đạt.
  2. "Xoăn hippy curls the hair hanging over the face too…"
     - Tóc vẽ trong hình bầu dục của mặt phải được uốn, còn da không được đổi.
     - v196 đổi 0,0 trên phần tóc đó (cần trên 50,7). v197 đạt.
  3. "Sóng and Lọn to keep the photo’s own fine strands…"
     - Độ gồ ghề của tóc sau khi uốn phải nằm trong khoảng 0,7–1,6 lần ảnh gốc.
     - v196 đo được 0,57 (nhòe). v197 đạt.
  - **Test độ nghiêng sợi hippy.** Lọn trên mặt làm vị trí các tép xê dịch, nên độ nghiêng đo được lệch ±1,7°. Ngưỡng đổi thành: trên 26° và không dưới 0,85 lần Lọn to.

## Còn lại
- Xoăn hippy chậm hơn khoảng 15–25 %, vì phải tách lớp sáng và dựng thêm lọn trên mặt.
- Ảnh có ánh đèn màu rất đậm trên toàn bộ tóc, không còn chỗ tóc rõ để lấy màu chuẩn, sẽ chỉ được sửa một phần.
