# Phase 7.2D.2 — Catalog Layout & Filter Sidebar

**PASS** · 03/12/2026.

## Thay đổi

- Catalog dùng header xanh nhạt, breadcrumb theo ngữ cảnh và container đồng lề với Homepage. Sidebar rộng 260px trên desktop, cách lưới 24px. Chrome hiển thị 4, 3 và 1 cột tương ứng ở 1440px, 768px và 390px. Các nhóm bộ lọc thu gọn sẵn ở viewport nhỏ và mở inline.
- Sidebar luôn hiển thị cây danh mục từ API. Trang `/category/:slug` chọn sẵn danh mục và hiển thị chip tương ứng. Chỉnh lựa chọn danh mục sẽ chuyển sang `/products?category=…`, bỏ giới hạn của route cũ và reset trang. Bỏ danh mục cuối sẽ giữ nguyên từ khóa, thương hiệu, giá và sắp xếp. Parent và child tiếp tục lọc theo từng slug, với OR trong cùng nhóm như contract cũ.
- Khoảng giá dùng hai đầu kéo hoặc nhập số, kiểm tra theo giới hạn `min_price` và `max_price` hiện có. Không gửi API khi kéo hoặc nhập nháp. Nút Áp dụng cập nhật URL, nút Đặt lại bỏ khoảng giá tùy chỉnh. Các mức giá có sẵn và mức giảm Sale Off vẫn dùng contract cũ.
- Chip có thể xóa bằng bàn phím. Xóa tất cả bỏ các bộ lọc và reset trang, giữ từ khóa và sắp xếp. Brand Logo Strip tiếp tục mở đúng bộ lọc thương hiệu.
- `bestSellersQuery` lấy `brand_name` từ phép nối `brands` sẵn có, áp dụng cho cả bán chạy lẫn fallback. So sánh MySQL chỉ đọc trước/sau xác nhận mọi trường cũ và thứ tự trả về giống nhau, với một sản phẩm bán chạy và tám mục fallback ở danh mục Giày.

## Kiểm thử

- Backend **6/6** và frontend **6/6** đạt. Chrome smoke ở 390px, 768px và 1440px không tràn ngang. Đã kiểm tra khoảng giá hợp lệ và đảo min/max, kết quả rỗng, lọc cha/con kết hợp thương hiệu, thu gọn nhóm mà vẫn giữ lựa chọn, xóa chip, xóa tất cả và Sale Off.
- Kiểm tra điều hướng từ Mega Menu, Homepage và Brand Logo Strip, chọn thêm/bỏ danh mục từ route, reset trang, reload và Back/Forward. Khi vào Catalog từ Mega Menu, cả sáu checkbox đều khả dụng. Chuyển route khi chọn thêm danh mục chỉ gửi **một** request Catalog.
- Catalog khách gửi **4 request API** lúc mở trang, gồm Catalog, nhóm thương hiệu, menu và danh mục dùng chung với Header. Mỗi thay đổi bộ lọc đã áp dụng gửi một request Catalog. Homepage vẫn dùng **9 request API**. `brand_name` dùng cùng dữ liệu truy vấn, không thêm request theo thẻ.
- Kiểm tra cú pháp backend, ESLint liên quan, frontend build và `git diff --check` đạt.

## Tệp và ảnh nghiệm thu

- `Backend/services/bestSellersQuery.js`, `Backend/test/bestSellersQuery.test.js`.
- `Frontend/src/components/breadcrumb/index.jsx`, `Frontend/src/components/productFilter/{index.jsx,filterOptions.js}`, `Frontend/src/pages/productPage/{index.jsx,catalogLocation.js,style.scss}`, `Frontend/test/catalogLocation.test.js`.

[Catalog desktop](../../outputs/phase-7.2d2/catalog-desktop.webp) · [Catalog nhiều bộ lọc](../../outputs/phase-7.2d2/catalog-applied-filters.webp) · [Sidebar và khoảng giá](../../outputs/phase-7.2d2/sidebar-category-price.webp) · [Catalog mobile](../../outputs/phase-7.2d2/catalog-mobile.webp) · [Product Card Homepage](../../outputs/phase-7.2d2/homepage-card-brand.webp)

Thanh kéo dùng thang logarit trên phạm vi giá API. Có thể nhập trực tiếp khi cần giá chính xác. Giao diện sort và pagination thuộc Phase 7.2D.3. Mobile filter drawer thuộc Phase 7.2D.4. Dừng chờ nghiệm thu trước Phase 7.2D.3.
