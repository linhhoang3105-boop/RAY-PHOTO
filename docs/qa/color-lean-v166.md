# v166 — AI tạo màu gọn: chỉ phối màu, màu chồng ngẫu nhiên, đèn người & mặt thành thanh riêng

Phản hồi người dùng (sau v165):
- Các phong cách màu vẫn quá nặng.
- Cứu sáng để AI Cứu sáng lo; phối màu chỉ phối màu.
- Giảm lớp để cơ bản nhưng độc đáo, có thể chồng màu ngẫu nhiên sau khi phân tích ảnh.
- Đèn chiếu tách ra thanh riêng, tập trung vào người và mặt.

## Trước (v165)
- Ảnh cỏ tối, người ngồi ngược nắng: Giờ vàng 11 lớp, Độc bản AI 15 lớp.
- Mỗi lớp là một lượt dựng đủ ảnh. Ngoài lớp đèn, kiểu màu vẫn còn:
  - lớp tách nền (`depth`), lớp tạc khối (`sculpt-burn`/`sculpt-light`), đèn nhấn;
  - các lớp hoàn thiện riêng (`texture`, `clarity`);
  - đủ bốn vùng màu cảnh (trời, mây, cây, cảnh nền) cùng lúc;
  - lớp tông cảnh tách riêng.

## Sửa — `ai-composer-core.js`
- `compact(plan, a)` chạy cuối `generate()` cho mọi kiểu màu, kể cả Độc bản AI:
  - **Chỉ màu**: bỏ các lớp ánh sáng người/cảnh: `subject`, `depth`, `sculpt-*`, `accent-light`, `backlight-fill`, `face-N` và `face-*-N`.
    - Giữ `face-skin-N`, lớp "Màu da dưới ánh sáng" (chỉ đổi màu, không đổi sáng), tối đa ba mặt lớn nhất.
  - **Gộp lớp toàn ảnh**:
    - `texture` và `clarity` cộng vào `balance`, đổi tên thành "Cân bằng & chất ảnh". Lớp chừa mặt chỉ được gộp mức nhẹ (`sharp`/`printClear` ×0,4, `detail` ×0,5) để da không bị làm sắc.
    - `tone-scene` cộng vào `tone` khi cả hai đều toàn ảnh.
  - **Màu chồng ngẫu nhiên theo ảnh**:
    - Bốc tối đa hai lớp màu từ các vùng màu mà phân tích tìm thấy: trời, cảnh nền, cây cối, và ánh sáng màu `light`. Mây chỉ được bốc khi không còn vùng nào khác.
    - Trọng số theo độ tin cậy của vùng.
    - Hạt bốc gồm hạt phương án, dấu vân tay ảnh và tên kiểu. Vì vậy:
      - mỗi lần "Phối lại", mỗi phương án và mỗi kiểu ra một tổ hợp khác;
      - cùng ảnh, cùng hạt thì luôn ra cùng một tổ hợp.
    - Golden Hour và Soft Dream luôn giữ lớp nắng màu `light`, vì đó là màu của kiểu.
  - Mọi lớp còn lại có `targetIntent.baseline` khớp tham số mới, nên "Thích ứng với ảnh này" chuyển đúng phần đã chỉnh.
- **Đèn chiếu người & mặt** (`person-light`):
  - Dùng bộ mô tả Cứu sáng v2 của chính ảnh, như v165: chế độ tự nhiên, không nâng cảnh, không flash, `faceLight` trong vùng da AI.
  - Thay đổi so với v165:
    - Lớp này luôn có khi ảnh có người và có phép đo, kể cả mặt đủ sáng (mức tối thiểu 0,8 EV, giảm theo nhiễu).
    - **Mặc định tắt**, không tốn lượt dựng nào.
    - Không chịu "Cường độ tổng": mức của nó là thanh riêng (`rayRecoveryAmount`).
    - Áp công thức sang ảnh khác: đo lại người của ảnh mới, giữ bật/tắt và mức người dùng đã chọn.
