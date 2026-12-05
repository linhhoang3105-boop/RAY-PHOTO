# Light Recovery v2 — Mốc 3: tự phối, kiểm tra và điều khiển

Ngày lập báo cáo: 05/12/2026. Checkpoint trước mốc này: `49e971092d598bd6a1fd72179a438379dfb49d7f` (M2). Báo cáo này mô tả triển khai và bằng chứng kỹ thuật; không thay cho nghiệm thu chất lượng ảnh thật.

## Điểm tích hợp và nguồn dữ liệu

| Module/symbol | Vai trò |
|---|---|
| `ai-recovery-workspace.js` / `RayRecoveryWorkspace.create` | Đọc đúng đầu vào nơi chèn nhóm cứu sáng, giữ proxy và nhận diện theo nguồn/geometry/baseline; cung cấp `readWorkingImage`, `checkRecovery` |
| `effect-layers.js` / `RayLayers.renderSnapshot` | Render snapshot bằng các pass gốc, không thay layer đang mở, không gọi wrapper composition/trang trí phía ngoài |
| `ai-light-recovery.js` / `analyze`, `generate`, `scale`, `adapt` | Phân loại đa nhãn, một phương án, thứ tự pass và chuyển đổi tham số từ baseline |
| `ai-light-recovery-review.js` / `retarget`, `check` | Đo lại sau noise/veil và kiểm tra bản render thật, không gọi nhận diện |
| `ai-composer-runtime.js` / `compose`, `setControls` | Snapshot riêng của nhóm v2, hủy việc stale, tối đa hai lượt QC, cập nhật đồng thời hai thanh |
| `ai-composer-ui.js`, `ai-composer.css` | Sáu kiểu cứu sáng, hai thanh chính, mục nâng cao và kết nối công cụ vùng native |
| `session.js` / `suspendTransient` | Chặn ghi lịch sử/nháp tạm trong giao dịch mượn công cụ vẽ vùng, khôi phục sau khi state hợp lệ |

`renderSnapshot` nhận snapshot gồm thông số đang chỉnh và stack đã giữ. Retouch chỉ chạy một lần ở pass đầu; frame/stamp bị loại khỏi proxy kiểm tra. `P`, `F`, `NK`, `LK`, Beauty/Body peek được trả về trong `finally`, kể cả khi renderer ném lỗi. Nguồn gốc và layer hiển thị không bị thay. Các wrapper ghép ảnh/chữ/nền ở phía ngoài điểm chèn không bị render lần hai vào phân tích.

Proxy làm việc tối đa 512 px, bản histogram tối đa 256 px. Nhận diện gốc được lấy từ Vision Hub/cache; crop hoàn thiện dùng Face Mesh đã có và chỉ đọc nguồn. Khi Body geometry đã đổi, không dùng landmark/map tọa độ cũ như fallback. Công việc stale không được áp vào ảnh mới; model và canvas tạm được đóng/giải phóng.

Giới hạn permission cuối dùng sampler native tại kích thước render, giữ cap raster export hiện có tối đa 1.536 px; không tạo Float32 mask toàn bộ ảnh 12 MP. Một bản đồ vuông đầy đủ ở cap này khoảng 9 MiB mỗi người, tối đa khoảng 90 MiB cho mười người nếu cả mười bản đồ cùng được giữ, ngoài source/buffer/pass khác. Đây là cận bộ nhớ dữ liệu, không phải peak RAM toàn app đã đo trên iPhone. Benchmark M1/M2 trước sửa cuối không được coi là benchmark RAM của đường tích hợp này.

## Một pipeline, một phương án

Các ID mới: `recovery-auto-v2`, `recovery-backlight-v2`, `recovery-veil-v2`, `recovery-flash-v2`, `recovery-sunset-v2`, `recovery-detail-v2`. Chúng dùng chung pipeline **noise → veil → light → detail**, chỉ tạo pass có tác dụng. Mặc định chọn tự cứu sáng; mỗi lần phối tạo đúng một phương án, không random tone, thêm grain, saturation hoặc makeup. Các kiểu nghệ thuật cũ và preset thường giữ danh sách/ID riêng.

