# Phase 7.2D.3 — Pagination & Catalog Final UAT

**Phase 7.2D.3: PASS. Phase 7.2D: PASS.** · 03/12/2026.

## Thay đổi

- Phân trang Premium Forest có nút đầu, trước, sau và cuối bằng icon outline. Trang hiện tại có nền xanh và `aria-current`. Desktop hiển thị dấu ba chấm cho các khoảng bị lược. Mobile ưu tiên trang hiện tại, trang liền kề và các nút đầu/cuối. Kết quả một trang chỉ hiện dòng tổng hợp từ API.
- Chuyển trang giữ bộ lọc, từ khóa và sort trong URL. Khi người dùng chủ động bấm nút phân trang, tiêu đề kết quả nhận focus và cuộn đến ngay dưới Sticky Header. Reload và Back/Forward khôi phục trang từ URL. Đổi bộ lọc hoặc sort về trang 1.
- Catalog dùng skeleton tương ứng lưới Product Card, trạng thái rỗng có hành động theo ngữ cảnh và lỗi tải có nút thử lại truy vấn hiện tại. Trang vượt giới hạn có nút về trang hợp lệ.
- Mobile và tablet dùng drawer native chứa cùng Filter Sidebar và cùng URL state. Drawer hiện số bộ lọc, cuộn nội dung riêng, có nút xóa lọc và trả focus khi đóng. Bộ lọc vẫn áp dụng theo cách hiện có.

## Kết quả kiểm thử

- Chrome smoke đạt tại **390px, 768px, 1440px, 1920px**, không tràn ngang. Kiểm tra danh sách chung, route danh mục, tìm kiếm, Sale Off và thương hiệu. Điều hướng từ Mega Menu và Homepage mở đúng phạm vi.
- Dữ liệu thật trả **1–12**, **13–24** và **133–134** trong 134 sản phẩm. Nút đầu/cuối disabled đúng giới hạn. Mỗi lần chuyển trang quan sát được gửi **1 request Catalog**. Khi đổi trang bằng bàn phím trong kết quả có bộ lọc, URL giữ đúng tìm kiếm, thương hiệu và sort. Reload, Back/Forward và reset khi đổi sort đều đạt. Zocker chỉ có 5 mục nên cụm nút được ẩn.
- Fixture trình duyệt xác nhận 12 skeleton trong lúc chờ, lỗi tải tách khỏi kết quả rỗng và Retry gọi đúng truy vấn. Kết quả rỗng thật không hiện phân trang. Kiểm tra khôi phục từ `/saleoff?page=999` về trang cuối đạt.
- Drawer hiển thị đúng số bộ lọc, cuộn bên trong, xóa lọc và đóng qua nút hoặc Escape. Sticky Header không che drawer. Wishlist thêm/xóa với fixture auth/API, thêm giỏ qua localStorage và điều hướng chi tiết sản phẩm thật đều đạt. Chrome không ghi nhận lỗi console trong smoke Catalog.
- Targeted tests **10/10**, ESLint, frontend build và `git diff --check` đạt. Giữ bằng chứng đã đạt của Phase 7.2D.1 và 7.2D.2. Không sửa Backend hay ghi dữ liệu database.

## Tệp thay đổi và ảnh nghiệm thu

- `Frontend/src/pages/productPage/{index.jsx,CatalogFilterPanel.jsx,CatalogResults.jsx,catalogLocation.js,style.scss}`
- `Frontend/test/catalogLocation.test.js`, báo cáo này và ảnh trong `outputs/phase-7.2d3/`.

[Pagination desktop](../../outputs/phase-7.2d3/pagination-desktop.webp) · [Catalog desktop](../../outputs/phase-7.2d3/catalog-desktop.webp) · [Catalog mobile](../../outputs/phase-7.2d3/catalog-mobile.webp) · [Mobile Filter Drawer](../../outputs/phase-7.2d3/mobile-filter-drawer.webp) · [Empty State](../../outputs/phase-7.2d3/empty-state.webp)

Skeleton dùng 12 vị trí theo kích thước trang mặc định. Trang cuối hoặc bộ lọc ít kết quả có thể rút ngắn lưới khi dữ liệu về. Không ghi nhận blocker. Dừng chờ nghiệm thu trước Phase 7.2E.
