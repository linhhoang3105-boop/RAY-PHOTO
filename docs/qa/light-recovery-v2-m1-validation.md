# Light Recovery v2 — kiểm chứng độc lập mốc 1

Chỉ bản thử nghiệm, chưa phát hành hoặc nghiệm thu ảnh thật. Các kiểm tra này tập trung vào renderer quang học, không thay thế audit toàn bộ plan, nhận diện hoặc đánh giá trên iPhone.

## Ground truth và các lỗi thực sự đã tìm thấy

`test/light-recovery-anti-halo.test.cjs` dùng alpha tổng hợp, RGB tuyến tính và công thức delta độc lập để kiểm tra cường độ ánh sáng. Không thay hash hoặc giảm tiêu chí để làm kiểm thử đạt.

- Alpha mềm áp đúng một lần trong linear RGB; ngoài vùng flash giữ nguyên từng byte; thử kích thước 96×128 và 192×256 với chuyển alpha 1–3 px.
- Vùng vector native là quyền tác động, không phải hình của đèn. Đổi vị trí/hình mask hoặc vùng người dùng không làm đổi field debug chưa mask.
- Hai người chồng nhau có coverage chuẩn hóa, không nhân đôi một flash; các đóng góp trộn tuyến tính, không cộng alpha hoặc EV sai.
- 0% khớp snapshot; 100% khớp auto; tăng/giảm độ sáng âm/dương và quay lại cùng giá trị cho cùng pixel; hình đèn, mask và descriptor không đổi.
- Cùng một vật liệu da ở mặt/cổ không nhận bậc sáng do thiếu mask da; bảo vệ kênh sáng, pixel đen không có dữ liệu, noise và confidence thấp.
- Flash-only giữ alpha và nền ngoài quyền tác động ở 96×128 và 384×512.
- Mask lệch 1–3 px được đối chiếu với biên **ảnh gốc** ở 96×128, 128×160 và 256×320. Đo cả cực đại để vành mỏng không lọt qua chỉ số median/P95 toàn ảnh.

Kiểm tra ban đầu đã phát hiện bước sáng mới 4/255 tại biên mask da trên ảnh đồng màu RGB 60: hai pixel có F bằng nhau nhưng EV khoảng 1,432 và 1,307. Đáp ứng vật liệu đã được đổi sang bằng chứng/prototype từ ảnh thay vì tăng EV theo từng pixel mask da; kiểm thử cũ được giữ nguyên và đạt.

Một kiểm tra khác phát hiện field debug bị cắt theo user area dù đèn phải độc lập; đã sửa việc xuất debug trước khi bỏ qua pixel không được tác động. Kiểm thử hình học giữ nguyên.

## So sánh cùng độ sáng chủ thể

Script tái tạo: `node scripts/qa/light-recovery-comparison.cjs --output /tmp/ray-light-recovery-comparison`.

Fixture người mặc áo đen trước nền sáng, 128×160. Bản cũ dùng renderer native `restore-detail`, seed 177. Bản mới mốc 1 chỉ bật đèn; năng lượng được tìm để khớp median EV tại cùng vùng mặt. Sai số mức sáng mặt giữa hai bản < 0,009 EV, nên cải thiện không đến từ việc giữ ảnh tối hơn. Tham chiếu alpha đúng dùng cùng field/năng lượng trên alpha vật lý không lệch, tách lỗi compositing khỏi lỗi hình mask.

| Lệch mask | P95 residual EV ngoài biên trước refinement | Sau refinement | Tăng byte median áo đen | Clipping mới |
|---|---:|---:|---:|---:|
| 0 px | 0 | 0,01798 | +1 | 0 |
| 1 px | 0,9752 | 0,01798 | +1 | 0 |
| 3 px | 1,0532 | 0,01798 | +1 | 0 |

Median vành bằng 0 cả trước lẫn sau trên fixture này, dù bản trước có vành mỏng tới hơn 1 EV. Vì vậy không dùng median đơn lẻ làm tiêu chí hết halo. Phiên bản sau vẫn có 291 / 295 / 392 pixel nền thay đổi rất nhẹ trên texture/biên bất định (thường mức lượng tử 1 byte); không tuyên bố tách alpha thật hoàn hảo hoặc giữ tuyệt đối từng pixel nền thực nếu mask đầu vào sai.

Guided refinement sửa lỗi tại transition theo cấu trúc màu ảnh, có kiểm tra màu FG/BG, độ tách màu và confidence. Field F không lấy từ silhouette. Kiểm thử góc biên đã phát hiện anchor có alpha hình học cao nhưng màu vẫn trộn nền; tìm core có bằng chứng theo nón góc và confidence màu endpoint giải quyết ca này. Không erode/feather toàn bộ ảnh hoặc làm mờ ảnh xuất để che lỗi.

## Đã chạy và còn thiếu

- 9/9 kiểm thử anti-halo độc lập đạt, không bỏ qua (lượt xác nhận 05/12 khoảng 1,18 giây trên Cloud).
- Công cụ audit baseline có `--help`, main guard và khởi tạo harness lười khi import. `--verify hard-edge-backlight` tái tạo đúng 4 hash RGBA legacy từ checkpoint `96da2dc3…`; manifest lưu 24 ca tổng hợp để chạy hồi quy đầy đủ.
- Artifact riêng: `/workspace/scratch/light-recovery-v2/matched` (trước guided), `matched-guided-final` (sau guided), gồm ảnh thật từ renderer, field/coverage/material/protection, bản tham chiếu alpha và profile CSV. Đây đều là fixture tổng hợp, không phải ảnh demo tạo sinh.
- Chưa dùng các số trên để tuyên bố đạt ảnh thật, đầy đủ noise/veil/QC, tốc độ thiết bị hoặc Safari iPhone. Ba ảnh thật vừa nhận đang có audit riêng; ảnh cô gái bên cây nấm còn thiếu.
