# v209 — Makeup giữ nét tối đa, kiểm tra toàn diện

Yêu cầu: "make up: giữ nét tối đa, kiểm tra toàn diện".

## Cách kiểm

Chạy từng công cụ và từng kiểu makeup có sẵn trên ảnh thật của người dùng (ảnh không nằm trong repo), đo:
phần chi tiết còn lại so với ảnh gốc ở da, mắt, mí, mày, môi; phần thay đổi ngoài mặt; thời gian vẽ.

- Mọi thanh ở 0: ảnh ra giống hệt ảnh vào.
- Không công cụ hay kiểu nào chạm tới ngoài mặt (độ lệch 0).
- 32 kiểu có sẵn chạy đủ trên ba mặt, không báo lỗi lớp nào.

## Lỗi tìm được và đã sửa

| Lỗi | Trước | Sau |
|---|---|---|
| Kem nền, "Làm sáng" da, nhuộm da cắt cứng quanh mày, mắt, môi (nhìn như dán khuôn) | viền đa giác cứng | mép mềm theo độ nét của ảnh; mày và môi nhận 40 % ánh sáng của da |
| Son xóa mất rãnh môi, nhìn như nhựa | còn 29–46 % | còn 69–80 % ở mức mặc định; kéo "Giữ chi tiết thật" để tăng giảm |
| Viền son sắc như dao cắt | – | mềm bằng nét của ảnh, "Viền rõ" vẫn sắc |
| Son nhạt đè son đỏ cũ còn viền đỏ | viền đỏ ngoài son | phủ rộng thêm một chút khi son mới nhạt hơn |
| Gọng kính vàng bị làm mịn mất trên má | đứt đoạn, mờ | còn nguyên, ăn theo độ sáng da mới |
| Kiểu có sẵn làm mất vân da | còn 67–83 % (mặt có mụn, nhiều bóng), 81–92 % | 76–85 %, 90–98 %; đốm mụn đã che không hiện lại |
| Đuôi kẻ mắt gãy khúc ở khóe (hình dấu tick) | chữ V hở | liền một đường |
| Mày vẽ lại giống nét bút chì trên da trống | sợi đậm, nền thưa | nền phấn đầy hơn, sợi nhạt lại, mày nhỏ vẽ nhẹ hơn |

Muốn da mịn hẳn: các thanh "Mịn da", "Làm mịn da mụn", "Lỗ chân lông" vẫn làm như cũ, vì mức giữ vân da hạ theo thanh kéo.

## Giới hạn

- Son che son cũ rất đậm bằng màu rất nhạt vẫn còn ám sắc cũ ở mép môi.
- Vật trong suốt chạm miệng (ống son, ống hút trong) có thể bị coi là da ở phần đầu ống.
- Đo trên máy ảo, chưa đo tốc độ trên iPhone thật.

## Mã

`source/makeup-lab/lab.js`: `featureGuard`, `paintProtectedFeatures`, `lipTextureRef`, `restoreLipTexture`, `skinTextureShare`,
`restoreSkinTexture`, `restoreGlassesFrame`, `renderLiner`, `renderBrows`. Test: `test/makeup-detail.test.cjs`.

## Test

Bộ đầy đủ: 1398 test, 1395 đạt, 3 bỏ qua, 0 lỗi.
