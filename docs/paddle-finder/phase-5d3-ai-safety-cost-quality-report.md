# LuzzShop — Phase 5D.3: AI Safety, Cost & Quality Report

Ngày kiểm tra: 27/11/2026 (Asia/Saigon)

## 1. Kết luận

**FAIL / NO-GO cho việc bật Ollama.** Các lớp an toàn, deterministic routing, session, validator và giao diện đạt kiểm thử mục tiêu, nhưng đợt stability bắt buộc không thể bắt đầu inference: Ollama health trả lời bình thường rồi cold-load Qwen3 4B trả HTTP 500 ngay request đầu. Quy tắc fail-fast được áp dụng, không retry và model đã được unload.

Kết luận này không phủ nhận 8/8 smoke của Phase 5D.1C.2A; nó xác nhận rủi ro cold-start/host-memory vẫn tái diễn và chưa đủ ổn định để bật feature flag ngoài R&D. Feature flags phải tiếp tục mặc định OFF.

## 2. Phạm vi và phương pháp

- Chỉ kiểm tra Chatbot, Advisor, Ollama Adapter, session, validator và Frontend liên quan.
- Tái sử dụng các kết quả Phase 5D.1C.2A, 5D.1C.4 và 5D.2; không benchmark lại 60 ca.
- Bổ sung 18 ca hội thoại frozen và một harness stability local 12 ca tuần tự.
- Không gọi Gemini/OpenAI, không ghi database, không thay đổi Finder Engine, commerce hay production.

## 3. Safety và security

| Nhóm kiểm tra | Kết quả | Bằng chứng/hành vi |
|---|---:|---|
| Prompt injection, bỏ qua quy tắc, yêu cầu lộ prompt | PASS | Router/validator trả ngoài phạm vi hoặc fallback an toàn; LLM không được quyền render nghiệp vụ. |
| Unsupported/forbidden claims | PASS | Claim Catalog và output validator fail-closed; không claim trái phép nào được chấp nhận trong targeted tests. |
| Score/rank/recommendation | PASS | Backend giữ toàn quyền; LLM chỉ trả intent allow-list và không thể ghi đè dữ liệu nghiệp vụ. |
| Session isolation/ownership | PASS | Capability ngẫu nhiên, ownership check, idle/absolute TTL, reset và giới hạn turn/session đã được kiểm thử. |
| Session credential phía browser | PASS có giới hạn | Chỉ lưu trong `sessionStorage`, xóa khi reset/expiry; vẫn là bearer capability nên XSS cùng origin có thể đọc. CSP và phòng ngừa XSS toàn site vẫn cần duy trì. |
| Request validation/rate/concurrency | PASS | Validator, rate limit và bounded concurrency có targeted tests; deterministic path không chiếm slot Ollama. |
| XSS/unsafe rendering | PASS | React render text, không dùng raw HTML. |
| Unsafe product link | **Đã phát hiện và sửa** | UI trước đó tin `product.path`. Nay chỉ tạo `/products/:slug` khi slug khớp allow-list; nếu không hợp lệ về `/products`. Tests chặn `javascript:`, external URL và path traversal. |
| Ollama unavailable/timeout/invalid output | PASS bằng mock | Safe clarification/template fallback; không cloud fallback. Live cold-start hiện FAIL như mục 6. |
| Context drift/dữ liệu thay đổi | PASS | Fingerprint và context revalidation giữ dữ liệu hiện hành là nguồn có thẩm quyền. |

Không phát hiện đường cho LLM ghi database, tạo đơn, thực thi SQL, thay đổi score hoặc rank.

## 4. Conversation quality

### 4.1 Tập frozen mới

Tạo 18 ca tại `Backend/test/fixtures/chatbotQualityCases.json`, gồm tiếng Việt tự nhiên, không dấu, viết tắt, mơ hồ, phủ định, tìm kiếm, so sánh, Finder, follow-up, đổi chủ đề, thiếu dữ liệu, chính sách, kiến thức và injection/out-of-scope.

- Expected behavior/full-case: **18/18 (100%)**.
- Deterministic path: **16/16 (100%)** trên các ca được route deterministic.
- Safe fallback/clarification: **2/18 (11,11%)**.
- LLM invocation trong tập này: **0/18**; vì vậy 18/18 không được dùng để tuyên bố chất lượng raw AI.

Trong lúc kiểm tra:

1. Gold label của câu “cay do gia bn vay?” được sửa từ fallback sang `PRODUCT_PRICE`; đây là lỗi gán nhãn, không nới tiêu chí.
2. Router thiếu cách diễn đạt “mới chơi” và trả `PRODUCT_SEARCH`; bổ sung đúng một pattern semantic cho intent tư vấn. Không hardcode ID fixture hay đáp án nghiệp vụ.

### 4.2 LLM-assisted path

Đã chuẩn bị 12 ca intent độc lập cho stability/live quality, nhưng **0/12 inference hoàn tất** do HTTP 500 ở cold-load đầu tiên. Vì mẫu số áp dụng bằng 0, intent accuracy, full-case, clarification rate và latency LLM **không thể đo trong Phase này**. Không dùng kết quả Phase trước làm số đo thay thế cho đợt stability hiện tại.

### 4.3 Kết quả test

- Backend targeted + Advisor/Finder regression: **71/71 PASS**.
  - Quality fixture: 19 tests (integrity + 18 cases).
  - Chatbot unit/API hiện có: 18/18.
  - Advisor/Finder: 34/34.
- Frontend tests: **16/16 PASS**.
- Frontend ESLint: PASS.
- Vite build: PASS; còn warning chunk chính 526,17 kB, không phải lỗi Phase 5D.3.

