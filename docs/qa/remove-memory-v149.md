# Xóa người: bớt lỗi "Thiết bị chưa đủ bộ nhớ" trên iPhone — v149

## Phản hồi

Ảnh chụp màn hình iPhone:

- Tab Xóa người. Ảnh đã có 2 bản vá (số 2 trên nút ⋯). Đang xóa thêm một người nhỏ ở mép phải.
- Báo lỗi: "Thiết bị chưa đủ bộ nhớ để AI tái tạo vùng này. Vùng tô vẫn giữ; thử vùng nhỏ hơn hoặc chọn Vá nền nhanh."

## Nguyên nhân

- AI tái tạo nền (LaMa) chạy trong một luồng riêng (worker). Đo thật: cần khoảng **460 MB** khi chạy, không phụ thuộc cỡ vùng xóa vì mô hình luôn làm việc ở 512 px. Thiết lập phiên ORT (tắt vùng nhớ đệm, tắt tối ưu đồ thị) chỉ bớt được khoảng 20 MB.
- iPhone giới hạn bộ nhớ cả trang. Trong lúc AI chạy, trang còn giữ nhiều thứ:
  - Ảnh gốc độ phân giải đầy đủ (ảnh 24MP ≈ 96 MB mỗi bản).
  - Bản ảnh đầy đủ đã vá các lần trước (thêm ≈ 96 MB).
  - Ô ảnh của từng bản vá.
- Bước "bù chi tiết" của v144 cấp khoảng 110 byte cho mỗi điểm ảnh của vùng quanh người: hàng trăm MB tạm thời. Nếu trình duyệt chưa kịp dọn, lần xóa sau dễ thiếu bộ nhớ.
- Vì vậy lỗi hay gặp sau vài lần xóa.

## Sửa

- **Nhả bộ đệm khi AI chạy (`remove-editor.js` `aiRepair`):** bản ảnh đầy đủ đã vá chỉ dùng để cắt khung gửi AI, nên được nhả ngay sau khi cắt. Ảnh vẫn đúng, chỉ dựng lại bộ đệm khi cần.
- **Tự thử lại một lần (`inpaintRetry`):**
  - Lần đầu thiếu bộ nhớ: nhả mọi bộ đệm dựng lại được (ảnh đã vá, ô bản vá), chờ trình duyệt dọn, rồi thử lại với dữ liệu mới.
  - Lần hai vẫn thiếu: báo rõ "Bấm Lưu ảnh, tải lại trang RAY rồi xóa tiếp, hoặc chọn Vá nền nhanh". Vùng tô và các bản vá trước vẫn giữ.
- **Bù chi tiết gọn bộ nhớ (`remove-core.js` `restoreDetail`):**
  - Ghép AI thẳng vào vùng đọc (khôi phục lại sau).
  - Phần mờ tính ở nửa độ phân giải; chi tiết mịn 8 bit; mảng cộng dồn chỉ cỡ bản vá.
  - Kết quả: khoảng **11 byte/điểm thay vì ~110**. Vùng đọc giới hạn khoảng 6 triệu điểm (≈ 66 MB tạm thời).
  - Đo trên ảnh vách đá: lượng chi tiết mịn còn khoảng 88% bản trước, vẫn gấp hơn 3 lần AI trơn.
- **Worker AI (`inpaint-worker.js`, `inpaint-runtime.js`):**
  - Bản mô hình 62 MB trong JS được nhả ngay sau khi phiên AI đã nạp.
  - Phiên ORT tắt vùng nhớ đệm và kế hoạch bộ nhớ: đỉnh thấp hơn, kết quả không đổi.

## Chưa làm được

- Mô hình vẫn cần khoảng 460 MB. Máy ít RAM, hoặc ảnh rất lớn (48MP), vẫn có thể thiếu.
- Lúc đó: lưu ảnh, tải lại trang rồi xóa tiếp (RAY giữ bản nháp), hoặc dùng Vá nền nhanh cho người nhỏ.
- Chưa thử trên iPhone thật.

## Kiểm chứng

- `test/remove-continuity.test.cjs`:
  - Lần đầu thiếu bộ nhớ: bộ đệm được nhả, thử lại một lần với dữ liệu mới, thành công.
  - Lần hai thiếu: chỉ thử lại một lần, báo cách gỡ, giữ bản vá cũ và vùng tô.
- `test/remove-detail.test.cjs`: bù chi tiết vẫn đạt mọi điều kiện cũ (chỉ chạm vùng xóa, không đổi vùng đọc, cùng hạt giống cho cùng kết quả, không lặp ô nguồn).
- Toàn bộ `npm test`.
