# Phase 7.2G.2 — Profile Layout & Personal Information

## Thay đổi

- /profile dùng breadcrumb và container storefront, giữ Full Header và Full Footer. Bố cục desktop 25:75, menu tài khoản thu gọn và form một cột trên màn hình nhỏ.
- Thông tin cá nhân dùng dữ liệu tài khoản đang đăng nhập. API hiện hỗ trợ họ tên, số điện thoại và địa chỉ. Email chỉ đọc khi có dữ liệu. Hủy bỏ bản nháp, lỗi API giữ dữ liệu nhập và lưu thành công cập nhật Header qua authUpdated.
- /profile mặc định mở Thông tin cá nhân. /profile?section=orders mở danh sách và chi tiết đơn hiện có. Header và CTA Order Success dùng cùng URL. Danh sách đơn chỉ tải khi mở section lần đầu trong mỗi lượt truy cập Profile.
- Guest được chuyển về /login khi thiếu phiên tài khoản cục bộ. Wishlist và lịch sử tư vấn dùng route hiện có. Đăng xuất dùng chung xử lý với Header.

## Tệp thay đổi

- Frontend/src/pages/profilePage/index.jsx
- Frontend/src/pages/profilePage/style.scss
- Frontend/src/config/accountPaths.js
- Frontend/src/components/header/AccountPanel.jsx
- Frontend/src/components/header/index.jsx
- Frontend/src/components/header/signOut.js
- Frontend/src/pages/checkOutPage/OrderSuccess.jsx

## Kiểm tra

- Chrome 390px, 768px và 1440px đạt. Full Header/Footer hiển thị, active state đúng và không tràn ngang. Enter trên liên kết Đơn hàng mở đúng section.
- Trên fixture HTTP cô lập, xác nhận email chỉ đọc, lỗi họ tên trống, loading, hủy chỉnh sửa, lỗi API giữ bản nháp và lưu thành công cập nhật Header. Hai thao tác PUT hợp lệ (một lỗi có chủ đích, một thành công) chỉ tạo hai request dù kích hoạt gửi lặp.
- Đạt xem chi tiết và hủy đơn mẫu, Back/Forward và reload. Lượt mở đơn đầu tiên tải một GET, Back/Forward dùng lại kết quả, reload tải một GET mới. CTA Header trỏ đúng URL. CTA Order Success được kiểm tra sau khi tạo đơn giả lập.
- Đạt điều hướng Wishlist, Finder History, Guest và đăng xuất. Fixture Finder ban đầu trả sai cấu trúc, đã hiệu chỉnh fixture và kiểm tra lại điều hướng.
- ESLint, hai targeted tests Order Confirmation, frontend build và git diff --check đạt. Build đầu gặp lỗi cấp phát bộ nhớ. Build thành công sau khi dừng tiến trình smoke và giới hạn một luồng xử lý.

Ảnh nghiệm thu tại outputs/phase-7.2g2/ gồm profile-desktop.webp, profile-mobile.webp, profile-edit.webp và account-navigation.webp. Chỉ dùng dữ liệu giả lập.

## Hạn chế và kết luận

**PASS trong phạm vi G.2.** Kiểm tra ghi dữ liệu dùng HTTP fixture. Không truy cập hoặc ghi tài khoản thật hay database chính. G.1 vẫn CONDITIONAL PASS. Cart/Wishlist Backend Verification chuyển sang G.5 và Chatbot Flag Verification chuyển sang 7.2H.
