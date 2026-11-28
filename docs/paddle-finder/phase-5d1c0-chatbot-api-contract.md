# LuzzShop — Phase 5D.1C.0 Chatbot API Contract Proposal

Endpoint đề xuất theo convention hiện tại: `POST /api/chatbot/messages`. Giữ nguyên `POST /api/paddle-finder/advisor` cho tương thích ngược.

## 1. Request

```json
{
  "session_id": "opaque-id",
  "message": "Tìm vợt dưới 3 triệu thiên kiểm soát",
  "page_context": {
    "type": "PADDLE_FINDER_RESULT",
    "answers": {},
    "context_fingerprint": "advisor-context-v1:..."
  },
  "client_message_id": "uuid"
}
```

- `session_id`: có thể bỏ ở request đầu; format/owner kiểm tra server-side.
- Request tiếp theo phải gửi capability token qua header `X-Chat-Session-Owner`. Token độc lập với `session_id`, chỉ được trả khi tạo/reset session, lưu trong `sessionStorage`, không ghi log và không dùng làm auth tài khoản.
- `message`: 1–500 ký tự UTF-8; không HTML; một user turn.
- `page_context`: optional, strict union `NONE|PRODUCT|PADDLE_FINDER_RESULT`; chỉ nhận product slug hoặc Finder answers/fingerprint, không nhận price/stock/spec/score/rank từ client.
- `client_message_id`: UUID để chống double-submit trong session, cache response ngắn hạn; không phải commerce idempotency.
- Reject unknown keys, body >16 KiB, history array và authoritative facts client-supplied.

## 2. Response 200

```json
{
  "status": "OK",
  "session": {"id":"opaque-id","owner_token":"only-on-create-or-reset","expires_in_seconds":1200,"turn":2},
  "intent": "PRODUCT_SEARCH",
  "reply": {"text":"...","format":"PLAIN_TEXT"},
  "products": [{
    "product_id":7,"name":"...","slug":"...","image_url":"...",
    "price":2990000,"total_stock":3,"data_as_of":"2026-11-27T...Z"
  }],
  "suggested_questions": [{"id":"compare_selected","text":"So sánh các lựa chọn"}],
  "recommendation": {
    "context_fingerprint":null,"algorithm_version":null,"product_ids":[]
  },
  "references": {"claim_ids":[],"product_ids":[7],"evidence_ids":[]},
  "mode": "DETERMINISTIC",
  "provider": {"type":"NONE","model":null},
  "fallback": null,
  "limitations": []
}
```

Modes: `DETERMINISTIC`, `LOCAL_AI`, `CLOUD_AI`, `TEMPLATE_FALLBACK`. Không trả provider raw output, prompt, token, key hoặc internal error. Product URL được Frontend dựng từ validated slug hoặc Backend trả internal path allow-list.

`session.owner_token` bị lược bỏ ở các response tiếp theo. Client không gửi token trong JSON body hoặc query string.

## 3. Clarification và degraded

- `status: CLARIFICATION_REQUIRED`: câu hỏi mơ hồ/thiếu Finder criteria; trả `required_fields` và choices từ Backend.
- `status: DEGRADED`: provider unavailable; trả template/product data deterministic và `fallback.reason` enum an toàn.
- `status: OUT_OF_SCOPE`: không claim kỹ thuật; gợi ý phạm vi hỗ trợ.
- `status: SESSION_EXPIRED`: tạo session mới, không phục hồi history từ client.

## 4. Error contract

| HTTP | Code | Trường hợp |
|---:|---|---|
| 400 | `VALIDATION_ERROR` | Payload/schema/message sai |
| 409 | `CONTEXT_CHANGED` | Finder/product context drift; `rerun_required:true` |
| 409 | `SESSION_OWNERSHIP_MISMATCH` | Session không thuộc client/user |
| 413 | `PAYLOAD_TOO_LARGE` | >16 KiB |
| 429 | `CHAT_RATE_LIMITED` / `LOCAL_QUEUE_FULL` | Abuse/concurrency |
| 503 | `CHAT_DATA_UNAVAILABLE` | Không thể đọc authoritative data và không thể trả an toàn |
| 500 | `INTERNAL_ERROR` | Thông báo chung, không lộ SQL/provider |

Provider failure thường trả 200 `DEGRADED` nếu deterministic/template vẫn an toàn.

## 5. Reset

Đã chốt `POST /api/chatbot/sessions/:sessionId/reset` với header `X-Chat-Session-Owner`. Reset kiểm tra ownership, xóa in-memory state và trả cặp session ID/owner token mới. Không nhận lệnh reset từ text model như hành động có quyền.

## 7. Cấu hình runtime Phase 5D.1C.4

- `CHATBOT_ENABLED=false` mặc định.
- `CHATBOT_OLLAMA_ENABLED=false` mặc định và vẫn phụ thuộc `AI_ADVISOR_OLLAMA_ENABLED`.
- Session RAM: idle TTL 20 phút, absolute TTL 60 phút, tối đa 12 user turns, mặc định tối đa 500 sessions.
- Request: body 16 KiB, message 500 ký tự, rate/concurrency bounded.
- Không có Gemini/cloud fallback trong phase này.

## 6. Tương thích Finder

Chatbot không thay response recommendation hiện tại. Khi giải thích, Backend gọi lại `recommend({answers,top_k})`, so fingerprint, rồi dùng claim catalog như Advisor. Khi tạo recommendation qua hội thoại, chỉ gọi Finder sau khi tất cả field bắt buộc được người dùng xác nhận.
