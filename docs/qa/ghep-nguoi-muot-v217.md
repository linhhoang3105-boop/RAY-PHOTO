# v217–v218 – Ghép người: kéo, đổi cỡ, chỉnh thanh và tô bút không còn lag

Yêu cầu: "ghép người lag lắm".

## 1. Vì sao lag

Mỗi lần ngón tay nhích, RAY dựng lại cả ảnh: vẽ cảnh, đo màu cảnh, hòa màu người, chạy màu phim cho toàn ảnh, rồi lưu nháp.
Điện thoại phải làm việc đó mấy chục lần cho một cú kéo.

## 2. Cách làm mới

- Lúc tay chạm và kéo, ảnh nền đứng yên (đã lên màu, đã bỏ lớp đang chỉnh). Chỉ hình của lớp đó, đã lên đúng màu phim, đi theo tay.
- Màu của hình được học từ chính những điểm đang thấy trên ảnh. Phần hạt, quầng và tối góc giữ như lúc vừa chạm.
- Tay dừng khoảng 0,2 giây thì lớp hòa lại màu theo chỗ mới, nên lúc thả tay màu không nhảy.
- Thả tay thì cả ảnh được dựng lại như trước. Ảnh lưu không đi qua đường này.
- Những thứ che lên lớp (người gốc khi ghép phía sau, lớp ghép phía trước, chữ) vẫn che đúng lúc kéo.
- Bút xóa/khôi phục chỉ tính khúc vừa kéo.
- Lúc rảnh, RAY dựng sẵn ảnh không có lớp đang chọn, nên lần chạm đầu không phải chờ. Lưu nháp chờ thả tay.
- Bước đo màu và làm mép người viết lại cho nhanh, ra đúng từng bit như bản cũ.

Mã: `dist/darkroom/people-live.js` (phần kéo), `live` trong `compose-editor.js` (ảnh không có lớp đang kéo), `people-editor.js` (nối vào
tay kéo, thanh, bút).

## 3. Đo

Trình duyệt giả lập iPhone 13 trên máy chủ, không phải iPhone thật. Ảnh nền 2309 × 1732, người ghép 827 × 1139 đã tách bằng AI.
Số là thời gian giữa hai khung hình lúc đang thao tác; 17 ms là mức mượt nhất (60 hình/giây).

| Thao tác | v216 | v217 |
| --- | --- | --- |
| Kéo, đổi cỡ (màu phim thường) | 107–114 ms (khoảng 9 hình/giây) | 17 ms |
| Kéo, đổi cỡ, các thanh (có AI Composer) | 233–283 ms (khoảng 4 hình/giây) | 17 ms |
| Các thanh (màu phim thường) | 81–118 ms | 17 ms |
| Khựng khi vừa thả bút lần đầu | 780–844 ms | 133 ms |
| Khựng khi AI vừa tách xong người (ảnh 12 MP) | 930 ms | 580 ms |

Khi thả tay, ảnh vẫn dựng lại một lần: khoảng 60 ms, có AI Composer thì khoảng 215 ms.

## 4. Ảnh cuối có giống cũ không

Làm cùng một chuỗi thao tác trên v216 và v217 rồi so ảnh: giống từng điểm ảnh ở 5 ca (thường; khung và chữ; ghép sau người gốc;
kéo ra mép; có AI Composer).

Thao tác vội cũng được thử: kéo người này rồi kéo ngay người kia, hoàn tác khi tay còn giữ, đổi thẻ, lưu ảnh, lật, xóa ngay sau khi thả.
Lần nào ảnh trên màn cũng khớp với bản dựng lại từ đầu và không để sót gì.

## 5. Sửa kèm: Blur làm mờ luôn người ghép

Blur chỉ biết người có sẵn trong ảnh gốc, nên người ghép bị mờ theo nền. Nay người ghép được giữ nét, cả lúc kéo và trong ảnh lưu. Ảnh phong
cảnh không có ai, ghép người vào thì Xóa phông cũng chạy được. Ảnh cũ có cả Blur và người ghép mở lại sẽ khác trước ở điểm này.

## 6. v218: màu phim của bộ 25 màu vẽ nhanh hơn 2 lần

Thử v217 trên link thật thì bộ 25 màu vẫn có thể khựng 0,7–1,3 giây ở lần chạm đầu. Ở bộ này một lần vẽ tốn 0,35–0,5 giây khi máy rảnh, gần 1 giây khi
máy bận, nên ở v216 kéo người ghép chỉ được khoảng 1 hình/giây.

Hơn nửa thời gian nằm ở Chất phim (`film-texture.js`): hạt phim của cùng một cỡ ảnh lần nào cũng như nhau nhưng được tính lại từ đầu mỗi lần vẽ.
Nay hạt của hai cỡ ảnh xem trước gần nhất được giữ lại (bỏ sau 60 giây không dùng); ảnh lớn lúc lưu vẫn tính thẳng để không tốn bộ nhớ.

| Bộ 25 màu, máy chủ giả lập | v216 | v218 |
| --- | --- | --- |
| Một lần vẽ | 340–550 ms | 145–250 ms |
| Kéo người ghép (màu Lam trời), giữa hai khung hình | 1083 ms | 17 ms |

Mọi thanh khác trong bộ 25 màu cũng nhanh theo. Đợi vẽ xong rồi so: cả 25 màu và ảnh Gốc giống v216 từng điểm ảnh, có và không có người ghép.
Khi so phải đợi vẽ xong, vì khung nháp chưa có bước Cứu nét tự động nên v216 cũng khác chính nó.

## 7. Chưa thử

- iPhone thật.
