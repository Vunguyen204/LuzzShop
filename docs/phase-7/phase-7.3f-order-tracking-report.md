# Phase 7.3F — Theo dõi trạng thái đơn hàng

## Đợt A — Triển khai và kiểm chứng cách ly

**SIMPLIFY.** API đã có vòng đời và phân quyền, còn schema 016 chỉ lưu trạng thái hiện tại. Tái sử dụng luồng hiện có và bổ sung lịch sử từ thời điểm kích hoạt. Dữ liệu cũ đủ để hiển thị trạng thái hiện tại. Việc ghi nhận chuyển trạng thái có giá trị đối soát và chỉ cần một bảng cùng phần hiển thị trong hai modal.

### Thiết kế và API

- Migration 017 thêm `order_status_history` với trạng thái trước/sau, thời điểm UTC, nguồn `checkout` / `customer` / `admin`, và người thực hiện nếu có. Index theo đơn và ID sự kiện. FK giữ đơn có lịch sử và cho phép giữ sự kiện nếu tài khoản người thực hiện được xóa hợp lệ. Migration bắt đầu với bảng rỗng.
- Giữ vòng đời Pending → Confirmed → Shipping → Completed và các đường hủy hiện hành. Checkout ghi sự kiện Pending trong cùng transaction với đơn, chi tiết, tồn kho và voucher. Hủy ghi trạng thái thực tế đã đọc dưới khóa dòng cùng transaction hoàn tồn. Chuyển trạng thái Admin ghi theo điều kiện trạng thái cũ và kiểm tra liên kết biến thể ở điểm cập nhật. Lỗi ghi sự kiện rollback thao tác. Replay checkout và chuyển trạng thái lặp không tạo sự kiện trùng.
- `GET /api/orders/:id` bổ sung `status_history`. `GET /api/orders/:id/detail?include_tracking=1` trả `items`, trạng thái hiện tại và lịch sử cho chủ đơn hoặc Admin. Endpoint chi tiết không có tham số vẫn trả mảng sản phẩm như trước. Payload lịch sử loại bỏ ID người thực hiện và nguồn nội bộ. Guest giữ màn hình xác nhận sau Checkout. Chưa có cơ chế tra cứu Guest an toàn theo đơn và không mở tra cứu công khai bằng ID.
- Admin và Customer dùng chung timeline với thời gian Việt Nam. Timeline hiển thị trạng thái hiện tại riêng với các sự kiện đã ghi. Đơn cũ có thể có lịch sử rỗng hoặc chỉ có các thay đổi sau kích hoạt. Admin vẫn thấy cảnh báo A10 và các thao tác không hợp lệ vẫn bị chặn.

### Kiểm thử

| Hạng mục | Kết quả |
| --- | --- |
| MariaDB cách ly | **27/27 PASS** trong nhóm tích hợp đơn hàng. Gồm luồng hợp lệ và sai trạng thái, ghi ban đầu, replay, hai yêu cầu đồng thời, hủy lặp, phân quyền, quyền sở hữu, ẩn dữ liệu nội bộ, lịch sử rỗng và hồi quy Inventory, Voucher, Shipping, A10. |
| Lỗi ghi lịch sử | Fault injection xác nhận rollback khi đặt đơn, chuyển trạng thái Admin hoặc hủy. Trạng thái, tồn kho, movement và số sự kiện giữ đúng baseline của ca kiểm thử. |
| Migration 017 | **UP/DOWN/UP PASS** trong fixture MariaDB schema 016. Bảng mới rỗng sau UP và hàng đơn cũ giữ nguyên. |
| Chrome 390px mô phỏng và 1440px | **PASS với fixture tại Axios** trên cả Admin và Customer. Xác minh đơn Cancelled có hai sự kiện, đơn cũ hiển thị lịch sử rỗng, cảnh báo A10 trong Admin và không overflow. Kiểm thử trình duyệt dùng fixture. Bằng chứng phân quyền và transaction đến từ MariaDB cách ly. |
| Kỹ thuật | ESLint các file JSX đổi, Vite build và `git diff --check` đạt. |

