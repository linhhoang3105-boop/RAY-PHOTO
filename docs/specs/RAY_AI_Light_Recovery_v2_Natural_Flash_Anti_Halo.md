# RAY PHOTO — Đặc tả nâng cấp AI cứu sáng một chạm
**RAY AI Light Recovery | Đặc tả triển khai v2.0 — Natural Flash & Anti-Halo | 04/12/2026**

**Đối tượng sử dụng:** Claude Code, Codex hoặc lập trình viên đang bảo trì RAY PHOTO. Đây là đặc tả triển khai và nghiệm thu, không phải mã nguồn hoàn chỉnh. Nền tảng tham chiếu: repository RAY-PHOTO, README ghi v151, tài liệu AI Composer và các kiểm thử đã đọc. Phải xác nhận HEAD/nhánh đang làm việc trước khi thay đổi. Không tự triển khai lên website hoặc ghi đè bản ổn định.

## 0. Chỉ thị ưu tiên cho Claude Code / Codex

Đọc toàn bộ đặc tả này trước khi sửa. Đây là bản thay thế v1.0, không phải một yêu cầu thêm preset. Mục tiêu số một là cứu ảnh bằng ánh sáng tự nhiên như được chiếu đèn từ máy ảnh, không để lộ dấu vết khoanh người. Mục tiêu số hai là phục hồi dữ liệu còn tồn tại trong ảnh tối, nhiễu, mờ. Cứu chất lượng trước, phối màu nghệ thuật sau. Không dùng API trả phí, không AI tạo sinh, không mua model, không thay Color Engine hoặc Makeup Engine.

Hiện trạng người dùng báo: viền người bị lộ, flash không tập trung tự nhiên vào nhân vật. Ảnh tập thể IMG_6726.jpeg và screenshot IMG_6727.webp (Độc bản AI, 16 lớp) cho thấy ảnh còn tối, nhiễu nhiều, khuôn mặt nhỏ; screenshot không đủ để xác định lớp cụ thể gây lỗi. Không kết luận đã tìm được nguyên nhân nếu chưa render từng lớp. Cần kiểm tra cả Cứu sáng & nét, Màu phim cứu sáng, Độc bản AI. Không sửa mù toàn bộ mask. Không đưa ra ảnh demo tạo sinh thay kết quả render thật.

**Quy tắc kiến trúc cốt lõi:** mask là giới hạn quyền tác động; không phải bản đồ cường độ nguồn sáng. Phân tách độc lập (1) xác suất/alpha của người; (2) trường chiếu sáng liên tục; (3) phản hồi vật liệu, độ tin cậy dữ liệu; (4) bảo vệ viền và nền. Không nâng sáng đồng đều toàn silhouette; không trừ sáng nền bằng mask đảo để tạo đường viền giả; không khắc phục halo đơn thuần bằng nới/blur mask. Một nguồn sáng phải liên tục trên mặt, tóc, cổ, vai, tay, không đổi sáng đột ngột tại ranh giới mask da hay tại vùng elip. Nếu không có đủ bằng chứng hình học hoặc tín hiệu ảnh, giảm mức tác động thay vì tạo mặt sáng giả.

**Thứ tự thực hiện bắt buộc:** audit baseline → tìm nguyên nhân viền → xây trường sáng và kiểm thử biên → xử lý noise/veil → tự phối và thanh điều chỉnh → nghiệm thu ảnh thật. Tách commit nhỏ; giữ một bản có thể rollback. Không tự phát hành. Dùng native tools trước; chỉ bổ sung helper khi có bằng chứng thiếu khả năng cần thiết. Không thêm dependency nặng ở MVP.

## 1. Mục tiêu và phạm vi

Nâng cấp AI Composer thành tính năng cứu sáng ảnh chân dung/phong cảnh thích ứng với dữ liệu mỗi ảnh, một chạm, có thể điều chỉnh cường độ và độ sáng sau khi phối. Cứu các ảnh ngược sáng thông thường, ngược sáng nghiêm trọng, ảnh có màn sáng mù/vệt flare, ảnh mặt nửa sáng nửa tối, ảnh người nhỏ/xa và ảnh chụp thiếu sáng có nhiễu. Bổ sung lựa chọn flash ảo phong cách máy ảnh compact, không đồng nhất flash với tăng Exposure.

Yêu cầu bắt buộc:
- Mọi phân tích và kết xuất thực hiện trên thiết bị. Không gửi ảnh, crop khuôn mặt, mask, embedding hoặc thông số ảnh đến dịch vụ ngoài. Không dùng API AI tính phí, không yêu cầu khóa API, tài khoản hay server inference. Model đã có được đóng gói hoặc cache cục bộ nếu giấy phép cho phép; chế độ máy bay phải hoạt động sau khi cài/chuẩn bị tài nguyên cần thiết.
- Ưu tiên dùng các tham số, renderer, bộ đệm nhận diện và layer hiện có. Không tự viết lại Color Engine, Makeup Engine, nhuộm tóc, chỉnh dáng, preset 25/90 màu, Photobooth, hệ thống xuất ảnh.
- Không tự làm trắng da, đánh son, thay nét mặt, mắt, răng, tóc, hình dáng hoặc vật thể. Không dùng inpaint xóa người để dựng lại khuôn mặt. Không hứa phục hồi chi tiết đã mất do clipping, mất nét hoặc nén.
- Nguồn ảnh không bị sửa phá hủy. Tắt lớp hoặc cường độ 0 phải trả về đúng trạng thái trước khi áp nhóm cứu sáng (bao gồm các chỉnh sửa khác của người dùng). Không tích lũy kết quả khi kéo qua lại. Không giảm kích thước ảnh xuất do giới hạn preview.
- Không thay đổi hình ảnh của công thức cũ đã lưu khi mở ở chế độ không thích ứng; chỉ nâng cấp khi người dùng chủ động Tự phối/Phối lại hoặc chọn thuật toán mới.

## 2. Kiểm kê hệ thống hiện hữu trước khi code

Đọc `AGENTS.md`, `source/module-map.json`, `docs/AI-COMPOSER-HANDOFF.md`, manifest nguồn và test liên quan. Không sửa HTML inline đã assemble. Nguồn editor chính nằm ở `source/editor/`; các module độc lập hiện được chỉnh tại `dist/darkroom/` theo bản đồ module. Root `index.html` và `RAY-PHOTO-v48.html` là bản cũ, không phải đích tích hợp hiện hành.

| Module | Nhiệm vụ tái sử dụng hoặc kiểm tra |
|---|---|
| ai-composer-core.js | `analyze`, `generate`, `scale`, `adapt`, `relightPeople`, kiểu `backlight` / `restore-detail`; chọn lớp thích ứng, tính EV theo vùng, phân loại lỗi ảnh |
| ai-composer-ui.js và runtime | Giao diện, nhận diện, cache, chọn phương án và cường độ, hủy công việc cũ |
| vision-hub.js | `RayVision.ensure(source,['segment','face'])`, dùng chung dữ liệu nhận diện giữa các module |
| beauty-runtime.js | Nhận diện nhiều mặt, zoomPeople cho người nhỏ/xa, các mask foreground/skin/hair |
| RayRemoveAI.infer | Tái sử dụng nhận diện theo điểm đã có khi đủ điều kiện; không gọi segment chung trạng thái hủy của Xóa vật, không chạy inpaint |
| tone-core.js | `toneExposure`, `toneShadows`, `toneHighlights`, `toneLocal*`, dùng đúng đơn vị và phạm vi thực tế |
| light-core.js | Đèn bù, hình học ánh sáng; kiểm tra năng lực hiện có trước khi bổ sung gain field |
| clarity-core.js, clarity-adapter.js | `dehazeField`, `detail`, tính toán theo vùng; giữ hành vi cũ khi không có tham số mới |
| region-paint-core.js, adjust-scope-core.js | Mask có biên mềm, vùng trong/ngoài, weight và bounds; tái sử dụng cache |
| effect-layers.js | Render layer, preview, cache; giữ layer bật/tắt và thứ tự, tránh lượt render thừa |
| ai-composer-recipes.js | Codec, lưu/thích ứng công thức, tham số gốc/baseline, lớp bị xóa, tương thích cũ |
| quality-core.js, runtime-profile.js, preview-texture.js | Kiểm soát kích thước, RAM, chất lượng preview/export |

