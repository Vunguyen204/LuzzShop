# Phase 7.3A.4 — Sản phẩm liên quan

**Kết luận nghiệm thu: PASS.**

## Phương án và quy tắc

Catalog hiện có cung cấp lọc danh mục nhưng chưa kết hợp loại sản phẩm đang xem, ưu tiên thương hiệu và giới hạn bốn kết quả đủ tồn. Endpoint công khai `GET /api/products/:id/related` dùng một truy vấn, tái sử dụng bộ phân giải đường dẫn ảnh và thứ tự mới nhất của catalog sau khi ưu tiên cùng thương hiệu. Khi thời điểm tạo trùng nhau, ID giảm dần quyết định thứ tự.

Truy vấn chỉ lấy sản phẩm đang bán có cùng ID danh mục và tổng tồn dương từ biến thể đang bán. Sản phẩm đang xem bị loại và các biến thể được gộp theo sản phẩm trước khi giới hạn bốn kết quả. Danh mục ít kết quả trả đúng số lượng. Lỗi truy vấn trả HTTP 500 với thông báo chung.

Trang chi tiết tái sử dụng Product Card và dẫn khách vào trang chi tiết để mua. Khu vực liên quan tải độc lập, ẩn khi rỗng hoặc API lỗi, và hủy yêu cầu cũ khi chuyển sản phẩm. Bố cục dùng bốn cột desktop và hai cột mobile tại 390px.

## Tệp thay đổi

- `Backend/routes/productRoutes.js`
- `Backend/test/productDetailAvailability.integration.test.js`
- `Frontend/src/pages/productDetailPage/RelatedProducts.jsx`
- `Frontend/src/pages/productDetailPage/index.jsx`
- `Frontend/src/pages/productDetailPage/style.scss`

## Kiểm thử và giới hạn

- **MariaDB cách ly, 2/2 PASS.** Bao phủ hồi quy API chi tiết, ưu tiên thương hiệu, thứ tự ổn định khi trùng ngày, loại sản phẩm đang xem, khác danh mục, ngừng bán hoặc hết tồn khả dụng, gộp nhiều biến thể, giới hạn bốn, trả một hoặc không có kết quả và từ chối mã sai định dạng.
- **Chrome với fixture HTTP, PASS.** 1440px có bốn cột, 390px mô phỏng mobile có hai cột, cả hai không tràn ngang. Liên kết thẻ mở đúng chi tiết. Kết quả cũ không xuất hiện sau khi điều hướng nhanh. Phản hồi rỗng và HTTP 500 đều ẩn khu vực. Thêm vào giỏ vẫn ghi đúng sản phẩm khi API liên quan lỗi.
- **ESLint frontend và `git diff --check`, PASS.**

Dữ liệu ví dụ chỉ tồn tại trong môi trường kiểm thử cách ly. Kiểm thử giao diện dùng Chrome với viewport mô phỏng, chưa xác minh trên thiết bị di động thật. Sản phẩm không có danh mục hoặc không có sản phẩm đủ điều kiện sẽ không có khu vực liên quan. Hotfix A1/A5 và logic A.2–A.3 giữ nguyên. Product Gallery vẫn **DEFERRED**.

Dừng chờ phê duyệt trước Phase 7.3A.5.
