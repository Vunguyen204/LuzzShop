# LuzzShop — Phase 5D.1B: So sánh nhà cung cấp AI

Ngày kiểm tra: **27/11/2026**. Trạng thái dùng trong tài liệu: **DOCUMENTED** (tài liệu chính thức), **ESTIMATED** (ước tính), **MEASURED** (đã đo), **NOT TESTED** (chưa thử), **UNVERIFIED** (chưa đủ căn cứ).

## 1. Yêu cầu thực tế của LuzzShop

Provider không viết nội dung kỹ thuật tự do. Nó chỉ nhận câu hỏi đã lọc, danh sách `claim_id`/`suggested_question_id` và chọn:

- `status`, `intent`, tối đa 8 `claim_ids`, tối đa 3 `suggested_question_ids`;
- JSON đúng schema, có usage metadata và hỗ trợ hủy bằng deadline;
- không tạo score, rank, thông số, URL, evidence hoặc sản phẩm mới.

Backend tiếp tục tái tính recommendation, kiểm tra fingerprint, allow-list claim/evidence/product rồi tự render câu trả lời. Do đó structured output, hiểu tiếng Việt có nhiễu, chi phí và hành vi từ chối quan trọng hơn khả năng sáng tác.

## 2. So sánh ứng viên

| Tiêu chí | OpenAI GPT-6 Luna | Google Gemini 2.5 Flash-Lite | Anthropic Claude Haiku 5.5 |
|---|---|---|---|
| Model ID | `gpt-6-luna` — DOCUMENTED | `gemini-2.5-flash-lite` — DOCUMENTED | `claude-haiku-5-5` — DOCUMENTED |
| Endpoint đề xuất | `POST /v1/responses` | `POST /v1beta/interactions` hoặc API hiện hành tương đương | `POST /v1/messages` |
| JSON Schema | Có; Structured Outputs, strict schema | Có; structured output/JSON Schema | Có; `output_config.format`/JSON Schema |
| Giá chuẩn, USD/1M token | $0,10 input; $0,50 output; reasoning nằm trong output được tính phí | $0,10 input; $0,40 output; thinking tính trong output | $0,10 input; $0,50 output ở prompt ≤100K; reasoning/thinking thuộc output |
| Context / max output | 1.050.000 / 128.000 | 1.048.576 / 65.536 theo model docs hiện hành; cần khóa snapshot khi tích hợp | 1.000.000 / 128.000 |
| Usage metadata | Có | Có (`usageMetadata`) | Có (`usage`, kể cả thinking token details) |
| Rate limit | Theo usage tier; model page công bố RPM/TPM | Theo project/tier/model; xem giá trị tài khoản trong AI Studio | RPM/ITPM/OTPM theo tier; headers và `retry-after` |
| Timeout/hủy | REST tương thích `AbortSignal`; phải đặt deadline phía ứng dụng | REST/native fetch tương thích `AbortSignal`; phải đặt deadline | REST/native fetch tương thích `AbortSignal`; phải đặt deadline |
| Lỗi chính | 4xx/429/5xx; request ID; normalize tại adapter | 4xx, `RESOURCE_EXHAUSTED`/429, 5xx | 400/401/403/404/413/422/429/500/504/529; request ID |
| Việt Nam | API supported-country page có Việt Nam; phải kiểm tra lại khi mở tài khoản | Việt Nam nằm trong available regions | Việt Nam nằm trong Supported Regions Policy |
| Node | REST/native `fetch` và SDK chính thức | REST/native `fetch` và SDK chính thức | REST/native `fetch` và SDK chính thức |
| Trạng thái chất lượng tiếng Việt | NOT TESTED | NOT TESTED | NOT TESTED |
| Trạng thái latency | NOT TESTED | NOT TESTED | NOT TESTED |
| Sắp ngừng hỗ trợ | Không thấy trong deprecation list ngày kiểm tra | Không thấy cảnh báo ngừng trên trang giá/model ngày kiểm tra; lifecycle cần kiểm tra trước tích hợp | Model overview nêu retirement không sớm hơn 07/10/2027 |

### OpenAI

- GPT-6 Luna được mô tả cho tác vụ nhỏ, lặp lại, lưu lượng cao; hỗ trợ Structured Outputs, Responses API và Chat Completions. Standard short-context là $0,10/$0,50; không dùng bảng Batch/Flex/Fast để tính baseline. **DOCUMENTED**.
- Dữ liệu API mặc định không dùng để huấn luyện trừ khi chủ tài khoản opt-in. Abuse-monitoring log có thể giữ tối đa 30 ngày; `/v1/responses` cần gửi `store:false` để tránh application-state retention mặc định. ZDR/MAM cần đủ điều kiện và phê duyệt. **DOCUMENTED**.
- Free tier không hỗ trợ model này theo model page; production phải dùng paid account. **DOCUMENTED**.

### Google

- Gemini 2.5 Flash-Lite là ứng viên rẻ, có free và paid tier. Paid tier không dùng nội dung để cải thiện sản phẩm; free tier có thể dùng nội dung để cải thiện sản phẩm. Vì vậy free tier **không đạt hard gate dữ liệu production**. **DOCUMENTED**.
- Rate limit thực tế thay đổi theo model/tier/project và được hiển thị trong AI Studio; không coi quota công khai là cam kết. **DOCUMENTED**.
- Điều khoản Gemini API cần được chủ dự án/legal xác nhận, đặc biệt quy định về API client hướng đến hoặc có khả năng được người dưới 18 tuổi truy cập. Đây là **hard-gate UNVERIFIED** đối với website thương mại công khai, không phải kết luận pháp lý.

