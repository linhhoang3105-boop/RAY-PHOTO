# Nhận diện AI một lần cho mỗi ảnh — v129

## Yêu cầu

- "App đang phải nhận diện AI quá nhiều lần. Nghiên cứu nhận diện một lần cả hình dáng, tóc và mặt, vì app hiện đang quá lag."
- (Tin trước) "RAY tính toán xử lý một chạm bằng AI Composer", kèm bốn ảnh phim: hai ảnh hoàng hôn người ngược sáng thành bóng, hai ảnh núi sương.

## Hiện trạng trước v129

Mỗi công cụ tự nhận diện cùng một ảnh:

| Công cụ | Cách chạy | Mô hình |
|---|---|---|
| Makeup/Nhuộm tóc (`beautyDetect`) | worker riêng, **tắt sau mỗi lần quét** | tách người nhiều lớp, tóc chi tiết, mặt, tư thế; mặt nhỏ thì mở lại tách người + tóc |
| Chỉnh dáng (`bodyAiDetect`) | worker riêng | tư thế, tách người, mặt |
| AI Composer (`recognize`) | engine mới trên luồng chính mỗi lần phối | tách người, mặt |
| Makeup Lab (khung riêng) | mô hình riêng, quét lại mỗi lần mở | mặt, dò mặt, tách da |
| Xóa vật (bảo vệ người) | worker riêng | tư thế, tách người, mặt |

Đo trên Chromium, khung 430×900, ảnh 1206×1809. Lượt dùng: Makeup (Lab tự mở) → Nhuộm tóc → Chỉnh dáng → AI Composer → mở lại Makeup → quét lại tóc. Kết quả: **16 lần tạo mô hình** (mỗi lần tải mô hình và khởi tạo WASM), 3 worker.

## Sửa

`dist/darkroom/vision-hub.js` (**RayVision**) là trung tâm nhận diện dùng chung:

- **Một lượt cho mỗi ảnh.** Kết quả (bản đồ da/tóc/người, dữ liệu ngữ nghĩa, tóc chi tiết, mốc mặt, tư thế) được giữ theo ảnh. Mọi công cụ nhận bản sao. Đổi ảnh thì nhận diện lại.
- **Cần gì chạy trước, phần còn lại chạy nền.** Công cụ đang mở nhận phần mình cần ngay. Phần còn lại (ví dụ tóc chi tiết sau khi Chỉnh dáng quét xong) chạy nền ngay sau, trong cùng worker, dùng lại bản đồ và mặt đã có. Engine không mở lại mô hình đã chạy.
- **Một worker dùng chung**, giữ thêm 30 giây giữa các công cụ rồi tự tắt. Mỗi mô hình vẫn mở/đóng lần lượt như engine gốc, nên đỉnh bộ nhớ trên điện thoại không tăng.
- **Lỗi không bị thử lại âm thầm.** Phần bị lỗi chỉ chạy lại khi người dùng bấm quét lại. Nếu trung tâm gặp lỗi, mỗi công cụ quay về đường nhận diện cũ của nó.
- `beauty-runtime.js`: engine nhận kết quả có sẵn (`prior`), chạy tư thế cả khi ảnh một người (`poseAlways`), và trả thêm dữ liệu ngữ nghĩa và tư thế để dùng lại. Hành vi cũ giữ nguyên khi không dùng các tùy chọn này.
- Makeup/Nhuộm tóc, Chỉnh dáng và AI Composer gọi RayVision. AI Composer nhận bản đồ thu về ≤512 px như trước.
- **Makeup Lab** (`source/makeup-lab/lab.js`, `integration.js`):
  - Nhớ mặt và phân vùng da theo ảnh, nên mở lại cùng ảnh không quét lại.
  - Mốc mặt dùng chung với RayVision (cùng mô hình 478 điểm): Lab dò trước thì RAY không dò lại; RAY đã có thì Lab bỏ qua dò mặt khi mọi mặt ≥ 48 px.
  - Phân vùng da chi tiết của Lab vẫn là của Lab.
- **Xóa vật giữ nguyên.** Công cụ này dùng ngưỡng nhạy hơn (0,4) để không bỏ sót người cần bảo vệ.

## Kết quả (cùng lượt dùng)

| Bước | Trước | Sau |
|---|---|---|
| Makeup Lab lần đầu | 2,2 s · 3 mô hình | 2,2 s · 3 mô hình (mốc mặt chia sẻ cho RAY) |
| Nhuộm tóc | 2,4 s · 5 mô hình | 2,3 s · 5 mô hình (không mở lại mô hình mặt) |
| Chỉnh dáng tự quét | 1,4 s · 3 mô hình | **0,6 s · 0 mô hình** |
| AI Composer | 0,8 s · 0 | 0,8 s · 0 |
| Mở lại Makeup Lab | 1,3 s, chặn 910 ms | **0,1 s, chặn 55 ms** |
| Quét lại tóc | 3,6 s · 5 mô hình | **1,4 s · 0 mô hình** |
| **Tổng** | **11,7 s · 16 mô hình · 3 worker** | **7,4 s · 8 mô hình · 1 worker** |

