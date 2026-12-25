# v238 – Xóa người: chạm là xóa

Yêu cầu: phần xóa người làm được như Dọn dẹp trên iPhone.

## Cách dùng

Mở **Xóa người** là app tự tìm người. Người (và xe) phía sau sáng lên; người chính không sáng và được giữ.

| Thao tác | Kết quả |
|---|---|
| Chạm vào người đang sáng | Mất luôn, không cần ✓. Người đứng dính nhau thì đi cùng nhau |
| **Xóa hết người phía sau (n)** | Dọn cả lượt |
| Chạm, khoanh hoặc tô lên vật | AI khoanh vật đó rồi xóa; không nhận ra vật thì xóa đúng phần đã khoanh, đã tô |
| Chạm vào người chính | Hỏi lại; chạm lần hai mới xóa |
| ↶ / Đặt lại | Lấy lại từng bước / lấy lại hết |
| Vẽ lại chỗ vừa xóa, Kỹ (lâu hơn) | Vẽ nền kiểu khác / dùng cỡ mô hình lớn |

Chạm tiếp khi đang dọn thì xếp hàng. Bộ công cụ cũ còn nguyên ở **Tự chọn vùng**.

## Bên trong

- `remove-clean.js`: lớp phủ, hàng đợi, chạm/khoanh/tô. `remove-editor.js` mở cổng `RayRemove.clean`; một lần xóa là một bước Quay lại
  (`eraseNow`).
- `remove-ai.js` `people(…,{wide:true})`: soi thêm sáu khung, nhận người ngồi xe máy, người nhỏ phía sau.
- `remove-selection-core.js`: `splitCast` (chính/phía sau), `clusters` (ai dính ai), `chooseRimmed` (viền xóa theo cỡ từng người, trước đây
  theo cỡ cả nhóm nên cạo mất cột đèn cạnh chân).
- `inpaint-runtime.js` `resize`: viết lại các hằng số theo cỡ của LaMa 512 thành 256, không phải tải thêm tệp. `RayInpaint.quick` giữ mô hình
  giữa hai lần chạm; nhả khi rời tab, khi lưu, khi trang ẩn, và ngay sau mỗi lượt trên máy ít bộ nhớ.
- `remove-synth.js` (bước chép chất liệu thật của ảnh vào chỗ trống), sửa cho mọi cách xóa:
  - lệch sáng tối cả mảng bị trừ điểm nhẹ, sai màu hay sai vân bị trừ nặng;
  - ưu tiên chất liệu cùng độ cao trong ảnh; mẫu gồ ghề hơn chỗ cần vá bị trừ nặng hơn;
  - độ gồ ghề của chỗ cần vá lấy theo phần phẳng nhất quanh đó, nên cái bánh xe bên cạnh không làm mặt đường bị coi là gồ ghề;
  - mô hình vẽ sai tông (đường trắng bệch vì áo trắng cạnh đó) thì kéo về tông quanh chỗ trống.

Nháp cũ không đổi: các bản vá đã lưu giữ sẵn điểm ảnh, không vẽ lại.

## Đã đo

Sáu ảnh thật, dán thêm một người lạ rồi xóa, so với nền thật (độ lệch màu trung bình, càng nhỏ càng tốt):

| Ảnh | Trước | v238 |
|---|---|---|
| Sông Hội An | 19,5 | 20,3 |
| Phố, xe đen sát người | 28,1 | 31,5 |
| Đường Hà Giang | 11,6 | 8,7 |
| Cối xay, bụi hoa | 9,6 | 10,1 |
| Biển mây | 7,2 | 6,6 |
| Sông đêm | 11,2 | 11,5 |

Đường phố và biển mây tốt lên; bốn ảnh kia kém đi chút ít, nhiều nhất là ảnh có xe đen đậu sát người (đằng nào AI cũng phải đoán cả cái
xe). Nhìn bằng mắt thì ảnh đường phố hết mảnh nhà rơi xuống mặt đường, các ảnh kia gần như không khác.

Trên máy thử (trình duyệt giả lập iPhone 13, chạy hai ba phiên cùng lúc): tìm người 9–15 giây, mỗi lần xóa 10–13 giây. Cỡ 512 cũ mất
23–29 giây.

## Còn hạn chế

- Chưa thử trên iPhone thật. Chậm hơn Dọn dẹp của Apple vì trang web không dùng được chip AI của máy.
- Bóng của người trên đất còn lại, phải chạm hoặc tô thêm.
- Người che gần hết một vật (xe đậu sát sau lưng) thì phần bị che là do AI đoán.
- Bản một tệp mở từ máy (`file:`) không có phần này, vẫn dùng công cụ cũ.
