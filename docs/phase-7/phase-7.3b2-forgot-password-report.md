# Phase 7.3B.2A — Đánh giá khả thi Quên mật khẩu

**Khuyến nghị IMPLEMENT.** Dùng liên kết đặt lại qua SMTP sandbox Mailpit local cho đồ án. Giai đoạn này chỉ rà soát và đề xuất thiết kế.

## Hiện trạng và điều kiện dữ liệu

- Metadata chỉ đọc trên `luzzshop` xác nhận `users.user_id` là khóa chính `INT`, `email` là `VARCHAR(100) NOT NULL` có UNIQUE với collation không phân biệt hoa thường, và `session_version` là `INT UNSIGNED NOT NULL`. Tra cứu bằng email của tài khoản, chuẩn hóa khoảng trắng đầu cuối và dùng nhất quán với phép so sánh trong database. Tính duy nhất của email chưa xác nhận người dùng có quyền truy cập hộp thư.
- Tái sử dụng bcrypt cost 10 và chính sách B.1R cho mật khẩu mới, gồm tối đa 72 byte UTF-8 và giữ nguyên giá trị nhập khi băm. Tăng `session_version` để thu hồi JWT cũ qua middleware hiện có. Có thể dùng chung bố cục xác thực và bổ sung liên kết “Quên mật khẩu?” ở Login. [Xử lý đổi mật khẩu](../../Backend/controllers/changePasswordController.js) · [Middleware](../../Backend/middleware/authMiddleware.js) · [Login](../../Frontend/src/pages/loginPage/index.jsx)
- Trong các tệp Backend liên quan, chưa thấy mailer hoặc dependency SMTP. Kiểm tra cấu hình Backend local chỉ đếm tên biến và thấy 0 khóa có tiền tố SMTP/MAIL/EMAIL. Không in giá trị cấu hình.
- B.1 được chấp nhận **CONDITIONAL PASS & CLOSED** cho phạm vi triển khai. B.1M giữ **PARTIAL**. Đăng nhập lại, JWT mới, quyền Customer/Admin và form đổi mật khẩu trên database chính vẫn **NOT RUN**, chuyển sang B.5.

## Phương án gửi

| Phương án | Môi trường và khả năng trình diễn |
| --- | --- |
| Mailpit local — đề xuất | Chạy bằng binary local hoặc container, dùng SMTP và hộp thư xem trên cùng máy. Không cần tài khoản hoặc mật khẩu email cá nhân, không cần gói dịch vụ trả phí. Máy có Docker CLI. Chưa xác minh daemon hoặc cài Mailpit. |
| SMTP sandbox bên ngoài | Cần mạng, tài khoản riêng và thông tin xác thực SMTP. Hạn mức, chi phí và khả năng truy cập phụ thuộc nhà cung cấp. Chỉ xem xét nếu môi trường demo không chạy được Mailpit. |
| Tích hợp email hiện có | Chưa có mailer trong phạm vi rà soát để tái sử dụng. Sau phê duyệt, dùng một SMTP client cho Backend, cấu hình host/port và URL ứng dụng tin cậy. Demo chỉ gửi đến sandbox với tài khoản fixture. |

## Thiết kế tối thiểu

