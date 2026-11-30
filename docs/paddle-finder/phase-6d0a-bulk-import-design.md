# LuzzShop — Phase 6D.0A Bulk Product Import

Thiết kế MVP **CREATE_ONLY** cho một đợt tối đa 150 sản phẩm. Admin xem trước và xác nhận từng lô. Sản phẩm mới ở trạng thái ngừng bán để kiểm tra trước khi công bố. Hồ sơ vợt mới ở DRAFT, nguồn ở PENDING. Cửa hàng có thể tạo sản phẩm dù hồ sơ chưa Finder-ready.

## Hiện trạng đã xác minh

Read-only trên `luzzshop`, MariaDB 11.5.2, tại HEAD `945f818465e26a652a21dae2dac4155efb87bae0`.

| Thành phần | Schema và hành vi liên quan |
|---|---|
| `products` | PK `product_id`, FK bắt buộc tới category và brand. Tên varchar(255), slug varchar(255) nullable, SKU varchar(100) nullable, description longtext, giá DECIMAL(12,2), giá cũ nullable, image_url varchar(500), status tinyint. Không có UNIQUE cho SKU/slug. |
| `product_variants` | PK `variant_id`, FK `product_id`, color varchar(100), size varchar(50), stock INT, image_url varchar(500), status tinyint. Không có SKU biến thể hoặc UNIQUE theo tổ hợp màu/kích cỡ. Color/size là cột thuộc tính hiện hành, chưa có mô hình thuộc tính động trong luồng CRUD liên quan. |
| `categories`, `brands` | Khóa chính INT, slug nullable và chưa UNIQUE. Category có FK parent tự tham chiếu. Reference Data dùng ID, đọc lại record phía server tại preview và confirm. |
| `product_images` | PK `image_id`, FK `variant_id`, image_url và is_main. Product/variant CRUD và storefront hiện hành dùng `products.image_url` và `product_variants.image_url`. MVP dùng hai cột này và dành gallery cho phase riêng. |
| `paddle_specs`, `paddle_spec_sources` | Một hồ sơ trên mỗi product, nguồn theo spec. Dùng validator trường kỹ thuật và nguồn hiện có. Giữ policy v1.1 và workflow xác minh của Admin. |

`Backend/routes/productRoutes.js` và `productVariantRoutes.js` dùng authenticate/requireAdmin và bind tham số, nhưng mỗi POST ghi riêng. Admin hiện upload multipart rồi mới tạo/cập nhật record. `uploadProduct.js` lấy brand slug từ request để tạo thư mục, tên file dựa theo thời gian và phần mở rộng. Tái sử dụng auth, validator thông số, model SQL và quy ước đường dẫn `uploads/products/<brand slug>/<filename>`. Import cần service nhận chung một connection, quản lý staging ảnh và kiểm tra tên/loại file riêng. Chaining các route CRUD hiện tại sẽ không giữ được transaction.

## Luồng và API

Mount riêng tại `/api/admin/product-imports`, dùng authentication, Admin authorization và rate limit trước khi đọc multipart. Lưu audit actor, thời gian, version template, mã lỗi và mapping ID, giới hạn dữ liệu trong log.

| API | Ý nghĩa |
|---|---|
| GET `/template` | Workbook XLSX với template version và tham chiếu danh mục/thương hiệu mới nhất |
| POST `/previews` | Multipart `workbook`, tùy chọn `images[]`. Parse và validate, lưu staging riêng ngoài thư mục public. Trả `preview_id`, `digest`, `expires_at`, counts, các dòng chuẩn hóa và issues |
| GET `/previews/:id` | Đọc preview của Admin sở hữu, phân trang cho danh sách dài |
| POST `/previews/:id/confirm` | Body `{ digest, mode: "CREATE_ONLY" }`, header `Idempotency-Key` UUID. Chỉ ghi nội dung bất biến đã preview |
| GET `/jobs/:id` | Trạng thái và kết quả đã commit, mapping product_key → product_id và mapping biến thể |

Preview không ghi DB. Cất bản chuẩn hóa và file ảnh ngoài webroot, owner-scoped, TTL 30 phút, quota và dọn định kỳ. Digest SHA-256 bao phủ version, mode, nội dung chuẩn hóa, các ID tham chiếu và danh sách hash ảnh theo role. Confirm xác minh quyền/owner, TTL, digest và idempotency, đọc lại trạng thái category/brand, kiểm tra collision và kiểm tra hash ảnh trước khi ghi. Preview có lỗi chặn không được confirm. Nếu tham chiếu đổi sau preview, trả 409 và yêu cầu preview lại. Cùng khóa và digest trả kết quả cũ kể cả sau retry hoặc restart. Cùng khóa khác digest trả 409. Khi kết quả commit chưa rõ, truy vấn ledger trước mọi thao tác bù trừ.

