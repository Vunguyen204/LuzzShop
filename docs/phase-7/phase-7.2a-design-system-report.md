# Phase 7.2A — Design System & Global Styles

**PASS** · 02/12/2026 · `develop`, baseline `7d74ed2fbb09e726c5e49dfcca540b9ff2c6c473`.

## Bảng màu cuối

Màu thương hiệu đang dùng là **`#006B3C`**. Giữ màu này theo yêu cầu của brief. Giá trị Primary đề xuất ban đầu là `#006B45`. Bảng màu dùng các CSS custom properties sẵn có trong `Frontend/src/index.scss` và bổ sung các vai trò còn thiếu.

| Vai trò | Token | HEX |
|---|---|---|
| Primary | `--primary-color` | `#006B3C` |
| Primary Dark | `--primary-dark` | `#064E3B` |
| Primary Hover | `--primary-hover` | `#005537` |
| Primary Light | `--primary-light` | `#E8F3ED` |
| Background | `--background-color` | `#F8FAF9` |
| Surface | `--surface-color` | `#FFFFFF` |
| Accent Gold | `--accent-gold` | `#D4A853` |
| Text Primary | `--text-color` | `#18251D` |
| Text Secondary | `--gray-color` | `#64748B` |
| Border | `--border-color` | `#E2E8E4` |
| Control Border | `--control-border-color` | `#77877E` |
| Danger | `--danger-color` | `#DC2626` |

## Áp dụng và kiểm tra tương phản

- Topbar và Footer dùng Primary Dark. Main header dùng Surface. Đổi hero từ mint bão hòa `#CCFBE1` sang Primary Light. Tiêu đề dùng Primary Dark, mô tả dùng Text Primary và CTA dùng Primary. Banner Finder dùng gradient Primary Dark → Primary, với Gold ở icon nhỏ.
- ProductCard dùng Surface, Border và Text Primary. Giá thường dùng Primary, giá giảm dùng Danger, giá cũ dùng Text Secondary. Trạng thái wishlist, nút mua và phân trang dùng màu thống nhất. Các màn hình Listing, Detail, Cart, Checkout, Auth, Profile, Finder và Chatbot dùng chung token theo vai trò của từng màu. Success, warning, disabled và trạng thái đơn hàng giữ ngữ nghĩa riêng.
- WCAG AA theo cặp màu đã đối chiếu. Chữ trắng trên Primary **6,63:1**, trên Primary Dark **9,72:1**, tiêu đề hero **8,55:1**, mô tả hero **13,98:1**, chữ phụ trên Surface **4,76:1** và trên Background **4,54:1**, giá giảm trên Surface **4,83:1**. Chữ phụ trên Primary Light chỉ **4,19:1** nên dùng Text Primary ở các vùng chữ cần độ tương phản đó. Viền trường nhập trên Surface **3,78:1**. Gold trên điểm sáng nhất của gradient **3,01:1** và chỉ dùng cho icon. Kiểm tra này bao phủ các cặp màu đã rà soát.

## Browser smoke và ảnh đối chiếu

| Kiểm tra | Kết quả |
|---|---|
| Homepage 390px và 1440px | Header, hero, Finder CTA, ProductCard và Footer hiển thị. Số thẻ featured là 8 ở cả hai lượt. Kích thước và vị trí của các vùng đo trước/sau khớp. |
| Listing, Cart có một sản phẩm, Checkout, Auth, Finder và Chatbot | Các màn hình hiển thị ở hai viewport. Listing có giá giảm đỏ và trang hiện tại nền Primary Light. Đã kiểm tra focus-visible trên bộ sắp xếp và form, cùng nút disabled trong phân trang và Chatbot. Cart test dùng localStorage của tab cô lập. |
| Product Detail | Kiểm tra màu ở 390px và 1440px. Với cùng sản phẩm, ở viewport 390px độ rộng nội dung là 485px khi dùng cả CSS tại HEAD và CSS mới. Đây là overflow có sẵn của bố cục. |
| Admin | Smoke giao diện `/admin/products` ở hai viewport với fixture trình duyệt. Sidebar vẫn `#004B2B`, không nhận phạm vi màu của storefront. |

Ảnh chụp phần đầu Homepage tại cùng kích thước và vị trí cuộn:

| Viewport | Trước | Sau |
|---|---|---|
| 390 × 844 | [Trước](../../outputs/phase-7.2a-home-before-390.webp) | [Sau](../../outputs/phase-7.2a-home-after-390.webp) |
| 1440 × 900 | [Trước](../../outputs/phase-7.2a-home-before-1440.webp) | [Sau](../../outputs/phase-7.2a-home-after-1440.webp) |

## Tệp thay đổi

- `Frontend/src/index.scss`, `Frontend/src/layouts/userLayout/style.scss`
- `Frontend/src/components/{banner,breadcrumb,chatbotWidget,finderAdvisor,footer,header,paddleFinderPromo,paddleFinderQuestion,paddleRecommendationCard,productCard}/style.scss`
- `Frontend/src/pages/auth.scss`, `Frontend/src/pages/{cartPage,checkOutPage,paddleFinderPage,productDetailPage,productPage,profilePage}/style.scss`
- Báo cáo này và bốn ảnh WebP liệt kê ở trên.

Frontend build một lượt đạt, `git diff --check` đạt. Thay đổi mã chỉ gồm SCSS nên không cần ESLint hoặc full test suite. Danh sách và SHA-256 của 129 tệp untracked ngoài phạm vi khớp checkpoint. Dừng chờ duyệt giao diện trước Phase 7.2B.
