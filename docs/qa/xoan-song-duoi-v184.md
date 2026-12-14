# v184 — Kiểu tóc: xoăn sóng và duỗi

## Yêu cầu
Dùng chính sợi tóc thật của người trong ảnh, có thanh trượt để làm xoăn hoặc duỗi thẳng tóc:
- chỉnh được cỡ lọn;
- chọn được đoạn tóc theo chiều dài: xoăn từ đỉnh hoặc chỉ xoăn đuôi.

Đây là bước 1 của phương án ba bước. Bước 2 (cắt ngắn) và bước 3 (xoăn lọn nhỏ) chưa làm.

## Chỗ dùng
**Makeup → Nhuộm tóc → Kiểu tóc**, nằm giữa phần màu và Tóc phồng.

**Thanh Thẳng ⟷ Xoăn** (một thanh, từ −100 đến 100):
- kéo phải để làm xoăn sóng;
- kéo trái để duỗi tóc gợn sóng;
- chữ bên cạnh ghi "Xoăn N" hoặc "Duỗi N".

**Cỡ lọn**:
- ba nút: Sóng nhỏ, Sóng lơi, Sóng to;
- thanh trượt Cỡ lọn để chỉnh mịn;
- bấm một nút cỡ lọn khi chưa xoăn sẽ bật xoăn ở mức 60.

**Vùng xoăn / duỗi**, tính theo chiều dài tóc (0% là chân tóc, 100% là đuôi):
- ba nút: Từ đỉnh (0–100%), Nửa dưới (45–100%), Chỉ đuôi (70–100%);
- hai thanh "Từ % chiều dài" và "Đến % chiều dài" để chọn tự do.

**Cách lưu và áp dụng**:
- Mỗi người trong ảnh có giá trị riêng.
- Cần AI nhận diện được khuôn mặt.
- Giá trị đi theo phiên làm việc, hoàn tác và Makeup V5.90.
- Thứ tự dựng: màu nhuộm → kiểu tóc → Tóc phồng → son, má, mày.

## Cách làm (`dist/darkroom/hair-style-core.js`)
1. **Hướng sợi tóc thật**: đọc hướng các sợi trên ảnh gốc độ phân giải đầy đủ, rồi gom thành lưới phân tích khoảng 56 ô cho nửa mặt.
2. **Trục chiều dài tóc**: đo quãng đường đi trong tóc từ đỉnh đầu xuống tới đuôi.
   - Đường đi được qua da, ví dụ tay đặt trên tóc, nhưng tốn hơn.
   - Đi qua nền rất tốn; không bao giờ đi qua mặt.
   - Từ đó mỗi điểm tóc có một vị trí từ 0 tới 1 theo chiều dài. "Vùng xoăn" dùng vị trí này.
3. **Xoăn sóng**: cả lọn tóc uốn sang hai bên, vuông góc với hướng sợi.
   - Pha sóng tính theo trục chiều dài, có lệch pha chậm để sóng không đều như máy.
   - Biên độ tăng dần về phía đuôi.
   - Có bóng sáng tối nhẹ theo nhịp sóng.
   - Sợi tóc vẫn là sợi thật, chỉ bị uốn theo; mép tóc uốn theo, nền lộ ra được lấp bằng nền gần nhất.
4. **Duỗi**: đo độ lệch của từng sợi so với một dòng chảy thẳng, cộng dồn từ chân xuống đuôi, rồi kéo phần gợn sóng về thẳng (giữ nguyên hướng rủ chung).
   - Sau đó vuốt mượt dọc theo sợi, chỉ lấy màu từ tóc.
   - **Mới trong bản này**: vân sợi chỉ được trả lại đúng phần mà bước vuốt đã làm mất. Lượng trả lại đo theo năng lượng chi tiết từng ô; trước đây cộng cố định.
     - Tóc vốn đã thẳng giữ nguyên độ tương phản. Trước đây tóc thẳng bị gắt gấp ba.
     - Tóc gợn sóng vẫn được trả vân như cũ.
   - Làm nét nhẹ ngang sợi cũng chỉ ở chỗ bị mất chi tiết.
