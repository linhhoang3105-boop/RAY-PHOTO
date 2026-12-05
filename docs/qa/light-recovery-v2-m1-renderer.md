# Mốc 1 — renderer Natural Flash và Anti-Halo

Thực hiện trên nhánh thử nghiệm `work/ai-light-recovery-v2`, nền mốc 0 `863ed9209df7e5216960c2e835af630c1b27f0a3`. Tài liệu này ghi phần renderer M1; việc nhận diện ảnh thật, noise/veil/detail, UI một chạm và nghiệm thu cuối thuộc các mốc tiếp theo. Chưa phát hành.

## Năng lực native còn thiếu và điểm tích hợp

Kiểm kê ở `light-recovery-v2-architecture.md` xác nhận Light cũ chỉ đổi hình học gradient, Tone cục bộ và Adjust Scope trộn delta sRGB, Clarity Fill chưa có nguồn đèn độc lập. Baseline từng lớp đã được ghi riêng ở `light-recovery-v2-baseline.md`. Vì vậy thêm helper nhỏ opt-in, không thay Color Engine, Makeup Engine hoặc renderer của công thức cũ.

`light-recovery-core.js` là UMD/CommonJS thuần CPU, dùng `RayAdjustScope` và Region Paint qua các API sẵn có. `light-recovery-adapter.js` bọc `bodyWarp` sau Tone/Clarity để cùng hoạt động trong preview và đường xuất nguồn. Chỉ chạy khi `p.rayRecovery.version === 2` và amount > 0. Các khóa khác: `rayRecoveryAmount` 0–1, `rayRecoveryBrightness` −1…1.

Descriptor M1 có `stage:'light'`; nguồn đèn `{cx,cy,rx,ry,angle,softness}`, tối đa 10 người, permission vector, skin/hair region tùy chọn, EV/confidence/noise riêng, sceneEV, flashEV, maxEV, mode, warmth và brightnessEV. Validator chặn khóa lạ, raster, accessor, prototype không thuần, số không hữu hạn, hình học/range quá mức, ID trùng và vector quá dài. Các scalar/geometry được chuẩn hóa thành JSON thuần, không có ảnh hoặc mask raster.

Vùng `p.adjustRegion` do người dùng vẽ được engine đọc một lần qua `Scope.weight`. `renderScoped` bỏ lần blend sRGB bên ngoài **chỉ cho lượt v2**; `scoped()` và `weight()` giữ nguyên nghĩa. `pointwise` từ chối lượt không gian này, tránh crop làm dịch trường tọa độ. `neutral`, `Layers.cleared` và `Layers.setState` xóa/reset tham số mới để không rò sang lượt tiếp theo. Component v2 dùng riêng descriptor và vùng; codec phải từ chối trộn thêm effect legacy khác trong cùng component.

## Phân bố đèn, vật liệu và alpha

- Trường Gaussian quay được dựng từ vị trí/hướng/kích thước/độ mềm nguồn đèn, độc lập silhouette và user scope. Tọa độ chuẩn hóa, góc dùng tọa độ ảnh; aspect ratio được xét khi quay.
- EV người cộng năng lượng flash và dịch brightness rồi nhân trường đèn, response vật liệu, tín hiệu tối còn tin cậy, SNR và confidence. Tất cả chịu ngân sách EV chung, kể cả scene lift dương. Người chồng nhau nhận các contribution chuẩn hóa sao cho tổng coverage ≤1.
- Đèn tác động trong RGB tuyến tính. Shoulder theo peak chung giữ tỉ lệ kênh, không tạo thay đổi khi EV=0; bảo vệ riêng khoảng trống kênh khi thêm sắc ấm/lạnh. Alpha trộn delta tuyến tính đúng một lần. Flash-only không có lớp scene giữ nguyên nền chắc chắn ngoài transition; alpha ảnh nguồn không bị sửa.
- Prototype màu vật liệu được đo trong core của skin/hair region, sau đó đáp ứng theo màu quan sát trong cùng người. Semantic mask không trở thành stencil EV. Nhờ vậy, vùng da cổ bị thiếu trong mask không tạo bước sáng trên cùng màu/chất liệu. Vải gần đen, ít sắc độ nhận mức rất thấp; đen không có tín hiệu không được tạo dữ liệu mới. Không suy ra albedo da tuyệt đối hoặc làm trắng da.
- Khi không có người, scene brightness vẫn đổi đơn điệu quanh mức auto, có EV budget và shoulder; amount=0 trả nguyên byte đầu vào, kể cả brightness khác 0. Kéo điều khiển không đổi anchor, kích thước đèn hoặc vector vùng.

## Sửa coverage theo cấu trúc ảnh

Baseline tổng hợp có mask lệch +1 và +3 px cho thấy median viền bằng 0 vẫn che được một dải lỗi mỏng: trước refine, P95 EV ngoài người khoảng .975 và 1.053, lần lượt 130/410 pixel nền bị đổi. Không dùng median đơn độc để tuyên bố hết halo.

So sánh matched-brightness sau refine cuối: chênh median EV khuôn mặt so với baseline cũ dưới .0085EV; P95 residual EV ngoài người khoảng **.017981EV** ở cả lệch 0/1/3px, áo đen median +1 mức byte, không có clipping mới. Số pixel nền còn khác 1 mức hoặc rất nhỏ là 291/295/392; ngay mask căn đúng cũng có residual rất nhỏ sau refine. Vì vậy không tuyên bố kết quả trùng tuyệt đối true alpha; số đo gồm lượng tử hóa và bất định mô hình màu. Ảnh/debug/profile nằm trong `scratch/light-recovery-v2/matched-guided-final` tại phiên làm việc, không đưa ảnh cá nhân vào repository.

