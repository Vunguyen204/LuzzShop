# Phase 7.3A.5A — Khả năng triển khai đánh giá sản phẩm

**Khuyến nghị IMPLEMENT.** Phạm vi đề xuất khả thi với một bảng mới, một khu vực ở Product Detail và một màn hình kiểm duyệt tối giản trong Admin. Việc rà soát dựa trên migration và mã nguồn trong repository.

## 1. Schema hiện có

Các migration 001–008 và route sản phẩm hiện tại chưa có bảng hoặc API đánh giá của khách hàng. Các trường `review_*` trong [migration 001](../../Database/migrations/001_create_paddle_specs.up.sql) phục vụ xác minh thông số vợt. Cần migration mới cho `product_reviews` với khóa chính, khóa ngoại `user_id` và `product_id`, `rating` nguyên từ 1 đến 5, `comment` văn bản, `is_visible` mặc định bật, `created_at` và `updated_at`. Dùng ràng buộc duy nhất `(product_id, user_id)` và chỉ mục `(product_id, is_visible, created_at, review_id)` cho truy vấn công khai. Đối chiếu DDL MariaDB khi soạn migration để xác nhận kiểu khóa và chính sách xóa hiện hành.

## 2. API và điểm tích hợp tối thiểu

| Đối tượng | API đề xuất | Hành vi |
| --- | --- | --- |
| Công khai | `GET /api/products/:id/reviews` | Với sản phẩm đang bán, trả danh sách phân trang mới nhất trước, cùng điểm trung bình và tổng số đánh giá hiển thị của toàn sản phẩm. Khi rỗng, trả số lượt 0 và điểm trung bình `null`. Chỉ trả trường cần để hiển thị. |
| Khách hàng | `GET`, `POST`, `PATCH /api/products/:id/reviews/me` | Đọc quyền đánh giá và đánh giá của chính mình, tạo mới hoặc sửa sao và nhận xét. `POST` trùng trả 409. |
| Admin | `GET /api/admin/product-reviews`, `PATCH /api/admin/product-reviews/:reviewId/visibility` | Danh sách phân trang có trạng thái và thao tác ẩn hoặc khôi phục. Payload cập nhật chỉ chấp nhận trạng thái hiển thị. |

Gắn khu vực đánh giá ở [Product Detail](../../Frontend/src/pages/productDetailPage/index.jsx). Tái sử dụng Admin layout, bảng, phân trang và mẫu xác nhận hiện có. API được bổ sung độc lập với payload chi tiết và thao tác mua. Phạm vi gồm sao và văn bản, bỏ qua ảnh, video, phản hồi bình luận và AI.

## 3. Xác minh đã mua và quyền sở hữu

