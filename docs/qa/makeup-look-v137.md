# Makeup mở ảnh đã chỉnh, không phải ảnh gốc — v137

## Phản hồi

"Sau khi lưu hiệu ứng, vào Makeup lại ra ảnh gốc, chứ không ra ảnh đã lưu hiệu ứng để làm tiếp."

## Nguyên nhân

- RAY mở Makeup Lab bằng **ảnh gốc** (`source`). Khi bấm Xong, makeup được vẽ lên ảnh gốc (bước làm đẹp), rồi mới phủ màu, bộ lọc và các lớp hiệu ứng. Ảnh cuối vì vậy có đủ cả hai.
- Nhưng trong lúc makeup, khung của Lab chỉ hiện ảnh gốc, cộng thêm nhuộm tóc RAY (qua `afterPreview`). Màu, bộ lọc, AI Composer hay các lớp đã giữ đều không hiện.
- Hệ quả: người dùng thấy ảnh "chưa chỉnh". Nút So sánh cũng so với ảnh gốc.

## Sửa

Quy trình dựng ảnh cuối không đổi: makeup vẽ trên ảnh gốc, rồi phủ hiệu ứng. Chỉ khung xem của Lab thay đổi:

- **Ảnh đã chỉnh** (`makeup-lab-editor.js` `prepareLook`): khi mở Makeup, RAY dựng ảnh như đang thấy trong RAY ở cỡ khung xem (960 px trên điện thoại, 1280 px trên máy tính).
  - Gồm màu, bộ lọc, lớp hiệu ứng, AI Composer, nhuộm/làm đẹp RAY.
  - Không gồm makeup của Lab. Không gồm chỉnh dáng (chỉnh dáng đổi hình mặt, makeup sẽ lệch). Không khung, không ngày giờ.
  - Ảnh chưa chỉnh gì thì Lab giữ nguyên như cũ.
- **Makeup nhìn qua hiệu ứng**:
  - Khung Lab = ảnh đã chỉnh + (khung Lab có makeup − ảnh gốc) × độ dốc của chuỗi hiệu ứng tại từng điểm.
  - Độ dốc đo một lần (`refineLook`, sau khi Lab nhận diện xong): dựng ở 480 px ảnh gốc và ảnh gốc dịch ±40 mức, lấy hiệu chia 40. Giá trị giới hạn trong 0,15–2,6.
  - Trước khi đo xong, độ dốc = 1.
  - Chỗ không có makeup hiện **đúng y** ảnh đã chỉnh.
  - Kéo thanh trượt vẫn mượt: không dựng lại 17 lớp sau mỗi thay đổi; chỉ một phép tính trên mỗi điểm.
- **So sánh** (`source/makeup-lab/preview.js`): hiện ảnh đã chỉnh chưa makeup, không còn hiện ảnh gốc.
- Hàm tính (`lookShift`, `lookSlope`, `applyLook`) nằm trong `makeup-lab-core.js`. Lab dựng lại bằng `node scripts/build-makeup-lab.mjs`; `--check` khớp nguồn.

## Kết quả (ảnh quán cà phê, Độc bản AI 13 lớp → Makeup → AI tự make "Tự động (Thu)")

- Khung Makeup lúc mở khớp ảnh trong RAY (trước đây là ảnh gốc).
- Lệch trung bình vùng mặt giữa khung Makeup có makeup và **kết quả thật sau Xong**: 3,7 mức. Cách cộng theo tỉ lệ sáng thử trước đó lệch 15,9 (mặt trắng bệch). Bản thân makeup đổi khoảng 6 mức.
- Trung bình màu vùng mặt (R, G, B):
  - Khung Makeup: 110,9 / 81,7 / 62,0.
  - Kết quả thật: 109,7 / 81,4 / 61,2.
  - Chưa makeup: 103,8 / 75,4 / 56,3.
- Phần còn lệch là chi tiết nhỏ theo vị trí: mảng hồng trên khung xem hơi rõ hơn ảnh cuối. Ảnh cuối luôn dựng chính xác.
- Thời gian (máy tính, ảnh cối xay, 17 lớp):
  - Ảnh đã chỉnh hiện sau khoảng 3,9 s kể từ lúc mở (gồm tải Lab lần đầu). Trước khi tách bước là 7,3 s.
  - Độ dốc xong ở khoảng 4,6 s.
  - Một lượt dựng: 960 px 1,1 s; 480 px 0,3 s. Điện thoại chậm hơn vài lần.

## Kiểm chứng

- `test/makeup-lab-look.test.cjs` (4 bài):
  - Không có makeup thì khung = ảnh đã chỉnh tuyệt đối.
  - Với một chuỗi hiệu ứng thử, makeup nhìn qua độ dốc sát kết quả thật hơn nhiều so với cộng thẳng.
  - Độ dốc giới hạn đúng khoảng, không đụng kênh alpha.
  - RAY dựng ảnh xem không có makeup Lab, chỉnh dáng, khung, ngày giờ. So sánh dùng ảnh đã chỉnh. Bộ nhớ đệm khung Lab đổi khi ảnh đã chỉnh đổi. Bản dựng Lab có thay đổi.
- Các bài Makeup Lab cũ (adapter, preview, session, integration, render, layout, immersive) đều đạt.
- Chưa thử trên iPhone/Android thật.
