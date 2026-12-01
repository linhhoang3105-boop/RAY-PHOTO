# Hết viền sáng quanh người khi AI Composer đánh sáng — v138

## Phản hồi

"Ảnh sửa bị viền sáng rõ." "Ảnh gốc không có. Độ đánh sáng AI rất tốt, nhưng chỉ có viền lộ thôi." Kèm ảnh gốc và ảnh sửa: cô gái ngồi trên vách núi trước thung lũng sương, và cô gái trong quán cà phê.

## Đo

Chỉ số viền = (đổi sáng ở dải nền sát người, cách mép 0,3–2,5% chiều ngang) − (đổi sáng ở dải xa hơn, 4–8%). Đổi sáng = ảnh sau Độc bản AI − ảnh gốc, đo trên khung xem trước, theo bản đồ người của RayVision.

Trên ảnh vách núi, tắt lần lượt từng lớp cho thấy phần lớn viền (2,4 / 3,6) đến từ lớp **Hậu cảnh** (`depth`: làm tối −0,38 EV, khử mờ 0,37, chừa người). Phần còn lại đến từ **Cây cối** (`palette-vegetation`) và đường bao người.

## Nguyên nhân

1. **Khử mờ chỉ ở hậu cảnh vẫn ước lượng sương từ cả người.**
   - Kênh tối (lọc lấy điểm tối nhất) và guided filter (bán kính ~9 ô trên lưới 256) thấy chủ thể tối cạnh nền sương.
   - Nền sát người vì thế bị coi là "ít sương", khử ít hơn: một dải mờ sáng hơn quanh người.
2. **Đường bao người dựng thô:** lưới 128 px, ngưỡng 0,45, tối đa 232 điểm, mép mềm 0,36. Đường bao phình ra ngoài tóc/thân, nên dải nền đó được xử lý như người.
3. **Lớp "Đánh tối viền & hậu cảnh" ép mép mềm ≥ 0,6** khi chừa người, nên một dải rộng quanh người không bị dìm.
4. **Vùng màu cảnh (trời/cây/đất) dựng trên lưới 112 px và chừa mọi điểm gần người.** Màu cảnh (thường kèm làm tối 0,1–0,45 EV) dừng cách người một khe.

## Sửa

- **`clarity-core.js` `dehazeField(..., area)`, `apply({area})`**: khi khử mờ chỉ trong một vùng, sương được ước lượng chỉ từ vùng đó.
  - Ô ngoài vùng, và ô trong khoảng r0+1 quanh chúng, không tham gia tìm kênh tối, màu sương và cân màu.
  - Độ truyền và độ sáng dẫn hướng của các ô đó được điền từ nền xung quanh (trung bình có trọng số, nới dần) trước guided filter.
  - Khử mờ toàn ảnh đi đúng đường cũ.
- **`clarity-adapter.js`**: lớp có vùng (`RayAdjustScope.scoped`) truyền độ phủ của vùng làm `area`. Khóa bộ nhớ đệm có thêm vùng.
- **`ai-composer-core.js` `describeRegion`**: đường bao người trên lưới 384 px, ngưỡng 0,62 (lùi nhẹ vào trong mép mềm), tới ~900 điểm, mép mềm 0,24. Lớp `sculpt-burn` dùng đúng mép của vùng người, bỏ mức tối thiểu 0,6.
- **`ai-composer-regions.js`**: điểm thuộc người được giao cho vùng cảnh gần nhất, chỉ để vẽ hình vùng (số đo màu vẫn bỏ qua người). Vùng người được trừ chính xác bằng `adjustRegionStack`, nên màu cảnh đi sát tới mép người.

## Kết quả (chỉ số viền, 4 phương án Độc bản)

| Ảnh | v137 | v138 |
|---|---|---|
| Vách núi sương | 4,3–5,4 | **0,5–1,3** |
| Quán cà phê | 3,0–4,3 | **1,3–2,2** |
| Ảnh tổng hợp (khử mờ 0,6, người tối giữa nền sương) | 6,8 | **0,0** |

- Phần còn lại là vùng tối dần có chủ đích quanh chủ thể (đánh tối viền hình elip, vùng sáng trên người) và dải chuyển mềm vài điểm ảnh ở mép.
- Mức nâng sáng người giữ nguyên, ví dụ vách núi +7,4 / +5,6 / +11,8 / +8,3 mức theo phương án.
- Bản lưu đầy đủ dùng cùng cách tính.

## Kiểm chứng

- `test/subject-halo.test.cjs` (3 bài):
  - Khử mờ theo vùng không để dải nền "ít sương" quanh người tối, nền vẫn được khử. Không có vùng thì kết quả như cũ.
  - Đường bao người không lấn ra nền quá 4 px, vùng màu cảnh phủ sát mép người mà người vẫn được trừ ra.
  - Đánh tối viền dùng đúng mép vùng người.
- Cập nhật bài cũ:
  - Đường bao người được tới 1024 điểm.
  - Đánh tối viền theo mép vùng người.
  - Mã băm đóng băng của ảnh mẫu `ai-composer-severe` được đóng băng lại; thay đổi nằm quanh mép người.
- Chưa thử trên iPhone/Android thật.
