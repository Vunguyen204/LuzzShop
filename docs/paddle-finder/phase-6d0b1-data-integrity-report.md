# LuzzShop — Phase 6D.0B.1 Data Integrity & Migration Preparation

**PASS trên clone. Migration 007 sẵn sàng trình duyệt riêng.** Production local `luzzshop` chỉ được đọc.

## Audit và quyết định

MariaDB 11.5.2. `products.sku` là VARCHAR(100) nullable và `products.slug` là VARCHAR(255) nullable. Cả hai dùng `utf8mb4_uca1400_ai_ci`. Index hiện hữu là PK `product_id` và hai index FK brand/category. Chưa có UNIQUE cho SKU/slug.

Trong 22 sản phẩm, cả hai cột có 0 NULL, 0 chuỗi rỗng hoặc chỉ chứa khoảng trắng và 0 giá trị có khoảng trắng ở hai đầu. Không có nhóm trùng theo collation hiện tại hoặc theo LOWER(TRIM). Cả 22 SKU có chữ hoa và slug đều không có chữ hoa. Collation không phân biệt hoa/thường hoặc dấu.

POST và PUT Product CRUD ghi SKU/slug chung trong catalog, không giới hạn theo brand/category. Public detail tra theo slug toàn catalog. Luồng Ngừng bán/Bán lại chỉ đổi status, nên định danh vẫn được giữ cho sản phẩm ngừng bán. Form hiện cho phép SKU/slug tùy chọn. UNIQUE ở cấp toàn bảng phù hợp cho giá trị được điền. Giữ nullability để nhiều sản phẩm chưa có định danh vẫn tương thích. Bulk Import MVP có thể yêu cầu cả hai theo contract riêng.

## Migration và CRUD

- `Database/migrations/007_unique_product_sku_slug.up.sql` thêm hai UNIQUE `uq_products_sku` và `uq_products_slug` trong một ALTER. DOWN bỏ đúng hai index. Không có UPDATE hoặc DELETE dữ liệu.
- `Backend/routes/productRoutes.js` trim **giá trị request mới** và chuyển ô trống thành NULL. Giữ nguyên kiểu chữ của giá trị đã nhập, duy nhất do collation DB quyết định. Xử lý ER_DUP_ENTRY thành HTTP 409 với mã `DUPLICATE_PRODUCT_IDENTIFIER`, field SKU/slug khi nhận diện được index và thông báo tiếng Việt. Không gửi lỗi SQL trong response 409.
- `Frontend/src/pages/adminProductPage/index.jsx` hiển thị thông báo 409 từ API. Luồng upload đơn ảnh hiện tại vẫn độc lập với lưu product. Nếu upload thành công rồi lưu gặp 409 thì ảnh có thể cần dọn như các lỗi lưu khác. Import sẽ dùng staging riêng theo 6D.0A.
- UNIQUE chặn race theo SKU/slug ngay tại DB. Import cần dùng cùng quy tắc trim và kiểm tra theo collation. Quy tắc tương đương model khi SKU và slug khác nhau vẫn là bước nhận diện cần duyệt, không được hai index này bảo đảm.

## Targeted tests

MariaDB clone `luzzshop_5e_uat_31784_1795979880118`, xác minh identity trước mutation. **4/4 nhóm PASS**.

1. UP tạo hai UNIQUE. Checksum `products`, `product_variants`, `product_images` trước và sau UP khớp.
2. Admin POST/PUT hợp lệ, cập nhật giữ định danh của chính row, trim đầu/cuối và nhiều row NULL. POST/PUT trùng SKU và slug khác kiểu chữ trả đúng 409 và đúng field.
3. Cạnh tranh INSERT/INSERT cùng SKU, UPDATE/UPDATE cùng slug và INSERT/UPDATE cùng SKU đều cho đúng một HTTP 200 và một HTTP 409.
4. DOWN gỡ đúng hai index, checksum các bảng trên khớp trước/sau DOWN.

Node syntax, ESLint file Admin Product và `git diff --check` đạt. Clone đã xóa. Không chạy full regression.

## Ledger import đề xuất

Giữ Migration 007 tập trung vào định danh product. Khi triển khai Bulk Import, dùng **một bảng ledger** trong migration riêng, không cần bảng preview. Preview/ảnh staging giữ ngoài webroot với TTL như 6D.0A.

Ledger đề xuất: `job_id` UUID PK, `actor_user_id`, `idempotency_key` UUID, `preview_digest` BINARY(32), `template_version`, `result_json` (mapping ID product/variant và counts theo giới hạn lô), `committed_at` UTC và UNIQUE `(actor_user_id,idempotency_key)`. Index thời gian nếu có lịch retention. Giữ actor ID theo quy tắc audit đã duyệt, cân nhắc giữ giá trị audit sau khi xóa tài khoản và tránh FK RESTRICT cản xóa user. Không lưu raw Excel hoặc ảnh trong SQL.

Ghi ledger trong transaction tạo product và lưu kết quả thành công cùng commit. Khóa trùng và digest giống thì replay kết quả theo owner, digest khác trả 409. Khi hai confirm tranh cùng khóa, request thua đọc ledger sau khi request thắng commit. Lỗi rollback không để lại ledger thành công. Retry sau mất response cần tra ledger trước kiểm tra TTL preview. Retention cần đủ dài cho quy trình xử lý retry và audit.

## Migration readiness

Không có blocker dữ liệu tại thời điểm audit. Trước khi áp dụng thật cần duyệt riêng, freeze các writer, tạo backup mới và xác minh restore, kiểm tra lại duplicate/NULL/blank/whitespace và xác nhận hai index chưa tồn tại. Nếu có drift, dừng trước ALTER. Sau UP kiểm tra UNIQUE, checksum và smoke read-only. DOWN chỉ cân nhắc sau phê duyệt riêng. Giai đoạn này chưa áp dụng Migration 007 lên `luzzshop` và chưa triển khai Bulk Import.
