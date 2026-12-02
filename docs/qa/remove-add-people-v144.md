# Xóa người và Thêm người — v144

## Phản hồi

"Kiểm tra và sửa toàn diện những lỗi trong xóa người và thêm người: xóa người hồi phục ảnh chi tiết bằng AI chưa tốt, thêm người thì còn lộ."

Thử trên ảnh của bạn:

- Cối xay gió: xóa người đàn ông giữa ruộng hoa.
- Vách đá: xóa cô gái ngồi trên đá.
- Thêm cô gái ảnh đường phố vào ảnh vách đá.

## Xóa người: vì sao vùng tái tạo bị nhòe

1. **AI chạy trên ảnh đã thu nhỏ.**
   - Cả ảnh bị thu về 960 px (chế độ Nhẹ: 640) trước khi gửi cho LaMa.
   - LaMa lại chạy ở 512 px, rồi kết quả bị phóng ngược lên ảnh gốc 4–6 lần. Vùng xóa thành một mảng mờ, mất thớ cỏ, lá, hạt ảnh.
2. **Khung nhìn của AI quá hẹp.**
   - Khung chỉ rộng 1,4 lần vùng xóa, nên vùng xóa chiếm gần nửa khung.
   - Với người to, AI không thấy đủ cảnh xung quanh để nối đường chân trời, bờ sông, luống hoa, nên trả về mảng lốm đốm màu.
3. **Mép vùng tái tạo cứng theo từng ô ảnh thu nhỏ**, nên lộ răng cưa khi phóng lên.

## Xóa người: sửa

- **Khung AI lấy thẳng từ ảnh gốc** (`remove-core.js` `aiCrop`, `cropMasks`, `liftResult`; `remove-editor.js` `aiRepair`):
  - Khung rộng ~2,9 lần vùng xóa, ít nhất 512 px gốc, tối đa 1024 px gửi cho AI.
  - Vật nhỏ: AI làm việc ở đúng độ nét gốc, không phóng.
  - Người to: AI thấy đủ cảnh xung quanh để nối cấu trúc.
  - Vùng xóa, vùng giữ (xanh) và người khác được lấy mẫu lại cho từng điểm của khung.
  - Ảnh nhỏ (≤ 1024 px) vẫn dùng cả ảnh như cũ, chỉ nới khung nhìn của AI.
  - LaMa được cho ngữ cảnh rộng hơn (`inpaint-core.js`: hệ số khung 1,2–4, mặc định 1,4 như cũ).
- **Bù chi tiết thật của nền** (`remove-core.js` `restoreDetail`, `remove-editor.js` `withDetail`). Chạy khi AI phải phóng ≥ 1,25 lần:
  - Độ sáng của AI giữ nguyên.
  - Sắc màu lấy theo bản làm mờ, bỏ đốm màu của mô hình.
  - Từng ô nhỏ trong vùng xóa nhận chi tiết mịn (ảnh − bản làm mờ) của ô nền thật quanh đó có màu giống nhất và ở gần nhất, đắp chồng mềm. Đó là thớ cỏ, lá, hạt ảnh của chính tấm ảnh.
  - Không lấy ô có cạnh mạnh hoặc chi tiết gắt (mép ván, lan can, chữ), nên không chép sọc vào cỏ.
  - Chọn ngẫu nhiên trong vài ô nguồn tốt nhất, ô đã dùng bị tính thêm chi phí. Bản đầu dùng lại một ô đá ở mép dưới ảnh vách núi gần 90 lần, thành vân dệt sọc đều; nay mỗi ô dùng tối đa vài lần.
  - Nền không giống màu thì đắp ít chi tiết.
  - Chỉ chạm vào điểm thuộc vùng xóa. Nền gốc ngoài vùng xóa giữ nguyên từng byte.
  - Tái tạo lại cho kết quả khác (hạt giống mới).
- **Mép vùng tái tạo mềm** theo nội suy khi khung AI lấy từ ảnh gốc (`materialize`, `softEdge`).

## Thêm người: vì sao "lộ"

1. Người tách từ ảnh khác mang theo ánh sáng, ám màu, độ tương phản và hạt ảnh của ảnh đó: sáng rực, sắc nét giữa cảnh núi mù.
2. Mép mềm (tóc, tay áo) còn dính màu nền cũ, thành viền sẫm/sáng quanh người.
3. Người bị mép ảnh gốc cắt ngang (chân váy) thành một đường cắt thẳng.

