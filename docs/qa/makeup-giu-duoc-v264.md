# v264 · Makeup xong là giữ được

Người dùng báo: "makeup xong sao k áp dụng được".

## Lỗi

1. Makeup cho dùng ngay khi thấy mặt, còn AI tách da, tóc (tệp 16 MB) chạy tiếp ở nền. Bấm "Xong" lúc đó thì nút im lặng chờ AI xong,
   không báo gì và không có hạn. Mạng chậm hoặc đứng thì chờ mãi: makeup thấy trên ảnh mà không giữ vào được.
2. Mỗi lần app lên bản mới, kho trong máy bị xóa cả tệp AI nên phải tải lại. Ngay cả khi tệp đã có trong máy, app vẫn hỏi mạng trước,
   nên mạng đứng là AI đứng theo.
3. Nút "‹" bỏ makeup vừa làm mà không nhắc.

Hai lỗi đầu có từ trước v263; ngay sau mỗi bản mới thì dễ gặp nhất. Chưa xác nhận được trên chính điện thoại của người dùng.

## Sửa

- `source/makeup-lab/integration.js` `raySendDocument()`: đang chờ thì nút ghi "Đang giữ…" kèm một dòng báo; AI xong là tự giữ. Bấm lần nữa, hoặc
  quá 10 giây, thì giữ ngay makeup đang thấy. Đang quét lại mặt thì chờ quét xong rồi giữ, không bỏ qua cú bấm.
- `rayFinishSkin()` (`lab.js`): makeup giữ trước khi tách xong da, tóc thì lần mở lại sẽ tách nốt, không dò mặt lại.
- `rayLeave()`: có chỉnh gì thì "‹" nhắc một lần, bấm lần nữa mới bỏ. Chưa chỉnh gì thì thoát ngay như cũ.
- `dist/sw.js`: tệp AI nhận diện (`vendor/mediapipe`) nằm kho riêng `ray-ai-mediapipe-<dấu của assets.json>`, lấy từ máy trước. Lên bản mới không
  tải lại; tệp đã tải ở bản cũ được chuyển sang. Đổi tệp AI thì phải đổi tên kho và bỏ bước chuyển (bài kiểm sẽ báo).

## Đã thử

- Khổ iPhone, ảnh hai người, chặn hẳn tệp tách da: bản cũ bấm "Xong" không bao giờ đóng; bản mới giữ sau 10 giây, hoặc ngay khi bấm lần hai.
- Lên từ v263 sang v264 rồi cho mạng đứng: bốn tệp AI lớn đọc từ máy, không hỏi mạng lần nào. Bản cũ cùng cảnh đó đứng cả bốn.
- Nút "‹", mở lại makeup, tiếng Anh: chạy đúng.
- `test/makeup-giu-duoc-v264.test.cjs`.

## Giới hạn

- Makeup giữ trước khi tách xong da, tóc thì lớp nền có thể chờm nhẹ lên tóc mái hoặc gọng kính, đúng như lúc xem. Mở lại Makeup, chờ vài giây rồi
  bấm "Xong" là gọn.
- Lần đầu dùng trên một máy vẫn phải tải tệp AI.
