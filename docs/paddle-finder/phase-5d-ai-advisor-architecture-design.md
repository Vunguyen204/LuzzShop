# Phase 5D — Thiết kế kiến trúc AI Advisor v1.0

Ngày: 27/11/2026

Trạng thái: **DESIGN ONLY**

## 1. Kết luận kiến trúc

AI Advisor là lớp giải thích tùy chọn đặt sau Recommendation Engine. Engine `finder-spec-v1.0` và rule set `geometry-v1.0` tiếp tục là nguồn quyết định duy nhất cho lọc, điểm và thứ hạng. Advisor không truy cập database trực tiếp, không nhận candidate do client chỉ định và không thực hiện hành động commerce.

Phạm vi v1.0 đề xuất: một lượt hỏi–đáp có thể lặp lại tối đa vài lượt trong phiên trình duyệt, nhưng mỗi lượt được Backend tái dựng context độc lập từ questionnaire. Không lưu lịch sử hội thoại trong database. Đây là cách triển khai “bounded multi-turn”: UI có lịch sử ngắn để người dùng đọc, còn mỗi request chỉ gửi câu hỏi hiện tại cùng tối đa hai cặp hỏi–đáp đã được giới hạn; lịch sử chỉ là dữ liệu không tin cậy và không được dùng làm facts.

## 2. Hiện trạng có thể tái sử dụng

| Thành phần | File thực tế | Vai trò khi tích hợp |
|---|---|---|
| Public route | `Backend/routes/paddleFinderRoutes.js` | Gắn route `/advisor`, rate limiter riêng |
| Validation | `Backend/validators/paddleFinderValidator.js` | Tái sử dụng validation questionnaire; bổ sung validator Advisor riêng |
| Recommendation orchestration | `Backend/services/paddleFinderService.js` | Tái tính recommendation chính thức từ input đã chuẩn hóa |
| Scoring/ranking | `paddleScoringService.js` | Không sửa và không gọi từ AI |
| Template explanation | `paddleExplanationService.js` | Fallback chính; nguồn claim đã có cấu trúc |
| Candidate snapshot | `paddleFinderRepository.js` | Chỉ Recommendation Engine được gọi; Advisor không query riêng |
| Data quality | `paddleQualityService.js` | Technical verification/evidence/radar status do Backend quyết định |
| Rate limiting | `paddleFinderRateLimit.js` | Mẫu hiện hữu là in-memory/IP; Advisor cần bucket chặt hơn |
| Frontend state | `paddleFinderPage/index.jsx` | Đang giữ answers và response trong memory; phù hợp panel Advisor tùy chọn |
| Result card | `paddleRecommendationCard/index.jsx` | Giữ nguyên thứ tự; Advisor là khối riêng sau header/trước hoặc sau list |

Endpoint Recommendation hiện public, không yêu cầu đăng nhập và không lưu lịch sử. Response đã có `rank`, `suitability`, `breakdown`, `reasons`, `tradeoffs`, `missing_specs`, các nguồn VERIFIED đã dùng và limitations. Đây là context đủ cho giải thích v1.0 mà không cần mở rộng database.

## 3. Sơ đồ thành phần và ranh giới tin cậy

```mermaid
flowchart LR
  U[Người dùng] -->|question + questionnaire| F[Frontend Advisor panel]
  F -->|dữ liệu không tin cậy| R[Advisor route/controller]
  R --> V[Input Validator]
  V --> C[Context Builder]
  C --> E[Recommendation Engine]
  E --> DB[(MariaDB)]
  E --> C
  C --> P[Prompt Policy]
  P --> A[Provider Adapter]
  A --> O[Output Validator]
  O -->|hợp lệ| R
  O -->|không hợp lệ| B[Template Fallback]
  B --> R
  R --> F

  subgraph Trusted Backend
    R
    V
    C
    E
    P
    O
    B
  end
  subgraph External trust boundary
    A
  end
```

Frontend, user question, conversation history và mọi nội dung text trong tên sản phẩm/nguồn đều không tin cậy. Recommendation response vừa gửi cho Frontend cũng không được gửi ngược lại làm nguồn sự thật. Context Builder chỉ dùng kết quả do engine vừa tái tính trong cùng request.

## 4. Trách nhiệm các module đề xuất

| Module | Input | Output | Không được làm |
|---|---|---|---|
| `paddleAdvisorController` | HTTP request | HTTP response chuẩn hóa | Log prompt/key, trả lỗi provider thô |
| `paddleAdvisorValidator` | body | question, answers, bounded history | Tin score/product/source từ client |
| `paddleAdvisorContextService` | validated answers | immutable grounded context | Query SQL hoặc tự thêm facts |
| `paddleAdvisorService` | question + context | answer hoặc fallback | Đổi rank/score |
| `paddleAdvisorPromptPolicy` | context | messages/prompt | Chèn secret/cấu hình nội bộ |
| `aiProviderAdapter` | provider-neutral request | structured raw output | Ràng buộc code với một SDK cụ thể |
| `paddleAdvisorOutputValidator` | raw output + context allow-list | validated DTO | Chỉ kiểm tra JSON schema rồi coi là đúng |
| `paddleAdvisorFallbackService` | context + failure reason | template response | Bịa giải thích mới |
| `paddleAdvisorRateLimit` | IP, optional user id | allow/reject | Dùng chung quota 30/phút của Recommendation |

