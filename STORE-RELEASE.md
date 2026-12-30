# Đưa RAY PHOTO lên Google Play và App Store

App cửa hàng là **bản 25 màu**, chạy trọn trên máy người dùng: màu, AI, phông, khung Photobooth đều nằm trong app. App không gọi máy chủ nào, nên đông người dùng cũng không có máy chủ để sập.

Từ v254 bản web có 27 màu (thêm Quán vườn, Bên cửa sổ), từ v257 có 28 màu (thêm Tráng lab). Gói 247 đang nộp có 25 màu nên phần mô tả bên dưới vẫn ghi 25. Khi dựng gói mới từ v257 trở đi, đổi số 25 trong phần mô tả thành 28.

## Bản app khác bản web ở đâu

`npm run build:store` (`scripts/build-store-web.mjs`) dựng `build/store` từ `dist`:

| Phần | Web 25 màu | App cửa hàng |
|---|---|---|
| Làm nét mặt AI (GFPGAN) | có | không kèm. Giấy phép có phần của NVIDIA StyleGAN2 và DFDNet chỉ cho dùng phi thương mại |
| Cứu nét cả ảnh, xóa người, nhận diện mặt, tóc, người | có | có (Apache 2.0, BSD-3, MIT) |
| Tên màu | Từ v253: Tan Học, Phố lên đèn, Lá non, Phố lặng (tên cũ Portra ấm, Cinestill lạnh, Fuji lục, Tương phản GR) | Giống bản web. Gói 247 đã dựng còn tên Da ấm, Đêm lam, Xanh lục, Tương phản phố. Id và công thức màu giữ nguyên |
| Mã chia sẻ màu | có khi máy chủ có `/api/ray` | không có |
| Chỉnh dáng, tạo mái | không | không |

`RAY_STORE_APP=true` (`darkroom/filter-set.js` trong `build/store`) là chỗ duy nhất phân biệt lúc chạy.

## Dựng tệp nộp Google Play (AAB)

Cần Node 22, JDK 21, Android SDK 36.

```sh
npm ci
npm run native:sync        # dựng build/store rồi chép vào android/ và ios/
npm run android:bundle     # android/app/build/outputs/bundle/release/app-release.aab
```

Khóa ký (upload key) đọc từ `android/keystore.properties` (đã nằm trong `.gitignore`) hoặc biến môi trường `RAY_KEYSTORE_FILE`, `RAY_KEYSTORE_PASSWORD`, `RAY_KEY_ALIAS`, `RAY_KEY_PASSWORD`. Không đưa khóa hay mật khẩu vào kho mã, vào chat hay vào gói nguồn.

Mỗi lần nộp bản mới: tăng `versionCode` trong `android/app/build.gradle` (số nguyên, phải lớn hơn bản trước), đổi `versionName` nếu muốn người dùng thấy số mới.

- Mã gói: `com.linhlinh.rayphoto`. Sau lần tải lên Play đầu tiên thì **không đổi được nữa**.
- Android 10 trở lên (API 29), nhắm API 36. Android System WebView 108 trở lên; máy có bản cũ hơn thấy trang nhắc cập nhật.
- Quyền: Internet (Capacitor cần để mở trang nằm trong app) và Camera (Photobooth, chỉ hỏi khi bấm chụp). Lưu ảnh qua MediaStore, không xin quyền đọc kho ảnh.

## Khai trong Play Console

| Mục | Trả lời |
|---|---|
| Tên app | RAY PHOTO: Ảnh phim, Makeup |
| Loại, danh mục | Ứng dụng · Nhiếp ảnh |
| Miễn phí hay trả phí | Miễn phí. Đã để miễn phí thì sau này không đổi sang trả phí được; vẫn thêm mua trong app được |
| Quyền truy cập ứng dụng | Dùng được toàn bộ, không cần đăng nhập |
| Quảng cáo | Không có |
| An toàn dữ liệu | Không thu thập, không chia sẻ dữ liệu nào. Ảnh, điểm mốc khuôn mặt, nháp chỉ ở trên máy |
| Đối tượng | 13 tuổi trở lên |
| Chính sách riêng tư | https://linhhoang3105-boop.github.io/RAY-PHOTO/dist/privacy.html |
| Trang hỗ trợ | https://linhhoang3105-boop.github.io/RAY-PHOTO/dist/support.html |
| Email hỗ trợ | Chủ app điền trong Play Console; email này hiện công khai trên cửa hàng |

Khai lại các mục này nếu app thêm quảng cáo, thống kê, đăng nhập hay máy chủ.

### Chữ tiếng Việt

**Mô tả ngắn:** Màu phim, cứu sáng, trang điểm, đổi kiểu tóc và Photobooth ngay trên máy.

**Mô tả đầy đủ:**

RAY PHOTO là xưởng ảnh phim nằm trong điện thoại. Mở ảnh, chọn màu, lưu lại. Mọi thứ chạy ngay trên máy của bạn: không tài khoản, không quảng cáo, ảnh không gửi đi đâu.

