# Nhận diện AI, Makeup gọn và Chỉnh dáng toàn thân — v126

## Báo lỗi

Người dùng thấy "mất phần nhận diện bằng AI" và yêu cầu kiểm tra Makeup (đã gom đủ chưa, giao diện gọn) cùng Chỉnh dáng, đặc biệt chỉnh dáng toàn thân.

## Nguyên nhân tìm được

Chạy app trong Chromium, phục vụ gốc repo tại `/RAY-PHOTO/` như GitHub Pages:

1. **Chỉnh dáng → Quét AI & hiện viền treo mãi** ở "Đang nhận diện tay, chân và viền người…" (hơn 100 giây, rồi trình duyệt dừng).
   - Trang thử tối giản cho thấy `PoseLandmarker` với `outputSegmentationMasks: true` trên CPU làm **sập WASM** ("Aborted()"), ở mọi kiểu đầu vào.
   - Cùng mô hình không bật mặt nạ chạy 0,26 giây; `ImageSegmenter` (selfie multiclass) chạy 0,5 giây.
   - Cấu hình gây sập này còn ở tách từng người của Makeup/Nhuộm tóc (ảnh từ 2 khuôn mặt) và bảo vệ người khi Xóa người.
2. **Makeup:** ở mục Makeup, nút nhận diện của RAY bị ẩn; nhận diện chỉ có bên trong Lab. Ở Nhuộm tóc, nút "AI · Nhận diện tóc" nằm trên hàng chọn mục. Nút "Mở Makeup V5.90" trùng với "AI tự make". Đoạn hướng dẫn chọn người của công cụ cũ vẫn hiện.
3. **Chỉnh dáng:** mở mục chưa tự nhận diện, nên vòng Eo mặc định nằm trên đầu cho tới khi bấm nút nhận diện ở cuối bảng.

## Thay đổi

- `body-ai/pose-adapter.js`, `beauty-runtime.js`, `remove-ai.js`:
  - mô hình tư thế không còn xin mặt nạ (`outputSegmentationMasks: false`);
  - vùng người lấy từ mô hình tách người nhiều lớp (`selfie_multiclass_256x256.tflite`): lớp khác nền là người;
  - ảnh nhiều người: mỗi điểm ảnh thuộc về người có mốc cơ thể gần nhất (lưới ≤ 256);
  - Makeup tái dùng vùng người đã có từ bước tách da/tóc.
- Lỗi của bước tách người không làm mất mốc tư thế (`errors: ['segment']`). Quét chỉ báo lỗi khi cả tư thế và khuôn mặt cùng hỏng.
- `app-bridge.js`: thêm `BODY_AI_ASSETS.segment` trỏ tới mô hình đóng gói.
- Chỉnh dáng tự quét AI một lần khi mở mục với ảnh chưa nhận diện (khoảng 1,5–3 giây với mô hình đóng gói sẵn). Nút quét tay vẫn giữ.
- Makeup (`makeup-lab-editor.js/.css`):
  - hàng Nhuộm tóc / AI tự make / Các look / Chỉnh tay đứng đầu bảng;
  - nút "Mở Makeup V5.90" thành **"AI · Nhận diện khuôn mặt & trang điểm"**; khi đã áp: "Chỉnh tiếp · N khuôn mặt đã nhận diện";
  - hướng dẫn rút gọn; ẩn hướng dẫn chọn người cũ ở mục Makeup.
- Trang chủ: mô tả thẻ Makeup và Chỉnh dáng theo tính năng hiện có.

## Gom Makeup

- Mục Makeup có bốn lối vào cố định: Nhuộm tóc (công cụ tóc RAY, nhận diện tóc riêng), AI tự make, Các look (30 kiểu), Chỉnh tay. Ba lối sau mở Makeup Lab V5.90.
- Lab gồm da, nền, triệt sắc, che khuyết điểm, mắt, mi, mày, lens, môi, má hồng, finish skin, công thức và các bước.
- Các thanh son/má/mày/làm mịn cũ của RAY đã ẩn, không chạy chồng.

## Kiểm chứng

- Trình duyệt, ảnh phố của người dùng:
  - Chỉnh dáng tự nhận diện 1 người sau 1,5–3 giây; vòng Eo do AI đặt; viền vàng bám người; Toàn thân xem trước làm ảnh thay đổi;
  - ảnh núi mây: nhận diện 1 người sau 1,5 giây;
  - Nhuộm tóc: "Đã nhận diện da, tóc, 1 khuôn mặt" sau khoảng 5 giây;
  - Makeup Lab nhận diện mặt và dựng bản đồ khối 3D.
- Kiểm thử:
  - `body-pose`: mặt nạ lấy từ bộ tách người, chia ảnh nhóm, bộ tách người lỗi vẫn giữ tư thế;
  - `beauty-runtime`: tách từng người không cần mặt nạ tư thế;
  - `remove-protection`: bảo vệ người dùng bộ tách người.
  - Hồi quy toàn bộ `npm test`: **926 bài, 924 đạt, 0 lỗi, 2 bỏ qua**.

## Giới hạn còn lại

Chỉnh dáng toàn thân đo bề ngang tay/chân vuông góc với trục chi. Khi tay áp vào thân, hai đùi khép sát hoặc chân ra ngoài khung, vùng đó báo "Không đủ dữ liệu". Ảnh phố đo được 3/11 vùng, ảnh núi 2/11. Đây là cách đo có sẵn từ trước, không do thay đổi này. Với các vùng ấy, dùng To/nhỏ · Bè/thon để đặt vòng bằng tay. Ảnh của người dùng không đưa vào mã nguồn. Chưa thử trên điện thoại thật.
