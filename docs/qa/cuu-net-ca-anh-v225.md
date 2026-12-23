# v225 – Cứu nét cả ảnh, và tách người đủ tay áo

Yêu cầu: "có sửa, cứu nét nè" (ảnh phim Hội An mờ cả khung; bản cũ chỉ mặt nét, trán và má bị cháy từng mảng), và sửa chỗ "Thay nền" làm mất
một mảng tay áo giơ cạnh đầu.

## 1. Cứu nét cả ảnh

Trước đây ảnh mờ cả khung chỉ được làm nét khuôn mặt bằng AI, nên mặt như dán lên một tấm ảnh mờ. Giờ làm theo thứ tự: cả ảnh trước, mặt sau.

- Mô hình Real-ESRGAN nhỏ (`realesr-general-x4v3`, 4,9 MB, giấy phép BSD-3) chạy trên máy người dùng, không gửi ảnh đi đâu.
- Ảnh được thu nhỏ cho vết mờ còn khoảng 1 điểm rồi mới đưa cho mô hình (tối đa 0,12 MP, chia ô, bỏ qua ô phẳng như trời, tường).
- Chỉ lấy **tỉ lệ sáng** giữa bản nét và ảnh gốc. Màu, ánh sáng chung và hạt phim vẫn là của ảnh. Tỉ lệ bị chặn trong khoảng sáng tối quanh từng
  điểm nên mép người không có quầng. Chỗ ảnh đã nét thì không đụng tới. Trong khuôn mặt chỉ lấy một nửa; phần mặt do "Nét mặt AI" lo.
- Người và đồ cầm tay nét trọn; cảnh sau lưng chỉ nét một nửa, như ống kính lấy nét vào người. Để nét trọn thì dừa, đèn lồng ở xa trông như vẽ. Ảnh
  không có người thì cả cảnh nét ba phần tư.
- Ảnh rung tay thì khử rung trước rồi mới đưa cho mô hình.
- Kết quả là lớp "AI · Cứu nét cả ảnh": ẩn, bỏ, giảm được. Lớp này áp lên chính tấm ảnh trước mọi bước khác, nên thay nền, trang điểm, màu phim đều
  làm trên ảnh đã nét. Xoay, lật, cắt sau đó thì nét đi theo.
- Chỉ bật khi ảnh mờ thật cả khung (`RayFrameAICore.wanted`). Có hai đường: một chạm trong AI Cứu sáng, hoặc nút "✦ Cứu nét cả ảnh" hiện ngay khi
  mở ảnh mờ (cả bộ 25 màu). Có lớp này thì bỏ lớp "Lấy nét" cũ, khỏi làm sắc viền hai lần.

## 2. Mặt không còn cháy

Lớp nét mặt phiên bản 3: mặt đủ sáng chỉ lấy 1,2 lần chi tiết, mặt trong tối vẫn 1,5 lần như cũ. Phần sáng lên được nén mềm trước khi chạm trắng. Lớp mới đi theo ảnh khi
xoay, lật, cắt. Lớp phiên bản 1 và 2 (ảnh đã lưu trước đây) dựng ra y như cũ.

## 3. Tách người đủ tay áo

Bản đồ cơ thể 256 điểm mà "Thay nền" dùng hay làm thủng áo tối màu và bỏ sót tay giơ cạnh đầu. Bộ khoanh vật thể sẵn có của RAY nhìn đủ cả người
nhưng rộng hơn vài điểm. `person-cutout-core.js` chỉ lấy đúng mảng còn thiếu rồi tìm lại mép theo màu của ảnh. Mảng lộ phông thật (khe giữa tay
chống hông và người) vẫn để hở. Lỗi ở bước này thì dùng bản tách cũ. Dùng cho "Thay nền" và "Ghép sau người gốc".

## 4. Lịch sử chỉnh ảnh

Mỗi bước hoàn tác chỉ ghi mã của bản đồ nét, không chép lại cả bản đồ (cỡ MB).

## 5. Đo và kiểm

Trình duyệt giả lập iPhone 13 trên máy chủ, không phải iPhone thật.

| Việc | Kết quả |
| --- | --- |
| Ảnh Hội An, một chạm (cả ảnh + sáng + mặt) | khoảng 40–50 giây, trong đó cứu nét cả ảnh 16–28 giây |
| Lưu ảnh 4032 × 2711 | 1,4 giây có lớp này, 0,6 giây khi tắt |
| Tách người | thêm khoảng 0,4 giây |
| Hai ảnh vốn đã nét, AI cứu sáng | ảnh xem và ảnh lưu giống v224 từng bit |
| 25 ảnh thử tách người | tay áo, khăn, áo khoác, bóng người ngược sáng đủ mảng |

Bài kiểm mới: `test/frame-ai-v225.test.cjs`, `test/person-cutout-v225.test.cjs`, thêm vào `test/face-ai.test.cjs`.

## 6. Giới hạn

- Chi tiết đã mất hẳn thì AI vẽ lại theo cái nó đoán: phóng to vẫn có chỗ hơi mịn như vẽ. Kéo "Độ nét cả ảnh" xuống nếu thấy quá tay.
- Lần đầu phải tải thêm khoảng 5 MB.
- Chưa thử trên iPhone thật.
- Người mặc đồ đen trong đêm tối đôi khi vẫn dính chút phông khi tách.
