# LuzzShop — Phase 6A.2 Frontend Tracking & Admin Analytics Dashboard

Ngày hoàn thành: 29/11/2026. Kết luận: **PASS trên môi trường clone; Migration 005 chưa được áp dụng lên `luzzshop`.**

## 1. Chức năng hoàn thành

### Tracking phía khách hàng

- Paddle Finder tạo `recommendation_id` cho hành trình và `run_id` cho từng lần thật sự chạy thuật toán. Retry dùng lại cùng run; chạy lại sau khi đã có kết quả tạo run mới; reset tạo hành trình mới.
- `RECOMMENDATION_STARTED` được phát từ hành động người dùng, không phát trong render/effect. Request recommendation truyền tracking context để Backend tự xác nhận `COMPLETED/EMPTY`, rank, product và algorithm version.
- Click sản phẩm Finder/Chatbot dùng identifier Backend trả về và `click_event_id` ổn định theo run/product. Client không gửi rank, score, completion hoặc algorithm version.
- Advisor recompute không phát STARTED, không tạo run mới. Tracking là fail-open: lỗi analytics không chặn Finder, Chatbot hoặc điều hướng sản phẩm.
- Sửa lỗi tích hợp phát hiện trong UAT: Chatbot dùng UUID analytics riêng thay vì session capability dạng Base64URL, phù hợp CHECK của Migration 005 và không lộ credential phiên.

### Dashboard Admin

- Route mới: `/admin/recommendation-analytics`, dùng API `GET /api/admin/recommendation-analytics` và cơ chế Admin hiện có.
- Hiển thị lượt bắt đầu, lượt có kết quả, tỷ lệ hoàn thành, empty rate, click-through rate, phân bố nguồn, sáu tiêu chí và top sản phẩm được đề xuất/nhấp.
- Bộ lọc ngày và nguồn `FINDER/CHATBOT`; toàn bộ nhãn, loading, empty, error và retry bằng tiếng Việt.
- CTR được mô tả đúng là tỷ lệ nhấp đề xuất, không phải tỷ lệ mua hàng hoặc độ chính xác tư vấn.
- Ở mốc 6A.2, API chưa trả chuỗi thời gian theo ngày. Phần 6A.3 bên dưới ghi nhận việc hoàn thiện biểu đồ.

## 2. File Phase 6A.2 thay đổi

Frontend mới:

- `Frontend/src/api/recommendationAnalyticsApi.js`
- `Frontend/src/config/recommendationAnalytics.js`
- `Frontend/src/pages/adminRecommendationAnalyticsPage/index.jsx`
- `Frontend/src/pages/adminRecommendationAnalyticsPage/style.scss`
- `Frontend/test/recommendationAnalytics.test.js`

Frontend tích hợp:

- `Frontend/src/pages/paddleFinderPage/index.jsx`
- `Frontend/src/components/paddleRecommendationCard/index.jsx`
- `Frontend/src/components/chatbotWidget/index.jsx`
- `Frontend/src/layouts/adminLayout/index.jsx`
- `Frontend/src/routes/index.jsx`

Backend/UAT điều chỉnh cần thiết:

- `Backend/services/chatbotService.js`
- `Backend/test/chatbot.unit.test.js`
- `Database/tests/phase-6a2-analytics-uat.js`

Các file Phase 6A.1 được giữ nguyên trong working tree theo phạm vi đã phê duyệt.

## 3. Kết quả kiểm thử

- Frontend targeted/regression: **21/21 PASS**.
- Frontend ESLint: **PASS**.
- Vite production build: **PASS**; còn cảnh báo không chặn release về JS chunk khoảng 537 kB.
- Backend Analytics + Finder + Chatbot targeted regression: **62/62 PASS**.
- Clone integration UAT: **9/9 PASS**: retry/dedup, Finder authoritative result, click hợp lệ, click giả mạo bị từ chối, Chatbot identifiers, Advisor không tăng run, Admin 401 và source filters.
- Dashboard dùng dữ liệu thật trong clone: tổng 5 run, Finder 3, Chatbot 2 và CTR 60% khớp synthetic expected counts.
- Empty state, mất kết nối, thông báo lỗi và retry phục hồi: **PASS**.
- Responsive trực quan tại 390 px, 768 px và 1440 px: **PASS**; không horizontal overflow toàn trang, bảng sản phẩm tự cuộn trong vùng bảng.
- Sau reload không còn console error hoặc accessibility issue; lỗi offline duy nhất là lỗi được chủ động mô phỏng.
- `git diff --check`: **PASS**. Scoped secret scan: **PASS**; các kết quả khớp chỉ là đọc credential từ biến môi trường trong test harness, không có giá trị bí mật hardcode.

## 4. Môi trường và an toàn dữ liệu

- UAT dùng clone độc lập `luzzshop_5e_uat_31128_1795950745830`, đã xác minh identity trước mutation và áp dụng Migration 005 chỉ trên clone.
- Backend test chạy cổng 5055, Frontend test chạy cổng 5174; cả hai đã dừng sau UAT.
- Clone do lượt kiểm thử này tạo đã được xóa bằng cleanup guard đúng tên.
- Truy vấn read-only `information_schema` sau cleanup: `luzzshop` có **0** bảng Analytics và clone còn **0** schema/bảng Analytics.
- Không ghi dữ liệu production, không gọi Ollama/cloud, không commit, push hoặc deploy.

## 5. Limitations

