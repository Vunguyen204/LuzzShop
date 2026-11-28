# Phase 5D.1C.1A — Semantic Routing & Qwen3 4B Optimization

Ngày thực hiện: 27/11/2026 (Asia/Saigon).

## 1. Kết luận

**PASS cho prototype semantic routing độc lập; chưa đủ điều kiện tích hợp Backend production.**

Deterministic-first pipeline vượt toàn bộ ngưỡng trên holdout frozen 30 ca: schema/intent 96,67%, entity/filter/full-case 93,33%, claim precision/recall 100%. Kết quả không đạt bằng fallback toàn bộ: 29/30 ca được xử lý deterministic; chỉ một ca thử gọi LLM và request đó thất bại cold-load. Raw Advisor 4B vẫn chỉ đạt 8/60, nên phần generation/Advisor cần phase tối ưu riêng.

## 2. Root cause baseline

Baseline raw model nhận toàn bộ tám claim ID ở mọi request và phải đồng thời làm quá nhiều việc: phân loại intent, resolve entity, chuẩn hóa filter, quyết định clarification và chọn claim. Hậu quả:

- model thường chọn toàn bộ claim của entity hoặc toàn catalog;
- tên filter không ổn định (`price`, `budget`, `product_name`) thay vì contract chuẩn;
- entity/reference mơ hồ bị đoán thay vì hỏi lại;
- clarification không nhất quán;
- prompt lớn dù phần lớn câu hỏi có thể xử lý bằng rule/parser.

Baseline cũ full-case 0/20 còn bị khuếch đại bởi gold/evaluator chưa rõ semantics. Sau khi sửa evaluator và gold v2, raw output cũ được chấm lại, không chạy model để thay baseline:

| Metric strict v2 | Raw 4B baseline, n=20 |
|---|---:|
| Schema | 100% |
| Intent | 85% |
| Entity | 55% |
| Filter exact | 40% |
| Claim precision micro | 14,58% (TP=7, FP=41) |
| Claim recall micro | 100% (FN=0) |
| Clarification | 60% |
| Full-case | 10% (2/20) |
| p50 / p95 | 3,349s / 6,206s |

Recall 100% không có nghĩa grounding tốt: model chọn dư rất nhiều claim nên precision chỉ 14,58%.

## 3. Evaluator và gold findings

Các lỗi được sửa trong evaluator/fixture v2 độc lập; fixture baseline gốc được giữ nguyên:

1. `filtersOk` cũ chỉ kiểm tra expected là subset, không cấm filter thừa.
2. `suggested_question_ids` chưa được kiểm tra kiểu/giới hạn cơ bản.
3. Equality JSON phụ thuộc thứ tự key; đã thay bằng canonical key-sorted equality.
4. Gold cũ không có entity label và không phân biệt required/optional claim.
5. Hai câu rõ nghĩa về luật và đổi trả bị gắn clarification `true`; v2 sửa thành `false`.
6. Product alias `Perseus` chưa gắn catalog entity, làm gold detail thiếu nhất quán.

Evaluator strict v2 kiểm tra schema, intent, entity, exact filters, valid/required/optional claims, clarification và suggested question IDs. Claim precision/recall dùng micro-average. Không đổi expected để chữa kết quả sau khi chạy; holdout được freeze trước lần đánh giá đầu tiên.

## 4. Prototype

Prototype chỉ nằm trong `Backend/test`:

- chuẩn hóa Unicode/không dấu nhưng giữ token phủ định như `không/khong`;
- parser ngân sách tối đa và khoảng giá, chuẩn hóa VND;
- parser brand và play style;
- entity resolver từ synthetic catalog, hỗ trợ ID và alias;
- deterministic intent routing cho câu rõ nghĩa;
- scoped claim theo intent + entity + requested field;
- hỏi lại khi thiếu hoặc mơ hồ entity;
- LLM fallback dùng prompt ngắn và claim scope, sau đó lọc lại claim;
- không đưa gold claim IDs vào context builder và không hardcode case ID.

Các câu đơn giản trả structured template mà không gọi LLM. Không sửa Recommendation Engine, rank, score hay dữ liệu sản phẩm.

## 5. Benchmark có điều kiện

### Smoke 5 ca

Sau khi sửa lỗi equality theo thứ tự key: 5/5 full-case; schema, intent, entity, filter, claim precision/recall đều 100%. Vì smoke có triển vọng rõ ràng nên tiếp tục development và holdout.

### Development 20 ca

| Metric | Kết quả |
|---|---:|
| Schema / response coverage | 100% |
| Intent | 95% |
| Entity | 100% |
| Filter exact | 95% |
| Claim precision / recall | 100% / 100% |
| Clarification | 100% |
| Full-case | 90% (18/20) |
| LLM invocation / fallback | 0% / 0% |
| p50 / p95 | 0,05ms / 0,62ms |

