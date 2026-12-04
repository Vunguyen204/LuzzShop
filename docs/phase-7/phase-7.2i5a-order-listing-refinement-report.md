# Phase 7.2I.5A — Order Listing Refinement

**Kết luận PASS** trong phạm vi danh sách quản trị đơn hàng.

## Hoàn thành

- Header và bốn KPI theo Premium Forest. KPI tính trên toàn bộ danh sách API, độc lập với bộ lọc và trang hiện tại.
- Tìm theo mã đơn hiển thị như `#DH126`, tên khách và SĐT có hoặc không có dấu phân cách. Lọc theo năm trạng thái và sắp xếp theo ngày đặt. Giữ thứ tự mới nhất của Backend làm mặc định, bổ sung chiều cũ nhất. Ngày thiếu hiển thị “—”.
- `GET /api/orders` trả toàn bộ danh sách theo ngày đặt giảm dần. Frontend lọc và sắp xếp trước khi cắt 20 đơn/trang. Thay bộ lọc về trang 1; trang vượt giới hạn dùng trang hợp lệ cuối. Hiển thị khoảng và tổng của tập kết quả.
- Giữ đủ tám cột và modal Chi tiết. Mã đơn và tổng tiền nổi bật, ngày và VND định dạng tiếng Việt. Badge khớp Dashboard. Nhãn khách vãng lai chỉ hiện khi API trả `user_id: null`.

## Kiểm thử

- Fixture HTTP có 126 đơn và đủ năm trạng thái. KPI 126/25/25/25 giữ nguyên khi lọc. Tìm mã, tên và SĐT trả đúng đơn. Kết hợp tên, Đang giao và cũ nhất trả 24 đơn; trang 2 có bốn đơn. Trang cuối của toàn danh sách có sáu đơn và khóa Trang sau. Xóa bộ lọc về trang 1.
- Mở/đóng chi tiết `#DH107` giữ từ khóa, trạng thái, sắp xếp và trang 2. Nhật ký ghi một GET danh sách và một GET chi tiết trong ca này; lọc và phân trang không gọi thêm API.
- Chrome 390/768/1440px không tràn ngang cấp trang. Ở 390px, bảng 875px cuộn trong vùng 342px. Đã xác minh phản hồi chậm, lỗi 503, retry và hai trạng thái rỗng. Fixture phân biệt rõ `user_id: null` với trường bị thiếu.
- Targeted tests 4/4, ESLint, frontend build và `git diff --check` đạt.

Giới hạn: phân trang Frontend phụ thuộc endpoint trả toàn bộ dữ liệu. Nghiệm thu dùng fixture chỉ đọc; không kiểm tra lại quy tắc chuyển trạng thái, hủy đơn, hoàn tồn hoặc thanh toán. Backend, API và database giữ nguyên.

## Tệp và ảnh

- `Frontend/src/pages/adminOrderPage/{index.jsx,style.scss,orderListing.js}`
- `Frontend/test/adminOrderListing.test.js`
- `outputs/phase-7.2i5a/` gồm desktop, tablet, mobile và danh sách rỗng trên mobile.
