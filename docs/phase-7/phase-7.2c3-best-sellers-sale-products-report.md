# Phase 7.2C.3 — Sản phẩm bán chạy và ưu đãi nổi bật

**PASS** · 03/12/2026.

## Dữ liệu và API

- Truy vấn chỉ đọc ghi nhận 5 đơn Pending, 2 Confirmed, 1 Completed và 2 Cancelled. Đơn Completed có một dòng với số lượng 1. Tất cả và Vợt hiển thị đúng một thẻ bán chạy. Giày, Trang phục và Phụ kiện hiển thị tối đa 8 sản phẩm mới còn hàng.
- `GET /api/products/best-sellers[?category=<slug>]` trả `{ mode, items }`. Thống kê toàn thời gian theo `product_id` từ chi tiết đơn Completed. Tổng bán và tồn kho được tổng hợp riêng trước khi nối. Sản phẩm phải đang hoạt động và có biến thể hoạt động còn hàng. Category lọc theo cây danh mục hoạt động trước giới hạn 8. Thứ tự giảm dần theo tổng bán, ngày tạo và ID. API chỉ trả thông tin cần cho thẻ sản phẩm và chế độ hiển thị.
- API trả `best_sellers` khi có kết quả thật, kể cả chỉ có 1–7 mục. Nếu không có, `featured` chọn sản phẩm mới còn hàng theo ngày tạo và ID trong cùng phạm vi. Homepage cập nhật tiêu đề và mô tả. Lỗi API có nút Thử lại và phản hồi lỗi độc lập. Xem tất cả mở Catalog theo phạm vi danh mục hiện hành.
- Ưu đãi dùng `GET /api/products/catalog?sale_only=true&sort=stock_first&limit=8`. Giữ điều kiện giá gốc dương và cao hơn giá bán. Sort ưu tiên biến thể hoạt động còn hàng trước ngày tạo và ID. Dữ liệu có 37 sản phẩm ưu đãi hợp lệ và còn hàng. Homepage hiển thị 8 mục với giá gốc, giá bán và phần trăm giảm từ Product Card. CTA mở `/saleoff`.

## Kiểm thử

- Backend **6/6 PASS**. Fixture MySQL dạng CTE chạy chỉ đọc, kiểm tra cộng số lượng nhiều đơn, loại trạng thái không hợp lệ, biến thể, không nhân số lượng, danh mục nhiều cấp, tồn kho, sản phẩm disabled, thứ tự khi đồng hạng, limit và fallback khi không có đơn hoàn thành. Catalog query regression và kiểm tra cú pháp đạt.
- Frontend **7/7 PASS** cho Hero Slider và Store Navigation. Chrome kiểm tra thêm đổi tab, loading, empty, error, retry và request chậm bị hủy bằng fixture trình duyệt. Đã xác minh Product Detail, wishlist thêm/xóa và badge với fixture auth/API, thêm giỏ hàng và badge bằng localStorage.
- Chrome **390px, 768px, 1440px** hiển thị grid 2, 3 và 4 cột. Tab mobile cuộn trong container. Hai section có cùng chiều rộng nội dung, trang không tràn ngang.
- Header đầy đủ đúng thứ tự Tab Giỏ hàng → Yêu thích → Tài khoản. Dropdown rộng 292px và mép phải khớp nút trong viewport ở 1440px. Đã kiểm tra Escape và Mobile Drawer. Sticky Header hiển thị Giỏ hàng → Yêu thích ở cả desktop và mobile sau khi bật lại nút Yêu thích đã có.
- Kiểm tra điều hướng cả bốn CTA Hero theo cấu hình 1/2/1, gồm CTA vợt mở phạm vi danh mục thực tế. Arial 700 được xác nhận trên ba slide. Ảnh Hero tạm tiếp tục chờ duyệt trong Phase 7.2C.1.
- Network ở Homepage khi chưa đăng nhập ghi nhận **8 request API** lúc tải ban đầu. Hai request mới tải hai section. Sáu request còn lại gồm menu, danh mục và bốn truy vấn ảnh danh mục hiện có với limit 3. Mỗi lần đổi tab phát một request Best Sellers. Không gọi danh sách catalog đầy đủ hoặc API chi tiết từng sản phẩm khi render.
- ESLint liên quan, frontend build và `git diff --check` đạt.

## Tệp thay đổi và ảnh nghiệm thu

- `Backend/routes/productRoutes.js`, `Backend/services/{bestSellersQuery,catalogQuery}.js`, `Backend/test/bestSellersQuery.test.js`
- `Frontend/src/api/productApi.js`, `Frontend/src/components/productSection/{index.jsx,style.scss}`, `Frontend/src/components/header/style.scss`
- Báo cáo này và ảnh trong `outputs/phase-7.2c3/`.

[Desktop Best Sellers](../../outputs/phase-7.2c3/desktop-best-sellers.webp) · [Desktop ưu đãi](../../outputs/phase-7.2c3/desktop-sale-products.webp) · [Tablet](../../outputs/phase-7.2c3/tablet-best-sellers.webp) · [Mobile](../../outputs/phase-7.2c3/mobile-best-sellers.webp)

Dừng chờ nghiệm thu trước Phase 7.2C.4.
