# Cứu sáng v159: "Flash phim tối ấm" một chạm, hết ô vuông trên mặt

Bản trước: `e38c3d3` (v158). Ảnh của người dùng, ảnh mẫu và kết quả thử nằm ngoài repository.

## Yêu cầu

- Bấm một lần, ảnh hoàng hôn ngược sáng (mặt tối đen) ra gần ảnh mẫu chụp máy compact G7x:
  - nền và biển tối xuống, ấm;
  - người được đèn rọi, thấy rõ mặt;
  - vùng đen nâng nhẹ như phim.
- Chỉ nâng cấp phần cứu sáng mới. Đi theo phương án A:
  - cứu sáng;
  - một lớp tông phim riêng, tắt được.

## Dùng thế nào

1. **AI Composer** → hàng **Cứu sáng** → nút cuối **Flash phim tối ấm**.
2. Kết quả có 3 lớp:
   - **Flash máy ảnh**: nền tối xuống, đèn rọi người;
   - **Chi tiết còn có**;
   - **Tông phim tối ấm**: lớp màu riêng, nằm cuối cùng.
3. Muốn giữ màu gốc thì tắt lớp **Tông phim tối ấm**; phần cứu sáng không đổi.
4. **Cường độ cứu sáng** co/giãn cả đèn lẫn tông phim. Bằng 0 thì về đúng ảnh gốc.

Dùng nút kiểu riêng thay cho ô đánh dấu, vì hai lý do:

- bấm một lần là ra kết quả;
- công thức lưu lại tự biết đây là kiểu phim khi áp sang ảnh khác.

## Nguyên nhân lỗi và cách sửa

### 1. Ô vuông trên mặt (v158)

- **Nguyên nhân:**
  - JPEG lưu màu vùng tối thành các ô 8–16 px.
  - Bộ máy cũ xét "đây là da hay vải đen" cho từng điểm ảnh, nên mỗi ô nhận một mức sáng khác.
  - Mặt được nâng +3–4 EV, nên ranh giới các ô lộ thành mảng.
- **Sửa (`light-recovery-core.js`, khóa `material:'smooth'`):**
  - Đo vật liệu trên ảnh dẫn đã làm mượt theo vùng.
  - Lập một **bản đồ đèn theo vùng** cho mỗi người. Bản đồ được làm mờ Gauss rộng khoảng nửa khuôn mặt, chỉ trong vùng người; nền không làm loãng nó.
  - Bản đồ được chuẩn lại để trên vùng da nó đúng bằng phản hồi của chính da. Vì vậy mức EV đã lập cho mặt không đổi.
- **Kết quả:**
  - Mắt, mày nhận cùng mức sáng như da quanh nó, nên giữ nguyên độ tương phản.
  - Bước nhảy độ sáng ở ranh giới ô 8 px giảm từ khoảng 0,20 EV xuống 0,015 EV (bài kiểm thử).
- **Hai việc duy nhất làm theo từng điểm ảnh** đều chỉ dựa vào giá trị của chính điểm đó, như một đường cong tông, nên không vẽ ra ô:
  - **Chân đen:** vùng đen bẹp, không còn dữ liệu (áo khoác ở mức 2/255), vẫn giữ đen, không bị nâng thành nhiễu xám.
  - **Viền sáng:** điểm sáng hơn hẳn vật liệu của người (tóc được nắng rọi, mặt biển lấp lánh) không nhận thêm đèn.

### 2. Mặt bị "sương" mờ (bản thử trước v159)

- Lọc phẳng độ sáng vùng tối và thay sắc độ bằng ảnh dẫn đã xóa cả chi tiết thật. Cả hai bước đã bỏ.
- Phép thử: tăng sáng thô +3 EV trên ảnh gốc vẫn thấy rõ mắt, khuyên tai, vành mũ. Dữ liệu khuôn mặt còn đủ, không cần tạo mới.

### 3. Nền tối, đèn rọi người (khóa `ambientEV` từ −2 đến 0)

- Giảm phơi sáng toàn cảnh như bù sáng flash trên máy compact.
- Phần sáng nhất (mặt trời, nắng trên biển) được giữ lõi trắng, không bị xám.
- Cách kiểu phim chia đèn (`ai-light-recovery.js`):
  - mức nền tối đi theo độ ngược sáng và độ sáng cảnh;
  - đèn trả lại cho người đúng phần đã giảm, cộng một chút "flash";
  - mức sáng mặt vẫn lấy theo nhu cầu đo được của từng người;
  - tổng mức tăng so với ảnh gốc không vượt `maxEV`.
- Ảnh vốn đã sáng mặt (cô gái trên núi) không bị đẩy mặt quá sáng.
- Trường đèn của kiểu phim rộng và mềm hơn, vì flash máy compact đặt ở ống kính, nên cả người cách đèn gần như bằng nhau.

### 4. Viền sáng quanh tóc khi nền bị tối đi

- Ở dải mép không chắc chắn, một điểm ảnh trộn tóc với sương sáng.
- Nay chỉ phần ánh sáng thuộc về người được chiếu đèn. Phần này nhỏ khi điểm ảnh sáng hơn hẳn vật liệu của người, nên sương ở mép tối đi cùng nền.

### 5. QC báo nhầm "quầng" khi nền tối đi

