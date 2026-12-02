# Xóa người: AI khoanh sẵn, bạn chạm chọn người — v146

## Phản hồi

"Vá nền tốt rồi, hơi chậm, nhưng bổ sung một tính năng: khi khoanh vùng người xong cho phép chọn người xóa, chứ không để người dùng phải khoanh vùng, vì khoanh xong bị như này." Ảnh kèm theo: tự khoanh tay sót chân một người, nên sau khi xóa vẫn còn đôi chân.

## Dùng thế nào

1. Tab **Xóa người** → khối đầu tiên **Xóa người: AI khoanh sẵn, bạn chọn người** → **AI tìm người để xóa**.
2. AI tìm mọi người trong ảnh. Mỗi người có viền vàng và một số (1, 2, 3… từ trái qua phải). Bảng có các ô **Người 1, Người 2…**, **Chọn tất cả**, **Bỏ chọn**.
3. Chạm vào người (hoặc số trên ảnh, hoặc ô trong bảng) để chọn người cần xóa:
   - Người được chọn tô đỏ, số thành "✕1".
   - Người không chọn tô xanh (giữ nguyên) khi bật "Tự bảo vệ người không chọn để xóa" (mặc định bật).
   - Chạm lần nữa để bỏ chọn.
4. Bấm **✓ Xóa & AI tái tạo nền**. Phần sót (bóng, đồ cầm tay) vẫn thêm được bằng **AI thêm phần sót** hoặc bút tô.
5. Sau khi xóa, bấm **AI tìm lại người** nếu cần xóa thêm.

Hoàn tác / làm lại giữ đúng người đã chọn: người được coi là "đã chọn" khi điểm neo của người đó nằm trong vùng xóa hiện tại.

## Bộ máy

- **`remove-selection-core.js`:**
  - `listPeople`: mỗi người một mục gồm khung bao, điểm neo nằm trong người (người ngồi cong vẫn đúng) và chỗ đặt số trên đầu. Xếp trái → phải; bỏ mảnh dưới 0,12% ảnh.
  - `personAt`: người dưới ngón tay. Hai người chồng nhau thì người nhỏ hơn được chọn; chạm hụt sát viền vẫn nhận.
  - `chosenPeople`: những người đang được chọn, suy từ vùng xóa hiện tại.
  - `choosePeople`: gộp các người được chọn thành một vùng xóa AI, cùng dạng với vùng chạm AI. Sau đó nới viền (`fringe`), và những người còn lại thành vùng giữ (`otherPeople`).
- **`remove-editor.js`:**
  - Nút, ô chọn trong bảng, số trên ảnh, viền vàng của người chưa chọn trên lớp vùng chọn.
  - Chế độ chạm `pick-people`.
  - Danh sách người tự bỏ khi đổi ảnh, đổi lớp hoặc sau khi xóa.
- **`remove-ai.js` (người nhỏ trong khung):**
  - Mô hình tách người 256 px chạy trên cả ảnh không thấy người đứng xa / ngược sáng. Ảnh cối xay gió trước đây ra mặt nạ người rỗng, nên "Tự bảo vệ người" cũng không giữ được người đó.
  - Nay mỗi tư thế người được tách lại trên khung cắt quanh người đó, rồi gộp vào đúng người. Chỗ hai khung chồng nhau, mỗi điểm thuộc người có mốc cơ thể gần nhất.

## Thử trong trình duyệt (iPhone 13 giả lập)

| Ảnh | Kết quả |
|---|---|
| Cối xay gió | v145: AI không thấy ai (mặt nạ rỗng). v146: thấy 1 người, viền vàng, số 1; chạm → đỏ "✕1". |
| Ghép hai ảnh (cô gái phố + cô gái vách núi) | AI thấy 2 người, số 1 và 2. Chạm số 2: người 2 đỏ, người 1 xanh. Xóa & AI tái tạo nền: người 2 biến mất, thung lũng và dòng sông nối liền, người 1 giữ nguyên từng điểm. |

- Tìm người: khoảng 2,5 giây. Xóa & tái tạo: khoảng 24 giây trên trình duyệt thử (vẽ bằng phần mềm, chậm hơn máy thật).

## Kiểm chứng

- `test/remove-people-pick.test.cjs`:
  - Đánh số trái → phải, bỏ mảnh nhỏ, điểm neo trong người, số trên đầu.
  - Chạm đúng người; người nhỏ thắng khi chồng nhau; chạm nền trống không chọn ai.
  - Gộp người được chọn; viền nới không làm người bên cạnh bị chọn; người không chọn được giữ; mặt nạ khác cỡ được lấy mẫu lại.
  - Người nhỏ mà mô hình cả ảnh bỏ sót được tách trên khung cắt; khung chồng nhau không lấy nhầm người bên cạnh.
- Toàn bộ `npm test`.
- Chưa thử trên iPhone thật.
