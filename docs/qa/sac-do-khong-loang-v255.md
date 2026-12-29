# v255 · Kéo Sắc độ cao, tường không loang nữa

Người dùng báo tường gần trắng bị loang hồng/xanh khi kéo Sắc độ.

**Nguyên nhân.** Bước "giữ da hồng" của Sắc độ nhận da theo góc màu. Tường be rất nhạt có góc màu nhảy loạn theo nhiễu ảnh, nên chỗ bị coi là da (giữ hồng), chỗ ngay cạnh thì không (ngả ngà vàng). Hai điểm tường lệch 0,002 thì sau mức 100 lệch 5 đến 7 lần (trung vị 4,5 ở mọi màu của hai bản). Bước "bớt ngà cho màu lạnh" cũng tách gắt như vậy ở mức nhẹ hơn.

**Sửa.** Đo trên ảnh thật: da có độ rực 0,05–0,09, tường và trần nhà 0,02–0,045 và vàng hơn. Hai bước trên nay tính theo khoảng cách trong mặt phẳng màu và vào từ từ (`face`, `chill` trong `color-shade.js`).

| | Trước | Nay |
| --- | --- | --- |
| Độ phóng to chênh lệch, trung vị / tệ nhất | 4,5 / 5,6 | 1,9 / 2,2 |
| Sắc da trên sáu ảnh, bốn màu phim | – | lệch tối đa 2 độ, độ rực lệch tối đa 0,003 |

- Dùng chung cho bản 27 màu và bản 90 màu. Công thức các màu phim không đổi.
- Ảnh, bản nháp, công thức đã lưu (`raySacDoPhim` 0 hoặc 1) vẫn ra đúng từng điểm ảnh như lúc lưu; test so với mã của v254. Kéo lại thanh thì chuyển sang cách mới (`raySacDoPhim` 2).
