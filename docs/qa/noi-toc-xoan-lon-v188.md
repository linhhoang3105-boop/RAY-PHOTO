# v188 — Nối tóc và kiểu xoăn "Lọn to theo nếp tóc"

## Yêu cầu
"Nối tóc ghép vào Ray, còn mái thì để riêng chưa phát triển tiếp, uốn xoăn thêm kiểu xoăn như này; tức là tự động theo chiều xoăn."

Ảnh mẫu là quảng cáo tóc xoăn lọn to: chân tóc mượt, lọn chữ S rõ dần về đuôi.

- Tạo mái vẫn nằm riêng ở `modules/tao-mai/`, không nằm trong RAY (từ v187) và không làm tiếp.

## Chỗ dùng
**Makeup → Nhuộm tóc**, thứ tự từ trên xuống:
1. Màu nhuộm.
2. **Nối tóc** (mới).
3. Kiểu tóc.
4. Tóc phồng.

**Nối tóc**:
- Một thanh trượt, ghi độ dài thêm bằng cm: "+9 cm" ở giữa, "+19 cm" ở cuối thanh.
- Độ dài tính theo khoảng cách hai mắt (khoảng 6,3 cm).
- Cần AI nhận diện được khuôn mặt. Mỗi người trong ảnh có giá trị riêng.

**Kiểu xoăn** (hai nút ở đầu phần Kiểu tóc):
- **Sóng**: kiểu cũ, cả mái tóc uốn sóng đều.
- **Lọn to theo nếp tóc** (mới): từng lọn uốn chữ S riêng, theo đúng chiều rủ của lọn đó.
- Bấm một nút khi chưa xoăn sẽ bật xoăn ở mức 60.
- Cỡ lọn và Vùng xoăn dùng chung cho cả hai kiểu.

**Thứ tự dựng**: màu nhuộm → nối tóc → kiểu tóc → tóc phồng → son, má, mày.
- Kiểu tóc và Tóc phồng nhận bản đồ tóc đã có phần nối, nên phần tóc mới cũng được uốn và phồng.

## Cách làm Nối tóc (`dist/darkroom/hair-extend-core.js`)
1. **Chọn tóc**:
   - Chỉ lấy tóc của người được chọn và nối liền với đầu.
   - Đốm màu giống tóc trên áo được để yên.
2. **Tìm đuôi xoăn bị sót**: bản đồ tóc AI hay bỏ sót đuôi xoăn trên áo. Phần này được tìm lại bằng màu:
   - so mẫu màu tóc với mẫu màu áo;
   - chỉ lấy phần nối liền với tóc, trong khoảng 2,5 lần khoảng cách mắt;
   - gom thành cả lọn để lọn đi xuống nguyên khối.
3. **Kéo dài theo từng cột**:
   - Phần dưới cằm được giãn đều, chuyển dần từ ngay dưới cằm.
   - Đuôi tóc (45% cuối, tối đa ba khoảng cách mắt) đi xuống nguyên khối, giữ nguyên hình đuôi.
   - Bảng ánh xạ được làm mượt ngang các cột để mép tóc không răng cưa.
4. **Ghép**:
   - Ghép trong không gian sáng tuyến tính; mép tóc tinh chỉnh theo màu tóc và màu nền tại chỗ.
   - Tóc cũ không bị phủ giữ màu riêng, nên nhìn như có nhiều lớp tóc.
5. **Vật nằm trước tóc giữ nguyên**:
   - Mới: tay đặt trên tóc, tính là da có tóc ở cả phía trên và phía dưới trong cùng cột. Mép tay theo bản đồ da.
   - Tóc của người khác.

## Cách làm Lọn to theo nếp tóc (`dist/darkroom/hair-style-core.js`, `kind: 'lon'`)
1. **Tọa độ ngang lọn**:
   - Bắt đầu từ góc quanh đỉnh đầu.
   - Mang dọc xuống mỗi lọn theo hướng rủ thật của tóc.
   - Làm mượt nhẹ.
   - Nhờ vậy mỗi lọn đi theo chiều tóc của chính nó: tóc rẽ sang bên thì lọn cũng uốn theo hướng đó.
2. **Pha riêng từng lọn**: lọn cạnh nhau lệch pha ngẫu nhiên vừa phải, nên chữ S không đều như máy.
3. **Lọn rõ dần về đuôi**: chân tóc gần như giữ mượt.
4. **Tôn nếp có sẵn**: tóc vốn gợn sóng được khuếch đại theo đúng nếp của nó (tự động theo chiều xoăn có sẵn).
5. **Bóng sáng tối theo nhịp lọn** và tối nhẹ ở khe giữa các lọn.
   - Độ dịch và bóng được làm mượt, không vỡ vân sợi.

## Kiểm thử
**`test/hair-extend.test.cjs`** (mới):
- Không kéo thì ảnh giữ nguyên từng byte.
- Đuôi tóc xuống đúng độ dài.
- Mặt, phần trên cằm và hai bên không đổi.
- Dải đuôi giữ chiều cao và đi xuống cùng đuôi.
- Vẫn còn vân sợi, không bị nhòe.
- Tay đặt trên tóc và đốm trên áo không đổi.
- Chỉ người được chọn thay đổi.
- Ảnh xem trước và ảnh đầy đủ giống nhau.
- Bản đồ tóc mới có phần nối.
- Giao diện: vị trí ô, nhãn cm, thứ tự dựng, cần mặt.
- Có trong trang, bộ nhớ đệm offline và Makeup Lab.

**`test/hair-style.test.cjs`**, thêm:
- Lọn to: xoăn mạnh dần theo thanh, ở đuôi rõ hơn chân; khác kiểu Sóng; dựng lại giống hệt.
- Tóc gợn sẵn được tôn thêm; tay giữ nguyên; xem trước giống ảnh đầy đủ.
- Hai nút kiểu xoăn: chuyển kiểu, bật xoăn, truyền `kind` vào lõi.

**Còn hạn chế**: đuôi tóc xoăn nằm trên áo có hoa văn sáng (ví dụ áo in thỏ trắng) có thể còn vài mảnh lọn rời khi nối dài nhiều.
