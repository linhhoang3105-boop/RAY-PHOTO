# Bản Gọn màu chạy mượt khi dùng AI — v127

## Yêu cầu

"Phần bản Gọn màu nhận diện AI bị lag lắm, kiểm tra toàn diện."

## Kiểm tra

Dùng Chromium (Playwright), khung điện thoại 430×900 với mật độ điểm ảnh 3, ảnh chân dung 1206×1809. Kịch bản đi lần lượt qua: mở ảnh, chọn màu, đổi màu, kéo Cường độ tổng, Makeup Lab tự nhận diện mặt, nhận diện tóc, mở Chỉnh dáng có tự quét AI. Ở mỗi bước đo **thời gian chặn luồng chính**: tổng phần vượt 50 ms của các tác vụ dài. Trong lúc bị chặn, chạm và kéo trên màn hình không được xử lý nên người dùng thấy giật. Chạy cùng kịch bản trên bản Gọn màu (`?bo-loc=gon`) và bản 90 màu (`?bo-loc=day-du`).

### Nguyên nhân

- Bước **AI nhận diện tự nó không chậm hơn** ở bản Gọn màu: Makeup Lab nhận diện mặt khoảng 2,4 giây, nhận diện tóc khoảng 2,5 giây và Chỉnh dáng khoảng 1–1,8 giây, như nhau ở hai bản.
- Chậm nằm ở **các lần dựng ảnh** trước và sau AI. Cả 25 màu Gọn màu đều có **Chi tiết 0,22**; trong 90 màu gốc, ít màu dùng lớp này. Ở bản trước, Chi tiết làm mỗi lần dựng chậm khoảng gấp đôi: lần dựng tinh 1,6 MP mất khoảng 740 ms, so với 370 ms khi không có Chi tiết. Sau khi nhận diện tóc, RAY dựng lại một bản nhanh và một bản tinh; mở Chỉnh dáng thì dựng ba lần. Vì thế người dùng thấy "AI lag".
- Ở cỡ xem nhanh trên điện thoại (unit = rộng/1200 < 0,6), dải trung của Chi tiết rơi về lưới 1 điểm ảnh, nên tốn khoảng gấp 4 lần cần thiết.
- Mỗi ảnh nhỏ trên nút màu cũng chạy Chi tiết ở cỡ 560–800 px, dù ảnh chỉ hiện ở 62×53 điểm.

## Sửa

1. **Nhớ kết quả** (`clarity-adapter.js`): kết quả Khử mờ/Chi tiết/Đèn bù sáng được nhớ theo dấu vân 64 bit của điểm ảnh đầu vào, kích thước và thông số. Băm 1,6 MP chỉ mất vài ms. Đổi màu, kéo màu, dựng lại sau AI hay đổi công cụ với cùng ảnh lấy lại kết quả đã có. Các màu Gọn màu dùng cùng Chi tiết 0,22, nên từ màu thứ hai trở đi Chi tiết gần như không tốn thêm. Bộ nhớ đệm giữ tối đa 3 kết quả, tổng không quá 4 triệu điểm ảnh (khoảng 16 MB). Ảnh xuất trên 2,6 MP không được lưu vào bộ nhớ đệm.
2. **Bản nháp khi đang kéo** (`preview-quality.js`): khung hình dựng khi ngón tay còn giữ (thanh trượt, tay cầm trên ảnh), cùng ảnh nhỏ trên nút màu, được đánh dấu là nháp. Bản nháp bỏ riêng Chi tiết; Khử mờ và Đèn bù sáng vẫn chạy để tông không nhảy. Thả tay thì RAY dựng lại ngay bản đầy đủ rồi dựng tinh như thường. Khi đang kéo chính thanh Chi tiết, Khử mờ hoặc Đèn bù sáng, kết quả vẫn hiện trực tiếp.
3. **Engine Chi tiết nhanh hơn** (`clarity-core.js`): từ unit 0,38, dải trung dùng lưới ≥ 2 điểm ảnh. So với lưới đầy đủ, sai khác tối đa là 2/255 mức và trung bình 0,13 mức trên ba ảnh chân dung thật, trong khi hiệu ứng trung bình là 0,9 mức. Trọng số theo độ sáng được tra bảng; vòng làm mờ ngang tách phần mép. Ở unit ≥ 1, ảnh xuất cho kết quả gần như cũ: chỉ khác do làm tròn bảng tra, dưới 0,1 mức.
4. **Đèn bù sáng nhanh gấp ~3 lần**: hệ số tăng sáng, bảo vệ vùng tối trung tính và độ rực được tra bảng thay vì tính `pow` và `smooth` cho từng điểm ảnh. So với v126, ảnh thử AI Composer có mặt trong bóng lệch tối đa 3/255 mức, trung bình 0,006 mức; mã băm điểm ảnh của bài kiểm thử đó được đóng băng lại.

