# Phase 7.3A.2–A.3 — Xác minh Product Detail

Rà soát tĩnh và đối chiếu [7.2E.4](phase-7.2e4-product-detail-final-uat-report.md), [7.2F.4](phase-7.2f4-cart-checkout-final-uat-report.md), [7.2J.3](phase-7.2j3-final-acceptance-report.md) và [hotfix 7.3.0A](phase-7.3.0a-checkout-variant-status-hotfix-report.md). Không chạy lại test hoặc thay đổi source, schema, database. Gallery giữ trạng thái **DEFERRED**.

## A.2 — Product Information

| Yêu cầu | Trạng thái | Bằng chứng và giới hạn |
| --- | --- | --- |
| Tên, thương hiệu, mô tả | COMPLETE | [E.2](phase-7.2e2-product-information-purchase-actions-report.md) và E.4 xác minh tên dài, thương hiệu và mô tả. `ProductDescription.jsx` có trạng thái khi thiếu mô tả. |
| Giá bán và khuyến mãi | COMPLETE | E.2 xác minh dùng chung quy tắc giá với Product Card, gồm giá gốc, mức giảm và số tiền tiết kiệm. Giá ở cấp sản phẩm theo mô hình hiện tại. |
| Thông tin biến thể và tồn kho | PARTIAL | E.2/E.4 xác minh màu, size, ảnh và số lượng tồn thay đổi theo lựa chọn. API chi tiết chưa xét trạng thái bán của biến thể, nên biến thể đã tắt nhưng còn tồn vẫn có thể bị trình bày là “Còn hàng”. |
| Tab thông tin chung và thông số chuyên môn | COMPLETE | [E.3](phase-7.2e3-product-content-technical-specifications-report.md) và E.4. Tab “Thông số kỹ thuật” chứa bảng “Thông tin chung” và phần chuyên môn cho vợt. |
| Xác minh kỹ thuật và dữ liệu thiếu | COMPLETE | `Backend/services/publicPaddleSpecs.js:22–46` chỉ công khai danh sách trường cho phép khi hồ sơ VERIFIED vượt điều kiện `technical_verified` hiện hành. Giá trị thiếu bị loại, giao diện có lời báo cập nhật. E.3/E.4 bao phủ hồ sơ đã xác minh và hồ sơ thiếu dữ liệu. |
| CTA Paddle Finder | COMPLETE | `ProductContent.jsx` chỉ hiển thị CTA cho danh mục `vot-pickleball` và dẫn đến `/paddle-finder`. CTA giới thiệu công cụ chọn vợt. Điều kiện đưa riêng sản phẩm vào kết quả tư vấn vẫn do Finder xác định. |

**Đề xuất nghiệm thu A.2: PARTIAL.** Công nhận nội dung, giá, thông số và CTA đã hoàn thành. Chờ khép khoảng trống về trạng thái biến thể bằng cùng bản sửa tối thiểu của A.3.

## A.3 — Purchase Actions

| Yêu cầu | Trạng thái | Bằng chứng và giới hạn |
| --- | --- | --- |
| Chọn biến thể và số lượng | COMPLETE đối với biến thể đang bán | E.2/E.4 đã xác minh lựa chọn màu/size, đặt lại số lượng khi đổi biến thể, số nguyên và giới hạn tồn. `productDetailPage/index.jsx:61–86,226–282` dùng tồn của biến thể được chọn. Lọc trạng thái bán là khoảng trống riêng bên dưới. |
| Thêm giỏ và Mua ngay | COMPLETE với hàng hợp lệ | E.2, F.4 và J.3 có bằng chứng lưu đúng biến thể/số lượng, cập nhật giỏ, chuyển Checkout và chặn bấm lặp khi đang chuyển trang. “Mua ngay” dùng giỏ hiện hành theo nghiệp vụ đã nghiệm thu. |
| Thêm/xóa yêu thích | COMPLETE | E.2 xác minh Customer thêm/xóa và đồng bộ; Guest nhận hướng dẫn đăng nhập. J.3 xác minh mở Wishlist từ tài khoản. |
| Hết hàng | COMPLETE với dữ liệu tồn hiện thời đã tải | UI khóa nút mua khi tồn bằng 0 và chặn số lượng vượt tồn. Checkout kiểm tồn thực tế lần nữa. |
| Sản phẩm ngừng bán hoặc không còn tồn tại | PARTIAL | `Backend/routes/productRoutes.js:867–876` chặn chi tiết công khai bằng điều kiện `p.status = 1`. `productDetailPage/index.jsx:37–58` chỉ ghi log khi API thất bại. Trên lần mở trực tiếp trả 404, trang có thể dừng ở thông báo đang tải. |
| Biến thể ngừng bán | PARTIAL | `Backend/routes/productRoutes.js:820–839` lấy biến thể theo sản phẩm nhưng không chọn/lọc `pv.status`. UI quyết định khả năng mua theo tồn và có thể cho thêm biến thể đã tắt vào giỏ. A1 chặn việc tạo đơn tại Checkout, nên ảnh hưởng xác nhận được là người dùng chỉ biết khi đặt đơn. |
| Đồng bộ và thông báo lỗi | PARTIAL | E.2/F.4 xác minh toast, cập nhật giỏ và giữ giỏ khi Checkout lỗi. Riêng lỗi tải Product Detail chưa có trạng thái hiển thị như trên. Giá và tồn trong giỏ là snapshot; đồng bộ tức thời trước Checkout thuộc backlog riêng. |
| Bảo toàn kiểm tra Checkout A1 | COMPLETE | `Backend/routes/orderRoutes.js:99–133` vẫn khóa dòng, đối chiếu cặp sản phẩm–biến thể, hai trạng thái bán và tồn. Hotfix 7.3.0A có 12/12 ca tích hợp MariaDB cách ly, gồm không ghi đơn/trừ tồn khi từ chối và gửi lại token đã commit. |

