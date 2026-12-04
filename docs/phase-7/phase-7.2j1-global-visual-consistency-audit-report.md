# Phase 7.2J.1 — Global Visual Consistency Audit

**Hoàn tất audit ngày 04/12/2026. Chờ duyệt phạm vi J.2.**

Rà soát Chrome ở 390 và 1440 px trên 16 route storefront. Kiểm tra thêm Cart tại 768 px vì có chồng lấn tại 390 px. Catalog, tài khoản, giỏ hàng, Order Success và kết quả Finder rỗng dùng fixture HTTP cô lập. Bằng chứng kết quả Finder có sản phẩm, History, các trạng thái chuyên sâu và 12 route Admin được tái sử dụng từ các báo cáo D.3, E.4, F.4, G.5, H.7 và I.9. Không sửa source, cấu hình hay database.

## Vấn đề thực tế

| Mức | Route, viewport và thành phần | Bằng chứng và đề xuất tối thiểu |
| --- | --- | --- |
| **P1** | Cart và Product Detail, 390 px. Chatbot launcher, CTA mua hàng. | Ở đầu Cart với một sản phẩm mẫu, launcher che khoảng 39 × 18 px của nút “Tiến hành thanh toán”. Ở Product Detail tại khoảng 270 px cuộn, launcher che khoảng 52 × 44 px của nút “Thêm vào giỏ hàng”. Hit test phần chồng lấn trúng launcher, tâm nút sản phẩm vẫn bấm được. Launcher neo cố định ở góc phải dưới. Đề xuất dời cụm điều khiển nổi khi CTA mua hàng vào vùng giao nhau, giữ khoảng cách với Back to Top. Tại 768 px, cùng fixture Cart không chồng lấn ở đầu trang. [Cart](../../outputs/phase-7.2j1/cart-checkout-button-chatbot-390.webp) · [Product Detail](../../outputs/phase-7.2j1/product-cart-button-chatbot-390.webp) |
| **P1** | Footer storefront, Chrome 1440 px với tài khoản đăng nhập. | Nhấn “Theo dõi đơn hàng” trong Footer mở `/profile` và đang chọn “Thông tin cá nhân”. Header đưa cùng nhãn đến `/profile?section=orders`. Dùng đích lịch sử đơn hàng hiện có cho Footer và giữ đích đăng nhập cho khách. [Kết quả bấm liên kết Footer](../../outputs/phase-7.2j1/footer-order-link-opens-personal-1440.webp) |
| **P2** | Homepage, Hero slide 1, 390 và 1440 px. | Slide Sport Performance vẫn dùng ảnh tạm `/images/banner2.jpg` (1320 × 600). Dòng chữ “Luzz Pickleball” và các đường trắng nằm sẵn trong ảnh, còn thấy rõ dưới lớp phủ Forest tại 1440 px. Tiêu đề và CTA do slider render bình thường. Thay đúng asset slide 1 sau khi chủ dự án duyệt ảnh sạch, giữ nội dung và bố cục slider hiện có. [Hero desktop](../../outputs/phase-7.2j1/home-hero-slide1-1440.webp) |
| **P2** | Product Detail và nhóm Checkout, 390/1440 px. Trust Bar dùng chung trong Footer. | Product Detail đã có khối “Yên tâm mua hàng” với cùng bốn chủ đề Chất lượng, Giao hàng, Đổi trả, Tư vấn. Checkout đã có phần giao hàng và thanh toán, còn Order Success vẫn nối khối quảng bá mua hàng bên dưới xác nhận. Footer render Bar vô điều kiện trong layout storefront đầy đủ. Đề xuất giữ Footer, chỉ điều kiện hóa Trust Bar cho các ngữ cảnh được duyệt. [Order Success](../../outputs/phase-7.2j1/checkout-success-trust-bar-390.webp) |
| **P2** | Contact và Footer, 390/1440 px. Nội dung liên hệ. | Contact hiển thị `support@luzzshop.com`, `0901 234 567` và địa chỉ cụ thể ở Đà Nẵng. Footer hiển thị `support@luzzshop.vn`, `0123 456 789` và “Việt Nam”. Cần xác nhận bộ thông tin chính thức trước khi dùng chung dữ liệu. [Contact và Footer](../../outputs/phase-7.2j1/contact-footer-details-1440.webp) |
| **P2** | Contact, 390/1440 px. Biểu mẫu. | Bốn trường chỉ dùng placeholder, nên hướng dẫn nhận diện biến mất khi nhập. Đề xuất label hiển thị và liên kết label với trường theo mẫu Checkout, giữ nguyên luồng gửi hiện tại. |
| **P3** | Contact, 1440 px. Container. | Khung Contact bắt đầu khoảng x=12 px trong khi Header và Catalog bắt đầu x=70 px trong cùng phiên Chrome. Có thể dùng khung và gutter chung để cân hàng, giữ bố cục hai cột hiện có. [Contact desktop](../../outputs/phase-7.2j1/contact-footer-details-1440.webp) |

