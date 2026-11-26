# LuzzShop — Phase 4D.6A Guest Checkout Support

**Ngày hoàn thành:** 25/11/2026
**Phạm vi:** migration 003, Backend, Frontend, Admin order và kiểm thử clone
**Production:** không chạy migration, không ghi dữ liệu, không deploy

## 1. Kết luận

Guest Checkout cho COD đã được hoàn thiện và kiểm thử trên database clone độc lập. Khách không cần đăng nhập; người đã đăng nhập vẫn đặt hàng theo luồng cũ. Backend quyết định `user_id` từ JWT hợp lệ hoặc lưu `NULL` khi hoàn toàn không có Authorization header. JWT sai/hết hạn trả `401`, không hạ cấp âm thầm thành khách.

Trạng thái hiện tại là **CONDITIONAL GO** cho một đợt triển khai có maintenance window, backup/restore đã xác minh và áp dụng migration 003 trước Backend mới. Production `luzzshop` chưa có migration 003 nên Backend chứa logic checkout mới chưa được phép kết nối production.

## 2. Audit schema và luồng hiện tại

- `orders.user_id` trước migration là `INT NOT NULL`, FK `orders_ibfk_1` tới `users.user_id` với chính sách RESTRICT hiện hữu.
- `orders` đã lưu độc lập `full_name`, `phone`, `shipping_address`, `note`, `payment_method`, nên đơn khách không phụ thuộc hồ sơ user.
- Không thêm email vào đơn hàng: COD hiện tại chỉ cần tên, số điện thoại và địa chỉ. Nếu sau này cần thông báo email thì thiết kế riêng, không thu thập dư thừa trong phase này.
- `carts.user_id` vẫn `NOT NULL`, nhưng giỏ hàng storefront hiện lưu ở `localStorage`; Guest Checkout không dùng bảng `carts`.
- `payments` tham chiếu `order_id`, không phụ thuộc `user_id`, nên không chặn khả năng mở rộng thanh toán online sau này.
- Trang Admin và dashboard đọc trực tiếp từ `orders`, do đó đơn khách vẫn được tính trong danh sách, tổng đơn và doanh thu.

## 3. Migration 003

### UP

File: `Database/migrations/003_support_guest_checkout.up.sql`

- Đổi `orders.user_id` thành nullable, giữ nguyên kiểu `INT` và FK hiện hữu.
- Thêm `checkout_token CHAR(36) NULL`.
- Thêm UNIQUE `uq_orders_checkout_token` để retry cùng một checkout không tạo đơn thứ hai.
- Không sửa/xóa dữ liệu cũ; độc lập với migration Paddle Specs 001/002.

SHA-256 UP: `BA8782BC3F43F699F3EE1F6EACB9FB0DADE22E6470899A548A5CF971D53AEDE7`

### DOWN

File: `Database/migrations/003_support_guest_checkout.down.sql`

- Bước guard thêm CHECK yêu cầu toàn bộ `user_id IS NOT NULL` và `checkout_token IS NULL`.
- Chỉ khi guard thành công mới xóa constraint/index/cột và trả `user_id` về `NOT NULL`.
- Không tự gán user, xóa đơn hay làm mất checkout token.
- Sau khi đã có bất kỳ mutation v1 nào (đơn khách hoặc checkout token), DOWN cố ý bị chặn. Khi đó ưu tiên forward-fix; không chạy DOWN production.

SHA-256 DOWN: `87B81719C1633C8A5CAFE5936E28BB69205A818D82EB22BDD55BA48AF55B6248`

Lưu ý MariaDB 11.5.2 trả mã lỗi không trực quan `ER_INNODB_AUTOEXTEND_SIZE_OUT_OF_RANGE` khi guard CHECK thất bại, nhưng message xác định đúng constraint `chk_orders_003_down_safe`; dữ liệu và schema được giữ nguyên.

## 4. Backend

### Checkout

- `POST /api/orders` cho phép không có Authorization header.
- Có JWT hợp lệ: `user_id` chỉ lấy từ `req.user`; giá trị client gửi lên không được tin cậy.
- JWT sai/hết hạn: `401`; không chuyển thành guest.
- Validate tên 2–100 ký tự, số điện thoại theo định dạng cho phép, địa chỉ 10–1000 ký tự, ghi chú tối đa 2000 ký tự và 1–50 item.
- `X-Checkout-Token` bắt buộc là UUID v4. Cùng token trả lại đơn đã tạo với `duplicate: true`.
- Giá và tồn kho luôn đọc từ database; row variant được khóa trong transaction; client không quyết định giá.
- Insert order, order details và trừ tồn kho cùng transaction; lỗi rollback.
- Rate limit theo IP: 30 yêu cầu tạo đơn/phút, trả `429` và `Retry-After` khi vượt ngưỡng.

