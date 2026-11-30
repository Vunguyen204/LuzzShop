# Phase 6D.4 — Đánh giá chất lượng Recommendation Engine

Ngày 01/12/2026. **CONDITIONAL GO cho Phase 6D.5.** Mở rộng từ 5 lên 25 ứng viên tăng số ca có kết quả từ **17/37 lên 34/37**. Không phát hiện vi phạm điều kiện tư vấn, sai điểm, sai thứ hạng hoặc sai nguồn của kết quả trả về. Cần chấp thuận giới hạn thông báo khi người dùng chưa đưa đủ ưu tiên để chấm điểm.

## Môi trường và kỳ vọng

- Clone `luzzshop_4d6b_restore_29420_1796064389718`, MariaDB 11.5.2, khôi phục từ dump nhất quán chỉ đọc của catalog hiện tại. Trước thử, DDL, row count, checksum, constraints, FK, indexes và 4 trigger của clone khớp `luzzshop`. Baseline có 134 sản phẩm, 342 biến thể, 25 technical_verified, 25 recommendation_eligible, 5 Finder-ready và 0 Radar-ready.
- **A** giữ nguyên ID 7, 18, 20, 21, 24. **B** chỉ kích hoạt 20 ID đã duyệt ở Phase 6D.2R.1 trên clone. Finder-ready thực tế **5 → 25**. Giá, tồn kho, kỹ thuật và Radar không được chỉnh để đạt số ứng viên. Mỗi ca gọi API Finder thật, cùng bộ đầu vào cho A/B.
- Chốt 37 ca trước lượt gọi API. Tái sử dụng hồ sơ người mới kiểm soát và hội thoại hai lượt của UAT 5E, cùng hồ sơ tennis thiên sức mạnh trong golden scenarios. Bộ 32 ca ghép 8 hồ sơ với ngân sách 1,5/3,5/8/12 triệu đồng. Năm ca còn lại gồm ngân sách 1 đồng, thấp hơn ngưỡng B một đồng (872.999), đúng ngưỡng B (873.000), đúng ngưỡng A (3.590.000) và không có ưu tiên chấm điểm. SHA-256 bộ đầu vào `c3ac2d8607ea4567b1b4936360b7abc374dd40f75d7148c6bf0e8902049fbfd4`.
- Kỳ vọng trước chạy gồm lọc đang bán, bằng chứng kỹ thuật hợp lệ, giá không vượt ngân sách, biến thể còn hàng và scoring coverage tối thiểu 0,65. Chạy lại mỗi ca hai lần và so toàn bộ JSON. Đối chiếu kết quả với scorer theo từng ứng viên, tính lại số học score và coverage từ breakdown, sắp thứ hạng độc lập theo score, coverage, evidence, giá tăng dần và ID tăng dần. Trong tập trả về, evidence coverage đều 100%, nên khóa xếp hạng theo evidence không phân biệt các mẫu.
- Kiểm tra giá trị thực của mọi fact trong breakdown và nguồn VERIFIED hỗ trợ từng trường. So lời giải thích, đánh đổi và danh sách nguồn với bộ sinh giải thích. Các tiêu chí chấm chỉ gồm trọng lượng, rộng mặt, dài tổng thể và dài cán. Radar không tham gia. Đây là kiểm tra tính đúng theo quy tắc và mức phù hợp nội bộ, chưa có đánh giá độc lập từ chuyên gia hoặc người dùng.

| Hồ sơ | Trình độ | Lối chơi | Nền tảng | Ưu tiên | Trọng lượng |
| --- | --- | --- | --- | --- | --- |
| Người mới kiểm soát | Mới | Kiểm soát | Chưa có | Dễ đánh | Nhẹ |
| Tennis thiên sức mạnh | Nâng cao | Sức mạnh | Tennis | Tầm với | Vừa |
| Cầu lông linh hoạt | Trung cấp | Cân bằng | Cầu lông | Linh hoạt | Nhẹ |
| Bóng bàn kiểm soát | Mới | Kiểm soát | Bóng bàn | Linh hoạt | Không chọn |
| Tennis hai tay | Trung cấp | Cân bằng | Tennis | Hai tay | Nặng |
| Kinh nghiệm thiên sức mạnh | Nâng cao | Sức mạnh | Môn khác | Cân bằng | Nặng |
| Người mới chưa rõ lối chơi | Mới | Chưa rõ | Môn khác | Chưa rõ | Không chọn |
| Kiểm soát và tầm với | Chưa rõ | Kiểm soát | Chưa có | Tầm với | Vừa |

## Kết quả A/B

