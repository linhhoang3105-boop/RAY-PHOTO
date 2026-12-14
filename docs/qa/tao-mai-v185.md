# v185 — Tạo mái bằng sợi tóc thật

## v185b — Mái mềm như mái Hàn

### Yêu cầu
Người dùng gửi 4 ảnh mẫu mái Hàn và yêu cầu: "các loại mái phải mềm mại như này".
- mái thưa kiểu "air bangs": lộ trán qua kẽ tóc;
- mái dày mềm trên tóc bob;
- mái rèm rẽ giữa;
- các lọn ôm mặt.

Bản v185 dựng mái bằng các dải tóc liền. Kết quả bị thành mảng, ngọn răng cưa đều, có vệt sáng ở đường ngôi.

### Thay đổi trong `hair-bangs-core.js`
1. **Sợi và lọn thay cho dải liền**:
   - mỗi lọn là một bó sợi rất mảnh, dùng chung một đường cong;
   - sợi xoè ở gốc, chụm dần về ngọn, mỗi sợi dừng ngẫu nhiên trước ngọn, nên lọn thon thành mũi mềm;
   - sợi ở mép lọn nhạt hơn, nên các lọn hoà vào nhau, không lộ viền.
2. **Các lọn cạnh nhau đung đưa cùng nhau** (nhiễu theo chân tóc): không mở ra khe hở giữa hai lọn.
3. **Ngọn mềm hơn gốc**: phần ngọn được làm mờ nhẹ.
4. **Từng kiểu mái**:
   - **Ngang**: thân dày; chỉ đoạn đuôi ngắn (khoảng 1/4 khoảng cách hai mắt) thưa dần. Không còn răng cưa dài.
   - **Thưa**: dày ở chân, thưa dần xuống dưới. Có 3 lọn ôm mặt mỗi bên, rủ qua gò má.
   - **Chéo**: lọn gần ngôi vuốt ngắn, nên mép dưới là các ngọn chứ không phải một mảng. Có vài lọn ngắn rủ ngược phía bên kia ngôi.
   - **Rèm**: vòm từ lông mày ra gò má. Lọn sát ngôi nhạt và thon hơn.
5. **Đường ngôi**:
   - ngôi hẹp không bị coi là chân tóc;
   - sợi mọc từ trên đường ngôi, nên không còn vệt da sáng ở giữa mái.
6. **Tóc dưới nắng**:
   - mảng tóc loá nắng trên đỉnh đầu được kéo về màu tóc trung bình, nên mái không còn xám bạc;
   - trên tóc sẵn có, mái chỉ phủ mờ, tính cho cả lớp chứ không cộng dồn từng sợi;
   - gốc mái vẫn đậm để che chân tóc, lọn vuốt dài ra hai bên thì nhẹ;
   - nhờ vậy không còn tấm mái phẳng đè lên tóc nắng.

### Đo trong app (Chromium giả lập iPhone 13)
Thời gian là của riêng bước tạo mái, đo cho cả bốn kiểu. Không có lỗi trang.

| Ảnh | Xem trước | Bản đầy đủ |
|---|---|---|
| Ảnh ghép 2048×2048, 1 người | 42–161 ms (800 và 1265 px) | 202–416 ms |
| Ảnh dọc 1179×1769, tay trên đầu | 70–308 ms (533×800 và 1033×1549) | 192–275 ms |
| Chân dung mờ 1206×1606 (chạy bằng Node, cả ảnh) | — | 750–1010 ms |

### Giới hạn còn lại
- Tóc nắng gắt (sáng bạc dưới nắng): mái chéo ở gần ngôi vẫn hơi phẳng.
- Người đã có mái thật: mái mới chồng lên mái cũ.

### Kiểm thử
`test/hair-bangs.test.cjs` đổi vùng đo:
- độ tối và màu được đo trên thân mái (cao hơn lông mày 0,65–0,85 khoảng cách hai mắt), vì đuôi mái giờ thưa mềm;
- mái chéo phủ phần giữa trán thấp hơn phía bên kia (vuốt chéo xuống).

## Yêu cầu
Lấy tóc thật của người trong ảnh để tạo các kiểu mái: mái chéo, mái lưa thưa, mái ngang, ...

Đây là bước 2 của phương án tóc. Cắt ngắn tóc được tách sang v186:
- vá nền AI sau khi cắt chỉ đẹp khi tỉa vừa (tới giữa ngực);
- cắt bob hoặc ngang vai thì nền vá bị mờ, nên cần làm riêng.

## Chỗ dùng
**Makeup → Nhuộm tóc → Tạo mái**, nằm ngay dưới Kiểu tóc và trên Tóc phồng.

**Năm nút kiểu mái**:
- **Không**: bỏ mái.
- **Ngang**: mái bằng, phủ kín trán, ngọn ngay trên lông mày.
- **Thưa**: mái lưa thưa. Gốc dày, ngọn tách thành các lọn nhọn, lộ trán qua kẽ.
- **Chéo**: rẽ ngôi lệch, vuốt chéo xuống phía lông mày bên kia.
- **Rèm**: rẽ ngôi giữa, hai bên rủ xuống tới gò má, giữa trán để lộ.

**Thanh "Mái ngắn ⟷ dài"**:
- kéo trái cho mái ngắn, kéo phải cho mái dài;
- chạm đúp để về mức giữa (50);
- bị khoá khi chưa chọn kiểu mái.

