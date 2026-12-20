# v204 — Màu phim rõ nét: tự cứu sáng, tự cứu nét, chất phim mới (bản Gọn màu 25 màu)

## Yêu cầu
- "quay lại xem xét về màu phim, thật đặc sắc và rõ nét phim, nâng cấp để cứu nét và cứu sáng"
- Chỉ nâng cấp bản Gọn màu (25 màu, `/gon-mau/` → `dist/?bo-loc=gon`). Bản 90 màu giữ nguyên từng điểm ảnh.

## Cách kiểm tra
- Dựng ảnh bằng chính trình dựng của app (`render` trong `dist/darkroom/index.html`, chạy trong Node với canvas), cỡ 1280 px, trên ảnh của người dùng:
  - ảnh tối dưới tán cây (cỏ), quán cà phê ngược sáng, hoa chụp flash đêm, cô gái trên cầu thang bị mờ nét, biển ngược sáng, núi, phố, văn phòng, trong nhà.
- So ba cột: ảnh gốc | màu phim cũ (v203) | màu phim v204, với 6–8 màu tiêu biểu (Kodak ấm, Fuji xanh, HK điện ảnh, đen trắng, Polaroid…).

## Vấn đề của bản cũ
1. **Ảnh tối vẫn tối sau khi chọn màu.** Màu phim chỉ đổi màu, không nâng sáng, nên người trong ảnh tối dưới tán cây gần như không thấy mặt.
2. **Ảnh mờ vẫn mờ.** "Độ nét" chỉ tăng tương phản cạnh, không lấy lại được nét của ảnh lệch nét/rung tay.
3. **"Chất phim" làm ảnh đục.** Quầng sáng (halation) cũ làm mờ cả vùng sáng rộng; hạt cũ là nhiễu trắng từng điểm, đậm ở vùng tối, nên ảnh trông bẩn chứ không ra hạt phim.
4. **Các màu phim còn gần nhau.** Dấu ấn màu ở vùng tối/vùng sáng của từng loại phim còn nhẹ.

## Thay đổi
1. **Cứu sáng tự động** (`dist/darkroom/film-rescue.js`, thanh "Cứu sáng tự động", mặc định 1 cho cả 25 màu):
   - Đo ảnh: độ sáng trung vị (ưu tiên giữa khung, nơi người thường đứng), phần vùng tối, vùng sáng giữa ảnh, điểm sáng nhất.
   - Nâng tông bằng đường cong giữ đen: trung vị về khoảng 0,40, đen thật vẫn đen (không bạc như kéo gamma), màu giữ nguyên sắc, vùng tối được nâng nhiều thì bớt rực một chút.
   - Không đẩy vùng sáng giữa ảnh quá 0,93: ảnh flash đêm giữ không khí đêm.
   - Ảnh ngược sáng / mảng tối lớn: thêm Đèn bù sáng cục bộ (RayClarity fill).
   - Ảnh đủ sáng: không đổi điểm ảnh nào.
2. **Cứu nét tự động** (thanh "Cứu nét tự động", mặc định 1):
   - Đo độ mờ của cạnh trên ảnh gốc thu về cỡ cố định 1280 px (cùng bộ đo với AI Composer v179), nên ảnh xem trước và ảnh lưu đầy đủ dùng cùng một kế hoạch.
   - Chỉ giải chập khi ảnh mờ thật (đủ cạnh tin cậy); ảnh nét không bị đụng tới. Rung máy chỉ xử lý khi đủ tin cậy, và nhẹ hơn (0,62) để không vệt sóng theo hướng.
   - Ảnh nhỏ dưới 1100 px không đo (đo ở 800 px nhận nhầm ảnh nét là mờ). Ảnh nháp lúc kéo thanh và ảnh mẫu của bộ lọc chỉ cứu sáng.
   - Kết quả được nhớ theo dấu vân điểm ảnh, nên đổi màu/kéo thanh phía sau không tính lại giải chập.