**Đề xuất nghiệm thu A.3: PARTIAL.** Các thao tác cốt lõi đã hoạt động cho đầu vào hợp lệ. Checkout đã bảo vệ dữ liệu. Hai khoảng trống trước Checkout có thể làm người mua chọn hàng không còn bán hoặc bị kẹt ở trạng thái tải.

## Phạm vi sửa tối thiểu chờ duyệt

1. Chỉ trả biến thể đang bán cho Product Detail công khai và đếm tồn cùng phạm vi, giữ dữ liệu đầy đủ ở API Admin. Kiểm tra ca biến thể tắt còn tồn, không có biến thể đang bán, và giỏ cũ vẫn bị A1 chặn tại Checkout.
2. Hiển thị trạng thái “Không tìm thấy sản phẩm” khi nhận 404 và trạng thái lỗi có thử lại khi tải thất bại. Không giữ nội dung và thao tác mua của sản phẩm trước khi yêu cầu mới thất bại.

Các đề xuất như giá theo biến thể, kiểm tồn thời gian thực trong giỏ và gallery nhiều ảnh không phải điều kiện để hoàn thành bản sửa này. Dừng chờ phê duyệt trước Phase 7.3A.4.

## Cập nhật nghiệm thu 7.3A.2–A.3R

### Nguyên nhân và bản sửa

- Truy vấn chi tiết công khai trước đây cộng tồn và trả biến thể theo mã sản phẩm mà chưa lọc trạng thái bán. Cả endpoint theo slug và ID nay chỉ trả biến thể có `status = 1`, đồng thời chỉ cộng tồn của các biến thể đó. Endpoint Admin giữ danh sách và tồn đầy đủ.
- Product Detail trước đây chỉ ghi log khi tải thất bại. Trang nay hiển thị riêng trạng thái đang tải, nội dung đã tải, không tìm thấy (404) và lỗi tải có nút Thử lại. Mỗi slug có vòng đời riêng và yêu cầu cũ được hủy khi chuyển trang. Nếu không có biến thể đang bán, trang hiển thị “Không khả dụng” và khóa nút mua.
- Storefront lưu giỏ vào `localStorage`. Backend hiện không có endpoint Add to Cart hoặc cập nhật số lượng. Product Detail kiểm tra biến thể qua API công khai trước Thêm vào giỏ hoặc Mua ngay. Cart kiểm tra khi người dùng thay đổi số lượng. Yêu cầu lỗi hoặc biến thể ngừng bán không ghi thay đổi vào giỏ và không xóa dòng đã lưu. Khi nhập số lượng bằng bàn phím, kiểm tra diễn ra lúc rời trường hoặc nhấn Enter. Checkout A1 vẫn xác minh trạng thái và tồn trong giao dịch.

### Tệp thay đổi

- `Backend/routes/productRoutes.js` và `Backend/test/productDetailAvailability.integration.test.js`.
- `Frontend/src/pages/productDetailPage/index.jsx`, `Frontend/src/pages/productDetailPage/style.scss` và `Frontend/src/pages/cartPage/index.jsx`.
- Báo cáo xác minh này.

### Bằng chứng kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| API thật với MariaDB cách ly | PASS. Một test tích hợp bao phủ ID/slug, biến thể đang bán và ngừng bán cùng còn tồn, chỉ biến thể ngừng bán có tồn, sản phẩm ngừng bán trả 404, Admin yêu cầu xác thực và vẫn nhận đủ tồn, cập nhật trạng thái biến thể trong fixture. |
| Chrome với fixture HTTP và mô phỏng lỗi mạng XHR | PASS. Kiểm tra 404, 500 và thử lại, lỗi mạng và thử lại, chuyển slug khi phản hồi cũ còn chậm, trạng thái không khả dụng, thêm giỏ hợp lệ, từ chối thêm và cập nhật số lượng với biến thể vừa ngừng bán, cập nhật số lượng bằng nút và bàn phím, Mua ngay chuyển đến Checkout đúng số lượng. |
| Targeted regression | 9/9 PASS cho public paddle specs, dữ liệu Cart và trình bày ảnh Product Detail. Hai file JSX thay đổi qua ESLint. `git diff --check` PASS. |
| Checkout A1 và hotfix A5 | Source của hai hotfix được giữ nguyên trong lần sửa này. Tái sử dụng bằng chứng 12/12 ca Checkout MariaDB cách ly từ 7.3.0A. |

### Hạn chế và kết luận

Kiểm tra trước khi ghi giỏ dựa trên thông tin tại thời điểm thao tác. Checkout vẫn quyết định theo tồn kho và trạng thái tại thời điểm đặt hàng. Kiểm thử Chrome chỉ chuyển tới Checkout, không tạo đơn. Gallery giữ trạng thái **DEFERRED**, không áp dụng migration và không ghi database chính.

- **A.2 — PASS, đề xuất CLOSED.** Thông tin biến thể và tồn kho công khai phản ánh phạm vi đang bán.
- **A.3 — PASS, đề xuất CLOSED.** Các thao tác mua chặn biến thể ngừng bán, giữ dữ liệu giỏ khi bị từ chối và xử lý được lỗi tải, thử lại và chuyển sản phẩm.

Dừng chờ phê duyệt trước Phase 7.3A.4.
