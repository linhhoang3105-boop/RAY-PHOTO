# v262 · Blur: viền trắng của ảnh scan nhận đúng, nền mờ đều tới sát viền

Người dùng: "chữa rung cũng đc :)) sửa blur đi" (tên nút "Chữa rung" giữ nguyên).

## Lỗi

Blur giữ nguyên viền giấy trắng quanh ảnh scan. Cách nhận viền cũ sai ở hai chỗ:

1. Nhà trắng, trời trắng chạm vào viền bị tính luôn là viền, nên còn nét nguyên từng mảng vuông vức giữa nền mờ.
2. Cạnh có trời trắng, có lỗ rách hoặc ám màu thì không được nhận là viền, nên giấy trắng nhòe thành quầng dày vào trong ảnh.

## Sửa (`lens-blur-core.js`)

- `strip()`: viền là một dải gần đều. Tìm đường thẳng mà phần lớn các hàng cùng chỉ tới (cho phép ảnh scan hơi lệch, góc bo tròn).
- `border()`: chỗ mảng trắng ăn sâu hơn dải đó thì chỉ giữ đúng bề dày của dải, phần còn lại là cảnh và được làm mờ.
- Cạnh khó đọc được nhận theo các cạnh còn lại; khi ba cạnh đã có viền thì cạnh thứ tư đọc cả giấy ám màu.
- Ảnh không có viền: như cũ, không có viền nào được nhận.

## Đã thử

- 19 ảnh thật của người dùng (không lưu trong kho mã): 10 ảnh có viền ra dải đều quanh cả bốn cạnh hoặc hai cạnh, 9 ảnh không viền vẫn không có viền.
- `test/blur-vien-v262.test.cjs`: nhà và trời trắng chạm viền, cạnh có trời trắng, giấy ám màu, scan lệch, góc bo, ảnh không viền.

## Giới hạn

- Vật sáng nằm ngay sát tóc (tay lái xe trong ảnh thử) có thể còn sót một mẩu nét. Đã thử ba cách lọc theo độ sáng: cách nào xóa được mẩu đó
  cũng cắt mất sợi tóc bay hoặc làm gắt mép tóc, nên không đưa vào.
- Blur cho video không tính viền giấy.
