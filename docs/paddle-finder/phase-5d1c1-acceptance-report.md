# Phase 5D.1C.1 — Acceptance report

## Baseline và phạm vi

- Branch `develop`, HEAD `c521afd80a3765fa4c199f80e8da4af0541a8766`.
- Bảo toàn thay đổi chưa commit Phase 5D–5D.1C.0.
- Chỉ thêm benchmark synthetic, result JSON và sáu báo cáo; không sửa business logic, database, Frontend hay dependency.

## Acceptance

| Hạng mục | Kết quả |
|---|---|
| Ollama official/local-only | PASS |
| Hai model đúng tag, digest ghi nhận | PASS |
| >=10 smoke case/model | PASS (20/model) |
| Structured JSON | PASS 100% |
| Intent >=90% | FAIL (85% / 65%) |
| Claim selection >=90% | FAIL (không claim thừa 45% / 10%) |
| Warm p50 <=5s | PASS (3,35s / 2,25s) |
| Warm p95 <=12s | PASS (6,21s / 3,06s) |
| Advisor 60 cases | NOT RUN — smoke gate fail |
| Environment B | NOT RUN — chưa bảo đảm DB phi production |
| Cloud API cost | 0 VND |

## Kết luận

**CONDITIONAL PASS cho hạ tầng cục bộ; FAIL cho việc chọn model production.** Ollama, GPU offload, structured output và latency warm hoạt động. Chất lượng semantic/grounding chưa đạt nên không tích hợp Backend ở Phase này.

Blocker tiếp theo: thiết kế pre-router/entity resolution deterministic, thu hẹp claim catalog theo ngữ cảnh, kiểm thử lại; hoặc xin phê duyệt benchmark model khác/8B với đánh giá tài nguyên riêng.

Full functional regression: **NOT RUN** vì không sửa source chức năng. `node --check` benchmark scripts PASS; `git diff --check` PASS (chỉ có cảnh báo line-ending ở file tồn tại từ phase trước).

## File Phase 5D.1C.1

- `Backend/test/fixtures/localAiChatbotBenchmark.json`
- `Backend/test/local-ai-benchmark.js`
- `Backend/test/local-ai-advisor-benchmark.js`
- hai JSON trong `Backend/test/results/`
- sáu báo cáo `phase-5d1c1-*.md`.

Không commit/push. Dừng tại Phase 5D.1C.1.
