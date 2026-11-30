# Phase 6D.0B.2 — Bulk Product Import Backend và mẫu Excel tiếng Việt

**PASS trên clone MariaDB 11.5.2.** Triển khai Backend CREATE_ONLY, mẫu Excel tiếng Việt v2 và hai migration cần thiết cho confirm. Bước kích hoạt trên database chính và phát hành UI Admin vẫn chờ phê duyệt.

## Workbook và validation

- Mẫu `outputs/phase-6d0a/luzzshop-bulk-import-template.xlsx` có bảy sheet **Hướng dẫn**, **Sản phẩm**, **Biến thể**, **Hình ảnh**, **Thông số vợt**, **Nguồn minh chứng**, **Danh mục tham chiếu**. Các sheet nhập liệu trống. Đã mở lại tệp bằng ExcelJS để đối chiếu version, mapping header, tiếng Việt có dấu, freeze, filter, định dạng SKU text và dropdown.
- Mapping tập trung trong `productImportTemplate.js`. Template version là `LUZZSHOP-BULK-2 · CREATE_ONLY`. Parser chặn mẫu cũ, header thiếu/trùng/sai và công thức. Lỗi trả mã ổn định, tên sheet và nhãn cột tiếng Việt. Dropdown có tên danh mục/thương hiệu đang hoạt động và các giá trị enum tiếng Việt. Server phân giải tên, kiểm tra tồn tại, từ chối tên mơ hồ và kiểm tra lại tham chiếu trước khi ghi.
- Đường dẫn tùy chọn. Khi bỏ trống, sinh từ tên tiếng Việt theo quy tắc bỏ dấu, viết thường và nối bằng gạch ngang. Product CRUD trước đó nhập đường dẫn trực tiếp và không có helper tạo slug chung. Preview trả giá trị cuối cùng; SKU hoặc đường dẫn trùng bị từ chối, còn nghi trùng model được cảnh báo để Admin đối chiếu.
- Kiểm tra file 5 MiB, tổng upload 150 MiB, tối đa 150 sản phẩm, 600 biến thể, 450 ảnh và 450 nguồn. Giới hạn ZIP gồm 40 entry, tối đa 16 MiB giải nén và 4 MiB mỗi entry. Parser chạy worker có timeout 8 giây và giới hạn old-generation heap 96 MiB. Phần archive chỉ nhận cấu trúc XLSX được hỗ trợ, không chấp nhận macro, công thức, quan hệ ngoài hay đối tượng nhúng.

## API và dữ liệu

Base path `/api/admin/product-imports`, JWT Admin, 30 yêu cầu/phút mỗi Admin, tối đa một upload xử lý đồng thời mỗi tiến trình. Preview và kết quả được giới hạn theo quyền sở hữu.

| Endpoint | Luồng |
|---|---|
| `GET /template` | Tải mẫu XLSX với danh mục/thương hiệu thực tế. |
| `POST /previews` | Multipart `workbook` và tùy chọn `images[]`. Trả `preview_id`, `digest`, `expires_at`, `can_confirm`, counts, dữ liệu chuẩn hóa và issues. Không ghi DB. |
| `GET /previews/:id` | Đọc preview, `page` và `limit` tối đa 50 sản phẩm/trang. |
| `POST /previews/:id/confirm` | Header `Idempotency-Key` UUID v4, body `{ "digest": "...", "mode": "CREATE_ONLY" }`. Trả 201 khi ghi mới, 200 khi phát lại kết quả. |
| `GET /jobs/:id` | Trả kết quả đã commit, số lượng và mapping ID theo khóa sản phẩm/biến thể. |

Confirm kiểm tra SHA-256 của version, mode, dữ liệu chuẩn hóa, đối tượng tham chiếu và ảnh. Preview TTL 30 phút. Migration 007 thêm UNIQUE cho SKU/slug và chống race với Product CRUD. Migration 008 tạo `product_import_jobs`, lưu digest, khóa theo Admin, phiên bản, thời điểm và mapping JSON. Ledger ghi cùng transaction với sản phẩm. Retry cùng key/digest trả kết quả cũ sau restart; key cùng Admin nhưng digest khác bị từ chối. Trong trường hợp chưa biết COMMIT thành công hay thất bại, yêu cầu retry cùng key để tra ledger.