Issue shape đề xuất `{ sheet, row, field, code, severity, message }` với row một-based như Excel. HTTP 401/403 cho auth; 413 cho giới hạn; 422 cho file/header sai hoặc preview còn lỗi lúc confirm; 409 cho collision, drift hoặc khóa trùng khác nội dung. Không trả SQL hoặc đường dẫn nội bộ. Admin UI đặt nút Nhập Excel ở trang Sản phẩm. Dùng bảng preview theo nhóm product, lọc lỗi/cảnh báo, ảnh thumbnail từ staging có auth và thông báo rõ sản phẩm mặc định ngừng bán. Hiển thị duy nhất hành động CREATE_ONLY, số đối tượng sẽ tạo và kết quả từng dòng.

## Workbook tiếng Việt v2

Workbook phát hành dùng dấu phiên bản `LUZZSHOP-BULK-2 · CREATE_ONLY` tại B2 của sheet **Hướng dẫn**. Backend từ chối mẫu v1 và yêu cầu tải mẫu mới. Các sheet theo thứ tự là **Hướng dẫn**, **Sản phẩm**, **Biến thể**, **Hình ảnh**, **Thông số vợt**, **Nguồn minh chứng**, **Danh mục tham chiếu**. Header tiếng Việt và các giá trị dropdown được khai báo trong `Backend/services/productImportTemplate.js`. Bảng dưới dùng khóa nội bộ để mô tả kỹ thuật.

Sheet **Sản phẩm** chọn tên danh mục và thương hiệu từ dropdown của bản tham chiếu lúc tải. Preview và confirm tra danh mục đang hoạt động trên server, từ chối tên không còn hợp lệ hoặc tên trùng cần xử lý. Mã liên kết và SKU dùng định dạng text, giá và số liệu dùng ô số. Cột đường dẫn có thể bỏ trống để server tạo từ tên tiếng Việt, bỏ dấu và dùng gạch ngang. Preview trả đường dẫn cuối cùng. Collision phải được xử lý trước khi xác nhận. Product CRUD cũ nhập đường dẫn trực tiếp, do đó quy tắc tạo tự động của import là logic tại bộ mapping v2.

Header được cố định, bật bộ lọc, đánh dấu cột bắt buộc và kèm chú thích. Vai trò ảnh, dáng vợt, loại nguồn và nguồn chính dùng dropdown tiếng Việt. Các sheet nhập liệu trống. Trong **Nguồn minh chứng**, dùng nhãn tiếng Việt của thông số đã nhập, cách nhau bằng dấu chấm phẩy. Bản tham chiếu chỉ hỗ trợ nhập liệu. Lỗi trả tên sheet và nhãn cột tiếng Việt kèm dòng và mã lỗi ổn định.

Header dòng 1 của các sheet dữ liệu phải khớp mẫu v2, dữ liệu bắt đầu dòng 2. Parser bỏ dòng trống hoàn toàn, báo lỗi ô bắt buộc trống và giữ ô tùy chọn chưa nhập ở trạng thái thiếu dữ liệu. Số 0 tồn kho là giá trị thật. Kiểu số đọc từ ô số.

