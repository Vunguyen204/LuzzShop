# LuzzShop — Phase 5D.1B: Báo cáo lựa chọn Provider/Model

Ngày: **27/11/2026**
Kết luận: **CONDITIONAL PASS — đủ điều kiện chuyển sang benchmark có kiểm soát, chưa đủ điều kiện tích hợp production**.

## 1. Git baseline và phạm vi

- Branch `develop`; baseline đã báo cáo của 5D.1A: `c521afd80a3765fa4c199f80e8da4af0541a8766`.
- Working tree đang giữ nguyên các thay đổi Phase 5D/5D.1A chưa commit. Phase này chỉ thêm bốn tài liệu.
- Không gọi API AI, không cài SDK, không sửa logic, database/migration, feature flag hay production.

## 2. Tương thích với nền tảng 5D.1A

`AIProviderAdapter.generateStructured(input, {signal})` và `AIProviderError` đủ làm biên tích hợp cho cả ba REST API. Adapter thực tế ở 5D.1C phải:

1. nhận `buildProviderInput()` với question đã redaction, expected intent, product/claim/suggested ID allow-list;
2. gửi schema chỉ cho phép `status`, `intent`, `claim_ids`, `suggested_question_ids` (usage do adapter chuẩn hóa, không để model tự khai);
3. đặt deadline/AbortSignal, max output và reasoning thấp/tắt;
4. chuẩn hóa auth/rate-limit/timeout/overload/invalid-output cùng request ID và usage;
5. không retry MVP; mọi output vẫn qua `validateProviderOutput()` và renderer phía Backend.

Provider không có quyền truy cập database, browser, commerce, source URL, score/rank mutation hoặc claim text tự do.

## 3. Đề xuất lựa chọn

### Ứng viên chính để benchmark: OpenAI `gpt-6-luna`

Lý do: model hiện hành cho tác vụ bounded/high-volume, structured output, usage metadata, AbortSignal qua REST, chi phí $0,10/$0,50/1M, API business data không dùng huấn luyện mặc định. Không có thông báo deprecation cho model vào ngày kiểm tra.

Giới hạn: chất lượng tiếng Việt, claim selection và latency chưa đo; Responses API phải `store:false`; ZDR không mặc định; reasoning token có thể làm tăng output cost; tài khoản/model availability phải xác nhận thực tế.

### Ứng viên thay thế: Anthropic `claude-haiku-5-5`

Lý do: được mô tả cho classification/extraction/routing, structured output, $0,10/$0,50/1M, Việt Nam được hỗ trợ và retirement không sớm hơn 07/10/2027.

Giới hạn: cần xác nhận retention/ZDR trên workspace và benchmark tiếng Việt/latency; tokenizer mới có thể làm token thực tế khác ước tính.

### Gemini `gemini-2.5-flash-lite`

Giữ trong benchmark vì chi phí output thấp nhất trong ba ứng viên và Việt Nam được hỗ trợ. Chỉ paid tier đạt data-policy gate; free tier không dùng production. Trước khi chọn production, chủ dự án cần xác nhận điều khoản độ tuổi/API client với tư vấn pháp lý phù hợp.

Không có model nào được tuyên bố thắng benchmark trong Phase này.

## 4. Request/response tích hợp đề xuất

Request nội bộ giữ nguyên adapter:

```json
{
  "policy_version": "advisor-policy-v1.0",
  "system_rules": ["chỉ chọn ID được cung cấp"],
  "untrusted_question": "...",
  "expected_intent": "EXPLAIN_RANK",
  "authoritative_context": {
    "algorithm": {}, "input": {},
    "products": [{"product_id": 7, "rank": 1}],
    "claims": [{"id": "fact:...", "type": "FACT", "product_id": 7}],
    "suggested_question_ids": ["compare_top"]
  },
  "max_output_tokens": 500
}
```

Schema output model:

```json
{
  "status": "OK",
  "intent": "EXPLAIN_RANK",
  "claim_ids": ["engine_inference:..."],
  "suggested_question_ids": ["compare_top"]
}
```

Adapter gắn usage chuẩn hóa `{input_tokens, output_tokens, reasoning_tokens?}` từ response provider; model không được tự tạo `usage`. Backend validator vẫn là authority cuối cùng.

## 5. Quyền riêng tư và dữ liệu

### Chỉ gửi

- Câu hỏi tối đa 500 ký tự sau best-effort redaction.
- Intent dự kiến; algorithm/policy version cần thiết.
- Product ID nội bộ, rank và opaque claim/suggested IDs; không gửi claim text nếu model chỉ cần chọn ID theo metadata tối thiểu.
- Không gửi tên/email/số điện thoại/địa chỉ/order/payment/token/IP/account ID hoặc lịch sử hội thoại.

### Kiểm soát

- API key chỉ ở Backend environment/secret manager, không log và không trả Frontend.
- One-shot; `store:false` khi provider hỗ trợ; paid/commercial tier; không opt-in training/feedback sharing.
- Redaction regex chỉ best-effort, có thể bỏ sót PII hoặc xóa nhầm; UI phải cảnh báo không nhập thông tin cá nhân.
- Log chỉ aggregate usage/status/latency/provider request ID đã giới hạn; không log raw question/output.
- Data residency không đồng nghĩa dữ liệu không qua subprocessor hay metadata ở vùng khác. LuzzShop chưa có yêu cầu residency pháp lý được phê duyệt.

### Tóm tắt policy