| Chỉ số | A · Baseline | B · Expanded |
| --- | ---: | ---: |
| Đối chiếu theo hợp đồng hiện hành | 37/37 PASS | 37/37 PASS |
| Có kết quả / rỗng | 17 / 20 | 34 / 3 |
| Ca đủ ba kết quả | 16 | 25 |
| Tổng vị trí trả về trong Top 3 | 49 | 92 |
| Số mẫu khác nhau xuất hiện trong Top 3 | 4 | 10 |
| Top 1 đạt score nội bộ ≥80 | 16/17 | 26/34 |
| Vị trí Top 3 đạt score nội bộ ≥80 | 28/49 | 72/92 |
| Score nội bộ trung bình Top 1 | 92,46 | 89,28 |
| Score nội bộ trung bình các vị trí Top 3 | 79,59 | 89,32 |
| Scoring coverage của kết quả trả về | 100% (49/49) | 100% (92/92) |

Trên **17 ca có kết quả ở cả hai kịch bản**, Top 1 đổi ở 11 ca, thứ tự/danh sách Top 3 đổi ở 17 ca. Điểm Top 1 tăng ở 5 ca và giữ ở 12 ca, không giảm trong so sánh ghép cặp. Trung bình Top 1 gộp của B thấp hơn vì B trả thêm 17 ca, gồm các mức ngân sách thấp trước đây không có kết quả.

| Phân bố | A · Top 1 / vị trí Top 3 | B · Top 1 / vị trí Top 3 |
| --- | --- | --- |
| JOOLA | 8 / 36 | 28 / 86 |
| Sypik | 9 / 13 | 6 / 6 |
| Dưới 1,5 triệu | 0 / 0 | 9 / 17 |
| Từ 1,5 đến 3,5 triệu | 0 / 0 | 19 / 69 |
| Trên 3,5 đến 8 triệu | 17 / 49 | 6 / 6 |
| Trên 8 triệu | 0 / 0 | 0 / 0 |

- **Tần suất Top 1.** A: ID 7 ×9, 18 ×8. B: 52 ×13, 71 ×9, 7 ×6, 64 ×6.
- **Tần suất Top 3.** A: ID 24 ×16, 7 ×13, 20 ×12, 18 ×8. B: 52 và 62 ×13 mỗi mẫu, 64 và 66 ×12, 71 ×9, 72 ×8, 76 ×7, 7/53/55 ×6 mỗi mẫu. Tỷ lệ JOOLA tăng phù hợp tập ứng viên, vì toàn bộ 20 vợt bổ sung thuộc JOOLA. Mức độ đa dạng SKU tăng, nhưng chưa đa dạng thương hiệu.

## Các thay đổi tiêu biểu

| Tình huống | A · Top 3 theo ID | B · Top 3 theo ID | Diễn giải |
| --- | --- | --- | --- |
| Người mới kiểm soát, 8 triệu | 18, 7, 24 | 52, 62, 76 | Top 1 từ 92 lên 100. Ba mẫu mới cùng đạt 100 theo heuristic và phân hạng theo giá. |
| Tennis thiên sức mạnh, 8 triệu | 7, 24, 20 | 7, 64, 66 | ID 7 vẫn đạt 100. 64/66 đồng điểm 89,41 với nhóm theo sau và có giá thấp hơn. |
| Cầu lông ưu tiên linh hoạt, 3,5 triệu | Rỗng | 52, 62, 76 | A loại cả 5 theo ngân sách. B có 17 ứng viên qua lọc và Top 3 đạt 100, 100, 90. |
| Nâng cao ưu tiên sức mạnh, 8 triệu | 7, 24, 20 | 64, 66, 55 | Điểm Top 1 giữ 85. Giá phân hạng giữa các mẫu đồng điểm. |
| Biên 873.000 đồng | Rỗng | 71 | Đúng bằng giá mẫu thấp nhất của B được chấp nhận. 872.999 đồng không có kết quả. |

## Tích hợp, giới hạn và điều kiện cho 6D.5

- **6/6 integration smoke PASS** gồm Finder, Finder Advisor và Chatbot cho cả A/B. Ca người mới ở 8 triệu cho A `18,7,24` và B `52,62,76`. Advisor giữ thứ tự và fingerprint; Chatbot hỏi đủ tiêu chí, sau đó trả cùng ID, thứ hạng, giá và tồn kho. Provider `none`, Ollama và mock tắt, yêu cầu mạng ngoài loopback bị chặn.
- **6/6 golden scenarios S10–S15 PASS.** Bao gồm loại hết hàng và DRAFT, loại coverage thấp, tie-break theo ID, trọng lượng trung bình ưu tiên hơn range và Radar không đổi điểm.
- **Lỗi diễn giải có sẵn.** Ca không có ưu tiên được loại vì `INSUFFICIENT_PREFERENCES` (5 ứng viên A, 25 ứng viên B). Trong cả hai, API vẫn trả `NO_CANDIDATE` vì nhánh thông báo còn xét các bản ghi `NOT_SALEABLE` trong catalog. Việc trả danh sách rỗng đúng quy tắc, nhưng thông báo hiện tại dễ khiến người dùng tưởng thiếu hàng hoặc vượt ngân sách. Thông báo rỗng cần ưu tiên lý do thiếu ưu tiên khi có ứng viên đã qua lọc. Không sửa trong phase này.
- Điểm 100 phản ánh khớp band hình học/trọng lượng. Thiếu phép đo độc lập cho power, spin, độ linh hoạt thực tế và trải nghiệm người chơi. Giá và tồn kho là dữ liệu demo. Tập 37 ca là mẫu thiết kế, chưa đại diện cho tần suất nhu cầu người dùng thật.
- Lượt đầu có hai lỗi trong phép đối chiếu tạm: sắp giá ngược khi đồng điểm và so trường JavaScript `undefined` với trường bị bỏ khi trả JSON. Đã chỉnh phép đối chiếu và chạy lại cùng bộ đầu vào có cùng checksum. Các số trong báo cáo lấy từ lượt đối chiếu cuối.
- Đã dọn clone, tài khoản restore và tài nguyên kiểm thử. Schema, row count, checksum, constraints, FK, indexes và 4 trigger của `luzzshop` khớp trước/sau. Database chính vẫn có 5 Finder-ready trước kích hoạt.

