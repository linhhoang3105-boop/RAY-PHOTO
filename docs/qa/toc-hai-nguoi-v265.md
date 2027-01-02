# v265 · Nhuộm tóc nhận đủ hai người

Người dùng báo: "tóc cũng k nhận diện 2 người" (cùng ảnh hai người chụp nghiêng của v263).

## Lỗi

v263 chỉ sửa trong Makeup. Nhuộm tóc dùng lượt dò mặt chung của RAY, lượt này chỉ nhìn cả ảnh một lần nên sót người nghiêng đầu, đeo kính màu:

1. Danh sách chỉ có "Người 1", không chọn riêng được người thứ hai.
2. Người không có mặt thì không được quét kỹ tóc, nên tóc trên đầu người bên trái không ăn màu, chỉ khúc đuôi tóc ăn màu theo người bên phải.

## Sửa (`dist/darkroom/beauty-runtime.js`, `vision-hub.js`)

- `faceSpots()`: mô hình tìm mặt nhẹ (0,2 MB, tệp Makeup đang dùng) chỉ chỗ có mặt trước khi mở mô hình đặt mốc; vẫn một lúc một mô hình.
- `missedFaces()`: chỗ nào chưa có mốc thì cắt riêng, phóng to rồi đặt mốc lại, thử tối đa ba cỡ khung (mặt bị mép ảnh cắt mất nửa cần cỡ khác).
- `keepRealFaces()`: mặt tìm thêm phải có da trong viền (từ 45% trên bản đồ cả ảnh, hoặc từ 30% khi soi gần), không thì bỏ.
- Mặt tìm thêm được đưa vào trước lượt quét kỹ tóc, nên mỗi người có vùng tóc riêng.
- Tab Nhuộm tóc bỏ hai câu "da và tóc đang giới hạn quanh từng khuôn mặt": ở tab này tóc vẫn ăn tới ngọn, câu đó sai và đẩy danh sách người xuống.

Vì sửa ở lượt dò chung nên Chân mày, AI Cứu sáng, Blur (điểm đặt vòng tròn) cũng nhận đủ người; Makeup mở nhanh hơn vì khỏi phải tìm lại.

## Đã thử

- Ảnh của người dùng trong app thật (khổ iPhone, bản đầy đủ và rút gọn): trước 1 người, sau 2 người. Nhuộm từng người: tóc người kia và nền không đổi; "áp dụng cho tất cả" ăn cả hai. Uốn, phồng, nối tóc cũng theo từng người.
- Ảnh cắt còn nửa mặt người bên trái: cũng ra 2 người.
- 82 ảnh thật (không lưu trong kho mã), so từng bản đồ tóc, da, người: 80 ảnh giống hệt v264; 2 ảnh thêm đúng một mặt thật; không mất ai, không nhận nhầm.
- Thời gian trên máy thử: thêm khoảng 0,1 giây; ảnh có người bị sót thêm 0,5 đến 1,1 giây.
- Makeup trên ảnh này: điểm mặt lệch dưới 1% bề rộng mặt so với v264. AI Cứu sáng: ảnh ra gần như không đổi.
- Bản nháp cũ lưu sẵn người và vùng tóc nên mở lại như lúc lưu.
- `test/toc-hai-nguoi-v265.test.cjs`.

## Giới hạn

- Tóc nâu đỏ có phần đen tuyền ở gần ngọn: luật chừa vải đen của v258 vẫn để lại vài mảng đen chưa ăn màu, như trước.
- Nối tóc cho người giơ tay che trước tóc có thể để lại vệt nhỏ ở cổ tay.
- Chưa thử trên iPhone thật.
