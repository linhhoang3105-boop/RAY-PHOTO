# Bắt màu ảnh mẫu sát hơn, có Mức giống — v142

## Phản hồi

"Kiểm tra 2 ảnh có đúng gần giống màu không? Sao tôi thấy áp lên chưa đúng?"

- Ảnh mẫu: cô dâu cầm hoa, ảnh phim có viền trắng.
- Ảnh đang sửa: đồi cỏ hồng.
- Bạn gửi kèm kết quả v141.

## Đo lại (khoảng cách màu tới ảnh mẫu, so theo 10 vùng sáng tối)

Thang đo: trung bình khoảng cách OKLab ×1000 giữa màu trung bình của vùng cùng thứ hạng sáng tối trong hai ảnh; càng nhỏ càng giống.

| Ảnh | Màu | Sáng tối |
|---|---|---|
| Ảnh gốc | 21,1 | 11,6 |
| v141 (bạn đã thử) | 16,0 | 7,1 |
| v142 · Tông pha | 17,8 | 7,2 |
| v142 · Cân bằng (mặc định) | 15,5 | 7,0 |
| v142 · Sát ảnh mẫu | 11,4 | 5,2 |

## Nguyên nhân ở v141

1. **So theo độ sáng tuyệt đối.**
   - Ảnh phim cầm hoa tối hơn: váy kem nằm ở độ sáng 0,6–0,7. Ở độ sáng đó, ảnh đồi cỏ là cỏ hồng nắng.
   - App ghép nhầm "váy kem" với "cỏ hồng", rồi kéo vùng sáng về lam.
2. **Ám màu chỉ đo trên vùng gần trung tính, chép khoảng một nửa.**
   - Vùng gần trung tính sáng nhất của ảnh mẫu là da cô dâu (hồng), nên vùng sáng bị đẩy sang hồng.
   - Mức chép quá nhẹ, nên ảnh gần như không đổi.
3. **Khung tự cắt bỏ nhầm áo vest đen ở mép trái**, coi nó là lề giao diện.

## Sửa (`color-match-core.js`)

- **Vùng sáng tối theo thứ hạng:**
  - Mỗi ảnh chia 10 phần bằng nhau từ tối nhất đến sáng nhất.
  - Mỗi mốc độ sáng của ảnh đang sửa lấy vùng cùng thứ hạng ở ảnh mẫu, nên vùng sáng nhất vẫn ghép với vùng sáng nhất dù hai ảnh sáng tối khác nhau.
- **Màu từng vùng = màu trung bình mọi điểm + ám vùng gần trung tính, pha theo Mức giống.**
  - Màu trung bình chép 90% (Sát ảnh mẫu: 100%).
  - Độ tản màu (độ rực) chép 85%.
  - Trần dời màu 0,08 mỗi mốc (Sát ảnh mẫu: 0,1). Giới hạn lưu công thức nới lên ±0,1; công thức v141 vẫn hợp lệ.
- **Đường tông:**
  - Ảnh mẫu đậm hơn thì tông giữa chép 35% (Sát ảnh mẫu: 70%).
  - Ảnh mẫu sáng hơn vẫn chỉ chép 30%, nên ảnh tối không bị kéo sáng như ảnh nắng.
- **Làm mượt nhẹ** giữa các mốc, để màu từng vùng không bị pha loãng.
- **Khung tự cắt:** cột chỉ bị coi là lề giao diện khi gần như trơn cả cột (≥90%). Áo vest, tóc tối ở mép ảnh được giữ; lề app và viền ảnh phim vẫn bị cắt.

## Mức giống (hộp "Lấy màu từ ảnh này")

| Mức | Pha màu trung bình | Dùng khi |
|---|---|---|
| Tông pha | 20% | Chỉ chép tông của ảnh (ám kem, đen nâng, độ dịu), giữ màu đồ vật |
| Cân bằng (mặc định) | 50% | Cân giữa giống ảnh mẫu và giữ cảnh tự nhiên |
| Sát ảnh mẫu | 100% | Giống ảnh mẫu nhất; cảnh khác hẳn ảnh mẫu sẽ đổi màu nhiều (cỏ hồng ngả hồng đất, ảnh đậm hơn) |

- Lựa chọn được nhớ trên máy.
- Thông báo sau khi bắt màu ghi mức đã dùng.

## Giới hạn

- Màu của ảnh cầm hoa phần lớn là màu đồ vật: váy kem, da, bó hoa vàng/xanh/hồng.
- Bắt màu chép tông và màu từng vùng sáng tối, cùng sắc của từng dải màu (lá với lá), nhưng không biến cỏ hồng thành váy kem.
- Muốn sát nhất thì chọn Sát ảnh mẫu.

## Kiểm chứng

- `test/color-match.test.cjs`, 3 bài mới:
  - Ảnh mẫu tối hơn vẫn ghép vùng sáng với vùng sáng; tông giữa đậm hơn.
  - Áo vest tối ở mép được giữ, lề app trơn vẫn bị cắt.
  - Ba mức giống xếp đúng thứ tự độ giống.
- Trình duyệt (iPhone 13 giả lập):
  - Khung cắt giữ áo vest, chỉ bỏ viền trắng.
  - Chọn Tông pha / Sát ảnh mẫu cho công thức khác nhau; lựa chọn được nhớ; không có lỗi trang.
