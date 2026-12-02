# Bắt màu ảnh mẫu: chép cả ánh sáng, kéo đổi hướng như hiệu ứng Nắng — v150

## Yêu cầu

"Tôi muốn copy hiệu ứng ảnh, copy cả hiệu ứng ánh sáng của ảnh, cho phép thay đổi ánh sáng chiếu đến khi ấn nút (như thay đổi ở hiệu ứng nắng)."

## Dùng thế nào

1. Tab **Bộ lọc** → **Ảnh mẫu** → **＋ Bắt màu** → chọn ảnh mẫu.
2. Trong hộp "Lấy màu từ ảnh này" có ô **Chép cả ánh sáng của ảnh mẫu** (mặc định bật; máy nhớ lựa chọn). Ngay dưới là kết quả đo, ví dụ:
   - "Thấy: Nắng ấm từ trên trái."
   - "Ảnh mẫu không có nguồn sáng rõ (nắng, ngược sáng): chỉ chép màu."
3. **Bắt màu** → ảnh nhận màu của ảnh mẫu, và nếu ảnh mẫu có nguồn sáng thì thêm một lớp **Nắng** ở đúng hướng đó, đúng độ tỏa và màu ánh sáng.
4. Trên dải Ảnh mẫu hiện ô **☀ Đổi ánh sáng**. Bấm vào là mở bộ chỉnh Nắng, hiện tay chỉnh trên ảnh:
   - Chạm hoặc kéo chấm sáng để đổi hướng nắng chiếu tới.
   - Kéo tay chỉnh để đổi cỡ, độ dẹt; xoay.
   - "Cường độ nắng", "Kích cỡ nắng", độ rực màu nắng, bốn góc cố định… như hiệu ứng Nắng sẵn có.
5. **Cường độ tổng** co/giãn cả màu và nắng chép từ ảnh mẫu. Hoàn tác / làm lại, nháp giữ đúng vị trí nắng.

## Đo ánh sáng (`color-match-core.js`)

- **`measureLight`:**
  - Trường độ sáng 40 ô theo cạnh dài, làm mờ mạnh.
  - Đỉnh sáng phải nổi hơn hẳn phần mép ảnh cùng phía ở xa nó, nên trời sáng đều khắp mép trên không bị coi là nguồn sáng.
  - Nguồn sáng ở phía dưới (thường là mặt đường, cỏ được nắng chiếu) cần nổi rõ hơn nhiều mới tính.
  - Trả về: vị trí (sát mép khi nguồn sáng ở ngoài khung), độ tỏa (đo trên trường ít mờ), cường độ, màu ánh sáng (OKLab quanh đỉnh so với cả ảnh), độ tin.
- **`lightParams`:** chuyển thành thông số Nắng của RAY:
  - `nang` 0,05–0,45, `nangSize` 0,22–1,1.
  - `nangSat` 0,1–1,7: ánh sáng lạnh/trắng thì gần trắng, nắng vàng thì rực.
  - `nangManual` bật, vị trí `NK`.
- **`describeLight`:** mô tả bằng lời, ví dụ "Nắng ấm từ trên trái", "Ánh sáng trắng từ phía trên".
- `match` trả thêm `light` và `lightText`.

## Thử trên ảnh của bạn (trình duyệt giả lập iPhone 13)

| Ảnh mẫu | Đo được | Ảnh đang sửa | Kết quả |
|---|---|---|---|
| Cối xay gió ngược nắng | Ánh sáng lạnh từ trên trái (nắng sau cối xay) | Vách đá | Quầng sáng nhẹ từ trên trái; bấm ☀ rồi chạm góc phải trên → nắng chuyển sang phải |
| Cô gái đường rừng (ảnh phim sáng) | Ánh sáng trắng từ trên phải | Cô gái phố | Sáng, trong như ảnh mẫu, tỏa từ trên phải |
| Đồi núi mù, hoàng hôn tối, cỏ hồng, ảnh cưới | Không có nguồn sáng rõ | — | Chỉ chép màu |

## Còn hạn chế

- Ánh sáng chép được là kiểu Nắng của RAY: một quầng tỏa từ một điểm. Tia nắng xuyên lá, vệt sáng chéo, bóng đổ theo hướng nắng chưa chép được.
- Nguồn sáng bị vật tối che (mặt trời sau cối xay) được đặt ở chỗ trời sáng nhất gần đó; kéo lại bằng ☀ nếu cần.
- Chưa thử trên iPhone thật.

## Kiểm chứng

- `test/color-match.test.cjs`, 2 bài mới:
  - Quầng nắng ấm trên trái: tìm đúng hướng, lớp Nắng tự kéo, màu nắng ấm. Quầng trắng: nắng gần trắng. Cường độ co theo thanh.
  - Trời sáng đều, cảnh đều sáng, mặt đường được nắng chiếu: không bị coi là nguồn sáng. `match` trả kèm ánh sáng.
- Trình duyệt: hộp bắt màu hiện ô chép ánh sáng và kết quả đo; sau Bắt màu có lớp Nắng, ô ☀ hiện; bấm ☀ mở bộ chỉnh Nắng có tay chỉnh; chạm ảnh dời nắng tới đúng chỗ chạm.
- Toàn bộ `npm test`.
