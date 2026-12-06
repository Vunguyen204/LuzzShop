# Phase 7.3C — Phí vận chuyển

## C.1 — Chính sách đã duyệt

**SIMPLIFY.** Một chính sách cho giao hàng nội địa Việt Nam, áp dụng chung cho Guest và Customer. Mặc định phí **30.000 VNĐ**, miễn phí khi tiền hàng sau giảm **từ 3.000.000 VNĐ**. Khách xác nhận phạm vi `VN` tại Checkout. Địa chỉ cũ giữ nguyên dạng văn bản. Khi chính sách tắt hoặc thiếu cấu hình, đơn mới không được tạo.

## C.2 — Backend và API Admin

Migration 014 tạo `shipping_policy` với khóa chính và CHECK giới hạn một bản ghi, phí và ngưỡng nguyên VNĐ không âm, trạng thái, phiên bản và thời điểm cập nhật. Migration bổ sung `subtotal`, `discount_amount`, `shipping_fee`, `shipping_scope` và `shipping_policy_version` nullable cho `orders`. CHECK chỉ chấp nhận các trường này cùng NULL hoặc đầy đủ và nhất quán với `total_amount`. Đơn cũ giữ nguyên tổng tiền và breakdown NULL. Không sửa bảng địa chỉ hoặc chi tiết đơn.

Backend tính theo đơn vị 1/100 VNĐ từ giá bán hiện hành, bỏ qua số tiền do client gửi. `discount_amount` hiện bằng 0. Ngưỡng đọc từ `shipping_policy`. Đơn mới lưu tổng tiền gồm phí, còn Dashboard giữ cách đọc `total_amount`. Phân tách tiền hàng, phí và giảm giá trong báo cáo thuộc 7.3H.

### Contract cho C.3

| Endpoint | Yêu cầu và phản hồi |
| --- | --- |
| `POST /api/orders/shipping-quote` | Xác thực tùy chọn. Gửi `shipping_scope: "VN"`, danh sách `items` gồm `product_id`, `variant_id`, `quantity`, kèm `note` nếu có. Gửi `address_id` cho Customer dùng sổ địa chỉ, hoặc `full_name`, `phone`, `address` cho nhập tay. Phản hồi 200 có `subtotal`, `discount_amount`, `shipping_fee`, `total_amount`, `free_shipping_threshold` dưới dạng chuỗi DECIMAL, `shipping_scope`, `shipping_policy_version` và `quote_fingerprint`. Báo giá không giữ hoặc trừ tồn kho. |
| `POST /api/orders` | Gửi cùng lựa chọn, `quote_fingerprint` đã xác nhận và header `X-Checkout-Token`. Nếu thiếu, sai hoặc cũ, trả 409 với `code: "SHIPPING_QUOTE_CHANGED"` và `quote` mới khi đơn vẫn đủ điều kiện. UI cần hiển thị lại báo giá và chờ khách xác nhận. Phạm vi/địa chỉ sai trả 400, địa chỉ đã lưu ngoài quyền sở hữu hoặc đã mất trả 404, chính sách tắt hoặc thiếu trả 503. Phản hồi thành công và replay có breakdown snapshot. |
| `GET /api/admin/shipping-policy` | Admin đọc `flat_fee`, `free_shipping_threshold` kiểu chuỗi DECIMAL, `is_active` boolean, `version` và `updated_at`. |
| `PUT /api/admin/shipping-policy` | Admin gửi `flat_fee` và `free_shipping_threshold` là số nguyên từ 0 đến 9.999.999.999 VNĐ, `is_active` boolean và `expected_version` lấy từ lần đọc trước. Cấu hình giống hiện tại trả bản hiện hành, giữ phiên bản. Khác cấu hình và sai phiên bản trả 409 kèm `policy` hiện hành. |

Fingerprint là HMAC-SHA-256 của dữ liệu đã chuẩn hóa gồm chủ tài khoản, chế độ và nội dung giao hàng, ghi chú, mặt hàng đã sắp xếp, giá, số lượng và phiên bản chính sách. API chỉ trả digest, không trả tên, điện thoại hoặc địa chỉ trong báo giá. Khi dùng địa chỉ lưu, Backend lấy dữ liệu theo chủ sở hữu và bỏ qua trường người nhận gửi kèm. Checkout mới luôn tính lại từ database.

