# LuzzShop — Phase 5D.1C.2: Guarded Ollama Backend Integration

Ngày kiểm tra: 27/11/2026 (Asia/Saigon)

## 1. Kết luận

**CONDITIONAL PASS — mã tích hợp guarded và các kiểm thử mock/regression đạt yêu cầu; NO-GO để bật Ollama live.**

Backend đã được chuyển sang kiến trúc deterministic-first. Ollama chỉ được phép hỗ trợ phân loại intent cho câu hỏi mà router không xác định chắc chắn. Backend vẫn toàn quyền quyết định status, entity, filters, claims, suggested questions và nội dung response. Feature flag Ollama mặc định tắt.

Live smoke không đủ điều kiện nghiệm thu vì Ollama trả HTTP 500 khi khởi động model. Chẩn đoán đã xác định `llama-server` thoát với mã Windows `0xc0000409` trong bước CUDA PTX JIT compilation. Theo yêu cầu fail-fast, không chạy lại hàng loạt và không gọi cloud fallback.

## 2. Kiến trúc thực tế

Luồng xử lý:

1. Validate request và tái tính Recommendation Engine ở Backend.
2. Kiểm tra context fingerprint trước mọi lần gọi provider.
3. Deterministic router phân loại intent rõ ràng, gồm cả prompt injection/out-of-scope.
4. Chỉ câu hỏi chưa xác định mới được chuyển tới Ollama intent adapter.
5. Adapter chỉ chấp nhận structured output gồm `intent` trong allow-list và `clarification_required` kiểu boolean.
6. Backend bỏ qua mọi khả năng để LLM quyết định status/claims hoặc dữ liệu nghiệp vụ.
7. Backend chọn claims từ authoritative Claim Catalog, validate fail-closed rồi render response.
8. Khi Ollama unavailable, timeout, quá concurrency hoặc output sai contract, API trả safe clarification/template fallback; không gọi cloud.

Các giới hạn provider:

- Endpoint cố định: `http://127.0.0.1:11434`.
- Model cố định: `qwen3:4b-instruct-2507-q4_K_M`.
- Context: 4096 tokens.
- Concurrency provider: 1.
- Structured output; `think: false`; không retry tự động.
- Health timeout mặc định: 2 giây.
- Provider timeout mặc định: 15 giây.
- Overall endpoint deadline mặc định: 18 giây.

## 3. Cấu hình và trạng thái mặc định

Tính năng chỉ có thể dùng khi đồng thời cấu hình:

```text
AI_ADVISOR_ENABLED=true
AI_ADVISOR_PROVIDER=ollama
AI_ADVISOR_OLLAMA_ENABLED=true
```

Giá trị mặc định hiện tại là Advisor OFF, provider `none`, Ollama OFF. Không có cấu hình production nào được bật trong phase này. Không có API key hoặc credential mới.

## 4. File thay đổi trong Phase 5D.1C.2

- `Backend/config/paddleAdvisorConfig.js`
- `Backend/providers/ollamaIntentProvider.js`
- `Backend/providers/mockAIProvider.js`
- `Backend/services/paddleAdvisorIntentRouter.js`
- `Backend/services/paddleAdvisorClaimSelector.js`
- `Backend/services/paddleAdvisorService.js`
- `Backend/test/paddleAdvisor.unit.test.js`
- `Backend/test/paddleAdvisor.api.test.js`
- `Backend/test/local-ai-ollama-integration-smoke.js`
- `Backend/test/results/local-ai-ollama-integration-smoke.json`
- `Backend/test/results/local-ai-ollama-integration-diagnostic.json`
- `docs/paddle-finder/phase-5d-ai-advisor-api-contract.md`
- `docs/paddle-finder/phase-5d1c2-ollama-integration-report.md`

Các file Advisor nền tảng khác đang tồn tại trong working tree từ các phase trước; chúng không được xem là thay đổi mới riêng của Phase 5D.1C.2.

## 5. Targeted tests

Kết quả: **17/17 PASS**.

Đã kiểm tra:

- Feature flag OFF trả fallback an toàn.
- Deterministic path không gọi provider.
- Intent hợp lệ, intent không hợp lệ và output ngoài allow-list.
- Câu hỏi mơ hồ được chuyển đúng sang intent provider.
- Ollama unavailable, timeout, invalid JSON và invalid structured output.
- Prompt injection được chặn deterministic.
- Concurrency guard từ chối request thứ hai, không retry.
- Status và claims do Backend quyết định, không bị provider ghi đè.
- Context fingerprint drift trả 409 trước khi gọi provider.
- Rank/score từ Recommendation Engine không thay đổi.
- Loopback endpoint cố định và schema output nghiêm ngặt.

