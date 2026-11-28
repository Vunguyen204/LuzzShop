# LuzzShop — Phase 5D.2: Chatbot Frontend & Finder Advisor UI

Ngày hoàn thành: 27/11/2026 (Asia/Saigon)

## 1. Kết luận

**CONDITIONAL PASS.** Frontend đã được triển khai, lint/build và toàn bộ Frontend tests đều PASS. Tuy nhiên browser host không khả dụng nên chưa thể thực hiện UAT trực quan và chụp screenshot tại 390/768/1440/1920; kết nối end-to-end với Backend test cũng chưa chạy trong phase này.

Feature flags mặc định OFF. Không triển khai production, không gọi Ollama trực tiếp từ trình duyệt và không sửa database/Finder algorithm/commerce logic.

## 2. Giao diện đã hoàn thành

### Chatbot Widget

- Floating launcher chỉ nằm trong `UserLayout`; không xuất hiện ở Admin.
- Chủ động ẩn tại login, register và checkout để không che thao tác nhạy cảm.
- Ba trạng thái: mở, thu nhỏ và đóng.
- Reset hội thoại có xác nhận và gọi reset endpoint thật.
- User/assistant messages được phân biệt rõ.
- Empty-state quick replies chỉ là câu hỏi mẫu, không phải phản hồi hoặc dữ liệu giả.
- Suggested questions lấy từ Backend.
- Loading, retry, timeout, session expiry, rate-limit, queue-full, feature-disabled và network error có thông báo tiếng Việt đã sanitize.
- Product cards dùng ảnh, giá, tồn kho, slug/path từ response Backend.
- Tiến độ Finder tính từ `required_fields` Backend; không tự đoán tiêu chí.
- Limitations và template fallback được hiển thị rõ.
- Không render HTML/Markdown tùy ý; mọi nội dung dùng React text escaping.
- Enter gửi, Shift+Enter xuống dòng, Escape thu nhỏ, focus input khi mở và có accessibility labels.

Widget sử dụng `100dvh`, safe-area bottom, scroll nội bộ và chiều rộng responsive để tránh che input trên mobile. Checkout bị loại khỏi phạm vi hiển thị.

### Finder Advisor

- Khu vực hỏi đáp được đặt sau kết quả Recommendation Engine.
- Chỉ xuất hiện khi có `context_fingerprint`, có kết quả và feature flag UI bật.
- Request chỉ gửi câu hỏi, sáu answers, `top_k` và fingerprint; không gửi score/rank/cards client-side.
- Xử lý `CONTEXT_CHANGED` bằng nút “Làm mới kết quả”.
- Hiển thị answer, limitations, suggested questions và fallback reasons/trade-offs do Backend trả.
- Không thay đổi thứ tự hoặc nội dung `PaddleRecommendationCard` hiện hữu.
- Khi Advisor Backend tắt/unavailable, UI hiển thị template fallback trung thực.

## 3. Thiết kế

UI tái sử dụng design system LuzzShop:

- Primary `#006b3c`, primary dark `#004b2b`, primary light `#ccfbe1`.
- Font Arial hiện tại; không thêm font/dependency.
- Radius 8–14px dựa trên convention hiện hữu.
- Surface trắng, nền `#f4f7f5`, focus ring từ global tokens.
- Product cards phẳng như phiếu thông tin sản phẩm, không tạo một visual system khác.
- Motion chỉ dùng typing dots/spinner và tôn trọng `prefers-reduced-motion`.

## 4. API và session integration

### Chatbot

- `POST /api/chatbot/messages`
- `POST /api/chatbot/sessions/:sessionId/reset`
- Header ownership: `X-Chat-Session-Owner`
- Timeout message: 15 giây; reset: 10 giây.

Frontend lưu duy nhất `session_id` và owner capability trong `sessionStorage`. Không lưu conversation content vào storage; reload tab không phục hồi transcript. Session credential không nằm trong localStorage, URL hay request body.

Khi session expired/ownership mismatch, Frontend xóa capability và yêu cầu bắt đầu phiên mới. Khi request đang chạy, input và submit bị khóa để chống duplicate submission.

### Finder Advisor

- `POST /api/paddle-finder/advisor`
- Timeout 18 giây.
- Tái sử dụng Axios/http configuration và `VITE_API_BASE_URL`.

### Feature flags

```env
VITE_CHATBOT_ENABLED=false
VITE_FINDER_ADVISOR_ENABLED=false
```

Hai flag đã được bổ sung vào `.env.example`, mặc định OFF.