Checkout khóa tài khoản Customer trước, khóa tồn theo thứ tự `variant_id`, kiểm tra lại checkout token, đọc địa chỉ lưu và giữ khóa chia sẻ chính sách đến commit. API Admin khóa riêng hàng chính sách và tăng phiên bản trong giao dịch. Replay đơn đã commit kiểm tra chủ sở hữu và trả snapshot đã lưu trước khi kiểm tra giá hoặc chính sách hiện hành. Lỗi sau khi chèn đơn vẫn rollback toàn bộ.

### Kiểm thử và trạng thái

- **19/19 PASS** trên MariaDB cách ly. Hồi quy Guest/Customer, A1, Address Book, Account Lock, idempotency, tồn kho và giới hạn tần suất. Bao gồm biên **2.999.999 / 3.000.000 / 3.000.001 VNĐ**, phí 0 do Admin cấu hình, chính sách thiếu hoặc tắt, client sửa khoản tiền, sai phạm vi, fingerprint thiếu/sai/cũ, thay đổi giá/phí và hai cập nhật đồng thời. Fault injection khi ghi chi tiết xác nhận rollback và client không nhận lỗi SQL thô.
- Migration 014 **UP/DOWN/UP PASS** trên fixture và bản phục hồi schema 013. Bản phục hồi có 12 đơn cũ và 4 trigger. Đối chiếu các cột cũ của đơn và checksum của chi tiết đơn, tài khoản, địa chỉ và tồn kho đạt. Node syntax và `git diff --check` đạt.
- Tệp chính gồm migration 014, `shippingPolicy.js`, `shippingPolicyRoutes.js`, `orderRoutes.js`, `orderRateLimit.js`, `server.js` và `order.integration.test.js`.
- **C.2 PASS trên môi trường cách ly.** Database chính chưa áp dụng migration 014. C.3 cần nối Frontend vào contract mới trước khi kích hoạt đồng bộ Backend, Frontend và migration ở C.4. Client cũ thiếu báo giá không thể tạo đơn mới.

## C.3 — Tích hợp Frontend

- **Checkout:** xác nhận giao tại Việt Nam trước khi báo giá. Guest, Customer nhập tay và Customer dùng sổ địa chỉ đều gửi contract C.2. Tóm tắt lấy tiền hàng, giảm giá, phí và tổng từ API. Hiển thị ngưỡng và số tiền còn thiếu để được miễn phí. Danh sách sản phẩm trong tóm tắt giữ tên và số lượng, vì API báo giá chỉ trả breakdown cấp đơn.
- **Báo giá và đặt đơn:** debounce 450 ms sau khi dữ liệu hợp lệ, hủy yêu cầu cũ và gắn kết quả với đầu vào hiện hành. Trạng thái thiếu dữ liệu, đang tải hoặc lỗi chặn nút đặt đơn. `409 SHIPPING_QUOTE_CHANGED` giữ giỏ và địa chỉ, hiển thị tổng trước/sau nếu khác, yêu cầu xác nhận báo giá mới rồi bấm đặt hàng. Lỗi địa chỉ, chính sách, tồn kho và phiên được xử lý theo phản hồi thực tế. Retry trong cùng phiên Checkout dùng lại checkout token. Giỏ chỉ được xóa sau xác nhận thành công.
- **Admin:** thêm mục Phí vận chuyển trong nhóm Bán hàng. Trang đọc và lưu phí, ngưỡng và trạng thái bằng GET/PUT, kiểm tra số nguyên VNĐ, định dạng tiếng Việt, khôi phục bản đã tải khi hủy và xác nhận riêng khi tắt chính sách. Nếu phiên bản xung đột, giữ bản đang sửa và hiển thị bản mới để Admin chủ động chọn.
- **Đọc đơn:** Order Success, chi tiết đơn Customer và Admin dùng breakdown đã lưu. Đơn lịch sử vẫn hiển thị tổng cũ, các khoản NULL không xuất hiện. Dashboard tiếp tục đọc tổng thu theo thiết kế hiện tại. Phân tách doanh thu thuộc 7.3H.
- **Tệp chính:** `pages/checkOutPage/`, `pages/adminShippingPolicyPage/`, `components/orderShippingBreakdown.jsx`, modal chi tiết Admin, Order History, điều hướng Admin và `test/shippingQuote.test.js`. Các thay đổi C.3 đều thuộc Frontend và tài liệu.

