# Độc bản AI và sửa màu AI Composer — v128

## Yêu cầu

"AI Composer màu ảnh có ổn không? Tôi muốn AI tự xem ảnh, dùng công cụ của RAY đã có, phối màu bằng cách chồng hiệu ứng, thêm sáng tối, đánh sáng mặt tùy ảnh để ra hiệu ứng độc đáo."

## Kiểm tra bản v127

Dựng AI Composer thật trong Chromium trên hai ảnh của người dùng: ảnh phố có tay che nắng và ảnh núi mây. Thử đủ 11 kiểu × 4 phương án. Ảnh của người dùng và ảnh kết quả chỉ nằm trong thư mục tạm, không đưa vào mã nguồn.

1. **Mặt nửa nắng nửa bóng bị bệt và cháy tóc.** Lớp "Ánh sáng khuôn mặt" nâng +0,26 EV và Film Exposure 0,27 cho cả vùng mặt. Phần trán, tay và mái tóc vốn đã có nắng nên sáng thành mảng, mặt trông như phủ sữa. Đo trên vùng má: lớp này làm sáng thêm 33 mức, trong đó 29 mức đến từ Đèn bù sáng ở mức 0,85.
2. **Trời u ám bị tô mảng màu.** Trên ảnh núi, trời có độ rực chỉ 0,11 và 35% là mây trắng, nhưng lớp Trời vẫn đẩy màu với cường độ 0,40 và hạ sáng −0,43 EV. Vùng trời ước lượng lại cắt qua mây và núi, nên xuất hiện mảng hồng, lam hoặc tím tùy kiểu. Auto Beauty cũng bị, chỉ nhẹ hơn.
3. **Vết cam loang trên tường ở Creative AI.** Vùng "cảnh nền" ước lượng chỉ phủ một phần tường, nhưng nhận màu san hô với cường độ tới 0,75.
4. Các kiểu phối khá giống nhau. Composer chưa có phần đánh sáng tối thật sự: lớp ánh sáng theo vùng chỉ +0,025 EV.

## Độc bản AI

Kiểu mới **Độc bản AI** đứng đầu bộ chọn và được chọn sẵn. Kiểu này không có renderer riêng; mọi lớp là lớp RAY thường, nên tắt, chỉnh vùng, đổi màu hay xóa riêng được.

**AI đọc ảnh:** khóa sáng, chênh sáng nền/người, độ rực, sắc của trời, cảnh và cây, hướng sáng (ưu tiên trời sáng trong khung), người và mặt.

**Chọn cách nhìn:** chấm điểm năm cách nhìn theo chính ảnh rồi lấy bốn cách nhìn cao điểm nhất. "Màu riêng của ảnh" luôn có mặt.

| Cách nhìn | Nền RAY | Đánh tối | Đánh sáng | Điểm sáng |
|---|---|---|---|---|
| Nắng tạc khối | Golden Hour | lạnh, vừa | ấm, mạnh | nắng tại hướng sáng (khi có trời) |
| Điện ảnh khối sáng | Cinematic | teal, khá mạnh | hổ phách | quầng sáng |
| Trầm sâu tách người | Moody | sâu, mạnh, nền tối hơn | nhẹ | — |
| Trong trẻo ánh sáng | Soft Dream | rất nhẹ, pastel | ấm nhẹ | ánh mơ |
| Màu riêng của ảnh | Creative | màu bổ túc | màu từ ảnh | tự chọn |

Ảnh tối ưu tiên "Trầm sâu"; ảnh sáng ưu tiên "Trong trẻo". Phương án "Màu riêng" dựng bảng màu bổ túc lệch, tương đồng hoặc tam sắc từ sắc đo được của trời, cảnh và cây trong ảnh, nên mỗi ảnh có màu và tên bảng màu khác nhau. Ví dụ: "Lam trời & cam đào", "Tím oải hương & ngọc lục". Trời không bị đẩy sang dải lục, lá không bị đẩy sang tím hoặc hồng.

**Các lớp chồng thêm**, sau bảng màu theo vùng của kiểu nền:

