# LuzzShop — Phase 6A.1 Recommendation Analytics

Ngày hoàn thành: 28/11/2026. Kết luận: **PASS trên database clone; chưa áp dụng migration 005 lên `luzzshop`.**

## 1. Schema và event semantics

Migration `005_create_recommendation_analytics` tạo ba bảng độc lập, không sửa commerce hoặc Paddle Specs:

- `recommendation_analytics_runs`: một dòng cho mỗi lần thực sự chạy Recommendation Engine. `recommendation_id` nhóm cùng hành trình; mỗi lần chạy lại dùng `run_id` mới. Trạng thái `STARTED`, `COMPLETED`, `EMPTY` lần lượt biểu diễn `RECOMMENDATION_STARTED`, `RECOMMENDATION_COMPLETED`, `RECOMMENDATION_EMPTY`.
- `recommendation_analytics_results`: snapshot chỉ gồm `product_id` và `result_rank` do Backend lấy trực tiếp từ kết quả Engine.
- `recommendation_analytics_clicks`: `RECOMMENDATION_PRODUCT_CLICKED`; mỗi cặp run/product tối đa một click và rank được FK tới snapshot server.

Nguồn chỉ nhận `FINDER` hoặc `CHATBOT`. Sáu tiêu chí chuẩn hóa gồm skill level, play style, sport background, primary priority, weight preference và budget VND. Không lưu raw chat, IP, email, số điện thoại, owner token hoặc session credential.

UUID có CHECK định dạng; criteria dùng enum khớp Finder; product FK `RESTRICT`; dữ liệu con analytics dùng `CASCADE` khi xóa run; indexes phục vụ time range, source, journey và product. DOWN chỉ drop ba bảng analytics theo thứ tự an toàn.

Advisor recompute không có tracking context nên không tạo run. Chatbot chỉ ghi run tại nhánh `PADDLE_RECOMMENDATION` sau khi đủ sáu tiêu chí.

## 2. API contract

### Public tracking

`POST /api/paddle-finder/analytics/events`

- STARTED: `{ "event_type":"RECOMMENDATION_STARTED", "recommendation_id":"uuid", "run_id":"uuid" }`.
- CLICKED: `{ "event_type":"RECOMMENDATION_PRODUCT_CLICKED", "run_id":"uuid", "click_event_id":"uuid", "product_id":7 }`.
- Client không được gửi completion, empty, rank, score hoặc algorithm version.
- `201` khi ghi mới, `200` khi idempotent duplicate; `400/409/413/429` cho validation, conflict, body limit hoặc rate limit.

`POST /api/paddle-finder/recommendations` giữ tương thích payload cũ và nhận thêm optional:

```json
{"tracking":{"recommendation_id":"uuid","run_id":"uuid"}}
```

Backend tự ghi STARTED rồi COMPLETED/EMPTY bằng kết quả thật và trả lại hai identifier trong `response.analytics`. Analytics failure được fail-open và không thay đổi response/ranking.

Chatbot tự tạo `run_id`, dùng anonymous session ID làm `recommendation_id`, và trả identifiers trong `response.analytics`. Lần giải thích qua Advisor không ghi thêm run.

### Admin metrics

`GET /api/admin/recommendation-analytics?from=<ISO>&to=<ISO>&source=FINDER|CHATBOT`

Yêu cầu Bearer authentication và `role_id=1`. Mặc định 30 ngày, tối đa 366 ngày; có rate limit 30 request/phút/admin. Response gồm totals, rates, source/demand distributions và top products có impressions, clicks, CTR.

## 3. Mẫu số metrics

Khoảng thời gian chọn cohort theo `started_at`; click của các run trong cohort được tính tối đa một lần/product.

- `started`: số run, không phải số journey.
- `finished = completed + empty`.
- `completion_rate = finished / started`.
- `empty_rate = empty / finished`.
- `click_through_rate = số completed run có ít nhất một click / completed`.
- Product CTR = unique run/product clicks / số lần product xuất hiện trong result snapshot.
- Run còn `STARTED` không đi vào mẫu số empty hoặc CTR. Rerun là run mới; duplicate event ID/run-product không tăng số đếm.

## 4. File thay đổi

Migration/test:

- `Database/migrations/005_create_recommendation_analytics.up.sql`
- `Database/migrations/005_create_recommendation_analytics.down.sql`
- `Database/tests/migration-005-harness.js`

Backend mới:

- `Backend/controllers/recommendationAnalyticsController.js`
- `Backend/routes/recommendationAnalyticsRoutes.js`
- `Backend/services/recommendationAnalyticsService.js`
- `Backend/repositories/recommendationAnalyticsRepository.js`
- `Backend/validators/recommendationAnalyticsValidator.js`
- `Backend/middleware/recommendationAnalyticsLimits.js`
- `Backend/test/recommendationAnalytics.unit.test.js`
- `Backend/test/recommendationAnalytics.api.test.js`

Backend tích hợp:

- `Backend/server.js`
- `Backend/routes/paddleFinderRoutes.js`
- `Backend/controllers/paddleFinderController.js`
- `Backend/services/chatbotService.js`
- `Backend/test/chatbot.unit.test.js`

## 5. Test results

- MariaDB clone identity: `11.5.2-MariaDB`; admin connection không chọn production DB trước khi tạo clone.
- Migration UP/DOWN, CHECK, FK, unique click, API clone và expected metrics: **12/12 PASS**.
- Analytics validation/dedup/empty range/Admin role, Finder scenarios/unit, Chatbot API/unit/quality: **62/62 PASS**.
- Advisor recompute không tăng run: PASS.
- Analytics repository failure không làm caller thất bại: PASS.
- Finder scoring/ranking regression: PASS; không sửa scoring/ranking code.
- Clone cuối đã xóa. Read-only `information_schema`: `luzzshop` có 0 bảng analytics; còn 0 schema clone analytics.
- `git diff --check`, syntax và scoped secret scan: PASS.

## 6. Limitations và trạng thái

- Phase 6A.2 vẫn phải gửi STARTED/tracking identifiers và CLICKED từ UI; Backend hiện đã có contract.
- Analytics là cohort theo run bắt đầu trong khoảng thời gian, không phải lịch sử tư vấn cho người dùng.
- Dữ liệu lưu không nhận diện cá nhân; không có cross-device attribution.
- Metrics hiện tổng hợp trong process sau truy vấn bounded 366 ngày, phù hợp MVP/đồ án và single instance; quy mô lớn hơn cần SQL aggregation/materialized reporting.
- Backend mới yêu cầu migration 005 được triển khai đồng bộ; trước migration, analytics fail-open nhưng Admin metrics sẽ trả lỗi database.
- Không chạy migration production, không seed production, không gọi Ollama/cloud, không sửa Frontend, không commit/push/deploy.

**PASS — sẵn sàng nghiệm thu Phase 6A.1 và chờ phê duyệt trước Phase 6A.2 hoặc migration production.**
