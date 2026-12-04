# Phase 7.2I.7A — Nghiệm thu quản lý thông số vợt

**Kết luận: PASS.** Kiểm thử giao diện Chrome tại 390, 768 và 1440 px với fixture HTTP cô lập.

## Thay đổi

- Danh sách đồng bộ Premium Forest, bổ sung KPI hồ sơ bản nháp, căn lại icon tìm kiếm và dùng các trường thương hiệu có sẵn trong API. Sáu KPI tính trên toàn bộ dữ liệu API. Tìm theo tên hoặc SKU, lọc trước khi phân trang 20 sản phẩm và giữ từ khóa, bộ lọc, trang hợp lệ khi quay về từ chi tiết. Bảng cuộn trong vùng riêng trên màn hình hẹp.
- Chi tiết giữ banner xanh, đưa trạng thái kỹ thuật vào banner và hỗ trợ bàn phím cho bốn tab. Form kỹ thuật có 3, 2 hoặc 1 cột theo viewport. Cảnh báo thay đổi chưa lưu khi đổi tab hoặc rời trang. Khi request bị từ chối, giữ dữ liệu nhập. Nếu API đã lưu nhưng tải lại thất bại, hiển thị thông báo và yêu cầu tải lại trước thao tác ghi tiếp theo.
- Nguồn kiểm chứng giữ dạng thẻ, đồng bộ modal với form Admin và bổ sung xác nhận riêng khi từ chối hoặc xóa. Sáu thẻ xác minh hiển thị độc lập theo API. Radar giữ nguyên sáu trục, Rubric v1.1 và độ tin cậy. Giá trị thiếu hiển thị theo trạng thái dữ liệu, kể cả tỷ lệ phủ Radar trên danh sách.

## Kết quả kiểm thử

| Hạng mục | Bằng chứng |
| --- | --- |
| Danh sách | Fixture ban đầu có 43 sản phẩm, gồm 1 chưa có hồ sơ, 25 bản nháp và 17 đã xác minh. Lọc đồng thời từ khóa, trạng thái và thương hiệu cho 25 kết quả, chia 20 và 5. KPI giữ nguyên khi lọc và chuyển trang. Đã kiểm tra tìm theo SKU, tạo hồ sơ mẫu, giữ trang 2 khi về danh sách, phản hồi chậm, lỗi 503, thử lại và kết quả rỗng. |
| Thông số kỹ thuật | Fixture nhận số `228.65` và giữ `null` cho khoảng trọng lượng và chiều rộng bỏ trống. Lỗi 503 giữ giá trị đã nhập. Gửi lặp trong mỗi lần lưu chỉ tạo một PUT. Hủy cảnh báo khi chuyển tab, về danh sách hoặc bấm Back trong Chrome giữ nguyên trang và bản nhập. |
| Nguồn kiểm chứng | Đã thêm, sửa, xác minh, từ chối kèm lý do và xóa bằng fixture. Hủy xác nhận không gửi request. Thời điểm truy cập giữ nguyên khi sửa nguồn. Modal hỗ trợ đóng bằng Escape và trả focus về nút mở. |
| Xác minh và Radar | Hồ sơ có độ đầy đủ `83.25%` và độ phủ bằng chứng `100%` vẫn hiển thị chưa xác minh, chưa đủ điều kiện tư vấn và Finder chưa sẵn sàng. Radar hiển thị đúng trường hợp 0/6 và 1/6 trục có dữ liệu. |
| Responsive và bàn phím | Form lần lượt 1, 2 và 3 cột tại 390, 768 và 1440 px. Không thấy tràn ngang cấp trang. Bảng cuộn trong container riêng. Phím mũi tên chuyển tab và focus đi theo tab được chọn. |
| Kiểm tra kỹ thuật | Targeted tests 5/5 (`adminPaddleSpecListing` và `paddleSpecs`), ESLint cho các tệp JS/JSX liên quan, frontend build và `git diff --check` đều đạt. |

## Phạm vi xác minh

- Các thao tác ghi chỉ đi qua fixture HTTP. Backend, API contract, cơ sở dữ liệu, tiêu chí tư vấn, quy tắc xác minh nguồn và công thức Radar được giữ nguyên. Kết quả Chrome xác minh hành vi UI và payload, chưa phải nghiệm thu tích hợp với Backend thật.
- Cảnh báo khi dùng Back/Forward trong ứng dụng đã được xác minh trên Chrome. Trình duyệt cần hỗ trợ sự kiện điều hướng có thể hủy để chặn kiểu chuyển trang này.
- Tệp source gồm `Frontend/src/pages/adminPaddleSpecsPage/{index.jsx,style.scss,listing.js}`, `Frontend/src/pages/adminPaddleSpecDetailPage/{index.jsx,style.scss,PaddleDialog.jsx}` và bài test `Frontend/test/adminPaddleSpecListing.test.js`.

## Ảnh nghiệm thu

- [Danh sách desktop](../../outputs/phase-7.2i7a/spec-list-desktop.webp)
- [Thông số kỹ thuật desktop](../../outputs/phase-7.2i7a/spec-technical-desktop.webp)
- [Xác minh và tư vấn trên tablet](../../outputs/phase-7.2i7a/spec-verification-tablet.webp)
- [Modal nguồn kiểm chứng trên mobile](../../outputs/phase-7.2i7a/spec-source-modal-mobile.webp)
- [Radar có dữ liệu một phần](../../outputs/phase-7.2i7a/spec-radar-partial.webp)