- **Đánh tối viền & hậu cảnh:** elip tối mềm (−0,10 đến −0,48 EV tùy cách nhìn), lệch về phía ngược hướng sáng, nhuộm màu bóng. Người được loại khỏi lớp với mép mềm. Mức giảm khi ảnh đã có nhiều điểm đen hoặc tối.
- **Đánh sáng theo hướng nắng:** vùng sáng mềm trên người, lệch về phía có nắng, mang màu ánh sáng của phương án. Mức giảm khi ảnh có vùng sáng cháy.
- **Đèn mặt phía sáng:** đèn chính nhẹ trên nửa mặt phía có sáng, chỉ trong vùng mặt đã nhận diện. EV giảm theo khoảng trống kênh màu của da: mặt đã sáng gần trần thì không thêm.
- **Điểm sáng quang học:** nắng, quầng sáng hoặc ánh mơ, đặt theo hướng sáng.

Giữ nguyên tắc của các kiểu phối màu: không thêm hạt, không lọt sáng ngẫu nhiên.

Hạt của mỗi phương án mang mã cách nhìn, nên lưu công thức, mở lại hay áp sang ảnh khác vẫn giữ đúng cách nhìn; tên bảng màu được tính lại theo ảnh mới. Định dạng công thức không đổi, chỉ thêm `signature` vào danh sách kiểu.

## Sửa lỗi màu chung

- **Mặt nửa nắng nửa bóng** (chênh p90/p10 lớn, phần sáng ≥ 0,4), ở các kiểu phối màu: giảm phơi sáng 75% và Film Exposure 85%, Đèn bù sáng về khoảng 0,42–0,62, cộng tương phản +0,07 và không làm nhạt da. Trên ảnh phố, lớp mặt đổi từ EV 0,26 / Film 0,27 / Đèn bù 0,65 sang EV 0,07 / Film 0,05 / Đèn bù 0,49: mặt sáng hơn ảnh gốc, không bệt, mái tóc có nắng không cháy. Các kiểu cứu sáng giữ mức đã duyệt; kiểm thử yêu cầu má sáng ×1,5, đo được ×1,56.
- **Lớp Trời:** mức màu nhân hệ số "tự nhiên" theo độ rực của trời và lượng mây trắng trong vùng. Ảnh núi có hệ số khoảng 0,15, cường độ 0,40 còn khoảng 0,06; trời xanh rực như ảnh phố giữ nguyên. Nhiệt màu, ám màu, tách tông và tương phản của lớp cũng giảm theo hệ số này.
- **Lớp Cảnh nền:** màu tối đa 0,24 và mép vùng ≥ 0,72.
- **Lọt sáng của Creative:** đặt ở mép khung phía có sáng.

## Kiểm chứng

- `test/ai-composer-signature.test.cjs` (5 bài):
  - Độc bản đứng đầu; bốn cách nhìn khác nhau và luôn có "Màu riêng".
  - Mỗi phương án có lớp đánh tối (loại người ra), đánh sáng và đèn mặt phía sáng; không có hạt hay lọt sáng; thông số trong phạm vi.
  - Công thức lưu/mở giữ nguyên; ảnh tối chọn "Trầm sâu", ảnh sáng chọn "Trong trẻo".
  - Màu riêng đổi theo ảnh; hạt tái lập đúng phương án; áp sang ảnh khác giữ cách nhìn.
  - Trời u ám nhận dưới 40% màu và dưới 50% mức hạ sáng so với trời trong; Cảnh nền ≤ 0,24 với mép ≥ 0,72.
  - Mặt nửa nắng ở kiểu phối màu dùng Đèn bù thay phơi sáng.
  - Dựng qua engine native: góc ảnh tối đi, thân người không tối, ảnh nguồn không đổi.
- Cập nhật kiểm thử cũ theo 13 kiểu (12 hiển thị). Kiểm thử "không thêm hạt cho bảng màu sắc nét", bảo vệ mặt/áo trắng/logo, cứu sáng v124 và mã băm điểm ảnh đóng băng đều giữ nguyên và đạt.
- Kiểm tra trên Chromium với ảnh của người dùng:
  - Bộ chọn hiện "Độc bản AI" đầu tiên và đã chọn sẵn.
  - Ảnh phố: bốn phương án Nắng tạc khối, Điện ảnh khối sáng, Trầm sâu tách người, Màu riêng của ảnh, mỗi phương án 16 lớp. Không còn vết loang trên tường.
  - Ảnh núi mây: mây trắng sạch, không còn mảng màu.
  - Không có lỗi JavaScript.
- Chưa thử trên iPhone/Android thật.