5. **Vật nằm trước tóc giữ nguyên**:
   - tay đặt trên tóc, nhận ra bằng màu da so với màu tóc của chính người đó;
   - phần người không phải tóc sát đầu;
   - tóc người khác.
   **Mới**: khi duỗi, áo và thân người bên dưới cũng được giữ. Tóc sát mép áo nhạt dần, nên không quệt đuôi tóc lên áo, không có vệt răng cưa hay khe sáng ở mép áo. Khi xoăn, tóc vẫn được đung đưa lên áo len.
6. **Tốc độ**: phần phân tích được nhớ cho 4 lần dựng gần nhất, nên khi kéo thanh chỉ phải nắn lại ảnh. Chỉ xử lý khung quanh đầu.

## Đo trong app (Chromium giả lập iPhone 13, ảnh người dùng)

| Ảnh | Xem trước | Lần đầu | Mỗi lần kéo | Bản đầy đủ |
|---|---|---|---|---|
| Tóc gợn, duỗi 100 | 457×800 | 415 ms | 44–270 ms | 1146 ms (1061×1857) |
| Tay trên đầu, xoăn 80 | 533×800 | 291 ms | 21–38 ms | 461 ms (1179×1769) |
| Chân dung, xoăn 80 | 601×800 | 500 ms | 63 ms | 442 ms |

Không có lỗi trang.

Kiểm tra trên 5 ảnh người dùng:
- xoăn sóng trên tóc thẳng;
- duỗi trên tóc gợn;
- vùng "Nửa dưới" chỉ đổi nửa dưới.

Mặt, tay và nền xa không đổi.

## Giới hạn đã biết
- Tóc xoăn tít, lọn nhỏ hoặc xù chỉ được duỗi mềm bớt, không thẳng hẳn.
- Tóc sau khi duỗi hơi mềm, mượt kiểu tranh vẽ khi phóng to sát.
- Mép tóc sát da (cổ) không phình ra ngoài, vì da được giữ nguyên.
- Mảng áo bị AI nhận nhầm là tóc thì đi theo tóc (giống Tóc phồng). Hạ thanh hoặc chạy lại Nhận diện.
- Không có mặt thì thanh bị khoá.

## Kiểm thử
`test/hair-style.test.cjs`, 13 bài.

Lõi xử lý:
- Mức 0, không có người, hoặc không có bản đồ tóc: ảnh giữ y nguyên từng byte.
- Xoăn: độ nghiêng sợi tăng dần theo thanh; mặt và nền xa không đổi.
- Duỗi: độ gợn giảm hơn một nửa, độ sáng tóc giữ nguyên, mức 50 nằm giữa.
- Duỗi tóc vốn đã thẳng: độ sáng và độ tương phản giữ nguyên.
- Vùng xoăn: "từ 70%" giữ nguyên đỉnh và phần trên; "đến 45%" giữ nguyên đuôi.
- Cỡ lọn đổi kết quả; dựng lại cùng giá trị cho kết quả giống hệt (bộ nhớ đệm).
- Tay trên tóc đứng yên, cả khi xoăn lẫn khi duỗi.
- Chỉ đổi tóc của người được chọn.
- Xem trước và bản đầy đủ cho cùng mức xoăn hoặc duỗi.

Giao diện:
- Vị trí các nút trong mục tóc.
- Thanh hai chiều và chữ "Xoăn N"/"Duỗi N".
- Thứ tự dựng: màu nhuộm → kiểu tóc → Tóc phồng.
- Chế độ so sánh hiện ảnh gốc.
- Các nút cỡ lọn và vùng (sáng đúng nút); thanh bị khoá khi chưa có mặt.

Tải trang:
- Thứ tự script.
- Danh sách tải sẵn ngoại tuyến.
- Makeup V5.90 vẽ lại khi đổi kiểu tóc.

`npm test`: 1319 đạt, 3 bỏ qua, 0 lỗi.
