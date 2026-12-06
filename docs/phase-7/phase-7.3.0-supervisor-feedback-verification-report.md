# Phase 7.3.0 — Đối chiếu nhận xét GVHD

**Ngày 06/12/2026. Hoàn tất đối chiếu. Chưa đóng các lỗi và ca kiểm thử còn mở.**

## 1. Git baseline và phạm vi

Các liên kết đến BaoCao/ tham chiếu bằng chứng lịch sử chỉ có trong workspace local.

Nhánh `develop`, HEAD `65d6753957d3c8b8322f7c21d98e57042854f9d0`, khớp checkpoint 7.2. Kiểm tra đầu phase ghi nhận 57 mục untracked theo cách Git nhóm thư mục và không có thay đổi tracked hay staged. Báo cáo này là tệp duy nhất được tạo. Phase 9.3 là mốc biên soạn báo cáo. Nguồn đối chiếu gồm mã tại HEAD, báo cáo nghiệm thu cũ và [danh sách vấn đề GVHD](../../BaoCao/Planning/Phase9.3_Project_Issues.md).

## 2. Ma trận A1–A12

| Mã | Trạng thái | Bằng chứng, ảnh hưởng và hướng xử lý |
| --- | --- | --- |
| A1 | **OPEN** | `Backend/routes/orderRoutes.js:96–136,145–167` đọc biến thể đúng theo cặp sản phẩm/biến thể bằng `FOR UPDATE`, kiểm `p.status`, tồn, ghi đơn và trừ tồn trong transaction. Truy vấn không chọn hoặc lọc `pv.status`. Biến thể đã tắt nhưng còn tồn vẫn có thể được chấp nhận. Sửa kiểm cả hai trạng thái dưới khóa, thêm ca biến thể tắt xác nhận không thay đổi đơn/tồn. Test cũ tại `Backend/test/order.integration.test.js:245` không đủ vì schema fixture tại dòng 100 thiếu cột trạng thái biến thể. |
| A2 | **PARTIAL** | Tám story có bằng chứng theo tầng, xem mục 3. Còn thiếu đối chiếu tiêu chí cụ thể của đăng ký, địa chỉ, doanh thu và đường Ollama thật. Xác nhận từng story theo phạm vi nghiệp vụ đã duyệt. |
| A3 | **PARTIAL** | `Backend/services/paddleAdvisorService.js:25–39,63–88` chọn Ollama qua cờ và dùng định tuyến theo luật trước. `Backend/providers/ollamaIntentProvider.js:31–66` chỉ phân loại intent, có structured output, AbortSignal và keep-alive 5 phút. TC-032 lịch sử là lần khởi động lạnh, daemon còn nạp runner khi client rời. Hạn provider mặc định 15 giây, HTTP trả sau 15,046 giây với `TIMEOUT`, `TEMPLATE_FALLBACK`, `DEGRADED`. HTTP 200 chứng minh fallback hoạt động. Chưa có bằng chứng phù hợp cho intent hợp lệ từ model thật trong hạn trên ca này. Chỉ số accuracy=1 của smoke cũ đã bị vô hiệu hóa trong báo cáo tích hợp. Xác minh nóng/lạnh ở đợt riêng, giữ đường deterministic đã nghiệm thu. [Ca thực tế](../../BaoCao/Output/Phase6/AIEvidence/README.md) · [Ollama 5D.1C.2](../paddle-finder/phase-5d1c2-ollama-integration-report.md) |
| A4 | **PARTIAL** | `Backend/services/paddleQualityService.js:78–125,165–195` tổng hợp sáu trục có điểm và rationale hợp lệ theo rubric, lấy confidence thấp nhất trong trục hợp lệ. READY cần đủ 6/6, rubric hiện hành và confidence tối thiểu MEDIUM. Coverage là phần trăm trục hợp lệ, tách khỏi Finder-ready. I.7C từng đối chiếu 63 UNSCORED và 1 PARTIAL (3/6), không có READY trong 64 vợt quan sát. Đây là snapshot lịch sử. Thiếu hồ sơ phủ đủ cho demo Radar. Duyệt tập nguồn trước khi bổ sung. [I.7C](phase-7.2i7c-paddle-finder-administration-final-uat-report.md) |
| A5 | **OPEN** | `Backend/routes/categoryRoutes.js:19–22,39–42,56–59` đưa `err` vào phản hồi GET. Dòng 130–132 và 145 trả trực tiếp lỗi khi ghi hoặc xóa. Có nguy cơ lộ chi tiết DB. Chuẩn hóa body công khai, giữ chi tiết trong log nội bộ và kiểm tra mọi nhánh bằng fixture lỗi có kiểm soát. |
| A6 | **PARTIAL** | `Backend/routes/paddleFinderRoutes.js:10`, `Backend/config/paddleAdvisorConfig.js:29–36`: Advisor mặc định 5/phút, 30/giờ theo IP. `Backend/routes/recommendationAnalyticsRoutes.js:7` và `Backend/middleware/recommendationAnalyticsLimits.js:1–14`: events 60/phút/IP, báo cáo Admin 30/phút/tài khoản. `Backend/config/chatbotConfig.js:16–22` và `Backend/middleware/chatbotLimits.js:4–21`: Chatbot 20/phút theo khóa chủ phiên, hoặc IP nếu thiếu header. Test Chatbot có bằng chứng 429 lịch sử. Cần kiểm tra tích hợp các route thực, chính sách IP độc lập với thông tin phiên do client gửi, và dung lượng bộ nhớ của các bucket theo tiến trình. |
| A7 | **PARTIAL** | `Backend/middleware/paddleAdvisorLimits.js:24–31` giới hạn 2/IP, 5 toàn tiến trình mặc định. Chatbot giới hạn 2/chủ phiên và 10 toàn tiến trình, trả 429 khi đầy slot thay vì duy trì hàng đợi chờ. Cả hai nhả slot HTTP một lần trên finish/close. `Backend/providers/ollamaIntentProvider.js:31–66` có giới hạn một lượt mỗi instance và nhả trong finally. `Backend/services/paddleAdvisorService.js:29–39,72–78` hủy provider khi quá hạn, còn `Backend/services/chatbotService.js:49` dùng AbortSignal.timeout. Chưa có bằng chứng live về nhả tài nguyên phía daemon hoặc tổng sức chứa khi Advisor và Chatbot chạy cùng. Kiểm timeout, ngắt kết nối và phục hồi slot trong môi trường cô lập. |
| A8 | **PARTIAL** | `Backend/validators/recommendationAnalyticsValidator.js:24–35` giới hạn schema, loại sự kiện và UUID. `Backend/repositories/recommendationAnalyticsRepository.js:6–51` chống trùng ID, khóa lượt khi hoàn tất và chỉ nhận click cho sản phẩm trong kết quả. `Database/migrations/005_create_recommendation_analytics.up.sql:45–61` ràng buộc kết quả và click. Route công khai có hạn mức A6. Test controller/fixture và báo cáo 6A.1 hỗ trợ nghiệp vụ, nhưng `Backend/test/recommendationAnalytics.api.test.js:10` không gắn limiter public thật. Sự kiện khởi tạo công khai không phải bằng chứng định danh người dùng. Cần nghiệm thu hạn mức và chất lượng thống kê dưới tải có kiểm soát. |
| A9 | **RESOLVED** | `Backend/routes/chatbotRoutes.js:8` áp body/rate limit cho reset. `Backend/services/chatbotSessionStore.js:22–45` tạo token ngẫu nhiên, chỉ giữ digest, kiểm quyền trước khi xóa và quay vòng ID/token. `Backend/test/chatbot.api.test.js:31–55` bao phủ từ chối chủ sai ở tầng API fixture. H.7R kiểm reset thành công bằng Backend thật ở môi trường cô lập. Đây là quyền sở hữu phiên Chatbot. Các giới hạn chống lạm dụng vẫn theo A6. [H.7R](phase-7.2h7-paddle-finder-chatbot-final-uat-report.md) |
| A10 | **PARTIAL** | `Backend/routes/orderRoutes.js:145–162,248–267` ghi ID biến thể cho đơn mới, khóa đơn và hoàn tồn một lần khi hủy. Dòng 262 bỏ qua NULL và không xác nhận số hàng cập nhật nếu biến thể không còn tồn tại. `Backend/test/order.integration.test.js:125,310–332` dùng liên kết nullable và kiểm hủy đúng chủ, hoàn một lần. Tài liệu schema ghi quan hệ biến thể ở dòng đơn là liên kết logic. Chưa đo số dòng NULL/mồ côi hiện tại. Đối soát trước khi thay quy tắc hoặc ràng buộc. [Thiết kế dữ liệu](../../BaoCao/Chapters/03-thiet-ke-he-thong.md) |
| A11 | **PARTIAL** | [Phụ lục D](../../BaoCao/Chapters/Appendices/D-test-cases.md) có trạng thái và tiêu chí cho 14 ca còn mở. Bằng chứng bổ sung có mức tương đương khác nhau, xem mục 4. Chưa đủ căn cứ cập nhật tổng PASS. |
| A12 | **BLOCKED** | [TAP MariaDB lịch sử](../../BaoCao/Output/Phase6/TestEvidence/backend-mariadb.tap) dòng 80–96 xác nhận chống bán vượt tồn, idempotency và thứ tự khóa Checkout qua các cặp request đồng thời. `BaoCao/Output/Phase6/PerformanceEvidence/measure-catalog.cjs:57–68` đo tuần tự concurrency=1. Hai nguồn không cung cấp P95, throughput và tỷ lệ lỗi của tải đa người dùng Finder/Checkout. Chưa có môi trường và ngưỡng tải đã xác nhận cho TC-045. |