Nhánh v2 dựng guide ảnh và permission ở tối đa 512px, dùng vùng chuyển tiếp có bán kính 3–8px theo kích thước người. Đo màu foreground/background có core permission tin cậy theo pháp tuyến alpha; ở góc contour, tìm thêm trong nón phía trong có giới hạn để tránh lấy mẫu foreground còn lẫn nền. Độ tách màu, sai số mô hình màu, mức tập trung biên và độ khớp với endpoint quan sát quyết định mức refine. Cảnh confidence thấp hoặc không có bằng chứng màu/biên giữ coverage bảo thủ. Confidence của nhận diện vẫn giới hạn năng lượng; bằng chứng ảnh đủ mạnh không bị buộc giữ lại một phần alpha sai chỉ vì confidence <1.

Đây là refine coverage ở dải bất định, không phải làm nguồn đèn theo distance transform, nới contour legacy, tăng Feather toàn vùng, erode đồng loạt hoặc blur ảnh cuối. Không đặt EV=0 ở mọi biên phía trong. Nội dung RGB chỉ được đọc để hướng dẫn; không làm mờ ảnh để giấu viền. Lookup core có thể dài hơn dải refine ở góc nhưng không mở rộng dải hay hình đèn.

**Giới hạn:** mô hình hai màu cục bộ là xấp xỉ, không phải tách foreground thật. Tóc sợi/motion blur, foreground và background cùng màu, alpha sai xa ngoài dải, nhiều vật liệu phức tạp hoặc nguồn sáng bị clipping không được bảo đảm phục hồi. Các trường hợp này cần QC và fallback giảm tác động/chỉnh vùng, cùng đánh giá ảnh thật; test tổng hợp đạt không đồng nghĩa nghiệm thu mọi ảnh.

## Cache và bộ nhớ

Trường hình học, alpha đã hướng dẫn và prototype được nhớ theo descriptor geometry/confidence, kích thước và fingerprint đầy đủ của input. Kéo amount/brightness từ cùng snapshot dùng lại dữ liệu này, không gọi nhận diện hoặc phân tích vật liệu lại. Thay input/crop/geometry/confidence tạo khóa mới. Chỉ giữ một bộ prepared; mask/guide được giới hạn ở 512px và tái sử dụng cache raster native. Apply không tạo mảng RGB Float32 toàn ảnh hoặc mảng mới cho từng pixel. Debug maps chỉ được yêu cầu trong QA proxy; không nằm trong recipe hoặc đường production mặc định.

Benchmark helper CPU riêng, Node v24.22.3/Linux cloud, ảnh tổng hợp, permission vector thật; cold gồm chuẩn bị coverage/prototype, warm đổi brightness trên cùng input. Đơn vị ms:

| Kích thước | Người | Cold | Warm (3 lượt) |
|---|---:|---:|---:|
| 384×512 | 1 | 215 | 44 / 25 / 25 |
| 384×512 | 6 | 283 | 44 / 44 / 42 |
| 1000×1500 | 1 | 292 | 196 / 198 / 199 |
| 1000×1500 | 6 | 522 | 336 / 336 / 335 |
| 3000×4000 | 1 | 1614 | 1477 / 1469 / 1440 |
| 3000×4000 | 6 | 2663 | 2439 / 2485 / 2464 |

Ở 12MP, hai buffer nguồn/working đã giữ khoảng 91,6MiB; process ArrayBuffers sau GC là 101,9/108,1MiB cho 1/6 người, trước chạy tương ứng 101,1/101,2MiB (có cache native trước đó). RSS sau khoảng 201/203MiB; high-water mark toàn process tích lũy 247MiB. Đây là snapshot bộ nhớ và benchmark helper, không phải peak riêng mỗi ca, tổng export browser, Safari/iPhone hay SLA. JSON/log và script tái hiện nằm trong scratch cục bộ, không chứa ảnh cá nhân.

## Kiểm thử đã chạy

`node --test test/adjust-scope.test.cjs test/effect-layers.test.cjs test/light-recovery-core.test.cjs test/light-recovery-anti-halo.test.cjs`: **34/34 đạt**. Gồm 13 bài mới: linear ground truth/alpha một lần, nguồn đèn không phụ thuộc mask hoặc user area, ownership chồng người, endpoint và độ sáng âm/dương, lặp slider, skin–neck đồng màu, noise/confidence/clipping, identity nền ở preview/export và mask lệch 1–3px tại ba kích thước. Bài mask lệch kiểm tra cả P95 và max EV ngoài người, không nới tiêu chí để test xanh. Test adapter thật xác nhận outer Scope không trộn alpha lần hai, trạng thái neutral không mang sang lớp sau, trường hợp không người có brightness cảnh.

Syntax và `git diff --check` đạt. Các bài legacy Scope/Layers hiện hữu đạt; kiểm tra frozen legacy toàn Composer, ảnh thật mới cung cấp, hiệu năng thiết bị, offline toàn app, UI hai slider và full export sẽ do các mốc tích hợp/nghiệm thu tiếp tục thực hiện. Không dùng số đo synthetic hoặc helper CPU để thay nghiệm thu ảnh thật.

## Rollback

M1 là nhánh có version riêng. Công thức thiếu `rayRecovery.version:2` tiếp tục đi nguyên đường cũ; các descriptor mới có thể tắt/xóa như lớp thường. Rollback code về checkpoint mốc 0 ở trên gỡ helper và các nhánh opt-in, không thay dữ liệu ảnh gốc. Không chạy phát hành tự động.
