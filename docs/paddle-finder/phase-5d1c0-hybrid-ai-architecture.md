# LuzzShop — Phase 5D.1C.0 Hybrid AI Architecture

## 1. Kiến trúc mục tiêu

```text
Chatbot Controller
  -> Validation / Rate & Session Guard
  -> Chatbot Service
     -> Deterministic Intent Router
     -> Product/Finder/Specs/Policy Context Services
     -> Claim Catalog
     -> Provider Router
        -> Ollama Provider (primary, localhost/private)
        -> Gemini Provider (optional, explicit cloud gate)
        -> Template Fallback
     -> Output Validator -> Renderer
```

Recommendation Engine vẫn là authority cho score/rank. Provider chỉ phân loại intent/entity và chọn claim IDs.

## 2. Session MVP

- Server-side in-memory session; opaque random 128-bit `chat_session_id` trong secure SameSite cookie hoặc response/request header chuyên biệt. Không dùng user-supplied ID có nghĩa.
- TTL idle 20 phút, absolute TTL 60 phút, tối đa 12 user turns, mỗi message 500 ký tự, tối đa 24 messages dạng metadata rút gọn.
- Session lưu intent, confirmed filters/answers, allowed product IDs, fingerprint và claim references; không lưu authoritative price/stock/spec text như sự thật lâu dài.
- Mỗi request truy vấn lại dữ liệu biến động. Client history chỉ để hiển thị; không được gửi ngược làm authority.
- Mở tab mới mặc định session riêng bằng ID trong `sessionStorage`; tab clone có thể phát hiện nonce và reset. Reset xóa session server-side nếu tồn tại và tạo ID mới.
- Restart làm mất session; response `SESSION_EXPIRED` hướng dẫn bắt đầu lại. Không migration.
- Nếu đăng nhập, session vẫn gắn với opaque ID + user ID hash nội bộ; không cho đổi owner. Anonymous gắn ID + coarse abuse key, không dùng fingerprint thiết bị.

Client-side signed history không được chọn vì tăng payload và vẫn cần chống replay/drift. Database persistence để tương lai nếu có yêu cầu audit/continuity và privacy approval.

## 3. Provider Router

Capability cần khai báo: `structuredOutput`, `abortSignal`, `usageMetadata`, `local`, `cloud`, `maxContext`, `healthCheck`, `modelId`.

Selection:

1. Context/intent hợp lệ và deterministic handler không đủ.
2. Ollama enabled, model tag allow-list, health ready, breaker closed, queue còn chỗ → gọi local.
3. Nếu local lỗi/timeout/schema invalid, chỉ xem xét Gemini khi toàn bộ Cloud Gate đạt.
4. Không đủ điều kiện/thời gian → template fallback.

Cloud Gate gồm: flag riêng ON; paid project/key có mặt; legal age/public-site được duyệt; data classification cho phép; user consent nếu policy yêu cầu; budget reservation; quota/breaker; endpoint còn tối thiểu 4 giây; không PII/secret/history/raw product description.

Không tự động fallback Gemini cho health/validation errors do context, prompt injection, policy refusal hoặc budget exhaustion.

## 4. Deadline và concurrency

Đề xuất để benchmark, chưa phải SLA:

- Tổng request deadline 12 giây.
- Context/routing deterministic: budget 1 giây.
- Ollama: tối đa min(7 giây, remaining−4 giây); cold start được health/warmup tách khỏi user path, không chiếm toàn deadline.
- Gemini: chỉ gọi nếu remaining ≥4 giây, timeout tối đa remaining−0,5 giây.
- Template fallback phải còn ít nhất 0,5 giây.

Ollama concurrency ban đầu 1, queue tối đa 3, queue wait tối đa 1 giây. Request thừa trả template/429, không tạo hàng đợi vô hạn. Gemini concurrency/rate/budget guard độc lập. Breaker riêng: local failure không mở cloud breaker và ngược lại.

## 5. Health và lỗi

- Startup/readiness: kiểm tra loopback endpoint và exact model tag bằng API read-only; không pull tự động.
- Liveness không gọi generation. Warmup là thao tác vận hành được phê duyệt, không chạy trong phase này.
- Normalize: `UNAVAILABLE`, `TIMEOUT`, `OVERLOADED`, `RATE_LIMITED`, `QUOTA_EXHAUSTED`, `BUDGET_BLOCKED`, `INVALID_OUTPUT`, `POLICY_BLOCKED`, `CONTEXT_CHANGED`.
- Usage local: prompt/eval counts, duration/load duration; Cloud: provider token usage/cost. Không trộn local token accounting với cloud billing.

## 6. Gemini fallback

Ứng viên model chưa chốt. Paid tier là bắt buộc nếu được duyệt vì unpaid content có thể được dùng để cải thiện sản phẩm và human review. Điều khoản hiệu lực 23/03/2026 cấm API Client hướng tới hoặc có khả năng được người dưới 18 tuổi truy cập; LuzzShop public chưa chứng minh đáp ứng. Vì vậy Gemini fallback mặc định **BLOCKED/FLAG OFF**.

Ngân sách 100.000 VND/tháng chỉ là ceiling đã từng duyệt; kiến trúc mới phải phê duyệt lại. Không có quyền tự phát sinh chi phí. Provider dashboard limit + in-memory guard + kill switch là ba lớp, nhưng in-memory không phải hard cap.

Nguồn: [Gemini Terms](https://ai.google.dev/gemini-api/terms), [pricing](https://ai.google.dev/gemini-api/docs/pricing), [structured output](https://ai.google.dev/gemini-api/docs/structured-output), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [regions](https://ai.google.dev/gemini-api/docs/available-regions), kiểm tra 27/11/2026.

## 7. Deployment feasibility

| Môi trường | Backend/Ollama | Khả năng |
|---|---|---|
| Development local | Cùng laptop, loopback | Khả thi để benchmark; mất khi sleep/tắt; không Internet vẫn local/template hoạt động |
| Demo bảo vệ | Laptop chạy Backend+Ollama, preloaded model; LAN/localhost | Khả thi có điều kiện; chuẩn bị power/thermal, warmup, offline demo và template fallback |
| Website public | Backend hosting + private Ollama service luôn bật | Chưa khả thi từ bằng chứng hiện có; laptop cá nhân không phải production service |

Production không được gọi Ollama qua public port. Nếu hosting không có GPU/private tunnel được bảo vệ, chọn cloud-only đã legal approve hoặc giữ template; không giả định kết nối về laptop.

## 8. Mất khả dụng

- Laptop tắt/sleep, OOM, model missing, queue full → local breaker/fallback.
- Mất Internet → local tiếp tục nếu Backend/Ollama cùng máy; Gemini bị bỏ qua.
- Gemini quota/budget/terms gate fail → không gọi Gemini.
- Cả hai unavailable → deterministic/template response vẫn cung cấp product/finder data đã xác thực.
