# v173 — Flash phim: mặt sáng, mịn, trong như ảnh chụp máy phim

Yêu cầu người dùng (kèm 3 ảnh phim mẫu): "các ảnh phim đều có điểm chung, là ánh flash chiếu mặt rất sáng, mịn, ánh sáng trong và cực kỳ thơ... cải tiến được điểm này k?"

## 1. Đo ảnh phim mẫu và đèn mặt hiện tại
Đo trong lòng mặt (OKLab, mặt quy về cùng cỡ):
- L: độ sáng;
- Khối: độ loang sáng tối ở cỡ lớn;
- C/L: độ đậm màu da so với độ sáng;
- Sắc: góc màu, khoảng 25° là hồng đào, khoảng 48° là vàng cam;
- Tách nền: độ sáng mặt trừ độ sáng vùng quanh.

| | L mặt | Khối | C/L da | Sắc da | Tách nền |
|---|---|---|---|---|---|
| Ảnh phim 1 (2 bạn, đêm) | 0,77 – 0,79 | 0,02 – 0,05 | 0,05 | 24 – 27° | 0,32 – 0,35 |
| Ảnh phim 3 (đêm) | 0,76 | 0,10 | 0,08 | 37° | 0,41 |
| Ảnh phim 2 (ban ngày) | 0,76 | 0,04 | 0,10 | 58° | 0,14 |
| Đèn mặt v172 (quán cà phê) | 0,65 | 0,01 | 0,15 | 48° | 0,23 |
| Đèn mặt v172 (ngồi cỏ, mặt rất tối) | 0,40 | 0,07 | 0,09 | 46° | −0,01 |

Đặc điểm chung của flash máy phim:
- mặt rất sáng và đều, vì đèn chiếu thẳng từ ống kính nên gần như không có bóng đổ;
- da mịn, nhưng mắt, mi và môi vẫn rõ;
- da màu hồng đào nhạt, chỗ sáng nhất chuyển dần về trắng ấm, không cháy;
- không có màn mờ;
- tóc và nền tối lùi, nên mặt tách hẳn khỏi nền.

Đèn v172 để mặt còn tối, da vàng cam và đậm màu.

## 2. Flash phim trong động cơ đèn (`flash`, 0…1)
Trường mới, không bắt buộc, của bước đèn. Không có trường này (hoặc 0) thì ảnh dựng trùng từng điểm ảnh với v172.

Với mỗi mặt AI nhận ra, trên một lưới phủ khoảng 3 lần bán kính mặt, động cơ làm 5 việc:
1. **Sáng đều:**
   - đưa cả mặt về mức sáng của ảnh phim (tối đa thêm 2 EV so với đèn);
   - kéo khối sáng tối của mặt 70% về phía trung bình của mặt, như đèn rọi thẳng: bên tối nhận nhiều hơn bên sáng;
   - mức nền tính từ vùng da quanh từng điểm, ở cỡ một phần tư mặt, nên mắt, lông mày và môi nhận cùng mức tăng với da quanh chúng và giữ nguyên độ sâu.
2. **Mịn:** các gợn nhỏ trên da (lỗ chân lông, vết loang, nhiễu JPEG) được làm phẳng. Đường nét lớn hơn khoảng 0,3 stop (mắt, mi, môi, viền mặt) giữ nguyên.
3. **Vai phim:** vùng da sáng tiến dần về một trần mềm (L khoảng 0,92), không cháy kênh. Kênh nào vượt trắng thì:
   - da chuyển về trắng ấm;
   - môi và trang điểm bị giảm sáng thay vì mất màu;
   - không điểm nào tối hơn ảnh gốc.
4. **Màu da trong:**
   - sắc da xoay về hồng đào: 28° khi Sắc đèn ở Trắng, 50° khi ở Ấm;
   - độ đậm màu kéo về mức của ảnh phim;
   - phần da sáng nhất nhạt thêm một chút;
   - môi, má hồng và trang điểm (đậm màu hơn da 1,5 – 2,3 lần trở lên) giữ nguyên màu.
