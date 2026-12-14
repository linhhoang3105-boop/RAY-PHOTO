# v189 — Sóng/lọn hết "vân đá"

## Phản hồi
Ảnh chụp màn hình IMG_7175: cô gái áo hồng, tóc nhuộm đỏ nâu, bật Xoăn sóng.
"Sóng chưa ổn đâu bà, như vân đá."

## Nguyên nhân
- Ảnh gốc mềm, hơi mờ. Tóc không có sợi rõ, chỉ có các mảng sáng tối loang (độ đồng hướng trung vị .77).
- Kiểu tóc cũ chỉ bẻ cong ảnh theo sóng. Mảng loang bị kéo thành vệt mảnh uốn lượn, trông như vân đá cẩm thạch, không như sợi tóc.
- Mỗi lọn lệch pha khá mạnh so với lọn bên cạnh. Chỗ hai lọn gặp nhau, mảng loang bị xé chéo, vân càng rõ.

## Cách sửa (`hair-style-core.js`)
1. **Chải tóc trước khi uốn.**
   - Làm mượt ảnh dọc theo chiều sợi tóc (hai lượt, ngắn rồi dài), chỉ trong tóc, không lấy màu da hay nền.
   - Chỉ chải nơi tóc rủ một chiều rõ ràng (độ đồng hướng cao).
   - Tóc uốn sẵn hoặc rối (ảnh 0f, 744) giữ nguyên nếp của chính nó.
2. **Vẽ thêm sợi mảnh.**
   - Nhiễu sợi ba tầng theo toạ độ ngang/dọc sợi tóc, tính trên ảnh gốc, nên sợi uốn theo lọn.
   - Chỉ hiện ở nơi tóc có mép ngang rõ vừa phải, mạnh tối đa ±32 % độ sáng.
3. **Lọn đều hơn.**
   - Pha của mỗi lọn đổi chậm hơn so với lọn kề bên (bước .12–.30π thay cho .25–.55π).
   - Nếp sóng có sẵn trong ảnh chỉ còn góp 60 % (trước 80 %).
4. **Ánh sáng mới cho mỗi khúc uốn.**
   - Bóng rộng ở mặt khuất.
   - Vệt bóng hẹp (cos³) ở mặt hướng sáng, lấy theo đúng màu tóc. Tóc đỏ có bóng đỏ ấm, không ra xám hay tím.
   - Độ sáng chung của tóc thay đổi dưới 9 %.
5. **Nền sau mép tóc sạch hơn.**
   - Khi điểm soi gương vẫn rơi vào tóc, thử soi xa hơn (×1.6, ×2.4) để hết vệt ngang mảnh ở chỗ tóc rút vào.
6. **Nhận "tay đè lên tóc" chặt hơn.**
   - Nhận theo màu da chỉ ở sâu trong tóc.
   - Lọn sáng sát mép tóc không còn bị nhầm là tay, nên không bị giữ nguyên thành mảng vuông.

## Kiểm tra
- Trong app (iPhone 13 giả lập, ảnh cô gái):
  - Bước: Nhuộm tóc 70 %, màu đỏ, rồi Lọn to theo nếp tóc 70, rồi Sóng.
  - Không có lỗi.
  - Thời gian dựng bản đầy đủ: Lọn 2,4 s, Sóng 1,6 s. Trước đây 0,3–1,1 s; phần chải tóc làm chậm hơn.
- Ảnh 0f (tóc uốn sẵn) và 744 (tóc dày): nếp gốc giữ được, lọn có bóng ấm.
- `test/hair-style.test.cjs`: nới ngưỡng độ sáng tóc lên 9 %, vì vệt bóng làm tóc sáng thêm một chút.

## Còn lại
- Mép tóc chỗ tóc rút vào vẫn có thể còn vệt nền mờ, ví dụ gần dây chuyền hoặc dây áo. Lý do: nền phía sau tóc phải đoán từ nền xung quanh.
