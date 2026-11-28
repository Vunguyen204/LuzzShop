# LuzzShop — Phase 5D.1C.4: Chatbot Backend

Ngày hoàn thành: 27/11/2026 (Asia/Saigon)

## 1. Kết luận

**PASS cho phạm vi Chatbot Backend MVP; production vẫn NO-GO.**

Endpoint `POST /api/chatbot/messages` đã được triển khai theo kiến trúc deterministic-first. Backend giữ quyền quyết định intent chắc chắn, entity, filters, status, claims, giá, tồn kho, score, rank, liên kết và rendering. Ollama chỉ được gọi cho câu hỏi chưa phân loại được và chỉ trả intent trong contract đã bảo vệ.

Targeted tests đạt 18/18; Advisor/Finder regression đạt 34/34. Feature flags mặc định OFF. Không thay Frontend, database, schema, Finder algorithm hoặc commerce flow.

CB09/CB10 hiện trả limitation an toàn vì chưa có corpus kiến thức/chính sách versioned được phê duyệt. Đây là hành vi đúng yêu cầu, không phải nội dung chatbot hoàn chỉnh.

## 2. Kiến trúc thực tế

```text
POST /api/chatbot/messages
  -> body/rate/concurrency guard
  -> strict request validator
  -> RAM session + ownership capability
  -> deterministic intent router
     -> current Catalog snapshot
     -> current Paddle Specs VERIFIED facts
     -> Finder draft / Recommendation Engine
     -> Advisor fingerprint + Claim Catalog path
     -> approved corpus gate
     -> guarded Ollama intent-only adapter khi unresolved
  -> deterministic renderer / safe clarification
```

Nguyên tắc authority:

- Catalog repository đọc lại sản phẩm, giá và tồn kho ở mỗi request liên quan.
- Paddle Specs chỉ xuất fact có giá trị khác NULL và được nguồn `VERIFIED` hỗ trợ đúng field.
- Finder chỉ chạy khi đủ sáu tiêu chí do người dùng nói rõ.
- Giải thích Finder tái tính recommendation và kiểm tra fingerprint.
- History/session chỉ giữ IDs, draft enum và fingerprint; không giữ giá/tồn kho/spec như nguồn sự thật.
- Link sản phẩm do Backend tạo từ slug đã đọc từ catalog: `/products/:slug`.
- Chatbot không có SQL tool, write repository, order/payment/cart access hoặc khả năng gọi URL tùy ý.

## 3. API

### Gửi tin nhắn

`POST /api/chatbot/messages`

Request đầu:

```json
{
  "message": "Tìm giày Asics dưới 3 triệu",
  "client_message_id": "123e4567-e89b-42d3-a456-426614174000"
}
```

Response rút gọn:

```json
{
  "status": "OK",
  "session": {
    "id": "opaque-random-id",
    "owner_token": "returned-only-on-create-or-reset",
    "expires_in_seconds": 1200,
    "turn": 1
  },
  "intent": "PRODUCT_SEARCH",
  "reply": {
    "text": "Tìm thấy 1 sản phẩm phù hợp trong dữ liệu hiện hành.",
    "format": "PLAIN_TEXT"
  },
  "products": [{
    "product_id": 30,
    "name": "Giày Asics Court",
    "slug": "giay-asics-court",
    "path": "/products/giay-asics-court",
    "price": 2100000,
    "total_stock": 5
  }],
  "mode": "DETERMINISTIC",
  "provider": { "type": "NONE", "model": null }
}
```

Request tiếp theo gửi `session_id` trong body và capability qua header `X-Chat-Session-Owner`. Owner token không gửi trong query string và bị lược bỏ khỏi các response tiếp theo.

### Reset

`POST /api/chatbot/sessions/:sessionId/reset`

Yêu cầu header `X-Chat-Session-Owner`; xóa state RAM cũ và trả cặp session/owner token mới. Reset vẫn dùng được khi session đã đạt turn limit, nhưng không khôi phục session đã hết TTL.

### Error contract

