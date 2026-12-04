# Phase 7.2I.6R — Admin Account Protection Fix

**Kết luận I.6R và toàn nhóm I.6: PASS.** Các điều kiện còn mở của I.6 đã được kiểm tra qua route và middleware thật trên MariaDB cô lập.

## Nguyên nhân và bản vá

- PUT vai trò và DELETE trước đây chỉ kiểm tra Admin ở middleware, rồi ghi trực tiếp theo ID đích. Hai route thiếu chốt tự hạ quyền, tự xóa và giữ ít nhất một Admin. PUT vai trò cũng chưa kiểm tra ID vai trò theo danh mục `roles`.
- Middleware hiện có xác thực JWT và đọc quyền trong DB. Bản vá lấy người thực hiện từ `req.user.user_id`, rồi kiểm tra lại quyền DB trong cùng transaction với thao tác quản trị. Điều này bao gồm sửa hồ sơ người khác. Sửa hồ sơ chỉ ghi tên, điện thoại và địa chỉ; gửi kèm vai trò không đổi quyền. Route đổi vai trò yêu cầu ID hợp lệ; gửi lại vai trò hiện có là thao tác không ghi.
- Các thao tác quản trị khóa hàng vai trò Admin trong `roles` bằng `FOR UPDATE` trước khi đọc khóa người thực hiện và đích. Kiểm tra số Admin còn lại và thao tác ghi dùng cùng kết nối và transaction. Yêu cầu đến sau phải đọc lại quyền sau khi yêu cầu trước commit. Lỗi rollback trước khi trả phản hồi.
- Giữ khóa ngoại `RESTRICT` hiện có của đơn hàng và trả 409 khi bị ràng buộc. Route xóa cũng kiểm tra lịch sử tư vấn trước khi xóa để tránh kích hoạt `CASCADE` hiện có. Khóa hàng người dùng bảo vệ kiểm tra này trước thao tác chèn bản ghi con đồng thời.

## Kiểm thử

- **5/5 PASS** theo Node test, gồm suite tích hợp và bốn nhóm ca. Guest nhận 401, Customer và JWT có claim Admin cũ nhận 403. Admin duy nhất không thể tự xóa hoặc tự hạ quyền; actor ID trong body không ảnh hưởng quyết định.
- MariaDB xác nhận cả hai yêu cầu quản trị đồng thời đã qua middleware và đang chờ cùng khóa trước khi thả khóa. Một yêu cầu nhận 200, yêu cầu còn lại nhận 403 khi đọc lại actor. Sau hai yêu cầu chỉ còn đúng một Admin. Admin còn lại tiếp tục được bảo vệ.
- Vai trò thiếu hoặc không hợp lệ trả 400 và giữ dữ liệu. Cập nhật hồ sơ hợp lệ giữ vai trò. PUT gây lỗi SQL giữ nguyên toàn bộ hàng. Đổi vai trò hợp lệ và xóa Customer không vướng ràng buộc vẫn hoạt động.
- DELETE với đơn hàng hoặc lịch sử tư vấn trả 409. Đối chiếu SQL sau thao tác xác nhận tài khoản, đơn hàng và lịch sử còn nguyên.
- Frontend giữ nguyên, tái sử dụng UAT, ESLint và build I.6. `git diff --check` đạt. Database chính chỉ được đọc metadata schema, mọi thao tác ghi chạy trên MariaDB 11.5 loopback với schema fixture. Tiến trình và dữ liệu fixture đã được dọn.

## Tệp và giới hạn

- `Backend/routes/userRoutes.js`
- `Backend/test/adminAccountProtection.integration.test.js`

Không cần migration. Bản vá dùng InnoDB và bảng lịch sử tư vấn đã có trong schema hiện hành. Chốt đồng thời áp dụng cho các route quản trị đã sửa. Thao tác SQL trực tiếp ngoài ứng dụng nằm ngoài cơ chế này.
