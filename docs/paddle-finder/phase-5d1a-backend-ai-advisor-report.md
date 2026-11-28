# LuzzShop — Phase 5D.1A Backend AI Advisor Report

Ngày: 27/11/2026

## 1. Kết luận

Đã xây dựng nền tảng Backend AI Advisor v1.0 theo mô hình **claim selection**, chỉ sử dụng Mock Provider và không gọi dịch vụ AI bên ngoài. Recommendation Engine vẫn là nguồn duy nhất quyết định candidate, điểm và thứ hạng. Không có migration, thay đổi schema, ghi dữ liệu production hoặc thay đổi commerce.

## 2. Baseline

- Branch `develop`, local và `origin/develop` cùng HEAD `c521afd80a3765fa4c199f80e8da4af0541a8766` trước triển khai.
- Working tree ban đầu chỉ có sáu tài liệu Phase 5D chưa commit.
- Baseline: Backend 42/42, Frontend 11/11, ESLint PASS, Vite build PASS.
- Database target được kiểm tra theo tên nhưng không ghi credential vào báo cáo. Integration mutations chỉ chạy trong clone có guard.

## 3. Implementation

### Context integrity

Recommendation API bổ sung `context_fingerprint` tương thích ngược. Fingerprint có version `advisor-context-v1`, dùng SHA-256 trên canonical serialization và bao phủ input đã chuẩn hóa, algorithm/rule version, candidates/thứ tự, score/breakdown/coverage, giá/stock, variants, chất lượng, facts, evidence, reasons/trade-offs và limitations. Timestamp không nằm trong fingerprint.

Advisor nhận fingerprint đang hiển thị, tự chạy lại `paddleFinderService.recommend()`, rồi so sánh. Mismatch trả `409 CONTEXT_CHANGED`, không gọi Provider và không tự thay cards.

### Claim grounding

Claim Catalog chỉ tạo `FACT` từ fact khác NULL có nguồn `VERIFIED` hỗ trợ đúng field; inference phải đến từ breakdown/rule/reasons hiện hữu; limitation đến từ missing/trade-offs/limitations; general explanation dùng glossary nội bộ versioned. Provider không tạo văn bản kỹ thuật: chỉ chọn intent, claim IDs, thứ tự và suggested-question IDs. Backend validate allow-list rồi dựng plain text từ catalog.

### Provider và vận hành

- Provider adapter độc lập business logic.
- Mock Provider deterministic, mô phỏng valid, timeout, unavailable, rate limit, invalid JSON/schema, unknown claim, outside context, truncated, empty và oversized output.
- Mock chỉ được factory kích hoạt khi `NODE_ENV` là `test`/`development`, flag cho phép Mock bật rõ ràng; feature flag Advisor mặc định OFF.
- Không retry MVP; timeout Provider 8 giây và endpoint deadline 10 giây theo config.
- Rate baseline 5/phút/IP, 30/giờ/IP; concurrency 2/IP và 5/instance.
- Circuit breaker: 5 lỗi đủ điều kiện, cooldown 60 giây, một half-open probe.
- Token estimator dùng UTF-8 bytes/2 theo hướng thận trọng cho tới khi có tokenizer chính thức.
- Budget guard reservation hỗ trợ daily request/token/cost và monthly cost ceiling. Accounting in-memory không được coi là giới hạn tuyệt đối khi restart hoặc chạy nhiều instance.
- Provider production tương lai bị fallback nếu thiếu budget ceiling hoặc verified pricing config.

### Bảo mật

- Strict input; one-shot; history có nội dung bị reject.
- Body Advisor 16 KiB; question 1–500 ký tự; `top_k` 1–5.
- Reject client result/facts/sources/rank/score và mọi unknown field.
- Question được redaction best-effort với email, số điện thoại và token-like value trước Provider; không tuyên bố phát hiện PII tuyệt đối.
- Không log raw prompt/question, credential hoặc provider output.
- Provider không có DB, SQL, browser hoặc commerce tool.
- Advisor response không nhận URL từ Provider; references chỉ dựa trên context allow-list.

## 4. API

### Recommendation

`POST /api/paddle-finder/recommendations` giữ nguyên hành vi và thứ tự, chỉ thêm:

```json
{"context_fingerprint":"advisor-context-v1:<sha256>"}
```

### Advisor

`POST /api/paddle-finder/advisor`