- Giới hạn chuỗi thời gian của 6A.2 đã được xử lý trong 6A.3.
- Dashboard hiện dùng các khối phân bố/progress bar nội bộ, không thêm thư viện biểu đồ.
- Analytics vẫn là cohort theo run ẩn danh, không phải lịch sử tư vấn hay conversion mua hàng.
- Backend Analytics và Dashboard chỉ được triển khai đồng bộ sau khi Migration 005 được phê duyệt và áp dụng; trước đó Admin API metrics không có bảng để truy vấn.

**PASS — Phase 6A.2 hoàn thành trên clone và sẵn sàng chờ nghiệm thu.**

## 6. Phase 6A.3 — Biểu đồ và chuẩn bị Migration 005

- API Admin thêm `daily_timezone` và `daily_series` gồm `date`, `started`, `completed`, `empty`. Các điểm dùng cùng cohort `started_at`, cùng bộ lọc nguồn và khoảng `[from, to)` với KPI. Kết quả phát sinh sau nửa đêm vẫn thuộc ngày bắt đầu. Ngày không có lượt được điền 0.
- Repository ghi timestamp UTC tường minh và truyền giới hạn UTC vào SQL. Dashboard chọn ngày UTC+07:00 và hiển thị biểu đồ cột theo giờ Việt Nam với ba chuỗi, nhãn trợ năng và cuộn ngang nội bộ. Schema và hai file SQL giữ nguyên.
- Kiểm thử 6A.3 đạt Backend 8/8 và Frontend 5/5. ESLint, Vite build và `git diff --check` đạt. MariaDB read-only xác nhận chuyển bucket đúng tại 17:00 UTC. Vite còn cảnh báo chunk khoảng 538 kB. Kiểm thử chart kiểm tra liên kết dữ liệu và cấu trúc qua mã nguồn. Chưa chạy lại UAT trực quan hoặc UAT clone cho bản 6A.3.
- Tái sử dụng rehearsal UP/DOWN 12/12 của 6A.1 và UAT clone 9/9 của 6A.2 cho phạm vi tương ứng. SQL UP SHA-256 `57646E1A27ED4DF89FEE6B3E6CFA4B26758194FC5E2499D0C208486F0524FA05`. SQL DOWN SHA-256 `361C8C170010A52955C682CFA0A66A077F708F2DF7A13453038BC0AFE96A65B5`.

### Preflight, postflight và rollback

1. Sau phê duyệt, xác minh `SELECT DATABASE()` là `luzzshop`, MariaDB 11.5.2, hash UP/DOWN, ba bảng Analytics đều vắng mặt, quyền DDL và tương thích FK. Kiểm tra lại snapshot schema hiện tại. Lần kiểm tra read-only 6A.3 thấy 0 bảng Analytics, `products` dùng InnoDB, collation `utf8mb4_uca1400_ai_ci`, khóa `product_id` kiểu INT signed.
2. Trong maintenance window, chặn ghi, tạo backup đầy đủ gồm schema, data, trigger, routine và event. Lưu checksum và xác minh restore vào clone có tên độc lập. Đối chiếu schema, đối tượng và nội dung dữ liệu. Dừng nếu backup hoặc restore chưa đạt.
3. Áp dụng UP đúng một lần. Dừng nếu lỗi hoặc trạng thái nửa chừng vì DDL không rollback nguyên khối. Xác minh ba bảng, engine, collation, FK, CHECK, UNIQUE, index, số dòng Analytics ban đầu và schema/dữ liệu cũ. Chạy smoke read-only cho API Admin, bộ lọc và biểu đồ trống trước khi mở traffic.
4. Lùi phiên bản ứng dụng trước nếu cần. Chỉ cân nhắc DOWN sau khi xác nhận ba bảng thuộc lần triển khai, còn rỗng và được duyệt riêng. Nếu đã có analytics, giữ bảng và xuất dữ liệu phục vụ điều tra. Tránh restore toàn bộ production khi có giao dịch phát sinh. FK từ snapshot đến products dùng RESTRICT, cần xác nhận hành vi nếu quy trình quản trị có xóa cứng sản phẩm đã được đề xuất.

### Git checkpoint đề xuất

- `feat(analytics): add recommendation event tracking and reporting` — Backend analytics, tích hợp Finder/Chatbot, test Backend, migration 005 UP/DOWN và harness.
- `feat(admin): add recommendation analytics dashboard` — Frontend API, tracking Finder/Chatbot, route/dashboard/SCSS, test Frontend và harness UAT full-stack.
- `docs(analytics): record verification and migration readiness` — hai báo cáo 6A.1 và 6A.2.

PASS kiểm thử tập trung. Migration 005 sẵn sàng đưa vào quy trình phê duyệt với backup/restore và preflight còn chờ thực hiện. Giai đoạn này chỉ truy vấn production read-only.

## 7. Phase 6A.4 — Kiểm tra cuối

- FK Analytics dùng RESTRICT khi xóa cứng. Luồng Admin đang hoạt động chỉ cập nhật trạng thái Ngừng bán/Bán lại. Route xóa cứng và nút xóa đều được comment, vì vậy Migration 005 tương thích với luồng hiện tại.
- Chrome UAT trên MariaDB clone đạt ở 390px và 1440px. Hai lượt nằm hai phía nửa đêm giờ Việt Nam cho tổng 2 bắt đầu, 1 có kết quả và tỷ lệ không có kết quả 50%. Lọc Chatbot ngày 29/11 cho 1 bắt đầu, 0 có kết quả và tỷ lệ không có kết quả 100%. Lọc Chatbot ngày 28/11 hiển thị trạng thái trống với KPI 0. Không tràn ngang toàn trang.
- Clone và các listener UAT đã được dọn. Backup và restore verification cho production vẫn là bước preflight sau phê duyệt.
