# LuzzShop — Phase 6D.3 Radar Methodology & Enrichment

Ngày 30/11/2026. **BLOCKED cho bổ sung điểm mới.** Có phép đo ứng viên cho các mẫu JOOLA, nhưng chưa chốt bộ tham chiếu, phép quy đổi và mức tương đương biến thể cần thiết. Không có điểm mới để đưa vào gói phê duyệt.

## Hệ thống hiện tại

- Migration 001 lưu sáu điểm nullable, CHECK 0–100, `rubric_version` và `score_rationale` JSON. Validator v1.1 thực tế chỉ nhận mốc 10/30/50/70/90 tương ứng VERY_LOW/LOW/BALANCED/HIGH/VERY_HIGH. Policy đề cập ngoại lệ benchmark cấp A nhưng API hiện không nhận điểm ngoài mốc.
- Mỗi trục hợp lệ cần rationale có lý do và tham chiếu ít nhất một nguồn VERIFIED hỗ trợ đúng trường điểm. v1.1 còn yêu cầu band khớp, phương pháp EVIDENCE_BASED_ESTIMATE hoặc COMPARABLE_BENCHMARK, confidence LOW/MEDIUM/HIGH và ghi giới hạn cho LOW/MEDIUM. Radar coverage = số trục hợp lệ / 6. Confidence tổng hợp lấy mức thấp nhất trong các trục hợp lệ. READY cần đủ sáu trục, confidence tối thiểu MEDIUM và không phải rubric legacy.
- Admin chọn mốc, phương pháp, confidence, lý do, giới hạn và nguồn đã xác minh theo trục. Có thể xóa từng trục. Preview giữ NULL, dùng chấm rời nếu thiếu trục, chỉ vẽ polygon khi đủ sáu giá trị số. Preview là dữ liệu form và có thể hiển thị giá trị chưa đạt gate. Nhãn completeness của preview không thay thế trạng thái READY từ Backend.
- `evaluateRadar` trả UNSCORED khi không có điểm, PARTIAL khi có điểm nhưng chưa đủ điều kiện, LEGACY_REVIEW_REQUIRED cho rubric cũ và READY khi đủ. Policy mô tả thêm BLOCKED cho xung đột. Runtime hiện không có nhánh xuất BLOCKED riêng, vì vậy dùng BLOCKED trong báo cáo với nghĩa quyết định thu thập dữ liệu.
- Source hiện chỉ dùng component biểu đồ này ở Admin. Finder trả `radar_status` như metadata và `radar_used: false`, không render biểu đồ Radar cho kết quả khách hàng và không dùng điểm Radar để xếp hạng.

## Phương pháp cho từng trục

| Trục | Bằng chứng ưu tiên | Điều kiện tối thiểu để đề xuất band |
|---|---|---|
| Power | Vận tốc bóng ra ở cú đánh giữa mặt, với tốc độ đầu vợt hoặc vận tốc bóng vào và góc va chạm được kiểm soát | Báo rõ kiểu cú đánh, thiết bị, bóng, cấp tốc độ và số lần lặp. Chỉ so trong nhóm cùng quy trình, phân biệt drive/serve với pop volley |
| Control | Sai số khoảng cách tới mục tiêu, độ phân tán và tỷ lệ đạt vùng đích ở dink/drop/reset chuẩn hóa | Có bài test placement, kết quả lặp và điều kiện đánh ngang nhau. Độ nhất quán của rebound hỗ trợ phân tích nhưng không thay được placement. Không dùng nghịch đảo Power |
| Spin | RPM hoặc thay đổi spin trên bóng sau va chạm ở cú topspin chuẩn hóa | Cùng bóng, trạng thái bề mặt, điều kiện vung và phương pháp đo. Cần mẫu lặp hoặc khoảng sai số. Độ nhám hay loại carbon chỉ dùng giải thích |
| Forgiveness | Giữ vận tốc trên lưới điểm lệch tâm và độ lệch hướng so với vùng giữa. Twistweight hỗ trợ giải thích | Cần kết quả lệch tâm theo vị trí chuẩn hóa và định nghĩa vùng đánh. Một giá trị twistweight hoặc chiều rộng mặt không đủ cho cả trục |
| Maneuverability | Mômen quán tính khi vung quanh cùng trục đo, cùng điểm chuẩn từ đáy cán. Có thể bổ sung thời gian đổi hướng dưới tải chuẩn | Xác minh đơn vị, pivot, thiết bị, cấu hình grip/phụ kiện, dải sai số. Dùng chiều ngược cho swingweight nếu lấy làm proxy. Không lấy trọng lượng tĩnh thay mômen quán tính |
| Comfort | Gia tốc/rung tại cán, thời gian tắt rung ở cùng kiểu va chạm và đánh giá mù có đối chứng | Cần đo có lặp hoặc panel có protocol, nhiều người và giới hạn mẫu rõ ràng. Tách grip/feel khỏi damping. Không suy rộng sang lợi ích y tế |

