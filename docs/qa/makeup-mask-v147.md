# Makeup: hết lỗi "mặt nạ quá lớn" khi bấm Xong / Lưu / Nhuộm tóc — v147

## Phản hồi

Hai ảnh chụp màn hình Makeup trên iPhone (ảnh cối xay gió, ảnh cô gái ở Đà Lạt) đều hiện "Makeup Lab: mặt nạ quá lớn.". "Toàn bị thế? Nhảy linh tinh."

## Nguyên nhân

- Khi bấm **Xong**, **Lưu** hoặc **Nhuộm tóc**, Makeup đóng gói tài liệu (thông số từng người + mặt nạ da/tóc) để gửi về RAY.
- Bộ đóng gói (`source/makeup-lab/document-codec.js`) chỉ nhận mặt nạ tối đa 1.048.576 điểm.
- Mặt nạ da được tạo đúng cỡ khung xem Makeup. Từ v143, khung xem trên điện thoại nâng lên đúng màn hình:
  - Ảnh dọc: 853–960 × 1280, tức 1,09–1,23 triệu điểm.
  - Ảnh ngang trên iPhone màn lớn: 1280 × 960, tức 1,23 triệu điểm.
- Vượt giới hạn, nên lỗi hiện ra, Makeup không đóng và không lưu được.
- Máy tính cũng có thể gặp với ảnh 4:3 (khung 1440 × 1080).

## Sửa

- **`document-codec.js` `encodeMasks`:** mặt nạ lớn hơn giới hạn được thu nhỏ đều, giữ tỉ lệ, cho vừa. Mặt nạ luôn được vẽ co giãn theo cỡ dựng, nên trang điểm gần như không đổi. Mặt nạ trong giới hạn giữ nguyên từng byte.
- **`lab.js` `detectFaces` + `integration.js` `rayAnalysisSize`:** nhận diện mặt và tách da chạy ở cỡ như V5.90 (điện thoại 1050 px, máy tính 1440 px, luôn ≤ 1.048.576 điểm), không theo khung xem đã nâng lên 1280 px hay 2048 px khi Cận mặt.
  - Mặt nạ mới vừa giới hạn ngay từ đầu.
  - Tách da trên điện thoại nhẹ như trước v143 (0,73 thay vì 1,09–1,23 triệu điểm).
- Khung xem vẫn nét như v143–v145.

## Thử trong trình duyệt (iPhone 13 giả lập, ảnh chân dung 1179 × 1769)

AI tự make → Tự động → ✓ Xong:

| | v146 | v147 |
|---|---|---|
| Sau khi bấm Xong | "Makeup Lab: mặt nạ quá lớn.", Makeup vẫn mở, RAY không nhận được gì | Makeup đóng, RAY nhận tài liệu (1 người, mặt nạ 699 × 1050) |

## Kiểm chứng

- `test/makeup-lab-masks.test.cjs`:
  - Mặt nạ 960 × 1280, 1280 × 960, 1440 × 1080: tài liệu tạo được, vừa giới hạn, giữ tỉ lệ, giữ giá trị mềm. RAY mở lại được tài liệu.
  - Mặt nạ trong giới hạn giữ nguyên cỡ.
  - Cỡ nhận diện: 1050 px trên điện thoại (kể cả khi Cận mặt), không phóng ảnh nhỏ; máy tính ≤ 1.048.576 điểm.
- Toàn bộ `npm test`.
- Chưa thử trên iPhone thật.
