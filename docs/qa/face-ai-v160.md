# v160: "Làm nét mặt AI" — lớp tuỳ chọn, AI chạy trên máy

Bản trước: `b2f86b0` (v159). Ảnh của người dùng và kết quả thử nằm ngoài repository.

## Yêu cầu

- Mặt nhỏ hoặc tối (ví dụ ảnh hoàng hôn ngược sáng) sau khi cứu sáng vẫn mờ:
  - JPEG gốc chỉ còn 4–7 mức xám ở vùng mắt;
  - cứu sáng không tạo ra được chi tiết đã mất.
- Người dùng chọn phương án B: dùng AI tạo lại chi tiết khuôn mặt, với điều kiện:
  - không mất phí, không gửi ảnh đi, dùng được khi không có mạng;
  - là **một lớp riêng**, tắt/xoá được, không đổi bộ máy Màu, Makeup hay Cứu sáng;
  - giữ ánh sáng và màu của RAY, chỉ lấy phần nét từ AI.
- Quy định "không dùng AI tạo sinh" trong đặc tả cứu sáng chỉ được nới cho lớp này: lớp tắt cho đến khi người dùng bấm.

## Dùng thế nào

1. Mở **AI Composer** → nhóm **Khuôn mặt** (ngay dưới hàng **Cứu sáng**) → **✦ Làm nét mặt AI**.
2. Lần đầu có hộp xác nhận:
   - tải 86 MB một lần (nên dùng Wi‑Fi);
   - chạy trên máy, không gửi ảnh;
   - chi tiết do AI đoán, có thể hơi khác người thật.
3. Mỗi khuôn mặt mất khoảng 10–40 giây (máy thử: 15 giây). Có dòng trạng thái theo từng bước.
4. Kết quả là lớp **AI · Nét mặt AI**:
   - nằm trước lớp **Tông phim tối ấm** (nếu có), nên hạt và tông phim vẫn phủ lên mặt;
   - thanh **Độ nét mặt AI** (0–100 %) giảm dần tác dụng;
   - ẩn lớp để so, bỏ lớp để xoá hẳn; Hoàn tác một lần cũng gỡ lớp.
5. Bấm **Làm nét mặt AI lại** sẽ thay lớp cũ, không chồng thêm lớp.

## Cách làm

### 1. Tìm và căn mặt (`face-ai.js`, `face-ai-core.js`)

- Dùng nhận diện chung của RAY, rồi bước tìm mặt nhỏ/tối có sẵn của cứu sáng (`RayRecoveryRecognition.complete`).
- Dò lại mốc mặt trên ảnh phóng to quanh từng mặt (ảnh tổng quan ≤512 px lệch vài điểm ảnh với mặt nhỏ).
- 5 điểm (hai tâm mắt, chóp mũi, hai khoé miệng) → phép đồng dạng (xoay, co giãn đều, dời; không lật) về khung 512 × 512 chuẩn FFHQ.
- Mặt đã đủ lớn (khung ≥1100 px ảnh gốc) được bỏ qua; mặt 640–1100 px nhận tác dụng giảm dần. Tối đa 4 mặt.
- Chuẩn sáng trước khi vào mô hình: nhân sáng tuyến tính để trung vị độ sáng mặt về khoảng xám giữa (hệ số 0,7–24). Chỉ để mô hình "nhìn" được; không đổi ảnh.

### 2. Mô hình (`face-ai-worker.js`, `face-ai-runtime.js`, `dist/vendor/face-ai/`)

- GFPGAN v1.4, bản ONNX 512 × 512; trọng số lớn lưu INT8 theo từng kênh, `DequantizeLinear` mở lại thành float32 trước khi dùng (`scripts/models/compress-gfpgan.py`). Khác bản gốc 55 dB PSNR.
- 6 phần, tổng 85 541 668 byte; mỗi phần và cả tệp đều kiểm SHA-256. Phần hỏng trong bộ nhớ máy bị bỏ và tải lại.
- Lưu trong Cache Storage `ray-face-ai-gfpgan-1.4-int8w-v1`. Service worker không chép các phần này vào bộ nhớ ứng dụng (tránh giữ 2 bản).
- ONNX Runtime Web 1.23.2 dùng chung với Xoá người (`vendor/inpaint/`), WASM 1 luồng (GitHub Pages không có COOP/COEP).
- Mỗi lần chạy một worker; xong là đóng, giải phóng mô hình và bộ nhớ WASM (thêm khoảng 700 MB lúc cao nhất trên máy thử).

