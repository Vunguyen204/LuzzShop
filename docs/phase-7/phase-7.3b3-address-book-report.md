# Phase 7.3B.3 — Sổ địa chỉ

## B.3A — Đánh giá phạm vi

**SIMPLIFY (triển khai tinh giản).** Profile hiện lưu một địa chỉ trong `users.address`. Customer Checkout có thể dùng dữ liệu hồ sơ hoặc nhập tay, còn Guest nhập trực tiếp. Đơn hàng đã lưu tên, số điện thoại và địa chỉ giao hàng riêng. Cần bổ sung nhiều địa chỉ để khách chọn điểm nhận. Dữ liệu văn bản hiện có chưa đủ để xác định vùng tính phí cho 7.3C. Giá trị đồ án nằm ở quyền sở hữu, xử lý đồng thời và bảo toàn lịch sử. Chi phí được giới hạn ở một bảng, API và tích hợp Checkout. Theo [đối chiếu GVHD A2](phase-7.3.0-supervisor-feedback-verification-report.md), **TC-002 trên môi trường đích vẫn NOT RUN**.

## B.3B — Dữ liệu và Backend

**PASS trên MariaDB 11.5 cách ly.** Migration 012 UP tạo `user_addresses` với khóa chính `address_id`, khóa ngoại đến `users` có cascade riêng cho sổ địa chỉ, họ tên, số điện thoại, địa chỉ, trạng thái mặc định và thời điểm tạo/cập nhật. Index `(user_id, address_id)` phục vụ truy vấn theo chủ. Cột sinh nullable `default_user_id` và UNIQUE bảo đảm tối đa một mặc định. DOWN chỉ gỡ bảng mới.

- `GET/POST /api/me/addresses`, `PATCH/DELETE /api/me/addresses/:id` và `PUT /api/me/addresses/:id/default`. Middleware kiểm tra JWT và `session_version`, lấy chủ sở hữu từ phiên. ID không tồn tại và ID thuộc tài khoản khác cùng trả 404. Payload ghi chỉ nhận ba trường giao hàng. PATCH có thể sửa từng trường. Dùng chung kiểm tra tên, điện thoại và địa chỉ với Checkout.
- Giao dịch khóa dòng `users` trước khi đọc hoặc đổi sổ. Địa chỉ đầu tiên làm mặc định. Giới hạn năm địa chỉ, trả 409 khi đầy. Xóa địa chỉ mặc định chọn ID còn lại nhỏ nhất. Cho phép xóa địa chỉ cuối cùng. Cascade chỉ áp dụng khi tài khoản thực sự được phép xóa.
- `POST /api/orders` nhận `address_id` tùy chọn cho khách đã xác thực. Checkout lấy thông tin của địa chỉ thuộc chính chủ từ database và lưu bản chụp vào các trường đơn hàng hiện có. Payload không thể ghi đè ba trường đó. Luồng nhập tay vẫn hỗ trợ Customer và Guest. Checkout kiểm tra đơn đã tạo trước khi đọc địa chỉ, kể cả khi chờ khóa tồn kho. Replay của cùng chủ tiếp tục trả đơn cũ sau khi địa chỉ bị sửa hoặc xóa. Mã chống trùng đã dùng cho chủ khác trả 409.
- Giữ `users.address` và các trường đơn legacy. Không nhập dữ liệu cũ vào sổ, không tự lưu địa chỉ nhập tay và không đổi schema đơn hàng. Khóa tồn kho, A1, idempotency và rollback được giữ.

### Kiểm thử