Các tên trên được xác nhận qua tài liệu, bản đồ module và một số test. Chưa kiểm tra toàn bộ thân hàm và chưa chạy app; Codex phải lập bảng mapping symbol thực tế, đơn vị thông số, renderer và điểm gọi trước khi sửa. Không tự bịa API nội bộ. Tận dụng các cơ chế v118–v140: người tối sâu, `personGuided`, extraSkin, skinBalance, `face-glow-*`, `face-shadow-*`, chống viền sáng, nhận diện người xa, native Tone trước Film Exposure. Giữ các test ảnh đóng băng của công thức cũ.

## 3. Thiết kế trải nghiệm một chạm

Trong AI Composer, tạo nhóm Cứu sáng gồm:
- **AI tự cứu sáng (mặc định):** tự nhận diện lỗi ảnh, tạo duy nhất một phương án tự nhiên tốt nhất, không random tone. Nếu ảnh đã đủ sáng thì hiệu ứng tối thiểu hoặc 0.
- **Ngược sáng mạnh:** ưu tiên mở mặt/người, giữ biển, trời, hoàng hôn, nền.
- **Khử mờ ánh sáng:** ưu tiên veil/flare và tương phản, không nâng mặt quá mức.
- **Flash máy ảnh:** flash trực diện, tách người khỏi nền; nền tối vừa, không đổi hình dạng.
- **Flash mềm hoàng hôn:** ánh sáng mềm trên người, giữ sắc ấm và nắng viền.
- **Cứu chi tiết:** tăng chi tiết có thật, giảm nhiễu, không AI tạo sinh.

Các chế độ sử dụng chung pipeline, không tạo sáu renderer độc lập. Các style ID hiện có phải giữ nguyên; ID mới do Codex xác định sau khi kiểm tra codec. Không xáo trộn danh sách preset thường. Mỗi chế độ chỉ khác mục tiêu và trọng số.

**Hai thanh điều khiển chính:**
1. Cường độ cứu sáng 0–100%: 0% = ảnh trước lớp cứu sáng; 100% = phương án tự động đã giới hạn an toàn. Nội suy EV trong không gian log, mức khử sương, chi tiết, flash và điều chỉnh màu theo hệ số hợp lý; không nội suy mù mọi tham số (ví dụ hình dạng mask, mode, ID, trạng thái bật/tắt). 0 và 100 phải cho đúng endpoint. Đầu ra mỗi vị trí kéo được tính từ cùng snapshot, không từ kết quả kéo trước đó. Nếu engine hiện có đã có `scale`, mở rộng tương thích thay vì tạo cơ chế trùng lặp.
2. Độ sáng −100…+100, mặc định 0: âm làm tối, dương sáng thêm quanh kết quả tự động. Quy đổi sang EV theo khoảng trống vùng sáng và mức nhiễu; dải thử nghiệm ±0,7 EV, có thể thu hẹp tự động. Khi cường độ cứu sáng 0, thanh độ sáng vô hiệu hoặc không tác động trong nhóm. Chỉ ưu tiên chủ thể khi có mask tin cậy; không có người thì dùng điều chỉnh cảnh thích ứng. Không dùng Film Exposure để nâng cả nền đen. Độ sáng không được tái phân tích ảnh hoặc làm mất các lớp người dùng sửa.

Mục nâng cao (ẩn mặc định): mức khử mờ; giảm nhiễu; chi tiết; giữ hậu cảnh; mức flash; độ mềm đèn; ấm/lạnh của đèn; chọn người được cứu; chỉnh mask bằng công cụ vùng hiện có. Có ảnh trước/sau, hoàn tác, tắt từng lớp, khôi phục đề xuất AI. Giữ giao diện tối/vàng hiện hành.

## 4. Phân tích tự động — không gọi AI từ xa

Phân tích một lần trên bản thu nhỏ, lưu dữ liệu theo ảnh nguồn và phiên bản crop/geometry, không theo vị trí slider. Dùng kích thước nhận diện phù hợp runtime hiện tại (Composer ≤512 px theo tài liệu; các nhánh nhận diện đã có cấu hình riêng). Dùng crop gốc nếu người quá nhỏ. Nếu nhận diện ảnh tối thất bại, tạo bản sao phân tích gamma nhẹ/khử veil sơ bộ rồi nhận diện lại tối đa một lần khi ngân sách cho phép; tọa độ phải quy về ảnh gốc. Không dùng ảnh tiền xử lý làm nguồn xuất, kiểm tra mask với dữ liệu gốc. Nếu vẫn không tin cậy, chỉ cứu sáng bảo thủ hoặc cho người dùng khoanh/chọn người. Không bịa khuôn mặt từ oval cố định.

Tách đo theo từng người, mặt, phần da ngoài mặt, tóc, quần áo, nền, bầu trời, nguồn sáng, vùng sáng viền, vùng có flare. Mask da không phải mask mặt; không lấy tay làm mặt. Không xem toàn bộ người là da. Nếu nhiều người, giữ quyền sở hữu vùng và xử lý độc lập, không để hai lớp mặt chồng nhau.

Thông số cần có: percentile luminance P05/P10/P50/P90/P95/P99; trung bình robust; shadow/highlight coverage; tỷ lệ clipping từng kênh; chênh sáng mặt–nền; độ phân tán sáng trên mặt; độ tin cậy nhận diện; màu/ám màu; điểm đen; tương phản cục bộ; nhiễu chroma và luminance; độ mạnh biên đáng tin; độ mềm biên; điểm số veil/flare, vùng nguồn sáng; phân bố độ sáng người theo y; vùng quần áo sáng/tối. Các trường codec mới phải bounded, tùy chọn, không chứa pixel hoặc mask raster.

Dùng RGB tuyến tính cho phép tính chiếu sáng, gain, EV; chỉ số histogram có thể giữ theo định nghĩa sRGB hiện có để không phá ngưỡng/test cũ. Phân biệt rõ đơn vị; không áp ngưỡng sRGB vào linear RGB. Công thức minh họa luminance tuyến tính Y = 0,2126 R + 0,7152 G + 0,0722 B. Kiểm tra engine native đã chuyển gamma ở đâu để tránh chuyển hai lần.

### 4.1. Phân loại đa nhãn và trọng số

Một ảnh có thể đồng thời bị veil, thiếu sáng và nhiễu. Không ép vào một class duy nhất. Tạo các điểm 0–1 theo bằng chứng: backlight, severeShadow, veil, flareStreak, lowLightNoise, mixedLight, trueBlur, clippingRisk, recognitionConfidence. Tính trọng số mềm, không nhảy kết quả ở sát ngưỡng. Các ngưỡng dưới đây chỉ là giá trị khởi tạo/định hướng, cần hiệu chỉnh theo ảnh thật, đơn vị sRGB chuẩn hóa và định nghĩa metric hiện tại.

