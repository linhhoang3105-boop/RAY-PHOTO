# v223 — AI tự cứu sáng hết gợn sóng trên mặt, Flash máy ảnh sáng thật

Người dùng gửi ảnh chụp trong thang máy: bấm **AI tự cứu sáng** thì kính, răng và khăn bị nhân đôi, gợn sóng; đổi sang
**Flash máy ảnh** thì ảnh không khác gì.

## Nguyên nhân

1. **Đoán nhầm ảnh rung tay.** `focusMeasure` lấy độ mềm của các mép làm độ nhòe của ảnh. Nếp khăn, bóng má, vệt phản
   chiếu trên inox vốn đã mềm, nên ảnh nét bị đọc thành rung dọc 9 px và bị "chống rung". Giải chập một ảnh nét tạo ra
   đúng các vệt nhân đôi đó.
2. **Bước kiểm tra an toàn tắt nhầm đèn.** Lớp Lấy nét đưa vài đốm sáng nhỏ (16 điểm trên bản kiểm tra 512 × 384) về
   trắng. `ai-light-recovery-review` tính các đốm này là lỗi của đèn: lần một giảm nửa đèn, lần hai tắt hẳn. Vì vậy cứ có
   lớp Lấy nét thì Flash mất tác dụng.

## Cách sửa

- `ai-light-recovery.js`
  - `focusMeasure` đo thêm bề rộng của **nét mảnh** (sợi tóc, gọng kính). Ảnh mờ không thể còn nét nào hẹp hơn độ nhòe của
    chính nó, nên nét mảnh sắc chứng minh ảnh nét, và cũng chặn trên chiều dài rung.
  - `focusPlan` dùng số đo đó làm mức trần. Ảnh có quá ít nét mảnh thì tính như cũ.
  - Ảnh phải lấy nét lại càng nhiều thì đèn càng bớt phần "bóng tóc", để sợi tóc vừa lấy nét không thành vệt sáng như vẽ.
- `ai-recovery-workspace.js`, `ai-light-recovery-review.js`: bước kiểm tra nhận thêm ảnh **sau lấy nét, trước đèn**. Đốm
  trắng do lấy nét không tính cho đèn; nếu lấy nét làm cháy hơn 0,1 % ảnh thì giảm chính lớp Lấy nét. Phần cháy do đèn
  vẫn bị giảm như trước.

Không đổi lõi dựng sáng (`light-recovery-core.js`), giao diện, bộ màu, hoàn tác hay lưu ảnh. Công thức và phiên đã lưu
hiển thị như cũ. Ảnh đang mở từ trước vẫn giữ lớp cũ; bấm lại kiểu cứu sáng để tính lại.

## Kết quả đo

| Kiểm tra | v222 | v223 |
| --- | --- | --- |
| Ảnh thang máy, lớp được tạo | có "Lấy nét · chống rung" | không có |
| Ảnh thang máy, độ sáng má (R), gốc 204,5 | tự cứu 205,0 · Flash 205,1 | tự cứu 204,1 · Flash 239,7 |
| Ảnh rung tay thật: Flash | bị tắt | giữ nguyên lớp Flash |
| 32 ảnh thật đã gửi: số ảnh bị lấy nét lại | 11 | 1 (đúng ảnh rung tay thật) |
| 50 ảnh làm mờ thử, độ giống ảnh nét (PSNR, trung bình) | +0,17 dB | +0,80 dB |

Trong 50 ảnh làm mờ thử, vài ca được phục hồi kém hơn trước một chút (tới khoảng 0,4 dB).

Ảnh thang máy vốn đã đủ sáng nên AI tự cứu sáng chỉ làm trong ảnh nhẹ và không thêm đèn. Muốn mặt sáng lên thì chọn Flash.

## Kiểm thử

`test/focus-thin-lines-v223.test.cjs`: 6 bài; 4 bài hỏng trên mã v222, 2 bài giữ hành vi cũ (ảnh rung thật vẫn được nhận
ra, ảnh không có nét mảnh tính như trước).
