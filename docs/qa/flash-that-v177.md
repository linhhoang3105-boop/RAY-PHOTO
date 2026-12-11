# v177 — Flash máy ảnh giống flash thật trên ảnh ngược sáng

Người dùng gửi một đoạn quay màn hình bài Threads (tìm "ngược sáng"): "M ơi chụp chỗ này bị ngược sáng rồi k đc đâu … Và kết quả:". Clip là một cô gái giữa bụi cẩm tú cầu, xen giữa ảnh ngược sáng (mặt trong bóng) và ảnh chụp có flash. Người dùng chọn phương án "Sửa Flash máy ảnh": trên ảnh ngược sáng, Flash máy ảnh phải giống ảnh mẫu, tức là hạ sáng nền như flash thật, giữ tóc tối không cam, da hồng hơn, mặt vẫn sáng như hiện tại.

## 1. Đo ảnh mẫu
Lấy hai khung trong clip (trước: khung 113, sau: khung 80) và cắt cùng một vùng 542×636 px. Mức tăng tính theo trung vị độ sáng tuyến tính của từng vùng, từ ảnh trước sang ảnh sau:

| Vùng | Ảnh mẫu (flash thật) |
|---|---|
| Mặt | +1,85 EV (làm mờ 4 px) / +2,39 EV (theo vùng) |
| Tóc | −1,31 EV |
| Nền phía trên (trời, lá sáng) | −0,81 EV |
| Gỗ phía sau | −0,80 EV |
| Hoa sát ống kính, bên trái | +0,77 EV |
| Áo đen | +0,86 EV |
| Sắc da (OKLab) | 38,6° → 30,4° (hồng hơn) |
| Độ sáng da (OKLab L, trung vị) | 0,381 → 0,671 |

Kết luận: đây là flash thật. Người chụp hạ phơi sáng nền để nền sáng giữ được màu, rồi để đèn flash chiếu chủ thể và các vật ở gần. Tóc viền nắng tối theo nền. Da dưới đèn trắng, với cân bằng trắng theo cảnh ngược sáng ấm, trông hồng hơn.

RAY v176 Flash máy ảnh trên cùng khung "trước":
- mặt sáng đúng mức (+2,51 EV);
- nhưng nền gần như giữ nguyên (−0,05 EV) và tóc không tối đi (+0,01 EV);
- sắc da 35,7°, vàng cam hơn ảnh mẫu.

## 2. Các sửa đổi (chỉ ở bộ tạo kế hoạch `ai-light-recovery.js`)
Không có trường mới. Lõi đèn (`light-recovery-core.js`) đã có sẵn `ambientEV` (hạ cảnh) từ Flash phim, nên không đổi một dòng nào.

### 2.1 Hạ nền khi ngược sáng
Chỉ áp dụng cho kiểu **Flash máy ảnh** (`recovery-flash-v2`) khi có mặt đo được.
1. Mức hạ = `1,6 × điểm ngược sáng × smooth(0,14; 0,34; độ sáng cảnh)`, tối đa **0,9 EV**. Flash phim vẫn hạ mạnh hơn (tối đa 1,7 EV).
2. Nếu cảnh vốn cần nâng sáng (`sceneEV` > 0), phần nâng đó được trừ khỏi mức hạ trước.
3. Mỗi mặt được đèn trả lại đúng phần đã hạ, cộng cả phần nâng cảnh mà nó không còn nhận. Mặt giữ nguyên mức sáng.
4. Mức hạ không bao giờ lớn hơn phần đèn còn trả lại được (EV của người tối đa `maxEV` = 4). Ví dụ: mặt rất tối đã cần gần hết đèn thì nền chỉ được hạ ít.
5. Mức hạ nhỏ hơn 0,1 EV thì bỏ qua, giữ nguyên kế hoạch v176. Ví dụ: ảnh núi mù có điểm ngược sáng chỉ 0,007.