**Điều kiện chuyển 6D.5:** chủ dự án xác nhận chấp nhận hoặc xử lý riêng thông báo thiếu ưu tiên. Không có blocker xếp hạng, tồn kho, ngân sách, nguồn minh chứng hoặc tích hợp deterministic trong phạm vi đã kiểm tra.

## Phase 6D.4.1 — Thông báo khi kết quả rỗng

**PASS. GO cho Phase 6D.5 sau nghiệm thu.** Hạn chế thông báo của Phase 6D.4 đã được xử lý.

- **Nguyên nhân.** Khi các câu trả lời không kích hoạt quy tắc nào trong `resolvePreferences`, scorer trả `no_preferences`. Finder chỉ đếm lý do `INSUFFICIENT_PREFERENCES` sau khi ứng viên đã qua các điều kiện bán, xác minh, tồn kho và ngân sách. Điều kiện tạo thông báo trước đây còn đòi các bản ghi bị loại khác phải thuộc một danh sách mã hẹp. Chỉ cần có thêm sản phẩm ngừng bán là API trả `NO_CANDIDATE`, dù vẫn có ứng viên qua bộ lọc.
- **Finder.** Khi kết quả rỗng và có ứng viên bị loại vì thiếu ưu tiên, giữ mã sẵn có `INSUFFICIENT_PREFERENCES` và hướng dẫn chọn ít nhất một ưu tiên cụ thể. Giao diện hiển thị nút **Bổ sung ưu tiên**. Khi không có ứng viên qua bộ lọc hoặc dữ liệu ứng viên không đủ scoring coverage, vẫn trả `NO_CANDIDATE`. Trường hợp đồng thời không có ưu tiên và không có ứng viên qua bộ lọc vẫn phản ánh nguyên nhân lọc thực tế.
- **Advisor và Chatbot.** Advisor giữ `status: NO_CANDIDATE` của hợp đồng cũ cho danh sách rỗng, chuyển nguyên nhân Finder qua `fallback.reason` và dùng thông báo tương ứng. Fallback có danh sách tham chiếu rỗng để Chatbot giải thích được kết quả rỗng. Khi thiếu ưu tiên, Chatbot trả `CLARIFICATION_REQUIRED` với hai câu gợi ý có thể chọn. Ca thực sự không có ứng viên giữ thông báo hiện hành.
- **Analytics và lịch sử.** Giữ nguyên xử lý lượt rỗng, ghi snapshot và khóa chống trùng. Chọn gợi ý bổ sung trong Chatbot tiếp tục cùng hành trình với run ID mới. Advisor recompute không tạo event. History lưu mã lý do trong trường `snapshot.empty_result` hiện có. Lịch sử đã lưu giữ nội dung cũ. Fingerprint của kết quả rỗng có thể đổi do thông báo đổi, theo đúng cơ chế kiểm tra ngữ cảnh.

Tệp runtime sửa gồm `Backend/services/paddleFinderService.js`, `paddleAdvisorService.js`, `paddleAdvisorFallbackService.js`, `chatbotService.js` và `Frontend/src/pages/paddleFinderPage/index.jsx`. Bổ sung các ca regression vào `Backend/test/paddleFinder.scenarios.test.js`, `paddleAdvisor.unit.test.js` và `chatbot.unit.test.js`.

Kiểm thử có mục tiêu **Backend 65/65 PASS** trên fixture/mock, gồm Finder, Advisor, Chatbot và Analytics. Một kiểm tra History với executor giả lập xác nhận lưu được cả hai mã rỗng với cấu trúc snapshot hiện có. **Frontend 5/5 PASS**, ESLint tệp thay đổi, Vite build, Node syntax và `git diff --check` đạt. Không chạy lại 37 ca A/B, full suite hoặc kiểm thử ghi trên database chính. Không gọi provider AI thực tế.
