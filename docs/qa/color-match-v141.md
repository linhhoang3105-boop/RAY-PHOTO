# Bắt màu ảnh mẫu — v141

## Yêu cầu

"AI có thể nhận diện ảnh bất kỳ và thêm công thức màu sắc để người dùng áp dụng khi người dùng gửi ảnh được không? Làm như thế có mất phí API không?" — "Thực hiện đi."

## Cách làm: đo trên máy, không gọi API

- Không gửi ảnh lên máy chủ, không dùng khóa API, không tốn phí, không cần mạng sau khi app đã tải.
- Ảnh mẫu chỉ nằm trong bộ nhớ trang để hiện khung cắt và hình nhỏ. Thứ được lưu là 82 con số của công thức (nháp, lớp màu, Màu của tôi, mã chia sẻ).
- Đo ảnh 1200 px và ảnh đang sửa 640 px: khoảng 0,2 giây trên trình duyệt thử.

## Dùng thế nào

1. Tab **Bộ lọc** → nhóm **Ảnh mẫu** → ô **＋ Bắt màu**.
2. Chọn ảnh mẫu: ảnh chụp, ảnh lưu từ mạng xã hội, ảnh chụp màn hình.
3. Hộp "Lấy màu từ ảnh này" tự bỏ thanh trạng thái, chữ, nút của app. Có thể kéo khung vàng hoặc bấm "Lấy cả ảnh".
4. **Bắt màu** → màu ảnh mẫu thay bộ lọc hiện tại (như chọn một bộ lọc khác).
   - Giữ khung ảnh, chỉnh sáng tối và các lớp đã áp.
   - **Cường độ tổng** chỉnh đậm/nhạt.
   - **Lưu công thức** giữ vào Màu của tôi để dùng cho ảnh khác.
   - Ô hình nhỏ cạnh nút dùng lại màu vừa bắt.

## Bộ máy (`color-match-core.js`)

### 1. Tìm phần ảnh trong ảnh chụp màn hình (`detectPhoto`)

- Hàng/cột giao diện có nền một màu đúng tuyệt đối, trung tính (đen, trắng, xám), với chữ, nút, ảnh đại diện nhỏ.
- Ảnh thật, kể cả vùng tối, có nhiễu và chuyển sắc nên không bị nhầm.
- Giữ khối liền dài nhất không phải giao diện. Khối quá nhỏ thì dùng cả ảnh.
- Ảnh Threads bạn gửi: lấy đúng phần ảnh, bỏ thanh trạng thái, tên người dùng, nút Theo dõi, hàng lượt thích.

### 2. Đo (`measure`, OKLab)

- **Phân bố độ sáng:** 13 phân vị.
- **Ám màu theo 11 dải sáng:**
  - Đo trên các điểm ít màu nhất của dải (tường, đường, áo trắng, trời mù).
  - Ngưỡng giãn theo 20% điểm ít màu nhất của dải, tối đa 0,07: ảnh nhuộm đèn vàng toàn bộ vẫn đo được ám đèn, ảnh toàn lá xanh không bị coi là ám xanh.
- **Độ rực và sắc:** đo so với điểm trắng của chính ảnh. Ảnh đèn vàng không bị coi là "rực" chỉ vì ám cam.
- **12 dải màu:** sắc trung bình, độ rực, độ sáng (lá với lá, trời với trời).

### 3. Dựng công thức (`fit`)

Cùng dạng với màu phim RAY (`ray-film-looks.js`, bảng tra 3D 33³), nên xem trước và bản lưu giống nhau.

- **Đường tông:**
  - Điểm đen/trắng chép 60–75%: đen nâng kiểu film, vùng sáng cuộn.
  - Tông giữa chép 28%: độ sáng chung là ánh sáng lúc chụp. Ảnh quán tối không bị kéo sáng như ảnh nắng.
  - Đường luôn đơn điệu, độ dốc mỗi bậc có giới hạn.
- **Ám màu theo dải sáng:**
  - Đích là 55% ám ảnh mẫu + 45% ám sẵn có của ảnh đang sửa, nên quán cà phê giữ một phần ánh đèn vàng.
  - Phần co/giãn của độ rực được trừ đi; trần 0,03 mỗi dải.