- **14/14 PASS**, gồm 12 ca Checkout hiện có và hai ca tích hợp mới. Xác minh chính chủ, Guest và truy cập chéo tài khoản, input, thêm đồng thời và giới hạn năm, đổi mặc định đồng thời, xóa mặc định và địa chỉ cuối. MariaDB từ chối đặt hai mặc định.
- Xác minh Checkout dùng bản chụp từ database, từ chối địa chỉ sai chủ hoặc đã xóa, chặn Guest dùng `address_id`, giữ Checkout nhập tay, không đổi đơn/tồn khi bị từ chối và giữ lịch sử khi sửa/xóa địa chỉ. Hai yêu cầu đặt cùng mã chỉ tạo một đơn và trừ tồn một lần.
- Migration UP/DOWN giữ schema và dữ liệu cũ trong fixture, kể cả hồ sơ legacy thiếu số điện thoại. Kiểm tra cascade xuống sổ địa chỉ và khóa ngoại đơn hàng vẫn chặn xóa tài khoản có đơn.
- Node syntax check và `git diff --check` đạt.

Tệp chính gồm migration 012 UP/DOWN, `Backend/routes/addressRoutes.js`, `Backend/services/shippingRecipient.js`, `Backend/routes/orderRoutes.js`, `Backend/server.js` và suite `Backend/test/order.integration.test.js`.

Migration 012 chưa áp dụng lên database chính. Trạng thái đã xác minh ở B.3A là **24 bảng, 4 trigger**, đến migration 011. Chưa triển khai Frontend hoặc Shipping Fee. Dừng chờ duyệt B.3C.

## B.3C — Frontend và tích hợp Checkout

**PASS trên MariaDB cách ly.** Account Center có mục Sổ địa chỉ, danh sách, nhãn Mặc định, số địa chỉ trên giới hạn 5, thêm/sửa, đặt mặc định và hộp thoại xác nhận xóa. Sau khi ghi thành công, UI lấy lại danh sách từ API để hiển thị mặc định do Backend xác nhận. Lỗi lưu giữ dữ liệu form và yêu cầu lặp khi đang xử lý bị chặn.

Địa chỉ cũ trong Profile dùng nhãn “Địa chỉ hồ sơ”. Khi sổ trống, form thêm chỉ điền sẵn những dữ liệu hồ sơ hiện có. Khách xác nhận và lưu qua API. Checkout Customer lấy sổ từ API, ưu tiên mặc định, khóa trường người nhận ở chế độ dùng địa chỉ đã lưu và chỉ gửi `address_id`, ghi chú và giỏ hàng. Nhập tay giữ bản nháp riêng và chỉ dùng cho đơn hiện tại. Khi địa chỉ bị xóa, Checkout giữ giỏ, chặn gửi lại với lựa chọn lỗi và cho tải lại để khách chọn. Khi API sổ địa chỉ lỗi, nhập tay vẫn khả dụng. Guest không gọi API sổ địa chỉ.

### Kiểm thử

- **Chrome 1440px và 390px mô phỏng — PASS.** Chạy với Auth/Address/Order routes thật, MariaDB cách ly đã áp dụng migration 012 và tài khoản fixture. Kiểm tra sổ trống, legacy thiếu số điện thoại và focus khi validation lỗi, 503 giữ bản nháp, gửi lặp chỉ ghi một lần, đủ 5 địa chỉ khóa nút thêm, sửa/đổi mặc định, xóa mặc định và địa chỉ cuối, đổi tài khoản không lộ danh sách cũ.
- **Checkout trên cả hai viewport — PASS.** Mặc định, chọn địa chỉ khác, nhập tay rồi quay lại địa chỉ đã lưu, địa chỉ bị xóa trả lỗi và giữ giỏ, tải lại không tự đổi lựa chọn. Đối chiếu payload `address_id` và bản chụp địa chỉ trên đơn thật ở database cách ly. Xóa địa chỉ sau khi đặt vẫn giữ nguyên đơn cũ. API địa chỉ trả 503 vẫn cho nhập tay, tài khoản trống dùng hồ sơ cũ để điền sẵn và Guest tạo đơn với `user_id = NULL` mà không gọi API sổ địa chỉ.
- Không tràn ngang ở Profile và Checkout. Hit test tại tâm nút Đặt hàng ở 390px xác nhận nút vẫn nhận thao tác. Chưa kiểm tra trên thiết bị di động thật.
- **6/6 targeted Frontend PASS** cho Cart và xác nhận đơn. ESLint các tệp sửa, Vite build và `git diff --check` đều đạt. Tái sử dụng **14/14 PASS** của B.3B. Backend giữ nguyên trong B.3C.

