# Tạo mái — lịch sử (v185 → v187)

## v187 — Tách khỏi RAY
Người dùng: "bà cắt phần mái đi đi, thành 1 modul riêng ko vào Ray". Tạo mái được gỡ khỏi trình sửa ảnh (thẻ script, bộ nhớ offline, danh mục module, điều kiện vẽ lại của Makeup Lab) và chuyển nguyên vẹn sang `modules/tao-mai/` (lõi, phần gắn giao diện, kiểm thử, lịch sử). Cách gắn lại: xem README.md. Phiên làm việc cũ có lưu giá trị mái chỉ bị bỏ qua, không lỗi.

## v186d — Mái mọc ra từ chân tóc, không đè lên tóc đã có

### Phản hồi
"mái k ổn đâu bà. mái ăn vào tóc bị lộ, mái ăn trên phần tóc đã có, rồi kéo xuống" (ảnh chụp màn hình: cô gái chụp đêm đã có mái thưa sẵn, chọn Thưa).

### Nguyên nhân
- Gốc lọn nằm sâu trong tóc (trên chân tóc 0,25 D). Phần mái nằm trên tóc chỉ mờ đi chứ không ẩn: gốc lọn vẫn phủ khoảng 78%. Vì vậy mái thành một lớp nhạt vẽ đè lên tóc sẵn có rồi kéo xuống trán. Trên tóc đen, lớp này lộ thành vệt xám.
- Màu mái bị kéo tối theo tóc hai bên khi tóc hai bên nằm trong bóng. Ví dụ ảnh "girl": độ sáng tóc hai bên 11, tóc trên chân tóc 44. Mái vì thế tối hơn hẳn tóc ngay trên nó, tách thành một mảng riêng.
- Ánh xanh lạnh trên tóc hai bên (lấy làm sợi mẫu) thành vệt xanh xám trên mái.

### Sửa
- Mái không vẽ lên tóc sẵn có. Lọn vẫn có gốc trong tóc, nhưng chỉ hiện từ mép tóc trở xuống: phủ mép mềm của tóc rồi chảy xuống trán. Tóc thật giữ nguyên, không còn lớp nào kéo từ trên đầu xuống.
- Mái thưa: lớp gốc bắt đầu ngay chân tóc, dày (0,92) và dài khoảng 50–62% chiều dài mái, mờ dần về 0 ở đuôi (không còn răng cưa). Vì thế mái nối liền với tóc rồi mới thưa dần.
- Màu:
  - tóc hai bên tối chỉ làm mái tối đi tối đa 30% (độ sáng tuyến tính);
  - mức nâng lên độ sáng trung bình của tóc tính theo độ sáng, không theo từng kênh màu;
  - sợi mẫu giữ nửa sắc màu riêng.

  Kết quả: mái cùng màu với tóc ngay trên chân tóc.

Áp dụng cho cả 4 kiểu (ngang, thưa, chéo, rèm). Đã thử ở cỡ xem trước (~800 px) và ảnh gốc trên 5 ảnh.

Giới hạn: người đã có mái sẵn thì mái cũ giữ nguyên, mái mới chỉ thêm phần trán còn trống bên dưới (không xóa mái cũ).

## v186c — Mái thưa mịn ở cỡ xem trước

### Phản hồi
Người dùng gửi ảnh chụp màn hình trên iPhone: ảnh chụp đêm, mặt nhỏ, chọn mái Thưa. Phóng to thấy hai lỗi:
- sọc sáng tối đều như mã vạch, đuôi bằng như rèm sợi;
- một dải xám ở đuôi.

### Nguyên nhân
App xem trước ở ảnh khoảng 800 px. Ở cỡ đó mặt chỉ rộng 27–34 điểm ảnh (D). Các lần thử v186/v186b chạy ở ảnh gốc nên không thấy lỗi.
- Mỗi lọn bị ép tối thiểu 3 sợi. Ở mặt nhỏ, lọn chỉ rộng vài điểm ảnh nên mái đặc gấp rưỡi so với cùng khuôn mặt ở ảnh gốc.
- Mái thưa thể hiện độ thưa bằng khoảng hở giữa các sợi. Ở cỡ dưới 1 điểm ảnh, khoảng hở đều nhau lộ thành sọc.
- Mỗi lọn có tông và mép nhạt riêng, nên ở cỡ nhỏ thành từng thanh.

### Sửa
- Số sợi theo đúng bề rộng lọn, làm tròn ngẫu nhiên, bỏ mức tối thiểu 3 sợi. Lượng tóc vì thế như nhau ở mọi cỡ ảnh.
- Sợi rộng tối thiểu 0,7 điểm ảnh (trước 0,55) để không răng cưa. Khoảng cách giữa các sợi theo bề rộng sợi.
- Mái thưa:
  - trên mặt lớn: trán lộ giữa từng sợi;
  - trên mặt nhỏ: cùng độ thưa đó, nhưng sợi mờ hơn và xếp sít hơn, thành một lớp tóc mờ mịn;
  - vị trí sợi ngẫu nhiên trong ô của nó, nên không có nhịp đều;
  - độ phủ trung bình thấp hơn (alpha 0,62–0,72, lọn chồng ít hơn);
  - ngọn cụp nhẹ hơn, đỡ thành dải đậm ở đuôi.
- Trên mặt nhỏ, tông riêng, mép nhạt và độ đậm riêng của từng lọn giảm còn 25%, để không thành thanh.

Ngang, chéo, rèm gần như không đổi, chỉ mịn hơn ở cỡ xem trước.

