# Phase 7.2G.1 — Login & Register Redesign

## Thay đổi

- Hai trang dùng chung AuthLayout Premium Forest, rộng tối đa 1080px và chia 50:50 trên desktop. G.1R thu gọn khoảng đệm dọc và dùng SVG riêng gồm hai vợt Pickleball và một quả bóng. Mobile ưu tiên form.
- Giữ nhãn, icon outline, autocomplete, lỗi cạnh trường và nút hiện mật khẩu độc lập. Bổ sung năm placeholder và bỏ helper mật khẩu lặp với dấu bắt buộc. Backend hiện yêu cầu họ tên, email và mật khẩu. Số điện thoại vẫn tùy chọn và Backend hiện chưa lưu trường này từ request đăng ký.
- Mini Header dùng logo hiện có và liên kết về trang chủ. Mini Footer có copyright và liên kết Hỗ trợ đến /contactus. Chưa có route chính sách bảo mật và điều khoản trong cấu hình hiện hành.
- UserLayout giữ provider ở cùng vị trí và đổi phần giao diện theo route con. Hai trang xác thực dùng Mini Header và Mini Footer. Floating Chatbot tiếp tục được kết xuất theo cờ cấu hình trên storefront. Payload, token, sự kiện authUpdated và điều hướng sau xác thực giữ nguyên.

## Tệp sửa

- Frontend/src/layouts/userLayout/index.jsx
- Frontend/src/pages/AuthLayout.jsx
- Frontend/src/pages/AuthForm.jsx
- Frontend/src/pages/auth.scss
- Frontend/src/pages/loginPage/index.jsx
- Frontend/src/pages/registerPage/index.jsx

## Kết quả tái sử dụng từ G.1

Chrome và API giả lập đã xác minh trường bắt buộc, email sai, mật khẩu xác nhận sai, loading, lỗi API và chống gửi lặp. Customer về trang chủ, Admin về /admin/paddle-specs, đăng ký thành công về /login.

## Targeted Verification

- Chrome với Vite và phản hồi HTTP fixture chạy trên loopback. Login và Register được kiểm tra ở 390px, 768px và 1440px. Không tràn ngang. Login hiển thị đầy đủ ở 1440 × 768px, Footer nằm cuối viewport. Register cuộn tự nhiên khi nội dung dài.
- Keyboard Tab Order **PASS** trên cả Login và Register ở 390px và 1440px. Tab đi từ logo qua liên kết về trang chủ, từng trường, các nút hiện mật khẩu, submit, liên kết đổi trang và Hỗ trợ. Shift+Tab đi theo chiều ngược lại. Focus indicator hiện rõ, focus rời được form. Enter trên nút hiện mật khẩu không gửi form. Enter trên submit với form trống hiển thị lỗi và focus vào trường bắt buộc đầu tiên.
- Trong Chrome, Register → Login → Trang chủ chạy trong cùng tài liệu, giữ nguyên fixture Cart trong localStorage. Header/Footer storefront xuất hiện lại ở trang chủ. Cờ Chatbot đang tắt trong môi trường smoke, nên lần này xác nhận route Auth không kết xuất widget và nhánh storefront vẫn giữ component qua đối chiếu source.
- Logo dẫn về trang chủ và Hỗ trợ mở /contactus. Mini Header cao 69px trong các ảnh cuối.
- Cart/Wishlist với Backend thực tế **NOT VERIFIED**. Chưa xác định được kết nối Backend cô lập hoặc database clone đã chuẩn bị. Qua source, Cart dùng localStorage theo trình duyệt và Wishlist yêu cầu tài khoản, nên không có Guest Wishlist để hợp nhất. Chưa xác minh trên dữ liệu thật các ca trùng, badge, reload và số request. Không dùng mock làm bằng chứng thay thế.
- Bảy targeted tests Cart/Wishlist đạt. ESLint các tệp JSX liên quan, frontend build và git diff --check đạt.

Bốn ảnh được thay thế tại outputs/phase-7.2g1/ để phản ánh tinh chỉnh G.1R. Các form trong ảnh để trống.

## Kết luận

**CONDITIONAL PASS.** Còn thiếu bằng chứng đồng bộ Cart/Wishlist với Backend thực tế trong môi trường cô lập.
