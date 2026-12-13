# v178 — Kiểm tra toàn diện sau v177, sửa thẻ màu trống ở bản Gọn màu

Người dùng yêu cầu: "kiểm tra toàn diện và gửi link (cả đầy đủ và rút gọn)".

## 1. Lỗi tìm thấy: trang chủ bản Gọn màu để trống mục "Kho màu ảnh"
- **Hiện tượng:** mở `/RAY-PHOTO/gon-mau/` thì dòng "25 bộ lọc màu" vẫn hiện, nhưng bên dưới không có thẻ màu nào. Bản 90 màu có 6 thẻ.
- **Nguyên nhân:** `renderFilmCards` trong `dist/studio.js` tìm 6 màu cố định theo mã (`trongveo`, `ngocdiep`, …). Danh sách Gọn màu dùng mã `gon-…` (`gon-trongveo`, …), nên không tìm thấy màu nào. Lỗi có từ khi bản Gọn màu có trang riêng (v125).
- **Sửa:**
  1. Tìm thêm mã có tiền tố `gon-`.
  2. Nếu vẫn thiếu, lấp đủ 6 thẻ bằng các màu đầu danh sách (bỏ Gốc).
  3. Bản 90 màu giữ nguyên 6 thẻ cũ.
- **Kết quả:** bản Gọn màu có 6 thẻ: Trong veo, Phim trung tính, Portra ấm, Điện ảnh rực, Cinestill lạnh, Lam trời. Bấm thẻ thì chọn đúng màu ("Đã chọn cuộn Phim trung tính").
- **Test:** `test/preset-curated.test.cjs` có test mới. Nó chạy đúng đoạn chọn thẻ trong `studio.js` trên cả hai danh sách. Test trượt nếu bỏ bản sửa.

## 2. Các bước kiểm tra
1. **Bộ test đầy đủ** (`npm test`): đạt hết, không lỗi.
2. **`npm run source:check`:** mã khung chỉnh ảnh không đổi (scriptSHA256 `fa217238…98ab`).
3. **GitHub:** v177 (`3d5120b`) build, deploy và "pages build and deployment" từ `main` đều thành công. `main` trên GitHub có `CACHE='ray-photo-20261211-v177-flash'`.
4. **Trình duyệt giả lập iPhone 13**, chạy trên bản trong máy:

   | Trang | Kết quả |
   |---|---|
   | `/RAY-PHOTO/` | Chuyển tới `dist/#home`, 89 bộ lọc màu, bộ nhớ đệm ngoại tuyến đúng phiên bản, không lỗi trang, không tệp 404 |
   | `/RAY-PHOTO/dist/` | Như trên, manifest `manifest.webmanifest` |
   | `/RAY-PHOTO/gon-mau/` | Chuyển tới `dist/?bo-loc=gon#home`, 25 bộ lọc màu, tiêu đề "· Gọn màu", manifest `manifest-gon-mau.webmanifest`, không lỗi |
   | Khung chỉnh ảnh, bản 90 màu | Chế độ `full`. Nạp đủ AI Composer, Cứu sáng, Làm nét mặt AI, Bắt màu, danh mục màu |
   | Khung chỉnh ảnh, bản Gọn màu | Chế độ `curated`, ít hơn đúng 64 nút màu (89 − 25) |

5. **4 kiểu Cứu sáng chạy trong app thật** (ảnh mẫu Threads, ảnh biển, ảnh núi):
   - không lỗi trang, không cờ kiểm tra;
   - Flash máy ảnh trên ảnh mẫu: hạ nền −0,746 EV, sắc đèn −0,094, giống kết quả đo ở v177.
