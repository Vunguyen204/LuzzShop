# Phase 6D.0E.3 — Catalog Bulk Import & Verification

**BLOCKED trước confirm.** API preview trả HTTP 500 và Backend ghi `EBUSY`. Chưa xác định tệp hoặc tiến trình gây lỗi. Route chi tiết công khai cũng chưa lọc trạng thái bán, nên sản phẩm ngừng bán vẫn có thể mở bằng URL trực tiếp.

## Preflight và backup

- Đích `luzzshop` local trên MariaDB 11.5.2, Git HEAD `7f5eb3e52ba310d577279780cd9a1aaef7ab61ab`. Migration 007/008 có hiệu lực. Baseline 22 bảng, 4 trigger, 22 sản phẩm, 84 biến thể và 0 import job. Đã ghi số dòng, DDL và checksum các bảng, cùng SHA-256 của 28 tệp ảnh runtime.
- Đối chiếu gói 6D.0D.3C. Workbook SHA-256 `BA5516F422881119A7A54A66B7F37BDA3C9A5C27856861E7057470486B93ED30`. Parser đọc 112 sản phẩm, 258 biến thể và 112 mapping ảnh chính cấp sản phẩm. Cả 112 ảnh WebP khớp checksum manifest, 1.678.460 byte.
- Backup sau 007/008 `luzzshop_2026-11-30_21-47-42.sql`, 74.120 byte. SHA-256 `536ED1C9CD208BFB597A5935CB82FC395299BA2987B2F4D071867BFA5A988568`.
- Restore PASS trên clone `luzzshop_4d6b_restore_26644_1796050072851`. Schema, số dòng, checksum, constraints, FK, indexes và bốn trigger khớp baseline. Đã dọn clone và tài khoản tạm; giữ backup gốc.

## Preview và trạng thái thực tế

- Gửi workbook và 112 ảnh qua `POST /api/admin/product-imports/previews` trên Backend loopback tạm với quyền Admin. HTTP 500, lỗi `EBUSY`. API chưa trả kết quả đối chiếu SKU, slug, danh mục, thương hiệu hoặc warnings với catalog hiện tại. Đã đóng Backend tạm và không retry preview.
- Danh sách công khai lọc `p.status = 1`, nhưng hai route không yêu cầu đăng nhập `GET /api/products/slug/:slug` và `GET /api/products/:id` chỉ lọc slug hoặc ID. Trang chi tiết storefront gọi route theo slug. Cần duyệt cách chặn truy cập sản phẩm chưa kích hoạt qua URL trực tiếp, đồng thời giữ quyền xem trong Admin.
- Chưa gửi confirm. Không có job ID, idempotency key hoặc mapping ID thực tế. Kết quả chỉ đọc sau khi dừng xác nhận vẫn 22 sản phẩm, 84 biến thể và 0 job. Baseline của cả 22 bảng và SHA-256 của 28 tệp ảnh runtime đều khớp. Các kiểm tra hậu nhập, gồm HTTP/decode ảnh mới và mở sản phẩm mới trong Admin, chưa thực hiện.

Giá và tồn kho trong gói là dữ liệu demo. Quyền phân phối công khai hình ảnh chưa được xác nhận.

## Phase 6D.0E.3A — Khắc phục preview và hiển thị sản phẩm

**PASS cho remediation và preview.** Confirm vẫn chờ nghiệm thu.

- **Nguyên nhân EBUSY.** Log cũ chỉ có mã lỗi. Tái hiện với đúng gói: `fs.unlink` ở `productImportService.js:162` trước bản sửa thất bại khi xóa một ảnh WebP thô tại `Backend/.product-import-staging/<preview-id>/<upload-id>`. Nhánh dọn thư mục gặp lại cùng tệp đang bị khóa. Kiểm thử đối chứng trên Windows cho thấy cùng một WebP, cùng tiến trình Node và không có Multer: truyền đường dẫn vào Sharp khiến libvips giữ một file trong cache và unlink trả EBUSY. Đọc thành Buffer trước khi đưa vào Sharp cho phép unlink ngay. Bản sửa chỉ thay đầu vào Sharp trong preview, giữ validation và giới hạn upload hiện tại. Các thư mục staging cũ được giữ nguyên.
- **Hiển thị sản phẩm.** Route public theo ID và slug áp dụng `products.status = 1`. Route `GET /api/products/admin/:id` có JWT và kiểm tra vai trò Admin. Trang quản lý biến thể gọi route này qua Axios hiện có. Product Card, Wishlist và trang chi tiết storefront giữ luồng truy cập public. Luồng cập nhật sản phẩm giữ API và quyền hiện tại.
- **Kiểm thử có mục tiêu PASS.** Clone `luzzshop_4d6b_restore_28580_1796061572477` khôi phục từ backup đã xác minh, không chạy migration. Preview ảnh fixture trả 201, dọn tệp upload thô và giữ nguyên checksum. Public ID/slug trả 200 cho sản phẩm đang bán và 404 khi sản phẩm ngừng bán, kể cả khi gắn JWT Admin vào route public. Route Admin trả 401 cho khách, 403 cho khách hàng thường và 200 cho Admin với sản phẩm ngừng bán. Đã dọn clone, tài khoản và staging kiểm thử riêng. Kiểm tra cú pháp Node, ESLint trang Admin biến thể và `git diff --check` đạt.
- **Preview gói 6D.0D.3C PASS.** Admin API thực tế chạy loopback với staging tạm độc lập và catalog chính. HTTP 201, `can_confirm: true`, 112 sản phẩm, 258 biến thể, 112 ảnh, 45 hồ sơ thông số và 45 nguồn. Danh sách lỗi và cảnh báo rỗng. Không có xung đột SKU/slug hoặc lỗi mapping qua validator. Đã đóng tiến trình và dọn staging của lượt này; preview không được giữ để confirm.
- **Đối chiếu sau preview.** Cả 22 bảng và 4 trigger khớp baseline về schema và nội dung. Database chính vẫn có **22 sản phẩm, 84 biến thể, 0 import job**. Danh sách và SHA-256 của **28 tệp ảnh runtime** khớp. Không gửi confirm.

Tệp sửa gồm `Backend/services/productImportService.js`, `Backend/routes/productRoutes.js`, `Frontend/src/pages/adminVariantPage/index.jsx` và `Database/tests/phase-6d0b2-product-import-uat.js`.