| Sheet | Cột và quy tắc |
|---|---|
| Hướng dẫn | Phiên bản v2 tại B2, trình tự kiểm tra và giới hạn. Các ô hướng dẫn khác chỉ để đọc. |
| Products | Bắt buộc `product_key` duy nhất nội bộ (ASCII, tối đa 64), `sku` (100), `slug` (255, chữ thường, nhóm ký tự a–z/0–9 nối bằng gạch ngang), `product_name` (255), `category_id`, `brand_id`, `price_vnd` nguyên dương ≤ 9.999.999.999. `old_price_vnd` tùy chọn, lớn hơn giá bán khi có, cùng giới hạn. `description` text tối đa 10.000 ký tự cho MVP. `manufacturer_model_code` tùy chọn, text ≤100 phục vụ kiểm tra identity và lưu manifest, không ánh xạ vào cột product. Server gán status 0. |
| Variants | `product_key` FK nội bộ, `variant_key` duy nhất trong product (ASCII ≤64), `stock` nguyên 0–2.147.483.647, `color` ≤100 và `size` ≤50 tùy chọn. Ít nhất một variant mỗi product. Chặn màu/kích cỡ trùng sau trim và chuẩn hóa; chỉ một variant không phân loại. Server gán status active cho variant, product vẫn ngừng bán. |
| Images | `product_key`, `role`, `filename` bắt buộc khi có dòng. `PRODUCT_MAIN` tối đa một ảnh/product, bỏ trống variant_key. `VARIANT_MAIN` tối đa một ảnh/variant, bắt buộc variant_key thuộc đúng product. Tên chỉ tra danh sách file upload, không dùng làm đường dẫn ghi. Không có sheet gallery. |
| Paddle Specs | `product_key` duy nhất và thuộc danh mục vợt. Các cột `static_weight_min_g`, `static_weight_max_g`, `average_weight_g`, `core_thickness_mm`, `paddle_length_mm`, `paddle_width_mm`, `handle_length_mm`, `grip_circumference_mm`, `balance_point_mm`, `swing_weight`, `twist_weight`, `face_material`, `core_material`, `construction`, `paddle_shape`. Ít nhất một field kỹ thuật có giá trị nếu có dòng. g, mm, kg·cm² cho mômen quán tính theo phép đo tương thích. Dùng validators/schema hiện tại cho biên, precision và enum. Range đúng ngữ nghĩa, min ≤ max, không tạo range từ average. Ô trống NULL. Yêu cầu có ít nhất một nguồn khai báo cho từng field được nhập. |
| Sources | `product_key` có dòng Paddle Specs, `source_type`, `source_title`, `source_locator`, `accessed_at`, `supported_fields` bắt buộc. Tùy chọn `publisher`, `published_at`, `evidence_note`, `is_primary` (0/1). ISO YYYY-MM-DD dưới dạng text theo contract; nguồn HTTP(S) chỉ lưu tham chiếu, không fetch. Danh sách field phân cách dấu chấm phẩy, chỉ field kỹ thuật đã nhập. Enum và độ dài theo validator. Tối đa một primary mỗi spec, chặn URL trùng trong cùng spec. Server gán PENDING. |
| Reference Data | `entity,id,slug,parent_id`, snapshot tra cứu các danh mục và thương hiệu đang nhận diện tại thời điểm tạo file. Không được dùng sheet này làm dữ liệu ghi. Hỗ trợ vợt, giày, quần/áo, phụ kiện và các ID đang hoạt động hiện có. |

Chuẩn hóa trim, Unicode NFC, quy tắc DB collation cho SKU/slug và đối chiếu collision trong workbook lẫn catalog, kể cả sản phẩm ngừng bán. Định danh dùng mã hãng khi có đối chiếu manifest, kèm cảnh báo/chặn review nếu brand/category/tên chuẩn hóa trùng hoặc biến thể có dấu hiệu trùng SKU/model. Cơ chế không thể chứng minh hai tên khác nhau là hai model khác nhau. Yêu cầu Admin xác minh model trước explicit confirm.

## Ảnh, lưu trữ và transaction

| Nguồn ảnh | Quyết định MVP |
|---|---|
| Nhiều file local | Chọn. Upload cùng workbook, đối chiếu manifest tên file duy nhất, tạo tên lưu bằng UUID và phần mở rộng xác định sau kiểm tra định dạng. |
| ZIP | Hoãn. Tiện lô lớn nhưng cần giới hạn kích thước giải nén, số entry, policy tên file và xử lý archive lồng/entry liên kết. |
| URL | Không bật. URL tùy ý mang rủi ro truy cập ngoài dự kiến, quyền nội dung và file không ổn định. Admin có thể tự lưu ảnh được phép sử dụng rồi upload local. |

XLSX ≤5 MiB, 150 products, 600 variants, 450 dòng Images, 150 specs, 450 sources. File ảnh ≤5 MiB, tổng request ≤150 MiB, tổng số part bị giới hạn, chỉ JPG/PNG/WebP tĩnh, kiểm tra magic bytes và giới hạn pixel đề xuất 20 MP. Giới hạn XLSX cả compressed lẫn decompressed, số ZIP entries, kích thước XML/shared strings, số ô, max chiều dài chuỗi, RAM và timeout. Từ chối công thức, macro, workbook links, đối tượng nhúng và đường dẫn bất thường. Đọc file bằng worker cô lập có timeout và quota. Brand slug lấy từ DB và phải qua kiểm tra containment. Staging riêng theo job và serve thumbnail có kiểm soát.