| Dạng ảnh | Dấu hiệu | Điều phối |
|---|---|---|
| Ngược sáng thường | mặt tối hơn nền rõ, vẫn có midtone | bù mặt/da + bảo vệ sáng |
| Silhouette | mặt P50 thấp, P90 người rất thấp; nền P90 cao | EV giới hạn, xử lý nhiễu, giữ đen; confidence gate |
| Veiling glare | vùng đáng lẽ tối bị nâng điểm đen, tương phản cục bộ yếu, gần nguồn sáng | khử veil cục bộ trước bù sáng |
| Flare vệt | vệt/halo sáng có hình học bất thường, có thể phủ mặt | giảm cục bộ bảo thủ; không xóa nắng nghệ thuật |
| Nửa mặt tối | P90 mặt vẫn sáng nhưng P10 thấp; shadow cluster | đèn bù theo luminance, bảo vệ nửa mặt sáng |
| Thiếu sáng toàn ảnh | người và cảnh cùng tối, không có chênh lớn | tone mapping toàn ảnh + denoise |
| Chạng vạng chủ ý | nền tối tự nhiên, có bầu trời hoặc nguồn sáng nhỏ | giữ low-key, không làm sáng cảnh bắt buộc |
| Mất nét quang học | biên thực sự rộng, thiếu high-frequency dù đủ SNR | deblur nhẹ nếu đáng tin; cảnh báo giới hạn |

Đừng chỉ dựa trên một độ sáng trung bình hay Laplacian variance: ảnh ít texture, nhiễu hoặc nén JPEG dễ đánh lừa phép đo. Dùng tương phản sau chuẩn hóa, nhiều thang không gian, biên có cấu trúc. Ảnh không có người phải có nhánh độc lập, không áp mask mặt giả.

## 5. Pipeline xử lý chính

Thứ tự logic: nguồn ảnh + snapshot lớp hiện hành → nhận diện/đo → xử lý nhiễu tối ưu theo vùng → giảm veil/flare → tính lại thống kê độ sáng cần thiết từ bản proxy sau khử veil → cứu sáng theo vùng → virtual flash (nếu chọn) → phục hồi chi tiết đáng tin → cân màu/bảo vệ highlight → kiểm tra halo/clipping → tạo recipe và render.

Thứ tự layer thực tế phải phù hợp render native. Nếu không thể đổi thứ tự do compatibility, điều phối các pass và ghi rõ thứ tự hiệu dụng. Không chạy nhiều thao tác cùng loại khiến gain cộng dồn. Lớp restore nên đặt trước lớp màu nghệ thuật nếu cấu trúc layer cho phép mà không thay đổi thứ tự công thức cũ; nếu áp sau lớp hiện có thì phân tích chính đầu vào thực tế tại vị trí chèn.

### 5.1. Giảm màn sáng mù và flare

Mục tiêu chính cho ảnh cô gái bên cây nấm: tóc và mắt bị chìm do ánh sáng tán xạ, không nhất thiết mất nét quang học. Dùng `clarity-core.js` / `dehazeField` và vùng hiện có. Không áp công thức khử sương khí quyển mạnh lên toàn mặt. Đối với veiling glare, mô hình gần đúng I = T·J + V trong linear RGB (I quan sát, J ảnh tiềm ẩn, V veil cộng, T truyền sáng xấp xỉ); một ảnh không đủ để xác định duy nhất V và T. Dùng ước lượng mềm, không tuyên bố đảo ngược chính xác quang học.

Ước lượng veil đa thang từ điểm đen cục bộ, độ tương phản thấp, phân bố nguồn sáng, lân cận đáng tin và độ nhất quán màu. Với da, tránh giả định mọi vùng tối đều phải có một kênh bằng 0. Làm mượt trường veil bằng guided filter/bilateral filter theo biên ảnh; loại vùng mặt trời, phản xạ biển, logo trắng, highlight thật khỏi phép ước lượng. Khi loại vùng khỏi estimate, tham khảo cơ chế dehaze theo `area` v138. Nếu renderer hiện chỉ khử sương hậu cảnh, thử áp một layer cục bộ cho veil trên mặt/tóc trước khi bổ sung renderer riêng. Giới hạn lượng trừ để không làm kênh âm, không tạo đen bệt hoặc biến màu.

Vệt flare dài: dùng hướng vệt, độ sáng dư so với vùng hai bên, độ tin cậy. Chỉ giảm veil hoặc highlight dư trên vùng có bằng chứng; nếu vệt bão hòa và che mắt thì không vẽ lại mắt. Ưu tiên giữ tia nắng ngoài chủ thể. Cho phép người dùng quét vùng flare bằng brush sẵn có nếu tự động không chắc. Dehaze 0–100% là cường độ tương đối, không cố định lượng trừ RGB cho mọi ảnh.

### 5.2. Khôi phục vùng tối — adaptive tone mapping

Tính gain từ luminance đích dựa vào màu da, trạng thái sáng của chính người và cảnh, không áp một mức da trắng chung. Dùng quan hệ EV = log2(Y_target/(Y+epsilon)) trên dữ liệu tuyến tính; chặn theo confidence, headroom từng kênh, SNR, mức đen và giới hạn native. Nếu có vùng da sáng đáng tin, dùng nó làm tham chiếu; nếu toàn mặt tối, chọn mức đích bảo thủ theo cảnh và cho kéo thêm. Không bao giờ lấy RGB đen tuyệt đối để suy ra albedo da.

Trường gain mềm G(x) = 2^EV(x). EV(x) được điều khiển bởi mask × trọng số shadow × confidence × headroom × giới hạn nhiễu. Giảm gain khi luminance tiến vào vùng sáng. Bảo vệ clipping từng kênh bằng smooth knee thay vì clamp cứng; kiểm tra lại ảnh sau khi áp các lớp. Giữ độ đen của tóc/quần áo, nâng nhẹ nếu còn kết cấu và mask đáng tin. Không cộng nhiều EV độc lập trên cùng da mà không kiểm soát tổng. Nếu dùng hai pass native, phải ghi tổng gain hiệu dụng, đối chiếu trần từng pass và trần tổng theo dữ liệu thực; không xem giới hạn mỗi lớp là giới hạn cả pipeline.

Tái sử dụng `face-N`, `face-shadow-N`, `face-extra-N`, `subject` và cơ chế `skinBalance` đã có. Ảnh tối sâu: cho phép tone có kiểm soát theo vùng, rất ít Film Exposure để tránh nâng nền xám. Áo trắng/logo bảo vệ sáng; áo đen giữ điểm đen. Cổ và tay cùng nguồn sáng với mặt nhưng không nâng vùng da vốn đã sáng. Khi nhiều người, chỉ mask người mục tiêu hoặc từng người đủ tin cậy. Nếu `personGuided`/mask chưa tin cậy thì không bù mạnh toàn thân.

### 5.3. Virtual Flash v2 — trường chiếu sáng tự nhiên, không lộ viền

#### 5.3.1. Audit nguyên nhân: bắt buộc trước khi thay thuật toán

Render cùng một ảnh, cùng kích thước, cùng seed và trạng thái; xuất A/B đầy đủ và crop 100%. Ghi plan components, p, focus, region stack và thứ tự render. Tắt lần lượt `subject`, `face-*`, `face-shadow-*`, `face-extra-*`, `face-glow-*`, `face-key-*`, `depth`, `clarity`, `sculpt-burn`, `sculpt-light`, layer nền/đèn/nắng nếu có; dùng đúng ID thực tế. So sánh cả từng layer riêng, stack trước/sau và cặp layer có tương tác. Kiểm tra gain do hai mask chồng, halo dương/âm, ảnh nền trung tính bị đổi, mask trễ khi crop/resize, dehaze lấy mẫu xuyên biên, alpha blending sai gamma, region feather cố định, tone trước/sau LUT, clipping do cộng EV. Đừng mặc định lỗi thuộc segment; không thay ngưỡng contour v138 nếu chưa đo.

