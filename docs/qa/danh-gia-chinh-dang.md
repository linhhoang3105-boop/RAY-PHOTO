# Đánh giá Chỉnh dáng có sẵn (chỉ báo cáo, chưa đưa lại vào RAY)

Đối tượng: Chỉnh dáng đang chạy trong bản 90 màu. Bản Gọn màu (25 màu) vẫn tắt. Không sửa mã nào.
Thử trên ảnh thật của người dùng (ảnh không nằm trong repo), trong Chrome trên máy ảo, chưa thử trên iPhone thật.

## Kết quả

**Áp dáng tổng thể bằng AI, kiểu "Thon gọn rõ", mức 85 %**

| Ảnh | Kết quả |
|---|---|
| 1 người đứng, áo dạ dài | chạy: eo −18 %, bụng −16 %, hông −8 %; tay và chân bị bỏ qua |
| 1 người ngồi trên vách đá | "Chưa đo đủ vùng", ảnh không đổi |
| 1 người ngồi bên hồ | "Chưa đo đủ vùng" (chỉ đo được bụng), ảnh không đổi |
| 2 người, cô dâu chú rể | chỉ thấy 1 người, không đo được vùng nào |
| Công viên, 6 người | chỉ thấy 1 người, không đo được vùng nào |
| 1 người đứng xa cạnh cối xay | "Chưa tìm thấy cơ thể rõ" |
| Người đi xe đạp | "Chưa tìm thấy cơ thể rõ" |

Dùng được 1 trên 7 ảnh. Quét mất 2–4 giây.

Cắt sẵn từng người ra rồi quét lại (7 ảnh cắt từ 6 ảnh): chỉ ảnh người đứng cạnh cối xay chạy thêm được, vẫn chỉ eo, bụng, hông.
Vậy thấy được người thôi chưa đủ; bước đo bề rộng mới là chỗ tắc.

**Chất lượng ở ảnh chạy được**
- Nền gần như đứng yên: 0,32 % diện tích ảnh là nền bị xê dịch hơn 1 điểm ảnh, chỗ lệch nhất 5,8 điểm ảnh.
- Eo áo bị bóp thành một khúc, bắt đầu và kết thúc gọn trong từng vòng elip. Người không thon đều từ vai xuống chân.

**Chỉnh tay bằng vòng** (vòng Eo đặt đúng người, Ngang −50, không quét AI)
- Người hẹp lại rõ, vẽ mất khoảng 0,1 giây.
- Nền bị kéo theo: cạnh thẳng của cối xay cong vào, bụi hoa sát áo bị kéo nhòe. Vòng to hoặc đặt lệch thì khung cửa cong hẳn.
- Vai và cánh tay thu vào cùng eo vì vòng không phân biệt tay với thân.

## Vì sao

1. `pose-core.js` `measureWidth` đo bề rộng bằng một đường cắt ngang trong mặt nạ người. Tay áp thân, áo rộng, ngồi co chân đều làm
   đường cắt dính sang phần khác, nên vùng bị loại ("Vùng bị che, chạm thân hoặc thiếu viền rõ").
2. Quét dáng chạy trên toàn ảnh một lượt nên bỏ sót người nhỏ hoặc người thứ hai. Phần Xóa người từ v210 tìm được 2 và 6 người trên hai
   ảnh nhóm này.
3. Mỗi bộ phận là một vòng elip riêng. Các vòng cộng dồn chứ không theo một đường dáng liền, nên sinh khúc bóp.
4. Vòng chỉnh tay không dùng mặt nạ người, nên kéo luôn nền.

## Đánh giá

| Mục | Nhận xét |
|---|---|
| Chạy trên máy, không API | đạt |
| Tốc độ | đạt trên máy ảo |
| Giữ nền khi dùng AI | đạt |
| Giữ nền khi chỉnh tay | chưa đạt |
| Nhận người (nhóm, người nhỏ, ngồi) | chưa đạt |
| Dáng tự nhiên | chưa đạt |
| Giao diện | quá nhiều: 19 vòng, nét, đường viền, AI cùng làm một việc |

Kết luận: chưa nên đưa lại vào RAY. Phần biến dạng và giữ nền dùng lại được; phần đo dáng và cách uốn cần làm mới.

## Đề xuất khi làm tiếp module riêng

1. Dùng bộ tìm người của Xóa người (v210): mỗi người một mặt nạ, chạm số để chọn.
2. Quét dáng riêng trên từng người đã cắt, tách tay khỏi thân bằng khớp vai, khuỷu, cổ tay.
3. Thay các vòng bằng một đường bề rộng liền theo trục thân, đổi dần từ ngực qua eo xuống hông và chân.
   Không đo được vùng nào thì nội suy từ vùng kề, không dừng cả lượt.
4. Người thu lại để hở nền thì vẽ bù bằng phần vá nền v210, không kéo nền theo.
5. Giao diện còn 4 thanh: Thon gọn, Eo, Chân, Cao hơn. Bút tay chỉ để sửa thêm và luôn theo mặt nạ người.
6. Mốc để gắn lại: chạy được ít nhất 6 trên 7 ảnh trên, đường thẳng ở nền không cong, không có khúc bóp.