Rate limiter hiện là in-memory, phù hợp đồ án/local một instance. Nếu triển khai nhiều process/máy, cần chuyển sang Redis/shared store và cấu hình proxy IP tin cậy.

### Admin và dashboard

- Admin list/detail vẫn nhận cả đơn có `user_id = NULL`.
- Dashboard recent orders trả thêm `user_id` để Frontend gắn nhãn khách.
- Response lỗi dashboard không trả raw database error.
- Logic trạng thái, cancel và hoàn kho hiện hữu không phân biệt user/guest ở phía Admin.

## 5. Frontend

- Trang checkout không còn bắt buộc redirect đăng nhập.
- Khách nhập tên, số điện thoại, địa chỉ, ghi chú; hiển thị gợi ý đăng nhập tùy chọn và không xóa giỏ hàng.
- Người đăng nhập giữ lựa chọn thông tin mặc định/thông tin giao hàng khác.
- Mỗi lần mở checkout tạo một UUID nội bộ gửi qua `X-Checkout-Token`.
- Nút đặt hàng bị disable trong lúc submit; retry với cùng token được Backend idempotent.
- Chỉ xóa giỏ hàng khi API thành công.
- Màn hình thành công hiển thị mã đơn và tổng COD; user đăng nhập có liên kết tới đơn của tôi.
- Admin Orders và Dashboard gắn nhãn `Khách vãng lai` khi `user_id` là `NULL`.
- URL API/asset sử dụng cấu hình tập trung, không hardcode cổng trong các màn hình đã chỉnh.

## 6. Tra cứu đơn khách

Chưa triển khai tra cứu công khai trong phase này. Dùng `order_id` tuần tự hoặc `checkout_token` làm khóa tra cứu là không an toàn.

Đề xuất phase riêng:

1. Sinh public token ngẫu nhiên tối thiểu 128 bit; chỉ lưu SHA-256 hash.
2. Yêu cầu token kết hợp xác minh số điện thoại (hoặc OTP khi có dịch vụ SMS/email).
3. Chỉ trả dữ liệu tối thiểu, che thông tin nhạy cảm và không trả nội dung nội bộ.
4. Rate limit mạnh cho lookup, ghi nhận lần thất bại và chống enumeration.
5. Guest tự hủy đơn chỉ được mở sau khi có cơ chế xác minh này. Hiện Admin vẫn quản lý/hủy đơn khách như các đơn khác.

## 7. Kết quả kiểm thử

### Automated

| Nhóm | Kết quả |
|---|---:|
| Backend toàn bộ | **18/18 PASS** |
| Frontend unit | **6/6 PASS** |
| Frontend ESLint | **PASS** |
| Frontend Vite build | **PASS** |
| Migration 002 clone | **21/21 PASS** |
| Migration 003 clone | **12/12 PASS** |
| `git diff --check` | **PASS** (chỉ cảnh báo line ending) |

Backend đã kiểm tra: guest/auth ownership, DB price, thiếu tồn kho, chống oversell đồng thời, idempotency, validation, JWT sai, rate limit, quyền Admin, cancel/hoàn kho đúng một lần, trạng thái terminal và toàn bộ Paddle Specs regression.

Migration 003 đã kiểm tra UP, FK, UNIQUE, dữ liệu cũ, tương thích migration 002/bốn trigger, DOWN trước mutation, DOWN bị chặn sau mutation và production row count không đổi. Clone rehearsal được xóa sau test.

### Browser UAT trên clone

Clone: `luzzshop_4d5_uat_31664_1795547262570` (đã xóa sau UAT).

