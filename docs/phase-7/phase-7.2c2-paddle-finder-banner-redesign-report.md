# Phase 7.2C.2 — Paddle Finder Banner Redesign

**PASS** · 02/12/2026.

Banner trên Homepage dùng minh họa SVG cục bộ. Hình người đang suy nghĩ, hai vợt Pickleball theo hình học đã duyệt và dấu hỏi kết hợp nét viền với mảng màu Premium Forest. Nền Forest Gradient, tiêu đề trắng và chi tiết vàng làm rõ thứ tự đọc. CTA “Tìm vợt phù hợp” dẫn đến `/paddle-finder`.

Minh họa nằm bên trái trên desktop và tablet, chuyển lên trên ở mobile. Banner căn theo cùng mép nội dung với Header và Featured Categories. Chiều cao đo được là 263px ở 1440px, 258px ở 768px và 449px ở 390px. Đã xác nhận cả hai chi tiết hỗ trợ luôn hiển thị, chữ tiếng Việt dùng Arial 700 và không có tràn ngang trong các viewport đã kiểm tra.

## Kiểm thử

- Chrome smoke **390px, 768px và 1440px** đạt cho illustration, bố cục, typography và CTA. Click CTA mở trang Paddle Finder.
- Kiểm tra Hero trên cùng ba viewport xác nhận CTA **1 / 2 / 1**, thứ tự nút chính/phụ, URL và typography. Kết quả đã bổ sung vào [báo cáo Phase 7.2C.1](phase-7.2c1-hero-category-redesign-report.md).
- Targeted Hero tests **3/3 PASS**, ESLint tệp liên quan, một lượt frontend build cuối và `git diff --check` đều đạt.

## Account Dropdown

Dropdown desktop rộng 292px, bo góc 12px và căn giữa dưới nút Tài khoản. Hiệu ứng mở và đóng kéo dài 170ms, bỏ chuyển động khi bật reduced motion. Mobile dùng chung nội dung tài khoản trong drawer hiện có. Sticky Header giữ bố cục gọn hiện tại.

- Chrome desktop 1440px đạt với Guest, Customer và Admin. Đã kiểm tra toggle, click ngoài, Escape trả focus, phím Tab, reduced motion và chuyển từ dropdown sang Mega Menu. Fixture auth cô lập xác nhận tên hiển thị và chỉ Admin thấy mục quản trị.
- Chrome mobile 390px xác nhận tên Customer, không tràn ngang, không có overlay riêng và drawer đóng khi chọn `/wishlist`.
- “Đơn hàng của tôi” dẫn tới `/profile`, nơi đã hiển thị lịch sử đơn hàng. Liên kết trực tiếp tới phần đơn hàng còn chờ Phase 7.3.
- ESLint cho các component Header liên quan và frontend build bao gồm thay đổi dropdown đều đạt.

[Dropdown desktop 1440px](../../outputs/phase-7.2c2/desktop-account-dropdown.webp) · [Account drawer mobile 390px](../../outputs/phase-7.2c2/mobile-account-dropdown.webp)

## Ảnh và tệp thay đổi

[Desktop 1440px](../../outputs/phase-7.2c2/desktop-paddle-finder-banner.webp) · [Mobile 390px](../../outputs/phase-7.2c2/mobile-paddle-finder-banner.webp)

- `Frontend/src/components/paddleFinderPromo/{index.jsx,Illustration.jsx,style.scss}`
- `Frontend/test/heroSlider.test.js`
- `Frontend/src/components/header/{AccountPanel.jsx,index.jsx,OutlineIcon.jsx,style.scss}`
- Báo cáo Phase 7.2C.1, báo cáo này và bốn ảnh nghiệm thu.

Ảnh Hero tạm từ Phase 7.2C.1 vẫn chờ duyệt hoặc thay thế. Phase 7.2C.2 không có blocker riêng. Dừng chờ chủ dự án nghiệm thu trước Phase 7.2C.3.