## Thêm người: sửa (`people-harmony.js`, mới)

- **Mép sạch** (`cleanEdges`, dùng khi tách người; nhãn dán không đổi):
  - Màu bên trong người lan ra mép mềm, thay cho màu nền cũ.
  - Phần gần trong suốt (thường là nền cũ còn sót) mờ hẳn đi; tóc mảnh ở giữa được giữ.
  - Chỗ người bị mép ảnh gốc cắt ngang được làm mờ dần.
- **Hòa với ảnh** (`measure`, `plan`, `apply`, gọi từ `compose-editor.js` mỗi lần dựng):
  - Đo nền quanh chỗ đặt người: độ sáng, ám màu ánh sáng, hạt ảnh.
  - Đo toàn ảnh: điểm đen, độ tương phản, độ rực. Người thường đứng ở tiền cảnh, nên không bị sương của núi xa phía sau phủ lên.
  - Kéo người một phần về phía cảnh: sáng tối (±0,12), tương phản (0,8–1,1), nâng đen theo sương, ám màu (±0,025), độ rực (0,75–1,1), thêm hạt bằng hạt của cảnh.
  - Mặc định 65%, nên người vẫn giữ sắc riêng.
  - Thanh mới **Hòa với ảnh** trong bảng người ghép (0 = tắt). Giá trị lưu cùng lớp người: hoàn tác, nháp, lưu ảnh đều giữ.
  - Ảnh nền không đổi. Kết quả được nhớ theo vị trí và cỡ, nên kéo người không phải tính lại khi nền quanh đó giống nhau.

## Kết quả trên ảnh của bạn

| Ảnh | v143 | v144 |
|---|---|---|
| Cối xay gió, xóa người | Mảng tím lốm đốm, mép răng cưa | Luống hoa và cỏ nối tiếp, có thớ cỏ, mép mềm |
| Vách đá, xóa cô gái | Mảng mờ | Thung lũng và dòng sông được nối; chỗ đá còn chưa hoàn hảo |
| Thêm cô gái vào ảnh vách đá | Sáng rực, viền sẫm quanh áo len, chân váy cắt thẳng | Tối và mù theo cảnh, viền sạch, chân váy mờ dần |

## Còn hạn chế

- AI chọn người có thể sót phần chân bị hoa che. Dùng "AI thêm phần sót" hoặc tô thêm trước khi xóa.
- Vùng đá có cấu trúc lớn (vách, khe) vẫn có thể lệch; Tái tạo lại cho phương án khác.
- Chưa có bóng đổ dưới chân người ghép.
- Chưa thử trên iPhone thật. Khung AI 1024 px nặng hơn khung cũ một chút.

## Kiểm chứng

- `test/remove-detail.test.cjs`:
  - Khung AI lấy từ ảnh gốc, rộng ≥ 2,5 lần vùng xóa, không tràn mép; vật nhỏ không phóng.
  - Mặt nạ được lấy mẫu lại đúng; kết quả đặt đúng chỗ và ghi đúng hệ số phóng.
  - Bù chi tiết: vùng xóa có thớ trở lại, độ sáng của AI giữ, điểm ngoài vùng xóa không đổi, nền nguồn không bị sửa, cùng hạt giống cho cùng kết quả.
  - Chi tiết lấy từ nhiều ô nguồn khác nhau, không lặp một ô trùng màu nhất thành sọc.
  - Mép mềm chỉ khi khung lấy từ ảnh gốc.
- `test/people-harmony.test.cjs`:
  - Mép mềm bỏ màu nền cũ, không dày thêm; đường cắt mép ảnh mờ dần; thân người không đổi.
  - Người sáng sạch được kéo về phía cảnh mù tối trong giới hạn an toàn, vẫn giữ tương phản riêng.
  - Điểm trong suốt không đổi; cùng hạt giống cho cùng hạt ảnh.
  - Điểm đen lấy theo toàn ảnh.
- Trình duyệt thử (luồng app thật, mô hình LaMa thật): ba ảnh trên.
- Toàn bộ `npm test`.