### Anthropic

- Claude Haiku 5.5 được mô tả cho phân loại, trích xuất, routing và workload nhạy latency/lưu lượng cao. Structured Outputs dùng constrained decoding nhưng Backend vẫn phải kiểm tra quy tắc nghiệp vụ. **DOCUMENTED**.
- Commercial API không dùng dữ liệu giữ lại để huấn luyện nếu không có cho phép rõ ràng; retention và ZDR phụ thuộc model/tính năng/tài khoản. Cần xác nhận workspace thực tế trước production. **DOCUMENTED/UNVERIFIED theo tài khoản**.
- Việt Nam được liệt kê trong Supported Regions Policy. **DOCUMENTED**.

## 3. Ma trận lựa chọn

Hard gates trước khi chấm điểm: paid/commercial use hợp lệ; Việt Nam được hỗ trợ; không huấn luyện mặc định; retention được chấp nhận; JSON Schema; usage metadata; timeout/cancellation; secret chỉ ở Backend.

| Nhóm | Trọng số | GPT-6 Luna | Gemini 2.5 Flash-Lite | Claude Haiku 5.5 |
|---|---:|---|---|---|
| Claim selection accuracy | 30% | NOT TESTED | NOT TESTED | NOT TESTED |
| Structured adherence | 20% | DOCUMENTED, cần đo | DOCUMENTED, cần đo | DOCUMENTED, cần đo |
| Hiểu tiếng Việt | 20% | NOT TESTED | NOT TESTED | NOT TESTED |
| Cost efficiency | 15% | DOCUMENTED: $0,10/$0,50 | DOCUMENTED: $0,10/$0,40 | DOCUMENTED: $0,10/$0,50 |
| Latency | 10% | NOT TESTED | NOT TESTED | NOT TESTED |
| Integration complexity | 5% | REST phù hợp adapter | REST phù hợp adapter | REST phù hợp adapter |

Không tạo tổng điểm giả khi 60% trọng số chất lượng/latency chưa được đo. Cả ba chỉ đạt trạng thái **đủ điều kiện đưa vào benchmark có điều kiện**.

## 4. REST native fetch và SDK

Native `fetch` của Node hiện đáp ứng yêu cầu MVP: HTTPS, header API key, JSON body, `AbortSignal.timeout`, đọc status/header/body, usage và request ID. Nó tránh dependency và giữ error normalization tại `AIProviderAdapter`. SDK có lợi khi cần streaming phức tạp, retry/type generation hoặc API beta thay đổi nhanh, nhưng có thể tự retry ngoài kiểm soát và làm tăng bề mặt dependency.

Đề xuất Phase 5D.1C: dùng native `fetch`, retry mặc định bằng 0, deadline 8 giây, `max_output_tokens=500`, schema strict, reasoning/thinking ở mức thấp nhất hoặc tắt nếu model cho phép. Chỉ chuyển SDK khi một API bắt buộc hoặc benchmark chứng minh lợi ích.

## 5. Nguồn chính thức

Tất cả kiểm tra ngày 27/11/2026:

- OpenAI: [model GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna), [pricing](https://developers.openai.com/api/docs/pricing), [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [data controls](https://developers.openai.com/api/docs/guides/your-data), [deprecations](https://developers.openai.com/api/docs/deprecations), [supported countries](https://help.openai.com/en/articles/5347006-openai-api-supported-countries-and-territories), [error codes](https://developers.openai.com/api/docs/guides/error-codes), [rate limits](https://developers.openai.com/api/docs/guides/rate-limits).
- Google: [pricing](https://ai.google.dev/gemini-api/docs/pricing), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [available regions](https://ai.google.dev/gemini-api/docs/available-regions), [terms](https://ai.google.dev/gemini-api/terms), [API reference](https://ai.google.dev/api).
- Anthropic: [model overview](https://platform.claude.com/docs/en/models/overview), [Haiku 5.5](https://platform.claude.com/docs/en/models/haiku-5-5/overview), [pricing](https://platform.claude.com/docs/en/about-claude/pricing), [structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [rate limits](https://platform.claude.com/docs/en/api/rate-limits), [errors](https://platform.claude.com/docs/en/api/errors), [data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention), [supported regions](https://www.anthropic.com/legal/supported-regions).

## 6. Kết luận so sánh

- **Ứng viên chính để benchmark: OpenAI GPT-6 Luna**, vì phù hợp workload bounded, chi phí thấp, structured output, paid API không huấn luyện mặc định và điều khoản tuổi chưa xuất hiện như blocker đã biết trong khảo sát này.
- **Ứng viên thay thế: Anthropic Claude Haiku 5.5**, phù hợp classification/routing và có mốc retirement rõ; cần xác nhận retention/ZDR của workspace.
- Gemini 2.5 Flash-Lite vẫn nên benchmark về chi phí/chất lượng, nhưng chưa được chọn làm fallback production đến khi chủ dự án xác nhận điều khoản người dùng dưới 18 tuổi và chỉ dùng paid tier.

Đây là đề xuất để benchmark, **không phải phê duyệt tích hợp hay tuyên bố model đã đạt chất lượng**.
