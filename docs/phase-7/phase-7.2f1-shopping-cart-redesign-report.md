# Phase 7.2F.1 — Shopping Cart Redesign

**PASS** · 03/12/2026.

## Thay đổi

- `/cart` dùng breadcrumb và lề đồng bộ Catalog, nền xanh xám nhạt, danh sách và tóm tắt đơn hàng trong hai khung trắng. Desktop chia 65/35 và tóm tắt sticky dưới Header. Tablet/mobile xếp tóm tắt bên dưới danh sách.
- Dòng giỏ hiển thị ảnh vuông đúng biến thể, tên, màu và size, giá gốc/giá giảm khi hợp lệ, số lượng và thành tiền. Nút xóa có nhãn truy cập và hộp thoại xác nhận. Hủy hộp thoại trả focus về nút xóa.
- Tên và ảnh mở Product Detail theo slug. Dòng giỏ hiện lưu ID, nên chỉ khi bấm mới gọi API chi tiết theo ID để lấy slug. Có trạng thái đang mở và thông báo lỗi nếu không lấy được chi tiết.
- Giỏ tiếp tục dùng `localStorage.cart` và sự kiện `cartUpdated`. Ghi số lượng và xóa diễn ra đồng bộ trong localStorage. Lỗi đọc dữ liệu hiển thị trạng thái thử lại riêng với giỏ trống. Tóm tắt tính tổng từ đơn giá thực trả nhân số lượng, trình bày khoản tiết kiệm riêng và chuyển dữ liệu giỏ sang Checkout.

## Kiểm thử

- Chrome tại **390px, 768px, 1440px** đạt. Ảnh vuông, tên dài và stepper vừa khung. Tóm tắt sticky ở 76px, dưới Sticky Header và dừng trước Footer.
- Giỏ trống, một dòng và nhiều dòng đạt. Fixture giỏ cô lập dùng giá, màu, size và ảnh lấy từ API đọc. Mẫu 4 sản phẩm có tổng **10.080.000đ** và tiết kiệm **1.436.000đ**. Tăng/giảm cập nhật thành tiền và badge Header. Số lẻ, vượt tồn và checkout với dòng hết hàng bị chặn.
- Xác nhận, hủy xóa, xóa dòng cuối, ảnh lỗi dùng placeholder và reload đều đạt. Dữ liệu local hỏng hiển thị lỗi, nút Thử lại tải lại giỏ đã khôi phục. Khám phá sản phẩm và Tiếp tục mua sắm đều mở `/products`. Từ tên và ảnh, hai lượt mở chi tiết gửi đúng hai lần tra slug, mỗi lần một request.
- Guest và Customer mô phỏng đều sang `/checkout` với dữ liệu giỏ giữ nguyên. Không phát sinh request tạo đơn và không ghi database.
- Targeted tests **4/4**, ESLint, frontend build và `git diff --check` đạt.

## Tệp và ảnh nghiệm thu

- `Frontend/src/pages/cartPage/{index.jsx,style.scss,cartData.js}`, `Frontend/test/cartData.test.js`.

[Giỏ desktop](../../outputs/phase-7.2f1/cart-desktop.webp) · [Giỏ mobile](../../outputs/phase-7.2f1/cart-mobile.webp) · [Giỏ trống](../../outputs/phase-7.2f1/empty-cart.webp)

Giá và tồn hiển thị theo dữ liệu đã lưu lúc thêm vào giỏ. Tồn kho thực tế vẫn được kiểm tra khi đặt hàng theo nghiệp vụ hiện có. Không ghi nhận blocker. Dừng chờ nghiệm thu trước Phase 7.2F.2.