**Nút "Đổi bên mái"**: chỉ bật với mái chéo, đổi hướng vuốt sang trái hoặc phải.

**Cách lưu và áp dụng**:
- Mỗi người trong ảnh có kiểu mái riêng.
- Cần AI nhận diện được khuôn mặt.
- Giá trị đi theo phiên làm việc, hoàn tác và Makeup V5.90.
- Thứ tự dựng: màu nhuộm → Kiểu tóc → Tóc phồng → Tạo mái. Mái dựng sau cùng nên nằm trên tóc.

## Cách làm (`dist/darkroom/hair-bangs-core.js`)
1. **Khung mặt**: lấy từ điểm mốc khuôn mặt.
   - Gốc toạ độ ở giữa hai mắt, đơn vị là khoảng cách hai mắt, trục "lên" theo hướng trán.
   - Nhờ vậy mặt nghiêng hay ảnh to nhỏ đều cho cùng một dáng mái.
2. **Chân tóc**: dò từ lông mày đi lên theo bản đồ tóc. Chỗ không thấy tóc thì dùng viền mặt.
   - Tóc hai bên thái dương cho biết mái phải giắt vào đâu.
3. **Màu nền của mái**: màu khuếch tán của tóc ngay trên chân tóc tại từng vị trí ngang trán, cộng một dải bóng mềm mạnh đúng bằng độ bóng của tóc thật ở đó.
4. **Vân sợi thật**: mỗi lọn mái là một dải tóc thật của người đó.
   - Dải được lần theo hướng sợi trên ảnh, ưu tiên chỗ gần gốc mái (cùng ánh sáng).
   - Chỉ lấy chi tiết sợi (độ sáng so với nền mềm xung quanh), đặt lên màu nền ở bước 3. Nhờ vậy mái không bị sọc hay loang như cắt dán.
5. **Dáng từng kiểu**: mỗi kiểu là một tập lọn có gốc nằm trong chân tóc, mỗi lọn có điểm ngọn và độ cong riêng.
   - Ngọn có răng cưa nhẹ, liền mạch theo chiều ngang, nên mái ngang không bị răng cưa đều như máy.
   - Mép hai bên tan dần vào tóc thái dương.
6. **Giữ những gì không phải mái**:
   - mắt: mái nhạt dần ngay trên mí, không bao giờ che mắt;
   - tay, tay áo hoặc vật đặt trên tóc: mái chỉ nằm trên tóc của chính người đó hoặc vùng trán;
   - người khác trong ảnh không bị đổi.
7. **Hoà vào ảnh**:
   - các lọn chồng lên nhau theo lớp;
   - mái được làm mềm đúng bằng độ mờ của ảnh, nên ảnh mờ không có mái sắc lẹm;
   - trán dưới mái có bóng đổ nhẹ;
   - trên phần tóc sẵn có, mái hoà một phần với tóc cũ để không lộ mảng.

## Đo trong app (Chromium giả lập iPhone 13, ảnh người dùng)

Thời gian là của riêng bước tạo mái, đo cho cả bốn kiểu.

| Ảnh | Xem trước | Bản đầy đủ |
|---|---|---|
| Chân dung mờ, 1 người | 133–218 ms (601×800) | 279–618 ms (1206×1606) |
| Nhóm 5 người, kính | 81–125 ms cho cả 5 người (800×800) | 193–310 ms cho cả 5 người (2048×2048) |

Không có lỗi trang.

Đã thử trong app:
- bấm từng kiểu Ngang, Thưa, Chéo, Rèm cho từng người;
- chéo, đổi bên, mái dài 70.

Kết quả:
- mắt, kính, tay và nền không đổi;
- nút kiểu mái sáng đúng;
- "Đổi bên mái" chỉ bật khi chọn mái chéo.

## Kiểm thử tự động (`test/hair-bangs.test.cjs`)
- Không chọn kiểu, không có người hoặc không có bản đồ tóc: ảnh giữ nguyên từng byte.
- Mỗi kiểu phủ đúng vùng trán của nó, màu nâu đỏ như tóc:
  - ngang: phủ kín;
  - thưa: lộ trán;
  - chéo: một bên, và đổi bên được;
  - rèm: hai bên, giữa để trống.
- Mắt và nền xa không đổi.
- Thanh dài/ngắn đẩy ngọn mái lên xuống, mắt vẫn không đổi.
- Tay đặt trên tóc giữ nguyên.
- Chỉ người được chọn có mái.
- Cùng một giá trị luôn cho cùng một ảnh.
- Giao diện:
  - đúng chỗ trong phần tóc;
  - nút kiểu mái sáng đúng;
  - "Đổi bên" chỉ cho mái chéo;
  - thứ tự dựng: màu → kiểu tóc → phồng → mái;
  - ảnh so sánh hiện ảnh gốc.
- Thứ tự tải script, bộ nhớ offline (sw.js) và Makeup Lab vẽ lại khi có mái.

## Giới hạn đã biết
- Tóc nắng gắt, bóng loá (tóc sáng màu dưới nắng): mái rèm và mái chéo hơi nhạt, phẳng hơn tóc thật.
- Mặt quay nghiêng 3/4: ngọn mái chéo hơi nhọn thành hình tam giác.
- Mái không che được tóc cũ đang rủ trước trán. Mái mới nằm chồng lên và hoà một phần với tóc cũ.
- Không có mặt thì các nút bị khoá.
