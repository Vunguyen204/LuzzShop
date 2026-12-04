# Phase 7.2H.4B — Advisor Response Readability

## Thay đổi

Renderer cũ nối claim.text thành đoạn dài, nên lặp tên sản phẩm và lộ mã tiêu chí. Renderer mới nhóm claim đã duyệt theo sản phẩm, trình bày từng dữ kiện hoặc điểm trên một dòng và giữ nguyên ID tham chiếu. Bốn nhãn tiêu chí khớp Score Breakdown. Điều chỉnh cách diễn đạt cho lý do, đối chiếu, dữ kiện, lựa chọn khảo sát, thiếu dữ liệu, từ chối và fallback.

Giữ điểm, giá trị, đơn vị, thứ hạng, Claim ID, allowlist, xác thực và context fingerprint. So sánh dùng các claim đã chọn, không tuyên bố sản phẩm đồng điểm vượt trội. Trường hợp một gợi ý có thông báo chưa có sản phẩm thứ hai để đối chiếu. Frontend H.4A đã hiển thị xuống dòng đúng nên không cần sửa.

## Ba ví dụ trước và sau

| Trường hợp | Trước | Sau |
| --- | --- | --- |
| Giải thích đề xuất | “Vợt Pickleball mẫu đạt 40/100 ở tiêu chí length_fit theo rule của Recommendation Engine. Vợt Pickleball mẫu đạt 70/100 ở tiêu chí handle_fit…” | Một tiêu đề “Vợt Pickleball mẫu”, tiếp theo là “Chiều dài tổng thể — 40/100” và “Chiều dài cán — 70/100” trên hai dòng. Cuối câu trả lời có giải thích điểm chỉ dùng tham khảo. |
| So sánh khi chỉ có một kết quả | Hiển thị câu điểm của sản phẩm hiện có mà thiếu giải thích vì sao không có đối chiếu. | “Hiện chỉ có một gợi ý nên chưa có sản phẩm thứ hai để đối chiếu.” Sau đó là tiêu chí đã có dữ liệu của sản phẩm. |
| Câu hỏi mơ hồ | “Giải thích nâng cao đang tạm thời không khả dụng…” | “Bạn muốn hiểu lý do đề xuất, so sánh các gợi ý hay xem dữ liệu còn thiếu? Hãy nêu rõ điều bạn muốn biết để mình có thể giải thích.” |

## Kiểm tra

- 21 targeted tests Advisor unit/API đạt. Bao phủ tên tiêu chí, điểm và dữ kiện bằng 0, thiếu nguồn, một/nhiều sản phẩm, đồng điểm, giải thích lựa chọn, từ chối thay đổi thứ hạng, fallback, claim validation và context mismatch 409.
- Chrome 390px và 1440px chạy Finder và Advisor Backend thật qua loopback với catalog fixture và SQL bị chặn. Provider ở chế độ none. Phản hồi DETERMINISTIC có bốn claim, tên sản phẩm xuất hiện một lần và xuống dòng đúng. Câu hỏi mơ hồ trả TEMPLATE_FALLBACK hợp lệ. Không tràn ngang, không gọi AI provider hoặc ghi database chính.
- ESLint với các rule tĩnh áp dụng trực tiếp, kiểm tra cú pháp Node và git diff --check đạt. Không thay đổi Frontend nên không chạy lại build.

## Tệp và ảnh

- Backend/services/paddleAdvisorClaimCatalog.js
- Backend/services/paddleAdvisorResponseRenderer.js
- Backend/services/paddleAdvisorFallbackService.js
- Backend/test/paddleAdvisor.unit.test.js

Ảnh tại outputs/phase-7.2h4b/ gồm advisor-response-desktop.webp và advisor-response-mobile.webp.

**PASS trong phạm vi H.4B.** Câu trả lời vẫn giới hạn trong các claim do luồng hiện có chọn và xác thực. Kiểm tra sử dụng catalog fixture, không đánh giá chất lượng dữ liệu catalog thật.
