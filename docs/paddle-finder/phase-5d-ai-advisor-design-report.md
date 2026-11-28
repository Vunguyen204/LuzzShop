# LuzzShop — Phase 5D AI Advisor Design Report

Ngày: 27/11/2026

Kết luận: **CONDITIONAL PASS — thiết kế sẵn sàng để phê duyệt, chưa được triển khai**

## 1. Baseline

| Kiểm tra | Kết quả |
|---|---|
| Branch | `develop` |
| Local HEAD | `c521afd80a3765fa4c199f80e8da4af0541a8766` |
| `origin/develop` | Cùng HEAD |
| Ahead/behind | 0/0 |
| Working tree trước Phase 5D | Sạch |
| `git diff --check` trước Phase 5D | PASS |

Không phát hiện baseline sai lệch. Phase này không gọi AI, không thay database/source chức năng/dependency và không chạy migration.

## 2. Kết quả khảo sát source thực tế

- `POST /api/paddle-finder/recommendations` là public route, áp in-memory rate limit 30 request/phút/IP.
- Validator reject unknown fields, chuẩn hóa sáu answers, budget 1–100.000.000 và `top_k` 1–5.
- Service lấy snapshot từ repository, hard-filter product/spec/evidence/stock/budget, chấm điểm và sort deterministic.
- Engine chỉ score representative weight, width, length và handle; Radar/material/core/advanced metrics không tham gia rank.
- Response có đủ rank/score/coverage/breakdown/template reasons/tradeoffs/missing specs/VERIFIED source references để tạo grounded context.
- Frontend không tính lại điểm, chỉ giữ answers/response trong React state và giữ thứ tự Backend. Khi reset/chỉnh questionnaire có thể xóa Advisor context.
- Auth hiện không cần cho Finder. Advisor public phù hợp trải nghiệm guest; auth tùy chọn không được cấp quyền dữ liệu khác.
- Commerce không có dependency với Finder ngoài link product detail; Advisor không cần chạm cart/checkout/order/inventory/payment.

## 3. Kiến trúc đề xuất

Advisor endpoint độc lập, Backend recompute recommendation từ questionnaire. Context Builder chuyển response thành allow-listed context; provider chỉ diễn đạt; Output Validator kiểm tra schema, product/evidence IDs và claim-level grounding. Mọi lỗi AI chuyển sang template fallback, không làm hỏng kết quả Finder.

Recommendation Engine vẫn là nguồn quyết định duy nhất. AI không được thay rank/score, thêm candidate, tạo facts/Radar, xác minh source, gọi Internet, query DB hay thực hiện commerce.

## 4. Phạm vi v1.0

Cho phép giải thích kết quả, so sánh products trong context, giải thích facts/rules/questionnaire, nêu trade-offs và missing data bằng tiếng Việt. Khuyến nghị phát hành one-shot trước; contract hỗ trợ history ngắn để có thể bật bounded multi-turn sau red-team/load test. Không lưu hội thoại lâu dài.

## 5. Context integrity

Đã so sánh recompute, signed snapshot và server snapshot. Chọn **Backend recompute** vì không cần bảng/cache/signing lifecycle, luôn dùng verification/price/stock hiện thời và không tin client. Trade-off là kết quả có thể drift so với cards; API phải trả `REFRESHED` và UI phải yêu cầu làm mới khi có khác biệt.

## 6. Contract, guardrails và fallback

- Endpoint dự kiến: `POST /api/paddle-finder/advisor`; Recommendation API giữ nguyên.
- Strict input, question 500 ký tự, history tối đa hai cặp, body 16 KiB.
- Rate baseline 5/phút và 30/giờ/IP, concurrency 2, provider 8 giây, endpoint 10 giây, output cap 500 tokens; cần load test trước chốt.
- Structured output phân loại FACT/ENGINE_INFERENCE/LIMITATION, có product/field/evidence mapping.
- Fail-closed khi sai schema/ID/claim/number; template fallback dùng nội dung giải thích hiện hữu.
- Feature flag mặc định OFF; secret chỉ Backend; log không chứa prompt/key/PII/raw history.

