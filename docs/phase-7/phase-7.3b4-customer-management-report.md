# Phase 7.3B.4 — Quản lý khách hàng

## B.4A — Đánh giá phạm vi

**SIMPLIFY (triển khai tinh giản).** Admin Users đã có tìm kiếm, lọc, phân trang, sửa thông tin, đổi vai trò và xóa có ràng buộc. I.6R đã bổ sung bảo vệ quản trị viên. Khoảng trống là chặn quyền truy cập của khách hàng mà vẫn giữ tài khoản và dữ liệu nghiệp vụ. Tái sử dụng `session_version` của B.1, cơ chế đặt lại mật khẩu của B.2 và Checkout của B.3.

## B.4B — Triển khai

- Migration 013 thêm `users.is_locked TINYINT UNSIGNED NOT NULL DEFAULT 0` và CHECK chỉ nhận 0 hoặc 1. Tài khoản cũ mặc định hoạt động. UP/DOWN/UP đã được kiểm thử trên MariaDB cách ly. Các giá trị tài khoản cũ được giữ nguyên, không thêm bảng hoặc trigger.
- `PUT /api/users/:id/lock-status` nhận `{ "is_locked": true }` hoặc `false`. Backend xác minh Admin hiện hành trong giao dịch, khóa dòng đích và chỉ cho thao tác trên Customer khác chính mình. Thay đổi trạng thái và tăng `session_version` cùng lúc. Lặp lại cùng trạng thái giữ nguyên phiên bản. Nâng Customer bị khóa lên Admin bị từ chối. Khóa và đổi vai trò dùng cùng cơ chế tuần tự hóa đã có từ I.6R.
- Login từ chối cấp JWT khi tài khoản bị khóa. Xác thực bắt buộc và tùy chọn kiểm tra trạng thái và phiên bản phiên. Mở khóa cho phép đăng nhập mới, JWT cũ vẫn bị thu hồi. Đổi mật khẩu chỉ cập nhật khi trạng thái và phiên bản còn hợp lệ tại câu lệnh ghi. Forgot Password giữ phản hồi trung tính và không gửi thư cho tài khoản bị khóa. Cấp và dùng reset token kiểm tra dưới khóa dòng tài khoản. Token phát hành trước khi khóa mất hiệu lực kể cả sau khi mở khóa.
- Customer Checkout khóa và kiểm tra lại tài khoản trước khi ghi đơn hoặc khóa tồn kho theo thứ tự variant ID hiện có. Nếu khóa tài khoản hoàn tất trước thì phiên cũ không thể tạo đơn hoặc đổi thành Guest. Đơn đã commit hợp lệ được giữ nguyên. Guest Checkout, chọn địa chỉ đã lưu, idempotency và hotfix A1 tiếp tục dùng quy tắc hiện có.
- Admin Users hiển thị Hoạt động/Bị khóa, thao tác xác nhận dành cho Customer và lỗi nếu API thất bại. Nút xác nhận chống gửi lặp và giao diện chỉ cập nhật sau khi API thành công. Form sửa không cho chọn vai trò Admin khi Customer đang bị khóa.

## Kiểm thử và bảo toàn dữ liệu

| Kiểm thử | Kết quả |
| --- | --- |
| Checkout, Address Book, Account Lock và migration 013 trên MariaDB cách ly | 15/15 PASS. Có hồi quy khách vãng lai, địa chỉ đã lưu, idempotency, A1, rollback, tranh chấp khóa và nâng quyền, Checkout đang chờ khóa dòng và bảo toàn đơn hàng, địa chỉ, đánh giá. |
| Admin Account Protection và Change Password trên MariaDB cách ly | 6 mục TAP PASS gồm nhóm cha và các ca con. Câu lệnh đổi mật khẩu đang chờ bị từ chối khi khóa tài khoản hoàn tất trước. |
| Forgot/Reset Password trên MariaDB cách ly và Mailpit local | 1/1 PASS. Kiểm tra phản hồi trung tính, không cấp token hoặc gửi thư cho tài khoản bị khóa, reset đang chờ bị từ chối và token cũ vẫn vô hiệu sau mở khóa. |
| Chrome 390 px mô phỏng và 1440 px | PASS với Backend và MariaDB cách ly. Xác nhận khóa/mở khóa, giữ nguyên trạng thái khi mô phỏng HTTP 503, chống gửi lặp, chặn nâng quyền và không tràn ngang. |
| Kiểm tra kỹ thuật | Node syntax, ESLint các tệp Admin thay đổi, Vite build và `git diff --check` đạt. |