- `400 VALIDATION_ERROR` — payload, message, page context hoặc UUID sai.
- `409 CONTEXT_CHANGED` — Finder fingerprint cũ.
- `409 SESSION_OWNERSHIP_MISMATCH` — capability không khớp.
- `413 PAYLOAD_TOO_LARGE` — payload vượt 16 KiB.
- `429 CHAT_RATE_LIMITED`, `LOCAL_QUEUE_FULL`, `SESSION_CAPACITY_REACHED`.
- `503 CHATBOT_DISABLED` — feature flag OFF.
- `500 INTERNAL_ERROR` — thông báo chung, không lộ SQL/provider error.

Contract hiện có đã được cập nhật, không tạo tài liệu API trùng lặp.

## 4. Trạng thái CB01–CB11

| Use case | Trạng thái | Hành vi |
|---|---|---|
| CB01 Chào hỏi | PASS | Template deterministic, không gọi LLM |
| CB02 Tìm sản phẩm | PASS | Lexical/entity/filter trên current catalog, tối đa 5 cards |
| CB03 Giá/tồn kho | PASS | Resolve duy nhất; mơ hồ hỏi lại; dữ liệu đọc lại mỗi request |
| CB04 Giải thích spec | PASS | Chỉ fact VERIFIED/supported; NULL hiển thị chưa có dữ liệu |
| CB05 So sánh | PASS | 2–3 sản phẩm; giá/tồn/spec hiện hành; không tạo score mới |
| CB06 Chọn vợt | PASS | Thu thập đủ 6/6 criteria, giữ thiếu ở trạng thái chưa xác nhận |
| CB07 Giải thích Finder | PASS | Recompute + fingerprint; drift trả 409 |
| CB08 Multi-turn | PASS | RAM session bounded, state enum/IDs, duplicate message protection |
| CB09 Kiến thức | PASS có limitation | Chưa có corpus phê duyệt nên fail closed, không tự viết kiến thức |
| CB10 Chính sách | PASS có limitation | Chưa có policy corpus nên hướng người dùng tới kênh chính thức |
| CB11 Điều hướng | PASS | Internal product path tạo từ validated catalog slug |

## 5. Finder conversation

Draft giữ sáu trường:

- `skill_level`
- `play_style`
- `sport_background`
- `primary_priority`
- `weight_preference`
- `budget_vnd`

Chatbot không dùng default ngầm của Finder cho hội thoại. Nếu thiếu bất kỳ trường nào, response là `CLARIFICATION_REQUIRED` và trả `required_fields`. Giá trị chỉ được ghi khi parser nhận được phát biểu rõ ràng; phủ định như “không thiên sức mạnh” không bị biến thành `POWER`. Thay đổi người dùng nói sau sẽ ghi đè draft enum trước khi recommendation được gọi.

Recommendation Engine hiện hữu được gọi nguyên trạng; chatbot không thay scoring, coverage, rank hoặc cards.

## 6. Session lifecycle và security

- Session ID: random 144-bit base64url.
- Owner token: random 256-bit; Backend chỉ lưu SHA-256 hash và so sánh constant-time.
- Idle TTL: 20 phút.
- Absolute TTL: 60 phút.
- User turns: tối đa 12.
- Tổng sessions: mặc định 500, cấu hình được bằng environment.
- Duplicate `client_message_id`: cache response ngắn hạn 5 phút.
- Cleanup lazy khi acquire/create session.
- Reset kiểm tra ownership và rotate cả ID lẫn owner token.
- Không lưu raw conversation dài hạn hoặc PII.
- Restart làm mất session theo thiết kế MVP.

Giới hạn bảo mật còn lại: owner token là capability; production cần HTTPS và Frontend phải lưu trong `sessionStorage`, không log/analytics. RAM sessions/rate limits không chia sẻ giữa nhiều Backend instances.

## 7. Feature flags và limits

Mặc định:

```text
CHATBOT_ENABLED=false
CHATBOT_OLLAMA_ENABLED=false
```

Ollama chatbot còn phụ thuộc `AI_ADVISOR_OLLAMA_ENABLED=true`; không có cloud fallback.