### Kiểm thử C.3

| Nhóm | Kết quả |
| --- | --- |
| Chrome 1440 px, Backend thật và MariaDB bản phục hồi có 014 | Guest nhận báo giá, đổi phí dẫn đến 409, xác nhận riêng trước khi gửi lại. Double submit bị chặn. Mô phỏng mất phản hồi sau khi đơn commit, retry dùng cùng token và chỉ có một đơn. Admin định dạng VNĐ, kiểm tra lỗi tại trường, hủy sửa và bật lại chính sách. |
| Chrome 390 px mô phỏng, cùng môi trường | Customer nhận báo giá từ địa chỉ mặc định, chuyển nhập tay, đạt miễn phí tại 3 triệu, báo giá chậm không ghi đè báo giá mới, chính sách tắt chặn đặt đơn và thử lại sau khi bật thành công. Guest/Customer bị chặn trang Admin. Kiểm tra lưu, conflict, xác nhận tắt và dữ liệu đơn mới/đơn cũ trong Admin. Kiểm tra không tràn ngang và nút đặt hàng nhận hit test. |
| Targeted Frontend | **14/14 PASS** gồm contract báo giá, 409, snapshot, validation Admin, Cart và Order Confirmation. ESLint phạm vi thay đổi, Vite build và `git diff --check` đạt. |
| Backend C.2 | Tái sử dụng **19/19 PASS** và migration 014 UP/DOWN/UP. Không sửa Backend ở C.3. |

**C.3 PASS trên môi trường cách ly.** Database chính vẫn có 25 bảng, 4 trigger và 12 đơn. Migration 014 chưa áp dụng và không có thao tác ghi UAT trên database chính. C.4 cần phối hợp migration với kích hoạt Backend và Frontend mới. Dừng chờ phê duyệt C.4.

## C.4 — Migration chính và nghiệm thu cuối

- **Backup và restore PASS.** (lưu trong hồ sơ local), 210.352 byte, SHA-256 `24f46b02f6acc71d721344d87dced386e616c8e716779cccc15be35a470dcaea`. Khôi phục trên MariaDB riêng, đối chiếu DDL, số dòng, checksum 25 bảng và chữ ký 4 trigger, sau đó diễn tập UP.
- **Migration PASS.** Tạm dừng Backend và đối chiếu lại nguồn, áp dụng 014 UP một lần. Schema chính khớp bản diễn tập. Có 26 bảng, 4 trigger và đúng một chính sách đang hoạt động, phí 30.000 VNĐ, ngưỡng 3.000.000 VNĐ, phiên bản 1. Không chạy DOWN.
- **Kích hoạt PASS.** Backend mới khởi động lại tại cổng 5000. Frontend local cổng 5173 phục vụ Checkout mới, xác nhận bằng luồng báo giá Chrome và nút đặt hàng chỉ bật sau khi có báo giá.
- **Guest PASS trên môi trường chính.** Chrome 1440px đi từ PDP qua Cart, nhập địa chỉ thử nghiệm, xác nhận giao nội địa, nhận tạm tính 460.000 VNĐ, phí 30.000 VNĐ và tổng 490.000 VNĐ. Chrome 390px mô phỏng nhận báo giá miễn phí với tiền hàng 3.220.000 VNĐ. Hai viewport không tràn ngang và nút Đặt hàng nhận hit test. Login và Paddle Finder tải được. Guest gọi API chính sách Admin nhận 401. Dừng cả hai luồng trước khi đặt đơn.
- **Bảo toàn dữ liệu PASS.** Sau UAT, 12 đơn giữ nguyên mọi cột cũ, tất cả breakdown mới vẫn NULL. DDL, số dòng và checksum của 24 bảng cũ còn lại khớp, gồm 16 dòng chi tiết đơn, 342 biến thể, 8 tài khoản và sổ địa chỉ. Không có reset token còn hiệu lực. Chính sách vẫn ở cấu hình mặc định.
- **NOT RUN trên database chính, chuyển 7.6.** Không có thông tin đăng nhập UAT hợp lệ để chạy Customer Checkout với địa chỉ lưu/nhập tay, giữ giỏ khi báo giá lỗi, kiểm tra từ chối Customer ở Admin API, trang cấu hình Admin và hiển thị đơn lịch sử trong Admin. Tạo đơn và lưu thay đổi chính sách trên database chính cũng giữ NOT RUN theo giới hạn C.4. Tái sử dụng bằng chứng 19/19 Backend, 14/14 Frontend và Chrome cách ly cho các phạm vi tương ứng. `git diff --check` đạt.

