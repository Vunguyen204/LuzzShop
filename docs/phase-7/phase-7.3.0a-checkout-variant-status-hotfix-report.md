# Phase 7.3.0A — Checkout Variant Status Hotfix

**Kết luận: PASS. A1 chuyển từ OPEN sang RESOLVED.**

## Nguyên nhân và thay đổi

- `Backend/routes/orderRoutes.js` trước đây chỉ đọc trạng thái sản phẩm và tồn kho trong truy vấn `SELECT … FOR UPDATE`. Biến thể ngừng bán nhưng còn tồn vẫn có thể qua kiểm tra. Truy vấn nay đọc thêm `pv.status` và từ chối nếu sản phẩm hoặc biến thể không hoạt động. Điều kiện cặp sản phẩm–biến thể và kiểm tồn được giữ trong cùng giao dịch. API vẫn trả HTTP 400 với thông báo nghiệp vụ hiện có.
- `Backend/test/order.integration.test.js` thêm trạng thái biến thể vào schema fixture và xác nhận số đơn, số dòng chi tiết và tồn kho trước/sau từng ca từ chối. Đơn nhiều dòng được kiểm tra đầy đủ trước khi ghi, nên một biến thể ngừng bán khiến cả đơn bị từ chối.
- Giữ nguyên thứ tự khóa theo variant ID, giá lấy từ database, rollback và luồng Guest/Customer. Token hợp lệ của đơn đã commit vẫn trả lại đúng đơn nếu biến thể sau đó bị ngừng bán.

## Xác minh

Chạy `npm run test:integration` trong Backend. **12/12 PASS** trên cơ sở dữ liệu MariaDB cách ly do test tạo và dọn sau khi chạy.

| Ca | Kết quả |
| --- | --- |
| Sản phẩm và biến thể hoạt động, đủ tồn | Đặt hàng thành công cho khách vãng lai và khách đăng nhập. |
| Biến thể ngừng bán sau khi chọn vào giỏ, còn tồn | API từ chối giỏ cũ gửi trực tiếp và đơn nhiều dòng gồm cả biến thể hợp lệ. Số đơn, số dòng chi tiết và tồn kho giữ nguyên. |
| Sản phẩm ngừng bán, cặp sai hoặc thiếu tồn | HTTP 400. Trạng thái ghi và tồn kho giữ nguyên sau từng yêu cầu. |
| Gửi lại token của đơn đã commit sau khi biến thể ngừng bán | Trả lại đúng mã đơn và cờ duplicate. Không tạo thêm đơn hoặc trừ tồn lần nữa. |
| Hồi quy Checkout | Ca cạnh tranh tồn kho, gửi đồng thời cùng token và thứ tự khóa đều đạt. |

`git diff --check` đạt. Kiểm thử giới hạn ở nhóm Order/Checkout có liên quan đến TC-013–TC-018. Không thay đổi schema ứng dụng, ghi DB chính hoặc chạy full regression. A5, A10 và các phase sau nằm ngoài phạm vi hotfix.