Tệp UI thuộc `Frontend/src/api/addressBook.js`, `Frontend/src/pages/profilePage/` và `Frontend/src/pages/checkoutPage/`. Migration 012 chưa áp dụng lên database chính. TC-002 môi trường đích giữ **NOT RUN**. Dừng chờ phê duyệt B.3D.

## B.3D — Migration và nghiệm thu

**B.3D: PARTIAL. Đề xuất B.3 CONDITIONAL PASS & CLOSED.** Backup, restore, migration và smoke khách vãng lai trên database chính đạt. UAT xác thực trên database chính còn chờ B.5.

- **Preflight PASS.** Xác nhận `luzzshop` trên MariaDB 11.5.2 có 24 bảng, 4 trigger và chưa có `user_addresses`. Kiểm tra kiểu khóa `users.user_id`, trường legacy `users.address` và `session_version`. Backend cũ không lắng nghe, không có phiên khác hoặc giao dịch ghi tại các điểm kiểm tra. Tái sử dụng 14/14 Backend, 6/6 Frontend và Chrome B.3B/B.3C, gồm chính chủ, đồng thời, idempotency và UP/DOWN.
- **Backup/restore PASS.** Bản sao lưu mới (lưu trong hồ sơ local), 207.341 byte, SHA-256 `3525fc35e174b13849f2694b2f0b0abddcbf36b6bc59aa2396458e071e0e1d4a`. Phục hồi vào MariaDB tiến trình riêng trên loopback. DDL, số dòng, checksum và chữ ký trigger khớp nguồn. Diễn tập 012 UP trên bản phục hồi đạt.
- **Migration PASS.** Áp dụng 012 UP đúng một lần. Trước cập nhật chưa có bảng sổ địa chỉ. Sau cập nhật có **25 bảng, 4 trigger, 0 bản ghi địa chỉ**. DDL bảng mới khớp bản diễn tập, xác nhận khóa chính, khóa ngoại, cột sinh, CHECK, UNIQUE và chỉ mục. Không chạy DOWN trên database chính.
- **Bảo toàn dữ liệu PASS.** DDL, số dòng và checksum của toàn bộ 24 bảng cũ khớp trước/sau. Đối chiếu nội bộ dòng `users` xác nhận địa chỉ hồ sơ, mật khẩu băm, vai trò và phiên bản phiên giữ nguyên. Đơn hàng, tồn kho, Product Reviews và password reset được bảo toàn. Sau smoke vẫn có 5 tài khoản, 12 đơn, 0 địa chỉ trong sổ, 0 đánh giá và 0 token đặt lại.
- **Smoke PASS trong phạm vi khách vãng lai.** Backend và Frontend bản hiện tại được khởi động trên loopback, Mailpit dùng cấu hình sandbox local. API sổ địa chỉ trả 401 khi chưa đăng nhập. Truy cập Account Center chuyển khách chưa đăng nhập về Login. Chrome xác nhận Login, Quên mật khẩu, Product Detail và Reviews tải được, Checkout khách vãng lai đến trước bước tạo đơn, trang đầu Paddle Finder hiển thị. Giỏ hàng thử trong trình duyệt giữ nguyên qua Checkout và chuyển về Login. Không tạo đơn hoặc gửi email.
- **NOT RUN, chuyển B.5 — Account Security UAT.** Chưa có tài khoản kiểm thử được phép trên database chính để kiểm tra Sổ địa chỉ chính chủ, truy cập chéo, Customer Checkout dùng địa chỉ đã lưu hoặc đọc lại snapshot đơn trên môi trường đích. **TC-002 vẫn NOT RUN.** Bằng chứng MariaDB cách ly giữ nguyên, không thay cho UAT đích.

`git diff --check` đạt. Không sửa source. Dừng chờ duyệt B.4.