## Kết quả

Thời gian chặn luồng chính trên bản Gọn màu, cùng máy và cùng kịch bản. Số càng nhỏ thì chạm, kéo càng mượt. Cột cuối là bản 90 màu sau v127, chỉ để tham khảo vì hai bản dùng màu khác nhau.

| Bước | Trước (v126) | Sau (v127) | 90 màu (v127) |
|---|---:|---:|---:|
| Mở ảnh (gồm ảnh nhỏ preset) | 598 ms | 287 ms | 426 ms |
| Chạm màu đầu tiên | 836 ms | 876 ms | 369 ms |
| Chạm màu thứ hai | — | 373 ms | 324 ms |
| Kéo Cường độ tổng (20 khung) | 3 606 ms | 1 922 ms | 1 338 ms |
| Nhận diện tóc rồi dựng lại | 927 ms | 492 ms | 360 ms |
| Mở Chỉnh dáng, tự quét AI | 1 001 ms | 479 ms | 550 ms |
| Makeup Lab tự nhận diện mặt | 1 450 ms | 1 685 ms | 1 631 ms |

- Mỗi khung khi kéo giảm từ khoảng 175 ms xuống 100 ms. Phần còn lại đến từ hiệu ứng native của chính màu (hạt, quầng sáng, quang sai) cùng việc cập nhật giao diện, không phải từ Chi tiết.
- Từ màu thứ hai trở đi, bản dựng tinh 1,6 MP lấy Chi tiết từ bộ nhớ đệm: khoảng 290 ms, so với 690–740 ms khi phải tính.
- Lần chạm màu đầu tiên vẫn phải tính Chi tiết một lần ở cỡ xem nhanh và cỡ dựng tinh.
- Makeup Lab nhận diện trong khung riêng trên ảnh gốc, không qua bộ lọc. Bản này không đổi phần đó; chênh lệch giữa các lần đo là dao động bình thường.

Đo engine trên Node, ảnh 1600×1067: Chi tiết **168 → 125 ms**, Đèn bù sáng **303 → 89 ms**. Khử mờ khoảng 130 ms, không đổi về thuật toán, nhưng vòng làm mờ nhanh hơn.

## Tương thích

- Engine nhúng gốc trong `dist/darkroom/index.html` giữ SHA-256 `9ec934f1561ed7ff6d201ce59d264e1d37f3014c2f510d4d04540dcd8421b12d`.
- Ảnh xuất không dùng bản nháp: lệnh Lưu ảnh chạy khi không còn ngón tay giữ. Ảnh lớn hơn 2,6 MP luôn được tính mới.
- Bộ nhớ đệm chỉ trả về kết quả của đúng các điểm ảnh và thông số đó. Đổi một điểm ảnh hay đổi mức là tính lại; kiểm thử so khớp từng byte với engine.

## Kiểm chứng

- `test/clarity-speed.test.cjs` (4 bài): lưới thô ở cỡ xem trước lệch ≤ 2–3/255 so với lưới đầy đủ; bộ nhớ đệm trả đúng từng byte và tính lại khi đổi một điểm ảnh hoặc đổi mức; mức 0 không đọc điểm ảnh; bản nháp bỏ riêng Chi tiết, các engine tông vẫn chạy, kéo thanh Chi tiết vẫn hiện trực tiếp; ảnh nhỏ preset và khung khi đang giữ tay được đánh dấu nháp, cờ được gỡ cả khi dựng lỗi, thả tay thì dựng lại đầy đủ.
- Kiểm tra trên Chromium: trong lúc kéo thanh, các khung hình là bản nháp và không gọi Chi tiết. Khi thả tay, RAY dựng ngay một khung đầy đủ có Chi tiết, rồi dựng tinh. Nút So sánh hiện ảnh gốc riêng, không qua bản nháp. Không có lỗi JavaScript.
- `test/ai-composer-severe.test.cjs`: mã băm điểm ảnh v124 được đóng băng lại sau khi đối chiếu bản cũ và bản mới, sai khác tối đa 3/255 mức.
- Hồi quy toàn bộ `npm test`: **930 bài, 928 đạt, 0 lỗi, 2 bỏ qua** (suy luận LaMa tùy chọn). `source:check` xác nhận script nhúng gốc vẫn có SHA-256 `9ec934f1…`.
- Chưa thử trên iPhone/Android thật. Số đo là của Chromium headless trên máy chủ 4 lõi; điện thoại sẽ khác về số tuyệt đối, nhưng tỷ lệ cải thiện tương tự.