MÀU PHIM
• 25 màu phim, từ trong trẻo tới cổ điển, đen trắng và đêm có đèn flash
• Phủ cả ảnh, trong vùng hoặc ngoài vùng bạn chọn
• Bút ánh sáng, sáng tối theo vùng, nắng và tia nắng dời được bằng tay
• Lưu công thức màu của riêng bạn để dùng lại

CỨU ẢNH
• Cứu sáng ảnh ngược nắng, ảnh thiếu sáng
• Cứu vùng cháy trắng, có nhắc khi chỉnh quá sáng
• Chữa rung, cứu nét cả ảnh bị mờ; người nhòe thì chỉ làm nét người, nền giữ nguyên

TRANG ĐIỂM VÀ TÓC
• Trang điểm một chạm theo gương mặt, hoặc tự phối nền, má, mày, mắt, lens, son
• Bóng loáng cho gương mặt, hoặc cho cả ảnh: tóc, vải, lá, mặt nước cùng bắt sáng
• Nhuộm màu, uốn sóng, xoăn, duỗi, nối dài, làm phồng tóc

THÊM NỮA
• Blur: xóa phông, vòng tròn, dải ngang, chuyển động, mờ ảo
• Xóa người phía sau: chạm là mất, app vẽ lại nền
• Thay nền, ghép người
• Photobooth từ ảnh hoặc video, khung giấy sửa được chữ
• Giao diện tiếng Việt và tiếng Anh

AI nhận diện chạy trên máy nên lần đầu có thể mất vài giây. Ảnh rõ mặt, đủ sáng cho kết quả tốt nhất.

### Chữ tiếng Anh

**Title:** RAY PHOTO: Film & Makeup

**Short description:** Film colors, relight, makeup, new hair and a photobooth, all on your device.

**Full description:**

RAY PHOTO is a film photo studio in your phone. Open a photo, pick a color, save it. Everything runs on your device: no account, no ads, and your photos are not sent anywhere.

FILM COLORS
• 25 film looks, from clear and soft to vintage, black and white and night flash
• Over the whole photo, inside or outside the area you pick
• Light brush, local light and shade, sunlight and sunbeams you can move by hand
• Save your own recipes and use them again

RESCUE A PHOTO
• Relight backlit and dark photos
• Recover blown-out highlights, with a warning when edits get too bright
• Sharpen a photo that came out soft

MAKEUP AND HAIR
• One-tap makeup fitted to the face, or mix base, blush, brows, eyes, lenses and lipstick yourself
• Gloss for the face, or for the whole photo: hair, fabric, leaves and water catch the light
• Dye, wave, curl, straighten, lengthen or add volume to hair

AND MORE
• Blur: portrait, circle, band, motion and dreamy
• Change the background, remove people, add people
• Photobooth from photos or videos, on paper frames with text you can edit
• Vietnamese and English

The AI runs on your device, so the first use can take a few seconds. Clear, well-lit faces give the best results.

## Các bước nộp Google Play

1. Mở tài khoản nhà phát triển ở https://play.google.com/console (25 USD, trả một lần) và xác minh danh tính.
2. Tạo app, điền các mục ở bảng trên, tải biểu tượng 512, ảnh bìa 1024×500 và ảnh chụp màn hình.
3. **Kiểm thử nội bộ** (Internal testing): tải AAB lên, thêm email của mình, cài trên điện thoại Android thật và thử theo danh sách bên dưới.
4. Tài khoản cá nhân mở sau 13/11/2023 phải chạy **Kiểm thử kín** (Closed testing) với ít nhất 12 người tham gia liên tục 14 ngày, rồi mới xin được quyền phát hành.
5. Xin quyền phát hành, tạo bản Production, gửi duyệt.

## App Store (làm sau)

Dự án ở `ios/` đã đổi sang bản 25 màu, cùng mã `com.linhlinh.rayphoto`. Cần máy Mac có Xcode 26 và tài khoản Apple Developer (99 USD một năm). Sau `npm ci` và `npm run native:sync`: `npx cap open ios`, chọn Team, chạy trên iPhone thật, Product → Archive → Distribute App. App Privacy khai *Data Not Collected*.

## Thử trên máy thật trước khi phát hành

- Mở ảnh từ thư viện, đổi màu, lưu; ảnh nằm trong album RAY PHOTO.
- Nút quay lại của Android: đóng bảng đang mở, về trang chính, rồi mới thoát ra màn hình máy.
- Trang điểm, nhuộm tóc, AI cứu sáng, xóa người với ảnh 12 MP.
- Photobooth: chụp bằng camera, cho phép rồi từ chối quyền; ảnh, video, xuất PNG và video.
- Bật chế độ máy bay rồi làm lại: mọi thứ vẫn phải chạy.
- Đóng hẳn app rồi mở lại: nháp và công thức còn nguyên.
