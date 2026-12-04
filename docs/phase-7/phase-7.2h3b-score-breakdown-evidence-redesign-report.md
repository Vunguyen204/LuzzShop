# Phase 7.2H.3B — Score Breakdown & Evidence Redesign

## Thay đổi

- Accordion Results có hai khối mint cho dữ liệu dùng để so sánh và thông số có nguồn đối chiếu. Độ phủ chấm điểm API dạng tỷ lệ được hiển thị dưới dạng phần trăm. Độ phủ minh chứng giữ giá trị phần trăm API. Trường thiếu ghi Chưa có dữ liệu.
- Mỗi tiêu chí API hiển thị tên, giá trị và đơn vị nếu có, trọng số gốc và điểm thành phần. Thanh xanh dùng trực tiếp điểm Backend. Giá trị 0 giữ nguyên. Tiêu chí chưa đánh giá giữ thông báo thiếu dữ liệu và không có thanh điểm.
- Nguồn minh chứng hiển thị tiêu đề, trạng thái xác minh và trường được minh chứng nếu response có dữ liệu. Giữ đủ các nguồn Backend trả về. Liên kết HTTP(S) hợp lệ mở tab mới với noopener noreferrer. Tham chiếu dạng văn bản vẫn hiện tên nguồn.
- Giữ cảnh báo về thông số nâng cao chưa có dữ liệu. Giao diện mới chỉ áp dụng cho Results. Accordion native và khung ảnh vuông từ H.3A tiếp tục được sử dụng.

## Kiểm thử

- Chrome 390px, 768px và 1440px với fixture HTTP. Đạt kiểm tra điểm 90/75/0, số đo 0 mm, giá trị thiếu, độ phủ 100%, 82,55%, 80%, 0% và thiếu. Các trường và đơn vị khớp fixture.
- Nguồn đơn, nhiều nguồn, tên dài và metadata hiển thị đúng, không tràn ngang. Bấm Mở nguồn mở đúng tab fixture và window.opener bằng null.
- Chuột và Enter mở/đóng accordion. Chrome accessibility tree công bố trạng thái expanded khi mở. Focus indicator rõ và chiều cao ảnh giữ nguyên tại ba viewport.
- Số request API và sự kiện analytics giữ nguyên trong các lần mở/đóng. Kiểm thử nguồn chỉ điều hướng sau thao tác Mở nguồn. Không ghi database chính.
- ESLint các JSX sửa, 9 targeted tests Finder/Analytics, frontend build và git diff --check đạt.

## Tệp thay đổi và ảnh

- Frontend/src/components/paddleRecommendationCard/ScoreEvidence.jsx
- Frontend/src/components/paddleRecommendationCard/index.jsx
- Frontend/src/components/paddleRecommendationCard/style.scss

Ba ảnh tại outputs/phase-7.2h3b/ gồm score-evidence-desktop.webp, score-evidence-tablet.webp và score-evidence-mobile.webp.

**PASS trong phạm vi H.3B.** Chrome dùng fixture để kiểm tra cách hiển thị dữ liệu, nguồn và hành vi accordion. Không kiểm tra lại thuật toán hoặc xác minh nội dung nguồn ngoài hệ thống.
