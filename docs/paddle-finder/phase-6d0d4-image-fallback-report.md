# Phase 6D.0D.4 — Ảnh dự phòng sản phẩm

**PASS cho fallback ảnh.** Thêm placeholder PNG 480×480, 6.692 byte, nền trung tính và dòng **Chưa có hình ảnh**. Component `ProductImage` tái sử dụng `assetUrl` để xử lý đường dẫn ảnh thật. Khi ảnh trống hoặc tải lỗi, component thử nguồn tiếp theo. Nếu placeholder cũng lỗi, component dừng tải. Khi SKU/màu/cỡ được chọn cung cấp URL khác, chuỗi thử được đặt lại. Placeholder là asset Frontend, không đi vào payload hay database. [ProductImage](../../Frontend/src/components/productImage/index.jsx) · [Placeholder](../../Frontend/public/images/no-image.png)

## Vị trí áp dụng

- Thẻ sản phẩm, thẻ kết quả Paddle Finder và thẻ sản phẩm Chatbot. [ProductCard](../../Frontend/src/components/productCard/index.jsx) · [Finder](../../Frontend/src/components/paddleRecommendationCard/index.jsx) · [Chatbot](../../Frontend/src/components/chatbotWidget/index.jsx)
- Trang chi tiết gồm ảnh chính, thumbnail và ảnh trong phần mô tả. Thứ tự biến thể → sản phẩm → placeholder. [Product Detail](../../Frontend/src/pages/productDetailPage/index.jsx)
- Giỏ hàng, yêu thích, checkout và ảnh đơn hàng. [Cart](../../Frontend/src/pages/cartPage/index.jsx) · [Wishlist](../../Frontend/src/pages/wishListPage/index.jsx) · [Checkout](../../Frontend/src/pages/checkOutPage/index.jsx) · [Profile](../../Frontend/src/pages/profilePage/index.jsx) · [Admin đơn hàng](../../Frontend/src/pages/adminOrderPage/index.jsx)
- Admin sản phẩm, biến thể và danh sách thông số vợt. Các form giữ đường dẫn ảnh thật và tiếp tục xem trước tệp người dùng chọn. [Admin sản phẩm](../../Frontend/src/pages/adminProductPage/index.jsx) · [Admin biến thể](../../Frontend/src/pages/adminVariantPage/index.jsx) · [Admin thông số](../../Frontend/src/pages/adminPaddleSpecsPage/index.jsx)

Recommendation History hiện hiển thị nội dung bằng văn bản và không render ảnh. Không thêm ảnh hoặc đổi bố cục ở đó. Banner, logo và preview tệp local của Bulk Import giữ cơ chế hiện có. [Recommendation History](../../Frontend/src/pages/recommendationHistoryPage/index.jsx)

## Kiểm thử và giới hạn

- **Chrome 390 và 1440 px PASS** cho trang chi tiết với API/ảnh giả lập trên loopback. Kiểm tra ảnh hợp lệ, NULL, chuỗi trắng, HTTP 404 ở ảnh biến thể/ảnh chính, chuyển qua lại giữa các biến thể, thumbnail và placeholder trả 404. Khi hết nguồn, không phát sinh lượt tải lặp.
- **7/7 targeted tests PASS** cho API URL config và Paddle Finder. ESLint, Vite build và `git diff --check` PASS.
- **Giới hạn layout:** Trong fixture Chrome 390 px, trang chi tiết có chiều rộng nội dung 480 px với cả ảnh hợp lệ và placeholder. Ở 1440 px, cả hai trường hợp là 1440 px. Fallback không làm tăng tràn ngang trong fixture. Layout trang chi tiết không nằm trong phạm vi sửa.
- Kiểm thử browser tập trung vào component dùng chung qua trang chi tiết. Các vị trí khác được kiểm tra qua source, lint và build. Không chạy full regression, ghi database, tải ảnh sản phẩm hoặc sửa Backend.
