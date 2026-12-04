# Phase 7.2D.1 — Product Card Redesign

**PASS** · 03/12/2026.

- Product Card dùng chung cho Homepage, Catalog và Sale Off. Khung ảnh vuông dùng `object-fit: contain` và giữ fallback hiện có. Badge giảm giá màu đỏ dạng `-21%` tính từ giá thực tế. Wishlist nằm góc phải, hiển thị viền xanh hoặc trái tim đỏ khi đã chọn.
- Card hiển thị thương hiệu, tên tối đa hai dòng, giá VND, trạng thái tồn kho và nút mua toàn chiều rộng. Nút mua có trạng thái đang xử lý và bị khóa khi hết hàng hoặc thiếu dữ liệu tồn. Luồng chọn biến thể và kiểm tra tồn trước khi thêm giỏ giữ nguyên.
- Chrome **390px, 768px, 1440px** đạt trên cả ba bề mặt. Ảnh giữ tỷ lệ vuông, nút mua hiển thị đầy đủ, badge và wishlist không chồng nhau. Catalog và Sale Off giữ số cột hiện có, gồm một cột tại 390px.
- Kiểm thử trình duyệt bằng fixture đạt cho badge `-21%`, giá thường, hết hàng, thiếu dữ liệu tồn, tên dài, ảnh lỗi và thiếu ảnh, wishlist guest và đã đăng nhập, trạng thái chờ, thêm giỏ và chuyển sang chọn biến thể. Đã kiểm tra điều hướng chi tiết với sản phẩm thật. Fixture wishlist và giỏ hàng dùng bộ nhớ trình duyệt, không ghi database.
- Wishlist targeted tests **3/3 PASS**. ESLint, frontend build và `git diff --check` đạt. Card không phát sinh request chi tiết khi render. Request kiểm tra biến thể cho mua nhanh chỉ thực hiện khi người dùng bấm nút.

**Giới hạn dữ liệu.** API `/api/products/best-sellers` chưa trả `brand_name` cho cả kết quả bán chạy và fallback nổi bật. Hai nhóm này để trống dòng thương hiệu. Catalog và các khu vực ưu đãi hiển thị tên hãng từ API. Có thể bổ sung trường `brand_name` vào projection của endpoint bán chạy khi có phạm vi Backend riêng.

**Tệp đã sửa.** `Frontend/src/components/productCard/{index.jsx,style.scss}` và `Frontend/src/components/productSection/style.scss`. Báo cáo và ảnh nghiệm thu nằm trong `docs/phase-7/` và `outputs/phase-7.2d1/`.

[Card desktop](../../outputs/phase-7.2d1/product-card-desktop.webp) · [Card mobile](../../outputs/phase-7.2d1/product-card-mobile.webp) · [Homepage ưu đãi](../../outputs/phase-7.2d1/homepage-sale-products.webp) · [Catalog](../../outputs/phase-7.2d1/catalog.webp) · [Sale Off](../../outputs/phase-7.2d1/sale-off.webp)

Dừng chờ nghiệm thu trước Phase 7.2D.2.
