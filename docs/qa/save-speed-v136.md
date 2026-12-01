# "Đang dựng bản đầy đủ…" và nhận diện AI nhanh hơn — v136

## Phản hồi

"Dựng bản đầy đủ, nhận diện AI lâu quá."

"Đang dựng bản đầy đủ…" là bước lưu ảnh: dựng lại ảnh ở độ phân giải lưu (iPhone ≤ 4 MP, máy tính ≤ 16 MP) với toàn bộ các lớp.

## Đo trước khi sửa (Chromium, ảnh cối xay 1932×2576 sau Độc bản AI 17 lớp, lưu 4 MP)

| Phần | Thời gian |
|---|---|
| Dựng bản đầy đủ | **8,1 s** (nén JPEG thêm 0,4 s) |
| ↳ dựng hiệu ứng từng lớp | 3,8 s |
| ↳ trộn vùng (13 lớp có vùng) | 2,1 s, khoảng 165 ms mỗi lớp |
| ↳ lượt nền trung tính (13 lớp) | 1,1 s |
| ↳ lớp chi tiết (nét, độ trong, quầng sáng) | 1,4 s |
| Nhận diện (tách người + mặt + nhìn gần) | 3,0 s |

Chỗ lãng phí:

- Mỗi lớp có vùng dựng **hai lượt toàn ảnh**: nền trung tính (mọi hiệu ứng = 0) và hiệu ứng, rồi trộn từng điểm trên cả 4 triệu điểm.
  - Lớp mặt chỉ phủ khoảng 0,1% ảnh, người khoảng 1%, quầng sáng khoảng 2,6%, nhưng vẫn tốn như lớp toàn ảnh.
- Với lớp AI, lượt nền trung tính trả lại đúng ảnh vào: bảng tra màu trung tính, không khung, không làm đẹp/chỉnh dáng.
- Ánh sáng cục bộ có hình (elip, đường cong) được tính cho từng điểm, kể cả điểm nằm xa ngoài hình.
- Nhận diện chỉ bắt đầu khi bấm phối.

## Sửa (điểm ảnh không đổi)

- **Bỏ lượt nền trung tính khi nó trùng ảnh vào** (`adjust-scope-core.js` `identity`).
  - Điều kiện: không làm đẹp/chỉnh dáng (`BEAUTY.peek`, `BODY.peek`).
  - Cách kiểm: dựng trạng thái trung tính trên bản thu nhỏ (≤ 160 px) của chính ảnh vào. Chỉ khi từng điểm khớp tuyệt đối mới dùng thẳng ảnh vào làm nền.
  - Có khung, ngày giờ hay ghép nền thì kết quả khác ảnh vào, nên vẫn dựng như cũ.
- **Dựng riêng khung của vùng cho lớp chỉ đổi từng điểm** (`pointwise`, `renderCropped`).
  - Hiệu ứng được phép: nhiệt độ màu, tint, tách tông, tương phản, độ rực, nâng đen, phơi sáng phim, Tone toàn ảnh, ánh sáng cục bộ chế độ "toàn vùng".
  - `film` (quang học, hạt theo vị trí), `gloss` và mọi hiệu ứng không gian/theo vị trí khác phải bằng 0.
  - Khung vùng chính xác: mặt nạ vẽ lấy theo phần khác 0, hình elip/chữ nhật/đường cong theo hình học, nới thêm. Ngoài khung, độ phủ chắc chắn bằng 0.
  - Ngoài khung giữ ảnh vào; trong khung trộn bản dựng của khung. Kết quả giống hệt dựng cả ảnh, vì mỗi điểm chỉ phụ thuộc màu của chính nó.
  - Áp khi khung ≤ 60% ảnh và lượt nền trùng ảnh vào. Các lớp hưởng lợi: chủ thể, mặt, cân màu da, trời, quầng sáng.
- **Trộn vùng chỉ đụng tới chỗ cần.**
  - Dải nằm ngoài vùng được chép thẳng từ nền thành khối. Dải có vùng chỉ đọc/trộn trong khoảng cột vùng chạm tới.
  - Dòng mặt nạ toàn 0 không lấy mẫu từng điểm.
- **Ánh sáng cục bộ có hình** (`tone-core.js`): ngoài khung của hình, độ phủ đúng bằng 0 (Trong) hoặc 1 (Ngoài), nên không tính từng điểm. Chỉ có ánh sáng "Trong" thì chỉ duyệt các điểm trong khung.
- **Nhận diện chạy từ lúc mở bảng AI Composer** (`prefetch`), trong worker dùng chung. Khi bấm phối, phần lớn đã xong.
  - Công cụ đến sau, chờ lượt đang chạy, vẫn nhận được thông báo tiến độ (`vision-hub.js`).

## Kết quả

Mã băm điểm ảnh (SHA-256) của khung xem trước và bản lưu đầy đủ trùng với v135 trên cả 3 ảnh đo (cối xay, ảnh phố, hoàng hôn).

| Đo (Chromium) | v135 | v136 |
|---|---|---|
| Lưu 4 MP, ảnh cối xay (lần đầu / lần sau) | 8,4 / 7,6 s | **5,4 / 4,3 s** |
| Lưu ảnh phố 1206×1809 | 4,9 / 3,8 s | **3,1 / 2,8 s** |
| Bấm phối → xong (cối xay, mở bảng 1,5 s trước) | 5,6 s | **3,7 s** |
| Bấm phối → xong (ảnh phố) | 3,1 s | **1,6 s** |
| Bấm phối → xem trước nét (cối xay / phố / hoàng hôn) | 8,0 / 5,5 / 5,3 s | **5,7 / 4,0 / 3,5 s** |
| Đổi phương án / cường độ khi xem trước (CPU) | 2,3 / 2,3 s | **1,8 / 1,8 s** |

Lần lưu đầu chậm hơn lần sau vì phải dựng mặt nạ vùng ở cỡ ảnh lưu (≤ 1536 px).

Phần còn lại chủ yếu là chính các hiệu ứng (engine gốc, Tone, Đèn bù, nét/độ trong/quầng sáng) và nén JPEG.

Điện thoại chậm hơn máy đo nhiều lần, nhưng tỉ lệ giảm sẽ tương tự. Chưa thử trên iPhone/Android thật.

## Kiểm chứng

- `test/save-speed.test.cjs` (4 bài):
  - Khung của hình và mặt nạ vẽ chính xác: ngoài khung độ phủ đúng 0 hoặc 1 (120 trường hợp ngẫu nhiên).
  - Ánh sáng cục bộ tính trong khung cho đúng từng giá trị như tính mọi điểm.
  - Lớp chỉ đổi từng điểm với vùng nhỏ chỉ dựng khung, điểm ảnh giống hệt dựng cả ảnh. Lớp có hạt, `film`, `gloss`, nét, viền tối, ánh sáng hình "Trong" hay vùng "Ngoài" vẫn dựng cả ảnh.
  - Công cụ đến sau nhận được tiến độ của lượt nhận diện đang chạy.
- `test/composer-render-speed.test.cjs`: trộn vùng bằng đúng công thức cũ, dải ngoài vùng chép thành khối.
- So khớp thêm với Tone v135 lấy từ git: 8,1 triệu giá trị trùng.
