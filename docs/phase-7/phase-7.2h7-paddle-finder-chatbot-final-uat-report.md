# Phase 7.2H.7 — Responsive & Final UAT

**Kết luận toàn Phase 7.2H sau H.7R: PASS.** H.7 đã bổ sung bằng chứng cho H.6 và điều kiện hiển thị Chatbot chuyển từ G.5. H.7R xác minh đủ ba ca tích hợp còn thiếu.

## Lỗi đã xác nhận và sửa

- Breadcrumb chi tiết lịch sử ở 390px từng xuống 3–4 dòng trong từng mục, vượt chiều cao cố định. CSS riêng của History cho phép cả mục xuống dòng. Kiểm tra lại được hai hàng, mỗi mục một dòng, tổng chiều cao 56px, không tràn ngang.
- Chip lịch sử có dấu hai chấm giữa nhãn và giá trị. Tồn kho có nhãn và màu riêng cho còn hàng, hết hàng và ngừng bán. Trạng thái thiếu dữ liệu dùng màu trung tính.
- “Chưa có menu” trong ảnh H.6 xuất phát từ fixture trả danh sách rỗng. Cùng Header hiển thị menu khi `/api/menus/active` trả các mục mẫu hợp lệ. Giữ nguyên source Header.
- Ở 390px, sau khi cuộn History, hit test tại tâm liên kết sản phẩm, nút mở Chatbot và Back to Top đều trúng đúng phần tử. Kết quả này áp dụng cho trạng thái Chatbot thu về launcher.

## Integrated UAT

| Phạm vi | Bằng chứng H.7 | Bằng chứng tái sử dụng |
| --- | --- | --- |
| Finder | Chrome 390px từ Landing qua sáu câu và Review đến Results qua controller/engine thật. Hai kết quả mẫu lần lượt đạt 82/100 và 70/100. Kiểm tra hiển thị tại 1440px và liên kết vào History. | H.1–H.3B bao phủ sửa lựa chọn, loading, retry, hai trạng thái empty, Product Detail, Score Breakdown và Evidence. |
| Advisor | Chrome 1440px với Backend thật ở provider=none. Chip “Vì sao cây đầu tiên phù hợp?” trả bốn tiêu chí tiếng Việt và điểm thành phần, không lộ identifier nội bộ. Điểm và thứ tự Results giữ nguyên khi trả lời. | H.4A bao phủ nhập tay, retry, CONTEXT_CHANGED và CTA làm mới. H.4B bao phủ nội dung deterministic và fallback. |
| Chatbot | Chrome xác minh mở, thu nhỏ, giữ trạng thái thu nhỏ từ Homepage sang Finder trong cùng tài liệu, mở lại, reset giao diện và đóng. | H.5A bao phủ Product Card, liên kết sản phẩm và retry. H.5B xác minh Backend deterministic cho tin ngắn, tra model/giá/tồn và gọi Finder đúng một lần khi đủ sáu tiêu chí. |
| History | Chrome từ Account Center và từ Finder Results vào lịch sử. Back/Forward khôi phục danh sách và chi tiết. Fixture trễ 850 ms hiển thị loading. HTTP 500 cho lưu, bỏ lưu và xóa giữ snapshot 84/100 cùng trạng thái lưu trước thao tác. Sản phẩm ngừng bán giữ gợi ý cũ và không có CTA chi tiết. | H.6 bao phủ bộ lọc, phân trang, reload, thao tác thành công, hủy xóa và tư vấn lại. Phase 6B cung cấp bằng chứng về quyền sở hữu và snapshot bất biến trên clone. |

## Điều kiện H.6 và G.5

- **H.6:** Đã bổ sung bằng chứng cho điều hướng từ Account Center/Finder, Back/Forward, phản hồi chậm, ba lỗi ghi và kiểm tra hit target của launcher, Back to Top và CTA đại diện trên mobile.
- **G.5:** Đã xác minh launcher hiện trên Homepage, Catalog, Product Detail, Paddle Finder và Profile. Login, Register, Checkout và Admin không có launcher. Admin được kiểm tra trên layout quản trị với phiên Admin giả lập. Điều hướng nội bộ Homepage → Finder giữ trạng thái thu nhỏ. Kết quả Cart/Wishlist trên Backend cô lập tiếp tục dùng bằng chứng G.5.

