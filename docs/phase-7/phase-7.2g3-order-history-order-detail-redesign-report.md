# Phase 7.2G.3 — Order History & Order Detail Redesign

## Thay đổi

- /profile?section=orders giữ Customer Account Center và Account Sidebar. Danh sách Order Card hiển thị mã đơn, ngày, trạng thái và tổng tiền theo thứ tự API. Địa chỉ chỉ xuất hiện trong chi tiết.
- Sáu bộ lọc hoạt động trên danh sách đầy đủ do GET /api/orders/user/:userId trả về. Bộ lọc dùng đúng trạng thái Backend và giữ nguyên thứ tự. Có trạng thái đang tải, lỗi với Thử lại, danh sách trống với CTA Khám phá sản phẩm và bộ lọc trống.
- Chi tiết mở bằng dialog. Thông tin người nhận, địa chỉ, thanh toán, ghi chú và tổng tiền lấy từ dữ liệu đơn. Tên, số lượng và giá sản phẩm lấy từ chi tiết lịch sử. COD hiển thị phương thức thanh toán. Dialog hỗ trợ Escape, nút đóng, trả focus và khóa cuộn nền.
- Hủy chỉ hiển thị với đơn Pending khi tài khoản có quyền theo dữ liệu hiện có. Xác nhận riêng, khóa gửi lặp, hiển thị lỗi và đồng bộ trạng thái giữa Card và Detail sau khi Backend xác nhận.
- Giữ liên kết đã có trong Account Dropdown dùng chung cho desktop và mobile. Trang cá nhân mở /profile, Đơn hàng của tôi mở /profile?section=orders, Sản phẩm yêu thích mở /wishlist.

## Kiểm tra

| Hạng mục | Kết quả |
| --- | --- |
| Chrome responsive | 390px, 768px và 1440px không tràn ngang. Bộ lọc cuộn riêng trên mobile. Modal căn giữa và hỗ trợ cuộn nội dung. |
| Header | Click Đơn hàng của tôi trực tiếp từ /profile trên desktop và mobile mở đúng section, sidebar active, menu đóng. Back/Forward và reload giữ đúng section. Mục Admin vẫn xuất hiện với tài khoản Admin giả lập. |
| Danh sách và bộ lọc | Bốn đơn mẫu, bộ lọc Shipping, bộ lọc trống, lịch sử trống, loading và lỗi 500 có retry đều đạt. Hai GET danh sách tương ứng lần mở đầu và reload. Chuyển bộ lọc và Back/Forward không tăng request danh sách. |
| Chi tiết | Chỉ gọi endpoint detail khi người dùng mở. Kiểm tra dữ liệu người nhận khác Profile, giá lịch sử, mã biến thể, COD, ảnh fallback, Enter, Escape và trả focus. Smoke phát hiện modal lệch góc do CSS reset. Đã căn giữa và kiểm tra lại. |
| Hủy đơn | Đóng xác nhận không gửi PATCH. Fixture 409 giữ Pending. Lần thử tiếp theo thành công và cả Card lẫn Detail cùng chuyển Đã hủy. Nhấp lặp chỉ tạo một PATCH cho mỗi lần gửi. Đơn Shipping và đơn đã hủy không còn nút hủy. |
| Kỹ thuật | ESLint các tệp JSX sửa, hai targeted tests Order Confirmation, frontend build và git diff --check đạt. |

Kiểm thử dùng HTTP fixture loopback, không tạo hoặc hủy đơn thật. Ảnh trong outputs/phase-7.2g3/ gồm order-history-desktop.webp, order-history-mobile.webp, order-detail.webp và cancel-order-confirmation.webp.

## Tệp thay đổi

- Frontend/src/pages/profilePage/index.jsx
- Frontend/src/pages/profilePage/OrderHistory.jsx
- Frontend/src/pages/profilePage/style.scss

## Hạn chế và kết luận

**PASS trong phạm vi G.3.** API chi tiết chỉ cung cấp mã biến thể; màu và size tại thời điểm đặt chưa có trong response. Ảnh hiện lấy từ liên kết Catalog do API cung cấp và có fallback. Điều kiện G.1 giữ nguyên. Cart/Wishlist Backend Verification chuyển sang G.5 và Chatbot Flag Verification chuyển sang 7.2H.
