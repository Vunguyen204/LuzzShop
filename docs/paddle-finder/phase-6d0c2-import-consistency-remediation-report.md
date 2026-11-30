# Phase 6D.0C.2 — Đồng nhất ảnh Product CRUD và Bulk Import

**Kết luận cuối cùng: PASS trên clone sau Phase 6D.0C.3.** Hai lỗi 404 đã được sửa. Đã xác minh confirm với ledger thật, retry không tạo dữ liệu hoặc ảnh trùng và thao tác bỏ/thêm lại ảnh trong Chrome. Workbook v2 hỗ trợ ảnh chính cấp sản phẩm hoặc biến thể.

## Nguyên nhân và thay đổi

| Trước | Sau |
|---|---|
| Upload biến thể trả đường dẫn đầy đủ tương đối. API chi tiết lại ghép `/uploads/products/<brand>/` lần thứ hai. | Helper `productImage` nhận cả filename cũ và đường dẫn local đã có tiền tố. Ghép tiền tố đúng một lần và trả NULL với dạng không hợp lệ. Kiểm tra kiểm soát ký tự, thư mục và phân đoạn để tránh đường dẫn traversal. |
| Filename cũ phụ thuộc slug hiện hành. Đổi thương hiệu hoặc đổi slug làm query trỏ sang thư mục mới. | Trong transaction cập nhật, trước khi đổi brand hoặc slug, chốt các tham chiếu filename thành đường dẫn có slug cũ. Áp dụng cho ảnh chính đang giữ lại, biến thể và dòng gallery nếu có. Đường dẫn đã đầy đủ giữ nguyên qua các lần đổi. File nằm tại vị trí ban đầu. |
| Upload CRUD dùng filename theo mili giây, ghi theo slug request, chưa kiểm tra nội dung ảnh. | CRUD và Bulk Import dùng chung kiểm tra và mã hóa ảnh JPG/JPEG, PNG, WebP tĩnh, xác nhận loại thật, giới hạn 5 MiB và 20 MP. CRUD tra slug thực tế trong DB, kiểm tra thư mục và dùng UUID khi ghi. Bulk giữ staging, giới hạn tổng request và hard link. |
| Form sửa sản phẩm cắt URL còn filename. Form hiện tại chủ yếu thay file. | Form giữ URL hiện hữu. Admin có thể bỏ tham chiếu ảnh chính hoặc ảnh biến thể khi lưu. Xóa tham chiếu không xóa file vật lý, kể cả khi nhiều hàng dùng chung. |

Thư mục ảnh vẫn là `<cwd Backend>/uploads/products/<brand_slug>/<filename>`. Upload sản phẩm vẫn trả filename và upload biến thể vẫn trả đường dẫn local như trước. Bulk vẫn lưu filename. Chỉ khi đổi brand/slug, tham chiếu hiện hữu cần bảo toàn mới được chốt thành đường dẫn local. Không cần schema mới, cập nhật dữ liệu hàng loạt hoặc tìm ảnh theo tên ở thư mục khác. Các ảnh legacy quan sát trong database chính dùng filename ASCII. Ảnh gallery chỉ được bảo toàn tham chiếu vì hiện chưa có API Admin hoặc workbook role cho gallery.

## File thay đổi

- Helper chung và upload. [productImage.js](../../Backend/services/productImage.js) · [uploadProduct.js](../../Backend/middleware/uploadProduct.js) · [productImportService.js](../../Backend/services/productImportService.js)
- Đường ghi và đọc ảnh catalog. [productRoutes.js](../../Backend/routes/productRoutes.js) · [productVariantRoutes.js](../../Backend/routes/productVariantRoutes.js) · [brandRoutes.js](../../Backend/routes/brandRoutes.js)
- Các API đọc cùng cột ảnh. Chỉ đổi projection ảnh hoặc giá trị ảnh snapshot, giữ logic nghiệp vụ, ranking, Radar, Chatbot và checkout. [wishListRoutes.js](../../Backend/routes/wishListRoutes.js) · [orderRoutes.js](../../Backend/routes/orderRoutes.js) · [paddleSpecRepository.js](../../Backend/repositories/paddleSpecRepository.js) · [paddleFinderRepository.js](../../Backend/repositories/paddleFinderRepository.js) · [chatbotCatalogRepository.js](../../Backend/repositories/chatbotCatalogRepository.js)
- Frontend giữ đường dẫn, lọc loại tệp và thêm thao tác bỏ tham chiếu. Profile đọc được cả hai dạng URL ảnh. [Admin sản phẩm](../../Frontend/src/pages/adminProductPage/index.jsx) · [Admin biến thể](../../Frontend/src/pages/adminVariantPage/index.jsx) · [Profile](../../Frontend/src/pages/profilePage/index.jsx)

## Kiểm thử liên quan

Clone `luzzshop_5e_uat_28124_1796043863163`, MariaDB 11.5.2, và static root trong thư mục audit riêng. Kiểm thử dùng routes thật, JWT của môi trường clone và ảnh PNG tổng hợp.