Giữ số đo gốc cùng đơn vị, thiết bị, điều kiện, số mẫu, độ lặp, ngày thử, SKU và biến thể. Bằng chứng thực nghiệm có thể dùng COMPARABLE_BENCHMARK sau khi xác minh tương đương. Đánh giá chuyên gia có protocol, đối chứng và quan sát cụ thể có thể dùng EVIDENCE_BASED_ESTIMATE. Mô tả hãng và suy luận từ hình học chỉ hỗ trợ giải thích, không tạo band riêng. Dùng MEDIUM khi có dữ liệu trực tiếp hoặc đánh giá có đối chứng với giới hạn rõ. HIGH cần kết quả lặp đáng tin và bằng chứng đối chiếu mạnh. Tín hiệu yếu hoặc mâu thuẫn chưa giải quyết thì giữ NULL.

Chuẩn hóa đề xuất: đóng băng cohort có đủ dải đặc tính, phiên bản protocol và chiều tốt/xấu cho từng metric. Ví dụ, nếu đã hiệu chuẩn được phân vị, có thể đề nghị các ngưỡng 20/40/60/80 theo chiều thuận cho năm band, đảo chiều cho sai số placement hoặc swingweight khi dùng chúng làm proxy. Ngưỡng này là thiết kế thử, chưa phải quy tắc chấm đã duyệt. Cần backtest độ lặp, công bố cách xử lý ties và để NULL nếu khoảng sai số cắt qua ranh giới band. Không gộp dữ liệu lab khác nhau nếu chưa có mẫu cầu nối và kiểm tra tương đương, không dùng 50 để lấp thiếu.

## Feasibility theo sản phẩm

Đã kiểm tra ngày 30/11/2026. Ký hiệu **Đ** là có phép đo ứng viên, **P** là proxy hoặc đầu mối cần xác minh, **—** là chưa thấy dữ liệu đạt yêu cầu. Các ký hiệu không phải điểm hay xác nhận nguồn.

