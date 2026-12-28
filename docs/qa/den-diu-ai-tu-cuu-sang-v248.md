# v248 · AI tự cứu sáng: đèn dịu và hồng da

Người dùng: "có, sửa AI tự cứu sáng đi bà", sau khi thử trên ảnh chân dung mặt hơi tối trước rèm sáng: AI để ảnh gần như y nguyên và báo "Tác động hiện rất nhẹ".

## Nguyên nhân
AI chỉ bật đèn khi mặt tối thật (mức giữa dưới .36). Mặt trong ảnh đó ở mức .55, không tối, nhưng xung quanh ở mức .69 đến .84 nên nhìn vẫn chìm. Da cũng ngả vàng xám mà AI không đụng tới.

## Từ v248 (cả hai bản, chỉ kiểu "AI tự cứu sáng")
1. **Đèn dịu:** mặt thấp hơn xung quanh từ .04 đến .14 trở lên thì chiếu cả người, tối đa 0,9 nấc, không đẩy mặt quá mức .73. Mặt sáng ngang xung quanh, hoặc sáng trong phòng tối, giữ nguyên.
2. **Da xỉn thì đèn trắng:** bớt sắc ấm của cảnh theo độ xỉn của da, không đánh bóng tóc (tóc đen nâng nhẹ sẽ lộ đốm).
3. **Hồng da:** chỉ khi da mất hồng, AI bật "Da hồng hào" tối đa 50% trên đúng thanh kéo sẵn có. Người dùng đã tự đặt, tự kéo hay tự tắt thì AI không đổi. Chuyển sang Flash hoặc bấm Hủy thì AI trả lại mức cũ.
4. Sau khi hoàn tác, lần bấm AI đầu tiên chạy luôn (trước đây phải bấm hai lần).

## Cách làm
- `ai-light-recovery.js`: `sunkFaces` tính đèn cho từng mặt, `dullSkin` đo da mất hồng, `rosyFor(plan)` trả mức hồng. Không thêm thông số mới vào bản lưu; công thức và bản nháp cũ dựng ra y như trước.
- `ai-composer-ui.js` `composeNow()`: phối xong mới đặt thanh hồng da, nhớ mức do AI đặt để biết mức nào là của người dùng.

## Đã thử (Chromium, giả iPhone 14)
- Ảnh chân dung nêu trên: má từ L 62 lên khoảng 78, hồng hơn, tóc không đốm.
- Ảnh đã đủ sáng và ảnh rất tối (vẫn dùng đèn cũ): kết quả giống v247 từng điểm ảnh ở các ảnh đã so.
- Đổi kiểu, tự tắt hồng, bấm lại, Hủy, Áp dụng, hoàn tác: đúng. Chưa thử trên iPhone thật.
