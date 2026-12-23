# v213 – AI cứu sáng người đứng trong bóng rất tối

Xuất phát từ ảnh chụp màn hình: một bạn nữ đứng trong bóng tối trước sân khấu sáng, chọn "AI tự cứu sáng" thì mặt, vai, tóc
sáng loang lổ, có hạt đen trên tay, và dải dưới ảnh kẹt ở dòng "Đợi AI Composer phối xong rồi bấm lại".

## Nguyên nhân và cách sửa

| Thấy gì | Vì sao | Sửa |
|---|---|---|
| Mặt, vai, tóc mỗi chỗ một màu, tay lấm tấm đen | Mặt ở mức dưới 0,17: da và tóc chỉ còn vài mức xám, phép thử từng điểm ảnh không phân biệt được nên đèn bám theo mảng | Lớp đèn dùng đèn cả người của "Cứu người tối" (khóa `deep` trong công thức) |
| Cánh tay, bàn tay không được sáng | Nhận diện trên ảnh quá tối bị thủng | Nhìn thêm một lượt trên bản đã nâng sáng, ghép hai lượt; dựa vào khung xương tay và độ sáng thật để vá vùng da |
| Đèn mới bị tự tắt | Bước tự kiểm coi ánh lan nhẹ quanh người là quầng sáng lỗi | Với `deep`, chỉ coi là lỗi khi có dải sáng nổi hẳn so với nền xa hơn |
| Đốm trắng, dải xám xanh dọc mép tóc | Hạt JPEG cạnh trời sáng bị thổi lên; màu ghế đỏ lọt vào phép lọc màu | Lọc chỉ trên điểm tối; vùng sát mép sáng được san đều hơn |
| Màu Thu Nhật làm người ám xanh | Đen của phim (màu ô liu) được pha trước, rồi mới nâng sáng người | Nâng sáng người trước, pha màu sau |
| Dòng "Đợi AI Composer…" không mất | Nút chỉ báo rồi thôi | Bấm khi AI khác đang chạy: tự đợi, xong thì làm tiếp; đổi ảnh thì hủy |

## Khi nào không dùng

Chỉ mặt bị che bóng còn tay, chân, áo sáng hơn hẳn (người ngồi ngoài nắng lấy tay che mặt): giữ cách chiếu cũ.
Công thức và lớp đã lưu không có khóa `deep` cho ra đúng điểm ảnh như v212.

## Đã thử

- Cảnh sân khấu dựng lại từ ảnh chụp màn hình (không có ảnh gốc), hai mức tối.
- 12 ảnh thật với AI tự cứu sáng: 3 ảnh người chìm trong bóng thay đổi (hết quầng vàng xanh, hết mảng loang), 9 ảnh còn lại
  giống v212 từng điểm ảnh.
- Ba kiểu flash trên ba cảnh tối; bước tự kiểm không báo lỗi nào.
- Màu Thu Nhật và một màu khác trên 6 ảnh thật, trước và sau.
- Bộ 90 màu: 5 màu (có Thu Nhật) trên 3 ảnh thật, giống v212 từng điểm ảnh.

## Còn giới hạn

- Ảnh quá tối, mặt gần như đen: sáng đều nhưng nét mặt vẫn mềm. Muốn rõ nét thì bấm "Tái tạo nét mặt".
- Lần đầu trên ảnh rất tối chậm thêm vài giây vì nhìn hai lượt.
- Chưa chạy trên iPhone thật.

Test: `test/person-rescue.test.cjs`, `test/light-recovery-review.test.cjs`, `test/ai-composer-recovery-recipes.test.cjs`,
`test/face-ai.test.cjs`.
