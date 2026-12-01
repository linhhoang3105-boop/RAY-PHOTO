# Tông màu AI Composer khác nhau rõ, đèn mặt mềm hơn, Makeup không vỡ, khung ảnh cố định — v140

## Phản hồi

1. "AI Composer đánh sáng mặt đã hòa nền chưa? Tôi thấy đẹp nhưng nên mềm hơn chút."
2. "Khi vào Makeup ảnh bị vỡ."
3. "Ấn vào phần Điều chỉnh, ảnh bị nhỏ đi (giữ to cố định đi)."
4. "Màu AI Composer thật sự tính toán từng ảnh. Khi bấm thay đổi, các tông màu phải khác nhau rõ rệt; hiện tại không thay đổi mấy."

## 4. Tông màu từng phương án (`ai-composer-core.js`)

### Đo trước khi sửa (ảnh quán cà phê, Độc bản AI, khung xem trước)

- 4 phương án cách nhau ΔE 2,9–9,2 (trung bình 6,0). Cả bốn đều là một tông ấm hổ phách.
- "Phối lại" chỉ tăng hạt thêm 1. Cách tính hạt từng phương án nên bộ mới gần như lặp lại bộ cũ, xếp lệch đi một chỗ. Cùng cách nhìn trước và sau Phối lại cách nhau ΔE 0,0–2,4.
- Lớp màu chung của các cách nhìn rất nhẹ và gần nhau. Ví dụ `temp` −0,06 cho cả "Trầm sâu" lẫn "Điện ảnh", vì cách phối gốc kéo mọi phương án về cùng một chỗ đã cân ám màu.
- Nhiệt màu của RAY yếu so với ám màu thật: kéo −0,4 chỉ đổi R−B trung bình từ 0,18 xuống 0,14 trên ảnh quán cà phê (đèn vàng). Phương án không thể khác nhau rõ chỉ bằng `temp`/`tint`.

### Sửa

- **Họ tông (`TONE_FAMILIES`)**: mỗi cách nhìn có ba họ tông.

  | Cách nhìn | Họ tông |
  |---|---|
  | Nắng tạc khối | Vàng mật, Hồng đào, Hổ phách |
  | Điện ảnh | Teal – cam, Lam thép, Lục điện ảnh |
  | Trầm sâu | Nâu cacao, Xanh đêm, Olive trầm |
  | Trong trẻo | Trắng trong, Bạc hà, Hồng sữa |
  | Màu riêng | Bổ túc, tương đồng hoặc tam sắc với sắc chủ đạo đo được của ảnh |

  Mỗi họ là một đích:
  - Trung hòa bao nhiêu phần ám màu đo được.
  - Màu ánh sáng muốn có (EV theo kênh R/G/B).
  - Tách tông, độ rực, tương phản, sáng tối, nâng đen.
- **Tính theo từng ảnh (`castEV`, `toneLayers`)**:
  - Ám màu của ảnh dựng lại thành EV theo kênh từ độ sáng, ám nóng và ám tím đã phân tích.
  - Cân màu = −ám màu × phần trung hòa × độ tin (ảnh nhiều màu thật tin ít hơn) + màu ánh sáng của họ. Bỏ phần làm đổi độ sáng chung, giới hạn ±0,5 EV mỗi kênh.
  - Đi qua công cụ cân màu theo kênh có sẵn của RAY (`toneLocalColor`, chế độ toàn ảnh).
  - Sáng tối theo độ sáng ảnh: ảnh tối được nâng nhiều hơn, họ trầm không dìm ảnh vốn đã tối. Độ rực theo độ rực sẵn có.
  - Ảnh có người: cân màu không làm da lạnh quá mức trung hòa phần ám nóng đo được +0,15 EV, và không làm da ngả lục quá mức.
- **Hai lớp mới, sửa hoặc tắt được riêng**:
  - "Tông màu · …": cân màu, sáng tối, tương phản, nâng đen; áp cả ảnh.
  - "Sắc cảnh · …": tách tông và độ rực; chừa da mặt, mép mềm.
- **Phối lại đổi hẳn bộ**: họ tông = hạt % 3, xếp sao cho mỗi lượt Phối lại chuyển mọi cách nhìn sang họ kế tiếp.
  - Cùng một lượt rơi vào những tông xa nhau: vàng mật · lam thép · olive · trắng trong, rồi hồng đào · lục điện ảnh · cacao · bạc hà, rồi hổ phách · teal–cam · xanh đêm · hồng sữa.
  - Hạt lưu trong công thức mang chỉ số họ nên mở lại vẫn đúng tông.

### Kết quả (ΔE trung bình theo điểm ảnh, khung xem trước 160 px)

| Ảnh quán cà phê | v139 | v140 |
|---|---|---|
| Giữa 4 phương án cùng bộ (3 lượt) | 2,9–9,2 | **5,4–26,2** |
| Cùng cách nhìn trước/sau Phối lại | 0,0–2,4 | **4,1–12,0** |
| Khác ảnh gốc | 5,5–8,0 | 7,3–16,9 |

