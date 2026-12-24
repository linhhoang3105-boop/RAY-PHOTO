# v233: phim mở đầu dùng hình hoạt hình của chủ app

**Vì sao đổi.** Phim mở đầu cũ có hai cô gái không rõ quyền dùng hình. App sắp lên cửa hàng, nên chủ app bảo thay bằng hình của mình, vẽ kiểu hoạt hình.

## Đã đổi
- `dist/assets/intro-portrait.mp4`, `intro-landscape.mp4`: phim 20 giây mới, ba cảnh như cũ (đổi màu tóc, màu phim, Photobooth).
- `dist/assets/intro-portrait.jpg`, `intro-landscape.jpg`: đúng khung đầu tiên của phim, nên lúc phim bắt đầu chạy không bị nhảy hình.
- Nét hơn: 768×1362 và 1366×768 (cũ 512×908 và 910×512), mỗi phim vẫn dưới 500 KB.
- Dòng nhỏ dưới phim: "Nhân vật hoạt hình minh họa", vì trong phim không còn ảnh chụp thật.

Mã chạy phim (`dist/intro.js`, `dist/intro.css`) không đổi.

## Hình trong phim từ đâu ra
- Nhân vật do mã tự vẽ, không dùng mô hình AI vẽ tranh nào, nên không vướng giấy phép.
- Bảy màu tóc ở cảnh 1 là màu minh họa do mã vẽ, không phải kết quả của công cụ Nhuộm tóc.
- Tám màu phim ở cảnh 2 là bản lưu thật của app trên hình hoạt hình: Trong veo, Điện ảnh rực, Lam trời, Đen trắng, Portra ấm, Pastel hồng, Fuji lục, Vàng hoài cổ. Đã lọc bớt hạt phim để nén gọn.
- Trang báo HELLO VIỆT NAM ở cảnh 3 là khung thật của Photobooth.
- Ảnh gốc của chủ app và số liệu đo từ ảnh đó **không** nằm trong kho mã.

## Còn lại
Hai tệp cũ ở gốc kho, `RAY-PHOTO-v48.html` và `ban-cu-index.html`, vẫn nhúng phim cũ. App không mở hai tệp này và gói cửa hàng không chứa chúng.
