# Phase 7.2H.3A — Recommendation Result Card Redesign

## Thay đổi

- Results dùng header, nút điều hướng và khoảng cách Premium Forest. Giữ tiêu đề theo số kết quả, giải thích điểm không phải xác suất và đủ sáu lựa chọn với chip tự xuống dòng.
- Thẻ Results dùng nhãn Gợi ý ngang, ảnh vuông căn trên và ProductImage fallback. Điểm dùng giá trị API theo dạng 90/100, giữ nhãn mức phù hợp và thông báo khi điểm liền kề bằng nhau. Trên mobile, điểm nằm ngay dưới ảnh và tên dài có hàng riêng.
- Giá, tồn kho và nhãn xác minh dựa trên response. Tách lý do khỏi phần cân nhắc nền vàng và hiển thị đầy đủ giới hạn Backend trả về. Giữ nội dung phân tích bên trong accordion cho H.3B.
- Empty State giữ CTA riêng cho INSUFFICIENT_PREFERENCES và NO_CANDIDATE. Tái sử dụng loading, lỗi và retry đã nghiệm thu trong H.2. Biến thể giao diện thẻ chỉ được bật ở Results. Thẻ dùng chung của History giữ mặc định.

## Kiểm tra

| Hạng mục | Kết quả |
| --- | --- |
| Chrome 390px, 768px, 1440px | Một và nhiều kết quả hiển thị đúng. Sáu chip đủ nội dung, không tràn ngang. |
| Đối chiếu response | Thứ tự 1–3 và điểm 90/90/86 giữ nguyên. Hai điểm 90 có thông báo tương đương. Tên dài, giá, tồn kho, lý do, cân nhắc và giới hạn khớp fixture. |
| Ảnh và accordion | Hiển thị fallback cho ảnh thiếu và ảnh 404. Ảnh desktop giữ 300 × 300px trước, trong và sau khi mở. Tablet giữ 180 × 180px khi mở. Mobile giữ tỷ lệ vuông khi mở/đóng bằng Enter. |
| Điều hướng | Chỉnh lựa chọn trở về Review với đủ sáu đáp án. Khảo sát lại về câu 1 theo luồng hiện có. Xem sản phẩm mở đúng Product Detail và phát một sự kiện click cho sản phẩm đã chọn. |
| Loading, lỗi và empty | Nhấp lặp chỉ tạo một request, lỗi 503 hiển thị retry và lần thử lại dùng cùng Idempotency-Key. Hai mã empty có đúng tiêu đề, thông báo và CTA. |
| Request theo thẻ | Lưới không gọi API chi tiết sản phẩm. Chỉ ghi nhận một GET chi tiết khi mở Product Detail. |
| Kỹ thuật | ESLint các JSX sửa, 9 targeted tests Finder/Analytics, frontend build và git diff --check đạt. |

Chrome dùng fixture HTTP loopback, gồm ảnh sản phẩm sẵn có và một ảnh cố ý trả 404. Không ghi database, gọi AI provider hoặc kiểm tra thuật toán bằng dữ liệu thật trong phase này.

## Tệp và ảnh nghiệm thu

- Frontend/src/pages/paddleFinderPage/index.jsx
- Frontend/src/pages/paddleFinderPage/style.scss
- Frontend/src/components/paddleRecommendationCard/index.jsx
- Frontend/src/components/paddleRecommendationCard/style.scss

Bốn ảnh tại outputs/phase-7.2h3a/ gồm results-desktop.webp, results-tablet-expanded.webp, results-mobile.webp và results-empty.webp.

**PASS trong phạm vi H.3A.** Score Breakdown & Evidence tiếp tục ở H.3B.