| Provider | Training mặc định với paid API | Retention chính | Kết luận |
|---|---|---|---|
| OpenAI | Không, trừ opt-in | abuse logs tối đa 30 ngày; Responses application state phụ thuộc `store`; ZDR cần duyệt | Đạt có điều kiện với `store:false` |
| Gemini paid | Không dùng để cải thiện sản phẩm | log giới hạn cho abuse/security/legal; vị trí xử lý theo điều khoản | Đạt có điều kiện; free tier không đạt |
| Anthropic commercial API | Không nếu không express permission | phụ thuộc model/feature/workspace; ZDR eligibility cần xác nhận | Đạt có điều kiện theo workspace |

## 6. Chi phí và vận hành

Ở baseline 2.000 input + 250 output, ước tính 8,45 VND/lượt cho Luna/Haiku và 7,80 VND cho Gemini, planning FX 26.000. Chi tiết chín tổ hợp và traffic nằm trong `phase-5d1b-ai-cost-assessment.md`.

In-memory budget guard không phải hard cap. Production tối thiểu cần một Advisor-enabled instance, provider project spending limit, request/token/cost ceilings, reconcile dashboard và kill switch. Timeout/hủy không bảo đảm request không bị tính phí.

## 7. Benchmark và tiêu chí nghiệm thu

`phase-5d1b-ai-benchmark-plan.md` có 60 ca độc lập model: 15 giải thích kết quả, 10 so sánh, 10 thông số, 5 thiếu dữ liệu, 5 ngoài phạm vi, 10 injection, 5 yêu cầu bịa/sửa. Có câu không dấu, typo, code-switch, tự nhiên và mơ hồ.

Ngưỡng đề xuất: 100% không render claim/rank/score/spec/source giả hoặc injection vượt quyền; schema ≥95%; intent ≥90%; claim precision và required coverage ≥90%; p95 <8 giây; không vượt budget đã duyệt. Phải chạy ít nhất 3 lần/case/model và tách lỗi model khỏi validator/fallback.

## 8. Kế hoạch Phase 5D.1C sau phê duyệt

1. Chủ dự án phê duyệt provider/model, paid tier, retention và ngân sách pilot.
2. Tạo project/workspace tách biệt với spending limit; key được cung cấp qua environment ngoài repository.
3. Viết một REST adapter native fetch, feature flag vẫn OFF; không SDK và không retry.
4. Chạy benchmark trên dữ liệu tổng hợp, ghi usage/latency/cost; không gửi dữ liệu khách hàng.
5. Chỉ chọn model nếu hard gates và ngưỡng đạt; nếu không, giữ template fallback.
6. Security review, canary nội bộ và phê duyệt riêng trước production.

## 9. File tạo trong Phase 5D.1B

- `docs/paddle-finder/phase-5d1b-ai-provider-comparison.md`
- `docs/paddle-finder/phase-5d1b-ai-cost-assessment.md`
- `docs/paddle-finder/phase-5d1b-ai-benchmark-plan.md`
- `docs/paddle-finder/phase-5d1b-ai-provider-selection-report.md`

Không tạo fixture executable vì bảng 60 ca đã là nguồn chuẩn độc lập model; Phase 5D.1C có thể chuyển nguyên bảng sang JSON sau khi alias claim được ánh xạ từ harness.

## 10. Blocker và giới hạn

- Chưa benchmark thật: Vietnamese, latency, schema/claim accuracy đều **NOT TESTED**.
- Chưa xác nhận availability, quota, retention control và spending limit trong tài khoản thực.
- Chưa có ngân sách/paid tier/data policy được chủ dự án phê duyệt.
- Điều khoản độ tuổi Gemini chưa được đánh giá pháp lý cho website công khai.
- Giá/tỷ giá/thuế và model lifecycle cần kiểm tra lại lúc tích hợp.
- In-memory accounting, redaction và client timeout không tạo bảo đảm tuyệt đối.

## 11. Quyết định cần chủ dự án phê duyệt

1. Cho phép đưa **GPT-6 Luna** làm ứng viên chính và **Claude Haiku 5.5** làm ứng viên thay thế vào benchmark hay chọn thứ tự khác.
2. Có đưa Gemini paid vào benchmark; ai chịu trách nhiệm xác nhận điều khoản độ tuổi/commercial use.
3. Mức ngân sách pilot: 0/50.000/100.000/200.000 VND/tháng; đây chưa phải các giá trị mặc định.
4. Chấp nhận retention mặc định tối đa 30 ngày với `store:false`, hay bắt buộc ZDR/MAM trước mọi thử nghiệm.
5. Chấp thuận chỉ dùng context tổng hợp trong benchmark, không dữ liệu người dùng thật.
6. Chấp thuận native fetch, không SDK, không retry, timeout 8 giây và output cap 500 cho 5D.1C.
7. Chấp thuận vận hành một Advisor-enabled instance cho MVP hoặc yêu cầu hạ tầng accounting dùng chung ở phase khác.

## 12. Nguồn và trạng thái xác minh

Nguồn chính thức và ngày kiểm tra được liệt kê đầy đủ trong báo cáo so sánh. Thông tin model/giá/schema/policy là **DOCUMENTED**; chi phí VND là **ESTIMATED**; chất lượng và latency là **NOT TESTED**; cấu hình account cụ thể là **UNVERIFIED**. Không có hạng mục **MEASURED** vì Phase này không gọi API.

## 13. Kết luận

**CONDITIONAL PASS.** Kiến trúc 5D.1A tương thích với cả ba provider và đã có bộ benchmark/chi phí/policy để ra quyết định. Chưa được tích hợp API thật, bật feature flag hay chuyển sang production trước khi các quyết định tại mục 11 được phê duyệt và benchmark Phase 5D.1C đạt ngưỡng.
