# v260 · Làm nét mặt AI nhẹ hơn khoảng bảy lần

Người dùng báo trên iPhone, ảnh nhóm tối đã cứu sáng: "Thiết bị vẫn thiếu bộ nhớ cho AI làm nét mặt" (câu này chỉ hiện khi đã tự
dọn và thử lại lần hai mà vẫn thiếu).

## Nguyên nhân

1. **Mô hình đòi 555 MB một lúc.** v164 đã đo con số này và coi là đặc tính của mô hình, chỉ dọn phần xung quanh. Trong đó:
   ma trận 4096 × 8192 mở ra số thực đã 134 MB; các bản đồ 512 px (mỗi tấm 32–128 MB) nằm trong máy cùng lúc.
2. **Tệp mô hình 86 MB** nằm nguyên trong JavaScript, cộng rác chưa dọn của mỗi lượt đọc.
3. **Nhận diện chạy nền** (tóc, tư thế) có thể mở lại ngay trong lúc mô hình đang chạy.
4. ONNX Runtime xin đặt trước 4 GB địa chỉ cho mỗi worker. Có báo cáo Safari trên iPhone từ chối vùng nhớ chia sẻ có mức tối đa
   lớn (WebKit 255103). Chưa kiểm được trên máy thật, nên phần này chỉ là phòng ngừa.

## Sửa

- `scripts/models/split-gfpgan.py` cắt đồ thị thành 11 khúc nối nhau, ghi vào `dist/vendor/face-ai/stages.json` (131 KB). Khúc chỉ
  ghi vị trí của số trong tệp mô hình cũ: **máy đã tải rồi không phải tải lại 86 MB**.
- Khúc 128, 256, 512 px chạy từng dải ngang, chừa 4 hàng lề nên chỗ nối không thấy được. Ma trận lớn nhân từng 4 MB.
- Mảng nhớ nào dùng xong thì trả ngay (`ArrayBuffer.transfer`), không đợi trình duyệt dọn.
- `RayVision.hold()`: nhận diện chạy nền đợi tới khi AI làm nét mặt xong rồi chạy tiếp.
- `ort-memory.js`: ba worker AI chỉ xin mức bộ nhớ mô hình cần (512, 512, 1024 MB).
- Dòng trạng thái có phần trăm.

## Số đo

| | v259 | v260 |
| --- | --- | --- |
| WASM đỉnh, một mặt (Node, ORT 1.23.2) | 555 MB | 81 MB |
| Trang WebKitGTK 2.52 phình thêm, một mặt | 721 MB | 308–314 MB |
| Trang WebKitGTK phình thêm, hai mặt | chưa đo | 330 MB |
| Thời gian một mặt, WebKitGTK | 25 giây | 27–29 giây |

Khoảng 230 MB còn lại ngoài WASM là mã máy do trình duyệt dịch, các bản đồ đang dùng thật và phần bộ nhớ trình duyệt giữ để dùng lại.

## Ảnh không đổi

- Đầu ra mô hình trên ảnh thử: lệch lớn nhất 0,0000046 (thang −1…1); 13 trong 786.432 giá trị khác đúng một mức 8 bit.
- Lớp "Nét mặt AI" tính từ đó (`detail`) giống từng byte với bản cũ trên ảnh thử.
- Lớp đã lưu từ trước không tính lại, nên vẽ ra như cũ.

Phép thử: `test/face-ai-memory-v260.test.cjs`, `test/face-ai.test.cjs` (đặt `RAY_FACE_AI_MODEL_TEST=1` để chạy mô hình thật).
Chưa thử trên iPhone thật.