**C.4 PARTIAL. Đề xuất Phase 7.3C CONDITIONAL PASS.** Migration, kích hoạt và Guest UAT trên môi trường chính đã đạt. Dừng chờ nghiệm thu và phê duyệt 7.3D.

## 7.3BC.R.2 — Nghiệm thu tích hợp trên database chính

- Backup (lưu trong hồ sơ local), 212.837 byte. Phục hồi và đối chiếu 26 bảng, 4 trigger, 8 tài khoản và 12 đơn trước UAT đạt.
- Customer A dùng địa chỉ nhập tay và địa chỉ lưu nhận báo giá đúng. Giỏ một sản phẩm trả tạm tính 460.000 VNĐ, phí 30.000 VNĐ và tổng 490.000 VNĐ. Giỏ 3.220.000 VNĐ được miễn phí. Mô phỏng HTTP 503 trên Chrome giữ giỏ, địa chỉ và chặn đặt hàng; retry thành công. Customer gọi API Admin nhận 403.
- Admin mở cấu hình và kiểm tra đơn cũ hiển thị tổng đã lưu, không có phí giả. Lưu phí 35.000 VNĐ qua UI, phiên bản 1 → 2. Báo giá cũ trả HTTP 409, giữ giỏ và địa chỉ, yêu cầu xác nhận lại. Trước xác nhận database vẫn có 12 đơn và tồn biến thể còn 9.
- Chỉ tạo đơn UAT **#18**, Customer A, 1 sản phẩm. Tạm tính 460.000 VNĐ, giảm giá 0, phí 35.000 VNĐ, tổng 495.000 VNĐ, chính sách phiên bản 2. Tồn biến thể 360 giảm 9 → 8. Order Success, Customer Detail và Admin Detail hiển thị breakdown. Sửa rồi khôi phục địa chỉ đã lưu không đổi snapshot. Khôi phục phí qua Admin UI ở phiên bản 3, báo giá mới dùng 30.000 VNĐ và đơn #18 giữ phí 35.000 VNĐ.
- Hủy qua API Customer, đơn #18 giữ `Cancelled` và nguyên snapshot. Hủy lần hai trả 400, tồn cuối là 9. Checksum toàn bộ biến thể khớp bản phục hồi. Sau UAT có 26 bảng, 4 trigger, 8 tài khoản, 13 đơn và 17 dòng chi tiết. 12 đơn cũ, 16 dòng chi tiết cũ, nội dung và trạng thái mặc định của sổ địa chỉ, cùng các bảng ngoài phạm vi ghi đều khớp. Thay đổi hợp lệ gồm đơn/chi tiết UAT, xác thực UAT, lịch sử reset, thời điểm cập nhật địa chỉ và phiên bản chính sách.

**Phase 7.3C PASS & CLOSED.** Tái sử dụng 19/19 Backend, 14/14 Frontend và Guest UAT C.4. Không đổi source hoặc chạy lại build. `git diff --check` đạt.
