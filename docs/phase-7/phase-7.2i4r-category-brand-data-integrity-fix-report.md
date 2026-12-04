# Phase 7.2I.4R — Category & Brand Data Integrity Fix

**Kết luận I.4R và toàn nhóm I.4: PASS.** Hai điều kiện còn lại của I.4 đã được xác minh qua API thật trên MariaDB cô lập.

## Nguyên nhân và thay đổi

- POST/PUT danh mục bỏ qua `parent_id` và `description` dù schema đã có hai cột nullable. API nay lưu hai trường. PUT bỏ trường thì giữ giá trị hiện có, gửi `null` hoặc chuỗi rỗng thì xóa giá trị. Danh mục cha phải tồn tại và không được tự tham chiếu hoặc tạo vòng lặp. Việc kiểm tra và ghi dùng cùng transaction, khóa hàng theo thứ tự khóa chính để tuần tự hóa các lần đổi cha đồng thời.
- PUT thương hiệu trước đây dùng `logo_url ?? null`, khiến payload thiếu trường ghi logo thành `NULL`. API nay giữ logo đã lưu nếu bỏ trường và tiếp tục hỗ trợ `null` tường minh. Logic xử lý ảnh khi slug thay đổi giữ nguyên.
- Frontend chỉ bỏ ghi chú tạm thời về việc Backend chưa lưu danh mục cha và mô tả. Payload và giao diện còn lại giữ nguyên. Không cần migration.

## Bằng chứng kiểm thử

- Targeted backend integration **1/1 PASS** qua HTTP, middleware xác thực và MariaDB 11.5 loopback. GET đọc lại đúng cha, mô tả, thứ tự và trạng thái sau POST/PUT. Bỏ trường giữ dữ liệu; xóa tường minh trả về `NULL`.
- API từ chối cha không tồn tại, kiểu không hợp lệ, tự tham chiếu và chu trình gián tiếp. Hai PUT đồng thời muốn gán cha cho nhau nhận HTTP 200 và 400. PUT gây lỗi SQL giữ nguyên cha và mô tả đã lưu. Ca xóa danh mục hợp lệ vẫn đạt.
- PUT thương hiệu có logo giữ đúng `/images/wikia.png` khi đổi tên hiển thị sang Wika với slug `Wikia` giữ nguyên. Ca PUT lỗi giữ toàn bộ hàng. Xóa logo tường minh và cập nhật/xóa thương hiệu vốn không có logo đều đạt.
- Targeted frontend tests **2/2**, ESLint, frontend build và `git diff --check` đạt. Tái sử dụng Chrome UAT I.4 cho giao diện.
- Schema kiểm thử tái tạo các cột và khóa liên quan bằng dữ liệu mẫu. Database thật chỉ được đọc schema. Tiến trình MariaDB và thư mục kiểm thử đã được dọn.

## Tệp sửa

- `Backend/routes/categoryRoutes.js`
- `Backend/routes/brandRoutes.js`
- `Backend/test/taxonomyIntegrity.integration.test.js`
- `Frontend/src/components/adminTaxonomy/TaxonomyModal.jsx`

## I.4R.1 — Đồng bộ icon danh mục

**PASS.** Bảng Admin dùng ánh xạ icon Mega Menu cho bốn danh mục chính. Slug `quan` và `ao` dùng icon Quần và Áo; hàng con giữ thụt lề. Danh mục mới dùng icon danh mục mặc định. Chrome 390px và 1440px xác nhận cả bảy hàng mẫu có icon 18px màu `#006B3C` và không tràn ngang cấp trang. ESLint, frontend build và `git diff --check` đạt. Ảnh desktop: `outputs/phase-7.2i4/category-icons-desktop.webp`.