5. **Nền lùi:** vùng quanh chủ thể tối thêm (đèn flash yếu dần ra phía sau). Mức tách nền cộng thêm 0,35 × flash.

Thanh đèn (Đèn chiếu người & mặt) điều chỉnh cả flash:
- 80% là flash đủ;
- thấp hơn thì flash nhẹ hơn;
- trên 80% thì mặt sáng thêm.

Thanh Độ sáng cũng cộng vào mức sáng của mặt. Vùng giới hạn của lớp được tôn trọng. Ảnh không nhận ra mặt thì flash không đổi người.

## 3. Composer
- Có mặt người: lớp "Đèn chiếu người & mặt" bật sẵn **Flash phim 85%**.
- Flash là ánh trắng, nên Sắc đèn đặt sẵn gần Trắng: 0,4 × ước lượng ánh cảnh của v171, tối đa 0,3. Người dùng vẫn kéo sang Ấm được.
- Ảnh không nhận ra mặt giữ nguyên đèn và sắc đèn của v172.
- Thanh mới **"Flash phim · mặt sáng trong"** (0–100) nằm dưới thanh đèn, trên thanh Sắc đèn:
  - 0 = Tắt, bỏ trường `flash`, nên đèn giống hệt v172;
  - kéo mượt như các thanh khác;
  - tắt theo thanh đèn;
  - chỉ hiện khi AI nhận ra mặt.

## 4. Kết quả trên ảnh của người dùng (dựng trong app, iPhone 13)
| | L mặt | C/L da | Sắc da | Tách nền |
|---|---|---|---|---|
| Quán cà phê, v172 | 0,65 | 0,15 | 48° | 0,23 |
| Quán cà phê, v173 (mặc định) | 0,76 | 0,10 | 37° | 0,34 |
| Hoa, ngược sáng, v172 | 0,81 | 0,09 | 47° | 0,36 |
| Hoa, ngược sáng, v173 | 0,78 | 0,08 | 41° | 0,33 |
| Ngồi cỏ, mặt rất tối, v172 | 0,40 | 0,09 | 46° | −0,01 |
| Ngồi cỏ, mặt rất tối, v173 | 0,52 | 0,08 | 43° | 0,11 |

- **Quán cà phê:** mặt sáng trong, da hồng nhạt, son môi giữ đỏ, mắt kính và mắt giữ nét.
- **Ảnh hoa:** mặt trắng hồng sạch, tóc giữ màu cam.
- **Ảnh ngồi cỏ:** mặt gốc tối khoảng 6 EV nên chỉ nâng được có giới hạn. Ảnh gốc có khối JPEG thô, nên mặt vẫn hơi "bệt".

## Kiểm tra
- `test/light-film-flash.test.cjs`, 6 test:
  1. không có flash, hoặc flash 0, trùng từng điểm ảnh với động cơ v172 đã đóng băng (`test/fixtures/legacy/light-recovery-core-v172.js`); `flash` là số 0…1 chỉ ở bước đèn;
  2. mặt sáng L 0,72 – 0,84; chênh hai nửa mặt (stop) giảm hơn 30%; mắt vẫn tối hơn da trên 0,45; không có điểm da nào cháy; trán vẫn sáng nhất;
  3. gợn da giảm hơn 20%; sắc da 22 – 44°; C/L da giảm; môi giữ màu (trên 85%) và sắc (lệch dưới 6°);
  4. nền tối đi; Sắc đèn Ấm làm da ấm hơn; thanh đèn thấp thì flash nhẹ; ngoài vùng giới hạn không đổi; không có mặt thì người không đổi;
  5. Composer: mọi kiểu có mặt người đều bật flash 85%, sắc đèn 0 – 0,3;
  6. thanh Flash phim: 50 → 0,5; 0 → bỏ trường; tắt theo đèn.
- `test/light-key-colour.test.cjs` cập nhật: có mặt người thì sắc đèn mặc định là 0,4 × ước lượng, tối đa 0,3.
- Cache `ray-photo-20261208-v173-flash`.
