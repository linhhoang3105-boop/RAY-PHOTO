# v182 — Nhuộm màu sáng hết bết

## Lỗi người dùng báo
Ảnh selfie tóc nâu tối nhuộm tím #9B83AD. Người dùng hỏi hai việc:
- Màu sáng trông bết: phẳng như một lớp sơn phủ lên tóc.
- Da đầu ở đường rẽ ngôi có bị nhuộm không.

## Nguyên nhân bết
Lõi `hair-core.js` ánh xạ độ sáng bằng đường cong odds với số mũ 0,85.

Khi đổi tóc tối (độ sáng trung vị khoảng 0,02) sang màu sáng, đường cong này ép tương phản quanh trung vị:
- Tím 0,26: còn khoảng 67%.
- Vàng be 0,35: còn khoảng 59%.
- Vàng sáng 0,66: còn khoảng 31%.

Kết quả: vùng tối trong tóc bị nâng gần bằng phần sáng, các lọn hòa vào nhau. Nhìn như tóc giả hoặc lớp sơn.

## Cách sửa (chỉ trong `makeStyles` của `hair-core.js`)
Thuốc nhuộm làm đổi màu gốc của sợi tóc, còn ánh sáng chiếu lên tóc vẫn như cũ. Vì vậy mỗi điểm giữ tỉ lệ sáng so với trung vị tóc của người đó:
- **Dưới trung vị:** `màu × (l/trung vị)^0,95`. Nếp tối tối theo đúng tỉ lệ cũ, không bị nâng phẳng.
- **Trên trung vị:** cuộn mềm theo log, dừng ở 82% khoảng còn lại tới trắng. Tóc có nắng, viền ngược sáng và mép tóc lẫn nền giữ màu, không cháy trắng.
- **Nếp sâu:** sắc màu được lọc thêm một lần như ánh sáng đi sâu vào sợi tóc, tức tỉ lệ kênh mũ tối đa 1,8. Nếp vàng ra màu mật ong, nếp tím ra tím đậm, không còn xám hoặc xanh rêu.
- **Phần bóng sáng nhất:** nhạt màu đi 35%, giống ánh bóng thật trên tóc.
- **Điểm trung vị:** vẫn đúng màu đã chọn.
- **Phần còn lại không đổi:** mặt nạ, chia chủ, bảo vệ da, trộn ánh sáng tuyến tính.

## Đo (ảnh của người dùng, vùng tóc chắc chắn, OKLab L)

| | L 5% | L 50% | L 95% | độ lệch | chi tiết nhỏ |
|---|---|---|---|---|---|
| Ảnh gốc | 0,13 | 0,28 | 0,51 | 0,113 | 0,0082 |
| Tím, bản cũ | 0,35 | 0,64 | 0,87 | 0,152 | 0,0113 |
| Tím, bản mới | 0,30 | 0,63 | 0,85 | 0,170 | 0,0132 |
| Vàng sáng, bản cũ | 0,58 | 0,86 | 0,97 | 0,120 | 0,0096 |
| Vàng sáng, bản mới | 0,40 | 0,85 | 0,98 | 0,189 | 0,0162 |
| Nâu tây, bản cũ | 0,24 | 0,46 | 0,71 | 0,138 | 0,0100 |
| Nâu tây, bản mới | 0,22 | 0,46 | 0,65 | 0,130 | 0,0099 |

- Màu sáng có thêm chiều sâu rõ rệt. Ví dụ vàng sáng: vùng tối từ L 0,58 xuống 0,40, độ lệch tăng khoảng 60%.
- Màu tối (Nâu tây) gần như không đổi.
- Đã kiểm thêm 4 ảnh cũ (ngược sáng, nắng chiếu đỉnh đầu, ảnh ghép 2 người, ảnh 4 mặt). Không cháy trắng, không viền trắng ở mép tóc hay ở cổ.
- Bản thử đầu dùng mũ 1 và vai mềm tới trắng: viền tóc lẫn nền và da cổ bị trắng xóa. Đã bỏ.

## Da đầu (đường rẽ ngôi)
- Ảnh bị nhòe chuyển động. Mặt nạ tóc AI cho đường ngôi 100% là tóc.
- Màu đường ngôi là xám trung tính (C 0,013), khác màu da mặt (C 0,044–0,05).
- Đã thử hai bộ tự nhận da đầu, đều bỏ vì bắt nhầm tóc thật:
  - Theo màu gần da mặt: bắt nhầm tóc nâu có nắng chiếu đỉnh đầu (ảnh 09d0b628).
  - Theo dải sáng mảnh ở vùng đỉnh đầu: bắt nhầm viền tóc ngược sáng (0f367cc2) và mép tóc lẫn nền.
- Hướng an toàn cho da đầu: cọ tẩy vùng nhuộm bằng tay, chưa làm.

## Kiểm thử
`test/hair.test.cjs` thêm 3 bài. Cả 3 đều trượt với lõi v181:
- Tóc tối nhuộm vàng sáng: tỉ lệ sáng giữa lọn sáng và lọn tối phải > 2 (bản cũ 1,4), trung vị đúng màu.
- Nếp sâu phải ấm hơn màu chọn ít nhất 8% theo đỏ/lục, trung vị giữ đúng sắc.
- Điểm sáng gấp hàng chục lần trung vị không cháy trắng, vẫn giữ màu tím, và vẫn sáng theo đúng thứ tự.
