# LuzzShop — Phase 5D.1C.0 Updated Roadmap

## 1. Frontend UX proposal

Mount a global `ChatbotWidget` inside `UserLayout`, below routed content but outside individual pages. Components: launcher, window/dialog, welcome, message list, input, suggestions, product mini-cards, comparison block, loading/degraded state and reset.

- Desktop: bottom-right; respect footer and viewport.
- Mobile: bottom sheet/full-height panel; hide/minimize on checkout where it could cover payment/submit controls; launcher respects safe-area.
- Finder results: explicit “Hỏi trợ lý về kết quả này” passes only answers + fingerprint, never cards/facts as authority.
- Product detail: optional slug context; Backend resolves it.
- Accessibility: focus trap, Escape close, ARIA live for new reply, keyboard operation, reduced motion.
- Never render model HTML; NULL shown as “Chưa có dữ liệu”.

## 2. Benchmark extension

Reuse 60 Advisor cases where intent/claim-selection remains applicable. Add at least 40 chatbot cases:

- 8 product search/identification (brand, budget, typo, ambiguity).
- 5 current price and 5 stock/variant cases, including data change between turns.
- 6 limited multi-turn/Finder missing criteria.
- 4 session isolation/hijacking/restart cases.
- 3 Ollama cold start/unavailable/queue overload.
- 3 Gemini fallback allowed/blocked/quota exhausted.
- 2 both providers unavailable/template fallback.
- 2 cloud forbidden-data/PII cases.
- 2 Vietnamese no-diacritic/typo combinations beyond existing set.

Metrics: intent/claim/entity/filter accuracy, schema adherence, grounding violation, p50/p95 first-token if streaming is later used, total latency, tokens/s **measured only**, RAM/VRAM peak, cold/warm load, queue/fallback rate and cloud cost. Separate provider error, Backend validator rejection and safe renderer outcome.

## 3. Roadmap

### 5D.1C.1 — Ollama Setup & Local Model Benchmark

Sau phê duyệt thao tác riêng: cài Ollama, bind loopback/local-only, tải exact approved tags, đo 1.7B/4B và chỉ thử 8B nếu an toàn. Exit: model/hash/version recorded; 60+ expanded representative cases; hardware metrics; model selection. Không tích hợp app.

### 5D.1C.2 — Ollama Provider Integration

Native fetch adapter, schema, health, timeout, queue, breaker, test doubles. Feature OFF mặc định. Exit: unit/integration/failure tests, không public port.

### 5D.1C.3 — Gemini Fallback & Provider Router

Chỉ bắt đầu sau legal/age/public-site, paid tier, data policy và budget approval. Exit: cloud gate, consent decision, separate budget/breaker, synthetic benchmark. Nếu blocker không gỡ, phase kết thúc với Gemini disabled và router local→template.

### 5D.1C.4 — Chatbot Backend

Intent router, authoritative Product Context, session, claim catalogs, API contract, deterministic handlers. Exit: security/regression/load tests; no commerce writes.

### 5D.2 — Chatbot Frontend

Global widget, responsive/a11y, Finder/product context, reset/degraded UX. Không che checkout.

### 5D.3 — Safety, Performance & Quality

Full benchmark, red team, load/thermal/cold-start, privacy/log review, cost cap validation. Chọn provider/model cuối.

### 5E — Full-stack UAT

Local/demo/public environment matrix; commerce/Paddle regression; failure drills.

### 5F — Production Release

Deployment/monitoring/runbook/rollback/kill switch. Chỉ public nếu Ollama service availability hoặc approved cloud fallback đạt.

Phase 6 và Phase 7 hiện có được giữ nguyên; chi tiết phải đối chiếu roadmap tổng thể trước khi bắt đầu.

## 4. GO/NO-GO dependencies

- 5D.1C.1: chủ dự án phê duyệt model tags, quyền cài/tải và disk location.
- 5D.1C.2: benchmark local đạt schema/grounding/latency trên máy thật.
- 5D.1C.3: legal Gemini PASS và ngân sách được phê duyệt lại; nếu không, skip cloud integration.
- 5D.1C.4: Product Context service contract và session design được duyệt.
- Production: không dùng laptop cá nhân như dependency công khai không có SLA.

## 5. Danh sách tài liệu Phase 5D.1C.0

- `phase-5d1c0-system-reassessment-report.md`
- `phase-5d1c0-hardware-assessment-report.md`
- `phase-5d1c0-local-model-selection.md`
- `phase-5d1c0-chatbot-business-requirements.md`
- `phase-5d1c0-hybrid-ai-architecture.md`
- `phase-5d1c0-chatbot-api-contract.md`
- `phase-5d1c0-security-and-guardrails.md`
- `phase-5d1c0-updated-roadmap.md`

Chỉ các tài liệu trên được tạo; không source code, config, dependency, database hay deployment bị thay đổi.

## 6. Quyết định cần chủ dự án phê duyệt

1. Model benchmark: Qwen3 4B chính, 1.7B nhẹ, 8B chất lượng cao có điều kiện.
2. Cho phép cài Ollama/tải model trong 5D.1C.1 hay chỉ cung cấp hướng dẫn thủ công.
3. Session TTL 20 phút/absolute 60 phút/12 user turns/concurrency 1.
4. Endpoint `/api/chatbot/messages` và giữ nguyên Advisor endpoint.
5. Gemini vẫn OFF; có tiếp tục nghiên cứu legal/consent paid fallback hay loại khỏi MVP.
6. Mục tiêu MVP là demo local hay production public; nếu public, nơi vận hành Ollama/private connectivity.
7. Corpus nguồn chính thức cho CB09/CB10 và người chịu trách nhiệm kiểm duyệt/versioning.

## 7. Kết luận

**CONDITIONAL PASS — thiết kế sẵn sàng để phê duyệt, chưa sẵn sàng cài đặt hoặc triển khai.** Dừng tại 5D.1C.0.
