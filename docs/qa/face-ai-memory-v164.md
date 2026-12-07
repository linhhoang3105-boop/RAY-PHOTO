# v164 — Làm nét mặt AI: hết báo "chưa đủ bộ nhớ" khi ảnh có nhiều lớp

Phản hồi người dùng (iPhone, ảnh 20 lớp): bấm Làm nét mặt AI báo "Thiết bị chưa đủ bộ nhớ để chạy AI làm nét mặt".

## Đo
- Phiên GFPGAN int8 (ORT web 1.23.2, WASM một luồng): vùng nhớ WASM 224 MiB sau khi mở mô hình, đỉnh 555 MiB khi chạy một mặt 512×512.
  - Đây là đặc tính của mô hình: các bản đồ điều kiện SFT ở 512 px được giữ cùng lúc.
  - Các tùy chọn của ORT (mức tối ưu đồ thị, vùng nhớ đệm, kế hoạch bộ nhớ) chỉ đổi 547–555 MiB.
- Worker chạy cùng tiến trình với trang. Ngay trước khi mô hình chạy, trang còn giữ:
  - worker nhận diện dùng chung (MediaPipe tách người và khuôn mặt), sống thêm 30 giây sau mỗi lần dùng;
  - hai bộ nhận diện khuôn mặt MediaPipe riêng trên trang (bước tìm mặt nhỏ/tối và bước phóng to từng mặt);
  - bộ đệm dựng lớp.

## Sửa (`face-ai.js`)
- Một bộ nhận diện khuôn mặt dùng chung cho cả hai bước tìm mặt; đóng ngay khi tìm xong, trước khi mô hình chạy.
- Trước khi chạy mô hình:
  - tắt worker nhận diện dùng chung (`RayVision.stop`); kết quả nhận diện đã lưu, lần sau tự mở lại;
  - nhả bộ đệm dựng lớp và bộ đệm vùng;
  - chờ một nhịp để trình duyệt dọn.
- Nếu vẫn báo thiếu bộ nhớ:
  - báo "đang dọn bộ đệm rồi thử lại…", dọn lần nữa, chờ 1,2 giây;
  - cắt lại khuôn mặt (dữ liệu lần trước đã chuyển cho worker) rồi thử lại một lần.
- Lần hai vẫn thiếu: hướng dẫn tải lại trang (ảnh và các lớp tự mở lại từ bản nháp) rồi bấm Làm nét mặt AI ngay.

## Kiểm tra
- Chromium (giả iPhone 13), ảnh cỏ tối của người dùng, Golden Hour 16 lớp. Lần chạy đầu giả lỗi thiếu bộ nhớ:
  - RAY tắt worker nhận diện, dọn bộ đệm và tự thử lại;
  - thêm lớp "Nét mặt AI" sau 26 giây (17 lớp).
- `test/face-ai.test.cjs`: 13 test qua, gồm test v164 mới (một bộ nhận diện mỗi lần, dọn trước khi chạy, thử lại một lần, cắt lại khuôn mặt).
- Cache `ray-photo-20261207-v164-face-memory`.