- **Độ rực:** tỉ lệ chung chép 75%, hình dạng theo độ sáng chép nhẹ.
- **Dải màu:**
  - Quay sắc 70% (tối đa 22°), độ rực, độ sáng; độ tin theo lượng màu của dải trong cả hai ảnh.
  - Dải da (30–90°) chỉ được nhích: tối đa 6°, độ rực 0,88–1,14, độ sáng ±0,02. Bộ máy màu phim giữ da thêm (`skin` 0,45–0,6).
- **Mô tả bằng lời** (`describe`), ví dụ: "Đen nâng kiểu film · Bóng đổ ngả lục lam · Vùng sáng ngả vàng hổ phách · Lá xanh ngả vàng lục".

## Nối vào app

| Chỗ | Thay đổi |
|---|---|
| `film-looks-adapter.js` | Áp `P.rayMatch` (cường độ 0–1,5) với `P.rayMatchLook` (82 số); công thức hỏng thì bỏ qua |
| `color-match.js` | Ô trên dải bộ lọc, hộp khung cắt, đo ảnh đang sửa (giữ lớp và chỉnh sáng tối), áp như chọn bộ lọc, Cường độ tổng |
| `effect-layers.js`, `session.js` | Khóa mới trong lớp màu, nháp, hoàn tác |
| `filter-strength-core.js` | Cường độ tổng co/giãn `rayMatch` |
| `adjust-scope-core.js` | Áp trong vùng / ngoài vùng |
| `preset-rules.mjs` | Màu của tôi và mã chia sẻ giữ công thức (`matchLook`, 82 số); cường độ không có công thức thì bỏ |
| `ai-composer-recipes.js` | Công thức AI Composer nhận khóa mới, ví dụ khi màu ảnh mẫu được giữ thành lớp "Điều chỉnh trước Composer" |
| `app-bridge.js` | Chọn bộ lọc khác thì tắt màu ảnh mẫu |
| `layer-parameters.mjs`, `recipe-description.mjs` | Nhãn "Độ đậm màu ảnh mẫu" |

## Đo trên ảnh của bạn (ảnh mẫu là hai ảnh bạn gửi)

| Ảnh đang sửa | Ảnh mẫu cô gái đường rừng | Ảnh mẫu Threads đồi hoa |
|---|---|---|
| Quán cà phê | Đen nâng kiểu film, tông giữa và vùng sáng ngả vàng hổ phách, màu dịu hơn; giữ ánh đèn | Bóng đổ ngả lam, tông giữa ngả lục lam, sáng hơn; tường bớt cam nhưng vẫn ấm |
| Vách núi | Lá xanh đậm và ngả vàng lục, hết mờ sương, vùng giữa ấm | Lục lam, trong hơn, đen nâng nhẹ |

## Kiểm chứng

- `test/color-match.test.cjs`:
  - Ảnh chụp màn hình được cắt đúng phần ảnh; ảnh thường dùng cả ảnh.
  - Công thức mang đúng đặc trưng ảnh mẫu, ảnh sau khi áp gần ảnh mẫu hơn.
  - Ảnh tối không bị kéo sáng như ảnh nắng; ánh đèn được đo và giữ một phần.
  - Da chỉ được nhích; giá trị trong phạm vi an toàn.
  - Công thức đọc/ghi đúng, công thức hỏng bị từ chối và không đổi ảnh, Cường độ tổng co/giãn đúng.
  - Cường độ tổng, Màu của tôi, mã chia sẻ giữ công thức.
- Trình duyệt (iPhone 13 giả lập) trên ảnh quán cà phê với ảnh mẫu Threads:
  - Ô hiện trên dải bộ lọc; hộp tự cắt; bắt màu mất 0,2 giây.
  - Cường độ 50% → `rayMatch` 0,5.
  - Lưu công thức giữ 82 số.
  - Chọn "Trong veo" tắt màu ảnh mẫu; bấm ô hình nhỏ bật lại; hoàn tác / làm lại đúng.
  - Không có lỗi trang.
- Chưa thử trên iPhone thật.