## 5. File thay đổi

### Tạo mới

- `Frontend/src/api/chatbotApi.js`
- `Frontend/src/config/chatbot.js`
- `Frontend/src/components/chatbotWidget/index.jsx`
- `Frontend/src/components/chatbotWidget/style.scss`
- `Frontend/src/components/finderAdvisor/index.jsx`
- `Frontend/src/components/finderAdvisor/style.scss`
- `Frontend/test/chatbot.test.js`
- `docs/paddle-finder/phase-5d2-chatbot-frontend-report.md`

### Chỉnh sửa

- `Frontend/.env.example`
- `Frontend/src/api/paddleFinderApi.js`
- `Frontend/src/layouts/userLayout/index.jsx`
- `Frontend/src/pages/paddleFinderPage/index.jsx`

Không thêm dependency.

## 6. Kiểm thử

### Frontend tests

**15/15 PASS**, gồm 4 targeted chatbot tests và regression hiện hữu:

- Open/minimize/close state mapping.
- Duplicate-submission guard.
- Session capability write/read/clear trong sessionStorage.
- Suggested questions và Finder progress.
- Session expired và context-changed error mapping.
- Kiểm tra không dùng `dangerouslySetInnerHTML`.
- API configuration regression.
- Paddle Finder questionnaire/payload/order/NULL regression.
- Paddle Specs/Radar regression.

### ESLint

**PASS**.

### Vite build

**PASS**, 175 modules transformed.

Build còn warning chunk JavaScript khoảng 526 KiB vượt khuyến nghị 500 KiB. Đây là warning đã không chặn build; phase này không thêm dependency và chưa thực hiện code splitting diện rộng.

## 7. Responsive và accessibility

CSS đã định nghĩa hành vi cho:

- 390px: panel gần full viewport, launcher icon-only, safe-area bottom.
- 768px: panel cố định 390px, nội dung scroll độc lập.
- 1440px và 1920px: panel 410px, không kéo giãn theo desktop.

Keyboard/focus:

- Escape thu nhỏ.
- Enter gửi; Shift+Enter xuống dòng.
- Focus input khi mở.
- Các nút icon có `aria-label`.
- Loading/error dùng `role=status/alert`.
- Nội dung plain text, links dùng React Router.
- Reduced-motion được hỗ trợ.

### Screenshot/UAT

**NOT RUN.** Dev server đã khởi động thành công với feature flags chỉ ở cấp process test, nhưng browser automation host trả lỗi “browser access host is unavailable”. Không có screenshot được tạo và không tự nhận visual PASS ở bốn viewport.

## 8. Kiểm thử NOT RUN

- Click-level component test bằng DOM/jsdom: project chưa có React Testing Library/jsdom và phase không thêm dependency không cần thiết.
- Browser UAT 390/768/1440/1920: browser host unavailable.
- Full-stack development test với Backend/clone: không có Backend test environment được khởi động trong phase này.
- Live Ollama: không cần thiết để kiểm thử Frontend contract và runtime còn conditional về host-memory.
- Backend regression: không chạy lại vì phase chỉ sửa Frontend và không thay Backend source.
- Commerce regression: không chạy vì không sửa commerce/shared business logic.
- Admin UI: không bị sửa; widget chỉ gắn vào `UserLayout`.

## 9. Blockers và limitations

1. Cần UAT trực quan thật ở bốn viewport trước khi nâng trạng thái lên PASS hoàn toàn.
2. Cần full-stack smoke với `CHATBOT_ENABLED` trên môi trường test, không phải production.
3. Chatbot recommendation response hiện chỉ có product cards và limitations, chưa có structured reasons/trade-offs trong từng chatbot product. Widget không tự tạo dữ liệu này; reasons/trade-offs vẫn được hiển thị bởi Finder result cards và Advisor fallback khi Backend cung cấp.
4. CB09/CB10 tiếp tục hiển thị limitation đúng Backend vì chưa có corpus được phê duyệt.
5. Feature flags Frontend và Backend đều phải được bật có phối hợp trong môi trường test; mặc định vẫn OFF.

## 10. Điều kiện nghiệm thu tiếp theo

- Browser UAT không có overflow/che CTA ở 390/768/1440/1920.
- Full-stack smoke: tạo session, multi-turn, reset, expiry, rate limit và product links.
- Finder Advisor xác nhận `CONTEXT_CHANGED` và refresh flow trên UI thật.
- Xác nhận owner token không xuất hiện trong URL/log/analytics.

Không commit/push và không tự chuyển sang Phase 5D.3.
