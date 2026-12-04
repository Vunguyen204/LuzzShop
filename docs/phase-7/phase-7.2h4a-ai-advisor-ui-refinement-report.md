# Phase 7.2H.4A — AI Advisor UI Refinement

## Thay đổi

- Đổi tiêu đề thành Trợ lý tư vấn LuzzShop và mô tả theo yêu cầu. Giữ vị trí sau Lưu ý khi tham khảo, icon hội thoại và thông báo về điểm, thứ hạng.
- Dùng chung chip tự xuống dòng cho câu hỏi ban đầu và câu hỏi tiếp theo. Tách câu hỏi tiếp theo khỏi bong bóng phản hồi. Phản hồi căn trái, có icon và giữ nguyên văn bản Backend, gồm cả xuống dòng.
- Ô nhập có bộ đếm 0/500, nút Gửi câu hỏi và trạng thái focus, disabled. Dùng khóa đồng bộ để chặn gửi lặp. Giữ câu hỏi khi API lỗi.
- Fallback hợp lệ hiển thị như phản hồi. Lỗi thông thường giữ Thử lại. CONTEXT_CHANGED khóa gửi, cho người dùng làm mới kết quả và không tự gửi lại câu hỏi.

## Kiểm tra

- Chrome 390px, 768px và 1440px với fixture HTTP. Advisor giữ vị trí bên dưới phần lưu ý. Header, chip, phản hồi dài và nút gửi không tràn ngang. Recommendation Card và accordion giữ kích thước ảnh và hành vi đóng mở.
- Nhấp lặp chip chỉ gửi một request. Loading khóa input và chip. Phản hồi deterministic khớp nguyên văn fixture. Chip sau phản hồi mở fallback hợp lệ với thông báo riêng và không hiện lỗi.
- Tab và Enter dùng được, có focus indicator. Nội dung trắng bị vô hiệu hóa. Bộ đếm đạt 500/500 và thao tác nhập thêm bị chặn.
- Fixture 503 giữ câu hỏi, Thử lại gửi đúng nội dung và xóa ô nhập khi thành công. Fixture 409 giữ câu hỏi, khóa gửi và mở nút Làm mới kết quả. Bấm nút này gửi đúng một recommendation mới và một STARTED theo luồng hiện hành, không gửi lại Advisor. Các lượt hỏi thường không thêm analytics hay history.
- ESLint, targeted tests Chatbot/Finder/Analytics, frontend build và git diff --check đạt.

## Tệp và ảnh

- Frontend/src/components/finderAdvisor/index.jsx
- Frontend/src/components/finderAdvisor/style.scss

Ba ảnh tại outputs/phase-7.2h4a/ gồm advisor-initial.webp, advisor-response.webp và advisor-mobile.webp.

**PASS trong phạm vi H.4A.** Kiểm thử dùng fixture HTTP và tái sử dụng Availability Check cho chế độ provider=none. Không gọi AI provider hoặc ghi database chính. Nội dung phản hồi tiếp tục được xem xét ở H.4B.