- **Migration 011 đề xuất:** bảng `password_reset_tokens` có khóa chính, khóa ngoại `user_id`, `token_hash BINARY(32) UNIQUE`, `session_version` tại lúc cấp, `created_at`, `expires_at` và `consumed_at`. Dùng chỉ mục theo người dùng và trạng thái dùng, thêm chỉ mục theo hạn nếu cần dọn dữ liệu. Khóa ngoại có thể cascade riêng các token khi tài khoản được xóa hợp lệ. Bảng lưu hash SHA-256 của token, không lưu token gốc. Đề xuất **20 phút**, chờ duyệt.
- **`POST /api/auth/forgot-password`:** nhận email. Giới hạn theo IP và khóa email chuẩn hóa cho cả email tồn tại và không tồn tại. Trả cùng HTTP 202 và nội dung trung tính cho yêu cầu hợp lệ. Đưa xử lý tra cứu và gửi vào hàng đợi có giới hạn trong tiến trình để thời gian SMTP không tác động trực tiếp tới phản hồi. Nếu có tài khoản, sinh 32 byte từ `crypto.randomBytes`, vô hiệu hóa token chưa dùng đã cấp trước đó và gửi liên kết mới qua sandbox. Lỗi gửi chỉ ghi nhận loại lỗi ở nội bộ, không log email đầy đủ, token hoặc liên kết.
- **`POST /api/auth/reset-password`:** nhận token và mật khẩu mới trong JSON. Kiểm định dạng token, mật khẩu và rate limit trước thao tác tốn tài nguyên. Trong giao dịch, khóa hàng `users` trước rồi khóa và kiểm lại token còn hạn, chưa dùng và có phiên bản khớp. Cập nhật hash, tăng `session_version`, đánh dấu token đã dùng và vô hiệu hóa token còn lại trong cùng giao dịch. Luồng phát hành dùng cùng thứ tự khóa. Vì thế, hai yêu cầu dùng cùng token không thể cùng thành công. Lần đổi mật khẩu B.1 cũng khiến token reset cũ mất hiệu lực do phiên bản không còn khớp. Trả cùng lỗi cho token sai, hết hạn hoặc đã dùng.
- **Frontend:** thêm `/forgot-password` và `/reset-password`. Dựng liên kết từ URL ứng dụng được cấu hình và kiểm tra, bỏ qua Host header. Ưu tiên đặt token trong fragment của liên kết, đọc một lần rồi xóa fragment khỏi thanh địa chỉ. Không lưu token trong localStorage hoặc chuyển vào analytics. Nút gửi form có trạng thái đang xử lý. Khi đặt lại thành công, mời đăng nhập lại và giữ giỏ hàng.

## Rủi ro và phạm vi kiểm thử đề xuất

- Kiểm tra mã, nội dung và thời gian phản hồi cho email tồn tại/không tồn tại, giới hạn IP/email, bão gửi thư và mất SMTP. Xác nhận không lộ token trong phản hồi, log hoặc URL do Host header cung cấp. Hàng đợi trong tiến trình phù hợp demo một instance và có thể mất yêu cầu khi tiến trình dừng.
- Dùng MariaDB cách ly kiểm thử 011 UP/DOWN, token hết hạn, token mới làm token trước mất hiệu lực, mật khẩu đổi giữa lúc cấp và lúc dùng token, hai yêu cầu xác nhận đồng thời, rollback khi ghi lỗi và JWT cũ bị thu hồi. Kiểm tra đăng nhập lại bằng mật khẩu mới, vai trò và dữ liệu tài khoản giữ nguyên.
- UAT với hộp thư Mailpit local và tài khoản fixture. Kiểm tra cả hai form, thông báo trung tính, liên kết hỏng hoặc hết hạn và luồng trở về Login. Chưa cài dependency, gửi email hoặc chạy kiểm thử trong B.2A.

Dừng chờ phê duyệt thiết kế, thời hạn 20 phút và phương án SMTP sandbox trước khi triển khai.

## Phase 7.3B.2B — Kiểm tra điều kiện khởi chạy Mailpit

**Kết luận PARTIAL. Triển khai bị chặn tại bước thiết lập Mailpit.**

- Docker CLI có sẵn. `docker info` không kết nối được daemon. Windows báo dịch vụ Docker ở trạng thái Stopped, không có tiến trình Docker Desktop hoặc Docker Backend và không thấy named pipe của engine. CLI cũng báo không đọc được cấu hình Docker của người dùng.
- Không phát hiện listener ở cổng 1025 hoặc 8025 tại thời điểm kiểm tra. Mailpit chưa chạy, chưa có phiên bản được sử dụng và chưa xác minh nhận thư thử.
- Phương án thay thế chờ duyệt là dùng bản Mailpit standalone chính thức cho Windows, ghim phiên bản, chạy local với SMTP tại `127.0.0.1:1025` và Web UI tại `127.0.0.1:8025`. Dừng tiến trình Mailpit sau demo. Giữ chuyển tiếp email tắt và chỉ dùng địa chỉ thử nghiệm. Kiểm tra lại cổng và xác nhận nhận thư trong hộp thư sandbox trước khi tiếp tục.
- Migration 011, API yêu cầu và xác nhận đặt lại, cấu hình mẫu và kiểm thử bảo mật **NOT RUN**. Thiết kế đã duyệt gồm token ngẫu nhiên 32 byte, lưu SHA-256, hạn 20 phút, dùng một lần và thu hồi JWT qua `session_version`. Chưa bổ sung dependency, sửa source, thay đổi database hoặc gửi email.

