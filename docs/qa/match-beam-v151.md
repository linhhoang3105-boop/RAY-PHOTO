# Bắt màu ảnh mẫu: chép ánh nắng bằng công cụ Tia sáng, mềm, xoay được — v151

## Yêu cầu

"Chép ánh nắng ánh sáng bằng công cụ tia sáng? Nhưng mềm mại và giống ảnh? Có nút xoay để điều chỉnh tia nắng."

## Dùng thế nào

1. **Bộ lọc** → **Ảnh mẫu** → **＋ Bắt màu** → chọn ảnh mẫu.
2. Bật **Chép cả ánh sáng của ảnh mẫu**, rồi chọn kiểu:
   - **Tia nắng** (mặc định): công cụ Tia sáng của RAY.
   - **Quầng nắng**: lớp Nắng tỏa tròn như v150.
3. **Bắt màu** → một tia nắng mềm, đầu hẹp ở nguồn sáng của ảnh mẫu, đuôi loe chiếu vào giữa cảnh và nhạt dần. Độ sáng và màu tia (ấm/trắng) theo ánh sáng của ảnh mẫu.
4. **☀ Đổi ánh sáng** → mở **Điều chỉnh → Sáng/tối vùng**, hiện khung tia trên ảnh:
   - Kéo tia để dời.
   - Kéo nút **↻** để xoay hướng nắng chiếu (nhãn "Tia sáng · 114°" cho biết góc).
   - **Mềm viền**: tia mềm hơn hay rõ hơn. **Phơi sáng vùng**: độ sáng tia. **Sắc ấm vùng**: màu nắng. **Độ đậm hiệu ứng**: đậm nhạt.
5. **Cường độ tổng** co/giãn cả màu và độ sáng tia. Bắt màu lại không kèm ánh sáng thì tia do lần trước đặt được gỡ; tia bạn tự vẽ thì giữ.

## Bộ máy

- **`color-match-core.js` `beamParams(light, {width, height, strength})`:**
  - Ánh sáng đo được (`measureLight`, v150) → thông số Tia sáng (`toneLocalShape:'beam'`).
  - Đầu tia ở nguồn sáng, hướng về giữa cảnh (50% ngang, 58% dọc).
  - Dài ≈ 1,5 lần khoảng cách nguồn → giữa cảnh; nửa rộng đuôi = 17% chiều dài.
  - `toneLocalFeather` 0,85 (rất mềm).
  - `toneLocalEV` 0,15–1,3 theo độ nổi của nguồn sáng.
  - `toneLocalWarmth` 0–0,6 theo màu ánh sáng.
  - Khung `F` tính theo đúng cỡ ảnh đang sửa.
- **Màu ánh sáng** đo trên các ô sáng nhất quanh nguồn (mặt trời, mây được rọi), không lẫn màu trời xanh xung quanh.
- **`color-match.js`:**
  - Hai kiểu ánh sáng (máy nhớ lựa chọn).
  - Khi bảng chỉnh đang dùng chung vùng cho Trong vùng / Ngoài vùng, tự dùng Quầng nắng để không ghi đè vùng của bạn.
  - Khi đo ảnh đang sửa, tạm bỏ tia của lần bắt màu trước.

## Thử trên ảnh của bạn (trình duyệt giả lập iPhone 13)

| Ảnh mẫu | Ảnh đang sửa | Kết quả |
|---|---|---|
| Cối xay gió ngược nắng | Vách đá | Tia nắng mềm từ trên trái chiếu xuống thung lũng và cô gái (63°); xoay ↻ thêm 60° → tia đổi hướng |
| Cô gái đường rừng | Cô gái phố | Tia sáng mềm từ trên phải (114°), ảnh sáng trong như ảnh mẫu |

## Còn hạn chế

- Một tia rộng mềm, không phải chùm nhiều tia lọt qua lá.
- Nút ↻ xoay quanh giữa tia (cách của công cụ Tia sáng sẵn có). Muốn giữ đầu tia ở nguồn sáng thì xoay rồi kéo tia lại.
- Chưa thử trên iPhone thật.

## Kiểm chứng

- `test/color-match.test.cjs`, bài mới:
  - Tia mềm (Mềm viền ≥ 0,8), đầu tia đúng nguồn sáng, chiếu xuống phải khi nguồn ở trên trái.
  - Là một tia chứ không phủ cả ảnh; vùng tia theo đúng bộ máy Sáng/tối vùng (giữa tia sáng lên, góc xa không đổi).
  - Ánh nắng ấm cho tia ấm; không có nguồn sáng thì không có tia; Cường độ co theo thanh.
- Trình duyệt: Bắt màu tạo tia; ☀ mở Sáng/tối vùng với khung tia và nút ↻; xoay đổi góc.
- Toàn bộ `npm test`.
