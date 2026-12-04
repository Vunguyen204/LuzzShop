# Phase 7.2I.7C — Nghiệm thu Paddle Finder Administration

**Kết luận I.7C và toàn nhóm I.7: PASS.**

## Đối chiếu dữ liệu thực tế

Đối chiếu trên database chính được cấu hình cho Backend local, trong transaction `READ ONLY`. Harness chỉ mở các route GET dùng controller, service và repository hiện hành. Chrome dùng danh tính Admin kiểm thử để vào giao diện. Kiểm tra này sử dụng dữ liệu thật và không kiểm thử lại middleware xác thực production.

| Hạng mục | Kết quả |
| --- | --- |
| Sản phẩm vợt | SQL đếm được 64 vợt, gồm 14 chưa có hồ sơ, 25 bản nháp và 25 đã xác minh. Danh sách API và KPI trên giao diện khớp các số này. |
| Điều kiện tư vấn | API tính từ dữ liệu thật được 25 vợt đủ điều kiện và 25 Finder-ready, khớp hai KPI trên giao diện. Hai chỉ số được tính theo nghiệp vụ hiện hành từ hồ sơ, nguồn và dữ liệu sản phẩm. |
| Radar | API trả 63 hồ sơ/sản phẩm ở trạng thái `UNSCORED` và 1 ở trạng thái `PARTIAL`. Hồ sơ partial hiển thị 3/6 trục và đúng 3 điểm trên biểu đồ. Hồ sơ này vẫn đã xác minh kỹ thuật, đủ điều kiện tư vấn và Finder-ready. |
| Ngân sách, 05/11–04/12/2026 theo giờ Việt Nam | Với tất cả nguồn và riêng Paddle Finder, SQL đếm 11 lượt bắt đầu, 5 lượt hoàn tất có ngân sách và 6 lượt `NULL`. API và giao diện cùng tính **5** lượt trong nhóm ngân sách. Các nhóm dưới 2 triệu, 2–dưới 4 triệu, 4–dưới 6 triệu và từ 6 triệu lần lượt có 0, 1, 2 và 2 lượt. Giao diện hiển thị 20%, 40%, 40% cho ba nhóm có dữ liệu. Với riêng Chatbot, SQL và API trả 0 lượt, giao diện hiển thị trạng thái chưa có dữ liệu. |

## Kiểm tra tích hợp mới

- Tìm theo SKU và tên sản phẩm đều trả đúng một kết quả đại diện. Lọc Joola và Đã xác minh cho 24 hồ sơ. Trang 2 hiển thị mục 21–24, giữ đúng bộ lọc sau khi mở hồ sơ, quay lại và reload.
- Chrome kiểm tra sidebar active, breadcrumb và Back/Forward giữa Thông số vợt và Thống kê tư vấn. Phím mũi tên chuyển tab chi tiết. Modal nguồn đặt focus bên trong, đóng được và trả focus về nút mở.
- Kiểm tra Chrome ở 390, 768, 1440 và 1920 px. Form kỹ thuật lần lượt có 1 cột, 2 cột và 3 cột ở mobile, tablet và desktop. Bảng thông số cuộn trong vùng riêng. Modal mobile nằm trong viewport và nút lưu truy cập được. Biểu đồ và tooltip hoạt động ở các viewport, không có tràn ngang cấp trang. Biểu đồ 90 ngày tại 1920 px có chiều rộng vùng cuộn bằng chiều rộng vùng hiển thị.

## Bằng chứng tái sử dụng

- **I.7A:** hồ sơ chưa nhập, bản nháp và đã xác minh, lưu số thập phân và `NULL`, cảnh báo chưa lưu, chặn gửi lặp và giữ dữ liệu khi API lỗi. Các thao tác thêm, sửa, xác minh, từ chối, xóa nguồn dùng fixture HTTP và được tái sử dụng.
- **I.7B:** mốc nhanh, ngày tùy chỉnh, nguồn, KPI, xu hướng, Doughnut, phân bố, bảng sản phẩm, loading, rỗng, lỗi, thử lại và kiểm tra request theo sản phẩm. Trường hợp nhiều sản phẩm, nguồn đơn và phản hồi chậm được kiểm tra trước bằng fixture.
- **I.7B.R:** kiểm thử ranh giới ngân sách, giá trị 0 đã lưu, toàn bộ ngân sách thiếu và bảo toàn KPI, CTR, sự kiện, deduplication. Phase này bổ sung đối chiếu ngân sách với dữ liệu thật.

Không phát hiện lỗi mới trong phạm vi nghiệm thu. Không thay đổi source hoặc ghi database. Tái sử dụng targeted tests, ESLint và build đã đạt. `git diff --check` đạt.

## Ảnh nghiệm thu

- [Thống kê tư vấn desktop](../../outputs/phase-7.2i7c/analytics-desktop.webp)
- [Danh sách hồ sơ ở trang 2](../../outputs/phase-7.2i7c/spec-list-desktop.webp)
- [Modal nguồn kiểm chứng mobile](../../outputs/phase-7.2i7c/spec-source-modal-mobile.webp)
