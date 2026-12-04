# Phase 7.2I.5B — Order Detail & Status Management

**Kết luận PASS** trong phạm vi giao diện và hợp đồng chuyển trạng thái hiện có.

## Hoàn thành

- Modal Premium Forest hiển thị mã đơn, ngày và badge đã lưu. Khách hàng và thanh toán chia hai cột ở 768/1440px, một cột ở 390px. Ghi chú, sản phẩm và cập nhật trạng thái có khu vực riêng. Header/footer giữ vị trí khi cuộn thân.
- Bảng dùng snapshot `order_details` từ API, gồm ảnh/fallback, tên, màu, kích thước khi có, số lượng, đơn giá và thành tiền lịch sử. Giá lẻ vẫn đọc được. Không suy diễn phí, voucher hay trạng thái thanh toán.
- Dropdown khớp allowlist Backend: Chờ xử lý → Đã xác nhận hoặc Đã hủy; Đã xác nhận → Đang giao hoặc Đã hủy; Đang giao → Hoàn thành hoặc Đã hủy. Hoàn thành và Đã hủy là trạng thái cuối. Backend cho phép Admin hủy đơn đang giao theo nghiệp vụ hiện tại.
- Lựa chọn chỉ là bản nháp cho đến khi bấm Lưu trạng thái. Hủy đơn cần xác nhận riêng. PUT thành công mới cập nhật badge, danh sách và KPI; lỗi giữ lựa chọn cùng dữ liệu đã lưu. Giữ bộ lọc và siết trang về giới hạn hợp lệ khi số kết quả giảm.

## Kiểm thử

| Hạng mục | Kết quả |
| --- | --- |
| Dữ liệu | Fixture 45 đơn. Kiểm tra đơn có tài khoản và khách vãng lai, nhiều sản phẩm, tên dài, ảnh thiếu, ghi chú có/rỗng. Đơn giá lịch sử 200.001,1 ₫ và biến thể Forest / 16 mm hiển thị đúng. |
| Lưu và lỗi | Chọn Đã xác nhận gửi 0 request. PUT 409 giữ Chờ xử lý, lựa chọn đã chọn và KPI. Thử lại thành công đổi badge, KPI Chờ xử lý từ 21 xuống 20; bộ lọc giữ nguyên, trang 2 hết hiệu lực lùi về trang 1. Gửi lặp chỉ tạo một PUT mỗi lần thử. |
| Hủy đơn | Escape đóng cảnh báo, giữ modal chính và không gửi PUT. Xác nhận hủy gửi đúng một PUT, badge thành Đã hủy, KPI Chờ xử lý còn 19 và không còn lựa chọn chuyển trạng thái. |
| Trình duyệt | Chrome 390/768/1440px, không tràn ngang cấp trang. Ở 390px bảng sản phẩm 515px cuộn trong vùng 296px; footer vẫn thấy. Tab/Shift+Tab khép vòng, Escape đóng modal, focus trở về nút mở hoặc ô tìm kiếm khi hàng đã rời bộ lọc. |
| Kỹ thuật | Targeted tests 4/4, ESLint, frontend build và `git diff --check` đạt. |

Kiểm thử ghi dùng fixture HTTP và chỉ xác minh hành vi Frontend. Không chạy transaction hủy/hoàn tồn, xử lý thanh toán hoặc ghi database chính. Backend, API và quy tắc chuyển trạng thái giữ nguyên.

## Tệp và ảnh

- `Frontend/src/pages/adminOrderPage/{index.jsx,OrderDetailModal.jsx,orderDetailValues.js,style.scss}`
- `Frontend/test/adminOrderDetail.test.js`
- `outputs/phase-7.2i5b/` gồm chi tiết desktop/tablet/mobile và xác nhận hủy trên mobile.
