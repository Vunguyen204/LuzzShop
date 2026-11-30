# Phase 6D.0C.1 — Audit tính đồng nhất Product CRUD và Bulk Import

**CONDITIONAL PASS.** Sản phẩm Bulk Import có thể được quản lý bằng Admin hiện tại. Ảnh chính sản phẩm và ảnh biến thể từ Bulk Import đều được phục vụ đúng trên clone. Đã tái hiện hai sai lệch cần xử lý trước khi nhập danh mục có ảnh: URL ảnh biến thể thêm thủ công bị ghép hai lần, và đổi thương hiệu làm hỏng URL của ảnh đang lưu dạng tên file.

Phạm vi khảo sát ngày 30/11/2026. Database `luzzshop` là MariaDB 11.5.2, có 22 sản phẩm, 84 biến thể và 0 dòng `product_images`. Cả 84 ảnh biến thể có giá trị và không bắt đầu bằng `/uploads/products/`. Chưa có hai UNIQUE index của Migration 007 hoặc ledger của 008 trên database chính. Workbook hợp nhất 6D.0D.2C hiện có **112 sản phẩm thực tế**, với 128 là mục tiêu. Không cần mở lại phần thu thập trong audit này. [Báo cáo 6D.0D.2C](phase-6d0d2c-mass-collection-report.md)

## 1. Đường dẫn và biểu diễn ảnh

| Lớp | Vị trí và vai trò |
|---|---|
| Chuẩn bị dữ liệu | `outputs/phase-6d0d2c/` chứa workbook và manifest URL ảnh. Bulk Import chỉ nhận tệp local đi kèm multipart theo tên ghi trong sheet. |
| Staging Bulk Import | `<cwd Backend>/.product-import-staging/<preview UUID>/` giữ upload, ảnh chuẩn hóa, preview và journal. Hết hạn sau 30 phút, thu dọn ở lần reserve/preview kế tiếp. Thư mục nằm ngoài static root. |
| Lưu ảnh chính thức | Cả hai dùng `<cwd Backend>/uploads/products/<brand_slug>/<filename>`. Express phục vụ `/uploads` từ `uploads` theo working directory. |