3. **Chất phim mới** (`dist/darkroom/film-texture.js`, thanh "Chất phim (hạt mịn, quầng mép sáng)", 0,35–0,85 tùy màu):
   - Quầng đỏ sát mép vùng sáng (như phim thật), không phủ mờ cả vùng sáng.
   - Hạt phim hai cỡ (mịn + cụm), đậm nhất ở tông trung, nhẹ ở vùng tối và vùng sáng, lệch màu nhẹ đỏ/lam. Cùng ảnh cho cùng hạt.
   - Bước dựng chạy sau hạt cũ, trước vignette. Hạt cũ, quầng cũ, lệch màu (CA) và nâng đen của 25 màu được giảm/bỏ.
4. **Dấu ấn màu phim đậm hơn**: hệ số tách màu vùng tối/sáng 2 → 2,5 và lệch sắc 1,4 → 1,7. HK điện ảnh giảm sắc vùng sáng (0,016 → 0,012) để da vẫn đúng sắc.

## Kết quả (1280 px)
- **Cỏ dưới tán cây (tối):** người và mặt hiện rõ ở mọi màu; nền vẫn giữ chiều sâu.
- **Quán cà phê:** mặt sáng lên, áo khoác đen vẫn đen.
- **Hoa chụp flash đêm:** giữ không khí đêm (không bị nâng thành ảnh ban ngày).
- **Cô gái trên cầu thang (ảnh mờ):** mắt, tóc, bậc thang nét rõ hơn hẳn; ảnh nét khác không bị giải chập.
- **Biển ngược sáng:** chỉ nâng nhẹ, vì Đèn bù sáng giữ nền rất tối (bóng người ngược sáng vẫn là bóng).
- Hết quầng sáng đục và nhiễu bẩn; hạt mịn, giống phim.
- Còn lại: HK điện ảnh làm áo trắng trong bóng ngả lam — là bản sắc của màu này.

## Thời gian (Node, một luồng)
- Đo kế hoạch ≈ 270 ms; giải chập ≈ 1,3–1,45 s ở 1–1,9 MP (chỉ ảnh mờ, một lần, có nhớ); cứu sáng ≈ 140 ms; chất phim ≈ 200 ms ở 1,9 MP.

## Kiểm thử
- `test/film-rescue.test.cjs` (8 mục): đường cong giữ đen/trắng; ảnh tối được nâng, đen thật vẫn đen; ảnh đủ sáng và ảnh flash đêm không đổi; chỉ ảnh mờ thật mới giải chập, không đo dưới 1100 px, bản nháp không giải chập; bộ nhớ kết quả; chất phim 0 không đổi gì, hạt giữ độ sáng, quầng đỏ chỉ sát mép; 25 màu có 3 khóa mới, 90 màu không có; thứ tự tệp, bước dựng, danh sách lưu offline, thanh chỉ ở bản Gọn màu, lưu phiên.
- Cập nhật kiểm thử cũ cho 3 khóa mới: `makeup-lab-session`, `session-transient`, `rim-light`, `thu-nhat` (bước Chất phim đã duyệt).
- `npm test`: 1371 mục, 1368 qua, 0 lỗi, 3 bỏ qua. `npm run source:check` khớp.
- Phiên bản: `ray-photo-20261220-v204-mau-phim-ro-net`.