## Môi trường và giới hạn

- Chrome tại 390, 768, 1440 và 1920px, phân bổ theo luồng. Finder và Advisor chạy controller, validation và service thật qua loopback. Catalog lấy từ fixture đã xác minh, SQL bị chặn. Analytics và lưu tự động được cách ly bằng stub để thử chuyển trang. History và các API hiển thị storefront dùng fixture HTTP. Dữ liệu ảnh là dữ liệu mẫu.
- Fixture trang chủ ban đầu trả sai shape cho best-sellers và gây lỗi JavaScript. Khi cấp đúng envelope phân trang thì Homepage hiển thị và launcher hoạt động. Product Detail chỉ có shell với fixture hiện tại, chưa xác minh dữ liệu chi tiết trong lượt chạy này.
- H.7R hoàn tất ba ca tích hợp dưới đây. Kiểm tra vị trí các thành phần nổi dùng bằng chứng H.5A và hit test launcher ở H.7.
- Không đổi feature flag local, schema, API contract, dữ liệu hay thuật toán. Không gọi Ollama hoặc cloud AI. Không ghi database chính.

## Kiểm tra kỹ thuật và tệp

- Targeted test `historyAttempt.test.js` 1/1, ESLint cho JSX đã sửa, frontend build và `git diff --check` đều đạt.
- Source sửa: `Frontend/src/pages/recommendationHistoryPage/index.jsx` và `Frontend/src/pages/recommendationHistoryPage/style.scss`.
- Hai ảnh mới tại `outputs/phase-7.2h7/`: `history-mobile-breadcrumb.webp` và `history-stock-mobile.webp`.

## H.7R — Final Acceptance Closure

Chrome desktop 1440 × 960. Tái dựng harness loopback của H.7 với catalog trong bộ nhớ. Ba ca dùng controller và service thật của Chatbot, Finder và Advisor. Endpoint Product Detail dùng fixture HTTP từ cùng catalog. Advisor chạy `provider=none`, Chatbot chạy deterministic, analytics được cách ly. Số lần truy cập SQL ghi nhận là 0.

| Ca | Kết quả | Bằng chứng |
| --- | --- | --- |
| TC01 — Chatbot Session Lifecycle | **PASS** | Gửi “Xin chào”, vào Checkout trong cùng tài liệu và quay lại Finder bằng Back. Widget ẩn trên Checkout. Khi quay lại, panel và phiên cũ được giữ; “Cảm ơn” nhận HTTP 200 trên cùng phiên. Nút reset gọi API thật, trả HTTP 200 và cấp ID phiên mới. Nội dung trước reset biến mất và tin tiếp theo nhận HTTP 200 trên ID mới. |
| TC02 — Advisor Context Refresh | **PASS** | Sau kết quả Finder, đổi giá từ 3.590.000 ₫ thành 3.690.000 ₫ và giảm chiều dài cán 5 mm trong fixture. Backend trả HTTP 409 `CONTEXT_CHANGED` khi hỏi với fingerprint cũ. Click “Làm mới kết quả” tạo đúng một truy vấn Finder và nhận fingerprint khác, giá mới, điểm 74,5/100 thay cho 82/100. Sau khi chủ động gửi lại câu hỏi, Advisor nhận fingerprint mới và trả HTTP 200 `DETERMINISTIC` với điểm chiều dài cán 70/100. |
| TC03 — Finder Edit & Product Navigation | **PASS** | Từ kết quả Backend thật, sửa trình độ từ `BEGINNER` sang `INTERMEDIATE`. So sánh payload xác nhận năm lựa chọn còn lại giữ nguyên. Finder trả HTTP 200 với fingerprint mới. CTA mở `/products/fixture-7`; Product Detail nhận HTTP 200 và hiển thị đúng tên Fixture 7, SKU F-7, giá 3.690.000 ₫, biến thể Forest / 16 mm và tồn kho 10. |

H.7R chỉ sửa báo cáo này. Tái sử dụng kết quả ESLint, build, targeted test và ảnh của H.7. Không đổi cấu hình local hoặc ghi database chính.