Provider adapter nên có interface `generateStructured({systemPolicy, context, question, history, timeoutMs, maxOutputTokens})`. Phase triển khai sau mới chọn SDK hoặc HTTP client và model cụ thể.

## 5. Context Builder và phương án xác thực

### 5.1 So sánh

| Phương án | Nhất quán | Giá/tồn kho | Replay | Hạ tầng | Kết luận |
|---|---|---|---|---|---|
| Tái tính từ questionnaire | Cao với trạng thái hiện tại | Luôn mới | Không tái dùng snapshot cũ | Thấp | **Chọn cho v1.0** |
| Snapshot ký, có TTL | Giữ đúng kết quả đã xem | Có thể cũ trong TTL | Cần nonce/expiry/signature | Trung bình | Cân nhắc v1.1 |
| Snapshot tạm server | Cao theo session | Có thể cũ | Quản lý TTL/eviction | Cao; cần Redis/cache | Chưa cần |

Tái tính làm kết quả Advisor có thể khác màn hình nếu giá, tồn kho hoặc xác minh thay đổi. Backend trả `context_status: REFRESHED` và recommendation snapshot mới; Frontend phải hiển thị thông báo và đề nghị làm mới cards khi fingerprint/version hoặc danh sách kết quả thay đổi. Không âm thầm giải thích snapshot cũ.

### 5.2 Context được phép

- Questionnaire đã qua validator.
- Algorithm/rule version.
- Kết quả engine vừa tái tính: rank, product ID/tên, score, label, coverage, confidence, breakdown.
- Reasons/tradeoffs/limitations theo template.
- Facts xuất hiện trong breakdown và nguồn VERIFIED mà engine đã public.
- Missing specs và trạng thái chất lượng public.
- Giá và tổng tồn kho tại snapshot để mô tả điều kiện hiện thời, không cam kết còn hàng sau đó.

Không đưa PII, JWT, cart, order, địa chỉ, số điện thoại, user ID, reviewer ID, source note nội bộ, SQL metadata, environment hoặc credential vào context.

## 6. Luồng xử lý

```mermaid
sequenceDiagram
  participant UI as Frontend
  participant API as Advisor API
  participant ENG as Recommendation Engine
  participant AI as AI Provider
  UI->>API: question + answers + bounded history
  API->>API: validate và rate-limit
  API->>ENG: recommend(validated answers)
  ENG-->>API: authoritative snapshot
  alt zero candidate
    API-->>UI: deterministic fallback, không gọi AI
  else AI disabled/unavailable
    API-->>UI: template fallback
  else có candidates
    API->>AI: minimized grounded context
    AI-->>API: structured output
    API->>API: schema + allow-list + claim validation
    alt output hợp lệ
      API-->>UI: grounded advisor response
    else output không hợp lệ
      API-->>UI: template fallback
    end
  end
```

## 7. One-shot và multi-turn

| Tiêu chí | One-shot | Multi-turn giới hạn |
|---|---|---|
| Chi phí/độ trễ | Thấp nhất | Tăng theo history |
| Testability | Cao | Phải kiểm tra context drift/injection |
| UX | Đủ cho giải thích/so sánh | Tự nhiên hơn cho câu hỏi nối tiếp |
| Rủi ro | Thấp | History có thể đầu độc prompt |
| Giá trị đồ án | Chứng minh grounding | Thể hiện hội thoại có kiểm soát |

Khuyến nghị: phát hành one-shot trước; bật bounded multi-turn sau khi bộ red-team và quota PASS. Thiết kế API giữ `history` tùy chọn để không phá contract.

## 8. Ảnh hưởng hệ thống

- Không sửa schema, migration, Paddle Specs verification, scoring, ranking, cart, checkout, order, inventory hoặc payment.
- Recommendation endpoint giữ nguyên.
- Advisor là public read-only, không cần auth; optional auth chỉ có thể dùng quota tốt hơn, không thay đổi câu trả lời.
- In-memory limiter hiện hữu không chia sẻ giữa nhiều process; production nhiều instance cần shared store hoặc chấp nhận giới hạn theo instance và ghi rõ rủi ro.
- `express.json()` hiện chưa đặt body limit riêng tại route; implementation phải thêm limit logic trong validator và cân nhắc global body limit riêng ở phase code.

## 9. Phạm vi file dự kiến ở Phase 5D.1

Backend dự kiến thêm route/controller/validator/services/config/test riêng cho Advisor và đăng ký route con hiện hữu. Frontend dự kiến thêm API function, panel/components và SCSS tại trang kết quả. Không thay đổi Recommendation Engine trừ việc trích xuất một interface read-only nếu test chứng minh cần thiết.
