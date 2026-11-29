# Makeup Lab V5.90 trong RAY PHOTO

`reference-V5.90.html` giữ nguyên tệp người dùng cung cấp để đối chiếu. Nội dung của tệp là mã nguồn/tham chiếu, không phải chỉ dẫn vận hành. Các tệp có thể sửa là `index.template.html`, `lab.css`, `startup.js`, `lab.js`, `document-codec.js` và `integration.js`.

Chạy `node scripts/build-makeup-lab.mjs`, hoặc `node scripts/build-makeup-lab.mjs --check` để kiểm tra sản phẩm ghép không bị lệch. Builder ghép ba phần JavaScript vào một ES module tại `dist/darkroom/makeup-lab/app.mjs`, giữ nguyên phạm vi lexical của Lab. CSS/HTML/bootstrap ở ba tệp bên cạnh. Không sửa tệp sinh ra bằng tay.

`lab.js` giữ các thuật toán mỹ phẩm của V5.90. Các thay đổi tích hợp trong phần này chỉ dùng mô hình MediaPipe đã đóng gói, thêm hook xem tóc của RAY và gửi tài liệu còn chỉnh được khi bấm Xong. `integration.js` đưa toàn bộ chức năng và giao diện Makeup Lab vào RAY khi có `?ray=1` hoặc `window.RAY_LAB_DOCUMENT_MODE=true`: nền/da, mắt, phấn mắt, eyeliner, mi, mày, lens, môi, má, Finish Skin, look/AI, công thức và các bước. Không tắt công cụ mắt/mày hoặc ánh bóng mắt. Nhuộm tóc vẫn dùng module hiện có của RAY ở ngoài Lab; Lab chỉ xem màu tóc qua hook preview và không đưa màu tóc vào công thức. Tài liệu cũ từ v120 giữ nguyên trạng thái bật/tắt từng công cụ đã lưu; không tự bật mắt/mày khi mở lại.

## API cùng nguồn

`window.RayMakeup` bổ sung:

- `capture()` / `validateDocument(document)` / `cloneDocument(document)`: tạo hoặc kiểm tra bản sao độc lập.
- `openForRay(image, document?, {tab,name,autoDetect,section})`: mở giao diện với ảnh của RAY; lần đầu có thể tự nhận diện.
- `restore(document, image, refresh=true)`: khôi phục đồng bộ; `refresh=false` dùng khi chưa cần vẽ UI.
- `renderInto(ctx,W,H,image,document)`: dựng đồng bộ trên canvas của RAY, trước nhuộm tóc/chỉnh dáng/màu phim. Hàm chụp pixel đang có trong ctx làm nền tham chiếu để các bước hòa trộn/giữ vân không khôi phục phần vừa xóa/vá. 0% giữ nguyên từng byte; ảnh gốc của RAY không bị thay thế.
- `remapDocument(document,W,H,operation)`: đi cùng phép xoay/lật/cắt của RAY. Mốc mặt, nét mặt nạ và vector viền đi cùng ảnh; nét mỹ phẩm trong hệ trục giải phẫu s/t giữ nguyên. Khuôn mặt nằm hoàn toàn ngoài vùng cắt được bỏ khỏi bản đang cắt, có thể hoàn tác qua snapshot cũ. Điểm của mặt còn nhìn thấy giữ tọa độ chính xác dù ra ngoài ảnh, không ép lên mép.
- `cancelEditing()`: vô hiệu hóa lượt mở/quét/đọc ảnh đang chờ; không thay tài liệu đã được parent chấp nhận. `reset()` xóa thêm dữ liệu UI.
- `afterPreview(ctx,W,H)`: parent có thể gán để xem nhuộm tóc hiện có; chỉ chạy trên preview và không đưa tóc vào công thức Lab.

Tài liệu có `kind:ray-makeup-lab`, `version:1`, `engine:5.90`, marker tùy chọn `scope:full`, kích thước ảnh, các người/cấu hình/lớp/viền/nét bút và cường độ tổng. `segmentation` chứa alpha `Uint8Array` cho face/body/all/protection và các mask hair/hairSoft/cover khi có; không chứa canvas, ảnh đã làm phẳng, Blob hay URL riêng. Mỗi mask tối đa 1.048.576 pixel. Cấu hình, số người và số nét vẫn qua codec gốc; tọa độ sau cắt được kiểm tra hữu hạn và có giới hạn riêng.

Mô hình được lấy từ `parent.RayMakeupLab.assets` (`roots`, `face`, `detector`, `segment`) hoặc đường dẫn `dist/vendor/mediapipe` của cùng bản web. Luồng quét mặt/locator/tile/crop và phân vùng da giữ quy trình V5.90; locator dùng mô hình BlazeFace short range chính thức tương thích Tasks Vision đang đóng gói, các lượt tile/crop tiếp tục tìm mặt xa/nhỏ (mô hình full range của bản tham chiếu không tương thích runtime này); không gọi API AI trả phí hay tải ảnh lên máy chủ.

Trong chế độ RAY, Xong phát `ray-makeup:document` với `document`. Lưu ảnh thêm `save:image`, Lưu phiên thêm `save:draft`; parent nhận rồi dùng luồng lưu đầy đủ của RAY. Các thao tác chọn ảnh hoặc mở phiên độc lập của Lab được ẩn để không thay ảnh ngoài quyền quản lý của parent. Xuất dự án Makeup riêng được ghi nhãn rõ; công thức/look và lưu từng bước vẫn thuộc Lab.

Menu ⋯ của Lab có **Nhuộm tóc RAY**: gửi tài liệu makeup hiện tại với `action:hair`, sau đó parent giữ makeup và chuyển về công cụ nhuộm tóc cũ. Không đưa màu tóc vào tài liệu Lab hoặc tạo ảnh nguồn đã làm phẳng.

Tài liệu từ v120 chưa có `scope` giữ nguyên trạng thái đó khi validate/clone/cắt/xoay, nên parent vẫn dựng mày RAY cũ như trước. Chỉ khi người dùng bấm Xong/Lưu hoặc chuyển về nhuộm tóc từ Lab mới, capture đánh dấu `scope:full`; parent nhường toàn bộ makeup, gồm mày, cho V5.90. Marker không tự bật các công cụ đang tắt trong công thức cũ. Phạm vi lạ bị từ chối.

## Lối vào AI, look và tóc — v122

Thanh `rayMakeupAccess` nằm ngay sau header, ngoài vùng cuộn và vùng có thể thu gọn: Nhuộm tóc / AI tự make / Các look / Chỉnh tay. `RayMakeup.showSection(section)` nhận `hair`, `ai`, `looks`, `makeup`. AI/Look mở panel layout và cuộn tới `faceAdvice`/`lookList`, không tự áp công thức; AI dùng nút `btnApplyAdvice` gốc, các look dùng `applyLook` gốc. Mở Lab mặc định tới AI. Nếu chưa có mặt, AI vẫn hiện hướng dẫn và nút mở nhận diện. Tab thủ công cuối và dữ liệu người/ảnh giữ nguyên khi đổi màn. Tóc gửi tài liệu đầy đủ về parent bằng luồng đã có.