## 3. Tám User Story Partial

| Story | Bằng chứng có sẵn và khoảng trống |
| --- | --- |
| Tài khoản | `Backend/controllers/authController.js:5–43` kiểm email, băm mật khẩu và ghi role khách hàng. UAT đăng nhập không thay cho ca ghi đăng ký và email trùng. |
| Hồ sơ/địa chỉ | `Backend/routes/userRoutes.js:115–132` có chặn theo self/admin. Có UAT hồ sơ G.2/G.5. Cần kiểm ghi và đọc lại địa chỉ chính chủ trên môi trường demo/cô lập. |
| Bulk import | 6D.0B.2 và 6D.0C.1/C.2 có preview, commit, dữ liệu/ảnh và lỗi rollback theo từng harness. I.3E bổ sung tích hợp UI fixture. Cần truy xuất đúng phạm vi ca TC-037, đặc biệt xác nhận không ghi khi preview và rollback giao dịch. |
| Hủy/theo dõi đơn | 7.2G.3 và I.5C có UI, MariaDB có hủy đúng chủ/hoàn tồn một lần. J.2 sửa Footer đi đúng lịch sử. Theo dõi chuyên biệt và dòng đơn cũ A10 vẫn mở. |
| Advisor | H.7/H.7R có phản hồi theo luật và kiểm ngữ cảnh. TC-032 live chưa đạt. |
| So sánh vợt | Fixture xác nhận so sánh có căn cứ trong tập gợi ý và báo thiếu khi chỉ có một gợi ý. Chưa có bằng chứng live tương đương TC-032. |
| Doanh thu | `Backend/routes/dashBoardRoutes.js:12–17,55–65` có lọc Completed. I.2 kiểm giao diện qua fixture. Cần xác minh tổng và tháng trên MariaDB cách ly với nhiều trạng thái. |
| Lịch sử tư vấn | `Backend/routes/recommendationHistoryRoutes.js:37–66`, `Backend/services/recommendationHistoryService.js:54–83` ràng buộc theo người dùng. 6B.1 có 7/7 nhóm trên clone gồm ownership, H.7R có điều hướng. TC-033 giữ nguyên trạng thái baseline cho tới khi công nhận bằng chứng tương đương hoặc chạy lại. |

