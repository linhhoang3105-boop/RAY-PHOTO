# Light Recovery v158 — sửa mức cứu sáng quá yếu và cân sắc

Baseline phát hành: `b780817` (v157). Bản sửa giữ renderer/công thức cũ; thay cách lập phương án cứu sáng mới và bổ sung cân sắc có phiên bản. Ảnh nguồn, crop, bản đồ nhận diện và kết quả thử nằm ngoài repository/source archive.

## Nguyên nhân và thay đổi

Trên ảnh tốt nghiệp 1.206×816, bản v157 nhận đúng ba mặt và có thay đổi cả canvas native lẫn ảnh đang nhìn thấy. Tuy nhiên, mặt chỉ tăng khoảng +0,294–0,338 EV; Auto và Ngược sáng mạnh cho cùng điểm ảnh. Quy tắc lấy mục tiêu chủ yếu từ P90 của chính khuôn mặt tối đã kéo mục tiêu xuống gần mức sáng hiện tại. Khi thiếu nhận diện, một lượt kiểm soát chỉ đổi trung bình khoảng 0,625 byte RGB. Đây là lỗi đo mức bù quá yếu, không phải renderer bị bỏ qua.

`ai-light-recovery.js` đo thiếu sáng chung của cảnh/nhóm trước, rồi thêm phần bù từng người. Thành phần cảnh hướng tới mức tham chiếu 0,38 sRGB, giới hạn +0,7 EV và giảm theo nhiễu; P90 loại hậu cảnh sáng rộng, không để một viền scan trắng chặn cứu sáng cả ảnh. Nhóm dùng một mức thiếu sáng chung từ median mặt, tham chiếu 0,43 sRGB, thay vì ép từng mặt về một màu trắng. EV còn bị giới hạn bởi tín hiệu vùng tối, nhiễu, confidence và ngân sách chung tối đa 4 EV.

Trường đèn vẫn độc lập với quyền tác động: tối thiểu `rx=0,28`, `ry=0,48` khi có mặt đo được, đủ rộng hơn vùng mặt để tới cổ/tay. Mask chỉ giới hạn tác động; không biến thành bản đồ sáng phẳng. Ngược sáng ưu tiên người hơn cảnh; Flash máy ảnh dùng đèn tập trung hơn, Flash mềm mở rộng trường; Khử mờ và Cứu chi tiết giữ mức mở sáng có ích cùng ưu tiên riêng. Không còn cặp Auto/Ngược sáng trùng phương án trên ảnh kiểm tra này.

## Dùng lại màu ánh sáng RAY

`skinBalance` hiện hữu được xuất thêm từ Composer Core; thuật toán đó và Tone/Color Engine không bị viết lại. Descriptor v2 có tùy chọn `person.balance={color,amount}`, với `amount≤0,3`. Light Recovery dùng ba LUT `RayTone.exposureLUT` cho mỗi người, cùng material da quan sát được, trường đèn và ownership đã chuẩn hóa.

Màu được tính trên đóng góp sáng chưa trộn của từng người, rồi cộng chroma delta qua permission **một lần**. Correction giữ linear luminance, có bảo vệ headroom, vùng trắng và vật liệu tối; cùng RGB da ở cổ vẫn dùng cùng phản hồi dù semantic skin bị thiếu. Không tạo mặt/texture hoặc điền thông tin ở pixel đen mất dữ liệu. Mỗi người chỉ thêm khoảng 3 KiB LUT, không thêm bản sao RGBA toàn ảnh.

`warmCast`/`tintCast` trong phép đo mặt và `balance` đều tùy chọn. Recipe cũ không có chúng vẫn đọc được và đi theo nhánh pixel cũ. Chỉnh cân sắc cùng ảnh được giữ khi thích ứng; thanh **Cân sắc da** trong Nâng cao đổi cường độ correction đã đo, không nhận diện lại.

QC giữ nguyên ngưỡng halo/clipping. Nó đo thêm mức đổi RGB, EV đáp ứng và gần-identity; kết quả quá nhẹ được báo rõ. Runtime giữ thông báo QC cuối thay vì ghi đè bằng “đã phối”. Phương án rỗng/tắt hết lớp không báo thành công giả; thanh Độ sáng không được bật khi không có lớp đèn đang dùng. Cường độ 0 vẫn trả snapshot trước nhóm.

## Bằng chứng ảnh thật

Lượt WebKit mới qua UI đầy đủ tại 393×640 dùng model thật, không seed kết quả. Các SHA của planner, Light Core, UI, Review và Runtime đã phục vụ khớp file đang làm việc. Có ba mặt thật; EV dưới đây tính từ linear luminance tại ROI từng mặt.