Ưu tiên một transaction InnoDB cho toàn bộ lô. Parse, hash và chuẩn bị ảnh trước khi bắt đầu transaction. Trong transaction lock lô theo idempotency, kiểm tra lần cuối, tạo product → variant → spec → source bằng cùng connection. Đặt ảnh final bằng thao tác rename cùng volume, không ghi đè, trước commit SQL. Staging manifest ghi các tên final do job sở hữu. Nếu lỗi trước commit, rollback SQL và chỉ xóa file do job tạo. Vì filesystem và SQL không commit chung, crash recovery đối chiếu manifest với ledger và DB ref trước khi xóa file mồ côi. Không gỡ file của lô có kết quả commit chưa xác định. Sản phẩm ngừng bán trong giai đoạn review. Nếu UAT thấy transaction quá dài, đánh giá chế độ theo nhóm product ở phase sau và hiển thị rõ partial success.

## Quyết định kỹ thuật và nghiệm thu

- Đề xuất migration riêng sau phê duyệt để thêm ledger kết quả/idempotency (unique theo actor + key, digest và mapping ID trong cùng transaction). Cần audit duplicate và collation trước khi đề xuất UNIQUE SKU/slug trên catalog. Nếu chưa thể có UNIQUE, chỉ cho chạy trong chế độ chặn mọi writer catalog cạnh tranh hoặc cơ chế lock được cả CRUD lẫn importer tuân thủ. Lock riêng importer không đủ. Không tự sửa dữ liệu trùng sẵn có. Ledger cho phép retry sau restart và giải quyết tình huống mất response sau commit. Preview vẫn không ghi DB.
- Ưu tiên đánh giá ExcelJS MIT vì có XLSX reader streaming. Pin phiên bản sau audit dependencies/advisories và giới hạn parser như trên. Không dùng streaming writer với filename do người dùng nhập. [ExcelJS và license](https://github.com/exceljs/exceljs) · [Advisory WorkbookWriter](https://github.com/advisories/GHSA-jf4h-9vf8-6gmp)
- Phương án SheetJS CE Apache-2.0 có nguồn phát hành chính thức ngoài npm registry cũ. Kiểm tra advisory và pin bản chính thức nếu chọn. Không dựa vào extension file để tin nội dung. [SheetJS CDN và license](https://cdn.sheetjs.com/) · [Advisory SheetJS](https://cdn.sheetjs.com/advisories/CVE-2023-30533)
- UAT clone từ backup kiểm chứng restore. Test báo lỗi chính xác sheet/dòng/cột, quyền Admin, stale preview, version/header, cell type, trùng trong file/tồn tại, concurrent confirm/CRUD, retry sau commit/restart, giới hạn parser/ảnh, lỗi giữa lô, dọn staging và crash reconciliation. Đối chiếu không ghi ở preview hoặc lô lỗi, không tạo file/row mồ côi, lô thành công đúng mapping và status. Smoke luồng sản phẩm khách và Finder trên clone, không cần bảng điểm Radar.
- Khi áp dụng thật, chốt catalog write freeze nếu cần, tạo backup đầy đủ và restore-verify trên clone. Ghi manifest lô. Trước commit lỗi thì rollback tự động. Sau commit ưu tiên Ngừng bán lô lỗi. Chỉ xóa theo manifest sau rà FK, đơn hàng/phụ thuộc và phê duyệt riêng. Không restore đè dữ liệu giao dịch phát sinh.

**Cần duyệt trước Backend:** chính sách product ngừng bán mặc định, mỗi product có ít nhất một biến thể kể cả hàng không phân loại, chỉ local main images, giới hạn file/dòng, transaction toàn lô, ledger và phương án chống race SKU/slug. Workbook trống theo schema, không có giá, tồn kho, thông số hoặc điểm mẫu. Phase này không triển khai hoặc cài thư viện.

**Đối chiếu bản triển khai 6D.0B.2.** Migration 007 là điều kiện bắt buộc của confirm và 008 cung cấp ledger. Ảnh được xuất bản bằng hard link cùng volume và nhật ký staging. Dọn lô hết hạn khi bắt đầu preview mới. MVP chưa có endpoint thumbnail. Kết quả triển khai và kiểm thử nằm trong báo cáo Phase 6D.0B.2.