### 3. Chỉ lấy phần nét (`detail`, `render`)

- Từ kết quả AI: lấy log2 độ sáng, trừ bản làm mờ Gauss σ = 24 px (khung chuẩn) → **tần số cao của độ sáng**: mắt, mày, mũi, môi, kết cấu da.
- Lưu thành bản đồ INT8 ở độ phân giải thật của mặt (96–512 px, khoảng 80 KB/mặt), trong lớp. Không lưu ảnh mặt do AI vẽ.
- Khi dựng ảnh (xem trước và xuất cỡ đầy đủ): trong viền mặt mềm (36 mốc Face Mesh, nới 4 %, viền mờ), thay tần số cao độ sáng của ảnh bên dưới bằng của AI.
- Chỉ nhân độ sáng tuyến tính (giới hạn ±2,5 EV), không đổi tỉ lệ màu: màu da, ánh nắng, tông phim vẫn là của các lớp RAY. Mảng khối JPEG trên mặt cũng mất vì phần nét cũ được thay.
- AI trả mặt lệch hình dạng (tương quan cấu trúc thô < 0,5) thì bỏ mặt đó.

### 4. An toàn

- Cắt, xoay, lật ảnh sau khi làm nét: lớp tự đứng yên (không vẽ lệch chỗ); đưa ảnh về khung cũ thì hoạt động lại. Muốn dùng với khung mới thì bấm làm lại.
- Mở ảnh khác hoặc xoay/cắt trong lúc AI đang chạy: kết quả bị bỏ, có báo.
- Dữ liệu lớp hỏng hoặc sai phiên bản: lớp đứng yên, ảnh không lỗi.
- Công thức AI Composer và "Màu của tôi" không mang bản đồ mặt sang ảnh khác.

## Kiểm tra

- `test/face-ai.test.cjs` (dữ liệu tổng hợp, không dùng ảnh người dùng):
  - căn mặt khôi phục đúng phép đồng dạng, có/không có mốc mống mắt;
  - chuẩn sáng, bản đồ nét, mã hoá base64, kiểm tra dữ liệu lớp;
  - dựng chỉ đổi trong khung mặt, giữ tỉ lệ màu, xem trước ½ khớp bản đầy đủ, khung khác tỉ lệ thì đứng yên;
  - lớp bật/tắt/xoá, giới hạn thanh độ nét, không thuộc nhóm hiệu ứng theo điểm;
  - tệp mô hình khớp danh sách và SHA-256; tải lại từ bộ nhớ máy, bỏ phần hỏng, từ chối phần bị sửa;
  - `RAY_FACE_AI_MODEL_TEST=1`: chạy mô hình thật trên WASM (18 giây, tương quan 0,99 trên mặt tổng hợp).
- Thử trong trình duyệt giả lập iPhone 13 với 4 ảnh của người dùng (không đưa vào repository):
  - ảnh hoàng hôn ngược sáng sau "Flash phim tối ấm": 18 giây, mắt, mũi, môi hiện rõ, màu và ánh sáng giữ nguyên;
  - 3 ảnh khác sau "AI tự cứu sáng": 17–19 giây mỗi ảnh;
  - hoàn tác/làm lại, xoay rồi xoay lại, chạy lần 2 không tải lại và không hỏi lại.

## Giới hạn

- Chưa thử trên iPhone thật: thời gian và bộ nhớ có thể khác; máy ít RAM có thể báo thiếu bộ nhớ.
- Mặt nghiêng mạnh, che nhiều (tay, kính râm) hoặc quá nhỏ (khoảng cách hai mắt <10 px) có thể bị bỏ qua.
- Chi tiết là AI đoán theo dữ liệu huấn luyện, không phải chi tiết thật của ảnh.
- Giấy phép: GFPGAN theo Apache-2.0, **trừ** các phần bên thứ ba ghi trong `GFPGAN-LICENSE.txt` (StyleGAN2 theo giấy phép NVIDIA, DFDNet theo CC BY-NC-SA 4.0 — không thương mại). Dùng cá nhân, miễn phí thì được; trước khi bán hay dùng thương mại cần xem lại các điều khoản này.
