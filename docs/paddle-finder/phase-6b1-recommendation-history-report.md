# LuzzShop — Phase 6B.1 Recommendation History & Saved Results

**PASS cho Backend và hợp đồng idempotency đã kiểm thử trên clone.** Finder frontend hiện tại cần gửi khóa ở phase tích hợp để chống trùng khi retry.

## Schema và nghiệp vụ

Migration 006 UP tạo `recommendation_history` trên InnoDB với UUID lịch sử, chủ sở hữu, nguồn, khóa request, hash tiêu chí, bản chụp JSON, phiên bản thuật toán/quy tắc và timestamp UTC. `saved_at` NULL biểu thị chưa lưu. Unique key theo người dùng, nguồn, scope và khóa request chống ghi trùng đồng thời. Scope tư vấn lại dùng ID snapshot gốc. Hai index phục vụ danh sách gần đây và lọc đã lưu.

FK người dùng dùng CASCADE khi xóa tài khoản. Sản phẩm chỉ xuất hiện trong snapshot, nên Ngừng bán/Bán lại không sửa snapshot và lịch sử không thêm FK chặn xóa sản phẩm. DOWN chỉ xóa bảng lịch sử và sẽ làm mất dữ liệu lịch sử đã lưu.

Finder và nhánh tư vấn Chatbot dùng kết quả server để lưu cả lượt có kết quả lẫn lượt rỗng. Snapshot chứa score, rank, coverage, giải thích và giá/tồn kho tại thời điểm tư vấn. Chi tiết lịch sử không xác nhận sản phẩm còn bán hay còn hàng. Tư vấn lại lấy dữ liệu hiện hành từ Finder. Cố vấn giải thích kết quả không ghi history. Lỗi lưu chỉ làm mất bản ghi, chức năng tư vấn vẫn trả kết quả.

## API và bảo mật

Base URL `/api/recommendation-history`. JWT khách hàng và ownership áp dụng cho tất cả thao tác. ID hợp lệ thuộc người khác cho cùng HTTP 404 như ID không có. Admin không có đường đi tắt. Giới hạn 30 request/phút/tài khoản, page tối đa 1.000 và limit tối đa 50.

| Endpoint | Hợp đồng |
|---|---|
| `GET /` | `page=1&limit=20`, tùy chọn `saved=true`. Trả `items, page, limit, has_more` |
| `GET /:id` | Metadata, tiêu chí, trạng thái lưu và snapshot |
| `PUT /:id/saved` | `{ "saved": true }` hoặc `false`. Lưu lặp giữ thời điểm lưu ban đầu |
| `DELETE /:id` | HTTP 204 khi xóa |
| `POST /:id/rerun` | Header `Idempotency-Key` UUID, body rỗng. Trả kết quả Finder mới và `history_id` khi lưu thành công |

Finder nhận tùy chọn `Idempotency-Key` UUID từ client và trả `history_id` khi lịch sử được ghi. Retry giữ khóa, lần tư vấn mới đổi khóa. Client cũ chưa gửi header nên mỗi request độc lập vẫn chạy và có thể tạo bản ghi riêng khi retry. Chatbot tận dụng `client_message_id` và session dedup. Backend không dùng ID Analytics làm khóa lịch sử, không lưu raw chat, token/session credentials, địa chỉ liên hệ hoặc lịch sử mua hàng. Retry có khóa giữ snapshot đầu tiên dù dữ liệu Finder khi tính lại có thay đổi. Chi tiết lịch sử là nguồn đọc snapshot đó.

## Thay đổi và kiểm thử

- Backend mới gồm `routes/recommendationHistoryRoutes.js` và `services/recommendationHistoryService.js`. Tích hợp qua `server.js`, các route/controller Finder, Chatbot và `services/chatbotService.js`.
- Hai file Migration 006 và `Database/tests/phase-6b1-history-uat.js`.
- Clone MariaDB 11.5.2 `luzzshop_5e_uat_32464_1795952707158`. **7/7 nhóm kiểm tra đạt** gồm UP/DOWN, guest và authenticated Finder/Chatbot, ownership, pagination, save/unsave, retry, so sánh ranking với guest, snapshot giữ nguyên khi đổi tên sản phẩm, rerun, empty, delete, Advisor recompute và fail-open ở cả Finder/Chatbot khi thiếu bảng.
- Targeted Finder, Advisor, Chatbot và Analytics **61/61 PASS**. Guest Checkout COD trên database test **1/1 PASS**. `git diff --check` PASS.
- Clone đã xóa. Read-only xác nhận `luzzshop` vẫn có 20 bảng, 4 trigger và 0 bảng history. Báo cáo 6A.5 được giữ lại cho checkpoint.

Phase frontend cần phát một UUID riêng cho mỗi lượt Finder và tái sử dụng UUID khi retry. Các client không gửi khóa không có bảo đảm dedup xuyên HTTP. Migration 006 chờ phê duyệt riêng.
