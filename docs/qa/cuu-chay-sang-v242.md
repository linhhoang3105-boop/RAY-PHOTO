# Cứu cháy sáng mạnh hơn (v242)

Người dùng báo: "cứu cháy sáng đang yếu lắm luôn". Đo lại trên ảnh thật thì đúng: bản v226 xóa gần hết điểm cháy theo con số,
nhưng chỉ nén khoảng 30 mức sáng trên cùng nên nhìn trước/sau gần như một.

## Đổi gì (`dist/darkroom/highlight-core.js`, đời 2 của phép tính)

- Thêm bản đồ "cần kéo mạnh" (`need`, lớp thứ 11 của bản đồ), đo riêng cho da, tóc, áo và cảnh. Trời cháy không làm tối khuôn mặt đang đẹp, và ngược lại.
- Đường nén bắt đầu sớm hơn và sâu hơn ở chỗ cần kéo; chỗ không cháy vẫn theo đường cũ.
- Kéo tối tới đâu trả màu tới đó: da về một màu da chung của tấm ảnh, lấy ở chỗ da sáng mà chưa cháy (hồng, không bệch, da trắng không thành cam), trời về màu trời, lá cỏ đậm lại khi chút màu còn sót đúng là màu vùng quanh.
- Chỗ da còn dữ liệu giữ khối và màu của chính nó, để mặt không phẳng như đánh phấn.
- Mặt trơn (tường, rèm, trời) nối liền với chỗ cháy được kéo cùng một sức trên cả mặt, dừng ở mép vật khác. Không có bước này, chỗ sáng nhất tụt tối hơn chỗ bên cạnh tới 26 mức, thành mảng xám.
- Ô cửa sổ, khe rèm giữa tường sáng, khoảng trời cháy giữa mây không còn bị coi là đèn. Mặt trời lặn và đèn đêm vẫn giữ nguyên.
- Mức tự tính 60–95. Ảnh chỉ sát trắng mà chưa mất gì: 30–40. Tường, áo trắng phơi đúng sáng: báo không cháy, giữ nguyên ảnh.

## Ảnh đã lưu

Phiên ghi thêm `v: 2`. Nháp và công thức cũ chỉ có `{amount}` vẫn dựng bằng đời 1. So từng điểm ảnh với bản v241 trên 19 ảnh: khác 0.
Mở nháp cũ rồi bấm **Cứu lại** thì chuyển sang bản mới.

## Đo trên ảnh thật

19 ảnh: 3 ảnh không cháy vẫn giữ nguyên. Mặt và tay bị nắng gắt có lại màu da, mây và trời có khối, cỏ và lá trong nắng có màu.

## Giới hạn

Chỗ đã trắng xóa cả ba màu thì không còn chi tiết để lấy lại: bản này chỉ hạ sáng và trả màu theo vùng quanh, không vẽ thêm mây hay nét mặt.
Chưa thử trên iPhone thật; mới chạy trên Chromium giả lập cỡ iPhone 13.