Các thư mục quan sát được trên máy là `Asics`, `Joola`, `sypik`, `Zocker`. Slug DB là `Sypik` trong khi thư mục hiện hữu là `sypik`. Đây là rủi ro khi chuyển sang filesystem phân biệt hoa thường. Khóa working directory và quy tắc casing trước khi phát hành. Audit không di chuyển ảnh. [Upload middleware](../../Backend/middleware/uploadProduct.js) · [Express static](../../Backend/server.js#L27) · [Import Service](../../Backend/services/productImportService.js#L32)

| Hạng mục | Admin CRUD | Bulk Import |
|---|---|---|
| Tên lưu và chống trùng | `Date.now() + ext`, dùng phần mở rộng từ tên gốc. Hai upload cùng mili giây, thương hiệu và phần mở rộng có thể đụng tên. Không có cơ chế chống ghi đè riêng. | UUID, chuẩn hóa `.jpeg` sang `.jpg`. Từ chối tên nguồn thiếu an toàn hoặc trùng không phân biệt hoa/thường. Hard link từ staging từ chối đích đã có. Hash dùng để xác thực nội dung preview. Hai tên khác nhau có thể mang cùng nội dung. |
| Validation ảnh | Multer `upload.single("image")`. Middleware lấy `brand_slug` từ request cho destination, ghi log body, chưa xác thực slug khớp thương hiệu DB trước khi ghi. Không có kiểm tra loại ảnh, kích thước byte, số pixel hoặc quá trình tái mã hóa riêng. | Kiểm tra brand slug từ DB và containment thư mục, JPG/JPEG/PNG/WebP tĩnh đúng nội dung, giới hạn 20 MP, 5 MiB/tệp, 150 MiB/request và tối đa 450 ảnh. Sharp tái mã hóa theo định dạng. |
| Giá trị DB | Upload sản phẩm trả tên file. Upload biến thể trả `/uploads/products/<brand_slug>/<filename>` và UI lưu nguyên chuỗi. Các POST/PUT cũng nhận `image_url` từ JSON. | `products.image_url` và `product_variants.image_url` đều lưu tên file hoặc NULL. |
| Phục vụ ảnh | Query danh sách/chi tiết ghép tiền tố từ slug thương hiệu và giá trị cột. Admin Biến thể biết dùng cả tên file và đường dẫn sẵn có. Storefront dùng giá trị của biến thể đã chọn trước ảnh sản phẩm. | Tên file khớp cách query ghép đường dẫn. Khi đổi brand hoặc đổi slug brand, query dùng slug mới, file vẫn ở thư mục cũ. Rủi ro này áp dụng cả ảnh tên file do Admin thêm. |
| Ảnh chính và phụ | Một ảnh chính mỗi sản phẩm, một ảnh mỗi biến thể. Chi tiết trả biến thể theo màu/cỡ, Admin theo ID giảm dần. Storefront ưu tiên ảnh biến thể đã chọn, fallback ảnh chính khi giá trị biến thể trống. URL sai nhưng có giá trị có thể ngăn fallback này. | Sheet Hình ảnh chỉ có vai trò ảnh chính sản phẩm hoặc ảnh chính biến thể, tối đa một mỗi đối tượng. Không dùng `product_images`, không có thứ tự gallery hoặc lưu ảnh phụ. |
| Thay thế/xóa | Upload riêng trước khi cập nhật SQL. Hủy form, lỗi DB, thay ảnh, đổi brand, xóa biến thể đều có thể để lại file cũ. Sản phẩm thực tế dùng Ngừng bán/Bán lại, route DELETE sản phẩm đã comment. | CREATE_ONLY, không thay thế hoặc xóa ảnh của bản ghi cũ. Sau import các thao tác Admin dùng cùng CRUD nên kế thừa vấn đề vòng đời ảnh. |

[Upload sản phẩm và CRUD](../../Backend/routes/productRoutes.js#L309) · [Upload và CRUD biến thể](../../Backend/routes/productVariantRoutes.js#L30) · [Ghép URL chi tiết](../../Backend/routes/productRoutes.js#L798) · [Admin Biến thể](../../Frontend/src/pages/adminVariantPage/index.jsx#L30) · [Storefront chi tiết](../../Frontend/src/pages/productDetailPage/index.jsx#L65) · [Validation Import](../../Backend/services/productImportValidation.js)

## 2. Mapping và quản lý sau import

- **products.** Cùng cột category/brand, tên, slug, SKU, mô tả, giá, giá cũ và ảnh. Admin CRUD trim SKU/slug và cho phép trống thành NULL, chủ yếu dựa vào DB và UI. Import bắt buộc SKU, sinh slug nếu bỏ trống, bắt slug chuẩn, kiểm tra category/brand đang hoạt động và giá nguyên dương, giá cũ lớn hơn giá bán. Cảnh báo trùng model dựa theo tên và tham chiếu. Import kiểm tra hai UNIQUE index trước khi confirm. CRUD trả 409 khi MariaDB trả duplicate key.
- **product_variants.** Cùng FK, màu, cỡ, stock, ảnh. Import bắt buộc ít nhất một biến thể, số tồn nguyên không âm, loại tổ hợp màu/cỡ trùng và gán biến thể hoạt động. CRUD ghi trực tiếp theo từng request. Danh sách Admin nhận sản phẩm ngừng bán. Thêm thủ công ở clone có status 1 theo mặc định, còn import status 0. Danh sách khách lọc sản phẩm đang bán. API chi tiết theo ID/slug hiện chưa có điều kiện `p.status=1`, do đó status 0 chưa bảo đảm chặn truy cập trực tiếp. Đây là khác biệt hiển thị cần quyết định trước khi dùng trạng thái để cách ly dữ liệu nhập.
- **product_images, paddle_specs, paddle_spec_sources.** Cả hai luồng sản phẩm không ghi gallery. Admin CRUD sửa thông tin sản phẩm/biến thể và mở phần Paddle Specs riêng. Import ghi hồ sơ vợt và nguồn trong cùng transaction, tái sử dụng validator/repository Paddle Specs và completeness. Hồ sơ ở DRAFT, nguồn PENDING. Mã model hãng chỉ xuất hiện trong manifest/kết quả import, hiện không có cột tương ứng ở products.
- **Tái sử dụng và lặp.** Dùng chung auth Admin, schema, static root, model ảnh và Paddle Specs. Có hai pipeline upload riêng, SQL ghi catalog riêng, quy tắc validation khác nhau và cách ghép URL được lặp giữa các query. Luồng import cần transaction riêng nên không ghép nhiều request CRUD để import.

[SQL ghi Import](../../Backend/services/productImportService.js#L225) · [CRUD đổi trạng thái](../../Backend/routes/productRoutes.js#L486) · [Query chi tiết](../../Backend/routes/productRoutes.js#L730) · [Validation Import](../../Backend/services/productImportValidation.js#L34)

## 3. Rollback và kiểm thử tối thiểu

Clone `luzzshop_5e_uat_8836_1796043437591` được xác minh bằng `DATABASE()` và MariaDB 11.5.2 trước ghi. Chạy Migration 007/008 chỉ trên clone và kiểm tra checksum ban đầu của các bảng sản phẩm/thông số. Express test dùng route thật và static root cùng quy ước, với working directory và ảnh PNG tổng hợp nằm trong thư mục tạm riêng.

| Ca kiểm tra | Kết quả |
|---|---|
| Thêm thủ công và Bulk Import, mỗi sản phẩm có ảnh chính và ảnh biến thể | Hai ảnh chính và ảnh biến thể Bulk Import trả HTTP 200. URL trực tiếp do upload biến thể thủ công trả HTTP 200. URL của cùng ảnh do API chi tiết ghép lại trả **HTTP 404** vì lặp tiền tố. |
| Quản lý sản phẩm Bulk Import qua route Admin hiện tại | GET biến thể trả tên file và PUT cập nhật tồn thành công. Tái sử dụng UAT trước đó cho danh sách Admin và thao tác Bán lại/Ngừng bán. |
| Đổi thương hiệu của sản phẩm có ảnh dạng filename | PUT thành công. URL mới trả **404**, URL cũ vẫn 200. File cũ giữ nguyên ở thư mục cũ. |
| Lỗi SQL tại ghi ledger sau bước tạo hard link | Confirm trả 500, rollback SQL, không có sản phẩm hoặc ledger mới, journal được xóa, danh sách file cuối cùng khớp trước confirm. |

Bulk Import ghi journal trước khi mở transaction, tạo link sau các INSERT nghiệp vụ, rồi ghi ledger và commit. Rollback đối chiếu inode/device để chỉ xóa link do lô sở hữu. Khi commit/rollback chưa xác định, giữ journal để retry hoặc đối chiếu ledger sau TTL. Sau commit, ảnh được giữ lại khi staging được dọn. Cần staging và uploads trên cùng volume, khả năng hard link và giữ journal khi phục hồi. Không dùng DOWN ledger hoặc xóa staging thủ công để xử lý trạng thái chưa rõ. Kiểm thử kill tiến trình đúng thời điểm COMMIT và sự cố filesystem chưa thực hiện. Clone và ảnh tạm đã dọn. Không chạy full regression. [UAT Backend trước đó](phase-6d0b2-bulk-import-backend-report.md) · [UAT giao diện](phase-6d0c-bulk-import-ui-uat-report.md)

## 4. Sửa tối thiểu đề xuất, chờ phê duyệt

1. **Ưu tiên trước import có ảnh.** Dùng resolver chung nhận tên file và đường dẫn local hợp lệ đã có tiền tố, rồi bỏ việc ghép URL lặp ở API chi tiết. Chuẩn hóa ghi mới về tên file ở cả hai luồng và đọc tương thích dữ liệu cũ. Với sản phẩm đang có ảnh, chặn đổi thương hiệu/slug nếu chưa có chính sách thay ảnh hoặc duy trì định danh đường dẫn cũ. Test ảnh sản phẩm/biến thể, đổi brand và khác biệt hoa thường trên clone.
2. **Chuẩn hóa upload Admin.** Tái sử dụng kiểm tra định dạng, byte, pixel, slug DB và tên UUID của Bulk Import trong phạm vi route ảnh. Ràng buộc file vừa upload với lần lưu, dọn upload thất bại và orphan sau đối chiếu tham chiếu. Một file nhập có thể được dùng chung cho ảnh sản phẩm và biến thể. Chỉ dọn khi đã kiểm tra cả hai cột và các tham chiếu ảnh còn hiệu lực. Có thể bắt đầu bằng kiểm kê dry-run và không tự xóa file hiện hữu.
3. **Xác định phạm vi công khai của sản phẩm ngừng bán.** Chặn truy cập chi tiết khách theo chính sách được duyệt, đồng thời giữ đường đọc có quyền Admin cho sản phẩm ngừng bán. Giữ gallery ngoài MVP. Kiểm thử preflight 007/008 riêng trước confirm trên database chính.

Audit chỉ thêm báo cáo. Không chỉnh source, schema, dữ liệu chính hoặc ảnh hiện hữu. Dừng chờ phê duyệt.
