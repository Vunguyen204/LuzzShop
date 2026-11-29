# LuzzShop — Phase 6B.2 Frontend History & Integration UAT

Kết luận **PASS trên clone**. Khu vực tài khoản có danh sách và chi tiết tại `/profile/recommendation-history` và `/profile/recommendation-history/:id`. Danh sách có phân trang và lọc đã lưu. Chi tiết hiển thị sáu tiêu chí, thứ hạng, điểm, độ phủ, lý do, điểm cần cân nhắc và trạng thái không có sản phẩm. Lưu/bỏ lưu, xóa có xác nhận và tư vấn lại đều có phản hồi lỗi riêng.

Snapshot giữ giá/tồn kho tại thời điểm tư vấn. Chi tiết API trả thêm `current_products` lấy từ danh mục hiện hành, gồm giá, tồn kho biến thể đang bán và trạng thái bán. Sản phẩm ngừng bán hoặc vắng khỏi danh mục có trạng thái riêng và không có liên kết mua.

Finder tạo khóa lịch sử riêng, giữ khóa khi retry cùng payload và đổi khóa với lượt mới hoặc tiêu chí đã đổi. Chatbot retry giữ `client_message_id`. Chatbot chỉ trả `history_id` khi đã ghi và không trả lại ID từ cache cho tài khoản khác. Finder/Chatbot có nút lưu và liên kết lịch sử khi nhận UUID hợp lệ. Advisor không tạo lịch sử. Tư vấn lại vẫn hiển thị kết quả nếu ghi snapshot thất bại.

## File thay đổi

- Frontend: `api/paddleFinderApi.js`, `api/recommendationHistoryApi.js`, `config/historyAttempt.js`, `components/historyActions/index.jsx`, `components/chatbotWidget/index.jsx`, `pages/paddleFinderPage/index.jsx`, `pages/profilePage/index.jsx`, `pages/recommendationHistoryPage/{index.jsx,style.scss}`, `routes/index.jsx`, `test/historyAttempt.test.js`.
- Backend: `routes/recommendationHistoryRoutes.js`, `services/recommendationHistoryService.js`, `services/chatbotService.js`. Mở rộng kiểm tra clone trong `Database/tests/phase-6b1-history-uat.js`.

## Kết quả

- Clone MariaDB 11.5.2 `luzzshop_5e_uat_31548_1795953082151`. UAT API **7/7 nhóm PASS**, gồm UP/DOWN, Finder/Chatbot guest và đã đăng nhập, retry, quyền sở hữu, chặn lộ ID qua cache Chatbot, save/unsave, xóa, tư vấn lại, snapshot giữ nguyên khi giá/tồn kho đổi, nhận biết ngừng bán, Advisor và fail-open. Kiểm tra API với limit 1 xác nhận hai trang khác nhau.
- Chrome **390px, 768px, 1440px PASS** cho hiển thị chi tiết, giá/tồn kho tách riêng và không tràn ngang toàn trang. Đã thao tác lưu/bỏ lưu, lọc đã lưu, tư vấn lại và xác nhận xóa. Xóa token và thay bằng token khách thứ hai trong browser test xác nhận dữ liệu cũ biến mất. Kịch bản này kiểm tra chuyển danh tính trong UI, không thao tác form đăng nhập.
- Frontend targeted **6/6 PASS**, Backend Chatbot/Analytics **27/27 PASS**, ESLint, Vite build và `git diff --check` PASS. Cảnh báo bundle JS khoảng 546 kB vẫn còn.
- Xác minh retry Finder qua test lifecycle và API clone. Kịch bản ép lỗi mạng giữa lúc gửi wizard trên trình duyệt chưa chạy. Retry lượt Chatbot đầu tiên có thể tạo phiên hội thoại mới nếu response tạo phiên bị mất. Lịch sử của khách đăng nhập vẫn dedup theo khóa tin nhắn.
- Đã dừng hai listener UAT và xóa clone. Migration 006 chỉ chạy trên clone. Không thay đổi database chính, không gọi AI live, commit, push hoặc deploy.

## Phase 6B.3A — Xác minh cuối và Migration 006

- Browser retry PASS trên clone MariaDB 11.5.2. Server kiểm thử ngắt response Finder đầu tiên sau khi nhận `history_id` từ controller. Nút Thử lại gửi cùng `Idempotency-Key` và nhận cùng `history_id`, số bản ghi vẫn là 1. Chọn Chỉnh lựa chọn rồi gửi chủ động với cùng tiêu chí tạo khóa, ID mới và nâng số bản ghi lên 2. Đã dừng hai listener và xóa clone.
- Kiểm tra read-only: `luzzshop` có 20 bảng, 4 trigger và chưa có `recommendation_history`. `users.user_id` là khóa chính INT signed trên InnoDB. Clone xác nhận 1 PK, 1 UNIQUE, 1 FK và 4 CHECK gồm kiểm tra JSON do MariaDB thêm. FK duy nhất trỏ tới users với ON DELETE CASCADE. Admin xóa tài khoản sẽ xóa lịch sử của chính tài khoản đó, theo chính sách Phase 6B.1. Ngừng bán/Bán lại và các quan hệ commerce giữ nguyên.
- Tái sử dụng kết quả UP/DOWN Phase 6B.1–6B.2. SHA-256 UP `79C04527D91BDC011421D5C04D745DFDB4D32BF0071590124AD08F9A54C650D2`. SHA-256 DOWN `34A0917F62951B62767DE9298D2C55D00AA22B5D22B70970EF65979A0534FDF4`.

Sau phê duyệt, dừng tiến trình ghi. Xác minh lại identity, phiên bản, quyền DDL, hash UP và bảng history vắng mặt. Tạo backup mới gồm schema, dữ liệu, triggers, routines và events bằng hệ thống backup hiện tại. Lưu checksum, restore vào clone độc lập và đối chiếu DDL, nội dung từng bảng, constraints, indexes và các đối tượng database. Ghi baseline 20 bảng, 4 trigger trước UP. Dừng nếu lệch.

Chạy UP đúng một lần. Kiểm tra bảng mới rỗng, PK, FK CASCADE, UNIQUE, CHECK và indexes. Đối chiếu lại baseline và smoke read-only với khách đã đăng nhập. Nếu FAIL, dừng ghi và ghi nhận trạng thái thực tế. Ưu tiên lùi bản ứng dụng và giữ bảng history. Chỉ cân nhắc DOWN khi bảng rỗng, đã xác minh đúng bảng và có phê duyệt riêng. Nếu đã phát sinh lịch sử thì giữ hoặc xuất dữ liệu trước khi quyết định, vì DOWN xóa toàn bộ history.
