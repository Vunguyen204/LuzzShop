# Phase 7.2H.2 — Questionnaire & Review Experience

## Thay đổi

- Giữ sidebar tiến trình và Question Card trên desktop. Tại 768px và 390px, tiến trình thu gọn còn nhãn, thanh tiến độ và sáu chỉ báo. Bước hiện tại có aria-current, bước hoàn thành có dấu check, bước chưa thực hiện giữ số thứ tự.
- Option Card dùng radio native, nền mint và viền Forest khi chọn, viền focus riêng khi dùng bàn phím. Các thẻ trên cùng hàng có chiều cao bằng nhau. Mô tả, nhãn ngân sách và các nút điều hướng dùng typography, spacing và màu Premium Forest.
- Review giữ sáu thẻ, hai cột desktop/tablet và một cột mobile. Nút Sửa có nhãn theo câu hỏi. Khi chuyển bước, focus vào tiêu đề và cuộn khi cần để tránh Sticky Header.
- CTA giữ nguyên payload và luồng gửi hiện có. Khóa thao tác ngay khi request bắt đầu, vô hiệu nút Sửa và Quay lại trong lúc chờ. Khi lỗi, giữ đáp án và cho thử lại với cùng khóa idempotency nếu payload không đổi.
- Tiếp tục dùng sáu câu hỏi, enum, validation và hai giá trị mặc định trung tính sẵn có (NONE và NO_PREFERENCE). Chọn đáp án không tự chuyển bước. Luồng Sửa quay về câu đã chọn và dùng Tiếp tục qua các bước còn lại để trở về Review.

## Kiểm tra nghiệm thu

| Hạng mục | Kết quả |
| --- | --- |
| Chrome 390px, 768px, 1440px | Không tràn ngang. Tiêu đề Review hiện dưới Sticky Header khi chuyển bước từ vị trí đã cuộn. Sidebar và Review đổi số cột đúng breakpoint. |
| Questionnaire và bàn phím | Tab, Space và phím mũi tên chọn radio với focus rõ. Tiếp tục bắt đầu ở trạng thái disabled trước khi chọn, bật sau khi chọn. Quay lại giữ đáp án. Ngân sách rỗng và vượt giới hạn giữ Tiếp tục disabled. |
| Review | Hiển thị đủ sáu lựa chọn ở cả ba viewport. Sửa cảm giác trọng lượng giữ nguyên năm lựa chọn còn lại, gồm ngân sách. |
| Request và lỗi | Hai click liên tiếp tạo một POST tại mỗi viewport. Request gồm đúng sáu trường answers, ngân sách là số, top_k và hai ID tracking. Mock 503 hiển thị lỗi, giữ đủ đáp án. Thử lại gửi một request với cùng Idempotency-Key. |
| Kỹ thuật | ESLint các JSX sửa, 9 targeted tests Finder/Analytics, frontend build và git diff --check đạt. |

Chrome dùng API fixture loopback. Kiểm tra dừng ở lỗi và retry của Review. Nghiệm thu kết quả tư vấn thuộc phase sau. Không ghi database chính.

## Tệp sửa và ảnh nghiệm thu

- Frontend/src/pages/paddleFinderPage/index.jsx
- Frontend/src/pages/paddleFinderPage/style.scss
- Frontend/src/components/paddleFinderQuestion/index.jsx
- Frontend/src/components/paddleFinderQuestion/style.scss

Bốn ảnh tại outputs/phase-7.2h2/ gồm questionnaire-desktop.webp, questionnaire-mobile.webp, review-desktop.webp và review-mobile.webp.

**PASS trong phạm vi H.2.**