Xuất debug local (không đưa ảnh cá nhân lên Git): alpha gốc, confidence, ownership từng người, biên trong/ngoài, illumination field chưa mask, gain hiệu dụng sau mask, bản đồ chênh EV, vùng protection và delta từng layer. Dùng màu giả chỉ ở debug; không hiển thị lên ảnh xuất. Nếu thiếu mask đáng tin, phải ghi lý do và fallback. Báo cáo bằng số đo và ảnh, không chỉ nói đã tăng Feather.

#### 5.3.2. Tách trường sáng khỏi vùng tác động

Dùng ký hiệu: I = RGB tuyến tính của ảnh sau khử veil/denoise có điều kiện; A_i = alpha/mức phủ của người i; C_i = confidence; W_i = ownership (phân quyền người i); F_i = trường sáng liên tục do nguồn sáng chiếu; M_i = đáp ứng vật liệu; H = giới hạn highlight/noise. Tất cả trường không gian dùng chung tọa độ ảnh chuẩn hóa. Các tên ký hiệu là thiết kế, không phải API có sẵn.

**F_i không được tạo bằng cách blur A_i hoặc distance transform silhouette rồi xem đó là nguồn sáng.** Đèn phải có tâm, hướng, bán kính, falloff, độ mềm riêng. Có thể tái sử dụng ellipse/local tone/đèn bù của Ray để dựng F_i. Tâm đèn mặc định gần trục camera và hướng vào vùng mặt–thân trên, không phải tâm bounding box toàn người. Giữ ánh sáng có sẵn; đây là ánh sáng bổ sung, không xóa toàn bộ bóng cũ. Cường độ trường không cần tỷ lệ nghịch tuyệt đối với độ sáng pixel: pixel càng đen càng thiếu tín hiệu, không có nghĩa càng cần boost.

MVP 2D: F_i = k_i × falloff(position, anchor, size, direction) × shape_i. Ví dụ falloff Gaussian mềm hoặc smoothstep đa vùng, normalize theo tỷ lệ mặt/người. Shape_i ước lượng theo vị trí mặt, cổ, vai, thân; ưu tiên các vùng hướng camera. Kết hợp vùng mặt và thân trên bằng weighted blend/soft-max có trần, không cộng nhiều ellipse đến mức cháy. Vùng chuyển tiếp cổ–mặt và vai–thân phải liên tục; tóc trước trán và áo quanh cổ không bị đột ngột mất sáng. Dùng shape mặc định bảo thủ khi không có landmark. Không tự dựng hình mặt khi nhận diện thất bại.

Phương án 2.5D chỉ sau khi MVP được đo: nếu Face Mesh hiện có cung cấp z/geometry đủ tin cậy, dựng normal map nhẹ, làm mượt trong miền mặt, ước lượng N·L với nguồn L gần trục máy. F_i có thành phần ambient + diffuse max(0,N·L), giảm theo confidence và chỉ dùng visibility nếu có dữ liệu. Normal chỉ giúp phân phối đèn, không phải 3D thật; kiểm tra hệ tọa độ, dấu normal và vùng che khuất. Không dùng depth giả để áp inverse-square tuyệt đối, không tạo bóng đổ hoặc catchlight giả mặc định. Không bắt buộc model mới.

#### 5.3.3. Phản hồi vật liệu và tổng EV

Đèn chiếu vào vật liệu có sẵn, không phủ lớp màu trắng. Da, tóc, vải đen, áo trắng, nền có đáp ứng khác nhau. Ước lượng độ phản xạ tương đối từ dữ liệu ảnh và mask đáng tin, không suy ra albedo tuyệt đối. Trán, gò má, mũi có fill vừa; hốc mắt được mở bóng nhưng vẫn có khối; dưới cằm giữ bóng nhẹ; cổ và tay cùng nguồn sáng với mặt nhưng không bắt buộc cùng EV. Tóc giữ sợi, đen sâu; áo đen chỉ nâng phần có texture; áo trắng giữ headroom; đèn viền nắng không tăng bừa. Không ép mọi màu da về một mức trắng/độ bão hòa cố định.

Mô hình gain gần đúng có thể dùng EV_i(x) = E_i × F_i(x) × M_i(x) × C_i(x) × H(x). E_i là mức EV mục tiêu tính từ đo sáng robust của người i, có trần theo SNR, clipping, dữ liệu đen. Giới hạn tổng EV bổ sung của cả nhóm bằng một gain budget chung. Trường gain phải mượt ở thang chiếu sáng, không chạy theo noise từng pixel. Ở RGB tuyến tính, gain g = 2^EV; bảo vệ headroom bằng smooth knee giữ tỷ lệ kênh khi phù hợp, không clamp từng kênh thô. Nếu native render sử dụng đơn vị khác, chuyển đổi qua adapter; tuyệt đối không áp gamma/EV hai lần.

Flash là lượng ánh sáng bổ sung; với người đã sáng, E_i tự nhỏ hoặc 0. Cường độ mặc định dựa vào dữ liệu ảnh, không cố đạt độ sáng như reference bằng mọi giá. Nếu có bù tối cảnh, dùng global/midtone grading nhẹ độc lập với silhouette, tránh tạo vùng tối sát mép ngoài. Flash cứng nghĩa là nguồn đèn tập trung và tương phản cảnh cao hơn, **không** nghĩa là mask cứng hoặc viền cứng. Flash mềm: diện đèn rộng hơn, độ chuyển khối nhẹ hơn, không đổi màu hoàng hôn. Không cần nền tối nếu nguồn ảnh đã đạt tương phản tốt.

#### 5.3.4. Anti-halo: compositing biên theo cấu trúc ảnh

Phân biệt biên vật thể thật (được phép có chênh sáng) với halo (dải sáng/tối ngoài ý muốn, vành, cutout hoặc bước sáng trong vật thể do mask). Không ép delta bằng 0 tại mọi biên vật thể: điều đó sẽ tạo viền tối bên trong và làm tóc giả. Không feather đồng loạt toàn ảnh. Không erode/dilate mạnh để che lỗi. Không vẽ viền đen/trắng chống lỗi.

