# Makeup: chạm vào ảnh không còn vỡ, nhảy — v145

## Phản hồi

"Phần Makeup sao cứ chạm vào ảnh là ảnh bị nhảy, vỡ? Trước ở V5.90 có thế đâu."

## Nguyên nhân

- Trong bản tích hợp RAY (`source/makeup-lab/preview.js`), **mọi** lần ảnh dựng lại đều đi hai bước:
  1. Hiện ngay một khung nhẹ 420 px (máy tính: 640 px).
  2. 0,18 giây sau mới hiện khung nét (điện thoại: 853×1280 với ảnh dọc).
- Khung nhẹ chỉ nên dùng khi kéo thanh trượt, nhưng lại chạy cả khi chạm vào ảnh: vẽ bút, kéo điểm, che khuyết điểm, vẽ ánh sáng, chọn người, Cận mặt, đổi công cụ.
  - Ảnh vỡ trong lúc ngón tay còn trên ảnh, rồi nhảy sang bản nét khi nhấc tay.
  - v143 làm khung nét nét hơn (tới 1280 px), nên khoảng cách giữa hai khung càng dễ thấy.
- **Cận mặt:** khung nhẹ 420 px của cả ảnh bị phóng 3–4 lần, nên vỡ rất rõ. Khung ổn định khi phóng cũng chỉ 1536 px, thấp hơn khung phóng 2048 px của V5.90.
- V5.90 gốc luôn dựng ngay ở độ nét đầy đủ. Chỉ khi kéo thanh trượt trên ảnh rất lớn (trên 1,6 triệu điểm) nó mới dựng nhẹ.

## Sửa (`source/makeup-lab/preview.js`)

- Khung nhẹ chỉ dùng khi ngón tay đang kéo thanh trượt (`state.sliderDrag`), như V5.90.
  - Chạm, vẽ, kéo trên ảnh, Cận mặt, đổi công cụ: dựng thẳng ở độ nét đầy đủ, không qua khung vỡ.
  - Nhấc tay khỏi thanh trượt: khung nét dựng ngay ở khung hình kế tiếp (trước đây đợi 0,18 giây).
- Cận mặt (phóng > 125%):
  - Khung ổn định dựng đúng cỡ khung phóng: điện thoại 2048 px, máy tính 3072 px, như V5.90.
  - Kéo thanh trượt khi đang phóng: khung nhẹ tăng theo mức phóng (420 × mức phóng, tối đa 4 lần), không vỡ ô vuông.
- Thuật toán trang điểm V5.90 giữ nguyên. Bộ đệm 2 khung và các khóa dựng lại giữ như cũ.

## Đo (trình duyệt giả lập iPhone 13, ảnh chân dung 1179×1769)

Chỉnh tay → Má · môi → Bút vẽ, vẽ một nét trên má, rồi Cận mặt:

| | v144 | v145 |
|---|---|---|
| Các khung trong lúc vẽ | 280×420 (vỡ), một lần 853×1280 giữa chừng, rồi 853×1280 khi nhấc tay | Toàn bộ 853×1280 |
| Cận mặt | 280×420, rồi 1024×1536 phóng lên 1179×1769 | Một khung 1179×1769 |

- Mỗi khung nét tốn nhiều thời gian hơn khung nhẹ, nên nét bút đi theo ngón tay thưa hơn một chút. Đây cũng là cách V5.90 làm.
- Trình duyệt thử vẽ bằng phần mềm (chậm hơn iPhone nhiều), nên không dùng số thời gian ở đây để kết luận tốc độ trên máy thật.

## Kiểm chứng

- `test/makeup-lab-preview.test.cjs`:
  - Chạm/vẽ/kéo trên ảnh và Cận mặt không hiện khung thấp.
  - Kéo thanh trượt vẫn gộp thành một khung nhẹ, và nhấc tay dựng ngay khung nét.
  - Cỡ khung khi phóng theo đúng cỡ khung phóng.
- Toàn bộ kiểm thử Makeup: 95 bài.
- Chưa thử trên iPhone thật.
