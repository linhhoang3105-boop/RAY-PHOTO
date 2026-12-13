# v180 — "AI tự cứu sáng" đánh đèn bù cho ảnh nắng gắt

Người dùng gửi ảnh chụp màn hình: ảnh chân dung ngoài nắng, bấm "AI tự cứu sáng" thì ảnh gần như không đổi. Màn hình báo "Tác động hiện rất nhẹ; chưa tạo được thay đổi rõ ở vùng cần cứu". Câu hỏi: "có chắc là sửa đúng k? AI cứu sáng sao lại bị mất tích?"

## 1. Kiểm tra
- Đã chạy lại trong app thật (iPhone giả lập) với ảnh cắt từ ảnh chụp màn hình. Kết quả giống trên điện thoại: chỉ có 3 lớp (Giảm nhiễu, Giảm màn sáng mù, Chi tiết), không có lớp đèn, và cùng câu báo trên.
- Bản v178 (trước "Lấy nét") cho kết quả **giống hệt**, nên lỗi không do v179 gây ra.
  - "Lấy nét" của v179 không bật trên ảnh này vì ảnh nét.
  - Lớp đèn đã không có từ trước v179.
- **Nguyên nhân:**
  - "AI tự cứu sáng" chỉ bật đèn khi mặt tối hơn mức 0,36. Mặt trong ảnh này sáng 0,64, nên AI coi ảnh "không cần cứu".
  - Nhưng nắng gắt làm một phần mặt (bóng tóc trên má), cổ, áo và tóc chìm trong bóng tối.
  - Câu "Tác động hiện rất nhẹ" xuất hiện vì AI nhận nhầm nắng gắt là "vệt lóa" (điểm 0,60). Nó báo "cần cứu" nhưng không có bước nào làm thay đổi rõ.
- Các kiểu "Flash máy ảnh" và "Flash phim" vẫn chiếu sáng người bình thường trên ảnh này.

## 2. Sửa: đèn bù nắng gắt (giống tấm hắt sáng)
1. **Đo độ gắt của nắng trên mặt** (`faceShade` trong `ai-light-recovery.js`):
   - So độ sáng giữa của **da** ở hai nửa mặt (trái/phải và trên/dưới), lấy chênh lệch lớn hơn, tính bằng stop.
   - Tóc, mắt và lông mày được bản đồ da loại ra.
   - Kết quả đo trong app:
     - mặt không bị nắng chia bóng trong 17 ảnh người dùng: 0–0,64 stop;
     - ảnh nắng gắt này: 1,57 stop.
   - Số đo được lưu vào phân tích (`measurements[].shade`) và vào công thức.
2. **AI tự cứu sáng** (chỉ kiểu này) dùng độ gắt đo được:
   - **Ngưỡng:** từ 0,8 stop trở lên thì thêm lớp **"Đèn bù nắng gắt"**, mạnh dần tới đủ mức ở 1,6 stop.
   - **Áp dụng khi:** mặt đủ sáng, tức độ sáng giữa từ 0,18 (tác dụng đầy đủ từ 0,32). Mặt tối hơn đã có đèn chính như trước; khi đó đèn bù chỉ thêm vào phần bóng.
   - Lớp gồm hai phần:
     - **`fill` (tối đa 0,6):** đưa phần bóng trên mặt về gần mức trung bình của mặt, chỉ nâng phần bóng. Phần được nắng chiếu **không bao giờ bị tối đi**. Màu da và vân da giữ nguyên: không hồng da, không làm mịn, không tối nền như Flash phim.
     - **Đèn nhỏ cho cả người (tối đa +0,45 EV):** nâng tóc và áo trong bóng. Chỗ đã sáng do nắng được bộ chặn sáng của đèn giữ lại.
   - **Không tối viền nền** quanh người, vì tấm hắt sáng không phải đèn.
3. Các kiểu Flash máy ảnh, Flash mềm hoàng hôn, Flash phim và các kiểu màu không thay đổi.

## 3. Kết quả trong app
| Ảnh | Trước | Sau |
|---|---|---|
| Ảnh nắng gắt (cô gái, tường đá) | 3 lớp, gần như không đổi, báo "Tác động hiện rất nhẹ" | Thêm "Đèn bù nắng gắt": người, tóc và áo sáng hơn, bóng trên mặt mềm, nền và tường giữ nguyên. Báo "Đã kiểm tra vùng sáng, nhiễu và biên" |
| Mặt không bị nắng chia bóng (17 ảnh người dùng) | | Không thêm đèn bù, kết quả như cũ |
| Ảnh nắng có mặt hơi tối (tường gỗ) | Đèn chính | Đèn chính như cũ, thêm một chút làm phẳng bóng trên mặt (fill 0,16) |

Ảnh tổng hợp có bóng chiếm 1/3 mặt:
- phần bóng sáng thêm 1,07 stop, phía nắng chỉ tăng 0,40 stop;
- màu da lệch dưới 6°;
- nền xa người giữ nguyên từng byte.

## 4. Kiểm thử
- Thêm `test/light-fill.test.cjs` (4 test):
  - đo độ gắt của nắng trên mặt;
  - AI tự cứu sáng thêm đèn bù cho mặt nắng gắt, không thêm cho mặt sáng đều, các kiểu Flash không đổi;
  - đèn bù nâng phần bóng, không làm tối phía nắng, giữ màu da và nền; khi không có `fill` thì kết quả giống hệt bản cũ;
  - giới hạn của `fill`, công thức lưu và mở lại giữ `shade`.
- `npm test` và `npm run source:check` đạt. Mã khung chỉnh ảnh không đổi.

## 5. Giới hạn
- Ảnh thử được cắt từ ảnh chụp màn hình nên độ phân giải thấp. Trên ảnh gốc, số đo có thể lệch một chút.
- Bóng rất nhỏ (vài sợi tóc đổ lên mặt) chỉ được làm mềm một phần, vì đèn bù làm việc ở cỡ khoảng 1/4 mặt.
- Câu báo "Tác động hiện rất nhẹ" vẫn có thể hiện khi AI nhận nắng gắt hoặc hạt phim là vệt lóa mà mặt không bị chia bóng (ví dụ ảnh không có người). Khi đó chọn "Flash máy ảnh" hoặc chỉnh tay.