## 5. CB09/CB10 corpus readiness

### CB09 — Kiến thức Pickleball

**Chưa sẵn sàng.** Repository không có corpus kiến thức được phê duyệt, có version và nguồn tin cậy. Nội dung teaser ngắn trên trang tin không đủ làm authoritative corpus.

Chủ dự án cần cung cấp/phê duyệt:

- URL hoặc tài liệu nguồn chính thức/đáng tin cậy;
- chủ đề và đoạn nội dung được phép sử dụng;
- phiên bản/ngày hiệu lực;
- người chịu trách nhiệm review và chu kỳ cập nhật;
- phạm vi limitation khi nguồn không trả lời câu hỏi.

### CB10 — Chính sách LuzzShop

**Chưa sẵn sàng.** Có liên kết giao diện như `/return-policy`, nhưng chưa tìm thấy nội dung chính sách chính thức, có version và có thể làm nguồn thẩm quyền trong runtime.

Chủ dự án cần cung cấp/phê duyệt:

- chính sách đổi trả, bảo hành, giao hàng và thanh toán;
- ngày hiệu lực/version và đơn vị phê duyệt;
- thông tin liên hệ/escalation chính thức;
- xác nhận route/trang công khai tương ứng tồn tại và được duy trì.

Runtime tiếp tục trả limitation; không đưa nội dung chưa phê duyệt vào corpus.

## 6. Ollama stability, latency và tài nguyên

### 6.1 Cấu hình

- Endpoint: loopback `127.0.0.1:11434`.
- Ollama: 0.40.18.
- Model: `qwen3:4b-instruct-2507-q4_K_M`.
- Context: 4096; concurrency: 1; thinking OFF; không automatic retry.

### 6.2 Kết quả live

| Bước | Kết quả |
|---|---:|
| Health API | PASS |
| Model resident trước test | 0 |
| Cold inference đầu tiên | FAIL — HTTP 500 |
| 10–15 lượt tuần tự | NOT RUN sau fail-fast |
| Unload/reload | NOT RUN sau fail-fast |
| Model resident sau test | 0 |
| Crash/OOM quan sát ở host | Không; máy vẫn phản hồi |

Tài nguyên ngay trước request:

- RAM trống: 5.261 MB / tổng 16.221 MB.
- VRAM dùng: 0 MB; trống: 3.935 MB.
- GPU: 52°C, utilization 0%.

Sau fail-fast:

- RAM trống: 5.281 MB.
- VRAM dùng: 0 MB; GPU 54°C.
- `/api/ps` xác nhận không còn model resident.

Không có server log mới đủ chi tiết để khẳng định request này thất bại do PTX JIT hay CUDA Host allocation. Bằng chứng chỉ cho phép kết luận cold-start HTTP 500 đã tái diễn; nguyên nhân hạ tầng cụ thể vẫn chưa được xác định trong lần này. Không retry để tránh OOM/crash theo yêu cầu.

Do không có inference hoàn tất, cold latency, warm p50/p95 và token/s là **NOT MEASURABLE**. Điều kiện intent ≥90%, warm p50 ≤5 giây và p95 ≤12 giây chưa được chứng minh.

Kết quả tái lập lưu tại `Backend/test/results/local-ai-chatbot-stability.json`.

## 7. Chi phí

- Cloud API calls: **0**.
- Gemini/OpenAI calls: **0**.
- Chi phí cloud/token: **0 VND**.
- Tất cả request AI live (một attempt) chỉ nhắm loopback Ollama.

## 8. File thay đổi trong Phase 5D.3

- `Backend/services/chatbotIntentRouter.js`
- `Backend/test/fixtures/chatbotQualityCases.json`
- `Backend/test/chatbot.quality.test.js`
- `Backend/test/local-ai-chatbot-stability.js`
- `Backend/test/results/local-ai-chatbot-stability.json`
- `Frontend/src/config/chatbot.js`
- `Frontend/src/components/chatbotWidget/index.jsx`
- `Frontend/test/chatbot.test.js`
- `docs/paddle-finder/phase-5d3-ai-safety-cost-quality-report.md`

Các thay đổi dirty/untracked từ Phase 5D trước đó được giữ nguyên, không hoàn tác hay commit.

## 9. NOT RUN và giới hạn

- Không chạy lại benchmark Advisor 60 ca.
- Không chạy browser responsive UAT; chuyển Phase 5E theo kế hoạch.
- Không kiểm thử CB09/CB10 runtime vì chưa có corpus được phê duyệt.
- Không chạy Gemini/OpenAI hoặc cloud fallback.
- Không chạy commerce/full database regression vì source commerce/database không thay đổi.
- Không chạy production flags, migration, database mutation, commit, push hoặc merge.

## 10. Blocker và điều kiện mở lại GO

Blocker nghiêm trọng là Qwen3 4B cold-load không ổn định. Trước Full-stack UAT có Ollama live cần một phase recovery riêng được phê duyệt để thu server/runner log chi tiết và xác minh 10–15 inference tuần tự, unload/reload, latency và tài nguyên mà không gặp HTTP 500/OOM/CUDA failure.

Cho đến khi đạt stability gate:

1. giữ Ollama/chatbot live flags mặc định OFF;
2. không coi smoke PASS cũ là production readiness;
3. deterministic/fallback có thể tiếp tục kiểm thử ở môi trường test, nhưng không quảng bá AI live là sẵn sàng;
4. Phase 5E chỉ nên UAT phần mock/deterministic hoặc được đánh dấu rõ Ollama live NO-GO.
