# v210 – Xóa người: khoanh đúng người, vẽ lại nền bằng chi tiết thật của ảnh

Tất cả chạy trên máy người dùng, không gọi API.

## Lỗi thấy trên ảnh thật

| Lỗi (v209) | Nguyên nhân |
|---|---|
| Nền vá mờ như màu nước, lộ mảng | Mô hình LaMa vẽ ở 512 px rồi phóng to |
| Khách quay lưng, người chỉ thấy chân, người đi xe không được thấy | Bộ dò tư thế cần thấy mặt và thân |
| Hai người đứng sát bị chia lẫn áo, váy | Chia theo khớp gần nhất |
| Tường ghế bị tính là áo; ống quần sau bụi hoa bị bỏ sót | Chỉ tin một mô hình |
| Xe đạp, túi, bó hoa ở lại một mình | Chỉ xóa đúng phần người |
| Mẩu khăn tối bị chép ra nền | Vùng chọn thủng lỗ ở giữa người |

## Cách làm

1. **Tìm người**: EfficientDet-Lite2 (Google, Apache 2.0, 7,5 MB, tải khi dùng lần đầu) dò trên cả ảnh và bốn khung gần. Nếu không có mô hình này, RAY quay về cách dò tư thế cũ.
2. **Khoanh viền**: mỗi người được tách riêng trong khung của mình, rồi mô hình chạm vật kiểm lại. Chỗ hai mô hình cùng bác thì bỏ, chỗ mô hình chạm vật thấy rõ thì thêm.
3. **Đồ đi kèm**: xe đang đạp, túi đeo, ô… được xóa cùng người. Khe hẹp giữa hai người cùng bị xóa cũng được xóa.
4. **Lỗ nhỏ nằm kín trong người** được lấp. Chỗ người dùng tự tẩy thì giữ.
5. **Vẽ lại nền** (`remove-synth.js`): LaMa quyết định sau lưng người có gì; bước này tìm cỏ, đá, sóng, lá thật trong chính ảnh để phủ lên, từ cỡ nhỏ đến cỡ gốc. Không chép từ người được giữ, từ mép sát người bị xóa, hay từ đốm bụi lẻ loi. Bước này áp dụng cho cả "Vá nền nhanh".

## Kết quả đo

- Chín ảnh của người dùng (cỏ, đồi hồng, hoa, vách đá, hồ, sân gạch) và hai ảnh phóng lên 12 MP: chạy hết, không lỗi trang.
- Vẽ lại nền: 1,4–4,2 giây mỗi ảnh. Cả lượt xóa khoảng 20–25 giây trên máy thử không có card đồ họa; phần lớn là LaMa.
- Tìm người: 2–6 giây (trước đây khoảng 1–2 giây).

## Còn giới hạn

- **Bóng đổ** của người trên nền sáng không tự mất. Chạm AI vào bóng có thể lấy cả vệt nắng; dùng bút tô phủ bóng rồi bấm ✓.
- Vùng bị che quá lớn (người chiếm hơn nửa ảnh) thì nền là phần máy đoán.
- Bản HTML mở ngoại tuyến không kèm mô hình dò mới; nó dùng cách tìm người cũ.

Test: `test/remove-synth.test.cjs`.
