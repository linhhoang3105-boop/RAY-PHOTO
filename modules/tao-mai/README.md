# Tạo mái — module riêng (ngoài RAY)

Tạo mái (mái ngang, thưa, chéo, rèm) vẽ từ chính sợi tóc của người trong ảnh. Từ v187 module này được tách khỏi app RAY:
- trình sửa ảnh không tải, không lưu offline và không vẽ lại cho nó;
- toàn bộ lõi, phần gắn giao diện, kiểm thử và lịch sử giữ ở thư mục này.

## Tệp
- `hair-bangs-core.js` — lõi (UMD, `RayHairBangs = {apply, STYLES, _frame}`). Không phụ thuộc trình duyệt, chạy được trong Node.
  `apply(data, W, H, maps, people)` sửa trực tiếp mảng RGBA, trả `true` khi có vẽ.
  - `maps: {width, height, hair, hairOwners?}` — bản đồ tóc (0–255), tùy chọn chủ sở hữu theo từng người.
  - `people: [{face (478 điểm mặt, 0–1), owner, style 0–4 (0 không, 1 ngang, 2 thưa, 3 chéo, 4 rèm), length 0–1, side 0|1}]`.
- `hair-bangs.js` — phần gắn vào mục Makeup → Nhuộm tóc của RAY (5 nút kiểu, thanh Ngắn ⟷ Dài, Đổi bên). Không còn được nạp.
- `test/hair-bangs.test.cjs` — kiểm thử lõi và phần gắn: `node --test modules/tao-mai/test/hair-bangs.test.cjs`.
- `LICH-SU.md` — lịch sử thiết kế, lỗi và cách sửa từ v185 đến v186d.

## Gắn lại vào RAY (nếu cần)
1. Chép `hair-bangs-core.js` và `hair-bangs.js` vào `dist/darkroom/`.
2. Thêm hai thẻ `<script>` sau `hair-volume.js` trong `source/editor/index.template.html`, rồi chạy `npm run source:build`.
3. Thêm hai tệp vào danh sách `FILES` trong `dist/sw.js`, đổi tên `CACHE`, và khai báo trong `source/module-map.json` (mô-đun `hair`).
4. Trong `dist/darkroom/makeup-lab-editor.js`, thêm `||v.hairBang>.001` vào điều kiện vẽ lại tóc.
5. Bỏ `test/tao-mai-module.test.cjs` và đưa kiểm thử module về `test/`.