1. Dùng alpha mềm hiện có và quyền sở hữu từng người. Kiểm tra mask với biên ảnh gốc hoặc bản proxy đã khử nhiễu nhẹ; tránh lấy hạt nhiễu làm cạnh. Dùng edge-aware refinement (guided/bilateral/joint upsample) tại dải bất định, ưu tiên cấu trúc thật. Radius theo kích thước người và độ nét ảnh, không cố định toàn ảnh. Không thay thuật toán segment gốc; thực hiện refine riêng của nhóm cứu sáng nếu cần.
2. Xác định core đáng tin, transition bất định, ngoài người chắc chắn. Dùng core để đo exposure, không dùng màu pixel biên lẫn nền để suy ra màu da. Dùng soft alpha thực tế tại tóc, bàn tay, mép áo; pixel nền chắc chắn không nhận gain nhân vật. Nếu uncertain band quá rộng hoặc mask lệch nhiều, hạ flash hoặc chuyển đèn elip mềm với mức an toàn, cho sửa vùng. Không cố bù bằng nới mask.
3. Đảm bảo trường sáng F liên tục trước khi cắt phạm vi. Khi cần nội suy vùng vật liệu, nội suy theo cấu trúc và vùng lân cận cùng người, không kéo gain từ da sang nền hoặc tạo step ở biên mask da–tóc. Alpha/ownership chỉ áp một lần cho contribution mỗi người. Nếu alpha là vùng phủ pixel hỗn hợp và chưa có foreground decontamination đáng tin, chấp nhận kết quả bảo thủ; không tuyên bố tách foreground thật từ một pixel hỗn hợp. Tránh nhân alpha nhiều lần (làm mép tối) hoặc blend layer độc lập nhiều lần (làm mép sáng).
4. Kết xuất delta có kiểm soát trong linear RGB: J = toneShoulder(I × 2^EV_i); delta = J − I; output = I + tổng (W_i × A_i × delta_i), với trọng số chuẩn hóa sao cho tổng độ phủ hiệu dụng ≤ 1 và không tính alpha hai lần nếu W đã chứa coverage. Nếu có một trường gain chung đã chứa alpha, dùng trực tiếp và không blend alpha lần nữa. Tone shoulder phải giữ identity ở EV=0. Bảo vệ nền, da sáng, kênh clipping, kiểm tra thứ tự với các lớp native. Đây là công thức tham chiếu, không ép tạo renderer mới nếu native tools có thể đạt kết quả tương đương.
5. Với nhiều lớp người/nền, ưu tiên một pass gain hợp nhất hoặc cơ chế stack có ngân sách chung nếu kết quả chứng minh tương đương. Không làm tối nền theo mask đảo rồi bù sáng người theo mask khác kích thước. Nếu cần grading nền, chọn đường cong cảnh mức nhẹ với protection nhất quán và không tạo dải tối sát mép. Không thay đổi pixel ngoài vùng trong chế độ chỉ đèn chủ thể, trừ bước khử veil/cứu toàn cảnh đã được bật riêng.
6. Kiểm tra cả boundary ngoài lẫn phía trong. Nếu phát hiện halo, tìm lớp gây ra và sửa nguyên nhân: mask sai → refine; hai lớp cộng → hợp nhất/giảm overlap; gain quá mạnh tại dải bất định → hạ local gain; dehaze lấy mẫu qua biên → tách miền estimate; nền bị burn viền → giảm/loại layer nền. Không có bước 'blur ảnh cuối để che viền'.

#### 5.3.5. Nhóm nhiều người, đặc biệt ảnh tập thể

Dùng RayVision và nhận diện/crop từ nguồn để có mặt nhỏ. Tài liệu handoff từng nêu nhánh refine theo điểm tối đa 3 khuôn mặt: kiểm tra giới hạn hiện hành, không giả định đã hỗ trợ mọi người. Nếu có 6 người, nhận diện/đo từng người qua batch hoặc crop tuần tự, giới hạn RAM; không bỏ 3 người còn lại hoặc dùng mặt giữa làm chuẩn. Nhận diện lần hai trên proxy nâng gamma có kiểm soát nếu thiếu mặt; kiểm tra ảnh gốc. Phân quyền mask ở vùng chồng lấn. Không dùng max alpha từng người mà mất ownership tại vùng giao nhau.

Với một nhóm đứng chung mặt phẳng tương đối, dùng một nguồn sáng nhóm có cùng hướng, nhiệt màu, falloff rộng; mỗi người có bù phơi sáng nhỏ riêng theo tín hiệu và bóng, không tạo sáu đèn tròn rời trên mặt. Tránh quầng sáng từng khuôn mặt, mặt nổi như dán vào thân, tay/cổ tối bất thường. Nếu mặt nhỏ mất tín hiệu, nâng toàn cảnh hoặc nhóm nhẹ và giữ chi tiết sẵn có; không vẽ lại mắt, môi. Hiển thị lựa chọn chỉnh từng người khi nhận diện đủ tin cậy, không yêu cầu người dùng chỉnh thủ công mặc định.

#### 5.3.6. Thanh trượt và fallback

Cường độ flash đổi năng lượng/EV của trường sáng, không đổi kích thước người hay mask. Thanh Độ sáng chỉ dịch mục tiêu ánh sáng có giới hạn và giữ phân bố F, không áp một Exposure toàn người thứ hai. Negative brightness giảm mức sáng từ kết quả auto; 0% nhóm trả đúng snapshot. Khi tăng cường độ, không tự tăng sharpen hoặc tối nền theo cách gây halo. Tính mọi giá trị từ cùng snapshot và cached fields. Nếu cảnh quá tối/noise hoặc biên quá không chắc, clamp gain theo vùng; thông báo ngắn 'Ảnh thiếu dữ liệu vùng tối' khi có ích. Không bắt người dùng mua AI hoặc gửi ảnh đi nơi khác.

### 5.4. Cứu chi tiết và giảm nhiễu — quan trọng nhất với ảnh tối mất nét

Không đồng nhất giảm nhiễu với làm mịn da. Ưu tiên kênh chroma và vùng tối phẳng; giữ biên mắt, môi, tóc, kết cấu áo. Ước lượng noise robust từ sai khác high-pass ở các patch phẳng, loại patch biên; ảnh JPEG có lượng tử hóa, noise median bằng 0 không chứng minh ảnh sạch. Gain lớn sẽ tăng nhiễu và banding, vì vậy xử lý nhiễu trước hoặc cùng lúc nâng sáng, rồi kiểm tra hậu kỳ.

Phân tích đa thang trên luminance: B = smooth_edge_aware(Y), D = log(Y+eps) − log(B+eps); có thể chia D thành dải trung và cao bằng Laplacian pyramid. Đây là tách xấp xỉ chiếu sáng và chi tiết, không tách hoàn hảo phản xạ. Thay đổi phần base bằng gain mềm, khôi phục residual có kiểm soát theo noise/confidence. Không nhân high-frequency toàn vùng tối với hệ số lớn.

Quy trình: giảm chroma blotch; suppress residual thấp hơn mức nhiễu; tăng contrast vi mô ở dải trung; sharpen nhẹ trên cạnh có cấu trúc; bảo vệ vùng phẳng, da, background noisy và highlight. Dùng native clarity/detail nếu đạt mục tiêu. Nếu thiếu denoise hoặc detail mask tin cậy, bổ sung helper cục bộ đa thang, được bật qua version mới; không sửa mặc định clarity. CLAHE chỉ cân nhắc trên luminance với clip limit nhỏ, không dùng làm cứu sáng chính (dễ tăng noise/halo).

Mất nét quang học nhẹ: chỉ thử deconvolution có regularization hoặc unsharp có threshold khi có biên/PSF ước lượng đáng tin; tự dừng nếu ringing hoặc noise tăng. Không dùng blind deconvolution nặng ở mỗi slider. Mất nét do chuyển động hoặc pixel đã clipping: thông báo giới hạn, ưu tiên ảnh tự nhiên hơn là nét giả. Không dùng CodeFormer/GFPGAN/face generation trong giai đoạn này; nếu sau này có chế độ phục dựng riêng phải là opt-in, đánh dấu nội dung suy diễn, kiểm tra giấy phép model.

#### 5.4.1. Nhánh Severe Low-Light / High Grain (ảnh tập thể)

Ảnh IMG_6726.jpeg có biểu hiện tối toàn cảnh, hạt dày, ám màu và khuôn mặt nhỏ. Không xem mặc định là flare hay ngược sáng; không thể xác nhận hạt là noise cảm biến, scan/film grain hay nén chỉ từ JPEG. Đo luma/chroma noise và cấu trúc hạt trong patch phẳng ở nhiều mức sáng, tách biên mạnh. Không dùng preset film/grain mới trong chế độ cứu ảnh. Nếu người dùng muốn giữ thẩm mỹ film, cho tùy chọn giữ hạt, không bắt buộc xóa toàn bộ.

