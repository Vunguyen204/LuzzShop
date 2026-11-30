# Phase 6D.0E.2 — Bulk Import Database Migration

**PASS sau Phase 6D.0E.2A.** Migration 007 và 008 đã được áp dụng đúng một lần trên `luzzshop` local. Lượt đầu dừng trước DDL khi Backend và Frontend xuất hiện lại trong maintenance window.

## Preflight

- Branch `develop`, HEAD `7f5eb3e52ba310d577279780cd9a1aaef7ab61ab`. Hai file UP khớp bản đã commit. 18 tệp untracked trước phase giữ nguyên.
- Kết nối TCP local tới `luzzshop`, MariaDB `11.5.2-MariaDB`, port 3306, server ID 1. Event Scheduler OFF. Tài khoản backup và kết nối quản trị xác nhận 21 bảng, 4 trigger. Kết nối kiểm tra có quyền hạn chế không thấy trigger trong metadata.
- Chưa có UNIQUE trên `products.sku` hoặc `products.slug`. Chưa có bảng `product_import_jobs`. Trên 22 sản phẩm, cả hai trường có 0 nhóm trùng theo collation hiện hành, 0 NULL, 0 chuỗi rỗng và 0 giá trị thừa khoảng trắng đầu/cuối theo TRIM.
- Ghi baseline DDL, row count và checksum cho 21 bảng, cùng định nghĩa 4 trigger, constraints, khóa ngoại và indexes.

## Backup và restore verification

- BAT backup hiện có trả exit code 0. File `luzzshop_2026-11-30_21-41-21.sql` trong thư mục backup LuzzShop có **72.863 byte**.
- SHA-256 `23700E04FAE8738DA37EC1DF0F2183C11BDFA17627DDE1550C0401BF6EF9C705`.
- **Restore PASS** trên clone `luzzshop_4d6b_restore_9812_1796049728067` bằng tài khoản chỉ có quyền trên clone. Bản stream dành cho restore bỏ bốn token DEFINER, giữ nguyên file backup. DDL, số dòng, checksum, constraints, FK, indexes và nội dung bốn trigger khớp baseline. Hai database đều có 0 routine và 0 event.
- Đã dọn clone, tài khoản và option file tạm. Backup được giữ lại.

## Điểm dừng trước khi áp dụng

Cổng Backend 5000 và Vite 5173 đã ngừng lắng nghe khi lấy baseline và backup. Sau restore verification, cả hai đã lắng nghe lại dưới PID mới. Database có 5 phiên Sleep và 0 transaction InnoDB đang hoạt động tại lần kiểm tra. Đối chiếu lại cho thấy schema, số dòng và checksum của 21 bảng cùng 4 trigger vẫn khớp baseline. Trạng thái khớp tại thời điểm kiểm tra chưa bảo đảm các request ghi sẽ bị chặn trong lúc chạy DDL.

## Tiếp tục — Phase 6D.0E.2A

- Chủ dự án đã dừng Backend và Frontend. Preflight xác nhận hai cổng 5000 và 5173 không lắng nghe, không có transaction InnoDB đang hoạt động, Event Scheduler OFF và chỉ còn phiên Sleep đã nhận diện của công cụ kiểm tra. Trong lúc xác minh baseline và thực hiện DDL, MariaDB bật `GLOBAL read_only` tạm thời để chặn tài khoản thường. Đã kiểm tra cổng và phiên kết nối trước mỗi UP và khôi phục `read_only=OFF` sau khi chạy.
- Dùng lại backup và restore verification ở trên sau khi kiểm tra SHA-256 và đối chiếu lại schema, số dòng, checksum, constraints, FK, indexes và bốn trigger với baseline đã restore.
- **007 UP PASS.** `uq_products_sku` và `uq_products_slug` là hai UNIQUE đơn cột, không dùng index prefix. Khi bỏ hai dòng UNIQUE khỏi DDL sau migration, DDL `products` khớp bản trước.
- **008 UP PASS.** `product_import_jobs` tồn tại với InnoDB, collation `utf8mb4_uca1400_ai_ci`, đủ tám cột, PK `job_id`, UNIQUE `(actor_user_id, idempotency_key)` và 0 dòng. Kiểm tra tự động ban đầu dừng do kỳ vọng thêm `JSON_VALID`. `SHOW CREATE TABLE` xác nhận MariaDB biểu diễn cột JSON bằng LONGTEXT với CHECK `JSON_TYPE(result_json) = 'OBJECT'` đúng biểu thức khai báo ở UP. Đã xác minh bằng đọc metadata, không chạy lại DDL.
- **Postflight PASS.** Có 22 bảng và 4 trigger. Số dòng và checksum của cả 21 bảng cũ vẫn khớp baseline. DDL của 20 bảng cũ ngoài `products` và định nghĩa bốn trigger giữ nguyên. Khóa ngoại khớp baseline.
- **Smoke read-only PASS.** Backend trên cổng loopback tạm trả 200 cho `GET /api/products/admin` bằng Admin. Endpoint tải mẫu Bulk Import trả 401 cho khách và 200 cho Admin với workbook XLSX. Tra job không tồn tại trả 404; bảng ledger vẫn có 0 dòng. Đã đóng Backend smoke sau kiểm tra. Backend và Vite thông thường vẫn dừng.

Chưa nhập catalog hoặc kích hoạt sản phẩm. Backup được giữ, clone đã dọn trong lượt restore ban đầu. Không sửa source hay file migration.
