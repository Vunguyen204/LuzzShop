# Phase 7.2E.1 — Product Detail Layout & Image Presentation

**PASS** · 03/12/2026.

## Thay đổi

- Đồng bộ chiều rộng, lề và breadcrumb với Catalog. Desktop dùng hai cột 45/55 sau khi trừ khoảng cách giữa cột. Tablet và mobile xếp ảnh trước thông tin. Giới hạn ảnh mô tả theo chiều rộng phần nội dung.
- Gallery dùng khung vuông, `object-fit: contain`, badge giảm giá đỏ và thumbnail phía dưới. Hiển thị ảnh biến thể đang chọn và ảnh bìa có sẵn, loại URL trùng và ảnh thumbnail tải lỗi. Dải thumbnail ẩn khi chỉ còn một ảnh. Ảnh chính và lightbox dùng cơ chế `ProductImage` hiện có.
- Lightbox native mở qua ảnh hoặc nút phóng to, hỗ trợ nút đóng, Escape, click backdrop, khóa cuộn và trả focus.

## Kiểm thử

- Chrome **390px, 768px, 1440px** đạt. Trang và ảnh mô tả không tràn ngang. Khung ảnh Sypik Triton 5 Pro vuông ở cả ba viewport. Giày Zocker Aspire Speed có 18 biến thể, hiển thị nhóm size và ảnh mô tả nằm dưới Sticky Header sau khi cuộn.
- Vợt Sypik có ba màu. Chọn thumbnail bằng bàn phím đổi ảnh hiển thị. Khi chọn Dreamviolet, ảnh chính về đúng ảnh biến thể. Phát sinh lỗi ảnh trong trình duyệt xác nhận fallback về ảnh bìa. Tất Kamito Training có một ảnh, badge `-21%`, ẩn thumbnail và dùng placeholder khi ảnh lỗi.
- Lightbox desktop và mobile hiển thị trong viewport. Đã xác minh khóa cuộn, focus nút đóng, đóng bằng nút, Escape và backdrop. Thêm giỏ ở biến thể Dreamviolet lưu đúng số lượng 2, Mua ngay mở `/checkout`. Thao tác thử dùng giỏ local và không tạo đơn hàng.
- Targeted tests **2/2 PASS**, ESLint, frontend build và `git diff --check` đạt.

## Tệp và ảnh nghiệm thu

- `Frontend/src/pages/productDetailPage/{index.jsx,style.scss,ProductGallery.jsx,productImages.js}`
- `Frontend/test/productImages.test.js`, báo cáo này và ba ảnh trong `outputs/phase-7.2e1/`.

[Desktop 1440px](../../outputs/phase-7.2e1/product-detail-desktop.webp) · [Mobile 390px](../../outputs/phase-7.2e1/product-detail-mobile.webp) · [Lightbox](../../outputs/phase-7.2e1/product-detail-lightbox.webp)

Gallery hiện dùng ảnh bìa và ảnh của biến thể đang chọn từ API. Quản lý nhiều ảnh theo sản phẩm thuộc Phase 7.3A.1. Dừng chờ nghiệm thu trước Phase 7.2E.2.