Mọi pass của nhóm dùng cùng `guidanceKey`. RGB dẫn hướng tại điểm chèn được giữ bất biến, chỉ nằm trong RAM. Trường đèn, alpha đã refine, mẫu vật liệu và noise/confidence không được tính lại từ kết quả slider trước đó. Đổi nguồn/geometry/baseline tạo cache khác. Mask chỉ cấp quyền tác động; trường Gaussian có tâm, bán kính, hướng và falloff riêng, một nguồn chung cho nhóm. Các đóng góp dùng coverage chuẩn hóa và ngân sách EV chung.

Với ảnh nhóm thiếu sáng toàn cảnh, một nhánh ambient cảnh độc lập có trần 0,35 EV và giảm theo noise. Gate mềm dùng P90, median, robust mean và điểm backlight để không nhầm ảnh ngược sáng đã có nền sáng. Đây là bù cảnh để cả người chưa có Mesh không bị bỏ tối hoàn toàn; không dựng mặt mới, mở rộng field theo silhouette hoặc dùng mask đảo làm tối nền. Các lớp màu cũ không bị đổi.

Đo histogram/noise/biên dùng sRGB chuẩn hóa theo định nghĩa analyzer. Chênh phơi sáng, gain, phép trộn delta và shoulder dùng RGB tuyến tính. Không áp Film Exposure thứ hai lên toàn silhouette.

## Hai lỗi phát hiện bằng ảnh thật

Ảnh biển cho thấy EV yêu cầu khoảng 2,16 và field phủ mặt, nhưng đáp ứng vật liệu chỉ khoảng 0,029: bảo vệ vải đen đang chặn cả da rất tối. Không tăng EV hoặc nới mask để sửa. `light-recovery-core.js` lấy prototype chromaticity từ lõi quan sát được, loại decile tối/sáng, dùng màu tương đối và khoảng cách log-luminance để phân biệt da với áo tối hơn. Bằng chứng da đáng tin làm giảm gate vải đen. Cùng RGB ở mặt/cổ có cùng đáp ứng dù mask da thiếu, không tạo mảng tô theo semantic mask. Thiếu mẫu đáng tin vẫn giữ fallback thận trọng.

Phép đo flare trước đó còn bị ridge phản chiếu sóng biển đánh lừa. Đo vệt được giới hạn vào bao khuôn mặt thực sự có Mesh; không suy ra flare trên mặt từ biên sóng ở ngoài mặt. Ảnh biển hiện chọn light + detail trong chế độ auto, không còn thêm veil chỉ vì texture sóng. Việc này không chứng minh đã xử lý mọi loại flare thực tế.

Kiểm tra WebKit với Mesh mới còn tìm thấy một nguyên nhân viền thật: màu biển ấm có texture bên tóc tối có thể giống pixel pha foreground, khiến guided refinement cấp thêm coverage ngoài permission. Refinement cuối chỉ được giảm coverage bị lẫn nền, không cấp quyền mới; sampler nội suy và sampler dẫn hướng bất biến đều bị chặn bởi permission native tại tọa độ đang render, cả khi không có guidance key lẫn khi phóng proxy bất biến lên ảnh xuất. Field không đổi. Có fixture biển ấm/viền tóc kiểm tra coverage không vượt permission và RGBA ngoài vùng giữ nguyên ở nhiều kích thước, thêm ca capture 512 px rồi xuất freehand ở 960×1.280. Trường hợp mask thiếu tóc thật cần fallback hoặc người dùng sửa vùng, không suy đoán mở rộng permission.

## Đo lại và QC có giới hạn

Ở lượt đầu, `retarget` đo lại đúng vùng mặt đã nhận diện sau prefix noise/veil, giữ mục tiêu ban đầu và giới hạn SNR. Correction bị chặn ở ±0,25 EV cho người, ±0,1 EV cho scene; không đổi field, permission hoặc chạy nhận diện lần hai. Baseline của component được cập nhật cùng tham số.