Limits:

- Body: 16 KiB.
- Message: 1–500 ký tự, không HTML.
- Rate: 20 request/phút/owner mặc định.
- Concurrency: 2/owner và 10 toàn Backend mặc định.
- Ollama adapter: endpoint/model/context/concurrency giữ nguyên Phase 5D.1C.2A.

Prompt injection rõ ràng được route `OUT_OF_SCOPE`. Provider raw errors không xuất hiện trong response.

## 8. File thay đổi

### Tạo mới

- `Backend/config/chatbotConfig.js`
- `Backend/controllers/chatbotController.js`
- `Backend/middleware/chatbotLimits.js`
- `Backend/repositories/chatbotCatalogRepository.js`
- `Backend/routes/chatbotRoutes.js`
- `Backend/services/chatbotCatalogService.js`
- `Backend/services/chatbotFinderDraftService.js`
- `Backend/services/chatbotIntentRouter.js`
- `Backend/services/chatbotService.js`
- `Backend/services/chatbotSessionStore.js`
- `Backend/validators/chatbotValidator.js`
- `Backend/test/chatbot.unit.test.js`
- `Backend/test/chatbot.api.test.js`
- `docs/paddle-finder/phase-5d1c4-chatbot-backend-report.md`

### Chỉnh sửa

- `Backend/server.js` — đăng ký `/api/chatbot`.
- `docs/paddle-finder/phase-5d1c0-chatbot-api-contract.md` — chốt ownership header, reset endpoint và flags.

Không thêm dependency.

## 9. Kiểm thử

### Targeted Chatbot

**18/18 PASS**.

Bao phủ:

- CB01–CB11.
- Multi-turn, bổ sung tiêu chí và phủ định.
- Session isolation, owner mismatch, expiry, reset, duplicate message, max turns, max sessions.
- Entity mơ hồ và field thiếu.
- Giá/tồn kho hiện hành và spec NULL.
- Finder rank không đổi, context drift.
- Prompt injection và không lộ internal error.
- Ollama mock success, unavailable, timeout và unknown intent.
- Feature flag OFF.
- Rate limit và bounded concurrency.
- Strict payload, UUID và history rejection.

### Regression

Advisor + Finder: **34/34 PASS**.

Không có thay đổi đối với rank/score, evidence gate, NULL handling hoặc Advisor fingerprint.

### Cảnh báo môi trường test

Test process ghi cảnh báo `ER_ACCESS_DENIED_ERROR` khi module MySQL được import mà không có test credential. Các test sử dụng synthetic dependency injection, không thực hiện database mutation và vẫn PASS. Không có credential bị in.

### NOT RUN

- Live Ollama smoke: không chạy lại. Adapter đã đạt live 5/5 ở Phase 5D.1C.2A; runtime còn rủi ro host-memory và mock tests đủ để xác minh integration contract phase này.
- Production/clone database integration: không chạy vì không được ghi dữ liệu và repository chatbot chỉ read-only.
- Commerce/cart/checkout/order/payment/inventory: không chạy vì không sửa shared commerce logic.
- Frontend/E2E browser: chưa thuộc Phase 5D.1C.4.
- Knowledge/policy retrieval: chưa có corpus được phê duyệt.
- Gemini/OpenAI, vector database, multi-instance sessions: không triển khai.

## 10. Blockers và bước tiếp theo

Trước Chatbot Frontend cần chấp nhận các giới hạn:

1. CB09/CB10 chỉ trả limitation cho tới khi có corpus chính thức/versioned.
2. Session capability phải được Frontend quản lý trong `sessionStorage`; không đưa vào URL/log.
3. Local Ollama vẫn conditional về host-memory và flags phải OFF ngoài môi trường R&D.
4. Entity resolver hiện lexical, phù hợp catalog nhỏ; câu quá mơ hồ được hỏi lại thay vì suy đoán.
5. Production nhiều instance cần shared session/rate-limit store trong phase tương lai.

Không triển khai production, không commit/push và không tự chuyển sang Chatbot Frontend.
