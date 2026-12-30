# v258 · Nhuộm và uốn như tóc thật

Người dùng gửi lại góp ý chi tiết về ảnh nhuộm và uốn làm bằng RAY. Dựng lại từng lỗi trên sáu ảnh thật rồi sửa lần lượt.

## Nhuộm tóc (`hair-tone-core.js`, gắn bằng `hair-tone.js`)

| Góp ý | Trước | Bây giờ |
| --- | --- | --- |
| Đường ngôi | da đầu ám màu nhuộm | dò theo đường ngôi từ trán lên đỉnh, da đầu giữ sắc da, còn khoảng 14% màu, mép chuyển êm |
| Tóc sót | mảng ngược nắng và sợi bay còn màu cũ | viền sáng, sợi mảnh bay trên nền và khe tối giữa tóc đều được phủ một lớp nhẹ |
| Sáng tối | tím khói phẳng, phần tối ngả đen | nhuộm quanh độ sáng riêng của từng chỗ: chỗ bóng nhạt màu đi, nếp tối vẫn còn ánh màu |
| Tấm nâu | đỉnh xám, thân cam | sắc màu được thay nhiều hơn độ sáng nên gốc và ngọn về cùng một màu |

- Áo sáng màu lộ giữa các lọn tóc giữ nguyên màu: chỗ nào giống áo ngay bên cạnh thì chỉ những sợi tối hơn áo mới được nhuộm.
- Khuy sáng, ve áo xám lẫn trong đuôi tóc được nhận ra bằng màu và không bị nhuộm. Tóc cam rực dưới nắng vẫn là tóc.
- Nhiều người trong ảnh: màu của người này không sang tóc người bên cạnh.

## Uốn tóc (`hair-style-core.js`, `person.loose`)

- Sóng và Lọn to chia thành từng lọn; mỗi lọn có độ sâu, độ dài sóng, điểm bắt đầu riêng, cứ sáu lọn có một lọn gần thẳng, thêm ít sợi con.
- Chân tóc gần thẳng, sóng bắt đầu từ ngang cằm rồi tăng dần. Nút vùng đầu tiên đổi tên thành "Tự nhiên" cho hai kiểu này.
- Mặt, cổ, tay, áo, dây đeo và vật kim loại cạnh tóc đứng yên.
- **Xoăn hippy giữ nguyên**, vẫn chạy từ đỉnh đầu như người dùng đã chọn. Duỗi giữ nguyên.

## Thứ tự

Uốn trước, nhuộm sau: lõi uốn trả về chỗ tóc nằm sau khi uốn (`out.maps`), màu bám theo sáng tối của lọn mới. Tóc phồng làm sau cùng.

## Bản nháp cũ

`hairDye2` và `hairCurl2` chỉ bật khi người dùng chạm vào màu tóc hoặc thanh uốn. Bản nháp và công thức lưu trước v258 không có hai khóa này nên vẫn vẽ bằng lõi cũ, giống hệt từng điểm (24/24 tổ hợp kiểu uốn trên bốn ảnh).

## Tốc độ (máy thử, bản xem trước 800×600)

- Đổi màu: 45–90 ms. Kéo thanh uốn khi đã nhuộm: khoảng 0,35 giây một lần; thả tay thì vẽ lại bản đầy đủ.
- Đang kéo, màu được tính ở nửa cỡ bản đồ tóc; ảnh lưu luôn tính đầy đủ.

## Còn hạn chế

- Sợi mái mảnh nằm trên trán khi app không tìm được khuôn mặt có thể vẫn giữ màu cũ.
- Tóc đen hoặc xám bay trên nền có hoa văn: app không tách được khỏi nền bằng màu nên để nguyên.