## 4. Đối chiếu 14 Test Case

Giữ baseline **38 PASS, 1 FAIL, 12 NOT RUN, 1 BLOCKED** trên 52 ca. Cột trạng thái dưới đây trích từ Phụ lục D. Không có lượt chạy mới ở 7.3.0.

| Ca | Baseline | Mức phù hợp của bằng chứng |
| --- | --- | --- |
| TC-001 | PASS | B.5 xác minh trên môi trường chính việc đăng ký email mới, từ chối email trùng và chỉ tạo một Customer cho email kiểm thử. [Bằng chứng B.5](phase-7.3b5-account-security-uat-report.md) |
| TC-002 | PASS | B.5 xác minh cập nhật, đọc lại và chặn truy cập chéo trên môi trường chính. R.2 xác minh phiên của Customer A, sử dụng địa chỉ đã lưu để đặt đơn và bảo toàn snapshot sau khi sửa địa chỉ. [Bằng chứng B.5 và R.2](phase-7.3b5-account-security-uat-report.md) |
| TC-022 | NOT RUN | `Backend/config/paddleFinderRules.js:24–25` cho Top K 1–5, ngân sách từ 1 đồng đến 100 triệu đồng. Test `Backend/test/paddleSpec.integration.test.js:324–331` và báo cáo 6D.5 có ngoài biên thấp và mức 1 đồng. Thiếu ma trận biên đầy đủ. |
| TC-032 | FAIL | Đã gọi Ollama thật lúc lạnh, timeout. Fallback an toàn và ca deterministic/mock không đáp ứng tiêu chí intent live. |
| TC-033 | NOT RUN | 6B.1 có kiểm ownership trên clone, phù hợp mạnh. Chưa có lượt mới trên baseline hiện tại. |
| TC-037 | NOT RUN | Bằng chứng Backend/clone 6D.0 và I.3E fixture phù hợp từng bước. Cần đối chiếu chung workflow preview, commit và rollback trước khi đóng ca. |
| TC-043 | NOT RUN | SQL lọc Completed và fixture UI, thiếu phép thử API trên dữ liệu hỗn hợp đối chiếu từng đơn. |
| TC-045 | BLOCKED | Cặp request tranh chấp Checkout đạt lịch sử. Chưa có mức dịch vụ demo, môi trường tải và độ đo đồng thời Finder/Checkout. |
| TC-046 | NOT RUN | Chưa có chuỗi probe trong cửa sổ quan sát. Lượt smoke hoặc fallback không đo uptime dài hạn. |
| TC-047 | NOT RUN | J.3 có Chrome 390/1440 và tái dùng 768/1920. Chưa đủ Chrome/Edge và điện thoại thật theo tiêu chí. |
| TC-049 | NOT RUN | Tải tuần tự trên một cỡ catalog. Thiếu phép đo tăng kích thước và số liệu theo từng mức. |
| TC-050 | NOT RUN | Có replay và ví dụ giải điểm, thiếu đánh giá có tiêu chí với người chơi. |
| TC-051 | NOT RUN | Đường rollback Checkout tồn tại. Bằng chứng cạnh tranh và rollback Bulk Import không thay cho tiêm lỗi giữa ghi đơn, chi tiết và trừ tồn. |
| TC-052 | NOT RUN | A5 xác nhận phản ví dụ qua source. Chưa chạy kiểm thử động lỗi hệ thống. Ưu tiên sửa trước khi nghiệm thu. |

