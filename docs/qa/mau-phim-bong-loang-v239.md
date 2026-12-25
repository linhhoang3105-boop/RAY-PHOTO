# v239 – 25 màu phim theo ảnh mẫu, và Bóng loáng cả ảnh

Yêu cầu: "tui muốn các màu phim của tui sẽ như này" (kèm ba ảnh phim mẫu) và "phần bóng loáng trong make up có hiệu chỉnh trên toàn ảnh được k?"

## Màu phim (chỉ bản 25 màu)

Ba ảnh mẫu có chung: đen thật sâu, màu đặc và trầm chứ không chói, vùng sáng ngả kem, bóng tối ngả ô liu.

| Ảnh mẫu | Màu gần nhất trong app |
|---|---|
| Phố nắng, nhà vàng, xe đỏ | Portra ấm |
| Phòng tối có cửa sổ | Fuji lục |
| Chụp flash trong trung tâm mua sắm | Đêm flash |

Các màu còn lại được chỉnh theo cùng tinh thần, mỗi màu vẫn có nét riêng.

- `rescueDeep` ("Giữ đen sâu khi cứu sáng", trong Điều chỉnh): app cứu sáng xong thì trời đêm, tóc, áo đen trở lại gần độ tối cũ; hạt nhiễu
  trong vùng đen không nổi lên.
- Công thức màu bản v3 thêm một số "màu đặc": màu càng rực càng trầm như lớp thuốc màu của phim. Bắt màu ảnh mẫu vẫn ghi v2.
- Da: sắc da lệch không quá 8° so với gốc ở cả 23 màu có cuộn phim riêng.
- Viền giấy phim nham nhở trong ảnh mẫu đã có sẵn: Khung → Viền quét.

**Không đổi:** 90 màu của bản đầy đủ và công thức 25 màu đã lưu từ bản trước. Dựng 115 màu trên 3 ảnh, 345 ảnh giống bản v238 từng điểm ảnh.
Bản nháp và "Màu của tôi" lưu con số nên vẫn ra màu cũ; chọn lại màu trong Bộ lọc thì ra màu mới.

## Bóng loáng cả ảnh

Một thanh, mặc định Tắt, ở ba chỗ (cùng một giá trị):

1. Tab **Makeup**, ngay dưới AI tự make / Các look / Chỉnh tay.
2. Trong khung Makeup, cạnh Bóng loáng của gương mặt.
3. **Điều chỉnh**, sau Độ bóng.

`photo-gloss.js` tìm chỗ ảnh đang bắt sáng (vật sáng nhỏ nổi trên nền tối hơn), đẩy sáng lên, làm trầm ngay bên cạnh và thêm quầng sáng mềm.

- Tường, trời, áo trắng là mảng rộng nên không bị sáng rực. Tường có hạt nhiễu không nổi đốm. Trời lọt qua kẽ lá không bị coi là bề mặt bóng.
- Da chỉ sáng nhẹ theo khối, không nhặt lỗ chân lông. Son giữ màu.
- Dùng được với Trong vùng / Ngoài vùng, lớp, hoàn tác, công thức. Đổi màu phim hay Cường độ màu thì mức bóng giữ nguyên.
- Trong khung Makeup: Quay lại trả về mức lúc mở; Xong thì giữ mức mới.

## Đã đo (trình duyệt giả lập iPhone 13)

- Thanh thấy ngay không cần cuộn ở bản 25 màu, bản 90 màu và tiếng Anh.
- Hoàn tác: ảnh về đúng từng điểm ảnh. Vùng đã chọn: bên ngoài không đổi điểm nào.
- Lưu 12 MP: thêm khoảng 1 giây.

## Còn hạn chế

- Chưa thử trên iPhone thật.
- Kéo tới 90–100 thì lá cây và cỏ khô bắt sáng khá gắt; mức 40–70 tự nhiên hơn.
- Ảnh chụp bằng điện thoại không có đủ ánh sáng gốc như ảnh phim thì màu giống nhưng độ sâu không y hệt.

## v240: thanh Bóng loáng cả ảnh ngay trong Bộ lọc

Người dùng tìm thanh bóng loáng ở chỗ chọn màu phim mà không thấy: v239 chỉ đặt nó ở Makeup, trong khung Makeup và ở Điều chỉnh.

- Thêm một hàng mảnh ngay dưới Cường độ, trên các nhóm màu. Bốn thanh dùng chung một giá trị `photoGloss`; cách tính không đổi.
- Khung công cụ giữ nguyên chiều cao nên ảnh không đổi cỡ. Hàng mới lấy khoảng trống dưới dải màu.
- Chỉ hiện ở Bộ lọc. Khi mở Mặt & da thì vẫn còn, tên nhóm màu nhỏ tạm ẩn để đủ chỗ.

Đã đo trên khung giả lập iPhone SE, 13, 14 Pro Max, màn 360 × 560, xoay ngang, máy tính, hai bộ màu và tiếng Anh. Chưa thử trên iPhone thật.


Giới hạn đã biết: khi mở Mặt & da mà dòng báo "đang tìm người" còn hiện (lần đầu khoảng 10–20 giây), dải màu bị che bớt khoảng 25 px phía dưới. Trước v240 cũng che gần bằng vậy (23 px). Dòng báo tắt thì dải màu hiện đủ.

## v241: trả lại độ ấm cho màu phim

Người dùng: "màu phim nào còn đang yếu thì điều chỉnh, các màu phim cũ khá ổn, phim mới có phải hơi lạnh?" Đúng vậy.

Đo 25 màu trên 8 ảnh, so v238, v239 và v241:

- v239 giảm lớp ấm quá tay (Portra ấm: temp .25 → .05). Xám sáng của Portra chỉ còn đỏ hơn lam 32 mức, bản cũ là 57. Màu lạnh cũng bớt lạnh, nên mất chất riêng.
- v239 tối hơn: ảnh thiếu sáng gần như không được cứu, vì `rescueDeep` = 1 ở mọi màu.
- Có cặp gần trùng nhau: Trong veo – Phim trung tính, Cinestill lạnh – Lam trời (cách nhau 11–14 phần nghìn OKLab).

Đã sửa trong `preset-curated.js`:

- Độ ấm hoặc lạnh về gần v238, chia giữa thanh trượt và cuộn phim. Portra 56, Vàng hoài cổ 81, HK điện ảnh 70 ở xám sáng. Vẫn giữ đen dày và màu trầm (`dense`) của v239.
- `rescueDeep` 0,55 cho màu ngày; Đêm flash, Flash trắng, HK đêm giữ 1.
- Portra ấm trắng ngả kem, lá xanh tự nhiên; Vàng hoài cổ ngả vàng hẳn; Fuji lục xanh lá rõ; Cinestill lạnh ngả hồng tím; Lam trời xanh biển.
- Nắng Phố là màu yếu nhất: thêm độ rực và tách tông, da hết nhạt (độ rực da 42 → 53 trên ảnh đêm).
- Hai màu gần nhau nhất nay cách 21 phần nghìn (v239: 11, v238: 21).

Sắc da lệch dưới 8° ở mọi màu. Bộ 90 màu và công thức đã lưu không đổi. Chưa thử trên iPhone thật.
