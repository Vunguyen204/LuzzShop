# Phase 7.2I.4 — Category & Brand Management Refinement

**Kết luận CONDITIONAL PASS.** Các yêu cầu giao diện đã đạt trên fixture HTTP. Hai giới hạn Backend hiện có ảnh hưởng đến khả năng lưu danh mục cha, mô tả và bảo toàn logo khi cập nhật thương hiệu.

## Thay đổi

- Hai trang dùng chung giao diện Premium Forest, ba KPI toàn danh sách, tìm tên/slug, lọc trạng thái, xóa bộ lọc và số kết quả. Bảng gộp tên với slug. Danh mục cha và con hiển thị theo quan hệ API; con vẫn xuất hiện khi cha không khớp bộ lọc.
- Modal thêm, sửa và xác nhận xóa dùng stylesheet của I.3B. Label nằm trên trường, lỗi gần trường nếu API xác định được. Modal hỗ trợ Tab, Shift+Tab, Escape, trả focus và chặn gửi lặp. Danh sách và KPI tải lại sau khi API xác nhận thành công.
- Brands giữ nguyên slug người dùng chưa sửa. Không thêm trường quản lý logo hoặc số lượng sản phẩm.

## Kiểm thử

- Chrome 390/768/1440px. Bảng danh mục rộng 760px cuộn trong vùng 342px ở 390px, trang không tràn ngang. Modal mobile cuộn riêng phần thân và nút lưu vẫn thấy. Tab/Shift+Tab, Escape và focus restoration đạt.
- Lọc danh mục theo slug và trạng thái giữ đúng hàng con ngay cả khi hàng cha bị loại. Tìm thương hiệu theo tên/slug và lọc trạng thái có kết quả và trạng thái rỗng đúng. Thử lại HTTP 503 và tải chậm được xác minh. KPI không đổi theo bộ lọc.
- Fixture xác minh POST/PUT thành công và thất bại cho cả hai trang, DELETE thành công và từ chối do ràng buộc. Lỗi giữ giá trị đã nhập và KPI. Submit lặp chỉ tạo một request. Tạo, ẩn, xóa đưa KPI lần lượt qua 3/2/1, 3/1/2, 2/1/1. Thương hiệu mẫu Wika giữ chính xác slug `Wikia` trong PUT.
- Targeted tests 4/4, ESLint, frontend build và `git diff --check` đạt.

## Giới hạn Backend hiện có

- SQL POST/PUT danh mục không ghi `parent_id` và `description`. Form giữ payload cũ và hiển thị giới hạn cạnh nhóm trường. Fixture mô phỏng đúng giới hạn: PUT nhận giá trị mới, GET vẫn trả quan hệ và mô tả cũ.
- PUT thương hiệu ghi `logo_url ?? null`, trong khi payload form hiện hành không gửi trường này. Có nguy cơ mất logo đã lưu khi sửa thương hiệu có logo. Đây là phát hiện qua đọc source; fixture dùng thương hiệu không có logo. Backend và payload giữ nguyên theo phạm vi I.4.
- Các ca ghi chỉ dùng fixture. Không sửa dữ liệu danh mục, thương hiệu thực tế hoặc ghi database chính.

## Tệp và ảnh

- `Frontend/src/pages/adminCategoryPage/index.jsx`, `Frontend/src/pages/adminBrandPage/index.jsx`. Bỏ hai stylesheet cũ của các trang vì đã dùng chung stylesheet mới.
- `Frontend/src/components/adminTaxonomy/{index.jsx,TaxonomyModal.jsx,listing.js,style.scss}`
- `Frontend/test/adminTaxonomy.test.js`
- `outputs/phase-7.2i4/` gồm danh mục desktop, thương hiệu tablet và modal danh mục mobile.