| ID / phiên bản | Power | Control | Spin | Forgiveness | Maneuverability | Comfort | Căn cứ và giới hạn |
|---|---|---|---|---|---|---|---|
| 7 Sypik Triton 5 Pro Ultimate 16 mm Sparkline | — | — | P | — | — | P | Hãng công bố thông số và mô tả thử nghiệm vật liệu/damping, thiếu dữ liệu cấp mẫu, thiết lập và nhóm chuẩn. [Sypik Sparkline](https://sypik.com/product/vot-sypik-triton-5-pro-ultimate-bac) · [Hướng dẫn hãng](https://sypik.com/blog/pickleball-equipment-guide) |
| 18 Collin Johns Scorpeus Pro V Club Green 16 mm | Đ | — | Đ | P | P | — | Lab của nhà bán lẻ có đúng chữ ký và độ dày, cần xác nhận colorway/SKU mẫu, protocol và cohort. [JustPaddles Lab](https://www.justpaddles.com/paddle-lab-data/series~chapter%2001%2Cgen%203%2Cpro%20iv%2Cpro%20v/) |
| 20 Steffi Graf Pro V Seaside Green 16 mm | Đ | — | Đ | P | P | — | Lab ghi đúng chữ ký và độ dày, cần xác nhận colorway/SKU mẫu và điều kiện thử. [JustPaddles Lab](https://www.justpaddles.com/paddle-lab-data/construction~thermoformed/grip%20size~standard/series~pro%20v/?sortBy=lab.exitVelocity+descending) |
| 21 Simone Jardim Perseus Pro V Breeze Blue 16 mm | Đ | — | Đ | P | P | — | Có mẫu lab đúng chữ ký và độ dày, cần xác nhận SKU/colorway mẫu; cùng nguồn với ID 18. [JustPaddles Lab](https://www.justpaddles.com/paddle-lab-data/series~chapter%2001%2Cgen%203%2Cpro%20iv%2Cpro%20v/) |
| 24 Perseus Pro IV 16 mm, Vietnam/Asia Colorway | P | P | P | P | P | — | Nguồn tự đo 16 mm có tốc độ bóng, RPM và mômen quán tính, nhưng chưa chứng minh cùng build/certification cho cả hai biến thể local. [Matt’s Pickleball](https://www.mattspickleball.com/blog/joola-perseus-pro-iv-review) |

JustPaddles ghi exit velocity lần lượt 40,79 / 43 / 41,39 mph và spin 1.084,86 / 1.191,95 / 1.258,61 RPM cho 18/20/21. Cột Consistency đo sự thay đổi phản hồi trên mặt vợt, phù hợp làm đầu mối Forgiveness. Các percentile hiển thị thay đổi giữa nhóm lọc, và trang công bố đơn vị swing/twist theo nhãn riêng cần làm rõ trước quy đổi. Các số gốc được ghi để truy vết, chưa dùng gán band. Ví dụ, góc/trục và pivot có thể khiến swingweight từ hai lab khác nhau đáng kể. [Giải thích đo swingweight](https://pickleballstudio.com/tutorials/what-is-swing-weight-and-why-it-matters-in-pickleball)

## Baseline và yêu cầu phê duyệt

Read-only trên luzzshop MariaDB 11.5.2 xác nhận 7/18/20/21 có sáu trục NULL, UNSCORED, coverage 0%. ID 24 có sẵn Power 90, Control 90 và Spin 70, status PARTIAL, coverage 50%, confidence MEDIUM do nguồn editorial đã VERIFIED trong hệ thống. Đây là trạng thái theo validator hiện tại. Rationale tự ghi thiếu phép đo độc lập, phương pháp và đối chiếu phiên bản. Giữ nguyên dữ liệu, đưa ba trục này vào danh sách rà soát chất lượng trước khi dùng để so sánh giữa sản phẩm.

Ưu tiên xác nhận SKU, thickness, build và mẫu cho 18/20/21, xin protocol đầy đủ, số lần lặp, sai số và cohort cố định từ lab. Sau đó hiệu chuẩn thử Power/Spin. Thu dữ liệu placement, lưới lệch tâm, pivot/đơn vị swingweight và test damping cho các trục còn lại. ID 7 cần kiểm nghiệm đúng Sparkline. ID 24 cần đối chiếu cả hai colorway và rà nguồn editorial. Không tạo JSON vì chưa có band đủ căn cứ. Không sửa source, database, điểm sẵn có hoặc phạm vi Finder.

## Phase 6D.3R — Rà soát sau khi xác minh thông số

Ngày 01/12/2026. **NO-GO cho bổ sung điểm Radar. Đề xuất giữ nguyên và chuyển sang Phase 6D.4 sau nghiệm thu.**

Đã đọc đúng **25 hồ sơ VERIFIED** và **26 nguồn gắn với các hồ sơ này** trong transaction chỉ đọc trên `luzzshop`, MariaDB 11.5.2. Tổng **150 vị trí trục**. Backend công nhận 3 trục đã lưu ở ID 24 (`JOO-010`, Sức mạnh, Kiểm soát, Tạo xoáy), coverage 50% và confidence MEDIUM. Ba trục là đánh giá editorial cũ; tài liệu đi kèm chưa đủ điều kiện làm chuẩn so sánh. **0 trục mới** có đủ bằng chứng và phương pháp quy đổi để đề xuất điểm.

| Trạng thái theo Backend | Hiện tại | Dự kiến theo đề xuất |
| --- | ---: | ---: |
| UNSCORED | 24 | 24 |
| PARTIAL | 1 | 1 |
| Radar-ready | 0 | 0 |

20 mẫu JOOLA mới xác minh có bằng chứng hãng cho thông số như trọng lượng trung bình, vật liệu, chiều dày lõi và kích thước. Các trích xuất không ghi ngân hàng dữ liệu đo hiệu suất theo protocol. Năm mẫu cũ giữ phân loại và giới hạn đã ghi ở trên. [Đối chiếu catalog sau import](phase-6d2r-specification-expansion-review.md)

Tra cứu bổ sung chỉ cho **ID 52 `JOO-300823` và ID 53 `JOO-300820`**, Scorpeus Pro IV 14/16 mm. Kết quả lập chỉ mục của JustPaddles Lab có tên mẫu và độ dày tương ứng, cùng số đo exit velocity và RPM. Phần chi tiết không truy xuất được trong lượt này. Chưa xác minh được mã mẫu hoặc colorway của đơn vị đo, điều kiện và số lần lặp, sai số hoặc cohort cố định để quy sang 10/30/50/70/90. Percentile thay đổi theo bộ lọc danh mục. Hai kết quả được giữ làm đầu mối cho Sức mạnh và Tạo xoáy. [JustPaddles Lab – Scorpeus Pro IV](https://www.justpaddles.com/paddle-lab-data/paddle%20shape~standard/series~chapter%2001%2Cpro%20iv%2Cscorpeus/)

| Trục | Số đề xuất mới | Blocker chính |
| --- | ---: | --- |
| Sức mạnh | 0 | Exit velocity là phép đo ứng viên. Thiếu xác nhận mẫu và cohort đo đã hiệu chuẩn. |
| Kiểm soát | 0 | Chưa có placement lặp và độ phân tán theo bài thử. Consistency không đo chính xác điểm rơi. |
| Tạo xoáy | 0 | RPM là phép đo ứng viên. Thiếu điều kiện bóng, va chạm, độ lặp và chuẩn quy đổi. |
| Dễ đánh | 0 | Chưa có kết quả đáp ứng lệch tâm theo lưới vị trí và độ lệch hướng. |
| Linh hoạt | 0 | Chưa xác minh đơn vị, pivot, cấu hình và sai số của chỉ số mômen quán tính. |
| Thoải mái | 0 | Chưa có dữ liệu rung/tắt rung có lặp hoặc panel có đối chứng. |

Không có payload bổ sung. Giữ nguyên NULL và ba điểm hiện có; không thay đổi tiêu chí, dữ liệu hay Recommendation Engine.