- Cứu sáng & nét, Khôi phục chi tiết, Cứu phim và Ngược sáng cũ không đổi. Có test so trùng hoàn toàn với bản dựng đủ.
- `generate(..., {compact:false})` vẫn cho bản dựng đủ, dùng cho:
  - `adapt()`, so phần thay đổi theo ảnh;
  - bước dựng bên trong của Độc bản AI;
  - các test của từng tầng dựng.
- Công thức đã lưu (nhiều lớp) mở lại y nguyên: chỉ lấy các lớp trong công thức, không thêm lớp nào.

## Sửa — `ai-composer-ui.js`
- Thanh mới **"Đèn chiếu người & mặt"** ngay dưới "Cường độ tổng" trong bảng AI tạo màu:
  - 0 = Tắt; 1–100 % = mức đèn.
  - Chỉ hiện khi phương án có người được đo. Ẩn ở Cứu sáng & nét, vì kiểu đó tự cứu sáng.
- Lớp đèn đang tắt không được vẽ thành lớp RAY. Công thức gắn vào lớp đầu tiên thực sự được vẽ.

## Đo (ảnh cỏ tối 3546×2358, Chromium giả iPhone 13, dựng đủ cỡ)
| Kiểu | v165 | v166 (đèn tắt) | v166 + đèn 100 % |
|---|---|---|---|
| Giờ vàng | 11 lớp · 6,8 s | 5 lớp · 4,0 s | 6 lớp · 5,0 s |
| Độc bản AI | 15 lớp · 8,8 s | 6 lớp · 4,4 s | 7 lớp · 4,9 s |

Mặt (OKLab L, sắc), gốc 0,195:
| Kiểu | v165 | v166 + đèn 100 % | v166 đèn tắt |
|---|---|---|---|
| Giờ vàng | 0,357 / 40° | 0,357 / 40° | 0,271 / 34° |
| Độc bản AI | 0,309 / 30° | 0,307 / 30° | 0,230 / −44° |

- Ở Độc bản AI khi đèn tắt, mặt vẫn tối và hơi ám tím lạnh vì lớp tông lạnh (`tone`).
- Lớp "Màu da dưới ánh sáng" kéo sắc mặt từ −67° về −44°. Nó chặn ở vùng rất tối để không nhuộm mắt và tóc, nên không kéo hết được.
- Với ảnh ngược sáng, kéo thanh đèn lên.

## Kiểm tra
- `test/ai-composer-compact.test.cjs`, 8 test:
  - kiểu màu không còn lớp ánh sáng, tối đa 7 lớp màu, ít hơn bản dựng đủ;
  - `texture` đã gộp vào `balance`;
  - tối đa hai màu chồng, khác nhau giữa các lần phối và giữa các kiểu, cố định theo hạt;
  - Golden Hour và Soft Dream giữ lớp nắng;
  - các kiểu cứu sáng không đổi;
  - đèn tắt mặc định, "Cường độ tổng" không kéo mức đèn, lưu và mở lại giữ mức;
  - áp sang ảnh khác giữ bật/tắt và mức, đo lại người, không thêm lớp;
  - giao diện có thanh đèn và không vẽ lớp đèn khi tắt.
- `test/ai-composer-person-lamp.test.cjs` cập nhật cho v166: đèn tắt mặc định; không có phép đo thì không có đèn và cũng không có lớp nâng sáng người.
- Các test kiểm tra từng tầng của bộ dựng đủ (core, signature, render, curation, tone-variants, subject-halo, backlight, person-light, ui, runtime) dùng `compact:false`, hoặc kiểm tra số lớp gọn mới.
- Toàn bộ `npm test`: 1208 qua, 3 bỏ qua, 0 lỗi.
- `source:check`: động cơ phim giữ nguyên byte (`scriptSHA256 fa217238…`).
- Cache `ray-photo-20261208-v166-color-lean`.