Dùng `EXISTS` trên `orders` nối `order_details` theo `order_id`. Điều kiện gồm `orders.user_id = req.user.user_id`, trạng thái `Completed` và `order_details.product_id = :productId`. Kiểm tra khi tạo và sửa. Đánh giá thuộc sản phẩm nên mọi biến thể đã mua của sản phẩm đều hợp lệ. Đơn vãng lai lưu `user_id = NULL` và không đủ điều kiện. Luồng Checkout đã lưu cả danh tính xác thực và mã sản phẩm trên dòng đơn. `Completed` là trạng thái cuối. [Route đơn hàng](../../Backend/routes/orderRoutes.js#L8) · [Migration Guest Checkout](../../Database/migrations/003_support_guest_checkout.up.sql)

Tái sử dụng `authenticate` và dữ liệu vai trò hiện hành được đọc phía máy chủ. Kiểm tra đúng vai trò Customer và áp dụng điều kiện chủ sở hữu trong truy vấn sửa. Tái sử dụng `requireAdmin` cho API kiểm duyệt. [Middleware xác thực](../../Backend/middleware/authMiddleware.js#L11)

## 4. Bảo mật và toàn vẹn

- Lấy danh tính từ phiên xác thực. Dùng tham số SQL, kiểm tra sao nguyên và giới hạn nhận xét sau khi trim, đề xuất 1–1.000 ký tự. Render nhận xét dưới dạng văn bản thuần và giới hạn kích thước trang.
- Ràng buộc duy nhất xử lý hai yêu cầu tạo đồng thời. Câu lệnh sửa nội dung chỉ cập nhật sao và nhận xét, giữ trạng thái ẩn kể cả khi khách sửa sau kiểm duyệt. Mọi truy vấn công khai áp dụng cùng điều kiện hiển thị cho danh sách, số lượt và điểm trung bình.
- Loại email, số điện thoại, địa chỉ và mã đơn khỏi phản hồi công khai. Trả lỗi chuẩn hóa. Xác nhận chính sách khóa ngoại khi duyệt migration để thao tác xóa tài khoản hoặc sản phẩm không tác động đến dữ liệu đơn hàng hoặc chặn luồng xóa hợp lệ. Một phương án là cascade từ người dùng và sản phẩm **chỉ xuống bản ghi đánh giá**.

## 5. Phạm vi kiểm thử khi triển khai

- MariaDB cách ly: migration, khách có đơn Completed, khách chỉ có đơn chưa hoàn tất hoặc đã hủy, đơn người khác, đơn vãng lai, nhiều biến thể, tạo trùng đồng thời, sửa chính chủ và hành vi khi xóa dữ liệu cha.
- HTTP và UI: phân quyền Customer/Admin, kiểm tra đầu vào, nội dung chứa ký tự HTML, Admin chỉ ẩn/khôi phục, chỉnh sửa không tự khôi phục, danh sách và số liệu đồng bộ khi ẩn hết hoặc khôi phục, phân trang và trạng thái rỗng.

Phần trên ghi kết quả rà soát khả thi ban đầu. Kết quả triển khai Backend sau phê duyệt được ghi dưới đây.

## 6. Triển khai Review Data & Backend

Migration **009** tạo bảng `product_reviews` với khóa ngoại `INT` theo các migration tham chiếu `users` và `products` hiện có. Bảng có khóa duy nhất `(product_id, user_id)`, chỉ mục cho danh sách công khai và các ràng buộc về sao, nhận xét, trạng thái. Khi xóa người dùng hoặc sản phẩm hợp lệ, khóa ngoại chỉ xóa các đánh giá thuộc bản ghi đó. Ràng buộc bảo toàn đơn hàng tiếp tục áp dụng. Ngừng bán chỉ đổi trạng thái sản phẩm và giữ đánh giá.

Các route thực tế theo bảng API trên. Danh sách mặc định 20 bản ghi và giới hạn 50 bản ghi mỗi trang. Public trả mã đánh giá, sao, nhận xét và thời điểm, với số lượt và điểm trung bình từ cùng câu truy vấn. API khách hàng dùng danh tính và vai trò hiện hành từ middleware. Câu lệnh tạo hoặc sửa trực tiếp kiểm tra điều kiện đơn Completed và đúng sản phẩm. Tạo thành công trả 201, trùng trả 409, sửa và cập nhật hiển thị thành công trả 204. Nội dung nhận xét được lưu và trả dưới dạng văn bản. UI ở phase sau cần hiển thị dưới dạng văn bản thuần.

### Tệp thay đổi

- `Database/migrations/009_create_product_reviews.up.sql` và `009_create_product_reviews.down.sql`.
- `Backend/routes/productReviewRoutes.js` và `Backend/server.js`.
- `Backend/test/productReviews.integration.test.js` và báo cáo này.

### Kết quả kiểm thử

**PASS trên MariaDB 11.5 cách ly.** Test tích hợp bao phủ:

- Migration UP và DOWN. So sánh DDL và dữ liệu của bốn bảng fixture `users`, `products`, `orders`, `order_details` trước và sau từng bước. Kiểm tra cascade chỉ xuống đánh giá và khóa ngoại đơn hàng vẫn chặn xóa bản ghi cha đang được tham chiếu.
- Quyền Customer, đúng chủ đơn và sản phẩm trong đơn Completed. Từ chối đơn chưa hoàn tất, đơn vãng lai, mua sản phẩm khác, khách chưa mua và dữ liệu đầu vào sai. Hai yêu cầu tạo đồng thời trả một 201 và một 409.
- Sửa chính chủ, Admin chỉ đổi trạng thái hiển thị. Sửa đánh giá bị ẩn vẫn giữ trạng thái ẩn. Danh sách, điểm trung bình và số lượt thay đổi đúng khi ẩn hoặc khôi phục, kể cả trang ngoài phạm vi và danh sách rỗng.
- API công khai chỉ trả các trường hiển thị. Lỗi truy vấn sau DOWN trả 500 với thông báo an toàn. Kiểm tra cú pháp Node và `git diff --check` đạt.

**Kết luận 7.3A.5A — PASS cho Data & Backend trên môi trường cách ly.** Kiểu khóa và hành vi migration đã được xác minh trên fixture phù hợp schema nguồn. Chưa đối chiếu trực tiếp schema database chính và chưa áp dụng migration tại đó. Hotfix A1/A5 được giữ nguyên, Gallery vẫn tạm hoãn. Dừng chờ phê duyệt trước khi áp dụng migration vào database chính hoặc chuyển sang 7.3A.5B.

## 7. Phase 7.3A.5B — Review UI & UAT

**Kết luận PASS trong môi trường cách ly.** Storefront hiển thị điểm trung bình, số lượt, danh sách phân trang, số sao, ngày và nội dung văn bản. Tên công khai dùng nhãn “Khách đã mua hàng” vì API công khai giữ ẩn danh người viết. Khách đủ điều kiện có thể viết hoặc sửa đánh giá. Form chặn gửi lặp, xử lý đánh giá trùng, tải lại thống kê sau khi lưu và giữ trạng thái ẩn. Mỗi trang chi tiết hủy yêu cầu đánh giá cũ khi điều hướng. Lỗi tải đánh giá có thể thử lại độc lập với thao tác mua.

Admin có mục “Đánh giá sản phẩm” trong nhóm Sản phẩm. Bảng hiển thị tên sản phẩm và người đánh giá cùng nội dung, sao, ngày và trạng thái. Admin xác nhận trước khi ẩn hoặc khôi phục. Chỉ API Admin được bổ sung hai trường tên từ dữ liệu thực. Phản hồi công khai giữ nguyên.

### Tệp thay đổi

- `Frontend/src/api/reviews.js`.
- `Frontend/src/pages/productDetailPage/ProductReviews.jsx`, `reviews.scss` và `index.jsx`.
- `Frontend/src/pages/adminProductReviewsPage/index.jsx` và `style.scss`.
- `Frontend/src/layouts/adminLayout/index.jsx`, `Frontend/src/routes/adminEntry.js` và `Frontend/src/routes/index.jsx`.
- `Backend/routes/productReviewRoutes.js`, `Backend/test/productReviews.integration.test.js` và báo cáo này.

### Kiểm thử

| Phạm vi | Kết quả |
| --- | --- |
| Chrome 1440px và MariaDB 11.5 cách ly, migration 009 UP | PASS. Khách vãng lai được hướng dẫn đăng nhập, khách chưa đủ điều kiện thấy lý do, khách đủ điều kiện tạo và sửa. Yêu cầu trùng nhận 409. Admin được bảo vệ, có thể hủy xác nhận, ẩn và khôi phục. Điểm và số lượt đồng bộ. Sửa lúc bị ẩn không làm đánh giá xuất hiện. Chuỗi HTML/script hiển thị nguyên văn. Điều hướng nhanh không hiện kết quả cũ. Lỗi HTTP 500 của danh sách đánh giá không chặn thêm giỏ. |
| Chrome 390px mô phỏng | PASS. Storefront và Admin không tràn ngang cấp trang, bảng cuộn trong vùng riêng và hộp xác nhận nằm trong viewport. |
| Targeted integration Backend | 1/1 PASS, chạy lại test Reviews vì projection Admin thay đổi. Xác nhận tên sản phẩm và người viết, không trả email, cùng hồi quy quyền, phân trang, thống kê và migration UP/DOWN. |
| Kiểm tra Frontend | 6/6 targeted regression Product Detail và Cart. ESLint các tệp JSX/JS thay đổi và `git diff --check` PASS. |

Kiểm thử Chrome dùng route Reviews thật, xác thực bằng token fixture và MariaDB cách ly. Dữ liệu chi tiết sản phẩm và nhánh HTTP 500 dùng fixture để kiểm tra giao diện. Phân trang đã được kiểm thử ở API, chưa kiểm thử chuyển trang bằng Chrome với danh sách trên 20 đánh giá. Chưa kiểm thử trên thiết bị di động thật.

**Mức sẵn sàng migration 009:** Đủ bằng chứng trên MariaDB cách ly để đề nghị phê duyệt áp dụng. Database chính chưa được đối chiếu DDL hoặc áp dụng migration. Trước khi thực thi trên database chính, cần xác nhận khóa và trạng thái migration tại đích, đồng thời dùng quy trình sao lưu hiện hành. Giữ nguyên hotfix A1/A5, Related Products và trạng thái tạm hoãn Gallery. Dừng chờ phê duyệt trước khi áp dụng migration hoặc chuyển 7.3A.6.

## 8. Phase 7.3A.5C — Migration và kích hoạt

**PASS.** Migration 009 tạo `product_reviews` trên database chính local `luzzshop` (MariaDB 11.5.2). Đề xuất đóng Phase 7.3A.5.

### Preflight, sao lưu và phục hồi

- Xác nhận database trùng cấu hình Backend local, có 22 bảng và 4 trigger. Hai khóa cha `products.product_id` và `users.user_id` là khóa chính `INT` có dấu. Chưa có bảng Reviews hoặc Gallery. Tệp 009 UP chỉ chứa một câu lệnh tạo `product_reviews`.
- Dùng công cụ sao lưu MariaDB của dự án. Bản mới có 204.356 byte. Tệp sao lưu được lưu ngoài repository và chỉ có trong môi trường local. SHA-256 `4019eccb41f6abeb7cf74ba926a65bef04d10cd492267886c2e8aa37ebb77b28`.
- Phục hồi **PASS** trên tiến trình MariaDB cách ly ở cổng riêng. Lần đọc tệp qua PowerShell gặp lỗi handle đầu vào. Sau khi chuyển sang cơ chế mở tệp bằng Node của quy trình phục hồi dự án, bản sao trùng DDL, số dòng, checksum dữ liệu và chữ ký trigger của nguồn. Chạy 009 thành công trên bản phục hồi trước khi áp dụng vào đích.

### Áp dụng và đối chiếu

- Áp dụng 009 UP đúng một lần trên database chính. Kiểm tra không có kết nối khác hoặc giao dịch đang mở tại các điểm kiểm soát. Bật tạm thời chế độ chỉ đọc trong cửa sổ triển khai và khôi phục trạng thái ban đầu sau postflight.
- Sau cập nhật có **23 bảng, 4 trigger và 0 đánh giá**. DDL của bảng mới trùng bản chạy thử trên MariaDB cách ly, gồm khóa chính, hai khóa ngoại, UNIQUE theo sản phẩm–khách hàng, CHECK và chỉ mục. DDL, checksum và số dòng của toàn bộ 22 bảng cũ giữ nguyên.
- Số dòng trước/sau của các bảng chính giữ nguyên gồm 134 sản phẩm, 342 biến thể, 5 người dùng, 12 đơn và 16 dòng chi tiết đơn. Không chạy DOWN hoặc phục hồi đè database chính.

### Smoke Test

- Chrome 1440px với Backend thật trên database chính qua tiến trình smoke giới hạn HTTP đọc. API công khai trả `total_reviews: 0`, `average_rating: null` và danh sách rỗng. Product Detail hiển thị “Chưa có đánh giá”, hiện 4 sản phẩm liên quan từ API và hai nút mua khả dụng.
- API Admin trả 401 khi thiếu xác thực. Với phiên xác thực ngắn hạn riêng của tiến trình smoke, API và trang Admin đều hiển thị danh sách rỗng.
- Smoke kiểm tra trạng thái nút mua và dữ liệu đọc. Không tạo đơn, khách hàng hoặc đánh giá thử trên database chính. UAT thao tác ghi tiếp tục dựa trên bằng chứng A.5A/A.5B trên database cách ly.

Dừng chờ phê duyệt trước Phase 7.3A.6.
