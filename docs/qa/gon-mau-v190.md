# v190 — Bản 25 màu: màu phim mới, Nhuộm tóc tách riêng, bỏ Chỉnh dáng

## Yêu cầu
"Bà nâng cấp màu phim trong bản 25 màu, đưa nhuộm tóc ra ngoài ko nằm trong make up nữa, phần make up giữ chi tiết
gương mặt, sắp xếp lại, bỏ hẳn phần chỉnh dáng (ra khỏi app, tạo modul riêng, để hoàn thiện sau; ko hoàn thiện bây giờ),
90 màu full giữ nguyên."

Mọi thay đổi chỉ có ở bản Gọn màu (`?bo-loc=gon`, `RAY_FILTER_SET = 'curated'`). Bản 90 màu (`/dist/`) giữ nguyên:
vẫn có Chỉnh dáng, Nhuộm tóc vẫn nằm trong Makeup, 90 màu không đổi con số nào.

## 1. Màu phim mới cho 25 màu (`dist/darkroom/preset-curated.js`)
- 23 màu có thêm một "cuộn phim" riêng. Thu Nhật và Nắng Phố giữ máy màu riêng của chúng.
- Cuộn phim dựng trong OKLab và chạy bằng bảng tra 3D của `RayFilmLooks`, lưu ở `P.rayMatch` / `P.rayMatchLook`
  (cùng dạng 105 số với công thức màu ảnh mẫu). Vì vậy lưu phiên, công thức, lớp, mã chia sẻ và thanh "Cường độ tổng"
  dùng được ngay, không thêm khoá mới.
- Mỗi cuộn phim gồm:
  - Đường tông: vùng sáng cuộn mềm (trắng không cháy bệt), vùng tối mở chi tiết như độ dung sai của phim
    (màu tương phản mạnh như GR, Ráng hạ, Flash trắng thì đen đặc hơn).
  - Độ rực giảm ở đen sâu và trắng sáng, giữ ở tông trung.
  - Sắc riêng theo dải màu, ví dụ:
    - Portra: lá ngả olive, trời lục lam.
    - Fuji lục: lá xanh ngọc.
    - Vàng hoài cổ: lá ngả vàng úa.
    - Hồng sen/hồng neon bớt chói ở mọi màu.
  - Ám màu vùng tối / vùng sáng (crossover), ví dụ:
    - Điện ảnh, HK: vùng tối xanh két, vùng sáng ấm.
    - Polaroid: vùng tối lục lam, vùng sáng vàng.
  - Giữ da:
    - Cổng màu theo dải hue (da ≈ 30–90°) để da chỉ nhận một phần ám màu.
    - Đo trên 3 tông da: hue lệch ≤ 8,4°, đa số dưới 6°.
  - Đen trắng / Sepia: sắc màu trước khi bỏ màu đóng vai kính lọc (trời tối hơn như kính lọc vàng, da sáng hơn).
- Thông số đọc được nằm trong `FILM`, dựng ra mảng số bằng `film()`. Mô tả mỗi màu có thêm "Màu phim: …".
- `preset-bases.mjs` và `presets-gon-mau.json` được dựng lại bằng `scripts/build-preset-bases.mjs`.
  `presets.json` (90 màu) không đổi.
- Hiệu năng: dựng một bảng tra ≈ 35 ms (Node). Bảng tra được nhớ đệm như Nắng Phố.

## 2. Nhuộm tóc thành tab riêng
- Thanh tab bản Gọn màu: Bộ lọc · AI Composer · Điều chỉnh · Nắng · Makeup · **Nhuộm tóc** · Thay nền · Xóa người · Ghép · Vẽ · Chữ.
- Tab Nhuộm tóc:
  - Mở thẳng các công cụ tóc (quét tóc, màu, nối tóc, phồng, xoăn/duỗi), không mở Makeup Lab.
  - Nút "Xóa nhuộm tóc" chỉ xóa các giá trị tóc.
- Trang chủ bản Gọn màu: thẻ "Nhuộm tóc" thay thẻ "Chỉnh dáng".
- Trong Makeup Lab (bản Gọn màu), không còn lối vào Nhuộm tóc.

## 3. Makeup chỉ giữ chi tiết gương mặt, sắp xếp lại
- Bảng Makeup có khối "Chi tiết gương mặt", mỗi ô mở thẳng đúng công cụ trong Makeup Lab:
  - Da · nền: Finish Skin, Kem nền, Che khuyết điểm, Kết cấu da.
  - Mắt · mày: Chân mày, Phấn mắt, Eyeliner, Mi mắt, Lens.
  - Má · môi: Má hồng, Tạo khối, Môi.
- Thanh đầu Makeup Lab: AI tự make · Các look · Chỉnh tay, rồi ngay sau là các nhóm mặt.

## 4. Bỏ Chỉnh dáng khỏi bản 25 màu, tách module riêng
- Bản Gọn màu không còn tab, thẻ trang chủ hay bảng Chỉnh dáng.
- `BODY.peek` luôn đúng ở bản Gọn màu, nên phiên hoặc công thức cũ có chỉnh dáng cũng không làm méo ảnh.
- `modules/chinh-dang/README.md` ghi:
  - các tệp của module,
  - ba cách bản Gọn màu tắt Chỉnh dáng,
  - các bước còn phải làm.
- **Chưa hoàn thiện, để làm sau.**

## Kiểm thử
- `test/gon-mau-phim.test.cjs` (mới) kiểm tra:
  - 23 cuộn phim hợp lệ và khác nhau; bản 90 màu không có cuộn phim nào.
  - Trang chủ và danh sách nền dùng đúng bản mới.
  - Trắng cuộn mềm, vùng tối không bị đè.
  - Hồng neon dịu hơn; da giữ hue và độ sáng.
  - Trình dựng ảnh thật sự áp cuộn phim, và thanh độ đậm làm nhạt dần.
- `test/gon-mau-cong-cu.test.cjs` (mới): tab, Makeup Lab, trang chủ, `BODY.peek`, module Chỉnh dáng.
- `test/preset-curated.test.cjs`: bộ dựng ảnh trong test nạp thêm `color-match-core.js`, nên phép đo "các màu khác nhau rõ"
  tính cả cuộn phim.
- Thử trên trình duyệt (iPhone 13, ảnh người dùng):
  - Chọn Portra / Fuji lục / Đen trắng: `rayMatch = 1`, cuộn phim 105 số.
  - Chọn Thu Nhật: `rayMatch = 0`.
  - 26 ảnh thu nhỏ, không lỗi.
