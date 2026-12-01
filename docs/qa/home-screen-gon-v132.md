# Thêm bản Gọn màu vào Màn hình chính — v132

## Câu hỏi

"Sao trên Safari thì ổn, mà để ra màn hình chính, phần màu chưa phải bản 25 màu?" Ảnh chụp: app trên màn hình chính hiện Bộ lọc 90 màu (Nhật Bản, Châu Âu, Sương lạnh…).

## Nguyên nhân

- Bản Gọn màu được chọn bằng `?bo-loc=gon` trong địa chỉ (link `/gon-mau/` chuyển tới `../dist/?bo-loc=gon#home`). Lựa chọn được giữ trong `sessionStorage` của tab.
- "Thêm vào Màn hình chính" tạo app khởi động theo manifest của trang. `dist/manifest.webmanifest` có `start_url: "./#home"`, không có `?bo-loc=gon`.
- App trên màn hình chính có bộ nhớ riêng, không mang theo lựa chọn từ Safari.

Vì vậy app luôn mở bản 90 màu.

## Sửa

- **`dist/manifest-gon-mau.webmanifest`:** `start_url: "./?bo-loc=gon#home"`, `id` riêng, tên ngắn **RAY Gọn màu**. Lối tắt Buồng ảnh và Photobooth cũng mang `?bo-loc=gon`. Biểu tượng và phạm vi giống app gốc.
- **`dist/darkroom/filter-set.js`**, khi đang ở bản Gọn màu (từ `?bo-loc=gon` hoặc lựa chọn trong phiên):
  - Đổi `<link rel="manifest">` sang manifest Gọn màu và `apple-mobile-web-app-title` thành "RAY Gọn màu".
  - Thêm `?bo-loc=gon` vào địa chỉ trang nếu thiếu (`history.replaceState`), để đánh dấu, chia sẻ hay thêm vào màn hình chính từ trang chủ hoặc trang chỉnh ảnh đều mở đúng bản.
  - Bản build tĩnh Gọn màu (đã có manifest riêng) không đổi.
- **`gon-mau/index.html`:** khai báo manifest Gọn màu, tiêu đề và biểu tượng app.
- **Service worker:** lưu manifest mới để mở được khi ngoại tuyến; cache `ray-photo-20261201-home-screen-gon-v132`.
- Link gốc, `/dist/` và app 90 màu không đổi.

## Cách dùng lại trên iPhone

1. Xóa biểu tượng RAY cũ đã thêm từ bản Gọn màu, vì nó vẫn trỏ địa chỉ cũ.
2. Mở https://linhhoang3105-boop.github.io/RAY-PHOTO/gon-mau/ trên Safari, chờ trang tải xong (tải lại 1–2 lần để lấy bản mới).
3. Bấm Chia sẻ → Thêm vào Màn hình chính. Tên gợi ý là "RAY Gọn màu".

## Kiểm chứng

- `test/home-screen-gon.test.cjs` (2 bài):
  - Manifest Gọn màu: khởi động ở `bo-loc=gon`, `id` riêng, cùng biểu tượng/phạm vi; manifest gốc vẫn `./#home`; service worker lưu tệp; trang `/gon-mau/` khai báo manifest.
  - `filter-set.js`: trỏ manifest và tên app đúng theo bản; thêm dấu `bo-loc=gon` vào địa chỉ trang chỉnh ảnh; bản đầy đủ và bản build tĩnh không đổi.
- Chromium (đọc manifest như khi cài app):
  - Link gốc → `./#home`, "RAY PHOTO".
  - Link Gọn màu → `./?bo-loc=gon#home`, "RAY Gọn màu".
  - Mô phỏng app mở từ đường dẫn khởi động với bộ nhớ trống: Buồng ảnh có 26 mục (25 màu + Gốc).
- Hồi quy toàn bộ `npm test`: **944 bài, 942 đạt, 0 lỗi, 2 bỏ qua** (suy luận LaMa tùy chọn).
- Chưa thử "Thêm vào Màn hình chính" trên iPhone thật.