## 7. Provider và chi phí

Phase 5D không chốt provider/model và không xác nhận đơn giá vì đây là thông tin thay đổi. Phase code cần benchmark các adapter bằng cùng test set tiếng Việt và đối chiếu tài liệu chính thức tại thời điểm lựa chọn. Công thức chi phí và các mức 100/1.000/10.000 request/tháng đã được định nghĩa trong tài liệu guardrails; chỉ điền giá đã xác minh.

## 8. Frontend đề xuất

Panel “Hỏi thêm về kết quả” nằm trong results, không chen vào hoặc đổi thứ tự card. Chỉ gọi API sau thao tác chủ động; có suggested questions, loading, error, retry và badge fallback. Render plain text, không raw HTML. Khi answers thay đổi/reset, abort request và xóa history/context. Responsive và không bắt buộc dùng AI.

## 9. Test plan

Ma trận 30 case bao phủ normal explanation/comparison, missing/unverified/conflict, direct/indirect injection, fabricated facts/evidence, score/rank tampering, drift, zero/single candidate, provider failure, schema/rate/budget/history/XSS và regression Finder/commerce. Grounded technical claims và nhóm security bắt buộc 100% PASS.

## 10. File đã tạo

1. `docs/paddle-finder/phase-5d-ai-advisor-architecture-design.md`
2. `docs/paddle-finder/phase-5d-ai-advisor-api-contract.md`
3. `docs/paddle-finder/phase-5d-ai-advisor-prompt-policy.md`
4. `docs/paddle-finder/phase-5d-ai-advisor-guardrails.md`
5. `docs/paddle-finder/phase-5d-ai-advisor-test-plan.md`
6. `docs/paddle-finder/phase-5d-ai-advisor-design-report.md`

Không có file source, package, lockfile, migration hay database nào thay đổi.

## 11. Rủi ro và giả định

- In-memory limiter không chia sẻ quota giữa nhiều Backend instance.
- Recompute có thể làm cards và Advisor khác nhau khi stock/price thay đổi; UI sync là bắt buộc.
- Model structured output không đồng nghĩa đúng sự thật; claim validator/fallback là bắt buộc.
- Provider/model/pricing/data policy chưa được chọn và phải xác minh chính thức.
- Chưa có glossary kỹ thuật versioned riêng; v1.0 chỉ nên dùng template/facts hiện hữu hoặc bổ sung glossary code-reviewed ở phase sau.
- Public endpoint có rủi ro lạm dụng chi phí; feature flag, multi-window quota, concurrency và daily ceiling là điều kiện GO.

## 12. Quyết định cần chủ dự án phê duyệt

1. Chọn Backend recompute làm context integrity v1.0.
2. Phát hành one-shot trước hay bật bounded multi-turn ngay từ đầu.
3. Advisor public hoàn toàn hay quota bổ sung cho user đăng nhập (không thay quyền dữ liệu).
4. Ngân sách tháng/daily ceiling và timeout/SLA.
5. Provider/model sau benchmark và chính sách retention/training phù hợp.
6. Khi context drift: tự refresh cards từ response hay yêu cầu người dùng bấm làm mới (đề xuất yêu cầu xác nhận rõ).
7. Có cho phép source URL xuất hiện trong câu trả lời hay chỉ hiển thị link do UI dựng từ references (đề xuất UI dựng).
8. Ngưỡng circuit breaker và chính sách retry production.

## 13. Kết luận

**CONDITIONAL PASS.** Thiết kế đáp ứng ranh giới AI/Engine, context integrity, API contract, prompt policy, output grounding, fallback, chi phí, bảo mật và test matrix. Điều kiện trước Phase 5D.1 là chủ dự án phê duyệt các quyết định ở mục 12, chọn provider sau đối chiếu tài liệu chính thức và giữ feature flag OFF cho tới khi toàn bộ security/regression gates PASS.

Dừng tại Phase 5D; không tự chuyển sang triển khai.
