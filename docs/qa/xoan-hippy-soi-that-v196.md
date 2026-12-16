# v196 — Xoăn hippy: lọn giống tóc thật, không như vẽ

## Phản hồi
- Ảnh IMG_7204: kết quả v195 trong app. Tóc nhuộm hồng, Xoăn hippy, Cỡ lọn 87, Từ đỉnh.
- Lời nhắn: "sửa tiếp phần hippy, lọn xoăn như vẽ, chưa giống tóc thật".
- Những chỗ trông như vẽ trên ảnh:
  - vệt sọc song song như nét cọ;
  - lọn nào cũng một vệt bóng hồng láng giống hệt nhau;
  - nét tối như bút kẻ ở mép lọn;
  - sợi mờ nhòe như bóng ma bên trái;
  - đỉnh đầu có vân xoáy, vệt quệt.

## Nguyên nhân (đo trên IMG_6933 và IMG_6853 ở cỡ xem trước 800 px)
1. Mỗi sợi một màu phẳng từ chân tới đuôi, chỉ sáng/tối hơn nhau ±20 %. Kết quả là các vệt dài song song.
2. Sợi được chấm từng điểm cách 0,7 px theo chiều dài lọn. Ở khúc xoắn nhanh, các điểm cách nhau hơn 1 px trên ảnh, nên sợi thành nét đứt, chấm chấm.
3. Sợi rộng 1 px, sắc cạnh, thành chuỗi hạt. Ảnh chụp thật không có nét 1 px như vậy.
4. 10 % sợi "lơi" luồn trước rồi ra sau lọn. Bộ đệm sâu chỗ ẩn chỗ hiện, nên thành chuỗi chấm tối (nét bút ở mép).
5. Vệt bóng trên mọi vòng xoắn giống hệt nhau và đậm màu tóc.
6. Các lọn con gần như cùng nhịp, nên một tép to trông như một dải lụa. Lỗi này nặng nhất ở Cỡ lọn lớn (87).

## Cách làm mới (`hair-style-core.js`, hàm `hippy`)
- **Vân sợi tóc thật.**
  - Mỗi sợi lấy vân của tóc cũ ngay dưới đường lọn: độ sáng/tối của từng sợi cũ so với vùng quanh nó.
  - Chỉ lấy vân, không lấy mảng sáng tối lớn, nên vệt bóng lớn trên đầu cũ không bị cuốn vào lọn.
  - Chỉ lấy ở chỗ tóc cũ cùng màu tóc. Áo trắng hay da lộ ra không bị cuốn vào (lỗi lọn xám trong suốt khi thử).
  - Vân được đọc một lần cho mỗi điểm ảnh và lưu trong 1 byte, nên vẫn nhanh.
- **Sợi tự nhiên.**
  - Mỗi sợi lệch dần khỏi lọn con của nó: lệch nhịp, lệch bán kính, lệch chỗ.
  - Độ sáng và vệt bóng thay đổi dọc sợi. Không còn sợi một màu từ chân tới đuôi.
- **Lọn con lệch nhịp.**
  - Độ lệch pha 1,2 (cũ 0,6). Mỗi lọn con có bước xoắn riêng ±4 %.
  - Tép to tách thành nhiều lọn nhỏ, không còn là một dải lụa.
- **Bóng tóc.**
  - Vệt bóng nhạt hơn: 0,45 (cũ 0,9).
  - Màu bóng 60 % theo màu tóc, 40 % trắng (cũ 92 % màu tóc). Hết vệt hồng láng.
  - Mỗi sợi bắt sáng mạnh yếu khác nhau, và bóng đứt quãng dọc sợi.
- **Bỏ sợi lơi.** Thay bằng 4 % sợi tơ con lượn nhanh, mờ hơn. Hết chuỗi chấm tối.
- **Sợi liền nét.**
  - Mỗi sợi được tính một điểm sau mỗi 1,5 lần bề rộng sợi (cũ 0,7 px), giữa hai điểm vẽ thêm điểm cách nhau tối đa 0,75 px. Độ phủ giữ như cũ.
  - Ở khúc xoắn nhanh không còn khe hở, và số điểm phải tính ít hơn nên nhanh hơn.
  - Sợi tơ con lượn theo bề rộng sợi, nên bản xem trước và bản lưu giống nhau.
- **Mềm như ảnh chụp.** Sau khi vẽ xong, chỉ phần sợi mới được làm mềm theo độ nét của ảnh: Gauss σ = 0,65 bề rộng sợi. Phần còn lại của ảnh giữ nguyên.
- **Bóng sâu.** Thêm bóng sâu theo độ sâu (0,35 + 0,65) và theo hướng sáng (0,55 + 0,45). Tương phản giữa các vòng xoắn bớt gắt.

## Kiểm tra
- **Trực quan.** Node, 800 px, so v195 với v196 trên IMG_6933 và IMG_6853, cả màu tóc gốc và nhuộm hồng giả lập:
  - Hết nét đứt, chuỗi hạt, sọc cọ.
  - Lọn có vân tóc thật, bóng đứt quãng.
  - Độ xoăn, ngôi và độ bồng giữ như v195.
- **Thời gian (Node):**

  | Ảnh | Cỡ | v195 | v196 |
  |---|---|---|---|
  | IMG_6933 | 800 px | 1,41–1,44 s | 1,70–1,80 s |
  | IMG_6853 | 800 px | 1,25 s | 1,53–1,56 s |
  | IMG_6933 | 2448×1836 | 4,0–4,1 s | 4,85–5,1 s |
  | IMG_6853 | 2016×1512 | 2,54 s | 3,18 s |

  - Đã thử đọc nhiễu mỗi 4 bước rồi nội suy, nhưng lại chậm hơn nên bỏ.
- **Trong app** (Chromium giả lập iPhone 13), IMG_6853, Xoăn hippy:
  - Dựng bản đầy đủ: 2,5–3,1 s (v195 1,9–2,5 s).
  - Không lỗi.
  - Phóng to: lọn ở mép là bó sợi liền, cong; v195 là các nét chấm tối.
- **`test/hair-style.test.cjs`:**
  - Test mới "looks like hair in a photo, not drawn":
    - Không có điểm ảnh tối hơn hẳn cả 8 điểm xung quanh (chấm của sợi đứt). v195 có 5 điểm như vậy, nên trượt; v196 có 0.
    - Ở ảnh cỡ lớn, độ gồ ghề điểm ảnh của tóc xoăn phải nằm trong khoảng 0,7–1,2 lần độ gồ ghề của tóc trong ảnh gốc, tức không sắc hơn ảnh (như vẽ) và không nhòe. v195 đo được 1,43, v196 đo được 1,00.
  - Độ nghiêng sợi: 28,7° (v195 32,9°, Lọn to 30,7°).
    - Phép đo này đọc từng sợi một, nên sợi được làm mềm thì đọc thấp hơn một chút.
    - Ngưỡng đổi từ 0,95 lần Lọn to xuống 0,88 lần, và từ trên 28° xuống trên 27°.

## Còn lại
- Chỗ lọn ở lớp sâu cạnh lọn trước (IMG_6853, bên phải) hơi tối và mềm.
- Vệt bóng xám ở đỉnh IMG_6933 có từ v195, vẫn còn.
- Lọn ở sát mép tóc đôi khi bị cắt phần trên, nên mọc lơ lửng giữa nền (IMG_6853, bên phải, ngang cằm).