- Nền rất tối bị làm tròn lại 8-bit: lệch một mức ở gần đen là tỉ lệ lớn, nên QC tưởng có quầng và hạ đèn (ảnh hoàng hôn ở ban công).
- Phép đo quầng (`ai-light-recovery-review.js`) nay có ngưỡng sàn vài mức tối, **chỉ khi có `ambientEV`**.
- Một viền sáng thật (+1 stop) vẫn bị bắt (bài kiểm thử).

### 6. Lớp "Tông phim tối ấm"

- Thông số: ấm, hơi hồng, tương phản nhẹ, nâng vùng đen, tách tông.
  `{temp .28, tint .16, contrast .11, sat −.03, lift .16, split .15, toneHighlights −.05}`
- Vai trò `grade`, đặt **cuối cùng** (phục hồi trước, màu nghệ thuật sau).
- Bước QC cứu sáng không tính lớp này (`ai-recovery-workspace.js`).
- Cường độ co/giãn các số của lớp; áp công thức sang ảnh khác thì giữ phần bạn đã chỉnh màu, dưới dạng độ lệch so với đề xuất mới.

## Công thức cũ

- Mọi khóa mới đều tùy chọn. Mô tả không có `material`/`ambientEV` chạy đúng nhánh cũ.
- Đã so 116 lượt dựng (đủ 4 bước sáng/nhiễu/khử mờ/chi tiết, các mức cường độ và độ sáng) giữa lõi v158 và v159: **giống từng byte**.
- Bài kiểm thử khóa thêm một mã băm.

## Thử trên ảnh của bạn (trình duyệt giả lập iPhone 13, cả quy trình một chạm)

Ảnh hoàng hôn biển (1206×1608). Giá trị là RGB trung bình theo vùng:

| | Trời | Biển | Mặt | Áo khoác |
|---|---|---|---|---|
| Gốc | 164,159,136 | 114,111,98 | 26,25,19 | 2,4,2 |
| v158 Flash máy ảnh | 164,159,136 | 114,111,98 | 97,86,72 (ô vuông) | 2,4,2 |
| **v159 Flash phim tối ấm** | 117,105,85 | 74,66,56 | 90,76,62 | 7,7,7 |
| Ảnh mẫu G7x | 107,97,80 | 61,56,49 | 86,67,55 | 14,13,16 |

- QC không có cờ.
- Mặt rõ mắt, mũi, miệng, khuyên tai; mũ thấy vân; không ô vuông, không quầng.
- Các kiểu cứu sáng khác trên ảnh này (Tự động, Ngược sáng, Flash, Hoàng hôn) cũng hết ô vuông.

Ba ảnh khác:

- **Hoàng hôn ban công:**
  - v159: mặt, tay, áo đều sáng lên.
  - Trước khi sửa QC, đèn bị hạ một nửa do báo nhầm quầng.
- **Cô gái trên núi sương:**
  - mặt sáng vừa, tự nhiên;
  - trời và núi tối, ấm như phim;
  - không còn viền sáng quanh tóc.
- **Cối xay gió:** người nhỏ sáng lên, trời xanh đậm hơn; QC không có cờ.

## Còn hạn chế

- Áo khoác đen bẹp ở mức 2/255 không còn dữ liệu. Ảnh mẫu thấy nếp áo, bản này chỉ nâng đen chung thành xám than.
- Mặt sáng lên đúng chi tiết có trong ảnh: mắt nằm trong bóng vành mũ vẫn mềm. Không dùng AI tạo sinh để vẽ lại khuôn mặt (theo đặc tả).
- Ảnh JPEG nhỏ, nén mạnh (624×468) khi tối nền và thêm tương phản có thể lộ ô nén ở vùng trời.
- Chưa thử trên iPhone thật.

## Kiểm chứng

- `test/light-recovery-film.test.cjs` (7 bài mới):
  - **Mặt JPEG có ô màu:** bước nhảy độ sáng ở ranh giới ô < 0,04 EV và nhỏ hơn 4 lần nhánh cũ; mắt giữ tương phản; nền chắc chắn không đổi; đen bẹp giữ đen.
  - **Mô tả cũ:** mã băm cố định; `material` lạ bị từ chối.
  - **`ambientEV`:**
    - giới hạn [−2, 0], chỉ dùng cho bước sáng;
    - cường độ 0 trả đúng ảnh gốc;
    - trung tông giảm đúng mức;
    - lõi trắng mặt trời giữ;
    - mặt được trả sáng trong `maxEV`.
  - **Dải mép:** sương trong mặt nạ mềm, độ tin thấp vẫn tối cùng nền. Tắt cổng chia sáng thì bài này trượt.
  - **Một chạm:**
    - lớp phim nằm cuối, vai trò `grade`, chỉ có ở kiểu phim;
    - các kiểu khác không có `ambientEV`;
    - cường độ 50% chia đôi số của lớp phim, 0% tắt hết.
  - **Công thức:** lưu/đọc lại được; áp sang ảnh khác giữ chỉnh màu của bạn.
  - **QC:** làm tròn 8-bit ở nền tối không bị báo quầng (bỏ ngưỡng sàn thì bài trượt); viền sáng thật vẫn bị báo.
- Cập nhật 4 bài cũ cho kiểu thứ 7.
- Toàn bộ `npm test` (gồm `source:check`): 1159 đạt, 0 lỗi.