### 2.2 Sắc đèn trắng khi ngược sáng
1. Với Flash máy ảnh, sắc đèn (`keyWarmth`) nguội dần theo điểm ngược sáng, thấp nhất −0,3. Ảnh không ngược sáng giữ sắc đèn cũ.
2. **Mặt đo được rất tối thì nguội ít hơn.** Hệ số là `điểm ngược sáng × (1 − dark)`, trong đó `dark` cũng là số đo đang dùng để giảm sức flash cho mặt tối.
   - Lý do: mặt chìm sâu trong bóng gần như không còn màu thật. Kéo nguội nó sẽ thành mặt nạ hồng nhạt trên một bóng đen. Đã thấy lỗi này trên ảnh biển khi thử với sắc đèn −0,3.
3. Thanh "Sắc đèn · Trắng ↔ Ấm" hiện giá trị âm là "Trắng". Kéo về 0 thì xoá khoá này như trước.

## 3. Kết quả trên khung "trước" của ảnh mẫu
Kế hoạch v177: hạ nền −0,744 EV, sắc đèn −0,093, flash 0,61, EV người 2,02.

| Vùng | Ảnh mẫu | v176 | v177 |
|---|---|---|---|
| Mặt | +2,39 | +2,51 | +2,47 |
| Tóc | −1,31 | +0,01 | −0,73 |
| Nền phía trên | −0,81 | −0,05 | −0,76 |
| Gỗ phía sau | −0,80 | — | −0,73 |
| Hoa sát ống kính | +0,77 | — | −0,74 |
| Áo đen | +0,86 | — | −0,59 |
| Sắc da | 30,4° | 35,7° | 32,5° |

- Mặt, nền, gỗ và sắc da nay gần ảnh mẫu. Tóc không còn bị nâng cam.
- **Giới hạn:** flash thật chiếu sáng cả vật ở gần (hoa sát ống kính, áo). RAY không có bản đồ độ sâu nên các vật này tối theo nền.

## 4. Ảnh khác (so với v176)
- **Biển** (ngược sáng, điểm 0,93, mặt tối):
  - nền xa tối đi khoảng 0,55 EV;
  - mức hạ bị giới hạn ở −0,544 EV vì mặt đã cần gần hết đèn (EV người = 4);
  - mặt giữ mức (Y trung vị 0,199 → 0,195);
  - sắc đèn 0,286, gần như không nguội vì mặt tối. Da vẫn tự nhiên, không thành mặt nạ hồng.
- **Núi, cà phê, cỏ, hoa, chân dung nam** (điểm ngược sáng 0 đến 0,04):
  - trung bình lệch ≤ 0,08 mức;
  - 0 % điểm ảnh lệch quá 8 mức;
  - mặt không đổi.
- **Không có cờ kiểm tra** trên ảnh nào.

## 5. Kiểm thử
`test/light-flash-backlit.test.cjs` (mới):
- **Chân dung ngược sáng:**
  - nền hạ từ 0,5 đến 0,9 EV, mỗi mặt được trả lại đúng phần đó;
  - flash, punch và pop giữ nguyên;
  - Flash phim vẫn hạ mạnh hơn.
- **Sắc đèn:**
  - nguội (< 0, ≥ −0,3) khi ngược sáng;
  - giữ nguyên với mặt chìm sâu trong bóng;
  - các kiểu khác không đổi.
- **Mặt rất tối:** mức hạ đúng bằng phần đèn còn trả được, mặt giữ mức.
- **Ảnh không ngược sáng hoặc chỉ hơi ngược sáng:** giữ kế hoạch v176.
- **Cảnh cần nâng sáng:** hạ ít hơn, mặt giữ cả phần nâng cảnh. Ngược sáng mạnh hơn thì hạ nhiều hơn.

`test/light-recovery-film.test.cjs`: test v174 cũ khẳng định Flash máy ảnh không bao giờ hạ nền. Nay test khẳng định Flash máy ảnh hạ nền ảnh ngược sáng nhưng ít hơn Flash phim, còn Tự cứu sáng và Flash mềm hoàng hôn giữ nguyên độ sáng nền.
