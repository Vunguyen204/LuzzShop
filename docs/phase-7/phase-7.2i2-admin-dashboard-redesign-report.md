# Phase 7.2I.2 — Admin Dashboard Redesign

**Kết luận PASS** trong phạm vi giao diện Dashboard và contract hiện có, kiểm thử bằng fixture HTTP.

## Thay đổi

- Header gọn với “Tổng quan quản trị”, mô tả và lời chào lấy từ tài khoản đang đăng nhập. Bốn KPI dùng icon outline trên nền mint, định dạng số và tiền theo tiếng Việt.
- Biểu đồ cột Forest Green nằm dưới KPI. Thứ tự tháng và giá trị lấy từ API. Tooltip qua hover, focus hoặc click hiển thị tháng, doanh thu chính xác và số đơn hoàn thành. Chỉ vẽ tháng có trong response, kể cả tháng được xác nhận có doanh thu 0 ₫.
- Giữ năm cột và thứ tự API của đơn hàng gần đây. Bảng có badge trạng thái, ngày và tiền theo tiếng Việt, cùng vùng cuộn ngang riêng. “Xem tất cả” dẫn đến `/admin/orders`. Mã đơn là văn bản vì chi tiết hiện mở trong trang quản lý và chưa có route riêng.
- KPI, biểu đồ và bảng có trạng thái tải và lỗi riêng. Thử lại chỉ gọi endpoint của khối bị lỗi. Skeleton không hiển thị giá trị số trước khi có phản hồi.

## Kiểm thử

| Hạng mục | Kết quả |
| --- | --- |
| Chrome 390 / 768 / 1440 / 1920px | KPI hai cột ở 390/768px và bốn cột ở 1440/1920px. Sidebar mở/thu gọn đo được 240/72px. Không tràn ngang cấp trang. Tại 390px, bảng rộng 630px cuộn bên trong vùng 342px. |
| Dữ liệu và bàn phím | Doanh thu KPI mẫu 349.959.123.456 ₫ đọc được. Tên khách dài và đủ năm trạng thái hiển thị. Tab qua cột xác nhận giá trị 125.000.000.000 ₫ / 125 đơn và tháng có 0 ₫ / 2 đơn. Không tạo cột cho tháng thiếu. |
| Loading và empty | Fixture trễ 2,3 giây hiển thị sáu skeleton, bốn ô KPI chưa có số. Fixture rỗng hiển thị thông báo chưa có doanh thu và chưa có đơn hàng. KPI chỉ hiển thị 0 khi API thực sự trả 0. |
| HTTP 503 và retry | Lỗi riêng ở doanh thu, bảng vẫn có năm hàng. “Thử lại” gửi đúng một GET đến revenue-by-month và khôi phục năm cột. Mount Dashboard gửi mỗi endpoint một GET. Thu gọn/mở sidebar không gọi thêm API. |
| Điều hướng và kỹ thuật | “Xem tất cả” mở `/admin/orders` và active đúng mục. Targeted tests 2/2, ESLint, frontend build và `git diff --check` đạt. |

Kiểm thử chỉ dùng dữ liệu mẫu, không xác minh lại dữ liệu hoặc công thức tính ở Backend. Không phát hiện vấn đề còn tồn tại trong phạm vi đã kiểm tra.

## Tệp và ảnh

- `Frontend/src/pages/adminDashBoardPage/index.jsx`
- `Frontend/src/pages/adminDashBoardPage/style.scss`
- `outputs/phase-7.2i2/` gồm `dashboard-desktop.webp`, `dashboard-mobile.webp`, `dashboard-empty-tablet.webp` và `dashboard-revenue-error.webp`.
