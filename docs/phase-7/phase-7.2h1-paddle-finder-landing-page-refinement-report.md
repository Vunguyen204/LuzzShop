# Phase 7.2H.1 — Paddle Finder Landing Page Refinement

## Thay đổi

- Đồng bộ Hero với container, lề, typography và CTA Premium Forest của Homepage. Hai cột ở desktop và tablet, nội dung trước và cụm ảnh sau trên mobile. CTA cao 48px và toàn chiều rộng trên mobile.
- Giữ ba ảnh vợt gốc, tiêu đề, phần giới thiệu, nhãn 6 câu hỏi ngắn và ba thông tin hỗ trợ. Ảnh dùng object-fit contain. Trên màn hẹp, vùng ảnh dành thêm khoảng trống phía trên để nhãn không che đầu vợt.
- Ba Benefit Card dùng chung padding, bo góc, khoảng cách và icon outline. Header, Footer và Trust Bar giữ bố cục hiện tại.
- Smoke phát hiện hai lần kích hoạt CTA liên tiếp có thể gửi hai sự kiện STARTED. Handler Landing chặn lần kích hoạt kế tiếp trong cùng lượt mở. Questionnaire và các bước sau giữ hành vi hiện có.

## Kiểm tra

| Hạng mục | Kết quả |
| --- | --- |
| Chrome 390px, 768px, 1440px | Ảnh tải đủ, giữ tỷ lệ, nằm trong khung và không bị cắt. Cả ba Benefit Card hiển thị. Không tràn ngang. |
| Header và CTA | CTA có focus-visible và mở đúng câu 1 trên 6, “Bạn đang ở trình độ nào?”. Kiểm tra cuộn ở 1440px xác nhận Sticky Header không che CTA. |
| Network | Khi vào Landing chỉ có request menu và danh mục dùng chung. Sau kích hoạt, mỗi lượt thêm đúng một RECOMMENDATION_STARTED, kể cả hai lần bấm liên tiếp ở desktop. Enter đạt ở tablet và mobile. Không có request tư vấn. |
| Kiểm tra kỹ thuật | ESLint, 9 targeted tests Finder/Analytics, frontend build và git diff --check đạt. |

Chrome dùng API fixture loopback để quan sát request. Không kiểm tra lưu analytics trên database thật, không ghi database hoặc gọi AI provider.

## Tệp thay đổi và ảnh

- Frontend/src/pages/paddleFinderPage/index.jsx
- Frontend/src/pages/paddleFinderPage/style.scss
- outputs/phase-7.2h1/paddle-finder-landing-desktop.webp
- outputs/phase-7.2h1/paddle-finder-landing-tablet.webp
- outputs/phase-7.2h1/paddle-finder-landing-mobile.webp

**PASS trong phạm vi H.1.** Chatbot Flag Verification chưa thuộc smoke này. Phạm vi hiển thị Trust Bar tiếp tục xử lý tại Phase 7.2J.