## v205 — Cứu nét không còn sọc gợn ở vật chuyển động riêng
- **Lỗi:** ảnh cô gái vẫy tay (rung máy gần dọc, vệt ≈ 13 px): sau khi tự cứu nét, bàn tay và mép tóc cạnh tay có sọc ngang mảnh, màu phim (Chi tiết/Độ nét) làm sọc rõ hơn.
- **Nguyên nhân:** gỡ rung dùng một vệt rung cho cả ảnh. Bàn tay chuyển động riêng nên có vệt nhòe ngang của chính nó; gỡ rung theo chiều dọc làm các vệt ấy sắc lại thành sọc mảnh, sát nhau.
- **Đã thử và bỏ:** giảm độ mạnh (còn sọc, mất nét mặt); gỡ kiểu tròn (gợn khắp ảnh); chặn theo khoảng sáng/tối dọc hướng rung; đo mép sắc hơn vệt rung; đo lệch sau khi làm nhòe lại; nén biên độ. Các cách đo không tách được tay khỏi mặt và cầu thang.
- **Sửa:** sau khi gỡ rung, làm mượt phần làm nét dọc hướng rung trên đoạn bằng nửa vệt (`calmAlong`). Sọc mảnh (bước nhỏ hơn nửa vệt) mất đi; mép thật vẫn thu từ rộng một vệt còn khoảng nửa vệt, nên mắt, tóc, cầu thang vẫn nét hơn gốc rõ. Chỉ chạy khi có rung máy; thêm ≈ 0,25 s một lần cho mỗi ảnh mờ.
- **Kiểm thử:** thêm mục "camera shake" trong `test/film-rescue.test.cjs`: ảnh rung 12 px có chèn vật sọc mảnh chu kỳ 9 px. Bản v204 đẩy sọc từ 4,42 lên 5,68 (trượt); bản mới còn 3,21, mép thật vẫn nét hơn.
- Phiên bản: `ray-photo-20261220-v205-cuu-net-khong-soc`.

## v206 — Ngược sáng mở bóng người, tay vẫy hết vệt mờ, HK điện ảnh giữ áo trắng
- **Biển ngược sáng chỉ nâng nhẹ.** Nguyên nhân: Đèn bù sáng (RayClarity fill) cố ý chừa mảng tối ít màu (áo khoác, tóc đen), nên mặt người đứng ngược trời — tối và ít màu — cũng bị chừa.
  - **Sửa:** `lightPlan` có thêm `sil` = ngược sáng thật: nền/trời rất sáng (p99), mảng tối lớn, mà giữa khung không sáng (chân dung flash đêm thì giữa khung sáng nên `sil` = 0).
  - Khi `sil` đủ lớn, `openSilhouette` mở các vùng tối bằng bộ lọc dẫn hướng trên lưới ≤ 160 ô (không quầng quanh người), nhắm sáng tuyến tính ≈ sRGB 0,30, ấm nhẹ, bớt bão hòa chút ít, giữ trời (gối vùng sáng từ 0,55).
  - Trên ảnh người dùng chỉ ảnh biển có `sil` 0,81; rừng 0,21 và 0,18 (gần như không chạy); hoa đêm, quán cà phê, cỏ = 0. Thêm ≈ 0,15–0,25 s.
- **Mép ngón tay còn vài đường mờ (v205).** Hộp làm mượt có thùy phụ nên vẫn khuếch đại một vài tần số (hộp 0,8 vệt làm vân vật ×1,24 trong mô hình).
  - **Sửa:** `calmAlong` dùng chuông Gauss rộng 0,25 vệt. Trong mô hình vân ngẫu nhiên: vân vật ≈ ×1,00–1,02 (v205 ×1,10, v204 ×1,66), mép thật vẫn nét ×1,19.
  - Trên ảnh cô gái vẫy tay: ngón tay sạch, mắt/tóc/cầu thang vẫn nét như v205. Thêm ≈ 0,6 s một lần cho mỗi ảnh rung máy (có nhớ).
- **HK điện ảnh làm áo trắng trong bóng ngả lục lam.** Nguyên nhân là xoay dải lam (230°) −18 (ánh trời trên áo trắng bị xoay thành lục lam), không phải tông bóng xanh két.
  - **Sửa:** xoay −18 → −6. Áo trắng lại trắng; vùng tối vẫn xanh két, lá vẫn ngả lục lam. Chỉ `gon-hk` đổi trong `preset-bases.mjs`.
- **Kiểm thử:** `test/film-rescue.test.cjs` (10 mục). Thêm mục ngược sáng (mặt sáng lên, trời giữ, flash đêm và ảnh tối thường không bị coi là ngược sáng). Mục "camera shake" đổi sang vân ngẫu nhiên giống tay thật (sọc sin chu kỳ 9 px không phân biệt đúng): bản v205 trượt (×1,08), v206 qua.
- Phiên bản: `ray-photo-20261220-v206-nguoc-sang-tay-vay`.
