# Phase 7.3B.1 — Đổi mật khẩu

**Kết luận BLOCKED, chờ duyệt phương án vô hiệu hóa phiên cũ.** Chưa mở chức năng đổi mật khẩu để tránh tình trạng mật khẩu đã đổi nhưng phiên cũ vẫn có thể truy cập tài khoản.

## Hiện trạng và phần có thể tái sử dụng

- Auth hiện có đăng ký và đăng nhập. Đăng ký yêu cầu mật khẩu có dữ liệu và băm bằng bcrypt cost 10; form yêu cầu nhập lại mật khẩu và so khớp. Chưa thấy quy tắc độ dài tối thiểu hoặc độ phức tạp tại các điểm này. Khi triển khai, giữ quy tắc hiện có, kiểm tra chuỗi hợp lệ và đề xuất giới hạn tối đa 72 **byte UTF-8** cho mật khẩu mới để tránh bcrypt bỏ qua phần vượt giới hạn. Không áp giới hạn mới hồi tố lên bước kiểm tra mật khẩu hiện tại. [Auth controller](../../Backend/controllers/authController.js) · [Auth form](../../Frontend/src/pages/AuthForm.jsx)
- Có thể dùng middleware `authenticate`, danh tính `req.user.user_id`, bcrypt và mẫu form tài khoản để thêm endpoint đổi mật khẩu dành cho chủ tài khoản. Đề xuất kiểm tra mật khẩu hiện tại, so sánh mật khẩu mới với hash hiện tại, băm mật khẩu mới và cập nhật có điều kiện theo hash hoặc phiên bản đã đọc để tránh hai lần đổi đồng thời ghi đè nhau. Giới hạn đề xuất là năm yêu cầu mỗi tài khoản trong 15 phút, trả 429 khi vượt. [Middleware xác thực](../../Backend/middleware/authMiddleware.js) · [Trang hồ sơ](../../Frontend/src/pages/profilePage/index.jsx)

## Vì sao phiên cũ cần thay đổi

