# Phase 7.2G.4 — Wishlist Page Redesign

## Thay đổi

- /wishlist giữ Full Header/Footer và trạng thái yêu cầu đăng nhập. Thêm breadcrumb, số sản phẩm đã lưu, CTA Tiếp tục mua sắm và lưới dùng chung Product Card.
- Lưới có 4 cột desktop, 3 cột tablet, 2 cột dưới 650px và 1 cột từ 430px trở xuống theo breakpoint Catalog. Dùng chung ảnh vuông, fallback, giá, badge giảm giá, liên kết chi tiết và nút yêu thích.
- API Wishlist chưa trả tồn kho hoặc biến thể. Card hiển thị tình trạng dữ liệu tồn kho và mở Product Detail khi chọn Xem để mua. Product Detail tiếp tục xử lý chọn biến thể, kiểm tra tồn kho và cập nhật Cart. Không phát sinh GET chi tiết từ lưới.
- Nút tim dùng Wishlist store hiện hành và khóa request trong lúc gửi. Có skeleton lúc tải hoặc thử lại, lỗi riêng và trạng thái trống với CTA Khám phá sản phẩm.

## Kiểm tra

| Hạng mục | Kết quả |
| --- | --- |
| Chrome responsive | 390px, 600px, 768px và 1440px đạt lưới 1/2/3/4 cột, không tràn ngang. |
| Dữ liệu và trạng thái | Đạt với 0, 1 và nhiều sản phẩm, giá giảm, giá thiếu, ảnh 404 có fallback, lỗi tải, skeleton khi retry và reload. |
| Wishlist | Enter kích hoạt nút tim; accessible label đúng. DELETE lỗi giữ nguyên thẻ. Thử lại thành công xóa thẻ, cập nhật số đếm và badge Header. Hai thao tác (một lỗi, một thành công) tạo hai DELETE dù nhấp lặp. |
| Cart | CTA mở Product Detail. Sản phẩm hết hàng không thêm được. Chọn biến thể mẫu mã 102, thêm số lượng 1, nhấp lại không vượt tồn, badge Cart cập nhật và sản phẩm giữ trong Wishlist. |
| Điều hướng và tái sử dụng | Kiểm tra trực tiếp qua Header desktop/mobile, Account Dropdown, menu tài khoản mobile và Account Sidebar. Ảnh dẫn đúng Product Detail. Homepage, Catalog và Sale Off vẫn dùng nút mua hiện hành, badge sale và trạng thái hết hàng. |
| Kỹ thuật | ESLint các JSX thay đổi, bảy targeted tests Wishlist store và Cart data, frontend build và git diff --check đạt. |

Chrome smoke dùng HTTP fixture trên loopback, ảnh sản phẩm từ tài nguyên sẵn có. Điều chỉnh màu chữ CTA sau kiểm tra ảnh desktop và xác nhận lại độ tương phản. Không ghi database chính.

## Tệp thay đổi

- Frontend/src/pages/wishListPage/index.jsx
- Frontend/src/pages/wishListPage/style.scss
- Frontend/src/components/productCard/index.jsx
- Frontend/src/components/productCard/style.scss
- Frontend/src/components/wishlistButton/index.jsx

Ảnh nghiệm thu trong outputs/phase-7.2g4/ gồm wishlist-desktop.webp, wishlist-mobile.webp và empty-wishlist.webp.

## Kết luận

**PASS trong phạm vi G.4.** Với API hiện tại, người dùng kiểm tra tồn kho và chọn biến thể tại Product Detail. Điều kiện G.1 giữ nguyên. Cart/Wishlist Backend Verification chuyển sang G.5 và Chatbot Flag Verification chuyển sang 7.2H.