Request gồm `question`, `answers`, `top_k`, `context_fingerprint`. Các mode/status được phân biệt: `MOCK`, `AI` (dành cho adapter tương lai), `TEMPLATE_FALLBACK`, `ADVISOR_DISABLED`, `NO_CANDIDATE`; lỗi gồm validation, payload too large, rate limit, context changed, recommendation unavailable và internal error.

API contract Phase 5D đã được cập nhật cho one-shot, fingerprint, claim selection và `409 CONTEXT_CHANGED`.

## 5. File thay đổi

### Tạo mới

- `Backend/config/paddleAdvisorConfig.js`
- `Backend/controllers/paddleAdvisorController.js`
- `Backend/middleware/paddleAdvisorLimits.js`
- `Backend/providers/aiProviderAdapter.js`
- `Backend/providers/mockAIProvider.js`
- `Backend/services/paddleAdvisorBudgetGuard.js`
- `Backend/services/paddleAdvisorCircuitBreaker.js`
- `Backend/services/paddleAdvisorClaimCatalog.js`
- `Backend/services/paddleAdvisorFallbackService.js`
- `Backend/services/paddleAdvisorOutputValidator.js`
- `Backend/services/paddleAdvisorPromptPolicy.js`
- `Backend/services/paddleAdvisorResponseRenderer.js`
- `Backend/services/paddleAdvisorService.js`
- `Backend/services/paddleAdvisorTokenCounter.js`
- `Backend/services/paddleContextFingerprintService.js`
- `Backend/validators/paddleAdvisorValidator.js`
- `Backend/test/paddleAdvisor.unit.test.js`
- `Backend/test/paddleAdvisor.api.test.js`
- Tài liệu báo cáo này.

### Chỉnh sửa

- `Backend/routes/paddleFinderRoutes.js`
- `Backend/services/paddleFinderService.js`
- `Backend/services/paddleExplanationService.js`
- `Backend/test/paddleSpec.integration.test.js`
- `docs/paddle-finder/phase-5d-ai-advisor-api-contract.md`

Sáu tài liệu Phase 5D vẫn được giữ nguyên ngoại trừ API contract được cập nhật theo quyết định Phase 5D.1A.

## 6. Kiểm thử

Các nhóm được bao phủ:

- Fingerprint deterministic và drift do price/stock/rank/score/evidence/algorithm.
- Strict validation, one-shot và client-owned field rejection.
- VERIFIED evidence, NULL, unknown/duplicate/out-of-context claim.
- Intent relevance và so sánh phải có claim của ít nhất hai sản phẩm.
- Mock valid/error scenarios, timeout, fallback và context mismatch không gọi Provider.
- Budget reservation race, rate/concurrency release và circuit half-open.
- HTTP API MOCK 200 và context drift 409.
- Clone integration xác nhận Recommendation trả fingerprint, Advisor disabled fallback và history rejection.
- Regression Recommendation, Paddle Specs, guest/auth checkout, concurrency, order và inventory.

Kết quả cuối:

| Nhóm | Kết quả |
|---|---:|
| Backend full suite | **56/56 PASS** |
| Advisor unit + API tests | **14/14 PASS** (nằm trong full suite) |
| Frontend tests | **11/11 PASS** |
| Frontend ESLint | PASS |
| Vite production build | PASS; chỉ còn chunk-size warning hiện hữu |
| Node syntax check file Advisor | **16/16 PASS** |
| Commerce concurrency/order/checkout/inventory regression | PASS |
| Paddle Finder/Paddle Specs regression | PASS |

## 7. Giới hạn còn lại

- Chưa có provider/model thật, SDK, API key, verified pricing hoặc benchmark tiếng Việt.
- Budget/rate/circuit state là in-memory; restart hoặc nhiều instance làm mất/chia cắt accounting.
- PII redaction là best-effort, không bảo đảm phát hiện mọi dữ liệu cá nhân người dùng tự nhập.
- Token count là ước tính thận trọng, chưa phải tokenizer chính thức.
- Frontend chưa dùng `context_fingerprint` hoặc Advisor API; Phase này chỉ xây Backend.
- Feature flag mặc định OFF; không đủ điều kiện bật production với Provider thật.

## 8. Trạng thái

Nền tảng Backend với Mock Provider hoàn tất trong phạm vi Phase 5D.1A. Không tự chuyển sang tích hợp Provider thật hoặc Frontend.