Nếu mở Chỉnh dáng trước: một lượt chạy tách người + mặt + tư thế (3 mô hình), tóc chi tiết chạy nền ngay sau. Khi đó Makeup Lab chỉ cần tải mô hình tách da (không dò mặt), Nhuộm tóc xong trong 0,08 s. Cả lượt dùng còn 7 mô hình.

AI Composer vẫn chặn luồng chính khoảng 1,5–2,5 s, nhưng không do nhận diện (0,1 s) hay tính phối (0,13 s). Thời gian nằm ở bước dựng xem trước 16 lớp: mỗi lớp là một lượt dựng toàn ảnh. Đây là việc tối ưu tiếp theo.

## AI Composer một chạm trên ảnh phim

Kiểm tra Độc bản AI trên bốn ảnh phim của người dùng:

- **Hoàng hôn, người thành bóng** (mặt sáng trung bình 0,078, thân 0,05, trời phía sau sáng). Trước sửa, mặt được nâng +2 EV, Đèn bù 0,85, đèn mặt +0,12, còn thân chỉ +0,5 EV. Mặt thành mảng sáng như đeo mặt nạ; vùng gần đen của phim lên màu rêu.
  - Sửa cho các kiểu phối màu/Độc bản (kiểu cứu sáng giữ công thức đã duyệt): nhận diện cảnh "người ngược sáng thành bóng" (cả người tối, nền có vùng rất sáng). Lớp Ánh sáng chủ thể dùng ánh sáng cục bộ hình elip quanh mặt và vai, nhạt dần xuống thân, như đèn bù từ phía máy ảnh. Mặt chỉ sáng hơn phần thân đã nâng khoảng 0,6 EV, Đèn bù ở bóng trên mặt giảm. Vùng gần đen được giảm màu và cân xanh lá.
  - Cảnh này không đặt vệt nắng từ đỉnh trời, vì nắng hoàng hôn ở chân trời.
- **Núi sương.** Độc bản trước làm trời và núi đục thêm. Nay đo độ sương của hậu cảnh: có sương thì khử mờ hậu cảnh (ngoài người) và thêm Chi tiết toàn cảnh.
- Còn hạn chế: thân áo tối sát mép khung (ảnh núi có người ở góc phải dưới) vẫn hơi thành khối sau khi nâng. Có thể giảm ở lớp "Ánh sáng chủ thể".

## Kiểm chứng

- `test/vision-hub.test.cjs` (4 bài):
  - Mỗi ảnh một lượt: phần cần trước, phần còn lại nền; Makeup và Composer không nhận diện lại; bản sao độc lập; ảnh khác nhận diện riêng.
  - Nhiều công cụ cùng lúc dùng chung một lượt; lỗi chỉ thử lại khi bấm quét lại; mặt từ Makeup Lab không bị dò lại.
  - Chỉnh dáng tách mặt nạ từng người theo tư thế; Composer nhận bản đồ ≤512 px.
  - Engine thật chỉ mở mô hình còn thiếu, vẫn tinh chỉnh tóc từ kết quả có sẵn, và tư thế không cần bản đồ người.
- `test/ai-composer-signature.test.cjs`: thêm bài cảnh hoàng hôn người thành bóng (đèn bù nhạt dần, mặt trong 0,6 EV của thân, giảm màu vùng đen, không vệt nắng; kiểu cứu sáng không đổi).
- Kiểm thử cũ của beauty-runtime (mở/đóng lần lượt), Chỉnh dáng, Makeup Lab (dựng lại khớp nguồn), AI Composer và bản đồ module đều đạt.
- Kiểm tra Chromium với ảnh của người dùng:
  - Vòng Chỉnh dáng đặt đúng.
  - Makeup Lab nhận mặt từ RAY và hiện bản đồ khối mặt.
  - Nhuộm tóc phủ đúng cả sợi tóc và chừa bàn tay.
  - Không có lỗi JavaScript.
- Hồi quy toàn bộ `npm test`: **940 bài, 938 đạt, 0 lỗi, 2 bỏ qua** (suy luận LaMa tùy chọn). `source:check` xác nhận script nhúng gốc vẫn có SHA-256 `9ec934f1…`; `build-makeup-lab --check` khớp nguồn.
- Chưa thử trên iPhone/Android thật.
