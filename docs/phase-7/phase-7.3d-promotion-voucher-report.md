# Phase 7.3D — Khuyến mãi và voucher

## D.1 — Phạm vi đã duyệt

**SIMPLIFY.** Một mã cho toàn bộ tiền hàng theo giá bán hiện hành, dành cho Customer đã đăng nhập. Giữ giá so sánh `old_price` độc lập. Các chương trình theo sản phẩm, Guest Voucher, cộng dồn và Voucher miễn phí vận chuyển riêng nằm ngoài phạm vi.

## D.2 — Backend

- Migration 015 bổ sung `vouchers`, `voucher_redemptions` và hai cột nullable `orders.voucher_code`, `orders.voucher_version`. Dùng lại `discount_amount`. Nhật ký sử dụng có một dòng mỗi đơn, index `(voucher_id, user_id)` và FK RESTRICT tới đơn, voucher, tài khoản. Quy tắc này phù hợp hành vi hiện có của đơn thuộc tài khoản. Đơn lịch sử giữ nguyên và các cột mới là NULL.
- Mã chuẩn hóa trim, chữ hoa ASCII, 3–32 ký tự gồm A–Z, 0–9 và dấu gạch ngang. Phần trăm nguyên 1–100 hoặc tiền VNĐ nguyên dương. Đơn tối thiểu tính trước voucher. Trần tùy chọn chỉ dành cho phần trăm. Giảm giá làm tròn xuống VNĐ nguyên, giới hạn bởi tiền hàng. Hạn mức `null` nghĩa là không giới hạn, giá trị số phải là số nguyên dương. Hiệu lực tính từ lúc bắt đầu, loại trừ mốc kết thúc. Timestamps UTC, UI có thể hiển thị theo `Asia/Ho_Chi_Minh`.
- Báo giá không giữ lượt. Checkout khóa tài khoản → biến thể theo ID → địa chỉ nếu có → voucher → chính sách vận chuyển. Giao dịch tạo đơn dùng READ COMMITTED để tránh khóa khoảng trên token chưa tồn tại khi chờ voucher. Backend đọc số lượt hiện hành sau khi khóa voucher. Admin cập nhật khóa tài khoản Admin rồi khóa voucher. Đơn, chi tiết, tồn kho và lượt được ghi cùng transaction. Replay trả snapshot cũ và giữ quyền sở hữu. **Hủy đơn hoàn tồn theo nghiệp vụ hiện có và không hoàn lượt voucher.**
- Voucher giảm tiền hàng trước khi xét phí vận chuyển. Ví dụ tiền hàng 3.000.000 VNĐ, giảm 10.000 VNĐ, phát sinh phí 30.000 VNĐ và tổng 3.020.000 VNĐ. Backend không tự bỏ voucher. API dùng cùng cơ chế giới hạn tần suất báo giá và Checkout, lỗi công khai không trả quota hay dữ liệu khách.

### Contract cho D.3/D.4

| API | Contract |
| --- | --- |
| `GET /api/admin/vouchers?page=1` | Admin. Trả `items`, `page`, `has_next`, tối đa 20 dòng/trang. Mỗi dòng có cấu hình, `voucher_id`, `usage_count`, `version` và timestamps UTC. |
| `POST /api/admin/vouchers` | Admin. Gửi `code`, `discount_type` (`percentage` hoặc `fixed`), `discount_value`, `minimum_subtotal`, `maximum_discount` (số hoặc null), `starts_at`, `ends_at` (ISO UTC có Z), `is_active` boolean, `total_limit`, `per_customer_limit` (số hoặc null). Các trường tiền input là số nguyên VNĐ. Thành công 201. |
| `PUT /api/admin/vouchers/:id` | Gửi đầy đủ cấu hình và `expected_version`. Bật/tắt qua `is_active`. Bản giống hiện tại giữ version. Phiên bản cũ với thay đổi khác trả 409 kèm `voucher` hiện hành. Không đổi mã đã dùng hoặc hạ hạn mức dưới số lượt đã dùng. |
| `POST /api/orders/shipping-quote` và `POST /api/orders` | Thêm `voucher_code` tùy chọn. Quote có voucher trả thêm `voucher_code`, `voucher_version`, `loses_free_shipping`, `total_without_voucher` và breakdown C.2. `403 VOUCHER_CUSTOMER_REQUIRED` khi không có vai trò Customer, `422 VOUCHER_UNAVAILABLE` khi mã không đủ điều kiện. Báo giá vẫn hợp lệ nhưng thay đổi trả `409 SHIPPING_QUOTE_CHANGED` với quote mới. Đơn trả snapshot mã và phiên bản đã lưu. |