Trình tự ưu tiên: chroma denoise nhẹ → luminance denoise đa thang theo SNR → mở sáng base → kiểm tra noise sau gain → phục hồi residual/edge có thật → cân ám màu → flash nếu còn cần. Nếu ánh sáng mù đồng thời tồn tại, ước lượng veil trên proxy đã giảm noise để không khuếch đại hạt, sau đó áp correction giới hạn; thứ tự thực tế cần benchmark. Không áp dehaze mạnh lên ảnh tối hạt dày. Có thể dùng wavelet shrinkage/edge-aware bilateral hoặc guided filter nhỏ, không dùng blur mặt/beauty smoothing thay denoise. Giữ mắt, tóc, đường nếp áo và viền chữ. Dừng tăng gain nếu residual không đủ độ tin cậy. Không tạo texture hoặc mặt mới.

Đánh giá công bằng bằng so sánh baseline và bản mới tại **mức sáng mục tiêu gần nhau** (nếu có thể); noise thấp do ảnh vẫn tối không phải thành công. Với ảnh thật, xem toàn ảnh và crop từng mặt 100%; không đánh giá chỉ bằng độ sáng trung bình. Kiểm tra không thêm hạt, không đổi màu đồng phục, không làm mất nét chữ A4, không làm sáng một người rồi bỏ các mặt khác. Nếu ảnh thiếu chi tiết thật, ghi giới hạn và cung cấp bản cứu sáng tự nhiên bảo thủ.

### 5.5. Bảo vệ màu và hậu cảnh

Cân màu sau lift chỉ khi có bằng chứng ám màu do bóng hoặc flare, giới hạn độ lệch từng kênh và bảo toàn luminance khi sửa hue. Tận dụng `skinBalance` nhưng không ép mọi tông da vào một sắc cố định; kiểm tra người da sáng/ngăm/tối và ánh đèn màu chủ ý. Lấy màu da hiện hữu, vùng đã sáng và ánh sáng cảnh làm tham chiếu. Không tự thay đổi makeup. Tóc/áo không bị ám xám/xanh khi nâng sáng; sky mask và highlight mask bảo vệ nắng, mây, phản chiếu biển. Không tự nhuộm trời theo màu preset trong kiểu cứu sáng tự nhiên.

### 5.6. Kiểm tra chất lượng tự động và vòng phản hồi

Render proxy cho phương án, đo lại mặt/nền, clipping, noise, halo, màu. Nếu sai mục tiêu, giảm đúng lớp gây lỗi và thử lại tối đa 1–2 lần, không vòng lặp vô hạn. Ví dụ clipping tăng: giảm EV/flash hoặc tăng highlight protection; halo: xác định layer gây lỗi, sửa gain/ownership/biên hoặc bỏ burn nền theo mục 5.3; không mặc định thu mask; áo đen xám: giảm body lift; nhiễu: giảm gain/detail và tăng denoise vừa phải. Nếu chất lượng không tăng một cách tin cậy, dùng kết quả an toàn hơn hoặc đề nghị chỉnh vùng. Không tự tăng sáng chỉ để đạt metric.

## 6. Cơ chế lớp, cache và hiệu suất

Nhóm AI là một stack chỉnh sửa được: veil, shadow/subject fill, face/extra skin, flash, detail, color balance, background protection. Chỉ tạo lớp có tác dụng; không lưu lớp trung tính trừ trường hợp cần giữ tương thích. Gộp các lớp pointwise tương đương nếu chứng minh toán học và test bảo toàn kết quả, tránh đổi thứ tự nonlinear. Dùng cache mask raster, bounds, renderCropped và preview scheduling hiện có. Giữ mọi thay đổi của người dùng theo baseline; không tự khôi phục lớp đã xóa. Không ghi mặt nạ raster hoặc ảnh gốc vào recipe JSON. Reapply ảnh khác phải nhận diện lại; recipe chứa quyết định, trọng số, tham số và phiên bản, không chứa thông tin định danh khuôn mặt. Việc tạo recipe không đồng nghĩa upload/chia sẻ.

Khi kéo slider: chỉ cập nhật tham số/render, không chạy nhận diện, không phân tích lại trừ khi nguồn/crop/geometry đổi. Coalesce request theo frame, hủy job stale, render nhẹ khi kéo và bản nét sau thả. Không hạ preview khi chỉ chạm ảnh. Xuất ảnh lấy nguồn độ phân giải gốc và cùng recipe, không phóng ảnh preview. Nếu xử lý tile, overlap phải đủ kernel và gain field không được tạo đường nối. Dùng typed array, giải phóng buffer, không giữ nhiều canvas RGBA full-resolution; một ảnh 12 MP RGBA8 đã khoảng 48 MB, Float32 RGB khoảng 144 MB chưa tính overhead. Ưu tiên renderer/GPU hiện có; CPU/WASM fallback; feature-detect WebGPU, worker/offscreen canvas, không bắt buộc browser hỗ trợ. Thử cả Safari iPhone/Capacitor và desktop. Chỉ bổ sung ONNX inference local nếu baseline thực sự không đạt, model có giấy phép thương mại rõ ràng và benchmark cho thấy khả thi. Repo đã khai báo onnxruntime-web ở devDependencies nhưng phải kiểm tra asset/runtime đóng gói thực tế.

**Không phí AI theo lượt không đồng nghĩa không có chi phí phát triển hoặc phân phối model.** Không đưa SDK cloud, endpoint analytics chứa ảnh hoặc CDN bắt buộc vào pipeline. Kiểm thử offline/cold-start tài nguyên đã đóng gói, phân biệt lần tải asset đầu tiên với inference. Zero-DCE gốc ghi rõ implementation non-commercial; không lấy code/weights đó vào app thương mại nếu chưa có quyền. Kiểm tra giấy phép riêng của Zero-DCE++ và mọi model/weights/dataset trước khi tích hợp. Không cần Zero-DCE để triển khai MVP.

## 7. Ba ca tham chiếu trọng tâm

**A — Cô gái bên cây nấm (IMG_6691.jpeg; ảnh đối chiếu IMG_6690.webp):** đánh giá veiling glare và vệt xiên trên mặt. Nhận diện mặt/tóc, bảo vệ nắng viền, thử khử veil theo vùng, nâng mặt vừa, khôi phục texture có thật và điều chỉnh chroma. Ảnh kết quả mẫu sáng mặt, tóc rõ hơn và có cảm giác đèn bù; không suy ra rằng app kia dùng thuật toán nào. Ray không được tự trang điểm theo mẫu. Kiểm tra mắt, miệng, tóc ở 100%, vùng má không bệt, nền/tia nắng còn tự nhiên. So sánh A/B: rescue cũ; rescue mới không flash; rescue mới flash mềm. Ưu tiên nhánh veil trước exposure.

**B — Cô gái bên biển hoàng hôn (7CE98DEA-EF1F-4EAC-8B9D-046BA42CC205.jpeg; mẫu IMG_6711.webp):** khuôn mặt rất tối, trang phục đen, mặt trời sáng và biển phản xạ mạnh. Thử nhận diện proxy nếu cần; bù mặt, cổ, bàn tay theo vùng; tăng sáng thích ứng nhưng giữ áo đen, kiểm tra vùng mắt và mũ; không nâng toàn nền. Nếu chọn flash thì tạo tương phản chủ thể-nền và màu ánh sáng phù hợp. Không yêu cầu thấy từng sợi tóc hay phục hồi vùng pixel đen hoàn toàn. Nếu thiếu tín hiệu, giảm gain và báo ảnh mất chi tiết. So sánh với phương án native hiện tại trước khi quyết định cần thuật toán mới nào.

