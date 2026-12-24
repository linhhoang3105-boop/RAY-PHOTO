# Dựng RAY PHOTO cho Android trên máy Windows

Bản app là bản **25 màu**, mã gói `com.linhlinh.rayphoto`. Nội dung nộp cửa hàng nằm ở `STORE-RELEASE.md`.

1. Giải nén mã nguồn vào thư mục không dấu, ví dụ `D:\RayPhoto`.
2. Cài Node.js 22 và Android Studio. Trong SDK Manager cài Android SDK Platform 36; trong Settings → Build Tools → Gradle chọn JDK 21.
3. Mở cửa sổ lệnh trong thư mục đó, chạy `npm ci` rồi `npm run native:sync`. Lần đầu cần mạng để tải thư viện.
4. Chạy `npx cap open android`, đợi Gradle đồng bộ, cắm điện thoại Android 10 trở lên rồi bấm Run.
5. Tệp nộp Google Play: Build → Generate Signed Bundle / APK → Android App Bundle, dùng khóa ký của chính mình. Cất khóa và mật khẩu ở nơi an toàn, không gửi trong chat.

Sửa mã web trong `dist` hay `source` xong thì chạy lại `npm run native:sync` trước khi dựng.
