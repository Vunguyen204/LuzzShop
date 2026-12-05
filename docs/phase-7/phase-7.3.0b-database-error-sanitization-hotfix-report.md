# Phase 7.3.0B — Database Error Sanitization Hotfix

**Kết luận: PASS trong phạm vi A5. A5 chuyển sang RESOLVED.**

## Nguyên nhân và sửa đổi

`Backend/routes/categoryRoutes.js` trả lỗi cơ sở dữ liệu lồng trong response của GET danh sách, danh mục cha và chi tiết theo slug. POST, PUT và DELETE trả trực tiếp đối tượng lỗi. Sáu nhánh nay dùng cùng helper tại route, giữ HTTP 500 và chỉ phản hồi `{ "message": "…" }`. Log ghi mã lỗi đã lọc và tên thao tác. SQL, stack, thông báo gốc và dữ liệu kết nối không được đưa vào response hoặc log của helper.

| Ví dụ | Trước, đã lược thông tin nội bộ | Sau |
| --- | --- | --- |
| GET danh sách thất bại | 500, `{ "message": "Lỗi lấy danh mục", "error": "[đã lược]" }` | 500, `{ "message": "Lỗi lấy danh mục" }` |
| PUT danh mục thất bại | 500, đối tượng lỗi DB `[đã lược]` | 500, `{ "message": "Lỗi cập nhật danh mục" }` |

Tệp thay đổi gồm `Backend/routes/categoryRoutes.js`, `Backend/test/categoryErrors.api.test.js` và báo cáo này. Không thay đổi xác thực, phân quyền, CRUD, quy tắc danh mục cha hoặc chống chu trình.

## Kiểm thử và giới hạn

- **PASS** `node --test Backend/test/categoryErrors.api.test.js`. Mười lần tiêm lỗi qua sáu nhánh, gồm lỗi lấy kết nối, bắt đầu giao dịch, khóa cây, INSERT/UPDATE, commit và DELETE. Xác nhận HTTP 500, body và log khớp chính xác hợp đồng an toàn, rollback và trả kết nối khi đã lấy được kết nối. Kiểm tra thêm 401, 403, 400 có trường `parent_id` và 404.
- **PASS** `node --test Backend/test/taxonomyIntegrity.integration.test.js` trên MariaDB tạm chỉ nghe loopback. Suite chạy CRUD thật, xác minh rollback khi ghi lỗi, danh mục cha và yêu cầu chuyển cha đồng thời không tạo chu trình. Database chính không được sử dụng.
- **TC-052 đạt một phần.** Có bằng chứng động cho toàn bộ route danh mục thuộc A5. Giữ trạng thái TC-052 ở baseline vì phase này chưa xác minh các API quản trị ngoài danh mục.
- `git diff --check` đạt. Thay đổi của 7.3.0A được giữ nguyên. Không chạy full regression hoặc frontend build.
