# Phase 7.2H.5A — Chatbot UI Refinement

## Thay đổi

- Launcher Forest 56 × 56px và Back to Top 40px. Layout đọc trạng thái widget để đặt Back to Top phía trên 12px khi đóng hoặc thu nhỏ, ẩn khi mở, và dùng vị trí cũ trên route không có widget.
- Panel tối đa 410 × 650px, lề 24px desktop và 12px mobile. Chiều rộng tính theo vùng hiển thị để tránh thanh cuộn làm lệch mép. Safe area và Visual Viewport điều chỉnh vùng panel khi bàn phím mở. Chỉ phần hội thoại cuộn.
- Header giữ avatar và ba nút với tooltip. Chip, bong bóng, loading, lỗi, fallback và composer đồng bộ Premium Forest. Cuộn theo phản hồi khi đọc cuối hội thoại, giữ vị trí khi người dùng đang đọc tin cũ.
- Thẻ sản phẩm có ảnh vuông 76px, fallback, giá và tồn kho từ response cùng CTA Xem sản phẩm. Dùng lại liên kết và tracking hiện có. Khóa đồng bộ chặn gửi lặp và giữ client_message_id khi retry.

## Kiểm tra

- Chrome 390px, 768px, 1440px. Khi cuộn, đo khoảng cách 12px, trạng thái mở ẩn Back to Top, đóng hoặc thu nhỏ khôi phục. Checkout ẩn widget, Back to Top ở vị trí 20px và cuộn về đầu. Login, Register và Admin cũng ẩn widget.
- Mở, Escape thu nhỏ, trả focus và mở lại đạt. Bấm hủy reset giữ hội thoại. Xác nhận reset gửi một request và thay phiên. Điều hướng Product Detail giữ hội thoại trong cùng storefront.
- Chip nhấp lặp gửi một request, loading khóa thao tác. Kiểm tra tin ngắn/dài, nhiều lượt, focus bàn phím và Enter. Khi nhận tin mới, vị trí đọc tin cũ và cuộn trang được giữ. Fixture 503 hiển thị retry, gửi lại cùng ID và không thêm bong bóng người dùng trùng. Fallback hiển thị đúng.
- Tên sản phẩm dài xuống dòng, ảnh lỗi có fallback, CTA mở đúng Product Detail. Không tràn ngang. Visual Viewport được mô phỏng co còn 430px để xác nhận input và nút gửi vẫn nằm trong vùng nhìn thấy. Bàn phím ảo trên thiết bị di động thật chưa được kiểm tra.
- ESLint, targeted tests Chatbot/Analytics, frontend build và git diff --check đạt. Dùng fixture HTTP cho UI, tái sử dụng bằng chứng Backend thật của Pre-check.

## Tệp sửa và ảnh

- Frontend/src/components/chatbotWidget/index.jsx
- Frontend/src/components/chatbotWidget/style.scss
- Frontend/src/components/scrollToTopButton/style.scss

Bốn ảnh tại outputs/phase-7.2h5a/ gồm launcher-back-to-top.webp, chatbot-desktop.webp, chatbot-product-cards.webp và chatbot-mobile.webp.

**PASS trong phạm vi H.5A.** Intent, ngữ cảnh và các truy vấn ngắn tiếp tục ở H.5B.