Tệp chính gồm cặp migration `013_add_user_account_lock.*.sql`, `userRoutes.js`, `orderRoutes.js`, `authMiddleware.js`, `authController.js`, `changePasswordController.js`, `passwordResetService.js` và các tệp dưới `Frontend/src/pages/adminUserPage/`. Các fixture Backend liên quan được cập nhật theo schema 013.

**Kết luận B.4B — PASS trên môi trường cách ly.** Tại thời điểm nghiệm thu B.4B, migration 013 chưa áp dụng lên database chính.

## B.4C — Migration và nghiệm thu

- **Preflight PASS.** Xác nhận `luzzshop` trên MariaDB 11.5.2 có 25 bảng, 4 trigger, 5 tài khoản và chưa có `users.is_locked`. Kiểm tra dependency của migration 009–012 và tái sử dụng bằng chứng B.4B về thu hồi JWT và reset token, quyền Admin, xử lý đồng thời và Checkout.
- **Backup và restore PASS.** Bản sao lưu mới (lưu trong hồ sơ local), 208.754 byte, SHA-256 `75726622cdbacc85460619c768c78f34f1ebf1274b86f36c2225bcbc00a64932`. Phục hồi vào MariaDB tiến trình riêng trên loopback. DDL, số dòng và checksum của 25 bảng cùng chữ ký 4 trigger khớp nguồn. Diễn tập migration 013 UP trên bản phục hồi đạt.
- **Migration và bảo toàn dữ liệu PASS.** Tạm dừng Backend, xác nhận lại bản chụp trước migration và không có giao dịch InnoDB đang hoạt động. Chạy 013 UP đúng một lần. Trước/sau có 25 bảng, 4 trigger và 5 tài khoản. DDL sau migration khớp bản diễn tập, gồm kiểu `TINYINT UNSIGNED NOT NULL DEFAULT 0` và CHECK 0/1. Có 0 tài khoản bị khóa. Hash dữ liệu trên tập 9 cột cũ của `users` khớp, gồm mật khẩu băm, vai trò và phiên bản phiên. DDL, số dòng và checksum của 24 bảng còn lại khớp, bảo toàn đơn hàng, tồn kho, địa chỉ, đánh giá và dữ liệu đặt lại mật khẩu. Không chạy DOWN.
- **Smoke trên môi trường chính PASS trong phạm vi Guest.** Backend hiện tại kết nối thành công, Chrome dùng Frontend local hiện tại. API khóa/mở khóa và sổ địa chỉ trả 401 với khách chưa đăng nhập. Account Center và Admin chuyển về Login. Login, Quên mật khẩu, Product Detail, Reviews và trang đầu Paddle Finder hoạt động. Guest Checkout đến trước bước tạo đơn. Giỏ Guest trong phiên Chrome cách ly giữ nguyên qua các điều hướng. Không tạo đơn hoặc gửi thư. Sau smoke vẫn có 12 đơn, 0 địa chỉ, 0 đánh giá và 0 reset token.
- **NOT RUN trên môi trường chính, chuyển B.5.** Chưa có tài khoản kiểm thử được phê duyệt để thao tác Admin khóa/mở khóa Customer và xác nhận vòng đời JWT, reset token, đăng nhập và Checkout có xác thực sau khóa/mở khóa. Bằng chứng cách ly giữ nguyên. Các ca của B.1–B.3 được tổng hợp cùng B.4 trong PROJECT_STATE.

`git diff --check` đạt. **B.4C PARTIAL**, đề xuất **B.4 CONDITIONAL PASS & CLOSED** với UAT xác thực chuyển B.5.