## Ma trận hiển thị hiện tại

Cờ UI Chatbot đang bật trong cấu hình local. Các dòng storefront dưới đây đã quan sát trên Chrome. History chi tiết và Admin dùng thêm bằng chứng H.7 và I.9.

| Route hoặc trạng thái | Trust Bar | Chatbot | Header/Footer |
| --- | --- | --- | --- |
| `/`, `/products`, `/category/:slug`, `/saleoff` | Có | Có | Đầy đủ |
| `/products/:slug`, `/cart` | Có | Có | Đầy đủ |
| `/checkout` trước đặt hàng và màn Order Success sau POST fixture | Có | Ẩn | Đầy đủ |
| `/login`, `/register` | Ẩn | Ẩn | Mini Header và Mini Footer |
| `/profile`, `/wishlist` | Có | Có | Đầy đủ |
| `/paddle-finder`, gồm landing, wizard và kết quả | Có | Có | Đầy đủ |
| `/profile/recommendation-history` và chi tiết | Có | Có | Đầy đủ |
| `/news`, `/aboutus`, `/contactus` | Có | Có | Đầy đủ |
| `/admin/*` | Ẩn | Ẩn | Layout Admin riêng |

Các trang tài khoản và lịch sử tư vấn vẫn có Trust Bar dù nội dung chính là quản lý cá nhân. Trang Finder cũng có phần lợi ích và hỗ trợ riêng. Đây là các ngữ cảnh nên cân nhắc khi duyệt phạm vi Bar, cùng với Product Detail và Checkout. Footer vẫn có giá trị điều hướng ở các trang này.

## Phần đã kiểm tra và giới hạn

- Header desktop mở được Mega Menu và dropdown tài khoản. Drawer mobile nằm trong viewport và đưa focus vào nút đóng. Launcher và Back to Top tách nhau 12 px khi cùng hiện ở Cart, nhưng khoảng cách giữa hai nút nổi không giải quyết chồng lấn với CTA.
- Không thấy overflow toàn trang ở 390 hoặc 1440 px trong các trạng thái đã mở. Ba ảnh News tải đủ và dùng `object-fit: cover`. Bộ thẻ sản phẩm, badge và CTA dùng mẫu xuyên suốt Catalog, Sale Off và các trang có sản phẩm fixture. Các modal, toast, loading, empty và error chuyên biệt kế thừa bằng chứng nghiệm thu tương ứng.
- Fixtures giúp xem bố cục qua các tuyến mua hàng và tư vấn mà không tạo đơn hoặc lịch sử trên hệ thống thật. Finder có sản phẩm và History có dữ liệu tái sử dụng H.7. Không nghiệm thu lại Admin hoặc chạy full regression, ESLint và build.
- Tin chi tiết, gửi liên hệ, quản lý nội dung và liên kết mạng xã hội thật thuộc phạm vi chức năng riêng. Không tính việc chưa triển khai các luồng đó là lỗi visual.

## Phạm vi J.2 đề xuất

1. Ưu tiên xử lý hai P1. Kiểm tra hit test CTA ở Cart và Product Detail tại 390 px, cả khi Back to Top xuất hiện, và xác nhận Footer đi đúng lịch sử đơn hàng.
2. Duyệt quy tắc Trust Bar. Đề xuất giữ trên Homepage và Catalog, ẩn ở Product Detail khi khối “Yên tâm mua hàng” đã đủ, và ẩn khi thanh toán hoặc đã đặt hàng. Chủ dự án quyết định thêm với tài khoản, lịch sử tư vấn và Finder. Xác nhận nội dung chính sách nếu muốn đồng bộ các mô tả trong khối mua hàng.
3. Duyệt hoặc cung cấp ảnh Hero slide 1 không có chữ và đường trắng nhúng. Xác nhận email, hotline và cách ghi địa chỉ chính thức trước khi đồng bộ Contact với Footer.
4. Nếu được duyệt, chỉnh label và gutter Contact trong cùng lượt. Giữ nguyên các hạng mục chức năng Phase 7.3 và giao diện Admin đã đạt I.9.
