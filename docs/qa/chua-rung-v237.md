# v237 – Chữa rung, người bị nhòe, và phần nhắc cháy sáng

Ba yêu cầu: xem phần nhắc ảnh quá sáng có chạy không; phần tự làm nét mặt mờ bị hỏng trên hai ảnh đêm; hoàn thiện cả chữa rung.

## 1. Nhắc cháy sáng

Có chạy, nhưng hở ba chỗ:

| Hở | Vì sao | Nay |
|---|---|---|
| Dùng màu phim rồi kéo sáng quá tay mà không nhắc | Phim nhuộm vùng trắng ngả vàng nên không kênh nào chạm 250 | Đo thêm bên dưới lớp màu phim: phần sáng do tay kéo đã cháy chưa |
| Mặt cháy vì đèn mặt thì "Tự chỉnh" kéo tối cả ảnh | Chỉ có một cách chữa cho mọi nguyên nhân | Bớt đúng đèn chiếu mặt trước, nền giữ nguyên |
| Trong bảng AI Cứu sáng không thấy thanh nhắc | Bảng che mất | Thanh nhắc hiện trong bảng |

Lớp "Chống cháy sáng" lưu từ trước (`rayGuard:1`) vẫn tính theo cách cũ nên nháp mở lại giống hệt; bấm "Tự chỉnh" lần nữa thì
sang cách mới (`rayGuard:2`).

## 2. Người bị nhòe, cảnh sau lưng nét

Ba lỗi trên ảnh đêm có người cử động:

1. Phần tự làm nét không chạy: độ mờ đo trên cả khung, nhà cửa nét căng đánh lừa. Nay soi riêng từng khuôn mặt
   (`RayAILightRecovery.figureFocus`), kết quả nằm trong `focus.figure {soft, sigma}`.
2. AI Cứu sáng vẽ vệt trắng lên tóc nhòe: đèn tóc đi tìm sợi để đánh bóng mà tóc đã không còn sợi. Tóc càng nhòe thì đèn tóc càng giảm.
3. Bấm làm nét mặt thì mất một mắt: khuôn dán theo viền khuôn mặt, mặt quay nghiêng thì viền cắt ngang mắt. Nay khuôn là viền
   NGƯỜI (mặt, tóc, cổ), và viền mặt nới ra để ôm trọn mắt, khóe môi.

Cách làm: cắt vùng có người đưa cho mô hình cứu nét, chỉ người được làm nét, ngoài viền người giữ nguyên từng điểm ảnh
(`AI · Làm nét người`). Bản web có thêm lớp mặt phiên bản 4 (`RayFaceAICore.redraw`): giữ ánh sáng của ảnh, chỉ thêm nét, và
không vẽ gì vượt khỏi khoảng sáng tối vốn có quanh điểm đó. Bản cửa hàng không có mô hình mặt nên dừng ở "Làm nét người".

## 3. Rung máy (cả khung nhòe)

- Dò vệt rung bằng nét mảnh: rung làm mọi đường mảnh nằm ngang vệt rộng ra, còn đường dọc theo vệt vẫn mảnh
  (`focusMeasure().streak`). Phép đo cạnh cũ bỏ sót một phần tư số ảnh rung.
- Chỉ gỡ vệt rung, không gỡ thêm lệch nét cùng lúc: gỡ cả hai để lại một đường kép dọc cánh tay, ngón tay.
- Số đo mới chỉ dùng để mời và để AI Cứu sáng quyết định. Kế hoạch dựng ảnh của màu phim (`film-rescue.js`) không đổi.

## 4. Đặt ở đâu

| Ở đâu | Có gì |
|---|---|
| Bản 25 màu: vừa mở ảnh nhòe hoặc rung, tab Bộ lọc | Dòng dưới ảnh: "Người bị nhòe" hoặc "Ảnh bị mờ, rung" kèm nút "✦ Chữa rung, làm nét". Ảnh nét thì không hiện |
| AI Cứu sáng | Chọn kiểu cứu sáng là tự chữa. Tắt được bằng ô "Tự chữa rung, làm nét mặt mờ khi chọn kiểu Cứu sáng" |
| AI Cứu sáng, ngay dưới hàng nút đèn | Nhóm "Chữa rung, làm nét": nút bấm tay và thanh kéo mức |

Bấm ngay khi vừa mở ảnh: tìm người trước rồi mới tìm mặt. Trước đó mặt nhỏ bị báo là không có mặt.

## Đã thử

- Hai ảnh đêm của người dùng: một chạm, đủ hai mắt, tóc không vệt trắng, nền không đổi.
- Bốn ảnh nhòe thật khác: cả bốn tự chạy.
- 33 ảnh nét: không ảnh nào bị báo rung. 396 bản làm nhòe giả (rung 5, 9, 14 điểm trên khung 1280): bắt được 372, trước đây 309.
- Xoay, xoay lại, hoàn tác, làm lại, lưu cỡ đầy đủ, mở lại nháp: lớp đi theo ảnh, mở lại lệch 0.
- Ảnh nét chọn màu phim và AI Cứu sáng: giống v236 từng điểm ảnh (4 ảnh, 4 kiểu). Nháp lưu từ v236 mở lại giống như mở bằng v236.
- Kiểm thử: `test/blur-repair-v237.test.cjs`, `test/exposure-guard-v227.test.cjs`.

## Giới hạn

- AI đoán chi tiết từ phần còn lại trong ảnh. Nhòe quá nặng thì chỉ rõ hơn, không thành ảnh nét.
- Lần đầu làm nét mặt trên web phải tải mô hình 86 MB (có hỏi trước).
- Thử trên trình duyệt giả lập iPhone, chưa thử trên máy iPhone thật.
