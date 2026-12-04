# Phase 7.2B — Header & Footer Refinement

**PASS** · 02/12/2026 · `develop`, HEAD `7d74ed2fbb09e726c5e49dfcca540b9ff2c6c473`. Giao diện tiếp nối màu Premium Forest và logo hiện tại của Phase 7.2A.

## Kết quả

| Hạng mục | Triển khai |
|---|---|
| Topbar desktop | Nền Primary Dark, cao tối thiểu 32px, tagline bên trái và hỗ trợ/đơn hàng bên phải. |
| Main Header | Logo hiện tại, ô search ở giữa, ba hành động có nhãn tiếng Việt. Search vẫn điều hướng đến `/products?search=...`. |
| Navigation | Giữ tên, URL và thứ tự từ `/api/menus/active`. Active theo route, gồm danh mục và chi tiết sản phẩm. Sale Off và Finder dùng màu theo brief. |
| Mega Menu | Danh mục cha/con từ một response Category API. Sau Phase 7.2B.1, cả bốn nhóm dùng icon outline theo slug. Link cha có con gửi một truy vấn Catalog lọc cả nhóm, link con mở route riêng. Hỗ trợ hover, click, Tab, Escape và đóng khi ra ngoài hoặc chuyển route. |
| Compact Sticky Header | IntersectionObserver bật thanh thu gọn khi Header đầy đủ ra khỏi viewport. Thanh fixed dùng chung trạng thái điều hướng, tài khoản, search và badge. Nút tìm kiếm đưa focus về form hiện tại. |
| Mobile Header và Drawer | Hamburger, logo giữa, wishlist/cart và hàng search riêng. Drawer dùng dialog native và accordion, quản lý focus và scroll lock, đóng khi chọn link, nhấn Escape hoặc click overlay. |
| Support Strip | Bốn nhóm nội dung theo brief, bốn cột desktop và hai cột ở viewport nhỏ hơn. Tư vấn liên kết đến Finder. |
| Footer và icon | Footer bốn cột desktop, hai cột tablet/mobile, logo trắng và COD. Icon outline nội bộ dùng nét thống nhất, với tên truy cập cho các nút chỉ có icon. |

Home tiếp tục lấy danh mục cha từ cùng context. Wishlist dùng subscription chỉ đọc vào store hiện tại và hiển thị badge khi store đã có dữ liệu. Cart dùng localStorage và sự kiện `cartUpdated`. Account đọc session hiện hành và dùng hành vi đăng xuất sẵn có. Bộ icon outline được gói riêng cho Header/Footer trong khi font icon hiện tại vẫn phục vụ các phần còn lại.

## Nghiệm thu

- Chrome ở **390px, 768px và 1440px** xác nhận Header, Sticky Header và Footer vừa viewport. Vị trí Hero theo tọa độ tài liệu giữ nguyên khi thanh sticky xuất hiện.
- Mega Menu mở qua hover, click và Enter. Tab đi vào panel, Escape đóng và trả focus về trigger. Link giày mở đúng danh mục và đánh dấu Sản phẩm active. Drawer mở accordion, điều hướng link Áo, đóng qua overlay và Escape, trả focus và giải phóng scroll lock.
- Search “Scorpeus” từ trang danh mục mở catalog với 7 kết quả. Guest thấy đăng nhập/đăng ký. Phiên xác thực mô phỏng trong tab cô lập xác nhận link hồ sơ, đăng xuất, badge wishlist và badge giỏ hàng đồng nhất giữa các thanh. Dữ liệu fixture ở trình duyệt.
- Mỗi lần mở Home ghi nhận một request menu và một request danh mục. Header/Footer không tải toàn bộ catalog, không tạo request đếm badge riêng. Store wishlist ghi nhận một lượt tải khi ProductCard cần dữ liệu. Trang Listing vẫn có request danh mục riêng để dựng bộ lọc như trước.
- **6/6 targeted tests PASS**, ESLint tệp liên quan, một lượt frontend build và `git diff --check` đạt. Không ghi nhận lỗi console mới trong smoke trang danh mục cuối.

## Ảnh nghiệm thu

- Desktop · [Header](../../outputs/phase-7.2b/desktop-header.webp) · [Mega Menu](../../outputs/phase-7.2b/desktop-mega-menu.webp) · [Sticky Header](../../outputs/phase-7.2b/desktop-sticky-header.webp) · [Footer](../../outputs/phase-7.2b/desktop-footer.webp)
- Mobile · [Header](../../outputs/phase-7.2b/mobile-header.webp) · [Drawer](../../outputs/phase-7.2b/mobile-drawer.webp) · [Footer](../../outputs/phase-7.2b/mobile-footer.webp)

## Hạn chế và tệp thay đổi

Trợ giúp dùng Liên hệ. Theo dõi đơn hàng dùng Hồ sơ khi đăng nhập và dẫn khách đến Đăng nhập. Route theo dõi chuyên biệt, đổi trả, bảo hành, thông tin vận chuyển và URL mạng xã hội chưa có cấu hình phù hợp, ghi nhận cho Phase 7.3. Tên danh mục hiển thị theo dữ liệu hiện hành. Product Detail mobile có overflow đã ghi nhận ở Phase 7.2A.

- `Frontend/src/components/header/{index.jsx,style.scss,OutlineIcon.jsx,navigation.js,useStoreAccount.js}`
- `Frontend/src/components/footer/{index.jsx,style.scss}`
- `Frontend/src/{api/wishlistState.js,config/parentCategories.js,layouts/userLayout/index.jsx}`
- `Frontend/test/storeNavigation.test.js`, báo cáo này và bảy ảnh WebP ở trên.

## Phase 7.2B.1 — Mega Menu Icon Standardization

**PASS** · 02/12/2026. Mega Menu dùng bốn icon outline vợt, giày, áo và túi theo slug danh mục. Danh mục mới có icon lưới dự phòng. Icon 44px, nét 1,55. Màu icon `#006B3C`, nền `#E8F3ED`. Điều chỉnh sau nghiệm thu icon khôi phục khung từ 76 × 76px thành toàn chiều rộng cột × 108px, với icon căn giữa. `git diff --check` đạt. Smoke 1440px cho kích thước mới **NOT VERIFIED** do preview local không phản hồi. Ảnh hiện có ghi lại bản khung 76px.

Chrome smoke 1440px xác nhận bốn icon hiển thị trên cả Header đầy đủ và Sticky Header. Mở Mega Menu không phát sinh request ảnh sản phẩm. Chọn Giày Pickleball từ Sticky Header mở đúng `/category/giay-pickleball` và đóng menu. Targeted navigation tests 4/4, ESLint và `git diff --check` đạt.

Phạm vi cập nhật gồm `header/index.jsx`, `header/OutlineIcon.jsx`, `header/navigation.js`, `header/style.scss`, `storeNavigation.test.js`, báo cáo này và [ảnh Mega Menu mới](../../outputs/phase-7.2b/desktop-mega-menu.webp).

Dừng chờ chủ dự án nghiệm thu.