Dừng chờ duyệt Mailpit standalone.

## Phase 7.3B.2B — Mailpit standalone và Backend

**PASS trên MariaDB cách ly.** Mailpit standalone Windows amd64 **v1.34.1** đã được tải từ [bản phát hành chính thức](https://github.com/axllent/mailpit/releases/tag/v1.34.1) vào thư mục công cụ local. Đã gửi thư thử tới địa chỉ `example.test` và xác minh Mailpit nhận được. Hai listener đều bind đúng loopback. Tiến trình hiện chạy để phục vụ bước kiểm thử tiếp theo. Không cấu hình relay, Windows Service hoặc PATH hệ thống.

Để chạy demo trong PowerShell, dùng lệnh dưới đây trong một terminal sạch các biến cấu hình `MP_*`. Nhấn Ctrl+C ở terminal đó để dừng. Nếu đang dùng tiến trình chạy ẩn, xác nhận PID đang lắng nghe hai cổng là Mailpit trước khi dừng đúng tiến trình.

```powershell
& './mailpit.exe' --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025 --smtp-disable-rdns
```

### Migration, API và cấu hình

- Migration 011 UP/DOWN quản lý bảng `password_reset_tokens`. Bảng có khóa ngoại `users`, khóa duy nhất cho digest SHA-256 và chỉ mục theo người dùng, trạng thái và hạn. Token sinh từ 32 byte ngẫu nhiên, hết hạn sau 20 phút, được gửi dưới dạng fragment trong liên kết từ URL Frontend đã cấu hình.
- `POST /api/auth/forgot-password` nhận email, trả cùng mã 202 và thông báo cho email tồn tại hoặc không tồn tại. Hàng đợi trong tiến trình tách tra cứu và gửi khỏi phản hồi HTTP. Phát hành khóa tài khoản, vô hiệu hóa token cũ và ghi digest mới. Nếu SMTP từ chối, transaction rollback và token trước đó vẫn dùng được nếu còn hạn.
- `POST /api/auth/reset-password` nhận token và `new_password`. Khóa tài khoản trước rồi kiểm lại token và phiên bản phiên. Cập nhật hash bcrypt, tăng `session_version` và tiêu thụ các token trong cùng transaction. Token đã dùng, hết hạn hoặc phát hành trước lần đổi mật khẩu B.1 đều bị từ chối. API không cấp JWT và không trả token đặt lại.
- `Backend/.env.example` có cờ tắt mặc định, địa chỉ SMTP loopback, URL Frontend local và địa chỉ gửi sandbox. Backend từ chối cấu hình sandbox khi `NODE_ENV=production`. Dependency duy nhất bổ sung là `nodemailer@10.6.3` và lockfile liên quan.

### Tệp và kiểm thử

- Tệp chính gồm `Database/migrations/011_create_password_reset_tokens.{up,down}.sql`, `Backend/controllers/passwordResetController.js`, `Backend/services/passwordResetService.js`, `Backend/routes/authRoutes.js`, `Backend/server.js`, `Backend/.env.example`, manifest/lockfile Backend và `Backend/test/passwordReset.integration.test.js`.
- MariaDB cách ly và Mailpit thật: **2/2 PASS**, gồm kiểm thử tích hợp reset và hồi quy đổi mật khẩu B.1. Xác minh UP/DOWN bảo toàn schema và dữ liệu tài khoản, email không tồn tại nhận cùng phản hồi, inbox nhận liên kết, database chỉ lưu digest, hạn 20 phút, gửi đồng thời vô hiệu hóa token cũ, từ chối token sai/hết hạn/đã dùng, giới hạn IP/email, lỗi SMTP không lộ tài khoản, không đổi tài khoản khác.
- Xác minh hai yêu cầu dùng cùng token chỉ một lần thành công, lỗi tiêu thụ token rollback cả hash và phiên bản, mật khẩu cũ không còn đăng nhập được, mật khẩu mới đăng nhập được và JWT cũ bị từ chối. Kiểm tra cú pháp Backend và `git diff --check` đạt.

Hàng đợi và hạn mức nằm trong bộ nhớ của một tiến trình. Nếu tiến trình dừng, yêu cầu còn chờ có thể mất và người dùng cần yêu cầu lại. SMTP đã thử qua Mailpit local. Chưa gửi email thật, chưa triển khai Frontend và chưa áp dụng 011 lên database chính. Dừng chờ duyệt B.2C.

## Phase 7.3B.2C — Frontend & UAT

**PASS trên MariaDB cách ly.** Login có liên kết Quên mật khẩu. Hai trang phục hồi toàn bộ dùng bố cục, trường nhập và thông báo xác thực Premium Forest. Form gửi yêu cầu có phản hồi trung tính, chống gửi lặp và báo lỗi theo trường. Form đặt lại có xác nhận, hiện/ẩn mật khẩu và kiểm tra tối đa 72 byte UTF-8 theo B.1. Sau thành công, người dùng trở về Login và tự đăng nhập lại. Giỏ hàng được giữ.

| Kiểm thử | Kết quả |
| --- | --- |
| Luồng Login → Quên mật khẩu → nhận đúng một thư qua Mailpit v1.34.1 → mở liên kết → đặt lại → Login | **PASS** trên Chrome 390px mô phỏng và 1440px, với Auth API thật và hai tài khoản fixture trong MariaDB cách ly có migration 010/011. Nhấp gửi lặp chỉ tạo một yêu cầu mỗi bước. |
| Token đã dùng, mật khẩu cũ, JWT cũ và đăng nhập mới | **PASS**. Phát lại token nhận 400, mật khẩu cũ nhận 400, JWT cũ nhận 401. Đăng nhập bằng mật khẩu mới trên UI thành công và JWT mới gọi được route bảo vệ. Giỏ hàng giữ nguyên. |
| Giao diện và an toàn liên kết | **PASS**. Không tràn ngang ở hai viewport. Focus theo trường lỗi, hiện/ẩn mật khẩu, Tab và Shift+Tab có chỉ dấu focus, trạng thái lưu được quan sát. Fragment được xóa trước khi router khởi tạo. Token không xuất hiện trong Web Storage hay query string. Yêu cầu reset từ trình duyệt không gửi Referer. Không lưu token vào báo cáo. |
| Bằng chứng B.2B | **PASS tái sử dụng** cho hết hạn, token sai, đồng thời, token phát hành trước lần đổi mật khẩu B.1, phản hồi trung tính, lỗi SMTP và rollback. Backend giữ nguyên trong B.2C. |
| Kiểm tra kỹ thuật | **PASS**. ESLint tệp JS/JSX thay đổi, Vite build và `git diff --check` đạt. Lần gọi build ban đầu truyền sai đối số, sau đó chạy trực tiếp Vite và build thành công. |
| Phạm vi ngoài môi trường UAT | **NOT RUN** trên database chính, thiết bị di động thật và viewport 768px. Quét log bên ngoài ứng dụng cũng **NOT RUN**. Không có ca nghiệm thu cuối ở trạng thái **FAIL**. |

Tệp thay đổi thuộc Frontend: API Auth, cấu hình đường dẫn tài khoản và bộ đọc fragment, entrypoint, định tuyến và UserLayout, AuthForm, Login, hai trang phục hồi dùng chung và SCSS xác thực. Migration 011 vẫn chưa áp dụng lên database chính. Dừng trước Phase 7.3B.2D — Database Migration & Activation.

## Phase 7.3B.2D — Database Migration & Activation

**PARTIAL.** Sao lưu, phục hồi, migration 011, kích hoạt sandbox và smoke cơ bản trên database chính local đều đạt. Luồng gửi thư, đặt lại mật khẩu, đăng nhập lại và thu hồi JWT trên database chính **NOT RUN**, chuyển sang B.5 vì chưa có tài khoản kiểm thử được cấp phép.

- **Preflight PASS.** Xác nhận đích là `luzzshop` trên MariaDB local 11.5.2 với 23 bảng, 4 trigger, bảng Reviews và cột `users.session_version` theo thiết kế. Bảng reset chưa tồn tại. Bằng chứng B.2B bao phủ UP/DOWN, token sai/hết hạn, đồng thời, rate limit, lỗi SMTP, rollback và token phát hành trước khi đổi mật khẩu B.1. B.2C bao phủ luồng trình duyệt trên MariaDB cách ly. Không cần chạy lại các ca đó.
- **Backup và restore PASS.** Dừng Backend cũ và xác nhận các kết nối của nó đã đóng. Bản sao lưu mới tại (lưu trong hồ sơ local) có 206.133 byte, SHA-256 `4c2700264aba37bdaf4064be3bbf3d554c487dc6e3373d64b12bd20cfd430ce4`. Khôi phục trên tiến trình MariaDB dùng cổng riêng. DDL, số dòng, checksum và chữ ký trigger khớp nguồn. Diễn tập 011 trên bản phục hồi đạt.
- **Migration PASS.** Áp dụng đúng một lần sau khi xác nhận không có phiên khác hoặc giao dịch đang ghi và bật chỉ đọc tạm thời. Khôi phục cài đặt chỉ đọc ban đầu sau khi đối chiếu. Sau migration có **24 bảng, 4 trigger, 0 token**. DDL bảng mới khớp bản diễn tập, gồm khóa chính, khóa ngoại đến `users`, chỉ mục người dùng/hạn dùng và UNIQUE trên digest. DDL, số dòng và checksum của 23 bảng cũ giữ nguyên. Digest nội bộ của các dòng `users` xác nhận mật khẩu băm, vai trò, phiên bản và thông tin của 5 tài khoản được bảo toàn. Reviews vẫn có 0 đánh giá.
- **Activation PASS.** Backend mới trả 200 tại `127.0.0.1:5000`, Frontend chạy tại `127.0.0.1:5173`. Cờ sandbox, URL Frontend và SMTP loopback được thiết lập cho tiến trình Backend mới. Mailpit v1.34.1 giữ SMTP `127.0.0.1:1025` và Web UI `127.0.0.1:8025`, không bật relay. Cấu hình kích hoạt chỉ tồn tại trong tiến trình hiện tại. Khởi động lại cần truyền lại các biến `PASSWORD_RESET_*` theo mẫu và giữ listener loopback.
- **Smoke PASS.** Hai API trả 400 với payload thiếu dữ liệu mà không phát hành token. Chrome thấy liên kết Quên mật khẩu ở Login, mở form và thấy cảnh báo an toàn khi trang reset thiếu token. Product Detail và Reviews tải đúng, Mua ngay mở Checkout khách vãng lai trước bước tạo đơn, và trang đầu Paddle Finder có CTA. Chưa gửi yêu cầu tạo kết quả Finder. Sau smoke, database vẫn có **0 token, 12 đơn, 5 tài khoản**.
- **NOT RUN, chuyển B.5.** Gửi thư và đặt lại mật khẩu với tài khoản được phép trên database chính, xác minh token dùng một lần, đăng nhập bằng mật khẩu mới và JWT cũ bị thu hồi trên database chính. Không gửi email thật, tạo tài khoản hay đổi mật khẩu trong lần smoke này. Không chạy DOWN hoặc restore đè vào database chính. `git diff --check` đạt.

Bước tiếp theo là **Intermediate Git Checkpoint Assessment** (đánh giá mốc lưu mã nguồn trung gian) trước Phase 7.3B.3. Dừng chờ phê duyệt.
