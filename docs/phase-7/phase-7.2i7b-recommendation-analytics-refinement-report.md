# Phase 7.2I.7B — Recommendation Analytics Refinement

**Kết luận: CONDITIONAL PASS.** Giao diện đạt kiểm thử với fixture HTTP. Mẫu số ngân sách vẫn có sai lệch trong Backend.

## Thay đổi

- Bộ lọc Premium Forest có mốc 7, 30 và 90 ngày, khoảng ngày tùy chỉnh, nguồn và nút đặt lại về 30 ngày với tất cả nguồn. Giới hạn 366 ngày theo API, dùng múi giờ Việt Nam và mốc kết thúc loại trừ. Dữ liệu trên màn hình gắn với truy vấn đã áp dụng. Khi đổi truy vấn, yêu cầu cũ được hủy và dữ liệu cũ được ẩn.
- Giữ năm KPI, công thức và chú thích. Biểu đồ xu hướng có ba chuỗi, trục số, đường lưới và phần xem số liệu theo ngày bằng chuột, bàn phím hoặc danh sách chọn ngày. Giảm mật độ nhãn và vẫn giữ mọi điểm dữ liệu, kể cả ngày có số lượt bằng 0. Doughnut nguồn hiển thị tổng, số lượt và tỷ lệ.
- Sáu nhóm nhu cầu có biểu đồ thanh và mẫu số theo nhóm. Bảng sản phẩm lọc theo tên, sắp xếp theo đề xuất, nhấp hoặc CTR và phân trang 10 dòng trên dữ liệu API. Chế độ mặc định giữ thứ tự API. CTR được trình bày theo lượt nhấp trên số lần xuất hiện.

## Mẫu số phân bố nhu cầu

`Backend/repositories/recommendationAnalyticsRepository.js` chọn lượt theo ngày **bắt đầu** và nguồn, gồm cả lượt chưa hoàn tất. `Backend/services/recommendationAnalyticsService.js` bỏ qua giá trị `NULL` cho trình độ, lối chơi, nền tảng thể thao, ưu tiên chính và trọng lượng. Mẫu số của mỗi nhóm là tổng lượt có câu trả lời cho chính tiêu chí đó.

Với ngân sách, `budgetBand()` gọi `Number(value)`. Trong JavaScript, `Number(null)` trả về `0`, khiến lượt thiếu ngân sách bị gom vào “Dưới 2 triệu” và làm tăng cả số lượt của nhóm này lẫn mẫu số. Cơ chế này giải thích kiểu chênh lệch 5 và 11 được báo. Các con số đó được tái hiện bằng fixture, chưa được đối chiếu trực tiếp với dữ liệu thật. Giao diện giữ nguyên số API và ghi chú cách tính hiện hành. Đề xuất xử lý riêng ở Backend bằng cách loại `NULL` trước khi phân nhóm và kiểm thử hồi quy với lượt chưa có ngân sách. Không cần đổi công thức KPI để sửa chỗ này.

## Kiểm thử

| Hạng mục | Kết quả |
| --- | --- |
| Chrome và responsive | Đạt tại 390, 768, 1440 và 1920 px. Không tràn ngang cấp trang. Bảng cuộn trong vùng riêng ở 390 px. |
| Bộ lọc và trạng thái | Kiểm tra mốc 7/30/90 ngày, khoảng tùy chỉnh 366 ngày, cả hai nguồn, đặt lại và từ chối ngày đảo ngược. Fixture chậm và 503 xác nhận UI ẩn kết quả cũ. Thử lại đúng phạm vi và hiển thị riêng trạng thái rỗng. |
| Biểu đồ và KPI | Giá trị mẫu 11, 4, 45,5%, 20%, 50% khớp response. Chuỗi 366 ngày có đủ 366 điểm và 9 nhãn tại 1440 px, vùng vẽ rộng 798 px và không cuộn ngang. Đã chọn ngày có ba giá trị 0 bằng bàn phím và danh sách chọn trên mobile. Doughnut đúng cho hai nguồn, từng nguồn riêng và dữ liệu rỗng. |
| Bảng sản phẩm | Fixture 23 sản phẩm. Trang 2 chứa dòng 11–20. Tìm tên, sắp xếp CTR và reset trang đúng. Targeted test bổ sung kiểm tra cả lượt đề xuất và lượt nhấp. |
| Request | 11 GET analytics trong toàn bộ phiên smoke và chụp ảnh, gồm một GET khi mở trang và một GET cho mỗi truy vấn khác hoặc lần thử lại. Áp dụng lặp, khoảng ngày sai, đổi ngày đang xem, tìm kiếm, sắp xếp và chuyển trang sản phẩm không phát sinh GET analytics. Không có request theo từng sản phẩm. |
| Kỹ thuật | 15/15 targeted tests, ESLint, frontend build và `git diff --check` đạt. Backend unit test dùng repository giả. Module DB có log từ chối kết nối khi nạp, không thực hiện truy vấn trên cơ sở dữ liệu chính. |

Thay đổi trong `Frontend/src/pages/adminRecommendationAnalyticsPage/` và hai bài kiểm thử `Frontend/test/adminRecommendationAnalytics.test.js`, `Frontend/test/recommendationAnalytics.test.js`. Không thêm dependency. Giữ nguyên Backend, API, analytics events, thuật toán tư vấn và cơ sở dữ liệu.

## Ảnh nghiệm thu

- [Desktop](../../outputs/phase-7.2i7b/analytics-desktop.webp)
- [Tablet](../../outputs/phase-7.2i7b/analytics-tablet.webp)
- [Mobile](../../outputs/phase-7.2i7b/analytics-mobile.webp)
- [Biểu đồ 90 ngày](../../outputs/phase-7.2i7b/analytics-90-days.webp)