Lô ghi trong một transaction. Sản phẩm mới ngừng bán, biến thể có tồn kho nhập từ workbook, thông số DRAFT và nguồn PENDING. Không ghi đè hồ sơ, không tự xác minh và không chấm Radar. Ảnh local JPG/PNG/WebP tĩnh được kiểm tra nội dung và giới hạn 20 MP, tái mã hóa rồi lưu bằng tên ngẫu nhiên. Không tải file từ URL. Trước COMMIT, ghi manifest và tạo hard link cùng volume tới thư mục upload. Khi rollback, dọn ảnh thuộc lô. Sau gián đoạn, preview kế tiếp sẽ dọn staging hết hạn dựa trên manifest và ledger.

## Dependencies và an toàn phát hành

- ExcelJS 4.4.0 và yauzl 3.4.0 dùng MIT, sharp 0.35.6 dùng Apache-2.0. Nâng Multer lên 2.5.0 trên đường upload chung để khắc phục advisory. ExcelJS dùng `writeBuffer`, không dùng `WorkbookWriter.addImage(filename)`. [Advisory ExcelJS](https://github.com/advisories/GHSA-jf4h-9vf8-6gmp)
- `npm audit --omit=dev` còn sáu mục, gồm bốn moderate, một high và một critical. Chuỗi ExcelJS/uuid liên quan API UUID v3/v5/v6 có buffer do caller truyền; đường ExcelJS đã kiểm tra dùng v4. Các mục còn lại là body-parser, mysql2, proxy-addr và qs của Backend. Đây là hạng mục rà soát trước khi mở endpoint ngoài localhost. [Advisory uuid](https://github.com/advisories/GHSA-w5hq-g745-h8pq) · [Advisory proxy-addr](https://github.com/advisories/GHSA-jqcg-44mw-7w3h)

## Kiểm thử và giới hạn

Clone cuối `luzzshop_5e_uat_11712_1795980767847` được tạo từ baseline chỉ đọc có 21 bảng, 4 trigger. Đã xác minh tên database và version trước khi chạy SQL. Tất cả nhóm sau PASS sau khi cập nhật dependency:

| Nhóm | Kết quả |
|---|---|
| Migration 007/008 UP/DOWN | Checksum products, variants, specs và sources giữ nguyên khi áp dụng; DOWN giữ dữ liệu nghiệp vụ đã tạo trên clone. |
| Auth và workbook | Admin được tải/preview, khách và tài khoản thường bị từ chối. Workbook đúng hợp đồng và các trường lỗi thiếu/trùng header, version, công thức, tham chiếu và ảnh bị chặn. |
| Preview, confirm, retry | Preview không ghi DB, digest sai bị từ chối, confirm đồng thời trả một 201 và một replay 200. Replay vẫn đúng sau khi tạo lại HTTP app và service. |
| Sản phẩm và ảnh | Status ngừng bán, DRAFT và PENDING đúng thiết kế. Ảnh hợp lệ được lưu, ảnh đã commit còn nguyên sau dọn staging TTL. |
| Transaction và race | Lỗi DB tổng hợp giữa lô không để lại sản phẩm hoặc ledger. Race với Product CRUD tuân thủ UNIQUE. |
| Giới hạn | Lô 150 sản phẩm commit, lô 151 dòng bị từ chối. |
| Kiểm tra tĩnh | `node --check` và `git diff --check` PASS. Mẫu XLSX bàn giao được mở lại và kiểm tra độc lập với bản tải qua API. |

Clone, HTTP app test và thư mục ảnh thử đã được dọn. Không chạy migration trên `luzzshop`. Chưa kiểm tra mở file trong desktop Excel, crash hệ điều hành đúng lúc COMMIT hoặc full Backend regression. Chưa có UI Admin, thumbnail có quyền truy cập hay cron dọn staging. Bố trí staging và upload cùng volume khi triển khai. Nếu phải lùi 008, bảo toàn ledger trước vì DOWN xóa dữ liệu phục vụ replay, còn sản phẩm đã commit được giữ lại.

## Các file bàn giao

- Backend: `routes/productImportRoutes.js`, `services/productImportTemplate.js`, `services/productImportWorkbook.js`, `services/productImportValidation.js`, `services/productImportService.js`, đăng ký route trong `server.js` và cập nhật package/lockfile. `.gitignore` bỏ qua staging.
- Database: `008_create_product_import_jobs.up.sql`, `008_create_product_import_jobs.down.sql`, UAT `Database/tests/phase-6d0b2-product-import-uat.js`. Migration 007 được tái sử dụng từ Phase 6D.0B.1.
- Mẫu Excel cập nhật tại đường dẫn cũ. Thiết kế v2 cập nhật trong `phase-6d0a-bulk-import-design.md`.