HTTP provider errors được kiểm thử bằng mock `fetch`; không cần gọi cloud hay database production.

## 6. Regression tests

Lệnh kiểm thử liên quan Advisor và Finder đạt **34/34 PASS**:

- Advisor API/unit: 17/17.
- Finder unit/scenarios: 17/17.

Các test xác nhận Radar không ảnh hưởng score, NULL không thành 0, evidence gate và ranking vẫn giữ nguyên.

Trong quá trình teardown, module kết nối MySQL ghi cảnh báo `ER_ACCESS_DENIED_ERROR` do môi trường test không nạp database credential. Test vẫn hoàn tất PASS, không có mutation database và không có credential nào được in.

### NOT RUN

- Commerce, cart, checkout, order, payment, inventory và Paddle Specs integration không chạy lại vì phase này không sửa các module đó hoặc shared database layer.
- Full 60-case benchmark không chạy lại theo giới hạn phase.
- Không benchmark lại model 1.7B/8B.
- Không kiểm thử production và không gọi Gemini/OpenAI.

## 7. Live local smoke và sự cố evaluator

Smoke dự kiến gồm 8 ca: 3 deterministic và 5 ca cần Ollama.

- Deterministic: **3/3 PASS**, provider calls = 0.
- Ollama: **0 successful model outputs / 5 ca dự kiến**.
- LLM intent accuracy: **không đo được**, vì không có output model hợp lệ.
- Safe fallback: hoạt động; API không nhận claim/status/rank/score do LLM tạo.

File kết quả smoke lần đầu có trường `llm_intent_accuracy: 1`. Metric này **bị vô hiệu hóa** và không được dùng làm bằng chứng nghiệm thu. Nguyên nhân là harness cũ gán `expected_intent` khi provider không trả output, đồng thời không ghi nhận provider exception là một lần gọi thất bại. Harness đã được sửa để:

- Ghi nhận cả provider success và provider error.
- Không thay output thiếu bằng expected label.
- Chỉ PASS đường Ollama khi provider thực sự trả output hợp lệ.
- Báo riêng `llm_successful_outputs` và `provider_error_code`.

Không chạy lại harness sau khi sửa vì chẩn đoán trực tiếp đã gặp lỗi startup nghiêm trọng; việc tiếp tục inference sẽ vi phạm yêu cầu fail-fast.

## 8. Chẩn đoán live Ollama

- Ollama health endpoint từng trả version `0.40.18`, chứng minh daemon có thể phản hồi.
- Request inference đơn lẻ trả HTTP 500 và adapter ánh xạ thành `UNAVAILABLE`.
- Root cause đã sanitize: `llama-server` thoát với Windows `0xc0000409` trong CUDA PTX JIT compilation.
- Retry: không thực hiện.
- Cloud fallback: không thực hiện.
- Sau kiểm tra: không có tiến trình Ollama đang chạy và `/api/ps` báo 0 model đã load.

Diagnostic tái lập được lưu tại `Backend/test/results/local-ai-ollama-integration-diagnostic.json`. Log không chứa prompt nhạy cảm, secret hoặc credential.

## 9. Safety và tương thích API

- Recommendation Engine vẫn authoritative; không sửa scoring/ranking.
- Fingerprint validation chạy trước provider.
- Claim selection dùng Claim Catalog và validator fail-closed.
- LLM chỉ trả intent/clarification signal, không có trường status, entity, filter, claim, score hoặc rank trong contract.
- API Advisor giữ request/response contract hiện tại; chỉ bổ sung mode xử lý nội bộ và cấu hình provider.
- Không thêm dependency; adapter dùng native `fetch`.
- Không thay đổi Frontend, database hoặc migration.
- Không chạy production, không commit và không push.

## 10. Blocker và bước tiếp theo

Blocker duy nhất ngăn bật Ollama live là lỗi CUDA PTX JIT/startup. Trước khi cân nhắc production readiness cần:

1. Khắc phục tương thích GPU driver/CUDA/Ollama cho model 4B mà không thay đổi business runtime.
2. Chạy lại 5–10 ca live bằng harness đã sửa.
3. Có tối thiểu một mẫu số hợp lệ cho các ca thực sự gọi LLM và đạt intent accuracy >= 90%.
4. Xác nhận p50/p95 trên API path sau khi model hoạt động ổn định.
5. Giữ feature flags OFF cho tới khi các điều kiện trên PASS.

Phase này không phải bằng chứng production readiness. Trạng thái phù hợp là **CONDITIONAL PASS cho guarded integration; NO-GO cho việc bật Ollama live**.
