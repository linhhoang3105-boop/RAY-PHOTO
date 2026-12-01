# RAY PHOTO tự cập nhật — v139

## Phản hồi

"Update lên GitHub, gửi link cho tôi, tự update." Trước đây, sau mỗi bản mới phải tải lại trang, hoặc đóng hẳn app ở Màn hình chính rồi mở lại.

## Nguyên nhân phải tải lại tay

- App trên Màn hình chính (nhất là iPhone) được giữ trong bộ nhớ. Mở lại chỉ là hiện lại trang cũ, không tải trang mới, nên vẫn chạy mã cũ.
- GitHub Pages cho trình duyệt giữ mỗi tệp 10 phút (bộ nhớ HTTP). Service worker cũ lấy tệp qua bộ nhớ này, nên tải lại ngay sau khi đẩy bản mới vẫn có thể nhận tệp cũ, hoặc lẫn tệp cũ và mới. Bản cài mới cũng có thể chép nhầm tệp cũ vào kho offline.

## Sửa

- **`sw.js`**:
  - Mọi tệp (lúc cài và lúc mở) đều hỏi lại máy chủ (`cache:'no-cache'`). Tệp không đổi chỉ nhận 304, không tải lại cả tệp; tệp đổi luôn là bản mới.
  - Trả lời phiên bản qua `postMessage` (`{type:'ray-version'}`).
  - Vẫn `skipWaiting` + `clients.claim`: bản mới nắm trang ngay sau khi cài xong.
- **`app-update.js`** (mới, nạp trước `studio.js`):
  - Kiểm tra bản mới mỗi lần app hiện lại từ nền (tối đa 1 lần/phút) và mỗi 30 phút.
  - Khi service worker mới nắm trang, hỏi phiên bản của nó. Khác `ray-build` của trang thì có bản mới.
  - **Ở Khám phá/Kho ảnh:** tự tải lại khi không mở hộp thoại, không đang chọn ảnh, app đang hiện và 4 giây không chạm.
  - **Đang chỉnh ảnh hoặc ở Photobooth:** không tự tải lại. Hiện thanh "Có bản mới. Ảnh đang chỉnh vẫn được giữ. · Cập nhật · ×".
    - Bấm **Cập nhật**: lưu nháp (`flushDraft`), tải lại, mở lại ảnh đang chỉnh với đủ các bước chỉnh, không cần bấm Khôi phục (`session.js`).
    - Bấm **×**: ẩn thanh để không che nút Lưu ảnh. Bản mới tự áp khi về Khám phá.
    - Đang xuất video thì chờ xuất xong.
  - Mỗi phiên bản chỉ tự tải lại một lần trong một phiên, nên không thể lặp tải lại.
- **`index.html`**: `<meta name="ray-build">`. Mục "Về RAY PHOTO" hiện phiên bản đang chạy, ví dụ "RAY PHOTO · v139 · 01/12/2026".
- Bản native (Capacitor) không dùng service worker, nên không đổi.

**Quy tắc phát hành:** đổi `CACHE` trong `dist/sw.js` và `ray-build` trong `dist/index.html` cùng lúc. `test/app-update.test.cjs` sẽ báo lỗi nếu hai giá trị lệch nhau.

## Kiểm chứng

- Chromium thật (Playwright) với máy chủ thử; đổi phiên bản trên máy chủ để giả lập vừa đẩy bản mới:
  - **Ở Khám phá, không chạm:** trang tự tải lại một lần, chạy bản mới. Mục "Về RAY PHOTO" đổi sang phiên bản mới.
  - **Đang chỉnh ảnh vách núi** (kéo Lấp lánh):
    - Thanh "Có bản mới" hiện. Sau 7 giây đứng yên vẫn không tự tải lại.
    - Bấm Cập nhật: tải lại, bản mới chạy, ảnh mở lại đúng trạng thái chỉnh. Không còn nút Khôi phục.
  - Không lỗi console.
- `test/app-update.test.cjs` (6 bài):
  - Phiên bản trang khớp tên cache; `app-update.js` nạp trước `studio.js`.
  - Service worker hỏi lại máy chủ cho mọi tệp và trả lời phiên bản.
  - Tự tải lại chỉ khi an toàn: không ngay sau khi chạm, không khi mở hộp thoại, khi app chạy nền hay khi đang chọn ảnh.
  - Đang chỉnh ảnh chỉ hiện thanh. Bấm Cập nhật thì lưu nháp rồi mở lại ảnh, chỉ một lần. "×" ẩn thanh, bản mới áp khi về Khám phá.
  - Không tải lại khi cùng phiên bản, khi service worker cũ không trả lời, hoặc khi đã tải lại cho phiên bản đó.
  - App hiện lại thì kiểm tra bản mới, tối đa 1 lần/phút.
- Chưa thử trên iPhone/Android thật.

## Lưu ý lần chuyển sang v139

- Máy đang chạy v138 chưa có phần tự cập nhật. Chỉ cần mở lại app như cũ một lần (tải lại trang, hoặc đóng hẳn app rồi mở) để nhận v139.
- Từ v139 trở đi app tự cập nhật.
