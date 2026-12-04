# Phase 7.2I.5C — Order Management Final UAT

**Kết luận I.5C: PASS. Toàn nhóm I.5: PASS.**

## UAT tích hợp mới

| Luồng | Kết quả |
| --- | --- |
| Dashboard → danh sách → chi tiết | “Xem tất cả” mở `/admin/orders`. Kết hợp tìm Forest, lọc Chờ xử lý, ngày cũ nhất và Trang sau cho phạm vi 21–22 trên 22 kết quả. Mở được đơn có tài khoản #DH21 và đơn khách vãng lai #DH22 từ trang 2. Hai dòng sản phẩm hiển thị tên dài, biến thể Forest / 16 mm, giá lịch sử 125.200.001,10 ₫ và tổng tiền 125.250.001,10 ₫, bỏ số 0 cuối khi hiển thị. |
| Lỗi và lưu trạng thái | Chọn Đã xác nhận gửi 0 PUT. Fixture trả lần lượt 409 và 503; cả hai giữ badge Chờ xử lý, giá trị đã chọn, danh sách và KPI 54/22/8/8. Thử lại thành công đổi badge, KPI Chờ xử lý còn 21 và giữ trang 2 có một dòng. Gửi lặp chỉ ghi một PUT mỗi lần thử. |
| Hủy đơn và phân trang | Escape đóng xác nhận và trả focus về Lưu trạng thái, không gửi PUT. Xác nhận hủy #DH22 gửi một PUT dù submit lặp, chuyển badge Đã hủy, bỏ lựa chọn chuyển tiếp và đưa danh sách về trang 1 hợp lệ. Bộ lọc Chờ xử lý và thứ tự cũ nhất giữ nguyên. |
| Focus và điều hướng | Đóng modal trả focus về nút Chi tiết nếu hàng còn hiển thị, về ô tìm kiếm nếu hàng đã rời bộ lọc. Back/Forward giữa Dashboard và Orders cập nhật active sidebar, tên trang và breadcrumb. Reload đọc lại trạng thái Đã hủy từ fixture. Bộ lọc và trang dùng state cục bộ nên trở về mặc định khi remount/reload. |
| Responsive | Chrome 390/768/1440/1920px không tràn ngang cấp trang. Kiểm tra tên khách và sản phẩm dài, tiền lớn, cuộn thân modal và nút lưu nằm trong viewport. Bảng modal ở 390px cuộn nội bộ 515px trong vùng 296px. |

## Bằng chứng tái sử dụng và giới hạn

- I.5A xác minh tìm mã/tên/SĐT, năm trạng thái, trang cuối, loading, rỗng và retry danh sách. I.5B xác minh bảng chuyển trạng thái, dữ liệu lịch sử, fallback ảnh và vòng Tab/Shift+Tab của modal. Tái sử dụng kết quả targeted tests, ESLint và build của hai phase.
- **Không sửa source.** Chạy `git diff --check` và đạt. Chỉ thêm báo cáo và ba ảnh.
- Thao tác ghi dùng fixture HTTP, không chạy nghiệp vụ hoàn tồn kho hoặc thanh toán thật, không ghi database chính.
- `outputs/phase-7.2i5c/` gồm trạng thái đã đồng bộ ở 1920px, chi tiết khách vãng lai trên tablet và xác nhận hủy trên mobile.