`check` nhận bản trước/sau thật cùng kích thước, cùng phân tích đã cache. Nó đo clipping mới, điểm đen bị ép, noise tương đối độ sáng, thay đổi chromaticity ở vùng mặt và delta EV của đèn ở nền đáng tin. Đo biên dùng bản light-only trên prefix và so với grading-only; loại transition có alpha, cạnh vật thể/nguồn sáng thật, pixel quá tối/cháy. Grid 128 px chỉ phục vụ khoảng cách; phân loại coverage lấy từ cùng raster và cùng pixel proxy đang render, vì raster lại freehand mask ở 128 px có thể gán nhầm pixel hợp lệ thành nền. Không nới ngưỡng QC để bỏ qua lỗi renderer. P95 vùng gần/xa được dùng để vành mỏng không bị che bởi median bằng 0. Đây là gate bảo thủ, không phải bằng chứng mọi halo đã hết trên mọi ảnh.

Runtime chạy tối đa **hai lần đánh giá**, không vòng lặp vô hạn. Lượt đầu giảm đúng stage nghi vấn; lượt cuối tắt stage vẫn không an toàn. Clipping giảm light/detail, noise ưu tiên giảm detail rồi light; màu/black-point ưu tiên veil/noise khi có. Không blur ảnh cuối, feather toàn ảnh hoặc thu mask để che lỗi. Nếu yêu cầu EV lớn mà mặt gần như không đáp ứng, hệ thống báo thiếu tín hiệu và cho chỉnh vùng; không tăng gain chỉ để đạt số đo. Phương án sau fallback vẫn cần người dùng xem ảnh.

## Điều khiển, vùng và recipe

- **Cường độ 0–100%:** scale năng lượng/amount từ cùng canonical plan; 0 trả snapshot trước nhóm, 100 trả phương án auto. Không nội suy hình học/ID/mode/checkbox.
- **Độ sáng −100…+100:** offset trong dải thích ứng tối đa ±0,7 EV, chỉ ở light stage. Khi cường độ bằng 0 không có tác động; geometry/permission giữ nguyên. Brightness không tăng noise/detail riêng và không gọi nhận diện.
- Thay đổi hai thanh được gom theo animation frame bằng `setControls`; flush khi thả và trước hành động khác. Draft chỉ bỏ noise/detail khi đang kéo; bản nét sau thả và export dùng pipeline đầy đủ.
- Nâng cao cho chỉnh amount từng stage, flash, softness, warmth, giữ cảnh, người được bù, giữ hạt và sửa permission. Mượn Region Paint/Adjust Scope có snapshot, giao dịch và xử lý hủy/Done/Escape/đổi ảnh/ẩn trang. Hủy trả đúng state; Done chỉ chép permission đã kiểm chứng về component, không giữ state công cụ tạm.
- Lưu/mở chọn đúng nhóm AI hiện tại/gần nhất; recipe lưu vector/descriptor có giới hạn, không RGB/raster/embedding. Tham số đã chỉnh được bake khi mở lớp đang dùng, tránh nhân intensity hai lần. Thích ứng ảnh khác nhận diện lại; không chuyển danh tính người hoặc vùng khoanh của ảnh cũ sang ảnh khác. Lớp tắt/xóa và các nhóm người dùng khác được giữ.

## Kiểm chứng và rollback

Lệnh `node --test test/light-recovery-review.test.cjs test/light-recovery-workspace.test.cjs test/light-recovery-material.test.cjs` chạy thành công ngày 05/12. Các file kiểm tra render QC, giới hạn retry, vành mỏng, retarget giữ geometry, snapshot/cleanup và da RGB thấp khác vải đen. Kiểm tra frozen legacy toàn bộ 24 ca với adapter mới được tải nhưng không bật v2 khớp RGBA từng byte so với `96da2dc3…`; không đổi fixture để làm xanh.

Kết quả toàn app, trình duyệt, ảnh thật và các phần còn thiếu được ghi riêng tại [M4 validation](light-recovery-v2-m4-validation.md). Rollback riêng nhóm v2: bỏ nhóm/lớp v2 hoặc đưa intensity về 0. Rollback mã trước M3: checkpoint `49e9710`; trước toàn bộ v2: `96da2dc`. Các bản công thức cũ không tự được chuyển sang thuật toán v2 khi mở.
