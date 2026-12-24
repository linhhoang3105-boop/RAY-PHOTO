# v231: lưu ảnh nhanh hơn, và bản app cho cửa hàng

## Lưu ảnh

Chỗ chậm khi lưu ảnh lớn là các vòng tính từng điểm ảnh của đèn cứu sáng: lọc biên, chia lớp sáng, trộn đèn. Các vòng này chuyển sang WebAssembly (`source/pixel-kernels/ray-pixels.c`), bản JavaScript vẫn còn cho máy không chạy được. Ảnh lưu ra **giống hệt từng điểm ảnh** bản v230: `test/save-exact-v231.test.cjs` so với bản v230 giữ nguyên trong `test/fixtures/legacy/`.

Đo trên máy thử (trình duyệt không có GPU), ảnh 12 MP, mili giây, bản cũ → bản mới, mã băm ảnh trùng nhau ở cả 13 lượt:

| Việc | Ảnh người | Ảnh tóc |
|---|---|---|
| Màu phim có cứu sáng | 20040 → 11311 | 12495 → 7523 |
| AI cứu sáng | 9576 → 8396 | 14812 → 6648 |
| Mọi thứ cùng lúc | 18070 → 15109 | 19131 → 11036 |
| Màu thường | 4923 → 3586 | |
| Blur | | 4535 → 3039 |
| Nắng | 5558 → 5158 | |
| Cứu cháy | 1254 → 1164 | |
| Trong vùng | 2985 → 2953 | |
| Tóc | | 2045 → 2063 |
| Không chỉnh gì | 619 → 423 | |

Từ lúc bấm Lưu ảnh tới lúc hiện ảnh: màu phim 18,0 → 12,3 giây; AI cứu sáng 24,7 → 16,5 giây. Điện thoại thật cho số khác; tỉ lệ nhanh hơn là điều đo được ở đây.

## Đông người dùng cùng lúc

- Trang web nằm trên GitHub Pages, chỉ phát tệp tĩnh; ảnh xử lý trên máy từng người. Thử 1, 10 rồi 25 lượt mở cùng lúc: 0 lỗi, thời gian mỗi tệp không tăng.
- Giới hạn thật là lưu lượng: người mới tải khoảng 13 MB, GitHub Pages khuyên không quá 100 GB mỗi tháng, tức khoảng 7.500 người mới một tháng, ít hơn nếu nhiều người dùng AI nặng. GitHub cũng không nhận Pages làm chỗ chạy dịch vụ thương mại.
- App cửa hàng mang sẵn mọi tệp nên không dùng tới trang này. Chạy bản app trên trình duyệt giả lập điện thoại Android: không có yêu cầu nào ra ngoài.

## Bản app cửa hàng

Xem `STORE-RELEASE.md`. Đã thử `build/store` trong Chromium giả lập Pixel 7 với cầu nối Capacitor thật và phần máy giả: mở ảnh, 25 màu, AI cứu sáng, tóc, makeup, blur, photobooth, tiếng Anh; lưu một ảnh 3024×4032 vào thư viện theo 5 phần; nút quay lại đóng bảng trên cùng, về trang chính, rồi thu nhỏ app.

Khi điện thoại hết bộ nhớ, Android tắt tiến trình của trang web; mặc định cả app đóng theo. Nay `MainActivity` tự mở lại app một lần và báo một câu; mất lần nữa trong vòng một phút thì để Android ghi nhận lỗi. Đã thử trên máy Android 14 ảo bằng một trang nhỏ: mất lần một, app mở lại; mất lần hai, app đóng.

Máy ảo cũng cho thấy: đổi chủ đề hay hình nền (`CONFIG_ASSETS_PATHS`) làm Android dựng lại màn hình app, trang web tải lại từ đầu. `configChanges` nay kê đủ các thay đổi mà app tự chịu được (chủ đề, SIM, cỡ chữ, ngôn ngữ, xoay). Thử lại trên máy ảo: đổi cỡ chữ, chế độ tối và chủ đề khi app đang mở, không lần nào dựng lại.

Máy ảo ở đây chạy CPU bằng phần mềm; WebView 113 của nó tự dừng khoảng nửa phút sau khi mở, với cả một trang trống có vài dòng mã. Vì vậy chưa xem được giao diện app trong máy ảo.

**Chưa thử trên điện thoại thật.** Dự án iOS mới sửa cấu hình, chưa dựng được vì cần máy Mac.