JWT hiện mang ID, email và vai trò, hết hạn sau bảy ngày. Middleware kiểm tra chữ ký và sự tồn tại của người dùng, đồng thời đọc vai trò hiện hành. Không có dữ liệu phiên gắn với lần đổi mật khẩu. Vì vậy, thay hash chỉ làm đổi thông tin đăng nhập. Theo logic hiện có, token cũ vẫn có thể được chấp nhận tới khi hết hạn. Đăng xuất trên giao diện chỉ xóa thông tin phiên khỏi trình duyệt đang dùng. Kết luận này dựa trên đọc code, chưa kiểm thử token trên MariaDB. [Phát hành JWT](../../Backend/controllers/authController.js#L84) · [Xác minh JWT](../../Backend/middleware/authMiddleware.js#L24) · [Đăng xuất](../../Frontend/src/components/header/signOut.js)

## Phương án tối thiểu chờ duyệt

Thêm `users.session_version` mặc định 0. Phát hành JWT kèm phiên bản hiện hành và kiểm tra khớp trong middleware dùng chung. Token cũ thiếu claim được xem là phiên bản 0 để tài khoản chưa đổi mật khẩu tiếp tục dùng phiên hiện có. Cập nhật hash và tăng phiên bản trong cùng câu lệnh khi đổi mật khẩu thành công. Mọi token trước đó của riêng tài khoản sẽ bị từ chối ở yêu cầu xác thực kế tiếp. Giao diện xóa phiên hiện tại và mời đăng nhập lại. Thay đổi này cần migration và cập nhật chính sách JWT, nên chờ phê duyệt.

Sau phê duyệt, xác minh trên MariaDB cách ly các trường hợp xác thực, mật khẩu sai hoặc trùng, đăng nhập bằng mật khẩu mới, từ chối truy cập chéo tài khoản, đổi đồng thời, giới hạn yêu cầu, token cũ bị từ chối và token mới hợp lệ. Kiểm tra form, lỗi theo trường, chống gửi lặp và chuyển đăng nhập tại 390px và 1440px.

## Tệp thay đổi và kiểm tra

Chỉ tạo báo cáo này. `git diff --check` đạt. Chưa sửa source, tạo migration, ghi database hoặc chạy kiểm thử chức năng. Dừng chờ phê duyệt phương án phiên của 7.3B.1 trước khi triển khai tiếp.

## 7.3B.1R — Kết quả triển khai sau phê duyệt

**PASS trên MariaDB cách ly.** Migration 010 UP thêm `users.session_version INT UNSIGNED NOT NULL DEFAULT 0`. DOWN chỉ bỏ cột này. Kiểm thử UP/DOWN so sánh DDL và dữ liệu tài khoản trước và sau.

Login là điểm phát hành JWT của ứng dụng trong phạm vi rà soát. JWT mới mang phiên bản lấy cùng bản ghi với password hash và giữ thời hạn 7 ngày. Middleware xác thực bắt buộc và tùy chọn đọc phiên bản trong chính truy vấn tài khoản đang dùng để kiểm tra quyền. Token thiếu claim, sai kiểu hoặc không khớp bị trả 401. Route tùy chọn chỉ cho phép khách vãng lai khi không có Authorization. Lỗi truy vấn trả 500 và chặn xử lý bằng danh tính yêu cầu.

Endpoint `PATCH /api/auth/password` lấy ID và phiên bản từ middleware, kiểm bcrypt với mật khẩu hiện tại, rồi cập nhật hash cost 10 và tăng phiên bản bằng một lệnh UPDATE có điều kiện theo phiên bản đã xác thực. Chỉ một yêu cầu dựa trên cùng phiên bản có thể cập nhật. Token ký từ bản đọc tài khoản trước khi cập nhật mang phiên bản cũ, kể cả khi thao tác ký hoàn tất sau cập nhật. Mật khẩu mới cần có nội dung sau khi trim, được băm nguyên giá trị nhập và tối đa 72 byte UTF-8. Request đổi mật khẩu giới hạn 5 lượt mỗi tài khoản trong 15 phút ở từng tiến trình. Endpoint không trả hash, JWT hoặc lỗi SQL.

Form đặt trong Tài khoản → Đổi mật khẩu, có hiện/ẩn từng trường và chống gửi lặp. Sau thành công, chỉ xóa thông tin xác thực, hiện thông báo ở Login và giữ giỏ hàng. Trong UAT, chuyển route bằng state gặp trường hợp thông báo bị mất khi hồ sơ chuyển về trạng thái chưa đăng nhập. Luồng cuối dùng thông báo dùng một lần trong phiên trình duyệt và tải lại trang Login.

### Kiểm thử

- **11/11** kiểm thử Backend có trọng tâm, gồm đổi mật khẩu, Admin Account Protection, Category Error Sanitization, Category/Brand, Product Detail và Reviews. Ca đổi mật khẩu xác minh token lỗi bị từ chối, quyền hiện hành, sai mật khẩu, dữ liệu lỗi, sửa chéo tài khoản, hai yêu cầu đồng thời chỉ một thành công, lỗi ghi không đổi hash hoặc phiên bản, mật khẩu cũ không đăng nhập được, nhiều token cũ bị từ chối, token mới hợp lệ, 429 và lỗi database không bỏ qua xác thực.
- **Checkout 12/12**, gồm Guest, Customer, Admin, idempotency và hotfix A1. **Paddle Specs/Finder 11/11** với Advisor được tắt trong tiến trình test theo fixture. Lượt đầu kế thừa cờ Advisor local nên một assertion Advisor-disabled thất bại. Lượt kiểm tra cuối đặt cờ rõ ràng trong môi trường cách ly.
- **Chrome 390px mô phỏng và 1440px** với route Auth thật trên MariaDB cách ly. Kiểm tra không tràn ngang trên form, hiện/ẩn, lỗi xác nhận, lỗi mật khẩu hiện tại, chuyển Login với thông báo thành công, xóa phiên cũ và giữ giỏ hàng.
- ESLint tệp frontend thay đổi, kiểm tra cú pháp Backend và `git diff --check` đạt.

### Tệp thay đổi và kích hoạt

- Migration `Database/migrations/010_add_user_session_version.{up,down}.sql`.
- Backend `controllers/authController.js`, `controllers/changePasswordController.js`, `routes/authRoutes.js`, `middleware/authMiddleware.js`, suite `test/changePassword.integration.test.js` và fixture JWT/schema Admin, Category, Menu, Checkout, Paddle Specs, Taxonomy, Product Detail và Reviews.
- Frontend `api/authApi.js`, `components/header/signOut.js`, `config/accountPaths.js`, `pages/AuthForm.jsx`, `pages/loginPage/index.jsx`, `pages/profilePage/{index.jsx,AccountSidebar.jsx,ChangePassword.jsx,style.scss}` và báo cáo này.

**Sẵn sàng đề nghị phê duyệt migration 010.** Chưa áp dụng lên database chính. Kích hoạt Backend mới cần phối hợp với migration vì truy vấn xác thực phụ thuộc cột mới. JWT phát hành trước khi kích hoạt không có claim và sẽ bị từ chối, nên người dùng đang đăng nhập cần đăng nhập lại. Bộ giới hạn tần suất nằm trong bộ nhớ tiến trình. Giữ nguyên Product Reviews, migration 009 và hotfix A1/A5.

Dừng chờ phê duyệt trước khi áp dụng migration 010 hoặc chuyển Phase 7.3B.2.

## 7.3B.1M — Migration và kích hoạt database chính local

**Kết luận PARTIAL.** Sao lưu, phục hồi, migration 010, đối chiếu dữ liệu và khởi động Backend đạt. Smoke đăng nhập thật và xác nhận quyền Customer/Admin trên database chính còn thiếu vì chưa có tài khoản được phép sử dụng.

### Preflight, sao lưu và phục hồi

- Đích khớp cấu hình Backend local `luzzshop`, MariaDB 11.5.2. Trước cập nhật có 23 bảng, 4 trigger, 5 tài khoản, 12 đơn hàng và 16 dòng chi tiết đơn. `users.session_version` chưa tồn tại. DDL `product_reviews` khớp bằng chứng migration 009. Tái sử dụng kiểm thử 010 UP/DOWN của B.1R.
- Backend không lắng nghe ở cổng cấu hình trước sao lưu. Tại cổng kiểm tra ngay trước khi cập nhật, không có kết nối SQL khác hoặc giao dịch đang mở. Event scheduler tắt. Bật chế độ chỉ đọc tạm thời trong cửa sổ cập nhật, rồi khôi phục thiết lập ban đầu.
- Công cụ sao lưu của dự án tạo bản mới (lưu trong hồ sơ local), 206.066 byte, SHA-256 `ec2ec6d8dcc5a033d1d3ae88ffbcf78a2c9e47f173941b36ae1a96bc8728ba10`.
- Phục hồi trên tiến trình MariaDB cách ly trước khi cập nhật database chính. DDL, số dòng, dữ liệu và chữ ký trigger trùng nguồn. Chạy thử 010 UP trên bản phục hồi thành công.

### Áp dụng và đối chiếu trước/sau

- Áp dụng 010 UP đúng một lần. `users.session_version` là `INT UNSIGNED NOT NULL DEFAULT 0`. Cả 5 tài khoản có phiên bản 0. Bảng users sau cập nhật có DDL trùng bản chạy thử.
- Đối chiếu DDL cũ và dữ liệu của toàn bộ 8 cột cũ theo thứ tự khóa chính bằng digest nội bộ. Số tài khoản, password hash, vai trò và thông tin tài khoản đều giữ nguyên. Các bảng còn lại giữ DDL, số dòng và checksum, gồm `product_reviews`. Sau cập nhật có 23 bảng, 4 trigger và 0 đánh giá.
- Không chạy DOWN hoặc phục hồi đè database chính. Không thay đổi mã nguồn trong B.1M. `git diff --check` đạt.

### Kích hoạt và smoke

- Backend mới đã khởi động và trả HTTP 200 ở health endpoint local. Dùng JWT kiểm thử có chữ ký hợp lệ với định dạng cũ nhưng không gắn tài khoản thật. Route xác thực bắt buộc và route Checkout xác thực tùy chọn đều trả 401 `SESSION_REAUTH_REQUIRED`. Yêu cầu Checkout bị từ chối tại middleware trước khi tạo đơn.
- Chrome kiểm tra Product Detail, danh sách đánh giá rỗng, Checkout khách vãng lai và trang giới thiệu Paddle Finder. Không gửi đơn hoặc yêu cầu tư vấn. Khi một yêu cầu với phiên không hợp lệ nhận 401, trình duyệt chuyển sang Login, xóa phiên và giữ dòng giỏ đã thêm cục bộ.
- Chưa có tài khoản được phép để smoke đăng nhập lại bằng thông tin hiện tại trên database chính, xem claim JWT mới, xác nhận quyền Customer/Admin hoặc mở form đổi mật khẩu sau đăng nhập. Các luồng này đã đạt trên MariaDB cách ly ở B.1R. Không tạo tài khoản hoặc đổi mật khẩu trên database chính.

JWT phát hành trước khi kích hoạt thiếu phiên bản sẽ bị từ chối ở yêu cầu xác thực kế tiếp. Người dùng cần đăng nhập lại. Giữ Backend chạy local. Dừng chờ phê duyệt trước Phase 7.3B.2.
