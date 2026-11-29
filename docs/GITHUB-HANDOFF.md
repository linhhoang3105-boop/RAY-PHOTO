# RAY PHOTO trên GitHub

Repo đích: https://github.com/linhhoang3105-boop/RAY-PHOTO

**Bản hiện hành: v120.** Da, môi và má hồng dùng Makeup Lab V5.90 được tách thành module nguồn độc lập; giữ nguyên nhuộm tóc, mày và các chức năng khác của RAY. [Hướng dẫn sửa tiếp Makeup](MAKEUP-LAB-HANDOFF.md) · [Hướng dẫn sửa tiếp AI Composer](AI-COMPOSER-HANDOFF.md).

Lần nhập nguồn v115 ban đầu bổ sung dự án đầy đủ từ nguồn RAY v115 đã phát hành, gồm 598 file nguồn/tài nguyên: editor, các engine chức năng, backend, mô hình AI, font, kiểm thử, cấu hình build và wrapper Android/iOS. Nguồn được đối chiếu với ZIP đã kiểm chứng SHA-256 `a49f66acd5a105088be27fdd99c3acb1416d28b6f04495a471432b8100113a3b`; commit nguồn RAY là `9c186b9f9d93356b10fbf7f3e3ec48f633766fbe`.

## Bắt đầu

Dùng Node.js từ 22.13 trở lên. Clone repo hoặc tải **Code → Download ZIP**, giải nén rồi mở terminal trong thư mục có `package.json`:

```sh
npm ci
npm run dev:local
```

Mở `http://localhost:4173`. Hướng dẫn đầy đủ, yêu cầu chạy kiểm thử và cấu hình backend nằm trong [SOURCE-HANDOFF.md](SOURCE-HANDOFF.md).

## Chọn đúng nguồn để sửa

- Lõi editor: 29 phần JavaScript cùng HTML template/CSS trong `source/editor/`.
- Các engine đã độc lập: theo đường dẫn trong `source/module-map.json`, phần lớn ở `dist/darkroom/`.
- Trang chính/Photobooth và tài nguyên public: `dist/`.
- Backend chia sẻ công thức: `server/`, `api-server/`.
- Xuất frontend cho hosting khác: `npm run build:web`, lấy output trong `build/web/`.

Hai file `index.html` và `RAY-PHOTO-v48.html` từng được tải lên gốc repo vẫn được giữ nguyên để tham khảo. Chúng không phải entry point của quy trình phát triển v115. Server local phục vụ app hiện hành từ `dist/`; sửa lõi trong `source/editor/` rồi chạy `npm run source:build` và các kiểm thử phù hợp.

Repo GitHub không tự triển khai lên website RAY đang chạy. Các quy trình GitHub Pages hoặc hosting khác cần được cấu hình riêng. API chia sẻ cần database riêng; ảnh/nháp trên thiết bị và dữ liệu database của website hiện hành không nằm trong mã nguồn.

## Kiểm chứng bản hiện hành

Bản v120: **868 bài, 866 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Có kiểm tra pixel thật bằng toàn bộ module V5.90; da/môi/má độc lập, không lỗi lớp, giữ alpha, bản vá, cường độ 0%, lưu/mở và hình học. Build hosting/standalone/portable đã đối chiếu **208 tài nguyên public**, 90 script ngoài và các script Lab nhúng; 6 kiểm tra native chạy trên chính module giải mã từ HTML standalone đều đạt. **134 file** engine/preset được bảo vệ giữ nguyên, gồm tóc, mày, AI Composer, Body và Photobooth. [Báo cáo v120](qa/makeup-lab-v120.md). Commit nguồn Sites: `65bfc59f18c11724fc139942d023e530eef98f1e`. Tag nguồn riêng: `v120`.

Mở **Makeup → Da / Môi / Má hồng → Mở Makeup V5.90**. Các tab RAY giữ vị trí hiện tại; Lab dùng giao diện có sẵn trong tệp cung cấp. ✓ Xong giữ tài liệu chỉnh, không thay nguồn bằng PNG; mở lại để sửa/bỏ riêng. Mã mới ở `source/makeup-lab/` và adapter `dist/darkroom/makeup-lab-*.js`. Tóc vẫn nằm ở `hair-core.js`, `hair-editor.js`. Hai HTML cũ tại gốc repo được giữ nguyên.

## Kiểm chứng v119 trước đó

Bản v119: **839 bài, 837 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Kiểm tra trên ảnh núi và hoàng hôn bằng các engine RAY: da sáng riêng, áo đen giữ đậm, trời hoàng hôn gần nguyên; hạt và phần chi tiết yếu của ảnh gốc vẫn còn. Ảnh, landmark và mask không nằm trong repo. Build hosting/standalone/portable đã kiểm tra: 200 tài nguyên public, 87 script standalone và 40 nhóm module; 41 file engine/preset/editor được bảo vệ giữ nguyên. [Báo cáo v119](qa/ai-composer-regional-v119.md). Commit nguồn Sites: `38700d3e46307e76fbdd22fa91e9ab149ffcb1b2`. Tag nguồn riêng: `v119`.

Công thức cũ không tự đổi. Chọn **AI Composer → Cứu sáng & nét → Tự phối ảnh/Phối lại** để tạo công thức bằng điều phối v119. Từng vùng/bước vẫn chỉnh, tắt hoặc xóa được.

## Kiểm chứng v118 trước đó

Bản v118: **827 bài,825 đạt,0 lỗi,2 bỏ qua** (mô hình tùy chọn). Ba ảnh tham chiếu nhận diện/khoanh người tự động; ảnh và mask không nằm trong repo. Build hosting/standalone/portable đã kiểm tra:200 tài nguyên public và87 script standalone. [Báo cáo v118](qa/ai-composer-severe-v118.md). Commit nguồn Sites:`e3e4700a9d13ef38449602afb864c9ea3e4e6855`. Tag nguồn riêng:`v118`.

## Kiểm chứng v117 trước đó

Bản v117: `npm test` có **810 bài, 808 đạt, 0 lỗi, 2 bỏ qua** (mô hình tùy chọn). Build hosting, standalone và portable đã kiểm tra; 200 tài nguyên public khớp nguồn. Có kiểm tra qua engine thật trên ảnh bóng tay che mặt; ảnh/mask thử không đưa vào repo. [Báo cáo v117](qa/ai-composer-person-v117.md). Commit nguồn Sites: `d5113c75e56770e794f856b800f8cfeef6616a76`.

Các module AI nằm trong `dist/darkroom/ai-composer-*.js`; Claude có thể tiếp tục sửa trực tiếp cùng repo. Nguồn v117 được gắn tag riêng, không ghi đè gói ZIP cũ.

## Kiểm chứng bản nhập trước

Bản v116 đã qua 796 kiểm thử: 794 đạt, 0 lỗi, 2 kiểm thử mô hình tùy chọn bỏ qua. 29 phần JS lõi và native bridge giữ nguyên nội dung; các engine Nắng Phố/Khử mờ/Chi tiết ở file độc lập. Bảo vệ vùng sáng, lớp cũ và nháp cũ được hậu kiểm khi đưa lên Sites. Báo cáo v116: [film-clarity-v116.md](qa/film-clarity-v116.md). Commit nguồn Sites cùng phiên bản: `0366c30b9a5b07dd2ec30b0474bbe667c4551b38`.
