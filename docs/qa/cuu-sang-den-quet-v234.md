# v234 – Người đứng trong tối, đèn sân khấu quét qua vai: hết loang, còn nét mặt, da ra màu thật

Xuất phát từ ảnh chụp màn hình: một bạn nữ đứng trong khán phòng tối, sân khấu sáng sau lưng. "AI tự cứu sáng" ra mặt, vai,
tay loang cam và xám ("như bị bỏng"). v213 đã báo sửa lỗi này nhưng chỉ thử trên cảnh dựng lại, không trúng ảnh thật.

## Nguyên nhân

| Lỗi | Vì sao |
|---|---|
| Đèn cả người của v213 không bật | Phép thử "cả người có tối đều không" lấy chỗ da sáng nhất. Bàn tay và vai bị đèn quét sáng hơn mặt, nên cả ảnh quay về cách chiếu từng điểm ảnh, vốn loang ở vùng tối |
| Bật đèn v213 lên vẫn loang | Vai đã sáng bị nhân thêm gần 10 lần thành cam cháy; phần khuất bị chặn độ đậm màu nên ra xám |
| Màu phim cũng loang | Cứu sáng tự động của bộ 25 màu dùng chung đèn đó |

## Hai bản nháp bị loại

1. Cộng thêm ánh sáng gần bằng nhau ở mọi chỗ: hết loang nhưng mặt phẳng, mất mắt mũi môi, mép mặt cứng theo khuôn nhận diện.
2. Một đường cong sáng tối, giữ màu của ảnh: còn nét, nhưng da mang màu ghế đỏ và ánh đèn nên tím xỉn, đục.

## Cách sửa

- `RayPersonRescueCore.lighting` chia bốn trường hợp: tối đều, bị đèn quét một phần, chỉ quần áo sáng, chỉ mặt bị che.
  Đo trên ảnh thật: người tối đều có tay sáng bằng 0,7–1,0 lần chỗ sáng của mặt, người bị đèn quét 1,8–2,0 lần; mốc 1,5.
- Người bị đèn quét dùng đèn mới (khóa `even`, hàm `open`), chiếu cả mặt, cổ, vai, tay:
  - **Sáng tối** theo một đường cong trơn trên độ sáng của chính ảnh. Chỗ tối mở nhiều, chỗ sáng mở ít, thứ tự đậm nhạt giữ
    nguyên nên còn mắt, mày, mũi, môi; nét cỡ vừa trên da rõ thêm một chút (`CRISP`).
  - **Màu da** tách khỏi sáng tối: phần ánh sáng thêm vào ngả 72 % về màu da người (`LEAN`), chỗ khuất đậm màu hơn. Chỉ màu
    ngả theo, nên không thấy khuôn nhận diện.
  - Áo đen và chỗ ảnh đen đặc vẫn đen.
- Ba kiểu flash giảm phần đánh gắt còn 15 % ở cảnh này, vì mặt đã có sẵn nửa sáng nửa tối.
- Áp dụng cho mặt có mức tới 0,27 (v213 chỉ tới 0,17). Màu phim dùng cùng cách nhận ra và cùng đèn.

## v235 – Đèn chiếu người & mặt trong các kiểu màu

Thanh "Đèn chiếu người & mặt" (Độc bản AI, Tách chủ thể AI, Tự nhiên, Điện ảnh, Nắng ấm, Creative AI) còn dùng cách chiếu
từng điểm ảnh, nên trên ảnh khán phòng vẫn cháy trắng mặt và loang tay. Nay mặt chìm trong tối dùng cùng đèn cả người với
"AI tự cứu sáng": khóa `deep`, thêm `even` khi bị đèn quét; flash và tách nền giảm còn 45 % hoặc 15 %. Mặt đủ sáng giữ như cũ.

Đã thử dùng đèn mới cho cả người tối đều: tóc ám xanh, áo hiện mảng, nên loại ảnh đó giữ đèn v213.

## Giữ nguyên

- Người tối đều, người đủ sáng, người ngồi nắng che mặt: đúng từng điểm ảnh như v233.
- Công thức và lớp đã lưu không có khóa `even` ra đúng như trước. Bản nháp cũ mở lại vẫn hiện lớp cũ; bấm "AI tự cứu sáng"
  lần nữa thì lớp cũ được thay, không chồng thêm.

## Đã thử

- Cảnh khán phòng (cắt từ ảnh chụp màn hình, không có ảnh gốc) ở ba mức sáng, bốn kiểu AI, hai màu phim.
- Mười ảnh thật khác, sáu ảnh trong đó làm tối đi: AI tự cứu sáng giống v233 từng điểm ảnh.

## Giới hạn

- Ảnh thử là bản cắt từ ảnh chụp màn hình, mặt chỉ rộng khoảng 110 điểm ảnh nên mềm; ảnh gốc từ máy sẽ nét hơn.
- Vùng quá tối chỉ còn vài mức xám trong tệp ảnh. Đèn không dựng lại chi tiết đã mất; muốn rõ mắt môi thì bấm
  "Tái tạo nét mặt".
- Ảnh gần như đen, nhận diện có thể coi một phần tay áo là da; phần đó sáng lên thành mảng mờ (có từ v213, chưa sửa).