- **PASS** Guest browse → cart → checkout COD không đăng nhập.
- **PASS** Bỏ trống swingweight/twistweight/balance/Radar không liên quan và không bị checkout can thiệp.
- **PASS** Màn hình thành công hiện mã đơn `#16`; clone lưu `user_id = NULL`, một order detail.
- **PASS** Authenticated checkout hiện mã đơn `#17`; clone lưu `user_id = 210`.
- **PASS** Hai đơn làm stock variant 8 giảm từ 10 xuống 8.
- **PASS** Admin Orders hiển thị đơn khách, badge và modal chi tiết `Khách vãng lai`.
- **PASS** Dashboard tính đơn khách và hiển thị nhãn khách.
- **PASS** Luồng auth hiển thị liên kết `Xem đơn hàng của tôi` và đơn xuất hiện trong profile.
- Cancel/hoàn kho không lặp lại qua browser vì đã được integration test ở transaction/API; không nhận PASS giả cho thao tác UI chưa thực hiện.

### Production read-only sau test

- Database đúng `luzzshop`, MariaDB `11.5.2`, `utf8mb4_uca1400_ai_ci`, 17 bảng InnoDB.
- `orders = 10`, `order_details = 13`, `product_variants = 84` — không đổi.
- Paddle Specs vẫn 2 DRAFT, 1 source VERIFIED và vẫn dùng bốn trigger migration 001.
- Không có migration 002/003, seed hoặc dữ liệu UAT trên production.

## 8. File tạo/chỉnh sửa

### Tạo mới

- `Backend/middleware/orderRateLimit.js`
- `Database/migrations/003_support_guest_checkout.up.sql`
- `Database/migrations/003_support_guest_checkout.down.sql`
- `Database/tests/migration-003-harness.js`
- `Database/tests/phase-4d6a-clone-diagnostics.js`
- `docs/paddle-finder/phase-4d6a-guest-checkout-support-report.md`

### Chỉnh sửa

- `Backend/routes/orderRoutes.js`
- `Backend/routes/dashBoardRoutes.js`
- `Backend/test/order.integration.test.js`
- `Database/tests/phase-4d5-uat-environment.js`
- `Frontend/src/pages/checkOutPage/index.jsx`
- `Frontend/src/pages/checkOutPage/style.scss`
- `Frontend/src/pages/adminOrderPage/index.jsx`
- `Frontend/src/pages/adminOrderPage/style.scss`
- `Frontend/src/pages/adminDashBoardPage/index.jsx`

Các thay đổi cấu hình API tập trung và remediation khác đang có trong working tree thuộc Phase 4D.6A trước đó, không bị hoàn tác hay ghi đè trong phase này.

## 9. Rủi ro còn lại

1. Rate limit in-memory không chia sẻ giữa nhiều backend instance và mất counter khi restart.
2. Chưa có secure guest lookup/self-cancel; hỗ trợ hiện qua Admin/hotline và mã đơn.
3. Payment online chưa nằm trong phạm vi; chỉ COD được UAT.
4. Build có cảnh báo bundle JS khoảng 503 kB, không chặn chức năng nhưng nên code-split ở phase tối ưu hiệu năng.
5. Migration 003 DOWN không được dùng sau mutation v1; cần backup và forward-fix plan.
6. Working tree có nhiều thay đổi từ các phase trước; khi phát hành phải tạo manifest/hash và chỉ deploy artifact đã kiểm thử.

## 10. GO/NO-GO triển khai production

### GO khi tất cả điều kiện sau đạt

- Backup production mới bao gồm schema/data/triggers/routines/events và restore PASS trên clone.
- Maintenance window chặn request ghi checkout/order.
- Preflight xác nhận đúng `luzzshop`, MariaDB 11.5.2, 17 bảng và row-count baseline.
- Xác minh checksum migration 002/003 đúng bản đã rehearsal.
- Áp dụng migration 002 và 003 đúng một lần; post-check trigger 002 và schema order 003.
- Deploy Backend v1.1 + Guest Checkout chỉ sau khi migration tương ứng PASS.
- Deploy Frontend đã build; smoke test guest/auth COD, Admin Orders/Dashboard và Paddle Specs.
- Smoke/regression cart, checkout, order, inventory, payment endpoints đều đạt trước khi mở ghi.

### NO-GO nếu

- Backup/restore không đạt, target DB không đúng hoặc baseline lệch.
- Migration chạy một phần, constraint/index không đúng hoặc trigger không phải policy 002.
- Backend mới không đọc/ghi được schema 003.
- Smoke test làm sai stock, tạo duplicate order hoặc rò raw SQL/internal error.

Không commit/push, không deploy và không áp dụng migration production trong giai đoạn này.
