# LuzzShop — Phase 5D.1C.0 System Reassessment

Ngày khảo sát: 27/11/2026. Trạng thái: **CONDITIONAL PASS**.

## 1. Git baseline thực tế

- Branch: `develop`.
- Local HEAD và `origin/develop`: `c521afd80a3765fa4c199f80e8da4af0541a8766`.
- Staging area sạch. Working tree giữ các thay đổi Phase 5D/5D.1A cùng bốn tài liệu 5D.1B chưa commit.
- Tracked diff hiện có: 4 file, 33 dòng thêm; ngoài ra có các module Advisor và tài liệu untracked.
- Không reset, stash, clean, commit, push hay merge.

Phase 5D.1C OpenAI cũ **chưa được triển khai**: không có OpenAI Provider, key, SDK hoặc adapter production. Hệ thống chỉ có `AIProviderAdapter` và `MockAIProvider`; feature flag mặc định OFF. Phân tích GPT-6 Luna ở 5D.1B được giữ làm tài liệu lịch sử nhưng bị thay thế về định hướng bởi kiến trúc local-first này.

## 2. Đánh giá thành phần

| Thành phần | Trạng thái | Nhận định |
|---|---|---|
| Recommendation Engine/scoring/ranking | KEEP | Nguồn quyết định duy nhất; không cho LLM thay đổi |
| Paddle Finder API/questionnaire | KEEP | Giữ input contract, 6 tiêu chí, eligibility và evidence policy |
| Context fingerprint | REUSE | Dùng lại khi chatbot nhận context từ trang kết quả; Backend tái tính |
| Claim Catalog | EXTEND | Thêm catalog theo intent: product, price, stock, policy, knowledge |
| Provider Adapter | REFACTOR | Interface hiện thiên về một request Advisor; cần capability/health/deadline/provider metadata |
| Mock Provider | REUSE | Dùng test deterministic và failure injection |
| Output Validator/Renderer | EXTEND | Thêm intent, product cards, clarification, session context; vẫn allow-list |
| Template Fallback | EXTEND | Template theo intent thay vì chỉ giải thích Finder |
| Rate/concurrency limiter | REFACTOR | State in-memory, cần queue/backpressure riêng cho Ollama và chatbot session |
| Budget Guard | REUSE/EXTEND | Chỉ áp dụng Cloud; local có resource guard; vẫn không phải hard cap đa instance |
| Circuit Breaker | EXTEND | Một breaker độc lập cho Ollama và Gemini |
| Prompt Policy/redaction | EXTEND | Phân tách untrusted user, product description, history và authoritative context |
| `/api/paddle-finder/advisor` | KEEP | Tương thích ngược, chuyên giải thích kết quả Finder |
| Product routes/search | REFACTOR | Có query parameterized nhưng SQL nằm trực tiếp trong route; tạo service/repository read-only cho chatbot |
| Product detail/variant stock | REUSE | Luôn truy vấn lại tại thời điểm request |
| Paddle Specs service/repository | REUSE | Chỉ đưa thông số VERIFIED có evidence vào claim catalog |
| Frontend UserLayout | EXTEND | Mount widget toàn site; tránh checkout/mobile controls |
| Chatbot service/router/session | NEW | Điều phối intent, context, session, provider và fallback |
| Knowledge/store-policy corpus | NEW | Chỉ sau khi có nguồn versioned được phê duyệt; chưa cần vector DB |

## 3. Kết luận repository audit

Kiến trúc 5D.1A có nền tảng tốt cho grounding nhưng chưa phải chatbot đa intent. Không nên mở rộng `paddleAdvisorService` thành một monolith. Giữ Advisor chuyên biệt, xây `ChatbotService` dùng chung các primitive: fingerprint, claim validation, provider errors, circuit breaker, redaction và template renderer.

Hiện chưa có Product Service đúng nghĩa; `productRoutes.js` chứa truy vấn trực tiếp. Chatbot không được gọi route nội bộ hoặc sinh SQL. Cần tạo lớp read-only repository/service với bộ lọc whitelist trong phase triển khai.

## 4. Tài liệu bị thay thế về định hướng

- `phase-5d1b-ai-provider-selection-report.md`: lựa chọn GPT-6 Luna bị tạm dừng; benchmark/cost/privacy vẫn là tham khảo.
- `phase-5d-ai-advisor-architecture-design.md`: vẫn đúng cho Advisor claim-selection, không còn là toàn bộ kiến trúc AI của LuzzShop.
- Không tài liệu cũ nào bị xóa hoặc ghi đè.

## 5. Blocker

- Ollama chưa cài, chưa có model, chưa benchmark latency/RAM/VRAM/tiếng Việt.
- Gemini còn blocker điều khoản người dưới 18 tuổi và website công khai.
- Production hosting chưa chứng minh có GPU/Ollama hoặc đường kết nối private tới máy local.
- Chưa có nguồn versioned cho kiến thức Pickleball và chính sách cửa hàng.

## 6. Quyết định cần phê duyệt

1. Chấp thuận tách Chatbot API khỏi Advisor API.
2. Chấp thuận Qwen3 4B là ứng viên benchmark chính, chưa phải model production.
3. Chấp thuận session in-memory TTL 20 phút, tối đa 12 user turns cho MVP.
4. Chấp thuận Gemini mặc định OFF cho tới khi legal/data/consent được duyệt.
5. Xác định mục tiêu triển khai: chỉ demo local hay website public có dịch vụ Ollama luôn bật.

## 7. Kết luận

**CONDITIONAL PASS** cho thiết kế. Có thể chuyển sang 5D.1C.1 sau phê duyệt riêng; chưa được cài Ollama, tải model hay triển khai code.