### Kiểm chứng

- MariaDB cách ly **22/22 PASS**, gồm 19 ca hồi quy Checkout/Shipping và ba ca voucher. Kiểm tra mã trùng, hiệu lực, khách vãng lai, trần và làm tròn, mất phí miễn phí, hạn mức tổng/cá nhân, hai biến thể tranh lượt cuối, Admin sửa trong lúc Checkout chờ tồn kho, fingerprint cũ, hết hạn sau báo giá, replay, rollback và hủy giữ lượt. Fault injection ở bước ghi lượt xác minh rollback đơn, chi tiết và tồn kho.
- Migration 015 UP/DOWN/UP đạt trên fixture và bản phục hồi schema 014. Cột cũ của đơn lịch sử khớp. Node syntax và `git diff --check` đạt.
- Tệp chính gồm migration 015, `Backend/services/voucher.js`, `shippingPolicy.js`, các route đơn và voucher, `server.js` và `order.integration.test.js`.

**D.2 PASS trên MariaDB cách ly.** Database chính vẫn ở migration 014. Chưa triển khai Frontend hoặc kích hoạt 015 trên database chính. Dừng chờ phê duyệt D.3/D.4.

## D.3–D.4 — Tích hợp Frontend

- **Customer:** Checkout cho Customer nhập, áp dụng và gỡ một mã. Guest vẫn báo giá và đặt hàng theo luồng cũ. Báo giá dùng cùng debounce, hủy request cũ và checkout token của 7.3C. Voucher lỗi giữ giỏ và thông tin nhận hàng, khóa đặt đơn cho tới khi thử lại thành công hoặc chủ động gỡ/đổi mã. HTTP 409 cần xác nhận báo giá mới trước một thao tác đặt hàng riêng.
- **Tóm tắt và snapshot:** hiển thị mã, giảm giá, phí và tổng từ Backend. Ca 3.000.000 VNĐ giảm 10.000 VNĐ hiển thị phí 30.000 VNĐ, tổng 3.020.000 VNĐ và cảnh báo tăng 20.000 VNĐ. Order Success, Customer Order Detail và Admin Order Detail đọc mã và giảm giá đã lưu. Đơn lịch sử có NULL giữ hiển thị tổng cũ.
- **Admin:** mục Voucher trong nhóm Bán hàng, phân trang theo API, tạo/sửa và xác nhận bật/tắt. Form kiểm tra giới hạn theo contract và chuyển đổi giờ Việt Nam sang UTC, kể cả phần mili giây. Khi xung đột phiên bản, giữ nội dung đang sửa và hiển thị cấu hình mới để Admin xác nhận đã xem trước khi chủ động lưu lại. Khi mã đã được dùng, trường mã tuân theo giá trị bất biến từ Backend. API hiện hỗ trợ phân trang, chưa có tìm kiếm/lọc toàn tập.
- **Tệp chính:** `Frontend/src/pages/adminVoucherPage/`, `Frontend/src/pages/checkOutPage/`, thành phần breakdown đơn dùng chung, route/sidebar Admin và `Frontend/test/voucher.test.js`.

| Kiểm tra | Kết quả |
| --- | --- |
| Chrome 390px mô phỏng, Backend thật và MariaDB cách ly có 015 | Mã hợp lệ, sai, gỡ, hết lượt, giỏ thay đổi, lỗi 503 giữ draft và retry, 409 cần xác nhận lại, tạo đơn và đọc snapshot Customer. Guest báo giá không mã, Customer bị chặn Admin. Modal Admin và nút đặt hàng vừa viewport, không tràn ngang. |
| Chrome 1440px, cùng môi trường | Tạo, sửa, bật/tắt, validation, xung đột phiên bản, định dạng giờ Việt Nam và từ chối Guest. Voucher hết hạn sau báo giá trả 422 và không tạo đơn. Kiểm tra snapshot Admin cho đơn mới và đơn cũ NULL, nút đặt hàng nhận hit test. |
| Targeted Frontend | **13/13 PASS**, gồm vòng chuyển đổi UTC, validation, lỗi voucher và snapshot. ESLint, Vite build, `git diff --check` đạt. |
| Backend | Đối chiếu và tái sử dụng **22/22** D.2 gồm quota, phân quyền, Account Lock, Address Book, giả mạo số tiền, rollback, replay, hủy giữ lượt và voucher đổi/hết hạn. Chrome gọi thêm API thật cho các đường đi UI. Source Backend giữ nguyên trong D.3–D.4. |

