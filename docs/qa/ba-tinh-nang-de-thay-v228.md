# v228 · Cứu cháy, Trong/Ngoài vùng, Lưu công thức ở chỗ dễ thấy

Yêu cầu: chữ "Cứu cháy" phải hiện bên ngoài cạnh "AI Cứu sáng"; việc chỉnh trong hoặc ngoài vùng và lưu công thức phải thấy được trong app.

## Trước v228

| Tính năng | Chỗ nằm | Vì sao khó thấy |
| --- | --- | --- |
| Cứu cháy sáng | Trong bảng AI Cứu sáng, dưới các kiểu Cứu sáng | Trang chủ và tab không nhắc tên; nút nằm dưới mép bảng trên điện thoại |
| Trong vùng / Ngoài vùng | Cuối hàng tìm kiếm + cường độ | Nằm ngoài mép phải màn hình, phải vuốt mới tới |
| Lưu công thức | Trong nút ⋯ và thẻ "＋ Lưu / nhập" | Trên điện thoại không thấy chữ "Lưu công thức" |

## Sau v228

- Trang chủ: thẻ "AI Cứu sáng · Cứu cháy", thẻ "Chỉnh trong / ngoài vùng", thẻ "Lưu công thức".
- Thanh công cụ: tab "AI Cứu sáng · Cứu cháy"; trong bảng, hàng "Cứu sáng" và hàng "Cứu cháy" cùng hiện, tên đứng cạnh nút.
- Bộ lọc, Điều chỉnh, Nắng: hàng đầu là Toàn ảnh / Trong vùng / Ngoài vùng rồi Cường độ. Vẽ vùng, Ghép nét, Ẩn vùng, ⚙ chỉ hiện khi đã chọn Trong hoặc Ngoài.
- Tìm bộ lọc và nhóm màu chung một hàng riêng.
- Dải Bộ lọc: thẻ đầu là "＋ Lưu công thức". Bảng Lưu ảnh có nút "Lưu công thức" (chỉ khi ảnh vừa dựng từ trình chỉnh ảnh, không hiện với video hay ảnh mở từ Kho).
- Trang hướng dẫn có mục riêng cho cả ba.

## Lỗi tìm thấy khi kiểm tra lại (có từ trước v227)

Lưu công thức ở ảnh A, mở ảnh B rồi chạm công thức đó: màu của A được mang sang B dưới dạng đang chỉnh, công thức lại chồng thêm một lớp y hệt nên ảnh đậm gấp đôi. Nay công thức thay phần màu mang sang. Chạm lại chính công thức vừa lưu trên cùng ảnh cũng không chồng nữa. Phần người dùng tự chỉnh trên ảnh B vẫn được giữ làm lớp riêng như cũ; Hoàn tác trở lại như trước khi chạm.

Màu trung bình ảnh B (R, G, B): mang sang 128,3/119,4/110,1 · sau khi chạm công thức, v227 129,3/110,3/94,2 (hai lớp) · v228 128,3/119,4/110,1 (một lớp).

## Đo trên cả bộ 90 màu và bộ 25 màu

Ảnh ngang, oval ở giữa, Phơi sáng −1 EV, độ sáng trung bình [giữa vùng, xa ngoài vùng]:

| | giữa vùng | ngoài vùng |
| --- | --- | --- |
| Gốc | 88,8 | 120,8 |
| Trong vùng −1 EV | 63,0 | 120,8 |
| Ngoài vùng −1 EV | 88,8 | 87,0 |

Cỡ màn hình đã xem: 390×844, 360×640, 1440×860; tiếng Việt và tiếng Anh; ảnh ngang và ảnh dọc.

Test: `test/features-in-sight-v228.test.cjs`, `test/workspace-dock.test.cjs`, `test/i18n.test.cjs`.
