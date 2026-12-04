# Phase 7.2F.4 — Cart, Checkout & Order Success Final UAT

**Phase 7.2F.4 — PASS. Toàn bộ Phase 7.2F — PASS.** · 03/12/2026.

## Bằng chứng kế thừa

- [F.1](phase-7.2f1-shopping-cart-redesign-report.md) đạt giỏ trống, số lượng, giới hạn tồn kho, xác nhận xóa, ảnh fallback và đồng bộ Header.
- [F.2](phase-7.2f2-checkout-redesign-report.md) đạt form Guest/Customer, validation, COD, lỗi và retry với cùng khóa chống trùng.
- [F.3](phase-7.2f3-order-success-redesign-report.md) đạt xác nhận từ response, Clipboard, CTA và xử lý reload khi mất success state.

## Responsive và tích hợp

- Chrome đạt ở **390px, 768px, 1440px, 1920px**. Breadcrumb Cart và Checkout khớp lề Header, dùng cùng container với Catalog và Product Detail. Desktop đo được tỷ lệ 65/35 và 60/40. Tablet/mobile xếp tóm tắt xuống dưới. Tên dài, tổng tiền lớn và danh sách nhiều biến thể vừa chiều rộng. Order Success giữ đúng bước Hoàn tất và vừa viewport.
- Cart sticky ở 76px, dưới Sticky Header và dừng trước Footer. Checkout Summary được giới hạn trong khung nội dung. Với giỏ dài và form ngắn, Summary có ít khoảng để ghim và cuộn ra khỏi viewport cùng khung, trước Footer.
- **Guest** chọn Violet / 14 mm với số lượng 2 từ Product Detail. Cart và Checkout cùng hiển thị **7.180.000đ**, với khoản tiết kiệm **1.436.000đ** ở Cart. Mock trả lỗi 409 lần đầu. Giỏ, badge và địa chỉ nhập được giữ. Nhấp lặp chỉ gửi một lần, retry giữ cùng token và đúng biến thể. Response xác nhận trả mã **900102** và tổng **7.190.000đ**. Order Success dùng đúng response, rồi giỏ và badge mới được xóa. CTA mua sắm mở `/products`. Reload và Back/Forward không phát sinh POST hoặc hiển thị thành công khi state đã mất.
- **Customer** dùng Mua ngay từ Product Detail. Checkout mở với Forest / 16 mm, số lượng 1 và thông tin tài khoản mô phỏng. Mock nhận đúng biến thể và xác thực. Order Success hiển thị mã **900104**, tổng **3.590.000đ**, và CTA mở `/profile`.
- Không ghi nhận lỗi JavaScript ảnh hưởng các luồng. HTTP 409 là phản hồi chủ đích của mock. Luồng tạo đơn được kiểm tra qua Frontend và mock API cô lập. Backend thật và database chính không tham gia lượt UAT này.

## Kiểm tra kỹ thuật và phần chuyển tiếp

- Không sửa source. Dùng lại targeted tests, ESLint và frontend build đã đạt ở F.3. `git diff --check` đạt. Tệp mới gồm báo cáo và hai ảnh đại diện.
- Giá và tồn trước khi đặt vẫn dựa trên dữ liệu giỏ đã lưu. Backend xác minh lại khi tạo đơn. Success state chỉ tồn tại trong phiên hiển thị của Checkout.
- Hạng mục xem xét trong Phase 7.3 theo phạm vi được duyệt gồm chọn từng sản phẩm để thanh toán, cập nhật giá/tồn trước Checkout, Address Book, Shipping Fee, Promotion & Voucher, Online Payment và Order Tracking.

[Guest Success 390px](../../outputs/phase-7.2f4/guest-success-mobile.webp) · [Customer Checkout 1920px](../../outputs/phase-7.2f4/customer-checkout-1920.webp)

Dừng chờ nghiệm thu trước Phase 7.2G — Authentication & Profile Redesign.
