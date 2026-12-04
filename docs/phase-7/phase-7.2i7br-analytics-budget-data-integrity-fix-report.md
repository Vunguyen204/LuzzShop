# Phase 7.2I.7B.R — Sửa mẫu số phân bố ngân sách

**Kết luận I.7B.R và toàn nhóm I.7B: PASS.** Sai lệch được nêu trong báo cáo I.7B đã được xử lý và xác minh bằng fixture qua service Backend và giao diện.

## Nguyên nhân và thay đổi

Repository chọn lượt theo thời điểm bắt đầu trong khoảng ngày và nguồn đang lọc. Mỗi nhóm nhu cầu có mẫu số riêng theo số lượt có giá trị cho nhóm đó. Năm nhóm còn lại đã bỏ qua `NULL`. Riêng `budgetBand()` chuyển giá trị qua `Number()`, nên `NULL` thành `0` và bị tính vào “Dưới 2 triệu”.

Backend nay bỏ qua giá trị thiếu trước khi chuyển kiểu. Số 0 thực tế đã lưu vẫn thuộc “Dưới 2 triệu” theo quy tắc thống kê hiện hành. Giới hạn nhập ngân sách mới của Finder vẫn được giữ. Các mốc 2, 4 và 6 triệu giữ nguyên. Frontend cập nhật chú thích và tiếp tục lấy tổng các nhóm ngân sách API trả về làm mẫu số. Khi toàn bộ ngân sách đều thiếu, API trả mảng rỗng, giao diện hiện 0 lượt và trạng thái chưa có dữ liệu.

Các tệp thay đổi gồm `Backend/services/recommendationAnalyticsService.js`, `Backend/test/recommendationAnalytics.unit.test.js` và `index.jsx`, `style.scss` của trang Admin Recommendation Analytics. KPI, CTR, sự kiện, deduplication, thuật toán tư vấn và API contract giữ nguyên. Không cần migration hay cập nhật dữ liệu lịch sử.

## Bằng chứng

| Kiểm tra | Kết quả |
| --- | --- |
| Mẫu số | Fixture có 11 lượt bắt đầu, trong đó 5 lượt hoàn tất có ngân sách và 6 lượt có `NULL`. Mẫu số theo logic cũ là 11. Sau sửa, API và Chrome hiển thị 5. Nhóm “Dưới 2 triệu” giảm từ 8 xuống 2 lượt. |
| Ranh giới | Fixture dùng 0, 1.999.999, 2.000.000, 4.000.000 và 6.000.000 VND. Bốn nhóm lần lượt là 2, 1, 1 và 1 lượt, tương ứng 40%, 20%, 20% và 20% trên giao diện. |
| Bộ lọc và dữ liệu thiếu | Chrome gọi service Backend qua HTTP với repository fixture. Lọc Finder cho 5 giá trị ngân sách. Lọc Chatbot cho 6 lượt bắt đầu nhưng không có ngân sách, UI hiện 0 lượt. Chọn ngày ngoài fixture cho 0 lượt bắt đầu. |
| Chỉ số khác | So sánh cùng tập lượt trước và sau khi bỏ toàn bộ ngân sách trong fixture cho kết quả giống nhau đối với KPI, tỷ lệ, chuỗi ngày, sản phẩm, CTR và năm nhóm còn lại. Kiểm thử deduplication hiện có đạt. |
| Kiểm tra kỹ thuật | 8/8 targeted Backend tests, 8/8 targeted Frontend tests, ESLint, frontend build và `git diff --check` đều đạt. |

Các số 11 và 5 trong báo cáo là dữ liệu fixture, chưa đối chiếu với lượt tư vấn thực tế. Kiểm thử cô lập không mở kết nối cơ sở dữ liệu.
