# Phase 7.2G.5 — Authentication & Profile Final UAT

## Tổng hợp nghiệm thu

| Phase | Kết quả |
| --- | --- |
| G.1 / G.1R | Baseline CONDITIONAL PASS. G.5 bổ sung bằng chứng Backend thật cho hành vi Cart/Wishlist hiện hành. Tái sử dụng kết quả kiểm tra biểu mẫu và bàn phím. |
| G.2 | PASS. Tái sử dụng nghiệm thu chỉnh sửa Profile, CTA Order Success và bảo vệ route Guest. |
| G.3 | PASS. Tái sử dụng nghiệm thu bộ lọc, chi tiết và hủy đơn. |
| G.4 | PASS. Tái sử dụng nghiệm thu trạng thái Wishlist, xóa yêu thích và Product Card. |
| G.5 / toàn G | CONDITIONAL PASS. Luồng tích hợp đạt trong phạm vi kiểm tra. Chatbot Flag Verification vẫn chuyển sang 7.2H. |

## Responsive và điều hướng tích hợp

- Chrome kiểm tra 20 tổ hợp gồm /login, /register, /profile, /profile?section=orders và /wishlist tại 390px, 768px, 1440px và 1920px. Mini Header/Footer chỉ xuất hiện trên hai trang xác thực. Các route tài khoản giữ Full Header/Footer, container Premium Forest và active state đúng. Order Card và bộ lọc hiển thị, Order Detail căn giữa tại 1920px, Wishlist có lưới 1/3/4/4 cột. Không có tràn ngang hoặc lỗi JavaScript được quan sát trong smoke.
- Guest đi từ Homepage sang Wishlist và Cart. Wishlist yêu cầu đăng nhập. Login → Register → Login → Trang chủ giữ nguyên Cart trong cùng trình duyệt.
- Customer đăng nhập qua form thật, mở Profile, chọn Đơn hàng của tôi từ Account Dropdown và mở chi tiết. Dropdown đóng, sidebar active đúng. Từ sidebar sang Wishlist, Back/Forward khôi phục section. Reload Wishlist giữ danh sách và giỏ. Wishlist → Product Detail → Cart cập nhật cùng dòng biến thể và badge Cart. Đăng xuất về trang chủ, xóa phiên cục bộ và giữ Cart theo nghiệp vụ hiện hành.
- Lưu một ảnh bổ sung ở 1920px tại outputs/phase-7.2g5/account-order-detail-1920.webp. Tiếp tục dùng ảnh và kết quả chi tiết từ G.1–G.4.

## Outstanding G.1 — Backend thực tế

- Clone cũ của Phase 7.1B.3 đã được dọn. G.5 tái sử dụng cách tiếp cận từ integration harness, khởi tạo một MariaDB loopback riêng và schema fixture luzz_g5_uat_fixture. Xác minh cổng, thư mục dữ liệu và tên schema trước ghi fixture. Route Auth và Wishlist thực tế, bcrypt, JWT, middleware quyền sở hữu và truy vấn SQL dùng pool cô lập. Orders, Product Detail và dữ liệu hiển thị storefront dùng fixture HTTP. Không truy cập database chính hoặc dùng tài khoản thật.
- Trước đăng nhập, Cart có sản phẩm 11, biến thể 101, số lượng 2. Customer fixture có hai sản phẩm đã lưu, gồm sản phẩm 11. Guest thấy màn hình yêu cầu đăng nhập và API Wishlist từ chối request thiếu xác thực với 401. Hệ thống hiện không có kho Wishlist Guest hoặc Cart riêng cho Customer ở Backend, nên không có hai danh sách cùng loại để hợp nhất khi đăng nhập.
- Sau đăng nhập và reload, Cart vẫn có một dòng biến thể 101 với số lượng 2, Wishlist vẫn có đúng hai sản phẩm. Badge Wishlist hiện 2 sau khi store tải. Thêm lại biến thể 101 từ Product Detail tăng số lượng và badge Cart từ 2 lên 3, vẫn một dòng và hai sản phẩm Wishlist.
- SQL cuối ca có 2 bản ghi Wishlist và 2 product_id khác nhau, khớp fixture ban đầu. Ghi nhận một POST đăng nhập, không có POST/DELETE Wishlist trong luồng và không tăng GET Wishlist khi chỉ đổi viewport. Wishlist được tải lại ở các lần khởi tạo tài liệu cần dữ liệu.
- Badge Wishlist chưa hiện số trên Profile mở lạnh hoặc Homepage fixture không có Product Card. Header chỉ đọc store và hiển thị số sau khi một consumer tải Wishlist, theo cơ chế đã ghi nhận tại Phase 7.2B. Dữ liệu vẫn đầy đủ khi mở Wishlist. G.5 ghi nhận giới hạn này và giữ nguyên source.
- Các tiến trình UAT đã dừng, database fixture và thư mục dữ liệu tạm đã được dọn.

## Kiểm tra kỹ thuật và điều kiện còn lại

Không sửa source. Tái sử dụng 7 targeted tests, ESLint và frontend build PASS từ G.4. git diff --check PASS. Không chạy full regression, commit, push hoặc deploy.

**CONDITIONAL PASS.** Đã xác minh hành vi Cart/Wishlist hiện hành bằng Backend thật trong môi trường cô lập. Storefront với Chatbot bật vẫn **NOT VERIFIED** và chuyển sang Phase 7.2H. Không khởi động Ollama hoặc gọi AI provider.
