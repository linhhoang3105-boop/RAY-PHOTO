# Bản Gọn màu — v125

## Yêu cầu

Rà soát 90 màu Bộ lọc, gom các màu na ná nhau thành một, làm cho sắc nét và đậm đà. Bộ gọn chạy ở một link GitHub riêng, không đè lên link gốc 90 màu.

- App đầy đủ 90 màu: https://linhhoang3105-boop.github.io/RAY-PHOTO/dist/ (không đổi)
- Bản Gọn màu: https://linhhoang3105-boop.github.io/RAY-PHOTO/gon-mau/
- Link gốc https://linhhoang3105-boop.github.io/RAY-PHOTO/ vẫn là tệp `index.html` cũ ở gốc repo (không đổi).

GitHub Pages của repo xuất bản thẳng từ nhánh `main` (chế độ nhánh). Quy trình Pages bằng Actions thêm ở v124 bị gỡ: nó xuất bản vào cùng site và tranh với chế độ nhánh, có lúc đè link gốc.

## Cách gom

1. Dựng cả 90 màu bằng engine RAY trên một bảng màu chuẩn: 8 dải màu × 3 mức sáng/độ rực, 4 tông da, thang xám 8 bậc. Tắt hạt, tối góc, vệt sáng, bụi và lệch màu viền để chỉ so màu.
2. Đo khoảng cách OKLab trung bình giữa từng cặp. Cặp gần nhất ở bộ 90 màu chỉ cách 0,004 (P400 ~ Biển nắng); nhiều cặp dưới 0,01 gần như không phân biệt được trên ảnh thật.
3. Gom chặt (complete linkage, ngưỡng 0,02: mọi cặp trong một nhóm đều cách nhau ≤ 0,02). Gốc luôn đứng riêng. Kết quả được kiểm bằng mắt trên ảnh phố của người dùng.
4. Mỗi nhóm lấy màu đại diện nhất (medoid, tổng khoảng cách tới các màu cùng nhóm nhỏ nhất).
5. Chỉnh **sắc nét, đậm đà** từ màu đại diện:
   - tương phản +0,08 (màu phẳng: ×0,4 + 0,03);
   - độ rực +0,08;
   - nhiệt màu, tông xanh/hồng, tách tông ×1,25;
   - đen bạc ×0,55, quầng ×0,6, bóng ×0,5, hạt ×0,4, bụi ×0,3, vệt sáng ×0,6, lệch màu ×0,5;
   - bỏ Mềm chi tiết, thêm Chi tiết 0,22; bỏ khung scan, riêng Mảnh nhớ (Polaroid) giữ khung.
6. Đo lại sau khi chỉnh: Hồng Hàn trùng Gốc (0,006), Portra ấm ~ Phim 80s ấm, Nhật sương ~ Xám âm u nên được gộp thêm. Kết quả cuối: **25 màu + Gốc**, cặp gần nhất 0,015 (Trong veo ~ Phim trung tính).

## Bộ màu

| Màu | Nhóm | Gồm |
|---|---|---|
| Trong veo | Trong & dịu | Trong veo, Đồng cỏ, Châu Âu, Trung Quốc |
| Phim trung tính | Trong & dịu | Nhật Bản 3, Xanh bạc hà, Ống kính chuẩn, Khoảng trời, Thập niên 90, Rò sáng, Ngọt ngào |
| Portra ấm | Trong & dịu | Ngọc Diệp, Ngõ nắng, Tan Học, Hiên nhà, Hồng mơ, Ngày vàng, Rêu nắng, Mờ ảo, Studio ấm, Phim 80s, Ấm, Mơ chiều |
| Điện ảnh rực | Nóng – lạnh | Trong xanh, Vườn sau mưa, Phim 36, Nắng lụa, Hồng sương, Vườn nắng, Teal & Orange, Điện ảnh, Phố đêm mưa |
| Cinestill lạnh | Nóng – lạnh | Sương lam, Phố lên đèn |
| Lam trời | Nóng – lạnh | Trời xanh, Blue 2, Ám lam |
| Vàng hoài cổ | Nóng – lạnh | Phim vàng, Chiều muộn, Nắng cũ, Nắng hanh |
| Thu Nhật | Nóng – lạnh | giữ riêng: Thu Nhật |
| Fuji lục | Xanh & đất | Bóng lá, Lá non, Gió sớm, Phim hết hạn |
| Nâu cà phê | Xanh & đất | Nắng xuyên lá, Chiều nghiêng, Cacao, Nắng cửa sổ, Nắng mật, Cà phê |
| Sương lạnh | Pastel & sương | Nhật Bản, Nhật Bản 2, Sương sớm, Mây ngọc, Phố mưa, Ngày âm u, Biển xám |
| Pastel hồng | Pastel & sương | Lụa hồng, Biển nắng, Miền ký ức, Máy số cũ, Hàn Quốc, Jelly, Tiệc tùng, Hồng phấn |
| Ảnh rửa tiệm | Pastel & sương | Ảnh rửa tiệm, Hậu trường, Ảnh rửa tiệm 2 |
| Mảnh nhớ | Pastel & sương | giữ riêng: Mảnh nhớ |
| Tương phản GR | Trầm & sâu | Kẹo nắng, Phố lặng, Ô cửa |
| HK điện ảnh | Trầm & sâu | HK điện ảnh, Nắng 98 |
| Ráng hạ | Trầm & sâu | giữ riêng: Ráng hạ |
| Ngày trong | Trầm & sâu | giữ riêng: Ngày trong |
| Nắng Phố | Trầm & sâu | giữ riêng: Nắng Phố |
| Ngược nắng HK | Ánh sáng | HK phim cũ, Ngược nắng |
| Đêm flash | Ánh sáng | Mờ ảo 2, Tiệc đêm, Đêm flash |
| Flash trắng | Ánh sáng | Đêm flash 2, Flash trắng |
| HK đêm | Ánh sáng | giữ riêng: HK đêm |
| Đen trắng | Đơn sắc | giữ riêng: Đen trắng |
| Sepia | Đơn sắc | giữ riêng: Sepia |

