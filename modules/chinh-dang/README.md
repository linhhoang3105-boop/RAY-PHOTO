# Chỉnh dáng: module riêng, chưa hoàn thiện

Từ v190, **bản Gọn màu (25 màu)** không còn Chỉnh dáng:
- không có tab Chỉnh dáng;
- không có thẻ Chỉnh dáng ở trang chủ;
- mọi lượt biến dạng dáng đều tắt. Phiên hoặc công thức cũ có chỉnh dáng cũng không làm méo ảnh.

Chỉnh dáng sẽ được làm tiếp ở thư mục này như một module riêng. Bây giờ chưa làm.

**Bản đầy đủ 90 màu giữ nguyên Chỉnh dáng như cũ**, nên mã đang chạy vẫn nằm ở chỗ cũ (xem bên dưới). Thư mục này hiện chỉ ghi lại:
- Chỉnh dáng gồm những gì;
- cách bản Gọn màu tắt nó;
- việc cần làm để tách hẳn.

Đánh giá bản hiện có trên ảnh thật và hướng làm lại: `docs/qa/danh-gia-chinh-dang.md`.

## Chỉnh dáng hiện gồm
Danh sách đầy đủ và thứ tự nạp nằm ở `source/module-map.json`, mô-đun `body`.

**Lõi biến dạng và giao diện vòng/thanh (bản v48)**
- Phần ghép vào khung chỉnh ảnh:
  - `source/editor/body/10-warp.js`
  - `source/editor/body/15-body-controls.js`
  - `source/editor/body/16-recognition.js`
- Khối HTML `#grpBody` trong `source/editor/index.template.html`.

**Body AI**
- Tệp trong `dist/darkroom/body-ai/`:
  - nhận diện dáng: `pose-core`, `pose-adapter`, `recognition-core`, `people`;
  - vùng: `region-core`, `region-editor`;
  - đường viền: `contour-core`, `contour-editor`;
  - nét: `line-core`, `line-editor`;
  - khác: `geometry`, `face`, `overall`, `one-tap`, `workspace`, `compat`, `body-ai.css`.
- `body-ai/people.js` cũng được dùng chung (chia mặt nạ người theo từng người) cho Makeup, Nhuộm tóc và AI Composer. Không gỡ tệp này khi tách module.

**Chỗ khác đang đọc trạng thái dáng (`BODY`, `bodyWarp`, `bodyActive`)**
- `compose-editor.js`: mặt nạ người đi theo dáng.
- `ai-composer-ui.js`: biết ảnh đã chỉnh dáng.
- `face-ai.js`: làm nét mặt sau biến dạng.
- `effect-layers.js` và `makeup-lab-editor.js`: dựng ảnh không có dáng.
- `region-shape-ui.js`: lấy nét chỉnh dáng làm vùng.
- `session.js`: lưu và khôi phục phiên.

## Bản Gọn màu tắt Chỉnh dáng thế nào
Có ba chỗ, đều dựa vào cờ `RAY_FILTER_SET === 'curated'` do `dist/darkroom/filter-set.js` đặt:

1. **`dist/darkroom/app-bridge.js`**
   - Danh sách tab không có `body`, có `hair` (Nhuộm tóc).
   - `#grpBody` luôn ẩn.
   - Gọi `showTools('body')` sẽ về Bộ lọc.
2. **`source/editor/body/10-warp.js`**
   - `BODY.peek` luôn trả `true`.
   - Mọi lượt biến dạng (vòng, vùng, nét, đường viền, AI) đều bỏ qua khi `BODY.peek` đúng. Mặt nạ của Thay nền / Ghép cũng không bị uốn theo dáng.
3. **CSS**
   - `dist/darkroom/makeup-lab-editor.css` ẩn tab và nhóm Chỉnh dáng.
   - `dist/studio.css` ẩn thẻ Chỉnh dáng ở trang chủ, thay bằng thẻ Nhuộm tóc.

Cờ ở thẻ `<html>` là `data-ray-filter-set="curated"`.

## Việc cần làm để hoàn thiện module (chưa làm)
1. Chép lõi và Body AI vào đây.
   - Gom các lượt bọc `bodyWarp` thành một API: `RayBodyShape.apply(ctx, W, H, state)`.
   - Trạng thái dáng là một đối tượng thuần, lưu/khôi phục được.
2. Viết trang thử riêng: mở ảnh, nhận diện dáng, chỉnh, lưu. Có kiểm thử lõi chạy được trong Node.
3. Chỉ gắn lại vào RAY khi module ổn.
   - Thay ba chỗ tắt ở trên bằng một thẻ `<script>` của module.
   - Bỏ phần v48 cũ khỏi bản 90 màu sau khi đã kiểm tra giống kết quả.