**C — Ảnh tập thể A4 (IMG_6726.jpeg; screenshot Ray IMG_6727.webp):** thiếu sáng toàn cảnh, nhiều hạt, 6 người. Chạy Độc bản AI, Cứu sáng & nét, Màu phim cứu sáng cũ làm baseline; ghi layer gây halo, khả năng nhận diện mỗi người. So sánh ba bản mới: cứu chất lượng không flash, flash mềm nhóm, flash trực diện mức vừa. Không thêm grain. Đèn không được tạo các vòng sáng riêng biệt trên mặt, không lộ viền áo/tóc. Kiểm tra chữ A4, logo/nếp áo, màu xanh áo dài, vùng tối của tóc và người xa. Kiểm thử kéo 0/25/50/75/100 và độ sáng âm/dương. Ảnh đã nén/hạt nặng có giới hạn phục hồi; không bắt buộc giống ảnh chụp lại bằng máy khác.

Các ảnh Threads còn lại dùng làm minh họa phong cách, không phải ground truth. Không tải hoặc commit ảnh cá nhân lên repo; lưu scratch cục bộ và chỉ đưa vào bộ test khi có quyền sử dụng. Ảnh screenshot đã resize/nén không dùng như reference đo fidelity chính xác.

## 8. Ma trận kiểm thử và nghiệm thu

Bộ test tối thiểu đề xuất: 30–50 ảnh có quyền sử dụng, chia nhóm ngược sáng nhẹ/mạnh; veil/vệt flare; mặt nửa sáng; người đứng xa; nhiều người với da khác nhau; quần áo đen/trắng; cảnh đêm; ảnh không người; cảnh đã đúng sáng; ảnh blur/nhiễu/clipping. Có fixture tổng hợp với ground truth và vùng đo. Tách ảnh dùng tinh chỉnh ngưỡng khỏi ảnh nghiệm thu để tránh overfit. Với ảnh thật không có ground truth, dùng A/B blind và xem 100%; không chấm chất lượng chỉ bằng tăng luma.

| Tiêu chí | Điều kiện nghiệm thu đề xuất |
|---|---|
| Cường độ | 0 khớp snapshot, 100 khớp auto; kéo lên/xuống lặp lại cho cùng kết quả; không thay mask |
| Độ sáng | Mặt mục tiêu thay đổi đơn điệu trong mức an toàn; endpoint có clamp mềm; không làm cháy kênh |
| Áo đen / logo trắng | Giữ các kiểm thử hiện có (person-light test có giới hạn áo đen +6/255, logo không clipping); không xem số này là ngưỡng tuyệt đối cho mọi ảnh |
| Hậu cảnh | Kiểu tự nhiên không sáng/tối không cần thiết; flash chỉ thay đổi nền theo ý đồ; clipping mới ở vùng bảo vệ không tăng đáng kể |
| Halo | Đo chênh đổi sáng ở dải sát biên và dải xa theo phương pháp v138; so với baseline; không viền nhìn thấy |
| Texture và noise | Biên đáng tin không suy giảm bất thường, noise ở vùng phẳng không tăng quá mức so với độ sáng đạt được; xem crop 100% |
| Nhận diện | Không lấy tay làm mặt, không bù nhầm người, không sửa nền do mask sai; fallback an toàn |
| Công thức | Encode/decode/adapt, lớp tắt/xóa còn nguyên; ảnh cũ không thích ứng giữ đúng tham số và pixel trong test đóng băng |
| Export | Giữ độ phân giải gốc; ảnh preview và export tương ứng trong sai số resize/color management; không mất lớp |
| Offline | Không request ảnh/API inference; test bằng airplane mode/devtools sau khi tài nguyên đã có |
| Hiệu năng | Đo thời gian cold/warm, kéo slider, export, peak memory trên thiết bị thật; không đặt SLA giả định trước benchmark; không tệ hơn baseline đáng kể |

Chạy các test sẵn có `ai-composer-backlight`, `ai-composer-person-light`, `ai-composer-severe`, `ai-composer-render`, `ai-composer-recipes`, `ai-composer-runtime`, `ai-composer-ui`, `subject-halo`, `clarity-compatibility`, `composer-render-speed`, `preview-quality`, `vision-hub` và các test liên quan. Bổ sung test riêng cho veil trên mặt, negative brightness, strength endpoint, flash không clipping, noise gating, ảnh blur không dựng chi tiết, offline và hồi quy layer. Không thay hash fixture chỉ để test xanh; nếu thay đổi chủ đích thì giải thích, xem ảnh và giữ hành vi legacy khi cần. Chạy `npm run source:build` khi sửa source editor; `npm run source:check`; `node --test test/ai-composer*.test.cjs`; `npm test`; `npm run build:web` theo tài liệu. Không báo đã chạy nếu chưa chạy.

### 8.1. Bộ kiểm thử Anti-Halo và Natural Flash bắt buộc

- Fixture người có mép mềm, tóc sợi, áo đen cạnh nền sáng, áo trắng cạnh nền đen, mặt nửa sáng, cổ/tay giao tóc; tạo ground truth đơn giản bằng một trường sáng mượt có alpha biết trước. So sánh sai số delta/gain với ground truth, không chỉ đo mặt sáng hơn.
- Fixture alpha lệch 1–3 px ở các kích thước proxy khác nhau, alpha mềm, mask hai người chồng nhau, mask da thiếu, background có nguồn sáng chạm mép. Test cả confidence thấp. Không tạo vòng sáng/tối và không vượt budget do cộng lớp.
- Đo delta EV/log-luminance có epsilon và chỉ dùng pixel có tín hiệu đủ tin cậy. Dùng signed distance theo biên, lấy dải nền gần và xa như v138 (0,3–2,5% chiều ngang và 4–8% là tham chiếu repo, điều chỉnh theo kích thước người), thêm dải trong biên. Đo median, P90/P95 absolute residual, phân biệt halo sáng và tối, loại cạnh vật thể/nguồn sáng có chủ ý. So sánh với baseline và kiểm tra profile cắt ngang biên: không overshoot/undershoot thành dải mới, không bước sáng bất thường trong da/tóc/áo. Không coi tất cả chênh sáng ở biên thật là lỗi.
- Với chế độ chỉ flash, vùng nền chắc chắn (ngoài transition) phải giữ nguyên trong renderer nếu không có lớp cảnh khác. Nếu có nền grading thì so với bản grading-only để tách delta do flash. Fixture kiểm tra sai số do màu/resize theo pipeline hiện hữu, không đặt ngưỡng tùy tiện cho mọi ảnh thật.
- Đo face-to-neck và skin-to-skin transition, độ sáng tại tâm đèn và biên trong; da không sáng dạng plateau; giữ bóng dưới cằm, vùng tóc đen và highlight thật. Kiểm tra hình dạng trường sáng không phụ thuộc trực tiếp contour. Áo đen/áo trắng đáp ứng khác nhau mà không tạo mảng tô.
- Test kéo slider, tắt riêng flash và nền, lưu/reload, preview/export full-res; không tái scan khi kéo, không thay geometry field, không tạo halo chỉ ở ảnh export. Cùng slider/cùng snapshot/cùng recipe phải cho kết quả xác định.
- Nghiệm thu ảnh thật tại màn điện thoại và crop 100%, tối thiểu ba người đánh giá nếu có điều kiện; ghi rõ số người thực tế. So sánh old/new cùng độ sáng chủ thể để tránh bản mới hết halo chỉ vì tối hơn. Tiêu chí không thương lượng: không có viền sáng/tối nhân tạo nhìn thấy, flash tập trung tự nhiên, không cắt dán, không đổi nhận dạng, nền không bị tác động sai. Không tuyên bố đạt nếu chưa xem ảnh thật.

