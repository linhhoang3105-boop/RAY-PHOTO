# v220 – Nắng mở ở 0, thêm Tia nắng, rời AI Cứu sáng không cần Đóng, chạm vào ngày

## Nắng

- Mở tab Nắng hoặc bấm qua lại giữa các kiểu **không đổi ảnh**. Trước đây mở tab là nắng tự bật 35. Cường độ của mọi kiểu
  bắt đầu ở 0, kéo mới bật. Nút "Bật nắng" và nút chọn hình (Tròn, Oval, Dải) vẫn bật, vì đó là người dùng chủ động chọn.
- Kiểu mới **Tia nắng** (`sun-rays-core.js`, `sun-rays.js`): tia tỏa ra từ mặt trời, như nắng sớm lọt qua tán lá.
  - Kéo cường độ lần đầu: RAY tự tìm chỗ sáng trắng nhất phía trên ảnh làm mặt trời. Quầng sáng chưa cháy trắng thì mặt trời
    được đặt ngay ngoài mép trên. Chạm hoặc kéo trên ảnh để đặt lại, kéo ra sát mép để nắng chiếu từ ngoài khung.
  - Tia mạnh ở chỗ trời lọt qua lá, yếu ở chỗ bị che; đọc từ ảnh gốc nên đổi màu phim không làm tia nhảy chỗ.
  - Tia nằm sau người (nhận diện dùng chung của RAY, trên máy). Vẽ ngay, có vùng người thì tự vẽ lại.
  - Thanh: cường độ, hướng, độ xòe, độ dài, số tia, mềm tia, màu nắng, nắng phủ lên người; nút "Tìm nắng trong ảnh", "Đổi dáng tia".
  - Đang kéo dùng lưới thưa (42 ms, cùng vị trí mặt trời 23 ms), thả tay vẽ lưới đủ (106 ms, đo bằng Node trên máy thử).
- Lỗi cũ tìm ra khi kiểm tra và đã sửa:
  - Lật hoặc xoay ảnh mà **Viền nắng** và **Nắng chiếu người** không đổi hướng theo ảnh.
  - Lưu ngay khi RAY còn đang tìm người thì ảnh lưu **không có** Viền nắng / Nắng chiếu người. Giờ lưu chờ tìm xong.

## AI Cứu sáng

- Trước: bảng AI chỉ tự đóng khi sang tab khác Bộ lọc, nên bấm **Bộ lọc** hoặc **Vẽ** thì bảng vẫn che. Giờ bấm tab nào cũng
  sang ngay, kết quả AI được giữ.
- Rời đi khi AI còn đang tính: tính xong thì kết quả tự được giữ, không phải quay lại bấm Áp dụng.

## Dấu ngày

- Chạm vào ngày trên ảnh thì ẩn, chạm vào ảnh thì hiện lại (`date-tap.js`). Chỉ nhận một chạm ngắn, một ngón, không kéo.
- Không hiện lại bằng chạm ở Xóa người, Ghép người, Thay nền và khi đang có mặt trời / vòng nét trên ảnh: chạm ở đó đã có việc riêng.
- Máy nhớ lựa chọn. Trước đây mở ảnh mới là ngày tự bật lại.
- Bật / tắt ngày không làm mất kết quả AI đang chỉnh; AI không đổi ngày.

## Kiểm tra

- `test/sun-rays.test.cjs`, `test/date-tap.test.cjs`, thêm ca trong `test/ai-composer-ui.test.cjs`.
- iPhone 13 giả lập, ảnh thật: mở Nắng và bấm đủ 5 kiểu, ảnh không đổi một điểm nào; 10 tab bấm từ bảng AI đều sang; lưu ngay sau khi
  bật Nắng chiếu người và Tia nắng, tệp có đủ nắng; lật ngang, nắng lật theo.
