# Phase 7.2I.6 — User Management Redesign

**Kết luận CONDITIONAL PASS.** Giao diện đạt trên fixture HTTP. Backend còn thiếu bảo vệ tài khoản quản trị cuối cùng, mức ảnh hưởng cao.

## Giao diện và KPI

- Danh sách dùng Premium Forest, avatar chữ cái đầu, tên/email chung ô, badge vai trò, loading/empty/error và retry. Tìm tên, email, SĐT và lọc vai trò trên toàn mảng trước khi phân trang 20 mục. KPI giữ phạm vi toàn danh sách.
- KPI cũ so sánh với `User`, trong khi truy vấn chỉ đọc xác nhận dữ liệu có một role `Admin` với một tài khoản và role `Customer` với bốn tài khoản. KPI nay dùng danh mục vai trò API và hiển thị Quản trị viên/Khách hàng. Vai trò khác được giữ riêng.
- Modal có thông tin cá nhân và quyền truy cập, dùng kiểu form I.3B. Email chỉ đọc vì PUT thông tin hiện không cập nhật email. Lưu hồ sơ và đổi vai trò dùng hai thao tác riêng theo hai endpoint có sẵn. Đổi vai trò và xóa có xác nhận, chống gửi lặp và giữ dữ liệu khi lỗi.

## Ràng buộc Backend

| Phát hiện từ source hoặc schema | Ảnh hưởng và xử lý |
| --- | --- |
| Route đổi vai trò và xóa kiểm tra quyền Admin, câu lệnh cập nhật/xóa không loại trừ tài khoản đang thao tác hoặc Admin cuối cùng. | **Cao:** một thao tác quản trị có thể làm mất quản trị viên cuối cùng. Frontend khóa tự hạ quyền, tự xóa và thao tác với Admin cuối cùng. Đề xuất xử lý riêng ở Backend bằng kiểm tra self và chốt giữ ít nhất một Admin trong transaction, kèm kiểm thử đồng thời. |
| Khóa ngoại đơn hàng đến người dùng dùng `RESTRICT`. | Xóa tài khoản có đơn sẽ bị database từ chối. Fixture 500 mô phỏng mã lỗi khóa ngoại và xác nhận giao diện giữ nguyên hàng/KPI. |
| Khóa ngoại `recommendation_history` dùng `CASCADE`. | Xóa tài khoản hợp lệ có thể mất lịch sử tư vấn theo schema hiện có. Frontend chỉ gửi yêu cầu xóa tài khoản. Đề xuất xác nhận chính sách lưu giữ trước khi thay đổi hành vi Backend. |

Đối chiếu Backend bằng đọc source và schema. Không thử thao tác xóa hoặc hạ quyền với tài khoản thật.

## UAT và kỹ thuật

- Chrome 390/768/1440px với 45 tài khoản mẫu. KPI 45/1/43, một Auditor hiển thị riêng. Tìm tên/email/SĐT, lọc Customer và trang 3 đúng. Tên, email, địa chỉ dài không làm tràn trang; bảng 895px cuộn trong vùng 342px ở 390px.
- Kiểm tra PUT thông tin 422 giữ giá trị đang nhập và dữ liệu đã lưu. Lưu thành công cập nhật đúng hàng. Hủy xác nhận đổi vai trò không gửi PUT; xác nhận gửi một PUT dù submit lặp, KPI đổi thành 45/2/42 và giữ trang 3 hợp lệ.
- DELETE bị từ chối giữ KPI; hủy không gửi yêu cầu. Xóa thành công gửi một request và cập nhật KPI 44/2/41. Kiểm tra loading, 503, retry và danh sách rỗng.
- Modal mobile nằm trong viewport, footer đứng yên khi cuộn. Tab/Shift+Tab khép vòng, Escape trả focus về nút mở hoặc ô tìm kiếm nếu hàng không còn trong bộ lọc. Sidebar Người dùng active và breadcrumb đúng.
- Targeted tests 4/4, ESLint, frontend build và `git diff --check` đạt. Tất cả thao tác ghi dùng fixture HTTP.

## Tệp và ảnh

- `Frontend/src/pages/adminUserPage/{index.jsx,UserModal.jsx,userListing.js,style.scss}`
- `Frontend/test/adminUserListing.test.js`
- `outputs/phase-7.2i6/` gồm danh sách desktop/tablet và modal mobile.
