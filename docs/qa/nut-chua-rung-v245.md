# v245 · Nút Chữa rung riêng

Người dùng không tìm thấy nút chữa rung, rồi yêu cầu: "sửa đi, thêm nút độc lập, để chủ động".

## Trước v245
- Bản 90 màu: chỉ có một nút, nằm dưới cùng bảng AI Cứu sáng, phải cuộn. Tên nút đổi theo ảnh, có lúc ghi "Làm nét mặt AI" dù ảnh bị rung.
- Bản 25 màu: thêm nút vàng trên ảnh, chỉ hiện khi RAY đo ra ảnh rung.
- Ảnh RAY đo ra nét thì không có cách nào bắt nó làm.

## Từ v245 (cả hai bản)
1. **Mục Chữa rung** trên thanh công cụ (sau Blur) và một thẻ ở trang chủ. Chọn chỗ chữa: Tự động, Cả ảnh, Chỉ người, Khuôn mặt (bản app không có Khuôn mặt). Bấm lúc nào cũng chạy. Xong có thanh kéo tăng giảm ngay dưới nút.
2. Nút "✦ Chữa rung, làm nét" đứng đầu hàng kiểu trong bảng AI Cứu sáng, không phải cuộn, tên không đổi.
3. Bản 90 màu cũng có nút vàng trên ảnh khi cả ảnh bị rung, mờ. Số đo này không tải AI nào. Lời mời "Tái tạo nét mặt" vẫn chỉ có ở bản 25 màu.
4. Mở video thì mục này khóa lại như các mục chỉ dành cho ảnh.

## Cách làm
- `frame-ai-core.js` `choose(measured, scope)`: ảnh đo ra mờ thì dùng đúng số đo; đo ra nét hoặc quá nhỏ để đo thì dùng mức nhẹ (σ 1,8, giới hạn 1,3 đến 3), không bịa ra vệt rung. AI vẫn chừa chỗ nào ảnh đã nét bằng.
- `frame-ai.js` `run(image, say, ask)`: có `ask` là người dùng tự bấm. Không có thì như cũ, ảnh nét không bị đụng tới.
- `face-ai.js` `run({scope})`: nút tự bấm. Chỉ hỏi tải AI khuôn mặt (86 MB) khi có mặt bị mờ hoặc người dùng chọn Khuôn mặt.
- `shake-fix.js`: chỉ là nút, chỗ chọn, dòng báo, thanh kéo. Không thêm thông số vào bản lưu; lớp cũ dựng ra y như trước.

## Đã thử (Chromium, giả iPhone 13 và màn 320 px)
- Ảnh rung giả lập: chữa cả ảnh khoảng 21 giây, hoàn tác và làm lại đúng, dòng báo đổi theo.
- Ảnh nét: chỉ người 6 đến 8 giây, cả ảnh 21 đến 27 giây; so ở cỡ 2400 px không thấy viền trắng hay vết vẽ, mặt giữ nét.
- Bảng AI Cứu sáng: thanh đèn vẫn nằm trong màn hình (605–609/616; màn nhỏ 518/520).
- Tiếng Anh đủ chữ. Chưa thử trên iPhone thật.
