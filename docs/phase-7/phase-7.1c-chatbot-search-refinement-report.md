# Phase 7.1C — Chatbot Search Refinement

**PASS** · 02/12/2026. Truy vấn “Tìm vợt Scorpeus Pro IV” trả đúng hai mẫu vợt trên catalog local có 134 sản phẩm đang bán.

## Nguyên nhân và cách xử lý

Trước đây, Chatbot chỉ cần một token khớp rồi lấy năm dòng đầu theo thứ tự snapshot. Vì vậy, áo có từ “Pro” có thể chiếm hết chỗ trước khi vợt đúng model được xét.

Catalog API và Chatbot hiện dùng chung hàm chuẩn hóa, tách và loại trùng token, nhóm từ phổ biến và trọng số ưu tiên. Chatbot lọc sản phẩm ngừng bán, danh mục được chỉ định, giá và tồn kho trước khi xếp hạng. SKU hoặc tên khớp chính xác có ưu tiên cao nhất, sau đó là khớp cụm từ và số token khớp. Khi có token cụ thể, kết quả khớp theo token phải chứa đủ các token đó. Tối đa năm thẻ được lấy sau khi sắp xếp, với ID giảm dần để phân định đồng điểm.

Catalog API tiếp tục dùng SQL và collation MariaDB. Chatbot áp dụng cùng quy tắc trên snapshot hiện tại để giữ giá, ảnh, liên kết và tổng tồn các biến thể đang hoạt động. Các từ chỉ loại hàng ở đầu cụm tìm kiếm được ánh xạ sang slug danh mục. Dải giá và yêu cầu còn hàng được tách khỏi từ khóa, nên số trong tên model hoặc SKU vẫn tham gia tìm kiếm. Truy vấn chỉ gồm model hoặc SKU có thể được nhận diện deterministic khi khớp catalog. Với từ khóa không khớp hoặc danh mục mâu thuẫn, Chatbot dùng phản hồi làm rõ hiện có.

## Kết quả trên dữ liệu local

| Thứ tự | Sản phẩm | ID | Giá | Tồn |
|---:|---|---:|---:|---:|
| 1 | JOOLA Scorpeus Pro IV 16mm Pickleball Paddle | 53 | 2.232.000đ | 28 |
| 2 | JOOLA Scorpeus Pro IV 14mm Pickleball Paddle | 52 | 1.978.900đ | 29 |

API Chatbot trả hai link chi tiết theo slug. Bản không dấu trả cùng thứ tự. Catalog API cùng truy vấn trả cùng hai ID. “Scorpeus” độc lập trả năm thẻ có tên khớp trên catalog, SKU `JOO-300823` trả ID 52 và câu hỏi còn hàng tiếp theo trong cùng session đọc tồn của ID 52. “Tìm áo Scorpeus Pro IV” trả `CLARIFICATION_REQUIRED` và mảng rỗng. Truy vấn áo Pro, giày Asics và phụ kiện Kamito trả đúng nhóm. Dải giá 1–4 triệu kết hợp còn hàng chỉ trả giày Asics thỏa điều kiện. HTTP smoke dùng catalog thật chỉ đọc, session trong bộ nhớ và provider tắt.

## Kiểm thử và phạm vi

- **46/46 targeted tests PASS** từ Chatbot unit/API/quality và Catalog query. Fixture phủ thứ hạng khi nhiều áo có token “Pro”, SKU, giá, tồn bằng 0, sản phẩm disabled, danh mục mâu thuẫn, session hỏi tiếp và các intent hiện có.
- `node --check` và `git diff --check` đạt. Backend chưa có script lint. Dùng lại build và browser UAT của Phase 7.1B vì thay đổi nằm trong Backend và giữ contract phản hồi.
- Tìm kiếm vẫn dựa trên token chuỗi con, chưa có sửa lỗi chính tả. Danh mục và dải giá dùng mẫu câu xác định. Câu nhập nhiều loại hàng hoặc cách diễn đạt ngoài các mẫu có thể cần làm rõ. Chatbot bỏ dấu bằng chuẩn hóa JS, còn Catalog dùng collation SQL, nên thứ tự đồng điểm và một số ký tự ngoài bộ tiếng Việt đã thử có thể khác.

Tệp triển khai và kiểm thử:

- `Backend/services/catalogSearchTerms.js`
- `Backend/services/catalogQuery.js`
- `Backend/services/chatbotCatalogService.js`
- `Backend/services/chatbotIntentRouter.js`
- `Backend/services/chatbotService.js`
- `Backend/test/chatbot.unit.test.js`
- `docs/phase-7/phase-7.1c-chatbot-search-refinement-report.md`

Dừng chờ nghiệm thu trước Phase 7.1D — Foundation Git Checkpoint.
