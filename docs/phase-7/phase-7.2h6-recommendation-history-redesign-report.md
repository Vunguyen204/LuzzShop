# Phase 7.2H.6 — Recommendation History Redesign

**Kết luận CONDITIONAL PASS.** Giao diện và các thao tác chính đã được xác minh trên Chrome với fixture HTTP. Các ca còn thiếu được ghi bên dưới.

## Thay đổi

- Danh sách và chi tiết dùng chung khung và sidebar Account Center. Mục Lịch sử tư vấn có icon riêng và trạng thái active. Danh sách có Tất cả, Đã lưu, bắt đầu tư vấn mới và phân trang. URL giữ bộ lọc và trang khi quay lại từ chi tiết.
- Chi tiết trình bày sáu tiêu chí và từng gợi ý theo thứ hạng đã lưu. Điểm và độ phủ lấy từ snapshot. Giá và tồn kho khi tư vấn đặt cạnh dữ liệu hiện tại; chỉ sản phẩm đang bán có liên kết xem chi tiết. Giao diện dùng dữ liệu sẵn trong response, không tải riêng từng sản phẩm.
- Lượt cũ chỉ hiển thị chip cho các tiêu chí có dữ liệu. Tiêu chí còn thiếu trong chi tiết được ghi rõ. Ảnh, thông số và minh chứng chỉ hiển thị khi snapshot có dữ liệu tương ứng. Backend, API, quyền sở hữu và dữ liệu lịch sử giữ nguyên.

## Kiểm tra

- Chrome 390/768/1440px: chi tiết không tràn ngang, tiêu chí hiển thị một cột ở mobile và hai cột ở tablet/desktop. Đã kiểm tra tên dài, hết hàng, ngừng bán, điểm 83.5/100 và độ phủ 75% khớp fixture. Giá 2.450.000 ₫ trong snapshot hiển thị riêng với giá hiện tại 2.600.000 ₫.
- Chrome với fixture HTTP: đúng active sidebar; có hai nguồn Finder/Chatbot; chuyển trang, Back, reload tab Đã lưu, lưu/bỏ lưu, tư vấn lại sang ID mới, hủy xác nhận xóa và xóa. Mô phỏng mất mạng cho truy vấn danh sách hiển thị lỗi riêng và Thử lại trở về trạng thái trống đúng bộ lọc.
- Tái sử dụng bằng chứng Phase 6B.1 và 6B.2 trên clone cho quyền sở hữu, snapshot bất biến, tạo lịch sử từ Finder/Chatbot và idempotency. Fixture của H.6 chỉ xác minh hành vi giao diện, không ghi database.
- Targeted tests 5/5, ESLint, frontend build và `git diff --check` đều đạt.
- Còn thiếu xác minh Chrome đầy đủ cho điều hướng từ các màn hình nguồn, Forward, loading với response chậm, lỗi riêng của thao tác ghi và kiểm tra hit target khi Sticky Header, Chatbot và Back to Top cùng hiện diện.

## Tệp và ảnh nghiệm thu

- `Frontend/src/pages/profilePage/{index.jsx,AccountSidebar.jsx}`
- `Frontend/src/pages/recommendationHistoryPage/{index.jsx,style.scss}`
- `Frontend/src/components/header/OutlineIcon.jsx`
- Ảnh trong `outputs/phase-7.2h6/` gồm `history-list-desktop.webp`, `history-detail-desktop.webp`, `history-snapshot-desktop.webp` và `history-detail-mobile.webp`.
