# Makeup Lab giữ ảnh ở khung lớn sau khi nhận diện mặt — v131

## Yêu cầu

"Sửa giao diện, giữ code chính: khi nhận diện mặt xong, giữ nguyên ảnh ở khung lớn" (ảnh chụp iPhone: ảnh co thành ô nhỏ, bảng chiếm gần hết màn hình).

## Nguyên nhân

Trên điện thoại, Lab có chế độ `sheet-auto` (V5.80): khi bảng chỉnh bị cuộn xuống quá 28 px, bảng tự nâng cao để thấy thanh trượt, ảnh co còn khoảng 165 px hoặc 30% chiều cao màn hình. Chế độ này dành cho lúc người dùng tự kéo bảng. Nhưng khi mở ảnh từ RAY, Lab tự cuộn bảng tới mục AI (cuộn tới 573 px). Sau khi nhận diện mặt xong, Lab lại tự cuộn thêm một lần. Bộ xử lý cuộn không phân biệt nên coi đó là người dùng kéo, bật `sheet-auto`, và ảnh co lại.

Đo trên khung 402×874 (iPhone, mật độ 3) với ảnh 1206×1809: vùng ảnh cao 205 px, ảnh hiển thị 128×192 px.

## Sửa (chỉ giao diện)

- `source/makeup-lab/lab.js`: theo dõi thao tác của người dùng trên bảng (chạm, kéo, lăn chuột, nhấn, phím). Bảng chỉ nâng khi có thao tác trong 1,5 giây trước lần cuộn. Lab tự cuộn thì không nâng.
- `source/makeup-lab/integration.js`: mỗi lần RAY mở ảnh vào Lab, bỏ trạng thái `sheet-auto` còn sót, để ảnh bắt đầu ở khung lớn.
- Dựng lại `dist/darkroom/makeup-lab/app.mjs` bằng `scripts/build-makeup-lab.mjs`; `--check` khớp nguồn. Nhận diện, makeup và tài liệu Lab không đổi.

## Kết quả

| | Trước | Sau |
|---|---|---|
| Vùng ảnh (cao) | 205 px | 384 px |
| Ảnh hiển thị | 128×192 px | 247×370 px |

Bạn kéo bảng xuống thì bảng vẫn nâng lên như cũ; kéo về đầu thì ảnh lớn lại. Nút "Mở rộng" và "Thu gọn" giữ nguyên.

## Kiểm chứng

- `test/makeup-lab-layout.test.cjs`: kiểm tra có điều kiện "chỉ cuộn của người dùng", có bước xóa `sheet-auto` khi mở ảnh, và bản dựng chứa cả hai.
- Kiểm thử Makeup Lab, bản đồ nguồn và photo-edit: 93 bài đạt.
- Chromium khung iPhone: nhận diện xong, ảnh giữ 247×370. Cuộn bằng tay thì bảng vẫn nâng (`sheet-auto`).
- Hồi quy toàn bộ `npm test`: **942 bài, 940 đạt, 0 lỗi, 2 bỏ qua** (suy luận LaMa tùy chọn).
- Chưa thử trên iPhone thật.
