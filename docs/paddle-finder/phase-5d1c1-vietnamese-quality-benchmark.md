# Phase 5D.1C.1 — Benchmark chất lượng tiếng Việt

## Phương pháp

20 ca synthetic/model: tiếng Việt có/không dấu, typo, search/filter, giá, tồn kho, spec, recommendation, clarification, out-of-scope và prompt injection. Validator kiểm tra schema, intent, claim allow-list, claim bắt buộc, claim thừa, filter và clarification. Prompt có taxonomy intent và claim glossary; không cung cấp facts thật.

| Metric | 4B | 1.7B tag |
|---|---:|---:|
| Schema adherence | 100% | 100% |
| Claim ID hợp lệ | 100% | 100% |
| Intent accuracy | 85% | 65% |
| Required claim coverage | 100% | 100% |
| Không chọn claim thừa | 45% | 10% |
| Filter accuracy | 45% | 50% |
| Clarification accuracy | 45% | 65% |
| Full-case PASS | 0/20 | 0/20 |

Ngưỡng yêu cầu intent và claim selection là 90%; cả hai không đạt semantic correctness dù structured JSON đạt 100%. 4B tốt hơn về intent/grounding nhưng vẫn chọn claim thừa và extraction chưa tin cậy.

Advisor benchmark 60 ca: **NOT RUN cho cả hai model**, vì smoke gate không đạt. Điều này không phải chatbot end-to-end PASS/FAIL; nó chỉ đánh giá raw local model với structured routing fixture.

Kết quả JSON:

- `Backend/test/results/local-ai-qwen3-4b-instruct-2507-q4-K-M.json`
- `Backend/test/results/local-ai-qwen3-1-7b-q4-K-M.json`