Tệp chính gồm migration 017 UP/DOWN, `Backend/routes/orderRoutes.js`, `Backend/test/order.integration.test.js`, component `orderStatusTimeline`, modal Admin và `OrderHistory.jsx` ở Profile.

**Đợt A PASS trên môi trường cách ly.** Database chính chỉ được đọc và vẫn có 29 bảng, 4 trigger, 8 tài khoản, 15 đơn, 4 movement và tồn 4.381 trên baseline 016. Khi kích hoạt, áp dụng migration 017 trước khi chạy Backend mới. Chờ phê duyệt đợt B để sao lưu, kiểm chứng phục hồi, áp dụng migration và UAT chính.

## Đợt B — Kích hoạt và nghiệm thu cuối

- Tái sử dụng **27/27 PASS** của đợt A. Bằng chứng bao gồm từ chối Guest và Customer ngoài phạm vi đơn, hai yêu cầu cập nhật đồng thời, rollback khi ghi lịch sử thất bại, replay, hủy lặp, Inventory, Shipping, Voucher và A10.
- Đã tạo bản sao lưu mới. Đường dẫn lưu trong bản nghiệm thu nội bộ. Phục hồi trên MariaDB cách ly khớp DDL, số dòng, checksum 29 bảng và định nghĩa 4 trigger. Dừng Backend, xác minh lại baseline và không còn giao dịch đang chạy, áp dụng đúng một lần migration 017 rồi khởi động Backend mới. Bảng lịch sử rỗng trước UAT, schema khớp bản diễn tập.

| UAT trên ứng dụng local chính | Kết quả |
| --- | --- |
| Chrome Customer 390px mô phỏng | Tạo duy nhất đơn UAT, biến thể #360 số lượng 1, tiền hàng 460.000 VNĐ, phí 30.000 VNĐ. Mốc Pending xuất hiện ngay sau tạo. Customer xem được timeline Confirmed và Cancelled của chính mình. Guest đọc chi tiết nhận 401. |
| Chrome Admin 1440px | Cập nhật đơn UAT sang Confirmed, sau đó xác nhận hủy từ modal. Timeline làm mới sau cả hai thay đổi. Bốn đơn Pending #1, #5, #6 và #7 vẫn hiện cảnh báo A10 và lịch sử rỗng. Hai viewport không tràn ngang trong luồng nghiệm thu. |
| Lặp và tồn kho | Replay trả HTTP 200 với cùng ID, lịch sử vẫn có một mốc tại thời điểm replay. Hủy lần hai trả 400 và giữ đúng ba mốc. Hai movement của UAT lần lượt 9 → 8 và 8 → 9, tổng tồn về 4.381. |
| Tài khoản UAT | Khôi phục đúng hai tài khoản UAT được phê duyệt qua Mailpit loopback. Mỗi tài khoản có một lần đổi mật khẩu, tăng `session_version` một lần và một bản ghi reset đã dùng. Cả hai phiên Chrome đã đăng xuất, còn 0 reset token hợp lệ. |

Đối chiếu với bản phục hồi xác nhận **30 bảng, 4 trigger, 8 tài khoản, 16 đơn, 6 inventory movement và tổng tồn 4.381**. Giữ nguyên 15 đơn cũ, 19 chi tiết cũ, 4 movement trước UAT, dữ liệu catalog, Shipping, Voucher, Address Book và tài khoản ngoài phạm vi. Chỉ đơn UAT có lịch sử, gồm Pending → Confirmed → Cancelled. Guest vẫn chỉ có xác nhận sau Checkout, chưa có chức năng tra cứu đơn sau Checkout.

**Đợt B PASS. Phase 7.3F PASS & CLOSED.** `git diff --check` đạt. Chờ nghiệm thu trước Payment.
