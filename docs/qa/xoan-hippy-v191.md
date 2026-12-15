# v191 — Xoăn hippy từ đỉnh đầu, lọn rõ nét

## Phản hồi
- Ảnh IMG_7177 (kết quả RAY) và IMG_6933 (ảnh gốc): cô gái tóc dài thẳng nhuộm nâu đỏ, tay chống má.
- Lời nhắn: "tóc khi làm xoăn vẫn còn hơi bị mờ, tôi muốn có thể xoăn từ đỉnh đầu xuống như xoăn hippy, làm rõ hơn phần xoăn".

## Nguyên nhân
- **Chỉ xoăn từ ngang tai:**
  - Trục chiều dài tóc cũ coi cả vùng đỉnh đầu là chân tóc (D = 0).
  - Sóng và lọn tăng dần theo trục này, nên nửa trên gần như thẳng.
- **Lọn mờ:** Sóng và Lọn to bẻ cong chính ảnh tóc cũ. Ảnh điện thoại mềm, không có sợi rõ, nên uốn xong vẫn mềm, mờ.

## Cách làm mới: kiểu thứ ba "Xoăn hippy" (`hair-style-core.js`, kind `'hippy'`)
1. **Chiều dài tính từ đỉnh đầu.**
   - Khoảng cách trắc địa từ đỉnh tóc (hàng tóc cao nhất quanh đường ngôi) xuống đuôi.
   - Hướng chảy của tóc lấy từ chân xuống đuôi: theo sợi ở chỗ sợi rõ, ở chỗ khác theo chiều xa dần đỉnh đầu.
2. **Chia lọn đều theo hướng tóc.**
   - Các đường lọn cách đều nhau theo hướng chảy, bắt đầu từ chân tóc.
   - Lọn mới mọc ra ở chỗ tóc xòe; đường lọn dừng khi chạm lọn khác.
   - Có hai lớp: lớp sau tối hơn, lớp trước đè lên.
   - Mỗi đường lọn chỉ chạy một chiều từ chân đến đuôi, dừng khi quay ngược hoặc đi vòng (xoáy tóc ở đỉnh đầu). Nhờ vậy không còn vệt thẳng sậm dựng đứng.
3. **Vẽ tóc mới bằng sợi mảnh, theo màu tóc của chính người trong ảnh.**
   - Mỗi lọn là một bó sợi uốn chữ S tròn: biên độ ngang, có độ nghiêng nên ra lọn tròn chứ không ra răng cưa, kèm một chút chiều sâu.
   - Mỗi lọn có pha, cỡ và độ sáng riêng. Khoảng 10 % là sợi tơi bay ra ngoài.
   - Ánh sáng theo kiểu Kajiya-Kay: mặt khúc uốn quay ra sáng có vệt bóng theo màu tóc, mặt khuất tối.
4. **Viền tóc mới.**
   - Phần mép tóc cũ mỏng trả lại nền (soi gương từ ngoài mép vào).
   - Phần trong tóc cũ chuyển sang bóng tối dưới lớp sợi mới, nên viền tóc là viền của các lọn mới.
5. **Ảnh xem trước giống ảnh lưu.**
   - Mỗi lọn lấy số ngẫu nhiên từ hạt giống riêng (người, lớp, số thứ tự lọn).
   - Ảnh xem trước nhỏ và ảnh đầy đủ ra cùng một bộ lọn.
6. **Giữ nguyên:** mặt, tay đặt trên tóc, nền xa tóc và người khác.

## Giao diện (`hair-style.js`)
- **Kiểu xoăn** có ba lựa chọn: Sóng · Lọn to · Xoăn hippy. Nhãn "Lọn to theo nếp tóc" rút thành "Lọn to" cho vừa ba ô.
- Chạm "Xoăn hippy":
  - Vùng xoăn tự chuyển về cả mái (0–100 %).
  - Nếu đang tắt xoăn thì bật Xoăn 80.
- Cỡ lọn (Sóng nhỏ / lơi / to, thanh Cỡ lọn) chỉnh lọn nhỏ hay to.
- Vùng xoăn vẫn chọn được (Nửa dưới, Chỉ đuôi).
- Giá trị lưu là `hairCurlKind = 2`. Phiên làm việc, hoàn tác và Makeup Lab mang theo như các giá trị khác.

## Kiểm tra
- **Ảnh IMG_6933, Node, 2448×1836:**
  - Dựng 2,2–2,4 s. Kiểu cũ là khoảng 3,3 s.
  - Ở ⅓ cỡ ảnh: khoảng 0,9 s.
  - Lọn xoăn từ đỉnh đầu xuống đuôi.
  - Độ sáng tóc trung bình giảm từ 57,7 xuống 48,7; tóc xoăn có nhiều bóng hơn.
- **Trong app** (iPhone 13 giả lập, bản 90 màu):
  - Bước: Makeup → nhận diện → chạm Xoăn hippy.
  - Kết quả: Xoăn 80, vùng 0–100 %, dựng bản đầy đủ 2,9 s, không lỗi.
- **Bốn ảnh khác** (tóc uốn sẵn, ngược sáng, tóc dày, ảnh nhỏ): đều vẽ được lọn. Mặt và tay giữ nguyên.
- **`test/hair-style.test.cjs`:**
  - Test mới cho Xoăn hippy:
    - Đỉnh đầu đổi nhiều như thân tóc và hơn 2 lần Lọn to.
    - Độ nghiêng sợi lớn.
    - Độ sáng tóc lệch dưới 20 %.
    - Chạy lại ra y hệt.
    - Tay, mặt, nền và người khác giữ nguyên.
    - "Chỉ đuôi" giữ nguyên đỉnh đầu.
    - Ảnh xem trước giống ảnh đầy đủ.
  - Test nút: ba kiểu, chạm hippy đặt vùng 0–100 %, bật Xoăn 80 khi đang tắt.

## Còn lại
- Sợi tóc mái rủ trên mặt vẫn thẳng, vì vùng mặt không được vẽ đè.
- Ảnh ngược sáng có viền sáng của tóc cũ: lọn trông đều, hơi giống vảy.
- Mép tóc sát má hơi sắc.
