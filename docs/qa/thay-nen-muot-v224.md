# v224 – Thay nền: kéo người, kéo phông không còn lag

Yêu cầu: "di chuyển ảnh khi tách nền ghép nền lag lắm".

## 1. Vì sao lag

Mỗi lần ngón tay nhích, RAY dựng lại cả ảnh: tách người theo mặt nạ, làm mép, đo sáng cảnh, vẽ bóng, ghép vào phông mới rồi chạy màu phim cho
toàn ảnh. Có AI cứu sáng thì mỗi lần nhích còn tính lại đèn từ đầu.

## 2. Cách làm mới

- Lúc tay kéo, cảnh đứng yên. Chỉ hình của người (hoặc của phông), đã lên đúng màu phim, đi theo tay. Cùng cách với Ghép người ở v217.
- Bóng đổ, vết tối dưới chân, vật che trước người, người ghép và chữ vẫn nằm đúng lớp lúc kéo.
- Tối góc và mảng sáng của phim đứng yên khi phông đi.
- Thả tay thì cả ảnh được dựng lại như trước. Ảnh lưu không đi qua đường này.
- Lúc rảnh, RAY dựng sẵn cảnh không có người, nên lần chạm đầu không phải chờ. Lưu nháp chờ thả tay.
- Áp dụng cho: kéo người, tay nắm đổi cỡ và xoay, hai ngón, điểm tựa chân, các thanh vị trí, ánh sáng và bóng, kéo và phóng phông.

Mã: `dist/darkroom/background-live.js` (phần kéo), `pose`/`shadowPose`/`parts` trong `background-core.js` (chỗ đặt), `live` trong `compose-editor.js`
(cảnh không có người), `background-editor.js` (nối vào tay kéo và thanh).

## 3. Đo

Trình duyệt giả lập iPhone 13 trên máy chủ, không phải iPhone thật. Ảnh người 1179 × 1769 đã tách bằng AI, phông là ảnh phong cảnh.
Số là thời gian giữa hai khung hình lúc đang thao tác; 17 ms là mức mượt nhất (60 hình/giây).

| Kéo người | v223 | v224 |
| --- | --- | --- |
| Màu phim thường | 50–67 ms | 17 ms |
| Bộ 25 màu | 150–200 ms | 17 ms |
| Có AI cứu sáng | khoảng 1900 ms | 17 ms |

Đổi cỡ, xoay, hai ngón, thanh cỡ, phóng phông và kéo phông ở v224 cũng 17 ms trong cả ba trường hợp.

### Thả ra rồi nắm lại chỉnh tiếp

Trước đây cứ nhấc tay là `preview-quality.js` cho dựng lại cả ảnh ngay, nên nắm lại liền thì vướng đúng lúc máy đang tính. Nay phần kéo tự lo việc
đó: chờ 0,24 giây, ảnh nặng thì chờ 0,9 giây. Trong lúc chờ mà nắm lại thì không dựng gì cả. Ghép người cũng được sửa theo.

Thử kéo, thả, nắm lại sau 0,45 giây, 5 lượt liền (lần khựng lâu nhất từ lượt thứ hai trở đi):

| | Trước khi sửa mục này | v224 |
| --- | --- | --- |
| Bộ 25 màu | 95–211 ms | 17 ms |
| Có AI cứu sáng | 944–1108 ms | 17 ms |

Khi buông hẳn, ảnh vẫn dựng lại một lần và máy khựng trong lúc đó: màu thường khoảng 0,2–0,3 giây, bộ 25 màu 0,1–0,4 giây.

## 4. AI cứu sáng tính nhanh gần 3 lần

Có AI cứu sáng thì lần dựng lại đó tốn 2,6–3,1 giây. Hơn nửa nằm ở một phép làm mờ bản đồ ánh sáng (`blurMap` trong `light-recovery-core.js`),
đi dọc từng cột và tính cả vùng không có người. Viết lại theo hàng và bỏ vùng trống, giữ đúng thứ tự cộng: ra đúng từng bit như cũ, nhanh hơn
4–9 lần. Một lần dựng lại nay còn 0,9–1,4 giây.

Mở hai ảnh thật với AI cứu sáng (Flash và Tự động): ảnh xem trước giống v223 từng điểm, tệp lưu giống từng byte.

## 5. Ảnh cuối có giống cũ không

Làm cùng một chuỗi thao tác trên v223 và v224 rồi so ảnh, trước khi sửa mục 6 và 7: giống từng điểm ảnh ở cả 14 ca (thường, sau vật, nghiêng,
chữ, khung, phông màu, trong suốt, có người ghép, kéo phông, có AI cứu sáng, bộ 25 màu, có Blur…).

Thao tác vội cũng được thử: kéo ba lần liền, đổi qua lại giữa kéo người và kéo phông, hoàn tác khi tay còn giữ, đổi phim, đổi thẻ, lưu, lật, ẩn,
tắt Thay nền ngay sau khi thả. Lần nào ảnh trên màn cũng khớp với bản dựng lại từ đầu và không để sót gì. Lưu ngay lúc vừa thả tay cho
đúng ảnh như lưu sau đó.

## 6. Sửa kèm: phông cũ hiện mờ trên nền mới

Mô hình tách người để lại độ phủ khoảng 7–8% trên toàn bộ phông cũ, nên cây cối của ảnh gốc hiện lờ mờ trên nền mới, thấy rõ nhất trên nền một màu.
Nay mức sàn đó được tìm và bỏ đi ngay khi tách. Từ mức thấy được trở lên (mép, tóc tơ) giữ nguyên từng điểm. Bài đã tách từ trước giữ
nguyên như cũ; bấm "✦ Xóa nền ảnh người" lại thì sạch.

## 7. Sửa kèm: Blur giữ nét sai chỗ khi người đã dời

Blur chỉ biết chỗ đứng của người trong ảnh gốc, nên dời người đi thì chỗ mới bị mờ còn chỗ cũ lại nét. Nay Blur lấy đúng hình người ở chỗ mới.
Bài cũ có cả Blur và người đã dời mở lại sẽ khác trước ở điểm này.

## 8. Còn lại

- Tô bút sửa mép, tô vật che và thanh "Khử viền nền cũ" vẫn dựng lại cả ảnh.
- Có AI cứu sáng thì thả tay vẫn khựng khoảng 1 giây trên máy chủ giả lập.
- Chưa thử trên iPhone thật.