| Lựa chọn | EV tại ba ROI mặt | Đổi RGB trung bình tuyệt đối, thang 0–255 |
|---|---|---|
| Auto | +1,298 / +1,117 / +1,113 | 21,945 |
| Ngược sáng mạnh | +1,406 / +1,165 / +1,170 | 19,884 |
| Khử mờ ánh sáng | +1,204 / +1,030 / +1,027 | 20,537 |
| Flash máy ảnh | +1,979 / +1,339 / +1,377 | 23,248 |
| Flash mềm hoàng hôn | +1,703 / +1,522 / +1,522 | 25,206 |
| Cứu chi tiết | +1,176 / +1,019 / +1,013 | 20,445 |

Cả sáu lượt có QC `flags=[]`; ảnh preview nhìn thấy cũng đổi khoảng 19,785–25,082 byte RGB. Đổi kiểu giữ nguyên node/diện tích ảnh và số lượt model; cường độ 0 trùng byte baseline. Xuất native giữ 1.206×816, không fallback/limited; lượt này không có page error hoặc request ra máy chủ ngoài. Log riêng: `graduation-browser/postfix-final-full.log`, dữ liệu: `fixed-full/results.json`.

Với ảnh biển, một lượt proxy Node 384×512 dùng maps/Mesh thật đã lưu từ nguồn cho Auto/Flash/Flash mềm đạt khoảng +3,439 / +3,508 / +3,100 EV tại ROI mặt, không có clipping mới và QC không báo viền. Đây là phép thử helper trên proxy, không thay cho lượt model mới trong browser hoặc ảnh xuất gốc. Screenshot G7x là mốc phong cách, không phải ground truth để tuyên bố khôi phục đúng mọi chi tiết/màu đã mất.

Ma trận cuối trên WebKit thực tế đã đạt cả bản đầy đủ và Gọn màu: sáu kiểu cho cùng kết quả ở hai bản; mở Nâng cao và đổi Cân sắc da 0/200/100% giữ geometry, node và số lần nhận diện. Mức sáng mặt đổi dưới 0,002 EV khi chỉ chỉnh màu. Ảnh tốt nghiệp xuất gốc 1.206×816, ảnh biển 960×1.280; không fallback/limited, không page error hoặc request ngoài máy chủ local.

Lượt ảnh biển qua model mới trong trình duyệt: Auto +3,439 EV, Flash máy ảnh +3,504 EV, Flash mềm +3,111 EV ở ROI mặt. QC cuối cả ba lượt `flags=[]`, clipping mới bằng 0, P95 gần/xa nền đều 0 EV. Cường độ 0 trở về đúng byte trước nhóm, tăng Độ sáng có thay đổi thật, model không chạy lại. Thanh cân sắc đổi RGB nhưng gần như giữ luminance. Đây là số đo theo ROI/proxy; JPEG mạnh sáng có thể lộ noise/banding đã có, không khẳng định tương đương mọi điểm với ảnh G7x tham khảo.

## Hồi quy và bàn giao

Các kiểm tra riêng đã đạt: 15 ca plan (gồm sáu kiểu phải có thay đổi rõ, fallback thiếu nhận diện và giữ tương quan mặt), 11 ca UI, tám ca màu mới. Bộ 34 ca màu/Core/material/anti-halo/recipe kiểm tra dùng LUT native, giữ luminance, outside RGBA chính xác, bảo vệ áo đen/trắng, cổ cùng vật liệu, màu bằng 0 và metadata cũ. Không đổi fixture/hash để làm xanh.

`npm test` cuối: 1.154 bài, 1.152 pass, 0 fail, hai bài model tùy chọn skip, 291,3 giây. Sau đó kiểm tra thêm bảo toàn cân sắc thủ công khi thích ứng cùng ảnh vẫn đạt. `source:build`, `source:check` và `build:pages` đạt; mỗi biến thể 226 file, Gọn màu có 25 màu + Gốc. Các part native Color/Makeup giữ nguyên SHA; Tone/Color implementation không đổi.

24/24 frozen RGBA của các kiểu legacy khớp checkpoint `96da2dc`, adapter mới đã nạp nhưng không bật. Một recipe v157 thực tế được render với Light Core cũ lấy từ `b780817` và Core mới cho cùng SHA-256 RGBA khi không có balance: bảo toàn công thức đã lưu, không thay hash fixture. Các thử nghiệm dùng ảnh riêng chỉ ở scratch.

Gói bàn giao: `exports/RAY-PHOTO-source-v158.zip`, tạo bằng `scripts/package-source.mjs --version v158` sau khi stage file mới, kiểm tra manifest SHA-256 bằng `--verify`. Không đưa ảnh cá nhân, raster mask, credential, dependency hoặc build tạm vào gói.

Giới hạn còn lại: ảnh tập thể thiếu landmark/mask, clipping đen, flare bão hòa và mất nét thật vẫn cần fallback; nâng sáng mạnh có thể làm lộ nhiễu/JPEG. Kết quả proxy và WebKit Cloud không tương đương nghiệm thu Safari iPhone/Capacitor thật. Không tuyên bố hết halo trên mọi ảnh hoặc khớp chính xác ảnh tham khảo. Tắt/xóa nhóm hoặc cường độ 0 để trở về trạng thái trước cứu sáng; rollback mã về `b780817` giữ bản v157.