| Ca | Kết quả |
|---|---|
| Ảnh chính filename, ảnh biến thể path đầy đủ, file dùng chung | PASS. Tải HTTP 200, nội dung pixel đúng, không lặp tiền tố. |
| Đổi slug brand và chuyển sản phẩm qua hai brand | PASS. Ảnh chính và biến thể giữ URL cũ, tải đúng ảnh. Tham chiếu gallery tạo trên clone cũng được chốt theo đường dẫn cũ. |
| Upload, thay ảnh, bỏ ảnh chính và xóa biến thể | PASS qua Admin API. Thay thế cập nhật tham chiếu, bỏ ảnh trả NULL khi đọc, file cũ và file dùng chung vẫn tải được. Chưa chạy UAT tương tác browser cho nút bỏ ảnh mới. |
| Upload lỗi | PASS. Từ chối slug/filename có đường dẫn không hợp lệ, nội dung sai loại, tệp hỏng, tệp vượt 5 MiB và tham chiếu không hợp lệ trong JSON. |
| Bulk preview | PASS. Workbook với ảnh hợp lệ được preview, ảnh hỏng bị chặn. |
| Bulk rollback sau hard link | PASS. Fault injection tại thao tác ghi ledger sau khi đã tạo hard link thật và ghi các hàng trong transaction clone. Xác nhận checksum products/variants giữ nguyên, link mới và journal bị dọn. Harness mô phỏng hai index và lần gọi ledger để kiểm thử lỗi, không chạy Migration 007/008. Tái sử dụng bằng chứng 6D.0C.1 cho xử lý với ledger thật và confirm thành công trước khi tách helper. |
| Snapshot catalog dùng resolver chung | PASS smoke đọc trên clone cho projection ảnh của Finder và Chatbot. |
| Kiểm tra tĩnh | ESLint, Vite build, kiểm tra cú pháp Node và `git diff --check` PASS. |

[Audit 6D.0C.1 và bằng chứng trước sửa](phase-6d0c1-import-consistency-report.md)

## Hạng mục ghi nhận sau 6D.0C.2

- Cần preflight 007/008 có phê duyệt riêng trước khi confirm trên database chính. Phần kiểm thử commit với ledger thật được hoàn tất trong Final Integration Verification bên dưới.
- CRUD vẫn upload trước khi người dùng lưu form. Hủy form hoặc lỗi lưu có thể để lại file dư. Dọn orphan cần kiểm kê theo tham chiếu của sản phẩm, biến thể, gallery và dữ liệu snapshot có liên quan. Phase này không xóa file vật lý qua Admin. Ảnh phụ gallery ngoài quy trình import hiện hành.
- Đường dẫn cũ có khác biệt casing `Sypik`/ `sypik` trên Windows. Khi chuyển sang filesystem phân biệt hoa thường, kiểm tra dữ liệu và tên thư mục bằng preflight riêng. Không tự dò thư mục khác để thay thế URL.

Đã dọn clone, ảnh tạm và tiến trình test của 6D.0C.2.

## Final Integration Verification — Phase 6D.0C.3

Chỉ kiểm thử hai mục còn thiếu. Clone `luzzshop_5e_uat_30068_1796044205947` được xác nhận bằng `DATABASE()` và MariaDB 11.5.2 trước khi áp dụng Migration 007/008. Backend chạy với working directory tạm ngoài kho ảnh chính. Chrome truy cập Vite và API qua loopback với vai trò Admin của môi trường test.

| Kiểm tra | Kết quả |
|---|---|
| Preview và confirm với ledger thật | **PASS.** Một sản phẩm, một biến thể, hai tệp PNG khác nhau. Preview 201 và cho phép xác nhận, confirm 201. Ledger có đúng actor, idempotency key, SHA-256 digest, trạng thái COMMITTED và mapping ID. |
| Retry cùng idempotency key | **PASS.** HTTP 200 với mapping cũ. Vẫn đúng một sản phẩm, một biến thể, một ledger. Danh sách và SHA-256 của hai file ảnh giữ nguyên. |
| URL và nội dung ảnh sau import | **PASS.** Ảnh chính và ảnh biến thể đều trả HTTP 200 và khớp pixel riêng của từng ảnh. |
| Quản lý sản phẩm nhập qua Chrome | **PASS.** Tìm sản phẩm trong Admin, mở sửa, bấm Bỏ ảnh khỏi sản phẩm và lưu. Sau tải lại, ảnh biến mất khỏi dòng sản phẩm và API trả NULL. |
| An toàn ảnh dùng chung | **PASS.** Sau khi bỏ ảnh, cả hai tệp vật lý giữ nguyên trên kho test. Sản phẩm thứ hai vẫn dùng được cùng URL và pixel gốc. |
| Thêm lại ảnh | **PASS.** Tải ảnh thay thế qua form Admin và lưu. Sau tải lại, ảnh mới hiển thị với pixel đúng. Ảnh cũ dùng chung và ảnh biến thể vẫn tải được. Kho test có đúng ba tệp sau thao tác này. |
| Đối chiếu môi trường chính | **PASS.** Danh sách 21 bảng, định nghĩa 4 trigger và checksum từng bảng trùng trước/sau. Danh sách tệp và SHA-256 trong `Backend/uploads/products` trùng trước/sau. |

Đã dừng Backend, Vite và Chrome, dọn kho ảnh tạm và xóa đúng clone thử nghiệm. Không sửa runtime, ghi database chính, áp dụng migration lên `luzzshop`, import danh mục 112 sản phẩm, commit, push hoặc deploy. **PASS cho phạm vi xác minh tích hợp.** Dừng chờ nghiệm thu.
