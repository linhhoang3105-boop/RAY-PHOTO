# v256 · Dùng AI xong lưu ảnh nhẹ hơn

Người dùng báo trên iPhone: "app cứ đụng đến AI là lưu không nổi". Safari đóng trang quá bộ nhớ mà không báo lỗi, nên không có
dòng chữ nào để dò. Đo từng khâu AI bằng WebKitGTK (cùng nhân với Safari) và bằng JavaScriptCore, trên ảnh 12 MP và 24 MP.

## Bốn nguyên nhân

1. **Cảnh báo cháy sáng chép cả lớp makeup ra chữ.** `keyNow()` so ảnh bằng cách viết toàn bộ tài liệu makeup thành chữ, gồm bảy
   mặt nạ: 64 MB mỗi lần vẽ lại, giữ tới 24 bản. Giờ dùng chữ ký ngắn có sẵn (`RayMakeupLab.signature`…).
2. **Makeup giữ ảnh nháp của mọi lớp tới lớp cuối.** Giờ lớp nào vẽ xong thì trả ngay; các phép làm mờ dùng chung mặt phẳng nháp.
3. **Mỗi điểm ảnh tạo mảng mới** (cứu sáng, tóc, da hồng, makeup, thêm người): hàng trăm MB rác chờ dọn. Giờ dùng lại mảng cũ.
4. **Tệp ảnh có dấu AI ghép từ 5 mẩu,** hai mẩu trỏ vào tệp cũ. Giờ là một tệp liền, nội dung không đổi.

## Số đo

| | v255 | v256 |
| --- | --- | --- |
| Cứu sáng, lưu ảnh 12 MP: RAM đỉnh cả trang | 1301–1391 MB | 977 MB |
| Cứu sáng, lưu ảnh 24 MP: RAM đỉnh cả trang | 1839–1958 MB | 1450 MB |
| Chỉ chỉnh màu, lưu ảnh 12 MP (để so) | 1007–1052 MB | 953 MB |
| Makeup 12 MP: RAM thêm khi dựng | 1476 MB | 479 MB |
| Makeup 12 MP: canvas nháp nhiều nhất cùng lúc | 583 MB | 288 MB |
| Uốn tóc 12 MP: RAM đỉnh của khâu tóc | 837–844 MB | 315–336 MB |
| Uốn tóc 12 MP: thời gian (jsc) | 53–60 giây | 5–6 giây |

## Ảnh không đổi

So từng điểm ảnh giữa v255 và v256: khoảng 40 kiểu makeup (cả đường làm mờ riêng của Safari, cả ảnh hai người), tóc sóng, tóc
lọn, hippy, duỗi, phồng, da hồng, cứu sáng, thêm người, tệp lưu ra. Tất cả giống hệt. Bản cũ của năm lõi nằm trong
`test/fixtures/legacy/*-v255.js` để so lại về sau.

Chưa thử trên iPhone thật. Phần tìm mặt và tóc bằng AI không chạy được trong WebKitGTK (thiếu WebGL2), nên bước đó mới đo trong
Chromium. Phép thử: `test/ai-luu-nhe-v256.test.cjs`.