## 5. Ưu tiên và roadmap đề xuất

- **Sửa trước khi mở rộng nghiệp vụ:** A1 chặn Checkout biến thể ngừng bán trong transaction. A5 chuẩn hóa lỗi API danh mục. A10 cần lên phương án xử lý và đối soát đơn cũ trước mọi thay đổi ràng buộc hoặc mở rộng hủy đơn. Chưa kết luận tần suất sự cố từ dữ liệu thật.
- **Chỉ cần kiểm thử hoặc chọn lại bằng chứng:** TC-001, 002, 022, 033, 037, 043, 047 và 051. Kiểm tra hạn mức theo từng tuyến và luồng tải cô lập cho A6–A8. TC-052 cần chờ sửa A5. TC-032 cần môi trường Ollama riêng. TC-046, 049 và 050 cần kế hoạch đo hoặc nghiên cứu riêng, không mặc định phải sửa source.
- **7.3:** xử lý A1/A5 trước chức năng mới, rà hợp đồng A10 và chạy các ca commerce, tài khoản, hồ sơ, đơn hàng và giao dịch. **7.4:** nhập lô, doanh thu, phạm vi lỗi quản trị, API rate limit và đối soát analytics; chuẩn bị phép đo catalog. **7.5:** đề xuất nghiệm thu Radar, phân loại intent live, tài nguyên AI và đánh giá tư vấn. **7.6:** đề xuất tích hợp ma trận trình duyệt, đo tải Finder/Checkout, tăng kích thước catalog và uptime. Các mốc 7.4–7.6 là phân bổ đề xuất, cần chủ dự án duyệt.

## 6. Giới hạn và nghiệm thu

Chỉ đối chiếu tĩnh và đọc kết quả lịch sử. Không mở DB vì snapshot I.7C đủ mô tả bằng chứng Radar đã có, còn A10 xác nhận được nhánh bỏ qua từ source. Số hồ sơ Radar hiện tại ngoài snapshot và số dòng đơn NULL/mồ côi thực tế chưa xác minh. Không chạy test, load test hay benchmark, không sửa ứng dụng, schema, dữ liệu hoặc báo cáo Word.

**7.3.0 hoàn tất phạm vi xác minh.** A1 và A5 còn OPEN. TC-032 vẫn FAIL và TC-045 vẫn BLOCKED. Chờ duyệt thứ tự xử lý trước khi triển khai, chưa bắt đầu 7.3A.1.