## Kiến trúc

- `dist/darkroom/preset-curated.js`: dữ liệu 25 màu (id `gon-…`, màu đại diện `base`, danh sách `from`, thông số đã chỉnh).
- `dist/darkroom/filter-set.js`: chọn bộ màu, mặc định `full`. `?bo-loc=gon` bật Gọn màu và giữ trong `sessionStorage` của tab (trang chủ và khung chỉnh ảnh cùng dùng); `?bo-loc=day-du` trở lại 90 màu. Khi bật, tiêu đề trang có thêm " · Gọn màu".
- `gon-mau/index.html` (gốc repo): trang chuyển tới `../dist/?bo-loc=gon#home`, nên link riêng chạy trên chế độ nhánh mà không phải sao chép thêm 129 MB bản build.
- `preset-catalog.js`: ở chế độ `curated`, Bộ lọc hiển thị Gốc + 25 màu theo thứ tự nhóm; chế độ `full` giữ nguyên 90 màu và thứ tự cũ.
- `scripts/build-preset-bases.mjs`: thêm 25 màu vào danh sách nền, để công thức, Màu của tôi và mã chia sẻ dùng được ở cả hai bản. `dist/presets.json` (trang chủ bản gốc) không đổi.
- Trang chủ đọc `presets-gon-mau.json` (sinh bởi `build-preset-bases.mjs`) khi ở chế độ Gọn màu.
- Cho hosting tĩnh khác: `scripts/build-curated-web.mjs` (`npm run build:pages`) tạo `build/web/gon-mau` cạnh bản gốc, với:
  - tệp chọn bộ màu `curated`;
  - danh sách màu trang chủ riêng;
  - tên cache `ray-gon-mau-…` (hai service worker không xóa cache của nhau);
  - tên ứng dụng "RAY PHOTO · Gọn màu".

Hai bản cùng tên miền nên dùng chung Album, nháp và Màu của tôi trên thiết bị.

## Kiểm chứng

- `test/preset-curated.test.cjs` (6 bài):
  - đủ 89 màu, mỗi màu thuộc đúng một màu gọn, bộ 90 màu không đổi;
  - mỗi màu gọn sắc và đậm hơn màu đại diện;
  - qua engine RAY, các màu gọn cách nhau và cách Gốc > 0,012;
  - màu gọn hợp lệ trong công thức và mã chia sẻ;
  - bản build Gọn màu có tệp chọn bộ màu, danh sách trang chủ, cache và tên ứng dụng riêng;
  - `?bo-loc=gon` giữ Gọn màu cho cả tab, mặc định vẫn 90 màu, trang `/gon-mau/` chuyển đúng.
- Chromium (Playwright), phục vụ gốc repo tại `/RAY-PHOTO/` như chế độ nhánh:
  - `/RAY-PHOTO/gon-mau/` chuyển tới `/dist/?bo-loc=gon#home`: trang chủ "25 bộ lọc màu", khung chỉnh ảnh 26 nút màu;
  - `/RAY-PHOTO/dist/`: trang chủ "89 bộ lọc màu", 90 nút màu;
  - bản build tĩnh `build/web/gon-mau`: chọn Điện ảnh rực áp tương phản 0,38 và Chi tiết 0,22;
  - không có lỗi JavaScript, không thiếu tệp.
- Hồi quy toàn bộ `npm test`: **924 bài, 922 đạt, 0 lỗi, 2 bỏ qua**.
