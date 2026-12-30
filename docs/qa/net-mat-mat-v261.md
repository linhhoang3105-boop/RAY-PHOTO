# v261 · Làm nét mặt AI: mắt ra nét, hết xám đục

Người dùng báo sau khi làm nét ảnh bị mất nét ở người: "mắt bị mờ kìa bà".

## Nguyên nhân

Mô hình vẽ mắt sắc và đen. Lỗi nằm ở lúc RAY ghép:

1. Bản đồ nét của mặt chặn ở ±1,5 khẩu. Tròng mắt tối hơn da tới 5 khẩu, nên bị kéo thành xám đục; đốm sáng trong mắt cũng bị ghìm.
2. RAY chỉ ghép độ sáng tối, giữ màu của ảnh gốc. Ảnh mờ có vết ám xanh trong mắt, nên vết đó còn nguyên.

## Sửa

- Mỗi mắt có một bản đồ riêng (`eyes` trong lớp "Nét mặt AI"): độ sáng từ −6 đến +2,5 khẩu, cộng màu của mắt so với da quanh đó.
- Ánh sáng và màu da quanh mắt vẫn đọc từ ảnh, không lấy của AI. Mức so là **ánh sáng trung bình** quanh mắt (không phải trung bình
  log): vết mờ của ống kính dàn ánh sáng ra nhưng giữ tổng, nên ảnh mờ và bản vẽ của AI khớp nhau, da quanh mắt không bị sáng lên.
- Chỗ bản đồ mặt đã chạm sàn −1,5 khẩu (lọn tóc, lông mày đen) không còn bị kéo sáng lên.
- **Không tự vẽ mắt** khi ảnh không cho thấy mắt ở đó (tay, tóc, kính đen che): so bản vẽ của AI với ảnh trong khung mắt.
- Mặt dưới 105 điểm ảnh giữ cách cũ, 105–165 điểm chuyển dần: mắt chỉ rộng vài điểm ảnh, ghép vào thành đốm.
- Dùng cho cả hai cách ghép: mặt thường (bản 3) và người bị nhòe (bản 4).

## Đã thử

- Mười hai ảnh người thật của người dùng, 15 mặt (không lưu trong kho mã): mắt mở, mắt nhìn xuống, đeo kính, tóc che, tối, cháy sáng,
  mặt nhỏ trong ảnh nhóm. Mặt nhỏ trong ảnh nhóm giữ gần như cũ.
- Bấm nút thật trong app (Chromium giả lập iPhone 13): "Chỉ người" rồi "Khuôn mặt".
- `test/face-ai-eyes-v261.test.cjs`: độ sâu tròng mắt, hết ám màu, da quanh mắt giữ nguyên, mắt bị che, thanh kéo, xem trước khớp bản lưu,
  dữ liệu hỏng bị từ chối.

## Giới hạn

- Lớp đã lưu từ trước không có mục mắt nên vẽ ra như cũ. Muốn mắt mới thì bấm làm nét mặt lại.
- Ảnh gốc mất nét thì chi tiết mắt là do AI vẽ, có thể khác mắt thật đôi chút. Kéo "Độ nét mặt AI" xuống để giảm.
- Chưa thử trên iPhone thật.
