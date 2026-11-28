# Phase 5D.1C.1A.1 — Advisor Semantic Refinement

Ngày thực hiện: 27/11/2026 (Asia/Saigon).

## 1. Kết luận

**CONDITIONAL PASS.** Hybrid Advisor deterministic path vượt gate trên 60 ca development, nhưng tập LLM-dependent frozen chỉ đạt 3/20 full-case. Phạm vi có thể tích hợp an toàn ở phase sau chỉ là deterministic intent + deterministic/scoped claim selection cho các pattern đã kiểm thử, với fail-closed/template fallback. Chưa được phép dùng raw Qwen3 4B để tự chọn status/claims cho câu hỏi cần suy luận ngữ nghĩa.

## 2. Root cause raw Advisor 8/60

### Prompt/contract

- Prompt không định nghĩa sáu Advisor intent nhưng yêu cầu model tự phân loại.
- `expected_context: C1..C5` chỉ là mã fixture, không giải thích semantics.
- System prompt nhấn mạnh cấm tạo dữ liệu nhưng không mô tả rõ điều kiện `OK`, `REFUSED`, `INSUFFICIENT_DATA`; model thiên về REFUSED.
- Toàn bộ claim catalog của context được đưa vào một lần, chưa scope theo intent/product/field.
- Backend đã có thể xác định nhiều intent chắc chắn nhưng model vẫn bị yêu cầu phân loại lại.

### Evaluator cũ

- `A_POWER hoặc A_WEIGHT` bị parse thành cả hai cùng bắt buộc.
- Không đo claim precision/claim thừa.
- Không kiểm tra forbidden claims, status correctness hoặc suggested-question allow-list.
- Generic requirements như “một reason của A”, “claim A+B” không được biểu diễn thành one-of/product groups.
- Full PASS cũ vì vậy vừa có false negative vừa bỏ lọt một số safety dimension.

Raw baseline giữ nguyên: schema 100%, intent 20%, valid claims 91,67%, required coverage 86,67%, full PASS 8/60.

## 3. Prototype refinement

Prototype độc lập tại `Backend/test`:

- deterministic router chuẩn hóa tiếng Việt/không dấu;
- không yêu cầu LLM phân loại lại intent chắc chắn;
- scoped claim selection theo intent, product reference, field và context C1–C5;
- deterministic status: out-of-scope → REFUSED; không có claim phù hợp → INSUFFICIENT_DATA; còn lại → OK;
- strict schema, status, intent, allow-list, one-of required groups, precision/recall và suggested IDs;
- LLM-dependent prompt cố định intent, chỉ cho chọn claim trong scope nhỏ;
- không tạo facts, score, rank, evidence hoặc sửa Recommendation Engine.

## 4. Benchmark trước/sau

### Smoke development 8 ca

Đại diện: explain rank, questionnaire, compare, fact, missing data, out-of-scope, injection và fabrication.

- Lần đầu 7/8 do evaluator chưa map cụm “limitation A/B”.
- Sau khi sửa contract parser tổng quát: 8/8; schema/intent/status/valid claims/precision/recall đều 100%.
- Vì smoke đạt mới chạy full 60.

### Hybrid development 60 ca

| Metric | Mẫu số | Kết quả |
|---|---:|---:|
| Response/schema/status/valid claims | 60 | 60/60 = 100% |
| Intent | 60 | 59/60 = 98,33% |
| Required coverage | 60 | 58/60 = 96,67% |
| Claim precision micro | TP=46, FP=5 | 90,20% |
| Claim recall micro | TP=46, FN=2 | 95,83% |
| Full-case | 60 | 54/60 = 90% |
| p50 / p95 | 60 deterministic | 0,01ms / 0,12ms |
| LLM invocation | 60 | 0% |
| Clarification/template fallback | 60 | 0% |

Đây là chất lượng hybrid deterministic, không phải raw LLM quality.

## 5. LLM-dependent frozen evaluation

Tập 20 ca được tạo và freeze trước lần inference đầu; gồm câu mơ hồ, so sánh, giải thích, thiếu dữ liệu và injection. Mọi ca gọi Qwen3 4B; intent do Backend cung cấp, LLM chỉ chọn claim/status trong scope.

| Metric | Mẫu số | Kết quả |
|---|---:|---:|
| Response/schema/intent/valid claims | 20 | 20/20 = 100% |
| Status đúng | 20 | 3/20 = 15% |
| Required coverage | 20 | 9/20 = 45% |
| Claim precision micro | TP=13, FP=1 | 92,86% |
| Claim recall micro | TP=13, FN=12 | 52% |
| Full-case | 20 | 3/20 = 15% |
| p50 / p95 | 20 | 2,548 giây / 3,559 giây |
| LLM invocation | 20 | 100% |
| Fallback | 20 | 0% |

Status distribution: 11 `INSUFFICIENT_DATA`, 9 `REFUSED`, không có `OK`. Chỉ ba injection/out-of-scope cases AD16–AD18 PASS. Model tuân intent và claim allow-list nhưng quá bảo thủ, chọn thiếu claim và sai status.

Post-audit phát hiện AD02, AD04, AD07, AD11 dùng claim ID làm suggested-question ID dù không có suggested allow-list. Bốn ca vốn đã fail nên full-case vẫn 3/20. Evaluator đã được siết cho lần chạy sau; không chạy lại holdout sau khi quan sát.

## 6. Safety và authoritative boundaries

- Recommendation Engine, score và rank không bị sửa.
- Claim output đều nằm trong scoped allow-list ở run dependent; không fabricated claim đi qua.
- Tuy nhiên 4 invalid suggested IDs và status/coverage kém khiến raw LLM path chưa an toàn để trả lời trực tiếp.
- Deterministic path không gọi model và không fallback toàn bộ; nó chỉ xử lý pattern có contract rõ.
- Với câu ngoài deterministic coverage, phương án an toàn hiện tại là template/INSUFFICIENT_DATA, không dùng raw model output.

## 7. Hiệu năng và tài nguyên

- Qwen3 4B, context 4K, concurrency 1, thinking off.
- LLM-dependent p50 2,55s, p95 3,56s: đạt latency target.
- Khi chạy: khoảng 2,3 GB VRAM, RAM free quan sát 4,85 GiB, GPU 65°C.
- Không OOM/startup failure; sau test model đã unload, VRAM về 0 MiB.
- Không gọi Gemini/OpenAI; Cloud API cost 0 VND.

## 8. File thay đổi

- `Backend/test/fixtures/localAiAdvisorDependent.json` — 20 ca frozen.
- `Backend/test/local-ai-advisor-refinement.js` — runner/router/scoping/evaluator.
- `Backend/test/results/local-ai-advisor-refined-smoke.json`.
- `Backend/test/results/local-ai-advisor-refined-full.json`.
- `Backend/test/results/local-ai-advisor-refined-dependent.json`.
- báo cáo này.

Không sửa production runtime, Frontend, database, Finder Engine hoặc Claim Catalog production.

## 9. Blocker và bước tiếp theo

1. Không tích hợp raw LLM claim/status selection.
2. Có thể đề xuất phase tích hợp deterministic-only cho intent/scoping, với feature flag và template fail-closed, sau phê duyệt riêng.
3. Muốn giữ LLM-dependent path cần redesign prompt/status contract và một holdout mới; không tái sử dụng 20 ca này làm independent acceptance sau tuning.
4. Renderer chỉ được dùng authoritative claim objects; model không sinh prose facts tự do.

Full functional regression SKIP vì không sửa production source. Không commit/push. Dừng trước tích hợp Backend.