Kiểm thử: ngưỡng mái chéo "giữa trán thấp hơn bên phải" nới từ 0,25 xuống 0,2. Sợi rộng hơn làm số điểm ảnh bị đổi trên ảnh thử nhỏ tăng nhẹ (giữa 0,75, phải 0,99, trái 0), hình mái không đổi.

## v186b — Mái thưa mềm, không nhọn, có độ bay

### Yêu cầu
"ĐIỀU CHỈNH MÁI THƯA 1 CÁCH MỀM MẠI, KHÔNG NHỌN VÀ CÓ ĐỘ BAY".

### Nguyên nhân đuôi nhọn
Phóng to từng điểm ảnh (ảnh 2048², mặt nhỏ) cho thấy hai nguyên nhân.
- Các sợi trong một lọn chụm lại hoặc xòe ra ở ngọn. Mật độ vì thế dày ở trên, loãng ở dưới, thành hình kim.
- Sợi dừng rải rác trên cả nửa dưới, nên mỗi lọn thành một tam giác.

Nếu lọn gom mạnh, hoặc các sợi cùng trôi về một phía ở ngọn, mũi nhọn lại xuất hiện.

### Cách làm mới (chỉ mái thưa)
- Sợi song song, mật độ đều suốt chiều dài. Các lọn chồng lên nhau và thưa sợi, nên trán lộ qua từng sợi chứ không lộ giữa các mũi nhọn.
- Ngọn cụp vào trán (C-curl): sợi đi chậm lại ở ngọn, nên đuôi tròn và mềm, chỉ nhạt dần ở đoạn rất ngắn cuối.
- Đường đuôi là một đường cong mềm liền, không có lọn nào thò ra. Độ so le nằm ở từng sợi.
- Độ bay:
  - sợi gợn nhẹ;
  - mỗi lọn hơi nghiêng và cong ngọn;
  - đầu tròn đẩy các lọn ngoài cong ra;
  - khoảng 14% sợi bay lơi, gợn nhiều hơn.
- Chân mái dày hơn, không còn sọc sáng.
- Các lọn ôm mặt hai bên: ngọn cụp vào mặt, không nhọn.

Các kiểu ngang, chéo, rèm giữ nguyên.

Kiểm thử: `test/hair-bangs.test.cjs` 8/8 đạt, không phải đổi ngưỡng.

## v186 — Mái từ tóc thật của người trong ảnh

### Yêu cầu
Người dùng xem v185b: "nhìn sợ quá bà, dựng tiếp đi, lấy tóc thật của người trong ảnh, vẽ lại các sợi tóc và theo ảnh mẫu trước" (4 ảnh mẫu mái Hàn ở v185b).

### Sửa gì
Phóng to v185b thấy 4 lỗi. Mỗi lỗi được sửa như sau.

| Lỗi | Nguyên nhân | Cách sửa |
|---|---|---|
| Sợi tóc trông như vẽ, đều màu | màu sợi là một màu nền + vệt bóng giả | mỗi sợi lấy chi tiết từ dải tóc thật đang rủ hai bên mặt, đi theo hướng sợi tóc. Mỗi điểm giữ tỉ lệ với màu trung bình mềm của dải, nên sợi mang đúng ánh, sắc và kết cấu của tóc thật. Bỏ vệt bóng giả. Màu nền được nâng lên màu trung bình của tóc. |
| Viền cong như mũ bảo hiểm ở chân mái | mái mờ dần ngay ở đường chân tóc, để lộ da | chân mái so le và mọc ra từ tóc cũ: chỉ mờ dần ở sâu trong tóc. Ở đường chân tóc, mái đã che kín da. |
| Đuôi như răng lược, kim nhọn | lọn gom thành mũi nhọn, sợi thẳng song song | mái ngang gần như không gom lọn: đuôi là viền mềm, các sợi dừng so le. Mái thưa có lọn mảnh và nhạt hơn, ít nhọn hơn. Mỗi lọn hơi nghiêng một chút. Sợi lệch nhẹ qua nhau, đầu đỉnh tròn đẩy lọn ngoài cong ra. Ngọn hơi uốn. |
| Mái chéo thành mũi nêm đen, có vệt da | lọn đi ngang rồi mới rủ xuống, khe giữa các lọn | lọn rủ chéo đều suốt chiều dài thành một dải chéo che trán, các lọn chồng lên nhau. |

Ngoài ra, những thứ tối lọt vào bản đồ tóc (tay áo đen trên đầu) được kéo về màu tóc giữa. Trước đây mái chéo ở ảnh tay đặt lên đầu có một mảng đen.

Tốc độ: đường cong mỗi lọn được tính một lần và các sợi dùng chung. Mỗi sợi lấy mẫu theo độ rộng sợi, và phép mũ dùng bảng tra. Kết quả nhanh hơn khoảng 30%, ảnh gần như không đổi (lệch trung bình 0,15/255).

### Đo trong app (Chromium giả lập iPhone 13, 2 lượt chạy song song)
| Ảnh | Xem trước | Bản đầy đủ |
|---|---|---|
| Ảnh ghép 4 khung, 5 người | 101–383 ms (800×800) | 312–692 ms cho cả 5 người (2048×2048) |
| Tay đặt lên đầu, có mái sẵn | 50–206 ms (533×800) | 152–370 ms (1179×1769) |

Không có lỗi trang. Trên Node, chân dung 1206×1606 mất 450–830 ms (trước đó 650–1300 ms).

Kiểm thử: `test/hair-bangs.test.cjs` 8/8 đạt, không phải đổi ngưỡng; `npm test` 1327 đạt, 0 lỗi.

### Giới hạn còn lại
- Ảnh đã có mái sẵn: mái mới nằm chồng lên mái cũ.
- Mái thưa trên tóc đen dày vẫn hơi nhọn ở đuôi.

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