Ảnh vách núi (ít ám màu): 4 phương án cách nhau 4,5–14,6. Các tông khác nhau rõ: lam đêm, teal, olive hổ phách, vàng, hồng, cacao.

## 1. Đèn mặt mềm hơn

- Vùng da nhận diện được (`face-N`) có mép rất gọn: vùng tô tay có bán kính mờ chỉ 0,6% cạnh ảnh, khoảng 6 điểm ảnh, trong khi mặt rộng gần 200 điểm ảnh. Mặt sáng lên thành mảng theo viền da.
- **`face-glow-N` "Chuyển sáng quanh mặt"** (mới):
  - Nhận 60% phần phơi sáng và Film Exposure của lớp mặt, tối đa 0,35 EV và 0,15 Film Exposure. Phần còn lại vẫn trên da.
  - Không dùng ở các kiểu cứu sáng: mặt được nâng tới 1–2 EV, lan ra sẽ làm sáng cả áo sáng dưới cằm.
  - Đặt trên một elip mềm 1,75 × 1,8 lần mặt, dời xuống cổ, mép mềm 0,6, giao với vùng người (không ra nền).
  - Mặt vẫn sáng như cũ. Ánh sáng nhạt dần qua tóc, tai, cổ.
  - Đèn bù, chi tiết, cân da vẫn chỉ trên da. Cân màu da vẫn tính theo tổng mức nâng.
- **Đèn mặt phía sáng của Độc bản (`face-key-N`)**: elip mềm 1,35 lần mặt giao với người thay cho viền da gọn; cường độ ×0,7.
- **Đo trên ảnh vách núi**: bậc sáng ở viền mặt (EV trong dải da sát viền trừ EV ngay ngoài viền, trong người) giảm từ 0,44–0,49 xuống 0,08–0,31. Ảnh quán cà phê không có bậc, giữ nguyên.

## 2. Makeup không còn vỡ màu

- Khung xem trước của Makeup (v137) = ảnh đã chỉnh + makeup × độ dốc của chuỗi hiệu ứng, đo ở 480 px.
- Lỗi: độ dốc đo từng điểm bị nhiễu ở chỗ chuỗi hiệu ứng làm việc theo vùng (đèn bù, chi tiết, khử mờ) và lệch giữa ba kênh. Makeup (nền da, má hồng) bị khuếch thành mảng vàng trên trán và loang lổ ở má.
- Sửa (`makeup-lab-core.js` `lookSmooth`):
  - Làm mượt độ dốc (hộp hai lượt, bán kính ~1,6% cạnh).
  - Giữ tỉ lệ giữa các kênh trong 0,7–1,4 lần mức chung.
  - Vẫn mang ám màu của chuỗi hiệu ứng, không còn đốm. Ảnh cuối sau Xong không đổi (luôn dựng chính xác).
- Đo trên ảnh quán cà phê sau Độc bản + "Tự động (Thu)": mảng vàng trên trán biến mất. Lệch lớn (p99) so với ảnh cuối trong vùng mặt giảm 21 → 18 mức.

## 3. Khung ảnh giữ nguyên cỡ khi đổi tab (`workspace-layout.js`)

- Trước: mỗi tab có chiều cao bảng mặc định riêng. Bộ lọc thấp nhất; Điều chỉnh/Nắng cao hơn khoảng 45 px; Chỉnh dáng cao hơn nữa. Bấm Điều chỉnh là ảnh nhỏ đi.
- Nay các tab chỉnh chính dùng chung chiều cao của Bộ lọc; nội dung dài cuộn trong bảng.
- Chiều cao bạn kéo được nhớ chung cho các tab đó. Công cụ đặt ảnh (Chữ, Thay nền, Ghép người, Xóa người) vẫn có bảng riêng, rộng hơn.
- iPhone 13 (app đầy đủ), cao khung ảnh:

  | Tab | v139 | v140 |
  |---|---|---|
  | Bộ lọc | 260 px | 260 px |
  | Điều chỉnh | 213 px | 262 px |
  | Nắng | 209 px | 258 px |

## Kiểm chứng

- `test/tone-variants.test.cjs`:
  - Phương án cùng bộ có tông khác nhau.
  - Phối lại đổi họ tông của mọi cách nhìn.
  - Cân màu tính từ ám màu của ảnh.
  - Da không bị làm lạnh/lục quá mức.
  - Đèn mặt có lớp chuyển sáng mềm giao với người.
  - Độ dốc Makeup được làm mượt.
- Bài cũ cập nhật:
  - Chiều cao bảng chung cho tab chính (`body-workspace`).
  - Bảng nhớ chiều cao theo nhóm (`compose-pipeline`).
- Chưa thử trên iPhone thật.
