# Phase 7.2F.2 — Checkout Redesign

**PASS** · 03/12/2026.

- Checkout dùng breadcrumb và container đồng bộ Cart, tiến trình ba bước, bố cục 60/40 trên desktop và xếp theo thứ tự giao hàng, COD, tóm tắt trên mobile. Tóm tắt sticky trên desktop. Nút Đặt hàng nằm trong tóm tắt và submit form giao hàng.
- Guest nhập trực tiếp. Customer có đủ dữ liệu có thể chọn thông tin mặc định hoặc nhập địa chỉ giao hàng khác. Lỗi bắt buộc và lỗi định dạng hiện cạnh trường theo quy tắc Backend hiện hành. Tóm tắt dùng chung phép tính với Cart và ảnh dùng fallback hiện có.
- Chrome tại **390px, 768px, 1440px** không tràn ngang. Kiểm tra Guest, Customer mặc định và sửa thông tin, COD, một nút submit, validation focus, ảnh lỗi và quay lại Cart. Fixture nhiều biến thể cho tổng **193.000đ** ở cả Cart và Checkout.
- **Mock API cô lập** xác nhận submit lặp bị chặn. Lần lỗi giữ dữ liệu nhập và giỏ. Retry giữ nguyên payload và `X-Checkout-Token`. Phản hồi thành công xóa giỏ và chuyển bước Hoàn tất. Reload và Back/Forward không phát sinh request tạo đơn. Ảnh hỏng và phản hồi 409 là ca được tạo có chủ đích.
- **Backend thực tế** được đối chiếu qua mã nguồn validation và contract. Không gọi API tạo đơn thật, không chạy lại kiểm thử transaction và không ghi database. Targeted tests **6/6**, ESLint, frontend build và `git diff --check` đạt.

Tệp đổi gồm `Frontend/src/pages/checkOutPage/{index.jsx,style.scss,shippingValidation.js}` và `Frontend/test/shippingValidation.test.js`. Giao diện xác nhận đơn hiện có được giữ cho Phase 7.2F.3. Tổng tiền trước khi đặt dựa trên giỏ local. Backend vẫn xác định giá và tồn thực tế.

[Desktop](../../outputs/phase-7.2f2/checkout-desktop.webp) · [Mobile](../../outputs/phase-7.2f2/checkout-mobile.webp) · [Guest](../../outputs/phase-7.2f2/checkout-guest.webp) · [Lỗi validation](../../outputs/phase-7.2f2/checkout-validation.webp)

Dừng chờ nghiệm thu trước Phase 7.2F.3.