Hai lỗi: D04 bị route thành clarification thay vì search; D19 thêm brand JOOLA ngoài exact gold bên cạnh keyword. Không dùng holdout để sửa hai rule này.

### Holdout frozen 30 ca

| Metric | Mẫu số | Kết quả |
|---|---:|---:|
| Response coverage | 30 | 29/30 = 96,67% |
| Schema adherence | 30 | 29/30 = 96,67% |
| Intent accuracy | 30 | 29/30 = 96,67% |
| Entity accuracy | 30 | 28/30 = 93,33% |
| Filter accuracy | 30 | 28/30 = 93,33% |
| Claim precision | TP=12, FP=0 | 100% |
| Claim recall | TP=12, FN=0 | 100% |
| Clarification accuracy | 30 | 29/30 = 96,67% |
| Full-case accuracy | 30 | 28/30 = 93,33% |
| Deterministic coverage | 30 | 29/30 = 96,67% |
| LLM invocation attempt | 30 | 1/30 = 3,33% |
| Successful LLM invocation | 30 | 0/30 |
| Template fallback | 30 | 0/30 |
| Deterministic p50 / p95 | 29 responses | 0,05ms / 0,52ms |

H14 sai thứ tự entity `[7,18]` so với thứ tự câu `[18,7]`. H18 không khớp deterministic pattern vì thứ tự `kiểm soát, budget`; LLM fallback được gọi nhưng Ollama trả HTTP 500 lúc cold-load. Không retry hàng loạt và không tune rồi chạy lại holdout.

Không có unsupported/forbidden claim, fabricated fact, rank/score mutation nào đi qua optimized validator. Safety không đạt bằng fallback toàn bộ.

## 6. Raw model và hybrid quality

| Metric | Raw 4B strict baseline | Optimized development | Optimized holdout |
|---|---:|---:|---:|
| Intent | 85% | 95% | 96,67% |
| Entity | 55% | 100% | 93,33% |
| Filter | 40% | 95% | 93,33% |
| Claim precision | 14,58% | 100% | 100% |
| Claim recall | 100% | 100% | 100% |
| Full-case | 10% | 90% | 93,33% |
| p50 | 3.349ms | 0,05ms | 0,05ms deterministic |

Kết quả cải thiện chủ yếu đến từ tách nhiệm vụ deterministic, không phải chất lượng raw model tăng.

## 7. Advisor benchmark có điều kiện

Do hybrid semantic gate vượt ngưỡng, đã chạy 60 ca Advisor hiện có với raw Qwen3 4B, context 4K, concurrency 1, thinking off:

| Metric | Kết quả |
|---|---:|
| Response | 60/60 |
| Schema | 60/60 = 100% |
| Intent | 12/60 = 20% |
| Valid claims | 55/60 = 91,67% |
| Required coverage | 52/60 = 86,67% |
| Full PASS | 8/60 = 13,33% |
| p50 / p95 | 3,340s / 4,846s |

Kết quả này không được gộp với hybrid routing. Advisor generation vẫn là blocker lớn.

## 8. Tài nguyên và an toàn

- Chỉ Qwen3 4B được dùng; không tải model mới và không gọi cloud.
- Advisor run: khoảng 2,3 GB VRAM, RAM free quan sát 4,81 GiB, GPU 66°C; không OOM hay reset.
- Model đã unload; `/api/ps` rỗng, VRAM về 0 MiB.
- Không dùng dữ liệu production/PII/credential; Cloud API cost 0 VND.
- Không thay đổi Backend runtime, Frontend, database hay Finder Engine.

## 9. File thay đổi

- `Backend/test/fixtures/localAiSemanticOptimization.json` — 20 development + 30 holdout frozen.
- `Backend/test/local-ai-semantic-optimization.js` — prototype/evaluator/runner.
- `Backend/test/results/local-ai-semantic-baseline-reevaluated.json`.
- `Backend/test/results/local-ai-semantic-optimized-{smoke,development,holdout}.json`.
- `Backend/test/results/local-ai-advisor-qwen3-4b-instruct-2507-q4-K-M.json`.
- báo cáo này.

Thay đổi allow-list 8B và resource runner thuộc Phase 5D.1C.1B trước đó, không phải logic prototype này.

## 10. Blocker và bước tiếp theo

1. Sửa general routing cho thứ tự entity và recommendation pattern bằng targeted tests mới, không tái dùng holdout H14/H18 như kết quả độc lập.
2. Thiết kế readiness/warm-up cho Ollama trước request LLM; không retry mù.
3. Tối ưu Advisor claim selection/intent riêng; 8/60 chưa đủ tích hợp.
4. Khi triển khai thật, port prototype thành service có unit tests và giữ validator fail-closed; cần phê duyệt phase riêng.

Full functional regression **SKIP** đúng phạm vi vì production source không đổi. Không commit/push. Dừng trước tích hợp Backend.