**D.3 PASS và D.4 PASS trên môi trường cách ly.** Database chính vẫn ở 014 với 26 bảng, 4 trigger, 8 tài khoản và 13 đơn. Dừng chờ phê duyệt D.5.

## D.5 — Kích hoạt và nghiệm thu cuối

- **Backup và restore PASS.** Bản sao lưu (lưu trong hồ sơ local), 213.575 byte, SHA-256 `1224e899ecca675988f61963670fa5cb9115af830eff82b0a0250c513de719da`. MariaDB cách ly khớp DDL, số dòng và checksum 26 bảng cùng chữ ký 4 trigger. Diễn tập 015 UP đạt.
- **Migration 015 PASS.** Tạm dừng Backend và áp dụng UP đúng một lần. Hai bảng mới, FK, chỉ mục, CHECK và cột snapshot khớp bản diễn tập. Hai bảng mới trống trước UAT. 13 đơn và 17 dòng chi tiết cũ giữ nguyên. Backend local được khởi động lại và Frontend hiện tại tích hợp thành công.
- **Admin 1440px và Customer 390px mô phỏng PASS.** Khôi phục đúng hai tài khoản UAT qua Mailpit và tiêu thụ token trong tiến trình kiểm thử, không đưa reset URL vào Chrome. Tạo một mã `UAT-VOUCHER-10K`, giới hạn tổng và mỗi khách bằng 1. Kiểm tra giờ Việt Nam, sửa và bật/tắt, version cuối là 6. Guest và Customer nhận 401/403 từ API Admin. Guest báo giá bình thường. Customer thử mã sai và mã tắt, giữ giỏ/địa chỉ, gỡ mã và áp dụng lại thành công.
- **Báo giá và đơn UAT PASS.** Báo giá thật trên catalog chính xác nhận tạm tính 3.000.000 VNĐ, giảm 10.000 VNĐ, phí 30.000 VNĐ, tổng 3.020.000 VNĐ. Đổi giá trị voucher làm quote cũ trả 409. Lần bị từ chối giữ 13 đơn, tồn 9 và 0 lượt dùng. Sau xác nhận, chỉ tạo đơn **#19** với địa chỉ đã lưu của Customer A. Tạm tính 460.000 VNĐ, giảm 10.000 VNĐ, phí 30.000 VNĐ, tổng 480.000 VNĐ, voucher version 5. Tồn biến thể 360 giảm 9 → 8. Order Success, Customer Detail, Admin Detail và lượt dùng 1/1 hiển thị đúng. Replay cùng checkout token trả #19, giữ 14 đơn, tồn 8, đúng 1 lượt.
- **Hủy và bảo toàn PASS.** Hủy qua Customer API, hủy lần hai trả 400 và tồn khôi phục 9. Snapshot không đổi, mã đã hết lượt vẫn bị từ chối trước khi Admin tắt mã. Giữ đúng một voucher đã tắt, một redemption và đơn #19 Cancelled. Cuối UAT có 28 bảng, 4 trigger, 8 tài khoản, 14 đơn và 18 dòng chi tiết. 13 đơn/17 dòng trước UAT, 5 tài khoản cũ, địa chỉ, tồn kho, catalog và thông số vợt khớp baseline. Chính sách giữ phí 30.000 VNĐ, ngưỡng 3.000.000 VNĐ, active, version 3. Chỉ có thay đổi xác thực hợp lệ trên UAT 210/212. Không còn reset token hợp lệ và trình duyệt UAT đã đăng xuất.
- Tái sử dụng **22/22 Backend**, **13/13 Frontend**, migration UP/DOWN/UP và build D.2–D.4. Admin có phân trang, chưa có tìm kiếm hoặc lọc toàn tập. Không sửa source. `git diff --check` đạt.

**D.5 PASS. Phase 7.3D PASS & CLOSED.** Dừng chờ nghiệm thu và Git Checkpoint 7.3C–D.
