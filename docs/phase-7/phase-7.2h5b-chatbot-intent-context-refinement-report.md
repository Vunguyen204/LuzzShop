# Phase 7.2H.5B — Chatbot Intent & Context Refinement

## Nguyên nhân và thay đổi

- Source cũ tải catalog cho mọi lượt và chạy tìm kiếm khi router chưa nhận diện ý định. Khớp chuỗi con trong tên, SKU và thương hiệu làm số 1 khớp nhiều sản phẩm, còn ok có thể khớp AOKI.
- Router nhận lời chào, xác nhận, cảm ơn, số thứ tự và câu hỏi tiếp nối trước khi xét catalog. Chỉ tìm khi có yêu cầu rõ hoặc tin nhắn có dạng tên, thương hiệu hay mã sản phẩm. Khớp theo ranh giới từ, giữ ưu tiên tên/SKU, tiếng Việt không dấu, model có số, độ dày, lọc ngân sách và tồn kho. Giữ giới hạn năm thẻ và tái sử dụng một lần nạp catalog mỗi lượt cần tìm.
- Chỉ chọn theo số khi phiên hiện tại đã hiển thị thẻ tương ứng. Câu hỏi giá/thông số dùng ngữ cảnh hợp lệ. Chuyển chủ đề rõ ràng xóa lựa chọn và bản nháp cũ. Lời xác nhận trong luồng Finder nhắc tiêu chí còn thiếu. Sáu lựa chọn rõ ràng vẫn là điều kiện gọi Recommendation Engine.
- Khi không có provider hoặc ngữ cảnh, hỏi lại bằng câu ngắn. Giữ session, expiry, reset, ownership, rate limit, idempotency, API contract và guardrails. Giữ nguyên scoring, ranking, eligibility, giao diện H.5A và cấu hình local.

## Trước và sau

| Tin nhắn | Hiện trạng người dùng ghi nhận | Kết quả Chrome |
| --- | --- | --- |
| alo | Chào hỏi đúng | Giữ lời chào, không nạp catalog |
| 1 | Năm sản phẩm không liên quan | Hỏi người dùng muốn tìm sản phẩm hay chọn vợt, không có thẻ |
| là sao | Phản hồi chung kèm thông báo fallback | Hỏi rõ nhu cầu khi chưa có ngữ cảnh phù hợp, không có thẻ hoặc cảnh báo provider |
| ok | Hai thẻ JOOLA, gồm STEVE AOKI | Xác nhận ngắn, không tìm sản phẩm |

## Kiểm tra

- 28 targeted tests Chatbot unit/API đạt. Bao phủ các biến thể chào, xác nhận, cảm ơn và tin ngắn không gọi catalog, SKU/model/thương hiệu, token ngắn, 16 mm, giá/tồn, không có kết quả, quick replies, số thứ tự, giá/thông số tiếp nối, chuyển chủ đề, đủ sáu tiêu chí, reset/expiry và guardrails. Thông số vẫn cần nguồn đã xác minh và giá trị số hữu hạn, tránh hiển thị NaN.
- Chrome 1440px và 390px chạy Backend Chatbot/Finder thật với catalog fixture, CHATBOT_ENABLED=true và CHATBOT_OLLAMA_ENABLED=false. Chuỗi bốn tin nhắn không tạo thẻ và có 0 lần đọc/tìm catalog. Hai truy vấn model 16 mm và còn hàng trả đúng thẻ, loại mẫu hết hàng. Sau reset, luồng nhiều lượt gọi Finder đúng một lần khi đủ sáu tiêu chí. Không tràn ngang.
- ESLint có rule tĩnh áp dụng trực tiếp và git diff --check đạt. Frontend không đổi nên không build. Harness chặn SQL và không gọi provider.

## Tệp thay đổi

- Backend/services/chatbotIntentRouter.js
- Backend/services/chatbotCatalogService.js
- Backend/services/chatbotService.js
- Backend/test/chatbot.unit.test.js

Ba ảnh nghiệm thu tại outputs/phase-7.2h5b/ gồm chatbot-short-replies-desktop.webp, chatbot-in-stock-mobile.webp và chatbot-finder-mobile.webp.

**PASS trong phạm vi H.5B.** Kiểm thử trên catalog cô lập. Câu mơ hồ hoặc tham chiếu không đủ dữ kiện tiếp tục yêu cầu người dùng nói rõ. Không đánh giá provider tùy chọn hoặc ghi database chính.