## 9. Lộ trình thực hiện — giao cho Codex theo thứ tự

**Mốc 0 — Audit và baseline:** xác nhận commit, module, đơn vị tham số, thứ tự renderer; render ba ảnh mẫu ở các kiểu hiện hành. Tách từng layer và xuất debug map theo 5.3.1. Báo cáo nguyên nhân halo theo bằng chứng, ghi trường hợp không tái hiện được. Không đổi engine ở mốc này.

**Mốc 1 — Natural Flash & Anti-Halo:** xây trường sáng độc lập với mask, ánh sáng mặt–cổ–thân trên liên tục, bảo vệ vật liệu và vùng biên. Dùng native light/tone/region tools trước; chỉ bổ sung gain helper nhỏ nếu native không đạt. Tạo fixture tổng hợp có ground truth; so sánh cùng mức sáng. Giữ legacy. Đây là mốc ưu tiên hàng đầu về thiết kế; nhánh ảnh nhiễu phải được xử lý ở mốc 2 trước khi nghiệm thu flash mạnh.

**Mốc 2 — Severe Low-Light / Veil / Detail:** khử noise thích ứng, khử màn sáng mù có bằng chứng, phục hồi chi tiết còn thật, cứu nhóm nhiều người và fallback. Tắt grain mới. Không tăng flash trên dữ liệu noise/cháy mà không qua gate. Thử ba ca nguồn. Chọn native hoặc helper nhỏ dựa vào benchmark. Không dùng API hoặc model tạo sinh.

**Mốc 3 — One-touch:** phân loại đa nhãn, tự phối thứ tự lớp, QC tối đa 1–2 vòng, tích hợp hai thanh cường độ/độ sáng. Thêm flash cứng/mềm và giữ màu hoàng hôn. Các kiểu cứu sáng có mục tiêu chất lượng độc lập với preset nghệ thuật. Giữ recipe, undo, cache, tương thích legacy. Không tự tăng saturation, grain, makeup.

**Mốc 4 — Nghiệm thu:** test anti-halo, ảnh thật, hiệu năng, offline, full-res export, lưu recipe và regression toàn app. Đóng gói nguồn theo repo, không tự publish. Sau mỗi mốc có diff nhỏ, ảnh A/B, test đã chạy/chưa chạy, vấn đề còn tồn tại và rollback.

**Chỉ xem xét model mới** nếu phương pháp hiện có không đạt nhóm lỗi được định nghĩa. Lập đề xuất riêng về giấy phép, kích thước, hiệu năng, quyền riêng tư, chất lượng, fallback. Không dùng cloud để lấp khoảng trống. Không nhét nhiều tính năng không liên quan vào lần sửa này.

## 10. Yêu cầu báo cáo bàn giao của Codex

Trả về: commit/baseline và danh sách module/symbol thực tế; lý do chọn điểm tích hợp; phần nào dùng lại và phần nào mới; thuật toán phân loại và tham số/đơn vị; ảnh so sánh ba ca gốc và các ca khó; kết quả kiểm thử (đã chạy/chưa chạy rõ ràng); benchmark thiết bị; xác nhận offline; các lỗi chưa khắc phục (clipping, blur, flare che mất dữ liệu, mask sai); cách hoàn tác và phiên bản nguồn. Nếu chưa chạy được, ghi đúng blocker, không nói đã hoàn thành. Không tự sửa các phần ngoài phạm vi.

## 11. Tài liệu tham khảo

- RAY PHOTO README: https://github.com/linhhoang3105-boop/RAY-PHOTO/blob/main/README.md
- RAY AGENTS: https://github.com/linhhoang3105-boop/RAY-PHOTO/blob/main/AGENTS.md
- AI Composer handoff: https://github.com/linhhoang3105-boop/RAY-PHOTO/blob/main/docs/AI-COMPOSER-HANDOFF.md
- Module map: https://github.com/linhhoang3105-boop/RAY-PHOTO/blob/main/source/module-map.json
- Person light test: https://github.com/linhhoang3105-boop/RAY-PHOTO/blob/main/test/ai-composer-person-light.test.cjs
- Severe test: https://github.com/linhhoang3105-boop/RAY-PHOTO/blob/main/test/ai-composer-severe.test.cjs
- Google Portrait Light — gain/quotient map: https://research.google/blog/portrait-light-enhancing-portrait-lighting-with-machine-learning/
- Single Image Portrait Relighting: https://research.google/pubs/single-image-portrait-relighting/
- Guided Image Filtering, He et al.: https://people.csail.mit.edu/kaiming/eccv10/index.html
- Computational Photography, MIT — glare suppression: https://people.csail.mit.edu/fredo/comp-photo-book/09-optics-lenses-and-aberration-correction-09-glare-suppression.html
- MediaPipe Face Landmarker: https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker
- ONNX Runtime Web: https://onnxruntime.ai/docs/tutorials/web/
- Zero-DCE (tham khảo, repo implementation ghi non-commercial): https://github.com/Li-Chongyi/Zero-DCE
- Zero-DCE++ (kiểm tra giấy phép trước sử dụng): https://github.com/Li-Chongyi/Zero-DCE_extension
- Flare7K (dataset flare ban đêm, không mặc nhiên phù hợp flare nắng): https://papers.nips.cc/paper/2022/hash/1909ac72220bf5016b6c93f08b66cf36-Abstract-Datasets_and_Benchmarks.html

## 12. Lệnh triển khai ngắn (đọc cùng toàn bộ đặc tả)

Claude Code/Codex: Hãy triển khai nâng cấp RAY AI Light Recovery v2 theo tài liệu này trên nhánh thử nghiệm của repo hiện hành. Đầu tiên audit nguyên nhân halo bằng render từng layer, sau đó ưu tiên sửa Natural Flash & Anti-Halo theo mục 5.3. Mask chỉ giới hạn vùng tác động, không là hình dạng nguồn sáng. Tận dụng các native engine, hệ thống nhận diện, tone, ánh sáng, clarity, vùng và layer có sẵn; không thay Color Engine, Makeup Engine, bộ màu, tóc hoặc tính năng ngoài phạm vi. Không gọi API, không dùng AI tạo sinh, không thêm model trả phí. Bảo vệ màu/chi tiết gốc, bổ sung nhánh thiếu sáng nhiễu cao, flare, nhiều người và mất nét. Cho AI tự chọn plan một chạm, hai slider cường độ và độ sáng có thể kéo lên xuống. Tự render kiểm tra halo, clipping, noise, màu, giảm đúng layer gây lỗi. Giữ tương thích công thức cũ, full-res export và offline. Dùng ba ảnh nguồn trong mục 7 làm ca nghiệm thu nếu được cung cấp, không commit ảnh cá nhân. Thực hiện lần lượt các mốc 0–4; sau mỗi mốc lưu diff và kết quả test. Nếu thiếu tài nguyên hoặc chưa tái hiện lỗi, báo rõ, không bịa kết quả. Không phát hành tự động.

**Kết luận:** Ray cần điều phối thông minh các phép biến đổi ánh sáng có kiểm soát, không cần mua AI theo ảnh. Mục tiêu thực tế là tái chiếu sáng và phục hồi thông tin còn tồn tại, bảo toàn người, màu sắc, bối cảnh và chất lượng nguồn. Không đánh đổi các mục tiêu đó để có kết quả trắng sáng bằng mọi giá.
