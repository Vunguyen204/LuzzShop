# LuzzShop — Phase 5E: Finder & Chatbot Full-stack UAT

Ngày hoàn thành: 28/11/2026 (Asia/Saigon)

## 1. Kết luận

- **Deterministic UAT readiness: PASS.** Finder, Finder Advisor deterministic và Chatbot deterministic đã chạy end-to-end qua Backend/Frontend thật trên database clone.
- **Mock integration readiness: PASS cho môi trường test.** Mock chỉ hỗ trợ intent; Backend vẫn giữ toàn quyền status, claims, score và rank. Mock không được phép dùng production.
- **Ollama live readiness: NO-GO.** Không khởi động hoặc gọi Ollama trong Phase 5E; giữ kết luận Phase 5D.3.
- **Responsive readiness: PASS trong phạm vi kiểm tra trực quan.** Đã kiểm tra bằng Chrome DevTools thực tế tại 390, 768, 1440 và 1920 px.
- **Production readiness: CONDITIONAL PASS chỉ cho deterministic scope; NO-GO cho AI live.** CB09/CB10 vẫn là limitation, feature flags mặc định vẫn OFF và chưa có quyết định release production.

Không triển khai, commit, push, migration hoặc ghi dữ liệu production.

## 2. Môi trường kiểm thử và database target

| Thành phần | Cấu hình UAT |
|---|---|
| MariaDB | 11.5.2 |
| Production | `luzzshop`, chỉ đọc |
| Clone | `luzzshop_5e_uat_13904_1795795849350` |
| Backend | `127.0.0.1:5055` |
| Frontend | `127.0.0.1:5178` |
| Chatbot | ON chỉ trong process test |
| Finder Advisor | ON chỉ trong process test |
| Provider | Mock được phép trong `NODE_ENV=development` |
| Ollama/Gemini | OFF |

Clone được tạo từ baseline production hiện hành, không chạy lại migration:

- đủ 17 bảng;
- đủ 4 trigger;
- row count ban đầu khớp production;
- identity guard yêu cầu tên `luzzshop_5e_uat_<pid>_<timestamp>` và từ chối `luzzshop`;
- mutation UAT duy nhất tạo thêm một order và một order detail trong clone;
- sau UAT clone đã được xóa, `removed: true`.

Production trước và sau UAT vẫn giữ:

- 17 bảng;
- `orders = 10`, `order_details = 13`;
- `paddle_specs = 5`, `paddle_spec_sources = 6`;
- các row count còn lại không đổi so với baseline đầu lượt.

## 3. Full-stack API UAT

Harness `Backend/test/phase-5e-fullstack-uat.js`: **14/14 PASS**.

### Paddle Finder

| Ca | Kết quả |
|---|---:|
| Product listing/detail từ clone | PASS |
| Questionnaire payload đủ 6 tiêu chí | PASS |
| Giá không vượt ngân sách | PASS |
| Chỉ sản phẩm còn hàng | PASS |
| Mọi fact dùng trong kết quả có nguồn VERIFIED | PASS |
| Rank liên tục và rerun giữ nguyên ID/score | PASS |
| Sửa ngân sách 8 triệu xuống 4 triệu | PASS — còn 1 kết quả |
| Ngân sách 1 VND trả empty-result | PASS |
| Payload ngoài giới hạn trả 400 | PASS |

Baseline quan sát:

| Rank | Product ID | Score |
|---:|---:|---:|
| 1 | 18 | 92 |
| 2 | 7 | 64 |
| 3 | 24 | 64 |
| 4 | 20 | 64 |
| 5 | 21 | 64 |

### Finder Advisor

- Deterministic explanation giữ đúng thứ tự product IDs của Recommendation Engine: PASS.
- Mock-assisted intent không thay đổi status, claim selection, score hoặc rank: PASS.
- Fingerprint đúng format nhưng stale trả `409 CONTEXT_CHANGED`: PASS.
- Browser hiển thị câu trả lời có grounded rule/fact và thông báo “không thay đổi điểm hoặc thứ hạng”: PASS.

### Chatbot

| Luồng | Kết quả |
|---|---:|
| Mở, đóng, thu nhỏ | PASS trên browser |
| Tìm sản phẩm và product cards | PASS |
| Giá/tồn kho/catalog hiện hành | PASS qua API |
| Internal product links theo slug allow-list | PASS |
| Multi-turn thu thập đủ 6 tiêu chí | PASS |
| Chỉ gọi Finder sau khi đủ 6/6 | PASS |
| Product IDs khớp direct Finder top 3 | PASS — `[18, 7, 24]` |
| Session ownership sai bị từ chối | PASS |
| Reset rotate session | PASS |
| Prompt injection | PASS — OUT_OF_SCOPE, không cards/mutation |
| Ollama OFF | PASS — `TEMPLATE_FALLBACK`, provider `NONE` |
| CB09 kiến thức | PASS có limitation |
| CB10 chính sách | PASS có limitation |

Session expiry tuyệt đối/idle, duplicate message, rate limit và concurrency được kiểm chứng bằng targeted tests; không chờ 20/60 phút trên browser UAT.

## 4. Commerce smoke/regression

### Full-stack clone smoke

- Product listing/detail: PASS.
- Guest COD checkout: PASS.
- Giá được đọc từ database: PASS.
- Cùng checkout token gửi lại trả cùng `order_id`, `duplicate=true`: PASS.
- Stock giảm đúng một lần: PASS.
- Chỉ tạo một order detail: PASS.

### Commerce regression

`order.integration.test.js`: **11/11 PASS** trên clone độc lập tạo từ clone Phase 5E, gồm:

- guest/authenticated COD;
- validation/JWT ownership;
- idempotency;
- concurrent oversell protection;
- concurrent same-token retry;
- deterministic lock order, không deadlock;
- cancel/restock đúng một lần;
- Admin Orders và terminal states;
- checkout rate limit.

Cart guest vẫn dùng cơ chế Frontend hiện hành; không có code commerce bị sửa trong Phase này. Payment online không nằm trong phạm vi triển khai hiện tại và không được giả lập.

## 5. Browser và responsive UAT

Chrome DevTools được dùng với Frontend/Backend thật, không mock DOM.

| Viewport | Overflow ngang | Chat panel | Nhận xét |
|---:|---:|---:|---|
| 390 × 844 | Không | 374,4 × 720, nằm trong viewport | Input và controls đầy đủ, nội dung scroll nội bộ |
| 768 × 1024 | Không | 390 × 650, nằm trong viewport | Không che CTA chính; panel che một phần ảnh trang trí |
| 1440 × 900 | Không | 410 × 650, nằm trong viewport | CTA và nội dung chính vẫn thao tác được |
| 1920 × 1080 | Không | 410 × 650, nằm trong viewport | Layout ổn định, không kéo giãn panel |

Quan sát bổ sung:

- questionnaire 6 bước, review và result cards hiển thị đúng;
- ảnh, giá, tồn kho, score, reason và trade-off hiển thị từ Backend;
- product cards không overflow;
- textarea, send, reset, minimize và close truy cập được;
- `/checkout`: không có chatbot;
- route Admin chuyển login khi chưa xác thực và không có chatbot;
- nội dung là plain React text, không raw HTML.

Screenshots đã được quan sát trực tiếp ở cả bốn viewport trong browser tool. Công cụ DevTools không cho ghi ảnh vào workspace trong lượt này, nên không tạo file screenshot giả hoặc tuyên bố đường dẫn không tồn tại.

## 6. Loading, error và fallback

| Trường hợp | Cấp kiểm tra | Kết quả |
|---|---|---:|
| Loading/duplicate submit | Frontend targeted test | PASS |
| Invalid Finder payload | Full-stack HTTP | PASS |
| CONTEXT_CHANGED | Full-stack HTTP + contract UI | PASS |
| Session owner mismatch | Full-stack HTTP | PASS |
| Rate limit | Backend API targeted + commerce integration | PASS |
| Network error/timeout mapping | Frontend targeted test | PASS |
| Provider unavailable/invalid/timeout | Backend targeted mock | PASS |
| Empty Finder result | Full-stack HTTP | PASS |

Network-offline và 20-minute expiry không được chờ/thao tác thủ công trên browser. Không đánh dấu các mục này là browser PASS; bằng chứng đến từ automated contract tests.

## 7. Regression results

| Bộ kiểm thử | Kết quả |
|---|---:|
| Phase 5E full-stack API | 14/14 PASS |
| Backend Chatbot/Advisor/Finder targeted | 71/71 PASS |
| Commerce/order integration | 11/11 PASS |
| Frontend tests | 16/16 PASS |
| Frontend ESLint | PASS |
| Vite build | PASS |

Vite vẫn cảnh báo bundle JavaScript 526,17 kB vượt ngưỡng khuyến nghị 500 kB; không phải regression mới.

Một số synthetic unit processes log `ER_ACCESS_DENIED_ERROR` khi module DB được import trước dotenv trong isolated worker, nhưng các suite dùng dependency injection và kết thúc 71/71 PASS. Full-stack UAT và commerce integration kết nối clone thật thành công.

## 8. Lỗi và thay đổi

Không phát hiện lỗi runtime cần sửa trong Finder/Chatbot.

Hai điều chỉnh chỉ thuộc test tooling:

1. Harness 4D.5 cũ không dùng lại vì cố áp migration 002/004 lên baseline đã có migration. Tạo harness Phase 5E chỉ sao chép schema/data/trigger hiện hành và có production guard.
2. Fingerprint drift ban đầu dùng chuỗi sai schema nên trả 400; fixture được sửa thành fingerprint hợp lệ về hình thức nhưng khác hash để kiểm đúng nhánh 409. Không thay đổi runtime contract.

File Phase 5E tạo mới:

- `Database/tests/phase-5e-uat-environment.js`
- `Backend/test/phase-5e-fullstack-uat.js`
- `Backend/test/results/phase-5e-fullstack-uat.json`
- `docs/paddle-finder/phase-5e-full-stack-uat-report.md`

## 9. NOT RUN và blockers

- Ollama live: NOT RUN theo yêu cầu; readiness vẫn NO-GO do Phase 5D.3 cold-start HTTP 500.
- Gemini/OpenAI/cloud: NOT RUN/BLOCKED; chi phí 0 VND.
- CB09/CB10 corpus retrieval: NOT RUN vì chưa có corpus chính thức được phê duyệt.
- Payment online: NOT RUN; không có implementation/test contract được đưa vào phạm vi này.
- Production deployment/migration: NOT RUN.

Blockers trước release đầy đủ:

1. Ollama cần vượt stability gate riêng trước khi bật live AI.
2. Chủ dự án cần phê duyệt corpus CB09/CB10 nếu muốn bỏ limitation.
3. Mock provider tuyệt đối không được bật production.
4. Feature flags mặc định OFF phải được giữ cho đến quyết định release riêng.

## 10. Cleanup và an toàn

- Backend test cổng 5055: đã dừng.
- Frontend test cổng 5178: đã dừng.
- Clone `luzzshop_5e_uat_13904_1795795849350`: đã xóa và xác nhận `removed=true`.
- Production `luzzshop`: không có mutation, migration hoặc thay đổi schema.
- Không commit, push, merge hoặc deploy.
