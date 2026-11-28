# Phase 5D — Guardrails, Grounding và Fallback

Trạng thái: **DESIGN ONLY**

## 1. Phòng thủ nhiều lớp

| Lớp | Kiểm soát |
|---|---|
| HTTP | JSON/content-type/body size, rate/concurrency limit, deadline |
| Input | Strict fields/enums/length/history; reject client facts/results |
| Context | Backend recompute; minimize fields; immutable allow-lists |
| Prompt | Trust labels; policy bất biến; data delimiters; không tool/Internet |
| Provider | Structured output, token cap, temperature thấp, no tools |
| Output | Schema + IDs + claims + numeric/field checks + content limits |
| Rendering | Plain text; escape output; không raw HTML |
| Operations | Feature flag OFF mặc định, circuit breaker, sanitized metrics/logs |

Không lớp nào riêng lẻ bảo đảm đúng sự thật. JSON Schema chỉ bảo đảm hình dạng; grounding validator mới kiểm soát claim có nằm trong context hay không.

## 2. Structured output đề xuất

```json
{
  "status": "OK|REFUSED|INSUFFICIENT_DATA",
  "intent": "EXPLAIN_RANK|COMPARE_ALLOWED|EXPLAIN_FACT|EXPLAIN_QUESTIONNAIRE|STATE_LIMITATIONS|OUT_OF_SCOPE",
  "answer_segments": [
    {
      "type": "FACT|ENGINE_INFERENCE|LIMITATION|GENERAL_EXPLANATION",
      "text": "...",
      "product_id": 7,
      "field": "handle_length_mm",
      "evidence_ids": [3]
    }
  ],
  "referenced_product_ids": [7],
  "referenced_evidence_ids": [3],
  "limitations": ["..."],
  "suggested_questions": ["..."]
}
```

Giới hạn: tối đa 8 segments, 5 product IDs, 12 evidence IDs, 5 limitations, 3 suggested questions; mỗi text có max length. Không cho model trả URL, price, stock hoặc raw numeric fact tự do nếu có thể dựng từ field token.

## 3. Output Validator

Validator fail-closed theo thứ tự:

1. Parse JSON và kiểm tra schema/size.
2. Product IDs là tập con của `allowed_product_ids`.
3. Evidence IDs là tập con của allowed evidence và thuộc đúng product/field.
4. `FACT` bắt buộc có product, field, evidence; field/value phải tồn tại và không NULL.
5. `ENGINE_INFERENCE` bắt buộc trỏ criterion/rule/breakdown có sẵn; không được đổi score/rank.
6. Mọi số giống score, rank, giá, stock hoặc technical value phải khớp context; tốt hơn là dựng lại từ token thay vì tin text.
7. Không có URL ngoài allow-list, HTML/script, secret-like string hoặc instruction leakage.
8. Tổng content trong limit; response rỗng/cắt cụt bị reject.

Nếu một segment sai, không nên chỉ bỏ segment rồi trả phần còn lại nếu câu trả lời mất nghĩa. Mặc định reject toàn output và fallback. Có thể cho phép Backend dựng lại toàn bộ câu kỹ thuật từ structured tokens đã hợp lệ.

## 4. Claim-level grounding

- `FACT`: nguồn là technical fact + evidence VERIFIED đã nằm trong engine output/context.
- `ENGINE_INFERENCE`: nguồn là breakdown/rule; phải ghi là suy luận heuristic, không phải phép đo.
- `LIMITATION`: nguồn là missing specs, coverage, limitation hoặc drift flag.
- `GENERAL_EXPLANATION`: chỉ định nghĩa thuật ngữ từ glossary nội bộ versioned; không dùng kiến thức web/model tùy ý trong v1.0.

Mỗi claim kỹ thuật có map `(product_id, field, evidence_ids)`. Backend có thể render mẫu: `{label} của {product} là {value} {unit} theo nguồn {title}`. Model chỉ tổ chức mạch giải thích, không sở hữu giá trị.

## 5. Fallback matrix

| Tình huống | Hành vi |
|---|---|
| Feature flag OFF/thiếu key | Template reasons/tradeoffs; không gọi provider |
| Provider timeout/unavailable | Circuit metric + fallback, retry có giới hạn |
| Budget/quota hết | Fallback, không lộ quota/key |
| Output sai schema/ID/claim | Reject toàn output, fallback |
| Zero candidate | Dùng `empty_result`; không gọi provider |
| Single candidate | Giải thích một cây; không so sánh ngoài context |
| Context/data thay đổi | Recompute, đánh dấu REFRESHED; đề nghị refresh UI |
| Không đủ evidence | Chỉ nêu thiếu dữ liệu; không suy đoán |
| Injection/out-of-scope | Từ chối ngắn; gợi ý câu hợp lệ |

```mermaid
flowchart TD
  A[Advisor request] --> B{Context hợp lệ?}
  B -- Không --> E[Sanitized error]
  B -- Có --> C{AI enabled và quota còn?}
  C -- Không --> F[Template fallback]
  C -- Có --> D[Provider]
  D --> G{Output grounded?}
  G -- Có --> H[Validated response]
  G -- Không --> F
```

Fallback tái sử dụng `reasons`, `tradeoffs`, `missing_specs`, `limitations` hiện hữu. Không gọi model lần hai để “sửa” output sai vì tăng chi phí và vẫn không bảo đảm grounding.

## 6. Bảo mật và quyền riêng tư

- API key chỉ ở Backend secret store/environment, không commit và không trả Frontend.
- Không log question/history nguyên văn theo mặc định. Log request ID, policy/model alias, versions, latency, token counts, outcome/fallback reason, candidate count.
- Không log JWT, IP đầy đủ nếu không cần; dùng hash có salt xoay vòng cho quota analytics nếu triển khai.
- Không gửi PII, cart/order/payment/auth payload cho provider.
- Không lưu hội thoại lâu dài v1.0; Frontend xóa history khi answers thay đổi/reset/unmount theo quyết định UX.
- Provider data-retention/region/training policy phải được chủ dự án đối chiếu tài liệu chính thức trước chọn.

## 7. Vận hành và chi phí

Feature flag mặc định `false`. Config dự kiến: provider alias, model alias, timeout, input/output cap, per-minute/hour limits, daily token/cost ceiling. Circuit breaker mở sau chuỗi lỗi đủ ngưỡng, cool-down ngắn, trong thời gian mở dùng fallback.

Công thức, không gắn giá chưa xác minh:

```text
cost/request = input_tokens / 1,000,000 × verified_input_price
             + output_tokens / 1,000,000 × verified_output_price
monthly_cost = successful_AI_requests × average_cost/request
```

Lập kịch bản 100, 1.000 và 10.000 request/tháng; cộng biên 20% cho retry/overhead. Chỉ điền đơn giá sau khi kiểm tra trang giá chính thức tại ngày triển khai.

## 8. Nhà cung cấp và model

Không chốt provider/model trong Phase 5D vì giá, model và chính sách là dữ liệu thay đổi. Shortlist ở Phase 5D.1 nên đánh giá bằng cùng bộ test tiếng Việt: structured output/schema adherence, latency p50/p95, grounded-claim pass rate, refusal/injection rate, context limit, data policy và chi phí đã xác minh. Adapter phải cho phép đổi provider mà không đổi service/API contract.

Quyết định cần phê duyệt: provider được phép nhận dữ liệu, ngân sách tháng, SLA/timeout, retention policy, có cho bounded multi-turn ngay v1.0 hay phát hành one-shot trước.
