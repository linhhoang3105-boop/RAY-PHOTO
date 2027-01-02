# v266 · Tìm đủ người trên iPhone thật, và cất nháp ở thẻ Riêng tư

Người dùng gửi ảnh màn hình iPhone: tab Nhuộm tóc chỉ có "Người 1", kèm dòng đỏ "Error preparing Blob/File data to be stored in object store". Sau đó xác nhận: "v265 vẫn nhận diện 1 người".

## Nguyên nhân

1. **Sót người.** Mô hình tìm mặt thu cả ảnh về 128 px. Mặt nghiêng đeo kính của người bên trái ra điểm sát ngưỡng .35: Chrome .49, lõi Safari (WebKitGTK) .36–.38. Trên lõi Safari, biến thể ảnh tóc đã uốn xoăn cho đúng lỗi của người dùng: v265 ra 1 người. Lượt thử của v265 chỉ chạy Chrome nên không thấy.
2. **Bấm "Nhận diện lại tóc" vẫn 1 người.** Trung tâm nhận diện trả lại kết quả đã giữ cho ảnh đó.
3. **Dòng đỏ.** Safari ở chế độ riêng tư không cho cất Blob/File vào IndexedDB (WebKit 198278, 188438, 268037), chỉ nhận byte. Dựng lại được đúng từng chữ. Nháp, Kho ảnh, ảnh nhỏ của công thức và sticker đều hỏng theo.

## Sửa

- `beauty-runtime.js` `faceSpots()`: ngoài lượt nhìn cả ảnh còn năm ô 60% phóng gần. Cùng mặt đó được .66–.83 ở cả hai trình duyệt. Mô hình nhẹ không chạy được thì mô hình đặt mốc tự nhìn năm ô đó.
- `vision-hub.js`: quét lại khi đã có người là tìm kỹ (ngưỡng .2, thêm chín ô 40%), chỉ thêm người, không làm mất ai; có người mới thì tách tóc lại. Mặt mới của lượt này phải có từ 60% da mặt khi soi gần (mặt thật đo được từ 83%, vai áo khoác nâu 47%).
- Nút "Thiếu người? Tìm lại" cạnh danh sách người, kết quả báo ngay trên ảnh.
- `source/makeup-lab/lab.js` `locateFaces()`: Makeup nhìn cùng năm ô, vì cũng dùng ngưỡng sát mép đó.
- `album-store.js` `keep()`: kho từ chối tệp thì đổi sang byte rồi cất lại, đọc ra dựng lại đúng tệp (tên, loại, ngày). Máy cất được tệp thì dòng cất y như trước. Kho màu và sticker dùng chung. Lỗi kỹ thuật tiếng Anh không hiện ra nữa; nháp tự lưu hỏng thì chỉ báo một lần cho mỗi ảnh.

## Đã thử

- Lõi Safari, 13 biến thể ảnh của người dùng (cỡ 600–4032 px, tối, sáng, nhuộm, xoăn, nén mạnh, cắt từ ảnh màn hình): v265 sót 1 biến thể, v266 đủ 2 người ở cả 13.
- App thật trên Chromium khổ iPhone: mở thẳng, sau Makeup, sau AI Cứu sáng, bản đầy đủ: đều 2 người. Ca chỉ có 1 người, đã nhuộm, bấm tìm lại: ra 2 người, màu đã nhuộm còn nguyên.
- 80 ảnh thật (không lưu trong kho mã): lượt thường thêm 9 mặt, soi từng mặt đều là mặt thật; không mất ai. Trung bình thêm khoảng 0,04 giây mỗi ảnh.
- Lõi Safari chế độ riêng tư: lưu nháp, tải lại trang, mở nháp, chỉnh và lưu tiếp, xuất ảnh vào Kho, lưu công thức có ảnh nhỏ: không còn lỗi.
- `test/tim-du-nguoi-v266.test.cjs`.

## Giới hạn

- Chưa thử trên iPhone thật; lõi Safari ở đây là bản Linux.
- Thẻ Riêng tư xóa sạch nháp và Kho ảnh khi đóng thẻ, đó là luật của Safari.
- Tệp trên 96 MB (video dài) không đổi sang byte, vẫn báo chưa cất được.
- Nháp cũ giữ danh sách người lúc lưu; bấm "Thiếu người? Tìm lại" để thêm người còn thiếu.
